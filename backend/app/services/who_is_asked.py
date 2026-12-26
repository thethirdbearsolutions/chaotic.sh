"""Who is asked to answer the rituals that already wait on a ticket (CHT-2699).

A ticket's change may give a review other people to answer it, so the
ticket has to say so; and answering a ritual moves the ticket. This sits
below both: it reads tickets and rituals and changes neither, only who has
been asked. ADR-0011 has the direction, and `test_waiting_move.py` holds it.
"""
from app.db.transactions import atomic, take_writer_lock
from app.db.write_queue import WriterBusy
from app.enums import ApprovalMode, InboxEntryKind, IssueStatus, RitualTrigger
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.issue import OxydeIssue, OxydeTicketLimbo, OxydeTicketLimboBlocker
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.ritual import OxydeRitual, OxydeRitualAttestation
from app.services import owner_review
from app.services.notices import GateRequested, ReviewRequested, admins_of, correct

WAITS_ON = (ApprovalMode.REVIEW, ApprovalMode.GATE)  # a gate that was a review when it was attested

#: How many tickets to look at before others may write (CHT-2662).
AT_ONCE = 20


async def ask_again(
    project_id: str, *, issue_id: str | None = None, of_admins: bool = False,
) -> None:
    """Who may answer the reviews that wait may have changed (CHT-2456):
    a ticket's owner or holder, or what somebody looks after. Whoever
    can answer now is asked, and whoever no longer can is not. A
    canceled ticket asks nobody anew, unless somebody asked to start or
    close it (CHT-2678). The rituals that only admins answer are left
    alone, unless ``of_admins``.

    A whole project's take several transactions, so call it once the change
    is committed (``OwnerService.ask_anew``). If one fails the others are
    still asked about, and then it raises."""
    only = {} if of_admins else {"owner_review__isnull": False}
    by_id = {r.id: r for r in await OxydeRitual.objects.filter(
        project_id=project_id, is_active=True, approval_mode__in=WAITS_ON, **only,
    ).all() if r.trigger != RitualTrigger.EVERY_SPRINT}
    if not by_id:
        return
    about = {"issue_id": issue_id} if issue_id else {"issue_id__isnull": False}
    waiting = OxydeRitualAttestation.objects.filter(ritual_id__in=list(by_id), approved_at__isnull=True, **about)
    # As a rule there are none, and nobody waits for the lock.
    tickets = list(dict.fromkeys([a.issue_id for a in await waiting.all()]))
    failed = None
    for start in range(0, len(tickets), AT_ONCE):
        try:
            async with atomic():
                await _ask_about(project_id, list(by_id), tickets[start:start + AT_ONCE])
        except WriterBusy:
            raise  # each of the others would wait as long
        except Exception as e:
            failed = e
    if failed:
        raise failed


async def _ask_about(project_id: str, ritual_ids: list[str], tickets: list[str]) -> None:
    from app.services.owner_service import OwnerService  # it imports this

    # Everything is read again: a review may have been approved
    # since, a ticket canceled, a part given to somebody else.
    await take_writer_lock()
    project = await OxydeProject.objects.get_or_none(id=project_id)
    if project is None:
        return
    by_id = {r.id: r for r in await OxydeRitual.objects.filter(
        id__in=ritual_ids, is_active=True, approval_mode__in=WAITS_ON,
    ).all() if r.trigger != RitualTrigger.EVERY_SPRINT}
    everyone, admins = await OwnerService().in_project(project), await admins_of(project.team_id)
    waits_now = []
    for attestation in await OxydeRitualAttestation.objects.filter(
        ritual_id__in=ritual_ids, issue_id__in=tickets, approved_at__isnull=True,
    ).all():
        ritual = by_id.get(attestation.ritual_id)
        issue = await OxydeIssue.objects.get_or_none(id=attestation.issue_id, project_id=project_id)
        if ritual is None or issue is None:
            continue
        if issue.status == IssueStatus.CANCELED and not await _is_asked(issue.id, ritual.id):
            continue
        if ritual.approval_mode == ApprovalMode.GATE:
            waits_now.append(GateRequested(ritual=ritual, issue=issue, team_id=project.team_id, admins=admins))
            continue
        answers = await owner_review.who_answers(
            issue, ritual, attested_by=attestation.attested_by, everyone=everyone,
        ) if ritual.owner_review else None
        waits_now.append(ReviewRequested(
            ritual=ritual, issue=issue, team_id=project.team_id, attestation=attestation, answers=answers,
            admins=admins))
    await correct(waits_now)


async def _is_asked(issue_id: str, ritual_id: str) -> bool:
    """Whether a decision on the ritual is wanted here now: a start or a
    close waits on it, or somebody has been asked."""
    if await OxydeInboxEntry.objects.filter(
        issue_id=issue_id, ritual_id=ritual_id, kind=InboxEntryKind.REVIEW_REQUESTED, resolved_at=None,
    ).exists():
        return True
    intents = await OxydeTicketLimbo.objects.filter(issue_id=issue_id, cleared_at=None).all()
    return bool(intents) and await OxydeTicketLimboBlocker.objects.filter(
        limbo_id__in=[i.id for i in intents], ritual_id=ritual_id,
    ).exists()
