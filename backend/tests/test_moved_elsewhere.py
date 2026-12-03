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


async def _mark_team(client, rich, expect=201):
    r = await client.post(f"/api/teams/{rich.team_id}/moved", json={"target_url": "https://new.example"},
                          headers=_h(rich.user_ids["alice"]))
    assert r.status_code == expect, r.text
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
    # Labels are the team's: a project mark leaves them to it (round 2, I1;
    # test_a_project_mark_leaves_the_rest_of_the_team_working).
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
    bug = (await execute_raw("SELECT id FROM labels WHERE name = 'bug'"))[0]["id"]
    _moved(await client.delete(f"/api/labels/{bug}", headers=alice))
    _moved(await client.post(f"/api/teams/{t}/documents", json={"title": "D"}, headers=alice))
    tpl = (await execute_raw("SELECT id FROM templates LIMIT 1"))[0]["id"]
    _moved(await client.delete(f"/api/templates/{tpl}", headers=alice))
    _moved(await client.post(f"/api/teams/{t}/invitations", json={"email": "new@example.com"}, headers=alice))
    _moved(await client.patch(f"/api/issues/{rich.issue_ids['OPS-1']}", json={"title": "x"}, headers=alice))


@pytest.mark.asyncio
async def test_clearing_a_user_reference_is_the_one_update_allowed(db, client):
    """Deleting an account nulls its references (ON DELETE SET NULL); that
    alone may change a frozen row: not a hand-written clear of a reference
    to a row that still exists (round 3, M4), and nothing may ride along."""
    rich = await build_rich_team(default_root())
    await _mark_app(client, rich)
    cid = (await execute_raw("SELECT id FROM issue_comments WHERE content = 'Thanks'"))[0]["id"]
    for sql in ("UPDATE issue_comments SET author_id = NULL WHERE id = ?",
                "UPDATE issue_comments SET author_id = NULL, content = 'x' WHERE id = ?",
                "UPDATE issue_comments SET content = 'x' WHERE id = ?"):
        with pytest.raises(Exception, match="moved_elsewhere"):
            await execute_raw(sql, [cid])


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
    "https://x.example:99999", "https://x.example:abc", "https://x.example/%0d%0a", "https://x.example/issue/../..",
    "https://127.0.0.1", "https://[::1]", "https://[::1", "https://\u0430pple.com", "https://localhost",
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


def _migration():
    """Migration 0053, which names each frozen table, its columns (the
    UPDATE rule compares them) and its ON DELETE SET NULL columns."""
    path = pathlib.Path(__file__).resolve().parents[1] / "migrations" / "0053_freeze_moved_scopes.py"
    spec = importlib.util.spec_from_file_location("m0053", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


# Tables that hold no project's or team's data, so a mark does not
# freeze them. A new table must go in TABLES (a migration re-creating the
# triggers) or here, with its reason.
NOT_PROJECT_DATA = {
    "users": "accounts (a new agent scoped to a moved project or team is refused by its own trigger)",
    "api_keys": "credentials", "auth_tokens": "credentials", "holder_sessions": "credentials",
    "oauth_clients": "credentials", "oauth_authorization_requests": "credentials",
    "email_verification_codes": "accounts", "user_avatars": "accounts",
    "push_devices": "a person's devices", "push_preferences": "a person's settings",
    "inbox_entries": "a person's inbox", "idempotency_records": "request bookkeeping",
    "revocation_events": "audit log", "team_activities": "audit log of membership",
    "ticket_limbo": "claim/close intents; the issues they would change are frozen",
    "ticket_limbo_blockers": "claim/close intents",
    "imports": "the record of imports into this instance",
    "migrated_scopes": "the marks themselves",
    "oxyde_migrations": "the migration record",
}


@pytest.mark.asyncio
async def test_every_table_is_frozen_or_listed_as_not_project_data(db):
    """I3: a table added later must be classified, so project data
    cannot go unfrozen silently."""
    mod = _migration()
    tables = {r["name"] for r in await execute_raw(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")}
    assert not set(mod.TABLES) & set(NOT_PROJECT_DATA)
    assert tables == set(mod.TABLES) | set(NOT_PROJECT_DATA), tables ^ (set(mod.TABLES) | set(NOT_PROJECT_DATA))


@pytest.mark.asyncio
async def test_frozen_tables_columns_match_the_schema(db):
    """A column added since needs a migration re-creating the triggers;
    and every ON DELETE SET NULL column (C2) may be cleared, or deleting
    what it points to (an account, an issue elsewhere) fails."""
    mod = _migration()
    for table, (_cond, columns, set_null, _ops) in mod.TABLES.items():
        actual = [r["name"] for r in await execute_raw(f'PRAGMA table_info("{table}")')]
        assert sorted(actual) == sorted(columns), table
        fks = await execute_raw(f'PRAGMA foreign_key_list("{table}")')
        set_null_fks = {r["from"]: r["table"] for r in fks if r["on_delete"] == "SET NULL"}
        assert sorted(set_null) == sorted(set_null_fks), table
        for col, parent in set_null_fks.items():
            assert mod.SET_NULL_PARENT.get(col, "users") == parent, (table, col)
    triggers = {r["name"] for r in await execute_raw("SELECT name FROM sqlite_master WHERE type = 'trigger'")}
    assert {name for name, _ in mod.trigger_sql()} <= triggers


# --------------------------------------------------------------------------
# Round 2 of the review


async def _issue_count(project_id):
    return (await execute_raw("SELECT issue_count FROM projects WHERE id = ?", [project_id]))[0]["issue_count"]


@pytest.mark.asyncio
async def test_old_identifiers_answer_alike_whatever_another_team_has(db, client):
    """C1, M1, M6: after the moved project is deleted, a member gets the
    redirect for every number it had reached, whether or not another team
    now has an issue so named; anything else answers as it would anyway."""
    from app.oxyde_models.issue import OxydeIssue
    from app.oxyde_models.project import OxydeProject
    from app.oxyde_models.team import OxydeTeamMember

    rich = await build_rich_team(default_root())
    await _mark_app(client, rich)
    alice, bob, stranger = (_h(rich.user_ids[u]) for u in ("alice", "bob", "stranger"))
    assert await _issue_count(rich.project_ids["APP"]) == 5
    assert (await client.delete(f"/api/projects/{rich.project_ids['APP']}", headers=alice)).status_code == 204

    other_team = (await OxydeTeamMember.objects.filter(user_id=rich.user_ids["stranger"]).first()).team_id
    theirs = await OxydeProject.objects.create(team_id=other_team, name="Theirs", key="APP", issue_count=1)
    await OxydeIssue.objects.create(project_id=theirs.id, identifier="APP-1", number=1, title="Theirs",
                                    creator_id=rich.user_ids["stranger"])
    for ident in ("APP-1", "APP-2", "APP-5", "app-01"):
        d = _moved(await client.get(f"/api/issues/identifier/{ident}", headers=bob))
        assert d["moved_to"]["identifier"] == f"APP2-{int(ident.split('-')[1])}"
        assert d["moved_to"]["url"] == f"https://new.example/issue/APP2-{int(ident.split('-')[1])}"
    for ident in ("APP-6", "APP-1%3FNEXT=X", "APP-0"):
        assert (await client.get(f"/api/issues/identifier/{ident}", headers=bob)).status_code == 404, ident
    assert (await client.get("/api/issues/identifier/APP-1", headers=stranger)).status_code == 200
    assert (await client.get("/api/issues/identifier/APP-2", headers=stranger)).status_code == 404

    # The same team makes a new APP: its issues are its own, the rest
    # redirect. (Identifiers are unique across the instance.)
    await execute_raw("DELETE FROM issues WHERE project_id = ?", [theirs.id])
    mine = await OxydeProject.objects.create(team_id=rich.team_id, name="App again", key="APP", issue_count=1)
    await OxydeIssue.objects.create(project_id=mine.id, identifier="APP-1", number=1, title="New",
                                    creator_id=rich.user_ids["alice"])
    r = await client.get("/api/issues/identifier/APP-1", headers=bob)
    assert r.status_code == 200 and r.json()["title"] == "New"
    _moved(await client.get("/api/issues/identifier/APP-3", headers=bob))


@pytest.mark.asyncio
async def test_an_assignee_or_lead_can_delete_their_account(db, client):
    """C2: an account that is only the assignee and lead of moved rows
    goes; its references are cleared, nothing else changes."""
    from app.oxyde_models.team import OxydeTeamMember
    from app.oxyde_models.user import OxydeUser
    from app.enums import TeamRole

    rich = await build_rich_team(default_root())
    carol = await OxydeUser.objects.create(email="carol@example.com", name="Carol", hashed_password="!")
    await OxydeTeamMember.objects.create(team_id=rich.team_id, user_id=carol.id, role=TeamRole.MEMBER)
    await execute_raw("UPDATE issues SET assignee_id = ? WHERE id = ?", [carol.id, rich.issue_ids["APP-5"]])
    await execute_raw("UPDATE projects SET lead_id = ? WHERE id = ?", [carol.id, rich.project_ids["APP"]])
    await _mark_app(client, rich)
    r = await client.delete("/api/users/me", headers=_h(carol.id))
    assert r.status_code in (200, 204), r.text
    row = (await execute_raw("SELECT assignee_id, title FROM issues WHERE id = ?", [rich.issue_ids["APP-5"]]))[0]
    assert row["assignee_id"] is None and row["title"] == "Gap in numbering"
    assert (await execute_raw("SELECT lead_id FROM projects WHERE id = ?",
                              [rich.project_ids["APP"]]))[0]["lead_id"] is None
    with pytest.raises(Exception, match="moved_elsewhere"):
        await execute_raw("UPDATE issues SET assignee_id = ? WHERE id = ?",
                          [rich.user_ids["alice"], rich.issue_ids["APP-5"]])


@pytest.mark.asyncio
async def test_an_agent_cannot_be_rescoped_into_a_moved_project(db, client):
    """Round 3, M3."""
    rich = await build_rich_team(default_root())
    await _mark_app(client, rich)
    with pytest.raises(Exception, match="moved_elsewhere"):
        await execute_raw("UPDATE users SET agent_project_id = ? WHERE id = ?",
                          [rich.project_ids["APP"], rich.user_ids["bot"]])
    await execute_raw("UPDATE users SET name = 'Ziggy II' WHERE id = ?", [rich.user_ids["bot"]])


@pytest.mark.asyncio
async def test_a_label_a_moved_issue_carries_is_not_deleted(db, client):
    """Round 3, I1: renamed, yes; deleted (which would take it off the
    moved issues), no. A label no moved row carries goes as usual."""
    rich = await build_rich_team(default_root())
    await _mark_app(client, rich)
    alice = _h(rich.user_ids["alice"])
    bug = (await execute_raw("SELECT id FROM labels WHERE name = 'bug'"))[0]["id"]
    unused = (await execute_raw("SELECT id FROM labels WHERE name = 'unused'"))[0]["id"]
    assert (await client.patch(f"/api/labels/{bug}", headers=alice, json={"name": "defect"})).status_code == 200
    r = await client.delete(f"/api/labels/{bug}", headers=alice)
    assert r.status_code == 409 and r.json()["detail"]["error_code"] == "label_on_moved_project", r.text
    assert (await client.delete(f"/api/labels/{unused}", headers=alice)).status_code == 204


@pytest.mark.asyncio
async def test_an_alias_redirects_after_the_project_is_deleted(db, client):
    """Round 3, M1: OPS-9 became APP-5; it still points onward."""
    rich = await build_rich_team(default_root())
    await _mark_app(client, rich)
    alice, bob = _h(rich.user_ids["alice"]), _h(rich.user_ids["bob"])
    assert (await client.delete(f"/api/projects/{rich.project_ids['APP']}", headers=alice)).status_code == 204
    d = _moved(await client.get("/api/issues/identifier/OPS-9", headers=bob))
    assert d["moved_to"]["identifier"] == "APP2-5"
    assert (await client.get("/api/issues/identifier/OPS-8", headers=bob)).status_code == 404


@pytest.mark.asyncio
async def test_a_project_mark_leaves_the_rest_of_the_team_working(db, client):
    """I1: the team's labels, and other projects' issues linked to the
    moved one, can still change; the moved issues' own links cannot."""
    from app.oxyde_models.label import OxydeLabel

    import uuid

    rich = await build_rich_team(default_root())
    for doc_id, project_id in ((str(uuid.uuid4()), rich.project_ids["OPS"]), (str(uuid.uuid4()), None)):
        await execute_raw("INSERT INTO documents (id, team_id, project_id, title, content, created_at, updated_at) "
                          "VALUES (?, ?, ?, 'Linked', '', '2026-01-01', '2026-01-01')",
                          [doc_id, rich.team_id, project_id])
        await execute_raw("INSERT INTO document_issues (document_id, issue_id, created_at) "
                          "VALUES (?, ?, '2026-01-01')", [doc_id, rich.issue_ids["APP-3"]])
    team_doc = doc_id
    await _mark_app(client, rich)
    alice = _h(rich.user_ids["alice"])
    bug = await OxydeLabel.objects.get(team_id=rich.team_id, name="bug")
    # Removing the label from the moved issue itself is a change to it.
    r = await client.post("/api/issues/batch-update", headers=alice,
                          json={"issue_ids": [rich.issue_ids["APP-3"]], "label_ids": []})
    assert r.status_code == 410, r.text
    with pytest.raises(Exception, match="moved_elsewhere"):
        await execute_raw("DELETE FROM issue_relations WHERE issue_id = ?", [rich.issue_ids["APP-5"]])

    r = await client.patch(f"/api/labels/{bug.id}", headers=alice, json={"name": "defect"})
    assert r.status_code == 200, r.text
    r = await client.delete(f"/api/issues/{rich.issue_ids['OPS-1']}", headers=alice)
    assert r.status_code == 204, r.text
    # A team document linked to a moved issue (an OPS one goes with OPS).
    r = await client.delete(f"/api/documents/{team_doc}", headers=alice)
    assert r.status_code == 204, r.text
    r = await client.delete(f"/api/projects/{rich.project_ids['OPS']}", headers=alice)
    assert r.status_code == 204, r.text
    # The moved issue's own rows are as they were, bar the links whose
    # other end is gone.
    assert (await execute_raw("SELECT count(*) AS n FROM issue_relations WHERE issue_id = ?",
                              [rich.issue_ids["APP-3"]]))[0]["n"] == 1


@pytest.mark.asyncio
async def test_no_new_agent_in_a_moved_scope(db, client):
    """I2."""
    rich = await build_rich_team(default_root())
    await _mark_app(client, rich)
    alice = _h(rich.user_ids["alice"])
    r = await client.post(f"/api/projects/{rich.project_ids['APP']}/agents", headers=alice, json={"name": "Nova"})
    assert r.status_code == 410, r.text
    r = await client.post(f"/api/projects/{rich.project_ids['OPS']}/agents", headers=alice, json={"name": "Nova"})
    assert r.status_code == 201, r.text
    await client.delete(f"/api/projects/{rich.project_ids['APP']}/moved", headers=alice)
    await _mark_team(client, rich)
    r = await client.post(f"/api/teams/{rich.team_id}/agents", headers=alice, json={"name": "Vega"})
    assert r.status_code == 410, r.text


@pytest.mark.asyncio
async def test_a_member_removed_while_marked_keeps_the_redirects(db, client):
    """I2: who may follow is taken when the mark is made, too."""
    rich = await build_rich_team(default_root())
    await _mark_team(client, rich)
    alice, bob = _h(rich.user_ids["alice"]), _h(rich.user_ids["bob"])
    r = await client.delete(f"/api/teams/{rich.team_id}/members/{rich.user_ids['bob']}", headers=alice)
    assert r.status_code == 204, r.text
    assert (await client.delete(f"/api/teams/{rich.team_id}", headers=alice)).status_code == 204
    _moved(await client.get("/api/issues/identifier/OPS-1", headers=bob))


@pytest.mark.asyncio
async def test_a_team_mark_over_a_project_mark_is_refused(db, client):
    """M3: one mark at a time, either order."""
    rich = await build_rich_team(default_root())
    await _mark_app(client, rich)
    r = await _mark_team(client, rich, expect=400)
    assert "project of this team" in r.json()["detail"]["message"]


def test_only_a_refusal_or_what_the_orm_wraps_is_a_move():
    """M4: an error raised later while handling a refusal is not one."""
    from oxyde.exceptions import ManagerError

    from app.services.migration_redirect_service import is_moved_error

    refusal = RuntimeError("SQLite error 1811: moved_elsewhere")
    assert is_moved_error(refusal)
    wrapped = ManagerError("insert failed")
    wrapped.__cause__ = refusal
    assert is_moved_error(wrapped)
    later = KeyError("a bug")
    later.__context__ = refusal
    assert not is_moved_error(later)
    assert not is_moved_error(RuntimeError("something else"))
