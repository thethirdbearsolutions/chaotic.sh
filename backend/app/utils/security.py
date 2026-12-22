"""Security utilities for authentication."""
import asyncio
import logging
import os
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from jose import JWTError, jwt
import bcrypt
from app.config import get_settings

settings = get_settings()


logger = logging.getLogger(__name__)


def verify_password(plain_password: str, hashed_password: str | None) -> bool:
    """Verify a password against its hash.

    A hash that is not a usable bcrypt string matches nothing instead of
    raising: an agent has none (``""``), and bcrypt raises ``ValueError:
    Invalid salt`` on it. No route reaches this with an agent today; it
    is defence in depth (CHT-1535). A non-empty unusable hash is logged.
    """
    if not hashed_password:
        return False
    try:
        return bcrypt.checkpw(
            plain_password.encode("utf-8"), hashed_password.encode("utf-8")
        )
    except ValueError:
        # A non-empty hash bcrypt cannot read is a damaged account, not a
        # wrong password: say so in the log (PR #598 review).
        logger.warning("verify_password: stored hash is not a usable bcrypt hash")
        return False


def get_password_hash(password: str) -> str:
    """Hash a password."""
    # Read fresh, not from the module-level `settings` captured at import:
    # that copy can predate the test environment's BCRYPT_ROUNDS.
    rounds = get_settings().bcrypt_rounds
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt(rounds=rounds)).decode("utf-8")


# bcrypt costs ~250 ms at production rounds and holds the thread that runs
# it. Run from an async handler, it would stall the event loop, and so
# every other request and websocket on the worker, for that long. These
# run it on a worker thread instead, as API-key validation does (CHT-2199).
#
# On a pool of its own, one thread per core (PR #724 review, I2 and M6):
# on asyncio's shared default pool a burst of sign-ins would queue ahead of
# every other `to_thread` caller (attachment sweeps inside a delete's
# transaction, mail sends, API-key checks), and more threads than CPUs
# would only fight the event loop for CPU. A sign-in flood now delays
# sign-ins, nothing else.
def _usable_cpus() -> int:
    """CPUs this process may run on (its affinity mask, which a container's
    cpuset narrows), not the host's count, capped at 8: past that, more
    bcrypt threads only steal CPU from the event loop (PR #724 re-review,
    N3)."""
    try:
        count = len(os.sched_getaffinity(0))
    except (AttributeError, OSError):  # macOS and Windows have no affinity mask
        count = os.cpu_count() or 1
    return max(1, min(count, 8))


_BCRYPT_POOL = ThreadPoolExecutor(max_workers=_usable_cpus(), thread_name_prefix="bcrypt")


async def _off_loop(fn, *args):
    return await asyncio.get_running_loop().run_in_executor(_BCRYPT_POOL, fn, *args)


async def verify_password_off_loop(plain_password: str, hashed_password: str | None) -> bool:
    """`verify_password` on the bcrypt pool, for async callers."""
    return await _off_loop(verify_password, plain_password, hashed_password)


async def get_password_hash_off_loop(password: str) -> str:
    """`get_password_hash` on the bcrypt pool, for async callers."""
    return await _off_loop(get_password_hash, password)


_dummy_hashes: dict[int, str] = {}


def dummy_password_hash() -> str:
    """A real bcrypt hash at the configured rounds: what a sign-in for an unknown address is checked against, so
    it costs as long as a wrong password and its timing doesn't say
    whether the address has an account (PR #724 review, M2)."""
    rounds = get_settings().bcrypt_rounds
    if rounds not in _dummy_hashes:
        # Not a secret: what it checks against is thrown away, so a
        # password that matches it signs nobody in.
        _dummy_hashes[rounds] = get_password_hash("no account has this password")
    return _dummy_hashes[rounds]


async def burn_a_password_check_off_loop(plain_password: str) -> None:
    """Check ``plain_password`` against `dummy_password_hash` on the bcrypt
    pool (the first call per process also makes the dummy hash there)."""
    await _off_loop(lambda: verify_password(plain_password, dummy_password_hash()))


# A claim on session JWTs minted for the web app's own login (CHT-1519
# review S1). The CLI's `chaotic auth login` and quickstart call the same
# /auth/login but never ask for it, so the JWT they keep on disk, which
# an agent in the human's shell can read, can't approve OAuth consent.
WEB_LOGIN_CLAIM = "ctx"
WEB_LOGIN = "web"


def is_web_login(token: str) -> bool:
    """Is ``token`` a valid session JWT from the web app's login?"""
    payload = decode_token(token)
    return bool(payload) and payload.get(WEB_LOGIN_CLAIM) == WEB_LOGIN


def create_access_token(data: dict, expires_delta: timedelta | None = None) -> str:
    """Create a JWT access token."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(
            minutes=settings.access_token_expire_minutes
        )
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(
        to_encode, settings.secret_key, algorithm=settings.algorithm
    )
    return encoded_jwt


def decode_token(token: str) -> dict | None:
    """Decode a JWT token."""
    try:
        payload = jwt.decode(
            token, settings.secret_key, algorithms=[settings.algorithm]
        )
        return payload
    except JWTError:
        return None
