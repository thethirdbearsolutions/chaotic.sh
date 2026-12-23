"""Comments on a ticket: posted, changed, taken back and listed, and whom
each one's @mentions reached. Changing or deleting one reaches its copies
too: its row in the ticket's history and its inbox entries."""
from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone

from oxyde import execute_raw

from app import websocket
from app.auth.authorize import authorize
from app.db.transactions import atomic
from app.enums import ActivityType
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity, OxydeIssueComment, OxydeIssueCommentRecipient
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.user import OxydeUser
from app.schemas.issue import CommentRecipient, IssueCommentCreate, IssueCommentCreated, IssueCommentUpdate
from app.services import issue_lookup, issue_relations
from app.services.inbox_service import InboxService
from app.services.notices import Mentioned, tell
from app.services.principals import fill_principals
from app.services.user_service import UserService
from app.utils import ensure_utc

logger = logging.getLogger(__name__)


async def post(issue: OxydeIssue, project: OxydeProject, comment_in: IssueCommentCreate, author: OxydeUser) -> IssueCommentCreated:
    """Comment on a ticket ``author`` can see, once their credential's
    policy allows it: saved, linked to the tickets it names, and shown to
    whoever is looking. The answer's `warnings` names each @handle that
    reached nobody (CHT-1735)."""
    from app.auth.reach import confined_project_id

    await authorize("comment.create", issue)

    warnings: list[str] = []
    comment = await create_comment(issue.id, comment_in, author.id, warnings=warnings)

    # Auto-link cross-referenced issues (CHT-133)
    try:
        await issue_relations.create_cross_references(
            issue.id, comment_in.content, project_id=confined_project_id(author),
        )
    except Exception:
        logger.warning("Failed to create cross-references for issue %s", issue.id, exc_info=True)

    response = IssueCommentCreated(
        id=comment.id,
        issue_id=comment.issue_id,
        author_id=comment.author_id,
        author_name=author.name,
        content=comment.content,
        created_at=ensure_utc(comment.created_at),
        updated_at=ensure_utc(comment.updated_at),
        warnings=warnings,
    )
    await fill_principals(response)
    await with_recipients([response])
    # The warnings are the author's alone.
    await websocket.broadcast_comment_event(
        project.team_id, "created", response.model_dump(mode="json", exclude={"warnings"}),
        project_id=project.id,
    )
    await websocket.broadcast_activity_event(
        project.team_id, "created", {"issue_id": issue.id}, project_id=project.id,
    )
    return response


async def create_comment(
    issue_id: str, comment_in: IssueCommentCreate, author_id: str,
    *, warnings: list[str] | None = None,
) -> OxydeIssueComment:
    """Save a comment on an issue, asking nothing and showing it to
    nobody: `post` does. `warnings`, when given, receives
    the author's @mention warnings (CHT-1735, see resolve_mentions).

    Who the comment's @mentions reach is resolved once, just before,
    and recorded in the comment's own transaction
    (OxydeIssueCommentRecipient, CHT-2247), so `await --for-me` never
    sees the comment before its recipients. Their inbox entries are
    written in it too: a comment is saved with everyone it mentions
    told, or not at all, and the author can post it again (CHT-2427).
    """
    # Resolved before the transaction: it only reads, and inside it
    # every other writer would wait on the directory queries behind
    # SQLite's write lock (PR #643 review).
    recipient_ids: list[str] = []
    mention_warnings: list[str] = []
    issue, project, author = await _comment_context(issue_id, author_id)
    if issue is not None:
        recipient_ids, mention_warnings = await InboxService().resolve_mentions(
            content=comment_in.content, team_id=project.team_id, author=author,
            project_id=issue.project_id,
        )
    async with atomic():
        comment = await OxydeIssueComment.objects.create(
            issue_id=issue_id,
            author_id=author_id,
            content=comment_in.content,
        )
        for user_id in recipient_ids:
            await OxydeIssueCommentRecipient.objects.create(comment_id=comment.id, user_id=user_id)
        await OxydeIssueActivity.objects.create(
            issue_id=issue_id,
            user_id=author_id,
            activity_type=ActivityType.COMMENTED,
            field_name="comment",
            new_value=comment_in.content,
            comment_id=comment.id,
        )
        if issue is not None:
            await tell(Mentioned(
                text=comment_in.content, to=recipient_ids, by=author, team_id=project.team_id, issue=issue,
                comment_id=comment.id,
            ))
    await comment.refresh()
    if warnings is not None:
        warnings.extend(mention_warnings)

    return await get_comment_by_id(comment.id)


async def _comment_context(issue_id: str, author_id: str):
    """The issue, its project and the author a comment's mentions are
    resolved against; (None, None, None) when any is gone."""
    issue = await issue_lookup.get_by_id(issue_id)
    if issue is None:
        return None, None, None
    project = await OxydeProject.objects.get_or_none(id=issue.project_id)
    if project is None:
        return None, None, None
    author = await UserService().get_by_id(author_id)
    if author is None:
        return None, None, None
    return issue, project, author


async def comment_recipients(comment_ids: list[str]) -> dict[str, list[tuple[str, str]]]:
    """(id, name) of whom each comment reached (CHT-2247), by comment
    id, in name order; recipients since deleted are left out. In
    chunks: a comment list has no upper bound."""
    out: dict[str, list[tuple[str, str]]] = {}
    for i in range(0, len(comment_ids), 500):
        chunk = comment_ids[i:i + 500]
        reached = await OxydeIssueCommentRecipient.objects.filter(
            comment_id__in=chunk, user_id__isnull=False,
        ).values_list("comment_id", "user_id").all()
        # The names alone: a whole user fails to load over one bad field.
        names = dict(await OxydeUser.objects.filter(
            id__in=list({user_id for _, user_id in reached}),
        ).values_list("id", "name").all())
        for name, user_id, comment_id in sorted((names[u], u, c) for c, u in reached if u in names):
            out.setdefault(comment_id, []).append((user_id, name))
    return out


async def with_recipients(responses: list) -> list:
    """Fill each comment response's `recipients` (CHT-2251): one query
    per list."""
    found = await comment_recipients([r.id for r in responses])
    for r in responses:
        r.recipients = [CommentRecipient(id=i, name=n) for i, n in found.get(r.id, [])]
    return responses


async def get_comment_activity(issue_id: str, comment_id: str) -> OxydeIssueActivity | None:
    """The COMMENTED history row of a comment on this issue, which
    outlives the comment (CHT-2247)."""
    return await OxydeIssueActivity.objects.filter(issue_id=issue_id, comment_id=comment_id).first()


async def get_comment_by_id(comment_id: str) -> OxydeIssueComment | None:
    """Get comment by ID."""
    return await OxydeIssueComment.objects.filter(
        id=comment_id,
    ).join("author").first()


async def update_comment(
    comment, comment_in: IssueCommentUpdate
) -> OxydeIssueComment:
    """Update a comment, and the text its history row and the inboxes
    of those it mentions show."""
    async with atomic():
        await _rewrite_comment_activity(comment, comment_in.content)
        await InboxService().reword_mentions(comment, comment_in.content)
        comment.content = comment_in.content
        comment.updated_at = datetime.now(timezone.utc)
        await comment.save(update_fields={"content", "updated_at"})
    await comment.refresh()
    return await get_comment_by_id(comment.id)


async def delete_comment(comment) -> None:
    """Delete a comment. Its history row and the inbox entries of those
    it mentions stay, without the text."""
    async with atomic():
        await _rewrite_comment_activity(comment, None)
        await InboxService().reword_mentions(comment, None)
        await comment.delete()


async def _rewrite_comment_activity(comment, text: str | None) -> None:
    """The COMMENTED row holds a copy of the comment: make it ``text``,
    or a retracted secret would live on in the activity feed (CHT-2255)."""
    rows = OxydeIssueActivity.objects.filter(issue_id=comment.issue_id, activity_type=ActivityType.COMMENTED)
    if await rows.filter(comment_id=comment.id).update(new_value=text):
        return
    # A row from before CHT-2247 names no comment, but it was written in
    # the same moment, just after it. Not matched by text: that may
    # have been edited since, or be another comment's as well.
    row = await rows.filter(
        comment_id=None, user_id=comment.author_id, created_at__gte=comment.created_at,
        created_at__lt=comment.created_at + timedelta(seconds=2),
    ).order_by("created_at", "id").first()
    if row is not None:
        await OxydeIssueActivity.objects.filter(id=row.id).update(new_value=text)


async def list_comments(
    issue_id: str, skip: int = 0, limit: int = 100,
    *, after=None, since: datetime | None = None, newest: bool = False,
) -> list[OxydeIssueComment]:
    """List comments for an issue, oldest first. ``newest`` takes the
    page from the newest end instead, in the same order (CHT-2388).

    ``id`` breaks ties on ``created_at`` so that paging with ``skip``
    is stable: without it, two comments sharing a timestamp could swap
    places between two OFFSET queries and one of them never arrive
    (CHT-2064).

    ``after`` (a comment of this issue) keeps those strictly after it
    in that same order, so the last one read is a cursor that neither
    repeats nor skips a comment posted at the same instant;
    ``since`` keeps those created at or after a time (CHT-2249).
    """
    query = OxydeIssueComment.objects.filter(issue_id=issue_id)
    if after is None and since is None:
        order = ("-created_at", "-id") if newest else ("created_at", "id")
        page = await query.join("author").order_by(*order).offset(skip).limit(limit).all()
        return page[::-1] if newest else page
    # Raw for the (created_at, id) row comparison, which the ORM has
    # no lookup for on a text id.
    where, params = "issue_id = ?", [issue_id]
    if after is not None:
        # Against the cursor row's own stored created_at: a bound
        # datetime need not be formatted as the column is (a whole
        # second binds without ".000000"), and text comparison
        # would then never move past it.
        where += (
            " AND (created_at, id) > "
            "(SELECT created_at, id FROM issue_comments WHERE id = ?)"
        )
        params.append(after.id)
    if since is not None:
        where += " AND created_at >= ?"
        params.append(since)
    order = "created_at DESC, id DESC" if newest else "created_at, id"
    # raw: a cursor that compares two columns at once
    rows = await execute_raw(
        f"SELECT id FROM issue_comments WHERE {where} ORDER BY {order} LIMIT ? OFFSET ?",
        [*params, limit, skip],
    )
    if not rows:
        return []
    ids = [r["id"] for r in rows]
    return await query.filter(id__in=ids).join("author").order_by("created_at", "id").all()


async def list_team_comments(
    team_id: str, skip: int = 0, limit: int = 50, project_id: str | None = None
) -> list[tuple]:
    """List recent issue comments for a team.

    Returns list of (comment, issue) tuples so the caller can
    access issue.identifier and issue.title.
    """
    # raw: a join along a plain id column, which the ORM knows no relation for
    rows = await execute_raw(
        "SELECT ic.id, ic.issue_id FROM issue_comments ic "
        "JOIN issues i ON ic.issue_id = i.id "
        "JOIN projects p ON i.project_id = p.id "
        "WHERE p.team_id = ? "
        + ("AND i.project_id = ? " if project_id else "")
        + "ORDER BY ic.created_at DESC LIMIT ? OFFSET ?",
        [team_id, *([project_id] if project_id else []), limit, skip],
    )
    if not rows:
        return []

    comment_ids = [r["id"] for r in rows]
    issue_ids = list({r["issue_id"] for r in rows})

    comments = await OxydeIssueComment.objects.filter(
        id__in=comment_ids,
    ).join("author").order_by("-created_at").all()

    issues = await OxydeIssue.objects.filter(id__in=issue_ids).all()
    issue_map = {i.id: i for i in issues}

    return [(c, issue_map.get(c.issue_id)) for c in comments]
