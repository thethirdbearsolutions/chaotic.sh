"""`chaotic quota`, and its line after `issue ready` and `issue start` (CHT-2371)."""
import json
from unittest.mock import MagicMock

import httpx
import pytest

from cli.client import APIError

LINE = "Week's quota: 36% used, 30% of the week gone."
FRESH = {"line": LINE, "used_percent": 36.0, "stale": False}


@pytest.fixture
def client(patched_client, patched_auth, patched_project):
    from cli.main import client

    client.get_quota = MagicMock(return_value=FRESH)
    client.get_ready_issues = MagicMock(return_value=[])
    client.get_project = MagicMock(return_value={"id": "p"})
    client.get_issue_by_identifier = MagicMock(return_value={"id": "i1", "identifier": "ENG-1"})
    client.get_me = MagicMock(return_value={"id": "u1"})
    client.update_issue = MagicMock(return_value={"id": "i1"})
    return client


def _run(cli_runner, *args):
    from cli.main import cli

    result = cli_runner.invoke(cli, list(args))
    assert result.exit_code == 0, result.output
    return result


def _flat(result):
    return " ".join(result.output.split())


def test_quota_shows_the_line(cli_runner, client):
    assert LINE in _flat(_run(cli_runner, "quota"))


def test_quota_with_no_reading_says_how_to_report_one(cli_runner, client):
    client.get_quota.return_value = {"line": None, "stale": False}
    assert "chaotic quota report <percent used> --resets <when>" in _flat(_run(cli_runner, "quota"))


def test_report_sends_the_reading(cli_runner, client):
    client.report_quota = MagicMock(return_value=FRESH)
    assert LINE in _flat(_run(cli_runner, "quota", "report", "36", "--resets", "1798412400"))
    client.report_quota.assert_called_once_with(36.0, "1798412400", None)


def test_report_a_free_reset(cli_runner, client):
    client.report_quota = MagicMock(return_value=FRESH)
    _run(cli_runner, "quota", "report", "36", "--free-reset", "2027-03-12")
    client.report_quota.assert_called_once_with(36.0, None, "2027-03-12")


def test_report_json(cli_runner, client):
    client.report_quota = MagicMock(return_value=FRESH)
    assert json.loads(_run(cli_runner, "quota", "report", "36", "--json").stdout) == FRESH


@pytest.mark.parametrize("number", ["nan", "inf"])
def test_report_refuses_what_is_not_a_number(cli_runner, client, number):
    from cli.main import cli

    client.report_quota = MagicMock()
    result = cli_runner.invoke(cli, ["quota", "report", number])
    assert result.exit_code == 2 and "must be a number" in _flat(result)
    client.report_quota.assert_not_called()


def test_json(cli_runner, client):
    assert json.loads(_run(cli_runner, "quota", "--json").stdout) == FRESH


@pytest.mark.parametrize("args", [("ready",), ("start", "ENG-1")])
def test_ready_and_start_end_with_the_line(cli_runner, client, args):
    assert _flat(_run(cli_runner, "issue", *args)).endswith(LINE)


def test_a_stale_reading_asks_for_a_fresh_one(cli_runner, client):
    client.get_quota.return_value = {**FRESH, "stale": True}
    assert "Report the current number with: chaotic quota report" in _flat(_run(cli_runner, "issue", "ready"))


def test_ready_json_keeps_stdout_clean(cli_runner, client):
    result = _run(cli_runner, "issue", "ready", "--json")
    assert json.loads(result.stdout) == [] and LINE in " ".join(result.stderr.split())


@pytest.mark.parametrize("error", [
    APIError("Not Found", status_code=404), httpx.ReadTimeout("slow"), AttributeError("not a dict"),
])
def test_an_older_server_or_a_lost_answer_costs_nothing(cli_runner, client, error):
    client.get_quota.side_effect = error
    assert "claimed" in _flat(_run(cli_runner, "issue", "start", "ENG-1"))
