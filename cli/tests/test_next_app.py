"""Installing and upgrading build the app at /next too (CHT-2559). It never
stops an upgrade, never keeps the server down, and /next is never another
version's."""
import subprocess
from unittest.mock import MagicMock, patch

import pytest

from cli import system
from cli.system import NEXT_APP, NEXT_BUILT_FOR, NEXT_SOURCE, PreparedRelease, prepare_release, refresh_next_app
from test_auto_upgrade import _nightly, _record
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


class TestTheBuild:
    def test_a_full_disk_does_not_raise(self, npm):
        """prepare_release() calls it too, before anything was stopped."""
        _source(system.STAGING_DIR)
        with patch.object(system.Path, "write_text", side_effect=OSError(28, "No space left")):
            app, message = system._build_next_in(system.STAGING_DIR, NEW)
        assert app is None and "No space left" in message

    def test_without_node_it_says_so(self, npm, monkeypatch):
        _source(system.STAGING_DIR)
        monkeypatch.setattr(system.shutil, "which", lambda name: None)
        assert system._build_next_in(system.STAGING_DIR, NEW) == (None, "node/npm not on PATH")

    def test_a_build_without_a_page_is_none(self, npm, monkeypatch):
        _source(system.STAGING_DIR)
        monkeypatch.setattr(system, "_npm_build", lambda package: None)
        app, message = system._build_next_in(system.STAGING_DIR, NEW)
        assert app is None and "index.html" in message

    @pytest.mark.parametrize("trouble, said", [
        (subprocess.TimeoutExpired("npm", 1), "timed out"), (OSError("no fork"), "no fork"),
        (subprocess.CalledProcessError(1, "npm", output="a.ts: error TS1", stderr="npm warn old"), "failed: a.ts: error TS1"),
        (subprocess.CalledProcessError(1, "npm", output="> build\n", stderr=(
            "error during build:\nCould not resolve './x.js'\n    at getError (y.js:1)\n")),
         "failed: error during build: Could not resolve './x.js'"),
    ])
    def test_npm_s_trouble_is_told_not_raised(self, tmp_path, trouble, said):
        with patch.object(system, "run_command", side_effect=trouble) as run:
            assert said in system._npm_build(tmp_path)
        assert run.call_args.kwargs["own_group"]

    def test_both_npm_commands_can_be_killed_whole(self, tmp_path):
        with patch.object(system, "run_command") as run:
            assert system._npm_build(tmp_path) is None
        assert [c.kwargs["own_group"] for c in run.call_args_list] == [True, True]

    def test_git_does_not_see_it_where_the_version_does_not_ignore_it(self, npm):
        subprocess.run(["git", "init", "-q", str(system.STAGING_DIR)], check=True)
        _source(system.STAGING_DIR)
        assert system._build_next_in(system.STAGING_DIR, NEW)[0]
        seen = subprocess.run(["git", "status", "--porcelain", "-uall"], cwd=system.STAGING_DIR,
                              capture_output=True, text=True, check=True).stdout
        assert "static" not in seen


class TestPuttingItInPlace:
    def _prepared(self, **kw):
        return PreparedRelease(True, "", staged=True, **{"commit": NEW, **kw})

    def test_the_staged_one_replaces_the_old_one(self, tmp_path, server, npm):
        _source(server)
        _built(server, "older", page="old")
        (server / NEXT_APP / "old.js").write_text("")
        (server / NEXT_APP).with_name(".next.new").mkdir()  # a run that was killed
        ok, _, _ = refresh_next_app(self._prepared(next_app=_built(tmp_path / "staged", NEW)))
        assert ok and _page(server) == "new"
        assert not (server / NEXT_APP / "old.js").exists()
        assert [p.name for p in (server / NEXT_APP).parent.iterdir()] == ["next"]
        assert not npm.built

    def test_one_for_another_commit_is_not_used(self, tmp_path, server, npm):
        _source(server)
        refresh_next_app(self._prepared(next_app=_built(tmp_path / "staged", "other", page="other"), commit="other"))
        assert _page(server) == "new" and npm.built == [server / NEXT_SOURCE]

    def test_when_it_failed_in_staging_no_other_version_stays(self, server, npm):
        _source(server)
        _built(server, "older", page="old")
        assert refresh_next_app(self._prepared(next_message="boom")) == (False, "boom", False)
        assert _page(server) is None and not npm.built

    def test_going_to_a_version_without_one_removes_it(self, server, npm):
        _built(server, "newer")
        assert refresh_next_app(self._prepared()) == (True, "", False)
        assert _page(server) is None

    def test_a_link_there_is_replaced_not_followed(self, tmp_path, server, npm):
        _source(server)
        (server / NEXT_APP).parent.mkdir()
        (server / NEXT_APP).symlink_to(_built(tmp_path / "mine", "x", page="mine"))
        assert refresh_next_app(self._prepared(next_app=_built(tmp_path / "staged", NEW)))[0]
        assert _page(server) == "new" and _page(tmp_path / "mine") == "mine"

    def test_without_staging_it_is_built_here_once(self, server, npm):
        _source(server)
        _built(server, "older", page="old")
        assert refresh_next_app() == (True, "built", False)
        assert _page(server) == "new"
        assert refresh_next_app() == (True, "", False) and len(npm.built) == 1

    def test_unless_told_not_to_build(self, server, npm):
        _source(server)
        _built(server, "older", page="old")
        ok, message, _ = refresh_next_app(build=False)
        assert ok and "not built yet" in message and "chaotic system upgrade --version" in message
        assert _page(server) is None and not npm.built

    def test_a_build_that_was_cut_short_is_done_again(self, server, npm):
        _source(server)
        (_built(server, NEW, page="half") / NEXT_BUILT_FOR).unlink()
        assert refresh_next_app()[0] and _page(server) == "new"

    @pytest.mark.parametrize("trouble", [KeyboardInterrupt(), OSError("disk full"), RuntimeError("?")])
    @pytest.mark.parametrize("where", ["_build_next_in", "get_current_commit"])
    def test_it_never_raises(self, server, npm, monkeypatch, trouble, where):
        """And where git cannot tell the version, what is there stays."""
        _source(server)
        _built(server, "older", page="old")
        monkeypatch.setattr(system, where, MagicMock(side_effect=trouble))
        ok, message, interrupted = refresh_next_app()
        assert not ok and message
        assert _page(server) == ("old" if where == "get_current_commit" else None)
        assert interrupted is isinstance(trouble, KeyboardInterrupt)

    def test_git_not_knowing_the_version_changes_nothing(self, server, npm, monkeypatch):
        _source(server)
        _built(server, NEW)
        monkeypatch.setattr(system, "get_current_commit", lambda: None)
        assert refresh_next_app(build=False) == (True, "", False) and _page(server) == "new"

    def test_one_that_cannot_be_removed_is_said(self, server, npm, monkeypatch):
        _source(server)
        _built(server, "older", page="old")
        monkeypatch.setattr(system, "_remove_tree", lambda path: None)
        ok, message, _ = refresh_next_app()
        assert not ok and "could not remove" in message

    def test_saying_so_does_not_raise_either(self, capsys):
        with patch.object(system, "get_current_commit", side_effect=subprocess.TimeoutExpired("git", 60)):
            assert system._put_next_app_in_place(lambda *a, **k: (False, "boom", False)) is False
        assert "/next was not updated: boom" in capsys.readouterr().out


class TestUpgrade:
    def test_it_goes_in_when_the_new_version_is_verified(self):
        calls = []

        def step(name, value):
            return dict(side_effect=lambda *a, **k: calls.append(name) or value)

        result, m = _upgrade(calls=calls, health_check=step("health", True),
                             verify_deployed_commit=step("verify", (True, "ab71cd5")),
                             reinstall_cli_after_upgrade=step("cli", (True, "ok", False)),
                             refresh_next_app=step("next", (True, "moved in", False)))
        assert result.exit_code == 0, result.output
        assert calls[-4:] == ["health", "verify", "cli", "next"]
        assert m["refresh_next_app"].call_args.args[0].commit == NEW

    def test_a_failure_is_said_and_the_upgrade_stands(self):
        result, _ = _upgrade(refresh_next_app=dict(return_value=(False, "npm ci/build failed: x", False)))
        said = _flat(result.output)
        assert result.exit_code == 0 and "Upgraded to" in said
        assert "/next was not updated: npm ci/build failed: x" in said and "the web app at / works as usual" in said
        assert f"chaotic system upgrade --version {NEW}" in said

    def test_an_interrupt_shows_in_the_exit_code(self):
        result, _ = _upgrade(refresh_next_app=dict(return_value=(False, "interrupted", True)))
        assert result.exit_code == 130 and "Upgraded to" in result.output

    def test_ctrl_c_during_the_cli_starts_no_build(self):
        result, m = _upgrade(reinstall_cli_after_upgrade=dict(return_value=(True, "ok", True)),
                             refresh_next_app=dict(return_value=(True, "", False)))
        assert result.exit_code == 130 and m["refresh_next_app"].call_args.kwargs["build"] is False

    @pytest.mark.parametrize("fails", [
        dict(run_migrations=dict(return_value=(False, "boom"))),
        dict(start_service=dict(side_effect=[False, True])),
        dict(health_check=dict(return_value=False)),
        dict(verify_deployed_commit=dict(return_value=(False, "19ae385"))),
    ], ids=["migrate", "start", "health", "verify"])
    def test_an_upgrade_that_fails_does_not_touch_it(self, fails):
        result, m = _upgrade(refresh_next_app=dict(return_value=(True, "", False)), **fails)
        assert result.exit_code == 1, result.output
        m["refresh_next_app"].assert_not_called()

    @pytest.mark.parametrize("interrupted", [False, True])
    def test_on_the_latest_version_it_is_seen_to(self, interrupted):
        result, m = _upgrade(get_current_commit=dict(return_value=NEW), installed_cli_is_stale=dict(return_value=False),
                             get_current_version=dict(return_value="v0.1.0a20"),
                             refresh_next_app=dict(return_value=(not interrupted, "built", interrupted)))
        assert "Already on the latest version" in result.output
        assert result.exit_code == (130 if interrupted else 0)
        m["refresh_next_app"].assert_called_once_with(None, build=True, commit=NEW)
        m["stop_service"].assert_not_called()


class TestUnattended:
    def test_a_failure_is_noted(self):
        _nightly(refresh_next_app=dict(return_value=(False, "boom", False)))
        assert _record()["outcome"] == "upgraded" and "/next could not be updated" in _record()["reason"]

    def test_an_interrupt_is_not_the_cli_failing(self):
        _nightly(refresh_next_app=dict(return_value=(False, "interrupted", True)))
        assert _record()["outcome"] == "upgraded"
        assert _record()["reason"].endswith("The new web app at /next could not be updated.")

    def test_the_new_version_is_not_blamed_for_a_kill_by_then(self):
        during = []
        _nightly(refresh_next_app=dict(side_effect=lambda *a, **k: during.append(_record()) or (True, "", False)))
        assert during[0]["outcome"] == "running" and not during[0].get("failed_commit")

    def test_it_is_not_built_every_night(self):
        _, m = _nightly(get_current_commit=dict(return_value=NEW), installed_cli_is_stale=dict(return_value=False),
                        refresh_next_app=dict(return_value=(True, "", False)))
        assert _record()["outcome"] == "nothing_new"
        m["refresh_next_app"].assert_called_once_with(None, build=False, commit=NEW)


class TestInstall:
    @pytest.mark.parametrize("ok, interrupted", [(True, False), (False, False), (False, True)])
    def test_install_builds_it_and_goes_on(self, tmp_path, ok, interrupted):
        from test_system_install import _run_install

        result = _run_install(tmp_path, refresh_next_app=MagicMock(return_value=(ok, "boom", interrupted)))
        assert result.exit_code == (130 if interrupted else 0), result.output
        assert "Next steps" in result.output and ("/next was not updated: boom" in _flat(result.output)) is not ok
