"""Local fixes to the Oxyde ORM: its migration machinery, mostly.

Oxyde is an installed package, not vendored, so a bug in it that Chaotic
cannot wait out is fixed here by replacing one function or method at
import time. One module per fix, each with an idempotent `apply()` and a
docstring naming its ticket; `apply()` below runs every module in this
package, so adding a fix is adding a file.

Applied from `app/__init__.py`, so every process that imports Chaotic's
backend runs with them: the server (`bootstrap_if_empty()` at startup),
the test harness, and `oxyde migrate` (as run by `just migrate` and
`chaotic system install|upgrade`), whose config module `oxyde_config.py`
imports `app` for this reason, and stops `oxyde migrate` with the real
error if they cannot be applied. Each fix has a test in
`backend/tests/test_oxyde_fixes_*.py` that fails when an Oxyde upgrade
fixes the bug upstream or changes the code the fix replaces, so the fix
is removed or re-ported rather than left to drift.
"""
import importlib
import pkgutil

_done: set[str] = set()


def apply() -> None:
    """Apply every fix in this package that has not been applied yet.
    Each is marked done as soon as its own `apply()` returns, so a failure
    in one leaves the others recorded and is raised (not retried here).
    Modules whose names start with `_` are helpers, not fixes."""
    for info in sorted(pkgutil.iter_modules(__path__), key=lambda m: m.name):
        if info.name.startswith("_") or info.name in _done:
            continue
        importlib.import_module(f"{__name__}.{info.name}").apply()
        _done.add(info.name)
