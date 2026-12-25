"""CHT-2695: an upgrade that may run out of disk while it puts the old
version back does not begin."""
from unittest.mock import MagicMock

import pytest

from cli import auto_upgrade, disk_space, system, upgrade_journal
from cli.system import PreparedRelease
from test_service_stop_start import _COMMITS, _flat, _upgrade
from test_upgrade_killed import _any_ref, _again, _killed, backup, database  # noqa: F401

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
    assert "it can need 1100 MB, and 1099 MB is free" in said
    assert "Free at least 1 MB more" in said
    assert "The database is 100 MB" in said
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
    assert "it can need 600 MB, and 599 MB is free" in _flat(result.output)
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


def test_a_data_folder_on_a_disk_of_its_own_is_counted_apart(size, monkeypatch):
    monkeypatch.setattr(disk_space, "_same_disk", lambda one, other: False)
    ops = MagicMock()
    frees = {system.DATA_DIR: 500 * MB, system.GLOBAL_CONFIG_DIR: 600 * MB}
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
    assert disk_space.free_space(tmp_path) > 0
    assert disk_space.free_space(tmp_path / "gone") is None
