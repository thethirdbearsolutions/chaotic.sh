"""A migration and its row in oxyde_migrations commit together (CHT-1473),
and so do a rollback and the row's removal (CHT-2262).

Oxyde 0.7's `apply_migrations` runs a migration's SQL in one transaction,
commits it, and only then records the migration in `oxyde_migrations`
with a separate statement. Anything that stops that second statement (a
concurrent writer holding the database, a crash, a killed process) leaves
the schema changed but the migration unrecorded, and the next
`oxyde migrate` runs it again against a schema it already changed.

Fixed here by replacing `apply_migrations` with a port of Oxyde's own
that appends the INSERT into `oxyde_migrations` to the migration's
statements, so they run, and commit or roll back, in one transaction.
The port replaces the code of Oxyde's function object, so every
reference to it, however early it was imported, runs the port (`oxyde
migrate` binds it before it loads oxyde_config.py); Oxyde's own code is
kept on that object, so a re-import never mistakes the port for it.
After each migration its record is read back from `oxyde_migrations`,
and a missing one stops the run with an error that lists what this run
did apply and gives the exact command, with the database and directory,
that records the missing one. `oxyde migrate` then exits non-zero
instead of printing "Applied". `--fake` writes only the record, a single
statement, as before.

Rolling back had the mirror-image bug: Oxyde commits the downgrade and
only then deletes the record, so losing the second statement leaves a
migration recorded whose schema is gone, and the server's startup check
calls that database current. `rollback_migration` is ported the same way:
the DELETE is the downgrade's last statement, and a record still there
afterwards is an error.

Neither can help a migration that ends the transaction itself, with a
`COMMIT` in its own SQL: what follows it is on its own. None does.

SQLite only, the one dialect Chaotic runs on: on any other dialect
Oxyde's own function runs (MySQL cannot roll DDL back anyway).

`PORTED_FROM` holds the sha256 of the source of every Oxyde function the
port copies or relies on (including the `oxyde_migrations` table it
creates, whose columns `_record_sql` writes);
`tests/test_oxyde_fixes_atomic_migration_record.py` fails when an Oxyde
upgrade changes any of them, so the port is redone or dropped, never
left stale.
The same file pins the bug itself, on Oxyde's unpatched function.
"""
from __future__ import annotations

import os
import shlex
import types
from pathlib import Path

from oxyde.db.registry import get_connection as _get_connection
from oxyde.migrations import executor as _executor
from oxyde.migrations import tracker as _tracker
from oxyde.migrations.tracker import MIGRATIONS_TABLE

# The function objects every caller holds. `oxyde migrate` binds
# apply_migrations (`from oxyde.migrations import apply_migrations`)
# before it loads oxyde_config.py, so replacing the module attribute would
# not reach it: apply() swaps these objects' code for a trampoline's
# instead.
_oxyde_function = _executor.apply_migrations
_oxyde_rollback = _executor.rollback_migration

_ORIGINAL_CODE = "_chaotic_cht1473_original_code"


def _original(function: types.FunctionType) -> types.FunctionType:
    """Oxyde's own `function`, as a separate function object that keeps the
    original code (for non-SQLite dialects, and the tests that pin the bugs).

    That code is kept on Oxyde's function object the first time this module
    is imported: after apply() the object's __code__ is the trampoline, and
    a re-import must not take that for Oxyde's (it would call itself)."""
    if not hasattr(function, _ORIGINAL_CODE):
        setattr(function, _ORIGINAL_CODE, function.__code__)
    original = types.FunctionType(
        getattr(function, _ORIGINAL_CODE), function.__globals__, function.__name__,
        function.__defaults__, function.__closure__,
    )
    original.__kwdefaults__ = function.__kwdefaults__
    original.__doc__ = function.__doc__
    original.__qualname__ = function.__qualname__
    original.__module__ = function.__module__
    return original


original_apply_migrations = _original(_oxyde_function)
original_rollback_migration = _original(_oxyde_rollback)


def ported_sources() -> dict[str, str]:
    """The source of every Oxyde function the port copies or relies on,
    by name (see PORTED_FROM). Oxyde's own, under any other fix that
    wraps one (`__wrapped__`)."""
    import inspect

    from oxyde.migrations import context, tracker

    functions = {
        "executor.apply_migrations": original_apply_migrations,
        "executor.rollback_migration": original_rollback_migration,
        "executor._check_rollback_dependency": _executor._check_rollback_dependency,
        "executor._acquire_migration_lock": _executor._acquire_migration_lock,
        "executor._release_migration_lock": _executor._release_migration_lock,
        "executor._check_migration_dependency": _executor._check_migration_dependency,
        "executor._require_migration_module": _executor._require_migration_module,
        "executor.replay_migrations_up_to": _executor.replay_migrations_up_to,
        "tracker.ensure_migrations_table": tracker.ensure_migrations_table,
        "tracker.get_applied_migrations": tracker.get_applied_migrations,
        "tracker.get_pending_migrations": tracker.get_pending_migrations,
        "tracker.get_migration_files": tracker.get_migration_files,
        "tracker.record_migration": tracker.record_migration,
        "tracker.remove_migration": tracker.remove_migration,
        "MigrationContext._execute_raw_sql": context.MigrationContext._execute_raw_sql,
        "MigrationContext._execute_collected_sql": context.MigrationContext._execute_collected_sql,
    }
    return {name: inspect.getsource(inspect.unwrap(f)) for name, f in functions.items()}


# sha256 of each source in ported_sources(), as ported.
PORTED_FROM = {
    'executor.rollback_migration': 'b5b52ce716f30d50b169408787e2666b33781c0104accb9ef71cb6840775c33a',
    'executor._check_rollback_dependency': 'd43f0cfab700888d33435043ef5e298becf07a96dcca80d3948dd09ce18d9cc6',
    'tracker.remove_migration': '54afa8b1baad6defada40db1b587bbb26c327a5d17dcaae1119e0a0579274793',
    'executor.apply_migrations': '406685a8c209e371cd8e49ae847ea1d210afbbe55c6f4206fcb909c137a47007',
    'executor._acquire_migration_lock': 'b0130da834b1acd39a3a5548ee6476a2a744e22e7006baa8c254a8545f4af6c7',
    'executor._release_migration_lock': 'b011956b0adc4d2110470be07eaf71a43f53af45f919caa191773905a78c11c7',
    'executor._check_migration_dependency': '27ae50a46821e299a4190ab0bf612682390597213a4e0374509703a6947ae1d7',
    'executor._require_migration_module': '97a2b1b0938ae03b7438c75cc2917ed46c4eed88638ed4839219bd92a5653182',
    'executor.replay_migrations_up_to': '46d9cc7339682c230b40a3598861ad179317b4e5c1c4ab3d2c934e54d8f71539',
    'tracker.ensure_migrations_table': '1a9e8a8e8e8c2764f4cf60ccffb47cf116a7bb6d7b4933393298d00d2704b85e',
    'tracker.get_applied_migrations': '31ca5f774f94231d3511c4470fec525ce417abc58c345fa4923b1398770289be',
    'tracker.get_pending_migrations': '7630ddcfa20ae73c1469738c1da139874cf8a64d2e0ee579a5841978975ae48c',
    'tracker.get_migration_files': 'c8384dc705e45377add33974367ec8bcb690b5574b56a0496eaf39e3e85905f7',
    'tracker.record_migration': 'e85b33f0c3d3b3a19fb0a8e52fd5d81c86207a105256d966b14a681a40009a2e',
    'MigrationContext._execute_raw_sql': 'f4c9b50b1aefb4f5078d0b93565b44ec6b0c5fca197895953c56b6344a978278',
    'MigrationContext._execute_collected_sql': 'b9626c4609b776eaca655a2bc1b441c3041b73e40b92993e4541df3e15ddc78a',
}


def _literal(name: str) -> str:
    """A migration file's stem as a SQL literal: the statements run as raw
    SQL without parameters."""
    return "'" + name.replace("'", "''") + "'"


def _record_sql(name: str) -> str:
    """Oxyde's own SQLite INSERT (tracker.record_migration)."""
    return f"INSERT INTO {MIGRATIONS_TABLE} (name, applied_at) VALUES ({_literal(name)}, datetime('now'))"


def _remove_sql(name: str) -> str:
    """Oxyde's own DELETE (tracker.remove_migration)."""
    return f"DELETE FROM {MIGRATIONS_TABLE} WHERE name = {_literal(name)}"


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
            recorded = await _executor.get_applied_migrations(db_alias)
            if migration_name not in recorded:
                files = [p.stem for p in _tracker.get_migration_files(migrations_dir)]
                later = [n for n in files[files.index(migration_name) + 1:] if n in recorded]
                raise RuntimeError(_unrecorded(migration_name, applied_migrations, later, db_conn.url, fake))
            applied_migrations.append(migration_name)
            applied_set.add(migration_name)
    finally:
        await _executor._release_migration_lock(db_conn, dialect, lock_tx_id)

    return applied_migrations


def _unrecorded(name: str, applied: list[str], later: list[str], url: str, fake: bool) -> str:
    """The error for a migration that ran (or was faked) but is not in
    oxyde_migrations. The run stops there, so nothing after it ran in this
    run. `oxyde migrate <name> --fake` records exactly this one only if
    no migration after it in file order is recorded already (recorded
    earlier, out of order, e.g. from two merged branches): with one, the
    CLI takes <name> as a target behind the current position and rolls
    the later record back instead (CHT-2263), so then the command is not
    given. It names the database and the directory: run anywhere else,
    oxyde_config.py falls back to backend/chaotic.db, and an installed
    server's database is elsewhere."""
    done = ", ".join(applied) if applied else "none"
    if fake:
        what = f"Migration {name} was marked applied (--fake, no SQL ran) but its record is missing from {MIGRATIONS_TABLE}"
    else:
        what = f"Migration {name} was applied but is not recorded in {MIGRATIONS_TABLE}"
    head = (
        f"{what}; no later migration was run. Applied and recorded in this run: {done} "
        "(`oxyde showmigrations` lists them all)."
    )
    if later:
        return (
            f"{head} A migration after it is already recorded ({', '.join(later)}), so do not use "
            f"`oxyde migrate {name} --fake`: it would remove that record instead (CHT-2263). Check the "
            f"state with `oxyde showmigrations` and record {name} by hand (CHT-1473)."
        )
    command = (
        f"cd {shlex.quote(os.getcwd())} && DATABASE_URL={shlex.quote(url)} "
        f"uv run --frozen oxyde migrate {shlex.quote(name)} --fake"
    )
    then = "Record it again with" if fake else "Check the schema against it, and once it checks out, record it with"
    return f"{head} {then}: {command} (CHT-1473)."


async def rollback_migration(
    migration_name: str,
    migrations_dir: str = "migrations",
    db_alias: str = "default",
    fake: bool = False,
) -> None:
    """Oxyde's rollback_migration, with the record removed in the
    downgrade's own transaction (CHT-2262). Same signature and arguments."""
    db_conn = await _get_connection(db_alias)
    if _executor.detect_dialect(db_conn.url) != "sqlite":
        return await original_rollback_migration(migration_name, migrations_dir, db_alias, fake)

    # From here to the downgrade, as Oxyde's own.
    migration_path = Path(migrations_dir) / f"{migration_name}.py"
    if not migration_path.exists():
        raise FileNotFoundError(f"Migration file not found: {migration_path}")
    applied = await _executor.get_applied_migrations(db_alias)
    _executor._check_rollback_dependency(migration_name, migrations_dir, applied)

    dialect = "sqlite"
    lock_acquired, lock_tx_id = await _executor._acquire_migration_lock(db_conn, dialect)
    if not lock_acquired:
        raise RuntimeError("Cannot acquire migration lock. Another migration process may be running.")
    try:
        if fake:
            await _executor.remove_migration(migration_name, db_alias)
        else:
            module = _executor._require_migration_module(migration_path)
            if not hasattr(module, "downgrade"):
                raise RuntimeError(f"Migration {migration_name} missing downgrade() function")
            schema_state = _executor.replay_migrations_up_to(migrations_dir, migration_path, include_target=True)
            ctx = _executor.MigrationContext(
                mode="execute", dialect=dialect, db_conn=db_conn, schema_state=schema_state,
            )
            module.downgrade(ctx)
            # The fix: the removal is the downgrade's last statement, in its
            # transaction, instead of a statement after the commit.
            ctx._execute_raw_sql(_remove_sql(migration_name))
            await ctx._execute_collected_sql()

        recorded = await _executor.get_applied_migrations(db_alias)
        if migration_name in recorded:
            files = [p.stem for p in _tracker.get_migration_files(migrations_dir)]
            raise RuntimeError(_still_recorded(migration_name, files, recorded, db_conn.url, fake))
    finally:
        await _executor._release_migration_lock(db_conn, dialect, lock_tx_id)


def _still_recorded(name: str, files: list[str], recorded: list[str], url: str, fake: bool) -> str:
    """The error for a migration that was rolled back (or faked) but is
    still in oxyde_migrations. `oxyde migrate <the one before> --fake`
    removes exactly this record only if it is the last one, both as
    recorded and in file order: Oxyde counts the steps in file order and
    takes them off the end of the recorded list."""
    what = "marked rolled back (--fake, no SQL ran)" if fake else "rolled back"
    head = (
        f"Migration {name} was {what} but is still recorded in {MIGRATIONS_TABLE}, so a server would take the "
        "database for up to date. The run stopped here; what it rolled back before this stays rolled back "
        "(`oxyde showmigrations` lists what is recorded). First check the schema: another process may have applied "
        f"{name} again since, and then the record is right and must stay."
    )
    by_hand = (
        f"{head} If its change is gone, delete its row from {MIGRATIONS_TABLE} by hand (CHT-2262)."
    )
    at = files.index(name)
    if recorded[-1] != name or any(later in recorded for later in files[at + 1:]):
        return by_hand
    # With nothing before it, it is the only record: "zero" removes them all.
    if at > 0:
        before = files[at - 1]
    elif recorded == [name]:
        before = "zero"
    else:
        return by_hand
    command = (
        f"cd {shlex.quote(os.getcwd())} && DATABASE_URL={shlex.quote(url)} "
        f"uv run --frozen oxyde migrate {shlex.quote(before)} --fake"
    )
    return f"{head} If its change is gone, remove the record with: {command} (CHT-2262)."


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


_ROLLBACK_HOOK = "_chaotic_cht2262_rollback_migration"


async def _rollback_trampoline(
    migration_name: str,
    migrations_dir: str = "migrations",
    db_alias: str = "default",
    fake: bool = False,
) -> None:
    """As _trampoline, for rollback_migration."""
    return await _chaotic_cht2262_rollback_migration(migration_name, migrations_dir, db_alias, fake)


_chaotic_cht2262_rollback_migration = rollback_migration


def apply() -> None:
    _oxyde_function.__globals__[_HOOK] = apply_migrations
    _oxyde_function.__code__ = _trampoline.__code__
    _oxyde_rollback.__globals__[_ROLLBACK_HOOK] = rollback_migration
    _oxyde_rollback.__code__ = _rollback_trampoline.__code__
