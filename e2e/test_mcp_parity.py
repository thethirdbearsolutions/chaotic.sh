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

def read(text):
    """A tool's answer. Arguments that break the tool's schema are refused
    by the MCP library before the tool runs, in plain text."""
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        return {"error": text}


def hosted(key, monkeypatch):
    def call(tool, args):
        response = httpx.post(
            f"http://127.0.0.1:{TEST_PORT}/mcp",
            json={"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": tool, "arguments": args}},
            headers={"Accept": "application/json, text/event-stream", "Authorization": f"Bearer {key}"},
            timeout=20.0,
        )
        return read(response.json()["result"]["content"][0]["text"])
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
        return read(anyio.run(go).content[0].text)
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
    c.create_label(team["id"], "backend")
    c.create_label(team["id"], "urgent-fix")
    epic = c.create_issue(app["id"], "Checkout works", issue_type="epic")
    first = c.create_issue(app["id"], "Pay by card", parent_id=epic["id"], estimate=2, priority="high")
    c.create_issue(app["id"], "Pay by invoice")
    c.create_issue(ops["id"], "Rotate the keys")
    c.create_comment(first["id"], "Which cards?")
    c.create_document(team["id"], "Runbook", content="How to run it", project_id=app["id"])
    c.create_document(team["id"], "Twin", content="One", project_id=app["id"])
    c.create_document(team["id"], "Twin", content="Two", project_id=app["id"])
    c.create_document(team["id"], "Ops notes", content="Elsewhere", project_id=ops["id"])
    c.create_ritual(app["id"], "run-tests", "Did they pass?", trigger="ticket_close", approval_mode="auto")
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

SCENARIOS = {
    "reading": ("person", [
        ("server_info", {}),
        ("project_list", {}),
        ("project_list", {"detail": "full"}),
        ("label_list", {}),
        ("team_roster", {}),
        ("team_roster", {"detail": "full"}),
        ("team_member", {"who": "bob"}),
        ("team_member", {"who": "nobody"}),
        ("issue_view", {"identifier": CARD}),
        ("issue_view", {"identifier": "APP-99"}),
        ("issue_view", {"identifier": "nonsense"}),
        ("issue_list", APP),
        ("issue_list", {"project": "app", "detail": "full"}),
        ("issue_list", {"all_projects": True}),
        ("issue_list", {**APP, "epic": "APP-1"}),
        ("issue_list", {**APP, "label": "backend"}),
        ("issue_list", {**APP, "label": "nope"}),
        ("issue_list", {**APP, "assignee": "bob"}),
        ("issue_list", {**APP, "assignee": "nobody"}),
        ("issue_list", {**APP, "where": "priority=high"}),
        ("issue_list", {**APP, "where": "flavour=mint"}),
        ("issue_list", {**APP, "search": "invoice", "limit": 1}),
        ("issue_list", {"project": "NOPE"}),
        ("issue_ready", APP),
        ("issue_ready", {"all_projects": True}),
        ("issue_relations", {"identifier": CARD}),
        ("activity_recent", APP),
        ("activity_recent", {"limit": 3}),
        ("doc_list", APP),
        ("doc_list", {"all_projects": True, "detail": "full"}),
        ("doc_list", {**APP, "search": "run"}),
        ("doc_view", {"document_id": "runbook"}),
        ("doc_view", {"document_id": "Twin"}),
        ("doc_view", {"document_id": "No such page"}),
        ("ritual_list", APP),
        ("ritual_pending", APP),
        ("ritual_pending", {"identifier": CARD}),
        ("sprint_list", APP),
        ("sprint_list", {**APP, "status": "active"}),
        ("sprint_current", APP),
        ("sprint_transactions", APP),
        ("sprint_transactions", {**APP, "sprint": "nope"}),
        ("inbox_list", {}),
        ("inbox_mark_read", {"entry_id": "nope"}),
        ("inbox_mark_all_read", {}),
    ]),
    "no project given": ("person", [
        ("issue_list", {}),
        ("issue_create", {"title": "x"}),
        ("doc_list", {}),
        ("activity_recent", {}),
        ("ritual_list", {}),
        ("sprint_current", {}),
    ]),
    "tickets": ("person", [
        ("issue_create", {**APP, "title": "Refunds", "parent": "APP-1", "assignee": "bob", "estimate": 3}),
        ("issue_create", {**APP, "title": "Refunds", "assignee": "nobody"}),
        ("issue_create", {**APP, "title": "Refunds", "issue_type": "wish"}),
        ("issue_create", {**APP, "title": "", "priority": "high"}),
        ("issue_create", {"project": "OPS", "parent": CARD, "title": "x"}),
        ("issue_update", {"identifier": CARD, "title": "Pay by any card", "assignee": "Bob Example"}),
        ("issue_update", {"identifier": CARD, "assignee": "@bob-example"}),
        ("issue_update", {"identifier": CARD, "assignee": "example"}),
        ("issue_update", {"identifier": CARD}),
        ("issue_update", {"identifier": CARD, "estimate": -1}),
        ("issue_update", {"identifier": CARD, "parent": CARD}),
        ("issue_update", {"identifier": CARD, "parent": "APP-99"}),
        ("issue_update", {"identifier": CARD, "no_parent": True}),
        ("issue_label", {"identifier": CARD, "add": "backend"}),
        ("issue_label", {"identifier": CARD, "remove": "backend"}),
        ("issue_label", {"identifier": CARD, "add": "nope"}),
        ("issue_comment", {"identifier": CARD, "content": "Any of them. @nobody"}),
        ("issue_comment", {"identifier": CARD, "content": "Yours", "assign_to": "bob"}),
        ("issue_comment", {"identifier": CARD, "content": "See", "attach": [{"content_base64": PNG, "filename": "a.png"}]}),
        ("issue_attach", {"identifier": CARD, "content_base64": PNG, "filename": "b.png"}),
        ("issue_attach", {"identifier": CARD, "content_base64": "%%%", "filename": "b.png"}),
        ("issue_attach", {"identifier": CARD, "path": "/nonexistent/b.png"}),
        ("issue_block", {"identifier": CARD, "blocked": INVOICE}),
        ("issue_block", {"identifier": INVOICE, "blocked": CARD}),
        ("issue_relations", {"identifier": CARD}),
        ("issue_unblock", {"identifier": CARD, "related": INVOICE}),
        ("issue_unblock", {"identifier": CARD, "related": INVOICE}),
        ("issue_update", {"identifier": CARD, "description": "First"}),
        ("issue_update", {"identifier": CARD, "description": "Second"}),
        ("issue_revisions", {"identifier": CARD}),
        ("issue_revision", {"identifier": CARD, "version": 1}),
        ("issue_revision", {"identifier": CARD, "version": 99}),
        ("issue_move", {"identifier": INVOICE, "project": "OPS", "dry_run": True}),
        ("issue_move", {"identifier": INVOICE, "project": "NOPE"}),
        ("issue_move", {"identifier": INVOICE, "project": "OPS"}),
        ("issue_view", {"identifier": CARD}),
    ]),
    "rituals and sprints": ("person", [
        ("issue_start", {"identifier": CARD, "attest": {"no-such": "x"}}),
        ("issue_start", {"identifier": CARD}),
        ("ritual_attest", {"ritual": "run-tests", "identifier": CARD}),
        ("ritual_attest", {"ritual": "nope", "identifier": CARD, "note": "x"}),
        ("ritual_reject", {"ritual": "run-tests", "identifier": CARD, "note": "x"}),
        ("ritual_complete", {"ritual": "run-tests", "identifier": CARD, "note": "x"}),
        ("issue_update", {"identifier": CARD, "status": "done", "attest": {"run-tests": "they pass"}}),
        ("sprint_add", {**APP, "identifiers": [INVOICE]}),
        ("sprint_add", {**APP, "identifiers": [KEYS]}),
        ("sprint_add", {**APP, "identifiers": [INVOICE], "sprint": "next"}),
        ("sprint_remove", {"identifiers": [INVOICE]}),
        ("sprint_transactions", APP),
        ("sprint_close", APP),
        ("ritual_pending", APP),
        ("ritual_attest", {**APP, "ritual": "retro", "note": "All of it"}),
        ("sprint_current", APP),
        ("sprint_list", APP),
    ]),
    "documents": ("person", [
        ("doc_create", {**APP, "title": "Plan", "content": "One"}),
        ("doc_create", {"title": "For everyone", "content": "x", "is_global": True}),
        ("doc_update", {"document_id": Last("doc_create", "id"), "content": "Two"}),
        ("doc_update", {"document_id": "Runbook", "project": "OPS"}),
        ("doc_update", {"document_id": "Runbook"}),
        ("doc_revisions", {"document_id": "Runbook"}),
        ("doc_update", {"document_id": "Runbook", "content": "Changed"}),
        ("doc_revision", {"document_id": "Runbook", "version": 1}),
        ("doc_revision", {"document_id": "Runbook", "version": 99}),
        ("doc_link", {"document_id": "Runbook", "identifier": CARD}),
        ("doc_view", {"document_id": "Runbook"}),
        ("doc_unlink", {"document_id": "Runbook", "identifier": CARD}),
        ("doc_unlink", {"document_id": "Runbook", "identifier": CARD}),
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
        ("sprint_transactions", {**APP, "sprint": "1"}),
        ("sprint_transactions", {**APP, "sprint": "sprint 1"}),
        ("sprint_transactions", {**APP, "sprint": "print"}),
        ("sprint_transactions", {**APP, "sprint": "current"}),
        ("sprint_transactions", {**APP, "sprint": "next"}),
        ("doc_view", {"document_id": "RUNBOOK"}),
    ]),
    "about me": ("person", [
        ("profile_update", {"tagline": "Pays by card"}),
        ("profile_update", {}),
        ("pace_set", {**APP, "words": "steady"}),
        ("pace_set", {**APP, "clear": True}),
        ("quota_report", {"used_percent": 40}),
        ("quota_report", {"used_percent": 400}),
    ]),
    "an agent confined to one project": ("confined", [
        ("project_list", {}),
        ("label_list", {}),
        ("team_roster", {}),
        ("issue_list", {}),
        ("issue_list", APP),
        ("issue_list", {"project": "OPS"}),
        ("issue_list", {"project": "NOPE"}),
        ("issue_list", {"all_projects": True}),
        ("issue_ready", {"all_projects": True}),
        ("activity_recent", {}),
        ("issue_view", {"identifier": KEYS}),
        ("doc_list", {}),
        ("doc_list", {"all_projects": True}),
        ("doc_view", {"document_id": "Runbook"}),
        ("doc_view", {"document_id": "Ops notes"}),
        ("issue_create", {"title": "Found one", "assignee": "me"}),
        ("issue_update", {"identifier": CARD, "assignee": "me", "status": "in_progress"}),
        ("issue_move", {"identifier": INVOICE, "project": "OPS"}),
        ("pace_set", {"words": "steady"}),
        ("quota_report", {"used_percent": 40}),
        ("sprint_current", {}),
    ]),
}

_WHO = "scope.py still has its own words for a name nobody has (CHT-2487)"
# (scenario, step number, tool): why the two differ. The first group is
# meant to stay; the second is to be closed by the ticket it names.
MEANT: dict[tuple[str, int, str], str] = {
    ("no project given", 2, "doc_list"): "the profile may have no current project, which means the whole team",
    ("tickets", 21, "issue_attach"): "only the stdio server runs where the file is",

    ("reading", 7, "team_member"): _WHO,
    ("reading", 18, "issue_list"): _WHO,
    ("tickets", 1, "issue_create"): _WHO,
    ("tickets", 7, "issue_update"): _WHO,
}


def run(scenario, transport, monkeypatch):
    conftest.clear_db()
    world = build(monkeypatch, one_project=scenario == "a team with one project")
    who, calls = SCENARIOS[scenario]
    answers, out = {}, []
    with monkeypatch.context() as m:
        call = TRANSPORTS[transport](getattr(world, who), m)
        for tool, args in calls:
            args = {k: v.read(answers) if isinstance(v, Last) else v for k, v in args.items()}
            answers[tool] = call(tool, args)
            out.append(normalise(answers[tool]))
    return out


@pytest.mark.parametrize("scenario", SCENARIOS)
def test_both_transports_answer_alike(scenario, monkeypatch):
    calls = SCENARIOS[scenario][1]
    both = zip(calls, run(scenario, "hosted", monkeypatch), run(scenario, "stdio", monkeypatch))
    found, wrong = set(), []
    for number, ((tool, args), a, b) in enumerate(both):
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
    called = {tool for _who, calls in SCENARIOS.values() for tool, _args in calls}
    assert called == set(EXPECTED_TOOLS)
