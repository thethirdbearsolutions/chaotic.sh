"""Sprint API routes."""
from fastapi import APIRouter, HTTPException, status
from app.services.principals import fill_principals
from app.auth.access import reads, writes
from app.auth.authorize import authorize
from app.api.idempotency import IdempotentRoute, idempotent
from app.api.paging import LimitParam, SkipParam
from app.api.deps import CurrentUser
from app.api.visibility import visible_project, visible_sprint
from app.schemas.sprint import SprintCreate, SprintUpdate, SprintResponse
from app.schemas.budget_transaction import BudgetTransactionResponse
from app.services.sprint_service import (
    SprintAlreadyActiveError, SprintNotPlannedError, SprintService, SprintStatusChangeError,
)
from app.enums import SprintStatus
from app.oxyde_models.issue import OxydeBudgetTransaction
from app.websocket import broadcast_sprint_event

# Idempotency-Key (CHT-2548): the @idempotent route.
router = APIRouter(route_class=IdempotentRoute)


@reads
async def list_sprints(
    project_id: str,
    current_user: CurrentUser,
    sprint_status: SprintStatus | list[SprintStatus] | None = None,
    skip: SkipParam = 0,
    limit: LimitParam = 100,
) -> list[SprintResponse]:
    """List sprints for a project.

    Not directly routed here (CHT-1223): canonical route is the
    path-nested ``GET /projects/{project_id}/sprints`` in nested.py.
    """
    sprint_service = SprintService()

    await visible_project(current_user, project_id)

    sprints = await sprint_service.list_by_project(project_id, skip, limit, sprint_status)
    return [SprintResponse.model_validate(sprint) for sprint in sprints]


@writes("sprint.modify")
async def create_sprint(
    project_id: str,
    current_user: CurrentUser,
    sprint_in: SprintCreate | None = None,
) -> SprintResponse:
    """No-op: sprints are managed automatically.

    Returns the current active sprint. Sprint rotation happens via
    the close endpoint. This endpoint exists so that agents/clients
    that attempt to create sprints get a useful response instead of
    an error.

    Not directly routed here (CHT-1223): canonical route is the
    path-nested ``POST /projects/{project_id}/sprints`` in nested.py.
    """
    sprint_service = SprintService()

    project = await visible_project(current_user, project_id)
    await authorize("sprint.modify", project)

    # CHT-1225: this endpoint is a get-or-create no-op (see docstring), so
    # ensure_sprints_exist() runs unconditionally on every call -- broadcast
    # only fires when there genuinely was no current sprint yet, otherwise
    # every idempotent re-call (e.g. an agent's routine `chaotic sprint
    # create`) would spam a false "created" event for a sprint nobody
    # actually just created.
    # Only the call that created the sprint announces it: two first calls
    # racing both saw no current sprint, but one insert loses (CHT-1242).
    current, _, created = await sprint_service.ensure_sprints_exist_reporting(project_id)
    response = SprintResponse.model_validate(current)
    if created:
        await broadcast_sprint_event(project.team_id, "created", response.model_dump(mode="json"), project_id=project.id)
    return response


# NOTE: /current must come BEFORE /{sprint_id} for route matching to work
@router.get("/current", response_model=SprintResponse)
@reads
async def get_current_sprint(
    project_id: str,
    current_user: CurrentUser,
) -> SprintResponse:
    """Get the current (active) sprint for a project, creating if needed."""
    sprint_service = SprintService()

    project = await visible_project(current_user, project_id)

    current, _, created = await sprint_service.ensure_sprints_exist_reporting(project_id)
    response = SprintResponse.model_validate(current)
    # This read creates the first sprint as often as POST does, and when it
    # wins a race the POSTs see nothing to announce (CHT-1242 loop): on both
    # REST routes the call that created it announces it. (The MCP tools'
    # own ensure_sprints_exist call does not broadcast, as before.)
    if created:
        await broadcast_sprint_event(project.team_id, "created", response.model_dump(mode="json"), project_id=project.id)
    return response


@router.get("/{sprint_id}", response_model=SprintResponse)
@reads
async def get_sprint(sprint_id: str, current_user: CurrentUser) -> SprintResponse:
    """Get sprint by ID."""

    sprint, project = await visible_sprint(current_user, sprint_id)

    return SprintResponse.model_validate(sprint)


@router.patch("/{sprint_id}", response_model=SprintResponse)
@writes("sprint.modify")
async def update_sprint(
    sprint_id: str,
    sprint_in: SprintUpdate,
    current_user: CurrentUser,
) -> SprintResponse:
    """Update a sprint."""
    sprint_service = SprintService()

    sprint, project = await visible_sprint(current_user, sprint_id)
    await authorize("sprint.modify", sprint)

    # Only a planned sprint follows the project default (CHT-1495): an
    # active or closed sprint's budget changes only by hand (CHT-1701).
    if sprint_in.budget_follows_default and sprint.status != SprintStatus.PLANNED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "Only a planned sprint can follow the project default budget; "
                "set this sprint's budget instead"
            ),
        )

    try:
        sprint = await sprint_service.update(sprint, sprint_in)
    except SprintNotPlannedError as e:
        # Activated between the check above and the write.
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    except (SprintAlreadyActiveError, SprintStatusChangeError) as e:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(e))
    response = SprintResponse.model_validate(sprint, from_attributes=True)
    await broadcast_sprint_event(project.team_id, "updated", response.model_dump(mode="json"), project_id=project.id)
    return response


@router.post("/{sprint_id}/close", response_model=SprintResponse)
@writes("sprint.modify")
@idempotent
async def close_sprint(sprint_id: str, current_user: CurrentUser) -> SprintResponse:
    """Close the current sprint.

    If the project has pending EVERY_SPRINT rituals for this sprint, it
    enters limbo. Rituals must be attested before the next sprint
    activates. Ticket-scoped rituals (TICKET_CLOSE/TICKET_CLAIM) never
    gate a sprint close -- that decision is made in
    app/services/sprint_rotation.py, not duplicated here (CHT-1278).

    If no pending sprint rituals, immediately rotates to next sprint.
    """
    sprint_service = SprintService()

    sprint, project = await visible_sprint(current_user, sprint_id)
    await authorize("sprint.modify", sprint)

    if sprint.status != SprintStatus.ACTIVE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Can only close an active sprint",
        )

    if sprint.limbo:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Sprint is already in limbo. Each of its rituals needs one answer, for the whole team (`chaotic ritual pending`), or an admin can clear them with `chaotic ritual force-clear`.",
        )

    sprint = await sprint_service.close_sprint(sprint)
    response = SprintResponse.model_validate(sprint, from_attributes=True)
    await broadcast_sprint_event(project.team_id, "closed", response.model_dump(mode="json"), project_id=project.id)
    return response


@router.get("/{sprint_id}/transactions", response_model=list[BudgetTransactionResponse])
@reads
async def list_transactions(
    sprint_id: str,
    current_user: CurrentUser,
    skip: SkipParam = 0,
    limit: LimitParam = 100,
) -> list[BudgetTransactionResponse]:
    """List budget transactions for a sprint.

    Returns the audit trail of effort spent against this sprint.
    Transactions are created when issues are marked as done.
    """

    sprint, project = await visible_sprint(current_user, sprint_id)

    transactions = await OxydeBudgetTransaction.objects.filter(
        sprint_id=sprint_id
    ).order_by("-created_at").offset(skip).limit(limit).all()
    return await fill_principals([BudgetTransactionResponse.model_validate(t) for t in transactions])
