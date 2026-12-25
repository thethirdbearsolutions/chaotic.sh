"""Two branches can each add a migration with the same number. The file
names differ, so git merges both without a conflict. `just before-merge`
looks at what a merge would leave (CHT-2672)."""
import importlib.util
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / "scripts" / "check-merge.py"
_spec = importlib.util.spec_from_file_location("check_merge", SCRIPT)
check_merge = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(check_merge)


def test_each_migration_has_its_own_number_and_follows_the_last():
    depends = {
        path.stem: check_merge.depends_on(path.read_text())
        for path in (ROOT / check_merge.MIGRATIONS).glob("[0-9]*.py")}
    assert depends and check_merge.wrong(depends) == []


@pytest.mark.parametrize("migrations, wrong", [
    ({"0001_a": None, "0002_b": "0001_a"}, 0),
    ({"0001_a": None, "0002_b": "0001_a", "0002_c": "0001_a"}, 1),
    ({"0001_a": None, "0002_b": "0001_a", "0003_c": "0001_a"}, 1),
])
def test_what_is_caught(migrations, wrong):
    assert len(check_merge.wrong(migrations)) == wrong


@pytest.fixture
def repo(tmp_path, monkeypatch):
    """A clone, and somebody else's, of a project with one migration."""
    for name in ("GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("GIT_CONFIG_GLOBAL", "/dev/null")
    for who in ("AUTHOR", "COMMITTER"):
        monkeypatch.setenv(f"GIT_{who}_NAME", "Ada")
        monkeypatch.setenv(f"GIT_{who}_EMAIL", "ada@example.com")

    class Repo:
        def git(self, *args, at="mine"):
            subprocess.run(["git", *args], cwd=tmp_path / at, check=True, capture_output=True)

        def add(self, name, after, at="mine", more=""):
            path = tmp_path / at / check_merge.MIGRATIONS / f"{name}.py"
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(f"depends_on = {after!r}\n".replace("'", '"') + more)
            self.git("add", ".", at=at)
            self.git("commit", "-m", name, at=at)

        def check(self, *args):
            ran = subprocess.run(
                [sys.executable, str(SCRIPT), *args], cwd=tmp_path / "mine", capture_output=True, text=True)
            return ran.returncode, ran.stdout + ran.stderr

    repo = Repo()
    repo.git("init", "--bare", "-b", "main", "origin", at=".")
    repo.git("clone", "origin", "theirs", at=".")
    repo.git("checkout", "-b", "main", at="theirs")
    repo.add("0001_a", None, at="theirs")
    repo.git("push", "origin", "main", at="theirs")
    repo.git("clone", "origin", "mine", at=".")
    repo.git("checkout", "-b", "mine")
    return repo


def test_somebody_elses_was_merged_first(repo):
    repo.add("0002_mine", "0001_a")
    code, said = repo.check()
    assert code == 0 and "the last is 0002_mine" in said

    repo.add("0002_theirs", "0001_a", at="theirs")
    repo.git("push", "origin", "main", at="theirs")
    code, said = repo.check()  # it fetches main itself
    assert code == 1 and "0002_mine and 0002_theirs share a number" in said
    repo.git("checkout", "--detach", "origin/main")
    assert repo.check("mine")[0] == 1


def test_a_merge_that_conflicts_says_so(repo):
    repo.add("0001_a", None, more="mine = 1\n")
    repo.add("0001_a", None, at="theirs", more="theirs = 1\n")
    repo.git("push", "origin", "main", at="theirs")
    code, said = repo.check()
    assert code == 1 and "they conflict" in said and "0001_a.py" in said


@pytest.mark.parametrize("args", [["no-such-branch"], ["--base", "no-such-branch"]])
def test_what_it_cannot_look_at_is_no_pass(repo, args):
    code, said = repo.check(*args)
    assert code == 1 and "Can't tell" in said
