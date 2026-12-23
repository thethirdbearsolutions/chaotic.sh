"""A server that upgrades itself each night (CHT-1461)."""
import json
import os
import re
import signal
import sqlite3
import subprocess
from contextlib import closing
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest
from cli.server_ops import ServerOps
from cli import upgrade
from click.testing import CliRunner

from cli import auto_upgrade, system
from cli.system import PreparedRelease

from test_upgrade_staging import _COMMITS, _flat, _upgrade as _attended

OLD, NEW = _COMMITS


@pytest.fixture(autouse=True)
def server_dirs(tmp_path, monkeypatch):
    data = tmp_path / "data"
    data.mkdir()
    monkeypatch.setattr(system, "DATA_DIR", data)
    monkeypatch.setattr(system, "DATABASE_PATH", data / "chaotic.db")
    monkeypatch.setattr(system, "get_systemd_user_dir", lambda: tmp_path / "units")
    monkeypatch.setattr(system, "get_os", lambda: "linux")
    monkeypatch.delenv(auto_upgrade.HANDED_OVER_ENV, raising=False)
    monkeypatch.delenv("CHAOTIC_HOME", raising=False)


def _nightly(*args, holds=(), hand_over=lambda commit: None, **overrides):
    """`system upgrade --unattended` with system.py's collaborators mocked."""
    real_invoke = CliRunner.invoke
    with patch.object(auto_upgrade, "pending_data_changes", return_value=list(holds)), \
            patch.object(auto_upgrade, "hand_over", side_effect=hand_over), \
            patch.object(CliRunner, "invoke",
                         lambda self, cmd, _args, **more: real_invoke(self, cmd, ["upgrade", "--unattended", *args], **more)):
        return _attended(**overrides)


def _migrates(ok=True, message="ok", interrupt=False):
    """What run_migrations tells auto_upgrade once migrations start."""
    auto_upgrade.phase("updating the database", blame=True)
    if interrupt:
        raise KeyboardInterrupt
    return ok, message


def _record():
    return json.loads(auto_upgrade.record_path().read_text())


class TestOutcomes:
    def test_new_and_good(self):
        result, m = _nightly(install_prepared_frontend=dict(return_value=(True, "copied in")))
        assert result.exit_code == 0, result.output
        record = _record()
        assert (record["outcome"], record["from_commit"], record["to_commit"], record["reason"]) == (
            "upgraded", OLD, NEW, None)
        assert re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ", record["at"])
        m["resolve_commit"].assert_called_once_with("origin/deploy/live")
        m["fetch_updates"].assert_not_called()
        # By name: fails when the branch is gone.
        assert ["git", "fetch", "origin", "+refs/heads/deploy/live:refs/remotes/origin/deploy/live"] in [
            c.args[0] for c in m["run_command"].call_args_list]

    def test_nothing_new_touches_nothing(self):
        result, m = _nightly(get_current_commit=dict(return_value=NEW), _installed_cli_is_stale=dict(return_value=False))
        assert result.exit_code == 0, result.output
        assert _record()["outcome"] == "nothing_new"
        for step in ("stop_service", "start_service", "prepare_release", "checkout_version"):
            m[step].assert_not_called()

    def test_nothing_new_but_not_answering_is_a_failure(self):
        result, m = _nightly(get_current_commit=dict(return_value=NEW), service_state=dict(return_value="failed"),
                             health_check=dict(return_value=False))
        assert result.exit_code == 1
        assert _record()["outcome"] == "failed"
        assert "not answering" in _record()["reason"]
        m["start_service"].assert_not_called()

        # Its own crash is not an earlier upgrade's doing: the fix is taken.
        result, m = _nightly(service_state=dict(return_value="failed"),
                             health_check=dict(side_effect=[False, True]))
        assert _record()["outcome"] == "upgraded", result.output
        assert "was not answering before" in _record()["reason"]

    def test_a_fix_that_fails_does_not_bar_the_next_one(self):
        result, _ = _nightly(health_check=dict(return_value=False), service_state=dict(return_value="failed"))
        assert result.exit_code == 1
        assert (_record()["failed_commit"], _record()["down"]) == (NEW, False)

    def test_a_server_it_took_down_is_started_first(self):
        result, _ = _nightly(health_check=dict(side_effect=[True] + [False] * 9))
        assert result.exit_code == 1
        assert _record()["down"]

    @pytest.mark.parametrize("more, outcome, says", [
        (dict(is_ancestor=dict(side_effect=lambda a, b: (a, b) == (NEW, OLD))), "failed", "nothing newer"),
        (dict(holds=["Migration x changes existing data."]), "held", "Migration x"),
    ])
    def test_a_dead_server_is_never_reported_quietly(self, more, outcome, says):
        result, _ = _nightly(health_check=dict(return_value=False), service_state=dict(return_value="failed"), **more)
        assert result.exit_code == 1
        assert _record()["outcome"] == outcome
        assert "is not answering" in _record()["reason"] and says in _record()["reason"]
        assert not _record()["down"]

    def test_already_past_the_branch_is_nothing_new(self):
        result, m = _nightly(is_ancestor=dict(side_effect=lambda older, newer: (older, newer) == (NEW, OLD)))
        assert result.exit_code == 0, result.output
        assert _record()["outcome"] == "nothing_new"
        m["stop_service"].assert_not_called()

    def test_diverged_fails_and_says_so(self):
        result, m = _nightly(is_ancestor=dict(return_value=False))
        assert result.exit_code == 1
        assert _record()["outcome"] == "failed"
        assert "does not descend" in _record()["reason"]
        m["stop_service"].assert_not_called()

    def test_a_data_change_is_held(self):
        result, m = _nightly(holds=["Migration 0070_x changes existing data: drops drafts."])
        assert result.exit_code == 0, result.output
        record = _record()
        assert record["outcome"] == "held"
        assert "0070_x changes existing data: drops drafts." in record["reason"]
        assert f"chaotic system upgrade --version {NEW[:12]}" in record["reason"]
        m["stop_service"].assert_not_called()
        m["prepare_release"].assert_not_called()

    def test_by_hand_the_same_upgrade_goes_ahead(self):
        with patch.object(auto_upgrade, "pending_data_changes", side_effect=AssertionError):
            result, m = _attended()
        assert result.exit_code == 0, result.output
        m["stop_service"].assert_called_once()
        assert not auto_upgrade.record_path().exists()

    # systemd calls a stopped server failed: its process exits non-zero.
    @pytest.mark.parametrize("socket, state", [(True, "failed"), (True, "inactive"), (False, "inactive")])
    def test_a_server_stopped_by_hand_stays_stopped(self, socket, state):
        result, m = _nightly(service_state=dict(return_value=state), socket_mode_installed=dict(return_value=socket),
                             run_command=dict(return_value=MagicMock(returncode=3, stdout="inactive\n")))
        assert result.exit_code == 0, result.output
        assert _record()["outcome"] == "skipped"
        m["start_service"].assert_not_called()

    def test_a_crashed_server_is_not_one_stopped_by_hand(self):
        result, _ = _nightly(service_state=dict(return_value="failed"), socket_mode_installed=dict(return_value=True),
                             _justfile_serves_socket=dict(return_value=True), hold_deploy_gate=dict(return_value=True),
                             run_command=dict(return_value=MagicMock(returncode=0, stdout="active\n")))
        assert _record()["outcome"] == "upgraded", result.output

    def test_another_command_running(self):
        import fcntl
        system.UPGRADE_LOCK.parent.mkdir(parents=True, exist_ok=True)
        with open(system.UPGRADE_LOCK, "w") as held:
            held.write(f"{os.getpid()}\nupgrade\n")
            held.flush()
            fcntl.flock(held, fcntl.LOCK_EX)
            result, m = _nightly()
        assert result.exit_code == 0, result.output
        assert _record()["outcome"] == "skipped"
        m["get_current_commit"].assert_not_called()

    def test_failing_before_the_stop_is_tried_again(self):
        broken = dict(return_value=PreparedRelease(False, "/home/ada/secret path: no network"))
        result, m = _nightly(prepare_release=broken)
        assert result.exit_code == 1
        record = _record()
        assert record["outcome"] == "failed"
        assert record["reason"] == "It failed while preparing the new version. The server was not stopped."
        assert record["failed_commit"] is None
        m["stop_service"].assert_not_called()

    @pytest.mark.parametrize("broken, phase", [
        (dict(run_migrations=dict(side_effect=lambda **k: _migrates(False, "secret output"))), "updating the database"),
        (dict(health_check=dict(side_effect=[True, False, True, True, True])), "starting the new version"),
        # Answers once, then never says what it is.
        (dict(verify_deployed_commit=dict(side_effect=[(True, OLD), (None, None), (True, OLD)])),
         "starting the new version"),
    ])
    def test_new_and_broken(self, broken, phase):
        old_is_back = dict(return_value=(True, OLD))
        result, m = _nightly(**{"verify_deployed_commit": old_is_back, **broken})
        assert result.exit_code == 1, result.output
        record = _record()
        assert record["outcome"] == "failed"
        assert record["reason"] == (f"It failed while {phase}. The server is back on {OLD[:8]} with its data as it "
                                    "was before.")
        assert record["failed_commit"] == NEW

        # The next night leaves that version alone, and says since when.
        result, m = _nightly()
        assert result.exit_code == 0, result.output
        assert _record()["outcome"] == "held"
        assert record["failed_at"] in _record()["reason"] and phase in _record()["reason"]
        m["stop_service"].assert_not_called()
        result, _ = _nightly()
        assert _record()["outcome"] == "held"

        # A newer one is tried, and clears it.
        newer = "cc00ffeefixed"
        result, _ = _nightly(resolve_commit=dict(return_value=newer),
                             is_ancestor=dict(side_effect=lambda a, b: (a, b) == (OLD, newer)))
        assert _record()["outcome"] == "upgraded", result.output
        assert not _record().get("failed_commit")

    def test_failing_before_the_migrations_run_is_tried_again(self):
        result, _ = _nightly(run_migrations=dict(return_value=(False, "Dependency sync timed out")),
                             verify_deployed_commit=dict(return_value=(True, OLD)))
        assert "It failed while syncing its dependencies. The server is back" in _record()["reason"], result.output
        assert _record()["failed_commit"] is None

    @pytest.mark.parametrize("broken", [
        dict(checkout_version=dict(return_value=(False, "disk"))),
        dict(run_migrations=dict(return_value=(False, "x")), resync_checkout=dict(return_value=(False, "x"))),
        dict(health_check=dict(side_effect=[True, False, True, True]), restore_service_file=dict(return_value=False),
             reconcile_service_file=dict(return_value=system.ServiceFileUpdate("updated", path="p", backup="b"))),
    ])
    def test_any_step_of_the_rollback_failing_is_said(self, broken):
        result, _ = _nightly(**broken, verify_deployed_commit=dict(return_value=(True, OLD)))
        assert "did not fully work" in _record()["reason"], result.output

    def test_a_rollback_that_did_not_finish_does_not_claim_the_data_is_back(self):
        result, _ = _nightly(run_migrations=dict(return_value=(False, "x")),
                             checkout_version=dict(side_effect=[(True, ""), (False, "disk")]),
                             verify_deployed_commit=dict(return_value=(True, OLD)))
        assert "did not fully work" in _record()["reason"], result.output

    def test_an_interrupted_rollback_does_not_either(self):
        result, _ = _nightly(run_migrations=dict(return_value=(False, "x")),
                             resync_checkout=dict(side_effect=KeyboardInterrupt),
                             wait_for_service_settled=dict(side_effect=KeyboardInterrupt),
                             verify_deployed_commit=dict(return_value=(True, OLD)))
        assert "data as it was" not in _record()["reason"], result.output

    def test_a_server_that_is_not_back_is_said_plainly(self):
        result, _ = _nightly(health_check=dict(side_effect=[True, False, False]), _print_service_state={})
        assert "could not be confirmed" in _record()["reason"], result.output

    def test_an_interrupt_is_not_the_versions_fault(self):
        result, _ = _nightly(run_migrations=dict(side_effect=lambda **k: _migrates(interrupt=True)),
                             verify_deployed_commit=dict(return_value=(True, OLD)))
        assert result.exit_code == 130
        assert "It was interrupted while updating the database." in _record()["reason"]
        assert not _record().get("failed_commit")

    def test_an_interrupt_in_the_health_check_rolls_back(self):
        result, m = _nightly(health_check=dict(side_effect=[True, KeyboardInterrupt, True, True]),
                             verify_deployed_commit=dict(return_value=(True, OLD)))
        assert result.exit_code == 130
        assert [c.args[0] for c in m["checkout_version"].call_args_list] == [NEW, OLD]
        assert "interrupted while starting the new version. The server is back" in _record()["reason"]
        assert not _record().get("failed_commit")

    def test_a_reboot_does_not_cut_the_rollback_short(self):
        def told_to_stop(*args, **kwargs):
            os.kill(os.getpid(), signal.SIGTERM)
            return True
        result, m = _nightly(health_check=dict(side_effect=[True, False, True, True]),
                             stop_service=dict(side_effect=[True, told_to_stop]),
                             verify_deployed_commit=dict(return_value=(True, OLD)))
        assert m["stop_service"].call_count == 2 and result.exit_code == 1, result.output
        assert "with its data as it was before" in _record()["reason"]

    def test_a_stop_that_fails_is_not_the_versions_fault(self):
        result, _ = _nightly(stop_service=dict(return_value=False), _handle_failed_stop={},
                             verify_deployed_commit=dict(return_value=(True, OLD)))
        assert result.exit_code == 1
        assert _record()["outcome"] == "failed"
        assert not _record()["failed_commit"]

    def test_the_web_app_not_being_built_is_said(self):
        _nightly(install_prepared_frontend=dict(return_value=(False, "npm ci/build failed")))
        assert _record()["outcome"] == "upgraded"
        assert "web app could not be rebuilt" in _record()["reason"]

    def test_the_cli_failing_is_not_the_server_failing(self):
        result, _ = _nightly(_reinstall_cli_after_upgrade=dict(return_value=(False, "no space", False)))
        assert result.exit_code == 1
        assert _record()["outcome"] == "upgraded"
        assert "the chaotic command on it was not" in _record()["reason"]

    def test_a_crash_is_recorded(self):
        result, _ = _nightly(prepare_release=dict(side_effect=RuntimeError("boom")))
        assert isinstance(result.exception, RuntimeError)
        assert _record()["outcome"] == "failed"

    def test_a_run_that_is_killed_leaves_its_start(self):
        seen = []
        _nightly(run_migrations=dict(side_effect=lambda **k: _migrates() and seen.append(_record()) or (True, "ok")))
        assert seen[0]["outcome"] == "running"
        assert seen[0]["failed_commit"] == NEW  # so it is not tried again


class TestAfterARunThatDied:
    @pytest.fixture(autouse=True)
    def died(self):
        auto_upgrade.write_record("running", from_commit=OLD)

    def _dead(self, commit, answers, **more):
        return _nightly(get_current_commit=dict(return_value=commit), service_state=dict(return_value="inactive"),
                        health_check=dict(side_effect=answers),
                        verify_deployed_commit=dict(return_value=(True, commit)),
                        _installed_cli_is_stale=dict(return_value=False), **more)

    @pytest.mark.parametrize("commit", [OLD, NEW])
    def test_the_server_is_started(self, commit):
        result, m = self._dead(commit, [False] + [True] * 9)
        assert _record()["outcome"] == ("nothing_new" if commit == NEW else "upgraded"), result.output
        assert m["start_service"].called
        assert not _record()["down"]

    @pytest.mark.parametrize("commit", [OLD, NEW])
    def test_when_that_does_not_help_every_night_says_so(self, commit):
        for _ in range(3):
            result, m = self._dead(commit, [False] * 9)
            assert result.exit_code == 1
            assert _record()["outcome"] == "failed"
            assert "earlier upgrade stopped partway" in _record()["reason"]
            m["stop_service"].assert_not_called()

    def test_one_then_stopped_by_hand_is_left_alone(self):
        self._dead(OLD, [False] * 9)
        with patch.object(system, "is_service_running", return_value=False), \
                patch.object(system, "is_server_installed", return_value=True):
            CliRunner().invoke(system.system, ["stop"])
        result, m = self._dead(OLD, [False] * 9)
        assert _record()["outcome"] == "skipped", result.output
        m["start_service"].assert_not_called()
        assert _record()["down"]  # still so once it is started again

    def test_turning_it_off_and_on_does_not_forget(self):
        auto_upgrade._set_outcome("off")
        auto_upgrade._set_outcome("waiting")
        self._dead(OLD, [False] * 9)
        assert "earlier upgrade" in _record()["reason"]


def test_an_upgrade_by_hand_replaces_what_the_last_run_said():
    _nightly(holds=["Migration x changes existing data."])
    _attended()
    assert (_record()["outcome"], _record()["reason"]) == ("upgraded", "It was upgraded by hand.")


class TestByHandToo:
    """What auto-upgrade changed for an upgrade someone is watching."""

    def test_without_a_backup_an_interrupt_leaves_the_started_version(self):
        def migrates(progress, **kwargs):
            progress["migrate_started"] = True
            return True, "ok"
        result, m = _attended(run_migrations=dict(side_effect=migrates), health_check=dict(side_effect=KeyboardInterrupt))
        assert result.exit_code == 130
        assert [c.args[0] for c in m["checkout_version"].call_args_list] == [NEW]
        assert "left running" in _flat(result.output)

    def test_a_run_that_finds_it_answering_forgets_the_stop(self):
        system.STOPPED_BY_HAND.touch()
        _nightly()
        assert not system.STOPPED_BY_HAND.exists()

    def test_a_mark_from_before_the_boot_does_not_count(self):
        system.STOPPED_BY_HAND.touch()
        assert auto_upgrade._marked_since_boot()
        os.utime(system.STOPPED_BY_HAND, (1, 1))
        assert not auto_upgrade._marked_since_boot()

    @pytest.mark.parametrize("socket, stopped", [("failed", False), ("inactive", True)])
    def test_a_socket_that_failed_is_not_a_stop(self, socket, stopped):
        with patch.multiple(system, service_state=lambda: "inactive", _socket_active=lambda: False,
                            socket_mode_installed=lambda: True), \
                patch.object(auto_upgrade, "_systemctl", return_value=MagicMock(stdout=socket)):
            assert auto_upgrade._stopped_by_hand(ServerOps.real(), False) is stopped

    def test_any_start_forgets_the_stop(self):
        system.STOPPED_BY_HAND.touch()
        with patch.object(system, "run_command"):
            system.start_service()
        assert not system.STOPPED_BY_HAND.exists()

    def test_an_output_closed_from_the_start_stays_none(self, monkeypatch):
        """Rich prints nothing to None, and fails on a wrapper around it."""
        monkeypatch.setattr(system.sys, "stdout", None)
        with upgrade._hangups_ignored():
            assert system.sys.stdout is None
            system.console.print("Rolling back...")

    def test_a_terminal_closing_does_not_cut_the_rollback_short(self, tmp_path):
        """A real terminal: writing to one that is gone fails with EIO."""
        import pty
        import select
        import time
        log = tmp_path / "log"
        log.write_text("")

        def note(line):
            with open(log, "a") as f:
                f.write(line + "\n")

        def stop(*args, **kwargs):
            note("stop")
            if log.read_text().count("stop") == 2:
                # The terminal closes now, in the rollback. It signals this too.
                note(f"child {subprocess.run(['sleep', '1']).returncode}")
            return True

        pid, terminal = pty.fork()
        if pid == 0:
            try:
                # On fd 1, as in a shell, not what pytest captures into.
                with open(1, "w", closefd=False) as out:
                    system.sys.stdout = out
                    commits = iter([OLD])
                    with patch.multiple(
                            system, is_server_installed=lambda: True, get_current_version=lambda: "v1",
                            get_current_commit=lambda: next(commits, NEW), fetch_updates=lambda: True,
                            resolve_commit=lambda ref: NEW, is_ancestor=lambda a, b: a == OLD,
                            run_command=MagicMock(return_value=MagicMock(returncode=0, stdout="")),
                            wait_for_service_settled=lambda: "inactive", service_state=lambda: "active",
                            is_service_running=lambda: True, stop_service=stop,
                            wait_for_service_stop=lambda timeout=0: True, health_check=lambda *a, **k: False,
                            start_service=lambda: note("start") or True, load_server_json=lambda: {},
                            get_remote_version=lambda *a, **k: None, resync_checkout=lambda **k: (True, "ok"),
                            checkout_version=lambda c, force=False: note(f"checkout {c}") or (True, ""),
                            run_migrations=lambda **k: (False, "broke"),
                            prepare_release=lambda c: PreparedRelease(True, "x", staged=True, bundle=None,
                                                                      frontend_message="skipped", commit=c)):
                        system.system.main(["upgrade", "--yes", "--version", "x"])
            except BaseException as e:  # noqa: BLE001
                note(f"ended {type(e).__name__} {e}")
            os._exit(0)
        end = time.time() + 20
        while log.read_text().count("stop") < 2 and time.time() < end:
            if select.select([terminal], [], [], 0.05)[0]:
                try:
                    os.read(terminal, 9999)
                except OSError:
                    break
        os.close(terminal)
        os.waitpid(pid, 0)
        assert log.read_text().splitlines()[1:] == [
            f"checkout {NEW}", "stop", "child 0", f"checkout {OLD}", "start", "ended SystemExit 1"]


class TestRefusals:
    @pytest.mark.parametrize("flag", ["--no-backup", "--fake-initial", "--allow-downgrade"])
    def test_risky_flags_are_refused(self, flag):
        result, m = _nightly(flag)
        assert result.exit_code == 2
        assert flag in result.output
        m["get_current_commit"].assert_not_called()


class TestDeclarations:
    @pytest.mark.parametrize("source, declared", [
        ("changes_existing_data = False", False),
        ("changes_existing_data = 'drops x'", "drops x"),
        ("changes_existing_data: str = ('drops '\n 'x')", "drops x"),
        ("changes_existing_data = True", None),
        ("changes_existing_data = ''", None),
        ("changes_existing_data = f()", None),
        ("changes_existing_data = 'x'\nchanges_existing_data = False", None),
        ("def upgrade(ctx):\n    changes_existing_data = False", None),
        ("", None),
        ("this is not python", None),
    ])
    def test_reading(self, source, declared):
        assert auto_upgrade.declared_data_change(source) == declared

    @pytest.fixture
    def repo(self, tmp_path, monkeypatch):
        repo = tmp_path / "server"
        (repo / "backend" / "migrations").mkdir(parents=True)
        monkeypatch.setattr(system, "SERVER_DIR", repo)
        files = {"0001_first.py": "", "0002_adds.py": "changes_existing_data = False",
                 "0003_drops.py": "changes_existing_data = 'removes old drafts.'", "0004_silent.py": "",
                 "__init__.py": ""}
        for name, text in files.items():
            (repo / "backend" / "migrations" / name).write_text(text)
        git = ["git", "-c", "user.name=Ada", "-c", "user.email=ada@example.com", "-c", "commit.gpgsign=false"]
        for args in (["init", "-q"], ["add", "."], ["commit", "-qm", "x"]):
            subprocess.run([*git, *args], cwd=repo, check=True)
        return repo

    def _database(self, *applied):
        with closing(sqlite3.connect(system.DATABASE_PATH)) as c:
            c.execute("CREATE TABLE oxyde_migrations (id INTEGER PRIMARY KEY, name TEXT, applied_at TEXT)")
            c.executemany("INSERT INTO oxyde_migrations (name) VALUES (?)", [(n,) for n in applied])
            c.commit()

    def test_only_what_would_run_counts(self, repo):
        self._database("0001_first", "0003_drops", "0004_silent")
        assert auto_upgrade.pending_data_changes(ServerOps.real(), "HEAD") == []

    def test_a_reason_or_silence_holds(self, repo):
        self._database("0001_first")
        assert auto_upgrade.pending_data_changes(ServerOps.real(), "HEAD") == [
            "Migration 0003_drops changes existing data: removes old drafts.",
            "Migration 0004_silent does not say whether it changes existing data."]

    def test_what_cannot_be_read_holds(self, repo):
        with pytest.raises(auto_upgrade.CannotTell):  # no database
            auto_upgrade.pending_data_changes(ServerOps.real(), "HEAD")
        system.DATABASE_PATH.write_text("not a database, not at all")
        with pytest.raises(auto_upgrade.CannotTell):
            auto_upgrade.pending_data_changes(ServerOps.real(), "HEAD")
        system.DATABASE_PATH.unlink()
        self._database("0001_first")
        with pytest.raises(auto_upgrade.CannotTell, match="new version's migrations"):
            auto_upgrade.pending_data_changes(ServerOps.real(), "no-such-commit")

    def test_not_being_able_to_tell_holds(self):
        def cannot(ops, commit):
            raise auto_upgrade.CannotTell("Could not read x.")
        with patch.object(auto_upgrade, "pending_data_changes", cannot), \
                patch.object(auto_upgrade, "_run", auto_upgrade.UnattendedRun()) as run, pytest.raises(SystemExit):
            auto_upgrade.check_holds(ServerOps.real(), NEW)
        assert run.outcome == "held"
        assert "not known" in run.reason and "chaotic system upgrade" not in run.reason


class TestHandOver:
    @pytest.fixture
    def run(self, monkeypatch, tmp_path):
        monkeypatch.setattr(auto_upgrade, "_run", auto_upgrade.UnattendedRun())
        staged = system.STAGING_DIR / "cli" / "src" / "cli"
        staged.mkdir(parents=True)
        for source in Path(auto_upgrade.__file__).parent.rglob("*.py"):
            to = staged / source.relative_to(Path(auto_upgrade.__file__).parent)
            to.parent.mkdir(parents=True, exist_ok=True)
            to.write_bytes(source.read_bytes())
        with patch.object(system, "_stage_checkout", return_value=(True, "")), \
                patch.object(system, "run_command", return_value=MagicMock(stdout="--unattended")) as command, \
                patch.object(system, "release_upgrade_lock") as release, patch.object(os, "execve") as execve:
            yield MagicMock(command=command, release=release, execve=execve, staged=staged)

    def test_the_same_cli_stays(self, run):
        auto_upgrade.hand_over(NEW)
        run.execve.assert_not_called()

    def test_a_different_cli_takes_over(self, run):
        (run.staged / "system.py").write_text("# newer")
        auto_upgrade.hand_over(NEW)
        exe, argv, env = run.execve.call_args.args
        assert exe == system.STAGING_DIR / "cli" / ".venv" / "bin" / "chaotic"
        assert argv[1:] == ["system", "upgrade", "--unattended", "--version", NEW]
        assert env[auto_upgrade.HANDED_OVER_ENV] == NEW
        run.release.assert_called_once()

    def test_only_once(self, run, monkeypatch):
        (run.staged / "system.py").write_text("# newer")
        monkeypatch.setenv(auto_upgrade.HANDED_OVER_ENV, NEW)
        auto_upgrade.hand_over(NEW)
        run.execve.assert_not_called()

    @pytest.mark.parametrize("command", [
        dict(side_effect=subprocess.CalledProcessError(1, "just")),
        dict(return_value=MagicMock(stdout="Usage: chaotic system upgrade")),
    ])
    def test_a_cli_that_does_not_run_is_not_used(self, run, command):
        (run.staged / "system.py").write_text("# newer")
        run.command.configure_mock(**{"side_effect": None, **command})
        auto_upgrade.hand_over(NEW)
        run.execve.assert_not_called()
        run.release.assert_not_called()

    def test_never_by_hand(self, run, monkeypatch):
        (run.staged / "system.py").write_text("# newer")
        monkeypatch.setattr(auto_upgrade, "_run", None)
        auto_upgrade.hand_over(NEW)
        run.execve.assert_not_called()


class TestTurningItOnAndOff:
    @pytest.fixture
    def systemd(self, monkeypatch, tmp_path):
        """run_command answering as systemctl, loginctl and uv would."""
        state = MagicMock(calls=[], fail=None, running="inactive")
        chaotic = tmp_path / "bin" / "chaotic"
        chaotic.parent.mkdir()
        chaotic.write_text("")

        def run(cmd, **kwargs):
            state.calls.append(cmd)
            out, code = "", 0
            if cmd[:3] == ["uv", "tool", "dir"]:
                out = str(chaotic.parent)
            elif "show-user" in cmd:
                out = "yes\n"
            elif "is-active" in cmd:
                timer = (tmp_path / "units" / auto_upgrade.TIMER).exists()
                out = state.running if cmd[-1] == auto_upgrade.SERVICE else "active" if timer else "inactive"
            elif "show" in cmd:
                out = "Tue 2026-12-22 14:15:00 UTC"
            if state.fail and state.fail in cmd:
                code = 1
                if kwargs.get("check", True):
                    raise subprocess.CalledProcessError(1, cmd)
            return MagicMock(returncode=code, stdout=out, stderr="refused" if code else "")

        monkeypatch.setattr(system, "run_command", run)
        monkeypatch.setattr(system, "is_server_installed", lambda: True)
        monkeypatch.setattr(system, "fetch_updates", lambda: True)
        monkeypatch.setattr(system, "resolve_commit", lambda ref: NEW)
        state.units, state.chaotic = tmp_path / "units", chaotic
        return state

    def _invoke(self, *args):
        result = CliRunner().invoke(system.system, ["auto-upgrade", *args])
        return result, _flat(result.output)

    def test_off_unless_switched_on(self, systemd):
        assert "is off" in self._invoke("status")[1]
        assert "already off" in self._invoke("off")[1]
        assert not systemd.units.exists()

    def test_on(self, systemd):
        result, out = self._invoke("on", "--at", "14:15 utc")
        assert result.exit_code == 0, result.output
        assert "deploy/live, once a day at 14:15 UTC" in out
        service = (systemd.units / auto_upgrade.SERVICE).read_text()
        assert (f'ExecStart="{systemd.chaotic}" "system" "upgrade" "--unattended" "--version" "origin/deploy/live"\n'
                in service)
        assert "OOMPolicy=continue" in service and "CHAOTIC_HOME" not in service
        assert "OnCalendar=*-*-* 14:15:00 UTC\n" in (systemd.units / auto_upgrade.TIMER).read_text()
        assert _record()["outcome"] == "waiting"
        _, out = self._invoke("status")
        assert "is on" in out and "14:15 UTC" in out and "it has not run yet" in out

    def test_default_time(self, systemd):
        self._invoke("on")
        assert "OnCalendar=*-*-* 04:00:00\n" in (systemd.units / auto_upgrade.TIMER).read_text()

    @pytest.mark.parametrize("at", ["25:00", "noon", "4", "04:00\nExecStart=x", "04:00 Mars"])
    def test_bad_times(self, systemd, at):
        assert self._invoke("on", "--at", at)[0].exit_code == 2
        assert not systemd.units.exists()

    def test_a_missing_branch(self, systemd):
        systemd.fail = "fetch"
        result, out = self._invoke("on")
        assert result.exit_code == 1 and "no branch deploy/live" in out
        assert not systemd.units.exists()

    def test_off_is_one_command(self, systemd):
        self._invoke("on")
        result, out = self._invoke("off")
        assert result.exit_code == 0 and "Auto-upgrade is off." in out
        assert not list(systemd.units.iterdir())
        assert auto_upgrade.last_run_text() is None
        assert ["systemctl", "--user", "disable", "--now", auto_upgrade.TIMER] in systemd.calls

    def test_off_during_a_run_lets_it_finish(self, systemd):
        self._invoke("on")
        systemd.running = "activating"
        assert "will finish" in self._invoke("off")[1]
        assert auto_upgrade.last_run_text()

    def test_off_removes_what_is_left(self, systemd):
        self._invoke("on")
        (systemd.units / auto_upgrade.TIMER).unlink()
        assert "Auto-upgrade is off." in self._invoke("off")[1]
        assert not list(systemd.units.iterdir())

    def test_off_while_an_upgrade_refreshes_the_units(self, systemd, monkeypatch):
        self._invoke("on")
        real = auto_upgrade._chaotic_command

        def off_meanwhile():
            self._invoke("off")
            return real()
        monkeypatch.setattr(auto_upgrade, "_chaotic_command", off_meanwhile)
        auto_upgrade.refresh_units()
        assert not list(systemd.units.iterdir())

    def test_systemd_refusing_leaves_it_off(self, systemd):
        systemd.fail = "enable"
        result, out = self._invoke("on")
        assert result.exit_code == 1 and "refused" in out
        assert not list(systemd.units.iterdir())

    def test_not_on_macos(self, systemd, monkeypatch):
        monkeypatch.setattr(system, "get_os", lambda: "darwin")
        result, out = self._invoke("on")
        assert result.exit_code == 1 and "system upgrade --unattended" in out

    def test_an_upgrade_refreshes_the_units_and_keeps_the_choices(self, systemd):
        self._invoke("on", "--at", "05:10", "--branch", "stable")
        service = systemd.units / auto_upgrade.SERVICE
        written = service.read_text()
        service.write_text(written.replace("Nice=10", "Nice=1"))
        with patch.dict(os.environ, PATH="/elsewhere"):
            auto_upgrade.refresh_units()
        assert service.read_text() == written
        systemd.calls.clear()
        auto_upgrade.refresh_units()
        assert ["systemctl", "--user", "daemon-reload"] not in systemd.calls

    def test_an_upgrade_does_not_turn_it_on(self, systemd):
        auto_upgrade.refresh_units()
        assert not systemd.units.exists()

    def test_odd_characters_in_paths(self):
        unit = auto_upgrade.service_unit(
            {"branch": "b", "at": "04:00", "path": '/a b/100%"', "home": None}, "/opt/$x/chaotic")
        assert r'Environment="PATH=/a b/100%%\""' in unit
        assert 'ExecStart="/opt/$$x/chaotic"' in unit


def test_several_profiles_do_not_stop_the_timer(monkeypatch):
    """`system` acts on this machine, so it never asks which profile."""
    from cli import config, main
    config.set_profile(None)  # another test may have left one
    monkeypatch.setattr("cli.config.list_profiles", lambda: ["one", "two"])
    monkeypatch.delenv("CHAOTIC_PROFILE", raising=False)
    result = CliRunner().invoke(main.cli, ["system", "auto-upgrade", "status"])
    assert result.exit_code == 0, result.output
    assert CliRunner().invoke(main.cli, ["issue", "list"]).exit_code == 1

    # These write a profile's config at the end, so they ask before they act.
    monkeypatch.setattr(system, "is_server_installed", lambda: True)
    with patch.object(system, "save_server_json") as save:
        for command in (["reconfigure", "--port", "9999", "--yes"], ["install", "--yes"]):
            result = CliRunner().invoke(main.cli, ["system", *command])
            assert result.exit_code == 1 and "profile" in result.output.lower(), result.output
    save.assert_not_called()
