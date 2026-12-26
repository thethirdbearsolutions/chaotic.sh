"""`chaotic owner`: who looks after which part of a project (CHT-2454)."""
from __future__ import annotations

import os.path
import random
import re
import shlex
import subprocess
import sys
import time
import unicodedata

import click

from chaotic_mcp_tools import owners as rule
from chaotic_mcp_tools.names import is_ambiguous

from ..api_errors import APIError
from ..output import Fail
from .shared import resolve_said_value

#: What the lists of paths are called to a reader.
_LIST = {"builds": "what they build", "reviews": "what they review", "always_review": "what they always review"}

#: More files than this for one owner are counted, not listed.
SHOWN = 20


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


def _say(line: str = "", err: bool = False) -> None:
    """One plain line. Rules and file names are other people's text, so no
    control character in them reaches the terminal."""
    click.echo("".join(c for c in line if unicodedata.category(c) != "Cc"), err=err)


def _git(*args: str, cwd: str | None = None) -> list[str]:
    """The NUL-separated paths a git command prints."""
    try:
        done = subprocess.run(
            ["git", *args], cwd=cwd, capture_output=True, encoding="utf-8", errors="surrogateescape")
    except FileNotFoundError:
        raise click.ClickException("git is not installed here.") from None
    if done.returncode:
        raise click.ClickException(done.stderr.strip() or f"git {args[0]} failed")
    return [p for p in done.stdout.split("\0") if p]


def _top() -> str | None:
    """The top of the checkout this runs in, None outside one."""
    try:
        done = subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True, encoding="utf-8")
    except FileNotFoundError:
        return None
    return done.stdout.rstrip("\n") if done.returncode == 0 else None


def changed_files(commits: str) -> list[str]:
    """The files a range of commits changes, a renamed one under both its
    names: it left one part and entered another."""
    if commits.startswith("-"):
        raise click.UsageError("--range takes commits, such as main...HEAD.")
    # -c: with diff.relative on, git names files from this folder, or not at all.
    return _git("-c", "diff.relative=false", "diff", "--name-only", "--no-renames", "-z", commits, "--")


def named_files(paths: tuple[str, ...]) -> list[str]:
    """PATHs as typed here, from the top of the checkout: a folder is its
    tracked files, and a path git does not track is itself. One that isn't
    here at all may be about to be, or be gone, so it counts, and is said.
    Outside a checkout, as they are."""
    top = _top()
    if top is None:
        return [_clean(p) for p in paths]
    prefix = subprocess.run(["git", "rev-parse", "--show-prefix"], capture_output=True, encoding="utf-8").stdout.rstrip("\n")
    found, missing = [], {}
    for path in paths:
        tracked = _git("--literal-pathspecs", "ls-files", "-z", "--full-name", "--", path)
        if not tracked and (name := _clean(_from_top(prefix, path, top))) != "**":
            tracked = [name]
            # As typed, or as it is kept: `cli/**` is the folder cli.
            if not os.path.lexists(path) and not os.path.lexists(os.path.join(top, name)):
                missing.setdefault(name, path)
        found += tracked
    _not_here(missing, top)
    return found


def _not_here(missing: dict[str, str], top: str) -> None:
    """Of paths that aren't here (name from the top: as typed), that they
    aren't, and what to type for those that are there from the top. On
    stderr, and not with --json, which promises nothing beside it."""
    if not missing or _main().is_json_output():
        return
    if len(missing) == 1:
        _say(f"There is no {next(iter(missing))} in this checkout.", err=True)
    else:
        more = f" and {len(missing) - SHOWN} more" if len(missing) > SHOWN else ""
        _say(f"These {len(missing)} are not in this checkout: {', '.join([*missing][:SHOWN])}{more}", err=True)
    meant = list(dict.fromkeys(there for path in missing.values() if (there := _at_the_top(path, top))))
    if meant:
        here = "Paths are read from the folder you are in."
        if len(meant) > SHOWN:  # part of a list would be pasted as the whole
            _say(f"{here} {len(meant)} of them are there from the top: run this in {top}", err=True)
        else:
            which = "what is" if len(meant) == 1 else "those that are"
            _say(f"{here} For {which} there from the top, type: {' '.join(map(shlex.quote, meant))}", err=True)


def _at_the_top(path: str, top: str) -> str | None:
    """How to type from here what ``path`` names from the top, if git or
    the disk has it."""
    for said in dict.fromkeys((path, re.sub(r"(/\*\*?)+$", "", path))):  # docs/** is the folder docs
        meant = os.path.normpath(os.path.join(top, said))
        if os.path.relpath(meant, top).split(os.sep)[0] == os.pardir:
            return None
        if os.path.lexists(meant) or _git("--literal-pathspecs", "ls-files", "-z", "--", meant):
            typed = os.path.relpath(meant)
            return f"./{typed}" if typed.startswith("-") else typed
    return None


def _from_top(prefix: str, path: str, top: str) -> str:
    full = os.path.normpath(os.path.join(top, prefix, path))
    if os.path.isabs(path):  # git's `top` has no symlink in it; this may
        full = os.path.join(os.path.realpath(os.path.dirname(full)), os.path.basename(full))
    return os.path.relpath(full, top)


def _clean(path: str) -> str:
    try:
        return rule.clean_path(path)
    except ValueError as exc:
        raise click.UsageError(f"{exc}.") from None


def _files(paths: list[str]) -> str:
    return "1 file" if len(paths) == 1 else f"{len(paths)} files"


def _part(owner: dict) -> None:
    """One owner, as `list` and `show` print it."""
    asleep = " (asleep)" if owner["asleep"] else ""
    gone = "" if owner["here"] else "  No longer here, so nobody looks after this."
    _say(f"{rule.name_of(owner)}{asleep}: {owner['rule'] or 'no rule said'}{gone}")
    for what, verb in (("builds", "builds"), ("reviews", "reviews"), ("always_review", "always wants to review")):
        if owner.get(what):
            _say(f"  {verb}  {', '.join(owner[what])}")


def _overlap(o: dict) -> str:
    if o["shared"]:
        return f"{o['path']}: {o['name']} and {o['inside_name']} both build it. One of them should let go."
    return f"{o['path']}: {o['name']} has it, inside {o['inside_name']}'s {o['inside']}"


def register(cli):
    """Register the owner group on the CLI group."""
    m = _main()

    def project_option(f):
        return click.option("--project", metavar="KEY", help="The project (ID, key, or name). Default: the current one.")(f)

    def in_project(project):
        if project:
            return m.require_team(m.resolve_project_id)(project)
        return m.require_project(lambda: m.get_current_project())()

    @cli.group()
    def owner():
        """Who looks after which part of a project.

        An owner is a person or an agent. They have the last word on their
        part, but nobody is locked out of changing it.
        """

    @owner.command("list")
    @project_option
    @m.require_auth
    @m.handle_error
    def owner_list(project):
        """List who looks after what, and whose paths are inside another's.

        Two patterns can also meet in a file without being listed here:
        `chaotic owner for --all` goes by the files.
        """
        owners = m.client.get_owners(in_project(project))
        overlaps = rule.overlaps(owners)
        if m.is_json_output():
            m.output_json({"owners": owners, "overlaps": overlaps})
            return
        if not owners:
            _say('Nobody looks after a part of this project yet. Say who does: '
                 'chaotic owner set me --rule "who gets told" --builds src/inbox')
        for each in owners:
            _part(each)
        if overlaps:
            _say()
            _say("Paths inside another builder's:")
            for overlap in overlaps:
                _say(f"  {_overlap(overlap)}")
        if owners:
            _say()
            _say("Files nobody looks after, in the checkout you are in: chaotic owner for --all")

    @owner.command("show")
    @click.argument("who")
    @project_option
    @m.require_auth
    @m.handle_error
    def owner_show(who, project):
        """Show what WHO (a name, an ID, or `me`) looks after."""
        owners = m.client.get_owners(in_project(project))
        found = _among(owners, who)
        if found is None:
            raise click.ClickException(f"{who} looks after nothing in this project.")
        if m.is_json_output():
            m.output_json(found)
            return
        _part(found)
        if found.get("set_by_admin") is False and found["builds"] + found["reviews"]:  # None: an older server
            _unconfirmed()
        for overlap in rule.overlaps(owners):
            if found["user_id"] in (overlap["user_id"], overlap["inside_user_id"]):
                _say(f"  {_overlap(overlap)}")

    def _among(owners, who):
        """The owner `who` means. Among the owners first, so that one who
        left the team is still found."""
        found = None if who.strip().casefold() == "me" else rule.find_owner(owners, who)
        if found:
            return found
        user_id = m.require_team(m.resolve_assignee_id)(who)
        return next((o for o in owners if o["user_id"] == user_id), None)

    @owner.command("for")
    @click.argument("paths", nargs=-1)
    @click.option("--range", "commits", metavar="BASE..HEAD", help="The files these commits change, as git diff reads it.")
    @click.option("--all", "every", is_flag=True, help="Every tracked file in this checkout: who has how much, and what nobody has.")
    @project_option
    @m.require_auth
    @m.handle_error
    def owner_for(paths, commits, every, project):
        """Say who looks after PATHs, a change, or everything here.

        Tells nobody and changes nothing. A file has one builder, whoever's
        path spells out more names, and any number of reviewers.

        \b
        Examples: chaotic owner for src/inbox.py docs
                  chaotic owner for --range main...HEAD
                  chaotic owner for --all
        """
        if sum(map(bool, (paths, commits, every))) != 1:
            raise click.UsageError("Say which files: PATHs, --range BASE..HEAD, or --all.")
        if every and (top := _top()) is None:
            raise click.UsageError("--all reads the checkout you are in, and this is not one.")
        files = _git("ls-files", "-z", cwd=top) if every else changed_files(commits) if commits else named_files(paths)
        found = rule.for_paths(m.client.get_owners(in_project(project)), files)
        if m.is_json_output():
            m.output_json(found)
            return
        if not files:
            _say("No files.")
        for what, verb in (("builds", "builds"), ("reviews", "reviews"), ("always_review", "always wants to review")):
            for row in found[what]:
                asleep = " (asleep)" if row["asleep"] else ""
                said = f": {row['rule']}" if row["rule"] else ""
                _say(f"{row['name']}{asleep} {verb} {_files(row['paths'])}{said}")
                if not every:
                    _listed(row["paths"])
        if found["shared"]:
            _say(f"Two builders claim {_files(found['shared'])} equally:")
            _listed([f"{s['path']}  ({' and '.join(s['names'])})" for s in found["shared"]])
        if found["nobody"]:
            _say(f"Nobody builds {_files(found['nobody'])}:")
            _listed(rule.folders(found["nobody"], rule.folder_counts(files)) if every else found["nobody"], at_most=None if every else SHOWN)

    def _listed(lines, at_most=SHOWN):
        for line in lines[:at_most]:
            _say(f"  {line}")
        if at_most and len(lines) > at_most:
            _say(f"  and {len(lines) - at_most} more")

    @owner.command("tell")
    @click.argument("ticket")
    @click.argument("paths", nargs=-1)
    @click.option("--range", "commits", metavar="BASE..HEAD", help="The files these commits change, as git diff reads it.")
    @click.option("--review", is_flag=True, help="You need their review. Without this it waits quietly in their inbox.")
    @m.require_auth
    @m.handle_error
    def owner_tell(ticket, paths, commits, review):
        """Tell the owners whose files your change for TICKET touches.

        Each gets one line in their inbox, which waits until they look.
        Run it again after more changes, or from a merge check: the line
        is rewritten, not repeated, and shows as unread again when it names
        a file they have not been told of. --review asks again each time,
        so leave it off in a check. Whoever runs this is not told, nor is
        whoever has the ticket.

        A file nobody looks after is said, and fails nothing, unless the
        project asks for it (`chaotic project update --require-owners`):
        then this exits 1 (`error_code` files_without_owner with --json).

        \b
        Examples: chaotic owner tell ENG-40 --range main...HEAD
                  chaotic owner tell ENG-40 --range main...HEAD --review
        """
        if bool(paths) == bool(commits):
            raise click.UsageError("Say which files: PATHs, or --range BASE..HEAD.")
        files = [rule.plain(f) for f in (changed_files(commits) if commits else named_files(paths))]
        if len(files) > rule.MAX_FILES:
            raise click.ClickException(
                f"That is {len(files)} files, and one change can have {rule.MAX_FILES}. Name folders' owners yourself.")
        if not files:
            told = {"owners": [], "shared": [], "shared_files": 0, "nobody": [], "nobody_files": 0, "require_owners": False}
        else:
            told = m.client.tell_owners(m.client.get_issue_by_identifier(ticket)["id"], files, review=review)
        failed = told["require_owners"] and told["nobody_files"] > 0
        if not m.is_json_output():
            _told(told, files)
        elif not failed:
            m.output_json(told)
        if failed:
            count = "1 file" if told["nobody_files"] == 1 else f"{told['nobody_files']} files"
            raise Fail(f"This project wants an owner for every file, and nobody looks after {count}.",
                       "files_without_owner", **told)

    def _told(told, files):
        if not files:
            _say("No files.")
        elif not any(o["told"] for o in told["owners"]):
            _say("Nobody to tell.")
        for row in told["owners"]:
            count = "1 file" if row["files"] == 1 else f"{row['files']} files"
            asleep = " (asleep)" if row["asleep"] else ""
            if not row["told"]:
                _say(f"Not told: {row['name']}, who runs this or has the ticket ({count})")
                continue
            _say(f"Told {row['name']}{asleep}, {count}{', needs their review' if row['review'] else ''}")
            _listed(row["paths"])
        if told["shared"]:
            _say("Two builders claim these equally, and both were told:")
            _listed([f"{s['path']}  ({' and '.join(s['names'])})" for s in told["shared"]])
        if told["nobody_files"]:
            count = "1 file" if told["nobody_files"] == 1 else f"{told['nobody_files']} files"
            _say(f"Nobody looks after {count}:")
            _listed(told["nobody"])

    def path_options(verb):
        """--builds, --reviews and --always-review, the same for each command."""
        def add(f):
            for name, dest, what in (
                ("--always-review", "always", "A path whose changes need their review without being asked."),
                ("--reviews", "reviews", "A path they review when someone else changes it."),
                ("--builds", "builds", "A path they build."),
            ):
                f = click.option(name, dest, multiple=True, metavar="PATH", help=f"{what} Repeat it for more{verb}.")(f)
            return f
        return add

    def cleaned(builds, reviews, always) -> dict[str, list[str]]:
        """The lists that were given, each path as it is kept."""
        return {
            name: list(dict.fromkeys(_clean(p) for p in given if p.strip()))
            for name, given in zip(rule.LISTS, (builds, reviews, always)) if given
        }

    def user_meant(who, project_id) -> str:
        try:
            return m.require_team(m.resolve_assignee_id)(who, None, project_id)
        except click.ClickException as e:
            # Nobody here has that name; someone who left may still have a part.
            if is_ambiguous(e.message):
                raise
            found = rule.find_owner(m.client.get_owners(project_id), who)
            if found is None:
                raise
            return found["user_id"]

    def part_of(project_id, user_id) -> dict | None:
        return next((o for o in m.client.get_owners(project_id) if o["user_id"] == user_id), None)

    def change_part(project_id, user_id, before, change, given=None) -> None:
        """Send `change`, and say what became of it. `given`: the paths
        that were typed, when `change` holds more than those."""
        row = m.client.set_owner(project_id, user_id, **change)
        gone = rule.dropped(before, row)
        met = [
            o for o in (rule.overlaps(m.client.get_owners(project_id)) if change.get("builds") else ())
            if user_id in (o["user_id"], o["inside_user_id"])
        ]
        if m.is_json_output():
            m.output_json({**row, **({"dropped": gone} if gone else {}), **({"overlaps": met} if met else {})})
            return
        _part(row)
        for overlap in met:
            _say(f"  {_overlap(overlap)}")
        for what, paths in gone.items():
            _say(f"Dropped from {_LIST[what]}: {', '.join(paths)}")
        if change.keys() & set(rule.LISTS):  # the rule alone leaves an admin's word as it was
            _confirmation(before or {}, row, change if given is None else given)

    def made_from(before) -> dict:
        return {"if_updated_at": (before or {}).get("updated_at")}

    def unless_changed(work):
        """Read, decide and send, which is `work`, and once more from the
        top when somebody else changed the same part in between (CHT-2761).
        A server up to 0.4.0 doesn't look, so there the last one wins."""
        for left in (3, 2, 1, 0):
            try:
                return work()
            except APIError as e:
                if e.error_code != "owner_changed":
                    raise
                if not left:
                    raise Fail("Others keep changing what they look after, so nothing was saved. Run it again.",
                               "owner_changed") from None
                time.sleep(random.uniform(0.05, 0.4))  # or they meet again

    def _confirmation(before, row, given) -> None:
        """What this did to a team admin's word on the paths, which covers
        all of them and lets their owner answer review rituals (CHT-2456)."""
        confirmed = before if before.get("set_by_admin") else {}
        if row.get("set_by_admin"):
            also = [p for what in rule.LISTS for p in row.get(what) or ()
                    if p not in (given.get(what) or ()) and p not in (confirmed.get(what) or ())]
            if also:
                _say("You are a team admin, so this also confirms paths you didn't give, and they may answer "
                     f"review rituals about them: {', '.join(dict.fromkeys(also))}")
        elif any(p in (row.get(what) or ()) for what in rule.LISTS for p in confirmed.get(what) or ()):
            _say("A team admin had confirmed these paths, and this undoes it for all of them: "
                 "they can't answer a review ritual until an admin sets them again with `chaotic owner set`.")

    def _unconfirmed() -> None:
        _say("  A team admin has not set these paths, so they can't answer a review ritual yet.")
        _say("  An admin sets them with `chaotic owner set`, sending the same paths.")

    @owner.command("set")
    @click.argument("who")
    @click.option("--rule", "said", help='The one thing they decide, such as "who gets told, and how". Empty clears it; @FILE reads a file, - reads stdin.', callback=resolve_said_value)
    @path_options("; replaces the list")
    @project_option
    @m.require_auth
    @m.handle_error
    def owner_set(who, said, builds, reviews, always, project):
        """Say what WHO (a name, @handle, email, ID, or `me`) looks after.

        Only the options you pass change. A PATH starts at the top of the
        repository and names a file, a folder and everything in it, or a
        pattern: * is part of one name, ** is any folders. Quote those.
        An empty PATH ('') empties the list. To change some paths and keep
        the rest: `chaotic owner add` and `chaotic owner remove`.

        \b
        Examples: chaotic owner set me --rule "who gets told, and how" --builds src/inbox
                  chaotic owner set Ada --reviews 'src/**/*.sql' --reviews migrations
        """
        change = {} if said is None else {"rule": said}
        paths = cleaned(builds, reviews, always)
        change |= paths
        if not change:
            raise click.UsageError("Say what they look after: --rule, --builds, --reviews or --always-review.")
        project_id = in_project(project)
        user_id = user_meant(who, project_id)
        change_part(project_id, user_id, part_of(project_id, user_id) if paths else None, change)

    def given_paths(builds, reviews, always) -> dict[str, list[str]]:
        paths = {what: some for what, some in cleaned(builds, reviews, always).items() if some}
        if not paths:
            raise click.UsageError("Say which paths: --builds, --reviews or --always-review.")
        return paths

    @owner.command("add")
    @click.argument("who")
    @path_options("")
    @project_option
    @m.require_auth
    @m.handle_error
    def owner_add(who, builds, reviews, always, project):
        """Add paths to what WHO looks after, and keep the rest.

        WHO and PATH are as in `chaotic owner set`. A team admin's word on
        the paths covers all of them: an admin who adds one confirms the
        rest, and anyone else who adds one undoes it for the rest.

        \b
        Examples: chaotic owner add me --builds docs/inbox.md
                  chaotic owner add Ada --reviews migrations
        """
        paths = given_paths(builds, reviews, always)
        project_id = in_project(project)
        user_id = user_meant(who, project_id)

        def work():
            before = part_of(project_id, user_id)
            change = {}
            for what, some in paths.items():
                had = (before or {}).get(what) or []
                if new := [p for p in some if p not in had]:
                    change[what] = [*had, *new]
            if change:
                return change_part(project_id, user_id, before, {**change, **made_from(before)}, given=paths)
            # Not sent: it would undo a team admin's word on the list for nothing.
            if m.is_json_output():
                return m.output_json(before)
            _part(before)
            _say("Nothing to add: they have all of those already.")
            if before.get("set_by_admin") is False:
                _unconfirmed()

        unless_changed(work)

    @owner.command("remove")
    @click.argument("who")
    @path_options("")
    @project_option
    @m.require_auth
    @m.handle_error
    def owner_remove(who, builds, reviews, always, project):
        """Take paths out of what WHO looks after, and keep the rest.

        Each PATH must be one that `chaotic owner show` lists: part of a
        listed folder can't be taken out of it. If one isn't there, nothing
        changes. `chaotic owner clear` takes out everything. A team admin's
        word on the paths is given or undone as with `chaotic owner add`.

        \b
        Example: chaotic owner remove me --builds docs/inbox.md
        """
        paths = given_paths(builds, reviews, always)
        project_id = in_project(project)

        found = None

        def work():
            # Found by name once: a second look may find another of that name.
            nonlocal found
            before = part_of(project_id, found) if found else _among(m.client.get_owners(project_id), who)
            if before is None:
                raise click.ClickException(f"{who} looks after nothing in this project.")
            found = before["user_id"]
            for what, some in paths.items():
                if missing := [p for p in some if p not in (before.get(what) or ())]:
                    raise click.ClickException(
                        f"Not in {_LIST[what]}: {', '.join(missing)}. Nothing was changed. "
                        f"What is there: {', '.join(before.get(what) or ()) or 'nothing'}.")
            change = {what: [p for p in before[what] if p not in some] for what, some in paths.items()}
            if not before.get("rule") and not any({**before, **change}.get(what) for what in rule.LISTS):
                there = f" --project {shlex.quote(project)}" if project else ""
                raise click.ClickException(
                    f"That is all {rule.name_of(before)} looks after. To take it all out: "
                    f"chaotic owner clear {shlex.quote(who)}{there}")
            change_part(project_id, before["user_id"], before, {**change, **made_from(before)}, given={})

        unless_changed(work)

    @owner.command("clear")
    @click.argument("who")
    @project_option
    @m.require_auth
    @m.handle_error
    def owner_clear(who, project):
        """WHO looks after nothing in the project any more."""
        project_id = in_project(project)
        found = _among(m.client.get_owners(project_id), who)
        if found is None:
            raise click.ClickException(f"{who} looks after nothing in this project.")
        m.client.clear_owner(project_id, found["user_id"])
        if m.is_json_output():
            m.output_json({"cleared": found["user_id"]})
        else:
            _say(f"{rule.name_of(found)} looks after nothing in this project any more.")
