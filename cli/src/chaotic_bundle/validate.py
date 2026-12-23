"""Checking a bundle before anything is imported from it (CHT-2112).

``validate(bundle)`` reads every record once and returns the problems it
found, each naming its file and line; an empty list means the bundle is
importable as far as the format goes. Beyond what ``Bundle.open``
already checked (manifest, version, file list, checksums), it checks
that:

* every record parses as its type, with no unknown fields, and a bad
  line does not stop the rest of its file from being checked;
* bundle IDs are unique within their type, and the manifest's per-file
  record counts match the files;
* every reference names an existing record of the referenced type, no
  list names one twice, and references agree on project (an issue's
  sprint and parent, a ritual's group, an attachment's comment, a
  document's sprint, what an attestation or rejection is about);
* exactly one team; a project bundle has exactly one project;
* project keys, label names, template names and (case-insensitively)
  emails are unique; issue identifiers and aliases are all distinct;
  issue numbers are unique within a project and within its
  ``issue_count``, and so is an alias's number in a project of the
  bundle;
* revision versions are unique per issue/document; at most one active
  sprint per project; at most one attestation per ritual and issue or
  sprint, one outstanding rejection per ritual and issue, one relation
  per pair of issues;
* no issue is its own ancestor;
* an agent has a human owner, and only agents carry agent fields;
* a relation names exactly one other side, never itself;
* every attachment's blob is in the bundle, with its size.

It keeps only the few fields these checks need per record (bundle IDs,
keys, numbers), never text bodies, so a large bundle validates in a
small fraction of its size.

It does not judge whether the target can take the bundle (key
collisions, unknown people): that is the import's dry run (CHT-2114).
"""
from __future__ import annotations

from collections import Counter, defaultdict
from dataclasses import dataclass
from typing import Any

from pydantic import ValidationError

import re
import typing
from urllib.parse import urlsplit

from .container import Bundle, BundleError
from .schema import RECORD_TYPES, activity_value_rules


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

# Beyond references, the fields each type's checks read. Nothing else of
# a record is kept once it has parsed.
_KEEP: dict[str, tuple[str, ...]] = {
    "person": ("is_agent", "agent_kind", "email"),
    "project": ("key", "issue_count"),
    "ritual": ("trigger",),
    "attestation": ("artifact_ref",),
    "label": ("name",),
    "template": ("name",),
    "sprint": ("status",),
    "issue": ("number", "identifier", "issue_type"),
    "issue_alias": ("identifier",),
    "issue_relation": ("related_identifier",),
    "issue_revision": ("version",),
    "document_revision": ("version",),
    "rejection": ("superseded_at", "artifact_ref"),
    "attachment": ("sha256", "size"),
}


class _Slim:
    """The kept fields of one record."""

    __slots__ = ("line", "values")

    def __init__(self, line: int, values: dict[str, Any]):
        self.line = line
        self.values = values

    def __getattr__(self, name: str) -> Any:
        try:
            return self.values[name]
        except KeyError:
            raise AttributeError(name) from None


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


Seen = dict[str, dict[str, _Slim]]


def validate(bundle: Bundle) -> list[Problem]:
    report = _Report()
    seen: Seen = {}

    for rtype in RECORD_TYPES:
        records: dict[str, _Slim] = {}
        seen[rtype.name] = records
        keep = ("id", *rtype.refs, *_KEEP.get(rtype.name, ()))
        lines = 0

        def unreadable(file: str, line: int, message: str) -> None:
            nonlocal lines
            lines += 1
            report.add("unreadable_line", message, file, line)

        try:
            for lineno, raw in bundle.raw_records(rtype.name, on_error=unreadable):
                lines += 1
                try:
                    rec = rtype.model.model_validate(raw)
                except ValidationError as e:
                    for err in e.errors():
                        loc = ".".join(str(p) for p in err["loc"]) or "(record)"
                        report.add("invalid_record", f"{loc}: {err['msg']}", rtype.file, lineno)
                    continue
                except RecursionError:
                    report.add("invalid_record", "nested too deeply", rtype.file, lineno)
                    continue
                if rec.id in records:
                    report.add("duplicate_id", f"duplicate {rtype.name} id {rec.id!r}", rtype.file, lineno)
                    continue
                if rtype.name == "issue_activity":
                    _check_activity(rec, seen, report, lineno)
                records[rec.id] = _Slim(lineno, {k: getattr(rec, k) for k in keep})
        except BundleError as e:
            report.add("unreadable_file", str(e), rtype.file)
            continue
        listed = bundle.manifest.count(rtype.name)
        if bundle.source_version == bundle.manifest.schema_version and lines != listed:
            report.add("count_mismatch", f"manifest counts {listed} record(s), the file has {lines}", rtype.file)

    _check_refs(seen, report)
    _check_rules(bundle, seen, report)
    return report.result()


def _check_activity(rec, seen: "Seen", report: "_Report", line: int) -> None:
    """The spec's rules for activity values, checked as each is read (the
    types an id field names come earlier in file order)."""
    file = "issue_activities.jsonl"
    if rec.activity_type == "email_delivery_failed":
        report.add("excluded_activity", f"activity {rec.id!r}: email_delivery_failed activities are never "
                   "in a bundle", file, line)
        return
    for rule, value in zip(activity_value_rules(rec.activity_type, rec.field_name), (rec.old_value, rec.new_value)):
        if rule is None or value is None:
            continue
        if isinstance(rule, str):
            if value not in seen.get(rule, {}):
                report.add("dangling_ref", f"activity {rec.id!r}: a value names {rule} {value!r}, "
                           "which is not in the bundle", file, line)
        elif value not in typing.get_args(rule):
            report.add("activity_enum", f"activity {rec.id!r}: {rec.field_name} value {value!r} is not the wire "
                       f"form of one", file, line)


def _ref_values(value: Any) -> list[str]:
    if value is None:
        return []
    if isinstance(value, list):
        return value
    return [value]


def _check_refs(seen: Seen, report: _Report) -> None:
    for rtype in RECORD_TYPES:
        for rid, rec in seen[rtype.name].items():
            for field, target in rtype.refs.items():
                values = _ref_values(getattr(rec, field))
                for ref in values:
                    if ref not in seen[target]:
                        report.add("dangling_ref", f"{rtype.name} {rid!r}: {field} names {target} {ref!r}, "
                                   f"which is not in the bundle", rtype.file, rec.line)
                if field in rtype.list_refs and len(set(values)) != len(values):
                    report.add("duplicate_ref", f"{rtype.name} {rid!r}: {field} names the same {target} twice",
                               rtype.file, rec.line)


def _dupes(values) -> list:
    return [v for v, c in Counter(values).items() if c > 1]


def _project_of(seen: Seen, type_name: str, rid: str | None) -> str | None:
    """The project of an issue, sprint, ritual, ritual group or issue
    comment, if it and its chain are in the bundle."""
    if rid is None:
        return None
    rec = seen.get(type_name, {}).get(rid)
    if rec is None:
        return None
    if type_name == "issue_comment":
        return _project_of(seen, "issue", rec.issue)
    return rec.project


_ASCII_DIGITS = re.compile(r"[0-9]+")  # str.isdigit() also takes "²" (#573 N5)


def is_url(ref: str) -> bool:
    """An absolute URL, by the backend's rule: a scheme and a host
    (``urlsplit``), whatever else it holds (PR #572 review F2)."""
    parts = urlsplit(ref)
    return bool(parts.scheme and parts.netloc)


def _check_artifact(seen: Seen, report: "_Report", rec: _Slim, file: str) -> None:
    """``artifact_ref`` is a document of the bundle (its bundle ID) or an
    absolute URL, whatever the ritual's artifact setting is now (it can
    change after the attestation): never a source row id."""
    ref = rec.artifact_ref
    if ref is None or ref in seen["document"] or is_url(ref):
        return
    report.add("dangling_ref", f"{rec.id!r}: artifact_ref {ref!r} is neither a document of the bundle nor "
               "a URL", file, rec.line)


def _check_rules(bundle: Bundle, seen: Seen, report: _Report) -> None:
    teams = seen["team"]
    if len(teams) != 1:
        report.add("team_count", f"a bundle has exactly one team record, this one has {len(teams)}", "teams.jsonl")
    projects = seen["project"]
    if bundle.manifest.scope == "project" and len(projects) != 1:
        report.add("project_count", f"a project bundle has exactly one project, this one has {len(projects)}",
                   "projects.jsonl")

    for type_name, file, attr, what in (("project", "projects.jsonl", "key", "project key"),
                                        ("label", "labels.jsonl", "name", "label name"),
                                        ("template", "templates.jsonl", "name", "template name")):
        for v in _dupes(getattr(r, attr) for r in seen[type_name].values()):
            report.add(f"duplicate_{attr}", f"{what} {v!r} appears more than once", file)
    emails = [p.email.casefold() for p in seen["person"].values() if p.email]
    for v in _dupes(emails):
        report.add("duplicate_email", f"more than one person has the email {v!r}", "people.jsonl")

    # Issues: numbers, identifiers, the issue_count ceiling, parent cycles.
    issues = seen["issue"]
    key_to_project = {p.key: (pid, p) for pid, p in projects.items()}
    by_project: dict[str, list[int]] = defaultdict(list)
    for issue in issues.values():
        by_project[issue.project].append(issue.number)
        proj = projects.get(issue.project)
        if proj and issue.number > proj.issue_count:
            report.add("number_above_count", f"issue {issue.id!r} is number {issue.number}, above its "
                       f"project's issue_count {proj.issue_count}", "issues.jsonl", issue.line)
        for field, target in (("sprint", "sprint"), ("parent", "issue")):
            other = _project_of(seen, target, getattr(issue, field))
            if other is not None and other != issue.project:
                report.add("cross_project_ref", f"issue {issue.id!r}: its {field} is in another project",
                           "issues.jsonl", issue.line)
    for project_id, numbers in by_project.items():
        for n in _dupes(numbers):
            report.add("duplicate_number", f"project {project_id!r} has more than one issue number {n}",
                       "issues.jsonl")
    issue_names = [i.identifier for i in issues.values()]
    for v in _dupes(issue_names):
        report.add("duplicate_identifier", f"{v!r} names more than one issue", "issues.jsonl")
    alias_names = [a.identifier for a in seen["issue_alias"].values()]
    for v in _dupes(alias_names) + sorted(set(alias_names) & set(issue_names)):
        report.add("duplicate_identifier", f"alias {v!r} names more than one issue or alias", "issue_aliases.jsonl")
    by_identifier = {i.identifier: iid for iid, i in issues.items()}
    for alias in seen["issue_alias"].values():
        key, _, number = alias.identifier.rpartition("-")
        if key in key_to_project and _ASCII_DIGITS.fullmatch(number) and int(number) > key_to_project[key][1].issue_count:
            report.add("alias_above_count", f"alias {alias.identifier!r} is above project {key}'s issue_count, "
                       "so a new issue there would collide with it", "issue_aliases.jsonl", alias.line)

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
            node = issues[node].parent
        reported.update(path)

    for type_name, owner in (("issue_revision", "issue"), ("document_revision", "document")):
        versions = Counter((getattr(r, owner), r.version) for r in seen[type_name].values())
        for (oid, v), c in versions.items():
            if c > 1:
                report.add("duplicate_version", f"{owner} {oid!r} has {c} revisions numbered {v}",
                           f"{type_name}s.jsonl")

    active = Counter(s.project for s in seen["sprint"].values() if s.status == "active")
    for pid, c in active.items():
        if c > 1:
            report.add("active_sprints", f"project {pid!r} has {c} active sprints; at most one may be",
                       "sprints.jsonl")

    for g in seen["ritual"].values():
        other = _project_of(seen, "ritual_group", g.group)
        if other is not None and other != g.project:
            report.add("cross_project_ref", f"ritual {g.id!r}: its group is in another project",
                       "rituals.jsonl", g.line)
    for g in seen["ritual_group"].values():
        other = _project_of(seen, "ritual", g.last_selected_ritual)
        if other is not None and other != g.project:
            report.add("cross_project_ref", f"ritual group {g.id!r}: its last selected ritual is in another "
                       "project", "ritual_groups.jsonl", g.line)
    for p in projects.values():
        other = _project_of(seen, "issue", p.default_epic)
        if other is not None and other != p.id:
            report.add("cross_project_ref", f"project {p.id!r}: its default epic is in another project",
                       "projects.jsonl", p.line)
        epic = issues.get(p.default_epic) if p.default_epic else None
        if epic is not None and epic.issue_type != "epic":
            report.add("default_epic_not_epic", f"project {p.id!r}: its default epic is not an epic",
                       "projects.jsonl", p.line)

    people = seen["person"]
    for p in people.values():
        if p.is_agent:
            if p.owner is None:
                report.add("agent_without_owner", f"agent {p.id!r} has no owner", "people.jsonl", p.line)
            elif p.owner in people and people[p.owner].is_agent:
                report.add("agent_owned_by_agent", f"agent {p.id!r} is owned by another agent", "people.jsonl",
                           p.line)
        elif p.agent_kind is not None or p.owner is not None or p.project is not None:
            report.add("human_with_agent_fields", f"person {p.id!r} is not an agent but has an "
                       "agent_kind, owner or project", "people.jsonl", p.line)

    pairs = Counter()
    for rel in seen["issue_relation"].values():
        own = issues.get(rel.issue)
        if (rel.related_issue is None) == (rel.related_identifier is None):
            report.add("relation_sides", f"relation {rel.id!r} must name exactly one of related_issue "
                       "and related_identifier", "issue_relations.jsonl", rel.line)
            continue
        if rel.related_issue == rel.issue or (own and rel.related_identifier == own.identifier):
            report.add("self_relation", f"relation {rel.id!r} relates an issue to itself",
                       "issue_relations.jsonl", rel.line)
        other = rel.related_issue or by_identifier.get(rel.related_identifier) or f"identifier:{rel.related_identifier}"
        pairs[(rel.issue, other)] += 1
    for pair, c in pairs.items():
        if c > 1:
            report.add("duplicate_relation", f"issue {pair[0]!r} has {c} relations to the same issue",
                       "issue_relations.jsonl")

    subjects = Counter()
    for att in seen["attestation"].values():
        if (att.issue is None) == (att.sprint is None):
            report.add("attestation_subject", f"attestation {att.id!r} must name exactly one of issue and sprint",
                       "attestations.jsonl", att.line)
            continue
        subject = ("issue", att.issue) if att.issue else ("sprint", att.sprint)
        subjects[(att.ritual, subject)] += 1
        ritual = seen["ritual"].get(att.ritual)
        if ritual is not None and (ritual.trigger == "every_sprint") != (subject[0] == "sprint"):
            report.add("attestation_subject", f"attestation {att.id!r}: a {ritual.trigger} ritual is attested "
                       f"on {'a sprint' if ritual.trigger == 'every_sprint' else 'an issue'}, not a {subject[0]}",
                       "attestations.jsonl", att.line)
        # An issue keeps its attestations when it moves to another project,
        # still naming the old project's rituals, so only a sprint's must
        # match its ritual's project.
        if subject[0] == "sprint":
            other = _project_of(seen, *subject)
            ritual_project = _project_of(seen, "ritual", att.ritual)
            if other is not None and ritual_project is not None and other != ritual_project:
                report.add("cross_project_ref", f"attestation {att.id!r}: its ritual and its sprint are in "
                           "different projects", "attestations.jsonl", att.line)
        _check_artifact(seen, report, att, "attestations.jsonl")
    for (ritual, subject), c in subjects.items():
        if c > 1:
            report.add("duplicate_attestation", f"ritual {ritual!r} has {c} attestations for {subject[0]} "
                       f"{subject[1]!r}", "attestations.jsonl")
    outstanding = Counter()
    for rej in seen["rejection"].values():
        if rej.superseded_at is None:
            outstanding[(rej.ritual, rej.issue)] += 1
        _check_artifact(seen, report, rej, "rejections.jsonl")
    for (ritual, issue), c in outstanding.items():
        if c > 1:
            report.add("duplicate_rejection", f"ritual {ritual!r} has {c} outstanding rejections for issue "
                       f"{issue!r}", "rejections.jsonl")

    for d in seen["document"].values():
        other = _project_of(seen, "sprint", d.sprint)
        if other is not None and d.project is not None and other != d.project:
            report.add("cross_project_ref", f"document {d.id!r}: its sprint is in another project",
                       "documents.jsonl", d.line)

    for a in seen["attachment"].values():
        comment = seen["issue_comment"].get(a.comment) if a.comment else None
        if comment is not None and comment.issue != a.issue:
            report.add("cross_issue_ref", f"attachment {a.id!r}: its comment is on another issue",
                       "attachments.jsonl", a.line)
        try:
            size = bundle.blob_path(a.sha256).stat().st_size
        except BundleError:
            report.add("missing_blob", f"attachment {a.id!r}: blob {a.sha256} is not in the bundle",
                       "attachments.jsonl", a.line)
            continue
        if size != a.size:
            report.add("blob_size", f"attachment {a.id!r} says {a.size} bytes, its blob has {size}",
                       "attachments.jsonl", a.line)
