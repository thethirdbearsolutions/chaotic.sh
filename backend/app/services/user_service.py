"""User service for user management.

Uses Oxyde ORM (Phase 1 migration from SQLAlchemy).
"""
import logging
from datetime import datetime, timezone
from oxyde import IntegrityError, execute_raw
from app.db.transactions import take_writer_lock
from app.oxyde_models.user import OxydeUser
from app.schemas.user import UserCreate, UserUpdate
from app.utils.email_address import fold_email
from app.utils.security import burn_a_password_check_off_loop, get_password_hash_off_loop, verify_password_off_loop
from app.oxyde_models.team import OxydeTeam, OxydeTeamMember
from app.oxyde_models.api_key import OxydeAPIKey
from app.oxyde_models.email_verification import OxydeEmailVerificationCode
from app.oauth.ratelimit import SlidingWindowLimiter
from app.services.email_service import EmailService, fire_and_forget
from app.services.agent_service import AgentService, describe_counts
from app.services.credential_events import revoking
from app.services.revocation_service import (
    REASON_PRINCIPAL_DEACTIVATED, REASON_PRINCIPAL_DELETED, RevocationService,
)
from app.services.team_service import TeamService

# Type alias: callers still see "User" but it's now an Oxyde model
User = OxydeUser

logger = logging.getLogger(__name__)


async def _accounts_without_folded_address() -> list[dict]:
    """The id and email of each account migration 0034 left without an
    ``email_folded``, oldest first. Not as models: an address it could not
    read (a BLOB) would fail their validation."""
    # raw: typeof(): an address stored as anything but text is left alone
    return await execute_raw(
        "SELECT id, email FROM users WHERE email_folded IS NULL AND typeof(email) = 'text' ORDER BY created_at, id",
    )


async def give_free_addresses_to_legacy_accounts() -> list[str]:
    """Set ``email_folded`` on each account migration 0034 left without
    one whose address no account holds any more (CHT-1827), oldest
    first, and return their ids.

    An account is left NULL because an older account held its address,
    ignoring case. Once that account is deleted, or changes its own
    address, the address is free, and the next oldest account at it
    takes it, so the unique index covers it and the startup warning
    stops counting it. Called after an account is deleted or changes its
    address, and at startup (which also covers a row deleted by hand).

    Never changes ``email``. An address that cannot be folded (not text,
    or with a NUL character, as 0034 skips) is left alone. A concurrent
    writer that takes the address first wins: the unique index refuses
    this row's UPDATE, and it stays NULL."""
    claimed: list[str] = []
    for row in await _accounts_without_folded_address():
        email = row["email"]
        if "\x00" in email:
            continue
        folded = fold_email(email)
        if not folded or await OxydeUser.objects.filter(email_folded=folded).first() is not None:
            continue
        try:
            updated = await OxydeUser.objects.filter(
                id=row["id"], email_folded__isnull=True,
            ).update(email_folded=folded)
        except (IntegrityError, RuntimeError) as error:  # QuerySet.update raises the latter
            if not _is_address_collision(error):
                raise
            continue
        if updated:
            claimed.append(row["id"])
    if claimed:
        logger.info(
            "account(s) %s now hold their email address: the older account at it is gone (CHT-1827)",
            ", ".join(claimed),
        )
    return claimed


async def _give_free_addresses_safely() -> None:
    """``give_free_addresses_to_legacy_accounts`` after a write that freed
    an address; a failure is logged, not raised (the write stands, and
    the next startup tries again)."""
    try:
        await give_free_addresses_to_legacy_accounts()
    except Exception:
        logger.exception("could not give freed email addresses to the accounts that share them")


async def warn_if_accounts_share_an_address() -> int:
    """At startup: give each account without ``email_folded`` its address
    if it is free now (``give_free_addresses_to_legacy_accounts``), then
    log a warning naming how many still have none (CHT-1804), and return
    that count. Migration 0034 leaves it NULL on every account whose
    address differs only in case from an older account's; such accounts
    still share one email-verification rate limit with it.
    ``chaotic system audit shared-addresses`` lists them by id.
    """
    # Fail-soft: the warning below must still be logged (PR #450 review, 5).
    await _give_free_addresses_safely()
    count = await OxydeUser.objects.filter(email_folded__isnull=True).count()
    if count:
        logger.warning(
            "%d account(s) share an email address, ignoring case, with an older account "
            "(users.email_folded is NULL). They keep working, but share the older account's "
            "email-verification limits. `chaotic system audit shared-addresses` on the server "
            "lists them by id; ask each one's owner to change its address with "
            "`chaotic auth change-email` (CHT-1827).",
            count,
        )
    return count


def _label(user: OxydeUser) -> str:
    """'Name' (id prefix): names are not unique, ids are unreadable."""
    return f"'{user.name}' ({user.id[:8]})"


class SoleOwnerDeletionRefused(Exception):
    """Refused (CHT-1865): the account is the only owner of a team who
    can act as one, so deleting it would leave the team with no owner,
    which no API call can repair (only an owner makes an owner,
    CHT-1848). ``team_ids`` names those teams."""

    def __init__(self, team_ids: list[str], labels: list[str]):
        self.team_ids = team_ids
        super().__init__(
            f"This account is the only owner of team(s) {', '.join(labels)}. "
            "Transfer ownership (chaotic team transfer-ownership USER) or delete the team "
            "before deleting your account."
        )


class SoleOwnerDeactivationRefused(Exception):
    """Refused (CHT-1704): deactivating the account would leave a team
    with no owner who can act as one, as deleting it would (CHT-1865)."""

    def __init__(self, team_ids: list[str], labels: list[str]):
        self.team_ids = team_ids
        super().__init__(
            f"This account is the only owner of team(s) {', '.join(labels)}. "
            "Transfer ownership (chaotic team transfer-ownership USER) or delete the team "
            "before deactivating it."
        )


class UserDeletionRefusedError(Exception):
    """Refused (CHT-1467): deleting the user would erase who wrote
    something -- the user, or an agent they own, authored work (the agent
    rule is CHT-1427's) -- or would have to delete a user row that names
    them as its parent but is not an agent.

    `counts` is the user's own authored_counts(); `agent_counts` maps the
    id of each agent that authored anything to its counts, and
    `agent_names` that id to the agent's name; `non_agent_children` lists
    the ids of rows with parent_user_id = the user and is_agent false.
    """

    def __init__(
        self,
        user: OxydeUser,
        counts: dict[str, int],
        agents_with_work: list[tuple[OxydeUser, dict[str, int]]],
        non_agent_children: list[OxydeUser],
    ):
        self.counts = counts
        self.agent_counts = {agent.id: per_agent for agent, per_agent in agents_with_work}
        self.agent_names = {agent.id: agent.name for agent, _ in agents_with_work}
        self.non_agent_children = [child.id for child in non_agent_children]
        reasons = []
        if any(counts.values()):
            reasons.append(f"it authored {describe_counts(counts)}")
        for agent, per_agent in agents_with_work:
            reasons.append(f"its agent {_label(agent)} authored {describe_counts(per_agent)}")
        if non_agent_children:
            listed = ", ".join(_label(child) for child in non_agent_children)
            reasons.append(
                f"user(s) {listed} name it as their parent but are not agents, so deleting it "
                "would delete them (an operator must clear their parent_user_id)"
            )
        detail = "; ".join(reasons)
        tail = (
            " Deleting the account would leave that work without an author."
            if any(counts.values()) or agents_with_work else ""
        )
        super().__init__(f"User {_label(user)} cannot be deleted: {detail}.{tail}")


def _is_address_collision(error: Exception) -> bool:
    """Is ``error`` SQLite's UNIQUE failure on users.email or
    users.email_folded? (Its message names the columns:
    ``UNIQUE constraint failed: users.email_folded``.)"""
    message = str(error)
    return "UNIQUE constraint failed" in message and any(
        column in message for column in ("users.email_folded", "users.email")
    )


class EmailTakenError(Exception):
    """The address already belongs to an account, ignoring (ASCII) case
    (CHT-1790). Raised by UserService.create when the database's unique
    indexes refuse the row, which is how a signup that raced another one
    for the same address ends (CHT-1804)."""


class EmailChangeRefused(Exception):
    """A change of address refused (CHT-1827). ``status_code`` and
    ``error_code`` say how; ``email_change_refused`` is the one answer to
    both a wrong password and an address another account holds, so the
    route is no oracle for which addresses have accounts."""

    def __init__(self, status_code: int, error_code: str, message: str, headers: dict | None = None):
        super().__init__(message)
        self.status_code = status_code
        self.error_code = error_code
        self.message = message
        self.headers = headers

    def detail(self) -> dict:
        return {"error_code": self.error_code, "message": self.message}


# Tries per account per hour, wrong passwords included: the password
# check here must not be a faster guess than login.
EMAIL_CHANGE_ATTEMPTS_PER_HOUR = 5
# Changes per account per day: each one mails a notice to the address
# left, so this bounds the mail one account can send to addresses it
# names.
EMAIL_CHANGES_PER_DAY = 3
# In-process, like app.oauth.ratelimit's: a server run as several workers
# allows each its own budget, still a bound. Tests clear them.
email_change_attempts = SlidingWindowLimiter(3600)
email_changes = SlidingWindowLimiter(86400)


def _email_change_refused() -> EmailChangeRefused:
    return EmailChangeRefused(
        400, "email_change_refused",
        "The address was not changed: the password is wrong, or the address cannot be used.",
    )


def render_email_changed_notice() -> tuple[str, str]:
    """(subject, body) of the notice mailed to the address an account
    left (CHT-1827). It names neither the account nor the new address:
    whoever reads the old mailbox may not be the account's owner."""
    subject = "[Chaotic] Your account's email address was changed"
    body = (
        "The Chaotic account that used this email address now uses a different one.\n"
        "Mail for the account no longer comes here, and this address no longer signs in to it.\n"
        "\n"
        "If you made this change, there is nothing to do.\n"
        "\n"
        "If you did not, someone who knows the account's password changed it:\n"
        "contact the operator of your Chaotic server.\n"
        "\n"
        "— Chaotic"
    )
    return subject, body


class PasswordChangeRefused(Exception):
    """A change of password refused (CHT-2136). ``status_code`` and
    ``error_code`` say how."""

    def __init__(self, status_code: int, error_code: str, message: str, headers: dict | None = None):
        super().__init__(message)
        self.status_code = status_code
        self.error_code = error_code
        self.message = message
        self.headers = headers

    def detail(self) -> dict:
        return {"error_code": self.error_code, "message": self.message}


# Tries per account per hour, wrong passwords included, as for the
# address: the current-password check must not be a faster guess than
# login.
PASSWORD_CHANGE_ATTEMPTS_PER_HOUR = 5
password_change_attempts = SlidingWindowLimiter(3600)


def render_password_changed_notice() -> tuple[str, str]:
    """(subject, body) of the notice mailed when an account's password
    changes (CHT-2136)."""
    subject = "[Chaotic] Your password was changed"
    body = (
        "The password for your Chaotic account was just changed.\n"
        "\n"
        "If you made this change, there is nothing to do.\n"
        "\n"
        "If you did not, someone who knew the old password changed it:\n"
        "contact the operator of your Chaotic server.\n"
        "\n"
        "— Chaotic"
    )
    return subject, body


class UserService:
    """Service for user operations."""

    def __init__(self, db=None):
        # db parameter kept for API compatibility during migration.
        # Oxyde uses a global connection registry, no session injection needed.
        pass

    async def create(
        self, user_in: UserCreate, *, verified_at: datetime | None = None, hashed_password: str | None = None,
    ) -> OxydeUser:
        """Create a new user; ``verified_at`` marks the address verified
        (a signup that proved the mailbox, CHT-1793). ``hashed_password``,
        when given, is ``user_in.password`` already hashed: a caller inside
        a transaction that holds SQLite's writer lock hashes first, so the
        lock is never held while bcrypt waits its turn (PR #724 review, I1).

        EmailTakenError if an account already has this address, ignoring
        case: `users.email_folded` is unique (migration 0034, CHT-1804),
        so two signups racing for `bob@x` and `Bob@x` cannot both land.
        """
        # Pass timestamps explicitly: the installed Oxyde version doesn't
        # apply `default_factory` defaults on objects.create(), so the
        # NOT NULL constraints on users.created_at / users.updated_at
        # blow up the INSERT otherwise.
        now = datetime.now(timezone.utc)
        try:
            user = await OxydeUser.objects.create(
                email=user_in.email,
                email_folded=fold_email(user_in.email),
                hashed_password=(
                    hashed_password if hashed_password is not None
                    else await get_password_hash_off_loop(user_in.password)
                ),
                name=user_in.name,
                email_verified_at=verified_at,
                created_at=now,
                updated_at=now,
            )
        except IntegrityError as error:
            # Only a collision on the address itself means "taken":
            # users.email or users.email_folded (ux_users_email_folded).
            # Anything else is a real fault and stays one.
            if not _is_address_collision(error):
                raise
            raise EmailTakenError(user_in.email) from error
        await user.refresh()
        return user

    async def get_by_id(self, user_id: str) -> OxydeUser | None:
        """Get user by ID."""
        return await OxydeUser.objects.get_or_none(id=user_id)

    async def related_names(self, user: OxydeUser) -> tuple[str | None, str | None]:
        """``(parent_user_name, registered_by_name)`` for a user row: an
        agent's owner and registrar, by name. A row loaded without its
        relations joined has neither, so the routes that return a
        ``UserResponse`` fill them through this (CHT-1841)."""
        parent_user_name = registered_by_name = None
        if user.is_agent and user.parent_user_id:
            parent = await self.get_by_id(user.parent_user_id)
            parent_user_name = parent.name if parent else None
        if user.registered_by_id:
            registrar = await self.get_by_id(user.registered_by_id)
            registered_by_name = registrar.name if registrar else None
        return parent_user_name, registered_by_name

    async def get_by_email(self, email: str) -> OxydeUser | None:
        """Get user by email."""
        return await OxydeUser.objects.get_or_none(email=email)

    async def find_by_email_ignoring_case(self, email: str) -> list[OxydeUser]:
        """Every account whose address equals ``email`` ignoring (ASCII)
        case (CHT-1790), oldest first. Normally none or one; more only for
        accounts made before signup refused case variants.

        Looked up by ``email_folded`` (CHT-1804), an exact match on a
        unique index, plus the accounts migration 0034 left without one
        (normally none). Not ``email__iexact``: Oxyde lowercases its
        argument with Python's Unicode ``lower()`` but SQLite's
        ``LOWER()`` folds ASCII only, so an address with a non-ASCII
        capital (``Ärger@x``) never matched itself. The Python
        comparison decides in every case.
        """
        folded = fold_email(email)
        if not folded:
            return []
        rows = await OxydeUser.objects.filter(email_folded=folded).all()
        # Only the matches are loaded as models: one unreadable address
        # must not break every lookup.
        legacy = await _accounts_without_folded_address()
        legacy_ids = [row["id"] for row in legacy if fold_email(row["email"]) == folded]
        if legacy_ids:
            rows += await OxydeUser.objects.filter(id__in=legacy_ids).all()
        matches = [user for user in rows if fold_email(user.email) == folded]
        return sorted(matches, key=lambda user: (user.created_at, user.id))

    async def get_by_email_ignoring_case(self, email: str) -> OxydeUser | None:
        """The account at ``email``: an exact match first, else the one
        account that matches ignoring case, else None (none, or several
        made before case variants were refused)."""
        exact = await self.get_by_email(email)
        if exact is not None:
            return exact
        matches = await self.find_by_email_ignoring_case(email)
        return matches[0] if len(matches) == 1 else None

    async def authenticate(self, email: str, password: str) -> OxydeUser | None:
        """Authenticate a user, by their address in any case. An agent
        signs in with a key, never a password, so its address is refused
        like an unknown one (CHT-1535)."""
        user = await self.get_by_email_ignoring_case(email)
        if not user or user.is_agent:
            # Spend what a wrong password costs, so the time taken doesn't
            # say whether the address has an account (PR #724 review, M2).
            await burn_a_password_check_off_loop(password)
            return None
        if not await verify_password_off_loop(password, user.hashed_password):
            return None
        return user

    async def update(self, user: OxydeUser, user_in: UserUpdate) -> OxydeUser:
        """Update a user."""
        update_data = user_in.model_dump(exclude_unset=True)
        if "name" in update_data:
            from app.services.mention_handles import stamp_first_word_change
            # When @handles a first word gives come from (CHT-1740).
            if stamp_first_word_change(user, update_data["name"]):
                update_data["first_word_changed_at"] = user.first_word_changed_at
        for field, value in update_data.items():
            setattr(user, field, value)
        user.updated_at = datetime.now(timezone.utc)
        if "avatar_url" in update_data:
            from app.db.transactions import atomic
            from app.services.avatar_service import AvatarService
            async with atomic():
                await user.save(update_fields=set(update_data.keys()) | {"updated_at"})
                await AvatarService.drop_unless_pointed(user.id, user.avatar_url)
        else:
            await user.save(update_fields=set(update_data.keys()) | {"updated_at"})
        if "name" in update_data:
            # Inbox entries show who triggered them (CHT-1607).
            from app.services.inbox_service import InboxService
            await InboxService().touch_safely(source_user_id=user.id)
        await user.refresh()
        return user

    async def change_email(self, user: OxydeUser, new_email: str, password: str) -> OxydeUser:
        """Change ``user``'s own address to ``new_email`` (CHT-1827), after
        checking ``password``. Raises EmailChangeRefused:

        * 403 ``human_required``: an agent, or an account with no
          password to confirm with.
        * 429 ``email_change_rate_limited``: over
          ``EMAIL_CHANGE_ATTEMPTS_PER_HOUR`` tries or
          ``EMAIL_CHANGES_PER_DAY`` changes (checked before the password,
          so it says nothing about the address).
        * 400 ``email_change_refused``: a wrong password, or an address
          another account holds ignoring case (one answer for both).
        * 400 ``email_unchanged``: ``new_email`` is the account's address
          already, exactly.

        In one write: ``email``, ``email_folded``, and
        ``email_verified_at`` cleared (a verification of the old address
        must not vouch for the new one). Then every code still live for
        the account is expired, so none sent to the old address can be
        confirmed later; the notice is mailed to the old address when
        SMTP is configured; and an account 0034 left without an address
        at the old one takes it. Sessions and keys are untouched. Logged
        by account id only.
        """
        if user.is_agent or not user.hashed_password:
            raise EmailChangeRefused(
                403, "human_required",
                "Only a person's account with a password can change its address.",
            )
        # Both slots are taken before the first await (no await between
        # the checks and the allows), so requests in parallel cannot all
        # pass the check before any records: five at once give at most
        # EMAIL_CHANGES_PER_DAY changes (PR #450 review, 2). The change
        # slot is given back when no change is made; the try is not.
        retry = max(
            email_change_attempts.retry_after(user.id, EMAIL_CHANGE_ATTEMPTS_PER_HOUR),
            email_changes.retry_after(user.id, EMAIL_CHANGES_PER_DAY),
        )
        if retry:
            raise EmailChangeRefused(
                429, "email_change_rate_limited",
                f"Too many address changes: at most {EMAIL_CHANGE_ATTEMPTS_PER_HOUR} tries an hour "
                f"and {EMAIL_CHANGES_PER_DAY} changes a day. Try again in "
                f"{(retry + 59) // 60} min.",
                headers={"Retry-After": str(retry)},
            )
        email_change_attempts.allow(user.id, EMAIL_CHANGE_ATTEMPTS_PER_HOUR)
        email_changes.allow(user.id, EMAIL_CHANGES_PER_DAY)
        changed = False
        try:
            old_email = user.email
            now = datetime.now(timezone.utc)
            password_ok = await verify_password_off_loop(password, user.hashed_password)
            held_elsewhere = any(
                other.id != user.id for other in await self.find_by_email_ignoring_case(new_email)
            )
            if not password_ok or held_elsewhere:
                raise _email_change_refused()
            if new_email == user.email:
                raise EmailChangeRefused(400, "email_unchanged", "That is already your account's address.")
            try:
                await OxydeUser.objects.filter(id=user.id).update(
                    email=new_email, email_folded=fold_email(new_email),
                    email_verified_at=None, updated_at=now,
                )
            except (IntegrityError, RuntimeError) as error:  # QuerySet.update raises the latter
                # Another account took the address since the check above.
                if not _is_address_collision(error):
                    raise
                raise _email_change_refused() from error
            changed = True
        finally:
            if not changed:
                email_changes.give_back(user.id)
        # Mailed codes are bound to the old address's hash and stop
        # matching on their own; expire every live one (an admin-issued
        # invitation code included) so none outlives the change.
        await OxydeEmailVerificationCode.objects.filter(
            user_id=user.id, used_at__isnull=True, expires_at__gt=now,
        ).update(expires_at=now)
        logger.info("account %s changed its email address (CHT-1827)", user.id)
        email_service = EmailService()
        if email_service.is_configured():
            subject, body = render_email_changed_notice()
            fire_and_forget(email_service.send(old_email, subject, body))
        await _give_free_addresses_safely()
        await user.refresh()
        return user

    async def change_password(self, user: OxydeUser, current_password: str, new_password: str) -> OxydeUser:
        """Change ``user``'s own password (CHT-2136), after checking
        ``current_password``. Raises PasswordChangeRefused:

        * 403 ``human_required``: an agent, or an account with no
          password to confirm with.
        * 429 ``password_change_rate_limited``: over
          ``PASSWORD_CHANGE_ATTEMPTS_PER_HOUR`` tries (checked first).
        * 400 ``password_change_refused``: ``current_password`` is wrong.
        * 400 ``password_unchanged``: the new password is the current one.

        With SMTP configured a notice goes to the account's address.
        Sessions and API keys stay valid. Logged by account id only.
        """
        if user.is_agent or not user.hashed_password:
            raise PasswordChangeRefused(
                403, "human_required",
                "Only a person's account with a password can change its password.",
            )
        retry = password_change_attempts.retry_after(user.id, PASSWORD_CHANGE_ATTEMPTS_PER_HOUR)
        if retry:
            raise PasswordChangeRefused(
                429, "password_change_rate_limited",
                f"Too many password changes: at most {PASSWORD_CHANGE_ATTEMPTS_PER_HOUR} tries an hour. "
                f"Try again in {(retry + 59) // 60} min.",
                headers={"Retry-After": str(retry)},
            )
        password_change_attempts.allow(user.id, PASSWORD_CHANGE_ATTEMPTS_PER_HOUR)
        if not await verify_password_off_loop(current_password, user.hashed_password):
            raise PasswordChangeRefused(
                400, "password_change_refused", "The password was not changed: the current password is wrong.",
            )
        if await verify_password_off_loop(new_password, user.hashed_password):
            raise PasswordChangeRefused(400, "password_unchanged", "That is already your password.")
        new_hash = await get_password_hash_off_loop(new_password)
        # Only over the hash the current password was checked against: two
        # changes racing through the checks above cannot both land, the
        # second sees the first's hash and is refused (PR #724 review, M3).
        changed = await OxydeUser.objects.filter(id=user.id, hashed_password=user.hashed_password).update(
            hashed_password=new_hash, updated_at=datetime.now(timezone.utc),
        )
        if not changed:
            raise PasswordChangeRefused(
                409, "password_changed_meanwhile",
                "The password was not changed: another request changed it (or removed the account) "
                "meanwhile. Retry with the password that is now in effect.",
            )
        logger.info("account %s changed its password (CHT-2136)", user.id)
        email_service = EmailService()
        if email_service.is_configured():
            subject, body = render_password_changed_notice()
            fire_and_forget(email_service.send(user.email, subject, body))
        await user.refresh()
        return user

    async def deactivate(self, user: OxydeUser, *, actor_id: str | None = None) -> list[str]:
        """Deactivate a person, and revoke what they hold (CHT-1704).

        Sign-in already refuses an inactive person's credentials on every
        request (CHT-1552); this makes the deactivation stick and leaves
        the audit row. In one transaction, under the writer lock taken
        first (CHT-1411):

        * refused with SoleOwnerDeactivationRefused while they are a
          team's only acting owner, as ``delete`` is (CHT-1865);
        * every live API key that signs in as them, or that they hold for
          an agent, is revoked (``is_active`` false), so reactivating the
          account does not bring any of them back: each is minted again;
        * the holder sessions acting as them or answered for by them, and
          the unredeemed codes and tickets that would start one, end;
          one IDENTITY event records the deactivation even when nothing
          else had to end (``revoke_for_principals``, as_holder);
        * the agent keys they held are reported ended too, which closes
          their sockets and push devices (``revoke_for_keys``; their
          sessions already ended above, so it writes no event of its own);
        * session identities they registered are retired, as on delete
          (CHT-1498).

        Agents they own stay active: another member can hold their keys.
        A login token (web or ``chaotic auth login``) is refused while
        the account is inactive, but one issued before the deactivation
        works again after a reactivation until it expires: nothing can
        revoke a login token yet (a per-user credential epoch, CHT-1624).

        Returns the ids of the keys revoked; an account already inactive
        is left alone (``[]``, no event). An agent is deactivated with
        ``AgentService`` instead (ValueError here).
        """
        if user.is_agent:
            raise ValueError("an agent is deactivated with AgentService, not UserService.deactivate")
        async with revoking():
            # Under the writer lock, so nothing read below can
            # change before the writes (CHT-1411), and a second call sees
            # the first one's result.
            await take_writer_lock()
            current = await OxydeUser.objects.get_or_none(id=user.id)
            if current is None or not current.is_active:
                if current is not None:
                    user.is_active = False
                return []
            sole = await TeamService().sole_owned_team_ids(user.id)
            if sole:
                teams = {t.id: t for t in await OxydeTeam.objects.filter(id__in=sole).all()}
                raise SoleOwnerDeactivationRefused(sole, [teams[t].key if t in teams else t for t in sole])
            own = await OxydeAPIKey.objects.filter(principal_user_id=user.id, is_active=True).all()
            held = await OxydeAPIKey.objects.filter(holder_user_id=user.id, is_active=True).all()
            key_ids = list(dict.fromkeys(k.id for k in [*own, *held]))
            if key_ids:
                await OxydeAPIKey.objects.filter(id__in=key_ids).update(is_active=False)
            await OxydeUser.objects.filter(id=user.id).update(is_active=False)
            identities = await AgentService()._retire_identities(
                user.id, actor_id=actor_id, reason=REASON_PRINCIPAL_DEACTIVATED,
            )
            revocations = RevocationService()
            await revocations.revoke_for_principals(
                [user.id], actor_id=actor_id, reason=REASON_PRINCIPAL_DEACTIVATED, as_holder=True,
                always_record=True,
            )
            agent_keys = [k.id for k in held if k.principal_user_id != user.id]
            if agent_keys:
                await revocations.revoke_for_keys(agent_keys, actor_id=actor_id, reason=REASON_PRINCIPAL_DEACTIVATED)
        from app.services.owner_service import OwnerService  # it imports this module

        await OwnerService().ask_anew(of=[user.id, *(i.id for i in identities)])
        user.is_active = False
        return key_ids

    async def delete(self, user: OxydeUser) -> None:
        """Delete a user, their agents and their memberships and API keys
        -- only if they authored nothing themselves.
        Invitations to their address are kept (CHT-1796).

        An agent that is more than theirs is not deleted with them but
        passes to its team's first-joined acting owner, as when a member
        is removed (CHT-2353): one they only inherited, one that authored
        work, and a registrar with an active identity that did, which
        deleting it would retire. Where its team has no owner who
        can act, an agent with work still refuses the delete, and the
        others are deleted.

        Refused with SoleOwnerDeletionRefused while the account is the
        only acting owner of a team (CHT-1865), checked under the writer
        lock with the deletes.

        Otherwise UserDeletionRefusedError (CHT-1467): the same rule
        AgentService.delete applies to one agent, so deleting the owner
        cannot be used to get around it. The other agents are deleted here, explicitly; the
        database's users.parent_user_id is ON DELETE RESTRICT (0020), so
        deleting a human who still has agents fails rather than cascades.
        A row naming the user as parent that is not an agent is never
        deleted along with them: its presence refuses the delete too.
        """
        from app.services.owner_service import OwnerService  # it imports this module

        agent_service = AgentService()
        passed: dict[tuple[str, str], list[tuple[OxydeUser, int, bool]]] = {}
        async with revoking():
            # Under SQLite's writer lock, so the sole-owner check
            # below and the deletes after it are one step. An owner leaving
            # at the same moment either commits first, and is seen here, or
            # waits, and then finds this account gone and is refused as the
            # last owner (CHT-1865).
            await take_writer_lock()
            sole = await TeamService().sole_owned_team_ids(user.id)
            if sole:
                teams = {t.id: t for t in await OxydeTeam.objects.filter(id__in=sole).all()}
                raise SoleOwnerDeletionRefused(
                    sole, [teams[t].key if t in teams else t for t in sole],
                )
            # Every row that names the user as parent, agent or not: the
            # RESTRICT applies to all of them (CHT-1467's review).
            children = await OxydeUser.objects.filter(
                parent_user_id=user.id
            ).order_by("created_at").all()
            agents = []
            non_agent_children = [child for child in children if not child.is_agent]
            counts = await agent_service.authored_counts(user.id)
            agents_with_work = []
            heirs: dict[str, list[str]] = {}
            passing: list[tuple[OxydeUser, str]] = []
            for agent in (child for child in children if child.is_agent):
                per_agent = await agent_service.authored_counts(agent.id)
                team_id, worked = agent.agent_team_id, any(per_agent.values())
                if team_id and team_id not in heirs:
                    heirs[team_id] = await TeamService().acting_owner_ids(team_id, excluding=user.id)
                kept = worked or agent.parent_inherited_at is not None or await self._identities_worked(agent)
                if kept and heirs.get(team_id):
                    passing.append((agent, heirs[team_id][0]))
                    continue
                agents.append(agent)
                if worked:
                    agents_with_work.append((agent, per_agent))
            if any(counts.values()) or agents_with_work or non_agent_children:
                raise UserDeletionRefusedError(user, counts, agents_with_work, non_agent_children)
            # The keys they hold for agents that stay go with them, below;
            # what hangs off those keys ends now, as on ``deactivate``.
            going = {user.id, *(agent.id for agent in agents)}
            held = [
                k for k in await OxydeAPIKey.objects.filter(holder_user_id=user.id, is_active=True).all()
                if k.principal_user_id not in going
            ]
            for agent, heir_id in passing:
                lost = sum(k.principal_user_id == agent.id for k in held)
                await agent_service.pass_on([agent], heir_id)
                passed.setdefault((agent.agent_team_id, heir_id), []).append((agent, lost, True))
            # Identities they (as a person registering for themself) or any
            # of their registrars registered are retired, not left alive
            # without a registrar (CHT-1498); ones they own are deleted
            # below with their other agents.
            retired = await agent_service._retire_identities(user.id)
            # The deletes below cascade their sessions away; revoking them
            # first moves the revocation epoch, so no cached validation
            # outlives the account (CHT-1523).
            revocations = RevocationService()
            await revocations.revoke_for_principals(
                [user.id], actor_id=None, reason=REASON_PRINCIPAL_DELETED, as_holder=True,
            )
            await revocations.revoke_for_principals(
                [agent.id for agent in agents], actor_id=None, reason=REASON_PRINCIPAL_DELETED,
            )
            if held:
                await revocations.revoke_for_keys(
                    [k.id for k in held], actor_id=None, reason=REASON_PRINCIPAL_DELETED,
                )
            projects = await OwnerService().leaving(list(going))
            for agent in agents:
                retired += await agent_service._retire_identities(agent.id)
                await TeamService().void_privileged_invitations_sent_by(agent.id, actor_id=agent.id)  # CHT-1504
                await OxydeAPIKey.objects.filter(principal_user_id=agent.id).delete()
                await agent.delete()
            # Each team's log says what the account took with it (CHT-1843).
            await TeamService().record_account_deleted(user.id)
            await OxydeTeamMember.objects.filter(user_id=user.id).delete()
            # Invitations *to* their address are left alone: they belong
            # to the inviting team, expire on their own, and signup never
            # proved the address, so deleting them let anyone sign up as
            # a pending invitee and wipe their invitations on every team
            # (CHT-1796). Member invitations they sent stay, with no
            # sender (team_invitations.invited_by is ON DELETE SET NULL,
            # CHT-1504); record_account_deleted voids admin and owner ones.
            # Their own keys, and the ones they hold for other people's
            # agents (CHT-1537).
            await OxydeAPIKey.objects.filter(principal_user_id=user.id).delete()
            await OxydeAPIKey.objects.filter(holder_user_id=user.id).delete()
            # Their inbox, and their name on entries in other inboxes
            # (CHT-1540).
            from app.services.inbox_service import InboxService
            await InboxService().forget_principals([user.id, *(agent.id for agent in agents)])
            # Their pictures, and their agents' (CHT-1992).
            from app.services.avatar_service import AvatarService
            await AvatarService.forget([user.id, *(agent.id for agent in agents)])
            await user.delete()
        await OwnerService().ask_anew(projects, of=[i.id for i in retired])
        # Their address is free now: an account 0034 left without one,
        # at the same address ignoring case, takes it (CHT-1827).
        # Fail-soft: the delete has happened; startup retries.
        await _give_free_addresses_safely()
        # An identity they had registered as themself is passed on, for its
        # work, but retired: nothing about it needs attention.
        active = {a.id for a in await OxydeUser.objects.filter(
            id__in=[agent.id for agent, _ in passing], is_active=True).all()} if passing else set()
        for (team_id, heir_id), released in passed.items():
            released = [r for r in released if r[0].id in active]
            await agent_service.notify_member_agents_released(
                team_id=team_id, released=released, removed=user, actor=None,
                new_owner=await self.get_by_id(heir_id), what="deleted their account",
            )

    @staticmethod
    async def _identities_worked(registrar: OxydeUser) -> bool:
        """Has an active identity `registrar` registered authored work?"""
        for identity in await OxydeUser.objects.filter(registered_by_id=registrar.id, is_active=True).all():
            if any((await AgentService().authored_counts(identity.id)).values()):
                return True
        return False

    async def list_users(self, skip: int = 0, limit: int = 100) -> list[OxydeUser]:
        """List all users."""
        return await OxydeUser.objects.offset(skip).limit(limit).all()
