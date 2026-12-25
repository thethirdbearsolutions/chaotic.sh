"""Taking an address back from an unverified account at signup (CHT-1793).

No real email is sent: the fixtures from test_email_verification replace
EmailService.send with a recorder and turn SMTP on or off.
"""
import re
from datetime import datetime, timedelta, timezone

import pytest
from oxyde import execute_raw

from app.oxyde_models.email_verification import OxydeEmailVerificationCode
from app.oxyde_models.user import OxydeUser
from app.services import signup_claim_service as scs
from app.utils.security import create_access_token, get_password_hash

from app.config import get_settings
from app.services.email_service import EmailService

from .test_email_verification import Outbox


@pytest.fixture(autouse=True)
def _fresh_settings():
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


@pytest.fixture
def no_smtp(monkeypatch):
    monkeypatch.delenv("SMTP_HOST", raising=False)
    get_settings.cache_clear()


@pytest.fixture
def outbox(monkeypatch):
    """SMTP on, and EmailService.send recording instead of sending."""
    monkeypatch.setenv("SMTP_HOST", "smtp.example.com")
    get_settings.cache_clear()
    box = Outbox()

    async def send(self, to, subject, body):
        return await box.send(self, to, subject, body)

    monkeypatch.setattr(EmailService, "send", send)
    return box

@pytest.fixture
def many_signups(monkeypatch):
    """Lift the per-source signup cap (CHT-1860) for a test that sends many
    signups from the one test client to check codes, not rates."""
    monkeypatch.setenv("SIGNUP_MAX_PER_IP_PER_HOUR", "1000")
    get_settings.cache_clear()


SIGNUP = "/api/auth/signup"
NEW = {"email": "test@example.com", "password": "newpassword123", "name": "Real Owner"}


async def _signup(client, code: str | None = None, **overrides):
    body = {**NEW, **overrides}
    if code is not None:
        body["verification_code"] = code
    return await client.post(SIGNUP, json=body)


CLAIM_CODE = re.compile(r"sign-up code is: ([0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4})")
WRONG = "0000-0000-0000"


def _has_code(box: Outbox) -> bool:
    return CLAIM_CODE.search(box.sent[-1][2]) is not None


def _claim_code(box: Outbox) -> str:
    return CLAIM_CODE.search(box.sent[-1][2]).group(1)


async def _claim_rows(email: str = "test@example.com") -> list[OxydeEmailVerificationCode]:
    return await OxydeEmailVerificationCode.objects.filter(
        email_hash=scs.hash_claim_email(email),
    ).order_by("created_at").all()


async def _age_claim_rows(by: timedelta) -> None:
    for row in await _claim_rows():
        await OxydeEmailVerificationCode.objects.filter(id=row.id).update(
            created_at=row.created_at - by, expires_at=row.expires_at - by,
        )


async def _login(client, email: str, password: str):
    return await client.post("/api/auth/login", json={"email": email, "password": password})


class TestWithoutSmtp:
    async def test_a_held_address_is_refused_as_before(self, client, test_user, no_smtp):
        response = await _signup(client)
        assert response.status_code == 400
        assert response.json()["detail"] == "Email already registered"

    async def test_a_code_changes_nothing(self, client, test_user, no_smtp):
        response = await _signup(client, code="123456")
        assert response.status_code == 400
        assert response.json()["detail"] == "Email already registered"
        assert await OxydeUser.objects.get_or_none(id=test_user.id) is not None


class TestReclaim:
    async def test_the_mailbox_owner_takes_the_address(self, client, test_user, outbox):
        first = await _signup(client)
        assert first.status_code == 400
        assert first.json()["detail"]["error_code"] == "email_registered_mailed"
        [(to, subject, _body)] = outbox.sent
        assert to == "test@example.com"
        assert "sign-up code" in subject
        assert _has_code(outbox)

        response = await _signup(client, code=_claim_code(outbox))
        assert response.status_code == 201, response.text
        body = response.json()
        assert body["id"] != test_user.id
        assert body["email"] == "test@example.com"
        assert body["name"] == "Real Owner"
        assert body["email_verified_at"] is not None
        assert await OxydeUser.objects.get_or_none(id=test_user.id) is None
        assert (await _login(client, "test@example.com", "newpassword123")).status_code == 200
        assert (await _login(client, "test@example.com", "testpassword123")).status_code == 401
        # The squatter's login token no longer works.
        old = {"Authorization": f"Bearer {create_access_token(data={'sub': test_user.id})}"}
        assert (await client.get("/api/auth/me", headers=old)).status_code == 401

    async def test_a_case_variant_takes_the_address_as_typed(self, client, test_user, outbox):
        await _signup(client, email="Test@Example.com")
        # Mailed to the holder's stored address, not the typed one
        # (PR #648 review, M1).
        assert outbox.sent[-1][0] == "test@example.com"
        response = await _signup(client, code=_claim_code(outbox), email="Test@Example.com")
        assert response.status_code == 201, response.text
        assert response.json()["email"] == "Test@example.com"

    async def test_a_code_is_used_once(self, client, test_user, outbox):
        await _signup(client)
        code = _claim_code(outbox)
        assert (await _signup(client, code=code)).status_code == 201
        again = await _signup(client, code=code, password="thirdpassword1")
        assert again.status_code == 400
        assert again.json()["detail"]["error_code"] == "invalid_verification_code"
        assert (await _login(client, "test@example.com", "newpassword123")).status_code == 200

    async def test_two_concurrent_claims_with_one_code_make_one_account(self, client, test_user, outbox):
        """Two claimants send the right code at once (PR #648 review, M3):
        exactly one account is made, and the other claim is refused."""
        import asyncio
        await _signup(client)
        code = _claim_code(outbox)
        first, second = await asyncio.gather(
            _signup(client, code=code),
            _signup(client, code=code, password="otherpassword1", name="Other"),
        )
        statuses = sorted([first.status_code, second.status_code])
        assert statuses == [201, 400], (first.text, second.text)
        loser = first if first.status_code == 400 else second
        assert loser.json()["detail"]["error_code"] in ("invalid_verification_code", "email_registered_mailed")
        users = await OxydeUser.objects.all()
        assert len(users) == 1
        assert users[0].email_verified_at is not None
        assert users[0].id != test_user.id

    async def test_a_code_spent_between_the_check_and_the_lock_is_refused(
        self, client, test_user, outbox, monkeypatch,
    ):
        """The in-transaction spend is what orders two claimants: one
        whose code was spent after its check but before it took the lock
        finds it used."""
        from app.utils import security
        from app.schemas.user import UserCreate
        await _signup(client)
        code = _claim_code(outbox)
        [row] = await _claim_rows()
        original = security.get_password_hash_off_loop

        async def spend_first(password):  # the last thing before the transaction
            await OxydeEmailVerificationCode.objects.filter(id=row.id).update(used_at=datetime.now(timezone.utc))
            return await original(password)

        monkeypatch.setattr(security, "get_password_hash_off_loop", spend_first)
        holders = [await OxydeUser.objects.get(id=test_user.id)]
        with pytest.raises(scs.VerificationRefused) as refused:
            await scs.SignupClaimService().claim(UserCreate(**NEW, verification_code=code), holders)
        assert refused.value.error_code == "invalid_verification_code"
        assert await OxydeUser.objects.get_or_none(id=test_user.id) is not None

    async def test_a_wrong_code_is_refused_and_changes_nothing(self, client, test_user, outbox, many_signups):
        await _signup(client)
        [before] = await _claim_rows()
        for _ in range(20):
            response = await _signup(client, code=WRONG)
            assert response.status_code == 400
            assert response.json()["detail"]["error_code"] == "invalid_verification_code"
        [after] = await _claim_rows()
        assert after.model_dump() == before.model_dump()
        assert (await _signup(client, code=_claim_code(outbox))).status_code == 201

    @pytest.mark.parametrize("typed", ["lower", "nodash", "spaces", "lookalikes"])
    async def test_the_code_is_read_loosely(self, client, test_user, outbox, typed):
        await _signup(client)
        code = _claim_code(outbox)
        raw = code.replace("-", "")
        entered = {
            "lower": code.lower(),
            "nodash": raw,
            "spaces": f" {raw[:4]} {raw[4:8]} {raw[8:]} ",
            "lookalikes": code.replace("0", "O").replace("1", "l"),
        }[typed]
        assert (await _signup(client, code=entered)).status_code == 201

    def test_the_code_is_twelve_unambiguous_characters(self):
        for _ in range(50):
            code = scs.new_claim_code()
            assert re.fullmatch(r"[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}", code)

    async def test_an_expired_code_is_refused(self, client, test_user, outbox):
        await _signup(client)
        await _age_claim_rows(timedelta(minutes=16))
        response = await _signup(client, code=_claim_code(outbox))
        assert response.json()["detail"]["error_code"] == "invalid_verification_code"

    async def test_a_code_without_a_mail_is_refused(self, client, test_user, outbox):
        response = await _signup(client, code=WRONG)
        assert response.status_code == 400
        assert response.json()["detail"]["error_code"] == "invalid_verification_code"
        assert outbox.sent == []

    async def test_a_strangers_wrong_code_loop_does_not_stop_the_owner(
        self, client, test_user, outbox, many_signups,
    ):
        """PR #648 re-review, R1: wrong codes, as many as anyone sends,
        neither use up nor kill the owner's code. (The stranger and owner
        share the test client's address here; in use they don't, and the
        per-source signup cap, CHT-1860, slows only the stranger.)"""
        await _signup(client)
        code = _claim_code(outbox)
        for i in range(200):
            await _signup(client, code=f"{i:04d}-0000-0000")
        response = await _signup(client, code=code)
        assert response.status_code == 201, response.text

    async def test_a_new_mail_supersedes_the_older_code(self, client, test_user, outbox):
        await _signup(client)
        old = _claim_code(outbox)
        await _age_claim_rows(timedelta(minutes=2))
        await _signup(client)
        new = _claim_code(outbox)
        if old != new:
            assert (await _signup(client, code=old)).status_code == 400
        assert (await _signup(client, code=new)).status_code == 201

    async def test_the_holding_accounts_own_code_cannot_claim(self, client, test_user, auth_headers, outbox):
        """A verification code mailed for the holding account is not a claim code."""
        assert (await client.post("/api/auth/email-verification", headers=auth_headers)).status_code == 202
        response = await _signup(client, code=outbox.last_code())
        assert response.json()["detail"]["error_code"] == "invalid_verification_code"

    async def test_a_claim_code_does_not_verify_the_holding_account(self, client, test_user, auth_headers, outbox):
        await _signup(client)
        response = await client.post(
            "/api/auth/email-verification/confirm", headers=auth_headers, json={"code": _claim_code(outbox)},
        )
        assert response.status_code == 400

    async def test_a_free_address_ignores_a_code(self, client, db, outbox):
        response = await _signup(client, code="123456")
        assert response.status_code == 201, response.text
        assert response.json()["email_verified_at"] is None
        assert outbox.sent == []

    async def test_a_holder_that_moved_away_is_kept(self, client, test_user, outbox):
        await _signup(client)
        code = _claim_code(outbox)
        await OxydeUser.objects.filter(id=test_user.id).update(email="moved@example.com", email_folded="moved@example.com")
        from app.schemas.user import UserCreate
        made = await scs.SignupClaimService().claim(UserCreate(**NEW, verification_code=code), [test_user])
        assert made.email == "test@example.com"
        assert await OxydeUser.objects.get_or_none(id=test_user.id) is not None


class TestNotReplaceable:
    async def test_the_answer_is_the_same_and_the_mail_has_no_code(self, client, test_user, test_team, outbox):
        """A team member holds data: the mail says to sign in or ask an
        admin, and the answer cannot be told apart from a replaceable one."""
        held = await _signup(client)
        assert held.status_code == 400
        [(to, subject, body)] = outbox.sent
        assert to == "test@example.com"
        assert not _has_code(outbox)
        assert "admin to release" in body
        # The same answer as for a replaceable account.
        await client.post(SIGNUP, json={"email": "free@example.com", "password": "password123", "name": "F"})
        await OxydeUser.objects.filter(email="free@example.com").update(email_verified_at=None)
        free = await _signup(client, email="free@example.com")
        assert _has_code(outbox)
        assert free.status_code == held.status_code
        assert free.json() == held.json()

    async def test_a_verified_account_is_never_replaced(self, client, test_user, outbox):
        await OxydeUser.objects.filter(id=test_user.id).update(email_verified_at=datetime.now(timezone.utc))
        await _signup(client)
        assert not _has_code(outbox)
        response = await _signup(client, code="123456")
        assert response.json()["detail"]["error_code"] == "invalid_verification_code"
        assert await OxydeUser.objects.get_or_none(id=test_user.id) is not None

    async def test_data_gained_after_the_mail_keeps_the_account(self, client, test_user, outbox):
        """The code was mailed while it held nothing; it made an API key
        since. The code is right, so the claimant may hear why."""
        from app.schemas.api_key import APIKeyCreate
        from app.services.api_key_service import APIKeyService
        await _signup(client)
        assert _has_code(outbox)
        await APIKeyService().create(test_user.id, APIKeyCreate(name="k"))
        response = await _signup(client, code=_claim_code(outbox))
        assert response.status_code == 409
        assert response.json()["detail"]["error_code"] == "address_not_releasable"
        assert await OxydeUser.objects.get_or_none(id=test_user.id) is not None

    async def test_verified_after_the_mail_keeps_the_account(self, client, test_user, outbox):
        await _signup(client)
        await OxydeUser.objects.filter(id=test_user.id).update(email_verified_at=datetime.now(timezone.utc))
        response = await _signup(client, code=_claim_code(outbox))
        assert response.status_code == 409
        assert await OxydeUser.objects.get_or_none(id=test_user.id) is not None


class TestReplaceable:
    async def test_an_empty_unverified_account_is_replaceable(self, test_user):
        assert await scs.is_replaceable(test_user) is True

    @pytest.mark.parametrize("field, value", [
        ("is_superuser", True), ("is_active", False), ("email_verified_at", datetime.now(timezone.utc)),
    ])
    async def test_flags_make_it_not_replaceable(self, test_user, field, value):
        await OxydeUser.objects.filter(id=test_user.id).update(**{field: value})
        assert await scs.is_replaceable(await OxydeUser.objects.get(id=test_user.id)) is False

    async def test_a_team_membership(self, test_user, test_team):
        assert await scs.is_replaceable(test_user) is False

    async def test_an_api_key(self, test_user):
        from app.services.api_key_service import APIKeyService
        from app.schemas.api_key import APIKeyCreate
        await APIKeyService().create(test_user.id, APIKeyCreate(name="k"))
        assert await scs.is_replaceable(test_user) is False

    async def test_an_agent(self, test_user, test_team):
        from app.oxyde_models.team import OxydeTeamMember
        from app.schemas.agent import AgentCreate
        from app.services.agent_service import AgentService
        await AgentService().create(AgentCreate(name="Bot"), test_user, test_team.id)
        await OxydeTeamMember.objects.filter(user_id=test_user.id).delete()
        assert await scs.holds_anything(test_user.id) is True

    async def test_a_non_foreign_key_reference(self, test_user):
        await OxydeUser.objects.create(
            email="other@example.com", hashed_password=get_password_hash("password123"), name="Other",
            registered_by_id=test_user.id,
        )
        assert await scs.is_replaceable(test_user) is False

    async def test_an_idempotency_record_is_not_holding_anything(self, test_user):
        refs = await scs.user_references()
        assert ("idempotency_records", "user_id") not in refs
        assert ("team_members", "user_id") in refs
        assert ("issues", "creator_id") in refs
        assert ("users", "parent_user_id") in refs

    async def test_every_id_column_without_a_foreign_key_is_decided(self, db):
        """Every column that looks like a reference (``*_id``, ``*_ids``,
        ``*_by``, ``*_to``) and has no foreign key must be classified:
        in NON_FK_REFERENCES (it names a user) or listed here (it does
        not). A new one fails here until someone decides (PR #648 review,
        M2). Columns with a foreign key are decided by the schema. It
        classifies by name suffix only: a column named otherwise, or user
        ids stored inside JSON text, is not seen (re-review, R5)."""
        not_users = {
            ("auth_tokens", "scope_project_ids"),
            ("auth_tokens", "auth_request_id"),
            ("auth_tokens", "replaces_id"),
            ("email_verification_codes", "user_id"),  # the address's history (module docstring)
            ("email_verification_codes", "invitation_id"),
            ("email_verification_codes", "team_id"),
            ("holder_sessions", "grant_id"),
            ("holder_sessions", "scope_project_ids"),
            ("holder_sessions", "superseded_by_id"),  # a session
            ("inbox_entries", "team_id"),
            ("inbox_entries", "project_id"),
            ("inbox_entries", "issue_id"),
            ("inbox_entries", "document_id"),
            ("inbox_entries", "ritual_id"),
            ("inbox_entries", "comment_id"),
            ("issue_activities", "comment_id"),
            ("issue_aliases", "project_id"),
            ("issue_search_rows", "issue_id"),
            ("projects", "default_epic_id"),
            ("push_devices", "installation_id"),
            ("push_devices", "vapid_key_id"),
            ("ritual_groups", "last_selected_ritual_id"),
            ("team_activities", "team_id"),
            ("team_activities", "invitation_id"),
        }
        columns = await execute_raw(
            "SELECT m.name AS tbl, p.name AS col FROM sqlite_master m JOIN pragma_table_info(m.name) p "
            "WHERE m.type = 'table' AND m.name NOT LIKE 'sqlite_%'", [],
        )
        keyed = await execute_raw(
            "SELECT m.name AS tbl, p.\"from\" AS col FROM sqlite_master m "
            "JOIN pragma_foreign_key_list(m.name) p WHERE m.type = 'table'", [],
        )
        with_fk = {(row["tbl"], row["col"]) for row in keyed}
        reference = re.compile(r"(_id|_ids|_by|_to)$")
        undecided = sorted(
            (row["tbl"], row["col"]) for row in columns
            if reference.search(row["col"])
            and (row["tbl"], row["col"]) not in with_fk
            and (row["tbl"], row["col"]) not in set(scs.NON_FK_REFERENCES) | not_users
        )
        assert undecided == []


class TestLimits:
    async def test_one_mail_a_minute(self, client, test_user, outbox):
        await _signup(client)
        response = await _signup(client)
        assert response.status_code == 429
        assert int(response.headers["Retry-After"]) <= 60
        assert len(outbox.sent) == 1

    async def test_five_an_hour(self, client, test_user, outbox):
        for _ in range(5):
            assert (await _signup(client)).status_code == 400
            await _age_claim_rows(timedelta(minutes=2))
        response = await _signup(client)
        assert response.status_code == 429
        assert len(outbox.sent) == 5

    async def test_signups_do_not_spend_the_holders_verification_budget(
        self, client, test_user, auth_headers, outbox,
    ):
        await _signup(client)
        response = await client.post("/api/auth/email-verification", headers=auth_headers)
        assert response.status_code == 202

    async def test_a_failed_send_is_a_502(self, client, test_user, outbox):
        outbox.fail = True
        response = await _signup(client)
        assert response.status_code == 502
        assert response.json()["detail"]["error_code"] == "email_send_failed"
        assert all(not row.armed for row in await _claim_rows())

    async def test_several_legacy_holders_get_no_code(self, client, db, outbox):
        from .test_email_verification import _make_legacy_variant, _make_user
        await _make_user("Pair@example.com")
        await _make_legacy_variant("pair@example.com")
        await _signup(client, email="pair@example.com")
        assert not _has_code(outbox)
        response = await _signup(client, email="pair@example.com", code="123456")
        assert response.json()["detail"]["error_code"] == "invalid_verification_code"


async def _make_holder(kind: str, email: str) -> OxydeUser:
    """A holder at ``email``: replaceable, or one of the kinds that is not."""
    user = await OxydeUser.objects.create(
        email=email, hashed_password=get_password_hash("password123"), name=kind,
    )
    if kind == "verified":
        await OxydeUser.objects.filter(id=user.id).update(email_verified_at=datetime.now(timezone.utc))
    elif kind == "with_key":
        from app.schemas.api_key import APIKeyCreate
        from app.services.api_key_service import APIKeyService
        await APIKeyService().create(user.id, APIKeyCreate(name="k"))
    return await OxydeUser.objects.get(id=user.id)


async def _probe(client, email: str) -> list[tuple[int, object]]:
    """What a stranger sees: a mail, wrong codes, an immediate second
    mail (429), the next mail, and a wrong code against it."""
    seen = []

    def note(response):
        seen.append((response.status_code, response.json()["detail"]))

    body = {"email": email, "password": "password123", "name": "Probe"}
    note(await client.post(SIGNUP, json=body))
    for _ in range(6):
        note(await client.post(SIGNUP, json={**body, "verification_code": "000000x"}))
    note(await client.post(SIGNUP, json=body))
    rows = await _claim_rows(email)
    for row in rows:
        await OxydeEmailVerificationCode.objects.filter(id=row.id).update(
            created_at=row.created_at - timedelta(minutes=2), expires_at=row.expires_at - timedelta(minutes=2),
        )
    note(await client.post(SIGNUP, json=body))
    note(await client.post(SIGNUP, json={**body, "verification_code": "000000x"}))
    return seen


class TestNothingTellsTheCasesApart:
    """PR #648 review, I1 and I3: a replaceable holder and one that is not
    give the same answers, and cost the same statements."""

    @pytest.mark.parametrize("kind", ["verified", "with_key", "agent"])
    async def test_the_same_answers_throughout(self, client, db, outbox, kind):
        await _make_holder("replaceable", "empty@example.com")
        if kind == "agent":
            from app.oxyde_models.team import OxydeTeam
            team = await OxydeTeam.objects.create(name="T", key="ENG")
            await OxydeUser.objects.create(
                email="held@example.com", hashed_password="x", name="Bot", is_agent=True, agent_team_id=team.id,
            )
        else:
            await _make_holder(kind, "held@example.com")
        replaceable = await _probe(client, "empty@example.com")
        other = await _probe(client, "held@example.com")
        assert replaceable == other

    async def test_the_same_answers_listed(self, client, db, outbox):
        """The probe's answers, spelled out once."""
        await _make_holder("replaceable", "empty@example.com")
        seen = await _probe(client, "empty@example.com")
        codes = [detail["error_code"] for _, detail in seen]
        assert codes == (
            ["email_registered_mailed"] + ["invalid_verification_code"] * 6
            + ["email_verification_rate_limited", "email_registered_mailed", "invalid_verification_code"]
        )

    async def test_an_agent_is_never_mailed(self, client, db, outbox):
        from app.oxyde_models.team import OxydeTeam
        team = await OxydeTeam.objects.create(name="T", key="OPS")
        await OxydeUser.objects.create(
            email="bot@example.com", hashed_password="x", name="Bot", is_agent=True, agent_team_id=team.id,
        )
        response = await _signup(client, email="bot@example.com")
        assert response.status_code == 400
        assert response.json()["detail"]["error_code"] == "email_registered_mailed"
        assert outbox.sent == []

    @pytest.mark.parametrize("kind", ["verified", "with_key"])
    async def test_the_same_statements(self, client, db, outbox, monkeypatch, kind):
        """Every statement sent to the database, ORM and raw alike, is
        counted (PR #648 re-review, R3): a mailed signup sends as many
        for a replaceable holder as for one that is not, the
        replaceability probes run in full for every mail, and a 429 runs
        none of them and writes no row (R4)."""
        import oxyde.db.pool as pool
        import oxyde.db.transaction as transaction

        await _make_holder("replaceable", "empty@example.com")
        await _make_holder(kind, "held@example.com")
        sent: list[bytes] = []
        plain, in_tx = pool._execute, transaction._execute_in_transaction

        async def counting_plain(name, ir_bytes):
            sent.append(ir_bytes)
            return await plain(name, ir_bytes)

        async def counting_in_tx(name, tx_id, ir_bytes):
            sent.append(ir_bytes)
            return await in_tx(name, tx_id, ir_bytes)

        monkeypatch.setattr(pool, "_execute", counting_plain)
        monkeypatch.setattr(transaction, "_execute_in_transaction", counting_in_tx)

        def probes() -> int:
            return sum(b"SELECT 1 AS hit" in ir for ir in sent)

        counts = {}
        for email in ("empty@example.com", "held@example.com"):
            sent.clear()
            assert (await _signup(client, email=email)).status_code == 400
            mailed, mailed_probes = len(sent), probes()
            rows = len(await _claim_rows(email))
            sent.clear()
            limited = await _signup(client, email=email)
            assert limited.status_code == 429
            counts[email] = (mailed, mailed_probes, len(sent), probes())
            assert len(await _claim_rows(email)) == rows == 1
        assert counts["empty@example.com"] == counts["held@example.com"]
        _mailed, mailed_probes, _limited, limited_probes = counts["empty@example.com"]
        assert mailed_probes == len(await scs.user_references())
        assert limited_probes == 0

    async def test_racing_mails_send_one(self, client, test_user, outbox):
        """Two signups at once for one address: the limit is checked under
        the writer lock, so one mail goes out and the other is a 429."""
        import asyncio
        first, second = await asyncio.gather(_signup(client), _signup(client))
        assert sorted([first.status_code, second.status_code]) == [400, 429]
        assert len(outbox.sent) == 1
        assert len(await _claim_rows()) == 1


async def _holder(n: int) -> OxydeUser:
    return await OxydeUser.objects.create(
        email=f"held{n}@example.com", hashed_password=get_password_hash("password123"), name=f"Held {n}",
    )


class TestServerCaps:
    """Caps on signup mails over every address (CHT-2259): a script naming
    many registered addresses can't make the server mail them all."""

    async def test_per_source_address(self, client, outbox, monkeypatch):
        monkeypatch.setenv("SIGNUP_MAILS_MAX_PER_IP_PER_HOUR", "2")
        get_settings.cache_clear()
        for n in range(3):
            await _holder(n)
        for n in range(2):
            response = await _signup(client, email=f"held{n}@example.com")
            assert response.json()["detail"]["error_code"] == "email_registered_mailed"
        response = await _signup(client, email="held2@example.com")
        assert response.status_code == 429
        assert response.json()["detail"]["error_code"] == "email_verification_rate_limited"
        assert "your network" in response.json()["detail"]["message"]
        assert 0 < int(response.headers["Retry-After"]) <= 3600
        assert len(outbox.sent) == 2
        # Refused before any row was written, so the address's own limit
        # is untouched.
        assert await _claim_rows("held2@example.com") == []
        # Another address (an IPv6 /64 counts as one) still gets its mail.
        holder = await OxydeUser.objects.get(email="held2@example.com")
        with pytest.raises(scs.VerificationRefused) as answer:
            await scs.SignupClaimService().answer_taken(holder.email, [holder], source_ip="2001:db8::1")
        assert answer.value.status_code == 400
        assert len(outbox.sent) == 3

    async def test_ipv6_addresses_in_one_64_share_a_cap(self, db, outbox, monkeypatch):
        monkeypatch.setenv("SIGNUP_MAILS_MAX_PER_IP_PER_HOUR", "1")
        get_settings.cache_clear()
        first, second = await _holder(0), await _holder(1)
        with pytest.raises(scs.VerificationRefused) as answer:
            await scs.SignupClaimService().answer_taken(first.email, [first], source_ip="2001:db8::1")
        assert answer.value.status_code == 400
        with pytest.raises(scs.VerificationRefused) as answer:
            await scs.SignupClaimService().answer_taken(second.email, [second], source_ip="2001:db8::ffff")
        assert answer.value.status_code == 429

    async def test_a_failed_send_gives_back_the_server_wide_slot_only(self, db, outbox, monkeypatch):
        """PR #726 review I3 and re-review N2: an unsent mail returns the
        server-wide slot, so an SMTP outage is not followed by an hour of
        429s, but keeps its source's, so addresses a relay refuses cannot
        open SMTP sessions without bound."""
        monkeypatch.setenv("SIGNUP_MAILS_MAX_PER_HOUR", "1")
        monkeypatch.setenv("SIGNUP_MAILS_MAX_PER_IP_PER_HOUR", "1")
        get_settings.cache_clear()
        first, second, third = await _holder(0), await _holder(1), await _holder(2)
        service = scs.SignupClaimService()

        async def failing(self, to, subject, body):
            return False

        monkeypatch.setattr(EmailService, "send", failing)
        with pytest.raises(scs.VerificationRefused) as answer:
            await service.answer_taken(first.email, [first], source_ip="192.0.2.5")
        assert answer.value.status_code == 502
        monkeypatch.setattr(EmailService, "send", lambda self, to, subject, body: outbox.send(self, to, subject, body))
        with pytest.raises(scs.VerificationRefused) as answer:
            await service.answer_taken(second.email, [second], source_ip="192.0.2.5")
        assert answer.value.status_code == 429  # the source's slot was kept
        with pytest.raises(scs.VerificationRefused) as answer:
            await service.answer_taken(third.email, [third], source_ip="198.51.100.5")
        assert answer.value.status_code == 400  # the server-wide one came back

    async def test_a_failure_before_the_send_gives_both_slots_back(self, db, outbox, monkeypatch):
        """Re-review N4: the probes or the commit failing after the count."""
        monkeypatch.setenv("SIGNUP_MAILS_MAX_PER_IP_PER_HOUR", "1")
        get_settings.cache_clear()
        first, second = await _holder(0), await _holder(1)

        async def boom(holder):
            raise RuntimeError("probe failed")

        monkeypatch.setattr(scs, "is_replaceable", boom)
        with pytest.raises(RuntimeError):
            await scs.SignupClaimService().answer_taken(first.email, [first], source_ip="192.0.2.6")
        monkeypatch.undo()
        monkeypatch.setenv("SMTP_HOST", "smtp.example.com")
        monkeypatch.setenv("SIGNUP_MAILS_MAX_PER_IP_PER_HOUR", "1")
        monkeypatch.setattr(EmailService, "send", lambda self, to, subject, body: outbox.send(self, to, subject, body))
        get_settings.cache_clear()
        with pytest.raises(scs.VerificationRefused) as answer:
            await scs.SignupClaimService().answer_taken(second.email, [second], source_ip="192.0.2.6")
        assert answer.value.status_code == 400

    async def test_the_cap_answers_an_agents_address_like_a_persons(self, db, test_user, test_team, outbox, monkeypatch):
        """PR #726 review, M3: an agent's held address (never mailed) and a
        person's spend the cap alike and get the same 429."""
        from app.schemas.agent import AgentCreate
        from app.services.agent_service import AgentService

        monkeypatch.setenv("SIGNUP_MAILS_MAX_PER_IP_PER_HOUR", "1")
        get_settings.cache_clear()
        agent, _key, _ = await AgentService().create(AgentCreate(name="Helper"), test_user, test_team.id)
        other_agent, _key, _ = await AgentService().create(AgentCreate(name="Second"), test_user, test_team.id)
        person, other_person = await _holder(0), await _holder(1)
        service = scs.SignupClaimService()

        async def answer(holder):
            with pytest.raises(scs.VerificationRefused) as caught:
                await service.answer_taken(holder.email, [holder], source_ip="192.0.2.7")
            return caught.value

        assert (await answer(agent)).status_code == 400  # counted, though no mail went out
        after_agent = await answer(person)
        scs.signup_mails.clear()
        scs.signup_mails_by_ip.clear()
        assert (await answer(other_person)).status_code == 400
        after_person = await answer(other_agent)
        assert after_agent.status_code == after_person.status_code == 429
        assert after_agent.detail() == after_person.detail()

    async def test_reaching_a_cap_is_logged(self, db, outbox, monkeypatch, caplog):
        monkeypatch.setenv("SIGNUP_MAILS_MAX_PER_IP_PER_HOUR", "1")
        get_settings.cache_clear()
        first, second = await _holder(0), await _holder(1)
        for holder in (first, second):
            with pytest.raises(scs.VerificationRefused):
                await scs.SignupClaimService().answer_taken(holder.email, [holder], source_ip="192.0.2.9")
        warned = [
            r for r in caplog.records
            if r.levelname == "WARNING" and "SIGNUP_MAILS_MAX_PER_IP_PER_HOUR" in r.getMessage()
        ]
        assert len(warned) == 1 and "192.0.2.9" in warned[0].getMessage()
        # A client looping refused signups adds no more lines (PR #726 review, I1).
        third = await _holder(2)
        for _ in range(5):
            with pytest.raises(scs.VerificationRefused):
                await scs.SignupClaimService().answer_taken(third.email, [third], source_ip="192.0.2.9")
        assert len([r for r in caplog.records if "SIGNUP_MAILS_MAX_PER_IP_PER_HOUR" in r.getMessage()]) == 1

    async def test_server_wide(self, db, outbox, monkeypatch):
        monkeypatch.setenv("SIGNUP_MAILS_MAX_PER_HOUR", "2")
        get_settings.cache_clear()
        holders = [await _holder(n) for n in range(3)]
        service = scs.SignupClaimService()
        for n, holder in enumerate(holders[:2]):
            with pytest.raises(scs.VerificationRefused) as answer:
                await service.answer_taken(holder.email, [holder], source_ip=f"192.0.2.{n}")
            assert answer.value.status_code == 400
        with pytest.raises(scs.VerificationRefused) as answer:
            await service.answer_taken(holders[2].email, [holders[2]], source_ip="198.51.100.7")
        assert answer.value.status_code == 429
        assert "This server has sent too many" in answer.value.message
        assert int(answer.value.headers["Retry-After"]) > 0
        assert len(outbox.sent) == 2

    async def test_a_new_address_is_not_counted(self, client, outbox, monkeypatch):
        monkeypatch.setenv("SIGNUP_MAILS_MAX_PER_IP_PER_HOUR", "1")
        get_settings.cache_clear()
        for n in range(3):
            response = await _signup(client, email=f"fresh{n}@example.com")
            assert response.status_code == 201
        assert outbox.sent == []

    async def test_the_address_limit_refusal_spends_no_cap(self, client, test_user, outbox, monkeypatch):
        monkeypatch.setenv("SIGNUP_MAILS_MAX_PER_IP_PER_HOUR", "2")
        get_settings.cache_clear()
        await _signup(client)
        assert (await _signup(client)).status_code == 429  # one a minute to the address
        await _holder(0)
        response = await _signup(client, email="held0@example.com")
        assert response.json()["detail"]["error_code"] == "email_registered_mailed"


class TestSignupCapComesFirst:
    async def test_a_capped_signup_for_a_held_address_mails_nothing(self, client, test_user, outbox, monkeypatch):
        """CHT-1860 (PR #733 re-review): the per-source signup cap is checked
        before the address is looked up, so a refused probe neither learns
        anything nor makes the server mail the holder."""
        monkeypatch.setenv("SIGNUP_MAX_PER_IP_PER_HOUR", "1")
        get_settings.cache_clear()
        try:
            await _signup(client)
            assert len(outbox.sent) == 1
            refused = await _signup(client)
        finally:
            get_settings.cache_clear()
        assert refused.status_code == 429
        assert refused.json()["detail"]["error_code"] == "signup_rate_limited"
        assert len(outbox.sent) == 1
