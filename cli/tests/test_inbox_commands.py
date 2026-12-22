"""Tests for inbox CLI commands (CHT-1250).

Covers: bare `chaotic inbox` (list alias), `inbox list --unread --json`,
`inbox mark-read`, `inbox mark-all-read`.
"""
from unittest.mock import MagicMock
import pytest


@pytest.fixture(autouse=True)
def mock_dependencies(patched_client, patched_auth, patched_project):
    """Mock client, config, and auth before importing main."""
    yield


_ENTRY = {
    "id": "entry-uuid-123456",
    "kind": "gate_pending",
    "title": "Gate pending: deploy_check on PRJ-1",
    "body": "Did you deploy?",
    "issue_id": "issue-1",
    "issue_identifier": "PRJ-1",
    "document_id": None,
    "document_title": None,
    "created_at": "2026-07-06T12:00:00",
    "read_at": None,
}


class TestInboxList:
    """Tests for `chaotic inbox list` (and its bare-group alias)."""

    def test_list_shows_entries(self, cli_runner):
        from cli.main import cli, client

        client.get_inbox = MagicMock(return_value=[_ENTRY])

        result = cli_runner.invoke(cli, ['inbox', 'list'])

        assert result.exit_code == 0
        assert 'PRJ-1' in result.output
        assert 'Gate pending' in result.output or 'gate_pending' in result.output

    def test_bare_inbox_is_same_as_list(self, cli_runner):
        from cli.main import cli, client

        client.get_inbox = MagicMock(return_value=[_ENTRY])

        result = cli_runner.invoke(cli, ['inbox'])

        assert result.exit_code == 0
        assert 'PRJ-1' in result.output

    @pytest.mark.parametrize("kind", ["review_approved", "gate_rejected"])
    def test_an_answer_prints_what_the_human_wrote(self, cli_runner, kind):
        """CHT-2359: the title alone does not say it; other kinds stay short."""
        from cli.main import cli, client

        url = "https://example.com/designs/2026/header/option-b-final-version-with-a-long-name.html"
        client.get_inbox = MagicMock(return_value=[_ENTRY, {**_ENTRY, "kind": kind, "body": "Pick B " + url}])
        result = cli_runner.invoke(cli, ['inbox'])
        assert result.exit_code == 0, result.output
        assert f'Pick B {url}' in result.output  # never cut to fit the table
        assert 'Did you deploy' not in result.output

    def test_list_empty_shows_message(self, cli_runner):
        from cli.main import cli, client

        client.get_inbox = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['inbox', 'list'])

        assert result.exit_code == 0
        assert 'empty' in result.output.lower()

    def test_list_json(self, cli_runner):
        from cli.main import cli, client

        client.get_inbox = MagicMock(return_value=[_ENTRY])

        result = cli_runner.invoke(cli, ['inbox', 'list', '--json'])

        assert result.exit_code == 0
        assert 'PRJ-1' in result.output
        assert '"kind": "gate_pending"' in result.output

    def test_list_passes_unread_flag(self, cli_runner):
        from cli.main import cli, client

        client.get_inbox = MagicMock(return_value=[])

        cli_runner.invoke(cli, ['inbox', 'list', '--unread'])

        client.get_inbox.assert_called_once()
        _, kwargs = client.get_inbox.call_args
        assert kwargs.get('unread') is True

    def test_list_passes_pagination(self, cli_runner):
        from cli.main import cli, client

        client.get_inbox = MagicMock(return_value=[])

        cli_runner.invoke(cli, ['inbox', 'list', '--limit', '10', '--skip', '5'])

        _, kwargs = client.get_inbox.call_args
        assert kwargs.get('limit') == 10
        assert kwargs.get('skip') == 5

    def test_before_is_passed_and_a_full_page_points_to_the_next(self, cli_runner):
        """CHT-1861: the hint names the last entry's full id, which the
        table shortens; a short page has no hint."""
        from cli.main import cli, client

        client.get_inbox = MagicMock(return_value=[_ENTRY])
        result = cli_runner.invoke(cli, ['inbox', '--before', 'entry-newer', '--limit', '1'])
        assert result.exit_code == 0, result.output
        assert client.get_inbox.call_args.kwargs["before"] == "entry-newer"
        assert "--before entry-uuid-123456" in " ".join(result.output.split())

        result = cli_runner.invoke(cli, ['inbox', 'list', '--limit', '2'])
        assert "--before" not in result.output
        assert client.get_inbox.call_args.kwargs["before"] is None

    def test_the_hint_carries_the_filters(self, cli_runner):
        from cli.main import cli, client

        client.get_inbox = MagicMock(return_value=[_ENTRY])
        result = cli_runner.invoke(cli, ['inbox', '--unread', '--limit', '1'])
        assert "chaotic inbox --unread --limit 1 --before entry-uuid-123456" in " ".join(result.output.split())

    def test_a_server_that_ignores_before_says_to_use_skip(self, cli_runner):
        """PR #654 review I1."""
        from cli.main import cli, client

        client.get_inbox = MagicMock(return_value=[_ENTRY])
        result = cli_runner.invoke(cli, ['inbox', '--before', 'entry-uuid-123456'])
        assert result.exit_code == 1
        out = " ".join(result.output.split())
        assert "predates --before" in out and "chaotic inbox --skip 50" in out

    def test_list_requires_team(self, cli_runner):
        from unittest.mock import patch
        from cli.main import cli

        teamless = MagicMock()
        teamless.get_teams.return_value = []  # nothing to default to (CHT-1950)
        teamless.get_me.return_value = {"id": "u-1", "is_agent": False}
        with patch('cli.main.get_current_team', return_value=None), \
             patch('cli.main.client', teamless):
            result = cli_runner.invoke(cli, ['inbox', 'list'])

        assert result.exit_code != 0
        assert 'No team selected' in result.output


class TestInboxMarkRead:
    def test_mark_read_success(self, cli_runner):
        from cli.main import cli, client

        client.mark_inbox_read = MagicMock(return_value={"id": "entry-uuid-123456", "read_at": "now"})

        result = cli_runner.invoke(cli, ['inbox', 'mark-read', 'entry-uuid-123456'])

        assert result.exit_code == 0
        client.mark_inbox_read.assert_called_once_with('entry-uuid-123456')
        assert 'entry-uuid-123456' in result.output

    def test_mark_read_json(self, cli_runner):
        from cli.main import cli, client

        client.mark_inbox_read = MagicMock(return_value={"id": "entry-uuid-123456", "read_at": "now"})

        result = cli_runner.invoke(cli, ['inbox', 'mark-read', 'entry-uuid-123456', '--json'])

        assert result.exit_code == 0
        assert '"read_at": "now"' in result.output


class TestInboxMarkAllRead:
    def test_mark_all_read_success(self, cli_runner):
        from cli.main import cli, client

        client.mark_all_inbox_read = MagicMock(return_value={"marked_count": 3})

        result = cli_runner.invoke(cli, ['inbox', 'mark-all-read'])

        assert result.exit_code == 0
        assert '3' in result.output

    def test_mark_all_read_json(self, cli_runner):
        from cli.main import cli, client

        client.mark_all_inbox_read = MagicMock(return_value={"marked_count": 0})

        result = cli_runner.invoke(cli, ['inbox', 'mark-all-read', '--json'])

        assert result.exit_code == 0
        assert '"marked_count": 0' in result.output
