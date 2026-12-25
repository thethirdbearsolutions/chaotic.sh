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

import main_state

# What a run may inherit: where things are and how to reach the network. The
# rest of a shell's settings stay out: PYTHONUNBUFFERED=1 in ours hid a bug
# that stopped a release.
KEPT = re.compile(
    r"PATH|HOME|USER|LOGNAME|SHELL|TERM|LANG|LC_\w+|TZ|TMPDIR|JAVA_HOME|JAVA_TOOL_OPTIONS|PLAYWRIGHT_BROWSERS_PATH"
    r"|UV_NATIVE_TLS|(\w+_)?(PROXY|CERTS?|CERT_FILE|CERT_DIR|CA_CERTS|CA_BUNDLE|CAINFO)"
    r"|\w+_(CACHE_DIR|CACHE_HOME|INDEX_URL|DOWNLOAD_HOST|REGISTRY|USERCONFIG)", re.IGNORECASE)
# `just` reports a step that a signal ended as 128 and its number. A crash
# (SIGSEGV, SIGABRT) is a result; being told to stop is not.
ASKED_TO_STOP = (signal.SIGINT, signal.SIGTERM, signal.SIGHUP)
STOPPED = {128 + n for n in (*ASKED_TO_STOP, signal.SIGKILL)}


def last() -> int:
    """Say what the run on the newest main found. Exit 0 only if it was green."""
    found = main_state.last_run(main_state.fetch("main"))
    if not found:
        print("No run of a commit in this main has been recorded.")
        return 1
    print(found, found.detail, sep="\n")
    return 0 if found.green else 1


def failures(log: str) -> list[str]:
    """The step that failed, and the names of the tests that did."""
    step = re.findall(r"^error: .*recipe.*$", log, re.MULTILINE | re.IGNORECASE)
    # Never the assertion's text, what a test was given, or a path on this machine.
    tests = re.findall(r"^(?:FAILED|ERROR) \w[^\s\[]*\.py[^\s\[]*|^ FAIL  .+$|^FAIL .+$", log, re.MULTILINE)
    tests = [re.sub(r" /.*/", " ", line.strip()) for line in tests]
    return [line[:200] for line in [*step[-1:], *dict.fromkeys(tests)][:20]]


def _not_now() -> None:
    """From here a stop is ignored: a second one must not cut the clean-up
    short, and a first one after `just ci` has ended comes too late to matter."""
    for signum in ASKED_TO_STOP:
        signal.signal(signum, signal.SIG_IGN)


def _everything(checkout: Path, log: Path) -> int:
    """`just ci`; whatever it started is gone when this returns, and
    signals are ignored from then until `run` has cleaned up."""
    with log.open("w") as out:
        ci = subprocess.Popen(
            ["just", "ci"], cwd=checkout, stdout=out, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL,
            env={k: v for k, v in os.environ.items() if KEPT.fullmatch(k)}, start_new_session=True)
        try:
            return ci.wait()
        finally:
            _not_now()
            for signum, wait in ((signal.SIGTERM, 3), (signal.SIGKILL, 0)):
                try:
                    os.killpg(ci.pid, signum)
                except (ProcessLookupError, PermissionError):  # macOS says the latter of an ended one
                    break
                time.sleep(wait)
            ci.wait()


def run() -> int:
    if shutil.which("just") is None:
        sys.exit("This needs `just` on the PATH.")
    place = Path(tempfile.mkdtemp(prefix="check-main-"))
    checkout, log = place / "checkout", place / "log.txt"
    heeded = {signum: signal.getsignal(signum) for signum in ASKED_TO_STOP}
    try:
        main_state.git("clone", "--quiet", "--branch", "main", main_state.origin(), str(checkout))
        commit = main_state.git("rev-parse", "HEAD", cwd=checkout)
        print(f"Running `just ci` on main at {commit[:8]}. Its output: {log}", flush=True)
        began = time.monotonic()
        code = _everything(checkout, log)
        took = (time.monotonic() - began) / 60
    finally:
        _not_now()
        shutil.rmtree(checkout, ignore_errors=True)
        if checkout.exists():
            print(f"Could not remove all of {checkout}", file=sys.stderr)
        for signum, handler in heeded.items():
            signal.signal(signum, handler)
    if code < 0 or code in STOPPED:
        sys.exit("It was stopped, so nothing is recorded.")
    failed = [] if code == 0 else failures(re.sub(r"\x1b\[[\d;]*m", "", log.read_text(errors="replace")))
    said = "\n".join([f"{'red' if code else 'green'} {commit}", "", f"Took {took:.0f} minutes.", *failed])
    print(said, flush=True)
    try:
        recorded = main_state.add(main_state.RUNS, said)
    except KeyboardInterrupt:
        sys.exit("Stopped while recording that. `just check-main --last` says whether it got there.")
    if not recorded:
        sys.exit(f"That result could not be recorded: nobody else can see it. Is {main_state.RUNS} on origin writable?")
    return 1 if code else 0


def _stop(*_) -> None:
    _not_now()
    raise KeyboardInterrupt


def main() -> int:
    parser = argparse.ArgumentParser(description="Run everything on main and record the result.")
    parser.add_argument("--last", action="store_true", help="only say what the last run found")
    args = parser.parse_args()
    for signum in ASKED_TO_STOP:
        if signal.getsignal(signum) != signal.SIG_IGN:  # nohup: go on without the terminal
            signal.signal(signum, _stop)
    return last() if args.last else run()


if __name__ == "__main__":
    try:
        sys.exit(main())
    except main_state.Shallow as e:
        sys.exit(str(e))
    except subprocess.CalledProcessError as e:
        sys.exit(f"git {e.cmd[1]} failed.")
    except KeyboardInterrupt:
        sys.exit("Stopped, so nothing is recorded.")
