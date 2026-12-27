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

The backup goes back only if nobody has used the database since. No clock
can tell: after a power cut the server starts by itself and people write to
it within seconds. So the upgrade leaves a file beside the database, and a
server removes it before its first request
(backend/app/db/first_served.py).
"""
import hashlib
import json
import os
import sys
import time
from dataclasses import asdict, dataclass, field, replace
from pathlib import Path

from . import auto_upgrade
from .markup import LineConsole, esc
from .server_ops import ServerOps

console = LineConsole()

# Phases. CHANGING: from the checkout to just before the start. STARTING:
# all in place, the new version not yet seen to answer. ROLLING_BACK: from
# the first step of a rollback. ROLLED_BACK: all back, but for the start.
CHANGING = "changing"
STARTING = "starting"
ROLLING_BACK = "rolling_back"
ROLLED_BACK = "rolled_back"
_PHASES = (CHANGING, STARTING, ROLLING_BACK, ROLLED_BACK)

# The file that a server which can take requests removes.
_NOT_SERVED = ".not-served"
_STALE_LOCK_SEC = 3600
_SAYS_IT_SERVED = "backend/app/db/first_served.py"


@dataclass
class Unfinished:
    """An upgrade that never got to its end."""
    from_commit: str
    to_commit: str
    backup: Path | None
    phase: str
    at: float
    service: dict | None = None  # see service_file()
    # An unfinished one (as a dict) that this one was started on top of: it
    # still knows the last version that worked, if this one fails too.
    earlier: dict | None = None
    # Versions that have run here (migrations, or the server) and have not
    # been shown to work.
    failed: list[str] = field(default_factory=list)
    # How often in a row finishing it has failed. The next run may then try a
    # newer version instead, and the one after that this one again (CHT-2733).
    finish_failed: int = 0
    # Nothing answered when find() asked, so do not wait for it again.
    # About this moment only, so not written down.
    silent: bool = False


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
        json.dump(_as_json(entry), f)
        f.flush()
        _to_disk(f.fileno())
    os.replace(staged, path)
    _system._fsync_dir(path.parent)


def _as_json(entry: Unfinished) -> dict:
    written = {**asdict(entry), "backup": str(entry.backup) if entry.backup else None}
    del written["silent"]
    return written


def _to_disk(fd: int) -> None:
    """fsync, which on macOS stops at the drive's own cache."""
    if sys.platform == "darwin":
        import fcntl
        try:
            fcntl.fcntl(fd, fcntl.F_FULLFSYNC)
            return
        except OSError:
            pass  # not every filesystem can
    os.fsync(fd)


def begin(from_commit: str | None, to_commit: str, backup: Path | None, *, fresh: bool = True,
          service: dict | None = None, earlier: Unfinished | None = None, earlier_failed: bool = True) -> None:
    """The upgrade is about to change the server. Raises OSError when that
    cannot be written down (a full disk): nothing has been changed then.
    `fresh`: `backup` holds all that is in the database now. Finishing an
    upgrade, it does not, and whether it may go back is as it was.
    `earlier_failed`: the version of `earlier` does not work."""
    if not from_commit:
        return
    before = read()
    kept = _as_json(earlier) if earlier else before.earlier if before else None
    failed = [*(before.failed if before else []), *([earlier.to_commit] if earlier and earlier_failed else [])]
    try:
        _write(Unfinished(from_commit, to_commit, backup, CHANGING, time.time(), service, kept, failed,
                          finish_failed=before.finish_failed if before and not earlier else 0))
        if fresh:
            not_served_yet()
    except OSError:
        if fresh:
            not_served_file().unlink(missing_ok=True)
        if before is None:
            _system.UPGRADE_JOURNAL.unlink(missing_ok=True)
        else:
            _write(before)
        raise


def phase(name: str) -> None:
    """The upgrade (or rollback) in the journal, if any, got to `name`."""
    _update(phase=name)


def tried() -> None:
    """The new version's own code runs from here on. It counts as failed
    until the journal ends."""
    entry = read()
    if entry is not None and entry.to_commit not in entry.failed:
        _update(failed=[*entry.failed, entry.to_commit])


def finish_failed() -> None:
    entry = read()
    if entry is not None:
        _update(finish_failed=entry.finish_failed + 1)


def its_turn_next() -> None:
    """To be finished, whatever newer version there is."""
    _update(finish_failed=0)


def not_its_fault() -> None:
    """Someone interrupted it."""
    entry = read()
    if entry is not None:
        _update(failed=[commit for commit in entry.failed if commit != entry.to_commit])


def service_file(update: "_system.ServiceFileUpdate") -> None:
    """The upgrade rewrote the service file; a rollback needs to know. The
    killed run's own entry stays: its backup is the old version's file."""
    entry = read()
    if entry and not entry.service and (update.status == "updated" or update.socket_change):
        _update(service={
            "status": update.status, "path": str(update.path) if update.path else None,
            "backup": str(update.backup) if update.backup else None,
            "socket_change": update.socket_change, "socket_previous": update.socket_previous,
            "written": _content(update.path)})


def _content(path: Path | None) -> str | None:
    """A digest: the file holds the server's secret key."""
    try:
        return hashlib.sha256(Path(path).read_bytes()).hexdigest() if path else None
    except OSError:
        return None


def service_file_update(entry: Unfinished | None) -> "_system.ServiceFileUpdate | None":
    """What service_file() wrote down. None if the file was changed since
    (`system reconfigure`): it is then not the upgrade's to put back."""
    if entry is None or not isinstance(entry.service, dict):
        return None
    said = entry.service
    if said.get("path") and _content(Path(said["path"])) != said.get("written"):
        console.print(f"[yellow]{esc(said['path'])} was changed since the upgrade, so it is left as it is.[/yellow]")
        return None
    update = _system.ServiceFileUpdate(
        str(said.get("status")), Path(said["path"]) if said.get("path") else None,
        Path(said["backup"]) if said.get("backup") else None)
    update.socket_change, update.socket_previous = said.get("socket_change"), said.get("socket_previous")
    return update


def _update(**changes) -> None:
    entry = read()
    if entry is None:
        return
    try:
        _write(replace(entry, at=time.time(), **changes))
    except OSError as e:  # the entry before it still leads to a repair
        console.print(f"[yellow]Could not write {esc(_system.UPGRADE_JOURNAL)}: {esc(e)}[/yellow]")


def end(undone: bool = False) -> None:
    """Nothing is left half done. What was written goes to disk first, so
    that no power cut can lose it and keep the journal's removal. `undone`:
    it was rolled back, and so the one before it, if any, is open again."""
    if not _system.UPGRADE_JOURNAL.exists():
        return
    os.sync()
    entry = read()
    try:
        if undone and entry is not None and (earlier := _parse(entry.earlier)):
            # Its database was in use before this one began.
            not_served_file().unlink(missing_ok=True)
            _write(replace(earlier, failed=list(dict.fromkeys([*earlier.failed, *entry.failed]))))
            return
        _system.UPGRADE_JOURNAL.unlink(missing_ok=True)
        _system._fsync_dir(_system.UPGRADE_JOURNAL.parent)
        not_served_file().unlink(missing_ok=True)
    except OSError as e:
        console.print(f"[yellow]Could not remove {esc(_system.UPGRADE_JOURNAL)}: {esc(e)}[/yellow]")


def not_served_file() -> Path:
    return _system.DATABASE_PATH.with_name(_system.DATABASE_PATH.name + _NOT_SERVED)


def not_served_yet() -> None:
    """From here on, a server that starts on this database says so."""
    if not _system.DATABASE_PATH.exists():
        return
    path = not_served_file()
    with open(path, "w") as f:
        f.write("Removed by the server when it starts: see chaotic's docs/self-upgrade.md.\n")
        f.flush()
        _to_disk(f.fileno())
    _system._fsync_dir(path.parent)


def may_have_served(ops: ServerOps, commit: str) -> bool:
    """Whether a server of `commit` (or anything else) may have taken
    requests on this database since not_served_yet()."""
    if not not_served_file().exists():
        return True
    can_say = ops.git.git_query(["cat-file", "-e", f"{commit}:{_SAYS_IT_SERVED}"])
    return can_say is None or can_say.returncode != 0


def read() -> Unfinished | None:
    try:
        return _parse(json.loads(_system.UPGRADE_JOURNAL.read_text()))
    except (OSError, ValueError):
        return None


def backups_needed() -> list[Path]:
    """The backups an unfinished upgrade may still go back to."""
    entry, needed = read(), []
    while entry is not None:
        needed += [entry.backup] if entry.backup else []
        entry = _parse(entry.earlier)
    return needed


def _parse(data) -> Unfinished | None:
    try:
        entry = Unfinished(data["from_commit"], data["to_commit"], Path(data["backup"]) if data["backup"] else None,
                           data["phase"], float(data["at"]), data.get("service"), data.get("earlier"),
                           [c for c in data.get("failed") or [] if isinstance(c, str)], int(data.get("finish_failed") or 0))
    except (ValueError, KeyError, TypeError, AttributeError):
        return None
    commits = all(isinstance(c, str) and _system.validate_git_ref(c) for c in (entry.from_commit, entry.to_commit))
    return entry if commits and entry.phase in _PHASES else None


def answers(ops: ServerOps, commit: str | None) -> bool:
    """The server is up, and nothing says it runs another version."""
    return bool(commit) and _is_up(ops) and _may_be(ops, commit)


def _is_up(ops: ServerOps) -> bool:
    info = ops.service.load_server_json()
    return ops.probe.health_check(info.get("port", _system.DEFAULT_PORT), host=info.get("host", "127.0.0.1"),
                                already_running=True)


def _may_be(ops: ServerOps, commit: str) -> bool:
    info = ops.service.load_server_json()
    return ops.probe.verify_deployed_commit(
        info.get("port", _system.DEFAULT_PORT), commit, host=info.get("host", "127.0.0.1"))[0] is not False


def _checkout_is_whole(ops: ServerOps) -> bool:
    """git moves HEAD last (or first), so a reset that was cut short leaves
    files of another version under it. The web bundles are committed, and
    every upgrade puts its own build over them."""
    changed = ops.git.git_query(["status", "--porcelain", "--untracked-files=no", "--", ".",
                                  ":(exclude)frontend/static/js/*.bundle.js"])
    return changed is not None and changed.returncode == 0 and not changed.stdout.strip()


def find(ops: ServerOps, current_commit: str | None) -> Unfinished | None:
    """The upgrade a kill left unfinished, or None. It is over if the
    server answers as what is checked out, all of it: a server refuses a
    database that is not of its version. Except while CHANGING to a new version that came
    up by itself: its frontend and service file may be the old ones."""
    entry = read()
    if entry is None:
        return None
    console.print("Found an upgrade that was not finished. Checking what state it left the server in...")
    if current_commit and current_commit not in (entry.from_commit, entry.to_commit):
        # Put right by hand since. Going on from it would undo that.
        console.print("[yellow]An earlier upgrade was cut short, but the server has been moved to another version "
                      "since, so that one is left at that.[/yellow]")
        end()
        return None
    if entry.phase == CHANGING and current_commit != entry.from_commit:
        return entry
    entry.silent = not _is_up(ops)
    if entry.silent or not current_commit or not _may_be(ops, current_commit) or not _checkout_is_whole(ops):
        return entry
    if not reopens(entry, current_commit):
        end()
        return None
    end(undone=True)
    earlier = read()
    return earlier if earlier != entry else None  # it could not be written: all stays as it was


def reopens(entry: Unfinished, current_commit: str | None) -> bool:
    """`entry` is over, but was put back by hand to a version whose own
    upgrade was never finished. That one is open again, and has the way back
    to the last that worked (CHT-2722)."""
    earlier = _parse(entry.earlier)
    return current_commit == entry.from_commit and earlier is not None and earlier.phase == CHANGING


def should_undo(ops: ServerOps, entry: Unfinished) -> bool:
    """Whether to go back rather than on: a rollback was under way, or this
    is the nightly run and the new version was already running (its migrations,
    then itself) when an earlier one died, so it may be what killed it. Never
    if it works now."""
    return not works(ops, entry) and (
        entry.phase in (ROLLING_BACK, ROLLED_BACK) or (auto_upgrade.unattended() and _failed(entry)))


def works(ops: ServerOps, entry: Unfinished) -> bool:
    """The new version is up. Waits for an answer once, not each time."""
    entry.silent = entry.silent or not _is_up(ops)
    return not entry.silent and auto_upgrade._answers_as(ops, entry.to_commit)


def _failed(entry: Unfinished) -> bool:
    return entry.to_commit in entry.failed or auto_upgrade.failed_before(entry.to_commit)


def is_stuck(ops: ServerOps, entry: Unfinished, current_commit: str | None) -> bool:
    """The new version is in place, has not been shown to work, and going
    back would lose data. A newer one may be the cure."""
    return (current_commit == entry.to_commit and _failed(entry) and not works(ops, entry)
            and isinstance(way_back(ops, entry), str))


def way_back(ops: ServerOps, entry: Unfinished) -> WayBack | str:
    """How to undo it, or why that would lose data. Ask with the server
    stopped: until then it may still be used.

    The backup is from before the upgrade changed anything. Putting it back
    is right as long as nobody has used the database since: a migration is
    still missing (neither version starts on such a database), or no server
    got as far as taking requests."""
    if not _system.DATABASE_PATH.exists():
        return WayBack(entry.from_commit, None, as_it_is=True)
    applied = auto_upgrade._applied_migrations()
    old, new = migrations_at(ops, entry.from_commit), migrations_at(ops, entry.to_commit)
    if applied is None or old is None or new is None:
        if entry.phase == ROLLED_BACK:  # it was put back
            return WayBack(entry.from_commit, None, as_it_is=True)
        return "which version the database belongs to could not be read"
    if (old - new) - applied:  # going to an older version (CHT-2421): some were undone for it
        if entry.backup is None or not entry.backup.exists():
            return "database changes were already undone for the older version, and there is no backup from before"
        # With only some of them undone, neither version starts on it.
        if not applied - new and may_have_served(ops, entry.to_commit):
            return "database changes were already undone for the older version, and it may have been used since"
        return WayBack(entry.from_commit, entry.backup)
    if applied <= old:
        return WayBack(entry.from_commit, None, as_it_is=True)
    if entry.backup is None:
        return "the database was already changed for the new version, and no backup was taken before"
    if not entry.backup.exists():
        return f"the database was already changed for the new version, and the backup {entry.backup} is gone"
    if new - applied or not may_have_served(ops, entry.to_commit):
        return WayBack(entry.from_commit, entry.backup)
    return "the database was already changed for the new version, and may have been used since"


def migrations_at(ops: ServerOps, commit: str) -> set[str] | None:
    """The names of the migrations `commit` has; None when git cannot say."""
    listing = ops.git.git_query(["ls-tree", "--name-only", commit, f"{auto_upgrade.MIGRATIONS}/"])
    if listing is None or listing.returncode != 0 or not isinstance(listing.stdout, str) or not listing.stdout.strip():
        return None
    names = [Path(path) for path in listing.stdout.split()]
    return {path.stem for path in names if path.suffix == ".py" and path.name[:1].isdigit()}


def remove_leftover_migrations(ops: ServerOps, commit: str) -> None:
    """After a reset to `commit`: the migrations of the other versions this
    upgrade had to do with. If a power cut damaged git's index, git may not
    know them as its own and leave them, and a server refuses to start beside
    a migration it has not run."""
    entry, others = read(), set()
    while entry is not None:
        others |= {entry.from_commit, entry.to_commit, *entry.failed}
        entry = _parse(entry.earlier)
    wanted = migrations_at(ops, commit) if others else None
    if wanted is None:
        return
    for other in others:
        for name in (migrations_at(ops, other) or set()) - wanted:
            (_system.SERVER_DIR / auto_upgrade.MIGRATIONS / f"{name}.py").unlink(missing_ok=True)


def whats_missing(ops: ServerOps, current_commit: str | None) -> str | None:
    """Why a server whose checkout is on the latest version is still not on
    it, or None. For upgrades killed without a journal: by a CLI from
    before there was one, or not by `system upgrade` at all."""
    applied = auto_upgrade._applied_migrations()
    wanted = migrations_at(ops, current_commit) if current_commit and applied is not None else None
    pending = sorted(wanted - applied) if wanted else []
    if pending:
        return f"{len(pending)} database migration(s) have not run ({', '.join(pending)})"
    if not answers(ops, current_commit) and not auto_upgrade._marked_since_boot():
        return "the server is not answering as that version"
    return None


def remove_stale_git_locks(killed: bool) -> None:
    """A git killed in the middle leaves its lock files, and every later
    git command refuses. If an upgrade was `killed`, its reset holds the
    upgrade lock for as long as it runs, so these are left over; a git of
    someone's own gets time to finish. If none is known to have been, only
    locks too old to belong to a git still running go."""
    git_dir = _system.SERVER_DIR / ".git"
    locks = [git_dir / name for name in ("index.lock", "HEAD.lock", "ORIG_HEAD.lock", "FETCH_HEAD.lock", "packed-refs.lock", "shallow.lock")]
    locks += (git_dir / "refs").rglob("*.lock")
    deadline = time.monotonic() + 10
    for lock in locks:
        try:
            if not killed and time.time() - lock.stat().st_mtime < _STALE_LOCK_SEC:
                continue
        except OSError:
            continue  # there is none
        while killed and lock.exists() and time.monotonic() < deadline:
            time.sleep(0.2)
        try:
            lock.unlink(missing_ok=True)
        except OSError:
            pass  # git then says what is wrong


def mend_index(ops: ServerOps) -> None:
    """A power cut can leave git's index cut short, and then every git
    command refuses, a fetch too. Make it again from HEAD, so that git still
    knows which files are its own to remove. Then have it compare the files:
    a reset rewrites those it is not sure of, and for a newer pyproject.toml
    uv builds the server again as it starts, which needs a network."""
    listing = ops.git.git_query(["ls-files"])
    if listing is not None and listing.returncode != 0:
        ops.git.git_query(["read-tree", "HEAD"])
        ops.git.git_query(["update-index", "-q", "--refresh"])


# Last, as in auto_upgrade.py: system.py imports this module at its top.
from . import system as _system  # noqa: E402
