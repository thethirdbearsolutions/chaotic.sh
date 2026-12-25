"""`just check-main` runs everything on main and records what it found, for
everybody to read (CHT-2703). `just before-merge` refuses while that is red,
or while somebody holds main (CHT-2702). Here `just` is a stand-in."""
import os
import signal
import subprocess
import sys
import time
from pathlib import Path

import pytest

SCRIPTS = Path(__file__).resolve().parents[2] / "scripts"
SCRIPT = SCRIPTS / "check-main.py"
sys.path.insert(0, str(SCRIPTS))
import main_state  # noqa: E402

RED = r"""error: Recipe `sync` failed, in a test's own output
FAILED tests/test_a.py::test_one - assert 1 == 2
ERROR tests/test_b.py - ImportError: no such name
FAIL /home/ada/frontend/next/dev/undo.mjs
error: Recipe `ci` failed on line 3 with exit code 1"""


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
        """What `just ci` does."""
        just = self.at / "bin" / "just"
        just.write_text(f'#!/bin/sh\n[ "$*" = ci ] || exit 9\n{script}\n')
        just.chmod(0o755)

    def check(self, *args, at="mine"):
        return self.script("check-main", *args, at=at)

    def script(self, name, *args, at="mine"):
        ran = subprocess.run(
            [sys.executable, str(SCRIPTS / f"{name}.py"), *args], cwd=self.at / at, capture_output=True, text=True)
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
    assert repo.check("--last") == (1, "No run of a commit in this main has been recorded.\n")


def test_what_is_on_origin_is_run_and_everybody_can_read_the_result(repo):
    repo.git("clone", "origin", "hers", at=".")
    commit = repo.merge("since I last fetched")
    repo.ci("git rev-parse HEAD > ../ran")
    code, said = repo.check()
    assert code == 0 and f"green {commit}" in said
    assert next(repo.at.glob("check-main-*/ran")).read_text().strip() == commit
    assert not list(repo.at.glob("check-main-*/checkout"))

    repo.monkeypatch.setenv("GIT_COMMITTER_DATE", "2030-01-01T00:00:00Z")
    repo.git("checkout", "-b", "side", at="theirs")
    repo.git("commit", "--allow-empty", "-m", "on a branch", at="theirs")
    repo.git("checkout", "main", at="theirs")
    repo.git("merge", "--no-ff", "side", at="theirs")
    repo.merge("another")
    code, said = repo.check("--last", at="hers")
    assert code == 0 and f"green: main at {commit[:8]}" in said and "Merged since: 2." in said


def test_a_red_run_says_what_failed_until_a_later_one_is_green(repo):
    repo.ci(f"cat >&2 <<'END'\n{RED}\nEND\nexit 1")
    assert repo.check()[0] == 1
    code, said = repo.check("--last")
    assert code == 1 and "red: main at" in said
    assert said.splitlines()[2:] == [
        "error: Recipe `ci` failed on line 3 with exit code 1",
        "FAILED tests/test_a.py::test_one", "ERROR tests/test_b.py", "FAIL undo.mjs"]

    repo.ci("exit 0")
    assert repo.check()[0] == 0 and repo.check("--last")[0] == 0


def test_a_slow_run_on_an_older_main_does_not_hide_a_red_one(repo):
    """Somebody else's run started later, on a newer main, and ended first."""
    repo.ci(f"""
        cd {repo.at}/theirs
        git commit -q --allow-empty -m breaks && git push -q origin main
        git push -q origin "$(git commit-tree -m "red $(git rev-parse HEAD)" "$(git mktree </dev/null)"):refs/heads/main-runs"
    """)
    code, said = repo.check()
    assert code == 0 and "green" in said
    code, said = repo.check("--last")
    assert code == 1 and "red: main at" in said and "Merged since: 0." in said


@pytest.fixture
def mine(repo, monkeypatch):
    """This process works in my clone, and doesn't wait."""
    monkeypatch.setattr(main_state.time, "sleep", lambda _: None)
    monkeypatch.chdir(repo.at / "mine")
    return lambda said: main_state.add(main_state.RUNS, said)


def test_a_result_recorded_at_the_same_moment_is_kept(repo, mine, monkeypatch):
    """Somebody's push lands between this one's fetch and its push."""
    fetch, theirs = main_state.fetch, ["red " + "b" * 40]

    def then_they_push(branch):
        commit = fetch(branch)
        if theirs:
            tree = repo.git("hash-object", "-w", "-t", "tree", "/dev/null", at="theirs")
            result = repo.git("commit-tree", "-p", commit, "-m", theirs.pop(), tree, at="theirs")
            repo.git("push", "origin", f"{result}:refs/heads/main-runs", at="theirs")
        return commit

    assert mine("green " + "a" * 40)
    repo.git("fetch", at="theirs")
    monkeypatch.setattr(main_state, "fetch", then_they_push)
    assert mine("green " + "c" * 40)
    assert [s[-1] for s in repo.git("log", "--format=%s", "main-runs", at="origin").splitlines()] == ["c", "b", "a"]


def test_a_result_nobody_else_can_see_is_said(repo, mine):
    hook = repo.at / "origin" / "hooks" / "pre-receive"
    hook.write_text("#!/bin/sh\nexit 1\n")
    hook.chmod(0o755)
    assert mine("green " + "a" * 40) is False


def test_a_commit_that_is_no_result_is_passed_over(repo, mine):
    commit = repo.git("rev-parse", "HEAD")
    assert mine(f"green {commit}") and mine("Merge branch 'x' into main-runs")
    assert repo.check("--last")[0] == 0


def test_a_main_that_was_rewritten_has_no_result(repo):
    repo.merge("second")
    repo.ci("exit 0")
    assert repo.check()[0] == 0
    repo.git("reset", "--hard", "HEAD~1", at="theirs")
    repo.git("push", "--force", "origin", "main", at="theirs")
    assert repo.check("--last") == (1, "No run of a commit in this main has been recorded.\n")


def test_the_run_does_not_inherit_the_shell_s_settings(repo):
    repo.monkeypatch.setenv("PYTHONUNBUFFERED", "1")
    repo.monkeypatch.setenv("USER_TOKEN", "x")
    repo.monkeypatch.setenv("CHAOTIC_API_URL", "https://chaotic.example.com")
    repo.monkeypatch.setenv("HTTPS_PROXY", "http://proxy.example.com")
    repo.ci("env > ../env")
    assert repo.check()[0] == 0
    names = {line.split("=")[0] for line in next(repo.at.glob("check-main-*/env")).read_text().splitlines()}
    assert {"PATH", "HTTPS_PROXY", "TMPDIR"} <= names
    assert not {"PYTHONUNBUFFERED", "USER_TOKEN", "CHAOTIC_API_URL"} & names


def test_a_step_that_was_stopped_records_nothing(repo):
    repo.ci("exit 143")  # what `just` answers when a signal ended the step
    code, said = repo.check()
    assert code == 1 and "nothing is recorded" in said
    assert repo.check("--last")[1] == "No run of a commit in this main has been recorded.\n"


@pytest.mark.parametrize("signum", [signal.SIGINT, signal.SIGHUP, signal.SIGTERM])
def test_stopping_the_run_leaves_nothing_behind(repo, signum):
    repo.ci("sleep 300 & echo $! > ../child.new; mv ../child.new ../child; wait")
    run = subprocess.Popen([sys.executable, str(SCRIPT)], cwd=repo.at / "mine", stderr=subprocess.PIPE, text=True)
    while not (started := list(repo.at.glob("check-main-*/child"))):
        assert run.poll() is None
        time.sleep(0.05)
    run.send_signal(signum)
    assert "nothing is recorded" in run.communicate()[1] and run.returncode == 1
    child = started[0].read_text().strip()
    state = subprocess.run(["ps", "-o", "stat=", "-p", child], capture_output=True, text=True).stdout
    assert not state or state.startswith("Z")
    assert not list(repo.at.glob("check-main-*/checkout"))
    assert repo.check("--last")[1] == "No run of a commit in this main has been recorded.\n"


@pytest.fixture
def ready(repo):
    """A branch of mine with nothing wrong with it."""
    migration = repo.at / "mine" / "backend" / "migrations" / "0001_a.py"
    migration.parent.mkdir(parents=True)
    migration.write_text("depends_on = None\n")
    repo.git("checkout", "-b", "ready")
    repo.git("add", ".")
    repo.git("commit", "-m", "ready")
    repo.git("push", "origin", "ready")
    return lambda *args: repo.script("check-merge", *args)


def test_nothing_goes_into_a_red_main(repo, ready):
    assert ready()[0] == 0  # nobody has run it yet
    repo.ci("echo FAILED tests/test_a.py::test_one; exit 1")
    repo.check()
    repo.merge("the mend")
    code, said = ready()
    assert code == 1 and "Don't merge" in said
    assert "last full run was red" in said and "Merged since: 1." in said and "test_a.py::test_one" in said
    code, said = ready("--anyway", "this mends it")
    assert code == 0 and "Merging anyway, because: this mends it" in said and "last full run was red" in said

    repo.ci("exit 0")
    repo.check()
    assert ready()[0] == 0


def test_nothing_goes_into_a_held_main(repo, ready):
    repo.git("clone", "origin", "hers", at=".")
    code, said = repo.script("hold-main", "the release, CHT-1", at="hers")
    assert code == 0 and "main is held until" in said
    code, said = ready()
    assert code == 1 and "main is held until" in said and "the release, CHT-1" in said
    assert ready("--anyway", "it is the release")[0] == 0

    assert repo.script("hold-main", "--lift", at="hers") == (0, "main isn't held.\n")
    code, said = ready()
    assert code == 0 and "anyway" not in said


def test_a_hold_ends_by_itself_and_can_be_made_longer(repo, ready, mine):
    main_state.hold("the release", hours=-1)
    assert main_state.held() is None and ready()[0] == 0
    main_state.hold("the release", hours=1)
    assert ready()[0] == 1
    main_state.add(main_state.HOLDS, "Merge branch 'x'")  # no hold, and no end to one
    assert ready()[0] == 1


def test_anyway_is_no_way_round_the_migrations(repo, ready):
    repo.script("hold-main", "the release")
    (repo.at / "mine" / "backend" / "migrations" / "0001_b.py").write_text("depends_on = None\n")
    repo.git("add", ".")
    repo.git("commit", "-m", "two of one number")
    repo.git("push", "origin", "ready")
    code, said = ready("--anyway", "it is the release")
    assert code == 1 and "share a number" in said


@pytest.mark.parametrize("args", [[], ["why", "--lift"], ["why", "--hours", "0"], ["why", "--hours", "13"]])
def test_a_hold_says_why_and_for_how_long(repo, args):
    assert repo.script("hold-main", *args)[0] == 2
    assert not repo.git("branch", at="origin").count("main-holds")
