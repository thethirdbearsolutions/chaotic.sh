#!/usr/bin/env python3
"""Whether to merge into main now, asked just before it (CHT-2672, CHT-2702).

Two branches can each add a migration with the same number. Each is right by
itself, the file names differ, so git merges both without a conflict, and
main is broken. This merges in memory, touching no file and no branch, and
looks at the migrations in the result.

It also refuses while main is held (`just hold-main`) and while its last
full run was red (`just check-main`). What is meant to go in then, the mend
or the release itself, says so:

    just before-merge              # the branch you are on
    just before-merge some-branch
    just before-merge --anyway "this mends it"

It fetches both from origin and looks at those, because that is what GitHub
merges: push first. It is right until something else is merged, so run it
last. Exit 1: don't merge.
"""
from __future__ import annotations

import argparse
import ast
import re
import subprocess
import sys

import main_state

MIGRATIONS = "backend/migrations"
# Its depends_on names 0060. It is applied everywhere, so it stays.
SKIPS_ONE = "0062_index_issues_by_project_identifier"


class CannotTell(Exception):
    """The merge could not be looked at."""


def depends_on(source: str) -> str | None:
    """What the migration says it follows; none, like Oxyde, if it doesn't."""
    said = None
    for node in ast.parse(source).body:
        targets = node.targets if isinstance(node, ast.Assign) else [getattr(node, "target", None)]
        if any(isinstance(t, ast.Name) and t.id == "depends_on" for t in targets):
            said = ast.literal_eval(node.value)
    return said


def wrong(migrations: dict[str, str | None]) -> list[str]:
    """What is wrong with ``migrations``, name to depends_on."""
    names, said = sorted(migrations), []
    for before, name in zip([None, *names], names):
        if before and before[:4] == name[:4]:
            said.append(f"{before} and {name} share a number: give the later one the next")
        elif migrations[name] != before and name != SKIPS_ONE:
            said.append(f"{name} depends on {migrations[name]}, not on {before}")
    return said


def _run(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run(["git", *args], capture_output=True, encoding="utf-8", errors="replace")


def _git(*args: str) -> str:
    ran = _run(*args)
    if ran.returncode:
        raise CannotTell(f"git {args[0]} failed: {ran.stderr.strip()}")
    return ran.stdout


def _merge(branch: str, base: str) -> str:
    """The tree that merging ``branch`` into ``base`` would leave."""
    ran = _run("merge-tree", "--write-tree", base, branch)
    if ran.returncode == 1:  # its list of files can be empty even so
        raise CannotTell(f"they conflict, so merge main in first.\n{ran.stdout.partition(chr(10) * 2)[2].strip()}")
    if ran.returncode:
        raise CannotTell(f"this needs git 2.38 or newer and the whole history. git said: {ran.stderr.strip()}")
    return ran.stdout.split("\n")[0]


def _names(tree: str) -> list[str]:
    paths = _git("ls-tree", "-z", "--name-only", "--full-tree", tree, f"{MIGRATIONS}/").split("\0")
    return [m[1] for p in paths if (m := re.fullmatch(rf"{MIGRATIONS}/(\d.*)\.py", p))]


def after_merging(branch: str, base: str) -> tuple[str, list[str]]:
    """The last migration there would be, and what would be wrong."""
    tree = _merge(branch, base)
    names = _names(tree)
    if not names:
        raise CannotTell(f"no migrations found in {MIGRATIONS}")
    migrations = {}
    for name in names:
        try:
            migrations[name] = depends_on(_git("show", f"{tree}:{MIGRATIONS}/{name}.py"))
        except (SyntaxError, ValueError) as e:
            raise CannotTell(f"can't read depends_on in {name}: {e}") from e
    gone = [f"{name} is on main and would be gone: databases may have applied it"
            for name in _names(base) if name not in migrations]
    return max(migrations), gone + wrong(migrations)


def _fetch(branch: str) -> str:
    """The commit ``branch`` is at on origin now."""
    _git("fetch", "--quiet", "origin", f"+refs/heads/{branch}:refs/remotes/origin/{branch}")
    return _git("rev-parse", f"refs/remotes/origin/{branch}").strip()


def not_now(base: str) -> list[str]:
    """Why nothing should go into main, which is at ``base``, at the moment."""
    try:
        held, run = main_state.held(), main_state.last_run(base)
    except main_state.Shallow as e:
        raise CannotTell(str(e)) from e
    except subprocess.CalledProcessError as e:
        raise CannotTell(f"git {e.cmd[1]} failed") from e
    red = f"main's last full run was {run}\n{run.detail}" if run and not run.green else None
    return [str(said).replace("\n", "\n    ") for said in (held, red) if said]


def main() -> int:
    parser = argparse.ArgumentParser(description="Check what a merge into main would leave.")
    parser.add_argument("branch", nargs="?", help="a branch on origin (the one you are on)")
    parser.add_argument("--base", default="main", help="the branch on origin to merge into (main)")
    parser.add_argument("--anyway", metavar="WHY", help="merge though main is held or red")
    args = parser.parse_args()
    if args.anyway is not None and not args.anyway.strip():
        parser.error("--anyway needs a reason")
    try:
        name = args.branch or _git("branch", "--show-current").strip()
        if not name:
            raise CannotTell("you are on no branch, so name one")
        base, branch = _fetch(args.base), _fetch(name)
        local = _run("rev-parse", "--verify", "--quiet", f"refs/heads/{name}").stdout.strip()
        if local and local != branch:
            print(f"Note: your {name} ({local[:8]}) is not what is on origin, which is what is looked at.",
                  file=sys.stderr)
        last, said = after_merging(branch, base)
        reasons = not_now(base) if args.base == "main" else []
    except CannotTell as e:
        print(f"Can't tell: {e}", file=sys.stderr)
        return 1
    what = f"{name} ({branch[:8]}) into {args.base} ({base[:8]})"
    if not args.anyway:
        said += reasons
    if said:
        print(f"Don't merge {what}:", *said, sep="\n  ", file=sys.stderr)
        return 1
    if reasons:
        print(f"Merging anyway, because: {args.anyway}", *reasons, "Say so on the pull request.", sep="\n  ")
    print(f"The migrations are in order after merging {what}; the last is {last}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
