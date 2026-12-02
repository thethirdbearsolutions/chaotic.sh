"""`chaotic export` (CHT-2113)."""
import io
import json
from unittest.mock import MagicMock, patch

import pytest

import chaotic_bundle as cb


@pytest.fixture(autouse=True)
def mock_dependencies(patched_client, patched_auth, patched_project):
    yield


def _archive(tmp_path, *, broken=False) -> bytes:
    d = tmp_path / "src"
    with cb.BundleWriter(d, scope="project", generator={"name": "test"}) as w:
        w.add(cb.Team(id="t", key="ENG", name="Eng"))
        w.add(cb.Project(id="p", key="APP", name="App", issue_count=1))
        w.add(cb.Issue(id="i", project="p", number=1, identifier="APP-1", title="One",
                       sprint="sprint-404" if broken else None))
        w.note("1 attachment(s) left out: their files are missing on the server")
    buf = io.BytesIO()
    cb.pack(d, buf)
    return buf.getvalue()


@pytest.fixture
def client(tmp_path):
    from cli.main import client
    client.export_project_path = MagicMock(side_effect=lambda pid: f"/projects/{pid}/export")
    client.export_team_path = MagicMock(side_effect=lambda tid: f"/teams/{tid}/export")
    client.get_teams = MagicMock(return_value=[{"id": "team-1", "key": "ENG", "name": "Engineering"}])
    data = _archive(tmp_path)

    def download(path, out, **kw):
        out.write(data)
        return {"bytes": len(data), "content_type": "application/gzip", "filename": "APP-20260101.chaotic.tar.gz"}

    client.download_to = MagicMock(side_effect=download)
    return client


@pytest.fixture
def project():
    with patch("cli.main.resolve_project", return_value={"id": "proj-1", "key": "APP"}):
        yield


def test_project_export_writes_the_servers_file_name(cli_runner, client, project, tmp_path, monkeypatch):
    from cli.main import cli
    monkeypatch.chdir(tmp_path)
    result = cli_runner.invoke(cli, ["export", "--project", "APP"])
    assert result.exit_code == 0, result.output
    client.download_to.assert_called_once()
    assert client.download_to.call_args.args[0] == "/projects/proj-1/export"
    out = tmp_path / "APP-20260101.chaotic.tar.gz"
    assert out.exists()
    assert "1 issue(s)" in result.output and "left out" in result.output
    assert not list(tmp_path.glob(".chaotic-export-*"))


def test_team_export_to_a_named_file_as_json(cli_runner, client, tmp_path):
    from cli.main import cli
    out = tmp_path / "eng.tar.gz"
    result = cli_runner.invoke(cli, ["export", "--team", "ENG", "-o", str(out), "--json"])
    assert result.exit_code == 0, result.output
    assert client.download_to.call_args.args[0] == "/teams/team-1/export"
    body = json.loads(result.stdout)
    assert body["path"] == str(out) and body["counts"]["issue"] == 1 and body["scope"] == "project"
    assert body["notes"]


@pytest.mark.parametrize("args", [[], ["--project", "APP", "--team", "ENG"]])
def test_exactly_one_of_project_and_team(cli_runner, client, args):
    from cli.main import cli
    result = cli_runner.invoke(cli, ["export", *args])
    assert result.exit_code == 2
    assert "exactly one of --project and --team" in result.output
    client.download_to.assert_not_called()


def test_refuses_to_overwrite_without_force(cli_runner, client, tmp_path):
    from cli.main import cli
    out = tmp_path / "x.tar.gz"
    out.write_text("keep me")
    result = cli_runner.invoke(cli, ["export", "--team", "ENG", "-o", str(out)])
    assert result.exit_code != 0 and "--force" in result.output
    assert out.read_text() == "keep me"
    result = cli_runner.invoke(cli, ["export", "--team", "ENG", "-o", str(out), "--force"])
    assert result.exit_code == 0, result.output
    assert out.read_bytes() != b"keep me"


def test_a_bad_archive_leaves_nothing_behind(cli_runner, client, tmp_path):
    from cli.main import cli
    broken = _archive(tmp_path / "b", broken=True)
    client.download_to = MagicMock(side_effect=lambda path, out, **kw: (
        out.write(broken), {"bytes": len(broken), "content_type": None, "filename": "x.tar.gz"})[1])
    out = tmp_path / "out.tar.gz"
    result = cli_runner.invoke(cli, ["export", "--team", "ENG", "-o", str(out)])
    assert result.exit_code != 0
    assert "does not validate" in result.output and "dangling_ref" in result.output
    assert not out.exists() and not list(tmp_path.glob(".chaotic-export-*"))
    client.download_to = MagicMock(side_effect=lambda path, out, **kw: (
        out.write(b"<html>nope</html>"), {"bytes": 17, "content_type": None, "filename": "x.tar.gz"})[1])
    result = cli_runner.invoke(cli, ["export", "--team", "ENG", "-o", str(out)])
    assert result.exit_code != 0 and "not a readable bundle" in result.output
    assert not out.exists()


def test_a_server_refusal_leaves_nothing_behind(cli_runner, client, tmp_path):
    from cli.main import cli, APIError
    client.download_to = MagicMock(side_effect=APIError("Only an owner or admin of the team can export it."))
    out = tmp_path / "out.tar.gz"
    result = cli_runner.invoke(cli, ["export", "--team", "ENG", "-o", str(out)])
    assert result.exit_code != 0 and "owner or admin" in result.output
    assert not out.exists() and not list(tmp_path.glob(".chaotic-export-*"))

