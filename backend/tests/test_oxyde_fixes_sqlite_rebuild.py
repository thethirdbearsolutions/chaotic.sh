"""app/oxyde_fixes/sqlite_table_rebuild.py (CHT-1420): a generated
column alter on SQLite applies, keeps everything but the altered column
exactly as it was, and otherwise refuses without changing anything.

Most tests write a two-migration chain to a temporary project: 0001
builds a table (in the database, and in the record, which can differ,
as 0017 left them), 0002 is a generated-style alter. They run `oxyde
migrate` (tests/oxyde_cli.py) with a copy of backend/oxyde_config.py,
as `just migrate` and `chaotic system upgrade` do. The first tests pin the Oxyde
bugs and the Oxyde source the fix ports: when one fails, Oxyde has
changed, and the fix should be removed or re-checked.
"""
import hashlib
import inspect
import json
import shutil
import sqlite3
import subprocess
import sys
import textwrap
from contextlib import closing
from pathlib import Path

import pytest
from oxyde.core import migration_to_sql
from oxyde.migrations.context import MigrationContext
from oxyde.migrations.replay import SchemaState, replay_migrations

from app.oxyde_fixes import sqlite_table_rebuild
from app.oxyde_fixes.sqlite_table_rebuild import parse_create_table, tokens

from .oxyde_cli import run_oxyde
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
    "indexes": [], "foreign_keys": [], "checks": [], "comment": None,
}
NOTES = {
    "name": "notes",
    "fields": [
        _field("id", "int", primary_key=True, nullable=False),
        _field("title"),
        _field("owner_id", "int"),
        _field("archived_at"),
        _field("status", nullable=False, default="'open'"),
        _field("rank", "int", default="0"),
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

# The database's notes, as the record above would build it; tests swap in
# variants that differ from the record.
NOTES_SQL = (
    'CREATE TABLE notes (id INTEGER PRIMARY KEY, title VARCHAR(255), owner_id INTEGER, '
    "archived_at VARCHAR(255), status VARCHAR(255) NOT NULL DEFAULT 'open', rank INTEGER DEFAULT 0, "
    "FOREIGN KEY (owner_id) REFERENCES owners (id) ON DELETE CASCADE ON UPDATE NO ACTION)"
)
NOTES_INDEXES = [
    'CREATE INDEX "ix_notes_title" ON "notes" ("title")',
    'CREATE UNIQUE INDEX "uq_notes_owner_title" ON "notes" ("owner_id", "title")',
    'CREATE INDEX "ix_notes_live" ON "notes" ("owner_id") WHERE archived_at IS NULL',
]


def _rebuild_op(table: dict, column: str) -> dict:
    old = next(f for f in table["fields"] if f["name"] == column)
    return {
        "type": "alter_column", "table": table["name"], "old_field": old,
        "new_field": dict(old, nullable=False),
        "table_fields": table["fields"], "table_indexes": table["indexes"],
    }


# --- The Oxyde bugs and code, unpatched -------------------------------------


def test_oxyde_still_creates_the_indexes_before_the_rename():
    """If this fails, Oxyde emits the indexes after the RENAME itself:
    drop the reorder."""
    statements = migration_to_sql(json.dumps([_rebuild_op(NOTES, "title")]), "sqlite")
    rename = statements.index('ALTER TABLE "_new_notes" RENAME TO "notes"')
    first_index = min(i for i, s in enumerate(statements) if s.startswith(("CREATE INDEX", "CREATE UNIQUE INDEX")))
    assert first_index < rename, statements


def test_oxyde_alter_column_still_leaves_out_the_foreign_keys():
    """If this fails Oxyde passes them itself: drop `_with_record_constraints`."""
    state = SchemaState()
    state.apply_operation({"type": "create_table", "table": NOTES})
    ctx = MigrationContext(mode="execute", dialect="sqlite", schema_state=state)
    seen = []
    ctx._execute_operation = seen.append  # instance attribute: ahead of the fix on the class
    ctx.alter_column("notes", "title", nullable=False)
    assert seen and "table_fields" in seen[0]
    assert "table_foreign_keys" not in seen[0] and "table_checks" not in seen[0]


def test_oxyde_rebuild_sql_takes_the_foreign_keys_and_checks_it_is_given():
    op = dict(
        _rebuild_op(NOTES, "title"), table_foreign_keys=NOTES["foreign_keys"],
        table_checks=[{"name": "ck", "expression": "rank >= 0"}],
    )
    create = migration_to_sql(json.dumps([op]), "sqlite")[1]
    assert 'FOREIGN KEY ("owner_id") REFERENCES "owners" ("id") ON DELETE CASCADE' in create
    assert "CHECK (rank >= 0)" in create


def test_oxyde_execute_collected_sql_is_still_the_one_the_fix_was_ported_from():
    """`_execute_collected_sql` is ported (to run the probes). If this
    fails, Oxyde changed it: re-port, and update the hash."""
    source = inspect.getsource(sqlite_table_rebuild._original_execute_collected_sql)
    assert hashlib.sha256(source.encode()).hexdigest() == sqlite_table_rebuild.PORTED_FROM


# --- The pieces -------------------------------------------------------------


def test_the_fix_is_applied_in_this_process():
    assert MigrationContext._execute_operation is sqlite_table_rebuild._execute_operation
    assert MigrationContext._execute_collected_sql is sqlite_table_rebuild._execute_collected_sql
    assert MigrationContext.execute is sqlite_table_rebuild._execute


def test_unexpected_rebuild_sql_is_refused_not_guessed_at():
    op = _rebuild_op(NOTES, "title")
    statements = migration_to_sql(json.dumps([op]), "sqlite")
    sqlite_table_rebuild.rebuild_statements(op, statements)  # the shape it was written against
    with pytest.raises(RuntimeError, match="CHT-1420"):
        sqlite_table_rebuild.rebuild_statements(op, [*statements, 'DELETE FROM "notes"'])
    with pytest.raises(RuntimeError, match="CHT-1420"):
        sqlite_table_rebuild.rebuild_statements(op, [s for s in statements if not s.startswith("DROP")])


def test_a_probe_executed_as_sql_fails():
    probe = sqlite_table_rebuild._Probe("notes", "before", {})
    with closing(sqlite3.connect(":memory:")) as c, pytest.raises(sqlite3.OperationalError):
        c.execute(probe)


def test_the_parse_finds_checks_and_not_words_that_contain_check():
    parsed = parse_create_table(
        'CREATE TABLE "t" ("checked_at" TEXT, "a" TEXT COLLATE NOCASE CHECK (length(a) < 10), '
        "b INTEGER NOT NULL ON CONFLICT REPLACE, c AS (a || 'x') STORED, "
        "CONSTRAINT \"named\" CHECK (b > 0), UNIQUE (a, b) ON CONFLICT IGNORE) STRICT"
    )
    assert parsed["checks"] == ["b > 0", "length ( a ) < 10"]
    assert parsed["columns"]["checked_at"] == {}
    assert parsed["columns"]["a"] == {"collate": "nocase"}
    assert parsed["columns"]["b"] == {"on_conflict": ["null:replace"]}
    assert parsed["columns"]["c"] == {"generated": "a || 'x'"}
    assert parsed["table_constraints"] == ["unique ( a , b ) on conflict ignore"]
    assert parsed["options"] == "strict"
    assert tokens("SELECT \"A\"\"b\", 'It''s' -- c\n/* d */") == ["select", 'a"b', ",", "'It''s'"]


# --- Against a real SQLite file, through the real `oxyde migrate` -------------

_SETUP = '''
import json
import os
OWNERS = json.loads({owners!r})
RECORD_NOTES = json.loads({record!r})
DATABASE = json.loads({database!r})
depends_on = None


def upgrade(ctx):
    if ctx._mode == "collect":
        ctx.create_table("owners", fields=OWNERS["fields"])
        ctx.create_table(
            "notes", fields=RECORD_NOTES["fields"], indexes=RECORD_NOTES["indexes"],
            foreign_keys=RECORD_NOTES["foreign_keys"], checks=RECORD_NOTES["checks"],
        )
        return
    for sql in DATABASE:
        ctx.execute(sql)
'''

_ROWS = [
    "INSERT INTO owners (id, name) VALUES (1, 'Ada'), (2, 'Bob')",
    "INSERT INTO notes (id, title, owner_id, archived_at, rank) VALUES "
    "(1, 'one', 1, NULL, 1), (2, 'two', 1, NULL, 2), (3, 'three', 2, NULL, 1)",
]


def _project(tmp_path: Path, alter: str, record: dict = NOTES, notes_sql: str = NOTES_SQL,
             notes_indexes: list[str] = NOTES_INDEXES, extra: list[str] = ()) -> Path:
    """A project directory like backend/: the real oxyde_config.py and a
    migrations directory with 0001 (setup) and 0002 (`alter`, the body of
    upgrade())."""
    project = tmp_path / "project"
    (project / "migrations").mkdir(parents=True)
    shutil.copy(BACKEND / "oxyde_config.py", project / "oxyde_config.py")
    database = [
        "CREATE TABLE owners (id INTEGER PRIMARY KEY, name VARCHAR(255))",
        notes_sql, *notes_indexes, *extra, *_ROWS,
    ]
    (project / "migrations" / "0001_tables.py").write_text(_SETUP.format(
        owners=json.dumps(OWNERS), record=json.dumps(record), database=json.dumps(database),
    ))
    (project / "migrations" / "0002_alter.py").write_text(
        'depends_on = "0001_tables"\n\n\ndef upgrade(ctx):\n' + textwrap.indent(alter, "    ") + "\n"
    )
    return project


def _oxyde(project: Path, *args: str) -> subprocess.CompletedProcess:
    return run_oxyde(project, *args, database=project / "app.db")


def _definition(path: Path, table: str) -> dict:
    """An independent read of everything a table is (not the fix's)."""
    with closing(sqlite3.connect(path)) as c:
        indexes = sorted(
            (name if origin == "c" else "<auto>", unique, origin, partial,
             tuple(c.execute(f"PRAGMA index_xinfo('{name}')").fetchall()),
             c.execute("SELECT sql FROM sqlite_master WHERE name = ?", (name,)).fetchone())
            for (_, name, unique, origin, partial) in c.execute(f"PRAGMA index_list('{table}')")
        )
        return {
            "columns": c.execute(f"PRAGMA table_xinfo('{table}')").fetchall(),
            "indexes": indexes,
            "foreign_keys": sorted(c.execute(f"PRAGMA foreign_key_list('{table}')").fetchall()),
            "rows": c.execute(f"SELECT * FROM '{table}' ORDER BY 1").fetchall(),
        }


def _applied(path: Path) -> list[str]:
    with closing(sqlite3.connect(path)) as c:
        return [r[0] for r in c.execute("SELECT name FROM oxyde_migrations ORDER BY id")]


def _held(project: Path):
    """Apply 0001 alone; returns a function that applies 0002."""
    alter = project / "migrations" / "0002_alter.py"
    alter.rename(alter.with_suffix(".hold"))
    first = _oxyde(project, "migrate")
    assert first.returncode == 0, first.stdout + first.stderr
    return lambda: (alter.with_suffix(".hold").rename(alter), _oxyde(project, "migrate"))[1]


def test_a_generated_alter_changes_only_the_altered_column(tmp_path):
    project = _project(tmp_path, 'ctx.alter_column("notes", "title", nullable=False)')
    then = _held(project)
    db = project / "app.db"
    before = _definition(db, "notes")

    result = then()

    assert result.returncode == 0, result.stdout + result.stderr
    assert "Applied 1 migration" in result.stdout
    after = _definition(db, "notes")
    assert _applied(db) == ["0001_tables", "0002_alter"]
    title = [c for c in after["columns"] if c[1] == "title"]
    assert title == [(1, "title", "VARCHAR(255)", 1, None, 0, 0)]
    assert [c for c in after["columns"] if c[1] != "title"] == [c for c in before["columns"] if c[1] != "title"]
    assert ("status", "VARCHAR(255)", 1, "'open'") in [c[1:5] for c in after["columns"]]
    assert after["indexes"] == before["indexes"] and len(after["indexes"]) == 3
    assert after["foreign_keys"] == before["foreign_keys"]
    assert after["rows"] == before["rows"] and len(after["rows"]) == 3
    with closing(sqlite3.connect(db)) as c:
        assert not c.execute("PRAGMA foreign_key_check").fetchall()


def test_a_recorded_check_survives_the_rebuild(tmp_path):
    record = dict(NOTES, checks=[{"name": "ck_rank", "expression": "rank >= 0"}])
    project = _project(
        tmp_path, 'ctx.alter_column("notes", "title", nullable=False)', record=record,
        notes_sql=NOTES_SQL[:-1] + ", CHECK (rank >= 0))",
    )
    result = _oxyde(project, "migrate")
    assert result.returncode == 0, result.stdout + result.stderr
    with closing(sqlite3.connect(project / "app.db")) as c, pytest.raises(sqlite3.IntegrityError):
        c.execute("INSERT INTO notes (id, title, rank) VALUES (9, 'x', -1)")


def _refused(project: Path, *messages: str) -> str:
    then = _held(project)
    db = project / "app.db"
    before = {t: _definition(db, t) for t in ("notes", "owners")}
    result = then()
    output = result.stdout + result.stderr
    assert result.returncode != 0, output
    assert "CHT-1420" in output, output[-3000:]
    for message in messages:
        assert message in output, output[-3000:]
    assert "Applied" not in result.stdout
    assert _applied(db) == ["0001_tables"]
    assert {t: _definition(db, t) for t in ("notes", "owners")} == before
    return output


def test_a_table_other_tables_point_at_is_refused_not_emptied(tmp_path):
    """Unfixed, the DROP inside the rebuild CASCADE-deleted every note."""
    output = _refused(
        _project(tmp_path, 'ctx.alter_column("owners", "name", nullable=False)'),
        "would fire the ON DELETE", "(from notes)",
    )
    assert "PRAGMA writable_schema as migrations 0019, 0020 and 0056 do" in output
    assert "see the Database section of CLAUDE.md" in output


def test_a_self_referencing_table_is_refused(tmp_path):
    self_ref = {"name": "fk_notes_parent", "columns": ["rank"], "ref_table": "notes", "ref_columns": ["id"],
                "on_delete": "CASCADE", "on_update": "NO ACTION"}
    record = dict(NOTES, foreign_keys=[*NOTES["foreign_keys"], self_ref])
    _refused(
        _project(
            tmp_path, 'ctx.alter_column("notes", "title", nullable=False)', record=record,
            notes_sql=NOTES_SQL[:-1] + ", FOREIGN KEY (rank) REFERENCES notes (id) ON DELETE CASCADE)",
        ),
        "would fire the ON DELETE", "(from itself)",
    )


def test_an_autoincrement_table_is_refused(tmp_path):
    """A rebuild resets sqlite_sequence, so ids would be reused (PR #651
    re-review, R2)."""
    record = dict(NOTES, fields=[dict(NOTES["fields"][0], auto_increment=True), *NOTES["fields"][1:]])
    output = _refused(
        _project(
            tmp_path, 'ctx.alter_column("notes", "title", nullable=False)', record=record,
            notes_sql=NOTES_SQL.replace("id INTEGER PRIMARY KEY,", "id INTEGER PRIMARY KEY AUTOINCREMENT,"),
            extra=["INSERT INTO notes (id, title) VALUES (100, 'high')", "DELETE FROM notes WHERE id = 100"],
        ),
        "uses AUTOINCREMENT",
    )
    assert "_new_" not in output


# Each: how the database's notes differs from the record, and what the
# refusal names. The record is NOTES throughout.
DRIFT = {
    "unrecorded column": (NOTES_SQL.replace("rank INTEGER DEFAULT 0,", "rank INTEGER DEFAULT 0, secret TEXT DEFAULT 'x',"),
                          NOTES_INDEXES, "column secret: dropped"),
    "unrecorded foreign key": (NOTES_SQL.replace("rank INTEGER DEFAULT 0,", "rank INTEGER DEFAULT 0 REFERENCES owners (id),"),
                               NOTES_INDEXES, "foreign key ('rank',) owners"),
    "unrecorded index": (NOTES_SQL, [*NOTES_INDEXES, 'CREATE INDEX "ix_notes_rank" ON "notes" ("rank")'],
                         "index ix_notes_rank: dropped"),
    "lost check": (NOTES_SQL[:-1] + ", CHECK (length(title) < 10))", NOTES_INDEXES, "checks:"),
    "one of two checks": (NOTES_SQL[:-1] + ", CHECK (rank >= 0), CHECK (length(title) < 10))", NOTES_INDEXES,
                          "checks:"),
    "table unique constraint": (NOTES_SQL[:-1] + ", UNIQUE (archived_at))", NOTES_INDEXES,
                                "unique constraint ('archived_at',): dropped"),
    "partial index where": (NOTES_SQL, [*NOTES_INDEXES[:2],
                                        'CREATE INDEX "ix_notes_live" ON "notes" ("owner_id") WHERE archived_at IS NOT NULL'],
                            "index ix_notes_live"),
    "index collate and desc": (NOTES_SQL, ['CREATE INDEX "ix_notes_title" ON "notes" ("title" COLLATE NOCASE DESC)',
                                           *NOTES_INDEXES[1:]], "index ix_notes_title"),
    "on update": (NOTES_SQL.replace("ON UPDATE NO ACTION", "ON UPDATE CASCADE"), NOTES_INDEXES,
                  "'on_update': 'CASCADE'"),
    "referenced column": (NOTES_SQL.replace("REFERENCES owners (id)", "REFERENCES owners"), NOTES_INDEXES,
                          "'references': [None]"),
    "composite foreign key": (NOTES_SQL[:-1] + ", FOREIGN KEY (owner_id, archived_at) REFERENCES owners (id, name))",
                              NOTES_INDEXES, "foreign key ('owner_id', 'archived_at') owners",
                              ["CREATE UNIQUE INDEX ux_owners_id_name ON owners (id, name)"]),
    "another column's type": (NOTES_SQL.replace("archived_at VARCHAR(255)", "archived_at DATETIME"), NOTES_INDEXES,
                              "column archived_at"),
    "another column's collation": (NOTES_SQL.replace("archived_at VARCHAR(255)", "archived_at VARCHAR(255) COLLATE NOCASE"),
                                   NOTES_INDEXES, "'collate': 'nocase'"),
    "the altered column beyond the change": (NOTES_SQL.replace("title VARCHAR(255)", "title TEXT"), NOTES_INDEXES,
                                             "column title"),
}


@pytest.mark.parametrize("drift", DRIFT, ids=list(DRIFT))
def test_what_the_database_has_beyond_the_record_is_refused_not_changed(tmp_path, drift):
    notes_sql, indexes, message, *extra = DRIFT[drift]
    _refused(
        _project(tmp_path, 'ctx.alter_column("notes", "title", nullable=False)', notes_sql=notes_sql,
                 notes_indexes=indexes, extra=extra[0] if extra else ()),
        "would change more than notes.title", message, "first record what the table has",
    )


@pytest.mark.parametrize("earlier", [
    'ctx.alter_column("notes", "archived_at", default="\'x\'")',
    'ctx.add_column("notes", {"name": "body", "python_type": "str", "db_type": None, "nullable": True, '
    '"primary_key": False, "unique": False, "default": None, "auto_increment": False})\n'
    'ctx.execute("UPDATE notes SET body = title")',
    'ctx.execute("UPDATE notes SET rank = 1")',
    'ctx.create_index("notes", {"name": "ix_notes_rank", "fields": ["rank"], "unique": False, "method": None})',
    # PR #651 re-review, R1: the table is named only in a string literal,
    # and the edit is invisible to the comparison (no schema reload), so
    # unrefused the rebuild silently restored ON DELETE CASCADE.
    'ctx.execute("PRAGMA writable_schema = ON")\n'
    'ctx.execute("UPDATE sqlite_master SET sql = replace(sql, \'ON DELETE CASCADE\', \'ON DELETE SET NULL\') '
    'WHERE type = \'table\' AND name = \'notes\'")\n'
    'ctx.execute("PRAGMA writable_schema = OFF")',
    'ctx.execute("UPDATE owners SET name = name WHERE name IN (SELECT name FROM sqlite_schema)")',
], ids=["second alter", "add column", "raw sql", "create index", "writable_schema edit", "schema table"])
def test_an_alter_after_another_change_to_the_table_in_one_migration_is_refused(tmp_path, earlier):
    """Oxyde rebuilds from the record as it was before the migration, so
    the rebuild would undo the earlier change (C2 in the PR review)."""
    _refused(
        _project(tmp_path, earlier + '\nctx.alter_column("notes", "title", nullable=False)'),
        "comes after another change to notes", "Split the migration",
    )


def test_an_alter_on_another_table_in_the_same_migration_is_not_refused(tmp_path):
    project = _project(
        tmp_path, 'ctx.execute("UPDATE owners SET name = name")\nctx.alter_column("notes", "title", nullable=False)',
    )
    result = _oxyde(project, "migrate")
    assert result.returncode == 0, result.stdout + result.stderr


def test_a_composite_primary_key_is_refused_with_a_reason(tmp_path):
    record = dict(NOTES, fields=[dict(f, primary_key=f["name"] in ("id", "rank"), nullable=f["name"] != "id" and f["nullable"])
                                 for f in NOTES["fields"]])
    _refused(
        _project(tmp_path, 'ctx.alter_column("notes", "title", nullable=False)', record=record),
        "composite primary key",
    )


# --- Every table of the real chain -------------------------------------------

_SWEEP = """
import asyncio, json, os, shutil, sys, time, traceback
import app  # applies app/oxyde_fixes, as oxyde_config.py does for `oxyde migrate`
from oxyde import AsyncDatabase, PoolSettings, disconnect_all, execute_raw
from oxyde.migrations.executor import apply_migrations

async def one(path, migrations):
    database = AsyncDatabase(f"sqlite:///{path}", overwrite=True, settings=PoolSettings(max_connections=1))
    await database.connect()
    try:
        try:
            await apply_migrations(migrations_dir=migrations)
            return "applied"
        except Exception as error:
            return str(error)
        finally:
            await execute_raw("PRAGMA journal_mode = DELETE")
    finally:
        await disconnect_all()

def run():
    template, work, chain, plan = sys.argv[1:]
    results = {}
    for table, column, nullable in json.loads(plan):
        directory = os.path.join(work, table)
        migrations = os.path.join(directory, "migrations")
        os.makedirs(migrations)
        for name in os.listdir(chain):
            if name[0].isdigit() and name.endswith(".py"):
                os.symlink(os.path.join(chain, name), os.path.join(migrations, name))
        last = sorted(n for n in os.listdir(chain) if n[0].isdigit() and n.endswith(".py"))[-1][:-3]
        with open(os.path.join(migrations, "9999_sweep.py"), "w") as f:
            f.write(f"depends_on = {last!r}\\n\\ndef upgrade(ctx):\\n"
                    f"    ctx.alter_column({table!r}, {column!r}, nullable={nullable!r})\\n")
        shutil.copy(template, os.path.join(directory, "x.db"))
        results[table] = asyncio.run(one(os.path.join(directory, "x.db"), migrations))
    print(json.dumps(results))
""" + _SETTLE_AND_EXIT


def test_a_no_op_alter_on_every_table_of_the_chain_applies_unchanged_or_is_refused(schema_template, tmp_path):
    """The PR review's sweep: on a database built from the whole chain, a
    no-op `alter_column` on each table either applies and leaves the
    table exactly as it was, or is refused by CHT-1420; nothing else."""
    replayed = replay_migrations(str(BACKEND / "migrations"))
    plan = []
    for table, spec in sorted(replayed["tables"].items()):
        column = next((f for f in spec["fields"] if not f.get("primary_key")), None)
        if column:
            plan.append((table, column["name"], column["nullable"]))
    result = subprocess.run(
        [sys.executable, "-c", _SWEEP, schema_template, str(tmp_path), str(BACKEND / "migrations"), json.dumps(plan)],
        cwd=BACKEND, capture_output=True, text=True, timeout=600, stdin=subprocess.DEVNULL,
    )
    assert result.returncode == 0, result.stderr[-3000:]
    outcomes = json.loads(result.stdout.strip().splitlines()[-1])
    assert set(outcomes) == {t for t, _, _ in plan}
    applied = []
    for table, outcome in outcomes.items():
        if outcome == "applied":
            assert _definition(tmp_path / table / "x.db", table) == _definition(Path(schema_template), table), table
            applied.append(table)
        else:
            assert outcome.startswith("CHT-1420") or "CHT-1420:" in outcome, f"{table}: {outcome}"
    assert applied, "a no-op alter should apply somewhere, or the sweep tests nothing"
