"""Import a bundle into this instance (CHT-2114).

The bundle format is docs/bundle-format.md. Import happens in two steps,
in this order:

1. ``BundleImporter.plan()`` reads the bundle and the target and works
   out every mapping, changing nothing. That is the dry run, and it ends
   in a ``plan_hash``.
2. ``BundleImporter.run(plan_hash)`` works the plan out again, refuses if
   it is not the plan the caller saw (``plan_changed``), and writes
   everything in **one transaction**.

The mappings (decisions recorded on CHT-2114):

* **People.**
  - A human matches an existing account by email, but only among the
    target team's members and the importer (any account for an instance
    superuser). Matching across the whole instance would tell anyone
    who can create a team which emails have accounts here.
  - Everyone else becomes a **placeholder**: an account that cannot sign
    in (unusable password, ``is_active=false``), is never invited, and is
    not claimable (CHT-2163). Its email is rewritten to
    ``imported.<hash>@imported.invalid``, keyed by the team and the
    original email, so importing the same person into the same team again
    reuses it, and it can never collide with a real address or receive
    mail.
  - An agent is re-created under its owner's account, with a new address
    of the same kind and no key; it is active only if the source said so
    and its owner is a real account. ``can_register`` is never restored.
  - Nobody but the importer (the owner of a team the import creates) is
    added to a team: membership is a grant of access, so it is the
    admin's to give afterwards.
* **Keys.**
  - A project key is kept when no project of the target team has it and
    no issue or old identifier anywhere on the instance starts with it
    (identifiers are unique instance-wide and numbers are allocated per
    key). Otherwise the project gets ``KEY2``, ``KEY3``, ... and every
    issue's source identifier becomes an alias, so ``APP-12`` still finds
    it.
  - A new team's key follows the same rule against the instance's teams.
  - Labels are reused by name; a template is reused when it has the same
    name and body, else imported as ``name (imported)``.
* **History** keeps its authors, actors and times exactly. Rows are
  inserted directly, never through the services, so nothing charges a
  budget, fires a ritual, notifies or broadcasts. Every issue and
  document created carries the import's id in ``import_id``, and the
  ``imports`` table records the import. Neither appears in any API
  response or the UI (decision on CHT-2114).

Refusals are ``ImportRefused`` with an ``error_code``:

* ``invalid_bundle`` (422, with the validator's problems) and
  ``already_imported`` (409: this exact bundle went into this team
  before);
* ``attachment_quota_exceeded`` (409) and ``plan_changed`` (409: the
  target changed since the dry run, so dry-run again).
"""
from __future__ import annotations

import hashlib
import json
import re
import logging
import os
import shutil
import tempfile
from dataclasses import dataclass, field
from datetime import datetime, timezone
from enum import Enum
from typing import Any

import anyio
import chaotic_bundle as cb
from oxyde import execute_raw

from app import enums
from app.config import get_settings
from app.db.transactions import atomic
from app.oxyde_models.attachment import OxydeAttachment
from app.oxyde_models.bundle_import import OxydeImport
from app.oxyde_models.document import (
    OxydeDocument,
    OxydeDocumentActivity,
    OxydeDocumentComment,
    OxydeDocumentIssue,
    OxydeDocumentLabel,
    OxydeDocumentRevision,
)
from app.oxyde_models.issue import (
    OxydeBudgetTransaction,
    OxydeIssue,
    OxydeIssueActivity,
    OxydeIssueComment,
    OxydeIssueDescriptionRevision,
    OxydeIssueLabel,
    OxydeIssueRelation,
)
from app.oxyde_models.issue_alias import OxydeIssueAlias
from app.oxyde_models.label import OxydeLabel
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.ritual import OxydeRitual, OxydeRitualAttestation, OxydeRitualGroup, OxydeRitualRejection
from app.oxyde_models.sprint import OxydeSprint
from app.oxyde_models.team import OxydeTeam, OxydeTeamMember
from app.oxyde_models.template import OxydeTemplate
from app.oxyde_models.user import OxydeUser
from app.services.attachment_service import BlobStore
from app.utils.email_address import fold_email

logger = logging.getLogger(__name__)

PLACEHOLDER_DOMAIN = "imported.invalid"
AGENT_DOMAIN = "agent.local"
# A password hash no password verifies against (not a bcrypt string).
UNUSABLE_PASSWORD = "!imported"
MAX_KEY = 10

_ACTIVITY_ENUMS: dict[str, type[Enum]] = {
    "status": enums.IssueStatus,
    "priority": enums.IssuePriority,
    "issue_type": enums.IssueType,
}


class ImportRefused(Exception):
    def __init__(self, status_code: int, error_code: str, message: str, **details: Any):
        super().__init__(message)
        self.status_code = status_code
        self.error_code = error_code
        self.details = details

    def detail(self) -> dict:
        return {"error_code": self.error_code, "message": str(self), **self.details}


def _e(enum_cls: type[Enum], value: Any) -> Any:
    """A bundle's wire value as the enum member (stored as its .name)."""
    return None if value is None else enum_cls(value)


def _digest(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]


def _person_source(person: cb.Person, origin: str) -> str:
    """What identifies a person across bundles: their email, or, without
    one, their bundle ID within its source (instance and team), so two
    email-less people of different bundles never merge (#573 M2)."""
    return fold_email(person.email) if person.email else f"noemail:{origin}:{person.id}"


def placeholder_email(team_key: str, person: cb.Person, origin: str = "") -> str:
    return f"imported.{_digest(f'{team_key}:{_person_source(person, origin)}')}@{PLACEHOLDER_DOMAIN}"


def agent_email(team_key: str, person: cb.Person, origin: str = "", n: int = 0) -> str:
    base = f"agent:{team_key}:{_person_source(person, origin)}" + (f":{n}" if n else "")
    return f"agent-imported.{_digest(base)}@{AGENT_DOMAIN}"


def _key_candidates(key: str):
    yield key
    n = 2
    while True:
        suffix = str(n)
        yield key[: MAX_KEY - len(suffix)] + suffix
        n += 1


@dataclass
class _PersonMap:
    person: cb.Person
    action: str  # matched | placeholder | new_placeholder | agent | new_agent
    user_id: str | None = None  # an existing account
    email: str | None = None  # the address a new account gets
    active: bool = True


@dataclass
class _Plan:
    team_action: str  # create | existing
    team_id: str | None
    team_key: str
    team_name: str
    projects: dict[str, str] = field(default_factory=dict)  # bundle id -> final key
    people: dict[str, _PersonMap] = field(default_factory=dict)
    labels: dict[str, str | None] = field(default_factory=dict)  # bundle id -> existing label id
    templates: dict[str, tuple[str, str | None]] = field(default_factory=dict)  # -> (final name, existing id)
    skipped_aliases: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    public: dict[str, Any] = field(default_factory=dict)
    plan_hash: str = ""


class BundleImporter:
    """One import of ``bundle`` by ``importer`` (an OxydeUser), into the
    existing team ``team_id``, or as a new team when it is None. The
    caller has checked who may do this (app.api.bundles)."""

    def __init__(self, bundle: cb.Bundle, *, importer: OxydeUser, team_id: str | None,
                 blob_store: BlobStore | None = None):
        self.bundle = bundle
        self.importer = importer
        self.team_id = team_id
        self.store = blob_store or BlobStore()
        self.bundle_sha256 = hashlib.sha256((bundle.root / cb.MANIFEST).read_bytes()).hexdigest()
        src = bundle.manifest.source
        self._origin = f"{src.instance or ''}:{src.team_key or ''}"

    # ------------------------------------------------------------------
    # The plan

    def _all(self, type_name: str) -> list[cb.Record]:
        return list(self.bundle.records(type_name))

    async def _key_taken(self, key: str, team_id: str | None, chosen: set[str]) -> bool:
        if key in chosen:
            return True
        # Any project with the key, in any team: numbering is per key across
        # the instance, so an empty project elsewhere would have its first
        # numbers taken by this import's (#573 re-review N4).
        if await OxydeProject.objects.filter(key=key).exists():
            return True
        rows = await execute_raw(
            "SELECT 1 FROM issues WHERE identifier LIKE ? UNION ALL "
            "SELECT 1 FROM issue_aliases WHERE identifier LIKE ? LIMIT 1",
            [f"{key}-%", f"{key}-%"],
        )
        return bool(rows)

    async def _identifier_taken(self, identifier: str) -> bool:
        rows = await execute_raw(
            "SELECT 1 FROM issues WHERE identifier = ? UNION ALL "
            "SELECT 1 FROM issue_aliases WHERE identifier = ? LIMIT 1",
            [identifier, identifier],
        )
        return bool(rows)

    async def plan(self) -> dict:
        p = await self._plan()
        return {**p.public, "plan_hash": p.plan_hash}

    async def _plan(self) -> _Plan:
        problems = await anyio.to_thread.run_sync(cb.validate, self.bundle)
        if problems:
            raise ImportRefused(422, "invalid_bundle", f"The bundle has {len(problems)} problem(s).",
                                problems=[str(x) for x in problems[:50]])
        manifest = self.bundle.manifest
        (team_rec,) = self._all("team")

        # The team.
        if self.team_id is not None:
            team = await OxydeTeam.objects.get_or_none(id=self.team_id)
            if team is None:
                raise ImportRefused(404, "team_not_found", "Team not found")
            if await OxydeImport.objects.filter(team_id=team.id, bundle_sha256=self.bundle_sha256).exists():
                raise ImportRefused(409, "already_imported", "This bundle has already been imported into this team.")
            p = _Plan("existing", team.id, team.key, team.name)
        else:
            # The same bundle into a new team twice would make two teams
            # (a run retried after its answer was lost, #573 I3).
            rows = await execute_raw(
                "SELECT t.key FROM imports i JOIN teams t ON t.id = i.team_id WHERE i.bundle_sha256 = ? "
                "AND i.imported_by_id = ? LIMIT 1", [self.bundle_sha256, self.importer.id])
            if rows:
                raise ImportRefused(409, "already_imported",
                                    f"You already imported this bundle, as team {rows[0]['key']}.",
                                    team_key=rows[0]["key"])
            if len(team_rec.name) > 255:
                raise ImportRefused(422, "invalid_bundle", "The team's name is longer than 255 characters.",
                                    problems=["teams.jsonl:1: name is longer than 255 characters"])
            key = team_rec.key
            for candidate in _key_candidates(team_rec.key):
                if not await OxydeTeam.objects.filter(key=candidate).exists():
                    key = candidate
                    break
            p = _Plan("create", None, key, team_rec.name)
            if key != team_rec.key:
                p.warnings.append(f"team key {team_rec.key} is taken here; the team will be {key}")

        # Projects: keys, then the identifiers renaming leaves as aliases.
        chosen: set[str] = set()
        public_projects = []
        for proj in self._all("project"):
            for candidate in _key_candidates(proj.key):
                if not await self._key_taken(candidate, p.team_id, chosen):
                    break
            chosen.add(candidate)
            p.projects[proj.id] = candidate
            public_projects.append({"source_key": proj.key, "key": candidate, "name": proj.name,
                                    "renamed": candidate != proj.key})
        # Old identifiers become aliases only under a key this import owns:
        # a project's key that it keeps. An alias's number feeds the
        # numbering of every project with its key, so an alias under any
        # other key would reach into someone else's numbering (#573 C1,
        # I1). A renamed project's old identifiers, and aliases under
        # other keys, are therefore left out, and the plan says so.
        source_keys = {x.id: x.key for x in self._all("project")}
        owned_keys = {key for pid, key in p.projects.items() if key == source_keys[pid]}
        renamed = {pid for pid, key in p.projects.items() if key != source_keys[pid]}
        new_identifiers: set[str] = set()
        for issue in self.bundle.records("issue"):
            new_identifiers.add(f"{p.projects[issue.project]}-{issue.number}")
        wanted_aliases: list[str] = [a.identifier for a in self.bundle.records("issue_alias")]
        wanted_aliases += [i.identifier for i in self.bundle.records("issue") if i.project in renamed]
        for ident in wanted_aliases:
            if (ident.rpartition("-")[0] not in owned_keys or ident in new_identifiers
                    or await self._identifier_taken(ident)):
                p.skipped_aliases.append(ident)
        if p.skipped_aliases:
            p.warnings.append(f"{len(p.skipped_aliases)} old identifier(s) will not redirect here (their key "
                              "is not one this import keeps, or they already name something)")

        # People.
        members: set[str] = {self.importer.id}
        if p.team_id is not None:
            members |= {m.user_id for m in await OxydeTeamMember.objects.filter(team_id=p.team_id).all()}
        people = self._all("person")
        public_people = []
        for person in sorted(people, key=lambda x: x.is_agent):  # owners before their agents
            m = await self._map_person(person, p, members)
            p.people[person.id] = m
            public_people.append({
                "name": person.name, "source_email": person.email, "is_agent": person.is_agent,
                "action": m.action, "active": m.active,
            })
        targets = [m.user_id for m in p.people.values() if m.user_id]
        if len(targets) != len(set(targets)):
            raise ImportRefused(409, "people_collide", "Two people in the bundle map to the same account here.")

        # Labels and templates.
        public_labels, public_templates = [], []
        existing_labels = {}
        existing_templates = {}
        if p.team_id is not None:
            existing_labels = {lbl.name: lbl.id for lbl in await OxydeLabel.objects.filter(team_id=p.team_id).all()}
            existing_templates = {t.name: t for t in await OxydeTemplate.objects.filter(team_id=p.team_id).all()}
        for lbl in self._all("label"):
            p.labels[lbl.id] = existing_labels.get(lbl.name)
            public_labels.append({"name": lbl.name, "action": "reuse" if lbl.name in existing_labels else "create"})
        for t in self._all("template"):
            have = existing_templates.get(t.name)
            if have is not None and json.loads(have.body) == t.body:
                p.templates[t.id] = (t.name, have.id)
                public_templates.append({"name": t.name, "final_name": t.name, "action": "reuse"})
                continue
            final = t.name
            n = 1
            while final in existing_templates or final in {v[0] for v in p.templates.values()}:
                final = f"{t.name} (imported)" if n == 1 else f"{t.name} (imported {n})"
                n += 1
            p.templates[t.id] = (final, None)
            public_templates.append({"name": t.name, "final_name": final, "action": "create"})

        roles = sum(1 for x in people if x.team_role is not None)
        if roles:
            p.warnings.append(f"{roles} team membership(s) in the bundle are not imported: only you are "
                              "added; invite the others")

        # Attachment quota, per project.
        quota = get_settings().attachment_project_quota_bytes
        issue_project = {i.id: i.project for i in self.bundle.records("issue")}
        per_project: dict[str, int] = {}
        for a in self.bundle.records("attachment"):
            per_project[issue_project[a.issue]] = per_project.get(issue_project[a.issue], 0) + a.size
        for pid, size in per_project.items():
            if size > quota:
                raise ImportRefused(409, "attachment_quota_exceeded",
                                    f"Project {p.projects[pid]}'s attachments ({size} bytes) exceed the "
                                    f"{quota}-byte quota.")

        p.public = {
            "team": {"action": p.team_action, "key": p.team_key, "name": p.team_name},
            "scope": manifest.scope,
            "source": manifest.source.model_dump(mode="json"),
            "projects": public_projects,
            "people": public_people,
            "labels": public_labels,
            "templates": public_templates,
            "counts": {t.name: manifest.count(t.name) for t in cb.RECORD_TYPES},
            "warnings": p.warnings,
            "notes": manifest.notes,
            "skipped_aliases": sorted(p.skipped_aliases),
            "relations_by_identifier": await self._relations_by_identifier(p),
        }
        p.plan_hash = hashlib.sha256(
            (self.bundle_sha256 + json.dumps(p.public, sort_keys=True)).encode()
        ).hexdigest()
        return p

    async def _relations_by_identifier(self, p: _Plan) -> dict[str, int]:
        """How the relations naming an issue outside the bundle will go:
        linked to the issue an earlier import from the same source brought
        into this team, or dropped."""
        linked = dropped = 0
        for rel in self.bundle.records("issue_relation"):
            if rel.related_identifier is None:
                continue
            if await self._visible_issue_id(rel.related_identifier, p.team_id):
                linked += 1
            else:
                dropped += 1
        return {"linked": linked, "dropped": dropped}

    async def _map_person(self, person: cb.Person, p: _Plan, members: set[str]) -> _PersonMap:
        if person.is_agent:
            owner = p.people.get(person.owner) if person.owner else None
            active = person.is_active and owner is not None and owner.action == "matched"
            # The derived address is taken by an agent of another team when
            # a deleted team's key was reused: try the next (#573 M3).
            for n in range(100):
                email = agent_email(p.team_key, person, self._origin, n)
                existing = await OxydeUser.objects.filter(email_folded=fold_email(email)).first()
                if existing is None:
                    return _PersonMap(person, "new_agent", email=email, active=active)
                if p.team_id is not None and existing.agent_team_id == p.team_id:
                    return _PersonMap(person, "agent", user_id=existing.id, active=existing.is_active)
            raise ImportRefused(409, "people_collide", f"agent {person.name!r} collides with accounts here")
        if person.email:
            folded = fold_email(person.email)
            match = await OxydeUser.objects.filter(email_folded=folded, is_agent=False).first()
            can_see_all = bool(getattr(self.importer, "is_superuser", False))
            if match is not None and (can_see_all or match.id in members):
                return _PersonMap(person, "matched", user_id=match.id)
        email = placeholder_email(p.team_key, person, self._origin)
        existing = await OxydeUser.objects.filter(email_folded=email).first()
        if existing is not None:
            return _PersonMap(person, "placeholder", user_id=existing.id, active=False)
        return _PersonMap(person, "new_placeholder", email=email, active=False)

    # ------------------------------------------------------------------
    # The run

    async def run(self, plan_hash: str) -> dict:
        """The plan is worked out again inside the transaction that writes
        it, so a change in between is plan_changed, never a failed write
        (#573 M1). Blobs copied for a run that rolls back are left for the
        attachment sweep's grace period, not deleted here: a concurrent
        upload of the same bytes may have started using one (#573 M6)."""
        async with atomic():
            # The writer lock first, so nothing commits between the plan
            # and the writes: a deferred transaction that read first would
            # fail its first write with "database is locked" when another
            # connection committed meanwhile (#573 re-review N1).
            await execute_raw("UPDATE imports SET id = id WHERE 0", [])
            p = await self._plan()
            if plan_hash != p.plan_hash:
                raise ImportRefused(409, "plan_changed",
                                    "The target changed since the dry run (or the bundle is not the one planned); "
                                    "dry-run again and confirm the new plan.")
            return await self._write(p)

    async def _write(self, p: _Plan) -> dict:
        b = self.bundle
        ids: dict[str, dict[str, str]] = {t.name: {} for t in cb.RECORD_TYPES}

        def ref(type_name: str, bid: str | None) -> str | None:
            return None if bid is None else ids[type_name][bid]

        # The team.
        if p.team_action == "create":
            from app.schemas.team import TeamCreate
            from app.services.team_service import TeamService
            (team_rec,) = self._all("team")
            team = await TeamService().create(
                TeamCreate(name=team_rec.name, key=p.team_key, description=team_rec.description),
                self.importer,
            )
            team_id = team.id
            if team_rec.logo_url:
                await OxydeTeam.objects.filter(id=team_id).update(logo_url=team_rec.logo_url)
        else:
            team_id = p.team_id
        (team_rec,) = self._all("team")
        ids["team"][team_rec.id] = team_id

        imp = await OxydeImport.objects.create(
            team_id=team_id, imported_by_id=self.importer.id, bundle_sha256=self.bundle_sha256,
            scope=b.manifest.scope, schema_version=b.source_version, generator=b.manifest.generator.name,
            source_instance=b.manifest.source.instance, source_team_key=b.manifest.source.team_key,
        )

        # People (humans first: agents name their owners).
        for bid, m in sorted(p.people.items(), key=lambda kv: kv[1].person.is_agent):
            person = m.person
            if m.user_id is not None:
                ids["person"][bid] = m.user_id
                continue
            if person.is_agent:
                owner = ref("person", person.owner)
                user = await OxydeUser.objects.create(
                    email=m.email, hashed_password="", name=person.name, is_agent=True,
                    kind=_e(enums.AgentKind, person.agent_kind or "assistant"),
                    parent_user_id=owner, agent_team_id=team_id, agent_project_id=None,
                    is_active=m.active, bio=person.bio, pronouns=person.pronouns, tagline=person.tagline,
                    created_at=person.created_at or datetime.now(timezone.utc),
                )
            else:
                user = await OxydeUser.objects.create(
                    email=m.email, hashed_password=UNUSABLE_PASSWORD, name=person.name, is_active=False,
                    bio=person.bio, pronouns=person.pronouns, tagline=person.tagline,
                    created_at=person.created_at or datetime.now(timezone.utc),
                )
            ids["person"][bid] = user.id

        # Labels and templates.
        for lbl in self._all("label"):
            existing = p.labels[lbl.id]
            if existing is None:
                existing = (await OxydeLabel.objects.create(
                    team_id=team_id, name=lbl.name, color=lbl.color, description=lbl.description,
                    created_at=lbl.created_at or datetime.now(timezone.utc))).id
            ids["label"][lbl.id] = existing
        for t in self._all("template"):
            final, existing = p.templates[t.id]
            if existing is None:
                existing = (await OxydeTemplate.objects.create(
                    team_id=team_id, name=final, description=t.description, body=json.dumps(t.body),
                    created_at=t.created_at or datetime.now(timezone.utc),
                    updated_at=t.updated_at or datetime.now(timezone.utc))).id
            ids["template"][t.id] = existing

        # Projects (default_epic in the second pass).
        projects = self._all("project")
        for proj in projects:
            row = await OxydeProject.objects.create(
                team_id=team_id, name=proj.name, key=p.projects[proj.id], description=proj.description,
                color=proj.color, icon=proj.icon, lead_id=ref("person", proj.lead), issue_count=proj.issue_count,
                estimate_scale=_e(enums.EstimateScale, proj.estimate_scale),
                unestimated_handling=_e(enums.UnestimatedHandling, proj.unestimated_handling),
                default_sprint_budget=proj.default_sprint_budget,
                human_rituals_required=proj.human_rituals_required,
                require_estimate_on_claim=proj.require_estimate_on_claim,
                require_assignee_on_claim=proj.require_assignee_on_claim,
                require_epic_on_close=proj.require_epic_on_close,
                created_at=proj.created_at or datetime.now(timezone.utc),
                updated_at=proj.updated_at or datetime.now(timezone.utc),
            )
            ids["project"][proj.id] = row.id
        # Agents scoped to a project get it now that projects exist.
        for bid, m in p.people.items():
            if m.person.is_agent and m.user_id is None and m.person.project:
                await OxydeUser.objects.filter(id=ids["person"][bid]).update(
                    agent_project_id=ref("project", m.person.project))

        for s in self._all("sprint"):
            ids["sprint"][s.id] = (await OxydeSprint.objects.create(
                project_id=ref("project", s.project), name=s.name, description=s.description,
                status=_e(enums.SprintStatus, s.status), activated_at=s.activated_at, closed_at=s.closed_at,
                budget=s.budget, budget_explicit=s.budget_explicit, points_spent=s.points_spent, limbo=s.limbo,
                created_at=s.created_at or datetime.now(timezone.utc),
                updated_at=s.updated_at or datetime.now(timezone.utc),
            )).id
        groups = self._all("ritual_group")
        for g in groups:
            ids["ritual_group"][g.id] = (await OxydeRitualGroup.objects.create(
                project_id=ref("project", g.project), name=g.name,
                selection_mode=_e(enums.SelectionMode, g.selection_mode),
                created_at=g.created_at or datetime.now(timezone.utc),
            )).id
        for r in self._all("ritual"):
            ids["ritual"][r.id] = (await OxydeRitual.objects.create(
                project_id=ref("project", r.project), name=r.name, prompt=r.prompt,
                trigger=_e(enums.RitualTrigger, r.trigger), approval_mode=_e(enums.ApprovalMode, r.approval_mode),
                note_required=r.note_required, artifact=_e(enums.RitualArtifact, r.artifact),
                conditions=json.dumps(r.conditions) if r.conditions is not None else None,
                group_id=ref("ritual_group", r.group), weight=r.weight, percentage=r.percentage,
                is_active=r.is_active, created_at=r.created_at or datetime.now(timezone.utc),
                updated_at=r.updated_at or datetime.now(timezone.utc),
            )).id
        for g in groups:
            if g.last_selected_ritual:
                await OxydeRitualGroup.objects.filter(id=ids["ritual_group"][g.id]).update(
                    last_selected_ritual_id=ref("ritual", g.last_selected_ritual))

        # Issues (parent in the second pass), their labels, aliases.
        issues = self._all("issue")
        source_identifier: dict[str, str] = {}
        for i in issues:
            key = p.projects[i.project]
            row = await OxydeIssue.objects.create(
                project_id=ref("project", i.project), identifier=f"{key}-{i.number}", number=i.number,
                title=i.title, description=i.description, status=_e(enums.IssueStatus, i.status),
                priority=_e(enums.IssuePriority, i.priority), issue_type=_e(enums.IssueType, i.issue_type),
                estimate=i.estimate, assignee_id=ref("person", i.assignee), creator_id=ref("person", i.creator),
                sprint_id=ref("sprint", i.sprint), due_date=i.due_date, completed_at=i.completed_at,
                claimed_at=i.claimed_at, status_pinned=i.status_pinned, import_id=imp.id,
                created_at=i.created_at or datetime.now(timezone.utc),
                updated_at=i.updated_at or datetime.now(timezone.utc),
            )
            ids["issue"][i.id] = row.id
            source_identifier[i.id] = i.identifier
            for lid in i.labels:
                await OxydeIssueLabel.objects.create(issue_id=row.id, label_id=ref("label", lid))
        for i in issues:
            if i.parent:
                await OxydeIssue.objects.filter(id=ids["issue"][i.id]).update(parent_id=ref("issue", i.parent))
        for proj in projects:
            if proj.default_epic:
                await OxydeProject.objects.filter(id=ids["project"][proj.id]).update(
                    default_epic_id=ref("issue", proj.default_epic))

        skipped = set(p.skipped_aliases)
        issue_project = {i.id: i.project for i in issues}

        async def alias(issue_bid: str, identifier: str, created_at) -> None:
            if identifier in skipped:
                return
            _, _, number = identifier.rpartition("-")
            await OxydeIssueAlias.objects.create(
                issue_id=ids["issue"][issue_bid], identifier=identifier,
                project_id=ids["project"][issue_project[issue_bid]],
                number=int(number) if re.fullmatch(r"[0-9]{1,10}", number) else 0,
                created_at=created_at or datetime.now(timezone.utc),
            )
            ids["issue_alias"][identifier] = identifier

        for a in self._all("issue_alias"):
            await alias(a.issue, a.identifier, a.created_at)
        for i in issues:
            if p.projects[i.project] != next(x.key for x in projects if x.id == i.project):
                await alias(i.id, source_identifier[i.id], None)

        ids_doc_bids = {d.id for d in b.records("document")}

        # Relations: by bundle id, or by identifier to an issue the importer
        # can see in the target team.
        dropped_relations = 0
        for rel in b.records("issue_relation"):
            other = ref("issue", rel.related_issue) if rel.related_issue else await self._visible_issue_id(
                rel.related_identifier, team_id)
            if other is None:
                dropped_relations += 1
                continue
            await OxydeIssueRelation.objects.create(
                issue_id=ref("issue", rel.issue), related_issue_id=other,
                relation_type=_e(enums.IssueRelationType, rel.relation_type),
                created_at=rel.created_at or datetime.now(timezone.utc),
            )

        for r in b.records("issue_revision"):
            await OxydeIssueDescriptionRevision.objects.create(
                issue_id=ref("issue", r.issue), version=r.version, description=r.description,
                author_id=ref("person", r.author), created_at=r.created_at or datetime.now(timezone.utc),
            )
        for c in b.records("issue_comment"):
            ids["issue_comment"][c.id] = (await OxydeIssueComment.objects.create(
                issue_id=ref("issue", c.issue), author_id=ref("person", c.author), content=c.content,
                created_at=c.created_at or datetime.now(timezone.utc),
                updated_at=c.updated_at or datetime.now(timezone.utc),
            )).id
        for a in b.records("issue_activity"):
            values = []
            for rule, value in zip(cb.activity_value_rules(a.activity_type, a.field_name), (a.old_value, a.new_value)):
                if isinstance(rule, str):
                    value = ref(rule, value)
                elif rule is not None and value is not None:
                    value = _ACTIVITY_ENUMS[a.field_name](value).name
                values.append(value)
            await OxydeIssueActivity.objects.create(
                issue_id=ref("issue", a.issue), user_id=ref("person", a.actor),
                activity_type=_e(enums.ActivityType, a.activity_type), field_name=a.field_name,
                old_value=values[0], new_value=values[1], created_at=a.created_at or datetime.now(timezone.utc),
            )

        # artifact_ref: a URL stays; a document's bundle ID becomes the new
        # document's id once documents exist (second pass, below).
        doc_refs: list[tuple[type, str, str]] = []
        for a in b.records("attestation"):
            row = await OxydeRitualAttestation.objects.create(
                ritual_id=ref("ritual", a.ritual), issue_id=ref("issue", a.issue), sprint_id=ref("sprint", a.sprint),
                attested_by=ref("person", a.attested_by), attested_at=a.attested_at or datetime.now(timezone.utc),
                note=a.note, artifact_ref=a.artifact_ref, approved_by=ref("person", a.approved_by),
                approved_at=a.approved_at,
            )
            if a.artifact_ref in ids_doc_bids:
                doc_refs.append((OxydeRitualAttestation, row.id, a.artifact_ref))
        for r in b.records("rejection"):
            row = await OxydeRitualRejection.objects.create(
                ritual_id=ref("ritual", r.ritual), issue_id=ref("issue", r.issue),
                attested_by_id=ref("person", r.attested_by), attested_at=r.attested_at,
                attestation_note=r.attestation_note, artifact_ref=r.artifact_ref,
                rejected_by_id=ref("person", r.rejected_by), rejected_at=r.rejected_at or datetime.now(timezone.utc),
                note=r.note, superseded_at=r.superseded_at,
            )
            if r.artifact_ref in ids_doc_bids:
                doc_refs.append((OxydeRitualRejection, row.id, r.artifact_ref))
        for t in b.records("budget_transaction"):
            await OxydeBudgetTransaction.objects.create(
                sprint_id=ref("sprint", t.sprint), issue_id=ref("issue", t.issue), user_id=ref("person", t.actor),
                points=t.points, tokens=t.tokens, issue_identifier=t.issue_identifier, issue_title=t.issue_title,
                sprint_name=t.sprint_name, created_at=t.created_at or datetime.now(timezone.utc),
            )

        for a in b.records("attachment"):
            target = self.store.path_for(a.sha256)
            if not target.is_file():
                await anyio.to_thread.run_sync(self._copy_blob, a.sha256, target)
            await OxydeAttachment.objects.create(
                issue_id=ref("issue", a.issue), comment_id=ref("issue_comment", a.comment),
                uploader_id=ref("person", a.uploader), sha256=a.sha256, size=a.size,
                content_type=a.content_type, filename=a.filename, created_at=a.created_at or datetime.now(timezone.utc),
            )

        for d in b.records("document"):
            row = await OxydeDocument.objects.create(
                team_id=team_id, author_id=ref("person", d.author), project_id=ref("project", d.project),
                sprint_id=ref("sprint", d.sprint), title=d.title, content=d.content, icon=d.icon, import_id=imp.id,
                created_at=d.created_at or datetime.now(timezone.utc),
                updated_at=d.updated_at or datetime.now(timezone.utc),
            )
            ids["document"][d.id] = row.id
            for lid in d.labels:
                await OxydeDocumentLabel.objects.create(document_id=row.id, label_id=ref("label", lid))
            for iid in d.issues:
                await OxydeDocumentIssue.objects.create(document_id=row.id, issue_id=ref("issue", iid))
        for model, row_id, doc_bid in doc_refs:
            await model.objects.filter(id=row_id).update(artifact_ref=ids["document"][doc_bid])
        for r in b.records("document_revision"):
            await OxydeDocumentRevision.objects.create(
                document_id=ref("document", r.document), version=r.version, title=r.title, content=r.content,
                author_id=ref("person", r.author), created_at=r.created_at or datetime.now(timezone.utc),
            )
        for c in b.records("document_comment"):
            await OxydeDocumentComment.objects.create(
                document_id=ref("document", c.document), author_id=ref("person", c.author), content=c.content,
                created_at=c.created_at or datetime.now(timezone.utc),
                updated_at=c.updated_at or datetime.now(timezone.utc),
            )
        for a in b.records("document_activity"):
            await OxydeDocumentActivity.objects.create(
                document_id=ref("document", a.document), team_id=team_id, user_id=ref("person", a.actor),
                activity_type=_e(enums.DocumentActivityType, a.activity_type), document_title=a.document_title,
                document_icon=a.document_icon, created_at=a.created_at or datetime.now(timezone.utc),
            )

        project_keys = {proj.key: p.projects[proj.id] for proj in projects}
        warnings = list(p.warnings)
        if dropped_relations:
            warnings.append(f"{dropped_relations} relation(s) to issues outside the bundle were not linked: "
                            "no visible issue here has that identifier")
        summary = {
            "projects": project_keys,
            "counts": {t.name: b.manifest.count(t.name) for t in cb.RECORD_TYPES},
            "notes": b.manifest.notes,
            "warnings": warnings,
        }
        await OxydeImport.objects.filter(id=imp.id).update(summary=json.dumps(summary, sort_keys=True))
        team = await OxydeTeam.objects.get(id=team_id)
        return {
            "team": {"id": team_id, "key": team.key, "name": team.name, "created": p.team_action == "create"},
            "projects": [{"source_key": k, "key": v, "id": ids["project"][pid]}
                         for pid, (k, v) in ((proj.id, (proj.key, p.projects[proj.id])) for proj in projects)],
            "people": {
                "matched": sum(1 for m in p.people.values() if m.action == "matched"),
                "placeholders": sum(1 for m in p.people.values() if m.action in ("placeholder", "new_placeholder")),
                "agents": sum(1 for m in p.people.values() if m.person.is_agent),
            },
            "counts": summary["counts"],
            "warnings": warnings,
        }

    def _copy_blob(self, sha256: str, target) -> None:
        target.parent.mkdir(parents=True, exist_ok=True)
        fd, tmp = tempfile.mkstemp(dir=target.parent, prefix=".import-")
        try:
            with os.fdopen(fd, "wb") as out, self.bundle.open_blob(sha256) as src:
                shutil.copyfileobj(src, out, 64 * 1024)
            os.replace(tmp, target)
        except BaseException:
            if os.path.exists(tmp):
                os.unlink(tmp)
            raise

    async def _visible_issue_id(self, identifier: str | None, team_id: str | None) -> str | None:
        """An issue of the target team that an earlier import from the
        same source instance brought in, by identifier or alias: the one
        this relation meant. An unrelated issue that merely has the same
        identifier here is never linked (#573 I5)."""
        instance = self.bundle.manifest.source.instance
        if not identifier or not instance or team_id is None:
            return None
        rows = await execute_raw(
            "SELECT i.id FROM issues i JOIN projects p ON p.id = i.project_id "
            "JOIN imports m ON m.id = i.import_id "
            "WHERE p.team_id = ? AND m.source_instance = ? AND (i.identifier = ? OR i.id IN "
            "(SELECT a.issue_id FROM issue_aliases a WHERE a.identifier = ?)) LIMIT 1",
            [team_id, instance, identifier, identifier],
        )
        return rows[0]["id"] if rows else None
