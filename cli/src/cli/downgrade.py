"""Go back to an older version past database changes (CHT-2421).

An older server refuses a database with migrations it does not have. So
before `chaotic system upgrade --allow-downgrade` checks the older version
out, the newer one, which has those migrations, undoes them. What was
written since stays, except what only the newer version has a place for.

Oxyde undoes the last N migrations *it applied*, whatever their names. So
the plan is checked before the server is stopped, and the result is read
from the database, not from the exit code (which CHT-2381 makes unreliable).
"""
import os
import sqlite3
import subprocess
from dataclasses import dataclass

from . import auto_upgrade, upgrade_journal
from .server_ops import ServerOps


@dataclass
class Plan:
    undo: list[str]  # oldest first
    back_to: str  # the newest migration that stays


def plan(ops: ServerOps, target_commit: str) -> Plan | str | None:
    """What must be undone for `target_commit` to run on this database:
    None if nothing, or why it cannot be done."""
    if not _system.DATABASE_PATH.exists():
        return None
    applied, known = _applied_in_order(), upgrade_journal.migrations_at(ops, target_commit)
    if applied is None or known is None:
        return "which database changes the older version has could not be read"
    undo = [name for name in applied if name not in known]
    if not undo:
        return None
    folder = _system.SERVER_DIR / auto_upgrade.MIGRATIONS
    here = sorted(path.stem for path in folder.glob("[0-9]*.py"))
    missing = [name for name in undo if name not in here]
    if missing:
        return f"the version that is checked out does not have {', '.join(missing)} either, so it cannot undo them"
    stays = [name for name in applied if name in known]
    # Oxyde counts back from the newest applied file to the one named, and
    # undoes that many of the ones applied last. Both must be exactly `undo`.
    newest = max((here.index(name) for name in applied if name in here), default=-1)
    back_to = max((name for name in stays if name in here), default=None)
    if (back_to is None or applied[-len(undo):] != undo or newest - here.index(back_to) != len(undo)):
        return "they were not applied in the order of their numbers, so undoing them could undo others"
    return Plan(undo, back_to)


def undo(what: Plan) -> tuple[bool, str]:
    """Undo them, with the checked-out version's own code. The server must
    be stopped and the database backed up. Returns (success, message)."""
    output = ""
    stays = [name for name in _applied_in_order() or [] if name not in what.undo]
    try:
        _system.run_command(
            ["uv", "run", "--frozen", "oxyde", "migrate", what.back_to],
            cwd=_system.PROJECT_DIR / "backend",
            timeout=120,
            env={**os.environ, "DATABASE_URL": f"sqlite+aiosqlite:///{_system.DATABASE_PATH}"},
            own_group=True,
        )
    except subprocess.TimeoutExpired:
        output = "It took longer than two minutes and was stopped."
    except subprocess.CalledProcessError as e:
        output = _system._command_output(e)
    except OSError as e:  # uv not on this shell's PATH
        output = str(e)
    if not stays or _applied_in_order() != stays:
        return False, "Undoing the database changes failed" + (f":\n{output}" if output else ".")
    return True, f"Undid {len(what.undo)} database change(s): {', '.join(reversed(what.undo))}"


def _applied_in_order() -> list[str] | None:
    """As Oxyde orders them; None when it cannot be read. A database without
    the record has none: a server runs on it as it is."""
    try:
        connection = sqlite3.connect(f"{_system.DATABASE_PATH.resolve().as_uri()}?mode=ro", uri=True, timeout=5)
        try:
            if not connection.execute("SELECT 1 FROM sqlite_master WHERE name = 'oxyde_migrations'").fetchone():
                return []
            return [row[0] for row in connection.execute("SELECT name FROM oxyde_migrations ORDER BY id")]
        finally:
            connection.close()
    except sqlite3.Error:
        return None


# Last, as in auto_upgrade.py: system.py imports this module at its top.
from . import system as _system  # noqa: E402
