"""Taking an address back from an unverified account at signup (CHT-1793).

Signup takes any address on trust, so anyone can register someone
else's address first, and the real owner then hears "Email already
registered" with no way in. With SMTP configured, a signup for an
address an account already holds now mails that address, and the
person who receives the mail can prove it by signing up again with the
code it carries:

* The mail carries a code only when the holding account is
  **replaceable** (``is_replaceable``): a person's account, active, not
  a superuser, whose address was never verified, and that nothing else
  in the database refers to (no team membership, issue, comment,
  document, attachment, API key, agent, session, grant, push device,
  picture, inbox entry or team log row: ``holds_anything``). Signing up
  again with that code deletes the holding account and creates the new
  one, already verified, in one transaction.
* Otherwise the mail says the address already has an account: sign in,
  or ask the server's admin to release the address. An agent's address
  is never mailed (it has no mailbox), but is answered the same.

The mail goes to the holding account's stored address, not the one
typed, so a mailbox that differs from it only in case proves nothing.

Signup must not tell anyone whether the holding account can be
replaced, so both cases do the same things in the same order and give
the same answers (PR #648 review, I1 and I3):

* The rate limit is checked first, before anything about the holder is
  read and before any row is written, so a 429 costs the same whoever
  holds the address and leaves nothing behind (re-review, R4).
* Every mail, and every agent's no-mail, makes a row and then sets its
  ``armed`` (true only for a code that went out), so every path makes
  the same writes (re-review, R3). The full replaceability check
  (``holds_anything``, every probe, whatever the first finds) runs for
  every row made.
* A code sent back is checked against the address's newest row, armed or
  not, and every failure is the same 400 ``invalid_verification_code``.
  Checking writes nothing.

The code is twelve characters of Crockford's base32 (about 60 bits,
shown ``XXXX-XXXX-XXXX``, read ignoring case, spaces and dashes), not
the six digits of a verification code: whoever sends wrong codes here
is by construction not the mailbox owner, so guessing must be hopeless
without any cap on tries. There is none, so wrong codes cannot use up
or kill the owner's code, and nobody can lock the owner out (PR #648
re-review, R1 and R2).

The answer to the signup is 400 ``email_registered_mailed``, so it says
no more than "Email already registered" did: only the mailbox learns
whether the account can be replaced. Without SMTP nothing can prove the
mailbox, so signup answers "Email already registered" as before and
nothing is ever replaced.

The codes are rows of ``email_verification_codes`` in a namespace of
their own: their ``email_hash`` is an HMAC of the address under a
different label from a verification code's (``hash_claim_email``), so
the verification rate limits and failure cap
(``app.services.email_verification_service``) never see them, and
signups cannot spend the holding account's verification budget or the
other way round. Their own limits are per address: one mail a minute,
five an hour. A code is bound to the holding account's id (``user_id``)
and lives fifteen minutes; only the newest mail's code works. A mail
that carries no code is recorded as an unarmed row, so it counts
against the same limits and supersedes an older code the same way.

Races: the code is spent (``used_at``) under SQLite's writer lock in the
same transaction that re-reads the holding account, checks it is still
replaceable and still at this address, deletes it and inserts the new
account. Two claimants with the one code: the second finds it used.
A holding account that gained data, or verified, after the code was
mailed is kept, and the claim refused (409 ``address_not_releasable``),
which only someone holding the mailed code can see.
"""
from __future__ import annotations

import hashlib
import hmac
import ipaddress
import logging
import secrets
import time
from typing import NoReturn

from oxyde import execute_raw

from app.db.write_guard import system_work
from app.config import get_settings
from app.oauth.ratelimit import SlidingWindowLimiter, address_bucket
from app.oxyde_models.email_verification import OxydeEmailVerificationCode
from app.oxyde_models.user import OxydeUser
from app.schemas.user import UserCreate
from app.services.email_service import EmailService
from app.services.email_verification_service import (
    CODE_TTL,
    FAILURE_WINDOW,
    HOURLY_LIMIT,
    HOURLY_WINDOW,
    RESEND_INTERVAL,
    VerificationRefused,
    _key,
    _now,
    _rate_limited,
    _seconds_until,
)
from app.utils.datetimes import ensure_utc
from app.utils.email_address import fold_email

logger = logging.getLogger(__name__)

# Columns that refer to a user without a foreign key. Each row in one of
# them makes the user not replaceable, as does a row in any column with
# a foreign key to ``users`` (found from the schema, so a new table is
# covered without a change here). ``tests/test_signup_claim.py`` fails
# when the schema gains a user-like column that is in neither.
NON_FK_REFERENCES: tuple[tuple[str, str], ...] = (
    ("inbox_entries", "recipient_user_id"),
    ("inbox_entries", "source_user_id"),
    ("inbox_entries", "handle_user_id"),  # whose @handle a notice is about (CHT-1778)
    ("issue_activities", "asked_by_id"),  # whose request a move carried out (CHT-2653)
    ("team_activities", "actor_id"),
    ("team_activities", "target_user_id"),
    ("user_avatars", "user_id"),
    ("users", "registered_by_id"),
    ("revocation_events", "target_id"),
)
# Foreign keys to ``users`` whose rows are not something the account
# holds: the replay cache of its idempotent requests (pruned, and
# cascaded away with the account).
IGNORED_FK_REFERENCES = frozenset({("idempotency_records", "user_id")})

REGISTERED_MESSAGE = (
    "An account already uses this email address. We have sent an email to it. "
    "If that account never verified the address and holds nothing, the email has a code: "
    "sign up again with the code to take the address (that account is deleted). "
    "Otherwise the email says what to do: sign in, or ask this server's admin to release the address."
)
NOT_RELEASABLE = (
    409, "address_not_releasable",
    "The account holding this email address has verified it or now holds data, so it cannot be "
    "replaced. Ask this server's admin to release the address.",
)


# Caps on the mails signups make, over every address (CHT-2259): a script
# naming every registered address it knows could otherwise make the server
# mail each of them five times an hour, burning the SMTP quota or getting
# the sender flagged. In memory and per process, like the OAuth limiters
# (app.oauth.ratelimit): a server run as several workers allows each its
# own budget, which is still a bound. Settings
# ``signup_mails_max_per_hour`` and ``signup_mails_max_per_ip_per_hour``.
signup_mails = SlidingWindowLimiter(3600)
signup_mails_by_ip = SlidingWindowLimiter(3600)
# Every signup, per source address (CHT-1860): signup answers "Email
# already registered" (or mails the holder), so it tells anyone whether an
# address has an account. This doesn't hide that, it bounds how many
# addresses one source can test an hour. Setting
# ``signup_max_per_ip_per_hour``.
signups_by_ip = SlidingWindowLimiter(3600)


def check_signup_rate(source_ip: str | None) -> None:
    """Count a signup from ``source_ip``, or raise 429
    ``signup_rate_limited`` past the hourly cap. A refused one is not
    counted, so a client that waits gets back in. Without a source
    address (a Unix socket) nothing is counted."""
    if not source_ip:
        return
    limit = get_settings().signup_max_per_ip_per_hour
    bucket = address_bucket(source_ip)
    retry = signups_by_ip.retry_after(bucket, limit)
    if not retry:
        signups_by_ip.allow(bucket, limit)  # room was just checked
        return
    if _is_local(source_ip):
        # Every client looks like this address when a proxy on this
        # machine doesn't pass the client's on (PR #733 review, I2): then
        # the cap is one budget for the whole server.
        _warn_throttled(
            "signup:" + bucket,
            "signup refused: %s reached the cap of %d an hour (SIGNUP_MAX_PER_IP_PER_HOUR). "
            "This is a local address: if a reverse proxy here forwards every client, all signups "
            "share this cap until the proxy sends X-Forwarded-For and FORWARDED_ALLOW_IPS trusts it",
            bucket, limit,
        )
    else:
        _warn_throttled(
            "signup:" + bucket,
            "signup refused: %s reached the cap of %d an hour (SIGNUP_MAX_PER_IP_PER_HOUR)", bucket, limit,
        )
    raise VerificationRefused(
        429, "signup_rate_limited",
        f"Too many sign-ups from your network in the last hour ({limit} at most). "
        f"Try again in {(retry + 59) // 60} min.",
        headers={"Retry-After": str(retry)},
    )


def _is_local(source_ip: str) -> bool:
    try:
        return ipaddress.ip_address(source_ip.split("%", 1)[0]).is_loopback
    except ValueError:  # not a plain address
        return False


_ALL = "*"


# When each cap's refusal was last logged: once per cap and source bucket
# every ten minutes, so a client looping refused signups cannot flood the
# log (PR #726 review, I1).
_LOG_EVERY = 600.0
_last_logged: dict[str, float] = {}


def _warn_throttled(key: str, message: str, *args) -> None:
    now = time.monotonic()
    if now - _last_logged.get(key, float("-inf")) < _LOG_EVERY:
        return
    if len(_last_logged) > 10_000:  # bounded like the limiters
        _last_logged.clear()
    _last_logged[key] = now
    logger.warning(message, *args)


def _check_mail_caps(source_ip: str | None) -> str | None:
    """Raise 429 if the server-wide or the source address's hourly cap on
    signup mails is reached; otherwise count this mail against both and
    return the source bucket, for `_give_back_mail_caps`."""
    settings = get_settings()
    bucket = address_bucket(source_ip) if source_ip else None
    retry = signup_mails.retry_after(_ALL, settings.signup_mails_max_per_hour)
    if retry:
        # An operator's only sign that legitimate claim mails are being
        # refused, perhaps because someone spent the budget on purpose.
        _warn_throttled(
            _ALL,
            "signup mail refused: the server-wide cap of %d an hour (SIGNUP_MAILS_MAX_PER_HOUR) is reached",
            settings.signup_mails_max_per_hour,
        )
        raise _rate_limited(
            "This server has sent too many sign-up emails in the last hour. "
            f"Try again in {(retry + 59) // 60} min, or sign in if you already have an account.", retry,
        )
    if bucket is not None:
        retry = signup_mails_by_ip.retry_after(bucket, settings.signup_mails_max_per_ip_per_hour)
        if retry:
            _warn_throttled(
                bucket,
                "signup mail refused: %s reached the cap of %d an hour (SIGNUP_MAILS_MAX_PER_IP_PER_HOUR)",
                bucket, settings.signup_mails_max_per_ip_per_hour,
            )
            raise _rate_limited(
                "Too many sign-up emails requested from your network in the last hour. "
                f"Try again in {(retry + 59) // 60} min, or sign in if you already have an account.", retry,
            )
    # Nothing awaits between the checks above and these, so neither can
    # refuse; checked rather than assumed (PR #726 review, M7), and not
    # with `assert`, which `python -O` drops along with the count itself
    # (re-review, N1).
    if bucket is not None and not signup_mails_by_ip.allow(bucket, settings.signup_mails_max_per_ip_per_hour):
        raise RuntimeError("signup mail cap changed between its check and its count")
    if not signup_mails.allow(_ALL, settings.signup_mails_max_per_hour):
        if bucket is not None:
            signup_mails_by_ip.give_back(bucket)
        raise RuntimeError("signup mail cap changed between its check and its count")
    return bucket


def _give_back_mail_caps(bucket: str | None) -> None:
    """Return the server-wide slot `_check_mail_caps` took for a mail that
    never went out, and ``bucket``'s too when given, so an SMTP outage does
    not turn into an hour of 429s once it is over (PR #726 review, I3).

    `give_back` drops the newest hit, which under concurrency may be
    another request's: the count stays right, and a slot frees at most a
    few seconds early, never late (re-review, N5)."""
    signup_mails.give_back(_ALL)
    if bucket is not None:
        signup_mails_by_ip.give_back(bucket)


def registered_mailed() -> VerificationRefused:
    """The one answer to a signup for a held address (module docstring)."""
    return VerificationRefused(400, "email_registered_mailed", REGISTERED_MESSAGE)


def hash_claim_email(email: str) -> str:
    """HMAC of the normalised address for signup claims: a label of its
    own, so these rows never meet a verification code's limits."""
    return hmac.new(_key(), f"signup-claim:{fold_email(email)}".encode(), hashlib.sha256).hexdigest()


def hash_claim_code(holder_id: str, code: str) -> str:
    """HMAC of a claim ``code`` (normalised), bound to the account it
    would replace."""
    normal = normalise_claim_code(code)
    return hmac.new(_key(), f"signup-claim-code:{holder_id}:{normal}".encode(), hashlib.sha256).hexdigest()


# Crockford's base32: no I, L, O or U, so nothing reads as another
# character. Twelve of them are 60 bits: past guessing at any rate the
# mail limits allow, so a claim code needs no cap on tries.
CLAIM_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"
CLAIM_CODE_LENGTH = 12
_CLAIM_LOOKALIKES = str.maketrans({"O": "0", "I": "1", "L": "1"})
INVALID_CLAIM_CODE_MESSAGE = (
    "That code is wrong or has expired, or a newer email replaced it. Check the latest email."
)


def new_claim_code() -> str:
    """A fresh claim code, shown in groups of four: ``XXXX-XXXX-XXXX``."""
    raw = "".join(secrets.choice(CLAIM_ALPHABET) for _ in range(CLAIM_CODE_LENGTH))
    return "-".join(raw[i:i + 4] for i in range(0, CLAIM_CODE_LENGTH, 4))


def normalise_claim_code(code: str) -> str:
    """A claim code as typed, compared ignoring case, spaces and dashes;
    O, I and L read as 0, 1 and 1, as Crockford's base32 has it."""
    kept = "".join(ch for ch in code.upper() if ch not in " -\t")
    return kept.translate(_CLAIM_LOOKALIKES)


def render_claim_email(code: str) -> tuple[str, str]:
    """(subject, body) of the mail that carries a claim code."""
    minutes = int(CODE_TTL.total_seconds() // 60)
    subject = "[Chaotic] Your sign-up code"
    body = (
        "Someone is creating a Chaotic account with this email address. An earlier\n"
        "account already uses it, but it never verified the address and holds nothing.\n"
        "\n"
        f"Your sign-up code is: {code}\n"
        "\n"
        "Enter it when you sign up again (`chaotic auth signup --code`, or the sign-up\n"
        "page) to take the address: the earlier account is deleted and the new one is\n"
        f"verified. It expires in {minutes} minutes.\n"
        "\n"
        "Entering it deletes that earlier account. If it is yours, don't enter the\n"
        "code: sign in to it instead.\n"
        "\n"
        "Never share this code with anyone. Chaotic will never ask you for it.\n"
        "\n"
        "If this wasn't you, ignore this email: without the code, nothing changes.\n"
        "\n"
        "— Chaotic"
    )
    return subject, body


def render_registered_notice() -> tuple[str, str]:
    """(subject, body) of the mail sent when the holding account cannot
    be replaced."""
    subject = "[Chaotic] This email address already has an account"
    body = (
        "Someone tried to create a Chaotic account with this email address, which\n"
        "already has one.\n"
        "\n"
        "If that was you and you know its password, sign in instead.\n"
        "\n"
        "If you never created that account, someone else registered your address.\n"
        "It can't be replaced from the sign-up page because it is verified or holds\n"
        "data: ask the server's admin to release the address.\n"
        "\n"
        "If this wasn't you, ignore this email: nothing has changed.\n"
        "\n"
        "— Chaotic"
    )
    return subject, body


async def user_references() -> list[tuple[str, str]]:
    """Every (table, column) that refers to a user: the schema's foreign
    keys to ``users`` (less ``IGNORED_FK_REFERENCES``) and
    ``NON_FK_REFERENCES``."""
    # raw: reads the schema
    rows = await execute_raw(
        "SELECT m.name AS tbl, p.\"from\" AS col FROM sqlite_master m "
        "JOIN pragma_foreign_key_list(m.name) p "
        "WHERE m.type = 'table' AND p.\"table\" = 'users' ORDER BY m.name, p.\"from\"",
        [],
    )
    found = [(row["tbl"], row["col"]) for row in rows]
    refs = [ref for ref in found if ref not in IGNORED_FK_REFERENCES]
    return refs + [ref for ref in NON_FK_REFERENCES if ref not in refs]


async def holds_anything(user_id: str) -> bool:
    """Whether any row anywhere refers to ``user_id`` (module docstring).
    Every probe runs, whatever an earlier one found, so the queries made
    do not depend on the answer. Table and column names come from the
    schema or the constants above, never from a request."""
    found = False
    for table, column in await user_references():
        # raw: the table and column come from the schema, not from a model
        rows = await execute_raw(f'SELECT 1 AS hit FROM "{table}" WHERE "{column}" = ? LIMIT 1', [user_id])
        found = found or bool(rows)
    return found


async def is_replaceable(user: OxydeUser) -> bool:
    """Whether a signup that proves the mailbox may replace ``user``.
    The probes run first, for every user, so a verified or agent holder
    costs the same queries as a replaceable one."""
    held = await holds_anything(user.id)
    flags_ok = (
        not user.is_agent and not user.is_superuser and user.is_active and user.email_verified_at is None
    )
    return flags_ok and not held


class SignupClaimService:
    """Mails a signup for a held address, and redeems the code it carries."""

    def __init__(self, email_service: EmailService | None = None):
        self.email = email_service or EmailService()

    @system_work("signing up: nobody to ask about yet")
    async def answer_taken(
        self, email: str, holders: list[OxydeUser], *, source_ip: str | None = None,
    ) -> NoReturn:
        """Mail the holding account about a signup for ``email``, then
        raise the one answer (400 ``email_registered_mailed``). The mail
        carries a code only when ``holders`` is one replaceable account;
        an agent is not mailed. Raises 429 over the limits (checked
        before anything else: the address's own, then the server-wide
        and ``source_ip``'s caps on signup mails, CHT-2259) and 502 when
        the send failed."""
        from app.db.transactions import atomic, take_writer_lock

        holder = holders[0]
        now = _now()
        email_hash = hash_claim_email(email)
        codes = OxydeEmailVerificationCode.objects
        code = new_claim_code()

        # The limit is checked before the row is written, under the
        # writer lock (taken first, CHT-1411), so two racing requests
        # cannot both pass and a refused one leaves no row behind
        # (PR #648 re-review, R4). The mail is sent after the commit.
        # The caps' slots are taken under the lock with the row; anything
        # that fails before the outcome (the insert, the commit, the
        # replaceability probes, the send itself raising, a cancelled
        # request) gives them back (PR #726 review, I3 and re-review N4).
        bucket, counted = None, False
        try:
            async with atomic():
                await take_writer_lock()
                await codes.filter(created_at__lte=now - FAILURE_WINDOW).delete()
                recent = await codes.filter(
                    email_hash=email_hash, created_at__gt=now - HOURLY_WINDOW,
                ).order_by("created_at").all()
                if recent and ensure_utc(recent[-1].created_at) > now - RESEND_INTERVAL:
                    retry = _seconds_until(ensure_utc(recent[-1].created_at) + RESEND_INTERVAL, now)
                    raise _rate_limited(
                        f"An email was sent to this address less than a minute ago. Wait {retry} s before trying again.",
                        retry,
                    )
                if len(recent) >= HOURLY_LIMIT:
                    retry = _seconds_until(ensure_utc(recent[-HOURLY_LIMIT].created_at) + HOURLY_WINDOW, now)
                    raise _rate_limited(
                        f"Too many emails sent to this address in the last hour ({HOURLY_LIMIT} at most). "
                        f"Try again in {(retry + 59) // 60} min.", retry,
                    )
                # Counted for an agent's no-mail too, so the caps cannot tell
                # an agent's address from a person's.
                bucket = _check_mail_caps(source_ip)
                counted = True
                row = await codes.create(
                    email_hash=email_hash,
                    user_id=holder.id,
                    code_hash=hash_claim_code(holder.id, code),
                    armed=False,
                    expires_at=now + CODE_TTL,
                    attempts=0,
                    created_at=now,
                )


            # Only now, and always in full (module docstring).
            replaceable = await is_replaceable(holder) and len(holders) == 1
            sent = True
            if not holder.is_agent:
                subject, body = render_claim_email(code) if replaceable else render_registered_notice()
                sent = await self.email.send(holder.email, subject, body)
            # The same write on every path (re-review, R3): armed only for a
            # code that went out.
            await codes.filter(id=row.id).update(armed=replaceable and sent)
        except BaseException:
            if counted:
                _give_back_mail_caps(bucket)
            raise
        if not sent:
            # The relay refused or failed: the server-wide slot comes back,
            # so an outage is not followed by an hour of 429s; the source's
            # stays, so addresses a relay refuses cannot be used to open
            # SMTP sessions without bound (re-review, N2).
            _give_back_mail_caps(None)
            raise VerificationRefused(
                502, "email_send_failed",
                "The email to this address could not be sent: the server's mail relay failed. "
                "Try again later, or ask the server's operator to check its SMTP settings.",
            )
        raise registered_mailed()

    @system_work("signing up: nobody to ask about yet")
    async def claim(self, user_in: UserCreate, holders: list[OxydeUser]) -> OxydeUser:
        """Redeem ``user_in.verification_code``: replace the one holding
        account with a new, verified one and return it.

        400 ``invalid_verification_code`` for a wrong, expired, used or
        superseded code, and for any code when the newest mail carried
        none. A wrong code changes nothing (module docstring).
        409 ``address_not_releasable`` when the code is right but the
        holding account has since verified or gained data. EmailTakenError
        when another account took the address meanwhile."""
        from app.services.credential_events import revoking
        from app.services.revocation_service import REASON_PRINCIPAL_DELETED, RevocationService
        from app.db.transactions import take_writer_lock
        from app.services.user_service import UserService

        invalid = VerificationRefused(400, "invalid_verification_code", INVALID_CLAIM_CODE_MESSAGE)
        code = normalise_claim_code(user_in.verification_code or "")
        now = _now()
        email_hash = hash_claim_email(user_in.email)
        codes = OxydeEmailVerificationCode.objects

        holder = holders[0]
        # Only the newest mail's code works, and checking one writes
        # nothing: there are no tries to spend, so wrong codes cannot
        # kill the owner's (re-review, R1).
        latest = await codes.filter(email_hash=email_hash).order_by("-created_at").first()
        if latest is None or latest.used_at is not None or ensure_utc(latest.expires_at) <= now:
            raise invalid
        matches = hmac.compare_digest(latest.code_hash, hash_claim_code(holder.id, code))
        if not (matches and latest.armed and latest.user_id == holder.id and len(holders) == 1):
            raise invalid

        # Hashed before the transaction: bcrypt must never run while the
        # writer lock is held (PR #724 review, I1).
        from app.utils.security import get_password_hash_off_loop

        hashed_password = await get_password_hash_off_loop(user_in.password)

        # The mailbox is proved. Everything from here is one transaction
        # under the writer lock, taken first (CHT-1411).
        async with revoking():
            await take_writer_lock()
            if not await codes.filter(id=latest.id, used_at__isnull=True).update(used_at=now):
                raise invalid
            current = await OxydeUser.objects.get_or_none(id=holder.id)
            # Only the account still at this address: one that moved to
            # another address since is not in the way, and stays.
            if current is not None and fold_email(current.email) == fold_email(user_in.email):
                if not await is_replaceable(current):
                    raise VerificationRefused(*NOT_RELEASABLE)
                # Nothing refers to it, so nothing cascades; this ends any
                # socket or cached validation still acting as it.
                await RevocationService().revoke_for_principals(
                    [current.id], actor_id=None, reason=REASON_PRINCIPAL_DELETED, as_holder=True,
                )
                await OxydeUser.objects.filter(id=current.id).delete()
            return await UserService().create(user_in, verified_at=now, hashed_password=hashed_password)
