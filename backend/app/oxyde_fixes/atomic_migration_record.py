"""A migration and its row in oxyde_migrations commit together (CHT-1473).

Oxyde 0.7's `apply_migrations` runs a migration's SQL in one transaction,
commits it, and only then records the migration in `oxyde_migrations`
with a separate statement. Anything that stops that second statement (a
concurrent writer holding the database, a crash, a killed process) leaves
the schema changed but the migration unrecorded, and the next
`oxyde migrate` runs it again against a schema it already changed.

Fixed here by replacing `apply_migrations` with a port of Oxyde's own
(by swapping the code of Oxyde's function object, so every reference to
it, however early it was imported, runs the port) that appends the INSERT into `oxyde_migrations` to the migration's
statements, so they run, and commit or roll back, in one transaction.
After each migration its record is read back from `oxyde_migrations`,
and a missing one stops the run with an error that says how to record
it, so `oxyde migrate` exits non-zero instead of printing "Applied". `--fake` writes only the
record, a single statement, as before.

SQLite only, the one dialect Chaotic runs on: on any other dialect
Oxyde's own function runs (MySQL cannot roll DDL back anyway).

`PORTED_FROM` is the sha256 of the Oxyde function this was ported from;
`tests/test_oxyde_fixes_atomic_migration_record.py` fails when an Oxyde
upgrade changes it, so the port is redone or dropped, never left stale.
The same file pins the bug itself, on Oxyde's unpatched function.
"""
from __future__ import annotations

import types

from oxyde.db.registry import get_connection as _get_connection
from oxyde.migrations import executor as _executor
from oxyde.migrations.tracker import MIGRATIONS_TABLE

# The function object every caller holds. `oxyde migrate` binds it
# (`from oxyde.migrations import apply_migrations`) before it loads
# oxyde_config.py, so replacing the module attribute would not reach it:
# apply() swaps this object's code for `_trampoline`'s instead.
_oxyde_function = _executor.apply_migrations

# Oxyde's own apply_migrations, as a separate function object that keeps
# the original code (non-SQLite dialects, and the tests that pin the bug).
original_apply_migrations = types.FunctionType(
    _oxyde_function.__code__,
    _oxyde_function.__globals__,
    _oxyde_function.__name__,
    _oxyde_function.__defaults__,
    _oxyde_function.__closure__,
)
original_apply_migrations.__kwdefaults__ = _oxyde_function.__kwdefaults__
original_apply_migrations.__doc__ = _oxyde_function.__doc__
original_apply_migrations.__qualname__ = _oxyde_function.__qualname__
original_apply_migrations.__module__ = _oxyde_function.__module__

PORTED_FROM = "406685a8c209e371cd8e49ae847ea1d210afbbe55c6f4206fcb909c137a47007"


def _record_sql(name: str) -> str:
    """Oxyde's own SQLite INSERT (tracker.record_migration), with the name
    as a literal: the statements run as raw SQL without parameters. The
    name is a migration file's stem."""
    literal = "'" + name.replace("'", "''") + "'"
    return f"INSERT INTO {MIGRATIONS_TABLE} (name, applied_at) VALUES ({literal}, datetime('now'))"


async def apply_migrations(
    migrations_dir: str = "migrations",
    db_alias: str = "default",
    target: str | None = None,
    fake: bool = False,
) -> list[str]:
    """Oxyde's apply_migrations, with each migration's record written in
    the migration's own transaction (see the module docstring). Same
    signature, arguments and return value."""
    db_conn = await _get_connection(db_alias)
    if _executor.detect_dialect(db_conn.url) != "sqlite":
        return await original_apply_migrations(migrations_dir, db_alias, target, fake)

    # From here to the loop, as Oxyde's own.
    await _executor.ensure_migrations_table(db_alias)
    applied = await _executor.get_applied_migrations(db_alias)
    pending = _executor.get_pending_migrations(migrations_dir, applied)
    if not pending:
        return []

    if target:
        target_index = None
        for i, migration_path in enumerate(pending):
            if migration_path.stem == target or migration_path.stem.startswith(target + "_"):
                target_index = i
                break
        if target_index is None:
            raise ValueError(f"Target migration '{target}' not found in pending migrations")
        pending = pending[: target_index + 1]

    dialect = "sqlite"
    lock_acquired, lock_tx_id = await _executor._acquire_migration_lock(db_conn, dialect)
    if not lock_acquired:
        raise RuntimeError("Cannot acquire migration lock. Another migration process may be running.")

    applied_migrations: list[str] = []
    applied_set = set(applied)
    try:
        schema_state = _executor.replay_migrations_up_to(migrations_dir, pending[0], include_target=False)

        for migration_path in pending:
            migration_name = migration_path.stem
            _executor._check_migration_dependency(migration_path, applied_set)

            if fake:
                await _executor.record_migration(migration_name, db_alias)
            else:
                module = _executor._require_migration_module(migration_path)
                if not hasattr(module, "upgrade"):
                    raise RuntimeError(f"Migration {migration_name} missing upgrade() function")
                ctx = _executor.MigrationContext(
                    mode="execute", dialect=dialect, db_conn=db_conn, schema_state=schema_state,
                )
                module.upgrade(ctx)
                # The fix: the record is the migration's last statement, in
                # its transaction, instead of a statement after the commit.
                ctx._execute_raw_sql(_record_sql(migration_name))
                await ctx._execute_collected_sql()

                ctx_collect = _executor.MigrationContext(mode="collect")
                module.upgrade(ctx_collect)
                for op in ctx_collect.get_collected_operations():
                    schema_state.apply_operation(op)

            # Read the record back before going on, so a missing one
            # stops the run at that migration (see _unrecorded).
            if migration_name not in await _executor.get_applied_migrations(db_alias):
                raise RuntimeError(_unrecorded(migration_name))
            applied_migrations.append(migration_name)
            applied_set.add(migration_name)
    finally:
        await _executor._release_migration_lock(db_conn, dialect, lock_tx_id)

    return applied_migrations


def _unrecorded(name: str) -> str:
    """The error for a migration that ran but is not in oxyde_migrations.
    The run stops there, so it is the last migration that ran and every
    one before it is recorded: `oxyde migrate <name> --fake` then records
    exactly this one. (With a recorded migration after it, that command
    would roll the later one back instead; stopping here prevents that.)"""
    return (
        f"Migration {name} was applied but is not recorded in {MIGRATIONS_TABLE}; "
        "no later migration was run. Check the schema against it, and once it checks out, "
        f"record it with `oxyde migrate {name} --fake` (CHT-1473)."
    )


_HOOK = "_chaotic_cht1473_apply_migrations"


async def _trampoline(
    migrations_dir: str = "migrations",
    db_alias: str = "default",
    target: str | None = None,
    fake: bool = False,
) -> list[str]:
    """The code Oxyde's function object runs once the fix is applied. It
    runs with the executor module's globals, where apply() puts `_HOOK`."""
    return await _chaotic_cht1473_apply_migrations(migrations_dir, db_alias, target, fake)


_chaotic_cht1473_apply_migrations = apply_migrations  # _trampoline's name, here too


def apply() -> None:
    _oxyde_function.__globals__[_HOOK] = apply_migrations
    _oxyde_function.__code__ = _trampoline.__code__
