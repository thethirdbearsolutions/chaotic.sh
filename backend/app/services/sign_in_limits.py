"""How often a password sign-in may fail (CHT-2349).

Two caps an hour, each counting only failures: per source address (an
IPv4 address or an IPv6 /64; one source trying many accounts) and per
account, over all sources (many sources trying one). Both are checked
before anything is looked up, by the address as typed, so an account that
does not exist is limited exactly like one that does and the refusal says
nothing about it.

A cap per account lets a stranger use it up and keep the owner out. So a
source that has signed in to the account in the last 30 days is held only
to its own cap. Whoever is signed in already, and every API key and app
session, is not affected at all.

A loopback source has no cap of its own and is never taken for the
owner's: every client has that address behind a proxy that does not pass
the client's on.

In memory and per process, like the OAuth limiters (app.oauth.ratelimit).
"""
from app.config import get_settings
from app.oauth.ratelimit import SlidingWindowLimiter, address_bucket
from app.services.email_verification_service import VerificationRefused
from app.services.signup_claim_service import _is_local, _warn_throttled
from app.utils.email_address import fold_email

failures_by_ip = SlidingWindowLimiter(3600)
failures_by_account = SlidingWindowLimiter(3600)
# One event per (account, source) that signed in, kept 30 days.
_signed_in_from = SlidingWindowLimiter(30 * 24 * 3600)


class Attempt:
    """One sign-in. Counted as failed from the start, so that many at once
    cannot slip past the cap while the passwords are being checked; taken
    back unless the password was wrong."""

    def __init__(self, email: str, source_ip: str | None):
        settings = get_settings()
        account = fold_email(email)
        bucket = address_bucket(source_ip) if source_ip and not _is_local(source_ip) else None
        self._pair = f"{bucket} {account}" if bucket else None
        caps = []
        if bucket:
            caps.append((failures_by_ip, bucket, settings.sign_in_failures_max_per_ip_per_hour,
                         "SIGN_IN_FAILURES_MAX_PER_IP_PER_HOUR"))
        if not (self._pair and _signed_in_from.is_full(self._pair, 1)):
            caps.append((failures_by_account, account, settings.sign_in_failures_max_per_account_per_hour,
                         "SIGN_IN_FAILURES_MAX_PER_ACCOUNT_PER_HOUR"))
        for limiter, key, limit, setting in caps:
            if retry := limiter.retry_after(key, limit):
                # Not whose account: the log is no place for addresses.
                _warn_throttled(f"sign-in:{setting}:{key}", "sign-in refused: the cap of %d failures an hour (%s) "
                                "was reached, last from %s", limit, setting, bucket or "a local address")
                raise VerificationRefused(
                    429, "sign_in_rate_limited",
                    f"Too many failed sign-ins in the last hour. Try again in {(retry + 59) // 60} min.",
                    headers={"Retry-After": str(retry)},
                )
        self._counted = [(limiter, key) for limiter, key, limit, _ in caps if limiter.allow(key, limit)]

    def succeeded(self) -> None:
        self.take_back()
        if self._pair:
            _signed_in_from.give_back(self._pair)  # the 30 days start anew
            _signed_in_from.allow(self._pair, 1)

    def take_back(self) -> None:
        for limiter, key in self._counted:
            limiter.give_back(key)
        self._counted = []


def reset() -> None:
    """For tests."""
    for limiter in (failures_by_ip, failures_by_account, _signed_in_from):
        limiter.clear()
