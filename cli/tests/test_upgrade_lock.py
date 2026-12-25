"""One `chaotic system upgrade` at a time (CHT-1977, CHT-2056).

Two runs share the server checkout, the database backup and the staging
checkout. Each holds UPGRADE_LOCK from before it fetches until it exits;
a second run is refused before it prepares, stops or changes anything.
"""
import errno
import fcntl
import os
import signal
import stat
import time
import subprocess
import sys
import textwrap
from unittest.mock import MagicMock, patch

import pytest
from click.testing import CliRunner

from cli import system
from cli.system import PreparedRelease

import test_system_config
from test_upgrade_staging import _flat, _upgrade

# The installed-server fixture of the config tests, for config set/unset/adopt.
server = test_system_config.server


def _lock_free() -> bool:
    """Could another holder take it now? A second open file description
    conflicts with ours even in this process."""
    fd = os.open(system.UPGRADE_LOCK, os.O_RDONLY | os.O_CREAT, 0o600)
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
        os.write(fd, f"{os.getpid()}\\nupgrade\\n".encode())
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
        assert f"Another `chaotic system upgrade` is running (pid {other_upgrade.pid})." in out
        assert f"answer it or stop it (`ps -p {other_upgrade.pid}`)" in out
        assert "The lock clears when that process exits; do not delete" in out
        assert out.rstrip().endswith("Nothing was changed.")
        assert calls == []  # no prepare, stop, checkout, migrate or start
        mocks["fetch_updates"].assert_not_called()
        mocks["run_command"].assert_not_called()

    def test_runs_once_the_other_has_died(self, other_upgrade):
        other_upgrade.kill()
        other_upgrade.wait()
        result, _ = _upgrade()
        assert result.exit_code == 0, result.output
        assert "Upgraded to" in result.output

    def test_an_unnamed_holder_is_not_called_an_upgrade(self, monkeypatch):
        """The pid and name are best effort; the refusal is not. An empty
        file is read again a few times, then the holder stays unnamed."""
        monkeypatch.setattr(system, "_UPGRADE_LOCK_REREAD_DELAY", 0.01)
        reads = []
        real_read = system._upgrade_lock_holder
        monkeypatch.setattr(system, "_upgrade_lock_holder", lambda: reads.append(1) or real_read())
        system.UPGRADE_LOCK.parent.mkdir(parents=True, exist_ok=True)
        fd = os.open(system.UPGRADE_LOCK, os.O_RDWR | os.O_CREAT, 0o600)
        try:
            fcntl.flock(fd, fcntl.LOCK_EX)
            result, _ = _upgrade()
        finally:
            os.close(fd)
        assert result.exit_code == 1
        out = _flat(result.output)
        assert "Another `chaotic system` command holds the upgrade lock." in out
        assert "Wait for it to finish, or stop it." in out
        assert len(reads) == 1 + system._UPGRADE_LOCK_REREADS

    def test_a_holder_that_names_itself_while_we_look_is_named(self, monkeypatch):
        """Between the holder's flock and its pid line, the file is empty."""
        monkeypatch.setattr(system, "_process_exists", lambda pid: True)
        system.UPGRADE_LOCK.parent.mkdir(parents=True, exist_ok=True)
        fd = os.open(system.UPGRADE_LOCK, os.O_RDWR | os.O_CREAT, 0o600)
        fcntl.flock(fd, fcntl.LOCK_EX)
        monkeypatch.setattr(system.time, "sleep",
                            lambda _s: os.pwrite(fd, b"4242\nconfig set\n", 0))
        try:
            result, _ = _upgrade()
        finally:
            os.close(fd)
        out = _flat(result.output)
        assert "Another `chaotic system config set` is running (pid 4242)." in out
        assert "Wait for it to finish, or stop it (`ps -p 4242`)." in out
        assert "prompt" not in out

    def test_a_lock_freed_while_we_look_is_taken(self, monkeypatch):
        system.UPGRADE_LOCK.parent.mkdir(parents=True, exist_ok=True)
        fd = os.open(system.UPGRADE_LOCK, os.O_RDWR | os.O_CREAT, 0o600)
        fcntl.flock(fd, fcntl.LOCK_EX)
        closed = []
        monkeypatch.setattr(system.time, "sleep", lambda _s: closed or (os.close(fd), closed.append(1)))
        result, _ = _upgrade()
        assert result.exit_code == 0, result.output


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
        """Only the children handed it on purpose (run_command's own-group
        work) hold it; anything else this process starts does not, even
        with close_fds=False, so the descriptor's O_CLOEXEC is what counts."""
        assert system.hold_upgrade_lock("upgrade")
        child = subprocess.Popen(["sleep", "30"], close_fds=False)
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


class TestADeletedLockFile:
    def test_a_run_after_the_file_was_deleted_still_excludes(self, tmp_path):
        """Deleting the file under a holder used to let the next run lock a
        fresh one; now each run holds only the file the path names."""
        assert system.hold_upgrade_lock("upgrade")
        system.UPGRADE_LOCK.unlink()
        # The holder lost its claim on the path; a newcomer takes the new
        # file, and a third run is refused by it.
        first = system._upgrade_lock_fd
        system._upgrade_lock_fd = None
        try:
            assert system.hold_upgrade_lock("upgrade")
            second = system._upgrade_lock_fd
            system._upgrade_lock_fd = None
            try:
                assert not system.hold_upgrade_lock("upgrade")
            finally:
                system._upgrade_lock_fd = second
                system.release_upgrade_lock()
        finally:
            os.close(first)

    def test_a_file_replaced_between_open_and_flock_is_reopened(self, monkeypatch):
        """The race: we open the old file, someone deletes it and a second
        run creates and locks a new one, then our flock succeeds on the
        orphan. We must notice and contend for the new file instead."""
        system.UPGRADE_LOCK.parent.mkdir(parents=True, exist_ok=True)
        system.UPGRADE_LOCK.write_text("")
        real_open = system._open_upgrade_lock
        other = {}

        def open_then_replace():
            fd = real_open()
            if not other:
                system.UPGRADE_LOCK.unlink()
                other["fd"] = os.open(system.UPGRADE_LOCK, os.O_RDWR | os.O_CREAT, 0o600)
                fcntl.flock(other["fd"], fcntl.LOCK_EX)
            return fd

        monkeypatch.setattr(system, "_open_upgrade_lock", open_then_replace)
        try:
            assert not system.hold_upgrade_lock("upgrade")
        finally:
            os.close(other["fd"])
        assert system._upgrade_lock_fd is None

    def test_gives_up_if_the_file_keeps_vanishing(self, monkeypatch):
        real_open = system._open_upgrade_lock

        def open_then_delete():
            fd = real_open()
            system.UPGRADE_LOCK.unlink()
            return fd

        monkeypatch.setattr(system, "_open_upgrade_lock", open_then_delete)
        result, mocks = _upgrade()
        assert result.exit_code == 1
        assert "kept being deleted or replaced" in _flat(result.output)
        mocks["fetch_updates"].assert_not_called()
        assert system._upgrade_lock_fd is None


class TestAnUnopenableLockFile:
    def test_a_directory_in_its_place(self):
        system.UPGRADE_LOCK.mkdir(parents=True)
        result, mocks = _upgrade()
        out = _flat(result.output)
        assert result.exit_code == 1
        assert result.exception is None or isinstance(result.exception, SystemExit)
        assert f"Cannot open the upgrade lock {system.UPGRADE_LOCK}" in out
        assert "Nothing was changed." in out
        mocks["fetch_updates"].assert_not_called()

    def test_a_file_this_user_cannot_open_names_its_owner(self, monkeypatch):
        system.UPGRADE_LOCK.parent.mkdir(parents=True, exist_ok=True)
        system.UPGRADE_LOCK.write_text("")
        real_open = os.open

        def denied(path, *a, **k):
            if str(path) == str(system.UPGRADE_LOCK):
                raise PermissionError(13, "Permission denied")
            return real_open(path, *a, **k)

        monkeypatch.setattr(system.os, "open", denied)
        result, _ = _upgrade()
        out = _flat(result.output)
        assert result.exit_code == 1 and isinstance(result.exception, SystemExit)
        assert "Permission denied" in out and "(owned by " in out


class TestArgumentsAreCheckedFirst:
    def test_upgrade_reports_a_bad_version_not_the_lock(self, other_upgrade):
        result, _ = _upgrade("--version", "bad;ref", validate_git_ref=dict(return_value=False))
        assert result.exit_code == 1
        assert "Invalid version" in result.output and "Another" not in result.output

    def test_reconfigure_reports_a_bad_port_not_the_lock(self, other_upgrade):
        with patch("cli.system.is_server_installed", return_value=True):
            result = CliRunner().invoke(system.system, ["reconfigure", "--port", "80", "--yes"])
        assert result.exit_code == 1
        assert "Invalid port" in result.output and "Another" not in result.output

    def test_reconfigure_reports_a_bad_host_not_the_lock(self, other_upgrade):
        with patch("cli.system.is_server_installed", return_value=True):
            result = CliRunner().invoke(system.system, ["reconfigure", "--host", "bad host!", "--yes"])
        assert result.exit_code == 1
        assert "Invalid host" in result.output and "Another" not in result.output


class TestHolderLabel:
    def test_a_restore_is_named_in_full(self):
        assert system.hold_upgrade_lock("backup --restore")
        assert system._upgrade_lock_holder() == (str(os.getpid()), "backup --restore")
        fd, system._upgrade_lock_fd = system._upgrade_lock_fd, None
        try:
            result, _ = _upgrade()
        finally:
            system._upgrade_lock_fd = fd
            system.release_upgrade_lock()
        assert "Another `chaotic system backup --restore` is running" in _flat(result.output)

    @pytest.mark.parametrize("content,expected", [
        ("", (None, None)),
        ("12x\nupgrade\n", (None, "upgrade")),
        ("42\nrm -rf\n", ("42", None)),
        ("42 upgrade\n", (None, None)),  # the first version's one-line form
        ("42\nback\n", ("42", None)),  # never a prefix of a real label
    ])
    def test_only_a_known_label_and_a_numeric_pid_are_read(self, content, expected):
        system.UPGRADE_LOCK.parent.mkdir(parents=True, exist_ok=True)
        system.UPGRADE_LOCK.write_text(content)
        assert system._upgrade_lock_holder() == expected

    def test_an_undecodable_file_is_ignored(self):
        system.UPGRADE_LOCK.parent.mkdir(parents=True, exist_ok=True)
        system.UPGRADE_LOCK.write_bytes(b"\xff\xfe\n")
        assert system._upgrade_lock_holder() == (None, None)

    def test_unknown_labels_are_a_programming_error(self):
        with pytest.raises(ValueError):
            system.hold_upgrade_lock("whatever")


class TestConfigChangesWaitTheirTurn:
    @pytest.mark.parametrize("args", [
        ("set", "APP_BASE_URL", "https://chaotic.example.com"),
        ("unset", "APP_BASE_URL"),
        ("adopt",),
    ])
    def test_refused_during_an_upgrade(self, server, other_upgrade, args):
        server.write(settings={"APP_BASE_URL": "https://old.example.com"})
        before_json, before_unit = server.json.read_text(), server.unit.read_text()
        result = server.invoke(*args)
        assert result.exit_code == 1, result.output
        assert f"Another `chaotic system upgrade` is running (pid {other_upgrade.pid})." in result.output
        assert server.json.read_text() == before_json
        assert server.unit.read_text() == before_unit

    def test_set_holds_it_while_writing_and_releases_it(self, server):
        seen = []
        real = system._apply_settings

        def apply(*a, **k):
            seen.append(_lock_free())
            return real(*a, **k)

        with patch("cli.system._apply_settings", side_effect=apply):
            result = server.invoke("set", "APP_BASE_URL", "https://chaotic.example.com")
        assert result.exit_code == 0, result.output
        assert seen == [False]
        assert _lock_free()
        assert system._upgrade_lock_holder() == (None, None)

    def test_read_only_config_commands_do_not_take_it(self, server, other_upgrade):
        for args in (("list",), ("get", "APP_BASE_URL"), ("check",)):
            result = server.invoke(*args)
            assert "Another" not in result.output, args


_HOLDER_WITH_A_CHILD = textwrap.dedent("""
    import signal, subprocess, sys, time
    from pathlib import Path
    from cli import system
    lock, child_pid, caught = (Path(a) for a in sys.argv[1:4])
    signal.signal(signal.SIGINT, signal.default_int_handler)  # a shell's `&` passes it on ignored

    class Popen(subprocess.Popen):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, **kwargs)
            # On a busy machine the child can be well under way before we are.
            time.sleep(float(sys.argv[4]))
    subprocess.Popen = Popen

    system.UPGRADE_LOCK = lock
    assert system.hold_upgrade_lock("upgrade")
    try:
        # As the migrate or `npm ci` runs: its own session, the lock handed on.
        system.run_command(["sh", "-c", f"echo $$ > {child_pid}.tmp && mv {child_pid}.tmp {child_pid}; "
                                        "exec sleep 60"], own_group=True, timeout=None)
    except KeyboardInterrupt as e:
        caught.write_text(type(e).__name__)
        raise
""")


def _wait_for(predicate, timeout=10.0):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if predicate():
            return True
        time.sleep(0.02)
    return False


def _alive(pid: int) -> bool:
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    return True


@pytest.fixture
def holder_with_a_child(tmp_path, request):
    """A CLI process holding the lock while a child of run_command(own_group)
    works. Yields (cli process, the child's pid). Its parameter: how long
    after the child starts the CLI gets to run again."""
    child_file, caught = tmp_path / "child.pid", tmp_path / "caught"
    proc = subprocess.Popen([sys.executable, "-c", _HOLDER_WITH_A_CHILD, str(system.UPGRADE_LOCK),
                             str(child_file), str(caught), str(getattr(request, "param", 0))],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    child = None
    try:
        assert _wait_for(child_file.exists), "the child never started"
        child = int(child_file.read_text())
        proc.caught = caught
        yield proc, child
    finally:
        proc.kill()
        proc.wait()
        if child and _alive(child):
            os.kill(child, signal.SIGKILL)


class TestTheLockOutlivesNoWork:
    @pytest.mark.parametrize("holder_with_a_child", [0, 1], indirect=True, ids=["", "caught-while-starting-it"])
    @pytest.mark.parametrize("signum", [signal.SIGINT, signal.SIGHUP, signal.SIGTERM])
    def test_a_hangup_or_term_stops_the_children_then_frees_it(self, holder_with_a_child, signum):
        """An ssh session dropping used to kill only the CLI: the lock went
        with it while the migrate went on writing. So did a signal between
        the child's start and the `try` that stops it (CHT-2667)."""
        proc, child = holder_with_a_child
        assert not _lock_free()
        proc.send_signal(signum)
        proc.wait(timeout=60)
        assert proc.caught.read_text() == ("KeyboardInterrupt" if signum == signal.SIGINT else "_HangupOrTerminate")
        assert _wait_for(lambda: not _alive(child))
        assert _lock_free()

    def test_one_signal_while_handlers_are_put_back_loses_no_other(self, monkeypatch):
        """Ctrl-C between two of them raised out of the loop, and a hangup or
        a stop did nothing from then on."""
        def handlers():
            return [signal.getsignal(s) for s in (signal.SIGINT, signal.SIGHUP, signal.SIGTERM)]

        assert system.hold_upgrade_lock("upgrade")
        try:
            before, real = handlers(), signal.signal

            def interrupted(signum, handler):
                was = real(signum, handler)
                signal.raise_signal(signal.SIGINT)  # to this thread: another would take it at once
                return was

            with pytest.raises(KeyboardInterrupt), system._signals_held():
                monkeypatch.setattr(signal, "signal", interrupted)
            monkeypatch.undo()
            assert handlers() == before
        finally:
            system.release_upgrade_lock()

    def test_a_cli_killed_outright_leaves_it_held_until_the_child_ends(self, holder_with_a_child):
        proc, child = holder_with_a_child
        proc.kill()
        proc.wait()
        assert _alive(child)
        assert not _lock_free()  # the next upgrade must not start beside it
        os.kill(child, signal.SIGKILL)
        assert _wait_for(_lock_free)

    def test_signals_are_turned_back_after_release(self):
        before = signal.getsignal(signal.SIGTERM), signal.getsignal(signal.SIGHUP)
        assert system.hold_upgrade_lock("upgrade")
        assert signal.getsignal(signal.SIGTERM) is system._upgrade_lock_signal
        system.release_upgrade_lock()
        assert (signal.getsignal(signal.SIGTERM), signal.getsignal(signal.SIGHUP)) == before

    def test_a_term_mid_upgrade_rolls_back_like_ctrl_c(self):
        """In-process: the migrate is interrupted, so the upgrade rolls back."""
        def migrate(**_k):
            os.kill(os.getpid(), signal.SIGTERM)
            time.sleep(1)  # the handler raises before this returns
            return True, "ok"

        result, mocks = _upgrade(run_migrations=dict(side_effect=migrate))
        assert result.exit_code == 130, result.output
        assert "Rolling back" in result.output
        assert _lock_free()


class TestHonestErrors:
    def test_a_flock_failure_other_than_held_is_not_called_held(self, monkeypatch):
        def no_locks(fd, op):
            raise OSError(errno.ENOLCK, "No locks available")

        monkeypatch.setattr(fcntl, "flock", no_locks)
        result, mocks = _upgrade()
        out = _flat(result.output)
        assert result.exit_code == 1
        assert f"Cannot lock the upgrade lock {system.UPGRADE_LOCK}" in out
        assert "No locks available (ENOLCK)" in out
        assert "Another" not in out
        mocks["fetch_updates"].assert_not_called()

    def test_a_file_left_by_another_user_is_locked_read_only(self, monkeypatch):
        """A `sudo` run leaves it root-owned: flock still works read-only."""
        system.UPGRADE_LOCK.parent.mkdir(parents=True, exist_ok=True)
        system.UPGRADE_LOCK.write_text("")
        real_open = os.open

        def no_write(path, flags, *a, **k):
            if str(path) == str(system.UPGRADE_LOCK) and flags & os.O_RDWR:
                raise PermissionError(errno.EACCES, "Permission denied")
            return real_open(path, flags, *a, **k)

        monkeypatch.setattr(system.os, "open", no_write)
        assert system.hold_upgrade_lock("upgrade")
        try:
            assert not _lock_free()
            assert system.UPGRADE_LOCK.read_text() == ""  # no pid line, nothing else lost
        finally:
            system.release_upgrade_lock()
        assert _lock_free()

    def test_created_readable_by_others(self):
        assert system.hold_upgrade_lock("upgrade")
        system.release_upgrade_lock()
        umask = os.umask(0)
        os.umask(umask)
        assert stat.S_IMODE(system.UPGRADE_LOCK.stat().st_mode) == 0o644 & ~umask


class TestStartStopAndBackupWaitTheirTurn:
    def _invoke(self, *args):
        with patch("cli.system.is_server_installed", return_value=True), \
             patch("cli.system.is_service_running", return_value=False), \
             patch("cli.system._socket_active", return_value=False), \
             patch("cli.system.is_port_in_use", return_value=False), \
             patch("cli.system.load_server_json", return_value={"port": 24267}), \
             patch("cli.system.list_backups", return_value=[]), \
             patch("cli.system.health_check", return_value=True), \
             patch("cli.system.start_service") as start, \
             patch("cli.system.stop_service") as stop, \
             patch("cli.system.create_backup") as backup:
            result = CliRunner().invoke(system.system, list(args))
        return result, start, stop, backup

    @pytest.mark.parametrize("args,label", [
        (("start",), "start"), (("stop",), "stop"), (("backup",), "backup"),
    ])
    def test_refused_during_an_upgrade(self, other_upgrade, args, label):
        result, start, stop, backup = self._invoke(*args)
        assert result.exit_code == 1
        assert f"Another `chaotic system upgrade` is running (pid {other_upgrade.pid})." in _flat(result.output)
        start.assert_not_called()
        stop.assert_not_called()
        backup.assert_not_called()

    def test_backup_list_is_not(self, other_upgrade):
        result, *_ = self._invoke("backup", "--list")
        assert result.exit_code == 0, result.output
        assert "Another" not in result.output

    def test_start_takes_it_and_lets_go(self):
        result, start, *_ = self._invoke("start")
        start.assert_called_once()
        assert system._upgrade_lock_fd is None and _lock_free()

    def test_an_upgrade_is_refused_while_a_start_holds_it(self):
        assert system.hold_upgrade_lock("start")
        fd, system._upgrade_lock_fd = system._upgrade_lock_fd, None
        try:
            result, _ = _upgrade()
        finally:
            system._upgrade_lock_fd = fd
            system.release_upgrade_lock()
        out = _flat(result.output)
        assert f"Another `chaotic system start` is running (pid {os.getpid()})." in out
        assert f"Wait for it to finish, or stop it (`ps -p {os.getpid()}`)." in out


class TestInstallChecksConfigFirst:
    def test_a_bad_config_is_reported_not_the_lock(self, other_upgrade):
        with patch("cli.system.get_os", return_value="linux"), \
             patch("cli.system.is_server_installed", return_value=False):
            result = CliRunner().invoke(system.system, ["install", "--yes", "--config", "no-equals-sign"])
        assert result.exit_code == 1
        assert "expected NAME=VALUE" in _flat(result.output)
        assert "Another" not in result.output
