"""Tests for document CLI commands (CHT-887).

Tests cover: doc list, create, show, comment, update, delete, link, unlink, open.
"""
import json
from unittest.mock import patch, MagicMock
import pytest


@pytest.fixture(autouse=True)
def mock_dependencies(patched_client, patched_auth, patched_project):
    """Mock client, config, and auth before importing main."""
    yield


@pytest.fixture
def mock_document():
    """Standard document."""
    return {
        "id": "doc-uuid-123",
        "title": "Sprint Report",
        "content": "## Summary\nGood sprint.",
        "icon": "📊",
        "project_id": "test-project-123",
        "sprint_id": None,
        "author_name": "Alice",
        "updated_at": "2026-02-15T12:00:00",
        "created_at": "2026-02-14T10:00:00",
    }


class TestDocList:
    """Tests for doc list command."""

    def test_doc_list_shows_documents(self, cli_runner, mock_document):
        """doc list displays documents in a table."""
        from cli.main import cli, client

        client.get_documents = MagicMock(return_value=[mock_document])

        result = cli_runner.invoke(cli, ['doc', 'list'])

        assert result.exit_code == 0
        assert 'Sprint Report' in result.output

    def test_doc_list_no_documents(self, cli_runner):
        """doc list with no docs shows message."""
        from cli.main import cli, client

        client.get_documents = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['doc', 'list'])

        assert result.exit_code == 0
        assert 'No documents found' in result.output

    def test_doc_list_json(self, cli_runner, mock_document):
        """doc list --json outputs JSON."""
        from cli.main import cli, client

        client.get_documents = MagicMock(return_value=[mock_document])

        result = cli_runner.invoke(cli, ['doc', 'list', '--json'])

        assert result.exit_code == 0
        data = json.loads(result.stdout)
        assert isinstance(data, list)
        assert data[0]['title'] == 'Sprint Report'

    def test_doc_list_search(self, cli_runner):
        """doc list --search passes search to API."""
        from cli.main import cli, client

        client.get_documents = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['doc', 'list', '--search', 'report'])

        assert result.exit_code == 0
        client.get_documents.assert_called_once()
        call_kwargs = client.get_documents.call_args
        assert call_kwargs[1].get('search') == 'report'

    def test_doc_list_all_flag(self, cli_runner):
        """doc list --all shows all docs not just current project."""
        from cli.main import cli, client

        client.get_documents = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['doc', 'list', '--all'])

        assert result.exit_code == 0
        # With --all, project_id should be None
        call_args = client.get_documents.call_args
        # With --all, project_id kwarg should be None
        assert call_args[1].get('project_id') is None

    STALE_HINT = (
        "Project not found in team ENG: your current project may belong to another team. "
        "Run `chaotic project use <key>` to pick one of this team's projects, "
        "`chaotic team use <team>` to switch to the project's team, or pass --project or --all."
    )

    @staticmethod
    def _not_found(message):
        from cli.main import APIError
        error = APIError(message)
        error.status_code = 404
        error.detail = message
        return error

    @pytest.mark.parametrize("as_json", [False, True])
    def test_doc_list_project_of_another_team(self, cli_runner, as_json):
        """A current project from another team (a stale profile) answers
        404 "Project not found", as the comment and activity feeds do
        (CHT-1976). The command says why and what to do, exits 1 with no
        traceback, and does not retry team-wide (only a 403 does that)."""
        from cli.main import cli, client

        client.get_documents = MagicMock(side_effect=self._not_found("Project not found"))
        client.get_team = MagicMock(return_value={"id": "test-team-123", "key": "ENG", "name": "Engineering"})
        client.get_me = MagicMock()

        result = cli_runner.invoke(cli, ['doc', 'list'] + (['--json'] if as_json else []))

        assert result.exit_code == 1, result.output
        assert result.exception is None or isinstance(result.exception, SystemExit)
        assert 'Traceback' not in result.output
        if as_json:
            # The CLI's own code, not one the server sent (CHT-1976 review).
            assert json.loads(result.stdout) == {"error": self.STALE_HINT, "error_code": "stale_current_project"}
        else:
            assert ' '.join(result.output.split()) == f"Error: {self.STALE_HINT}"
        client.get_documents.assert_called_once()
        assert client.get_documents.call_args[1].get('project_id') == 'test-project-123'
        client.get_me.assert_not_called()

    def test_doc_list_project_of_another_team_without_team_lookup(self, cli_runner):
        """The hint does not depend on the team lookup succeeding."""
        from cli.main import cli, client, APIError

        client.get_documents = MagicMock(side_effect=self._not_found("Project not found"))
        client.get_team = MagicMock(side_effect=APIError("boom"))

        result = cli_runner.invoke(cli, ['doc', 'list'])

        assert result.exit_code == 1
        assert "Project not found in the current team" in ' '.join(result.output.split())

    def test_doc_list_sprint_not_found_is_not_the_stale_project_hint(self, cli_runner):
        """Only the project filter's 404 gets the hint: a sprint deleted
        since it was resolved answers 404 "Sprint not found" (CHT-1976
        review)."""
        from cli.main import cli, client

        client.get_documents = MagicMock(side_effect=self._not_found("Sprint not found"))
        client.get_team = MagicMock()

        with patch('cli.main.resolve_sprint_id', return_value='sprint-1'):
            result = cli_runner.invoke(cli, ['doc', 'list', '--sprint', 'current', '--json'])

        assert result.exit_code == 1
        assert json.loads(result.stdout) == {"error": "Sprint not found", "error_code": "not_found"}
        client.get_team.assert_not_called()

    def test_doc_list_explicit_project_keeps_server_message(self, cli_runner):
        """--project is resolved in the current team: a 404 there is not
        about a stale profile, so it is passed through as is."""
        from cli.main import cli, client

        client.get_documents = MagicMock(side_effect=self._not_found("Project not found"))

        with patch('cli.main.resolve_project_id', return_value='proj-eng'):
            result = cli_runner.invoke(cli, ['doc', 'list', '--project', 'ENG'])

        assert result.exit_code == 1
        assert 'Error: Project not found' in result.output
        assert 'current project' not in result.output

    @pytest.mark.parametrize("as_json", [False, True])
    def test_doc_list_all_with_sprint_needs_a_project(self, cli_runner, as_json):
        """--all has no project to resolve --sprint in; it used to resolve it
        against the current project, which may be another team's, and list
        nothing (CHT-1976 review)."""
        from cli.main import cli, client

        client.get_documents = MagicMock(return_value=[])
        resolve = MagicMock(return_value='sprint-1')

        with patch('cli.main.resolve_sprint_id', resolve):
            result = cli_runner.invoke(cli, ['doc', 'list', '--all', '--sprint', 'current'] + (['--json'] if as_json else []))

        assert result.exit_code == 2, result.output
        assert '--sprint names a sprint of one project: drop --all, or pass --project.' in result.output
        if as_json:
            assert json.loads(result.stdout)["error_code"] == "usage_error"
        resolve.assert_not_called()
        client.get_documents.assert_not_called()

    def test_doc_list_all_with_sprint_and_project_resolves_in_that_project(self, cli_runner):
        from cli.main import cli, client

        client.get_documents = MagicMock(return_value=[])
        resolve = MagicMock(return_value='sprint-1')

        with patch('cli.main.resolve_project_id', return_value='proj-eng'), patch('cli.main.resolve_sprint_id', resolve):
            result = cli_runner.invoke(cli, ['doc', 'list', '--all', '--project', 'ENG', '--sprint', 'current'])

        assert result.exit_code == 0, result.output
        resolve.assert_called_once_with('current', 'proj-eng')
        assert client.get_documents.call_args[1] == {'project_id': 'proj-eng', 'sprint_id': 'sprint-1', 'search': None}


class TestDocCreate:
    """Tests for doc create command."""

    def test_doc_create_positional_title(self, cli_runner):
        """doc create with positional title words."""
        from cli.main import cli, client

        client.create_document = MagicMock(return_value={
            "id": "new-doc-id",
            "title": "Sprint 45 Report",
        })

        result = cli_runner.invoke(cli, ['doc', 'create', 'Sprint', '45', 'Report'])

        assert result.exit_code == 0
        assert 'Sprint 45 Report' in result.output
        assert 'created' in result.output.lower()
        # CHT-2183: the id, and the markdown link that uses it.
        assert 'ID: new-doc-id' in result.output
        assert '[Sprint 45 Report](/document/new-doc-id)' in result.output

    def test_doc_create_link_survives_markup_in_title(self, cli_runner):
        """A title with brackets is printed literally, not read as Rich markup."""
        from cli.main import cli, client

        client.create_document = MagicMock(return_value={"id": "d1", "title": "[red]Notes[/red]"})
        result = cli_runner.invoke(cli, ['doc', 'create', 'x'])
        assert result.exit_code == 0, result.output
        assert '[\\[red\\]Notes\\[/red\\]](/document/d1)' in result.output

    def test_doc_create_link_escapes_a_stray_bracket(self, cli_runner):
        """A stray "]" in the title is escaped, so the printed link still
        renders as one link (CHT-2183 private loop)."""
        from cli.main import cli, client

        client.create_document = MagicMock(return_value={"id": "d1", "title": "Weird ] ) a\\b"})
        result = cli_runner.invoke(cli, ['doc', 'create', 'x'])
        assert result.exit_code == 0, result.output
        assert '[Weird \\] ) a\\\\b](/document/d1)' in result.output

    @pytest.mark.parametrize("title,text", [
        ("**bold** `code` ~~x~~", "\\*\\*bold\\*\\* \\`code\\` \\~\\~x\\~\\~"),
        ("Q&A <b> | !", "Q\\&A \\<b\\> \\| \\!"),
        ("a\n\nb", "a b"),
        ("   ", "Untitled"),
    ])
    def test_doc_create_link_text_is_escaped_like_the_web_app(self, cli_runner, title, text):
        """The printed link's text is escaped as the web app's [[ picker
        escapes it, so it renders as one link (PR #711 review I1)."""
        from cli.main import cli, client

        client.create_document = MagicMock(return_value={"id": "d1", "title": title})
        result = cli_runner.invoke(cli, ['doc', 'create', 'x'])
        assert result.exit_code == 0, result.output
        assert f"[{text}](/document/d1)" in result.output

    def test_link_text_specials_match_the_web_app(self):
        """LINK_TEXT_SPECIALS stays in step with escapeLinkText in
        frontend/src/doc-ref-syntax.js (PR #711 review I1)."""
        import re as _re
        from pathlib import Path as _Path
        from cli.commands.doc import LINK_TEXT_SPECIALS

        js = (_Path(__file__).resolve().parents[2] / "frontend" / "src" / "doc-ref-syntax.js").read_text()
        m = _re.search(r"export function escapeLinkText[^{]*\{[^}]*?\.replace\(/\[([^/]*)\]/g", js, _re.S)
        assert m, "escapeLinkText's character class not found"
        js_chars = set(_re.sub(r"\\(.)", r"\1", m.group(1)))
        assert js_chars == set(LINK_TEXT_SPECIALS)

    def test_doc_create_without_an_id_prints_no_link(self, cli_runner):
        from cli.main import cli, client

        client.create_document = MagicMock(return_value={"title": "T"})
        result = cli_runner.invoke(cli, ['doc', 'create', 'T'])
        assert result.exit_code == 0, result.output
        assert 'ID:' not in result.output and '/document/' not in result.output

    def test_doc_create_and_show_print_the_address(self, cli_runner, mock_document):
        """CHT-1871."""
        from cli.main import cli, client

        there = {**mock_document, "url": "https://tracker.example.com/document/d1"}
        client.create_document = MagicMock(return_value=there)
        client.get_document = MagicMock(return_value=there)
        client.get_documents = MagicMock(return_value=[there])
        client.get_document_issues = MagicMock(return_value=[])
        client.get_document_comments = MagicMock(return_value=[])
        for args in (["create", "T"], ["show", mock_document["id"]]):
            result = cli_runner.invoke(cli, ["doc", *args])
            assert "https://tracker.example.com/document/d1" in result.output, result.output

    def test_doc_create_json_unchanged(self, cli_runner):
        """--json still prints only the document (CHT-2183)."""
        import json as _json
        from cli.main import cli, client

        client.create_document = MagicMock(return_value={"id": "d1", "title": "T"})
        result = cli_runner.invoke(cli, ['doc', 'create', 'T', '--json'])
        assert result.exit_code == 0, result.output
        assert _json.loads(result.output) == {"id": "d1", "title": "T"}

    def test_doc_create_with_content(self, cli_runner):
        """doc create with --content."""
        from cli.main import cli, client

        client.create_document = MagicMock(return_value={
            "id": "new-doc-id",
            "title": "My Doc",
        })

        result = cli_runner.invoke(cli, [
            'doc', 'create', 'My', 'Doc', '--content', 'Some content here',
        ])

        assert result.exit_code == 0
        call_kwargs = client.create_document.call_args[1]
        assert call_kwargs.get('content') == 'Some content here'

    def test_doc_create_with_icon(self, cli_runner):
        """doc create with --icon."""
        from cli.main import cli, client

        client.create_document = MagicMock(return_value={
            "id": "new-doc-id",
            "title": "Report",
        })

        result = cli_runner.invoke(cli, [
            'doc', 'create', 'Report', '--icon', '📊',
        ])

        assert result.exit_code == 0
        call_kwargs = client.create_document.call_args[1]
        assert call_kwargs.get('icon') == '📊'

    def test_doc_create_global(self, cli_runner):
        """doc create --global creates team-wide doc."""
        from cli.main import cli, client

        client.create_document = MagicMock(return_value={
            "id": "new-doc-id",
            "title": "Global Doc",
        })

        with patch('cli.main.get_current_project', return_value='test-project-123'):
            result = cli_runner.invoke(cli, ['doc', 'create', 'Global', 'Doc', '--global'])

        assert result.exit_code == 0
        call_kwargs = client.create_document.call_args[1]
        assert call_kwargs.get('project_id') is None
        assert 'global' in result.output.lower()

    def test_doc_create_no_title_shows_error(self, cli_runner):
        """doc create without title shows usage error."""
        from cli.main import cli

        result = cli_runner.invoke(cli, ['doc', 'create'])

        assert result.exit_code != 0

    def test_doc_create_json(self, cli_runner):
        """doc create --json outputs JSON."""
        from cli.main import cli, client

        client.create_document = MagicMock(return_value={
            "id": "new-doc-id",
            "title": "JSON Doc",
        })

        result = cli_runner.invoke(cli, ['doc', 'create', 'JSON', 'Doc', '--json'])

        assert result.exit_code == 0
        assert 'JSON Doc' in result.output


class TestDocShow:
    """Tests for doc show command."""

    def test_doc_show_renders_panel(self, cli_runner, mock_document):
        """doc show displays document content in a panel."""
        from cli.main import cli, client

        client.get_document = MagicMock(return_value=mock_document)
        client.get_document_issues = MagicMock(return_value=[])
        client.get_document_comments = MagicMock(return_value=[
            {"author_name": "Bob", "content": "Looks good!", "created_at": "2026-02-15T14:00:00"},
        ])

        with patch('cli.main.resolve_document_id', return_value='doc-uuid-123'):
            result = cli_runner.invoke(cli, ['doc', 'show', 'doc-uuid-123'])

        assert result.exit_code == 0
        assert 'Sprint Report' in result.output
        # Comments show by default
        assert 'Bob' in result.output
        assert 'Looks good!' in result.output

    def test_doc_show_no_comments(self, cli_runner, mock_document):
        """doc show --no-comments hides comments."""
        from cli.main import cli, client

        client.get_document = MagicMock(return_value=mock_document)
        client.get_document_issues = MagicMock(return_value=[])

        with patch('cli.main.resolve_document_id', return_value='doc-uuid-123'):
            result = cli_runner.invoke(cli, ['doc', 'show', 'doc-uuid-123', '--no-comments'])

        assert result.exit_code == 0
        assert 'Sprint Report' in result.output
        client.get_document_comments = MagicMock()
        client.get_document_comments.assert_not_called()

    def test_doc_show_with_linked_issues(self, cli_runner, mock_document):
        """doc show displays linked issues."""
        from cli.main import cli, client

        client.get_document = MagicMock(return_value=mock_document)
        client.get_document_issues = MagicMock(return_value=[
            {"identifier": "CHT-100", "title": "Linked issue", "status": "in_progress"},
        ])
        client.get_document_comments = MagicMock(return_value=[])

        with patch('cli.main.resolve_document_id', return_value='doc-uuid-123'):
            result = cli_runner.invoke(cli, ['doc', 'show', 'doc-uuid-123'])

        assert result.exit_code == 0
        assert 'CHT-100' in result.output

    def test_doc_show_json(self, cli_runner, mock_document):
        """doc show --json outputs JSON."""
        from cli.main import cli, client

        client.get_document = MagicMock(return_value=mock_document)

        with patch('cli.main.resolve_document_id', return_value='doc-uuid-123'):
            result = cli_runner.invoke(cli, ['doc', 'show', 'doc-uuid-123', '--json'])

        assert result.exit_code == 0
        assert 'Sprint Report' in result.output


class TestDocComment:
    """Tests for doc comment command."""

    def test_doc_comment_adds_comment(self, cli_runner):
        """doc comment adds a comment to a document."""
        from cli.main import cli, client

        client.create_document_comment = MagicMock()

        with patch('cli.main.resolve_document_id', return_value='doc-uuid-123'):
            result = cli_runner.invoke(cli, ['doc', 'comment', 'doc-uuid-123', 'Great doc!'])

        assert result.exit_code == 0
        assert 'Comment added' in result.output
        client.create_document_comment.assert_called_once_with('doc-uuid-123', 'Great doc!')


class TestDocUpdate:
    """Tests for doc update command."""

    def test_doc_update_title(self, cli_runner):
        """doc update --title updates the title."""
        from cli.main import cli, client

        client.update_document = MagicMock()

        with patch('cli.main.resolve_document_id', return_value='doc-uuid-123'):
            result = cli_runner.invoke(cli, ['doc', 'update', 'doc-uuid-123', '--title', 'New Title'])

        assert result.exit_code == 0
        assert 'updated' in result.output.lower()
        client.update_document.assert_called_once_with('doc-uuid-123', title='New Title')

    def test_doc_update_no_options(self, cli_runner):
        """doc update with no options shows warning."""
        from cli.main import cli, client

        client.update_document = MagicMock()

        with patch('cli.main.resolve_document_id', return_value='doc-uuid-123'):
            result = cli_runner.invoke(cli, ['doc', 'update', 'doc-uuid-123'])

        assert result.exit_code == 0
        assert 'No updates provided' in result.output
        client.update_document.assert_not_called()

    def test_doc_update_make_global(self, cli_runner):
        """doc update --global removes project association."""
        from cli.main import cli, client

        client.update_document = MagicMock()

        with patch('cli.main.resolve_document_id', return_value='doc-uuid-123'):
            result = cli_runner.invoke(cli, ['doc', 'update', 'doc-uuid-123', '--global'])

        assert result.exit_code == 0
        client.update_document.assert_called_once_with('doc-uuid-123', project_id=None)

    def test_doc_update_remove_sprint(self, cli_runner):
        """doc update --no-sprint removes sprint."""
        from cli.main import cli, client

        client.update_document = MagicMock()

        with patch('cli.main.resolve_document_id', return_value='doc-uuid-123'):
            result = cli_runner.invoke(cli, ['doc', 'update', 'doc-uuid-123', '--no-sprint'])

        assert result.exit_code == 0
        client.update_document.assert_called_once_with('doc-uuid-123', sprint_id=None)


class TestDocDelete:
    """Tests for doc delete command."""

    def test_doc_delete_with_confirmation(self, cli_runner):
        """doc delete with yes confirmation deletes."""
        from cli.main import cli, client

        client.delete_document = MagicMock()

        with patch('cli.main.resolve_document_id', return_value='doc-uuid-123'), \
             patch('cli.main.confirm_action', return_value=True):
            result = cli_runner.invoke(cli, ['doc', 'delete', 'doc-uuid-123'])

        assert result.exit_code == 0
        assert 'deleted' in result.output.lower()
        client.delete_document.assert_called_once_with('doc-uuid-123')


class TestDocLink:
    """Tests for doc link command."""

    def test_doc_link_links_to_issue(self, cli_runner):
        """doc link links a document to an issue."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value={
            "id": "issue-uuid-123", "identifier": "CHT-100",
        })
        client.link_document_to_issue = MagicMock()

        with patch('cli.main.resolve_document_id', return_value='doc-uuid-123'):
            result = cli_runner.invoke(cli, ['doc', 'link', 'doc-uuid-123', 'CHT-100'])

        assert result.exit_code == 0
        assert 'linked' in result.output.lower()
        assert 'CHT-100' in result.output
        client.link_document_to_issue.assert_called_once_with('doc-uuid-123', 'issue-uuid-123')


class TestDocUnlink:
    """Tests for doc unlink command."""

    def test_doc_unlink_unlinks_from_issue(self, cli_runner):
        """doc unlink removes link between document and issue."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value={
            "id": "issue-uuid-123", "identifier": "CHT-100",
        })
        client.unlink_document_from_issue = MagicMock()

        with patch('cli.main.resolve_document_id', return_value='doc-uuid-123'):
            result = cli_runner.invoke(cli, ['doc', 'unlink', 'doc-uuid-123', 'CHT-100'])

        assert result.exit_code == 0
        assert 'unlinked' in result.output.lower()
        client.unlink_document_from_issue.assert_called_once_with('doc-uuid-123', 'issue-uuid-123')


class TestDocOpen:
    """Tests for doc open command."""

    def test_doc_open_opens_browser(self, cli_runner):
        """doc open opens URL in browser."""
        from cli.main import cli

        with patch('cli.main.resolve_document_id', return_value='doc-uuid-123'), \
             patch('cli.main.get_web_url', return_value='http://localhost:24267'), \
             patch('cli.main.webbrowser') as mock_wb:
            result = cli_runner.invoke(cli, ['doc', 'open', 'doc-uuid-123'])

        assert result.exit_code == 0
        mock_wb.open.assert_called_once()
        assert 'doc-uuid-123' in mock_wb.open.call_args[0][0]


class TestDocMutationsJsonOutput:
    """doc comment/comment-edit/comment-delete/update/delete/link/unlink
    previously had no --json support at all (CHT-1222). Each now emits a
    single JSON object on stdout; verified via result.stdout (pure
    stdout), not result.output (stdout+stderr mixed)."""

    def test_comment_json_includes_comment_id(self, cli_runner):
        from cli.main import cli, client

        client.create_document_comment = MagicMock(return_value={
            "id": "comment-1", "content": "Great doc!",
        })

        with patch('cli.main.resolve_document_id', return_value='doc-uuid-123'):
            result = cli_runner.invoke(cli, ['doc', 'comment', 'doc-uuid-123', 'Great doc!', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data['id'] == 'comment-1'
        assert 'added' in result.stderr.lower()

    def test_comment_edit_json(self, cli_runner):
        from cli.main import cli, client

        client.update_document_comment = MagicMock(return_value={
            "id": "comment-1", "content": "edited",
        })

        with patch('cli.main.resolve_document_id', return_value='doc-uuid-123'):
            result = cli_runner.invoke(cli, [
                'doc', 'comment-edit', 'doc-uuid-123', 'comment-1', 'edited', '--json',
            ])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data['id'] == 'comment-1'
        assert data['content'] == 'edited'

    def test_comment_delete_json(self, cli_runner):
        from cli.main import cli, client

        client.delete_document_comment = MagicMock()

        with patch('cli.main.resolve_document_id', return_value='doc-uuid-123'), \
             patch('cli.main.confirm_action', return_value=True):
            result = cli_runner.invoke(cli, [
                'doc', 'comment-delete', 'doc-uuid-123', 'comment-1', '--json',
            ])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data == {"deleted": True, "id": "comment-1", "document_id": "doc-uuid-123"}

    def test_update_json(self, cli_runner):
        from cli.main import cli, client

        client.update_document = MagicMock(return_value={
            "id": "doc-uuid-123", "title": "New Title",
        })

        with patch('cli.main.resolve_document_id', return_value='doc-uuid-123'):
            result = cli_runner.invoke(cli, [
                'doc', 'update', 'doc-uuid-123', '--title', 'New Title', '--json',
            ])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data['title'] == 'New Title'

    def test_update_no_options_json_still_emits_single_json_value(self, cli_runner):
        """The 'no updates provided' early return must still honor --json
        instead of leaving stdout empty (CHT-1222)."""
        from cli.main import cli, client

        client.update_document = MagicMock()

        with patch('cli.main.resolve_document_id', return_value='doc-uuid-123'):
            result = cli_runner.invoke(cli, ['doc', 'update', 'doc-uuid-123', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data == {"updated": False, "document_id": "doc-uuid-123"}
        client.update_document.assert_not_called()

    def test_delete_json(self, cli_runner):
        from cli.main import cli, client

        client.delete_document = MagicMock()

        with patch('cli.main.resolve_document_id', return_value='doc-uuid-123'), \
             patch('cli.main.confirm_action', return_value=True):
            result = cli_runner.invoke(cli, ['doc', 'delete', 'doc-uuid-123', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data == {"deleted": True, "id": "doc-uuid-123"}

    def test_link_json(self, cli_runner):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value={
            "id": "issue-uuid-123", "identifier": "CHT-100",
        })
        client.link_document_to_issue = MagicMock(return_value=None)

        with patch('cli.main.resolve_document_id', return_value='doc-uuid-123'):
            result = cli_runner.invoke(cli, ['doc', 'link', 'doc-uuid-123', 'CHT-100', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data == {
            "linked": True, "document_id": "doc-uuid-123", "issue_id": "issue-uuid-123",
        }

    def test_unlink_json(self, cli_runner):
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value={
            "id": "issue-uuid-123", "identifier": "CHT-100",
        })
        client.unlink_document_from_issue = MagicMock()

        with patch('cli.main.resolve_document_id', return_value='doc-uuid-123'):
            result = cli_runner.invoke(cli, ['doc', 'unlink', 'doc-uuid-123', 'CHT-100', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data == {
            "unlinked": True, "document_id": "doc-uuid-123", "issue_id": "issue-uuid-123",
        }
