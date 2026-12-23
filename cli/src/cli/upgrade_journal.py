"""Put right an upgrade that was killed (CHT-2369).

An upgrade that fails undoes itself. One killed outright (a power cut,
SIGKILL, the out-of-memory killer) cannot, and what it leaves depends on
the moment: a half-replaced checkout, dependencies of neither version, a
database with some of the migrations, a rollback cut in half. The commit
that is checked out does not tell.

So the upgrade writes UPGRADE_JOURNAL just before it first changes
anything: where it came from, where it was going, the backup it took, and
then each phase as it begins. It is removed once the new version has
answered, or once a rollback is complete. The next `chaotic system
upgrade`, by hand or the nightly one, finds it and

- finishes that upgrade, from the checkout on (every step can be repeated),
  going back to where the killed one started if that fails, or
- finishes the rollback, if that is what was cut short.
"""
import json
import os
import time
from dataclasses import dataclass
from pathlib import Path

from . import auto_upgrade
from .markup import LineConsole, esc

console = LineConsole()

# Phases. CHANGING: from the checkout to just before the start. STARTING:
# all in place, the new version not yet seen to answer. ROLLING_BACK: from
# the first step of a rollback. ROLLED_BACK: all back, but for the start.
CHANGING = "changing"
STARTING = "starting"
ROLLING_BACK = "rolling_back"
ROLLED_BACK = "rolled_back"
_PHASES = (CHANGING, STARTING, ROLLING_BACK, ROLLED_BACK)

# A database written to longer than this after the journal's last entry has
# been used by a running server since: longer than migrating (120 seconds)
# and the first health check together can take.
_UPGRADE_S_OWN_WRITES_SEC = 180


@dataclass
class Unfinished:
    """An upgrade that never got to its end."""
    from_commit: str
    to_commit: str
    backup: Path | None
    phase: str
    at: float


@dataclass
class WayBack:
    """What undoing an unfinished upgrade takes. `restore` is the backup to
    put back. `as_it_is`: the database never left the old version, so its
    present contents are right for it (a backup taken now is the one to go
    back to)."""
    commit: str
    restore: Path | None
    as_it_is: bool = False


def _write(entry: Unfinished) -> None:
    """Durably, before what it announces: a power cut must not lose it."""
    path = _system.UPGRADE_JOURNAL
    path.parent.mkdir(parents=True, exist_ok=True)
    staged = path.with_name(f".{path.name}.tmp")
    with open(staged, "w") as f:
        json.dump({"from_commit": entry.from_commit, "to_commit": entry.to_commit,
                   "backup": str(entry.backup) if entry.backup else None, "phase": entry.phase, "at": entry.at}, f)
        f.flush()
        os.fsync(f.fileno())
    os.replace(staged, path)
    _system._fsync_dir(path.parent)


def begin(from_commit: str | None, to_commit: str, backup: Path | None) -> None:
    """The upgrade is about to change the server. Raises OSError when that
    cannot be written down (a full disk): nothing has been changed then."""
    if from_commit:
        _write(Unfinished(from_commit, to_commit, backup, CHANGING, time.time()))


def phase(name: str) -> None:
    """The upgrade (or rollback) in the journal, if any, got to `name`."""
    entry = read()
    if entry is None:
        return
    entry.phase, entry.at = name, time.time()
    try:
        _write(entry)
    except OSError as e:  # the entry before it still leads to a repair
        console.print(f"[yellow]Could not write {esc(_system.UPGRADE_JOURNAL)}: {esc(e)}[/yellow]")


def end() -> None:
    """Nothing is left half done. What was written goes to disk first, so
    that no power cut can lose it and keep the journal's removal."""
    if not _system.UPGRADE_JOURNAL.exists():
        return
    os.sync()
    try:
        _system.UPGRADE_JOURNAL.unlink(missing_ok=True)
        _system._fsync_dir(_system.UPGRADE_JOURNAL.parent)
    except OSError as e:
        console.print(f"[yellow]Could not remove {esc(_system.UPGRADE_JOURNAL)}: {esc(e)}[/yellow]")


def read() -> Unfinished | None:
    try:
        data = json.loads(_system.UPGRADE_JOURNAL.read_text())
        entry = Unfinished(data["from_commit"], data["to_commit"],
                           Path(data["backup"]) if data["backup"] else None, data["phase"], float(data["at"]))
    except (OSError, ValueError, KeyError, TypeError):
        return None
    commits = all(isinstance(c, str) and _system.validate_git_ref(c) for c in (entry.from_commit, entry.to_commit))
    return entry if commits and entry.phase in _PHASES else None


def answers(commit: str | None) -> bool:
    """The server is up, and nothing says it runs another version."""
    info = _system.load_server_json()
    port, host = info.get("port", _system.DEFAULT_PORT), info.get("host", "127.0.0.1")
    return bool(commit) and _system.health_check(port, host=host) and (
        _system.verify_deployed_commit(port, commit, host=host)[0] is not False)


def find(current_commit: str | None) -> Unfinished | None:
    """The upgrade a kill left unfinished, or None. One that only never got
    to say that it was done is done."""
    entry = read()
    if entry is None:
        return None
    done = entry.phase == ROLLED_BACK or (
        entry.phase == STARTING and current_commit == entry.to_commit and answers(entry.to_commit))
    if done:
        end()
        return None
    return entry


def way_back(entry: Unfinished) -> WayBack | None:
    """How to undo it, or None when that would lose data.

    The backup is from before the server was stopped. Putting it back is
    right as long as nobody has used the database since, which holds while
    a migration is still missing (neither version starts on such a
    database), or when the last write to it is the upgrade's own."""
    applied = auto_upgrade._applied_migrations()
    if not _system.DATABASE_PATH.exists():
        return WayBack(entry.from_commit, None, as_it_is=True)
    old, new = migrations_at(entry.from_commit), migrations_at(entry.to_commit)
    if applied is not None and old is not None and applied <= old:
        return WayBack(entry.from_commit, None, as_it_is=True)
    if entry.backup is None or not entry.backup.exists():
        return None
    unfinished = applied is not None and new is not None and bool(new - applied)
    if unfinished or _last_written() <= entry.at + _UPGRADE_S_OWN_WRITES_SEC:
        return WayBack(entry.from_commit, entry.backup)
    return None


def _last_written() -> float:
    """When the database was last written to, the WAL included."""
    times = [0.0]
    for path in (_system.DATABASE_PATH, _system.DATABASE_PATH.with_name(_system.DATABASE_PATH.name + "-wal")):
        try:
            times.append(path.stat().st_mtime)
        except OSError:
            pass
    return max(times)


def migrations_at(commit: str) -> set[str] | None:
    """The names of the migrations `commit` has; None when git cannot say."""
    listing = _system._git_query(["ls-tree", "--name-only", commit, f"{auto_upgrade.MIGRATIONS}/"])
    if listing is None or listing.returncode != 0 or not isinstance(listing.stdout, str) or not listing.stdout.strip():
        return None
    names = [Path(path) for path in listing.stdout.split()]
    return {path.stem for path in names if path.suffix == ".py" and path.name[:1].isdigit()}


def whats_missing(current_commit: str | None) -> str | None:
    """Why a server whose checkout is on the latest version is still not on
    it, or None. For upgrades killed without a journal: by a CLI from
    before there was one, or not by `system upgrade` at all."""
    applied = auto_upgrade._applied_migrations()
    wanted = migrations_at(current_commit) if current_commit and applied is not None else None
    pending = sorted(wanted - applied) if wanted else []
    if pending:
        return f"{len(pending)} database migration(s) have not run ({', '.join(pending)})"
    if not answers(current_commit) and not auto_upgrade._stopped_by_hand(died=False):
        return "the server is not answering as that version"
    return None


def remove_stale_git_locks() -> None:
    """A git killed in the middle leaves its lock files, and every later
    git command refuses. We hold the upgrade lock, so whatever holds one now
    is a git that outlived the killed upgrade: give it time to finish."""
    git_dir = _system.SERVER_DIR / ".git"
    locks = [git_dir / name for name in ("index.lock", "HEAD.lock", "ORIG_HEAD.lock")]
    locks += (git_dir / "refs" / "heads").rglob("*.lock")
    deadline = time.monotonic() + 10
    for lock in locks:
        while lock.exists() and time.monotonic() < deadline:
            time.sleep(0.2)
        try:
            lock.unlink(missing_ok=True)
        except OSError:
            pass  # git then says what is wrong


# Last, as in auto_upgrade.py: system.py imports this module at its top.
from . import system as _system  # noqa: E402
