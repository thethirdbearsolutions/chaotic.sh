"""A server that upgrades itself each night (CHT-1461).

`chaotic system auto-upgrade on` installs a systemd user timer that runs
`chaotic system upgrade --unattended` once a day. The upgrade itself is
the ordinary one in system.py: same lock, backup, staging checkout,
health check and rollback. This module is what "nobody is watching" adds:

- It follows a branch (`deploy/live` by default) whose owner moves it
  only to commits that passed every test, and only forward.
- It holds back, leaving the server as it is, when a migration it would
  run says it deletes or rewrites existing data, or does not say
  (`changes_existing_data`, see pending_data_changes), when the server
  was stopped by hand, and when this same commit already failed here.
- It lets the target's own CLI do the work when that differs from the
  installed one (hand_over), so an upgrade never depends on a CLI that is
  a version behind.
- It writes what happened to RECORD, beside the database. The server
  reports it as `last_auto_upgrade` in GET /api/version and the MCP tool
  `server_info`, so someone with no access to the machine can read it.
  That endpoint needs no login: only sentences written here go in, never
  a command's output or a path.

The two units are the only configuration; `off` removes them.
"""
import ast
import contextlib
import functools
import json
import os
import re
import shutil
import sqlite3
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import click

from . import server_ops
from .markup import LineConsole, esc
from .server_ops import ServerOps

console = LineConsole()

SERVICE = "chaotic-upgrade.service"
TIMER = "chaotic-upgrade.timer"
DEFAULT_BRANCH = "deploy/live"
DEFAULT_AT = "04:00"
RECORD_NAME = "auto-upgrade.json"
# The first line of the service unit: what `on` was asked for, read back by
# `status` and by refresh_units().
_SETTINGS_PREFIX = "# chaotic auto-upgrade settings: "
# Set for the target's CLI by hand_over(), so it does not hand over again.
HANDED_OVER_ENV = "CHAOTIC_UPGRADE_HANDED_OVER"
MIGRATIONS = "backend/migrations"

# Phases of a run, as they read in "it failed while ...". LOCK and CLI are
# compared against; the rest are only words.
LOCK = "starting"
CLI = "reinstalling the chaotic command"
NEXT_APP = "putting the new web app in place"


class UnattendedRun:
    """What the run now in progress has got to; None when attended."""

    def __init__(self):
        self.phase = LOCK
        self.from_commit: str | None = None
        self.to_commit: str | None = None
        self.outcome: str | None = None
        self.reason: str | None = None
        self.notes: list[str] = []  # what a finished upgrade left undone
        self.short_of_disk = False  # and went on: the server was down
        self.stopped = False  # the server was taken down
        self.blame = False  # the new version ran, so a failure is its own
        self.intact = True  # the old version and its data are as they were
        self.answering = True
        self.stayed_on: str | None = None  # the new version, kept though finishing it failed
        # What earlier runs left, read before this one writes anything.
        before = read_record()
        self.failed = {key: before.get(key) for key in ("failed_commit", "failed_at", "failed_step")}
        self.failed_earlier = self.failed
        # The server may be down because of an earlier run: one that ended
        # not knowing, or was killed and so left "running" (which is this
        # run's own after a hand-over).
        self.down = bool(before.get("down")) or (
            before.get("outcome") == "running" and not os.environ.get(HANDED_OVER_ENV))


_run: UnattendedRun | None = None


def unattended() -> bool:
    return _run is not None


def _now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


# --- The record the server reports ------------------------------------------

def record_path() -> Path:
    return _system.DATA_DIR / RECORD_NAME


def read_record() -> dict:
    try:
        data = json.loads(record_path().read_text())
    except (OSError, ValueError):
        return {}
    return data if isinstance(data, dict) else {}


def write_record(outcome: str, *, from_commit: str | None = None, to_commit: str | None = None,
                 reason: str | None = None, **private) -> None:
    """Best effort: failing to write it must not fail an upgrade. `private`
    is what a later run needs to know and the server does not report."""
    data = {"outcome": outcome, "at": _now(), "from_commit": from_commit, "to_commit": to_commit,
            "reason": reason, **private}
    try:
        record_path().parent.mkdir(parents=True, exist_ok=True)
        _system._write_private_file(record_path(), json.dumps(data, indent=2))
    except OSError as e:
        console.print(f"[yellow]Could not write {esc(record_path())}: {esc(e)}[/yellow]")


# --- Hooks system_upgrade calls; each does nothing in an attended upgrade ----

def phase(name: str, *, from_commit: str | None = None, to_commit: str | None = None,
          stopped: bool = False, changed: bool = False, blame: bool = False) -> None:
    if blame:
        _system.upgrade_journal.tried()
    if _run is None:
        return
    write = _run.phase == LOCK or blame
    _run.phase = name
    _run.from_commit = from_commit or _run.from_commit
    _run.to_commit = to_commit or _run.to_commit
    _run.stopped = _run.stopped or stopped
    _run.blame = _run.blame or blame
    if changed:
        _run.intact = False  # until a rollback says otherwise
    if write:
        # What a run that dies without a word leaves. From when the new
        # version runs, it counts as having failed until shown to work.
        if _run.blame:
            _run.failed = {"failed_commit": _run.to_commit, "failed_at": _now(), "failed_step": name}
        write_record("running", from_commit=_run.from_commit, to_commit=_run.to_commit, down=_run.down, **_run.failed)


def rolled_back(complete: bool) -> None:
    if _run is not None:
        _run.intact = complete


def stayed_on(commit: str) -> None:
    if _run is not None:
        _run.intact, _run.stayed_on = False, commit


def frontend(ok: bool, message: str) -> None:
    if _run is not None and (not ok or message.startswith("skipped")):
        _run.notes.append("The web app could not be rebuilt, so it may be older than the server.")


def next_app_missing() -> None:
    if _run is not None:
        _run.notes.append("The new web app at /next could not be updated.")


def fetch(ops: ServerOps, target_version: str | None) -> bool:
    """Fetch the target. Unattended, a branch is fetched by name: that fails
    when it was deleted, where a plain fetch keeps the last one seen and
    every night would look like nothing new."""
    if _run is not None and os.environ.get(HANDED_OVER_ENV):
        return True  # by the CLI that handed over
    if _run is None or not (target_version or "").startswith("origin/"):
        return ops.git.fetch_updates()
    return fetch_branch(target_version.removeprefix("origin/"))


def fetch_branch(branch: str) -> bool:
    try:
        _system.run_command(["git", "fetch", "origin", f"+refs/heads/{branch}:refs/remotes/origin/{branch}"],
                            cwd=_system.SERVER_DIR, timeout=120)
        return True
    except (subprocess.SubprocessError, OSError):
        return False


_NOT_ANSWERING = "The server is not answering, or not as the version it should be."


def _stop(outcome: str, reason: str | None) -> None:
    """End the run here, on purpose, with the server untouched. Not
    quietly if the server is not answering, unless it was stopped."""
    if outcome != "skipped" and not _run.answering:
        if outcome == "nothing_new":
            _run.reason = "There is nothing newer to move to."
            raise SystemExit(1)
        reason = f"{_NOT_ANSWERING} {reason}"
    _run.outcome, _run.reason = outcome, reason
    if reason:
        console.print(f"[yellow]{esc(reason)}[/yellow]")
    console.print("Nothing was changed and the server was not stopped.")
    raise SystemExit(0 if outcome == "skipped" or _run.answering else 1)


def check_direction(direction: str) -> None:
    """Only forward. A server already past the branch (upgraded by hand to
    something newer) is up to date, not in trouble."""
    if _run is None:
        return
    if direction == "backward":
        _stop("nothing_new", "The server is already past the version this follows.")
    if direction == "diverged":
        _run.reason = ("The version to move to does not descend from the one that is running, so this would not "
                       "be an upgrade. Someone has to choose by hand.")
    if direction == "unknown":
        _run.reason = "Could not tell whether the version to move to is newer than the one that is running."
        console.print(f"[red]{esc(_run.reason)}[/red]")
        raise SystemExit(1)


def _answers_as(ops: ServerOps, commit: str | None) -> bool:
    """The server is up and says it runs `commit`."""
    info = ops.service.load_server_json()
    port, host = info.get("port", _system.DEFAULT_PORT), info.get("host", "127.0.0.1")
    return bool(commit) and ops.probe.health_check(port, host=host) and (
        ops.probe.verify_deployed_commit(port, commit, host=host)[0] is True)


def _stopped_by_hand(ops: ServerOps, died: bool) -> bool:
    """`chaotic system stop` leaves a mark. For one stopped with systemctl:
    that closes chaotic.socket too, or leaves the service inactive, unless
    it was an upgrade that `died` which did it. The service's state alone
    cannot tell: its process exits non-zero when it is told to stop, which
    systemd calls failed, as it does a crash."""
    state = ops.service.service_state()
    if state not in _system._STOPPED_STATES or ops.service.socket_active():
        return False
    if _marked_since_boot():
        return True
    if died:
        return False
    if ops.service.socket_mode_installed():
        return _systemctl("is-active", _system.SYSTEMD_SOCKET).stdout.strip() == "inactive"
    return state == "inactive"


def _marked_since_boot() -> bool:
    """A boot starts the server without removing the mark."""
    try:
        marked = _system.STOPPED_BY_HAND.stat().st_mtime
        return marked > time.time() - time.clock_gettime(time.CLOCK_BOOTTIME)
    except FileNotFoundError:
        return False
    except (OSError, AttributeError):  # CLOCK_BOOTTIME is Linux only
        return True


def check_server(ops: ServerOps, commit: str | None, unfinished: bool = False) -> None:
    """Before anything else: is the server running, as the checkout says?

    One stopped by hand is left alone. One that an earlier run may have left
    down is started again, once; if that does not help, this run and every
    later one says so instead of upgrading over it. The start is safe: a
    server refuses a database that does not match its code. Not when that
    run is still `unfinished` (CHT-2369): this one then finishes it."""
    if _run is None:
        return
    died = _run.down or unfinished or _system.DEPLOY_HOLD.exists()
    if _stopped_by_hand(ops, died):
        _stop("skipped", "The server was stopped, so the upgrade left it alone.")
    if unfinished:
        _run.answering = _run.down = False
        return
    _run.answering = _answers_as(ops, commit)
    if _run.answering:
        _system.STOPPED_BY_HAND.unlink(missing_ok=True)  # started with systemctl since
    if died and not _run.answering:
        console.print("An earlier upgrade did not finish. Starting the server...")
        _run.answering = ops.service.start_service() and _answers_as(ops, commit)
    _run.down = died and not _run.answering
    if _run.down:
        _run.reason = "An earlier upgrade stopped partway and the server could not be started again."
        raise SystemExit(1)


def it_answers() -> None:
    """The version of an unfinished upgrade does, after all."""
    if _run is not None:
        _run.answering = True


def handed_over_to() -> str | None:
    """The version that the installed CLI handed this run over to install."""
    return os.environ.get(HANDED_OVER_ENV) if _run is not None else None


def failed_before(commit: str) -> bool:
    """Whether an earlier nightly run got as far as starting `commit` and
    failed, or died."""
    return _run is not None and _run.failed["failed_commit"] == commit


def started_after_all(ops: ServerOps, commit: str) -> bool:
    """Unattended: whether all a version that does not answer needed was a
    start. By hand, the upgrade that follows starts it."""
    if _run is None:
        return False
    _run.answering = ops.service.start_service() and _answers_as(ops, commit)
    return _run.answering


def nothing_newer() -> None:
    """The version on the server does not work, going back would lose data,
    and there is no other to move to, or none can be fetched."""
    if _run is not None:
        _stop("held", "The version on it was tried and does not work, and going back would lose data. A newer version "
                      "will be taken. To try this one again, run `chaotic system upgrade --yes` on the server.")


def lock_busy() -> None:
    if _run is not None:
        _run.outcome = "skipped"
        _run.reason = "Another chaotic system command was running, so the upgrade was left for next time."
        raise SystemExit(0)


def nothing_new() -> None:
    if _run is None:
        return
    if not _run.answering:
        _stop("nothing_new", None)
    _run.outcome = "nothing_new"


def by_hand(commit: str) -> str:
    return f"`chaotic system upgrade --version {commit[:12]}`"


def not_enough_space() -> None:
    if _run is not None:
        _stop("held", "There is not enough free disk space on the server to upgrade it safely.")


def going_on_short_of_disk() -> None:
    if _run is not None:
        _run.short_of_disk = True


def check_holds(ops: ServerOps, target_commit: str) -> None:
    """Whether an unattended upgrade to `target_commit` may go ahead. Runs
    before anything is prepared or stopped."""
    if _run is None:
        return
    if _run.failed["failed_commit"] == target_commit:
        _stop("held", f"This version was tried on {_run.failed['failed_at']} and failed while "
                      f"{_run.failed['failed_step']}, so it is not tried again. A newer version will be. To retry this "
                      f"one, run {by_hand(target_commit)} on the server.")
    try:
        holds = pending_data_changes(ops, target_commit)
    except CannotTell as e:
        _stop("held", f"{e} So it is not known whether this version would change existing data. Someone has to look.")
    if holds:
        # The command first: the server reports only so many characters.
        _stop("held", f"An unattended upgrade does not change existing data. To go ahead, run "
                      f"{by_hand(target_commit)} on the server. {' '.join(holds)}")


# --- Does the upgrade delete or rewrite existing data? -----------------------

class CannotTell(Exception):
    """What would run could not be read. Shown to anyone: no paths."""


def declared_data_change(source: str) -> str | bool | None:
    """A migration's own `changes_existing_data`: the reason (a string) when
    it deletes or rewrites data, False when it does not, None when it does
    not say, or not as a plain literal. Read without running the file."""
    try:
        tree = ast.parse(source)
    except (SyntaxError, ValueError):
        return None
    value, seen = None, False
    for node in tree.body:
        targets = node.targets if isinstance(node, ast.Assign) else [node.target] if isinstance(node, ast.AnnAssign) else []
        if any(isinstance(t, ast.Name) and t.id == "changes_existing_data" for t in targets):
            if seen:
                return None  # said twice
            seen = True
            try:
                value = ast.literal_eval(node.value)
            except (ValueError, TypeError):
                return None
    if value is False or (isinstance(value, str) and value.strip()):
        return value
    return None


def _applied_migrations() -> set[str] | None:
    """The names recorded in the database; None when it cannot be read."""
    if not _system.DATABASE_PATH.exists():
        return None
    try:
        connection = sqlite3.connect(f"{_system.DATABASE_PATH.resolve().as_uri()}?mode=ro", uri=True, timeout=5)
        try:
            return {row[0] for row in connection.execute("SELECT name FROM oxyde_migrations")}
        finally:
            connection.close()
    except sqlite3.Error:
        return None


def pending_data_changes(ops: ServerOps, target_commit: str) -> list[str]:
    """One sentence for each migration that `target_commit` would run here
    and that changes existing data, or does not say whether it does.
    CannotTell when that cannot be read."""
    applied = _applied_migrations()
    if applied is None:
        raise CannotTell("Could not read which migrations the database already has.")
    listing = ops.git.git_query(["ls-tree", "--name-only", target_commit, f"{MIGRATIONS}/"])
    if listing is None or listing.returncode != 0 or not listing.stdout.strip():
        raise CannotTell("Could not read the new version's migrations.")
    holds = []
    for path in sorted(listing.stdout.split()):
        name = Path(path).stem
        # What Oxyde takes for a migration: [0-9]*.py.
        if not path.endswith(".py") or not name[:1].isdigit() or name in applied:
            continue
        shown = ops.git.git_query(["show", f"{target_commit}:{path}"])
        declared = declared_data_change(shown.stdout) if shown is not None and shown.returncode == 0 else None
        if declared is None:
            holds.append(f"Migration {name} does not say whether it changes existing data.")
        elif declared:
            holds.append(f"Migration {name} changes existing data: {declared.strip().rstrip('.')}.")
    return holds


# --- Upgrading with the target's own CLI --------------------------------------

def _same_cli(checkout: Path) -> bool:
    """Is the CLI in `checkout` the code now running?"""
    def files(root: Path) -> dict:
        return {p.relative_to(root): p.read_bytes() for p in root.rglob("*.py")}
    try:
        return files(checkout / "cli" / "src" / "cli") == files(Path(__file__).parent)
    except OSError:
        return False


def hand_over(target_commit: str) -> None:
    """Continue this run as the target version's own CLI, from the staging
    checkout, when its code differs from the CLI running now.

    The installed CLI is replaced last, by the upgrade it performs, so it is
    always one version behind the server code it installs. A person who hits
    that can act on it; a timer would fail the same way every night. If the
    new CLI cannot be made to run, this one carries on, as it always did.
    Does not return when it hands over."""
    if _run is None or os.environ.get(HANDED_OVER_ENV):
        return
    ok, _ = _system._stage_checkout(target_commit)
    staging = _system.STAGING_DIR
    if not ok or _same_cli(staging):
        return
    exe = staging / "cli" / ".venv" / "bin" / "chaotic"
    try:
        _system.run_command(["just", "sync-cli"], cwd=staging, timeout=300, own_group=True)
        probe = _system.run_command([str(exe), "system", "upgrade", "--help"], timeout=60)
        if "--unattended" not in probe.stdout:
            raise OSError("it has no --unattended")
    except (subprocess.SubprocessError, OSError) as e:
        console.print(f"[yellow]Could not run the new version's CLI ({esc(type(e).__name__)}); "
                      "carrying on with the installed one.[/yellow]")
        return
    console.print("Continuing with the new version's own CLI.")
    sys.stdout.flush()
    sys.stderr.flush()
    # The new process takes the lock itself; a command that gets in between
    # makes it stop, having changed nothing.
    _system.release_upgrade_lock()
    try:
        os.execve(exe, [str(exe), "system", "upgrade", "--unattended", "--version", target_commit],
                  {**os.environ, HANDED_OVER_ENV: target_commit})
    except OSError:
        _system._refuse_if_upgrade_locked("upgrade")


# --- Running an upgrade unattended and saying how it went ---------------------

def runs_unattended(func):
    """`system upgrade`'s --unattended: run the command with no questions
    and record the outcome, however it ends."""
    @functools.wraps(func)
    def wrapper(unattended=False, **kwargs):
        global _run
        ops = kwargs["ops"] = server_ops.for_command()
        if not unattended:
            return func(**kwargs)
        refused = [flag for flag, name in (("--no-backup", "no_backup"), ("--fake-initial", "fake_initial"),
                                           ("--allow-downgrade", "allow_downgrade")) if kwargs[name]]
        if refused:
            raise click.UsageError(f"{refused[0]} cannot be combined with --unattended: it needs someone watching.")
        kwargs["yes"] = True
        kwargs["target_version"] = kwargs["target_version"] or f"origin/{DEFAULT_BRANCH}"
        run = _run = UnattendedRun()
        try:
            try:
                func(**kwargs)
                code = 0
            except SystemExit as e:
                code = e.code if isinstance(e.code, int) else int(e.code is not None)
            except (KeyboardInterrupt, click.Abort):
                code = 130
            except BaseException:
                _finish(ops, run, 1)
                raise
            raise SystemExit(_finish(ops, run, code))
        finally:
            _run = None
    return wrapper


def _finish(ops: ServerOps, run: UnattendedRun, code: int) -> int:
    """Write the outcome; the exit code systemd should see."""
    outcome, reason, failed = run.outcome, run.reason, run.failed
    if outcome is None and (code == 0 or run.phase == NEXT_APP):  # that one is in the notes
        outcome, reason = "upgraded", " ".join(run.notes) or None
    elif outcome == "nothing_new" and code != 0:
        reason = "The server is up to date, but the chaotic command on it could not be. The next run tries that again."
    elif outcome is None and run.phase == CLI:
        # The server is on the new version, checked; only the CLI is not.
        outcome = "upgraded"
        reason = " ".join([
            *run.notes, "The server was upgraded, but the chaotic command on it was not. The next run tries that again."])
    elif outcome is None:
        outcome = "failed"
        interrupted = code == 130
        reason = reason or f"It {'was interrupted' if interrupted else 'failed'} while {run.phase}."
        if run.down:
            reason += " Someone has to look at it."
        elif not run.stopped and run.intact:
            reason += " The server was not stopped." if run.answering else f" {_NOT_ANSWERING}"
        else:
            reason += f" {_state_after(ops, run)}"
        if run.short_of_disk:
            reason += " There may not have been enough free disk space."
        if run.blame and interrupted:
            failed = {}  # being told to stop is not the version's fault
        console.print(f"[red]{esc(reason)}[/red]")
    write_record(outcome, from_commit=run.from_commit, to_commit=run.to_commit, reason=reason, down=run.down, **failed)
    return code


def _state_after(ops: ServerOps, run: UnattendedRun) -> str:
    """What is running now that a stopped upgrade failed, checked rather
    than assumed."""
    if run.stayed_on and _answers_as(ops, run.stayed_on):
        run.down = False
        return f"The server is still running {run.stayed_on[:8]}, and answers. The next run tries again."
    short = (run.from_commit or "")[:8]
    back = _answers_as(ops, run.from_commit)
    # One that was dead before, and was put back whole, is as this run found
    # it: a newer version may still be the cure.
    run.down = not back and (run.answering or not run.intact)
    if back and run.intact:
        return f"The server is back on {short} with its data as it was before."
    if back:
        return (f"The server is running {short} again, but putting things back did not fully work. "
                "Someone has to look at the log on the server.")
    return "The server could not be confirmed to be running the old version. Someone has to look at it."


# --- The units ----------------------------------------------------------------

def _units_dir() -> Path:
    return _system.get_systemd_user_dir()


def _quoted(value: str) -> str:
    """One double-quoted word in a unit file."""
    return '"' + value.replace("\\", "\\\\").replace('"', '\\"').replace("%", "%%") + '"'


def _chaotic_command() -> str | None:
    """The `chaotic` the timer runs: the uv tool, which upgrades keep
    current, or else the one on PATH."""
    try:
        bin_dir = _system.run_command(["uv", "tool", "dir", "--bin"], timeout=30).stdout.strip()
    except (subprocess.SubprocessError, OSError):
        bin_dir = ""
    if bin_dir and (Path(bin_dir) / "chaotic").exists():
        return str(Path(bin_dir) / "chaotic")
    return shutil.which("chaotic")


def _tool_path() -> str:
    """PATH for the timer's run: where this shell finds the tools an upgrade
    calls (systemd's own PATH misses nvm's node, ~/.local/bin, ...)."""
    found = [shutil.which(tool) for tool in ("uv", "just", "git", "node", "npm", "flock")]
    home = Path.home()
    dirs = [str(Path(f).parent) for f in found if f]
    dirs += [f"{home}/.local/bin", f"{home}/.cargo/bin", "/usr/local/bin", "/usr/bin", "/bin"]
    return ":".join(dict.fromkeys(dirs))


def service_unit(settings: dict, command: str) -> str:
    """
    - KillMode=mixed, TimeoutStopSec: a stop signals the CLI alone, which
      stops its children and rolls back; it gets time to finish that. In a
      reboot systemd gives the user's whole session less (120s by default).
    - OOMScoreAdjust, OOMPolicy: on a small machine the build may run out
      of memory beside the running server. The build is then what dies, not
      the server, and it alone, not the upgrade that is running it.
    """
    environment = {"PATH": settings["path"], "GIT_TERMINAL_PROMPT": "0"}
    if settings.get("home"):
        environment["CHAOTIC_HOME"] = settings["home"]
    lines = "".join(f"Environment={_quoted(f'{name}={value}')}\n" for name, value in environment.items())
    start = " ".join(_quoted(word).replace("$", "$$") for word in (
        command, "system", "upgrade", "--unattended", "--version", f"origin/{settings['branch']}"))
    return f"""{_SETTINGS_PREFIX}{json.dumps(settings, sort_keys=True)}
# Written by `chaotic system auto-upgrade on`; `chaotic system auto-upgrade off` removes it.
[Unit]
Description=Chaotic unattended upgrade

[Service]
Type=oneshot
{lines}ExecStart={start}
KillMode=mixed
TimeoutStopSec=900
Nice=10
CPUWeight=20
OOMScoreAdjust=500
OOMPolicy=continue
"""


def timer_unit(settings: dict) -> str:
    """Persistent= stays off: turning this back on, or a boot, must not
    start an upgrade there and then."""
    clock, _, zone = settings["at"].partition(" ")
    return f"""# Written by `chaotic system auto-upgrade on`; `chaotic system auto-upgrade off` removes it.
[Unit]
Description=Chaotic unattended upgrade, once a day

[Timer]
OnCalendar=*-*-* {clock}:00{' ' + zone if zone else ''}
Persistent=false

[Install]
WantedBy=timers.target
"""


def installed_settings() -> dict | None:
    """What auto-upgrade was turned on with, or None when it is off."""
    if _system.get_os() != "linux" or not (_units_dir() / TIMER).exists():
        return None
    try:
        first = (_units_dir() / SERVICE).read_text().partition("\n")[0]
        settings = json.loads(first.removeprefix(_SETTINGS_PREFIX))
        if all(isinstance(settings[key], str) for key in ("branch", "at", "path")):
            return settings
    except (OSError, ValueError, KeyError, TypeError):
        pass
    return {"branch": "?", "at": "?", "path": ""}


def _write_units(settings: dict, command: str) -> bool:
    """Write both units; whether either changed."""
    changed = False
    for name, content in ((SERVICE, service_unit(settings, command)), (TIMER, timer_unit(settings))):
        path = _units_dir() / name
        if not path.exists() or path.read_text() != content:
            path.parent.mkdir(parents=True, exist_ok=True)
            _system._write_private_file(path, content)
            changed = True
    return changed


@contextlib.contextmanager
def _units_lock():
    """on, off and refresh_units() one at a time. Without it, a refresh
    could write back units that `off` had just removed."""
    import fcntl

    path = _system.GLOBAL_CONFIG_DIR / "auto-upgrade.lock"
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        yield


def _another_that_failed(before: dict, to_commit: str, failed: list[str]) -> dict:
    """What the record says of a version that `failed`, if this upgrade went
    back to finish one from before that (CHT-2722). Else the next night would
    try it again."""
    if before.get("failed_commit") == to_commit or before.get("failed_commit") not in failed:
        return {}
    return {key: before.get(key) for key in ("failed_commit", "failed_at", "failed_step")}


def server_upgraded(from_commit: str | None, to_commit: str, failed: list[str]) -> None:
    """The new version answers. Called by every upgrade, by hand too.
    `failed`: what the journal said had failed."""
    if _run is not None:
        _run.failed, _run.down = _another_that_failed(_run.failed_earlier, to_commit, failed), False
        if not _run.answering:
            _run.notes.append("The server was not answering before, so it was started.")
        # What follows can take minutes: a kill then is not its fault.
        write_record("running", from_commit=_run.from_commit, to_commit=_run.to_commit, **_run.failed)
    elif read_record().get("outcome", "off") != "off":
        # What the last run said (held, failed) is no longer so.
        write_record("upgraded", from_commit=from_commit, to_commit=to_commit, reason="It was upgraded by hand.",
                     **_another_that_failed(read_record(), to_commit, failed))
    refresh_units()


def refresh_units() -> None:
    """After an upgrade: if auto-upgrade is on, bring its units to what this
    CLI writes, so a fix to them reaches a server nobody logs in to."""
    try:
        command = _chaotic_command() if installed_settings() else None
        if command is None:
            return
        with _units_lock():
            settings = installed_settings()
            if settings and settings["path"] and _write_units(settings, command):
                _system._daemon_reload()
    except Exception as e:  # noqa: BLE001 -- never fail a finished upgrade over this
        console.print(f"[yellow]Could not update the auto-upgrade units ({esc(type(e).__name__)}).[/yellow]")


# --- Commands -----------------------------------------------------------------

def _systemctl(*args: str) -> subprocess.CompletedProcess:
    return _system.run_command(["systemctl", "--user", *args], check=False)


def _next_run() -> str | None:
    result = _systemctl("show", TIMER, "-p", "NextElapseUSecRealtime", "--value")
    return result.stdout.strip() or None


_AT = re.compile(r"([01]?\d|2[0-3]):([0-5]\d)( UTC)?")


def _parse_at(ctx, param, value: str) -> str:
    match = _AT.fullmatch(value.strip().upper())
    if not match:
        raise click.BadParameter('give a time as HH:MM, in the server\'s own time zone, or "HH:MM UTC".')
    return f"{int(match[1]):02}:{match[2]}{match[3] or ''}"


@click.group("auto-upgrade")
def auto_upgrade():
    """Upgrade this server by itself once a day. Off unless you turn it on.

    It follows a branch, `deploy/live` by default, that is only moved to
    versions that passed every test. Each run is an ordinary `chaotic system
    upgrade`: it backs up first, and puts the old version and its data back
    if the new one does not work.

    It stops short, and leaves the server as it is, when the new version
    would delete or rewrite existing data. `status` says so, and gives the
    command that goes ahead.
    """


@auto_upgrade.command("on")
@click.option("--at", default=DEFAULT_AT, show_default=True, callback=_parse_at, metavar="TIME",
              help='When to run each day: HH:MM in the server\'s time zone, or "HH:MM UTC".')
@click.option("--branch", default=DEFAULT_BRANCH, show_default=True, help="The branch to follow.")
def auto_upgrade_on(at, branch):
    """Turn it on, or change its time or branch."""
    ops = server_ops.for_command()
    if _system.get_os() != "linux":
        console.print("[red]This needs systemd, so it only works on Linux.[/red]")
        console.print("Elsewhere, have your own scheduler run: chaotic system upgrade --unattended")
        raise SystemExit(1)
    if not ops.service.is_server_installed():
        console.print("[red]Chaotic server is not installed.[/red]")
        console.print("Run 'chaotic system install' first.")
        raise SystemExit(1)
    if not _system.validate_git_ref(branch):
        console.print(f"[red]Invalid branch: {esc(branch)}[/red]")
        raise SystemExit(1)
    if not fetch_branch(branch):
        console.print(f"[red]The server's repository has no branch {esc(branch)} (or could not be reached).[/red]")
        raise SystemExit(1)
    command = _chaotic_command()
    if command is None:
        console.print("[red]Could not find the installed `chaotic` command for the timer to run.[/red]")
        raise SystemExit(1)
    settings = {"at": at, "branch": branch, "path": _tool_path(), "home": os.environ.get("CHAOTIC_HOME") and str(_system.GLOBAL_CONFIG_DIR)}
    with _units_lock():
        was_on = installed_settings() is not None
        _write_units(settings, command)
        # restart, not start: a timer already running keeps its old time.
        started = [_systemctl("daemon-reload"), _systemctl("enable", TIMER), _systemctl("restart", TIMER)]
        failed = any(step.returncode for step in started)
        if failed:
            _remove_units()
    if failed:
        console.print("[red]systemd did not accept the timer:[/red]")
        console.print(esc("\n".join(step.stderr.strip() for step in started if step.returncode)))
        console.print("Auto-upgrade is off.")
        raise SystemExit(1)
    if not was_on:
        _set_outcome("waiting")
    console.print(f"[green]Auto-upgrade is on.[/green] It follows {esc(branch)}, once a day at {esc(at)}.")
    console.print(f"Next run: {esc(_next_run() or 'unknown')}")
    console.print("Turn it off with: chaotic system auto-upgrade off")
    user = os.environ.get("USER", "")
    _system.run_command(["loginctl", "enable-linger", user], check=False)
    linger = _system.run_command(["loginctl", "show-user", user, "-p", "Linger", "--value"], check=False)
    if linger.stdout.strip() != "yes":
        console.print("[yellow]Could not confirm that this user's services keep running after logout. If they do not, "
                      f"run: sudo loginctl enable-linger {esc(user)}[/yellow]")


def _set_outcome(outcome: str) -> None:
    """on and off: a new outcome, keeping what later runs need to know."""
    before = read_record()
    write_record(outcome, **{key: before.get(key) for key in ("failed_commit", "failed_at", "failed_step")},
                 down=before.get("down") or before.get("outcome") == "running")


def _remove_units() -> bool:
    """Whether the timer is gone. The enable link is removed by hand too,
    in case systemd could not be reached to do it."""
    _systemctl("disable", "--now", TIMER)
    for path in (_units_dir() / "timers.target.wants" / TIMER, _units_dir() / TIMER, _units_dir() / SERVICE):
        path.unlink(missing_ok=True)
    _systemctl("daemon-reload")
    return _systemctl("is-active", TIMER).stdout.strip() != "active"


@auto_upgrade.command("off")
def auto_upgrade_off():
    """Turn it off. An upgrade already running finishes."""
    if _system.get_os() != "linux" or not any((_units_dir() / unit).exists() for unit in (TIMER, SERVICE)):
        console.print("Auto-upgrade is already off.")
        return
    with _units_lock():
        running = _systemctl("is-active", SERVICE).stdout.strip() == "activating"
        removed = _remove_units()
    if not removed:
        console.print("[red]The timer is still running. Stop it with: "
                      f"systemctl --user stop {esc(TIMER)}[/red]")
        raise SystemExit(1)
    if not running:
        _set_outcome("off")
    console.print("[green]Auto-upgrade is off.[/green]")
    if running:
        console.print("An upgrade is running now, and will finish.")


_OUTCOMES = {
    "waiting": "it has not run yet",
    "running": "started, and has not reported back",
    "upgraded": "upgraded the server",
    "nothing_new": "there was nothing new",
    "held": "held back",
    "skipped": "skipped",
    "failed": "FAILED",
}


def last_run_text() -> str | None:
    """The record as one line, for `status` here and in `system status`."""
    record = read_record()
    if record.get("outcome", "off") == "off":
        return None
    text = f"{record.get('at')}: {_OUTCOMES.get(record.get('outcome'), record.get('outcome'))}"
    return f"{text}. {record['reason']}" if record.get("reason") else text


@auto_upgrade.command("status")
def auto_upgrade_status():
    """Say whether it is on, when it runs next and how the last run went."""
    settings = installed_settings()
    if settings is None:
        console.print("Auto-upgrade is off. Turn it on with: chaotic system auto-upgrade on")
    else:
        console.print("Auto-upgrade is on.")
        console.print(f"  Follows:  {esc(settings['branch'])}")
        console.print(f"  Runs at:  {esc(settings['at'])}")
        if _systemctl("is-active", TIMER).stdout.strip() == "active":
            console.print(f"  Next run: {esc(_next_run() or 'unknown')}")
        else:
            console.print("  Next run: [red]never: its timer is not running. Turn it on again.[/red]")
    last = last_run_text()
    if last:
        console.print(f"  Last run: {esc(last)}")
        console.print(f"  Full log: journalctl --user -u {esc(SERVICE)}")


# Last, so that whichever of the two modules is imported first, the other
# finds everything above (system.py imports this one at its top).
from . import system as _system  # noqa: E402
