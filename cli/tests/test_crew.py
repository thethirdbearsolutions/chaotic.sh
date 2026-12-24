"""`chaotic crew`, and calling one to a room (CHT-2625)."""
import json
from unittest.mock import MagicMock

import pytest

from cli.main import cli

ROOM = {"id": "r1", "team_id": "t1", "url": "http://x/r1", "reason": "Standup", "about": None, "ended_at": None,
        "outcome": None, "said": 0, "last_said_at": None, "people": []}


def member(name, **more):
    return {"user_id": f"u-{name}", "user": {"id": f"u-{name}", "name": name}, "handle": name.lower(),
            "project_id": None, "asleep": False, "idle": False, **more}


CREW = {"id": "c1", "team_id": "t1", "name": "night-watch", "page": {"id": "d1", "title": "How\nwe work", "url": "http://x/d1"},
        "people": [member("Tern", asleep=True), member("Wren", idle=True), member("Finch", project_id="p2"),
                   member("Gull", handle=None), member("Me")]}


@pytest.fixture
def server(monkeypatch, tmp_path):
    server = MagicMock()
    server.get_me.return_value = {"id": "u-Me"}
    server.get_project.return_value = {"id": "p1", "team_id": "t1"}
    for name in ("get_crew", "create_crew", "update_crew"):
        getattr(server, name).return_value = CREW
    server.get_crews.return_value = [CREW]
    server.open_room.return_value = ROOM
    monkeypatch.setattr("cli.main.client", server)
    monkeypatch.setattr("cli.config.GLOBAL_CONFIG_DIR", tmp_path)
    monkeypatch.setattr("cli.main.get_token", lambda: "t")
    monkeypatch.setattr("cli.main.get_current_team", lambda: "t1")
    monkeypatch.setattr("cli.main.get_current_project", lambda: "p1")
    monkeypatch.setattr("cli.main.resolve_assignee_id", lambda who, *a: f"id-{who}")
    monkeypatch.setattr("cli.commands.crew_cmd.resolve_document_id", lambda doc, team: f"doc-{doc}")
    return server


@pytest.fixture
def run(cli_runner, server):
    def _run(*args, code=0):
        result = cli_runner.invoke(cli, list(args))
        assert result.exit_code == code, result.output
        return result
    return _run


def test_show_says_who_is_asleep_and_who_is_gone(run):
    out = run("crew", "show", "night-watch").stdout
    assert out == ("night-watch (5)\n  How they work: How we work  http://x/d1\n  Tern  @tern, asleep\n"
                   "  Wren  @wren, not used for a week\n  Finch  @finch\n  Gull  gone\n  Me  @me\n")
    assert run("crew", "list").stdout == out
    assert json.loads(run("crew", "show", "night-watch", "--json").stdout) == CREW


def test_changes(run, server):
    run("crew", "create", "night-watch", "tern", "me", "--page", "How")
    server.create_crew.assert_called_once_with("t1", "night-watch", ["id-tern", "id-me"], "doc-How")
    run("crew", "add", "night-watch", "wren")
    server.update_crew.assert_called_with("t1", "night-watch", add=["id-wren"])
    # Whoever is in it is found there, gone from the team or not.
    run("crew", "remove", "night-watch", "gull", "@Tern", "robin")
    server.update_crew.assert_called_with("t1", "night-watch", remove=["u-Gull", "u-Tern", "id-robin"])
    run("crew", "update", "night-watch", "--name", "dawn", "--page", "")
    server.update_crew.assert_called_with("t1", "night-watch", name="dawn", page_id=None)
    run("crew", "update", "night-watch", code=2)
    run("crew", "disband", "night-watch")
    server.disband_crew.assert_called_once_with("t1", "night-watch")


def test_a_room_calls_a_crew_and_says_who_it_left_out(run, server):
    said = run("room", "open", "Standup", "--with", "tern", "--crew", "night-watch")
    assert server.open_room.call_args.args == ("p1", "Standup", None, ["tern", "wren"])
    assert "Not called: Finch works only in another project.\nNot called: Gull is no longer here.\n" in said.stderr
    assert "Finch" not in said.stdout


def test_a_crew_with_nobody_to_call_opens_no_room(run, server):
    server.get_crew.return_value = {**CREW, "people": [member("Me"), member("Gull", handle=None)]}
    assert "No room was opened" in run("room", "open", "Standup", "--crew", "night-watch", code=1).output
    server.open_room.assert_not_called()


def test_the_client_escapes_a_name(monkeypatch):
    from cli.client import Client

    sent = []
    monkeypatch.setattr(Client, "_request", lambda self, *a, **k: sent.append(a))
    Client().update_crew("t1", "a/b", name="c")
    assert sent == [("PATCH", "/teams/t1/crews/a%2Fb", {"name": "c"})]
