"""Answering a ticket's ritual (CHT-2602): may they, what is refused, the
write, and the answer. Its own routes call this, and so does a change to
the ticket that brings its answers along."""
from fastapi import HTTPException, status

from app import websocket
from app.auth.authorize import authorize
from app.enums import ApprovalMode, RitualTrigger
from app.schemas.ritual import RitualAnsweredResponse, RitualAttestationCreate
from app.services import ritual_responses
from app.services.ritual_service import RitualNotApplicableError, RitualService
from app.services.team_service import TeamService


async def attest(ritual, issue, answer: RitualAttestationCreate, user) -> RitualAnsweredResponse:
    """Attest a ticket's ritual, for a caller who can see both. The
    ritual is an active one."""
    await authorize("ritual.attest", issue)

    ritual_service = RitualService()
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

    if ritual.note_required and not (answer.note and answer.note.strip()):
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
            issue_id=issue.id,
            user_id=user.id,
            note=answer.note,
            document_id=answer.document_id,
            url=answer.url,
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

    response = await ritual_responses.answered_response(attestation, warnings)
    await ritual_responses.say_who_answers(response, ritual, issue)
    return response


async def complete_gate(ritual, issue, project, answer: RitualAttestationCreate, user) -> RitualAnsweredResponse:
    """Complete a ticket's GATE ritual, for a caller who can see both: a
    person, and an admin of the ticket's team. The ritual is an active one."""
    await authorize("ritual.approve", issue)

    if not await TeamService().is_team_admin(project.team_id, user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can complete GATE mode rituals",
        )

    if user.is_agent:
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
        attestation = await RitualService().complete_gate_ritual_for_issue(
            ritual=ritual,
            issue_id=issue.id,
            user_id=user.id,
            note=answer.note,
            document_id=answer.document_id,
            url=answer.url,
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
        await websocket.broadcast_attestation_event(
            project.team_id, "completed",
            {"ritual_id": ritual.id, "issue_id": issue.id},
            project_id=project.id,
        )
    except Exception:
        pass

    return await ritual_responses.answered_response(attestation, warnings)
