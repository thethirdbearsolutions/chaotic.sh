"""CHT-2421: going back to an older version undoes the database changes that
version does not have."""
import sqlite3
import subprocess

import pytest

from cli.server_ops import ServerOps
from cli import auto_upgrade, downgrade, system, upgrade_journal
from cli.upgrade_journal import CHANGING, WayBack
from test_service_stop_start import _flat, _upgrade
from test_upgrade_killed import _STOPPED

# In these tests the server runs the NEWER commit and goes back to OLDER.
OLDER, NEWER = "0ldc0de", "ab71cd5"
ALL = ["0001_a", "0002_b", "0003_c", "0004_d"]


@pytest.fixture
def server(tmp_path, monkeypatch):
    """A checkout with ALL migrations, a database with those applied, and an
    older version with the first two. `applied(...)` rewrites the record."""
    folder = tmp_path / "server" / auto_upgrade.MIGRATIONS
    folder.mkdir(parents=True)
    for name in ALL:
        (folder / f"{name}.py").write_text("")
    path = tmp_path / "chaotic.db"
    connection = sqlite3.connect(path)
    connection.execute("CREATE TABLE oxyde_migrations (id INTEGER PRIMARY KEY, name TEXT)")
    monkeypatch.setattr(system, "SERVER_DIR", tmp_path / "server")
    monkeypatch.setattr(system, "PROJECT_DIR", tmp_path / "server")
    monkeypatch.setattr(system, "DATABASE_PATH", path)
    monkeypatch.setattr(system, "validate_git_ref", lambda ref: True)
    known = {OLDER: set(ALL[:2]), NEWER: set(ALL)}
    monkeypatch.setattr(upgrade_journal, "migrations_at", lambda ops, commit: known.get(commit))

    def applied(*names):
        connection.execute("DELETE FROM oxyde_migrations")
        connection.executemany("INSERT INTO oxyde_migrations (name) VALUES (?)", [(n,) for n in names])
        connection.commit()

    applied(*ALL)
    applied.folder = folder
    yield applied
    connection.close()


class TestPlan:
    def test_undoes_what_the_older_version_does_not_have(self, server):
        assert downgrade.plan(ServerOps.real(), OLDER) == downgrade.Plan(["0003_c", "0004_d"], "0002_b")

    def test_nothing_to_undo(self, server):
        assert downgrade.plan(ServerOps.real(), NEWER) is None
        server(*ALL[:2])
        assert downgrade.plan(ServerOps.real(), OLDER) is None

    def test_half_undone_goes_on(self, server):
        server(*ALL[:3])
        assert downgrade.plan(ServerOps.real(), OLDER) == downgrade.Plan(["0003_c"], "0002_b")

    def test_applied_out_of_order_is_refused(self, server):
        """Oxyde would undo the last two applied: 0002 and 0004."""
        server("0001_a", "0003_c", "0002_b", "0004_d")
        assert "order of their numbers" in downgrade.plan(ServerOps.real(), OLDER)

    def test_a_file_never_applied_in_between_is_refused(self, server):
        """Oxyde counts files, so it would undo one too many."""
        server("0001_a", "0002_b", "0004_d")
        assert "order of their numbers" in downgrade.plan(ServerOps.real(), OLDER)

    def test_without_the_code_that_can_undo_them(self, server):
        (server.folder / "0004_d.py").unlink()
        assert "0004_d" in downgrade.plan(ServerOps.real(), OLDER)

    def test_unreadable(self, server):
        assert "could not be read" in downgrade.plan(ServerOps.real(), "unheard-of")
        system.DATABASE_PATH.write_text("not a database, but long enough to look at " * 20)
        assert "could not be read" in downgrade.plan(ServerOps.real(), OLDER)

    def test_a_database_without_the_record_needs_nothing(self, server):
        """The older server runs on it as it is."""
        system.DATABASE_PATH.unlink()
        sqlite3.connect(system.DATABASE_PATH).execute("CREATE TABLE issues (id TEXT)").connection.close()
        assert downgrade.plan(ServerOps.real(), OLDER) is None

    def test_no_database(self, server):
        system.DATABASE_PATH.unlink()
        assert downgrade.plan(ServerOps.real(), OLDER) is None


class TestUndo:
    PLAN = downgrade.Plan(["0003_c", "0004_d"], "0002_b")

    def _run(self, monkeypatch, effect):
        calls = []

        def run(cmd, **kwargs):
            calls.append((cmd, kwargs))
            return effect()
        monkeypatch.setattr(system, "run_command", run)
        return downgrade.undo(self.PLAN), calls

    def test_on_the_servers_database(self, server, monkeypatch):
        (ok, message), calls = self._run(monkeypatch, lambda: server(*ALL[:2]))
        assert ok and "0004_d, 0003_c" in message
        [(cmd, kwargs)] = calls
        assert cmd[-2:] == ["migrate", "0002_b"]
        assert kwargs["env"]["DATABASE_URL"].endswith(str(system.DATABASE_PATH))

    def test_what_stays_may_have_been_applied_out_of_order(self, server, monkeypatch):
        server("0001_a", "0003_c", "0002_b", "0004_d")
        monkeypatch.setattr(system, "run_command", lambda *a, **k: server("0001_a", "0003_c", "0002_b"))
        assert downgrade.undo(downgrade.Plan(["0004_d"], "0003_c"))[0]

    def test_an_abort_after_the_work_is_done_is_no_failure(self, server, monkeypatch):
        """CHT-2381."""
        def effect():
            server(*ALL[:2])
            raise subprocess.CalledProcessError(134, "oxyde", "", "Aborted")
        assert self._run(monkeypatch, effect)[0][0]

    @pytest.mark.parametrize("left", [ALL, ALL[:3], ALL[:1]])
    def test_a_clean_exit_with_the_wrong_result_is_a_failure(self, server, monkeypatch, left):
        assert not self._run(monkeypatch, lambda: server(*left))[0][0]

    @pytest.mark.parametrize("error", [
        subprocess.CalledProcessError(1, "oxyde", "", "no such column"), subprocess.TimeoutExpired("oxyde", 120),
        FileNotFoundError("uv")])
    def test_errors_are_said(self, server, monkeypatch, error):
        def effect():
            raise error
        ok, message = self._run(monkeypatch, effect)[0]
        assert not ok and "\n" in message


def _go_back(server, monkeypatch, undo=(True, "undid"), args=(), yes=True, ask=("--allow-downgrade",),
             **overrides):
    """`system upgrade --allow-downgrade` from NEWER to OLDER, noting the order of the steps."""
    steps = []

    def note(name, value):
        return dict(side_effect=lambda *a, **k: steps.append((name, a[0] if a else None)) or value)

    def undoing(plan):
        steps.append(("undo", plan.back_to))
        if undo is KeyboardInterrupt:
            raise undo
        return undo
    monkeypatch.setattr(downgrade, "undo", undoing)
    commits = iter([NEWER])
    backup = system.DATABASE_PATH.with_name("backup")
    backup.write_text("")
    result, mocks = _upgrade(args=("--version", OLDER, *ask, *args), yes=yes, **{
        "get_current_commit": dict(side_effect=lambda: next(commits, OLDER)),
        "resolve_commit": dict(return_value=OLDER),
        "is_ancestor": dict(side_effect=lambda older, newer: (older, newer) == (OLDER, NEWER)),
        "stop_service": note("stop", True), "create_backup": note("backup", backup),
        "cleanup_old_backups": dict(return_value=None), "checkout_version": note("checkout", (True, None)),
        "run_migrations": note("migrate", (True, "ok")), "start_service": note("start", True),
        "restore_backup": note("restore", True), **_STOPPED, **overrides})
    return result, steps, mocks


class TestSystemUpgrade:
    def test_undoes_after_the_backup_and_before_the_checkout(self, server, monkeypatch):
        result, steps, _ = _go_back(server, monkeypatch)
        assert result.exit_code == 0, result.output
        assert "undoes 2 database change(s)" in _flat(result.output)
        assert "Went back to" in result.output and "Upgraded to" not in result.output
        assert [s[0] for s in steps] == ["stop", "backup", "undo", "checkout", "migrate", "start"]

    def test_puts_the_newer_version_and_its_data_back_if_undoing_fails(self, server, monkeypatch):
        result, steps, _ = _go_back(server, monkeypatch, undo=(False, "it broke"))
        assert result.exit_code == 1 and "it broke" in result.output
        assert [s[0] for s in steps] == ["stop", "backup", "undo", "stop", "checkout", "restore", "start"]
        assert ("checkout", NEWER) in steps

    def test_and_if_undoing_is_interrupted(self, server, monkeypatch):
        """Halfway: neither version starts on the database as it is then."""
        result, steps, _ = _go_back(server, monkeypatch, undo=KeyboardInterrupt)
        assert result.exit_code == 130
        assert [s[0] for s in steps] == ["stop", "backup", "undo", "stop", "checkout", "restore", "start"]

    def test_and_if_the_checkout_fails(self, server, monkeypatch):
        outcomes = iter([(False, "disk"), (True, None)])
        result, steps, mocks = _go_back(server, monkeypatch, checkout_version=dict(side_effect=lambda *a, **k: next(outcomes)))
        assert result.exit_code == 1
        mocks["restore_backup"].assert_called_once()

    def test_refuses_before_the_stop_if_it_cannot(self, server, monkeypatch):
        server("0001_a", "0003_c", "0002_b", "0004_d")
        result, steps, _ = _go_back(server, monkeypatch)
        assert result.exit_code == 1 and "Nothing was changed" in result.output
        assert steps == []

    def test_never_unasked_when_git_cannot_say_it_is_older(self, server, monkeypatch):
        unknown = {"is_ancestor": dict(return_value=None)}
        result, steps, _ = _go_back(server, monkeypatch, ask=(), **unknown)
        assert result.exit_code == 1 and "add --allow-downgrade" in _flat(result.output)
        assert steps == []
        result, steps, _ = _go_back(server, monkeypatch, **unknown)
        assert result.exit_code == 0 and ("undo", "0002_b") in steps

    def test_nor_without_a_commit_to_put_back(self, server, monkeypatch):
        result, steps, _ = _go_back(server, monkeypatch, get_current_commit=dict(return_value=None))
        assert result.exit_code == 1 and "which version is running" in _flat(result.output)
        assert steps == []

    def test_needs_a_backup(self, server, monkeypatch):
        result, steps, _ = _go_back(server, monkeypatch, args=("--no-backup",))
        assert result.exit_code == 1 and "needs a backup" in _flat(result.output)
        assert steps == []

    def test_an_upgrade_undoes_nothing(self, server, monkeypatch):
        monkeypatch.setattr(downgrade, "plan", lambda ops, commit: pytest.fail("an upgrade asked what to undo"))
        result, _ = _upgrade()
        assert result.exit_code == 0, result.output


class TestKilled:
    """The journal's way back, when the upgrade that was cut short was going
    to an older version."""

    def _entry(self, monkeypatch, tmp_path, backup=True, says=0):
        path = tmp_path / "backup"
        path.write_text("")
        monkeypatch.setattr(system, "_git_query", lambda args: subprocess.CompletedProcess(args, says, "", ""))
        upgrade_journal._write(upgrade_journal.Unfinished(NEWER, OLDER, path if backup else None, CHANGING, 1.0))
        upgrade_journal.not_served_yet()
        return upgrade_journal.read()

    def test_before_anything_was_undone(self, server, monkeypatch, tmp_path):
        assert upgrade_journal.way_back(ServerOps.real(), self._entry(monkeypatch, tmp_path)).as_it_is

    @pytest.mark.parametrize("left", [ALL[:3], ALL[:2]])
    def test_after_the_backup_goes_back(self, server, monkeypatch, tmp_path, left):
        entry = self._entry(monkeypatch, tmp_path)
        server(*left)
        assert upgrade_journal.way_back(ServerOps.real(), entry) == WayBack(NEWER, tmp_path / "backup")

    def test_not_if_the_older_version_cannot_say_whether_it_served(self, server, monkeypatch, tmp_path):
        entry = self._entry(monkeypatch, tmp_path, says=1)
        server(*ALL[:2])
        assert "may have been used since" in upgrade_journal.way_back(ServerOps.real(), entry)

    def test_half_undone_goes_back_whatever_it_can_say(self, server, monkeypatch, tmp_path):
        """Neither version starts on such a database, so nobody used it."""
        entry = self._entry(monkeypatch, tmp_path, says=1)
        server(*ALL[:3])
        assert upgrade_journal.way_back(ServerOps.real(), entry) == WayBack(NEWER, tmp_path / "backup")

    def test_nor_without_a_backup(self, server, monkeypatch, tmp_path):
        entry = self._entry(monkeypatch, tmp_path, backup=False)
        server(*ALL[:2])
        assert "no backup" in upgrade_journal.way_back(ServerOps.real(), entry)
