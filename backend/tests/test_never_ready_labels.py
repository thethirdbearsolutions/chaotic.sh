"""A project keeps a label's tickets out of the ready list (CHT-2150).

``never_ready_labels`` names labels: a ticket with one is in no ready list
and nobody can start it until the label is taken off.
"""
import pytest

from app.enums import IssueStatus, ReadyStatuses
from app.mcp_server import context, tools
from app.oxyde_models.issue import OxydeIssue, OxydeIssueLabel
from app.oxyde_models.label import OxydeLabel
from app.oxyde_models.project import OxydeProject
from app.services.issue_service import IssueService
from .mcp_principal import api_key_principal
from .test_ready_and_leases import _make_issue

pytestmark = pytest.mark.asyncio


@pytest.fixture
async def label(test_project):
    return await OxydeLabel.objects.create(team_id=test_project.team_id, name="From-Visitors")


@pytest.fixture
async def held(test_project, test_user, label):
    issue = await _make_issue(test_project, test_user, title="held", status=IssueStatus.BACKLOG)
    await OxydeIssueLabel.objects.create(issue_id=issue.id, label_id=label.id)
    return issue


@pytest.fixture
async def free(test_project, test_user):
    return await _make_issue(test_project, test_user, title="free", status=IssueStatus.TODO)


@pytest.fixture
def configure(client, auth_headers, test_project):
    async def _configure(names, status=200):
        r = await client.patch(
            f"/api/projects/{test_project.id}", headers=auth_headers, json={"never_ready_labels": names})
        assert r.status_code == status, r.text
        return r.json()
    return _configure


@pytest.fixture
def ready(client, auth_headers, test_project):
    async def _ready(path=None, **params):
        r = await client.get(
            f"/api/{path or f'projects/{test_project.id}'}/issues/ready", headers=auth_headers, params=params)
        assert r.status_code == 200, r.text
        return {i["title"] for i in r.json()}
    return _ready


async def _stored(project):
    return (await OxydeProject.objects.get(id=project.id)).never_ready_labels


class TestSetting:
    async def test_none_by_default(self, client, auth_headers, test_project, held, free, ready):
        r = await client.get(f"/api/projects/{test_project.id}", headers=auth_headers)
        assert r.json()["never_ready_labels"] == []
        assert await ready() == {"held", "free"}

    async def test_a_name_is_kept_as_the_label_spells_it(self, configure, label):
        assert (await configure(["from-visitors", "From-Visitors"]))["never_ready_labels"] == ["From-Visitors"]

    @pytest.mark.parametrize("nothing", [[], None])
    async def test_it_can_be_cleared(self, configure, label, test_project, nothing):
        await configure(["From-Visitors"])
        assert (await configure(nothing))["never_ready_labels"] == []
        assert await _stored(test_project) is None

    async def test_an_unknown_label_is_refused_and_nothing_saved(
        self, client, auth_headers, test_project, configure, label,
    ):
        r = await client.patch(
            f"/api/projects/{test_project.id}", headers=auth_headers,
            json={"never_ready_labels": ["From-Visitors", "typo"], "description": "new"})
        assert r.status_code == 400 and "no label named 'typo'" in r.json()["detail"]
        assert await _stored(test_project) is None

    async def test_other_settings_leave_it_alone(self, client, auth_headers, test_project, configure, label):
        await configure(["From-Visitors"])
        r = await client.patch(
            f"/api/projects/{test_project.id}", headers=auth_headers, json={"description": "new"})
        assert r.json()["never_ready_labels"] == ["From-Visitors"]

    async def test_it_follows_a_rename_and_a_deletion(self, client, auth_headers, configure, label, held, ready):
        await configure(["From-Visitors"])
        r = await client.patch(f"/api/labels/{label.id}", headers=auth_headers, json={"name": "suggestions"})
        assert r.status_code == 200
        assert (await configure(["suggestions"]))["never_ready_labels"] == ["suggestions"]
        assert await ready() == set()
        await IssueService().delete_label(await OxydeLabel.objects.get(id=label.id))
        assert await ready() == {"held"}
        assert (await client.get(f"/api/projects/{held.project_id}", headers=auth_headers)).json()[
            "never_ready_labels"] == []


class TestReady:
    async def test_out_of_every_list_until_the_label_goes(
        self, client, auth_headers, test_project, label, held, free, configure, ready,
    ):
        await configure(["From-Visitors"])
        for path in (None, f"teams/{test_project.team_id}"):
            assert await ready(path) == {"free"}
            assert await ready(path, include_assigned=True) == {"free"}
        await OxydeIssue.objects.filter(id=held.id).update(assignee_id=held.creator_id)
        assert await ready(mine=True) == set()
        await OxydeIssue.objects.filter(id=held.id).update(assignee_id=None)
        r = await client.patch(f"/api/issues/{held.id}", headers=auth_headers, json={"label_ids": []})
        assert r.status_code == 200
        assert await ready() == {"held", "free"}

    async def test_another_projects_setting_says_nothing_here(self, client, auth_headers, test_project, held, ready):
        r = await client.post(
            f"/api/teams/{test_project.team_id}/projects", headers=auth_headers, json={"name": "Other", "key": "OTH"})
        r = await client.patch(
            f"/api/projects/{r.json()['id']}", headers=auth_headers, json={"never_ready_labels": ["From-Visitors"]})
        assert r.status_code == 200
        assert await ready(f"teams/{test_project.team_id}") == {"held"}


class TestStart:
    @pytest.mark.parametrize("who", ["person", "script", "agent"])
    async def test_refused_for_everyone(
        self, client, interactive_headers, auth_headers, agent_headers, configure, held, who,
    ):
        await configure(["From-Visitors"])
        headers = {"person": interactive_headers, "script": auth_headers, "agent": agent_headers}[who]
        r = await client.patch(f"/api/issues/{held.id}", headers=headers, json={"status": "in_progress"})
        assert r.status_code == 400, r.text
        said = r.json()["detail"]
        assert held.identifier in said and "'From-Visitors'" in said and "removes the label" in said
        assert (await OxydeIssue.objects.get(id=held.id)).status == IssueStatus.BACKLOG

    async def test_taking_the_label_off_in_the_same_request_is_enough(
        self, client, auth_headers, configure, held, label,
    ):
        await configure(["From-Visitors"])
        r = await client.patch(
            f"/api/issues/{held.id}", headers=auth_headers, json={"status": "in_progress", "label_ids": []})
        assert r.status_code == 200, r.text

    async def test_it_can_still_be_closed(self, client, interactive_headers, configure, held):
        await configure(["From-Visitors"])
        r = await client.patch(f"/api/issues/{held.id}", headers=interactive_headers, json={"status": "canceled"})
        assert r.status_code == 200, r.text

    async def test_work_under_way_goes_on(self, client, auth_headers, configure, held):
        body = {"status": "in_progress", "assignee_id": held.creator_id}
        assert (await client.patch(f"/api/issues/{held.id}", headers=auth_headers, json=body)).status_code == 200
        await configure(["From-Visitors"])
        assert (await client.patch(f"/api/issues/{held.id}", headers=auth_headers, json=body)).status_code == 200

    async def test_not_created_in_progress_either(self, client, auth_headers, test_project, configure, label):
        await configure(["From-Visitors"])
        body = {"title": "new", "label_ids": [label.id]}
        path = f"/api/projects/{test_project.id}/issues"
        r = await client.post(path, headers=auth_headers, json={**body, "status": "in_progress"})
        assert r.status_code == 400 and "This ticket has the label" in r.json()["detail"]
        assert (await client.post(path, headers=auth_headers, json=body)).status_code == 201


class TestMcp:
    async def test_issue_ready_and_issue_start(self, test_project, test_user, configure, held, free):
        await configure(["From-Visitors"])
        token = context.current_mcp_principal.set(api_key_principal(test_user))
        try:
            listed = await tools.issue_ready(project=test_project.key)
            assert [i["title"] for i in listed["issues"]] == ["free"]
            refused = await tools.issue_start(held.identifier)
            assert "removes the label" in refused["error"]["message"]
            await OxydeProject.objects.filter(id=test_project.id).update(ready_statuses=ReadyStatuses.TODO)
            await OxydeIssue.objects.filter(id=free.id).update(status=IssueStatus.DONE)
            await OxydeIssue.objects.filter(id=held.id).update(status=IssueStatus.TODO)
            assert "all assigned, blocked or kept out by a label" in (await tools.issue_ready())["message"]
            row = (await tools.project_list())["projects"][0]
            assert row["never_ready_labels"] == ["From-Visitors"]
        finally:
            context.current_mcp_principal.reset(token)
