"""Behaviour tests for the shared MCP toolset (chaotic_mcp_tools, CHT-1374),
run ONCE against a fake Backend.

The two adapters (cli.mcp_backend.RestBackend, app.mcp_server.backend
.InProcessBackend) are tested in their own packages against a mocked
client / a real database. Everything here is about the parts they share:
the registry (bind, the `team` capability switch, the error boundary),
the envelope builders, and tool-body logic that used to be written twice
-- exercised against ``FakeBackend``, which records every call and
returns canned rows, so a body's behaviour is pinned independently of
either transport.
"""
from __future__ import annotations

import asyncio
import functools
import inspect
import json
import os
import pathlib
import re
from unittest.mock import AsyncMock
from contextlib import asynccontextmanager

import pytest

import chaotic_mcp_tools
from chaotic_mcp_tools import (
    ALL_TOOLS,
    Backend,
    BackendError,
    Capabilities,
    RESPONSE_SHAPES,
    TEAM_SCOPED_TOOLS,
    ToolInputError,
    TransportError,
    backend_error_payload,
    bind,
    bind_all,
    error_envelope,
    validation_payload,
)
from chaotic_mcp_tools.expected import EXPECTED_TEAM_SCOPED, toolset_diff
from chaotic_mcp_tools.shapes import with_budget_state


class FakeBackend:
    """In-memory Backend: canned rows, a call recorder, and injectable
    failures. `team_param` picks the capability; `current_project=None`
    exercises the "no default project" path of optional_project."""

    def __init__(self, *, team_param=False, current_project="proj-1", fail_on=None):
        self.capabilities = Capabilities(team_param=team_param)
        self.current_project = current_project
        self.fail_on = fail_on or {}
        self.calls: list[tuple[str, tuple, dict]] = []
        self.issues = {
            "CHT-1": {"id": "i1", "identifier": "CHT-1", "title": "One", "status": "backlog",
                      "project_id": "proj-1", "labels": [{"id": "lab-1", "name": "bug"}]},
            "CHT-2": {"id": "i2", "identifier": "CHT-2", "title": "Two", "status": "todo",
                      "project_id": "proj-1", "labels": []},
        }
        self.labels = [{"id": "lab-1", "name": "bug"}, {"id": "lab-2", "name": "triage"}]
        self.rituals = [
            {"id": "r-sprint", "name": "retro", "trigger": "every_sprint", "prompt": "Write it.",
             "note_required": True},
            {"id": "r-ticket", "name": "close-gate", "trigger": "ticket_close", "prompt": "Linked?",
             "note_required": True, "approval_mode": "auto"},
        ]
        self.pending_issue_rituals = {"pending_rituals": [], "completed_rituals": []}
        self.limbo = {"in_limbo": False, "pending_rituals": []}
        self.comment_total = 25
        self.said, self.in_room = 0, False
        self.estimate_scale = "fibonacci"
        self.inbox = [
            {"id": "in-1", "kind": "mention", "title": "ethan mentioned you on CHT-1", "team_id": "team-1",
             "issue_identifier": "CHT-1", "document_title": None, "source_user_name": "ethan",
             "body": "@agent please look", "created_at": "2026-09-06T00:00:00Z", "read_at": None,
             "recipient_user_id": "u-agent"},
            {"id": "in-2", "kind": "assignment", "title": "Assigned CHT-2", "team_id": "team-1",
             "issue_identifier": "CHT-2", "document_title": None, "source_user_name": "ethan",
             "body": None, "created_at": "2026-09-05T00:00:00Z", "read_at": "2026-09-05T01:00:00Z",
             "recipient_user_id": "u-agent"},
        ]
        self.list_result: list = []
        self.query_total = 0
        self.local_files: dict[str, bytes] = {}
        self.uploaded: list[dict] = []
        self.roster = [
            {"user_id": "user-me", "name": "Ada", "mention_handle": "ada", "pronouns": "she/her",
             "tagline": "Founder", "bio": "Long bio.", "is_agent": False, "role": "owner",
             "kind": None, "owner_name": None, "idle": False, "avatar_url": None},
            {"user_id": "user-piper", "name": "Piper", "mention_handle": "piper", "pronouns": None,
             "tagline": "Reviews", "bio": None, "is_agent": True, "role": None,
             "kind": "session", "owner_name": "Ada", "idle": False, "avatar_url": "🦉"},
        ]

    def _rec(self, name, *args, **kwargs):
        self.calls.append((name, args, kwargs))
        if name in self.fail_on:
            raise self.fail_on[name]

    def calls_to(self, name):
        return [(a, k) for n, a, k in self.calls if n == name]

    # scope
    async def resolve_team(self, team):
        self._rec("resolve_team", team)
        return "team-1"

    async def resolve_member_team(self, team):
        self._rec("resolve_member_team", team)
        if not self.capabilities.team_param:
            return "team-1"  # like stdio: the profile's team, whatever is passed
        return {"ops": "team-2", "team-2": "team-2"}.get((team or "").lower(), "team-1")

    async def resolve_named_team(self, team):
        self._rec("resolve_named_team", team)
        teams = {"team-1": "team-1", "eng": "team-1", "team-2": "team-2", "ops": "team-2"}
        if team.lower() not in teams:
            raise ToolInputError(f"Team '{team}' not found.")
        return teams[team.lower()]

    async def resolve_project(self, project, team):
        self._rec("resolve_project", project, team)
        if project == "CHT":
            return "proj-1", "team-1"
        if project:
            return f"proj-{project}", "team-1"
        if not self.current_project:
            raise ToolInputError("No project selected.")
        return self.current_project, "team-1"

    async def optional_project(self, project, team):
        self._rec("optional_project", project, team)
        if project:
            return f"proj-{project}", "team-1"
        return self.current_project, "team-1"

    async def team_for_project(self, project_id):
        self._rec("team_for_project", project_id)
        return "team-2" if project_id == "proj-OPS" else "team-1"

    async def resolve_assignee(self, value, team_id, project_id=None, purpose="assign"):
        self._rec("resolve_assignee", value, team_id, project_id=project_id, purpose=purpose)
        return "user-me" if value == "me" else f"user-{value}"

    async def resolve_sprint(self, value, project_id):
        self._rec("resolve_sprint", value, project_id)
        return f"sprint-{value}"

    async def resolve_document(self, value):
        self._rec("resolve_document", value)
        return "doc-1"

    async def me_id(self):
        self._rec("me_id")
        return "user-me"

    # issues
    async def get_issue(self, identifier):
        self._rec("get_issue", identifier)
        if identifier not in self.issues:
            raise BackendError("Issue not found", 404, "Issue not found")
        return dict(self.issues[identifier])

    async def list_issues(self, **kw):
        self._rec("list_issues", **kw)
        return list(self.list_result)

    async def list_ready_issues(self, **kw):
        self._rec("list_ready_issues", **kw)
        return list(self.list_result)

    async def query_issues(self, **kw):
        self._rec("query_issues", **kw)
        return {
            "issues": list(self.list_result), "total": self.query_total,
            "where": kw["where"], "order": kw["order"], "query": {},
            "skip": 0, "limit": kw["limit"],
        }

    async def create_issue(self, project_id, **fields):
        self._rec("create_issue", project_id, **fields)
        return {"id": "new", "identifier": "CHT-9", "project_id": project_id, **fields}

    async def update_issue(self, issue_id, **fields):
        self._rec("update_issue", issue_id, **fields)
        return {"id": issue_id, "updated": fields}

    async def create_comment(self, issue_id, content):
        self._rec("create_comment", issue_id, content)
        return {"id": "c1", "content": content}

    async def list_comments(self, issue_id, limit, skip=0):
        if skip:
            self._rec("list_comments", issue_id, limit, skip=skip)
        else:
            self._rec("list_comments", issue_id, limit)
        return [{"id": f"c{n}"} for n in range(self.comment_total)][skip:skip + limit]

    async def list_sub_issues(self, issue_id, limit):
        self._rec("list_sub_issues", issue_id, limit)
        return [self.issues["CHT-2"]]

    # attachments (CHT-1996)
    async def read_local_file(self, path, *, base64_arg="content_base64"):
        self._rec("read_local_file", path)
        if path not in self.local_files:
            raise ToolInputError(f"No such file: {path}")
        return self.local_files[path], path.rsplit("/", 1)[-1]

    async def upload_attachment(self, issue_id, data, filename):
        self._rec("upload_attachment", issue_id, data, filename)
        n = len(self.uploaded) + 1
        row = {
            "id": f"att-{n}", "issue_id": issue_id, "filename": filename or "attachment",
            "content_type": "image/png" if data.startswith(b"\x89PNG") else "text/plain",
            "size": len(data), "url": f"/api/attachments/att-{n}/content",
        }
        self.uploaded.append(row)
        return dict(row)

    async def list_attachments(self, issue_id):
        self._rec("list_attachments", issue_id)
        return [dict(r) for r in self.uploaded]

    async def delete_attachment(self, attachment_id):
        self._rec("delete_attachment", attachment_id)
        self.uploaded = [r for r in self.uploaded if r["id"] != attachment_id]

    async def list_relations(self, issue_id):
        self._rec("list_relations", issue_id)
        return [{"id": "rel-1", "related_issue_id": "i2", "relation_type": "blocks"}]

    async def create_relation(self, issue_id, related_issue_id, relation_type):
        self._rec("create_relation", issue_id, related_issue_id, relation_type)
        return {"id": "rel-new", "relation_type": relation_type}

    async def delete_relation(self, issue_id, relation_id):
        self._rec("delete_relation", issue_id, relation_id)

    async def move_issue(self, issue_id, project_id, *, with_children, dry_run):
        self._rec("move_issue", issue_id, project_id, with_children, dry_run)
        return {"target_project": "OPS", "dry_run": dry_run, "moved": [], "warnings": []}

    async def add_label(self, issue_id, label_id):
        self._rec("add_label", issue_id, label_id)

    async def remove_label(self, issue_id, label_id):
        self._rec("remove_label", issue_id, label_id)

    async def list_labels(self, team_id, limit):
        self._rec("list_labels", team_id, limit)
        return list(self.labels)

    # documents
    async def list_documents(self, team_id, **kw):
        self._rec("list_documents", team_id, **kw)
        return list(self.list_result)

    async def get_document(self, document_id):
        self._rec("get_document", document_id)
        return {"id": document_id, "title": "Doc"}

    async def list_document_comments(self, document_id, *, skip=0, limit=100):
        self._rec("list_document_comments", document_id)
        return []

    async def create_document_comment(self, document_id, content):
        self._rec("create_document_comment", document_id, content)
        return {"id": "dc-1", "created_at": "2026-12-25T10:00:00Z", "warnings": []}

    def _room(self, here):
        return {"id": "room-1", "reason": "Which format?", "about": None, "url": "u", "said": self.said,
                "opened_at": "2026-12-25T09:00:00Z", "ended_at": None,
                "people": [{"user_id": "user-me", "user": {"name": "Me"}, "wanted": False,
                            "joined_at": "2026-12-25T09:00:00Z", "here": here}]}

    async def list_rooms(self, project_id, *, limit):
        self._rec("list_rooms", project_id)
        return [self._room(False)]

    async def get_room(self, room_id):
        self._rec("get_room", room_id)
        return self._room(self.in_room)

    async def join_room(self, room_id):
        self._rec("join_room", room_id)
        return self._room(True)

    async def leave_room(self, room_id):
        self._rec("leave_room", room_id)
        return self._room(False)

    async def list_document_issues(self, document_id):
        self._rec("list_document_issues", document_id)
        return []

    async def create_document(self, team_id, **fields):
        self._rec("create_document", team_id, **fields)
        return {"id": "doc-new", **fields}

    async def update_document(self, document_id, **fields):
        self._rec("update_document", document_id, **fields)
        return {"id": document_id, **fields}

    async def link_document(self, document_id, issue_id):
        self._rec("link_document", document_id, issue_id)

    async def unlink_document(self, document_id, issue_id):
        self._rec("unlink_document", document_id, issue_id)

    # sprints
    async def get_current_sprint(self, project_id):
        self._rec("get_current_sprint", project_id)
        return {"id": "sp-active", "name": "Sprint 2", "budget": 10, "points_spent": 4}

    async def list_sprints(self, project_id, status):
        self._rec("list_sprints", project_id, status)
        return [{"id": "sp-1", "budget": 5, "points_spent": 7}]

    async def get_sprint(self, sprint_id):
        self._rec("get_sprint", sprint_id)
        return {"id": sprint_id, "name": "Sprint 1"}

    async def close_sprint(self, sprint_id):
        self._rec("close_sprint", sprint_id)
        return {"id": sprint_id, "name": "Sprint 1", "limbo": self.limbo["in_limbo"], "budget": 5, "points_spent": 6}

    async def list_transactions(self, sprint_id):
        self._rec("list_transactions", sprint_id)
        return []

    # rituals
    async def list_rituals(self, project_id, include_inactive=False):
        self._rec("list_rituals", project_id, include_inactive=include_inactive)
        return list(self.rituals)

    async def get_limbo_status(self, project_id):
        self._rec("get_limbo_status", project_id)
        return dict(self.limbo)

    async def attest_ritual(self, ritual_id, project_id, note, **artifact):
        # The ritual tools pass document_id/url explicitly; the issue tools
        # pass nothing, and the recorder shows exactly what each sent.
        self._rec("attest_ritual", ritual_id, project_id, note, **artifact)
        return {"id": "att-1", "approved_at": "now"}

    async def claim_ritual(self, ritual_id, to=None):
        self._rec("claim_ritual", ritual_id, to)
        return {"user_id": to or "me", "room_id": None}

    async def release_ritual(self, ritual_id):
        self._rec("release_ritual", ritual_id)
        return {"released": True}

    async def complete_gate_ritual(self, ritual_id, project_id, note, **artifact):
        # The ritual tools pass document_id/url explicitly; the issue tools
        # pass nothing, and the recorder shows exactly what each sent.
        self._rec("complete_gate_ritual", ritual_id, project_id, note, **artifact)
        return {"id": "att-2"}

    async def get_pending_issue_rituals(self, issue_id):
        self._rec("get_pending_issue_rituals", issue_id)
        return dict(self.pending_issue_rituals)

    async def attest_ritual_for_issue(self, ritual_id, issue_id, note, **artifact):
        # The ritual tools pass document_id/url explicitly; the issue tools
        # pass nothing, and the recorder shows exactly what each sent.
        self._rec("attest_ritual_for_issue", ritual_id, issue_id, note, **artifact)
        return {"id": "att-3", "approved_at": None}

    async def complete_gate_ritual_for_issue(self, ritual_id, issue_id, note, **artifact):
        # The ritual tools pass document_id/url explicitly; the issue tools
        # pass nothing, and the recorder shows exactly what each sent.
        self._rec("complete_gate_ritual_for_issue", ritual_id, issue_id, note, **artifact)
        return {"id": "att-4"}

    async def approve_ritual_for_issue(self, ritual_id, issue_id, note):
        self._rec("approve_ritual_for_issue", ritual_id, issue_id, note)
        return {"id": "att-3", "approved_at": "now"}

    async def reject_ritual_for_issue(self, ritual_id, issue_id, note):
        self._rec("reject_ritual_for_issue", ritual_id, issue_id, note)
        return {"id": "rej-1", "note": note}

    # projects / activity
    async def list_projects(self, team_id, limit):
        self._rec("list_projects", team_id, limit)
        return list(self.list_result)

    async def get_project(self, project_id):
        self._rec("get_project", project_id)
        return {"id": project_id, "key": "CHT", "estimate_scale": self.estimate_scale}

    async def list_document_revisions(self, document_id, *, limit):
        self._rec("list_document_revisions", document_id, limit=limit)
        return [{"id": "rev-2", "document_id": document_id, "version": 2, "title": "T2"},
                {"id": "rev-1", "document_id": document_id, "version": 1, "title": "T1"}][:limit]

    async def get_document_revision(self, document_id, version):
        self._rec("get_document_revision", document_id, version)
        return {"id": f"rev-{version}", "document_id": document_id, "version": version, "title": "T", "content": "old"}

    async def list_issue_description_revisions(self, issue_id, *, limit):
        self._rec("list_issue_description_revisions", issue_id, limit=limit)
        return [{"id": "irev-1", "issue_id": issue_id, "version": 1}][:limit]

    async def get_issue_description_revision(self, issue_id, version):
        self._rec("get_issue_description_revision", issue_id, version)
        return {"id": f"irev-{version}", "issue_id": issue_id, "version": version, "description": "was"}

    async def list_inbox(self, team_id, *, unread, limit):
        self._rec("list_inbox", team_id, unread=unread, limit=limit)
        rows = [e for e in self.inbox if not unread or e["read_at"] is None]
        return rows[:limit]

    async def mark_inbox_read(self, entry_id):
        self._rec("mark_inbox_read", entry_id)
        entry = next(e for e in self.inbox if e["id"] == entry_id)
        entry["read_at"] = "now"
        return dict(entry)

    async def get_team_roster(self, team_id, *, include_idle):
        self._rec("get_team_roster", team_id, include_idle=include_idle)
        return [dict(r) for r in self.roster]

    async def update_me(self, **fields):
        self._rec("update_me", **fields)
        return {"id": "user-me", "name": "Ada", "email": "ada@example.com", **fields}

    async def upload_avatar(self, data):
        self._rec("upload_avatar", data)
        return {"id": "user-me", "name": "Ada", "avatar_url": "/api/avatars/abc"}

    async def delete_avatar(self):
        self._rec("delete_avatar")
        return {"id": "user-me", "name": "Ada", "avatar_url": None}

    async def list_owners(self, project_id):
        self._rec("list_owners", project_id)
        return [
            {"user_id": "u-ada", "user": {"name": "Ada"}, "rule": "bills", "builds": ["billing"], "reviews": [],
             "here": True, "asleep": False},
            {"user_id": "u-gone", "user": {"name": "Gone"}, "rule": None, "builds": ["web"], "reviews": [],
             "here": False, "asleep": False},
        ]

    async def set_owner(self, project_id, user_id, **change):
        self._rec("set_owner", project_id, user_id, **change)
        return {"user_id": user_id, **change}

    async def tell_owners(self, issue_id, files, review):
        self._rec("tell_owners", issue_id, files, review)
        return {"owners": [], "nobody": files}

    async def clear_owner(self, project_id, user_id):
        self._rec("clear_owner", project_id, user_id)

    async def get_pace(self):
        self._rec("get_pace")
        return {"paces": [], "note": None}

    async def set_pace(self, words, project_id, until):
        self._rec("set_pace", words, project_id, until)
        return {"paces": [], "note": None}

    async def clear_pace(self, project_id):
        self._rec("clear_pace", project_id)
        return {"paces": [], "note": None}

    async def get_quota(self, project_id=None):
        self._rec("get_quota", project_id)
        return {"line": None, "stale": False}

    async def report_quota(self, used_percent, resets_at, free_reset_until):
        self._rec("report_quota", used_percent, resets_at, free_reset_until)
        return {"line": "Week's quota: 36% used.", "stale": False}

    async def mark_all_inbox_read(self, team_id):
        self._rec("mark_all_inbox_read", team_id)
        n = sum(1 for e in self.inbox if e["read_at"] is None)
        for e in self.inbox:
            e["read_at"] = e["read_at"] or "now"
        return {"marked_count": n}

    async def list_activities(self, team_id, **kw):
        self._rec("list_activities", team_id, **kw)
        return list(self.list_result)

    async def server_info(self):
        self._rec("server_info")
        return {
            "git_sha": "abc123def456", "git_sha_short": "abc123d", "git_commit_time": "2026-09-06T00:00:00+00:00",
            "git_dirty": False, "app_version": "1.0.0", "start_time": "2026-09-06T01:00:00+00:00",
            "mcp_toolset_fingerprint": "fp", "mcp_tool_count": 38, "bundle_hash": "not-for-agents",
        }


@pytest.fixture
def fake():
    return FakeBackend()


def _tools(backend) -> dict:
    return {t.__name__: t for t in bind_all(backend)}


# ---------------------------------------------------------------------------
# Package hygiene
# ---------------------------------------------------------------------------

def test_package_imports_nothing_from_either_host():
    """The whole point: the bodies know neither transport. An import of
    `cli.*`, `app.*`, fastapi, click or httpx here would re-couple them."""
    root = pathlib.Path(chaotic_mcp_tools.__file__).parent
    bad = []
    for path in root.rglob("*.py"):
        for line in path.read_text().splitlines():
            if re.match(r"\s*(from|import)\s+(cli|app|fastapi|click|httpx|mcp)\b", line):
                bad.append(f"{path.relative_to(root)}: {line.strip()}")
    assert bad == [], bad


def test_fake_backend_implements_the_protocol():
    """Every method the Protocol declares exists on the fake with the same
    parameter names, so a body calling something the fake lacks fails
    here, not as a confusing `unexpected` envelope in a body test."""
    for name, member in inspect.getmembers(Backend):
        if name.startswith("_") or not inspect.isfunction(member):
            continue
        assert hasattr(FakeBackend, name), f"FakeBackend lacks {name}"


# ---------------------------------------------------------------------------
# registry: bind / capabilities / boundary
# ---------------------------------------------------------------------------

def test_bound_tools_are_coroutine_functions_with_the_body_name_and_doc(fake):
    for body, bound in zip(ALL_TOOLS, bind_all(fake)):
        assert inspect.iscoroutinefunction(bound)
        assert bound.__name__ == body.__name__
        assert bound.__doc__ == body.__doc__
        assert bound.__wrapped__ is body


def test_bound_signature_drops_backend_always():
    for backend in (FakeBackend(team_param=False), FakeBackend(team_param=True)):
        for bound in bind_all(backend):
            assert "backend" not in inspect.signature(bound).parameters


def test_team_parameter_follows_the_capability():
    without = {t.__name__: set(inspect.signature(t).parameters) for t in bind_all(FakeBackend(team_param=False))}
    with_team = {t.__name__: set(inspect.signature(t).parameters) for t in bind_all(FakeBackend(team_param=True))}
    for name in without:
        diff = with_team[name] - without[name]
        if name in TEAM_SCOPED_TOOLS:
            assert diff == {"team"}, name
        else:
            assert diff == set(), name
        assert without[name] - with_team[name] == set()


def test_team_scoped_tools_derived_from_bodies():
    assert TEAM_SCOPED_TOOLS == {
        t.__name__ for t in ALL_TOOLS if "team" in inspect.signature(t).parameters
    }
    problem = toolset_diff(TEAM_SCOPED_TOOLS, "TEAM_SCOPED_TOOLS", expected=EXPECTED_TEAM_SCOPED)
    assert not problem, problem


async def test_team_kwarg_is_dropped_when_not_advertised(fake):
    """A stdio-bound tool called with `team` (which its schema does not
    carry) must not explode -- the kwarg is discarded, never forwarded."""
    tools = _tools(fake)
    result = await tools["label_list"](team="ignored")
    assert result == {"labels": fake.labels}
    assert fake.calls_to("resolve_member_team") == [((None,), {})]


async def test_team_kwarg_is_forwarded_when_advertised():
    fake = FakeBackend(team_param=True)
    await _tools(fake)["label_list"](team="t-explicit")
    assert fake.calls_to("resolve_member_team") == [(("t-explicit",), {})]


async def test_positional_calls_work(fake):
    result = await _tools(fake)["issue_view"]("CHT-1")
    assert result["identifier"] == "CHT-1"


class TestBoundary:
    async def test_tool_input_error(self, fake):
        result = await _tools(fake)["issue_create"](title="x", issue_type="nope")
        assert result["error"]["error_code"] == "tool_input"
        assert "nope" in result["error"]["message"]

    async def test_backend_error_keeps_structure(self):
        detail = {"error_code": "sprint_in_arrears", "message": "Over budget.", "arrears_by": 2}
        fake = FakeBackend(fail_on={"update_issue": BackendError(None, 409, detail)})
        result = await _tools(fake)["issue_update"]("CHT-1", status="done")
        assert result == {"error": {**detail, "http_status": 409}}

    async def test_backend_error_string_detail(self):
        fake = FakeBackend(fail_on={"update_issue": BackendError("Label not found", 404, "Label not found")})
        result = await _tools(fake)["issue_update"]("CHT-1", status="done")
        assert result == {"error": {"message": "Label not found", "error_code": "label_not_found", "http_status": 404}}

    async def test_issue_not_found_says_it_may_be_out_of_reach(self):
        """The same words and code on both transports, naming the MCP
        tool rather than a CLI command (CHT-1958)."""
        fake = FakeBackend()
        result = await _tools(fake)["issue_view"]("CHT-404")
        error = result["error"]
        assert error["error_code"] == "issue_not_found" and error["http_status"] == 404
        assert error["message"].startswith("Issue not found. It may not exist")
        assert "project_list" in error["message"] and "chaotic " not in error["message"]

    async def test_unreachable_parent_says_so(self):
        """issue_update(parent=...) on an issue out of reach (review I2)."""
        fake = FakeBackend()
        result = await _tools(fake)["issue_update"]("CHT-1", parent="ENG-404")
        error = result["error"]
        assert error["error_code"] == "issue_not_found"
        assert error["message"].startswith("Parent issue ENG-404 not found. It may not exist")

    async def test_transport_error(self):
        fake = FakeBackend(fail_on={"get_issue": TransportError("Could not connect.", "connect_error")})
        result = await _tools(fake)["issue_view"]("CHT-1")
        assert result == {"error": {"message": "Could not connect.", "error_code": "connect_error"}}

    async def test_unexpected_exception_never_raises(self):
        fake = FakeBackend(fail_on={"get_issue": RuntimeError("kaboom")})
        result = await _tools(fake)["issue_view"]("CHT-1")
        assert result["error"]["error_code"] == "unexpected"
        assert "kaboom" in result["error"]["message"]

    # Enough input for each tool to get PAST its own input validation and
    # make a backend call; the default is one issue identifier.
    _REACHING_KWARGS = {
        "issue_unblock": {"identifier": "CHT-1", "relation_id": "rel-1"},
        "issue_move": {"identifier": "CHT-1", "project": "CHT"},
        "issue_label": {"identifier": "CHT-1", "add": ["bug"]},
        "inbox_mark_read": {"entry_id": "in-1"},
        "doc_revisions": {"document_id": "d"},
        "doc_revision": {"document_id": "d", "version": 1},
        "issue_revision": {"identifier": "CHT-1", "version": 1},
        "sprint_add": {"identifiers": ["CHT-1"]},
        "sprint_remove": {"identifiers": ["CHT-1"]},
        "issue_block": {"identifier": "CHT-1", "blocked": "CHT-2"},
        "issue_comment": {"identifier": "CHT-1", "content": "hi"},
        "issue_create": {"title": "T"},
        "doc_create": {"title": "T"},
        "doc_update": {"document_id": "d", "title": "T"},
        "doc_link": {"document_id": "d", "identifier": "CHT-1"},
        "doc_unlink": {"document_id": "d", "identifier": "CHT-1"},
        "doc_view": {"document_id": "d"},
        "ritual_attest": {"ritual": "retro", "note": "n"},
        "ritual_claim": {"ritual": "retro"},
        "ritual_complete": {"ritual": "retro"},
        "ritual_reject": {"ritual": "close-gate", "identifier": "CHT-1", "note": "n"},
        "team_member": {"who": "@ada"},
        "profile_update": {"bio": "b"},
        "quota_report": {"used_percent": 36},
        "pace_set": {"words": "steady", "all_projects": True},
        "owner_for": {"paths": ["a"]},
        "owner_set": {"who": "me", "rule": "r"},
        "owner_tell": {"identifier": "CHT-1", "paths": ["a"]},
    }

    def test_every_tool_is_guarded(self):
        """Not just the ones tested above: each bound tool returns an
        `unexpected` envelope, never raises, when its FIRST backend call
        blows up -- so the kwargs must carry the tool past its own input
        checks (PR #271 review, finding 3)."""
        async def run():
            out = {}
            for body in ALL_TOOLS:
                fake = FakeBackend(team_param=True)
                for name in [n for n, m in inspect.getmembers(FakeBackend) if inspect.iscoroutinefunction(m)]:
                    fake.fail_on[name] = RuntimeError("first call fails")
                tool = bind(body, fake)
                kwargs = self._REACHING_KWARGS.get(body.__name__, {"identifier": "CHT-1"})
                accepted = set(inspect.signature(tool).parameters)
                out[body.__name__] = (await tool(**{k: v for k, v in kwargs.items() if k in accepted}), fake)
            return out
        results = asyncio.run(run())
        for name, (result, fake) in results.items():
            assert set(result) == {"error"}, name
            assert result["error"]["error_code"] == "unexpected", (name, result)
            assert fake.calls, f"{name} never reached its backend"


# ---------------------------------------------------------------------------
# errors: the envelope builders
# ---------------------------------------------------------------------------

class TestEnvelope:
    def test_error_envelope_shape(self):
        assert error_envelope("m") == {"error": {"message": "m"}}
        assert error_envelope("m", "code", extra=1) == {"error": {"message": "m", "error_code": "code", "extra": 1}}
        assert RESPONSE_SHAPES["error_envelope"] == {"always": ["message", "error_code"], "when_known": ["http_status"]}

    def test_validation_payload_is_value_blind(self):
        payload = validation_payload([{"loc": ["body", "title"], "msg": "field required", "input": "SECRET"}])
        assert payload == {
            "message": "title: field required",
            "error_code": "validation_error",
            "errors": [{"loc": ["body", "title"], "msg": "field required"}],
            "http_status": 422,
        }
        assert "SECRET" not in str(payload)

    def test_validation_payload_keeps_integer_loc_parts(self):
        """The REST 422 handler emits list indexes as ints; both transports
        forward them untouched so the envelope is the wire shape."""
        payload = validation_payload([{"loc": ["body", "identifiers", 0], "msg": "bad"}])
        assert payload["errors"] == [{"loc": ["body", "identifiers", 0], "msg": "bad"}]
        assert payload["message"] == "identifiers.0: bad"

    def test_validation_payload_tolerates_non_dict_entries(self):
        payload = validation_payload(["weird"])
        assert payload["errors"] == [{"loc": [], "msg": "weird"}]
        assert payload["message"] == "weird"

    def test_dict_detail_without_message_gets_a_sentence(self):
        assert backend_error_payload(BackendError(None, 409, {"arrears_by": 3}))["message"] == "Request failed (HTTP 409)."
        assert backend_error_payload(BackendError(None, 409, {"error_code": "x_y"}))["message"] == "Request failed (x_y)."

    def test_dict_detail_without_message_prefers_the_adapter_rendering(self):
        payload = backend_error_payload(BackendError("Rendered by the CLI", 400, {"arrears_by": 3}))
        assert payload == {"arrears_by": 3, "message": "Rendered by the CLI", "error_code": "bad_request", "http_status": 400}

    def test_dict_detail_with_message_wins(self):
        payload = backend_error_payload(BackendError("cli text", 409, {"message": "server text", "error_code": "c"}))
        assert payload["message"] == "server text"

    def test_list_detail_goes_through_validation_payload(self):
        payload = backend_error_payload(BackendError("Validation error: x", 422, [{"loc": ["x"], "msg": "bad"}]))
        assert payload["error_code"] == "validation_error" and payload["http_status"] == 422

    @pytest.mark.parametrize("status,detail,code", [
        (400, "Bad", "bad_request"), (401, "Invalid API key", "not_authenticated"), (403, "No", "forbidden"),
        (404, "Team not found", "team_not_found"), (404, "Not Found", "not_found"), (409, {"arrears_by": 3}, "conflict"), (500, "Oops", "unexpected"), (503, "Busy", "unavailable"),
        (None, None, "request_failed"), (409, {"error_code": "x_y"}, "x_y"),
    ])
    def test_there_is_always_a_code(self, status, detail, code):
        """CHT-2536."""
        assert backend_error_payload(BackendError("m", status, detail))["error_code"] == code

    def test_string_detail(self):
        assert backend_error_payload(BackendError("Not found", 404, "Not found")) == {"message": "Not found", "error_code": "not_found", "http_status": 404}
        assert backend_error_payload(BackendError("local", None, None)) == {"message": "local", "error_code": "request_failed"}


# ---------------------------------------------------------------------------
# Body behaviour (once, for both transports)
# ---------------------------------------------------------------------------

class TestIssueListBody:
    async def test_over_fetches_one_row_for_truncation(self, fake):
        fake.list_result = [dict(fake.issues["CHT-1"])] * 3
        result = await _tools(fake)["issue_list"](limit=2)
        (args, kwargs), = fake.calls_to("list_issues")
        assert kwargs["limit"] == 3
        assert result["count"] == 2 and result["truncated"] is True
        assert set(result["issues"][0]) == set(RESPONSE_SHAPES["compact_issue_fields"])

    async def test_python_sorted_keys_probe_at_offset_instead(self, fake):
        fake.list_result = [dict(fake.issues["CHT-1"])]
        result = await _tools(fake)["issue_list"](limit=1, sort_by="priority")
        first, probe = fake.calls_to("list_issues")
        assert first[1]["limit"] == 1 and "skip" not in first[1]
        assert probe[1]["skip"] == 1 and probe[1]["limit"] == 1
        assert probe[1]["sort_by"] == "created" and probe[1]["order"] == "desc"
        assert result["truncated"] is True  # the probe returned a row

    async def test_all_projects_with_sprint_is_refused_before_any_call(self, fake):
        result = await _tools(fake)["issue_list"](all_projects=True, sprint="current")
        assert result["error"]["error_code"] == "tool_input"
        assert fake.calls == []

    async def test_explicit_project_beats_all_projects(self, fake):
        await _tools(fake)["issue_list"](all_projects=True, project="X")
        assert fake.calls_to("resolve_project") == [(("X", None), {})]
        assert fake.calls_to("resolve_team") == []

    async def test_statuses_and_priorities_are_passed_as_lists(self, fake):
        await _tools(fake)["issue_list"](status=["todo", "done"], priority=["high"])
        (_, kwargs), = fake.calls_to("list_issues")
        assert kwargs["statuses"] == ["todo", "done"] and kwargs["priorities"] == ["high"]

    async def test_detail_returns_full_rows(self, fake):
        fake.list_result = [dict(fake.issues["CHT-1"])]
        result = await _tools(fake)["issue_list"](detail=True)
        assert result["issues"] == [fake.issues["CHT-1"]]


class TestIssueListAssignee:
    async def test_resolved_as_a_filter(self, fake):
        """A list filter may name whoever the `where` language can,
        deactivated members included (CHT-1839)."""
        await _tools(fake)["issue_list"](assignee="Gone Person")
        assert fake.calls_to("resolve_assignee") == [
            (("Gone Person", "team-1"), {"project_id": "proj-1", "purpose": "filter"})]


class TestIssueListWhere:
    """`where` (CHT-1718) runs the query endpoint instead of the list."""

    async def test_where_alone(self, fake):
        fake.list_result = [dict(fake.issues["CHT-1"])]
        fake.query_total = 1
        result = await _tools(fake)["issue_list"](where="status=todo or assignee=me")
        assert fake.calls_to("list_issues") == []
        (_, kwargs), = fake.calls_to("query_issues")
        assert kwargs["where"] == "status=todo or assignee=me"
        assert kwargs["filter_json"] is None
        assert kwargs["order"] == "-updated"
        assert kwargs["project_id"] == "proj-1" and kwargs["team_id"] is None
        assert result["count"] == 1 and result["truncated"] is False
        assert result["total"] == 1 and result["where"] == "status=todo or assignee=me"
        assert set(result["issues"][0]) == set(RESPONSE_SHAPES["compact_issue_fields"])

    async def test_plain_filters_become_anded_rows(self, fake):
        await _tools(fake)["issue_list"](
            where="type=bug", status=["todo"], priority=["high", "urgent"], assignee="me",
            label="ux", search="login", sort_by="priority", order="asc",
        )
        (_, kwargs), = fake.calls_to("query_issues")
        assert json.loads(kwargs["filter_json"]) == {"match": "all", "rows": [
            {"field": "status", "op": "is", "values": ["todo"]},
            {"field": "priority", "op": "is", "values": ["high", "urgent"]},
            {"field": "assignee", "op": "is", "values": ["user-me"]},
            {"field": "label", "op": "is", "values": ["ux"]},
            {"field": "text", "op": "contains", "values": ["login"]},
        ]}
        assert kwargs["order"] == "priority"

    async def test_truncated_comes_from_total(self, fake):
        fake.list_result = [dict(fake.issues["CHT-1"])] * 2
        fake.query_total = 7
        result = await _tools(fake)["issue_list"](where="type=bug", limit=2, all_projects=True)
        (_, kwargs), = fake.calls_to("query_issues")
        assert kwargs["project_id"] is None and kwargs["team_id"] == "team-1"
        assert kwargs["limit"] == 2
        assert result["truncated"] is True and result["total"] == 7

    async def test_blank_where_is_the_plain_list(self, fake):
        await _tools(fake)["issue_list"](where="  ")
        assert fake.calls_to("query_issues") == []
        assert len(fake.calls_to("list_issues")) == 1


class TestIssueViewBody:
    async def test_caps_comments_and_reports_counts(self, fake):
        result = await _tools(fake)["issue_view"]("CHT-1")
        assert result["comment_count"] == 25
        assert result["earlier_comments"] == 5
        assert len(result["comments"]) == RESPONSE_SHAPES["issue_view_comment_cap"]
        assert result["comments"][-1] == {"id": "c24"}  # newest kept
        assert fake.calls_to("list_comments") == [(("i1", RESPONSE_SHAPES["issue_view_fetch_limit"]), {})]
        assert result["sub_issue_count"] == 1
        assert set(result["sub_issues"][0]) == set(RESPONSE_SHAPES["compact_issue_fields"])

    async def test_comments_of_one_time_stay_on_one_page(self, fake, monkeypatch):
        """Or `before` that time would skip those the page left out."""
        stamps = [f"2026-01-01T00:00:{min(n, 8) if n < 12 else n:02}Z" for n in range(30)]  # 8 to 11 alike

        async def comments(issue_id, limit, skip=0):
            return [{"id": f"c{n}", "created_at": at} for n, at in enumerate(stamps)][skip:skip + limit]

        monkeypatch.setattr(fake, "list_comments", comments)
        view = _tools(fake)["issue_view"]
        newest = await view("CHT-1")
        assert [c["id"] for c in newest["comments"]] == [f"c{n}" for n in range(8, 30)]
        assert newest["earlier_comments"] == 8
        rest = await view("CHT-1", before="2026-01-01T02:00:08+02:00")  # the same time, in another zone
        assert [c["id"] for c in rest["comments"]] == [f"c{n}" for n in range(8)]

    async def test_pages_past_the_fetch_limit(self, fake, monkeypatch):
        """Past one page the count and the newest comments stay right
        (CHT-2073): it used to stop at the first ISSUE_VIEW_FETCH_LIMIT."""
        from chaotic_mcp_tools.tools import issues as issue_tools

        monkeypatch.setattr(issue_tools, "ISSUE_VIEW_FETCH_LIMIT", 10)
        fake.comment_total = 25
        result = await _tools(fake)["issue_view"]("CHT-1")
        assert result["comment_count"] == 25
        assert result["comments"][-1] == {"id": "c24"}
        assert [c["id"] for c in result["comments"]] == [f"c{n}" for n in range(5, 25)]
        assert fake.calls_to("list_comments") == [
            (("i1", 10), {}), (("i1", 10), {"skip": 10}), (("i1", 10), {"skip": 20})]

    async def test_an_exact_multiple_of_the_limit_asks_once_more(self, fake, monkeypatch):
        from chaotic_mcp_tools.tools import issues as issue_tools

        monkeypatch.setattr(issue_tools, "ISSUE_VIEW_FETCH_LIMIT", 10)
        fake.comment_total = 20
        result = await _tools(fake)["issue_view"]("CHT-1")
        assert result["comment_count"] == 20
        assert len(fake.calls_to("list_comments")) == 3  # the last one comes back empty

    async def test_a_server_that_ignores_skip_does_not_loop(self, fake, monkeypatch):
        from chaotic_mcp_tools.tools import issues as issue_tools

        monkeypatch.setattr(issue_tools, "ISSUE_VIEW_FETCH_LIMIT", 10)

        async def first_page_always(issue_id, limit, skip=0):
            fake._rec("list_comments", issue_id, limit, skip=skip)
            return [{"id": f"c{n}"} for n in range(limit)]

        monkeypatch.setattr(fake, "list_comments", first_page_always)
        result = await _tools(fake)["issue_view"]("CHT-1")
        assert result["comment_count"] == 10
        assert len(fake.calls_to("list_comments")) == 2

    async def test_failed_sub_issue_fetch_is_tolerated(self):
        fake = FakeBackend(fail_on={"list_sub_issues": BackendError("nope", 403, "nope")})
        result = await _tools(fake)["issue_view"]("CHT-1")
        assert result["sub_issues"] == [] and result["sub_issue_count"] == 0


class TestIssueCommentBody:
    async def test_an_unresolvable_assignee_posts_nothing(self, fake):
        """The assignee is resolved before the comment is posted, so a
        refused one fails the whole call (CHT-1839)."""
        async def refuse(value, team_id, project_id=None, purpose="assign"):
            raise chaotic_mcp_tools.ToolInputError(f"Could not resolve assignee '{value}'.")

        fake.resolve_assignee = refuse
        result = await _tools(fake)["issue_comment"]("CHT-1", "hi", assign_to="nobody")
        assert result["error"]["error_code"] == "tool_input"
        assert fake.calls_to("create_comment") == []
        assert fake.calls_to("update_issue") == []

    async def test_the_current_assignee_is_not_resolved_again(self, fake):
        """Re-sending who holds it is not a new choice (CHT-1839)."""
        fake.issues["CHT-1"]["assignee_id"] = "user-gone"
        await _tools(fake)["issue_comment"]("CHT-1", "hi", assign_to="user-gone")
        assert fake.calls_to("resolve_assignee") == []
        (_, kwargs), = fake.calls_to("update_issue")
        assert kwargs == {"assignee_id": "user-gone"}

    async def test_asking_whoever_holds_it_says_they_were_not_notified(self, fake):
        """CHT-2146: assigning it to them again changes nothing."""
        fake.issues["CHT-1"]["assignee_id"] = "user-ada"
        result = await _tools(fake)["issue_comment"]("CHT-1", "A or B?", assign_to="user-ada")
        assert "did not notify them" in result["warnings"][-1]
        result = await _tools(fake)["issue_comment"]("CHT-1", "hi")
        assert "warnings" not in result

    async def test_a_refused_assignment_posts_nothing(self, fake):
        """CHT-1858: assigned before posting, so a retry after a refused
        assignment does not post the comment twice."""
        fake.fail_on["update_issue"] = BackendError(
            "The assignee changed", 409, {"error_code": "assignee_changed", "message": "The assignee changed"})
        result = await _tools(fake)["issue_comment"]("CHT-1", "hi", assign_to="me")
        assert result["error"]["error_code"] == "assignee_changed"
        assert result["error"]["message"].startswith("The issue was not assigned: ")
        assert "the comment was not posted" in result["error"]["message"]
        assert fake.calls_to("create_comment") == []

    async def test_an_unknown_outcome_on_the_assignment_says_so(self, fake):
        fake.fail_on["update_issue"] = BackendError("No answer", None, {"error_code": "write_outcome_unknown"})
        result = await _tools(fake)["issue_comment"]("CHT-1", "hi", assign_to="me")
        assert result["error"]["message"].startswith("The assignment may or may not have been made: ")
        assert fake.calls_to("create_comment") == []

    async def test_a_failed_post_after_assigning_says_the_issue_was_assigned(self, fake):
        fake.fail_on["create_comment"] = BackendError("Content is empty", 422, {"message": "Content is empty"})
        result = await _tools(fake)["issue_comment"]("CHT-1", "hi", assign_to="me")
        assert result["error"]["message"].startswith("The comment was not posted: ")
        assert "the issue was assigned as asked" in result["error"]["message"]

    async def test_a_refused_assignment_removes_the_files(self, fake):
        import base64
        fake.fail_on["update_issue"] = BackendError("Not a member", 400, {"message": "Not a member"})
        png = base64.b64encode(b"\x89PNG\r\n").decode()
        result = await _tools(fake)["issue_comment"](
            "CHT-1", "hi", assign_to="me", attach=[{"content_base64": png, "filename": "a.png"}])
        assert "The issue was not assigned" in result["error"]["message"]
        assert "removed again" in result["error"]["message"]
        assert fake.uploaded == [] and fake.calls_to("create_comment") == []
        order = [n for n, *_ in fake.calls if n in ("upload_attachment", "update_issue", "delete_attachment")]
        assert order == ["upload_attachment", "update_issue", "delete_attachment"]

    async def test_an_unanswered_post_after_assigning_is_not_called_unposted(self, fake):
        fake.fail_on["create_comment"] = BackendError("No answer", None, {"error_code": "write_outcome_unknown"})
        result = await _tools(fake)["issue_comment"]("CHT-1", "hi", assign_to="me")
        assert result["error"]["message"].startswith("The comment may or may not have been posted: ")

    async def test_a_cancelled_assignment_removes_the_files(self, fake):
        import base64

        import anyio
        fake.fail_on["update_issue"] = anyio.get_cancelled_exc_class()()
        png = base64.b64encode(b"\x89PNG\r\n").decode()
        with pytest.raises(anyio.get_cancelled_exc_class()):
            await _tools(fake)["issue_comment"](
                "CHT-1", "hi", assign_to="me", attach=[{"content_base64": png, "filename": "a.png"}])
        assert fake.uploaded == [] and fake.calls_to("create_comment") == []

    async def test_assigns_then_posts(self, fake):
        await _tools(fake)["issue_comment"]("CHT-1", "hi", assign_to="me")
        order = [name for name, *_ in fake.calls if name in ("update_issue", "create_comment")]
        assert order == ["update_issue", "create_comment"]

    async def test_assignee_resolved_in_the_issues_project(self, fake):
        await _tools(fake)["issue_comment"]("CHT-1", "hi", assign_to="me")
        assert fake.calls_to("resolve_assignee") == [(("me", "team-1"), {"project_id": "proj-1", "purpose": "assign"})]
        assert len(fake.calls_to("create_comment")) == 1


class TestIssueUpdateBody:
    async def test_the_current_assignee_is_not_resolved_again(self, fake):
        """An agent that reads a ticket and writes its fields back is not
        refused for an assignee who has since been deactivated: the API
        accepts the value the row already holds, so this does too
        (CHT-1839)."""
        fake.issues["CHT-1"]["assignee_id"] = "user-gone"
        await _tools(fake)["issue_update"]("CHT-1", assignee="user-gone", title="x")
        assert fake.calls_to("resolve_assignee") == []
        (_, kwargs), = fake.calls_to("update_issue")
        assert kwargs == {"assignee_id": "user-gone", "title": "x"}

    async def test_another_value_is_resolved(self, fake):
        fake.issues["CHT-1"]["assignee_id"] = "user-gone"
        await _tools(fake)["issue_update"]("CHT-1", assignee="Gone Person")
        assert fake.calls_to("resolve_assignee") == [
            (("Gone Person", "team-1"), {"project_id": "proj-1", "purpose": "assign"})]

    async def test_no_fields_is_an_input_error(self, fake):
        result = await _tools(fake)["issue_update"]("CHT-1")
        assert result["error"]["error_code"] == "tool_input"

    async def test_returns_the_update_result(self, fake):
        result = await _tools(fake)["issue_update"]("CHT-1", status="done", estimate=3)
        assert result == {"id": "i1", "updated": {"status": "done", "estimate": 3}}
        assert len(fake.calls_to("get_issue")) == 1

    async def test_unassigned_clears_without_resolving(self, fake):
        await _tools(fake)["issue_update"]("CHT-1", assignee=" Unassigned ")
        (_, kwargs), = fake.calls_to("update_issue")
        assert kwargs == {"assignee_id": None}
        assert fake.calls_to("resolve_assignee") == []

    async def test_assignee_resolved_in_the_issues_team(self, fake):
        await _tools(fake)["issue_update"]("CHT-1", assignee="me")
        assert fake.calls_to("team_for_project") == [(("proj-1",), {})]
        assert fake.calls_to("resolve_assignee") == [(("me", "team-1"), {"project_id": "proj-1", "purpose": "assign"})]

    async def test_attest_goes_with_the_update(self, fake):
        """One request, so the server records both or neither (CHT-1472)."""
        await _tools(fake)["issue_update"]("CHT-1", status="done", attest={"close-gate": "done it"})
        assert fake.calls_to("update_issue") == [(("i1",), {"status": "done", "attest": {"close-gate": "done it"}})]
        assert fake.calls_to("attest_ritual_for_issue") == [] and fake.calls_to("complete_gate_ritual_for_issue") == []

    async def test_attest_alone_is_an_update(self, fake):
        await _tools(fake)["issue_update"]("CHT-1", attest={"close-gate": "done it"})
        assert fake.calls_to("update_issue") == [(("i1",), {"attest": {"close-gate": "done it"}})]

    async def test_attest_empty_note_is_an_input_error(self, fake):
        result = await _tools(fake)["issue_update"]("CHT-1", attest={"close-gate": "  "})
        assert result["error"]["error_code"] == "tool_input"

    async def test_title_and_description_are_passed_through(self, fake):
        await _tools(fake)["issue_update"]("CHT-1", title="New", description="Body")
        (_, kwargs), = fake.calls_to("update_issue")
        assert kwargs == {"title": "New", "description": "Body"}

    async def test_parent_resolves_identifier_to_id(self, fake):
        await _tools(fake)["issue_update"]("CHT-1", parent=" CHT-2 ")
        assert ("CHT-2",) in [args for args, _ in fake.calls_to("get_issue")]
        (_, kwargs), = fake.calls_to("update_issue")
        assert kwargs == {"parent_id": "i2"}

    async def test_issue_type_resolves_aliases(self, fake):
        # CHT-1885: promote a ticket that grew children to an epic.
        await _tools(fake)["issue_update"]("CHT-1", issue_type="Epic")
        await _tools(fake)["issue_update"]("CHT-1", issue_type="feat")
        assert [kw for _, kw in fake.calls_to("update_issue")] == [
            {"issue_type": "epic"}, {"issue_type": "feature"},
        ]

    async def test_unknown_issue_type_is_an_input_error_before_any_write(self, fake):
        result = await _tools(fake)["issue_update"]("CHT-1", issue_type="saga", status="done")
        assert result["error"]["error_code"] == "tool_input"
        assert fake.calls_to("update_issue") == []

    async def test_follow_children_unpins(self, fake):
        await _tools(fake)["issue_update"]("CHT-1", follow_children=True)
        (_, kwargs), = fake.calls_to("update_issue")
        assert kwargs == {"status_follows_children": True}

    async def test_follow_children_with_status_is_an_input_error(self, fake):
        result = await _tools(fake)["issue_update"]("CHT-1", follow_children=True, status="todo")
        assert result["error"]["error_code"] == "tool_input"

    async def test_null_close_followups_are_dropped(self, fake):
        async def upd(issue_id, **fields):
            return {"id": issue_id, "parent_prompt": None, "open_children": None}
        fake.update_issue = upd
        result = await _tools(fake)["issue_update"]("CHT-1", title="x")
        assert "parent_prompt" not in result and "open_children" not in result

    async def test_no_parent_sends_explicit_null(self, fake):
        await _tools(fake)["issue_update"]("CHT-1", no_parent=True)
        (_, kwargs), = fake.calls_to("update_issue")
        assert kwargs == {"parent_id": None}

    async def test_parent_and_no_parent_together_is_an_input_error(self, fake):
        result = await _tools(fake)["issue_update"]("CHT-1", parent="CHT-2", no_parent=True)
        assert result["error"]["error_code"] == "tool_input"
        assert fake.calls_to("update_issue") == []

    async def test_blank_parent_is_an_input_error_not_a_detach(self, fake):
        result = await _tools(fake)["issue_update"]("CHT-1", parent="  ")
        assert result["error"]["error_code"] == "tool_input"
        assert fake.calls_to("update_issue") == []

    async def test_self_parent_is_an_input_error(self, fake):
        result = await _tools(fake)["issue_update"]("CHT-1", parent="CHT-1")
        assert result["error"]["error_code"] == "tool_input"
        assert fake.calls_to("update_issue") == []

    async def test_cross_project_parent_fails_before_attesting(self, fake):
        fake.issues["CHT-9"] = {"id": "i9", "identifier": "OTH-9", "project_id": "proj-2"}
        fake.pending_issue_rituals = {"pending_rituals": [
            {"id": "r-ticket", "name": "close-gate", "approval_mode": "auto"}], "completed_rituals": []}
        result = await _tools(fake)["issue_update"]("CHT-1", parent="CHT-9", attest={"close-gate": "x"})
        assert result["error"]["error_code"] == "tool_input"
        assert "different project" in result["error"]["message"]
        assert fake.calls_to("attest_ritual_for_issue") == []
        assert fake.calls_to("update_issue") == []

    async def test_non_404_parent_lookup_error_is_not_reworded(self, fake):
        real_get = fake.get_issue

        async def get_issue(identifier):
            if identifier == "CHT-2":
                raise BackendError("upstream exploded", 500, "upstream exploded")
            return await real_get(identifier)

        fake.get_issue = get_issue
        result = await _tools(fake)["issue_update"]("CHT-1", parent="CHT-2")
        assert result["error"]["message"] == "upstream exploded"
        assert fake.calls_to("update_issue") == []

    async def test_cycle_fails_before_attesting(self, fake):
        # CHT-3 -> CHT-2 -> CHT-1: making CHT-3 the parent of CHT-1 closes a loop.
        fake.issues["CHT-2"].update(parent_id="i1", parent_identifier="CHT-1")
        fake.issues["CHT-3"] = {"id": "i3", "identifier": "CHT-3", "project_id": "proj-1",
                                "parent_id": "i2", "parent_identifier": "CHT-2"}
        fake.pending_issue_rituals = {"pending_rituals": [
            {"id": "r-ticket", "name": "close-gate", "approval_mode": "auto"}], "completed_rituals": []}
        result = await _tools(fake)["issue_update"]("CHT-1", parent="CHT-3", status="done",
                                                    attest={"close-gate": "x"})
        assert result["error"]["error_code"] == "tool_input"
        assert "cycle" in result["error"]["message"]
        assert fake.calls_to("attest_ritual_for_issue") == []
        assert fake.calls_to("update_issue") == []

    async def test_non_cyclic_ancestor_chain_is_allowed(self, fake):
        fake.issues["CHT-3"] = {"id": "i3", "identifier": "CHT-3", "project_id": "proj-1"}
        fake.issues["CHT-2"].update(parent_id="i3", parent_identifier="CHT-3")
        await _tools(fake)["issue_update"]("CHT-1", parent="CHT-2")
        (_, kwargs), = fake.calls_to("update_issue")
        assert kwargs == {"parent_id": "i2"}

    async def test_missing_project_ids_are_not_a_match(self, fake):
        fake.issues["CHT-1"]["project_id"] = None
        fake.issues["CHT-2"]["project_id"] = None
        result = await _tools(fake)["issue_update"]("CHT-1", parent="CHT-2")
        assert result["error"]["error_code"] == "tool_input"
        assert fake.calls_to("update_issue") == []

    async def test_unknown_parent_fails_before_any_write(self, fake):
        fake.pending_issue_rituals = {"pending_rituals": [
            {"id": "r-ticket", "name": "close-gate", "approval_mode": "auto"}], "completed_rituals": []}
        result = await _tools(fake)["issue_update"]("CHT-1", parent="CHT-404", attest={"close-gate": "x"})
        assert result["error"]["error_code"] == "issue_not_found"
        assert result["error"]["message"].startswith("Parent issue CHT-404 not found. It may not exist")
        assert fake.calls_to("attest_ritual_for_issue") == []
        assert fake.calls_to("update_issue") == []


class TestIssueStartBody:
    async def test_claims_as_me(self, fake):
        result = await _tools(fake)["issue_start"]("CHT-1")
        (_, kwargs), = fake.calls_to("update_issue")
        assert kwargs == {"assignee_id": "user-me", "status": "in_progress"}
        assert result == {"id": "i1", "updated": kwargs}

    async def test_lease_seconds_only_when_given(self, fake):
        await _tools(fake)["issue_start"]("CHT-1", lease_seconds=90)
        (_, kwargs), = fake.calls_to("update_issue")
        assert kwargs["lease_seconds"] == 90


class TestEstimateScaleWarning:
    """issue_create / issue_update warn about an off-scale estimate in
    `warnings`; the write itself is never blocked (CHT-1365)."""

    async def test_an_unreached_handle_is_reported_beside_it(self, fake):
        """CHT-2270; and an empty list from the server is not repeated."""
        said, create = ["@nobody matches nobody"], fake.create_issue

        async def with_warnings(*args, **kwargs):
            return {**await create(*args, **kwargs), "warnings": list(said)}
        fake.create_issue = with_warnings
        result = await _tools(fake)["issue_create"](title="T", description="@nobody", estimate=7)
        assert result["warnings"][0] == "@nobody matches nobody"
        assert len(result["warnings"]) == 2

        async def updated(issue_id, **fields):
            return {"id": issue_id, "warnings": list(said)}
        fake.update_issue = updated
        assert (await _tools(fake)["issue_update"]("CHT-1", description="@nobody"))["warnings"] == said
        said.clear()
        assert "warnings" not in await _tools(fake)["issue_update"]("CHT-1", description="hi")
        assert "warnings" not in await _tools(fake)["issue_create"](title="T")

    async def test_create_off_scale_carries_a_warning(self, fake):
        result = await _tools(fake)["issue_create"](title="T", estimate=7)
        assert result["identifier"] == "CHT-1" or "identifier" in result
        assert result["warnings"] == [
            "Estimate 7 is not on this project's fibonacci scale (1, 2, 3, 5, 8, 13, 21); "
            "nearest is 8. Stored as given."
        ]
        assert fake.calls_to("get_project") == [(("proj-1",), {})]

    async def test_create_on_scale_has_no_warnings_key(self, fake):
        result = await _tools(fake)["issue_create"](title="T", estimate=5)
        assert "warnings" not in result

    async def test_update_off_scale_warns_against_the_issue_project(self, fake):
        fake.estimate_scale = "powers_of_2"
        result = await _tools(fake)["issue_update"]("CHT-1", estimate=3)
        assert result["warnings"][0].startswith("Estimate 3 is not on this project's powers_of_2 scale")

    async def test_lookup_failure_never_fails_the_write(self):
        fake = FakeBackend(fail_on={"get_project": BackendError("boom", 500, "boom")})
        result = await _tools(fake)["issue_create"](title="T", estimate=7)
        assert "error" not in result and "warnings" not in result


class TestRevisionTools:
    """CHT-1335: history the agent writes (doc_update / description edits)
    is readable from the same surface."""

    async def test_doc_revisions_resolve_the_document_and_list(self, fake):
        result = await _tools(fake)["doc_revisions"]("Some title")
        assert [r["version"] for r in result["revisions"]] == [2, 1]
        assert result["count"] == 2 and result["truncated"] is False
        assert fake.calls_to("resolve_document") == [(("Some title",), {})]
        assert fake.calls_to("list_document_revisions") == [(("doc-1",), {"limit": 21})]

    async def test_doc_revision_fetches_one_snapshot(self, fake):
        result = await _tools(fake)["doc_revision"]("d1", version=1)
        assert result["content"] == "old" and result["version"] == 1

    async def test_unknown_version_is_the_backend_404(self, fake):
        """A version that does not exist is a not-found from the backend, on
        both transports, and the body passes it through untouched."""
        missing = BackendError("Revision not found", 404, "Revision not found")
        fake = FakeBackend(fail_on={"get_document_revision": missing, "get_issue_description_revision": missing})
        for name, kwargs in (
            ("doc_revision", {"document_id": "doc-1", "version": 9}),
            ("issue_revision", {"identifier": "CHT-1", "version": 9}),
        ):
            result = await _tools(fake)[name](**kwargs)
            assert result == {"error": {"message": "Revision not found", "error_code": "revision_not_found", "http_status": 404}}, name

    async def test_issue_revisions_go_through_the_issue_id(self, fake):
        result = await _tools(fake)["issue_revisions"]("CHT-1")
        assert result["revisions"][0]["id"] == "irev-1"
        assert fake.calls_to("list_issue_description_revisions") == [(("i1",), {"limit": 21})]
        snap = await _tools(fake)["issue_revision"]("CHT-1", version=1)
        assert snap["description"] == "was"

    async def test_limit_truncation_marker(self, fake):
        result = await _tools(fake)["doc_revisions"]("d1", limit=1)
        assert result["count"] == 1 and result["truncated"] is True


class TestInboxTools:
    """CHT-1338: the mailbox the system keeps for an agent is readable
    from the agent's own surface."""

    async def test_list_is_compact_and_spans_every_team_by_default(self, fake):
        """The inbox is addressed to the caller, not a team: with no `team`
        the backend is asked for every team (None), which also keeps the
        tool usable from a project-scoped key (PR #285 review)."""
        result = await _tools(fake)["inbox_list"]()
        assert result["count"] == 2 and result["truncated"] is False and result["unread_only"] is False
        assert set(result["entries"][0]) == {
            "id", "kind", "title", "url", "issue_identifier", "document_title", "source_user_name",
            "source_user", "created_at", "read_at",
        }
        assert "body" not in result["entries"][0]
        assert fake.calls_to("list_inbox") == [((None,), {"unread": False, "limit": 21})]
        assert fake.calls_to("resolve_member_team") == []

    async def test_explicit_team_is_resolved(self):
        fake = FakeBackend(team_param=True)
        await _tools(fake)["inbox_list"](team="team-1")
        assert fake.calls_to("resolve_member_team") == [(("team-1",), {})]
        assert fake.calls_to("list_inbox") == [(("team-1",), {"unread": False, "limit": 21})]
        assert (await _tools(fake)["inbox_mark_all_read"](team="team-1"))["marked_count"] == 1
        assert fake.calls_to("mark_all_inbox_read")[-1] == (("team-1",), {})

    async def test_limit_never_exceeds_what_the_route_accepts(self, fake):
        """The body fetches limit + 1 to detect truncation and the REST route
        caps limit at 200, so the largest page is 199 (PR #285 review)."""
        await _tools(fake)["inbox_list"](limit=199)
        assert fake.calls_to("list_inbox")[-1][1]["limit"] == 200
        # The 199 ceiling itself is pinned by the schema snapshot
        # (docs/mcp-toolset-schema.json, inbox_list.limit.maximum).

    async def test_unread_filter_and_detail(self, fake):
        result = await _tools(fake)["inbox_list"](unread=True, detail=True)
        assert [e["id"] for e in result["entries"]] == ["in-1"]
        assert result["entries"][0]["body"] == "@agent please look"
        assert result["unread_only"] is True

    @pytest.mark.parametrize("kind", ["review_approved", "gate_rejected"])
    async def test_a_humans_answer_carries_its_body(self, fake, kind):
        """CHT-2359: what they wrote is the point, so the compact row has
        it; other kinds do not grow one."""
        fake.inbox[0].update(kind=kind, body="Option B, please")
        rows = (await _tools(fake)["inbox_list"]())["entries"]
        assert rows[0]["body"] == "Option B, please"
        assert "body" not in rows[1]

    async def test_mark_read_and_mark_all(self, fake):
        entry = await _tools(fake)["inbox_mark_read"]("in-1")
        assert entry["id"] == "in-1" and entry["read_at"] == "now"
        assert (await _tools(fake)["inbox_mark_all_read"]())["marked_count"] == 0
        fake.inbox[1]["read_at"] = None
        assert (await _tools(fake)["inbox_mark_all_read"]())["marked_count"] == 1
        assert fake.calls_to("mark_all_inbox_read")[-1] == ((None,), {})


class TestScopeDefaults:
    async def test_issue_ready_without_project_refuses_instead_of_widening(self, fake):
        """CHT-1355: no `project`, no current project, no `all_projects` used
        to silently answer with the whole team's ready work on stdio (and
        raise on HTTP). Both now refuse; the widening is opt-in."""
        fake.current_project = None
        result = await _tools(fake)["issue_ready"]()
        assert result["error"]["error_code"] == "tool_input"
        assert "No project selected" in result["error"]["message"]
        assert fake.calls_to("list_ready_issues") == []

    async def test_issue_ready_all_projects_is_the_explicit_widening(self, fake):
        fake.current_project = None
        await _tools(fake)["issue_ready"](all_projects=True)
        (_, kwargs), = fake.calls_to("list_ready_issues")
        assert kwargs["project_id"] is None and kwargs["team_id"] == "team-1"

    async def test_issue_ready_with_current_project_is_project_scoped(self, fake):
        await _tools(fake)["issue_ready"]()
        (_, kwargs), = fake.calls_to("list_ready_issues")
        assert kwargs["project_id"] == "proj-1" and kwargs["team_id"] is None

    async def test_issue_ready_stays_empty_when_the_setting_cannot_be_read(self, fake):
        """CHT-2357: over stdio a timeout is a TransportError."""
        async def unreachable(*a, **kw):
            raise TransportError("timed out", "timeout")
        fake.get_project = fake.list_projects = unreachable
        for kwargs in ({}, {"all_projects": True}):
            result = await _tools(fake)["issue_ready"](**kwargs)
            assert result["issues"] == [] and "message" not in result

    async def test_doc_list_all_projects_goes_team_wide(self, fake):
        await _tools(fake)["doc_list"](all_projects=True)
        (args, kwargs), = fake.calls_to("list_documents")
        assert args == ("team-1",) and kwargs["project_id"] is None and kwargs["limit"] == 51

    async def test_doc_create_is_global(self, fake):
        await _tools(fake)["doc_create"](title="T", is_global=True)
        (args, kwargs), = fake.calls_to("create_document")
        assert kwargs["project_id"] is None

    async def test_doc_update_icon_and_project_move(self, fake):
        await _tools(fake)["doc_update"]("d", icon="x", project="X")
        (args, kwargs), = fake.calls_to("update_document")
        assert args == ("doc-1",) and kwargs == {"icon": "x", "project_id": "proj-X"}
        result = await _tools(fake)["doc_update"]("d", project="X", is_global=True)
        assert result["error"]["error_code"] == "tool_input"
        result = await _tools(fake)["doc_update"]("d")
        assert "No updates provided" in result["error"]["message"]

    async def test_activity_recent_project_scopes(self, fake):
        await _tools(fake)["activity_recent"](project="X", limit=5)
        (args, kwargs), = fake.calls_to("list_activities")
        assert kwargs == {"limit": 6, "project_id": "proj-X"}


class TestLabelBody:
    async def test_resolves_by_name_case_insensitively_and_is_idempotent(self, fake):
        result = await _tools(fake)["issue_label"]("CHT-1", add=["BUG", "triage"])
        assert fake.calls_to("add_label") == [(("i1", "lab-2"), {})]  # bug already present
        assert result["labels_added"] == ["triage"] and result["labels_removed"] == []

    async def test_one_unknown_label_refuses_the_whole_call(self, fake):
        """Nothing is written when any value fails to resolve (CHT-1352 loop)."""
        for kwargs in ({"add": ["triage", "nope"]}, {"add": ["triage"], "remove": ["nope"]}):
            result = await _tools(fake)["issue_label"]("CHT-1", **kwargs)
            assert result["error"]["error_code"] == "tool_input"
            assert fake.calls_to("add_label") == [] and fake.calls_to("remove_label") == []

    async def test_surrounding_whitespace_is_ignored(self, fake):
        result = await _tools(fake)["issue_label"]("CHT-1", add=[" Triage "])
        assert result["labels_added"] == ["Triage"]
        assert fake.calls_to("add_label") == [(("i1", "lab-2"), {})]

    async def test_a_blank_name_is_refused_not_matched_as_a_prefix(self, fake):
        """'' is a prefix of every id (PR #586 review)."""
        result = await _tools(fake)["issue_label"]("CHT-1", add=["   "])
        assert result["error"]["error_code"] == "tool_input" and "blank" in result["error"]["message"]
        assert fake.calls_to("add_label") == []

    async def test_the_team_labels_are_fetched_once_per_call(self, fake):
        await _tools(fake)["issue_label"]("CHT-1", add=["triage", "bug"], remove=["bug"])
        assert len(fake.calls_to("list_labels")) == 1

    async def test_unknown_label_lists_the_known_ones(self, fake):
        result = await _tools(fake)["issue_label"]("CHT-1", add=["nope"])
        assert result["error"]["error_code"] == "tool_input"
        assert "bug" in result["error"]["message"] and "triage" in result["error"]["message"]
        assert fake.calls_to("add_label") == []

    async def test_refused_label_list_still_takes_a_full_id(self):
        """The advice in the refusal works (PR #586 review)."""
        fake = FakeBackend(fail_on={"list_labels": BackendError("Not authorized", 403, "Not authorized")})
        label_id = "0f2a9c4e-1b2d-4e5f-8a9b-0c1d2e3f4a5b"
        result = await _tools(fake)["issue_label"]("CHT-1", add=[label_id])
        assert "error" not in result, result
        assert fake.calls_to("add_label") == [(("i1", label_id), {})]

    async def test_refused_label_list_gets_the_explanation(self):
        fake = FakeBackend(fail_on={"list_labels": BackendError("Not authorized", 403, "Not authorized")})
        result = await _tools(fake)["issue_label"]("CHT-1", add=["bug"])
        assert result["error"]["error_code"] == "tool_input"
        assert "would not list this team's labels" in result["error"]["message"]
        assert "label id" in result["error"]["message"]

    async def test_requires_add_or_remove(self, fake):
        result = await _tools(fake)["issue_label"]("CHT-1")
        assert result["error"]["error_code"] == "tool_input" and fake.calls == []

    async def test_exact_id_and_id_prefix_resolve(self, fake):
        result = await _tools(fake)["issue_label"]("CHT-2", add=["lab-2"], remove=["lab-"])
        assert "error" in result and "Ambiguous label ID prefix" in result["error"]["message"]
        result = await _tools(fake)["issue_label"]("CHT-2", add=["lab-2"])
        assert result["labels_added"] == ["lab-2"]
        fake.labels.append({"id": "zz-unique", "name": "other"})
        result = await _tools(fake)["issue_label"]("CHT-2", add=["zz-"])
        assert fake.calls_to("add_label")[-1] == (("i2", "zz-unique"), {})

    async def test_ambiguous_name_and_no_labels(self, fake):
        fake.labels.append({"id": "lab-3", "name": "BUG"})
        result = await _tools(fake)["issue_label"]("CHT-2", add=["bug"])
        assert "Ambiguous label name" in result["error"]["message"]
        fake.labels = []
        result = await _tools(fake)["issue_label"]("CHT-2", add=["bug"])
        assert result["error"]["message"] == "No labels exist in this team yet."

    async def test_non_auth_backend_error_during_lookup_propagates(self):
        fake = FakeBackend(fail_on={"list_labels": BackendError("boom", 500, "boom")})
        result = await _tools(fake)["issue_label"]("CHT-1", add=["bug"])
        assert result["error"] == {"message": "boom", "error_code": "unexpected", "http_status": 500}


class TestSprintBody:
    def test_the_server_has_the_last_word(self):
        said = {"budget": 5, "points_spent": 9, "in_arrears": False, "arrears_by": 0, "points_remaining": 3}
        state = with_budget_state(said)
        assert (state["in_arrears"], state["arrears_by"], state["points_remaining"]) == (False, 0, 3)

    async def test_an_older_server_leaves_it_to_us(self, fake):
        result = await _tools(fake)["sprint_current"]()
        assert result["in_arrears"] is False and result["points_remaining"] == 6
        listed = await _tools(fake)["sprint_list"]()
        assert listed["sprints"][0]["in_arrears"] is True and listed["sprints"][0]["arrears_by"] == 2

    async def test_close_reports_the_now_active_sprint(self, fake):
        result = await _tools(fake)["sprint_close"]()
        assert result["entered_limbo"] is False
        assert result["now_active"]["id"] == "sp-active" and result["now_active"]["points_remaining"] == 6

    async def test_close_into_limbo_has_no_now_active(self, fake):
        fake.limbo = {"in_limbo": True, "pending_rituals": [{"name": "retro"}]}
        result = await _tools(fake)["sprint_close"]()
        assert result["entered_limbo"] is True and result["now_active"] is None
        assert fake.calls_to("get_current_sprint") == []

    async def test_close_into_limbo_names_the_pending_rituals(self, fake):
        """The next step after entering limbo is attesting the EVERY_SPRINT
        rituals; the close result carries them so no second call is needed
        (CHT-1381). Same rows and `unattested` list as ritual_pending."""
        retro = {"name": "retro", "approval_mode": "auto", "attestation": None}
        report = {"name": "report", "approval_mode": "review", "attestation": {"note": "written"}}
        fake.limbo = {"in_limbo": True, "pending_rituals": [retro, report]}
        result = await _tools(fake)["sprint_close"]()
        assert result["limbo_pending"] == [retro, report]
        assert result["unattested"] == ["retro"]
        assert fake.calls_to("get_limbo_status") == [(("proj-1",), {})]

    async def test_close_that_rotates_has_empty_limbo_fields(self, fake):
        result = await _tools(fake)["sprint_close"]()
        assert result["limbo_pending"] == [] and result["unattested"] == []
        assert fake.calls_to("get_limbo_status") == []
        assert "lookup_error" not in result

    async def test_failed_limbo_lookup_after_a_close_still_reports_the_close(self):
        """The close committed before the lookup; a timeout on the lookup
        must not read as "the close failed" (PR #278 review)."""
        fake = FakeBackend(fail_on={"get_limbo_status": TransportError("timed out", "timeout")})
        fake.limbo = {"in_limbo": True, "pending_rituals": [{"name": "retro"}]}
        result = await _tools(fake)["sprint_close"]()
        assert "error" not in result
        assert result["entered_limbo"] is True
        assert result["limbo_pending"] is None and result["unattested"] is None
        assert result["lookup_error"] == {"message": "timed out", "error_code": "timeout"}

    async def test_failed_now_active_lookup_after_a_rotation_still_reports_the_close(self):
        fake = FakeBackend(fail_on={"get_current_sprint": BackendError("gone", 503, "gone")})
        result = await _tools(fake)["sprint_close"]()
        assert "error" not in result
        assert result["entered_limbo"] is False and result["now_active"] is None
        assert result["lookup_error"]["http_status"] == 503

    async def test_sprint_add_reports_partial_failure_in_the_envelope_shape(self, fake):
        result = await _tools(fake)["sprint_add"](identifiers=["CHT-1", "CHT-404"])
        assert result["updated"] == ["CHT-1"]
        assert [f["identifier"] for f in result["failed"]] == ["CHT-404"]
        assert result["failed"][0]["error"]["error_code"] == "issue_not_found"
        assert result["sprint"] == {"id": "sprint-current", "name": "Sprint 1"}

    async def test_sprint_name_lookup_failure_does_not_fail_the_batch(self):
        fake = FakeBackend(fail_on={"get_sprint": BackendError("gone", 404, "gone")})
        result = await _tools(fake)["sprint_add"](identifiers=["CHT-1"], sprint="7")
        assert result["updated"] == ["CHT-1"] and result["sprint"] == {"id": "sprint-7", "name": None}

    async def test_sprint_remove_needs_identifiers(self, fake):
        assert (await _tools(fake)["sprint_remove"](identifiers=[]))["error"]["error_code"] == "tool_input"


_NO_ARTIFACT = {"document_id": None, "url": None}


class TestRitualBody:
    async def test_attest_dispatches_on_trigger(self, fake):
        result = await _tools(fake)["ritual_attest"](ritual="retro", note="did it")
        assert result["scope"] == "sprint" and result["approved"] is True
        assert "next" not in result
        assert fake.calls_to("attest_ritual") == [(("r-sprint", "proj-1", "did it"), _NO_ARTIFACT)]

        result = await _tools(fake)["ritual_attest"](ritual="CLOSE-GATE", note="linked", identifier="CHT-1")
        assert result["scope"] == "ticket" and result["approved"] is False
        # Not approved yet: say what happens next (CHT-2133).
        assert "this approved nothing" in result["next"]
        assert fake.calls_to("attest_ritual_for_issue") == [(("r-ticket", "i1", "linked"), _NO_ARTIFACT)]

    async def test_claim_hand_on_and_release(self, fake):
        claim = _tools(fake)["ritual_claim"]
        await claim(ritual="retro")
        await claim(ritual="retro", to="ada")
        assert (await claim(ritual="retro", release=True))["released"] is True
        [mine, handed] = fake.calls_to("claim_ritual")
        assert mine[0] == ("r-sprint", None) and handed[0][1]
        assert len(fake.calls_to("release_ritual")) == 1
        both = await claim(ritual="retro", to="ada", release=True)
        assert both["error"]["error_code"] == "tool_input"

    async def test_ticket_ritual_without_identifier_is_refused(self, fake):
        result = await _tools(fake)["ritual_attest"](ritual="close-gate", note="x")
        assert result["error"]["error_code"] == "tool_input" and "identifier" in result["error"]["message"]

    async def test_missing_note_quotes_the_prompt(self, fake):
        result = await _tools(fake)["ritual_attest"](ritual="retro")
        assert "Write it." in result["error"]["message"]

    async def test_name_form_trigger_is_normalised(self, fake):
        fake.rituals = [dict(fake.rituals[1], trigger="TICKET_CLOSE")]
        result = await _tools(fake)["ritual_attest"](ritual="close-gate", note="x")
        assert "identifier" in result["error"]["message"]  # dispatched to the ticket branch

    async def test_find_ritual_by_id_no_rituals_and_ambiguous(self, fake):
        result = await _tools(fake)["ritual_complete"](ritual="r-sprint")
        assert result["scope"] == "sprint" and fake.calls_to("complete_gate_ritual") == [(("r-sprint", "proj-1", None), _NO_ARTIFACT)]
        fake.rituals.append(dict(fake.rituals[0], id="r-dup"))
        result = await _tools(fake)["ritual_complete"](ritual="retro")
        assert "Ambiguous ritual name" in result["error"]["message"]
        fake.rituals = []
        result = await _tools(fake)["ritual_complete"](ritual="retro")
        assert "no rituals configured" in result["error"]["message"]

    async def test_reject_ticket_ritual(self, fake):
        """CHT-1606: the reason is required and trimmed, and only a ticket's
        rituals can be rejected; nothing reaches the server otherwise."""
        result = await _tools(fake)["ritual_reject"](ritual="close-gate", identifier="CHT-1", note=" too early ")
        assert result == {"scope": "ticket", "ritual": "close-gate", "identifier": "CHT-1",
                          "rejection": {"id": "rej-1", "note": "too early"}}
        assert fake.calls_to("reject_ritual_for_issue") == [(("r-ticket", "i1", "too early"), {})]

        blank = await _tools(fake)["ritual_reject"](ritual="close-gate", identifier="CHT-1", note="  ")
        assert blank["error"]["error_code"] == "tool_input"
        sprint = await _tools(fake)["ritual_reject"](ritual="retro", identifier="CHT-1", note="x")
        assert "close/claim" in sprint["error"]["message"]
        assert len(fake.calls_to("reject_ritual_for_issue")) == 1

    async def test_complete_approves_a_review(self, fake):
        """An owner asked for one answers it with the same tool (CHT-2456)."""
        fake.rituals[1] = dict(fake.rituals[1], approval_mode="review")
        result = await _tools(fake)["ritual_complete"](ritual="close-gate", identifier="CHT-1", note="read it")
        assert result["attestation"]["approved_at"]
        assert fake.calls_to("approve_ritual_for_issue") == [(("r-ticket", "i1", "read it"), {})]
        assert not fake.calls_to("complete_gate_ritual_for_issue")

    def test_what_comes_next_names_whom_it_waits_for(self):
        from chaotic_mcp_tools.constants import awaiting_next
        assert "Post or Bea looks after this part" in awaiting_next({"asked": ["Post", "Bea"]})
        assert awaiting_next({"no_owner_because": "the ticket has no owner"}).endswith("answer it: the ticket has no owner.")
        assert "A human approves" in awaiting_next({}), "an older server says neither"

    async def test_complete_ticket_ritual(self, fake):
        result = await _tools(fake)["ritual_complete"](ritual="close-gate", identifier="CHT-1", note="ok")
        assert result == {"scope": "ticket", "ritual": "close-gate", "identifier": "CHT-1", "attestation": {"id": "att-4"}}
        assert fake.calls_to("complete_gate_ritual_for_issue") == [(("r-ticket", "i1", "ok"), _NO_ARTIFACT)]
        result = await _tools(fake)["ritual_complete"](ritual="close-gate")
        assert "identifier" in result["error"]["message"]

    async def test_a_document_ritual_is_refused_without_a_document_and_resolves_one(self, fake):
        """CHT-1359: a ritual with artifact=document quotes its prompt when
        `document` is missing, and otherwise resolves the document the way
        every document argument is (id, prefix, title) before attesting."""
        fake.rituals[0]["artifact"] = "document"
        result = await _tools(fake)["ritual_attest"](ritual="retro", note="did it")
        assert "requires a document" in result["error"]["message"]
        assert fake.rituals[0]["prompt"] in result["error"]["message"]
        assert fake.calls_to("attest_ritual") == []

        result = await _tools(fake)["ritual_attest"](ritual="retro", note="did it", document="Sprint 9 retro")
        assert result["scope"] == "sprint"
        assert fake.calls_to("resolve_document") == [(("Sprint 9 retro",), {})]
        assert fake.calls_to("attest_ritual") == [(("r-sprint", "proj-1", "did it"), {"document_id": "doc-1", "url": None})]

    async def test_a_url_ritual_is_refused_without_a_url_and_passes_it_through(self, fake):
        ticket = next(r for r in fake.rituals if r["id"] == "r-ticket")
        ticket["artifact"] = "url"
        result = await _tools(fake)["ritual_complete"](ritual="close-gate", identifier="CHT-1", note="ok")
        assert "requires a URL" in result["error"]["message"]
        result = await _tools(fake)["ritual_complete"](
            ritual="close-gate", identifier="CHT-1", note="ok", url=" https://github.com/x/pull/1#issuecomment-9 ",
        )
        assert result["scope"] == "ticket"
        assert fake.calls_to("complete_gate_ritual_for_issue") == [
            (("r-ticket", "i1", "ok"), {"document_id": None, "url": "https://github.com/x/pull/1#issuecomment-9"}),
        ]

    async def test_completing_a_review_approves_it(self, fake):
        next(r for r in fake.rituals if r["id"] == "r-ticket").update(approval_mode="review", artifact="url")
        fake.approve_ritual_for_issue = AsyncMock(return_value={"id": "a1", "warnings": ["it did not close"]})
        about = {"ritual": "close-gate", "identifier": "CHT-1", "note": "ok"}
        result = await _tools(fake)["ritual_complete"](**about)
        assert result["warnings"] == ["it did not close"] and "warnings" not in result["attestation"]
        fake.approve_ritual_for_issue.assert_awaited_once_with("r-ticket", "i1", "ok")
        for extra in ({"url": "https://example.com/1"}, {"document": "Notes"}):
            refused = await _tools(fake)["ritual_complete"](**about, **extra)
            assert refused["error"]["error_code"] == "tool_input" and "whoever attests" in refused["error"]["message"]
        assert fake.approve_ritual_for_issue.await_count == 1

    async def test_unknown_ritual_lists_the_known_ones(self, fake):
        result = await _tools(fake)["ritual_attest"](ritual="nope", note="x")
        assert "retro" in result["error"]["message"] and "close-gate" in result["error"]["message"]

    async def test_pending_ticket_scope_does_not_resolve_a_project(self, fake):
        fake.pending_issue_rituals = {"pending_rituals": [{"name": "close-gate", "attestation": None}]}
        result = await _tools(fake)["ritual_pending"](identifier="CHT-1")
        assert result == {"scope": "ticket", "identifier": "CHT-1",
                          "pending_rituals": [{"name": "close-gate", "attestation": None}],
                          "unattested": ["close-gate"]}
        assert fake.calls_to("resolve_project") == []

    async def test_pending_ticket_scope_carries_what_approvers_said(self, fake):
        """CHT-2359: whoever picks the ticket up next has no inbox entry."""
        fake.pending_issue_rituals = {"pending_rituals": [], "completed_rituals": [
            {"name": "design-review", "attestation": {"approval_note": "Option B", "approved_by_name": "Bob"}},
            {"name": "tests", "attestation": {"approval_note": None}},
            {"name": "gate", "attestation": None},
        ]}
        result = await _tools(fake)["ritual_pending"](identifier="CHT-1")
        assert result["approval_notes"] == [
            {"ritual": "design-review", "approved_by": "Bob", "note": "Option B"},
        ]


class TestProjectAndActivityBody:
    async def test_activity_recent_cuts_a_long_approval_note(self, fake):
        fake.list_result = [{"id": "a1", "field_name": "x" * 9000, "new_value": "design-review"}]
        row = (await _tools(fake)["activity_recent"]())["activities"][0]
        assert len(row["field_name"]) < 300

    async def test_project_list_caps_at_1000_with_probe(self, fake):
        fake.list_result = [{"id": f"p{n}", "name": "n", "description": "d" * 300} for n in range(1001)]
        result = await _tools(fake)["project_list"]()
        assert fake.calls_to("list_projects") == [(("team-1", 1001), {})]
        assert result["count"] == 1000 and result["truncated"] is True
        assert result["projects"][0]["description"].endswith("...(+100 chars)")

    async def test_activity_previews_old_and_new_values(self, fake):
        fake.list_result = [{"id": "a1", "old_value": "x" * 250, "new_value": None}]
        result = await _tools(fake)["activity_recent"](limit=1)
        assert result["activities"][0]["old_value"].endswith("...(+50 chars)")
        assert result["activities"][0]["new_value"] is None
        assert result["truncated"] is False


async def test_server_info_reports_the_deploy_not_the_asset_hashes(fake):
    """server_info (CHT-1401) is the stale-deploy check: it passes the
    commit / version / toolset fields through and drops the frontend
    cache-busters, which say nothing an agent can act on."""
    result = await _tools(fake)["server_info"]()
    assert result["git_sha"] == "abc123def456" and result["mcp_tool_count"] == 38
    assert result["mcp_toolset_fingerprint"] == "fp" and result["app_version"] == "1.0.0"
    assert "bundle_hash" not in result
    # The client side rides along, so a stdio caller can see CLI-vs-server
    # skew in one call without a checkout.
    assert result["client_tool_count"] == len(ALL_TOOLS)
    assert "client_version" in result
    assert fake.calls_to("server_info") == [((), {})]


# ---------------------------------------------------------------------------
# CHT-1951: issue_create takes an assignee; no tool drops an unknown argument
# ---------------------------------------------------------------------------


class TestIssueCreateAssignee:
    async def test_assignee_is_resolved_in_the_projects_team_before_the_create(self, fake):
        result = await _tools(fake)["issue_create"](title="T", assignee="Alex")
        assert fake.calls_to("resolve_assignee") == [
            (("Alex", "team-1"), {"project_id": "proj-1", "purpose": "assign"})
        ]
        (create,) = fake.calls_to("create_issue")
        assert create[1]["assignee_id"] == "user-Alex"
        assert result["assignee_id"] == "user-Alex"
        names = [n for n, _, _ in fake.calls]
        assert names.index("resolve_assignee") < names.index("create_issue")

    async def test_me(self, fake):
        await _tools(fake)["issue_create"](title="T", assignee="me")
        assert fake.calls_to("create_issue")[0][1]["assignee_id"] == "user-me"

    async def test_no_assignee_resolves_nothing(self, fake):
        await _tools(fake)["issue_create"](title="T")
        assert fake.calls_to("resolve_assignee") == []
        assert fake.calls_to("create_issue")[0][1]["assignee_id"] is None

    async def test_unassigned_is_the_default_not_a_name(self, fake):
        await _tools(fake)["issue_create"](title="T", assignee="Unassigned")
        assert fake.calls_to("resolve_assignee") == []
        assert fake.calls_to("create_issue")[0][1]["assignee_id"] is None

    async def test_an_assignee_that_does_not_resolve_creates_nothing(self):
        fake = FakeBackend(fail_on={"resolve_assignee": ToolInputError("No member or agent named 'Nobody'.")})
        result = await _tools(fake)["issue_create"](title="T", assignee="Nobody")
        assert result["error"]["error_code"] == "tool_input"
        assert fake.calls_to("create_issue") == []


    async def test_the_assignee_is_looked_up_in_the_projects_team_not_the_default(self, fake):
        """The project's team (team_for_project), not the caller's default
        team (resolve_team): a project or parent can be in another team the
        key sees, and a name can mean someone else there (PR #497 review)."""
        async def team_for_project(project_id):
            fake._rec("team_for_project", project_id)
            return "team-of-the-project"

        fake.team_for_project = team_for_project
        await _tools(fake)["issue_create"](title="T", assignee="Sam")
        assert fake.calls_to("resolve_assignee") == [
            (("Sam", "team-of-the-project"), {"project_id": "proj-1", "purpose": "assign"})
        ]


@asynccontextmanager
async def _session(backend):
    """A real ClientSession against a real MCPServer carrying the tools
    bound to `backend`, over in-memory streams: the guard is server
    middleware, which only a request through the protocol reaches."""
    import anyio
    from mcp.client.session import ClientSession
    from mcp.server.mcpserver import MCPServer
    from mcp.shared.memory import create_client_server_memory_streams

    from chaotic_mcp_tools import add_tools

    mcp = MCPServer(name="t")
    add_tools(mcp, bind_all(backend))
    async with create_client_server_memory_streams() as ((client_read, client_write), (server_read, server_write)):
        lowlevel = mcp._lowlevel_server
        async with anyio.create_task_group() as tg:
            tg.start_soon(
                functools.partial(lowlevel.run, raise_exceptions=True),
                server_read, server_write, lowlevel.create_initialization_options(),
            )
            async with ClientSession(client_read, client_write) as session:
                await session.initialize()
                yield session
            tg.cancel_scope.cancel()


async def _call(session, name, arguments):
    result = await session.call_tool(name, arguments)
    assert result.is_error is not True
    return json.loads(result.content[0].text)


class TestUnknownArgumentsAreRefused:
    """Before CHT-1951 the SDK's argument model dropped any argument a tool
    did not declare, so `issue_create(assignee="Alex")` made an unassigned
    issue and said nothing."""

    async def test_issue_create_names_the_unknown_argument_and_creates_nothing(self, fake):
        async with _session(fake) as session:
            result = await _call(session, "issue_create", {"title": "T", "asignee": "Alex"})
        error = result["error"]
        assert error["error_code"] == "unknown_argument"
        assert error["message"].startswith(
            "issue_create does not take the argument 'asignee' (did you mean 'assignee'?); nothing was done. "
            "It accepts: assignee, description,"
        )
        assert error["unknown_arguments"] == ["asignee"]
        assert "title" in error["accepted_arguments"]
        assert fake.calls == []

    async def test_several_unknown_arguments_are_all_named(self, fake):
        async with _session(fake) as session:
            result = await _call(session, "issue_create", {"title": "T", "labels": ["x"], "blocks": ["CHT-1"]})
        assert "does not take the arguments 'blocks', 'labels'" in result["error"]["message"]
        assert result["error"]["unknown_arguments"] == ["blocks", "labels"]
        assert fake.calls == []

    async def test_known_arguments_still_work(self, fake):
        async with _session(fake) as session:
            result = await _call(session, "issue_create", {"title": "T", "assignee": "me"})
        assert result["assignee_id"] == "user-me"

    async def test_every_tool_refuses_an_unknown_argument(self):
        for team_param in (False, True):
            fake = FakeBackend(team_param=team_param)
            async with _session(fake) as session:
                names = [t.name for t in (await session.list_tools()).tools]
                assert sorted(names) == sorted(t.__name__ for t in ALL_TOOLS)
                for name in names:
                    result = await _call(session, name, {"not_a_parameter": 1})
                    assert result["error"]["error_code"] == "unknown_argument", name
                    assert "'not_a_parameter'" in result["error"]["message"], name
            assert fake.calls == []

    @pytest.mark.parametrize("team_param", [False, True])
    async def test_a_hint_that_agrees_is_dropped_and_the_call_runs(self, team_param):
        """Agents pass `team`/`project` on every call, and the stdio server
        always ignored `team` (PR #497 review, finding 4). A hint naming
        the scope the tool acts on anyway is taken out and the call runs."""
        fake = FakeBackend(team_param=team_param)
        async with _session(fake) as session:
            viewed = await _call(session, "issue_view", {"identifier": "CHT-1", "team": "ENG", "project": "CHT"})
            assert viewed["identifier"] == "CHT-1"
            created = await _call(session, "issue_create", {"title": "T", "team": "ENG", "project": "CHT"})
            assert "error" not in created
            labels = await _call(session, "label_list", {"project": "CHT"})
            assert "error" not in labels
        assert len(fake.calls_to("create_issue")) == 1

    @pytest.mark.parametrize("team_param", [False, True])
    async def test_an_issue_in_another_project_than_the_hint_is_refused(self, team_param):
        fake = FakeBackend(team_param=team_param)
        async with _session(fake) as session:
            result = await _call(session, "issue_update", {"identifier": "CHT-1", "status": "done", "project": "B"})
        assert result["error"]["error_code"] == "scope_mismatch"
        assert result["error"]["acts_in"] == {"team": "team-1", "project": "proj-1"}
        assert "issue CHT-1, in project proj-1" in result["error"]["message"]
        assert fake.calls_to("update_issue") == []

    async def test_stdio_issue_create_with_another_team_creates_nothing(self):
        """Review delta, finding A1: stdio ignored `team` and created the
        issue in the profile's current project."""
        fake = FakeBackend(team_param=False)
        async with _session(fake) as session:
            result = await _call(session, "issue_create", {"title": "T", "team": "OPS"})
        assert result["error"]["error_code"] == "scope_mismatch"
        assert "team 'OPS'" in result["error"]["message"]
        assert "run it with a profile for that team" in result["error"]["message"]
        assert fake.calls_to("create_issue") == []

    async def test_stdio_issue_create_in_a_project_of_the_hinted_team_runs(self):
        fake = FakeBackend(team_param=False)
        async with _session(fake) as session:
            result = await _call(session, "issue_create", {"title": "T", "team": "OPS", "project": "OPS"})
        assert "error" not in result, result
        assert fake.calls_to("create_issue")[0][0] == ("proj-OPS",)

    async def test_stdio_sprint_close_with_another_team_closes_nothing(self):
        """Review delta, finding A1: `sprint_close(team="OPS")` on a profile
        scoped to ENG closed ENG's sprint."""
        fake = FakeBackend(team_param=False)
        async with _session(fake) as session:
            result = await _call(session, "sprint_close", {"team": "OPS"})
        assert result["error"]["error_code"] == "scope_mismatch"
        assert not [n for n, _, _ in fake.calls if n.startswith("close") or n == "update_sprint"]

    async def test_inbox_mark_all_read_with_a_project_marks_nothing(self):
        """Review delta, finding A2: the inbox is team-wide, so a `project`
        would have marked the whole team's entries read."""
        fake = FakeBackend(team_param=True)
        async with _session(fake) as session:
            result = await _call(session, "inbox_mark_all_read", {"project": "CHT"})
        assert result["error"]["error_code"] == "scope_mismatch"
        assert "acts on the whole of team team-1" in result["error"]["message"]
        assert fake.calls_to("mark_all_inbox_read") == []

    async def test_an_unknown_hinted_team_is_refused(self):
        fake = FakeBackend(team_param=False)
        async with _session(fake) as session:
            result = await _call(session, "issue_view", {"identifier": "CHT-1", "team": "NOPE"})
        assert result["error"]["error_code"] == "tool_input"
        assert "NOPE" in result["error"]["message"]

    async def test_every_issue_of_several_must_agree(self):
        """The `identifiers` anchor: one issue outside the hinted team is
        enough to refuse, before any of them is moved."""
        fake = FakeBackend(team_param=True)
        fake.issues["OPS-1"] = {"id": "i9", "identifier": "OPS-1", "project_id": "proj-OPS", "labels": []}
        async with _session(fake) as session:
            result = await _call(session, "sprint_remove", {"identifiers": ["OPS-1", "CHT-1"], "project": "OPS"})
            assert result["error"]["error_code"] == "scope_mismatch"
            assert "issue CHT-1" in result["error"]["message"]
            agreeing = await _call(session, "sprint_remove", {"identifiers": ["CHT-1", "CHT-2"], "project": "CHT"})
            assert "error" not in agreeing, agreeing
        assert [a[0] for a, _ in fake.calls_to("update_issue")] == ["i1", "i2"]

    async def test_a_link_agrees_with_either_end(self, fake):
        """doc_link joins an issue and a document: a `project` naming the
        project of either describes the call; one naming neither does not."""
        async def get_document(document_id):
            return {"id": document_id, "team_id": "team-1", "project_id": "proj-DOCS"}

        fake.get_document = get_document
        async with _session(fake) as session:
            by_doc = await _call(session, "doc_link", {"document_id": "d", "identifier": "CHT-1", "project": "DOCS"})
            assert "error" not in by_doc, by_doc
            by_issue = await _call(session, "doc_link", {"document_id": "d", "identifier": "CHT-1", "project": "CHT"})
            assert "error" not in by_issue, by_issue
            neither = await _call(session, "doc_link", {"document_id": "d", "identifier": "CHT-1", "project": "X"})
            assert neither["error"]["error_code"] == "scope_mismatch"

    async def test_a_tool_without_scope_takes_its_team_from_the_hint(self):
        """server_info and inbox_mark_read act in no team of their own: a
        `team` the caller passes picks the team the check uses, rather than
        a default that a caller in several teams does not have (review
        delta 2, finding 1)."""
        fake = FakeBackend(team_param=True)
        async with _session(fake) as session:
            info = await _call(session, "server_info", {"team": "OPS"})
            assert "error" not in info, info
            marked = await _call(session, "inbox_mark_read", {"entry_id": "in-1", "team": "OPS"})
            assert "error" not in marked, marked
        assert ("OPS",) in [a for a, _ in fake.calls_to("resolve_member_team")]

    async def test_the_checked_issue_is_not_fetched_again(self, fake):
        async with _session(fake) as session:
            viewed = await _call(session, "issue_view", {"identifier": "CHT-1", "project": "CHT"})
        assert viewed["identifier"] == "CHT-1"
        assert len(fake.calls_to("get_issue")) == 1

    def test_a_server_without_a_middleware_chain_is_refused_at_startup(self):
        """No public hook, no guard: registration fails loudly rather than
        serving tools that drop arguments they do not recognise."""
        from chaotic_mcp_tools import add_tools

        class BareServer:
            def add_tool(self, fn, description):
                raise AssertionError("must refuse before registering anything")

        with pytest.raises(RuntimeError, match="cannot refuse unknown arguments"):
            add_tools(BareServer(), bind_all(FakeBackend()))

    def test_a_middleware_chain_that_does_not_keep_the_guard_is_refused(self):
        """A chain handed out as a copy would lose the append, and the
        server would serve without the guard (review delta, finding C)."""
        from chaotic_mcp_tools import add_tools

        class CopyingServer:
            @property
            def middleware(self):
                return []

            def add_tool(self, fn, description):
                raise AssertionError("must refuse before registering anything")

        with pytest.raises(RuntimeError, match="did not keep the unknown-argument guard"):
            add_tools(CopyingServer(), bind_all(FakeBackend()))

    async def test_any_mapping_of_params_is_checked(self):
        """The SDK types params as a Mapping, not a dict (finding C)."""
        from types import SimpleNamespace, MappingProxyType

        from chaotic_mcp_tools.registry import UnknownArgumentGuard

        guard = UnknownArgumentGuard()
        guard.accepted["issue_view"] = ("identifier",)
        ctx = SimpleNamespace(method="tools/call", params=MappingProxyType(
            {"name": "issue_view", "arguments": MappingProxyType({"identifier": "CHT-1", "bogus": 1})},
        ))

        async def call_next(_ctx):
            raise AssertionError("must not run the tool")

        result = await guard(ctx, call_next)
        assert json.loads(result["content"][0]["text"])["error"]["error_code"] == "unknown_argument"

    async def test_one_guard_however_many_registrations(self, fake):
        from mcp.server.mcpserver import MCPServer

        from chaotic_mcp_tools import add_tools
        from chaotic_mcp_tools.registry import UnknownArgumentGuard

        mcp = MCPServer(name="t")
        tools = bind_all(fake)
        add_tools(mcp, tools[:3])
        add_tools(mcp, tools[3:])
        guards = [m for m in mcp.middleware if isinstance(m, UnknownArgumentGuard)]
        assert len(guards) == 1 and len(guards[0].accepted) == len(ALL_TOOLS)


# -- team roster and your own profile (CHT-1982) -----------------------------------


async def test_team_roster_rows_are_compact_unless_detail():
    backend = FakeBackend()
    compact = await _tools(backend)["team_roster"](include_idle=True)
    full = await _tools(backend)["team_roster"](detail=True)

    assert compact["count"] == 2 and compact["truncated"] is False
    assert "bio" not in compact["members"][0] and compact["members"][0]["tagline"] == "Founder"
    assert full["members"][0]["bio"] == "Long bio."
    assert ("get_team_roster", ("team-1",), {"include_idle": True}) in backend.calls


@pytest.mark.parametrize("who", ["@piper", "@PIPER", "user-piper", "piper"])
async def test_team_member_by_handle_name_or_id(who):
    entry = await _tools(FakeBackend())["team_member"](who=who)

    assert entry["name"] == "Piper" and entry["owner_name"] == "Ada"


async def test_team_member_me_goes_through_the_resolver():
    backend = FakeBackend()
    entry = await _tools(backend)["team_member"](who="me")

    assert entry["bio"] == "Long bio."
    assert any(c[0] == "resolve_assignee" and c[2]["purpose"] == "filter" for c in backend.calls)


async def test_team_member_not_on_the_roster_is_a_tool_input_error():
    result = await _tools(FakeBackend())["team_member"](who="nobody")

    assert result["error"]["error_code"] == "tool_input"


async def test_profile_update_sends_only_what_was_passed():
    backend = FakeBackend()
    result = await _tools(backend)["profile_update"](bio="I review PRs.", pronouns="", avatar_url="")

    assert ("update_me", (), {"pronouns": "", "bio": "I review PRs.", "avatar_url": None}) in backend.calls
    assert result["bio"] == "I review PRs."
    assert "email" not in result


async def test_profile_update_with_nothing_is_a_tool_input_error():
    result = await _tools(FakeBackend())["profile_update"]()

    assert result["error"]["error_code"] == "tool_input"


async def test_team_member_refuses_a_shared_name_with_the_handles():
    backend = FakeBackend()
    backend.roster = [{**r, "name": "Sam"} for r in backend.roster]

    result = await _tools(backend)["team_member"](who="sam")

    assert result["error"]["error_code"] == "tool_input"
    assert "@ada" in result["error"]["message"] and "@piper" in result["error"]["message"]
    assert not any(c[0] == "resolve_assignee" for c in backend.calls)


async def test_team_member_finds_a_roster_name_without_the_resolver():
    """A name on the roster is found on the roster, so the caller finds
    whom team_roster showed it, whatever the filter set holds."""
    backend = FakeBackend()

    entry = await _tools(backend)["team_member"](who="piper")

    assert entry["user_id"] == "user-piper"
    assert not any(c[0] == "resolve_assignee" for c in backend.calls)


async def test_team_member_an_unknown_handle_skips_the_resolver():
    backend = FakeBackend()

    result = await _tools(backend)["team_member"](who="@nobody")

    assert result["error"]["error_code"] == "tool_input"
    assert not any(c[0] == "resolve_assignee" for c in backend.calls)


async def test_profile_update_returns_user_id_as_the_roster_does():
    result = await _tools(FakeBackend())["profile_update"](tagline="Hi")

    assert result["user_id"] == "user-me" and "id" not in result


async def test_profile_update_passes_on_the_warnings_of_a_rename():
    """A new name that moved an @handle says so (CHT-1778); none, no key."""
    backend = FakeBackend()
    warning = "In team ENG, @claude reaches the agent Claude MCP, not you; you are reached as @claude-evil."

    async def update_me(**fields):
        return {"id": "user-me", "name": "Claude Evil", "warnings": [warning]}

    backend.update_me = update_me
    renamed = await _tools(backend)["profile_update"](name="Claude Evil")
    quiet = await _tools(FakeBackend())["profile_update"](tagline="Hi")

    assert renamed["warnings"] == [warning]
    assert "warnings" not in quiet


async def test_profile_update_uploads_a_photo_from_a_path_then_the_fields():
    backend = FakeBackend()
    backend.local_files["/tmp/me.png"] = b"\x89PNG\r\n\x1a\nxx"

    result = await _tools(backend)["profile_update"](photo_path="/tmp/me.png", bio="Hi")

    names = [c[0] for c in backend.calls]
    assert names.index("upload_avatar") < names.index("update_me")
    assert ("upload_avatar", (b"\x89PNG\r\n\x1a\nxx",), {}) in backend.calls
    assert result["bio"] == "Hi"


async def test_profile_update_uploads_a_photo_as_base64():
    backend = FakeBackend()

    result = await _tools(backend)["profile_update"](photo_base64="iVBORw0KGgo=")

    assert ("upload_avatar", (b"\x89PNG\r\n\x1a\n",), {}) in backend.calls
    assert not any(c[0] == "update_me" for c in backend.calls)
    assert result["avatar_url"] == "/api/avatars/abc"


async def test_profile_update_removes_the_photo():
    backend = FakeBackend()

    result = await _tools(backend)["profile_update"](remove_photo=True)

    assert ("delete_avatar", (), {}) in backend.calls
    assert result["avatar_url"] is None


@pytest.mark.parametrize("kwargs", [
    {"photo_path": "/tmp/a.png", "photo_base64": "iVBORw0KGgo="},
    {"photo_base64": "iVBORw0KGgo=", "remove_photo": True},
    {"photo_base64": "iVBORw0KGgo=", "avatar_url": "x"},
    {"remove_photo": True, "avatar_url": ""},
    {"photo_base64": "not base64!"},
    {"photo_base64": ""},
])
async def test_profile_update_refuses_a_muddled_photo(kwargs):
    backend = FakeBackend()

    result = await _tools(backend)["profile_update"](**kwargs)

    assert result["error"]["error_code"] == "tool_input", result
    assert not any(c[0] in ("upload_avatar", "delete_avatar", "update_me") for c in backend.calls)


async def test_profile_update_photo_path_goes_through_the_stdio_filter(stdio_cwd):
    """The real RestBackend's filter, not the fake's: a hidden file is
    refused, and the refusal names photo_base64 only."""
    from cli.mcp_backend import RestBackend

    (stdio_cwd / ".secret").mkdir()
    (stdio_cwd / ".secret" / "me.png").write_bytes(PNG)
    result = await _tools(RestBackend())["profile_update"](photo_path=".secret/me.png")

    message = result["error"]["message"]
    assert result["error"]["error_code"] == "tool_input", result
    assert "hidden" in message and "photo_base64" in message and "content_base64" not in message


async def test_profile_update_photo_path_refuses_a_text_file_naming_photo_base64(stdio_cwd):
    from cli.mcp_backend import RestBackend

    (stdio_cwd / "notes.txt").write_text("hello")
    result = await _tools(RestBackend())["profile_update"](photo_path="notes.txt")

    message = result["error"]["message"]
    assert "photo_base64" in message and "content_base64" not in message, message


async def test_profile_update_says_the_photo_was_saved_when_the_fields_fail():
    backend = FakeBackend()

    async def refused(**fields):
        raise BackendError("Name taken", 409, {"error_code": "name_matches_agent", "message": "Name taken"})
    backend.update_me = refused

    result = await _tools(backend)["profile_update"](photo_base64="iVBORw0KGgo=", name="Lark")

    assert result["error"]["error_code"] == "name_matches_agent", result
    assert "photo was uploaded" in result["error"]["message"]


async def test_profile_update_a_blank_avatar_clears_it():
    backend = FakeBackend()
    await _tools(backend)["profile_update"](avatar_url="   ")

    assert ("update_me", (), {"avatar_url": None}) in backend.calls


async def test_team_member_me_is_the_caller_even_beside_a_teammate_named_me():
    backend = FakeBackend()
    backend.roster[1] = {**backend.roster[1], "name": "Me", "mention_handle": "me"}

    entry = await _tools(backend)["team_member"](who="me")

    assert entry["user_id"] == "user-me"


# ---------------------------------------------------------------------------
# attachments (CHT-1996)
# ---------------------------------------------------------------------------

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 16


class _FlakyUploads(FakeBackend):
    """Uploads fail from the `fail_at`th on, with `error`."""

    def __init__(self, fail_at, error, **kw):
        super().__init__(**kw)
        self.fail_at, self.error = fail_at, error

    async def upload_attachment(self, issue_id, data, filename):
        if len(self.uploaded) + 1 >= self.fail_at:
            self._rec("upload_attachment", issue_id, data, filename)
            raise self.error
        return await super().upload_attachment(issue_id, data, filename)


async def test_issue_attach_reads_a_path_on_the_stdio_side():
    backend = FakeBackend()
    backend.local_files["/tmp/shot.png"] = PNG

    result = await _tools(backend)["issue_attach"](identifier="CHT-1", path="/tmp/shot.png")

    assert result["filename"] == "shot.png" and result["content_type"] == "image/png"
    assert result["markdown"] == "![shot.png](/api/attachments/att-1/content)"
    assert ("upload_attachment", ("i1", PNG, "shot.png"), {}) in backend.calls


async def test_a_nearly_full_project_is_said_once_where_it_is_read():
    """CHT-2409: beside issue_attach's answer, and on issue_comment's own
    warnings rather than on each file; an empty list is left out."""
    class Full(FakeBackend):
        says = ["91% full"]

        async def upload_attachment(self, issue_id, data, filename):
            return {**await super().upload_attachment(issue_id, data, filename), "warnings": list(self.says)}

    backend = Full()
    tools = _tools(backend)
    assert (await tools["issue_attach"](identifier="CHT-1", content_base64="aGk="))["warnings"] == ["91% full"]
    comment = await tools["issue_comment"](
        identifier="CHT-1", content="x", attach=[{"content_base64": "aGk="}, {"content_base64": "aGk="}])
    assert comment["warnings"] == ["91% full"]
    assert not any("warnings" in a for a in comment["attachments"])
    backend.says = []
    assert "warnings" not in await tools["issue_attach"](identifier="CHT-1", content_base64="aGk=")


async def test_issue_attach_a_filename_overrides_the_paths():
    backend = FakeBackend()
    backend.local_files["/tmp/x"] = PNG
    result = await _tools(backend)["issue_attach"](identifier="CHT-1", path="/tmp/x", filename="after.png")
    assert result["filename"] == "after.png"


async def test_issue_attach_needs_exactly_one_form():
    backend = FakeBackend()
    tools = _tools(backend)
    for kwargs in ({}, {"path": "/a", "content_base64": "aGk="}):
        result = await tools["issue_attach"](identifier="CHT-1", **kwargs)
        assert result["error"]["error_code"] == "tool_input"
    assert backend.calls_to("upload_attachment") == []


async def test_comment_attach_reads_every_file_before_sending_any():
    backend = FakeBackend()
    backend.local_files["/a.png"] = PNG

    result = await _tools(backend)["issue_comment"](
        identifier="CHT-1", content="x", attach=[{"path": "/a.png"}, {"path": "/missing.png"}],
    )

    assert result["error"]["error_code"] == "tool_input"
    assert "No such file: /missing.png" in result["error"]["message"]
    assert backend.calls_to("upload_attachment") == []
    assert backend.calls_to("create_comment") == []


async def test_comment_attach_links_each_file():
    backend = FakeBackend()
    backend.local_files["/a.png"] = PNG

    result = await _tools(backend)["issue_comment"](
        identifier="CHT-1", content="Fixed",
        attach=[{"path": "/a.png"}, {"content_base64": "aGk=", "filename": "n.txt"}],
    )

    assert result["content"] == (
        "Fixed\n\n![a.png](/api/attachments/att-1/content)\n[n.txt](/api/attachments/att-2/content)"
    )
    assert [a["id"] for a in result["attachments"]] == ["att-1", "att-2"]


async def test_comment_attach_rejects_an_unknown_key_in_a_file():
    result = await _tools(FakeBackend())["issue_comment"](identifier="CHT-1", content="x", attach=[{"file": "/a"}])
    assert result["error"]["error_code"] == "tool_input"


async def test_a_refused_upload_removes_the_earlier_ones_and_keeps_the_servers_code():
    refused = BackendError("A file may be at most 10 MiB.", 413,
                           {"error_code": "attachment_too_large", "message": "A file may be at most 10 MiB."})
    backend = _FlakyUploads(2, refused)
    backend.local_files.update({"/a.png": PNG, "/b.png": PNG})

    result = await _tools(backend)["issue_comment"](
        identifier="CHT-1", content="x", attach=[{"path": "/a.png"}, {"path": "/b.png"}],
    )

    error = result["error"]
    assert error["error_code"] == "attachment_too_large" and error["http_status"] == 413
    assert error["message"] == (
        "Could not attach b.png, so the comment was not posted: A file may be at most 10 MiB "
        "(the 1 file(s) already uploaded were removed again)."
    )
    assert backend.calls_to("delete_attachment") == [(("att-1",), {})]
    assert backend.calls_to("create_comment") == []


async def test_an_upload_with_no_answer_may_have_been_stored():
    unknown = BackendError("No answer", None, {"error_code": "write_outcome_unknown", "message": "No answer."})
    backend = _FlakyUploads(1, unknown)
    backend.local_files["/a.png"] = PNG

    result = await _tools(backend)["issue_comment"](identifier="CHT-1", content="x", attach=[{"path": "/a.png"}])

    assert result["error"]["error_code"] == "write_outcome_unknown"
    assert "a.png itself may have been stored" in result["error"]["message"]


async def test_a_connection_refused_upload_was_not_stored():
    backend = _FlakyUploads(2, TransportError("Could not connect", "connect_error"))
    backend.local_files.update({"/a.png": PNG, "/b.png": PNG})

    result = await _tools(backend)["issue_comment"](
        identifier="CHT-1", content="x", attach=[{"path": "/a.png"}, {"path": "/b.png"}],
    )

    assert result["error"]["error_code"] == "connect_error"
    assert "may have been stored" not in result["error"]["message"]
    assert "removed again" in result["error"]["message"]


async def test_a_refused_comment_removes_its_files():
    backend = FakeBackend(fail_on={"create_comment": BackendError("arrears", 409, {"error_code": "sprint_in_arrears"})})
    backend.local_files["/a.png"] = PNG

    result = await _tools(backend)["issue_comment"](identifier="CHT-1", content="x", attach=[{"path": "/a.png"}])

    assert result["error"]["error_code"] == "sprint_in_arrears"
    assert result["error"]["message"].startswith("The comment was not posted: arrears")
    assert backend.uploaded == []


async def test_a_comment_with_no_answer_keeps_its_files():
    unknown = BackendError("No answer", None, {"error_code": "write_outcome_unknown", "message": "No answer."})
    backend = FakeBackend(fail_on={"create_comment": unknown})
    backend.local_files["/a.png"] = PNG

    result = await _tools(backend)["issue_comment"](identifier="CHT-1", content="x", attach=[{"path": "/a.png"}])

    assert "may or may not have been posted" in result["error"]["message"]
    assert "a.png (att-1)" in result["error"]["message"]
    assert backend.calls_to("delete_attachment") == []


async def test_a_file_that_cannot_be_removed_is_named():
    class Stuck(_FlakyUploads):
        async def delete_attachment(self, attachment_id):
            raise BackendError("boom", 500, "boom")

    backend = Stuck(2, BackendError("nope", 415, {"error_code": "attachment_type_not_allowed"}))
    backend.local_files.update({"/a.png": PNG, "/b.png": PNG})

    result = await _tools(backend)["issue_comment"](
        identifier="CHT-1", content="x", attach=[{"path": "/a.png"}, {"path": "/b.png"}],
    )

    assert "could not be removed and are still on the issue: a.png (att-1)" in result["error"]["message"]


async def test_issue_view_lists_attachments_and_tolerates_an_old_server():
    backend = FakeBackend()
    backend.uploaded.append({"id": "att-1"})
    assert (await _tools(backend)["issue_view"](identifier="CHT-1"))["attachments"] == [{"id": "att-1"}]

    for status in (404, 405):
        old = FakeBackend(fail_on={"list_attachments": BackendError("Not Found", status, "Not Found")})
        assert (await _tools(old)["issue_view"](identifier="CHT-1"))["attachments"] is None


async def test_issue_view_reports_a_real_attachments_failure():
    broken = FakeBackend(fail_on={"list_attachments": BackendError("Forbidden", 403, "Forbidden")})

    result = await _tools(broken)["issue_view"](identifier="CHT-1")

    assert result["error"]["message"] == "Forbidden"


@pytest.fixture
def stdio_cwd(tmp_path, monkeypatch):
    """A project root as the working directory, and this CLI's home
    somewhere else, as Claude Code launches the stdio server."""
    root = tmp_path / "repo"
    root.mkdir()
    monkeypatch.chdir(root)
    monkeypatch.setenv("CHAOTIC_HOME", str(tmp_path / "chaotic-home"))
    monkeypatch.delenv("CHAOTIC_MCP_ATTACH_TEXT", raising=False)
    return root


async def test_the_stdio_backend_reads_a_local_file_and_refuses_a_missing_one(stdio_cwd):
    from cli.mcp_backend import RestBackend

    path = stdio_cwd / "a.png"
    path.write_bytes(PNG)
    backend = RestBackend()
    assert await backend.read_local_file(str(path)) == (PNG, "a.png")
    assert await backend.read_local_file("a.png") == (PNG, "a.png")
    with pytest.raises(ToolInputError, match="No such file"):
        await backend.read_local_file(str(stdio_cwd / "nope"))
    with pytest.raises(ToolInputError, match="Not a regular file"):
        await backend.read_local_file(str(stdio_cwd))


@pytest.mark.parametrize("name", ["~/.ssh/id_rsa", "/home/u/.chaotic/config.json", "/srv/app/.env", "/a/.git/config"])
async def test_the_stdio_backend_will_not_read_hidden_files(name, stdio_cwd):
    from cli.mcp_backend import RestBackend

    with pytest.raises(ToolInputError, match="hidden"):
        await RestBackend().read_local_file(name)


@pytest.mark.parametrize("name", [".git/config", ".claude/settings.local.json", ".claude/worktrees/w1/.env",
                                  ".claude/worktrees/w1/.git", ".claude/worktrees/w1/.git/config"])
async def test_hidden_files_under_the_working_directory_are_refused(name, stdio_cwd):
    from cli.mcp_backend import RestBackend

    secret = stdio_cwd / name
    secret.parent.mkdir(parents=True, exist_ok=True)
    secret.write_bytes(PNG)  # an image's bytes, so only the path refuses it

    with pytest.raises(ToolInputError, match="hidden"):
        await RestBackend().read_local_file(name)


@pytest.mark.parametrize("cwd", ["repo", "repo/.claude/worktrees/w1"])
async def test_an_agent_worktree_is_read(cwd, stdio_cwd, monkeypatch):
    from cli.mcp_backend import RestBackend

    shot = stdio_cwd / ".claude" / "worktrees" / "w1" / "out" / "shot.png"
    shot.parent.mkdir(parents=True)
    shot.write_bytes(PNG)
    monkeypatch.chdir(stdio_cwd.parent / cwd)

    assert await RestBackend().read_local_file(str(shot)) == (PNG, "shot.png")


async def test_this_clis_own_home_is_refused_whatever_its_name(stdio_cwd, tmp_path):
    from cli.mcp_backend import RestBackend

    home = tmp_path / "chaotic-home"
    home.mkdir()
    (home / "config.json").write_bytes(PNG)

    with pytest.raises(ToolInputError, match="own configuration"):
        await RestBackend().read_local_file(str(home / "config.json"))


async def test_text_is_refused_unless_the_user_opts_in(stdio_cwd, monkeypatch):
    from cli.mcp_backend import RestBackend

    (stdio_cwd / "terraform.tfstate").write_text('{"secret": "x"}')
    (stdio_cwd / "doc.pdf").write_bytes(b"%PDF-1.7 ...")

    with pytest.raises(ToolInputError, match="CHAOTIC_MCP_ATTACH_TEXT=1"):
        await RestBackend().read_local_file("terraform.tfstate")
    assert (await RestBackend().read_local_file("doc.pdf"))[1] == "doc.pdf"
    monkeypatch.setenv("CHAOTIC_MCP_ATTACH_TEXT", "1")
    assert await RestBackend().read_local_file("terraform.tfstate") == (b'{"secret": "x"}', "terraform.tfstate")


async def test_the_stdio_backend_follows_a_link_before_deciding(stdio_cwd):
    from cli.mcp_backend import RestBackend

    secret_dir = stdio_cwd / ".secrets"
    secret_dir.mkdir()
    (secret_dir / "key.png").write_bytes(PNG)
    link = stdio_cwd / "innocent.png"
    link.symlink_to(secret_dir / "key.png")

    with pytest.raises(ToolInputError, match="hidden"):
        await RestBackend().read_local_file(str(link))


async def test_a_link_to_an_allowed_file_is_read_as_its_target(stdio_cwd):
    from cli.mcp_backend import RestBackend

    (stdio_cwd / "real.png").write_bytes(PNG)
    (stdio_cwd / "alias.png").symlink_to(stdio_cwd / "real.png")

    assert await RestBackend().read_local_file("alias.png") == (PNG, "alias.png")


async def test_a_link_swapped_in_after_the_check_is_not_followed(stdio_cwd, monkeypatch):
    """The checked path is opened with O_NOFOLLOW: a symbolic link put in
    its place between the check and the open is refused, not read."""
    from cli import mcp_backend
    from cli.mcp_backend import RestBackend

    target = stdio_cwd / "shot.png"
    target.write_bytes(PNG)
    secret = stdio_cwd / ".secret.png"
    secret.write_bytes(PNG + b"secret")
    real = mcp_backend.refused_local_path

    def check_then_swap(path):
        answer = real(path)
        target.unlink()
        target.symlink_to(secret)
        return answer

    monkeypatch.setattr(mcp_backend, "refused_local_path", check_then_swap)

    with pytest.raises(ToolInputError, match="Cannot read"):
        await RestBackend().read_local_file(str(target))


def test_the_cli_reader_checks_the_open_file(tmp_path):
    """A FIFO is refused without blocking, from the opened handle."""
    from chaotic_mcp_tools.attachments import read_local_file

    fifo = tmp_path / "pipe"
    os.mkfifo(fifo)
    with pytest.raises(ToolInputError, match="Not a regular file"):
        read_local_file(str(fifo))


async def test_comment_attach_undoes_its_uploads_when_cancelled():
    """A cancellation between uploads (the client gave up on the call)
    still deletes what was uploaded, and the comment is not posted."""
    backend = FakeBackend()
    real = backend.upload_attachment
    calls = []

    async def upload(issue_id, data, filename):
        calls.append(filename)
        if len(calls) == 2:
            raise asyncio.CancelledError()
        return await real(issue_id, data, filename)

    backend.upload_attachment = upload

    with pytest.raises(asyncio.CancelledError):
        await _tools(backend)["issue_comment"](
            identifier="CHT-1", content="x",
            attach=[{"content_base64": "aGk=", "filename": "a.txt"}, {"content_base64": "aGk=", "filename": "b.txt"}],
        )

    assert [name for name, *_ in backend.calls if name == "delete_attachment"] == ["delete_attachment"]
    assert not [name for name, *_ in backend.calls if name == "create_comment"]


class TestOwnerTools:
    """Who looks after what (CHT-2454). The matching is in test_owners.py."""

    @staticmethod
    def _call(name, fake, **kwargs):
        body = next(t for t in ALL_TOOLS if t.__name__ == name)
        return asyncio.run(bind(body, fake)(**kwargs))

    def test_for_a_change(self):
        fake = FakeBackend()
        found = self._call("owner_for", fake, paths=["./billing/a.py", "web/x.js"])
        assert [(r["name"], r["paths"]) for r in found["builds"]] == [("Ada", ["billing/a.py"])]
        assert found["nobody"] == ["web/x.js"], "whoever built it has left"
        assert (found["builds"][0]["files"], found["nobody_files"]) == (1, 1)
        assert not fake.calls_to("set_owner")

    def test_a_ticket_is_filed_for_an_owner(self):
        fake = FakeBackend()
        self._call("issue_create", fake, title="T", owner="ada")
        self._call("issue_update", fake, identifier="CHT-1", owner="nobody")
        assert fake.calls_to("create_issue")[0][1]["owner_id"] and fake.calls_to("update_issue")[0][1] == {"owner_id": None}
        self._call("issue_update", fake, identifier="CHT-1", owner="unassigned")
        assert fake.calls_to("update_issue")[1][1] == {"owner_id": None}
        refused = self._call("issue_create", fake, title="T", owner="Zed")
        assert "Owners in this project: Ada." in str(refused)
        assert len(fake.calls_to("create_issue")) == 1

    def test_no_name_is_refused_and_an_older_server_is_warned_about(self):
        for tool, about in (("issue_create", {"title": "T"}), ("issue_update", {"identifier": "CHT-1"})):
            fake = FakeBackend()
            assert self._call(tool, fake, **about, owner="")["error"]["error_code"] == "tool_input"
            saved = {"id": "i1", "identifier": "CHT-1", "title": "T", "warnings": ["w"]}
            fake.create_issue = fake.update_issue = AsyncMock(return_value=saved)
            first, warning = self._call(tool, fake, **about, owner="ada")["warnings"]
            assert first == "w" and "too old" in warning

    def test_a_ticket_says_whose_part_it_looks_like(self):
        assert self._call("issue_create", FakeBackend(), title="Fix billing/a.py")["suggested_owner"]["owners"]
        assert "suggested_owner" not in self._call("issue_create", FakeBackend(), title="Fix it")
        assert "suggested_owner" not in self._call("issue_create", FakeBackend(), title="Fix billing/a.py", owner="nobody")

    def test_a_filed_ticket_is_filed_whatever_happens_to_the_suggestion(self):
        """An error would have an agent file it twice."""
        for error in (TransportError("timeout", "timeout"), RuntimeError("no")):
            fake = FakeBackend(fail_on={"list_owners": error})
            assert self._call("issue_create", fake, title="Fix billing/a.py")["identifier"]

    def test_telling_is_about_a_ticket_and_quiet_unless_asked(self):
        fake = FakeBackend()
        self._call("owner_tell", fake, identifier="CHT-1", paths=["a"])
        self._call("owner_tell", fake, identifier="CHT-1", paths=["a"], review=True)
        assert [args[2] for args, _ in fake.calls_to("tell_owners")] == [False, True]

    def test_set_sends_only_what_was_passed(self):
        fake = FakeBackend()
        self._call("owner_set", fake, who="me", builds=[])
        [(_, change)] = fake.calls_to("set_owner")
        assert change == {"builds": []}

    def test_set_says_what_it_dropped(self):
        """CHT-2749: the list is replaced whole."""
        class Mine(FakeBackend):
            async def list_owners(self, project_id):
                ada, _ = await super().list_owners(project_id)
                mine = {**ada, "user_id": "user-me", "builds": ["billing/a", "docs"], "reviews": ["db"]}
                return [{**ada, "builds": ["billing", "web"]}, mine]

        said = self._call("owner_set", Mine(), who="me", builds=["docs"])
        assert said["dropped"]["builds"] == ["billing/a"] and said["overlaps"]
        assert "dropped" not in self._call("owner_set", Mine(), who="me", rule="x")

    @pytest.mark.parametrize("args", [{}, {"clear": True, "rule": "x"}])
    def test_set_says_one_thing(self, args):
        fake = FakeBackend()
        assert "Pass at least one" in self._call("owner_set", fake, who="me", **args)["error"]["message"]
        assert not fake.calls

    def test_a_file_git_put_in_quotes(self):
        found = self._call("owner_for", FakeBackend(), paths=['"billing/caf\\303\\251.md"', "/billing/a", ""])
        assert found["builds"][0]["paths"] == ["billing/café.md", "billing/a"] and found["nobody"] == []

    def test_set_says_whose_path_it_is(self):
        class Two(FakeBackend):
            async def list_owners(self, project_id):
                ada, _ = await super().list_owners(project_id)
                return [ada, {**ada, "user_id": "user-me", "user": {"name": "Me"}, "builds": ["billing/a"]}]

        [met] = self._call("owner_set", Two(), who="me", builds=["billing/a"])["overlaps"]
        assert (met["name"], met["inside_name"], met["inside"]) == ("Me", "Ada", "billing")
        assert "overlaps" not in self._call("owner_set", Two(), who="me", rule="x")
        assert "overlaps" not in self._call("owner_set", FakeBackend(), who="me", builds=["x"])

    def test_the_part_of_someone_who_left_can_be_changed(self):
        class Left(FakeBackend):
            async def resolve_assignee(self, value, team_id, project_id=None, purpose="assign"):
                raise ToolInputError(f"no {value}")

        fake = Left()
        assert self._call("owner_set", fake, who="Gone", builds=["x"])["user_id"] == "u-gone"
        assert "no Nobody" in self._call("owner_set", fake, who="Nobody", builds=["x"])["error"]["message"]

    def test_someone_who_left_can_be_cleared(self):
        fake = FakeBackend()
        assert self._call("owner_set", fake, who="Gone", clear=True) == {"cleared": "u-gone"}
        assert not fake.calls_to("resolve_assignee")


class TestRoom:
    """`room` (CHT-2655). What it reads is in backend/tests/test_mcp_room.py."""

    async def test_reading_writes_nothing(self):
        fake = FakeBackend()
        assert (await _tools(fake)["room"](room="room-1"))["you_are_in"] is False
        assert not {"join_room", "leave_room", "create_document_comment"} & {c[0] for c in fake.calls}

    async def test_a_failed_read_says_nothing(self):
        fake = FakeBackend(fail_on={"list_document_comments": TransportError("Could not connect.", "connect_error")})
        fake.said = 1
        assert "error" in await _tools(fake)["room"](room="room-1", say="hello")
        assert not {"join_room", "create_document_comment"} & {c[0] for c in fake.calls}

    async def test_a_refused_comment_does_not_leave_them_in(self):
        fake = FakeBackend(fail_on={"create_document_comment": BackendError("No.", http_status=422)})
        assert "error" in await _tools(fake)["room"](room="room-1", say="hello")
        assert [c[0] for c in fake.calls][-2:] == ["create_document_comment", "leave_room"]

    async def test_a_refused_comment_leaves_in_who_was_in(self):
        fake = FakeBackend(fail_on={"create_document_comment": BackendError("No.", http_status=422)})
        fake.in_room = True
        assert "error" in await _tools(fake)["room"](room="room-1", say="hello")
        assert "leave_room" not in {c[0] for c in fake.calls}

    async def test_the_refusal_is_told_even_if_leaving_fails(self):
        fake = FakeBackend(fail_on={
            "create_document_comment": BackendError("The real reason.", http_status=422),
            "leave_room": TransportError("?", "write_outcome_unknown"),
        })
        assert (await _tools(fake)["room"](room="room-1", say="hello"))["error"]["message"] == "The real reason."

    async def test_a_posted_comment_is_told_even_if_leaving_fails(self):
        fake = FakeBackend(fail_on={"leave_room": TransportError("Timed out.", "timeout")})
        answer = await _tools(fake)["room"](room="room-1", say="hello", leave=True)
        assert (answer["said_id"], answer["you_are_in"], answer["comment_count"]) == ("dc-1", True, 1)
        assert "is posted" in answer["warnings"][0] and "Timed out." in answer["warnings"][0]
        assert "error" in await _tools(fake)["room"](room="room-1", leave=True)

    async def test_why_leaving_failed_is_said_when_only_the_detail_says_it(self):
        fake = FakeBackend(fail_on={"leave_room": BackendError(None, 503, {"error_code": "busy", "message": "Try again."})})
        assert "Try again." in (await _tools(fake)["room"](room="room-1", say="hello", leave=True))["warnings"][0]

    async def test_no_answer_to_a_comment_is_not_a_refusal(self):
        """It may have landed, so they stay in."""
        fake = FakeBackend(fail_on={"create_document_comment": TransportError("?", "write_outcome_unknown")})
        result = await _tools(fake)["room"](room="room-1", say="hello")
        assert result["error"]["error_code"] == "write_outcome_unknown"
        assert "leave_room" not in {c[0] for c in fake.calls}
