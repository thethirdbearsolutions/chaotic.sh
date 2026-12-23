"""Installing and upgrading build the app at /next too (CHT-2559). It never
stops an upgrade, never keeps the server down, and /next is never another
version's."""
import subprocess
from unittest.mock import MagicMock, patch

import pytest

from cli import auto_upgrade, system
from cli.system import NEXT_APP, NEXT_BUILT_FOR, NEXT_SOURCE, PreparedRelease, prepare_release, refresh_next_app
from test_upgrade_staging import _COMMITS, _flat, _upgrade

NEW = _COMMITS[1]


def _source(checkout, scripts='{"build": "vite build"}'):
    (checkout / NEXT_SOURCE).mkdir(parents=True)
    (checkout / NEXT_SOURCE / "package.json").write_text(f'{{"scripts": {scripts}}}')


def _built(checkout, commit, page="new"):
    app = checkout / NEXT_APP
    app.mkdir(parents=True)
    (app / "index.html").write_text(page)
    (app / NEXT_BUILT_FOR).write_text(commit)
    return app


@pytest.fixture
def npm(monkeypatch):
    """`npm run build` in frontend/next writes the page; `fail` says where not."""
    state = MagicMock(fail=None, built=[])

    def run(cmd, cwd=None, **kwargs):
        if cmd[0] == "npm" and cwd.name == "next":
            if cmd[1] == "ci":
                (cwd / "node_modules").mkdir()
            elif state.fail:
                raise state.fail
            else:
                state.built.append(cwd)
                (cwd.parent / "static" / "next").mkdir(parents=True)
                (cwd.parent / "static" / "next" / "index.html").write_text("new")
        return MagicMock(returncode=0, stdout="")

    monkeypatch.setattr(system.shutil, "which", lambda name: f"/usr/bin/{name}")
    monkeypatch.setattr(system, "run_command", run)
    return state


@pytest.fixture
def server(tmp_path, monkeypatch):
    project = tmp_path / "server"
    project.mkdir()
    monkeypatch.setattr(system, "PROJECT_DIR", project)
    monkeypatch.setattr(system, "get_current_commit", lambda: NEW)
    return project


def _page(server):
    page = server / NEXT_APP / "index.html"
    return page.read_text() if page.exists() else None


class TestStaging:
    @pytest.fixture(autouse=True)
    def _staged(self, monkeypatch):
        monkeypatch.setattr(system, "_stage_checkout", lambda commit: (True, ""))
        monkeypatch.setattr(system, "_build_frontend_in", lambda checkout: (None, "x"))

    def test_it_is_built_there(self, npm):
        _source(system.STAGING_DIR)
        prepared = prepare_release(NEW)
        assert prepared.next_app == system.STAGING_DIR / NEXT_APP and prepared.next_message == "built"
        assert (prepared.next_app / NEXT_BUILT_FOR).read_text() == NEW
        assert not (system.STAGING_DIR / NEXT_SOURCE / "node_modules").exists()

    def test_a_failure_is_not_fatal_and_leaves_no_earlier_build(self, npm):
        _source(system.STAGING_DIR)
        _built(system.STAGING_DIR, "older")
        npm.fail = subprocess.CalledProcessError(2, "npm", output="error TS2322", stderr="")
        prepared = prepare_release(NEW)
        assert prepared.ok and prepared.next_app is None and "TS2322" in prepared.next_message
        assert not (system.STAGING_DIR / NEXT_APP).exists()

    @pytest.mark.parametrize("package", [False, True])  # True: nothing to build in it yet
    def test_a_version_without_one_builds_nothing(self, npm, package):
        if package:
            _source(system.STAGING_DIR, scripts='{"test": "vitest run"}')
        _built(system.STAGING_DIR, "older")
        prepared = prepare_release(NEW)
        assert (prepared.next_app, prepared.next_message) == (None, "")
        assert not (system.STAGING_DIR / NEXT_APP).exists() and not npm.built


class TestPuttingItInPlace:
    def _prepared(self, tmp_path, **kw):
        return PreparedRelease(True, "", staged=True, commit=NEW, **kw)

    def test_the_staged_one_replaces_the_old_one(self, tmp_path, server, npm):
        _source(server)
        _built(server, "older", page="old")
        (server / NEXT_APP / "old.js").write_text("")
        ok, _ = refresh_next_app(self._prepared(tmp_path, next_app=_built(tmp_path / "staged", NEW)))
        assert ok and _page(server) == "new"
        assert not (server / NEXT_APP / "old.js").exists()
        assert [p.name for p in (server / NEXT_APP).parent.iterdir()] == ["next"]
        assert not npm.built and not system.next_app_is_missing()

    def test_when_it_failed_in_staging_no_other_version_stays(self, tmp_path, server, npm):
        _source(server)
        _built(server, "older", page="old")
        assert refresh_next_app(self._prepared(tmp_path, next_message="boom")) == (False, "boom")
        assert _page(server) is None and not npm.built

    def test_going_to_a_version_without_one_removes_it(self, tmp_path, server, npm):
        _built(server, "newer")
        assert refresh_next_app(self._prepared(tmp_path)) == (True, "")
        assert _page(server) is None

    def test_without_staging_it_is_built_here(self, server, npm):
        _source(server)
        _built(server, "older", page="old")
        assert refresh_next_app() == (True, "built")
        assert _page(server) == "new"
        assert refresh_next_app() == (True, "") and len(npm.built) == 1  # already there

    @pytest.mark.parametrize("trouble", [KeyboardInterrupt(), OSError("disk full")])
    def test_it_never_raises(self, server, npm, trouble):
        _source(server)
        npm.fail = trouble
        ok, message = refresh_next_app()
        assert not ok and message and _page(server) is None

    def test_an_interrupted_build_counts_as_missing(self, server):
        _source(server)
        _built(server, NEW)
        (server / NEXT_APP / NEXT_BUILT_FOR).unlink()
        assert system.next_app_is_missing()


class TestUpgrade:
    def test_it_goes_in_after_the_new_version_is_up(self):
        calls = []
        result, m = _upgrade(calls=calls, refresh_next_app=dict(
            side_effect=lambda prepared=None: calls.append("next") or (True, "moved in")))
        assert result.exit_code == 0, result.output
        assert calls.index("next") > calls.index("start")
        assert m["refresh_next_app"].call_args.args[0].commit == NEW

    def test_a_failure_is_said_and_the_upgrade_stands(self):
        with patch.object(auto_upgrade, "next_app_missing") as note:
            result, _ = _upgrade(refresh_next_app=dict(return_value=(False, "npm ci/build failed: x")))
        said = _flat(result.output)
        assert result.exit_code == 0 and "Upgraded to" in said
        assert "/next was not built: npm ci/build failed: x" in said and "the web app at / works as usual" in said
        note.assert_called_once_with()

    def test_an_upgrade_that_fails_does_not_touch_it(self):
        result, m = _upgrade(refresh_next_app=dict(return_value=(True, "")),
                             run_migrations=dict(return_value=(False, "boom")))
        assert result.exit_code == 1
        m["refresh_next_app"].assert_not_called()

    @pytest.mark.parametrize("missing", [True, False])
    def test_on_the_latest_version_it_is_built_if_missing(self, missing):
        result, m = _upgrade(get_current_commit=dict(return_value=NEW), installed_cli_is_stale=dict(return_value=False),
                             get_current_version=dict(return_value="v0.1.0a20"),
                             next_app_is_missing=dict(return_value=missing),
                             refresh_next_app=dict(return_value=(True, "built")))
        assert result.exit_code == 0 and "Already on the latest version" in result.output
        assert m["refresh_next_app"].called is missing
        m["stop_service"].assert_not_called()


class TestInstall:
    @pytest.mark.parametrize("built", [(True, "built"), (False, "boom")])
    def test_install_builds_it_and_goes_on(self, tmp_path, built):
        from test_system_install import _run_install

        result = _run_install(tmp_path, next_app_is_missing=MagicMock(return_value=True),
                              refresh_next_app=MagicMock(return_value=built))
        assert result.exit_code == 0, result.output
        assert "Next steps" in result.output and ("was not built: boom" in result.output) is not built[0]
