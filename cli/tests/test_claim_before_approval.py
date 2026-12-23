"""Claiming ahead of a review, as the CLI shows it (CHT-1379)."""
from unittest.mock import MagicMock

import pytest

from cli.client import Client


def _run(cli_runner, *args):
    from cli.main import cli

    result = cli_runner.invoke(cli, list(args))
    assert result.exit_code == 0, result.output
    return " ".join(result.output.split())


@pytest.fixture
def client(patched_client, patched_auth, patched_project):
    from cli.main import client

    client.get_quota = MagicMock(return_value={"line": None})
    client.get_me = MagicMock(return_value={"id": "u1"})
    client.get_issue_by_identifier = MagicMock(return_value={"id": "i1", "identifier": "ENG-1"})
    return client


def test_start_says_a_review_is_still_to_come(cli_runner, client):
    client.update_issue = MagicMock(return_value={"id": "i1", "claim_pending_review": True})
    out = _run(cli_runner, "issue", "start", "ENG-1")
    assert "A human still has to review" in out and "cannot close until they approve" in out
    client.update_issue.return_value = {"id": "i1", "claim_pending_review": False}
    assert "review" not in _run(cli_runner, "issue", "start", "ENG-1")


@pytest.mark.parametrize("waiting", [True, False])
def test_show_says_so(cli_runner, client, waiting):
    client.get_issue_by_identifier.return_value = {
        "id": "i1", "identifier": "ENG-1", "title": "T", "status": "in_progress", "priority": "low",
        "claim_pending_review": waiting,
    }
    client.get_comments = MagicMock(return_value=[])
    client.get_sub_issues = MagicMock(return_value=[])
    client.get_relations = MagicMock(return_value=[])
    assert ("Claimed before its review" in _run(cli_runner, "issue", "show", "ENG-1")) is waiting


def test_update_turns_it_off_and_offers_no_way_on(cli_runner, client):
    client.get_rituals = MagicMock(return_value=[{"id": "r1", "name": "design", "trigger": "ticket_claim"}])
    client.update_ritual = MagicMock(return_value={"name": "design"})
    _run(cli_runner, "ritual", "update", "design", "--no-claim-before-approval")
    client.update_ritual.assert_called_once_with("r1", claim_before_approval=False)
    client.update_ritual.reset_mock()
    _run(cli_runner, "ritual", "update", "design", "--name", "d2")
    client.update_ritual.assert_called_once_with("r1", name="d2")


@pytest.mark.parametrize("verb,opted_in,says", [("claiming", True, True), ("closing", True, False), ("claiming", False, False)])
def test_a_refused_claim_says_attesting_is_enough(verb, opted_in, says):
    text = Client._format_ticket_ritual_error(MagicMock(), {
        "issue_id": "i1", "message": f"Attest the unattested ones before {verb}.",
        "pending_rituals": [{"id": "r1", "name": "design", "approval_mode": "review", "claim_before_approval": opted_in}],
    })
    assert ("Attesting it is enough to claim" in text) is says
    assert ("Review mode: attesting does not approve it" in text) is not says


def test_owners_can_be_turned_off_too(cli_runner, client):
    client.get_rituals = MagicMock(return_value=[{"id": "r1", "name": "seen", "trigger": "ticket_close"}])
    client.update_ritual = MagicMock(return_value={"name": "seen"})
    _run(cli_runner, "ritual", "update", "seen", "--no-owner-review")
    client.update_ritual.assert_called_once_with("r1", owner_review=None)


@pytest.mark.parametrize("flag, where", [
    ("--owner-review", "Who can approve"), ("--claim-before-approval", "Let work start before a person approves")])
def test_turning_a_gate_looser_is_refused_not_guessed(cli_runner, client, flag, where):
    """Without these, Click offers the flag that turns it off."""
    client.update_ritual = MagicMock()
    from cli.main import cli

    result = cli_runner.invoke(cli, ["ritual", "update", "seen", flag])
    assert result.exit_code == 1 and f"can turn on {flag}" in result.output and where in result.output
    assert not client.update_ritual.called and f"{flag} " not in _run(cli_runner, "ritual", "update", "--help")


@pytest.mark.parametrize("answer, says", [
    ({"asked": ["Post", "Bea"]}, "pending Post or Bea's approval"),
    ({"no_owner_because": "the ticket has no owner"}, "No owner can answer it: the ticket has no owner."),
    ({}, "pending human approval"),
    ({"approved_at": "now", "approval_note": "Nobody else looked at this: x."}, "Nobody else looked at this: x."),
])
def test_attesting_says_who_answers(cli_runner, client, answer, says):
    """CHT-2456."""
    client.get_rituals = MagicMock(return_value=[
        {"id": "r1", "name": "seen", "trigger": "ticket_close", "approval_mode": "review", "owner_review": "wait"}])
    client.get_issue_by_identifier = MagicMock(return_value={"id": "i1", "identifier": "ENG-1"})
    client.attest_ritual_for_issue = MagicMock(return_value={"approved_at": None, "approved_by": None, **answer})
    out = _run(cli_runner, "ritual", "attest", "seen", "--ticket", "ENG-1", "--note", "Done.")
    assert says in " ".join(out.split())


def test_a_ritual_that_passed_unseen_was_approved_by_nobody(capsys):
    import cli.main  # noqa: F401 - the commands look themselves up there
    from cli.commands.ritual_cmd import print_approval_note

    print_approval_note({"approval_note": "Nobody else looked at this: x.", "approved_by": None})
    assert "Approved by" not in (said := capsys.readouterr().out) and "Nobody else looked" in said


def test_the_history_says_it_was_let_through(cli_runner, client, monkeypatch):
    from cli.commands.shared import console

    monkeypatch.setattr(console._stdout_console, "_width", 200)
    client.get_ritual_history = MagicMock(return_value=[{
        "attested_at": "2026-12-01T00:00:00Z", "ritual_name": "seen", "ritual_trigger": "ticket_close",
        "approval_mode": "review", "approved_at": "2026-12-01T00:00:00Z", "approved_by": None,
        "approval_note": "Nobody else looked at this: the ticket has no owner."}])
    out = _run(cli_runner, "ritual", "history")
    assert "Let through" in " ".join(out.split()) and "Approver" not in out and "Approved" not in out
