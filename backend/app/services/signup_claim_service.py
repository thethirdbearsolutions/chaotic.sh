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
  read, so a 429 costs the same whoever holds the address.
* Every mail, and every agent's no-mail, makes a row; only a code's row
  is armed. The full replaceability check (``holds_anything``, every
  probe, whatever the first finds) runs for every row made.
* A code sent back spends one of the five tries of the address's newest
  row, armed or not, and every failure is the same 400
  ``invalid_verification_code``. Five tries kill that row; the next mail
  makes a fresh one. There is no daily cap per address, so a stranger
  cannot lock the owner out for a day (review, I2): at most five mails
  an hour and five tries each bound guessing to 25 an hour against a
  million codes. (A stranger can still kill the newest code with five
  wrong tries; the owner then asks for another mail.)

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
and lives fifteen minutes with five tries; a mail that carries no code
is recorded as an unarmed row, so it counts against the same limits and
takes tries the same way.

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
from typing import NoReturn

from oxyde import F, execute_raw

from app.oxyde_models.email_verification import OxydeEmailVerificationCode
from app.oxyde_models.user import OxydeUser
from app.schemas.user import UserCreate
from app.services.email_service import EmailService
from app.services.email_verification_service import (
    CODE_TTL,
    FAILURE_WINDOW,
    HOURLY_LIMIT,
    HOURLY_WINDOW,
    INVALID_CODE_MESSAGE,
    MAX_ATTEMPTS,
    RESEND_INTERVAL,
    VerificationRefused,
    _key,
    _now,
    _rate_limited,
    _seconds_until,
    new_code,
)
from app.utils.datetimes import ensure_utc
from app.utils.email_address import fold_email

# Columns that refer to a user without a foreign key. Each row in one of
# them makes the user not replaceable, as does a row in any column with
# a foreign key to ``users`` (found from the schema, so a new table is
# covered without a change here). ``tests/test_signup_claim.py`` fails
# when the schema gains a user-like column that is in neither.
NON_FK_REFERENCES: tuple[tuple[str, str], ...] = (
    ("inbox_entries", "recipient_user_id"),
    ("inbox_entries", "source_user_id"),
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
NOT_RELEASABLE = VerificationRefused(
    409, "address_not_releasable",
    "The account holding this email address has verified it or now holds data, so it cannot be "
    "replaced. Ask this server's admin to release the address.",
)


def registered_mailed() -> VerificationRefused:
    """The one answer to a signup for a held address (module docstring)."""
    return VerificationRefused(400, "email_registered_mailed", REGISTERED_MESSAGE)


def hash_claim_email(email: str) -> str:
    """HMAC of the normalised address for signup claims: a label of its
    own, so these rows never meet a verification code's limits."""
    return hmac.new(_key(), f"signup-claim:{fold_email(email)}".encode(), hashlib.sha256).hexdigest()


def hash_claim_code(holder_id: str, code: str) -> str:
    """HMAC of a claim ``code``, bound to the account it would replace."""
    return hmac.new(_key(), f"signup-claim-code:{holder_id}:{code}".encode(), hashlib.sha256).hexdigest()


def render_claim_email(code: str) -> tuple[str, str]:
    """(subject, body) of the mail that carries a claim code."""
    minutes = int(CODE_TTL.total_seconds() // 60)
    subject = "[Chaotic] Your sign-up code"
    body = (
        "Someone is creating a Chaotic account with this email address. An earlier\n"
        "account already uses it, but it never verified the address and holds nothing.\n"
        "\n"
        f"Your verification code is: {code}\n"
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

    async def answer_taken(self, email: str, holders: list[OxydeUser]) -> NoReturn:
        """Mail the holding account about a signup for ``email``, then
        raise the one answer (400 ``email_registered_mailed``). The mail
        carries a code only when ``holders`` is one replaceable account;
        an agent is not mailed. Raises 429 over the limits (checked
        before anything else) and 502 when the send failed."""
        holder = holders[0]
        now = _now()
        email_hash = hash_claim_email(email)
        codes = OxydeEmailVerificationCode.objects
        await codes.filter(created_at__lte=now - FAILURE_WINDOW).delete()

        # As request_code: insert (unarmed) first, then count, so two
        # racing requests cannot both be sent.
        code = new_code()
        row = await codes.create(
            email_hash=email_hash,
            user_id=holder.id,
            code_hash=hash_claim_code(holder.id, code),
            armed=False,
            expires_at=now + CODE_TTL,
            attempts=0,
            created_at=now,
        )
        recent = await codes.filter(
            email_hash=email_hash, created_at__gt=now - HOURLY_WINDOW,
        ).order_by("created_at").all()
        others = [r for r in recent if r.id != row.id]
        refusal = None
        if others and ensure_utc(others[-1].created_at) > now - RESEND_INTERVAL:
            retry = _seconds_until(ensure_utc(others[-1].created_at) + RESEND_INTERVAL, now)
            refusal = _rate_limited(
                f"An email was sent to this address less than a minute ago. Wait {retry} s before trying again.",
                retry,
            )
        elif len(others) >= HOURLY_LIMIT:
            retry = _seconds_until(ensure_utc(others[-HOURLY_LIMIT].created_at) + HOURLY_WINDOW, now)
            refusal = _rate_limited(
                f"Too many emails sent to this address in the last hour ({HOURLY_LIMIT} at most). "
                f"Try again in {(retry + 59) // 60} min.", retry,
            )
        if refusal is not None:
            await codes.filter(id=row.id).delete()
            raise refusal

        # Only now, and always in full (module docstring).
        replaceable = await is_replaceable(holder) and len(holders) == 1
        if holder.is_agent:
            raise registered_mailed()
        subject, body = render_claim_email(code) if replaceable else render_registered_notice()
        if not await self.email.send(holder.email, subject, body):
            raise VerificationRefused(
                502, "email_send_failed",
                "The email to this address could not be sent: the server's mail relay failed. "
                "Try again later, or ask the server's operator to check its SMTP settings.",
            )
        if replaceable:
            await codes.filter(id=row.id).update(armed=True)
        raise registered_mailed()

    async def claim(self, user_in: UserCreate, holders: list[OxydeUser]) -> OxydeUser:
        """Redeem ``user_in.verification_code``: replace the one holding
        account with a new, verified one and return it.

        400 ``invalid_verification_code`` for a wrong, expired, used-up or
        superseded code, and for any code when the newest mail carried
        none: it spends a try of the address's newest row either way
        (module docstring).
        409 ``address_not_releasable`` when the code is right but the
        holding account has since verified or gained data. EmailTakenError
        when another account took the address meanwhile."""
        from app.services.credential_events import revoking
        from app.services.revocation_service import REASON_PRINCIPAL_DELETED, RevocationService
        from app.services.user_service import UserService

        invalid = VerificationRefused(400, "invalid_verification_code", INVALID_CODE_MESSAGE)
        code = (user_in.verification_code or "").strip()
        now = _now()
        email_hash = hash_claim_email(user_in.email)
        codes = OxydeEmailVerificationCode.objects

        holder = holders[0]
        # The newest row, armed or not, so a holder that was mailed no
        # code loses tries exactly as one that was.
        latest = await codes.filter(email_hash=email_hash).order_by("-created_at").first()
        if latest is None or latest.used_at is not None or ensure_utc(latest.expires_at) <= now:
            raise invalid
        spent = await codes.filter(
            id=latest.id, attempts__lt=MAX_ATTEMPTS, used_at__isnull=True, expires_at__gt=now,
        ).update(attempts=F("attempts") + 1)
        matches = hmac.compare_digest(latest.code_hash, hash_claim_code(holder.id, code))
        if not (spent and matches and latest.armed and latest.user_id == holder.id and len(holders) == 1):
            raise invalid

        # The mailbox is proved. Everything from here is one transaction
        # under the writer lock, taken first (CHT-1411).
        async with revoking():
            await execute_raw("UPDATE team_members SET role = role WHERE 0")
            if not await codes.filter(id=latest.id, used_at__isnull=True).update(used_at=now):
                raise invalid
            current = await OxydeUser.objects.get_or_none(id=holder.id)
            # Only the account still at this address: one that moved to
            # another address since is not in the way, and stays.
            if current is not None and fold_email(current.email) == fold_email(user_in.email):
                if not await is_replaceable(current):
                    raise NOT_RELEASABLE
                # Nothing refers to it, so nothing cascades; this ends any
                # socket or cached validation still acting as it.
                await RevocationService().revoke_for_principals(
                    [current.id], actor_id=None, reason=REASON_PRINCIPAL_DELETED, as_holder=True,
                )
                await OxydeUser.objects.filter(id=current.id).delete()
            return await UserService().create(user_in, verified_at=now)
