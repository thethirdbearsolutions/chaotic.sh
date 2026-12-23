"""Whether a project's sprint stops you, and what a close costs it.

The other half of sprint_rotation, which ends sprints (CHT-2510). Claiming,
closing and canceling a ticket ask it, and so does creating one already
claimed, closed or canceled. It answers the same for everyone:

* `refuse_if_stopped`: refused while the sprint waits on its rituals
  (SprintInLimboError) or has spent more than its budget
  (SprintInArrearsError). That a full sprint stops everyone is on purpose.
* `charge`: a closed ticket's points go to the active sprint, unless it is
  over budget by then.

"Over budget" is `OxydeSprint.in_arrears`; `charge` says it again in SQL,
because there the check and the write must be one statement. The sprint's
response carries it, with how far over and how much is left, so clients
show it and do not work it out (the phone app still does: CHT-2544).

`start_and_close` asks the first and IssueService the second. This module
knows nothing of tickets' own rules: what an unestimated ticket costs, or
that it may not close at all, is decided in `start_and_close`.
"""
import logging

from oxyde import execute_raw

from app.oxyde_models.issue import OxydeBudgetTransaction
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.sprint import OxydeSprint
from app.schemas.sprint import SprintResponse
from app.services import sprint_rotation
from app.services.sprint_service import SprintService

logger = logging.getLogger(__name__)


class SprintInArrearsError(Exception):
    """Raised when sprint is in arrears and budget-consuming operations are blocked.

    Carries which project's sprint is over budget (CHT-1270): arrears is
    keyed on the ticket's project, and a caller whose current project is
    a different one would otherwise "close the current sprint" in the
    wrong project, over and over, without ever unblocking this one.
    """

    def __init__(
        self, budget: int, points_spent: int, *,
        sprint_id: str | None = None, sprint_name: str | None = None,
        project_id: str | None = None, project_key: str | None = None,
        team_id: str | None = None,
    ):
        self.budget = budget
        self.points_spent = points_spent
        self.arrears_by = points_spent - budget
        self.sprint_id = sprint_id
        self.sprint_name = sprint_name
        self.project_id = project_id
        self.project_key = project_key
        self.team_id = team_id
        where = f" in project {project_key}" if project_key else ""
        super().__init__(
            f"Sprint is in arrears{where}. Close that project's active sprint to continue; "
            f"a spent budget ends a sprint, not a date. "
            f"(budget: {budget}, spent: {points_spent}, arrears by: {self.arrears_by})"
        )


class SprintInLimboError(Exception):
    """Raised when sprint is in limbo (pending rituals) and operations are blocked.

    Carries the pending ``OxydeRitual`` rows, so the API layer can report
    each one as the full row GET /rituals/limbo returns (approval_mode,
    artifact, attestation; CHT-1422). ``pending_rituals`` is the
    name/prompt list derived from them, for the log line.
    """

    def __init__(
        self, sprint_id: str, *,
        project_id: str | None = None, project_key: str | None = None,
        team_id: str | None = None, rituals=None, heal_failed: bool = False,
    ):
        self.sprint_id = sprint_id
        # Nothing was left to attest, but clearing the limbo failed
        # (CHT-2196 review I1): the refusal says to retry, not to attest.
        self.heal_failed = heal_failed
        self.rituals = list(rituals or [])
        self.pending_rituals = [{"name": r.name, "prompt": r.prompt} for r in self.rituals]
        # Like arrears, limbo is the refused ticket's project's, not the
        # caller's current one; say which (CHT-1270).
        self.project_id = project_id
        self.project_key = project_key
        self.team_id = team_id
        ritual_names = [r["name"] for r in self.pending_rituals]
        where = f" in project {project_key}" if project_key else ""
        super().__init__(
            limbo_heal_failed_message(where) if heal_failed else
            f"Sprint is in limbo{where}. Complete pending rituals to continue: {', '.join(ritual_names)}"
        )


def limbo_heal_failed_message(where: str) -> str:
    """The refusal when a limbo has nothing left to attest but clearing it
    failed (CHT-2196 review I1)."""
    return (
        f"Sprint is in limbo{where} with no rituals left to do, but clearing the limbo failed. "
        "Try again; if it keeps failing, an admin can run `chaotic ritual force-clear`."
    )


async def _warn_if_no_active_sprint(project_id: str, consequence: str) -> None:
    """A project that has sprints but none ACTIVE is broken (a rotation
    that did not finish, CHT-1721): the arrears gate passes, and the next
    close opens a new sprint to be charged to (CHT-2348). This only makes it
    loud. A project that has never had a sprint stays quiet."""
    if await OxydeSprint.objects.filter(project_id=project_id).exists():
        logger.warning(
            "Project %s has sprints but no active one: %s (CHT-1721)",
            project_id, consequence,
        )


async def refuse_if_stopped(project_id: str) -> None:
    """Raise if the project's sprint stops a claim, a close or a cancel.

    Limbo is asked about first: a sprint over budget and in limbo has been
    asked to close already, and only its rituals stand in the way.
    """
    await _refuse_in_limbo(project_id)
    await _refuse_in_arrears(project_id)


async def _refuse_in_limbo(project_id: str) -> None:
    """A limbo with nothing left to attest heals here as it does on any
    read of the limbo status (`sprint_rotation.check_limbo`, CHT-1278), so
    a claim or close is never refused with an empty ritual list that only
    a status read would clear (CHT-2196)."""
    in_limbo, sprint, pending = await sprint_rotation.check_limbo(project_id)
    if not in_limbo:
        return
    if not pending:
        # The heal failed. Another request may have rotated the sprint
        # meanwhile (review I2): refuse only if the limbo is still there.
        sprint = await sprint_rotation.limbo_sprint(project_id)
        if sprint is None:
            return
    project = await OxydeProject.objects.get_or_none(id=project_id)
    raise SprintInLimboError(
        sprint.id, rituals=pending,
        project_id=project_id, project_key=project.key if project else None,
        team_id=project.team_id if project else None, heal_failed=not pending,
    )


async def _refuse_in_arrears(project_id: str) -> None:
    sprint = await sprint_rotation.active_sprint(project_id)
    if sprint is None:
        await _warn_if_no_active_sprint(project_id, "the arrears gate is off")
        return
    if sprint.in_arrears:
        raise _in_arrears(sprint, await OxydeProject.objects.get_or_none(id=project_id))


def _in_arrears(sprint: OxydeSprint, project: OxydeProject | None) -> SprintInArrearsError:
    return SprintInArrearsError(
        sprint.budget, sprint.points_spent,
        sprint_id=sprint.id, sprint_name=sprint.name,
        project_id=sprint.project_id, project_key=project.key if project else None,
        team_id=project.team_id if project else None,
    )


async def charge(issue, project: OxydeProject, points: int, user_id: str | None = None) -> None:
    """Charge `points` for a ticket being closed to the project's active
    sprint, whichever sprint the ticket was in. Runs in the transaction
    that closes the ticket, which a refusal rolls back."""
    from app.websocket import broadcast_sprint_event

    created = False
    sprint = await sprint_rotation.active_sprint(project.id)
    if sprint is None:
        # Sprints are made when something first asks for them, and a
        # new project's first close can come before that. It charges
        # Sprint 1, as a close a moment later would (CHT-2348).
        await _warn_if_no_active_sprint(
            project.id, f"{issue.identifier}'s close is charged to a new one",
        )
        sprint, _, created = await SprintService().ensure_sprints_exist_reporting(project.id)

    # The check and the write in one statement (CHT-329). refuse_if_stopped
    # is a read, taken before this transaction: two closes can both pass it
    # and would both be charged. Here the second sees what the first
    # committed, matches no row, and its status change rolls back with the
    # refusal. The close that crosses the line is allowed; the next is not.
    # raw: the guard compares two columns
    won = await execute_raw(
        "UPDATE sprints SET points_spent = points_spent + ? "
        "WHERE id = ? AND (budget IS NULL OR points_spent <= budget) "
        "RETURNING id",
        [points, sprint.id],
    )
    if not won:
        # Lost the race (or entered already in arrears). Re-read the
        # live row for accurate budget+spent figures in the 409 body.
        fresh = await OxydeSprint.objects.filter(id=sprint.id).first() or sprint
        raise _in_arrears(fresh, project)

    # Record the transaction only after the increment actually applied,
    # so a blocked charge never leaves an orphan transaction row.
    await OxydeBudgetTransaction.objects.create(
        sprint_id=sprint.id,
        issue_id=issue.id,
        user_id=user_id,
        points=points,
        issue_identifier=issue.identifier,
        issue_title=issue.title,
        sprint_name=sprint.name,
    )

    if created:
        # Whoever made the sprint announces it, here with the charge in
        # it. Inside a transaction this waits for the commit.
        await sprint.refresh()
        await broadcast_sprint_event(
            project.team_id, "created",
            SprintResponse.model_validate(sprint, from_attributes=True).model_dump(mode="json"),
            project_id=project.id,
        )
