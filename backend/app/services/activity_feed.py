"""What happened, as somebody reads it: a team's feed of its tickets and
documents, and one ticket's own rows."""
import logging
from collections.abc import Callable
from datetime import datetime

from app.auth.reach import can_see_project, shown_emails
from app.enums import ActivityType, DocumentActivityType
from app.oxyde_models.issue import OxydeIssueComment
from app.schemas.issue import CommentRecipient, IssueActivityFeedResponse, IssueActivityResponse
from app.services import issue_comments, issue_history, presence
from app.services.document_service import DocumentService
from app.services.principals import fill_principals
from app.services.project_service import ProjectService
from app.services.sprint_service import SprintService
from app.utils import ensure_utc

logger = logging.getLogger(__name__)


def activity_type_value(raw, enum_cls):
    """Convert a raw activity_type (possibly .name) to the .value string."""
    if isinstance(raw, str):
        # Already a .value?
        if raw in {e.value for e in enum_cls}:
            return raw
        # Try as .name
        try:
            return enum_cls[raw].value
        except KeyError:
            logger.warning("Unknown %s activity_type: %r", enum_cls.__name__, raw)
    elif hasattr(raw, 'value'):
        return raw.value
    return raw


async def sprint_visibility(viewer, sprint_ids) -> tuple[dict[str, str], set[str]]:
    """``(names, hidden)`` for ``sprint_ids``: the names of the sprints
    whose project the caller can see, and the ids of those that exist in a
    project it can't. A moved issue's history names sprints of the project
    it left (CHT-2131); a caller who can see the new project but not the
    old one (an agent scoped to the new project) gets no name for them, as
    for a deleted sprint. One project lookup per project, not per sprint."""
    sprint_service = SprintService()
    names: dict[str, str] = {}
    hidden: set[str] = set()
    seen: dict[str, bool] = {}
    for sprint_id in sprint_ids:
        sprint = await sprint_service.get_by_id(sprint_id)
        if not sprint:
            continue
        if sprint.project_id not in seen:
            project = await ProjectService().get_by_id(sprint.project_id)
            seen[sprint.project_id] = await can_see_project(viewer, project)
        if seen[sprint.project_id]:
            names[sprint_id] = sprint.name
        else:
            hidden.add(sprint_id)
    return names, hidden


async def _sprint_names(viewer, activities) -> Callable[[object], str | None]:
    """What to call the sprint a row put its ticket into or took it out
    of, looked up for all the rows at once."""
    def sprint_id(activity) -> str | None:
        kind = activity_type_value(activity.activity_type, ActivityType)
        if kind == ActivityType.MOVED_TO_SPRINT.value:
            return activity.new_value
        return activity.old_value if kind == ActivityType.REMOVED_FROM_SPRINT.value else None

    names, _hidden = await sprint_visibility(viewer, {i for a in activities if (i := sprint_id(a))})
    return lambda activity: names.get(sprint_id(activity))


async def of_issues(viewer, activities) -> list[IssueActivityResponse]:
    """Activity rows as the API answers them: sprint names filled in,
    addresses hidden as the caller may see them."""
    sprint_name = await _sprint_names(viewer, activities)

    # A session identity's address hides with its external_ref (CHT-1864).
    emails = await shown_emails(viewer, [a.user for a in activities])

    return await fill_principals([
        IssueActivityResponse(
            id=a.id,
            issue_id=a.issue_id,
            user_id=a.user_id,
            user_name=a.user.name if a.user else None,
            user_email=emails.get(a.user.id) if a.user else None,
            activity_type=activity_type_value(a.activity_type, ActivityType),
            field_name=a.field_name,
            old_value=a.old_value,
            new_value=a.new_value,
            sprint_name=sprint_name(a),
            created_at=ensure_utc(a.created_at),
        )
        for a in activities
    ])


async def of_team(
    viewer, team_id: str, skip: int, limit: int, *, project_id: str | None = None, issue_id: str | None = None,
    document_id: str | None = None, since: datetime | None = None, for_me: bool = False, user_id: str | None = None,
    with_asked: bool = False,
) -> list[IssueActivityFeedResponse]:
    """A page of the team's feed, newest first, for a viewer who may read
    it. The route says what each argument asks for. Call it after the
    access check: an agent's poll is noted, and a refused one must not be."""
    # An agent's poll says where it is listening (CHT-2252).
    if since is not None and viewer.is_agent:
        presence.record(
            viewer.id, team_id, issue_id=issue_id, project_id=project_id, document_id=document_id,
        )

    # Fetch both issue and document activities (CHT-639), merge, sort,
    # then page. Each source must supply its first skip + limit rows: the
    # page could be drawn entirely from either. (This used to fetch
    # limit * 2 from each, so pages past that depth came back short or
    # empty, CHT-2246.) A one-issue or one-document feed reads one side.
    # Rows are ordered by (created_at, id), here and in both sources, so
    # equal timestamps page deterministically.
    window = skip + limit
    issue_rows = [] if document_id else await issue_history.list_team_activities(
        team_id, 0, window, project_id=project_id, issue_id=issue_id, since=since,
        addressed_to=viewer.id if for_me else None, user_id=user_id, with_asked=with_asked,
    )
    doc_rows = [] if issue_id or for_me else await DocumentService().list_team_activities(
        team_id, 0, window, project_id=project_id, document_id=document_id, since=since,
        user_id=user_id,
    )
    merged = [(ensure_utc(a.created_at), a.id, False, a) for a in issue_rows]
    merged += [(ensure_utc(a.created_at), a.id, True, a) for a in doc_rows]
    merged.sort(key=lambda row: (row[0], row[1]), reverse=True)
    page = merged[skip:skip + limit]

    # Everything below is per row of the page only, not the whole window.
    issue_activities = [a for _, _, is_doc, a in page if not is_doc]
    doc_activities = [a for _, _, is_doc, a in page if is_doc]

    sprint_name = await _sprint_names(viewer, issue_activities)

    # A session identity's address hides with its external_ref (CHT-1864).
    emails = await shown_emails(viewer, [a.user for a in issue_activities + doc_activities])

    # A logbook shows whom each comment reached, and the comment as it is
    # now: rows of comments edited or deleted before CHT-2255 still have
    # the first text (PR #645 review 5). A poll asks for neither.
    comment_ids = [a.comment_id for a in issue_activities if a.comment_id] if user_id else []
    reached = await issue_comments.comment_recipients(comment_ids) if comment_ids else {}
    live = {
        c["id"]: c["content"] for c in await OxydeIssueComment.objects.filter(id__in=comment_ids)
        .values("id", "content").all()
    } if comment_ids else {}

    def body(a):
        if not (user_id and a.comment_id):
            return a.new_value
        return live.get(a.comment_id)  # None: the comment was deleted

    def issue_response(a) -> IssueActivityFeedResponse:
        return IssueActivityFeedResponse(
            id=a.id,
            issue_id=a.issue_id,
            issue_identifier=a.issue.identifier if a.issue else None,
            issue_title=a.issue.title if a.issue else None,
            user_id=a.user_id,
            user_name=a.user.name if a.user else None,
            user_email=emails.get(a.user.id) if a.user else None,
            activity_type=activity_type_value(a.activity_type, ActivityType),
            field_name=a.field_name,
            old_value=a.old_value,
            new_value=body(a),
            sprint_name=sprint_name(a),
            comment_id=a.comment_id,
            recipients=[CommentRecipient(id=rid, name=name) for rid, name in reached.get(a.comment_id, [])],
            asked_by_id=a.asked_by_id if user_id and with_asked else None,
            created_at=ensure_utc(a.created_at),
        )

    def doc_response(a) -> IssueActivityFeedResponse:
        return IssueActivityFeedResponse(
            id=a.id,
            document_id=a.document_id,
            document_title=a.document_title or (a.document and a.document.title),
            document_icon=a.document_icon or (a.document and a.document.icon),
            user_id=a.user_id,
            user_name=a.user and a.user.name,
            user_email=emails.get(a.user.id) if a.user else None,
            activity_type=activity_type_value(a.activity_type, DocumentActivityType),
            created_at=ensure_utc(a.created_at),
        )

    return await fill_principals([
        doc_response(a) if is_doc else issue_response(a) for _, _, is_doc, a in page
    ])
