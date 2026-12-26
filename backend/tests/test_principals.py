"""Responses that name an actor carry a principal summary: enough to tell a
person from an agent and say whose agent it is (CHT-1500)."""
import pytest

from app.enums import ActivityType, DocumentActivityType, InboxEntryKind
from app.oxyde_models.document import (
    OxydeDocument, OxydeDocumentActivity, OxydeDocumentComment, OxydeDocumentRevision,
)
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.issue import (
    OxydeIssue, OxydeIssueActivity, OxydeIssueComment, OxydeIssueDescriptionRevision,
)
from app.oxyde_models.ritual import OxydeRitualAttestation
from app.schemas.agent import AgentCreate
from app.schemas.principal import PrincipalSummary
from app.services.agent_service import AgentService
from app.services.principals import fill_principals, load_principals

SUMMARY_KEYS = set(PrincipalSummary.model_fields)


@pytest.fixture
async def agent(test_user, test_team):
    created, _, _ = await AgentService().create(AgentCreate(name="Builder Bot"), test_user, test_team.id)
    return created


def _is_agent_of(principal, agent, owner):
    assert set(principal) == SUMMARY_KEYS, principal
    assert principal == {
        "id": agent.id, "name": agent.name, "is_agent": True,
        "owner_id": owner.id, "owner_name": owner.name,
        # A hand-made agent (CHT-1498): no registrar.
        "kind": "assistant", "registered_by_id": None, "registered_by_name": None,
        "avatar_url": None,
    }


def _is_person(principal, user):
    assert principal == {
        "id": user.id, "name": user.name, "is_agent": False, "owner_id": None, "owner_name": None,
        "kind": None, "registered_by_id": None, "registered_by_name": None, "avatar_url": None,
    }


def _ok(response):
    assert response.status_code == 200, response.text
    return response.json()


class TestLoadPrincipals:
    async def test_people_agents_and_unknown_ids(self, test_user, agent):
        got = await load_principals([test_user.id, agent.id, None, "no-such-user"])

        assert set(got) == {test_user.id, agent.id}
        _is_person(got[test_user.id].model_dump(), test_user)
        _is_agent_of(got[agent.id].model_dump(), agent, test_user)

    async def test_an_agent_whose_owner_is_not_in_the_batch(self, test_user, agent):
        """The owner is fetched separately when it was not asked for."""
        got = await load_principals([agent.id])
        assert got[agent.id].owner_name == test_user.name

    async def test_an_agent_without_an_owner(self, agent_user):
        got = await load_principals([agent_user.id])
        assert got[agent_user.id].is_agent is True
        assert got[agent_user.id].owner_id is None and got[agent_user.id].owner_name is None

    async def test_nothing_to_load_costs_nothing(self):
        assert await load_principals([None, ""]) == {}

    async def test_fill_reaches_nested_models(self, test_user, agent):
        from app.schemas.ritual import PendingRitualResponse, RitualAttestationResponse
        from datetime import datetime, timezone

        att = RitualAttestationResponse(
            id="a", ritual_id="r", sprint_id=None, issue_id="i", attested_by=agent.id,
            attested_at=datetime.now(timezone.utc), note=None, approved_by=test_user.id, approved_at=None,
        )
        row = PendingRitualResponse(
            id="r", name="n", prompt="p", approval_mode="auto", note_required=False, attestation=att,
        )
        await fill_principals([row])
        assert row.attestation.attester.is_agent and row.attestation.attester.owner_id == test_user.id
        assert row.attestation.approver.id == test_user.id


class TestAvatars:
    """A summary carries the principal's avatar, so every place that names
    them can show it (CHT-2147); never an inline image, which would be
    copied into every row."""

    @pytest.mark.parametrize("stored, carried", [
        ("\U0001f43b", "\U0001f43b"),
        ("https://example.com/a.png", "https://example.com/a.png"),
        ("/api/avatars/" + "a" * 64, "/api/avatars/" + "a" * 64),
        ("data:image/png;base64,iVBORw0KGgo=", None),
        ("DATA:image/png;base64,iVBORw0KGgo=", None),
        ("https://example.com/" + "a" * 3000, None),
        ("https://example.com/" + "a" * (2048 - 20), "https://example.com/" + "a" * (2048 - 20)),
        ("https://example.com/" + "a" * (2049 - 20), None),
        # Saved before the server refused them (CHT-2003): never passed on.
        ("http://example.com/a.png", None),
        ("javascript://x", None),
        ("//example.com/a.png", None),
        ("/etc/passwd", None),
        # Text is drawn in a letter-sized box.
        ("\U0001f468\u200d\U0001f469\u200d\U0001f467", "\U0001f468\u200d\U0001f469\u200d\U0001f467"),
        ("x" * 16, "x" * 16),
        ("x" * 17, None),
        ("", None),
        (None, None),
    ])
    def test_summary_avatar(self, stored, carried):
        from app.schemas.principal import summary_avatar
        assert summary_avatar(stored) == carried

    async def test_people_and_agents_carry_theirs(self, test_user, agent):
        test_user.avatar_url = "/api/avatars/" + "b" * 64
        await test_user.save(update_fields={"avatar_url"})
        agent.avatar_url = "\U0001f916"
        await agent.save(update_fields={"avatar_url"})

        got = await load_principals([test_user.id, agent.id])
        assert got[test_user.id].avatar_url == "/api/avatars/" + "b" * 64
        assert got[agent.id].avatar_url == "\U0001f916"

    async def test_an_inline_image_is_left_out(self, test_user):
        test_user.avatar_url = "data:image/png;base64," + "A" * 50_000
        await test_user.save(update_fields={"avatar_url"})
        got = await load_principals([test_user.id])
        assert got[test_user.id].avatar_url is None

    async def test_team_members_carry_theirs(self, client, auth_headers, test_user, test_team):
        """The web app's assignee list (board, issue list, pickers) reads it here."""
        test_user.avatar_url = "\U0001f43b"
        await test_user.save(update_fields={"avatar_url"})
        members = _ok(await client.get(f"/api/teams/{test_team.id}/members", headers=auth_headers))
        me = next(m for m in members if m["user_id"] == test_user.id)
        assert me["user"]["avatar_url"] == "\U0001f43b"

    async def test_an_issue_says_who_made_it_with_their_face(
        self, client, auth_headers, test_user, test_issue,
    ):
        test_user.avatar_url = "https://example.com/me.png"
        await test_user.save(update_fields={"avatar_url"})
        one = _ok(await client.get(f"/api/issues/{test_issue.id}", headers=auth_headers))
        assert one["creator"]["avatar_url"] == "https://example.com/me.png"


class TestIssueSurfaces:
    async def test_creator_and_assignee(self, client, auth_headers, test_user, test_project, agent):
        issue = await OxydeIssue.objects.create(
            project_id=test_project.id, identifier=f"{test_project.key}-90", number=90, title="who",
            creator_id=agent.id, assignee_id=test_user.id,
        )

        one = _ok(await client.get(f"/api/issues/{issue.id}", headers=auth_headers))
        _is_agent_of(one["creator"], agent, test_user)
        _is_person(one["assignee"], test_user)
        assert one["creator_name"] == agent.name and one["assignee_name"] == test_user.name

        listed = _ok(await client.get(f"/api/issues?project_id={test_project.id}", headers=auth_headers))
        row = next(r for r in listed if r["id"] == issue.id)
        assert row["creator"] == one["creator"] and row["assignee"] == one["assignee"]

    async def test_unassigned_is_null(self, client, auth_headers, test_issue):
        one = _ok(await client.get(f"/api/issues/{test_issue.id}", headers=auth_headers))
        assert one["assignee"] is None and one["creator"]["is_agent"] is False

    async def test_comments_activity_and_revisions(
        self, client, auth_headers, test_user, test_team, test_issue, agent,
    ):
        await OxydeIssueComment.objects.create(issue_id=test_issue.id, author_id=agent.id, content="hi")
        await OxydeIssueActivity.objects.create(
            issue_id=test_issue.id, user_id=agent.id, activity_type=ActivityType.CREATED,
        )
        await OxydeIssueDescriptionRevision.objects.create(
            issue_id=test_issue.id, version=99, description=test_issue.description, author_id=agent.id,
        )

        comments = _ok(await client.get(f"/api/issues/{test_issue.id}/comments", headers=auth_headers))
        _is_agent_of(comments[0]["author"], agent, test_user)

        team_comments = _ok(await client.get(f"/api/issues/comments?team_id={test_team.id}", headers=auth_headers))
        _is_agent_of(team_comments[0]["author"], agent, test_user)

        acts = _ok(await client.get(f"/api/issues/{test_issue.id}/activities", headers=auth_headers))
        _is_agent_of(acts[0]["user"], agent, test_user)

        feed = _ok(await client.get(f"/api/issues/activities?team_id={test_team.id}", headers=auth_headers))
        _is_agent_of(feed[0]["user"], agent, test_user)

        revs = _ok(await client.get(f"/api/issues/{test_issue.id}/description-revisions", headers=auth_headers))
        _is_agent_of(next(r for r in revs if r["version"] == 99)["author"], agent, test_user)
        rev = _ok(await client.get(f"/api/issues/{test_issue.id}/description-revisions/99", headers=auth_headers))
        _is_agent_of(rev["author"], agent, test_user)

    async def test_a_comment_posted_by_an_agent_says_so(
        self, client, test_user, test_issue, agent,
    ):
        from app.utils.security import create_access_token
        headers = {"Authorization": f"Bearer {create_access_token(data={'sub': agent.id})}"}

        made = await client.post(f"/api/issues/{test_issue.id}/comments", json={"content": "x"}, headers=headers)
        assert made.status_code == 201, made.text
        _is_agent_of(made.json()["author"], agent, test_user)

    async def test_issue_list_costs_a_fixed_number_of_principal_queries(
        self, client, auth_headers, test_user, test_project, agent, monkeypatch,
    ):
        """Batched, not per row: 20 agent-made issues cost what 2 do."""
        from oxyde.db import AsyncDatabase

        calls = []
        real_execute = AsyncDatabase.execute

        async def counting_execute(self, ir):
            calls.append(ir["op"])
            return await real_execute(self, ir)

        async def make(start, n):
            for k in range(start, start + n):
                await OxydeIssue.objects.create(
                    project_id=test_project.id, identifier=f"{test_project.key}-{k}", number=k,
                    title=f"t{k}", creator_id=agent.id, assignee_id=test_user.id,
                )

        async def count():
            calls.clear()
            body = _ok(await client.get(f"/api/issues?project_id={test_project.id}", headers=auth_headers))
            return len(calls), body

        monkeypatch.setattr(AsyncDatabase, "execute", counting_execute)
        await make(100, 2)
        small, _ = await count()
        await make(200, 18)
        large, body = await count()

        assert len(body) == 20
        assert all(r["creator"]["owner_id"] == test_user.id for r in body)
        assert large == small, f"{large - small} extra queries for 18 more rows"


class TestOtherSurfaces:
    async def test_inbox_source_user(self, client, auth_headers, test_user, test_team, agent):
        await OxydeInboxEntry.objects.create(
            recipient_user_id=test_user.id, kind=InboxEntryKind.MENTION, team_id=test_team.id,
            title="ping", source_user_id=agent.id,
        )
        entries = _ok(await client.get("/api/inbox", headers=auth_headers))
        _is_agent_of(entries[0]["source_user"], agent, test_user)
        assert entries[0]["source_user_name"] == agent.name

    async def test_documents_and_doc_comments(self, client, auth_headers, test_user, test_team, agent):
        document = await OxydeDocument.objects.create(team_id=test_team.id, author_id=agent.id, title="d")
        await OxydeDocumentComment.objects.create(document_id=document.id, author_id=agent.id, content="c")
        await OxydeDocumentActivity.objects.create(
            document_id=document.id, team_id=test_team.id, user_id=agent.id,
            activity_type=DocumentActivityType.CREATED,
        )
        await OxydeDocumentRevision.objects.create(
            document_id=document.id, version=1, title="d", content=None, author_id=agent.id,
        )

        _is_agent_of(_ok(await client.get(f"/api/documents/{document.id}", headers=auth_headers))["author"],
                     agent, test_user)
        listed = _ok(await client.get(f"/api/teams/{test_team.id}/documents", headers=auth_headers))
        _is_agent_of(listed[0]["author"], agent, test_user)
        comments = _ok(await client.get(f"/api/documents/{document.id}/comments", headers=auth_headers))
        _is_agent_of(comments[0]["author"], agent, test_user)
        revs = _ok(await client.get(f"/api/documents/{document.id}/revisions", headers=auth_headers))
        _is_agent_of(revs[0]["author"], agent, test_user)
        rev = _ok(await client.get(f"/api/documents/{document.id}/revisions/1", headers=auth_headers))
        _is_agent_of(rev["author"], agent, test_user)
        feed = _ok(await client.get(f"/api/issues/activities?team_id={test_team.id}", headers=auth_headers))
        _is_agent_of(feed[0]["user"], agent, test_user)

    async def test_attestations(self, client, auth_headers, test_user, test_issue, test_project, agent, make_ritual):
        ritual = await make_ritual()
        await OxydeRitualAttestation.objects.create(
            ritual_id=ritual.id, issue_id=test_issue.id, attested_by=agent.id, approved_by=test_user.id,
        )

        pending = _ok(await client.get(f"/api/rituals/issue/{test_issue.id}/pending", headers=auth_headers))
        rows = pending["pending_rituals"] + pending["completed_rituals"]
        att = next(r["attestation"] for r in rows if r.get("attestation"))
        _is_agent_of(att["attester"], agent, test_user)
        _is_person(att["approver"], test_user)

        history = _ok(await client.get(f"/api/rituals/history?project_id={test_project.id}", headers=auth_headers))
        _is_agent_of(history[0]["attester"], agent, test_user)
        _is_person(history[0]["approver"], test_user)
        assert history[0]["attested_by"] == agent.id

    async def test_a_deleted_author_has_no_principal(self, client, auth_headers, test_project):
        issue = await OxydeIssue.objects.create(
            project_id=test_project.id, identifier=f"{test_project.key}-91", number=91, title="orphan",
            creator_id=None,
        )
        one = _ok(await client.get(f"/api/issues/{issue.id}", headers=auth_headers))
        assert one["creator"] is None and one["creator_name"] == "Deleted user"


class TestApproveResponses:
    """The approve endpoints return the built attestation response, so the
    approver they exist to record is named (PR #327 review, finding 1)."""

    async def test_approve_issue_attestation(self, client, auth_headers, test_user, test_project, test_issue, agent):
        from app.enums import ApprovalMode, RitualTrigger
        from app.oxyde_models.ritual import OxydeRitual

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id, name="review-ticket", prompt="?",
            trigger=RitualTrigger.TICKET_CLOSE, approval_mode=ApprovalMode.REVIEW,
        )
        await OxydeRitualAttestation.objects.create(
            ritual_id=ritual.id, issue_id=test_issue.id, attested_by=agent.id, note="done",
        )

        got = _ok(await client.post(f"/api/rituals/{ritual.id}/approve-issue/{test_issue.id}", headers=auth_headers))

        _is_agent_of(got["attester"], agent, test_user)
        _is_person(got["approver"], test_user)
        assert got["attested_by_name"] == agent.name and got["approved_by_name"] == test_user.name

    async def test_approve_sprint_attestation(self, client, auth_headers, test_user, test_project, agent):
        from app.enums import ApprovalMode, SprintStatus
        from app.oxyde_models.ritual import OxydeRitual
        from app.oxyde_models.sprint import OxydeSprint

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id, name="review-sprint", prompt="?", approval_mode=ApprovalMode.REVIEW,
        )
        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id, name="Sprint 1", status=SprintStatus.COMPLETED, limbo=True,
        )
        await OxydeRitualAttestation.objects.create(
            ritual_id=ritual.id, sprint_id=sprint.id, attested_by=agent.id, note="done",
        )

        got = _ok(await client.post(
            f"/api/rituals/{ritual.id}/approve?project_id={test_project.id}", headers=auth_headers,
        ))

        _is_agent_of(got["attester"], agent, test_user)
        _is_person(got["approver"], test_user)


async def test_pending_rituals_load_principals_once_for_all_rows(
    client, auth_headers, test_user, test_issue, agent, make_ritual, monkeypatch,
):
    """Attesters for every ritual on the pending/completed lists come from
    one batched load, not one per attested ritual (review finding 4)."""
    from app.services import principals as principals_mod

    for _ in range(4):
        ritual = await make_ritual()
        await OxydeRitualAttestation.objects.create(
            ritual_id=ritual.id, issue_id=test_issue.id, attested_by=agent.id,
        )

    loads = []
    real = principals_mod.load_principals

    async def counting(ids):
        loads.append(1)
        return await real(ids)

    monkeypatch.setattr(principals_mod, "load_principals", counting)
    body = _ok(await client.get(f"/api/rituals/issue/{test_issue.id}/pending", headers=auth_headers))

    atts = [r["attestation"] for r in body["pending_rituals"] + body["completed_rituals"] if r.get("attestation")]
    assert len(atts) == 4
    for att in atts:
        _is_agent_of(att["attester"], agent, test_user)
        assert att["attested_by_name"] == agent.name
    assert len(loads) <= 2, f"{len(loads)} principal loads for one response"


class TestTeamSurfaces:
    """Team members, the team's admin log and a sprint's transactions name
    their principal as a summary too (CHT-1429)."""

    async def test_team_members(self, client, auth_headers, test_user, test_team, agent):
        from app.enums import TeamRole
        from app.oxyde_models.team import OxydeTeamMember

        await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=agent.id, role=TeamRole.MEMBER)
        members = _ok(await client.get(f"/api/teams/{test_team.id}/members", headers=auth_headers))
        by_id = {m["user_id"]: m for m in members}
        _is_person(by_id[test_user.id]["user"], test_user)
        _is_agent_of(by_id[agent.id]["user"], agent, test_user)

    async def test_team_activity(self, client, auth_headers, test_user, test_team, agent):
        from app.enums import TeamActivityAction
        from app.oxyde_models.team import OxydeTeamActivity

        await OxydeTeamActivity.objects.create(
            team_id=test_team.id, action=TeamActivityAction.MEMBER_REMOVED,
            actor_id=agent.id, target_user_id=test_user.id,
        )
        rows = _ok(await client.get(f"/api/teams/{test_team.id}/activity", headers=auth_headers))
        row = next(r for r in rows if r["actor_id"] == agent.id)
        _is_agent_of(row["actor"], agent, test_user)
        _is_person(row["target_user"], test_user)

    async def test_budget_transactions(self, client, auth_headers, test_user, test_sprint, agent):
        from app.oxyde_models.issue import OxydeBudgetTransaction

        await OxydeBudgetTransaction.objects.create(
            sprint_id=test_sprint.id, user_id=agent.id, points=2, issue_identifier="ENG-1",
            issue_title="t", sprint_name=test_sprint.name,
        )
        await OxydeBudgetTransaction.objects.create(
            sprint_id=test_sprint.id, user_id=None, points=1, issue_identifier="ENG-2",
            issue_title="u", sprint_name=test_sprint.name,
        )
        rows = _ok(await client.get(f"/api/sprints/{test_sprint.id}/transactions", headers=auth_headers))
        by_issue = {r["issue_identifier"]: r for r in rows}
        _is_agent_of(by_issue["ENG-1"]["user"], agent, test_user)
        assert by_issue["ENG-2"]["user"] is None

    async def test_a_deleted_user_on_the_admin_log(self, client, auth_headers, test_team):
        from app.enums import TeamActivityAction
        from app.oxyde_models.team import OxydeTeamActivity

        await OxydeTeamActivity.objects.create(
            team_id=test_team.id, action=TeamActivityAction.MEMBER_REMOVED,
            actor_id="gone-user", target_user_id="gone-user",
        )
        rows = _ok(await client.get(f"/api/teams/{test_team.id}/activity", headers=auth_headers))
        row = next(r for r in rows if r["actor_id"] == "gone-user")
        assert row["actor"] is None and row["target_user"] is None and row["actor_name"] is None

    async def test_a_role_change_names_the_member(self, client, auth_headers, test_user, test_team, agent):
        from app.enums import TeamRole
        from app.oxyde_models.team import OxydeTeamMember

        await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=agent.id, role=TeamRole.MEMBER)
        changed = _ok(await client.patch(
            f"/api/teams/{test_team.id}/members/{agent.id}", json={"role": "admin"}, headers=auth_headers,
        ))
        _is_agent_of(changed["user"], agent, test_user)
        assert changed["user_name"] == agent.name
