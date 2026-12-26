"""scripts/check-versions.py, the parts that need no server (CHT-2762)."""
import importlib.util
import subprocess
import sys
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


def test_a_copy_of_the_checkout_has_its_work_and_not_its_settings(script, tmp_path):
    """A server started on somebody's .env would sweep their real attachments
    against an empty database, and send real mail."""
    here = tmp_path / "here"
    (here / "backend").mkdir(parents=True)
    subprocess.run(["git", "init", "-q"], cwd=here, check=True)
    (here / ".gitignore").write_text("built\n")
    for name in ("backend/.env", "backend/.env.local", "backend/new.py", "built", "gone.py"):
        (here / name).write_text("x")
    subprocess.run(["git", "add", "gone.py"], cwd=here, check=True)
    (here / "gone.py").unlink()
    script.copy_checkout(here, tmp_path / "copy")
    copied = {str(p.relative_to(tmp_path / "copy")) for p in (tmp_path / "copy").rglob("*") if p.is_file()}
    assert copied == {".gitignore", "backend/new.py"}


def test_no_server_starts_where_there_are_settings(script, tmp_path):
    (tmp_path / "backend").mkdir()
    (tmp_path / "backend/.env").write_text("SMTP_HOST=mail.example.com")
    with pytest.raises(SystemExit, match="not starting a server"):
        script.Server(tmp_path, tmp_path)


@pytest.fixture
def told(script, monkeypatch, tmp_path):
    """The story LINES, told by a `chaotic` that answers from ANSWERS:
    {command: (exit code, stdout, stderr)}."""
    def go(lines, answers, may_lack=()):
        chaotic = tmp_path / "cli/.venv/bin/chaotic"
        chaotic.parent.mkdir(parents=True)
        chaotic.write_text(
            f"#!{sys.executable}\nimport sys\n"
            f"code, out, err = {answers!r}[' '.join(sys.argv[1:-1])]\n"
            "print(out)\nprint(err, file=sys.stderr)\nsys.exit(code)\n")
        chaotic.chmod(0o755)

        class Server:
            url, log = "http://127.0.0.1:9/api", tmp_path / "log"

            def __init__(self, *_):
                self.log.write_text("")

            def __enter__(self):
                return self

            def __exit__(self, *_):
                pass

        monkeypatch.setattr(script, "Server", Server)
        monkeypatch.setattr(script, "commands", lambda tree: {c.split(" ")[0] for c in answers} | set(may_lack))
        monkeypatch.setattr(script, "story", lambda tree: lines)
        return script.tell(tmp_path, tmp_path, tmp_path / "work", set(may_lack))
    return go


REFUSED = (1, '{"error": "No such route.", "error_code": "no_such_route"}', "")
CRASHED = (1, '{"error": "Oops", "error_code": "internal_error"}', "")


def test_what_works_is_ok_and_its_answers_are_kept(told):
    lines = [("make", {"id": "it.id"}, 0), ("show {id}", {}, 0), ("wait", {}, 1)]
    answers = {"make": (0, '{"it": {"id": "x1"}}', ""), "show x1": (0, "{}", ""), "wait": (1, "{}", "")}
    assert told(lines, answers) == ([], [])


def test_a_refusal_is_allowed_only_for_a_command_the_release_never_had(told):
    lines = [("room", {"id": "id"}, 0), ("room {id}", {}, 0), ("list", {}, 0)]
    wrong, refused = told(lines, {"room": REFUSED, "list": REFUSED}, may_lack={"room"})
    assert len(refused) == 2 and "nothing gave 'id'" in refused[1]
    assert len(wrong) == 1 and wrong[0].startswith("chaotic list: exit 1")


@pytest.mark.parametrize("answer", [
    CRASHED, (1, '{"error": "x"}', "Traceback (most recent call last)"), (1, "not json", ""), (0, "", "")])
@pytest.mark.parametrize("code", [0, 1])
def test_a_crash_is_never_ok(told, answer, code):
    """Not for a new command, nor where the story expects exit 1."""
    wrong, refused = told([("room", {}, code)], {"room": answer}, may_lack={"room"})
    assert len(wrong) == 1 and not refused


def test_a_refusal_is_not_the_answer_a_line_expects_with_exit_1(told):
    wrong, refused = told([("pending", {}, 1)], {"pending": REFUSED})
    assert len(wrong) == 1 and not refused


def test_a_line_that_needs_a_refused_command_is_not_run(script, told):
    line, needs = next(iter(script.NEEDS.items()))
    assert line in [text for text, _, _ in script.story(ROOT)]
    # The stand-in has no answer for `line`, so running it would be a failure.
    wrong, refused = told([(needs, {}, 0), (line, {}, 0)], {needs: REFUSED}, may_lack={needs})
    assert not wrong and "not run, it needs" in refused[1]
