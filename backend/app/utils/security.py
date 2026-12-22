"""Security utilities for authentication."""
import asyncio
import logging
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
async def verify_password_off_loop(plain_password: str, hashed_password: str | None) -> bool:
    """`verify_password` on a worker thread, for async callers."""
    return await asyncio.to_thread(verify_password, plain_password, hashed_password)


async def get_password_hash_off_loop(password: str) -> str:
    """`get_password_hash` on a worker thread, for async callers."""
    return await asyncio.to_thread(get_password_hash, password)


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
