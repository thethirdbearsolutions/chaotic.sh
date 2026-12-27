"""Issue schemas."""
from datetime import datetime
from typing import Any, ClassVar, Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from app.schemas.error import ErrorSummary
from app.schemas.partial import PartialUpdate
from app.enums import IssueStatus, IssuePriority, IssueType, ActivityType, IssueRelationType
from app.schemas.authorship import name_actor, name_deleted_author
from app.schemas.principal import HasPrincipals, PrincipalSummary
from app.schemas.web_link import HasWebLink
from app.utils import DateTimeUTC


def _coerce_enum(enum_cls, v):
    """Coerce enum name strings from Oxyde to enum members."""
    if isinstance(v, enum_cls):
        return v
    if isinstance(v, str):
        try:
            return enum_cls[v]
        except KeyError:
            return enum_cls(v)
    return v


class IssueCreate(BaseModel):
    """Schema for creating an issue."""

    title: str = Field(min_length=1, max_length=500)
    description: str | None = None
    status: IssueStatus = IssueStatus.BACKLOG
    priority: IssuePriority = IssuePriority.NO_PRIORITY
    issue_type: IssueType = IssueType.TASK
    estimate: int | None = Field(None, ge=0, le=100)
    assignee_id: str | None = None
    owner_id: str | None = None  # whose part it is: someone who looks after one (CHT-2457)
    sprint_id: str | None = None
    parent_id: str | None = None
    due_date: datetime | None = None
    label_ids: list[str] = []


class IssueExpect(BaseModel):
    """What the sender last saw in the fields it names, null for one that
    was empty (CHT-2549). An unknown name is refused: ignored, it would
    save what the sender asked to have checked."""

    model_config = ConfigDict(extra="forbid")

    title: str | None = None
    description: str | None = None
    status: IssueStatus | None = None
    priority: IssuePriority | None = None
    issue_type: IssueType | None = None
    estimate: int | None = None
    assignee_id: str | None = None
    owner_id: str | None = None
    sprint_id: str | None = None
    parent_id: str | None = None
    due_date: datetime | None = None
    label_ids: list[str] | None = None  # in any order


class IssueUpdate(PartialUpdate):
    """Schema for updating an issue."""

    never_empty: ClassVar[frozenset[str]] = frozenset({"title", "status", "priority", "issue_type"})

    title: str | None = Field(default=None, min_length=1, max_length=500)
    description: str | None = None
    status: IssueStatus | None = None
    priority: IssuePriority | None = None
    issue_type: IssueType | None = None
    estimate: int | None = Field(None, ge=0, le=100)
    assignee_id: str | None = None
    owner_id: str | None = None  # whose part it is: someone who looks after one (CHT-2457)
    sprint_id: str | None = None
    parent_id: str | None = None
    due_date: datetime | None = None
    label_ids: list[str] | None = None
    # CHT-1246: claim lease duration override, in seconds. Not a stored
    # column -- IssueService.update() reads it off this schema and
    # excludes it from the generic field-diff/save path (same treatment
    # as label_ids). Only has an effect on a self-claim (assignee_id ==
    # the acting principal, status -> IN_PROGRESS); ignored otherwise,
    # including when someone else moves an agent's ticket into progress,
    # which gives the agent the default lease (CHT-2011).
    lease_seconds: int | None = Field(default=None, ge=1)
    # CHT-1901: an epic's status follows its children until set by hand;
    # true unpins it and takes the derived status at once. Not a column
    # (status_pinned is); ignored for issues that are not epics.
    status_follows_children: bool | None = None
    # CHT-1472: ritual name -> note, attested in the same transaction as
    # the update (app.api.issues.update_issue). Not a column.
    attest: dict[str, str] | None = None
    # CHT-2549: save only if these fields still hold these values, else
    # 409 `changed_since`. They need not be the ones being changed. Not a
    # column; the route checks it, so the service never sees it.
    expect: IssueExpect | None = None

    @model_validator(mode="after")
    def _follow_or_set_status(self):
        if self.status_follows_children and self.status is not None:
            raise ValueError("Pass either status or status_follows_children, not both")
        return self


class IssueDecision(BaseModel):
    """What a person decided about a ticket's work (CHT-2567)."""

    verdict: str = Field(description="`approved` or `sent_back`. There may be more kinds later.")
    ritual_id: str
    ritual_name: str
    by_id: str | None = Field(description="Who decided. Null if their account is gone.")
    by_name: str | None
    at: DateTimeUTC
    note: str | None = Field(description="What they said with it: always there when they sent it back.")


class IssueResponse(HasPrincipals, HasWebLink, BaseModel):
    """Schema for issue response."""

    web_link_issue: ClassVar[str | None] = "identifier"
    web_link_document: ClassVar[str | None] = None
    principal_fields: ClassVar[dict[str, str]] = {"creator": "creator_id", "assignee": "assignee_id", "owner": "owner_id"}

    id: str
    project_id: str
    identifier: str
    url: str | None = None  # its page in the web app (CHT-1871)
    number: int
    title: str
    description: str | None
    status: IssueStatus
    priority: IssuePriority
    issue_type: IssueType
    estimate: int | None
    assignee_id: str | None
    owner_id: str | None = None
    creator_id: str | None  # None: author deleted (CHT-1427)
    creator_name: str | None = None
    sprint_id: str | None
    parent_id: str | None
    # Resolved companions for the UUID foreign keys (CHT-1371). Every tool
    # *input* addresses things by name/identifier; without these, output
    # handed a model a UUID it had no tool to look up. Populated by
    # app.services.issue_responses.issues_to_responses (batched); None when unset.
    assignee_name: str | None = None
    owner_name: str | None = None
    sprint_name: str | None = None
    parent_identifier: str | None = None
    project_key: str | None = None
    # Who, as a person or an agent (CHT-1500); see app.schemas.principal.
    creator: PrincipalSummary | None = None
    assignee: PrincipalSummary | None = None
    owner: PrincipalSummary | None = None  # whose part it is (CHT-2457)
    due_date: DateTimeUTC | None
    completed_at: DateTimeUTC | None
    lease_expires_at: DateTimeUTC | None = None
    # An epic's status was set by hand and no longer follows its
    # children (CHT-1901). Always false for other issue types.
    status_pinned: bool = False
    # Claimed on an attestation nobody has approved yet (CHT-1379): it
    # cannot close until a person approves, and a rejection undoes the
    # claim. Filled in by app.services.issue_responses.issues_to_responses.
    claim_pending_review: bool = False
    last_decision: IssueDecision | None = Field(default=None, description=(
        "What was last decided about the work, while it's news: sent back, until somebody asks for approval again or it's finished; "
        "or approved, until the status changes. Null on a finished ticket. Another ritual may still be waiting."
    ))
    created_at: DateTimeUTC
    updated_at: DateTimeUTC
    labels: list["LabelResponse"] = []

    model_config = ConfigDict(from_attributes=True)

    @field_validator("status", mode="before")
    @classmethod
    def coerce_status(cls, v):
        return _coerce_enum(IssueStatus, v)

    @field_validator("priority", mode="before")
    @classmethod
    def coerce_priority(cls, v):
        return _coerce_enum(IssuePriority, v)

    @field_validator("issue_type", mode="before")
    @classmethod
    def coerce_issue_type(cls, v):
        return _coerce_enum(IssueType, v)

    @model_validator(mode="after")
    def _name_deleted_author(self):
        return name_deleted_author(self, "creator_id", "creator_name")


class IssueSearchResult(IssueResponse):
    """A ticket a search found, and why (CHT-2566)."""

    match: str = Field(default="phrase", description=(
        "How it matched: `phrase`, the query as typed, or `words`, which only shares some of its words. "
        "There may be more kinds later."
    ))
    excerpt: str | None = Field(default=None, description=(
        "The part of the description that matched, as plain text. It may be null, as when only the title "
        "matched. People wrote it: escape it."
    ))


class ParentPrompt(HasWebLink, BaseModel):
    """The open parent whose last open child this update closed
    (CHT-1901). Epics never close themselves, so whoever closed the last
    child is asked what happens next."""

    web_link_issue: ClassVar[str | None] = "identifier"
    web_link_document: ClassVar[str | None] = None

    id: str
    identifier: str
    url: str | None = None  # its page in the web app (CHT-1871)
    title: str
    issue_type: IssueType
    message: str


class OpenChildrenWarning(BaseModel):
    """This update closed an issue that still has open children
    (CHT-1884): they stay open under a closed parent."""

    count: int
    identifiers: list[str]
    message: str


class IssueCreateResponse(IssueResponse):
    """A new issue, as its author sees it: with `warnings` about
    @handles in the description that reached nobody (CHT-2270)."""

    warnings: list[str] = Field(default_factory=list)


class IssueUpdateResponse(IssueResponse):
    """PATCH /issues/{id}: the issue, plus what closing it leaves for
    the caller to decide. Both are null unless this update closed it.
    `warnings` names each @handle this update added to the description
    that reached nobody (CHT-2270)."""

    warnings: list[str] = Field(default_factory=list)

    parent_prompt: ParentPrompt | None = None
    open_children: OpenChildrenWarning | None = None
    # The rituals in `attest` that are attested now (CHT-1472). Null when
    # none were sent; a server from before `attest` leaves it out, which
    # is how a client knows that it ignored them.
    attested: list[str] | None = None
    # Those of them a person has still to approve.
    awaiting_approval: list[str] | None = None


# How many changes one POST /issues/batch may hold (CHT-2551). Each is a
# transaction of its own, so this doesn't change how long others wait: it
# is how long the caller does. Measured on one busy CPU: 50 closes, two
# rituals attested in each, took 7 to 8 s; 50 edits took 3 s.
MAX_BATCH_CHANGES = 50


class IssueChange(BaseModel):
    """One ticket, and what PATCH /issues/{id} would be sent for it.
    An unknown name is refused: an ``expect`` or a key that is misspelt,
    or beside ``update`` instead of in it, must not be saved unchecked."""

    model_config = ConfigDict(extra="forbid")

    issue_id: str
    update: IssueUpdate
    # As that PATCH's Idempotency-Key, and the same key: sent again, alone
    # or in another batch, it is answered as the first time.
    key: str | None = Field(default=None, min_length=1, max_length=255, pattern=r"^[\x21-\x7E]+$")


class IssueBatchRequest(BaseModel):
    """POST /issues/batch (CHT-2551)."""

    model_config = ConfigDict(extra="forbid")

    changes: list[IssueChange] = Field(min_length=1, max_length=MAX_BATCH_CHANGES)


class IssueChangeResult(BaseModel):
    """What became of one change: the ticket if it was saved, or the
    refusal PATCH would have answered: its status, and both parts of its
    body.

    ``saved`` is false where this call could not save it. An earlier try
    with the same ``key`` may have: ``idempotency_busy`` and
    ``idempotency_in_flight`` ask for another try, and
    ``idempotency_key_expired`` says in ``detail`` what became of it."""

    issue_id: str
    saved: bool
    # The answer given the first time the key was sent, up to a day old.
    replayed: bool = False
    # Null when refused, or replayed from before an upgrade changed its shape.
    issue: IssueUpdateResponse | None = None
    status: int  # as PATCH answers: 200 when saved
    detail: Any = None
    error: ErrorSummary | None = None


class IssueBatchResponse(BaseModel):
    """One result for each change, in the order they were sent."""

    results: list[IssueChangeResult]


class IssueCommentCreate(BaseModel):
    """Schema for creating a comment."""

    content: str = Field(min_length=1)


class IssueCommentUpdate(BaseModel):
    """Schema for updating a comment."""

    content: str = Field(min_length=1)


class CommentRecipient(BaseModel):
    """Someone a comment's @mentions reached when it was posted (CHT-2247)."""

    id: str
    name: str


class IssueCommentResponse(HasPrincipals, BaseModel):
    """Schema for comment response."""

    principal_fields: ClassVar[dict[str, str]] = {"author": "author_id"}

    id: str
    issue_id: str
    author_id: str | None  # None: author deleted (CHT-1427)
    author_name: str | None = None
    # Who, as a person or an agent (CHT-1500); see app.schemas.principal.
    author: PrincipalSummary | None = None
    content: str
    created_at: DateTimeUTC
    updated_at: DateTimeUTC
    # Whom its @mentions reached when it was posted, fixed then (CHT-2251):
    # what `await --for-me` goes by. Empty for a broadcast, and for a
    # comment older than the record. A deleted recipient is left out, so
    # a comment addressed only to people since deleted shows [] too,
    # though `await --for-me` still treats it as addressed.
    recipients: list[CommentRecipient] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)

    @model_validator(mode="after")
    def _name_deleted_author(self):
        return name_deleted_author(self, "author_id", "author_name")


class IssueCommentCreated(IssueCommentResponse):
    """A new comment, as its author sees it: with `warnings` about
    @handles that reached nobody (CHT-1735). Only the author gets them;
    the comment broadcast to the team carries none."""

    warnings: list[str] = Field(default_factory=list)


class LabelCreate(BaseModel):
    """Schema for creating a label."""

    name: str = Field(min_length=1, max_length=100)
    color: str = "#6366f1"
    description: str | None = None


class LabelUpdate(PartialUpdate):
    """Schema for updating a label."""

    never_empty: ClassVar[frozenset[str]] = frozenset({"name", "color"})

    name: str | None = Field(default=None, min_length=1, max_length=100)
    color: str | None = None
    description: str | None = None


class LabelResponse(BaseModel):
    """Schema for label response."""

    id: str
    team_id: str
    name: str
    color: str
    description: str | None
    created_at: DateTimeUTC

    model_config = ConfigDict(from_attributes=True)


class IssueDescriptionRevisionListItem(HasPrincipals, BaseModel):
    """Lightweight description-revision entry for the history list (no body)."""

    principal_fields: ClassVar[dict[str, str]] = {"author": "author_id"}

    id: str
    issue_id: str
    version: int
    author_id: str | None = None
    author_name: str | None = None
    # Who, as a person or an agent (CHT-1500); see app.schemas.principal.
    author: PrincipalSummary | None = None
    created_at: DateTimeUTC

    model_config = ConfigDict(from_attributes=True)


class IssueDescriptionRevisionResponse(HasPrincipals, BaseModel):
    """Full description-revision snapshot."""

    principal_fields: ClassVar[dict[str, str]] = {"author": "author_id"}

    id: str
    issue_id: str
    version: int
    description: str | None = None
    author_id: str | None = None
    author_name: str | None = None
    # Who, as a person or an agent (CHT-1500); see app.schemas.principal.
    author: PrincipalSummary | None = None
    created_at: DateTimeUTC

    model_config = ConfigDict(from_attributes=True)


class IssueActivityResponse(HasPrincipals, BaseModel):
    """Schema for activity response."""

    principal_fields: ClassVar[dict[str, str]] = {"user": "user_id"}

    id: str
    issue_id: str
    user_id: str | None  # None: author deleted (CHT-1427)
    user_name: str | None = None
    user_email: str | None = None
    # Who, as a person or an agent (CHT-1500); see app.schemas.principal.
    user: PrincipalSummary | None = None
    activity_type: ActivityType
    field_name: str | None
    old_value: str | None
    new_value: str | None
    sprint_name: str | None = None  # For moved_to_sprint activities
    created_at: DateTimeUTC

    model_config = ConfigDict(from_attributes=True)

    @field_validator("activity_type", mode="before")
    @classmethod
    def coerce_activity_type(cls, v):
        return _coerce_enum(ActivityType, v)

    @model_validator(mode="after")
    def _name_deleted_author(self):
        return name_actor(self)


class IssueActivityFeedResponse(HasPrincipals, HasWebLink, BaseModel):
    """Schema for team activity feed response.

    Supports both issue activities and document activities (CHT-639).
    For issue activities: issue_id, issue_identifier, issue_title are set.
    For document activities: document_id, document_title, document_icon are set.
    """

    principal_fields: ClassVar[dict[str, str]] = {"user": "user_id"}

    id: str
    # Issue-specific fields (optional for document activities)
    issue_id: str | None = None
    issue_identifier: str | None = None
    issue_title: str | None = None
    # Document-specific fields (optional for issue activities) - CHT-639
    document_id: str | None = None
    document_title: str | None = None
    document_icon: str | None = None
    url: str | None = None  # that issue's or document's page in the web app (CHT-1871)
    # Common fields
    user_id: str | None  # None: author deleted (CHT-1427)
    user_name: str | None = None
    user_email: str | None = None
    # Who, as a person or an agent (CHT-1500); see app.schemas.principal.
    user: PrincipalSummary | None = None
    activity_type: str  # Changed to str to support both ActivityType and DocumentActivityType
    field_name: str | None = None
    old_value: str | None = None
    new_value: str | None = None
    sprint_name: str | None = None  # For moved_to_sprint activities
    # The comment a `commented` issue activity records (CHT-2248): the
    # cursor for `issue comments --after`. Its body is new_value.
    comment_id: str | None = None
    # Whom that comment's @mentions reached (CHT-2247). Filled only on a
    # one-principal feed (``user_id``, an agent's logbook, CHT-2252), so
    # an `await` poll pays nothing for it; [] elsewhere. On that feed a
    # comment's new_value is its current text, null once deleted.
    recipients: list[CommentRecipient] = Field(default_factory=list)
    # Whose move this was, when `user_id` only gave the answer it waited for.
    # Filled only on a one-principal feed that asks for it (``with_asked``).
    asked_by_id: str | None = None
    created_at: DateTimeUTC

    model_config = ConfigDict(from_attributes=True)

    @model_validator(mode="after")
    def _name_deleted_author(self):
        return name_actor(self)


class TeamCommentResponse(HasPrincipals, HasWebLink, BaseModel):
    """Unified schema for team-wide comments (both issue and document comments)."""

    principal_fields: ClassVar[dict[str, str]] = {"author": "author_id"}

    id: str
    # Source type: "issue" or "document"
    source_type: Literal["issue", "document"]
    # Issue-specific fields (set when source_type == "issue")
    issue_id: str | None = None
    issue_identifier: str | None = None
    issue_title: str | None = None
    # Document-specific fields (set when source_type == "document")
    document_id: str | None = None
    document_title: str | None = None
    document_icon: str | None = None
    url: str | None = None  # that issue's or document's page in the web app (CHT-1871)
    # Common fields
    author_id: str | None  # None: author deleted (CHT-1427)
    author_name: str | None = None
    # Who, as a person or an agent (CHT-1500); see app.schemas.principal.
    author: PrincipalSummary | None = None
    content: str
    created_at: DateTimeUTC
    updated_at: DateTimeUTC

    model_config = ConfigDict(from_attributes=True)

    @model_validator(mode="after")
    def _name_deleted_author(self):
        return name_deleted_author(self, "author_id", "author_name")


class IssueRelationCreate(BaseModel):
    """Schema for creating an issue relation."""

    related_issue_id: str
    relation_type: IssueRelationType = IssueRelationType.BLOCKS


class IssueRelationResponse(HasWebLink, BaseModel):
    """Schema for issue relation response.

    ``relation_type`` is typed ``str`` (not ``IssueRelationType``) on
    purpose: list_relations derives a client-friendly display label for
    incoming BLOCKS relations ("blocked_by") that isn't itself a member
    of ``IssueRelationType`` -- coerce_relation_type below normalizes
    real enum values/names to their lowercase value but passes derived
    labels through unchanged.
    """

    web_link_issue: ClassVar[str | None] = "related_issue_identifier"
    web_link_document: ClassVar[str | None] = None

    id: str
    issue_id: str
    related_issue_id: str
    relation_type: str
    created_at: DateTimeUTC
    # Include basic info about the related issue
    related_issue_identifier: str | None = None
    related_issue_title: str | None = None
    url: str | None = None  # the related issue's page in the web app (CHT-1871)
    related_issue_status: IssueStatus | None = None
    # "outgoing" | "incoming" | None (unset on some construction paths)
    direction: str | None = None

    model_config = ConfigDict(from_attributes=True)

    @field_validator("relation_type", mode="before")
    @classmethod
    def coerce_relation_type(cls, v):
        if isinstance(v, IssueRelationType):
            return v.value
        if isinstance(v, str):
            try:
                return IssueRelationType[v].value
            except KeyError:
                try:
                    return IssueRelationType(v).value
                except ValueError:
                    return v  # derived display label, e.g. "blocked_by"
        return v

    @field_validator("related_issue_status", mode="before")
    @classmethod
    def coerce_related_issue_status(cls, v):
        if v is None:
            return v
        return _coerce_enum(IssueStatus, v)


class AddLabelRequest(BaseModel):
    """Schema for adding a label to an issue."""

    label_id: str


class IssueBatchUpdate(BaseModel):
    """Schema for batch-updating multiple issues.

    Only safe fields are supported (no status/assignee/sprint changes, which
    need validation via the single-issue update endpoint).
    """

    issue_ids: list[str] = Field(min_length=1, max_length=200)
    priority: IssuePriority | None = None
    estimate: int | None = Field(None, ge=0, le=100)
    # Replace all labels on matched issues
    label_ids: list[str] | None = None
    # Add labels to matched issues (without removing existing)
    add_label_ids: list[str] | None = None

    @model_validator(mode="after")
    def check_label_fields_exclusive(self):
        if self.label_ids is not None and self.add_label_ids is not None:
            raise ValueError("Cannot specify both label_ids and add_label_ids")
        return self


# Update forward reference
IssueResponse.model_rebuild()


class IssueMoveRequest(BaseModel):
    """Move an issue to another project of the same team (CHT-2106)."""

    project_id: str
    with_children: bool = False
    dry_run: bool = False


class IssueMoveEntry(BaseModel):
    id: str
    old: str
    new: str


class IssueMoveResponse(BaseModel):
    """What a move did, or with ``dry_run`` would do (CHT-2106, CHT-2107).

    ``moved`` maps each old identifier to its new one, root first. The
    rest lists every mapping the target forced: the root's parent when
    it stayed behind (``detached_parent``), issues taken out of an old
    sprint, open claim/close intents canceled, and ``warnings`` such as
    an estimate off the target's scale. Nothing is dropped unreported.
    """

    target_project: str
    dry_run: bool
    moved: list[IssueMoveEntry]
    detached_parent: str | None = None
    removed_from_sprint: list[str] = []
    canceled_intents: list[str] = []
    warnings: list[str] = []
