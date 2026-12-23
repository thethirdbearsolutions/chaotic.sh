"""A rollback of several migrations starts only if every one of them can be
undone (CHT-2392).

Oxyde undoes them one by one, newest first, and finds out about each only
when it gets there. `oxyde migrate zero` undid seventy migrations, with the
data in what they had added, before the first one of all failed. A
migration with no ``downgrade()`` cannot be undone; one that has a reason
gives it at module level, as ``cannot_be_undone = "..."``. Nor can one whose
file is not here, or one that a migration still in place depends on. All of
these are looked for first, and nothing is undone if one is found.

``--fake`` undoes nothing, so it is not checked. A ``downgrade()`` that
fails on the data it finds still stops the run where it is.

`PORTED_FROM` works as in `atomic_migration_record.py`: a test fails when an
Oxyde upgrade changes what this copies, the choice of what to undo.
"""
from pathlib import Path

from oxyde import migrations
from oxyde.migrations import executor

oxyde_rollback_migrations = executor.rollback_migrations


PORTED_FROM = {
    "executor.rollback_migrations": "676212398d2cb6966339b89b418f44cbd0e5977477118c5187db659b6ba24164",
    "executor._get_migration_dependency": "e0c72e3dc8a5cf5718451275747ae21dd21430d7a7fba0a4faba44ff9c8046cb",
}


async def rollback_migrations(
    steps: int = 1, migrations_dir: str = "migrations", db_alias: str = "default", fake: bool = False,
) -> list[str]:
    if not fake:
        applied = await executor.get_applied_migrations(db_alias)
        files = {name: Path(migrations_dir) / f"{name}.py" for name in applied}
        modules = {name: executor._require_migration_module(path) for name, path in files.items() if path.exists()}
        needs = {name: executor._get_migration_dependency(module) for name, module in modules.items()}
        left, undone = list(applied), 0
        for name in reversed(applied):
            module = modules.get(name)
            if module is not None and undone == steps:
                break
            left.remove(name)
            undone += 1
            depending = [other for other in left if needs.get(other) == name]
            if module is None:
                # `oxyde migrate` counted its steps without this one, so it
                # would stop short of its target, too.
                why = "its file is not in the migrations directory."
            elif not callable(getattr(module, "downgrade", None)):
                why = getattr(module, "cannot_be_undone", "it has no downgrade().")
            elif depending:
                why = f"{depending[0]} depends on it, and would still be there."
            else:
                continue
            raise RuntimeError(f"Nothing was rolled back. {name} cannot be undone: {why}")
    return await oxyde_rollback_migrations(steps, migrations_dir, db_alias, fake)


def apply() -> None:
    # Both names: `oxyde migrate` imports it from the package as it runs.
    executor.rollback_migrations = migrations.rollback_migrations = rollback_migrations
