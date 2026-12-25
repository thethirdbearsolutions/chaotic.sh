#!/usr/bin/env python3
"""What a merge into main would leave, checked just before it (CHT-2672).

Two branches can each add a migration with the same number. Each is right by
itself, the file names differ, so git merges both without a conflict, and
main is broken. This merges in memory, touching no file and no branch, and
looks at the migrations in the result.

    just before-merge              # the branch you are on, into origin/main
    just before-merge some-branch

It reads commits: what you haven't committed isn't looked at. It is right
until something else is merged, so run it last. Exit 1: don't merge.
"""
from __future__ import annotations

import argparse
import re
import subprocess
import sys

MIGRATIONS = "backend/migrations"
# Its depends_on names 0060. It is applied everywhere, so it stays.
SKIPS_ONE = "0062_index_issues_by_project_identifier"


class CannotTell(Exception):
    """The merge could not be looked at."""


def depends_on(source: str) -> str | None:
    found = re.search(r'^depends_on = (?:"(.+)"|None)$', source, re.M)
    return found and found[1]


def wrong(migrations: dict[str, str | None]) -> list[str]:
    """What is wrong with ``migrations``, name to depends_on."""
    names, said = sorted(migrations), []
    for before, name in zip([None, *names], names):
        if before and before[:4] == name[:4]:
            said.append(f"{before} and {name} share a number: give the later one the next")
        elif migrations[name] != before and name != SKIPS_ONE:
            said.append(f"{name} depends on {migrations[name]}, not on {before}")
    return said


def _git(*args: str, ok: tuple[int, ...] = (0,)) -> str:
    ran = subprocess.run(["git", *args], capture_output=True, text=True)
    if ran.returncode not in ok:
        raise CannotTell(f"git {args[0]} failed: {ran.stderr.strip() or ran.stdout.strip()}")
    return ran.stdout


def merged(branch: str, base: str) -> dict[str, str | None]:
    """The migrations there would be, name to depends_on."""
    out = _git("merge-tree", "--write-tree", "--name-only", base, branch, ok=(0, 1))
    tree, *rest = out.split("\n")
    if conflicts := rest[:rest.index("")]:
        raise CannotTell("they conflict, so merge main in first: " + ", ".join(conflicts))
    paths = _git("ls-tree", "--name-only", "--full-tree", tree, f"{MIGRATIONS}/").split("\n")
    names = [m[1] for p in paths if (m := re.fullmatch(rf"{MIGRATIONS}/(\d.*)\.py", p))]
    if not names:
        raise CannotTell(f"no migrations found in {MIGRATIONS}")
    return {name: depends_on(_git("show", f"{tree}:{MIGRATIONS}/{name}.py")) for name in names}


def main() -> int:
    parser = argparse.ArgumentParser(description="Check what a merge into main would leave.")
    parser.add_argument("branch", nargs="?", default="HEAD")
    parser.add_argument("--base", default="main", help="the branch on origin to merge into (main)")
    args = parser.parse_args()
    try:
        _git("fetch", "--quiet", "origin", f"+refs/heads/{args.base}:refs/remotes/origin/{args.base}")
        base = _git("rev-parse", f"refs/remotes/origin/{args.base}").strip()
        branch = _git("rev-parse", "--verify", f"{args.branch}^{{commit}}").strip()
        migrations = merged(branch, base)
    except CannotTell as e:
        print(f"Can't tell: {e}", file=sys.stderr)
        return 1
    what = f"{args.branch} ({branch[:8]}) into {args.base} ({base[:8]})"
    if said := wrong(migrations):
        print(f"Don't merge {what}:", *said, sep="\n  ", file=sys.stderr)
        return 1
    print(f"The migrations are in order after merging {what}; the last is {max(migrations)}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
