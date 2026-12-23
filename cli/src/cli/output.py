"""What `--json` promises, kept in one place (CHT-2470).

Under `--json` stdout carries exactly one JSON value, whatever the command
does. The parts:

* `give_every_command_json` puts `--json` on each command, so none can be
  written without it.
* `json_run` holds stdout for the length of the run: anything else printed
  there, by us, by Click or by a program we start, goes to stderr, and
  `output_json` alone reaches the real one.
* A command that prints no JSON of its own still answers: with the dict or
  list it returned, or else `{"ok": true, "message": ...}`; and a failure
  with `{"error": ..., "error_code": ...}`.

So a command body only has to `return` its data and `raise Fail(...)`.
Two commands keep their own contract (`OWN_CONTRACT`): `mcp`, whose stdout
is a protocol, and `await`, documented in cli/README.md.
"""
import contextlib
import json
import os
import re
import sys
import traceback

import click

OWN_CONTRACT = ("await", "mcp")

# How much of what a command printed goes in the JSON when it said nothing
# else: enough for a message, not a whole install log.
_TAIL = 2000


class Fail(click.ClickException):
    """A command can't do what was asked: what happened, a stable code for
    scripts, and what to run next. "Error: ..." on stderr and exit 1, or
    under --json `{"error", "error_code", "hint"}`."""

    def __init__(self, message: str, error_code: str, hint: str | None = None, **extra):
        super().__init__(message)
        self.extra = extra  # more fields for the JSON object
        self.error_code = error_code
        self.hint = hint

    def show(self, file=None):
        super().show(file)
        if self.hint:
            click.echo(self.hint, file=file or sys.stderr)


def is_json_output() -> bool:
    """Check if JSON output mode is enabled."""
    ctx = click.get_current_context(silent=True)
    if ctx and ctx.obj:
        return ctx.obj.get('json', False)
    return False


class _Tee:
    """stderr, remembering the end of what was written to it."""

    def __init__(self, stream):
        self._stream = stream
        self.tail = ""

    def write(self, text):
        self.tail = (self.tail + text)[-2 * _TAIL:]
        return self._stream.write(text)

    def __getattr__(self, name):
        return getattr(self._stream, name)


class _Run:
    """One `--json` run: the real stdout, and whether it has its value."""

    def __init__(self):
        self.stdout = sys.stdout
        self.answered = False
        self.tee = _Tee(sys.stderr)

    def message(self) -> str:
        text = click.unstyle(self.tee.tail).strip()
        return text if len(text) <= _TAIL else "..." + text[-_TAIL:]


_run: _Run | None = None


def output_json(data):
    """Print the command's one JSON value on stdout."""
    text = json.dumps(data, indent=2, default=str)
    if _run is None:
        click.echo(text)
        return
    _run.answered = True
    click.echo(text, file=_run.stdout)


@contextlib.contextmanager
def _child_output_to_stderr(run: _Run):
    """Programs we start inherit file descriptor 1, not sys.stdout: point
    it at stderr too, and keep the real one for `output_json`. Only when
    sys.stdout is that descriptor (under a test runner it is not)."""
    try:
        real = run.stdout.fileno() == 1 and sys.stderr.fileno() == 2
    except (AttributeError, OSError, ValueError):
        real = False
    if not real:
        yield
        return
    run.stdout.flush()
    saved = os.dup(1)
    os.dup2(2, 1)
    run.stdout = os.fdopen(os.dup(saved), "w", encoding="utf-8")
    try:
        yield
    finally:
        with contextlib.suppress(BrokenPipeError):
            run.stdout.close()
        os.dup2(saved, 1)
        os.close(saved)


def json_run(invoke, error_fields) -> int:
    """Run `invoke()` (the CLI, not standalone) with one JSON value on
    stdout however it ends, and give the exit code."""
    global _run
    before, run = _run, _Run()
    _run = run
    try:
        with _child_output_to_stderr(run), \
             contextlib.redirect_stdout(run.tee), contextlib.redirect_stderr(run.tee):
            code, fallback = _outcome(invoke, run, error_fields)
            if not run.answered:
                output_json(fallback)
            return code
    finally:
        _run = before


def _outcome(invoke, run: _Run, error_fields) -> tuple[int, object]:
    """The exit code, and the value to print if the command printed none."""
    try:
        value = invoke()
    except click.ClickException as e:
        # Click's own parse errors arrive here too: they happen before any
        # command's decorators run (CHT-1222).
        if not getattr(e, "quiet_json", False):
            e.show()  # Click's usage and error text, on stderr
        return e.exit_code, error_fields(e)
    except click.exceptions.Abort:
        click.echo("Aborted!", err=True)
        return 1, {"error": "Aborted.", "error_code": "aborted"}
    except SystemExit as e:
        if not e.code:
            return 0, _done(run)
        if isinstance(e.code, str):
            click.echo(e.code, err=True)
        text = re.sub(r"^Error: ", "", run.message())
        return e.code if isinstance(e.code, int) else 1, {
            "error": text or f"The command failed (exit {e.code}).", "error_code": "command_error"}
    except Exception as e:
        traceback.print_exc()
        return 1, error_fields(e)
    # Not standalone, Click returns what the command returned, or the code
    # when ctx.exit(code) was called.
    if isinstance(value, int) and not isinstance(value, bool):
        return value, _done(run) if value == 0 else {
            "error": run.message() or f"The command failed (exit {value}).", "error_code": "command_error"}
    return 0, value if isinstance(value, (dict, list)) else _done(run)


def _done(run: _Run) -> dict:
    message = run.message()
    return {"ok": True, **({"message": message} if message else {})}


def json_result(build):
    """For a command whose answer has to be fetched: under --json, `build`
    is called with the command's own arguments once its body is done, and
    what it returns is the command's JSON. Sits directly above `def`, under
    @handle_error, so a failure in `build` is reported like any other. A
    body that has the data already just returns it."""
    import functools

    def decorator(f):
        @functools.wraps(f)
        def wrapper(*args, **kwargs):
            ret = f(*args, **kwargs)
            if ret is None and is_json_output():
                ret = build(*args, **kwargs)
            return ret
        return wrapper
    return decorator


# ── Which runs are --json runs ──────────────────────────────────────────


def _json_flag(ctx, param, value):
    if value:
        ctx.ensure_object(dict)
        ctx.obj["json"] = True


def _yes_flag(ctx, param, value):
    if value:
        ctx.ensure_object(dict)
        ctx.obj["yes"] = True


def yes_option(f):
    """`--yes` on a command that asks first, as well as on `chaotic`
    itself: what `confirm_action` reads (CHT-2281)."""
    return click.option("--yes", "-y", is_flag=True, expose_value=False, callback=_yes_flag,
                        help="Don't ask first")(f)


def give_every_command_json(group, path=()):
    """Add `--json` to every command under `group`, so it works after the
    command's name as well as before it."""
    for name, cmd in group.commands.items():
        here = path + (name,)
        if here[0] in OWN_CONTRACT:
            continue
        if isinstance(cmd, click.Group):
            give_every_command_json(cmd, here)
            if not cmd.invoke_without_command:
                continue
        if not any("--json" in p.opts for p in cmd.params):
            cmd.params.append(click.Option(
                ["--json", "json_output"], is_flag=True, expose_value=False, callback=_json_flag,
                help="Output as JSON instead of formatted text; all other output goes to stderr."))


def asks_for_json(group, args) -> bool:
    """Is this a --json run? Read from the arguments, because parsing them
    can itself fail and that failure must be JSON too. Follows the command
    named so far, so a `--json` that is another option's value
    (`--title --json`) or comes after `--` is not taken for the flag
    (CHT-2313). False where stdout isn't ours to hold."""
    cmd, found, i = group, False, 0
    while i < len(args) and args[i] != "--":
        arg = args[i]
        if arg in ("--help", "--version"):
            return False
        if arg == "--json":
            found = True
        elif arg == "--profile":
            i += 1  # Taken anywhere, whatever the command: see ProfileGroup.
        elif arg.startswith("-"):
            option = next((p for p in cmd.params if isinstance(p, click.Option) and arg in p.opts), None)
            if option and not (option.is_flag or option.count or option._flag_needs_value):
                i += option.nargs
        elif isinstance(cmd, click.Group) and arg in cmd.commands:
            if cmd is group and arg in OWN_CONTRACT:
                return False
            cmd = cmd.commands[arg]
        i += 1
    return found
