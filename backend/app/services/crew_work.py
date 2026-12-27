"""What a crew has under way and what it finished, by the tickets' own
history rather than by who has them now (CHT-2802): many a finished ticket
has nobody, or somebody else, as its assignee."""
from datetime import datetime, timedelta

from oxyde import execute_raw

from app.enums import ActivityType, IssueStatus, IssueType
from app.oxyde_models.crew import OxydeCrew, OxydeCrewMember
from app.schemas.crew import CrewFinish, CrewStart, CrewWork
from app.utils.datetimes import ensure_utc

#: An approval carries out the close it was asked for at once.
AT_ONCE = timedelta(seconds=10)


async def of_crew(crew: OxydeCrew, since: datetime, project_id: str | None = None) -> CrewWork:
    """What the people of ``crew`` have in progress, and what they finished
    since then or for a goal that is still open. ``project_id``: only there."""
    people = {m.user_id for m in await OxydeCrewMember.objects.filter(crew_id=crew.id).all()}
    if not people:
        return CrewWork()
    where, params = "p.team_id = ?", [crew.team_id]
    if project_id:
        where += " AND i.project_id = ?"
        params.append(project_id)
    # raw: joins along plain id columns, which the ORM knows no relation for
    rows = await execute_raw(
        "SELECT a.issue_id, a.activity_type, a.new_value, a.user_id, a.asked_by_id, a.created_at,"
        " i.status, i.assignee_id FROM issues i"
        " JOIN projects p ON p.id = i.project_id"
        " JOIN issue_activities a ON a.issue_id = i.id"
        " LEFT JOIN issues goal ON goal.id = i.parent_id"
        f" WHERE {where} AND i.issue_type != ?"
        " AND (i.status = ? OR (i.status = ? AND (i.completed_at >= ? OR goal.status NOT IN (?, ?))))"
        " AND a.activity_type IN (?, ?)"
        " ORDER BY a.created_at, a.id",
        [
            *params, IssueType.EPIC.name, IssueStatus.IN_PROGRESS.name, IssueStatus.DONE.name, since,
            IssueStatus.DONE.name, IssueStatus.CANCELED.name,
            ActivityType.STATUS_CHANGED.name, ActivityType.RITUAL_APPROVED.name,
        ],
    )
    tickets: dict[str, list[dict]] = {}
    for row in rows:
        tickets.setdefault(row["issue_id"], []).append(row)
    work = CrewWork()
    for issue_id, history in tickets.items():
        if history[0]["status"] == IssueStatus.DONE.name:
            finish = _finish(issue_id, history)
            if finish and finish.user_id in people:
                work.finished.append(finish)
        else:
            start = _start(issue_id, history)
            if start and people & {start.user_id, history[0]["assignee_id"]}:
                work.started.append(start)
    return work


def _moves(history: list[dict], to: IssueStatus) -> list[dict]:
    return [r for r in history if r["activity_type"] == ActivityType.STATUS_CHANGED.name and r["new_value"] == to.value]


def _start(issue_id: str, history: list[dict]) -> CrewStart | None:
    moves = _moves(history, IssueStatus.IN_PROGRESS)
    if not moves:
        return None
    return CrewStart(issue_id=issue_id, user_id=moves[-1]["asked_by_id"] or moves[-1]["user_id"], at=_at(moves[-1]))


def _finish(issue_id: str, history: list[dict]) -> CrewFinish | None:
    """Whoever moved it to done last. A move that waited for approval was
    whoever asked's; before that was written down (CHT-2653), nobody's."""
    moves = _moves(history, IssueStatus.DONE)
    if not moves:
        return None
    move = moves[-1]
    # An approval from before this round of work was of something else: its
    # start, or the time it was finished before.
    earlier = sorted(_at(m) for m in [*moves[:-1], *_moves(history, IssueStatus.IN_PROGRESS)] if _at(m) <= _at(move))
    approvals = [
        r for r in history
        if r["activity_type"] == ActivityType.RITUAL_APPROVED.name and (not earlier or _at(r) > earlier[-1])
    ]
    who = move["asked_by_id"] or move["user_id"]
    if not move["asked_by_id"] and any(
        r["user_id"] == who and abs(_at(r) - _at(move)) < AT_ONCE for r in approvals
    ):
        return None
    if who is None:
        return None
    approvers = dict.fromkeys(r["user_id"] for r in approvals if r["user_id"] not in (None, who))
    return CrewFinish(issue_id=issue_id, user_id=who, at=_at(move), approved_by=list(approvers))


def _at(row: dict) -> datetime:
    return ensure_utc(row["created_at"])
