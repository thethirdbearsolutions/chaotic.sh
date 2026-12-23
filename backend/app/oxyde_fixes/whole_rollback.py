"""A rollback of several migrations starts only if every one of them can be
undone (CHT-2392).

Oxyde undoes them one by one, newest first, and finds out about each only
when it gets there. `oxyde migrate zero` undid seventy migrations, with the
data in what they had added, before the first one of all failed. A
migration with no ``downgrade()`` cannot be undone; one that has a reason
gives it at module level, as ``cannot_be_undone = "..."``. Now both are
looked for first, and nothing is undone if one is found.

``--fake`` undoes nothing, so it is not checked. A ``downgrade()`` that
fails on the data it finds still stops the run where it is.
"""
from pathlib import Path

from oxyde import migrations
from oxyde.migrations import executor

oxyde_rollback_migrations = executor.rollback_migrations


async def rollback_migrations(
    steps: int = 1, migrations_dir: str = "migrations", db_alias: str = "default", fake: bool = False,
) -> list[str]:
    if not fake:
        applied = await executor.get_applied_migrations(db_alias)
        for name in reversed(applied[-steps:] if steps < len(applied) else applied):
            path = Path(migrations_dir) / f"{name}.py"
            if not path.exists():
                continue  # Oxyde's own error, when it gets there
            module = executor._require_migration_module(path)
            if not hasattr(module, "downgrade"):
                why = getattr(module, "cannot_be_undone", "it has no downgrade().")
                raise RuntimeError(f"Nothing was rolled back. {name} cannot be undone: {why}")
    return await oxyde_rollback_migrations(steps, migrations_dir, db_alias, fake)


def apply() -> None:
    # Both names: `oxyde migrate` imports it from the package as it runs.
    executor.rollback_migrations = migrations.rollback_migrations = rollback_migrations
