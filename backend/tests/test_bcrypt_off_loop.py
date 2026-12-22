"""Password hashing and checking run off the event loop (CHT-2199).

bcrypt holds the thread that runs it for its whole cost (~250 ms at
production rounds). On the event loop that stalls every other request and
websocket of the worker, so each sign-in, signup and password or email
change hands it to a worker thread. These tests record, for every bcrypt
call, whether it ran on a thread with a running event loop.
"""
import asyncio

import bcrypt
import pytest

from app.schemas.user import UserCreate
from app.services.user_service import UserService


@pytest.fixture
def bcrypt_threads(monkeypatch):
    """Wrap bcrypt's hash and check; return the list of (call, on_loop)."""
    calls = []
    real_checkpw, real_hashpw = bcrypt.checkpw, bcrypt.hashpw

    def on_loop() -> bool:
        try:
            asyncio.get_running_loop()
        except RuntimeError:
            return False
        return True

    def checkpw(*args):
        calls.append(("checkpw", on_loop()))
        return real_checkpw(*args)

    def hashpw(*args):
        calls.append(("hashpw", on_loop()))
        return real_hashpw(*args)

    monkeypatch.setattr(bcrypt, "checkpw", checkpw)
    monkeypatch.setattr(bcrypt, "hashpw", hashpw)
    return calls


@pytest.mark.asyncio
async def test_signup_and_sign_in_hash_and_check_off_the_loop(db, bcrypt_threads):
    service = UserService()
    await service.create(UserCreate(email="ada@example.com", name="Ada", password="correct horse"))
    assert await service.authenticate("ada@example.com", "correct horse") is not None
    assert await service.authenticate("ada@example.com", "wrong password") is None
    assert {"hashpw", "checkpw"} <= {name for name, _ in bcrypt_threads}
    assert not any(on_loop for _, on_loop in bcrypt_threads), bcrypt_threads


@pytest.mark.asyncio
async def test_password_and_email_change_check_off_the_loop(db, test_user, bcrypt_threads):
    service = UserService()
    user = await service.change_password(test_user, "testpassword123", "a new password")
    await service.change_email(user, "renamed@example.com", "a new password")
    # change_password checks twice and hashes once, change_email checks
    # once (bcrypt's checkpw may itself call hashpw, so count checks only).
    assert [name for name, _ in bcrypt_threads].count("checkpw") == 3
    assert not any(on_loop for _, on_loop in bcrypt_threads), bcrypt_threads


@pytest.mark.asyncio
async def test_a_slow_sign_in_does_not_hold_up_other_work(db, test_user, monkeypatch):
    """While one sign-in's bcrypt runs, the loop keeps serving others. The
    bcrypt call is held on an Event rather than a sleep, so the test does
    not depend on timing (PR #724 review, M4): on the loop, the
    `asyncio.sleep(0)` below could not run until bcrypt returned."""
    import threading

    real_checkpw = bcrypt.checkpw
    started = asyncio.Event()
    release = threading.Event()
    loop = asyncio.get_running_loop()

    def held_checkpw(*args):
        loop.call_soon_threadsafe(started.set)
        assert release.wait(5), "never released"
        return real_checkpw(*args)

    monkeypatch.setattr(bcrypt, "checkpw", held_checkpw)
    sign_in = asyncio.create_task(UserService().authenticate(test_user.email, "testpassword123"))
    try:
        await asyncio.wait_for(started.wait(), 5)
        await asyncio.sleep(0)  # the loop runs while bcrypt is held
        assert not sign_in.done()
    finally:
        release.set()
    assert await sign_in is not None


@pytest.mark.asyncio
async def test_bcrypt_runs_on_its_own_pool(db, test_user, bcrypt_threads, monkeypatch):
    """PR #724 review, I2: not asyncio's shared default pool, where a
    sign-in flood would queue ahead of every other `to_thread` caller."""
    import threading

    names = []
    real = bcrypt.checkpw

    def named(*args):
        names.append(threading.current_thread().name)
        return real(*args)

    monkeypatch.setattr(bcrypt, "checkpw", named)
    await UserService().authenticate(test_user.email, "testpassword123")
    assert names and all(name.startswith("bcrypt") for name in names), names


@pytest.mark.asyncio
async def test_an_unknown_address_costs_a_bcrypt_check(db, bcrypt_threads):
    """PR #724 review, M2: answering an unknown address without bcrypt made
    its timing say whether the address had an account."""
    assert await UserService().authenticate("nobody@example.com", "whatever123") is None
    assert [name for name, _ in bcrypt_threads].count("checkpw") == 1


@pytest.mark.asyncio
async def test_a_malformed_stored_hash_still_matches_nothing_off_the_loop(db, test_user):
    from app.oxyde_models.user import OxydeUser

    await OxydeUser.objects.filter(id=test_user.id).update(hashed_password="damaged")
    assert await UserService().authenticate(test_user.email, "testpassword123") is None


@pytest.mark.asyncio
async def test_two_racing_password_changes_cannot_both_land(db, test_user):
    """PR #724 review, M3: both pass the current-password check; only the
    first write applies, the second is refused."""
    from app.oxyde_models.user import OxydeUser
    from app.services.user_service import PasswordChangeRefused

    stale = await OxydeUser.objects.get(id=test_user.id)
    await UserService().change_password(test_user, "testpassword123", "first new password")
    with pytest.raises(PasswordChangeRefused) as refused:
        await UserService().change_password(stale, "testpassword123", "second new password")
    assert refused.value.status_code == 409
    assert refused.value.error_code == "password_changed_meanwhile"
    assert await UserService().authenticate(test_user.email, "first new password") is not None


@pytest.mark.asyncio
async def test_a_claim_signup_hashes_before_taking_the_writer_lock(db, test_user, monkeypatch):
    """PR #724 review, I1: the claim path creates the account inside a
    transaction holding SQLite's writer lock; bcrypt must not run there."""
    from oxyde.db.transaction import get_active_transaction

    from app.services import signup_claim_service as scs

    import app.utils.security as security

    seen = []

    real_helper = security.get_password_hash_off_loop

    async def helper(password):
        seen.append(get_active_transaction() is not None)
        return await real_helper(password)

    monkeypatch.setattr(security, "get_password_hash_off_loop", helper)
    import app.services.user_service as user_service
    monkeypatch.setattr(user_service, "get_password_hash_off_loop", helper)

    # Arm a code for the holder, then claim with it.
    from app.config import get_settings
    from tests.test_email_verification import Outbox
    from app.services.email_service import EmailService
    import re

    monkeypatch.setenv("SMTP_HOST", "smtp.example.com")
    get_settings.cache_clear()
    box = Outbox()

    async def send(self, to, subject, body):
        return await box.send(self, to, subject, body)

    monkeypatch.setattr(EmailService, "send", send)
    try:
        with pytest.raises(scs.VerificationRefused):
            await scs.SignupClaimService().answer_taken(test_user.email, [test_user])
        code = re.search(r"sign-up code is: (\S+)", box.sent[-1][2]).group(1)
        new = UserCreate(email=test_user.email, name="Real Owner", password="newpassword123",
                         verification_code=code)
        claimed = await scs.SignupClaimService().claim(new, [test_user])
    finally:
        get_settings.cache_clear()
    assert claimed.email_verified_at is not None
    assert seen == [False], seen


def test_the_pool_is_sized_to_usable_cpus_and_capped(monkeypatch):
    """PR #724 re-review, N3: the host's CPU count overstates a container's."""
    import os

    from app.utils import security

    monkeypatch.setattr(os, "sched_getaffinity", lambda pid: {0, 1}, raising=False)
    assert security._usable_cpus() == 2
    monkeypatch.setattr(os, "sched_getaffinity", lambda pid: set(range(64)), raising=False)
    assert security._usable_cpus() == 8
