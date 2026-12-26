"""What everybody needs to know about main before merging into it: what its
last full run found (CHT-2703), and whether it is held (CHT-2702).

Each is a branch on origin whose commits are the entries, newest first.
They are empty commits, so no workflow starts for them, and anybody who can
push can add one.
"""
from __future__ import annotations

import os
import re
import subprocess
import time
from datetime import datetime, timedelta, timezone
from typing import NamedTuple

RUNS = "main-runs"
HOLDS = "main-holds"
# Not the user's: the branches are public, and git makes an address up from
# the machine's name for somebody who has set none.
AUTHOR = {f"GIT_{who}_{what}": value for who in ("AUTHOR", "COMMITTER")
          for what, value in (("NAME", "check-main"), ("EMAIL", "check-main@invalid"))} | {"TZ": "UTC"}


def git(*args: str, **kwargs) -> str:
    return subprocess.run(
        ["git", *args], check=True, stdout=subprocess.PIPE, encoding="utf-8", errors="replace", **kwargs).stdout.strip()


def origin() -> str:
    return git("remote", "get-url", "origin")


def fetch(branch: str) -> str | None:
    """The commit ``branch`` is at on origin; None if there is no such branch."""
    if not git("ls-remote", "origin", f"refs/heads/{branch}"):
        return None
    git("fetch", "--quiet", "origin", f"+refs/heads/{branch}:refs/remotes/origin/{branch}")
    return git("rev-parse", f"refs/remotes/origin/{branch}")


def add(branch: str, said: str) -> bool:
    """Add an entry to ``branch``, after any that others added meanwhile."""
    for wait in (1, 5, 20, 0):
        try:
            before = fetch(branch)
            entry = git("commit-tree", git("mktree", input=""), *(["-p", before] if before else []),
                        input=said, env={**os.environ, **AUTHOR})
            git("push", "--quiet", origin(), f"{entry}:refs/heads/{branch}")
            return True
        except subprocess.CalledProcessError:
            time.sleep(wait)
    return False


def _entries(branch: str) -> list[tuple[str, str, str]]:
    """The last fifty: subject, how long ago, and the rest."""
    at = fetch(branch)
    entries = git("log", "-50", "-z", "--format=%s%n%cr%n%b", at).split("\0") if at else []
    return [tuple(part.strip() for part in (entry + "\n\n").split("\n", 2)) for entry in entries]


class Shallow(Exception):
    """This clone hasn't the history to say which main was run."""


class Run(NamedTuple):
    green: bool
    commit: str
    when: str
    since: int  # merges into main after it
    detail: str

    def __str__(self) -> str:
        colour = "green" if self.green else "red"
        return f"{colour}: main at {self.commit[:8]}, {self.when}. Merged since: {self.since}."


def last_run(main: str, green: bool = False) -> Run | None:
    """The run of the newest commit in ``main`` that has one; or, with
    ``green``, of the newest whose result is green."""
    found: dict[str, tuple[str, str, str]] = {}  # the latest result for each commit
    for subject, when, detail in _entries(RUNS):
        if re.fullmatch(r"(green|red) [0-9a-f]{40}", subject):
            colour, commit = subject.split()
            found.setdefault(commit, (colour, when, detail))
    # Newest first. One that isn't there was rewritten.
    for since, commit in enumerate(git("rev-list", "--first-parent", main).split()):
        if commit in found and (not green or found[commit][0] == "green"):
            colour, when, detail = found[commit]
            return Run(colour == "green", commit, when, since, detail)
    if any(not green or colour == "green" for colour, *_ in found.values()) and git("rev-parse", "--is-shallow-repository") == "true":
        raise Shallow("this clone is shallow, so it can't say what the last run on main found: git fetch --unshallow")
    return None


class Hold(NamedTuple):
    until: datetime
    when: str
    why: str

    def __str__(self) -> str:
        return (f"main is held until {self.until:%H:%M} UTC on {self.until:%d %B} (said {self.when}): {self.why}\n"
                "Before going past it, ask on the ticket it names.")


def hold(why: str, hours: float) -> bool:
    """Hold main, or go on holding it."""
    until = datetime.now(timezone.utc) + timedelta(hours=hours)
    return add(HOLDS, f"held until {until:%Y-%m-%dT%H:%M:%SZ}\n\n{why}")


def held() -> Hold | None:
    """The hold on main, if there is one."""
    for subject, when, why in _entries(HOLDS):
        if subject == "lifted":
            return None
        if found := re.fullmatch(r"held until (\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)Z", subject):
            try:
                until = datetime.fromisoformat(found[1]).replace(tzinfo=timezone.utc)
            except ValueError:  # no such day; one bad entry must not stop everybody
                continue
            if until > datetime.now(timezone.utc):
                return Hold(until, when, why)
    return None
