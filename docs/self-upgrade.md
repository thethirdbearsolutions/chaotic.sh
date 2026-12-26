# A server that upgrades itself

`chaotic system auto-upgrade on` makes a server upgrade itself once a day,
with nobody watching. It is off unless you turn it on, and it needs Linux
with systemd, like `chaotic system install` there.

```bash
chaotic system auto-upgrade on                      # daily at 04:00, server time
chaotic system auto-upgrade on --at "14:15 UTC"     # or at a time you choose
chaotic system auto-upgrade status                  # on or off, next run, how the last one went
chaotic system auto-upgrade off
```

It follows a branch, `deploy/live` unless you pass `--branch`. Someone has to
move that branch; the server only takes what is on it. Each run is an
ordinary `chaotic system upgrade`: it builds the new version while the old
one serves, backs up the database, restarts, checks that the new version
answers, and puts the old version and its data back if it does not.

## What a run can end in

| Outcome | Meaning |
|---|---|
| `upgraded` | The server is on the new version. A reason, if any, is what did not come along. |
| `nothing_new` | It was already there, or past it, and is answering. Nothing was restarted. |
| `held` | It could upgrade but will not on its own; see below. The server is as it was, and if it is not answering, the reason says so. |
| `skipped` | The server was stopped, or another `chaotic system` command was running. |
| `failed` | It went wrong. The reason says at what step, and whether the old version is back. |
| `running` | It has started. An hour later, that means it was killed; the next run looks into it. |
| `waiting` | Turned on; no run yet. |

The outcome, its time and its reason are in `chaotic system auto-upgrade
status`, and in `last_auto_upgrade` from `GET /api/version` and the MCP tool
`server_info`, so you can check from elsewhere. `GET /api/version` needs no
login: the reason never contains a command's output or a path. The full
output is on the server: `journalctl --user -u chaotic-upgrade`.

## When it holds back

- **The new version deletes or rewrites existing data.** Each database
  migration says whether it does. If one that has yet to run does, or does
  not say, the upgrade stops before touching anything and gives the
  migration's reason and the command that goes ahead. It holds back every
  night until you run that command. Added tables, columns and indexes do not
  count.
- **The disk is too full.** An upgrade can need up to five times the
  database's size, for putting the old version back if the new one fails, and
  600 MB to build and install the new version. It needs less when the new
  version doesn't change the database. An upgrade by hand stops too, before
  anything is touched, and says how much to free and where. If an
  upgrade was cut short, or the server doesn't answer although nobody stopped
  it, it only warns.
- **This version already failed here.** It is not tried again every night. The
  next version is, or run the command it gives to retry this one.

## Moving the branch

Move `deploy/live` only forward, only to commits of `main` on which `just ci`
passed:

```bash
git push origin <commit>:refs/heads/deploy/live
```

Without `--force`, git refuses to move it backwards. To see whether a server
took it, compare `git_sha` from `server_info` with the branch: the same
commit, or a later one, is a success. Otherwise read `last_auto_upgrade`; an
`at` more than a day old means the timer is not running.

A migration that ships to `deploy/live` must declare, at module level, one of:

```python
changes_existing_data = False
changes_existing_data = "removes the draft notes of closed sprints"
```

`backend/tests/test_migration_data_changes.py` runs each new migration and
fails if it changes existing data and says it does not, or says nothing.

## Going back

```bash
chaotic system upgrade --version <commit> --allow-downgrade --yes
```

The commit is the one the server ran before: `chaotic system status` showed it
as `Commit`, and `git -C ~/.chaotic/server reflog` still does. Database
changes the older version does not have are undone first. Tickets, comments
and everything else written since stay, except what only the newer version can
store. If going back fails, the newer version and its data are put back.

This puts the older `chaotic` command back too. If the server upgrades itself,
run `chaotic system auto-upgrade off` first, or it may move forward again the
next night.

If the command says it cannot undo the changes, or you want the data as it was
too, use the backup from before the upgrade. Everything written since is then
gone from the server, but not lost: the restore keeps the database it replaces
and prints its name. It needs room for that copy; without, it stops before it
touches the database:

```bash
chaotic system stop
git -C ~/.chaotic/server reset --hard <commit>
chaotic system backup --list
chaotic system backup --restore <timestamp>
(cd ~/.chaotic/server && just sync-backend)
chaotic system start
```

## Good to know

- **The `chaotic` command keeps up by itself.** When the new version's CLI
  differs from the installed one, the run continues with the new one, and
  installs it at the end. The CLI that turns this on must have
  `auto-upgrade`, so the first upgrade to a version with it is by hand.
- **Backups rotate.** Every upgrade makes one and only the newest 5 are kept,
  those you made by hand included. The databases that a restore or a
  failed upgrade replaced (listed apart, as `replaced-...`) are counted apart:
  the newest 5 of them too. Copy one elsewhere to keep it.
- **`--restore latest`** is the newest backup that is not from a newer version
  than the installed one. `--list` marks those it passes over. It is never a
  `replaced-...` one. A backup from before the installed version's last
  database changes needs them made again: the restore prints the command.
- **It runs at low priority**, and if memory runs out it is what dies, not the
  server. Building takes about 350 MB beside the server.
- **Environment.** The timer remembers the `PATH` of the shell that turned it
  on. If you move `node` or `uv`, run `on` again: without `node` the web app
  is not rebuilt, and the outcome says so. Anything else it needs, a
  proxy say, goes in a drop-in: `systemctl --user edit chaotic-upgrade.service`.
- **A power cut in the middle of an upgrade** can leave the server down,
  between two versions. `chaotic system status` then says so, and
  `chaotic system upgrade --yes` puts it right: it finishes the upgrade, or
  puts the old version and its data back if the new one does not work. The
  next nightly run does the same, except that it does not start a version
  again that was already running when the last run died, unless it answers
  by now: it goes back. If finishing fails, a new version that was answering
  before is started again, and left only if it no longer answers. From then on
  the runs take turns: one moves on to a newer version, if there is one that
  may be installed, the next tries again to finish this one. (One that doesn't
  answer is tried twice first.) Each try to finish takes the server down for a
  moment. By hand, `--version` then decides, also for the old version, with
  `--allow-downgrade`. If you put the old version and its backup back by hand
  instead, `status` says nothing more once that server works.
- **Nothing written after such a cut is thrown away.** The server may start by
  itself and be used before anyone repairs it. A server removes
  `chaotic.db.not-served` from beside the database before its first request,
  and without that file the backup does not go back by itself: the new
  version stays, even one that starts but does not work, and the command says
  how to go back by hand. The next upgrade, nightly or by hand, takes a newer
  version as soon as there is one. Until then the nightly run only tries to
  start the one it has seen fail; it does not upgrade to it again. When an
  upgrade fails its last check, the database it replaces is set aside as
  `replaced-...` and named.
- **The version that does the repair must know how.** The first upgrade to a
  version with this repair is still run by the older command, and an older
  command ignores what a newer one left. After a cut in that one, install the
  new command as below, then upgrade.
- **If git says a `.lock` file exists** after a cut that came before the server
  was changed, remove that file, or wait: after an hour the next upgrade does.
- **If the `chaotic` command itself was cut off** while it was being replaced,
  first run `uv tool install --force --reinstall ~/.chaotic/server/cli`.
- **A `systemctl stop` is safe**: the upgrade puts the old version back first.
  So is a reboot, unless putting it back takes longer than the two minutes
  systemd allows.
- **To keep it off a stopped server**, stop it with `chaotic system stop`.
  The upgrade leaves it stopped until something starts it. A server that
  crashed is another matter: a newer version is still tried on it.
- **On macOS**, have your own scheduler run
  `chaotic system upgrade --unattended`.
