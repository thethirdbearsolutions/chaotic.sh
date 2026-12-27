"""CHT-2190: a ritual prompt can come from --prompt-file (a file or
stdin), so backticks and $VARS in it never meet the shell. RITUAL_PROMPT
itself stays literal text: "@bob" is a prompt, never a file."""
from unittest.mock import MagicMock

import pytest


@pytest.fixture(autouse=True)
def mock_dependencies(patched_client, patched_auth, patched_project):
    yield


PROMPT = "Run `chaotic doc create` and link the doc. Costs $5."
NOT_IN_LIMBO = {"in_limbo": False, "pending_rituals": [], "completed_rituals": []}


def _create(cli_runner, *args, **kw):
    from cli.main import cli, client
    client.get_limbo_status = MagicMock(return_value=NOT_IN_LIMBO)
    client.create_ritual = MagicMock(return_value={"id": "r1", "name": "retro"})
    result = cli_runner.invoke(cli, ["ritual", "create", "retro", *args], **kw)
    return result, client


def _update(cli_runner, *args, **kw):
    from cli.main import cli, client
    client.get_rituals = MagicMock(return_value=[{"id": "r1", "name": "retro", "trigger": "every_sprint"}])
    client.update_ritual = MagicMock(return_value={"name": "retro"})
    return cli_runner.invoke(cli, ["ritual", "update", "retro", *args], **kw), client


def test_create_reads_the_prompt_file_exactly(cli_runner, tmp_path):
    f = tmp_path / "prompt.md"
    f.write_text(PROMPT + "\n", encoding="utf-8")
    result, client = _create(cli_runner, "--prompt-file", str(f))
    assert result.exit_code == 0, result.output
    # The file's trailing newline is not part of the prompt.
    assert client.create_ritual.call_args.args[2] == PROMPT


def test_a_path_with_a_space(cli_runner, tmp_path):
    f = tmp_path / "my prompt.md"
    f.write_text(PROMPT, encoding="utf-8")
    result, client = _create(cli_runner, "--prompt-file", str(f))
    assert result.exit_code == 0, result.output
    assert client.create_ritual.call_args.args[2] == PROMPT


def test_create_reads_stdin(cli_runner):
    result, client = _create(cli_runner, "--prompt-file", "-", input=PROMPT + "\n\n")
    assert result.exit_code == 0, result.output
    assert client.create_ritual.call_args.args[2] == PROMPT


@pytest.mark.parametrize("text", ["@bob", "@alice,@bob", "@bob please review", "-", "@", "@@x"])
def test_the_argument_is_always_literal(cli_runner, tmp_path, monkeypatch, text):
    """A file named like a mention is never read (PR #717 review 1-3)."""
    monkeypatch.chdir(tmp_path)
    (tmp_path / "bob").write_text("SECRET", encoding="utf-8")
    result, client = _create(cli_runner, text)
    assert result.exit_code == 0, result.output
    assert client.create_ritual.call_args.args[2] == text


def test_prompt_and_file_together_is_a_usage_error(cli_runner, tmp_path):
    f = tmp_path / "p.md"
    f.write_text(PROMPT, encoding="utf-8")
    result, client = _create(cli_runner, "inline", "--prompt-file", str(f))
    assert result.exit_code == 2
    client.create_ritual.assert_not_called()


def test_neither_is_a_usage_error(cli_runner):
    result, client = _create(cli_runner)
    assert result.exit_code == 2
    assert "not both" not in result.output and "--prompt-file PATH" in result.output
    client.create_ritual.assert_not_called()


def test_a_missing_file_is_a_usage_error(cli_runner, tmp_path):
    result, client = _create(cli_runner, "--prompt-file", str(tmp_path / "nope.md"))
    assert result.exit_code == 2
    assert "nope.md" in result.output
    client.create_ritual.assert_not_called()


@pytest.mark.parametrize("content", ["", "  \n\n"])
def test_an_empty_file_is_refused_by_name(cli_runner, tmp_path, content):
    f = tmp_path / "empty.md"
    f.write_text(content, encoding="utf-8")
    result, client = _create(cli_runner, "--prompt-file", str(f))
    assert result.exit_code == 2
    assert "empty.md" in result.output and "empty" in result.output
    client.create_ritual.assert_not_called()


def test_empty_stdin_is_refused(cli_runner):
    result, client = _create(cli_runner, "--prompt-file", "-", input="")
    assert result.exit_code == 2
    assert "stdin is empty" in result.output
    client.create_ritual.assert_not_called()


def test_empty_file_json_error_shape(cli_runner, tmp_path):
    import json
    f = tmp_path / "empty.md"
    f.write_text("", encoding="utf-8")
    result, _ = _create(cli_runner, "--prompt-file", str(f), "--json")
    assert result.exit_code == 2
    assert json.loads(result.stdout)["error_code"] == "usage_error"


def test_update_prompt_file(cli_runner, tmp_path):
    f = tmp_path / "p.md"
    f.write_text(PROMPT + "\n", encoding="utf-8")
    result, client = _update(cli_runner, "--prompt-file", str(f))
    assert result.exit_code == 0, result.output
    client.update_ritual.assert_called_once_with("r1", prompt=PROMPT)


def test_update_empty_prompt_file_is_refused_not_no_changes(cli_runner, tmp_path):
    f = tmp_path / "empty.md"
    f.write_text("", encoding="utf-8")
    result, client = _update(cli_runner, "--prompt-file", str(f))
    assert result.exit_code == 2
    assert "No changes" not in result.output
    client.update_ritual.assert_not_called()


def test_update_prompt_still_reads_at_file(cli_runner, tmp_path):
    f = tmp_path / "p.md"
    f.write_text(PROMPT, encoding="utf-8")
    result, client = _update(cli_runner, "--prompt", f"@{f}")
    assert result.exit_code == 0, result.output
    client.update_ritual.assert_called_once_with("r1", prompt=PROMPT)


def test_help_explains_backticks(cli_runner):
    from cli.main import cli
    result = cli_runner.invoke(cli, ["ritual", "create", "--help"])
    assert "--prompt-file" in result.output and "backticks" in result.output


def test_update_reads_the_file_before_any_request(cli_runner, tmp_path):
    from cli.main import cli, client
    client.get_rituals = MagicMock()
    result = cli_runner.invoke(cli, ["ritual", "update", "retro", "--prompt-file", str(tmp_path / "nope.md")])
    assert result.exit_code == 2
    client.get_rituals.assert_not_called()


def test_stdin_from_a_terminal_hints_how_to_end_it_on_stderr(monkeypatch, capsys):
    """PR #717 re-review N4: reading the prompt from an interactive stdin
    says how to end it, on stderr, so --json stdout stays clean."""
    import io
    import sys

    from cli.commands.ritual_setup import _read_prompt_file

    class TtyStdin(io.StringIO):
        def isatty(self):
            return True

    monkeypatch.setattr(sys, "stdin", TtyStdin(PROMPT + "\n"))
    assert _read_prompt_file("-") == PROMPT
    out, err = capsys.readouterr()
    assert out == ""
    assert "Ctrl-D" in err


def test_piped_stdin_gets_no_hint(monkeypatch, capsys):
    import io
    import sys

    from cli.commands.ritual_setup import _read_prompt_file

    monkeypatch.setattr(sys, "stdin", io.StringIO(PROMPT))
    assert _read_prompt_file("-") == PROMPT
    assert capsys.readouterr().err == ""
