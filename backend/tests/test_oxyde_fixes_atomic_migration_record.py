"""app/oxyde_fixes/atomic_migration_record.py (CHT-1473): a migration's
schema change and its row in oxyde_migrations commit or roll back
together, and a migration reported applied but not recorded fails loudly.

The migrations run against a real SQLite file in a child process, as
`oxyde migrate` would. A trigger on oxyde_migrations stands in for
whatever stops the record write (a concurrent writer, a crash): it
refuses the record, or silently deletes it. The first tests pin the bug
on Oxyde's own function and the source the fix was ported from, so an
Oxyde upgrade that changes either is noticed.
"""
import hashlib
import inspect
import os
import sqlite3
import subprocess
import sys
from contextlib import closing
from pathlib import Path

import oxyde.migrations
import pytest
from oxyde.migrations import executor

from app.oxyde_fixes import atomic_migration_record

from .test_parent_user_fk_migration import _SETTLE_AND_EXIT

BACKEND = Path(__file__).resolve().parents[1]


def test_oxyde_apply_migrations_is_still_the_one_the_fix_was_ported_from():
    """If this fails, Oxyde's apply_migrations changed: re-port the fix
    from the new source (and update PORTED_FROM), or drop it if Oxyde now
    records each migration inside its transaction."""
    source = inspect.getsource(atomic_migration_record.original_apply_migrations)
    assert hashlib.sha256(source.encode()).hexdigest() == atomic_migration_record.PORTED_FROM


def _is_fixed(function) -> bool:
    return function.__code__ is atomic_migration_record._trampoline.__code__


def test_the_fix_is_applied_in_this_process():
    assert _is_fixed(executor.apply_migrations)
    assert oxyde.migrations.apply_migrations is executor.apply_migrations
    assert not _is_fixed(atomic_migration_record.original_apply_migrations)


def test_oxyde_migrate_loads_the_fix_through_oxyde_config():
    """`oxyde migrate` imports nothing of Chaotic's but oxyde_config.py,
    and binds apply_migrations before it loads that: the object it bound
    must run the fix afterwards."""
    script = (
        "from oxyde.migrations import apply_migrations\n"
        "from oxyde.migrations.config import load_config\n"
        "assert load_config() is not None\n"
        "print(apply_migrations.__code__.co_qualname)\n"
        "from app.oxyde_fixes import atomic_migration_record as fix\n"
        "assert apply_migrations.__code__ is fix._trampoline.__code__\n"
    )
    result = subprocess.run(
        [sys.executable, "-c", script], cwd=BACKEND, capture_output=True, text=True, timeout=60,
        stdin=subprocess.DEVNULL,
    )
    assert result.returncode == 0, result.stderr
    assert result.stdout.strip() == "_trampoline"


_MIGRATE = """
import asyncio, os, sys, time, traceback
import app  # applies app/oxyde_fixes, as oxyde_config.py does for `oxyde migrate`
from oxyde import AsyncDatabase, PoolSettings, disconnect_all, execute_raw
from app.oxyde_fixes import atomic_migration_record

async def main(path, migrations_dir, which, fake):
    apply = {
        "fixed": atomic_migration_record.apply_migrations,
        "oxyde": atomic_migration_record.original_apply_migrations,
    }[which]
    database = AsyncDatabase(f"sqlite:///{path}", overwrite=True, settings=PoolSettings(max_connections=1))
    await database.connect()
    try:
        try:
            print("APPLIED", await apply(migrations_dir=migrations_dir, fake=fake == "fake"))
        finally:
            await execute_raw("PRAGMA journal_mode = DELETE")
    finally:
        await disconnect_all()

def run():
    asyncio.run(main(*sys.argv[1:]))
""" + _SETTLE_AND_EXIT

# 0001 installs the stand-in for a lost record write; 0002 is the
# migration whose record is lost.
_FIRST = '''
depends_on = None

def upgrade(ctx):
    ctx.execute("""{trigger}""")
'''
_SECOND = '''
depends_on = "0001_trap"

def upgrade(ctx):
    ctx.execute("CREATE TABLE widgets (id INTEGER PRIMARY KEY, name TEXT)")
    ctx.execute("INSERT INTO widgets (name) VALUES ('first')")
'''
REFUSE = (
    "CREATE TRIGGER lose_the_record BEFORE INSERT ON oxyde_migrations WHEN NEW.name = '0002_widgets' "
    "BEGIN SELECT RAISE(ABORT, 'record write refused'); END"
)
VANISH = (
    "CREATE TRIGGER lose_the_record AFTER INSERT ON oxyde_migrations WHEN NEW.name = '0002_widgets' "
    "BEGIN DELETE FROM oxyde_migrations WHERE id = NEW.id; END"
)
HARMLESS = "CREATE TABLE trap (id INTEGER PRIMARY KEY)"


@pytest.fixture
def chain(tmp_path):
    migrations = tmp_path / "migrations"
    migrations.mkdir()

    def write(trigger: str) -> Path:
        (migrations / "0001_trap.py").write_text(_FIRST.format(trigger=trigger))
        (migrations / "0002_widgets.py").write_text(_SECOND)
        return migrations

    return tmp_path / "record.db", write


def _migrate(path, migrations, which="fixed", fake=False) -> subprocess.CompletedProcess:
    return subprocess.run(
        [sys.executable, "-c", _MIGRATE, str(path), str(migrations), which, "fake" if fake else "real"],
        cwd=BACKEND, capture_output=True, text=True, timeout=300, stdin=subprocess.DEVNULL,
    )


def _state(path):
    with closing(sqlite3.connect(path)) as c:
        return {
            "recorded": [r[0] for r in c.execute("SELECT name FROM oxyde_migrations ORDER BY id")],
            "widgets": c.execute("SELECT 1 FROM sqlite_master WHERE name = 'widgets'").fetchone() is not None,
        }


def test_oxyde_commits_the_schema_and_loses_the_record(chain):
    """The bug, on Oxyde's own apply_migrations. If this fails, Oxyde
    writes the record atomically itself: drop the fix."""
    path, write = chain
    result = _migrate(path, write(REFUSE), which="oxyde")
    assert result.returncode != 0 and "record write refused" in result.stderr
    assert _state(path) == {"recorded": ["0001_trap"], "widgets": True}


def test_a_refused_record_rolls_the_migration_back(chain):
    path, write = chain
    result = _migrate(path, write(REFUSE))
    assert result.returncode != 0 and "record write refused" in result.stderr
    assert _state(path) == {"recorded": ["0001_trap"], "widgets": False}


def test_schema_change_and_record_commit_together(chain):
    path, write = chain
    result = _migrate(path, write(HARMLESS))
    assert result.returncode == 0, result.stderr
    assert "APPLIED ['0001_trap', '0002_widgets']" in result.stdout
    assert _state(path) == {"recorded": ["0001_trap", "0002_widgets"], "widgets": True}
    with closing(sqlite3.connect(path)) as c:
        assert c.execute("SELECT name FROM widgets").fetchall() == [("first",)]
        assert c.execute("SELECT applied_at IS NOT NULL FROM oxyde_migrations").fetchall() == [(1,), (1,)]


def test_a_migration_with_no_sql_is_recorded(chain):
    path, write = chain
    migrations = write(HARMLESS)
    (migrations / "0002_widgets.py").write_text('depends_on = "0001_trap"\n\ndef upgrade(ctx):\n    pass\n')
    assert _migrate(path, migrations).returncode == 0
    assert _state(path)["recorded"] == ["0001_trap", "0002_widgets"]


def test_fake_records_without_running(chain):
    path, write = chain
    result = _migrate(path, write(HARMLESS), fake=True)
    assert result.returncode == 0, result.stderr
    with closing(sqlite3.connect(path)) as c:
        assert [r[0] for r in c.execute("SELECT name FROM oxyde_migrations ORDER BY id")] == ["0001_trap", "0002_widgets"]
        assert c.execute("SELECT 1 FROM sqlite_master WHERE name IN ('trap', 'widgets')").fetchall() == []


def test_oxyde_migrate_fails_loudly_when_a_record_is_missing(chain, tmp_path):
    """Any path that still loses a record: the CLI exits non-zero, never
    prints "Applied", stops at that migration, and the command its error
    names records it, after which the rest of the chain applies."""
    path, write = chain
    migrations = write(VANISH)
    (migrations / "0003_gadgets.py").write_text(
        'depends_on = "0002_widgets"\n\ndef upgrade(ctx):\n    ctx.execute("CREATE TABLE gadgets (id INTEGER)")\n'
    )
    project = tmp_path / "project"
    project.mkdir()
    (project / "oxyde_config.py").write_text(
        f"import sys\nsys.path.insert(0, {str(BACKEND)!r})\nimport app  # noqa: F401\n"
        f'MODELS = ["app.oxyde_models"]\nDIALECT = "sqlite"\nMIGRATIONS_DIR = {str(migrations)!r}\n'
        f'DATABASES = {{"default": "sqlite:///{path}"}}\n'
    )
    oxyde_cli = Path(sys.executable).parent / "oxyde"

    def oxyde_migrate(*args):
        return subprocess.run(
            [str(oxyde_cli), "migrate", *args], cwd=project, capture_output=True, text=True, timeout=300,
            stdin=subprocess.DEVNULL, env={**os.environ, "PYTHONPATH": str(BACKEND)},
        )

    result = oxyde_migrate()
    assert result.returncode != 0, result.stdout
    assert "Migration 0002_widgets was applied but is not recorded" in result.stdout
    assert "record it with `oxyde migrate 0002_widgets --fake`" in result.stdout
    assert "Applied" not in result.stdout
    with closing(sqlite3.connect(path)) as c:
        assert c.execute("SELECT 1 FROM sqlite_master WHERE name = 'gadgets'").fetchone() is None
        c.execute("DROP TRIGGER lose_the_record")  # whatever lost the record is gone
        c.commit()

    faked = oxyde_migrate("0002_widgets", "--fake")
    assert faked.returncode == 0, faked.stdout + faked.stderr
    assert _state(path) == {"recorded": ["0001_trap", "0002_widgets"], "widgets": True}

    rest = oxyde_migrate()
    assert rest.returncode == 0, rest.stdout + rest.stderr
    with closing(sqlite3.connect(path)) as c:
        assert [r[0] for r in c.execute("SELECT name FROM oxyde_migrations ORDER BY id")] == [
            "0001_trap", "0002_widgets", "0003_gadgets",
        ]
        assert c.execute("SELECT 1 FROM sqlite_master WHERE name = 'gadgets'").fetchone() is not None
