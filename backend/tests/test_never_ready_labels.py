"""A project keeps a label's tickets out of the ready list (CHT-2150).

``never_ready_labels`` names labels: a ticket with one is in no ready list
and nobody can start it until the label is taken off.
"""
from datetime import datetime, timedelta, timezone

import pytest

from app.enums import ActivityType, ApprovalMode, IssueStatus, ReadyStatuses, RitualTrigger
from app.mcp_server import context, tools
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity, OxydeIssueLabel, OxydeTicketLimbo
from app.oxyde_models.label import OxydeLabel
from app.oxyde_models.project import OxydeProject
from app.schemas.issue import IssueUpdate, LabelUpdate
from app.schemas.ritual import RitualCreate
from app.services import label_service
from app.services import claim_leases
from app.services import ready_rules
from app.services.issue_errors import LabelNotReadyError
from app.services.issue_service import IssueService
from app.services.ritual_service import RitualService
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
    async def _ready(path=None, headers=auth_headers, **params):
        r = await client.get(
            f"/api/{path or f'projects/{test_project.id}'}/issues/ready", headers=headers, params=params)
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
        await label_service.delete_label(await OxydeLabel.objects.get(id=label.id))
        assert await ready() == {"held"}
        assert (await client.get(f"/api/projects/{held.project_id}", headers=auth_headers)).json()[
            "never_ready_labels"] == []


    async def test_a_new_project_can_have_it(self, client, auth_headers, test_project, label):
        path, body = f"/api/teams/{test_project.team_id}/projects", {"name": "Other", "key": "OTH"}
        r = await client.post(path, headers=auth_headers, json={**body, "never_ready_labels": ["typo"]})
        assert r.status_code == 400 and "no label named 'typo'" in r.json()["detail"]
        r = await client.post(path, headers=auth_headers, json={**body, "never_ready_labels": ["from-visitors"]})
        assert r.status_code == 201 and r.json()["never_ready_labels"] == ["From-Visitors"]

    @pytest.mark.parametrize("last", ["rename", "delete"])
    async def test_overlapping_label_edits_do_not_lose_it(self, configure, label, test_project, last):
        """Each request read the label before the other wrote."""
        await configure(["From-Visitors"])
        stale = await OxydeLabel.objects.get(id=label.id)
        await label_service.update_label(await OxydeLabel.objects.get(id=label.id), LabelUpdate(name="B"))
        if last == "rename":
            await label_service.update_label(stale, LabelUpdate(name="C"))
            assert await _stored(test_project) == '["C"]'
        else:
            await label_service.delete_label(stale)
            assert await _stored(test_project) is None

    async def test_a_rename_tells_open_pages(self, client, auth_headers, configure, label, monkeypatch):
        from app.api import labels
        sent = []

        async def _sent(team_id, event, data, *, project_id):
            sent.append((event, data["never_ready_labels"], project_id))
        monkeypatch.setattr(labels, "broadcast_project_event", _sent)
        project = await configure(["From-Visitors"])
        for body in ({"name": "B"}, {"color": "#000000"}):
            assert (await client.patch(f"/api/labels/{label.id}", headers=auth_headers, json=body)).status_code == 200
        assert sent == [("updated", ["B"], project["id"])]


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


    async def test_the_labels_are_read_once_not_per_ticket(self, configure, held, test_project, monkeypatch):
        """`issue_labels` has no index by issue: a correlated read of it
        took seconds on a big project, the setting used or not."""
        real, plans = ready_rules.execute_raw, []

        async def _spy(sql, params=None):
            if "never_ready_labels" in sql:
                plans.append([r["detail"] for r in await real(f"EXPLAIN QUERY PLAN {sql}", params)])
            return await real(sql, params)
        monkeypatch.setattr(ready_rules, "execute_raw", _spy)
        await configure(["From-Visitors"])
        for assignee in (None, "any", held.creator_id):
            await ready_rules.list_ready_issues(
                project_id=test_project.id, assignee_id=assignee, viewer_id=held.creator_id)
        assert len(plans) == 3
        for plan in plans:
            assert any("LIST SUBQUERY" in step and "CORRELATED" not in step for step in plan), plan
            i = next(i for i, step in enumerate(plan) if "LIST SUBQUERY" in step)
            assert not any(" il" in step for step in plan[:i]), plan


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

    async def _lapse(self, client, headers, held, test_project):
        """The caller claims it, and the claim runs out."""
        r = await client.patch(f"/api/issues/{held.id}", headers=headers, json={
            "status": "in_progress", "assignee_id": held.creator_id})
        assert r.status_code == 200, r.text
        await OxydeIssue.objects.filter(id=held.id).update(
            lease_expires_at=datetime.now(timezone.utc) - timedelta(minutes=1))
        await claim_leases.release_expired_leases(project_id=test_project.id)

    async def test_its_holder_can_take_it_up_again_after_a_lapse(
        self, client, auth_headers, agent_headers, test_project, configure, held, ready,
    ):
        """And nobody else can, not by taking it over either. Each is
        offered it exactly when their start is let through (CHT-2547)."""
        await self._lapse(client, auth_headers, held, test_project)
        await configure(["From-Visitors"])
        assert await ready(mine=True) == {"held"}
        for shown in ("include_assigned", "lapsed"):
            assert await ready(**{shown: True}) == {"held"}
            assert await ready(f"teams/{test_project.team_id}", **{shown: True}) == {"held"}
            assert await ready(headers=agent_headers, **{shown: True}) == set()
        assert await ready() == set()
        for change in ({}, {"assignee_id": "someone-else"}):
            issue = await OxydeIssue.objects.get(id=held.id)
            with pytest.raises(LabelNotReadyError):
                await IssueService().update(
                    issue, IssueUpdate(status=IssueStatus.IN_PROGRESS, **change), user_id="someone-else")
        r = await client.patch(f"/api/issues/{held.id}", headers=auth_headers, json={"status": "in_progress"})
        assert r.status_code == 200, r.text

    async def test_having_been_started_once_is_not_enough(
        self, client, auth_headers, test_project, configure, held, ready,
    ):
        """Put back, or assigned to someone, it waits like any other."""
        path = f"/api/issues/{held.id}"
        await self._lapse(client, auth_headers, held, test_project)
        await configure(["From-Visitors"])
        for assignee in (None, held.creator_id):
            r = await client.patch(path, headers=auth_headers, json={"assignee_id": assignee})
            assert r.status_code == 200, r.text
        assert await ready(mine=True) == set()
        assert (await client.patch(path, headers=auth_headers, json={"status": "in_progress"})).status_code == 400

    async def test_it_can_come_back_from_review(self, client, auth_headers, configure, held):
        path = f"/api/issues/{held.id}"
        await client.patch(path, headers=auth_headers, json={"status": "in_progress"})
        await configure(["From-Visitors"])
        for status in ("in_review", "in_progress"):
            r = await client.patch(path, headers=auth_headers, json={"status": status})
            assert r.status_code == 200, r.text

    @pytest.mark.parametrize("before", [[], ["in_progress", "backlog"]])
    async def test_review_is_no_way_round(self, client, auth_headers, configure, held, before):
        path = f"/api/issues/{held.id}"
        for status in before:
            assert (await client.patch(path, headers=auth_headers, json={"status": status})).status_code == 200
        await configure(["From-Visitors"])
        assert (await client.patch(path, headers=auth_headers, json={"status": "in_review"})).status_code == 200
        r = await client.patch(path, headers=auth_headers, json={"status": "in_progress"})
        assert r.status_code == 400, r.text

    @pytest.mark.parametrize("first", ["done", "in_progress"])
    async def test_a_cleared_claim_ritual_does_not_start_it(
        self, client, agent_headers, configure, held, test_project, first,
    ):
        """A close opens the claim rituals of a ticket never claimed; and a
        claim can be waiting when the label's setting arrives."""
        ritual = await RitualService().create(
            RitualCreate(name="plan", prompt="Plan?", trigger=RitualTrigger.TICKET_CLAIM,
                         approval_mode=ApprovalMode.AUTO), test_project.id)
        if first == "done":
            await configure(["From-Visitors"])
        path = f"/api/issues/{held.id}"
        r = await client.patch(path, headers=agent_headers, json={"status": first})
        assert r.status_code == 409, r.text
        if first != "done":
            await configure(["From-Visitors"])
        r = await client.post(
            f"/api/rituals/{ritual.id}/attest-issue/{held.id}", headers=agent_headers, json={"note": "Planned"})
        assert r.status_code < 300, r.text
        after = await OxydeIssue.objects.get(id=held.id)
        assert (after.status, after.assignee_id) == (IssueStatus.BACKLOG, None)
        assert not await OxydeTicketLimbo.objects.filter(issue_id=held.id, cleared_at=None).exists()
        [ended] = [a for a in await OxydeIssueActivity.objects.filter(issue_id=held.id).all()
                   if a.activity_type == ActivityType.INTENT_CANCELED]
        assert ended.field_name == "a label keeps it from being started"
        # The ritual stays passed, so closing it needs nothing more.
        assert (await client.patch(path, headers=agent_headers, json={"status": "done"})).status_code == 200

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
            await OxydeIssue.objects.filter(id=free.id).update(status=IssueStatus.DONE)
            assert "labelled 'From-Visitors' are left out" in (await tools.issue_ready())["message"]
            await OxydeProject.objects.filter(id=test_project.id).update(ready_statuses=ReadyStatuses.TODO)
            await OxydeIssue.objects.filter(id=held.id).update(status=IssueStatus.TODO)
            assert "all assigned, blocked or kept out by a label" in (await tools.issue_ready())["message"]
            row = (await tools.project_list())["projects"][0]
            assert row["never_ready_labels"] == ["From-Visitors"]
        finally:
            context.current_mcp_principal.reset(token)
