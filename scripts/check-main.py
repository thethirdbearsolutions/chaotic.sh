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
main the later.

A red stops everybody, so when `just ci` fails, the last main that was green
runs here too, which takes about as long again. Red is recorded if that one
does better. If it doesn't, this machine can't tell whether main is broken,
and nothing is recorded. What fails only now and then, such as a download,
can still be recorded as main's: run it again. Nobody has tried this on a Mac.
"""
from __future__ import annotations

import argparse
import contextlib
import os
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import NamedTuple

import main_state

# What `just ci` runs that a machine may not have, and where it comes from.
NEEDED = {
    "just": "uv tool install rust-just", "uv": "https://docs.astral.sh/uv", "npm": "Node.js 22",
    "curl": "apt-get install curl", "sqlite3": "apt-get install sqlite3",
    "java": "apt-get install default-jre-headless", "keytool": "comes with java"}

# What a run may inherit: where things are and how to reach the network. The
# rest of a shell's settings stay out: PYTHONUNBUFFERED=1 in ours hid a bug
# that stopped a release.
KEPT = re.compile(
    r"PATH|HOME|USER|LOGNAME|SHELL|TERM|LANG|LC_\w+|TZ|TMPDIR|JAVA_HOME|JAVA_TOOL_OPTIONS|PLAYWRIGHT_BROWSERS_PATH"
    r"|UV_NATIVE_TLS|(\w+_)?(PROXY|CERTS?|CERT_FILE|CERT_DIR|CA_CERTS|CA_BUNDLE|CAINFO)"
    r"|\w+_(CACHE_DIR|CACHE_HOME|INDEX_URL|DOWNLOAD_HOST|REGISTRY|USERCONFIG)", re.IGNORECASE)
# Nor this machine's git settings: with a name and email in them, a test that
# needs one passes here and fails on GitHub (CHT-2776).
SET = {"GIT_CONFIG_GLOBAL": os.devnull, "GIT_CONFIG_NOSYSTEM": "1",
       # nor an address made up from its host name
       "GIT_CONFIG_COUNT": "1", "GIT_CONFIG_KEY_0": "user.useConfigOnly", "GIT_CONFIG_VALUE_0": "true"}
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


class Attempt(NamedTuple):
    """One `just ci`."""
    commit: str
    code: int
    log: str
    justfile: str
    minutes: float

    @property
    def error(self) -> str:
        """What `just` says about the step that failed."""
        return (re.findall(r"^error: .*recipe.*$", self.log, re.MULTILINE | re.IGNORECASE) or [""])[-1]

    @property
    def step(self) -> str:
        """The step that failed, as the justfile has it; line numbers differ between commits."""
        line, lines = re.search(r" on line (\d+)", self.error), self.justfile.splitlines()
        return lines[int(line[1]) - 1].strip() if line and int(line[1]) <= len(lines) else ""

    @property
    def tests(self) -> dict[str, str]:
        """The tests that failed: what tells one from another, and what may
        be published. That is never the assertion's text, what a test was
        given, or a path on this machine."""
        lines = re.findall(r"^(?:FAILED|ERROR) \w[^\s\[]*\.py[^\s\[]*(?:\[.*?\](?= - |$))?|^ FAIL  .+$|^FAIL .+$",
                           self.log, re.MULTILINE)
        tests = {}
        for line in lines:
            said = re.sub(r" /.*/", " ", line.strip())
            if said.startswith("FAIL "):
                # A speed budget and the coverage say by how much they were missed: never the same twice.
                tests[re.sub(r"\d[\d.]*", "#", said)] = said
            else:  # each run has a checkout of its own
                tests[re.sub(r"check-main-\w+", "", line)] = said.partition("[")[0]
        return tests

    def __str__(self) -> str:
        """What failed, for whoever runs this."""
        return "\n  ".join([self.error or "\n  ".join(self.log.splitlines()[-5:]), *list(self.tests.values())[:20]])


def is_main(ran: Attempt, green: Attempt) -> bool:
    """Whether main is shown to be broken, by how the last green one did on
    the same machine."""
    if green.code == 0:
        return True
    if ran.step != green.step:  # `just` prints each step as it starts: did it get past this one?
        return bool(ran.step) and ran.step in green.log.splitlines()
    return bool(green.tests) and not ran.tests.keys() <= green.tests.keys()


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
            env={k: v for k, v in os.environ.items() if KEPT.fullmatch(k)} | SET, start_new_session=True,
            # Under nohup this ignores a hangup, and tests that send one would too (CHT-2725).
            preexec_fn=lambda: [signal.signal(signum, signal.SIG_DFL) for signum in ASKED_TO_STOP])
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


def attempt(commit: str = "main") -> Attempt:
    """`just ci` on ``commit``, in a clone of its own that is gone afterwards."""
    place = Path(tempfile.mkdtemp(prefix="check-main-"))
    checkout, log = place / "checkout", place / "log.txt"
    heeded = {signum: signal.getsignal(signum) for signum in ASKED_TO_STOP}
    try:
        main_state.git("clone", "--quiet", "--branch", "main", main_state.origin(), str(checkout))
        main_state.git("checkout", "--quiet", "--detach", commit, cwd=checkout)
        commit = main_state.git("rev-parse", "HEAD", cwd=checkout)
        justfile = checkout / "justfile"
        steps = justfile.read_text() if justfile.exists() else ""
        print(f"Running `just ci` on main at {commit[:8]}. Its output: {log}", flush=True)
        began = time.monotonic()
        code = _everything(checkout, log)
        minutes = (time.monotonic() - began) / 60
    finally:
        _not_now()
        shutil.rmtree(checkout, ignore_errors=True)
        if checkout.exists():
            print(f"Could not remove all of {checkout}", file=sys.stderr)
        for signum, handler in heeded.items():
            signal.signal(signum, handler)
    if code < 0 or code in STOPPED:
        sys.exit("It was stopped, so nothing is recorded.")
    return Attempt(commit, code, re.sub(r"\x1b\[[\d;]*m", "", log.read_text(errors="replace")), steps, minutes)


def _missing(name: str) -> bool:
    if shutil.which(name) is None:
        return True
    # A Mac without Java has a `java` that only says so.
    return name == "java" and subprocess.run([name, "-version"], capture_output=True).returncode != 0


def _last_green() -> main_state.Run | None:
    return main_state.last_run(main_state.fetch("main"), green=True)


def run() -> int:
    missing = [f"{name} ({source})" for name, source in NEEDED.items() if _missing(name)]
    if missing:
        sys.exit(f"Main can't be checked here, so nothing is recorded. This needs: {', '.join(missing)}.")
    _last_green()  # a clone that can't say should say so now
    ran = attempt()
    found = [f"Took {ran.minutes:.0f} minutes."]
    if ran.code:
        tests = ran.tests
        print(f"It failed:\n  {ran}", flush=True)
        green = None
        try:
            before = _last_green()
            if before and before.commit != ran.commit:
                print("Is it main, or this machine? The last green one now runs here too, about as long again.",
                      flush=True)
                green = attempt(before.commit)
        except (SystemExit, KeyboardInterrupt, subprocess.CalledProcessError) as e:
            why = f"git {e.cmd[1]} failed" if isinstance(e, subprocess.CalledProcessError) else "it was stopped"
            sys.exit(f"Main at {ran.commit[:8]} failed here, and that is not recorded: the last green one "
                     f"didn't get to its end ({why}), so this can't tell whether main is broken.")
        if green:
            if not is_main(ran, green):
                print(f"That one failed too:\n  {green}\nSo this machine can't tell whether main is broken, and "
                      "nothing is recorded. Steps after the one that failed were not tried. Try another machine.")
                return 1
            found.append(f"The last green one, {green.commit[:8]}, does better on the same machine.")
            if ran.step == green.step:
                tests = {name: said for name, said in tests.items() if name not in green.tests}
            with contextlib.suppress(subprocess.CalledProcessError):  # recording it tries for longer
                before = _last_green()  # somebody may have finished meanwhile
        if before and before.commit == ran.commit:
            print(f"But the same commit passed {before.when}, so it stays green and nothing is recorded.")
            return 1
        if not before:
            found.append("There was no green one to compare with.")
        found += [line[:200] for line in [ran.error, *dict.fromkeys(tests.values())][:20] if line]
    said = "\n".join([f"{'red' if ran.code else 'green'} {ran.commit}", "", *found])
    print(said, flush=True)
    try:
        recorded = main_state.add(main_state.RUNS, said)
    except KeyboardInterrupt:
        sys.exit("Stopped while recording that. `just check-main --last` says whether it got there.")
    if not recorded:
        sys.exit(f"That result could not be recorded: nobody else can see it. Is {main_state.RUNS} on origin writable?")
    return 1 if ran.code else 0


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
