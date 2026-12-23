"""CHT-2369: an upgrade killed at any point is put right by one more
`chaotic system upgrade`. CHT-2381: a migrate that aborted once it was done."""
import json
import os
import signal
import sqlite3
import subprocess
import time
from pathlib import Path
from unittest.mock import patch

import pytest

from cli import system, upgrade_journal
from cli.upgrade_journal import CHANGING, ROLLED_BACK, ROLLING_BACK, STARTING, Unfinished
from test_service_stop_start import _COMMITS, _flat, _upgrade
from test_upgrade_lock import holder_with_a_child  # noqa: F401

OLD, NEW = _COMMITS
MIGRATIONS = {OLD: {"0001"}, NEW: {"0001", "0002"}}


@pytest.fixture
def database(tmp_path, monkeypatch):
    """The server's database, and a function that says what is applied."""
    path = tmp_path / "chaotic.db"
    connection = sqlite3.connect(path)
    connection.execute("CREATE TABLE oxyde_migrations (name TEXT)")
    connection.commit()
    monkeypatch.setattr(system, "DATABASE_PATH", path)
    monkeypatch.setattr(upgrade_journal, "migrations_at", lambda commit: MIGRATIONS.get(commit))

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


def _killed(phase, backup=None, at=None):
    upgrade_journal._write(Unfinished(OLD, NEW, backup, phase, at or time.time()))


# After the stop: nothing has the database open, so a backup may go back.
_STOPPED = {"wait_for_service_settled": dict(return_value="inactive"), "database_in_use": dict(return_value=False)}


def _again(**overrides):
    """The next `system upgrade`, on what the kill left."""
    return _upgrade(args=(), **{
        "create_backup": dict(return_value=Path("/fresh-backup")),
        "cleanup_old_backups": dict(return_value=None),
        "get_current_commit": dict(return_value=NEW),
        **_STOPPED,
        **overrides,
    })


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
        assert m["checkout_version"].call_args.args == (NEW,)
        m["run_migrations"].assert_called_once()
        m["restore_backup"].assert_not_called()
        assert not system.UPGRADE_JOURNAL.exists()

    def test_and_goes_back_to_where_that_one_started_if_it_fails(self, database, backup):
        database("0001", "0002")
        _killed(CHANGING, backup)
        result, m = _again(run_migrations=dict(return_value=(False, "no")))
        assert result.exit_code == 1
        assert m["checkout_version"].call_args.args == (OLD,)
        assert m["restore_backup"].call_args.args[0] == backup  # not the one of the half-migrated database

    def test_it_is_done_if_the_new_version_already_answers(self, database, backup):
        database("0001", "0002")
        _killed(STARTING, backup)
        result, m = _again()
        assert result.exit_code == 0, result.output
        assert "Already on the latest version" in result.output
        m["stop_service"].assert_not_called()
        assert not system.UPGRADE_JOURNAL.exists()

    def test_a_rollback_cut_short_is_completed_not_the_upgrade(self, database, backup):
        database("0001", "0002")
        _killed(ROLLING_BACK, backup)
        result, m = _again()
        assert result.exit_code == 1  # what was asked for, a newer version, did not happen
        assert [c.args for c in m["checkout_version"].call_args_list] == [(OLD,)]
        assert m["restore_backup"].call_args.args[0] == backup
        m["run_migrations"].assert_not_called()
        m["start_service"].assert_called()
        assert not system.UPGRADE_JOURNAL.exists()

    def test_a_no_at_the_prompt_leaves_it_for_later(self, database, backup):
        _killed(ROLLING_BACK, backup)
        with patch("cli.system._confirm_action", return_value=False):
            result, m = _upgrade(args=(), yes=False)
        assert "Nothing was changed" in result.output
        m["checkout_version"].assert_not_called()
        assert upgrade_journal.read().phase == ROLLING_BACK


class TestTheWayBack:
    def test_a_database_still_of_the_old_version_is_kept(self, database, backup):
        back = upgrade_journal.way_back(Unfinished(OLD, NEW, backup, CHANGING, 0))
        assert (back.commit, back.restore, back.as_it_is) == (OLD, None, True)

    def test_a_half_migrated_one_is_replaced_however_old_the_journal(self, database, backup, monkeypatch):
        monkeypatch.setitem(MIGRATIONS, NEW, {"0001", "0002", "0003"})
        database("0001", "0002")
        assert upgrade_journal.way_back(Unfinished(OLD, NEW, backup, CHANGING, 0)).restore == backup

    def test_one_used_since_is_never_replaced(self, database, backup):
        database("0001", "0002")
        assert upgrade_journal.way_back(Unfinished(OLD, NEW, backup, CHANGING, time.time() - 3600)) is None

    def test_without_the_backup_there_is_none(self, database, tmp_path):
        database("0001", "0002")
        assert upgrade_journal.way_back(Unfinished(OLD, NEW, tmp_path / "gone", CHANGING, time.time())) is None

    def test_with_none_a_failure_leaves_the_new_version_and_the_data(self, database, backup):
        database("0001", "0002")
        _killed(CHANGING, backup, at=time.time() - 3600)
        result, m = _again(run_migrations=dict(return_value=(False, "no")))
        assert result.exit_code == 1
        assert "the old version is not put back" in _flat(result.output)
        m["restore_backup"].assert_not_called()
        assert (OLD,) not in [c.args for c in m["checkout_version"].call_args_list]


class TestWithoutAJournal:
    """Killed by a CLI from before there was one."""

    def test_pending_migrations_are_run(self, database):
        result, m = _again()
        assert result.exit_code == 0, result.output
        assert "1 database migration(s) have not run (0002)" in _flat(result.output)
        m["run_migrations"].assert_called_once()

    def test_a_server_that_does_not_answer_is_started(self, database):
        database("0001", "0002")
        answers = iter([False])
        with patch("cli.auto_upgrade._stopped_by_hand", return_value=False):
            result, m = _again(health_check=dict(side_effect=lambda *a, **k: next(answers, True)))
        assert result.exit_code == 0, result.output
        assert "not answering as that version" in _flat(result.output)
        m["start_service"].assert_called()

    def test_one_that_was_stopped_by_hand_is_left_alone(self, database):
        database("0001", "0002")
        with patch("cli.auto_upgrade._stopped_by_hand", return_value=True):
            result, m = _again(health_check=dict(return_value=False))
        assert "Already on the latest version" in result.output
        m["start_service"].assert_not_called()


class TestStatusSaysSo:
    @pytest.mark.parametrize("phase, said", [(CHANGING, True), (ROLLING_BACK, True), (ROLLED_BACK, False)])
    def test_names_the_command(self, phase, said, capsys):
        _killed(phase)
        system._print_unfinished_upgrade()
        assert ("chaotic system upgrade --yes" in _flat(capsys.readouterr().out)) is said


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
