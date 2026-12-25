"""`just check-main` runs everything on main and records what it found, for
everybody to read (CHT-2703). Here `just` is a stand-in."""
import os
import subprocess
import sys
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "check-main.py"
RED = "FAILED tests/test_a.py::test_one - assert 1 == 2\\nerror: Recipe `ci` failed on line 3 with exit code 1\\n"


class Repo:
    def __init__(self, at, monkeypatch):
        self.at, self.monkeypatch = at, monkeypatch
        monkeypatch.setenv("PATH", f"{at / 'bin'}{os.pathsep}{os.environ['PATH']}")
        monkeypatch.setenv("TMPDIR", str(at))
        (at / "bin").mkdir()

    def git(self, *args, at="mine"):
        return subprocess.run(
            ["git", *args], cwd=self.at / at, check=True, capture_output=True, text=True).stdout.strip()

    def merge(self, name):
        """Something is merged into main, by somebody else."""
        self.git("commit", "--allow-empty", "-m", name, at="theirs")
        self.git("push", "origin", "main", at="theirs")
        return self.git("rev-parse", "HEAD", at="theirs")

    def ci(self, script):
        just = self.at / "bin" / "just"
        just.write_text(f"#!/bin/sh\n{script}\n")
        just.chmod(0o755)

    def check(self, *args):
        ran = subprocess.run([sys.executable, str(SCRIPT), *args], cwd=self.at / "mine", capture_output=True, text=True)
        return ran.returncode, ran.stdout + ran.stderr


@pytest.fixture
def repo(tmp_path, monkeypatch):
    for name in [n for n in os.environ if n.startswith("GIT_")]:
        monkeypatch.delenv(name)
    monkeypatch.setenv("GIT_CONFIG_GLOBAL", "/dev/null")
    monkeypatch.setenv("GIT_CONFIG_NOSYSTEM", "1")
    for who in ("AUTHOR", "COMMITTER"):
        monkeypatch.setenv(f"GIT_{who}_NAME", "Ada")
        monkeypatch.setenv(f"GIT_{who}_EMAIL", "ada@example.com")
    repo = Repo(tmp_path, monkeypatch)
    repo.git("init", "--bare", "-b", "main", "origin", at=".")
    repo.git("clone", "origin", "theirs", at=".")
    repo.git("checkout", "-b", "main", at="theirs")
    repo.merge("first")
    repo.git("clone", "origin", "mine", at=".")
    return repo


def test_before_the_first_run(repo):
    assert repo.check("--last") == (1, "No run on main has been recorded.\n")


def test_what_is_on_origin_is_run_and_everybody_can_read_the_result(repo):
    commit = repo.merge("since I last fetched")
    repo.ci("git rev-parse HEAD > ../ran")
    code, said = repo.check()
    assert code == 0 and f"green: main at {commit[:8]}" in said and "Merged since: 0" in said
    assert next(repo.at.glob("check-main-*/ran")).read_text().strip() == commit
    assert len(repo.git("worktree", "list").splitlines()) == 1

    repo.merge("another")
    repo.git("clone", "origin", "hers", at=".")
    ran = subprocess.run([sys.executable, str(SCRIPT), "--last"], cwd=repo.at / "hers", capture_output=True, text=True)
    assert ran.returncode == 0 and "Merged since: 1" in ran.stdout


def test_a_red_run_says_what_failed_until_a_newer_one_is_green(repo):
    repo.ci(f"printf '{RED}'; exit 1")
    code, said = repo.check()
    assert code == 1 and "red: main at" in said
    assert "tests/test_a.py::test_one\n" in said and "assert 1 == 2" not in said
    assert "Recipe `ci` failed on line 3" in said
    assert repo.check("--last")[0] == 1

    repo.ci("exit 0")
    assert repo.check()[0] == 0 and repo.check("--last")[0] == 0


def test_a_result_recorded_meanwhile_is_kept(repo):
    """Two people run it at once; the second to finish adds to the first's."""
    repo.ci("exit 0")
    assert repo.check()[0] == 0
    hook = repo.at / "mine" / ".git" / "hooks" / "pre-push"
    hook.write_text(f"""#!/bin/sh
rm "$0"
git push -q origin "$(git commit-tree -p origin/main-runs -m theirs "$(git mktree </dev/null)"):refs/heads/main-runs"
""")
    hook.chmod(0o755)
    code, said = repo.check()
    assert code == 0, said
    subjects = repo.git("log", "--format=%s", "origin/main-runs").splitlines()
    assert len(subjects) == 3 and subjects[1] == "theirs"


def test_the_run_does_not_inherit_the_shell_s_settings(repo):
    repo.monkeypatch.setenv("PYTHONUNBUFFERED", "1")
    repo.monkeypatch.setenv("CHAOTIC_API_URL", "https://chaotic.example.com")
    repo.monkeypatch.setenv("HTTPS_PROXY", "http://proxy.example.com")
    repo.ci("env > ../env")
    assert repo.check()[0] == 0
    names = {line.split("=")[0] for line in next(repo.at.glob("check-main-*/env")).read_text().splitlines()}
    assert {"PATH", "HTTPS_PROXY"} <= names and not {"PYTHONUNBUFFERED", "CHAOTIC_API_URL"} & names


def test_a_run_that_was_stopped_records_nothing(repo):
    repo.ci("kill -TERM $$")
    code, said = repo.check()
    assert code == 1 and "nothing is recorded" in said
    assert repo.check("--last")[1] == "No run on main has been recorded.\n"
