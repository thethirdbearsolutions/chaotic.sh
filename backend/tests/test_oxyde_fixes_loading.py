"""How app/oxyde_fixes is loaded (CHT-1420, CHT-1473): by `oxyde migrate`
through oxyde_config.py, loudly when it cannot be, and each fix once."""
import importlib
import os
import shutil
import subprocess
import sys
import types
from pathlib import Path

import pytest

import app.oxyde_fixes as oxyde_fixes

from .oxyde_cli import OXYDE, run_oxyde

BACKEND = Path(__file__).resolve().parents[1]


def _project(tmp_path: Path, broken: bool = False) -> Path:
    """A copy of backend's oxyde_config.py and app/ (the copy wins: Oxyde
    puts the working directory first on sys.path), with no migrations."""
    project = tmp_path / "project"
    project.mkdir()
    shutil.copy(BACKEND / "oxyde_config.py", project)
    shutil.copytree(BACKEND / "app", project / "app", ignore=shutil.ignore_patterns("__pycache__"))
    (project / "migrations").mkdir()
    if broken:
        (project / "app" / "oxyde_fixes" / "zz_broken.py").write_text(
            "from oxyde.migrations.context import MigrationContext\n"
            "_gone = MigrationContext._renamed_by_an_oxyde_upgrade\n\n\ndef apply():\n    pass\n"
        )
    return project


def test_oxyde_migrate_stops_with_the_real_error_when_a_fix_cannot_be_applied(tmp_path):
    """Not "No oxyde_config.py found", which Oxyde prints for any
    exception from the config module (PR #651 review, I6). The console
    script itself, as operators run it."""
    project = _project(tmp_path, broken=True)
    result = subprocess.run(
        [str(OXYDE), "migrate"], cwd=project, capture_output=True, text=True, timeout=120,
        env={**os.environ, "DATABASE_URL": f"sqlite:///{tmp_path / 'x.db'}"},
    )
    assert result.returncode == 1, result.stdout + result.stderr
    assert "_renamed_by_an_oxyde_upgrade" in result.stderr
    assert "could not apply Chaotic's fixes to Oxyde" in result.stderr
    assert "No oxyde_config.py found" not in result.stdout
    assert "Applying migrations" not in result.stdout


def test_oxyde_migrate_runs_with_the_fixes_from_the_real_config(tmp_path):
    project = _project(tmp_path)
    result = run_oxyde(project, "migrate", database=tmp_path / "x.db")
    assert result.returncode == 0, result.stdout + result.stderr
    assert "No pending migrations" in result.stdout


def test_each_fix_is_applied_once_and_helpers_are_skipped(monkeypatch):
    calls = []
    fake = types.ModuleType("app.oxyde_fixes.fake_fix")
    fake.apply = lambda: calls.append("fix")

    class Info:
        def __init__(self, name):
            self.name = name

    monkeypatch.setattr(oxyde_fixes.pkgutil, "iter_modules", lambda path: [Info("fake_fix"), Info("_helper")])
    monkeypatch.setitem(sys.modules, "app.oxyde_fixes.fake_fix", fake)
    monkeypatch.setattr(oxyde_fixes, "_done", set())
    imported = []
    real_import = importlib.import_module
    monkeypatch.setattr(oxyde_fixes.importlib, "import_module", lambda name: imported.append(name) or real_import(name))

    oxyde_fixes.apply()
    oxyde_fixes.apply()

    assert calls == ["fix"]
    assert imported == ["app.oxyde_fixes.fake_fix"]


def test_a_failing_fix_is_raised_and_the_ones_before_it_stay_done(monkeypatch):
    class Info:
        def __init__(self, name):
            self.name = name

    good, bad = types.ModuleType("app.oxyde_fixes.a_good"), types.ModuleType("app.oxyde_fixes.b_bad")
    good.apply = lambda: None

    def explode():
        raise RuntimeError("cannot patch")

    bad.apply = explode
    monkeypatch.setattr(oxyde_fixes.pkgutil, "iter_modules", lambda path: [Info("a_good"), Info("b_bad")])
    monkeypatch.setitem(sys.modules, "app.oxyde_fixes.a_good", good)
    monkeypatch.setitem(sys.modules, "app.oxyde_fixes.b_bad", bad)
    monkeypatch.setattr(oxyde_fixes, "_done", set())

    with pytest.raises(RuntimeError, match="cannot patch"):
        oxyde_fixes.apply()
    assert oxyde_fixes._done == {"a_good"}
