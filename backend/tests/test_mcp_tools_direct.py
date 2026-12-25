"""Direct (non-HTTP) tool-function tests for app.mcp_server.tools (CHT-1266).

test_mcp_endpoint.py drives these through the real MCP protocol over HTTP
for end-to-end confidence; this file calls the bound tool coroutines
(shared bodies + InProcessBackend + the shared error boundary) directly with the auth contextvar set by hand, to reach
branches an HTTP round-trip per case would make tedious: parameter
combinations (epic filters, sprint filters, assignee resolution,
explicit `project`/`team` overrides, `unassigned`), the error-translation
paths, and doc_view's fuzzy id/title matching.
"""
import pathlib
import re

import pytest

from app.services import issue_relations, label_service, waiting_move
from app.mcp_server import tools
from .mcp_principal import api_key_principal, bind, unbind


@pytest.fixture(autouse=True)
def _as(test_user):
    """Run every test in this file as test_user (mirrors auth.py setting
    the contextvar per-request, just without going through HTTP).
    """
    token = bind(api_key_principal(test_user))
    yield
    unbind(token)


class TestIssueListBranches:
    async def test_epic_filter(self, test_project):
        epic = await tools.issue_create(title="Epic", issue_type="epic")
        assert "error" not in epic
        child = await tools.issue_create(title="Child", parent=epic["identifier"])
        assert "error" not in child

        result = await tools.issue_list(epic=epic["identifier"])
        assert "error" not in result
        assert any(i["identifier"] == child["identifier"] for i in result["issues"])

    async def test_assignee_me_filter(self, test_project, test_user):
        await tools.issue_create(title="Mine")
        await tools.issue_update((await tools.issue_list())["issues"][0]["identifier"], assignee="me")
        result = await tools.issue_list(assignee="me")
        assert "error" not in result
        # Compact rows carry the resolved name, not the UUID (CHT-1371).
        assert all(i["assignee_name"] == test_user.name for i in result["issues"])
        full = await tools.issue_list(assignee="me", detail=True)
        assert all(i["assignee_id"] == test_user.id for i in full["issues"])

    async def test_sprint_and_all_projects_conflict(self, test_project):
        result = await tools.issue_list(all_projects=True, sprint="current")
        assert "error" in result
        assert "sprint" in result["error"]["message"].lower()

    async def test_all_projects_without_sprint(self, test_project):
        created = await tools.issue_create(title="Team-wide")
        result = await tools.issue_list(all_projects=True)
        assert "error" not in result
        assert any(i["identifier"] == created["identifier"] for i in result["issues"])

    async def test_sprint_filter(self, test_project):
        from app.services.sprint_service import SprintService

        current, _ = await SprintService().ensure_sprints_exist(test_project.id)
        created = await tools.issue_create(title="In sprint")
        await tools.issue_update(created["identifier"], status="in_progress")

        result = await tools.issue_list(sprint="current")
        assert "error" not in result

    async def test_where_query(self, test_project, test_user):
        """`where` (CHT-1718) runs the query endpoint in process, ANDed
        with the plain filters; a bad query is a structured error."""
        bug = await tools.issue_create(title="Login bug", issue_type="bug", priority="high")
        await tools.issue_create(title="Chore", issue_type="chore")
        await tools.issue_update(bug["identifier"], assignee="me")

        result = await tools.issue_list(where="type=bug or title~=nothing", priority=["high"])
        assert "error" not in result, result
        assert [i["identifier"] for i in result["issues"]] == [bug["identifier"]]
        assert result["total"] == 1 and result["truncated"] is False
        assert result["where"] == "(type=bug or title~=nothing) priority=high"
        assert result["issues"][0]["status"] == "backlog"  # wire form

        team_wide = await tools.issue_list(where="assignee=me", all_projects=True, limit=1)
        assert [i["identifier"] for i in team_wide["issues"]] == [bug["identifier"]]

        bad = await tools.issue_list(where="bogus=1")
        assert "unknown field 'bogus'" in bad["error"]["message"]

    async def test_bad_issue_type_reports_error(self, test_project):
        result = await tools.issue_create(title="Bad type", issue_type="not-a-real-type")
        assert "error" in result

    async def test_estimate_out_of_range_is_validation_error(self, test_project):
        result = await tools.issue_create(title="Too big", estimate=99999)
        assert "error" in result


class TestIssueCreateParent:
    async def test_parent_link(self, test_project):
        parent = await tools.issue_create(title="Parent issue")
        child = await tools.issue_create(title="Child issue", parent=parent["identifier"])
        assert child["parent_id"] == parent["id"]


class TestIssueCreateAssignee:
    """CHT-1951: issue_create assigns in the same call, by name, email, id
    or 'me', the forms issue_update takes."""

    async def test_by_name(self, test_project, test_user2, test_team):
        from app.oxyde_models.team import OxydeTeamMember
        from app.enums import TeamRole

        await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id, role=TeamRole.MEMBER)
        created = await tools.issue_create(title="For two", assignee=test_user2.name)
        assert created["assignee_id"] == test_user2.id
        assert created["assignee_name"] == test_user2.name

    async def test_me(self, test_project, test_user):
        created = await tools.issue_create(title="Mine", assignee="me")
        assert created["assignee_id"] == test_user.id

    async def test_someone_outside_the_team_creates_nothing(self, test_project, test_user2):
        before = (await tools.issue_list())["count"]
        result = await tools.issue_create(title="Nobody's", assignee=test_user2.email)
        assert "error" in result
        assert (await tools.issue_list())["count"] == before


class TestIssueUpdateParent:
    """CHT-1460: re-parenting an existing issue over MCP, end to end."""

    async def test_set_move_and_clear_parent(self, test_project):
        epic = await tools.issue_create(title="Epic")
        other = await tools.issue_create(title="Other epic")
        child = await tools.issue_create(title="Existing issue")
        assert child["parent_id"] is None

        result = await tools.issue_update(child["identifier"], parent=epic["identifier"])
        assert result["parent_id"] == epic["id"]
        assert result["parent_identifier"] == epic["identifier"]
        listed = await tools.issue_list(epic=epic["identifier"])
        assert [i["identifier"] for i in listed["issues"]] == [child["identifier"]]

        result = await tools.issue_update(child["identifier"], parent=other["identifier"])
        assert result["parent_id"] == other["id"]

        result = await tools.issue_update(child["identifier"], no_parent=True)
        assert result["parent_id"] is None
        assert result["parent_identifier"] is None

    async def test_cycle_is_refused_by_the_api(self, test_project):
        parent = await tools.issue_create(title="Parent")
        child = await tools.issue_create(title="Child", parent=parent["identifier"])
        result = await tools.issue_update(parent["identifier"], parent=child["identifier"])
        assert result["error"]["error_code"] == "tool_input"
        assert "cycle" in result["error"]["message"]
        assert (await tools.issue_view(parent["identifier"]))["parent_id"] is None

    async def test_deep_cycle_is_refused(self, test_project):
        top = await tools.issue_create(title="Top")
        mid = await tools.issue_create(title="Mid", parent=top["identifier"])
        leaf = await tools.issue_create(title="Leaf", parent=mid["identifier"])
        result = await tools.issue_update(top["identifier"], parent=leaf["identifier"])
        assert result["error"]["error_code"] == "tool_input"
        assert "cycle" in result["error"]["message"]

    async def test_cycle_with_attest_records_nothing(self, test_project, make_ritual):
        """A refused re-parent must not leave the attestation behind: the
        attest is what can fire a close, so it has to wait for validation."""
        from app.enums import ApprovalMode, RitualTrigger

        await make_ritual(
            name="close-gate",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.AUTO,
            note_required=True,
        )
        parent = await tools.issue_create(title="Parent")
        child = await tools.issue_create(title="Child", parent=parent["identifier"])
        result = await tools.issue_update(
            parent["identifier"], parent=child["identifier"], status="done",
            attest={"close-gate": "verified"},
        )
        assert result["error"]["error_code"] == "tool_input"
        assert (await tools.issue_view(parent["identifier"]))["status"] != "done"
        # Still unattested: a bare close is blocked by the pending ritual.
        assert "error" in await tools.issue_update(parent["identifier"], status="done")

    async def test_unknown_parent_names_the_parent(self, test_issue):
        result = await tools.issue_update(test_issue.identifier, parent="PROJ-9999")
        # Missing or out of reach, said alike on both transports (CHT-1958).
        assert result["error"]["error_code"] == "issue_not_found"
        assert result["error"]["message"].startswith("Parent issue PROJ-9999 not found. It may not exist")

    async def test_cross_project_parent_is_error(self, test_project, test_team, test_user):
        from app.oxyde_models.project import OxydeProject

        other = await OxydeProject.objects.create(
            team_id=test_team.id, name="Other", key="OTH", description=None,
        )
        foreign = await tools.issue_create(title="Foreign", project=other.id)
        child = await tools.issue_create(title="Local", project=test_project.id)
        result = await tools.issue_update(child["identifier"], parent=foreign["identifier"])
        assert result["error"]["error_code"] == "tool_input"
        assert (await tools.issue_view(child["identifier"]))["parent_id"] is None

    async def test_parent_and_no_parent_together_is_error(self, test_issue):
        result = await tools.issue_update(test_issue.identifier, parent="CHT-1", no_parent=True)
        assert result["error"]["error_code"] == "tool_input"


class TestIssueUpdateBranches:
    async def test_update_all_fields(self, test_issue, test_user2, test_team):
        from app.oxyde_models.team import OxydeTeamMember
        from app.enums import TeamRole

        await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id, role=TeamRole.MEMBER)
        result = await tools.issue_update(
            test_issue.identifier,
            title="New title",
            description="New description",
            status="in_review",
            priority="high",
            estimate=5,
            assignee=test_user2.email,
        )
        assert result["title"] == "New title"
        assert result["description"] == "New description"
        assert result["status"] == "in_review"
        assert result["priority"] == "high"
        assert result["estimate"] == 5
        assert result["assignee_id"] == test_user2.id

    async def test_update_unassigned_clears_assignee(self, test_issue, test_user):
        await tools.issue_update(test_issue.identifier, assignee="me")
        result = await tools.issue_update(test_issue.identifier, assignee="unassigned")
        assert result["assignee_id"] is None

    async def test_lost_assignee_race_keeps_its_error_code(self, test_issue, test_user2, monkeypatch):
        """A 409 assignee_changed (CHT-1832) reaches an MCP caller with its
        error_code and fields intact, so an agent can tell it from other
        refusals and re-read instead of resending."""
        from app.services import issue_pointers
        from app.oxyde_models.issue import OxydeIssue

        real_validate = issue_pointers.assignee

        async def validate_then_race(*args, **kwargs):
            await real_validate(*args, **kwargs)
            await OxydeIssue.objects.filter(id=test_issue.id).update(assignee_id=test_user2.id)

        monkeypatch.setattr(issue_pointers, "assignee", validate_then_race)

        result = await tools.issue_update(test_issue.identifier, assignee="me")
        error = result["error"]
        assert error["error_code"] == "assignee_changed"
        assert error["issue_id"] == test_issue.id
        assert error["assignee_id"] == test_user2.id

    async def test_update_no_fields_is_error(self, test_issue):
        result = await tools.issue_update(test_issue.identifier)
        assert "error" in result
        assert "No fields" in result["error"]["message"]


class TestIssueUpdateAttest:
    """HTTP-transport attest path (CHT-1326, PR #261 review finding 6):
    the stdio mirror is tested in cli/tests/test_mcp_server.py; these
    pin the hand-mirrored backend implementation to the same behavior.
    """

    async def test_attest_then_close_succeeds(self, test_issue, make_ritual):
        from app.enums import ApprovalMode, RitualTrigger

        await make_ritual(
            name="close-gate",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.AUTO,
            note_required=True,
        )
        # Bare close is blocked (the CHT-1326 repro).
        blocked = await tools.issue_update(test_issue.identifier, status="done")
        assert "error" in blocked

        # Attest inline -> close succeeds.
        result = await tools.issue_update(
            test_issue.identifier, status="done",
            attest={"close-gate": "did the thing, verified"},
        )
        assert "error" not in result, result
        assert result["status"] == "done"

    async def test_attest_unknown_ritual_is_error(self, test_issue, make_ritual):
        from app.enums import ApprovalMode, RitualTrigger

        await make_ritual(
            name="close-gate",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.AUTO,
            note_required=True,
        )
        result = await tools.issue_update(
            test_issue.identifier, status="done", attest={"bogus": "note"},
        )
        assert "error" in result
        assert "not a pending ticket ritual" in result["error"]["message"]

    async def test_attest_only_call_is_allowed(self, test_issue, make_ritual):
        from app.enums import ApprovalMode, RitualTrigger

        await make_ritual(
            name="close-gate",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.AUTO,
            note_required=True,
        )
        result = await tools.issue_update(
            test_issue.identifier, attest={"close-gate": "standalone attest"},
        )
        assert "error" not in result, result
        # Standalone attest (no prior intent) must NOT auto-transition.
        assert result["status"] != "done"

    async def test_attest_empty_note_is_error(self, test_issue, make_ritual):
        from app.enums import ApprovalMode, RitualTrigger

        await make_ritual(
            name="close-gate",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.AUTO,
            note_required=True,
        )
        result = await tools.issue_update(
            test_issue.identifier, status="done", attest={"close-gate": "  "},
        )
        assert "error" in result
        assert "non-empty" in result["error"]["message"]


class TestIssueCommentAssignTo:
    async def test_comment_with_assign_to(self, test_issue, test_user):
        result = await tools.issue_comment(test_issue.identifier, content="hi", assign_to="me")
        assert result["url"].endswith(f"/issue/{test_issue.identifier}")
        assert result["content"] == "hi"
        updated = await tools.issue_view(test_issue.identifier)
        assert updated["assignee_id"] == test_user.id
        assert "warnings" not in result

    async def test_comment_reports_an_unreached_mention(self, test_issue, test_user):
        """CHT-1735: in process, as over HTTP."""
        result = await tools.issue_comment(test_issue.identifier, content="@nobody look")
        assert result["warnings"] == ["@nobody matches nobody who can be mentioned here; nobody was notified."]


class TestIssueReady:
    """issue_ready (CHT-1334) exists because issue_list cannot express
    "has no unresolved blocker" -- so these tests pin the blocker
    filtering specifically, not just that the call returns issues.
    """

    async def test_issue_ready_lists_unassigned_not_started(self, test_project):
        created = await tools.issue_create(title="Pick me up", status="todo")
        result = await tools.issue_ready()
        assert any(i["identifier"] == created["identifier"] for i in result["issues"])

    async def test_issue_ready_excludes_in_progress(self, test_project):
        created = await tools.issue_create(title="Already going", status="todo")
        await tools.issue_start(created["identifier"])
        result = await tools.issue_ready()
        assert not any(i["identifier"] == created["identifier"] for i in result["issues"])

    async def test_issue_ready_excludes_blocked(self, test_project):
        """The whole reason this tool exists rather than an issue_list filter."""
        from app.oxyde_models.issue import OxydeIssue
        from app.schemas.issue import IssueRelationCreate

        blocker = await tools.issue_create(title="Do this first", status="todo")
        blocked = await tools.issue_create(title="Waits on the other", status="todo")

        blocked_row = await OxydeIssue.objects.get(identifier=blocked["identifier"])
        blocker_row = await OxydeIssue.objects.get(identifier=blocker["identifier"])
        # Direction matters: a BLOCKS relation runs blocker -> blocked,
        # and list_ready_issues filters on the *incoming* edge.
        await issue_relations.create_relation(
            blocker_row.id,
            IssueRelationCreate(
                issue_id=blocker_row.id,
                related_issue_id=blocked_row.id,
                relation_type="blocks",
            ),
        )

        idents = {i["identifier"] for i in (await tools.issue_ready())["issues"]}
        assert blocker["identifier"] in idents
        assert blocked["identifier"] not in idents

    async def test_issue_ready_mine_excludes_unassigned(self, test_project):
        unassigned = await tools.issue_create(title="Nobody's", status="todo")
        result = await tools.issue_ready(mine=True)
        assert not any(i["identifier"] == unassigned["identifier"] for i in result["issues"])

    async def test_issue_ready_rejects_mine_with_include_assigned(self, test_project):
        result = await tools.issue_ready(mine=True, include_assigned=True)
        assert "error" in result

    async def test_issue_ready_all_projects(self, test_project, test_team):
        created = await tools.issue_create(title="Team-wide ready", status="todo")
        result = await tools.issue_ready(all_projects=True)
        assert any(i["identifier"] == created["identifier"] for i in result["issues"])



class TestIssueMoveTool:
    """issue_move over MCP (CHT-2106): resolves the target by key in the issue's team."""

    async def test_dry_run_then_move_and_old_identifier_resolves(self, test_project, test_team):
        from app.oxyde_models.project import OxydeProject

        await OxydeProject.objects.create(team_id=test_team.id, name="Ops", key="OPS")
        epic = await tools.issue_create(title="Epic", issue_type="epic", project="PROJ")
        child = await tools.issue_create(title="Child", parent=epic["identifier"])

        refused = await tools.issue_move(identifier=epic["identifier"], project="OPS")
        assert "error" in refused and "sub-issues" in refused["error"]["message"]

        plan = await tools.issue_move(identifier=epic["identifier"], project="ops", with_children=True, dry_run=True)
        assert plan["dry_run"] is True
        assert [m["new"] for m in plan["moved"]] == ["OPS-1", "OPS-2"]
        assert (await tools.issue_view(identifier=epic["identifier"]))["identifier"] == epic["identifier"]

        done = await tools.issue_move(identifier=epic["identifier"], project="OPS", with_children=True)
        assert [(m["old"], m["new"]) for m in done["moved"]] == [
            (epic["identifier"], "OPS-1"), (child["identifier"], "OPS-2"),
        ]
        viewed = await tools.issue_view(identifier=child["identifier"])
        assert viewed["identifier"] == "OPS-2"
        assert viewed["parent_identifier"] == "OPS-1"


class TestIssueRelationTools:
    async def test_block_then_relations_reports_both_ends(self, test_project):
        blocker = await tools.issue_create(title="Blocker", status="todo")
        blocked = await tools.issue_create(title="Blocked", status="todo")

        await tools.issue_block(identifier=blocker["identifier"], blocked=blocked["identifier"])

        # Outgoing from the blocker's perspective...
        out = await tools.issue_relations(identifier=blocker["identifier"])
        assert [r["relation_type"] for r in out["relations"]] == ["blocks"]
        assert out["relations"][0]["direction"] == "outgoing"

        # ...and reported as blocked_by from the other end.
        inc = await tools.issue_relations(identifier=blocked["identifier"])
        assert [r["relation_type"] for r in inc["relations"]] == ["blocked_by"]
        assert inc["relations"][0]["direction"] == "incoming"

    async def test_block_removes_target_from_issue_ready(self, test_project):
        """The behavioural reason relations matter to an agent."""
        blocker = await tools.issue_create(title="First", status="todo")
        blocked = await tools.issue_create(title="Second", status="todo")

        await tools.issue_block(identifier=blocker["identifier"], blocked=blocked["identifier"])

        idents = {i["identifier"] for i in (await tools.issue_ready())["issues"]}
        assert blocker["identifier"] in idents
        assert blocked["identifier"] not in idents

    async def test_unblock_restores_readiness(self, test_project):
        blocker = await tools.issue_create(title="Gate", status="todo")
        blocked = await tools.issue_create(title="Gated", status="todo")
        await tools.issue_block(identifier=blocker["identifier"], blocked=blocked["identifier"])

        result = await tools.issue_unblock(
            identifier=blocker["identifier"], related=blocked["identifier"],
        )
        assert result["deleted"] is True

        idents = {i["identifier"] for i in (await tools.issue_ready())["issues"]}
        assert blocked["identifier"] in idents

    async def test_block_is_idempotent(self, test_project):
        a = await tools.issue_create(title="A", status="todo")
        b = await tools.issue_create(title="B", status="todo")
        await tools.issue_block(identifier=a["identifier"], blocked=b["identifier"])
        second = await tools.issue_block(identifier=a["identifier"], blocked=b["identifier"])
        assert "error" not in second
        rels = await tools.issue_relations(identifier=a["identifier"])
        assert len(rels["relations"]) == 1

    async def test_relation_type_duplicates(self, test_project):
        a = await tools.issue_create(title="Dupe", status="todo")
        b = await tools.issue_create(title="Original", status="todo")
        await tools.issue_block(
            identifier=a["identifier"], blocked=b["identifier"], relation_type="duplicates",
        )
        rels = await tools.issue_relations(identifier=a["identifier"])
        assert rels["relations"][0]["relation_type"] == "duplicates"

    async def test_a_duplicate_the_other_way_says_which_one_to_keep(self, test_project):
        """CHT-2718."""
        a = (await tools.issue_create(title="Dupe", status="todo"))["identifier"]
        b = (await tools.issue_create(title="Original", status="todo"))["identifier"]
        await tools.issue_block(identifier=a, blocked=b, relation_type="duplicates")

        refused = await tools.issue_block(identifier=b, blocked=a, relation_type="duplicates")
        assert refused["error"]["message"] == (
            f"{a} is already a duplicate of {b}, so {b} can't be a duplicate of {a}. "
            f"Keep {b} open until the work is done. If it's the other way round, remove that link first.")

    async def test_block_upgrades_the_auto_link_from_a_description(self, test_project):
        """CHT-2013: naming B in A's description auto-links A -> B as
        relates_to; issue_block must still set the block."""
        b = await tools.issue_create(title="Later", status="todo")
        a = await tools.issue_create(
            title="Sooner", status="todo", description=f"Must land before {b['identifier']}",
        )

        result = await tools.issue_block(identifier=a["identifier"], blocked=b["identifier"])

        assert result["relation_type"] == "blocks"
        rels = await tools.issue_relations(identifier=a["identifier"])
        assert [r["relation_type"] for r in rels["relations"]] == ["blocks"]
        idents = {i["identifier"] for i in (await tools.issue_ready())["issues"]}
        assert b["identifier"] not in idents

    async def test_conflicting_relation_type_is_a_structured_error(self, test_project):
        a = await tools.issue_create(title="P", status="todo")
        b = await tools.issue_create(title="Q", status="todo")
        first = await tools.issue_block(identifier=a["identifier"], blocked=b["identifier"])

        result = await tools.issue_block(
            identifier=a["identifier"], blocked=b["identifier"], relation_type="duplicates",
        )

        err = result["error"]
        assert err["error_code"] == "relation_conflict"
        assert err["http_status"] == 409
        assert err["relation_id"] == first["id"]
        assert err["existing_relation_type"] == "blocks"

    async def test_unblock_by_relation_id(self, test_project):
        a = await tools.issue_create(title="X", status="todo")
        b = await tools.issue_create(title="Y", status="todo")
        await tools.issue_block(identifier=a["identifier"], blocked=b["identifier"])
        rel_id = (await tools.issue_relations(identifier=a["identifier"]))["relations"][0]["id"]

        result = await tools.issue_unblock(identifier=a["identifier"], relation_id=rel_id)

        assert result["deleted"] is True
        assert (await tools.issue_relations(identifier=a["identifier"]))["relations"] == []

    async def test_unblock_without_a_selector_is_an_error(self, test_project):
        a = await tools.issue_create(title="Solo", status="todo")
        result = await tools.issue_unblock(identifier=a["identifier"])
        assert "error" in result

    async def test_unblock_unrelated_pair_is_an_error(self, test_project):
        a = await tools.issue_create(title="P", status="todo")
        b = await tools.issue_create(title="Q", status="todo")
        result = await tools.issue_unblock(identifier=a["identifier"], related=b["identifier"])
        assert "error" in result

    async def test_relations_unknown_issue_is_an_error(self, test_project):
        assert "error" in await tools.issue_relations(identifier="NOPE-999")



class TestLabelTools:
    async def _make_label(self, team_id, name):
        from app.schemas.issue import LabelCreate
        return await label_service.create_label(LabelCreate(name=name), team_id)

    async def test_label_list(self, test_team):
        await self._make_label(test_team.id, "triage")
        result = await tools.label_list()
        assert "triage" in {l["name"] for l in result["labels"]}

    async def test_issue_label_add_by_name(self, test_project, test_team):
        await self._make_label(test_team.id, "urgent-ish")
        iss = await tools.issue_create(title="Needs a label")

        result = await tools.issue_label(identifier=iss["identifier"], add=["urgent-ish"])

        assert result["labels_added"] == ["urgent-ish"]
        assert "urgent-ish" in {l["name"] for l in result["labels"]}

    async def test_issue_label_name_match_is_case_insensitive(self, test_project, test_team):
        await self._make_label(test_team.id, "Backend")
        iss = await tools.issue_create(title="Case test")
        result = await tools.issue_label(identifier=iss["identifier"], add=["backend"])
        assert "Backend" in {l["name"] for l in result["labels"]}

    async def test_issue_label_is_additive_not_replacing(self, test_project, test_team):
        """Labelling must never silently drop a label someone else set."""
        await self._make_label(test_team.id, "first")
        await self._make_label(test_team.id, "second")
        iss = await tools.issue_create(title="Two labels")

        await tools.issue_label(identifier=iss["identifier"], add=["first"])
        result = await tools.issue_label(identifier=iss["identifier"], add=["second"])

        assert {l["name"] for l in result["labels"]} == {"first", "second"}

    async def test_issue_label_remove(self, test_project, test_team):
        await self._make_label(test_team.id, "removable")
        iss = await tools.issue_create(title="Will lose a label")
        await tools.issue_label(identifier=iss["identifier"], add=["removable"])

        result = await tools.issue_label(identifier=iss["identifier"], remove=["removable"])

        assert result["labels_removed"] == ["removable"]
        assert result["labels"] == []

    async def test_issue_label_add_twice_is_idempotent(self, test_project, test_team):
        await self._make_label(test_team.id, "dupe-label")
        iss = await tools.issue_create(title="Idempotent")
        await tools.issue_label(identifier=iss["identifier"], add=["dupe-label"])
        result = await tools.issue_label(identifier=iss["identifier"], add=["dupe-label"])

        assert result["labels_added"] == []
        assert len(result["labels"]) == 1

    async def test_labelled_issue_is_findable_by_the_issue_list_filter(
        self, test_project, test_team
    ):
        """Closes the loop the ticket was about: filterable AND writable."""
        await self._make_label(test_team.id, "findme")
        iss = await tools.issue_create(title="Findable")
        await tools.issue_label(identifier=iss["identifier"], add=["findme"])

        found = await tools.issue_list(label="findme")
        assert any(i["identifier"] == iss["identifier"] for i in found["issues"])

    async def test_issue_label_unknown_label_is_an_error(self, test_project, test_team):
        await self._make_label(test_team.id, "known")
        iss = await tools.issue_create(title="Bad label")
        result = await tools.issue_label(identifier=iss["identifier"], add=["no-such-label"])
        assert "error" in result

    async def test_issue_label_requires_add_or_remove(self, test_project):
        iss = await tools.issue_create(title="Nothing to do")
        assert "error" in await tools.issue_label(identifier=iss["identifier"])



class TestDocListDocCreateExplicitProject:
    async def test_doc_list_explicit_project(self, test_project):
        created = await tools.doc_create(title="Scoped doc", project=test_project.key)
        assert "error" not in created
        result = await tools.doc_list(project=test_project.key)
        assert any(d["id"] == created["id"] for d in result["documents"])

    async def test_doc_list_default_project(self, test_project):
        created = await tools.doc_create(title="Default-scope doc", project=test_project.key)
        result = await tools.doc_list()
        assert any(d["id"] == created["id"] for d in result["documents"])

    async def test_doc_list_all_projects(self, test_team):
        created = await tools.doc_create(title="Global-scope doc", is_global=True)
        result = await tools.doc_list(all_projects=True)
        assert any(d["id"] == created["id"] for d in result["documents"])

    async def test_doc_create_explicit_project(self, test_project):
        result = await tools.doc_create(title="Explicit project doc", project=test_project.id)
        assert result["project_id"] == test_project.id

    async def test_doc_create_is_global(self, test_team):
        result = await tools.doc_create(title="Global doc", is_global=True)
        assert result["project_id"] is None


class TestDocUpdate:
    """doc_update goes through documents_api.update_document (CHT-1330),
    which is what makes revision history work -- there is no DB trigger
    behind document_revisions, the snapshot is appended by
    DocumentService.update(). A tool that wrote via the ORM directly
    would silently gap the history, so the revision assertions below are
    the point of this class, not incidental coverage.
    """

    async def test_doc_update_content(self, test_project):
        created = await tools.doc_create(title="Editable", content="v1 body")
        result = await tools.doc_update(document_id=created["id"], content="v2 body")
        assert result["content"] == "v2 body"
        assert result["title"] == "Editable"

    async def test_doc_update_appends_a_revision(self, test_project):
        from app.services.document_service import DocumentService

        created = await tools.doc_create(title="Versioned", content="v1 body")
        await tools.doc_update(document_id=created["id"], content="v2 body")

        revisions = await DocumentService().list_revisions(created["id"])
        assert [r.version for r in revisions] == [2, 1]
        # The pre-edit body is still readable -- the edit didn't destroy it.
        assert next(r for r in revisions if r.version == 1).content == "v1 body"
        assert next(r for r in revisions if r.version == 2).content == "v2 body"

    async def test_doc_update_omitted_fields_untouched(self, test_project):
        created = await tools.doc_create(title="Keep icon", content="body", icon="📘")
        result = await tools.doc_update(document_id=created["id"], title="Renamed")
        assert result["title"] == "Renamed"
        assert result["icon"] == "📘"
        assert result["content"] == "body"

    async def test_doc_update_resolves_by_title(self, test_project):
        created = await tools.doc_create(title="Fuzzy Editable Doc", content="body")
        result = await tools.doc_update(document_id="Fuzzy Editable Doc", content="edited")
        assert result["id"] == created["id"]
        assert result["content"] == "edited"

    async def test_doc_update_move_to_project(self, test_project):
        created = await tools.doc_create(title="Movable", is_global=True)
        assert created["project_id"] is None
        result = await tools.doc_update(document_id=created["id"], project=test_project.key)
        assert result["project_id"] == test_project.id

    async def test_doc_update_is_global_detaches_project(self, test_project):
        created = await tools.doc_create(title="Detachable", project=test_project.key)
        assert created["project_id"] == test_project.id
        result = await tools.doc_update(document_id=created["id"], is_global=True)
        assert result["project_id"] is None

    async def test_doc_update_no_fields_is_an_error(self, test_project):
        created = await tools.doc_create(title="Untouched", content="body")
        result = await tools.doc_update(document_id=created["id"])
        assert "error" in result

    async def test_doc_update_rejects_project_and_is_global_together(self, test_project):
        created = await tools.doc_create(title="Ambiguous", content="body")
        result = await tools.doc_update(
            document_id=created["id"], project=test_project.key, is_global=True,
        )
        assert "error" in result

    async def test_doc_update_unknown_document_is_an_error(self, test_project):
        result = await tools.doc_update(document_id="no-such-document", content="x")
        assert "error" in result


class TestDocLinkUnlink:
    async def test_link_then_doc_view_shows_it(self, test_project):
        doc = await tools.doc_create(title="Design note", content="...")
        iss = await tools.issue_create(title="Implements the design")

        result = await tools.doc_link(document_id=doc["id"], identifier=iss["identifier"])
        assert result["linked"] is True

        viewed = await tools.doc_view(document_id=doc["id"])
        assert [i["identifier"] for i in viewed["linked_issues"]] == [iss["identifier"]]

    async def test_unlink_removes_it_but_keeps_both_ends(self, test_project):
        doc = await tools.doc_create(title="Temporary link", content="...")
        iss = await tools.issue_create(title="Unrelated after all")
        await tools.doc_link(document_id=doc["id"], identifier=iss["identifier"])

        result = await tools.doc_unlink(document_id=doc["id"], identifier=iss["identifier"])
        assert result["unlinked"] is True

        viewed = await tools.doc_view(document_id=doc["id"])
        assert viewed["linked_issues"] == []
        # Both ends survive -- this removes an association, not content.
        assert "error" not in await tools.issue_view(iss["identifier"])

    async def test_link_is_idempotent(self, test_project):
        doc = await tools.doc_create(title="Linked twice", content="...")
        iss = await tools.issue_create(title="Same issue")
        await tools.doc_link(document_id=doc["id"], identifier=iss["identifier"])
        second = await tools.doc_link(document_id=doc["id"], identifier=iss["identifier"])

        assert "error" not in second
        viewed = await tools.doc_view(document_id=doc["id"])
        assert len(viewed["linked_issues"]) == 1

    async def test_link_resolves_document_by_title(self, test_project):
        doc = await tools.doc_create(title="Findable By Title", content="...")
        iss = await tools.issue_create(title="Points at it")

        result = await tools.doc_link(
            document_id="Findable By Title", identifier=iss["identifier"],
        )
        assert result["document_id"] == doc["id"]

    async def test_link_unknown_issue_is_an_error(self, test_project):
        doc = await tools.doc_create(title="Orphan link", content="...")
        assert "error" in await tools.doc_link(document_id=doc["id"], identifier="NOPE-1")



class TestSprintTools:
    """CHT-1332: an agent that hits sprint_in_arrears could previously
    neither see why nor clear it. These tests reproduce that dead end and
    prove the new tools break it.
    """

    async def _active(self, project_id=None):
        """The active sprint.

        This used to exist because the sprint tools could not cope with a
        project whose first sprint had never been materialised -- calling
        sprint_current() first was a workaround, and it hid that bug from
        every test in this class. resolve_sprint now materialises like the
        routed endpoint does (CHT-1351), so this is just a convenience for
        getting at the sprint's fields; TestReviewRegressions covers the
        fresh-project path directly.
        """
        return await tools.sprint_current()

    async def _set_budget(self, sprint_id, budget):
        from app.schemas.sprint import SprintUpdate
        from app.services.sprint_service import SprintService
        svc = SprintService()
        return await svc.update(await svc.get_by_id(sprint_id), SprintUpdate(budget=budget))

    async def test_sprint_current_reports_budget_state(self, test_project):
        sprint = await self._active()
        await self._set_budget(sprint["id"], 10)

        result = await tools.sprint_current()

        assert result["budget"] == 10
        assert result["points_spent"] == 0
        assert result["in_arrears"] is False
        assert result["arrears_by"] == 0
        assert result["points_remaining"] == 10

    async def test_sprint_current_surfaces_arrears(self, test_project):
        """The state that blocks issue_update, made visible."""
        sprint = await self._active()
        await self._set_budget(sprint["id"], 1)

        for title in ("First", "Second"):
            iss = await tools.issue_create(title=title, estimate=1)
            await tools.issue_update(identifier=iss["identifier"], status="done")

        result = await tools.sprint_current()

        assert result["points_spent"] == 2
        assert result["in_arrears"] is True
        assert result["arrears_by"] == 1
        assert result["points_remaining"] == -1

    async def test_arrears_blocks_writes_and_close_clears_it(self, test_project):
        """End to end: the dead end, then the way out."""
        sprint = await self._active()
        await self._set_budget(sprint["id"], 1)

        for title in ("A", "B"):
            iss = await tools.issue_create(title=title, estimate=1)
            await tools.issue_update(identifier=iss["identifier"], status="done")

        blocked = await tools.issue_create(title="Cannot start")
        refused = await tools.issue_update(
            identifier=blocked["identifier"], status="in_progress",
        )
        assert "error" in refused
        # CHT-1270: the envelope names what to close, and closing exactly
        # that (project + sprint by id) is the way out.
        err = refused["error"]
        assert err["project_id"] == test_project.id
        assert err["project_key"] == test_project.key
        assert err["team_id"] == test_project.team_id
        assert err["sprint_id"] == sprint["id"]

        closed = await tools.sprint_close(
            sprint=err["sprint_id"], project=err["project_id"], team=err["team_id"],
        )
        assert "error" not in closed

        # Repeating the same close fails instead of closing the fresh sprint.
        again = await tools.sprint_close(
            sprint=err["sprint_id"], project=err["project_id"], team=err["team_id"],
        )
        assert "error" in again
        assert (await tools.sprint_current())["id"] != sprint["id"]

        # A fresh active sprint, and the write now goes through.
        after = await tools.issue_update(
            identifier=blocked["identifier"], status="in_progress",
        )
        assert "error" not in after
        assert after["status"] == "in_progress"

    async def test_sprint_current_unlimited_budget(self, test_project):
        sprint = await self._active()
        await self._set_budget(sprint["id"], None)
        result = await tools.sprint_current()
        assert result["in_arrears"] is False
        assert result["points_remaining"] is None

    async def test_sprint_list(self, test_project):
        await self._active()
        result = await tools.sprint_list()
        assert len(result["sprints"]) >= 1
        assert "in_arrears" in result["sprints"][0]

    async def test_sprint_close_reports_whether_it_rotated(self, test_project):
        await self._active()
        result = await tools.sprint_close()
        assert "entered_limbo" in result
        assert result["entered_limbo"] is False
        assert result["limbo_pending"] == [] and result["unattested"] == []

    async def test_sprint_transactions_audit_trail(self, test_project):
        await self._active()
        iss = await tools.issue_create(title="Charged", estimate=3)
        await tools.issue_update(identifier=iss["identifier"], status="done")

        result = await tools.sprint_transactions()

        assert len(result["transactions"]) == 1
        assert result["transactions"][0]["points"] == 3

    async def test_unestimated_ticket_charges_one_point(self, test_project):
        """Documented rule (DEFAULT_ONE_POINT) -- pinned so the tool's
        docstring stays honest."""
        await self._active()
        iss = await tools.issue_create(title="No estimate")
        await tools.issue_update(identifier=iss["identifier"], status="done")

        assert (await tools.sprint_current())["points_spent"] == 1

    async def test_sprint_add_and_remove(self, test_project):
        await self._active()
        a = await tools.issue_create(title="Sched A")
        b = await tools.issue_create(title="Sched B")

        added = await tools.sprint_add(identifiers=[a["identifier"], b["identifier"]])
        assert added["updated"] == [a["identifier"], b["identifier"]]
        assert added["failed"] == []
        view = await tools.issue_view(a["identifier"])
        assert view["sprint_id"] == added["sprint_id"]
        # The target sprint is named, and the issue row carries the name too (CHT-1371).
        assert added["sprint"] == {"id": added["sprint_id"], "name": (await tools.sprint_current())["name"]}
        assert view["sprint_name"] == added["sprint"]["name"]

        removed = await tools.sprint_remove(identifiers=[a["identifier"]])
        assert removed["updated"] == [a["identifier"]]
        assert (await tools.issue_view(a["identifier"]))["sprint_id"] is None

    async def test_sprint_add_reports_partial_failure(self, test_project):
        """One bad identifier must not discard the rest of the batch."""
        await self._active()
        good = await tools.issue_create(title="Real one")

        result = await tools.sprint_add(identifiers=[good["identifier"], "NOPE-999"])

        assert result["updated"] == [good["identifier"]]
        assert [f["identifier"] for f in result["failed"]] == ["NOPE-999"]

    async def test_sprint_add_requires_identifiers(self, test_project):
        assert "error" in await tools.sprint_add(identifiers=[])



class TestRevisionTools:
    """CHT-1335: doc_update / description edits write history; the same
    surface can read it back."""

    async def test_doc_revisions_and_snapshot(self, test_project):
        doc = await tools.doc_create(title="v1", content="one")
        await tools.doc_update(document_id=doc["id"], content="two")
        await tools.doc_update(document_id=doc["id"], title="v3", content="three")

        history = await tools.doc_revisions(document_id=doc["id"])
        # Creation snapshots too, so three versions: created, after edit 1, after edit 2.
        assert [r["version"] for r in history["revisions"]] == [3, 2, 1]
        assert history["count"] == 3 and history["truncated"] is False
        assert "content" not in history["revisions"][0]  # light rows

        snap = await tools.doc_revision(document_id=doc["id"], version=1)
        assert snap["title"] == "v1" and snap["content"] == "one"
        missing = await tools.doc_revision(document_id=doc["id"], version=9)
        assert missing["error"]["http_status"] == 404 and "not found" in missing["error"]["message"].lower()

    async def test_issue_description_revisions(self, test_project):
        iss = await tools.issue_create(title="T", description="first")
        await tools.issue_update(identifier=iss["identifier"], description="second")

        history = await tools.issue_revisions(identifier=iss["identifier"])
        assert [r["version"] for r in history["revisions"]] == [2, 1]
        snap = await tools.issue_revision(identifier=iss["identifier"], version=1)
        assert snap["description"] == "first"


class TestInboxTools:
    """CHT-1338: the mailbox the system keeps for the calling identity is
    readable and acknowledgeable from the MCP surface."""

    async def _entry(self, test_user, test_team, test_issue, title, read=False):
        from datetime import datetime, timezone

        from app.enums import InboxEntryKind
        from app.oxyde_models.inbox import OxydeInboxEntry

        return await OxydeInboxEntry.objects.create(
            recipient_user_id=test_user.id, kind=InboxEntryKind.MENTION, team_id=test_team.id,
            issue_id=test_issue.id, title=title, body="@you please look",
            read_at=datetime.now(timezone.utc) if read else None,
        )

    async def test_list_is_compact_and_resolves_the_issue_identifier(self, test_user, test_team, test_issue):
        await self._entry(test_user, test_team, test_issue, "mentioned you")
        result = await tools.inbox_list()
        assert result["count"] == 1 and result["truncated"] is False
        row = result["entries"][0]
        assert row["kind"] == "mention" and row["issue_identifier"] == test_issue.identifier
        assert row["read_at"] is None and "body" not in row
        full = await tools.inbox_list(detail=True)
        assert full["entries"][0]["body"] == "@you please look"

    async def test_unread_filter_mark_read_and_mark_all(self, test_user, test_team, test_issue):
        unread = await self._entry(test_user, test_team, test_issue, "new")
        await self._entry(test_user, test_team, test_issue, "old", read=True)
        assert [e["title"] for e in (await tools.inbox_list(unread=True))["entries"]] == ["new"]

        marked = await tools.inbox_mark_read(entry_id=unread.id)
        assert marked["id"] == unread.id and marked["read_at"] is not None
        assert (await tools.inbox_list(unread=True))["count"] == 0

        await self._entry(test_user, test_team, test_issue, "another")
        assert (await tools.inbox_mark_all_read())["marked_count"] == 1

    async def test_someone_elses_entry_is_an_error_envelope(self, test_user2, test_team, test_issue):
        entry = await self._entry(test_user2, test_team, test_issue, "not yours")
        result = await tools.inbox_mark_read(entry_id=entry.id)
        assert result["error"]["http_status"] in (403, 404)


class TestRitualTools:
    """CHT-1333: issue_update took an `attest` map keyed by ritual name,
    but nothing on this surface could tell you those names -- and
    sprint_close could drop a project into limbo with no way out.
    """

    async def _make_ritual(self, project_id, name, prompt="Did you do it?", **kw):
        from app.enums import RitualTrigger
        from app.schemas.ritual import RitualCreate
        from app.services.ritual_service import RitualService
        return await RitualService().create(
            RitualCreate(name=name, prompt=prompt,
                         trigger=kw.pop("trigger", RitualTrigger.EVERY_SPRINT), **kw),
            project_id,
        )

    async def test_ritual_list_exposes_names_and_prompts(self, test_project):
        await self._make_ritual(test_project.id, "retro", prompt="Write the retro.")
        result = await tools.ritual_list()
        by_name = {r["name"]: r for r in result["rituals"]}
        assert "retro" in by_name
        assert by_name["retro"]["prompt"] == "Write the retro."

    async def test_ritual_pending_is_empty_when_not_in_limbo(self, test_project):
        await self._make_ritual(test_project.id, "retro")
        result = await tools.ritual_pending()
        assert result["scope"] == "sprint"
        assert result["in_limbo"] is False

    async def test_close_enters_limbo_and_attesting_clears_it(self, test_project):
        """The full way out, which had no MCP path before."""
        await self._make_ritual(test_project.id, "retro", prompt="Write the retro.")
        await tools.sprint_current()

        closed = await tools.sprint_close()
        assert closed["entered_limbo"] is True
        # The close result already names what limbo waits on (CHT-1381).
        assert [r["name"] for r in closed["limbo_pending"]] == ["retro"]
        assert closed["unattested"] == ["retro"]
        assert closed["limbo_pending"][0]["prompt"] == "Write the retro."

        pending = await tools.ritual_pending()
        assert pending["in_limbo"] is True
        assert pending["unattested"] == ["retro"]
        # The prompt is there: the agent can see what to write.
        assert pending["pending_rituals"][0]["prompt"] == "Write the retro."

        result = await tools.ritual_attest(ritual="retro", note="Retro written up.")
        assert result["approved"] is True
        assert result["still_in_limbo"] is False

        assert (await tools.ritual_pending())["in_limbo"] is False

    async def test_limbo_refusal_carries_full_ritual_rows(self, test_project):
        """CHT-1422: an issue_update refused by limbo tells the agent the
        ritual needs a document, in the error itself."""
        from app.enums import RitualArtifact
        await self._make_ritual(test_project.id, "retro", prompt="Write the retro.", artifact=RitualArtifact.DOCUMENT)
        await tools.sprint_current()
        created = await tools.issue_create(title="Blocked by limbo")
        assert (await tools.sprint_close())["entered_limbo"] is True

        result = await tools.issue_update(identifier=created["identifier"], status="in_progress")
        error = result["error"]
        assert error["error_code"] == "sprint_in_limbo"
        [row] = error["pending_rituals"]
        assert (row["name"], row["artifact"], row["approval_mode"], row["attestation"]) == (
            "retro", "document", "auto", None)

        # issue_start is refused with the same rows (PR #592 re-review).
        started = await tools.issue_start(identifier=created["identifier"])
        assert started["error"]["error_code"] == "sprint_in_limbo"
        assert started["error"]["pending_rituals"] == error["pending_rituals"]

    async def test_attest_requires_a_note_and_quotes_the_prompt(self, test_project):
        """A note-less attest must say what the note should answer --
        the caller has no other way to see the prompt."""
        await self._make_ritual(test_project.id, "gate", prompt="Is the ADR written?")
        await tools.sprint_current()
        await tools.sprint_close()

        result = await tools.ritual_attest(ritual="gate")

        assert "error" in result
        assert "Is the ADR written?" in result["error"]["message"]

    async def test_attest_unknown_ritual_lists_the_real_ones(self, test_project):
        await self._make_ritual(test_project.id, "retro")
        result = await tools.ritual_attest(ritual="no-such-ritual", note="x")
        assert "error" in result
        assert "retro" in result["error"]["message"]

    async def test_ritual_name_match_is_case_insensitive(self, test_project):
        await self._make_ritual(test_project.id, "Retro")
        await tools.sprint_current()
        await tools.sprint_close()
        result = await tools.ritual_attest(ritual="retro", note="done")
        assert "error" not in result

    async def test_ticket_ritual_pending_and_attest(self, test_project):
        """Ticket-scoped rituals: the names issue_update's `attest` needs."""
        from app.enums import RitualTrigger
        await self._make_ritual(
            test_project.id, "close-gate", prompt="Linked the commit?",
            trigger=RitualTrigger.TICKET_CLOSE,
        )
        iss = await tools.issue_create(title="Gated ticket")

        pending = await tools.ritual_pending(identifier=iss["identifier"])
        assert pending["scope"] == "ticket"
        assert "close-gate" in pending["unattested"]

        result = await tools.ritual_attest(
            ritual="close-gate", note="abc123", identifier=iss["identifier"],
        )
        assert result["scope"] == "ticket"
        assert "error" not in result

        # Having attested, the close now goes through.
        done = await tools.issue_update(identifier=iss["identifier"], status="done")
        assert "error" not in done
        assert done["status"] == "done"

    async def test_ticket_ritual_without_identifier_says_so(self, test_project):
        """Dispatch is automatic, but a ticket ritual still needs a ticket."""
        from app.enums import RitualTrigger
        await self._make_ritual(
            test_project.id, "claim-gate", trigger=RitualTrigger.TICKET_CLAIM,
        )
        result = await tools.ritual_attest(ritual="claim-gate", note="x")
        assert "error" in result
        assert "identifier" in result["error"]["message"]



class TestIssueStartClaimParity:
    async def test_claim_gated_ticket_cannot_start_without_attest(self, test_project):
        """The bug: a claim ritual made issue_start unusable, with the
        only workaround being to bypass it via issue_update."""
        from app.enums import RitualTrigger
        from app.schemas.ritual import RitualCreate
        from app.services.ritual_service import RitualService
        await RitualService().create(
            RitualCreate(name="claim-gate", prompt="Branch cut?",
                         trigger=RitualTrigger.TICKET_CLAIM),
            test_project.id,
        )
        iss = await tools.issue_create(title="Gated claim")

        refused = await tools.issue_start(identifier=iss["identifier"])
        assert "error" in refused

        started = await tools.issue_start(
            identifier=iss["identifier"], attest={"claim-gate": "cut feature/x"},
        )
        assert "error" not in started
        assert started["status"] == "in_progress"

    async def test_lease_seconds_is_honoured(self, test_project):
        iss = await tools.issue_create(title="Long job")
        started = await tools.issue_start(identifier=iss["identifier"], lease_seconds=14400)
        assert "error" not in started
        assert started["lease_expires_at"] is not None

    async def test_start_without_lease_still_works(self, test_project):
        iss = await tools.issue_create(title="Default lease")
        started = await tools.issue_start(identifier=iss["identifier"])
        assert started["status"] == "in_progress"

    async def test_start_rejects_empty_attestation_note(self, test_project):
        from app.enums import RitualTrigger
        from app.schemas.ritual import RitualCreate
        from app.services.ritual_service import RitualService
        await RitualService().create(
            RitualCreate(name="claim-gate", prompt="Branch?",
                         trigger=RitualTrigger.TICKET_CLAIM),
            test_project.id,
        )
        iss = await tools.issue_create(title="Blank note")
        result = await tools.issue_start(identifier=iss["identifier"], attest={"claim-gate": " "})
        assert "error" in result

    async def test_ritual_pending_supplies_the_name_issue_start_needs(self, test_project):
        """CHT-1333 + CHT-1342 together: discover the ritual, then use it."""
        from app.enums import RitualTrigger
        from app.schemas.ritual import RitualCreate
        from app.services.ritual_service import RitualService
        await RitualService().create(
            RitualCreate(name="claim-gate", prompt="Branch cut?",
                         trigger=RitualTrigger.TICKET_CLAIM),
            test_project.id,
        )
        iss = await tools.issue_create(title="Discoverable")

        pending = await tools.ritual_pending(identifier=iss["identifier"])
        name = pending["unattested"][0]

        started = await tools.issue_start(
            identifier=iss["identifier"], attest={name: "cut it"},
        )
        assert started["status"] == "in_progress"



class TestEnumSerialisationParity:
    """These API functions are undecorated coroutines; the response_model
    that shapes their output lives on the routed wrappers in nested.py.
    So an in-process caller gets raw Oxyde rows, and dumping one of those
    emits enum NAMES ("ACTIVE") where every HTTP client sees VALUES
    ("active"). The toolset sync test compares schemas, not response
    values, so nothing else catches that divergence.
    """

    async def test_sprint_status_is_the_enum_value(self, test_project):
        assert (await tools.sprint_current())["status"] == "active"

    async def test_sprint_list_status_is_the_enum_value(self, test_project):
        await tools.sprint_current()
        statuses = {s["status"] for s in (await tools.sprint_list())["sprints"]}
        assert statuses and all(s == s.lower() for s in statuses)

    async def test_sprint_close_status_is_the_enum_value(self, test_project):
        await tools.sprint_current()
        closed = await tools.sprint_close()
        assert closed["status"] == closed["status"].lower()

    async def test_ritual_trigger_is_the_enum_value(self, test_project):
        from app.enums import RitualTrigger
        from app.schemas.ritual import RitualCreate
        from app.services.ritual_service import RitualService
        await RitualService().create(
            RitualCreate(name="close-gate", prompt="?",
                         trigger=RitualTrigger.TICKET_CLOSE),
            test_project.id,
        )
        rituals = (await tools.ritual_list())["rituals"]
        assert rituals[0]["trigger"] == "ticket_close"
        assert rituals[0]["approval_mode"] == "auto"

    async def test_matches_what_an_http_client_sees(self, test_project, test_user,
                                                    client, auth_headers):
        """The actual contract: same field, same value, both transports."""
        from app.enums import RitualTrigger
        from app.schemas.ritual import RitualCreate
        from app.services.ritual_service import RitualService
        await RitualService().create(
            RitualCreate(name="parity", prompt="?",
                         trigger=RitualTrigger.TICKET_CLAIM),
            test_project.id,
        )

        via_tool = (await tools.ritual_list())["rituals"][0]["trigger"]
        resp = await client.get(
            f"/api/projects/{test_project.id}/rituals", headers=auth_headers,
        )
        via_http = resp.json()[0]["trigger"]

        assert via_tool == via_http == "ticket_claim"



class TestNoLeakedEnumNames:
    """Sweep every read tool's output for leaked enum NAMES.

    Enum-valued fields must reach callers as the enum VALUE ("backlog"),
    the way every HTTP client sees them. An Oxyde row dumped directly
    yields the NAME ("BACKLOG") instead -- which is why the api layer
    returns response schemas (ADR-0005). A per-tool
    assertion would only ever cover the tools someone remembered to
    write one for, so this sweeps them all and fails on anything that
    looks like a NAME.
    """

    # Fields whose values are legitimately SHOUTY (keys, uuids, identifiers).
    IGNORE = {
        "key", "identifier", "id", "team_id", "project_id", "sprint_id",
        "project_key", "parent_identifier",  # resolved companions (CHT-1371)
        "parent_id", "assignee_id", "creator_id", "author_id", "document_id",
        "issue_id", "related_issue_id", "label_id", "ritual_id",
    }
    # Keys ignored only at one place in the output, by path suffix: an
    # inbox entry action's HTTP method, typed Literal["POST"] (CHT-1607).
    IGNORE_AT = re.compile(r"\.actions\[\d+\]\.method$")
    # "BACKLOG" (the enum NAME) and "IssueStatus.BACKLOG" (str() of a
    # member -- a third form that reached production once already).
    NAME_LIKE = re.compile(r"^[A-Z][A-Z0-9_]{2,}$|^[A-Za-z]\w*\.[A-Z][A-Z0-9_]*$")

    def _leaks(self, obj, path=""):
        found = []
        if isinstance(obj, dict):
            for k, v in obj.items():
                if k not in self.IGNORE and not self.IGNORE_AT.search(f"{path}.{k}"):
                    found += self._leaks(v, f"{path}.{k}")
        elif isinstance(obj, list):
            for i, v in enumerate(obj):
                found += self._leaks(v, f"{path}[{i}]")
        elif isinstance(obj, str) and self.NAME_LIKE.match(obj):
            found.append((path, obj))
        return found

    async def test_no_tool_leaks_an_enum_name(self, test_project, test_team, test_user):
        from app.enums import RitualTrigger
        from app.schemas.issue import LabelCreate
        from app.schemas.ritual import RitualCreate
        from app.services.ritual_service import RitualService

        await label_service.create_label(LabelCreate(name="sweep"), test_team.id)
        await RitualService().create(
            RitualCreate(name="gate", prompt="?", trigger=RitualTrigger.TICKET_CLOSE),
            test_project.id,
        )
        iss = await tools.issue_create(title="Sweep me", estimate=1)
        blocker = await tools.issue_create(title="Blocker")
        await tools.issue_block(identifier=blocker["identifier"], blocked=iss["identifier"])
        doc = await tools.doc_create(title="Sweep doc", content="x")
        await tools.doc_link(document_id=doc["id"], identifier=iss["identifier"])
        await tools.issue_label(identifier=iss["identifier"], add=["sweep"])
        await tools.issue_update(identifier=iss["identifier"], priority="high", description="edited")
        await tools.doc_update(document_id=doc["id"], content="edited")
        await _seed_inbox_entry(test_user, test_team, iss["id"], "sweep mention")

        outputs = {
            "issue_view": await tools.issue_view(iss["identifier"]),
            "issue_list": await tools.issue_list(),
            "issue_ready": await tools.issue_ready(),
            "issue_relations": await tools.issue_relations(identifier=iss["identifier"]),
            "issue_revisions": await tools.issue_revisions(identifier=iss["identifier"]),
            "issue_revision": await tools.issue_revision(identifier=iss["identifier"], version=1),
            "label_list": await tools.label_list(),
            "doc_list": await tools.doc_list(),
            "doc_view": await tools.doc_view(document_id=doc["id"]),
            "doc_revisions": await tools.doc_revisions(document_id=doc["id"]),
            "doc_revision": await tools.doc_revision(document_id=doc["id"], version=1),
            "sprint_current": await tools.sprint_current(),
            "sprint_list": await tools.sprint_list(),
            "ritual_list": await tools.ritual_list(),
            "ritual_pending": await tools.ritual_pending(identifier=iss["identifier"]),
            "activity_recent": await tools.activity_recent(),
            "project_list": await tools.project_list(),
            "inbox_list": await tools.inbox_list(detail=True),
            "server_info": await tools.server_info(),
            "team_roster": await tools.team_roster(detail=True),
            "team_member": await tools.team_member(who="me"),
            "owner_set": await tools.owner_set(who="me", rule="the sweep", builds=["src"]),
            "owner_list": await tools.owner_list(),
            "owner_for": await tools.owner_for(paths=["src/a.py", "b.py"]),
            "owner_tell": await tools.owner_tell(identifier=iss["identifier"], paths=["src/a.py", "b.py"]),
        }

        # A tool that raised comes back as {"error": ...} and would sweep
        # clean -- so the sweep would report full coverage precisely when
        # it inspected nothing. Assert the calls actually succeeded first
        # (CHT-1354).
        errored = {n: o["error"] for n, o in outputs.items() if isinstance(o, dict) and "error" in o}
        assert not errored, f"tools failed, so the sweep below proves nothing: {errored}"

        leaked = {name: found for name, out in outputs.items() if (found := self._leaks(out))}
        assert not leaked, (
            "tool output contains enum NAMES where values are expected "
            f"(the api function must return its response schema, ADR-0005): {leaked}"
        )



async def _seed_inbox_entry(test_user, test_team, issue_id, title):
    """One unread mention for the sweeps: inbox rows carry an enum (kind)
    and a recipient, so they must be swept like everything else."""
    from app.enums import InboxEntryKind
    from app.oxyde_models.inbox import OxydeInboxEntry

    return await OxydeInboxEntry.objects.create(
        recipient_user_id=test_user.id, kind=InboxEntryKind.MENTION, team_id=test_team.id,
        issue_id=issue_id, title=title, body="@you please look",
    )


class TestNoLeakedInternalFields:
    """No tool may return a field its response schema omits (CHT-1348).

    ``response_model`` does two jobs: it serialises, and it FILTERS the
    payload down to the schema's fields. An in-process caller that dumps
    an ORM row gets neither -- and where the enum-casing half of that is
    cosmetic, this half is not. ``OxydeUser`` carries
    ``hashed_password``, ``is_superuser`` and the agent-scoping columns,
    none of which are on ``UserResponse``; ``OxydeIssue.creator`` and
    ``OxydeRitual.group`` are live relations to rows like that.

    Nothing leaks today -- the issue/doc tools call functions that
    return response models by construction (CHT-1348, ADR-0005).
    This pins that, because the failure would be silent and the blast
    radius is a password hash rather than a lowercase letter.
    """

    FORBIDDEN = (
        "hashed_password", "is_superuser", "parent_user_id", "parent_user",
        "agent_team_id", "agent_project_id", "key_hash", "api_key",
    )

    async def test_no_tool_returns_a_non_schema_field(self, test_project, test_team, test_user):
        import json

        iss = await tools.issue_create(title="Field sweep")
        doc = await tools.doc_create(title="Field sweep doc", content="x")
        await _seed_inbox_entry(test_user, test_team, iss["id"], "field sweep mention")

        outputs = {
            "issue_view": await tools.issue_view(iss["identifier"]),
            "issue_list": await tools.issue_list(),
            "issue_create": iss,
            "issue_ready": await tools.issue_ready(),
            "issue_relations": await tools.issue_relations(identifier=iss["identifier"]),
            "issue_revisions": await tools.issue_revisions(identifier=iss["identifier"]),
            "issue_revision": await tools.issue_revision(identifier=iss["identifier"], version=1),
            "doc_view": await tools.doc_view(document_id=doc["id"]),
            "doc_list": await tools.doc_list(),
            "doc_revisions": await tools.doc_revisions(document_id=doc["id"]),
            "doc_revision": await tools.doc_revision(document_id=doc["id"], version=1),
            "inbox_list": await tools.inbox_list(detail=True),
            "activity_recent": await tools.activity_recent(),
            "project_list": await tools.project_list(),
            "team_roster": await tools.team_roster(detail=True),
            "team_member": await tools.team_member(who="me"),
            "owner_set": await tools.owner_set(who="me", rule="the sweep", builds=["src"]),
            "owner_list": await tools.owner_list(),
            "owner_for": await tools.owner_for(paths=["src/a.py", "b.py"]),
            "owner_tell": await tools.owner_tell(identifier=iss["identifier"], paths=["src/a.py", "b.py"]),
            "profile_update": await tools.profile_update(tagline="Sweeping"),
            "sprint_current": await tools.sprint_current(),
            "sprint_list": await tools.sprint_list(),
            "label_list": await tools.label_list(),
            "ritual_list": await tools.ritual_list(),
            "server_info": await tools.server_info(),
        }

        errored = {n: o["error"] for n, o in outputs.items() if isinstance(o, dict) and "error" in o}
        assert not errored, f"tools failed, so the sweep below proves nothing: {errored}"

        leaked = {}
        for name, out in outputs.items():
            blob = json.dumps(out, default=str)
            hits = [f for f in self.FORBIDDEN if f'"{f}"' in blob]
            if hits:
                leaked[name] = hits
        assert not leaked, f"tool output exposes non-schema fields: {leaked}"
class TestReviewRegressions:
    """Regressions for the oppositional review on PR #262 (CHT-1351)."""

    async def _ritual(self, project_id, name, **kw):
        from app.enums import RitualTrigger
        from app.schemas.ritual import RitualCreate
        from app.services.ritual_service import RitualService
        return await RitualService().create(
            RitualCreate(name=name, prompt=kw.pop("prompt", "?"),
                         trigger=kw.pop("trigger", RitualTrigger.EVERY_SPRINT), **kw),
            project_id,
        )

    # --- C1: sprint tools on a project whose first sprint was never created ---

    async def test_sprint_tools_work_on_a_project_with_no_sprint_yet(self, test_project):
        """Previously every sprint tool errored here while the same call
        over stdio silently created the sprint. The old test suite hid
        this by calling sprint_current() first."""
        iss = await tools.issue_create(title="Needs scheduling")

        result = await tools.sprint_add(identifiers=[iss["identifier"]])

        assert "error" not in result
        assert result["updated"] == [iss["identifier"]]

    async def test_sprint_transactions_on_a_fresh_project(self, test_project):
        result = await tools.sprint_transactions()
        assert "error" not in result
        assert result["transactions"] == []

    async def test_sprint_close_on_a_fresh_project(self, test_project):
        result = await tools.sprint_close()
        assert "error" not in result

    # --- C8: sprint reference resolution matches the CLI's ---

    async def test_sprint_resolves_by_bare_number_and_substring(self, test_project):
        await tools.sprint_current()  # materialise "Sprint 1"
        iss = await tools.issue_create(title="Schedulable")

        by_number = await tools.sprint_add(identifiers=[iss["identifier"]], sprint="1")
        assert "error" not in by_number

        # "Sprint" alone matches both Sprint 1 and Sprint 2, and ambiguity
        # must refuse rather than silently pick -- same as the CLI.
        ambiguous = await tools.sprint_add(identifiers=[iss["identifier"]], sprint="Sprint")
        assert "error" in ambiguous
        assert "Ambiguous" in str(ambiguous["error"])

        by_substring = await tools.sprint_add(identifiers=[iss["identifier"]], sprint="rint 1")
        assert "error" not in by_substring

    async def test_unknown_sprint_names_the_real_ones(self, test_project):
        await tools.sprint_current()
        result = await tools.sprint_add(identifiers=["X-1"], sprint="nope")
        assert "error" in result
        assert "Sprint 1" in str(result["error"])

    # --- C3: a successful close must not read as "still blocked" ---

    async def test_sprint_close_reports_the_newly_active_sprint(self, test_project):
        from app.schemas.sprint import SprintUpdate
        from app.services.sprint_service import SprintService

        cur = await tools.sprint_current()
        svc = SprintService()
        await svc.update(await svc.get_by_id(cur["id"]), SprintUpdate(budget=1))
        for title in ("A", "B"):
            i = await tools.issue_create(title=title, estimate=1)
            await tools.issue_update(identifier=i["identifier"], status="done")

        assert (await tools.sprint_current())["in_arrears"] is True

        closed = await tools.sprint_close()

        # The closed sprint keeps its history...
        assert closed["in_arrears"] is True
        # ...but the caller's real question is answered separately.
        assert closed["now_active"] is not None
        assert closed["now_active"]["in_arrears"] is False
        assert closed["now_active"]["id"] != closed["id"]

    # --- C12: ritual_pending(identifier=...) needs no project scoping ---

    async def test_ritual_pending_for_a_ticket_needs_no_project_context(self, test_project):
        from app.enums import RitualTrigger
        await self._ritual(test_project.id, "close-gate", trigger=RitualTrigger.TICKET_CLOSE)
        iss = await tools.issue_create(title="Gated")

        result = await tools.ritual_pending(identifier=iss["identifier"])

        assert "error" not in result
        assert result["scope"] == "ticket"

    # --- ritual_complete had no backend behavioural test at all ---

    async def test_ritual_complete_clears_a_gate_sprint_ritual(self, test_project):
        from app.enums import ApprovalMode
        await self._ritual(test_project.id, "signoff", approval_mode=ApprovalMode.GATE)
        await tools.sprint_current()
        await tools.sprint_close()

        assert (await tools.ritual_pending())["in_limbo"] is True

        result = await tools.ritual_complete(ritual="signoff", note="signed")

        assert "error" not in result
        assert result["scope"] == "sprint"
        assert result["still_in_limbo"] is False

    async def test_ritual_claim(self, test_project):
        await self._ritual(test_project.id, "retro")
        await tools.sprint_current()
        await tools.sprint_close()
        got = await tools.ritual_claim(ritual="retro")
        assert got["claim"]["user"]["name"] == "Test User"
        [row] = (await tools.ritual_pending())["pending_rituals"]
        assert row["claim"]["user_id"] == got["claim"]["user_id"]
        assert await tools.ritual_claim(ritual="retro", release=True) == {"ritual": "retro", "released": True}
        [row] = (await tools.ritual_pending())["pending_rituals"]
        assert row["claim"] is None

    async def test_an_answer_says_the_ticket_did_not_move(self, test_project, monkeypatch):
        """`warnings` is at the top of the result, once (CHT-2425)."""
        from app.enums import RitualTrigger

        async def fails(*args, **kwargs):
            raise RuntimeError("down")

        await self._ritual(test_project.id, "close-gate", trigger=RitualTrigger.TICKET_CLOSE)
        iss = await tools.issue_create(title="Held")
        assert "error" in await tools.issue_update(iss["identifier"], status="done")
        monkeypatch.setattr(waiting_move, "apply", fails)
        result = await tools.ritual_attest(ritual="close-gate", note="Done.", identifier=iss["identifier"])
        assert f"{iss['identifier']} was not closed" in result["warnings"][0]
        assert "warnings" not in result["attestation"]

    @pytest.mark.parametrize("failures, held", [(1, False), (99, True)])
    async def test_an_answer_says_the_sprint_is_held_only_while_it_is(
        self, test_project, monkeypatch, failures, held,
    ):
        """Reading the limbo status after the answer tries again (CHT-2426)."""
        from app.services import sprint_rotation

        await self._ritual(test_project.id, "retro")
        await tools.sprint_current()
        await tools.sprint_close()
        finish, calls = sprint_rotation.finish_limbo, []

        async def fails_at_first(sprint):
            calls.append(sprint.id)
            if len(calls) <= failures:
                raise RuntimeError("down")
            return await finish(sprint)

        monkeypatch.setattr(sprint_rotation, "finish_limbo", fails_at_first)
        result = await tools.ritual_attest(ritual="retro", note="Written.")
        assert result["still_in_limbo"] is held
        assert ("warnings" in result) is held
        assert "warnings" not in result["attestation"]

    async def test_ritual_complete_dispatches_to_the_ticket_branch(self, test_project):
        """The _trigger_of dispatch, whose own docstring warns the failure
        is silent and surfaces as an unrelated 'not in limbo' error."""
        from app.enums import ApprovalMode, RitualTrigger
        await self._ritual(test_project.id, "close-signoff",
                           trigger=RitualTrigger.TICKET_CLOSE,
                           approval_mode=ApprovalMode.GATE)
        iss = await tools.issue_create(title="Gate-closed")

        result = await tools.ritual_complete(
            ritual="close-signoff", note="signed", identifier=iss["identifier"],
        )

        assert "error" not in result
        assert result["scope"] == "ticket"
        assert result["identifier"] == iss["identifier"]

    async def test_ritual_complete_ticket_ritual_without_identifier(self, test_project):
        from app.enums import ApprovalMode, RitualTrigger
        await self._ritual(test_project.id, "needs-ticket",
                           trigger=RitualTrigger.TICKET_CLOSE,
                           approval_mode=ApprovalMode.GATE)
        result = await tools.ritual_complete(ritual="needs-ticket", note="x")
        assert "error" in result
        assert "identifier" in str(result["error"])

    # --- CHT-1606: ritual_reject ---

    async def test_ritual_reject_sends_a_review_back_with_its_reason(self, test_project):
        from app.enums import ApprovalMode, RitualTrigger
        await self._ritual(test_project.id, "code-review",
                           trigger=RitualTrigger.TICKET_CLOSE,
                           approval_mode=ApprovalMode.REVIEW)
        iss = await tools.issue_create(title="Reviewed")
        attested = await tools.ritual_attest(ritual="code-review", note="looks fine", identifier=iss["identifier"])
        assert "error" not in attested, attested

        result = await tools.ritual_reject(ritual="code-review", identifier=iss["identifier"], note=" No tests ")

        assert "error" not in result, result
        assert result["scope"] == "ticket"
        rejection = result["rejection"]
        assert rejection["note"] == "No tests"
        assert rejection["approval_mode"] == "review"
        assert rejection["attestation_note"] == "looks fine"
        assert "hashed_password" not in str(result)

        pending = await tools.ritual_pending(identifier=iss["identifier"])
        [row] = pending["pending_rituals"]
        assert row["attestation"] is None
        assert row["last_rejection"]["note"] == "No tests"
        assert pending["unattested"] == ["code-review"]

        again = await tools.ritual_reject(ritual="code-review", identifier=iss["identifier"], note="again")
        assert "error" in again
        assert "Already rejected" in str(again["error"])

    @pytest.mark.asks_by_hand("its rows are written by hand")
    async def test_ritual_reject_refuses_an_agent_key(self, test_team, test_project):
        """The same 403 as REST: an agent cannot send a review back, even
        one attested by someone else (PR #353 review finding 11)."""
        from app.enums import ApprovalMode, RitualTrigger
        from app.oxyde_models.user import OxydeUser
        from app.utils.security import get_password_hash

        await self._ritual(test_project.id, "code-review",
                           trigger=RitualTrigger.TICKET_CLOSE,
                           approval_mode=ApprovalMode.REVIEW)
        iss = await tools.issue_create(title="Reviewed")
        assert "error" not in await tools.ritual_attest(
            ritual="code-review", note="looks fine", identifier=iss["identifier"],
        )
        agent = await OxydeUser.objects.create(
            email="team-agent-reject@example.com", hashed_password=get_password_hash("x"),
            name="Team Agent", is_agent=True, agent_team_id=test_team.id,
        )
        # Even as a team owner: the admin check passes, the agent check refuses.
        from app.enums import TeamRole
        from app.oxyde_models.team import OxydeTeamMember
        await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=agent.id, role=TeamRole.OWNER)
        token = bind(api_key_principal(agent))
        try:
            result = await tools.ritual_reject(
                ritual="code-review", identifier=iss["identifier"], note="no", project=test_project.id,
            )
        finally:
            unbind(token)
        assert "error" in result
        assert "Agents cannot reject" in str(result["error"])
        pending = await tools.ritual_pending(identifier=iss["identifier"])
        [row] = pending["pending_rituals"]
        assert row["attestation"] is not None
        assert row["last_rejection"] is None

    async def test_ritual_reject_needs_a_reason_and_a_ticket_ritual(self, test_project):
        from app.enums import ApprovalMode
        await self._ritual(test_project.id, "retro", approval_mode=ApprovalMode.REVIEW)
        iss = await tools.issue_create(title="Any")
        blank = await tools.ritual_reject(ritual="retro", identifier=iss["identifier"], note="  ")
        assert "reason" in str(blank["error"])
        sprint = await tools.ritual_reject(ritual="retro", identifier=iss["identifier"], note="why")
        assert "close/claim" in str(sprint["error"])

    # --- C6: gate rituals refuse attestation; the docstring now says so ---

    async def test_attesting_a_gate_ritual_is_refused(self, test_project):
        from app.enums import ApprovalMode
        await self._ritual(test_project.id, "gate-only", approval_mode=ApprovalMode.GATE)
        await tools.sprint_current()
        await tools.sprint_close()

        result = await tools.ritual_attest(ritual="gate-only", note="nope")

        assert "error" in result



class TestOutputMatchesResponseSchema:
    """Every entity a tool returns must have the SHAPE of its response
    schema -- no field the schema drops.

    TestNoLeakedInternalFields is a name blocklist, which can only catch
    leaks someone thought to list. It names ``OxydeRitual.group`` in its
    own docstring and cannot actually catch it: having ``list_rituals``
    return raw rows again ships the entire joined group row, and every FORBIDDEN
    string is absent, so the sweep stays green (CHT-1354).

    Deriving the expectation from the schema instead catches any dropped
    field, including ones that do not exist yet. Fields a tool adds on
    purpose are declared per-tool, so the additions stay deliberate
    rather than becoming a hole.
    """

    # tool -> (path to the entity list/object, schema, deliberately-added keys)
    CASES = {
        "ritual_list": ("rituals", "RitualResponse", set()),
        "label_list": ("labels", "LabelResponse", set()),
        "sprint_list": ("sprints", "SprintResponse",
                        {"in_arrears", "arrears_by", "points_remaining",
                         "budget_follows_default"}),
        "issue_relations": ("relations", "IssueRelationResponse", set()),
    }

    def _schema(self, name):
        from app.schemas import issue as issue_schemas
        from app.schemas import ritual as ritual_schemas
        from app.schemas import sprint as sprint_schemas
        for mod in (ritual_schemas, issue_schemas, sprint_schemas):
            if hasattr(mod, name):
                return getattr(mod, name)
        raise AssertionError(f"schema {name} not found")

    async def test_tool_output_has_no_field_its_schema_drops(self, test_project, test_team):
        from app.enums import RitualTrigger
        from app.schemas.issue import LabelCreate
        from app.schemas.ritual import RitualCreate, RitualGroupCreate
        from app.services.ritual_service import RitualService

        # A ritual IN A GROUP, so the `group` relation is populated -- an
        # unjoined null would make this pass for the wrong reason.
        svc = RitualService()
        group = await svc.create_group(RitualGroupCreate(name="grp"), test_project.id)
        await svc.create(
            RitualCreate(name="grouped", prompt="?", trigger=RitualTrigger.TICKET_CLOSE,
                         group_id=group.id),
            test_project.id,
        )
        await label_service.create_label(LabelCreate(name="shape"), test_team.id)
        await tools.sprint_current()
        a = await tools.issue_create(title="Shape A")
        b = await tools.issue_create(title="Shape B")
        await tools.issue_block(identifier=a["identifier"], blocked=b["identifier"])

        outputs = {
            "ritual_list": await tools.ritual_list(),
            "label_list": await tools.label_list(),
            "sprint_list": await tools.sprint_list(),
            "issue_relations": await tools.issue_relations(identifier=a["identifier"]),
        }

        errored = {n: o["error"] for n, o in outputs.items() if "error" in o}
        assert not errored, f"tools failed, so this proves nothing: {errored}"

        problems = {}
        for tool, (key, schema_name, extra) in self.CASES.items():
            allowed = set(self._schema(schema_name).model_fields) | extra
            entities = outputs[tool][key]
            assert entities, f"{tool} returned nothing; the check would be vacuous"
            for ent in entities:
                if surplus := set(ent) - allowed:
                    problems.setdefault(tool, set()).update(surplus)

        assert not problems, (
            "tool output carries fields its response schema drops -- the api "
            f"function must return its response schema (ADR-0005): {problems}"
        )



class TestSweepCoverage:
    """The output sweeps must account for every tool in ALL_TOOLS.

    The sweeps enumerate the tools they call by hand. That list sat next
    to a 30-entry ALL_TOOLS and had drifted to 13, silently omitting the
    very tools that still dumped raw ORM rows (CHT-1354) -- the same
    failure mode TestNoLeakedEnumNames's own docstring warns about for
    per-tool assertions.

    This does not call the missing tools; it forces the omission to be
    explicit and justified, so adding a tool means deciding whether it is
    swept rather than forgetting.
    """

    # Write tools with side effects the sweeps don't want, or tools whose
    # output is already covered via another tool's result.
    NOT_SWEPT = {
        # mutations -- swept indirectly via the read tools that show them
        "issue_create", "issue_update", "issue_comment", "issue_attach", "issue_start",
        "issue_block", "issue_unblock", "issue_label",
        "issue_move",  # its output is IssueMoveResponse, identifiers and notes only; TestIssueMoveTool
        "doc_create", "doc_update", "doc_link", "doc_unlink",
        "sprint_add", "sprint_remove", "sprint_close",
        "ritual_claim", "ritual_attest", "ritual_complete", "ritual_reject",
        "inbox_mark_read", "inbox_mark_all_read",  # swept via inbox_list
        "pace_set",  # test_pace.py; its output is PaceList, with no enum in it
        "quota_report",  # test_quota.py; its output is QuotaStatus, with no enum in it
        "profile_update",  # swept via team_member, and for fields in TestNoLeakedInternalFields
        # read tools whose shape is asserted in their own tests
        "issue_view", "sprint_transactions",
        "room",  # test_mcp_room.py; it picks each field by hand: names, times and what was said
    }

    def test_every_tool_is_swept_or_explicitly_excluded(self):
        import re

        from app.mcp_server.tools import ALL_TOOLS

        source = pathlib.Path(__file__).read_text()
        swept = set(re.findall(r'"(\w+)": await tools\.(?:\w+)\(', source))
        swept |= set(re.findall(r'"(\w+)": (?:await )?tools\.\w+', source))

        all_names = {t.__name__ for t in ALL_TOOLS}
        unaccounted = all_names - swept - self.NOT_SWEPT

        assert not unaccounted, (
            "these tools are neither swept for leaked enum names / internal "
            "fields nor listed in NOT_SWEPT -- add them to a sweep, or to "
            f"NOT_SWEPT with a reason: {sorted(unaccounted)}"
        )

    def test_not_swept_list_has_no_stale_entries(self):
        from app.mcp_server.tools import ALL_TOOLS

        all_names = {t.__name__ for t in ALL_TOOLS}
        stale = self.NOT_SWEPT - all_names
        assert not stale, f"NOT_SWEPT names tools that no longer exist: {sorted(stale)}"



class TestActivityRecentExplicitProject:
    async def test_activity_recent_explicit_project(self, test_project):
        await tools.issue_create(title="For activity")
        result = await tools.activity_recent(project=test_project.key)
        assert "error" not in result
        assert len(result["activities"]) >= 1


class TestProjectList:
    async def test_lists_team_projects(self, test_project):
        result = await tools.project_list()
        assert "error" not in result
        ids = {p["id"] for p in result["projects"]}
        assert test_project.id in ids
        # Serialized via ProjectResponse -- id/key/name/issue_count present.
        me = next(p for p in result["projects"] if p["id"] == test_project.id)
        assert me["key"] == test_project.key
        assert me["name"] == test_project.name
        assert "issue_count" in me

    async def test_explicit_team(self, test_team, test_project):
        result = await tools.project_list(team=test_team.key)
        assert "error" not in result
        assert any(p["id"] == test_project.id for p in result["projects"])

    async def test_unknown_team_is_error(self, test_project):
        result = await tools.project_list(team="no-such-team")
        assert "error" in result

    async def test_empty_team_returns_empty_list(self, db, test_user, test_team):
        # A team the user belongs to but which has no projects -> a clean
        # empty list, not an error (mirrors the CLI's empty-list branch).
        from app.enums import TeamRole
        from app.oxyde_models.team import OxydeTeam, OxydeTeamMember

        empty_team = await OxydeTeam.objects.create(name="Empty Team", key="EMPTY")
        await OxydeTeamMember.objects.create(
            team_id=empty_team.id, user_id=test_user.id, role=TeamRole.MEMBER
        )
        result = await tools.project_list(team=empty_team.key)
        assert result == {"projects": [], "count": 0, "truncated": False}

    async def test_team_scoped_agent_sees_its_team(self, db, test_team, test_project):
        from app.oxyde_models.user import OxydeUser
        from app.utils.security import get_password_hash

        agent = await OxydeUser.objects.create(
            email="team-agent-projlist@example.com",
            hashed_password=get_password_hash("x"),
            name="Team Agent",
            is_agent=True,
            agent_team_id=test_team.id,
        )
        token = bind(api_key_principal(agent))
        try:
            result = await tools.project_list()
            assert "error" not in result
            assert any(p["id"] == test_project.id for p in result["projects"])
        finally:
            unbind(token)

    async def test_project_scoped_agent_sees_only_its_project(self, db, test_team, test_project):
        # project_list is the team's directory: a project-scoped agent gets
        # its team's list confined to its own project, so a key or name
        # resolves; its sibling projects stay invisible (CHT-1780). Before,
        # it (the shape agent_service creates) saw every project.
        from app.oxyde_models.project import OxydeProject
        from app.oxyde_models.user import OxydeUser
        from app.utils.security import get_password_hash

        sibling = await OxydeProject.objects.create(name="Sibling", key="SIBL", team_id=test_team.id)
        agent = await OxydeUser.objects.create(
            email="project-agent-projlist@example.com",
            hashed_password=get_password_hash("x"),
            name="Project Agent",
            is_agent=True,
            agent_project_id=test_project.id,
            agent_team_id=test_team.id,
        )
        token = bind(api_key_principal(agent))
        try:
            result = await tools.project_list()
            assert "error" not in result, result
            assert [p["id"] for p in result["projects"]] == [test_project.id]
            assert sibling.id not in {p["id"] for p in result["projects"]}
            assert "error" not in await tools.project_list(team=test_team.key)
            other = await tools.project_list(team="no-such-team")
            assert other["error"]["error_code"] == "tool_input"
        finally:
            unbind(token)


class TestDocViewFuzzyMatch:
    async def test_fuzzy_match_by_title(self, test_team):
        created = await tools.doc_create(title="Unique Fuzzy Title", is_global=True)
        result = await tools.doc_view("Unique Fuzzy Title")
        assert result["id"] == created["id"]

    async def test_fuzzy_match_by_id_prefix(self, test_team):
        created = await tools.doc_create(title="Prefix match doc", is_global=True)
        result = await tools.doc_view(created["id"][:8])
        assert result["id"] == created["id"]

    async def test_fuzzy_match_skips_non_matching_docs(self, test_team):
        await tools.doc_create(title="Not this one", is_global=True)
        created = await tools.doc_create(title="This one matches", is_global=True)
        result = await tools.doc_view("This one matches")
        assert result["id"] == created["id"]

    async def test_no_match_is_error(self, test_team):
        result = await tools.doc_view("no-such-document-anywhere")
        assert "error" in result

    async def test_ambiguous_match_is_error(self, test_team):
        await tools.doc_create(title="Dup Title Doc", is_global=True)
        await tools.doc_create(title="Dup Title Doc", is_global=True)
        result = await tools.doc_view("Dup Title Doc")
        assert "error" in result
        assert "Ambiguous document title" in result["error"]["message"]


class TestIssueTypeAliases:
    async def test_alias_is_resolved(self, test_project):
        result = await tools.issue_create(title="Aliased type", issue_type="feat")
        assert result["issue_type"] == "feature"


class TestTeamIdForProjectHelper:
    async def test_missing_project_errors(self, test_user):
        with pytest.raises(tools.ToolContextError, match="Project not found"):
            await tools._team_id_for_project(test_user, "no-such-project-id")


class TestResolveDocumentIdAgentBranches:
    async def test_team_scoped_agent_fuzzy_match(self, db, test_team):
        from app.oxyde_models.user import OxydeUser
        from app.utils.security import get_password_hash

        agent = await OxydeUser.objects.create(
            email="team-agent-doc@example.com",
            hashed_password=get_password_hash("x"),
            name="Team Agent",
            is_agent=True,
            agent_team_id=test_team.id,
        )
        token = bind(api_key_principal(agent))
        try:
            # Agent-created docs require an emoji icon (CHT-631, enforced
            # in app.api.documents.create_document, unrelated to this
            # fuzzy-match test -- just satisfying it).
            created = await tools.doc_create(title="Agent-visible doc", is_global=True, icon="🤖")
            assert "error" not in created
            resolved = await tools._resolve_document_id(agent, "Agent-visible doc")
            assert resolved == created["id"]
        finally:
            unbind(token)

    async def test_project_scoped_agent_fuzzy_match(self, db, test_project):
        from app.oxyde_models.user import OxydeUser
        from app.schemas.document import DocumentCreate
        from app.services.document_service import DocumentService
        from app.utils.security import get_password_hash

        agent = await OxydeUser.objects.create(
            email="project-agent-doc@example.com",
            hashed_password=get_password_hash("x"),
            name="Project Agent",
            is_agent=True,
            agent_project_id=test_project.id,
            agent_team_id=test_project.team_id,
        )
        # Created directly via the service, not the doc_create tool:
        # app.api.documents.create_document gates on can_read_team_data,
        # which a purely project-scoped agent (no agent_team_id) never
        # passes -- a separate, pre-existing REST access-check gap outside
        # CHT-1266's scope (filed as a follow-up). This test is only about
        # _resolve_document_id's fuzzy match, not doc_create's access rules.
        created = await DocumentService().create(
            DocumentCreate(title="Project-agent-visible doc", project_id=test_project.id),
            test_project.team_id,
            agent.id,
        )
        resolved = await tools._resolve_document_id(agent, "Project-agent-visible doc")
        assert resolved == created.id


class TestBoundaryUnexpectedException:
    async def test_unexpected_exception_is_reported_not_raised(self, test_project, monkeypatch):
        async def _boom(*args, **kwargs):
            raise RuntimeError("kaboom")

        import app.api.issues as issues_api
        monkeypatch.setattr(issues_api, "list_issues", _boom)
        result = await tools.issue_list()
        assert "error" in result
        assert "kaboom" in result["error"]["message"]


class TestCompactListing:
    """List tools return a compact projection plus count/truncated (CHT-1370).

    The full response schema is what a row IS (ADR-0005); a list is what a
    model needs to SEE. issue_list at limit=200 used to be ~500 KB of
    descriptions and UUIDs. These pin the projection, the `detail` escape
    hatch, the limit+1 truncation probe, the activity preview, the
    issue_view comment cap, and a payload-size budget.
    """

    async def test_issue_rows_are_exactly_the_compact_fields(self, test_project, test_team):
        from app.schemas.issue import LabelCreate
        label = await label_service.create_label(LabelCreate(name="compact"), test_team.id)
        created = await tools.issue_create(title="Compact me", description="x" * 3000)
        await tools.issue_label(identifier=created["identifier"], add=["compact"])

        result = await tools.issue_list()
        assert result["count"] == 1 and result["truncated"] is False
        row = result["issues"][0]
        assert set(row) == set(tools.COMPACT_ISSUE_FIELDS)
        assert row["labels"] == ["compact"]
        assert "description" not in row and "id" not in row
        assert label.id  # label exists; only its name travels

    async def test_detail_returns_full_schema_rows(self, test_project):
        from app.schemas.issue import IssueResponse
        await tools.issue_create(title="Full row", description="body")
        row = (await tools.issue_list(detail=True))["issues"][0]
        assert set(row) == set(IssueResponse.model_fields)
        assert row["description"] == "body"

    async def test_truncated_flag_uses_limit_plus_one(self, test_project):
        for i in range(3):
            await tools.issue_create(title=f"T{i}")
        two = await tools.issue_list(limit=2)
        assert two["count"] == 2 and two["truncated"] is True
        three = await tools.issue_list(limit=3)
        assert three["count"] == 3 and three["truncated"] is False

    async def test_issue_ready_doc_list_project_list_share_the_envelope(self, test_project, test_team):
        await tools.issue_create(title="Ready", status="todo")
        await tools.doc_create(title="Doc", content="c" * 2000)
        ready = await tools.issue_ready()
        docs = await tools.doc_list()
        projects = await tools.project_list()
        for res, key, fields in (
            (ready, "issues", tools.COMPACT_ISSUE_FIELDS),
            (docs, "documents", tools.COMPACT_DOCUMENT_FIELDS),
            (projects, "projects", tools.COMPACT_PROJECT_FIELDS),
        ):
            assert set(res) == {key, "count", "truncated"}, key
            assert res["count"] == len(res[key]) >= 1, key
            assert all(set(r) == set(fields) for r in res[key]), key
        assert "content" not in docs["documents"][0]

    async def test_activity_values_are_previewed(self, test_project):
        created = await tools.issue_create(title="Edited", description="o" * 1000)
        await tools.issue_update(created["identifier"], description="n" * 1000)
        rows = (await tools.activity_recent())["activities"]
        edit = next(r for r in rows if r["field_name"] == "description")
        assert edit["old_value"] == "o" * 200 + "...(+800 chars)"
        assert edit["new_value"] == "n" * 200 + "...(+800 chars)"

    async def test_issue_view_caps_comments_and_compacts_sub_issues(self, test_project):
        parent = await tools.issue_create(title="Parent")
        await tools.issue_create(title="Child", parent=parent["identifier"], description="d" * 500)
        for i in range(tools.ISSUE_VIEW_COMMENT_CAP + 5):
            await tools.issue_comment(parent["identifier"], content=f"c{i}")
        view = await tools.issue_view(parent["identifier"])
        assert view["comment_count"] == tools.ISSUE_VIEW_COMMENT_CAP + 5
        assert len(view["comments"]) == tools.ISSUE_VIEW_COMMENT_CAP
        assert view["comments"][-1]["content"] == f"c{tools.ISSUE_VIEW_COMMENT_CAP + 4}"  # newest kept
        # The issue itself keeps the detail shape; only sub-issues are compact.
        assert "description" in view and "id" in view
        assert view["sub_issue_count"] == 1
        assert set(view["sub_issues"][0]) == set(tools.COMPACT_ISSUE_FIELDS)

    async def test_issue_view_counts_past_the_rest_default_page(self, test_project):
        """The REST comments route defaults to the OLDEST 100. issue_view must
        fetch past that or "newest 20 of comment_count" is silently wrong
        above 100 comments (review of CHT-1370)."""
        iss = await tools.issue_create(title="Chatty")
        for i in range(105):
            await tools.issue_comment(iss["identifier"], content=f"c{i}")
        view = await tools.issue_view(iss["identifier"])
        assert view["comment_count"] == 105
        assert [c["content"] for c in view["comments"]][-1] == "c104"
        assert len(view["comments"]) == tools.ISSUE_VIEW_COMMENT_CAP

    async def test_every_comment_of_a_long_ticket_can_be_read(self, test_project):
        """Only the newest 20 could be (CHT-2754)."""
        iss = await tools.issue_create(title="Chatty", description="Long.")
        for i in range(45):
            await tools.issue_comment(iss["identifier"], content=f"c{i}")
        page = await tools.issue_view(iss["identifier"])
        read, pages = page["comments"], 1
        while page["earlier_comments"]:
            page = await tools.issue_view(iss["identifier"], before=page["comments"][0]["created_at"])
            # Without the rest of the ticket, which would come again each time.
            assert set(page) == {"identifier", "comment_count", "earlier_comments", "comments"}
            assert page["comment_count"] == 45
            read, pages = page["comments"] + read, pages + 1
        assert [c["content"] for c in read] == [f"c{i}" for i in range(45)]
        assert pages == 3
        assert (await tools.issue_view(iss["identifier"], before=read[0]["created_at"]))["comments"] == []

    async def test_before_must_be_a_time(self, test_project):
        iss = await tools.issue_create(title="Chatty")
        refused = await tools.issue_view(iss["identifier"], before="the start")
        assert refused["error"]["error_code"] == "tool_input" and "created_at" in refused["error"]["message"]

    async def test_python_sorted_keys_probe_by_offset(self, test_project):
        """priority/status are re-sorted in Python after SQL LIMIT; the page
        must be the same rows as before the truncation probe existed."""
        from app.services.issue_lists import _SORT_PYTHON_KEYS
        assert set(tools.OFFSET_PROBE_SORT_KEYS) == set(_SORT_PYTHON_KEYS), (
            "OFFSET_PROBE_SORT_KEYS must name exactly the service's Python-sorted keys"
        )
        a = await tools.issue_create(title="A", priority="low")
        b = await tools.issue_create(title="B", priority="urgent")
        c = await tools.issue_create(title="C", priority="low")
        result = await tools.issue_list(limit=2, sort_by="priority")
        # The page is the newest two by created_at (B, C) re-sorted by
        # priority -- exactly what it was before the probe existed. An
        # over-fetch of 3 would have let the re-sort push A onto the page.
        page = {r["identifier"] for r in result["issues"]}
        assert page == {b["identifier"], c["identifier"]} and a["identifier"] not in page
        assert result["truncated"] is True
        full = await tools.issue_list(limit=3, sort_by="priority")
        assert full["count"] == 3 and full["truncated"] is False

    async def test_activity_probe_at_tool_maximum(self, test_project):
        """No route cap on activities, so limit=200 still probes 201."""
        iss = await tools.issue_create(title="Busy")
        for i in range(3):
            await tools.issue_comment(iss["identifier"], content=f"x{i}")
        result = await tools.activity_recent(limit=200)
        assert result["truncated"] is False and result["count"] >= 4

    async def test_fifty_verbose_issues_fit_a_model_context(self, test_project):
        """The number in CHT-1370: 50 issues with 5 KB descriptions must list
        in well under 40 KB. Full rows would be ~260 KB."""
        import json
        for i in range(50):
            await tools.issue_create(title=f"Verbose {i}", description="v" * 5000)
        compact = json.dumps(await tools.issue_list(limit=50))
        full = json.dumps(await tools.issue_list(limit=50, detail=True))
        assert len(compact) < 40_000, len(compact)
        assert len(full) > 250_000, len(full)


class TestResolvedCompanions:
    """UUID foreign keys travel with resolved names (CHT-1371), so a row's
    output is usable as the next call's input on this surface, where every
    tool addresses assignees/sprints/parents/projects by name or identifier."""

    async def test_compact_rows_carry_names_not_uuids(self, test_project, test_user):
        await tools.sprint_current()
        parent = await tools.issue_create(title="Epic-ish", issue_type="epic")
        child = await tools.issue_create(title="Child", parent=parent["identifier"])
        await tools.issue_update(child["identifier"], assignee="me")
        await tools.sprint_add(identifiers=[child["identifier"]])

        row = next(r for r in (await tools.issue_list())["issues"] if r["identifier"] == child["identifier"])
        assert row["assignee_name"] == test_user.name
        assert row["parent_identifier"] == parent["identifier"]
        assert row["sprint_name"] == (await tools.sprint_current())["name"]
        assert "assignee_id" not in row and "parent_id" not in row and "sprint_id" not in row

    async def test_detail_rows_carry_both(self, test_project, test_user):
        parent = await tools.issue_create(title="P")
        child = await tools.issue_create(title="C", parent=parent["identifier"])
        full = await tools.issue_view(child["identifier"])
        assert full["parent_id"] == parent["id"]
        assert full["parent_identifier"] == parent["identifier"]
        assert full["project_key"] == test_project.key
        assert full["assignee_name"] is None and full["sprint_name"] is None

    async def test_doc_view_linked_issues_carry_companions(self, test_project, test_user):
        """get_document_issues built IssueResponse by hand and missed the
        companions (PR #268 review); now it uses the shared builder."""
        parent = await tools.issue_create(title="P3")
        child = await tools.issue_create(title="C3", parent=parent["identifier"])
        await tools.issue_update(child["identifier"], assignee="me")
        doc = await tools.doc_create(title="Linked", content="x")
        await tools.doc_link(document_id=doc["id"], identifier=child["identifier"])
        linked = (await tools.doc_view(document_id=doc["id"]))["linked_issues"]
        assert linked[0]["parent_identifier"] == parent["identifier"]
        assert linked[0]["assignee_name"] == test_user.name
        assert linked[0]["project_key"] == test_project.key
        assert "lease_expires_at" in linked[0]  # the hand-rolled copy had dropped it

    # No dangling-FK test: issues.assignee_id/sprint_id/parent_id are real
    # FOREIGN KEY constraints (a write with an unknown id fails at the DB),
    # so the `.get()` -> None path in issues_to_responses is unreachable.

    async def test_sub_issue_rows_name_their_parent(self, test_project):
        parent = await tools.issue_create(title="P2")
        await tools.issue_create(title="C2", parent=parent["identifier"])
        view = await tools.issue_view(parent["identifier"])
        assert view["sub_issues"][0]["parent_identifier"] == parent["identifier"]


class TestErrorEnvelope:
    """One error shape on both transports (CHT-1350, ADR-0006):
    ``{"error": {"message": str, "error_code"?: str, ...}}``. The stdio
    server's tests pin the same contract from its side."""

    def _check(self, result):
        assert set(result) == {"error"}, result
        err = result["error"]
        assert isinstance(err, dict) and isinstance(err["message"], str) and err["message"]
        return err

    async def test_tool_input_errors(self, test_project):
        err = self._check(await tools.issue_list(all_projects=True, sprint="current"))
        assert err["error_code"] == "tool_input"

    async def test_scope_errors_are_the_callers_to_put_right(self, test_project):
        """scope.py's resolvers raise ToolContextError; it must reach the
        shared boundary as a ToolInputError, or every multi-team
        disambiguation prompt on /mcp reads as `unexpected` (PR #271
        review, finding 1)."""
        err = self._check(await tools.sprint_current(project="no-such-project"))
        assert err["error_code"] == "project_not_found"
        assert "not found" in err["message"].lower()
        err = self._check(await tools.sprint_close(sprint="no-such-sprint"))
        assert err["error_code"] == "tool_input"

    async def test_string_http_detail_gets_message_and_status(self, test_project):
        err = self._check(await tools.issue_view("NOPE-1"))
        assert err["http_status"] == 404
        assert "not found" in err["message"].lower()

    async def test_governance_409_keeps_its_structure(self, test_project):
        from app.oxyde_models.sprint import OxydeSprint
        sprint = await tools.sprint_current()
        row = await OxydeSprint.objects.get(id=sprint["id"])
        row.budget = 1
        await row.save(update_fields={"budget"})
        for title in ("A", "B"):
            iss = await tools.issue_create(title=title, estimate=1)
            await tools.issue_update(iss["identifier"], status="done")
        blocked = await tools.issue_create(title="C")
        err = self._check(await tools.issue_update(blocked["identifier"], status="in_progress"))
        assert err["error_code"] == "sprint_in_arrears"
        assert err["arrears_by"] == 1
        assert err["http_status"] == 409

    async def test_unexpected_exception(self, test_project, monkeypatch):
        async def boom(*a, **k):
            raise RuntimeError("kaboom")
        import app.api.issues as issues_api
        monkeypatch.setattr(issues_api, "get_issue_by_identifier", boom)
        err = self._check(await tools.issue_view("CHT-1"))
        assert err["error_code"] == "unexpected"

    async def test_batch_failures_use_the_same_inner_shape(self, test_project):
        await tools.sprint_current()
        result = await tools.sprint_add(identifiers=["NOPE-999"])
        failed = result["failed"][0]
        assert failed["identifier"] == "NOPE-999"
        assert isinstance(failed["error"], dict) and isinstance(failed["error"]["message"], str)
        assert failed["error"]["http_status"] == 404

    async def test_validation_error_matches_the_rest_422_shape(self, test_project):
        """In-process pydantic errors must look exactly like the stdio side's
        rendering of a REST 422: loc/msg only (never the submitted value),
        `<field>: <msg>` message, http_status 422 (PR #268 review)."""
        err = self._check(await tools.issue_create(title="Too big", estimate=99999))
        assert err["error_code"] == "validation_error"
        assert err["http_status"] == 422
        assert err["errors"] == [{"loc": ["estimate"], "msg": "Input should be less than or equal to 100"}]
        assert err["message"] == "estimate: Input should be less than or equal to 100"
        assert "input_value" not in err["message"] and "99999" not in str(err)

    def test_http_list_detail_and_pydantic_agree(self):
        from fastapi import HTTPException
        detail = [{"loc": ["body", "title"], "msg": "field required"}]
        payload = tools._http_error_payload(HTTPException(status_code=422, detail=detail))
        assert payload == {
            "message": "title: field required",
            "error_code": "validation_error",
            "errors": [{"loc": ["body", "title"], "msg": "field required"}],
            "http_status": 422,
        }

    def test_dict_detail_without_message_gets_a_sentence(self):
        from fastapi import HTTPException
        payload = tools._http_error_payload(HTTPException(status_code=409, detail={"arrears_by": 3}))
        assert payload["message"] == "Request failed (HTTP 409)." and payload["arrears_by"] == 3
        coded = tools._http_error_payload(HTTPException(status_code=409, detail={"error_code": "x_y"}))
        assert coded["message"] == "Request failed (x_y)."

    def test_every_structured_api_error_carries_message_and_code(self):
        """The two transports only say the same thing for a governance error
        because the server's detail dict carries its own `message`. Pin that
        every HTTPException(detail={... "error_code": ...}) in app/api does,
        so the fallback sentence above never becomes the live path."""
        import ast, pathlib
        import app.api as api_pkg
        missing = []
        for path in pathlib.Path(api_pkg.__file__).parent.glob("*.py"):
            tree = ast.parse(path.read_text())
            for node in ast.walk(tree):
                if not (isinstance(node, ast.Call) and getattr(node.func, "id", None) == "HTTPException"):
                    continue
                for kw in node.keywords:
                    if kw.arg == "detail" and isinstance(kw.value, ast.Dict):
                        keys = {k.value for k in kw.value.keys if isinstance(k, ast.Constant)}
                        if "error_code" in keys and "message" not in keys:
                            missing.append(f"{path.name}:{node.lineno}")
        assert not missing, f"structured HTTPException details without a message: {missing}"



# A PNG by signature, as the avatar service recognises one (CHT-2045).
_PNG_B64 = __import__("base64").b64encode(b"\x89PNG\r\n\x1a\n" + b"\x00" * 64).decode()


class TestProfileUpdate:
    """profile_update writes the caller's own identity (CHT-1982)."""

    async def test_a_project_agent_finds_a_sibling_projects_agent_by_name(self, test_user, test_team, test_project):
        """team_member finds by name whom team_roster shows the caller,
        a sibling project's agent included (PR #516 review)."""
        from app.oxyde_models.project import OxydeProject
        from app.schemas.agent import AgentCreate
        from app.services.agent_service import AgentService
        from .mcp_principal import acting_as

        sibling = await OxydeProject.objects.create(team_id=test_team.id, name="Sibling", key="SIBR")
        service = AgentService()
        local, _, _ = await service.create(AgentCreate(name="Local"), test_user, test_team.id, project_id=test_project.id)
        await service.create(AgentCreate(name="Deployer"), test_user, test_team.id, project_id=sibling.id)

        with acting_as(local):
            listed = await tools.team_roster()
            found = await tools.team_member(who="Deployer")

        assert "Deployer" in {r["name"] for r in listed["members"]}
        assert found.get("name") == "Deployer", found

    async def test_writes_and_returns_only_the_profile(self, test_user):
        result = await tools.profile_update(bio="I review migrations.", pronouns="they/them")

        assert result == {
            "user_id": test_user.id, "name": test_user.name, "avatar_url": None, "pronouns": "they/them",
            "tagline": None, "bio": "I review migrations.", "is_agent": False,
        }

    async def test_a_blank_name_is_an_envelope_not_a_crash(self):
        result = await tools.profile_update(name="   ")

        assert set(result) == {"error"}
        assert result["error"]["error_code"] != "unexpected", result

    async def test_a_too_long_bio_is_an_envelope(self):
        result = await tools.profile_update(bio="x" * 5000)

        assert set(result) == {"error"} and result["error"]["error_code"] != "unexpected", result

    async def test_an_agent_may_not_take_a_teammates_name(self, agent_user, test_user):
        from .mcp_principal import acting_as

        with acting_as(agent_user):
            result = await tools.profile_update(name=test_user.name)

        assert result["error"]["error_code"] == "name_matches_member", result

    async def test_an_agent_writes_its_own(self, agent_user):
        from .mcp_principal import acting_as

        with acting_as(agent_user):
            result = await tools.profile_update(tagline="Night shift")

        assert result["tagline"] == "Night shift" and result["is_agent"] is True

    async def test_an_app_session_is_refused(self, test_user):
        from app.auth.credentials import CredentialKind, Principal
        from app.enums import HolderVia
        from .mcp_principal import acting_as

        app_session = Principal(
            user=test_user, holder_user_id=test_user.id, kind=CredentialKind.OAUTH_ACCESS, policy_name="write",
            scopes=frozenset({"chaotic:read", "chaotic:write"}), holder_via=HolderVia.APP,
        )
        with acting_as(app_session):
            result = await tools.profile_update(bio="x")
            photo = await tools.profile_update(photo_base64=_PNG_B64)

        assert result["error"]["error_code"] == "app_session_refused", result
        assert photo["error"]["error_code"] == "app_session_refused", photo

    async def test_an_agent_uploads_and_removes_its_own_photo(self, agent_user):
        """photo_base64 / remove_photo (CHT-2045): the hosted server's way
        to set the caller's own picture."""
        import base64
        import hashlib
        from .mcp_principal import acting_as

        with acting_as(agent_user):
            uploaded = await tools.profile_update(photo_base64=_PNG_B64, bio="I sweep migrations.")
            removed = await tools.profile_update(remove_photo=True)

        digest = hashlib.sha256(base64.b64decode(_PNG_B64)).hexdigest()
        assert uploaded["avatar_url"] == f"/api/avatars/{digest}", uploaded
        assert uploaded["bio"] == "I sweep migrations." and uploaded["user_id"] == agent_user.id
        assert removed["avatar_url"] is None, removed

    async def test_a_photo_that_is_not_an_image_is_an_envelope(self):
        result = await tools.profile_update(photo_base64="PHN2Zy8+")  # "<svg/>"

        assert result["error"]["error_code"] == "avatar_not_an_image", result

    async def test_a_path_is_refused_on_the_hosted_server(self):
        result = await tools.profile_update(photo_path="/etc/hostname")

        message = result["error"]["message"]
        assert set(result) == {"error"} and "photo_base64" in message and "content_base64" not in message, result


class TestIssueViewComments:
    async def test_comment_count_and_newest_past_one_page(self, test_issue, monkeypatch):
        """In process, issue_view pages the comments too (CHT-2073)."""
        from chaotic_mcp_tools.tools import issues as issue_tools

        monkeypatch.setattr(issue_tools, "ISSUE_VIEW_FETCH_LIMIT", 3)
        for n in range(7):
            await tools.issue_comment(test_issue.identifier, f"comment {n}")
        result = await tools.issue_view(test_issue.identifier)
        assert result["comment_count"] == 7
        assert [c["content"] for c in result["comments"]] == [f"comment {n}" for n in range(7)]
