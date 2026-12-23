"""What may be started now: the one place for a project's rules of ready.

A project sets two: labels that keep a ticket from being started
(CHT-2150), and whether only todo is ready (CHT-2357, CHT-2452). They are
said twice here, side by side. ``list_ready_issues`` asks them of every
ticket at once, in SQL; ``refuse_not_ready`` asks them of the one ticket
somebody starts, and says which rule refused it.

Otherwise the two differ on purpose. The list leaves out epics, blocked
tickets, those in review and, unless asked, assigned ones, all of which
can be started by name. And a ticket it offers can still be refused: by a
full or waiting sprint, a ritual, or a missing estimate or assignee.

They stay two because they are asked of different things. A start is asked
of the ticket as this request will leave it, with labels that may not be
saved yet, and must name the rule that refused it; the list has to pass
over every ticket in one query. What both read off the stored row, that
its holder may take it up again, is one piece of SQL: ``_RESUMABLE_BY``.
"""
from __future__ import annotations

import json

from oxyde import execute_raw

from app.enums import ActivityType, IssueStatus, ReadyStatuses
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity, OxydeIssueLabel
from app.oxyde_models.label import OxydeLabel
from app.services import issue_lists
from app.services.issue_errors import LabelNotReadyError, NotChosenError
from app.services.issue_history import activity_value


# SQL: nothing has happened to issue ``i``'s status or assignee since a
# lapsed lease released it.
LEASE_LAPSED = """(
    SELECT a.activity_type FROM issue_activities a
    WHERE a.issue_id = i.id
      AND a.activity_type IN ('LEASE_EXPIRED', 'STATUS_CHANGED', 'ASSIGNED', 'UNASSIGNED')
    ORDER BY a.created_at DESC LIMIT 1
) = 'LEASE_EXPIRED'"""


# SQL, of a lapsed ticket ``i``: its holder had claimed it. What put it in
# progress and in their hands was their own doing; someone else assigning
# and starting it for them (CHT-2011) is an assignment, whatever its lease did.
_HOLDER_CLAIMED = """i.assignee_id = (
    SELECT b.user_id FROM issue_activities b
    WHERE b.issue_id = i.id
      AND b.activity_type IN ('CREATED', 'STATUS_CHANGED', 'ASSIGNED', 'UNASSIGNED')
    ORDER BY b.created_at DESC LIMIT 1
)"""


# SQL, with a user id as its parameter: ticket ``i`` is theirs, and only
# their claim ran out, so starting it goes on with work under way.
_RESUMABLE_BY = f"(i.assignee_id = ? AND i.status = 'TODO' AND {LEASE_LAPSED})"


async def label_ids_of(issue_id: str) -> list[str]:
    return await OxydeIssueLabel.objects.filter(issue_id=issue_id).values_list("label_id", flat=True).all()


async def _never_ready_among(project, label_ids: list[str]) -> list[str]:
    """The project's never-ready labels (CHT-2150) among these, by name."""
    never = json.loads(project.never_ready_labels or "[]")
    if not never or not label_ids:
        return []
    labels = await OxydeLabel.objects.filter(id__in=list(label_ids)).all()
    return [label.name for label in labels if label.name in never]


async def _may_resume(issue, user_id: str | None) -> bool:
    """Whether moving this ticket to in progress goes on with work
    already under way, which a never-ready label does not stop: it
    went from in progress to review and comes back, or its holder,
    whose claim just lapsed, takes it up again. Read off its history:
    ``claimed_at`` outlives the claim, so it would let anyone restart a
    ticket that was started once and put back."""
    if issue.status == IssueStatus.IN_REVIEW:
        last_move = await OxydeIssueActivity.objects.filter(
            issue_id=issue.id, activity_type=ActivityType.STATUS_CHANGED,
        ).order_by("-created_at").first()
        return last_move is not None and last_move.old_value == activity_value(IssueStatus.IN_PROGRESS)
    if user_id is None or issue.assignee_id != user_id:
        return False
    # raw: the lapsed-claim rule is a subquery on the ticket's history
    return bool(await execute_raw(
        f"SELECT 1 FROM issues i WHERE i.id = ? AND {_RESUMABLE_BY}", [issue.id, user_id],
    ))


async def _was_chosen(issue) -> bool:
    """Whether someone moved the ticket out of the backlog to work on
    (CHT-2452). Review, done and canceled are no way round: what counts
    is the last of backlog, todo and in progress it was in, and a ticket
    filed straight into one of them was in none."""
    if issue.status in (IssueStatus.TODO, IssueStatus.IN_PROGRESS):
        return True
    if issue.status == IssueStatus.BACKLOG:
        return False
    last_move = await OxydeIssueActivity.objects.filter(
        issue_id=issue.id, activity_type=ActivityType.STATUS_CHANGED,
        old_value__in=[activity_value(s) for s in (IssueStatus.BACKLOG, IssueStatus.TODO, IssueStatus.IN_PROGRESS)],
    ).order_by("-created_at").first()
    return last_move is not None and last_move.old_value != activity_value(IssueStatus.BACKLOG)


def refuse_not_chosen(what: str, project, choose: str = "move it to todo") -> None:
    """Refuse to start a ticket nobody moved to todo, where only todo
    is ready (CHT-2452)."""
    if project.ready_statuses == ReadyStatuses.TODO:
        raise NotChosenError(
            f"{what} hasn't been chosen yet: {project.key} starts only tickets in todo. "
            f"To choose it, {choose} first."
        )


async def refuse_never_ready(what: str, project, label_ids: list[str]) -> None:
    """Refuse to start a ticket that has one of its project's
    never-ready labels (CHT-2150)."""
    held = [f"'{name}'" for name in await _never_ready_among(project, label_ids)]
    if held:
        raise LabelNotReadyError(
            f"{what} has the label {', '.join(held)}, which {project.key} keeps from being started. "
            "Whoever decides it is ready removes the label first."
        )


async def refuse_not_ready(issue, project, user_id: str | None, label_ids: list[str]) -> None:
    """Refuse to start a ticket its project's rules keep out of the
    ready list, unless it goes on with work already under way."""
    if await _may_resume(issue, user_id):
        return
    await refuse_never_ready(issue.identifier, project, label_ids)
    if project.ready_statuses == ReadyStatuses.TODO and not await _was_chosen(issue):
        refuse_not_chosen(issue.identifier, project)


async def list_ready_issues(
    project_id: str | None = None,
    team_id: str | None = None,
    assignee_id: str | None = None,
    limit: int = 50,
    lapsed: bool = False,
    viewer_id: str | None = None,
) -> list[OxydeIssue]:
    """'What can I start right now' -- Beads' bd-ready equivalent (CHT-1245).

    Open (BACKLOG/TODO, or TODO alone in a project whose
    ``ready_statuses`` says so, CHT-2357), unblocked (no unresolved
    incoming BLOCKS relation), sorted urgent-first then oldest-first within a
    priority tier. ``assignee_id`` is a plain filter, not a
    CLI-flag translator: pass ``None`` for "unassigned only" (the
    default 'ready' semantics -- claimed work isn't ready), a user
    id to restrict to that principal's own assigned-but-not-started
    issues (``--mine``), or the sentinel ``"any"`` to widen to all
    issues regardless of assignee (``--include-assigned``).

    ``lapsed`` narrows any of these to tickets somebody holds only
    because their claim ran out (CHT-2010): still assigned, and
    nothing has happened to the status or the assignee since the
    release; and claimed by them, not started for them. That is read off the ticket's own history, which the
    release writes, so a ticket assigned on purpose never matches,
    and one that lapsed before this was asked does.

    Epics are excluded (PR #217 review finding 5): an epic is a
    container for work, not work -- a fleet agent should never
    'start' one. Its sub-issues surface individually on their own
    merits. So are tickets with one of their project's
    ``never_ready_labels`` (CHT-2150), except one that ``viewer_id``,
    whoever is asking, held until their claim ran out: they may start it
    again, and nobody else may (CHT-2547).

    Lazily releases expired leases in this scope first (CHT-1246) so
    an issue whose lease just expired can appear as ready in this
    same call, not just the next one.

    Deliberately does not push ``limit`` into the SQL query before
    sorting (unlike list_issues' pagination-oriented approach): the
    whole point of 'ready' is a correct global priority ordering
    within the queried scope, so every matching row is fetched and
    sorted in Python, then sliced to ``limit``.
    """
    from app.services import claim_leases  # it imports the ticket's service, which imports this

    if not project_id and not team_id:
        raise ValueError("Must provide either project_id or team_id")

    await claim_leases.release_expired_leases(project_id=project_id, team_id=team_id)

    conditions = [
        # Each issue follows its own project's setting, team-wide too.
        "(i.status = 'TODO' OR (i.status = 'BACKLOG' AND p.ready_statuses != 'TODO'))",
        # Epics are containers, not startable work (finding 5).
        "i.issue_type != 'EPIC'",
    ]
    params: list = []
    # Nor what a label keeps out, in the projects that say so
    # (CHT-2150). Read once, from the settings: `issue_labels` has no
    # index by issue, so asking it per ticket is quadratic.
    held = """i.id NOT IN (
        SELECT il.issue_id FROM projects hp
        JOIN json_each(hp.never_ready_labels) never
        JOIN labels l ON l.team_id = hp.team_id AND l.name = never.value
        JOIN issue_labels il ON il.label_id = l.id
        JOIN issues h ON h.id = il.issue_id AND h.project_id = hp.id
        WHERE hp.never_ready_labels IS NOT NULL AND """ + ("hp.id = ?" if project_id else "hp.team_id = ?") + ")"
    params.append(project_id or team_id)
    if viewer_id:
        held = f"({held} OR {_RESUMABLE_BY})"
        params.append(viewer_id)
    conditions.append(held)
    if project_id:
        conditions.append("i.project_id = ?")
        params.append(project_id)
    else:
        conditions.append("p.team_id = ?")
        params.append(team_id)
    from_clause = "FROM issues i JOIN projects p ON i.project_id = p.id"

    if assignee_id == "any":
        pass  # --include-assigned: no assignee filter
    elif assignee_id:
        conditions.append("i.assignee_id = ?")
        params.append(assignee_id)
    else:
        conditions.append("i.assignee_id IS NULL")
    if lapsed:
        conditions.append(f"i.assignee_id IS NOT NULL AND {LEASE_LAPSED} AND {_HOLDER_CLAIMED}")

    conditions.append("""NOT EXISTS (
        SELECT 1 FROM issue_relations ir
        JOIN issues blocker ON ir.issue_id = blocker.id
        WHERE ir.related_issue_id = i.id
          AND ir.relation_type = 'BLOCKS'
          AND blocker.status NOT IN ('DONE', 'CANCELED')
    )""")

    where_clause = " AND ".join(conditions)
    sql = f"SELECT i.id {from_clause} WHERE {where_clause}"

    # raw: built from the project's rules, with NOT EXISTS on what blocks a ticket
    rows = await execute_raw(sql, params)
    if not rows:
        return []

    issue_ids = [r["id"] for r in rows]
    issues = await OxydeIssue.objects.filter(
        id__in=issue_ids,
    ).join("creator").prefetch("labels").all()

    issues.sort(key=issue_lists.by_priority)
    return issues[:limit]
