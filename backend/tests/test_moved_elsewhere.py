"""Redirects and the freeze left on the source after a migration (CHT-2115)."""
from __future__ import annotations

import importlib.util
import pathlib

import pytest
from oxyde import execute_raw

from app.services.attachment_service import default_root
from app.utils.security import create_access_token
from tests.bundle_fixture import build_rich_team


def _h(user_id):
    return {"Authorization": f"Bearer {create_access_token(data={'sub': user_id})}"}


async def _mark_app(client, rich, **body):
    return await client.post(f"/api/projects/{rich.project_ids['APP']}/moved",
                             json={"target_url": "https://new.example/", "key_map": {"APP": "APP2"}, **body},
                             headers=_h(rich.user_ids["alice"]))


async def _mark_team(client, rich):
    r = await client.post(f"/api/teams/{rich.team_id}/moved", json={"target_url": "https://new.example"},
                          headers=_h(rich.user_ids["alice"]))
    assert r.status_code == 201, r.text
    return r


def _moved(r):
    assert r.status_code == 410, r.text
    assert r.json()["detail"]["error_code"] == "moved_elsewhere"
    return r.json()["detail"]


# --------------------------------------------------------------------------
# Issues point onward; the rest stays readable


@pytest.mark.asyncio
async def test_an_issue_points_to_the_new_instance(db, client):
    rich = await build_rich_team(default_root())
    r = await _mark_app(client, rich)
    assert r.status_code == 201, r.text
    assert r.json()["target_url"] == "https://new.example"
    assert r.json()["key_map"] == {"APP": "APP2"}
    bob = _h(rich.user_ids["bob"])
    for url in (f"/api/issues/{rich.issue_ids['APP-3']}", "/api/issues/identifier/APP-3"):
        d = _moved(await client.get(url, headers=bob))
        assert d["moved_to"] == {"instance": "https://new.example", "project_key": "APP2",
                                 "identifier": "APP2-3", "url": "https://new.example/issue/APP2-3"}
        assert "read-only here" in d["message"]


@pytest.mark.asyncio
async def test_a_moved_project_stays_readable(db, client):
    """Read-only, not gone: the project, its issue lists and its sprints
    answer as before (review M7, I4)."""
    rich = await build_rich_team(default_root())
    await _mark_app(client, rich)
    bob = _h(rich.user_ids["bob"])
    for url in (f"/api/projects/{rich.project_ids['APP']}",
                f"/api/issues?project_id={rich.project_ids['APP']}",
                f"/api/sprints?project_id={rich.project_ids['APP']}",
                f"/api/teams/{rich.team_id}"):
        r = await client.get(url, headers=bob)
        assert r.status_code == 200, (url, r.text)


@pytest.mark.asyncio
async def test_the_mark_is_no_oracle(db, client):
    rich = await build_rich_team(default_root())
    await _mark_app(client, rich)
    stranger = _h(rich.user_ids["stranger"])
    hidden = await client.get("/api/issues/identifier/APP-3", headers=stranger)
    missing = await client.get("/api/issues/identifier/APP-999", headers=stranger)
    assert hidden.status_code == missing.status_code == 404 and hidden.json() == missing.json()


# --------------------------------------------------------------------------
# Every write is refused, whatever the path (review C1, I1, I2, I3)


@pytest.mark.asyncio
async def test_writes_to_a_moved_project_are_refused_on_every_path(db, client):
    rich = await build_rich_team(default_root())
    await _mark_app(client, rich)
    alice = _h(rich.user_ids["alice"])
    app_issue = rich.issue_ids["APP-3"]
    before = (await execute_raw("SELECT title, priority FROM issues WHERE id = ?", [app_issue]))[0]
    # C1: the batch update, which loads no issue through a loader.
    _moved(await client.post("/api/issues/batch-update", json={"issue_ids": [app_issue], "priority": "urgent"},
                             headers=alice))
    _moved(await client.patch(f"/api/issues/{app_issue}", json={"title": "x"}, headers=alice))
    _moved(await client.post(f"/api/projects/{rich.project_ids['APP']}/issues", json={"title": "new"},
                             headers=alice))
    _moved(await client.patch(f"/api/projects/{rich.project_ids['APP']}", json={"name": "Renamed"}, headers=alice))
    # I2: a template applied to the moved project.
    import json as _json
    import uuid
    tpl = str(uuid.uuid4())
    body = {"version": 1, "sections": {"rituals": [{"name": "new-gate", "prompt": "Done?",
                                                    "trigger": "ticket_close"}]}}
    await execute_raw("INSERT INTO templates (id, team_id, name, body, created_at, updated_at) "
                      "VALUES (?, ?, 'gated', ?, '2026-01-01', '2026-01-01')", [tpl, rich.team_id, _json.dumps(body)])
    _moved(await client.post(f"/api/templates/{tpl}/apply", json={"project_id": rich.project_ids["APP"]},
                             headers=alice))
    # I3: deleting a team label the moved project's issues carry.
    bug = (await execute_raw("SELECT id FROM labels WHERE name = 'bug'"))[0]["id"]
    _moved(await client.delete(f"/api/labels/{bug}", headers=alice))
    after = (await execute_raw("SELECT title, priority FROM issues WHERE id = ?", [app_issue]))[0]
    assert after == before
    assert (await execute_raw("SELECT COUNT(*) AS n FROM issue_labels WHERE issue_id = ?", [app_issue]))[0]["n"] == 1
    # Another project of the team is unaffected.
    r = await client.patch(f"/api/issues/{rich.issue_ids['OPS-1']}", json={"title": "fine"}, headers=alice)
    assert r.status_code == 200, r.text


@pytest.mark.asyncio
async def test_team_writes_are_refused_under_a_team_mark(db, client):
    """I1: team-keyed writes, which load no project row."""
    rich = await build_rich_team(default_root())
    await _mark_team(client, rich)
    alice = _h(rich.user_ids["alice"])
    t = rich.team_id
    _moved(await client.post(f"/api/teams/{t}/projects", json={"name": "P", "key": "NEWP"}, headers=alice))
    _moved(await client.post(f"/api/teams/{t}/labels", json={"name": "fresh"}, headers=alice))
    unused = (await execute_raw("SELECT id FROM labels WHERE name = 'unused'"))[0]["id"]
    _moved(await client.patch(f"/api/labels/{unused}", json={"name": "renamed"}, headers=alice))
    _moved(await client.post(f"/api/teams/{t}/documents", json={"title": "D"}, headers=alice))
    tpl = (await execute_raw("SELECT id FROM templates LIMIT 1"))[0]["id"]
    _moved(await client.delete(f"/api/templates/{tpl}", headers=alice))
    _moved(await client.post(f"/api/teams/{t}/invitations", json={"email": "new@example.com"}, headers=alice))
    _moved(await client.patch(f"/api/issues/{rich.issue_ids['OPS-1']}", json={"title": "x"}, headers=alice))


@pytest.mark.asyncio
async def test_clearing_a_user_reference_is_the_one_update_allowed(db, client):
    """Deleting an account nulls its authorship (ON DELETE SET NULL); that
    alone may change a frozen row, and nothing else may ride along."""
    rich = await build_rich_team(default_root())
    await _mark_app(client, rich)
    cid = (await execute_raw("SELECT id FROM issue_comments WHERE content = 'Thanks'"))[0]["id"]
    await execute_raw("UPDATE issue_comments SET author_id = NULL WHERE id = ?", [cid])
    with pytest.raises(Exception, match="moved_elsewhere"):
        await execute_raw("UPDATE issue_comments SET author_id = NULL, content = 'x' WHERE id = ?", [cid])
    with pytest.raises(Exception, match="moved_elsewhere"):
        await execute_raw("UPDATE issue_comments SET content = 'x' WHERE id = ?", [cid])


@pytest.mark.asyncio
async def test_bookkeeping_reads_do_not_fail_on_a_frozen_project(db, client):
    """An expired lease and a missing sprint are left as they are; the
    read answers."""
    rich = await build_rich_team(default_root())
    await execute_raw("UPDATE issues SET status = 'IN_PROGRESS', lease_expires_at = '2000-01-01 00:00:00' "
                      "WHERE id = ?", [rich.issue_ids["APP-5"]])
    await execute_raw("DELETE FROM sprints WHERE project_id = ? AND status = 'PLANNED'", [rich.project_ids["APP"]])
    await _mark_app(client, rich)
    alice = _h(rich.user_ids["alice"])
    r = await client.get(f"/api/issues?project_id={rich.project_ids['APP']}", headers=alice)
    assert r.status_code == 200, r.text
    r = await client.get(f"/api/sprints/current?project_id={rich.project_ids['APP']}", headers=alice)
    assert r.status_code in (200, 404), r.text
    status = (await execute_raw("SELECT status FROM issues WHERE id = ?", [rich.issue_ids["APP-5"]]))[0]["status"]
    assert status == "IN_PROGRESS"


# --------------------------------------------------------------------------
# Undo, delete (finalize), state


@pytest.mark.asyncio
async def test_undo_and_the_mark_state(db, client):
    rich = await build_rich_team(default_root())
    alice = _h(rich.user_ids["alice"])
    pid = rich.project_ids["APP"]
    r = await client.get(f"/api/projects/{pid}/moved", headers=alice)
    assert r.status_code == 404 and r.json()["detail"]["error_code"] == "not_moved"
    await _mark_app(client, rich)
    r = await client.get(f"/api/projects/{pid}/moved", headers=alice)
    assert r.status_code == 200 and r.json()["target_url"] == "https://new.example"
    again = await _mark_app(client, rich)
    assert again.status_code == 400 and again.json()["detail"]["error_code"] == "move_refused"
    r = await client.delete(f"/api/projects/{pid}/moved", headers=alice)
    assert r.status_code == 200 and r.json()["moved"] is False
    assert (await client.get(f"/api/issues/{rich.issue_ids['APP-3']}", headers=alice)).status_code == 200
    assert (await client.patch(f"/api/issues/{rich.issue_ids['APP-3']}", json={"title": "ok"},
                               headers=alice)).status_code == 200


@pytest.mark.asyncio
async def test_a_project_mark_under_a_team_mark_is_refused(db, client):
    """M2: one mark at a time over a project."""
    rich = await build_rich_team(default_root())
    await _mark_team(client, rich)
    r = await _mark_app(client, rich)
    assert r.status_code == 400 and "team" in r.json()["detail"]["message"]
    # The project alone can't be unmarked either; the answer says why.
    r = await client.delete(f"/api/projects/{rich.project_ids['APP']}/moved", headers=_h(rich.user_ids["alice"]))
    assert r.status_code == 409 and r.json()["detail"]["error_code"] == "team_moved"


@pytest.mark.asyncio
async def test_deleting_a_moved_project_keeps_its_redirects(db, client):
    """I7: deletion finalizes the mark; old identifiers still redirect for
    members of the team, and 404 for anyone else."""
    rich = await build_rich_team(default_root())
    await _mark_app(client, rich)
    alice = _h(rich.user_ids["alice"])
    r = await client.get(f"/api/projects/{rich.project_ids['APP']}/export", headers=alice)
    assert r.status_code == 200
    r = await client.delete(f"/api/projects/{rich.project_ids['APP']}", headers=alice)
    assert r.status_code == 204, r.text
    d = _moved(await client.get("/api/issues/identifier/APP-3", headers=_h(rich.user_ids["bob"])))
    assert d["moved_to"]["identifier"] == "APP2-3"
    r = await client.get("/api/issues/identifier/APP-3", headers=_h(rich.user_ids["stranger"]))
    assert r.status_code == 404


@pytest.mark.asyncio
async def test_deleting_a_moved_team(db, client):
    rich = await build_rich_team(default_root())
    await _mark_team(client, rich)
    r = await client.delete(f"/api/teams/{rich.team_id}", headers=_h(rich.user_ids["alice"]))
    assert r.status_code == 204, r.text
    # Its memberships are gone with it; who was in it still may follow.
    d = _moved(await client.get("/api/issues/identifier/APP-3", headers=_h(rich.user_ids["bob"])))
    assert d["moved_to"]["identifier"] == "APP-3"
    r = await client.get("/api/issues/identifier/APP-3", headers=_h(rich.user_ids["stranger"]))
    assert r.status_code == 404


# --------------------------------------------------------------------------
# Who, and where to


@pytest.mark.asyncio
async def test_who_may_mark(db, client):
    rich = await build_rich_team(default_root())
    body = {"target_url": "https://new.example"}
    for who in ("bob", "bot"):
        r = await client.post(f"/api/projects/{rich.project_ids['APP']}/moved", json=body,
                              headers=_h(rich.user_ids[who]))
        assert r.status_code == 403 and r.json()["detail"]["error_code"] == "move_admin_only"
    r = await client.post(f"/api/projects/{rich.project_ids['APP']}/moved", json=body,
                          headers=_h(rich.user_ids["stranger"]))
    assert r.status_code == 404


@pytest.mark.asyncio
@pytest.mark.parametrize("target", [
    "http://x.example", "ftp://x.example", "not a url", "https://x.example/?a=1", "javascript:alert(1)",
    "https://user:pass@evil.example", "https://evil.example\\@good.example", "https://x.example/a b",
    "https://x.example/'\"", "//x.example", "https://", "data:text/html,hi",
])
async def test_the_target_must_be_another_instances_https_address(db, client, target):
    """I5, I6: the web app sends members' browsers there."""
    rich = await build_rich_team(default_root())
    r = await client.post(f"/api/projects/{rich.project_ids['APP']}/moved", json={"target_url": target},
                          headers=_h(rich.user_ids["alice"]))
    assert r.status_code in (400, 422) and (r.status_code == 422 or r.json()["detail"]["error_code"] == "move_refused")


@pytest.mark.asyncio
async def test_this_instance_is_not_a_target(db, client, monkeypatch):
    from app.config import get_settings
    rich = await build_rich_team(default_root())
    monkeypatch.setattr(get_settings(), "app_base_url", "https://chaotic.example.com")
    r = await client.post(f"/api/projects/{rich.project_ids['APP']}/moved",
                          json={"target_url": "https://CHAOTIC.example.com/"}, headers=_h(rich.user_ids["alice"]))
    assert r.status_code == 400 and "this instance" in r.json()["detail"]["message"]


@pytest.mark.asyncio
@pytest.mark.parametrize("key_map", [{"APP": "../evil"}, {"APP": "ＯＰＳ２"}, {"A" * 100000: "APP2"},
                                     {"NOPE": "APP2"}])
async def test_bad_key_maps_are_refused(db, client, key_map):
    """M1."""
    rich = await build_rich_team(default_root())
    r = await client.post(f"/api/projects/{rich.project_ids['APP']}/moved",
                          json={"target_url": "https://x.example", "key_map": key_map},
                          headers=_h(rich.user_ids["alice"]))
    assert r.status_code == 400


# --------------------------------------------------------------------------
# MCP


@pytest.mark.asyncio
async def test_mcp_tools_return_the_redirect_and_the_refusal(db, client):
    import json
    from app.mcp_server import context, tools
    from app.oxyde_models.user import OxydeUser
    from tests.mcp_principal import api_key_principal
    rich = await build_rich_team(default_root())
    await _mark_app(client, rich)
    bob = await OxydeUser.objects.get(id=rich.user_ids["bob"])
    token = context.current_mcp_principal.set(api_key_principal(bob))
    try:
        viewed = await tools.issue_view("APP-3")
        created = await tools.issue_create(title="x", project="APP")
    finally:
        context.current_mcp_principal.reset(token)
    for result in (viewed, created):
        payload = result if isinstance(result, dict) else json.loads(result)
        err = payload.get("error", payload)
        assert err["error_code"] == "moved_elsewhere"
    view = viewed if isinstance(viewed, dict) else json.loads(viewed)
    assert view.get("error", view)["moved_to"]["identifier"] == "APP2-3"


# --------------------------------------------------------------------------
# The triggers keep up with the schema


def test_the_freeze_lists_every_column_of_its_tables():
    """Migration 0053 names each frozen table's columns (the UPDATE rule
    compares them). A column added since needs a migration re-creating the
    triggers; this fails until then."""
    path = pathlib.Path(__file__).resolve().parents[1] / "migrations" / "0053_freeze_moved_scopes.py"
    spec = importlib.util.spec_from_file_location("m0053", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod  # checked against a live schema below


@pytest.mark.asyncio
async def test_frozen_tables_columns_match_the_schema(db):
    mod = test_the_freeze_lists_every_column_of_its_tables()
    for table, (_cond, columns, user_refs, _ops) in mod.TABLES.items():
        actual = [r["name"] for r in await execute_raw(f'PRAGMA table_info("{table}")')]
        assert sorted(actual) == sorted(columns), table
        assert set(user_refs) <= set(columns)
    triggers = {r["name"] for r in await execute_raw("SELECT name FROM sqlite_master WHERE type = 'trigger'")}
    assert {name for name, _ in mod.trigger_sql()} <= triggers
