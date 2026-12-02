"""`chaotic import` (CHT-2114)."""
import json
from unittest.mock import MagicMock

import pytest

import chaotic_bundle as cb

PLAN = {
    "team": {"action": "create", "key": "ENG", "name": "Eng"}, "scope": "team", "source": {},
    "projects": [{"source_key": "APP", "key": "APP2", "name": "App", "renamed": True}],
    "people": [{"name": "Alice", "source_email": "a@x", "is_agent": False, "action": "matched", "active": True},
               {"name": "Bob", "source_email": "b@x", "is_agent": False, "action": "new_placeholder",
                "active": False}],
    "labels": [{"name": "bug", "action": "create"}], "templates": [],
    "counts": {"issue": 1}, "warnings": ["2 old identifier(s) will not redirect"], "notes": [],
    "plan_hash": "h" * 64,
}
RESULT = {"team": {"id": "t1", "key": "ENG", "name": "Eng", "created": True},
          "projects": [{"source_key": "APP", "key": "APP2", "id": "p1"}],
          "people": {"matched": 1, "placeholders": 1, "agents": 0}, "counts": {"issue": 1}, "warnings": []}


@pytest.fixture(autouse=True)
def mock_dependencies(patched_client, patched_auth, patched_project):
    yield


def _bundle(tmp_path, broken=False):
    d = tmp_path / "src"
    with cb.BundleWriter(d, scope="project", generator={"name": "test"}) as w:
        w.add(cb.Team(id="t", key="ENG", name="Eng"))
        w.add(cb.Project(id="p", key="APP", name="App", issue_count=1))
        w.add(cb.Issue(id="i", project="p", number=1, identifier="APP-1", title="One",
                       sprint="nope" if broken else None))
    return d


@pytest.fixture
def client():
    from cli.main import client
    calls = []

    def import_bundle(path, *, team_id=None, dry_run=True, plan_hash=None):
        calls.append({"path": path, "team_id": team_id, "dry_run": dry_run, "plan_hash": plan_hash})
        with cb.Bundle.open(path) as b:  # what is uploaded is a readable archive
            assert b.count("issue") == 1
        return dict(PLAN) if dry_run else dict(RESULT)

    client.import_bundle = MagicMock(side_effect=import_bundle)
    client.get_teams = MagicMock(return_value=[{"id": "team-1", "key": "ENG", "name": "Engineering"}])
    client.calls = calls
    return client


def test_dry_run_shows_the_plan_and_imports_nothing(cli_runner, client, tmp_path):
    from cli.main import cli
    result = cli_runner.invoke(cli, ["import", str(_bundle(tmp_path)), "--dry-run"])
    assert result.exit_code == 0, result.output
    assert "renamed from APP" in result.output and "new placeholders" in result.output
    assert "will not redirect" in result.output
    assert [c["dry_run"] for c in client.calls] == [True]


def test_confirmed_run_sends_the_plans_hash(cli_runner, client, tmp_path):
    from cli.main import cli
    archive = tmp_path / "b.tar.gz"
    cb.pack(_bundle(tmp_path), archive)
    result = cli_runner.invoke(cli, ["import", str(archive), "--into-team", "ENG"], input="y\n")
    assert result.exit_code == 0, result.output
    assert [(c["dry_run"], c["team_id"], c["plan_hash"]) for c in client.calls] == [
        (True, "team-1", None), (False, "team-1", "h" * 64)]
    assert "Imported into team ENG" in result.output and "APP -> APP2" in result.output


def test_declining_imports_nothing(cli_runner, client, tmp_path):
    from cli.main import cli
    result = cli_runner.invoke(cli, ["import", str(_bundle(tmp_path))], input="n\n")
    assert result.exit_code == 0 and "nothing was imported" in result.output
    assert [c["dry_run"] for c in client.calls] == [True]


def test_json_needs_yes_and_returns_the_result(cli_runner, client, tmp_path):
    from cli.main import cli
    result = cli_runner.invoke(cli, ["import", str(_bundle(tmp_path)), "--json"])
    assert result.exit_code != 0 and "--yes" in result.output
    assert client.calls == []  # refused before any upload
    result = cli_runner.invoke(cli, ["import", str(_bundle(tmp_path / "x")), "--json", "--yes"])
    assert result.exit_code == 0, result.output
    assert json.loads(result.stdout)["team"]["key"] == "ENG"


def test_an_invalid_bundle_never_reaches_the_server(cli_runner, client, tmp_path):
    from cli.main import cli
    result = cli_runner.invoke(cli, ["import", str(_bundle(tmp_path, broken=True))])
    assert result.exit_code != 0 and "does not validate" in result.output and "dangling_ref" in result.output
    client.import_bundle.assert_not_called()
    junk = tmp_path / "junk.tar.gz"
    junk.write_bytes(b"nope")
    result = cli_runner.invoke(cli, ["import", str(junk)])
    assert result.exit_code != 0 and "not a readable bundle" in result.output


def test_a_bundle_directory_is_packed_and_uploaded(cli_runner, client, tmp_path):
    from cli.main import cli
    d = _bundle(tmp_path)
    result = cli_runner.invoke(cli, ["import", str(d), "--dry-run"])
    assert result.exit_code == 0, result.output
    assert client.calls[0]["path"].endswith(".tar.gz")
