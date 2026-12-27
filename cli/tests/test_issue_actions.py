"""Tests for issue action commands (CHT-887).

Tests cover: issue delete, sub-issues, relations, block, unblock, duplicate,
assign, move, close, wontfix, claim, rituals, escalate, deescalate.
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
    """Standard issue data."""
    return {
        "id": "issue-uuid-123",
        "project_id": "proj-1",
        "identifier": "CHT-100",
        "title": "Test issue",
        "status": "in_progress",
        "priority": "medium",
        "estimate": 3,
    }


class TestIssueDelete:
    """Tests for issue delete command."""

    def test_delete_with_confirmation(self, cli_runner, mock_issue):
        """issue delete with confirmation deletes the issue."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.delete_issue = MagicMock()

        with patch('cli.main.confirm_action', return_value=True):
            result = cli_runner.invoke(cli, ['issue', 'delete', 'CHT-100'])

        assert result.exit_code == 0
        assert 'deleted' in result.output.lower()
        client.delete_issue.assert_called_once_with('issue-uuid-123')

    def test_delete_declined(self, cli_runner):
        """issue delete declined does not delete."""
        from cli.main import cli, client

        client.delete_issue = MagicMock()

        with patch('cli.main.confirm_action', return_value=False):
            result = cli_runner.invoke(cli, ['issue', 'delete', 'CHT-100'])

        client.delete_issue.assert_not_called()


class TestIssueSubIssues:
    """Tests for issue sub-issues command."""

    def test_sub_issues_shows_table(self, cli_runner, mock_issue):
        """issue sub-issues displays sub-issues in a table."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_sub_issues = MagicMock(return_value=[
            {"identifier": "CHT-101", "title": "Child 1", "status": "done", "priority": "high", "estimate": 2},
            {"identifier": "CHT-102", "title": "Child 2", "status": "in_progress", "priority": "medium", "estimate": 3},
        ])

        result = cli_runner.invoke(cli, ['issue', 'sub-issues', 'CHT-100'])

        assert result.exit_code == 0
        assert 'CHT-101' in result.output
        assert 'CHT-102' in result.output

    def test_sub_issues_empty(self, cli_runner, mock_issue):
        """issue sub-issues with no children shows message."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_sub_issues = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'sub-issues', 'CHT-100'])

        assert result.exit_code == 0
        assert 'No sub-issues' in result.output

    def test_sub_issues_json(self, cli_runner, mock_issue):
        """issue sub-issues --json outputs JSON."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_sub_issues = MagicMock(return_value=[
            {"identifier": "CHT-101", "title": "Child 1", "status": "done", "priority": "high", "estimate": 2},
        ])

        result = cli_runner.invoke(cli, ['issue', 'sub-issues', 'CHT-100', '--json'])

        assert result.exit_code == 0
        assert 'CHT-101' in result.output


# The wire shape of GET /issues/{id}/relations (IssueRelationResponse):
# flat related_issue_* fields, no nested related_issue object (CHT-1431).
WIRE_RELATION = {
    "id": "rel-uuid-123456789",
    "issue_id": "issue-uuid-123",
    "related_issue_id": "issue-uuid-200",
    "relation_type": "blocks",
    "created_at": "2026-09-13T13:57:58.332760Z",
    "related_issue_identifier": "CHT-200",
    "related_issue_title": "Downstream work",
    "related_issue_status": "backlog",
    "direction": "outgoing",
}
WIRE_INCOMING = {
    **WIRE_RELATION,
    "id": "rel-uuid-987654321",
    "related_issue_id": "issue-uuid-50",
    "relation_type": "blocked_by",
    "related_issue_identifier": "CHT-50",
    "related_issue_title": "Upstream work",
    "related_issue_status": "in_progress",
    "direction": "incoming",
}


class TestIssueRelations:
    """Tests for issue relations command."""

    def test_relations_shows_table(self, cli_runner, mock_issue):
        """issue relations displays relations in a table."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_relations = MagicMock(return_value=[WIRE_RELATION, WIRE_INCOMING])

        result = cli_runner.invoke(cli, ['issue', 'relations', 'CHT-100'])

        assert result.exit_code == 0, result.output
        assert 'CHT-200' in result.output
        assert 'CHT-50' in result.output
        assert 'Blocked By' in result.output
        assert 'Traceback' not in result.output

    def test_relations_malformed_rows_do_not_crash(self, cli_runner, mock_issue):
        """CHT-1431: a row missing fields (or not a dict) renders as '-', no traceback."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_relations = MagicMock(return_value=[
            {"id": "short"},
            {"relation_type": None, "related_issue": {"identifier": "OLD-1"}},
            {"id": 12345, "relation_type": 7, "related_issue_title": "[bold]x[/bold]"},
            "not-a-dict",
            None,
        ])

        result = cli_runner.invoke(cli, ['issue', 'relations', 'CHT-100'])

        assert result.exit_code == 0, result.output
        assert result.exception is None
        assert '[bold]x[/bold]' in result.output  # markup escaped, not interpreted

    def test_relation_row_placeholders(self):
        """Missing fields become '-' (title ''), whatever the row looks like."""
        from cli.commands.issue_cmd import _relation_row

        empty = ("-", "-", "-", "", "-", "-")
        assert _relation_row(None) == empty
        assert _relation_row("not-a-dict") == empty
        assert _relation_row({}) == empty
        assert _relation_row({"id": "short"}) == ("short", "-", "-", "", "-", "-")
        assert _relation_row({"related_issue": {"identifier": "OLD-1"}}) == empty
        assert _relation_row({"id": 12345, "relation_type": 7}) == ("12345", "7", "-", "", "-", "-")
        assert _relation_row(WIRE_RELATION) == (
            "rel-uuid...", "Blocks", "CHT-200", "Downstream work", "Backlog", "outgoing",
        )

    def test_incoming_duplicates_reads_duplicated_by(self, cli_runner, mock_issue):
        """Review #1: the server relabels only incoming blocks; an incoming
        duplicates edge means the other issue duplicates this one."""
        from cli.main import cli, client
        from cli.commands.issue_cmd import _relation_row

        incoming_dup = {**WIRE_INCOMING, "relation_type": "duplicates"}
        outgoing_dup = {**WIRE_RELATION, "relation_type": "duplicates"}
        assert _relation_row(incoming_dup)[1] == "Duplicated By"
        assert _relation_row(outgoing_dup)[1] == "Duplicates"

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_relations = MagicMock(return_value=[incoming_dup])
        result = cli_runner.invoke(cli, ['issue', 'relations', 'CHT-100'])
        assert result.exit_code == 0, result.output
        # The narrow test terminal wraps the cell, so match the first word.
        assert 'Duplicated' in result.output
        assert 'Duplicates' not in result.output

    def test_relations_falls_back_to_related_issue_id(self, cli_runner, mock_issue):
        """No identifier on the row: show the related issue id instead of '-'."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_relations = MagicMock(return_value=[
            {**WIRE_RELATION, "related_issue_identifier": None},
        ])

        result = cli_runner.invoke(cli, ['issue', 'relations', 'CHT-100'])

        assert result.exit_code == 0, result.output
        assert 'issue-uuid-200' in result.output

    def test_relations_empty(self, cli_runner, mock_issue):
        """issue relations with no relations shows message."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_relations = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['issue', 'relations', 'CHT-100'])

        assert result.exit_code == 0
        assert 'No relations' in result.output

    def test_relations_json(self, cli_runner, mock_issue):
        """issue relations --json outputs JSON."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_relations = MagicMock(return_value=[WIRE_RELATION])

        result = cli_runner.invoke(cli, ['issue', 'relations', 'CHT-100', '--json'])

        assert result.exit_code == 0
        assert json.loads(result.output) == [WIRE_RELATION]


class TestIssueBlock:
    """Tests for issue block command."""

    def test_block_creates_blocks_relation(self, cli_runner):
        """issue block creates a blocking relation."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(side_effect=[
            {"id": "issue-1", "identifier": "CHT-100"},
            {"id": "issue-2", "identifier": "CHT-200"},
        ])
        client.create_relation = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'block', 'CHT-100', 'CHT-200'])

        assert result.exit_code == 0
        assert 'blocks' in result.output.lower()
        client.create_relation.assert_called_once_with('issue-1', 'issue-2', 'blocks')

    def test_block_with_relates_type(self, cli_runner):
        """issue block --type relates_to creates relates relation."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(side_effect=[
            {"id": "issue-1", "identifier": "CHT-100"},
            {"id": "issue-2", "identifier": "CHT-200"},
        ])
        client.create_relation = MagicMock()

        result = cli_runner.invoke(cli, [
            'issue', 'block', 'CHT-100', 'CHT-200', '--type', 'relates_to',
        ])

        assert result.exit_code == 0
        assert 'related' in result.output.lower()
        client.create_relation.assert_called_once_with('issue-1', 'issue-2', 'relates_to')


class TestIssueUnblock:
    """Tests for issue unblock command."""

    def test_unblock_removes_relation(self, cli_runner, mock_issue):
        """issue unblock removes a relation."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.delete_relation = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'unblock', 'CHT-100', 'rel-uuid-123'])

        assert result.exit_code == 0
        assert 'Relation removed' in result.output
        client.delete_relation.assert_called_once_with('issue-uuid-123', 'rel-uuid-123')


class TestIssueDuplicate:
    """Tests for issue duplicate command."""

    def test_duplicate_closes_and_relates(self, cli_runner):
        """issue duplicate creates relation, adds comment, and closes."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(side_effect=[
            {"id": "dup-id", "identifier": "CHT-101", "status": "in_progress"},
            {"id": "orig-id", "identifier": "CHT-100", "status": "in_progress"},
        ])
        client.get_relations = MagicMock(return_value=[])
        client.create_relation = MagicMock()
        client.create_comment = MagicMock()
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'duplicate', 'CHT-101', 'CHT-100'])

        assert result.exit_code == 0
        assert 'duplicate' in result.output.lower()
        client.create_relation.assert_called_once_with('dup-id', 'orig-id', 'duplicates')
        client.create_comment.assert_called_once()
        client.update_issue.assert_called_once_with('dup-id', status='canceled')

    def test_duplicate_stops_on_a_relation_conflict(self, cli_runner):
        """CHT-2013: a pair that already has 'blocks' answers 409; the
        duplicate must not be commented on or closed."""
        from cli.main import cli, client
        from cli.client import APIError

        client.get_issue_by_identifier = MagicMock(side_effect=[
            {"id": "dup-id", "identifier": "CHT-101", "status": "in_progress"},
            {"id": "orig-id", "identifier": "CHT-100", "status": "in_progress"},
        ])
        client.get_relations = MagicMock(return_value=[])
        client.create_relation = MagicMock(side_effect=APIError(
            "These issues already have a 'blocks' relation (id rel-1); remove it "
            "before relating them as 'duplicates'",
        ))
        client.create_comment = MagicMock()
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'duplicate', 'CHT-101', 'CHT-100'])

        assert result.exit_code != 0
        # handle_error prints the message when it catches the APIError;
        # when another test module has swapped the class it surfaces as
        # the exception instead. Either way the conflict is what stopped it.
        assert "already have a 'blocks' relation" in (result.output + str(result.exception))
        client.create_comment.assert_not_called()
        client.update_issue.assert_not_called()

    def _two_issues(self, client):
        client.get_issue_by_identifier = MagicMock(side_effect=[
            {"id": "dup-id", "identifier": "CHT-101", "status": "in_progress"},
            {"id": "orig-id", "identifier": "CHT-100", "status": "in_progress"},
        ])

    def _refused(self, client, before, after):
        from cli.main import APIError
        self._two_issues(client)
        client.get_relations = MagicMock(side_effect=[before, after])
        client.get_issue = MagicMock(return_value={"id": "dup-id", "status": "in_progress"})
        client.create_relation = MagicMock()
        client.update_issue = MagicMock(side_effect=APIError("The sprint is paused.", status_code=409))
        client.delete_relation = MagicMock()
        client.create_comment = MagicMock()

    @staticmethod
    def _row(rel_id, kind, direction="outgoing"):
        return {"id": rel_id, "issue_id": "dup-id", "related_issue_id": "orig-id",
                "relation_type": kind, "direction": direction}

    def test_a_refused_close_takes_the_relation_back(self, cli_runner):
        """CHT-255: closing is what a pause, arrears or permission refuses.
        It comes before the comment, and the relation this command made is
        removed again, so the refusal leaves the ticket as it was."""
        from cli.main import cli, client

        self._refused(client, before=[], after=[self._row("rel-9", "duplicates")])

        result = cli_runner.invoke(cli, ['issue', 'duplicate', 'CHT-101', 'CHT-100'])

        assert result.exit_code != 0
        out = result.output + str(result.exception)
        assert "The sprint is paused." in out
        assert "still open" in out and "back as they were" in out
        client.delete_relation.assert_called_once_with('dup-id', 'rel-9')
        assert client.create_relation.call_count == 1  # only the duplicates link itself
        client.create_comment.assert_not_called()

    def test_a_relates_to_upgraded_in_place_is_put_back(self, cli_runner):
        """The server upgrades a relates_to the pair had into the duplicates
        link, keeping its id: a refusal turns it back into a relates_to."""
        from cli.main import cli, client

        self._refused(client, before=[self._row("rel-1", "relates_to")],
                      after=[self._row("rel-1", "duplicates")])

        result = cli_runner.invoke(cli, ['issue', 'duplicate', 'CHT-101', 'CHT-100'])

        assert result.exit_code != 0
        assert "back as they were" in result.output + str(result.exception)
        client.delete_relation.assert_called_once_with('dup-id', 'rel-1')
        assert client.create_relation.call_args_list[-1].args == ('dup-id', 'orig-id', 'relates_to')
        client.create_comment.assert_not_called()

    def test_a_reverse_relates_to_the_server_dropped_is_made_again(self, cli_runner):
        """A relates_to the other way round is removed by the server when the
        duplicates link is made: a refusal makes it again, the same way round."""
        from cli.main import cli, client

        self._refused(client, before=[self._row("rel-1", "relates_to", "incoming")],
                      after=[self._row("rel-2", "duplicates")])

        result = cli_runner.invoke(cli, ['issue', 'duplicate', 'CHT-101', 'CHT-100'])

        assert result.exit_code != 0
        client.delete_relation.assert_called_once_with('dup-id', 'rel-2')
        assert client.create_relation.call_args_list[-1].args == ('orig-id', 'dup-id', 'relates_to')

    def test_a_reverse_blocks_is_left_and_the_new_link_removed(self, cli_runner):
        """CHT-100 blocks CHT-101 (incoming); the new duplicates row goes, the
        blocks stays untouched."""
        from cli.main import cli, client

        blocks = self._row("rel-1", "blocked_by", "incoming")
        self._refused(client, before=[blocks], after=[blocks, self._row("rel-2", "duplicates")])

        result = cli_runner.invoke(cli, ['issue', 'duplicate', 'CHT-101', 'CHT-100'])

        assert result.exit_code != 0
        client.delete_relation.assert_called_once_with('dup-id', 'rel-2')
        assert client.create_relation.call_count == 1

    def test_relations_that_cannot_be_put_back_are_named(self, cli_runner):
        """If putting the relations back fails too, the error says where to look."""
        from cli.main import cli, client, APIError

        self._refused(client, before=[], after=[self._row("rel-9", "duplicates")])
        client.delete_relation = MagicMock(side_effect=APIError("Server error", status_code=500))

        result = cli_runner.invoke(cli, ['issue', 'duplicate', 'CHT-101', 'CHT-100'])

        assert result.exit_code != 0
        assert "chaotic issue relations CHT-101" in result.output + str(result.exception)

    def test_someone_elses_link_made_meanwhile_is_left_alone(self, cli_runner):
        """Only this command's duplicates row is undone (CHT-255 review)."""
        from cli.main import cli, client

        theirs = {**self._row("rel-5", "blocked_by", "incoming")}
        self._refused(client, before=[], after=[self._row("rel-9", "duplicates"), theirs])

        cli_runner.invoke(cli, ['issue', 'duplicate', 'CHT-101', 'CHT-100'])

        client.delete_relation.assert_called_once_with('dup-id', 'rel-9')

    def test_a_close_that_timed_out_but_went_through_carries_on(self, cli_runner):
        """A timeout can come after the server closed it: then nothing is undone,
        and the comment is still added (CHT-255 review)."""
        from cli.main import cli, client, APIError

        self._refused(client, before=[], after=[self._row("rel-9", "duplicates")])
        client.update_issue = MagicMock(side_effect=APIError("Timed out", status_code=None))
        client.get_issue = MagicMock(return_value={"id": "dup-id", "status": "canceled"})

        result = cli_runner.invoke(cli, ['issue', 'duplicate', 'CHT-101', 'CHT-100'])

        assert result.exit_code == 0, result.output
        client.delete_relation.assert_not_called()
        client.create_comment.assert_called_once()

    def test_a_network_failure_with_no_way_to_tell_undoes_nothing(self, cli_runner):
        """If the ticket can't be read again either, the link stays and the
        error says so."""
        import httpx
        from cli.main import cli, client

        self._refused(client, before=[], after=[self._row("rel-9", "duplicates")])
        client.update_issue = MagicMock(side_effect=httpx.ConnectError("down"))
        client.get_issue = MagicMock(side_effect=httpx.ConnectError("down"))

        result = cli_runner.invoke(cli, ['issue', 'duplicate', 'CHT-101', 'CHT-100'])

        assert result.exit_code != 0
        assert "Could not tell whether CHT-101 was closed" in result.output + str(result.exception)
        client.delete_relation.assert_not_called()
        client.create_comment.assert_not_called()

    def test_a_network_failure_on_a_ticket_still_open_takes_the_link_back(self, cli_runner):
        import httpx
        from cli.main import cli, client

        self._refused(client, before=[], after=[self._row("rel-9", "duplicates")])
        client.update_issue = MagicMock(side_effect=httpx.ReadTimeout("slow"))

        result = cli_runner.invoke(cli, ['issue', 'duplicate', 'CHT-101', 'CHT-100'])

        assert result.exit_code != 0
        client.delete_relation.assert_called_once_with('dup-id', 'rel-9')

    def test_a_failed_comment_says_the_close_went_through(self, cli_runner):
        """The comment is the last step: if it fails, the ticket is closed and
        linked, and the error says only the comment is missing."""
        from cli.main import cli, client, APIError

        self._two_issues(client)
        client.get_relations = MagicMock(return_value=[])
        client.create_relation = MagicMock(return_value={"id": "rel-9"})
        client.update_issue = MagicMock()
        client.delete_relation = MagicMock()
        client.create_comment = MagicMock(side_effect=APIError("Server error", status_code=500))

        result = cli_runner.invoke(cli, ['issue', 'duplicate', 'CHT-101', 'CHT-100'])

        assert result.exit_code != 0
        out = result.output + str(result.exception)
        assert "is closed as a duplicate of CHT-100" in out and "comment" in out and "may not" in out
        client.delete_relation.assert_not_called()

    def test_a_refusal_keeps_its_code_under_json(self, cli_runner):
        """--json still carries the server's error_code for the refusal."""
        import json
        from cli.main import cli, client, APIError

        self._two_issues(client)
        client.get_relations = MagicMock(side_effect=[[], [self._row("rel-9", "duplicates")]])
        client.get_issue = MagicMock(return_value={"id": "dup-id", "status": "in_progress"})
        client.create_relation = MagicMock(return_value={"id": "rel-9"})
        client.update_issue = MagicMock(side_effect=APIError(
            "The sprint is paused.", status_code=409, detail={"error_code": "sprint_in_limbo"}))
        client.delete_relation = MagicMock()
        client.create_comment = MagicMock()

        result = cli_runner.invoke(cli, ['--json', 'issue', 'duplicate', 'CHT-101', 'CHT-100'])

        assert result.exit_code != 0
        body = json.loads(result.output)
        assert body["error_code"] == "sprint_in_limbo"
        assert "still open" in body["error"]

    def test_duplicate_same_issue_errors(self, cli_runner):
        """issue duplicate with same issue twice shows error."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(side_effect=[
            {"id": "same-id", "identifier": "CHT-100", "status": "in_progress"},
            {"id": "same-id", "identifier": "CHT-100", "status": "in_progress"},
        ])

        result = cli_runner.invoke(cli, ['issue', 'duplicate', 'CHT-100', 'CHT-100'])

        assert result.exit_code != 0
        assert 'itself' in result.output.lower()

    def test_duplicate_already_closed_errors(self, cli_runner):
        """issue duplicate on already-closed issue shows error."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(side_effect=[
            {"id": "dup-id", "identifier": "CHT-101", "status": "done"},
            {"id": "orig-id", "identifier": "CHT-100", "status": "in_progress"},
        ])

        result = cli_runner.invoke(cli, ['issue', 'duplicate', 'CHT-101', 'CHT-100'])

        assert result.exit_code != 0
        assert 'already' in result.output.lower()


class TestIssueAssign:
    """Tests for issue assign command."""

    def test_assign_to_user(self, cli_runner, mock_issue):
        """issue assign assigns to a user."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_issue = MagicMock()

        with patch('cli.main.resolve_assignee_id', return_value='user-uuid-456'):
            result = cli_runner.invoke(cli, ['issue', 'assign', 'CHT-100', 'alice'])

        assert result.exit_code == 0
        assert 'assigned' in result.output.lower()
        client.update_issue.assert_called_once_with('issue-uuid-123', assignee_id='user-uuid-456')

    def test_unassign(self, cli_runner, mock_issue):
        """issue assign without assignee unassigns."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'assign', 'CHT-100'])

        assert result.exit_code == 0
        assert 'unassigned' in result.output.lower()
        client.update_issue.assert_called_once_with('issue-uuid-123', assignee_id=None)


class TestIssueMove:
    """Tests for issue move command."""

    def test_move_to_status(self, cli_runner, mock_issue):
        """issue move updates status."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'move', 'CHT-100', 'done'])

        assert result.exit_code == 0
        assert 'moved' in result.output.lower()
        client.update_issue.assert_called_once_with('issue-uuid-123', status='done')

    def test_move_invalid_status_rejected(self, cli_runner):
        """issue move with invalid status is rejected by Click."""
        from cli.main import cli

        result = cli_runner.invoke(cli, ['issue', 'move', 'CHT-100', 'invalid_status'])

        assert result.exit_code != 0


class TestIssueRehome:
    """issue rehome moves an issue to another project (CHT-2106)."""

    def test_rehome_resolves_target_and_reports_map(self, cli_runner, mock_issue):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.move_issue = MagicMock(return_value={
            "target_project": "OPS", "dry_run": False,
            "moved": [{"id": "issue-uuid-123", "old": "CHT-100", "new": "OPS-7"}],
            "detached_parent": "CHT-90", "removed_from_sprint": ["CHT-100"],
            "canceled_intents": [], "warnings": ["CHT-100: off scale"],
        })
        with patch('cli.main.resolve_project_id', return_value="proj-ops"):
            result = cli_runner.invoke(cli, ['issue', 'rehome', 'CHT-100', '--to', 'OPS', '--with-children'])

        assert result.exit_code == 0, result.output
        assert "CHT-100 -> OPS-7" in result.output
        assert "CHT-90" in result.output and "off scale" in result.output
        client.move_issue.assert_called_once_with(
            'issue-uuid-123', 'proj-ops', with_children=True, dry_run=False,
        )

    def test_rehome_dry_run_json(self, cli_runner, mock_issue):
        from cli.main import cli, client

        plan = {"target_project": "OPS", "dry_run": True,
                "moved": [{"id": "x", "old": "CHT-100", "new": "OPS-1"}], "warnings": []}
        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.move_issue = MagicMock(return_value=plan)
        with patch('cli.main.resolve_project_id', return_value="proj-ops"):
            result = cli_runner.invoke(cli, ['issue', 'rehome', 'CHT-100', '--to', 'OPS', '--dry-run', '--json'])

        assert result.exit_code == 0, result.output
        assert json.loads(result.stdout)["moved"][0]["new"] == "OPS-1"
        assert client.move_issue.call_args.kwargs["dry_run"] is True


class TestIssueClose:
    """Tests for issue close command."""

    def test_close_moves_to_done(self, cli_runner, mock_issue):
        """issue close moves issue to done."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'close', 'CHT-100'])

        assert result.exit_code == 0
        assert 'closed' in result.output.lower()
        client.update_issue.assert_called_once_with('issue-uuid-123', status='done')


    def test_close_reports_last_child_prompt_and_open_children(self, cli_runner, mock_issue):
        """CHT-1901/CHT-1884: what closing left open goes to stderr."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_project = MagicMock(return_value={})
        client.update_issue = MagicMock(return_value={
            "parent_prompt": {"identifier": "CHT-9", "message": "That was the last open ticket under CHT-9 (Goal). Close CHT-9, or add more?"},
            "open_children": {"count": 2, "identifiers": ["CHT-1", "CHT-2"], "message": "CHT-100 still has 2 open sub-issues"},
        })
        result = cli_runner.invoke(cli, ['issue', 'close', 'CHT-100'])
        assert result.exit_code == 0, result.output
        assert "last open ticket under CHT-9" in result.output
        assert "chaotic issue close CHT-9" in result.output
        assert "--parent CHT-9" in result.output
        assert "still has 2 open sub-issues" in result.output

    def test_close_without_followups_prints_nothing_extra(self, cli_runner, mock_issue):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_issue = MagicMock(return_value={"parent_prompt": None, "open_children": None})
        result = cli_runner.invoke(cli, ['issue', 'close', 'CHT-100'])
        assert result.exit_code == 0
        assert "Close it" not in result.output and "Warning" not in result.output


class TestIssueCloseAttest:
    """--attest goes with the update as one request (CHT-1326, CHT-1472)."""

    @pytest.fixture
    def client(self, mock_issue):
        from cli.main import client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_me = MagicMock(return_value={"id": "user-1"})
        client.update_issue = MagicMock(
            side_effect=lambda _id, attest=None, **kw: {**mock_issue, "attested": list(attest or {}) or None})
        client.attest_ritual_for_issue = MagicMock()
        client.complete_gate_ritual_for_issue = MagicMock()
        return client

    @pytest.mark.parametrize("args,fields", [
        (["close"], {"status": "done"}),
        (["complete"], {"status": "done"}),
        (["update", "--status", "done"], {"status": "done"}),
        (["claim"], {"assignee_id": "user-1", "status": "in_progress"}),
        (["start"], {"assignee_id": "user-1", "status": "in_progress"}),
    ])
    def test_notes_are_sent_with_the_update(self, cli_runner, client, args, fields):
        from cli.main import cli

        result = cli_runner.invoke(cli, [
            'issue', args[0], 'CHT-100', *args[1:],
            '--attest', 'close-gate:ADR: written', '--attest', 'doc-refresh:README updated',
        ])

        assert result.exit_code == 0, result.output
        client.update_issue.assert_called_once_with(
            'issue-uuid-123', **fields,
            attest={"close-gate": "ADR: written", "doc-refresh": "README updated"})
        client.attest_ritual_for_issue.assert_not_called()
        client.complete_gate_ritual_for_issue.assert_not_called()
        assert 'close-gate attested' in result.output and 'doc-refresh attested' in result.output

    def test_close_attest_rejects_missing_note(self, cli_runner, client):
        """A spec without a note is refused up front."""
        from cli.main import cli

        result = cli_runner.invoke(cli, ['issue', 'close', 'CHT-100', '--attest', 'close-gate'])

        assert result.exit_code != 0
        client.update_issue.assert_not_called()

    def test_a_refusal_does_not_claim_the_close(self, cli_runner, client):
        from cli.main import cli, APIError

        client.update_issue = MagicMock(side_effect=APIError("'no-such-ritual' is not a pending ticket ritual"))

        result = cli_runner.invoke(cli, ['issue', 'close', 'CHT-100', '--attest', 'no-such-ritual:note'])

        assert result.exit_code != 0
        assert 'no-such-ritual' in result.output
        assert 'closed' not in result.output and 'attested' not in result.output

    def test_update_attest_only_json_emits_issue(self, cli_runner, client):
        """Attestation-only `issue update --attest --json` prints one issue."""
        from cli.main import cli

        result = cli_runner.invoke(cli, [
            'issue', 'update', 'CHT-100', '--attest', 'close-gate:notes here', '--json',
        ])

        assert result.exit_code == 0, result.output
        client.update_issue.assert_called_once_with('issue-uuid-123', attest={"close-gate": "notes here"})
        assert json.loads(result.stdout)["identifier"] == "CHT-100"


class TestIssueWontfix:
    """Tests for issue wontfix command."""

    def test_wontfix_cancels_issue(self, cli_runner, mock_issue):
        """issue wontfix marks as canceled."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'wontfix', 'CHT-100'])

        assert result.exit_code == 0
        assert 'wontfix' in result.output.lower()
        client.update_issue.assert_called_once_with('issue-uuid-123', status='canceled')

    def test_wontfix_already_canceled(self, cli_runner):
        """issue wontfix on already-canceled issue shows message."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value={
            "id": "issue-uuid-123",
            "identifier": "CHT-100",
            "status": "canceled",
        })

        result = cli_runner.invoke(cli, ['issue', 'wontfix', 'CHT-100'])

        assert result.exit_code == 0
        assert 'already canceled' in result.output.lower()


class TestIssueClaim:
    """Tests for issue claim command."""

    def test_claim_assigns_and_starts(self, cli_runner, mock_issue):
        """issue claim assigns to self and moves to in_progress."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_me = MagicMock(return_value={"id": "user-uuid-me"})
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'claim', 'CHT-100'])

        assert result.exit_code == 0
        assert 'claimed' in result.output.lower()
        client.update_issue.assert_called_once_with(
            'issue-uuid-123', assignee_id='user-uuid-me', status='in_progress',
        )

    def test_claim_without_lease_omits_lease_seconds(self, cli_runner, mock_issue):
        """No --lease: lease_seconds isn't sent, server default applies (CHT-1246)."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_me = MagicMock(return_value={"id": "user-uuid-me"})
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'claim', 'CHT-100'])

        assert result.exit_code == 0
        kwargs = client.update_issue.call_args[1]
        assert 'lease_seconds' not in kwargs

    def test_claim_with_lease_passes_parsed_seconds(self, cli_runner, mock_issue):
        """--lease 4h parses to seconds and is forwarded (CHT-1246)."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_me = MagicMock(return_value={"id": "user-uuid-me"})
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'claim', 'CHT-100', '--lease', '4h'])

        assert result.exit_code == 0
        kwargs = client.update_issue.call_args[1]
        assert kwargs['lease_seconds'] == 4 * 3600

    def test_claim_with_zero_lease_rejected(self, cli_runner, mock_issue):
        """--lease 0 is ambiguous (instant expiry); rejected like await --timeout 0."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_me = MagicMock(return_value={"id": "user-uuid-me"})
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'claim', 'CHT-100', '--lease', '0'])

        assert result.exit_code == 2
        assert '--lease' in result.output
        client.update_issue.assert_not_called()

    def test_start_alias_passes_lease_through(self, cli_runner, mock_issue):
        """'issue start --lease' forwards to claim's lease handling (CHT-1246)."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_me = MagicMock(return_value={"id": "user-uuid-me"})
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'start', 'CHT-100', '--lease', '30m'])

        assert result.exit_code == 0, result.output
        kwargs = client.update_issue.call_args[1]
        assert kwargs['lease_seconds'] == 30 * 60


class TestIssueRituals:
    """Tests for issue rituals command."""

    def test_rituals_shows_pending(self, cli_runner, mock_issue):
        """issue rituals shows pending rituals."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_pending_issue_rituals = MagicMock(return_value={
            "pending_rituals": [
                {"name": "run-tests", "approval_mode": "auto", "prompt": "Run tests?", "attestation": None},
            ],
            "completed_rituals": [],
        })

        result = cli_runner.invoke(cli, ['issue', 'rituals', 'CHT-100'])

        assert result.exit_code == 0
        assert 'run-tests' in result.output
        assert 'Run tests?' in result.output

    def test_rituals_shows_completed(self, cli_runner, mock_issue):
        """issue rituals shows completed rituals with checkmark."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_pending_issue_rituals = MagicMock(return_value={
            "pending_rituals": [],
            "completed_rituals": [
                {
                    "name": "run-tests",
                    "attestation": {"note": "All pass", "attested_at": "2026-02-15T12:00:00"},
                },
            ],
        })

        result = cli_runner.invoke(cli, ['issue', 'rituals', 'CHT-100'])

        assert result.exit_code == 0
        assert '✓' in result.output
        assert 'run-tests' in result.output

    def test_rituals_no_rituals(self, cli_runner, mock_issue):
        """issue rituals with no rituals shows message."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_pending_issue_rituals = MagicMock(return_value={
            "pending_rituals": [],
            "completed_rituals": [],
        })

        result = cli_runner.invoke(cli, ['issue', 'rituals', 'CHT-100'])

        assert result.exit_code == 0
        assert 'No ticket-level rituals' in result.output


class TestIssueEscalate:
    """Tests for issue escalate command."""

    def test_escalate_bumps_priority(self, cli_runner):
        """issue escalate increases priority by one level."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value={
            "id": "issue-uuid-123",
            "identifier": "CHT-100",
            "priority": "medium",
        })
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'escalate', 'CHT-100'])

        assert result.exit_code == 0
        assert 'high' in result.output.lower()
        client.update_issue.assert_called_once_with('issue-uuid-123', priority='high')

    def test_escalate_from_no_priority(self, cli_runner):
        """issue escalate from no_priority goes to low."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value={
            "id": "issue-uuid-123",
            "identifier": "CHT-100",
            "priority": "no_priority",
        })
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'escalate', 'CHT-100'])

        assert result.exit_code == 0
        client.update_issue.assert_called_once_with('issue-uuid-123', priority='low')

    def test_escalate_already_urgent(self, cli_runner):
        """issue escalate at urgent shows message."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value={
            "id": "issue-uuid-123",
            "identifier": "CHT-100",
            "priority": "urgent",
        })

        result = cli_runner.invoke(cli, ['issue', 'escalate', 'CHT-100'])

        assert result.exit_code == 0
        assert 'already' in result.output.lower()


class TestIssueDeescalate:
    """Tests for issue deescalate command."""

    def test_deescalate_lowers_priority(self, cli_runner):
        """issue deescalate decreases priority by one level."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value={
            "id": "issue-uuid-123",
            "identifier": "CHT-100",
            "priority": "high",
        })
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'deescalate', 'CHT-100'])

        assert result.exit_code == 0
        assert 'medium' in result.output.lower()
        client.update_issue.assert_called_once_with('issue-uuid-123', priority='medium')

    def test_deescalate_already_lowest(self, cli_runner):
        """issue deescalate at no_priority shows message."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value={
            "id": "issue-uuid-123",
            "identifier": "CHT-100",
            "priority": "no_priority",
        })

        result = cli_runner.invoke(cli, ['issue', 'deescalate', 'CHT-100'])

        assert result.exit_code == 0
        assert 'already' in result.output.lower()


class TestIssueActionsJsonOutput:
    """State-transition/mutation commands across the issue group previously
    had no --json support at all (CHT-1222). Each now emits the affected
    entity as a single JSON object on stdout, with status lines redirected
    to stderr by the shared JsonAwareConsole -- verified here via
    result.stdout (pure stdout) rather than result.output (mixed)."""

    def test_delete_json(self, cli_runner, mock_issue):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.delete_issue = MagicMock()

        with patch('cli.main.confirm_action', return_value=True):
            result = cli_runner.invoke(cli, ['issue', 'delete', 'CHT-100', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data == {"deleted": True, "id": "issue-uuid-123", "identifier": "CHT-100"}
        assert 'deleted' in result.stderr.lower()

    def test_block_json(self, cli_runner):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(side_effect=[
            {"id": "issue-1", "identifier": "CHT-100"},
            {"id": "issue-2", "identifier": "CHT-200"},
        ])
        client.create_relation = MagicMock(return_value={"id": "rel-1", "relation_type": "blocks"})

        result = cli_runner.invoke(cli, ['issue', 'block', 'CHT-100', 'CHT-200', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data == {"id": "rel-1", "relation_type": "blocks"}

    def test_unblock_json(self, cli_runner, mock_issue):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.delete_relation = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'unblock', 'CHT-100', 'rel-uuid-123', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data['deleted'] is True
        assert data['id'] == 'rel-uuid-123'

    def test_duplicate_json(self, cli_runner):
        from cli.main import cli, client

        final_dup = {"id": "dup-id", "identifier": "CHT-101", "status": "canceled"}
        client.get_issue_by_identifier = MagicMock(side_effect=[
            {"id": "dup-id", "identifier": "CHT-101", "status": "in_progress"},
            {"id": "orig-id", "identifier": "CHT-100", "status": "in_progress"},
            final_dup,  # json_result's refetch after the mutation
        ])
        client.create_relation = MagicMock()
        client.create_comment = MagicMock()
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'duplicate', 'CHT-101', 'CHT-100', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data == final_dup

    def test_assign_json(self, cli_runner, mock_issue):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_issue = MagicMock()

        with patch('cli.main.resolve_assignee_id', return_value='user-uuid-456'):
            result = cli_runner.invoke(cli, ['issue', 'assign', 'CHT-100', 'alice', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data['identifier'] == 'CHT-100'

    def test_move_json(self, cli_runner, mock_issue):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'move', 'CHT-100', 'done', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data['identifier'] == 'CHT-100'
        assert 'moved' in result.stderr.lower()

    def test_close_json(self, cli_runner, mock_issue):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'close', 'CHT-100', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data['identifier'] == 'CHT-100'

    def test_complete_alias_json_emits_exactly_once(self, cli_runner, mock_issue):
        """complete delegates to close.callback(); this must NOT double-emit
        the JSON payload (CHT-1222) -- stdout must still be exactly one
        JSON value."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'complete', 'CHT-100', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)  # raises if more than one value present
        assert data['identifier'] == 'CHT-100'

    def test_wontfix_json(self, cli_runner, mock_issue):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'wontfix', 'CHT-100', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data['identifier'] == 'CHT-100'

    def test_wontfix_already_canceled_json_still_emits_json(self, cli_runner):
        """The early-return-if-already-canceled path must still honor
        --json (return the current issue) rather than leaving stdout
        empty."""
        from cli.main import cli, client

        canceled_issue = {"id": "issue-uuid-123", "identifier": "CHT-100", "status": "canceled"}
        client.get_issue_by_identifier = MagicMock(return_value=canceled_issue)

        result = cli_runner.invoke(cli, ['issue', 'wontfix', 'CHT-100', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data['status'] == 'canceled'

    def test_cancel_alias_json_emits_exactly_once(self, cli_runner, mock_issue):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'cancel', 'CHT-100', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data['identifier'] == 'CHT-100'

    def test_claim_json(self, cli_runner, mock_issue):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_me = MagicMock(return_value={"id": "user-uuid-me"})
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'claim', 'CHT-100', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data['identifier'] == 'CHT-100'

    def test_start_alias_json_emits_exactly_once(self, cli_runner, mock_issue):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.get_me = MagicMock(return_value={"id": "user-uuid-me"})
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'start', 'CHT-100', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data['identifier'] == 'CHT-100'

    def test_rituals_json(self, cli_runner, mock_issue):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        ritual_status = {
            "pending_rituals": [{"name": "run-tests", "approval_mode": "auto"}],
            "completed_rituals": [],
        }
        client.get_pending_issue_rituals = MagicMock(return_value=ritual_status)

        result = cli_runner.invoke(cli, ['issue', 'rituals', 'CHT-100', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data == ritual_status

    def test_escalate_json(self, cli_runner):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value={
            "id": "issue-uuid-123", "identifier": "CHT-100", "priority": "medium",
        })
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'escalate', 'CHT-100', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data['identifier'] == 'CHT-100'

    def test_deescalate_json(self, cli_runner):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value={
            "id": "issue-uuid-123", "identifier": "CHT-100", "priority": "high",
        })
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'deescalate', 'CHT-100', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data['identifier'] == 'CHT-100'


class TestConfirmationPromptContract:
    """Drive the REAL click.confirm() path — no confirm_action mocking —
    via CliRunner input streams (CHT-1222 review finding #2). Previously,
    click.confirm's default err=False leaked the raw prompt text onto
    stdout, breaking the one-JSON-value contract on every delete-style
    command; and under --json with empty stdin the prompt text WAS the
    entire stdout."""

    def test_json_without_yes_never_prompts_emits_json_error(self, cli_runner, mock_issue):
        """Under --json with no --yes: no prompt at all (a machine consumer
        can't answer a TTY), {"error": ...} directing the caller to --yes,
        exit 2, mutation not performed."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.delete_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'delete', 'CHT-100', '--json'], input='')

        assert result.exit_code == 2
        data = json.loads(result.stdout)  # raises if the prompt leaked to stdout
        assert '--yes' in data['error']
        client.delete_issue.assert_not_called()

    def test_json_with_yes_proceeds(self, cli_runner, mock_issue):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.delete_issue = MagicMock()

        result = cli_runner.invoke(cli, ['--yes', 'issue', 'delete', 'CHT-100', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data['deleted'] is True
        client.delete_issue.assert_called_once_with('issue-uuid-123')

    def test_interactive_prompt_goes_to_stderr_not_stdout(self, cli_runner, mock_issue):
        """Outside --json, the confirmation prompt itself belongs on
        stderr — stdout stays reserved for command output."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.delete_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'delete', 'CHT-100'], input='y\n')

        assert result.exit_code == 0
        assert 'Are you sure' in result.stderr
        assert 'Are you sure' not in result.stdout
        client.delete_issue.assert_called_once()

    def test_interactive_decline_aborts_without_mutation(self, cli_runner, mock_issue):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.delete_issue = MagicMock()

        result = cli_runner.invoke(cli, ['issue', 'delete', 'CHT-100'], input='n\n')

        assert result.exit_code == 0
        client.delete_issue.assert_not_called()

    def test_comment_delete_json_without_yes_same_contract(self, cli_runner, mock_issue):
        """Same guarantee on the other confirmation-gated commands this
        branch wired --json onto."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.delete_comment = MagicMock()

        result = cli_runner.invoke(
            cli, ['issue', 'comment-delete', 'CHT-100', 'comment-1', '--json'], input='',
        )

        assert result.exit_code == 2
        data = json.loads(result.stdout)
        assert '--yes' in data['error']
        client.delete_comment.assert_not_called()


class TestIssueCommentJsonOutput:
    """issue comment/comment-edit/comment-delete previously had no --json
    at all, so an agent had no parseable way to learn a comment's id
    without a follow-up `issue show --json` (CHT-1222)."""

    def test_comment_json_includes_comment_id(self, cli_runner, mock_issue):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.create_comment = MagicMock(return_value={
            "id": "comment-1", "content": "hello", "issue_id": "issue-uuid-123",
        })

        result = cli_runner.invoke(cli, ['issue', 'comment', 'CHT-100', 'hello', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data['id'] == 'comment-1'
        assert 'added' in result.stderr.lower()

    def test_comment_prints_mention_warnings(self, cli_runner, mock_issue):
        """CHT-1735: an @handle that reached nobody is reported, in text
        and in --json."""
        from cli.main import cli, client

        warning = "@claude is ambiguous; nobody was notified. Use one of: @claude-mcp, @claude-3f9a1c."
        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.create_comment = MagicMock(return_value={"id": "comment-1", "content": "@claude", "warnings": [warning]})

        result = cli_runner.invoke(cli, ['issue', 'comment', 'CHT-100', '@claude'])
        assert result.exit_code == 0, result.output
        assert "Warning: @claude is ambiguous" in result.output
        assert "@claude-3f9a1c" in result.output

        result = cli_runner.invoke(cli, ['issue', 'comment', 'CHT-100', '@claude', '--json'])
        assert result.exit_code == 0, result.output
        assert json.loads(result.stdout)["warnings"] == [warning]

    def test_comment_edit_json(self, cli_runner, mock_issue):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.update_comment = MagicMock(return_value={"id": "comment-1", "content": "edited"})

        result = cli_runner.invoke(cli, [
            'issue', 'comment-edit', 'CHT-100', 'comment-1', 'edited', '--json',
        ])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data['id'] == 'comment-1'
        assert data['content'] == 'edited'

    def test_comment_delete_json(self, cli_runner, mock_issue):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value=mock_issue)
        client.delete_comment = MagicMock()

        with patch('cli.main.confirm_action', return_value=True):
            result = cli_runner.invoke(cli, [
                'issue', 'comment-delete', 'CHT-100', 'comment-1', '--json',
            ])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data == {
            "deleted": True, "id": "comment-1",
            "issue_id": "issue-uuid-123", "identifier": "CHT-100",
        }


class TestWebLink:
    """CHT-1871: what a person can open, printed whole however long."""

    URL = "https://chaotic.a-rather-long-host-name.example.com/with/a/prefix/that/goes/on/issue/CHT-42"

    def test_show_and_create_print_it(self, cli_runner, mock_issue):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value={**mock_issue, "url": self.URL})
        client.create_issue = MagicMock(return_value={**mock_issue, "url": self.URL})
        for name in ("get_comments", "get_sub_issues", "get_relations", "list_attachments"):
            setattr(client, name, MagicMock(return_value=[]))
        for args in (["issue", "show", "CHT-42"], ["issue", "create", "--title", "T"]):
            result = cli_runner.invoke(cli, args)
            assert result.exit_code == 0, result.output
            assert self.URL in result.output.splitlines()

    def test_an_older_server_sends_none(self, cli_runner, mock_issue):
        from cli.main import cli, client

        client.create_issue = MagicMock(return_value=mock_issue)
        result = cli_runner.invoke(cli, ["issue", "create", "--title", "T"])
        assert result.exit_code == 0 and "http" not in result.output
