"""CHT-2190: a ritual prompt can come from a file or stdin, so backticks
in it never meet the shell."""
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


def test_create_reads_the_prompt_from_a_file(cli_runner, tmp_path):
    f = tmp_path / "prompt.md"
    f.write_text(PROMPT, encoding="utf-8")
    result, client = _create(cli_runner, f"@{f}")
    assert result.exit_code == 0, result.output
    assert client.create_ritual.call_args.args[2] == PROMPT


def test_create_reads_the_prompt_from_stdin(cli_runner):
    result, client = _create(cli_runner, "-", input=PROMPT)
    assert result.exit_code == 0, result.output
    assert client.create_ritual.call_args.args[2] == PROMPT


def test_a_literal_at_sign_is_escaped_with_two(cli_runner):
    result, client = _create(cli_runner, "@@mention the owner")
    assert result.exit_code == 0, result.output
    assert client.create_ritual.call_args.args[2] == "@mention the owner"


def test_a_missing_file_is_a_usage_error(cli_runner, tmp_path):
    result, client = _create(cli_runner, f"@{tmp_path / 'nope.md'}")
    assert result.exit_code == 2
    client.create_ritual.assert_not_called()


def test_update_prompt_reads_a_file(cli_runner, tmp_path):
    from cli.main import cli, client
    f = tmp_path / "p.md"
    f.write_text(PROMPT, encoding="utf-8")
    client.get_rituals = MagicMock(return_value=[{"id": "r1", "name": "retro", "trigger": "every_sprint"}])
    client.update_ritual = MagicMock(return_value={"name": "retro"})
    result = cli_runner.invoke(cli, ["ritual", "update", "retro", "--prompt", f"@{f}"])
    assert result.exit_code == 0, result.output
    client.update_ritual.assert_called_once_with("r1", prompt=PROMPT)


def test_help_explains_backticks(cli_runner):
    from cli.main import cli
    result = cli_runner.invoke(cli, ["ritual", "create", "--help"])
    assert "@FILE" in result.output and "backticks" in result.output


def test_a_prompt_starting_with_a_mention_is_text(cli_runner):
    result, client = _create(cli_runner, "@bob please review the sprint before closing")
    assert result.exit_code == 0, result.output
    assert client.create_ritual.call_args.args[2] == "@bob please review the sprint before closing"


def test_an_empty_file_is_refused_by_name(cli_runner, tmp_path):
    f = tmp_path / "empty.md"
    f.write_text("  \n", encoding="utf-8")
    result, client = _create(cli_runner, f"@{f}")
    assert result.exit_code == 2
    assert "empty" in result.output and "empty.md" in result.output
    client.create_ritual.assert_not_called()


def test_empty_stdin_is_refused(cli_runner):
    result, client = _create(cli_runner, "-", input="")
    assert result.exit_code == 2
    assert "stdin is empty" in result.output
