"""scripts/check-versions.py, the parts that need no server (CHT-2762)."""
import importlib.util
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]


@pytest.fixture(scope="module")
def script():
    spec = importlib.util.spec_from_file_location("check_versions", ROOT / "scripts/check-versions.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_it_reads_the_story(script):
    lines = script.story(ROOT)
    assert ("team create Engineering ENG", {"team": "id"}, 0) in lines
    assert ("ritual pending {gated}", {}, 1) in lines
    assert len(lines) > 100


def test_the_newest_releases_are_whole_versions_in_order(script, monkeypatch, tmp_path):
    def git(*args):
        subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@example.com", *args], cwd=tmp_path, check=True)

    git("init", "-q")
    git("commit", "-q", "--allow-empty", "-m", "one")
    for tag in ("v0.9.0", "v0.10.0", "v0.10.1a2", "v0.2.1", "very-old"):
        git("tag", tag)
    run = script.run
    monkeypatch.setattr(script, "run", lambda *args: run(*args, cwd=tmp_path))
    assert script.newest_releases(2) == ["v0.10.0", "v0.9.0"]


def test_a_line_belongs_to_the_longest_command_it_begins_with(script):
    known = {"issue", "issue show", "pace", "agent keys create"}
    assert script.command_of("issue show {one}", known) == "issue show"
    assert script.command_of("agent keys create {agent}", known) == "agent keys create"
    assert script.command_of("pace", known) == "pace"


def test_nothing_of_the_shell_reaches_the_programs(script, monkeypatch, tmp_path):
    monkeypatch.setenv("CHAOTIC_API_KEY", "ck_somebodys")
    monkeypatch.setenv("CLAUDE_CODE_SESSION_ID", "s1")
    assert set(script.clean_env(tmp_path)) == {"PATH", "HOME", "LANG"}
