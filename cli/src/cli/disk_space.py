"""Whether an upgrade has the disk space it may need (CHT-2695).

The one that needs most is one that fails late. By then the database has
grown, and putting the old version back makes more copies of it. Running
out there leaves the old code beside a database it refuses, and the server
down. So the upgrade asks before it changes anything.
"""
import os
import shutil
from collections.abc import Callable
from pathlib import Path

from . import auto_upgrade, upgrade_journal
from .markup import LineConsole
from .server_ops import ServerOps

console = LineConsole()

MB = 1024 * 1024
# The new version's packages and web apps, built beside the running server.
# About 300 MB when measured, more if none of it was downloaded before.
BUILD = 500 * MB
# What else is written once the server is stopped, on either disk: the
# checkout, the server's own packages, the journal.
CHANGES = 100 * MB


def _bytes(paths) -> int:
    """What they take up. uv links one file into several places."""
    files = {}
    for path in paths:
        try:
            stat = path.lstat()
            files[stat.st_dev, stat.st_ino] = stat.st_blocks * 512
        except OSError:
            pass
    return sum(files.values())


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
    is in the -wal, or in the copy that is kept, as well. SQLite sorts in the
    system's temporary folder, up to 0.7 times the size when measured: these
    cover it on the same disk, and a small /tmp of its own is not looked at."""
    applied, wanted = auto_upgrade._applied_migrations(), upgrade_journal.migrations_at(ops, target_commit)
    changes = applied is None or wanted is None or applied != wanted
    return (0 if no_backup else 3) + (2 if changes else 0)


def _for_copies(ops: ServerOps, target_commit: str, no_backup: bool) -> int:
    """Less what killed backups left, which making a new one removes first.
    That the oldest backup goes too is not counted: moving a backup away
    would then keep that one, and what is asked for would grow as much as
    was freed."""
    need = _copies(ops, target_commit, no_backup) * _database_size()
    return need if no_backup else max(0, need - _bytes(_system.unfinished_backups()))


def _for_build() -> int:
    """A build that is there already is built over."""
    return max(0, BUILD - _bytes(Path(folder, name) for folder, _, names in os.walk(_system.STAGING_DIR) for name in names))


def _existing(path: Path) -> Path:
    while not path.exists() and path != path.parent:
        path = path.parent
    return path


def _same_disk(one: Path, other: Path) -> bool:
    """Whether they share their free space. Volumes of one pool (btrfs,
    APFS) do, with device numbers of their own."""
    try:
        if os.stat(one).st_dev == os.stat(other).st_dev:
            return True
        first, second = shutil.disk_usage(one), shutil.disk_usage(other)
    except OSError:
        return True
    return first.total == second.total and abs(first.free - second.free) < 10 * MB


def _size(count: int, up: bool = False) -> str:
    """Rounded down, or up: what is asked for must be enough."""
    unit, name = (MB, "MB") if count < 10 * 1024 * MB else (1024 * MB / 10, "GB")
    whole = int(-(-count // unit) if up else count // unit)
    return f"{whole} MB" if name == "MB" else f"{whole / 10:.1f} GB"


def _short(ops: ServerOps, copies: int, build: int) -> list[tuple[Path, int, int, int, int]]:
    """The disks that may be too full: where, what is free, what it can
    need, and how much of that is for copies and for the build."""
    data, home = _existing(_system.DATA_DIR), _existing(_system.GLOBAL_CONFIG_DIR)
    short = []
    for path, *parts in [(data, copies, build)] if _same_disk(data, home) else [(data, copies, 0), (home, 0, build)]:
        free, need = ops.probe.free_space(path), sum(parts) + CHANGES
        if free is not None and free < need:
            short.append((path, free, need, *parts))
    return short


def enough(ops: ServerOps, target_commit: str, *, no_backup: bool, build: bool, built: bool = False,
           go_on: Callable[[], bool] = lambda: False) -> bool:
    """Says so if there is not. `build`: the new version is still to be
    built. `built`: it just was, so a next run asks for that again.
    `go_on`, asked if there is not: whether it only warns, as this may be
    what brings a server that is down back up."""
    copies = _for_copies(ops, target_commit, no_backup)
    short = _short(ops, copies, _for_build() if build else 0)
    if not short:
        return True
    goes_on = go_on()
    if built and not goes_on:
        short = _short(ops, copies, _for_build())
    if goes_on:
        auto_upgrade.going_on_short_of_disk()
    _say(short, goes_on)
    return goes_on


def warn_before_going_back(ops: ServerOps) -> None:
    """Going back keeps a copy of the database it replaces, and copies the
    backup into place."""
    _say(_short(ops, 2 * _database_size(), 0), True)


def _say(short, go_on: bool) -> None:
    style = "yellow" if go_on else "red"
    for path, free, need, copies, build in short:
        parts = [f"{_size(copies, up=True)} for copies of the database"] if copies else []
        parts += [f"{_size(build, up=True)} to build the new version"] if build else []
        parts += [f"{_size(CHANGES)} to spare"]
        console.print(f"There may not be enough free disk space where {path} is: this can need {_size(need, up=True)}, "
                      f"and {_size(free)} is free.", style=style, markup=False)
        console.print(f"That is {', '.join(parts)}.", markup=False)
        if go_on:
            continue
        console.print(f"Free at least {_size(need - free, up=True)} more there, then run this again.", markup=False)
        if copies > build:
            console.print("If the new version fails, putting the old one back copies the database, and if the disk "
                          "filled up then, the server would stay down.")
            if len(_system.list_backups()) > 1:
                console.print("Old backups are files in that folder ('chaotic system backup --list' names them). "
                              "They can be moved to another disk. Keep the newest.")


# Last, as in auto_upgrade.py: system.py imports upgrade.py at its top.
from . import system as _system  # noqa: E402
