"""What `IssueService.update` writes, in which order, and what it sends
only once that is saved (CHT-2535). A log has every write, commit and
send, and what a transaction locks and reads before it writes the ticket:
the checks nobody may overtake. Reads outside a transaction are not in it."""
import re
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

import pytest
from oxyde.db import transaction as oxyde_transaction

from app import websocket
from app.enums import (
    ApprovalMode, IssueStatus, IssueType, RitualTrigger, SprintStatus, UnestimatedHandling,
)
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.issue import OxydeIssue, OxydeTicketLimbo
from app.oxyde_models.label import OxydeLabel
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.ritual import OxydeRitual, OxydeRitualAttestation
from app.oxyde_models.sprint import OxydeSprint
from app.schemas.issue import IssueUpdate
from app.services.issue_errors import AssigneeRequiredError, EpicRequiredError, EstimateRequiredError, LabelNotReadyError
from app.services.issue_service import (
    ClaimRitualsError, ClaimUnreviewedError, IssueService, TicketRitualsError, UnclaimedCloseRitualsError,
)
from app.services.ritual_service import RitualService
from app.services.sprint_gate import SprintInArrearsError

from .test_ritual_reject import agent, owner  # noqa: F401 -- fixtures
from .test_waiting_move_stopped import Writes


class Order(Writes):
    """Every write, the transactions round them, and what is sent."""

    def __init__(self):
        super().__init__(at=0, how=Exception)
        self.checking = False  # in a transaction, the ticket not written yet

    def next(self, what):
        super().next(what)
        ends = what == "commit" or what.lower().startswith("update issues")
        self.checking = what == "begin" or self.checking and not ends

    def statement(self, ir):
        before = self.seen
        sql = " ".join(ir.get("sql", "").split())
        if sql.endswith("WHERE 0"):
            self.next("lock")
        elif self.checking and (ir["op"] == "select" or sql.upper().startswith(("SELECT", "WITH"))):
            self.next("read " + (ir.get("table") or re.search(r"FROM (\w+)", sql)[1]))
        super().statement(ir)
        if self.seen > before and ir["op"] == "insert":
            row = ir.get("values") or (ir.get("bulk_values") or [{}])[0]
            if kind := row.get("activity_type") or row.get("kind"):
                self.log[-1] += f" {kind}"
        elif self.seen > before and (ir["op"], ir.get("table")) == ("update", "issues"):
            self.log[-1] += f": {', '.join(sorted(ir['values']))}"

    async def of(self, act):
        begin = oxyde_transaction._begin_transaction

        async def began(*args, **kwargs):
            self.next("begin")
            return await begin(*args, **kwargs)

        async def sent(team_id, message):
            self.next(f"send {message['entity']} {message['type']}")

        with self(), patch.object(oxyde_transaction, "_begin_transaction", began), \
                patch.object(websocket.manager, "_send_to_team", sent):
            await act
        return self.log


@pytest.fixture
def world(test_project, test_user, agent, owner):  # noqa: F811
    class World:
        number = 0
        project, person, worker = test_project, test_user, agent

        async def ticket(self, **fields):
            World.number += 1
            n = 500 + World.number
            return await OxydeIssue.objects.create(**{**dict(
                project_id=test_project.id, identifier=f"{test_project.key}-{n}", number=n, title=f"T{n}",
                status=IssueStatus.TODO, estimate=2, creator_id=test_user.id), **fields})

        async def epic(self, **fields):
            return await self.ticket(issue_type=IssueType.EPIC, **fields)

        async def rule(self, **fields):
            await OxydeProject.objects.filter(id=test_project.id).update(**fields)

        async def ritual(self, trigger, mode=ApprovalMode.AUTO, **fields):
            return await OxydeRitual.objects.create(
                project_id=test_project.id, name=f"{trigger.value} {mode.value}", prompt="?",
                trigger=trigger, approval_mode=mode, **fields)

        async def sprint(self, **fields):
            await OxydeSprint.objects.create(project_id=test_project.id, name="Next", status=SprintStatus.PLANNED)
            return await OxydeSprint.objects.create(**{**dict(
                project_id=test_project.id, name="Now", status=SprintStatus.ACTIVE, budget=100), **fields})

        async def update(self, issue, by=None, **change):
            by = by or test_user
            return await IssueService().update(
                await OxydeIssue.objects.get(id=issue.id), IssueUpdate(**change),
                user_id=by.id, is_human_request=not by.is_agent)

        async def order(self, issue, by=None, **change):
            return await Order().of(self.update(issue, by, **change))

    return World()


async def test_a_close_that_files_the_ticket_and_empties_its_epic(world):
    epic = await world.epic(status=IssueStatus.IN_PROGRESS)
    await world.sprint()
    await world.rule(require_epic_on_close=True, default_epic_id=epic.id)
    assert await world.order(await world.ticket(claimed_at=epic.created_at), world.worker, status="done") == [
        "begin",
        "lock",
        "update ticket_limbo",
        "read issues",
        "read issues",
        "read ritual_attestations",
        "read issues",
        "update issues: completed_at, parent_id, status, updated_at",
        "insert issue_activities STATUS_CHANGED",
        "insert issue_activities UPDATED",
        "UPDATE sprints SET",
        "insert budget_transactions",
        "commit",
        "begin",
        "lock",
        "UPDATE issues SET",
        "commit",
        "send issue updated",
        "send activity created",
    ]


async def test_everything_an_edit_can_carry(world, test_team, agent_user):
    label = await OxydeLabel.objects.create(team_id=test_team.id, name="Later")
    old, new = await world.epic(), await world.epic()
    ticket = await world.ticket(parent_id=old.id)
    assert await world.order(
        ticket, title="New", description="Ask @bot", assignee_id=agent_user.id, status="in_progress",
        label_ids=[label.id], parent_id=new.id) == [
        "begin",
        "lock",
        "update ticket_limbo",
        "read issues",
        "read issues",
        "update issues: assignee_id",
        "update issues: assignee_id, claimed_at, description, lease_expires_at, parent_id, status, title, updated_at",
        "delete issue_labels",
        "insert issue_labels",
        "insert issue_activities UPDATED",
        "insert issue_activities UPDATED",
        "insert issue_activities STATUS_CHANGED",
        "insert issue_activities ASSIGNED",
        "insert issue_activities UPDATED",
        "insert issue_description_revisions",
        "insert inbox_entries ASSIGNMENT",
        "insert inbox_entries MENTION",
        "commit",
        "send inbox created",
        "send inbox created",
        "begin",
        "lock",
        "UPDATE issues SET",
        "insert issue_activities STATUS_CHANGED",
        "commit",
        "send issue updated",
        "send activity created",
        "begin",
        "lock",
        "UPDATE issues SET",
        "insert issue_activities STATUS_CHANGED",
        "commit",
        "send issue updated",
        "send activity created",
        "begin",
        "lock",
        "read issues",
        "read issues",
        "read projects",
        "read users",
        "read team_members",
        "read inbox_entries",
        "insert inbox_entries CHILDREN_CLOSED",
        "read inbox_entries",
        "commit",
        "send inbox created",
        "send issue updated",
        "send activity created",
    ]


async def test_a_claim_ahead_of_its_review(world):
    ritual = await world.ritual(RitualTrigger.TICKET_CLAIM, ApprovalMode.REVIEW, claim_before_approval=True)
    ticket = await world.ticket()
    with pytest.raises(ClaimRitualsError):
        await world.update(ticket, world.worker, status="in_progress", assignee_id=world.worker.id)
    await RitualService().attest_for_issue(ritual, ticket.id, world.worker.id, note="plan")
    assert await world.order(ticket, world.worker, status="in_progress", assignee_id=world.worker.id) == [
        "begin",
        "lock",
        "update ticket_limbo",
        "read issues",
        "update issues: assignee_id",
        "update issues: assignee_id, claimed_at, lease_expires_at, status, updated_at",
        "update ritual_attestations",
        "update ticket_limbo_blockers",
        "update ticket_limbo",
        "insert issue_activities INTENT_CLEARED",
        "insert issue_activities STATUS_CHANGED",
        "insert issue_activities ASSIGNED",
        "commit",
        "update inbox_entries",
        "send activity intent_cleared",
        "send issue updated",
        "send activity created",
    ]


async def test_canceling_what_somebody_was_asked_about(world):
    epic = await world.epic()
    ticket = await world.ticket(parent_id=epic.id)
    await world.ritual(RitualTrigger.TICKET_CLAIM, ApprovalMode.GATE)
    with pytest.raises(ClaimRitualsError):
        await world.update(ticket, world.worker, status="in_progress")
    assert await world.order(ticket, status="canceled") == [
        "begin",
        "lock",
        "update ticket_limbo",
        "update issues: status, updated_at",
        "insert issue_activities STATUS_CHANGED",
        "update ticket_limbo_blockers",
        "update ticket_limbo",
        "insert issue_activities INTENT_CANCELED",
        "update inbox_entries",
        "update inbox_entries",
        "commit",
        "send inbox resolved",
        "send inbox resolved",
        "send activity intent_canceled",
        "begin",
        "lock",
        "UPDATE issues SET",
        "insert issue_activities STATUS_CHANGED",
        "commit",
        "send issue updated",
        "send activity created",
        "send issue updated",
        "send activity created",
    ]


async def test_moving_the_last_open_ticket_to_another_parent(world):
    old, new = await world.epic(), await world.epic()
    ticket = await world.ticket(parent_id=old.id)
    assert await world.order(ticket, parent_id=new.id) == [
        "begin",
        "lock",
        "read issues",
        "update issues: parent_id, updated_at",
        "insert issue_activities UPDATED",
        "commit",
        "begin",
        "lock",
        "UPDATE issues SET",
        "insert issue_activities STATUS_CHANGED",
        "commit",
        "send issue updated",
        "send activity created",
        "begin",
        "lock",
        "UPDATE issues SET",
        "commit",
        "begin",
        "lock",
        "read issues",
        "read issues",
        "read projects",
        "read users",
        "read team_members",
        "read inbox_entries",
        "insert inbox_entries CHILDREN_CLOSED",
        "read inbox_entries",
        "commit",
        "send inbox created",
        "send issue updated",
        "send activity created",
    ]


async def test_what_a_start_is_refused_for_first(world, test_team):
    """Each refusal in turn, the one before it put right. The sprint first:
    no answer helps until it is closed (CHT-1672); the ritual last, so
    nobody is asked about a ticket that could not start anyway (CHT-2481)."""
    label = await OxydeLabel.objects.create(team_id=test_team.id, name="Later")
    sprint = await world.sprint(budget=1, points_spent=5)
    await world.rule(
        never_ready_labels='["Later"]', require_estimate_on_claim=True, require_assignee_on_claim=True)
    await world.ritual(RitualTrigger.TICKET_CLAIM)
    ticket = await world.ticket(estimate=None)
    change = {"status": "in_progress", "label_ids": [label.id]}

    async def refused(error):
        with pytest.raises(error):
            await world.update(ticket, world.worker, **change)

    await refused(SprintInArrearsError)
    await OxydeSprint.objects.filter(id=sprint.id).update(points_spent=0)
    await refused(LabelNotReadyError)
    change["label_ids"] = []
    await refused(EstimateRequiredError)
    change["estimate"] = 1
    await refused(AssigneeRequiredError)
    change["assignee_id"] = world.worker.id
    await refused(ClaimRitualsError)
    # That someone else holds it is said last.
    await OxydeIssue.objects.filter(id=ticket.id).update(
        assignee_id=world.person.id, lease_expires_at=datetime.now(timezone.utc) + timedelta(hours=1))
    await refused(ClaimRitualsError)


async def test_what_a_close_is_refused_for_first(world):
    """As for a start: the rituals last, so nobody is asked to approve a
    close that could not happen anyway (CHT-2545)."""
    sprint = await world.sprint(budget=1, points_spent=5)
    await world.rule(require_epic_on_close=True, unestimated_handling=UnestimatedHandling.BLOCK_UNTIL_ESTIMATED)
    claim = await world.ritual(RitualTrigger.TICKET_CLAIM)
    close = await world.ritual(RitualTrigger.TICKET_CLOSE)
    ticket = await world.ticket(estimate=None)
    change = {"status": "done"}

    async def refused(error):
        with pytest.raises(error) as raised:
            await world.update(ticket, world.worker, **change)
        assert type(raised.value) is error

    await refused(SprintInArrearsError)
    await OxydeSprint.objects.filter(id=sprint.id).update(points_spent=0)
    await refused(EpicRequiredError)
    change["parent_id"] = (await world.epic()).id
    await refused(EstimateRequiredError)
    change["estimate"] = 1
    await refused(UnclaimedCloseRitualsError)
    await RitualService().attest_for_issue(claim, ticket.id, world.worker.id, note="ok")
    await refused(TicketRitualsError)
    await RitualService().attest_for_issue(close, ticket.id, world.worker.id, note="ok")
    assert (await world.update(ticket, world.worker, **change)).status == IssueStatus.DONE


@pytest.mark.parametrize("answer", [{}, {"attest": {"ticket_close review": "done"}}])
async def test_nobody_is_asked_to_approve_a_close_with_no_estimate(world, client, auth_headers, answer):
    await world.rule(unestimated_handling=UnestimatedHandling.BLOCK_UNTIL_ESTIMATED, human_rituals_required=True)
    await world.ritual(RitualTrigger.TICKET_CLOSE, ApprovalMode.REVIEW)
    ticket = await world.ticket(estimate=None, claimed_at=world.project.created_at)

    async def close(**fields):
        return await client.patch(
            f"/api/issues/{ticket.id}", json={"status": "done", **answer, **fields}, headers=auth_headers)

    refused = await close()
    assert refused.status_code == 400
    assert "must be estimated" in refused.json()["detail"]
    for asked in (OxydeTicketLimbo, OxydeRitualAttestation, OxydeInboxEntry):
        assert not await asked.objects.filter(issue_id=ticket.id).all()

    waits = await close(estimate=3)  # the estimate can come with it
    assert waits.status_code != 400, waits.text
    assert await OxydeTicketLimbo.objects.filter(issue_id=ticket.id, cleared_at=None).count() == 1


async def test_a_claim_still_in_review_is_said_before_a_missing_epic(world):
    ritual = await world.ritual(RitualTrigger.TICKET_CLAIM, ApprovalMode.REVIEW, claim_before_approval=True)
    ticket = await world.ticket()
    await RitualService().attest_for_issue(ritual, ticket.id, world.worker.id, note="plan")
    await world.update(ticket, world.worker, status="in_progress", assignee_id=world.worker.id)
    await world.rule(require_epic_on_close=True)
    with pytest.raises(ClaimUnreviewedError):
        await world.update(ticket, world.worker, status="done")
