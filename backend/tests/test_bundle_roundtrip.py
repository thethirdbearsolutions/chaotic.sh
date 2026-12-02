"""Export, import into an empty instance, export again: the same bundle
(CHT-2116).

The fixture team (tests/bundle_fixture.py) has a row of every kind a
bundle carries. It is exported, the database is wiped to stand in for a
fresh instance, the bundle is imported, and the new team is exported
again. The two bundles must match record for record. The only
differences allowed are the instance-specific ones, each listed and
justified in ``_normalise``.

A second test keeps the bundle from drifting from the schema. Every
table and every column of the database must be either carried by the
bundle or listed here as deliberately not carried, with the reason. A
new table or column fails it until someone decides which, and then:

* carried: the export, the import and the fixture all handle it, or the
  round trip fails;
* not carried: it goes in the lists below with a reason (and, if it is
  a kind of thing people would expect to move, in the "never in a
  bundle" section of docs/bundle-format.md).

It runs in both of SQLite's journal modes the server uses: rollback
journal, as the test template is, and WAL, as production runs.
"""
from __future__ import annotations

import json

import pytest
from oxyde import execute_raw

import chaotic_bundle as cb
from app.services.attachment_service import default_root
from app.services.bundle_export_service import BundleExporter
from app.services.bundle_import_service import BundleImporter
from tests.bundle_fixture import build_rich_team

# ---------------------------------------------------------------------------
# What the bundle carries, table by table and column by column

# table -> {column: what carries it, or why not}. A column whose value is
# "carried" goes into the bundle and back into the database, and the round
# trip compares it. EXPORTED is a column the bundle carries but an import
# deliberately does not write back (a documented mapping, tested in
# test_bundle_import.py); any other value is the reason it is not carried.
CARRIED = "carried"
EXPORTED = "exported; the import maps it instead (CHT-2114 decisions)"
TABLES: dict[str, dict[str, str]] = {
    "teams": {
        "id": "instance id: becomes a bundle ID", "name": CARRIED, "key": CARRIED, "description": CARRIED,
        "logo_url": CARRIED, "created_at": CARRIED, "updated_at": CARRIED,
    },
    "users": {
        "id": "instance id: becomes a bundle ID", "name": CARRIED, "bio": CARRIED,
        "pronouns": CARRIED, "tagline": CARRIED, "created_at": CARRIED,
        # Placeholders and agents get rewritten addresses; placeholders are
        # never active.
        "email": EXPORTED, "is_active": EXPORTED,
        "is_agent": CARRIED, "kind": CARRIED, "parent_user_id": CARRIED, "agent_project_id": CARRIED,
        "agent_team_id": "implied: an agent of the bundle's team",
        "hashed_password": "a credential", "is_superuser": "an instance privilege",
        "avatar_url": "points at the source instance", "updated_at": "the account's, not the team's",
        "external_ref": "a harness session key of the source (docs: never in a bundle)",
        "registered_by_id": "registration bookkeeping of the source",
        "can_register": "a capability; the target grants it",
        "email_verified_at": "the source's verification, not the target's",
        "email_folded": "derived from email",
    },
    "team_members": {
        "id": "instance id", "team_id": "implied",
        # Memberships are not imported: only the importer joins.
        "user_id": EXPORTED, "role": EXPORTED, "joined_at": EXPORTED,
    },
    "labels": {
        "id": "instance id: becomes a bundle ID", "team_id": "implied", "name": CARRIED, "color": CARRIED,
        "description": CARRIED, "created_at": CARRIED,
    },
    "templates": {
        "id": "instance id: becomes a bundle ID", "team_id": "implied", "name": CARRIED,
        "description": CARRIED, "body": CARRIED, "created_at": CARRIED, "updated_at": CARRIED,
    },
    "projects": {
        "id": "instance id: becomes a bundle ID", "team_id": "implied", "name": CARRIED, "key": CARRIED,
        "description": CARRIED, "color": CARRIED, "icon": CARRIED, "lead_id": CARRIED, "issue_count": CARRIED,
        "estimate_scale": CARRIED, "unestimated_handling": CARRIED, "default_sprint_budget": CARRIED,
        "human_rituals_required": CARRIED, "require_estimate_on_claim": CARRIED, "created_at": CARRIED,
        "updated_at": CARRIED, "require_assignee_on_claim": CARRIED, "require_epic_on_close": CARRIED,
        "default_epic_id": CARRIED,
    },
    "sprints": {
        "id": "instance id: becomes a bundle ID", "project_id": CARRIED, "name": CARRIED,
        "description": CARRIED, "status": CARRIED, "activated_at": CARRIED, "closed_at": CARRIED,
        "budget": CARRIED, "points_spent": CARRIED, "limbo": CARRIED, "created_at": CARRIED,
        "updated_at": CARRIED, "budget_explicit": CARRIED,
    },
    "ritual_groups": {
        "id": "instance id: becomes a bundle ID", "project_id": CARRIED, "name": CARRIED,
        "selection_mode": CARRIED, "last_selected_ritual_id": CARRIED, "created_at": CARRIED,
    },
    "rituals": {
        "id": "instance id: becomes a bundle ID", "project_id": CARRIED, "name": CARRIED, "prompt": CARRIED,
        "trigger": CARRIED, "approval_mode": CARRIED, "note_required": CARRIED, "conditions": CARRIED,
        "weight": CARRIED, "percentage": CARRIED, "created_at": CARRIED, "updated_at": CARRIED,
        "is_active": CARRIED, "group_id": CARRIED, "artifact": CARRIED,
    },
    "issues": {
        "id": "instance id: becomes a bundle ID", "project_id": CARRIED, "identifier": CARRIED,
        "number": CARRIED, "title": CARRIED, "description": CARRIED, "status": CARRIED, "priority": CARRIED,
        "issue_type": CARRIED, "estimate": CARRIED, "assignee_id": CARRIED, "sprint_id": CARRIED,
        "parent_id": CARRIED, "due_date": CARRIED, "completed_at": CARRIED, "created_at": CARRIED,
        "updated_at": CARRIED, "creator_id": CARRIED, "claimed_at": CARRIED, "status_pinned": CARRIED,
        "lease_expires_at": "a live claim lease means nothing on another instance",
        "import_id": "the target's own import bookkeeping",
    },
    "issue_labels": {"issue_id": CARRIED, "label_id": CARRIED},
    "issue_aliases": {
        "id": "instance id: becomes a bundle ID", "identifier": CARRIED, "issue_id": CARRIED,
        "created_at": CARRIED, "project_id": "derived on import from the identifier",
        "number": "derived on import from the identifier",
    },
    "issue_relations": {
        "id": "instance id: becomes a bundle ID", "issue_id": CARRIED, "related_issue_id": CARRIED,
        "relation_type": CARRIED, "created_at": CARRIED,
    },
    "issue_description_revisions": {
        "id": "instance id: becomes a bundle ID", "issue_id": CARRIED, "version": CARRIED,
        "description": CARRIED, "author_id": CARRIED, "created_at": CARRIED,
    },
    "issue_comments": {
        "id": "instance id: becomes a bundle ID", "issue_id": CARRIED, "content": CARRIED,
        "created_at": CARRIED, "updated_at": CARRIED, "author_id": CARRIED,
    },
    "issue_activities": {
        "id": "instance id: becomes a bundle ID", "activity_type": CARRIED, "field_name": CARRIED,
        "old_value": CARRIED, "new_value": CARRIED, "created_at": CARRIED, "issue_id": CARRIED,
        "user_id": CARRIED,
    },
    "ritual_attestations": {
        "id": "instance id: becomes a bundle ID", "attested_by": CARRIED, "attested_at": CARRIED,
        "note": CARRIED, "approved_by": CARRIED, "approved_at": CARRIED, "ritual_id": CARRIED,
        "sprint_id": CARRIED, "issue_id": CARRIED, "artifact_ref": CARRIED,
    },
    "ritual_rejections": {
        "id": "instance id: becomes a bundle ID", "attested_at": CARRIED, "attestation_note": CARRIED,
        "artifact_ref": CARRIED, "rejected_at": CARRIED, "note": CARRIED, "superseded_at": CARRIED,
        "ritual_id": CARRIED, "issue_id": CARRIED, "attested_by_id": CARRIED, "rejected_by_id": CARRIED,
    },
    "budget_transactions": {
        "id": "instance id: becomes a bundle ID", "sprint_id": CARRIED, "issue_id": CARRIED,
        "user_id": CARRIED, "points": CARRIED, "tokens": CARRIED, "issue_identifier": CARRIED,
        "issue_title": CARRIED, "sprint_name": CARRIED, "created_at": CARRIED,
    },
    "attachments": {
        "id": "instance id: becomes a bundle ID", "sha256": CARRIED, "size": CARRIED,
        "content_type": CARRIED, "filename": CARRIED, "created_at": CARRIED, "issue_id": CARRIED,
        "comment_id": CARRIED, "uploader_id": CARRIED,
    },
    "documents": {
        "id": "instance id: becomes a bundle ID", "team_id": "implied", "project_id": CARRIED,
        "sprint_id": CARRIED, "title": CARRIED, "content": CARRIED, "icon": CARRIED, "created_at": CARRIED,
        "updated_at": CARRIED, "author_id": CARRIED, "import_id": "the target's own import bookkeeping",
    },
    "document_labels": {"document_id": CARRIED, "label_id": CARRIED},
    "document_issues": {
        "document_id": CARRIED, "issue_id": CARRIED,
        "created_at": "when a link was made is not shown anywhere (docs: never in a bundle)",
    },
    "document_revisions": {
        "id": "instance id: becomes a bundle ID", "document_id": CARRIED, "version": CARRIED,
        "title": CARRIED, "content": CARRIED, "author_id": CARRIED, "created_at": CARRIED,
    },
    "document_comments": {
        "id": "instance id: becomes a bundle ID", "document_id": CARRIED, "content": CARRIED,
        "created_at": CARRIED, "updated_at": CARRIED, "author_id": CARRIED,
    },
    "document_activities": {
        "id": "instance id: becomes a bundle ID", "team_id": "implied", "activity_type": CARRIED,
        "document_title": CARRIED, "document_icon": CARRIED, "created_at": CARRIED, "document_id": CARRIED,
        "user_id": CARRIED,
    },
}

# Tables no bundle carries, and why (docs/bundle-format.md, "What is never
# in a bundle").
NOT_CARRIED: dict[str, str] = {
    "api_keys": "credentials",
    "auth_tokens": "credentials",
    "holder_sessions": "sessions",
    "oauth_clients": "credentials and per-instance app registrations",
    "oauth_authorization_requests": "transient OAuth state",
    "email_verification_codes": "credentials",
    "team_invitations": "token-bearing; the target invites anew",
    "team_activities": "the source instance's audit log",
    "revocation_events": "the source instance's audit log",
    "inbox_entries": "per-user notification state",
    "push_devices": "per-device state",
    "push_preferences": "per-user settings of the source",
    "idempotency_records": "transient request bookkeeping",
    "ticket_limbo": "open claim/close intents are transient",
    "ticket_limbo_blockers": "open claim/close intents are transient",
    "user_avatars": "per-account images of the source",
    "imports": "the target's own import bookkeeping",
    "oxyde_migrations": "schema bookkeeping",
}


@pytest.mark.asyncio
async def test_every_table_and_column_is_carried_or_explained(db):
    tables = [r["name"] for r in await execute_raw(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")]
    unknown = sorted(set(tables) - set(TABLES) - set(NOT_CARRIED))
    assert not unknown, (f"new table(s) {unknown}: carry them in the bundle (export, import, fixture) and "
                         "list them in TABLES, or list them in NOT_CARRIED with the reason")
    assert not set(TABLES) & set(NOT_CARRIED)
    assert not (set(TABLES) | set(NOT_CARRIED)) - set(tables), "a listed table no longer exists"
    for table, columns in TABLES.items():
        actual = {r["name"] for r in await execute_raw(f'PRAGMA table_info("{table}")')}
        assert actual == set(columns), (
            f"{table}: columns {sorted(actual - set(columns))} are new and {sorted(set(columns) - actual)} are "
            "gone; decide for each whether the bundle carries it (and carry it) or why not")


@pytest.mark.asyncio
async def test_the_fixture_has_a_row_in_every_carried_table(db):
    """Without a row, the round trip below would pass a table the export
    or import forgot."""
    await build_rich_team(default_root())
    for table in TABLES:
        n = (await execute_raw(f'SELECT COUNT(*) AS n FROM "{table}"'))[0]["n"]
        assert n, f"tests/bundle_fixture.py writes no {table} row; add one"


# ---------------------------------------------------------------------------
# The round trip


async def _wipe() -> None:
    """Every row and every attachment file gone: an empty instance. The
    blob store too, or an import that never copied a file would pass
    (PR #574 review C1)."""
    import shutil
    shutil.rmtree(default_root(), ignore_errors=True)
    tables = [r["name"] for r in await execute_raw(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' "
        "AND name != 'oxyde_migrations'")]
    await execute_raw("PRAGMA foreign_keys = OFF")
    for t in tables:
        await execute_raw(f'DELETE FROM "{t}"')
    await execute_raw("PRAGMA foreign_keys = ON")


def _load(path) -> dict[str, list[dict]]:
    with cb.Bundle.open(path) as b:
        assert cb.validate(b) == []
        return {t.name: [r.model_dump(mode="json") for r in b.records(t.name)] for t in cb.RECORD_TYPES}


def _normalise(bundle: dict[str, list[dict]], importer: str = "Alice") -> dict[str, list[dict]]:
    """Take out what is instance-specific, and nothing else:

    * person bundle IDs: people are numbered by email, and placeholder
      and agent addresses are rewritten on import, so a person is named
      by their (unique, in the fixture) name instead, in every reference;
    * every person's email, team_role and joined_at (the EXPORTED columns:
      rewritten addresses, memberships not imported), and a human's
      is_active (placeholders are inactive);
    * the importer's own profile (bio, pronouns, tagline, created_at):
      their account here is the person, with its own;
    * the team's created_at and updated_at: the import creates the team.
    Everything else, every other bundle ID and every other person field
    included, must be identical.
    """
    name_of = {p["id"]: f"person:{p['name']}" for p in bundle["person"]}
    out: dict[str, list[dict]] = {}
    for rtype in cb.RECORD_TYPES:
        rows = []
        for rec in bundle[rtype.name]:
            rec = dict(rec)
            for field, target in rtype.refs.items():
                if target == "person" and rec.get(field) is not None:
                    rec[field] = name_of[rec[field]]
            if rtype.name == "issue_activity":
                rules = cb.activity_value_rules(rec["activity_type"], rec["field_name"])
                for rule, key in zip(rules, ("old_value", "new_value")):
                    if rule == "person" and rec[key] is not None:
                        rec[key] = name_of[rec[key]]
            if rtype.name == "person":
                for k in ("email", "team_role", "joined_at"):
                    rec.pop(k)
                if not rec["is_agent"]:
                    rec.pop("is_active")
                if rec["name"] == importer:
                    for k in ("bio", "pronouns", "tagline", "created_at"):
                        rec.pop(k)
                rec["id"] = f"person:{rec['name']}"
            if rtype.name == "team":
                rec.pop("created_at")
                rec.pop("updated_at")
            rows.append(rec)
        # People come out in a different order (by rewritten email); every
        # other type in the same order, which is part of what is checked.
        if rtype.name == "person":
            rows.sort(key=lambda r: json.dumps(r, sort_keys=True))
        out[rtype.name] = rows
    return out


@pytest.mark.asyncio
@pytest.mark.parametrize("journal", ["delete", "wal"])
async def test_export_import_export_gives_the_same_bundle(db, tmp_path, journal):
    from app.oxyde_models.user import OxydeUser
    await execute_raw(f"PRAGMA journal_mode = {journal}")
    rich = await build_rich_team(default_root())
    await BundleExporter(team_id=rich.team_id, instance_url="https://a.example").export(tmp_path / "one")

    await _wipe()
    # The importer is Alice, with an account on the new instance.
    importer = await OxydeUser.objects.create(email="alice@example.com", name="Alice", hashed_password="x")
    with cb.Bundle.open(tmp_path / "one") as bundle:
        imp = BundleImporter(bundle, importer=importer, team_id=None)
        result = await imp.run((await imp.plan())["plan_hash"])
    await BundleExporter(team_id=result["team"]["id"], instance_url="https://b.example").export(tmp_path / "two")

    one, two = _normalise(_load(tmp_path / "one")), _normalise(_load(tmp_path / "two"))
    for rtype in cb.RECORD_TYPES:
        assert one[rtype.name] == two[rtype.name], f"{rtype.name} changed in the round trip"
    # Every field of every record type holds a real value somewhere in the
    # first export: a field the exporter dropped (always null, empty or
    # its default) would pass the comparison above, both exports losing it
    # alike (PR #574 re-review).
    raw = _load(tmp_path / "one")
    # Fields a team bundle never fills, each covered elsewhere.
    never_in_a_team_bundle = {
        "issue_relation.related_identifier": "only a project bundle's (test_bundle_export.py asserts it)",
    }
    dull = []
    for rtype in cb.RECORD_TYPES:
        for name, info in rtype.model.model_fields.items():
            default = info.get_default(call_default_factory=True)
            if not any(rec.get(name) not in (None, [], {}, "") and rec.get(name) != default
                       for rec in raw[rtype.name]):
                if f"{rtype.name}.{name}" not in never_in_a_team_bundle:
                    dull.append(f"{rtype.name}.{name}")
    assert not dull, f"the export never fills: {', '.join(dull)}"
    # What each export left out, too (PR #574 review M3).
    with cb.Bundle.open(tmp_path / "one") as a, cb.Bundle.open(tmp_path / "two") as b:
        assert a.manifest.notes == b.manifest.notes
    # And the attachment bytes are the same bytes.
    for name in ("one", "two"):
        blobs = sorted(p.name for p in (tmp_path / name / "blobs").iterdir())
        assert blobs == [cb.Attachment.model_validate(one["attachment"][0]).sha256]
    if journal == "wal":
        await execute_raw("PRAGMA journal_mode = delete")


@pytest.mark.asyncio
async def test_the_fixture_sets_every_carried_column(db):
    """A carried column that is NULL or its default in every fixture row
    could be lost by export or import unnoticed (PR #574 review I2)."""
    await build_rich_team(default_root())
    dull = []
    for table, columns in TABLES.items():
        info = {r["name"]: r for r in await execute_raw(f'PRAGMA table_info("{table}")')}
        for col, how in columns.items():
            if how not in (CARRIED, EXPORTED):
                continue
            default = info[col]["dflt_value"]
            cond = f'"{col}" IS NOT NULL' + (f' AND NOT ("{col}" IS {default})' if default is not None else "")
            n = (await execute_raw(f'SELECT COUNT(*) AS n FROM "{table}" WHERE {cond}'))[0]["n"]
            if not n:
                dull.append(f"{table}.{col}")
    assert not dull, f"tests/bundle_fixture.py never sets: {', '.join(dull)}"
