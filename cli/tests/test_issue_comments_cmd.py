"""`chaotic issue comments X [--after ID] [--since T]` (CHT-2249): an
issue's comments, oldest first, paged to the end; and a server that
ignores `after` is an error, not a wrong answer."""
import json
from unittest.mock import MagicMock

import pytest

from cli.commands import issue_cmd


@pytest.fixture(autouse=True)
def mock_dependencies(patched_client, patched_auth, patched_project):
    yield


def _c(i):
    return {"id": f"c{i:03d}", "content": f"m{i}", "author_name": "Ada", "created_at": "2026-12-12T10:00:00Z"}


def _server(comments, *, honours_after=True):
    calls = []

    def get_comments(issue_id, limit=None, skip=None, *, after=None, since=None):
        calls.append({"after": after, "limit": limit, "since": since})
        start = 0
        if after is not None and honours_after:
            start = [c["id"] for c in comments].index(after) + 1
        return comments[start:start + limit]
    return MagicMock(side_effect=get_comments), calls


def _invoke(cli_runner, monkeypatch, comments, args, **kw):
    from cli.main import cli, client

    client.get_issue_by_identifier = MagicMock(return_value={"id": "iss-1"})
    client.get_comments, calls = _server(comments, **kw)
    monkeypatch.setattr(issue_cmd, "_COMMENT_PAGE", 2)
    return cli_runner.invoke(cli, ["issue", "comments", "CHT-1", *args]), calls


def test_pages_through_every_comment(cli_runner, monkeypatch):
    comments = [_c(i) for i in range(5)]
    result, calls = _invoke(cli_runner, monkeypatch, comments, ["--json"])
    assert result.exit_code == 0, result.output
    assert [c["id"] for c in json.loads(result.output)] == [c["id"] for c in comments]
    assert [c["after"] for c in calls] == [None, "c001", "c003"]


def test_after_reads_only_what_is_new(cli_runner, monkeypatch):
    comments = [_c(i) for i in range(5)]
    result, calls = _invoke(cli_runner, monkeypatch, comments, ["--after", "c001", "--since", "2026-12-12T00:00:00Z", "--json"])
    assert result.exit_code == 0, result.output
    assert [c["id"] for c in json.loads(result.output)] == ["c002", "c003", "c004"]
    assert calls[0] == {"after": "c001", "limit": 2, "since": "2026-12-12T00:00:00Z"}


def test_limit_stops_early(cli_runner, monkeypatch):
    comments = [_c(i) for i in range(5)]
    result, calls = _invoke(cli_runner, monkeypatch, comments, ["-n", "3", "--json"])
    assert [c["id"] for c in json.loads(result.output)] == ["c000", "c001", "c002"]
    assert [c["limit"] for c in calls] == [2, 1]


def test_a_server_that_ignores_after_is_an_error(cli_runner, monkeypatch):
    comments = [_c(i) for i in range(5)]
    result, _ = _invoke(cli_runner, monkeypatch, comments, ["--after", "c001"], honours_after=False)
    assert result.exit_code != 0
    assert "--after" in result.output


def test_human_output_shows_ids_to_resume_from(cli_runner, monkeypatch):
    result, _ = _invoke(cli_runner, monkeypatch, [_c(0)], [])
    assert result.exit_code == 0, result.output
    assert "c000" in result.output and "m0" in result.output
    result, _ = _invoke(cli_runner, monkeypatch, [_c(0)], ["--after", "c000"])
    assert "Nothing new" in result.output
