"""`chaotic await` — block until an event matches, then exit.

The agent-harness primitive for "park this process until a human (or
another agent) does something I care about." MVP is polling-based;
the CLI contract is transport-agnostic so a future WebSocket
implementation can swap underneath without changing the user surface.

See `cli/README.md` § Await for the user-facing spec.

Implementation overview
-----------------------

* The command tree mirrors the top-level chaotic groups. Singular
  subcommands (`issue ID`, `doc ID`, `ritual NAME`) target a specific
  entity. Plural subcommands (`issues`, `docs`, `rituals`) take
  collection filters. Scope-only subcommands (`project [ID]`,
  `sprint [ID]`, `team [ID]`) default to the current scope.
* All subcommands resolve their team_id (and optional project_id /
  issue_id / etc. filters) up front, then drop into a shared polling
  loop that calls `chaotic.activities` against the team feed.
* Logical type tokens (`commented`, `attested`, …) map to backend
  ActivityType / DocumentActivityType wire values per
  `TYPE_TOKEN_TO_WIRE` so the CLI contract is stable across backend
  enum renames.
* The watermark is wall-clock at command start; events with
  `created_at` strictly greater than the watermark are candidates.
* `--include-self` is OFF by default — an agent that backgrounds
  `await` and keeps working should not wake itself on its own
  activity.
* `--until CMD` runs CMD via `sh -c` with the candidate event JSON
  on stdin; exit 0 wakes, non-zero keeps polling, 126/127 surface as
  exit 1 (predicate broken).
* Output: a single JSON object (`--json`) or a one-line rendered
  summary on stdout; all other output goes to stderr.

This module deliberately does NOT use the CLI's standard
json_option / require_team / handle_error decorator stack: await's
contract is exit-code-driven (0/1/2/124/130/143) and stderr-only for
chatter, which the shared error handler (rich-rendered, exit 1 for
everything) would flatten. The scope helpers below ask for the
CLI's choice of team and project with await's exit-code semantics.
"""
import contextlib
import functools
import json
import os
import random
import signal
import subprocess
import sys
import time
from datetime import datetime, timedelta, timezone

import click
import httpx

from .shared import _client, parse_duration
from ..blockers import CLOSED, Blockers, name_blockers
from ..client import APIError
from ..principals import principal_label


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


# ---------------------------------------------------------------------------
# Type-token vocabulary
# ---------------------------------------------------------------------------
#
# CLI-stable logical tokens, mapped to the backend's wire values. Cross-entity
# tokens (commented, created, updated) include both the issue and document
# variants so `chaotic await project --type commented` wakes on either.
#
# These tokens are part of the CLI contract; backend enum renames must keep
# the wire values listed here or update this map in the same change.

TYPE_TOKEN_TO_WIRE: dict[str, list[str]] = {
    "commented": ["commented", "doc_commented"],
    "created": ["created", "doc_created"],
    "updated": ["updated", "doc_updated"],
    "deleted": ["doc_deleted"],
    "status_changed": ["status_changed"],
    "priority_changed": ["priority_changed"],
    "assigned": ["assigned"],
    "unassigned": ["unassigned"],
    "labeled": ["labeled"],
    "unlabeled": ["unlabeled"],
    "moved_to_sprint": ["moved_to_sprint"],
    "removed_from_sprint": ["removed_from_sprint"],
    "attested": ["ritual_attested"],
    "approved": ["ritual_approved"],
    "rejected": ["ritual_rejected"],  # CHT-1606: a human sent a gate/review back
    "intent_opened": ["intent_opened"],
    "intent_cleared": ["intent_cleared"],
    "intent_canceled": ["intent_canceled"],
    "lease_expired": ["lease_expired"],
    "moved": ["moved"],  # CHT-2106: moved to another project
    "email_failed": ["email_delivery_failed"],  # CHT-1251: loud note on a configured-but-failing send
}
"""Logical token → list of backend wire values to match. `any` is handled
specially (empty filter)."""

_RITUAL_DEFAULT_TYPES = (
    "attested,approved,rejected,intent_opened,intent_cleared,intent_canceled"
)
"""Default --type filter for `await ritual` / `await rituals`. Also
spelled out literally in those subcommands' docstrings — keep in sync."""


def _resolve_type_filter(spec: str | None) -> set[str] | None:
    """Translate a `--type` argument into a set of wire values. Returns
    None when no filter should apply (the caller treats None as "match
    any type").
    """
    if not spec or spec.strip().lower() == "any":
        return None
    tokens = [t.strip() for t in spec.split(",") if t.strip()]
    wire: set[str] = set()
    for token in tokens:
        key = token.lower()
        if key == "any":
            return None
        if key not in TYPE_TOKEN_TO_WIRE:
            valid = ", ".join(sorted(set(TYPE_TOKEN_TO_WIRE) | {"any"}))
            raise click.BadParameter(
                f"Unknown type token '{token}'. Valid: {valid}"
            )
        wire.update(TYPE_TOKEN_TO_WIRE[key])
    return wire


# ---------------------------------------------------------------------------
# Watermark and event helpers
# ---------------------------------------------------------------------------

def _now_utc() -> datetime:
    return datetime.now(timezone.utc)


def _parse_event_dt(value) -> datetime | None:
    """Parse an activity row's `created_at` into an aware UTC datetime.
    Returns None if unparseable so the caller can skip the row.
    """
    if value is None:
        return None
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    if isinstance(value, str):
        # Tolerate the trailing-Z form FastAPI emits.
        try:
            return datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            return None
    return None


INTENT_ACTIVITY_TYPES = frozenset({
    "intent_opened", "intent_cleared", "intent_canceled",
})
"""Activity types where the row records a ticket-level intent state
change rather than a specific ritual event. Intent events store the
limbo type ("claim"/"close") in `new_value` — they do NOT carry a
ritual name, because one intent covers ALL pending claim-blocking
(or close-blocking) rituals on the ticket simultaneously."""


def _event_matches_type(event: dict, wire_filter: set[str] | None) -> bool:
    if wire_filter is None:
        return True
    return event.get("activity_type") in wire_filter


def _event_is_self(event: dict, principal_user_id: str | None) -> bool:
    # lease_expired is exempt from self-filtering (CHT-1246): its
    # user_id is the *former lease holder* by attribution -- the release
    # itself is a system action (lazy expiry sweep), not something the
    # principal authored. The headline use is precisely an agent
    # watching for its own lease to lapse (`await issue X --type
    # lease_expired`), which the default exclude-self would silently
    # swallow forever.
    if event.get("activity_type") == "lease_expired":
        return False
    return bool(
        principal_user_id
        and event.get("user_id") == principal_user_id
    )


def _event_matches_scope(event: dict, scope: dict) -> bool:
    """Apply scope filters (issue_id, project_id, ritual filters, etc.)
    client-side. The team feed returns activities scoped to a team
    (and optionally project), so the team_id / project_id are already
    pre-filtered server-side; this is for tighter scopes the server
    doesn't directly express.
    """
    if "issue_id" in scope and event.get("issue_id") != scope["issue_id"]:
        return False
    if "issue_identifier" in scope:
        if event.get("issue_identifier") != scope["issue_identifier"]:
            return False
    if "document_id" in scope and event.get("document_id") != scope["document_id"]:
        return False
    if scope.get("for_me") and event.get("activity_type") != "commented":
        # --for-me waits on comments only. A server that predates it
        # (CHT-2248) ignores for_me: comments still wake as without it,
        # and nothing else does.
        return False
    if "ritual_name" in scope:
        rn = scope["ritual_name"]
        activity_type = event.get("activity_type")
        if activity_type in INTENT_ACTIVITY_TYPES:
            # Intent events don't carry a ritual name (see
            # INTENT_ACTIVITY_TYPES). To still wake on them from
            # `await ritual NAME`, the caller must scope the wait to a
            # specific ticket via --ticket — the intent is then bound
            # at least to the right issue, and the activity_type filter
            # picks the right lifecycle event. Without --ticket we
            # can't soundly attribute an intent event to a named
            # ritual and the event is skipped.
            if "ritual_ticket_id" not in scope:
                return False
            # ritual_ticket_id is enforced below.
        elif activity_type in ("ritual_attested", "ritual_rejected"):
            # RITUAL_ATTESTED and RITUAL_REJECTED store the ritual name in
            # `field_name` (`new_value` holds the note, or the reason).
            if event.get("field_name") != rn:
                return False
        elif activity_type == "ritual_approved":
            # RITUAL_APPROVED stores the ritual name in `new_value`
            # (`field_name` holds the approver's note, if any: CHT-2359).
            if event.get("new_value") != rn:
                return False
        else:
            # Non-ritual events can't be attributed to a named ritual;
            # matching on field_name/new_value here would false-positive
            # on e.g. a status named after the ritual.
            return False
    if "ritual_ticket_id" in scope:
        # When --ticket is provided, restrict to events on that issue.
        if event.get("issue_id") != scope["ritual_ticket_id"]:
            return False
    return True


_EVENT_SCHEMA_KEYS = (
    "id", "activity_type", "created_at",
    "user_id", "user_name", "user_email",
    "issue_id", "issue_identifier", "issue_title",
    "document_id", "document_title", "document_icon",
    "field_name", "old_value", "new_value", "sprint_name", "comment_id",
)
"""The README's documented JSON output contract: these keys are always
present in emitted events (null when not applicable), so
`jq -e '.document_id'` sees the key on an issue activity too. Extra
backend fields pass through; harnesses ignore unknown keys."""


def _normalize_event(event: dict) -> dict:
    """Impose the documented schema on a backend activity row: every
    contract key present (None when the backend omitted it), unknown
    backend fields passed through after the contract keys."""
    out = {key: event.get(key) for key in _EVENT_SCHEMA_KEYS}
    for key, value in event.items():
        if key not in out:
            out[key] = value
    return out


# ---------------------------------------------------------------------------
# --until predicate
# ---------------------------------------------------------------------------

class PredicateExecutionError(Exception):
    """Raised when --until CMD itself failed to execute (binary missing
    / not executable / wedged past the execution ceiling), as distinct
    from "predicate rejected this event" (a normal non-zero exit).
    """


_UNTIL_TIMEOUT_SECS = 30.0
"""Hard ceiling on a single --until predicate run. A wedged predicate
would otherwise block the poll loop indefinitely — the outer --timeout
deadline is only checked between fetches, so it can't save you."""


def _run_until_predicate(cmd: str, event: dict) -> bool:
    """Run the `--until` predicate. Returns True iff exit code is 0
    (event matches). Predicate stdout/stderr are discarded so the
    caller's stdout contract is preserved. Exit codes 126/127 raise
    PredicateExecutionError — the predicate itself is broken, not just
    rejecting events. So does exceeding _UNTIL_TIMEOUT_SECS.
    """
    payload = (
        json.dumps(_normalize_event(event), default=str) + "\n"
    ).encode("utf-8")
    try:
        proc = subprocess.run(
            ["sh", "-c", cmd],
            input=payload,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=False,
            timeout=_UNTIL_TIMEOUT_SECS,
        )
    except FileNotFoundError as exc:
        raise PredicateExecutionError(
            f"--until: shell unavailable to run predicate ({exc})"
        ) from exc
    except subprocess.TimeoutExpired as exc:
        raise PredicateExecutionError(
            f"--until: predicate did not finish within "
            f"{_UNTIL_TIMEOUT_SECS:.0f}s and was killed. Predicates must "
            "be fast; a wedged predicate would hang the wait forever."
        ) from exc
    if proc.returncode in (126, 127):
        raise PredicateExecutionError(
            f"--until: predicate could not be executed "
            f"(exit code {proc.returncode}). Check the command and "
            "ensure required binaries (e.g. jq) are installed."
        )
    return proc.returncode == 0


# ---------------------------------------------------------------------------
# Output
# ---------------------------------------------------------------------------

_TRANSITION_ACTIVITY_TYPES = frozenset({
    "status_changed", "priority_changed", "assigned", "unassigned",
    "labeled", "unlabeled", "moved_to_sprint", "removed_from_sprint",
    "ritual_attested", "ritual_approved", "ritual_rejected",
})


def _format_event_ts(value) -> str:
    """Render the event timestamp in a human-readable form. Keeps the
    full date+time (harness authors who want pretty relative times
    can post-process the JSON form themselves), but drops microseconds
    and timezone noise that clutter without informing.
    """
    dt = _parse_event_dt(value)
    if dt is None:
        return str(value or "")
    return dt.strftime("%Y-%m-%d %H:%M:%S")


_VALUE_DISPLAY_LIMIT = 60


def _summarize_value(value) -> str:
    """Flatten a field value for the one-line rendered output. Ritual
    attestations carry the free-text note in new_value — embedded
    newlines and multi-paragraph notes must not break the single-line
    invariant."""
    text = " ".join(str(value).split())
    if len(text) > _VALUE_DISPLAY_LIMIT:
        text = text[: _VALUE_DISPLAY_LIMIT - 1] + "…"
    return text


def _render_event_line(event: dict) -> str:
    """Build the one-line human-readable summary for non-JSON output.

    Field-extraction is defensive: events may be missing user/title
    fields depending on the activity type. The line stays scannable
    even on a partial event — never crashes on a missing key.
    """
    ts = _format_event_ts(event.get("created_at"))
    actor = principal_label(event.get("user"), event.get("user_name") or event.get("user_id") or "?")
    activity = event.get("activity_type") or "?"
    target = (
        event.get("issue_identifier")
        or event.get("issue_id")
        or event.get("document_id")
        or ""
    )
    title = event.get("issue_title") or event.get("document_title")

    parts: list[str] = []
    if ts:
        parts.append(click.style(f"[{ts}]", dim=True))
    parts.append(click.style(activity, bold=True))
    if target:
        parts.append(target)
    if title:
        parts.append(click.style(f'"{title}"', dim=True))
    parts.append(click.style(f"by {actor}", dim=True))

    old_val = event.get("old_value")
    new_val = event.get("new_value")
    if activity in _TRANSITION_ACTIVITY_TYPES:
        # Status/priority/assignment-style transitions: show old → new
        # when both are present, just → new when not.
        if old_val and new_val and old_val != new_val:
            parts.append(click.style(
                f"{_summarize_value(old_val)} → {_summarize_value(new_val)}",
                fg="cyan",
            ))
        elif new_val:
            parts.append(click.style(f"→ {_summarize_value(new_val)}", fg="cyan"))
        if activity == "ritual_approved" and event.get("field_name"):
            # What the approver said with it (CHT-2359), cut to one line.
            parts.append(click.style(f"note: {_summarize_value(event['field_name'])}", fg="cyan"))
    elif new_val:
        parts.append(click.style(f"({_summarize_value(new_val)})", dim=True))
        if activity in ("intent_canceled", "intent_cleared") and event.get("field_name"):
            # Why the claim or close is not coming (CHT-2193, CHT-2425),
            # or that a close only started the ticket (CHT-2517).
            parts.append(click.style(f"why: {_summarize_value(event['field_name'])}", fg="cyan"))

    return " ".join(parts)


def _emit_event(event: dict, json_output: bool) -> None:
    """Write the wake event to stdout per the CLI contract: exactly
    one JSON object + `\\n` under --json, or a single human-readable
    line otherwise. The rendered form is unstable and intended for
    human eyes; harness scripts use --json.
    """
    if json_output:
        sys.stdout.write(json.dumps(_normalize_event(event), default=str) + "\n")
        sys.stdout.flush()
        return
    click.echo(_render_event_line(event))


def _stderr(msg: str) -> None:
    """A notice that can't be said must not end the wait (CHT-2654)."""
    if sys.stderr:  # None when the caller closed it: Click would use stdout
        with contextlib.suppress(OSError):
            click.echo(msg, err=True)


class TerminatedBySignal(Exception):
    """Raised by the SIGTERM handler so a supervised wait exits cleanly
    (143 + stderr message) instead of dying mid-write and breaking the
    one-JSON-object stdout contract."""


def _raise_terminated(signum, frame):
    raise TerminatedBySignal()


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


# ---------------------------------------------------------------------------
# Click command tree
# ---------------------------------------------------------------------------

_TYPE_OPTION_HELP = (
    "Comma-separated activity tokens to wake on. Tokens: "
    + ", ".join(sorted(set(TYPE_TOKEN_TO_WIRE) | {"any"}))
    + ". Default: any."
)


def _starts_the_clock(command):
    """Start the --timeout clock before the subcommand's own lookups
    (_retrying)."""
    @functools.wraps(command)
    def f(*args, **kwargs):
        try:
            secs = parse_duration(kwargs.get("timeout_spec"))
        except click.BadParameter as exc:
            _stderr(f"await: {exc.message}")
            raise SystemExit(2) from exc
        click.get_current_context().meta[_DEADLINE] = (
            time.time() + secs if secs is not None else None
        )
        return command(*args, **kwargs)

    return f


_timeout_option = click.option(
    "--timeout", "timeout_spec", default=None,
    help="Give up after DURATION (30, 30s, 5m, 1h30m). "
         "Exits 124 on expiry: run it again to keep waiting. "
         "Keep it under your harness's limit for background "
         "commands.",
)
_json_option = click.option(
    "--json", "json_output", is_flag=True,
    help="Emit what woke it (with --until-unblocked, the answer) as a single JSON object.",
)


def _common_options(f):
    """Shared flags of every await subcommand that waits on activity."""
    f = _starts_the_clock(f)
    f = click.option(
        "--until", "until_cmd", default=None,
        help="Shell predicate run via `sh -c` with the candidate event "
             "JSON on stdin. Exit 0 wakes; non-zero keeps polling.",
    )(f)
    f = _json_option(f)
    f = _timeout_option(f)
    f = click.option(
        "--include-self", "include_self", is_flag=True,
        help="Wake on activity authored by the current principal. "
             "Default: excluded.",
    )(f)
    f = click.option(
        "-t", "--type", "type_spec", default=None, help=_TYPE_OPTION_HELP,
    )(f)
    return f


def _resolve_principal_id() -> str | None:
    """Look up the current user's id for --include-self filtering. May
    return None when the server responds but doesn't include an id;
    network/auth failures propagate so the caller can fail fast (a
    silent fallback would invert the documented `--include-self`
    default OFF and risk self-triggered wake loops).
    """
    me = _retrying(lambda: _client().get_me(), "resolving the current user")
    return (me or {}).get("id")


def _document_project_id(document_id: str) -> str | None:
    """The project a document belongs to, for scoping `await doc` to the
    project feed (CHT-1780): a project-scoped key may read its project's
    feed but not the team's. None for a team-level document, or when the
    lookup fails (the team feed is asked then, and the server decides)."""
    try:
        doc = _retrying(lambda: _client().get_document(document_id), "looking up the document")
        return (doc or {}).get("project_id")
    except Exception:
        return None


def _key_project_id(team_id: str) -> str | None:
    """The project a project-scoped agent key is confined to, when it is
    in ``team_id``; else None (CHT-1780). `await docs` and `await team`
    watch that project's feed for such a key, since the team feed refuses
    it (CHT-1955). Another team keeps the team feed, so a stale current
    team gets the server's team refusal rather than a confusing "Project
    not found". A failed lookup keeps the team feed too. The lookup is
    cli.main's key_project, asked once per process."""
    try:
        project = _retrying(lambda: _main().key_project(), "resolving the key's project")
    except Exception:
        return None
    if project and project.get("team_id") == team_id:
        return project["id"]
    return None


_NOTHING_CHOSEN = ("no_team", "several_teams", "no_project")


def _chosen(choose, what: str) -> str:
    """The team or project `choose()` gives. Nothing to go by is a usage
    error, exit 2; one that can't be used is exit 1."""
    m = _main()
    if not m.has_credential():
        _stderr(f"await: {m.not_authenticated().format_message()}")
        raise SystemExit(1)
    try:
        return _retrying(choose, what)
    except click.ClickException as exc:
        _stderr(f"await: {exc.format_message()}")
        raise SystemExit(2 if getattr(exc, "error_code", None) in _NOTHING_CHOSEN else 1) from exc
    except (APIError, httpx.HTTPError) as exc:
        _stderr(f"await: {m.error_fields(exc)['error']}")
        raise SystemExit(1) from exc


def _require_current_team() -> str:
    """The team any other command would use."""
    m = _main()
    return _chosen(lambda: m.get_current_team() or m.default_team(), "choosing the team")


def _require_current_project() -> str:
    """The project any other command would use."""
    return _chosen(lambda: _main().need_project(
        "No current project. Run 'chaotic project use <key>' first."), "choosing the project")


def _resolve_project_arg(value: str) -> str:
    """Resolve a project ID/key/name argument to a project ID (CHT-1222).

    `await issues --project`/`await project`'s own help text and README
    document that this accepts a project *key* (e.g. "CHT"), not just a
    raw ID — mirror how every other command resolves keys via
    main.resolve_project_id instead of passing the string straight
    through as a literal project_id.
    """
    m = _main()
    try:
        return _retrying(lambda: m.resolve_project_id(value), "resolving the project")
    except click.ClickException as exc:
        _stderr(f"await: {exc.format_message()}")
        raise SystemExit(1) from exc


def _resolve_team_arg(value: str) -> str:
    """Resolve a team ID/key/name argument to a team ID (CHT-1222)."""
    m = _main()
    try:
        return _retrying(lambda: m.resolve_team_id(value), "resolving the team")
    except click.ClickException as exc:
        _stderr(f"await: {exc.format_message()}")
        raise SystemExit(1) from exc


def _await_event(
    *,
    team_id: str,
    project_id: str | None,
    scope: dict,
    type_spec: str | None,
    include_self: bool,
    timeout_spec: str | None,
    json_output: bool,
    until_cmd: str | None,
) -> None:
    """Common entry: resolve filters, run the poll loop, emit/exit."""
    try:
        type_filter = _resolve_type_filter(type_spec)
        timeout_secs = parse_duration(timeout_spec)
    except click.BadParameter as exc:
        _stderr(f"await: {exc.message}")
        raise SystemExit(2) from exc
    if scope.get("for_me") and type_filter is not None and not type_filter <= {"commented", "doc_commented"}:
        _stderr("await: --for-me waits on comments only; drop --type (or use --type commented)")
        raise SystemExit(2)

    if include_self:
        exclude_user_id = None
    else:
        try:
            exclude_user_id = _resolve_principal_id()
        except Exception as exc:  # noqa: BLE001
            _stderr(
                "await: cannot resolve current user "
                f"({type(exc).__name__}: {exc}). --include-self defaults "
                "OFF; without a principal id the filter would silently "
                "wake on the agent's own activity. Pass --include-self "
                "to opt in, or fix authentication and retry."
            )
            raise SystemExit(1) from exc
        if exclude_user_id is None:
            _stderr(
                "await: current user has no id field in /auth/me. "
                "--include-self defaults OFF but cannot be enforced without "
                "a principal id. Pass --include-self to opt in."
            )
            raise SystemExit(1)
    # Under a subcommand the clock started before its lookups (CHT-1957).
    started_deadline = _deadline()
    if started_deadline is not None:
        timeout_secs = max(0.0, started_deadline - time.time())
    watermark = _now_utc()

    # Let the server narrow the feed to what this wait can wake on: one
    # issue or document, and rows since the poll's floor. A project's
    # whole feed every 5 s per waiter was the load behind CHT-2239.
    # _event_matches_scope still checks every row, so a server that
    # ignores these filters gives the same result (CHT-2244).
    narrow = {k: scope[k] for k in ("issue_id", "document_id", "for_me") if scope.get(k)}

    def fetch_page(skip: int, limit: int, since: datetime | None = None) -> list:
        return _client().get_team_activities(
            team_id=team_id, skip=skip, limit=limit, project_id=project_id,
            since=since.astimezone(timezone.utc).isoformat() if since is not None else None,
            **narrow,
        )
    fetch_page.accepts_since = True

    with _clean_exits():
        event = _poll(
            fetch_page,
            watermark=watermark,
            scope=scope,
            type_filter=type_filter,
            exclude_user_id=exclude_user_id,
            until_cmd=until_cmd,
            timeout_secs=timeout_secs,
        )
        if event is None:
            _stderr("await: timeout")
            raise SystemExit(124)
        _emit_event(event, json_output)
    raise SystemExit(0)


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
# --until-unblocked: wait for a state, not an event (CHT-1249)
# ---------------------------------------------------------------------------

_UNBLOCKED_INTERVAL = 15.0
"""Seconds between looks at the blockers. Slower than the event poll:
work landing is worth hearing within a quarter minute, not five seconds."""

def _unblocked_lines(answer: dict) -> list[str]:
    """The answer for people: what closed, and what is still in the way."""
    name = answer["issue_identifier"]
    if answer["still_open"]:
        out = [f"{name} is still waiting on {name_blockers(answer['still_open'], status=True)}."]
    elif answer["done"] or answer["canceled"] or answer["removed"]:
        out = [f"Nothing is in the way of {name} now."]
    else:
        out = [f"Nothing is in the way of {name}: it has no blockers."]
    if answer["done"]:
        out.append(f"Done: {name_blockers(answer['done'])}.")
    if answer["canceled"]:
        out.append(
            f"Canceled, not done: {name_blockers(answer['canceled'])}. "
            f"Check whether {name} still needs what it was for."
        )
    if answer["removed"]:
        out.append(f"No longer linked as a blocker: {name_blockers(answer['removed'])}.")
    return out


def _gone(blockers: list[dict]) -> list[dict]:
    """Those of `blockers` this key cannot read any more: deleted, or
    moved to a project it cannot see, where they may still be open and
    in the way."""
    gone = []
    for blocker in blockers:
        try:
            _retrying(lambda b=blocker: _client().get_issue(b["id"]), "reading a blocker that is no longer listed")
        except APIError as exc:
            if exc.status_code not in (403, 404):
                raise
            gone.append(blocker)
    return gone


def _poll_blockers(blockers: Blockers, deadline: float | None) -> bool:
    """Look until nothing is in the way (True) or `deadline` (False).
    `blockers.as_of` is when the last look that succeeded was.
    Always looks at least once. Transient errors back off and retry, as
    in `_poll`; anything else propagates."""
    issue_id, backoff_idx, told = blockers.issue["id"], 0, None
    while True:
        try:
            issue = _client().get_issue(issue_id)
            relations = _client().get_relations(issue_id)
        except Exception as exc:  # noqa: BLE001 - re-raised unless transient
            if not _is_transient(exc):
                raise
            wait = _backoff_wait(backoff_idx, deadline)
            backoff_idx += 1
            blockers.stale = True
            _stderr(
                f"await: transient error reading the blockers "
                f"({type(exc).__name__}); retrying in {wait:.0f}s"
            )
        else:
            backoff_idx = max(0, backoff_idx - 1)
            blockers.look(issue, relations)
            blockers.as_of, blockers.stale = time.time(), False
            if issue.get("status") in CLOSED:
                _stderr(f"await: {issue.get('identifier')} is itself {issue['status']}: there is nothing to wait for")
                raise SystemExit(1)
            if not blockers.open:
                return True
            open_now = {b["id"]: b["status"] for b in blockers.open}
            if open_now != told:
                told = open_now
                _stderr(f"await: {issue.get('identifier')} is waiting on {name_blockers(blockers.open, status=True)}")
            # Jittered, so a crew parked at once does not look at once.
            wait = _UNBLOCKED_INTERVAL * random.uniform(0.75, 1.25)
        if deadline is not None:
            left = deadline - time.time()
            if left <= 0:
                return False
            wait = min(wait, left)
        time.sleep(wait)


def _await_unblocked(issue: dict, *, json_output: bool) -> None:
    """`await issue ID --until-unblocked`: 0 once nothing is in the way,
    124 at --timeout. Both answer with what closed and what has not."""
    clear = False
    # A reader that went away must not turn "still blocked" into 0.
    with _clean_exits(on_closed_pipe=lambda: 0 if clear else 124):
        try:
            me = _retrying(lambda: _client().get_me(), "resolving the current user")
            confined = bool((me or {}).get("agent_project_id"))
        except APIError:
            confined = None  # not known, which is not "no"
        blockers = Blockers(issue)
        landed = _poll_blockers(blockers, _deadline())
        if landed and confined is not False and (gone := _gone(blockers.removed)):
            _stderr(
                f"await: {name_blockers(gone)} was deleted, or moved to a project this key cannot see, "
                f"so it may still be in the way of {issue.get('identifier')}. Ask someone who can see it."
            )
            raise SystemExit(1)
        clear = landed
        if not blockers.looked:
            # Never reached the server: nothing is known, so say nothing.
            _stderr("await: timeout")
            raise SystemExit(124)
        answer = blockers.answer()
        as_of = datetime.fromtimestamp(blockers.as_of, timezone.utc).isoformat(timespec="seconds")
        if confined is not False:
            _stderr(
                "await: this key sees one project only, so a blocker in another project does not show here"
                if confined else
                "await: could not tell whether this key sees one project only; if so, a blocker in another does not show"
            )
        if not clear:
            _stderr("await: timeout")
            if blockers.stale:
                _stderr(f"await: the server could not be read at the end; this is how it was at {as_of}")
        if json_output:
            # A timeout answers too: what is left is worth having.
            sys.stdout.write(json.dumps({**answer, "one_project_only": confined, "as_of": as_of}, default=str) + "\n")
            sys.stdout.flush()
        else:
            for line in _unblocked_lines(answer):
                click.echo(line, err=not clear)
        if not clear:
            raise SystemExit(124)
    raise SystemExit(0)


def register(cli):
    """Register `chaotic await` and its subcommands on the CLI group."""

    # `await` is a Python keyword, so the function is named `await_` and
    # registered under the user-facing name via the `name=` kwarg.
    @cli.group(name="await")
    def await_():
        """Block until activity arrives, then exit with the event.

        The agent-harness primitive: park the process here, do other work,
        and resume when something you care about happens. Exits 0 with the
        matching event on stdout; 124 on --timeout; 130 on SIGINT.

        \b
        Everything that is yours, on any ticket, and the sprint's turns:
          await me
        Singular subcommands target one entity:
          await issue ID         await doc ID         await ritual NAME
        Plural subcommands take collection filters:
          await issues           await docs           await rituals
        Scope-only subcommands (await project/sprint/team) default to the
        configured current scope.

        \b
        Examples:
          chaotic await issue CHT-1334 --type commented --timeout 8h
          chaotic await ritual code-review --ticket CHT-1334 --json
          chaotic await issues --type status_changed \\
              --until 'jq -e ".new_value == \\"in_review\\""'

        Run `chaotic await SUBCOMMAND --help` for scope-specific options.
        """

    from . import await_me
    await_me.register(await_)

    @await_.command("issue")
    @click.argument("identifier")
    @click.option("--for-me", "for_me", is_flag=True,
                  help="Wake only on comments addressed to you (an @mention that "
                       "reached you) or to nobody (a broadcast), not on comments "
                       "@mentioning someone else. For a ticket used as a team "
                       "channel: address lanes with @handle.")
    @click.option("--until-unblocked", "until_unblocked", is_flag=True,
                  help="Wait until nothing blocks this ticket, then say what "
                       "closed. Returns at once if nothing does. Looks at the "
                       "blockers themselves, so it also counts ones added, or "
                       "closed, while it was not running.")
    @_common_options
    def await_issue(identifier, for_me, until_unblocked, type_spec, include_self, timeout_spec, json_output, until_cmd):
        """Wait on a specific issue.

        Example: `chaotic await issue CHT-1334`.
        For any issue in a project, use `chaotic await issues` instead.

        \b
        On a ticket the team uses as a channel:
          chaotic await issue CHT-1334 --for-me --json --timeout 1h
        wakes on a comment @mentioning you, or @mentioning nobody. The
        JSON carries the comment (comment_id, new_value); catch up on
        anything else with `chaotic issue comments CHT-1334 --after ID`.

        \b
        When another ticket has to land first:
          chaotic await issue CHT-1334 --until-unblocked --timeout 25m
        exits 0 once every blocker is done, canceled or unlinked, and says
        which was which. On 124 it says what is still in the way: run it
        again to keep waiting.
        """
        if until_unblocked and (for_me or type_spec or until_cmd):
            _stderr("await: --until-unblocked waits on the blockers, not on events; "
                    "drop --type, --until and --for-me")
            raise SystemExit(2)
        # Resolve the issue to confirm access + get its project/team.
        try:
            issue = _retrying(lambda: _client().get_issue_by_identifier(identifier), "looking up the issue")
        except APIError as exc:
            _stderr(f"await: {exc}")
            raise SystemExit(1) from exc
        if until_unblocked:
            _await_unblocked(issue, json_output=json_output)
        team_id = issue.get("team_id") or _require_current_team()
        project_id = issue.get("project_id")
        scope = {"issue_id": issue["id"], **({"for_me": True} if for_me else {})}
        _await_event(
            team_id=team_id, project_id=project_id, scope=scope,
            type_spec=type_spec, include_self=include_self,
            timeout_spec=timeout_spec, json_output=json_output,
            until_cmd=until_cmd,
        )

    @await_.command("issues")
    @click.option("--project", "project_override", default=None,
                  help="Project key to scope to (defaults to current project).")
    @_common_options
    def await_issues(project_override, type_spec, include_self,
                     timeout_spec, json_output, until_cmd):
        """Wait on any issue in the (current or specified) project.

        For a specific issue, use `chaotic await issue ID` instead.
        """
        team_id = _require_current_team()
        project_id = (
            _resolve_project_arg(project_override)
            if project_override else _require_current_project()
        )
        _await_event(
            team_id=team_id, project_id=project_id, scope={},
            type_spec=type_spec, include_self=include_self,
            timeout_spec=timeout_spec, json_output=json_output,
            until_cmd=until_cmd,
        )

    @await_.command("doc")
    @click.argument("document_id")
    @_common_options
    def await_doc(document_id, type_spec, include_self, timeout_spec, json_output, until_cmd):
        """Wait on a specific document.

        For any document in the team, use `chaotic await docs` instead.
        """
        team_id = _require_current_team()
        scope = {"document_id": document_id}
        _await_event(
            team_id=team_id, project_id=_document_project_id(document_id), scope=scope,
            type_spec=type_spec, include_self=include_self,
            timeout_spec=timeout_spec, json_output=json_output,
            until_cmd=until_cmd,
        )

    @await_.command("docs")
    @_common_options
    def await_docs(type_spec, include_self, timeout_spec, json_output, until_cmd):
        """Wait on any document in the current team (for a project-scoped
        agent key, in its project).

        For a specific document, use `chaotic await doc ID` instead.
        """
        team_id = _require_current_team()
        _await_event(
            team_id=team_id, project_id=_key_project_id(team_id), scope={},
            type_spec=type_spec, include_self=include_self,
            timeout_spec=timeout_spec, json_output=json_output,
            until_cmd=until_cmd,
        )

    @await_.command("project")
    @click.argument("project_id", required=False)
    @_common_options
    def await_project(project_id, type_spec, include_self, timeout_spec, json_output, until_cmd):
        """Wait on any activity in a project (defaults to current project)."""
        team_id = _require_current_team()
        project_id = (
            _resolve_project_arg(project_id)
            if project_id else _require_current_project()
        )
        _await_event(
            team_id=team_id, project_id=project_id, scope={},
            type_spec=type_spec, include_self=include_self,
            timeout_spec=timeout_spec, json_output=json_output,
            until_cmd=until_cmd,
        )

    @await_.command("sprint")
    @click.argument("sprint_id", required=False)
    @_common_options
    def await_sprint(sprint_id, type_spec, include_self, timeout_spec, json_output, until_cmd):
        """Wait on activity in the project that hosts a sprint.

        With SPRINT_ID, waits on the named sprint's parent project;
        without, on the current project.

        MVP limitation: sprint-level filtering is not yet wired up.
        This wakes on any activity in the sprint's parent project,
        which is a superset of true sprint activity. Combine with
        `--type moved_to_sprint,removed_from_sprint` or `--until` to
        narrow to sprint-specific signals.
        """
        team_id = _require_current_team()
        if sprint_id:
            # Resolve the sprint so the positional actually means
            # something: its parent project becomes the wait scope.
            try:
                sprint = _retrying(lambda: _client().get_sprint(sprint_id), "looking up the sprint")
            except APIError as exc:
                _stderr(f"await: {exc}")
                raise SystemExit(1) from exc
            project_id = sprint["project_id"]
        else:
            project_id = _require_current_project()
        # The team feed doesn't filter by sprint server-side, and we
        # don't fetch each event's issue to check its sprint_id (heavy
        # + racy). Scope by project for MVP; documented above.
        _await_event(
            team_id=team_id, project_id=project_id, scope={},
            type_spec=type_spec, include_self=include_self,
            timeout_spec=timeout_spec, json_output=json_output,
            until_cmd=until_cmd,
        )

    @await_.command("team")
    @click.argument("team_id_arg", required=False)
    @_common_options
    def await_team(team_id_arg, type_spec, include_self, timeout_spec, json_output, until_cmd):
        """Wait on any activity on a team (defaults to current team).
        A project-scoped key, refused the team's feed, waits on its own
        project's (CHT-1955), as `await docs` does."""
        team_id = (
            _resolve_team_arg(team_id_arg)
            if team_id_arg else _require_current_team()
        )
        _await_event(
            team_id=team_id, project_id=_key_project_id(team_id), scope={},
            type_spec=type_spec, include_self=include_self,
            timeout_spec=timeout_spec, json_output=json_output,
            until_cmd=until_cmd,
        )

    @await_.command("ritual")
    @click.argument("ritual_name")
    @click.option("--ticket", "ticket_identifier", default=None,
                  help="Restrict to attestations/approvals on this ticket.")
    @_common_options
    def await_ritual(ritual_name, ticket_identifier, type_spec, include_self,
                     timeout_spec, json_output, until_cmd):
        """Wait on a specific ritual's next attestation or approval.

        For any ritual in the current project, use `chaotic await rituals`.
        Intents are issue-level, not ritual-level, so `--ticket CHT-123`
        is how you bind the wait to a specific issue's `intent_*`
        lifecycle events.

        \b
        Default --type filter:
          attested,approved,rejected,intent_opened,intent_cleared,intent_canceled
        """
        team_id = _require_current_team()
        project_id = _require_current_project()
        scope: dict = {"ritual_name": ritual_name}
        if ticket_identifier:
            try:
                issue = _retrying(
                    lambda: _client().get_issue_by_identifier(ticket_identifier), "looking up the ticket",
                )
            except APIError as exc:
                _stderr(f"await: {exc}")
                raise SystemExit(1) from exc
            scope["ritual_ticket_id"] = issue["id"]
        # Default type filter for rituals if user didn't specify:
        # attested/approved/intent_* events.
        if type_spec is None:
            type_spec = _RITUAL_DEFAULT_TYPES
        _await_event(
            team_id=team_id, project_id=project_id, scope=scope,
            type_spec=type_spec, include_self=include_self,
            timeout_spec=timeout_spec, json_output=json_output,
            until_cmd=until_cmd,
        )

    @await_.command("rituals")
    @_common_options
    def await_rituals(type_spec, include_self, timeout_spec, json_output, until_cmd):
        """Wait on any ritual attestation/approval in the current project.

        For a specific ritual, use `chaotic await ritual NAME` instead.

        \b
        Default --type filter:
          attested,approved,rejected,intent_opened,intent_cleared,intent_canceled
        """
        team_id = _require_current_team()
        project_id = _require_current_project()
        if type_spec is None:
            type_spec = _RITUAL_DEFAULT_TYPES
        _await_event(
            team_id=team_id, project_id=project_id, scope={},
            type_spec=type_spec, include_self=include_self,
            timeout_spec=timeout_spec, json_output=json_output,
            until_cmd=until_cmd,
        )
