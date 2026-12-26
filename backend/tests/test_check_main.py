"""`just check-main` runs everything on main and records what it found, for
everybody to read (CHT-2703). `just before-merge` refuses while that is red,
or while somebody holds main (CHT-2702). Here `just` is a stand-in."""
import os
import re
import runpy
import shutil
import signal
import subprocess
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest

SCRIPTS = Path(__file__).resolve().parents[2] / "scripts"
SCRIPT = SCRIPTS / "check-main.py"
sys.path.insert(0, str(SCRIPTS))
import main_state  # noqa: E402

RED = r"""error: Recipe `sync` failed, in a test's own output
FAILED tests/test_a.py::test_one[/home/ada/x] - assert 1 == 2
ERROR tests/test_b.py - ImportError: no such name
FAIL /home/ada lovelace/frontend/next/dev/undo.mjs
error: Recipe `ci` failed on line 3 with exit code 1"""


class Repo:
    def __init__(self, at, monkeypatch):
        self.at, self.monkeypatch = at, monkeypatch
        monkeypatch.setenv("PATH", f"{at / 'bin'}{os.pathsep}{os.environ['PATH']}")
        monkeypatch.setenv("TMPDIR", str(at))
        (at / "bin").mkdir()
        for name in ("uv", "npm", "curl", "sqlite3", "java", "keytool"):  # not every machine has them
            self.program(name, "exit 0")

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
        self.program("just", f'[ "$*" = ci ] || exit 9\n{script}')

    def program(self, name, script):
        path = self.at / "bin" / name
        path.write_text(f"#!/bin/sh\n{script}\n")
        path.chmod(0o755)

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
    repo.monkeypatch.setenv("TZ", "Asia/Kolkata")
    repo.git("clone", "origin", "hers", at=".")
    commit = repo.merge("since I last fetched")
    repo.ci("git rev-parse HEAD > ../ran")
    code, said = repo.check()
    assert code == 0 and f"green {commit}" in said
    assert next(repo.at.glob("check-main-*/ran")).read_text().strip() == commit
    # The branch is public: not who ran it, nor where they are.
    assert repo.git("log", "-1", "--format=%an %ae %cn %ce %ad", "--date=format:%z", "main-runs", at="origin") == (
        "check-main check-main@invalid check-main check-main@invalid +0000")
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
        "There was no green one to compare with.",
        "error: Recipe `ci` failed on line 3 with exit code 1",
        "FAILED tests/test_a.py::test_one", "ERROR tests/test_b.py", "FAIL undo.mjs"]

    repo.ci("exit 0")
    assert repo.check()[0] == 0 and repo.check("--last")[0] == 0


def failing(at, *tests):
    """What `just ci` says when the step on line ``at`` of JUSTFILE fails."""
    lines = [*(line.strip() for line in JUSTFILE.splitlines()[1:at]), *(f"FAILED tests/{t} - assert 1" for t in tests)]
    said = "\n".join([*lines, f"error: Recipe `ci` failed on line {at} with exit code 1"])
    return f"cat <<'END'\n{said}\nEND\nexit 1"


JUSTFILE = "ci:\n    sync\n    cd backend && pytest\n    cd e2e && pytest\n"


@pytest.mark.parametrize("now, green, recorded", [
    (failing(3, "a.py::one"), "exit 0", True),
    (failing(3, "a.py::one"), failing(3, "a.py::one", "a.py::two"), False),
    (failing(3), failing(3), False),
    (failing(3, "a.py::one", "a.py::two"), failing(3, "a.py::two"), True),
    (failing(3, "a.py::one"), failing(4, "a.py::one"), True),  # it got past that step
    (failing(3, "a.py::one"), failing(2), False),  # it never got to it
    (failing(3, "a.py::one"), failing(3), False),
    ("exit 1", "echo;" + failing(2), False),
    ("exit 1", "exit 1", False),
    (failing(3, "a.py::one[b c]", "a.py::two"), failing(3, "a.py::one[a]", "a.py::two"), True),
    (failing(3, "a.py::one[GET /a/{id}]"), failing(3, "a.py::one[GET /b/{id}]"), True),
    (failing(3, "a.py::one[$PWD/x]").replace("'END'", "END"), failing(3, "a.py::one[$PWD/x]").replace("'END'", "END"), False),
    (failing(3).replace("error:", "FAIL  one: 401 ms (budget 9 ms)\nerror:"),
     failing(3).replace("error:", "FAIL  one: 402.5 ms (budget 9 ms)\nerror:"), False),
    (failing(3, "a.py::one"), "exit 137", None),
], ids=["green passes", "same test", "same step", "another test", "got past it", "never got to it", "a step without tests",
        "no step", "no step in either", "another parameter", "another path",
        "a file in the checkout", "slower still", "stopped"])
def test_a_red_is_main_s_only_if_the_last_green_one_does_better_here(repo, now, green, recorded):
    (repo.at / "theirs" / "justfile").write_text(JUSTFILE)
    repo.git("add", ".", at="theirs")
    good = repo.merge("good")
    repo.ci("exit 0")
    assert repo.check()[0] == 0
    # Its lines move, so the same step has another number.
    (repo.at / "theirs" / "justfile").write_text("# More\n" + JUSTFILE)
    repo.git("add", ".", at="theirs")
    repo.merge("next")
    for n in (4, 3, 2):
        now = now.replace(f"line {n} ", f"line {n + 1} ")
    repo.ci(f"if [ $(git rev-parse HEAD) = {good} ]; then\n{green}\nfi\n{now}")
    code, said = repo.check()
    assert code == 1 and ("so this machine can't tell" in said.lower()) == (recorded is False)
    assert ("failed here, and that is not recorded" in said and "(it was stopped)" in said) == (recorded is None)
    assert not list(repo.at.glob("check-main-*/checkout"))
    said = repo.check("--last")[1]
    assert said.startswith("red") == (recorded is True)
    if recorded:
        assert f"{good[:8]}, does better" in said and "a.py::one" in said
        assert "a.py::two" not in said and "[" not in said


def test_it_is_the_last_green_one_that_is_tried(repo):
    good = repo.git("rev-parse", "HEAD")
    repo.ci(f"[ $(git rev-parse HEAD) = {good} ]")
    assert repo.check()[0] == 0
    for name in ("breaks", "doesn't mend it"):
        repo.merge(name)
        assert repo.check()[0] == 1
        said = repo.check("--last")[1]
        assert "Merged since: 0." in said and f"The last green one, {good[:8]}," in said


def test_a_commit_that_passed_stays_green(repo):
    repo.ci("exit 0")
    repo.check()
    repo.ci(failing(3, "a.py::one"))
    code, said = repo.check()
    assert code == 1 and "a.py::one" in said and "it stays green" in said and "last green one" not in said
    assert repo.check("--last")[0] == 0


def test_somebody_else_s_green_meanwhile_counts(repo):
    good = repo.git("rev-parse", "HEAD")
    repo.ci("exit 0")
    repo.check()
    commit = repo.merge("next")
    repo.ci(f"""
        [ $(git rev-parse HEAD) = {good} ] || exit 1
        cd {repo.at}/theirs && git fetch -q
        export GIT_AUTHOR_NAME=Ada GIT_AUTHOR_EMAIL=ada@example.com
        export GIT_COMMITTER_NAME=Ada GIT_COMMITTER_EMAIL=ada@example.com
        result=$(git commit-tree -p origin/main-runs -m "green {commit}" "$(git mktree </dev/null)")
        git push -q origin "$result:refs/heads/main-runs"
    """)
    code, said = repo.check()
    assert code == 1 and "it stays green" in said
    assert repo.check("--last")[0] == 0


def test_a_broken_main_is_recorded_though_origin_was_away_for_a_moment(repo):
    good = repo.git("rev-parse", "HEAD")
    repo.ci("exit 0")
    repo.check()
    repo.merge("breaks")
    away = repo.at / "away"
    repo.ci(f"[ $(git rev-parse HEAD) = {good} ] && touch {away}")
    # The first `ls-remote` after that fails.
    repo.program("git", f"""
        if [ "$1" = ls-remote ] && [ -e {away} ]; then rm {away}; exit 128; fi
        exec {shutil.which("git")} "$@"
    """)
    code, said = repo.check()
    assert code == 1 and "does better" in said and not away.exists()
    assert repo.check("--last")[1].startswith("red")


def test_a_machine_that_lacks_a_program_is_said_before_anything_runs(repo):
    repo.ci("touch ../started")
    (repo.at / "bin" / "sqlite3").unlink()
    repo.program("java", "exit 1")  # as a Mac's, without Java
    repo.monkeypatch.setenv("PATH", str(repo.at / "bin"))
    code, said = repo.check()
    assert code == 1 and "can't be checked here" in said and "This needs: sqlite3 (apt-get install sqlite3), java (" in said
    assert not list(repo.at.glob("check-main-*"))


def test_a_slow_run_on_an_older_main_does_not_hide_a_red_one(repo):
    """Somebody else's run started later, on a newer main, and ended first."""
    # `just ci` doesn't inherit the fixture's name and email, and CI's machine has none.
    repo.ci(f"""
        set -e
        export GIT_AUTHOR_NAME=Ada GIT_AUTHOR_EMAIL=ada@example.com
        export GIT_COMMITTER_NAME=Ada GIT_COMMITTER_EMAIL=ada@example.com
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


def test_the_run_has_no_git_name_of_this_machine_s(repo):
    """GitHub's machines have none, so a test that needs one must fail here too."""
    (repo.at / "home").mkdir()
    (repo.at / "home" / ".gitconfig").write_text("[user]\n    name = Ada\n")
    repo.monkeypatch.setenv("HOME", str(repo.at / "home"))
    repo.monkeypatch.delenv("GIT_CONFIG_GLOBAL")
    assert repo.git("config", "user.name") == "Ada"
    repo.ci("! git config user.name && git config user.useConfigOnly && ! git commit --allow-empty -m x")
    assert repo.check()[0] == 0


@pytest.mark.parametrize("answer, recorded", [(143, False), (137, False), (139, True)])
def test_a_step_that_was_stopped_records_nothing(repo, answer, recorded):
    """`just` answers 128 and the signal that ended a step; 139 is a crash."""
    repo.ci(f"exit {answer}")
    code, said = repo.check()
    assert code == 1 and ("nothing is recorded" in said) != recorded
    assert ("red: main at" in repo.check("--last")[1]) == recorded


def heeds_signals():
    """As a program started by hand does; under nohup, or after a shell's `&`,
    it would ignore some, and so would these tests (CHT-2725)."""
    for signum in (signal.SIGINT, signal.SIGHUP, signal.SIGTERM):
        signal.signal(signum, signal.SIG_DFL)


@pytest.mark.parametrize("signum", [signal.SIGINT, signal.SIGHUP, signal.SIGTERM])
def test_stopping_the_run_leaves_nothing_behind(repo, signum):
    # The child won't hear a TERM, and whoever stops the run asks twice.
    repo.ci("(trap '' TERM; exec sleep 300) & echo $! > ../child.new; mv ../child.new ../child; wait")
    run = subprocess.Popen([sys.executable, str(SCRIPT)], cwd=repo.at / "mine", stderr=subprocess.PIPE, text=True,
                           preexec_fn=heeds_signals)
    while not (started := list(repo.at.glob("check-main-*/child"))):
        assert run.poll() is None
        time.sleep(0.05)
    run.send_signal(signum)
    time.sleep(1)
    run.send_signal(signum)
    assert "nothing is recorded" in run.communicate()[1] and run.returncode == 1
    child = started[0].read_text().strip()
    state = subprocess.run(["ps", "-o", "stat=", "-p", child], capture_output=True, text=True).stdout
    assert not state or state.startswith("Z")
    assert not list(repo.at.glob("check-main-*/checkout"))
    assert repo.check("--last")[1] == "No run of a commit in this main has been recorded.\n"


def test_asking_again_does_not_cut_the_clean_up_short(repo):
    repo.ci("mkdir many; cd many; seq 20000 | xargs touch; echo $$ > ../../pid; mv ../../pid ../../started; sleep 300")
    run = subprocess.Popen([sys.executable, str(SCRIPT)], cwd=repo.at / "mine", stderr=subprocess.DEVNULL,
                           preexec_fn=heeds_signals)
    while not list(repo.at.glob("check-main-*/started")):
        assert run.poll() is None
        time.sleep(0.05)
    while run.poll() is None:
        run.send_signal(signal.SIGTERM)
        time.sleep(0.01)
    assert not list(repo.at.glob("check-main-*/checkout"))
    ci = next(repo.at.glob("check-main-*/started")).read_text().strip()
    assert not subprocess.run(["ps", "-o", "stat=", "-p", ci], capture_output=True, text=True).stdout


def test_a_run_goes_on_without_its_terminal(repo):
    # What it runs does hear a hangup: tests that send one are among it.
    repo.ci("touch ../started; sleep 1; sh -c 'kill -HUP $$; echo deaf > ../deaf'; [ ! -e ../deaf ]")
    run = subprocess.Popen(["nohup", sys.executable, str(SCRIPT)], cwd=repo.at / "mine", stdout=subprocess.PIPE)
    while not list(repo.at.glob("check-main-*/started")):
        assert run.poll() is None
        time.sleep(0.05)
    run.send_signal(signal.SIGHUP)
    assert run.communicate() and run.returncode == 0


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

    code, said = repo.script("hold-main", "--lift", at="hers")
    assert code == 0 and "Lifting this: the release, CHT-1" in said and "main isn't held." in said
    code, said = ready()
    assert code == 0 and "anyway" not in said


def test_a_hold_ends_by_itself_and_can_be_made_longer(repo, ready, mine):
    main_state.hold("the release", hours=-1)
    assert main_state.held() is None and ready()[0] == 0
    before = datetime.now(timezone.utc)
    assert repo.script("hold-main", "the release", "--hours", "1")[0] == 0
    assert timedelta(minutes=59) < main_state.held().until - before < timedelta(minutes=61)
    assert repo.script("hold-main", "the release")[0] == 0
    assert timedelta(minutes=119) < main_state.held().until - before < timedelta(minutes=121)
    for odd in ("Merge branch 'x'", "held until tomorrow", "held until 2099-13-45T99:99:99Z"):  # no hold, and no end to one
        main_state.add(main_state.HOLDS, odd)
    main_state.hold("the release", hours=-1)
    code, said = ready()
    assert code == 1 and "main is held until" in said
    assert repo.script("hold-main", "--lift")[0] == 0 and ready()[0] == 0


def test_a_hold_is_not_made_shorter_by_holding_again(repo, mine):
    repo.script("hold-main", "the release", "--hours", "4")
    code, said = repo.script("hold-main", "the release", "--hours", "1")
    assert code == 1 and "--lift it first" in said
    assert len(repo.git("log", "--format=%h", "main-holds", at="origin").splitlines()) == 1


def test_one_hold_does_not_take_the_place_of_another(repo, mine):
    assert repo.script("hold-main", "the release, CHT-1", "--hours", "4")[0] == 0
    code, said = repo.script("hold-main", "something else, CHT-2")
    assert code == 1 and "the release, CHT-1" in said and "one hold at a time" in said
    assert main_state.held().why == "the release, CHT-1"


def test_a_hold_nobody_else_can_see_is_said(repo, mine, monkeypatch, capsys):
    hook = repo.at / "origin" / "hooks" / "pre-receive"
    hook.write_text("#!/bin/sh\nexit 1\n")
    hook.chmod(0o755)
    monkeypatch.setattr(sys, "argv", ["hold-main", "the release"])
    with pytest.raises(SystemExit, match="nobody else can see it"):
        runpy.run_path(str(SCRIPTS / "hold-main.py"), run_name="__main__")


def test_a_main_both_held_and_red(repo, ready):
    repo.ci("exit 1")
    repo.check()
    repo.script("hold-main", "the release, CHT-1")
    for args in ([], ["--anyway", "this mends it"]):
        code, said = ready(*args)
        assert code == (0 if args else 1)
        assert "last full run was red" in said and "ask on the ticket it names" in said
    assert ready("--anyway", " ")[0] == 2
    repo.git("push", "origin", "main:other")
    code, said = ready("--base", "other")  # that isn't main
    assert code == 0 and "held" not in said


def test_what_it_cannot_find_out_is_no_yes(repo, mine, monkeypatch):
    repo.ci("exit 1")
    repo.check()
    repo.merge("another")
    repo.git("clone", "--depth", "1", f"file://{repo.at}/origin", "shallow", at=".")
    assert "this clone is shallow" in repo.check("--last", at="shallow")[1]

    not_now = runpy.run_path(str(SCRIPTS / "check-merge.py"))["not_now"]
    main = repo.git("rev-parse", "origin/main")
    assert not_now(main)
    monkeypatch.chdir(repo.at / "shallow")
    with pytest.raises(Exception, match="this clone is shallow"):
        not_now(main_state.fetch("main"))
    monkeypatch.chdir(repo.at / "mine")
    repo.git("remote", "set-url", "origin", str(repo.at / "gone"))
    with pytest.raises(Exception, match="git ls-remote failed"):
        not_now(main)


def test_anyway_is_no_way_round_the_migrations(repo, ready):
    repo.script("hold-main", "the release")
    (repo.at / "mine" / "backend" / "migrations" / "0001_b.py").write_text("depends_on = None\n")
    repo.git("add", ".")
    repo.git("commit", "-m", "two of one number")
    repo.git("push", "origin", "ready")
    code, said = ready("--anyway", "it is the release")
    assert code == 1 and "share a number" in said


@pytest.mark.parametrize("args", [[], ["why", "--lift"], [" "], ["why", "--hours", "0"], ["why", "--hours", "13"]])
def test_a_hold_says_why_and_for_how_long(repo, args):
    assert repo.script("hold-main", *args)[0] == 2
    assert not repo.git("branch", at="origin").count("main-holds")


@pytest.mark.skipif(shutil.which("just") is None, reason="needs just")
def test_just_passes_on_a_reason_as_it_was_given():
    """With git kept from every repository: this is the real command, and a
    hold it made would be real."""
    ran = subprocess.run(["just", "hold-main", "the `release`, \"CHT-1\"", "--hours", "99"],
                         cwd=SCRIPTS.parent, env={**os.environ, "GIT_DIR": os.devnull}, capture_output=True, text=True)
    assert "at most 12" in ran.stderr and "unrecognized" not in ran.stderr


def test_an_old_just_can_read_the_justfile():
    """One from before 1.29 refuses the whole file for this attribute, and
    `chaotic system upgrade` runs `just sync` on people's servers."""
    justfile = (SCRIPTS.parent / "justfile").read_text()
    assert "[positional-arguments]" not in justfile and "\nset positional-arguments\n" in justfile
    for name in ("before-merge", "check-main", "hold-main"):  # what they're given arrives whole
        assert re.search(rf'^{name} \*args:\n    python3 scripts/\S+\.py "\$@"$', justfile, re.MULTILINE)
