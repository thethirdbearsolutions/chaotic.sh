"""Tests for issue show and issue update CLI commands (CHT-724).

Tests for single/multi issue show, JSON output, and issue update
with status, priority, sprint, and label options.
"""
import json
from unittest.mock import patch, MagicMock
import pytest


@pytest.fixture(autouse=True)
def mock_dependencies(patched_client, patched_auth, patched_project):
    """Mock client, config, and auth before importing main."""
    yield


@pytest.fixture
def mock_issue():
    """Standard issue for testing."""
    return {
        "id": "issue-uuid-123",
        "identifier": "CHT-100",
        "title": "Fix the widget",
        "description": "The widget is broken and needs fixing.",
        "status": "in_progress",
        "priority": "high",
        "issue_type": "bug",
        "estimate": 3,
        "project_id": "test-project-123",
    }


@pytest.fixture
def mock_issue_2():
    """Second issue for multi-show testing."""
    return {
        "id": "issue-uuid-456",
        "identifier": "CHT-101",
        "title": "Add new feature",
        "description": "Need a new feature.",
        "status": "backlog",
        "priority": "medium",
        "issue_type": "feature",
        "estimate": 5,
        "project_id": "test-project-123",
    }


# GET /issues/{id}/relations wire shape (IssueRelationResponse).
RELATION = {
    "id": "rel-1-uuid-abcdef",
    "issue_id": "issue-uuid-123",
    "related_issue_id": "issue-uuid-7",
    "relation_type": "blocks",
    "created_at": "2026-09-13T13:57:58.332760Z",
    "related_issue_identifier": "CHT-7",
    "related_issue_title": "Upstream",
    "related_issue_status": "in_progress",
    "direction": "outgoing",
}


class TestIssueShowSingle:
    """Tests for issue show with a single identifier."""

    def test_show_single_issue(self, cli_runner, mock_issue):
        """issue show CHT-100 displays detailed view."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_comments = MagicMock(return_value=[])
        client.get_pending_issue_rituals = MagicMock(return_value={
            "pending_rituals": [], "completed_rituals": [],
        })
        client.list_attachments = MagicMock(return_value=[])
        client.get_relations = MagicMock(return_value=[])
        client.get_issue_documents = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'show', 'CHT-100'])

        assert result.exit_code == 0
        assert 'CHT-100' in result.output
        assert 'Fix the widget' in result.output
        assert 'In Progress' in result.output
        assert 'High' in result.output
        assert 'Bug' in result.output
        assert '3' in result.output  # estimate
        assert 'widget is broken' in result.output  # description

    def test_show_single_issue_with_comments(self, cli_runner, mock_issue):
        """issue show renders comments with author and date."""
        from cli.main import cli, client

        comments = [
            {
                "content": "Working on this now.",
                "author_name": "Alice",
                "created_at": "2026-02-10T14:30:00",
            },
        ]
        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_comments = MagicMock(return_value=comments)
        client.get_pending_issue_rituals = MagicMock(return_value={
            "pending_rituals": [], "completed_rituals": [],
        })
        client.list_attachments = MagicMock(return_value=[])
        client.get_relations = MagicMock(return_value=[])
        client.get_issue_documents = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'show', 'CHT-100'])

        assert result.exit_code == 0
        assert 'Alice' in result.output
        assert 'Working on this now' in result.output

    def test_show_single_issue_with_ritual_attestations(self, cli_runner, mock_issue):
        """issue show renders completed ritual attestations."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_comments = MagicMock(return_value=[])
        client.get_pending_issue_rituals = MagicMock(return_value={
            "pending_rituals": [],
            "completed_rituals": [
                {
                    "name": "run-tests",
                    "attestation": {
                        "note": "All tests pass.",
                        "attested_by_name": "Bot",
                    },
                },
            ],
        })
        client.list_attachments = MagicMock(return_value=[])
        client.get_relations = MagicMock(return_value=[])
        client.get_issue_documents = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'show', 'CHT-100'])

        assert result.exit_code == 0
        assert 'run-tests' in result.output
        assert 'All tests pass' in result.output

    def test_show_no_args_shows_usage(self, cli_runner):
        """issue show without args shows usage message."""
        from cli.main import cli

        result = cli_runner.invoke(cli, ['issue', 'show'])

        assert result.exit_code == 0
        assert 'Usage' in result.output

    def test_show_api_error(self, cli_runner):
        """issue show with nonexistent identifier shows error."""
        from cli.main import cli, client
        # Use APIError from cli.main to match the class bound in handle_error
        from cli.main import APIError

        client.get_issue_by_identifier = MagicMock(
            side_effect=APIError("Issue not found"),
        )

        result = cli_runner.invoke(cli, ['issue', 'show', 'CHT-999'])

        assert result.exit_code != 0
        assert 'Issue not found' in result.output


class TestIssueShowParentSubIssues:
    """Tests for parent and sub-issue display in issue show (CHT-823)."""

    def test_show_parent_info(self, cli_runner, mock_issue):
        """issue show displays parent issue when parent_id is set."""
        from cli.main import cli, client

        mock_issue['parent_id'] = 'parent-uuid'
        parent_issue = {
            "id": "parent-uuid",
            "identifier": "CHT-50",
            "title": "CLI Epic support",
        }
        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_issue = MagicMock(return_value=parent_issue)
        client.get_comments = MagicMock(return_value=[])
        client.get_sub_issues = MagicMock(return_value=[])
        client.get_pending_issue_rituals = MagicMock(return_value={
            "pending_rituals": [], "completed_rituals": [],
        })
        client.list_attachments = MagicMock(return_value=[])
        client.get_relations = MagicMock(return_value=[])
        client.get_issue_documents = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'show', 'CHT-100'])

        assert result.exit_code == 0
        assert 'CHT-50' in result.output
        assert 'CLI Epic support' in result.output
        client.get_issue.assert_called_once_with('parent-uuid')

    def test_show_sub_issue_summary(self, cli_runner, mock_issue):
        """issue show displays sub-issue count when children exist."""
        from cli.main import cli, client

        sub_issues = [
            {"id": "sub-1", "status": "done"},
            {"id": "sub-2", "status": "in_progress"},
            {"id": "sub-3", "status": "done"},
            {"id": "sub-4", "status": "todo"},
            {"id": "sub-5", "status": "canceled"},
        ]
        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_comments = MagicMock(return_value=[])
        client.get_sub_issues = MagicMock(return_value=sub_issues)
        client.get_pending_issue_rituals = MagicMock(return_value={
            "pending_rituals": [], "completed_rituals": [],
        })
        client.list_attachments = MagicMock(return_value=[])
        client.get_relations = MagicMock(return_value=[])
        client.get_issue_documents = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'show', 'CHT-100'])

        assert result.exit_code == 0
        assert '3/5 done' in result.output  # 2 done + 1 canceled = 3

    def test_show_no_sub_issues_hides_section(self, cli_runner, mock_issue):
        """issue show hides sub-issue section when no children."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_comments = MagicMock(return_value=[])
        client.get_sub_issues = MagicMock(return_value=[])
        client.get_pending_issue_rituals = MagicMock(return_value={
            "pending_rituals": [], "completed_rituals": [],
        })
        client.list_attachments = MagicMock(return_value=[])
        client.get_relations = MagicMock(return_value=[])
        client.get_issue_documents = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'show', 'CHT-100'])

        assert result.exit_code == 0
        assert 'Sub-issues' not in result.output

    def test_show_linked_documents(self, cli_runner, mock_issue):
        """issue show displays linked documents."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_comments = MagicMock(return_value=[])
        client.get_sub_issues = MagicMock(return_value=[])
        client.get_pending_issue_rituals = MagicMock(return_value={
            "pending_rituals": [], "completed_rituals": [],
        })
        client.list_attachments = MagicMock(return_value=[])
        client.get_relations = MagicMock(return_value=[])
        client.get_issue_documents = MagicMock(return_value=[
            {"title": "Design Doc", "icon": "📐"},
            {"title": "API Spec", "icon": None},
        ])

        result = cli_runner.invoke(cli, ['issue', 'show', 'CHT-100'])

        assert result.exit_code == 0
        assert 'Linked Documents' in result.output
        assert 'Design Doc' in result.output
        assert 'API Spec' in result.output

    def test_show_relations_section(self, cli_runner, mock_issue):
        """CHT-1431: the detail view lists relations, blockers included."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_comments = MagicMock(return_value=[])
        client.get_sub_issues = MagicMock(return_value=[])
        client.get_pending_issue_rituals = MagicMock(return_value={
            "pending_rituals": [], "completed_rituals": [],
        })
        client.list_attachments = MagicMock(return_value=[])
        client.get_relations = MagicMock(return_value=[
            {**RELATION, "relation_type": "blocked_by", "direction": "incoming"},
            {"id": "malformed"},
        ])
        client.get_issue_documents = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'show', 'CHT-100'])

        assert result.exit_code == 0, result.output
        assert 'Relations:' in result.output
        assert 'Blocked By CHT-7: Upstream (In Progress)' in result.output

    def test_show_relations_unavailable(self, cli_runner, mock_issue):
        """Review #4: a failed relations call says so instead of looking like none."""
        from cli.main import cli, client, APIError

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_comments = MagicMock(return_value=[])
        client.get_sub_issues = MagicMock(return_value=[])
        client.get_pending_issue_rituals = MagicMock(return_value={
            "pending_rituals": [], "completed_rituals": [],
        })
        client.list_attachments = MagicMock(return_value=[])
        client.get_relations = MagicMock(side_effect=APIError("boom"))
        client.get_issue_documents = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'show', 'CHT-100'])

        assert result.exit_code == 0, result.output
        assert '(relations unavailable)' in result.output
        assert 'Relations:' not in result.output

    def test_show_incoming_duplicate(self, cli_runner, mock_issue):
        """Review #1: 'CHT-7 duplicates this' renders as Duplicated By, not Duplicates."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_comments = MagicMock(return_value=[])
        client.get_sub_issues = MagicMock(return_value=[])
        client.get_pending_issue_rituals = MagicMock(return_value={
            "pending_rituals": [], "completed_rituals": [],
        })
        client.list_attachments = MagicMock(return_value=[])
        client.get_relations = MagicMock(return_value=[
            {**RELATION, "relation_type": "duplicates", "direction": "incoming"},
        ])
        client.get_issue_documents = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'show', 'CHT-100'])

        assert result.exit_code == 0, result.output
        assert 'Duplicated By CHT-7: Upstream' in result.output

    def test_show_parent_api_failure_graceful(self, cli_runner, mock_issue):
        """issue show handles parent API failure gracefully."""
        from cli.main import cli, client, APIError

        mock_issue['parent_id'] = 'deleted-parent'
        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_issue = MagicMock(side_effect=APIError("Not found"))
        client.get_comments = MagicMock(return_value=[])
        client.get_sub_issues = MagicMock(return_value=[])
        client.get_pending_issue_rituals = MagicMock(return_value={
            "pending_rituals": [], "completed_rituals": [],
        })
        client.list_attachments = MagicMock(return_value=[])
        client.get_relations = MagicMock(return_value=[])
        client.get_issue_documents = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'show', 'CHT-100'])

        assert result.exit_code == 0
        assert 'unable to load' in result.output

    def test_show_sub_issues_api_failure_graceful(self, cli_runner, mock_issue):
        """issue show handles sub-issues API failure gracefully."""
        from cli.main import cli, client, APIError

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_comments = MagicMock(return_value=[])
        client.get_sub_issues = MagicMock(side_effect=APIError("Not supported"))
        client.get_pending_issue_rituals = MagicMock(return_value={
            "pending_rituals": [], "completed_rituals": [],
        })
        client.list_attachments = MagicMock(return_value=[])
        client.get_relations = MagicMock(return_value=[])
        client.get_issue_documents = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'show', 'CHT-100'])

        assert result.exit_code == 0
        assert 'Sub-issues' not in result.output


class TestIssueShowMulti:
    """Tests for issue show with multiple identifiers."""

    def test_show_multiple_issues(self, cli_runner, mock_issue, mock_issue_2):
        """issue show CHT-100 CHT-101 displays compact table."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(
            side_effect=[mock_issue, mock_issue_2],
        )
        client.list_attachments = MagicMock(return_value=[])
        client.get_relations = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'show', 'CHT-100', 'CHT-101'])

        assert result.exit_code == 0
        assert 'CHT-100' in result.output
        assert 'CHT-101' in result.output
        assert 'Fix the widget' in result.output
        assert 'Add new feature' in result.output

    def test_show_multi_with_error_still_shows_table(self, cli_runner, mock_issue):
        """Multi-show with one bad identifier shows error in table row."""
        from cli.main import cli, client
        from cli.main import APIError

        client.get_issue_by_identifier = MagicMock(
            side_effect=[mock_issue, APIError("Not found")],
        )

        result = cli_runner.invoke(cli, ['issue', 'show', 'CHT-100', 'CHT-999'])

        assert result.exit_code == 0
        assert 'CHT-100' in result.output
        assert 'Error' in result.output


class TestIssueShowJson:
    """Tests for issue show --json output."""

    def test_show_single_json(self, cli_runner, mock_issue):
        """issue show CHT-100 --json outputs JSON with sub_issues."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_comments = MagicMock(return_value=[])
        client.get_sub_issues = MagicMock(return_value=[{"id": "sub-1", "status": "done"}])
        client.list_attachments = MagicMock(return_value=[])
        client.get_relations = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'show', 'CHT-100', '--json'])

        assert result.exit_code == 0
        data = json.loads(result.stdout)
        assert data['identifier'] == 'CHT-100'
        assert data['title'] == 'Fix the widget'
        assert data['sub_issues'] == [{"id": "sub-1", "status": "done"}]

    def test_show_single_json_includes_relations(self, cli_runner, mock_issue):
        """CHT-1431: view --json carries the issue's relations, as the API returns them."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_comments = MagicMock(return_value=[])
        client.get_sub_issues = MagicMock(return_value=[])
        client.list_attachments = MagicMock(return_value=[])
        client.get_relations = MagicMock(return_value=[RELATION])

        result = cli_runner.invoke(cli, ['issue', 'view', 'CHT-100', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data['relations'] == [RELATION]
        client.get_relations.assert_called_once_with(mock_issue['id'])

    def test_show_single_json_relations_api_error(self, cli_runner, mock_issue):
        """A failing relations call leaves relations empty instead of failing the view."""
        from cli.main import cli, client, APIError

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_comments = MagicMock(return_value=[])
        client.get_sub_issues = MagicMock(return_value=[])
        client.list_attachments = MagicMock(return_value=[])
        client.get_relations = MagicMock(side_effect=APIError("boom"))

        result = cli_runner.invoke(cli, ['issue', 'view', 'CHT-100', '--json'])

        assert result.exit_code == 0, result.output
        # null, not []: an API error must not read as "no blockers" (review #2)
        assert json.loads(result.stdout)['relations'] is None

    def test_show_multi_json_includes_relations(self, cli_runner, mock_issue, mock_issue_2):
        """Review #3: every --json shape of view carries relations."""
        from cli.main import cli, client, APIError

        client.get_issue_by_identifier = MagicMock(side_effect=[mock_issue, mock_issue_2])
        client.list_attachments = MagicMock(return_value=[])
        client.get_relations = MagicMock(side_effect=[[RELATION], APIError("boom")])

        result = cli_runner.invoke(cli, ['issue', 'view', 'CHT-100', 'CHT-101', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data[0]['relations'] == [RELATION]
        assert data[1]['relations'] is None

    def test_show_multi_json(self, cli_runner, mock_issue, mock_issue_2):
        """issue show CHT-100 CHT-101 --json outputs JSON array."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(
            side_effect=[mock_issue, mock_issue_2],
        )
        client.list_attachments = MagicMock(return_value=[])
        client.get_relations = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'show', 'CHT-100', 'CHT-101', '--json'])

        assert result.exit_code == 0
        data = json.loads(result.stdout)
        assert len(data) == 2
        assert data[0]['identifier'] == 'CHT-100'
        assert data[1]['identifier'] == 'CHT-101'


class TestIssueUpdateStatus:
    """Tests for issue update --status."""

    def test_update_status(self, cli_runner, mock_issue):
        """issue update CHT-100 --status done updates status."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'update', 'CHT-100', '--status', 'done'])

        assert result.exit_code == 0
        assert 'CHT-100 updated' in result.output
        client.update_issue.assert_called_once_with('issue-uuid-123', status='done')

    def test_update_priority(self, cli_runner, mock_issue):
        """issue update CHT-100 --priority urgent updates priority."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'update', 'CHT-100', '--priority', 'urgent'])

        assert result.exit_code == 0
        client.update_issue.assert_called_once_with('issue-uuid-123', priority='urgent')

    def test_update_multiple_fields(self, cli_runner, mock_issue):
        """issue update with multiple options sends all fields."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, [
            'issue', 'update', 'CHT-100',
            '--status', 'in_progress', '--priority', 'high',
        ])

        assert result.exit_code == 0
        client.update_issue.assert_called_once_with(
            'issue-uuid-123', status='in_progress', priority='high',
        )

    def test_update_no_options_shows_warning(self, cli_runner, mock_issue):
        """issue update without any options shows warning."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)

        result = cli_runner.invoke(cli, ['issue', 'update', 'CHT-100'])

        assert result.exit_code == 0
        assert 'No updates provided' in result.output

    def test_update_empty_title_sent_to_api(self, cli_runner, mock_issue):
        """issue update --title '' sends empty string to API (consistent with --description)."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'update', 'CHT-100', '--title', ''])

        assert result.exit_code == 0
        client.update_issue.assert_called_once_with('issue-uuid-123', title='')


class TestIssueUpdateSprint:
    """Tests for issue update --sprint."""

    def test_update_sprint_current(self, cli_runner, mock_issue):
        """issue update --sprint current assigns to active sprint."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_issue = MagicMock()

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-123') as mock_resolve:
            result = cli_runner.invoke(cli, [
                'issue', 'update', 'CHT-100', '--sprint', 'current',
            ])

        assert result.exit_code == 0
        mock_resolve.assert_called_once_with('current', 'test-project-123')
        client.update_issue.assert_called_once_with(
            'issue-uuid-123', sprint_id='sprint-uuid-123',
        )

    def test_update_sprint_none_unassigns(self, cli_runner, mock_issue):
        """issue update --sprint none unassigns from sprint."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, [
            'issue', 'update', 'CHT-100', '--sprint', 'none',
        ])

        assert result.exit_code == 0
        client.update_issue.assert_called_once_with(
            'issue-uuid-123', sprint_id=None,
        )


class TestIssueUpdateLabels:
    """Tests for issue update --label and --remove-label."""

    def test_add_label(self, cli_runner, mock_issue):
        """issue update --label bug adds label."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_labels = MagicMock(return_value=[
            {"id": "label-1", "name": "bug"},
            {"id": "label-2", "name": "feature"},
        ])
        client.add_label_to_issue = MagicMock()

        with patch('cli.main.get_current_team', return_value='test-team-123'):
            result = cli_runner.invoke(cli, [
                'issue', 'update', 'CHT-100', '--label', 'bug',
            ])

        assert result.exit_code == 0
        client.add_label_to_issue.assert_called_once_with('issue-uuid-123', 'label-1')
        assert 'Added label: bug' in result.output

    def test_a_label_given_twice_is_added_once(self, cli_runner, mock_issue):
        """CHT-1806: --label bug --label BUG adds and reports it once."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_labels = MagicMock(return_value=[{"id": "label-1", "name": "bug"}])
        client.add_label_to_issue = MagicMock()

        with patch('cli.main.get_current_team', return_value='test-team-123'):
            result = cli_runner.invoke(cli, [
                'issue', 'update', 'CHT-100', '--label', 'bug', '--label', 'BUG',
            ])

        assert result.exit_code == 0, result.output
        client.add_label_to_issue.assert_called_once_with('issue-uuid-123', 'label-1')
        assert result.output.count('Added label: bug') == 1

    def test_remove_label(self, cli_runner, mock_issue):
        """issue update --remove-label bug removes label."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_labels = MagicMock(return_value=[
            {"id": "label-1", "name": "bug"},
        ])
        client.remove_label_from_issue = MagicMock()

        with patch('cli.main.get_current_team', return_value='test-team-123'):
            result = cli_runner.invoke(cli, [
                'issue', 'update', 'CHT-100', '--remove-label', 'bug',
            ])

        assert result.exit_code == 0
        client.remove_label_from_issue.assert_called_once_with('issue-uuid-123', 'label-1')
        assert 'Removed label: bug' in result.output

    def test_a_label_removed_twice_is_removed_once(self, cli_runner, mock_issue):
        """CHT-1806: --remove-label bug --remove-label bug, once."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_labels = MagicMock(return_value=[{"id": "label-1", "name": "bug"}])
        client.remove_label_from_issue = MagicMock()

        with patch('cli.main.get_current_team', return_value='test-team-123'):
            result = cli_runner.invoke(cli, [
                'issue', 'update', 'CHT-100', '--remove-label', 'bug', '--remove-label', 'bug',
            ])

        assert result.exit_code == 0, result.output
        client.remove_label_from_issue.assert_called_once_with('issue-uuid-123', 'label-1')
        assert result.output.count('Removed label: bug') == 1

    def test_label_not_found(self, cli_runner, mock_issue):
        """issue update --label nonexistent shows error."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_labels = MagicMock(return_value=[
            {"id": "label-1", "name": "bug"},
        ])

        with patch('cli.main.get_current_team', return_value='test-team-123'):
            result = cli_runner.invoke(cli, [
                'issue', 'update', 'CHT-100', '--label', 'nonexistent',
            ])

        assert result.exit_code != 0
        assert 'not found' in result.output.lower()


    def test_labels_resolve_in_the_issues_project_team(self, cli_runner, mock_issue):
        """CHT-1711: names are looked up in the team of the issue's project,
        not the CLI's current team."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_project = MagicMock(return_value={"id": "test-project-123", "team_id": "other-team"})
        client.get_labels = MagicMock(return_value=[{"id": "label-9", "name": "bug"}])
        client.add_label_to_issue = MagicMock()

        with patch('cli.main.get_current_team', return_value='test-team-123'), \
             patch('cli.main.get_current_project', return_value='some-other-project'):
            result = cli_runner.invoke(cli, ['issue', 'update', 'CHT-100', '--label', 'bug'])

        assert result.exit_code == 0, result.output
        client.get_project.assert_called_once_with("test-project-123")
        client.get_labels.assert_called_once_with("other-team", limit=1000)
        client.add_label_to_issue.assert_called_once_with('issue-uuid-123', 'label-9')


    def test_an_issue_in_the_current_project_skips_the_project_lookup(self, cli_runner, mock_issue):
        """Review on #396: the current project is in the current team, so
        only the labels request is made."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_project = MagicMock()
        client.get_labels = MagicMock(return_value=[{"id": "label-1", "name": "bug"}])
        client.add_label_to_issue = MagicMock()

        with patch('cli.main.get_current_team', return_value='test-team-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'):
            result = cli_runner.invoke(cli, ['issue', 'update', 'CHT-100', '--label', 'bug'])

        assert result.exit_code == 0, result.output
        client.get_project.assert_not_called()
        assert client.get_labels.call_count == 1
        client.get_labels.assert_called_once_with("test-team-123", limit=1000)
        client.add_label_to_issue.assert_called_once_with('issue-uuid-123', 'label-1')


class TestIssueUpdateErrors:
    """Tests for issue update error paths."""

    def test_update_api_error(self, cli_runner, mock_issue):
        """issue update shows error on API failure."""
        from cli.main import cli, client
        from cli.main import APIError

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_issue = MagicMock(side_effect=APIError("Permission denied"))

        result = cli_runner.invoke(cli, [
            'issue', 'update', 'CHT-100', '--status', 'done',
        ])

        assert result.exit_code != 0
        assert 'Permission denied' in result.output

    def test_update_sprint_not_found(self, cli_runner, mock_issue):
        """issue update --sprint bogus shows error when sprint not found."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', side_effect=SystemExit(1)):
            result = cli_runner.invoke(cli, [
                'issue', 'update', 'CHT-100', '--sprint', 'bogus',
            ])

        assert result.exit_code != 0


class TestIssueUpdateParent:
    """Tests for issue update --parent and --no-parent (CHT-821)."""

    def test_update_parent(self, cli_runner, mock_issue):
        """issue update CHT-100 --parent CHT-50 sets parent_id."""
        from cli.main import cli, client

        parent_issue = {"id": "parent-uuid-50", "identifier": "CHT-50", "title": "Epic"}
        client.get_issue_by_identifier = MagicMock(side_effect=[mock_issue, parent_issue])
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'update', 'CHT-100', '--parent', 'CHT-50'])

        assert result.exit_code == 0
        assert 'CHT-100 updated' in result.output
        client.update_issue.assert_called_once_with('issue-uuid-123', parent_id='parent-uuid-50')

    def test_update_no_parent(self, cli_runner, mock_issue):
        """issue update CHT-100 --no-parent clears parent_id."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'update', 'CHT-100', '--no-parent'])

        assert result.exit_code == 0
        assert 'CHT-100 updated' in result.output
        client.update_issue.assert_called_once_with('issue-uuid-123', parent_id=None)

    def test_update_parent_and_no_parent_conflict(self, cli_runner, mock_issue):
        """issue update --parent and --no-parent together is an error."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'update', 'CHT-100', '--parent', 'CHT-50', '--no-parent'])

        assert result.exit_code != 0
        assert 'Cannot use --parent and --no-parent together' in result.output
        client.update_issue.assert_not_called()

    def test_update_self_parent_rejected(self, cli_runner, mock_issue):
        """issue update CHT-100 --parent CHT-100 rejects self-parenting."""
        from cli.main import cli, client

        # get_issue_by_identifier is called twice: once for the issue, once for the parent
        # Both return the same issue, simulating self-parenting
        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'update', 'CHT-100', '--parent', 'CHT-100'])

        assert result.exit_code != 0
        assert 'cannot be its own parent' in result.output
        client.update_issue.assert_not_called()

    def test_update_parent_not_found(self, cli_runner, mock_issue):
        """issue update --parent CHT-999 shows error when parent not found."""
        from cli.main import cli, client
        from cli.main import APIError

        client.get_issue_by_identifier = MagicMock(
            side_effect=[mock_issue, APIError("Issue not found")]
        )
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'update', 'CHT-100', '--parent', 'CHT-999'])

        assert result.exit_code != 0
        assert 'Issue not found' in result.output
        client.update_issue.assert_not_called()


class TestIssueUpdateRelations:
    """Tests for issue update --blocked-by and --relates-to (CHT-887)."""

    def test_blocked_by_creates_relation(self, cli_runner, mock_issue):
        """issue update --blocked-by CHT-50 creates blocks relation."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(side_effect=[
            mock_issue,
            {"id": "blocker-uuid-50", "identifier": "CHT-50"},
        ])
        client.create_relation = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'update', 'CHT-100', '--blocked-by', 'CHT-50'])

        assert result.exit_code == 0
        client.create_relation.assert_called_once_with('blocker-uuid-50', 'issue-uuid-123', 'blocks')
        assert 'Blocked by' in result.output

    def test_relates_to_creates_relation(self, cli_runner, mock_issue):
        """issue update --relates-to CHT-60 creates relates_to relation."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(side_effect=[
            mock_issue,
            {"id": "related-uuid-60", "identifier": "CHT-60"},
        ])
        client.create_relation = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'update', 'CHT-100', '--relates-to', 'CHT-60'])

        assert result.exit_code == 0
        client.create_relation.assert_called_once_with('issue-uuid-123', 'related-uuid-60', 'relates_to')
        assert 'Related to' in result.output


class TestIssueUpdateRelationOrder:
    """CHT-2014: identifiers resolve before any write, the field update goes
    first, and a refused relation is reported without losing the rest."""

    def _issues(self, mock_issue, *others):
        return MagicMock(side_effect=[mock_issue, *others])

    def test_fields_are_sent_before_relations(self, cli_runner, mock_issue):
        from cli.main import cli, client

        calls = []
        client.get_issue_by_identifier = self._issues(mock_issue, {"id": "b-50", "identifier": "CHT-50"})
        client.update_issue = MagicMock(side_effect=lambda *a, **k: calls.append("update") or {})
        client.create_relation = MagicMock(side_effect=lambda *a: calls.append("relation"))

        result = cli_runner.invoke(cli, ['issue', 'update', 'CHT-100', '--blocked-by', 'CHT-50', '--status', 'todo'])

        assert result.exit_code == 0, result.output
        assert calls == ["update", "relation"]

    def test_a_refused_relation_keeps_the_field_update_and_the_others(self, cli_runner, mock_issue):
        from cli.main import cli, client, APIError

        client.get_issue_by_identifier = self._issues(
            mock_issue, {"id": "b-a", "identifier": "CHT-1"}, {"id": "b-b", "identifier": "CHT-2"},
        )
        client.update_issue = MagicMock(return_value={})

        def relate(blocker, blocked, kind):
            if blocker == "b-a":
                raise APIError("Creating this relation would form a cycle")

        client.create_relation = MagicMock(side_effect=relate)

        result = cli_runner.invoke(cli, [
            'issue', 'update', 'CHT-100', '--blocked-by', 'CHT-1', '--blocked-by', 'CHT-2', '--status', 'todo',
        ])

        assert result.exit_code != 0
        client.update_issue.assert_called_once_with('issue-uuid-123', status='todo')
        assert client.create_relation.call_count == 2
        assert 'was updated, but this relation was refused' in result.output
        assert 'blocked by CHT-1' in result.output and 'cycle' in result.output
        assert 'Blocked by CHT-2' in result.output

    def test_only_a_refused_relation_says_nothing_changed(self, cli_runner, mock_issue):
        from cli.main import cli, client, APIError

        client.get_issue_by_identifier = self._issues(mock_issue, {"id": "r-60", "identifier": "CHT-60"})
        client.update_issue = MagicMock()
        client.create_relation = MagicMock(side_effect=APIError("conflict"))

        result = cli_runner.invoke(cli, ['issue', 'update', 'CHT-100', '--relates-to', 'CHT-60'])

        assert result.exit_code != 0
        assert 'was not changed' in result.output
        client.update_issue.assert_not_called()

    def test_an_unknown_identifier_writes_nothing(self, cli_runner, mock_issue):
        from cli.main import cli, client, APIError

        client.get_issue_by_identifier = self._issues(
            mock_issue, {"id": "b-a", "identifier": "CHT-1"}, APIError("Issue not found"),
        )
        client.update_issue = MagicMock()
        client.create_relation = MagicMock()

        result = cli_runner.invoke(cli, [
            'issue', 'update', 'CHT-100', '--blocked-by', 'CHT-1', '--blocked-by', 'CHT-404', '--status', 'todo',
        ])

        assert result.exit_code != 0
        assert 'Issue not found' in result.output and 'nothing was updated' in result.output
        client.update_issue.assert_not_called()
        client.create_relation.assert_not_called()

    def test_itself_is_refused_before_any_write(self, cli_runner, mock_issue):
        from cli.main import cli, client

        client.get_issue_by_identifier = self._issues(mock_issue, mock_issue)
        client.update_issue = MagicMock()
        client.create_relation = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'update', 'CHT-100', '--blocked-by', 'CHT-100', '--status', 'todo'])

        assert result.exit_code != 0
        assert 'itself' in result.output
        client.update_issue.assert_not_called()
        client.create_relation.assert_not_called()


class TestIssueUpdateRelationOrderReview:
    """PR #683 review: what each failure says was applied."""

    def test_unknown_parent_writes_no_label(self, cli_runner, mock_issue):
        from cli.main import cli, client, APIError

        client.get_issue_by_identifier = MagicMock(side_effect=[mock_issue, APIError("Issue not found")])
        client.add_label_to_issue = MagicMock()
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'update', 'CHT-100', '--label', 'bug', '--parent', 'CHT-9'])

        assert result.exit_code != 0
        assert '--parent CHT-9' in result.output and 'nothing was updated' in result.output
        client.add_label_to_issue.assert_not_called()
        client.update_issue.assert_not_called()

    def test_attested_then_refused_relation_says_updated(self, cli_runner, mock_issue):
        from cli.main import cli, client, APIError

        client.get_issue_by_identifier = MagicMock(side_effect=[mock_issue, {"id": "b-2", "identifier": "CHT-2"}])
        client.get_pending_issue_rituals = MagicMock(return_value={
            "pending_rituals": [{"id": "r1", "name": "run-tests", "approval_mode": "auto"}],
        })
        client.attest_ritual_for_issue = MagicMock()
        client.create_relation = MagicMock(side_effect=APIError("would close a blocking cycle"))

        result = cli_runner.invoke(cli, [
            'issue', 'update', 'CHT-100', '--blocked-by', 'CHT-2',
            '--unceremoniously-attest-all-rituals', '--note', 'n',
        ])

        assert result.exit_code != 0
        assert 'was updated, but this relation was refused' in result.output
        assert 'was not changed' not in result.output

    def test_a_refused_field_update_names_what_was_applied(self, cli_runner, mock_issue):
        from cli.main import cli, client, APIError

        client.get_issue_by_identifier = MagicMock(side_effect=[mock_issue, {"id": "b-2", "identifier": "CHT-2"}])
        client.get_labels = MagicMock(return_value=[{"id": "l-1", "name": "bug"}])
        client.add_label_to_issue = MagicMock()
        client.update_issue = MagicMock(side_effect=APIError("Sprint is in arrears"))
        client.create_relation = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'update', 'CHT-100', '--label', 'bug', '--status', 'done', '--blocked-by', 'CHT-2'])

        assert result.exit_code != 0
        assert 'arrears' in result.output
        assert 'no relation was sent' in result.output
        client.create_relation.assert_not_called()

    def test_a_network_error_mid_loop_is_reported_not_hidden(self, cli_runner, mock_issue):
        import httpx
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(side_effect=[
            mock_issue, {"id": "b-1", "identifier": "CHT-1"}, {"id": "b-2", "identifier": "CHT-2"},
        ])
        client.update_issue = MagicMock(return_value={})

        def relate(blocker, blocked, kind):
            if blocker == "b-1":
                raise httpx.ConnectError("down")

        client.create_relation = MagicMock(side_effect=relate)

        result = cli_runner.invoke(cli, ['issue', 'update', 'CHT-100', '--status', 'todo', '--blocked-by', 'CHT-1', '--blocked-by', 'CHT-2'])

        assert result.exit_code != 0
        assert 'was updated, but not confirmed' in result.output
        assert 'CHT-1: not sent (ConnectError' in result.output
        assert client.create_relation.call_count == 2

    def test_the_same_target_twice_is_sent_once(self, cli_runner, mock_issue):
        from cli.main import cli, client

        target = {"id": "b-1", "identifier": "CHT-1"}
        client.get_issue_by_identifier = MagicMock(side_effect=[mock_issue, target, target])
        client.create_relation = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'update', 'CHT-100', '--blocked-by', 'CHT-1', '--blocked-by', 'OLD-1'])

        assert result.exit_code == 0, result.output
        client.create_relation.assert_called_once_with('b-1', 'issue-uuid-123', 'blocks')

    def test_json_partial_refusal_has_a_code(self, cli_runner, mock_issue):
        import json
        from cli.main import cli, client, APIError

        client.get_issue_by_identifier = MagicMock(side_effect=[mock_issue, {"id": "r-6", "identifier": "CHT-6"}])
        client.update_issue = MagicMock(return_value={})
        client.create_relation = MagicMock(side_effect=APIError("conflict"))

        result = cli_runner.invoke(cli, ['--json', 'issue', 'update', 'CHT-100', '--status', 'todo', '--relates-to', 'CHT-6'])

        assert result.exit_code != 0
        body = json.loads(result.stdout)
        assert body["error_code"] == "relation_refused"
        assert 'related to CHT-6' in body["error"]


class TestIssueUpdateRituals:
    """Tests for issue update --unceremoniously-attest-all-rituals (CHT-887)."""

    def test_unceremonious_attests_rituals(self, cli_runner, mock_issue):
        """--unceremoniously-attest-all-rituals attests pending auto rituals."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_pending_issue_rituals = MagicMock(return_value={
            "pending_rituals": [
                {"id": "r1", "name": "run-tests", "approval_mode": "auto"},
            ],
        })
        client.update_issue = MagicMock(return_value={**mock_issue, 'attested': ['run-tests']})

        result = cli_runner.invoke(cli, [
            'issue', 'update', 'CHT-100',
            '--unceremoniously-attest-all-rituals', '--note', 'Trivial fix',
        ])

        assert result.exit_code == 0
        client.update_issue.assert_called_once_with('issue-uuid-123', attest={'run-tests': 'Trivial fix'})
        assert 'run-tests' in result.output

    def test_unceremonious_skips_gate_rituals(self, cli_runner, mock_issue):
        """--unceremoniously-attest-all-rituals skips GATE mode rituals."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_pending_issue_rituals = MagicMock(return_value={
            "pending_rituals": [
                {"id": "r1", "name": "run-tests", "approval_mode": "auto"},
                {"id": "r2", "name": "design-review", "approval_mode": "gate"},
            ],
        })
        client.update_issue = MagicMock(return_value={**mock_issue, 'attested': ['run-tests']})

        result = cli_runner.invoke(cli, [
            'issue', 'update', 'CHT-100',
            '--unceremoniously-attest-all-rituals', '--note', 'Skip',
        ])

        assert result.exit_code == 0
        client.update_issue.assert_called_once_with('issue-uuid-123', attest={'run-tests': 'Skip'})
        assert 'GATE' in result.output

    def test_unceremonious_requires_note(self, cli_runner, mock_issue):
        """--unceremoniously-attest-all-rituals without --note errors."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)

        result = cli_runner.invoke(cli, [
            'issue', 'update', 'CHT-100',
            '--unceremoniously-attest-all-rituals',
        ])

        assert result.exit_code != 0
        assert '--note' in result.output

    def test_note_without_unceremonious_warns(self, cli_runner, mock_issue):
        """--note without --unceremoniously shows warning."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, [
            'issue', 'update', 'CHT-100', '--status', 'done', '--note', 'Some note',
        ])

        assert result.exit_code == 0
        assert 'no effect' in result.output.lower()


class TestIssueUpdateJson:
    """Tests for issue update --json output (CHT-887)."""

    def test_update_json_output(self, cli_runner, mock_issue):
        """issue update --json re-fetches and outputs updated issue."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, [
            'issue', 'update', 'CHT-100', '--status', 'done', '--json',
        ])

        assert result.exit_code == 0
        assert 'CHT-100' in result.output

    def test_update_json_note_warning_does_not_leak_onto_stdout(self, cli_runner, mock_issue):
        """--note without --unceremoniously-attest-all-rituals prints a
        warning; under --json that warning must land on stderr, not mixed
        onto stdout with the JSON payload (CHT-1222)."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, [
            'issue', 'update', 'CHT-100', '--status', 'done',
            '--note', 'Some note', '--json',
        ])

        assert result.exit_code == 0
        data = json.loads(result.stdout)  # raises if stdout isn't pure JSON
        assert data['identifier'] == 'CHT-100'
        assert 'no effect' in result.stderr.lower()

    def test_update_json_label_and_relation_status_lines_go_to_stderr(self, cli_runner, mock_issue):
        """--label/--blocked-by/--relates-to each print a status line as
        they're applied; under --json none of those may land on stdout
        (CHT-1222)."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_issue = MagicMock()
        client.get_labels = MagicMock(return_value=[{"id": "l1", "name": "bug"}])
        client.add_label_to_issue = MagicMock()

        def fake_get_by_id(identifier):
            if identifier == "CHT-100":
                return mock_issue
            return {"id": f"id-{identifier}", "identifier": identifier}

        client.get_issue_by_identifier = MagicMock(side_effect=fake_get_by_id)
        client.create_relation = MagicMock(return_value={"id": "rel-1"})

        result = cli_runner.invoke(cli, [
            'issue', 'update', 'CHT-100',
            '--label', 'bug', '--blocked-by', 'CHT-1', '--json',
        ])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data['identifier'] == 'CHT-100'
        assert 'added label' in result.stderr.lower()
        assert 'blocked by' in result.stderr.lower()

    def test_update_add_label_not_found_outputs_error_json(self, cli_runner, mock_issue):
        """--label naming a nonexistent label used to console.print + raise
        SystemExit(1) directly, bypassing handle_error's --json formatting
        (CHT-1222). Now routes through click.ClickException."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_labels = MagicMock(return_value=[{"id": "l1", "name": "bug"}])

        result = cli_runner.invoke(cli, [
            'issue', 'update', 'CHT-100', '--label', 'no-such-label', '--json',
        ])

        assert result.exit_code == 1
        data = json.loads(result.stdout)
        assert 'no-such-label' in data['error'].lower()

    def test_update_remove_label_not_found_outputs_error_json(self, cli_runner, mock_issue):
        """Same bug, remove-label side (CHT-1222)."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_labels = MagicMock(return_value=[{"id": "l1", "name": "bug"}])

        result = cli_runner.invoke(cli, [
            'issue', 'update', 'CHT-100', '--remove-label', 'no-such-label', '--json',
        ])

        assert result.exit_code == 1
        data = json.loads(result.stdout)
        assert 'no-such-label' in data['error'].lower()



class TestZeroEstimateDisplays:
    """CHT-1406: 0 is a real estimate in every CLI display, not "-"."""

    def test_issue_show_renders_a_zero_point_estimate(self, cli_runner, mock_issue):
        from cli.main import cli, client
        client.get_issue_by_identifier = MagicMock(return_value={**mock_issue, "estimate": 0})
        client.get_sub_issues = MagicMock(return_value=[
            {**mock_issue, "id": "sub-1", "identifier": "CHT-2", "title": "Sub", "estimate": 0},
        ])
        result = cli_runner.invoke(cli, ["issue", "show", mock_issue["identifier"]])
        assert result.exit_code == 0, result.output
        assert "Estimate: 0 points" in result.output
        assert "- points" not in result.output

    def test_sprint_show_renders_a_zero_point_estimate(self, cli_runner, mock_issue):
        from cli.main import cli, client
        client.get_sprints = MagicMock(return_value=[{"id": "s1", "name": "Sprint 1", "status": "active"}])
        client.get_sprint = MagicMock(return_value={"id": "s1", "name": "Sprint 1", "status": "active", "budget": 10, "points_spent": 0})
        client.get_issues = MagicMock(return_value=[{**mock_issue, "estimate": 0}])
        result = cli_runner.invoke(cli, ["sprint", "show", "Sprint 1"])
        assert result.exit_code == 0, result.output
        row = next((line for line in result.output.splitlines() if mock_issue["identifier"] in line), "")
        assert row and " 0 " in row and " - " not in row


class TestUpdateAssignee:
    """`issue update --assignee`, as `issue create` has (CHT-2228)."""

    def _update(self, cli_runner, *args):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value={"id": "i1", "identifier": "APP-1", "project_id": "other"})
        client.get_project = MagicMock(return_value={"team_id": "t2"})
        client.update_issue = MagicMock(return_value={"id": "i1", "identifier": "APP-1"})
        with patch("cli.main.resolve_assignee_id", return_value="u1") as resolve:
            result = cli_runner.invoke(cli, ["issue", "update", "APP-1", *args])
        assert result.exit_code == 0, result.output
        return client.update_issue, resolve

    def test_with_the_other_fields_in_one_request(self, cli_runner):
        update, resolve = self._update(cli_runner, "--assignee", "Ada", "--status", "todo")
        update.assert_called_once_with("i1", assignee_id="u1", status="todo")
        # Looked up in the issue's own team, not the current one.
        resolve.assert_called_once_with("Ada", "t2", "other")

    def test_unassigned_clears_it(self, cli_runner):
        update, resolve = self._update(cli_runner, "--assignee", "Unassigned")
        update.assert_called_once_with("i1", assignee_id=None)
        resolve.assert_not_called()
