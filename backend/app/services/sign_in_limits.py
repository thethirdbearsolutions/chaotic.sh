"""How often a password sign-in may fail (CHT-2349).

Two caps an hour, each counting only failures: per source address (an
IPv4 address or an IPv6 /64; one source trying many accounts) and per
account, over all sources (many sources trying one). Both are checked
before anything is looked up, by the address as typed, so an account that
does not exist is limited exactly like one that does and the refusal says
nothing about it.

On their own, both let a stranger keep the owner out: by using up the
account's cap, or the cap of an address they share. So a browser that
signs in gets a device cookie, signed with SECRET_KEY and good for that
account only, at that address and with that password: otherwise an account
made first with someone else's address, or a password they have since
changed, would leave behind cookies that each bring guesses of their own.
A sign-in that brings one is held to a cap of its own and to no other. It
is not a credential: without the password it opens nothing.
Whoever is signed in already, and every API key and app session, is not
affected at all.

A loopback source has no cap of its own: every client has that address
behind a proxy that does not pass the client's on. Nor has a request with
no address (a Unix socket).

The counts are in memory and per process, like the OAuth limiters
(app.oauth.ratelimit).
"""
import hashlib
import hmac
import secrets
import time
from collections.abc import Mapping

from fastapi import Response

from app.config import get_settings
from app.oxyde_models.user import OxydeUser
from app.oauth.ratelimit import SlidingWindowLimiter, address_bucket
from app.services.email_verification_service import VerificationRefused
from app.services.signup_claim_service import _is_local, _warn_throttled
from app.services.user_service import UserService
from app.utils.email_address import fold_email

failures_by_ip = SlidingWindowLimiter(3600)
failures_by_account = SlidingWindowLimiter(3600)
failures_by_device = SlidingWindowLimiter(3600)

_COOKIE_DAYS = 180
_COOKIE_PATH = "/api/auth/login"  # sent nowhere else


def _sign(purpose: str, text: str) -> str:
    key = hmac.new(get_settings().secret_key.encode(), b"chaotic sign-in device cookie", hashlib.sha256).digest()
    return hmac.new(key, f"{purpose}|{text}".encode(), hashlib.sha256).hexdigest()


def _cookie_name(account: str) -> str:
    """One per account, so two people sharing a browser each keep theirs;
    the name does not say whose it is."""
    return f"chaotic_device_{_sign('name', account)[:16]}"


def _sign_device(claim: str, account: str, user: OxydeUser) -> str:
    return _sign("device", f"{claim}|{account}|{user.id}|{user.hashed_password}")


def remember_device(response: Response, user: OxydeUser, *, secure: bool) -> None:
    """Give this browser the cookie for the account it signed in to."""
    account = fold_email(user.email)
    claim = f"{secrets.token_hex(16)}.{int(time.time()) + _COOKIE_DAYS * 86400}"
    response.set_cookie(
        _cookie_name(account), f"{claim}.{_sign_device(claim, account, user)}",
        max_age=_COOKIE_DAYS * 86400, path=_COOKIE_PATH, httponly=True, samesite="strict", secure=secure,
    )


async def _device(cookies: Mapping[str, str], email: str) -> str | None:
    """The id in a valid cookie for the account at ``email``, else None.
    Looks the account up only for a caller who has its cookie's name, which
    takes SECRET_KEY to make: nobody else can time the difference."""
    account = fold_email(email)
    claim, _, signature = cookies.get(_cookie_name(account), "").rpartition(".")
    user = await UserService().get_by_email_ignoring_case(email) if claim else None
    if user is None or not hmac.compare_digest(signature.encode(), _sign_device(claim, account, user).encode()):
        return None
    device, _, expires = claim.partition(".")
    return device if int(expires) > time.time() else None


class Attempt:
    """One sign-in. Counted as failed from the start, so that many at once
    cannot slip past the cap while the passwords are being checked; taken
    back unless the password was wrong."""

    @classmethod
    async def start(cls, email: str, source_ip: str | None, cookies: Mapping[str, str]) -> "Attempt":
        return cls(email, source_ip, await _device(cookies, email))

    def __init__(self, email: str, source_ip: str | None, device: str | None):
        settings = get_settings()
        account = fold_email(email)
        per_ip = settings.sign_in_failures_max_per_ip_per_hour
        bucket = address_bucket(source_ip) if source_ip and not _is_local(source_ip) else None
        if device:
            caps = [(failures_by_device, device, per_ip, "SIGN_IN_FAILURES_MAX_PER_IP_PER_HOUR")]
        else:
            caps = [(failures_by_account, account, settings.sign_in_failures_max_per_account_per_hour,
                     "SIGN_IN_FAILURES_MAX_PER_ACCOUNT_PER_HOUR")]
            if bucket:
                caps.append((failures_by_ip, bucket, per_ip, "SIGN_IN_FAILURES_MAX_PER_IP_PER_HOUR"))
        for limiter, key, limit, setting in caps:
            if retry := limiter.retry_after(key, limit):
                # Not whose account: the log is no place for addresses.
                _warn_throttled(
                    f"sign-in:{setting}:{key}",
                    "sign-in refused: the cap of %d failures an hour (%s) was reached, last from %s. If that is a "
                    "reverse proxy, every client shares its cap until the proxy sends X-Forwarded-For and "
                    "FORWARDED_ALLOW_IPS trusts it", limit, setting, bucket or "a local address")
                raise VerificationRefused(
                    429, "sign_in_rate_limited",
                    f"Too many failed sign-ins in the last hour. Try again in {(retry + 59) // 60} min.",
                    headers={"Retry-After": str(retry)},
                )
        self._counted = [(limiter, key) for limiter, key, limit, _ in caps if limiter.allow(key, limit)]

    def take_back(self) -> None:
        for limiter, key in self._counted:
            limiter.give_back(key)
        self._counted = []


def reset() -> None:
    """For tests."""
    for limiter in (failures_by_ip, failures_by_account, failures_by_device):
        limiter.clear()
