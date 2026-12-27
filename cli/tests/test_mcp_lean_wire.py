"""What the MCP servers leave out of what they send (CHT-2492)."""
import json
from types import SimpleNamespace

import anyio
from chaotic_mcp_tools import registry


def send(method, result):
    async def call_next(_ctx):
        return result
    return anyio.run(registry.lean_wire, SimpleNamespace(method=method), call_next)


def test_an_answer_has_no_indentation_and_no_empty_principal_fields():
    person = {"id": "u", "name": "Ada", "is_agent": False, "owner_id": None, "kind": None, "registered_by_id": None}
    answer = {"title": "é", "sprint_id": None, "assignee": person, "comments": [{"author": person}]}
    sent = send("tools/call", registry.tool_result(answer))
    ada = {"id": "u", "name": "Ada", "is_agent": False}
    # A ticket's own nulls stay: "no sprint" is an answer.
    assert json.loads(sent["content"][0]["text"]) == {
        "title": "é", "sprint_id": None, "assignee": ada, "comments": [{"author": ada}],
    }
    assert "\n" not in sent["content"][0]["text"] and "é" in sent["content"][0]["text"]
    assert sent["isError"] is False


def test_plain_text_and_other_content_pass_through():
    content = [{"type": "text", "text": "not json"}, {"type": "image", "data": "x"}]
    assert send("tools/call", {"content": content})["content"] == content


def test_other_methods_pass_through():
    result = object()
    assert send("ping", result) is result


def test_a_schema_loses_titles_and_null_defaults_but_no_argument():
    schema = {
        "title": "xArguments", "type": "object", "required": ["title"],
        "properties": {
            "title": {"title": "Title", "type": "string", "description": "New title."},
            "default": {"title": "Default", "anyOf": [{"type": "string"}, {"type": "null"}], "default": None},
            "limit": {"title": "Limit", "type": "integer", "default": 50},
        },
    }
    sent = send("tools/list", {"tools": [{"name": "x", "inputSchema": schema}]})
    assert sent["tools"][0]["inputSchema"] == {
        "type": "object", "required": ["title"],
        "properties": {
            "title": {"type": "string", "description": "New title."},
            "default": {"anyOf": [{"type": "string"}, {"type": "null"}]},
            "limit": {"type": "integer", "default": 50},
        },
    }


def test_a_notification_has_no_answer():
    assert send("tools/call", None) is None


def test_a_principals_avatar_is_left_out():
    """Only a screen can use it, and it can be 2 KB on every row (CHT-2147)."""
    agent = {"id": "a", "name": "Bot", "is_agent": True, "registered_by_id": None, "avatar_url": "https://example.com/a.png"}
    sent = send("tools/call", registry.tool_result({"creator": agent, "avatar_url": "kept: not a principal"}))
    assert json.loads(sent["content"][0]["text"]) == {
        "creator": {"id": "a", "name": "Bot", "is_agent": True}, "avatar_url": "kept: not a principal",
    }
