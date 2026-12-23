"""What a null in a PATCH body does (CHT-2474; app/schemas/partial.py).

One answer on every PATCH route: null clears a field that can be empty,
and leaves one that can't. The exception is an owner's last field, which
is refused. A new PATCH route, or a new field on one,
fails here until it answers the same way.
"""
import typing

import pytest

from app import oxyde_models
from app.main import app
from app.schemas.partial import PartialUpdate

# What a field reads as once cleared, where that isn't null.
CLEARED = {"never_ready_labels": [], "builds": [], "reviews": []}
# Something to clear, where text won't do.
SOMETHING = {
    "estimate": 5, "due_date": "2030-01-01T00:00:00Z", "default_sprint_budget": 20, "budget": 20,
    "artifact": "url", "conditions": {"estimate__gte": 3}, "percentage": 40,
    "builds": ["src"], "reviews": ["docs"],
}
# Commands rather than stored fields: null is "not asked".
COMMANDS = {"attest", "label_ids", "lease_seconds", "status_follows_children", "budget_follows_default"}
# Refused with a sentence instead (app/schemas/user.py clean_name).
REFUSED = {"name": {"/api/users/me", "/api/agents/{agent_id}"}}
OWNER = "/api/projects/{project_id}/owners/{user_id}"
# Bodies whose only fields are required.
REQUIRED_ONLY = {
    "/api/issues/{issue_id}/comments/{comment_id}",
    "/api/documents/{document_id}/comments/{comment_id}",
    "/api/teams/{team_id}/members/{user_id}",
    "/api/push/preferences",
}


def _patch_bodies() -> dict[str, dict]:
    """Each PATCH route's body fields, from the OpenAPI document."""
    spec = app.openapi()
    bodies = {}
    for path, methods in spec["paths"].items():
        if "patch" in methods:
            ref = methods["patch"]["requestBody"]["content"]["application/json"]["schema"]["$ref"]
            bodies[path] = spec["components"]["schemas"][ref.rsplit("/", 1)[1]]
    return bodies


BODIES = _patch_bodies()
NEVER_EMPTY = {schema.__name__: schema.never_empty for schema in PartialUpdate.__subclasses__()}


def test_the_required_only_list_is_true():
    assert {path for path, body in BODIES.items() if set(body["properties"]) <= set(body.get("required", []))} == REQUIRED_ONLY


def test_the_never_empty_fields_are_the_columns_that_cannot_be_null():
    for schema in PartialUpdate.__subclasses__():
        model = {"AgentUpdate": "User"}.get(schema.__name__, schema.__name__.removesuffix("Update"))
        columns = getattr(oxyde_models, f"Oxyde{model}").model_fields
        required = {
            field for field in schema.model_fields
            if field in columns and type(None) not in typing.get_args(columns[field].annotation)
        }
        refused = {"name"} if schema.__name__ == "AgentUpdate" else set()
        assert required - refused == schema.never_empty, schema.__name__


@pytest.mark.parametrize("path", sorted(set(BODIES) - REQUIRED_ONLY))
async def test_null_clears_what_can_be_empty_and_leaves_the_rest(
    path, client, auth_headers, test_user, test_team, test_project, test_issue, test_sprint,
    test_document, test_label, make_ritual,
):
    agent = await client.post(f"/api/teams/{test_team.id}/agents", json={"name": "Robin"}, headers=auth_headers)
    group = await client.post(
        "/api/rituals/groups", params={"project_id": test_project.id}, json={"name": "group"}, headers=auth_headers,
    )
    ids = {
        "team_id": test_team.id, "project_id": test_project.id, "issue_id": test_issue.id,
        "sprint_id": test_sprint.id, "document_id": test_document.id, "label_id": test_label.id,
        "ritual_id": (await make_ritual("gate")).id, "group_id": group.json()["id"], "agent_id": agent.json()["id"],
        "user_id": test_user.id,
    }
    url = path.format(**ids)
    epic = await client.post(
        f"/api/projects/{test_project.id}/issues", json={"title": "Epic", "issue_type": "epic"},
        headers=auth_headers,
    )
    something = SOMETHING | {
        "assignee_id": test_user.id, "lead_id": test_user.id, "sprint_id": test_sprint.id,
        "project_id": test_project.id, "group_id": group.json()["id"],
        "parent_id": epic.json()["id"], "default_epic_id": epic.json()["id"],
        "never_ready_labels": [test_label.name],
        "avatar_url": "data:image/png;base64,iVBORw0KGgo=", "logo_url": "https://example.com/logo.png",
    }

    async def patch(body):
        return await client.patch(url, json=body, headers=auth_headers)

    if path == OWNER:
        # Made by its first PATCH, and refused once nothing is left in it.
        assert (await patch({"rule": "text", "builds": ["src"], "reviews": ["docs"]})).status_code == 200
    before = await patch({})
    assert before.status_code == 200, before.text
    before = before.json()
    for field in BODIES[path]["properties"]:
        never_empty = field in NEVER_EMPTY.get(BODIES[path]["title"], ())
        if not (never_empty or field in COMMANDS or path in REFUSED.get(field, ())):
            answer = await patch({field: something.get(field, "text")})
            assert answer.status_code == 200, (field, answer.text)
            assert answer.json()[field] not in (None, CLEARED.get(field)), field
        answer = await patch({field: None})
        if path in REFUSED.get(field, ()):
            assert answer.status_code == 422, field
            continue
        assert answer.status_code == 200, (field, answer.text)
        if field in COMMANDS:
            continue
        after = answer.json()[field]
        if never_empty:
            assert after == before[field] and after is not None, field
        else:
            assert after == CLEARED.get(field), field
        if path == OWNER:
            restored = await patch({field: something.get(field, "text")})
            assert restored.status_code == 200, (field, restored.text)
            assert restored.json()[field] == something.get(field, "text"), field


@pytest.mark.parametrize("field, value", [("rule", "text"), ("builds", ["src"]), ("reviews", ["docs"])])
async def test_an_owner_s_last_field_is_not_cleared(field, value, client, auth_headers, test_user, test_project):
    """The one null that is refused: an owner of nothing is deleted instead."""
    owners = f"/api/projects/{test_project.id}/owners"
    made = await client.patch(f"{owners}/{test_user.id}", json={field: value}, headers=auth_headers)
    refused = await client.patch(f"{owners}/{test_user.id}", json={field: None}, headers=auth_headers)
    assert refused.status_code == 422, refused.text
    assert (await client.get(owners, headers=auth_headers)).json() == [made.json()]


async def test_a_document_moved_out_of_its_sprint_s_project(
    client, auth_headers, test_team, test_project, test_sprint, test_document,
):
    """The web app's form sends both fields: the null must count."""
    url = f"/api/documents/{test_document.id}"
    first = await client.patch(
        url, json={"project_id": test_project.id, "sprint_id": test_sprint.id}, headers=auth_headers,
    )
    assert first.status_code == 200, first.text
    other = await client.post(
        f"/api/teams/{test_team.id}/projects", json={"name": "Other", "key": "OTH"}, headers=auth_headers,
    )
    kept = await client.patch(url, json={"project_id": other.json()["id"]}, headers=auth_headers)
    assert kept.status_code == 400
    moved = await client.patch(url, json={"project_id": other.json()["id"], "sprint_id": None}, headers=auth_headers)
    assert moved.status_code == 200, moved.text
    assert (moved.json()["project_id"], moved.json()["sprint_id"]) == (other.json()["id"], None)
