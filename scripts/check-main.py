#!/usr/bin/env python3
"""A full run on main, written down where everybody can read it (CHT-2703).

A change is tested by itself and then merged into a main that has moved, so
main can break with every change in it green. This runs `just ci` on what
main is now, in a clone of its own, and records green or red with the commit.

    just check-main           # about 15 minutes on four cores
    just check-main --last    # the last result, and what was merged since

The results are the commits of the branch `main-runs`: empty ones, so no
workflow starts for them. A run that was stopped records nothing. The
result that counts is the one for the newest main, and of two for the same
main the later: a red that wasn't main's fault is mended by running again.
"""
from __future__ import annotations

import argparse
import os
import re
import shutil
import signal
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
    r"|UV_NATIVE_TLS|(\w+_)?(PROXY|CERTS?|CERT_FILE|CERT_DIR|CA_CERTS|CA_BUNDLE|CAINFO)"
    r"|\w+_(CACHE_DIR|CACHE_HOME|INDEX_URL|DOWNLOAD_HOST|REGISTRY|USERCONFIG)", re.IGNORECASE)
# `just` reports a step that a signal ended as 128 and its number. A crash
# (SIGSEGV, SIGABRT) is a result; being told to stop is not.
STOPPED = {128 + n for n in (signal.SIGHUP, signal.SIGINT, signal.SIGKILL, signal.SIGTERM)}
# Not the user's: the branch is public, and git makes an address up from the
# machine's name for somebody who has set none.
AUTHOR = {f"GIT_{who}_{what}": value for who in ("AUTHOR", "COMMITTER")
          for what, value in (("NAME", "check-main"), ("EMAIL", "check-main@invalid"))} | {"TZ": "UTC"}


def _git(*args: str, **kwargs) -> str:
    return subprocess.run(
        ["git", *args], check=True, stdout=subprocess.PIPE, encoding="utf-8", errors="replace", **kwargs).stdout.strip()


def _origin() -> str:
    return _git("remote", "get-url", "origin")


def _fetch(branch: str) -> str | None:
    """The commit ``branch`` is at on origin; None if there is no such branch."""
    if not _git("ls-remote", "origin", f"refs/heads/{branch}"):
        return None
    _git("fetch", "--quiet", "origin", f"+refs/heads/{branch}:refs/remotes/origin/{branch}")
    return _git("rev-parse", f"refs/remotes/origin/{branch}")


def record(said: str) -> bool:
    """Add a result to the branch, after any that others added meanwhile."""
    for wait in (1, 5, 20, 0):
        try:
            before = _fetch(RESULTS)
            result = _git("commit-tree", _git("mktree", input=""), *(["-p", before] if before else []),
                          input=said, env={**os.environ, **AUTHOR})
            _git("push", "--quiet", _origin(), f"{result}:refs/heads/{RESULTS}")
            return True
        except subprocess.CalledProcessError:
            time.sleep(wait)
    return False


def last() -> int:
    """Say what the run on the newest main found. Exit 0 only if it was green."""
    main, results = _fetch("main"), _fetch(RESULTS)
    found: dict[str, tuple[str, str, str]] = {}  # the latest result for each commit
    for entry in _git("log", "-50", "-z", "--format=%s%n%cr%n%b", results).split("\0") if results else []:
        subject, when, detail = (entry + "\n\n").split("\n", 2)
        if re.fullmatch(r"(green|red) [0-9a-f]{40}", subject):
            result, commit = subject.split()
            found.setdefault(commit, (result, when, detail.strip()))
    # Newest main first. One that isn't there was rewritten, or this clone is shallow.
    for since, commit in enumerate(_git("rev-list", "--first-parent", main).split()):
        if commit in found:
            result, when, detail = found[commit]
            print(f"{result}: main at {commit[:8]}, {when}. Merged since: {since}.", detail, sep="\n")
            return 0 if result == "green" else 1
    print("No run on main has been recorded." if not found else "No recorded run is of a commit in this main.")
    return 1


def failures(log: str) -> list[str]:
    """The step that failed, and the names of the tests that did."""
    step = re.findall(r"^error: .*recipe.*$", log, re.MULTILINE | re.IGNORECASE)
    # Never the assertion's text, what a test was given, or a path on this machine.
    tests = re.findall(r"^(?:FAILED|ERROR) \w[^\s\[]*\.py[^\s\[]*|^ FAIL  .+$|^FAIL .+$", log, re.MULTILINE)
    tests = [re.sub(r" /.*/", " ", line.strip()) for line in tests]
    return [line[:200] for line in [*step[-1:], *dict.fromkeys(tests)][:20]]


def _everything(checkout: Path, log: Path) -> int:
    """`just ci`; whatever it started is gone when this returns."""
    with log.open("w") as out:
        ci = subprocess.Popen(
            ["just", "ci"], cwd=checkout, stdout=out, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL,
            env={k: v for k, v in os.environ.items() if KEPT.fullmatch(k)}, start_new_session=True)
        try:
            return ci.wait()
        finally:
            # A second Ctrl-C must not cut this short.
            before = {s: signal.signal(s, signal.SIG_IGN) for s in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP)}
            for signum, wait in ((signal.SIGTERM, 3), (signal.SIGKILL, 0)):
                try:
                    os.killpg(ci.pid, signum)
                except (ProcessLookupError, PermissionError):  # macOS says the latter of an ended one
                    break
                time.sleep(wait)
            ci.wait()
            for s, handler in before.items():
                signal.signal(s, handler)


def run() -> int:
    if shutil.which("just") is None:
        sys.exit("This needs `just` on the PATH.")
    place = Path(tempfile.mkdtemp(prefix="check-main-"))
    checkout, log = place / "checkout", place / "log.txt"
    try:
        _git("clone", "--quiet", "--branch", "main", _origin(), str(checkout))
        commit = _git("rev-parse", "HEAD", cwd=checkout)
        print(f"Running `just ci` on main at {commit[:8]}. Its output: {log}", flush=True)
        began = time.monotonic()
        code = _everything(checkout, log)
        took = (time.monotonic() - began) / 60
    finally:
        shutil.rmtree(checkout, ignore_errors=True)
        if checkout.exists():
            print(f"Could not remove all of {checkout}", file=sys.stderr)
    if code < 0 or code in STOPPED:
        sys.exit("It was stopped, so nothing is recorded.")
    failed = [] if code == 0 else failures(re.sub(r"\x1b\[[\d;]*m", "", log.read_text(errors="replace")))
    said = "\n".join([f"{'red' if code else 'green'} {commit}", "", f"Took {took:.0f} minutes.", *failed])
    print(said, flush=True)
    try:
        recorded = record(said)
    except KeyboardInterrupt:
        sys.exit("Stopped while recording that. `just check-main --last` says whether it got there.")
    if not recorded:
        sys.exit(f"That result could not be recorded: nobody else can see it. Is {RESULTS} on origin writable?")
    return 1 if code else 0


def _stop(*_) -> None:
    raise KeyboardInterrupt


def main() -> int:
    parser = argparse.ArgumentParser(description="Run everything on main and record the result.")
    parser.add_argument("--last", action="store_true", help="only say what the last run found")
    args = parser.parse_args()
    signal.signal(signal.SIGTERM, _stop)
    if signal.getsignal(signal.SIGHUP) != signal.SIG_IGN:  # nohup: go on without the terminal
        signal.signal(signal.SIGHUP, _stop)
    return last() if args.last else run()


if __name__ == "__main__":
    try:
        sys.exit(main())
    except subprocess.CalledProcessError as e:
        sys.exit(f"git {e.cmd[1]} failed.")
    except KeyboardInterrupt:
        sys.exit("Stopped, so nothing is recorded.")
