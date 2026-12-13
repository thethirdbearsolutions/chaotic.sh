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

SIGNUP = "/api/auth/signup"
NEW = {"email": "test@example.com", "password": "newpassword123", "name": "Real Owner"}


async def _signup(client, code: str | None = None, **overrides):
    body = {**NEW, **overrides}
    if code is not None:
        body["verification_code"] = code
    return await client.post(SIGNUP, json=body)


def _has_code(box: Outbox) -> bool:
    return re.search(r"code is: \d{6}", box.sent[-1][2]) is not None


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

        response = await _signup(client, code=outbox.last_code())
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
        response = await _signup(client, code=outbox.last_code(), email="Test@Example.com")
        assert response.status_code == 201, response.text
        assert response.json()["email"] == "Test@example.com"

    async def test_a_code_is_used_once(self, client, test_user, outbox):
        await _signup(client)
        code = outbox.last_code()
        assert (await _signup(client, code=code)).status_code == 201
        again = await _signup(client, code=code, password="thirdpassword1")
        assert again.status_code == 400
        assert again.json()["detail"]["error_code"] == "invalid_verification_code"
        assert (await _login(client, "test@example.com", "newpassword123")).status_code == 200

    async def test_a_racing_second_claim_finds_the_code_spent(self, client, test_user, outbox):
        """Two claimants past the code check at once: the writer lock
        orders them, and the second finds the code used."""
        from app.schemas.user import UserCreate
        await _signup(client)
        code = outbox.last_code()
        holders = [await OxydeUser.objects.get(id=test_user.id)]
        service = scs.SignupClaimService()
        made = await service.claim(UserCreate(**NEW, verification_code=code), holders)
        assert made.email_verified_at is not None
        # The second one read the holder before the first committed.
        await OxydeEmailVerificationCode.objects.filter(email_hash=scs.hash_claim_email(NEW["email"])).update(
            used_at=None,
        )
        rows = await _claim_rows()
        # Its spend of the code lands after the first's: simulate by
        # marking it used between the check and the transaction.
        original = scs.execute_raw

        async def mark_used_first(sql, params=None):
            if sql.startswith("UPDATE team_members"):
                await OxydeEmailVerificationCode.objects.filter(id=rows[-1].id).update(
                    used_at=datetime.now(timezone.utc),
                )
            return await original(sql, params) if params is not None else await original(sql)

        scs.execute_raw = mark_used_first
        try:
            with pytest.raises(scs.VerificationRefused) as refused:
                await service.claim(UserCreate(**{**NEW, "password": "otherpassword1"}, verification_code=code), holders)
        finally:
            scs.execute_raw = original
        assert refused.value.error_code == "invalid_verification_code"
        assert await OxydeUser.objects.count() == 1

    async def test_a_wrong_code_is_refused_and_spends_a_try(self, client, test_user, outbox):
        await _signup(client)
        right = outbox.last_code()
        wrong = "000000" if right != "000000" else "111111"
        for _ in range(4):
            response = await _signup(client, code=wrong)
            assert response.status_code == 400
            assert response.json()["detail"]["error_code"] == "invalid_verification_code"
        assert (await _signup(client, code=right)).status_code == 201

    async def test_five_wrong_tries_kill_the_code(self, client, test_user, outbox):
        await _signup(client)
        right = outbox.last_code()
        wrong = "000000" if right != "000000" else "111111"
        for _ in range(5):
            await _signup(client, code=wrong)
        response = await _signup(client, code=right)
        assert response.status_code == 400
        assert await OxydeUser.objects.get_or_none(id=test_user.id) is not None

    async def test_an_expired_code_is_refused(self, client, test_user, outbox):
        await _signup(client)
        await _age_claim_rows(timedelta(minutes=16))
        response = await _signup(client, code=outbox.last_code())
        assert response.json()["detail"]["error_code"] == "invalid_verification_code"

    async def test_a_code_without_a_mail_is_refused(self, client, test_user, outbox):
        response = await _signup(client, code="123456")
        assert response.status_code == 400
        assert response.json()["detail"]["error_code"] == "invalid_verification_code"
        assert outbox.sent == []

    async def test_the_daily_failure_cap_refuses_even_the_right_code(self, client, test_user, outbox):
        for _ in range(3):
            await _signup(client)
            right = outbox.last_code()
            wrong = "000000" if right != "000000" else "111111"
            for _ in range(5):
                await _signup(client, code=wrong)
            await _age_claim_rows(timedelta(minutes=20))
        # Fifteen failures: no new mail, and no code works.
        response = await _signup(client)
        assert response.status_code == 429
        assert response.json()["detail"]["error_code"] == "email_verification_rate_limited"

    async def test_the_holding_accounts_own_code_cannot_claim(self, client, test_user, auth_headers, outbox):
        """A verification code mailed for the holding account is not a claim code."""
        assert (await client.post("/api/auth/email-verification", headers=auth_headers)).status_code == 202
        response = await _signup(client, code=outbox.last_code())
        assert response.json()["detail"]["error_code"] == "invalid_verification_code"

    async def test_a_claim_code_does_not_verify_the_holding_account(self, client, test_user, auth_headers, outbox):
        await _signup(client)
        response = await client.post(
            "/api/auth/email-verification/confirm", headers=auth_headers, json={"code": outbox.last_code()},
        )
        assert response.status_code == 400

    async def test_a_free_address_ignores_a_code(self, client, db, outbox):
        response = await _signup(client, code="123456")
        assert response.status_code == 201, response.text
        assert response.json()["email_verified_at"] is None
        assert outbox.sent == []

    async def test_a_holder_that_moved_away_is_kept(self, client, test_user, outbox):
        await _signup(client)
        code = outbox.last_code()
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
        response = await _signup(client, code=outbox.last_code())
        assert response.status_code == 409
        assert response.json()["detail"]["error_code"] == "address_not_releasable"
        assert await OxydeUser.objects.get_or_none(id=test_user.id) is not None

    async def test_verified_after_the_mail_keeps_the_account(self, client, test_user, outbox):
        await _signup(client)
        await OxydeUser.objects.filter(id=test_user.id).update(email_verified_at=datetime.now(timezone.utc))
        response = await _signup(client, code=outbox.last_code())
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

    async def test_every_user_like_column_is_decided(self, db, tmp_path):
        """A new column that names a user must be a foreign key to users
        (found automatically), in NON_FK_REFERENCES, or listed here as not
        a user. Otherwise an account could hold rows the check misses."""
        not_users = {
            ("holder_sessions", "superseded_by_id"),  # a session
            ("email_verification_codes", "user_id"),  # the address's history (module docstring)
        }
        rows = await execute_raw(
            "SELECT m.name AS tbl, p.name AS col FROM sqlite_master m JOIN pragma_table_info(m.name) p "
            "WHERE m.type = 'table'", [],
        )
        user_like = re.compile(r"(user_id|_by_id|_by|^actor_id|^author_id|^creator_id|^uploader_id|^target_id"
                               r"|^assignee_id|^lead_id)$")
        refs = set(await scs.user_references()) | scs.IGNORED_FK_REFERENCES
        missing = [
            (row["tbl"], row["col"]) for row in rows
            if user_like.search(row["col"]) and (row["tbl"], row["col"]) not in refs | not_users
        ]
        assert missing == []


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

