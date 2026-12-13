"""app/oxyde_fixes/sqlite_table_rebuild.py (CHT-1420): a generated
column alter on SQLite applies, keeps the table's indexes and foreign
keys, and refuses loudly where it would lose data.

The migrations here are generated-style (`ctx.create_table`,
`ctx.alter_column`) in a temporary directory, applied to a real SQLite
file by Oxyde's executor in a child process, as `oxyde migrate` would.
The first tests pin the Oxyde bugs themselves: when one fails, Oxyde
has fixed that part upstream (or changed the code the fix replaces),
and the fix should be removed or re-checked.
"""
import json
import sqlite3
import subprocess
import sys
from contextlib import closing
from pathlib import Path

import pytest
from oxyde.core import migration_to_sql
from oxyde.migrations.context import MigrationContext
from oxyde.migrations.replay import SchemaState

from app.oxyde_fixes import sqlite_table_rebuild

from .test_parent_user_fk_migration import _SETTLE_AND_EXIT

BACKEND = Path(__file__).resolve().parents[1]


def _field(name, python_type="str", **overrides):
    field = {
        "name": name, "python_type": python_type, "db_type": None, "nullable": True,
        "primary_key": False, "unique": False, "default": None, "auto_increment": False,
        "max_length": None, "max_digits": None, "decimal_places": None,
    }
    field.update(overrides)
    return field


OWNERS = {
    "name": "owners",
    "fields": [_field("id", "int", primary_key=True, nullable=False), _field("name")],
    "indexes": [],
    "foreign_keys": [],
    "checks": [],
    "comment": None,
}
NOTES = {
    "name": "notes",
    "fields": [
        _field("id", "int", primary_key=True, nullable=False),
        _field("title"),
        _field("owner_id", "int"),
        _field("archived_at"),
    ],
    "indexes": [
        {"name": "ix_notes_title", "fields": ["title"], "unique": False, "method": None},
        {"name": "uq_notes_owner_title", "fields": ["owner_id", "title"], "unique": True, "method": None},
        {"name": "ix_notes_live", "fields": ["owner_id"], "unique": False, "method": None,
         "where": "archived_at IS NULL"},
    ],
    "foreign_keys": [
        {"name": "fk_notes_owner", "columns": ["owner_id"], "ref_table": "owners", "ref_columns": ["id"],
         "on_delete": "CASCADE", "on_update": "NO ACTION"},
    ],
    "checks": [],
    "comment": None,
}


def _rebuild_op(table: dict, column: str) -> dict:
    old = next(f for f in table["fields"] if f["name"] == column)
    return {
        "type": "alter_column", "table": table["name"], "old_field": old,
        "new_field": dict(old, nullable=False),
        "table_fields": table["fields"], "table_indexes": table["indexes"],
    }


# --- The Oxyde bugs, unpatched -------------------------------------------


def test_oxyde_still_creates_the_indexes_before_the_rename():
    """Oxyde's own rebuild SQL, before the fix reorders it. If this fails,
    Oxyde emits the indexes after the RENAME itself: drop the reorder."""
    statements = migration_to_sql(json.dumps([_rebuild_op(NOTES, "title")]), "sqlite")
    rename = statements.index('ALTER TABLE "_new_notes" RENAME TO "notes"')
    first_index = min(i for i, s in enumerate(statements) if s.startswith(("CREATE INDEX", "CREATE UNIQUE INDEX")))
    assert first_index < rename, statements


def test_oxyde_alter_column_still_leaves_out_the_foreign_keys():
    """Oxyde's MigrationContext.alter_column builds the rebuild without
    the record's foreign keys. If this fails it passes them itself: drop
    `_with_record_constraints`."""
    state = SchemaState()
    state.apply_operation({"type": "create_table", "table": NOTES})
    ctx = MigrationContext(mode="execute", dialect="sqlite", schema_state=state)
    seen = []
    ctx._execute_operation = seen.append  # instance attribute: ahead of the fix on the class
    ctx.alter_column("notes", "title", nullable=False)
    assert seen and "table_fields" in seen[0]
    assert "table_foreign_keys" not in seen[0] and "table_checks" not in seen[0]


def test_oxyde_rebuild_sql_takes_the_foreign_keys_it_is_given():
    """The fix relies on Oxyde's SQL generator honouring
    `table_foreign_keys`; this is the generator, without the fix."""
    op = dict(_rebuild_op(NOTES, "title"), table_foreign_keys=NOTES["foreign_keys"])
    create = migration_to_sql(json.dumps([op]), "sqlite")[1]
    assert 'FOREIGN KEY ("owner_id") REFERENCES "owners" ("id") ON DELETE CASCADE' in create


# --- The fix is in place wherever migrations run ---------------------------


def test_the_fix_is_applied_in_this_process():
    assert MigrationContext._execute_operation is sqlite_table_rebuild._execute_operation


def test_oxyde_migrate_loads_the_fix_through_oxyde_config():
    """`oxyde migrate` (`just migrate`, `chaotic system install|upgrade`)
    imports nothing of Chaotic's but oxyde_config.py, which imports `app`."""
    script = (
        "from oxyde.migrations.config import load_config\n"
        "assert load_config() is not None\n"
        "from oxyde.migrations.context import MigrationContext\n"
        "print(MigrationContext._execute_operation.__module__)\n"
    )
    result = subprocess.run(
        [sys.executable, "-c", script], cwd=BACKEND, capture_output=True, text=True, timeout=60,
        stdin=subprocess.DEVNULL,
    )
    assert result.returncode == 0, result.stderr
    assert result.stdout.strip() == "app.oxyde_fixes.sqlite_table_rebuild"


def test_unexpected_rebuild_sql_is_refused_not_guessed_at():
    statements = migration_to_sql(json.dumps([_rebuild_op(NOTES, "title")]), "sqlite")
    sqlite_table_rebuild.rebuild_statements("notes", statements)  # the shape it was written against
    with pytest.raises(RuntimeError, match="CHT-1420"):
        sqlite_table_rebuild.rebuild_statements("notes", [*statements, 'DELETE FROM "notes"'])
    with pytest.raises(RuntimeError, match="CHT-1420"):
        sqlite_table_rebuild.rebuild_statements("notes", [s for s in statements if not s.startswith("DROP")])


# --- Against a real SQLite file --------------------------------------------

_MIGRATE = """
import asyncio, os, sys, time, traceback
import app  # applies app/oxyde_fixes, as oxyde_config.py does for `oxyde migrate`
from oxyde import AsyncDatabase, PoolSettings, disconnect_all, execute_raw
from oxyde.migrations.executor import apply_migrations

async def main(path, migrations_dir):
    database = AsyncDatabase(f"sqlite:///{path}", overwrite=True, settings=PoolSettings(max_connections=1))
    await database.connect()
    try:
        try:
            await apply_migrations(migrations_dir=migrations_dir)
        finally:
            await execute_raw("PRAGMA journal_mode = DELETE")
    finally:
        await disconnect_all()

def run():
    asyncio.run(main(sys.argv[1], sys.argv[2]))
""" + _SETTLE_AND_EXIT

_HEADER = "from json import loads\nOWNERS = loads({owners!r})\nNOTES = loads({notes!r})\n"

# 0001: both tables as generated migrations create them, plus rows.
_CREATE = """
depends_on = None

def upgrade(ctx):
    ctx.create_table("owners", fields=OWNERS["fields"])
    {notes}
    ctx.execute("INSERT INTO owners (id, name) VALUES (1, 'Ada'), (2, 'Bob')")
    ctx.execute(
        "INSERT INTO notes (id, title, owner_id, archived_at) VALUES "
        "(1, 'one', 1, NULL), (2, 'two', 1, '2026-01-01'), (3, 'three', 2, NULL)"
    )
"""
_RECORDED = (
    'ctx.create_table("notes", fields=NOTES["fields"], indexes=NOTES["indexes"], '
    'foreign_keys=NOTES["foreign_keys"])'
)

_ALTER = """
depends_on = "0001_tables"

def upgrade(ctx):
    ctx.alter_column({table!r}, {column!r}, nullable=False)
"""


def _write_chain(directory: Path, alter_table: str, alter_column: str, notes: str = _RECORDED) -> None:
    header = _HEADER.format(owners=json.dumps(OWNERS), notes=json.dumps(NOTES))
    (directory / "0001_tables.py").write_text(header + _CREATE.format(notes=notes))
    (directory / "0002_alter.py").write_text(_ALTER.format(table=alter_table, column=alter_column))


def _migrate(path: Path, migrations: Path) -> subprocess.CompletedProcess:
    return subprocess.run(
        [sys.executable, "-c", _MIGRATE, str(path), str(migrations)],
        cwd=BACKEND, capture_output=True, text=True, timeout=300, stdin=subprocess.DEVNULL,
    )


def _schema(path: Path, table: str) -> dict:
    with closing(sqlite3.connect(path)) as c:
        indexes = {
            name: (unique, partial, [col for (_, _, col) in c.execute(f"PRAGMA index_info('{name}')")])
            for (_, name, unique, origin, partial) in c.execute(f"PRAGMA index_list('{table}')")
            if origin == "c"
        }
        return {
            "indexes": indexes,
            "foreign_keys": sorted((r[3], r[2], r[6]) for r in c.execute(f"PRAGMA foreign_key_list('{table}')")),
            "columns": {r[1]: r[2] for r in c.execute(f"PRAGMA table_info('{table}')")},
            "partial_sql": c.execute(
                "SELECT sql FROM sqlite_master WHERE name = 'ix_notes_live'"
            ).fetchone(),
            "rows": c.execute(f"SELECT * FROM {table} ORDER BY id").fetchall(),
            "applied": [r[0] for r in c.execute("SELECT name FROM oxyde_migrations ORDER BY id")],
        }


@pytest.fixture
def chain(tmp_path):
    migrations = tmp_path / "migrations"
    migrations.mkdir()
    return tmp_path / "rebuild.db", migrations


def test_a_generated_alter_keeps_the_indexes_and_foreign_keys(chain):
    path, migrations = chain
    _write_chain(migrations, "notes", "title")
    (migrations / "0002_alter.py").rename(migrations / "0002_alter.py.hold")
    first = _migrate(path, migrations)
    assert first.returncode == 0, first.stderr
    before = _schema(path, "notes")
    (migrations / "0002_alter.py.hold").rename(migrations / "0002_alter.py")

    result = _migrate(path, migrations)

    assert result.returncode == 0, result.stderr
    after = _schema(path, "notes")
    assert after["applied"] == ["0001_tables", "0002_alter"]
    assert after["columns"] == before["columns"]
    assert after["indexes"] == before["indexes"] == {
        "ix_notes_title": (0, 0, ["title"]),
        "uq_notes_owner_title": (1, 0, ["owner_id", "title"]),
        "ix_notes_live": (0, 1, ["owner_id"]),
    }
    assert after["partial_sql"] == before["partial_sql"]
    assert after["foreign_keys"] == before["foreign_keys"] == [("owner_id", "owners", "CASCADE")]
    assert after["rows"] == before["rows"] and len(after["rows"]) == 3
    with closing(sqlite3.connect(path)) as c:
        assert c.execute("SELECT \"notnull\" FROM pragma_table_info('notes') WHERE name = 'title'").fetchone() == (1,)
        assert not c.execute("PRAGMA foreign_key_check").fetchall()
        assert not c.execute(
            "SELECT name FROM sqlite_temp_master UNION SELECT name FROM sqlite_master WHERE name LIKE '%cht1420%'"
        ).fetchall()


def _refused(path, migrations, message):
    result = _migrate(path, migrations)
    assert result.returncode != 0
    assert "CHT-1420" in result.stderr and message in result.stderr, result.stderr[-2000:]
    return _schema(path, "notes"), _schema(path, "owners")


def test_a_table_other_tables_point_at_is_refused_not_emptied(chain):
    """Unfixed, the DROP inside the rebuild CASCADE-deleted every note."""
    path, migrations = chain
    _write_chain(migrations, "owners", "name")

    notes, owners = _refused(path, migrations, "would fire the ON DELETE")
    # The refusal says how to do it instead, and where that is written down.
    again = _migrate(path, migrations).stderr
    assert "PRAGMA writable_schema as migrations 0019, 0020 and 0056 do" in again
    assert "see the Database section of CLAUDE.md" in again

    assert len(notes["rows"]) == 3 and len(owners["rows"]) == 2
    assert notes["applied"] == ["0001_tables"]
    assert owners["columns"]["name"] == "VARCHAR(255)"
    with closing(sqlite3.connect(path)) as c:
        assert c.execute("SELECT \"notnull\" FROM pragma_table_info('owners') WHERE name = 'name'").fetchone() == (0,)


def test_a_self_referencing_table_is_refused(chain):
    path, migrations = chain
    NOTES_SELF = dict(NOTES, foreign_keys=[*NOTES["foreign_keys"], {
        "name": "fk_notes_parent", "columns": ["owner_id"], "ref_table": "notes", "ref_columns": ["id"],
        "on_delete": "CASCADE", "on_update": "NO ACTION",
    }])
    header = _HEADER.format(owners=json.dumps(OWNERS), notes=json.dumps(NOTES_SELF))
    _write_chain(migrations, "notes", "title")
    (migrations / "0001_tables.py").write_text(header + _CREATE.format(notes=_RECORDED))

    notes, _ = _refused(path, migrations, "would fire the ON DELETE")

    assert len(notes["rows"]) == 3 and notes["applied"] == ["0001_tables"]


# A table whose database has more than its record holds, as 0017 left
# many: built by hand in execute mode, recorded without the extra.
_UNRECORDED_FK = """if ctx._mode == "collect":
        ctx.create_table("notes", fields=NOTES["fields"], indexes=NOTES["indexes"])
    else:
        ctx.execute(
            'CREATE TABLE notes (id INTEGER PRIMARY KEY, title VARCHAR(255), '
            'owner_id INTEGER REFERENCES owners (id) ON DELETE CASCADE, archived_at VARCHAR(255))'
        )
        ctx.execute('CREATE INDEX "ix_notes_title" ON "notes" ("title")')
        ctx.execute('CREATE UNIQUE INDEX "uq_notes_owner_title" ON "notes" ("owner_id", "title")')
        ctx.execute('CREATE INDEX "ix_notes_live" ON "notes" ("owner_id") WHERE archived_at IS NULL')"""

_UNRECORDED_INDEX = """if ctx._mode == "collect":
        ctx.create_table("notes", fields=NOTES["fields"], indexes=NOTES["indexes"][:1],
                         foreign_keys=NOTES["foreign_keys"])
    else:
        ctx.create_table("notes", fields=NOTES["fields"], indexes=NOTES["indexes"],
                         foreign_keys=NOTES["foreign_keys"])"""


@pytest.mark.parametrize("notes, message", [
    (_UNRECORDED_FK, "drop a foreign key the record does not hold"),
    (_UNRECORDED_INDEX, "drop or change an index the record does not hold"),
], ids=["foreign_key", "index"])
def test_what_the_record_lacks_is_refused_not_dropped(chain, notes, message):
    path, migrations = chain
    _write_chain(migrations, "notes", "title", notes=notes)

    after, _ = _refused(path, migrations, message)
    assert "first record what the table has in the migration state" in _migrate(path, migrations).stderr

    assert after["applied"] == ["0001_tables"]
    assert len(after["rows"]) == 3
    assert after["foreign_keys"] == [("owner_id", "owners", "CASCADE")]
    assert set(after["indexes"]) == {"ix_notes_title", "uq_notes_owner_title", "ix_notes_live"}
