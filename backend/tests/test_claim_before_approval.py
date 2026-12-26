"""Claiming a ticket ahead of its review (CHT-1379).

A ticket_claim ritual in review mode may let the ticket be claimed once
its attestation is written. The claim then waits for the review: the
ticket says so, cannot close, and comes first in the approvers' inbox.
Approving ends the wait; rejecting undoes the claim. Off unless a person
signed in to the web app turned it on.
"""
import itertools
from datetime import datetime, timedelta, timezone

import pytest
import pytest_asyncio
from oxyde import execute_raw

from app.enums import (
    ActivityType, ApprovalMode, InboxEntryKind, IssueStatus, IssueType, RitualTrigger, SelectionMode, TeamRole,
)
from app.mcp_server import tools
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity, OxydeIssueComment, OxydeTicketLimbo
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.ritual import OxydeRitual, OxydeRitualAttestation, OxydeRitualGroup
from app.oxyde_models.team import OxydeTeamMember
from app.oxyde_models.user import OxydeUser
from app.schemas.issue import IssueUpdate
from app.schemas.ritual import RitualUpdate
from app.services import claim_review, waiting_move
from app.services.issue_service import (
    ClaimUndoneError, ClaimUnreviewedError, IssueService,
)
from app.services.ritual_service import RitualService
from app.utils.security import WEB_LOGIN, WEB_LOGIN_CLAIM, create_access_token

from .mcp_principal import api_key_principal, bind, unbind

pytestmark = pytest.mark.asyncio


def _headers(user, **claims) -> dict:
    return {"Authorization": f"Bearer {create_access_token(data={'sub': user.id, **claims})}"}


@pytest_asyncio.fixture
async def web(test_user):
    """A team admin signed in to the web app."""
    return {**_headers(test_user, **{WEB_LOGIN_CLAIM: WEB_LOGIN}), "X-Chaotic-Interactive": "1"}


async def _agent(name, test_team, owner):
    return await OxydeUser.objects.create(
        email=f"{name}@example.com", hashed_password="x", name=name, is_agent=True,
        parent_user_id=owner.id, agent_team_id=test_team.id,
    )


@pytest_asyncio.fixture
async def agent(db, test_team, test_user):
    return await _agent("Lane", test_team, test_user)


@pytest_asyncio.fixture
async def other_agent(db, test_team, test_user):
    return await _agent("Brook", test_team, test_user)


@pytest_asyncio.fixture
async def design(make_ritual):
    return await make_ritual(
        name="design-review", trigger=RitualTrigger.TICKET_CLAIM, approval_mode=ApprovalMode.REVIEW,
        claim_before_approval=True,
    )


async def _attest(client, who, ritual, issue, note="The design: one column."):
    r = await client.post(f"/api/rituals/{ritual.id}/attest-issue/{issue.id}", headers=_headers(who), json={"note": note})
    assert r.status_code == 200, r.text


async def _patch(client, headers, issue, **body):
    return await client.patch(f"/api/issues/{issue.id}", headers=headers, json=body)


async def _claim(client, who, issue):
    return await _patch(client, _headers(who), issue, status="in_progress", assignee_id=who.id)


async def _decide(client, headers, ritual, issue, verb, **body):
    return await client.post(f"/api/rituals/{ritual.id}/{verb}-issue/{issue.id}", headers=headers, json=body)


async def _lapse(client, who, issue):
    """Its lease runs out, and a read puts it back in todo."""
    await OxydeIssue.objects.filter(id=issue.id).update(
        lease_expires_at=datetime.now(timezone.utc) - timedelta(hours=1))
    seen = (await client.get(f"/api/issues/{issue.id}", headers=_headers(who))).json()
    assert seen["status"] == "todo"
    return seen


async def _pending(client, who, issue):
    status = (await client.get(f"/api/rituals/issue/{issue.id}/pending", headers=_headers(who))).json()
    return [[r["name"] for r in status[k]] for k in ("pending_rituals", "completed_rituals")]


async def _row(issue):
    return await OxydeIssue.objects.get(id=issue.id)


@pytest_asyncio.fixture
async def claimed(client, agent, design, test_issue):
    """The ticket, claimed by the agent ahead of its review."""
    await _attest(client, agent, design, test_issue)
    r = await _claim(client, agent, test_issue)
    assert r.status_code == 200, r.text
    return r.json()


@pytest.mark.asks_by_hand("its rows are written by hand")
async def test_what_holds_a_claim(db, test_project, test_user):
    """Every combination of what the rule looks at."""
    now = datetime.now(timezone.utc)
    issues = [
        (await OxydeIssue.objects.create(
            project_id=test_project.id, creator_id=test_user.id, number=n, identifier=f"RULE-{n}", title="x", status=status,
        ), times)
        for n, (status, *times) in enumerate(itertools.product(IssueStatus, (None, now), (None, now)), start=9000)
    ]
    held, waiting = set(), set()
    for trigger, mode, active in itertools.product(RitualTrigger, ApprovalMode, (True, False)):
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id, name=f"{trigger.value} {mode.value} {active}", prompt="x",
            trigger=trigger, approval_mode=mode, is_active=active,
        )
        for issue, (claimed, approved) in issues:
            attestation = await OxydeRitualAttestation.objects.create(
                ritual_id=ritual.id, issue_id=issue.id, attested_by=test_user.id, attested_at=now,
                claimed_unapproved_at=claimed, approved_at=approved,
            )
            decided = trigger == RitualTrigger.TICKET_CLAIM and mode in (ApprovalMode.REVIEW, ApprovalMode.GATE) and active
            if decided and claimed and not approved:
                held.add(issue.id)
                if issue.status not in (IssueStatus.DONE, IssueStatus.CANCELED):
                    waiting.add(attestation.id)
    ids = [issue.id for issue, _ in issues]
    assert await claim_review.held_issue_ids(ids) == held
    assert {a.id for a in await claim_review.waiting(ids)} == waiting


@pytest.mark.parametrize("status", IssueStatus)
@pytest.mark.asks_by_hand("its rows are written by hand")
async def test_what_a_closed_ticket_still_holds(claimed, design, make_ritual, test_issue, status):
    """A canceled one keeps its ritual from being changed, and neither
    comes first in the inbox. Another ritual on the ticket holds nothing."""
    other = await make_ritual(name="other", trigger=RitualTrigger.TICKET_CLAIM, approval_mode=ApprovalMode.REVIEW)
    asked = await OxydeInboxEntry.objects.filter(kind=InboxEntryKind.REVIEW_REQUESTED, ritual_id=design.id).first()
    await OxydeInboxEntry.objects.create(
        recipient_user_id=asked.recipient_user_id, kind=asked.kind, team_id=asked.team_id, project_id=asked.project_id,
        issue_id=asked.issue_id, ritual_id=other.id, title="x",
    )
    await OxydeIssue.objects.filter(id=test_issue.id).update(status=status)
    closed = status in (IssueStatus.DONE, IssueStatus.CANCELED)
    assert await claim_review.holds_any(design.id) is (status != IssueStatus.DONE)
    assert await claim_review.holds_any(other.id) is False
    assert await claim_review.waiting_issue_ids([test_issue.id]) == (set() if closed else {test_issue.id})
    rows = await execute_raw(
        f"SELECT ritual_id, {claim_review.INBOX_RANK} AS rank FROM inbox_entries WHERE kind = 'REVIEW_REQUESTED'", [])
    assert {(row["ritual_id"], row["rank"]) for row in rows} == {(design.id, 0 if closed else 1), (other.id, 0)}


class TestClaim:
    async def test_an_attested_design_lets_the_agent_claim(self, claimed, agent):
        assert claimed["status"] == "in_progress" and claimed["assignee_id"] == agent.id
        assert claimed["claim_pending_review"] is True and claimed["lease_expires_at"]

    async def test_without_an_attestation_it_is_refused_and_says_what_attesting_does(
        self, client, agent, design, test_issue,
    ):
        r = await _claim(client, agent, test_issue)
        assert r.status_code == 409
        detail = r.json()["detail"]
        assert detail["unattested"] == ["design-review"]
        assert "Attesting design-review is enough to claim" in detail["message"]
        assert detail["pending_rituals"][0]["claim_before_approval"] is True

    async def test_a_ritual_that_did_not_opt_in_holds_the_claim_as_before(
        self, client, agent, make_ritual, test_issue,
    ):
        ritual = await make_ritual(trigger=RitualTrigger.TICKET_CLAIM, approval_mode=ApprovalMode.REVIEW)
        await _attest(client, agent, ritual, test_issue)
        assert (await _claim(client, agent, test_issue)).status_code == 409

    async def test_one_ritual_that_did_not_opt_in_holds_it_too(
        self, client, agent, design, make_ritual, test_issue,
    ):
        strict = await make_ritual(name="strict", trigger=RitualTrigger.TICKET_CLAIM, approval_mode=ApprovalMode.REVIEW)
        for ritual in (design, strict):
            await _attest(client, agent, ritual, test_issue)
        r = await _claim(client, agent, test_issue)
        assert r.status_code == 409
        assert (await RitualService().get_issue_attestation(design.id, test_issue.id)).claimed_unapproved_at is None

    async def test_an_earlier_refused_try_is_settled_by_the_claim(self, client, agent, design, test_issue, web):
        """Its intent must not claim the ticket a second time when the
        approval comes, wherever the ticket is by then."""
        assert (await _claim(client, agent, test_issue)).status_code == 409
        await _attest(client, agent, design, test_issue)
        assert (await _claim(client, agent, test_issue)).status_code == 200
        assert await OxydeTicketLimbo.objects.filter(issue_id=test_issue.id, cleared_at=None).count() == 0
        assert await OxydeIssueActivity.objects.filter(
            issue_id=test_issue.id, activity_type=ActivityType.INTENT_CLEARED).count() == 1
        assert (await _patch(client, _headers(agent), test_issue, status="in_review")).status_code == 200
        assert (await _decide(client, web, design, test_issue, "approve")).status_code == 200
        assert (await _row(test_issue)).status == IssueStatus.IN_REVIEW

    async def test_someone_elses_live_request_still_holds_the_ticket(
        self, client, agent, other_agent, design, test_issue,
    ):
        assert (await _claim(client, other_agent, test_issue)).status_code == 409
        await _attest(client, agent, design, test_issue)
        r = await _claim(client, agent, test_issue)
        assert r.status_code == 409 and r.json()["detail"]["error_code"] == "intent_in_flight"
        assert (await _row(test_issue)).status == IssueStatus.BACKLOG

    @pytest.mark.asks_by_hand("the attestation is taken away by hand")
    async def test_a_rejection_that_lands_during_the_claim_refuses_it(
        self, client, agent, design, test_issue, monkeypatch,
    ):
        await _attest(client, agent, design, test_issue)
        real = RitualService.attestations_to_claim_on

        async def then_rejected(self, pending, issue_id):
            found = await real(self, pending, issue_id)
            await OxydeRitualAttestation.objects.filter(issue_id=issue_id).delete()
            return found

        monkeypatch.setattr(RitualService, "attestations_to_claim_on", then_rejected)
        r = await _claim(client, agent, test_issue)
        assert r.status_code == 409 and r.json()["detail"]["unattested"] == ["design-review"]
        assert (await _row(test_issue)).status == IssueStatus.BACKLOG

    async def test_a_lapsed_claim_can_be_taken_up_again_and_keeps_its_start(self, client, claimed, agent, design, test_issue):
        began = (await RitualService().get_issue_attestation(design.id, test_issue.id)).claimed_unapproved_at
        assert (await _lapse(client, agent, test_issue))["claim_pending_review"] is True
        assert (await _claim(client, agent, test_issue)).status_code == 200
        assert (await RitualService().get_issue_attestation(design.id, test_issue.id)).claimed_unapproved_at == began

    async def test_the_mcp_tools_claim_and_show_it(self, db, agent, design, test_issue, test_project):
        token = bind(api_key_principal(agent))
        try:
            started = await tools.issue_start(test_issue.identifier, attest={"design-review": "The design."})
            seen = await tools.issue_view(test_issue.identifier)
        finally:
            unbind(token)
        assert started["status"] == "in_progress" and started["claim_pending_review"] is True
        assert seen["claim_pending_review"] is True


class TestClose:
    async def test_nobody_closes_it_before_the_review(self, client, claimed, agent, web, test_issue, test_project):
        """Not the agent, and not a person whom rituals do not hold."""
        await OxydeProject.objects.filter(id=test_project.id).update(human_rituals_required=False)
        for headers in (_headers(agent), web):
            r = await _patch(client, headers, test_issue, status="done")
            assert r.status_code == 409
            detail = r.json()["detail"]
            assert detail["error_code"] == "claim_rituals_pending" and detail["awaiting_approval"] == ["design-review"]
            assert "claimed before its review" in detail["message"]
            assert "a human must approve the attested ones before closing" in detail["message"]
        # And no request is left open that the approval would act on.
        assert await OxydeTicketLimbo.objects.filter(issue_id=test_issue.id, cleared_at=None).count() == 0

    async def test_nor_after_the_lease_ran_out(self, client, claimed, agent, test_issue):
        assert (await _patch(client, _headers(agent), test_issue, status="todo")).status_code == 200
        assert (await _patch(client, _headers(agent), test_issue, status="done")).status_code == 409

    async def test_nor_by_canceling_it_first(self, client, claimed, agent, test_issue):
        assert (await _patch(client, _headers(agent), test_issue, status="canceled")).status_code == 200
        r = await _patch(client, _headers(agent), test_issue, status="done")
        assert r.status_code == 409 and r.json()["detail"]["awaiting_approval"] == ["design-review"]
        assert (await _row(test_issue)).status == IssueStatus.CANCELED

    @pytest.mark.parametrize("status", ["done", "in_review", "in_progress"])
    async def test_nor_with_a_write_that_raced_the_rejection(
        self, claimed, agent, test_user, design, test_issue, status,
    ):
        """The ticket was read while claimed; the rejection landed before
        the write."""
        stale = await _row(test_issue)
        await RitualService().reject_for_issue(design, test_issue.id, test_user.id, note="No.")
        with pytest.raises(ClaimUndoneError, match="was rejected"):
            await IssueService().update(stale, IssueUpdate(status=IssueStatus(status)), user_id=agent.id)
        row = await _row(test_issue)
        assert row.status == IssueStatus.TODO and row.claimed_at is None

    async def test_nor_through_a_close_request_that_raced_the_rejection(
        self, client, claimed, agent, test_user, design, auto_close_ritual, test_issue,
    ):
        """The close is refused for its own ritual, and must not leave a
        request that fires once that is attested."""
        stale = await _row(test_issue)
        await RitualService().reject_for_issue(design, test_issue.id, test_user.id, note="No.")
        with pytest.raises(ClaimUndoneError):
            await IssueService().update(
                stale, IssueUpdate(status=IssueStatus.DONE), user_id=agent.id, is_human_request=False)
        assert await OxydeTicketLimbo.objects.filter(issue_id=test_issue.id, cleared_at=None).count() == 0
        await _attest(client, agent, auto_close_ritual, test_issue, "Done.")
        assert (await _row(test_issue)).status == IssueStatus.TODO

    async def test_nor_with_a_close_that_raced_the_claim(self, client, agent, design, test_user, test_issue):
        """A person whom rituals do not hold read it before the claim."""
        await _attest(client, agent, design, test_issue)
        stale = await _row(test_issue)
        real = claim_review.rituals_waiting_on
        calls = []

        async def then_claimed(issue_id):
            found = await real(issue_id)
            if not calls:
                calls.append(1)
                assert (await _claim(client, agent, test_issue)).status_code == 200
            return found

        with pytest.MonkeyPatch.context() as mp:
            mp.setattr(claim_review, "rituals_waiting_on", then_claimed)
            with pytest.raises(ClaimUnreviewedError):
                await IssueService().update(
                    stale, IssueUpdate(status=IssueStatus.DONE), user_id=test_user.id, is_human_request=True)
        assert (await _row(test_issue)).status == IssueStatus.IN_PROGRESS

    async def test_a_batch_update_does_not_get_round_it(self, client, claimed, agent, test_issue):
        await client.post("/api/issues/batch-update", headers=_headers(agent),
                          json={"issue_ids": [test_issue.id], "status": "done"})
        assert (await _row(test_issue)).status == IssueStatus.IN_PROGRESS

    async def test_a_close_requested_earlier_does_not_go_through(self, claimed, agent, test_issue, make_ritual):
        from app.enums import LimboType

        intent = await OxydeTicketLimbo.objects.create(
            issue_id=test_issue.id, limbo_type=LimboType.CLOSE, requested_by_id=agent.id)
        await waiting_move.finish(test_issue.id, intent, agent.id)
        assert (await _row(test_issue)).status == IssueStatus.IN_PROGRESS
        canceled = await OxydeIssueActivity.objects.filter(
            issue_id=test_issue.id, activity_type=ActivityType.INTENT_CANCELED).first()
        assert canceled.field_name == "its claim is still waiting for review"

    async def test_canceling_is_not_held(self, client, claimed, agent, test_issue):
        r = await _patch(client, _headers(agent), test_issue, status="canceled")
        assert r.status_code == 200 and r.json()["claim_pending_review"] is False

    async def test_a_person_past_the_gate_leaves_no_mark(self, client, agent, design, web, test_issue, test_project):
        """As before this option: they looked, by claiming it themselves."""
        await OxydeProject.objects.filter(id=test_project.id).update(human_rituals_required=False)
        await _attest(client, agent, design, test_issue)
        r = await _patch(client, web, test_issue, status="in_progress")
        assert r.status_code == 200 and r.json()["claim_pending_review"] is False
        assert (await _patch(client, web, test_issue, status="done")).status_code == 200

    @pytest.mark.parametrize("canceled", [False, True])
    async def test_it_cannot_be_moved_out_of_reach_of_its_review(
        self, client, claimed, web, test_issue, test_team, canceled,
    ):
        if canceled:
            await _patch(client, web, test_issue, status="canceled")
        target = await OxydeProject.objects.create(team_id=test_team.id, name="Other", key="OTH")
        r = await client.post(f"/api/issues/{test_issue.id}/move", headers=web, json={"project_id": target.id})
        assert r.status_code == 400 and "claimed before its review" in r.json()["detail"]


class TestDecision:
    async def test_approving_clears_it_and_the_ticket_can_close(self, client, claimed, agent, design, web, test_issue):
        assert (await _decide(client, web, design, test_issue, "approve")).status_code == 200
        seen = (await client.get(f"/api/issues/{test_issue.id}", headers=web)).json()
        assert seen["claim_pending_review"] is False
        assert seen["status"] == "in_progress" and seen["assignee_id"] == agent.id
        assert (await _patch(client, _headers(agent), test_issue, status="done")).status_code == 200

    async def test_rejecting_undoes_the_claim(self, client, claimed, agent, design, web, test_issue):
        r = await _decide(client, web, design, test_issue, "reject", note="Use the other table.")
        assert r.status_code == 200, r.text
        row = await _row(test_issue)
        assert row.status == IssueStatus.TODO and row.assignee_id is None
        assert row.lease_expires_at is None and row.claimed_at is None
        seen = (await client.get(f"/api/issues/{test_issue.id}", headers=web)).json()
        assert seen["claim_pending_review"] is False
        kinds = [a.activity_type for a in await OxydeIssueActivity.objects.filter(
            issue_id=test_issue.id, user_id=(await OxydeUser.objects.get(email="test@example.com")).id).all()]
        assert {ActivityType.RITUAL_REJECTED, ActivityType.STATUS_CHANGED, ActivityType.UNASSIGNED} <= set(kinds)
        told = await OxydeInboxEntry.objects.filter(recipient_user_id=agent.id, kind="GATE_REJECTED").all()
        assert len(told) == 1 and "is unassigned and back in todo" in told[0].title
        assert told[0].body == "Use the other table."

    async def test_after_a_rejection_the_gate_is_asked_again(self, client, claimed, agent, design, web, test_issue):
        await _decide(client, web, design, test_issue, "reject", note="No.")
        assert (await _patch(client, _headers(agent), test_issue, status="done")).status_code == 409
        await OxydeTicketLimbo.objects.filter(issue_id=test_issue.id).delete()
        assert (await _claim(client, agent, test_issue)).status_code == 409
        await _attest(client, agent, design, test_issue, "Another design.")
        again = await _claim(client, agent, test_issue)
        assert again.status_code == 200 and again.json()["claim_pending_review"] is True

    async def test_a_heartbeat_after_the_rejection_does_not_take_it_back(
        self, client, claimed, agent, design, web, test_issue,
    ):
        stale = await _row(test_issue)
        await _decide(client, web, design, test_issue, "reject", note="No.")
        with pytest.raises(ClaimUndoneError):
            await IssueService().update(
                stale, IssueUpdate(status=IssueStatus.IN_PROGRESS, assignee_id=agent.id), user_id=agent.id)
        assert (await _row(test_issue)).status == IssueStatus.TODO

    async def test_whoever_holds_it_is_told_when_someone_else_attested(
        self, client, agent, other_agent, design, web, test_issue,
    ):
        await _attest(client, agent, design, test_issue)
        assert (await _claim(client, other_agent, test_issue)).status_code == 200
        await _decide(client, web, design, test_issue, "reject", note="No.")
        for who in (agent, other_agent):
            assert await OxydeInboxEntry.objects.filter(recipient_user_id=who.id, kind="GATE_REJECTED").count() == 1

    async def test_rejecting_after_the_lease_ran_out_unassigns_it_too(
        self, client, claimed, agent, design, web, test_issue,
    ):
        await _lapse(client, agent, test_issue)
        assert (await _decide(client, web, design, test_issue, "reject", note="No.")).status_code == 200
        row = await _row(test_issue)
        assert row.status == IssueStatus.TODO and row.assignee_id is None and row.claimed_at is None
        told = await OxydeInboxEntry.objects.filter(recipient_user_id=agent.id, kind="GATE_REJECTED").first()
        assert "is unassigned and back in todo" in told.title

    async def test_rejecting_leaves_a_later_holder_alone(
        self, client, claimed, agent, other_agent, design, web, test_issue,
    ):
        await _lapse(client, agent, test_issue)
        await _patch(client, web, test_issue, assignee_id=other_agent.id)
        await _decide(client, web, design, test_issue, "reject", note="No.")
        row = await _row(test_issue)
        assert row.assignee_id == other_agent.id and row.claimed_at is None
        assert await OxydeInboxEntry.objects.filter(recipient_user_id=other_agent.id, kind="GATE_REJECTED").count() == 0

    async def test_rejecting_unassigns_the_one_it_was_handed_to(
        self, client, claimed, agent, other_agent, design, web, test_issue,
    ):
        """Handed over mid-work, then lapsed: that is the holder."""
        await _patch(client, web, test_issue, assignee_id=other_agent.id)
        await _lapse(client, agent, test_issue)
        await _decide(client, web, design, test_issue, "reject", note="No.")
        assert (await _row(test_issue)).assignee_id is None

    async def test_rejecting_unassigns_the_last_holder_and_not_one_before(
        self, client, claimed, agent, other_agent, design, web, test_issue,
    ):
        """An earlier claim ran out; the one after it was put back by hand."""
        await _lapse(client, agent, test_issue)
        assert (await _claim(client, other_agent, test_issue)).status_code == 200
        await _patch(client, _headers(other_agent), test_issue, status="todo")
        assert (await _row(test_issue)).assignee_id == other_agent.id
        await _decide(client, web, design, test_issue, "reject", note="No.")
        assert (await _row(test_issue)).assignee_id is None
        assert await OxydeInboxEntry.objects.filter(recipient_user_id=other_agent.id, kind="GATE_REJECTED").count() == 1

    @pytest.mark.parametrize("at_once", [True, False])
    async def test_rejecting_leaves_one_given_it_after_it_was_put_back(
        self, client, claimed, agent, other_agent, design, web, test_issue, at_once,
    ):
        if at_once:
            await _patch(client, web, test_issue, status="todo", assignee_id=other_agent.id)
        else:
            await _patch(client, _headers(agent), test_issue, status="todo")
            await _patch(client, web, test_issue, assignee_id=other_agent.id)
        await _decide(client, web, design, test_issue, "reject", note="No.")
        row = await _row(test_issue)
        assert row.assignee_id == other_agent.id and row.claimed_at is None

    @pytest.mark.parametrize("given_on", [True, False])
    async def test_rejecting_tells_who_had_it_when_work_stopped(
        self, client, claimed, agent, other_agent, design, web, test_team, test_user, test_issue, given_on,
    ):
        """Handed over mid-work, put back, then given on or left with nobody."""
        await _patch(client, web, test_issue, assignee_id=other_agent.id)
        third = await _agent("Cedar", test_team, test_user) if given_on else None
        await _patch(client, web, test_issue, status="todo")
        await _patch(client, web, test_issue, assignee_id=third.id if third else None)
        await _decide(client, web, design, test_issue, "reject", note="No.")
        assert (await _row(test_issue)).assignee_id == (third.id if third else None)
        told = await OxydeInboxEntry.objects.filter(kind="GATE_REJECTED", issue_id=test_issue.id).all()
        told = [e.recipient_user_id for e in told]
        assert told.count(other_agent.id) == 1 and told.count(agent.id) == 1
        assert third is None or third.id not in told

    async def test_rejecting_leaves_a_later_holder_when_a_late_write_followed_the_lapse(
        self, client, claimed, agent, other_agent, design, web, test_user, test_issue,
    ):
        late = await _row(test_issue)
        await _lapse(client, agent, test_issue)
        await _patch(client, web, test_issue, assignee_id=other_agent.id)
        await IssueService().update(
            late, IssueUpdate(status=IssueStatus.TODO), user_id=test_user.id, is_human_request=True)
        await _decide(client, web, design, test_issue, "reject", note="No.")
        assert (await _row(test_issue)).assignee_id == other_agent.id

    async def test_rejecting_unassigns_after_a_late_write_took_the_work_up_again(
        self, client, claimed, agent, other_agent, design, web, test_issue,
    ):
        """The write read the ticket before the lapse, so its row does not
        say the work started again."""
        late = await _row(test_issue)
        await _lapse(client, agent, test_issue)
        await IssueService().update(
            late, IssueUpdate(status=IssueStatus.IN_REVIEW), user_id=agent.id, is_human_request=False)
        await _patch(client, web, test_issue, assignee_id=other_agent.id)
        await _patch(client, web, test_issue, status="todo")
        await _decide(client, web, design, test_issue, "reject", note="No.")
        assert (await _row(test_issue)).assignee_id is None

    async def test_rejecting_unpins_an_epic_nobody_has(self, client, claimed, design, web, test_issue):
        await OxydeIssue.objects.filter(id=test_issue.id).update(issue_type=IssueType.EPIC)
        await _patch(client, web, test_issue, status="todo", assignee_id=None)
        assert (await _row(test_issue)).status_pinned is True
        await _decide(client, web, design, test_issue, "reject", note="No.")
        assert (await _row(test_issue)).status_pinned is False

    async def test_rejecting_a_canceled_one_leaves_it_canceled(self, client, claimed, agent, design, web, test_issue):
        await _patch(client, _headers(agent), test_issue, status="canceled")
        await _decide(client, web, design, test_issue, "reject", note="No.")
        assert (await _row(test_issue)).status == IssueStatus.CANCELED

    async def test_one_rejection_of_two_undoes_the_claim_for_both(
        self, client, agent, design, web, make_ritual, test_issue,
    ):
        second = await make_ritual(
            name="security", trigger=RitualTrigger.TICKET_CLAIM, approval_mode=ApprovalMode.REVIEW,
            claim_before_approval=True)
        for ritual in (design, second):
            await _attest(client, agent, ritual, test_issue)
        assert (await _claim(client, agent, test_issue)).status_code == 200
        await _decide(client, web, design, test_issue, "reject", note="No.")
        assert (await RitualService().get_issue_attestation(second.id, test_issue.id)).claimed_unapproved_at is None

    async def test_an_epic_goes_back_to_following_its_children(self, client, agent, design, web, test_issue):
        await OxydeIssue.objects.filter(id=test_issue.id).update(issue_type="EPIC")
        await _attest(client, agent, design, test_issue)
        assert (await _claim(client, agent, test_issue)).status_code == 200
        await _decide(client, web, design, test_issue, "reject", note="No.")
        row = await _row(test_issue)
        assert row.status_pinned is False and row.status != IssueStatus.IN_PROGRESS


class TestRitualChangesUnderAClaim:
    async def test_turning_the_choice_off_does_not_let_a_claim_go(self, client, claimed, design, agent, web, test_issue):
        r = await client.patch(f"/api/rituals/{design.id}", headers=web, json={"claim_before_approval": False})
        assert r.status_code == 200
        assert (await _patch(client, _headers(agent), test_issue, status="done")).status_code == 409

    async def test_a_ritual_made_a_gate_can_still_be_rejected(self, client, claimed, design, web, test_issue):
        await client.patch(f"/api/rituals/{design.id}", headers=web, json={"approval_mode": "gate"})
        r = await _decide(client, web, design, test_issue, "reject", note="No.")
        assert r.status_code == 200, r.text
        assert (await _row(test_issue)).status == IssueStatus.TODO

    async def test_and_completed(self, client, claimed, design, web, test_issue):
        await client.patch(f"/api/rituals/{design.id}", headers=web, json={"approval_mode": "gate"})
        assert (await _decide(client, web, design, test_issue, "complete", note="Fine.")).status_code == 200
        assert (await client.get(f"/api/issues/{test_issue.id}", headers=web)).json()["claim_pending_review"] is False

    @pytest.mark.parametrize("change", ["auto", "deleted"])
    async def test_a_ritual_nobody_decides_any_more_holds_nothing(self, client, claimed, design, web, test_issue, change):
        if change == "auto":
            await client.patch(f"/api/rituals/{design.id}", headers=web, json={"approval_mode": "auto"})
        else:
            await client.delete(f"/api/rituals/{design.id}", headers=web)
        assert (await client.get(f"/api/issues/{test_issue.id}", headers=web)).json()["claim_pending_review"] is False

    @pytest.mark.parametrize("change", ["auto", "deleted", "approve", "reject"])
    async def test_open_pages_are_told_when_the_wait_ends(
        self, client, claimed, design, web, test_issue, test_label, change, monkeypatch,
    ):
        """With the labels: a list replaces its row with what it is told (CHT-2429)."""
        await _patch(client, web, test_issue, label_ids=[test_label.id])
        told = []

        async def record(team_id, event, data, **kwargs):
            told.append((event, data["id"], data["claim_pending_review"], [label["id"] for label in data["labels"]]))

        monkeypatch.setattr("app.websocket.broadcast_issue_event", record)
        if change == "auto":
            await client.patch(f"/api/rituals/{design.id}", headers=web, json={"approval_mode": "auto"})
        elif change == "deleted":
            await client.delete(f"/api/rituals/{design.id}", headers=web)
        else:
            assert (await _decide(client, web, design, test_issue, change, note="So.")).status_code == 200
        assert told == [("updated", test_issue.id, False, [test_label.id])]


    @pytest.mark.parametrize("change", ["auto", "ticket_close", "inactive", "deleted"])
    @pytest.mark.parametrize("canceled", [False, True])
    async def test_letting_claims_go_takes_a_person(
        self, client, claimed, design, test_team, agent, web, test_issue, change, canceled,
    ):
        await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=agent.id, role=TeamRole.ADMIN)
        if canceled:
            await _patch(client, _headers(agent), test_issue, status="canceled")
        body = {"auto": {"approval_mode": "auto"}, "ticket_close": {"trigger": "ticket_close"},
                "inactive": {"is_active": False}}.get(change)

        async def go(headers):
            if body is None:
                return await client.delete(f"/api/rituals/{design.id}", headers=headers)
            return await client.patch(f"/api/rituals/{design.id}", headers=headers, json=body)

        r = await go(_headers(agent))
        assert r.status_code == 403 and r.json()["detail"]["error_code"] == "human_session_required"
        assert (await go(web)).status_code in (200, 204)
        # For good: putting the ritual back does not hold the ticket again.
        r = await client.patch(f"/api/rituals/{design.id}", headers=web, json={
            "is_active": True, "trigger": "ticket_claim", "approval_mode": "review"})
        assert r.status_code == 200, r.text
        assert await claim_review.rituals_waiting_on(test_issue.id) == []

    async def test_an_agent_admin_changes_it_when_nothing_waits(
        self, client, claimed, design, test_team, agent, web, test_issue,
    ):
        await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=agent.id, role=TeamRole.ADMIN)
        await _decide(client, web, design, test_issue, "approve")
        r = await client.patch(f"/api/rituals/{design.id}", headers=_headers(agent), json={"approval_mode": "auto"})
        assert r.status_code == 200

    async def test_a_ticket_that_stops_matching_still_waits(self, client, agent, make_ritual, web, test_issue):
        ritual = await make_ritual(
            name="big", trigger=RitualTrigger.TICKET_CLAIM, approval_mode=ApprovalMode.REVIEW,
            claim_before_approval=True, conditions='{"estimate__gte": 3}')
        await OxydeIssue.objects.filter(id=test_issue.id).update(estimate=5)
        await _attest(client, agent, ritual, test_issue)
        assert (await _claim(client, agent, test_issue)).status_code == 200
        await _patch(client, _headers(agent), test_issue, estimate=1)
        assert await _pending(client, agent, test_issue) == [["big"], []]
        await client.patch(f"/api/rituals/{ritual.id}", headers=web, json={"approval_mode": "gate"})
        assert (await _decide(client, web, ritual, test_issue, "complete", note="Fine.")).status_code == 200
        assert (await _patch(client, _headers(agent), test_issue, status="done")).status_code == 200

    async def test_a_gate_in_a_group_can_be_completed_when_the_ticket_stops_matching(
        self, client, agent, make_ritual, web, test_project, test_issue,
    ):
        group = await OxydeRitualGroup.objects.create(
            project_id=test_project.id, name="turns", selection_mode=SelectionMode.ROUND_ROBIN)
        opted = dict(trigger=RitualTrigger.TICKET_CLAIM, approval_mode=ApprovalMode.REVIEW,
                     claim_before_approval=True, group_id=group.id)
        ra = await make_ritual(name="ra", conditions='{"estimate__gte": 3}', **opted)
        await make_ritual(name="rb", **opted)
        await OxydeIssue.objects.filter(id=test_issue.id).update(estimate=5)
        await _attest(client, agent, ra, test_issue)
        assert (await _claim(client, agent, test_issue)).status_code == 200
        await _patch(client, _headers(agent), test_issue, estimate=1)
        assert await _pending(client, agent, test_issue) == [["ra"], []]
        await client.patch(f"/api/rituals/{ra.id}", headers=web, json={"approval_mode": "gate"})
        assert (await _decide(client, web, ra, test_issue, "complete", note="Fine.")).status_code == 200

    async def test_a_round_robin_group_stays_on_the_ritual_it_was_claimed_on(
        self, client, agent, make_ritual, test_project, test_issue,
    ):
        group = await OxydeRitualGroup.objects.create(
            project_id=test_project.id, name="turns", selection_mode=SelectionMode.ROUND_ROBIN)
        made = [await make_ritual(
            name=n, trigger=RitualTrigger.TICKET_CLAIM, approval_mode=ApprovalMode.REVIEW,
            claim_before_approval=True, group_id=group.id) for n in ("ra", "rb")]
        await _attest(client, agent, made[0], test_issue)
        assert (await _claim(client, agent, test_issue)).status_code == 200
        assert await _pending(client, agent, test_issue) == [["ra"], []]
        await _lapse(client, agent, test_issue)
        # Another ticket's turn meanwhile; taking this one up again is no turn.
        await OxydeRitualGroup.objects.filter(id=group.id).update(last_selected_ritual_id=made[1].id)
        assert (await _claim(client, agent, test_issue)).status_code == 200
        assert (await OxydeRitualGroup.objects.get(id=group.id)).last_selected_ritual_id == made[1].id


class TestTheChoice:
    BODY = {"name": "design", "prompt": "Written?", "trigger": "ticket_claim", "approval_mode": "review"}

    async def _create(self, client, headers, project, **body):
        return await client.post(f"/api/projects/{project.id}/rituals", headers=headers, json={**self.BODY, **body})

    async def test_it_is_off_unless_asked_for(self, client, auth_headers, test_project):
        r = await self._create(client, auth_headers, test_project)
        assert r.status_code == 201 and r.json()["claim_before_approval"] is False

    async def test_a_person_in_the_web_app_turns_it_on(self, client, web, test_project):
        r = await self._create(client, web, test_project, claim_before_approval=True)
        assert r.status_code == 201 and r.json()["claim_before_approval"] is True
        r = await self._create(client, web, test_project, name="second")
        r = await client.patch(f"/api/rituals/{r.json()['id']}", headers=web, json={"claim_before_approval": True})
        assert r.status_code == 200 and r.json()["claim_before_approval"] is True

    async def _refused(self, client, headers, project):
        made = await self._create(client, headers, project, claim_before_approval=True)
        assert made.status_code == 403 and made.json()["detail"]["error_code"] == "human_session_required"
        plain = await self._create(client, headers, project, name="plain")
        r = await client.patch(f"/api/rituals/{plain.json()['id']}", headers=headers, json={"claim_before_approval": True})
        assert r.status_code == 403
        assert (await OxydeRitual.objects.get(id=plain.json()["id"])).claim_before_approval is False

    async def test_a_command_line_login_cannot(self, client, auth_headers, test_project):
        await self._refused(client, {**auth_headers, "X-Chaotic-Interactive": "1"}, test_project)

    async def test_a_persons_key_cannot(self, client, auth_headers, test_project):
        key = (await client.post("/api/api-keys", headers=auth_headers, json={"name": "k"})).json()["key"]
        await self._refused(client, {"Authorization": f"Bearer {key}", "X-Chaotic-Interactive": "1"}, test_project)

    async def test_an_agent_who_is_an_admin_cannot(self, client, agent, test_team, test_project):
        await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=agent.id, role=TeamRole.ADMIN)
        await self._refused(client, _headers(agent, **{WEB_LOGIN_CLAIM: WEB_LOGIN}), test_project)

    async def test_anyone_who_may_update_it_may_turn_it_off_or_send_it_unchanged(self, client, auth_headers, design):
        for value in (True, None, False):
            r = await client.patch(f"/api/rituals/{design.id}", headers=auth_headers, json={"claim_before_approval": value})
            assert r.status_code == 200 and r.json()["claim_before_approval"] is (value is not False)

    @pytest.mark.parametrize("change", [{"trigger": "ticket_close"}, {"approval_mode": "gate"}])
    async def test_it_does_not_survive_a_change_that_makes_it_mean_nothing(self, client, auth_headers, design, change):
        r = await client.patch(f"/api/rituals/{design.id}", headers=auth_headers, json=change)
        assert r.json()["claim_before_approval"] is False
        r = await client.patch(
            f"/api/rituals/{design.id}", headers=auth_headers, json={"trigger": "ticket_claim", "approval_mode": "review"})
        assert r.json()["claim_before_approval"] is False

    @pytest.mark.parametrize("body", [{"trigger": "ticket_close"}, {"approval_mode": "auto"}, {"approval_mode": "gate"}])
    async def test_it_is_refused_where_it_means_nothing(self, client, web, test_project, body):
        r = await self._create(client, web, test_project, claim_before_approval=True, **body)
        assert r.status_code == 400 and "ticket_claim ritual in review mode" in r.json()["detail"]

    async def test_the_service_refuses_by_itself(self, design):
        from app.services.ritual_service import PersonRequiredError

        await OxydeRitual.objects.filter(id=design.id).update(claim_before_approval=False)
        with pytest.raises(PersonRequiredError):
            await RitualService().update(
                await OxydeRitual.objects.get(id=design.id), RitualUpdate(claim_before_approval=True))


class TestInbox:
    @pytest_asyncio.fixture
    async def later(self, db, test_user, test_team, claimed):
        """Three newer entries that are about something else."""
        return [await OxydeInboxEntry.objects.create(
            recipient_user_id=test_user.id, kind=InboxEntryKind.MENTION, team_id=test_team.id, title=f"m{n}",
            created_at=datetime.now(timezone.utc) + timedelta(minutes=n),
        ) for n in range(1, 4)]

    async def test_work_under_way_comes_first_and_says_how_far_it_got(
        self, client, agent, web, later, claimed, test_issue,
    ):
        for n, text in enumerate(("Before", "Half of it works", "Tests pass now")):
            await OxydeIssueComment.objects.create(
                issue_id=test_issue.id, author_id=agent.id, content=text,
                created_at=datetime.now(timezone.utc) + timedelta(minutes=n * 10 - 5))
        entries = (await client.get("/api/inbox", headers=web)).json()
        assert [e["title"] for e in entries[1:]] == ["m3", "m2", "m1"]
        first = entries[0]
        assert first["kind"] == "review_requested" and first["issue_id"] == test_issue.id
        work = first["claimed_work"]
        assert work["status"] == "in_progress" and work["claimed_by_name"] == "Lane" and work["since"]
        assert work["claimed_by"] == work["claimer"]["id"] == agent.id and work["claimer"]["is_agent"]
        await OxydeIssue.objects.filter(id=test_issue.id).update(assignee_id=None)
        work = (await client.get("/api/inbox", headers=web)).json()[0]["claimed_work"]
        assert work["claimed_by"] is work["claimer"] is work["claimed_by_name"] is None
        assert work["comments"] == 2 and work["last_comment"] == "Tests pass now"
        assert all(e["claimed_work"] is None for e in entries[1:])

    async def test_paging_repeats_and_drops_nothing(self, client, web, later):
        seen, before = [], None
        while True:
            page = (await client.get("/api/inbox", headers=web, params={
                "limit": 1, **({"before": before} if before else {})})).json()
            if not page:
                break
            seen += [e["title"] for e in page]
            before = page[-1]["id"]
        assert seen[0].startswith("Review requested") and seen[1:] == ["m3", "m2", "m1"]

    async def test_nor_when_the_decision_is_made_between_pages(self, client, web, design, test_issue, later):
        first = (await client.get("/api/inbox", headers=web, params={"limit": 1})).json()
        # Past the limit, so that the last one is an entry that stays put.
        assert [e["title"] for e in first[1:]] == ["m3"]
        await _decide(client, web, design, test_issue, "approve")
        rest = (await client.get("/api/inbox", headers=web, params={"before": first[-1]["id"]})).json()
        assert [e["title"] for e in rest] == ["m2", "m1"]

    async def test_nor_when_the_last_entry_is_claimed_between_pages(
        self, client, agent, design, web, test_user, test_team, test_issue,
    ):
        await _attest(client, agent, design, test_issue)
        for n, title in ((-60, "older"), (60, "newer")):
            await OxydeInboxEntry.objects.create(
                recipient_user_id=test_user.id, kind=InboxEntryKind.MENTION, team_id=test_team.id, title=title,
                created_at=datetime.now(timezone.utc) + timedelta(minutes=n))
        first = (await client.get("/api/inbox", headers=web, params={"limit": 2})).json()
        assert first[-1]["kind"] == "review_requested"
        await _claim(client, agent, test_issue)
        rest = (await client.get("/api/inbox", headers=web, params={"before": first[-1]["id"]})).json()
        assert [e["title"] for e in rest] == ["older"]

    async def test_an_archived_one_takes_its_place_by_time(self, client, web, later, claimed):
        await OxydeInboxEntry.objects.filter(kind="REVIEW_REQUESTED").update(archived_at=datetime.now(timezone.utc))
        entries = (await client.get("/api/inbox", headers=web, params={"include_archived": True})).json()
        assert [e["title"] for e in entries[:3]] == ["m3", "m2", "m1"]
        assert entries[3]["claimed_work"] is None

    async def test_a_review_nobody_claimed_on_keeps_its_place(
        self, client, agent, design, web, db, test_user, test_team, test_issue,
    ):
        await _attest(client, agent, design, test_issue)
        await OxydeInboxEntry.objects.create(
            recipient_user_id=test_user.id, kind=InboxEntryKind.MENTION, team_id=test_team.id, title="newer",
            created_at=datetime.now(timezone.utc) + timedelta(minutes=1))
        entries = (await client.get("/api/inbox", headers=web)).json()
        assert entries[0]["title"] == "newer" and entries[1]["claimed_work"] is None

    async def test_a_synced_device_gets_the_entry_again_when_it_is_claimed(self, client, agent, design, test_issue):
        await _attest(client, agent, design, test_issue)
        before = (await OxydeInboxEntry.objects.filter(kind="REVIEW_REQUESTED").first()).updated_at
        await _claim(client, agent, test_issue)
        assert (await OxydeInboxEntry.objects.filter(kind="REVIEW_REQUESTED").first()).updated_at > before
