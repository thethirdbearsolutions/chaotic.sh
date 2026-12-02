"""Checking a bundle before anything is imported from it (CHT-2112).

``validate(bundle)`` reads every record once and returns the problems it
found, each naming its file and line; an empty list means the bundle is
importable as far as the format goes. What it checks, beyond what
``Bundle.open`` already did (manifest, version, checksums):

* every record parses as its type, with no unknown fields;
* bundle IDs are unique within their type;
* the manifest's per-file record counts match the files;
* every reference names an existing record of the referenced type;
* exactly one team; the scope matches the projects (a project bundle
  has exactly one project);
* project keys, label names and template names are unique; issue
  numbers are unique within a project and within its ``issue_count``;
  revision versions are unique per issue/document;
* no issue is its own ancestor;
* an agent has an owner who is not an agent, and only agents have
  agent kinds;
* a relation names exactly one other side, never itself;
* an attestation names exactly one of issue and sprint;
* every attachment's blob is in the bundle, with its size.

It does not judge whether the target can take the bundle (key
collisions, unknown people): that is the import's dry run (CHT-2114).
"""
from __future__ import annotations

from collections import Counter, defaultdict
from dataclasses import dataclass
from typing import Any

from pydantic import ValidationError

from .container import Bundle, BundleError
from .schema import RECORD_TYPES, Record


@dataclass(frozen=True)
class Problem:
    code: str
    message: str
    file: str | None = None
    line: int | None = None

    def __str__(self) -> str:
        where = ""
        if self.file:
            where = f"{self.file}:{self.line}: " if self.line else f"{self.file}: "
        return f"{where}{self.message} [{self.code}]"


# Problems past this many are summarised, so a wholly broken bundle does
# not produce a million-line report.
MAX_PROBLEMS = 200


class _Report:
    def __init__(self) -> None:
        self.problems: list[Problem] = []
        self.dropped = 0

    def add(self, code: str, message: str, file: str | None = None, line: int | None = None) -> None:
        if len(self.problems) >= MAX_PROBLEMS:
            self.dropped += 1
            return
        self.problems.append(Problem(code, message, file, line))

    def result(self) -> list[Problem]:
        if self.dropped:
            return self.problems + [Problem("too_many_problems", f"{self.dropped} more problem(s) not listed")]
        return self.problems


def validate(bundle: Bundle) -> list[Problem]:
    report = _Report()
    # type -> id -> (line, record); kept for the reference and cross-record
    # checks. A bundle of a few thousand issues is a few MB of this.
    seen: dict[str, dict[str, tuple[int, Record]]] = {}

    for rtype in RECORD_TYPES:
        records: dict[str, tuple[int, Record]] = {}
        seen[rtype.name] = records
        n = 0
        try:
            for lineno, raw in bundle.raw_records(rtype.name):
                n += 1
                try:
                    rec = rtype.model.model_validate(raw)
                except ValidationError as e:
                    for err in e.errors():
                        loc = ".".join(str(p) for p in err["loc"]) or "(record)"
                        report.add("invalid_record", f"{loc}: {err['msg']}", rtype.file, lineno)
                    continue
                if rec.id in records:
                    report.add("duplicate_id", f"duplicate {rtype.name} id {rec.id!r}", rtype.file, lineno)
                    continue
                records[rec.id] = (lineno, rec)
        except BundleError as e:
            report.add("unreadable_file", str(e), rtype.file)
            continue
        listed = bundle.manifest.count(rtype.name)
        if bundle.source_version == bundle.manifest.schema_version and n != listed:
            report.add("count_mismatch", f"manifest counts {listed} record(s), the file has {n}", rtype.file)

    _check_refs(seen, report)
    _check_rules(bundle, seen, report)
    return report.result()


def _ref_values(value: Any) -> list[str]:
    if value is None:
        return []
    if isinstance(value, list):
        return value
    return [value]


def _check_refs(seen: dict[str, dict[str, tuple[int, Record]]], report: _Report) -> None:
    for rtype in RECORD_TYPES:
        for rid, (line, rec) in seen[rtype.name].items():
            for field, target in rtype.refs.items():
                for ref in _ref_values(getattr(rec, field)):
                    if ref not in seen[target]:
                        report.add("dangling_ref", f"{rtype.name} {rid!r}: {field} names {target} {ref!r}, "
                                   f"which is not in the bundle", rtype.file, line)


def _dupes(values) -> list:
    return [v for v, c in Counter(values).items() if c > 1]


def _check_rules(bundle: Bundle, seen: dict[str, dict[str, tuple[int, Record]]], report: _Report) -> None:
    teams = seen["team"]
    if len(teams) != 1:
        report.add("team_count", f"a bundle has exactly one team record, this one has {len(teams)}", "teams.jsonl")
    projects = seen["project"]
    if bundle.manifest.scope == "project" and len(projects) != 1:
        report.add("project_count", f"a project bundle has exactly one project, this one has {len(projects)}",
                   "projects.jsonl")

    for type_name, attr, what in (("project", "key", "project key"), ("label", "name", "label name"),
                                  ("template", "name", "template name")):
        values = [getattr(r, attr) for _, r in seen[type_name].values()]
        for v in _dupes(values):
            report.add(f"duplicate_{attr}", f"{what} {v!r} appears more than once", f"{type_name}s.jsonl")

    # Issues: numbers, the issue_count ceiling, parent cycles.
    by_project: dict[str, list[int]] = defaultdict(list)
    for line, issue in seen["issue"].values():
        by_project[issue.project].append(issue.number)
        proj = projects.get(issue.project)
        if proj and issue.number > proj[1].issue_count:
            report.add("number_above_count", f"issue {issue.id!r} is number {issue.number}, above its "
                       f"project's issue_count {proj[1].issue_count}", "issues.jsonl", line)
    for project_id, numbers in by_project.items():
        for n in _dupes(numbers):
            report.add("duplicate_number", f"project {project_id!r} has more than one issue number {n}",
                       "issues.jsonl")
    issues = seen["issue"]
    reported: set[str] = set()
    for start in issues:
        path: list[str] = []
        on_path: set[str] = set()
        node: str | None = start
        while node is not None and node in issues and node not in reported:
            if node in on_path:
                cycle = path[path.index(node):]
                report.add("parent_cycle", f"issues {', '.join(repr(c) for c in cycle)} are their own ancestors",
                           "issues.jsonl")
                reported.update(cycle)
                break
            on_path.add(node)
            path.append(node)
            node = issues[node][1].parent
        reported.update(path)

    for type_name, owner in (("issue_revision", "issue"), ("document_revision", "document")):
        versions = Counter((getattr(r, owner), r.version) for _, r in seen[type_name].values())
        for (oid, v), c in versions.items():
            if c > 1:
                report.add("duplicate_version", f"{owner} {oid!r} has {c} revisions numbered {v}",
                           f"{type_name}s.jsonl")

    people = seen["person"]
    for line, p in people.values():
        if p.is_agent:
            if p.owner is None:
                report.add("agent_without_owner", f"agent {p.id!r} has no owner", "people.jsonl", line)
            elif p.owner in people and people[p.owner][1].is_agent:
                report.add("agent_owned_by_agent", f"agent {p.id!r} is owned by another agent", "people.jsonl", line)
        else:
            if p.agent_kind is not None or p.owner is not None or p.project is not None:
                report.add("human_with_agent_fields", f"person {p.id!r} is not an agent but has an "
                           "agent_kind, owner or project", "people.jsonl", line)

    for line, rel in seen["issue_relation"].values():
        if (rel.related_issue is None) == (rel.related_identifier is None):
            report.add("relation_sides", f"relation {rel.id!r} must name exactly one of related_issue "
                       "and related_identifier", "issue_relations.jsonl", line)
        elif rel.related_issue == rel.issue:
            report.add("self_relation", f"relation {rel.id!r} relates an issue to itself",
                       "issue_relations.jsonl", line)

    for line, att in seen["attestation"].values():
        if (att.issue is None) == (att.sprint is None):
            report.add("attestation_subject", f"attestation {att.id!r} must name exactly one of issue and sprint",
                       "attestations.jsonl", line)

    for line, a in seen["attachment"].values():
        try:
            size = bundle.blob_path(a.sha256).stat().st_size
        except BundleError:
            report.add("missing_blob", f"attachment {a.id!r}: blob {a.sha256} is not in the bundle",
                       "attachments.jsonl", line)
            continue
        if size != a.size:
            report.add("blob_size", f"attachment {a.id!r} says {a.size} bytes, its blob has {size}",
                       "attachments.jsonl", line)
