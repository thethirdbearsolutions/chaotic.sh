"""The records of a Chaotic bundle, schema version 1 (CHT-2112).

One pydantic model per record type, one JSONL file per type. The spec is
docs/bundle-format.md; this module is its executable form, and the two
are kept in step by ``tests/test_bundle_format.py``.

Conventions every record follows:

* ``id`` is a **bundle ID**: an opaque, non-empty string, unique among the
  records of its type. It means nothing outside the bundle. An exporter
  writes ``<type>-<n>``; a converter may write anything (``gh-issue-42``).
* A field that names another record is typed ``Ref("<type>")`` (or a list
  of them) and holds that record's bundle ID. The annotation is the only
  declaration: ``RecordType.refs`` is read off it, so a reference cannot
  exist without the validator checking it and the importer remapping it.
  A reference that can be absent is ``None``, never ``""``.
* Enums are their wire form (``"in_progress"``, not ``"IN_PROGRESS"``).
* Datetimes are ISO 8601 in UTC.
* Unknown fields are refused (``extra="forbid"``): adding a field is a
  schema change, which bumps ``SCHEMA_VERSION`` and adds a migration
  (``migrations.py``). That strictness is what lets the round-trip test
  (CHT-2116) notice a bundle that has drifted from the database.
"""
from __future__ import annotations

import re
import typing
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


# --------------------------------------------------------------------------
# Datetimes

# RFC 3339 / ISO 8601 extended format, with any number of fractional
# digits (beads writes nanoseconds) and an optional offset. Parsed here,
# not by datetime.fromisoformat, which on Python 3.10 takes only 3 or 6
# fractional digits.
_ISO = re.compile(
    r"^(?P<date>\d{4}-\d{2}-\d{2})(?:[T ](?P<h>\d{2}):(?P<m>\d{2})(?::(?P<s>\d{2})(?:[.,](?P<f>\d+))?)?"
    r"(?P<tz>Z|z|[+-]\d{2}(?::?\d{2})?)?)?$"
)


def parse_datetime(text: str) -> datetime:
    m = _ISO.match(text.strip())
    if not m:
        raise ValueError(f"{text!r} is not an ISO 8601 datetime")
    frac = (m["f"] or "0")[:6].ljust(6, "0")
    tz = m["tz"] or ""
    if tz in ("Z", "z"):
        tz = "+00:00"
    elif len(tz) == 3:  # an hour-only offset, as PostgreSQL writes it: "+00"
        tz = f"{tz}:00"
    elif tz and ":" not in tz:
        tz = f"{tz[:3]}:{tz[3:]}"
    # A bare date (Linear's due dates) is midnight UTC.
    return datetime.fromisoformat(f"{m['date']}T{m['h'] or '00'}:{m['m'] or '00'}:{m['s'] or '00'}.{frac}{tz}")


def _utc(value: Any) -> Any:
    if isinstance(value, str):
        value = parse_datetime(value)
    if isinstance(value, datetime):
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)
    return value


def format_datetime(value: datetime) -> str:
    """The one spelling of a datetime in a bundle: UTC, a four-digit year,
    microseconds, ``Z``."""
    return value.astimezone(timezone.utc).replace(tzinfo=None).isoformat(timespec="microseconds") + "Z"


Timestamp = Annotated[
    datetime,
    BeforeValidator(_utc),
    PlainSerializer(format_datetime, return_type=str, when_used="json"),
]


# --------------------------------------------------------------------------
# Bundle IDs and references


class RefTo:
    """Annotation marker: the field holds the bundle ID of a ``target``."""

    __slots__ = ("target",)

    def __init__(self, target: str):
        self.target = target

    def __repr__(self) -> str:  # pragma: no cover - debugging aid
        return f"RefTo({self.target!r})"


BundleId = Annotated[str, Field(min_length=1, max_length=200)]


def Ref(target: str) -> Any:  # noqa: N802 -- reads as a type in annotations
    return Annotated[str, Field(min_length=1, max_length=200), RefTo(target)]


PersonRef = Ref("person")
ProjectRef = Ref("project")
IssueRef = Ref("issue")
SprintRef = Ref("sprint")
LabelRef = Ref("label")
RitualRef = Ref("ritual")
RitualGroupRef = Ref("ritual_group")
CommentRef = Ref("issue_comment")
DocumentRef = Ref("document")

Text = Annotated[str, Field(min_length=1)]
# The backend keeps colours as free text (a CSS name, a hex code, even
# ""), so a bundle does too: it must carry whatever a real row holds.
Color = str
Key = Annotated[str, Field(min_length=2, max_length=10, pattern=r"^[A-Z0-9]+$")]
NonNegative = Annotated[int, Field(ge=0)]
# Issue numbers and counters: far above any real project, far below what
# would overflow the target's numbering (PR #573 review C1).
MAX_NUMBER = 10 ** 9
IssueNumber = Annotated[int, Field(ge=1, le=MAX_NUMBER)]
Finite = Annotated[float, Field(allow_inf_nan=False)]
Email = Annotated[str, Field(min_length=3, max_length=320, pattern=r"^[^@\s]+@[^@\s]+$")]


class Record(BaseModel):
    """Base of every record: strict, and with a bundle ``id``."""

    model_config = ConfigDict(extra="forbid", frozen=True, allow_inf_nan=False)

    id: BundleId


# --------------------------------------------------------------------------
# People and the team


class Person(Record):
    """A user or an agent, as an identity. Never a credential: no password
    hash, API key, OAuth grant or session is ever in a bundle, nor a
    capability (``can_register``) or a harness's session key
    (``external_ref``): both are about the source instance's sessions.

    ``email`` is how an import matches a human to an account on the target
    (CHT-2114); a converter that has none (a GitHub login) leaves it None
    and the import maps the person by hand or to a placeholder.
    ``team_role`` is the person's role in the bundle's team, or None when
    they only appear as an author (a former member, or someone from
    another team who commented); ``joined_at`` is when they joined it. An
    agent's ``owner`` is the human it acts for; ``project`` narrows a
    project-scoped agent.
    """

    name: Text
    email: Email | None = None
    is_agent: bool = False
    agent_kind: AgentKind | None = None
    owner: PersonRef | None = None
    project: ProjectRef | None = None
    team_role: TeamRole | None = None
    joined_at: Timestamp | None = None
    is_active: bool = True
    bio: str | None = None
    pronouns: str | None = None
    tagline: str | None = None
    created_at: Timestamp | None = None


class Team(Record):
    """The bundle's team: exactly one record, whatever the scope."""

    key: Key
    name: Text
    description: str | None = None
    logo_url: str | None = None
    created_at: Timestamp | None = None
    updated_at: Timestamp | None = None


class Label(Record):
    name: Text
    color: Color = "#6366f1"
    description: str | None = None
    created_at: Timestamp | None = None


class Template(Record):
    """A team template. ``body`` is the template document itself, the same
    ``{"version": 1, "sections": {...}}`` that ``chaotic template export``
    writes as YAML (CHT-1260), here as a JSON object."""

    name: Text
    description: str | None = None
    body: dict[str, Any]
    created_at: Timestamp | None = None
    updated_at: Timestamp | None = None


# --------------------------------------------------------------------------
# Projects, sprints and rituals


class Project(Record):
    key: Key
    name: Text
    description: str | None = None
    color: Color = "#6366f1"
    icon: str | None = None
    lead: PersonRef | None = None
    issue_count: int = Field(default=0, ge=0, le=MAX_NUMBER)
    estimate_scale: EstimateScale = "fibonacci"
    unestimated_handling: UnestimatedHandling = "default_one_point"
    default_sprint_budget: NonNegative | None = None
    human_rituals_required: bool = False
    require_estimate_on_claim: bool = False
    require_assignee_on_claim: bool = False
    require_epic_on_close: bool = False
    default_epic: IssueRef | None = None
    created_at: Timestamp | None = None
    updated_at: Timestamp | None = None


class Sprint(Record):
    project: ProjectRef
    name: Text
    description: str | None = None
    status: SprintStatus = "planned"
    activated_at: Timestamp | None = None
    closed_at: Timestamp | None = None
    budget: NonNegative | None = None
    budget_explicit: bool = False
    points_spent: NonNegative = 0
    limbo: bool = False
    created_at: Timestamp | None = None
    updated_at: Timestamp | None = None


class RitualGroup(Record):
    project: ProjectRef
    name: Text
    selection_mode: SelectionMode = "random_one"
    last_selected_ritual: RitualRef | None = None
    created_at: Timestamp | None = None


class Ritual(Record):
    project: ProjectRef
    name: Text
    prompt: str
    trigger: RitualTrigger = "every_sprint"
    approval_mode: ApprovalMode = "auto"
    note_required: bool = True
    artifact: RitualArtifact | None = None
    conditions: dict[str, Any] | None = None
    group: RitualGroupRef | None = None
    weight: Finite = 1.0
    percentage: Finite | None = None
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

    project: ProjectRef
    number: IssueNumber
    identifier: Text
    title: Text
    description: str | None = None
    status: IssueStatus = "backlog"
    priority: IssuePriority = "no_priority"
    issue_type: IssueType = "task"
    estimate: NonNegative | None = None
    assignee: PersonRef | None = None
    creator: PersonRef | None = None
    sprint: SprintRef | None = None
    parent: IssueRef | None = None
    labels: list[LabelRef] = Field(default_factory=list)
    due_date: Timestamp | None = None
    completed_at: Timestamp | None = None
    claimed_at: Timestamp | None = None
    status_pinned: bool = False
    created_at: Timestamp | None = None
    updated_at: Timestamp | None = None


class IssueAlias(Record):
    """A name an issue answered to before, at the source: what a move
    left behind (``OLD-7`` after the issue became ``NEW-3``). The import
    derives the alias's project and number from the identifier and the
    target's projects."""

    issue: IssueRef
    identifier: Text
    created_at: Timestamp | None = None


class IssueRelation(Record):
    """``issue`` ``relation_type`` the other side. The other side is
    ``related_issue`` when it is in the bundle, else
    ``related_identifier``, its identifier at the source (a project export
    whose issue blocks one in a sibling project); an import links that one
    when the target has an issue by that identifier. Exactly one is set."""

    issue: IssueRef
    related_issue: IssueRef | None = None
    related_identifier: Text | None = None
    relation_type: IssueRelationType = "relates_to"
    created_at: Timestamp | None = None


class IssueRevision(Record):
    """One version of an issue's description (CHT-1340)."""

    issue: IssueRef
    version: int = Field(ge=1)
    description: str | None = None
    author: PersonRef | None = None
    created_at: Timestamp | None = None


class IssueComment(Record):
    issue: IssueRef
    author: PersonRef | None = None
    content: str
    created_at: Timestamp | None = None
    updated_at: Timestamp | None = None


# An activity's old/new values are free text, stored as written, except
# for these fields, whose values are row ids at the source and so are
# bundle IDs of the named type in a bundle (None when the row was not
# exported, e.g. a sprint of a project outside a project bundle)...
ACTIVITY_ID_FIELDS: dict[str, str] = {
    "assignee_id": "person",
    "sprint_id": "sprint",
    "parent_id": "issue",
    "project_id": "project",
}
# ...and these, whose values are an enum's: their wire form in a bundle
# (``"in_progress"``), whatever spelling the source stored.
ACTIVITY_ENUM_FIELDS: dict[str, Any] = {
    "status": IssueStatus,
    "priority": IssuePriority,
    "issue_type": IssueType,
}


# The activity types whose field_name names a changed issue field. Only
# these follow the two rules above: a ritual activity's field_name is the
# ritual's name and its new_value the note, and a move's project_id values
# are identifiers ("OLD-7"), not ids.
ACTIVITY_FIELD_CHANGE_TYPES = frozenset({
    "updated", "status_changed", "priority_changed", "assigned", "unassigned",
    "moved_to_sprint", "removed_from_sprint", "lease_expired",
})


def activity_value_rules(activity_type: str, field_name: str | None) -> tuple[Any, Any]:
    """What each of an activity's (old_value, new_value) must be: a
    referenced type's name (a bundle ID of it), the Literal of an enum
    (its wire form), or None (free text)."""
    if activity_type in ACTIVITY_FIELD_CHANGE_TYPES and field_name:
        rule = ACTIVITY_ID_FIELDS.get(field_name) or ACTIVITY_ENUM_FIELDS.get(field_name)
        return rule, rule
    if activity_type == "intent_canceled" and not field_name:
        # The displaced initiator of the canceled intent.
        return "person", None
    return None, None


class IssueActivity(Record):
    issue: IssueRef
    actor: PersonRef | None = None
    activity_type: ActivityType
    field_name: str | None = None
    old_value: str | None = None
    new_value: str | None = None
    created_at: Timestamp | None = None


class Attestation(Record):
    """A ritual attestation, of an issue (ticket rituals) or a sprint
    (sprint rituals): exactly one of ``issue`` and ``sprint`` is set. An
    issue's attestations stay with it when it moves to another project,
    so its ritual may be another project's. ``artifact_ref`` is an
    absolute URL or a document's bundle ID, judged by the value, not by
    the ritual's artifact setting, which can change after the fact."""

    ritual: RitualRef
    issue: IssueRef | None = None
    sprint: SprintRef | None = None
    attested_by: PersonRef | None = None
    attested_at: Timestamp | None = None
    note: str | None = None
    artifact_ref: str | None = None
    approved_by: PersonRef | None = None
    approved_at: Timestamp | None = None


class Rejection(Record):
    ritual: RitualRef
    issue: IssueRef
    attested_by: PersonRef | None = None
    attested_at: Timestamp | None = None
    attestation_note: str | None = None
    artifact_ref: str | None = None
    rejected_by: PersonRef | None = None
    rejected_at: Timestamp | None = None
    note: str
    superseded_at: Timestamp | None = None


class BudgetTransaction(Record):
    """A charge to a sprint's budget. ``issue_identifier``, ``issue_title``
    and ``sprint_name`` are the snapshot the ledger keeps, as at the
    source; ``issue`` is None when the issue was deleted since. Points can
    be negative (a refund)."""

    sprint: SprintRef
    issue: IssueRef | None = None
    actor: PersonRef | None = None
    points: int
    tokens: NonNegative | None = None
    issue_identifier: str
    issue_title: str
    sprint_name: str
    created_at: Timestamp | None = None


class Attachment(Record):
    """A file on an issue. Its bytes are ``blobs/<sha256>`` in the bundle."""

    issue: IssueRef
    comment: CommentRef | None = None
    uploader: PersonRef | None = None
    sha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    size: NonNegative
    content_type: Text
    filename: Text
    created_at: Timestamp | None = None


# --------------------------------------------------------------------------
# Documents


class Document(Record):
    """A document: team-wide, or of a project (``project``), or of a
    sprint (``sprint``). ``issues`` are the issues it is linked to."""

    project: ProjectRef | None = None
    sprint: SprintRef | None = None
    author: PersonRef | None = None
    title: Text
    content: str | None = None
    icon: str | None = None
    labels: list[LabelRef] = Field(default_factory=list)
    issues: list[IssueRef] = Field(default_factory=list)
    created_at: Timestamp | None = None
    updated_at: Timestamp | None = None


class DocumentRevision(Record):
    document: DocumentRef
    version: int = Field(ge=1)
    title: str
    content: str | None = None
    author: PersonRef | None = None
    created_at: Timestamp | None = None


class DocumentComment(Record):
    document: DocumentRef
    author: PersonRef | None = None
    content: str
    created_at: Timestamp | None = None
    updated_at: Timestamp | None = None


class DocumentActivity(Record):
    """A document feed entry. ``document`` is None for one whose document
    was deleted (``doc_deleted`` keeps the title and icon it had)."""

    document: DocumentRef | None = None
    actor: PersonRef | None = None
    activity_type: DocumentActivityType
    document_title: str | None = None
    document_icon: str | None = None
    created_at: Timestamp | None = None


# --------------------------------------------------------------------------
# The registry


def _ref_target(annotation: Any, metadata: list[Any]) -> tuple[str, bool] | None:
    """(referenced type, is a list) for a field typed with ``Ref(...)``,
    else None."""
    for m in metadata:
        if isinstance(m, RefTo):
            return m.target, False

    def walk(tp: Any, in_list: bool) -> tuple[str, bool] | None:
        if typing.get_origin(tp) is Annotated:
            for m in tp.__metadata__:
                if isinstance(m, RefTo):
                    return m.target, in_list
            return walk(typing.get_args(tp)[0], in_list)
        origin = typing.get_origin(tp)
        for arg in typing.get_args(tp):
            found = walk(arg, in_list or origin is list)
            if found:
                return found
        return None

    return walk(annotation, False)


class RecordType:
    """One record type: its name, its file, its model, and the fields of
    it that are references (field -> referenced type), read off the
    model's ``Ref(...)`` annotations. ``list_refs`` are the ones that
    hold several."""

    def __init__(self, name: str, model: type[Record], plural: str | None = None):
        self.name = name
        self.file = f"{plural or name + 's'}.jsonl"
        self.model = model
        self.refs: dict[str, str] = {}
        self.list_refs: set[str] = set()
        for field_name, info in model.model_fields.items():
            found = _ref_target(info.annotation, list(info.metadata))
            if found:
                self.refs[field_name] = found[0]
                if found[1]:
                    self.list_refs.add(field_name)

    def __repr__(self) -> str:  # pragma: no cover - debugging aid
        return f"RecordType({self.name!r})"


# In dependency order: a record only references types listed before it,
# except where noted (a project's default_epic and a ritual group's
# last_selected_ritual point forward; an issue's parent, at itself). An
# importer creates rows in this order and fills the forward references
# in a second pass.
RECORD_TYPES: tuple[RecordType, ...] = (
    RecordType("team", Team),
    RecordType("person", Person, plural="people"),
    RecordType("label", Label),
    RecordType("template", Template),
    RecordType("project", Project),
    RecordType("sprint", Sprint),
    RecordType("ritual_group", RitualGroup),
    RecordType("ritual", Ritual),
    RecordType("issue", Issue),
    RecordType("issue_alias", IssueAlias, plural="issue_aliases"),
    RecordType("issue_relation", IssueRelation),
    RecordType("issue_revision", IssueRevision),
    RecordType("issue_comment", IssueComment),
    RecordType("issue_activity", IssueActivity, plural="issue_activities"),
    RecordType("attestation", Attestation),
    RecordType("rejection", Rejection),
    RecordType("budget_transaction", BudgetTransaction),
    RecordType("attachment", Attachment),
    RecordType("document", Document),
    RecordType("document_revision", DocumentRevision),
    RecordType("document_comment", DocumentComment),
    RecordType("document_activity", DocumentActivity, plural="document_activities"),
)

RECORD_TYPES_BY_NAME: dict[str, RecordType] = {t.name: t for t in RECORD_TYPES}
RECORD_TYPES_BY_FILE: dict[str, RecordType] = {t.file: t for t in RECORD_TYPES}


def record_type(name: str) -> RecordType:
    try:
        return RECORD_TYPES_BY_NAME[name]
    except KeyError:
        raise KeyError(f"unknown bundle record type {name!r}") from None
