"""Redirects left on the source after a migration (CHT-2115)."""
from __future__ import annotations

import pytest

from app.services.attachment_service import default_root
from app.utils.security import create_access_token
from tests.bundle_fixture import build_rich_team


def _h(user_id):
    return {"Authorization": f"Bearer {create_access_token(data={'sub': user_id})}"}


async def _mark_app(client, rich, **body):
    return await client.post(f"/api/projects/{rich.project_ids['APP']}/moved",
                             json={"target_url": "https://new.example/", "key_map": {"APP": "APP2"}, **body},
                             headers=_h(rich.user_ids["alice"]))


@pytest.mark.asyncio
async def test_a_moved_projects_issues_point_to_the_new_instance(db, client):
    rich = await build_rich_team(default_root())
    resp = await _mark_app(client, rich)
    assert resp.status_code == 201, resp.text
    assert resp.json()["target_url"] == "https://new.example"
    bob = _h(rich.user_ids["bob"])
    for url in (f"/api/issues/{rich.issue_ids['APP-3']}", "/api/issues/identifier/APP-3"):
        r = await client.get(url, headers=bob)
        assert r.status_code == 410, r.text
        d = r.json()["detail"]
        assert d["error_code"] == "moved_elsewhere"
        assert d["moved_to"] == {"instance": "https://new.example", "project_key": "APP2",
                                 "identifier": "APP2-3", "url": "https://new.example/issue/APP2-3"}
        assert "read-only here" in d["message"]
    # Writes are refused the same way.
    r = await client.patch(f"/api/issues/{rich.issue_ids['APP-3']}", json={"title": "x"}, headers=bob)
    assert r.status_code == 410 and r.json()["detail"]["error_code"] == "moved_elsewhere"
    r = await client.post(f"/api/issues/{rich.issue_ids['APP-3']}/comments", json={"content": "x"}, headers=bob)
    assert r.status_code == 410
    # The project itself, and creating an issue in it.
    r = await client.get(f"/api/projects/{rich.project_ids['APP']}", headers=bob)
    assert r.status_code == 410 and r.json()["detail"]["moved_to"]["project_key"] == "APP2"
    # Another project of the team is unaffected.
    r = await client.get(f"/api/issues/{rich.issue_ids['OPS-1']}", headers=bob)
    assert r.status_code == 200


@pytest.mark.asyncio
async def test_the_mark_is_no_oracle(db, client):
    """A caller who cannot see the issue still gets its 404."""
    rich = await build_rich_team(default_root())
    await _mark_app(client, rich)
    stranger = _h(rich.user_ids["stranger"])
    hidden = await client.get("/api/issues/identifier/APP-3", headers=stranger)
    missing = await client.get("/api/issues/identifier/APP-999", headers=stranger)
    assert hidden.status_code == missing.status_code == 404 and hidden.json() == missing.json()


@pytest.mark.asyncio
async def test_undo_lifts_it_and_delete_stays_possible(db, client):
    rich = await build_rich_team(default_root())
    await _mark_app(client, rich)
    alice = _h(rich.user_ids["alice"])
    again = await _mark_app(client, rich)
    assert again.status_code == 400 and again.json()["detail"]["error_code"] == "move_refused"
    r = await client.delete(f"/api/projects/{rich.project_ids['APP']}/moved", headers=alice)
    assert r.status_code == 200 and r.json()["moved"] is False
    assert (await client.get(f"/api/issues/{rich.issue_ids['APP-3']}", headers=alice)).status_code == 200
    r = await client.delete(f"/api/projects/{rich.project_ids['APP']}/moved", headers=alice)
    assert r.status_code == 404 and r.json()["detail"]["error_code"] == "not_moved"
    # Marked again, it can still be exported and deleted.
    await _mark_app(client, rich)
    r = await client.get(f"/api/projects/{rich.project_ids['APP']}/export", headers=alice)
    assert r.status_code == 200
    r = await client.delete(f"/api/projects/{rich.project_ids['APP']}", headers=alice)
    assert r.status_code == 204, r.text


@pytest.mark.asyncio
async def test_a_moved_team_covers_its_projects_documents_and_itself(db, client):
    from app.oxyde_models.document import OxydeDocument
    rich = await build_rich_team(default_root())
    alice = _h(rich.user_ids["alice"])
    r = await client.post(f"/api/teams/{rich.team_id}/moved", json={"target_url": "https://new.example"},
                          headers=alice)
    assert r.status_code == 201, r.text
    r = await client.get(f"/api/issues/{rich.issue_ids['OPS-1']}", headers=alice)
    assert r.status_code == 410 and r.json()["detail"]["moved_to"]["identifier"] == "OPS-1"
    handbook = await OxydeDocument.objects.filter(title="Team handbook").first()
    r = await client.get(f"/api/documents/{handbook.id}", headers=alice)
    assert r.status_code == 410
    r = await client.get(f"/api/teams/{rich.team_id}", headers=alice)
    assert r.status_code == 410 and r.json()["detail"]["moved_to"]["url"] == "https://new.example/"
    r = await client.delete(f"/api/teams/{rich.team_id}/moved", headers=alice)
    assert r.status_code == 200
    assert (await client.get(f"/api/teams/{rich.team_id}", headers=alice)).status_code == 200


@pytest.mark.asyncio
async def test_who_may_mark(db, client):
    rich = await build_rich_team(default_root())
    body = {"target_url": "https://new.example"}
    for who in ("bob", "bot"):  # a member who is not an admin; an agent
        r = await client.post(f"/api/projects/{rich.project_ids['APP']}/moved", json=body,
                              headers=_h(rich.user_ids[who]))
        assert r.status_code == 403 and r.json()["detail"]["error_code"] == "move_admin_only"
    r = await client.post(f"/api/projects/{rich.project_ids['APP']}/moved", json=body,
                          headers=_h(rich.user_ids["stranger"]))
    assert r.status_code == 404


@pytest.mark.asyncio
@pytest.mark.parametrize("target", ["ftp://x.example", "not a url", "https://x.example/?a=1", "javascript:alert(1)"])
async def test_the_target_must_be_an_instance_address(db, client, target):
    rich = await build_rich_team(default_root())
    r = await client.post(f"/api/projects/{rich.project_ids['APP']}/moved", json={"target_url": target},
                          headers=_h(rich.user_ids["alice"]))
    assert r.status_code == 400 and r.json()["detail"]["error_code"] == "move_refused"


@pytest.mark.asyncio
async def test_bad_key_maps_are_refused(db, client):
    rich = await build_rich_team(default_root())
    r = await client.post(f"/api/projects/{rich.project_ids['APP']}/moved",
                          json={"target_url": "https://x.example", "key_map": {"APP": "../evil"}},
                          headers=_h(rich.user_ids["alice"]))
    assert r.status_code == 400


@pytest.mark.asyncio
async def test_mcp_tools_return_the_redirect(db, client):
    """The MCP error envelope keeps the structure: a client sees
    moved_elsewhere and where it went."""
    import json
    from app.mcp_server import context, tools
    from app.oxyde_models.user import OxydeUser
    from tests.mcp_principal import api_key_principal
    rich = await build_rich_team(default_root())
    await _mark_app(client, rich)
    bob = await OxydeUser.objects.get(id=rich.user_ids["bob"])
    token = context.current_mcp_principal.set(api_key_principal(bob))
    try:
        result = await tools.issue_view("APP-3")
    finally:
        context.current_mcp_principal.reset(token)
    payload = result if isinstance(result, dict) else json.loads(result)
    err = payload.get("error", payload)
    assert err["error_code"] == "moved_elsewhere"
    assert err["moved_to"]["identifier"] == "APP2-3"
