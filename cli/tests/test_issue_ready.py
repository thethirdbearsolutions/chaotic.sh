"""Tests for `chaotic issue ready` (CHT-1245)."""
from unittest.mock import MagicMock, patch

import pytest


@pytest.fixture
def mock_dependencies(patched_client, patched_auth, patched_project):
    yield


@pytest.fixture
def ready_issues():
    return [
        {
            "id": "issue-1",
            "identifier": "CHT-1",
            "title": "Urgent ready issue",
            "status": "todo",
            "priority": "urgent",
            "issue_type": "task",
            "estimate": None,
            "assignee_id": None,
            "project_id": "test-project-123",
        },
        {
            "id": "issue-2",
            "identifier": "CHT-2",
            "title": "Low priority ready issue",
            "status": "backlog",
            "priority": "low",
            "issue_type": "bug",
            "estimate": 2,
            "assignee_id": None,
            "project_id": "test-project-123",
        },
    ]


class TestIssueReadyScope:
    def test_default_scopes_to_current_project(self, cli_runner, ready_issues, mock_dependencies):
        from cli.main import cli, client

        client.get_ready_issues = MagicMock(return_value=ready_issues)

        result = cli_runner.invoke(cli, ["issue", "ready"])

        assert result.exit_code == 0, result.output
        kwargs = client.get_ready_issues.call_args[1]
        assert kwargs["project_id"] == "test-project-123"
        assert kwargs.get("team_id") is None

    def test_all_projects_scopes_to_team(self, cli_runner, ready_issues, mock_dependencies):
        from cli.main import cli, client

        client.get_ready_issues = MagicMock(return_value=ready_issues)

        result = cli_runner.invoke(cli, ["issue", "ready", "--all-projects"])

        assert result.exit_code == 0, result.output
        kwargs = client.get_ready_issues.call_args[1]
        assert kwargs["team_id"] == "test-team-123"
        assert kwargs.get("project_id") is None

    def test_without_project_and_without_all_projects_fails(self, cli_runner, patched_client, patched_auth):
        from cli.main import cli, client

        client.get_ready_issues = MagicMock(return_value=[])

        with patch("cli.main.get_current_project", return_value=None):
            result = cli_runner.invoke(cli, ["issue", "ready"])

        assert result.exit_code == 1
        assert "No project selected" in result.output
        client.get_ready_issues.assert_not_called()

    def test_all_projects_works_without_current_project(self, cli_runner, ready_issues, patched_client, patched_auth):
        from cli.main import cli, client

        client.get_ready_issues = MagicMock(return_value=ready_issues)

        with patch("cli.main.get_current_project", return_value=None):
            result = cli_runner.invoke(cli, ["issue", "ready", "--all-projects"])

        assert result.exit_code == 0, result.output
        assert client.get_ready_issues.call_args[1]["team_id"] == "test-team-123"


class TestIssueReadyFlags:
    def test_mine_passes_mine_true(self, cli_runner, ready_issues, mock_dependencies):
        from cli.main import cli, client

        client.get_ready_issues = MagicMock(return_value=ready_issues)

        result = cli_runner.invoke(cli, ["issue", "ready", "--mine"])

        assert result.exit_code == 0, result.output
        kwargs = client.get_ready_issues.call_args[1]
        assert kwargs["mine"] is True
        assert kwargs["include_assigned"] is False

    def test_include_assigned_passes_flag(self, cli_runner, ready_issues, mock_dependencies):
        from cli.main import cli, client

        client.get_ready_issues = MagicMock(return_value=ready_issues)

        result = cli_runner.invoke(cli, ["issue", "ready", "--include-assigned"])

        assert result.exit_code == 0, result.output
        kwargs = client.get_ready_issues.call_args[1]
        assert kwargs["include_assigned"] is True
        assert kwargs["mine"] is False

    def test_lapsed(self, cli_runner, ready_issues, mock_dependencies):
        """CHT-2010."""
        from cli.main import cli, client

        client.get_ready_issues = MagicMock(return_value=[{**i, "assignee_id": "u1"} for i in ready_issues])
        result = cli_runner.invoke(cli, ["issue", "ready", "--lapsed"])
        assert result.exit_code == 0, result.output
        kwargs = client.get_ready_issues.call_args[1]
        assert (kwargs["lapsed"], kwargs["mine"], kwargs["include_assigned"]) == (True, False, False)

        client.get_ready_issues.return_value = []
        assert "No lapsed claims." in cli_runner.invoke(cli, ["issue", "ready", "--lapsed"]).output
        assert cli_runner.invoke(cli, ["issue", "ready", "--lapsed", "--mine"]).exit_code == 2

    def test_lapsed_on_an_older_server_is_an_error(self, cli_runner, ready_issues, mock_dependencies):
        """It ignores the parameter and lists unassigned work."""
        from cli.main import cli, client

        client.get_ready_issues = MagicMock(return_value=[{**i, "assignee_id": None} for i in ready_issues])
        result = cli_runner.invoke(cli, ["issue", "ready", "--lapsed"])
        assert result.exit_code == 1 and "too old" in result.output

    def test_mine_and_include_assigned_are_mutually_exclusive(self, cli_runner, mock_dependencies):
        from cli.main import cli, client

        client.get_ready_issues = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ["issue", "ready", "--mine", "--include-assigned"])

        assert result.exit_code == 2
        assert "Cannot use more than one of" in result.output
        client.get_ready_issues.assert_not_called()

    def test_limit_passed_through(self, cli_runner, ready_issues, mock_dependencies):
        from cli.main import cli, client

        client.get_ready_issues = MagicMock(return_value=ready_issues)

        result = cli_runner.invoke(cli, ["issue", "ready", "--limit", "5"])

        assert result.exit_code == 0, result.output
        assert client.get_ready_issues.call_args[1]["limit"] == 5

    def test_default_limit_is_20(self, cli_runner, ready_issues, mock_dependencies):
        from cli.main import cli, client

        client.get_ready_issues = MagicMock(return_value=ready_issues)

        result = cli_runner.invoke(cli, ["issue", "ready"])

        assert result.exit_code == 0, result.output
        assert client.get_ready_issues.call_args[1]["limit"] == 20


class TestIssueReadyOutput:
    def test_empty_result_prints_friendly_message(self, cli_runner, mock_dependencies):
        from cli.main import cli, client

        client.get_ready_issues = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ["issue", "ready"])

        assert result.exit_code == 0, result.output
        assert "No ready issues" in result.output

    def test_table_shows_priority_sorted_issues(self, cli_runner, ready_issues, mock_dependencies):
        from cli.main import cli, client

        client.get_ready_issues = MagicMock(return_value=ready_issues)

        result = cli_runner.invoke(cli, ["issue", "ready"])

        assert result.exit_code == 0, result.output
        assert "CHT-1" in result.output
        assert "CHT-2" in result.output
        assert "Urgent" in result.output

    def test_json_output_emits_raw_list(self, cli_runner, ready_issues, mock_dependencies):
        import json
        from cli.main import cli, client

        client.get_ready_issues = MagicMock(return_value=ready_issues)

        result = cli_runner.invoke(cli, ["issue", "ready", "--json"])

        assert result.exit_code == 0, result.output
        payload = json.loads(result.output)
        assert payload == ready_issues

    def test_all_projects_table_includes_project_column(self, cli_runner, ready_issues, mock_dependencies):
        from cli.main import cli, client

        client.get_ready_issues = MagicMock(return_value=ready_issues)
        client.get_projects = MagicMock(return_value=[{"id": "test-project-123", "key": "CHT", "name": "Chaotic"}])

        result = cli_runner.invoke(cli, ["issue", "ready", "--all-projects"])

        assert result.exit_code == 0, result.output
        assert "Project" in result.output
        assert "CHT" in result.output


class TestNothingChosen:
    """CHT-2357: where only todo counts as ready, an empty answer says how
    big the backlog is; everywhere else it is what it was."""

    def _client(self, *, ready_statuses="todo", todo=0, backlog=539):
        from cli.main import client

        project = {"id": "test-project-123", "key": "ENG"}
        if ready_statuses:
            project["ready_statuses"] = ready_statuses
        client.get_ready_issues = MagicMock(return_value=[])
        client.get_project = MagicMock(return_value=project)
        client.get_projects = MagicMock(return_value=[project, {"id": "p2", "key": "OPS"}])
        client.query_issues = MagicMock(
            side_effect=lambda **kw: {"total": todo if "status=todo" in kw["where"] else backlog},
        )
        return client

    def _run(self, cli_runner, *args):
        from cli.main import cli

        result = cli_runner.invoke(cli, ["issue", "ready", *args])
        assert result.exit_code == 0, result.output
        return result

    def test_says_so_with_the_backlogs_size(self, cli_runner, mock_dependencies):
        self._client()
        assert "Nothing is chosen. 539 in the backlog." in self._run(cli_runner).output

    def test_chosen_but_not_free(self, cli_runner, mock_dependencies):
        self._client(todo=2)
        output = " ".join(self._run(cli_runner).output.split())
        assert "Nothing chosen is free to start: 2 in todo, all assigned or blocked. 539 in the backlog." in output

    def test_a_label_can_be_why(self, cli_runner, mock_dependencies):
        """CHT-2150."""
        client = self._client(todo=2)
        client.get_project.return_value["never_ready_labels"] = ["ideas"]
        assert "all assigned, blocked or kept out by a label." in " ".join(self._run(cli_runner).output.split())
        assert "all blocked or kept out by a label." in " ".join(self._run(cli_runner, "--mine").output.split())

    def test_json_stays_a_list_and_the_sentence_goes_to_stderr(self, cli_runner, mock_dependencies):
        self._client()
        result = self._run(cli_runner, "--json")
        assert result.stdout.strip() == "[]"
        assert "Nothing is chosen." in result.stderr

    def test_mine_counts_only_mine(self, cli_runner, mock_dependencies):
        client = self._client(backlog=4)
        assert "Nothing of yours is chosen. 4 of yours in the backlog." in self._run(cli_runner, "--mine").output
        assert all("assignee=me" in c[1]["where"] for c in client.query_issues.call_args_list)

    def test_all_projects_counts_the_projects_set_that_way(self, cli_runner, mock_dependencies):
        client = self._client()
        assert "Nothing is chosen." in self._run(cli_runner, "--all-projects").output
        assert all(c[1]["where"].endswith("project=test-project-123") for c in client.query_issues.call_args_list)

    @pytest.mark.parametrize("setting", [None, "backlog_and_todo"])
    def test_the_default_says_what_it_always_said(self, cli_runner, mock_dependencies, setting):
        client = self._client(ready_statuses=setting)
        assert self._run(cli_runner).output.strip() == "No ready issues."
        client.query_issues.assert_not_called()

    def test_a_label_kept_out_is_named_where_the_backlog_counts(self, cli_runner, mock_dependencies):
        """CHT-2150."""
        client = self._client(ready_statuses=None)
        client.get_project.return_value["never_ready_labels"] = ["ideas"]
        assert "Tickets labelled 'ideas' are left out" in " ".join(self._run(cli_runner).output.split())

    def test_a_failed_count_is_not_an_error(self, cli_runner, mock_dependencies):
        from cli.main import APIError

        client = self._client()
        client.query_issues = MagicMock(side_effect=APIError("boom"))
        assert "No ready issues." in self._run(cli_runner).output

    @pytest.mark.parametrize("args", [[], ["--all-projects"]])
    @pytest.mark.parametrize("error", ["api", "timeout"])
    def test_a_failed_setting_lookup_is_not_an_error(self, cli_runner, mock_dependencies, args, error):
        """Every empty answer makes this lookup, on default projects too."""
        import httpx
        from cli.main import APIError

        client = self._client()
        failure = MagicMock(side_effect=APIError("boom") if error == "api" else httpx.ReadTimeout("slow"))
        client.get_project = client.get_projects = failure
        assert self._run(cli_runner, "--json", *args).stdout.strip() == "[]"
        failure.assert_called_once()

    def test_an_empty_page_asked_for_explains_nothing(self, cli_runner, mock_dependencies):
        self._client(todo=5)
        assert self._run(cli_runner, "--limit", "0").output.strip() == "No ready issues."

    def test_many_projects_are_counted_in_parts(self, cli_runner, mock_dependencies):
        client = self._client(backlog=2)
        client.get_projects = MagicMock(
            return_value=[{"id": f"p{n}", "key": f"K{n}", "ready_statuses": "todo"} for n in range(101)],
        )
        output = " ".join(self._run(cli_runner, "--all-projects").output.split())
        assert "Nothing is chosen. 6 in the backlog." in output
