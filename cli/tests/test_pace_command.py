"""`chaotic pace`, and the project `issue ready` and `issue start` ask about (CHT-2372)."""
import json
from unittest.mock import MagicMock

import pytest

SAID = {"note": "ENG goes by this instead.", "paces": [
    {"project_id": None, "project_key": None, "words": "full steam ahead", "until": "2027-03-14T23:00:00Z",
     "said_at": "2027-03-10T12:00:00Z", "passed_on": False, "passed_on_by_name": None, "covered": False},
    {"project_id": "p1", "project_key": "ENG", "words": "30% a day [bold]", "until": "2027-03-14T23:00:00Z",
     "said_at": "2027-03-10T11:00:00Z", "passed_on": True, "passed_on_by_name": "Quill", "covered": True},
]}


@pytest.fixture
def client(patched_client, patched_auth, patched_project):
    from cli.main import client

    client.get_projects = MagicMock(return_value=[{"id": "p1", "key": "ENG", "name": "Engine"}])
    client.get_pace = MagicMock(return_value=SAID)
    client.set_pace = MagicMock(return_value=SAID)
    client.clear_pace = MagicMock(return_value={"paces": [], "note": None})
    return client


def _run(cli_runner, *args, code=0):
    from cli.main import cli

    result = cli_runner.invoke(cli, list(args))
    assert result.exit_code == code, result.output
    return " ".join(result.output.split())


def test_show(cli_runner, client):
    out = _run(cli_runner, "pace")
    assert 'Everything: "full steam ahead" until' in out
    assert 'ENG: "30% a day [bold]" until' in out and "passed on by Quill" in out
    assert "the pace for everything was said later" in out and "ENG goes by this instead." in out


def test_nothing_set(cli_runner, client):
    client.get_pace.return_value = {"paces": [], "note": None}
    assert "No pace is set" in _run(cli_runner, "pace")


def test_json(cli_runner, client):
    assert json.loads(_run(cli_runner, "pace", "--json")) == SAID


def test_set(cli_runner, client):
    _run(cli_runner, "pace", "30% a day", "--project", "eng", "--until", "3d")
    client.set_pace.assert_called_once_with("30% a day", "p1", "3d")
    _run(cli_runner, "pace", "go", "--all-projects")
    client.set_pace.assert_called_with("go", None, None)


def test_clear(cli_runner, client):
    _run(cli_runner, "pace", "--clear", "--project", "ENG")
    client.clear_pace.assert_called_once_with("p1")


@pytest.mark.parametrize("args", [
    ("go",), ("go", "--project", "ENG", "--all-projects"), ("--clear",), ("--project", "ENG"),
    ("go", "--clear", "--all-projects"), ("--clear", "--all-projects", "--until", "3d"),
])
def test_what_it_refuses(cli_runner, client, args):
    _run(cli_runner, "pace", *args, code=2)
    client.set_pace.assert_not_called()
    client.clear_pace.assert_not_called()


def test_ready_and_start_ask_about_the_project(cli_runner, client):
    client.get_quota = MagicMock(return_value={"line": "Ada's wish", "stale": False})
    client.get_ready_issues = MagicMock(return_value=[])
    client.get_issue_by_identifier = MagicMock(return_value={"id": "i1", "identifier": "ENG-1", "project_id": "p1"})
    client.get_me = MagicMock(return_value={"id": "u1"})
    assert _run(cli_runner, "issue", "start", "ENG-1").endswith("Ada's wish")
    client.get_quota.assert_called_with("p1")
    _run(cli_runner, "issue", "ready", "--all-projects")
    client.get_quota.assert_called_with(None)
