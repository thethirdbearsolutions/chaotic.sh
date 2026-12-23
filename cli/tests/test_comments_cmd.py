"""`chaotic comments` for a project-scoped identity (CHT-1952).

The team-wide comment feed is refused to a project-scoped agent
(CHT-1780), which a session identity usually is. On that 403 the command
asks `/auth/me` for the agent's project and reads that project's feed.
"""
import json
from unittest.mock import MagicMock

import pytest

COMMENT = {
    "source_type": "issue", "issue_identifier": "CHT-1", "content": "own project only",
    "author_name": "Ada", "created_at": "2026-11-01T10:00:00",
}


@pytest.fixture(autouse=True)
def mock_dependencies(patched_client, patched_auth, patched_project):
    yield


def _error(message, status_code):
    # The class cli.main's handle_error catches; cli.client is mocked
    # here, and its APIError takes no status_code.
    from cli.main import APIError
    error = APIError(message)
    error.status_code = status_code
    return error


def _refused():
    return _error("Not authorized to access this team", 403)


class TestCommentsFeed:
    def test_team_wide_by_default(self, cli_runner):
        from cli.main import cli, client

        client.get_team_comments = MagicMock(return_value=[COMMENT])
        client.get_me = MagicMock()

        result = cli_runner.invoke(cli, ["comments", "--json"])

        assert result.exit_code == 0, result.output
        client.get_team_comments.assert_called_once_with("test-team-123", limit=20, project_id=None)
        client.get_me.assert_not_called()

    def test_project_scoped_agent_gets_its_projects_feed(self, cli_runner):
        from cli.main import cli, client

        def feed(team_id, limit=None, project_id=None):
            if project_id is None:
                raise _refused()
            assert project_id == "proj-1"
            return [COMMENT]
        client.get_team_comments = MagicMock(side_effect=feed)
        client.get_me = MagicMock(return_value={"is_agent": True, "agent_project_id": "proj-1", "agent_team_id": "test-team-123"})

        result = cli_runner.invoke(cli, ["comments", "-n", "5", "--json"])

        assert result.exit_code == 0, result.output
        assert json.loads(result.output) == [COMMENT]
        client.get_team_comments.assert_called_with("test-team-123", limit=5, project_id="proj-1")

    @pytest.mark.parametrize("me", [
        {"is_agent": False, "agent_project_id": None},
        {"is_agent": True, "agent_project_id": None, "agent_team_id": "test-team-123"},
        # Its project is in another team: the current team is stale, and
        # retrying there would hide the refusal behind an empty answer
        # (PR #498 review I1).
        {"is_agent": True, "agent_project_id": "proj-1", "agent_team_id": "other-team"},
    ])
    def test_anyone_else_keeps_the_refusal(self, cli_runner, me):
        from cli.main import cli, client

        client.get_team_comments = MagicMock(side_effect=_refused())
        client.get_me = MagicMock(return_value=me)

        result = cli_runner.invoke(cli, ["comments"])

        assert result.exit_code != 0
        assert "Not authorized to access this team" in result.output
        assert client.get_team_comments.call_count == 1

    def test_a_failed_lookup_keeps_the_refusal(self, cli_runner):
        from cli.main import cli, client

        client.get_team_comments = MagicMock(side_effect=_refused())
        client.get_me = MagicMock(side_effect=_error("boom", 500))

        result = cli_runner.invoke(cli, ["comments"])

        assert result.exit_code != 0
        assert "Not authorized to access this team" in result.output
        assert "boom" not in result.output

    def test_other_errors_are_not_retried(self, cli_runner):
        from cli.main import cli, client

        client.get_team_comments = MagicMock(side_effect=_error("down", 502))
        client.get_me = MagicMock()

        result = cli_runner.invoke(cli, ["comments"])

        assert result.exit_code != 0
        client.get_me.assert_not_called()



class TestProjectOption:
    """`--project` narrows either feed to one project, as MCP
    activity_recent(project=...) does (CHT-2069)."""

    PROJECTS = [{"id": "proj-ops", "key": "OPS", "name": "Operations"}]

    def test_comments_for_one_project(self, cli_runner):
        from cli.main import cli, client

        client.get_projects = MagicMock(return_value=self.PROJECTS)
        client.get_team_comments = MagicMock(return_value=[COMMENT])
        client.get_me = MagicMock()

        result = cli_runner.invoke(cli, ["comments", "--project", "ops", "--json"])

        assert result.exit_code == 0, result.output
        client.get_team_comments.assert_called_once_with("test-team-123", limit=20, project_id="proj-ops")
        client.get_me.assert_not_called()

    def test_activity_for_one_project(self, cli_runner):
        from cli.main import cli, client

        client.get_projects = MagicMock(return_value=self.PROJECTS)
        client.get_team_activities = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ["activity", "--project", "OPS", "-n", "3", "--json"])

        assert result.exit_code == 0, result.output
        assert json.loads(result.output) == []
        client.get_team_activities.assert_called_once_with("test-team-123", limit=3, project_id="proj-ops")

    def test_an_unknown_project_is_named(self, cli_runner):
        from cli.main import cli, client

        client.get_projects = MagicMock(return_value=self.PROJECTS)
        client.get_team_activities = MagicMock()

        result = cli_runner.invoke(cli, ["activity", "--project", "NOPE"])

        assert result.exit_code == 1
        assert "Project 'NOPE' not found in this team" in result.output
        client.get_team_activities.assert_not_called()

    def test_an_empty_project_is_refused(self, cli_runner):
        from cli.main import cli, client

        client.get_team_comments = MagicMock()
        result = cli_runner.invoke(cli, ["comments", "--project", " "])

        assert result.exit_code == 2
        assert "--project needs a project key" in result.output
        client.get_team_comments.assert_not_called()

    def test_the_table_names_the_project(self, cli_runner):
        from cli.main import cli, client

        client.get_projects = MagicMock(return_value=self.PROJECTS)
        client.get_team_comments = MagicMock(return_value=[COMMENT])
        result = cli_runner.invoke(cli, ["comments", "--project", "OPS"])

        assert result.exit_code == 0, result.output
        assert "Recent Comments: OPS" in result.output

    def test_a_refused_project_feed_never_falls_back(self, cli_runner):
        """--project names the feed: a 403 on it is reported, not swapped
        for the agent's own project's feed (review M5)."""
        from cli.main import cli, client

        client.get_projects = MagicMock(return_value=self.PROJECTS)
        client.get_team_comments = MagicMock(side_effect=_refused())
        client.get_me = MagicMock(return_value={"is_agent": True, "agent_project_id": "proj-1"})

        result = cli_runner.invoke(cli, ["comments", "--project", "OPS"])

        assert result.exit_code == 1
        client.get_team_comments.assert_called_once()
        client.get_me.assert_not_called()

    def test_json_errors(self, cli_runner):
        from cli.main import cli, client

        client.get_projects = MagicMock(return_value=self.PROJECTS)
        unknown = cli_runner.invoke(cli, ["activity", "--project", "NOPE", "--json"])
        assert unknown.exit_code == 1
        assert json.loads(unknown.output)["error"].startswith("Project 'NOPE' not found in this team")

        empty = cli_runner.invoke(cli, ["activity", "--project", "", "--json"])
        assert empty.exit_code == 2
        assert json.loads(empty.output)["error_code"] == "usage_error"

    def test_the_current_project_does_not_narrow_the_feed(self, cli_runner):
        from cli.main import cli, client

        client.get_team_activities = MagicMock(return_value=[])
        result = cli_runner.invoke(cli, ["activity", "--json"])

        assert result.exit_code == 0, result.output
        assert "project_id" not in client.get_team_activities.call_args.kwargs

    def test_the_activity_table_names_the_project(self, cli_runner):
        from cli.main import cli, client

        client.get_projects = MagicMock(return_value=self.PROJECTS)
        client.get_team_activities = MagicMock(return_value=[
            {"issue_identifier": "OPS-1", "activity_type": "created", "user_name": "Ada", "created_at": "2026-11-01T10:00:00"},
        ])
        result = cli_runner.invoke(cli, ["activity", "--project", "OPS"])

        assert result.exit_code == 0, result.output
        assert "Recent Activity: OPS" in result.output


class TestSprintRowsInTheActivityTable:
    """CHT-2131: sprint rows read by name, never the raw sprint id, and
    a sprint not shown to the caller says so."""

    def test_named_and_unnamed_sprints(self):
        from cli.commands.activity_cmd import activity_details
        unseen = {"activity_type": "removed_from_sprint", "field_name": "sprint_id",
                  "old_value": "sprint-uuid-1", "sprint_name": None}
        named = {"activity_type": "moved_to_sprint", "field_name": "sprint_id",
                 "new_value": "sprint-uuid-2", "sprint_name": "Sprint 4"}
        assert activity_details(unseen) == "out of a sprint not shown (another project's, or deleted)"
        assert activity_details(named) == "into Sprint 4"

    def test_other_rows_unchanged(self):
        from cli.commands.activity_cmd import activity_details
        assert activity_details({"field_name": "status", "old_value": "todo", "new_value": "done"}) == "status: todo \u2192 done"
        assert activity_details({"activity_type": "created"}) == ""

    def test_an_approval_reads_ritual_then_note(self):
        """CHT-2359: the note is in field_name, the ritual in new_value."""
        from cli.commands.activity_cmd import activity_details
        row = {"activity_type": "ritual_approved", "new_value": "review", "field_name": "Option B"}
        assert activity_details(row) == "review: Option B"
        assert activity_details({**row, "field_name": None}) == ""

    def test_intent_rows_read_as_words_not_ids(self):
        """CHT-2193: the reason, never the requester's id."""
        from cli.commands.activity_cmd import activity_details
        assert activity_details({"activity_type": "intent_canceled", "field_name": "ticket canceled",
                                 "old_value": "7cf29597-uuid", "new_value": "close"}) == "pending close (ticket canceled)"
        assert activity_details({"activity_type": "intent_canceled", "new_value": "claim"}) == "pending start"
        assert activity_details({"activity_type": "intent_canceled",
                                 "new_value": "ritual 'r' deleted"}) == "pending close (ritual 'r' deleted)"
        assert activity_details({"activity_type": "intent_opened", "new_value": "close"}) == "pending close"


    def test_a_sprint_name_with_markup_does_not_crash_the_table(self, cli_runner):
        from cli.main import cli, client
        client.get_team_activities = MagicMock(return_value=[
            {"issue_identifier": "OPS-1", "activity_type": "moved_to_sprint", "field_name": "sprint_id",
             "new_value": "s1", "sprint_name": "Sprint [/x]", "user_name": "Ada", "created_at": "2026-11-01T10:00:00"},
        ])
        result = cli_runner.invoke(cli, ["activity"])
        assert result.exit_code == 0, result.output
