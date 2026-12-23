"""Inbox API routes (CHT-1250)."""
import math
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status

from datetime import datetime, timedelta, timezone

from app.auth.access import Access, is_registrar, reads, scopes_permit, writes
from app.auth.authorize import authorize
from app.api.paging import MAX_PAGE_NUMBER
from app.api.idempotency import IdempotentRoute, idempotent
from app.api.deps import CurrentPrincipal, CurrentUser, confined_project_id
from app.api.visibility import visible_document, visible_issue
from app.enums import ApprovalMode, InboxActionKind, InboxActionNote, InboxEntryKind, InboxEntryState
from app.schemas.document import DocumentCommentCreate
from app.schemas.inbox import (
    ClaimedWork,
    InboxEntryAction,
    InboxEntryResponse,
    InboxReplyCreate,
    InboxReplyResponse,
    InboxSyncResponse,
    MarkAllReadResponse,
    UnreadCountResponse,
)
from app.schemas.issue import IssueCommentCreate
from app.oxyde_models.inbox import OxydeInboxEntry
from app.services import claim_review, issue_comments
from app.services.document_service import DocumentService
from app.services.inbox_service import InboxService
from app.services.principals import load_principals
from app.utils.sync_cursor import InvalidCursorError, SyncPosition, decode_cursor, encode_cursor, teams_digest
from app.websocket import broadcast_inbox_event

# Idempotency-Key on the app's writes (CHT-1621): the @idempotent routes.
router = APIRouter(route_class=IdempotentRoute)

# How far behind "now" a sync cursor stays (CHT-1622). updated_at is
# stamped before the write commits, so a row can become visible with a
# timestamp older than rows a sync already saw. A cursor never points
# past now minus this lag, so such a row (committed within the lag) is
# still after the cursor. Rows newer than the lag are sent anyway; they
# come again on the next sync, and the client upserts by id.
#
# 60 s, clear of how long a write can sit between its stamp and its commit
# (PR #355 re-review, R2; CHT-1411): a single statement can wait 15 s for
# its turn (app.db.write_queue.MAX_WAIT_SECONDS), 30 s for a connection
# (the pool's timeout) and 5 s for another process (SQLite's
# busy_timeout). In a transaction all three come before the stamp, and only
# the rest of the transaction follows it. The cost of a longer lag is only
# that recent rows are sent twice.
SYNC_SAFETY_LAG = timedelta(seconds=60)


def _may_write(principal) -> bool:
    """Whether this credential may make the calls an action names: they
    are all @writes. A read-scoped OAuth token or a registrar gets none
    (PR #355 review, finding 5)."""
    return scopes_permit(principal.scopes, Access.WRITE) and not is_registrar(principal.user)


def _state(entry: OxydeInboxEntry) -> InboxEntryState:
    """Archived wins over resolved: the recipient's own choice is the
    more specific fact, and either way the device drops the entry."""
    if entry.archived_at is not None:
        return InboxEntryState.ARCHIVED
    if entry.resolved_at is not None:
        return InboxEntryState.RESOLVED
    return InboxEntryState.OPEN


# The approve call for each entry kind that waits on a human decision, and
# whether it takes a note. A GATE is completed; a REVIEW attestation is
# approved. Either takes an optional note (CHT-2359), and both are rejected
# the same way, with a required one (CHT-1606).
_APPROVE = {
    InboxEntryKind.GATE_PENDING: ("complete-issue", InboxActionNote.OPTIONAL),
    InboxEntryKind.REVIEW_REQUESTED: ("approve-issue", InboxActionNote.OPTIONAL),
}

# A sprint ritual's entry (CHT-2032) has no issue: the call is the
# sprint-level one, picked by the ritual's mode now. A gate's note is
# required when the ritual says so. A sprint ritual cannot be sent back,
# so there is no reject.
_SPRINT_APPROVE = {
    ApprovalMode.GATE: "complete",
    ApprovalMode.REVIEW: "approve",
}
_DECIDABLE = set(_APPROVE) | {InboxEntryKind.SPRINT_RITUAL}


def _actions(
    entry: OxydeInboxEntry, state: InboxEntryState, *, can_decide: bool,
    ritual_mode: tuple[ApprovalMode, bool] | None = None, decide_archived: bool = False,
    can_answer: bool = True,
) -> list[InboxEntryAction]:
    """The calls the recipient can make on this entry (CHT-1607). A
    tombstone offers none. Approve and reject appear only on an open gate
    or review entry, and only when the recipient may decide it now: a
    human who is still an admin of the entry's team, the same check the
    ritual endpoints make. Any of these calls can still fail if the world
    moved since (most usefully the 409 naming who already decided). A
    resolved entry offers archive only; an archived one nothing, except
    in a listing that asked for archived entries (`decide_archived`)."""
    if state == InboxEntryState.ARCHIVED:
        # Archived is the recipient putting it away, not a decision: one
        # still waiting can be decided from the Approvals filter, which
        # lists it (CHT-2032). Nothing else applies to it, and a sync
        # tombstone offers nothing.
        if decide_archived and entry.resolved_at is None:
            return _decision_actions(entry, can_decide, ritual_mode)
        return []
    if state == InboxEntryState.RESOLVED:
        # GET /inbox no longer lists it (CHT-2031); a syncing device may
        # still hold it, so archive stays possible.
        return [InboxEntryAction(kind=InboxActionKind.ARCHIVE, path=f"/api/inbox/{entry.id}/archive")]
    actions = _decision_actions(entry, can_decide, ritual_mode)
    if can_answer and _can_reply(entry):
        actions.append(InboxEntryAction(
            kind=InboxActionKind.REPLY, path=f"/api/inbox/{entry.id}/reply", note=InboxActionNote.REQUIRED,
        ))
    if entry.read_at is None:
        actions.append(InboxEntryAction(kind=InboxActionKind.MARK_READ, path=f"/api/inbox/{entry.id}/read"))
    actions.append(InboxEntryAction(kind=InboxActionKind.ARCHIVE, path=f"/api/inbox/{entry.id}/archive"))
    return actions


def _can_reply(entry: OxydeInboxEntry) -> bool:
    """A mention asks something of its reader, and there is a ticket or a
    document to answer on (CHT-2393)."""
    return entry.kind == InboxEntryKind.MENTION and bool(entry.issue_id or entry.document_id)


def _decision_actions(
    entry: OxydeInboxEntry, can_decide: bool, ritual_mode: tuple[ApprovalMode, bool] | None,
) -> list[InboxEntryAction]:
    """Approve and reject, when the entry asks for a decision the
    recipient may make now."""
    actions = []
    approve = _APPROVE.get(entry.kind)
    if approve and can_decide and entry.ritual_id and entry.issue_id:
        segment, note = approve
        base = f"/api/rituals/{entry.ritual_id}"
        actions.append(InboxEntryAction(
            kind=InboxActionKind.APPROVE, path=f"{base}/{segment}/{entry.issue_id}", note=note,
        ))
        actions.append(InboxEntryAction(
            kind=InboxActionKind.REJECT, path=f"{base}/reject-issue/{entry.issue_id}",
            note=InboxActionNote.REQUIRED,
        ))
    mode, note_required = ritual_mode or (None, False)
    segment = _SPRINT_APPROVE.get(mode) if entry.kind == InboxEntryKind.SPRINT_RITUAL else None
    if segment and can_decide and entry.ritual_id and entry.project_id:
        if mode == ApprovalMode.REVIEW:
            note = InboxActionNote.OPTIONAL
        else:
            note = InboxActionNote.REQUIRED if note_required else InboxActionNote.OPTIONAL
        actions.append(InboxEntryAction(
            kind=InboxActionKind.APPROVE,
            # No ?project_id=: the route reads it off the ritual, and the
            # phone app refuses an action path with a query (CHT-2364).
            path=f"/api/rituals/{entry.ritual_id}/{segment}", note=note,
        ))
    return actions


async def _build_responses(
    entries: list[OxydeInboxEntry], viewer, *, may_write: bool, decide_archived: bool = False,
) -> list[InboxEntryResponse]:
    """Fill in display fields (issue identifier, document title, source
    user) that aren't stored on the entry itself, and each entry's state
    and actions for `viewer`, who is the entries' recipient (none at all
    unless the credential `may_write`). A fixed
    number of queries for the whole page, not several per entry:
    InboxService resolves the referents in bulk (CHT-1399), the source
    users are principal summaries loaded in one batch (CHT-1500), and the
    admin check is one query (CHT-1607). Only an entry with work under way
    costs more: two each, for its comments (CHT-1379)."""
    inbox_service = InboxService()
    issues, documents = await inbox_service.resolve_display_fields(
        entries, confined_to=confined_project_id(viewer),
    )
    under_way = await claim_review.progress(
        (e.ritual_id, e.issue_id) for e in entries
        if e.kind in _APPROVE and e.issue_id in issues and _state(e) == InboxEntryState.OPEN
    )
    principals = await load_principals(
        {e.source_user_id for e in entries} | {issues[issue_id].assignee_id for _, issue_id in under_way}
    )
    decide_teams: set[str] = set()
    if may_write and not viewer.is_agent:
        decide_teams = await inbox_service.admin_team_ids(viewer.id, {
            e.team_id for e in entries
            if e.kind in _DECIDABLE and e.recipient_user_id == viewer.id
        })
    rituals = await inbox_service.rituals_by_id(entries)

    def one(entry: OxydeInboxEntry) -> InboxEntryResponse:
        state = _state(entry)
        issue = issues.get(entry.issue_id) if entry.issue_id else None
        document = documents.get(entry.document_id) if entry.document_id else None
        ritual = rituals.get(entry.ritual_id) if entry.ritual_id else None
        source_user = principals.get(entry.source_user_id) if entry.source_user_id else None
        work = under_way.get((entry.ritual_id, entry.issue_id)) if state == InboxEntryState.OPEN else None
        holder = principals.get(issue.assignee_id) if work and issue.assignee_id else None
        return InboxEntryResponse(
            id=entry.id,
            recipient_user_id=entry.recipient_user_id,
            kind=entry.kind,
            team_id=entry.team_id,
            project_id=entry.project_id,
            issue_id=entry.issue_id,
            issue_identifier=issue.identifier if issue else None,
            issue_title=issue.title if issue else None,
            document_id=entry.document_id,
            document_title=document.title if document else None,
            ritual_id=entry.ritual_id,
            ritual_name=ritual.name if ritual else None,
            # An id that names no one (its account deleted before CHT-1540
            # cleared such ids) is not sent: a client would offer to
            # reassign the issue back to it.
            source_user_id=entry.source_user_id if source_user else None,
            source_user_name=source_user.name if source_user else None,
            source_user=source_user,
            handle_user_id=entry.handle_user_id,
            title=entry.title,
            body=entry.body,
            created_at=entry.created_at,
            read_at=entry.read_at,
            archived_at=entry.archived_at,
            resolved_at=entry.resolved_at,
            updated_at=entry.updated_at,
            state=state,
            claimed_work=ClaimedWork(
                since=work.since, status=issue.status, claimed_by_name=holder.name if holder else None,
                comments=work.comments, last_comment=work.last_comment, last_comment_at=work.last_comment_at,
            ) if work else None,
            actions=_actions(
                entry, state,
                can_decide=entry.recipient_user_id == viewer.id and (
                    entry.team_id in decide_teams
                    # An owner it was asked of (CHT-2456).
                    or (entry.kind == InboxEntryKind.REVIEW_REQUESTED and bool(ritual and ritual.owner_review))
                ),
                ritual_mode=(ritual.approval_mode, bool(ritual.note_required)) if ritual else None,
                decide_archived=decide_archived,
                can_answer=bool(issue or document),
            ) if may_write else [],
        )

    return [one(e) for e in entries]


async def _build_response(entry: OxydeInboxEntry, viewer, principal) -> InboxEntryResponse:
    return (await _build_responses([entry], viewer, may_write=_may_write(principal)))[0]


@router.get("", response_model=list[InboxEntryResponse])
@reads
async def list_inbox(
    current_user: CurrentUser,
    principal: CurrentPrincipal,
    team_id: str | None = None,
    unread: bool = False,
    kind: Annotated[list[InboxEntryKind] | None, Query(
        description="Only entries of these kinds (repeat the parameter for several).",
    )] = None,
    include_archived: Annotated[bool, Query(
        description="Also list archived decision entries (reviews, gates, sprint rituals) "
                    "that are still waiting: a decision archived before it was made stays "
                    "reachable (CHT-2032). Other archived kinds stay out.",
    )] = False,
    skip: Annotated[int, Query(ge=0, le=MAX_PAGE_NUMBER)] = 0,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    before: Annotated[str | None, Query(
        description="The id of one of your inbox entries: only the entries after it, newest "
                    "first. Pass the last entry of a page to get the next one; unlike skip, it "
                    "repeats no entry when new ones arrive between the two reads (CHT-1861).",
    )] = None,
) -> list[InboxEntryResponse]:
    """List the current user's inbox entries, newest first, after the
    decisions that work is already under way on (``claimed_work``). The
    first page holds all of those, and at least one entry after them, even
    if that is more than ``limit``: with ``skip``, pass the number of
    entries received so far.

    Paged with ``before`` (the last entry's id) or ``skip``/``limit``. A
    ``before`` that names no entry of the caller's is a 404; the entry
    itself may since have been read, archived or settled.
    """
    inbox_service = InboxService()
    cursor = None
    if before is not None:
        cursor = await inbox_service.get_by_id(before)
        # Someone else's entry answers exactly like a missing one (CHT-1785).
        if cursor is None or cursor.recipient_user_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inbox entry not found")
    entries = await inbox_service.list_for_user(
        current_user.id, team_id=team_id, unread_only=unread, kinds=kind,
        include_archived=include_archived, skip=skip, limit=limit, before=cursor,
    )
    return await _build_responses(
        entries, current_user, may_write=_may_write(principal), decide_archived=include_archived,
    )


@router.get("/sync", response_model=InboxSyncResponse)
@reads
async def sync_inbox(
    current_user: CurrentUser,
    principal: CurrentPrincipal,
    since: Annotated[str | None, Query(
        description="The next_cursor of the previous sync. Omit for a first sync.",
    )] = None,
    limit: Annotated[int, Query(ge=1, le=500)] = 200,
) -> InboxSyncResponse:
    """Incremental inbox sync for an offline client (CHT-1607).

    Across every team the user can read. Without `since`, the open entries
    (read or not); with it, every entry created or changed after it, where
    archived and resolved ones come back as tombstones (`state`) for the
    device to drop. Ordered oldest change first. Each entry carries the
    one-call `actions` its recipient can take. See InboxSyncResponse for
    the client contract (`reset`, `team_ids`, repeats).
    """
    position: SyncPosition | None = None
    if since is not None:
        try:
            position = decode_cursor(since)
        except InvalidCursorError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "error_code": "invalid_cursor",
                    "message": "The since cursor is not one this server issued. Sync again without it.",
                },
            )
    inbox_service = InboxService()
    team_ids = await inbox_service.current_team_ids(current_user.id)

    # The caller's teams changed since the cursor was issued. A team it
    # joined (or rejoined after the device dropped its entries) has
    # entries behind the cursor the device never got or threw away. Start
    # over: a first sync, with reset set so the client clears its cache
    # (review finding 3). The cursor holds only a digest of the team set,
    # so a team left resets too; that costs one full sync and is rare.
    reset = position is not None and position.teams_digest != teams_digest(team_ids)
    if reset:
        position = None

    rows = await inbox_service.sync_for_user(
        current_user.id,
        since=(position.updated_at, position.id) if position else None,
        limit=limit, team_ids=team_ids,
    )
    has_more = len(rows) > limit
    rows = rows[:limit]

    # Where the next sync starts: after the last row sent, but never past
    # the safety lag (CHT-1622), and never before where this one started.
    # When the lag holds the cursor back, has_more is false so a client
    # does not spin on the same page; it comes back on its next poll.
    if rows:
        at, row_id = rows[-1].updated_at, rows[-1].id
    elif position is not None:
        at, row_id = position.updated_at, position.id
    else:
        at = row_id = None
    retry_after = None
    if at is not None:
        watermark = datetime.now(timezone.utc) - SYNC_SAFETY_LAG
        if at > watermark:
            has_more = False
            if rows:
                # When the newest row sent passes the watermark, the next
                # sync can move the cursor past it (re-review, R3).
                retry_after = max(1, math.ceil((at - watermark).total_seconds()))
            if position is not None and position.updated_at >= watermark:
                at, row_id = position.updated_at, position.id
            else:
                at, row_id = watermark, ""
    next_cursor = encode_cursor(at, row_id, teams=team_ids) if at is not None else None

    return InboxSyncResponse(
        entries=await _build_responses(rows, current_user, may_write=_may_write(principal)),
        next_cursor=next_cursor,
        has_more=has_more,
        retry_after=retry_after,
        reset=reset,
        team_ids=sorted(team_ids),
    )


@router.get("/unread-count", response_model=UnreadCountResponse)
@reads
async def get_unread_count(current_user: CurrentUser, team_id: str | None = None):
    """Unread count for the current user (sidebar badge)."""
    count = await InboxService().unread_count(current_user.id, team_id=team_id)
    return UnreadCountResponse(unread_count=count)


@router.post("/{entry_id}/read", response_model=InboxEntryResponse)
@writes("inbox.update")
@idempotent
async def mark_inbox_read(
    entry_id: str, current_user: CurrentUser, principal: CurrentPrincipal,
) -> InboxEntryResponse:
    """Mark a single inbox entry as read."""
    inbox_service = InboxService()
    entry = await inbox_service.get_by_id(entry_id)
    if not entry:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inbox entry not found")
    if entry.recipient_user_id != current_user.id:
        # Someone else's entry answers exactly like a missing one (CHT-1785).
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inbox entry not found")
    # A removed team member must not read/re-fetch entries from a team they've
    # left (CHT-1274) — scope the single-entry read to current membership too,
    # mirroring the list/count paths. 404 (not 403) so it's indistinguishable
    # from a nonexistent entry.
    if not await inbox_service.is_member_of_entry_team(current_user.id, entry):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inbox entry not found")

    entry = await inbox_service.mark_read(entry)
    try:
        await broadcast_inbox_event(entry.team_id, "read", {
            "id": entry.id, "recipient_user_id": entry.recipient_user_id,
        }, recipient_user_id=entry.recipient_user_id)
    except Exception:
        pass
    return await _build_response(entry, current_user, principal)


@router.post("/{entry_id}/archive", response_model=InboxEntryResponse)
@writes("inbox.update")
@idempotent
async def archive_inbox_entry(
    entry_id: str, current_user: CurrentUser, principal: CurrentPrincipal,
) -> InboxEntryResponse:
    """Archive a single inbox entry (CHT-1316): it leaves the list + badge.

    Same ownership + team-membership guards as the read endpoint (a removed
    member can't touch entries from a team they've left, CHT-1274); 404 (not
    403) keeps a foreign/nonexistent entry indistinguishable.
    """
    inbox_service = InboxService()
    entry = await inbox_service.get_by_id(entry_id)
    if not entry:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inbox entry not found")
    if entry.recipient_user_id != current_user.id:
        # Someone else's entry answers exactly like a missing one (CHT-1785).
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inbox entry not found")
    if not await inbox_service.is_member_of_entry_team(current_user.id, entry):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inbox entry not found")

    entry = await inbox_service.archive(entry)
    try:
        await broadcast_inbox_event(entry.team_id, "archived", {
            "id": entry.id, "recipient_user_id": entry.recipient_user_id,
        }, recipient_user_id=entry.recipient_user_id)
    except Exception:
        pass
    return await _build_response(entry, current_user, principal)


@router.post("/{entry_id}/reply", response_model=InboxReplyResponse)
@writes("comment.create", "doc.comment", "inbox.update")
@idempotent
async def reply_to_inbox_entry(
    entry_id: str, reply_in: InboxReplyCreate, current_user: CurrentUser, principal: CurrentPrincipal,
) -> InboxReplyResponse:
    """Answer a mention from the inbox (CHT-2393): post `note` as a comment
    on the ticket or document it was made on, and archive the entry.

    The comment opens with an @mention of whoever is being answered,
    unless the text already has one, so the answer reaches them. Same
    guards as the archive endpoint, then those of commenting there. Send
    an Idempotency-Key, so a retry never posts the answer twice. An entry
    already archived is a 409: answering archives it, so it may have been
    answered from another device, or by a request whose response was lost.
    """
    inbox_service = InboxService()
    entry = await inbox_service.get_by_id(entry_id)
    if (
        not entry
        or entry.recipient_user_id != current_user.id
        or not await inbox_service.is_member_of_entry_team(current_user.id, entry)
    ):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inbox entry not found")
    if not _can_reply(entry):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Only a mention can be replied to from the inbox",
        )

    if entry.archived_at is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error_code": "inbox_entry_archived",
                "message": "This was already answered or archived. "
                           "Look at its comments before you answer again there.",
            },
        )

    await authorize("inbox.update")  # it archives the entry; the comment asks for itself
    content = await inbox_service.reply_text(entry, reply_in.note.strip())
    if entry.issue_id:
        issue, project = await visible_issue(current_user, entry.issue_id)
        comment = await issue_comments.post(issue, project, IssueCommentCreate(content=content), current_user)
    else:
        document = await visible_document(current_user, entry.document_id)
        comment = await DocumentService().post_comment(document, DocumentCommentCreate(content=content), current_user)
    archived = await archive_inbox_entry(entry_id, current_user, principal)
    return InboxReplyResponse(
        comment_id=comment.id, content=comment.content, warnings=comment.warnings, entry=archived,
    )


@router.post("/mark-all-read", response_model=MarkAllReadResponse)
@writes("inbox.update")
async def mark_all_inbox_read(current_user: CurrentUser, team_id: str | None = None) -> MarkAllReadResponse:
    """Mark every unread inbox entry for the current user as read."""
    marked = await InboxService().mark_all_read(current_user.id, team_id=team_id)
    if marked and team_id:
        try:
            await broadcast_inbox_event(team_id, "read-all", {
                "recipient_user_id": current_user.id, "marked_count": marked,
            }, recipient_user_id=current_user.id)
        except Exception:
            pass
    return MarkAllReadResponse(marked_count=marked)
