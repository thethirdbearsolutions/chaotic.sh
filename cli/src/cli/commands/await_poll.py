"""`chaotic await`: waiting. What it says while it waits, what it retries,
how it looks for a matching event, and the exit code when something ends
the wait."""
import contextlib
import os
import random
import signal
import sys
import time
from datetime import datetime, timedelta

import click
import httpx

from ..client import APIError
from ..markup import plain
from .await_events import (
    PredicateExecutionError, _event_is_self, _event_matches_scope, _event_matches_type, _parse_event_dt,
    _run_until_predicate,
)


def _stderr(msg: str) -> None:
    """A notice that can't be said must not end the wait (CHT-2654)."""
    if sys.stderr:  # None when the caller closed it: Click would use stdout
        with contextlib.suppress(OSError):
            click.echo(plain(msg), err=True)


class TerminatedBySignal(Exception):
    """Raised by the SIGTERM handler so a supervised wait exits cleanly
    (143 + stderr message) instead of dying mid-write and breaking the
    one-JSON-object stdout contract."""


def _raise_terminated(signum, frame):
    raise TerminatedBySignal()


@contextlib.contextmanager
def _clean_exits(on_closed_pipe=lambda: 0):
    """Map what can end a wait to await's documented exit codes.
    `on_closed_pipe` gives the one for a reader that went away: 0 for an
    event, which was delivered as far as we can know."""
    # SIGTERM from a supervisor (systemd, k8s, harness wrapper) should
    # exit cleanly, not hard-kill the process mid-write.
    try:
        old_sigterm = signal.signal(signal.SIGTERM, _raise_terminated)
    except ValueError:
        # Not the main thread (embedded use); SIGTERM keeps its default
        # behavior there.
        old_sigterm = None

    try:
        yield
    except PredicateExecutionError as exc:
        _stderr(f"await: {exc}")
        raise SystemExit(1) from exc
    except APIError as exc:
        _stderr(f"await: {exc}")
        raise SystemExit(1) from exc
    except KeyboardInterrupt:
        raise SystemExit(130)
    except TerminatedBySignal:
        _stderr("await: terminated (SIGTERM)")
        raise SystemExit(143)
    except BrokenPipeError:
        # The reader closed our output early; exit quietly. Point stdout
        # at /dev/null so the interpreter's shutdown flush doesn't
        # print a second traceback.
        try:
            os.dup2(os.open(os.devnull, os.O_WRONLY), sys.stdout.fileno())
        except OSError:
            pass
        raise SystemExit(on_closed_pipe())
    finally:
        if old_sigterm is not None:
            signal.signal(signal.SIGTERM, old_sigterm)


# ---------------------------------------------------------------------------
# Retry policy
# ---------------------------------------------------------------------------

_BACKOFF_SCHEDULE = (1, 2, 4, 8, 16, 30)


_TRANSIENT_HTTPX_ERRORS = (
    httpx.TimeoutException,
    httpx.NetworkError,  # ConnectError, ReadError, WriteError, CloseError
    httpx.RemoteProtocolError,
    httpx.ProxyError,
)
"""Explicit allowlist. Everything else httpx raises — InvalidURL,
UnsupportedProtocol, DecodingError, TooManyRedirects — is
misconfiguration or a broken server contract: fail loud at startup
instead of silently backing off for hours."""


def _is_transient(exc: Exception) -> bool:
    if isinstance(exc, APIError):
        return exc.status_code is None or exc.status_code in (429,) or exc.status_code >= 500
    return isinstance(exc, _TRANSIENT_HTTPX_ERRORS)


_DEADLINE = "chaotic_await_deadline"
"""click context meta key: the wall-clock time --timeout expires at,
set once when the subcommand starts (see _common_options), so the
lookups before the poll loop count against it too."""


def _deadline() -> float | None:
    ctx = click.get_current_context(silent=True)
    return ctx.meta.get(_DEADLINE) if ctx is not None else None


def _backoff_wait(backoff_idx: int, deadline: float | None) -> float:
    base = _BACKOFF_SCHEDULE[min(backoff_idx, len(_BACKOFF_SCHEDULE) - 1)]
    # ±25% jitter so concurrent waiters don't synchronize their retries
    # against a struggling backend.
    wait = base * random.uniform(0.75, 1.25)
    if deadline is not None:
        wait = min(wait, max(0.0, deadline - time.time()))
    return wait


_MAX_CONNECT_TRIES = 6
"""Connect failures `_retrying` rides out with no --timeout before it
exits 1 (backoff 1+2+4+8+16 s between them, about half a minute)."""


def _retrying(call, what: str):
    """`call()`, retrying transient errors (CHT-1957) the way the poll
    loop does, for the lookups a subcommand makes before it: a ReadTimeout
    there must not end the wait with exit 1. Gives up only at --timeout,
    with 124 as the poll loop would; anything not transient propagates."""
    deadline = _deadline()
    backoff_idx = 0
    connect_failures = 0
    while True:
        try:
            return call()
        except Exception as exc:  # noqa: BLE001 - re-raised unless transient
            # Narrower than _is_transient: an APIError with no status is
            # also a local failure (session identity misconfigured, say),
            # which waiting never fixes; here it still exits 1 at once.
            transient = (
                isinstance(exc, _TRANSIENT_HTTPX_ERRORS)
                or (isinstance(exc, APIError) and exc.status_code is not None and _is_transient(exc))
            )
            if not transient:
                raise
            if isinstance(exc, (httpx.ConnectError, httpx.ConnectTimeout)):
                connect_failures += 1
                # With no --timeout, a server that is down or a wrong
                # api_url would otherwise hang the wait forever before it
                # has begun: give up after a few tries (about half a minute).
                if deadline is None and connect_failures >= _MAX_CONNECT_TRIES:
                    _stderr(
                        f"await: cannot reach the server ({what}) after {connect_failures} tries "
                        f"({type(exc).__name__}). Is it running, and is api_url right?"
                    )
                    raise SystemExit(1) from exc
            if deadline is not None and time.time() >= deadline:
                _stderr("await: timeout")
                raise SystemExit(124) from exc
            wait = _backoff_wait(backoff_idx, deadline)
            backoff_idx += 1
            _stderr(
                f"await: transient error {what} ({type(exc).__name__}); "
                f"retrying in {wait:.0f}s"
            )
            if wait > 0:
                time.sleep(wait)


# ---------------------------------------------------------------------------
# Polling loop
# ---------------------------------------------------------------------------

_PAGE_LIMIT = 200
"""Rows fetched per activity-feed page."""


_MAX_PAGES = 10
"""Pagination depth cap per poll. Beyond this we warn to stderr rather
than fetch unboundedly — the feed would have to produce
_MAX_PAGES * _PAGE_LIMIT rows inside one poll window to hit it."""


_REFETCH_OVERLAP = 600.0
"""Seconds of overlap kept behind the newest fetched event. The
pagination floor trails the newest event by this margin so rows whose
`created_at` commits slightly out of order are still fetched; seen-id
entries older than the floor can never be re-fetched and are pruned,
bounding the dedup map for long waits (and for a future --follow)."""


def _call_fetch(fetch_page, skip: int, limit: int, floor: datetime) -> list[dict]:
    """Call `fetch_page`, passing the floor as `since` when it takes one,
    so the server returns only rows at or after it (CHT-2244). The floor
    already trails the newest seen event by _REFETCH_OVERLAP, so asking
    from it keeps that margin."""
    if getattr(fetch_page, "accepts_since", False):
        return fetch_page(skip, limit, since=floor)
    return fetch_page(skip, limit)


def _fetch_new_pages(fetch_page, floor: datetime) -> list[dict]:
    """Fetch activity-feed pages (newest first) until every row newer
    than `floor` has been retrieved, a short page signals the end of
    the feed, or the depth cap is hit (warned to stderr — events past
    the cap may be missed).
    """
    batch: list[dict] = []
    for page in range(_MAX_PAGES):
        rows = _call_fetch(fetch_page, page * _PAGE_LIMIT, _PAGE_LIMIT, floor)
        batch.extend(rows)
        if len(rows) < _PAGE_LIMIT:
            return batch
        oldest = min(
            (dt for row in rows
             if (dt := _parse_event_dt(row.get("created_at"))) is not None),
            default=None,
        )
        if oldest is not None and oldest <= floor:
            return batch
    _stderr(
        f"await: activity feed produced more than "
        f"{_MAX_PAGES * _PAGE_LIMIT} rows in one poll window; "
        "events past that depth may be missed"
    )
    return batch


def _prune_seen(seen: dict[str, datetime], floor: datetime) -> None:
    """Drop seen-id entries older than the pagination floor. Rows below
    the floor are never fetched again, so their ids can't recur."""
    for ev_id in [i for i, dt in seen.items() if dt < floor]:
        del seen[ev_id]


def _poll(
    fetch_page,
    *,
    watermark: datetime,
    scope: dict,
    type_filter: set[str] | None,
    exclude_user_id: str | None,
    until_cmd: str | None,
    timeout_secs: float | None,
    interval_secs: float = 5.0,
) -> dict | None:
    """Block until a matching activity arrives or `--timeout` expires.
    Returns the matching event dict, or None on timeout.

    `fetch_page(skip, limit)` returns one page of the activity feed,
    newest first. Each poll paginates back to the floor (see
    _REFETCH_OVERLAP) so a burst larger than one page — e.g. during a
    backoff window — doesn't silently drop events.

    Network errors trigger exponential backoff (1/2/4/8/16/30s cap),
    retried indefinitely while the timeout has not expired.
    """
    # Deadline is relative to wall-clock at poll start, not to the
    # watermark — the watermark is "what counts as new" (semantic),
    # the deadline is "give up at" (real-time). In production both
    # happen at the same instant, but separating them makes the loop
    # testable with synthetic historic watermarks.
    deadline = (
        time.time() + timeout_secs if timeout_secs is not None else None
    )
    seen: dict[str, datetime] = {}
    floor = watermark
    backoff_idx = 0

    while True:
        if deadline is not None and time.time() >= deadline:
            return None

        try:
            activities = _fetch_new_pages(fetch_page, floor)
        except Exception as exc:  # noqa: BLE001 - we re-classify below
            if _is_transient(exc):
                wait = _backoff_wait(backoff_idx, deadline)
                backoff_idx += 1
                _stderr(
                    f"await: transient error fetching activities "
                    f"({type(exc).__name__}); retrying in {wait:.0f}s"
                )
                if wait > 0:
                    time.sleep(wait)
                continue
            raise

        # Decay instead of reset: a flapping backend (one good response
        # per minute) keeps an elevated cadence rather than getting
        # hammered back at full speed after every lucky fetch.
        backoff_idx = max(0, backoff_idx - 1)

        # Activities arrive newest-first; sort oldest-first so we wake
        # on the chronologically earliest matching event.
        new_events: list[tuple[datetime, dict]] = []
        max_dt: datetime | None = None
        for event in activities:
            ev_dt = _parse_event_dt(event.get("created_at"))
            if ev_dt is None:
                continue
            if max_dt is None or ev_dt > max_dt:
                max_dt = ev_dt
            # Strictly-before events predate the wait. Equal-timestamp
            # events are candidates (second-precision servers can stamp
            # an event in the same instant the wait starts); the seen-id
            # map absorbs any double-fetch.
            if ev_dt < watermark:
                continue
            ev_id = event.get("id")
            if ev_id and ev_id in seen:
                continue
            new_events.append((ev_dt, event))

        new_events.sort(key=lambda pair: pair[0])

        for ev_dt, event in new_events:
            ev_id = event.get("id")
            if ev_id:
                seen[ev_id] = ev_dt
            if not _event_matches_type(event, type_filter):
                continue
            if exclude_user_id and _event_is_self(event, exclude_user_id):
                continue
            if not _event_matches_scope(event, scope):
                continue
            if until_cmd is not None:
                if not _run_until_predicate(until_cmd, event):
                    continue
            return event

        # Advance the floor behind the newest event and prune the seen
        # map. Rows older than the floor are never re-fetched, so their
        # entries can't recur; this keeps memory bounded on long waits.
        if max_dt is not None:
            candidate = max_dt - timedelta(seconds=_REFETCH_OVERLAP)
            if candidate > floor:
                floor = candidate
                _prune_seen(seen, floor)

        # Sleep until next poll, capped by timeout.
        wait = interval_secs
        if deadline is not None:
            wait = min(wait, max(0.0, deadline - time.time()))
        if wait <= 0:
            continue
        time.sleep(wait)
