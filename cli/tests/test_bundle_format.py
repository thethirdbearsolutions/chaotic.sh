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


def test_person_fields_are_exactly_an_identity():
    """An allowlist, not a denylist: any field added to Person must be
    added here too, by someone deciding it is not a credential."""
    assert set(cb.Person.model_fields) == {
        "id", "name", "email", "is_agent", "agent_kind", "owner", "project", "team_role",
        "joined_at", "is_active", "bio", "pronouns", "tagline", "created_at",
    }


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
    """Two bundles written independently from the same records pack to the
    same bytes, compressed or not, whatever else lies in the directory."""
    d = small_bundle(tmp_path / "b")
    d2 = small_bundle(tmp_path / "c")
    (d2 / ".DS_Store").write_text("junk")  # not packed
    one, two = io.BytesIO(), io.BytesIO()
    pack(d, one)
    pack(d2, two)
    assert one.getvalue() == two.getvalue()
    plain1, plain2 = io.BytesIO(), io.BytesIO()
    pack(d, plain1, compress=False)
    pack(d2, plain2, compress=False)
    assert plain1.getvalue() == plain2.getvalue()
    with tarfile.open(fileobj=io.BytesIO(one.getvalue())) as tar:
        names = tar.getnames()
    assert names[0] == "manifest.json" and ".DS_Store" not in names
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
    """The migration mechanism, end to end through Bundle.open, with a
    made-up version 2: today's bundle stands in for 'version 1', and the
    migration renames the label type and file, upper-cases label names,
    drops aliases, and adds a manifest note."""
    d = small_bundle(tmp_path / "b")
    seen_names = []

    def upgrade(type_name, record):
        seen_names.append(type_name)
        if type_name == "label":  # the name at version 1
            return {**record, "name": record["name"].upper()}
        if type_name == "issue_alias":
            return None  # version 2 cannot say this
        return record

    def manifest(raw):
        return {**raw, "notes": raw["notes"] + ["upgraded"]}

    fake = {1: mig.Migration(1, "test", upgrade=upgrade, upgrade_manifest=manifest,
                             rename_files={"labels.jsonl": "tags.jsonl"}, rename_types={"label": "tag"})}
    monkeypatch.setattr(cb.schema, "SCHEMA_VERSION", 2)
    monkeypatch.setattr(cb.RECORD_TYPES_BY_NAME["label"], "file", "tags.jsonl")
    monkeypatch.setattr(cb.RECORD_TYPES_BY_NAME["label"], "name", "tag")
    monkeypatch.setitem(cb.RECORD_TYPES_BY_NAME, "tag", cb.RECORD_TYPES_BY_NAME["label"])
    with Bundle.open(d, migrations=fake) as b:
        assert b.source_version == 1 and b.manifest.schema_version == 2
        assert b.manifest.notes == ["upgraded"]
        assert b.manifest.count("tag") == 1
        assert [r.name for r in b.records("tag")] == ["BUG"]
        assert "label" in seen_names
        assert list(b.records("issue_alias")) == []
    # Without the migration, version 1 is a gap to a reader of version 2.
    with pytest.raises(cb.BundleVersionError, match="no migration from bundle schema version 1 to 2"):
        Bundle.open(d)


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


def test_references_are_read_off_the_annotations():
    """RecordType.refs comes from the Ref(...) annotations, so no
    reference can go unchecked by the validator or unmapped by an import."""
    issue = cb.RECORD_TYPES_BY_NAME["issue"]
    assert issue.refs == {"project": "project", "assignee": "person", "creator": "person",
                          "sprint": "sprint", "parent": "issue", "labels": "label"}
    assert issue.list_refs == {"labels"}
    assert cb.RECORD_TYPES_BY_NAME["document"].list_refs == {"labels", "issues"}
    assert cb.RECORD_TYPES_BY_NAME["attachment"].refs["comment"] == "issue_comment"
    for rtype in cb.RECORD_TYPES:
        for target in rtype.refs.values():
            assert target in cb.RECORD_TYPES_BY_NAME
        assert "id" not in rtype.refs


def test_package_imports_nothing_from_either_host():
    root = pathlib.Path(cb.__file__).parent
    bad = []
    for path in root.rglob("*.py"):
        for line in path.read_text().splitlines():
            if re.match(r"\s*(from|import)\s+(cli|app|fastapi|click|httpx|mcp|chaotic_mcp_tools)\b", line):
                bad.append(f"{path.relative_to(root)}: {line.strip()}")
    assert bad == [], bad


# --------------------------------------------------------------------------
# Hostile and damaged input (PR #571 review)


def _tar(*members: tuple[tarfile.TarInfo, bytes | None], fmt=tarfile.PAX_FORMAT, gz=False) -> bytes:
    buf = io.BytesIO()
    mode = "w:gz" if gz else "w"
    with tarfile.open(fileobj=buf, mode=mode, format=fmt) as tar:
        for info, data in members:
            tar.addfile(info, io.BytesIO(data) if data is not None else None)
    return buf.getvalue()


def _member(name, data=b"x", type_=tarfile.REGTYPE):
    info = tarfile.TarInfo(name)
    info.type = type_
    info.size = len(data) if type_ == tarfile.REGTYPE else 0
    return info, (data if type_ == tarfile.REGTYPE else None)


def test_a_huge_pax_header_is_refused_without_reading_it():
    """C1: a small .tar.gz whose PAX header is far larger than any bundle
    needs. tarfile reads a header whole before any member check can see
    it; the bounded reader refuses that read itself, so the size of the
    header (here 32 MB, from a few KB of gzip) never reaches memory."""
    info = tarfile.TarInfo("manifest.json")
    info.pax_headers = {"comment": "x" * (32 * 1024 * 1024)}
    data = _tar((info, b""), gz=True)
    assert len(data) < 256 * 1024
    with pytest.raises(BundleError, match="header too large"):
        cb.read_bytes(data)


@pytest.mark.parametrize("type_", [tarfile.LNKTYPE, tarfile.CHRTYPE, tarfile.FIFOTYPE, tarfile.BLKTYPE])
def test_hard_links_devices_and_fifos_are_refused(type_):
    info, data = _member("manifest.json", type_=type_)
    info.linkname = "elsewhere"
    with pytest.raises(BundleError, match="not a regular file"):
        cb.read_bytes(_tar((info, data)))


@pytest.mark.parametrize("name", ["C:/evil", "c:evil", "a\\..\\evil", "blobs\\x"])
def test_windows_style_names_are_refused(name):
    with pytest.raises(BundleError, match="unsafe path"):
        cb.read_bytes(_tar(_member(name)))


def test_a_colon_in_the_top_level_directory_is_fine(tmp_path):
    d = small_bundle(tmp_path / "b")
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w") as tar:
        tar.add(d, arcname="ENG-2026-12-02T12:00:00Z")
    with cb.read_bytes(buf.getvalue()) as b:
        assert b.count("issue") == 2


def test_a_member_twice_is_refused():
    with pytest.raises(BundleError, match="appears twice"):
        cb.read_bytes(_tar(_member("manifest.json"), _member("./manifest.json")))


def test_member_cap():
    with pytest.raises(BundleError, match="more than 3 members"):
        cb.read_bytes(_tar(*(_member(f"f{i}") for i in range(5))), max_members=3)


@pytest.mark.parametrize("mode", ["w:bz2", "w:xz"])
def test_only_gzip_or_plain_tar(tmp_path, mode):
    d = small_bundle(tmp_path / "b")
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode=mode) as tar:
        tar.add(d, arcname=".")
    with pytest.raises(BundleError, match="not a bundle archive"):
        cb.read_bytes(buf.getvalue())


def test_unlisted_and_unknown_files_are_refused(tmp_path):
    d = small_bundle(tmp_path / "b")
    (d / "extra.jsonl").write_text("")
    with pytest.raises(BundleError, match="extra.jsonl is in the bundle but not in manifest.json"):
        Bundle.open(d)
    (d / "extra.jsonl").unlink()
    m = json.loads((d / "manifest.json").read_text())
    m["files"]["nonsense.jsonl"] = m["files"]["labels.jsonl"]
    (d / "manifest.json").write_text(json.dumps(m))
    with pytest.raises(BundleError, match="not part of a bundle: nonsense.jsonl"):
        Bundle.open(d)


def test_a_record_file_left_out_of_the_manifest_is_refused(tmp_path):
    """I2: dropping issue_comments.jsonl from the manifest (and the disk)
    must not read as 'no comments'."""
    d = small_bundle(tmp_path / "b")
    m = json.loads((d / "manifest.json").read_text())
    del m["files"]["issue_comments.jsonl"]
    (d / "manifest.json").write_text(json.dumps(m))
    (d / "issue_comments.jsonl").unlink()
    with pytest.raises(BundleError, match="does not list issue_comments.jsonl"):
        Bundle.open(d)


def test_odd_things_in_blobs_are_refused(tmp_path):
    d = small_bundle(tmp_path / "b")
    (d / "blobs" / "sub").mkdir()
    with pytest.raises(BundleError, match="is not a blob"):
        Bundle.open(d)
    (d / "blobs" / "sub").rmdir()
    blob = next((d / "blobs").iterdir())
    target = tmp_path / "outside"
    target.write_bytes(blob.read_bytes())
    blob.unlink()
    blob.symlink_to(target)
    with pytest.raises(BundleError, match="is not a blob"):
        Bundle.open(d)


def test_a_symlinked_record_file_is_refused(tmp_path):
    d = small_bundle(tmp_path / "b")
    real = tmp_path / "labels-elsewhere.jsonl"
    real.write_bytes((d / "labels.jsonl").read_bytes())
    (d / "labels.jsonl").unlink()
    (d / "labels.jsonl").symlink_to(real)
    with pytest.raises(BundleError, match="not a regular file"):
        Bundle.open(d)


def _deep(n):
    return "[" * n + "]" * n


def test_deeply_nested_json_is_a_problem_not_a_crash(tmp_path):
    """I1: legal JSON nested past the parser's recursion limit."""
    d = small_bundle(tmp_path / "b")
    p = d / "templates.jsonl"
    line = json.loads(p.read_text())
    text = json.dumps(line).replace('"sections": {}', f'"sections": {_deep(100000)}')
    p.write_text(text + "\n")
    with Bundle.open(d, verify=False) as b:
        found = cb.validate(b)
        assert any(pr.code == "unreadable_line" and "nested too deeply" in pr.message for pr in found)
        with pytest.raises(BundleError, match="nested too deeply"):
            list(b.records("template"))


def test_nan_is_refused_both_ways(tmp_path):
    """M2: NaN is not JSON."""
    with pytest.raises(ValidationError):
        cb.Ritual(id="r", project="p", name="n", prompt="p", weight=float("nan"))
    line = cb.encode_record(cb.Template(id="t", name="n", body={"x": float("inf")}))
    assert b"Infinity" not in line and b"NaN" not in line
    d = small_bundle(tmp_path / "b")
    (d / "templates.jsonl").write_text('{"id":"t","name":"n","body":{"x":NaN}}\n')
    with Bundle.open(d, verify=False) as b:
        assert any("NaN is not allowed" in pr.message for pr in cb.validate(b))


def test_a_lone_surrogate_is_written_escaped_and_reads_back():
    """M1: UTF-8 cannot hold it; ASCII-escaped JSON can."""
    c = cb.IssueComment(id="c", issue="i", content="bad \ud800 here")
    line = cb.encode_record(c)
    assert b"\\ud800" in line
    assert json.loads(line)["content"] == "bad \ud800 here"


def test_one_bad_line_does_not_hide_the_rest(tmp_path):
    """M10: a broken line is reported; the lines after it are still checked."""
    d = small_bundle(tmp_path / "b")
    p = d / "issues.jsonl"
    lines = p.read_text().splitlines()
    p.write_text(lines[0] + "\n{not json\n" + lines[1] + "\n")
    with Bundle.open(d, verify=False) as b:
        codes = [pr.code for pr in cb.validate(b)]
    assert "unreadable_line" in codes
    assert "dangling_ref" not in codes  # issue-2 was still read


def test_overlong_line(tmp_path, monkeypatch):
    from chaotic_bundle import container
    monkeypatch.setattr(container, "MAX_LINE_BYTES", 100)
    d = small_bundle(tmp_path / "b")
    with Bundle.open(d, verify=False) as b:
        assert any("longer than 100 bytes" in pr.message for pr in cb.validate(b))


@pytest.mark.parametrize("text,expected", [
    ("2026-01-02T03:04:05.123456789Z", datetime(2026, 1, 2, 3, 4, 5, 123456, tzinfo=timezone.utc)),
    ("2026-01-02T03:04:05.1Z", datetime(2026, 1, 2, 3, 4, 5, 100000, tzinfo=timezone.utc)),
    ("2026-01-02T03:04:05.12+0100", datetime(2026, 1, 2, 2, 4, 5, 120000, tzinfo=timezone.utc)),
    ("2026-01-02 03:04", datetime(2026, 1, 2, 3, 4, tzinfo=timezone.utc)),
])
def test_datetimes_with_any_fraction(text, expected):
    """I7: nanoseconds (beads), one or two digits, compact offsets, on
    every Python the CLI supports."""
    assert cb.Issue(id="i", project="p", number=1, identifier="A-1", title="t", created_at=text).created_at == expected


def test_early_years_round_trip():
    """M8: a year below 1000 keeps four digits."""
    i = cb.Issue(id="i", project="p", number=1, identifier="A-1", title="t", created_at="0099-01-01T00:00:00Z")
    line = cb.encode_record(i)
    assert b'"0099-01-01T00:00:00.000000Z"' in line
    assert cb.Issue.model_validate_json(line).created_at == i.created_at


def test_value_constraints():
    """M7: what the backend would refuse at import is refused here."""
    with pytest.raises(ValidationError):
        cb.Issue(id="i", project="p", number=1, identifier="A-1", title="t", estimate=-1)
    with pytest.raises(ValidationError):
        cb.Issue(id="i", project="p", number=1, identifier="A-1", title="")
    with pytest.raises(ValidationError):
        cb.Project(id="p", key="lower", name="n")
    # Colours stay free text, as in the backend (re-review N1).
    assert cb.Label(id="l", name="n", color="red").color == "red"
    assert cb.Project(id="p", key="APP", name="n", color="").color == ""
    with pytest.raises(ValidationError):
        cb.Person(id="p", name="n", email="not-an-email")
    with pytest.raises(ValidationError):
        cb.Sprint(id="s", project="p", name="n", budget=-5)


def test_more_validation_rules(tmp_path):
    """I3 and I4: database constraints and same-project rules."""
    d = small_bundle(tmp_path / "b", extra=[
        cb.Sprint(id="sprint-2", project="project-1", name="Also active", status="active"),
        cb.Attestation(id="attestation-2", ritual="ritual-1", issue="issue-2"),
        cb.Rejection(id="rejection-2", ritual="ritual-1", issue="issue-2", note="again"),
        cb.IssueRelation(id="issue_relation-3", issue="issue-2", related_issue="issue-1"),
        cb.IssueRelation(id="issue_relation-4", issue="issue-2", related_identifier="APP-2"),
        cb.IssueAlias(id="issue_alias-2", issue="issue-1", identifier="APP-2"),
        cb.IssueAlias(id="issue_alias-3", issue="issue-1", identifier="APP-40"),
        cb.Person(id="person-9", name="Dup", email="ALICE@example.com"),
        cb.IssueComment(id="issue_comment-2", issue="issue-1", content="on another issue"),
    ])
    found = problems(d)
    assert {"active_sprints", "duplicate_attestation", "duplicate_rejection", "duplicate_relation",
            "self_relation", "duplicate_identifier", "alias_above_count", "duplicate_email"} <= found


def test_cross_project_references(tmp_path):
    d = small_bundle(tmp_path / "b", scope="team", extra=[
        cb.Project(id="project-2", key="OPS", name="Ops", issue_count=1),
        cb.Sprint(id="sprint-9", project="project-2", name="Ops sprint"),
        cb.Issue(id="issue-9", project="project-2", number=1, identifier="OPS-1", title="x",
                 parent="issue-1", sprint="sprint-1"),
        cb.Ritual(id="ritual-9", project="project-2", name="r", prompt="p", group="ritual_group-1"),
        cb.Document(id="document-9", project="project-2", sprint="sprint-1", title="d"),
    ])
    assert "cross_project_ref" in problems(d)
    with Bundle.open(d) as b:
        messages = [p.message for p in cb.validate(b) if p.code == "cross_project_ref"]
    assert len(messages) == 4  # issue sprint, issue parent, ritual group, document sprint


def test_attachment_comment_on_another_issue(tmp_path):
    d = small_bundle(tmp_path / "b")
    _rewrite(d, "attachments.jsonl", lambda rows: [{**rows[0], "issue": "issue-1"}])
    assert "cross_issue_ref" in problems(d)


def test_duplicate_list_entries(tmp_path):
    d = small_bundle(tmp_path / "b")
    _rewrite(d, "issues.jsonl", lambda rows: [rows[0], {**rows[1], "labels": ["label-1", "label-1"]}])
    assert "duplicate_ref" in problems(d)


def test_blob_size_and_template_names(tmp_path):
    d = small_bundle(tmp_path / "b", scope="team", extra=[
        cb.Template(id="template-2", name="starter", body={}),
    ])
    _rewrite(d, "attachments.jsonl", lambda rows: [{**rows[0], "size": 999}])
    assert {"blob_size", "duplicate_name"} <= problems(d)


def test_validator_keeps_no_text(tmp_path, monkeypatch):
    """I5: what validate() holds per record is ids and a few small
    fields, never descriptions or comment bodies."""
    import sys
    v = sys.modules["chaotic_bundle.validate"]
    kept = []
    real = v._Slim.__init__

    def spy(self, line, values):
        kept.append(values)
        real(self, line, values)

    monkeypatch.setattr(v._Slim, "__init__", spy)
    d = small_bundle(tmp_path / "b")
    with Bundle.open(d) as b:
        cb.validate(b)
    assert kept
    for values in kept:
        assert not {"description", "content", "body", "prompt", "note", "title"} & set(values)


# --------------------------------------------------------------------------
# PR #571 re-review


def test_pack_refuses_a_manifest_naming_outside_files(tmp_path):
    """N2: pack() packs only the known record files, so a manifest cannot
    pull ../secret or an absolute path into the archive."""
    d = small_bundle(tmp_path / "b")
    (tmp_path / "secret.txt").write_text("secret")
    m = json.loads((d / "manifest.json").read_text())
    for name in ("../secret.txt", str(tmp_path / "secret.txt")):
        bad = dict(m, files={**m["files"], name: m["files"]["labels.jsonl"]})
        (d / "manifest.json").write_text(json.dumps(bad))
        with pytest.raises(BundleError, match="not part of a bundle"):
            pack(d, io.BytesIO())


@pytest.mark.parametrize("text,expected", [
    ("2024-05-01", datetime(2024, 5, 1, tzinfo=timezone.utc)),
    ("2024-05-01T10:00:00+00", datetime(2024, 5, 1, 10, tzinfo=timezone.utc)),
    ("2024-05-01 10:00:00-05", datetime(2024, 5, 1, 15, tzinfo=timezone.utc)),
])
def test_bare_dates_and_hour_offsets(text, expected):
    """N3: Linear's date-only due dates, PostgreSQL's +00 offsets."""
    assert cb.Issue(id="i", project="p", number=1, identifier="A-1", title="t", due_date=text).due_date == expected


def test_tar_of_dot_reads(tmp_path):
    """N7: `tar czf b.tgz -C dir .` has a '.' member."""
    d = small_bundle(tmp_path / "b")
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz") as tar:
        tar.add(d, arcname=".")
    with cb.read_bytes(buf.getvalue()) as b:
        assert b.count("issue") == 2


def test_hidden_files_are_ignored(tmp_path):
    """N8: a Finder .DS_Store neither breaks opening nor gets packed."""
    d = small_bundle(tmp_path / "b")
    (d / ".DS_Store").write_bytes(b"junk")
    (d / "blobs" / ".DS_Store").write_bytes(b"junk")
    with Bundle.open(d) as b:
        assert cb.validate(b) == []
    buf = io.BytesIO()
    pack(d, buf)
    with tarfile.open(fileobj=io.BytesIO(buf.getvalue())) as tar:
        assert not any(".DS_Store" in n for n in tar.getnames())


def test_activity_rules(tmp_path):
    """N5: excluded activity types, wire-form enum values, and id values
    as references."""
    d = small_bundle(tmp_path / "b", extra=[
        cb.IssueActivity(id="issue_activity-2", issue="issue-1", activity_type="email_delivery_failed",
                         field_name="email", new_value="bob@example.com"),
        cb.IssueActivity(id="issue_activity-3", issue="issue-1", activity_type="status_changed",
                         field_name="status", old_value="BACKLOG", new_value="todo"),
        cb.IssueActivity(id="issue_activity-4", issue="issue-1", activity_type="assigned",
                         field_name="assignee_id", new_value="person-404"),
    ])
    assert {"excluded_activity", "activity_enum", "dangling_ref"} <= problems(d)


def test_relation_by_identifier_to_an_issue_in_the_bundle_counts_as_a_duplicate(tmp_path):
    """N6: issue-2 already relates to issue-1 (APP-1) by bundle id."""
    d = small_bundle(tmp_path / "b", extra=[
        cb.IssueRelation(id="issue_relation-7", issue="issue-2", related_identifier="APP-1"),
    ])
    assert "duplicate_relation" in problems(d)


def test_duplicate_issue_identifiers_are_reported_on_issues(tmp_path):
    d = small_bundle(tmp_path / "b")
    _rewrite(d, "issues.jsonl", lambda rows: [rows[0], {**rows[1], "identifier": "APP-1"}])
    with Bundle.open(d, verify=False) as b:
        dup = [p for p in cb.validate(b) if p.code == "duplicate_identifier"]
    assert dup and dup[0].file == "issues.jsonl"


def test_default_epic_must_be_an_epic_and_attestations_match_triggers(tmp_path):
    d = small_bundle(tmp_path / "b", extra=[
        cb.Attestation(id="attestation-5", ritual="ritual-1", sprint="sprint-1"),  # a ticket_close ritual
    ])
    _rewrite(d, "projects.jsonl", lambda rows: [{**rows[0], "default_epic": "issue-2"}])
    assert {"default_epic_not_epic", "attestation_subject"} <= problems(d)


def test_old_bundles_must_list_their_files_and_types_can_come_and_go(tmp_path, monkeypatch):
    """N4: at an older version the file list is still exact: a v1 bundle
    missing a v1 file is refused; a file added in v2 is not expected of
    it; a file removed in v2 is still allowed in it."""
    d = small_bundle(tmp_path / "b")
    fake = {1: mig.Migration(1, "adds widgets, drops aliases",
                             added_files=frozenset({"widgets.jsonl"}),
                             removed_files=frozenset({"issue_aliases.jsonl"}))}
    from chaotic_bundle import schema
    widget = schema.RecordType("label", cb.Label)  # stand-in model
    widget.name, widget.file = "widget", "widgets.jsonl"
    monkeypatch.setattr(cb.schema, "SCHEMA_VERSION", 2)
    types = tuple(t for t in cb.RECORD_TYPES if t.name != "issue_alias") + (widget,)
    from chaotic_bundle import container
    monkeypatch.setattr(container, "RECORD_TYPES", types)
    with Bundle.open(d, migrations=fake) as b:
        assert b.manifest.schema_version == 2
    m = json.loads((d / "manifest.json").read_text())
    del m["files"]["issue_comments.jsonl"]
    (d / "manifest.json").write_text(json.dumps(m))
    (d / "issue_comments.jsonl").unlink()
    with pytest.raises(BundleError, match="does not list issue_comments.jsonl"):
        Bundle.open(d, migrations=fake)


def test_ritual_and_move_activities_are_free_text(tmp_path):
    """F1: a ritual named like a field, and a move's identifiers, are not
    held to the field rules; intent_canceled's old_value is a person."""
    d = small_bundle(tmp_path / "b", extra=[
        cb.IssueActivity(id="issue_activity-2", issue="issue-1", activity_type="ritual_attested",
                         field_name="status", new_value="All green"),
        cb.IssueActivity(id="issue_activity-3", issue="issue-1", activity_type="ritual_attested",
                         field_name="assignee_id", new_value="note"),
        cb.IssueActivity(id="issue_activity-4", issue="issue-1", activity_type="moved",
                         field_name="project_id", old_value="OLD-7", new_value="APP-1"),
        cb.IssueActivity(id="issue_activity-5", issue="issue-1", activity_type="intent_canceled",
                         old_value="person-1", new_value="close"),
    ])
    assert problems(d) == set()
    d2 = small_bundle(tmp_path / "c", extra=[
        cb.IssueActivity(id="issue_activity-5", issue="issue-1", activity_type="intent_canceled",
                         old_value="raw-source-user-id", new_value="close"),
    ])
    assert "dangling_ref" in problems(d2)


def test_a_moved_issue_keeps_attestations_of_its_old_projects_rituals(tmp_path):
    """#572 C1: issue moves keep attestations, naming the old project's
    ritual. Valid; a sprint attestation across projects is not."""
    d = small_bundle(tmp_path / "b", scope="team", extra=[
        cb.Project(id="project-2", key="OPS", name="Ops", issue_count=1),
        cb.Sprint(id="sprint-9", project="project-2", name="Ops sprint"),
        cb.Issue(id="issue-9", project="project-2", number=1, identifier="OPS-1", title="moved in"),
        cb.Attestation(id="attestation-9", ritual="ritual-1", issue="issue-9"),
        cb.Rejection(id="rejection-9", ritual="ritual-1", issue="issue-9", note="n"),
    ])
    assert problems(d) == set()
    d2 = small_bundle(tmp_path / "c", scope="team", extra=[
        cb.Project(id="project-2", key="OPS", name="Ops", issue_count=1),
        cb.Sprint(id="sprint-9", project="project-2", name="Ops sprint"),
        cb.Ritual(id="ritual-9", project="project-1", name="retro", prompt="p", trigger="every_sprint"),
        cb.Attestation(id="attestation-9", ritual="ritual-9", sprint="sprint-9"),
    ])
    assert "cross_project_ref" in problems(d2)


def test_document_artifact_refs_name_bundle_documents(tmp_path):
    """#572 I2/N2: an artifact_ref is a document bundle ID or a URL, by
    value, whatever the ritual's artifact setting says now."""
    d = small_bundle(tmp_path / "b", extra=[
        cb.Ritual(id="ritual-7", project="project-1", name="doc", prompt="p", trigger="ticket_close",
                  artifact="url"),  # switched after a document attestation
        cb.Attestation(id="attestation-7", ritual="ritual-7", issue="issue-1", artifact_ref="document-1"),
        cb.Attestation(id="attestation-8", ritual="ritual-1", issue="issue-1", artifact_ref="https://x.example/pr/1"),
        cb.Attestation(id="attestation-9", ritual="ritual-7", issue="issue-2",
                       artifact_ref="https://ci.example/run 1"),  # the backend allows spaces (F2)
    ])
    assert problems(d) == set()
    d2 = small_bundle(tmp_path / "c", extra=[
        cb.Attestation(id="attestation-7", ritual="ritual-1", issue="issue-1",
                       artifact_ref="5f0c-raw-source-id"),
    ])
    assert "dangling_ref" in problems(d2)


def test_issue_numbers_are_bounded():
    """PR #573 C1: no bundle can carry a number that would overflow."""
    with pytest.raises(ValidationError):
        cb.Issue(id="i", project="p", number=10 ** 9 + 1, identifier="A-1", title="t")
    with pytest.raises(ValidationError):
        cb.Project(id="p", key="APP", name="n", issue_count=9223372036854775806)


def test_an_alias_with_a_unicode_digit_is_not_a_crash(tmp_path):
    """#573 N5: "²".isdigit() is True but int("²") raises."""
    d = small_bundle(tmp_path / "b", extra=[cb.IssueAlias(id="issue_alias-9", issue="issue-1", identifier="APP-\u00b2")])
    with Bundle.open(d) as b:
        cb.validate(b)
