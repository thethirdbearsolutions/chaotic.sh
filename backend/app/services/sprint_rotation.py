"""How a sprint ends: closing it, waiting on its rituals, moving to the next.

The one module that knows (CHT-1409, ADR-0009). An ACTIVE sprint takes one
of two steps, each claimed with a conditional UPDATE so that one caller
wins whatever the others had read:

* `request_close`: with no sprint ritual pending the sprint rotates at
  once; with one pending it enters limbo, still ACTIVE, and waits.
* `finish_limbo`: the waiting sprint rotates.

`_rotate` is what rotating means, the same for both, and the one place a
round-robin sprint group moves on. `finish_limbo_if_done` is the one place
that asks whether a waiting sprint still waits for anything. Answering a
sprint ritual calls it, and so does changing or deleting one, or the group
that chooses it (CHT-2503). Whatever doesn't call it, such as adding one to
a group, is caught by `check_limbo`, on the next read.

SprintService and RitualService both call this module. It imports neither,
and neither imports the other.
"""
import logging
import re
import time
from datetime import datetime, timezone

from oxyde import execute_raw

from app.auth.authorize import authorize_consequence
from app.db.transactions import atomic
from app.db.write_guard import system_work
from app.enums import ApprovalMode, InboxEntryKind, IssueStatus, RitualTrigger, SprintStatus
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.ritual import OxydeRitual, OxydeRitualAttestation, OxydeRitualGroup
from app.oxyde_models.sprint import OxydeSprint
from app.services import room_service
from app.services.notices import SprintRitualsDecided, SprintWaitsOn, tell
from app.services.ritual_selection import Selection, is_pending, select

logger = logging.getLogger(__name__)

# The name rotation gives a sprint it creates.
_AUTO_NAME = re.compile(r"Sprint ([0-9]+)")

# check_limbo's self-heal retries a failed limbo completion on every read
# (CHT-1721), and every ritual endpoint reads it. A persistent failure
# would otherwise write a stack trace per request, so a sprint's failure
# is logged in full at most once per interval; repeats go to DEBUG.
# Keyed by project, holding (limbo sprint id, when its traceback was last
# logged): a project has at most one limbo sprint, so check_limbo drops
# the entry as soon as it finds the project out of that limbo, however
# the limbo cleared (self-heal, attest, approve, force-clear, a deleted
# sprint), not only after a successful self-heal (CHT-1724).
SELF_HEAL_LOG_INTERVAL = 60.0
_self_heal_failure_logged_at: dict[str, tuple[str, float]] = {}


def _self_heal_failure_should_log(project_id: str, sprint_id: str) -> bool:
    now = time.monotonic()
    entry = _self_heal_failure_logged_at.get(project_id)
    if entry is not None and entry[0] == sprint_id and now - entry[1] < SELF_HEAL_LOG_INTERVAL:
        return False
    _self_heal_failure_logged_at[project_id] = (sprint_id, now)
    return True


def _self_heal_failure_is_retry(project_id: str, sprint_id: str) -> bool:
    entry = _self_heal_failure_logged_at.get(project_id)
    return entry is not None and entry[0] == sprint_id


def _forget_self_heal_failure(project_id: str, sprint_id: str | None) -> None:
    """Drop the project's entry unless it is for ``sprint_id``, the
    sprint still in limbo (None: no sprint is)."""
    entry = _self_heal_failure_logged_at.get(project_id)
    if entry is not None and entry[0] != sprint_id:
        del _self_heal_failure_logged_at[project_id]


# =============================================================================
# A project's sprints
# =============================================================================


async def active_sprint(project_id: str) -> OxydeSprint | None:
    """Get the current (active) sprint for a project."""
    return await OxydeSprint.objects.filter(
        project_id=project_id, status=SprintStatus.ACTIVE.name
    ).first()


async def planned_sprint(project_id: str) -> OxydeSprint | None:
    """Get the next (planned) sprint for a project."""
    return await OxydeSprint.objects.filter(
        project_id=project_id, status=SprintStatus.PLANNED.name
    ).order_by("created_at").first()


async def limbo_sprint(project_id: str) -> OxydeSprint | None:
    """The sprint waiting on its rituals, if the project has one."""
    return await OxydeSprint.objects.filter(project_id=project_id, limbo=True).first()


async def default_budget_of(project_id: str) -> int | None:
    """Get the project's default sprint budget."""
    project = await OxydeProject.objects.get_or_none(id=project_id)
    if project:
        return project.default_sprint_budget
    return None


async def next_sprint_number(project_id: str) -> int:
    """Get the next sprint number for a project.

    One past the larger of the highest "Sprint N" name and the number
    of sprints the project has (CHT-1700). The count keeps numbers
    going when the newest sprint is renamed ("Sprint 12" became
    "Launch week"), which the highest name alone would hand out
    again. Being past the highest "Sprint N", the new name is never
    one already taken, for one writer at a time: two concurrent
    rotations can still pick the same name. A number can still come
    back when a hand-made "Sprint N" ran ahead of the count and the
    sprint after it is renamed. A stored number would rule both out
    (CHT-2221).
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


async def create_planned_sprint(project_id: str, budget: int | None) -> OxydeSprint:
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
        sprint_num = await next_sprint_number(project_id)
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
        winner = await planned_sprint(project_id)
        if winner is not None:
            return winner
    raise RuntimeError(  # pragma: no cover -- three rotations raced this one call
        f"Could not settle a planned sprint for project {project_id}"
    )


async def _planned_or_new(
    project_id: str, carry_budget: int | None = None,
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
    next_sprint = await planned_sprint(project_id)
    if next_sprint:
        return next_sprint
    default_budget = await default_budget_of(project_id)
    return await create_planned_sprint(
        project_id, default_budget if default_budget is not None else carry_budget,
    )


# =============================================================================
# What a sprint waits on
# =============================================================================


async def load_groups(rituals: list[OxydeRitual]) -> dict[str, OxydeRitualGroup]:
    """Every group the rituals belong to, in one query."""
    group_ids = sorted({r.group_id for r in rituals if r.group_id})
    if not group_ids:
        return {}
    return {g.id: g for g in await OxydeRitualGroup.objects.filter(id__in=group_ids).all()}


async def get_attestation(ritual_id: str, sprint_id: str) -> OxydeRitualAttestation | None:
    """Get attestation for a ritual/sprint combo."""
    return await OxydeRitualAttestation.objects.filter(
        ritual_id=ritual_id, sprint_id=sprint_id,
    ).first()


async def _offer(rituals: list[OxydeRitual], seed: str) -> Selection:
    return select(rituals, await load_groups(rituals), seed)


async def _gating(project_id: str, sprint_id: str) -> Selection:
    """The sprint rituals this sprint is gated on, answered or not. Reads
    only: the same answer until the sprint rotates."""
    rituals = await OxydeRitual.objects.join("group").filter(
        project_id=project_id, is_active=True,
    ).order_by("created_at").all()
    return await _offer([r for r in rituals if r.trigger == RitualTrigger.EVERY_SPRINT], sprint_id)


async def pending_rituals(project_id: str, sprint_id: str) -> list[OxydeRitual]:
    """The EVERY_SPRINT rituals the sprint still waits on."""
    return [
        ritual for ritual in (await _gating(project_id, sprint_id)).chosen
        if is_pending(ritual, await get_attestation(ritual.id, sprint_id))
    ]


async def waits_for(ritual: OxydeRitual, sprint_id: str) -> bool:
    """Is it one of those the sprint is gated on, answered or not?"""
    return ritual.id in {r.id for r in (await _gating(ritual.project_id, sprint_id)).chosen}


async def apply_advances(selection: Selection) -> None:
    """Move the round-robin groups on, as `selection` says: for a sprint
    when it rotates (`_rotate`), for a ticket when it moves."""
    for group_id, ritual_id in selection.round_robin_advances.items():
        await OxydeRitualGroup.objects.filter(id=group_id).update(last_selected_ritual_id=ritual_id)


# =============================================================================
# The two steps
# =============================================================================


async def request_close(sprint: OxydeSprint) -> OxydeSprint:
    """Close the current sprint.

    Whether the sprint enters limbo is decided here by asking
    `pending_rituals` for this sprint's *pending EVERY_SPRINT rituals*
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
    (CHT-1404, the same contract as finish_limbo). The route
    therefore broadcasts, and the CLI announces, a close the loser
    did not perform; both are true of the database.
    """
    if sprint.status != SprintStatus.ACTIVE:
        raise ValueError("Can only close an active sprint")

    if sprint.limbo:
        raise ValueError("Sprint is already in limbo. Complete pending rituals first.")

    project_id = sprint.project_id

    has_rituals = bool(await pending_rituals(project_id, sprint.id))

    async with atomic():
        # Claim the transition first, with a conditional UPDATE ...
        # RETURNING (the guard finish_limbo uses, CHT-1404). The
        # ACTIVE/limbo=0 checks above ran on this caller's copy of the
        # row, and pending_rituals ran outside this transaction, so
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
        # changed since it was read (CHT-1724; finish_limbo also
        # refreshes before carrying).
        await sprint.refresh()
        if not won:
            return sprint

        next_sprint = await _planned_or_new(project_id, carry_budget=sprint.budget)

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

        if has_rituals:
            await _ask_admins(sprint)
            await _open_room(sprint)
        else:
            await _rotate(sprint, next_sprint)

    await sprint.refresh()
    return sprint


async def finish_limbo(sprint: OxydeSprint) -> OxydeSprint:
    """Complete limbo and activate the next sprint.

    Called when all rituals are attested/approved.
    Uses atomic UPDATE WHERE limbo=true to prevent race condition.
    """
    # Atomic check-and-update via raw SQL — .name strings for raw
    # params. RETURNING makes the row count observable (execute_raw
    # returns [] for a plain UPDATE), which is the actual race
    # guard: only the caller whose UPDATE matched the limbo=1 row
    # may activate the next sprint. The previous refresh-then-check
    # guard was dead code — after ANY caller's UPDATE landed, a
    # refresh showed limbo=0 for every racer, so all of them
    # proceeded to activate it (PR #223 review, CHT-1278).
    # Limbo is part of the sprint: it closes, and _rotate stamps it,
    # when the rotation actually happens (CHT-1366).
    #
    # The next sprint is activated in the same transaction (CHT-1721),
    # as request_close's no-limbo path does. It used to run after the
    # commit, and its callers log and swallow a failure, so a failed
    # activation left the project with no ACTIVE sprint: no arrears
    # gate and no budget charge on any close until something created
    # a fresh sprint. Now a failure rolls the whole rotation back, the
    # sprint stays in limbo with nothing pending, and the next limbo
    # check (check_limbo's self-heal, or force-clear) retries it.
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
    # so a stuck limbo means a transient error (another process
    # holding the database) that the next check retries. check_limbo
    # rate-limits the logging of those retries.
    async with atomic():
        result = await execute_raw(
            "UPDATE sprints SET status = ?, limbo = 0 WHERE id = ? AND limbo = 1 RETURNING id",
            [SprintStatus.COMPLETED.name, sprint.id],
        )
        if result:
            await sprint.refresh()
            await room_service.end_for_limbo(sprint)
            await _rotate(sprint, await _planned_or_new(sprint.project_id, carry_budget=sprint.budget))
            # Out of limbo: none of its sprint rituals waits on anyone now,
            # including any an admin force-cleared (CHT-2032). In here: the
            # next sprint's limbo may ask as soon as this commits (CHT-2677).
            await tell(SprintRitualsDecided(project_id=sprint.project_id))
    # A loser (another request already cleared limbo and owns the
    # activation, or the sprint wasn't in limbo) just reports the row.
    await sprint.refresh()
    return sprint


async def finish_limbo_if_done(sprint_id: str) -> None:
    """Finish the sprint's limbo if it waits on nothing more. Raises what
    `finish_limbo` raises; the sprint is then still in limbo."""
    sprint = await OxydeSprint.objects.get_or_none(id=sprint_id)
    if not sprint or not sprint.limbo:
        return

    if not await pending_rituals(sprint.project_id, sprint_id):
        await finish_limbo(sprint)


async def authorize_moving_on(project_id: str) -> None:
    """The write just made may leave the project's waiting sprint with
    nothing to wait for. Then it moves on, now or on the next read
    (`check_limbo`), so the caller's policy has to allow that. Call it in
    the write's own transaction: a refusal undoes the write (CHT-2465)."""
    sprint = await limbo_sprint(project_id)
    if sprint is not None and not await pending_rituals(project_id, sprint.id):
        await authorize_consequence("sprint.modify", sprint)


async def rituals_changed(project_id: str) -> None:
    """A sprint ritual, or a group that chooses among them, was added,
    changed or removed, so the project's waiting sprint may wait on others
    now: the admins are asked about each it starts to wait on, and no more
    about any it stopped waiting on (CHT-2690). Telling an admin again
    what they were already asked leaves that entry as it is, read or put
    away; one who came later is told now. Call it in the write's own
    transaction, as `authorize_moving_on`, which it does too."""
    sprint = await limbo_sprint(project_id)
    if sprint is None:
        return
    await authorize_moving_on(project_id)
    waits_on = await pending_rituals(project_id, sprint.id)
    entries = await OxydeInboxEntry.objects.filter(
        project_id=project_id, kind=InboxEntryKind.SPRINT_RITUAL, resolved_at=None,
    ).values("ritual_id").all()
    for ritual_id in {e["ritual_id"] for e in entries} - {r.id for r in waits_on}:
        await tell(SprintRitualsDecided(project_id=project_id, ritual_id=ritual_id))
    project = await OxydeProject.objects.get(id=project_id)
    for ritual in waits_on:
        await ask_admins_about(ritual, sprint, project)


async def finish_after_answer(sprint_id: str) -> str | None:
    """`finish_limbo_if_done`, for whoever just answered a sprint ritual.
    The answer is saved whatever happens here, so nothing is raised: a
    sprint that should have moved on and did not comes back as a sentence
    for them (CHT-2426)."""
    try:
        await finish_limbo_if_done(sprint_id)
        return None
    except Exception:
        logger.exception("Failed to check/clear limbo for sprint=%s after a ritual was answered", sprint_id)
    sprint = await OxydeSprint.objects.get_or_none(id=sprint_id)
    if sprint is None or not sprint.limbo:
        return None  # someone else's request rotated it
    return (
        "Your answer is saved, but the sprint did not move on: something went wrong on the server. "
        "Looking at the sprint's rituals again (`chaotic ritual pending`) tries it again; if it stays "
        "stuck, an admin can run `chaotic ritual force-clear`."
    )


async def finish_project_limbo_if_done(project_id: str) -> None:
    """The same for whichever sprint of the project is in limbo."""
    sprint = await limbo_sprint(project_id)
    if sprint is not None:
        await finish_limbo_if_done(sprint.id)


@system_work("a sprint with nothing left to wait for moves on")
async def check_limbo(project_id: str) -> tuple[bool, OxydeSprint | None, list[OxydeRitual]]:
    """Check if project is in limbo and get pending rituals.

    Self-heals a limbo with nothing to attest (CHT-1278): a sprint
    can be flagged limbo=True with zero pending EVERY_SPRINT rituals
    -- e.g. it entered limbo via the old has_rituals-counts-any-ritual
    bug (a project with only TICKET_CLOSE/TICKET_CLAIM rituals), or
    every sprint ritual was attested/approved without any caller
    happening to re-check afterward. Either way there is nothing
    left to gate on, so this read path clears it via the same
    `finish_limbo_if_done` the attest/approve paths already call --
    reusing that rule rather than re-implementing it here. This
    means a stuck sprint recovers loudly on the very next status
    check (`GET /rituals/limbo`, `chaotic ritual pending`, etc.)
    instead of requiring force-clear-limbo.
    """
    waiting = await limbo_sprint(project_id)
    _forget_self_heal_failure(project_id, waiting.id if waiting else None)

    if not waiting:
        return False, None, []

    pending = await pending_rituals(project_id, waiting.id)
    if not pending:
        retrying = _self_heal_failure_is_retry(project_id, waiting.id)
        (logger.debug if retrying else logger.warning)(
            "Sprint %s (project %s) was in limbo with zero pending "
            "sprint rituals; self-healing by completing limbo "
            "(CHT-1278).",
            waiting.id, project_id,
        )
        try:
            await finish_limbo_if_done(waiting.id)
            _forget_self_heal_failure(project_id, None)
        except Exception:
            # Same wrap as the attest/gate-complete callers. If the
            # heal itself fails, report the real limbo state instead
            # of raising: every ritual endpoint (including
            # force-clear-limbo, the recovery path of last resort)
            # calls check_limbo first, and an unhandled error here
            # would 500 them all -- bricking the escape hatch behind
            # the very mutation that's failing (PR #223 review).
            # Rate-limited (PR #404 review L1): a stuck limbo is
            # retried on every read, see SELF_HEAL_LOG_INTERVAL.
            if _self_heal_failure_should_log(project_id, waiting.id):
                logger.exception(
                    "Self-heal failed for limbo sprint=%s (project %s); "
                    "reporting limbo as-is so force-clear-limbo can still "
                    "reach finish_limbo directly. Repeats are logged at "
                    "DEBUG for %ss.",
                    waiting.id, project_id, int(SELF_HEAL_LOG_INTERVAL),
                )
            else:
                logger.debug(
                    "Self-heal failed again for limbo sprint=%s (project %s)",
                    waiting.id, project_id, exc_info=True,
                )
            return True, waiting, []
        return False, None, []

    return True, waiting, pending


async def _rotate(sprint: OxydeSprint, next_sprint: OxydeSprint) -> None:
    """What both steps end in, for the caller whose UPDATE completed the
    sprint and inside its transaction: stamp the close, move the
    round-robin groups on, start the next sprint.

    `closed_at` rides in the same transaction as the status flip, so a
    crash between them cannot leave a COMPLETED sprint without one
    (CHT-1366). It is saved through the ORM so the datetime is stored the
    way every other path stores it.

    Every ROUND_ROBIN sprint group moves past the ritual that gated this
    sprint, so the next sprint's close selects its sibling (CHT-1280).
    Selection is pure while a sprint is open, so the same ritual is offered
    by every listing, attestation and validation until now. Nothing else
    may move the pointer, or listing and validation drift apart.
    """
    sprint.closed_at = datetime.now(timezone.utc)
    await sprint.save(update_fields={"closed_at"})
    await apply_advances(await _gating(sprint.project_id, sprint.id))
    await _activate(next_sprint)


async def _activate(next_sprint: OxydeSprint) -> None:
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
    default_budget = await default_budget_of(next_sprint.project_id)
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
    await create_planned_sprint(next_sprint.project_id, new_budget)


# =============================================================================
# Asking the admins (CHT-2032)
# =============================================================================


async def _ask_admins(sprint: OxydeSprint) -> None:
    """The sprint just entered limbo: put each pending sprint ritual an
    admin can act on in the admins' inboxes (CHT-2032). In the close's
    transaction, and it lets its errors out: a sprint must not wait on
    somebody who was never told (CHT-2497). The close can be sent again.

    Any entry still open from an earlier limbo of the project is
    settled first: only one sprint is ever in limbo, so it asks about
    nothing, and left open it would stand in for this limbo's entry
    under the earlier sprint's title (PR #549 review)."""
    await tell(SprintRitualsDecided(project_id=sprint.project_id))
    project = await OxydeProject.objects.get_or_none(id=sprint.project_id)
    if project is None:
        return
    for ritual in await pending_rituals(sprint.project_id, sprint.id):
        await ask_admins_about(ritual, sprint, project)


async def _open_room(sprint: OxydeSprint) -> None:
    """The sprint just entered limbo: a room to settle it in, where the
    project wants one (CHT-2629)."""
    project = await OxydeProject.objects.get_or_none(id=sprint.project_id)
    if project is not None and project.limbo_room:
        await room_service.open_for_limbo(sprint, project, await pending_rituals(sprint.project_id, sprint.id))


async def ask_admins_about(ritual: OxydeRitual, sprint: OxydeSprint, project) -> None:
    """One pending sprint ritual's entry, if an admin is what it waits
    on: a GATE always, a REVIEW once attested. AUTO waits on whoever
    attests, which is not a decision."""
    if ritual.approval_mode == ApprovalMode.GATE:
        await tell(SprintWaitsOn(ritual=ritual, sprint=sprint, team_id=project.team_id))
    elif ritual.approval_mode == ApprovalMode.REVIEW:
        attestation = await get_attestation(ritual.id, sprint.id)
        if attestation is not None and attestation.approved_at is None:
            await tell(SprintWaitsOn(
                ritual=ritual, sprint=sprint, team_id=project.team_id, attestation=attestation,
            ))
