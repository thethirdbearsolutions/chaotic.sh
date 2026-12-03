"""Redirects left on the source after a migration (CHT-2115).

Once a project or team has been imported elsewhere (CHT-2114), an admin of
it here marks it as moved (``mark``). From then on:

* **It is read-only, in the database.** Triggers (migration 0053) refuse
  every insert, update and delete of its rows, whatever code path tries,
  with ``moved_elsewhere``, which the app answers as 410 (app.main) and
  the MCP envelope carries. Reads work as before.
* **An issue points onward.** Loading an issue (by id or identifier)
  answers 410 ``moved_elsewhere`` with ``moved_to``: the other instance,
  the project's key there, the issue's identifier and its web URL there.
  The web app follows it when it opens that issue's page; the CLI and MCP
  show it. Only a caller who could see the issue gets that; anyone else
  gets the issue's own 404, so the mark is no oracle.

``undo`` lifts the mark. Deleting the project or team (allowed while
marked) *finalizes* the mark first, which lifts the freeze for the
deletion and keeps the record, so an old identifier still redirects for
members of the team afterwards.
"""
from __future__ import annotations

import ipaddress
import json
import re
from datetime import datetime, timezone
from urllib.parse import urlsplit, urlunsplit

from fastapi import HTTPException, status
from oxyde import execute_raw

from app.config import get_settings
from app.db.transactions import atomic
from app.oxyde_models.migrated_scope import OxydeMigratedScope
from app.oxyde_models.project import OxydeProject

_KEY = re.compile(r"^[A-Z0-9]{2,10}$")
_IDENTIFIER = re.compile(r"^([A-Z0-9]{2,10})-([0-9]{1,10})$")
_HOST = re.compile(r"^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$")
_PATH_SEGMENT = re.compile(r"^[A-Za-z0-9._~-]+$")
MAX_KEY_MAP = 500
MOVED_MESSAGE = ("This project or team moved to another Chaotic instance; it is read-only here. "
                 "Make changes there.")


def is_moved_error(exc: BaseException | None) -> bool:
    """A write the freeze triggers refused (``RAISE(ABORT, 'moved_elsewhere')``,
    SQLite's trigger constraint, code 1811): the exception itself, or the
    one the ORM's own error (ManagerError, or the driver's RuntimeError)
    directly wraps. Not any error raised later while handling one."""
    from oxyde.exceptions import ManagerError

    def refused(e: BaseException | None) -> bool:
        return e is not None and MOVED in str(e) and "1811" in str(e)

    if refused(exc):
        return True
    if isinstance(exc, ManagerError) or type(exc) is RuntimeError:
        return refused(exc.__cause__) or (not exc.__suppress_context__ and refused(exc.__context__))
    return False


def moved_refusal() -> HTTPException:
    """The 410 for a refused write: no target named, since the write may
    have touched several rows."""
    return HTTPException(status_code=status.HTTP_410_GONE,
                         detail={"error_code": MOVED, "message": MOVED_MESSAGE})

MOVED = "moved_elsewhere"


class MarkRefused(ValueError):
    pass


def clean_target_url(url: str) -> str:
    """The other instance's base address: https, a host, no credentials,
    query or fragment, nothing a browser would read differently
    (backslashes, spaces, control characters), and not this instance.
    The web app sends every member's browser there."""
    raw = (url or "").strip()
    if any(c in raw for c in "\\ \"'<>`%") or any(ord(c) < 32 or ord(c) >= 127 for c in raw):
        raise MarkRefused("The target address has characters an address cannot have "
                          "(write an international domain name in its xn-- form).")
    try:
        parts = urlsplit(raw)
        port = parts.port
    except ValueError:
        raise MarkRefused("The target is not a valid address.") from None
    if parts.scheme != "https" or not parts.hostname:
        raise MarkRefused("The target must be the other instance's https address, e.g. https://chaotic.example.com")
    host = parts.hostname
    try:
        ipaddress.ip_address(host.strip("[]"))
        is_ip = True
    except ValueError:
        is_ip = False
    if is_ip:
        raise MarkRefused("The target must be named by its domain name, not an IP address.")
    if not _HOST.match(host) or "." not in host or (port is not None and not 0 < port < 65536):
        raise MarkRefused("The target's host is not a domain name.")
    segments = [seg for seg in parts.path.split("/") if seg]
    if any(seg in (".", "..") or not _PATH_SEGMENT.match(seg) for seg in segments):
        raise MarkRefused("The target's path may hold only plain segments.")
    if parts.username or parts.password or "@" in parts.netloc:
        raise MarkRefused("The target address may not carry credentials.")
    if parts.query or parts.fragment:
        raise MarkRefused("The target is the instance's base address: no query or fragment.")
    here = urlsplit(get_settings().app_base_url)
    if (parts.hostname or "").lower() == (here.hostname or "").lower() and (parts.port or 443) == (here.port or (443 if here.scheme == "https" else 80)):
        raise MarkRefused("The target is this instance; a move points somewhere else.")
    return urlunsplit((parts.scheme, parts.netloc.lower(), parts.path.rstrip("/"), "", ""))


def frozen_project_sql(expr: str) -> str:
    """SQL true when the project ``expr`` is under a mark in force: the
    same condition the freeze triggers use (migration 0053)."""
    return (
        "EXISTS (SELECT 1 FROM migrated_scopes m WHERE m.undone_at IS NULL AND m.finalized_at IS NULL "
        f"AND (m.project_id = ({expr}) OR (m.project_id IS NULL AND m.team_id = "
        f"(SELECT p.team_id FROM projects p WHERE p.id = ({expr})))))"
    )


async def active_mark(team_id: str, project_id: str | None) -> OxydeMigratedScope | None:
    """The mark in force over ``project_id`` (its own, or its team's), or
    the team's when ``project_id`` is None."""
    if project_id is not None:
        return await OxydeMigratedScope.objects.filter(
            undone_at__isnull=True, finalized_at__isnull=True, project_id=project_id).first() or \
            await OxydeMigratedScope.objects.filter(
                undone_at__isnull=True, finalized_at__isnull=True, project_id__isnull=True, team_id=team_id).first()
    return await OxydeMigratedScope.objects.filter(
        undone_at__isnull=True, finalized_at__isnull=True, project_id__isnull=True, team_id=team_id).first()


async def mark_for_identifier(user_id: str, team_ids: list[str],
                              identifier: str) -> tuple[OxydeMigratedScope, str] | None:
    """``(mark, canonical identifier)`` when ``identifier`` names an issue
    of a project that moved and was deleted here: a finalized mark whose
    project had that key and at least that number (or an issue of it had
    that identifier as an alias), of one of ``team_ids``
    (the user's teams) or one the user was a member of when it was made
    or finalized. None otherwise, including for anything that is not a
    plain KEY-NUMBER identifier."""
    m = _IDENTIFIER.match((identifier or "").upper())
    if not m:
        return None
    key, number = m.group(1), int(m.group(2))
    if number < 1:
        return None
    rows = await OxydeMigratedScope.objects.filter(
        undone_at__isnull=True, finalized_at__isnull=False, last_numbers__isnull=False).all()
    for mark_row in rows:
        if mark_row.team_id not in team_ids and user_id not in json.loads(mark_row.member_ids or "[]"):
            continue
        recorded = json.loads(mark_row.last_numbers)
        canonical = f"{key}-{number}"
        if canonical in recorded.get("aliases", {}):
            return mark_row, recorded["aliases"][canonical]
        if number <= recorded.get("numbers", {}).get(key, 0):
            return mark_row, canonical
    return None


def moved(mark: OxydeMigratedScope, *, project=None, issue=None, identifier: str | None = None) -> HTTPException:
    """The 410 for an issue (or project) under ``mark``; ``identifier``
    alone for one whose rows were deleted since."""
    key_map = json.loads(mark.key_map or "{}")
    to: dict = {"instance": mark.target_url}
    url = f"{mark.target_url}/"
    what = "This team" if mark.project_id is None else "This project"
    if project is not None:
        to["project_key"] = key_map.get(project.key, project.key)
    if issue is not None and project is not None:
        new_identifier = f"{to['project_key']}-{issue.number}"
        to["identifier"] = new_identifier
        url = f"{mark.target_url}/issue/{new_identifier}"
        what = f"{issue.identifier}"
    elif identifier is not None:
        key, _, number = identifier.rpartition("-")
        to["project_key"] = key_map.get(key, key)
        to["identifier"] = f"{to['project_key']}-{number}"
        url = f"{mark.target_url}/issue/{to['identifier']}"
        what = identifier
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
    """Mark a project (or the whole team) as moved, in one transaction
    holding the writer lock, so two marks cannot both land and a write in
    flight lands before the freeze or not at all. Every project's key is
    recorded (renamed ones mapped), so its old identifiers redirect even
    after the project is deleted."""
    target = clean_target_url(target_url)
    if len(key_map) > MAX_KEY_MAP:
        raise MarkRefused("Too many keys in the key map.")
    for k, v in key_map.items():
        if not (isinstance(k, str) and isinstance(v, str) and _KEY.match(k) and _KEY.match(v)):
            raise MarkRefused(f"key map entry {k[:20]!r} -> {v[:20]!r} is not two project keys (A-Z, 0-9)")
    async with atomic():
        await execute_raw("UPDATE migrated_scopes SET id = id WHERE 0", [])
        if await active_mark(team_id, project_id) is not None:
            raise MarkRefused("It is already marked as moved (or its team is); undo that mark first.")
        if project_id is None and await OxydeMigratedScope.objects.filter(
                team_id=team_id, project_id__isnull=False, undone_at__isnull=True,
                finalized_at__isnull=True).count():
            raise MarkRefused("A project of this team is marked as moved; undo that mark first, "
                              "then mark the team with its key map.")
        projects = (await OxydeProject.objects.filter(id=project_id).all() if project_id
                    else await OxydeProject.objects.filter(team_id=team_id).all())
        keys = {p.key: key_map.get(p.key, p.key) for p in projects}
        unknown = sorted(set(key_map) - set(keys))
        if unknown:
            raise MarkRefused(f"The key map names keys that are not moving: {', '.join(unknown)}")
        return await OxydeMigratedScope.objects.create(
            team_id=team_id, project_id=project_id, target_url=target,
            key_map=json.dumps(keys, sort_keys=True), created_by_id=by_id,
            member_ids=json.dumps(await _member_ids(team_id)),
        )


async def _aliases(projects) -> dict[str, str]:
    """Old identifiers of the projects' issues (an issue moved in from
    another project, CHT-2114 imports) -> the issue's identifier here:
    they go with the issues, and should still point onward."""
    from app.oxyde_models.issue import OxydeIssue
    from app.oxyde_models.issue_alias import OxydeIssueAlias

    if not projects:
        return {}
    issues = {i.id: i.identifier for i in await OxydeIssue.objects.filter(
        project_id__in=[p.id for p in projects]).all()}
    if not issues:
        return {}
    return {a.identifier: issues[a.issue_id] for a in await OxydeIssueAlias.objects.filter(
        issue_id__in=list(issues)).all()}


async def _member_ids(team_id: str) -> list[str]:
    from app.oxyde_models.team import OxydeTeamMember

    return sorted({m.user_id for m in await OxydeTeamMember.objects.filter(team_id=team_id).all()})


async def undo(*, team_id: str, project_id: str | None, by_id: str) -> bool:
    """Lift the mark on exactly this project (or this team's own mark)."""
    filters = {"team_id": team_id, "undone_at__isnull": True, "finalized_at__isnull": True}
    filters.update({"project_id": project_id} if project_id else {"project_id__isnull": True})
    return bool(await OxydeMigratedScope.objects.filter(**filters).update(
        undone_at=datetime.now(timezone.utc), undone_by_id=by_id))


async def finalize(*, team_id: str, project_id: str | None) -> None:
    """Before deleting a marked project (or team): its marks (and, for a
    team, its projects' marks) stop freezing, and stay as redirects for
    the numbers each project had reached, for the members of the team
    then and when it was marked.

    A team mark also freezes each of its projects: it stays in force for
    the team's other projects, so a project's own deletion is refused
    while its team is marked (delete the team instead)."""
    now = datetime.now(timezone.utc)
    rows = OxydeMigratedScope.objects.filter(team_id=team_id, undone_at__isnull=True, finalized_at__isnull=True)
    if project_id is not None:
        rows = rows.filter(project_id=project_id)
    members = await _member_ids(team_id)
    for row in await rows.all():
        projects = (await OxydeProject.objects.filter(id=row.project_id).all() if row.project_id
                    else await OxydeProject.objects.filter(team_id=team_id).all())
        row.finalized_at = now
        row.member_ids = json.dumps(sorted(set(json.loads(row.member_ids or "[]")) | set(members)))
        row.last_numbers = json.dumps({"numbers": {p.key: p.issue_count for p in projects},
                                       "aliases": await _aliases(projects)}, sort_keys=True)
        await row.save(update_fields={"finalized_at", "member_ids", "last_numbers"})


async def is_frozen(project_id: str, team_id: str) -> bool:
    return await active_mark(team_id, project_id) is not None
