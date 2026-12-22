"""An approval can carry a note (CHT-2359).

The note changes nothing about what approving does. It is kept with the
attestation, shown in the issue's activity, and put in the inbox of
whoever attested (and an agent's owner), never the approver's.
"""
import pytest
import pytest_asyncio

from app.enums import (
    ActivityType,
    ApprovalMode,
    InboxEntryKind,
    IssueStatus,
    RitualTrigger,
    TeamRole,
)
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity, OxydeTicketLimbo
from app.oxyde_models.ritual import OxydeRitualAttestation
from app.oxyde_models.team import OxydeTeamMember
from app.oxyde_models.user import OxydeUser
from app.schemas.issue import IssueUpdate
from app.services.inbox_service import InboxService
from app.services.issue_service import ClaimRitualsError, IssueService, TicketRitualsError
from app.services.push_service import DEFAULT_KIND_ENABLED
from app.services.ritual_service import RitualService
from app.services.sprint_service import SprintService
from app.utils.security import create_access_token, get_password_hash

pytestmark = pytest.mark.asyncio

NOTE = "Option B. Otherwise looks good"


def _headers(user) -> dict:
    return {"Authorization": f"Bearer {create_access_token(data={'sub': user.id})}"}


async def _user(email: str, name: str, **extra):
    return await OxydeUser.objects.create(
        email=email, hashed_password=get_password_hash("pw-123456789"), name=name, **extra,
    )


@pytest_asyncio.fixture
async def owner(db, test_team):
    """The agent's owner: a human admin, and not the approver."""
    user = await _user("owner@example.com", "Alice")
    await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=user.id, role=TeamRole.ADMIN)
    return user


@pytest_asyncio.fixture
async def agent(db, test_team, test_project, owner):
    return await _user(
        "bot@example.com", "Bot", is_agent=True,
        parent_user_id=owner.id, agent_team_id=test_team.id, agent_project_id=test_project.id,
    )


async def _attempt(issue, user_id: str, status: IssueStatus):
    issue = await OxydeIssue.objects.get(id=issue.id)
    return await IssueService().update(
        issue, IssueUpdate(status=status), user_id=user_id, is_human_request=False,
    )


async def _attested(issue, agent, ritual, status=IssueStatus.DONE, error=TicketRitualsError):
    with pytest.raises(error):
        await _attempt(issue, agent.id, status)
    return await RitualService().attest_for_issue(
        ritual=ritual, issue_id=issue.id, user_id=agent.id, note="All tests pass",
    )


async def _approve(client, headers, ritual, issue, **kwargs):
    return await client.post(f"/api/rituals/{ritual.id}/approve-issue/{issue.id}", headers=headers, **kwargs)


async def _answers():
    return await OxydeInboxEntry.objects.filter(kind=InboxEntryKind.REVIEW_APPROVED).all()


class TestNoteIsKept:
    async def test_returned_stored_and_on_the_ticket(
        self, client, auth_headers, test_issue, agent, review_close_ritual,
    ):
        att = await _attested(test_issue, agent, review_close_ritual)
        resp = await _approve(client, auth_headers, review_close_ritual, test_issue, json={"note": f"  {NOTE}\n"})
        assert resp.status_code == 200, resp.text
        assert resp.json()["approval_note"] == NOTE
        assert resp.json()["note"] == "All tests pass"
        stored = await OxydeRitualAttestation.objects.get(id=att.id)
        assert stored.approval_note == NOTE

        listed = await client.get(f"/api/rituals/issue/{test_issue.id}/pending", headers=auth_headers)
        [row] = [r for r in listed.json()["completed_rituals"] if r["id"] == review_close_ritual.id]
        assert row["attestation"]["approval_note"] == NOTE

    async def test_in_the_issue_activity(self, client, auth_headers, test_issue, agent, review_close_ritual):
        await _attested(test_issue, agent, review_close_ritual)
        await _approve(client, auth_headers, review_close_ritual, test_issue, json={"note": NOTE})
        resp = await client.get(f"/api/issues/{test_issue.id}/activities", headers=auth_headers)
        [row] = [a for a in resp.json() if a["activity_type"] == "ritual_approved"]
        # The name stays in new_value: `chaotic await --ritual` matches on it.
        assert row["new_value"] == review_close_ritual.name
        assert row["field_name"] == NOTE

    async def test_too_long_is_refused_and_approves_nothing(
        self, client, auth_headers, test_issue, agent, review_close_ritual,
    ):
        att = await _attested(test_issue, agent, review_close_ritual)
        resp = await _approve(client, auth_headers, review_close_ritual, test_issue, json={"note": "x" * 10_001})
        assert resp.status_code == 422
        assert (await OxydeRitualAttestation.objects.get(id=att.id)).approved_at is None

    async def test_a_second_approval_does_not_replace_the_note(
        self, client, auth_headers, owner, test_issue, agent, review_close_ritual,
    ):
        att = await _attested(test_issue, agent, review_close_ritual)
        # Both approvers read the row before either write: the UPDATE decides.
        stale = await OxydeRitualAttestation.objects.get(id=att.id)
        await _approve(client, auth_headers, review_close_ritual, test_issue, json={"note": NOTE})
        with pytest.raises(ValueError, match="already approved"):
            await RitualService().approve_for_issue(stale, owner.id, note="Option A")
        assert (await OxydeRitualAttestation.objects.get(id=att.id)).approval_note == NOTE
        assert {e.body for e in await _answers()} == {NOTE}

    async def test_a_resend_with_the_same_key_tells_the_asker_once(
        self, client, auth_headers, owner, test_issue, agent, review_close_ritual,
    ):
        await _attested(test_issue, agent, review_close_ritual)
        headers = {**auth_headers, "Idempotency-Key": "approve-1"}
        for _ in range(2):
            resp = await _approve(client, headers, review_close_ritual, test_issue, json={"note": NOTE})
            assert resp.status_code == 200, resp.text
        assert sorted(e.recipient_user_id for e in await _answers()) == sorted([agent.id, owner.id])


class TestTheAskerSeesIt:
    async def test_attester_and_owner_but_not_the_approver(
        self, client, auth_headers, test_user, test_issue, agent, owner, review_close_ritual,
    ):
        await _attested(test_issue, agent, review_close_ritual)
        await _approve(client, auth_headers, review_close_ritual, test_issue, json={"note": NOTE})
        entries = {e.recipient_user_id: e for e in await _answers()}
        assert set(entries) == {agent.id, owner.id}
        mine = entries[agent.id]
        assert mine.body == NOTE
        assert mine.source_user_id == test_user.id
        assert mine.issue_id == test_issue.id
        assert mine.title == (
            f"Test User approved your review: {review_close_ritual.name} on {test_issue.identifier}"
        )
        assert "approved Bot's review" in entries[owner.id].title

    async def test_the_agent_reads_it_in_its_inbox(
        self, client, auth_headers, test_issue, agent, review_close_ritual,
    ):
        await _attested(test_issue, agent, review_close_ritual)
        await _approve(client, auth_headers, review_close_ritual, test_issue, json={"note": NOTE})
        rows = (await client.get("/api/inbox", headers=_headers(agent))).json()
        [row] = [r for r in rows if r["kind"] == "review_approved"]
        assert row["body"] == NOTE
        assert row["issue_identifier"] == test_issue.identifier

    async def test_an_owner_approving_their_own_agent_is_not_told(
        self, client, test_issue, agent, owner, review_close_ritual,
    ):
        await _attested(test_issue, agent, review_close_ritual)
        await _approve(client, _headers(owner), review_close_ritual, test_issue, json={"note": NOTE})
        assert [e.recipient_user_id for e in await _answers()] == [agent.id]

    async def test_pushes_by_default(self):
        assert DEFAULT_KIND_ENABLED[InboxEntryKind.REVIEW_APPROVED] is True

    async def test_a_failing_inbox_does_not_undo_the_approval(
        self, client, auth_headers, test_issue, agent, review_close_ritual, monkeypatch,
    ):
        from app.services.inbox_service import InboxService

        async def boom(self, **kwargs):
            raise RuntimeError("inbox down")

        monkeypatch.setattr(InboxService, "notify_review_approved", boom)
        await _attested(test_issue, agent, review_close_ritual)
        resp = await _approve(client, auth_headers, review_close_ritual, test_issue, json={"note": NOTE})
        assert resp.status_code == 200, resp.text
        assert resp.json()["approval_note"] == NOTE


class TestWithoutANote:
    @pytest.mark.parametrize("body", [{}, {"json": {}}, {"json": {"note": None}}, {"json": {"note": " \n "}}])
    async def test_approves_as_before_and_tells_nobody(
        self, client, auth_headers, test_issue, agent, review_close_ritual, body,
    ):
        await _attested(test_issue, agent, review_close_ritual)
        resp = await _approve(client, auth_headers, review_close_ritual, test_issue, **body)
        assert resp.status_code == 200, resp.text
        assert resp.json()["approved_at"] is not None
        assert resp.json()["approval_note"] is None
        assert await _answers() == []
        [row] = await OxydeIssueActivity.objects.filter(
            issue_id=test_issue.id, activity_type=ActivityType.RITUAL_APPROVED,
        ).all()
        assert (row.field_name, row.new_value) == (None, review_close_ritual.name)


class TestTheTicketMovesTheSame:
    """With and without a note, the approval leaves the same state."""

    async def _outcome(self, issue):
        fresh = await OxydeIssue.objects.get(id=issue.id)
        types = [a.activity_type for a in await OxydeIssueActivity.objects.filter(issue_id=issue.id).all()]
        waiting = await OxydeTicketLimbo.objects.filter(issue_id=issue.id, cleared_at=None).count()
        return fresh.status, fresh.assignee_id, fresh.claimed_at is not None, sorted(t.value for t in types), waiting

    @pytest.mark.parametrize("trigger,status,error", [
        (RitualTrigger.TICKET_CLOSE, IssueStatus.DONE, TicketRitualsError),
        (RitualTrigger.TICKET_CLAIM, IssueStatus.IN_PROGRESS, ClaimRitualsError),
    ])
    async def test_same_transition(
        self, client, auth_headers, test_project, test_user, agent, make_ritual, trigger, status, error,
    ):
        from app.schemas.issue import IssueCreate

        ritual = await make_ritual(trigger=trigger, approval_mode=ApprovalMode.REVIEW)
        outcomes = []
        for body in ({}, {"note": NOTE}):
            issue = await IssueService().create(IssueCreate(title="Same"), test_project, test_user.id)
            await _attested(issue, agent, ritual, status, error)
            resp = await _approve(client, auth_headers, ritual, issue, json=body)
            assert resp.status_code == 200, resp.text
            outcomes.append(await self._outcome(issue))
            # And the agent's next try goes through.
            await _attempt(issue, agent.id, status)
            outcomes[-1] += ((await OxydeIssue.objects.get(id=issue.id)).status,)
        assert outcomes[0] == outcomes[1]
        assert outcomes[1][-1] == status


class TestSprintRitual:
    async def test_note_kept_in_history_and_in_the_inbox(
        self, client, auth_headers, test_project, agent, owner, make_ritual,
    ):
        ritual = await make_ritual(trigger=RitualTrigger.EVERY_SPRINT, approval_mode=ApprovalMode.REVIEW)
        current = await SprintService().get_current_sprint(test_project.id)
        if current is None:
            await SprintService().ensure_sprints_exist(test_project.id)
            current = await SprintService().get_current_sprint(test_project.id)
        await SprintService().close_sprint(current)
        resp = await client.post(
            f"/api/rituals/{ritual.id}/attest?project_id={test_project.id}", json={"note": "Report"},
            headers=_headers(agent),
        )
        assert resp.status_code in (200, 201), resp.text
        resp = await client.post(
            f"/api/rituals/{ritual.id}/approve?project_id={test_project.id}", json={"note": NOTE},
            headers=auth_headers,
        )
        assert resp.status_code == 200, resp.text
        assert resp.json()["approval_note"] == NOTE

        entries = await _answers()
        assert {e.recipient_user_id for e in entries} == {agent.id, owner.id}
        assert all(e.body == NOTE and e.issue_id is None and current.name in e.title for e in entries)

        # Nothing else settles them once the project is gone.
        await InboxService().resolve_for_project(test_project.id)
        assert all(e.resolved_at is not None for e in await _answers())

        history = await client.get(f"/api/rituals/history?project_id={test_project.id}", headers=auth_headers)
        assert history.status_code == 200, history.text
        assert NOTE in [h["approval_note"] for h in history.json()]

    @pytest.mark.parametrize("body", [None, {"note": NOTE}])
    async def test_the_sprint_moves_on_with_or_without_a_note(
        self, client, auth_headers, test_project, agent, make_ritual, body,
    ):
        ritual = await make_ritual(trigger=RitualTrigger.EVERY_SPRINT, approval_mode=ApprovalMode.REVIEW)
        await SprintService().ensure_sprints_exist(test_project.id)
        closing = await SprintService().get_current_sprint(test_project.id)
        await SprintService().close_sprint(closing)
        project = f"project_id={test_project.id}"
        await client.post(
            f"/api/rituals/{ritual.id}/attest?{project}", json={"note": "Report"}, headers=_headers(agent),
        )
        resp = await client.post(f"/api/rituals/{ritual.id}/approve?{project}", json=body, headers=auth_headers)
        assert resp.status_code == 200, resp.text
        now = await SprintService().get_current_sprint(test_project.id)
        assert now.id != closing.id and not now.limbo
