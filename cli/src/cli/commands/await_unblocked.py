"""`chaotic await issue ID --until-unblocked`: wait for a state, not an
event (CHT-1249)."""
import json
import random
import sys
import time
from datetime import datetime, timezone

import click

from ..blockers import CLOSED, Blockers, name_blockers
from ..client import APIError
from .await_poll import _backoff_wait, _clean_exits, _deadline, _is_transient, _retrying, _stderr
from .shared import _client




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
