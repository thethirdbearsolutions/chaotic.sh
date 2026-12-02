"""Importing a bundle (CHT-2114)."""
from __future__ import annotations

import io
import json

import pytest
from oxyde import execute_raw

import chaotic_bundle as cb
from app.services.attachment_service import BlobStore, default_root
from app.services.bundle_export_service import BundleExporter
from app.services.bundle_import_service import BundleImporter, ImportRefused
from app.utils.security import create_access_token
from tests.bundle_fixture import build_rich_team


async def _export(tmp_path, rich, name="bundle", project_key=None):
    await BundleExporter(team_id=rich.team_id, project_id=rich.project_ids[project_key] if project_key else None,
                         instance_url="https://source.example").export(tmp_path / name)
    return tmp_path / name


async def _wipe() -> None:
    """Every data row and attachment file gone: this database becomes an
    empty instance (with the files left, an import that never copied one
    would pass, PR #574 review C1)."""
    import shutil
    shutil.rmtree(default_root(), ignore_errors=True)
    tables = [r["name"] for r in await execute_raw(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' "
        "AND name != 'oxyde_migrations'")]
    await execute_raw("PRAGMA foreign_keys = OFF")
    for t in tables:
        await execute_raw(f'DELETE FROM "{t}"')
    await execute_raw("PRAGMA foreign_keys = ON")


async def _user(email, name="Importer", **kw):
    from app.oxyde_models.user import OxydeUser
    return await OxydeUser.objects.create(email=email, name=name, hashed_password="x", **kw)


async def _fresh_import(tmp_path, *, importer_email="alice@example.com"):
    """Export the rich team, wipe the instance, import it as a new team."""
    rich = await build_rich_team(default_root())
    path = await _export(tmp_path, rich)
    await _wipe()
    importer = await _user(importer_email, "Alice Here")
    bundle = cb.Bundle.open(path)
    return rich, bundle, importer


# --------------------------------------------------------------------------
# The plan


@pytest.mark.asyncio
async def test_dry_run_plans_and_changes_nothing(db, tmp_path):
    rich, bundle, importer = await _fresh_import(tmp_path)
    with bundle:
        plan = await BundleImporter(bundle, importer=importer, team_id=None).plan()
    assert plan["team"] == {"action": "create", "key": "ENG", "name": "Engineering"}
    assert [(p["source_key"], p["key"], p["renamed"]) for p in plan["projects"]] == [
        ("APP", "APP", False), ("OPS", "OPS", False)]
    people = {p["source_email"]: p for p in plan["people"]}
    assert people["alice@example.com"]["action"] == "matched"  # the importer
    for email in ("bob@example.com", "ada@example.com", "zed@example.com"):
        assert people[email]["action"] == "new_placeholder" and not people[email]["active"]
    assert people["bot-7f3a@agents.example"]["action"] == "new_agent"
    assert people["bot-7f3a@agents.example"]["active"]  # its owner is a real account
    assert {lbl["action"] for lbl in plan["labels"]} == {"create"}
    assert plan["counts"]["issue"] == 5 and len(plan["plan_hash"]) == 64
    assert (await execute_raw("SELECT COUNT(*) AS n FROM issues"))[0]["n"] == 0
    assert (await execute_raw("SELECT COUNT(*) AS n FROM teams"))[0]["n"] == 0


@pytest.mark.asyncio
async def test_an_invalid_bundle_is_refused_with_its_problems(db, tmp_path):
    rich = await build_rich_team(default_root())
    path = await _export(tmp_path, rich)
    p = path / "issues.jsonl"
    lines = p.read_text().splitlines()
    lines[0] = lines[0].replace('"status":"in_progress"', '"status":"nope"')
    p.write_text("\n".join(lines) + "\n")
    importer = await _user("someone@example.com")
    with cb.Bundle.open(path, verify=False) as bundle:
        with pytest.raises(ImportRefused) as e:
            await BundleImporter(bundle, importer=importer, team_id=None).plan()
    assert e.value.error_code == "invalid_bundle" and e.value.status_code == 422
    assert any("issues.jsonl:1" in x for x in e.value.details["problems"])


# --------------------------------------------------------------------------
# The run


@pytest.mark.asyncio
async def test_run_imports_everything_with_history(db, tmp_path):
    from app.oxyde_models.issue import OxydeIssue
    from app.oxyde_models.team import OxydeTeamInvitation, OxydeTeamMember
    from app.oxyde_models.user import OxydeUser
    rich, bundle, importer = await _fresh_import(tmp_path)
    with bundle:
        imp = BundleImporter(bundle, importer=importer, team_id=None)
        plan = await imp.plan()
        result = await imp.run(plan["plan_hash"])
    assert result["team"]["key"] == "ENG" and result["team"]["created"]
    assert result["people"] == {"matched": 1, "placeholders": 3, "agents": 1}
    team_id = result["team"]["id"]

    # Counts match the bundle.
    for table, n in (("issues", 5), ("issue_comments", 2), ("issue_activities", 9), ("ritual_attestations", 2),
                     ("ritual_rejections", 1), ("budget_transactions", 2), ("attachments", 1), ("documents", 3),
                     ("document_revisions", 2), ("issue_description_revisions", 2), ("issue_aliases", 1),
                     ("issue_relations", 2), ("sprints", 3), ("rituals", 3), ("labels", 2), ("templates", 1)):
        assert (await execute_raw(f"SELECT COUNT(*) AS n FROM {table}"))[0]["n"] == n, table

    # Only the importer is a member; nobody was invited.
    members = await OxydeTeamMember.objects.filter(team_id=team_id).all()
    assert [m.user_id for m in members] == [importer.id]
    assert await OxydeTeamInvitation.objects.filter(team_id=team_id).count() == 0

    # Placeholders: rewritten address, cannot sign in.
    bob = await OxydeUser.objects.filter(name="Bob").first()
    assert bob.email.startswith("imported.") and bob.email.endswith("@imported.invalid")
    assert not bob.is_active and bob.hashed_password == "!imported"
    assert "bob@example.com" not in json.dumps([u.email for u in await OxydeUser.objects.all()])

    # History keeps its authors and times.
    leaf = await OxydeIssue.objects.get(identifier="APP-3")
    ada = await OxydeUser.objects.filter(name="Ada").first()
    bot = await OxydeUser.objects.filter(name="Ziggy").first()
    assert leaf.creator_id == ada.id and leaf.assignee_id == bot.id
    assert bot.is_agent and bot.parent_user_id == importer.id and bot.agent_team_id == team_id and bot.is_active
    assert leaf.created_at.isoformat().startswith("2026-03-01T09:13")
    assert leaf.import_id and (await OxydeIssue.objects.get(identifier="APP-1")).parent_id is None
    assert (await OxydeIssue.objects.get(identifier="APP-2")).parent_id == (
        await OxydeIssue.objects.get(identifier="APP-1")).id
    acts = await execute_raw("SELECT * FROM issue_activities WHERE issue_id = ? ORDER BY created_at", [leaf.id])
    assigned = [a for a in acts if a["field_name"] == "assignee_id"]
    assert assigned[0]["new_value"] == bot.id
    status = next(a for a in acts if a["field_name"] == "status" and a["activity_type"] == "STATUS_CHANGED")
    assert (status["old_value"], status["new_value"]) == ("IN_PROGRESS", "DONE")  # stored form again
    moved = next(a for a in acts if a["activity_type"] == "MOVED")
    assert (moved["old_value"], moved["new_value"]) == ("OPS-9", "APP-5")
    canceled = next(a for a in acts if a["activity_type"] == "INTENT_CANCELED")
    assert canceled["old_value"] == bob.id

    # The sprint in limbo and its attestation came along; the import charged no budget.
    limbo = (await execute_raw("SELECT * FROM sprints WHERE name = 'Sprint 2'"))[0]
    assert limbo["limbo"] and limbo["points_spent"] == 3
    # The attachment's bytes are in this instance's blob store.
    sha = (await execute_raw("SELECT sha256 FROM attachments"))[0]["sha256"]
    assert BlobStore().path_for(sha).read_bytes() == rich.blob

    # The import is recorded, internally.
    rows = await execute_raw("SELECT * FROM imports")
    assert len(rows) == 1 and rows[0]["team_id"] == team_id and rows[0]["imported_by_id"] == importer.id
    assert json.loads(rows[0]["summary"])["projects"] == {"APP": "APP", "OPS": "OPS"}
    assert (await execute_raw("SELECT COUNT(*) AS n FROM documents WHERE import_id = ?", [rows[0]["id"]]))[0]["n"] == 3


@pytest.mark.asyncio
async def test_a_changed_target_refuses_the_old_plan(db, tmp_path):
    from app.oxyde_models.team import OxydeTeam
    rich, bundle, importer = await _fresh_import(tmp_path)
    with bundle:
        imp = BundleImporter(bundle, importer=importer, team_id=None)
        plan = await imp.plan()
        await OxydeTeam.objects.create(name="Squatter", key="ENG")  # the key is gone now
        with pytest.raises(ImportRefused) as e:
            await imp.run(plan["plan_hash"])
    assert e.value.error_code == "plan_changed"
    assert (await execute_raw("SELECT COUNT(*) AS n FROM issues"))[0]["n"] == 0


@pytest.mark.asyncio
async def test_the_same_bundle_twice_into_one_team_is_refused(db, tmp_path):
    rich, bundle, importer = await _fresh_import(tmp_path)
    with bundle:
        imp = BundleImporter(bundle, importer=importer, team_id=None)
        result = await imp.run((await imp.plan())["plan_hash"])
        again = BundleImporter(bundle, importer=importer, team_id=result["team"]["id"])
        with pytest.raises(ImportRefused) as e:
            await again.plan()
    assert e.value.error_code == "already_imported"


@pytest.mark.asyncio
async def test_collisions_rename_keys_alias_old_names_and_skip_taken_ones(db, tmp_path):
    """Imported into the instance it came from: the team key, project keys
    and every identifier are taken, so everything is renamed, and the old
    identifiers, which still name the originals, are not aliased."""
    from app.oxyde_models.issue import OxydeIssue
    rich = await build_rich_team(default_root())
    path = await _export(tmp_path, rich)
    importer = await _user("other@example.com")
    with cb.Bundle.open(path) as bundle:
        imp = BundleImporter(bundle, importer=importer, team_id=None)
        plan = await imp.plan()
        assert plan["team"]["key"] == "ENG2"
        assert [(p["key"], p["renamed"]) for p in plan["projects"]] == [("APP2", True), ("OPS2", True)]
        assert any("will not redirect" in w for w in plan["warnings"])
        # Not a member of the new team: nobody is matched but the importer.
        assert {p["action"] for p in plan["people"] if not p["is_agent"]} == {"new_placeholder"}
        await imp.run(plan["plan_hash"])
    assert await OxydeIssue.objects.filter(identifier="APP2-3").exists()
    assert (await OxydeIssue.objects.get(identifier="APP-3")).project_id == rich.project_ids["APP"]


@pytest.mark.asyncio
async def test_a_renamed_projects_old_identifiers_do_not_alias_into_a_key_it_does_not_own(db, tmp_path):
    """#573 I1: APP is taken here, so the project becomes APP2. Its old
    identifiers (APP-n) are not aliased: an alias under APP would feed the
    numbering of the other team's APP project."""
    from app.oxyde_models.issue_alias import OxydeIssueAlias
    from app.oxyde_models.project import OxydeProject
    from app.oxyde_models.team import OxydeTeam, OxydeTeamMember
    from app.enums import TeamRole
    from app.services.issue_move_service import next_free_number
    rich, bundle, importer = await _fresh_import(tmp_path)
    other = await OxydeTeam.objects.create(name="Other", key="OTH")
    theirs = await OxydeProject.objects.create(team_id=other.id, name="Theirs", key="APP", issue_count=1)
    from app.oxyde_models.issue import OxydeIssue
    await OxydeIssue.objects.create(project_id=theirs.id, identifier="APP-1", number=1, title="Theirs")
    target = await OxydeTeam.objects.create(name="Target", key="TGT")
    await OxydeTeamMember.objects.create(team_id=target.id, user_id=importer.id, role=TeamRole.OWNER)
    with bundle:
        imp = BundleImporter(bundle, importer=importer, team_id=target.id)
        plan = await imp.plan()
        assert "APP-3" in plan["skipped_aliases"]
        await imp.run(plan["plan_hash"])
    assert not await OxydeIssueAlias.objects.filter(identifier="APP-3").exists()
    assert await next_free_number("APP") == 2  # the other team's APP numbering is untouched
    # OPS kept its key, so its own alias came along.
    assert await OxydeIssueAlias.objects.filter(identifier="OPS-9").exists()


@pytest.mark.asyncio
async def test_a_hostile_alias_cannot_claim_another_teams_numbers(db, tmp_path):
    """#573 C1: an alias under someone else's key is never imported, and a
    huge number is refused by the format itself."""
    from app.services.issue_move_service import next_free_number
    from tests.test_bundle_format_helpers import tamper
    rich = await build_rich_team(default_root())
    path = await _export(tmp_path, rich)
    tamper(path, "issue_aliases.jsonl", lambda rows: [{**rows[0], "identifier": "PROJ-500"}])
    importer = await _user("mallory@example.com")
    with cb.Bundle.open(path, verify=False) as bundle:
        imp = BundleImporter(bundle, importer=importer, team_id=None)
        plan = await imp.plan()
        assert "PROJ-500" in plan["skipped_aliases"]
        await imp.run(plan["plan_hash"])
    assert await next_free_number("PROJ") == 1
    tamper(path, "issue_aliases.jsonl", lambda rows: [{**rows[0], "identifier": "OPS-9223372036854775806"}])
    tamper(path, "projects.jsonl", lambda rows: [{**r, "issue_count": 9223372036854775806} for r in rows])
    with cb.Bundle.open(path, verify=False) as bundle:
        with pytest.raises(ImportRefused) as e:
            await BundleImporter(bundle, importer=importer, team_id=None).plan()
    assert e.value.error_code == "invalid_bundle"


@pytest.mark.asyncio
async def test_a_new_team_import_is_not_repeated(db, tmp_path):
    """#573 I3: the same bundle by the same person as a new team twice."""
    rich, bundle, importer = await _fresh_import(tmp_path)
    with bundle:
        imp = BundleImporter(bundle, importer=importer, team_id=None)
        await imp.run((await imp.plan())["plan_hash"])
        with pytest.raises(ImportRefused) as e:
            await BundleImporter(bundle, importer=importer, team_id=None).plan()
    assert e.value.error_code == "already_imported" and e.value.details["team_key"] == "ENG"


@pytest.mark.asyncio
async def test_relations_by_identifier_link_only_to_what_an_earlier_import_brought(db, tmp_path):
    """#573 I5: OPS-1 is outside the APP bundle. In a team where an
    unrelated OPS-1 exists the relation is dropped; after importing the
    OPS bundle from the same source, the APP bundle's relation links to
    it."""
    from app.oxyde_models.issue import OxydeIssueRelation
    rich = await build_rich_team(default_root())
    app_path = await _export(tmp_path, rich, "app", "APP")
    ops_path = await _export(tmp_path, rich, "ops", "OPS")
    await _wipe()
    importer = await _user("alice@example.com")
    with cb.Bundle.open(ops_path) as b:
        imp = BundleImporter(b, importer=importer, team_id=None)
        team_id = (await imp.run((await imp.plan())["plan_hash"]))["team"]["id"]
    with cb.Bundle.open(app_path) as b:
        imp = BundleImporter(b, importer=importer, team_id=team_id)
        plan = await imp.plan()
        assert plan["relations_by_identifier"] == {"linked": 1, "dropped": 0}
        await imp.run(plan["plan_hash"])
    ops1 = (await execute_raw("SELECT id FROM issues WHERE identifier = 'OPS-1'"))[0]["id"]
    assert await OxydeIssueRelation.objects.filter(related_issue_id=ops1).exists()


@pytest.mark.asyncio
async def test_an_unrelated_issue_with_the_same_identifier_is_not_linked(db, tmp_path):
    from app.oxyde_models.issue import OxydeIssue
    from app.oxyde_models.project import OxydeProject
    from app.oxyde_models.team import OxydeTeam, OxydeTeamMember
    from app.enums import TeamRole
    rich = await build_rich_team(default_root())
    app_path = await _export(tmp_path, rich, "app", "APP")
    await _wipe()
    importer = await _user("alice@example.com")
    team = await OxydeTeam.objects.create(name="T", key="TGT")
    await OxydeTeamMember.objects.create(team_id=team.id, user_id=importer.id, role=TeamRole.OWNER)
    ops = await OxydeProject.objects.create(team_id=team.id, name="Unrelated", key="OPS", issue_count=1)
    await OxydeIssue.objects.create(project_id=ops.id, identifier="OPS-1", number=1, title="Not that one")
    with cb.Bundle.open(app_path) as b:
        imp = BundleImporter(b, importer=importer, team_id=team.id)
        plan = await imp.plan()
        assert plan["relations_by_identifier"] == {"linked": 0, "dropped": 1}


def test_email_less_people_of_different_bundles_do_not_merge():
    """#573 M2."""
    from app.services.bundle_import_service import placeholder_email
    p = cb.Person(id="gh-user-1", name="octo")
    assert placeholder_email("ENG", p, "https://a:ENG") != placeholder_email("ENG", p, "https://b:ENG")


@pytest.mark.asyncio
async def test_members_of_the_target_are_matched_others_are_not(db, tmp_path):
    """Matching is limited to the target team's members (and the
    importer): an account elsewhere on the instance is never revealed."""
    from app.oxyde_models.team import OxydeTeam, OxydeTeamMember
    from app.enums import TeamRole
    rich, bundle, importer = await _fresh_import(tmp_path)
    bob = await _user("BOB@example.com", "Real Bob")  # case-insensitive match
    await _user("ada@example.com", "Real Ada")  # exists, not a member
    target = await OxydeTeam.objects.create(name="Target", key="TGT")
    for u, role in ((importer, TeamRole.OWNER), (bob, TeamRole.MEMBER)):
        await OxydeTeamMember.objects.create(team_id=target.id, user_id=u.id, role=role)
    with bundle:
        plan = await BundleImporter(bundle, importer=importer, team_id=target.id).plan()
    people = {p["source_email"]: p["action"] for p in plan["people"]}
    assert people["bob@example.com"] == "matched"
    assert people["ada@example.com"] == "new_placeholder"


@pytest.mark.asyncio
async def test_a_superuser_matches_any_account(db, tmp_path):
    rich, bundle, importer = await _fresh_import(tmp_path)
    await _user("ada@example.com", "Real Ada")
    await execute_raw("UPDATE users SET is_superuser = 1 WHERE id = ?", [importer.id])
    importer.is_superuser = True
    with bundle:
        plan = await BundleImporter(bundle, importer=importer, team_id=None).plan()
    assert {p["source_email"]: p["action"] for p in plan["people"]}["ada@example.com"] == "matched"


@pytest.mark.asyncio
async def test_an_agent_whose_owner_is_a_placeholder_is_inactive(db, tmp_path):
    rich, bundle, importer = await _fresh_import(tmp_path, importer_email="someone-else@example.com")
    with bundle:
        plan = await BundleImporter(bundle, importer=importer, team_id=None).plan()
    bot = next(p for p in plan["people"] if p["is_agent"])
    assert bot["action"] == "new_agent" and not bot["active"]


@pytest.mark.asyncio
async def test_re_importing_reuses_placeholders(db, tmp_path):
    """The rewritten address is a function of the team and the original
    one: a second bundle naming Bob, into the same team, finds him."""
    from app.oxyde_models.user import OxydeUser
    rich = await build_rich_team(default_root())
    app_path = await _export(tmp_path, rich, "app", "APP")
    ops_path = await _export(tmp_path, rich, "ops", "OPS")
    await _wipe()
    importer = await _user("alice@example.com")
    with cb.Bundle.open(app_path) as b:
        imp = BundleImporter(b, importer=importer, team_id=None)
        team_id = (await imp.run((await imp.plan())["plan_hash"]))["team"]["id"]
    with cb.Bundle.open(ops_path) as b:
        imp = BundleImporter(b, importer=importer, team_id=team_id)
        plan = await imp.plan()
        assert {p["source_email"]: p["action"] for p in plan["people"]}["bob@example.com"] == "placeholder"
        await imp.run(plan["plan_hash"])
    assert await OxydeUser.objects.filter(name="Bob").count() == 1


# --------------------------------------------------------------------------
# Internal only


@pytest.mark.asyncio
async def test_import_bookkeeping_never_reaches_the_api(db, tmp_path, client):
    """Decision on CHT-2114: no response shows import_id or the imports
    table."""
    import pathlib
    import re
    rich, bundle, importer = await _fresh_import(tmp_path)
    with bundle:
        imp = BundleImporter(bundle, importer=importer, team_id=None)
        await imp.run((await imp.plan())["plan_hash"])
    headers = {"Authorization": f"Bearer {create_access_token(data={'sub': importer.id})}"}
    issue = (await execute_raw("SELECT id FROM issues WHERE identifier = 'APP-3'"))[0]["id"]
    doc = (await execute_raw("SELECT id FROM documents LIMIT 1"))[0]["id"]
    for url in (f"/api/issues/{issue}", f"/api/documents/{doc}"):
        resp = await client.get(url, headers=headers)
        assert resp.status_code == 200, resp.text
        assert "import_id" not in resp.text
    schemas = pathlib.Path(__file__).resolve().parents[1] / "app" / "schemas"
    for path in schemas.glob("*.py"):
        assert not re.search(r"\bimport_id\b", path.read_text()), path.name


# --------------------------------------------------------------------------
# The endpoint


def _headers(user_id):
    return {"Authorization": f"Bearer {create_access_token(data={'sub': user_id})}"}


async def _archive(tmp_path, rich, name="b"):
    path = await _export(tmp_path, rich, name)
    buf = io.BytesIO()
    cb.pack(path, buf)
    return buf.getvalue()


@pytest.mark.asyncio
async def test_dry_run_then_run_over_http(db, client, tmp_path):
    rich = await build_rich_team(default_root())
    data = await _archive(tmp_path, rich)
    await _wipe()
    importer = await _user("alice@example.com")
    resp = await client.post("/api/imports", content=data, headers=_headers(importer.id))
    assert resp.status_code == 200, resp.text
    plan = resp.json()
    assert plan["team"]["action"] == "create" and "import_id" not in resp.text
    resp = await client.post(f"/api/imports?dry_run=false&plan_hash={plan['plan_hash']}", content=data,
                             headers=_headers(importer.id))
    assert resp.status_code == 200, resp.text
    assert resp.json()["team"]["key"] == "ENG" and resp.json()["counts"]["issue"] == 5


@pytest.mark.asyncio
async def test_endpoint_refusals(db, client, tmp_path, monkeypatch):
    from app.api import bundles
    from app.oxyde_models.team import OxydeTeam
    rich = await build_rich_team(default_root())
    data = await _archive(tmp_path, rich)
    bob, bot, stranger = (rich.user_ids[k] for k in ("bob", "bot", "stranger"))
    # Agents never import.
    resp = await client.post("/api/imports", content=data, headers=_headers(bot))
    assert resp.status_code == 403 and resp.json()["detail"]["error_code"] == "import_humans_only"
    # A member who is not an admin cannot import into the team.
    resp = await client.post(f"/api/imports?team_id={rich.team_id}", content=data, headers=_headers(bob))
    assert resp.status_code == 403 and resp.json()["detail"]["error_code"] == "import_admin_only"
    # A team the caller cannot see answers like a missing one.
    hidden = await client.post(f"/api/imports?team_id={rich.team_id}", content=data, headers=_headers(stranger))
    missing = await client.post("/api/imports?team_id=nope", content=data, headers=_headers(stranger))
    assert hidden.status_code == missing.status_code == 404 and hidden.json() == missing.json()
    # A run needs the plan's hash.
    resp = await client.post("/api/imports?dry_run=false", content=data, headers=_headers(bob))
    assert resp.status_code == 400 and resp.json()["detail"]["error_code"] == "plan_hash_required"
    # Not a bundle.
    resp = await client.post("/api/imports", content=b"not a bundle", headers=_headers(bob))
    assert resp.status_code == 422 and resp.json()["detail"]["error_code"] == "invalid_bundle"
    resp = await client.post("/api/imports", content=b"", headers=_headers(bob))
    assert resp.status_code == 400
    # Too big.
    monkeypatch.setattr(bundles, "IMPORT_MAX_BYTES", 10)
    resp = await client.post("/api/imports", content=data, headers=_headers(bob))
    assert resp.status_code == 413
    monkeypatch.setattr(bundles, "IMPORT_MAX_BYTES", 10 ** 9)
    # One at a time.
    monkeypatch.setattr(bundles, "_importing", True)
    resp = await client.post("/api/imports", content=data, headers=_headers(bob))
    assert resp.status_code == 429 and resp.json()["detail"]["error_code"] == "import_busy"
    monkeypatch.setattr(bundles, "_importing", False)
    # A stale plan.
    resp = await client.post("/api/imports?dry_run=false&plan_hash=" + "0" * 64, content=data, headers=_headers(bob))
    assert resp.status_code == 409 and resp.json()["detail"]["error_code"] == "plan_changed"
    assert await OxydeTeam.objects.filter(key="ENG2").count() == 0



@pytest.mark.asyncio
async def test_document_artifact_refs_point_at_the_imported_document(db, tmp_path):
    from app.enums import RitualArtifact
    from app.oxyde_models.document import OxydeDocument
    rich = await build_rich_team(default_root())
    spec = await OxydeDocument.objects.filter(title="Spec v2").first()
    await execute_raw("UPDATE rituals SET artifact = ? WHERE name = 'run-tests'", [RitualArtifact.DOCUMENT.name])
    await execute_raw("UPDATE ritual_attestations SET artifact_ref = ? WHERE issue_id IS NOT NULL", [spec.id])
    await execute_raw("UPDATE ritual_attestations SET artifact_ref = 'https://ci.example/1' WHERE sprint_id IS NOT NULL")
    path = await _export(tmp_path, rich)
    await _wipe()
    importer = await _user("alice@example.com")
    with cb.Bundle.open(path) as bundle:
        imp = BundleImporter(bundle, importer=importer, team_id=None)
        await imp.run((await imp.plan())["plan_hash"])
    new_spec = await OxydeDocument.objects.filter(title="Spec v2").first()
    refs = {r["artifact_ref"] for r in await execute_raw("SELECT artifact_ref FROM ritual_attestations")}
    assert refs == {new_spec.id, "https://ci.example/1"}


@pytest.mark.asyncio
async def test_a_run_takes_the_write_lock_before_planning(db, tmp_path, monkeypatch):
    """#573 re-review N1: the first statement of the run's transaction is a
    write, so nothing can commit between its plan and its writes."""
    from app.services import bundle_import_service as svc
    rich, bundle, importer = await _fresh_import(tmp_path)
    seen = []
    real = svc.execute_raw

    async def spy(sql, params=None, **kw):
        seen.append(sql)
        return await real(sql, params, **kw)

    with bundle:
        imp = BundleImporter(bundle, importer=importer, team_id=None)
        plan = await imp.plan()
        monkeypatch.setattr(svc, "execute_raw", spy)
        await imp.run(plan["plan_hash"])
    assert seen[0].startswith("UPDATE imports")


@pytest.mark.asyncio
async def test_an_empty_project_elsewhere_keeps_its_numbers(db, tmp_path):
    """#573 re-review N4: a key any project on the instance has is taken,
    even with no issues yet."""
    from app.oxyde_models.project import OxydeProject
    from app.oxyde_models.team import OxydeTeam
    rich, bundle, importer = await _fresh_import(tmp_path)
    other = await OxydeTeam.objects.create(name="Other", key="OTH")
    await OxydeProject.objects.create(team_id=other.id, name="Theirs", key="APP")
    with bundle:
        plan = await BundleImporter(bundle, importer=importer, team_id=None).plan()
    assert [(p["source_key"], p["key"]) for p in plan["projects"]][0] == ("APP", "APP2")


@pytest.mark.asyncio
async def test_uploads_are_bounded_per_person_and_in_total(db, client, tmp_path, monkeypatch):
    """#573 re-review N2."""
    from app.api import bundles
    rich = await build_rich_team(default_root())
    data = await _archive(tmp_path, rich)
    bob = rich.user_ids["bob"]
    monkeypatch.setattr(bundles, "_uploads", {bob: 1})
    resp = await client.post("/api/imports", content=data, headers=_headers(bob))
    assert resp.status_code == 429
    monkeypatch.setattr(bundles, "_uploads", {"a": 1, "b": 1})
    resp = await client.post("/api/imports", content=data, headers=_headers(bob))
    assert resp.status_code == 429
    monkeypatch.setattr(bundles, "_uploads", {})
    resp = await client.post("/api/imports", content=data, headers=_headers(bob))
    assert resp.status_code == 200 and bundles._uploads == {}
