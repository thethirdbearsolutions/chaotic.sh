"""Tests for resolve_content_value: curl-style @file and stdin on long-text flags.

Covers the helper in isolation (unit tests) and the wiring on a representative
sample of commands (integration tests).
"""
import io
from unittest.mock import MagicMock

import click
import pytest

# Imported at module scope, OUTSIDE any patch window, so it lands in the
# snapshot patch.dict('sys.modules') takes at fixture setup and survives
# teardown. Without this, when THIS FILE runs alone, the first integration
# test's patch.dict teardown evicts cli.main from sys.modules (it was
# first-imported inside that window); the next test's
# patch('cli.main.get_token') then reaches the evicted module via the
# stale `main` attribute on the still-cached `cli` package and patches an
# ORPHANED module object, while the test's own `from cli.main import cli`
# re-imports a fresh, unpatched one -> spurious "Not authenticated"
# failures that never reproduce in a full-suite run (where another file
# has already imported cli.main outside a patch window). The integration
# fixture below now builds on conftest's patched_client, whose teardown
# also prevents that (CHT-1825); this import stays as a second guard.
import cli.main  # noqa: F401  (see comment above)


# ── Unit tests for the helper ────────────────────────────────────────────────


@pytest.fixture
def resolver():
    """Import the helper lazily so test discovery doesn't depend on cli import order."""
    from cli.commands.shared import resolve_content_value
    return resolve_content_value


def test_passes_through_literal(resolver):
    assert resolver(None, None, "hello world") == "hello world"


def test_passes_through_empty_string(resolver):
    assert resolver(None, None, "") == ""


def test_passes_through_none(resolver):
    assert resolver(None, None, None) is None


def test_reads_stdin_on_dash(resolver, monkeypatch):
    monkeypatch.setattr("sys.stdin", io.StringIO("stdin body content"))
    assert resolver(None, None, "-") == "stdin body content"


def test_reads_stdin_to_eof_preserves_newlines(resolver, monkeypatch):
    monkeypatch.setattr("sys.stdin", io.StringIO("line one\nline two\n"))
    assert resolver(None, None, "-") == "line one\nline two\n"


def test_reads_file(resolver, tmp_path):
    f = tmp_path / "content.md"
    f.write_text("# Heading\n\nbody with `backticks` and $vars\n")
    assert resolver(None, None, f"@{f}") == "# Heading\n\nbody with `backticks` and $vars\n"


def test_reads_empty_file(resolver, tmp_path):
    f = tmp_path / "empty.md"
    f.write_text("")
    assert resolver(None, None, f"@{f}") == ""


def test_escape_double_at(resolver):
    assert resolver(None, None, "@@foo") == "@foo"


def test_escape_only_strips_leading_double_at(resolver):
    # @@@foo → @@foo (one level of unescape); doesn't try to read file "@foo"
    assert resolver(None, None, "@@@foo") == "@@foo"


def test_escape_for_at_username(resolver):
    # User wants literal "@alice" in a comment without it being read as a file.
    assert resolver(None, None, "@@alice") == "@alice"


def test_missing_file_raises_usage_error(resolver, tmp_path):
    missing = tmp_path / "does-not-exist.md"
    with pytest.raises(click.UsageError) as exc:
        resolver(None, None, f"@{missing}")
    assert str(missing) in str(exc.value)


def test_at_with_empty_path_raises(resolver):
    # "@" alone means try to read file with empty path — should fail clearly.
    with pytest.raises(click.UsageError):
        resolver(None, None, "@")


def test_binary_file_raises_usage_error_not_traceback(resolver, tmp_path):
    """@path pointing at a binary file (e.g. --description @screenshot.png)
    hits UnicodeDecodeError on read — a ValueError subclass, NOT OSError,
    so it used to escape as a raw traceback with empty stdout (CHT-1222
    review finding #3). Must be a clean UsageError like the missing-file
    case."""
    binary = tmp_path / "screenshot.png"
    binary.write_bytes(b"\x89PNG\r\n\x1a\n\x00\xff\xfe\xfd binary junk \xff")
    with pytest.raises(click.UsageError) as exc:
        resolver(None, None, f"@{binary}")
    assert str(binary) in str(exc.value)
    assert "UTF-8" in str(exc.value)


def test_literal_value_starting_with_hyphen(resolver):
    # Only exact "-" is stdin; "-foo" is literal.
    assert resolver(None, None, "-foo") == "-foo"


# ── Integration: helper is actually wired into commands ──────────────────────


@pytest.fixture
def patched_for_integration(patched_client, patched_auth, patched_project):
    """Minimal patches to invoke a command end-to-end without a real backend.

    Built on conftest's patched_client rather than a bare
    patch.dict('sys.modules'), so it shares that fixture's teardown of the
    package attributes patch.dict leaves stale (CHT-1825)."""
    from click.testing import CliRunner
    runner = CliRunner(env={'CHAOTIC_PROFILE': 'default'})
    yield runner, patched_client


def test_team_create_reads_description_from_file(patched_for_integration, tmp_path):
    """The wiring works: --description @file lands as file content in the API call."""
    runner, mock_client = patched_for_integration

    desc_file = tmp_path / "desc.md"
    desc_file.write_text("Multi-line\ndescription with `backticks`.")

    from cli.main import cli, client
    client.create_team = MagicMock(return_value={"id": "t1", "name": "Squad", "key": "SQ"})

    result = runner.invoke(cli, ['team', 'create', 'Squad', 'SQ', '--description', f'@{desc_file}'])

    assert result.exit_code == 0, result.output
    # Find the description argument actually passed.
    call_kwargs = client.create_team.call_args.kwargs
    call_args = client.create_team.call_args.args
    description_passed = call_kwargs.get('description') or (call_args[2] if len(call_args) > 2 else None)
    assert description_passed == "Multi-line\ndescription with `backticks`."


def test_team_create_reads_description_from_stdin(patched_for_integration):
    """--description - reads stdin."""
    runner, mock_client = patched_for_integration

    from cli.main import cli, client
    client.create_team = MagicMock(return_value={"id": "t1", "name": "Squad", "key": "SQ"})

    result = runner.invoke(
        cli,
        ['team', 'create', 'Squad', 'SQ', '--description', '-'],
        input="content from stdin\n",
    )

    assert result.exit_code == 0, result.output
    call_kwargs = client.create_team.call_args.kwargs
    call_args = client.create_team.call_args.args
    description_passed = call_kwargs.get('description') or (call_args[2] if len(call_args) > 2 else None)
    assert description_passed == "content from stdin\n"


def test_team_create_missing_file_exits_usage_error(patched_for_integration, tmp_path):
    """Missing file should produce a clear usage error."""
    runner, _ = patched_for_integration

    missing = tmp_path / "nope.md"

    from cli.main import cli
    result = runner.invoke(cli, ['team', 'create', 'Squad', 'SQ', '--description', f'@{missing}'])

    assert result.exit_code == 2
    assert str(missing) in result.output


def test_team_create_double_at_escape(patched_for_integration):
    """--description @@literal sends literal "@literal" to the API."""
    runner, _ = patched_for_integration

    from cli.main import cli, client
    client.create_team = MagicMock(return_value={"id": "t1", "name": "Squad", "key": "SQ"})

    result = runner.invoke(cli, ['team', 'create', 'Squad', 'SQ', '--description', '@@alice'])

    assert result.exit_code == 0, result.output
    call_kwargs = client.create_team.call_args.kwargs
    call_args = client.create_team.call_args.args
    description_passed = call_kwargs.get('description') or (call_args[2] if len(call_args) > 2 else None)
    assert description_passed == "@alice"


def test_team_create_binary_file_json_emits_error_json(patched_for_integration, tmp_path):
    """A binary @file under --json flows through the parameter-callback
    phase (outside every command decorator) into the Group-level --json
    handling: {"error": ...} on stdout, exit 2 — not a raw traceback with
    empty stdout (CHT-1222)."""
    import json as json_mod

    runner, _ = patched_for_integration

    binary = tmp_path / "screenshot.png"
    binary.write_bytes(b"\x89PNG\r\n\x1a\n\x00\xff\xfe\xfd")

    from cli.main import cli
    result = runner.invoke(
        cli, ['team', 'create', 'Squad', 'SQ', '--description', f'@{binary}', '--json'],
    )

    assert result.exit_code == 2
    data = json_mod.loads(result.stdout)
    assert str(binary) in data['error']


# ── Words that are posted, which may begin with an @mention (CHT-2728) ───────


@pytest.fixture
def said(monkeypatch, tmp_path):
    from cli.commands.shared import resolve_said_value
    monkeypatch.chdir(tmp_path)
    (tmp_path / "notes.md").write_text("From the file.\n\nTwo parts.\n")
    (tmp_path / "two words.md").write_text("Spaced.")
    (tmp_path / "empty.md").write_text(" \n")
    (tmp_path / "docs").mkdir()
    (tmp_path / "v1.2").mkdir()
    return lambda value: resolve_said_value(None, None, value)


@pytest.mark.parametrize("value, sent", [
    ("@notes.md", "From the file.\n\nTwo parts."),
    ("@./notes.md", "From the file.\n\nTwo parts."),
    ("@docs/../notes.md", "From the file.\n\nTwo parts."),
    ("@two words.md", "Spaced."),
    ("@./two words.md", "Spaced."),
    ("@@notes.md", "@notes.md"),
    ("@@./gone.md", "@./gone.md"),
    ("@@./gone away.md", "@./gone away.md"),
    ("@@quill", "@quill"),
    ("@@ada.smith", "@ada.smith"),
])
def test_said_reads_a_file_or_drops_the_escape(said, value, sent):
    assert said(value) == sent


@pytest.mark.parametrize("value", [
    "Done.", "", "-foo", "--", "@", "@@",
    "@quill", "@quill.1a2b3c4d", "@ada.smith", "@docs", "@quill,", "@quill请看",
    "@quill, please look", "@quill see ./gone.md", "@quill see gone.md", "@quill\nsee notes.md", "@./x is broken\nplease look", "@v1.2",
    "@@ -1,3 +1,4 @@", "@@ -1 +1 @@\n-a/b\n+c/d",
    "see @notes.md", "@quill " + "x" * 5000,
])
def test_said_leaves_other_text_alone(said, value):
    assert said(value) == value


def test_a_name_is_a_mention_even_where_a_file_is_called_that(said, tmp_path):
    (tmp_path / "quill").write_text("SECRET")
    assert said("@quill") == "@quill"
    assert said("@./quill") == "SECRET"


def test_a_dotted_name_that_is_also_a_file_is_refused(said, tmp_path):
    (tmp_path / "ada.smith").write_text("SECRET")
    with pytest.raises(click.UsageError, match="may be a mention or the file here") as exc:
        said("@ada.smith")
    assert "SECRET" not in str(exc.value)
    assert said("@./ada.smith") == "SECRET"
    assert said("@@ada.smith") == "@ada.smith"


@pytest.mark.parametrize("value", [
    "@gone.md", "@GONE.MD", "@gone.yaml", "@gone.csv", "@gone.patch", "@gone.log",
    "@./gone", "@../gone", "@~/gone.md", "@~/gone", "@/tmp/no/such/file", "@sub/gone",
    "@./my notes.md", "@/tmp/no such/notes.md",
    "@C:\\gone away.md", ".\\gone".join(["@", ""]), "@sub\\gone",
    "@docs/", "@./docs",
])
def test_said_refuses_a_path_it_cannot_read(said, value):
    with pytest.raises(click.UsageError) as exc:
        said(value)
    assert "Nothing was sent" in str(exc.value)
    assert f"write @{value}" in str(exc.value)
    assert said("@" + value) == value, "the advice must work"


def test_said_refuses_stdin_that_is_closed_or_not_text(said, monkeypatch):
    monkeypatch.setattr("sys.stdin", None)
    with pytest.raises(click.UsageError, match="it is closed"):
        said("-")
    for stream in (io.TextIOWrapper(io.BytesIO(b"\x89PNG\xff"), encoding="utf-8"),
                   io.TextIOWrapper(io.BytesIO(b"\x89PNG\xff"), encoding="utf-8", errors="surrogateescape")):
        monkeypatch.setattr("sys.stdin", stream)
        with pytest.raises(click.UsageError, match="not valid UTF-8"):
            said("-")


def test_said_reads_stdin_and_refuses_an_empty_one(said, monkeypatch):
    monkeypatch.setattr("sys.stdin", io.StringIO("piped in\n"))
    assert said("-") == "piped in"
    monkeypatch.setattr("sys.stdin", io.StringIO("piped in\n"))
    assert said("@-") == "piped in"
    monkeypatch.setattr("sys.stdin", io.StringIO(""))
    with pytest.raises(click.UsageError, match="standard input has no text"):
        said("-")
    with pytest.raises(click.UsageError, match="has no text"):
        said("@empty.md")


# Every argument that takes somebody's words.
SAYING = [
    ("issue", "comment", "content"), ("issue", "comment-edit", "content"),
    ("doc", "comment", "content"), ("doc", "comment-edit", "content"),
    ("room", "say", "text"), ("room", "end", "outcome"),
    ("room", "open", "reason"), ("room", "open", "about"),
    ("owner", "set", "said"),
]


@pytest.mark.parametrize("group, command, name", SAYING)
def test_what_is_said_can_come_from_a_file(group, command, name):
    from cli.main import cli
    found = cli.commands[group].commands[command]
    param = next(p for p in found.params if p.name == name)
    assert param.callback.__name__ == "resolve_said_value"


@pytest.mark.parametrize("value, posted", [("@{file}", "From a file."), ("@quill, look", "@quill, look")])
def test_issue_comment_posts_the_words_not_the_name(patched_for_integration, tmp_path, value, posted):
    runner, _ = patched_for_integration
    file = tmp_path / "notes.md"
    file.write_text("From a file.\n")
    from cli.main import cli, client
    client.get_issue_by_identifier = MagicMock(return_value={"id": "i1", "identifier": "ENG-1"})
    client.create_comment = MagicMock(return_value={"id": "c1"})
    result = runner.invoke(cli, ["issue", "comment", "ENG-1", value.format(file=file)])
    assert result.exit_code == 0, result.output
    client.create_comment.assert_called_once_with("i1", posted)


def test_issue_comment_with_a_missing_file_posts_nothing(patched_for_integration):
    runner, _ = patched_for_integration
    from cli.main import cli, client
    client.create_comment = MagicMock()
    result = runner.invoke(cli, ["issue", "comment", "ENG-1", "@./gone.md"])
    assert result.exit_code == 2
    assert "Nothing was sent" in result.output
    client.create_comment.assert_not_called()


def test_an_attest_note_can_come_from_a_file_or_stdin(said, monkeypatch):
    from cli.commands.shared import parse_attest_specs
    monkeypatch.setattr("sys.stdin", io.StringIO("piped\n"))
    assert parse_attest_specs(["run-tests:@notes.md", "docs:-", "seen:@quill has it"]) == [
        ("run-tests", "From the file.\n\nTwo parts."), ("docs", "piped"), ("seen", "@quill has it")]
    with pytest.raises(click.UsageError, match="Nothing was sent"):
        parse_attest_specs(["run-tests:@./gone.md"])


def _params(command, path=()):
    if isinstance(command, click.Group):
        for name, sub in command.commands.items():
            yield from _params(sub, (*path, name))
    else:
        yield from ((" ".join(path), param) for param in command.params)


# What a parameter that holds somebody's words tends to be called.
WORDS = {"about", "bio", "body", "comment", "content", "description", "message", "new_prompt",
         "note", "outcome", "prompt", "reason", "ritual_prompt", "rule", "said", "text", "words"}


def test_every_command_that_takes_words_reads_a_file():
    """Nobody should find the next one by losing what they wrote (CHT-2728)."""
    from cli.main import cli
    readers = {"resolve_content_value", "resolve_said_value"}
    found = [(path, p) for path, p in _params(cli)
             if p.name in WORDS and isinstance(p.type, click.types.StringParamType)]
    assert len(found) > 20
    missing = {f"{path} {p.name}" for path, p in found if getattr(p.callback, "__name__", "") not in readers}
    # `sprint create` ignores what it is given, and says so. `ritual create`
    # has --prompt-file, and its help says that the argument is the text itself.
    assert missing == {"sprint create description", "ritual create ritual_prompt"}
