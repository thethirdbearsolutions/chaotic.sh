"""CHT-2695: an upgrade that may run out of disk while it puts the old
version back does not begin."""
import contextlib
import os
import sqlite3
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest

from cli import auto_upgrade, disk_space, system, upgrade_journal
from cli.system import PreparedRelease
from test_service_stop_start import _COMMITS, _flat, _upgrade
from test_upgrade_killed import TestAStuckVersion as _Stuck, _any_ref, _again, _checkouts, _killed, backup, database  # noqa: F401

OLD, NEW = _COMMITS
MB = disk_space.MB
_CHANGED_SOMETHING = ("prepare_release", "stop_service", "create_backup", "checkout_version", "run_migrations")


@pytest.fixture
def size(database, monkeypatch):  # noqa: F811
    """Says how big the database is."""
    def says(count):
        monkeypatch.setattr(disk_space, "_database_size", lambda: count)
    says(100 * MB)
    return says


def _try(free, args=(), **overrides):
    frees = iter(free if isinstance(free, list) else [free])
    last = [None]

    def free_space(path):
        last[0] = next(frees, last[0])
        return last[0]

    return _upgrade(args=args, **{
        "free_space": dict(side_effect=free_space),
        "prepare_release": dict(return_value=PreparedRelease(True, "ready")),
        "create_backup": dict(return_value=None), "cleanup_old_backups": dict(return_value=None), **overrides})


def test_refuses_before_it_touches_anything_and_says_how_much(size):
    result, m = _try(1099 * MB)
    said = _flat(result.output)
    assert result.exit_code == 1
    # Five times the database, 100 MB for the changes and 500 for the build.
    assert "this can need 1100 MB, and 1099 MB is free" in said
    assert "That is 500 MB for copies of the database, 500 MB to build the new version, 100 MB to spare." in said
    assert "Free at least 1 MB more there" in said
    assert "Nothing was changed and the server was not stopped." in said
    for name in _CHANGED_SOMETHING:
        m[name].assert_not_called()


def test_goes_ahead_with_just_enough(size):
    result, _ = _try(1100 * MB)
    assert result.exit_code == 0, result.output
    assert "free disk space" not in _flat(result.output)


def test_it_is_asked_before_the_question(size):
    result, _ = _upgrade(args=(), yes=False, free_space=dict(return_value=MB))
    assert result.exit_code == 1
    assert "[y/N]" not in result.output


def test_looks_again_once_the_new_version_is_built(size):
    """The build used up what the check had seen."""
    result, m = _try([1100 * MB, 599 * MB])
    assert result.exit_code == 1
    said = _flat(result.output)
    # What the next run asks for, which looks at the build again.
    assert "this can need 1100 MB, and 599 MB is free" in said and "Free at least 501 MB more" in said
    m["prepare_release"].assert_called_once()
    for name in _CHANGED_SOMETHING[1:]:
        m[name].assert_not_called()


def test_and_goes_on_if_the_build_left_enough(size):
    assert _try([1100 * MB, 600 * MB])[0].exit_code == 0


@pytest.mark.parametrize("applied, args, need", [
    (("0001",), (), 500), (("0001", "0002"), (), 300), (("0001",), ("--no-backup",), 200),
    (("0001", "0002"), ("--no-backup",), 0)])
def test_needs_less_when_there_is_less_to_change_or_to_put_back(size, database, applied, args, need):  # noqa: F811
    database(*applied)
    assert _try((need + 600) * MB, args)[0].exit_code == 0
    assert _try((need + 599) * MB, args)[0].exit_code == 1


def test_does_not_refuse_when_it_cannot_tell(size):
    assert _try([None])[0].exit_code == 0


def test_one_that_was_cut_short_is_finished_all_the_same(size, backup, database):  # noqa: F811
    """Its server is likely down: this is the way up. But it says so."""
    _killed(upgrade_journal.CHANGING, backup)
    result, m = _again(free_space=dict(return_value=MB))
    assert result.exit_code == 0, result.output
    assert "There may not be enough free disk space" in _flat(result.output)
    m["run_migrations"].assert_called_once()


def test_a_nightly_run_holds_back_and_records_why(size, monkeypatch):
    run = auto_upgrade.UnattendedRun()
    monkeypatch.setattr(auto_upgrade, "_run", run)
    for name in ("check_server", "check_holds", "hand_over"):
        monkeypatch.setattr(auto_upgrade, name, lambda *a, **k: None)
    result, m = _try(MB)
    assert result.exit_code == 0, result.output
    assert (run.outcome, run.reason) == ("held", "There is not enough free disk space on the server to upgrade it safely.")
    m["stop_service"].assert_not_called()


def test_one_that_is_put_back_warns_too(size, backup, database):  # noqa: F811
    database("0001", "0002")
    _killed(upgrade_journal.ROLLING_BACK, backup)
    result, m = _again(free_space=dict(return_value=299 * MB))
    said = _flat(result.output)
    assert "putting 19ae385 back was cut short" in said and "this can need 300 MB, and 299 MB is free" in said, said
    m["restore_backup"].assert_called_once()


def test_the_cure_for_a_version_that_does_not_work_is_let_through(size, backup, database):  # noqa: F811
    database("0001", "0002")
    _killed(upgrade_journal.STARTING, backup, served=True, failed=[NEW])
    result, m = _Stuck()._upgrade_by_hand(free_space=dict(return_value=MB))
    assert "There may not be enough" in _flat(result.output)
    assert result.exit_code == 0 and _checkouts(m) == ["fixed"], result.output


@pytest.mark.parametrize("state, code", [("failed", 0), ("activating", 0), ("inactive", 1)])
def test_a_server_that_keeps_failing_is_not_kept_down(size, state, code):
    """This may be what mends it. One that was stopped is as good as up."""
    result, _ = _try(MB, is_service_running=dict(return_value=False), service_state=dict(return_value=state))
    assert result.exit_code == code, result.output


def test_finishing_one_that_looks_done_only_warns(size, monkeypatch):
    monkeypatch.setattr(upgrade_journal, "whats_missing", lambda *a: "the database is behind")
    result, _ = _try(MB, resolve_commit=dict(return_value=OLD))
    assert "Finishing the upgrade" in _flat(result.output) and result.exit_code == 0, result.output


def test_nothing_is_built_for_a_version_that_is_there(size, database):  # noqa: F811
    database()
    with contextlib.closing(sqlite3.connect(system.DATABASE_PATH)) as conn:
        for table in system._APP_TABLES:
            conn.execute(f"CREATE TABLE {table} (id TEXT)")
    assert _try(600 * MB, ("--fake-initial",), resolve_commit=dict(return_value=OLD))[0].exit_code == 0
    assert _try(599 * MB, ("--fake-initial",), resolve_commit=dict(return_value=OLD))[0].exit_code == 1


def test_going_back_changes_the_database_too(size, database, monkeypatch):  # noqa: F811
    database("0001", "0002")
    monkeypatch.setattr(upgrade_journal, "migrations_at", lambda *a: ["0001"])
    assert disk_space._copies(MagicMock(), OLD, False) == 5


def _file(path, count):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(b"x" * count)
    return path


def test_a_build_that_is_there_is_not_asked_for_again(size, tmp_path, monkeypatch):
    monkeypatch.setattr(system, "STAGING_DIR", tmp_path / "staging")
    assert disk_space._for_build() == 500 * MB
    _file(tmp_path / "staging" / "deep" / "file", 2 * MB)
    assert 497 * MB < disk_space._for_build() <= 498 * MB


def test_counts_what_the_upgrade_removes_itself(size, tmp_path, monkeypatch):
    size(3 * MB)
    monkeypatch.setattr(disk_space, "_copies", lambda *a: 5)
    monkeypatch.setattr(system, "DATA_DIR", tmp_path)
    need = lambda: round(disk_space._for_copies(None, NEW, False) / MB)  # noqa: E731
    assert need() == 15
    for n in range(system.MAX_BACKUPS + 1):
        os.utime(_file(tmp_path / f"chaotic.db.backup-2026010{n + 1}-000000", MB), (n, n))
    assert need() == 13  # the two oldest go once there is a new one
    _file(tmp_path / f"{system._UNFINISHED_BACKUP}20260201-000000", 4 * MB)
    assert need() == 9
    monkeypatch.setattr(disk_space, "_copies", lambda *a: 1)
    assert need() == 0  # the leftovers go first
    system._clear_unfinished_backups()
    assert need() == 3  # but no other goes before the backup is made


def test_a_nightly_run_asks_before_it_hands_over(size, monkeypatch):
    monkeypatch.setattr(auto_upgrade, "_run", auto_upgrade.UnattendedRun())
    for name in ("check_server", "check_holds"):
        monkeypatch.setattr(auto_upgrade, name, lambda *a, **k: None)
    monkeypatch.setattr(auto_upgrade, "hand_over", lambda *a: pytest.fail("it built the new CLI first"))
    assert "enough free disk space" in _flat(_try(MB)[0].output)


def test_sizes_never_say_there_is_enough_when_there_is_not():
    assert (disk_space._size(1100 * MB, up=True), disk_space._size(1100 * MB - 1)) == ("1100 MB", "1099 MB")
    assert disk_space._size(100 * MB + 1, up=True) == "101 MB"
    count = 15 * 1024 * MB + 1
    assert (disk_space._size(count, up=True), disk_space._size(count - 2)) == ("15.1 GB", "14.9 GB")


def test_which_folders_share_a_disk(tmp_path, monkeypatch):
    here, there = SimpleNamespace(st_dev=1), SimpleNamespace(st_dev=2)
    monkeypatch.setattr(disk_space, "os", SimpleNamespace(stat=lambda path: here if path == "a" else there))
    space = {"a": SimpleNamespace(total=9, free=5 * MB), "b": SimpleNamespace(total=8, free=5 * MB),
             "pool": SimpleNamespace(total=9, free=5 * MB)}
    monkeypatch.setattr(disk_space, "shutil", SimpleNamespace(disk_usage=space.get))
    assert disk_space._same_disk("b", "b")
    assert not disk_space._same_disk("a", "b")
    assert disk_space._same_disk("a", "pool")  # volumes of one pool


def test_a_missing_data_folder_does_not_turn_it_off(size, tmp_path, monkeypatch):
    monkeypatch.setattr(system, "DATA_DIR", tmp_path / "gone" / "data")
    ops = MagicMock()
    ops.probe.free_space.side_effect = lambda path: MB if path.exists() else None
    assert not disk_space.enough(ops, NEW, no_backup=False, build=True)


def test_a_data_folder_on_a_disk_of_its_own_is_counted_apart(size, monkeypatch):
    monkeypatch.setattr(disk_space, "_same_disk", lambda one, other: False)
    system.DATA_DIR.mkdir(parents=True, exist_ok=True)
    ops = MagicMock()
    frees = {system.DATA_DIR: 600 * MB, system.GLOBAL_CONFIG_DIR: 600 * MB}
    ops.probe.free_space.side_effect = frees.get
    assert disk_space.enough(ops, NEW, no_backup=False, build=True)
    for path in frees:
        ops.probe.free_space.side_effect = {**frees, path: frees[path] - 1}.get
        assert not disk_space.enough(ops, NEW, no_backup=False, build=True)


def test_the_size_counts_what_is_still_in_the_wal(tmp_path, monkeypatch):
    monkeypatch.setattr(system, "DATABASE_PATH", tmp_path / "chaotic.db")
    assert disk_space._database_size() == 0
    (tmp_path / "chaotic.db").write_bytes(b"x" * 10)
    (tmp_path / "chaotic.db-wal").write_bytes(b"x" * 5)
    assert disk_space._database_size() == 15


def test_free_space_is_what_the_system_says(tmp_path):
    assert system.free_space(tmp_path) > 0
    assert system.free_space(tmp_path / "gone") is None
