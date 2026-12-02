"""Bundle export endpoints (CHT-2113).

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

import logging
import shutil
import tempfile
from datetime import datetime, timezone
from pathlib import Path

import anyio
from fastapi import APIRouter, HTTPException, status
from fastapi.responses import FileResponse

import chaotic_bundle as cb
from app.api.deps import CurrentUser, NotAppSession
from app.api.visibility import visible_project, visible_team
from app.auth.access import reads
from app.services.bundle_export_service import BundleExporter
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
