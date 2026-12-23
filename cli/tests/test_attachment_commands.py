"""Attachments from the CLI (CHT-1996): `issue attach`, `issue comment
--attach`, `issue attachments`, `attachment-download`,
`attachment-delete`, and what `issue view` shows."""
import json
from unittest.mock import MagicMock

import pytest

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
ISSUE = {"id": "issue-1", "identifier": "CHT-7", "title": "T", "status": "todo", "priority": "low",
         "project_id": "test-project-123"}


def _row(n, name="shot.png", kind="image/png"):
    return {"id": f"att-{n}", "issue_id": "issue-1", "filename": name, "content_type": kind, "size": 40,
            "url": f"/api/attachments/att-{n}/content"}


@pytest.fixture(autouse=True)
def mock_dependencies(patched_client, patched_auth, patched_project):
    yield


def _error(message, status_code=400, detail=None):
    from cli.main import APIError
    error = APIError(message)
    error.status_code = status_code
    error.detail = detail
    return error


@pytest.fixture
def files(tmp_path):
    shot = tmp_path / "shot.png"
    shot.write_bytes(PNG)
    log = tmp_path / "run.log"
    log.write_text("green\n")
    return shot, log


@pytest.fixture
def client():
    from cli.main import client
    client.get_issue_by_identifier = MagicMock(return_value=dict(ISSUE))
    uploads = iter([_row(1), _row(2, "run.log", "text/plain")])
    client.upload_attachment = MagicMock(side_effect=lambda *a, **k: next(uploads))
    client.create_comment = MagicMock(side_effect=lambda issue_id, body: {"id": "c1", "content": body})
    client.delete_attachment = MagicMock(return_value=None)
    return client


class TestAttach:
    def test_attaches_and_prints_the_markdown(self, cli_runner, client, files):
        from cli.main import cli

        result = cli_runner.invoke(cli, ["issue", "attach", "CHT-7", str(files[0]), "--json"])

        assert result.exit_code == 0, result.output
        (body,) = json.loads(result.stdout)
        assert body["id"] == "att-1"
        assert body["markdown"] == "![shot.png](/api/attachments/att-1/content)"
        client.upload_attachment.assert_called_once_with("issue-1", PNG, filename="shot.png")

    def test_several_files_and_a_later_failure_names_what_stayed(self, cli_runner, client, files):
        from cli.main import cli

        client.upload_attachment = MagicMock(side_effect=[_row(1), _error("A file may be at most 10 MiB.", 413)])

        result = cli_runner.invoke(cli, ["issue", "attach", "CHT-7", str(files[0]), str(files[1])])

        assert result.exit_code != 0
        assert "Could not attach run.log" in result.output
        assert "attached before it: shot.png (att-1)" in result.output
        client.delete_attachment.assert_not_called()

    def test_a_missing_file_sends_nothing(self, cli_runner, client, tmp_path):
        from cli.main import cli

        result = cli_runner.invoke(cli, ["issue", "attach", "CHT-7", str(tmp_path / "nope.png")])

        assert result.exit_code != 0 and "No such file" in result.output
        client.get_issue_by_identifier.assert_not_called()
        client.upload_attachment.assert_not_called()

    def test_files_are_read_one_at_a_time(self, cli_runner, client, files, monkeypatch):
        """Each file is read just before it is sent, so only one is held."""
        from cli.commands import issue_comments
        from cli.main import cli

        events = []
        real_read = issue_comments.read_local_file
        monkeypatch.setattr(issue_comments, "read_local_file",
                            lambda path: events.append(("read", path)) or real_read(path))
        client.upload_attachment = MagicMock(side_effect=lambda issue_id, data, filename: events.append(
            ("upload", filename)) or _row(len(events)))

        result = cli_runner.invoke(cli, ["issue", "attach", "CHT-7", str(files[0]), str(files[1])])

        assert result.exit_code == 0, result.output
        assert events == [("read", str(files[0])), ("upload", "shot.png"),
                          ("read", str(files[1])), ("upload", "run.log")]

    def test_a_bad_later_file_sends_nothing(self, cli_runner, client, files, tmp_path):
        from cli.main import cli

        result = cli_runner.invoke(cli, ["issue", "attach", "CHT-7", str(files[0]), str(tmp_path / "nope.png")])

        assert result.exit_code != 0 and "No such file" in result.output
        client.upload_attachment.assert_not_called()

    def test_a_directory_is_not_a_file(self, cli_runner, client, tmp_path):
        from cli.main import cli

        result = cli_runner.invoke(cli, ["issue", "attach", "CHT-7", str(tmp_path)])

        assert result.exit_code != 0 and "Not a regular file" in result.output


class TestCommentAttach:
    def test_uploads_then_posts_the_comment_linking_each(self, cli_runner, client, files):
        from cli.main import cli

        result = cli_runner.invoke(cli, ["issue", "comment", "CHT-7", "Fixed", "--note", "abc123",
                                         "--attach", str(files[0]), "--attach", str(files[1]), "--json"])

        assert result.exit_code == 0, result.output
        body = json.loads(result.stdout)
        assert body["content"] == (
            "Fixed\nabc123\n\n![shot.png](/api/attachments/att-1/content)\n[run.log](/api/attachments/att-2/content)"
        )
        assert [a["id"] for a in body["attachments"]] == ["att-1", "att-2"]

    def test_a_refused_file_removes_the_uploaded_ones_and_posts_nothing(self, cli_runner, client, files):
        from cli.main import cli

        client.upload_attachment = MagicMock(side_effect=[
            _row(1), _error("A file must be a PNG...", 415, {"error_code": "attachment_type_not_allowed"}),
        ])

        result = cli_runner.invoke(cli, ["issue", "comment", "CHT-7", "x",
                                         "--attach", str(files[0]), "--attach", str(files[1])])

        assert result.exit_code != 0
        assert "Could not attach run.log, so the comment was not posted" in result.output
        assert "removed again" in result.output
        client.delete_attachment.assert_called_once_with("att-1")
        client.create_comment.assert_not_called()

    def test_one_that_cannot_be_removed_is_named(self, cli_runner, client, files):
        from cli.main import cli

        client.upload_attachment = MagicMock(side_effect=[_row(1), _error("quota", 409)])
        client.delete_attachment = MagicMock(side_effect=_error("boom", 500))

        result = cli_runner.invoke(cli, ["issue", "comment", "CHT-7", "x",
                                         "--attach", str(files[0]), "--attach", str(files[1])])

        assert result.exit_code != 0
        assert "could not be removed and are still on the issue: shot.png (att-1)" in result.output

    def test_an_upload_with_no_answer_may_be_stored(self, cli_runner, client, files):
        from cli.main import cli

        client.upload_attachment = MagicMock(side_effect=_error(
            "No answer", None, {"error_code": "write_outcome_unknown"}))

        result = cli_runner.invoke(cli, ["issue", "comment", "CHT-7", "x", "--attach", str(files[0])])

        assert result.exit_code != 0
        assert "shot.png itself may have been stored" in result.output

    def test_a_refused_comment_removes_its_files(self, cli_runner, client, files):
        from cli.main import cli

        client.create_comment = MagicMock(side_effect=_error("Sprint is in arrears", 409))

        result = cli_runner.invoke(cli, ["issue", "comment", "CHT-7", "x", "--attach", str(files[0])])

        assert result.exit_code != 0
        assert "The comment was not posted" in result.output
        client.delete_attachment.assert_called_once_with("att-1")

    def test_a_comment_with_no_answer_keeps_its_files(self, cli_runner, client, files):
        from cli.main import cli

        client.create_comment = MagicMock(side_effect=_error(
            "No answer", None, {"error_code": "write_outcome_unknown"}))

        result = cli_runner.invoke(cli, ["issue", "comment", "CHT-7", "x", "--attach", str(files[0])])

        assert result.exit_code != 0
        assert "may or may not have been posted" in result.output
        assert "shot.png (att-1)" in result.output
        client.delete_attachment.assert_not_called()

    def test_an_interrupt_between_uploads_removes_them_and_posts_nothing(self, cli_runner, client, files):
        from cli.main import cli

        client.upload_attachment = MagicMock(side_effect=[_row(1), KeyboardInterrupt()])

        result = cli_runner.invoke(cli, ["issue", "comment", "CHT-7", "x",
                                         "--attach", str(files[0]), "--attach", str(files[1])])

        assert result.exit_code != 0
        assert "Interrupted while attaching run.log; the comment was not posted" in result.output
        client.delete_attachment.assert_called_once_with("att-1")
        client.create_comment.assert_not_called()

    def test_an_interrupted_comment_keeps_its_files(self, cli_runner, client, files):
        from cli.main import cli

        client.create_comment = MagicMock(side_effect=KeyboardInterrupt())

        result = cli_runner.invoke(cli, ["issue", "comment", "CHT-7", "x", "--attach", str(files[0])])

        assert result.exit_code != 0
        assert "may or may not have been posted" in result.output and "shot.png (att-1)" in result.output
        client.delete_attachment.assert_not_called()

    def test_without_attach_nothing_changes(self, cli_runner, client):
        from cli.main import cli

        result = cli_runner.invoke(cli, ["issue", "comment", "CHT-7", "plain"])

        assert result.exit_code == 0, result.output
        client.create_comment.assert_called_once_with("issue-1", "plain")
        client.upload_attachment.assert_not_called()


class TestListDownloadDelete:
    def test_attachments_lists_them(self, cli_runner, client):
        from cli.main import cli

        client.list_attachments = MagicMock(return_value=[_row(1)])

        result = cli_runner.invoke(cli, ["issue", "attachments", "CHT-7"])

        assert result.exit_code == 0, result.output
        assert "shot.png" in result.output and "att-1" in result.output

    def test_attachments_says_when_there_are_none(self, cli_runner, client):
        from cli.main import cli

        client.list_attachments = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ["issue", "attachments", "CHT-7"])

        assert "No attachments" in result.output

    @pytest.mark.parametrize("served,saved", [
        ("shot.png", "shot.png"), ("../../etc/passwd", "passwd"), ("..", "att-1"), (".bashrc", "att-1"),
        (None, "att-1"),
    ])
    def test_download_into_a_directory_uses_a_bare_name(self, cli_runner, client, tmp_path, served, saved):
        from cli.main import cli

        client.download_attachment = MagicMock(return_value={"content": PNG, "filename": served})

        result = cli_runner.invoke(cli, ["issue", "attachment-download", "att-1", "-o", str(tmp_path)])

        assert result.exit_code == 0, result.output
        assert (tmp_path / saved).read_bytes() == PNG
        assert sorted(p.name for p in tmp_path.iterdir()) == [saved]

    def test_download_does_not_overwrite_without_force(self, cli_runner, client, tmp_path):
        from cli.main import cli

        target = tmp_path / "out.png"
        target.write_bytes(b"old")
        client.download_attachment = MagicMock(return_value={"content": PNG, "filename": "shot.png"})

        refused = cli_runner.invoke(cli, ["issue", "attachment-download", "att-1", "-o", str(target)])
        forced = cli_runner.invoke(cli, ["issue", "attachment-download", "att-1", "-o", str(target), "--force"])

        assert refused.exit_code != 0 and "already exists" in refused.output
        assert forced.exit_code == 0 and target.read_bytes() == PNG

    def test_download_to_a_missing_directory_says_so(self, cli_runner, client, tmp_path):
        from cli.main import cli

        client.download_attachment = MagicMock(return_value={"content": PNG, "filename": "shot.png"})

        result = cli_runner.invoke(cli, ["issue", "attachment-download", "att-1", "-o", str(tmp_path / "no" / "x.png")])

        assert result.exit_code == 1 and "Could not save to" in result.output

    def test_download_will_not_write_through_a_dangling_link(self, cli_runner, client, tmp_path):
        from cli.main import cli

        elsewhere = tmp_path / "elsewhere.txt"
        target = tmp_path / "out.png"
        target.symlink_to(elsewhere)
        client.download_attachment = MagicMock(return_value={"content": PNG, "filename": "shot.png"})

        refused = cli_runner.invoke(cli, ["issue", "attachment-download", "att-1", "-o", str(target)])
        assert refused.exit_code != 0 and "already exists" in refused.output
        assert not elsewhere.exists()

        forced = cli_runner.invoke(cli, ["issue", "attachment-download", "att-1", "-o", str(target), "--force"])
        assert forced.exit_code == 0, forced.output
        assert not target.is_symlink() and target.read_bytes() == PNG and not elsewhere.exists()
        assert sorted(p.name for p in tmp_path.iterdir()) == ["out.png"]

    def test_a_failed_download_write_leaves_nothing(self, cli_runner, client, tmp_path, monkeypatch):
        import os

        from cli.main import cli

        client.download_attachment = MagicMock(return_value={"content": PNG, "filename": "shot.png"})

        def no_space(*a, **k):
            raise OSError(28, "No space left on device")

        monkeypatch.setattr(os, "link", no_space)

        result = cli_runner.invoke(cli, ["issue", "attachment-download", "att-1", "-o", str(tmp_path)])

        assert result.exit_code == 1 and "No space left on device" in result.output
        assert list(tmp_path.iterdir()) == []

    def test_download_without_hard_links_still_saves_and_still_refuses(self, cli_runner, client, tmp_path,
                                                                        monkeypatch):
        import errno
        import os

        from cli.main import cli

        client.download_attachment = MagicMock(return_value={"content": PNG, "filename": "shot.png"})

        def unsupported(*a, **k):
            raise OSError(errno.EPERM, "Operation not permitted")

        monkeypatch.setattr(os, "link", unsupported)

        saved = cli_runner.invoke(cli, ["issue", "attachment-download", "att-1", "-o", str(tmp_path)])
        again = cli_runner.invoke(cli, ["issue", "attachment-download", "att-1", "-o", str(tmp_path)])

        assert saved.exit_code == 0, saved.output
        assert (tmp_path / "shot.png").read_bytes() == PNG
        assert again.exit_code != 0 and "already exists" in again.output
        assert sorted(p.name for p in tmp_path.iterdir()) == ["shot.png"]

    def test_download_json_says_where(self, cli_runner, client, tmp_path):
        from cli.main import cli

        client.download_attachment = MagicMock(return_value={"content": PNG, "filename": "shot.png",
                                                             "content_type": "image/png"})

        result = cli_runner.invoke(cli, ["issue", "attachment-download", "att-1", "-o", str(tmp_path), "--json"])

        assert result.exit_code == 0, result.output
        assert json.loads(result.stdout) == {"id": "att-1", "path": str(tmp_path / "shot.png"), "size": len(PNG),
                                             "content_type": "image/png"}

    def test_download_json_cannot_go_to_stdout(self, cli_runner, client):
        from cli.main import cli

        client.download_attachment = MagicMock()

        result = cli_runner.invoke(cli, ["issue", "attachment-download", "att-1", "-o", "-", "--json"])

        assert result.exit_code != 0
        client.download_attachment.assert_not_called()

    def test_download_to_stdout(self, cli_runner, client):
        from cli.main import cli

        client.download_attachment = MagicMock(return_value={"content": b"hello", "filename": "a.txt"})

        result = cli_runner.invoke(cli, ["issue", "attachment-download", "att-1", "-o", "-"])

        assert result.exit_code == 0 and result.stdout_bytes == b"hello"

    def test_delete(self, cli_runner, client):
        from cli.main import cli

        result = cli_runner.invoke(cli, ["--yes", "issue", "attachment-delete", "att-1", "--json"])

        assert result.exit_code == 0, result.output
        assert json.loads(result.stdout) == {"deleted": True, "id": "att-1"}
        client.delete_attachment.assert_called_once_with("att-1")


class TestIssueView:
    def _show(self, cli_runner, client, attachments, *extra):
        from cli.main import cli

        client.get_comments = MagicMock(return_value=[])
        client.get_sub_issues = MagicMock(return_value=[])
        client.get_relations = MagicMock(return_value=[])
        client.get_issue_documents = MagicMock(return_value=[])
        client.get_pending_issue_rituals = MagicMock(return_value={"pending_rituals": [], "completed_rituals": []})
        client.list_attachments = MagicMock(**attachments)
        return cli_runner.invoke(cli, ["issue", "view", "CHT-7", *extra])

    def test_lists_attachments(self, cli_runner, client):
        result = self._show(cli_runner, client, {"return_value": [_row(1)]})
        assert result.exit_code == 0, result.output
        assert "Attachments:" in result.output and "shot.png" in result.output

    def test_json_carries_them_and_none_when_the_call_failed(self, cli_runner, client):
        ok = self._show(cli_runner, client, {"return_value": [_row(1)]}, "--json")
        failed = self._show(cli_runner, client, {"side_effect": _error("Not Found", 404)}, "--json")
        assert json.loads(ok.stdout)["attachments"] == [_row(1)]
        assert json.loads(failed.stdout)["attachments"] is None


class TestCommentAssign:
    """CHT-1858: `issue comment --assign-to` assigns before it posts, so a
    refused assignment posts nothing and running it again posts once."""

    @pytest.fixture(autouse=True)
    def _resolver(self, monkeypatch):
        monkeypatch.setattr("cli.main.resolve_assignee_id", lambda value, *where: f"id-{value}")

    def test_assigns_then_posts(self, cli_runner, client):
        from cli.main import cli

        order = []
        client.update_issue = MagicMock(side_effect=lambda *a, **k: order.append("assign") or {})
        client.create_comment = MagicMock(side_effect=lambda *a, **k: order.append("post") or {"id": "c1"})

        result = cli_runner.invoke(cli, ["issue", "comment", "CHT-7", "yours", "--assign-to", "ada"])

        assert result.exit_code == 0, result.output
        assert order == ["assign", "post"]
        client.update_issue.assert_called_once_with(ISSUE["id"], assignee_id="id-ada")

    @pytest.mark.parametrize("holder, author, warned", [
        ("id-ada", "id-bot", True),   # theirs already: nobody is told
        ("id-bob", "id-bot", False),
        ("id-ada", "id-ada", False),  # your own ticket
    ])
    def test_warns_when_it_was_already_theirs(self, cli_runner, client, holder, author, warned):
        from cli.main import cli

        client.get_issue_by_identifier = MagicMock(return_value={**ISSUE, "assignee_id": holder})
        client.update_issue = MagicMock(return_value={})
        client.create_comment = MagicMock(return_value={"id": "c1", "author_id": author})

        result = cli_runner.invoke(cli, ["issue", "comment", "CHT-7", "A or B?", "--assign-to", "ada"])

        assert result.exit_code == 0, result.output
        assert ("did not notify them" in " ".join(result.output.split())) is warned

    def test_a_refused_assignment_posts_nothing_and_keeps_the_error_code(self, cli_runner, client):
        from cli.main import cli

        client.update_issue = MagicMock(side_effect=_error(
            "The assignee changed", 409, {"error_code": "assignee_changed", "message": "The assignee changed"}))

        result = cli_runner.invoke(cli, ["issue", "comment", "CHT-7", "yours", "--assign-to", "ada", "--json"])

        assert result.exit_code != 0
        out = " ".join(result.output.split())
        assert "The issue was not assigned" in out and "the comment was not posted" in out
        assert "assignee_changed" in out
        client.create_comment.assert_not_called()

    def test_with_files_uploads_then_assigns_then_posts(self, cli_runner, client, files):
        from cli.main import cli

        order = []
        uploads = iter([_row(1)])
        client.upload_attachment = MagicMock(side_effect=lambda *a, **k: order.append("upload") or next(uploads))
        client.update_issue = MagicMock(side_effect=lambda *a, **k: order.append("assign") or {})
        client.create_comment = MagicMock(side_effect=lambda *a, **k: order.append("post") or {"id": "c1"})

        result = cli_runner.invoke(cli, ["issue", "comment", "CHT-7", "x", "--assign-to", "ada", "--attach", str(files[0])])

        assert result.exit_code == 0, result.output
        assert order == ["upload", "assign", "post"]

    def test_a_refused_assignment_removes_the_files(self, cli_runner, client, files):
        from cli.main import cli

        client.update_issue = MagicMock(side_effect=_error("Assignee is not a member", 400))

        result = cli_runner.invoke(cli, ["issue", "comment", "CHT-7", "x", "--assign-to", "ada", "--attach", str(files[0])])

        assert result.exit_code != 0
        out = " ".join(result.output.split())
        assert "the comment was not posted" in out and "removed again" in out
        client.delete_attachment.assert_called_once_with("att-1")
        client.create_comment.assert_not_called()

    def test_an_unknown_outcome_on_the_assignment_says_so(self, cli_runner, client):
        from cli.main import cli

        client.update_issue = MagicMock(side_effect=_error("No answer", None, {"error_code": "write_outcome_unknown"}))

        result = cli_runner.invoke(cli, ["issue", "comment", "CHT-7", "x", "--assign-to", "ada"])

        assert result.exit_code != 0
        out = " ".join(result.output.split())
        assert "The assignment may or may not have been made" in out
        assert "was not assigned" not in out
        client.create_comment.assert_not_called()

    def test_a_failed_post_after_assigning_says_the_issue_was_assigned(self, cli_runner, client):
        from cli.main import cli

        client.update_issue = MagicMock(return_value={})
        client.create_comment = MagicMock(side_effect=_error("Content is empty", 422))

        result = cli_runner.invoke(cli, ["issue", "comment", "CHT-7", "x", "--assign-to", "ada"])

        assert result.exit_code != 0
        out = " ".join(result.output.split())
        assert "The comment was not posted" in out
        assert "the issue was assigned as asked" in out

    def test_an_unknown_assignee_says_nothing_was_posted(self, cli_runner, client, monkeypatch):
        import click

        from cli.main import cli

        def refuse(value, *where):
            raise click.ClickException("Assignee not found")

        monkeypatch.setattr("cli.main.resolve_assignee_id", refuse)
        result = cli_runner.invoke(cli, ["issue", "comment", "CHT-7", "yours", "--assign-to", "nobody"])

        assert result.exit_code != 0
        assert "Assignee not found (nothing was assigned or posted)" in result.output
        client.create_comment.assert_not_called()


class TestCommentAssignNoAnswer:
    """PR #637 re-reviews: a timeout (a stand-in with WriteOutcomeUnknown's
    constructor, since cli.client is mocked here) on the assignment and on
    the post; an interrupted assignment removes the files already
    uploaded; a network error on the post with files is reported cleanly."""

    @pytest.fixture(autouse=True)
    def _resolver(self, monkeypatch):
        monkeypatch.setattr("cli.main.resolve_assignee_id", lambda value, *where: f"id-{value}")

    def _timeout(self, path):
        # cli.client is mocked in this suite, so this stands in for
        # WriteOutcomeUnknown with its exact constructor: (method, path,
        # cause), not (message, status_code, detail). _noted must not call it.
        from cli.main import APIError

        class NoAnswer(APIError):
            def __init__(self, method, path, cause):
                message = f"No answer from the server for {method} {path.split('?', 1)[0]} ({cause})."
                super().__init__(message)
                self.status_code = None
                self.detail = {"error_code": "write_outcome_unknown", "message": message}

        return NoAnswer("PATCH", path, "ReadTimeout")

    @pytest.mark.parametrize("json_flag", [False, True])
    def test_a_timeout_on_the_assignment(self, cli_runner, client, json_flag):
        from cli.main import cli

        client.update_issue = MagicMock(side_effect=self._timeout("/issues/issue-1"))
        result = cli_runner.invoke(cli, ["issue", "comment", "CHT-7", "x", "--assign-to", "ada"]
                                   + (["--json"] if json_flag else []))

        assert result.exit_code != 0 and "Traceback" not in result.output
        out = " ".join(result.output.split())
        assert "The assignment may or may not have been made" in out
        if json_flag:
            assert "write_outcome_unknown" in out
        client.create_comment.assert_not_called()

    def test_a_timeout_on_the_post_after_assigning(self, cli_runner, client):
        from cli.main import cli

        client.update_issue = MagicMock(return_value={})
        client.create_comment = MagicMock(side_effect=self._timeout("/issues/issue-1/comments"))
        result = cli_runner.invoke(cli, ["issue", "comment", "CHT-7", "x", "--assign-to", "ada", "--json"])

        out = " ".join(result.output.split())
        assert result.exit_code != 0
        assert "The comment may or may not have been posted" in out and "was not posted" not in out
        assert "write_outcome_unknown" in out

    def test_an_interrupted_assignment_removes_the_files(self, cli_runner, client, files):
        import httpx

        from cli.main import cli

        client.update_issue = MagicMock(side_effect=httpx.ConnectError("refused"))
        result = cli_runner.invoke(cli, ["issue", "comment", "CHT-7", "x", "--assign-to", "ada", "--attach", str(files[0])])

        assert result.exit_code != 0
        client.delete_attachment.assert_called_once_with("att-1")
        client.create_comment.assert_not_called()

    def test_a_refused_post_with_files_keeps_the_error_code(self, cli_runner, client, files):
        from cli.main import cli

        client.update_issue = MagicMock(return_value={})
        client.create_comment = MagicMock(side_effect=_error("Arrears", 409, {"error_code": "sprint_in_arrears", "message": "Arrears"}))
        result = cli_runner.invoke(cli, ["issue", "comment", "CHT-7", "x", "--assign-to", "ada",
                                         "--attach", str(files[0]), "--json"])

        out = " ".join(result.output.split())
        assert result.exit_code != 0 and "sprint_in_arrears" in out
        assert "the issue was assigned as asked" in out

    def test_a_network_error_on_the_post_with_files(self, cli_runner, client, files):
        import httpx

        from cli.main import cli

        client.create_comment = MagicMock(side_effect=httpx.ConnectError("refused"))
        result = cli_runner.invoke(cli, ["issue", "comment", "CHT-7", "x", "--attach", str(files[0])])

        out = " ".join(result.output.split())
        assert result.exit_code != 0 and "Traceback" not in out
        assert "The comment was not posted" in out and "removed again" in out
        client.delete_attachment.assert_called_once_with("att-1")


FULL = "This project's attachment space is 93% full."


class TestNearlyFull:
    """CHT-2409: an upload's answer warns once the space is 90% full."""

    def test_attach_says_it_once(self, cli_runner, client, files):
        from cli.main import cli

        uploads = iter([{**_row(1), "warnings": ["91%"]}, {**_row(2, "run.log", "text/plain"), "warnings": [FULL]}])
        client.upload_attachment = MagicMock(side_effect=lambda *a, **k: next(uploads))
        result = cli_runner.invoke(cli, ["issue", "attach", "CHT-7", *map(str, files)])
        assert result.exit_code == 0, result.output
        assert "Warning: " + FULL in " ".join(result.output.split()) and "91%" not in result.output

    def test_a_comment_carries_it(self, cli_runner, client, files):
        from cli.main import cli

        client.upload_attachment = MagicMock(return_value={**_row(1), "warnings": [FULL]})
        result = cli_runner.invoke(cli, ["issue", "comment", "CHT-7", "done", "--attach", str(files[0]), "--json"])
        assert result.exit_code == 0, result.output
        body = json.loads(result.stdout)
        assert body["warnings"] == [FULL] and "warnings" not in body["attachments"][0]


USAGE = {"used_bytes": 950 << 20, "limit_bytes": 1 << 30, "nearly_full": True, "count": 41,
         "closed_count": 30, "closed_bytes": 700 << 20}
FILE = {**_row(1), "size": 5 << 20, "issue_identifier": "ENG-4", "issue_title": "Fix [login]", "issue_status": "done",
        "issue_closed": True, "created_at": "2026-03-01T09:30:00Z", "uploader_name": "Alice"}
PLAN = {"dry_run": True, "count": 3, "bytes": 5 << 20, "issue_count": 2, "kept_count": 1,
        "used_bytes": 950 << 20, "limit_bytes": 1 << 30}


@pytest.fixture
def space(monkeypatch):
    from cli.main import client

    for name, value in {
        "get_project": {"id": "test-project-123", "key": "ENG", "name": "Engine", "issue_count": 4},
        "get_project_attachments": {**USAGE, "attachments": [FILE]},
    }.items():
        monkeypatch.setattr(client, name, MagicMock(return_value=value), raising=False)
    monkeypatch.setattr(client, "clear_project_attachments", MagicMock(
        side_effect=lambda project_id, before, dry_run: {**PLAN, "dry_run": dry_run}), raising=False)
    return client


class TestProjectSpace:
    def run(self, runner, *args, **kw):
        from cli.main import cli

        result = runner.invoke(cli, ["project", *args], **kw)
        return result, " ".join(result.output.split())

    def test_lists_what_takes_the_space(self, cli_runner, space):
        result, said = self.run(cli_runner, "attachments", "--sort", "oldest", "--closed", "--limit", "5")
        assert result.exit_code == 0, result.output
        space.get_project_attachments.assert_called_once_with("test-project-123", sort="oldest", closed=True, limit=5)
        assert "950.0 MiB of 1.0 GiB (92%) in 41 file(s)" in said
        assert "Nearly full" in said and "On closed tickets: 700.0 MiB in 30 file(s)" in said
        assert "ENG-4" in said and "5.0 MiB" in said

    def test_json_is_what_the_server_said(self, cli_runner, space):
        result, _ = self.run(cli_runner, "attachments", "--json")
        assert json.loads(result.stdout) == {**USAGE, "attachments": [FILE]}

    def test_show_has_the_usage(self, cli_runner, space):
        result, said = self.run(cli_runner, "show")
        assert "Attachments: 950.0 MiB of 1.0 GiB (92%), nearly full" in said, result.output
        result, _ = self.run(cli_runner, "show", "--json")
        assert json.loads(result.stdout)["attachment_space"] == USAGE

    @pytest.mark.parametrize("status", [404, 200])  # 200: it answered with the web app
    def test_show_works_with_an_older_server(self, cli_runner, space, status):
        space.get_project_attachments.side_effect = _error("no such route", status)
        result, said = self.run(cli_runner, "show")
        assert result.exit_code == 0 and "Attachments" not in said

    @pytest.mark.parametrize(("status", "detail"), [(404, "Not Found"), (200, {"error_code": "not_the_api"})])
    def test_an_older_server_is_named_as_the_trouble(self, cli_runner, space, status, detail):
        from cli.main import APIError

        for args, method in (
            (("attachments",), "get_project_attachments"),
            (("clear-attachments", "--closed-for", "90d"), "clear_project_attachments"),
        ):
            getattr(space, method).side_effect = APIError("no", status_code=status, detail=detail)
            result, said = self.run(cli_runner, *args)
            assert result.exit_code != 0 and "too old" in said

    def test_clear_says_what_goes_and_asks(self, cli_runner, space):
        result, said = self.run(cli_runner, "clear-attachments", "--closed-for", "90d", input="n\n")
        assert "3 file(s) on 2 closed ticket(s) in Engine, 5.0 MiB. 1 more stay" in said
        assert result.exit_code != 0
        assert [c.kwargs["dry_run"] for c in space.clear_project_attachments.call_args_list] == [True]

    def test_clear_deletes_what_it_showed(self, cli_runner, space):
        result, said = self.run(cli_runner, "clear-attachments", "--closed-for", "90d", input="y\n")
        assert result.exit_code == 0 and "Deleted 3 file(s)" in said
        first, second = space.clear_project_attachments.call_args_list
        assert first.args == second.args and second.kwargs == {"dry_run": False}

    def test_a_dry_run_never_deletes(self, cli_runner, space):
        result, _ = self.run(cli_runner, "clear-attachments", "--closed-for", "90d", "--dry-run", "--yes", "--json")
        assert json.loads(result.stdout) == PLAN
        assert space.clear_project_attachments.call_count == 1

    @pytest.mark.parametrize("args", [
        ("--closed-for", "90d", "--json"), ("--closed-for", ""), ("--closed-for", "soon"),
        ("--closed-for", "9999999999d"), (),
    ])
    def test_unclear_asks_touch_nothing(self, cli_runner, space, args):
        result, _ = self.run(cli_runner, "clear-attachments", *args)
        assert result.exit_code != 0
        space.clear_project_attachments.assert_not_called()
