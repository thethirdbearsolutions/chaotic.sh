"""What a ticket looks like in an answer, with its people, sprint, parent
and project by name; and sending that to open pages when one changed."""
from __future__ import annotations

import logging

from app import websocket
from app.enums import IssueType
from app.oxyde_models.issue import OxydeIssue
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.sprint import OxydeSprint
from app.schemas.issue import IssueResponse, LabelResponse
from app.services import claim_review, decided, issue_lookup
from app.services.principals import load_principals
from app.utils import ensure_utc

logger = logging.getLogger(__name__)


def issue_to_response(issue: OxydeIssue) -> IssueResponse:
    """Convert Issue model to IssueResponse with creator_name."""
    return IssueResponse(
        id=issue.id,
        project_id=issue.project_id,
        identifier=issue.identifier,
        number=issue.number,
        title=issue.title,
        description=issue.description,
        status=issue.status,
        priority=issue.priority,
        issue_type=issue.issue_type,
        estimate=issue.estimate,
        assignee_id=issue.assignee_id,
        owner_id=issue.owner_id,
        creator_id=issue.creator_id,
        creator_name=issue.creator.name if issue.creator else None,
        sprint_id=issue.sprint_id,
        parent_id=issue.parent_id,
        due_date=ensure_utc(issue.due_date),
        completed_at=ensure_utc(issue.completed_at),
        lease_expires_at=ensure_utc(issue.lease_expires_at),
        status_pinned=bool(getattr(issue, "status_pinned", False)) and issue.issue_type == IssueType.EPIC,
        created_at=ensure_utc(issue.created_at),
        updated_at=ensure_utc(issue.updated_at),
        labels=[LabelResponse.model_validate(label) for label in issue.labels] if issue.labels else [],
    )


async def issues_to_responses(issues) -> list[IssueResponse]:
    """Build IssueResponses with the UUID foreign keys resolved to names
    (CHT-1371): assignee_name, sprint_name, parent_identifier, project_key.

    Five batched lookups for the whole list, however long it is, so
    list_issues at limit=500 costs the same as one issue. Every tool
    input on the MCP surface addresses assignees, sprints, parents and
    projects by name/identifier, so this is what makes a row's output
    usable as the next call's input.
    """
    issues = list(issues or [])
    if not issues:
        return []

    async def _lookup(model, ids, attr):
        ids = [i for i in ids if i]
        if not ids:
            return {}
        # Two columns, not whole rows: the parent lookup would otherwise
        # load every parent's description to read one identifier.
        rows = await model.objects.filter(id__in=list(set(ids))).values("id", attr).all()
        return {
            (row["id"] if isinstance(row, dict) else row.id):
            (row[attr] if isinstance(row, dict) else getattr(row, attr))
            for row in rows
        }

    # Creators and assignees as principal summaries (CHT-1500): two
    # queries for both roles, and the assignee name is read off them.
    principals = await load_principals(
        {i.assignee_id for i in issues} | {i.creator_id for i in issues} | {i.owner_id for i in issues}
    )
    sprints = await _lookup(OxydeSprint, {i.sprint_id for i in issues}, "name")
    parents = await _lookup(OxydeIssue, {i.parent_id for i in issues}, "identifier")
    projects = await _lookup(OxydeProject, {i.project_id for i in issues}, "key")
    pending_review = await claim_review.waiting_issue_ids(i.id for i in issues)
    decisions = await decided.last_decisions(i.id for i in issues)

    return [
        issue_to_response(issue).model_copy(update={
            "assignee_name": _principal_name(principals, issue.assignee_id),
            "owner_name": _principal_name(principals, issue.owner_id),
            "owner": principals.get(issue.owner_id) if issue.owner_id else None,
            "creator": principals.get(issue.creator_id) if issue.creator_id else None,
            "assignee": principals.get(issue.assignee_id) if issue.assignee_id else None,
            "sprint_name": sprints.get(issue.sprint_id),
            "parent_identifier": parents.get(issue.parent_id),
            "project_key": projects.get(issue.project_id),
            "claim_pending_review": issue.id in pending_review,
            "last_decision": decisions.get(issue.id),
        })
        for issue in issues
    ]


def _principal_name(principals, user_id):
    principal = principals.get(user_id) if user_id else None
    return principal.name if principal else None


async def issue_response(issue: OxydeIssue) -> IssueResponse:
    """One issue, with companions resolved -- see issues_to_responses."""
    return (await issues_to_responses([issue]))[0]


async def broadcast_issue(
    issue, event: str = "updated", *, shown: list[IssueResponse] | None = None,
) -> str | None:
    """Tell open pages how a ticket reads now (CHT-1225), and return the
    team told. A failure is logged; the change has already been saved.
    After a change to a ticket call `ticket_changed.follow`, which does
    the rest too. ``shown``, when given, gets what they were told, so that
    whoever asked for the change needn't build it again (CHT-2696)."""
    try:
        project = await OxydeProject.objects.get_or_none(id=issue.project_id)
        if project is None:
            return None
        response = await issue_response(issue)
        if shown is not None:
            shown.append(response)
        await websocket.broadcast_issue_event(
            project.team_id, event, response.model_dump(mode="json"),
            project_id=project.id,
        )
        return project.team_id
    except Exception:
        logger.exception("Failed to broadcast issue=%s", issue.id)
        return None


async def show(issue_id: str, instead: OxydeIssue | None = None) -> None:
    """Tell open pages how the ticket reads now, with its labels: a list
    replaces its row with this. `instead`, if it is gone."""
    issue = await issue_lookup.get_by_id(issue_id) or instead
    if issue is not None:
        await broadcast_issue(issue)
