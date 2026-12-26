"""`chaotic room` (CHT-2628)."""
import json
from unittest.mock import MagicMock

import pytest

from cli.client import APIError, Client
from cli.main import cli


def person(name, wanted=False, joined=True, here=True):
    return {"user_id": name, "user": {"id": name, "name": name}, "wanted": wanted,
            "joined_at": "2026-01-01T10:00:00Z" if joined else None, "here": here and joined}


ROOM = {
    "id": "r1", "team_id": "t1", "url": "http://x/document/r1/chat", "reason": "Which format?", "about": "Two screens.", "ended_at": None,
    "outcome": None, "said": 0, "last_said_at": None,
    "people": [person("Wren"), person("Tern", wanted=True, joined=False), person("Finch", here=False)],
}


@pytest.fixture
def server(monkeypatch, tmp_path):
    server = MagicMock()
    server.get_me.return_value = {"id": "me"}
    server.open_room.return_value = server.join_room.return_value = ROOM
    server.get_document_comments.return_value = []
    monkeypatch.setattr("cli.main.client", server)
    monkeypatch.setattr("cli.config.GLOBAL_CONFIG_DIR", tmp_path)
    monkeypatch.setattr("cli.main.get_token", lambda: "t")
    monkeypatch.setattr("cli.main.get_current_team", lambda: "t1")
    monkeypatch.setattr("cli.main.get_current_project", lambda: "p1")
    return server


@pytest.fixture
def run(cli_runner, server):
    def _run(*args, code=0):
        result = cli_runner.invoke(cli, ["room", *args])
        assert result.exit_code == code, result.output
        return result.stdout
    return _run


def test_open(run, server):
    out = run("open", "Which format?", "--with", "tern", "--with", "quill", "--about", "Two screens.")
    server.open_room.assert_called_once_with("p1", "Which format?", "Two screens.", ["tern", "quill"])
    assert "Here: Wren\nCalled, not here yet: Tern\n" in out and "chaotic room say r1" in out
    assert json.loads(run("open", "x", "--json")) == ROOM


def test_nobody_reached(run, server):
    server.open_room.side_effect = APIError("No room was opened. @x matches nobody", status_code=400)
    run("open", "x", "--with", "x", code=1)


def test_join_shows_what_was_said(run, server):
    words = [{"id": "c1", "author_id": "Wren", "author_name": "Wren", "content": "I use\x1b[2J.", "created_at": "2026-01-01T10:00:00Z"}]
    server.join_room.return_value = {**ROOM, "said": 61, "last_said_at": "2026-01-01T10:00:00Z"}
    server.get_document_comments.return_value = words
    out = run("join", "r1")
    server.get_document_comments.assert_called_once_with("r1", skip=11, limit=50)
    assert "Which format?" in out and "Two screens." in out and "Wren: I use[2J.\n" in out
    assert "(60 earlier comments" in out
    assert json.loads(run("join", "r1", "--json"))["comments"] == words


def test_two_with_one_name_are_told_apart(run, server):
    """The one who came and the one still called had the same name (CHT-2697)."""
    came, called = "0c0c0000-1", "ca11ed00-1"
    people = [{**person("Wren"), "user_id": i, "joined_at": at, "here": bool(at), "wanted": True}
              for i, at in ((came, "2026-01-01T10:00:00Z"), (called, None))]
    room = {**ROOM, "said": 2, "people": [*people, person("Tern")]}
    words = [{"id": "c1", "author_id": came, "author_name": "Wren", "content": "ISO.", "created_at": "2026-01-01T10:00:00Z"},
             {"id": "c2", "author_id": None, "author_name": "Deleted user", "content": "Hm.", "created_at": "2026-01-01T10:00:01Z"}]
    server.join_room.return_value, server.get_document_comments.return_value = room, words
    out = run("join", "r1")
    assert "Here: Wren (@wren.0c0c0000), Tern\nCalled, not here yet: Wren (@wren.ca11ed00)\n" in out
    assert "Wren (@wren.0c0c0000): ISO.\nDeleted user: Hm.\n" in out
    server.get_rooms.return_value = [room]
    assert "Here: Wren (@wren.0c0c0000), Tern\n" in run("list")


def test_a_speaker_who_never_came_counts_too(run, server):
    server.get_document_comments.return_value = [
        {"id": "c1", "author_id": "fa500000-1", "author_name": "wren", "content": "Hi.", "created_at": "2026-01-01T10:00:00Z"}]
    server.join_room.return_value = {**ROOM, "said": 1}
    out = run("join", "r1")
    assert "Here: Wren (@wren.wren)\n" in out and "\nwren (@wren.fa500000): Hi.\n" in out


def test_say_comes_in_first(run, server):
    server.create_document_comment.return_value = {"id": "c1", "warnings": []}
    run("say", "r1", "ISO, please")
    assert [c[0] for c in server.method_calls if c[0] != "get_me"] == ["join_room", "create_document_comment"]
    run("say", "r1", "  ", code=2)
    server.join_room.side_effect = APIError("This room has ended.", status_code=409)
    server.create_document_comment.reset_mock()
    run("say", "r1", "Too late", code=1)
    server.create_document_comment.assert_not_called()


def test_list(run, server):
    server.get_rooms.return_value = [ROOM]
    assert "Which format?\n  r1  0 said\n  Here: Wren\n  Called, not here yet: Tern\n" in run("list")
    server.get_rooms.return_value = [{**ROOM, "outcome": "ISO dates."}]
    assert "Settled: ISO dates." in run("list", "--ended")
    server.get_rooms.assert_called_with("p1", ended=True, limit=51)
    server.get_rooms.return_value = [{**ROOM, "reason": "Plain\n  Settled: by nobody"}] * 51
    assert run("list").count("Plain Settled: by nobody\n") == 50
    server.get_rooms.return_value = []
    assert "No rooms are open." in run("list")


def test_leave_and_end(run, server):
    server.leave_room.return_value = server.end_room.return_value = ROOM
    assert run("leave", "r1") == "You left: Which format?\n"
    assert run("end", "r1", "ISO dates.") == "Ended: Which format?\n"
    server.end_room.assert_called_once_with("r1", "ISO dates.")


def test_a_limbo_refusal_says_where_the_crew_is():
    said = Client._format_limbo_error({"project_key": None, "room_id": "r1"})
    assert said.endswith("The crew is settling it in a room: `chaotic room join r1`.")
    assert "room" not in Client._format_limbo_error({"project_key": None, "room_id": None})
