"""Tests for epic create, list, show commands (CHT-887).

Tests cover: epic create (basic, options, labels, sprint, project override),
epic list (table with progress, status filter, JSON, empty),
epic show (detailed view, sub-issues, non-epic rejection, JSON).
"""
import json
from unittest.mock import patch, MagicMock
import pytest



@pytest.fixture(autouse=True)
def _no_epic_progress_call(monkeypatch):
    """`epic list` also reads the progress endpoint (CHT-1902); tests
    that don't care get an empty answer instead of a network call."""
    from unittest.mock import MagicMock
    from cli.main import client
    monkeypatch.setattr(client, "get_project_epic_progress", MagicMock(return_value={"epics": []}), raising=False)

@pytest.fixture(autouse=True)
def mock_dependencies(patched_client, patched_auth, patched_project):
    """Mock client, config, and auth before importing main."""
    yield


@pytest.fixture
def sample_epic():
    """Standard epic for testing."""
    return {
        "id": "epic-uuid-123",
        "identifier": "CHT-50",
        "title": "User Authentication",
        "status": "in_progress",
        "priority": "high",
        "issue_type": "epic",
        "estimate": 13,
        "description": "Implement user auth.",
    }


class TestEpicCreate:
    """Tests for epic create command."""

    def test_create_off_scale_estimate_warns_but_succeeds(self, cli_runner):
        """CHT-1407: `epic create --estimate` warns on stderr like `issue create`
        does when the value is off the project's declared scale; the epic is
        still created and the command exits 0."""
        from cli.main import cli, client

        client.create_issue = MagicMock(return_value={"id": "new-id", "identifier": "CHT-200", "title": "E"})
        client.get_project = MagicMock(return_value={"id": "proj-1", "estimate_scale": "powers_of_2"})

        result = cli_runner.invoke(cli, ['epic', 'create', 'E', '--estimate', '5'])

        assert result.exit_code == 0, result.output
        assert client.create_issue.call_args[1]["estimate"] == 5
        assert "Warning: Estimate 5 is not on this project's powers_of_2 scale" in result.stderr

        client.create_issue.reset_mock()
        result = cli_runner.invoke(cli, ['epic', 'create', 'E', '--estimate', '4'])
        assert result.exit_code == 0, result.output
        assert "Warning" not in result.output

    def test_create_and_update_say_which_handles_reached_nobody(self, cli_runner):
        """CHT-2270: on stderr, so --json stays clean."""
        from cli.main import cli, client

        row = {"id": "new-id", "identifier": "CHT-200", "title": "E", "project_id": "proj-1", "status": "todo",
               "warnings": ["@nobody matches nobody"]}
        client.create_issue = MagicMock(return_value=row)
        client.update_issue = MagicMock(return_value=row)
        client.get_issue_by_identifier = MagicMock(return_value=row)
        for args in (['epic', 'create', 'E', '--description', 'ask @nobody'],
                     ['issue', 'create', 'E', '--description', 'ask @nobody'],
                     ['issue', 'update', 'CHT-200', '--description', 'ask @nobody']):
            result = cli_runner.invoke(cli, args)
            assert result.exit_code == 0, result.output
            assert "Warning: @nobody matches nobody" in result.stderr, args
        client.get_issue_by_identifier.return_value = {k: v for k, v in row.items() if k != "warnings"}
        result = cli_runner.invoke(cli, ['issue', 'update', 'CHT-200', '--description', 'ask @nobody', '--json'])
        assert json.loads(result.stdout)["warnings"] == row["warnings"]

    def test_show_renders_a_zero_point_estimate_as_zero(self, cli_runner):
        """CHT-1406: 0 is a real estimate, not "-"."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value={
            "id": "e1", "identifier": "CHT-9", "title": "Zero", "status": "todo", "priority": "medium",
            "issue_type": "epic", "estimate": 0, "description": "",
        })
        client.get_sub_issues = MagicMock(return_value=[
            {"id": "s1", "identifier": "CHT-10", "title": "Sub", "status": "todo", "estimate": 0, "priority": "medium"},
        ])
        result = cli_runner.invoke(cli, ['epic', 'show', 'CHT-9'])
        assert result.exit_code == 0, result.output
        assert "Estimate: 0 points" in result.output
        assert "- points" not in result.output
        sub_row = next(line for line in result.output.splitlines() if "CHT-10" in line)
        assert " 0 " in sub_row and " - " not in sub_row

        client.get_issues = MagicMock(return_value=[{
            "id": "e1", "identifier": "CHT-9", "title": "Zero", "status": "todo", "priority": "medium",
            "issue_type": "epic", "estimate": 0,
        }])
        result = cli_runner.invoke(cli, ['epic', 'list'])
        assert result.exit_code == 0, result.output
        epic_row = next(line for line in result.output.splitlines() if "CHT-9" in line)
        cells = [c.strip() for c in epic_row.strip("│ ").split("│")]
        assert cells[4] == "0"  # the Estimate column

    def test_create_basic(self, cli_runner):
        """epic create with title creates epic."""
        from cli.main import cli, client

        client.create_issue = MagicMock(return_value={
            "id": "new-id",
            "identifier": "CHT-200",
            "title": "New Epic",
        })

        result = cli_runner.invoke(cli, ['epic', 'create', 'New Epic'])

        assert result.exit_code == 0
        assert 'CHT-200' in result.output
        assert 'created' in result.output.lower()
        call_kwargs = client.create_issue.call_args[1]
        assert call_kwargs['issue_type'] == 'epic'

    def test_create_with_options(self, cli_runner):
        """epic create with all options."""
        from cli.main import cli, client

        client.create_issue = MagicMock(return_value={
            "id": "new-id",
            "identifier": "CHT-200",
            "title": "Big Epic",
        })

        result = cli_runner.invoke(cli, [
            'epic', 'create', 'Big Epic',
            '--description', 'A big epic',
            '--priority', 'urgent',
            '--estimate', '21',
        ])

        assert result.exit_code == 0
        call_kwargs = client.create_issue.call_args[1]
        assert call_kwargs['priority'] == 'urgent'
        assert call_kwargs['estimate'] == 21

    def test_create_no_title(self, cli_runner):
        """epic create without title shows error."""
        from cli.main import cli

        result = cli_runner.invoke(cli, ['epic', 'create'])

        assert result.exit_code != 0
        assert 'Title is required' in result.output

    def test_create_with_labels(self, cli_runner):
        """epic create --label resolves and includes label IDs."""
        from cli.main import cli, client

        client.get_labels = MagicMock(return_value=[
            {"id": "label-1", "name": "frontend"},
            {"id": "label-2", "name": "backend"},
        ])
        client.create_issue = MagicMock(return_value={
            "id": "new-id",
            "identifier": "CHT-200",
            "title": "Labeled Epic",
        })

        result = cli_runner.invoke(cli, [
            'epic', 'create', 'Labeled Epic', '--label', 'frontend',
        ])

        assert result.exit_code == 0
        call_kwargs = client.create_issue.call_args[1]
        assert call_kwargs['label_ids'] == ['label-1']

    def test_create_label_not_found(self, cli_runner):
        """epic create with unknown label shows error."""
        from cli.main import cli, client

        client.get_labels = MagicMock(return_value=[
            {"id": "label-1", "name": "bug"},
        ])

        result = cli_runner.invoke(cli, [
            'epic', 'create', 'Epic', '--label', 'nonexistent',
        ])

        assert result.exit_code != 0
        assert 'not found' in result.output.lower()

    def test_create_with_sprint(self, cli_runner):
        """epic create --sprint current assigns sprint."""
        from cli.main import cli, client

        client.create_issue = MagicMock(return_value={
            "id": "new-id",
            "identifier": "CHT-200",
            "title": "Sprint Epic",
        })

        with patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-1'):
            result = cli_runner.invoke(cli, [
                'epic', 'create', 'Sprint Epic', '--sprint', 'current',
            ])

        assert result.exit_code == 0
        call_kwargs = client.create_issue.call_args[1]
        assert call_kwargs['sprint_id'] == 'sprint-uuid-1'

    def test_create_shows_sub_issue_hint(self, cli_runner):
        """epic create output includes hint about adding sub-issues."""
        from cli.main import cli, client

        client.create_issue = MagicMock(return_value={
            "id": "new-id",
            "identifier": "CHT-200",
            "title": "Hint Epic",
        })

        result = cli_runner.invoke(cli, ['epic', 'create', 'Hint Epic'])

        assert result.exit_code == 0
        assert '--parent' in result.output
        assert 'CHT-200' in result.output

    def test_create_no_project(self, cli_runner):
        """epic create with no project selected shows error."""
        from cli.main import cli

        with patch('cli.main.get_current_project', return_value=None):
            result = cli_runner.invoke(cli, ['epic', 'create', 'No Project'])

        assert result.exit_code != 0
        assert 'No project' in result.output

    def test_create_with_project_override(self, cli_runner):
        """epic create --project uses specified project."""
        from cli.main import cli, client

        client.create_issue = MagicMock(return_value={
            "id": "new-id",
            "identifier": "OTH-1",
            "title": "Other Project Epic",
        })

        with patch('cli.main.resolve_project_id', return_value='other-project-id'):
            result = cli_runner.invoke(cli, [
                'epic', 'create', 'Other Project Epic', '--project', 'OTHER',
            ])

        assert result.exit_code == 0
        assert client.create_issue.call_args[0][0] == 'other-project-id'


class TestEpicList:
    """Tests for epic list command."""

    def test_list_with_estimate(self, cli_runner):
        """epic list displays epics with estimate."""
        from cli.main import cli, client

        client.get_issues = MagicMock(return_value=[
            {
                "id": "epic-1",
                "identifier": "CHT-50",
                "title": "Auth",
                "status": "in_progress",
                "priority": "high",
                "estimate": 13,
            },
        ])

        result = cli_runner.invoke(cli, ['epic', 'list'])

        assert result.exit_code == 0
        assert 'CHT-50' in result.output
        assert '13' in result.output

    def test_list_empty(self, cli_runner):
        """epic list with no epics shows message."""
        from cli.main import cli, client

        client.get_issues = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['epic', 'list'])

        assert result.exit_code == 0
        assert 'No epics found' in result.output

    def test_list_no_sub_issues(self, cli_runner):
        """epic list with no sub-issues shows dash."""
        from cli.main import cli, client

        client.get_issues = MagicMock(return_value=[
            {
                "id": "epic-1",
                "identifier": "CHT-50",
                "title": "Empty Epic",
                "status": "backlog",
                "priority": "low",
            },
        ])
        client.get_sub_issues = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['epic', 'list'])

        assert result.exit_code == 0

    def test_list_status_filter(self, cli_runner):
        """epic list --status filters by status."""
        from cli.main import cli, client

        client.get_issues = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['epic', 'list', '--status', 'in_progress'])

        assert result.exit_code == 0
        call_kwargs = client.get_issues.call_args[1]
        assert call_kwargs['status'] == 'in_progress'

    def test_list_invalid_status(self, cli_runner):
        """epic list --status invalid shows error."""
        from cli.main import cli, client

        client.get_issues = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['epic', 'list', '--status', 'invalid'])

        assert result.exit_code != 0

    def test_list_json(self, cli_runner):
        """epic list --json includes sub_issues."""
        from cli.main import cli, client

        client.get_issues = MagicMock(return_value=[
            {
                "id": "epic-1",
                "identifier": "CHT-50",
                "title": "Auth",
                "status": "in_progress",
                "priority": "high",
            },
        ])
        client.get_sub_issues = MagicMock(return_value=[{"status": "done"}])

        result = cli_runner.invoke(cli, ['epic', 'list', '--json'])

        assert result.exit_code == 0
        assert 'sub_issues' in result.output


class TestEpicShow:
    """Tests for epic show command."""

    def test_show_epic_with_sub_issues(self, cli_runner, sample_epic):
        """epic show displays epic details and sub-issue tree."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=sample_epic)
        client.get_sub_issues = MagicMock(return_value=[
            {
                "identifier": "CHT-51", "title": "Login page",
                "status": "done", "priority": "high", "estimate": 3,
            },
            {
                "identifier": "CHT-52", "title": "OAuth integration",
                "status": "in_progress", "priority": "medium", "estimate": 5,
            },
        ])

        result = cli_runner.invoke(cli, ['epic', 'show', 'CHT-50'])

        assert result.exit_code == 0
        assert 'CHT-50' in result.output
        assert 'User Authentication' in result.output
        assert 'CHT-51' in result.output
        assert 'CHT-52' in result.output
        assert '1/2 done' in result.output

    def test_show_epic_no_sub_issues(self, cli_runner, sample_epic):
        """epic show with no sub-issues shows hint."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=sample_epic)
        client.get_sub_issues = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['epic', 'show', 'CHT-50'])

        assert result.exit_code == 0
        assert '--parent' in result.output

    def test_show_non_epic_rejected(self, cli_runner):
        """epic show for non-epic issue shows warning."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value={
            "id": "issue-1",
            "identifier": "CHT-100",
            "title": "Regular Issue",
            "issue_type": "task",
        })

        result = cli_runner.invoke(cli, ['epic', 'show', 'CHT-100'])

        assert result.exit_code == 0
        assert 'not an epic' in result.output.lower()

    def test_show_json(self, cli_runner, sample_epic):
        """epic show --json includes sub_issues and comments."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=sample_epic)
        client.get_comments = MagicMock(return_value=[])
        client.get_sub_issues = MagicMock(return_value=[{"status": "done"}])

        result = cli_runner.invoke(cli, ['epic', 'show', 'CHT-50', '--json'])

        assert result.exit_code == 0
        assert 'sub_issues' in result.output
        assert 'comments' in result.output
