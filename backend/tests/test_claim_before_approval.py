"""Claiming a ticket ahead of its review (CHT-1379).

A ticket_claim ritual in review mode may let the ticket be claimed once
its attestation is written. The claim then waits for the review: the
ticket says so, cannot close, and comes first in the approvers' inbox.
Approving ends the wait; rejecting undoes the claim. Off unless a person
signed in to the web app turned it on.
"""
from datetime import datetime, timedelta, timezone

import pytest
import pytest_asyncio

from app.enums import ActivityType, ApprovalMode, InboxEntryKind, IssueStatus, RitualTrigger, TeamRole
from app.mcp_server import context, tools
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity, OxydeIssueComment, OxydeTicketLimbo
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.ritual import OxydeRitual, OxydeRitualAttestation
from app.oxyde_models.team import OxydeTeamMember
from app.oxyde_models.user import OxydeUser
from app.schemas.ritual import RitualUpdate
from app.services.issue_service import IssueService
from app.services.ritual_service import RitualService
from app.utils.security import WEB_LOGIN, WEB_LOGIN_CLAIM, create_access_token

from .mcp_principal import api_key_principal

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


async def _row(issue):
    return await OxydeIssue.objects.get(id=issue.id)


@pytest_asyncio.fixture
async def claimed(client, agent, design, test_issue):
    """The ticket, claimed by the agent ahead of its review."""
    await _attest(client, agent, design, test_issue)
    r = await _claim(client, agent, test_issue)
    assert r.status_code == 200, r.text
    return r.json()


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
        await OxydeIssue.objects.filter(id=test_issue.id).update(
            lease_expires_at=datetime.now(timezone.utc) - timedelta(hours=1))
        seen = (await client.get(f"/api/issues/{test_issue.id}", headers=_headers(agent))).json()
        assert seen["status"] == "todo" and seen["claim_pending_review"] is True
        assert (await _claim(client, agent, test_issue)).status_code == 200
        assert (await RitualService().get_issue_attestation(design.id, test_issue.id)).claimed_unapproved_at == began

    async def test_the_mcp_tools_claim_and_show_it(self, db, agent, design, test_issue, test_project):
        token = context.current_mcp_principal.set(api_key_principal(agent))
        try:
            started = await tools.issue_start(test_issue.identifier, attest={"design-review": "The design."})
            seen = await tools.issue_view(test_issue.identifier)
        finally:
            context.current_mcp_principal.reset(token)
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

    async def test_a_batch_update_does_not_get_round_it(self, client, claimed, agent, test_issue):
        await client.post("/api/issues/batch-update", headers=_headers(agent),
                          json={"issue_ids": [test_issue.id], "status": "done"})
        assert (await _row(test_issue)).status == IssueStatus.IN_PROGRESS

    async def test_a_close_requested_earlier_does_not_go_through(self, claimed, agent, test_issue, make_ritual):
        from app.enums import LimboType

        intent = await OxydeTicketLimbo.objects.create(
            issue_id=test_issue.id, limbo_type=LimboType.CLOSE, requested_by_id=agent.id)
        await IssueService().apply_intent_transition(test_issue.id, LimboType.CLOSE, agent.id, intent_id=intent.id)
        assert (await _row(test_issue)).status == IssueStatus.IN_PROGRESS
        canceled = await OxydeIssueActivity.objects.filter(
            issue_id=test_issue.id, activity_type=ActivityType.INTENT_CANCELED).first()
        assert canceled.field_name == "its claim is still waiting for review"

    async def test_canceling_is_not_held(self, client, claimed, agent, test_issue):
        r = await _patch(client, _headers(agent), test_issue, status="canceled")
        assert r.status_code == 200 and r.json()["claim_pending_review"] is False

    async def test_it_cannot_be_moved_out_of_reach_of_its_review(
        self, client, claimed, web, test_issue, test_team,
    ):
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
        assert len(told) == 1 and "is back in todo, unassigned" in told[0].title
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
        from app.schemas.issue import IssueUpdate
        from app.services.issue_service import IssueAlreadyClaimedError

        with pytest.raises(IssueAlreadyClaimedError):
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

    async def test_rejecting_a_ticket_already_back_in_todo_keeps_its_holder(
        self, client, claimed, agent, design, web, test_issue,
    ):
        await _patch(client, _headers(agent), test_issue, status="todo")
        assert (await _decide(client, web, design, test_issue, "reject", note="No.")).status_code == 200
        row = await _row(test_issue)
        assert row.assignee_id == agent.id and row.claimed_at is None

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
        assert work["comments"] == 2 and work["last_comment"] == "Tests pass now"
        assert all(e["claimed_work"] is None for e in entries[1:])

    async def test_paging_repeats_and_drops_nothing(self, client, web, later):
        seen, before = [], None
        while True:
            page = (await client.get("/api/inbox", headers=web, params={
                "limit": 1, **({"before": before} if before else {})})).json()
            if not page:
                break
            seen.append(page[0]["title"])
            before = page[-1]["id"]
        assert seen[1:] == ["m3", "m2", "m1"] and seen[0].startswith("Review requested")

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
