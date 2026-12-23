"""Sprint service for sprint management.

Uses Oxyde ORM (Phase 1 migration from SQLAlchemy).
"""
import re
from datetime import datetime, timezone

from oxyde import IntegrityError, execute_raw
from app.db.transactions import atomic
from app.oxyde_models.sprint import OxydeSprint
from app.oxyde_models.project import OxydeProject
from app.enums import SprintStatus
from app.enums import IssueStatus
from app.schemas.sprint import SprintUpdate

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


# The name rotation gives a sprint it creates.
_AUTO_NAME = re.compile(r"Sprint ([0-9]+)")


class SprintService:
    """Service for sprint operations."""

    def __init__(self, db=None):
        # db parameter kept for API compatibility during migration.
        pass

    async def _get_next_sprint_number(self, project_id: str) -> int:
        """Get the next sprint number for a project.

        One past the larger of the highest "Sprint N" name and the number
        of sprints the project has (CHT-1700). The count keeps numbers
        going when the newest sprint is renamed ("Sprint 12" became
        "Launch week"), which the highest name alone would hand out
        again. Being past the highest "Sprint N", the new name is never
        one already taken, for one writer at a time: two concurrent
        rotations can still pick the same name. A number can still come
        back when a hand-made
        "Sprint N" ran ahead of the count and the sprint after it is
        renamed. A stored number would rule both out (CHT-2221).
        """
        sprints = await OxydeSprint.objects.filter(project_id=project_id).all()
        max_num = 0
        for sprint in sprints:
            # Only "Sprint <ASCII digits>" counts, spaces around it aside
            # (PR #622 and #624 reviews).
            match = _AUTO_NAME.fullmatch((sprint.name or "").strip())
            if match:
                max_num = max(max_num, int(match.group(1)))
        return max(max_num, len(sprints)) + 1

    async def _get_project_default_budget(self, project_id: str) -> int | None:
        """Get the project's default sprint budget."""
        project = await OxydeProject.objects.get_or_none(id=project_id)
        if project:
            return project.default_sprint_budget
        return None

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

    async def ensure_sprints_exist_reporting(
        self, project_id: str,
    ) -> tuple[OxydeSprint, OxydeSprint, bool]:
        """ensure_sprints_exist, also saying whether this call created the
        active sprint, so only the caller that did announces it (CHT-1242).

        Two first calls can both find no active sprint. The partial unique
        index sprints_one_active_per_project_uq lets one insert win; the
        other's insert fails, and it returns the winner's sprint instead.
        """
        current = await self.get_current_sprint(project_id)
        next_sprint = await self.get_next_sprint(project_id)
        created_current = False

        # Get project's default budget for new sprints
        default_budget = await self._get_project_default_budget(project_id)

        if not current:
            # Create the first "Current" sprint
            sprint_num = await self._get_next_sprint_number(project_id)
            try:
                current = await OxydeSprint.objects.create(
                    project_id=project_id,
                    name=f"Sprint {sprint_num}",
                    status=SprintStatus.ACTIVE,
                    budget=default_budget,
                    activated_at=datetime.now(timezone.utc),
                )
            except IntegrityError:
                current = await self.get_current_sprint(project_id)
                if current is None:  # pragma: no cover -- a different constraint failed
                    raise
                # The winner may have made the planned sprint too.
                next_sprint = next_sprint or await self.get_next_sprint(project_id)
            else:
                created_current = True
                await current.refresh()

        if not next_sprint:
            # Create the "Next" sprint, or take a racing caller's (CHT-2176).
            next_sprint = await self._create_planned_sprint(project_id, default_budget)

        return current, next_sprint, created_current

    async def _another_active_sprint(self, sprint: OxydeSprint) -> OxydeSprint | None:
        """The project's active sprint other than `sprint`, if any: the
        friendly pre-check before an activation; the unique index is what
        holds under a race (CHT-1242)."""
        return await OxydeSprint.objects.filter(
            project_id=sprint.project_id, status=SprintStatus.ACTIVE,
        ).exclude(id=sprint.id).first()

    async def _create_planned_sprint(self, project_id: str, budget: int | None) -> OxydeSprint:
        """Create the project's planned ("next") sprint, or return the one
        a concurrent caller created first (CHT-2176).

        A project has one planned sprint. Callers check for one before
        calling, but racing callers can all find none and each insert
        one (ten concurrent first requests left thirteen). So the insert,
        a check and a possible delete run in one transaction: after its
        insert, a caller asks which planned sprint of the project comes
        first by rowid, which is insertion order (SQLite gives a new row
        a rowid above every row in the table; created_at, set before the
        insert, is not). If that is not its own sprint, it deletes its
        own before committing, so no other request ever sees a sprint
        that loses (PR #708 review C1). The insert takes SQLite's write
        lock, so the check sees every committed planned sprint.

        The winner is then read again as a planned sprint: a close may
        have activated it since. Then the project may have no planned
        sprint, and this tries again, a few times at most.
        """
        for _ in range(3):
            sprint_num = await self._get_next_sprint_number(project_id)
            async with atomic():
                sprint = await OxydeSprint.objects.create(
                    project_id=project_id,
                    name=f"Sprint {sprint_num}",
                    status=SprintStatus.PLANNED,
                    budget=budget,
                )
                first = await execute_raw(
                    "SELECT id FROM sprints WHERE project_id = ? AND status = ? ORDER BY rowid LIMIT 1",
                    [project_id, SprintStatus.PLANNED.name],
                )
                won = not first or first[0]["id"] == sprint.id
                if not won:
                    await OxydeSprint.objects.filter(id=sprint.id, status=SprintStatus.PLANNED).delete()
            if won:
                await sprint.refresh()
                return sprint
            winner = await self.get_next_sprint(project_id)
            if winner is not None:
                return winner
        raise RuntimeError(  # pragma: no cover -- three rotations raced this one call
            f"Could not settle a planned sprint for project {project_id}"
        )

    async def get_current_sprint(self, project_id: str) -> OxydeSprint | None:
        """Get the current (active) sprint for a project."""
        return await OxydeSprint.objects.filter(
            project_id=project_id, status=SprintStatus.ACTIVE.name
        ).first()

    async def get_next_sprint(self, project_id: str) -> OxydeSprint | None:
        """Get the next (planned) sprint for a project."""
        return await OxydeSprint.objects.filter(
            project_id=project_id, status=SprintStatus.PLANNED.name
        ).order_by("created_at").first()

    async def _get_or_create_next_sprint(
        self, project_id: str, carry_budget: int | None = None,
    ) -> OxydeSprint:
        """The planned sprint a rotation activates, created if there is
        none (e.g. it was deleted while the current sprint sat in limbo).

        A created sprint starts at the project default. With a null
        ("unlimited") default it takes `carry_budget`, the closing
        sprint's budget, instead: the CHT-1495 carry-forward rule, so a
        rotation cannot silently switch arrears off (PR #404 review L2).
        Like every carried budget it is not marked as set by hand. Both
        rotation paths activate it in the same transaction, though, and
        activation fixes an active sprint's budget, so a default set later
        reaches only the planned sprint created after it (or this one when
        it was created at limbo entry and is still planned).

        A null default does not tell "unlimited by choice" from "never
        set", so the carry applies to both (CHT-1724). Hence one edge: an
        owner who clears the default to unlimited has the planned sprint
        cleared too (adopt_default_budget) but not the active one; if the
        planned sprint is then deleted before the close, the sprint
        created here carries the active sprint's budget, where the
        planned one would have opened unlimited. That is kept on purpose:
        it needs a deletion, it errs toward arrears staying on (a hard
        stop by design), and the owner can clear it by hand. Clearing the
        new sprint is not enough on its own: activating it has already
        copied the carried budget into the next planned sprint, so the
        owner clears that planned sprint too (PR #407 review L1).
        """
        next_sprint = await self.get_next_sprint(project_id)
        if next_sprint:
            return next_sprint
        default_budget = await self._get_project_default_budget(project_id)
        return await self._create_planned_sprint(
            project_id, default_budget if default_budget is not None else carry_budget,
        )

    async def close_sprint(self, sprint: OxydeSprint) -> OxydeSprint:
        """Close the current sprint.

        Whether the sprint enters limbo is decided here by asking
        RitualService for this sprint's *pending EVERY_SPRINT rituals*
        (CHT-1278) -- not by "does the project have any ritual at all".
        Ticket-scoped rituals (TICKET_CLOSE/TICKET_CLAIM) never gate a
        sprint close; only unattested sprint-triggered rituals do. This
        is the single implementation of that rule -- callers must not
        pass their own has_rituals boolean, or the two can drift again.

        If there are pending sprint rituals:
        1. Sprint stays ACTIVE with limbo=True (work blocked until rituals clear)
        2. Moves incomplete issues to Next sprint

        If there are no pending sprint rituals:
        1. Marks current sprint as COMPLETED
        2. Moves incomplete issues to Next sprint
        3. Next sprint becomes ACTIVE (new Current)
        4. Creates a new Next sprint

        A caller holding a stale copy of the row (it read the sprint
        ACTIVE, another close committed since) does not raise: the
        transition is claimed with a conditional UPDATE and the loser
        returns the row as the winner left it, having written nothing
        (CHT-1404, the same contract as complete_limbo). The route
        therefore broadcasts, and the CLI announces, a close the loser
        did not perform; both are true of the database.
        """
        if sprint.status != SprintStatus.ACTIVE:
            raise ValueError("Can only close an active sprint")

        if sprint.limbo:
            raise ValueError("Sprint is already in limbo. Complete pending rituals first.")

        project_id = sprint.project_id

        # Lazy import: ritual_service imports SprintService at module
        # level, so importing RitualService at module level here would
        # create a circular import.
        from app.services.ritual_service import RitualService
        pending_rituals = await RitualService().get_pending_rituals(project_id, sprint.id)
        has_rituals = bool(pending_rituals)

        async with atomic():
            # Claim the transition first, with a conditional UPDATE ...
            # RETURNING (the guard complete_limbo uses, CHT-1404). The
            # ACTIVE/limbo=0 checks above ran on this caller's copy of the
            # row, and get_pending_rituals ran outside this transaction, so
            # a caller whose reads predate another close's commit gets here
            # believing the sprint is still open. Only the caller whose
            # UPDATE matched the row does any of the work below; the loser
            # refreshes and returns the row as the winner left it, writing
            # nothing (its next-sprint lookup would already see the
            # post-rotation world and move spillover to the wrong sprint).
            # Overlapping writers take turns (app.db.write_queue, CHT-1411),
            # so the second gets here after the first committed, holding
            # a row it read before.
            if has_rituals:
                # Enter limbo - sprint stays ACTIVE but blocked
                won = await execute_raw(
                    "UPDATE sprints SET limbo = 1 WHERE id = ? AND status = ? AND limbo = 0 RETURNING id",
                    [sprint.id, SprintStatus.ACTIVE.name],
                )
            else:
                # Full rotation - complete and activate next sprint
                won = await execute_raw(
                    "UPDATE sprints SET status = ?, limbo = 0 WHERE id = ? AND status = ? AND limbo = 0 RETURNING id",
                    [SprintStatus.COMPLETED.name, sprint.id, SprintStatus.ACTIVE.name],
                )
            # Winner or loser, re-read the row: the loser reports it as the
            # winner left it, and the winner carries the budget the row has
            # now, not the one on its caller's copy, which a PATCH may have
            # changed since it was read (CHT-1724; complete_limbo also
            # refreshes before carrying).
            await sprint.refresh()
            if not won:
                return sprint

            next_sprint = await self._get_or_create_next_sprint(project_id, carry_budget=sprint.budget)

            # Move incomplete issues from current sprint to next sprint
            # Raw SQL: .name strings required for execute_raw params
            incomplete_statuses = [
                IssueStatus.BACKLOG.name,
                IssueStatus.TODO.name,
                IssueStatus.IN_PROGRESS.name,
                IssueStatus.IN_REVIEW.name,
            ]
            placeholders = ",".join("?" for _ in incomplete_statuses)
            await execute_raw(
                f"UPDATE issues SET sprint_id = ? WHERE sprint_id = ? AND status IN ({placeholders})",
                [next_sprint.id, sprint.id] + incomplete_statuses,
            )

            if not has_rituals:
                # closed_at rides in the same transaction as the status
                # flip (CHT-1366), saved through the ORM so the datetime
                # is stored the way every other path stores it.
                sprint.closed_at = datetime.now(timezone.utc)
                await sprint.save(update_fields={"closed_at"})
                # The sprint rotated: round-robin groups move on (CHT-1280).
                await RitualService().record_sprint_rotation(project_id, sprint.id)
                await self._activate_next_sprint(next_sprint)

        if has_rituals:
            # Entered limbo: the admins it waits on hear of it (CHT-2032).
            await RitualService().notify_sprint_limbo(sprint)

        await sprint.refresh()
        return sprint

    async def _activate_next_sprint(self, next_sprint: OxydeSprint) -> None:
        """Activate the next sprint and create a new next.

        Budget rule (CHT-1495): the activating sprint takes the project's
        default as it is now unless its budget was set by hand, and the new
        planned sprint starts at the default. A null ("unlimited") default
        is the exception, so that rotation cannot silently switch arrears
        off: at activation a null default never overwrites a budget, and
        the new planned sprint carries the activating sprint's budget
        forward. The carried budget is *not* marked as set by hand, so a
        default set later (unlimited -> 30, or a later change) still
        reaches it. Clearing the default to null does reach planned
        sprints, through adopt_default_budget: that is a deliberate change
        of default, not a rotation.
        """
        next_sprint.status = SprintStatus.ACTIVE
        next_sprint.activated_at = datetime.now(timezone.utc)
        await next_sprint.save(update_fields={"status", "activated_at"})

        # This is the last moment the budget follows the default: an active
        # sprint's budget only changes by hand. The write is conditional on
        # the row, not on this copy of it: a PATCH that set the budget by
        # hand after next_sprint was read must not be overwritten (PR #384
        # review M3).
        default_budget = await self._get_project_default_budget(next_sprint.project_id)
        if default_budget is not None:
            await execute_raw(
                "UPDATE sprints SET budget = ? WHERE id = ? AND budget_explicit = 0",
                [default_budget, next_sprint.id],
            )
        await next_sprint.refresh()

        # Only create a new PLANNED sprint if one doesn't already exist
        existing_planned = await OxydeSprint.objects.filter(
            project_id=next_sprint.project_id,
            status=SprintStatus.PLANNED.name,
        ).first()
        if existing_planned:
            return

        # The new Next sprint starts at the project's current default. It
        # used to copy the sprint being activated, which was itself a
        # snapshot of the default from when *it* was created, so a changed
        # default never reached a rotation.
        new_budget = default_budget if default_budget is not None else next_sprint.budget

        # Create new Next sprint
        await self._create_planned_sprint(next_sprint.project_id, new_budget)

    async def complete_limbo(self, sprint) -> OxydeSprint:
        """Complete limbo and activate the next sprint.

        Called when all rituals are attested/approved.
        Uses atomic UPDATE WHERE limbo=true to prevent race condition.
        Accepts both SQLAlchemy Sprint and OxydeSprint (for ritual_service compat).
        """
        # Reload as Oxyde model if passed a SQLAlchemy model
        if not isinstance(sprint, OxydeSprint):
            sprint = await OxydeSprint.objects.get_or_none(id=sprint.id)
            if not sprint:
                raise ValueError("Sprint not found")
        # Atomic check-and-update via raw SQL — .name strings for raw
        # params. RETURNING makes the row count observable (execute_raw
        # returns [] for a plain UPDATE), which is the actual race
        # guard: only the caller whose UPDATE matched the limbo=1 row
        # may activate the next sprint. The previous refresh-then-check
        # guard was dead code — after ANY caller's UPDATE landed, a
        # refresh showed limbo=0 for every racer, so all of them
        # proceeded to _activate_next_sprint (PR #223 review, CHT-1278).
        # The winner also stamps the close time (CHT-1366): limbo is part
        # of the sprint; it closes when the rotation actually happens. The
        # stamp rides in the same transaction as the status flip so a crash
        # between them cannot leave a COMPLETED sprint with no closed_at.
        #
        # The next sprint is activated in the same transaction (CHT-1721),
        # as close_sprint's no-limbo path does. It used to run after the
        # commit, and its callers log and swallow a failure, so a failed
        # activation left the project with no ACTIVE sprint: no arrears
        # gate and no budget charge on any close until something created
        # a fresh sprint. Now a failure rolls the whole rotation back, the
        # sprint stays in limbo with nothing pending, and the next limbo
        # check (RitualService.check_limbo's self-heal, or force-clear)
        # retries it.
        #
        # The trade-off (PR #404 review L1): this fails closed. While the
        # activation keeps failing, the project stays in limbo, which
        # blocks moves to in_progress/done/canceled, and force-clear-limbo
        # hits the same failure, since it calls this method. The old
        # behaviour failed open instead: work went on with no budget and
        # no arrears. No deterministic failure is known here (the one
        # unique constraint, one ACTIVE sprint per project (CHT-1242), is
        # met because the closing sprint is completed first in this
        # transaction; a missing project only yields a None default),
        # so a stuck limbo means a transient error
        # (another process holding the database) that the next check retries. check_limbo
        # rate-limits the logging of those retries.
        async with atomic():
            result = await execute_raw(
                "UPDATE sprints SET status = ?, limbo = 0 WHERE id = ? AND limbo = 1 RETURNING id",
                [SprintStatus.COMPLETED.name, sprint.id],
            )
            if result:
                await sprint.refresh()
                sprint.closed_at = datetime.now(timezone.utc)
                await sprint.save(update_fields={"closed_at"})
                # The winner also moves round-robin groups past the ritual
                # that gated this limbo (CHT-1280); until now the pointer was
                # never advanced on any path, so the first sibling gated
                # every sprint and the others were never selected.
                from app.services.ritual_service import RitualService
                await RitualService().record_sprint_rotation(sprint.project_id, sprint.id)
                next_sprint = await self._get_or_create_next_sprint(
                    sprint.project_id, carry_budget=sprint.budget,
                )
                await self._activate_next_sprint(next_sprint)
        if result:
            # Out of limbo: none of its sprint rituals waits on anyone now,
            # including any an admin force-cleared (CHT-2032).
            from app.services.ritual_service import RitualService
            await RitualService().settle_sprint_ritual_entries(sprint.project_id)
        # A loser (another request already cleared limbo and owns the
        # activation, or the sprint wasn't in limbo) just reports the row.
        await sprint.refresh()
        return sprint

    async def get_by_id(self, sprint_id: str) -> OxydeSprint | None:
        """Get sprint by ID."""
        return await OxydeSprint.objects.get_or_none(id=sprint_id)

    async def update(self, sprint: OxydeSprint, sprint_in: SprintUpdate) -> OxydeSprint:
        """Update a sprint.

        The one status change PATCH makes is starting a planned sprint
        (CHT-2177); completing or reopening one goes through close. Starting
        stamps activated_at, as close_sprint and complete_limbo do
        (CHT-1366).
        """
        update_data = sprint_in.model_dump(exclude_unset=True)
        # NOT NULL columns: an explicit null means "leave it", not a
        # failed write (CHT-1924 review 3; kept when CHT-1924 itself was
        # reverted).
        for field in ("name", "status"):
            if field in update_data and update_data[field] is None:
                del update_data[field]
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
            # the activation write in _activate_next_sprint does (PR #391
            # review L3).
            if update_data.pop("budget_follows_default", None):
                default_budget = await self._get_project_default_budget(sprint.project_id)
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
