"""Exporting a team or a project to a bundle (CHT-2113)."""
from __future__ import annotations

import pytest

import chaotic_bundle as cb
from app.services.attachment_service import default_root
from app.services.bundle_export_service import BundleExporter, ExportError
from app.utils.security import create_access_token
from tests.bundle_fixture import build_rich_team


async def _export(tmp_path, rich, project_key=None, name="b"):
    project_id = rich.project_ids[project_key] if project_key else None
    result = await BundleExporter(team_id=rich.team_id, project_id=project_id,
                                  instance_url="https://source.example").export(tmp_path / name)
    return result, cb.Bundle.open(tmp_path / name)


def _by(bundle, type_name, attr="id"):
    return {getattr(r, attr): r for r in bundle.records(type_name)}


@pytest.mark.asyncio
async def test_team_export_is_a_valid_complete_bundle(db, tmp_path):
    rich = await build_rich_team(default_root())
    result, b = await _export(tmp_path, rich)
    with b:
        assert cb.validate(b) == []
        m = b.manifest
        assert m.scope == "team"
        assert m.source.team_key == "ENG" and m.source.project_keys == ["APP", "OPS"]
        assert m.source.instance == "https://source.example"
        assert m.generator.name == "chaotic"
        counts = {t.name: m.count(t.name) for t in cb.RECORD_TYPES}
        assert counts == {
            "team": 1, "person": 5, "label": 2, "template": 1, "project": 2, "sprint": 3,
            "ritual_group": 1, "ritual": 3, "issue": 5, "issue_alias": 1, "issue_relation": 2,
            "issue_revision": 2, "issue_comment": 2, "issue_activity": 9, "attestation": 2,
            "rejection": 1, "budget_transaction": 2, "attachment": 1, "document": 3,
            "document_revision": 2, "document_comment": 1, "document_activity": 3,
        }
        assert result.skipped == [] and m.notes == []

        # The other team's rows never leak in.
        assert "secret-label" not in _by(b, "label", "name")
        assert {p.key for p in b.records("project")} == {"APP", "OPS"}


@pytest.mark.asyncio
async def test_people_are_identities_with_roles(db, tmp_path):
    rich = await build_rich_team(default_root())
    _, b = await _export(tmp_path, rich)
    with b:
        people = _by(b, "person", "email")
        assert set(people) == {"alice@example.com", "bob@example.com", "ada@example.com",
                               "zed@example.com", "bot-7f3a@agents.example"}
        alice, bot = people["alice@example.com"], people["bot-7f3a@agents.example"]
        assert alice.team_role == "owner" and alice.pronouns == "she/her" and alice.joined_at is not None
        assert people["ada@example.com"].team_role is None  # an author, not a member
        assert people["zed@example.com"].team_role is None  # named by history only
        assert bot.is_agent and bot.agent_kind == "assistant" and bot.owner == alice.id
        raw = (b.root / "people.jsonl").read_text()
        assert "hashed_password" not in raw and '"!"' not in raw


@pytest.mark.asyncio
async def test_issues_and_history_use_bundle_ids_and_wire_enums(db, tmp_path):
    rich = await build_rich_team(default_root())
    _, b = await _export(tmp_path, rich)
    with b:
        issues = _by(b, "issue", "identifier")
        people = _by(b, "person")
        sprints = _by(b, "sprint")
        leaf = issues["APP-3"]
        assert leaf.status == "done" and leaf.priority == "high"
        assert leaf.parent == issues["APP-2"].id and issues["APP-2"].parent == issues["APP-1"].id
        assert people[leaf.assignee].name == "Ziggy" and people[leaf.creator].name == "Ada"
        assert sprints[leaf.sprint].name == "Sprint 1"
        assert issues["APP-1"].status_pinned and issues["APP-1"].issue_type == "epic"
        assert len(leaf.labels) == 1
        assert leaf.claimed_at is not None
        assert not any(rich.issue_ids[k] in (b.root / "issues.jsonl").read_text() for k in rich.issue_ids)

        projects = _by(b, "project", "key")
        assert projects["APP"].default_epic == issues["APP-1"].id
        assert projects["APP"].issue_count == 5 and projects["APP"].lead in people

        acts = [a for a in b.records("issue_activity") if a.issue == leaf.id]
        assigned = [a for a in acts if a.field_name == "assignee_id"]
        assert people[assigned[0].new_value].name == "Ziggy"
        assert people[assigned[1].old_value].name == "Zed"
        moved = next(a for a in acts if a.field_name == "sprint_id")
        assert sprints[moved.new_value].name == "Sprint 1"
        status = next(a for a in acts if a.field_name == "status")
        assert (status.old_value, status.new_value) == ("in_progress", "done")  # stored as names, wire form here

        ritual_act = next(a for a in acts if a.activity_type == "ritual_attested")
        assert (ritual_act.field_name, ritual_act.new_value) == ("status", "A ritual named status")
        moved = next(a for a in acts if a.activity_type == "moved")
        assert (moved.old_value, moved.new_value) == ("OPS-9", "APP-5")  # identifiers, kept
        canceled = next(a for a in acts if a.activity_type == "intent_canceled")
        assert people[canceled.old_value].name == "Bob" and canceled.new_value == "close"
        assert all(a.activity_type != "email_delivery_failed" for a in acts)

        aliases = list(b.records("issue_alias"))
        assert [(a.identifier, a.issue) for a in aliases] == [("OPS-9", issues["APP-5"].id)]
        revs = sorted(b.records("issue_revision"), key=lambda r: r.version)
        assert [r.description for r in revs] == ["The epic", "The epic, v2"]


@pytest.mark.asyncio
async def test_rituals_attestations_and_sprint_limbo(db, tmp_path):
    rich = await build_rich_team(default_root())
    _, b = await _export(tmp_path, rich)
    with b:
        rituals = _by(b, "ritual", "name")
        group = next(b.records("ritual_group"))
        assert group.selection_mode == "round_robin" and group.last_selected_ritual == rituals["run-tests"].id
        assert rituals["run-tests"].conditions == {"estimate__gte": 2}
        assert rituals["run-tests"].approval_mode == "review" and not rituals["old"].is_active
        sprints = _by(b, "sprint", "name")
        assert sprints["Sprint 2"].limbo and sprints["Sprint 2"].status == "active"
        atts = list(b.records("attestation"))
        assert {(a.issue is None, a.sprint is None) for a in atts} == {(False, True), (True, False)}
        rej = next(b.records("rejection"))
        assert rej.note == "Not all" and rej.superseded_at is not None
        ledger = sorted(b.records("budget_transaction"), key=lambda t: t.points)
        assert ledger[0].issue is None and ledger[0].issue_identifier == "APP-4"


@pytest.mark.asyncio
async def test_attachment_bytes_travel(db, tmp_path):
    rich = await build_rich_team(default_root())
    _, b = await _export(tmp_path, rich)
    with b:
        a = next(b.records("attachment"))
        assert b.blob_path(a.sha256).read_bytes() == rich.blob
        assert a.comment is not None and a.filename == "proof.png"


@pytest.mark.asyncio
async def test_project_export_carries_what_the_project_needs(db, tmp_path):
    rich = await build_rich_team(default_root())
    _, b = await _export(tmp_path, rich, "APP")
    with b:
        assert cb.validate(b) == []
        assert b.manifest.scope == "project" and b.manifest.source.project_keys == ["APP"]
        assert [p.key for p in b.records("project")] == ["APP"]
        assert [lbl.name for lbl in b.records("label")] == ["bug"]  # only what is used
        assert list(b.records("template")) == []
        docs = _by(b, "document", "title")
        assert set(docs) == {"Spec v2", "Sprint notes"}  # not the team handbook
        assert {a.document_title for a in b.records("document_activity")} == {"Spec", "Sprint notes"}
        rels = _by(b, "issue_relation", "relation_type")
        assert rels["relates_to"].related_issue is None and rels["relates_to"].related_identifier == "OPS-1"
        assert rels["blocks"].related_issue is not None
        people = _by(b, "person", "email")
        # The OPS creator is not here: the OPS issue is not.
        assert "bob@example.com" in people  # a member, and an assignee in APP
        acts = list(b.records("issue_activity"))
        assert all(a.issue for a in acts)


@pytest.mark.asyncio
async def test_same_data_exports_to_the_same_files(db, tmp_path):
    rich = await build_rich_team(default_root())
    await _export(tmp_path, rich, name="one")
    await _export(tmp_path, rich, name="two")
    for t in cb.RECORD_TYPES:
        assert (tmp_path / "one" / t.file).read_bytes() == (tmp_path / "two" / t.file).read_bytes(), t.file


@pytest.mark.asyncio
async def test_missing_attachment_file_is_left_out_and_said(db, tmp_path):
    rich = await build_rich_team(default_root())
    for p in default_root().rglob("*"):
        if p.is_file():
            p.unlink()
    result, b = await _export(tmp_path, rich)
    with b:
        assert b.count("attachment") == 0
        assert cb.validate(b) == []
        assert result.skipped == b.manifest.notes
        assert "missing on the server" in b.manifest.notes[0]


@pytest.mark.asyncio
async def test_unknown_team_or_foreign_project(db, tmp_path):
    rich = await build_rich_team(default_root())
    with pytest.raises(ExportError):
        await BundleExporter(team_id="nope").export(tmp_path / "a")
    from app.oxyde_models.project import OxydeProject
    secret = await OxydeProject.objects.get(key="SEC")
    with pytest.raises(ExportError):
        await BundleExporter(team_id=rich.team_id, project_id=secret.id).export(tmp_path / "b")


@pytest.mark.asyncio
async def test_large_project_pages_through(db, tmp_path, monkeypatch):
    """More rows than a page: every one arrives, in order, once."""
    from app.services import bundle_export_service as svc
    monkeypatch.setattr(svc, "PAGE", 2)
    rich = await build_rich_team(default_root())
    _, b = await _export(tmp_path, rich)
    with b:
        assert [i.identifier for i in b.records("issue")] == ["APP-1", "APP-2", "APP-3", "APP-5", "OPS-1"]
        assert b.count("issue_activity") == 9
        assert cb.validate(b) == []


@pytest.mark.asyncio
async def test_export_reads_one_snapshot(db, tmp_path, monkeypatch):
    """The whole export runs inside one transaction: every query goes
    through it (so SQLite serves them all from one snapshot)."""
    from oxyde.db.transaction import get_active_transaction
    from app.services import bundle_export_service as svc

    seen = []
    real = svc.execute_raw

    async def spy(sql, params=None, **kw):
        seen.append(get_active_transaction() is not None)
        return await real(sql, params, **kw)

    monkeypatch.setattr(svc, "execute_raw", spy)
    rich = await build_rich_team(default_root())
    await _export(tmp_path, rich)
    assert seen and all(seen)


# --------------------------------------------------------------------------
# The endpoints


def _headers(user_id):
    return {"Authorization": f"Bearer {create_access_token(data={'sub': user_id})}"}


@pytest.mark.asyncio
async def test_admin_downloads_a_team_archive(db, client):
    rich = await build_rich_team(default_root())
    resp = await client.get(f"/api/teams/{rich.team_id}/export", headers=_headers(rich.user_ids["alice"]))
    assert resp.status_code == 200, resp.text
    assert resp.headers["content-type"] == "application/gzip"
    assert ".chaotic.tar.gz" in resp.headers["content-disposition"]
    assert resp.headers["cache-control"] == "no-store"
    with cb.read_bytes(resp.content) as b:
        assert b.count("issue") == 5 and cb.validate(b) == []


@pytest.mark.asyncio
async def test_admin_downloads_a_project_archive(db, client):
    rich = await build_rich_team(default_root())
    resp = await client.get(f"/api/projects/{rich.project_ids['OPS']}/export",
                            headers=_headers(rich.user_ids["alice"]))
    assert resp.status_code == 200, resp.text
    with cb.read_bytes(resp.content) as b:
        assert [p.key for p in b.records("project")] == ["OPS"]


@pytest.mark.asyncio
async def test_a_member_who_is_not_admin_is_refused(db, client):
    rich = await build_rich_team(default_root())
    for url in (f"/api/teams/{rich.team_id}/export", f"/api/projects/{rich.project_ids['APP']}/export"):
        resp = await client.get(url, headers=_headers(rich.user_ids["bob"]))
        assert resp.status_code == 403
        assert resp.json()["detail"]["error_code"] == "export_admin_only"


@pytest.mark.asyncio
async def test_an_outsider_sees_not_found(db, client):
    rich = await build_rich_team(default_root())
    stranger = _headers(rich.user_ids["stranger"])
    resp = await client.get(f"/api/teams/{rich.team_id}/export", headers=stranger)
    missing = await client.get("/api/teams/no-such-team/export", headers=stranger)
    assert resp.status_code == missing.status_code == 404
    assert resp.json() == missing.json()
    resp = await client.get(f"/api/projects/{rich.project_ids['APP']}/export", headers=stranger)
    missing = await client.get("/api/projects/no-such-project/export", headers=stranger)
    assert resp.status_code == missing.status_code == 404
    assert resp.json() == missing.json()


@pytest.mark.asyncio
async def test_a_project_scoped_agent_is_refused_even_as_admin(db, client):
    from app.enums import TeamRole
    from app.oxyde_models.team import OxydeTeamMember
    from app.oxyde_models.user import OxydeUser
    rich = await build_rich_team(default_root())
    agent = await OxydeUser.objects.create(
        email="scoped@agents.example", name="Scoped", hashed_password="!", is_agent=True,
        parent_user_id=rich.user_ids["alice"], agent_team_id=rich.team_id,
        agent_project_id=rich.project_ids["APP"])
    await OxydeTeamMember.objects.create(team_id=rich.team_id, user_id=agent.id, role=TeamRole.ADMIN)
    resp = await client.get(f"/api/projects/{rich.project_ids['APP']}/export", headers=_headers(agent.id))
    assert resp.status_code == 403



# --------------------------------------------------------------------------
# PR #572 review


async def _move_attested_issue(rich):
    """APP-3 (attested and rejected under APP's run-tests ritual) moves to
    OPS, keeping them, as IssueMoveService does."""
    from oxyde import execute_raw
    # As a move does: out of its sprint, detached from its parent.
    await execute_raw("UPDATE issues SET project_id = ?, identifier = 'OPS-10', number = 10, "
                      "sprint_id = NULL, parent_id = NULL WHERE id = ?",
                      [rich.project_ids["OPS"], rich.issue_ids["APP-3"]])
    await execute_raw("UPDATE projects SET issue_count = 10 WHERE id = ?", [rich.project_ids["OPS"]])


@pytest.mark.asyncio
async def test_a_moved_issues_attestations_export(db, tmp_path):
    """C1: a team that moved an attested issue still exports, validly."""
    rich = await build_rich_team(default_root())
    await _move_attested_issue(rich)
    result, b = await _export(tmp_path, rich)
    with b:
        assert cb.validate(b) == []
        issues = _by(b, "issue", "identifier")
        assert any(a.issue == issues["OPS-10"].id for a in b.records("attestation"))
        assert any(r.issue == issues["OPS-10"].id for r in b.records("rejection"))


@pytest.mark.asyncio
async def test_project_bundles_say_what_they_leave_out(db, tmp_path):
    rich = await build_rich_team(default_root())
    await _move_attested_issue(rich)
    result, b = await _export(tmp_path, rich, "OPS", name="ops")
    with b:
        assert cb.validate(b) == []
        assert b.count("attestation") == 0 and b.count("rejection") == 0
        assert any("attestation(s) of rituals of projects outside" in n for n in b.manifest.notes)
        assert any("rejection(s) of rituals of projects outside" in n for n in b.manifest.notes)
        # One note per reason, with a count; never a raw row id.
        assert len(b.manifest.notes) == len(set(b.manifest.notes))
        for note in b.manifest.notes:
            assert not any(v in note for v in rich.issue_ids.values())


@pytest.mark.asyncio
async def test_document_artifact_refs_become_bundle_ids(db, tmp_path):
    """I2: a document ritual's artifact_ref is a document row id at the
    source; in the bundle it names the document by bundle ID."""
    from oxyde import execute_raw
    from app.enums import RitualArtifact
    from app.oxyde_models.document import OxydeDocument
    rich = await build_rich_team(default_root())
    spec = await OxydeDocument.objects.filter(title="Spec v2").first()
    await execute_raw("UPDATE rituals SET artifact = ? WHERE name = 'run-tests'", [RitualArtifact.DOCUMENT.name])
    await execute_raw("UPDATE ritual_attestations SET artifact_ref = ? WHERE issue_id = ?",
                      [spec.id, rich.issue_ids["APP-3"]])
    await execute_raw("UPDATE ritual_rejections SET artifact_ref = ?", ["not-a-document-here"])
    # Re-review N2: decided by the value, not the ritual's current
    # setting, which is switched off here after the fact.
    await execute_raw("UPDATE rituals SET artifact = NULL WHERE name = 'run-tests'")
    await execute_raw("UPDATE ritual_attestations SET artifact_ref = ? WHERE sprint_id IS NOT NULL",
                      ["https://ci.example/run/7"])
    await execute_raw("UPDATE rituals SET artifact = ? WHERE name = 'retro'", [RitualArtifact.DOCUMENT.name])
    _, b = await _export(tmp_path, rich)
    with b:
        assert cb.validate(b) == []
        docs = _by(b, "document", "title")
        att = next(a for a in b.records("attestation") if a.issue)
        assert att.artifact_ref == docs["Spec v2"].id
        # A URL stays a URL even though its ritual now wants documents.
        assert next(a for a in b.records("attestation") if a.sprint).artifact_ref == "https://ci.example/run/7"
        assert next(b.records("rejection")).artifact_ref is None
        assert spec.id not in (b.root / "attestations.jsonl").read_text()
        assert any("artifact reference" in n for n in b.manifest.notes)


@pytest.mark.asyncio
async def test_an_agent_scoped_to_a_foreign_project_is_exported_inactive(db, tmp_path):
    """I7: written with project=None it would read as team-wide."""
    from oxyde import execute_raw
    rich = await build_rich_team(default_root())
    await execute_raw("UPDATE users SET agent_project_id = ? WHERE id = ?",
                      [rich.project_ids["OPS"], rich.user_ids["bot"]])
    _, b = await _export(tmp_path, rich, "APP")
    with b:
        bot = _by(b, "person", "name")["Ziggy"]
        assert bot.is_agent and bot.project is None and not bot.is_active
        assert any("scoped to a project outside" in n for n in b.manifest.notes)


@pytest.mark.asyncio
async def test_a_damaged_blob_costs_its_attachment_not_the_export(db, tmp_path):
    """I6."""
    rich = await build_rich_team(default_root())
    for p in default_root().rglob("*"):
        if p.is_file():
            p.write_bytes(b"not what it was")
    result, b = await _export(tmp_path, rich)
    with b:
        assert b.count("attachment") == 0 and cb.validate(b) == []
        assert any("damaged" in n for n in b.manifest.notes)


@pytest.mark.asyncio
async def test_labels_named_by_ritual_conditions_go_with_a_project(db, tmp_path):
    """M9."""
    from oxyde import execute_raw
    rich = await build_rich_team(default_root())
    await execute_raw("UPDATE rituals SET conditions = ? WHERE name = 'retro'",
                      ['{"labels__contains": "unused"}'])
    _, b = await _export(tmp_path, rich, "APP")
    with b:
        assert {lbl.name for lbl in b.records("label")} == {"bug", "unused"}


@pytest.mark.asyncio
async def test_many_documents_stay_under_the_sql_variable_limit(db, tmp_path):
    """I3: 11,000 documents in a project; their ids are never inlined."""
    from oxyde import execute_raw
    rich = await build_rich_team(default_root())
    await execute_raw(
        "WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 11000) "
        "INSERT INTO documents (id, team_id, project_id, title, created_at, updated_at) "
        "SELECT 'bulk-' || i, ?, ?, 'Doc ' || i, '2026-01-01 00:00:00', '2026-01-01 00:00:00' FROM n",
        [rich.team_id, rich.project_ids["APP"]])
    _, b = await _export(tmp_path, rich, "APP")
    with b:
        assert b.count("document") == 11002


@pytest.mark.asyncio
async def test_keyset_paging_reads_every_row_once_with_nullable_keys(db, tmp_path, monkeypatch):
    """I4: keyset pages (PAGE=1) through orders with COALESCEd keys."""
    from app.services import bundle_export_service as svc
    monkeypatch.setattr(svc, "PAGE", 1)
    rich = await build_rich_team(default_root())
    _, b = await _export(tmp_path, rich)
    with b:
        assert cb.validate(b) == []
        assert b.count("attestation") == 2 and b.count("issue_relation") == 2 and b.count("label") == 2


@pytest.mark.asyncio
async def test_agents_cannot_export_even_as_admin(db, client):
    """M4."""
    from app.enums import TeamRole
    from app.oxyde_models.team import OxydeTeamMember
    rich = await build_rich_team(default_root())
    await OxydeTeamMember.objects.filter(team_id=rich.team_id, user_id=rich.user_ids["bot"]).update(
        role=TeamRole.ADMIN)
    resp = await client.get(f"/api/teams/{rich.team_id}/export", headers=_headers(rich.user_ids["bot"]))
    assert resp.status_code == 403
    assert resp.json()["detail"]["error_code"] == "export_admin_only"


def test_export_routes_refuse_app_sessions():
    """M4: a built-in app's session never exports (NotAppSession)."""
    import inspect
    from app.api import bundles
    from app.api.deps import NotAppSession
    for fn in (bundles.export_team, bundles.export_project):
        assert any(p.annotation is NotAppSession or p.annotation == "NotAppSession"
                   for p in inspect.signature(fn).parameters.values())


@pytest.mark.asyncio
async def test_too_many_exports_at_once(db, client, monkeypatch):
    from app.api import bundles
    rich = await build_rich_team(default_root())
    monkeypatch.setattr(bundles, "_running", bundles.MAX_CONCURRENT_EXPORTS)
    resp = await client.get(f"/api/teams/{rich.team_id}/export", headers=_headers(rich.user_ids["alice"]))
    assert resp.status_code == 429 and resp.json()["detail"]["error_code"] == "export_busy"
    assert resp.headers["retry-after"] == "60"


@pytest.mark.asyncio
async def test_an_invalid_export_is_never_sent(db, client, monkeypatch):
    from app.api import bundles
    rich = await build_rich_team(default_root())
    monkeypatch.setattr(bundles, "_check", lambda d: ["issues.jsonl:1: boom [dangling_ref]"])
    resp = await client.get(f"/api/teams/{rich.team_id}/export", headers=_headers(rich.user_ids["alice"]))
    assert resp.status_code == 500 and resp.json()["detail"]["error_code"] == "export_invalid"
    assert "boom" not in resp.text
    assert bundles._running == 0



@pytest.mark.asyncio
async def test_a_failed_export_frees_its_slot(db, client, monkeypatch):
    """Re-review N1: a failure anywhere, mkdtemp included, gives the slot
    back; so does a sent response."""
    from app.api import bundles
    rich = await build_rich_team(default_root())
    real = bundles.tempfile.mkdtemp

    def full(*a, **k):
        raise OSError(28, "No space left on device")

    monkeypatch.setattr(bundles.tempfile, "mkdtemp", full)
    for _ in range(3):
        with pytest.raises(OSError):
            await client.get(f"/api/teams/{rich.team_id}/export", headers=_headers(rich.user_ids["alice"]))
    assert bundles._running == 0
    monkeypatch.setattr(bundles.tempfile, "mkdtemp", real)
    resp = await client.get(f"/api/teams/{rich.team_id}/export", headers=_headers(rich.user_ids["alice"]))
    assert resp.status_code == 200 and bundles._running == 0


@pytest.mark.asyncio
async def test_conditions_that_are_not_an_object_do_not_fail_the_export(db, tmp_path):
    """Re-review N5."""
    from oxyde import execute_raw
    rich = await build_rich_team(default_root())
    await execute_raw("UPDATE rituals SET conditions = '[1, 2]' WHERE name = 'retro'")
    _, b = await _export(tmp_path, rich, "APP")
    with b:
        assert cb.validate(b) == []


def test_pages_refuses_a_query_it_would_corrupt():
    """Re-review N6."""
    import asyncio
    from app.services.bundle_export_service import BundleExporter
    e = BundleExporter(team_id="t")
    with pytest.raises(AssertionError):
        asyncio.run(e._pages("SELECT * FROM labels", [], "id").__anext__())
    with pytest.raises(AssertionError):
        asyncio.run(e._pages("SELECT * FROM labels WHERE a = 1 GROUP BY b", [], "id").__anext__())


@pytest.mark.asyncio
@pytest.mark.parametrize("range_header", ["bytes=999999999-", "bytes=abc", "bytes=0-10"])
async def test_a_range_header_neither_leaks_the_slot_nor_the_archive(db, client, range_header, tmp_path,
                                                                  monkeypatch):
    """Final re-review F1: FileResponse answers a bad Range without its
    background task; the export ignores Range and cleans up in finally.
    Its own temp root, so parallel workers' exports cannot interfere (V1)."""
    import tempfile
    from pathlib import Path
    from app.api import bundles
    root = tmp_path / "tmp"
    root.mkdir()
    monkeypatch.setattr(tempfile, "tempdir", str(root))
    rich = await build_rich_team(default_root())
    before = set(Path(tempfile.gettempdir()).glob("chaotic-export-*"))
    resp = await client.get(f"/api/teams/{rich.team_id}/export",
                            headers={**_headers(rich.user_ids["alice"]), "Range": range_header})
    assert resp.status_code == 200
    with cb.read_bytes(resp.content) as b:
        assert b.count("issue") == 5
    assert bundles._running == 0
    assert set(Path(tempfile.gettempdir()).glob("chaotic-export-*")) == before


@pytest.mark.asyncio
async def test_a_failed_send_still_cleans_up(db, monkeypatch):
    """The send failing (a client gone) still removes the archive and
    frees the slot."""
    from app.api import bundles
    rich = await build_rich_team(default_root())
    resp = await bundles._archive(team_id=rich.team_id, project_id=None, name="ENG")
    assert bundles._running == 1
    workdir = str(resp.path).rsplit("/", 1)[0]

    async def receive():
        return {"type": "http.disconnect"}

    async def send(message):
        raise OSError("client went away")

    with pytest.raises(OSError):
        await resp({"type": "http", "method": "GET", "headers": []}, receive, send)
    import os
    assert bundles._running == 0 and not os.path.exists(workdir)



@pytest.mark.asyncio
async def test_a_cancelled_send_still_cleans_up(db, tmp_path, monkeypatch):
    """Re-review V2: cancelled by an enclosing cancel scope mid-send, the
    cleanup is shielded and still runs."""
    import anyio
    import os
    import tempfile
    from app.api import bundles
    monkeypatch.setattr(tempfile, "tempdir", str(tmp_path))
    rich = await build_rich_team(default_root())
    resp = await bundles._archive(team_id=rich.team_id, project_id=None, name="ENG")
    workdir = str(resp.path).rsplit("/", 1)[0]

    async def receive():
        await anyio.sleep(10)
        return {"type": "http.disconnect"}

    async def send(message):
        await anyio.sleep(10)

    with anyio.move_on_after(0.05):
        await resp({"type": "http", "method": "GET", "headers": []}, receive, send)
    assert bundles._running == 0 and not os.path.exists(workdir)
