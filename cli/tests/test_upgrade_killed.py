"""CHT-2369: an upgrade killed at any point is put right by one more
`chaotic system upgrade`. CHT-2381: a migrate that aborted once it was done."""
import json
import os
import signal
import sqlite3
import subprocess
import sys
import time
from dataclasses import replace
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest

from cli.server_ops import ServerOps
from cli import upgrade
from click.testing import CliRunner

from cli import auto_upgrade, system, upgrade_journal
from cli.upgrade_journal import CHANGING, ROLLED_BACK, ROLLING_BACK, STARTING, Unfinished
from test_service_stop_start import _COMMITS, _flat, _upgrade
from test_upgrade_lock import holder_with_a_child  # noqa: F401

OLD, NEW = _COMMITS
_migrations_at = upgrade_journal.migrations_at
MIGRATIONS = {OLD: {"0001"}, NEW: {"0001", "0002"}}

_GIT_QUERY = system._git_query  # before `_any_ref` replaces it


@pytest.fixture
def database(tmp_path, monkeypatch):
    """The server's database, and a function that says what is applied."""
    path = tmp_path / "chaotic.db"
    connection = sqlite3.connect(path)
    connection.execute("PRAGMA journal_mode=WAL")
    connection.execute("CREATE TABLE oxyde_migrations (name TEXT)")
    connection.commit()
    monkeypatch.setattr(system, "DATABASE_PATH", path)
    monkeypatch.setattr(upgrade_journal, "migrations_at", lambda ops, commit: MIGRATIONS.get(commit))

    def applied(*names):
        connection.execute("DELETE FROM oxyde_migrations")
        connection.executemany("INSERT INTO oxyde_migrations VALUES (?)", [(n,) for n in names])
        connection.commit()

    applied("0001")
    yield applied
    connection.close()


@pytest.fixture
def backup(tmp_path):
    path = tmp_path / "chaotic.db.backup-1"
    connection = sqlite3.connect(path)
    connection.execute("CREATE TABLE oxyde_migrations (name TEXT)")
    connection.close()
    return path


@pytest.fixture(autouse=True)
def _any_ref(monkeypatch):
    monkeypatch.setattr(system, "validate_git_ref", lambda ref: True)
    # Both versions' servers say when they have served (see SAYS_NOTHING).
    monkeypatch.setattr(system, "_git_query", lambda args: subprocess.CompletedProcess(args, 0, "", ""))


def _killed(phase, backup=None, served=False, **more):
    """What a kill in `phase` leaves. `served`: a server has started since."""
    upgrade_journal._write(Unfinished(OLD, NEW, backup, phase, time.time(), **more))
    if not served:
        upgrade_journal.not_served_yet()


# After the stop: nothing has the database open, so a backup may go back.
_STOPPED = {"wait_for_service_settled": dict(return_value="inactive"), "database_in_use": dict(return_value=False)}
_FRESH = Path("/fresh-backup")


def _again(yes=True, **overrides):
    """The next `system upgrade`, on what the kill left, by default with
    the new version checked out and the server down until it is started."""
    started = []
    return _upgrade(args=(), yes=yes, **{
        "create_backup": dict(return_value=_FRESH),
        "cleanup_old_backups": dict(return_value=None),
        "get_current_commit": dict(return_value=NEW),
        "start_service": dict(side_effect=lambda *a, **k: started.append(1) or True),
        "health_check": dict(side_effect=lambda *a, **k: bool(started)),
        **_STOPPED,
        **overrides,
    })


def _checkouts(mocks):
    return [call.args[0] for call in mocks["checkout_version"].call_args_list]


class TestTheJournal:
    def test_is_there_while_the_server_is_being_changed_and_gone_after(self, database, backup):
        seen = []
        note = lambda **k: seen.append(upgrade_journal.read()) or (True, "ok")  # noqa: E731
        result, _ = _upgrade(args=(), create_backup=dict(return_value=backup), cleanup_old_backups=dict(return_value=None),
                             run_migrations=dict(side_effect=note))
        assert result.exit_code == 0, result.output
        assert [(e.from_commit, e.to_commit, e.backup, e.phase) for e in seen] == [(OLD, NEW, backup, CHANGING)]
        assert not system.UPGRADE_JOURNAL.exists()

    def test_is_gone_after_a_complete_rollback(self, database, backup):
        result, m = _upgrade(args=(), create_backup=dict(return_value=backup), cleanup_old_backups=dict(return_value=None),
                             run_migrations=dict(return_value=(False, "no")), **_STOPPED)
        assert result.exit_code == 1
        assert m["checkout_version"].call_args.args == (OLD,)
        assert not system.UPGRADE_JOURNAL.exists()

    def test_stays_after_a_rollback_that_failed(self, database, backup):
        checkouts = iter([(True, None), (False, "disk")])
        result, _ = _upgrade(args=(), create_backup=dict(return_value=backup), cleanup_old_backups=dict(return_value=None),
                             run_migrations=dict(return_value=(False, "no")),
                             checkout_version=dict(side_effect=lambda *a, **k: next(checkouts)))
        assert result.exit_code == 1
        assert upgrade_journal.read().phase == ROLLING_BACK

    def test_nothing_is_changed_when_it_cannot_be_written(self, database, backup):
        with patch.object(upgrade_journal, "_write", side_effect=OSError(28, "No space left on device")):
            result, m = _upgrade(args=(), create_backup=dict(return_value=backup),
                                 cleanup_old_backups=dict(return_value=None))
        assert result.exit_code == 1
        assert "Nothing was changed" in result.output
        m["checkout_version"].assert_not_called()
        m["start_service"].assert_called_once()

    @pytest.mark.parametrize("before", [False, True])
    def test_nor_when_the_mark_cannot(self, database, backup, before):
        """And no journal of an upgrade that did not begin stays behind."""
        if before:
            _killed(ROLLED_BACK, backup)
        with patch.object(upgrade_journal, "not_served_yet", side_effect=OSError(28, "No space left on device")), \
                pytest.raises(OSError):
            upgrade_journal.begin(OLD, "other", backup)
        assert (upgrade_journal.read() and upgrade_journal.read().to_commit) == (NEW if before else None)
        assert not upgrade_journal.not_served_file().exists()

    @pytest.mark.parametrize("content", ["", "{", "[]", '{"from_commit": 1}', json.dumps(
        {"from_commit": "a", "to_commit": "b", "backup": None, "phase": "later", "at": 1})])
    def test_an_unreadable_one_counts_as_none(self, content):
        system.UPGRADE_JOURNAL.write_text(content)
        assert upgrade_journal.read() is None


class TestTheNextUpgradeFinishesIt:
    def test_from_the_checkout_on_without_fetching(self, database, backup):
        database("0001", "0002")
        _killed(CHANGING, backup)
        result, m = _again()
        assert result.exit_code == 0, result.output
        assert "An earlier upgrade" in result.output
        m["fetch_updates"].assert_not_called()
        assert _checkouts(m) == [NEW]
        m["run_migrations"].assert_called_once()
        m["restore_backup"].assert_not_called()
        assert not system.UPGRADE_JOURNAL.exists()

    def test_and_goes_back_to_where_that_one_started_if_it_fails(self, database, backup):
        database("0001", "0002")
        _killed(CHANGING, backup)
        result, m = _again(run_migrations=dict(return_value=(False, "no")))
        assert result.exit_code == 1
        assert _checkouts(m) == [NEW, OLD]
        assert m["restore_backup"].call_args.args[0] == backup  # not the one of the half-migrated database
        assert not system.UPGRADE_JOURNAL.exists()

    def test_interrupted_it_goes_back_the_same_way(self, database, backup):
        database("0001", "0002")
        _killed(CHANGING, backup)
        checkouts = iter([KeyboardInterrupt])

        def checkout(*a, **k):
            for interrupt in checkouts:
                raise interrupt
            return True, None
        result, m = _again(checkout_version=dict(side_effect=checkout))
        assert result.exit_code == 130
        assert m["restore_backup"].call_args.args[0] == backup

    @pytest.mark.parametrize("phase", [STARTING, ROLLING_BACK])
    def test_it_is_over_if_the_new_version_answers(self, database, backup, phase):
        """After a power cut the server starts by itself, and may work."""
        database("0001", "0002")
        _killed(phase, backup, served=True)
        result, m = _again(health_check=dict(return_value=True))
        assert result.exit_code == 0, result.output
        assert "Already on the latest version" in result.output
        m["stop_service"].assert_not_called()
        m["restore_backup"].assert_not_called()
        assert not system.UPGRADE_JOURNAL.exists()

    @pytest.mark.parametrize("phase", [STARTING, ROLLING_BACK, ROLLED_BACK])
    def test_but_not_with_files_of_another_version_in_the_checkout(self, database, backup, monkeypatch, phase):
        """git moves HEAD last: a reset cut short does not show in it."""
        if phase == ROLLING_BACK:  # it works: finished, not undone
            database("0001", "0002")
        _killed(phase, backup)
        monkeypatch.setattr(system, "_git_query", lambda args: subprocess.CompletedProcess(args, 0, " M a.py\n", ""))
        _, m = _again(health_check=dict(return_value=True))
        assert _checkouts(m) == [NEW]

    def test_a_web_app_built_here_is_not_another_version(self, tmp_path, monkeypatch):
        """Every upgrade with npm puts its own build over the committed one."""
        git = ["git", "-c", "user.name=Ada", "-c", "user.email=ada@example.com", "-C", str(tmp_path)]
        subprocess.run(["git", "init", "-q", str(tmp_path)], check=True)
        files = [tmp_path / system.FRONTEND_BUNDLE, tmp_path / system.FRONTEND_BUNDLE.with_name(
            system.FRONTEND_SIDE_BUNDLES[0]), tmp_path / "a.py"]
        for path in files:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text("1")
        subprocess.run([*git, "add", "-A"], check=True)
        subprocess.run([*git, "commit", "-qm", "one"], check=True)
        monkeypatch.setattr(system, "_git_query", lambda args: subprocess.run(
            [*git, *args], capture_output=True, text=True))
        for path in files[:2]:
            path.write_text("2")
        assert upgrade_journal._checkout_is_whole(ServerOps.real())
        files[2].write_text("2")
        assert not upgrade_journal._checkout_is_whole(ServerOps.real())

    def test_nor_while_the_new_version_was_being_put_in_place(self, database, backup):
        """It started by itself, but its web app and service file are old."""
        database("0001", "0002")
        _killed(CHANGING, backup, served=True)
        _, m = _again(health_check=dict(return_value=True))
        assert _checkouts(m) == [NEW]

    def test_one_put_right_by_hand_since_is_left_at_that(self, database, backup):
        """Finishing it would take a newer server back to that version."""
        _killed(CHANGING, backup)
        result, m = _again(get_current_commit=dict(return_value="newer"), resolve_commit=dict(return_value="newer"),
                           health_check=dict(return_value=True))
        assert result.exit_code == 0, result.output
        assert "moved to another version" in _flat(result.output)
        m["checkout_version"].assert_not_called()
        assert not system.UPGRADE_JOURNAL.exists()


class TestARollbackCutShort:
    def test_is_completed_and_the_upgrade_is_not_tried_again(self, database, backup):
        database("0001", "0002")
        _killed(ROLLING_BACK, backup)
        result, m = _again()
        assert result.exit_code == 1  # what was asked for, a newer version, did not happen
        assert _checkouts(m) == [OLD]
        assert m["restore_backup"].call_args.args[0] == backup
        m["run_migrations"].assert_not_called()
        m["start_service"].assert_called()
        assert not system.UPGRADE_JOURNAL.exists()

    def test_even_a_day_later(self, database, backup):
        """Looking at the database must not count as using it."""
        database("0001", "0002")
        _killed(ROLLING_BACK, backup)
        for path in system.DATABASE_PATH.parent.iterdir():
            os.utime(path, (time.time() - 86400,) * 2)
        result, m = _again()
        m["restore_backup"].assert_called_once()

    def test_before_the_old_version_was_started_starts_it(self, database, backup):
        _killed(ROLLED_BACK, backup)
        result, m = _again(get_current_commit=dict(return_value=OLD))
        assert result.exit_code == 1
        assert "Already on the latest" not in result.output
        m["restore_backup"].assert_not_called()
        m["start_service"].assert_called()
        assert not system.UPGRADE_JOURNAL.exists()

    @pytest.mark.parametrize("changed_since", [False, True])
    def test_puts_the_service_file_back_too(self, database, backup, tmp_path, changed_since):
        unit = tmp_path / "chaotic.service"
        unit.write_text("new")
        database("0001", "0002")
        _killed(CHANGING, backup)
        # The killed run rewrote it, the next one again.
        upgrade_journal.service_file(system.ServiceFileUpdate("updated", unit, Path("/first.bak")))
        upgrade_journal.service_file(system.ServiceFileUpdate("updated", unit, Path("/second.bak")))
        if changed_since:
            unit.write_text("by system reconfigure")
        with patch.object(system, "restore_service_file", return_value=True) as restore:
            _again(run_migrations=dict(return_value=(False, "no")))
        if changed_since:
            restore.assert_not_called()
        else:
            assert restore.call_args.args[0].backup == Path("/first.bak")

    def test_the_upgrade_writes_down_that_it_rewrote_it(self, database, backup, tmp_path):
        update, seen = system.ServiceFileUpdate("updated", tmp_path / "unit", Path("/unit.bak")), []
        with patch.object(system, "reconcile_service_file", return_value=update):
            _upgrade(args=(), create_backup=dict(return_value=backup), cleanup_old_backups=dict(return_value=None),
                     start_service=dict(side_effect=lambda *a, **k: seen.append(upgrade_journal.read()) or True))
        assert seen[0].service["backup"] == "/unit.bak"

    def test_is_not_over_until_the_old_version_answers(self, database, backup):
        database("0001", "0002")
        _killed(ROLLING_BACK, backup)
        _again(health_check=dict(return_value=False))
        assert upgrade_journal.read().phase == ROLLED_BACK
        # All is back and it was started again: the trouble is its own, and
        # must not keep a newer version out.
        database("0001")
        _again(get_current_commit=dict(return_value=OLD), health_check=dict(return_value=False))
        assert upgrade_journal.read() is None

    def test_a_no_at_the_prompt_leaves_it_for_later(self, database, backup):
        _killed(ROLLING_BACK, backup)
        with patch("cli.system._confirm_action", return_value=False):
            result, m = _again(yes=False)
        assert "Nothing was changed" in result.output
        m["checkout_version"].assert_not_called()
        assert upgrade_journal.read().phase == ROLLING_BACK


class TestTheRepairDoesNotLookHung:
    """CHT-2450: it took three minutes, nearly all of them silent."""

    def test_it_says_at_once_what_it_found(self, database, backup):
        _killed(ROLLING_BACK, backup)
        result, _ = _again()
        assert result.output.startswith("Found an upgrade that was not finished.")

    def test_it_waits_for_an_answer_once(self, database, backup):
        database("0001", "0002")
        _killed(ROLLING_BACK, backup)
        waits = []
        _again(health_check=dict(side_effect=lambda *a, **k: waits.append(k.get("already_running", False))))
        assert waits == [True, False]  # then for the one it has started itself

    @pytest.mark.parametrize("gated, stopped, waits", [(True, True, False), (True, False, True), (False, True, True)])
    def test_it_does_not_wait_for_a_start_that_waits_for_it(self, database, backup, monkeypatch, gated, stopped, waits):
        """Behind chaotic.socket the next request starts the service again,
        which then stands at the gate this run holds."""
        database("0001", "0002")
        _killed(ROLLING_BACK, backup)
        monkeypatch.setattr(system, "_deploy_gate_fd", None)

        def hold(*a, **k):
            system._deploy_gate_fd = os.open(os.devnull, os.O_RDONLY)
            return True
        settled = []
        monkeypatch.setattr(system, "release_deploy_gate", lambda: setattr(system, "_deploy_gate_fd", None))
        _, m = _again(socket_mode_installed=dict(return_value=gated), hold_deploy_gate=dict(side_effect=hold),
                      _roll_back=dict(side_effect=lambda *a, **k: settled.append("rolled back")),
                      stop_service=dict(return_value=stopped),
                      wait_for_service_settled=dict(side_effect=lambda *a, **k: settled.append("waited") or "inactive"))
        assert settled == (["waited"] if waits else []) + ["rolled back"]

    @pytest.fixture
    def silent_server(self, monkeypatch):
        """Nothing on the port. Time passes only while waiting."""
        clock = [1000.0]
        monkeypatch.setattr(system.time, "time", lambda: clock[0])
        monkeypatch.setattr(system.time, "sleep", lambda s: clock.__setitem__(0, clock[0] + s))
        monkeypatch.setattr("urllib.request.urlopen", lambda *a, **k: (_ for _ in ()).throw(ConnectionRefusedError()))
        monkeypatch.setattr(system, "get_os", lambda: "linux")

        def shows(*said):
            answers = list(said)
            monkeypatch.setattr(system, "run_command", lambda cmd, **k: subprocess.CompletedProcess(
                cmd, 0, answers.pop(0) if len(answers) > 1 else answers[0], ""))
            return clock
        return shows

    @pytest.mark.parametrize("said, seconds", [
        (["SubState=auto-restart\nNRestarts=6\n", "SubState=auto-restart\nNRestarts=7\n"], 1),
        (["SubState=auto-restart\nNRestarts=6\n"], 30),  # those may be from last week
        (["SubState=auto-restart\nNRestarts=1\n", "SubState=auto-restart\nNRestarts=2\n"], 30),  # started too early
        (["SubState=running\nNRestarts=6\n"], 30),  # this start may be the good one
        (["SubState=start-pre\nNRestarts=6\n"], 30),
        ([""], 30), (["NRestarts=many\nSubState=failed\n"], 30)])
    def test_it_does_not_wait_for_one_that_keeps_crashing(self, silent_server, capsys, said, seconds):
        clock = silent_server(*said)
        assert system.health_check(1, already_running=True) is False
        assert clock[0] - 1000 == pytest.approx(seconds, abs=0.5)
        out = capsys.readouterr().out
        assert out.count("The server does not answer. Giving it up to 30 seconds") == 1
        assert ("keeps crashing" in out) == (seconds < 30)

    def test_it_gives_up_when_the_next_start_crashes_too(self, silent_server):
        clock = silent_server("SubState=auto-restart\nNRestarts=2\n", "SubState=running\nNRestarts=3\n",
                              "SubState=auto-restart\nNRestarts=3\n")
        assert system.health_check(1, already_running=True) is False
        assert clock[0] - 1000 < 4

    def test_one_just_started_gets_its_full_time(self, silent_server, capsys):
        clock = silent_server("SubState=auto-restart\nNRestarts=6\n")
        assert system.health_check(1) is False
        assert clock[0] - 1000 >= 30 and capsys.readouterr().out == ""


class TestWhatAFailedRollbackSays:
    @pytest.mark.parametrize("why, checked_out", [("checkout", False), ("in use", True), ("restore", True)])
    def test_where_the_data_is_and_the_one_command(self, database, backup, why, checked_out):
        """And every step by hand, in order (CHT-2448)."""
        database("0001", "0002")
        _killed(ROLLING_BACK, backup)
        result, _ = _again(checkout_version=dict(return_value=(why != "checkout", "disk")),
                           database_in_use=dict(return_value=why == "in use"),
                           restore_backup=dict(return_value=False))
        out = _flat(result.output)
        assert f"Your data is safe: the database from before this upgrade is in {backup}." in out
        assert "Next, run 'chaotic system upgrade --yes'" in out
        steps = ["system stop", "git reset --hard", "just sync", "backup --restore 1", "system start"]
        by_hand = out[out.index("Or by hand, losing what was written since the backup:"):]
        assert ("unless the new one has been used by then" in out) == (not checked_out)
        found = [by_hand.find(step) for step in steps]
        if checked_out:
            assert found[1] == found[2] == -1
            found = [i for i in found if i != -1]
        assert -1 not in found and found == sorted(found)


    @pytest.mark.parametrize("older", [True, False])
    def test_a_damaged_backup_is_not_called_safe(self, database, backup, older, monkeypatch):
        database("0001", "0002")
        monkeypatch.setattr(system, "DATA_DIR", backup.parent)
        backup.write_bytes(b"SQLite format 3\0" + b"?" * 5000)
        if older:
            sqlite3.connect(backup.with_name("chaotic.db.backup-0")).executescript("CREATE TABLE t (x); PRAGMA user_version=1")
        _killed(ROLLING_BACK, backup)
        result, _ = _again(checkout_version=dict(return_value=(True, None)), restore_backup=dict(return_value=False))
        out = _flat(result.output)
        assert "is damaged" in out and "was not touched" in out
        assert "Your data is safe" not in out and "system upgrade --yes" not in out
        assert ("backup --restore 0'" in out) == older and ("there is no older backup" in out) == (not older)
        assert ("backup --restore 1 --even-if-damaged'" in out) == (not older)


class TestNoWriteIsLost:
    """The database was moved to the new version, and somebody used it."""

    @pytest.mark.parametrize("phase", [CHANGING, STARTING, ROLLING_BACK])
    def test_once_served_no_backup_goes_back(self, database, backup, phase):
        database("0001", "0002")
        _killed(phase, backup, served=True)
        result, m = _again(run_migrations=dict(return_value=(False, "no")))
        assert result.exit_code == 1
        m["restore_backup"].assert_not_called()
        assert _checkouts(m) == [NEW]
        out = _flat(result.output)
        assert "may have been used since" in out and f"--restore {backup.name.removeprefix('chaotic.db.backup-')}" in out
        m["start_service"].assert_called()
        # The way back by hand is still known, and the next run tries again.
        entry = upgrade_journal.read()
        assert (entry.from_commit, entry.to_commit, entry.backup) == (OLD, NEW, backup)

    def test_nor_when_interrupted(self, database, backup):
        database("0001", "0002")
        _killed(CHANGING, backup, served=True)
        result, m = _again(run_migrations=dict(side_effect=KeyboardInterrupt),
                           checkout_version=dict(return_value=(True, None)))
        m["restore_backup"].assert_not_called()
        assert OLD not in _checkouts(m)

    def test_nor_if_it_was_served_while_the_prompt_waited(self, database, backup):
        database("0001", "0002")
        _killed(ROLLING_BACK, backup)

        def yes(*_):
            upgrade_journal.not_served_file().unlink(missing_ok=True)  # as a server does
            return True
        with patch("cli.system._confirm_action", side_effect=yes):
            result, m = _again(yes=False)
        m["restore_backup"].assert_not_called()
        assert _checkouts(m) == [NEW]  # finished instead

    def test_a_version_that_cannot_say_so_counts_as_having_served(self, database, backup, monkeypatch):
        database("0001", "0002")
        _killed(ROLLING_BACK, backup)
        monkeypatch.setattr(system, "_git_query", lambda args: subprocess.CompletedProcess(args, 128, "", ""))
        assert upgrade_journal.may_have_served(ServerOps.real(), NEW)
        _, m = _again()
        m["restore_backup"].assert_not_called()

    def test_a_live_rollback_keeps_what_it_replaces(self, database, backup):
        """The new version started and then failed its check: seconds in
        which it may have been used."""
        def start(**_):
            upgrade_journal.not_served_file().unlink(missing_ok=True)
            return True
        result, m = _upgrade(args=(), create_backup=dict(return_value=backup), keep_database=dict(return_value=_FRESH),
                             cleanup_old_backups=dict(return_value=None), start_service=dict(side_effect=start),
                             health_check=dict(return_value=False), **_STOPPED)
        assert m["restore_backup"].call_args.args[0] == backup
        output = _flat(result.output)
        assert str(_FRESH) in output
        assert "Your data is back as it was before the upgrade. There is nothing to restore." in output

    @pytest.mark.parametrize("trouble", ["no room", "no checkout", "interrupted"])
    def test_if_it_cannot_the_way_back_is_by_hand(self, database, backup, trouble):
        """The next `upgrade` would go on to the version that failed."""
        def start(**_):
            upgrade_journal.not_served_file().unlink(missing_ok=True)
            return True

        def migrations(**_):
            database("0001", "0002")
            return True, "ok"
        result, m = _upgrade(args=(), create_backup=dict(return_value=backup),
                             keep_database=dict(side_effect=KeyboardInterrupt if trouble == "interrupted" else OSError("No space")),
                             checkout_version=dict(side_effect=lambda commit, **_: (
                                 trouble != "no checkout" or commit != OLD, "")),
                             run_migrations=dict(side_effect=migrations),
                             cleanup_old_backups=dict(return_value=None), start_service=dict(side_effect=start),
                             health_check=dict(return_value=False), **_STOPPED)
        m["restore_backup"].assert_not_called()
        output = _flat(result.output)
        assert ("No space" in output) is (trouble == "no room") and "Next, run 'chaotic system upgrade" not in output
        assert f"'chaotic system backup --restore {system._backup_stamp(backup)}'" in output

    def test_without_a_backup_it_does_not_say_the_data_is_back(self, database):
        def migrations(**_):
            database("0001", "0002")
            return True, "ok"
        result, _ = _upgrade(args=("--no-backup",), run_migrations=dict(side_effect=migrations),
                             health_check=dict(return_value=False), **_STOPPED)
        output = _flat(result.output)
        assert "nothing to restore" not in output and "Rolled back" not in output
        assert "this upgrade took no backup" in output

    def test_and_does_not_say_the_data_is_back_when_it_is_not(self, database, backup):
        result, _ = _upgrade(args=(), create_backup=dict(return_value=backup), restore_backup=dict(return_value=False),
                             cleanup_old_backups=dict(return_value=None), run_migrations=dict(return_value=(False, "no")),
                             **_STOPPED)
        output = _flat(result.output)
        assert "nothing to restore" not in output and "Rolled back" not in output
        assert "code is back, but its database is not" in output

    def test_what_it_keeps_is_not_a_backup(self, database, monkeypatch, tmp_path):
        """CHT-2555: `latest` meant it, and the old version cannot start on it."""
        monkeypatch.setattr(system, "DATA_DIR", tmp_path)
        _killed(ROLLING_BACK, served=True)
        database("0001", "0002")
        assert upgrade._keep_what_is_replaced(ServerOps.real()) is True
        assert system.list_backups() == [] and len(system.list_replaced()) == 1

    def test_and_does_not_replace_it_if_it_cannot(self, database):
        with patch.object(system, "_keep_database", side_effect=OSError("No space")):
            assert upgrade._keep_what_is_replaced(ServerOps.real()) is False

    def test_the_one_that_must_say_so_is_the_new_version(self, database, backup, monkeypatch):
        """The old one may not know how, and need not."""
        database("0001", "0002")
        _killed(ROLLING_BACK, backup)
        monkeypatch.setattr(system, "_git_query", lambda args: subprocess.CompletedProcess(
            args, 128 if args[-1].startswith(OLD) else 0, "", ""))
        _, m = _again()
        m["restore_backup"].assert_called_once()

    def test_once_a_copy_is_kept_the_restore_is_decided(self, database):
        """So a kill between the two does not leave it undone."""
        _killed(ROLLING_BACK, served=True)
        with patch.object(system, "_keep_database", return_value=_FRESH):
            assert upgrade._keep_what_is_replaced(ServerOps.real()) is True
        assert not upgrade_journal.may_have_served(ServerOps.real(), NEW)

    def test_one_never_served_needs_no_copy(self, database):
        _killed(ROLLING_BACK)
        with patch.object(system, "_keep_database") as copy:
            assert upgrade._keep_what_is_replaced(ServerOps.real()) is True
        copy.assert_not_called()

    def test_one_restored_by_hand_is_not_replaced_later(self, database, backup):
        upgrade_journal.not_served_yet()
        with patch.object(system, "database_in_use", return_value=False), \
                patch.object(system, "_database_lock_holder", return_value=None):
            assert system.restore_backup(backup)
        assert upgrade_journal.may_have_served(ServerOps.real(), NEW)


    def test_the_mark_is_there_from_the_first_change_until_a_server_starts(self, database, backup):
        seen = []

        def migrations(**_):
            seen.append(upgrade_journal.may_have_served(ServerOps.real(), NEW))
            return True, "ok"
        _upgrade(args=(), create_backup=dict(return_value=backup), cleanup_old_backups=dict(return_value=None),
                 run_migrations=dict(side_effect=migrations))
        assert seen == [False]

    def test_finishing_does_not_mark_a_used_database_as_unused(self, database, backup):
        """One more kill would then put the backup over what people wrote."""
        database("0001", "0002")
        _killed(CHANGING, backup, served=True)
        seen = []

        def migrations(**_):
            seen.append(upgrade_journal.may_have_served(ServerOps.real(), NEW))
            return False, "no"
        _again(run_migrations=dict(side_effect=migrations))
        assert seen == [True] and upgrade_journal.may_have_served(ServerOps.real(), NEW)

    def test_no_restore_when_the_present_database_could_not_be_kept(self, database, backup):
        """In a whole rollback: 2 of its 3 migrations ran, so the way back is
        the backup, but a server may have served."""
        with patch.object(upgrade, "_keep_what_is_replaced", return_value=False):
            result, m = _upgrade(args=(), create_backup=dict(return_value=backup),
                                 cleanup_old_backups=dict(return_value=None),
                                 run_migrations=dict(return_value=(False, "no")), **_STOPPED)
        m["restore_backup"].assert_not_called()
        assert upgrade_journal.read().phase == ROLLING_BACK

    @pytest.mark.parametrize("was_running", [True, False])
    def test_a_no_after_all_leaves_the_server_as_it_was(self, database, backup, was_running):
        database("0001", "0002")
        _killed(ROLLING_BACK, backup)
        answers, open_when_asked = iter([True, False]), []

        def answer(*_):
            open_when_asked.append(opened.called)
            upgrade_journal.not_served_file().unlink(missing_ok=True)
            return next(answers)
        with patch("cli.system._confirm_action", side_effect=answer), \
                patch.object(system, "release_deploy_gate") as opened, patch.object(system, "_deploy_gate_fd", 99):
            _, m = _again(yes=False, is_service_running=dict(return_value=was_running))
        assert m["start_service"].called is was_running
        if not was_running:  # else starting it opened it
            assert open_when_asked == [False, True]
        m["checkout_version"].assert_not_called()


class TestAStuckVersion:
    """It starts, does not work, and may have been used, so it stays."""

    def _upgrade_by_hand(self, newest="fixed", version=(), **overrides):
        with patch.object(system, "get_latest_version", return_value=newest):
            return _again(resolve_commit=dict(side_effect=lambda ref: ref),
                          is_ancestor=dict(side_effect=lambda older, newer: older == NEW and newer != NEW),
                          get_latest_version=dict(return_value=newest), **overrides)

    @pytest.mark.parametrize("phase", [STARTING, ROLLING_BACK])
    def test_a_newer_version_is_taken_by_hand_too(self, database, backup, phase):
        database("0001", "0002")
        _killed(phase, backup, served=True, failed=[NEW])
        result, m = self._upgrade_by_hand()
        assert result.exit_code == 0, result.output
        assert _checkouts(m) == ["fixed"]
        assert upgrade_journal.read() is None

    def test_one_that_never_ran_is_finished_first(self, database, backup):
        database("0001", "0002")
        _killed(CHANGING, backup, served=True)
        _, m = self._upgrade_by_hand()
        assert _checkouts(m) == [NEW]

    def test_by_hand_a_newer_one_that_failed_may_be_tried_again(self, database, backup):
        database("0001", "0002")
        _killed(STARTING, backup, served=True, failed=[NEW, "fixed"])
        _, m = self._upgrade_by_hand()
        assert _checkouts(m) == ["fixed"]

    # The upgrade to NEW was killed, and so was the one to "newest" on top of
    # it. Then somebody checked NEW out again, and it answers (CHT-2722).
    @staticmethod
    def _killed_twice(phase, backup, then=CHANGING, **more):
        first = Unfinished(OLD, NEW, backup, phase, 0, failed=[NEW])
        upgrade_journal._write(Unfinished(NEW, "newest", None, then, 0, earlier=upgrade_journal._as_json(first),
                                          failed=[NEW, "newest"], **more))

    def _find(self, monkeypatch, current=NEW):
        monkeypatch.setattr(upgrade_journal, "_checkout_is_whole", lambda ops: True)
        monkeypatch.setattr(upgrade_journal, "_is_up", lambda ops: True)
        monkeypatch.setattr(upgrade_journal, "_may_be", lambda ops, commit: True)
        return upgrade_journal.find(None, current)

    def test_going_back_to_it_by_hand_opens_its_own_upgrade_again(self, backup, monkeypatch):
        self._killed_twice(CHANGING, backup)
        found = self._find(monkeypatch)
        assert found == upgrade_journal.read()
        assert (found.from_commit, found.to_commit, found.phase) == (OLD, NEW, CHANGING)
        assert found.failed == [NEW, "newest"]
        assert upgrade_journal.backups_needed() == [backup]

    @pytest.mark.parametrize("phase, then, current", [
        (STARTING, CHANGING, NEW), (CHANGING, CHANGING, "elsewhere"),
        (CHANGING, STARTING, "newest")])  # the last one works: never back to NEW
    def test_unless_that_one_is_over_too(self, backup, monkeypatch, phase, then, current):
        self._killed_twice(phase, backup, then)
        assert self._find(monkeypatch, current) is None
        assert not system.UPGRADE_JOURNAL.exists()

    def test_nothing_is_lost_if_that_cannot_be_written(self, backup, monkeypatch):
        self._killed_twice(CHANGING, backup)
        before = system.UPGRADE_JOURNAL.read_text()
        monkeypatch.setattr(upgrade_journal, "_write", MagicMock(side_effect=OSError("disk full")))
        assert self._find(monkeypatch) is None
        assert system.UPGRADE_JOURNAL.read_text() == before

    def test_that_upgrade_is_then_finished(self, database, backup):
        database("0001", "0002")
        self._killed_twice(CHANGING, backup)
        result, m = _again(health_check=dict(return_value=True))
        assert result.exit_code == 0, result.output
        assert "An earlier upgrade to ab71cd5 was cut short. Finishing it." in _flat(result.output)
        m["run_migrations"].assert_called_once()
        assert not system.UPGRADE_JOURNAL.exists()  # it answers, checked

    @pytest.mark.parametrize("by_hand", [False, True])
    def test_the_nights_after_remember_that_the_last_one_failed(self, database, backup, by_hand):
        nightly = TestTheNightlyRun()
        database("0001", "0002")
        self._killed_twice(CHANGING, backup)
        nightly._died(failed_commit="newest", failed_at="2026-01-01T00:00:00Z", failed_step="starting the new version")
        up = dict(health_check=dict(return_value=True), resolve_commit=dict(side_effect=lambda ref: "newest" if "/" in ref else ref),
                  is_ancestor=dict(side_effect=lambda older, newer: older == NEW and newer != NEW))
        first = _again(**up)[1] if by_hand else nightly._tonight(**up)[1]
        assert (_checkouts(first), auto_upgrade.read_record()["outcome"]) == ([NEW], "upgraded")
        _, second, _, record = nightly._tonight(service_state=dict(return_value="active"), **up)
        assert (_checkouts(second), record["outcome"], record["failed_commit"]) == ([], "held", "newest"), record["reason"]

    def test_without_one_it_is_tried_again(self, database, backup):
        database("0001", "0002")
        _killed(STARTING, backup, served=True, failed=[NEW])
        _, m = self._upgrade_by_hand(newest=NEW)
        assert _checkouts(m) == [NEW]

    def test_not_one_that_can_be_undone(self, database, backup):
        database("0001", "0002")
        _killed(STARTING, backup, failed=[NEW])
        _, m = self._upgrade_by_hand(run_migrations=dict(return_value=(False, "no")))
        assert _checkouts(m) == [NEW, OLD]

    def test_not_one_that_works(self, database, backup):
        database("0001", "0002")
        _killed(CHANGING, backup, served=True, failed=[NEW])
        _, m = self._upgrade_by_hand(health_check=dict(return_value=True))
        assert _checkouts(m) == [NEW]

    def test_a_version_counts_as_failed_from_when_it_runs(self, database, backup):
        seen = []
        _upgrade(args=(), create_backup=dict(return_value=backup), cleanup_old_backups=dict(return_value=None),
                 run_migrations=dict(side_effect=lambda **_: seen.append(upgrade_journal.read().failed) or (True, "ok")),
                 start_service=dict(side_effect=lambda *a, **k: seen.append(upgrade_journal.read().failed) or True))
        assert seen == [[], [NEW]]

    def test_unless_someone_interrupted_it(self, database, backup):
        _killed(STARTING, backup, failed=[OLD, NEW])
        with patch.object(system, "_print_service_state"):
            upgrade._on_window_interrupt(upgrade._Window(ServerOps.real(), None, "127.0.0.1", False, OLD))
        assert upgrade_journal.read().failed == [OLD]


class TestTheWayBack:
    def _back(self, backup, phase=CHANGING):
        return upgrade_journal.way_back(ServerOps.real(), Unfinished(OLD, NEW, backup, phase, 0))

    def test_a_database_still_of_the_old_version_is_kept(self, database, backup):
        assert self._back(backup) == upgrade_journal.WayBack(OLD, None, as_it_is=True)

    def test_a_half_migrated_one_is_replaced(self, database, backup, monkeypatch):
        """No version starts on it, so nobody has used it."""
        monkeypatch.setitem(MIGRATIONS, NEW, {"0001", "0002", "0003"})
        database("0001", "0002")
        assert self._back(backup).restore == backup

    @pytest.mark.parametrize("unknown", [OLD, NEW, None])
    def test_nothing_is_replaced_when_it_cannot_tell(self, database, backup, monkeypatch, unknown):
        monkeypatch.setitem(MIGRATIONS, unknown, None)
        if unknown is None:
            monkeypatch.setattr(auto_upgrade, "_applied_migrations", lambda: None)
        upgrade_journal.not_served_yet()
        assert "could not be read" in self._back(backup)
        assert self._back(backup, ROLLED_BACK).as_it_is  # that one was put back already

    def test_a_database_migrated_since_the_rollback_is_not_given_to_the_old_version(self, database, backup):
        database("0001", "0002")
        assert isinstance(self._back(backup, ROLLED_BACK), str)

    def test_without_a_backup_it_says_that(self, database, tmp_path):
        database("0001", "0002")
        upgrade_journal.not_served_yet()
        assert "no backup was taken" in self._back(None)
        assert "gone is gone" in self._back(tmp_path / "gone")


class TestAFinishThatFails:
    """CHT-2733. The version it finishes was answering, so a failure that has
    nothing to do with it (no network for the sync) takes nothing away."""

    ORDER = [OLD, NEW, "newest"]

    def _run(self, database, backup, tonight=False, migrated=True, journal=True, sync=False, args=(), **overrides):
        database("0001", "0002") if migrated else database("0001")
        if journal:
            _killed(CHANGING, backup, served=True)
        up = {"service_state": dict(return_value="active"), "is_service_running": dict(return_value=True),
              "health_check": dict(return_value=True), "run_migrations": dict(return_value=(sync, "no network")),
              "resolve_commit": dict(side_effect=lambda ref: "newest" if "/" in ref else ref),
              "get_latest_version": dict(return_value=None),
              "is_ancestor": dict(side_effect=lambda older, newer: self.ORDER.index(older) <= self.ORDER.index(newer)),
              **overrides}
        if not tonight:
            invoke = CliRunner.invoke
            with patch.object(CliRunner, "invoke", lambda self, cmd, given, **more: invoke(self, cmd, [*given, *args], **more)):
                return _again(**up)
        _, m, _, record = TestTheNightlyRun()._tonight(**up)
        return record, m

    @pytest.fixture
    def same_migrations(self, monkeypatch):
        monkeypatch.setattr(upgrade_journal, "migrations_at", lambda ops, commit: {"0001"})

    def _is_kept(self, m):
        assert OLD not in _checkouts(m)
        m["restore_backup"].assert_not_called()
        assert (upgrade_journal.read().to_commit, upgrade_journal.read().finish_failed) == (NEW, 1)

    def test_leaves_the_version_that_answered(self, database, backup, same_migrations):
        result, m = self._run(database, backup, migrated=False)
        assert result.exit_code == 1
        self._is_kept(m)
        m["start_service"].assert_called_once()
        assert "was answering before this, so it is started again" in _flat(result.output)

    def test_also_when_it_is_interrupted(self, database, backup, same_migrations):
        result, m = self._run(database, backup, migrated=False, run_migrations=dict(side_effect=KeyboardInterrupt))
        assert result.exit_code == 130
        self._is_kept(m)

    def test_an_interrupted_restart_is_not_called_a_rollback(self, database, backup, same_migrations):
        result, m = self._run(database, backup, migrated=False, start_service=dict(side_effect=[KeyboardInterrupt, True]))
        self._is_kept(m)
        assert "Nothing was put back. Starting the version that was answering before." in _flat(result.output)
        assert "rollback" not in result.output and "losing" not in result.output

    def test_a_later_interrupt_is_a_new_one(self, database, backup, same_migrations):
        window = upgrade._Window(MagicMock(), 1, "h", True, OLD, finishing=True, worked=NEW, begun=[upgrade.MIGRATE])
        with patch.object(auto_upgrade, "_answers_as", return_value=True):
            window.unwind()
        assert not window.going_back

    def test_the_nightly_record_says_what_runs_if_nothing_was_changed(self, database, backup):
        record, _ = self._run(database, backup, tonight=True, create_backup=dict(side_effect=system.BackupError("no")))
        assert f"The server is still running {NEW[:8]}, and answers." in record["reason"] and record["down"] is False

    def test_a_named_version_is_heeded_until_it_is_there(self, database, backup):
        self._run(database, backup)
        for _ in range(2):
            result, m = self._run(database, backup, journal=False, args=["--version", "origin/main"],
                                  prepare_release=dict(side_effect=KeyboardInterrupt))
            assert "Moving on to a newer one" in _flat(result.output) and _checkouts(m) == []

    @pytest.mark.parametrize("before, hint", [(OLD, f"--version {OLD} --allow-downgrade"), ("newest", "--version newest")])
    def test_it_says_how_to_go_to_the_version_before(self, database, backup, same_migrations, before, hint):
        database("0001")
        _killed(CHANGING, backup, served=True)
        upgrade_journal._write(replace(upgrade_journal.read(), from_commit=before))
        result, _ = self._run(database, backup, migrated=False, journal=False)
        said = _flat(result.output)
        assert hint in said and ("--allow-downgrade" in said) is ("--allow-downgrade" in hint)

    @pytest.mark.parametrize("step, started", [(upgrade.MIGRATE, False), (upgrade.MIGRATE, True), (upgrade.UNDO, True)])
    def test_the_database_goes_back_once_a_migration_began(self, backup, step, started):
        window = upgrade._Window(MagicMock(), 1, "h", True, OLD, backup=backup, finishing=True, fits_both=True,
                                 begun=[step], progress={"migrate_started": step == upgrade.MIGRATE and started})
        assert window.restore == (backup if started else None)

    def test_a_rollback_after_it_is_called_one(self):
        window = upgrade._Window(MagicMock(), 1, "h", True, OLD, finishing=True, worked=NEW, begun=[upgrade.MIGRATE])
        with patch.object(auto_upgrade, "_answers_as", return_value=False), \
                patch.object(upgrade, "_roll_back", side_effect=KeyboardInterrupt), pytest.raises(KeyboardInterrupt):
            window.unwind()
        assert window.going_back and not window.restarting

    def test_also_counts_before_anything_was_changed(self, database, backup):
        result, m = self._run(database, backup, create_backup=dict(side_effect=system.BackupError("no")))
        assert _checkouts(m) == []
        assert upgrade_journal.read().finish_failed

    @pytest.mark.parametrize("overrides", [
        # it does not come back, or it did not answer in the first place
        dict(start_service=dict(side_effect=[False, True])),
        dict(verify_deployed_commit=dict(return_value=(False, "other"))),
        dict(verify_deployed_commit=dict(side_effect=[(True, NEW)] * 3 + [(False, "other")] * 9))])
    def test_goes_back_from_one_that_does_not_answer(self, database, backup, same_migrations, overrides):
        _, m = self._run(database, backup, migrated=False, **overrides)
        assert _checkouts(m)[-1] == OLD
        m["restore_backup"].assert_not_called()  # it fits both, and may just have been used

    def test_goes_back_if_it_was_started_and_did_not_answer(self, database, backup, same_migrations):
        starts = []
        _, m = self._run(database, backup, migrated=False, sync=True,
                         start_service=dict(side_effect=lambda *a, **k: starts.append(1) or True),
                         health_check=dict(side_effect=lambda *a, **k: len(starts) != 1))
        assert (_checkouts(m), len(starts)) == ([NEW, OLD], 2)

    @pytest.mark.parametrize("migrated", [False, True])
    def test_the_nightly_record_says_what_runs(self, database, backup, monkeypatch, migrated):
        if not migrated:
            monkeypatch.setattr(upgrade_journal, "migrations_at", lambda ops, commit: {"0001"})
        record, m = self._run(database, backup, tonight=True, migrated=migrated)
        self._is_kept(m)
        assert (record["outcome"], record["down"]) == ("failed", False)
        assert f"The server is still running {NEW[:8]}, and answers." in record["reason"]

    def test_the_next_run_moves_on_to_a_newer_version(self, database, backup):
        self._run(database, backup)
        seen = []
        result, m = self._run(database, backup, journal=False, run_migrations=dict(
            side_effect=lambda **k: seen.append(upgrade_journal.read()) or (True, "ok")))
        assert result.exit_code == 0, result.output
        assert _checkouts(m) == ["newest"]
        assert "could not be finished. Moving on to a newer one" in _flat(result.output)
        assert (seen[0].from_commit, seen[0].earlier["to_commit"], seen[0].finish_failed) == (NEW, NEW, 0)
        assert upgrade_journal.read() is None

    def test_and_if_that_fails_too_all_is_as_it_was(self, database, backup):
        self._run(database, backup)
        before = upgrade_journal.read()
        _, m = self._run(database, backup, journal=False)
        assert _checkouts(m) == ["newest", NEW]
        assert upgrade_journal.read() == replace(before, finish_failed=0)  # finishing it is still open, and next
        assert backup in upgrade_journal.backups_needed()
        _, m = self._run(database, backup, journal=False, sync=True)
        assert _checkouts(m) == [NEW]

    # A newer version that is held back, or fails, keeps nobody from
    # finishing this one: they take turns.
    def test_if_the_newer_one_is_held_the_next_night_finishes_this_one(self, database, backup):
        def night(**more):  # the newest is held: it changes existing data
            record, m = self._run(database, backup, tonight=True, **more)
            return record["outcome"], _checkouts(m), record["reason"] or ""
        assert night()[:2] == ("failed", [NEW])
        outcome, checkouts, reason = night(journal=False, sync=True)
        assert (outcome, checkouts) == ("held", [])
        assert "not answering" not in reason
        outcome, checkouts, reason = night(journal=False, sync=True)
        assert (outcome, checkouts) == ("upgraded", [NEW])
        assert "not answering" not in reason

    @pytest.mark.parametrize("tonight", [False, True])
    def test_one_that_is_down_is_finished_not_left(self, database, backup, tonight):
        """Whatever a newer one needs first: this may be all it takes."""
        down = dict(health_check=dict(return_value=False))
        self._run(database, backup, tonight=tonight, **down)
        went_to = []
        with patch.object(auto_upgrade, "check_holds"):
            for _ in range(4):
                _, m = self._run(database, backup, tonight=tonight, journal=False, **down)
                went_to.append(_checkouts(m)[0])
        # but if that fails again, the newer one gets its turn
        assert went_to[:2] == [NEW, "newest"] and went_to[2] == NEW

    def test_a_version_named_by_hand_is_heeded_then(self, database, backup):
        down = dict(health_check=dict(return_value=False))
        self._run(database, backup, **down)
        _, m = self._run(database, backup, journal=False, args=["--version", "origin/main"], **down)
        assert _checkouts(m)[0] == "newest"

    @pytest.mark.parametrize("args, went_to", [
        (["--version", OLD, "--allow-downgrade"], OLD), (["--version", OLD], NEW), ([], NEW)])
    def test_also_the_old_one(self, database, backup, same_migrations, args, went_to):
        self._run(database, backup, migrated=False)
        with patch.object(self.__class__, "ORDER", [OLD, NEW]), patch.object(upgrade.downgrade, "plan", return_value=None):
            result, m = self._run(database, backup, migrated=False, journal=False, args=args,
                             resolve_commit=dict(side_effect=lambda ref: NEW if "/" in ref else ref))
        assert _checkouts(m)[:1] == [went_to], result.output

    def test_one_that_goes_back_is_not_turned_round(self, database, backup, same_migrations):
        """`--allow-downgrade`, cut short: the newer one is what they left."""
        self._run(database, backup, migrated=False)
        upgrade_journal._write(replace(upgrade_journal.read(), from_commit="newest"))
        _, m = self._run(database, backup, migrated=False, journal=False)
        assert _checkouts(m)[0] == NEW

    def test_at_night_not_to_one_that_failed_here(self, database, backup):
        self._run(database, backup)
        upgrade_journal._write(replace(upgrade_journal.read(), failed=["newest"]))
        with patch.object(auto_upgrade, "check_holds"):
            _, m = self._run(database, backup, tonight=True, journal=False, sync=True)
        assert _checkouts(m) == [NEW]

    @pytest.mark.parametrize("answers", [True, False])
    def test_handed_over_it_goes_where_the_installed_command_was_going(self, database, backup, monkeypatch, answers):
        """The installed command chose the newer one, and wrote down whose turn is next."""
        self._run(database, backup)
        upgrade_journal.its_turn_next()
        monkeypatch.setenv(auto_upgrade.HANDED_OVER_ENV, "newest")
        with patch.object(auto_upgrade, "check_holds"):
            _, m = self._run(database, backup, tonight=True, journal=False, sync=True,
                             health_check=dict(return_value=answers))
        assert _checkouts(m)[0] == "newest"

    @pytest.mark.parametrize("newer", [
        dict(resolve_commit=dict(side_effect=lambda ref: NEW)),
        dict(fetch_updates=dict(return_value=False)), dict(get_latest_version=dict(return_value=NEW))])
    def test_without_a_newer_one_it_tries_again(self, database, backup, newer):
        self._run(database, backup)
        seen = []
        result, m = self._run(database, backup, journal=False, run_migrations=dict(
            side_effect=lambda **k: seen.append(upgrade_journal.read().finish_failed) or (True, "ok")), **newer)
        assert result.exit_code == 0, result.output
        assert seen == [1]  # also if this run is killed
        assert _checkouts(m) == [NEW]
        assert upgrade_journal.read() is None

    @pytest.mark.parametrize("args", [(), ("--version", "origin/main")])
    def test_nor_moves_on_from_the_old_version_which_does_not_answer(self, database, backup, args):
        self._run(database, backup)
        at = [OLD]
        _, m = self._run(database, backup, journal=False, sync=True, args=args,
                         get_current_commit=dict(side_effect=lambda: at[-1]),
                         is_ancestor=dict(side_effect=lambda older, newer: newer == "newest"),
                         checkout_version=dict(side_effect=lambda commit, **k: at.append(commit) or (True, None)),
                         verify_deployed_commit=dict(side_effect=lambda port, commit, **k: (commit == NEW, None)))
        assert _checkouts(m) == [NEW]

    def test_a_working_server_is_not_stopped_with_too_little_disk(self, database, backup):
        """Moving on is no repair: it is judged like any upgrade."""
        self._run(database, backup)
        with patch.object(upgrade, "_refuse_if_disk_is_short") as asked:
            self._run(database, backup, journal=False, sync=True)
        assert asked.call_args.kwargs["go_on"]() is False

    def test_a_stuck_one_may_be_left_with_too_little_disk(self, database, backup):
        self._run(database, backup, health_check=dict(return_value=False))
        upgrade_journal._write(replace(upgrade_journal.read(), failed=[NEW]))
        with patch.object(upgrade, "_refuse_if_disk_is_short") as asked, patch.object(upgrade, "_is_down", return_value=False):
            _, m = self._run(database, backup, journal=False, health_check=dict(return_value=False))
            assert asked.call_args.kwargs["go_on"]() is True
        assert _checkouts(m)[0] == "newest"


class TestTheNightlyRun:
    @pytest.fixture(autouse=True)
    def _home(self, tmp_path, monkeypatch):
        monkeypatch.setattr(system, "get_systemd_user_dir", lambda: tmp_path / "units")
        monkeypatch.setattr(system, "get_os", lambda: "linux")
        monkeypatch.delenv(auto_upgrade.HANDED_OVER_ENV, raising=False)

    def _tonight(self, **overrides):
        invoke = CliRunner.invoke
        with patch.object(auto_upgrade, "pending_data_changes", return_value=["held"]) as holds, \
                patch.object(auto_upgrade, "hand_over"), \
                patch.object(CliRunner, "invoke", lambda self, cmd, _, **more: invoke(self, cmd, ["upgrade", "--unattended"], **more)):
            result, m = _again(**{"service_state": dict(return_value="inactive"), **overrides})
        return result, m, holds, auto_upgrade.read_record()

    def _died(self, **record):
        auto_upgrade.record_path().parent.mkdir(parents=True, exist_ok=True)
        auto_upgrade.record_path().write_text(json.dumps({"outcome": "running", "at": "2026-01-01T00:00:00Z", **record}))

    def test_finishes_it_without_asking_again_what_it_may_do(self, database, backup):
        database("0001", "0002")
        _killed(CHANGING, backup)
        self._died()
        result, m, holds, record = self._tonight()
        assert result.exit_code == 0, result.output
        holds.assert_not_called()
        assert (_checkouts(m), record["outcome"]) == ([NEW], "upgraded")

    def test_does_not_start_again_what_died_while_starting(self, database, backup):
        """It may be what takes the machine down, every night."""
        database("0001", "0002")
        _killed(STARTING, backup)
        self._died(failed_commit=NEW, failed_at="2026-01-01T00:00:00Z", failed_step="starting the new version")
        result, m, _, record = self._tonight()
        assert _checkouts(m) == [OLD]
        assert m["restore_backup"].call_args.args[0] == backup
        assert (record["outcome"], record["failed_commit"]) == ("failed", NEW)

    def test_does_not_undo_a_version_that_works(self, database, backup):
        """Killed after migrating, booted, in use since."""
        database("0001")  # it had no migrations
        _killed(CHANGING, backup, served=True)
        self._died(failed_commit=NEW, failed_at="2026-01-01T00:00:00Z", failed_step="updating the database")
        result, m, _, record = self._tonight(health_check=dict(return_value=True))
        assert (_checkouts(m), record["outcome"]) == ([NEW], "upgraded")

    def test_a_newer_version_that_fails_too_does_not_lose_the_way_back(self, database, backup):
        database("0001", "0002")
        _killed(STARTING, backup, served=True)
        self._died(failed_commit=NEW, failed_at="2026-01-01T00:00:00Z", failed_step="starting the new version")
        seen = []

        def migrations(**_):
            seen.extend(upgrade_journal.backups_needed())
            auto_upgrade.phase("updating the database", blame=True)
            return False, "no"
        with patch.object(auto_upgrade, "check_holds"):
            self._tonight(resolve_commit=dict(side_effect=lambda ref: "newest" if "/" in ref else ref),
                          is_ancestor=dict(side_effect=lambda older, newer: older == NEW),
                          run_migrations=dict(side_effect=migrations), health_check=dict(return_value=False))
        assert seen == [_FRESH, backup]
        entry = upgrade_journal.read()
        assert (entry.from_commit, entry.to_commit, entry.backup) == (OLD, NEW, backup)
        assert upgrade_journal.may_have_served(ServerOps.real(), NEW)

        assert set(entry.failed) >= {NEW, "newest"}

        # Neither is started again, night after night; a third one is.
        def tonight(newest):
            return self._tonight(resolve_commit=dict(side_effect=lambda ref: newest if "/" in ref else ref),
                                 is_ancestor=dict(side_effect=lambda older, newer: older == NEW and newer != NEW),
                                 health_check=dict(return_value=False))
        for _ in range(2):
            _, m, _, record = tonight("newest")
            assert (_checkouts(m), record["outcome"]) == ([], "held")
            m["stop_service"].assert_not_called()
        with patch.object(auto_upgrade, "check_holds"):
            _, m, _, _ = tonight("third")
            assert _checkouts(m)[0] == "third"
            assert set(upgrade_journal.read().failed) >= {NEW, "newest"}
            # The nightly record names only the last one that failed.
            assert _checkouts(tonight("newest")[1]) == []

    def test_nor_when_its_checkout_fails(self, database, backup):
        database("0001", "0002")
        _killed(STARTING, backup, served=True, failed=[NEW])
        with patch.object(auto_upgrade, "check_holds"):
            self._tonight(resolve_commit=dict(side_effect=lambda ref: "newest" if "/" in ref else ref),
                          is_ancestor=dict(side_effect=lambda older, newer: older == NEW),
                          health_check=dict(return_value=False),
                          checkout_version=dict(side_effect=[(False, "No space"), (True, "")]))
        assert upgrade_journal.read().backup == backup

    def test_killed_too_it_still_knows_the_version_that_worked(self, database, backup):
        _killed(STARTING, backup, failed=[NEW])
        first = upgrade_journal.read()
        upgrade_journal.begin(NEW, "newest", _FRESH, earlier=first)
        upgrade_journal.begin(NEW, "newest", _FRESH, fresh=False)  # finished by the next run
        assert upgrade_journal.backups_needed() == [_FRESH, backup]

    def test_nor_is_a_newer_one_taken_from_a_half_undone_checkout(self, database, backup):
        database("0001", "0002")
        _killed(ROLLING_BACK, backup, served=True)
        self._died(failed_commit=NEW, failed_at="2026-01-01T00:00:00Z", failed_step="starting the new version")
        _, m, _, _ = self._tonight(get_current_commit=dict(return_value=OLD), is_ancestor=dict(return_value=True),
                                   resolve_commit=dict(side_effect=lambda ref: "newest" if "/" in ref else ref))
        assert _checkouts(m) == [NEW]

    @pytest.mark.parametrize("newest, went_to", [("fixed", ["fixed"]), (NEW, [])])
    def test_when_that_cannot_be_undone_a_newer_version_is_taken(self, database, backup, newest, went_to):
        database("0001", "0002")
        _killed(STARTING, backup, served=True)
        self._died(failed_commit=NEW, failed_at="2026-01-01T00:00:00Z", failed_step="starting the new version")
        with patch.object(auto_upgrade, "check_holds"):
            _, m, _, record = self._tonight(resolve_commit=dict(side_effect=lambda ref: newest if "/" in ref else ref),
                                            is_ancestor=dict(side_effect=lambda older, newer: older == NEW))
        assert _checkouts(m) == went_to, record
        m["restore_backup"].assert_not_called()

    def _stuck(self, database, backup, **overrides):
        database("0001", "0002")
        _killed(STARTING, backup, served=True, failed=[NEW])
        return self._tonight(resolve_commit=dict(side_effect=lambda ref: "newest" if "/" in ref else ref),
                             is_ancestor=dict(side_effect=lambda older, newer: older == NEW), **overrides)

    def test_undoing_the_second_remembers_what_failed_in_both(self, backup):
        first = Unfinished(OLD, NEW, backup, STARTING, 0, failed=[NEW])
        upgrade_journal._write(Unfinished(NEW, "newer", None, STARTING, 0, earlier=upgrade_journal._as_json(first),
                                          failed=["newer"]))
        upgrade_journal.end(undone=True)
        assert (upgrade_journal.read().to_commit, upgrade_journal.read().failed) == (NEW, [NEW, "newer"])

    def test_one_that_was_only_down_is_started(self, database, backup):
        """And not kept down because the newer one is held."""
        def held(_):
            raise SystemExit(0)
        with patch.object(auto_upgrade, "check_holds", side_effect=held):
            _, m, _, _ = self._stuck(database, backup)
        m["start_service"].assert_called_once()
        m["stop_service"].assert_not_called()
        assert upgrade_journal.read() is None

    def test_without_a_network_one_that_failed_is_not_upgraded_to_again(self, database, backup):
        with patch.object(auto_upgrade, "fetch", return_value=False):
            _, m, _, record = self._stuck(database, backup, health_check=dict(return_value=False))
        assert (_checkouts(m), record["outcome"]) == ([], "held")
        m["stop_service"].assert_not_called()

    def test_it_looks_for_a_newer_one(self, database, backup):
        with patch.object(auto_upgrade, "fetch", return_value=True) as fetch, patch.object(auto_upgrade, "check_holds"):
            _, m, _, _ = self._stuck(database, backup, health_check=dict(return_value=False))
        assert fetch.call_args_list[0].args[1:] == ("origin/deploy/live",)
        assert _checkouts(m)[0] == "newest"

    def test_leaves_one_stopped_by_hand_alone(self, database, backup):
        database("0001", "0002")
        _killed(CHANGING, backup)
        with patch.object(auto_upgrade, "_marked_since_boot", return_value=True):
            result, m, _, record = self._tonight()
        assert record["outcome"] == "skipped"
        m["checkout_version"].assert_not_called()


class TestWithoutAJournal:
    """Killed by a CLI from before there was one."""

    def test_pending_migrations_are_run(self, database):
        result, m = _again()
        assert result.exit_code == 0, result.output
        assert "1 database migration(s) have not run (0002)" in _flat(result.output)
        m["run_migrations"].assert_called_once()

    def test_a_server_that_does_not_answer_is_started(self, database):
        database("0001", "0002")
        with patch("cli.auto_upgrade._marked_since_boot", return_value=False):
            result, m = _again()
        assert result.exit_code == 0, result.output
        assert "not answering as that version" in _flat(result.output)
        m["start_service"].assert_called()

    def test_one_that_was_stopped_by_hand_is_left_alone(self, database):
        database("0001", "0002")
        with patch("cli.auto_upgrade._marked_since_boot", return_value=True):
            result, m = _again(health_check=dict(return_value=False))
        assert "Already on the latest version" in result.output
        m["start_service"].assert_not_called()


def test_the_backup_it_may_go_back_to_is_not_rotated_away(tmp_path):
    backups = [tmp_path / f"chaotic.db.backup-{n}" for n in range(8, 0, -1)]
    for path in backups:
        path.write_text("")
    _killed(CHANGING, backups[-1])
    with patch.object(system, "list_backups", return_value=backups):
        system.cleanup_old_backups()
    assert [path for path in backups if path.exists()] == [*backups[:5], backups[-1]]


class TestStatusSaysSo:
    @pytest.mark.parametrize("phase, commit, answers, said", [
        (CHANGING, NEW, True, True), (ROLLING_BACK, NEW, False, True), (ROLLED_BACK, OLD, False, True),
        (ROLLED_BACK, OLD, True, False), (STARTING, NEW, True, False), (CHANGING, "newer", False, False)])
    def test_names_the_command(self, phase, commit, answers, said, capsys):
        _killed(phase)
        with patch.object(system, "get_current_commit", return_value=commit), \
                patch.object(upgrade_journal, "answers", return_value=answers):
            system._print_unfinished_upgrade()
        assert ("chaotic system upgrade --yes" in _flat(capsys.readouterr().out)) is said

    @pytest.fixture
    def by_hand(self, monkeypatch, capsys):
        """What it says once the old version is checked out again."""
        def says(health=None, running=True, whole=True, commit=OLD, **more):
            _killed(CHANGING, **more)
            for name, answer in (("get_current_commit", commit), ("is_service_running", running), ("get_health", health),
                                 ("health_check", None), ("load_server_json", {}), ("_git_query", subprocess.CompletedProcess(
                                     [], 0, "" if whole else " M backend/app/main.py\n", ""))):
                monkeypatch.setattr(system, name, lambda *a, answer=answer, **k: answer)
            system._print_unfinished_upgrade()
            assert system.UPGRADE_JOURNAL.exists()  # status changes nothing
            return _flat(capsys.readouterr().out)
        return says

    WORKS = {"db": "ok", "git_sha": OLD[:8]}
    EARLIER = upgrade_journal._as_json(Unfinished("older", OLD, None, CHANGING, 0))

    @pytest.mark.parametrize("then", [CHANGING, STARTING, ROLLED_BACK])
    @pytest.mark.parametrize("phase, said", [(CHANGING, True), (STARTING, False)])
    def test_says_what_the_next_upgrade_would_find(self, by_hand, monkeypatch, phase, said, then):
        """CHT-2722."""
        monkeypatch.setattr(upgrade_journal, "answers", lambda *a: True)
        TestAStuckVersion._killed_twice(phase, None, then)
        entry = upgrade_journal.read()
        monkeypatch.setattr(sys.modules[__name__], "_killed", lambda *a: upgrade_journal._write(entry))
        assert ("upgrade --yes" in by_hand({"db": "ok", "git_sha": NEW}, commit=NEW)) is said

    def test_not_if_the_old_version_was_put_back_and_works(self, by_hand):
        """CHT-2664: it said to upgrade again, which they had just undone."""
        assert by_hand(self.WORKS) == ""

    @pytest.mark.parametrize("health, more", [
        (None, {}), ({**WORKS, "db": "error"}, {}), ({**WORKS, "git_sha": NEW[:8]}, {}), ({"db": "ok"}, {}),
        ({**WORKS, "git_sha": "unknown"}, {}), (WORKS, {"whole": False}),
        (WORKS, {"earlier": EARLIER})])  # OLD itself was never finished
    def test_but_it_is_unless_that_is_sure(self, by_hand, health, more):
        assert "To put it right: chaotic system upgrade --yes" in by_hand(health, **more)

    def test_a_stopped_one_is_told_both_ways_out(self, by_hand):
        said = by_hand(running=False)
        assert "To finish it: chaotic system upgrade --yes" in said and "start it instead: chaotic system start" in said


class TestGitCutShort:
    @pytest.fixture
    def server(self, tmp_path, monkeypatch):
        server = tmp_path / "server"
        git = ["git", "-c", "user.name=Ada", "-c", "user.email=ada@example.com", "-C", str(server)]
        subprocess.run(["git", "init", "-q", str(server)], check=True)
        (server / "a").write_text("1")
        subprocess.run([*git, "add", "a"], check=True)
        subprocess.run([*git, "commit", "-qm", "one"], check=True)
        monkeypatch.setattr(system, "SERVER_DIR", server)
        return server

    @pytest.fixture
    def versions(self, server, monkeypatch):
        """The checkout is on the newer one, which adds a migration."""
        monkeypatch.setattr(system, "_git_query", lambda args: subprocess.run(
            ["git", *args], cwd=server, capture_output=True, text=True))
        monkeypatch.setattr(upgrade_journal, "migrations_at", _migrations_at)
        git = ["git", "-c", "user.name=Ada", "-c", "user.email=ada@example.com", "-C", str(server)]
        added = server / "backend" / "migrations" / "0002_new.py"
        added.parent.mkdir(parents=True)
        for name, path in (("two", added.with_name("0001_old.py")), ("three", added)):
            path.write_text("")
            if name == "three":
                (server / "new.py").write_text("")
            subprocess.run([*git, "add", "-A"], check=True)
            subprocess.run([*git, "commit", "-qm", name], check=True)
        old, new = (subprocess.run([*git, "rev-parse", ref], capture_output=True, text=True).stdout.strip()
                    for ref in ("HEAD~1", "HEAD"))
        upgrade_journal._write(Unfinished(old, new, None, ROLLING_BACK, 0))
        return old, new

    @pytest.mark.parametrize("damage", [lambda index: b"", lambda index: b"x" * 60,
                                        lambda index: index[:80] + bytes(len(index) - 80)])
    def test_an_index_lost_to_a_power_cut_is_made_again(self, server, versions, damage):
        """And nothing of the newer version stays behind: a server refuses to
        start beside a migration it has not run."""
        index = server / ".git" / "index"
        index.write_bytes(damage(index.read_bytes()))
        (server / "a").write_text("half")
        upgrade_journal.mend_index(ServerOps.real())
        assert system.checkout_version(versions[0], force=True) == (True, "")
        assert (server / "a").read_text() == "1"
        assert not (server / "new.py").exists()
        assert [p.name for p in (server / "backend" / "migrations").iterdir()] == ["0001_old.py"]

    @pytest.mark.parametrize("own_group", [False, True])
    def test_nor_when_git_quotes_the_damage(self, server, own_group, monkeypatch):
        """Garbage where an extension's name should be, which git repeats
        as it is: not always UTF-8."""
        monkeypatch.setattr(system, "_git_query", _GIT_QUERY)
        index = server / ".git" / "index"
        whole = index.read_bytes()
        index.write_bytes(whole[:-20] + b"\x9a\xff+{" + bytes(4) + whole[-20:])
        said = system.run_command(["git", "ls-files"], cwd=server, check=False, own_group=own_group)
        assert said.returncode and "extension" in said.stderr
        upgrade_journal.mend_index(ServerOps.real())
        assert system.checkout_version("HEAD", force=True) == (True, "")

    def test_nor_when_git_does_not_notice(self, server, versions):
        """HEAD is on the old version already, with the newer one's files."""
        git = ["git", "-C", str(server)]
        left = server / "backend" / "migrations" / "0002_new.py"
        subprocess.run([*git, "reset", "-q", "--hard", versions[0]], check=True)
        left.write_text("")
        own = left.with_name("0009_somebody_s.py")
        own.write_text("")
        assert system.checkout_version(versions[0], force=True)[0]
        assert not left.exists() and own.exists()

    def test_a_file_that_was_right_is_not_written_again(self, server, versions):
        """uv builds the server again when its pyproject.toml is newer."""
        kept = server / "backend" / "migrations" / "0001_old.py"
        os.utime(kept, (1_000_000, 1_000_000))
        (server / ".git" / "index").write_bytes(b"")
        upgrade_journal.mend_index(ServerOps.real())
        assert system.checkout_version(versions[0], force=True)[0]
        assert kept.stat().st_mtime == 1_000_000

    def test_a_good_index_is_left_alone(self, server, versions):
        (server / "own").write_text("")
        subprocess.run(["git", "-C", str(server), "add", "own"], check=True)
        before = (server / ".git" / "index").read_bytes()
        upgrade_journal.mend_index(ServerOps.real())
        assert (server / ".git" / "index").read_bytes() == before

    def test_no_migration_goes_when_git_cannot_say_which_are_needed(self, server, versions, monkeypatch):
        old, new = versions
        monkeypatch.setattr(upgrade_journal, "migrations_at", lambda ops, ref: None if ref == new else _migrations_at(ops, ref))
        upgrade_journal.remove_leftover_migrations(ServerOps.real(), new)
        assert len(list((server / "backend" / "migrations").iterdir())) == 2

    @pytest.mark.parametrize("left_by", ["to", "from", "failed", "earlier"])
    def test_what_any_version_of_this_upgrade_left_goes(self, server, versions, left_by):
        old, new = versions
        entry = Unfinished(old, old, None, ROLLING_BACK, 0)
        whole = Unfinished(old, new, None, ROLLING_BACK, 0)
        upgrade_journal._write(dict(
            to=whole, failed=replace(entry, failed=[new]), earlier=replace(entry, earlier=upgrade_journal._as_json(whole)),
            **{"from": replace(entry, from_commit=new)})[left_by])
        upgrade_journal.remove_leftover_migrations(ServerOps.real(), old)
        assert [p.name for p in (server / "backend" / "migrations").iterdir()] == ["0001_old.py"]

    def test_locks_of_a_git_that_was_killed_go(self, server, monkeypatch):
        ref = server / ".git" / "refs" / "remotes" / "origin" / "main.lock"
        ref.parent.mkdir(parents=True)
        locks = [server / ".git" / "index.lock", ref]
        for lock in locks:
            lock.write_text("")
        clock = iter(range(0, 1000, 20))
        monkeypatch.setattr(upgrade_journal.time, "monotonic", lambda: next(clock))
        upgrade_journal.remove_stale_git_locks(killed=True)
        assert not any(lock.exists() for lock in locks)

    def test_without_a_killed_upgrade_only_old_ones_go(self, server):
        old, new = server / ".git" / "HEAD.lock", server / ".git" / "index.lock"
        for lock in (old, new):
            lock.write_text("")
        os.utime(old, (time.time() - 7200,) * 2)
        upgrade_journal.remove_stale_git_locks(killed=False)
        assert (old.exists(), new.exists()) == (False, True)

    @pytest.mark.parametrize("killed", [True, False])
    def test_an_upgrade_looks_for_them(self, database, backup, killed):
        if killed:
            _killed(CHANGING, backup)
        with patch.object(upgrade_journal, "remove_stale_git_locks") as remove:
            _again()
        remove.assert_called_once_with(killed=killed)

    def test_the_index_is_mended_before_the_fetch_which_needs_it(self):
        done = []
        with patch.object(upgrade_journal, "mend_index", side_effect=lambda ops: done.append("mend")), \
                patch.object(auto_upgrade, "fetch", side_effect=lambda *_: done.append("fetch") or True):
            _again()
        assert done[:2] == ["mend", "fetch"]

    def test_a_reset_that_outlives_the_command_keeps_the_upgrade_lock(self, server):
        with patch.object(system, "run_command", wraps=system.run_command) as run:
            assert system.checkout_version("HEAD", force=True)[0]
        assert run.call_args.kwargs["own_group"] is True


class TestWorkAKilledUpgradeLeftRunning:
    def test_is_waited_for(self, holder_with_a_child):  # noqa: F811
        cli, child = holder_with_a_child
        cli.kill()
        cli.wait()
        waits, sleep = [], time.sleep

        def ends_while_we_wait(_):
            if not waits:
                os.kill(child, signal.SIGKILL)
            waits.append(1)
            sleep(0.05)

        with patch("cli.system.time.sleep", side_effect=ends_while_we_wait):
            system._refuse_if_upgrade_locked("upgrade")
        assert waits and system._upgrade_lock_fd is not None

    def test_but_not_for_ever(self, holder_with_a_child, monkeypatch):  # noqa: F811
        cli, _ = holder_with_a_child
        cli.kill()
        cli.wait()
        monkeypatch.setattr(system, "_ORPHANED_LOCK_WAIT_SEC", 0)
        with pytest.raises(SystemExit):
            system._refuse_if_upgrade_locked("upgrade")


class TestAMigrateThatAbortedOnceDone:
    @pytest.fixture
    def migrate(self, database, tmp_path, monkeypatch):
        monkeypatch.setattr(system, "PROJECT_DIR", tmp_path / "server")
        folder = tmp_path / "server" / "backend" / "migrations"
        folder.mkdir(parents=True)
        for name in ("0001", "0002"):
            (folder / f"{name}.py").write_text("")

        def migrate(code):
            def run(cmd, **kwargs):
                if "migrate" in cmd:
                    raise subprocess.CalledProcessError(code, cmd, "Applied 1 migration(s)", "")
                return subprocess.CompletedProcess(cmd, 0, "", "")
            with patch.object(system, "run_command", side_effect=run):
                return system.run_migrations(reinstall=False)
        return migrate

    @pytest.mark.parametrize("code", [-6, 134])
    def test_succeeded(self, migrate, database, code):
        database("0001", "0002")
        assert migrate(code) == (True, "Migrations applied\nApplied 1 migration(s)")

    def test_failed_if_a_migration_is_missing(self, migrate, database):
        assert migrate(134)[0] is False

    def test_any_other_failure_is_one(self, migrate, database):
        database("0001", "0002")
        assert migrate(1)[0] is False


# What an upgrade calls that changes the server, in the order it does, and
# what each answers when it fails.
_FAILING = {
    "stop_service": False, "create_backup": system.BackupError("no room"), "checkout_version": (False, "boom"),
    "run_migrations": (False, "bad migration"), "reconcile_service_file": OSError("read-only"),
    "start_service": False, "health_check": False, "verify_deployed_commit": (False, "fffffff")}


class TestTheOneWayBack:
    """CHT-1390: whatever stops an upgrade, and wherever, what is left is
    the old version with its own database, or the new one with its own."""

    @pytest.mark.parametrize("was_running", [True, False])
    @pytest.mark.parametrize("how", ["fails", "is interrupted"])
    @pytest.mark.parametrize("step", _FAILING)
    def test_from_every_step(self, database, backup, step, how, was_running):
        calls, code, data, up = [], [OLD], ["old"], [was_running]

        def called(name, answer, change=lambda *a: None):
            def call(*args, **kwargs):
                calls.append(name)
                if name == step and calls.count(name) == 1:
                    if how == "is interrupted":
                        raise KeyboardInterrupt
                    if isinstance(_FAILING[name], Exception):
                        raise _FAILING[name]
                    return _FAILING[name]
                change(*args)
                return answer
            return call

        def migrate():
            database("0001", "0002")
            data[0] = "new"

        def restore(*args):
            assert code == [OLD], "the new code needs the database as it is"
            assert not up[0], "the database is in use"
            data[0] = "old"

        result, _ = _upgrade(
            args=(),
            is_service_running=dict(side_effect=lambda: up[0]),
            service_state=dict(return_value="active" if was_running else "inactive"),
            cleanup_old_backups=dict(return_value=None),
            get_current_commit=dict(side_effect=lambda: code[0]),
            **_STOPPED,
            **{name: dict(side_effect=call) for name, call in {
                "stop_service": called("stop_service", True, lambda *a: up.__setitem__(0, False)),
                "create_backup": called("create_backup", backup),
                "checkout_version": called("checkout_version", (True, None), lambda to: code.__setitem__(0, to)),
                "run_migrations": called("run_migrations", (True, "ok"), lambda: migrate()),
                "reconcile_service_file": called("reconcile_service_file", system.ServiceFileUpdate("unchanged")),
                "restore_backup": called("restore_backup", True, restore),
                "start_service": called("start_service", True, lambda *a: up.__setitem__(0, True)),
                "health_check": called("health_check", True),
                "verify_deployed_commit": called("verify_deployed_commit", (True, NEW))}.items()})

        if step not in calls:
            assert step == "stop_service" and not was_running
            return
        went_on = step == "reconcile_service_file" and how == "fails"  # it uses the file as it is
        assert (code[0], data[0]) == ((NEW, "new") if went_on else (OLD, "old"))
        assert result.exit_code == (0 if went_on else 130 if how == "is interrupted" else 1), result.output
        # Started again; but one that was down stays down if nothing had changed.
        assert up[0] or (not was_running and step in ("create_backup", "checkout_version"))
        assert upgrade_journal.read() is None

    @pytest.mark.parametrize("was_running", [True, False])
    @pytest.mark.parametrize("first", [KeyboardInterrupt, OSError])
    def test_when_the_old_code_cannot_be_put_back_what_is_there_is_started(self, database, backup, first, was_running):
        def checkout(*args, **kwargs):
            if m_calls.append(args) or len(m_calls) > 1 or first is OSError:
                return False, "disk full"
            raise first
        m_calls = []
        result, m = _upgrade(args=(), is_service_running=dict(return_value=was_running),
                             create_backup=dict(return_value=backup), cleanup_old_backups=dict(return_value=None),
                             checkout_version=dict(side_effect=checkout), **_STOPPED)
        assert result.exit_code == (130 if first is KeyboardInterrupt else 1), result.output
        m["start_service"].assert_called_once()
        assert "Next, run 'chaotic system upgrade --yes'" in _flat(result.output)
        assert upgrade_journal.read().phase == CHANGING

    def test_putting_only_the_code_back_is_a_complete_way_back(self, database, backup):
        """The nightly run's record says so."""
        with patch.object(auto_upgrade, "rolled_back") as said:
            _upgrade(args=(), create_backup=dict(return_value=backup), cleanup_old_backups=dict(return_value=None),
                     checkout_version=dict(side_effect=iter([(False, "boom"), (True, None)])), **_STOPPED)
        said.assert_called_once_with(True)

    def test_interrupted_when_all_is_back_it_does_not_send_anybody_to_the_backup(self, database, backup):
        """That would lose what is written on the old version from here on."""
        starts = iter([True, KeyboardInterrupt, True])  # the new one, the old one, the old one again
        result, m = _upgrade(args=(), create_backup=dict(return_value=backup), cleanup_old_backups=dict(return_value=None),
                             start_service=dict(side_effect=starts), health_check=dict(side_effect=iter([False, True])),
                             **_STOPPED)
        out = _flat(result.output)
        assert result.exit_code == 130 and m["start_service"].call_count == 3, out
        assert "The old version and its data were back already." in out
        assert "may not have been put back" not in out and "--restore" not in out

    def test_interrupted_without_a_backup_it_does_not_say_the_data_is_back(self, database):
        def migrate(fake_initial=False, progress=None, reinstall=True):
            progress["migrate_started"] = True
            return True, "ok"
        result, _ = _upgrade(run_migrations=dict(side_effect=migrate), health_check=dict(side_effect=iter([False, True])),
                             start_service=dict(side_effect=iter([True, KeyboardInterrupt, True])), **_STOPPED)
        out = _flat(result.output)
        assert "its data were back" not in out and "there is no backup from before" in out

    def test_without_a_backup_a_start_that_was_interrupted_is_not_taken_for_one_that_worked(self, database):
        def migrate(fake_initial=False, progress=None, reinstall=True):
            progress["migrate_started"] = True
            return True, "ok"
        result, m = _upgrade(run_migrations=dict(side_effect=migrate),
                             start_service=dict(side_effect=iter([KeyboardInterrupt, True])), **_STOPPED)
        assert result.exit_code == 130 and "left running" not in _flat(result.output)
        assert m["start_service"].call_count == 2

    def test_the_service_file_goes_back_when_there_is_no_journal_to_say_so(self, tmp_path):
        rewritten = system.ServiceFileUpdate("updated", tmp_path / "unit", tmp_path / "unit.bak")
        _, m = _upgrade(get_current_commit=dict(return_value=None), health_check=dict(return_value=False),
                        reconcile_service_file=dict(return_value=rewritten), load_server_json=dict(return_value={"port": 24267, "secret_key": "x"}),
                        restore_service_file=dict(return_value=True), **_STOPPED)
        m["restore_service_file"].assert_called_once_with(rewritten)

    @pytest.mark.parametrize("was_running", [True, False])
    @pytest.mark.parametrize("step", ["stop_service", "wait_for_service_settled", "checkout_version",
                                      "restore_backup", "start_service"])
    def test_an_interrupted_repair_can_still_be_finished(self, database, backup, step, was_running):
        """The new version is not started: that would say it may have been
        used, and then the old one could not come back any more."""
        database("0001", "0002")
        _killed(ROLLING_BACK, backup, failed=[NEW])
        code, up, interrupted, gate = [NEW], [was_running], [], []

        def called(name, answer, change=lambda *a: None):
            def call(*args, **kwargs):
                if name == step and not interrupted:
                    interrupted.append(name)
                    raise KeyboardInterrupt
                change(*args)
                return answer
            return dict(side_effect=call)

        def all_back():
            return (code[0], auto_upgrade._applied_migrations()) == (OLD, {"0001"})

        def restore(*args):
            assert code == [OLD] and not up[0]
            database("0001")

        def start(*args):
            up[0] = True
            if auto_upgrade._applied_migrations() == MIGRATIONS[code[0]]:
                upgrade_journal.not_served_file().unlink(missing_ok=True)  # as the server does

        server = {
            "is_service_running": dict(side_effect=lambda: up[0]),
            "health_check": dict(side_effect=lambda *a, **k: up[0] and all_back()),  # the new one is broken
            "get_current_commit": dict(side_effect=lambda: code[0]),
            "stop_service": called("stop_service", True, lambda *a: up.__setitem__(0, False)),
            "wait_for_service_settled": called("wait_for_service_settled", "inactive"),
            "checkout_version": called("checkout_version", (True, None), lambda to: code.__setitem__(0, to)),
            "restore_backup": called("restore_backup", True, restore),
            "socket_mode_installed": dict(return_value=True),
            "hold_deploy_gate": dict(side_effect=lambda: gate.append(1) or True),
            "deploy_gate_held": dict(side_effect=lambda: bool(gate)),
            "release_deploy_gate": dict(side_effect=lambda *a: gate.clear()),
            "start_service": called("start_service", True, start)}
        result, _ = _again(**server)
        out = _flat(result.output)
        assert interrupted and result.exit_code == 130, out
        assert upgrade_journal.read().failed == [NEW], "the nightly run must not try it again"
        if step == "start_service":
            assert "The old version and its data were back already." in out and "upgrade --yes" not in out
            assert all_back() and up[0] and not gate
            return
        assert "'chaotic system upgrade --yes'" in out
        assert ("the server may still be running" if up[0] else "the server is stopped") in out
        assert gate, "a request must not start it either"
        assert upgrade_journal.read().phase == ROLLING_BACK

        result, _ = _again(**server)
        assert "The earlier upgrade is undone." in _flat(result.output), result.output
        assert all_back() and up[0] and upgrade_journal.read() is None

    @pytest.mark.parametrize("broken", ["checkout_version", "resync_checkout"])
    @pytest.mark.parametrize("step", ["start_service", "health_check"])
    def test_a_repair_that_got_as_far_as_the_start_is_not_said_to_be_stopped(self, database, backup, broken, step):
        """It starts what is there even if not everything could go back."""
        database("0001", "0002")
        _killed(ROLLING_BACK, backup)
        calls = iter([KeyboardInterrupt])

        def once(*args, **kwargs):
            if step == "health_check" and not m_started:
                return False
            for error in calls:
                raise error
            m_started.append(1)
            return True
        m_started, release = [], []
        start = once if step == "start_service" else lambda *a: m_started.append(1) or True
        result, m = _again(socket_mode_installed=dict(return_value=True), hold_deploy_gate=dict(return_value=True),
                           deploy_gate_held=dict(side_effect=lambda: not release),
                           release_deploy_gate=dict(side_effect=lambda *a: release.append(1)),
                           start_service=dict(side_effect=start),
                           health_check=dict(side_effect=once if step == "health_check" else lambda *a, **k: bool(m_started)),
                           **{broken: dict(return_value=(False, "disk full"))})
        out = _flat(result.output)
        assert result.exit_code == 130, out
        assert m["start_service"].call_count == 2 and release
        assert "is stopped" not in out and "Starting the server on whatever is checked out" in out

    @pytest.mark.parametrize("was_running", [True, False])
    def test_interrupted_where_going_back_would_lose_data_it_is_started_again(self, database, backup, was_running):
        database("0001", "0002")
        _killed(ROLLING_BACK, backup)

        def used_until_now(*args, **kwargs):
            upgrade_journal.not_served_file().unlink()
            return True
        starts = iter([KeyboardInterrupt, True, True])
        opened = iter([KeyboardInterrupt, True, True])
        result, m = _again(is_service_running=dict(return_value=was_running), health_check=dict(return_value=False),
                           socket_mode_installed=dict(return_value=True), hold_deploy_gate=dict(return_value=True),
                           deploy_gate_held=dict(return_value=True), start_service=dict(side_effect=starts),
                           release_deploy_gate=dict(side_effect=opened if not was_running else None),
                           stop_service=dict(side_effect=used_until_now))
        assert result.exit_code == 130 and "is stopped" not in _flat(result.output), result.output
        assert m["start_service"].call_count == (2 if was_running else 1)
        m["restore_backup"].assert_not_called()

    def test_a_hangup_does_not_cut_a_repair_short(self, database, backup):
        database("0001", "0002")
        _killed(ROLLING_BACK, backup)
        result, m = _again(checkout_version=dict(
            side_effect=lambda *a, **k: signal.raise_signal(signal.SIGTERM) or (True, None)))
        assert "The earlier upgrade is undone." in _flat(result.output), result.output
        m["restore_backup"].assert_called_once()
