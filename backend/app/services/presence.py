"""Where each principal is listening, held in this process's memory (CHT-2252).

`chaotic await` polls the team activity feed with a ``since`` floor, naming
the one issue (``await issue X``), document (``await doc X``) or project
(``await issues``, sprint and ritual waits) it waits on, or none of them
(a team-wide ``await issues``).
Each such poll records here who polled, on what, and when, so an agent's
logbook can say "listening on ENG-40, checked in 4 s ago".

Never written to the database: a write on every poll is the load CHT-2239
removed. So it is per process and starts empty at every restart;
``STARTED_AT`` lets a reader say "not seen since the server started".
Production runs one server process. Several would each know only the
polls they served.

Bounded: one entry per principal, the newest poll wins, and at most
``LIMIT`` principals (the stalest go first). Readers drop principals no
longer in the team.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone

STARTED_AT = datetime.now(timezone.utc)
LIMIT = 5000


@dataclass(frozen=True)
class Presence:
    user_id: str
    team_id: str
    issue_id: str | None
    project_id: str | None
    seen_at: datetime
    document_id: str | None = None


_last: dict[str, Presence] = {}


def record(
    user_id: str, team_id: str, *, issue_id: str | None, project_id: str | None,
    document_id: str | None = None,
) -> None:
    """A poll by ``user_id`` on one issue, document or project of
    ``team_id``, or on the whole team (all None)."""
    _last.pop(user_id, None)  # re-insert: dict order is then oldest poll first
    _last[user_id] = Presence(
        user_id, team_id, issue_id, project_id, datetime.now(timezone.utc), document_id,
    )
    while len(_last) > LIMIT:
        _last.pop(next(iter(_last)))


def in_team(team_id: str) -> list[Presence]:
    """Each principal's latest poll in ``team_id``, newest first."""
    return sorted((p for p in _last.values() if p.team_id == team_id), key=lambda p: p.seen_at, reverse=True)


def _reset() -> None:
    """For tests."""
    _last.clear()
