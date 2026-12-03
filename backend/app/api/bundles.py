"""Bundle export and import endpoints (CHT-2113, CHT-2114).

``GET /api/teams/{team_id}/export`` and ``GET /api/projects/{project_id}/export``
answer a gzip-compressed tar archive of a bundle (docs/bundle-format.md).

Who may export: a human owner or admin of the team, never an agent
(not even an admin one) and never a built-in app's session: a bundle is
the whole team's data, its people's emails included, so it is not
something a delegated credential gets by holding a read scope (PR #572
review, M4). The row is loaded with its ``visible_*`` loader first, so a
team or project the caller cannot see answers exactly like a missing
one; anyone else who can see it gets 403.

The bundle is built in a temporary directory (the file work off the
event loop), validated with the same checks the import makes, packed,
and streamed from there, then removed once the response has been sent.
At most ``MAX_CONCURRENT_EXPORTS`` run at once per process; past that,
429 ``export_busy``. Building the whole archive before the first byte
is sent means a very large export can outlast a proxy's timeout; a
background export job is CHT-2164's.
"""
from __future__ import annotations

import json
import logging
import shutil
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Annotated

import anyio
from fastapi import APIRouter, HTTPException, Query, Request, status
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

import chaotic_bundle as cb
from app.api.deps import CurrentUser, NotAppSession
from app.api.visibility import visible_project, visible_team
from app.auth.access import reads, writes
from app.schemas.bundle import ImportPlanResponse, ImportResultResponse
from app.services.bundle_export_service import BundleExporter
from app.services import migration_redirect_service as redirects
from app.services.bundle_import_service import BundleImporter, ImportRefused
from app.services.team_service import TeamService

logger = logging.getLogger(__name__)

router = APIRouter()

ARCHIVE_MEDIA_TYPE = "application/gzip"
EXPORT_ADMIN_ONLY = {
    "error_code": "export_admin_only",
    "message": "Only a human owner or admin of the team can export it.",
}
EXPORT_BUSY = {
    "error_code": "export_busy",
    "message": "Other exports are running on this server; try again in a minute.",
}
MAX_CONCURRENT_EXPORTS = 2
_running = 0


async def _require_export(user, team_id: str) -> None:
    if user.is_agent or not await TeamService().is_team_admin(team_id, user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=dict(EXPORT_ADMIN_ONLY))


def _check(directory: Path) -> list[str]:
    with cb.Bundle.open(directory) as bundle:
        return [str(p) for p in cb.validate(bundle)]


async def _archive(*, team_id: str, project_id: str | None, name: str) -> FileResponse:
    global _running
    if _running >= MAX_CONCURRENT_EXPORTS:
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=dict(EXPORT_BUSY),
                            headers={"Retry-After": "60"})
    # The slot is held from here until the response has been sent (or
    # this fails), whatever fails: it is released in exactly one place,
    # _release (re-review N1).
    _running += 1
    released = False

    def _release() -> None:
        global _running
        nonlocal released
        if not released:
            released = True
            _running -= 1

    workdir: Path | None = None
    try:
        workdir = Path(tempfile.mkdtemp(prefix="chaotic-export-"))
        await BundleExporter(team_id=team_id, project_id=project_id).export(workdir / "bundle")
        problems = await anyio.to_thread.run_sync(_check, workdir / "bundle")
        if problems:
            # A bug of ours, never the caller's: say so and keep the details
            # in the log, not the response.
            logger.error("export of team %s project %s does not validate: %s", team_id, project_id, problems[:20])
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail={
                "error_code": "export_invalid",
                "message": "The export did not pass its own checks; nothing was sent. This is a bug.",
            })
        archive = workdir / "bundle.tar.gz"
        await anyio.to_thread.run_sync(cb.pack, workdir / "bundle", archive)
        await anyio.to_thread.run_sync(shutil.rmtree, workdir / "bundle")
    except BaseException:
        if workdir is not None:
            shutil.rmtree(workdir, ignore_errors=True)
        _release()
        raise
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")

    def cleanup() -> None:
        try:
            shutil.rmtree(workdir, ignore_errors=True)
        finally:
            _release()

    return _ExportFile(
        archive,
        media_type=ARCHIVE_MEDIA_TYPE,
        filename=f"{name}-{stamp}.chaotic.tar.gz",
        headers={"Cache-Control": "no-store"},
        cleanup=cleanup,
    )


class _ExportFile(FileResponse):
    """The archive, sent whole, then its directory removed and the export
    slot released, however the send ends: finished, failed, cancelled, or
    refused by the file response itself. A ``Range`` header is ignored:
    FileResponse answers a bad one (416, 400) without running a background
    task, which once leaked both (PR #572 review F1), and an export is
    never resumed by range anyway."""

    def __init__(self, path: Path, *, cleanup, **kwargs):
        super().__init__(path, **kwargs)
        self._cleanup = cleanup

    async def __call__(self, scope, receive, send) -> None:
        scope = {**scope, "headers": [(k, v) for k, v in scope.get("headers", []) if k.lower() != b"range"]}
        try:
            await super().__call__(scope, receive, send)
        finally:
            # Shielded: a cancellation that ended the send must not also
            # cancel the cleanup (re-review V2).
            with anyio.CancelScope(shield=True):
                await anyio.to_thread.run_sync(self._cleanup)


@router.get("/teams/{team_id}/export", response_class=FileResponse)
@reads
async def export_team(team_id: str, current_user: CurrentUser, _app: NotAppSession) -> FileResponse:
    """The whole team as a bundle archive: every project, its people,
    labels, templates and documents. Owners and admins only."""
    # A team marked as moved can still be exported (CHT-2115).
    team = await visible_team(current_user, team_id)
    await _require_export(current_user, team.id)
    return await _archive(team_id=team.id, project_id=None, name=team.key)


@router.get("/projects/{project_id}/export", response_class=FileResponse)
@reads
async def export_project(project_id: str, current_user: CurrentUser, _app: NotAppSession) -> FileResponse:
    """One project as a bundle archive, with the people, labels and
    documents it needs. Owners and admins of its team only."""
    project = await visible_project(current_user, project_id)
    await _require_export(current_user, project.team_id)
    return await _archive(team_id=project.team_id, project_id=project.id, name=project.key)


# --------------------------------------------------------------------------
# Import (CHT-2114)

# The largest bundle archive an import takes, compressed.
IMPORT_MAX_BYTES = 4 * 1024 ** 3
_importing = False
# Uploads being received and unpacked at once, and per person: each can
# take an archive's size plus its unpacked size in temporary space, so
# they are bounded too (#573 re-review N2).
MAX_CONCURRENT_UPLOADS = 2
_uploads: dict[str, int] = {}
IMPORT_ADMIN_ONLY = {
    "error_code": "import_admin_only",
    "message": "Only a human owner or admin of the team can import into it.",
}
IMPORT_HUMANS_ONLY = {
    "error_code": "import_humans_only",
    "message": "Only a person can import a bundle; agents cannot.",
}
IMPORT_BUSY = {
    "error_code": "import_busy",
    "message": "Another import is running on this server; try again in a minute.",
}


async def _receive(request: Request, dest: Path) -> int:
    declared = request.headers.get("content-length")
    if declared is not None and declared.isascii() and declared.isdigit() and int(declared) > IMPORT_MAX_BYTES:
        raise HTTPException(status_code=status.HTTP_413_CONTENT_TOO_LARGE, detail={
            "error_code": "import_too_large", "message": f"A bundle archive may be at most {IMPORT_MAX_BYTES} bytes."})
    size = 0
    with open(dest, "wb") as f:
        async for chunk in request.stream():
            size += len(chunk)
            if size > IMPORT_MAX_BYTES:
                raise HTTPException(status_code=status.HTTP_413_CONTENT_TOO_LARGE, detail={
                    "error_code": "import_too_large",
                    "message": f"A bundle archive may be at most {IMPORT_MAX_BYTES} bytes."})
            await anyio.to_thread.run_sync(f.write, chunk)
    if size == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail={
            "error_code": "import_empty", "message": "Send the bundle archive as the request body."})
    return size


@router.post("/imports", response_model=None)
@writes
async def import_bundle(
    request: Request,
    current_user: CurrentUser,
    _app: NotAppSession,
    team_id: Annotated[str | None, Query()] = None,
    dry_run: Annotated[bool, Query()] = True,
    plan_hash: Annotated[str | None, Query(max_length=64)] = None,
) -> ImportPlanResponse | ImportResultResponse:
    """Import a bundle archive (the raw request body, a .tar.gz from
    ``chaotic export`` or a converter): into the team ``team_id``, whose
    human owners and admins may, or as a new team that any person may
    create and then owns.

    ``dry_run`` (the default) answers the plan and changes nothing; a run
    (``dry_run=false``) must send that plan's ``plan_hash`` and does it all
    in one transaction, or 409 ``plan_changed`` when the target has changed
    since. 422 ``invalid_bundle`` lists what is wrong with the bundle;
    409 ``already_imported`` when this bundle already went into this
    team. One import runs at a time per server (429 ``import_busy``)."""
    global _importing
    # Visibility first: a team the caller cannot see answers like a
    # missing one, whoever asks (CLAUDE.md, Access Control).
    team = await visible_team(current_user, team_id) if team_id is not None else None
    if current_user.is_agent:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=dict(IMPORT_HUMANS_ONLY))
    if team is not None:
        if not await TeamService().is_team_admin(team.id, current_user.id):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=dict(IMPORT_ADMIN_ONLY))
    if not dry_run and not plan_hash:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail={
            "error_code": "plan_hash_required",
            "message": "Dry-run first, then send its plan_hash with dry_run=false."})
    # The upload and unpacking happen before the import slot is taken:
    # a slow upload must not hold it (#573 M5). They take an upload slot
    # instead: at most MAX_CONCURRENT_UPLOADS at once, one per person.
    if sum(_uploads.values()) >= MAX_CONCURRENT_UPLOADS or _uploads.get(current_user.id):
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=dict(IMPORT_BUSY),
                            headers={"Retry-After": "60"})
    _uploads[current_user.id] = 1
    workdir = None
    bundle = None
    try:
        workdir = Path(tempfile.mkdtemp(prefix="chaotic-import-"))
        await _receive(request, workdir / "bundle.tar.gz")
        try:
            bundle = await anyio.to_thread.run_sync(cb.Bundle.open, workdir / "bundle.tar.gz")
        except cb.BundleVersionError as e:
            raise HTTPException(status_code=422, detail={"error_code": "bundle_version", "message": str(e)})
        except cb.BundleError as e:
            raise HTTPException(status_code=422, detail={"error_code": "invalid_bundle", "message": str(e),
                                                         "problems": [str(e)]})
        if _importing:
            raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=dict(IMPORT_BUSY),
                                headers={"Retry-After": "60"})
        _importing = True
        try:
            importer = BundleImporter(bundle, importer=current_user, team_id=team_id)
            if dry_run:
                return ImportPlanResponse(**await importer.plan())
            return ImportResultResponse(**await importer.run(plan_hash))
        except ImportRefused as e:
            raise HTTPException(status_code=e.status_code, detail=e.detail())
        finally:
            _importing = False
    finally:
        _uploads.pop(current_user.id, None)
        if bundle is not None:
            await anyio.to_thread.run_sync(bundle.close)
        if workdir is not None:
            await anyio.to_thread.run_sync(lambda: shutil.rmtree(workdir, ignore_errors=True))


# --------------------------------------------------------------------------
# Marking a project or team as moved to another instance (CHT-2115)


class MovedMarkCreate(BaseModel):
    target_url: str = Field(max_length=2048)
    # Source project key -> its key at the target, for keys the import
    # renamed (CHT-2114 prints them); a key not listed kept its name.
    key_map: dict[str, str] = Field(default_factory=dict, max_length=1000)


class MovedMarkResponse(BaseModel):
    team_id: str
    project_id: str | None
    target_url: str
    key_map: dict[str, str]
    moved: bool


MOVE_ADMIN_ONLY = {
    "error_code": "move_admin_only",
    "message": "Only a human owner or admin of the team can mark it as moved.",
}


async def _require_mover(user, team_id: str) -> None:
    if user.is_agent or not await TeamService().is_team_admin(team_id, user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=dict(MOVE_ADMIN_ONLY))


async def _mark(user, team_id: str, project_id: str | None, body: MovedMarkCreate) -> MovedMarkResponse:
    try:
        row = await redirects.mark(team_id=team_id, project_id=project_id, target_url=body.target_url,
                                   key_map=body.key_map, by_id=user.id)
    except redirects.MarkRefused as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST,
                            detail={"error_code": "move_refused", "message": str(e)})
    return _mark_response(row)


@router.post("/projects/{project_id}/moved", status_code=status.HTTP_201_CREATED)
@writes
async def mark_project_moved(project_id: str, body: MovedMarkCreate, current_user: CurrentUser,
                             _app: NotAppSession) -> MovedMarkResponse:
    """Mark a project as moved to another instance, after importing it
    there: its rows answer 410 ``moved_elsewhere`` with where they went,
    reads and writes alike, until the mark is lifted (DELETE). Human owners
    and admins of its team."""
    project = await visible_project(current_user, project_id)
    await _require_mover(current_user, project.team_id)
    return await _mark(current_user, project.team_id, project.id, body)


@router.delete("/projects/{project_id}/moved")
@writes
async def unmark_project_moved(project_id: str, current_user: CurrentUser,
                               _app: NotAppSession) -> MovedMarkResponse:
    """Lift a project's moved mark: it answers as before."""
    project = await visible_project(current_user, project_id)
    await _require_mover(current_user, project.team_id)
    if not await redirects.undo(team_id=project.team_id, project_id=project.id, by_id=current_user.id):
        if await redirects.active_mark(project.team_id, None) is not None:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail={
                "error_code": "team_moved",
                "message": "Its team is marked as moved, not the project alone; lift the team's mark instead."})
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={
            "error_code": "not_moved", "message": "This project is not marked as moved."})
    return MovedMarkResponse(team_id=project.team_id, project_id=project.id, target_url="", key_map={},
                             moved=False)


@router.post("/teams/{team_id}/moved", status_code=status.HTTP_201_CREATED)
@writes
async def mark_team_moved(team_id: str, body: MovedMarkCreate, current_user: CurrentUser,
                          _app: NotAppSession) -> MovedMarkResponse:
    """Mark a whole team as moved to another instance (every project of
    it, its documents and the team itself)."""
    team = await visible_team(current_user, team_id)
    await _require_mover(current_user, team.id)
    return await _mark(current_user, team.id, None, body)


@router.delete("/teams/{team_id}/moved")
@writes
async def unmark_team_moved(team_id: str, current_user: CurrentUser, _app: NotAppSession) -> MovedMarkResponse:
    """Lift a team's moved mark."""
    team = await visible_team(current_user, team_id)
    await _require_mover(current_user, team.id)
    if not await redirects.undo(team_id=team.id, project_id=None, by_id=current_user.id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={
            "error_code": "not_moved", "message": "This team is not marked as moved."})
    return MovedMarkResponse(team_id=team.id, project_id=None, target_url="", key_map={}, moved=False)


def _mark_response(row) -> MovedMarkResponse:
    return MovedMarkResponse(team_id=row.team_id, project_id=row.project_id, target_url=row.target_url,
                             key_map=json.loads(row.key_map or "{}"), moved=True)


def _not_moved(what: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={
        "error_code": "not_moved", "message": f"This {what} is not marked as moved."})


@router.get("/projects/{project_id}/moved")
@reads
async def get_project_moved(project_id: str, current_user: CurrentUser) -> MovedMarkResponse:
    """The moved mark in force over a project (its own or its team's), or
    404 ``not_moved``."""
    project = await visible_project(current_user, project_id)
    row = await redirects.active_mark(project.team_id, project.id)
    if row is None:
        raise _not_moved("project")
    return _mark_response(row)


@router.get("/teams/{team_id}/moved")
@reads
async def get_team_moved(team_id: str, current_user: CurrentUser) -> MovedMarkResponse:
    """A team's own moved mark, or 404 ``not_moved``."""
    team = await visible_team(current_user, team_id)
    row = await redirects.active_mark(team.id, None)
    if row is None:
        raise _not_moved("team")
    return _mark_response(row)
