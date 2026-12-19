"""Tests for `chaotic system reconfigure`'s failed-restart recovery hint (CHT-1221).

`system_reconfigure()` used to print the revert instructions as a plain
string missing the `f` prefix: `"...--host {current_host}..."` rendered
the literal placeholder text instead of the previous host/port -- on
exactly the failure path (restart-after-reconfigure fails) where the
operator most needs a working command to recover.
"""
from unittest.mock import patch, MagicMock

from click.testing import CliRunner

from cli.main import cli


def _reconfigure_patches(**overrides):
    patches = dict(
        is_server_installed=MagicMock(return_value=True),
        load_server_json=MagicMock(return_value={
            "host": "127.0.0.1",
            "port": 24267,
            "secret_key": "existing-secret",
        }),
        validate_host=MagicMock(return_value=True),
        validate_port=MagicMock(return_value=True),
        save_server_json=MagicMock(),
        write_service_file=MagicMock(return_value="/tmp/chaotic-service"),
        is_service_running=MagicMock(return_value=True),
        stop_service=MagicMock(return_value=True),
        wait_for_service_stop=MagicMock(return_value=True),
        wait_for_service_settled=MagicMock(return_value="inactive"),
        start_service=MagicMock(return_value=False),
        set_api_url=MagicMock(),
    )
    patches.update(overrides)
    return patches


class TestReconfigureRevertHint:
    """The revert-instructions line must interpolate the actual old values."""

    def test_failed_restart_prints_interpolated_revert_command(self):
        """Regression: the message used to print literal `{current_host}` /
        `{current_port}` placeholders instead of the real previous values."""
        patches = _reconfigure_patches()
        with patch.multiple("cli.system", **patches):
            runner = CliRunner()
            result = runner.invoke(
                cli, ["system", "reconfigure", "--port", "9999", "--yes"]
            )

        assert result.exit_code == 1, result.output
        assert "Failed to restart server." in result.output
        assert (
            "Run 'chaotic system reconfigure --host 127.0.0.1 --port 24267' "
            "and then 'chaotic system start' to revert."
            in " ".join(result.output.split())
        )
        # The literal, un-interpolated placeholder must never appear.
        assert "{current_host}" not in result.output
        assert "{current_port}" not in result.output


# --- Rollback on a failed restart (CHT-773) --------------------------------

import json as _json

import pytest

from cli import system
from cli.system import SYSTEMD_SERVICE, SYSTEMD_SOCKET, generate_systemd_service, generate_systemd_socket

SECRET = "s3cr3t-0123456789abcdef"  # gitleaks:allow (test fixture)


@pytest.fixture
def installed(tmp_path, monkeypatch):
    """A Linux install in socket mode on 127.0.0.1:24267, its files under
    tmp_path, every systemctl call recorded and succeeding."""
    unit_dir = tmp_path / "systemd-user"
    unit_dir.mkdir()
    monkeypatch.setattr(system, "get_os", lambda: "linux")
    monkeypatch.setattr(system, "socket_activation_supported", lambda: True)
    monkeypatch.setattr(system, "get_systemd_user_dir", lambda: unit_dir)
    monkeypatch.setattr(system, "get_socket_file_path", lambda: unit_dir / SYSTEMD_SOCKET)
    monkeypatch.setattr(system, "get_service_file_path", lambda: unit_dir / SYSTEMD_SERVICE)
    monkeypatch.setattr(system, "SERVICE_BACKUP_DIR", tmp_path / "service-backups")
    monkeypatch.setattr(system, "run_command", MagicMock(return_value=MagicMock(returncode=0, stdout="")))
    service = generate_systemd_service(24267, SECRET, "127.0.0.1", socket=True)
    sock = generate_systemd_socket(24267, "127.0.0.1")
    (unit_dir / SYSTEMD_SERVICE).write_text(service)
    (unit_dir / SYSTEMD_SOCKET).write_text(sock)
    server_json = tmp_path / "server.json"
    info = {"host": "127.0.0.1", "port": 24267, "secret_key": SECRET, "settings": {}}
    server_json.write_text(_json.dumps(info))
    monkeypatch.setattr(system, "load_server_json", lambda: _json.loads(server_json.read_text()))
    monkeypatch.setattr(system, "save_server_json", lambda d: server_json.write_text(_json.dumps(d)))
    monkeypatch.setattr(system, "is_server_installed", lambda: True)
    monkeypatch.setattr(system, "is_service_running", lambda: True)
    # The service is running, so whether the socket listens matters only
    # after the stop: there, by default, it does not.
    monkeypatch.setattr(system, "_socket_active", lambda: False)
    monkeypatch.setattr(system, "is_port_in_use", lambda *a, **k: False)
    monkeypatch.setattr(system, "stop_service", lambda *a, **k: True)
    monkeypatch.setattr(system, "wait_for_service_stop", lambda *a, **k: True)
    monkeypatch.setattr(system, "wait_for_service_settled", lambda *a, **k: "inactive")
    monkeypatch.setattr(system, "service_state", lambda: "failed")
    monkeypatch.setattr(system, "set_api_url", MagicMock())
    return unit_dir, server_json, info, service, sock


def _reconfigure(args):
    return CliRunner().invoke(system.system, ["reconfigure", *args, "--yes"])


class TestReconfigureRollback:

    def test_failed_start_restores_every_file_and_restarts(self, installed, monkeypatch):
        unit_dir, server_json, info, service, sock = installed
        starts = iter([False, True])
        health = MagicMock(return_value=True)
        monkeypatch.setattr(system, "start_service", lambda: next(starts))
        monkeypatch.setattr(system, "health_check", health)

        result = _reconfigure(["--port", "24300"])

        assert result.exit_code == 1, result.output
        assert _json.loads(server_json.read_text()) == info
        assert (unit_dir / SYSTEMD_SERVICE).read_text() == service
        assert (unit_dir / SYSTEMD_SOCKET).read_text() == sock
        health.assert_called_once_with(24267, host="127.0.0.1")
        out = " ".join(result.output.split())
        assert "Failed to restart server." in out
        assert "Reconfigure rolled back: the server runs on http://localhost:24267 as before." in out
        system.set_api_url.assert_not_called()

    def test_a_socket_the_rewrite_removed_comes_back(self, installed, monkeypatch):
        unit_dir, server_json, info, service, sock = installed
        starts = iter([False, True])
        monkeypatch.setattr(system, "start_service", lambda: next(starts))
        monkeypatch.setattr(system, "health_check", lambda *a, **k: True)
        monkeypatch.setattr(system, "validate_host", lambda h: True)

        # A name: no socket. --force, since the classic unit drops the
        # socket-mode lines reconfigure otherwise refuses to lose.
        result = _reconfigure(["--host", "chaotic.internal", "--force"])

        assert result.exit_code == 1, result.output
        assert "Reconfigure rolled back" in " ".join(result.output.split())
        assert (unit_dir / SYSTEMD_SOCKET).read_text() == sock
        assert (unit_dir / SYSTEMD_SERVICE).read_text() == service

    def test_a_socket_the_rewrite_created_is_removed(self, installed, monkeypatch):
        unit_dir, server_json, info, service, sock = installed
        classic = generate_systemd_service(24267, SECRET, "localhost", socket=False)
        (unit_dir / SYSTEMD_SERVICE).write_text(classic)
        (unit_dir / SYSTEMD_SOCKET).unlink()
        server_json.write_text(_json.dumps({**info, "host": "localhost"}))
        starts = iter([False, True])
        monkeypatch.setattr(system, "start_service", lambda: next(starts))
        monkeypatch.setattr(system, "health_check", lambda *a, **k: True)

        result = _reconfigure(["--host", "127.0.0.1"])  # an address: socket mode

        assert result.exit_code == 1, result.output
        assert not (unit_dir / SYSTEMD_SOCKET).exists()
        assert (unit_dir / SYSTEMD_SERVICE).read_text() == classic
        assert _json.loads(server_json.read_text())["host"] == "localhost"

    def test_old_config_failing_too_is_said(self, installed, monkeypatch):
        unit_dir, server_json, info, service, sock = installed
        monkeypatch.setattr(system, "start_service", lambda: False)

        result = _reconfigure(["--port", "24300"])

        assert result.exit_code == 1
        out = " ".join(result.output.split())
        assert "Restored server.json, the service file and chaotic.socket as they were." in out
        assert "did not start under the previous configuration either" in out
        assert _json.loads(server_json.read_text()) == info

    def test_no_previous_service_file_falls_back_to_the_hint(self, installed, monkeypatch):
        unit_dir, server_json, info, service, sock = installed
        monkeypatch.setattr(system, "_current_service_file", lambda: (unit_dir / SYSTEMD_SERVICE, None, None))
        start = MagicMock(return_value=False)
        monkeypatch.setattr(system, "start_service", start)

        result = _reconfigure(["--port", "24300"])

        assert result.exit_code == 1
        assert start.call_count == 1  # nothing started after the failure
        out = " ".join(result.output.split())
        assert "No previous service file to go back to" in out
        assert "Run 'chaotic system reconfigure --host 127.0.0.1 --port 24267' and then 'chaotic system start' to revert." in out
        assert "The server is DOWN." in out
        assert _json.loads(server_json.read_text())["port"] == 24300  # untouched, as said

    def test_a_start_that_never_answers_is_rolled_back(self, installed, monkeypatch):
        unit_dir, server_json, info, service, sock = installed
        monkeypatch.setattr(system, "start_service", lambda: True)
        answers = iter([False, True])  # new port silent, old port back
        monkeypatch.setattr(system, "health_check", lambda *a, **k: next(answers))
        stops = []
        monkeypatch.setattr(system, "stop_service", lambda *a, **k: stops.append(1) or True)

        result = _reconfigure(["--port", "24300"])

        assert result.exit_code == 1, result.output
        out = " ".join(result.output.split())
        assert "is not answering on http://localhost:24300" in out
        assert "Reconfigure rolled back" in out
        assert len(stops) == 2  # the restart's stop, then the silent server's
        assert _json.loads(server_json.read_text()) == info
        assert (unit_dir / SYSTEMD_SERVICE).read_text() == service
        system.set_api_url.assert_not_called()

    def test_a_slow_start_gets_a_second_window(self, installed, monkeypatch):
        unit_dir, server_json, info, service, sock = installed
        monkeypatch.setattr(system, "start_service", lambda: True)
        answers = iter([False, True])
        monkeypatch.setattr(system, "health_check", lambda *a, **k: next(answers))
        monkeypatch.setattr(system, "service_state", lambda: "active")

        result = _reconfigure(["--port", "24300"])

        assert result.exit_code == 0, result.output
        assert "waiting longer" in result.output
        assert _json.loads(server_json.read_text())["port"] == 24300

    def test_a_crash_loop_that_reads_active_is_rolled_back(self, installed, monkeypatch):
        """A unit cycling through "active" never answers: after the second
        window it is a failed start, not a slow one (PR #565 re-review)."""
        unit_dir, server_json, info, service, sock = installed
        monkeypatch.setattr(system, "start_service", lambda: True)
        answers = iter([False, False, True])  # new port twice, then the old one
        monkeypatch.setattr(system, "health_check", lambda *a, **k: next(answers))
        monkeypatch.setattr(system, "service_state", lambda: "active")

        result = _reconfigure(["--port", "24300"])

        assert result.exit_code == 1, result.output
        assert "Reconfigure rolled back" in " ".join(result.output.split())
        assert _json.loads(server_json.read_text()) == info
        system.set_api_url.assert_not_called()

    def test_a_socket_still_listening_after_the_stop_restores_nothing(self, installed, monkeypatch):
        unit_dir, server_json, info, service, sock = installed
        monkeypatch.setattr(system, "start_service", lambda: False)
        monkeypatch.setattr(system, "_socket_active", lambda: True)

        result = _reconfigure(["--port", "24300"])

        assert result.exit_code == 1
        assert "chaotic.socket is still listening" in " ".join(result.output.split())
        assert _json.loads(server_json.read_text())["port"] == 24300

    def test_a_stop_that_does_not_settle_restores_nothing(self, installed, monkeypatch):
        unit_dir, server_json, info, service, sock = installed
        starts = MagicMock(return_value=False)
        monkeypatch.setattr(system, "start_service", starts)
        monkeypatch.setattr(system, "wait_for_service_settled", lambda *a, **k: "deactivating")

        result = _reconfigure(["--port", "24300"])

        assert result.exit_code == 1
        out = " ".join(result.output.split())
        assert "did not stop cleanly (service state 'deactivating')" in out
        assert starts.call_count == 1  # no restart after the failure
        assert _json.loads(server_json.read_text())["port"] == 24300  # new files kept, as said

    def test_the_health_check_after_rollback_uses_the_units_address(self, installed, monkeypatch):
        """server.json may disagree with the unit (CHT-1676); the server
        ran where the unit said."""
        unit_dir, server_json, info, service, sock = installed
        server_json.write_text(_json.dumps({**info, "port": 24299}))
        starts = iter([False, True])
        health = MagicMock(return_value=True)
        monkeypatch.setattr(system, "start_service", lambda: next(starts))
        monkeypatch.setattr(system, "health_check", health)

        result = _reconfigure(["--port", "24300"])

        assert result.exit_code == 1, result.output
        health.assert_called_once_with(24267, host="127.0.0.1")


# --- A failed first stop, and the deploy gate (CHT-2159) --------------------

import fcntl
import os


def _running_then(*states):
    """is_service_running: True for the was-running check, then `states`."""
    answers = iter([True, *states])
    return lambda: next(answers, states[-1] if states else True)


@pytest.fixture
def other_holder():
    """Another process's upgrade in its window: a second open file
    description on DEPLOY_GATE with the flock held, as flock(1) would."""
    fds = []

    def take():
        fd = os.open(system.DEPLOY_GATE, os.O_RDWR | os.O_CREAT, 0o600)
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        fds.append(fd)

    yield take
    for fd in fds:
        os.close(fd)


class TestFailedFirstStop:

    def test_a_failed_restart_after_a_half_finished_stop_rolls_back(self, installed, monkeypatch):
        """The stop fails but leaves the server down; the start under the
        new settings fails: the files go back, as after a clean stop."""
        unit_dir, server_json, info, service, sock = installed
        stops = []
        monkeypatch.setattr(system, "stop_service", lambda *a, **k: stops.append(1) or len(stops) > 1)
        monkeypatch.setattr(system, "is_service_running", _running_then(False))
        starts = iter([False, True])
        health = MagicMock(return_value=True)
        monkeypatch.setattr(system, "start_service", lambda: next(starts))
        monkeypatch.setattr(system, "health_check", health)

        result = _reconfigure(["--port", "24300"])

        assert result.exit_code == 1, result.output
        out = " ".join(result.output.split())
        assert "Failed to stop server." in out
        assert "Starting it under the new settings..." in out
        assert "Failed to start the server under the new settings." in out
        assert "Failed to restart server." not in out
        assert "Reconfigure rolled back: the server runs on http://localhost:24267 as before." in out
        assert "CRITICAL" not in out
        assert _json.loads(server_json.read_text()) == info
        assert (unit_dir / SYSTEMD_SERVICE).read_text() == service
        assert (unit_dir / SYSTEMD_SOCKET).read_text() == sock
        health.assert_called_once_with(24267, host="127.0.0.1")
        assert len(stops) == 2  # the failed stop, then the rollback's
        system.set_api_url.assert_not_called()

    def test_a_silent_start_after_a_half_finished_stop_rolls_back(self, installed, monkeypatch):
        unit_dir, server_json, info, service, sock = installed
        stops = []
        monkeypatch.setattr(system, "stop_service", lambda *a, **k: stops.append(1) or len(stops) > 1)
        monkeypatch.setattr(system, "is_service_running", _running_then(False))
        monkeypatch.setattr(system, "start_service", lambda: True)
        answers = iter([False, True])  # new port silent, old port back
        monkeypatch.setattr(system, "health_check", lambda *a, **k: next(answers))

        result = _reconfigure(["--port", "24300"])

        assert result.exit_code == 1, result.output
        assert "Reconfigure rolled back" in " ".join(result.output.split())
        assert _json.loads(server_json.read_text()) == info

    def test_a_half_finished_stop_then_a_good_start_succeeds(self, installed, monkeypatch):
        unit_dir, server_json, info, service, sock = installed
        monkeypatch.setattr(system, "stop_service", lambda *a, **k: False)
        monkeypatch.setattr(system, "is_service_running", _running_then(False))
        monkeypatch.setattr(system, "start_service", lambda: True)
        monkeypatch.setattr(system, "health_check", lambda *a, **k: True)

        result = _reconfigure(["--port", "24300"])

        assert result.exit_code == 0, result.output
        assert _json.loads(server_json.read_text())["port"] == 24300
        system.set_api_url.assert_called_once_with("http://localhost:24300/api")

    def test_a_server_still_running_keeps_the_new_files_and_starts_nothing(self, installed, monkeypatch):
        unit_dir, server_json, info, service, sock = installed
        monkeypatch.setattr(system, "stop_service", lambda *a, **k: False)
        start = MagicMock(return_value=True)
        monkeypatch.setattr(system, "start_service", start)

        result = _reconfigure(["--port", "24300"])

        assert result.exit_code == 1, result.output
        out = " ".join(result.output.split())
        assert "The server is still RUNNING; it was not stopped." in out
        assert "Previous config was: host=127.0.0.1 port=24267" in out
        start.assert_not_called()
        assert _json.loads(server_json.read_text())["port"] == 24300
        assert system._deploy_gate_fd is None and not system.DEPLOY_HOLD.exists()

    def test_a_state_that_cannot_be_read_starts_nothing(self, installed, monkeypatch):
        unit_dir, server_json, info, service, sock = installed
        monkeypatch.setattr(system, "stop_service", lambda *a, **k: False)
        monkeypatch.setattr(system, "is_service_running", _running_then(False))
        monkeypatch.setattr(system, "wait_for_service_settled", lambda *a, **k: "unknown")
        monkeypatch.setattr(system, "service_state", lambda: "unknown")
        start = MagicMock(return_value=True)
        monkeypatch.setattr(system, "start_service", start)

        result = _reconfigure(["--port", "24300"])

        assert result.exit_code == 1, result.output
        assert "Could not confirm the server stopped" in " ".join(result.output.split())
        start.assert_not_called()


class TestReconfigureHoldsTheDeployGate:

    def test_the_gate_is_held_at_every_stop_and_open_at_the_end(self, installed, monkeypatch):
        unit_dir, server_json, info, service, sock = installed
        held_at_stop = []
        monkeypatch.setattr(system, "stop_service",
                            lambda *a, **k: held_at_stop.append(system._deploy_gate_fd is not None) or True)

        def start():
            # Not the real start: the gate is opened by the command's own
            # exit, which a start that raised would also need.
            return next(starts)
        starts = iter([False, True])
        monkeypatch.setattr(system, "start_service", start)
        monkeypatch.setattr(system, "health_check", lambda *a, **k: True)

        result = _reconfigure(["--port", "24300"])

        assert result.exit_code == 1, result.output
        assert held_at_stop == [True, True]
        assert system._deploy_gate_fd is None
        assert not system.DEPLOY_HOLD.exists()

    def test_the_gate_is_taken_again_for_the_rollback(self, installed, monkeypatch):
        """The real start_service opens the gate; the rollback's stop must
        close it again."""
        unit_dir, server_json, info, service, sock = installed
        held_at_stop = []
        monkeypatch.setattr(system, "stop_service",
                            lambda *a, **k: held_at_stop.append(system._deploy_gate_fd is not None) or True)
        results = iter([False, True])

        def start():
            system.release_deploy_gate()
            return next(results)
        monkeypatch.setattr(system, "start_service", start)
        monkeypatch.setattr(system, "health_check", lambda *a, **k: True)

        result = _reconfigure(["--port", "24300"])

        assert result.exit_code == 1, result.output
        assert held_at_stop == [True, True]
        assert system._deploy_gate_fd is None and not system.DEPLOY_HOLD.exists()

    def test_refused_while_an_upgrade_holds_the_gate(self, installed, monkeypatch, other_holder):
        unit_dir, server_json, info, service, sock = installed
        monkeypatch.setattr(system.time, "sleep", lambda s: None)
        other_holder()
        stop = MagicMock(return_value=True)
        monkeypatch.setattr(system, "stop_service", stop)
        start = MagicMock(return_value=True)
        monkeypatch.setattr(system, "start_service", start)

        result = _reconfigure(["--port", "24300"])

        assert result.exit_code == 1, result.output
        out = " ".join(result.output.split())
        assert "Another deploy (upgrade or reconfigure) holds" in out
        assert "Nothing was changed and the server was not stopped." in out
        stop.assert_not_called()
        start.assert_not_called()
        assert _json.loads(server_json.read_text()) == info
        assert (unit_dir / SYSTEMD_SERVICE).read_text() == service
        assert not system.SERVICE_BACKUP_DIR.exists()

    def test_a_stopped_server_does_not_need_the_gate(self, installed, monkeypatch, other_holder):
        unit_dir, server_json, info, service, sock = installed
        other_holder()
        monkeypatch.setattr(system, "is_service_running", lambda: False)

        result = _reconfigure(["--port", "24300"])

        assert result.exit_code == 0, result.output
        assert "skipping restart" in result.output
        assert _json.loads(server_json.read_text())["port"] == 24300

    def test_a_rollback_that_cannot_take_the_gate_restores_nothing(self, installed, monkeypatch, other_holder):
        unit_dir, server_json, info, service, sock = installed
        stops = []
        monkeypatch.setattr(system, "stop_service", lambda *a, **k: stops.append(1) or True)

        def start():
            system.release_deploy_gate()
            other_holder()  # an upgrade slips in once the gate is open
            return False
        monkeypatch.setattr(system, "start_service", start)
        monkeypatch.setattr(system, "is_service_running", _running_then(False))  # the start failed
        monkeypatch.setattr(system.time, "sleep", lambda s: None)

        result = _reconfigure(["--port", "24300"])

        assert result.exit_code == 1, result.output
        out = " ".join(result.output.split())
        assert "Another deploy (upgrade or reconfigure) holds" in out
        assert "so the previous files were not put back" in out
        assert "The server is DOWN." in out
        assert ("run 'chaotic system reconfigure --host 127.0.0.1 --port 24267' "
                "and then 'chaotic system start' to revert") in out
        assert len(stops) == 1  # the rollback stopped nothing
        assert _json.loads(server_json.read_text())["port"] == 24300  # kept, as said

    def test_the_refusal_comes_before_the_prompt(self, installed, monkeypatch, other_holder):
        unit_dir, server_json, info, service, sock = installed
        monkeypatch.setattr(system.time, "sleep", lambda s: None)
        other_holder()

        result = CliRunner().invoke(system.system, ["reconfigure", "--port", "24300"], input="y\n")

        assert result.exit_code == 1, result.output
        assert "Another deploy (upgrade or reconfigure) holds" in result.output
        assert "Apply these changes?" not in result.output
        assert _json.loads(server_json.read_text()) == info

    def test_a_gate_held_for_an_instant_is_waited_for(self, installed, monkeypatch):
        """A socket activation's ExecStartPre passes through the gate; that
        is not a reason to refuse."""
        unit_dir, server_json, info, service, sock = installed
        fd = os.open(system.DEPLOY_GATE, os.O_RDWR | os.O_CREAT, 0o600)
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        sleeps = []

        def sleep(seconds):
            sleeps.append(seconds)
            if len(sleeps) == 3:
                os.close(fd)  # the activation passed through
        monkeypatch.setattr(system.time, "sleep", sleep)
        monkeypatch.setattr(system, "start_service", lambda: True)
        monkeypatch.setattr(system, "health_check", lambda *a, **k: True)

        result = _reconfigure(["--port", "24300"])

        assert result.exit_code == 0, result.output
        assert len(sleeps) == 3
        assert _json.loads(server_json.read_text())["port"] == 24300


class TestGateAfterAFailedFirstStop:
    """_handle_failed_stop opens the gate for its settle; it is closed
    again before the start under the new settings (CHT-2159)."""

    def test_the_gate_is_held_again_before_the_start(self, installed, monkeypatch):
        unit_dir, server_json, info, service, sock = installed
        monkeypatch.setattr(system, "stop_service", lambda *a, **k: False)
        opened_for_settle = []
        monkeypatch.setattr(system, "wait_for_service_settled",
                            lambda *a, **k: opened_for_settle.append(system._deploy_gate_fd is None) or "inactive")
        monkeypatch.setattr(system, "is_service_running", _running_then(False))
        held_at_start = []
        monkeypatch.setattr(system, "start_service",
                            lambda: held_at_start.append(system._deploy_gate_fd is not None) or True)
        monkeypatch.setattr(system, "health_check", lambda *a, **k: True)

        result = _reconfigure(["--port", "24300"])

        assert result.exit_code == 0, result.output
        assert opened_for_settle == [True]
        assert held_at_start == [True]
        assert system._deploy_gate_fd is None and not system.DEPLOY_HOLD.exists()

    def test_another_deploy_taking_the_gate_in_between_starts_nothing(self, installed, monkeypatch,
                                                                      other_holder):
        unit_dir, server_json, info, service, sock = installed
        monkeypatch.setattr(system, "stop_service", lambda *a, **k: False)
        monkeypatch.setattr(system, "wait_for_service_settled",
                            lambda *a, **k: other_holder() or "inactive")
        monkeypatch.setattr(system, "is_service_running", _running_then(False))
        monkeypatch.setattr(system.time, "sleep", lambda s: None)
        start = MagicMock(return_value=True)
        monkeypatch.setattr(system, "start_service", start)

        result = _reconfigure(["--port", "24300"])

        assert result.exit_code == 1, result.output
        out = " ".join(result.output.split())
        assert "Another deploy (upgrade or reconfigure) holds" in out
        assert "The server is DOWN." in out
        assert "and then 'chaotic system start' to revert" in out
        start.assert_not_called()

    def test_a_server_a_request_started_in_between_is_not_restarted(self, installed, monkeypatch):
        unit_dir, server_json, info, service, sock = installed
        monkeypatch.setattr(system, "stop_service", lambda *a, **k: False)
        # Down at the settle, up again once the gate is closed.
        monkeypatch.setattr(system, "is_service_running", _running_then(False, True))
        start = MagicMock(return_value=True)
        monkeypatch.setattr(system, "start_service", start)

        result = _reconfigure(["--port", "24300"])

        assert result.exit_code == 1, result.output
        assert "The server is RUNNING again" in " ".join(result.output.split())
        start.assert_not_called()


@pytest.fixture(autouse=True)
def _no_network(monkeypatch):
    """Nothing here may reach the network: a health check or version probe
    left unmocked would otherwise go out through a proxy. Requests go
    direct (no proxy variables) and any non-loopback connect fails."""
    import socket
    for var in ("HTTPS_PROXY", "https_proxy", "HTTP_PROXY", "http_proxy", "ALL_PROXY", "all_proxy"):
        monkeypatch.delenv(var, raising=False)
    real_connect = socket.socket.connect

    def connect(sock, address):
        host = address[0] if isinstance(address, tuple) else address
        if sock.family in (socket.AF_INET, socket.AF_INET6) and host not in ("127.0.0.1", "::1", "localhost"):
            raise AssertionError(f"test made a network connection to {address!r}")
        return real_connect(sock, address)
    monkeypatch.setattr(socket.socket, "connect", connect)
