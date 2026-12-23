"""A project-scoped agent has no team-wide access (CHT-1780).

``AgentService.create`` sets ``agent_team_id`` on a project-scoped agent
too (its project's team). ``can_read_team_data`` used to compare only
that column, so such an agent passed every team-wide check: the team's
issue list, search, activity and comment feeds, team-level documents,
templates, project creation, label edits, and MCP ``resolve_team``.

These tests pin both halves of the fix: every team-wide path refuses it,
and the paths it needs for its own project keep working -- the team's
directory (team row, members, agents, labels), the project list confined
to its project, and the project-filtered forms of search, activity and
document listing.
"""
import pytest
import pytest_asyncio

from app.api.visibility import PROJECT_SCOPED_TEAM_DATA_DETAIL, TEAM_HIDDEN_DETAIL
from app.mcp_server import context, tools
from app.oxyde_models.document import OxydeDocument, OxydeDocumentComment
from app.oxyde_models.issue import OxydeIssue, OxydeIssueComment
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.team import OxydeTeam
from app.schemas.agent import AgentCreate
from app.services.agent_service import AgentService

from .mcp_principal import api_key_principal

pytestmark = pytest.mark.asyncio


@pytest_asyncio.fixture
async def sibling(db, test_team):
    """Another project in the agent's team: the thing it must not see."""
    return await OxydeProject.objects.create(team_id=test_team.id, name="Sibling", key="SIB")


@pytest_asyncio.fixture
async def proj_agent(db, test_user, test_team, test_project):
    """A project-scoped agent made the normal way (agent_team_id set)."""
    agent, key, _ = await AgentService().create(
        AgentCreate(name="Proj Bot"), test_user, test_team.id, project_id=test_project.id,
    )
    assert agent.agent_team_id == test_team.id and agent.agent_project_id == test_project.id
    return agent, {"Authorization": f"Bearer {key}"}


@pytest_asyncio.fixture
async def team_agent(db, test_user, test_team):
    agent, key, _ = await AgentService().create(AgentCreate(name="Team Bot"), test_user, test_team.id)
    return agent, {"Authorization": f"Bearer {key}"}


async def _issue(project, n, creator_id, **kw):
    return await OxydeIssue.objects.create(
        project_id=project.id, identifier=f"{project.key}-{n}", number=n,
        title=f"{project.key} issue {n}", creator_id=creator_id, **kw,
    )


class TestRefused:
    """Team-wide reads and writes: 403 for the project-scoped agent."""

    @pytest.mark.parametrize("path", [
        "/api/issues?team_id={team}",
        "/api/teams/{team}/issues/ready",
        "/api/issues/search?team_id={team}&q=issue",
        "/api/issues/activities?team_id={team}",
        "/api/issues/comments?team_id={team}",
        "/api/teams/{team}/documents",
        "/api/teams/{team}/templates",
        "/api/teams/{team}/issues/query",
    ])
    async def test_team_wide_read(self, client, proj_agent, test_team, path):
        _, headers = proj_agent
        response = await client.get(path.format(team=test_team.id), headers=headers)
        assert response.status_code == 403, response.text
        # Its own team: told why, not "Not authorized to access this team",
        # which sent session identities looking for a membership problem
        # (CHT-1955).
        assert response.json()["detail"] == PROJECT_SCOPED_TEAM_DATA_DETAIL

    async def test_another_team_keeps_the_generic_refusal(self, client, proj_agent, db):
        """A team it is not in answers as before, one text for every team
        (CHT-1842): the reason is given only where it reveals nothing."""
        other = await OxydeTeam.objects.create(name="Other", key="OTH")
        _, headers = proj_agent
        for path in (f"/api/teams/{other.id}/templates", f"/api/issues/activities?team_id={other.id}",
                     "/api/teams/no-such-team/templates"):
            response = await client.get(path, headers=headers)
            assert response.status_code == 403, path
            assert response.json()["detail"] == TEAM_HIDDEN_DETAIL, path

    async def test_sibling_project_filters(self, client, proj_agent, test_team, sibling):
        _, headers = proj_agent
        for path in (
            f"/api/issues/search?team_id={test_team.id}&q=x&project_id={sibling.id}",
            f"/api/issues/activities?team_id={test_team.id}&project_id={sibling.id}",
            f"/api/issues/comments?team_id={test_team.id}&project_id={sibling.id}",
            f"/api/teams/{test_team.id}/documents?project_id={sibling.id}",
        ):
            assert (await client.get(path, headers=headers)).status_code == 403, path
        # Keyed by the project alone, the sibling answers like a missing
        # project (CHT-1785).
        listed = await client.get(f"/api/issues?project_id={sibling.id}", headers=headers)
        assert listed.status_code == 404 and listed.json()["detail"] == "Project not found"

    async def test_own_project_under_another_team(self, client, proj_agent, test_project):
        # Project access alone ignores the team, so the URL's team must be
        # pinned to the project: no reading another team through its key.
        _, headers = proj_agent
        other = await OxydeTeam.objects.create(name="Other", key="OTH")
        for path in (
            f"/api/issues/search?team_id={other.id}&q=x&project_id={test_project.id}",
            f"/api/issues/activities?team_id={other.id}&project_id={test_project.id}",
            # The comment feed answers like the activity feed (CHT-1952), a
            # 404 that does not rest on its SQL's team pin alone.
            f"/api/issues/comments?team_id={other.id}&project_id={test_project.id}",
            # And the document list, which used to answer 200 [] (CHT-1976).
            f"/api/teams/{other.id}/documents?project_id={test_project.id}",
        ):
            assert (await client.get(path, headers=headers)).status_code == 404, path
        assert (await client.get(f"/api/teams/{other.id}/projects", headers=headers)).status_code == 403

    async def test_team_level_document(self, client, proj_agent, test_document):
        _, headers = proj_agent
        # Out of scope answers like a missing document (CHT-1785).
        assert (await client.get(f"/api/documents/{test_document.id}", headers=headers)).status_code == 404
        assert (await client.delete(f"/api/documents/{test_document.id}", headers=headers)).status_code == 404

    async def test_team_level_document_create_says_why(self, client, proj_agent, test_team):
        # Refused by design (CHT-1780), but the generic team message read
        # like a broken key; it names the way that works (CHT-1952).
        _, headers = proj_agent
        response = await client.post(
            f"/api/teams/{test_team.id}/documents", json={"title": "Global", "icon": "📝"}, headers=headers,
        )
        assert response.status_code == 403
        assert "project-scoped identity can only create documents in its project" in response.json()["detail"]
        assert await OxydeDocument.objects.filter(title="Global").count() == 0

    async def test_create_project(self, client, proj_agent, test_team):
        _, headers = proj_agent
        response = await client.post(
            f"/api/teams/{test_team.id}/projects", json={"name": "Rogue", "key": "ROG"}, headers=headers,
        )
        assert response.status_code == 403
        assert response.json()["detail"] == PROJECT_SCOPED_TEAM_DATA_DETAIL

    async def test_update_label(self, client, proj_agent, test_label):
        # A rename changes the label on every project's issues.
        _, headers = proj_agent
        response = await client.patch(f"/api/labels/{test_label.id}", json={"name": "Renamed"}, headers=headers)
        assert response.status_code == 403
        assert response.json()["detail"] == PROJECT_SCOPED_TEAM_DATA_DETAIL

    async def test_assignee_query_is_confined(self, client, proj_agent, test_project, sibling, test_user):
        # `issue mine` queries by assignee alone; that used to cover the team.
        agent, headers = proj_agent
        own = await _issue(test_project, 1, test_user.id, assignee_id=agent.id)
        await _issue(sibling, 1, test_user.id, assignee_id=agent.id)
        await _issue(sibling, 2, test_user.id, assignee_id=test_user.id)
        for assignee in (agent.id, test_user.id):
            response = await client.get(f"/api/issues?assignee_id={assignee}", headers=headers)
            assert response.status_code == 200
            ids = [i["id"] for i in response.json()]
            assert ids == ([own.id] if assignee == agent.id else [])


class TestPreserved:
    """What the agent needs for work in its own project."""

    async def test_team_directory(self, client, proj_agent, team_agent, test_team):
        agent, headers = proj_agent
        other_agent, _ = team_agent
        assert (await client.get(f"/api/teams/{test_team.id}", headers=headers)).status_code == 200
        members = await client.get(f"/api/teams/{test_team.id}/members", headers=headers)
        assert members.status_code == 200 and members.json()
        agents = await client.get(f"/api/teams/{test_team.id}/agents", headers=headers)
        assert agents.status_code == 200
        assert {agent.id, other_agent.id} <= {a["id"] for a in agents.json()}
        assert (await client.get(f"/api/agents/{other_agent.id}", headers=headers)).status_code == 200

    async def test_project_list_is_confined(self, client, proj_agent, test_team, test_project, sibling):
        _, headers = proj_agent
        response = await client.get(f"/api/teams/{test_team.id}/projects", headers=headers)
        assert response.status_code == 200
        assert [p["id"] for p in response.json()] == [test_project.id]
        skipped = await client.get(f"/api/teams/{test_team.id}/projects?skip=1", headers=headers)
        assert skipped.json() == []

    async def test_labels(self, client, proj_agent, test_team, test_label):
        _, headers = proj_agent
        listed = await client.get(f"/api/teams/{test_team.id}/labels", headers=headers)
        assert listed.status_code == 200 and test_label.id in {lb["id"] for lb in listed.json()}
        assert (await client.get(f"/api/labels/{test_label.id}", headers=headers)).status_code == 200
        created = await client.post(f"/api/teams/{test_team.id}/labels", json={"name": "agent-made"}, headers=headers)
        assert created.status_code in (200, 201), created.text

    async def test_project_filtered_reads(self, client, proj_agent, test_team, test_project, sibling, test_user):
        agent, headers = proj_agent
        own = await _issue(test_project, 1, test_user.id)
        await _issue(sibling, 1, test_user.id)
        listed = await client.get(f"/api/issues?project_id={test_project.id}", headers=headers)
        assert [i["id"] for i in listed.json()] == [own.id]
        found = await client.get(
            f"/api/issues/search?team_id={test_team.id}&q=issue&project_id={test_project.id}", headers=headers,
        )
        assert found.status_code == 200 and [i["id"] for i in found.json()] == [own.id]
        feed = await client.get(
            f"/api/issues/activities?team_id={test_team.id}&project_id={test_project.id}", headers=headers,
        )
        assert feed.status_code == 200
        ready = await client.get(f"/api/projects/{test_project.id}/issues/ready", headers=headers)
        assert ready.status_code == 200

    async def test_own_project_comment_feed(self, client, proj_agent, test_team, test_project, sibling, test_user):
        # The project filter is the comment feed's project-confined path
        # (CHT-1952): its own issues' and documents' comments, nothing of
        # the sibling project's or of team-level documents.
        _, headers = proj_agent
        own, sib = await _issue(test_project, 1, test_user.id), await _issue(sibling, 1, test_user.id)
        own_doc = await OxydeDocument.objects.create(
            team_id=test_team.id, project_id=test_project.id, author_id=test_user.id, title="Own doc",
        )
        sib_doc = await OxydeDocument.objects.create(
            team_id=test_team.id, project_id=sibling.id, author_id=test_user.id, title="Sib doc",
        )
        team_doc = await OxydeDocument.objects.create(team_id=test_team.id, author_id=test_user.id, title="Team doc")
        await OxydeIssueComment.objects.create(issue_id=own.id, author_id=test_user.id, content="own issue")
        await OxydeIssueComment.objects.create(issue_id=sib.id, author_id=test_user.id, content="sib issue")
        for doc, text in ((own_doc, "own doc"), (sib_doc, "sib doc"), (team_doc, "team doc")):
            await OxydeDocumentComment.objects.create(document_id=doc.id, author_id=test_user.id, content=text)

        feed = await client.get(
            f"/api/issues/comments?team_id={test_team.id}&project_id={test_project.id}", headers=headers,
        )
        assert feed.status_code == 200, feed.text
        assert sorted(c["content"] for c in feed.json()) == ["own doc", "own issue"]
        by_source = {c["source_type"]: c for c in feed.json()}
        assert by_source["issue"]["issue_identifier"] == own.identifier
        assert by_source["document"]["document_title"] == "Own doc"
        # The sibling's feed stays refused, as the unfiltered one does.
        sib_feed = await client.get(
            f"/api/issues/comments?team_id={test_team.id}&project_id={sibling.id}", headers=headers,
        )
        assert sib_feed.status_code == 403

    async def test_own_project_documents(self, client, proj_agent, test_team, test_project):
        agent, headers = proj_agent
        created = await client.post(
            f"/api/teams/{test_team.id}/documents",
            json={"title": "Notes", "icon": "📝", "project_id": test_project.id}, headers=headers,
        )
        assert created.status_code == 201, created.text
        doc_id = created.json()["id"]
        await OxydeDocument.objects.create(team_id=test_team.id, author_id=agent.id, title="Global")
        listed = await client.get(f"/api/teams/{test_team.id}/documents?project_id={test_project.id}", headers=headers)
        assert [d["id"] for d in listed.json()] == [doc_id]
        assert (await client.delete(f"/api/documents/{doc_id}", headers=headers)).status_code == 204

    async def test_team_scoped_agent_keeps_team_wide_access(self, client, team_agent, test_team, sibling):
        _, headers = team_agent
        for path in (
            f"/api/issues?team_id={test_team.id}",
            f"/api/issues/activities?team_id={test_team.id}",
            f"/api/teams/{test_team.id}/documents",
        ):
            assert (await client.get(path, headers=headers)).status_code == 200, path
        projects = await client.get(f"/api/teams/{test_team.id}/projects", headers=headers)
        assert sibling.id in {p["id"] for p in projects.json()}

    async def test_human_member_unchanged(self, client, auth_headers, test_team, test_project):
        for path in (
            f"/api/issues?team_id={test_team.id}",
            f"/api/issues/search?team_id={test_team.id}&q=x&project_id={test_project.id}",
            f"/api/issues/activities?team_id={test_team.id}&project_id={test_project.id}",
            f"/api/issues/comments?team_id={test_team.id}&project_id={test_project.id}",
            f"/api/teams/{test_team.id}/documents?project_id={test_project.id}",
        ):
            assert (await client.get(path, headers=auth_headers)).status_code == 200, path


class TestMcp:
    """The HTTP /mcp: resolve_team refuses, resolve_member_team confines."""

    @pytest_asyncio.fixture
    async def as_agent(self, proj_agent):
        token = context.current_mcp_principal.set(api_key_principal(proj_agent[0]))
        yield proj_agent[0]
        context.current_mcp_principal.reset(token)

    async def test_team_wide_tools_refused(self, as_agent, test_team):
        for result in (
            await tools.activity_recent(),
            await tools.issue_list(all_projects=True),
            await tools.doc_list(all_projects=True),
            await tools.issue_list(all_projects=True, team=test_team.key),
        ):
            assert result["error"]["error_code"] == "tool_input", result
            assert "scoped to a single project" in result["error"]["message"]

    async def test_project_tools_and_directory_work(self, as_agent, test_team, test_project, test_label):
        assert "error" not in await tools.activity_recent(project=test_project.key)
        assert "error" not in await tools.issue_list()
        labels = await tools.label_list()
        assert test_label.id in {lb["id"] for lb in labels["labels"]}
        assert "error" not in await tools.label_list(team=test_team.key)
        assert "error" not in await tools.inbox_list(team=test_team.key)
        projects = await tools.project_list()
        assert [p["id"] for p in projects["projects"]] == [test_project.id]

    async def test_issue_label_by_name(self, as_agent, test_project, test_label):
        """A project-scoped key labels its own project's issues by label name,
        resolved among its team's labels, add and remove (CHT-1352)."""
        issue = await OxydeIssue.objects.create(
            project_id=test_project.id, identifier=f"{test_project.key}-77", number=77,
            title="Labelled", creator_id=as_agent.id,
        )
        added = await tools.issue_label(issue.identifier, add=[test_label.name.upper()])
        assert "error" not in added, added
        assert test_label.id in {lb["id"] for lb in (await tools.issue_view(issue.identifier))["labels"]}
        removed = await tools.issue_label(issue.identifier, remove=[test_label.name])
        assert "error" not in removed, removed
        assert (await tools.issue_view(issue.identifier))["labels"] == []

    async def test_member_team_refuses_another_team(self, as_agent):
        await OxydeTeam.objects.create(name="Other", key="OTH")
        result = await tools.label_list(team="OTH")
        assert result["error"]["error_code"] == "tool_input"

    async def test_document_lookup_is_confined(self, as_agent, test_team, test_project, sibling, test_user):
        # A title in a sibling project neither resolves nor counts toward
        # "multiple documents match".
        await OxydeDocument.objects.create(team_id=test_team.id, project_id=sibling.id, author_id=test_user.id, title="Plan")
        await OxydeDocument.objects.create(team_id=test_team.id, author_id=test_user.id, title="Plan")
        assert "No document found" in (await tools.doc_view("Plan"))["error"]["message"]
        mine = await OxydeDocument.objects.create(
            team_id=test_team.id, project_id=test_project.id, author_id=as_agent.id, title="Plan",
        )
        assert (await tools.doc_view("Plan"))["id"] == mine.id


class TestReviewFindings:
    """Regression tests for the PR #420 security review (F1-F7)."""

    async def test_f1_cross_references_skip_sibling_issues(self, client, proj_agent, test_project, sibling, test_user):
        agent, headers = proj_agent
        own = await _issue(test_project, 1, test_user.id)
        other_own = await _issue(test_project, 2, test_user.id)
        sib1 = await _issue(sibling, 1, test_user.id)
        sib7 = await _issue(sibling, 7, test_user.id)
        sib8 = await _issue(sibling, 8, test_user.id)
        r = await client.patch(
            f"/api/issues/{own.id}", json={"description": "see SIB-1 SIB-2 PROJ-2"}, headers=headers,
        )
        assert r.status_code == 200, r.text
        r = await client.post(f"/api/issues/{own.id}/comments", json={"content": "ref SIB-7"}, headers=headers)
        assert r.status_code in (200, 201), r.text
        r = await client.patch(
            f"/api/issues/{own.id}/comments/{r.json()['id']}", json={"content": "ref SIB-8"}, headers=headers)
        assert r.status_code == 200, r.text
        rel = await client.get(f"/api/issues/{own.id}/relations", headers=headers)
        assert [x["related_issue_id"] for x in rel.json()] == [other_own.id]
        # No edge was written into the sibling issues either.
        from app.oxyde_models.issue import OxydeIssueRelation
        for sib in (sib1, sib7, sib8):
            assert not await OxydeIssueRelation.objects.filter(related_issue_id=sib.id).all()
            assert not await OxydeIssueRelation.objects.filter(issue_id=sib.id).all()

    async def test_f1_relations_filtered_by_viewer(self, client, auth_headers, proj_agent, test_project, sibling, test_user):
        # A human links the agent's issue to a sibling issue: legitimate,
        # and the human sees it. The agent sees only its own project's side.
        _, headers = proj_agent
        own = await _issue(test_project, 1, test_user.id)
        sib = await _issue(sibling, 1, test_user.id)
        r = await client.patch(f"/api/issues/{own.id}", json={"description": "see SIB-1"}, headers=auth_headers)
        assert r.status_code == 200
        human = await client.get(f"/api/issues/{own.id}/relations", headers=auth_headers)
        assert [x["related_issue_id"] for x in human.json()] == [sib.id]
        agent_view = await client.get(f"/api/issues/{own.id}/relations", headers=headers)
        assert agent_view.status_code == 200 and agent_view.json() == []

    async def test_f2_issue_documents_filtered(self, client, auth_headers, proj_agent, test_team, test_project, sibling, test_user):
        from app.services.document_service import DocumentService

        _, headers = proj_agent
        own = await _issue(test_project, 1, test_user.id)
        gdoc = await OxydeDocument.objects.create(team_id=test_team.id, author_id=test_user.id, title="Global", content="T")
        sdoc = await OxydeDocument.objects.create(
            team_id=test_team.id, project_id=sibling.id, author_id=test_user.id, title="Sib", content="S",
        )
        mine = await OxydeDocument.objects.create(
            team_id=test_team.id, project_id=test_project.id, author_id=test_user.id, title="Mine", content="M",
        )
        for doc in (gdoc, sdoc, mine):
            await DocumentService().link_issue(doc.id, own.id)
        agent_view = await client.get(f"/api/issues/{own.id}/documents", headers=headers)
        assert [d["id"] for d in agent_view.json()] == [mine.id]
        human = await client.get(f"/api/issues/{own.id}/documents", headers=auth_headers)
        assert {d["id"] for d in human.json()} == {gdoc.id, sdoc.id, mine.id}

    async def test_f3_document_issues_filtered(self, client, auth_headers, proj_agent, test_team, test_project, sibling, test_user):
        from app.services.document_service import DocumentService

        _, headers = proj_agent
        own = await _issue(test_project, 1, test_user.id)
        sib = await _issue(sibling, 1, test_user.id, description="SIB BODY")
        doc = await OxydeDocument.objects.create(
            team_id=test_team.id, project_id=test_project.id, author_id=test_user.id, title="Mine",
        )
        await DocumentService().link_issue(doc.id, sib.id)
        await DocumentService().link_issue(doc.id, own.id)
        agent_view = await client.get(f"/api/documents/{doc.id}/issues", headers=headers)
        assert [i["id"] for i in agent_view.json()] == [own.id]
        human = await client.get(f"/api/documents/{doc.id}/issues", headers=auth_headers)
        assert {i["id"] for i in human.json()} == {own.id, sib.id}

    @pytest.mark.parametrize("value", ["", None])
    async def test_f4_agent_cannot_make_its_document_team_level(self, client, proj_agent, test_team, test_project, value):
        agent, headers = proj_agent
        doc = await OxydeDocument.objects.create(
            team_id=test_team.id, project_id=test_project.id, author_id=agent.id, title="Mine",
        )
        r = await client.patch(f"/api/documents/{doc.id}", json={"project_id": value}, headers=headers)
        assert r.status_code == 403, r.text
        assert (await OxydeDocument.objects.get(id=doc.id)).project_id == test_project.id

    @pytest.mark.parametrize("value", ["", None])
    async def test_f4_member_can_make_a_document_team_level(self, client, auth_headers, test_team, test_project, test_user, value):
        doc = await OxydeDocument.objects.create(
            team_id=test_team.id, project_id=test_project.id, author_id=test_user.id, title="Mine",
        )
        r = await client.patch(f"/api/documents/{doc.id}", json={"project_id": value}, headers=auth_headers)
        assert r.status_code == 200, r.text
        assert (await OxydeDocument.objects.get(id=doc.id)).project_id is None

    async def test_f4_unknown_or_foreign_target_project_is_400(self, client, auth_headers, test_team, test_project, test_user):
        doc = await OxydeDocument.objects.create(
            team_id=test_team.id, project_id=test_project.id, author_id=test_user.id, title="Mine",
        )
        other = await OxydeTeam.objects.create(name="Other", key="OTH")
        foreign = await OxydeProject.objects.create(team_id=other.id, name="F", key="FOR")
        for target in ("no-such-project", foreign.id):
            r = await client.patch(f"/api/documents/{doc.id}", json={"project_id": target}, headers=auth_headers)
            assert r.status_code == 400, (target, r.text)

    async def test_f6_project_scoped_agent_not_assignable_elsewhere(self, client, auth_headers, proj_agent, test_project, sibling, test_user):
        agent, _ = proj_agent
        sib = await _issue(sibling, 1, test_user.id)
        r = await client.patch(f"/api/issues/{sib.id}", json={"assignee_id": agent.id}, headers=auth_headers)
        assert r.status_code == 400, r.text
        r = await client.post(
            f"/api/projects/{sibling.id}/issues", json={"title": "x", "assignee_id": agent.id},
            headers={**auth_headers, "X-Chaotic-Interactive": "1"},
        )
        assert r.status_code == 400, r.text
        own = await _issue(test_project, 1, test_user.id)
        r = await client.patch(f"/api/issues/{own.id}", json={"assignee_id": agent.id}, headers=auth_headers)
        assert r.status_code == 200, r.text

    async def test_f6_mention_from_sibling_does_not_reach_agent(self, client, auth_headers, proj_agent, test_project, sibling, test_user):
        agent, headers = proj_agent
        sib = await _issue(sibling, 1, test_user.id)
        r = await client.post(
            f"/api/issues/{sib.id}/comments", json={"content": "@proj-bot PRIVATE DETAIL"}, headers=auth_headers,
        )
        assert r.status_code in (200, 201), r.text
        inbox = await client.get("/api/inbox", headers=headers)
        assert inbox.status_code == 200 and inbox.json() == []
        # The same handle from its own project does reach it, so the
        # check above is not vacuous.
        own = await _issue(test_project, 1, test_user.id)
        await client.post(f"/api/issues/{own.id}/comments", json={"content": "@proj-bot hi"}, headers=auth_headers)
        inbox = await client.get("/api/inbox", headers=headers)
        assert [e["issue_id"] for e in inbox.json()] == [own.id]

    async def test_f7_in_team_refuses_a_missing_team(self, proj_agent, test_user):
        from app.api.deps import is_in_team_directory
        from app.oxyde_models.user import OxydeUser

        agent, _ = proj_agent
        # An agent migration 0036 could not place (its project was gone):
        # no team. It cannot be created that way any more (CHT-1837).
        legacy = await OxydeUser.objects.create(
            email="legacy-orphan@example.com", hashed_password="", name="Orphan", is_agent=True,
            agent_team_id=agent.agent_team_id,
        )
        await OxydeUser.objects.filter(id=legacy.id).update(agent_team_id=None)
        legacy = await OxydeUser.objects.get(id=legacy.id)
        for user in (agent, legacy, test_user):
            assert await is_in_team_directory(user, None) is False
            assert await is_in_team_directory(user, "") is False
