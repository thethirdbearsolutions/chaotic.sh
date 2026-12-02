"""Bundle export endpoints (CHT-2113).

``GET /api/teams/{team_id}/export`` and ``GET /api/projects/{project_id}/export``
answer a gzip-compressed tar archive of a bundle (docs/bundle-format.md).

Who may export: an owner or admin of the team. A project-scoped agent
may not, even an admin, since a bundle holds data beyond its project
(the team's people). The row is loaded with its ``visible_*`` loader
first, so a team or project the caller cannot see answers exactly like
a missing one; a member who is not an admin gets 403.

The archive is written to a temporary directory and streamed from
there, then removed once the response has been sent.
"""
from __future__ import annotations

import logging
import shutil
import tempfile
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, HTTPException, status
from fastapi.responses import FileResponse
from starlette.background import BackgroundTask

import chaotic_bundle as cb
from app.api.deps import CurrentUser, is_project_scoped_agent
from app.api.visibility import visible_project, visible_team
from app.auth.access import reads
from app.services.bundle_export_service import BundleExporter
from app.services.team_service import TeamService

logger = logging.getLogger(__name__)

router = APIRouter()

ARCHIVE_MEDIA_TYPE = "application/gzip"
EXPORT_ADMIN_ONLY = {
    "error_code": "export_admin_only",
    "message": "Only an owner or admin of the team can export it.",
}


async def _require_export(user, team_id: str) -> None:
    if is_project_scoped_agent(user) or not await TeamService().is_team_admin(team_id, user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=dict(EXPORT_ADMIN_ONLY))


async def _archive(*, team_id: str, project_id: str | None, name: str) -> FileResponse:
    workdir = Path(tempfile.mkdtemp(prefix="chaotic-export-"))
    try:
        await BundleExporter(team_id=team_id, project_id=project_id).export(workdir / "bundle")
        archive = workdir / "bundle.tar.gz"
        cb.pack(workdir / "bundle", archive)
        shutil.rmtree(workdir / "bundle")
    except BaseException:
        shutil.rmtree(workdir, ignore_errors=True)
        raise
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")
    return FileResponse(
        archive,
        media_type=ARCHIVE_MEDIA_TYPE,
        filename=f"{name}-{stamp}.chaotic.tar.gz",
        headers={"Cache-Control": "no-store"},
        background=BackgroundTask(shutil.rmtree, workdir, ignore_errors=True),
    )


@router.get("/teams/{team_id}/export", response_class=FileResponse)
@reads
async def export_team(team_id: str, current_user: CurrentUser) -> FileResponse:
    """The whole team as a bundle archive: every project, its people,
    labels, templates and documents. Owners and admins only."""
    team = await visible_team(current_user, team_id)
    await _require_export(current_user, team.id)
    return await _archive(team_id=team.id, project_id=None, name=team.key)


@router.get("/projects/{project_id}/export", response_class=FileResponse)
@reads
async def export_project(project_id: str, current_user: CurrentUser) -> FileResponse:
    """One project as a bundle archive, with the people, labels and
    documents it needs. Owners and admins of its team only."""
    project = await visible_project(current_user, project_id)
    await _require_export(current_user, project.team_id)
    return await _archive(team_id=project.team_id, project_id=project.id, name=project.key)
