"""Epics and what is under them: the status an epic takes from its
children, the epic a ticket is filed under when nobody named one, and what
is asked when a parent has nothing open left under it."""
from __future__ import annotations

import logging
from datetime import datetime, timezone

from oxyde import execute_raw

from app.db.transactions import atomic, take_writer_lock
from app.enums import CLOSED_STATUSES, ActivityType, IssueStatus, IssueType
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity
from app.oxyde_models.project import OxydeProject
from app.services import issue_lookup, ticket_changed
from app.services.issue_history import activity_value
from app.services.issue_pointers import PARENT_WALK_LIMIT
from app.services.notices import SubIssuesAnswered, SubIssuesDone, tell

logger = logging.getLogger(__name__)

# An epic's derived status as SQL over `issues` (the outer row being the
# epic), stored by name. Shared by derive_epic_status and migration 0042.
_DERIVED_EPIC_STATUS_SQL = (
    "(CASE WHEN EXISTS (SELECT 1 FROM issues c WHERE c.parent_id = issues.id "
    "AND c.status IN ('IN_PROGRESS', 'IN_REVIEW', 'DONE')) THEN 'IN_PROGRESS' "
    "WHEN EXISTS (SELECT 1 FROM issues c WHERE c.parent_id = issues.id "
    "AND c.status = 'TODO') THEN 'TODO' ELSE 'BACKLOG' END)"
)


async def usable_default_epic(project, issue_id: str | None = None) -> str | None:
    """The project's default epic id (CHT-1900), if it can take
    ``issue_id`` as a child now: it still exists in this project, is
    an open epic, is not the issue itself, and does not sit beneath
    it (filing the issue under it would close a loop). None
    otherwise, in which case nothing is defaulted."""
    epic_id = getattr(project, "default_epic_id", None)
    if not epic_id or epic_id == issue_id:
        return None
    epic = await OxydeIssue.objects.get_or_none(id=epic_id)
    if (
        epic is None
        or epic.project_id != project.id
        or epic.issue_type != IssueType.EPIC
        or epic.status in CLOSED_STATUSES
    ):
        return None
    if issue_id is not None:
        # Walk up from the epic as issue_pointers.no_loop does,
        # refusing at the bound as it does.
        row = epic
        for _ in range(PARENT_WALK_LIMIT):
            if not row.parent_id:
                return epic.id
            if row.parent_id == issue_id:
                return None
            row = await OxydeIssue.objects.get_or_none(id=row.parent_id)
            if row is None:
                return epic.id
        return None
    return epic.id


async def has_epic_ancestor(parent_id: str | None) -> bool:
    """Whether a ticket under ``parent_id`` belongs to an epic: the
    parent, or one of its ancestors, is an epic (CHT-1900). A sub-task
    of a task that is under no epic does not."""
    for _ in range(PARENT_WALK_LIMIT):
        if not parent_id:
            return False
        row = await OxydeIssue.objects.get_or_none(id=parent_id)
        if row is None:
            return False
        if row.issue_type == IssueType.EPIC:
            return True
        parent_id = row.parent_id
    return False


async def derive_epic_status(epic_id: str | None, actor_id: str | None = None) -> OxydeIssue | None:
    """Move an open, unpinned epic to the status its children imply
    (CHT-1901), and return it if that changed anything.

    in_progress once any child is in progress, in review or done;
    todo when any child is todo; else backlog. It never closes an
    epic: when the last child closes, the closer is asked instead
    (see app.api.issues._close_followups). A pinned epic, a closed
    one, or a non-epic is left alone.

    The children are read by the same UPDATE that writes, so two
    derivations racing each other cannot leave a status computed from
    a stale read (PR 2 review 4). Gates (arrears, rituals) do not
    apply: nobody is claiming or closing the epic, its children
    already passed theirs.
    """
    if not epic_id:
        return None
    epic = await OxydeIssue.objects.get_or_none(id=epic_id)
    if (
        epic is None or epic.issue_type != IssueType.EPIC
        or epic.status_pinned or epic.status in CLOSED_STATUSES
    ):
        return None
    async with atomic():
        # raw: the new status is a subquery on the children, checked and written at once
        rows = await execute_raw(
            "UPDATE issues SET status = " + _DERIVED_EPIC_STATUS_SQL + ", updated_at = ? "
            "WHERE id = ? AND status = ? AND status_pinned = 0 "
            "AND " + _DERIVED_EPIC_STATUS_SQL + " != status RETURNING status",
            [datetime.now(timezone.utc), epic.id, epic.status.name],
        )
        if not rows:
            return None
        await OxydeIssueActivity.objects.create(
            issue_id=epic.id,
            user_id=actor_id,
            activity_type=ActivityType.STATUS_CHANGED,
            field_name="status",
            old_value=activity_value(epic.status),
            new_value=activity_value(IssueStatus[rows[0]["status"]]),
        )
    return await issue_lookup.get_by_id(epic.id)


async def rederive_parents(parent_ids, actor_id: str | None = None) -> None:
    """Re-derive each named epic after a child changed (CHT-1901) and
    broadcast the ones that moved; an epic that moved is itself a
    child, so its own parent is re-derived next (nested epics, PR 2
    review 2). Best-effort, after the child's own write has
    committed: a failure here is logged, never surfaced as a failure
    of that write."""
    queue = [p for p in parent_ids if p]
    seen: set[str] = set()
    while queue and len(seen) < PARENT_WALK_LIMIT:
        parent_id = queue.pop(0)
        if parent_id in seen:
            continue
        seen.add(parent_id)
        await settle_children_closed(parent_id, only_if_reopened=True)
        try:
            epic = await derive_epic_status(parent_id, actor_id)
        except Exception:
            logger.exception("Failed to derive epic status for issue=%s", parent_id)
            continue
        if epic is not None:
            # Who may answer its reviews is not changed by its following.
            await ticket_changed.follow(epic, reviewers=False)
            if epic.parent_id:
                queue.append(epic.parent_id)


async def open_child_count(parent_id: str) -> int:
    return await OxydeIssue.objects.filter(
        parent_id=parent_id, status__in=[
            IssueStatus.BACKLOG, IssueStatus.TODO, IssueStatus.IN_PROGRESS, IssueStatus.IN_REVIEW,
        ],
    ).count()


async def notify_children_closed(parent_id: str | None, actor_id: str | None, how: str) -> None:
    """When ``parent_id`` is open and has no open sub-issues left after
    a change nobody was asked about (a cleared intent's auto-close, a
    delete), put the question in its owner's inbox (CHT-1909). A PATCH
    close asks its caller instead (``parent_prompt``). Best-effort:
    the change itself has already committed."""
    if not parent_id:
        return
    try:
        if await open_child_count(parent_id):
            return  # as a rule, and without waiting for the lock
        async with atomic():
            # What is asked must still be so when it is written (CHT-2677).
            await take_writer_lock()
            parent = await OxydeIssue.objects.get_or_none(id=parent_id)
            if parent is None or parent.status in CLOSED_STATUSES:
                return
            if await open_child_count(parent_id):
                return
            project = await OxydeProject.objects.get_or_none(id=parent.project_id)
            if project is None:
                return
            await tell(SubIssuesDone(parent=parent, team_id=project.team_id, by_id=actor_id, how=how))
    except Exception:
        logger.exception("Failed to notify that issue=%s has no open children", parent_id)


async def settle_children_closed(issue_id: str, only_if_reopened: bool = False) -> None:
    """Resolve the "nothing is left open under it" entries of
    ``issue_id`` once it is closed, or (``only_if_reopened``) once it
    has an open sub-issue again (CHT-1909). Best-effort."""
    try:
        from app.services.inbox_service import InboxService

        if not await InboxService().has_unresolved_children_closed(issue_id):
            return
        async with atomic():
            # Look again: it may have been asked anew since (CHT-2677).
            await take_writer_lock()
            if only_if_reopened:
                answered = await open_child_count(issue_id)
            else:
                answered = await OxydeIssue.objects.filter(id=issue_id, status__in=list(CLOSED_STATUSES)).exists()
            if answered:
                await tell(SubIssuesAnswered(issue_id=issue_id))
    except Exception:
        logger.exception("Failed to settle children-closed entries for issue=%s", issue_id)
