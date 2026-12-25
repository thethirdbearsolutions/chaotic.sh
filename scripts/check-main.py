#!/usr/bin/env python3
"""A full run on main, written down where everybody can read it (CHT-2703).

A change is tested by itself and then merged into a main that has moved, so
main can break with every change in it green. This runs `just ci` on what
main is now, in a fresh checkout, and records green or red with the commit.

    just check-main           # about 15 minutes on four cores
    just check-main --last    # the last result, and what was merged since

The results are the commits of the branch `main-runs`, newest first: empty
ones, so no workflow starts for them. A run that was stopped records
nothing. The newest result counts, so a red that wasn't main's fault is
mended by running again.
"""
from __future__ import annotations

import argparse
import os
import re
import subprocess
import sys
import tempfile
import time
from pathlib import Path

RESULTS = "main-runs"
# What a run may inherit: where things are and how to reach the network. The
# rest of a shell's settings stay out: PYTHONUNBUFFERED=1 in ours hid a bug
# that stopped a release.
KEPT = re.compile(
    r"PATH|HOME|USER|LOGNAME|SHELL|TERM|LANG|LC_\w+|TZ|TMPDIR|JAVA_HOME|JAVA_TOOL_OPTIONS|PLAYWRIGHT_BROWSERS_PATH"
    r"|(\w+_)?(PROXY|CERTS?|CERT_FILE|CERT_DIR|CA_CERTS|CA_BUNDLE|CAINFO)", re.IGNORECASE)


def _git(*args: str, **kwargs) -> str:
    return subprocess.run(
        ["git", *args], check=True, stdout=subprocess.PIPE, encoding="utf-8", errors="replace", **kwargs).stdout.strip()


def _fetch(branch: str) -> str | None:
    """The commit ``branch`` is at on origin; None if there is no such branch."""
    if not _git("ls-remote", "origin", f"refs/heads/{branch}"):
        return None
    _git("fetch", "--quiet", "origin", f"+refs/heads/{branch}:refs/remotes/origin/{branch}")
    return _git("rev-parse", f"refs/remotes/origin/{branch}")


def record(commit: str, green: bool, took: str, failed: list[str]) -> None:
    """Add a result to the branch, after any that others added meanwhile."""
    said = "\n".join([f"{'green' if green else 'red'} {commit}", "", f"Took {took}.", *failed])
    for _ in range(5):
        before = _fetch(RESULTS)
        result = _git("commit-tree", _git("mktree", input=""), *(["-p", before] if before else []), input=said)
        pushed = subprocess.run(["git", "push", "--quiet", "origin", f"{result}:refs/heads/{RESULTS}"])
        if pushed.returncode == 0:
            return
    raise SystemExit(f"Could not push the result to {RESULTS}. It was:\n{said}")


def last() -> int:
    """Say what the last run found. Exit 0 only if it was green."""
    main, results = _fetch("main"), _fetch(RESULTS)
    if not results:
        print("No run on main has been recorded.")
        return 1
    said = _git("log", "-1", "--format=%s%n%cr%n%b", results).splitlines()
    result, commit = said[0].split()
    since = _git("rev-list", "--count", "--first-parent", f"{commit}..{main}")
    print(f"{result}: main at {commit[:8]}, {said[1]}. Merged since: {since}.", *said[2:], sep="\n")
    return 0 if result == "green" else 1


def failures(log: str) -> list[str]:
    """The step that failed, and the names of the tests that did."""
    step = re.findall(r"^error: .*recipe.*$", log, re.MULTILINE | re.IGNORECASE)
    tests = re.findall(r"^(?:FAILED|ERROR) \S+::\S+|^ FAIL  .+$", log, re.MULTILINE)
    return [line.strip()[:200] for line in [*step[:1], *dict.fromkeys(tests)][:20]]


def run() -> int:
    commit = _fetch("main")
    place = Path(tempfile.mkdtemp(prefix="check-main-"))
    checkout, log = place / "checkout", place / "log.txt"
    print(f"Running `just ci` on main at {commit[:8]}. Its output: {log}", flush=True)
    _git("worktree", "add", "--quiet", "--detach", str(checkout), commit)
    began = time.monotonic()
    try:
        with log.open("w") as out:
            code = subprocess.run(
                ["just", "ci"], cwd=checkout, stdout=out, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL,
                env={k: v for k, v in os.environ.items() if KEPT.fullmatch(k)}).returncode
    finally:
        _git("worktree", "remove", "--force", str(checkout))
    if code < 0:
        raise SystemExit("It was stopped, so nothing is recorded.")
    record(commit, code == 0, f"{(time.monotonic() - began) / 60:.0f} minutes",
           [] if code == 0 else failures(re.sub(r"\x1b\[[\d;]*m", "", log.read_text(errors="replace"))))
    return last()


def main() -> int:
    parser = argparse.ArgumentParser(description="Run everything on main and record the result.")
    parser.add_argument("--last", action="store_true", help="only say what the last run found")
    return last() if parser.parse_args().last else run()


if __name__ == "__main__":
    try:
        sys.exit(main())
    except subprocess.CalledProcessError as e:
        sys.exit(f"{' '.join(e.cmd[:3])} failed.")
    except KeyboardInterrupt:
        sys.exit("Stopped, so nothing is recorded.")
