"""Export a team or a project to a bundle (CHT-2113).

The bundle format is docs/bundle-format.md; this writes it from the
database. Three properties the ticket asks for, and how:

* **Consistent.** Everything is read inside one transaction. On SQLite
  in WAL mode a deferred transaction sees one snapshot from its first
  read to its end, so rows written while the export runs are either all
  in it or all out of it, and writers are never blocked. (Nothing here
  writes, so the transaction never takes the writer lock.)
* **Streaming.** Rows are read a page at a time (keyset pagination, in
  the order the bundle wants them) and each record goes straight to its
  file through ``BundleWriter``. What is held in memory is a map from
  source row id to bundle ID per type, a few dozen bytes a row.
* **Faithful counts.** The manifest's counts are the rows written, and
  ``ExportResult.skipped`` names anything left out and why (an
  attachment whose file is gone from disk), which also goes into the
  manifest's ``notes``.

Bundle IDs are ``<type>-<n>``, numbered in a fixed order of the data
itself (project key, issue number, then creation time), not of row ids,
so the same data exports to the same IDs on any instance: that is what
lets the round-trip test (CHT-2116) compare two exports line for line.
"""
from __future__ import annotations

import json
import logging
import re
from importlib import metadata
from dataclasses import dataclass, field
from datetime import datetime, timezone
from enum import Enum
from pathlib import Path
from typing import Any, AsyncIterator

import anyio
import chaotic_bundle as cb
from oxyde import execute_raw

from app import enums
from app.config import get_settings
from app.db.transactions import atomic
from app.services.attachment_service import BlobStore

logger = logging.getLogger(__name__)

PAGE = 500


class ExportError(ValueError):
    pass


@dataclass
class ExportResult:
    manifest: cb.Manifest
    skipped: list[str] = field(default_factory=list)


def _enum(enum_cls: type[Enum], stored: Any) -> Any:
    """A stored enum (its ``.name``, CLAUDE.md "Enum Representation") as
    its wire ``.value``, which is what a bundle holds."""
    if stored is None:
        return None
    try:
        return enum_cls[stored].value
    except KeyError:
        return enum_cls(stored).value


# The activity fields whose values are an enum's (cb.ACTIVITY_ENUM_FIELDS).
_ACTIVITY_ENUMS: dict[str, type[Enum]] = {
    "status": enums.IssueStatus,
    "priority": enums.IssuePriority,
    "issue_type": enums.IssueType,
}


def _enum_text(enum_cls: type[Enum], text: str | None) -> str | None:
    """An activity value of an enum field, as the enum's wire form. The
    source wrote either spelling over the years (CHT-1347); anything that
    is neither is kept as written."""
    if text is None:
        return None
    if text in enum_cls.__members__:
        return enum_cls[text].value
    try:
        return enum_cls(text).value
    except ValueError:
        return text


def _json(text: Any) -> Any:
    if text is None or isinstance(text, (dict, list)):
        return text
    return json.loads(text)


def _generator_version() -> str | None:
    try:
        return metadata.version("chaotic-backend")
    except metadata.PackageNotFoundError:  # pragma: no cover - a checkout always has it
        return None


_URL = re.compile(r"^[A-Za-z][A-Za-z0-9+.-]*://\S+$")


def _split_order(order: str) -> list[str]:
    """Split an ORDER BY list on its top-level commas (not those inside a
    COALESCE(...))."""
    parts, depth, cur = [], 0, ""
    for ch in order:
        if ch == "," and depth == 0:
            parts.append(cur.strip())
            cur = ""
            continue
        depth += ch == "("
        depth -= ch == ")"
        cur += ch
    parts.append(cur.strip())
    return parts


def _placeholders(n: int) -> str:
    return ",".join("?" * n)


class _Ids:
    """Source row id -> bundle ID, per type, assigned in write order."""

    def __init__(self) -> None:
        self._maps: dict[str, dict[str, str]] = {}

    def assign(self, type_name: str, source_id: str) -> str:
        m = self._maps.setdefault(type_name, {})
        bid = f"{type_name}-{len(m) + 1}"
        m[source_id] = bid
        return bid

    def get(self, type_name: str, source_id: str | None) -> str | None:
        if source_id is None:
            return None
        return self._maps.get(type_name, {}).get(source_id)

    def source_ids(self, type_name: str) -> list[str]:
        return list(self._maps.get(type_name, {}))


class BundleExporter:
    """One export. ``team_id`` always; ``project_id`` for a project bundle."""

    def __init__(self, *, team_id: str, project_id: str | None = None,
                 instance_url: str | None = None, blob_store: BlobStore | None = None):
        self.team_id = team_id
        self.project_id = project_id
        self.instance_url = instance_url
        self.store = blob_store or BlobStore()
        self.ids = _Ids()
        # What was left out, by reason -> how many; turned into notes.
        self._left_out: dict[str, int] = {}

    # -- reading ----------------------------------------------------------

    async def _pages(self, sql: str, params: list[Any], order: str) -> AsyncIterator[dict[str, Any]]:
        """Yield the rows of ``sql``, ``PAGE`` at a time, in ``order``, by
        keyset: each page starts after the last row's sort key, compared
        as a row value, so every page costs the same however deep (OFFSET
        made each page cost more than the last, PR #572 review I4). A page
        still costs what its query plan does: per-issue rows of a table
        without an issue_id index (issue_activities) scan it each page,
        which CHT-2165 fixes.

        ``sql`` is ``SELECT ... WHERE ...`` with its WHERE last; ``order``
        is a comma-separated list of ascending, non-NULL expressions (wrap
        a nullable one in COALESCE: a NULL compares as unknown and would
        drop rows) ending in a unique column."""
        # The shape this relies on (re-review N6): a WHERE, and nothing
        # after it that an appended AND would land in.
        upper = sql.upper()
        assert " WHERE " in upper and not any(
            w in upper[upper.rindex(" WHERE "):] for w in (" ORDER BY ", " GROUP BY ", " LIMIT ", " HAVING ")
        ), "_pages needs SELECT ... WHERE ... with the WHERE last"
        exprs = _split_order(order)
        keys = ", ".join(f"{e} AS _k{i}" for i, e in enumerate(exprs))
        base = sql.replace("SELECT ", f"SELECT {keys}, ", 1)
        order_by = ", ".join(exprs)
        after = f"({order_by}) > ({_placeholders(len(exprs))})"
        last: list[Any] | None = None
        while True:
            if last is None:
                rows = await execute_raw(f"{base} ORDER BY {order_by} LIMIT ?", [*params, PAGE])
            else:
                rows = await execute_raw(f"{base} AND {after} ORDER BY {order_by} LIMIT ?", [*params, *last, PAGE])
            for row in rows:
                yield row
            if len(rows) < PAGE:
                return
            last = [rows[-1][f"_k{i}"] for i in range(len(exprs))]

    def _artifact_ref(self, ref: str | None) -> str | None:
        """An artifact_ref by its value, not the ritual's artifact setting,
        which can change after the attestation (re-review N2): a document
        of the bundle becomes its bundle ID, a URL stays, and anything
        else (a document outside the bundle, by its row id) is cleared."""
        if ref is None:
            return None
        bid = self.ids.get("document", ref)
        if bid is not None:
            return bid
        if _URL.match(ref):
            return ref
        self._leave_out("artifact reference(s) to documents outside this bundle, cleared")
        return None

    def _conditions(self, text: Any) -> dict | None:
        """A ritual's conditions: a JSON object, as the backend writes them.
        Anything else is malformed data, cleared with a note rather than
        failing the export (re-review N5)."""
        try:
            value = _json(text)
        except ValueError:
            value = []
        if value is None or isinstance(value, dict):
            return value
        self._leave_out("ritual condition(s) that were not a JSON object, cleared")
        return None

    async def _labels_named_by_conditions(self, pids: list[str], ph: str) -> list[str]:
        """Label names the projects' ritual conditions test for (review M9)."""
        names: set[str] = set()
        rows = await execute_raw(
            f"SELECT conditions FROM rituals WHERE project_id IN ({ph}) AND conditions IS NOT NULL", pids)
        for r in rows:
            try:
                conditions = _json(r["conditions"])
            except ValueError:
                continue
            if not isinstance(conditions, dict):  # re-review N5
                continue
            for key, value in conditions.items():
                if key.split("__")[0] != "labels":
                    continue
                for v in value if isinstance(value, list) else [value]:
                    if isinstance(v, str):
                        names.add(v)
        return sorted(names)

    async def _ids_in(self, sql: str, params: list[Any]) -> list[str]:
        return [r["id"] for r in await execute_raw(sql, params)]

    # -- the export ---------------------------------------------------------

    async def export(self, directory: str | Path) -> ExportResult:
        async with atomic():
            team = await execute_raw("SELECT * FROM teams WHERE id = ?", [self.team_id])
            if not team:
                raise ExportError("team not found")
            team = team[0]
            settings = get_settings()
            if self.instance_url is None:
                self.instance_url = settings.app_base_url.rstrip("/")
            if self.project_id is not None:
                projects = await execute_raw(
                    "SELECT * FROM projects WHERE id = ? AND team_id = ?", [self.project_id, self.team_id])
                if not projects:
                    raise ExportError("project not found in this team")
            else:
                projects = await execute_raw(
                    "SELECT * FROM projects WHERE team_id = ? ORDER BY key", [self.team_id])
            self.project_ids = [p["id"] for p in projects]

            with cb.BundleWriter(
                directory,
                scope="project" if self.project_id else "team",
                generator={"name": "chaotic", "version": _generator_version()},
                source={
                    "instance": self.instance_url,
                    "team_key": team["key"],
                    "project_keys": [p["key"] for p in projects],
                },
                created_at=datetime.now(timezone.utc),
            ) as writer:
                await self._write_all(writer, team, projects)
                self.skipped = [f"{n} {what}" for what, n in sorted(self._left_out.items())]
                for note in self.skipped:
                    writer.note(note)
        return ExportResult(manifest=writer.manifest, skipped=list(self.skipped))

    def _leave_out(self, what: str) -> None:
        self._left_out[what] = self._left_out.get(what, 0) + 1

    async def _write_all(self, w: cb.BundleWriter, team: dict, projects: list[dict]) -> None:
        pids = self.project_ids
        ph = _placeholders(len(pids)) if pids else "NULL"

        # Which documents are in the bundle: a team bundle has all of the
        # team's; a project bundle its project's and its sprints'.
        if self.project_id:
            doc_sql = (f"SELECT id FROM documents WHERE team_id = ? AND (project_id IN ({ph}) "
                       f"OR sprint_id IN (SELECT id FROM sprints WHERE project_id IN ({ph})))")
            doc_params = [self.team_id, *pids, *pids]
        else:
            doc_sql, doc_params = "SELECT id FROM documents WHERE team_id = ?", [self.team_id]

        # Projects are numbered first: people (a project-scoped agent) and
        # everything after name them.
        project_bid = {p["id"]: self.ids.assign("project", p["id"]) for p in projects}

        # -- team
        w.add(cb.Team(
            id=self.ids.assign("team", team["id"]), key=team["key"], name=team["name"],
            description=team["description"], logo_url=team["logo_url"], created_at=team["created_at"],
            updated_at=team["updated_at"],
        ))

        # -- people: members, the team's agents (of these projects, for a
        # project bundle), everyone the exported rows name, and the owners
        # of every agent among them.
        await self._write_people(w, pids, ph, doc_sql, doc_params)

        # -- labels: all of the team's, or for a project bundle the ones its
        # issues and documents use.
        if self.project_id:
            label_sql = (
                f"SELECT * FROM labels WHERE team_id = ? AND id IN ("
                f"SELECT label_id FROM issue_labels WHERE issue_id IN "
                f"(SELECT id FROM issues WHERE project_id IN ({ph})) "
                f"UNION SELECT label_id FROM document_labels WHERE document_id IN ({doc_sql}))"
            )
            label_params = [self.team_id, *pids, *doc_params]
            named = await self._labels_named_by_conditions(pids, ph)
            if named:
                # One parenthesised condition: _pages appends its own AND.
                label_sql = label_sql.replace("AND id IN (", "AND (id IN (", 1)
                label_sql += f" OR name IN ({_placeholders(len(named))}))"
                label_params += named
        else:
            label_sql, label_params = "SELECT * FROM labels WHERE team_id = ?", [self.team_id]
        async for r in self._pages(label_sql, label_params, "name, id"):
            w.add(cb.Label(id=self.ids.assign("label", r["id"]), name=r["name"], color=r["color"],
                           description=r["description"], created_at=r["created_at"]))

        # -- templates (team bundles only: a project needs none)
        if not self.project_id:
            async for r in self._pages("SELECT * FROM templates WHERE team_id = ?", [self.team_id], "name, id"):
                w.add(cb.Template(id=self.ids.assign("template", r["id"]), name=r["name"],
                                  description=r["description"], body=_json(r["body"]),
                                  created_at=r["created_at"], updated_at=r["updated_at"]))

        # Bundle IDs for issues are needed before projects are written
        # (default_epic) and before issues are (parent): assign them all
        # first, in the order the issues will be written.
        issue_order_sql = (f"SELECT i.id FROM issues i JOIN projects p ON p.id = i.project_id "
                           f"WHERE i.project_id IN ({ph})")
        async for r in self._pages(issue_order_sql, pids, "p.key, i.number, i.id"):
            self.ids.assign("issue", r["id"])
        # Same for sprints (issues name them) and ritual groups/rituals
        # (each names the other).
        sprint_sql = f"SELECT s.* FROM sprints s JOIN projects p ON p.id = s.project_id WHERE s.project_id IN ({ph})"
        sprints = [r async for r in self._pages(sprint_sql, pids, "p.key, s.created_at, s.name, s.id")]
        for r in sprints:
            self.ids.assign("sprint", r["id"])
        group_sql = (f"SELECT g.* FROM ritual_groups g JOIN projects p ON p.id = g.project_id "
                     f"WHERE g.project_id IN ({ph})")
        groups = [r async for r in self._pages(group_sql, pids, "p.key, g.name, g.created_at, g.id")]
        for r in groups:
            self.ids.assign("ritual_group", r["id"])
        ritual_sql = f"SELECT r.* FROM rituals r JOIN projects p ON p.id = r.project_id WHERE r.project_id IN ({ph})"
        rituals = [r async for r in self._pages(ritual_sql, pids, "p.key, r.name, r.created_at, r.id")]
        for r in rituals:
            self.ids.assign("ritual", r["id"])
        # And documents: an attestation's artifact_ref names one.
        async for r in self._pages(f"SELECT d.id FROM documents d WHERE d.id IN ({doc_sql})", doc_params,
                                   "d.created_at, d.title, d.id"):
            self.ids.assign("document", r["id"])

        # -- projects
        for p in projects:
            w.add(cb.Project(
                id=project_bid[p["id"]], key=p["key"], name=p["name"], description=p["description"],
                color=p["color"], icon=p["icon"], lead=self.ids.get("person", p["lead_id"]),
                issue_count=p["issue_count"],
                estimate_scale=_enum(enums.EstimateScale, p["estimate_scale"]),
                unestimated_handling=_enum(enums.UnestimatedHandling, p["unestimated_handling"]),
                default_sprint_budget=p["default_sprint_budget"],
                human_rituals_required=bool(p["human_rituals_required"]),
                require_estimate_on_claim=bool(p["require_estimate_on_claim"]),
                require_assignee_on_claim=bool(p["require_assignee_on_claim"]),
                require_epic_on_close=bool(p["require_epic_on_close"]),
                default_epic=self.ids.get("issue", p["default_epic_id"]),
                created_at=p["created_at"], updated_at=p["updated_at"],
            ))

        # -- sprints, ritual groups, rituals
        for r in sprints:
            w.add(cb.Sprint(
                id=self.ids.get("sprint", r["id"]), project=project_bid[r["project_id"]], name=r["name"],
                description=r["description"], status=_enum(enums.SprintStatus, r["status"]),
                activated_at=r["activated_at"], closed_at=r["closed_at"], budget=r["budget"],
                budget_explicit=bool(r["budget_explicit"]), points_spent=r["points_spent"],
                limbo=bool(r["limbo"]), created_at=r["created_at"], updated_at=r["updated_at"],
            ))
        for r in groups:
            w.add(cb.RitualGroup(
                id=self.ids.get("ritual_group", r["id"]), project=project_bid[r["project_id"]], name=r["name"],
                selection_mode=_enum(enums.SelectionMode, r["selection_mode"]),
                last_selected_ritual=self.ids.get("ritual", r["last_selected_ritual_id"]),
                created_at=r["created_at"],
            ))
        for r in rituals:
            w.add(cb.Ritual(
                id=self.ids.get("ritual", r["id"]), project=project_bid[r["project_id"]], name=r["name"],
                prompt=r["prompt"], trigger=_enum(enums.RitualTrigger, r["trigger"]),
                approval_mode=_enum(enums.ApprovalMode, r["approval_mode"]),
                note_required=bool(r["note_required"]),
                artifact=_enum(enums.RitualArtifact, r["artifact"]),
                conditions=self._conditions(r["conditions"]), group=self.ids.get("ritual_group", r["group_id"]),
                weight=r["weight"], percentage=r["percentage"], is_active=bool(r["is_active"]),
                created_at=r["created_at"], updated_at=r["updated_at"],
            ))

        # -- issues
        issue_sql = (f"SELECT i.*, (SELECT group_concat(label_id, char(31)) FROM issue_labels il "
                     f"WHERE il.issue_id = i.id) AS _labels FROM issues i JOIN projects p ON p.id = i.project_id "
                     f"WHERE i.project_id IN ({ph})")
        async for r in self._pages(issue_sql, pids, "p.key, i.number, i.id"):
            labels = [self.ids.get("label", lid) for lid in (r["_labels"] or "").split("\x1f") if lid]
            w.add(cb.Issue(
                id=self.ids.get("issue", r["id"]), project=project_bid[r["project_id"]], number=r["number"],
                identifier=r["identifier"], title=r["title"], description=r["description"],
                status=_enum(enums.IssueStatus, r["status"]), priority=_enum(enums.IssuePriority, r["priority"]),
                issue_type=_enum(enums.IssueType, r["issue_type"]), estimate=r["estimate"],
                assignee=self.ids.get("person", r["assignee_id"]),
                creator=self.ids.get("person", r["creator_id"]),
                sprint=self.ids.get("sprint", r["sprint_id"]), parent=self.ids.get("issue", r["parent_id"]),
                labels=sorted((x for x in labels if x), key=_bid_order),
                due_date=r["due_date"], completed_at=r["completed_at"], claimed_at=r["claimed_at"],
                status_pinned=bool(r["status_pinned"]), created_at=r["created_at"], updated_at=r["updated_at"],
            ))

        # Per-issue history, all ordered by issue then time.
        by_issue = f"JOIN issues i ON i.id = x.issue_id JOIN projects p ON p.id = i.project_id WHERE i.project_id IN ({ph})"
        async for r in self._pages(f"SELECT x.* FROM issue_aliases x {by_issue}", pids, "x.identifier"):
            w.add(cb.IssueAlias(id=self.ids.assign("issue_alias", r["id"]), issue=self.ids.get("issue", r["issue_id"]),
                                identifier=r["identifier"], created_at=r["created_at"]))
        rel_sql = (f"SELECT x.*, o.identifier AS _other FROM issue_relations x LEFT JOIN issues o "
                   f"ON o.id = x.related_issue_id {by_issue}")
        async for r in self._pages(rel_sql, pids, "p.key, i.number, x.relation_type, COALESCE(o.identifier, ''), x.id"):
            related = self.ids.get("issue", r["related_issue_id"])
            if related is None and r["_other"] is None:
                self._leave_out("relation(s) to issues that no longer exist")
                continue
            w.add(cb.IssueRelation(
                id=self.ids.assign("issue_relation", r["id"]), issue=self.ids.get("issue", r["issue_id"]),
                related_issue=related, related_identifier=None if related else r["_other"],
                relation_type=_enum(enums.IssueRelationType, r["relation_type"]), created_at=r["created_at"],
            ))
        async for r in self._pages(f"SELECT x.* FROM issue_description_revisions x {by_issue}", pids,
                                   "p.key, i.number, x.version"):
            w.add(cb.IssueRevision(
                id=self.ids.assign("issue_revision", r["id"]), issue=self.ids.get("issue", r["issue_id"]),
                version=r["version"], description=r["description"],
                author=self.ids.get("person", r["author_id"]), created_at=r["created_at"],
            ))
        async for r in self._pages(f"SELECT x.* FROM issue_comments x {by_issue}", pids,
                                   "p.key, i.number, x.created_at, x.id"):
            w.add(cb.IssueComment(
                id=self.ids.assign("issue_comment", r["id"]), issue=self.ids.get("issue", r["issue_id"]),
                author=self.ids.get("person", r["author_id"]), content=r["content"],
                created_at=r["created_at"], updated_at=r["updated_at"],
            ))
        # Mail delivery failures are the source's operational history,
        # not the issue's (docs/bundle-format.md).
        act_sql = f"SELECT x.* FROM issue_activities x {by_issue} AND x.activity_type != ?"
        async for r in self._pages(act_sql, [*pids, enums.ActivityType.EMAIL_DELIVERY_FAILED.name],
                                   "p.key, i.number, x.created_at, x.id"):
            field_name = r["field_name"]
            activity_type = _enum(enums.ActivityType, r["activity_type"])
            values = []
            for rule, value in zip(cb.activity_value_rules(activity_type, field_name),
                                   (r["old_value"], r["new_value"])):
                if isinstance(rule, str):  # a row id at the source: its bundle ID
                    value = self.ids.get(rule, value)
                elif rule is not None:  # an enum: its wire form
                    value = _enum_text(_ACTIVITY_ENUMS[field_name], value)
                values.append(value)
            old, new = values
            w.add(cb.IssueActivity(
                id=self.ids.assign("issue_activity", r["id"]), issue=self.ids.get("issue", r["issue_id"]),
                actor=self.ids.get("person", r["user_id"]),
                activity_type=activity_type,
                field_name=field_name, old_value=old, new_value=new, created_at=r["created_at"],
            ))

        # -- attestations and rejections: of the bundle's issues and sprints.
        # An issue keeps them when it moves to another project, still
        # naming the old project's rituals: those come along when that
        # ritual is in the bundle, and are left out (and said so) when not.
        subj = (f"JOIN rituals rt ON rt.id = x.ritual_id LEFT JOIN issues i ON i.id = x.issue_id "
                f"LEFT JOIN projects ip ON ip.id = i.project_id LEFT JOIN sprints s ON s.id = x.sprint_id "
                f"LEFT JOIN projects sp ON sp.id = s.project_id "
                f"WHERE (i.project_id IN ({ph}) OR s.project_id IN ({ph}))")
        subj_order = ("COALESCE(ip.key, sp.key), COALESCE(i.number, -1), COALESCE(s.created_at, ''), "
                      "COALESCE(s.id, ''), rt.name")
        async for r in self._pages(f"SELECT x.* FROM ritual_attestations x {subj}", [*pids, *pids],
                                   f"{subj_order}, x.attested_at, x.id"):
            ritual = self.ids.get("ritual", r["ritual_id"])
            if ritual is None:
                self._leave_out("attestation(s) of rituals of projects outside this bundle")
                continue
            w.add(cb.Attestation(
                id=self.ids.assign("attestation", r["id"]), ritual=ritual,
                issue=self.ids.get("issue", r["issue_id"]), sprint=self.ids.get("sprint", r["sprint_id"]),
                attested_by=self.ids.get("person", r["attested_by"]), attested_at=r["attested_at"], note=r["note"],
                artifact_ref=self._artifact_ref(r["artifact_ref"]),
                approved_by=self.ids.get("person", r["approved_by"]), approved_at=r["approved_at"],
            ))
        rej = ("JOIN rituals rt ON rt.id = x.ritual_id JOIN issues i ON i.id = x.issue_id "
               f"JOIN projects ip ON ip.id = i.project_id WHERE i.project_id IN ({ph})")
        async for r in self._pages(f"SELECT x.* FROM ritual_rejections x {rej}", pids,
                                   "ip.key, i.number, rt.name, x.rejected_at, x.id"):
            ritual = self.ids.get("ritual", r["ritual_id"])
            if ritual is None:
                self._leave_out("rejection(s) of rituals of projects outside this bundle")
                continue
            w.add(cb.Rejection(
                id=self.ids.assign("rejection", r["id"]), ritual=ritual, issue=self.ids.get("issue", r["issue_id"]),
                attested_by=self.ids.get("person", r["attested_by_id"]), attested_at=r["attested_at"],
                attestation_note=r["attestation_note"],
                artifact_ref=self._artifact_ref(r["artifact_ref"]),
                rejected_by=self.ids.get("person", r["rejected_by_id"]),
                rejected_at=r["rejected_at"], note=r["note"], superseded_at=r["superseded_at"],
            ))

        # -- the budget ledger
        bt_sql = (f"SELECT x.* FROM budget_transactions x JOIN sprints s ON s.id = x.sprint_id "
                  f"JOIN projects p ON p.id = s.project_id WHERE s.project_id IN ({ph})")
        async for r in self._pages(bt_sql, pids, "p.key, s.created_at, s.id, x.created_at, x.id"):
            w.add(cb.BudgetTransaction(
                id=self.ids.assign("budget_transaction", r["id"]), sprint=self.ids.get("sprint", r["sprint_id"]),
                issue=self.ids.get("issue", r["issue_id"]), actor=self.ids.get("person", r["user_id"]),
                points=r["points"], tokens=r["tokens"], issue_identifier=r["issue_identifier"],
                issue_title=r["issue_title"], sprint_name=r["sprint_name"], created_at=r["created_at"],
            ))

        # -- attachments and their bytes
        async for r in self._pages(f"SELECT x.* FROM attachments x {by_issue}", pids,
                                   "p.key, i.number, x.created_at, x.id"):
            path = self.store.path_for(r["sha256"])
            if not w.has_blob(r["sha256"]):
                # A file gone, unreadable or no longer matching its hash
                # costs that attachment, never the export (review I6).
                try:
                    await anyio.to_thread.run_sync(w.add_blob_file, path, r["sha256"])
                except FileNotFoundError:
                    self._leave_out("attachment(s) whose files are missing on the server")
                    continue
                except (OSError, cb.BundleError):
                    logger.warning("export: attachment %s: blob %s is unreadable or damaged", r["id"], r["sha256"])
                    self._leave_out("attachment(s) whose files are damaged on the server")
                    continue
            w.add(cb.Attachment(
                id=self.ids.assign("attachment", r["id"]), issue=self.ids.get("issue", r["issue_id"]),
                comment=self.ids.get("issue_comment", r["comment_id"]),
                uploader=self.ids.get("person", r["uploader_id"]), sha256=r["sha256"], size=r["size"],
                content_type=r["content_type"], filename=r["filename"], created_at=r["created_at"],
            ))

        # -- documents
        d_sql = (f"SELECT d.*, (SELECT group_concat(label_id, char(31)) FROM document_labels dl "
                 f"WHERE dl.document_id = d.id) AS _labels, (SELECT group_concat(issue_id, char(31)) "
                 f"FROM document_issues di WHERE di.document_id = d.id) AS _issues "
                 f"FROM documents d WHERE d.id IN ({doc_sql})")
        async for r in self._pages(d_sql, doc_params, "d.created_at, d.title, d.id"):
            labels = [self.ids.get("label", x) for x in (r["_labels"] or "").split("\x1f") if x]
            issues = [self.ids.get("issue", x) for x in (r["_issues"] or "").split("\x1f") if x]
            w.add(cb.Document(
                id=self.ids.get("document", r["id"]), project=self.ids.get("project", r["project_id"]),
                sprint=self.ids.get("sprint", r["sprint_id"]), author=self.ids.get("person", r["author_id"]),
                title=r["title"], content=r["content"], icon=r["icon"],
                labels=sorted((x for x in labels if x), key=_bid_order),
                issues=sorted((x for x in issues if x), key=_bid_order),
                created_at=r["created_at"], updated_at=r["updated_at"],
            ))
        by_doc = f"JOIN documents d ON d.id = x.document_id WHERE d.id IN ({doc_sql})"
        async for r in self._pages(f"SELECT x.* FROM document_revisions x {by_doc}", doc_params,
                                   "d.created_at, d.title, d.id, x.version"):
            w.add(cb.DocumentRevision(
                id=self.ids.assign("document_revision", r["id"]),
                document=self.ids.get("document", r["document_id"]), version=r["version"], title=r["title"],
                content=r["content"], author=self.ids.get("person", r["author_id"]), created_at=r["created_at"],
            ))
        async for r in self._pages(f"SELECT x.* FROM document_comments x {by_doc}", doc_params,
                                   "d.created_at, d.title, d.id, x.created_at, x.id"):
            w.add(cb.DocumentComment(
                id=self.ids.assign("document_comment", r["id"]),
                document=self.ids.get("document", r["document_id"]),
                author=self.ids.get("person", r["author_id"]), content=r["content"],
                created_at=r["created_at"], updated_at=r["updated_at"],
            ))
        # The feed: a team bundle has all of it, deleted documents' entries
        # too; a project bundle only its documents' entries.
        if self.project_id:
            da_sql, da_params = f"SELECT x.* FROM document_activities x WHERE x.document_id IN ({doc_sql})", doc_params
        else:
            da_sql, da_params = "SELECT x.* FROM document_activities x WHERE x.team_id = ?", [self.team_id]
        async for r in self._pages(da_sql, da_params, "x.created_at, x.id"):
            w.add(cb.DocumentActivity(
                id=self.ids.assign("document_activity", r["id"]),
                document=self.ids.get("document", r["document_id"]),
                actor=self.ids.get("person", r["user_id"]),
                activity_type=_enum(enums.DocumentActivityType, r["activity_type"]),
                document_title=r["document_title"], document_icon=r["document_icon"],
                created_at=r["created_at"],
            ))

    async def _write_people(self, w: cb.BundleWriter, pids: list[str], ph: str,
                            doc_sql: str, doc_params: list[Any]) -> None:
        """Every person the bundle names, written first so the rest can
        refer to them. Collected by one query over every column that
        names a user, within the snapshot."""
        in_issues = f"(SELECT id FROM issues WHERE project_id IN ({ph}))"
        in_sprints = f"(SELECT id FROM sprints WHERE project_id IN ({ph}))"
        # Attestations and rejections of the bundle's issues and sprints,
        # whoever's rituals (see _write_all).
        # Only those of the bundle's rituals: the others are left out
        # (re-review N7).
        att_of = (f"(issue_id IN {in_issues} OR sprint_id IN {in_sprints}) "
                  f"AND ritual_id IN (SELECT id FROM rituals WHERE project_id IN ({ph}))")
        # The documents, as the same subquery _write_all uses: a list of
        # ids could exceed SQLite's bound-variable limit (review I3).
        dph, doc_list = doc_sql, doc_params
        parts: list[tuple[str, list[Any]]] = [
            ("SELECT user_id AS u FROM team_members WHERE team_id = ?", [self.team_id]),
            (f"SELECT lead_id FROM projects WHERE id IN ({ph})", pids),
            (f"SELECT assignee_id FROM issues WHERE project_id IN ({ph})", pids),
            (f"SELECT creator_id FROM issues WHERE project_id IN ({ph})", pids),
            (f"SELECT author_id FROM issue_comments WHERE issue_id IN {in_issues}", pids),
            (f"SELECT user_id FROM issue_activities WHERE issue_id IN {in_issues}", pids),
            (f"SELECT old_value FROM issue_activities WHERE field_name = 'assignee_id' AND issue_id IN {in_issues}", pids),
            (f"SELECT new_value FROM issue_activities WHERE field_name = 'assignee_id' AND issue_id IN {in_issues}", pids),
            # A canceled intent's displaced initiator (activity_value_rules).
            (f"SELECT old_value FROM issue_activities WHERE activity_type = 'INTENT_CANCELED' "
             f"AND field_name IS NULL AND issue_id IN {in_issues}", pids),
            (f"SELECT author_id FROM issue_description_revisions WHERE issue_id IN {in_issues}", pids),
            (f"SELECT uploader_id FROM attachments WHERE issue_id IN {in_issues}", pids),
            (f"SELECT attested_by FROM ritual_attestations WHERE {att_of}", [*pids, *pids, *pids]),
            (f"SELECT approved_by FROM ritual_attestations WHERE {att_of}", [*pids, *pids, *pids]),
            (f"SELECT attested_by_id FROM ritual_rejections WHERE issue_id IN {in_issues} "
             f"AND ritual_id IN (SELECT id FROM rituals WHERE project_id IN ({ph}))", [*pids, *pids]),
            (f"SELECT rejected_by_id FROM ritual_rejections WHERE issue_id IN {in_issues} "
             f"AND ritual_id IN (SELECT id FROM rituals WHERE project_id IN ({ph}))", [*pids, *pids]),
            (f"SELECT user_id FROM budget_transactions WHERE sprint_id IN {in_sprints}", pids),
            (f"SELECT author_id FROM documents WHERE id IN ({dph})", doc_list),
            (f"SELECT author_id FROM document_revisions WHERE document_id IN ({dph})", doc_list),
            (f"SELECT author_id FROM document_comments WHERE document_id IN ({dph})", doc_list),
        ]
        if self.project_id:
            parts.append((f"SELECT user_id FROM document_activities WHERE document_id IN ({dph})", doc_list))
            parts.append((f"SELECT id FROM users WHERE is_agent = 1 AND agent_team_id = ? AND "
                          f"(agent_project_id IS NULL OR agent_project_id IN ({ph}))", [self.team_id, *pids]))
        else:
            parts.append(("SELECT user_id FROM document_activities WHERE team_id = ?", [self.team_id]))
            parts.append(("SELECT id FROM users WHERE is_agent = 1 AND agent_team_id = ?", [self.team_id]))
        sql = " UNION ".join(p for p, _ in parts)
        params = [x for _, ps in parts for x in ps]
        wanted = {r["u"] for r in await execute_raw(sql, params) if r["u"]}
        # Agents' owners (one level: an agent's owner is a human).
        owners = set()
        for chunk in _chunks(sorted(wanted)):
            owners |= {r["u"] for r in await execute_raw(
                f"SELECT parent_user_id AS u FROM users WHERE id IN ({_placeholders(len(chunk))}) "
                f"AND parent_user_id IS NOT NULL", chunk)}
        wanted |= owners
        rows = []
        for chunk in _chunks(sorted(wanted)):
            rows += await execute_raw(
                f"SELECT u.*, m.role AS _role, m.joined_at AS _joined FROM users u LEFT JOIN team_members m "
                f"ON m.user_id = u.id AND m.team_id = ? WHERE u.id IN ({_placeholders(len(chunk))})",
                [self.team_id, *chunk],
            )
        rows.sort(key=lambda r: (bool(r["is_agent"]), r["email_folded"] or "", r["email"] or "", r["id"]))
        # Bundle IDs first: an agent's owner may sort after it.
        for r in rows:
            self.ids.assign("person", r["id"])
        for r in rows:
            is_agent = bool(r["is_agent"])
            is_active = bool(r["is_active"])
            if is_agent and r["agent_project_id"] and self.ids.get("project", r["agent_project_id"]) is None:
                # Scoped to a project outside the bundle (named here by an
                # issue that moved in): written without its project would
                # read as team-wide, so it goes in inactive (review I7).
                is_active = False
                self._leave_out("agent(s) scoped to a project outside this bundle, exported as inactive")
            w.add(cb.Person(
                id=self.ids.get("person", r["id"]), name=r["name"], email=r["email"], is_agent=is_agent,
                agent_kind=_enum(enums.AgentKind, r["kind"]) if is_agent else None,
                owner=self.ids.get("person", r["parent_user_id"]) if is_agent else None,
                project=self.ids.get("project", r["agent_project_id"]) if is_agent else None,
                team_role=_enum(enums.TeamRole, r["_role"]), joined_at=r["_joined"],
                is_active=is_active, bio=r["bio"], pronouns=r["pronouns"], tagline=r["tagline"],
                created_at=r["created_at"],
            ))


def _chunks(items: list[Any], size: int = 500):
    for i in range(0, len(items), size):
        yield items[i:i + size]


def _bid_order(bid: str) -> tuple[str, int]:
    prefix, _, n = bid.rpartition("-")
    return prefix, int(n) if n.isdigit() else 0


async def export_bundle(directory: str | Path, *, team_id: str, project_id: str | None = None,
                        instance_url: str | None = None) -> ExportResult:
    return await BundleExporter(team_id=team_id, project_id=project_id,
                                instance_url=instance_url).export(directory)
