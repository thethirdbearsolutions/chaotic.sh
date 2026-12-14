"""--fake-initial is only for a database with no migration records
(CHT-2263): on one with records, `oxyde migrate 0001_initial --fake`
fake-rolls back and deletes every record after 0001."""
import sqlite3
import subprocess
from unittest.mock import patch

from cli import system
from test_service_stop_start import _upgrade


def _db(tmp_path, records):
    path = tmp_path / "chaotic.db"
    conn = sqlite3.connect(path)
    conn.execute("CREATE TABLE issues (id TEXT)")
    conn.execute("CREATE TABLE users (id TEXT)")
    if records is not None:
        conn.execute("CREATE TABLE oxyde_migrations (name TEXT, applied_at TEXT)")
        conn.executemany(
            "INSERT INTO oxyde_migrations VALUES (?, datetime('now'))",
            [(f"{n:04d}_m",) for n in range(1, records + 1)],
        )
    conn.commit()
    conn.close()
    return path


class TestRecordedMigrationCount:
    def test_missing_file_is_zero(self, tmp_path):
        assert system._recorded_migration_count(tmp_path / "none.db") == 0

    def test_no_table_is_zero(self, tmp_path):
        assert system._recorded_migration_count(_db(tmp_path, None)) == 0

    def test_counts_records(self, tmp_path):
        assert system._recorded_migration_count(_db(tmp_path, 3)) == 3

    def test_unreadable_is_none(self, tmp_path):
        path = tmp_path / "chaotic.db"
        path.write_bytes(b"not a database" * 100)
        assert system._recorded_migration_count(path) is None


def _migrate(db_path, *, fails_with=None, fake_initial=False):
    """run_migrations against `db_path`, with every command mocked; the
    plain `oxyde migrate` fails with `fails_with` output when given."""
    commands = []

    def run(cmd, **kwargs):
        commands.append(cmd)
        if fails_with and cmd == ["uv", "run", "--frozen", "oxyde", "migrate"]:
            raise subprocess.CalledProcessError(1, cmd, output=fails_with, stderr="")
        return subprocess.CompletedProcess(cmd, 0, "", "")

    with patch.object(system, "DATABASE_PATH", db_path), \
            patch.object(system, "run_command", side_effect=run), \
            patch.object(system, "reinstall_cli", return_value=(True, "ok")):
        ok, message = system.run_migrations(fake_initial=fake_initial)
    return ok, message, commands


# What oxyde migrate really prints (it names the object, never the migration).
ALREADY = (
    "⏳ Applying migrations...\n\nFound 1 pending migration(s):\n  - 0042_add_widgets\n\n"
    "Migrating to latest...\n❌ Error applying migrations: Query execution error: Query failed: "
    "error returned from database: (code: 1) table widgets already exists\n"
)
SEVERAL = ALREADY.replace(
    "Found 1 pending migration(s):\n  - 0042_add_widgets",
    "Found 2 pending migration(s):\n  - 0042_add_widgets\n  - 0043_more",
)
DUP_COLUMN = ALREADY.replace("table widgets already exists", "duplicate column name: colour")


class TestAdvice:
    def test_no_records_still_offers_fake_initial(self, tmp_path):
        ok, message, _ = _migrate(_db(tmp_path, None), fails_with=ALREADY)
        assert not ok
        assert "--fake-initial --yes" in message

    def test_records_never_offer_fake_initial(self, tmp_path):
        ok, message, _ = _migrate(_db(tmp_path, 41), fails_with=ALREADY)
        assert not ok
        assert "--fake-initial --yes" not in message
        assert "do not use --fake-initial" in message
        assert "The migration that failed is 0042_add_widgets." in message
        assert f"DATABASE_URL=sqlite+aiosqlite:///{tmp_path}/chaotic.db" in message
        assert "oxyde showmigrations" in message

    def test_several_pending_are_listed_in_order(self, tmp_path):
        _, message, _ = _migrate(_db(tmp_path, 41), fails_with=SEVERAL)
        assert "applying 0042_add_widgets, 0043_more, in that order" in message
        assert "--fake-initial --yes" not in message

    def test_a_duplicate_column_gets_the_same_advice(self, tmp_path):
        _, message, _ = _migrate(_db(tmp_path, 41), fails_with=DUP_COLUMN)
        assert "do not use --fake-initial" in message
        assert "0042_add_widgets" in message

    def test_unreadable_records_never_offer_fake_initial(self, tmp_path):
        path = tmp_path / "chaotic.db"
        path.write_bytes(b"not a database" * 100)
        ok, message, _ = _migrate(path, fails_with=ALREADY)
        assert not ok
        assert "--fake-initial --yes" not in message
        assert "could not be read" in message

    def test_no_migration_name_says_where_to_look(self, tmp_path):
        bare = ALREADY.replace("Found 1 pending migration(s):\n  - 0042_add_widgets\n\n", "")
        _, message, _ = _migrate(_db(tmp_path, 41), fails_with=bare)
        assert "backend/migrations" in message


class TestFakeInitialRefused:
    def test_refused_with_records_and_nothing_runs(self, tmp_path):
        progress_db = _db(tmp_path, 41)
        ok, message, commands = _migrate(progress_db, fake_initial=True)
        assert not ok
        assert "Refusing --fake-initial" in message and "41 recorded" in message
        assert commands == []  # refused before the dependency sync, too
        assert "oxyde showmigrations" in message
        assert system._recorded_migration_count(progress_db) == 41

    def test_refused_on_a_missing_or_tableless_database(self, tmp_path):
        """PR #659 review: faking 0001 on a database with no Chaotic tables
        records a schema that is not there."""
        for path in (tmp_path / "missing.db", tmp_path / "empty.db"):
            if path.name == "empty.db":
                sqlite3.connect(path).close()
            ok, message, commands = _migrate(path, fake_initial=True)
            assert not ok and "no Chaotic tables" in message and commands == []

    def test_refused_with_only_an_empty_records_table(self, tmp_path):
        path = tmp_path / "chaotic.db"
        conn = sqlite3.connect(path)
        conn.execute("CREATE TABLE oxyde_migrations (name TEXT, applied_at TEXT)")
        conn.commit()
        conn.close()
        ok, message, commands = _migrate(path, fake_initial=True)
        assert not ok and "no Chaotic tables" in message and commands == []

    def test_a_tableless_database_is_not_offered_fake_initial(self, tmp_path):
        path = tmp_path / "empty.db"
        sqlite3.connect(path).close()
        _, message, _ = _migrate(path, fails_with=ALREADY)
        assert "--fake-initial --yes" not in message

    def test_after_fake_initial_the_failure_prints_the_exact_command(self, tmp_path):
        _, message, _ = _migrate(_db(tmp_path, None), fails_with=DUP_COLUMN, fake_initial=True)
        assert "even after --fake-initial" in message and "DATABASE_URL=" in message

    def test_allowed_with_no_records(self, tmp_path):
        ok, _, commands = _migrate(_db(tmp_path, None), fake_initial=True)
        assert ok
        assert ["uv", "run", "--frozen", "oxyde", "migrate", "0001_initial", "--fake"] in commands

    def test_upgrade_refuses_before_stopping_the_server(self, tmp_path):
        db = _db(tmp_path, 41)
        with patch.object(system, "DATABASE_PATH", db):
            result, m = _upgrade(args=("--no-backup", "--fake-initial"))
        assert result.exit_code == 1
        assert "Refusing --fake-initial" in result.output
        m["stop_service"].assert_not_called()
        m["run_migrations"].assert_not_called()
