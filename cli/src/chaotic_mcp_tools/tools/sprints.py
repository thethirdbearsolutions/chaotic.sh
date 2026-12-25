"""Sprint tools."""
from __future__ import annotations

from typing import Annotated

from pydantic import Field

from ..backend import Backend
from ..constants import SPRINT_STATUS_VALUES, TEAM_FIELD_DESC
from ..errors import BackendError, ToolInputError, TransportError, backend_error_payload
from ..shapes import with_budget_state


async def sprint_current(
    backend: Backend,
    project: Annotated[
        str | None,
        Field(description="Project id, key, or name. Defaults to the current project.")
    ] = None,
    team: Annotated[str | None, Field(description=TEAM_FIELD_DESC)] = None,
) -> dict:
    """Show the active sprint: budget, points spent, limbo and arrears state.

    A project has one active sprint, shared by everyone in it: not one per
    agent or lane. It measures change, not time: nothing schedules it, and it
    ends when somebody closes it, which a spent budget forces. How fast to
    work is pace (pace_set), which is separate.

    Call this when a write is refused with `sprint_in_arrears` or
    `sprint_in_limbo` -- it reports what's actually blocking, which
    nothing else on this surface does. Pass the refusal's `project_id`
    as `project` (and its `team_id` as `team`): arrears and limbo belong
    to the refused ticket's project, which need not be the current one.

    Only closed tickets accrue budget: completing an issue charges the
    project's currently-active sprint (estimate points, or 1 point if
    unestimated), whichever sprint the ticket itself belonged to.
    Going over budget blocks moving any ticket to in_progress/done/
    canceled project-wide until the sprint is closed.
    """
    project_id, _ = await backend.resolve_project(project, team)
    return with_budget_state(await backend.get_current_sprint(project_id))


async def sprint_list(
    backend: Backend,
    status: Annotated[
        SPRINT_STATUS_VALUES | None,
        Field(description="Filter by sprint status.")
    ] = None,
    project: Annotated[
        str | None,
        Field(description="Project id, key, or name. Defaults to the current project.")
    ] = None,
    team: Annotated[str | None, Field(description=TEAM_FIELD_DESC)] = None,
) -> dict:
    """List a project's sprints, with each one's budget state. They follow
    one another, one active at a time for the whole project; none is scheduled.

    A planned sprint's `budget_follows_default` says whether its budget
    follows the project's default_sprint_budget (true) or was set by
    hand (false); it is null for active and completed sprints, whose
    budget never follows the default.
    """
    project_id, _ = await backend.resolve_project(project, team)
    sprints = await backend.list_sprints(project_id, status)
    return {"sprints": [with_budget_state(s) for s in (sprints or [])]}


async def sprint_close(
    backend: Backend,
    sprint: Annotated[
        str | None,
        Field(description="Sprint name, id, or 'current'. Defaults to the active sprint.")
    ] = None,
    project: Annotated[
        str | None,
        Field(description="Project id, key, or name. Defaults to the current project.")
    ] = None,
    team: Annotated[str | None, Field(description=TEAM_FIELD_DESC)] = None,
) -> dict:
    """Close a sprint and rotate to the next planned one. It is the whole
    project's sprint, so this changes everyone's budget accounting: look at
    sprint_current first. Its rituals are answered after the close, not before.

    It is the remedy for `sprint_in_arrears`. Pass the refusal's
    `project_id` as `project`, its `team_id` as `team` and its `sprint_id` as
    `sprint`: closing another project's sprint releases nothing, and naming
    the sprint makes a repeated close fail instead of closing the fresh one.

    If the project has per-sprint rituals, the sprint enters LIMBO instead of
    rotating: `entered_limbo` is true, `now_active` null, `limbo_pending`
    lists the rituals and `unattested` the ones to attest next. Check
    `entered_limbo` rather than assume it rotated. With `lookup_error`, the
    close went through and only the report after it failed.
    """
    project_id, _ = await backend.resolve_project(project, team)
    sprint_id = await backend.resolve_sprint(sprint or "current", project_id)
    result = with_budget_state(await backend.close_sprint(sprint_id))
    result["entered_limbo"] = bool(result.get("limbo"))

    # Budget state on the CLOSED sprint is history: it stays in arrears
    # forever, because that is what it spent. What the caller actually
    # asked -- "am I unblocked now?" -- is a property of whatever sprint
    # is active AFTER the rotation, so report that separately rather than
    # leaving `in_arrears: true` on a successful close to be misread as
    # "still blocked" (CHT-1351).
    # Everything below is a lookup AFTER the close committed. A timeout or
    # error here must not come back as an error envelope: the caller would
    # read "the close failed", retry, and get "already in limbo" with no
    # sign that the first call worked (PR #278 review). Degrade the
    # advisory fields to null and say why under `lookup_error`.
    result["now_active"] = None
    result["limbo_pending"] = None
    result["unattested"] = None
    try:
        if not result["entered_limbo"]:
            active = await backend.get_current_sprint(project_id)
            result["now_active"] = with_budget_state(active) if active else None
            result["limbo_pending"] = []
            result["unattested"] = []
        else:
            # Name what limbo is waiting on here, so the caller's next step
            # (attest/complete those rituals) is in the same result instead
            # of behind a second call to ritual_pending (CHT-1381).
            status = await backend.get_limbo_status(project_id) or {}
            rituals = status.get("pending_rituals", []) or []
            result["limbo_pending"] = rituals
            result["unattested"] = [r["name"] for r in rituals if not r.get("attestation")]
    except BackendError as e:
        result["lookup_error"] = backend_error_payload(e)
    except TransportError as e:
        result["lookup_error"] = {"message": str(e), "error_code": e.error_code}
    return result


async def sprint_transactions(
    backend: Backend,
    sprint: Annotated[
        str | None,
        Field(description="Sprint name, id, or 'current'. Defaults to the active sprint.")
    ] = None,
    project: Annotated[
        str | None,
        Field(description="Project id, key, or name. Defaults to the current project.")
    ] = None,
    team: Annotated[str | None, Field(description=TEAM_FIELD_DESC)] = None,
) -> dict:
    """Show a sprint's budget transactions -- the audit trail behind points_spent.

    One row per ticket completion charged to this sprint. Use it to
    reconcile a points_spent number that looks wrong before assuming a
    bug: closing older work after a rotation charges the *new* active
    sprint by design.
    """
    project_id, _ = await backend.resolve_project(project, team)
    sprint_id = await backend.resolve_sprint(sprint or "current", project_id)
    return {"transactions": list(await backend.list_transactions(sprint_id) or [])}


async def _set_sprint_on_issues(backend: Backend, identifiers: list[str], sprint_id: str | None) -> dict:
    """Apply a sprint change per-issue, reporting partial success.

    Mirrors the CLI's own loop: the backend's batch-update endpoint
    deliberately excludes sprint_id (sprint moves need per-issue
    validation), so one bad identifier in a list shouldn't silently
    discard the rest -- collect failures and report both sides.
    """
    updated, failed = [], []
    for identifier in identifiers:
        try:
            iss = await backend.get_issue(identifier)
            await backend.update_issue(iss["id"], sprint_id=sprint_id)
            updated.append(identifier)
        except BackendError as e:
            failed.append({"identifier": identifier, "error": backend_error_payload(e)})
    # Name the target sprint, not just its UUID (CHT-1371); None on remove.
    sprint = None
    if sprint_id:
        # The writes above already happened; a failed name lookup must not
        # turn a successful batch into {"error": ...} (PR #268 review).
        try:
            s = await backend.get_sprint(sprint_id)
            sprint = {"id": s["id"], "name": s.get("name")}
        except BackendError:
            sprint = {"id": sprint_id, "name": None}
    return {"updated": updated, "failed": failed, "sprint_id": sprint_id, "sprint": sprint}


async def sprint_add(
    backend: Backend,
    identifiers: Annotated[
        list[str],
        Field(description="Issue identifiers to add, e.g. ['CHT-12', 'CHT-13'].")
    ],
    sprint: Annotated[
        str | None,
        Field(description="Sprint name, id, or 'current'. Defaults to the active sprint.")
    ] = None,
    project: Annotated[
        str | None,
        Field(description="Project id, key, or name. Defaults to the current project.")
    ] = None,
    team: Annotated[str | None, Field(description=TEAM_FIELD_DESC)] = None,
) -> dict:
    """Add issues to a sprint. This charges no budget: closing a ticket does,
    to whichever sprint is active then.
    """
    if not identifiers:
        raise ToolInputError("Pass at least one issue identifier.")

    project_id, _ = await backend.resolve_project(project, team)
    sprint_id = await backend.resolve_sprint(sprint or "current", project_id)
    return await _set_sprint_on_issues(backend, identifiers, sprint_id)


async def sprint_remove(
    backend: Backend,
    identifiers: Annotated[
        list[str],
        Field(description="Issue identifiers to remove from their sprint.")
    ],
) -> dict:
    """Remove issues from whatever sprint they're in (leaves them unscheduled)."""
    if not identifiers:
        raise ToolInputError("Pass at least one issue identifier.")
    return await _set_sprint_on_issues(backend, identifiers, None)
