"""`chaotic await`: which events match, the --until predicate, and how one
event reads."""
import json
import subprocess
import sys
from datetime import datetime, timezone

import click

from ..markup import plain
from ..principals import principal_label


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
spelled out literally in those subcommands' docstrings, in await_cmd.py:
keep in sync."""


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
    text = _one_line(value)
    if len(text) > _VALUE_DISPLAY_LIMIT:
        text = text[: _VALUE_DISPLAY_LIMIT - 1] + "…"
    return text


def _one_line(value) -> str:
    return plain(" ".join(str(value).split()))


def _render_event_line(event: dict) -> str:
    """Build the one-line human-readable summary for non-JSON output.

    Field-extraction is defensive: events may be missing user/title
    fields depending on the activity type. The line stays scannable
    even on a partial event — never crashes on a missing key.
    """
    ts = _format_event_ts(event.get("created_at"))
    actor = _one_line(principal_label(event.get("user"), event.get("user_name") or event.get("user_id") or "?"))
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
        parts.append(click.style(f'"{_one_line(title)}"', dim=True))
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
