"""A project chooses what counts as ready (CHT-2357).

With ``ready_statuses: todo`` the backlog is out of every ready list, a
backlog ticket can't be started until it is moved to todo (CHT-2452), and
an empty ``issue_ready`` says so with the backlog's size. The default is
what it always was: backlog and todo.
"""
from datetime import datetime, timedelta, timezone

import pytest

from app.enums import (
    ActivityType, ApprovalMode, IssueRelationType, IssueStatus, IssueType, ReadyStatuses, RitualTrigger,
    SprintStatus,
)
from app.mcp_server import context, tools
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity, OxydeIssueRelation, OxydeTicketLimbo
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.sprint import OxydeSprint
from app.schemas.ritual import RitualCreate
from app.services.issue_service import IssueService
from app.services.ritual_service import RitualService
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


async def _move(client, headers, issue, **fields):
    return await client.patch(f"/api/issues/{issue.id}", headers=headers, json=fields)


@pytest.mark.asyncio
class TestChosenBeforeStarted:
    """Where only todo is ready, only what was chosen starts (CHT-2452)."""

    @pytest.fixture
    async def backlog(self, test_project, filed):
        await _todo_only(test_project)
        return filed["backlog"]

    @pytest.mark.parametrize("who", ["person", "script", "agent"])
    async def test_refused_for_everyone_until_it_is_moved_to_todo(
        self, client, interactive_headers, auth_headers, agent_headers, test_project, backlog, who,
    ):
        headers = {"person": interactive_headers, "script": auth_headers, "agent": agent_headers}[who]
        r = await _move(client, headers, backlog, status="in_progress")
        assert r.status_code == 400, r.text
        assert r.json()["detail"] == (
            f"{backlog.identifier} hasn't been chosen yet: {test_project.key} starts only tickets in todo. "
            "To choose it, move it to todo first."
        )
        after = await OxydeIssue.objects.get(id=backlog.id)
        assert (after.status, after.assignee_id, after.claimed_at) == (IssueStatus.BACKLOG, None, None)
        for status in ("todo", "in_progress"):
            assert (await _move(client, headers, backlog, status=status)).status_code == 200

        rows = await OxydeIssueActivity.objects.filter(issue_id=backlog.id, field_name="status").all()
        assert {(a.old_value, a.new_value) for a in rows if a.user_id} == {
            ("backlog", "todo"), ("todo", "in_progress")}

    async def test_a_project_where_the_backlog_is_ready_starts_it(self, client, auth_headers, filed):
        assert (await _move(client, auth_headers, filed["backlog"], status="in_progress")).status_code == 200

    async def test_not_filed_in_progress_either(self, client, auth_headers, test_project, backlog):
        path = f"/api/projects/{test_project.id}/issues"
        r = await client.post(path, headers=auth_headers, json={"title": "new", "status": "in_progress"})
        assert r.status_code == 400 and "file it in todo first" in r.json()["detail"]
        r = await client.post(path, headers=auth_headers, json={"title": "new", "status": "todo"})
        assert r.status_code == 201
        r = await client.patch(f"/api/issues/{r.json()['id']}", headers=auth_headers, json={"status": "in_progress"})
        assert r.status_code == 200, r.text

    async def test_it_can_still_be_closed(self, client, interactive_headers, backlog):
        assert (await _move(client, interactive_headers, backlog, status="done")).status_code == 200

    async def test_it_can_be_closed_past_a_claim_ritual(
        self, client, agent_headers, test_project, backlog,
    ):
        """Answering the ritual doesn't start it; the close asked for again goes through."""
        ritual = await RitualService().create(
            RitualCreate(name="plan", prompt="Plan?", trigger=RitualTrigger.TICKET_CLAIM,
                         approval_mode=ApprovalMode.AUTO), test_project.id)
        assert (await _move(client, agent_headers, backlog, status="done")).status_code == 409
        r = await client.post(
            f"/api/rituals/{ritual.id}/attest-issue/{backlog.id}", headers=agent_headers, json={"note": "Planned"})
        assert r.status_code < 300, r.text
        assert (await OxydeIssue.objects.get(id=backlog.id)).status == IssueStatus.BACKLOG
        assert (await _move(client, agent_headers, backlog, status="done")).status_code == 200

    async def test_a_spent_budget_is_said_first(self, client, auth_headers, test_project, backlog):
        await OxydeSprint.objects.create(
            project_id=test_project.id, name="Sprint 1", status=SprintStatus.ACTIVE, budget=1, points_spent=5)
        r = await _move(client, auth_headers, backlog, status="in_progress")
        assert r.status_code == 409 and "arrears" in r.text.lower(), r.text

    async def test_work_under_way_goes_on(self, client, auth_headers, test_project, filed):
        """Also through review, whoever brings it back, and after a lapse."""
        issue = filed["backlog"]
        assert (await _move(client, auth_headers, issue, status="in_progress",
                            assignee_id=issue.creator_id)).status_code == 200
        await _todo_only(test_project)
        for status in ("in_progress", "in_review", "in_progress"):
            assert (await _move(client, auth_headers, issue, status=status)).status_code == 200, status
        await OxydeIssue.objects.filter(id=issue.id).update(
            lease_expires_at=datetime.now(timezone.utc) - timedelta(minutes=1))
        await IssueService().release_expired_leases(project_id=test_project.id)
        assert (await OxydeIssue.objects.get(id=issue.id)).status == IssueStatus.TODO
        assert (await _move(client, auth_headers, issue, status="in_progress")).status_code == 200

    @pytest.mark.parametrize("path,starts", [
        (["in_review"], False),
        (["todo", "backlog"], False),
        (["todo", "in_progress", "backlog", "in_review"], False),
        (["canceled"], False),
        (["done"], False),
        (["canceled", "in_review"], False),
        (["todo", "backlog", "canceled"], False),
        (["todo", "in_review"], True),
        (["todo", "canceled"], True),
        (["todo", "in_progress", "in_review", "done"], True),
    ])
    async def test_no_other_status_is_a_way_round(self, client, auth_headers, backlog, path, starts):
        for status in path:
            assert (await _move(client, auth_headers, backlog, status=status)).status_code == 200
        r = await _move(client, auth_headers, backlog, status="in_progress")
        assert r.status_code == (200 if starts else 400), r.text

    async def test_nor_is_filing_it_in_review(self, client, auth_headers, test_project, backlog):
        r = await client.post(f"/api/projects/{test_project.id}/issues", headers=auth_headers,
                              json={"title": "new", "status": "in_review"})
        assert r.status_code == 201, r.text
        r = await client.patch(f"/api/issues/{r.json()['id']}", headers=auth_headers, json={"status": "in_progress"})
        assert r.status_code == 400, r.text

    async def test_a_cleared_claim_ritual_does_not_start_it(
        self, client, agent_headers, test_project, filed,
    ):
        """The claim was waiting when the setting arrived."""
        ritual = await RitualService().create(
            RitualCreate(name="plan", prompt="Plan?", trigger=RitualTrigger.TICKET_CLAIM,
                         approval_mode=ApprovalMode.AUTO), test_project.id)
        issue = filed["backlog"]
        assert (await _move(client, agent_headers, issue, status="in_progress")).status_code == 409
        await _todo_only(test_project)
        r = await client.post(
            f"/api/rituals/{ritual.id}/attest-issue/{issue.id}", headers=agent_headers, json={"note": "Planned"})
        assert r.status_code < 300, r.text
        assert (await OxydeIssue.objects.get(id=issue.id)).status == IssueStatus.BACKLOG
        [ended] = [a for a in await OxydeIssueActivity.objects.filter(issue_id=issue.id).all()
                   if a.activity_type == ActivityType.INTENT_CANCELED]
        assert ended.field_name == "nobody has chosen it from the backlog"

    async def test_a_refused_start_asks_nobody_for_anything(
        self, client, agent_headers, test_project, backlog,
    ):
        """Refused before the claim ritual: no request opens, nothing is recorded."""
        await RitualService().create(
            RitualCreate(name="plan", prompt="Plan?", trigger=RitualTrigger.TICKET_CLAIM,
                         approval_mode=ApprovalMode.REVIEW), test_project.id)
        before = await OxydeIssueActivity.objects.filter(issue_id=backlog.id).count()
        assert (await _move(client, agent_headers, backlog, status="in_progress")).status_code == 400
        assert await OxydeIssueActivity.objects.filter(issue_id=backlog.id).count() == before
        assert not await OxydeTicketLimbo.objects.filter(issue_id=backlog.id).exists()

    async def test_an_epic_still_follows_its_children(self, client, auth_headers, test_project, test_user, backlog):
        epic = await _make_issue(test_project, test_user, status=IssueStatus.BACKLOG, issue_type=IssueType.EPIC)
        for change in ({"parent_id": epic.id}, {"status": "todo"}, {"status": "in_progress"}):
            assert (await _move(client, auth_headers, backlog, **change)).status_code == 200
        assert (await OxydeIssue.objects.get(id=epic.id)).status == IssueStatus.IN_PROGRESS

    async def test_the_tool_says_the_same(self, test_user, backlog):
        token = context.current_mcp_principal.set(api_key_principal(test_user))
        try:
            refused = await tools.issue_start(backlog.identifier)
            assert "hasn't been chosen yet" in refused["error"]["message"]
            await tools.issue_update(backlog.identifier, status="todo")
            assert (await tools.issue_start(backlog.identifier))["status"] == "in_progress"
        finally:
            context.current_mcp_principal.reset(token)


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
