"""`chaotic moved` (CHT-2115)."""
import json
from unittest.mock import MagicMock, patch

import pytest


@pytest.fixture(autouse=True)
def mock_dependencies(patched_client, patched_auth, patched_project):
    with patch("cli.main.resolve_project", return_value={"id": "proj-1", "key": "APP"}):
        yield


@pytest.fixture
def client():
    from cli.main import client
    def mark(kind):
        return lambda rid, url, km: {"team_id": "t", "project_id": rid if kind == "project" else None,
                                     "target_url": url.rstrip("/"), "key_map": km, "moved": True}
    client.mark_project_moved = MagicMock(side_effect=mark("project"))
    client.mark_team_moved = MagicMock(side_effect=mark("team"))
    client.unmark_project_moved = MagicMock(return_value={"moved": False})
    client.unmark_team_moved = MagicMock(return_value={"moved": False})
    client.get_project_moved = MagicMock(return_value=None)
    client.get_team_moved = MagicMock(return_value={"team_id": "team-1", "project_id": None,
                                                    "target_url": "https://new.example",
                                                    "key_map": {"APP": "APP2", "OPS": "OPS"}, "moved": True})
    client.get_teams = MagicMock(return_value=[{"id": "team-1", "key": "ENG", "name": "Engineering"}])
    return client


def test_mark_a_project_with_renamed_keys(cli_runner, client):
    from cli.main import cli
    r = cli_runner.invoke(cli, ["moved", "--project", "APP", "--to", "https://new.example/", "--key", "app=app2"])
    assert r.exit_code == 0, r.output
    client.mark_project_moved.assert_called_once_with("proj-1", "https://new.example/", {"APP": "APP2"})
    assert "now points to https://new.example" in r.output


def test_mark_and_undo_a_team(cli_runner, client):
    from cli.main import cli
    r = cli_runner.invoke(cli, ["moved", "--team", "ENG", "--to", "https://new.example", "--json"])
    assert r.exit_code == 0 and json.loads(r.stdout)["moved"] is True
    r = cli_runner.invoke(cli, ["moved", "--team", "ENG", "--undo"])
    assert r.exit_code == 0 and "no longer marked" in r.output
    client.unmark_team_moved.assert_called_once_with("team-1")


@pytest.mark.parametrize("args", [[], ["--project", "APP", "--key", "A=B"], ["--project", "APP", "--to", "https://x", "--undo"],
                                  ["--project", "APP", "--team", "ENG", "--undo"],
                                  ["--project", "APP", "--to", "https://x", "--key", "nonsense"]])
def test_usage_errors(cli_runner, client, args):
    from cli.main import cli
    r = cli_runner.invoke(cli, ["moved", *args])
    assert r.exit_code == 2
    client.mark_project_moved.assert_not_called()


def test_show_the_mark(cli_runner, client):
    from cli.main import cli
    r = cli_runner.invoke(cli, ["moved", "--project", "APP"])
    assert r.exit_code == 0 and "not marked as moved" in r.output
    client.get_project_moved.assert_called_once_with("proj-1")
    r = cli_runner.invoke(cli, ["moved", "--team", "ENG"])
    assert r.exit_code == 0 and "moved to https://new.example" in r.output
    assert "APP is now APP2" in r.output and "OPS is now" not in r.output
    r = cli_runner.invoke(cli, ["moved", "--project", "APP", "--json"])
    assert json.loads(r.stdout) == {"moved": False}
    client.mark_project_moved.assert_not_called()
