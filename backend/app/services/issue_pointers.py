"""What a ticket may point at: who does it, who owns it, its sprint, its
labels and the ticket it is under (CHT-2490).

``IssueService`` asks before it creates or changes a ticket. Every no is a
``CannotPointAtError``, which the API answers as a 400 with its words. A
sprint, label or parent the caller can't see is refused in the words for
one that isn't there (CHT-1785).
"""
from __future__ import annotations

from app.oxyde_models.issue import OxydeIssue
from app.oxyde_models.label import OxydeLabel
from app.oxyde_models.user import OxydeUser
from app.services import issue_lookup
from app.services.issue_errors import CannotPointAtError
from app.services.owner_service import OwnerService
from app.services.project_service import ProjectService
from app.services.sprint_service import SprintService

# How far up a ticket's parents anything here walks.
PARENT_WALK_LIMIT = 1000

# ``app.auth.reach`` imports services, so each rule imports it when asked.


async def check(asked, project, user_id: str | None, issue=None) -> None:
    """Refuse what ``asked`` (an ``IssueCreate`` or ``IssueUpdate``) points
    a ticket of ``project`` at, unless ``user_id`` may point it there.
    ``issue`` is the ticket as it is, or None for a new one."""
    await assignee(asked.assignee_id, project, issue.assignee_id if issue else None)
    await owner(asked.owner_id, project, issue.owner_id if issue else None)
    if not (asked.sprint_id or asked.label_ids or asked.parent_id):
        return
    user = await asker(user_id)
    await sprint(user, asked.sprint_id, project.id)
    await labels(user, asked.label_ids or [], project.team_id)
    await parent(user, asked.parent_id, project.id, issue.id if issue else None)


async def asker(user_id: str | None) -> OxydeUser:
    """Whoever is asking. A sprint, label or parent is one they can see,
    so a caller that leaves them out is a mistake, not a refusal."""
    if user_id is None:
        raise TypeError("say whose request this is: user_id is needed to set a sprint, labels or a parent")
    return await OxydeUser.objects.get(id=user_id)


async def assignee(assignee_id: str | None, project, current_assignee_id: str | None = None) -> None:
    """The assignee must be eligible for work in the project: an active
    member of its team, or an active agent of that team or of this
    project (``is_eligible_project_member``, CHT-1830; the same rule as a
    project's lead). CHT-293 checked the team, CHT-1494 refused retired
    accounts, CHT-1780 kept a project-scoped agent in its own project.

    Every refusal is the same "Assignee not found", naming nobody: a
    name, or a "deactivated" reply, would confirm that an account exists
    (CHT-1785, CHT-1819). An empty string names no one and is "not
    found" too (it used to reach the users foreign key and fail with a
    500). Re-sending an issue's existing assignee
    (``current_assignee_id``) is not a new assignment, so an update that
    touches other fields of an issue held by someone since retired or
    moved still goes through. Both this check and that exemption judge
    the assignee read at the start of the request, so the service's
    assignee write is conditional on that value (CHT-1832): if another
    request has changed it since, the update is refused with a 409
    ``assignee_changed`` rather than writing the stale value back.
    """
    from app.auth.reach import is_eligible_project_member

    if assignee_id is None or assignee_id == current_assignee_id:
        return
    user = await OxydeUser.objects.get_or_none(id=assignee_id)
    if not await is_eligible_project_member(user, project.team_id, project.id):
        raise CannotPointAtError("Assignee not found")


async def owner(owner_id: str | None, project, current_owner_id: str | None = None) -> None:
    """The owner of a ticket is someone here who looks after part of its
    project (CHT-2457): a queue of tickets for anybody else would be one
    that nobody has said they keep. The one it has may be sent again."""
    if owner_id is None or owner_id == current_owner_id:
        return
    if not await OwnerService().is_here(project, owner_id):
        raise CannotPointAtError(
            "Owner not found: a ticket's owner must be someone who looks after part of its project.")


async def sprint(user, sprint_id: str | None, project_id: str) -> None:
    """The sprint must be one of the ticket's project (CHT-294)."""
    from app.auth.reach import can_see_project

    if not sprint_id:
        return
    row = await SprintService().get_by_id(sprint_id)
    if not await can_see_project(user, await ProjectService().get_by_id(row.project_id) if row else None):
        raise CannotPointAtError("Sprint not found")
    if row.project_id != project_id:
        raise CannotPointAtError("Sprint does not belong to this project")


async def labels(user, label_ids: list[str], team_id: str) -> list[OxydeLabel]:
    """The labels, which must all be the team's (CHT-296)."""
    from app.auth.reach import can_see_label

    # A label named twice is the label once (CHT-1806).
    label_ids = list(dict.fromkeys(label_ids))
    if not label_ids:
        return []
    # One membership check per team, not per label.
    seen_by_team: dict[str, bool] = {}
    found = []
    for label in await OxydeLabel.objects.filter(id__in=label_ids).all():
        if label.team_id not in seen_by_team:
            seen_by_team[label.team_id] = await can_see_label(user, label)
        if seen_by_team[label.team_id]:
            found.append(label)
    if len(found) != len(label_ids):
        raise CannotPointAtError(f"Labels not found: {set(label_ids) - {label.id for label in found}}")
    if any(label.team_id != team_id for label in found):
        raise CannotPointAtError("Label does not belong to this team")
    return found


async def parent(user, parent_id: str | None, project_id: str, issue_id: str | None = None) -> None:
    """The parent must be in the ticket's project (CHT-295), and not under
    the ticket itself."""
    from app.auth.reach import can_see_project

    if not parent_id:
        return
    if parent_id == issue_id:
        raise CannotPointAtError("An issue cannot be its own parent")
    row = await issue_lookup.get_by_id(parent_id)
    if not await can_see_project(user, await ProjectService().get_by_id(row.project_id) if row else None):
        raise CannotPointAtError("Parent issue not found")
    if row.project_id != project_id:
        raise CannotPointAtError("Parent issue does not belong to this project")
    if issue_id:
        await no_loop(issue_id, row)


async def no_loop(issue_id: str, parent_row) -> None:
    """Refuse a parent that is somewhere under the ticket: the two would
    close a loop (A→B→A, CHT-297). Asked again under the writer lock,
    because two moves sent at once could each pass alone; so it reads one
    column a step. Bounded, so a loop already there can't keep it going
    forever."""
    ancestor_id = parent_row.parent_id
    depth = 0
    while ancestor_id is not None:
        if ancestor_id == issue_id:
            raise CannotPointAtError("Cannot set parent: would create a cycle in the issue hierarchy")
        if depth >= PARENT_WALK_LIMIT:
            raise CannotPointAtError("Parent chain too deep (possible pre-existing cycle)")
        above = await OxydeIssue.objects.filter(id=ancestor_id).values_list("parent_id", flat=True).all()
        ancestor_id = above[0] if above else None
        depth += 1
