"""Sprint service for sprint management.

Uses Oxyde ORM (Phase 1 migration from SQLAlchemy).
"""
from datetime import datetime, timezone

from oxyde import IntegrityError, execute_raw
from app.auth.authorize import authorize_consequence
from app.db.transactions import atomic
from app.db.write_guard import system_work
from app.oxyde_models.sprint import OxydeSprint
from app.oxyde_models.project import OxydeProject
from app.enums import SprintStatus
from app.schemas.sprint import SprintUpdate
from app.services import sprint_rotation, waits

# Type alias for API compatibility
Sprint = OxydeSprint


class SprintNotPlannedError(ValueError):
    """budget_follows_default was asked of a sprint that is not PLANNED."""


_ALREADY_ACTIVE = "This project already has an active sprint; close it to start the next one"


def _status_by_close(sprint) -> str:
    """The 409 for a status change PATCH does not make (CHT-2177), with
    advice that works for this sprint (PR #709 review M2)."""
    if sprint.status == SprintStatus.ACTIVE:
        how = (
            f"run `chaotic sprint close` (POST /api/sprints/{sprint.id}/close), which rotates to "
            "the next sprint, or, if the sprint is waiting on rituals, complete them "
            "(`chaotic ritual pending`)"
        )
    elif sprint.status == SprintStatus.COMPLETED:
        how = "a completed sprint stays completed"
    else:
        how = "a planned sprint becomes active when the active sprint is closed (`chaotic sprint close`)"
    return (
        f"A sprint's status changes only by closing the active sprint: {how}. "
        "PATCH can only start a planned sprint while none is active"
    )


class SprintStatusChangeError(ValueError):
    """A PATCH asked for a status change other than starting a planned
    sprint (CHT-2177). Completing or reopening a sprint by hand skipped
    everything close does: rotation, limbo and its rituals, moving the
    open issues on."""


class SprintAlreadyActiveError(ValueError):
    """A sprint was set ACTIVE by hand while its project already has an
    active one: a project has exactly one (CHT-1242)."""


class SprintService:
    """Service for sprint operations."""

    def __init__(self, db=None):
        # db parameter kept for API compatibility during migration.
        pass

    async def adopt_default_budget(self, project_id: str) -> None:
        """Give the project's PLANNED sprints its current default budget.

        Called when ``default_sprint_budget`` changes (CHT-1495), so a
        planned sprint shows the budget it will open with. Sprints whose
        budget was set by hand (``budget_explicit``) keep it, and ACTIVE
        and COMPLETED sprints are never touched. Activation re-reads the
        default as well, so a path that changes the default without
        calling this still opens the sprint at the right budget.

        Each sprint whose budget changes gets a new ``updated_at`` and a
        sprint "updated" broadcast, so an open page shows the new budget
        without a reload (CHT-1701). The broadcast waits for the commit
        when this runs inside a transaction.
        """
        project = await OxydeProject.objects.get_or_none(id=project_id)
        if project is None:
            return
        default_budget = project.default_sprint_budget
        planned = await OxydeSprint.objects.filter(
            project_id=project_id,
            status=SprintStatus.PLANNED,
            budget_explicit=False,
        ).all()
        for sprint in planned:
            if sprint.budget == default_budget:
                continue
            await authorize_consequence("sprint.modify", sprint)
            # Conditional on the row, not on this copy: a PATCH that set
            # the budget by hand or activated the sprint since it was
            # read keeps what it wrote.
            await OxydeSprint.objects.filter(
                id=sprint.id,
                status=SprintStatus.PLANNED,
                budget_explicit=False,
            ).update(budget=default_budget, updated_at=datetime.now(timezone.utc))
            await sprint.refresh()
            if sprint.budget != default_budget:
                continue
            await self._broadcast_updated(project.team_id, sprint)

    @staticmethod
    async def _broadcast_updated(team_id: str, sprint: OxydeSprint) -> None:
        """Send the sprint "updated" event the PATCH route sends."""
        from app.schemas.sprint import SprintResponse
        from app.websocket import broadcast_sprint_event

        response = SprintResponse.model_validate(sprint, from_attributes=True)
        await broadcast_sprint_event(team_id, "updated", response.model_dump(mode="json"), project_id=sprint.project_id)

    async def ensure_sprints_exist(self, project_id: str) -> tuple[OxydeSprint, OxydeSprint]:
        """Ensure Current and Next sprints exist for a project. Returns (current, next)."""
        current, next_sprint, _ = await self.ensure_sprints_exist_reporting(project_id)
        return current, next_sprint

    @system_work("a project always has a sprint")
    async def ensure_sprints_exist_reporting(
        self, project_id: str,
    ) -> tuple[OxydeSprint, OxydeSprint, bool]:
        """ensure_sprints_exist, also saying whether this call created the
        active sprint, so only the caller that did announces it (CHT-1242).

        Two first calls can both find no active sprint. The partial unique
        index sprints_one_active_per_project_uq lets one insert win; the
        other's insert fails, and it returns the winner's sprint instead.
        """
        current = await sprint_rotation.active_sprint(project_id)
        next_sprint = await sprint_rotation.planned_sprint(project_id)
        created_current = False

        # Get project's default budget for new sprints
        default_budget = await sprint_rotation.default_budget_of(project_id)

        if not current:
            # Create the first "Current" sprint
            sprint_num = await sprint_rotation.next_sprint_number(project_id)
            try:
                current = await OxydeSprint.objects.create(
                    project_id=project_id,
                    name=f"Sprint {sprint_num}",
                    status=SprintStatus.ACTIVE,
                    budget=default_budget,
                    activated_at=datetime.now(timezone.utc),
                )
            except IntegrityError:
                current = await sprint_rotation.active_sprint(project_id)
                if current is None:  # pragma: no cover -- a different constraint failed
                    raise
                # The winner may have made the planned sprint too.
                next_sprint = next_sprint or await sprint_rotation.planned_sprint(project_id)
            else:
                created_current = True
                await current.refresh()

        if not next_sprint:
            # Create the "Next" sprint, or take a racing caller's (CHT-2176).
            next_sprint = await sprint_rotation.create_planned_sprint(project_id, default_budget)

        return current, next_sprint, created_current

    async def _another_active_sprint(self, sprint: OxydeSprint) -> OxydeSprint | None:
        """The project's active sprint other than `sprint`, if any: the
        friendly pre-check before an activation; the unique index is what
        holds under a race (CHT-1242)."""
        return await OxydeSprint.objects.filter(
            project_id=sprint.project_id, status=SprintStatus.ACTIVE,
        ).exclude(id=sprint.id).first()

    async def get_current_sprint(self, project_id: str) -> OxydeSprint | None:
        """Get the current (active) sprint for a project."""
        return await sprint_rotation.active_sprint(project_id)

    async def get_next_sprint(self, project_id: str) -> OxydeSprint | None:
        """Get the next (planned) sprint for a project."""
        return await sprint_rotation.planned_sprint(project_id)

    async def close_sprint(self, sprint: OxydeSprint) -> OxydeSprint:
        """Close the active sprint: see sprint_rotation.request_close."""
        return await sprint_rotation.request_close(sprint)

    async def complete_limbo(self, sprint: OxydeSprint) -> OxydeSprint:
        """Rotate a sprint out of limbo: see sprint_rotation.finish_limbo."""
        return await sprint_rotation.finish_limbo(sprint)

    async def get_by_id(self, sprint_id: str) -> OxydeSprint | None:
        """Get sprint by ID."""
        return await OxydeSprint.objects.get_or_none(id=sprint_id)

    async def update(self, sprint: OxydeSprint, sprint_in: SprintUpdate) -> OxydeSprint:
        """Update a sprint.

        The one status change PATCH makes is starting a planned sprint
        (CHT-2177); completing or reopening one goes through close. Starting
        stamps activated_at, as a rotation does
        (CHT-1366).
        """
        update_data = sprint_in.model_dump(exclude_unset=True)
        # The one status change PATCH makes is starting a planned sprint;
        # the rest go through close (CHT-2177). Checked before anything is
        # written, so a refused PATCH changes nothing.
        asked = update_data.get("status")
        if asked is not None and asked != sprint.status and not (
            sprint.status == SprintStatus.PLANNED and asked == SprintStatus.ACTIVE
        ):
            raise SprintStatusChangeError(_status_by_close(sprint))
        # The friendly "already active" refusal comes before any write too
        # (the budget_follows_default UPDATE below); the unique index still
        # holds under a race.
        if (asked == SprintStatus.ACTIVE and sprint.status != SprintStatus.ACTIVE
                and await self._another_active_sprint(sprint) is not None):
            raise SprintAlreadyActiveError(_ALREADY_ACTIVE)
        # One transaction: a refused or failed step leaves nothing of the
        # PATCH written (PR #709 re-review M2).
        async with atomic():
            # A budget given here, a number or null for "unlimited", is a
            # deliberate choice: it stops following the project default
            # (CHT-1495).
            if "budget" in update_data:
                update_data["budget_explicit"] = True
            # The way back (CHT-1701): the sprint follows the default again
            # and takes it now, as adopt_default_budget would have given it.
            # The schema refuses this together with `budget`. The write is
            # conditional on the row still being PLANNED, not on this copy of
            # it: a sprint activated since it was read keeps its budget, as
            # the activation write in sprint_rotation._activate does (PR #391
            # review L3).
            if update_data.pop("budget_follows_default", None):
                default_budget = await sprint_rotation.default_budget_of(sprint.project_id)
                matched = await execute_raw(
                    "UPDATE sprints SET budget = ?, budget_explicit = 0, updated_at = ? "
                    "WHERE id = ? AND status = ? RETURNING id",
                    [default_budget, datetime.now(timezone.utc), sprint.id, SprintStatus.PLANNED.name],
                )
                if not matched:
                    raise SprintNotPlannedError(
                        "Only a planned sprint can follow the project default budget; "
                        "set this sprint's budget instead"
                    )
                await sprint.refresh()
            # A status equal to the one read is "leave it", not a write: the
            # row may have rotated since it was read, and writing the old
            # value back would undo that (PR #709 review I1).
            if update_data.get("status") == sprint.status:
                del update_data["status"]
            activating = update_data.pop("status", None) == SprintStatus.ACTIVE
            if activating:
                # Conditional on the row, not this copy: only a sprint still
                # PLANNED starts, and the unique index refuses a second active
                # sprint under a race (CHT-1242).
                now = datetime.now(timezone.utc)
                try:
                    started = await execute_raw(
                        "UPDATE sprints SET status = ?, activated_at = COALESCE(activated_at, ?), updated_at = ? "
                        "WHERE id = ? AND status = ? RETURNING id",
                        [SprintStatus.ACTIVE.name, now, now, sprint.id, SprintStatus.PLANNED.name],
                    )
                except Exception as exc:
                    if "UNIQUE constraint failed: sprints.project_id" in str(exc):
                        raise SprintAlreadyActiveError(_ALREADY_ACTIVE) from None
                    raise
                if not started:
                    await sprint.refresh()
                    # Started by a rotation since it was read: that is what
                    # was asked, so the rest of the PATCH applies (PR #709
                    # re-review M1).
                    if sprint.status != SprintStatus.ACTIVE:
                        raise SprintStatusChangeError(_status_by_close(sprint))
            if update_data:
                # A sprint's updated_at was never bumped on any path; a client
                # that compares it would miss every change (CHT-1701).
                update_data["updated_at"] = datetime.now(timezone.utc)
                for field, value in update_data.items():
                    setattr(sprint, field, value)
                await sprint.save(update_fields=set(update_data.keys()))
            if "name" in update_data:  # what waits on the sprint says it (CHT-2717)
                await waits.sprint_renamed(sprint)
        await sprint.refresh()
        return sprint

    async def delete(self, sprint: OxydeSprint) -> None:
        """Delete a sprint."""
        await sprint.delete()

    async def list_by_project(
        self,
        project_id: str,
        skip: int = 0,
        limit: int = 100,
        status: SprintStatus | list[SprintStatus] | None = None,
    ) -> list[OxydeSprint]:
        """List sprints for a project, of one status or any of several."""
        qs = OxydeSprint.objects.filter(project_id=project_id)
        if status:
            qs = qs.filter(status__in=status if isinstance(status, list) else [status])
        return await qs.order_by("-created_at").offset(skip).limit(limit).all()
