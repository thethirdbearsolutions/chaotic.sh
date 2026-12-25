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
sys.path.insert(0, str(SCRIPT.parent))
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
    if subprocess.run(["git", "merge-tree", "--write-tree", "HEAD", "HEAD"], cwd=ROOT, capture_output=True).returncode:
        pytest.skip("needs git 2.38")
    for name in ("GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_CONFIG_COUNT", "GIT_CONFIG_PARAMETERS"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("GIT_CONFIG_GLOBAL", "/dev/null")
    monkeypatch.setenv("GIT_CONFIG_NOSYSTEM", "1")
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

        def check(self, *args, push=True):
            if push:
                self.git("push", "origin", "mine")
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


def test_what_is_pushed_is_what_counts(repo):
    repo.add("0002_mine", "0001_a")
    code, said = repo.check(push=False)
    assert code == 1 and "Can't tell" in said  # it isn't on origin
    repo.git("push", "origin", "mine")
    repo.add("0002_again", "0001_a")
    code, said = repo.check(push=False)
    assert code == 0 and "is not what is on origin" in said
    assert repo.check()[0] == 1
    repo.git("checkout", "--detach")
    assert "name one" in repo.check(push=False)[1]
    assert repo.check("mine", push=False)[0] == 1


def test_a_migration_main_has_must_stay(repo):
    repo.git("mv", f"{check_merge.MIGRATIONS}/0001_a.py", f"{check_merge.MIGRATIONS}/0001_b.py")
    repo.git("commit", "-m", "another name")
    code, said = repo.check()
    assert code == 1 and "0001_a is on main and would be gone" in said


def test_a_name_git_would_quote(repo):
    repo.add("0002_mine", "0001_a")
    repo.add("0002_\N{LATIN SMALL LETTER E WITH ACUTE}", "0001_a", at="theirs")
    repo.git("push", "origin", "main", at="theirs")
    code, said = repo.check()
    assert code == 1 and "share a number" in said


def test_a_merge_that_conflicts_says_so(repo):
    repo.add("0001_a", None, more="mine = 1\n")
    repo.add("0001_a", None, at="theirs", more="theirs = 1\n")
    repo.git("push", "origin", "main", at="theirs")
    code, said = repo.check()
    assert code == 1 and "they conflict" in said and "0001_a.py" in said


def test_a_conflict_in_no_file_is_one_too(repo, tmp_path):
    """git names no file when a directory was split in two."""
    def write(at, name):
        (tmp_path / at / name).parent.mkdir(exist_ok=True)
        (tmp_path / at / name).write_text(name * 9)
    for name in ("d/one", "d/two"):
        write("theirs", name)
    repo.add("0002_theirs", "0001_a", at="theirs")
    repo.git("push", "origin", "main", at="theirs")
    repo.git("pull", "origin", "main")
    for at, name in (("mine", "x"), ("mine", "y")):
        (tmp_path / at / name).mkdir()
    repo.git("mv", "d/one", "x/one")
    repo.git("mv", "d/two", "y/two")
    repo.git("commit", "-m", "split")
    write("theirs", "d/new")
    repo.git("add", ".", at="theirs")
    repo.git("commit", "-m", "new", at="theirs")
    repo.git("push", "origin", "main", at="theirs")
    code, said = repo.check()
    assert code == 1 and "they conflict" in said and "split" in said


@pytest.mark.parametrize("args", [["no-such-branch"], ["--base", "no-such-branch"]])
def test_what_it_cannot_look_at_is_no_pass(repo, args):
    code, said = repo.check(*args)
    assert code == 1 and "Can't tell" in said


@pytest.mark.parametrize("source, name", [
    ('depends_on = "0001_a"', "0001_a"), ("depends_on: str = '0001_a'  # it", "0001_a"),
    ('"""\ndepends_on = "0009_z"\n"""\ndepends_on = "0001_a"', "0001_a"), ("depends_on = None", None), ("", None),
])
def test_reading_what_it_follows(source, name):
    assert check_merge.depends_on(source) == name
