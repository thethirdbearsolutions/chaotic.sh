"""Redirects left on the source after a migration (CHT-2115).

Once a project or team has been imported elsewhere (CHT-2114), an admin of
it here marks it as moved (``mark``). While the mark stands, every route
that loads one of its rows (through app.api.visibility) answers 410
``moved_elsewhere`` instead, with where it went: the other instance, the
project's key there, and for an issue its identifier and web URL there.
Reads and writes alike: the data here is a tombstone that points onward,
and a write would be lost. The web app follows the URL; the CLI and MCP
show it.

Nothing is deleted, so ``undo`` lifts the mark and everything answers as
before. Deleting the project or team (allowed while marked) is what makes
it final.

Who sees the redirect: only someone who could see the row. A caller who
could not still gets the row's own 404, so the mark is no oracle.
"""
from __future__ import annotations

import json
from datetime import datetime, timezone
from urllib.parse import urlsplit

from fastapi import HTTPException, status
from oxyde import execute_raw

from app.oxyde_models.migrated_scope import OxydeMigratedScope

MOVED = "moved_elsewhere"


class MarkRefused(ValueError):
    pass


def clean_target_url(url: str) -> str:
    parts = urlsplit((url or "").strip())
    if parts.scheme not in ("http", "https") or not parts.netloc:
        raise MarkRefused("The target must be the other instance's http(s) address, e.g. https://chaotic.example.com")
    if parts.query or parts.fragment:
        raise MarkRefused("The target is the instance's base address: no query or fragment")
    return f"{parts.scheme}://{parts.netloc}{parts.path}".rstrip("/")


async def active_mark(team_id: str, project_id: str | None) -> OxydeMigratedScope | None:
    """The standing mark covering ``project_id`` (its own, or its team's),
    or the team's when ``project_id`` is None."""
    if project_id is not None:
        rows = await execute_raw(
            "SELECT id FROM migrated_scopes WHERE undone_at IS NULL AND "
            "(project_id = ? OR (project_id IS NULL AND team_id = ?)) "
            "ORDER BY project_id IS NULL, created_at DESC LIMIT 1",
            [project_id, team_id])
    else:
        rows = await execute_raw(
            "SELECT id FROM migrated_scopes WHERE undone_at IS NULL AND project_id IS NULL AND team_id = ? "
            "ORDER BY created_at DESC LIMIT 1", [team_id])
    if not rows:
        return None
    return await OxydeMigratedScope.objects.get(id=rows[0]["id"])


def moved(mark: OxydeMigratedScope, *, project=None, issue=None) -> HTTPException:
    """The 410 for a row under ``mark``."""
    key_map = json.loads(mark.key_map or "{}")
    to: dict = {"instance": mark.target_url}
    url = f"{mark.target_url}/"
    what = "This team" if mark.project_id is None else "This project"
    if project is not None:
        to["project_key"] = key_map.get(project.key, project.key)
    if issue is not None and project is not None:
        identifier = f"{to['project_key']}-{issue.number}"
        to["identifier"] = identifier
        url = f"{mark.target_url}/issue/{identifier}"
        what = f"{issue.identifier}"
    to["url"] = url
    return HTTPException(status_code=status.HTTP_410_GONE, detail={
        "error_code": MOVED,
        "message": f"{what} moved to another Chaotic instance: {url}. It is read-only here; "
                   "make changes there.",
        "moved_to": to,
    })


async def refuse_if_moved(project, issue=None) -> None:
    """Raise the 410 when ``project`` (a visible row) is under a mark."""
    if project is None:
        return
    mark = await active_mark(project.team_id, project.id)
    if mark is not None:
        raise moved(mark, project=project, issue=issue)


async def mark(*, team_id: str, project_id: str | None, target_url: str, key_map: dict[str, str],
               by_id: str) -> OxydeMigratedScope:
    target = clean_target_url(target_url)
    for k, v in key_map.items():
        if not (isinstance(k, str) and isinstance(v, str) and v.isalnum() and v.upper() == v and 2 <= len(v) <= 10):
            raise MarkRefused(f"key map entry {k!r} -> {v!r} is not a project key")
    existing = await active_mark(team_id, project_id)
    if existing is not None and existing.project_id == project_id:
        raise MarkRefused("It is already marked as moved; undo the mark first to change it.")
    return await OxydeMigratedScope.objects.create(
        team_id=team_id, project_id=project_id, target_url=target,
        key_map=json.dumps(key_map, sort_keys=True), created_by_id=by_id,
    )


async def undo(*, team_id: str, project_id: str | None, by_id: str) -> bool:
    filters = {"team_id": team_id, "project_id": project_id, "undone_at__isnull": True} if project_id else \
        {"team_id": team_id, "project_id__isnull": True, "undone_at__isnull": True}
    return bool(await OxydeMigratedScope.objects.filter(**filters).update(
        undone_at=datetime.now(timezone.utc), undone_by_id=by_id))
