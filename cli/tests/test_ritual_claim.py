"""`chaotic ritual claim` and `release` (CHT-2631)."""
import json
from unittest.mock import MagicMock

import pytest

from chaotic_mcp_tools import names
from cli.client import APIError
from cli.main import cli


def ritual(name, holder=None, **more):
    return {"id": f"r-{name}", "name": name, "prompt": f"The {name}?", "approval_mode": "auto", "trigger": "every_sprint",
            "attestation": None, "claim": holder and {"user_id": holder, "user": {"id": holder, "name": holder}}, **more}


@pytest.fixture
def server(monkeypatch):
    server = MagicMock()
    server.get_me.return_value = {"id": "me"}
    server.get_rituals.return_value = [ritual("retro"), ritual("budget")]
    server.claim_ritual.return_value = {"user_id": "me", "user": {"name": "Wren"}, "room_id": None}
    monkeypatch.setattr("cli.main.client", server)
    monkeypatch.setattr("cli.main.get_token", lambda: "t")
    monkeypatch.setattr("cli.main.get_current_team", lambda: "t1")
    monkeypatch.setattr("cli.main.get_current_project", lambda: "p1")
    monkeypatch.setattr("cli.main.resolve_teammate", lambda who, *a, **k: names.Teammate(id=f"u-{who}", name=who.title(), email=None))
    return server


@pytest.fixture
def run(cli_runner, server):
    def _run(*args, code=0):
        result = cli_runner.invoke(cli, ["ritual", *args])
        assert result.exit_code == code, result.output
        return result.stdout if "--json" in args else result.output
    return _run


def _pending(server, *rituals):
    server.get_limbo_status.return_value = {"in_limbo": True, "pending_rituals": list(rituals), "completed_rituals": []}


def test_claim(run, server):
    out = run("claim", "retro")
    server.claim_ritual.assert_called_once_with("r-retro", None)
    assert "You have 'retro' for 30 minutes" in out and "room" not in out
    assert json.loads(run("claim", "retro", "--json"))["user_id"] == "me"


def test_hand_on(run, server):
    assert "they have not been told" in run("claim", "retro", "--to", "quill")
    server.claim_ritual.assert_called_once_with("r-retro", "u-quill")
    server.claim_ritual.return_value["room_id"] = "d1"
    out = run("claim", "retro", "--to", "quill")
    assert "not been told" not in out and "chaotic room join d1" in out


def test_release(run, server):
    server.release_ritual.return_value = {"released": True}
    assert "Anyone can take 'retro'" in run("release", "retro")
    server.release_ritual.assert_called_once_with("r-retro", None)
    server.release_ritual.return_value = {"released": False}
    assert "Quill did not hold 'retro'" in run("release", "retro", "--holder", "quill")
    server.release_ritual.assert_called_with("r-retro", "u-quill")


@pytest.mark.parametrize("rituals, following", [
    ([ritual("retro", "Tern"), ritual("budget")], "budget"),
    ([ritual("retro"), ritual("budget", "me")], "budget"),
])
def test_pending_says_who_has_which(run, server, rituals, following):
    _pending(server, *rituals)
    assert f"Next pending ritual: {following}" in run("pending", code=1)
    assert json.loads(run("pending", "--json", code=1))["next"]["name"] == following


def test_none_is_left_to_take(run, server):
    _pending(server, ritual("retro", "Tern"), ritual("budget", "Quill"))
    out = run("pending", code=1)
    assert "none for you to take" in out and "ritual attest" not in out


def test_a_gate_is_not_offered_to_attest(run, server):
    _pending(server, ritual("sign-off", approval_mode="gate"))
    out = run("pending", code=1)
    assert "chaotic ritual complete sign-off" in out and "ritual attest" not in out and "ritual claim" not in out


@pytest.mark.parametrize("who", ["@tern", "u-old"])
def test_release_finds_whoever_has_it_first(run, server, who):
    """Not a namesake who is awake; and they may have left the team."""
    held = ritual("retro", "u-old")
    held["claim"]["user"]["name"] = "Tern"
    _pending(server, held)
    run("release", "retro", "--holder", who)
    server.release_ritual.assert_called_with("r-retro", "u-old")


def test_who_has_it_is_shown(run, server):
    _pending(server, ritual("retro", "Tern"), ritual("budget"))
    for shown in (run("pending", code=1), run("status"), run("list")):
        assert "Tern has it" in shown and "nobody yet" in shown


def test_a_server_that_knows_no_claims(run, server):
    old = ritual("retro")
    del old["claim"]
    _pending(server, old)
    assert "nobody yet" not in run("status") and "ritual claim" not in run("pending", code=1)


@pytest.mark.parametrize("command, call", [("attest", "attest_ritual"), ("complete", "complete_gate_ritual")])
def test_a_refused_answer_is_given_back(run, server, command, call):
    getattr(server, call).side_effect = APIError(
        "Tern is answering 'retro'", status_code=409, detail={"error_code": "ritual_held", "message": "Tern is answering 'retro'"})
    out = run(command, "retro", "--note", "All of [it].", code=1)
    assert "not saved" in out and "All of [it]." in out and "Tern is answering" in out
    assert json.loads(run(command, "retro", "--note", "x", "--json", code=1))["error_code"] == "ritual_held"
