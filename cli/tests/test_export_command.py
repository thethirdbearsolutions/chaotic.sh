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
    client.export_project = MagicMock(side_effect=lambda pid, out: client._download_to(f"/projects/{pid}/export", out))
    client.export_team = MagicMock(side_effect=lambda tid, out: client._download_to(f"/teams/{tid}/export", out))
    client.get_teams = MagicMock(return_value=[{"id": "team-1", "key": "ENG", "name": "Engineering"}])
    data = _archive(tmp_path)

    def download(path, out, **kw):
        out.write(data)
        return {"bytes": len(data), "content_type": "application/gzip", "filename": "APP-20260101.chaotic.tar.gz"}

    client._download_to = MagicMock(side_effect=download)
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
    client._download_to.assert_called_once()
    assert client._download_to.call_args.args[0] == "/projects/proj-1/export"
    out = tmp_path / "APP-20260101.chaotic.tar.gz"
    assert out.exists()
    assert "1 issue(s)" in result.output and "left out" in result.output
    assert not list(tmp_path.glob(".chaotic-export-*"))


def test_team_export_to_a_named_file_as_json(cli_runner, client, tmp_path):
    from cli.main import cli
    out = tmp_path / "eng.tar.gz"
    result = cli_runner.invoke(cli, ["export", "--team", "ENG", "-o", str(out), "--json"])
    assert result.exit_code == 0, result.output
    assert client._download_to.call_args.args[0] == "/teams/team-1/export"
    body = json.loads(result.stdout)
    assert body["path"] == str(out) and body["counts"]["issue"] == 1 and body["scope"] == "project"
    assert body["notes"]


@pytest.mark.parametrize("args", [[], ["--project", "APP", "--team", "ENG"]])
def test_exactly_one_of_project_and_team(cli_runner, client, args):
    from cli.main import cli
    result = cli_runner.invoke(cli, ["export", *args])
    assert result.exit_code == 2
    assert "exactly one of --project and --team" in result.output
    client._download_to.assert_not_called()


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
    client._download_to = MagicMock(side_effect=lambda path, out, **kw: (
        out.write(broken), {"bytes": len(broken), "content_type": None, "filename": "x.tar.gz"})[1])
    out = tmp_path / "out.tar.gz"
    result = cli_runner.invoke(cli, ["export", "--team", "ENG", "-o", str(out)])
    assert result.exit_code != 0
    assert "does not validate" in result.output and "dangling_ref" in result.output
    assert not out.exists() and not list(tmp_path.glob(".chaotic-export-*"))
    client._download_to = MagicMock(side_effect=lambda path, out, **kw: (
        out.write(b"<html>nope</html>"), {"bytes": 17, "content_type": None, "filename": "x.tar.gz"})[1])
    result = cli_runner.invoke(cli, ["export", "--team", "ENG", "-o", str(out)])
    assert result.exit_code != 0 and "not a readable bundle" in result.output
    assert not out.exists()


def test_a_server_refusal_leaves_nothing_behind(cli_runner, client, tmp_path):
    from cli.main import cli, APIError
    client._download_to = MagicMock(side_effect=APIError("Only an owner or admin of the team can export it."))
    out = tmp_path / "out.tar.gz"
    result = cli_runner.invoke(cli, ["export", "--team", "ENG", "-o", str(out)])
    assert result.exit_code != 0 and "owner or admin" in result.output
    assert not out.exists() and not list(tmp_path.glob(".chaotic-export-*"))



# PR #572 review


@pytest.mark.parametrize("hostile", ["../escaped.tar.gz", "/tmp/abs.tar.gz", "..\\\\win.tar.gz", ".hidden",
                                     "a\x1b[31mb.tar.gz", "C:evil.tar.gz", "", None])
def test_the_servers_file_name_never_leaves_the_directory(cli_runner, client, tmp_path, monkeypatch, hostile):
    """I1: Content-Disposition is the server's; only a bare name is used."""
    from cli.main import cli
    from cli.commands.bundle_cmd import safe_name
    data_box = {}
    real = client._download_to.side_effect

    def download(path, out, **kw):
        info = real(path, out, **kw)
        data_box["info"] = info
        return {**info, "filename": hostile}

    client._download_to = MagicMock(side_effect=download)
    work = tmp_path / "work"
    work.mkdir()
    monkeypatch.chdir(work)
    result = cli_runner.invoke(cli, ["export", "--team", "ENG", "--force"])
    assert result.exit_code == 0, result.output
    written = [p for p in tmp_path.rglob("*.tar.gz")] + [p for p in work.iterdir()]
    assert all(p.parent == work for p in written if p.is_file()), written
    assert (work / safe_name(hostile)).is_file()
    assert "/" not in safe_name(hostile) and "\\" not in safe_name(hostile)


def test_a_file_that_appears_during_the_download_is_not_overwritten(cli_runner, client, tmp_path):
    """M6: exists-then-replace race; without --force the name is taken
    with a hard link, which fails if anything is there."""
    from cli.main import cli
    out = tmp_path / "out.tar.gz"
    real = client._download_to.side_effect

    def download(path, f, **kw):
        out.write_text("someone else's")
        return real(path, f, **kw)

    client._download_to = MagicMock(side_effect=download)
    result = cli_runner.invoke(cli, ["export", "--team", "ENG", "-o", str(out)])
    assert result.exit_code != 0 and "--force" in result.output
    assert out.read_text() == "someone else's"
    assert not list(tmp_path.glob(".chaotic-export-*"))


def test_output_into_a_missing_directory(cli_runner, client, tmp_path):
    from cli.main import cli
    result = cli_runner.invoke(cli, ["export", "--team", "ENG", "-o", str(tmp_path / "nope" / "x.tar.gz")])
    assert result.exit_code != 0 and "is not a directory" in result.output
    client._download_to.assert_not_called()


def test_the_archive_gets_ordinary_permissions(cli_runner, client, tmp_path):
    import os
    import stat
    from cli.main import cli
    out = tmp_path / "x.tar.gz"
    old = os.umask(0o022)
    try:
        result = cli_runner.invoke(cli, ["export", "--team", "ENG", "-o", str(out)])
    finally:
        os.umask(old)
    assert result.exit_code == 0, result.output
    assert stat.S_IMODE(out.stat().st_mode) == 0o644
