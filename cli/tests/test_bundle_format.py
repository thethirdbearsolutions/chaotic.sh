"""The bundle format: writer, reader, archive, migrations, validation (CHT-2112)."""
from __future__ import annotations

import io
import json
import pathlib
import re
import tarfile
from datetime import datetime, timezone

import pytest
from pydantic import ValidationError

import chaotic_bundle as cb
from chaotic_bundle import migrations as mig
from chaotic_bundle.container import Bundle, BundleError, BundleWriter, pack

T0 = datetime(2026, 1, 2, 3, 4, 5, 678901, tzinfo=timezone.utc)
GEN = {"name": "test", "version": "0"}
DOCS = pathlib.Path(__file__).resolve().parents[2] / "docs" / "bundle-format.md"


def small_bundle(directory, *, scope="project", extra=None, blob=b"hello"):
    """A valid bundle with one of most things; returns the directory."""
    with BundleWriter(directory, scope=scope, generator=GEN, created_at=T0,
                      source={"team_key": "ENG", "project_keys": ["APP"]}) as w:
        w.add(cb.Team(id="team-1", key="ENG", name="Engineering", created_at=T0))
        w.add(cb.Person(id="person-1", name="Alice", email="alice@example.com", team_role="owner"))
        w.add(cb.Person(id="person-2", name="Bot", email="bot@agents.example", is_agent=True,
                        agent_kind="assistant", owner="person-1", team_role="member"))
        w.add(cb.Label(id="label-1", name="bug"))
        w.add(cb.Template(id="template-1", name="starter", body={"version": 1, "sections": {}}))
        w.add(cb.Project(id="project-1", key="APP", name="App", lead="person-1", issue_count=2,
                         default_epic="issue-1"))
        w.add(cb.Sprint(id="sprint-1", project="project-1", name="Sprint 1", status="active", limbo=True))
        w.add(cb.RitualGroup(id="ritual_group-1", project="project-1", name="g",
                             last_selected_ritual="ritual-1"))
        w.add(cb.Ritual(id="ritual-1", project="project-1", name="run-tests", prompt="Did you?",
                        trigger="ticket_close", group="ritual_group-1", conditions={"estimate__gte": 2}))
        w.add(cb.Issue(id="issue-1", project="project-1", number=1, identifier="APP-1", title="Epic",
                       issue_type="epic", creator="person-1", created_at=T0))
        w.add(cb.Issue(id="issue-2", project="project-1", number=2, identifier="APP-2", title="Child",
                       parent="issue-1", labels=["label-1"], sprint="sprint-1", assignee="person-2",
                       status="in_progress"))
        w.add(cb.IssueAlias(id="issue_alias-1", issue="issue-2", identifier="OLD-9"))
        w.add(cb.IssueRelation(id="issue_relation-1", issue="issue-2", related_issue="issue-1",
                               relation_type="blocks"))
        w.add(cb.IssueRelation(id="issue_relation-2", issue="issue-2", related_identifier="OPS-4"))
        w.add(cb.IssueRevision(id="issue_revision-1", issue="issue-1", version=1, author="person-1"))
        w.add(cb.IssueComment(id="issue_comment-1", issue="issue-2", author="person-2", content="hi"))
        w.add(cb.IssueActivity(id="issue_activity-1", issue="issue-2", actor="person-1",
                               activity_type="assigned", field_name="assignee_id", new_value="person-2"))
        w.add(cb.Attestation(id="attestation-1", ritual="ritual-1", issue="issue-2", attested_by="person-2"))
        w.add(cb.Rejection(id="rejection-1", ritual="ritual-1", issue="issue-2", note="no"))
        w.add(cb.BudgetTransaction(id="budget_transaction-1", sprint="sprint-1", issue="issue-2", points=3,
                                   issue_identifier="APP-2", issue_title="Child", sprint_name="Sprint 1"))
        sha = w.add_blob(blob)
        w.add(cb.Attachment(id="attachment-1", issue="issue-2", comment="issue_comment-1", sha256=sha,
                            size=len(blob), content_type="text/plain", filename="a.txt"))
        w.add(cb.Document(id="document-1", project="project-1", title="Doc", labels=["label-1"],
                          issues=["issue-1"]))
        w.add(cb.DocumentRevision(id="document_revision-1", document="document-1", version=1, title="Doc"))
        w.add(cb.DocumentComment(id="document_comment-1", document="document-1", content="c"))
        w.add(cb.DocumentActivity(id="document_activity-1", document=None, activity_type="doc_deleted",
                                  document_title="Gone"))
        for rec in extra or ():
            w.add(rec)
    return pathlib.Path(directory)


# --------------------------------------------------------------------------
# Writing and reading


def test_writer_lists_every_type_and_counts(tmp_path):
    d = small_bundle(tmp_path / "b")
    manifest = json.loads((d / "manifest.json").read_text())
    assert manifest["format"] == "chaotic-bundle"
    assert manifest["schema_version"] == cb.SCHEMA_VERSION
    assert set(manifest["files"]) == {t.file for t in cb.RECORD_TYPES}
    assert manifest["files"]["issues.jsonl"]["records"] == 2
    assert manifest["files"]["people.jsonl"]["records"] == 2
    assert manifest["blobs"] == {"count": 1, "bytes": 5}
    assert manifest["created_at"] == "2026-01-02T03:04:05.678901Z"


def test_records_round_trip_through_the_reader(tmp_path):
    d = small_bundle(tmp_path / "b")
    with Bundle.open(d) as b:
        issues = list(b.records("issue"))
        assert [i.identifier for i in issues] == ["APP-1", "APP-2"]
        assert issues[0].created_at == T0
        assert issues[1].labels == ["label-1"]
        assert cb.validate(b) == []
        sha = next(b.records("attachment")).sha256
        assert b.blob_path(sha).read_bytes() == b"hello"


def test_lines_are_canonical_json(tmp_path):
    d = small_bundle(tmp_path / "b")
    line = (d / "issues.jsonl").read_text().splitlines()[0]
    data = json.loads(line)
    assert line == json.dumps(data, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    assert data["created_at"] == "2026-01-02T03:04:05.678901Z"
    assert data["status"] == "backlog"  # the wire form, never "BACKLOG"


def test_naive_datetimes_are_utc_and_offsets_are_converted():
    a = cb.Issue(id="i", project="p", number=1, identifier="A-1", title="t",
                 created_at="2026-01-02T03:04:05")
    b = cb.Issue(id="i", project="p", number=1, identifier="A-1", title="t",
                 created_at="2026-01-02T05:04:05+02:00")
    assert a.created_at == b.created_at == datetime(2026, 1, 2, 3, 4, 5, tzinfo=timezone.utc)


def test_unknown_fields_and_enum_names_are_refused():
    with pytest.raises(ValidationError):
        cb.Issue(id="i", project="p", number=1, identifier="A-1", title="t", lease_expires_at=None)
    with pytest.raises(ValidationError):
        cb.Issue(id="i", project="p", number=1, identifier="A-1", title="t", status="IN_PROGRESS")
    with pytest.raises(ValidationError):
        cb.Issue(id="", project="p", number=1, identifier="A-1", title="t")


def test_person_has_no_credential_fields():
    fields = set(cb.Person.model_fields)
    for secret in ("hashed_password", "password", "api_key", "token", "is_superuser"):
        assert secret not in fields


def test_duplicate_ids_are_refused_as_written(tmp_path):
    with pytest.raises(BundleError, match="duplicate label id"):
        with BundleWriter(tmp_path / "b", scope="team", generator=GEN) as w:
            w.add(cb.Label(id="l", name="a"))
            w.add(cb.Label(id="l", name="b"))
    # No manifest: a failed write is not a bundle.
    assert not (tmp_path / "b" / "manifest.json").exists()


def test_writer_refuses_a_non_empty_directory(tmp_path):
    (tmp_path / "x").mkdir()
    (tmp_path / "x" / "f").write_text("")
    with pytest.raises(BundleError, match="not empty"):
        BundleWriter(tmp_path / "x", scope="team", generator=GEN)


def test_blobs_are_stored_once_and_checked(tmp_path):
    w = BundleWriter(tmp_path / "b", scope="team", generator=GEN)
    a = w.add_blob([b"he", b"llo"])
    assert w.add_blob(b"hello") == a
    with pytest.raises(BundleError, match="hash to"):
        w.add_blob(b"other", sha256=a)
    m = w.close()
    assert m.blobs.count == 1 and m.blobs.bytes == 5
    assert [p.name for p in (tmp_path / "b" / "blobs").iterdir()] == [a]


# --------------------------------------------------------------------------
# Archives


def test_pack_is_deterministic_and_reads_back(tmp_path):
    d = small_bundle(tmp_path / "b")
    one, two = io.BytesIO(), io.BytesIO()
    pack(d, one)
    pack(d, two)
    assert one.getvalue() == two.getvalue()
    with cb.read_bytes(one.getvalue()) as b:
        assert b.count("issue") == 2
        assert cb.validate(b) == []
        root = b.root
    assert not root.exists()  # the unpacked copy is gone once closed


def test_uncompressed_archive_and_top_level_directory(tmp_path):
    d = small_bundle(tmp_path / "b")
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w") as tar:
        tar.add(d, arcname="my-export")
    with cb.read_bytes(buf.getvalue()) as b:
        assert b.count("issue") == 2


def _tar_with(member: tarfile.TarInfo, data: bytes = b"") -> bytes:
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w") as tar:
        tar.addfile(member, io.BytesIO(data) if member.isfile() else None)
    return buf.getvalue()


@pytest.mark.parametrize("name", ["../evil", "/etc/evil", "a/../../evil"])
def test_archive_paths_cannot_escape(name):
    info = tarfile.TarInfo(name)
    info.size = 1
    with pytest.raises(BundleError, match="unsafe path"):
        cb.read_bytes(_tar_with(info, b"x"))


def test_archive_links_are_refused():
    info = tarfile.TarInfo("manifest.json")
    info.type = tarfile.SYMTYPE
    info.linkname = "/etc/passwd"
    with pytest.raises(BundleError, match="not a regular file"):
        cb.read_bytes(_tar_with(info))


def test_archive_size_cap(tmp_path):
    d = small_bundle(tmp_path / "b")
    buf = io.BytesIO()
    pack(d, buf)
    with pytest.raises(BundleError, match="unpacks to more than"):
        cb.read_bytes(buf.getvalue(), max_unpacked_bytes=100)


def test_garbage_is_not_a_bundle(tmp_path):
    with pytest.raises(BundleError):
        cb.read_bytes(b"this is not a tar archive at all")
    (tmp_path / "empty").mkdir()
    with pytest.raises(BundleError, match="no manifest.json"):
        Bundle.open(tmp_path / "empty")


# --------------------------------------------------------------------------
# Checksums and versions


def test_a_changed_file_fails_its_checksum(tmp_path):
    d = small_bundle(tmp_path / "b")
    p = d / "issues.jsonl"
    p.write_text(p.read_text().replace("Child", "Chilb"))
    with pytest.raises(BundleError, match="issues.jsonl does not match its checksum"):
        Bundle.open(d)
    Bundle.open(d, verify=False).close()


def test_a_changed_blob_fails(tmp_path):
    d = small_bundle(tmp_path / "b")
    blob = next((d / "blobs").iterdir())
    blob.write_bytes(b"jello")
    with pytest.raises(BundleError, match="does not match its own checksum"):
        Bundle.open(d)


def test_a_missing_listed_file_fails(tmp_path):
    d = small_bundle(tmp_path / "b")
    (d / "labels.jsonl").unlink()
    with pytest.raises(BundleError, match="labels.jsonl, which is missing"):
        Bundle.open(d)


def _set_version(d: pathlib.Path, version) -> None:
    m = json.loads((d / "manifest.json").read_text())
    m["schema_version"] = version
    (d / "manifest.json").write_text(json.dumps(m))


def test_a_newer_bundle_is_refused_by_version(tmp_path):
    d = small_bundle(tmp_path / "b")
    _set_version(d, cb.SCHEMA_VERSION + 1)
    # Even with fields this reader has never seen in the manifest.
    m = json.loads((d / "manifest.json").read_text())
    m["shiny_new_thing"] = True
    (d / "manifest.json").write_text(json.dumps(m))
    with pytest.raises(cb.BundleVersionError, match="upgrade Chaotic"):
        Bundle.open(d)


@pytest.mark.parametrize("version", [0, -1, "1", None, True])
def test_a_nonsense_version_is_refused(tmp_path, version):
    d = small_bundle(tmp_path / "b")
    _set_version(d, version)
    with pytest.raises(cb.BundleVersionError):
        Bundle.open(d)


def test_an_older_bundle_is_upgraded_as_it_is_read(tmp_path, monkeypatch):
    """The migration mechanism, exercised with a made-up version 2: today's
    bundle stands in for 'version 1', and a migration renames labels.jsonl
    and upper-cases every label name on the way to 'version 2'."""
    d = small_bundle(tmp_path / "b")

    def upgrade(type_name, record):
        if type_name == "label":
            return {**record, "name": record["name"].upper()}
        if type_name == "issue_alias":
            return None  # version 2 cannot say this
        return record

    fake = {1: mig.Migration(1, "test", upgrade=upgrade, rename_files={"labels.jsonl": "tags.jsonl"})}
    monkeypatch.setattr(mig, "SCHEMA_VERSION", 2)
    monkeypatch.setattr(cb.RECORD_TYPES_BY_NAME["label"], "file", "tags.jsonl")
    steps = mig.chain(1, 2, fake)
    with Bundle(d, Bundle._read_manifest(d), steps) as b:
        assert [r.name for r in b.records("label")] == ["BUG"]
        assert list(b.records("issue_alias")) == []


def test_chain_reports_a_gap():
    with pytest.raises(cb.BundleVersionError, match="no migration from bundle schema version 1 to 2"):
        mig.chain(1, 3, {2: mig.Migration(2, "x")})


# --------------------------------------------------------------------------
# Validation


def problems(d) -> set[str]:
    with Bundle.open(d, verify=False) as b:
        return {p.code for p in cb.validate(b)}


def _rewrite(d: pathlib.Path, file: str, fn) -> None:
    p = d / file
    lines = [json.loads(line) for line in p.read_text().splitlines()]
    p.write_text("".join(json.dumps(x) + "\n" for x in fn(lines)))


def test_a_valid_bundle_has_no_problems(tmp_path):
    assert problems(small_bundle(tmp_path / "b")) == set()


def test_dangling_references(tmp_path):
    d = small_bundle(tmp_path / "b", extra=[
        cb.IssueComment(id="issue_comment-9", issue="issue-404", content="x"),
    ])
    assert "dangling_ref" in problems(d)


def test_dangling_list_reference(tmp_path):
    d = small_bundle(tmp_path / "b")
    _rewrite(d, "issues.jsonl", lambda rows: [{**r, "labels": ["label-404"]} for r in rows])
    assert "dangling_ref" in problems(d)


def test_counts_must_match_the_manifest(tmp_path):
    d = small_bundle(tmp_path / "b")
    _rewrite(d, "labels.jsonl", lambda rows: rows + [{"id": "label-2", "name": "x"}])
    assert "count_mismatch" in problems(d)


def test_bad_record_is_reported_with_its_line(tmp_path):
    d = small_bundle(tmp_path / "b")
    _rewrite(d, "issues.jsonl", lambda rows: [rows[0], {**rows[1], "status": "nope"}])
    with Bundle.open(d, verify=False) as b:
        found = [p for p in cb.validate(b) if p.code == "invalid_record"]
    assert found and found[0].file == "issues.jsonl" and found[0].line == 2
    assert "issues.jsonl:2:" in str(found[0])


def test_parent_cycle(tmp_path):
    d = small_bundle(tmp_path / "b")
    _rewrite(d, "issues.jsonl", lambda rows: [{**rows[0], "parent": "issue-2"}, rows[1]])
    assert "parent_cycle" in problems(d)


def test_duplicate_numbers_and_count_ceiling(tmp_path):
    d = small_bundle(tmp_path / "b")
    _rewrite(d, "issues.jsonl", lambda rows: [rows[0], {**rows[1], "number": 1}])
    assert "duplicate_number" in problems(d)
    _rewrite(d, "issues.jsonl", lambda rows: [rows[0], {**rows[1], "number": 7}])
    assert "number_above_count" in problems(d)


def test_scope_and_team_rules(tmp_path):
    d = small_bundle(tmp_path / "b", extra=[cb.Project(id="project-2", key="OPS", name="Ops")])
    assert "project_count" in problems(d)  # a project bundle with two projects
    d2 = small_bundle(tmp_path / "c", extra=[cb.Team(id="team-2", key="OTH", name="Other")])
    assert "team_count" in problems(d2)


def test_agent_rules(tmp_path):
    d = small_bundle(tmp_path / "b", extra=[
        cb.Person(id="person-3", name="Orphan", is_agent=True),
        cb.Person(id="person-4", name="Sub", is_agent=True, owner="person-2"),
        cb.Person(id="person-5", name="Human", agent_kind="service"),
    ])
    assert {"agent_without_owner", "agent_owned_by_agent", "human_with_agent_fields"} <= problems(d)


def test_relation_and_attestation_rules(tmp_path):
    d = small_bundle(tmp_path / "b", extra=[
        cb.IssueRelation(id="issue_relation-8", issue="issue-1"),
        cb.IssueRelation(id="issue_relation-9", issue="issue-1", related_issue="issue-1"),
        cb.Attestation(id="attestation-9", ritual="ritual-1", issue="issue-1", sprint="sprint-1"),
    ])
    assert {"relation_sides", "self_relation", "attestation_subject"} <= problems(d)


def test_duplicate_keys_names_and_versions(tmp_path):
    d = small_bundle(tmp_path / "b", scope="team", extra=[
        cb.Project(id="project-2", key="APP", name="Again"),
        cb.Label(id="label-2", name="bug"),
        cb.IssueRevision(id="issue_revision-2", issue="issue-1", version=1),
    ])
    assert {"duplicate_key", "duplicate_name", "duplicate_version"} <= problems(d)


def test_missing_blob(tmp_path):
    d = small_bundle(tmp_path / "b")
    for p in (d / "blobs").iterdir():
        p.unlink()
    assert "missing_blob" in problems(d)


def test_problem_list_is_capped(tmp_path):
    d = small_bundle(tmp_path / "b", scope="team", extra=[
        cb.IssueComment(id=f"issue_comment-x{i}", issue="nope", content="x") for i in range(300)
    ])
    with Bundle.open(d) as b:
        found = cb.validate(b)
    assert len(found) == 201 and found[-1].code == "too_many_problems"


# --------------------------------------------------------------------------
# The spec and the code say the same thing


def test_spec_documents_every_record_type_and_field():
    """docs/bundle-format.md has a section per record type listing every
    field, so the spec cannot drift from schema.py unnoticed."""
    text = DOCS.read_text()
    for rtype in cb.RECORD_TYPES:
        m = re.search(rf"^### `{re.escape(rtype.file)}`.*?(?=^### |\Z)", text, re.M | re.S)
        assert m, f"docs/bundle-format.md has no section for {rtype.file}"
        section = m.group(0)
        for field in rtype.model.model_fields:
            assert f"`{field}`" in section, f"{rtype.file}: field {field} is not documented"
    assert f"schema version {cb.SCHEMA_VERSION}" in text.lower()


def test_every_reference_field_is_declared():
    """A field holding a bundle ID is listed in its type's refs, so the
    validator checks it and the importer remaps it."""
    ref_like = re.compile(r"^(owner|project|lead|default_epic|sprint|group|last_selected_ritual|issue|"
                          r"related_issue|parent|assignee|creator|author|actor|ritual|attested_by|"
                          r"approved_by|rejected_by|uploader|comment|document|labels|issues)$")
    for rtype in cb.RECORD_TYPES:
        for field in rtype.model.model_fields:
            if ref_like.match(field):
                assert field in rtype.refs, f"{rtype.name}.{field} looks like a reference but is not declared"
        for field in rtype.refs:
            assert field in rtype.model.model_fields


def test_package_imports_nothing_from_either_host():
    root = pathlib.Path(cb.__file__).parent
    bad = []
    for path in root.rglob("*.py"):
        for line in path.read_text().splitlines():
            if re.match(r"\s*(from|import)\s+(cli|app|fastapi|click|httpx|mcp|chaotic_mcp_tools)\b", line):
                bad.append(f"{path.relative_to(root)}: {line.strip()}")
    assert bad == [], bad
