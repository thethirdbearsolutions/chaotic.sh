"""The records of a Chaotic bundle, schema version 1 (CHT-2112).

One pydantic model per record type, one JSONL file per type. The spec is
docs/bundle-format.md; this module is its executable form, and the two
are kept in step by ``tests/test_bundle_format.py``.

Conventions every record follows:

* ``id`` is a **bundle ID**: an opaque, non-empty string, unique among the
  records of its type. It means nothing outside the bundle. An exporter
  writes ``<type>-<n>``; a converter may write anything (``gh-issue-42``).
* A field that names another record holds that record's bundle ID, and
  the field's name says which type (``RECORD_REFS`` lists them all). A
  reference that can be absent is ``None``, never ``""``.
* Enums are their wire form (``"in_progress"``, not ``"IN_PROGRESS"``).
* Datetimes are ISO 8601 in UTC.
* Unknown fields are refused (``extra="forbid"``): adding a field is a
  schema change, which bumps ``SCHEMA_VERSION`` and adds a migration
  (``migrations.py``). That strictness is what lets the round-trip test
  (CHT-2116) notice a bundle that has drifted from the database.
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Annotated, Any, Literal

from pydantic import BaseModel, BeforeValidator, ConfigDict, Field, PlainSerializer

SCHEMA_VERSION = 1
FORMAT_NAME = "chaotic-bundle"

# The enum value sets, as Literals: this package imports nothing from the
# backend. backend/tests/test_bundle_enums.py pins each one to app.enums.
IssueStatus = Literal["backlog", "todo", "in_progress", "in_review", "done", "canceled"]
IssuePriority = Literal["no_priority", "urgent", "high", "medium", "low"]
IssueType = Literal["task", "bug", "feature", "chore", "docs", "tech_debt", "refactor", "epic"]
IssueRelationType = Literal["blocks", "relates_to", "duplicates"]
ActivityType = Literal[
    "created", "updated", "status_changed", "priority_changed", "assigned",
    "unassigned", "commented", "labeled", "unlabeled", "moved_to_sprint",
    "removed_from_sprint", "ritual_attested", "ritual_approved",
    "ritual_rejected", "intent_opened", "intent_cleared", "intent_canceled",
    "lease_expired", "email_delivery_failed", "moved",
]
DocumentActivityType = Literal["doc_created", "doc_updated", "doc_deleted", "doc_commented"]
SprintStatus = Literal["planned", "active", "completed"]
EstimateScale = Literal["fibonacci", "linear", "powers_of_2", "tshirt"]
UnestimatedHandling = Literal["default_one_point", "block_until_estimated"]
RitualTrigger = Literal["every_sprint", "ticket_close", "ticket_claim"]
ApprovalMode = Literal["auto", "review", "gate"]
RitualArtifact = Literal["document", "url"]
SelectionMode = Literal["random_one", "round_robin", "percentage"]
TeamRole = Literal["owner", "admin", "member"]
AgentKind = Literal["assistant", "service", "session"]
Scope = Literal["team", "project"]


def _utc(value: Any) -> Any:
    if isinstance(value, str):
        value = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if isinstance(value, datetime):
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)
    return value


def format_datetime(value: datetime) -> str:
    """The one spelling of a datetime in a bundle: UTC, microseconds, ``Z``."""
    return value.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ")


Timestamp = Annotated[
    datetime,
    BeforeValidator(_utc),
    PlainSerializer(format_datetime, return_type=str, when_used="json"),
]
BundleId = Annotated[str, Field(min_length=1, max_length=200)]
Ref = BundleId | None


class Record(BaseModel):
    """Base of every record: strict, and with a bundle ``id``."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    id: BundleId


# --------------------------------------------------------------------------
# People and the team


class Person(Record):
    """A user or an agent, as an identity. Never a credential: no password
    hash, API key, OAuth grant or session is ever in a bundle.

    ``email`` is how an import matches a human to an account on the target
    (CHT-2114); a converter that has none (a GitHub login) leaves it None
    and the import maps the person by hand or to a placeholder.
    ``team_role`` is the person's role in the bundle's team, or None when
    they only appear as an author (a former member, or someone from
    another team who commented). An agent's ``owner`` is the human it acts
    for; ``project`` narrows a project-scoped agent.
    """

    name: str
    email: str | None = None
    is_agent: bool = False
    agent_kind: AgentKind | None = None
    owner: Ref = None
    project: Ref = None
    team_role: TeamRole | None = None
    is_active: bool = True
    bio: str | None = None
    pronouns: str | None = None
    tagline: str | None = None
    created_at: Timestamp | None = None


class Team(Record):
    """The bundle's team: exactly one record, whatever the scope."""

    key: str
    name: str
    description: str | None = None
    logo_url: str | None = None
    created_at: Timestamp | None = None


class Label(Record):
    name: str
    color: str = "#6366f1"
    description: str | None = None
    created_at: Timestamp | None = None


class Template(Record):
    """A team template. ``body`` is the template document itself, the same
    ``{"version": 1, "sections": {...}}`` that ``chaotic template export``
    writes as YAML (CHT-1260), here as a JSON object."""

    name: str
    description: str | None = None
    body: dict[str, Any]
    created_at: Timestamp | None = None
    updated_at: Timestamp | None = None


# --------------------------------------------------------------------------
# Projects, sprints and rituals


class Project(Record):
    key: str
    name: str
    description: str | None = None
    color: str = "#6366f1"
    icon: str | None = None
    lead: Ref = None
    issue_count: int = Field(default=0, ge=0)
    estimate_scale: EstimateScale = "fibonacci"
    unestimated_handling: UnestimatedHandling = "default_one_point"
    default_sprint_budget: int | None = None
    human_rituals_required: bool = False
    require_estimate_on_claim: bool = False
    require_assignee_on_claim: bool = False
    require_epic_on_close: bool = False
    default_epic: Ref = None
    created_at: Timestamp | None = None
    updated_at: Timestamp | None = None


class Sprint(Record):
    project: BundleId
    name: str
    description: str | None = None
    status: SprintStatus = "planned"
    activated_at: Timestamp | None = None
    closed_at: Timestamp | None = None
    budget: int | None = None
    budget_explicit: bool = False
    points_spent: int = 0
    limbo: bool = False
    created_at: Timestamp | None = None
    updated_at: Timestamp | None = None


class RitualGroup(Record):
    project: BundleId
    name: str
    selection_mode: SelectionMode = "random_one"
    last_selected_ritual: Ref = None
    created_at: Timestamp | None = None


class Ritual(Record):
    project: BundleId
    name: str
    prompt: str
    trigger: RitualTrigger = "every_sprint"
    approval_mode: ApprovalMode = "auto"
    note_required: bool = True
    artifact: RitualArtifact | None = None
    conditions: dict[str, Any] | None = None
    group: Ref = None
    weight: float = 1.0
    percentage: float | None = None
    is_active: bool = True
    created_at: Timestamp | None = None
    updated_at: Timestamp | None = None


# --------------------------------------------------------------------------
# Issues and their history


class Issue(Record):
    """An issue. ``number`` is its number in its project; ``identifier`` is
    what it was called at the source (``ENG-12``), kept so an import can
    alias the old name when a key collision forces a new one. A live claim
    lease is not exported: it means nothing on another instance."""

    project: BundleId
    number: int = Field(ge=1)
    identifier: str
    title: str
    description: str | None = None
    status: IssueStatus = "backlog"
    priority: IssuePriority = "no_priority"
    issue_type: IssueType = "task"
    estimate: int | None = None
    assignee: Ref = None
    creator: Ref = None
    sprint: Ref = None
    parent: Ref = None
    labels: list[BundleId] = Field(default_factory=list)
    due_date: Timestamp | None = None
    completed_at: Timestamp | None = None
    claimed_at: Timestamp | None = None
    status_pinned: bool = False
    created_at: Timestamp | None = None
    updated_at: Timestamp | None = None


class IssueAlias(Record):
    """A name an issue answered to before, at the source: what a move
    left behind (``OLD-7`` after the issue became ``NEW-3``)."""

    issue: BundleId
    identifier: str
    created_at: Timestamp | None = None


class IssueRelation(Record):
    """``issue`` ``relation_type`` the other side. The other side is
    ``related_issue`` when it is in the bundle, else
    ``related_identifier``, its identifier at the source (a project export
    whose issue blocks one in a sibling project); an import links that one
    when the target has an issue by that identifier. Exactly one is set."""

    issue: BundleId
    related_issue: Ref = None
    related_identifier: str | None = None
    relation_type: IssueRelationType = "relates_to"
    created_at: Timestamp | None = None


class IssueRevision(Record):
    """One version of an issue's description (CHT-1340)."""

    issue: BundleId
    version: int = Field(ge=1)
    description: str | None = None
    author: Ref = None
    created_at: Timestamp | None = None


class IssueComment(Record):
    issue: BundleId
    author: Ref = None
    content: str
    created_at: Timestamp | None = None
    updated_at: Timestamp | None = None


# An activity's old/new values are free text, stored as written, except
# for these fields, whose values are row ids at the source and so are
# bundle IDs of the named type in a bundle (None when the row was not
# exported, e.g. a sprint of a project outside a project bundle).
ACTIVITY_ID_FIELDS: dict[str, str] = {
    "assignee_id": "person",
    "sprint_id": "sprint",
    "parent_id": "issue",
    "project_id": "project",
}


class IssueActivity(Record):
    issue: BundleId
    actor: Ref = None
    activity_type: ActivityType
    field_name: str | None = None
    old_value: str | None = None
    new_value: str | None = None
    created_at: Timestamp | None = None


class Attestation(Record):
    """A ritual attestation, of an issue (ticket rituals) or a sprint
    (sprint rituals): exactly one of ``issue`` and ``sprint`` is set."""

    ritual: BundleId
    issue: Ref = None
    sprint: Ref = None
    attested_by: Ref = None
    attested_at: Timestamp | None = None
    note: str | None = None
    artifact_ref: str | None = None
    approved_by: Ref = None
    approved_at: Timestamp | None = None


class Rejection(Record):
    ritual: BundleId
    issue: BundleId
    attested_by: Ref = None
    attested_at: Timestamp | None = None
    attestation_note: str | None = None
    artifact_ref: str | None = None
    rejected_by: Ref = None
    rejected_at: Timestamp | None = None
    note: str
    superseded_at: Timestamp | None = None


class BudgetTransaction(Record):
    """A charge to a sprint's budget. ``issue_identifier``, ``issue_title``
    and ``sprint_name`` are the snapshot the ledger keeps, as at the
    source; ``issue`` is None when the issue was deleted since."""

    sprint: BundleId
    issue: Ref = None
    actor: Ref = None
    points: int
    tokens: int | None = None
    issue_identifier: str
    issue_title: str
    sprint_name: str
    created_at: Timestamp | None = None


class Attachment(Record):
    """A file on an issue. Its bytes are ``blobs/<sha256>`` in the bundle."""

    issue: BundleId
    comment: Ref = None
    uploader: Ref = None
    sha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    size: int = Field(ge=0)
    content_type: str
    filename: str
    created_at: Timestamp | None = None


# --------------------------------------------------------------------------
# Documents


class Document(Record):
    """A document: team-wide, or of a project (``project``), or of a
    sprint (``sprint``). ``issues`` are the issues it is linked to."""

    project: Ref = None
    sprint: Ref = None
    author: Ref = None
    title: str
    content: str | None = None
    icon: str | None = None
    labels: list[BundleId] = Field(default_factory=list)
    issues: list[BundleId] = Field(default_factory=list)
    created_at: Timestamp | None = None
    updated_at: Timestamp | None = None


class DocumentRevision(Record):
    document: BundleId
    version: int = Field(ge=1)
    title: str
    content: str | None = None
    author: Ref = None
    created_at: Timestamp | None = None


class DocumentComment(Record):
    document: BundleId
    author: Ref = None
    content: str
    created_at: Timestamp | None = None
    updated_at: Timestamp | None = None


class DocumentActivity(Record):
    """A document feed entry. ``document`` is None for one whose document
    was deleted (``doc_deleted`` keeps the title and icon it had)."""

    document: Ref = None
    actor: Ref = None
    activity_type: DocumentActivityType
    document_title: str | None = None
    document_icon: str | None = None
    created_at: Timestamp | None = None


# --------------------------------------------------------------------------
# The registry


class RecordType:
    """One record type: its name, its file, its model, and the fields of
    it that are references (field -> referenced type; a list field holds
    several)."""

    def __init__(self, name: str, model: type[Record], refs: dict[str, str], plural: str | None = None):
        self.name = name
        self.file = f"{plural or name + 's'}.jsonl"
        self.model = model
        self.refs = refs

    def __repr__(self) -> str:  # pragma: no cover - debugging aid
        return f"RecordType({self.name!r})"


# In dependency order: a record only references types listed before it,
# except where noted (a project's default_epic and a ritual group's
# last_selected_ritual point forward; an issue's parent, at itself). An
# importer creates rows in this order and fills the forward references
# in a second pass.
RECORD_TYPES: tuple[RecordType, ...] = (
    RecordType("team", Team, {}),
    RecordType("person", Person, {"owner": "person", "project": "project"}, plural="people"),
    RecordType("label", Label, {}),
    RecordType("template", Template, {}),
    RecordType("project", Project, {"lead": "person", "default_epic": "issue"}),
    RecordType("sprint", Sprint, {"project": "project"}),
    RecordType("ritual_group", RitualGroup, {"project": "project", "last_selected_ritual": "ritual"}),
    RecordType("ritual", Ritual, {"project": "project", "group": "ritual_group"}),
    RecordType("issue", Issue, {
        "project": "project", "assignee": "person", "creator": "person",
        "sprint": "sprint", "parent": "issue", "labels": "label",
    }),
    RecordType("issue_alias", IssueAlias, {"issue": "issue"}, plural="issue_aliases"),
    RecordType("issue_relation", IssueRelation, {"issue": "issue", "related_issue": "issue"}),
    RecordType("issue_revision", IssueRevision, {"issue": "issue", "author": "person"}),
    RecordType("issue_comment", IssueComment, {"issue": "issue", "author": "person"}),
    RecordType("issue_activity", IssueActivity, {"issue": "issue", "actor": "person"}, plural="issue_activities"),
    RecordType("attestation", Attestation, {
        "ritual": "ritual", "issue": "issue", "sprint": "sprint",
        "attested_by": "person", "approved_by": "person",
    }),
    RecordType("rejection", Rejection, {
        "ritual": "ritual", "issue": "issue",
        "attested_by": "person", "rejected_by": "person",
    }),
    RecordType("budget_transaction", BudgetTransaction, {
        "sprint": "sprint", "issue": "issue", "actor": "person",
    }),
    RecordType("attachment", Attachment, {
        "issue": "issue", "comment": "issue_comment", "uploader": "person",
    }),
    RecordType("document", Document, {
        "project": "project", "sprint": "sprint", "author": "person",
        "labels": "label", "issues": "issue",
    }),
    RecordType("document_revision", DocumentRevision, {"document": "document", "author": "person"}),
    RecordType("document_comment", DocumentComment, {"document": "document", "author": "person"}),
    RecordType("document_activity", DocumentActivity, {"document": "document", "actor": "person"},
               plural="document_activities"),
)

RECORD_TYPES_BY_NAME: dict[str, RecordType] = {t.name: t for t in RECORD_TYPES}
RECORD_TYPES_BY_FILE: dict[str, RecordType] = {t.file: t for t in RECORD_TYPES}


def record_type(name: str) -> RecordType:
    try:
        return RECORD_TYPES_BY_NAME[name]
    except KeyError:
        raise KeyError(f"unknown bundle record type {name!r}") from None
