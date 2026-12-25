"""What a ritual, its answer and its rejection look like in an answer from
the server, with the people in them by name."""
from chaotic_mcp_tools.limbo import who_may_answer
from chaotic_mcp_tools.owners import name_of

from app.enums import RitualTrigger
from app.oxyde_models.issue import OxydeIssue
from app.schemas.ritual import (
    CompletedRitualResponse, PendingRitualResponse, RitualAnsweredResponse, RitualAttestationResponse, RitualClaimResponse,
    RitualRejectionResponse, TicketRitualsStatusResponse,
)
from app.services import ritual_claims
from app.services.owner_review import who_answers
from app.services.principals import fill_principals
from app.services.ritual_service import RitualService


def attestation_response(att) -> RitualAttestationResponse:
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


def claim_response(claim) -> RitualClaimResponse:
    return RitualClaimResponse(user_id=claim.user_id, expires_at=claim.expires_at)


async def answered_response(att, warnings: list[str]) -> RitualAnsweredResponse:
    """The attestation an answer left, with its principals loaded
    (CHT-1500; two queries for attester and approver together) and what
    the answer should have set going and did not."""
    return RitualAnsweredResponse(
        **(await fill_principals(attestation_response(att))).model_dump(), warnings=warnings,
    )


async def say_who_answers(response: RitualAttestationResponse, ritual, issue) -> None:
    """Whom an attestation waits for, where owners may answer (CHT-2456)."""
    if ritual.owner_review and not response.approved_at:
        answers = await who_answers(issue, ritual, attested_by=response.attested_by)
        response.asked = [name_of(o.model_dump()) for o in answers.owners]
        response.no_owner_because = answers.why_nobody


def rejection_response(rejection, ritual) -> RitualRejectionResponse:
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
            attestation=attestation_response(att) if att else None,
            last_rejection=rejection_response(rejection, ritual) if rejection else None,
        ))
        if att and ritual.owner_review:
            await say_who_answers(rows[-1].attestation, ritual, await OxydeIssue.objects.get(id=issue_id))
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
            attestation=attestation_response(att) if att else None,
            claim=claim_response(claims[ritual.id]) if ritual.id in claims and not att else None,
        ))
    return await fill_principals(rows) if fill else rows


async def ticket_status(issue) -> TicketRitualsStatusResponse:
    """The start and close rituals of a ticket: those still to answer and
    those answered."""
    ritual_service = RitualService()
    close_rituals = await ritual_service.get_pending_ticket_rituals(issue.project_id, issue.id)
    claim_rituals = await ritual_service.get_pending_claim_rituals(issue.project_id, issue.id)
    pending = close_rituals + claim_rituals

    pending_responses = await pending_ritual_responses(issue.id, pending)

    # Get completed rituals
    all_rituals = await ritual_service.list_by_project(issue.project_id)

    ticket_triggers = {RitualTrigger.TICKET_CLOSE, RitualTrigger.TICKET_CLAIM}
    ticket_rituals = [r for r in all_rituals if r.trigger in ticket_triggers]
    pending_ids = {r.id for r in pending}
    completed_rituals = [r for r in ticket_rituals if r.id not in pending_ids]

    completed_responses = []
    for ritual in completed_rituals:
        att = await ritual_service.get_issue_attestation(ritual.id, issue.id)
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
                attestation=attestation_response(att),
            ))

    await fill_principals(completed_responses)
    return TicketRitualsStatusResponse(
        issue_id=issue.id,
        pending_rituals=pending_responses,
        completed_rituals=completed_responses,
    )
