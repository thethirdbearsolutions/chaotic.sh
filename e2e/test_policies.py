"""The `triage` and `worker` policies, tried for real over the API, the
hosted /mcp and `chaotic mcp` (CHT-2468). Each way in gets the same world,
the same steps and must give the same answers.

No key can be given either policy yet, so the server under test is told
that this one has it.

Two things the policies' own rules make true today, to be decided before
either is offered (CHT-2586):

* `triage` can't file a ticket. Its rule wants the status `triage`, which
  tickets don't have yet.
* `worker` can start a ticket it already holds, but can't pick up one that
  nobody holds: that assigns it, and `worker` may not assign.
"""
import dataclasses

import httpx
import pytest

import conftest
from app.auth.credentials import CredentialKind, CredentialResolver
from app.oxyde_models.issue import OxydeIssue
from cli.client import Client  # noqa: F401 -- the stdio server reaches the CLI through it
from conftest import TEST_PORT
from test_mcp_parity import client_for, hosted, stdio

YES = None


def rest(key, monkeypatch):
    http = httpx.Client(base_url=f"http://127.0.0.1:{TEST_PORT}/api", headers={"Authorization": f"Bearer {key}"}, timeout=20.0)
    return lambda method, path, body: http.request(method, path, json=body)


def build(monkeypatch):
    """Ada, who holds the key, and Bob, in one project. `mine` is hers and
    assigned to her, `free` is hers and nobody holds it, `bobs` is his."""
    ada = conftest._run_async(conftest._create_user_in_db("ada@example.com", "Ada Example"))
    c = client_for(monkeypatch, ada)
    team = c.create_team(name="Engineering", key="ENG")
    project = c.create_project(team_id=team["id"], name="App", key="APP")
    label = c.create_label(team["id"], "backend")
    bob = conftest._run_async(conftest._create_user_in_db("bob@example.com", "Bob Example"))
    mine, free, bobs = (c.create_issue(project["id"], title, estimate=1) for title in ("Mine", "Free", "Bob's"))
    c.update_issue(mine["id"], assignee_id=ada.id)
    conftest._run_async(OxydeIssue.objects.filter(id=bobs["id"]).update(creator_id=bob.id))
    sprint = c.get_current_sprint(project["id"])
    return c.create_api_key("k")["key"], {
        "project": project["id"], "label": label["id"], "ada": ada.id, "sprint": sprint["id"],
        **{name: issue["id"] for name, issue in (("mine", mine), ("free", free), ("bobs", bobs))},
        **{name.upper(): issue["identifier"] for name, issue in (("mine", mine), ("free", free), ("bobs", bobs))},
    }


# (tool, its arguments, the same over the API, the answer: YES, or the
# action and the condition that refuse it)
STEPS = {
    "triage": [
        ("issue_view", {"identifier": "{BOBS}"}, ("GET", "/issues/{bobs}", None), YES),
        ("issue_comment", {"identifier": "{BOBS}", "content": "Seen"}, ("POST", "/issues/{bobs}/comments", {"content": "Seen"}), YES),
        ("issue_label", {"identifier": "{BOBS}", "add": ["backend"]}, ("POST", "/issues/{bobs}/labels", {"label_id": "{label}"}), YES),
        ("issue_create", {"title": "New", "project": "APP"}, ("POST", "/projects/{project}/issues", {"title": "New"}),
         ("issue.create", "status_in")),
        ("issue_update", {"identifier": "{MINE}", "status": "todo"}, ("PATCH", "/issues/{mine}", {"status": "todo"}),
         ("issue.update_status", None)),
        ("issue_update", {"identifier": "{MINE}", "status": "done"}, ("PATCH", "/issues/{mine}", {"status": "done"}),
         ("issue.close", None)),
        ("issue_update", {"identifier": "{FREE}", "assignee": "me"}, ("PATCH", "/issues/{free}", {"assignee_id": "{ada}"}),
         ("issue.assign", None)),
        ("issue_update", {"identifier": "{MINE}", "title": "Other"}, ("PATCH", "/issues/{mine}", {"title": "Other"}),
         ("issue.update_fields", None)),
        ("sprint_close", {"project": "APP"}, ("POST", "/sprints/{sprint}/close", None), ("sprint.modify", None)),
    ],
    "worker": [
        ("issue_create", {"title": "New", "project": "APP"}, ("POST", "/projects/{project}/issues", {"title": "New"}), YES),
        ("issue_start", {"identifier": "{FREE}"}, ("PATCH", "/issues/{free}", {"status": "in_progress", "assignee_id": "{ada}"}),
         ("issue.assign", None)),
        ("issue_start", {"identifier": "{MINE}"}, ("PATCH", "/issues/{mine}", {"status": "in_progress", "assignee_id": "{ada}"}), YES),
        ("issue_comment", {"identifier": "{MINE}", "content": "Done"}, ("POST", "/issues/{mine}/comments", {"content": "Done"}), YES),
        ("issue_update", {"identifier": "{BOBS}", "status": "todo"}, ("PATCH", "/issues/{bobs}", {"status": "todo"}),
         ("issue.update_status", "own_only")),
        ("issue_update", {"identifier": "{BOBS}", "status": "done"}, ("PATCH", "/issues/{bobs}", {"status": "done"}),
         ("issue.close", "own_only")),
        ("issue_label", {"identifier": "{MINE}", "add": ["backend"]}, ("POST", "/issues/{mine}/labels", {"label_id": "{label}"}),
         ("label.apply", None)),
        ("sprint_close", {"project": "APP"}, ("POST", "/sprints/{sprint}/close", None), ("sprint.modify", None)),
        ("issue_update", {"identifier": "{MINE}", "status": "done"}, ("PATCH", "/issues/{mine}", {"status": "done"}), YES),
    ],
}


def _fill(value, world):
    if isinstance(value, str):
        return value.format(**world) if "{" in value else value
    if isinstance(value, dict):
        return {k: _fill(v, world) for k, v in value.items()}
    return [_fill(v, world) for v in value] if isinstance(value, (list, tuple)) else value


@pytest.fixture
def keys_act_under(monkeypatch):
    real = CredentialResolver.resolve

    def under(policy):
        async def resolve(self, *args, **kwargs):
            principal = await real(self, *args, **kwargs)
            if principal.kind is CredentialKind.API_KEY:
                principal = dataclasses.replace(principal, policy_name=policy)
            return principal
        monkeypatch.setattr(CredentialResolver, "resolve", resolve)
    return under


@pytest.mark.parametrize("way", [rest, hosted, stdio], ids=lambda f: f.__name__)
@pytest.mark.parametrize("policy", STEPS)
def test_what_a_policy_lets_you_do(policy, way, keys_act_under, monkeypatch):
    key, world = build(monkeypatch)
    keys_act_under(policy)
    with monkeypatch.context() as m:
        call = way(key, m)
        for tool, args, request, expected in STEPS[policy]:
            if way is rest:
                response = call(*_fill(request, world))
                answer = response.json() if response.content else {}
                refusal = answer.get("detail") if response.status_code == 403 else None
                assert response.is_success or refusal, (tool, args, response.status_code, answer)
            else:
                answer = call(tool, _fill(args, world))
                refusal = answer.get("error")
            if expected is YES:
                assert refusal is None, (tool, args, refusal)
                continue
            action, constraint = expected
            assert refusal, (tool, args, answer)
            assert refusal["error_code"] == "policy_denied", (tool, args, refusal)
            assert (refusal["policy"], refusal["action"], refusal["constraint"]) == (policy, action, constraint)
            # What a person or an agent reads says which rule it was, too.
            assert all(word in refusal["message"] for word in (policy, action, constraint or ""))
