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
    """While one sign-in's bcrypt runs, the loop keeps serving others."""
    real_checkpw = bcrypt.checkpw
    started = asyncio.Event()
    loop = asyncio.get_running_loop()

    def slow_checkpw(*args):
        loop.call_soon_threadsafe(started.set)
        import time
        time.sleep(0.3)
        return real_checkpw(*args)

    monkeypatch.setattr(bcrypt, "checkpw", slow_checkpw)
    sign_in = asyncio.create_task(UserService().authenticate(test_user.email, "testpassword123"))
    await asyncio.wait_for(started.wait(), 5)
    # bcrypt is now sleeping on its thread; the loop must still run this.
    ticked = loop.time()
    await asyncio.sleep(0)
    assert loop.time() - ticked < 0.2
    assert not sign_in.done()
    assert await sign_in is not None
