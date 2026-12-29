"""The whole command tree, walked (CHT-2470).

What `chaotic` promises a script, checked on every command at once rather
than one command at a time: under --json stdout is one JSON value whatever
happens, a failure in it says what happened and carries a code, and the
exit code is 0, 1 or 2. And what it promises a reader: a `chaotic ...` in
our words is a command that exists. A new command is covered by existing.

e2e/test_every_command.py is the other half: each command succeeding
against a real server.
"""
import json
import re
from pathlib import Path
from unittest.mock import patch

import click
import httpx
import pytest

from cli.main import cli
from cli.aliases import subcommand
from cli.output import OWN_CONTRACT

REPO = Path(__file__).resolve().parents[2]


def leaves(group=cli, path=()):
    for name, cmd in group.commands.items():
        if isinstance(cmd, click.Group):
            if cmd.invoke_without_command:
                yield path + (name,), cmd
            yield from leaves(cmd, path + (name,))
        else:
            yield path + (name,), cmd


COMMANDS = {" ".join(path): (path, cmd) for path, cmd in leaves()}

# Not run here: these act on this machine (its services, its installed
# packages) or wait on a browser. They have their own suites, with those
# mocked; that they take --json is still checked.
ACTS_ON_THIS_MACHINE = ("system", "upgrade", "init")

WALKED = [name for name, (path, _) in COMMANDS.items()
          if path[0] not in OWN_CONTRACT + ACTS_ON_THIS_MACHINE]


def _value(param, tmp_path):
    kind = param.type
    if isinstance(kind, click.Choice):
        return str(kind.choices[0])
    if isinstance(kind, (click.types.IntParamType, click.types.FloatParamType, click.IntRange)):
        return "1"
    if isinstance(kind, (click.Path, click.File)):
        path = tmp_path / "given.txt"
        path.write_text("x")
        return str(path)
    return {"status": "todo"}.get(param.name, "x")


def _args(cmd, tmp_path):
    """The least a command can be given: its required arguments."""
    args = []
    for param in cmd.params:
        if "--yes" in param.opts:
            args.append("--yes")  # past the question, to what it does
        elif param.required or param.name in ("identifier", "identifiers"):
            args += [param.opts[0]] if isinstance(param, click.Option) else []
            args += [_value(param, tmp_path)] * max(param.nargs, 1)
    return args


SETUPS = {
    "signed out": {},
    "no team": {"key": True},
    "ready": {"key": True, "current_team": "t1", "current_project": "p1"},
}


def _refuse(status, body):
    return lambda request: httpx.Response(status, **body)


SERVERS = {
    "down": None,
    "refuses": _refuse(403, {"json": {"detail": "No."}}),
    "has none of it": _refuse(404, {"json": {"detail": "Not found"}}),
    "breaks": _refuse(500, {"text": "Internal Server Error"}),
    "answers nonsense": _refuse(200, {"json": {}}),
    "has nothing yet": _refuse(200, {"json": []}),
}


def _run(cli_runner, monkeypatch, tmp_path, args, setup, server):
    from cli import client as client_mod
    from cli import config

    for name in ("CHAOTIC_API_URL", "CHAOTIC_TEAM", "CHAOTIC_PROJECT"):
        monkeypatch.delenv(name, raising=False)
    wanted = dict(SETUPS[setup])
    if wanted.pop("key", None):
        wanted["api_key"] = "ck_" + "a" * 32
    # A home of its own: what is saved there must not sign in the next test.
    monkeypatch.setattr(config, "GLOBAL_CONFIG_DIR", tmp_path / "home")
    config.save_global_config({"api_url": "http://chaotic.invalid/api", **wanted})
    monkeypatch.setattr(client_mod.Client, "_sleep", staticmethod(lambda s: None))

    def handle(request):
        if SERVERS[server] is None:
            raise httpx.ConnectError("refused", request=request)
        return SERVERS[server](request)

    real = httpx.Client
    with patch("httpx.Client", lambda **kw: real(**{**kw, "transport": httpx.MockTransport(handle)})), \
         patch("webbrowser.open", return_value=True):
        return cli_runner.invoke(cli, args, input="")


# Answers no Chaotic server gives: a crash is fair, if it is one JSON value.
MAKES_NO_SENSE = ("answers nonsense", "has nothing yet")


def _problem(result, name, may_crash=False) -> str | None:
    try:
        value = json.loads(result.stdout)
    except ValueError:
        return f"stdout is not one JSON value: {result.stdout[:200]!r}"
    if result.exit_code not in (0, 1, 2):
        return "not an exit code we have"
    if not (isinstance(value, dict) and "error" in value):
        if name == "ritual pending" or not result.exit_code:  # exits 1 while one waits: `waiting`
            return None
        # A batch says which items failed, each with its error and code.
        failed = [r for r in value.get("results", []) if not r["success"]] if isinstance(value, dict) else []
        return None if failed and all(r["error"] and r["error_code"] for r in failed) else f"no error in {value}"
    if result.exit_code == 0:
        return f"though it failed: {value}"
    if not (isinstance(value["error"], str) and value["error"] and value.get("error_code")):
        return f"half an error: {value}"
    if value["error_code"] == "internal_error" and not may_crash:
        return f"crashed: {value['error']}"
    return None


CASES = [("signed out", "down"), ("no team", "down")] + [("ready", s) for s in SERVERS]


@pytest.mark.parametrize("name", WALKED)
def test_one_json_value_whatever_happens(cli_runner, monkeypatch, tmp_path, name):
    path, cmd = COMMANDS[name]
    wrong = []
    usual, mistyped = [*path, *_args(cmd, tmp_path), "--json"], ["--json", *path, "--no-such-flag"]
    for args, setup, server in [(usual, *case) for case in CASES] + [(mistyped, "ready", "down")]:
        result = _run(cli_runner, monkeypatch, tmp_path, args, setup, server)
        problem = _problem(result, name, may_crash=server in MAKES_NO_SENSE)
        if problem:
            wrong.append(f"{setup}, server {server}: chaotic {' '.join(args)}\n    exit {result.exit_code}, {problem}")
    assert not wrong, "\n".join(wrong)


@pytest.mark.parametrize("name", WALKED)
def test_a_failure_in_words_goes_to_stderr(cli_runner, monkeypatch, tmp_path, name):
    """So `x=$(chaotic ...)` never captures an error as if it were the answer."""
    path, cmd = COMMANDS[name]
    result = _run(cli_runner, monkeypatch, tmp_path, [*path, *_args(cmd, tmp_path)], "ready", "refuses")
    if result.exit_code:
        assert "Error: " in result.stderr or "Aborted!" in result.stderr, (result.stdout, result.stderr)
        assert "No." not in result.stdout


def test_every_command_takes_json():
    missing = [name for name, (path, cmd) in COMMANDS.items()
               if path[0] not in OWN_CONTRACT and not any("--json" in p.opts for p in cmd.params)]
    assert not missing


# ── Commands our own words name ─────────────────────────────────────────

# `chaotic issue close APP-1 --attest ...`, up to where the command ends.
_NAMED = re.compile(r"(?<![\w./-])chaotic((?:[ \t]+(?!chaotic\b)[^\s`'\"|;&()<>#\\,.:]+)+)")

SOURCES = [
    *(REPO / "cli" / "src").rglob("*.py"), *(REPO / "backend" / "app").rglob("*.py"),
    *(REPO / "docs").glob("*.md"), REPO / "README.md", REPO / "cli" / "README.md", REPO / "CLAUDE.md",
]


def unknown_command(text: str) -> str | None:
    """Why `chaotic <text>` isn't something you can run, or None. Reads
    the command, then its options; a word that can't be judged (a
    placeholder, prose after a lone "chaotic") ends the reading."""
    cmd = cli
    words = text.split()
    i = 0
    while i < len(words):
        word = words[i]
        if word.startswith("-") and len(word) > 1:
            option = word.split("=")[0]
            known = {o for p in (*cmd.params, *cli.params) for o in (*p.opts, *p.secondary_opts)}
            if word == "--":
                return None
            if re.fullmatch(r"--?[a-z][a-z-]*", option) and option not in known | {"--help"}:
                return f"no option {option}"
            taken = next((p for p in (*cmd.params, *cli.params) if option in p.opts), None)
            if taken is not None and not getattr(taken, "is_flag", False) and "=" not in word:
                i += 1
        elif isinstance(cmd, click.Group):
            # A group's hidden other names count too (`team switch`, CHT-483).
            found = subcommand(cmd, word)
            if found is None:
                return f"no command {word!r}" if re.fullmatch(r"[a-z][a-z-]*", word) else None
            cmd = found
        i += 1
    return None


def test_the_reader_of_commands_reads():
    assert unknown_command("issue close APP-1") is None
    assert unknown_command("--json issue list --status todo") is None
    assert unknown_command("sprint delete") == "no command 'delete'"
    assert unknown_command("issue list --nope") == "no option --nope"
    assert unknown_command("team switch ENG") is None
    assert unknown_command("team switch ENG --nope") == "no option --nope"


def _named_commands(path: Path):
    text = path.read_text(encoding="utf-8")
    if path.suffix == ".md":
        # Only what is set as code: prose says "chaotic groups".
        spans = [m for m in re.finditer(r"```.*?```|`[^`\n]+`", text, re.S)]
        pieces = [(m.start(), m.group()) for m in spans]
    else:
        # Between quotes of some kind, or on a line of its own in help text.
        pieces = [(m.start(), m.group()) for m in re.finditer(
            r"`chaotic [^`]+`|'chaotic [^'\n]+'|^[ \t]+chaotic [^\n]+", text, re.M)]
    for start, piece in pieces:
        for m in _NAMED.finditer(piece):
            yield text.count("\n", 0, start + m.start()) + 1, m.group(1).strip()


# Named to say it does not exist, or as it was.
NOT_ADVICE = {"sprint delete", "https"}  # `claude mcp add chaotic https://...`


def test_our_words_name_commands_that_exist():
    wrong = [
        f"{path.relative_to(REPO)}:{line}: chaotic {text} ({why})"
        for path in SOURCES
        for line, text in _named_commands(path)
        if text not in NOT_ADVICE and (why := unknown_command(text))
    ]
    assert not wrong, "\n".join(wrong)


def test_a_command_that_asks_first_takes_yes():
    """`chaotic issue delete APP-1 --yes`, not only `chaotic --yes issue
    delete APP-1` (CHT-2281)."""
    import inspect

    asks = {name: cmd for name, (path, cmd) in COMMANDS.items() if path[0] not in ACTS_ON_THIS_MACHINE
            and "confirm_action(" in inspect.getsource(inspect.unwrap(cmd.callback))}
    assert "issue delete" in asks and "agent deactivate" in asks
    assert not [name for name, cmd in asks.items() if not any("--yes" in p.opts for p in cmd.params)]


# ── The run itself (cli/output.py) ──────────────────────────────────────


def _toy(body):
    """A `chaotic toy [--title T] [--yes]` that does `body`."""
    from cli.main import ProfileGroup
    from cli.output import give_every_command_json, yes_option

    @click.group(cls=ProfileGroup)
    @click.pass_context
    def top(ctx):
        ctx.ensure_object(dict)

    @top.command()
    @click.option("--title")
    @click.option("--version", expose_value=False)
    @yes_option
    def toy(title):
        return body(title)

    give_every_command_json(top)
    return top


def test_a_command_answers_with_what_it_returns(cli_runner):
    result = cli_runner.invoke(_toy(lambda t: {"title": t}), ["toy", "--title", "x", "--json"])
    assert json.loads(result.stdout) == {"title": "x"} and result.exit_code == 0


def test_one_that_returns_nothing_says_what_it_printed(cli_runner):
    result = cli_runner.invoke(_toy(lambda t: print("Done.")), ["toy", "--json"])
    assert json.loads(result.stdout) == {"ok": True, "message": "Done."}
    assert result.stderr == "Done.\n"


def test_fail_carries_its_code_and_what_to_run(cli_runner):
    from cli.output import Fail

    def body(_):
        raise Fail("No such thing.", "thing_not_found", hint="Run `chaotic status`.", thing="x")

    result = cli_runner.invoke(_toy(body), ["toy", "--json"])
    assert result.exit_code == 1
    assert json.loads(result.stdout) == {"error": "No such thing.", "error_code": "thing_not_found",
                                         "hint": "Run `chaotic status`.", "thing": "x"}
    result = cli_runner.invoke(_toy(body), ["toy"])
    assert result.exit_code == 1 and result.stdout == ""
    assert result.stderr == "Error: No such thing.\nRun `chaotic status`.\n"


def test_a_crash_is_still_one_json_value(cli_runner):
    result = cli_runner.invoke(_toy(lambda t: 1 / 0), ["toy", "--json"])
    assert result.exit_code == 1 and json.loads(result.stdout)["error_code"] == "internal_error"
    assert "ZeroDivisionError" in result.stderr


@pytest.mark.parametrize("args, asks", [
    (["toy", "--json"], True), (["--json", "toy"], True), (["toy", "--yes", "--json"], True),
    (["toy", "--title", "--json"], False), (["toy", "--title", "x", "--json"], True),
    (["toy", "--title=x", "--json"], True), (["toy", "--", "--json"], False),
    (["toy", "--profile", "--json"], False), (["toy", "--json", "--help"], False), (["toy"], False),
    (["--version", "--json"], False), (["toy", "--version", "3", "--json"], True),
])
def test_which_runs_are_json_runs(args, asks):
    """`--json` as another option's value isn't the flag (CHT-2313)."""
    from cli.output import asks_for_json

    assert bool(asks_for_json(_toy(None), args)) is asks


def test_what_a_program_we_start_prints_stays_off_stdout(tmp_path):
    """It writes to file descriptor 1, past sys.stdout."""
    import subprocess
    import sys

    script = tmp_path / "run.py"
    script.write_text(
        "import subprocess, sys\n"
        "from cli.output import json_run, output_json\n"
        "def go():\n"
        "    subprocess.run([sys.executable, '-c', 'print(\"building\")'])\n"
        "    return {'built': True}\n"
        "sys.exit(json_run(go, None))\n")
    done = subprocess.run([sys.executable, str(script)], capture_output=True, text=True)
    assert done.returncode == 0, done.stderr
    assert json.loads(done.stdout) == {"built": True}
    assert done.stderr == "building\n"


@pytest.mark.parametrize("stdin, stdout, stderr", [(True, True, False), (True, False, True), (False, True, True)])
def test_a_json_run_does_not_change_who_is_at_the_terminal(monkeypatch, stdin, stdout, stderr):
    """The server exempts a person at a terminal from some rules, so
    `--json > file` must not claim there is one (CHT-1302)."""
    import io
    import sys

    from cli.output import at_a_terminal, json_run

    def stream(tty):
        s = io.StringIO()
        s.isatty = lambda: tty
        return s

    out = stream(stdout)
    monkeypatch.setattr(sys, "stdin", stream(stdin))
    monkeypatch.setattr(sys, "stdout", out)
    monkeypatch.setattr(sys, "stderr", stream(stderr))
    before = at_a_terminal()
    assert json_run(lambda: {"person": at_a_terminal()}, None) == 0
    assert json.loads(out.getvalue()) == {"person": before} == {"person": stdin and stdout}


def test_stderr_closed_or_reader_gone(tmp_path):
    import subprocess
    import sys

    script = tmp_path / "run.py"
    script.write_text("import sys\nfrom cli.output import json_run\n"
                      "sys.exit(json_run(lambda: {'a': 'x' * 200000}, None))\n")
    run = f"{sys.executable} {script}"
    closed = subprocess.run(f"{run} 2>&-", shell=True, capture_output=True, text=True)
    assert closed.returncode == 0 and json.loads(closed.stdout)["a"]
    gone = subprocess.run(f"{run} | true", shell=True, capture_output=True, text=True)
    assert gone.stderr == ""


# Open for reading only: refuses writes where there is no /dev/full too.
NO_STDERR = ["2</dev/null", "2>&-", *(["2>/dev/full"] if Path("/dev/full").exists() else [])]


@pytest.mark.parametrize("unbuffered", ["", "1"])
@pytest.mark.parametrize("stderr", NO_STDERR)
def test_stderr_that_refuses_writes(tmp_path, monkeypatch, stderr, unbuffered):
    # Unbuffered hides what is left in the buffer as Python shuts down.
    monkeypatch.setenv("PYTHONUNBUFFERED", unbuffered)
    import subprocess
    import sys

    script = tmp_path / "run.py"
    script.write_text("import sys, click\nfrom cli.main import error_fields\nfrom cli.output import Fail, json_run\n"
                      "def ok():\n    click.echo('a note', err=True)\n    return {'a': 1}\n"
                      "def bad():\n    click.echo('a note', err=True)\n    raise Fail('No.', 'nope')\n"
                      "sys.exit(json_run(ok if sys.argv[1] == 'ok' else bad, error_fields))\n")
    for name, field, code in (("ok", "a", 0), ("bad", "error_code", 1)):
        done = subprocess.run(f"{sys.executable} {script} {name} {stderr}", shell=True, capture_output=True, text=True)
        assert field in json.loads(done.stdout), name
        assert done.returncode == code, name


@pytest.mark.parametrize("stderr", NO_STDERR)
def test_so_does_one_that_writes_its_own_stdout(stderr):
    import subprocess
    import sys

    done = subprocess.run(f"{sys.executable} -c 'from cli.main import cli; cli()' await issue --json {stderr}",
                          shell=True, capture_output=True, text=True)
    assert json.loads(done.stdout)["error_code"] == "usage_error"
    assert done.returncode == 2


@pytest.mark.parametrize("closed", [False, True])
def test_a_notice_await_cannot_say_does_not_end_the_wait(monkeypatch, capsys, closed):
    """It says that it tries again, say, and goes on (CHT-2654)."""
    import io
    import sys

    from cli.commands.await_poll import _stderr

    class Full(io.StringIO):
        def write(self, text):
            raise OSError(28, "No space left on device")

    monkeypatch.setattr(sys, "stderr", None if closed else Full())
    _stderr("await: retrying")
    assert capsys.readouterr().out == ""


def test_system_never_prompts_under_json(cli_runner):
    from cli.system import _confirm_action

    result = cli_runner.invoke(_toy(lambda t: _confirm_action("Apply these changes?")), ["toy", "--json"], input="y\n")
    assert result.exit_code == 2 and json.loads(result.stdout)["error_code"] == "confirmation_required"


def test_await_answers_a_mistyped_line_in_json(cli_runner):
    result = cli_runner.invoke(cli, ["await", "issue", "--json"])
    assert result.exit_code == 2 and json.loads(result.stdout)["error_code"] == "usage_error"


def test_no_command_calls_a_refusal_success(cli_runner, monkeypatch, tmp_path):
    """When the server refuses every request, nothing may exit 0 but what
    only touches this machine."""
    local = ("config ", "profile ", "auth logout", "auth set-key", "auth clear-key", "status",
             "project update", "template install", "sleep")  # nothing asked of the server
    calm = []
    for name in WALKED:
        path, cmd = COMMANDS[name]
        result = _run(cli_runner, monkeypatch, tmp_path, [*path, *_args(cmd, tmp_path), "--json"], "ready", "refuses")
        if result.exit_code == 0 and not name.startswith(local):
            calm.append(f"{name}: {result.stdout[:200]}")
    assert not calm, "\n".join(calm)
