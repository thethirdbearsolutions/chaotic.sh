"""What waits on somebody's decision, worked out from the tickets, rituals
and sprints themselves (CHT-2706).

The inbox keeps its own copy of this, an open entry for each person asked,
and whatever changes a ticket, a ritual or a team corrects that copy
(``notices.tell``). Nothing here reads the inbox, so the two can be compared:
``tests/who_was_told.py`` does, after every test with a database.

A wait is the event that asks about it, so who is asked, and in what words,
is said in one place: ``wait.notices()``. What waits on somebody is:

- a sprint in limbo, on each of its rituals that a person signs off, or that
  was attested and needs an approval;
- a ticket that was attested and not approved: a review, or what is a gate
  since. Canceling it ends that (CHT-2678), until somebody attests, or asks
  to start or close it, after all. Canceling it once more ends it again,
  which its history doesn't show, so this can't say so;
- a start or a close, on each gate that nobody has signed off.

A review nobody answered goes on waiting when the ticket is done: whoever was
asked still is. (The list of tickets with pending approvals leaves it out.)
"""
from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass, replace

from app.enums import ActivityType, ApprovalMode, InboxEntryKind, IssueStatus, RitualTrigger
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity, OxydeTicketLimbo, OxydeTicketLimboBlocker
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.ritual import (
    OxydeRitual, OxydeRitualAttestation, OxydeRitualRejection,
)
from app.oxyde_models.sprint import OxydeSprint
from app.services import sprint_rotation
from app.services.owner_review import who_answers
from app.services.notices import (
    ASKS, GateRequested, NoLongerAsked, Notice, ReviewRequested, SprintWaitsOn, admins_of, correct, tell,
)


@dataclass(frozen=True, kw_only=True)
class GateWaits(GateRequested):
    """The gate goes on waiting for everyone but whoever sent it back."""

    not_for: frozenset[str] = frozenset()

    async def notices(self) -> Sequence[Notice]:
        return [replace(n, to=[i for i in n.to if i not in self.not_for]) for n in await super().notices()]


async def in_project(project: OxydeProject) -> list[SprintWaitsOn | ReviewRequested | GateRequested]:
    return [*await _sprint(project), *await _tickets(project)]


async def admin_changed(team_id: str, user_id: str) -> None:
    """``user_id`` became an admin of the team or stopped being one: correct
    whom everything that waits there asks (``notices.correct``). In the
    transaction that makes the change. A new admin is woken for a sprint,
    which holds up everybody, and finds the tickets, which can be many, in
    their inbox."""
    for project in await OxydeProject.objects.filter(team_id=team_id).order_by("id").all():
        await correct(await _sprint(project), only=user_id)
        await correct(await _tickets(project), only=user_id, wake=False, asleep_as_asked=True)


async def sprint_renamed(sprint: OxydeSprint) -> None:
    """The same for what a sprint in limbo asks under its name."""
    await correct(await _sprint(await OxydeProject.objects.get(id=sprint.project_id)))


async def ritual_changed(was: OxydeRitual) -> None:
    """The same for a ritual that was edited; ``was`` is its row before, read
    in the same transaction. The tickets that don't wait on it any more, or
    not in this way (a gate can't be approved as a review, CHT-1626), ask
    nobody. What was sent back stays sent back, and whoever did that isn't
    asked again (CHT-2748).

    When the edit changes what waits, not only its words, what nobody was
    asked about until now, such as the reviews of a ritual turned back on,
    is put in the inbox too, without waking anyone: there can be many, and
    nobody asked just now. New words wake nobody about a ticket either."""
    ritual = await OxydeRitual.objects.get(id=was.id)
    waits_changed = any(
        getattr(was, field) != getattr(ritual, field)
        for field in ("approval_mode", "trigger", "is_active", "owner_review"))
    project = await OxydeProject.objects.get(id=ritual.project_id)
    waiting = await _tickets(project, ritual) if ritual.is_active else []
    kind = InboxEntryKind.GATE_PENDING if ritual.approval_mode == ApprovalMode.GATE else InboxEntryKind.REVIEW_REQUESTED
    still = {wait.issue.id for wait in waiting}
    entries = await OxydeInboxEntry.objects.filter(
        ritual_id=ritual.id, kind__in=list(ASKS), resolved_at=None).all()
    asked = {e.issue_id for e in entries}
    await tell(NoLongerAsked(entry_ids=[e.id for e in entries if e.kind != kind or e.issue_id not in still]))
    await correct([wait for wait in await _sprint(project) if wait.ritual.id == ritual.id])
    await correct([wait for wait in waiting if wait.issue.id in asked], wake=waits_changed, asleep_as_asked=True)
    if waits_changed:
        await correct([wait for wait in waiting if wait.issue.id not in asked], wake=False)


async def _sprint(project) -> list[SprintWaitsOn]:
    waits = []
    for sprint in await OxydeSprint.objects.filter(project_id=project.id, limbo=True).all():
        for ritual in await sprint_rotation.pending_rituals(project.id, sprint.id):
            attestation = await sprint_rotation.get_attestation(ritual.id, sprint.id)
            if ritual.approval_mode == ApprovalMode.GATE:
                attestation = None
            elif ritual.approval_mode == ApprovalMode.AUTO or attestation is None:
                continue  # it waits on anybody at all to attest it
            waits.append(SprintWaitsOn(ritual=ritual, sprint=sprint, team_id=project.team_id, attestation=attestation))
    return waits


async def _tickets(project, only: OxydeRitual | None = None) -> list[ReviewRequested | GateRequested]:
    """A fixed number of queries, however many tickets wait, but for those a
    ticket's owner may answer (``who_answers``)."""
    from app.services.owner_service import OwnerService  # it imports what asks

    rituals = {r.id: r for r in (
        [only] if only else await OxydeRitual.objects.filter(project_id=project.id, is_active=True).all())}
    on_tickets = [r for r in rituals.values() if r.trigger != RitualTrigger.EVERY_SPRINT]
    reviews = [r.id for r in on_tickets if r.approval_mode == ApprovalMode.REVIEW]
    gates = [r.id for r in on_tickets if r.approval_mode == ApprovalMode.GATE]

    # What a start or a close waits on, as (ticket, ritual).
    blockers = await OxydeTicketLimboBlocker.objects.filter(
        ritual_id__in=reviews + gates, resolved_at=None,
    ).all() if on_tickets else []
    requests = {r.id: r.issue_id for r in await OxydeTicketLimbo.objects.filter(
        id__in=[b.limbo_id for b in blockers], cleared_at=None,
    ).all()} if blockers else {}
    asked = {(requests[b.limbo_id], b.ritual_id) for b in blockers if b.limbo_id in requests}

    attested = await OxydeRitualAttestation.objects.filter(
        ritual_id__in=reviews + gates, issue_id__isnull=False, approved_at=None,
    ).all() if on_tickets else []
    sent_back = await OxydeRitualRejection.objects.filter(
        ritual_id__in=gates, superseded_at=None,
    ).all() if gates else []

    # Signed off already, though a request that also names it is still open:
    # that is tidied up when somebody next looks (`waiting_move`).
    signed_off = {(a.issue_id, a.ritual_id) for a in await OxydeRitualAttestation.objects.filter(
        ritual_id__in=gates, issue_id__in=[issue_id for issue_id, _ in asked], approved_at__isnull=False,
    ).all()} if asked and gates else set()

    ids = {issue_id for issue_id, _ in asked} | {a.issue_id for a in attested}
    issues = {i.id: i for i in await OxydeIssue.objects.filter(
        id__in=list(ids), project_id=project.id,
    ).all()} if ids else {}

    canceled_at = {row.issue_id: row.created_at for row in await OxydeIssueActivity.objects.filter(
        issue_id__in=[i.id for i in issues.values() if i.status == IssueStatus.CANCELED],
        activity_type=ActivityType.STATUS_CHANGED, new_value=IssueStatus.CANCELED.value,
    ).order_by("created_at").all()} if attested else {}

    if not issues:
        return []
    asks = {"team_id": project.team_id, "admins": await admins_of(project.team_id)}
    everyone = await OwnerService().in_project(project) if any(rituals[i].owner_review for i in reviews) else None
    waits, gated = [], {(issue_id, ritual_id) for issue_id, ritual_id in asked - signed_off if ritual_id in gates}
    for a in attested:
        issue = issues.get(a.issue_id)
        if issue and (
            issue.status != IssueStatus.CANCELED or (issue.id, a.ritual_id) in asked
            or issue.id not in canceled_at or a.attested_at > canceled_at[issue.id]
        ):
            if a.ritual_id in gates:
                gated.add((issue.id, a.ritual_id))
                continue
            ritual = rituals[a.ritual_id]
            waits.append(ReviewRequested(ritual=ritual, issue=issue, attestation=a, **asks, answers=await who_answers(
                issue, ritual, attested_by=a.attested_by, everyone=everyone) if ritual.owner_review else None))
    for issue_id, ritual_id in sorted(gated):
        if issue_id in issues:
            waits.append(GateWaits(
                ritual=rituals[ritual_id], issue=issues[issue_id], **asks,
                not_for=frozenset(
                    r.rejected_by_id for r in sent_back if (r.issue_id, r.ritual_id) == (issue_id, ritual_id)),
            ))
    return waits
