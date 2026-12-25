"""Tests for issue list, mine, search, create, comment commands (CHT-887).

These are the major untested issue commands that make up the largest
coverage gaps in main.py.
"""
import json
from unittest.mock import patch, MagicMock
import pytest


@pytest.fixture(autouse=True)
def mock_dependencies(patched_client, patched_auth, patched_project):
    """Mock client, config, and auth before importing main."""
    yield


@pytest.fixture
def sample_issues():
    """Standard list of issues for testing."""
    return [
        {
            "identifier": "CHT-100",
            "title": "First issue",
            "status": "in_progress",
            "priority": "high",
            "issue_type": "feature",
            "estimate": 3,
            "sprint_id": "sprint-1",
        },
        {
            "identifier": "CHT-101",
            "title": "Second issue",
            "status": "backlog",
            "priority": "medium",
            "issue_type": "bug",
            "estimate": 2,
            "sprint_id": None,
        },
    ]


class TestIssueList:
    """Tests for issue list command."""

    def test_list_shows_table(self, cli_runner, sample_issues):
        """issue list displays issues in a table."""
        from cli.main import cli, client

        client.get_issues = MagicMock(return_value=sample_issues)
        client.get_sprints = MagicMock(return_value=[
            {"id": "sprint-1", "name": "Sprint 45"},
        ])

        result = cli_runner.invoke(cli, ['issue', 'list'])

        assert result.exit_code == 0
        assert 'CHT-100' in result.output
        assert 'CHT-101' in result.output
        assert 'Sprint 45' in result.output

    def test_list_table_shows_a_zero_point_estimate_as_0(self, cli_runner):
        """The Est column printed "-" for both None and 0 (`estimate or "-"`);
        a zero-point ticket charges 0 on close and an unestimated one
        charges 1, so the table must tell them apart (CHT-1397)."""
        import re

        from cli.main import cli, client

        client.get_issues = MagicMock(return_value=[
            {"identifier": "CHT-100", "title": "Zero", "status": "backlog", "priority": "low",
             "issue_type": "task", "estimate": 0, "sprint_id": None},
            {"identifier": "CHT-101", "title": "Unset", "status": "backlog", "priority": "low",
             "issue_type": "task", "estimate": None, "sprint_id": None},
        ])
        client.get_sprints = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'list', '--sort', 'created'])

        assert result.exit_code == 0, result.output
        zero_row = next(line for line in result.output.splitlines() if "CHT-100" in line)
        unset_row = next(line for line in result.output.splitlines() if "CHT-101" in line)
        assert re.search(r"\b0\b", zero_row), zero_row
        assert "-" in unset_row and not re.search(r"\b0\b", unset_row), unset_row

    def test_list_empty(self, cli_runner):
        """issue list with no issues shows message."""
        from cli.main import cli, client

        client.get_issues = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'list'])

        assert result.exit_code == 0
        assert 'No issues found' in result.output

    def test_list_json(self, cli_runner, sample_issues):
        """issue list --json outputs JSON."""
        from cli.main import cli, client

        client.get_issues = MagicMock(return_value=sample_issues)

        result = cli_runner.invoke(cli, ['issue', 'list', '--json'])

        assert result.exit_code == 0
        assert 'CHT-100' in result.output

    def test_list_status_filter(self, cli_runner):
        """issue list --status in_progress filters by status."""
        from cli.main import cli, client

        client.get_issues = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'list', '--status', 'in_progress'])

        assert result.exit_code == 0
        call_kwargs = client.get_issues.call_args[1]
        assert call_kwargs.get('status') == 'in_progress'

    def test_list_invalid_status(self, cli_runner):
        """issue list --status invalid shows error."""
        from cli.main import cli

        result = cli_runner.invoke(cli, ['issue', 'list', '--status', 'invalid'])

        assert result.exit_code != 0

    def test_list_with_sprint_filter(self, cli_runner):
        """issue list --sprint current resolves sprint ID."""
        from cli.main import cli, client

        client.get_issues = MagicMock(return_value=[])

        with patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-1'):
            result = cli_runner.invoke(cli, ['issue', 'list', '--sprint', 'current'])

        assert result.exit_code == 0

    def test_list_with_search(self, cli_runner):
        """issue list --search passes search term."""
        from cli.main import cli, client

        client.get_issues = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'list', '--search', 'bug fix'])

        assert result.exit_code == 0
        call_kwargs = client.get_issues.call_args[1]
        assert call_kwargs.get('search') == 'bug fix'

    def test_list_with_limit(self, cli_runner):
        """issue list --limit passes limit."""
        from cli.main import cli, client

        client.get_issues = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'list', '--limit', '10'])

        assert result.exit_code == 0
        call_kwargs = client.get_issues.call_args[1]
        assert call_kwargs.get('limit') == 10

    def test_list_truncation_warning(self, cli_runner, sample_issues):
        """issue list shows truncation warning when results hit limit (CHT-946)."""
        from cli.main import cli, client

        # Return exactly 2 issues with limit=2 to trigger warning
        client.get_issues = MagicMock(return_value=sample_issues)
        client.get_sprints = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'list', '--limit', '2'])

        assert result.exit_code == 0
        assert 'results may be truncated' in result.output
        assert '--skip 2' in result.output

    def test_list_no_truncation_warning_under_limit(self, cli_runner):
        """issue list shows no truncation warning when results < limit."""
        from cli.main import cli, client

        client.get_issues = MagicMock(return_value=[{
            "identifier": "CHT-1", "title": "Only one", "status": "backlog",
            "priority": "medium", "issue_type": "task", "estimate": None, "sprint_id": None,
        }])
        client.get_sprints = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'list', '--limit', '50'])

        assert result.exit_code == 0
        assert 'truncated' not in result.output

    def test_list_search_tip(self, cli_runner, sample_issues):
        """issue list always shows search tip (CHT-949)."""
        from cli.main import cli, client

        client.get_issues = MagicMock(return_value=sample_issues)
        client.get_sprints = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'list'])

        assert result.exit_code == 0
        assert 'chaotic issue search' in result.output

    def test_list_skip_option(self, cli_runner):
        """issue list --skip passes skip to client (CHT-950)."""
        from cli.main import cli, client

        client.get_issues = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'list', '--skip', '50'])

        assert result.exit_code == 0
        call_kwargs = client.get_issues.call_args[1]
        assert call_kwargs.get('skip') == 50

    def test_list_truncation_with_skip(self, cli_runner, sample_issues):
        """Truncation warning accounts for --skip offset (CHT-950)."""
        from cli.main import cli, client

        client.get_issues = MagicMock(return_value=sample_issues)
        client.get_sprints = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'list', '--limit', '2', '--skip', '50'])

        assert result.exit_code == 0
        assert '--skip 52' in result.output


class TestIssueMine:
    """Tests for issue mine command."""

    def test_mine_shows_assigned_issues(self, cli_runner, sample_issues):
        """issue mine shows issues assigned to current user."""
        from cli.main import cli, client

        client.get_me = MagicMock(return_value={"id": "user-1"})
        client.get_issues = MagicMock(return_value=sample_issues)
        client.get_sprint = MagicMock(return_value={"name": "Sprint 45"})

        result = cli_runner.invoke(cli, ['issue', 'mine'])

        assert result.exit_code == 0
        assert 'CHT-100' in result.output
        client.get_issues.assert_called_once()
        call_kwargs = client.get_issues.call_args[1]
        assert call_kwargs.get('assignee_id') == 'user-1'

    def test_mine_empty(self, cli_runner):
        """issue mine with no assigned issues shows message."""
        from cli.main import cli, client

        client.get_me = MagicMock(return_value={"id": "user-1"})
        client.get_issues = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'mine'])

        assert result.exit_code == 0
        assert 'No issues assigned' in result.output

    def test_mine_json(self, cli_runner, sample_issues):
        """issue mine --json outputs JSON."""
        from cli.main import cli, client

        client.get_me = MagicMock(return_value={"id": "user-1"})
        client.get_issues = MagicMock(return_value=sample_issues)

        result = cli_runner.invoke(cli, ['issue', 'mine', '--json'])

        assert result.exit_code == 0
        assert 'CHT-100' in result.output

    def test_mine_batches_sprint_lookups_by_project_not_per_sprint(self, cli_runner):
        """issue mine used to call get_sprint() once per unique sprint id
        (N+1 across however many sprints the result set touches). Now
        batches one get_sprints() call per distinct project, mirroring
        issue_list --all-projects's existing fix for the identical shape
        (CHT-1222)."""
        from cli.main import cli, client

        issues_across_projects = [
            {"identifier": "CHT-1", "title": "A", "status": "todo", "priority": "medium",
             "issue_type": "task", "estimate": 1, "project_id": "proj-1", "sprint_id": "sprint-1"},
            {"identifier": "CHT-2", "title": "B", "status": "todo", "priority": "medium",
             "issue_type": "task", "estimate": 1, "project_id": "proj-1", "sprint_id": "sprint-2"},
            {"identifier": "CHT-3", "title": "C", "status": "todo", "priority": "medium",
             "issue_type": "task", "estimate": 1, "project_id": "proj-2", "sprint_id": "sprint-3"},
        ]
        client.get_me = MagicMock(return_value={"id": "user-1"})
        client.get_issues = MagicMock(return_value=issues_across_projects)
        client.get_sprint = MagicMock(side_effect=AssertionError("get_sprint (singular, per-sprint) must not be called"))
        client.get_sprints = MagicMock(side_effect=lambda project_id: {
            "proj-1": [{"id": "sprint-1", "name": "Sprint One"}, {"id": "sprint-2", "name": "Sprint Two"}],
            "proj-2": [{"id": "sprint-3", "name": "Sprint Three"}],
        }[project_id])

        result = cli_runner.invoke(cli, ['issue', 'mine'])

        assert result.exit_code == 0, result.output
        # One get_sprints() call per distinct project (2), not per sprint (3).
        assert client.get_sprints.call_count == 2
        assert 'Sprint One' in result.output
        assert 'Sprint Two' in result.output
        assert 'Sprint Three' in result.output


class TestIssueSearch:
    """Tests for issue search command."""

    def test_search_shows_results(self, cli_runner, sample_issues):
        """issue search displays matching issues."""
        from cli.main import cli, client

        client.search_issues = MagicMock(return_value=sample_issues)

        result = cli_runner.invoke(cli, ['issue', 'search', 'test query'])

        assert result.exit_code == 0
        assert 'CHT-100' in result.output

    def test_search_no_results(self, cli_runner):
        """issue search with no matches shows message."""
        from cli.main import cli, client

        client.search_issues = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'search', 'nonexistent'])

        assert result.exit_code == 0
        assert 'No issues found' in result.output

    def test_search_sets_loose_matches_apart(self, cli_runner, sample_issues):
        """What only shares some words is a list of its own, with the line
        that matched, as it was written (CHT-2566)."""
        from cli.main import cli, client

        one = {**sample_issues[0], "identifier": "CHT-7", "title": "Lamp [red]", "match": "words",
               "excerpt": "we [b]log[/b] the customer out"}
        client.search_issues = MagicMock(return_value=[{**sample_issues[0], "match": "phrase", "excerpt": None}, one])
        both = cli_runner.invoke(cli, ['issue', 'search', 'logged out']).output
        assert both.index("Search Results") < both.index("CHT-100") < both.index("share some of the words") < both.index("CHT-7")
        assert "CHT-7: we [b]log[/b] the customer out" in both and "Lamp [red]" in both

        client.search_issues = MagicMock(return_value=[one])
        alone = cli_runner.invoke(cli, ['issue', 'search', '[x] out']).output
        assert client.search_issues.call_args[1]["loose"] is True
        assert "No issue has '[x] out' as typed in current project." in alone and "Search Results" not in alone and "CHT-7" in alone

    def test_search_json_asks_for_exact_ones_only(self, cli_runner, sample_issues):
        """Empty still means that nothing has the phrase (CHT-2566)."""
        from cli.main import cli, client

        client.search_issues = MagicMock(return_value=[])
        assert cli_runner.invoke(cli, ['issue', 'search', 'query', '--json']).output.strip() == "[]"
        assert client.search_issues.call_args[1]["loose"] is False

    def test_search_all_projects(self, cli_runner, sample_issues):
        """issue search --all searches all projects."""
        from cli.main import cli, client

        client.search_issues = MagicMock(return_value=sample_issues)

        result = cli_runner.invoke(cli, ['issue', 'search', 'query', '--all'])

        assert result.exit_code == 0
        # project_id should be None when --all is used
        call_args = client.search_issues.call_args[0]
        assert call_args[2] is None  # project_id

    def test_search_json(self, cli_runner, sample_issues):
        """issue search --json outputs JSON."""
        from cli.main import cli, client

        client.search_issues = MagicMock(return_value=sample_issues)

        result = cli_runner.invoke(cli, ['issue', 'search', 'query', '--json'])

        assert result.exit_code == 0
        assert 'CHT-100' in result.output

    def test_search_with_limit(self, cli_runner, sample_issues):
        """issue search --limit passes limit to client (CHT-948)."""
        from cli.main import cli, client

        client.search_issues = MagicMock(return_value=sample_issues)

        result = cli_runner.invoke(cli, ['issue', 'search', 'query', '--limit', '100'])

        assert result.exit_code == 0
        call_kwargs = client.search_issues.call_args[1]
        assert call_kwargs.get('limit') == 100

    def test_search_truncation_warning(self, cli_runner, sample_issues):
        """issue search shows truncation warning when results hit limit (CHT-948)."""
        from cli.main import cli, client

        client.search_issues = MagicMock(return_value=sample_issues)

        result = cli_runner.invoke(cli, ['issue', 'search', 'query', '--limit', '2'])

        assert result.exit_code == 0
        assert 'truncated' in result.output

    def test_search_no_truncation_under_limit(self, cli_runner):
        """issue search shows no truncation warning under limit."""
        from cli.main import cli, client

        client.search_issues = MagicMock(return_value=[{
            "identifier": "CHT-1", "title": "One result", "status": "backlog",
            "priority": "medium", "project_key": "CHT",
        }])

        result = cli_runner.invoke(cli, ['issue', 'search', 'query'])

        assert result.exit_code == 0
        assert 'truncated' not in result.output


class TestIssueCreate:
    """Tests for issue create command."""

    def test_create_basic(self, cli_runner):
        """issue create with title creates issue."""
        from cli.main import cli, client

        client.create_issue = MagicMock(return_value={
            "id": "new-id",
            "identifier": "CHT-200",
            "title": "New Feature",
        })

        result = cli_runner.invoke(cli, ['issue', 'create', 'New Feature'])

        assert result.exit_code == 0
        assert 'CHT-200' in result.output
        assert 'created' in result.output.lower()

    def test_create_with_options(self, cli_runner):
        """issue create with all options."""
        from cli.main import cli, client

        client.create_issue = MagicMock(return_value={
            "id": "new-id",
            "identifier": "CHT-200",
            "title": "Bug Fix",
        })

        result = cli_runner.invoke(cli, [
            'issue', 'create', 'Bug Fix',
            '--description', 'Fix the thing',
            '--status', 'todo',
            '--priority', 'high',
            '--type', 'bug',
            '--estimate', '5',
        ])

        assert result.exit_code == 0
        call_kwargs = client.create_issue.call_args[1]
        assert call_kwargs.get('priority') == 'high'
        assert call_kwargs.get('issue_type') == 'bug'
        assert call_kwargs.get('estimate') == 5

    def test_create_off_scale_estimate_warns_but_succeeds(self, cli_runner):
        """CHT-1365: an estimate off the project's declared scale is stored and
        warned about on stderr; the command still exits 0 and --json stays clean."""
        from cli.main import cli, client

        client.create_issue = MagicMock(return_value={"id": "new-id", "identifier": "CHT-200", "title": "T"})
        client.get_project = MagicMock(return_value={"id": "proj-1", "estimate_scale": "powers_of_2"})

        result = cli_runner.invoke(cli, ['issue', 'create', 'T', '--estimate', '5'])

        assert result.exit_code == 0, result.output
        assert client.create_issue.call_args[1]["estimate"] == 5
        assert "Warning: Estimate 5 is not on this project's powers_of_2 scale" in result.output

        client.get_project = MagicMock(side_effect=RuntimeError("lookup down"))
        result = cli_runner.invoke(cli, ['issue', 'create', 'T', '--estimate', '5'])
        assert result.exit_code == 0 and "Warning" not in result.output

    def test_zero_point_estimate_is_sent_not_dropped(self, cli_runner):
        """`--estimate 0` used to vanish behind `if estimate:`, so an explicit
        zero-point ticket became "unestimated" and charged 1 point on close
        (CHT-1397). It must reach the API as 0, and it is not off-scale."""
        from cli.main import cli, client

        client.create_issue = MagicMock(return_value={"id": "new-id", "identifier": "CHT-200", "title": "T"})
        client.get_project = MagicMock(return_value={"id": "proj-1", "estimate_scale": "fibonacci"})

        result = cli_runner.invoke(cli, ['issue', 'create', 'T', '--estimate', '0'])

        assert result.exit_code == 0, result.output
        assert client.create_issue.call_args[1]["estimate"] == 0
        assert "Warning" not in result.output

    def test_off_scale_warning_goes_to_stderr_so_json_stays_parseable(self, cli_runner):
        """The warning must never land in stdout: a caller piping --json
        output into a parser would break on it (PR #283 review)."""
        from cli.main import cli, client

        client.create_issue = MagicMock(return_value={"id": "new-id", "identifier": "CHT-200", "title": "T"})
        client.get_project = MagicMock(return_value={"id": "proj-1", "estimate_scale": "powers_of_2"})

        result = cli_runner.invoke(cli, ['issue', 'create', 'T', '--estimate', '5', '--json'])

        assert result.exit_code == 0, result.output
        assert json.loads(result.stdout)["identifier"] == "CHT-200"
        assert "Warning: Estimate 5 is not on this project's powers_of_2 scale" in result.stderr
        assert "Warning" not in result.stdout

    def test_create_no_title_errors(self, cli_runner):
        """issue create without title shows error."""
        from cli.main import cli

        result = cli_runner.invoke(cli, ['issue', 'create'])

        assert result.exit_code != 0

    def test_create_no_project_selected_json_outputs_error_json(self, cli_runner):
        """The 'No project selected' guard used to console.print + raise
        SystemExit(1) directly, bypassing handle_error's --json formatting
        entirely (CHT-1222) -- under --json this produced a raw ANSI string
        on stdout instead of {"error": ...} JSON. Now routes through
        click.ClickException like every other validation error in this
        function."""
        from cli.main import cli

        with patch('cli.main.get_current_project', return_value=None):
            result = cli_runner.invoke(cli, ['issue', 'create', 'Title', '--json'])

        assert result.exit_code == 1
        data = json.loads(result.stdout)
        assert 'no project selected' in data['error'].lower()

    def test_create_label_not_found_json_outputs_error_json(self, cli_runner):
        """--label naming a nonexistent label used to bypass handle_error
        the same way (CHT-1222)."""
        from cli.main import cli, client

        client.get_labels = MagicMock(return_value=[{"id": "l1", "name": "bug"}])

        result = cli_runner.invoke(cli, [
            'issue', 'create', 'Title', '--label', 'no-such-label', '--json',
        ])

        assert result.exit_code == 1
        data = json.loads(result.stdout)
        assert 'no-such-label' in data['error'].lower()

    def test_create_json(self, cli_runner):
        """issue create --json outputs JSON."""
        from cli.main import cli, client

        client.create_issue = MagicMock(return_value={
            "id": "new-id",
            "identifier": "CHT-200",
            "title": "JSON Issue",
        })

        result = cli_runner.invoke(cli, ['issue', 'create', 'JSON Issue', '--json'])

        assert result.exit_code == 0
        assert 'CHT-200' in result.output
        data = json.loads(result.stdout)
        assert data['identifier'] == 'CHT-200'

    def test_create_json_stdout_is_pure_single_json_value(self, cli_runner):
        """stdout must be exactly one JSON value under --json (CHT-1222):
        the human-readable "Issue created" status line must not leak onto
        stdout alongside the JSON payload."""
        from cli.main import cli, client

        client.create_issue = MagicMock(return_value={
            "id": "new-id",
            "identifier": "CHT-200",
            "title": "JSON Issue",
        })

        result = cli_runner.invoke(cli, ['issue', 'create', 'JSON Issue', '--json'])

        assert result.exit_code == 0
        data = json.loads(result.stdout)  # raises if stdout isn't pure JSON
        assert data['identifier'] == 'CHT-200'
        assert 'created' in result.stderr.lower()

    def test_create_json_includes_blocked_by_and_relates_to_relations(self, cli_runner):
        """issue create --json used to silently discard --blocked-by/
        --relates-to (early return before the relation-creation loop);
        the relations must now actually be created AND reported in the
        JSON output (CHT-1222)."""
        from cli.main import cli, client

        client.create_issue = MagicMock(return_value={
            "id": "new-id", "identifier": "CHT-200", "title": "JSON Issue",
        })

        def fake_get_issue_by_identifier(identifier):
            return {"id": f"id-{identifier}", "identifier": identifier}

        client.get_issue_by_identifier = MagicMock(side_effect=fake_get_issue_by_identifier)
        client.create_relation = MagicMock(side_effect=lambda a, b, t: {
            "id": f"rel-{a}-{b}", "relation_type": t,
        })

        result = cli_runner.invoke(cli, [
            'issue', 'create', 'JSON Issue',
            '--blocked-by', 'CHT-1', '--relates-to', 'CHT-2', '--json',
        ])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data['identifier'] == 'CHT-200'

        # The relations were actually created against the API, not skipped.
        assert client.create_relation.call_count == 2
        blocks_call = client.create_relation.call_args_list[0]
        assert blocks_call.args == ("id-CHT-1", "new-id", "blocks")
        relates_call = client.create_relation.call_args_list[1]
        assert relates_call.args == ("new-id", "id-CHT-2", "relates_to")

        # And surfaced in the JSON payload so a caller can see what happened.
        assert len(data['relations_created']) == 2

    def test_create_with_parent(self, cli_runner):
        """issue create --parent creates sub-issue."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value={
            "id": "parent-id",
            "identifier": "CHT-100",
        })
        client.create_issue = MagicMock(return_value={
            "id": "new-id",
            "identifier": "CHT-200",
            "title": "Sub Issue",
        })

        result = cli_runner.invoke(cli, [
            'issue', 'create', 'Sub Issue', '--parent', 'CHT-100',
        ])

        assert result.exit_code == 0
        assert 'parent' in result.output.lower()
        call_kwargs = client.create_issue.call_args[1]
        assert call_kwargs.get('parent_id') == 'parent-id'

    @pytest.mark.parametrize("flag", ["--parent", "--epic"])
    def test_create_with_parent_uses_the_parents_project(self, cli_runner, flag):
        """CHT-1706: the parent's project wins over the current one."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value={
            "id": "parent-id", "identifier": "OTH-1", "project_id": "other-project", "project_key": "OTH",
        })
        client.create_issue = MagicMock(return_value={"id": "new-id", "identifier": "OTH-2", "title": "Sub"})

        result = cli_runner.invoke(cli, ['issue', 'create', 'Sub', flag, 'OTH-1'])

        assert result.exit_code == 0, result.output
        assert client.create_issue.call_args.args[0] == "other-project"
        assert client.create_issue.call_args.kwargs["parent_id"] == "parent-id"

    def test_create_with_parent_resolves_labels_in_the_parents_team(self, cli_runner):
        """CHT-1709: labels are looked up in the team of the parent's
        project, not the current team."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value={
            "id": "parent-id", "identifier": "OTH-1", "project_id": "other-project", "project_key": "OTH",
        })
        client.get_project = MagicMock(return_value={"id": "other-project", "team_id": "other-team"})
        client.get_labels = MagicMock(return_value=[{"id": "label-there", "name": "Bug"}])
        client.create_issue = MagicMock(return_value={"id": "new-id", "identifier": "OTH-2", "title": "Sub"})

        result = cli_runner.invoke(cli, ['issue', 'create', 'Sub', '--parent', 'OTH-1', '--label', 'bug'])

        assert result.exit_code == 0, result.output
        client.get_project.assert_called_once_with("other-project")
        client.get_labels.assert_called_once_with("other-team", limit=1000)
        assert client.create_issue.call_args.kwargs["label_ids"] == ["label-there"]

    def test_create_with_project_resolves_labels_in_that_projects_team(self, cli_runner):
        """CHT-1709 (PR #394 review): --project naming a project in another
        team looks labels up in that team too."""
        from cli.main import cli, client

        client.get_project = MagicMock(return_value={"id": "other-project", "team_id": "other-team"})
        client.get_labels = MagicMock(return_value=[{"id": "label-there", "name": "Bug"}])
        client.create_issue = MagicMock(return_value={"id": "new-id", "identifier": "OTH-2", "title": "X"})

        with patch('cli.main.resolve_project_id', return_value='other-project'):
            result = cli_runner.invoke(cli, ['issue', 'create', 'X', '--project', 'OTH', '--label', 'bug'])

        assert result.exit_code == 0, result.output
        client.get_project.assert_called_once_with("other-project")
        client.get_labels.assert_called_once_with("other-team", limit=1000)
        assert client.create_issue.call_args.kwargs["label_ids"] == ["label-there"]

    def test_create_with_assignee_resolves_in_the_current_team(self, cli_runner):
        """CHT-1951: --assignee takes a name, and the issue is created
        assigned (one request, not create then update)."""
        from cli.main import cli, client

        client.get_team_members = MagicMock(return_value=[{"user_id": "u-alex", "user_name": "Alex"}])
        client.get_team_agents = MagicMock(return_value=[])
        client.create_issue = MagicMock(return_value={"id": "new-id", "identifier": "CHT-2", "title": "X"})
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'create', 'X', '--assignee', 'alex'])

        assert result.exit_code == 0, result.output
        client.get_team_members.assert_called_once_with("test-team-123")
        assert client.create_issue.call_args.kwargs["assignee_id"] == "u-alex"
        client.update_issue.assert_not_called()

    def test_create_with_parent_resolves_the_assignee_in_the_parents_team(self, cli_runner):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value={
            "id": "parent-id", "identifier": "OTH-1", "project_id": "other-project", "project_key": "OTH",
        })
        client.get_project = MagicMock(return_value={"id": "other-project", "team_id": "other-team"})
        client.get_team_members = MagicMock(return_value=[{"user_id": "u-alex", "user_name": "Alex"}])
        client.get_team_agents = MagicMock(return_value=[])
        client.get_labels = MagicMock(return_value=[{"id": "label-there", "name": "Bug"}])
        client.create_issue = MagicMock(return_value={"id": "new-id", "identifier": "OTH-2", "title": "Sub"})

        result = cli_runner.invoke(
            cli, ['issue', 'create', 'Sub', '--parent', 'OTH-1', '--assignee', 'Alex', '--label', 'bug'],
        )

        assert result.exit_code == 0, result.output
        client.get_project.assert_called_once_with("other-project")
        client.get_team_members.assert_called_once_with("other-team")
        client.get_labels.assert_called_once_with("other-team", limit=1000)
        assert client.create_issue.call_args.kwargs["assignee_id"] == "u-alex"

    def test_create_with_me_as_assignee(self, cli_runner):
        from cli.main import cli, client

        client.get_me = MagicMock(return_value={"id": "u-me"})
        client.create_issue = MagicMock(return_value={"id": "new-id", "identifier": "CHT-2", "title": "X"})

        result = cli_runner.invoke(cli, ['issue', 'create', 'X', '--assignee', 'me'])

        assert result.exit_code == 0, result.output
        assert client.create_issue.call_args.kwargs["assignee_id"] == "u-me"

    def test_create_with_unassigned_is_the_default(self, cli_runner):
        from cli.main import cli, client

        client.get_team_members = MagicMock()
        client.create_issue = MagicMock(return_value={"id": "new-id", "identifier": "CHT-2", "title": "X"})

        result = cli_runner.invoke(cli, ['issue', 'create', 'X', '--assignee', 'Unassigned'])

        assert result.exit_code == 0, result.output
        assert "assignee_id" not in client.create_issue.call_args.kwargs
        client.get_team_members.assert_not_called()

    def test_create_with_an_unknown_assignee_creates_nothing(self, cli_runner):
        from cli.main import cli, client

        client.get_team_members = MagicMock(return_value=[])
        client.get_team_agents = MagicMock(return_value=[])
        client.create_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'create', 'X', '--assignee', 'nobody'])

        assert result.exit_code != 0
        assert "Assignee not found: 'nobody'" in result.output
        client.create_issue.assert_not_called()

    def test_create_with_parent_needs_no_current_project(self, cli_runner):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value={
            "id": "parent-id", "identifier": "OTH-1", "project_id": "other-project", "project_key": "OTH",
        })
        client.create_issue = MagicMock(return_value={"id": "new-id", "identifier": "OTH-2", "title": "Sub"})

        with patch('cli.main.get_current_project', return_value=None):
            result = cli_runner.invoke(cli, ['issue', 'create', 'Sub', '--parent', 'OTH-1'])

        assert result.exit_code == 0, result.output
        assert client.create_issue.call_args.args[0] == "other-project"

    def test_create_with_parent_refuses_another_project(self, cli_runner):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value={
            "id": "parent-id", "identifier": "OTH-1", "project_id": "other-project", "project_key": "OTH",
        })
        client.create_issue = MagicMock()

        with patch('cli.main.resolve_project_id', return_value='test-project-123'):
            result = cli_runner.invoke(cli, ['issue', 'create', 'Sub', '--parent', 'OTH-1', '--project', 'CHT'])

        assert result.exit_code != 0
        assert "OTH-1 is in project OTH, not CHT" in result.output
        client.create_issue.assert_not_called()

    def test_create_with_parent_accepts_its_own_project(self, cli_runner):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value={
            "id": "parent-id", "identifier": "OTH-1", "project_id": "other-project", "project_key": "OTH",
        })
        client.create_issue = MagicMock(return_value={"id": "new-id", "identifier": "OTH-2", "title": "Sub"})

        with patch('cli.main.resolve_project_id', return_value='other-project'):
            result = cli_runner.invoke(cli, ['issue', 'create', 'Sub', '--parent', 'OTH-1', '--project', 'oth'])

        assert result.exit_code == 0, result.output
        assert client.create_issue.call_args.args[0] == "other-project"

    def test_create_with_sprint(self, cli_runner):
        """issue create --sprint current assigns to sprint."""
        from cli.main import cli, client

        client.create_issue = MagicMock(return_value={
            "id": "new-id",
            "identifier": "CHT-200",
            "title": "Sprint Issue",
        })

        with patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-1'):
            result = cli_runner.invoke(cli, [
                'issue', 'create', 'Sprint Issue', '--sprint', 'current',
            ])

        assert result.exit_code == 0
        call_kwargs = client.create_issue.call_args[1]
        assert call_kwargs.get('sprint_id') == 'sprint-uuid-1'


class TestIssueComment:
    """Tests for issue comment command."""

    def test_comment_adds_comment(self, cli_runner):
        """issue comment adds a comment."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value={
            "id": "issue-uuid-123",
            "identifier": "CHT-100",
        })
        client.create_comment = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'comment', 'CHT-100', 'This is a comment.'])

        assert result.exit_code == 0
        assert 'Comment added' in result.output
        client.create_comment.assert_called_once_with('issue-uuid-123', 'This is a comment.')
