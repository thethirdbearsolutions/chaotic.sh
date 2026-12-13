"""Running `oxyde` from tests the way operators run it (CHT-1420,
CHT-1473).

`oxyde migrate` in a project directory: Oxyde's CLI entry point
(`oxyde.cli.app`, what the `oxyde` console script calls), with that
directory as the working directory, so it loads that directory's
oxyde_config.py and nothing else of Chaotic's. The one difference from
the console script: the process ends with `os._exit` once the command
has returned. The CLI's native runtime sometimes aborts while the
interpreter is being torn down (exit -6, CHT-1525), after the command
has finished and printed its result, which would make every test that
expects success flaky. Tests of a failing command can use the console
script itself (`OXYDE`), since any non-zero exit fails them correctly.
"""
import os
import subprocess
import sys
from pathlib import Path

OXYDE = Path(sys.executable).parent / "oxyde"

_ENTRY = """
import os, sys, traceback
sys.argv[0] = "oxyde"
try:
    from oxyde.cli import app
    app()
    code = 0
except SystemExit as exit_:
    code = exit_.code if isinstance(exit_.code, int) else (0 if exit_.code is None else 1)
except BaseException:
    traceback.print_exc()
    code = 1
sys.stdout.flush()
sys.stderr.flush()
os._exit(code)
"""


def run_oxyde(project: Path, *args: str, database: Path | None = None) -> subprocess.CompletedProcess:
    """`oxyde <args>` in `project`; with `database`, DATABASE_URL points
    at it (backend/oxyde_config.py honours it)."""
    env = dict(os.environ)
    if database is not None:
        env["DATABASE_URL"] = f"sqlite:///{database}"
    return subprocess.run(
        [sys.executable, "-c", _ENTRY, *args], cwd=project, capture_output=True, text=True, timeout=300,
        stdin=subprocess.DEVNULL, env=env,
    )
