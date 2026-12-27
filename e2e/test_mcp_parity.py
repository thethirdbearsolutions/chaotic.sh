"""The hosted /mcp and `chaotic mcp` answer the same call alike (CHT-2486).

One toolset has two backends: InProcessBackend (hosted) and RestBackend
(stdio). backend/tests and cli/tests check that their methods have the same
signatures; this runs every tool through both, against a real server, and
compares what an agent reads.

A scenario is a list of calls. Each transport gets the same world, built
from nothing, and the same calls, so writes are compared too. Ids are
renamed in the order they first appear, times to `<time>`.

A new tool fails test_every_tool_is_compared until a scenario calls it. A
difference that is meant goes in MEANT, by step, with the reason; one that
is gone fails there, so the list cannot rot.
"""
import json
import re
import time
from types import SimpleNamespace

import anyio
import httpx
import pytest
from chaotic_mcp_tools.expected import EXPECTED_TOOLS

import conftest
from app.enums import TeamRole
from app.oxyde_models.team import OxydeTeamMember
from app.utils.security import create_access_token
from cli.client import Client
from conftest import TEST_PORT

PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="


# -- the two transports ---------------------------------------------------

def read(result):
    """A tool's answer, always one block of text. Arguments that break the
    tool's schema are refused by the MCP library before the tool runs, in
    plain text."""
    block, = result["content"]
    try:
        answer = json.loads(block["text"])
    except json.JSONDecodeError:
        answer = {"error": block["text"]}
    return {**answer, "<isError>": bool(result.get("isError"))}


def hosted(key, monkeypatch):
    def call(tool, args):
        response = httpx.post(
            f"http://127.0.0.1:{TEST_PORT}/mcp",
            json={"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": tool, "arguments": args}},
            headers={"Accept": "application/json, text/event-stream", "Authorization": f"Bearer {key}"},
            timeout=20.0,
        )
        return read(response.json()["result"])
    return call


def stdio(key, monkeypatch):
    import cli.main  # noqa: F401 -- the adapter reaches the CLI through it
    from cli.mcp_server import build_server
    from mcp.client import Client as McpClient

    # What a person sets up by hand: a server (conftest) and a key.
    monkeypatch.setenv("CHAOTIC_API_KEY", key)
    server = build_server()

    def call(tool, args):
        async def go():
            async with McpClient(server) as client:
                return await client.call_tool(tool, args)
        return read(anyio.run(go).model_dump(mode="json", by_alias=True))
    return call


TRANSPORTS = {"hosted": hosted, "stdio": stdio}


# -- the world ------------------------------------------------------------

def client_for(monkeypatch, user):
    token = create_access_token(data={"sub": user.id})
    client = Client()
    original = client._request

    def as_user(*args, **kwargs):
        with monkeypatch.context() as m:
            m.setattr("cli.client.get_token", lambda: token)
            m.setattr("cli.client.get_api_key", lambda: None)
            return original(*args, **kwargs)
    client._request = as_user
    return client


def build(monkeypatch, one_project=False):
    """Two projects in one team, two people, tickets, documents, rituals."""
    ada = conftest._run_async(conftest._create_user_in_db("ada@example.com", "Ada Example"))
    bob = conftest._run_async(conftest._create_user_in_db("bob@example.com", "Bob Example"))
    c = client_for(monkeypatch, ada)
    team = c.create_team(name="Engineering", key="ENG")
    conftest._run_async(OxydeTeamMember.objects.create(team_id=team["id"], user_id=bob.id, role=TeamRole.MEMBER))
    app = c.create_project(team_id=team["id"], name="App", key="APP")
    if one_project:
        return SimpleNamespace(person=c.create_api_key("parity")["key"])
    ops = c.create_project(team_id=team["id"], name="Ops", key="OPS")
    for key in ("TWA", "TWB"):
        c.create_project(team_id=team["id"], name="Twins", key=key)
    c.create_label(team["id"], "backend")
    c.create_label(team["id"], "urgent-fix")
    epic = c.create_issue(app["id"], "Checkout works", issue_type="epic")
    first = c.create_issue(app["id"], "Pay by card", parent_id=epic["id"], estimate=2, priority="high")
    c.create_issue(app["id"], "Pay by invoice")
    c.create_issue(ops["id"], "Rotate the keys")
    c.create_comment(first["id"], "Which cards?")
    client_for(monkeypatch, bob).create_comment(first["id"], "@ada-example all of them?")
    c.open_room(app["id"], "Which format?")
    c.create_document(team["id"], "Runbook", content="How to run it", project_id=app["id"])
    c.create_document(team["id"], "Twin", content="One", project_id=app["id"])
    c.create_document(team["id"], "Twin", content="Two", project_id=app["id"])
    c.create_document(team["id"], "Ops notes", content="Elsewhere", project_id=ops["id"])
    c.create_ritual(app["id"], "run-tests", "Did they pass?", trigger="ticket_close", approval_mode="auto")
    c.create_ritual(ops["id"], "sign-off", "May it?", trigger="ticket_close", approval_mode="gate")
    c.create_ritual(ops["id"], "second-look", "Who looked?", trigger="ticket_close", approval_mode="review")
    c.create_ritual(app["id"], "retro", "What went well?", trigger="every_sprint", approval_mode="auto")
    agent = c.create_project_agent(app["id"], "Lane")
    return SimpleNamespace(
        person=c.create_api_key("parity")["key"], confined=agent["api_key"], client=c, team=team, app=app, ops=ops,
    )


# -- comparing ------------------------------------------------------------

_ID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")
_TIME = re.compile(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(Z|[+-]\d\d:\d\d)?")


def normalise(answer):
    names = {}
    text = json.dumps(answer, sort_keys=True)
    text = _ID.sub(lambda m: names.setdefault(m.group(), f"<id {len(names) + 1}>"), text)
    return json.loads(_TIME.sub("<time>", text))


def differences(a, b, path=""):
    """Where two answers part, as {path: (hosted, stdio)}."""
    if not path and ("error" in a) != ("error" in b):
        return {"outcome": (a.get("error", "succeeded"), b.get("error", "succeeded"))}
    if isinstance(a, dict) and isinstance(b, dict):
        out = {}
        for key in sorted(a.keys() | b.keys()):
            out |= differences(a.get(key, "<absent>"), b.get(key, "<absent>"), f"{path}.{key}" if path else key)
        return out
    if isinstance(a, list) and isinstance(b, list) and len(a) == len(b):
        out = {}
        for i, (x, y) in enumerate(zip(a, b)):
            out |= differences(x, y, f"{path}[{i}]")
        return out
    return {} if a == b else {path: (a, b)}


class Last:
    """An argument read from an earlier answer: Last("doc_create", "id")."""
    def __init__(self, tool, *path):
        self.tool, self.path = tool, path

    def read(self, answers):
        value = answers[self.tool]
        for step in self.path:
            value = value[step]
        return value


# -- the calls ------------------------------------------------------------

CARD, INVOICE, KEYS = "APP-2", "APP-3", "OPS-1"
APP = {"project": "APP"}
RESETS = int(time.time()) + 3 * 86400
NO = "refused"  # a call both servers are meant to refuse

SCENARIOS = {
    "reading": ("person", [
        ("server_info", {}),
        ("project_list", {}),
        ("project_list", {"detail": True}),
        ("label_list", {}),
        ("team_roster", {}),
        ("team_roster", {"detail": True}),
        ("team_member", {"who": "bob"}),
        ("team_member", {"who": "nobody"}, NO),
        ("issue_view", {"identifier": CARD}),
        ("issue_view", {"identifier": CARD, "before": "2020-01-01"}),
        ("issue_view", {"identifier": CARD, "before": "the start"}, NO),
        ("issue_view", {"identifier": "APP-99"}, NO),
        ("issue_view", {"identifier": "nonsense"}, NO),
        ("issue_list", APP),
        ("issue_list", {"project": "app", "detail": True}),
        ("issue_list", {"all_projects": True}),
        ("issue_list", {**APP, "epic": "APP-1"}),
        ("issue_list", {**APP, "label": "backend"}),
        ("issue_list", {**APP, "label": "nope"}),
        ("issue_list", {**APP, "assignee": "bob"}),
        ("issue_list", {**APP, "assignee": "nobody"}, NO),
        ("issue_list", {**APP, "where": "priority=high"}),
        ("issue_list", {**APP, "where": "flavour=mint"}, NO),
        ("issue_list", {**APP, "search": "invoice", "limit": 1}),
        ("issue_list", {"project": "NOPE"}, NO),
        ("issue_ready", APP),
        ("issue_ready", {"all_projects": True}),
        ("issue_relations", {"identifier": CARD}),
        ("activity_recent", APP),
        ("activity_recent", {"limit": 3}),
        ("doc_list", APP),
        ("doc_list", {"all_projects": True, "detail": True}),
        ("doc_list", {**APP, "search": "run"}),
        ("doc_view", {"document_id": "runbook"}),
        ("doc_view", {"document_id": "Twin"}, NO),
        ("doc_view", {"document_id": "No such page"}, NO),
        ("ritual_list", APP),
        ("ritual_pending", APP),
        ("ritual_pending", {"identifier": CARD}),
        ("sprint_list", APP),
        ("sprint_list", {**APP, "status": "active"}),
        ("sprint_current", APP),
        ("sprint_transactions", APP),
        ("sprint_transactions", {**APP, "sprint": "nope"}, NO),
        ("inbox_list", {}),
        ("inbox_mark_read", {"entry_id": "nope"}, NO),
        ("inbox_mark_read", {"entry_id": Last("inbox_list", "entries", 0, "id")}),
        ("inbox_mark_all_read", {}),
    ]),
    "no project given": ("person", [
        ("issue_list", {}, NO),
        ("issue_create", {"title": "x"}, NO),
        ("doc_list", {}, NO),
        ("activity_recent", {}),
        ("ritual_list", {}, NO),
        ("sprint_current", {}, NO),
    ]),
    "tickets": ("person", [
        ("issue_create", {**APP, "title": "Refunds", "parent": "APP-1", "assignee": "bob", "estimate": 3}),
        ("issue_create", {**APP, "title": "Refunds", "assignee": "nobody"}, NO),
        ("issue_create", {**APP, "title": "Refunds", "issue_type": "wish"}, NO),
        ("issue_create", {**APP, "title": "", "priority": "high"}, NO),
        ("issue_create", {"project": "OPS", "parent": CARD, "title": "x"}, NO),
        ("issue_update", {"identifier": CARD, "title": "Pay by any card", "assignee": "Bob Example"}),
        ("issue_update", {"identifier": CARD, "assignee": "@bob-example"}),
        ("issue_update", {"identifier": CARD, "assignee": "example"}, NO),
        ("issue_update", {"identifier": CARD}, NO),
        ("issue_update", {"identifier": CARD, "estimate": -1}, NO),
        ("issue_update", {"identifier": CARD, "parent": CARD}, NO),
        ("issue_update", {"identifier": CARD, "parent": "APP-99"}, NO),
        ("issue_update", {"identifier": CARD, "no_parent": True}),
        ("issue_label", {"identifier": CARD, "add": ["backend"]}),
        ("issue_label", {"identifier": CARD, "remove": ["backend"]}),
        ("issue_label", {"identifier": CARD, "add": ["nope"]}, NO),
        ("issue_comment", {"identifier": CARD, "content": "Any of them. @nobody"}),
        ("issue_comment", {"identifier": CARD, "content": "Yours", "assign_to": "bob"}),
        ("issue_comment", {"identifier": CARD, "content": "See", "attach": [{"content_base64": PNG, "filename": "a.png"}]}),
        ("issue_attach", {"identifier": CARD, "content_base64": PNG, "filename": "b.png"}),
        ("issue_attach", {"identifier": CARD, "content_base64": "%%%", "filename": "b.png"}, NO),
        ("issue_attach", {"identifier": CARD, "path": "/nonexistent/b.png"}, NO),
        ("issue_block", {"identifier": CARD, "blocked": INVOICE}),
        ("issue_block", {"identifier": INVOICE, "blocked": CARD}, NO),
        ("issue_relations", {"identifier": CARD}),
        ("issue_unblock", {"identifier": CARD, "related": INVOICE}),
        ("issue_unblock", {"identifier": CARD, "related": INVOICE}, NO),
        ("issue_update", {"identifier": CARD, "description": "First"}),
        ("issue_update", {"identifier": CARD, "description": "Second"}),
        ("issue_revisions", {"identifier": CARD}),
        ("issue_revision", {"identifier": CARD, "version": 1}),
        ("issue_revision", {"identifier": CARD, "version": 99}, NO),
        ("issue_move", {"identifier": INVOICE, "project": "OPS", "dry_run": True}),
        ("issue_move", {"identifier": INVOICE, "project": "NOPE"}, NO),
        ("issue_move", {"identifier": INVOICE, "project": "OPS"}),
        ("issue_view", {"identifier": CARD}),
        ("issue_view", {"identifier": CARD, "before": "2100-01-01"}),
    ]),
    "rituals and sprints": ("person", [
        ("issue_start", {"identifier": CARD, "attest": {"no-such": "x"}}, NO),
        ("issue_start", {"identifier": CARD}),
        ("ritual_attest", {**APP, "ritual": "run-tests", "identifier": CARD}, NO),
        ("ritual_attest", {**APP, "ritual": "nope", "identifier": CARD, "note": "x"}, NO),
        ("ritual_reject", {**APP, "ritual": "run-tests", "identifier": CARD, "note": "x"}, NO),
        ("ritual_complete", {**APP, "ritual": "run-tests", "identifier": CARD, "note": "x"}, NO),
        ("issue_update", {"identifier": CARD, "status": "done", "attest": {"run-tests": "they pass"}}),
        ("ritual_attest", {**APP, "ritual": "run-tests", "identifier": INVOICE, "note": "they pass"}),
        ("issue_update", {"identifier": KEYS, "status": "done"}, NO),
        ("ritual_reject", {"project": "OPS", "ritual": "sign-off", "identifier": KEYS, "note": "Not yet"}),
        ("ritual_complete", {"project": "OPS", "ritual": "sign-off", "identifier": KEYS, "note": "Now"}),
        ("ritual_complete", {"project": "OPS", "ritual": "second-look", "identifier": KEYS, "note": "x"}, NO),
        ("ritual_attest", {"project": "OPS", "ritual": "second-look", "identifier": KEYS, "note": "I did"}),
        ("ritual_complete", {"project": "OPS", "ritual": "second-look", "identifier": KEYS, "note": "Fine"}),
        ("sprint_add", {**APP, "identifiers": [INVOICE]}),
        ("sprint_add", {**APP, "identifiers": [KEYS]}),
        ("sprint_add", {**APP, "identifiers": [INVOICE], "sprint": "next"}),
        ("sprint_remove", {"identifiers": [INVOICE]}),
        ("sprint_transactions", APP),
        ("sprint_close", APP),
        ("ritual_claim", {**APP, "ritual": "retro"}),
        ("ritual_claim", {**APP, "ritual": "retro", "to": "me"}),
        ("ritual_pending", APP),
        ("ritual_claim", {**APP, "ritual": "retro", "release": True}),
        ("ritual_attest", {**APP, "ritual": "retro", "note": "All of it"}),
        ("sprint_current", APP),
        ("sprint_list", APP),
    ]),
    "documents": ("person", [
        ("doc_create", {**APP, "title": "Plan", "content": "One"}),
        ("doc_create", {"title": "For everyone", "content": "x", "is_global": True}),
        ("doc_update", {"document_id": Last("doc_create", "id"), "content": "Two"}),
        ("doc_update", {"document_id": "Runbook", "project": "OPS"}),
        ("doc_update", {"document_id": "Runbook"}, NO),
        ("doc_revisions", {"document_id": "Runbook"}),
        ("doc_update", {"document_id": "Runbook", "content": "Changed"}),
        ("doc_revision", {"document_id": "Runbook", "version": 1}),
        ("doc_revision", {"document_id": "Runbook", "version": 99}, NO),
        ("doc_link", {"document_id": "Runbook", "identifier": CARD}),
        ("doc_view", {"document_id": "Runbook"}),
        ("doc_unlink", {"document_id": "Runbook", "identifier": CARD}),
        ("doc_unlink", {"document_id": "Runbook", "identifier": CARD}),
    ]),
    "a room": ("person", [
        ("room", APP),
        ("room", {"room": Last("room", "rooms", 0, "id"), "say": "ISO? @nobody-here"}),
        ("room", {"room": Last("room", "id"), "say": "Then ISO.", "after": Last("room", "after")}),
        ("room", {"room": Last("room", "id"), "leave": True}),
        ("room", {"room": Last("room", "id")}),
        ("room", {"room": "no-such-room"}, NO),
        ("room", {"say": "to whom?"}, NO),
    ]),
    "which project a name means": ("person", [
        ("project_list", {}),
        ("issue_create", {"project": "twins", "title": "Whose?"}, NO),
        ("issue_create", {"project": "NOPE", "title": "Whose?"}, NO),
        ("issue_create", {"project": " twb ", "title": "By key"}),
        ("issue_list", {"project": Last("project_list", "projects", 0, "id", slice(0, 13))}),
    ]),
    "who looks after what": ("person", [
        ("owner_list", APP),
        ("owner_set", {**APP, "who": "me", "rule": "how money moves", "builds": ["pay/", "docs"]}),
        ("owner_set", {**APP, "who": "bob", "builds": ["pay/cards"], "reviews": ["docs/*.md"]}),
        ("owner_set", {**APP, "who": "bob", "builds": ["../x"]}, NO),
        ("owner_set", {**APP, "who": "bob"}, NO),
        ("owner_list", APP),
        ("owner_for", {**APP, "paths": ["pay/cards/visa.py", "pay/a.py", "docs/a.md", "README.md"]}),
        ("owner_set", {**APP, "who": "bob", "always_review": ["migrations"]}),
        ("owner_tell", {"identifier": CARD, "paths": ["pay/cards/visa.py", "migrations/1.sql", "README.md"]}),
        ("owner_tell", {"identifier": "APP-99", "paths": ["README.md"]}, NO),
        ("issue_create", {**APP, "title": "Card fees", "description": "Off by one in pay/cards/visa.py."}),
        ("issue_create", {**APP, "title": "Card fees", "owner": "bob"}),
        ("issue_update", {"identifier": CARD, "owner": "bob"}),
        ("issue_update", {"identifier": CARD, "owner": "carol"}, NO),
        ("issue_list", {**APP, "where": "owner=me"}),
        ("issue_update", {"identifier": CARD, "owner": "nobody"}),
        ("owner_set", {**APP, "who": "bob", "clear": True}),
        ("owner_set", {**APP, "who": "bob", "clear": True}, NO),
    ]),
    "a team with one project": ("person", [
        ("issue_list", {}),
        ("issue_create", {"title": "Goes there"}),
        ("sprint_current", {}),
        ("ritual_list", {}),
        ("doc_list", {}),
    ]),
    "naming a project, sprint or document": ("person", [
        ("issue_list", {"project": "ops"}),
        ("sprint_current", {"project": "Ops"}),
        ("sprint_current", APP),
        ("sprint_transactions", {**APP, "sprint": "1"}),
        ("sprint_transactions", {**APP, "sprint": "sprint 1"}),
        ("sprint_transactions", {**APP, "sprint": "print"}, NO),
        ("sprint_transactions", {**APP, "sprint": "sprint"}, NO),
        ("sprint_transactions", {**APP, "sprint": "current"}),
        ("sprint_transactions", {**APP, "sprint": "next"}),
        ("doc_view", {"document_id": "RUNBOOK"}),
    ]),
    "about me": ("person", [
        ("profile_update", {"tagline": "Pays by card"}),
        ("profile_update", {}, NO),
        ("pace_set", {**APP, "words": "steady"}, NO),
        ("pace_set", {**APP, "words": "steady", "until": "3d"}),
        ("pace_set", {**APP, "clear": True}),
        ("quota_report", {"used_percent": 40}, NO),
        ("quota_report", {"used_percent": 40, "resets_at": RESETS}),
        ("quota_report", {"used_percent": 400, "resets_at": RESETS}),
    ]),
    "an agent confined to one project": ("confined", [
        ("project_list", {}),
        ("label_list", {}),
        ("team_roster", {}),
        ("issue_list", {}),
        ("issue_list", APP),
        ("issue_list", {"project": "OPS"}, NO),
        ("issue_list", {"project": "NOPE"}, NO),
        ("issue_list", {"all_projects": True}, NO),
        ("issue_ready", {"all_projects": True}, NO),
        ("activity_recent", {}, NO),
        ("issue_view", {"identifier": KEYS}, NO),
        ("doc_list", {}),
        ("doc_list", {"all_projects": True}, NO),
        ("doc_view", {"document_id": "Runbook"}),
        ("doc_view", {"document_id": "Ops notes"}, NO),
        ("issue_create", {"title": "Found one", "assignee": "me"}),
        ("issue_update", {"identifier": CARD, "assignee": "me", "status": "in_progress"}),
        ("issue_move", {"identifier": INVOICE, "project": "OPS"}, NO),
        ("pace_set", {"words": "steady"}, NO),
        ("quota_report", {"used_percent": 40}, NO),
        ("sprint_current", {}),
    ]),
}

_BOTH = ("refused", "refused")
# (scenario, step number, tool): what hosted and stdio do, and why they
# differ. These are meant to stay.
MEANT: dict[tuple[str, int, str], tuple[tuple[str, str], str]] = {
    ("no project given", 2, "doc_list"): (("refused", "works"), "the profile may have no current project, which means the whole team"),
    ("tickets", 21, "issue_attach"): (_BOTH, "only the stdio server runs where the file is"),
}


def run(scenario, transport, monkeypatch):
    conftest.clear_db()
    world = build(monkeypatch, one_project=scenario == "a team with one project")
    who, calls = SCENARIOS[scenario]
    answers, out = {}, []
    with monkeypatch.context() as m:
        call = TRANSPORTS[transport](getattr(world, who), m)
        for tool, args, *_no in calls:
            args = {k: v.read(answers) if isinstance(v, Last) else v for k, v in args.items()}
            answers[tool] = call(tool, args)
            out.append(normalise(answers[tool]))
    return out


@pytest.mark.parametrize("scenario", SCENARIOS)
def test_both_transports_answer_alike(scenario, monkeypatch):
    calls = SCENARIOS[scenario][1]
    both = zip(calls, run(scenario, "hosted", monkeypatch), run(scenario, "stdio", monkeypatch))
    found, wrong = set(), []
    for number, ((tool, args, *no), a, b) in enumerate(both):
        outcome = tuple("refused" if "error" in x else "works" for x in (a, b))
        meant = MEANT.get((scenario, number, tool))
        expected = meant[0] if meant else ("refused" if no else "works",) * 2
        if outcome != expected:
            wrong.append(f"{number} {tool}({args}): {outcome} where {expected} was expected: {a if no else a.get('error')} / {b.get('error')}")
        parted = differences(a, b)
        if not parted:
            continue
        found.add((scenario, number, tool))
        if (scenario, number, tool) not in MEANT:
            wrong += [f"{number} {tool}({args}) {path or 'answer'}:\n    hosted: {x!r}\n    stdio:  {y!r}"
                      for path, (x, y) in parted.items()]
    assert not wrong, "The two transports differ:\n" + "\n".join(wrong)
    assert {k for k in MEANT if k[0] == scenario} == found, "MEANT lists a step that no longer differs"


def test_every_tool_is_compared():
    """With a call that works: two refusals can match while the tools differ."""
    works = {tool for _who, calls in SCENARIOS.values() for tool, _args, *no in calls if not no}
    assert works == set(EXPECTED_TOOLS)
