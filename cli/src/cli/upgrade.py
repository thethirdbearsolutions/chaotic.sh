"""`chaotic system upgrade`: what it does once the command is understood.

run_upgrade takes the server from one version to another, or leaves it as
it was. Everything it touches comes in `ops` (server_ops.py). What survives
a kill is in upgrade_journal.py; what a night-time run adds is in
auto_upgrade.py.
"""
from __future__ import annotations

import contextlib
import functools
import signal
import time
from dataclasses import dataclass, field, replace
from pathlib import Path

import click
from rich.markup import escape

from . import auto_upgrade, disk_space, downgrade, server_settings, upgrade_journal
from .markup import LineConsole, esc
from .server_ops import ServerOps

console = LineConsole()


def _report_service_file_update(update: _system.ServiceFileUpdate) -> None:
    if update.status == "updated":
        console.print(f"Updated service file {esc(update.path)} (previous kept at {esc(update.backup)}):")
        for line in update.diff:
            console.print(f"  {line}", markup=False, highlight=False)
    elif update.status == "unchanged":
        console.print("  [dim]Service file is up to date.[/dim]")
    else:
        console.print(f"  [yellow]Service file not updated: {escape(update.reason)}.[/yellow]")
        console.print("  [dim]It is used as it is. Server settings such as OAUTH_ENABLED belong in "
                      "'chaotic system config set' (see 'chaotic system config list').[/dim]")
        if _system.get_os() == "linux":
            console.print("  [dim]Other settings of your own belong in a drop-in "
                          "(systemctl --user edit chaotic) so future upgrades can update the unit.[/dim]")


def _by_hand(commit: str | None, backup_path: Path, flag: str = "") -> str:
    """Every step of going back to `commit` and the database it had, in
    order. The dependencies before the start: the old code does not run on
    the new version's (CHT-2448). `commit` None: it is checked out already."""
    code = (f"'git reset --hard {commit}' in {_system.SERVER_DIR}, 'just sync' there, " if commit else "")
    return (f"'chaotic system stop', {code}'chaotic system backup --restore {_system._backup_stamp(backup_path)}{flag}', "
            "then 'chaotic system start'")


def _say_how_to_finish(ops: ServerOps, commit: str | None, backup_path: Path) -> None:
    """The database did not go back. Where it is, the one command that
    finishes the rollback, and the same by hand."""
    damage = _system._damage(backup_path) if backup_path.exists() else None
    if damage:
        # Trying again would only say so again.
        console.print(f"[red]The backup from before this upgrade, {esc(backup_path)}, is damaged ({esc(damage)}) and "
                      f"was not put back.[/red] The database as it is now was not touched: {esc(_system.DATABASE_PATH)}. "
                      "Keep both files.")
        older = [b for b in _system.list_backups() if b != backup_path and _system._backup_stamp(b) < _system._backup_stamp(backup_path)]
        if older:
            console.print("[bold]Next[/bold], to go back to the backup before that one, losing what was written "
                          f"since: {esc(_by_hand(commit, older[0]))}.")
        else:
            console.print("[bold]Next, run 'chaotic system status'[/bold]: it says whether the server works with the "
                          "database as it is. If not, there is no older backup, but the damaged one can be tried: "
                          f"{esc(_by_hand(commit, backup_path, ' --even-if-damaged'))}.")
        return
    console.print(f"Your data is safe: the database from before this upgrade is in {esc(backup_path)}.")
    entry = upgrade_journal.read()
    # Once the new version may have been used, the next run goes forward, to it.
    if entry is not None and not isinstance(upgrade_journal.way_back(ops, entry), str):
        console.print("[bold]Next, run 'chaotic system upgrade --yes'[/bold]: it finishes putting the old version back"
                      + (", unless the new one has been used by then." if commit else "."))
        console.print(f"[dim]Or by hand, losing what was written since the backup: {esc(_by_hand(commit, backup_path))}.[/dim]")
    else:
        console.print("[bold]Next[/bold], losing what was written since the backup: "
                      f"{esc(_by_hand(commit, backup_path))}.")


def _roll_back(
    ops: ServerOps, current_commit: str | None, backup_path: Path | None,
    port: int | None = None, host: str = "127.0.0.1", was_running: bool = True,
    service_update: _system.ServiceFileUpdate | None = None,
    cli: str = "unchanged",
    begun: list[str] | None = None,
) -> None:
    """Undo a failed upgrade: stop whatever is running, restore the previous
    checkout, the previous service file (if the upgrade rewrote it) and (if
    one was taken) the database backup, re-sync the venvs for the restored
    checkout (CHT-1694), restart.

    `cli` is how far the upgrade got with the CLI: "new" (reinstalled and
    verified: that CLI, the newer upgrade tool, stays), "partial" (the
    reinstall started and did not verify: the previous commit's CLI is
    reinstalled so none is left half-installed) or "unchanged" (never
    touched: left alone).

    If the previous commit cannot be checked out, the database is NOT
    restored either: the new code is what will run, and it needs the
    database it migrated.

    The database step is skipped, loudly, if something still holds the port
    after the service was told to stop: that is exactly the CHT-1363 case
    (a process the service unit does not own), and copying a backup over a
    file that process has open would lose the restore or corrupt the file.
    """
    auto_upgrade.rolled_back(False)  # until the end below: this may be interrupted
    if service_update is None or (service_update.status != "updated" and not service_update.socket_change):
        # Rewritten by the run that was killed, if this one finishes it.
        service_update = upgrade_journal.service_file_update(upgrade_journal.read()) or service_update
    before = upgrade_journal.read()
    upgrade_journal.phase(upgrade_journal.ROLLING_BACK)
    # A stop still in progress reads as "not active" and uvicorn closes its
    # listener on SIGTERM, so neither database_in_use() nor the port proves
    # the dying process has let go of the database. Restore only after a
    # stop that succeeded AND settled to a state with no process.
    stopped = ops.service.stop_service()
    state = ops.service.wait_for_service_settled()
    checked_out = False
    checkout_failed = False
    abandoned_commit = None
    if current_commit:
        try:
            abandoned_commit = ops.git.get_current_commit()
        except Exception:  # noqa: BLE001 -- only an optimisation of the re-sync
            abandoned_commit = None
        checked_out, err = ops.git.checkout_version(current_commit, force=True)
        checkout_failed = not checked_out
        if checkout_failed:
            _say_checkout_failed(current_commit, err)
    whole = _put_service_file_back(ops, service_update, checkout_failed)
    settled = stopped and state in _system._STOPPED_STATES
    restored = backup_path is None or _put_database_back(
        ops, backup_path, port, host, current_commit if checkout_failed else None, None if settled else state)
    if checked_out:
        whole = _resync_for_rollback(ops, current_commit, cli, abandoned_commit) and whole
    complete = checked_out and restored and whole
    if complete:
        upgrade_journal.phase(upgrade_journal.ROLLED_BACK)
    if not was_running:
        console.print(
            "[yellow]The server was not running before this upgrade; starting the previous "
            "version anyway so it is not left down.[/yellow]"
        )
    if begun is not None:
        begun.append(START)  # from here on it may be up, all back or not
    if not ops.service.start_service():
        console.print("[red]CRITICAL: Failed to restart server after rollback. Manual intervention required.[/red]")
    elif checked_out and not restored:
        console.print("[red]The previous version's code is back, but its database is not: see above.[/red]")
    elif checked_out and backup_path is None and _has_newer_changes(ops, current_commit):
        console.print("[red]The previous version's code is back, but the database still has the new version's changes, "
                      "and this upgrade took no backup. The previous version cannot start on it.[/red]")
        console.print("[bold]Next, run 'chaotic system upgrade --yes'[/bold]: it tries the new version again. Or put an "
                      "older backup back, if there is one: 'chaotic system backup --list'.")
    elif not checkout_failed:
        console.print("[yellow]Rolled back to previous version.[/yellow]")
    if backup_path is not None and restored:
        console.print("Your data is back as it was before the upgrade. There is nothing to restore.")
        console.print(f"  [dim]It came from the backup {esc(backup_path)}[/dim]")
    # Until the old version answers it is not over. But if all was put back
    # before and this start did not help either, its trouble is its own, and
    # a newer version may be the cure.
    auto_upgrade.rolled_back(complete)
    answering = _system._print_service_state(ops, port, host)
    # Nor can one be expected to answer that was stuck before (`earlier`).
    if complete and (answering or (before is not None and (
            before.phase == upgrade_journal.ROLLED_BACK or before.earlier))):
        upgrade_journal.end(undone=True)


def _has_newer_changes(ops: ServerOps, commit: str) -> bool:
    """Whether the database has migrations that `commit` does not."""
    applied, known = auto_upgrade._applied_migrations(), upgrade_journal.migrations_at(ops, commit)
    return bool(applied and known and applied - known)


def _put_service_file_back(ops: ServerOps, service_update: _system.ServiceFileUpdate | None, checkout_failed: bool) -> bool:
    """If the upgrade rewrote it. False if it could not be put back."""
    if service_update is not None and (service_update.status == "updated" or service_update.socket_change):
        if checkout_failed:
            # Like the database below: the new code is what will run, so
            # it keeps the unit the upgrade wrote for it.
            console.print(
                f"[red]NOT restoring the previous service file: the checkout is still on the new code. "
                f"It is at {esc(service_update.backup)}.[/red]"
            )
        elif ops.service.restore_service_file(service_update):
            console.print(f"Restored the previous service file from {esc(service_update.backup)}.")
        else:
            console.print(
                f"[red]Could not restore the previous service file; it is at {esc(service_update.backup)}.[/red]"
            )
            return False
    return True


def _put_database_back(ops: ServerOps, backup_path: Path, port: int | None, host: str,
                       not_checked_out: str | None, not_stopped: str | None) -> bool:
    """The backup, if that is safe: not under the new code (`not_checked_out`
    is the commit that could not be put back), nor while something may have
    the database open (`not_stopped` is the state the service is in). Says
    why not, and what to do then."""
    if not_checked_out is not None:
        console.print("[red]NOT restoring the database backup: the checkout is still on the new code, which "
                      "would refuse the old database.[/red]")
        _say_how_to_finish(ops, not_checked_out, backup_path)
        return False
    if ops.db.database_in_use(port, host):
        console.print(
            f"[red]NOT restoring the database backup: something is still running against it"
            f"{esc(f' (port {port} is in use)' if port is not None else '')}. Stop it first.[/red]"
        )
        _say_how_to_finish(ops, None, backup_path)
        return False
    if not_stopped is not None:
        console.print(
            f"[red]NOT restoring the database backup: the server did not stop cleanly "
            f"(service state '{esc(not_stopped)}'), so it may still have the database open. Stop it first.[/red]"
        )
        _say_how_to_finish(ops, None, backup_path)
        return False
    if not _keep_what_is_replaced(ops):
        _say_how_to_finish(ops, None, backup_path)
        return False
    try:
        restored = ops.db.restore_backup(backup_path, port=port, host=host)
    except Exception as e:  # noqa: BLE001 -- the old code must still be restarted
        console.print(f"[red]{escape(f'{type(e).__name__}: {e}')}[/red]")
        restored = False
    if not restored:
        console.print("[red]The database backup was not put back. If something still has the database "
                      "open, stop it first.[/red]")
        _say_how_to_finish(ops, None, backup_path)
    return restored


def _keep_what_is_replaced(ops: ServerOps) -> bool:
    """Before a rollback puts the backup back: if the new version may have
    taken requests, keep a copy of the database and name it. False if it
    could not be kept, which it says: then the backup must not go back (CHT-2369)."""
    entry = upgrade_journal.read()
    if not _system.DATABASE_PATH.exists() or (entry and not upgrade_journal.may_have_served(ops, entry.to_commit)):
        return True
    try:
        kept = ops.db.keep_database()
        # First its name, then the mark: with the server stopped it is now
        # decided, and a kill from here on is still followed by the restore,
        # unless a server gets in between.
        if kept is not None:  # else the file is empty
            console.print("[yellow]The new version may have been used for a moment. Its database is set aside in "
                          f"{esc(kept)}. You need it only if something written in that moment is missing"
                          f"{esc('; the previous version cannot start on it' if _system._too_new(kept) else '')}.[/yellow]")
        upgrade_journal.not_served_yet()
    except OSError as e:
        console.print(f"[red]NOT restoring the database backup: the database as it is now could not be kept "
                      f"({esc(e)}). Put that right first; if the disk is full, free some space.[/red]")
        return False
    return True


def _leave_new_version(ops: ServerOps, unfinished: "upgrade_journal.Unfinished", why: str, port: int | None, host: str) -> None:
    """Finishing a killed upgrade failed, and going back would lose data:
    start what is there and say what a person can do. The journal stays,
    so the next run tries again."""
    auto_upgrade.rolled_back(False)
    console.print(f"[red]The old version is not put back: {esc(why)}.[/red]")
    if unfinished.backup is not None and unfinished.backup.exists():
        console.print(
            "To go back all the same, losing what was written since: "
            f"{esc(_by_hand(unfinished.from_commit, unfinished.backup))}.")
    console.print("Once there is a newer version, 'chaotic system upgrade' moves on to it "
                  "(with --version origin/<branch> if this server follows a branch).")
    if not ops.service.start_service():
        console.print("[red]CRITICAL: Failed to start the server. Manual intervention required.[/red]")
    _system._print_service_state(ops, port, host)


_STOP_SIGNALS = tuple(s for s in (getattr(signal, "SIGHUP", None), signal.SIGTERM, signal.SIGINT) if s is not None)


@contextlib.contextmanager
def _signals_deferred():
    """Hold SIGHUP, SIGTERM and SIGINT back for a step that must not be cut
    in half; any that arrived are delivered when it ends (PR #674 review
    I4: an interrupt between a unit file's write and the return of what
    was written left the rollback unable to restore it). A platform or
    thread without pthread_sigmask runs the step unprotected."""
    try:
        previous = signal.pthread_sigmask(signal.SIG_BLOCK, _STOP_SIGNALS)
    except (AttributeError, ValueError, OSError):
        yield
        return
    try:
        yield
    finally:
        signal.pthread_sigmask(signal.SIG_SETMASK, previous)


@contextlib.contextmanager
def _hangups_ignored():
    """While rolling back, ignore SIGHUP and SIGTERM: the
    terminal is gone and sshd or logind follow a hang-up with SIGTERM,
    which would cut the rollback short between the checkout and the
    database restore (PR #674 review I1, I2). Ctrl-C still reaches it:
    an operator who presses it again means it.

    Ignored, not handled: the commands a rollback runs inherit that, and a
    closing terminal signals them too. So nothing says when the output has
    nowhere to go, and the streams find out for themselves, from here on."""
    _system._let_output_close()
    previous = {}
    for signum in _STOP_SIGNALS:
        if signum == signal.SIGINT:
            continue
        try:
            previous[signum] = signal.signal(signum, signal.SIG_IGN)
        except (ValueError, OSError):
            pass  # not the main thread
    try:
        yield
    finally:
        for signum, handler in previous.items():
            try:
                signal.signal(signum, handler)
            except (ValueError, OSError, TypeError):
                pass


# What an upgrade does to the server, in order. Up to JOURNAL nothing of the
# server's is changed. One that fails at CHECKOUT takes a shorter way back:
# whatever is added after it needs a step of its own.
STOP, BACKUP, JOURNAL = "stop", "backup", "journal"
UNDO, CHECKOUT, MIGRATE, SERVICE_FILE = "undo", "checkout", "migrate", "service file"
START, ANSWER = "start", "answer"


@dataclass
class _Window:
    """From the stop until the new version has answered: which steps have
    begun, what they left to go back to, and the one way back (CHT-1390).

    A step is written down before it runs, so one that fails or is
    interrupted halfway is undone too."""
    ops: ServerOps
    port: int | None
    host: str
    was_running: bool
    commit: str | None  # to go back to
    backup: Path | None = None  # to put back, once the database was touched
    begun: list[str] = field(default_factory=list)
    # Finishing an upgrade that was killed: any of its steps may have run.
    finishing: bool = False
    stay: tuple | None = None  # why it must not go back, if so: see _leave_new_version
    # The commit it is finishing, if that was answering when this run came:
    # then a failure before its start is no reason to leave it (CHT-2733).
    worked: str | None = None
    restarting: bool = False  # that one
    fits_both: bool = False  # finishing: the database is as the old version needs it
    service_update: _system.ServiceFileUpdate | None = None
    progress: dict = field(default_factory=dict)  # see run_migrations
    going_back: bool = False

    def begin(self, step: str) -> None:
        self.begun.append(step)

    @property
    def changed(self) -> bool:
        return any(step not in (STOP, BACKUP, JOURNAL) for step in self.begun)

    @property
    def restore(self) -> Path | None:
        """The backup, if the database may no longer be as it was."""
        touched = UNDO in self.begun or MIGRATE in self.begun or (self.finishing and self.changed)
        if self.fits_both and UNDO not in self.begun and not self.progress.get("migrate_started"):
            touched = False
        return self.backup if touched and not self.stay else None

    def unwind(self) -> None:
        """Leave the server as the upgrade found it, whichever step failed.

        Not the steps in reverse: what runs is stopped, then the code goes
        back, and only if that worked the service file and the database,
        which the new code needs as they are; then the dependencies and the
        start (_roll_back)."""
        if self.finishing:
            with _hangups_ignored():
                upgrade_journal.finish_failed()
        if not self.changed:
            self._start_if_it_was_running()
            return
        self.going_back = True
        if self.stay:
            with _hangups_ignored():
                _leave_new_version(self.ops, *self.stay, self.port, self.host)
            return
        # SIGTERM (a reboot) and SIGHUP wait for it: cut short, it leaves
        # the server down, or old code on a migrated database (CHT-1461).
        with _hangups_ignored():
            if self.worked and START not in self.begun and self._start_what_worked():
                self.going_back = False
                return
            if self.begun[-1] == CHECKOUT and UNDO not in self.begun and not self.finishing:
                self._undo_checkout()
            else:
                console.print("Rolling back...")
                _roll_back(self.ops, self.commit, self.restore, port=self.port, host=self.host,
                           was_running=self.was_running, service_update=self.service_update,
                           cli=_cli_state(self.progress), begun=self.begun)
        self.going_back = False  # finished: no later "rollback interrupted" (review M3)

    def _start_what_worked(self) -> bool:
        """It may not start now: the step that failed can have left it
        halfway. Then the old version goes back as ever."""
        console.print("The new version was answering before this, so it is started again, not taken away.")
        self.restarting = True
        if self.ops.service.start_service() and auto_upgrade._answers_as(self.ops, self.worked):
            console.print("Server is RUNNING and answering /health. The next 'chaotic system upgrade' moves on to a "
                          "newer version if there is one, or tries again to finish this.")
            if self.commit:
                back = _system.upgrade_direction(self.ops, self.worked, self.commit) != "forward"
                console.print("To go to the version before it instead: "
                              f"chaotic system upgrade --version {esc(self.commit)}{' --allow-downgrade' if back else ''}")
            return True
        self.restarting = False
        console.print("[yellow]It does not answer now.[/yellow]")
        return False

    def _undo_checkout(self) -> None:
        """Nothing but the code changed, and nothing ran on it."""
        back = False
        if self.commit:
            console.print("Rolling back...")
            back, err = self.ops.git.checkout_version(self.commit, force=True)
            if back:
                upgrade_journal.end(undone=True)
            else:
                _say_checkout_failed(self.commit, err)
                console.print("[bold]Next, run 'chaotic system upgrade --yes'[/bold]: it finishes this.")
            auto_upgrade.rolled_back(back)
        self.was_running |= not back  # not as it was found: better up than down
        self._start_if_it_was_running()

    def _start_if_it_was_running(self) -> None:
        if self.was_running and not self.ops.service.start_service():
            console.print("[red]CRITICAL: Failed to restart the server. Manual intervention required.[/red]")
        _system._print_service_state(self.ops, self.port, self.host)


def _say_checkout_failed(commit: str, err: str | None) -> None:
    console.print(
        f"[red]Could not check out the previous commit {esc(commit[:7])}"
        f"{f': {escape(err)}' if err else ''}. The server checkout is still on the new code.[/red]"
    )


def _on_window_interrupt(window: _Window) -> None:
    """Ctrl-C, a hang-up or SIGTERM between the upgrade's stop and the new
    version answering (CHT-2054, CHT-2055). Never leaves the server down behind deploy.hold:

    - it goes back like any failure (_Window.unwind);
    - unless it was going back already, or another interrupt arrives while
      this one is handled (sshd sends SIGHUP, then SIGTERM): no second
      rollback. The server is started on whatever is checked out, and the
      gate is opened in any case, so a request is never held forever;
    - or the new version is up and --no-backup left nothing to go back to:
      the old code would refuse the migrated database.
    """
    ops = window.ops
    if ANSWER in window.begun and not window.going_back and window.backup is None and window.progress.get("migrate_started"):
        console.print("\n[yellow]Interrupted. The new version was started but not checked, and there is no "
                      "backup to go back to, so it is left running. Check 'chaotic system status'.[/yellow]")
        return
    with _hangups_ignored():
        try:
            console.print("\n[yellow]Interrupted (Ctrl-C, the terminal closed, or the process was told to stop).[/yellow]")
            upgrade_journal.not_its_fault()
            if window.going_back:
                if not window.restarting:
                    console.print("[red]The rollback was interrupted.[/red]")
                _start_after_interrupted_rollback(window)
                return
            if not window.changed:
                console.print("Nothing was changed.")
            window.unwind()
        except KeyboardInterrupt:
            console.print("\n[red]Interrupted again.[/red]")
            _start_after_interrupted_rollback(window)
        finally:
            # A start above already opened the gate. Behind chaotic.socket
            # an open gate lets the next request start the server even if
            # every start here was cut short. Only a gate this upgrade
            # holds is released: in classic-unit mode there is none to
            # open, and releasing would create one (review M2).
            if ops.service.deploy_gate_held():
                ops.service.release_deploy_gate()


def _start_after_interrupted_rollback(window: _Window) -> None:
    """Start the server on whatever is checked out, once, and say what
    state it is in; a further interrupt is swallowed (CHT-2054)."""
    entry = upgrade_journal.read()
    if window.restarting:
        console.print("Nothing was put back. Starting the version that was answering before.")
    elif entry and entry.phase == upgrade_journal.ROLLED_BACK:
        if window.backup is None and window.progress.get("migrate_started"):
            console.print("[red]The old code was back already, but the database was changed for the new version and "
                          "there is no backup from before. Starting the server.[/red]")
        else:
            console.print("The old version and its data were back already. Starting the server.")
    else:
        console.print("[red]Starting the server on whatever is checked out; check it with "
                      "'chaotic system status' and 'chaotic system logs'.[/red]")
    if window.restore is not None and not window.restarting and not (entry and entry.phase == upgrade_journal.ROLLED_BACK):
        # The rollback may have stopped before the restore (review I3).
        console.print("[red]The database may not have been put back.[/red]")
        _say_how_to_finish(window.ops, window.commit, window.restore)
    try:
        if not window.ops.service.start_service():
            console.print("[red]CRITICAL: Failed to start the server. Manual intervention required.[/red]")
        _system._print_service_state(window.ops, window.port, window.host)
    except KeyboardInterrupt:
        console.print("[red]The start was interrupted too. Run 'chaotic system start'.[/red]")


def _resync_for_rollback(ops: ServerOps, previous_commit: str, cli: str, abandoned_commit: str | None) -> bool:
    """The upgrade synced the server's venv for the commit being abandoned;
    put it back for the previous one before it is restarted (CHT-1694),
    and say which CLI is installed afterwards. The CLI the upgrade
    installed stays when its reinstall was verified: it is the upgrade
    tool, and rolling it back would hand the operator's retry an older
    `system upgrade`. Only a reinstall that started and did not verify is
    replaced by the previous commit's CLI, so none is left half-installed;
    a CLI the upgrade never touched is left alone.

    A failure here, a Ctrl-C included, is reported and the restart still
    happens: the server back on the old code is worth more than a clean
    environment, and a rollback must never start another rollback.
    Returns whether it worked."""
    reinstall = cli == "partial"
    what = "dependencies and the CLI" if reinstall else "dependencies"
    console.print(f"Re-syncing {esc(what)} for the previous version...")
    try:
        ok, message = ops.release.resync_checkout(reinstall=reinstall, abandoned_commit=abandoned_commit)
    except KeyboardInterrupt:
        ok, message = False, "Interrupted (Ctrl-C)."
    except Exception as e:  # noqa: BLE001 -- the old code must still be restarted
        ok, message = False, f"{type(e).__name__}: {e}"
    if ok:
        console.print(f"  [dim]{escape(message)}[/dim]")
    else:
        console.print(f"[red]{escape(message)}[/red]")
        console.print(
            f"[red]The re-sync for the previous version did not complete, so its virtualenv"
            f"{esc(' and the installed CLI' if reinstall else '')} may not match the code. "
            "Starting it anyway.[/red]"
        )
        reinstall_hint = f" and 'uv tool install --force --reinstall {_system.PROJECT_DIR / 'cli'}'" if reinstall else ""
        console.print(
            f"Once the cause is fixed, run 'just sync-backend' in {esc(_system.PROJECT_DIR)}{esc(reinstall_hint)}, "
            "then 'chaotic system stop' and 'chaotic system start'."
        )
    if cli == "new":
        console.print(
            "CLI: keeping the version this upgrade installed and verified (the newer upgrade tool). "
            "It is newer than the server now running: re-run the upgrade rather than "
            "'chaotic system reconfigure'."
        )
    elif not reinstall:
        console.print("CLI: unchanged (the upgrade never reinstalled it).")
    elif ok:
        console.print(f"CLI: reinstalled from the previous version ({esc(previous_commit[:7])}) and verified.")
    else:
        console.print("[red]CLI: may be half-installed; reinstall it with the command above.[/red]")
    return ok


def _finish_rollback(ops: ServerOps, unfinished: "upgrade_journal.Unfinished", yes: bool) -> None:
    """Go back to the version before a killed upgrade (CHT-2369), and exit.
    Returns only if that would lose data: the upgrade is then finished."""
    if isinstance(upgrade_journal.way_back(ops, unfinished), str):
        return  # asked again once the server is stopped, below
    old = ops.git.describe_commit(unfinished.from_commit)
    if unfinished.phase in (upgrade_journal.ROLLING_BACK, upgrade_journal.ROLLED_BACK):
        console.print(f"[yellow]An earlier upgrade failed, and putting {esc(old)} back was cut short.[/yellow]")
    else:
        console.print(f"[yellow]An earlier upgrade to {esc(ops.git.describe_commit(unfinished.to_commit))} stopped without a "
                      f"word, and that version does not answer. Putting {esc(old)} back.[/yellow]")
    disk_space.warn_before_going_back(ops)
    if not yes:
        try:
            confirmed = _system._confirm_action(f"\nFinish going back to {old}?")
        except click.Abort:
            console.print("\n[yellow]No answer. Nothing was changed. Pass --yes to run without a prompt.[/yellow]")
            raise SystemExit(1)
        if not confirmed:
            console.print("[yellow]Cancelled. Nothing was changed.[/yellow]")
            raise SystemExit(0)
    server_info = ops.service.load_server_json()
    port, host = server_info.get("port", _system.DEFAULT_PORT), server_info.get("host", "127.0.0.1")
    auto_upgrade.phase("putting the old version back", from_commit=unfinished.from_commit,
                       to_commit=unfinished.to_commit, stopped=True, changed=True)
    if ops.service.socket_mode_installed() and not ops.service.hold_deploy_gate():
        console.print(f"[red]Another upgrade holds {esc(_system.DEPLOY_GATE)}; wait for it to finish.[/red]")
        raise SystemExit(1)
    window = _Window(ops, port, host, False, unfinished.from_commit, finishing=True, begun=[STOP])
    try:
        with _hangups_ignored():
            # It may have been used up to here, the wait at the prompt included.
            window.was_running = ops.service.is_service_running()
            console.print("Stopping the server...")
            stopped = ops.service.stop_service(keep_socket=ops.service.socket_mode_installed())
            if not (stopped and ops.service.deploy_gate_held()):
                ops.service.wait_for_service_settled()
            # Else a request has it starting again already, but it stays at
            # the gate held here: waiting for that would be waiting for
            # ourselves, until the time is up (CHT-2450).
            way_back = upgrade_journal.way_back(ops, unfinished)
            if isinstance(way_back, str):
                # As it was found: what follows may still end without a change.
                window.stay = (unfinished, way_back)
                if window.was_running:
                    ops.service.start_service()
                elif ops.service.deploy_gate_held():
                    ops.service.release_deploy_gate()
                return
            window.was_running = True  # what was killed left it down: start it in any case
            window.commit, window.backup = way_back.commit, way_back.restore
            window.begin(MIGRATE)  # as far as it can have got
            window.unwind()
    except KeyboardInterrupt:
        with _hangups_ignored():
            console.print("\n[yellow]Interrupted.[/yellow]")
            entry = upgrade_journal.read()
            if window.stay or START in window.begun or entry is None or entry.phase == upgrade_journal.ROLLED_BACK:
                _start_after_interrupted_rollback(window)
                raise SystemExit(130)
            # Not started, and the gate stays shut: a new version that gets
            # as far as taking requests is one the backup may not replace
            # any more (upgrade_journal.way_back).
            still = "may still be running" if ops.service.is_service_running() else "is stopped"
            console.print(f"[red]Going back is not finished, and the server {esc(still)}.[/red]\n"
                          "[bold]Next, run 'chaotic system upgrade --yes'[/bold]: it finishes this. Do not start the server "
                          "before that: once the new version has run, the old one may not be able to come back.")
            raise _StaysStopped(130)
    if upgrade_journal.read() is None:
        console.print("The earlier upgrade is undone. To try the new version again, run 'chaotic system upgrade'.")
    raise SystemExit(1)


def _refuse_if_disk_is_short(ops: ServerOps, target_commit: str, **how) -> None:
    if not disk_space.enough(ops, target_commit, **how):
        auto_upgrade.not_enough_space()  # ends it here, if nobody is watching
        console.print("Nothing was changed and the server was not stopped.")
        raise SystemExit(1)


def _is_down(ops: ServerOps) -> bool:
    """The server does not answer, and nobody stopped it."""
    return not auto_upgrade._stopped_by_hand(ops, died=False) and not upgrade_journal._is_up(ops)


def _cli_state(progress: dict) -> str:
    """How far run_migrations got with the CLI, for _roll_back's `cli`."""
    if progress.get("cli_installed"):
        return "new"
    return "partial" if progress.get("cli_reinstall_started") else "unchanged"


class _StaysStopped(SystemExit):
    """An exit that leaves the deploy gate shut: see _finish_rollback."""


def _opens_gate_on_handled_exit(func):
    """An upgrade that ends on its own terms (a cancel, a refused backup, a
    rollback) has put the server back as it found it, so it must not leave
    the deploy gate's hold file closing the server to the next request
    (PR #510 re-review). Paths that start the server open it already; this
    covers the ones that exit with the server left as it was. A crash
    mid-window is not a handled exit and keeps the hold; Ctrl-C, a hang-up
    or SIGTERM there is, since the upgrade restarts or rolls back first
    (CHT-2054). Only an interrupted repair keeps it shut."""
    @functools.wraps(func)
    def wrapper(ops, *args, **kwargs):
        try:
            return func(ops, *args, **kwargs)
        except SystemExit as e:
            if ops.service.deploy_gate_held() and not isinstance(e, _StaysStopped):
                ops.service.release_deploy_gate()
            raise
    return wrapper


@_opens_gate_on_handled_exit
def run_upgrade(ops: ServerOps, target_version: str | None, no_backup: bool, yes: bool, fake_initial: bool,
                allow_downgrade: bool) -> None:
    """`system upgrade`, with what it works on handed to it. system_upgrade
    says what it does; exits non-zero when it did not."""
    if not ops.service.is_server_installed():
        console.print("[red]Chaotic server is not installed.[/red]")
        console.print("Run 'chaotic system install' first.")
        raise SystemExit(1)

    # Validate version if provided (security)
    if target_version and not _system.validate_git_ref(target_version):
        console.print(f"[red]Invalid version: {esc(target_version)}[/red]")
        console.print("Version must be a valid git tag or branch name.")
        raise SystemExit(1)

    # CHT-1977: one upgrade at a time, from here to the end: the fetch, the
    # staging checkout, the stop, the backup, the checkout and the migrate
    # all act on state a second run would share. After the argument check
    # (a bad --version is reported as such), before anything reads state.
    _system._refuse_if_upgrade_locked("upgrade")

    if fake_initial:
        blocker = ops.db.fake_initial_blocker(_system.DATABASE_PATH)
        if blocker:
            console.print(f"[red]{escape(blocker)}[/red]")
            raise SystemExit(1)

    # Get current version
    current_version = ops.git.get_current_version()
    current_commit = ops.git.get_current_commit()
    auto_upgrade.phase("checking the server", from_commit=current_commit)
    unfinished = upgrade_journal.find(ops, current_commit)
    auto_upgrade.check_server(ops, current_commit, unfinished=unfinished is not None)
    upgrade_journal.remove_stale_git_locks(killed=unfinished is not None)
    upgrade_journal.mend_index(ops)
    superseded, stuck = None, False
    if unfinished is not None:
        if upgrade_journal.should_undo(ops, unfinished):
            _finish_rollback(ops, unfinished, yes)
        if upgrade_journal.is_stuck(ops, unfinished, current_commit) and auto_upgrade.started_after_all(ops, current_commit):
            unfinished = upgrade_journal.find(ops, current_commit)  # it was only down
    if unfinished is not None:
        works = upgrade_journal.works(ops, unfinished)
        if works:
            auto_upgrade.it_answers()
        stuck = upgrade_journal.is_stuck(ops, unfinished, current_commit)
        # Finishing it failed the last time (CHT-2733). By hand, --version is
        # then heeded. Else only an upgrade, not a downgrade, is left. One that
        # does not answer is tried twice: that may be all it takes.
        chosen = target_version is not None and not auto_upgrade.unattended()
        decided = auto_upgrade.handed_over_to() not in (None, unfinished.to_commit)  # by the installed command
        times = unfinished.finish_failed
        leave = (times or decided) and current_commit == unfinished.to_commit and (chosen or (
            (works or decided or times > 1)
            and _system.upgrade_direction(ops, unfinished.from_commit, unfinished.to_commit) == "forward"))
        if stuck or leave:
            newer = None
            if auto_upgrade.fetch(ops, target_version):
                newer = ops.git.resolve_commit(target_version or ops.git.get_latest_version() or "origin/main")
            wanted = ("forward", "backward", "diverged") if chosen and allow_downgrade else ("forward",)
            if (newer and _system.upgrade_direction(ops, current_commit, newer) in wanted
                    and not (auto_upgrade.unattended() and newer in unfinished.failed)):
                console.print(f"[yellow]An earlier upgrade to {esc(ops.git.describe_commit(unfinished.to_commit))} was cut "
                              f"short, and {'that version does not work' if stuck else 'could not be finished'}. "
                              f"{'Moving on to a newer one' if wanted == ('forward',) else f'Going to {esc(target_version)} instead'}.[/yellow]")
                if not chosen:  # if this comes to nothing
                    upgrade_journal.its_turn_next()
                    unfinished = replace(unfinished, finish_failed=0)
                superseded, unfinished = unfinished, None
            elif stuck:
                auto_upgrade.nothing_newer()
    if unfinished is not None:
        console.print(f"[yellow]An earlier upgrade to {esc(ops.git.describe_commit(unfinished.to_commit))} was cut short. "
                      "Finishing it.[/yellow]")
        if target_version is not None and ops.git.resolve_commit(target_version) != unfinished.to_commit:
            console.print(f"Run this again afterwards to move on to {esc(target_version)}.")
        target_version = unfinished.to_commit
    auto_upgrade.phase("fetching the new version")
    console.print(f"Current version: {esc(current_version or 'unknown')}")

    # Fetch updates. Not to finish an upgrade: that had its version already.
    if unfinished is None:
        console.print("Fetching updates...")
        if not auto_upgrade.fetch(ops, target_version):
            console.print("[red]Failed to fetch updates.[/red]")
            raise SystemExit(1)

    # Determine target version
    target_was_default = target_version is None
    if target_version is None:
        target_version = ops.git.get_latest_version()
        if target_version is None:
            # Fall back to origin/main if no tags
            target_version = "origin/main"

    console.print(f"Target version:  {esc(target_version)}")

    target_commit = ops.git.resolve_commit(target_version)
    if target_commit is None:
        console.print(f"[red]Unknown version: {esc(target_version)}[/red] (not a tag, branch, or commit in the server checkout)")
        raise SystemExit(1)

    # An upgrade must never move the server backwards by accident (CHT-1357):
    # the default target is the newest tag, and tags can lag origin/main --
    # production once sat 13 days AHEAD of the newest tag, so a bare
    # `system upgrade` would have checked out older code, shown an empty
    # changelog, passed its health check and reported success.
    # Finishing one goes on from wherever it got to.
    direction = "finish" if unfinished else _system.upgrade_direction(ops, current_commit, target_commit)
    auto_upgrade.phase("checking the new version", to_commit=target_commit)
    auto_upgrade.check_direction(direction)
    if direction in ("backward", "diverged"):
        current_desc = ops.git.describe_commit(current_commit)
        target_desc = ops.git.describe_commit(target_commit)
        if direction == "backward":
            console.print(
                f"\n[red]Target {esc(target_desc)} is OLDER than the deployed commit {esc(current_desc)}:[/red] "
                "it is an ancestor of what is running, so this would be a downgrade, not an upgrade."
            )
            ops.git.print_commit_list(f"{target_commit}..{current_commit}", "Commits that would be REMOVED")
        else:
            console.print(
                f"\n[red]Target {esc(target_desc)} does not descend from the deployed commit {esc(current_desc)}:[/red] "
                "the histories have diverged, so this is not an upgrade."
            )
        if not allow_downgrade:
            if target_was_default:
                console.print(
                    "The newest tag is behind what is deployed. To deploy main instead: "
                    "chaotic system upgrade --version origin/main"
                )
            console.print("To roll back deliberately: chaotic system upgrade --version <ref> --allow-downgrade")
            raise SystemExit(1)
        console.print("[yellow]Proceeding anyway because --allow-downgrade was given.[/yellow]\n")
    elif direction == "forward":
        ops.git.print_commit_list(f"{current_commit}..{target_commit}", "Changelog")
    elif direction == "unknown":
        console.print(
            "[yellow]Could not determine where the deployed checkout sits relative to the target "
            "(no current commit, or git could not answer), so the downgrade check is skipped.[/yellow]"
        )

    # Check if already on target (commit identity, not version-string
    # equality: `describe --tags --always` output and a tag name only agree
    # when HEAD sits exactly on the tag).
    already_current = direction == "same" or (direction == "unknown" and current_version == target_version)
    missing = None
    if already_current and not fake_initial and not auto_upgrade.unattended():
        # The commit alone does not say the server got there (CHT-2369).
        missing = upgrade_journal.whats_missing(ops, current_commit)
        if missing:
            console.print(f"[yellow]The latest version is checked out, but {esc(missing)}. "
                          "Finishing the upgrade.[/yellow]")
    if already_current and not fake_initial and not missing:
        auto_upgrade.nothing_new()
        # The CLI is reinstalled after the server is up (CHT-2000), so an
        # upgrade can finish the server and fail the CLI. Its retry lands
        # here and must finish the CLI, not report success (PR #520 review).
        if ops.release.installed_cli_is_stale():
            console.print("\nThe server is on the latest version, but the installed CLI is not. Reinstalling it...")
            progress: dict = {}
            ok, message, interrupted = ops.release.reinstall_cli_after_upgrade(progress)
            if not ok:
                console.print(f"[red]{escape(message)}[/red]")
                _system._print_cli_not_updated(progress)
                raise SystemExit(130 if interrupted else 1)
            console.print(f"  [dim]{escape(message)}[/dim]")
            ops.release.print_closing_path_cli_warning(progress)
            if interrupted:  # after it verified: as on the main path
                console.print("\n[green]Already on the latest version.[/green]")
                raise SystemExit(130)
        # The CLI that did the upgrade may have been too old to build it, or
        # the build failed (CHT-2559). Not again every night.
        interrupted = _system._put_next_app_in_place(
            ops.release.refresh_next_app, build=not auto_upgrade.unattended(), commit=current_commit)
        console.print("\n[green]Already on the latest version.[/green]")
        raise SystemExit(130 if interrupted else 0)

    if unfinished is None:  # else it passed when it began
        auto_upgrade.check_holds(ops, target_commit)
    builds = not already_current and unfinished is None
    # Asked once: one that crashes over and over may answer the next time.
    down = functools.cache(lambda: bool(unfinished or stuck or missing) or _is_down(ops))
    room = dict(no_backup=no_backup, go_on=down)
    if auto_upgrade.unattended():  # the hand-over builds the new CLI
        _refuse_if_disk_is_short(ops, target_commit, build=builds, **room)
    auto_upgrade.phase("preparing the new version")
    auto_upgrade.hand_over(target_commit)

    gated = ops.service.socket_mode_installed()
    if gated and not ops.git.justfile_serves_socket(target_commit):
        # The target's serve-prod would bind the port chaotic.socket holds
        # and crash-loop (PR #510 review): not something to find out with
        # the server down.
        console.print(
            f"[red]{esc(ops.git.describe_commit(target_commit))} predates socket activation (CHT-1970), "
            "and this server runs behind chaotic.socket.[/red]"
        )
        console.print(
            "Nothing was changed. To go back that far, first return to the classic unit: "
            f"'chaotic system stop', delete {esc(_system.get_socket_file_path())}, then 'chaotic system reconfigure'."
        )
        raise SystemExit(1)

    # CHT-2421: an older version refuses a database with migrations it does
    # not have, so they are undone first. Said, or refused, up front.
    undoing = None
    if direction in ("backward", "diverged", "unknown") or (unfinished is not None and current_commit != target_commit):
        undoing = downgrade.plan(ops, target_commit)
        if unfinished is not None and isinstance(undoing, str):
            undoing = None  # finishing goes on regardless: it knows how to go back
    if isinstance(undoing, str):
        console.print(f"[red]This database has changes that {esc(ops.git.describe_commit(target_commit))} does not know, "
                      f"and would refuse to start on: {esc(undoing)}.[/red]")
        console.print("Nothing was changed. The way back is a backup from before those changes: "
                      "see 'Going back' in docs/self-upgrade.md.")
        raise SystemExit(1)
    if undoing and ((direction == "unknown" and not allow_downgrade) or current_commit is None):
        # CHT-1357: never a downgrade nobody asked for; nor one that could
        # not be put back, for want of the commit to put back.
        console.print("[red]This would undo database changes, and git could not say "
                      + ("which version is running" if current_commit is None else "whether the target is older")
                      + ".[/red]")
        console.print("Nothing was changed."
                      + ("" if current_commit is None else " If you mean to go back, add --allow-downgrade."))
        raise SystemExit(1)
    if undoing and no_backup:
        console.print("[red]Going back undoes database changes, so it needs a backup: leave out --no-backup.[/red]")
        console.print("Nothing was changed.")
        raise SystemExit(1)
    if undoing:
        console.print(f"Going back undoes {esc(len(undoing.undo))} database change(s). Work done since is kept, except "
                      "what only the newer version can store. A full backup is taken first.")

    if not auto_upgrade.unattended():
        _refuse_if_disk_is_short(ops, target_commit, build=builds, **room)

    # CHT-2025: every question is asked before anything is stopped or
    # gated. Asked after the stop, an unanswered prompt (no tty over ssh:
    # click reads EOF and raises Abort, which is not a handled exit) left
    # the server down behind deploy.hold. An abort or a "no" here leaves
    # the server exactly as it was.
    if not yes:
        if unfinished or missing:
            action = f"Finish the upgrade to {ops.git.describe_commit(target_commit)}?"
        elif already_current:
            action = "Run migrations with --fake-initial?"
        else:
            action = f"Upgrade from {current_version} to {target_version}?"
        try:
            confirmed = _system._confirm_action(f"\n{action}")
        except click.Abort:
            console.print("\n[yellow]No answer. Nothing was changed and the server was not stopped. "
                          "Pass --yes to run without a prompt.[/yellow]")
            raise SystemExit(1)
        if not confirmed:
            console.print("[yellow]Cancelled. Nothing was changed and the server was not stopped.[/yellow]")
            raise SystemExit(0)

    # CHT-1969: the slow work (dependency sync, npm ci, the bundle build)
    # runs in a staging checkout while the old server is still serving.
    # Nothing here touches the server checkout or the database, so a
    # failure stops the upgrade with the server never having gone down.
    prepared = None
    if builds:
        console.print("Preparing the new version while the server keeps running...")
        prep_started = time.monotonic()
        try:
            prepared = ops.release.prepare_release(target_commit)
        except KeyboardInterrupt:
            console.print("[yellow]Interrupted. Nothing was changed and the server was not stopped.[/yellow]")
            raise SystemExit(130)
        if not prepared.ok:
            console.print(f"[red]{escape(prepared.message)}[/red]")
            console.print("Nothing was changed and the server was not stopped.")
            raise SystemExit(1)
        console.print(f"  [dim]{escape(prepared.message)} ({time.monotonic() - prep_started:.1f}s)[/dim]")
        if prepared.staged:
            console.print(f"  [dim]frontend: {escape(prepared.frontend_message)}[/dim]")
            if prepared.next_message:
                console.print(f"  [dim]new web app (/next): {escape(prepared.next_message)}[/dim]")
        # Again, now that the build has taken its share.
        _refuse_if_disk_is_short(ops, target_commit, build=False, built=True, **room)

    # Stop server FIRST (before backup to ensure consistent db state).
    # Stop anything that is not settled-stopped (CHT-1474): a crash-looping
    # unit sits in "activating" (auto-restart) and is not "running", but
    # systemd keeps relaunching it through the backup, checkout and migrate.
    state = ops.service.service_state()
    was_running = ops.service.is_service_running()
    must_stop = was_running or state not in _system._STOPPED_STATES
    server_info = ops.service.load_server_json()
    port = server_info.get("port", _system.DEFAULT_PORT)
    host = server_info.get("host", "127.0.0.1")
    # CHT-1364: what MCP toolset the running server serves, so the success
    # message can say definitively whether MCP clients must reconnect.
    version_before = ops.probe.get_remote_version(port, host=host) if was_running else None
    version_after = None
    # CHT-1970: behind chaotic.socket the port stays open through the
    # window, and the deploy gate keeps a request from starting the server
    # before the new version is in place. start_service() releases it.
    # Computed (and the predates refusal made) before the prompt; the gate
    # itself is taken after it (CHT-2025).
    if gated and not ops.service.hold_deploy_gate():
        console.print(f"[red]Another upgrade holds {esc(_system.DEPLOY_GATE)}; wait for it to finish.[/red]")
        console.print("Nothing was changed and the server was not stopped.")
        raise SystemExit(1)
    # How long the server is down, reported at the end (CHT-1969), from
    # before the stop: the drain is part of the window (CHT-2000). Each
    # step's share is reported too, so a slow one shows up.
    down_since = time.monotonic() if must_stop else None
    # Only behind chaotic.socket do requests queue through the window; a
    # classic unit's closed port refuses them instead (PR #520 re-review).
    drops_before = ops.service.listen_drops() if must_stop and gated else None
    window_steps: list[tuple[str, float]] = []
    lap_started = [down_since]

    def lap(step: str) -> None:
        if down_since is None:
            return
        now = time.monotonic()
        window_steps.append((step, now - lap_started[0]))
        lap_started[0] = now

    # CHT-2054, CHT-2055: Ctrl-C, a closed terminal (SIGHUP, which the
    # upgrade lock turns into a KeyboardInterrupt with output sent to
    # /dev/null, CHT-1977) or SIGTERM anywhere from the stop to the start
    # must not leave the server down behind deploy.hold. Before anything
    # changed, the server is started again as it was; after the checkout
    # or the migrations began, the upgrade is rolled back as on any
    # failure. A rollback already under way is not started twice. The window
    # ends once the new version has answered as itself: until then nothing
    # has shown that it works (CHT-1461).
    window = _Window(ops, port, host, was_running, current_commit)
    if unfinished is not None:
        # A failure goes back to where the one that was killed started
        # (CHT-2369), not to where this run did.
        window.commit, window.finishing = unfinished.from_commit, True
        if upgrade_journal.works(ops, unfinished):
            window.worked = target_commit
        auto_upgrade.finishing(target_commit)
        auto_upgrade.phase("finishing an earlier upgrade", from_commit=window.commit)
    auto_upgrade.phase("stopping the server", stopped=must_stop)
    try:
        window.begin(STOP)
        if must_stop:
            console.print("Stopping server..." if was_running else f"Stopping server (service state '{esc(state)}')...")
            if gated:
                console.print("  [dim]The port stays open: requests wait for the new version instead of failing.[/dim]")
            if not ops.service.stop_service(keep_socket=gated):
                # CHT-1474: nothing has been changed yet; make sure the server
                # is back up (or say plainly that it is not) before giving up.
                _system._handle_failed_stop(ops, port, host)
                console.print("Nothing was changed. Retry the upgrade once the server can be stopped.")
                raise SystemExit(1)
            if not ops.service.wait_for_service_stop(timeout=10):
                console.print("[yellow]Warning: Service may still be stopping[/yellow]")
        lap("stop")

        fresh = True  # the backup taken next is the one to go back to
        if unfinished is not None:
            way_back = upgrade_journal.way_back(ops, unfinished)
            if isinstance(way_back, str):
                window.stay, window.backup, fresh = (unfinished, way_back), unfinished.backup, False
                console.print(f"[yellow]If this fails, the old version is not put back: {esc(way_back)}.[/yellow]")
            else:
                window.backup, fresh = way_back.restore, way_back.as_it_is
                window.fits_both = way_back.as_it_is

        console.print()

        # Backup database (now safe since server is stopped)
        backup_path = None
        window.begin(BACKUP)
        auto_upgrade.phase("backing up the database")
        if not no_backup and _system.DATABASE_PATH.exists():
            console.print("Backing up database...")
            try:
                backup_path = ops.db.create_backup(attachments=False)
            except _system.BackupError as e:
                console.print(f"[red]{esc(e)}[/red]")
                console.print("Nothing was changed. Fix the backup problem or pass --no-backup deliberately.")
                window.unwind()
                raise SystemExit(1)
            if backup_path:
                console.print(f"  [dim]{esc(backup_path)}[/dim]")
                ops.db.cleanup_old_backups()
            else:
                console.print("  [dim]No database to backup[/dim]")
            lap("backup")

        if fresh:
            window.backup = backup_path

        if already_current:
            console.print("Already on latest code. Running migrations...")
        else:
            # Checkout new version (force to handle dirty state from uv sync etc.)
            console.print(f"Checking out {esc(target_version)}...")
            # The commit staging prepared, not the ref: a ref that moved since
            # would check out code nobody synced or built (PR #504 review).
            window.begin(JOURNAL)
            try:
                upgrade_journal.begin(window.commit, target_commit, window.backup, fresh=fresh, earlier_failed=stuck,
                                      service=unfinished.service if unfinished else None, earlier=superseded)
            except OSError as e:
                console.print(f"[red]Could not write {esc(_system.UPGRADE_JOURNAL)}: {esc(e)}[/red]")
                console.print("Nothing was changed.")
                window.unwind()
                raise SystemExit(1)
            if undoing:
                window.begin(UNDO)
                console.print("Undoing database changes the older version does not have...")
                undone, message = downgrade.undo(undoing)
                if not undone:
                    console.print(f"[red]{escape(message)}[/red]")
                    window.unwind()
                    raise SystemExit(1)
                console.print(f"  [dim]{escape(message)}[/dim]")
                lap("undo")
            window.begin(CHECKOUT)
            auto_upgrade.phase("checking out the new version", changed=True)
            ok, err = ops.git.checkout_version(target_commit, force=True)
            if not ok:
                console.print(f"[red]Failed to checkout version.[/red]")
                if err:
                    console.print(f"  [dim]{esc(err)}[/dim]")
                window.unwind()
                raise SystemExit(1)
            lap("checkout")

        # Sync dependencies and run database migrations. The CLI is
        # reinstalled once the new server is up, outside the window (CHT-2000).
        console.print("Syncing dependencies and running migrations...")
        auto_upgrade.phase("syncing its dependencies", stopped=True, changed=True)
        window.begin(MIGRATE)
        interrupted = False
        try:
            success, message = ops.db.run_migrations(fake_initial=fake_initial, progress=window.progress, reinstall=False)
        except KeyboardInterrupt:
            # run_command has already stopped the command's whole process
            # group; undo the rest like any other failure (review M1).
            success, message, interrupted = False, (
                "Interrupted (Ctrl-C, the terminal closed, or the process was told to stop)."), True
        except OSError as e:
            success, message = False, f"Could not run a command: {e}"
        if not success:
            unrecorded = _system._UNRECORDED_MIGRATION in message
            if unrecorded and window.backup is not None and not window.stay:
                # The rollback below restores the backup, which undoes the
                # migration as well, so its "record it with --fake" advice
                # would record a migration the restored database never ran.
                message = _system._without_record_advice(message)
            # escape(): the message carries the command's own output.
            console.print(f"[red]{escape(message)}[/red]")
            if unrecorded and window.backup is not None and not window.stay:
                console.print(
                    "The rollback below restores the database backup taken before this upgrade, which undoes "
                    "that migration too, so do not record it by hand. If the restore succeeds, fix the cause "
                    "and run the upgrade again; it applies the migration afresh."
                )
            # CHT-1477: a migration run that failed partway can leave the
            # database between schemas (each migration is transactional, a run
            # of several is not), and neither the new code nor the old one
            # serves that. Undo it like any other post-checkout failure: the
            # previous checkout, the backup (under _roll_back's guards), the
            # previous code restarted and checked. What to do next is said
            # first, so the last line is the server's state.
            migrate_started = window.progress.get("migrate_started", False)
            if window.backup is None and _system.DATABASE_PATH.exists() and not window.stay:
                if migrate_started:
                    console.print(
                        "[red]No database backup was taken (--no-backup), so the database will NOT be "
                        "restored and may be partially migrated. The previous code refuses to start against "
                        "migrations it does not know, and the new code against missing ones.[/red]"
                    )
                    console.print(
                        "To recover, either restore a backup you trust "
                        "('chaotic system backup --list', then 'chaotic system backup --restore <timestamp>'), "
                        "or fix the cause above and run the upgrade again to finish migrating forward. "
                        f"'uv run --frozen oxyde showmigrations' in {esc(_system.PROJECT_DIR / 'backend')} "
                        f"(with DATABASE_URL=sqlite+aiosqlite:///{esc(_system.DATABASE_PATH)}) shows what was applied."
                    )
                else:
                    console.print("No migration ran, so the database was not changed.")
            if not interrupted:
                console.print("Fix the issue above, then run 'chaotic system upgrade --yes' again.")
            window.unwind()
            raise SystemExit(130 if interrupted else 1)
        console.print(f"  [dim]{escape(message)}[/dim]")
        lap("sync+migrate")

        # Put the frontend bundle in place so it matches the updated src/:
        # copied from the staging build when there is one (CHT-1969), rebuilt
        # here otherwise. Non-fatal: the committed bundle (if a PR remembered
        # to commit it) is still served.
        console.print("Installing frontend bundle...")
        fe_ok, fe_msg = ops.release.install_prepared_frontend(prepared)
        if fe_ok:
            console.print(f"  [dim]{esc(fe_msg)}[/dim]")
        else:
            console.print(f"  [yellow]{esc(fe_msg)}[/yellow]")
            console.print("  [yellow]Continuing; UI may be stale until the next successful build.[/yellow]")
        auto_upgrade.frontend(fe_ok, fe_msg)

        # Regenerate the service file while the server is down (CHT-1476):
        # install and reconfigure were the only writers, so fixes to the unit
        # never reached existing installs. No-op when nothing differs.
        window.begin(SERVICE_FILE)
        console.print("Checking service file...")
        # Settings never stop an upgrade (PR #349 review): an entry the server
        # would refuse is named and left out of the regenerated file (which
        # then keeps the file as it is if that would drop it), and anything
        # unexpected is reported by type, never value, before the start.
        try:
            bad_settings = server_settings.invalid_settings(server_info)
            settings_errors, _ = server_settings.check(server_info)
            with _signals_deferred():
                service_update = window.service_update = ops.service.reconcile_service_file(
                    port, host, server_info.get("secret_key", ""), settings=server_settings.valid_settings(server_info),
                    socket_ok=ops.git.justfile_serves_socket())
                upgrade_journal.service_file(service_update)
        except Exception as e:  # noqa: BLE001
            bad_settings, settings_errors = [], []
            service_update = window.service_update = _system.ServiceFileUpdate("skipped", reason=f"checking server settings failed ({type(e).__name__})")
        _report_service_file_update(service_update)
        if service_update.socket_change == "created":
            console.print(f"  [dim]Added {esc(_system.get_socket_file_path())}: from the next upgrade on, requests "
                          "wait through the restart instead of failing.[/dim]")
        elif service_update.socket_change == "updated" and ops.service.socket_active():
            # Still bound to the old address (keep_socket left it running).
            ops.service.restart_socket()
        if bad_settings:
            console.print(f"  [yellow]Left out of the service file (invalid in server.json): "
                          f"{escape(', '.join(bad_settings))}. See 'chaotic system config check'.[/yellow]")
        # Including a setting saved with `system config set --force` the
        # server cannot start with: say so before the start fails.
        _system._print_problems(settings_errors, [])
        lap("bundle+unit")

        # Start server, whatever state the upgrade found it in (CHT-1475): an
        # upgrade ends with the server running the new commit and verified, or
        # it fails saying so. A server stopped by hand beforehand used to be
        # left down behind an "Upgraded to" message.
        if not was_running:
            console.print("Starting server (it was not running before the upgrade)...")
        else:
            console.print("Starting server...")
        window.begin(START)
        auto_upgrade.phase("starting the new version", blame=True)
        upgrade_journal.phase(upgrade_journal.STARTING)
        if not ops.service.start_service():
            console.print("[red]Failed to start server.[/red]")
            window.unwind()
            raise SystemExit(1)
        lap("start")
        window.begin(ANSWER)

        # Health check
        console.print("Waiting for health check...", end=" ")
        if not ops.probe.health_check(port, host=host):
            console.print("[red]FAILED[/red]")
            console.print("\nHealth check failed.")
            window.unwind()
            raise SystemExit(1)
        console.print("[green]OK[/green]")

        # Liveness is not identity (CHT-1363): /health answering proves that
        # SOMETHING is on the port. If the new process failed to start while
        # an old one still held the port, the old code passes the health
        # check and "Upgraded to X" would be a lie. /health reports the
        # commit it is running; insist it is the one we checked out.
        new_commit = ops.git.get_current_commit()
        if new_commit:
            console.print("Verifying the new process took over...", end=" ")
            matched, served = ops.probe.verify_deployed_commit(port, new_commit, host=host)
            if matched is False or (matched is None and auto_upgrade.unattended()):
                # Unattended, unconfirmed is not good enough: every version
                # that can be the target of such a run reports its commit.
                console.print("[red]FAILED[/red]")
                console.print(
                    f"\nPort {esc(port)} is answering, but with {esc(served or 'no commit')}, not "
                    f"{esc(new_commit[:7])}: the new process did not take over."
                )
                window.unwind()
                raise SystemExit(1)
            if matched is None:
                # A server too old to report git_sha (before 4a9db89) or a
                # git-less host. Nothing on the port disagreed with us, but
                # nothing confirmed us either; say so instead of failing a
                # deliberate downgrade that can never pass this check.
                console.print("[yellow]UNVERIFIED[/yellow]")
                console.print(
                    f"  /health on port {esc(port)} reports no git_sha, so whether the new process took over "
                    "could not be confirmed. Check `chaotic system status` after this finishes."
                )
            else:
                console.print("[green]OK[/green]")
        lap("health")
    except KeyboardInterrupt:
        _on_window_interrupt(window)
        raise SystemExit(130)
    if down_since is not None:
        steps = ", ".join(f"{step} {seconds:.1f}s" for step, seconds in window_steps)
        console.print(f"[dim]Server was down for {time.monotonic() - down_since:.1f}s ({esc(steps)}).[/dim]")
        drops_after = ops.service.listen_drops() if drops_before is not None else None
        if drops_before is not None and drops_after is not None and drops_after > drops_before:
            # Host-wide counter: anything else listening here counts too.
            console.print(
                f"[yellow]{esc(drops_after - drops_before)} connection(s) were dropped at a full listen queue "
                "during the window (TcpExt ListenDrops, host-wide). Their clients retry with backoff, "
                "so they can wait well past the restart. If this recurs, raise net.core.somaxconn "
                "(it caps chaotic.socket's backlog) or set a larger Backlog= in the socket unit.[/yellow]"
            )

    journal = upgrade_journal.read()
    upgrade_journal.end()

    # The CLI last (CHT-2000): the server does not need it, so it no
    # longer holds the window open. A failure here leaves the server
    # upgraded and running, and says so; nothing is rolled back.
    console.print("Reinstalling the CLI...")
    auto_upgrade.phase(auto_upgrade.CLI)
    auto_upgrade.server_upgraded(current_commit, target_commit, journal.failed if journal else [])
    cli_ok, cli_message, cli_interrupted = ops.release.reinstall_cli_after_upgrade(window.progress)
    if cli_ok:
        console.print(f"  [dim]{escape(cli_message)}[/dim]")
    else:
        console.print(f"[red]{escape(cli_message)}[/red]")
        _system._print_cli_not_updated(window.progress)
    if cli_ok and not cli_interrupted:
        auto_upgrade.phase(auto_upgrade.NEXT_APP)
    next_interrupted = _system._put_next_app_in_place(
        ops.release.refresh_next_app, prepared, build=not cli_interrupted, commit=new_commit)
    version_after = ops.probe.get_remote_version(port, host=host)
    if version_after and version_after.get("git_dirty"):
        console.print("[yellow]Warning: the server checkout has uncommitted changes (git_dirty).[/yellow]")

    # Success
    new_version = ops.git.get_current_version()
    console.print()
    if direction == "backward":
        console.print(f"[bold green]Went back to {esc(new_version)}[/bold green]")
    else:
        console.print(f"[bold green]Upgraded to {esc(new_version)}[/bold green]")
    console.print(_system._mcp_reconnect_markup(version_before, version_after))
    ops.release.print_closing_path_cli_warning(window.progress)
    if not cli_ok:
        console.print("[red]The CLI was not updated; see above.[/red]")
        raise SystemExit(130 if cli_interrupted else 1)
    if cli_interrupted or next_interrupted:
        raise SystemExit(130)


# Last, as in auto_upgrade.py: system.py imports this module at its top.
from . import system as _system  # noqa: E402
