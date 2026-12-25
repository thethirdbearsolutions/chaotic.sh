"""Limbo says who may answer each ritual (CHT-2630)."""
from unittest.mock import MagicMock

import pytest

from chaotic_mcp_tools.limbo import owed, who_label, who_may_answer
from cli.client import Client
from cli.main import cli


def ritual(name, mode, **more):
    return {"id": name, "name": name, "prompt": f"What of\nthe {name}?", "approval_mode": mode, "attestation": None, **more}


OWED = [ritual("retro", "auto"), ritual("budget", "review"), ritual("sign-off", "gate"),
        ritual("notes", "review", attestation={"approved_at": None})]
SAID = [
    "retro: anyone on the team can answer, agent or person", '"What of the retro?"',
    "budget: anyone on the team can answer, agent or person, and then a person approves: a team admin",
    "sign-off: only a person can answer: a team admin",
    "notes: answered; a team admin approves it next",
]


def test_the_words():
    assert [who_label(m) for m in ("auto", "review", "gate", "later")] == ["anyone", "reviewed", "person", "later"]
    assert who_may_answer(None) == "" and who_may_answer("later") == "later"
    # An answered ritual is not asked again, and a long prompt is cut.
    assert not any("the notes" in line for line in owed(OWED))
    assert owed([ritual("x", "auto", prompt="y" * 300)])[1] == '    "' + "y" * 200 + '…"'


def test_what_changes_who_can_answer():
    held = ritual("retro", "auto", claim={"user": {"name": "Tern"}})
    assert owed([held])[0] == "  retro: Tern is answering it"
    gate = ritual("notes", "gate", attestation={"approved_at": None})
    assert owed([gate]) == ["  notes: answered; a team admin completes it next"]


def test_a_prompt_cannot_drive_the_terminal_or_flood_it():
    assert owed([ritual("x", "auto", prompt="a\x1b[2Jb")])[1] == '    "a[2Jb"'
    assert owed([ritual("x", "auto")] * 13)[-1] == "  and 3 more"


def test_the_refusal_says_it():
    said = Client._format_limbo_error({"error_code": "sprint_in_limbo", "pending_rituals": OWED, "room_id": "d1"})
    assert all(words in said for words in [*SAID, "one answer, for the whole team"])
    assert said.endswith("\nThe crew is settling it in a room: `chaotic room join d1`.")


@pytest.fixture
def server(monkeypatch):
    server = MagicMock()
    server.close_sprint.return_value = {"id": "s1", "name": "Sprint 1", "limbo": True}
    server.get_limbo_status.return_value = {"in_limbo": True, "pending_rituals": OWED, "completed_rituals": []}
    server.get_project.return_value = {"id": "p1", "key": "ENG"}
    server.get_rituals.return_value = []
    monkeypatch.setattr("cli.main.client", server)
    monkeypatch.setattr("cli.main.get_token", lambda: "t")
    monkeypatch.setattr("cli.main.get_current_team", lambda: "t1")
    monkeypatch.setattr("cli.main.get_current_project", lambda: "p1")
    monkeypatch.setattr("cli.main.resolve_sprint_id", lambda *a: "s1")
    return server


def test_a_close_says_it(cli_runner, server):
    result = cli_runner.invoke(cli, ["sprint", "close"])
    said = " ".join(result.output.split())
    assert result.exit_code == 0 and all(words in said for words in SAID)
    # The close went through, whatever comes of the look after it.
    server.get_limbo_status.side_effect = RuntimeError("gone")
    result = cli_runner.invoke(cli, ["sprint", "close"])
    assert result.exit_code == 0 and "entered limbo" in result.output


def test_pending_and_status_say_it(cli_runner, server):
    said = " ".join(cli_runner.invoke(cli, ["ritual", "pending"]).output.split())
    assert "retro (anyone)" in said and "Anyone on the team can answer, agent or person. One answer" in said
    listed = cli_runner.invoke(cli, ["ritual", "list", "--pending"]).output
    assert all(words in listed for words in ("retro (anyone)", "budget (reviewed)", "sign-off (person)"))
