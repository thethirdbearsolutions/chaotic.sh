"""A migration that deletes or rewrites existing data says so (CHT-1461).

A server that upgrades itself (`chaotic system auto-upgrade`) must not run
such a migration with nobody watching. It decides from what the migration
declares at module level:

    changes_existing_data = False
    changes_existing_data = "removes every closed sprint's draft notes"

The string is the reason, shown to whoever runs the server. The upgrade
code holds back on a string, and on a migration that declares nothing
(`declared_data_change` in cli/src/cli/auto_upgrade.py; docs/self-upgrade.md).

These tests keep the declaration honest: every migration after 0067 must
have one, and one that says False is run, statement by statement, on a
database at its predecessor to see what it touches. What counts:

- UPDATE of a column that existed before the migration;
- DELETE from, or DROP of, a table that existed before;
- a table or column that existed before and is missing after any one of
  the statements, dropped or renamed, even if it is made again later;
- INSERT OR REPLACE / REPLACE INTO;
- a hand-made edit of the stored schema (`writable_schema`), which can
  make existing rows unreadable;
- a trigger, which can do any of this to rows later;
- in the source outside downgrade(): a string that mentions UPDATE, DELETE,
  DROP, REPLACE or RENAME and was not itself one of the statements run. The
  test database is empty, so a branch that depends on the data is not
  reached, and a statement put together from values cannot be judged;
- there too, a call that drops, renames or alters a table or column (an
  alter is a table rebuild on SQLite), open(), and an import that reaches
  files or the application's own code.

Adding tables, columns and indexes, filling in a column the migration
itself added, and inserting rows do not count.
"""
import ast
import json
import re
import shutil
import sqlite3
import subprocess
import sys
from contextlib import closing

import pytest

from .test_parent_user_fk_migration import BACKEND, _SETTLE_AND_EXIT, _migrate

MIGRATIONS = BACKEND / "migrations"
# Shipped before the rule. A server that still has to run one of these holds
# back once and says that the migration does not declare anything.
LAST_WITHOUT_DECLARATION = 67

_COLLECT = """
import asyncio, importlib.util, json, os, sys, time, traceback
from oxyde import AsyncDatabase, PoolSettings, disconnect_all
from oxyde.migrations.context import MigrationContext

async def main(path, migration):
    database = AsyncDatabase(f"sqlite:///{path}", overwrite=True, settings=PoolSettings(max_connections=1))
    await database.connect()
    import app.oxyde_models  # noqa: F401
    spec = importlib.util.spec_from_file_location("migration_under_test", migration)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    try:
        ctx = MigrationContext(mode="execute", dialect="sqlite", db_conn=database)
        module.upgrade(ctx)
        print(json.dumps([s for s in getattr(ctx, "_sql_statements", []) if isinstance(s, str)]))
    finally:
        await disconnect_all()

def run():
    asyncio.run(main(sys.argv[1], sys.argv[2]))
""" + _SETTLE_AND_EXIT

_SCHEMA_TABLES = {"sqlite_master", "sqlite_schema", "sqlite_temp_master"}
_EDITS_SCHEMA = re.compile(r"\b(UPDATE|DELETE|INTO)\b.{0,40}?\bsqlite_(master|schema)\b", re.I | re.S)
_REACHES_OUT = {"os", "io", "shutil", "pathlib", "subprocess", "sqlite3", "app"}
_REPLACES = re.compile(r"\bREPLACE\s+INTO\b|\bOR\s+REPLACE\b", re.I)
_SUSPECT = re.compile(
    # Lower case only where it can be nothing but SQL: "update" is a word.
    r"\b(UPDATE|DELETE|DROP|REPLACE|RENAME|(?i:delete\s+from|drop\s+(table|column)|replace\s+into|or\s+replace"
    r"|rename\s+(to|column)|do\s+update|update\s.*\sset))\b"
    r"|^\s*(?i:update|delete|drop|replace|alter\s+table\s+\S*\s*(drop|rename))\b", re.S)


def _collect_statements(path, migration) -> list[str]:
    result = subprocess.run([sys.executable, "-c", _COLLECT, str(path), str(migration)], cwd=BACKEND,
                            capture_output=True, text=True, timeout=120, stdin=subprocess.DEVNULL)
    assert result.returncode == 0, result.stderr[-2000:]
    return json.loads(result.stdout.splitlines()[-1])


def _columns(connection) -> dict[str, set[str]]:
    tables = [r[0] for r in connection.execute("SELECT name FROM sqlite_master WHERE type = 'table'")]
    return {t: {r[1] for r in connection.execute(f'PRAGMA table_info("{t}")')} for t in tables}


def _triggers(connection) -> set[tuple[str, str]]:
    return {tuple(r) for r in connection.execute(
        "SELECT name, tbl_name FROM sqlite_master WHERE type = 'trigger' "
        "UNION SELECT name, tbl_name FROM sqlite_temp_master WHERE type = 'trigger'")}


def _trigger_writes(connection, name, table, before) -> set[str]:
    """What trigger `name` on `table` writes to in the tables that were
    there `before`. One that only keeps the migration's own tables in step
    changes nobody's data. SQLite compiles a table's triggers into every
    write to it, and names the one each action comes from."""
    columns = [r[1] for r in connection.execute(f'PRAGMA table_info("{table}")')]
    actions = []

    def authorize(action, first, _second, _database, trigger):
        if trigger == name:
            actions.append((action, first))
        return sqlite3.SQLITE_OK

    connection.set_authorizer(authorize)
    try:
        connection.execute(f'EXPLAIN INSERT INTO "{table}" DEFAULT VALUES').fetchall()
        connection.execute(f'EXPLAIN DELETE FROM "{table}"').fetchall()
        connection.execute(f'EXPLAIN UPDATE "{table}" SET ' + ", ".join(f'"{c}" = "{c}"' for c in columns)).fetchall()
    finally:
        connection.set_authorizer(None)
    if not actions:
        return {f"adds a trigger this test can't read: {name}"}
    if any(re.search(r"\bRAISE\s*\(", sql, re.I) for sql, in connection.execute(
            "SELECT sql FROM sqlite_master WHERE name = ? UNION SELECT sql FROM sqlite_temp_master WHERE name = ?", (name, name))):
        return {f"adds a trigger that can stop a write: {name}"}
    if connection.execute("SELECT 1 FROM sqlite_master WHERE name = ? AND sql LIKE '%BEFORE%'", (name,)).fetchone():
        return {f"adds a trigger that runs before a write, which can change it: {name}"}
    writes = {sqlite3.SQLITE_INSERT, sqlite3.SQLITE_UPDATE, sqlite3.SQLITE_DELETE}
    return {f"adds a trigger that writes to {t}" for action, t in actions if action in writes and t in before}


def _found_by_running(path, statements) -> set[str]:
    """What `statements` do to the tables and columns the database at `path`
    already has. SQLite itself says what each touches, as it compiles it, so
    empty tables are enough."""
    found: set[str] = set()
    with closing(sqlite3.connect(path, isolation_level=None)) as connection:
        before = _columns(connection)
        there, made = _triggers(connection), set()
        actions = []

        def authorize(action, first, second, _database, _trigger):
            actions.append((action, first, second))
            return sqlite3.SQLITE_OK

        for sql in statements:
            actions.clear()
            triggers = _triggers(connection)
            connection.set_authorizer(authorize)
            try:
                connection.execute(sql).fetchall()
            finally:
                connection.set_authorizer(None)
            for action, table, column in actions:
                if table not in before or table in _SCHEMA_TABLES:
                    continue
                if action == sqlite3.SQLITE_UPDATE and column in before[table]:
                    found.add(f"rewrites {table}.{column}")
                elif action == sqlite3.SQLITE_DELETE:
                    found.add(f"deletes from {table}")
                elif action == sqlite3.SQLITE_DROP_TABLE:
                    found.add(f"drops {table}")
            if _REPLACES.search(sql):
                found.add(f"replaces rows: {sql[:80]}")
            if _EDITS_SCHEMA.search(sql):
                found.add("edits the stored schema by hand")
            made |= _triggers(connection) - triggers
            found.update(f"drops the trigger {name}" for name, _ in there - _triggers(connection))
            for name, table in _triggers(connection) - triggers:
                found.update(_trigger_writes(connection, name, table, before))
            now = _columns(connection)
            for table, columns in before.items():
                if table not in now:
                    found.add(f"drops {table}")
                else:
                    found.update(f"drops {table}.{column}" for column in columns - now[table])
        for name, table in made & _triggers(connection):
            try:
                _trigger_writes(connection, name, table, before)
            except sqlite3.Error as e:
                found.add(f"leaves a trigger that fails: {name}: {e}")
    return found


def _strings(node):
    """Each string under `node`, docstrings aside; an f-string's values are
    `{}`, so that it never equals a statement."""
    if isinstance(node, ast.JoinedStr):
        yield "".join(p.value if isinstance(p, ast.Constant) else "{}" for p in node.values)
        return
    if isinstance(node, ast.Constant) and isinstance(node.value, str):
        yield node.value
    body = getattr(node, "body", None)
    docstring = body[0] if isinstance(body, list) and body and isinstance(body[0], ast.Expr) else None
    for child in ast.iter_child_nodes(node):
        if not (child is docstring and isinstance(docstring.value, ast.Constant)):
            yield from _strings(child)


def _found_by_reading(source, statements) -> set[str]:
    tree = ast.parse(source)
    tree.body = [n for n in tree.body
                 if not (isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)) and n.name == "downgrade")
                 and not (isinstance(n, ast.Assign) and ast.unparse(n.targets[0]) == "changes_existing_data")]
    found = set()
    ran = {sql.strip() for sql in statements}
    for text in _strings(tree):
        if _SUSPECT.search(text) and text.strip() not in ran:
            found.add(f"has a statement this test did not run as written: {' '.join(text.split())[:80]}")
    for node in ast.walk(tree):
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            names = [node.module or ""] if isinstance(node, ast.ImportFrom) else [a.name for a in node.names]
            found.update(f"imports {name}" for name in names if name.split(".")[0] in _REACHES_OUT)
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id == "open":
            found.add("opens a file")
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute) and node.func.attr in (
                "drop_table", "drop_column", "alter_column", "rename_table", "rename_column"):
            found.add(f"calls {node.func.attr}")
    return found


def _data_changes(path, migration) -> set[str]:
    statements = _collect_statements(path, migration)
    return _found_by_running(path, statements) | _found_by_reading(migration.read_text(), statements)


def _declared(migration):
    """The declaration, or None. A plain literal on one module-level
    assignment: the upgrade reads it without running the file."""
    values = [node.value for node in ast.parse(migration.read_text()).body
              if isinstance(node, ast.Assign) and "changes_existing_data" in map(ast.unparse, node.targets)]
    return values[0].value if len(values) == 1 and isinstance(values[0], ast.Constant) else None


def _undeclared(path, migration) -> str | None:
    """What is wrong with `migration`'s declaration, or None."""
    declared = _declared(migration)
    if isinstance(declared, str) and declared.strip():
        return None
    if declared is not False:
        return (f"{migration.name} must say whether it deletes or rewrites existing data: add "
                "`changes_existing_data = False`, or a sentence saying what it changes.")
    found = _data_changes(path, migration)
    if not found:
        return None
    return (f"{migration.name} says changes_existing_data = False, but it {'; it '.join(sorted(found))}. If that is "
            "existing data, make changes_existing_data a sentence saying what it changes. A backfill of a column "
            "added here is fine as one UPDATE, a plain string, that always runs.")


def _depends_on(migration) -> str:
    return re.search(r'^depends_on = "(.+)"', migration.read_text(), re.M)[1]


def _new_migrations():
    return [p for p in sorted(MIGRATIONS.glob("[0-9]*.py")) if int(p.name[:4]) > LAST_WITHOUT_DECLARATION]


def test_new_migrations_declare_truthfully(tmp_path):
    problems = []
    for migration in _new_migrations():
        path = tmp_path / f"{migration.stem}.db"
        if _declared(migration) is False:
            _migrate(str(path), _depends_on(migration))
        problems.append(_undeclared(path, migration))
    assert not [p for p in problems if p], "\n".join(p for p in problems if p)


@pytest.mark.parametrize("name, expected", [
    ("0063", None),  # columns and indexes
    ("0064", "deletes from sprints"),
    ("0066", None),  # its only DELETE is in the downgrade
    ("0067", None),  # an UPDATE, of the column it adds
])
def test_existing_migrations_are_read_right(tmp_path, name, expected):
    migration = next(MIGRATIONS.glob(f"{name}_*.py"))
    path = tmp_path / "test.db"
    _migrate(str(path), _depends_on(migration))
    found = _data_changes(path, migration)
    assert (expected in found) if expected else not found, found


@pytest.fixture(scope="module")
def current(tmp_path_factory):
    path = tmp_path_factory.mktemp("current") / "current.db"
    _migrate(str(path))
    return path


def _check(tmp_path, current, body, declaration="changes_existing_data = False", rest=""):
    path = tmp_path / "copy.db"
    shutil.copyfile(current, path)
    migration = tmp_path / "0999_example.py"
    lines = "".join(f"    {line}\n" for line in body.splitlines())
    migration.write_text(f'"""Example."""\ndepends_on = "0067_project_ready_statuses"\n{declaration}\n\n\n'
                         f'def upgrade(ctx):\n    """DELETE FROM nothing."""\n{lines}\n\n{rest}')
    return _undeclared(path, migration)


@pytest.mark.parametrize("body, names", [
    ('ctx.execute("UPDATE issues SET title = \'x\'")', "rewrites issues.title"),
    ('ctx.execute("UPDATE \\"issues\\" SET estimate = NULL WHERE estimate = 0")', "rewrites issues.estimate"),
    ('ctx.execute("WITH old AS (SELECT id FROM issues) UPDATE issues SET title = 1 WHERE id IN old")',
     "rewrites issues.title"),
    ('ctx.execute("DELETE FROM sprints")', "deletes from sprints"),
    ('ctx.execute("DROP TABLE labels")', "drops labels"),
    ('ctx.execute("ALTER TABLE issues RENAME COLUMN title TO name")', "drops issues.title"),
    ('ctx.drop_column("issues", "estimate")', "drops issues.estimate"),
    ('ctx.execute("INSERT OR REPLACE INTO labels SELECT * FROM labels")', "replaces rows"),
    ('ctx.execute("INSERT INTO labels SELECT * FROM labels WHERE 1 ON CONFLICT (id) DO UPDATE SET name = 1")',
     "rewrites labels.name"),
    ('ctx.execute("PRAGMA writable_schema = ON")\n'
     'ctx.execute("UPDATE sqlite_schema SET sql = sql WHERE name = \'issues\'")', "edits the stored schema"),
    ('rows = []\nfor row in rows:\n    ctx.execute(f"DELETE FROM issues WHERE id = {row}")', "did not run"),
    ('if False:\n    ctx.execute("UPDATE issues SET title = 1")', "did not run"),
    ('if False:\n    ctx.execute("UPDATE issues AS i SET title = 1")', "did not run"),
    ('if False:\n    ctx.execute("update or ignore issues set title = 1")', "did not run"),
    ('if False:\n    ctx.execute("INSERT INTO labels (id) VALUES (1) ON CONFLICT (id) DO UPDATE SET name = 1")',
     "did not run"),
    ('ctx.execute("ALTER TABLE issues ADD COLUMN extra TEXT")\n'
     'for t, c in [("issues", "extra"), ("no_table", "x")]:\n    if t == "issues":\n'
     '        ctx.execute(f"UPDATE {t} SET {c} = 1")', "did not run"),
    ('note = "about changes_existing_data"\nif False:\n    ctx.execute("DELETE FROM issues")', "did not run"),
    # A column retyped by way of a new one, one dropped and added again,
    # and a table rebuilt after renaming it.
    ('ctx.execute("ALTER TABLE issues ADD COLUMN estimate_new INTEGER")\n'
     'ctx.execute("UPDATE issues SET estimate_new = CASE WHEN estimate > 5 THEN 5 END")\n'
     'ctx.execute("ALTER TABLE issues DROP COLUMN estimate")\n'
     'ctx.execute("ALTER TABLE issues RENAME COLUMN estimate_new TO estimate")', "drops issues.estimate"),
    ('ctx.execute("ALTER TABLE issues DROP COLUMN estimate")\n'
     'ctx.execute("ALTER TABLE issues ADD COLUMN estimate TEXT")', "drops issues.estimate"),
    ('ctx.execute("ALTER TABLE attachments RENAME TO attachments_old")\n'
     'ctx.execute("CREATE TABLE attachments (id TEXT)")\nctx.execute("DROP TABLE attachments_old")',
     "drops attachments"),
    ('ctx.execute("PRAGMA writable_schema = ON")\n'
     'ctx.execute("UPDATE main.sqlite_master SET sql = sql WHERE name = \'issues\'")', "edits the stored schema"),
    ('ctx.execute("CREATE TRIGGER tidy AFTER INSERT ON labels BEGIN DELETE FROM issues; END")',
     "adds a trigger that writes to issues"),
    ('ctx.execute("CREATE TRIGGER keep BEFORE DELETE ON labels BEGIN SELECT RAISE(IGNORE); END")', "can stop a write"),
    ('ctx.execute("CREATE TABLE copies (name TEXT)")\nctx.execute("CREATE TRIGGER tidy BEFORE DELETE ON labels BEGIN '
     'DELETE FROM copies; END")', "runs before a write"),
    ('ctx.execute("CREATE TABLE copies (name TEXT)")\nctx.execute("CREATE TRIGGER tidy AFTER DELETE ON labels BEGIN '
     'DELETE FROM copies; END")\nctx.execute("DROP TABLE copies")', "leaves a trigger that fails"),
    ('ctx.execute("DROP TRIGGER issue_search_update")', "drops the trigger issue_search_update"),
    ('ctx.execute("CREATE TABLE copies (name TEXT)")\nctx.execute("CREATE TRIGGER tidy AFTER DELETE ON labels BEGIN '
     'INSERT INTO copies VALUES (OLD.name); UPDATE issues SET title = 1; END")', "adds a trigger that writes to issues"),
    ('import shutil\nshutil.rmtree("/nowhere", ignore_errors=True)', "imports shutil"),
    ('from app.services.attachment_service import BlobStore', "imports app.services"),
    ('if False:\n    open("/nowhere", "w")', "opens a file"),
    ('for t in []:\n    ctx.execute("update " + t + " set title = 1")', "did not run"),
    ('if False:\n    ctx.alter_column("issues", "title", nullable=True)', "calls alter_column"),
])
def test_a_silent_data_change_is_caught(tmp_path, current, body, names):
    problem = _check(tmp_path, current, body)
    assert problem and names in problem, problem
    assert _check(tmp_path, current, body, 'changes_existing_data = "changes things"') is None


@pytest.mark.parametrize("body", [
    'ctx.execute("ALTER TABLE issues ADD COLUMN extra TEXT")',
    'ctx.execute("ALTER TABLE issues ADD COLUMN extra TEXT")\nctx.execute("UPDATE issues SET extra = title")',
    'ctx.execute("CREATE INDEX ix_example ON issues (title)")',
    'ctx.execute("DROP INDEX IF EXISTS ix_example")',
    'ctx.execute("CREATE TABLE extra (id TEXT)")\nctx.execute("INSERT INTO extra SELECT id FROM issues")\n'
    'ctx.execute("DELETE FROM extra WHERE id = 1")',
    'ctx.execute("CREATE TABLE copies (name TEXT)")\nctx.execute("CREATE TRIGGER tidy AFTER DELETE ON labels BEGIN '
    'DELETE FROM copies WHERE name = OLD.name; END")',
])
def test_additions_do_not_count(tmp_path, current, body):
    rest = 'def downgrade(ctx):\n    ctx.execute("DELETE FROM issues")\n    ctx.drop_column("issues", "extra")\n'
    assert _check(tmp_path, current, body, rest=rest) is None


@pytest.mark.parametrize("declaration", [
    "", "changes_existing_data = True", "changes_existing_data = None", "changes_existing_data = ''",
    "changes_existing_data = not True", "changes_existing_data = 'x'\nchanges_existing_data = False", "x = 1; y = 'changes_existing_data'",
])
def test_a_missing_or_unreadable_declaration_is_caught(tmp_path, current, declaration):
    assert "must say whether" in _check(tmp_path, current, "pass", declaration)
