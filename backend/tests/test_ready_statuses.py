"""A project chooses what counts as ready (CHT-2357).

With ``ready_statuses: todo`` the backlog is out of every ready list, and
an empty ``issue_ready`` says so with the backlog's size. The default is
what it always was: backlog and todo.
"""
import pytest

from app.enums import IssueRelationType, IssueStatus, IssueType, ReadyStatuses
from app.mcp_server import context, tools
from app.oxyde_models.issue import OxydeIssueRelation
from app.oxyde_models.project import OxydeProject
from .mcp_principal import api_key_principal
from .test_ready_and_leases import _make_issue


async def _set(client, headers, project_id, **fields):
    return await client.patch(f"/api/projects/{project_id}", headers=headers, json=fields)


async def _ready(client, headers, path, **params):
    r = await client.get(f"/api/{path}/issues/ready", headers=headers, params=params)
    assert r.status_code == 200, r.text
    return {i["title"] for i in r.json()}


@pytest.fixture
async def filed(test_project, test_user):
    return {
        "backlog": await _make_issue(test_project, test_user, title="filed", status=IssueStatus.BACKLOG),
        "todo": await _make_issue(test_project, test_user, title="chosen", status=IssueStatus.TODO),
    }


async def _todo_only(project):
    await OxydeProject.objects.filter(id=project.id).update(ready_statuses=ReadyStatuses.TODO)


@pytest.mark.asyncio
class TestSetting:
    async def test_a_project_that_sets_nothing_lists_both(self, client, auth_headers, test_project, filed):
        r = await client.get(f"/api/projects/{test_project.id}", headers=auth_headers)
        assert r.json()["ready_statuses"] == "backlog_and_todo"
        assert await _ready(client, auth_headers, f"projects/{test_project.id}") == {"filed", "chosen"}
        assert await _ready(client, auth_headers, f"teams/{test_project.team_id}") == {"filed", "chosen"}

    async def test_todo_only_leaves_the_backlog_out_until_chosen(
        self, client, auth_headers, test_project, filed,
    ):
        r = await _set(client, auth_headers, test_project.id, ready_statuses="todo")
        assert r.status_code == 200 and r.json()["ready_statuses"] == "todo"
        for path in (f"projects/{test_project.id}", f"teams/{test_project.team_id}"):
            assert await _ready(client, auth_headers, path) == {"chosen"}
            assert await _ready(client, auth_headers, path, include_assigned=True) == {"chosen"}

        r = await client.patch(
            f"/api/issues/{filed['backlog'].id}", headers=auth_headers, json={"status": "todo"},
        )
        assert r.status_code == 200
        assert await _ready(client, auth_headers, f"projects/{test_project.id}") == {"filed", "chosen"}

        assert (await _set(client, auth_headers, test_project.id, ready_statuses="backlog_and_todo")).status_code == 200

    async def test_mine_follows_the_setting(self, client, auth_headers, test_project, test_user):
        await _make_issue(test_project, test_user, title="mine filed",
                          status=IssueStatus.BACKLOG, assignee_id=test_user.id)
        await _make_issue(test_project, test_user, title="mine chosen",
                          status=IssueStatus.TODO, assignee_id=test_user.id)
        path = f"projects/{test_project.id}"
        assert await _ready(client, auth_headers, path, mine=True) == {"mine filed", "mine chosen"}
        await _todo_only(test_project)
        assert await _ready(client, auth_headers, path, mine=True) == {"mine chosen"}

    async def test_team_wide_applies_each_projects_own(
        self, client, auth_headers, test_project, test_user, filed,
    ):
        r = await client.post(
            f"/api/teams/{test_project.team_id}/projects", headers=auth_headers,
            json={"name": "Other", "key": "OTH", "ready_statuses": "todo"},
        )
        assert r.status_code == 201, r.text
        assert r.json()["ready_statuses"] == "todo"
        other = await OxydeProject.objects.get(id=r.json()["id"])
        await _make_issue(other, test_user, title="other filed", status=IssueStatus.BACKLOG)
        await _make_issue(other, test_user, title="other chosen", status=IssueStatus.TODO)
        assert await _ready(client, auth_headers, f"teams/{test_project.team_id}") == {
            "filed", "chosen", "other chosen",
        }

    async def test_a_null_leaves_it_alone_and_an_unknown_value_is_refused(
        self, client, auth_headers, test_project,
    ):
        await _todo_only(test_project)
        r = await _set(client, auth_headers, test_project.id, ready_statuses=None, name="Renamed")
        assert r.status_code == 200 and r.json()["ready_statuses"] == "todo"
        r = await _set(client, auth_headers, test_project.id, ready_statuses="in_progress")
        assert r.status_code == 422

    async def test_a_template_carries_it(self, client, auth_headers, test_project, db):
        from app.services.template_service import TemplateService

        await _todo_only(test_project)
        project = await OxydeProject.objects.get(id=test_project.id)
        template_in = await TemplateService().snapshot_project("Base", project)
        assert template_in.body.sections["settings"]["ready_statuses"] == "todo"

    async def test_applying_a_template_sets_it(self, client, auth_headers, test_project):
        r = await client.post(
            f"/api/teams/{test_project.team_id}/templates", headers=auth_headers,
            json={"name": "Chosen", "body": {"sections": {"settings": {"ready_statuses": "todo"}}}},
        )
        assert r.status_code == 201, r.text
        r = await client.post(
            f"/api/templates/{r.json()['id']}/apply", headers=auth_headers, json={"project_id": test_project.id},
        )
        assert r.status_code == 200, r.text
        assert (await OxydeProject.objects.get(id=test_project.id)).ready_statuses == ReadyStatuses.TODO


@pytest.mark.asyncio
class TestStillStartable:
    async def test_a_named_backlog_ticket_starts(self, client, auth_headers, test_project, filed):
        await _todo_only(test_project)
        r = await client.patch(
            f"/api/issues/{filed['backlog'].id}", headers=auth_headers, json={"status": "in_progress"},
        )
        assert r.status_code == 200 and r.json()["status"] == "in_progress"


class TestToolSaysNothingIsChosen:
    @pytest.fixture(autouse=True)
    def _as(self, test_user):
        token = context.current_mcp_principal.set(api_key_principal(test_user))
        yield
        context.current_mcp_principal.reset(token)

    async def test_the_default_answer_is_unchanged(self, test_project):
        result = await tools.issue_ready()
        assert result["issues"] == []
        assert "message" not in result and "backlog_count" not in result

    async def test_nothing_chosen_gives_the_backlogs_size_and_not_the_backlog(self, test_project, test_user):
        await _todo_only(test_project)
        for _ in range(3):
            await _make_issue(test_project, test_user, status=IssueStatus.BACKLOG)
        await _make_issue(test_project, test_user, status=IssueStatus.BACKLOG, issue_type=IssueType.EPIC)
        for scope in ({}, {"all_projects": True}):
            result = await tools.issue_ready(**scope)
            assert result["issues"] == []
            assert result["backlog_count"] == 3
            assert result["message"].endswith("Nothing is chosen. 3 in the backlog.")
        assert result["message"].startswith("In the projects where only todo counts as ready: ")

    async def test_counts_by_id_when_another_projects_name_is_the_key(self, test_project, test_user):
        await _todo_only(test_project)
        await OxydeProject.objects.create(team_id=test_project.team_id, name=test_project.key, key="AAA")
        await _make_issue(test_project, test_user, status=IssueStatus.BACKLOG)
        assert (await tools.issue_ready(all_projects=True))["backlog_count"] == 1

    async def test_chosen_but_blocked_says_that(self, test_project, test_user):
        await _todo_only(test_project)
        blocker = await _make_issue(test_project, test_user, status=IssueStatus.IN_PROGRESS)
        blocked = await _make_issue(test_project, test_user, status=IssueStatus.TODO)
        await OxydeIssueRelation.objects.create(
            issue_id=blocker.id, related_issue_id=blocked.id, relation_type=IssueRelationType.BLOCKS,
        )
        result = await tools.issue_ready()
        assert result["message"] == (
            "Nothing chosen is free to start: 1 in todo, all assigned or blocked. 0 in the backlog."
        )

    async def test_mine_counts_only_mine(self, test_project, test_user):
        await _todo_only(test_project)
        await _make_issue(test_project, test_user, status=IssueStatus.BACKLOG)
        result = await tools.issue_ready(mine=True)
        assert result["message"] == "Nothing of yours is chosen. 0 of yours in the backlog."

    async def test_an_agent_reads_the_setting_from_the_project_list(self, test_project):
        await _todo_only(test_project)
        rows = (await tools.project_list())["projects"]
        assert [r["ready_statuses"] for r in rows if r["id"] == test_project.id] == ["todo"]
