"""Whether an upgrade has the disk space it may need (CHT-2695).

The one that needs most is one that fails late. By then the database has
grown, and putting the old version back makes more copies of it. Running
out there leaves the old code beside a database it refuses, and the server
down. So the upgrade asks before it changes anything.
"""
import os
import shutil
from pathlib import Path

from . import auto_upgrade, upgrade_journal
from .markup import LineConsole, esc
from .server_ops import ServerOps

console = LineConsole()

MB = 1024 * 1024
# The new version's packages and web apps, built beside the running server.
# About 300 MB when measured, more if none of it was downloaded before.
BUILD = 500 * MB
# What else is written once the server is stopped, on either disk: the
# checkout, the server's own packages, the journal.
CHANGES = 100 * MB


def free_space(path: Path) -> int | None:
    """Bytes this user may still write where `path` is, or None if that
    cannot be told."""
    try:
        return shutil.disk_usage(path).free
    except OSError:
        return None


def _database_size() -> int:
    """With what is still in the -wal, which goes into the backup too."""
    total = 0
    for path in (_system.DATABASE_PATH, _system._sidecars(_system.DATABASE_PATH)[0]):
        try:
            total += path.stat().st_size
        except OSError:
            pass
    return total


def _copies(ops: ServerOps, target_commit: str, no_backup: bool) -> int:
    """How many times the database's size may be needed beside it: the
    backup, a copy of what a rollback replaces, and the backup once more as
    it is put back. Changing the database can double it, and what is changed
    is in the -wal, or in the copy that is kept, as well."""
    applied, wanted = auto_upgrade._applied_migrations(), upgrade_journal.migrations_at(ops, target_commit)
    changes = applied is None or wanted is None or applied != wanted
    return (0 if no_backup else 3) + (2 if changes else 0)


def _same_disk(one: Path, other: Path) -> bool:
    try:
        return os.stat(one).st_dev == os.stat(other).st_dev
    except OSError:
        return True


def _size(count: int) -> str:
    return f"{count / (1024 * MB):.1f} GB" if count >= 10 * 1024 * MB else f"{count / MB:.0f} MB"


def enough(ops: ServerOps, target_commit: str, *, no_backup: bool, build: bool, finishing: bool = False) -> bool:
    """Says so if there is not. `build`: the new version is still to be
    built. `finishing` an upgrade that was cut short, which goes on all the
    same: the server is likely down already, and that is the way up."""
    size = _database_size()
    data, home = _system.DATA_DIR, _system.GLOBAL_CONFIG_DIR
    for_data, for_home = _copies(ops, target_commit, no_backup) * size, BUILD if build else 0
    needs = [(data, for_data + for_home)] if _same_disk(data, home) else [(data, for_data), (home, for_home)]
    short = [(path, need, free) for path, need in ((path, need + CHANGES) for path, need in needs)
             if (free := ops.probe.free_space(path)) is not None and free < need]
    for path, need, free in short:
        console.print(f"There may not be enough free disk space for this upgrade: it can need {_size(need)}, "
                      f"and {_size(free)} is free where {path} is.", style="yellow" if finishing else "red", markup=False)
    if short and not finishing:
        console.print(f"The database is {esc(_size(size))}. If the new version fails, putting the old one back makes copies of it, "
                      "and if the disk filled up then, the server would stay down.")
        more = -(-max(need - free for _, need, free in short) // MB) * MB  # rounded up
        console.print(f"Free at least {esc(_size(more))} more, then run this again. "
                      "'chaotic system backup --list' shows the backups that are kept.")
    return not short or finishing


# Last, as in auto_upgrade.py: system.py imports upgrade.py at its top.
from . import system as _system  # noqa: E402
