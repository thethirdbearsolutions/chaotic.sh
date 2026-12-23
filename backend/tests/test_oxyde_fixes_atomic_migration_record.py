"""app/oxyde_fixes/atomic_migration_record.py (CHT-1473): a migration's
schema change and its row in oxyde_migrations commit or roll back
together, and a migration reported applied but not recorded fails loudly.
The same for rolling one back (CHT-2262).

The migrations run against a real SQLite file in a child process, as
`oxyde migrate` would. A trigger on oxyde_migrations stands in for
whatever stops the record write (a concurrent writer, a crash): it
refuses the record, or silently deletes it. The first tests pin the bug
on Oxyde's own function and the source the fix was ported from, so an
Oxyde upgrade that changes either is noticed.
"""
import hashlib
import importlib
import os
import shlex
import shutil
import sqlite3
import subprocess
import sys
from contextlib import closing
from pathlib import Path

import oxyde.migrations
import pytest
from oxyde.migrations import executor

from app.oxyde_fixes import atomic_migration_record

from . import oxyde_cli
from .oxyde_cli import run_oxyde
from .test_parent_user_fk_migration import _SETTLE_AND_EXIT

BACKEND = Path(__file__).resolve().parents[1]


def test_the_oxyde_code_the_port_relies_on_is_unchanged():
    """If this fails, Oxyde changed a function the port copies or relies
    on (or the oxyde_migrations table it writes to): re-port the fix from
    the new source and update PORTED_FROM, or drop the fix if Oxyde now
    records each migration inside its transaction."""
    sources = atomic_migration_record.ported_sources()
    assert set(sources) == set(atomic_migration_record.PORTED_FROM)
    changed = sorted(
        name for name, source in sources.items()
        if hashlib.sha256(source.encode()).hexdigest() != atomic_migration_record.PORTED_FROM[name]
    )
    assert not changed, f"Oxyde changed {changed}"


def _is_fixed(function) -> bool:
    return function.__code__ is atomic_migration_record._trampoline.__code__


def _is_fixed_rollback(function) -> bool:
    return function.__code__ is atomic_migration_record._rollback_trampoline.__code__


def test_the_fix_is_applied_in_this_process():
    assert _is_fixed(executor.apply_migrations)
    assert oxyde.migrations.apply_migrations is executor.apply_migrations
    assert not _is_fixed(atomic_migration_record.original_apply_migrations)
    assert _is_fixed_rollback(executor.rollback_migration)
    assert oxyde.migrations.rollback_migration is executor.rollback_migration
    assert not _is_fixed_rollback(atomic_migration_record.original_rollback_migration)


def test_a_re_import_keeps_oxyde_s_own_code_as_the_original():
    """After apply() Oxyde's function object runs the trampoline; a
    reloaded module must still find Oxyde's code (PR #652 review, M4)."""
    oxyde_code = atomic_migration_record.original_apply_migrations.__code__
    oxyde_rollback_code = atomic_migration_record.original_rollback_migration.__code__
    importlib.reload(atomic_migration_record)
    atomic_migration_record.apply()
    atomic_migration_record.apply()
    assert atomic_migration_record.original_apply_migrations.__code__ is oxyde_code
    assert not _is_fixed(atomic_migration_record.original_apply_migrations)
    assert _is_fixed(executor.apply_migrations)
    assert executor.__dict__[atomic_migration_record._HOOK] is atomic_migration_record.apply_migrations
    assert atomic_migration_record.original_rollback_migration.__code__ is oxyde_rollback_code
    assert _is_fixed_rollback(executor.rollback_migration)
    assert executor.__dict__[atomic_migration_record._ROLLBACK_HOOK] is atomic_migration_record.rollback_migration


_MIGRATE = """
import asyncio, os, sys, time, traceback
import app  # applies app/oxyde_fixes, as oxyde_config.py does for `oxyde migrate`
from oxyde import AsyncDatabase, PoolSettings, disconnect_all, execute_raw
from app.oxyde_fixes import atomic_migration_record

async def main(path, migrations_dir, which, fake):
    apply = {
        "fixed": atomic_migration_record.apply_migrations,
        "oxyde": atomic_migration_record.original_apply_migrations,
    }.get(which)
    back = {
        "fixed-back": atomic_migration_record.rollback_migration,
        "oxyde-back": atomic_migration_record.original_rollback_migration,
    }.get(which)
    database = AsyncDatabase(f"sqlite:///{path}", overwrite=True, settings=PoolSettings(max_connections=1))
    await database.connect()
    try:
        try:
            if back is not None:
                await back("0002_widgets", migrations_dir, fake=fake == "fake")
                print("ROLLED BACK")
            else:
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


def test_a_lost_record_on_a_fake_run_does_not_say_sql_ran(chain):
    path, write = chain
    migrations = write(HARMLESS)
    with closing(sqlite3.connect(path)) as c:  # the trap, already there: --fake runs no SQL
        c.execute("CREATE TABLE oxyde_migrations (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, "
                  "applied_at TIMESTAMP NOT NULL)")
        c.execute(VANISH)
        c.commit()
    result = _migrate(path, migrations, fake=True)
    assert result.returncode != 0
    assert "Migration 0002_widgets was marked applied (--fake, no SQL ran) but its record is missing" in result.stderr
    assert "Check the schema" not in result.stderr
    assert "Applied and recorded in this run: 0001_trap" in result.stderr


_UV_SHIM = """#!/bin/sh
# Stands in for `uv run --frozen oxyde ...` only; anything else fails.
if [ "$1" != run ] || [ "$2" != --frozen ] || [ "$3" != oxyde ]; then
    echo "unexpected: uv $*" >&2
    exit 97
fi
shift 3
exec {python} {entry} "$@"
"""


def _run_printed(command: str, tmp_path: Path) -> subprocess.CompletedProcess:
    shim = tmp_path / "shim"
    shim.mkdir()
    (shim / "oxyde_entry.py").write_text(oxyde_cli._ENTRY)
    uv = shim / "uv"
    uv.write_text(_UV_SHIM.format(python=shlex.quote(sys.executable), entry=shlex.quote(str(shim / "oxyde_entry.py"))))
    uv.chmod(0o755)
    elsewhere = tmp_path / "elsewhere"
    elsewhere.mkdir()
    env = {k: v for k, v in os.environ.items() if k != "DATABASE_URL"}
    env["PATH"] = f"{shim}{os.pathsep}{env.get('PATH', '')}"
    return subprocess.run(
        ["bash", "-c", command], cwd=elsewhere, env=env, capture_output=True, text=True, timeout=300,
        stdin=subprocess.DEVNULL,
    )


def test_no_fake_command_when_a_later_migration_is_already_recorded(chain):
    """With a migration after the unrecorded one already recorded (out of
    order, as two merged branches can leave it), `oxyde migrate X --fake`
    would roll that record back (CHT-2263): the message must not offer it
    (PR #652 re-review, R3)."""
    path, write = chain
    migrations = write(VANISH)
    (migrations / "0003_gadgets.py").write_text(
        'depends_on = "0001_trap"\n\ndef upgrade(ctx):\n    ctx.execute("CREATE TABLE gadgets (id INTEGER)")\n'
    )
    held = migrations / "0002_widgets.py"
    held.rename(held.with_suffix(".hold"))
    first = _migrate(path, migrations)
    assert first.returncode == 0, first.stderr
    held.with_suffix(".hold").rename(held)

    result = _migrate(path, migrations)

    assert result.returncode != 0
    assert "Migration 0002_widgets was applied but is not recorded" in result.stderr
    assert "already recorded (0003_gadgets)" in result.stderr
    assert "(CHT-2263)" in result.stderr and "oxyde showmigrations" in result.stderr
    assert "record it with:" not in result.stderr and "DATABASE_URL=" not in result.stderr


def test_oxyde_migrate_fails_loudly_when_a_record_is_missing(chain, tmp_path):
    """Any path that still loses a record: `oxyde migrate`, with the real
    oxyde_config.py, exits non-zero, never prints "Applied", stops at that
    migration, and says what did apply and the exact command (directory
    and database) that records the missing one; that command records it,
    after which the rest of the chain applies."""
    path, write = chain
    migrations = write(VANISH)
    (migrations / "0003_gadgets.py").write_text(
        'depends_on = "0002_widgets"\n\ndef upgrade(ctx):\n    ctx.execute("CREATE TABLE gadgets (id INTEGER)")\n'
    )
    shutil.copy(BACKEND / "oxyde_config.py", tmp_path / "oxyde_config.py")

    result = run_oxyde(tmp_path, "migrate", database=path)

    assert result.returncode != 0, result.stdout
    assert "Migration 0002_widgets was applied but is not recorded" in result.stdout
    assert "Applied and recorded in this run: 0001_trap (`oxyde showmigrations` lists them all)" in result.stdout
    command = (
        f"cd {shlex.quote(str(tmp_path))} && DATABASE_URL={shlex.quote(f'sqlite:///{path}')} "
        "uv run --frozen oxyde migrate 0002_widgets --fake"
    )
    assert f"record it with: {command} (CHT-1473)" in result.stdout
    assert "Applied" not in result.stdout.replace("Applied and recorded", "")
    with closing(sqlite3.connect(path)) as c:
        assert c.execute("SELECT 1 FROM sqlite_master WHERE name = 'gadgets'").fetchone() is None
        c.execute("DROP TRIGGER lose_the_record")  # whatever lost the record is gone
        c.commit()

    # The printed text itself, through a shell from elsewhere, without
    # DATABASE_URL: only `uv run --frozen oxyde` is stood in for, by a
    # `uv` on PATH that runs the oxyde CLI (PR #652 re-review, R2).
    printed = result.stdout.split("record it with: ", 1)[1].split(" (CHT-1473)", 1)[0]
    assert printed == command
    faked = _run_printed(printed, tmp_path)
    assert faked.returncode == 0, faked.stdout + faked.stderr
    assert "Applied 1 migration" in faked.stdout
    assert _state(path) == {"recorded": ["0001_trap", "0002_widgets"], "widgets": True}

    rest = run_oxyde(tmp_path, "migrate", database=path)
    assert rest.returncode == 0, rest.stdout + rest.stderr
    with closing(sqlite3.connect(path)) as c:
        assert [r[0] for r in c.execute("SELECT name FROM oxyde_migrations ORDER BY id")] == [
            "0001_trap", "0002_widgets", "0003_gadgets",
        ]
        assert c.execute("SELECT 1 FROM sqlite_master WHERE name = 'gadgets'").fetchone() is not None
        # The columns the port's INSERT writes (pinned with Oxyde's source too).
        assert [r[1] for r in c.execute("PRAGMA table_info(oxyde_migrations)")] == ["id", "name", "applied_at"]


# --- Rolling back (CHT-2262) --------------------------------------------------

_SECOND_WITH_DOWNGRADE = _SECOND + '''

def downgrade(ctx):
    ctx.execute("DROP TABLE widgets")
'''
REFUSE_REMOVAL = (
    "CREATE TRIGGER keep_the_record BEFORE DELETE ON oxyde_migrations "
    "BEGIN SELECT RAISE(ABORT, 'record removal refused'); END"
)
IGNORE_REMOVAL = (
    "CREATE TRIGGER keep_the_record BEFORE DELETE ON oxyde_migrations BEGIN SELECT RAISE(IGNORE); END"
)
BOTH = ["0001_trap", "0002_widgets"]


@pytest.fixture
def migrated(chain):
    """Both migrations applied, then `trigger` put on oxyde_migrations."""
    path, write = chain

    def prepare(trigger: str | None = None, second: str = _SECOND_WITH_DOWNGRADE) -> Path:
        migrations = write(HARMLESS)
        (migrations / "0002_widgets.py").write_text(second)
        applied = _migrate(path, migrations)
        assert applied.returncode == 0, applied.stderr
        if trigger:
            with closing(sqlite3.connect(path)) as c:
                c.execute(trigger)
                c.commit()
        return migrations

    return path, prepare


def test_oxyde_commits_the_downgrade_and_keeps_the_record(migrated):
    """The bug, on Oxyde's own rollback_migration. If this fails, Oxyde
    removes the record atomically itself: drop the fix."""
    path, prepare = migrated
    result = _migrate(path, prepare(REFUSE_REMOVAL), which="oxyde-back")
    assert result.returncode != 0 and "record removal refused" in result.stderr
    assert _state(path) == {"recorded": BOTH, "widgets": False}


def test_a_refused_removal_undoes_the_downgrade(migrated):
    path, prepare = migrated
    result = _migrate(path, prepare(REFUSE_REMOVAL), which="fixed-back")
    assert result.returncode != 0 and "record removal refused" in result.stderr
    assert _state(path) == {"recorded": BOTH, "widgets": True}


def test_downgrade_and_removal_commit_together(migrated):
    path, prepare = migrated
    result = _migrate(path, prepare(), which="fixed-back")
    assert result.returncode == 0, result.stderr
    assert _state(path) == {"recorded": ["0001_trap"], "widgets": False}


def test_a_failing_downgrade_keeps_the_record(migrated):
    path, prepare = migrated
    migrations = prepare(second=_SECOND_WITH_DOWNGRADE + '    ctx.execute("DROP TABLE no_such_table")\n')
    result = _migrate(path, migrations, which="fixed-back")
    assert result.returncode != 0 and "no_such_table" in result.stderr
    assert _state(path) == {"recorded": BOTH, "widgets": True}


def test_a_downgrade_with_no_sql_removes_the_record(migrated):
    path, prepare = migrated
    migrations = prepare(second=_SECOND + "\n\ndef downgrade(ctx):\n    pass\n")
    assert _migrate(path, migrations, which="fixed-back").returncode == 0
    assert _state(path) == {"recorded": ["0001_trap"], "widgets": True}


def test_a_fake_rollback_removes_only_the_record(migrated):
    path, prepare = migrated
    result = _migrate(path, prepare(), which="fixed-back", fake=True)
    assert result.returncode == 0, result.stderr
    assert _state(path) == {"recorded": ["0001_trap"], "widgets": True}


def test_a_migration_another_depends_on_is_not_rolled_back(migrated):
    path, prepare = migrated
    migrations = prepare()
    (migrations / "0003_gadgets.py").write_text('depends_on = "0002_widgets"\n\ndef upgrade(ctx):\n    pass\n')
    assert _migrate(path, migrations).returncode == 0
    result = _migrate(path, migrations, which="fixed-back")
    assert result.returncode != 0 and "'0003_gadgets' depends on it" in result.stderr
    assert _state(path) == {"recorded": [*BOTH, "0003_gadgets"], "widgets": True}


def test_no_command_when_the_record_is_not_the_last(migrated):
    """`oxyde migrate <the one before> --fake` takes records off the end:
    with a later one recorded it would remove that instead."""
    path, prepare = migrated
    migrations = prepare(IGNORE_REMOVAL)
    (migrations / "0003_gadgets.py").write_text('depends_on = "0001_trap"\n\ndef upgrade(ctx):\n    pass\n')
    assert _migrate(path, migrations).returncode == 0
    result = _migrate(path, migrations, which="fixed-back")
    assert result.returncode != 0 and "is still recorded in oxyde_migrations" in result.stderr
    assert "delete its row from oxyde_migrations by hand" in result.stderr
    assert "DATABASE_URL=" not in result.stderr


@pytest.mark.parametrize("target", ["0001", "zero"])
def test_oxyde_migrate_backwards_fails_loudly_when_a_record_stays(migrated, tmp_path, target):
    """`oxyde migrate <earlier>` itself, with the real oxyde_config.py: it
    exits non-zero, never says "Rolled back", stops there, and the command
    it prints removes exactly that record."""
    path, prepare = migrated
    migrations = prepare(IGNORE_REMOVAL)
    with open(migrations / "0001_trap.py", "a") as first:
        first.write('\n\ndef downgrade(ctx):\n    ctx.execute("DROP TABLE trap")\n')
    shutil.copy(BACKEND / "oxyde_config.py", tmp_path / "oxyde_config.py")

    result = run_oxyde(tmp_path, "migrate", target, database=path)

    assert result.returncode != 0, result.stdout
    assert "Migration 0002_widgets was rolled back but is still recorded" in result.stdout
    assert "Rolled back" not in result.stdout
    assert _state(path) == {"recorded": BOTH, "widgets": False}
    with closing(sqlite3.connect(path)) as c:
        assert c.execute("SELECT 1 FROM sqlite_master WHERE name = 'trap'").fetchone() is not None
        c.execute("DROP TRIGGER keep_the_record")
        c.commit()

    printed = result.stdout.split("remove the record with: ", 1)[1].split(" (CHT-2262)", 1)[0]
    faked = _run_printed(printed, tmp_path)
    assert faked.returncode == 0, faked.stdout + faked.stderr
    assert _state(path) == {"recorded": ["0001_trap"], "widgets": False}


def test_the_first_migration_s_record_is_removed_with_zero(chain, tmp_path):
    path, write = chain
    migrations = write(HARMLESS)
    (migrations / "0002_widgets.py").unlink()
    with open(migrations / "0001_trap.py", "a") as first:
        first.write('\n\ndef downgrade(ctx):\n    ctx.execute("DROP TABLE trap")\n')
    shutil.copy(BACKEND / "oxyde_config.py", tmp_path / "oxyde_config.py")
    assert _migrate(path, migrations).returncode == 0
    with closing(sqlite3.connect(path)) as c:
        c.execute(IGNORE_REMOVAL)
        c.commit()
    result = run_oxyde(tmp_path, "migrate", "zero", database=path)
    assert result.returncode != 0
    assert "uv run --frozen oxyde migrate zero --fake (CHT-2262)" in result.stdout


def _still_recorded(name, recorded):
    files = ["0001_a", "0002_b", "0003_c"]
    return atomic_migration_record._still_recorded(name, files, recorded, "sqlite:///x.db", False)


@pytest.mark.parametrize("name, recorded, command", [
    ("0002_b", ["0001_a", "0002_b"], "oxyde migrate 0001_a --fake"),
    ("0001_a", ["0001_a"], "oxyde migrate zero --fake"),
    # Recorded last, but a later file is recorded: the command would take both.
    ("0002_b", ["0001_a", "0003_c", "0002_b"], None),
    # The last file, but not recorded last: it would take another's.
    ("0003_c", ["0001_a", "0003_c", "0002_b"], None),
    # The first, beside a record with no file: "zero" would take both.
    ("0001_a", ["0000_gone", "0001_a"], None),
])
def test_the_command_is_offered_only_where_it_removes_just_that_record(name, recorded, command):
    said = _still_recorded(name, recorded)
    # Another process may have applied it again: then the record is right.
    assert said.index("First check the schema") < said.index("If its change is gone")
    if command:
        assert command in said
    else:
        assert "by hand" in said and "oxyde migrate" not in said


def test_a_missing_downgrade_is_an_error_that_changes_nothing(migrated):
    path, prepare = migrated
    result = _migrate(path, prepare(second=_SECOND), which="fixed-back")
    assert result.returncode != 0 and "missing downgrade() function" in result.stderr
    assert _state(path) == {"recorded": BOTH, "widgets": True}


async def test_other_dialects_run_oxyde_s_own_rollback(monkeypatch):
    calls = []

    async def connection(alias):
        return type("Db", (), {"url": "postgresql://db/x"})()

    async def own(*args):
        calls.append(args)
    monkeypatch.setattr(atomic_migration_record, "_get_connection", connection)
    monkeypatch.setattr(atomic_migration_record, "original_rollback_migration", own)
    await atomic_migration_record.rollback_migration("0002_b", "some/dir", "other", True)
    assert calls == [("0002_b", "some/dir", "other", True)]
