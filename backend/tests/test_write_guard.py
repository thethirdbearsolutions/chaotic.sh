"""A request that asked nobody writes nothing (CHT-2467)."""
import ast
import json
from pathlib import Path

import pytest
from oxyde.exceptions import ManagerError

from app.api import issues
from app.db import write_guard
from app.db.write_guard import UnauthorizedWrite, is_write, serving, system_work
from app.oxyde_models.issue import OxydeIssueComment
from app.oxyde_models.team import OxydeTeam

from .test_mcp_endpoint import _fresh_mcp_session_manager, _tool_call, api_key, bearer_headers  # noqa: F401 -- fixtures

APP = Path(__file__).resolve().parents[1] / "app"

# Every place that writes on the server's own account, and why. A new one is
# a write no policy is asked about: say in the review why that is right.
SYSTEM_WORK = {
    ("api/auth.py", "signing up: nobody to ask about yet"),
    ("api/idempotency.py", "an Idempotency-Key's own record"),
    ("api/idempotency.py", "old Idempotency-Key records"),
    ("db/transactions.py", "taking the writer lock"),
    ("services/api_key_service.py", "when a key was last used"),
    ("services/claim_leases.py", "a claim whose time ran out"),
    ("services/oauth_client_service.py", "an app registers itself: nobody to ask about yet"),
    ("services/oauth_client_service.py", "the record of an app that asks to connect"),
    ("services/oauth_consent_service.py", "an app asks to connect: nobody to ask about yet"),
    ("services/oauth_consent_service.py", "who is looking at a request to connect"),
    ("services/oauth_grant_service.py", "an app gives up its own token"),
    ("services/oauth_grant_service.py", "signing in: nobody to ask about yet"),
    ("services/signup_claim_service.py", "signing up: nobody to ask about yet"),
    ("services/sprint_rotation.py", "a sprint with nothing left to wait for moves on"),
    ("services/sprint_service.py", "a project always has a sprint"),
    ("services/token_service.py", "when a token was last used"),
    ("services/waiting_move.py", "a request whose rituals are all answered"),
}


def _refused():
    """Oxyde wraps what a ``create`` raises in an error of its own."""
    return pytest.raises((UnauthorizedWrite, ManagerError), match="before anything asked whether it may")


def test_every_use_of_system_work_is_listed():
    found = set()
    for path in APP.rglob("*.py"):
        name = path.relative_to(APP).as_posix()
        if name == "db/write_guard.py":
            continue
        for node in ast.walk(ast.parse(path.read_text())):
            if isinstance(node, ast.Call) and "system_work" in ast.unparse(node.func):
                [why] = node.args
                found.add((name, ast.literal_eval(why)))
    assert found == SYSTEM_WORK


async def test_both_ways_to_write_are_guarded(db):
    from oxyde import execute_raw

    from app.db.transactions import atomic

    team = await OxydeTeam.objects.create(name="A", key="AAA")
    writes = [
        lambda: OxydeTeam.objects.create(name="B", key="BBB"),
        lambda: OxydeTeam.objects.filter(id=team.id).update(name="C"),
        lambda: OxydeTeam.objects.filter(id=team.id).delete(),
        lambda: execute_raw("DELETE FROM teams"),
    ]
    with serving(lambda: False):
        for write in writes:
            with _refused():
                await write()
            with _refused():
                async with atomic():
                    await write()
        assert [t.name for t in await OxydeTeam.objects.all()] == ["A"]
        with system_work("a test"):
            await writes[1]()
        with _refused():
            await writes[1]()
    with serving(lambda: True):
        await writes[2]()
    assert await OxydeTeam.objects.count() == 0


@pytest.mark.parametrize("sql,write", [
    ("SELECT 1", False), ("  select 1", False), ("PRAGMA foreign_keys", False), ("EXPLAIN QUERY PLAN SELECT 1", False),
    ("WITH a AS (SELECT updated_at FROM t) SELECT * FROM a", False),
    ("WITH a AS (SELECT 1) DELETE FROM t", True), ("UPDATE t SET a = 1", True), ("INSERT INTO t VALUES (1)", True),
    ("-- a comment\nDELETE FROM t", True), ("VACUUM", True), ("", True),
])
def test_what_counts_as_a_write(sql, write):
    assert is_write({"op": "raw", "sql": sql}) is write


@pytest.fixture
def forgets(monkeypatch):
    """The routes as they would be if they forgot to ask."""
    async def nothing(*args, **kwargs):
        pass
    from app.api import deps
    from app.mcp_server import backend
    monkeypatch.setattr(issues, "authorize", nothing)
    monkeypatch.setattr(deps, "refuse_by_policy", nothing)
    monkeypatch.setattr(backend, "refuse_by_policy", nothing)


async def test_a_route_that_forgets_to_ask_writes_nothing(client, auth_headers, test_issue, forgets):
    with _refused():
        await client.post(f"/api/issues/{test_issue.id}/comments", json={"content": "c"}, headers=auth_headers)
    assert await OxydeIssueComment.objects.count() == 0


async def test_a_tool_that_forgets_to_ask_writes_nothing(client, bearer_headers, test_issue, forgets):  # noqa: F811
    sent = await _tool_call(client, bearer_headers, "issue_comment", {"identifier": test_issue.identifier, "content": "c"})
    assert "error" in json.dumps(sent.json()).lower()
    assert await OxydeIssueComment.objects.count() == 0


async def test_a_task_outlives_no_guard(db):
    """What a request starts is held to what the request asked."""
    import asyncio

    with serving(lambda: False):
        task = asyncio.create_task(OxydeTeam.objects.create(name="A", key="AAA"))
    with _refused():
        await task
    assert write_guard._asked.get() is None
