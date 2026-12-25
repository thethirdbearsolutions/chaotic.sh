"""Ritual API routes."""
import logging

from chaotic_mcp_tools.limbo import who_may_answer
from chaotic_mcp_tools.owners import name_of
from fastapi import APIRouter, HTTPException, status
from app.auth.access import reads, writes
from app.auth.authorize import authorize
from app.auth.field_actions import Need
from app.api.paging import LimitParam, SkipParam
from app.api.idempotency import IdempotentRoute, idempotent
from app.api.deps import CurrentUser, PersonSignedIn
from app.api.visibility import (
    visible_issue, visible_project, visible_ritual, visible_ritual_group,
)
from app.schemas.ritual import (
    _coerce_enum,
    RitualCreate,
    RitualUpdate,
    RitualResponse,
    RitualAttestationCreate,
    RitualAnsweredResponse,
    RitualAttestationResponse,
    RitualAttestationHistoryItem,
    LimboStatusResponse,
    PendingRitualResponse,
    CompletedRitualResponse,
    TicketRitualsStatusResponse,
    RitualGroupCreate,
    RitualGroupUpdate,
    RitualGroupResponse,
    PendingGateIssueResponse,
    PendingApprovalIssueResponse,
    LimboClearedResponse,
    TicketLimboClearedResponse,
    RitualApproveCreate,
    RitualRejectCreate,
    RitualRejectionResponse,
    RitualClaimCreate,
    RitualClaimResponse,
    RitualClaimedResponse,
    RitualReleasedResponse,
)
from app.oxyde_models.issue import OxydeIssue
from app.oxyde_models.ritual import OxydeRitualRejection
from app.services.ritual_service import (
    PersonRequiredError,
    NothingToRejectError,
    RitualAlreadyResolvedError,
    RitualNotApplicableError,
    RitualService,
)
from app.services import ritual_claims, room_service, waiting_move
from app.services.team_service import TeamService
from app.services.sprint_service import SprintService
from app.enums import ApprovalMode, RitualTrigger
from app.services.principals import fill_principals, load_principals
from app.services.owner_review import who_answers
from app.websocket import broadcast_attestation_event

# Idempotency-Key on the app's writes (CHT-1621): the @idempotent routes.
router = APIRouter(route_class=IdempotentRoute)
logger = logging.getLogger(__name__)


def _attestation_response(att) -> RitualAttestationResponse:
    """The attestation without its principals; ``fill_principals`` sets
    attester/approver and their names, once for a whole response."""
    return RitualAttestationResponse(
        id=att.id,
        ritual_id=att.ritual_id,
        sprint_id=att.sprint_id,
        issue_id=att.issue_id,
        attested_by=att.attested_by,
        attested_at=att.attested_at,
        note=att.note,
        artifact_ref=att.artifact_ref,
        approved_by=att.approved_by,
        approved_at=att.approved_at,
        approval_note=att.approval_note,
        claimed_unapproved_at=att.claimed_unapproved_at,
    )


def _claim_response(claim) -> RitualClaimResponse:
    return RitualClaimResponse(user_id=claim.user_id, expires_at=claim.expires_at)


async def _held(e: ritual_claims.RitualHeldError) -> HTTPException:
    """Somebody else is answering this ritual, or you no longer are."""
    claim = await fill_principals(_claim_response(e.claim)) if e.claim else None
    return HTTPException(status.HTTP_409_CONFLICT, {
        "error_code": "ritual_held" if claim else "ritual_not_held", "message": str(e), "ritual_id": e.ritual.id,
        "claim": claim.model_dump(mode="json") if claim else None,
    })


async def _answered_response(att, warnings: list[str]) -> RitualAnsweredResponse:
    """The attestation an answer left, with its principals loaded
    (CHT-1500; two queries for attester and approver together) and what
    the answer should have set going and did not."""
    return RitualAnsweredResponse(
        **(await fill_principals(_attestation_response(att))).model_dump(), warnings=warnings,
    )


async def _say_who_answers(response: RitualAttestationResponse, ritual, issue) -> None:
    """Whom an attestation waits for, where owners may answer (CHT-2456)."""
    if ritual.owner_review and not response.approved_at:
        answers = await who_answers(issue, ritual, attested_by=response.attested_by)
        response.asked = [name_of(o.model_dump()) for o in answers.owners]
        response.no_owner_because = answers.why_nobody


async def pending_ritual_responses(issue_id: str | None, rituals) -> list[PendingRitualResponse]:
    """One PendingRitualResponse per ritual, with its attestation state for
    `issue_id` (None when the issue does not exist yet, e.g. a create
    refused as in_progress/done). The same rows get_pending_ticket_rituals
    returns; the claim/close refusal payloads in app/api/issues.py reuse
    them so a caller can tell "attest this" from "attested, awaiting a
    human" from the 409 alone (CHT-1360)."""
    ritual_service = RitualService()
    rows = []
    for ritual in rituals:
        att = await ritual_service.get_issue_attestation(ritual.id, issue_id) if issue_id else None
        rejection = await ritual_service.latest_rejection(ritual.id, issue_id) if issue_id else None
        rows.append(PendingRitualResponse(
            id=ritual.id,
            name=ritual.name,
            prompt=ritual.prompt,
            trigger=ritual.trigger,
            approval_mode=ritual.approval_mode,
            note_required=ritual.note_required,
            artifact=ritual.artifact,
            claim_before_approval=ritual.claim_before_approval,
            conditions=ritual.conditions,
            attestation=_attestation_response(att) if att else None,
            last_rejection=_rejection_response(rejection, ritual) if rejection else None,
        ))
        if att and ritual.owner_review:
            await _say_who_answers(rows[-1].attestation, ritual, await OxydeIssue.objects.get(id=issue_id))
    return await fill_principals(rows)


async def pending_sprint_ritual_responses(
    sprint_id: str | None, rituals, *, fill: bool = True,
) -> list[PendingRitualResponse]:
    """One PendingRitualResponse per sprint ritual, with its attestation
    for `sprint_id` (none when it is None). The rows GET /rituals/limbo
    returns; the sprint-limbo refusal of a claim or close reuses them, so
    a blocked caller sees each ritual's approval_mode, artifact and
    attestation in the 409 itself (CHT-1422). ``fill=False`` leaves the
    principals for a caller that fills several lists at once."""
    ritual_service = RitualService()
    claims = await ritual_claims.of_sprint(sprint_id) if sprint_id else {}
    rows = []
    for ritual in rituals:
        att = await ritual_service.get_attestation(ritual.id, sprint_id) if sprint_id else None
        rows.append(PendingRitualResponse(
            id=ritual.id,
            name=ritual.name,
            prompt=ritual.prompt,
            trigger=ritual.trigger,
            approval_mode=ritual.approval_mode,
            who_may_answer=who_may_answer(ritual.approval_mode.value),
            note_required=ritual.note_required,
            artifact=ritual.artifact,
            conditions=ritual.conditions,
            attestation=_attestation_response(att) if att else None,
            claim=_claim_response(claims[ritual.id]) if ritual.id in claims and not att else None,
        ))
    return await fill_principals(rows) if fill else rows


@writes("ritual.configure", "sprint.modify")
async def create_ritual(
    project_id: str,
    ritual_in: RitualCreate,
    current_user: CurrentUser,
    by_person: PersonSignedIn,
) -> RitualResponse:
    """Create a new ritual for a project.

    Not directly routed here (CHT-1223): canonical route is the
    path-nested ``POST /projects/{project_id}/rituals`` in nested.py.
    """
    team_service = TeamService()
    ritual_service = RitualService()

    project = await visible_project(current_user, project_id)
    await authorize("ritual.configure", project)

    if not await team_service.is_team_admin(project.team_id, current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can create rituals",
        )

    try:
        ritual = await ritual_service.create(ritual_in, project_id, by_person=by_person)
        return RitualResponse.model_validate(ritual)
    except PersonRequiredError as e:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"error_code": "human_session_required", "message": str(e)},
        )
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )


@reads
async def list_rituals(
    project_id: str,
    current_user: CurrentUser,
    include_inactive: bool = False,
    skip: SkipParam = 0,
    limit: LimitParam = 1000,
) -> list[RitualResponse]:
    """List rituals for a project.

    Not directly routed here (CHT-1223): canonical route is the
    path-nested ``GET /projects/{project_id}/rituals`` in nested.py.
    """
    ritual_service = RitualService()

    await visible_project(current_user, project_id)

    rituals = await ritual_service.list_by_project(project_id, include_inactive=include_inactive)
    return [RitualResponse.model_validate(r) for r in rituals[skip:skip + limit]]


@router.get("/history", response_model=list[RitualAttestationHistoryItem])
@reads
async def list_attestation_history(
    project_id: str,
    current_user: CurrentUser,
    skip: SkipParam = 0,
    limit: LimitParam = 50,
):
    """List attestation history for a project."""
    ritual_service = RitualService()

    await visible_project(current_user, project_id)

    rows = await ritual_service.list_attestation_history(project_id, skip, limit)

    return await fill_principals([
        _rejection_history_item(att) if isinstance(att, OxydeRitualRejection) else RitualAttestationHistoryItem(
            id=att.id,
            ritual_name=att.ritual.name if att.ritual else "Unknown",
            ritual_trigger=(att.ritual.trigger.value if isinstance(att.ritual.trigger, RitualTrigger) else RitualTrigger[att.ritual.trigger].value) if att.ritual else "unknown",
            approval_mode=(att.ritual.approval_mode.value if isinstance(att.ritual.approval_mode, ApprovalMode) else ApprovalMode[att.ritual.approval_mode].value) if att.ritual else "unknown",
            sprint_id=att.sprint_id,
            sprint_name=att.sprint.name if att.sprint else None,
            issue_id=att.issue_id,
            issue_identifier=att.issue.identifier if att.issue else None,
            attested_by_name=att.attester.name if att.attester else "Unknown",
            attested_at=att.attested_at,
            note=att.note,
            approved_by_name=att.approver.name if att.approver else None,
            approved_at=att.approved_at,
            approval_note=att.approval_note,
            attested_by=att.attested_by,
            approved_by=att.approved_by,
        )
        for att in rows
    ])


def _rejection_history_item(rej) -> RitualAttestationHistoryItem:
    """A rejection as a history row (CHT-1606): what was sent back (the
    attestation, or for a GATE the request), and who rejected it and why."""
    ritual = rej.ritual
    return RitualAttestationHistoryItem(
        id=rej.id,
        ritual_name=ritual.name if ritual else "Unknown",
        # A joined row may carry the stored name rather than the member,
        # as the attestation rows above allow for.
        ritual_trigger=_coerce_enum(RitualTrigger, ritual.trigger).value if ritual else "unknown",
        approval_mode=_coerce_enum(ApprovalMode, ritual.approval_mode).value if ritual else "unknown",
        issue_id=rej.issue_id,
        issue_identifier=rej.issue.identifier if rej.issue else None,
        attested_by_name=rej.attester.name if rej.attester else "Unknown",
        attested_at=rej.attested_at or rej.rejected_at,
        note=rej.attestation_note,
        attested_by=rej.attested_by_id,
        rejected_by=rej.rejected_by_id,
        rejected_by_name=rej.rejecter.name if rej.rejecter else None,
        rejected_at=rej.rejected_at,
        rejection_note=rej.note,
    )


@router.get("/limbo", response_model=LimboStatusResponse)
@reads
async def get_limbo_status(
    project_id: str,
    current_user: CurrentUser,
) -> LimboStatusResponse:
    """Check if project is in limbo and get pending rituals."""
    ritual_service = RitualService()

    await visible_project(current_user, project_id)

    in_limbo, limbo_sprint, pending = await ritual_service.check_limbo(project_id)

    pending_responses = await pending_sprint_ritual_responses(
        limbo_sprint.id if limbo_sprint else None, pending, fill=False,
    )

    # Get completed rituals with attestation details
    all_rituals = await ritual_service.list_by_project(project_id)

    sprint_rituals = [r for r in all_rituals if r.trigger == RitualTrigger.EVERY_SPRINT]
    pending_ids = {r.id for r in pending}
    completed_rituals = [r for r in sprint_rituals if r.id not in pending_ids]

    completed_responses = []
    for ritual in completed_rituals:
        if limbo_sprint:
            att = await ritual_service.get_attestation(ritual.id, limbo_sprint.id)
            if att:
                completed_responses.append(CompletedRitualResponse(
                    id=ritual.id,
                    project_id=ritual.project_id,
                    name=ritual.name,
                    prompt=ritual.prompt,
                    trigger=ritual.trigger,
                    approval_mode=ritual.approval_mode,
                    created_at=ritual.created_at,
                    updated_at=ritual.updated_at,
                    attestation=_attestation_response(att),
                ))

    await fill_principals([pending_responses, completed_responses])
    return LimboStatusResponse(
        in_limbo=in_limbo,
        sprint_id=limbo_sprint.id if limbo_sprint else None,
        room_id=await room_service.of_limbo(limbo_sprint.id if limbo_sprint else None),
        pending_rituals=pending_responses,
        completed_rituals=completed_responses,
    )


@router.get("/pending-gates", response_model=list[PendingGateIssueResponse])
@reads
async def get_issues_with_pending_gates(
    project_id: str,
    current_user: CurrentUser,
):
    """Get all issues with pending GATE rituals."""
    ritual_service = RitualService()

    await visible_project(current_user, project_id)

    issues = await ritual_service.get_issues_with_pending_gates(project_id)
    return [PendingGateIssueResponse(**issue) for issue in issues]


@router.get("/pending-approvals", response_model=list[PendingApprovalIssueResponse])
@reads
async def get_issues_with_pending_approvals(
    project_id: str,
    current_user: CurrentUser,
):
    """Get all issues with pending approvals (GATE + REVIEW rituals)."""
    ritual_service = RitualService()

    await visible_project(current_user, project_id)

    issues = await ritual_service.get_issues_with_pending_approvals(project_id)
    return [PendingApprovalIssueResponse(**issue) for issue in issues]


@router.post("/force-clear-limbo", response_model=LimboClearedResponse, status_code=status.HTTP_200_OK)
@writes("ritual.override", "sprint.modify")
async def force_clear_limbo(
    project_id: str,
    current_user: CurrentUser,
):
    """Force-clear limbo without completing rituals (admin only)."""
    team_service = TeamService()
    ritual_service = RitualService()
    sprint_service = SprintService()

    project = await visible_project(current_user, project_id)
    await authorize([Need("ritual.override"), Need("sprint.modify")], project)

    is_admin = await team_service.is_team_admin(project.team_id, current_user.id)
    if not is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can force-clear limbo",
        )

    in_limbo, limbo_sprint, _ = await ritual_service.check_limbo(project_id)
    if not in_limbo or not limbo_sprint:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Project is not in limbo",
        )

    await sprint_service.complete_limbo(limbo_sprint)

    new_active = await sprint_service.get_current_sprint(project_id)

    return {
        "message": "Limbo cleared successfully",
        "next_sprint_name": new_active.name if new_active else None,
    }


@router.post("/force-clear-ticket-limbo", response_model=TicketLimboClearedResponse, status_code=status.HTTP_200_OK)
@writes("ritual.override")
async def force_clear_ticket_limbo(
    issue_id: str,
    current_user: CurrentUser,
):
    """Force-clear ticket-level limbo for a specific issue (admin only)."""
    team_service = TeamService()

    # Visible (else 404, as if missing), then admin (403) (CHT-1785).
    issue, project = await visible_issue(current_user, issue_id)
    await authorize("ritual.override", issue)

    is_admin = await team_service.is_team_admin(project.team_id, current_user.id)
    if not is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can force-clear limbo",
        )

    cleared = await waiting_move.force_clear(issue, current_user.id)
    if not cleared:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Issue has no pending ticket limbo",
        )

    return {
        "message": f"Cleared {cleared} ticket limbo record(s)",
        "cleared_count": cleared,
    }


@router.get("/issue/{issue_id}/pending", response_model=TicketRitualsStatusResponse)
@reads
async def get_pending_ticket_rituals(
    issue_id: str,
    current_user: CurrentUser,
) -> TicketRitualsStatusResponse:
    """Get pending ticket-level rituals (both close and claim) for an issue."""
    ritual_service = RitualService()

    issue, project = await visible_issue(current_user, issue_id)

    close_rituals = await ritual_service.get_pending_ticket_rituals(issue.project_id, issue_id)
    claim_rituals = await ritual_service.get_pending_claim_rituals(issue.project_id, issue_id)
    pending = close_rituals + claim_rituals

    pending_responses = await pending_ritual_responses(issue_id, pending)

    # Get completed rituals
    all_rituals = await ritual_service.list_by_project(issue.project_id)

    ticket_triggers = {RitualTrigger.TICKET_CLOSE, RitualTrigger.TICKET_CLAIM}
    ticket_rituals = [r for r in all_rituals if r.trigger in ticket_triggers]
    pending_ids = {r.id for r in pending}
    completed_rituals = [r for r in ticket_rituals if r.id not in pending_ids]

    completed_responses = []
    for ritual in completed_rituals:
        att = await ritual_service.get_issue_attestation(ritual.id, issue_id)
        if att:
            completed_responses.append(CompletedRitualResponse(
                id=ritual.id,
                project_id=ritual.project_id,
                name=ritual.name,
                prompt=ritual.prompt,
                trigger=ritual.trigger,
                approval_mode=ritual.approval_mode,
                created_at=ritual.created_at,
                updated_at=ritual.updated_at,
                attestation=_attestation_response(att),
            ))

    await fill_principals(completed_responses)
    return TicketRitualsStatusResponse(
        issue_id=issue_id,
        pending_rituals=pending_responses,
        completed_rituals=completed_responses,
    )


@router.post("/{ritual_id}/attest-issue/{issue_id}", response_model=RitualAnsweredResponse)
@writes("ritual.attest", "issue.update_status", "issue.close", "issue.assign", "issue.lease")
@idempotent
async def attest_ritual_for_issue(
    ritual_id: str,
    issue_id: str,
    attestation_in: RitualAttestationCreate,
    current_user: CurrentUser,
) -> RitualAnsweredResponse:
    """Attest to a ticket-close ritual for an issue."""
    ritual_service = RitualService()

    # Each answers like a missing row when the caller cannot see it (CHT-1785).
    ritual, _ritual_project = await visible_ritual(current_user, ritual_id)
    issue, project = await visible_issue(current_user, issue_id)
    await authorize("ritual.attest", issue)

    if ritual.project_id != issue.project_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ritual does not belong to this issue's project",
        )

    ticket_triggers = {RitualTrigger.TICKET_CLOSE, RitualTrigger.TICKET_CLAIM}
    if ritual.trigger not in ticket_triggers:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ritual is not a ticket-level ritual (must be TICKET_CLOSE or TICKET_CLAIM)",
        )

    # Whether it applies at all comes first (PR #685 review): asking for a
    # note, or a human, for a ritual this ticket never needed sends an
    # agent off to do work that counts for nothing.
    try:
        await ritual_service.check_applies(ritual, issue)
    except RitualNotApplicableError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error_code": e.error_code, "message": str(e)},
        )

    if ritual.approval_mode == ApprovalMode.GATE:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Ritual '{ritual.name}' requires human completion (gate mode). Use the complete endpoint.",
        )

    if ritual.note_required and not (attestation_in.note and attestation_in.note.strip()):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Attestation requires a note. This ritual asks: \"{ritual.prompt}\"",
        )

    warnings: list[str] = []
    try:
        # CHT-1200: attest_for_issue() itself broadcasts 'ritual_attested'
        # (CHT-1187 moved this into the service layer so internal callers
        # are observable too) -- an API-layer 'attested' broadcast here
        # would double-fire for every HTTP attest. Do not re-add one.
        attestation = await ritual_service.attest_for_issue(
            ritual=ritual,
            issue_id=issue_id,
            user_id=current_user.id,
            note=attestation_in.note,
            document_id=attestation_in.document_id,
            url=attestation_in.url,
            warnings=warnings,
        )
    except RitualNotApplicableError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error_code": e.error_code, "message": str(e)},
        )
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )

    response = await _answered_response(attestation, warnings)
    await _say_who_answers(response, ritual, issue)
    return response


@router.post("/{ritual_id}/complete-issue/{issue_id}", response_model=RitualAnsweredResponse)
@writes("ritual.approve", "issue.update_status", "issue.close", "issue.assign", "issue.lease")
@idempotent
async def complete_gate_ritual_for_issue(
    ritual_id: str,
    issue_id: str,
    attestation_in: RitualAttestationCreate,
    current_user: CurrentUser,
) -> RitualAnsweredResponse:
    """Complete a GATE mode ticket-close ritual (human-only)."""
    ritual_service = RitualService()
    team_service = TeamService()

    # Visible first, each answering like a missing row when the caller
    # cannot see it; then the admin rule, a 403 (CHT-1785).
    ritual, _ritual_project = await visible_ritual(current_user, ritual_id)
    issue, project = await visible_issue(current_user, issue_id)
    await authorize("ritual.approve", issue)

    if not await team_service.is_team_admin(project.team_id, current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can complete GATE mode rituals",
        )

    if current_user.is_agent:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="GATE rituals require human completion. Agent users cannot complete GATE mode rituals.",
        )

    ticket_triggers = {RitualTrigger.TICKET_CLOSE, RitualTrigger.TICKET_CLAIM}
    if ritual.trigger not in ticket_triggers:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ritual is not a ticket-level ritual (must be TICKET_CLOSE or TICKET_CLAIM)",
        )

    if ritual.project_id != issue.project_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ritual does not belong to this issue's project",
        )

    if ritual.approval_mode != ApprovalMode.GATE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Ritual '{ritual.name}' is not a GATE mode ritual. Use 'chaotic ritual attest' instead.",
        )

    warnings: list[str] = []
    try:
        attestation = await ritual_service.complete_gate_ritual_for_issue(
            ritual=ritual,
            issue_id=issue_id,
            user_id=current_user.id,
            note=attestation_in.note,
            document_id=attestation_in.document_id,
            url=attestation_in.url,
            warnings=warnings,
        )
    except RitualNotApplicableError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error_code": e.error_code, "message": str(e)},
        )
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )

    try:
        await broadcast_attestation_event(
            project.team_id, "completed",
            {"ritual_id": ritual_id, "issue_id": issue_id},
            project_id=project.id,
        )
    except Exception:
        pass

    return await _answered_response(attestation, warnings)


async def _ritual_decider(ritual_id: str, issue_id: str, current_user, verb: str):
    """The checks approve and reject share (CHT-1606), so the two can
    never drift apart: the ritual, issue and project exist, the caller is
    a team admin and a human, or an owner the ritual lets answer
    (CHT-2456), and the ritual is a ticket-level ritual of the issue's
    project. Returns (ritual, attestation), the latter only to approve."""
    team_service = TeamService()

    # Visible first, each answering like a missing row when the caller
    # cannot see it; then the admin rule, a 403 (CHT-1785).
    ritual, _ritual_project = await visible_ritual(current_user, ritual_id)
    issue, project = await visible_issue(current_user, issue_id)
    await authorize("ritual.approve", issue)

    is_admin = await team_service.is_team_admin(project.team_id, current_user.id)
    owner_may = (
        ritual.owner_review and ritual.project_id == issue.project_id
        and (current_user.is_agent or not is_admin)
    )
    # What is decided is what was checked: approving takes this row and no
    # later one, which its approver may have written.
    attestation = None
    if owner_may or verb == "approve":
        attestation = await RitualService().get_issue_attestation(ritual.id, issue.id)
    if owner_may:
        await _check_owner_answers(ritual, attestation, issue, current_user, verb)

    if not owner_may and not is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Only admins can {verb} attestations",
        )

    if not owner_may and current_user.is_agent:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Agents cannot {verb} attestations. A human admin must {verb}.",
        )

    if ritual.project_id != issue.project_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ritual does not belong to this issue's project",
        )

    ticket_triggers = {RitualTrigger.TICKET_CLOSE, RitualTrigger.TICKET_CLAIM}
    if ritual.trigger not in ticket_triggers:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ritual is not a ticket-level ritual (must be TICKET_CLOSE or TICKET_CLAIM)",
        )

    return ritual, attestation


async def _check_owner_answers(ritual, attestation, issue, current_user, verb: str) -> None:
    """403 unless ``current_user`` is who the ritual falls to (CHT-2456)."""
    answers = await who_answers(issue, ritual, attested_by=attestation.attested_by if attestation else None)
    if any(o.user_id == current_user.id for o in answers.owners):
        return
    names = " or ".join(name_of(o.model_dump()) for o in answers.owners)
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail=(
            f"{names} can {verb} this, or a team admin. It is never answered by whoever did the work."
            if names else f"Only a team admin can {verb} this: {answers.why_nobody}."
        ),
    )


async def _already_resolved(resolution: str, resolved_by: str | None, resolved_at) -> HTTPException:
    """The 409 for approving or rejecting a gate/review someone already
    decided (CHT-1606): who decided it and when, so a client acting on a
    stale notification can say so instead of failing blankly."""
    principals = await load_principals([resolved_by])
    who = principals.get(resolved_by) if resolved_by else None
    when = resolved_at.isoformat() if resolved_at else None
    by = f" by {who.name}" if who else ""
    at = f" at {when}" if when else ""
    return HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail={
            "error_code": "ritual_already_resolved",
            "message": f"Already {resolution}{by}{at}.",
            "resolution": resolution,
            "resolved_by": resolved_by,
            "resolved_by_name": who.name if who else None,
            "resolved_at": when,
        },
    )


@router.post("/{ritual_id}/approve-issue/{issue_id}", response_model=RitualAnsweredResponse)
@writes("ritual.approve", "issue.update_status", "issue.close", "issue.assign", "issue.lease")
@idempotent
async def approve_issue_attestation(
    ritual_id: str,
    issue_id: str,
    current_user: CurrentUser,
    approve_in: RitualApproveCreate | None = None,
) -> RitualAnsweredResponse:
    """Approve a ticket-level ritual attestation (for REVIEW mode),
    optionally with a note (CHT-2359).

    The note changes nothing about what the approval does. It is kept
    with the attestation (``approval_note``), shown in the issue's
    activity, and reaches the attester (and an agent's owner) in the
    inbox.
    """
    ritual_service = RitualService()
    ritual, attestation = await _ritual_decider(ritual_id, issue_id, current_user, "approve")

    if ritual.approval_mode != ApprovalMode.REVIEW:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Ritual '{ritual.name}' is not a REVIEW mode ritual. Only REVIEW mode attestations need approval.",
        )

    if not attestation:
        rejected = await ritual_service.outstanding_rejection(ritual.id, issue_id)
        if rejected:
            raise await _already_resolved("rejected", rejected.rejected_by_id, rejected.rejected_at)
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No attestation found for this ritual",
        )

    if attestation.approved_at:
        raise await _already_resolved("approved", attestation.approved_by, attestation.approved_at)

    warnings: list[str] = []
    try:
        # Same duplicate-broadcast shape as CHT-1200 (attest): approve_for_issue()
        # already broadcasts 'ritual_approved' internally, so an API-layer
        # 'approved' broadcast here would double-fire for every HTTP approve.
        attestation = await ritual_service.approve_for_issue(
            attestation, current_user.id, note=approve_in.note if approve_in else None,
            warnings=warnings,
        )
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )

    return await _answered_response(attestation, warnings)


async def _build_rejection_response(rejection, ritual) -> RitualRejectionResponse:
    """One rejection with its principals loaded."""
    return await fill_principals(_rejection_response(rejection, ritual))


def _rejection_response(rejection, ritual) -> RitualRejectionResponse:
    return RitualRejectionResponse(
        id=rejection.id,
        ritual_id=rejection.ritual_id,
        issue_id=rejection.issue_id,
        approval_mode=ritual.approval_mode,
        attested_by=rejection.attested_by_id,
        attested_at=rejection.attested_at,
        attestation_note=rejection.attestation_note,
        artifact_ref=rejection.artifact_ref,
        rejected_by=rejection.rejected_by_id,
        rejected_at=rejection.rejected_at,
        note=rejection.note,
        superseded_at=rejection.superseded_at,
    )


@router.post("/{ritual_id}/reject-issue/{issue_id}", response_model=RitualRejectionResponse)
@writes("ritual.approve", "issue.update_status", "issue.assign", "issue.lease")
@idempotent
async def reject_issue_attestation(
    ritual_id: str,
    issue_id: str,
    reject_in: RitualRejectCreate,
    current_user: CurrentUser,
) -> RitualRejectionResponse:
    """Reject a ticket-level GATE request or REVIEW attestation, with a
    required reason (CHT-1606). Same permission as approve: a human team
    admin, or on a REVIEW ritual that says so an owner (CHT-2456).

    The gate stays pending. The ticket does not move, unless it was
    claimed ahead of this review (CHT-1379): then the claim is undone and
    it goes back to todo, unassigned. A REVIEW attestation is withdrawn,
    so the agent attests again; a GATE request
    stays open until the requester asks again. The reason reaches the
    attester (and its owner) in the inbox, the issue's activity, and the
    ritual's pending view. 409 when it was already approved or rejected,
    404 when nothing is waiting.
    """
    ritual, _attestation = await _ritual_decider(ritual_id, issue_id, current_user, "reject")

    if ritual.approval_mode not in (ApprovalMode.GATE, ApprovalMode.REVIEW):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Ritual '{ritual.name}' is not a GATE or REVIEW mode ritual. Only those wait on a human.",
        )

    try:
        rejection = await RitualService().reject_for_issue(
            ritual, issue_id, current_user.id, reject_in.note,
        )
    except RitualAlreadyResolvedError as e:
        raise await _already_resolved(e.resolution, e.resolved_by, e.resolved_at)
    except NothingToRejectError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

    return await _build_rejection_response(rejection, ritual)


# ============================================================================
# Ritual Group Endpoints
# ============================================================================


def _group_response(group) -> RitualGroupResponse:
    """RitualGroupResponse for a group row that carries its active members
    (`group.rituals`, attached by the service's group loaders)."""
    response = RitualGroupResponse.model_validate(group)
    response.triggers = sorted({r.trigger.value for r in getattr(group, "rituals", None) or []})
    return response


@router.post("/groups", response_model=RitualGroupResponse, status_code=status.HTTP_201_CREATED)
@writes("ritual.configure")
async def create_ritual_group(
    project_id: str,
    group_in: RitualGroupCreate,
    current_user: CurrentUser,
):
    """Create a new ritual group for a project."""
    team_service = TeamService()
    ritual_service = RitualService()

    project = await visible_project(current_user, project_id)
    await authorize("ritual.configure", project)

    if not await team_service.is_team_admin(project.team_id, current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can create ritual groups",
        )

    try:
        group = await ritual_service.create_group(group_in, project_id)
        return _group_response(group)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )


@router.get("/groups", response_model=list[RitualGroupResponse])
@reads
async def list_ritual_groups(
    project_id: str,
    current_user: CurrentUser,
    skip: SkipParam = 0,
    limit: LimitParam = 1000,
):
    """List ritual groups for a project."""
    ritual_service = RitualService()

    await visible_project(current_user, project_id)

    groups = await ritual_service.list_groups_by_project(project_id)
    return [_group_response(g) for g in groups[skip:skip + limit]]


@router.get("/groups/{group_id}", response_model=RitualGroupResponse)
@reads
async def get_ritual_group(
    group_id: str,
    current_user: CurrentUser,
):
    """Get a ritual group by ID."""

    group, project = await visible_ritual_group(current_user, group_id)

    return _group_response(group)


@router.patch("/groups/{group_id}", response_model=RitualGroupResponse)
@writes("ritual.configure", "sprint.modify")
async def update_ritual_group(
    group_id: str,
    group_in: RitualGroupUpdate,
    current_user: CurrentUser,
):
    """Update a ritual group."""
    ritual_service = RitualService()
    team_service = TeamService()

    # Visible (else 404, as if missing), then admin (403) (CHT-1785).
    group, project = await visible_ritual_group(current_user, group_id)
    await authorize("ritual.configure", group)

    if not await team_service.is_team_admin(project.team_id, current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can update ritual groups",
        )

    group = await ritual_service.update_group(group, group_in)
    return _group_response(group)


@router.delete("/groups/{group_id}", status_code=status.HTTP_204_NO_CONTENT)
@writes("ritual.configure", "sprint.modify")
async def delete_ritual_group(
    group_id: str,
    current_user: CurrentUser,
):
    """Delete a ritual group."""
    ritual_service = RitualService()
    team_service = TeamService()

    # Visible (else 404, as if missing), then admin (403) (CHT-1785).
    group, project = await visible_ritual_group(current_user, group_id)
    await authorize("ritual.configure", group)

    if not await team_service.is_team_admin(project.team_id, current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can delete ritual groups",
        )

    await ritual_service.delete_group(group)


# ============================================================================
# Individual Ritual Endpoints (parameterized routes)
# ============================================================================


@router.get("/{ritual_id}", response_model=RitualResponse)
@reads
async def get_ritual(
    ritual_id: str,
    current_user: CurrentUser,
):
    """Get ritual by ID."""

    ritual, project = await visible_ritual(current_user, ritual_id)

    return ritual


@router.patch("/{ritual_id}", response_model=RitualResponse)
@writes("ritual.configure", "sprint.modify")
async def update_ritual(
    ritual_id: str,
    ritual_in: RitualUpdate,
    current_user: CurrentUser,
    by_person: PersonSignedIn,
):
    """Update a ritual."""
    ritual_service = RitualService()
    team_service = TeamService()

    # Visible (else 404, as if missing), then admin (403) (CHT-1785).
    ritual, project = await visible_ritual(current_user, ritual_id, include_inactive=True)
    await authorize("ritual.configure", ritual)

    if not await team_service.is_team_admin(project.team_id, current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can update rituals",
        )

    try:
        ritual = await ritual_service.update(ritual, ritual_in, by_person=by_person)
    except PersonRequiredError as e:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"error_code": "human_session_required", "message": str(e)},
        )
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )
    return ritual


@router.delete("/{ritual_id}", status_code=status.HTTP_204_NO_CONTENT)
@writes("ritual.configure", "sprint.modify")
async def delete_ritual(
    ritual_id: str,
    current_user: CurrentUser,
    by_person: PersonSignedIn,
):
    """Delete a ritual. While tickets claimed ahead of its review wait for
    it, only a person signed in to the web app can."""
    ritual_service = RitualService()
    team_service = TeamService()

    # Visible (else 404, as if missing), then admin (403) (CHT-1785).
    ritual, project = await visible_ritual(current_user, ritual_id)
    await authorize("ritual.configure", ritual)

    if not await team_service.is_team_admin(project.team_id, current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can delete rituals",
        )

    project_id = ritual.project_id

    try:
        await ritual_service.delete(ritual, deleted_by_id=current_user.id, by_person=by_person)
    except PersonRequiredError as e:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"error_code": "human_session_required", "message": str(e)},
        )

    await ritual_service.maybe_clear_limbo_for_project(project_id)


@router.post("/{ritual_id}/attest", response_model=RitualAnsweredResponse)
@writes("ritual.attest", "sprint.modify")
@idempotent
async def attest_ritual(
    ritual_id: str,
    attestation_in: RitualAttestationCreate,
    current_user: CurrentUser,
    project_id: str | None = None,
) -> RitualAnsweredResponse:
    """Attest to a ritual for the current limbo sprint.

    ``project_id`` is optional (CHT-1223): the ritual-scoped variants of
    this action (attest-issue/complete-issue) already derive project
    scope from the ritual/issue rather than requiring a redundant query
    param, and ``ritual.project_id`` is the same value this endpoint
    validates ``project_id`` against immediately below -- so it's safe
    to fall back to it when omitted. Existing callers that still pass
    ``?project_id=`` keep working unchanged.
    """
    ritual_service = RitualService()

    # Visible first, each answering like a missing row when the caller
    # cannot see it (CHT-1785).
    ritual, _ritual_project = await visible_ritual(current_user, ritual_id)
    await authorize("ritual.attest", ritual)

    resolved_project_id = project_id if project_id is not None else ritual.project_id

    await visible_project(current_user, resolved_project_id)


    in_limbo, limbo_sprint, _ = await ritual_service.check_limbo(resolved_project_id)
    if not in_limbo or not limbo_sprint:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "Project is not in limbo. Sprint-level rituals (EVERY_SPRINT) "
                "are only attestable after the sprint has been closed -- run "
                "`chaotic sprint close` first to enter limbo, then attest. "
                "(CHT-1276: this order is intentional -- see docs/VISION.md.)"
            ),
        )

    if ritual.project_id != resolved_project_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ritual does not belong to this project",
        )

    if ritual.trigger != RitualTrigger.EVERY_SPRINT:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ritual is not a sprint-level ritual (must be EVERY_SPRINT)",
        )

    if ritual.approval_mode == ApprovalMode.GATE:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Ritual '{ritual.name}' requires human completion (gate mode). Use the complete endpoint.",
        )

    if ritual.note_required and not (attestation_in.note and attestation_in.note.strip()):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Attestation requires a note. This ritual asks: \"{ritual.prompt}\"",
        )

    warnings: list[str] = []
    try:
        attestation = await ritual_service.attest(
            ritual=ritual,
            sprint_id=limbo_sprint.id,
            user_id=current_user.id,
            note=attestation_in.note,
            document_id=attestation_in.document_id,
            url=attestation_in.url,
            warnings=warnings,
        )
    except ritual_claims.RitualHeldError as e:
        raise await _held(e) from e
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )
    # Outside the try: pydantic's ValidationError is a ValueError, and a
    # schema-construction failure is a server bug, not a 400.
    return await _answered_response(attestation, warnings)


async def _may_answer(ritual) -> None:
    """The caller's policy. That a gate takes a person who is an admin,
    `ritual_claims` says."""
    await authorize("ritual.approve" if ritual.approval_mode == ApprovalMode.GATE else "ritual.attest", ritual)


@router.post("/{ritual_id}/claim", response_model=RitualClaimedResponse)
@writes("ritual.attest", "ritual.approve")
@idempotent
async def claim_ritual(ritual_id: str, claim_in: RitualClaimCreate, current_user: CurrentUser) -> RitualClaimedResponse:
    """Say that you are answering this ritual of the sprint in limbo, so
    that nobody else does. It holds for 30 minutes; claiming again renews
    it. While somebody holds it, an answer from anyone else is refused (409
    `ritual_held`). With `to`, hand the one you hold to a teammate. A ritual
    nobody holds can be answered without claiming it."""
    ritual, project = await visible_ritual(current_user, ritual_id)
    await _may_answer(ritual)
    try:
        claim, room_id = await ritual_claims.claim(ritual, project, current_user, claim_in.to)
    except ritual_claims.RitualHeldError as e:
        raise await _held(e) from e
    except ritual_claims.CannotClaim as e:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(e)) from e
    return await fill_principals(RitualClaimedResponse(
        user_id=claim.user_id, expires_at=claim.expires_at, room_id=room_id))


@router.delete("/{ritual_id}/claim", response_model=RitualReleasedResponse)
@writes("ritual.attest", "ritual.approve", "ritual.override")
async def release_ritual(
    ritual_id: str, current_user: CurrentUser, holder_id: str | None = None,
) -> RitualReleasedResponse:
    """Let go of a ritual you hold, so that anyone can take it. With
    `holder_id`, a team admin lets go of the claim that user holds."""
    ritual, project = await visible_ritual(current_user, ritual_id)
    if holder_id in (None, current_user.id):
        await _may_answer(ritual)
    else:
        await authorize("ritual.override", ritual)
        if not await TeamService().is_team_admin(project.team_id, current_user.id):
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Only admins can release somebody else's claim")
    return RitualReleasedResponse(released=await ritual_claims.release(ritual, current_user, holder_id))


@router.post("/{ritual_id}/approve", response_model=RitualAnsweredResponse)
@writes("ritual.approve", "sprint.modify")
@idempotent
async def approve_attestation(
    ritual_id: str,
    current_user: CurrentUser,
    project_id: str | None = None,
    approve_in: RitualApproveCreate | None = None,
) -> RitualAnsweredResponse:
    """Approve a sprint ritual's attestation (for REVIEW mode),
    optionally with a note (CHT-2359), which is kept with the attestation
    and reaches the attester (and an agent's owner) in the inbox.

    ``project_id`` is optional (CHT-1223) -- derived from the ritual when
    omitted, matching attest_ritual/complete_gate_ritual. Existing
    ``?project_id=`` callers keep working unchanged.
    """
    ritual_service = RitualService()
    team_service = TeamService()

    # Visible first, each answering like a missing row when the caller
    # cannot see it (CHT-1785).
    ritual, _ritual_project = await visible_ritual(current_user, ritual_id)
    await authorize("ritual.approve", ritual)

    resolved_project_id = project_id if project_id is not None else ritual.project_id

    project = await visible_project(current_user, resolved_project_id)

    if not await team_service.is_team_admin(project.team_id, current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can approve attestations",
        )

    if current_user.is_agent:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Agents cannot approve attestations. A human admin must approve.",
        )

    in_limbo, limbo_sprint, _ = await ritual_service.check_limbo(resolved_project_id)
    if not in_limbo or not limbo_sprint:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Project is not in limbo",
        )

    attestation = await ritual_service.get_attestation(ritual.id, limbo_sprint.id)
    if not attestation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No attestation found for this ritual",
        )

    if attestation.approved_at:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Attestation already approved",
        )

    warnings: list[str] = []
    try:
        attestation = await ritual_service.approve(
            attestation, current_user.id, note=approve_in.note if approve_in else None,
            warnings=warnings,
        )
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )
    return await _answered_response(attestation, warnings)


@router.post("/{ritual_id}/complete", response_model=RitualAnsweredResponse)
@writes("ritual.approve", "sprint.modify")
@idempotent
async def complete_gate_ritual(
    ritual_id: str,
    attestation_in: RitualAttestationCreate,
    current_user: CurrentUser,
    project_id: str | None = None,
) -> RitualAnsweredResponse:
    """Complete a GATE mode ritual (human-only).

    ``project_id`` is optional (CHT-1223) -- derived from the ritual when
    omitted, matching attest_ritual/approve_attestation. Existing
    ``?project_id=`` callers keep working unchanged.
    """
    ritual_service = RitualService()
    team_service = TeamService()

    # Visible first, each answering like a missing row when the caller
    # cannot see it (CHT-1785).
    ritual, _ritual_project = await visible_ritual(current_user, ritual_id)
    await authorize("ritual.approve", ritual)

    resolved_project_id = project_id if project_id is not None else ritual.project_id

    project = await visible_project(current_user, resolved_project_id)

    if not await team_service.is_team_admin(project.team_id, current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can complete GATE mode rituals",
        )

    if current_user.is_agent:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="GATE rituals require human completion. Agent users cannot complete GATE mode rituals.",
        )

    in_limbo, limbo_sprint, _ = await ritual_service.check_limbo(resolved_project_id)
    if not in_limbo or not limbo_sprint:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Project is not in limbo",
        )

    if ritual.project_id != resolved_project_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ritual does not belong to this project",
        )

    if ritual.trigger != RitualTrigger.EVERY_SPRINT:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ritual is not a sprint-level ritual (must be EVERY_SPRINT)",
        )

    if ritual.approval_mode != ApprovalMode.GATE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Ritual '{ritual.name}' is not a GATE mode ritual. Use attest instead.",
        )

    warnings: list[str] = []
    try:
        attestation = await ritual_service.complete_gate_ritual(
            ritual=ritual,
            sprint_id=limbo_sprint.id,
            user_id=current_user.id,
            note=attestation_in.note,
            document_id=attestation_in.document_id,
            url=attestation_in.url,
            warnings=warnings,
        )
    except ritual_claims.RitualHeldError as e:
        raise await _held(e) from e
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )
    return await _answered_response(attestation, warnings)
