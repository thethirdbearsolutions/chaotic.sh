"""`chaotic crew`, and calling one to a room (CHT-2625)."""
import json
from unittest.mock import MagicMock

import httpx
import pytest

from cli.client import APIError, Client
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
    # An empty name is the server's to refuse, not dropped in silence.
    run("crew", "update", "night-watch", "--name", "")
    server.update_crew.assert_called_with("t1", "night-watch", name="")
    run("crew", "disband", "night-watch")
    server.disband_crew.assert_called_once_with("t1", "night-watch")


def test_a_room_calls_a_crew_and_says_who_it_left_out(run, server):
    said = run("room", "open", "Standup", "--with", "tern", "--crew", "night-watch")
    assert server.open_room.call_args.args == ("p1", "Standup", None, ["tern", "wren"])
    assert "Not called: Finch works only in another project.\nNot called: Gull is no longer here.\n" in said.stderr
    assert "Finch" not in said.stdout


def test_someone_confined_to_the_rooms_own_project_is_called(run, server, monkeypatch):
    # The project's team, which need not be the current one.
    monkeypatch.setattr("cli.main.get_current_project", lambda: "p2")
    server.get_project.return_value = {"id": "p2", "team_id": "t2"}
    run("room", "open", "Standup", "--crew", "night-watch")
    server.get_crew.assert_called_once_with("t2", "night-watch")
    assert server.open_room.call_args.args[3] == ["tern", "wren", "finch"]


def test_nobodys_name_reaches_the_terminal_as_a_command(run, server):
    server.get_crew.return_value = {**CREW, "people": [member("Tern"), member("Gu\x1b[2Kll", handle=None)]}
    assert "\x1b" not in run("room", "open", "Standup", "--crew", "night-watch").stderr


def test_a_crew_with_nobody_to_call(run, server):
    server.get_crew.return_value = {**CREW, "people": [member("Me"), member("Gull", handle=None)]}
    failed = run("room", "open", "Standup", "--crew", "night-watch", "--json", code=1)
    assert "Gull is no longer here" in json.loads(failed.output)["error"]
    server.open_room.assert_not_called()
    # Somebody else is called all the same.
    opened = json.loads(run("room", "open", "Standup", "--crew", "night-watch", "--with", "robin", "--json").stdout)
    assert server.open_room.call_args.args[3] == ["robin"] and opened["not_called"] == ["Gull is no longer here"]


def test_more_than_a_room_calls(run, server):
    # However --with is typed, somebody in the crew counts once.
    server.get_crew.side_effect = lambda team, name: {**CREW, "people": [member(f"{name}{n}") for n in range(25)]}
    run("room", "open", "Standup", "--crew", "a", "--with", " @A1")
    assert len(server.open_room.call_args.args[3]) == 25
    server.open_room.reset_mock()
    server.get_crew.side_effect = lambda team, name: {**CREW, "people": [member(f"{name}{n}") for n in range(15)]}
    assert "would call 30" in run("room", "open", "Standup", "--crew", "a", "--crew", "b", code=1).output
    server.open_room.assert_not_called()


def test_remove_does_not_guess_between_two_of_one_name(run, server):
    server.get_crew.return_value = {**CREW, "people": [
        member("Wren"), {**member("Wren", handle=None), "user_id": "u-old"}]}
    assert "u-Wren, u-old" in run("crew", "remove", "night-watch", "wren", code=1).output
    server.update_crew.assert_not_called()
    # The one with no handle to tell it by is shown with one of its ID's.
    assert "  Wren  @wren\n  Wren @wren.uold  gone\n" in run("crew", "show", "night-watch").stdout
    run("crew", "remove", "night-watch", "u-old")
    server.update_crew.assert_called_once_with("t1", "night-watch", remove=["u-old"])


@pytest.mark.parametrize("nobody", ["", "@", " "])
def test_remove_nobody_takes_out_nobody(run, server, nobody):
    """Gull is gone and has no handle, which is no match for an empty name."""
    run("crew", "remove", "night-watch", nobody, code=2)
    server.update_crew.assert_not_called()


@pytest.fixture
def sent(monkeypatch):
    """What reaches the wire."""
    sent, real = [], httpx.Client

    def answer(request):
        sent.append((request.method, request.url.path))
        return httpx.Response(200, json=CREW)
    monkeypatch.setattr(httpx, "Client", lambda *a, **kw: real(transport=httpx.MockTransport(answer)))
    monkeypatch.setattr("cli.client.get_api_url", lambda: "http://x/api")
    monkeypatch.setattr("cli.client.get_token", lambda: "t")
    return sent


@pytest.mark.parametrize("name", ["..", ".", "", "a/b", "a/../..", "%2e%2e", "..#x", "two words"])
def test_no_name_reaches_another_route(sent, name):
    for ask in (lambda c: c.get_crew("t1", name), lambda c: c.update_crew("t1", name, name="x"), lambda c: c.disband_crew("t1", name)):
        with pytest.raises(APIError, match="Crew not found"):
            ask(Client())
    assert sent == []
    Client().get_crew("t1", " Night-Watch ")
    assert sent == [("GET", "/api/teams/t1/crews/night-watch")]


def test_no_command_can_climb_out_of_its_route(sent):
    for path in ("/rooms/..", "/teams/t1/labels/..?x=1", "/teams/t1/labels/..#x", "/teams/t1/labels/..#", "/teams/t1/labels/%2e%2E", "/teams/t1/labels/x%2f..", "/documents/./comments"):
        with pytest.raises(APIError):
            Client()._request("DELETE", path)
    assert sent == []
    Client()._request("GET", "/issues?q=../..")
    assert sent == [("GET", "/api/issues")]
