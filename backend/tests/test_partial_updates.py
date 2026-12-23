"""What a null in a PATCH body does (CHT-2474; app/schemas/partial.py).

One answer on every PATCH route: null clears a field that can be empty,
and leaves one that can't. A new PATCH route, or a new field on one,
fails here until it answers the same way.
"""
import pytest

from app.main import app
from app.schemas.partial import PartialUpdate

# What a field reads as once cleared, where that isn't null.
CLEARED = {"never_ready_labels": []}
# Commands rather than stored fields: null is "not asked".
COMMANDS = {"label_ids", "lease_seconds", "status_follows_children", "budget_follows_default"}
# Refused with a sentence instead (app/schemas/user.py clean_name).
REFUSED = {"name": {"/api/users/me", "/api/agents/{agent_id}"}}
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
    }
    url = path.format(**ids)

    async def patch(body):
        return await client.patch(url, json=body, headers=auth_headers)

    before = await patch({})
    assert before.status_code == 200, before.text
    before = before.json()
    for field in BODIES[path]["properties"]:
        answer = await patch({field: None})
        if path in REFUSED.get(field, ()):
            assert answer.status_code == 422, field
            continue
        assert answer.status_code == 200, (field, answer.text)
        if field in COMMANDS:
            continue
        after = answer.json()[field]
        if field in NEVER_EMPTY.get(BODIES[path]["title"], ()):
            assert after == before[field] and after is not None, field
        else:
            assert after == CLEARED.get(field), field

