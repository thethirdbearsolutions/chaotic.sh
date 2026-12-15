"""One `chaotic system upgrade` at a time (CHT-1977, CHT-2056).

Two runs share the server checkout, the database backup and the staging
checkout. Each holds UPGRADE_LOCK from before it fetches until it exits;
a second run is refused before it prepares, stops or changes anything.
"""
import fcntl
import os
import subprocess
import sys
import textwrap
from unittest.mock import MagicMock, patch

import pytest
from click.testing import CliRunner

from cli import system
from cli.system import PreparedRelease

from test_upgrade_staging import _flat, _upgrade


def _lock_free() -> bool:
    """Could another holder take it now? A second open file description
    conflicts with ours even in this process."""
    fd = os.open(system.UPGRADE_LOCK, os.O_RDWR | os.O_CREAT, 0o600)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        return False
    finally:
        os.close(fd)
    return True


@pytest.fixture
def other_upgrade():
    """Another process holding the lock as a running upgrade would."""
    script = textwrap.dedent("""
        import fcntl, os, sys, time
        fd = os.open(sys.argv[1], os.O_RDWR | os.O_CREAT, 0o600)
        fcntl.flock(fd, fcntl.LOCK_EX)
        os.ftruncate(fd, 0)
        os.write(fd, f"{os.getpid()} upgrade\\n".encode())
        print("held", flush=True)
        time.sleep(60)
    """)
    proc = subprocess.Popen([sys.executable, "-c", script, str(system.UPGRADE_LOCK)],
                            stdout=subprocess.PIPE, text=True)
    try:
        assert proc.stdout.readline().strip() == "held"
        yield proc
    finally:
        proc.kill()
        proc.wait()


class TestSecondUpgradeIsRefused:
    def test_refused_before_anything_happens(self, other_upgrade):
        calls = []
        result, mocks = _upgrade(calls=calls)
        out = _flat(result.output)
        assert result.exit_code == 1, result.output
        assert (f"Another `chaotic system upgrade` is running (pid {other_upgrade.pid}); "
                "wait for it to finish. Nothing was changed.") in out
        assert calls == []  # no prepare, stop, checkout, migrate or start
        mocks["fetch_updates"].assert_not_called()
        mocks["run_command"].assert_not_called()

    def test_runs_once_the_other_has_died(self, other_upgrade):
        other_upgrade.kill()
        other_upgrade.wait()
        result, _ = _upgrade()
        assert result.exit_code == 0, result.output
        assert "Upgraded to" in result.output

    def test_message_without_a_pid(self):
        """The pid is best effort; the refusal is not."""
        system.UPGRADE_LOCK.parent.mkdir(parents=True, exist_ok=True)
        fd = os.open(system.UPGRADE_LOCK, os.O_RDWR | os.O_CREAT, 0o600)
        try:
            fcntl.flock(fd, fcntl.LOCK_EX)
            result, _ = _upgrade()
        finally:
            os.close(fd)
        assert result.exit_code == 1
        assert "Another `chaotic system upgrade` is running; wait for it to finish." in _flat(result.output)


class TestHeldForTheWholeUpgrade:
    def test_held_from_staging_to_the_end_then_released(self):
        seen = {}

        def prepare(target_commit):
            seen["prepare"] = _lock_free()
            return PreparedRelease(True, "dependencies synced", staged=True, bundle=None,
                                   frontend_message="skipped", commit=target_commit)

        def start():
            seen["start"] = _lock_free()
            return True

        result, _ = _upgrade(prepare_release=dict(side_effect=prepare),
                             start_service=dict(side_effect=start))
        assert result.exit_code == 0, result.output
        assert seen == {"prepare": False, "start": False}
        assert system._upgrade_lock_fd is None and _lock_free()
        assert system.UPGRADE_LOCK.read_text() == ""  # no stale pid left behind

    def test_held_on_a_classic_unit_too(self):
        """Not only behind chaotic.socket, as the deploy gate is."""
        assert not system.socket_mode_installed()
        seen = []
        result, _ = _upgrade(stop_service=dict(side_effect=lambda **k: seen.append(_lock_free()) or True))
        assert result.exit_code == 0, result.output
        assert seen == [False]

    def test_released_after_a_failed_prepare(self):
        result, mocks = _upgrade(prepare_release=dict(return_value=PreparedRelease(False, "sync failed")))
        assert result.exit_code == 1
        mocks["stop_service"].assert_not_called()
        assert system._upgrade_lock_fd is None and _lock_free()

    def test_released_after_a_rollback(self):
        result, _ = _upgrade(health_check=dict(return_value=False))
        assert result.exit_code == 1
        assert "Rolling back" in result.output
        assert system._upgrade_lock_fd is None and _lock_free()

    def test_released_after_a_crash(self):
        result, _ = _upgrade(prepare_release=dict(side_effect=RuntimeError("boom")))
        assert isinstance(result.exception, RuntimeError)
        assert system._upgrade_lock_fd is None and _lock_free()

    def test_released_when_already_current(self):
        result, mocks = _upgrade(resolve_commit=dict(return_value="19ae385deployed"),
                                 _installed_cli_is_stale=dict(return_value=False))
        assert result.exit_code == 0, result.output
        assert "Already on the latest version" in result.output
        assert _lock_free()

    def test_children_do_not_inherit_it(self):
        """uv, npm and git run while it is held; one that outlived the CLI
        must not keep every later upgrade out."""
        assert system.hold_upgrade_lock("upgrade")
        child = subprocess.Popen(["sleep", "30"])
        try:
            system.release_upgrade_lock()
            assert _lock_free()
        finally:
            child.kill()
            child.wait()


class TestOtherCommandsWaitTheirTurn:
    def test_reconfigure_is_refused_during_an_upgrade(self, other_upgrade):
        with patch("cli.system.is_server_installed", return_value=True), \
             patch("cli.system.load_server_json", return_value={"port": 24267}), \
             patch("cli.system.write_service_file") as write, \
             patch("cli.system.stop_service") as stop:
            result = CliRunner().invoke(system.system, ["reconfigure", "--port", "24300", "--yes"])
        assert result.exit_code == 1
        assert f"Another `chaotic system upgrade` is running (pid {other_upgrade.pid})" in _flat(result.output)
        write.assert_not_called()
        stop.assert_not_called()

    def test_reconfigure_without_changes_only_reads(self, other_upgrade):
        with patch("cli.system.is_server_installed", return_value=True), \
             patch("cli.system.load_server_json", return_value={"port": 24267}):
            result = CliRunner().invoke(system.system, ["reconfigure"])
        assert result.exit_code == 0, result.output

    def test_restore_is_refused_during_an_upgrade(self, other_upgrade):
        with patch("cli.system.is_server_installed", return_value=True), \
             patch("cli.system.list_backups") as backups, \
             patch("cli.system.restore_backup") as restore:
            result = CliRunner().invoke(system.system, ["backup", "--restore", "latest"])
        assert result.exit_code == 1
        assert "Another `chaotic system upgrade` is running" in _flat(result.output)
        backups.assert_not_called()
        restore.assert_not_called()

    def test_install_is_refused_during_an_upgrade(self, other_upgrade):
        with patch("cli.system.get_os", return_value="linux"), \
             patch("cli.system.is_server_installed", return_value=True), \
             patch("cli.system.check_all_prerequisites") as prereqs, \
             patch("cli.system.run_command", return_value=MagicMock(returncode=0, stdout="")) as run:
            result = CliRunner().invoke(system.system, ["install", "--yes"])
        assert result.exit_code == 1
        assert "Another `chaotic system upgrade` is running" in _flat(result.output)
        prereqs.assert_not_called()
        run.assert_not_called()

    def test_an_upgrade_names_the_command_that_holds_it(self):
        assert system.hold_upgrade_lock("reconfigure")
        # Simulate another process: drop our in-process handle but keep the
        # flock on a separate descriptor.
        fd = system._upgrade_lock_fd
        system._upgrade_lock_fd = None
        try:
            result, _ = _upgrade()
        finally:
            system._upgrade_lock_fd = fd
            system.release_upgrade_lock()
        assert result.exit_code == 1
        assert f"Another `chaotic system reconfigure` is running (pid {os.getpid()})" in _flat(result.output)
