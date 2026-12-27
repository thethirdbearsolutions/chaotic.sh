"""What a crew has under way and what it finished, by the tickets' own
history rather than by who has them now (CHT-2802): many a finished ticket
has nobody, or somebody else, as its assignee."""
from datetime import datetime, timedelta, timezone

from oxyde import execute_raw

from app.enums import ActivityType, IssueStatus, IssueType
from app.oxyde_models.crew import OxydeCrew, OxydeCrewMember
from app.schemas.crew import CrewFinish, CrewStart, CrewWork
from app.utils.datetimes import ensure_utc

#: An approval carries out the close it was asked for at once.
AT_ONCE = timedelta(seconds=10)


async def of_crew(crew: OxydeCrew, since: datetime, project_id: str | None = None) -> CrewWork:
    """What the people of ``crew`` have in progress, and what they finished
    since then or for a goal that is still open. ``project_id``: only there.
    A ``since`` that isn't in any year raises OverflowError."""
    # The column's own form, since SQLite compares the text.
    after = ensure_utc(since).astimezone(timezone.utc).replace(tzinfo=None).isoformat(" ", "seconds")
    people = {m.user_id for m in await OxydeCrewMember.objects.filter(crew_id=crew.id).all()}
    if not people:
        return CrewWork()
    where, params = "p.team_id = ?", [crew.team_id]
    if project_id:
        where += " AND i.project_id = ?"
        params.append(project_id)
    # Its history is read only where one of them has it, or did something to it.
    crew_ids = ", ".join("?" * len(people))
    # raw: joins along plain id columns, which the ORM knows no relation for
    rows = await execute_raw(
        "SELECT a.issue_id, a.activity_type, a.new_value, a.user_id, a.asked_by_id, a.created_at,"
        " i.status, i.assignee_id, i.created_at AS made_at, i.completed_at FROM issues i"
        " JOIN projects p ON p.id = i.project_id"
        " JOIN issue_activities a ON a.issue_id = i.id"
        " LEFT JOIN issues goal ON goal.id = i.parent_id"
        f" WHERE {where} AND i.issue_type != ?"
        " AND (i.status = ? OR (i.status = ? AND (i.completed_at >= ? OR goal.status NOT IN (?, ?))))"
        " AND a.activity_type IN (?, ?, ?)"
        f" AND (i.assignee_id IN ({crew_ids}) OR EXISTS (SELECT 1 FROM issue_activities b WHERE b.issue_id = i.id"
        f" AND b.activity_type IN (?, ?) AND (b.user_id IN ({crew_ids}) OR b.asked_by_id IN ({crew_ids}))))"
        " ORDER BY a.created_at, a.id",
        [
            *params, IssueType.EPIC.name, IssueStatus.IN_PROGRESS.name, IssueStatus.DONE.name, after,
            IssueStatus.DONE.name, IssueStatus.CANCELED.name,
            ActivityType.STATUS_CHANGED.name, ActivityType.CREATED.name, ActivityType.RITUAL_APPROVED.name,
            *people, ActivityType.STATUS_CHANGED.name, ActivityType.CREATED.name, *people, *people,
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
    for done in (work.started, work.finished):
        done.sort(key=lambda x: x.at, reverse=True)
    return work


def _moves(history: list[dict], to: IssueStatus) -> list[dict]:
    moves = [r for r in history if r["activity_type"] == ActivityType.STATUS_CHANGED.name]
    if not moves and history[0]["status"] == to.name:
        # Never moved, so it was created that way. One brought in from
        # elsewhere was finished long before: by whom, nobody wrote down.
        return [
            r for r in history if r["activity_type"] == ActivityType.CREATED.name
            and (to != IssueStatus.DONE or _soon(r["made_at"], r["completed_at"]))
        ]
    return [r for r in moves if r["new_value"] == to.value]


def _soon(one: str | None, other: str | None) -> bool:
    return bool(one and other) and abs(ensure_utc(one) - ensure_utc(other)) < AT_ONCE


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
    # Approvals that let it close came after it was last finished, or after it
    # was first started: one before that was of the claim.
    earlier = [_at(m) for m in moves[:-1] or _moves(history, IssueStatus.IN_PROGRESS)[:1] if _at(m) <= _at(move)]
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
    return CrewFinish(issue_id=issue_id, user_id=who, at=_at(move), approver_ids=list(approvers))


def _at(row: dict) -> datetime:
    return ensure_utc(row["created_at"])
