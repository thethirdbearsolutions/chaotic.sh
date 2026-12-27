"""Files attached to issues (CHT-1996): upload, list, download, delete.

What is stored and why is in ``app.services.attachment_service``. Every
route loads the issue (or the attachment, then its issue) through a
``visibility`` loader first, so an attachment on an issue the caller
cannot see answers exactly like a missing one. The bytes are served
only with a credential: there is no public or signed address.
"""
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Annotated, BinaryIO
from urllib.parse import quote

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, Response

from app.api.deps import CurrentUser, body_of, check_sign_in_again
from app.api.idempotency import HEADER as IDEMPOTENCY_HEADER
from app.api.idempotency import IdempotentRoute, idempotent
from app.api.paging import SkipParam
from app.api.visibility import visible_attachment, visible_issue, visible_project
from app.auth.access import reads, writes
from app.auth.authorize import authorize
from app.auth.actor import is_human_request
from app.config import get_settings
from app.enums import IssueStatus
from app.oxyde_models.user import OxydeUser
from app.schemas.attachment import (
    AttachmentCreated, AttachmentResponse, AttachmentsClear, AttachmentsCleared, AttachmentSort, ProjectAttachment,
    ProjectAttachments,
)
from app.services.attachment_service import (
    MAX_FILENAME,
    NEARLY_FULL,
    RASTER_IMAGE_TYPES,
    TEXT_TYPE,
    AttachmentRefused,
    AttachmentService,
    StagedBlob,
    attachment_url,
    too_large,
)
from app.services import issue_comments
from app.services.s3 import StorageUnavailable
from app.services.principals import fill_principals
from app.services.team_service import TeamService

logger = logging.getLogger(__name__)

# Routes under /issues/{issue_id}, and under /attachments/{attachment_id}.
issue_router = APIRouter(route_class=IdempotentRoute)
# Under /projects/{project_id}.
project_router = APIRouter()
router = APIRouter()

# What a downloaded file may do once it is opened on its own: nothing. It
# cannot be sniffed into another type, load anything or run anything, and
# only this origin may embed it.
_DOWNLOAD_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "Cross-Origin-Resource-Policy": "same-origin",
    # Private, and asked about every time: a cached copy is only used once
    # the server, with the credential, says it is still this file (the
    # ETag is its sha256, so that costs a 304 and no bytes). A browser
    # shared by two people, a member removed, a file deleted: each is
    # asked again, never answered from the cache.
    "Cache-Control": "private, no-cache",
    "Vary": "Authorization, X-Chaotic-Key",
}
# The query parameter is cut to MAX_FILENAME after cleaning; this bounds
# what is accepted at all.
_FILENAME_QUERY_MAX = 4 * MAX_FILENAME
_STORAGE_RETRY_SECONDS = 30


def _refusal(refused: AttachmentRefused) -> HTTPException:
    return HTTPException(
        status_code=refused.status_code,
        detail={"error_code": refused.error_code, "message": str(refused)},
    )


def _storage_unavailable(why: StorageUnavailable) -> HTTPException:
    """503, never the 410 of a file that is gone. The log says why; the
    caller can only try again."""
    logger.warning("attachment storage: %s", why)
    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail={
            "error_code": "attachment_storage_unavailable",
            "message": "The storage this server keeps attachments in is not working just now. Try again in a while. "
                       "If it goes on, the server's log says why.",
        },
        headers={"Retry-After": str(_STORAGE_RETRY_SECONDS)},
    )


async def _refuse_oversized_body(request: Request) -> None:
    """Before anything reads the body (the Idempotency-Key fingerprint
    reads it whole): refuse one whose declared length is over the limit,
    and a keyed one with no declared length, which could be any size.
    An undeclared length without a key is counted as it streams."""
    max_bytes = get_settings().attachment_max_bytes
    declared = request.headers.get("content-length")
    # A Transfer-Encoding frames the body whatever Content-Length says
    # (some HTTP parsers pass both through), so the length is undeclared.
    if declared is None or "transfer-encoding" in request.headers:
        if request.headers.get(IDEMPOTENCY_HEADER) is not None:
            raise HTTPException(
                status_code=status.HTTP_411_LENGTH_REQUIRED,
                detail={
                    "error_code": "length_required",
                    "message": f"An upload with an {IDEMPOTENCY_HEADER} must declare its Content-Length.",
                },
            )
        return
    # Digits only: int() would also take "+5", " 12 " and "1_000".
    if not (declared.isascii() and declared.isdigit()):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid Content-Length")
    if int(declared) > max_bytes:
        raise _refusal(too_large(max_bytes))


def _fields(a) -> dict:
    return {
        "id": a.id, "issue_id": a.issue_id, "comment_id": a.comment_id, "uploader_id": a.uploader_id,
        "filename": a.filename, "content_type": a.content_type, "size": a.size, "sha256": a.sha256,
        "url": attachment_url(a.id), "created_at": a.created_at,
    }


def _allowed(current_user, issue_id: str, comment_id: str | None):
    """Whether this caller may attach a file there: asked before the bytes
    are received, and again when the row is saved."""
    async def allowed():
        issue, project = await visible_issue(current_user, issue_id)
        await authorize("attachment.create", issue)
        if comment_id is not None:
            comment = await issue_comments.get_comment_by_id(comment_id)
            if comment is None or comment.issue_id != issue.id:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comment not found")
            # A file under someone else's comment would read as their evidence.
            if comment.author_id != current_user.id:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN, detail="Can only attach files to your own comments",
                )
        return issue, project

    return allowed


# The file a keyed upload received, on request.state.
_RECEIVED = "received_file"


@asynccontextmanager
async def _receive_first(request: Request, user) -> AsyncIterator[None]:
    """Receive the file, into the bucket too if there is one. A keyed
    upload runs in one transaction, and everybody else who writes waits
    for that: this comes before it (CHT-2712)."""
    # FastAPI answers a query it does not accept only after this.
    if len(name := request.query_params.get("filename", "")) > _FILENAME_QUERY_MAX:
        raise RequestValidationError([{
            "type": "string_too_long", "loc": ("query", "filename"), "input": name,
            "msg": f"String should have at most {_FILENAME_QUERY_MAX} characters", "ctx": {"max_length": _FILENAME_QUERY_MAX},
        }])
    allowed = _allowed(user, request.path_params["issue_id"], request.query_params.get("comment_id"))
    service = AttachmentService()
    try:
        async with service.received(body_of(request), allowed=allowed) as staged:
            if service.bucket is not None:  # which can take a while
                await check_sign_in_again(request)
            setattr(request.state, _RECEIVED, staged)
            yield
    except AttachmentRefused as refused:
        raise _refusal(refused) from refused
    except StorageUnavailable as exc:
        raise _storage_unavailable(exc) from exc


@issue_router.post(
    "/{issue_id}/attachments",
    response_model=AttachmentCreated,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(_refuse_oversized_body)],
)
@writes("attachment.create")
@idempotent(before=_receive_first)
async def upload_attachment(
    issue_id: str,
    request: Request,
    current_user: CurrentUser,
    filename: Annotated[str | None, Query(max_length=_FILENAME_QUERY_MAX)] = None,
    comment_id: Annotated[str | None, Query()] = None,
) -> AttachmentCreated:
    """Attach a file to an issue: the raw bytes as the request body (not
    multipart), its display name in ``filename``. PNG, JPEG, GIF, WebP,
    PDF or UTF-8 plain text, recognised by its bytes (415 otherwise), at
    most 10 MiB (413 ``attachment_too_large``), within the project's
    quota (409 ``attachment_quota_exceeded``, which a resend under the same key asks again). ``comment_id`` names a
    comment of the caller's on this issue the file belongs to; without it the file is
    attached to the issue alone. Honours ``Idempotency-Key``: a resend
    stores the file once. When the project's attachment space is nearly full, ``warnings`` says so."""
    staged = getattr(request.state, _RECEIVED, None)
    if staged is not None:
        return await _attach(staged, issue_id, current_user, filename, comment_id)
    async with _receive_first(request, current_user):
        return await _attach(getattr(request.state, _RECEIVED), issue_id, current_user, filename, comment_id)


@writes("attachment.create")
async def attach_file(
    issue_id: str,
    current_user,
    chunks: AsyncIterator[bytes],
    filename: str | None = None,
    comment_id: str | None = None,
) -> AttachmentCreated:
    """What ``upload_attachment`` does with its body, for a caller that
    has the bytes some other way: the in-process MCP server, whose
    ``issue_attach`` takes them as base64 (CHT-1996). The same checks,
    in the same order."""
    service = AttachmentService()
    try:
        async with service.received(chunks, allowed=_allowed(current_user, issue_id, comment_id)) as staged:
            # Storing it can take a while. A request's sign-in is asked again.
            if service.bucket is not None and not await OxydeUser.objects.filter(
                id=current_user.id, is_active=True,
            ).exists():
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This account is deactivated")
            return await _attach(staged, issue_id, current_user, filename, comment_id)
    except AttachmentRefused as refused:
        raise _refusal(refused) from refused
    except StorageUnavailable as exc:
        raise _storage_unavailable(exc) from exc


async def _attach(
    staged: StagedBlob, issue_id: str, current_user, filename: str | None, comment_id: str | None,
) -> AttachmentCreated:
    service = AttachmentService()
    try:
        attachment, project_id = await service.attach(
            staged, uploader_id=current_user.id, filename=filename, comment_id=comment_id,
            allowed=_allowed(current_user, issue_id, comment_id),
        )
    except AttachmentRefused as refused:
        raise _refusal(refused) from refused
    except StorageUnavailable as exc:
        raise _storage_unavailable(exc) from exc
    (response,) = await fill_principals([
        AttachmentCreated(**_fields(attachment), warnings=await service.space_warnings(project_id)),
    ])
    return response


@issue_router.get("/{issue_id}/attachments", response_model=list[AttachmentResponse])
@reads
async def list_attachments(issue_id: str, current_user: CurrentUser) -> list[AttachmentResponse]:
    """The files attached to an issue, oldest first."""
    issue, _project = await visible_issue(current_user, issue_id)
    return await fill_principals([
        AttachmentResponse(**_fields(a)) for a in await AttachmentService.list_for_issue(issue.id)
    ])


@project_router.get("/{project_id}/attachments", response_model=ProjectAttachments)
@reads
async def list_project_attachments(
    project_id: str,
    current_user: CurrentUser,
    sort: Annotated[AttachmentSort, Query(description="Largest first, or oldest first.")] = AttachmentSort.SIZE,
    closed: Annotated[bool | None, Query(
        description="Only files on done or canceled tickets (true), or only on open ones (false).",
    )] = None,
    skip: SkipParam = 0,
    limit: Annotated[int, Query(ge=1, le=500, description="The most files to return.")] = 50,
) -> ProjectAttachments:
    """How much of its attachment space a project uses, and its files with
    the ticket each is on (CHT-2409). The totals cover the whole project,
    whatever the filter."""
    project = await visible_project(current_user, project_id)
    service = AttachmentService()
    count, used, closed_count, closed_bytes = await service.project_totals(project.id)
    quota = get_settings().attachment_project_quota_bytes
    rows = await service.list_for_project(project.id, sort=sort, closed=closed, skip=skip, limit=limit)
    return ProjectAttachments(
        used_bytes=used, limit_bytes=quota, nearly_full=used >= quota * NEARLY_FULL,
        count=count, closed_count=closed_count, closed_bytes=closed_bytes,
        attachments=await fill_principals([
            ProjectAttachment(
                **_fields(a), issue_identifier=issue.identifier, issue_title=issue.title,
                issue_status=issue.status,
                issue_closed=issue.status in (IssueStatus.DONE, IssueStatus.CANCELED),
            )
            for a, issue in rows
        ]),
    )


@project_router.post("/{project_id}/attachments/clear", response_model=AttachmentsCleared)
@writes("attachment.delete")
async def clear_project_attachments(
    project_id: str, clear: AttachmentsClear, current_user: CurrentUser,
) -> AttachmentsCleared:
    """Delete the files on tickets closed before ``closed_before``, or,
    unless ``dry_run`` is false, only say what would go (CHT-2409). For a
    team admin, and a person: the files are other people's work, so an
    agent may not decide it, nor a script or an agent signed in as a
    person (``X-Chaotic-Interactive``, which only the deleting call
    needs). A file that something else still links to is kept. Nothing
    ever does this by itself."""
    project = await visible_project(current_user, project_id)
    await authorize("attachment.delete", project)
    if current_user.is_agent:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only a person can clear a project's old attachments, not an agent",
        )
    if not await TeamService().is_team_admin(project.team_id, current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Only a team admin can clear a project's old attachments",
        )
    if not clear.dry_run and not is_human_request():
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only a person at a terminal can clear a project's old attachments: "
                   "run `chaotic project clear-attachments` there yourself",
        )
    service = AttachmentService()
    result = await service.clear_closed(project, clear.closed_before, dry_run=clear.dry_run)
    return AttachmentsCleared(
        dry_run=clear.dry_run, count=result.count, bytes=result.bytes, issue_count=result.issue_count,
        kept_count=result.kept_count, used_bytes=await service.project_usage(project.id),
        limit_bytes=get_settings().attachment_project_quota_bytes,
    )


def _content_disposition(disposition: str, filename: str) -> str:
    """``filename`` for the header (RFC 6266 and RFC 5987): an ASCII
    fallback with nothing that could end the quoted string, and the
    exact name percent-encoded as UTF-8."""
    fallback = "".join(ch if 0x20 <= ord(ch) < 0x7F and ch not in '"\\' else "_" for ch in filename)
    return f"{disposition}; filename=\"{fallback}\"; filename*=UTF-8''{quote(filename, safe='')}"


def _matches(if_none_match: str | None, etag: str) -> bool:
    """Whether an If-None-Match header names ``etag`` (weakly, RFC 9110)."""
    if not if_none_match:
        return False
    tags = [tag.strip().removeprefix("W/") for tag in if_none_match.split(",")]
    return "*" in tags or etag in tags


class _OpenFileResponse(FileResponse):
    """A file that may lose its name before it is sent. FileResponse opens
    by name, so it gets the one that the open file has in this process. It
    has opened that when it sends the first bytes, and one is enough then."""

    def __init__(self, file: BinaryIO, **kwargs):
        super().__init__(f"/dev/fd/{file.fileno()}", **kwargs)
        self._file = file

    async def __call__(self, scope, receive, send) -> None:
        async def then_close(message) -> None:
            if message["type"] == "http.response.body":
                self._file.close()
            await send(message)

        with self._file:
            await super().__call__(scope, receive, then_close)


@router.get("/{attachment_id}/content", response_class=FileResponse)
@reads
async def download_attachment(
    attachment_id: str, current_user: CurrentUser,
    if_none_match: Annotated[str | None, Header()] = None,
) -> Response:
    """An attachment's bytes. Raster images are served ``inline``, so a
    page that fetched them can show them; anything else as an
    ``attachment`` to save. 410 ``attachment_blob_missing`` when the row
    is there but its file is not (a database restored without its
    attachments); 503 ``attachment_storage_unavailable`` when the server
    keeps its files in a bucket and cannot reach it (CHT-2712)."""
    attachment, _issue, _project = await visible_attachment(current_user, attachment_id)
    etag = f'"{attachment.sha256}"'
    service = AttachmentService()
    inline = attachment.content_type in RASTER_IMAGE_TYPES
    media_type = f"{TEXT_TYPE}; charset=utf-8" if attachment.content_type == TEXT_TYPE else attachment.content_type
    headers = {
        **_DOWNLOAD_HEADERS,
        "ETag": etag,
        "Content-Disposition": _content_disposition("inline" if inline else "attachment", attachment.filename),
    }
    # Still this file, and still the caller's to see: keep the copy.
    unchanged = _matches(if_none_match, etag)
    if unchanged and service.bucket is not None:  # not fetched for nobody
        return Response(status_code=status.HTTP_304_NOT_MODIFIED, headers=headers)
    try:
        if service.bucket is None:  # nothing deletes a file that is in use
            path = file = await service.file_of(attachment)
        else:
            file = await service.open_file(attachment)
    except StorageUnavailable as exc:
        raise _storage_unavailable(exc) from exc
    if file is None:
        raise HTTPException(
            status_code=status.HTTP_410_GONE,
            detail={
                "error_code": "attachment_blob_missing",
                "message": "This attachment's file is no longer stored on the server.",
            },
        )
    if unchanged:  # there is no bucket, so nothing is open
        return Response(status_code=status.HTTP_304_NOT_MODIFIED, headers=headers)
    if service.bucket is None:
        return FileResponse(path, media_type=media_type, headers=headers)
    return _OpenFileResponse(file, media_type=media_type, headers=headers)


@router.delete("/{attachment_id}", status_code=status.HTTP_204_NO_CONTENT)
@writes("attachment.delete")
async def delete_attachment(attachment_id: str, current_user: CurrentUser) -> None:
    """Delete an attachment: its uploader or a team admin may. Comments
    that link to it then show a broken image."""
    attachment, _issue, project = await visible_attachment(current_user, attachment_id)
    await authorize("attachment.delete", attachment, project_id=project.id)
    if attachment.uploader_id != current_user.id and not await TeamService().is_team_admin(
        project.team_id, current_user.id,
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the uploader or a team admin can delete an attachment",
        )
    await AttachmentService().delete(attachment)
