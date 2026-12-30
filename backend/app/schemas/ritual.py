"""Ritual schemas."""
from typing import ClassVar
import json
from pydantic import BaseModel, ConfigDict, Field, field_validator
from app.schemas.partial import PartialUpdate
from app.enums import RitualTrigger, ApprovalMode, RitualArtifact, OwnerReview, SelectionMode
from app.schemas.principal import HasPrincipals, PrincipalSummary
from app.schemas.web_link import HasWebLink
from app.utils import DateTimeUTC
import re


def _coerce_enum(enum_cls, v):
    """Coerce enum name strings from Oxyde to enum members."""
    if isinstance(v, enum_cls):
        return v
    if isinstance(v, str):
        try:
            return enum_cls[v]  # by name: "EVERY_SPRINT"
        except KeyError:
            return enum_cls(v)  # by value: "every_sprint"
    return v

# Supported condition fields and operators
# assignee and sprint compare ids (CHT-486): assignee__isnull, sprint__eq "<sprint id>".
CONDITION_FIELDS = {"estimate", "priority", "issue_type", "status", "labels", "assignee", "sprint"}
CONDITION_OPERATORS = {"eq", "in", "gte", "lte", "contains", "isnull"}


def validate_conditions(conditions: dict | None) -> dict | None:
    """Validate ritual conditions use supported fields and operators.

    Raises ValueError if any condition key is malformed or uses unknown fields/operators.
    """
    if conditions is None:
        return None

    if not isinstance(conditions, dict):
        raise ValueError("Conditions must be a dictionary")

    for key, value in conditions.items():
        parts = key.split("__")
        if len(parts) != 2:
            raise ValueError(
                f"Invalid condition key '{key}'. Must be in format 'field__operator' "
                f"(e.g., 'estimate__gte')"
            )

        field, operator = parts

        if field not in CONDITION_FIELDS:
            raise ValueError(
                f"Unknown field '{field}' in condition '{key}'. "
                f"Supported fields: {', '.join(sorted(CONDITION_FIELDS))}"
            )

        if operator not in CONDITION_OPERATORS:
            raise ValueError(
                f"Unknown operator '{operator}' in condition '{key}'. "
                f"Supported operators: {', '.join(sorted(CONDITION_OPERATORS))}"
            )

        _validate_condition_value(key, field, operator, value)

    return conditions


def _condition_choices(field: str) -> set[str] | None:
    """The values a field can take, for the enum-valued fields."""
    from app.enums import IssuePriority, IssueStatus, IssueType
    enum_cls = {"priority": IssuePriority, "status": IssueStatus, "issue_type": IssueType}.get(field)
    return {m.value for m in enum_cls} if enum_cls else None


def _validate_condition_value(key: str, field: str, operator: str, value) -> None:
    """Refuse a value the evaluator cannot compare (CHT-1459). A string
    for estimate__gte used to be stored and then fail every estimated
    ticket's ritual check with a 500."""
    def is_number(v):
        return isinstance(v, (int, float)) and not isinstance(v, bool)

    def check_one(v):
        if field == "estimate":
            if not is_number(v) or v != v or v in (float("inf"), float("-inf")):
                raise ValueError(f"Condition '{key}' needs a number, e.g. 3; got {json.dumps(v)}")
            return
        if not isinstance(v, str) or not v.strip():
            raise ValueError(f"Condition '{key}' needs a non-blank text value; got {json.dumps(v)}")
        choices = _condition_choices(field)
        if choices is not None and operator in ("eq", "in") and v not in choices:
            raise ValueError(
                f"Condition '{key}': '{v}' is not a valid {field.replace('_', ' ')} (values are lower-case). "
                f"Use one of: {', '.join(sorted(choices))}"
            )

    if operator == "isnull":
        if not isinstance(value, bool):
            raise ValueError(f"Condition '{key}' needs true or false; got {json.dumps(value)}")
    elif operator == "in":
        if field == "labels":
            raise ValueError(f"Condition '{key}': use labels__contains with a label name or a list of them")
        if not isinstance(value, list) or not value:
            raise ValueError(f"Condition '{key}' needs a non-empty list, e.g. [\"a\", \"b\"]; got {json.dumps(value)}")
        for v in value:
            check_one(v)
    elif operator == "contains":
        # One label name, or a list the ticket must have all of (the web
        # app's condition builder sends a list).
        names = value if isinstance(value, list) else [value]
        if field != "labels" or not names or not all(isinstance(v, str) and v.strip() for v in names):
            raise ValueError(
                f"Condition '{key}': contains works on labels, with a label name or a list of them, "
                f"e.g. {{\"labels__contains\": \"bug\"}}"
            )
    else:  # eq, gte, lte
        if field == "labels":
            raise ValueError(f"Condition '{key}': use labels__contains with a label name or a list of them")
        if operator in ("gte", "lte") and field != "estimate":
            raise ValueError(f"Condition '{key}': {operator} works on estimate only")
        check_one(value)


# ============================================================================
# Ritual Group Schemas
# ============================================================================


class RitualGroupCreate(BaseModel):
    """Schema for creating a ritual group."""

    name: str = Field(min_length=1, max_length=100)
    selection_mode: SelectionMode = SelectionMode.RANDOM_ONE


class RitualGroupUpdate(PartialUpdate):
    """Schema for updating a ritual group."""

    never_empty: ClassVar[frozenset[str]] = frozenset({"name", "selection_mode"})

    name: str | None = Field(default=None, min_length=1, max_length=100)
    selection_mode: SelectionMode | None = None


class RitualGroupResponse(BaseModel):
    """Schema for ritual group response."""

    id: str
    project_id: str
    name: str
    selection_mode: SelectionMode
    last_selected_ritual_id: str | None = None
    created_at: DateTimeUTC
    # The distinct triggers of the group's active members (wire form). One
    # entry is the invariant; more than one is a group that predates the
    # shared-trigger rule (CHT-1403) and should be split.
    triggers: list[str] = []

    model_config = ConfigDict(from_attributes=True)

    @field_validator("selection_mode", mode="before")
    @classmethod
    def coerce_selection_mode(cls, v):
        return _coerce_enum(SelectionMode, v)



# ============================================================================
# Ritual Schemas
# ============================================================================


class RitualCreate(BaseModel):
    """Schema for creating a ritual."""

    name: str = Field(min_length=1, max_length=100)
    prompt: str = Field(min_length=1)
    trigger: RitualTrigger = RitualTrigger.EVERY_SPRINT
    approval_mode: ApprovalMode = ApprovalMode.AUTO
    note_required: bool = True
    artifact: RitualArtifact | None = None  # What an attestation must point at (CHT-1359)
    # Once attested, let the ticket be claimed before a person approves
    # (CHT-1379). ticket_claim rituals in review mode only, and only a
    # person signed in to the web app can turn it on.
    claim_before_approval: bool = False
    # Let whoever looks after the ticket's part answer it, never whoever did
    # the work (CHT-2456), and what to do when nobody can: `wait` for a team
    # admin, or `pass` with a note that nobody else looked, which any ticket
    # without an owner does too. Ticket rituals in
    # review mode only; only a person signed in to the web app can turn it on.
    owner_review: OwnerReview | None = None
    conditions: dict | None = None  # Django-style conditions e.g. {"estimate__gte": 3}
    group_id: str | None = None  # Optional group membership
    weight: float = Field(default=1.0, ge=0)  # Weight for random selection
    percentage: float | None = Field(default=None, ge=0, le=100)  # For PERCENTAGE mode

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        """Validate ritual name contains only alphanumeric, hyphens, and underscores.

        Names cannot start or end with hyphens (to avoid CLI parsing issues).
        """
        # Regex allows alphanumeric/underscore at start and end, hyphens only in middle
        # This rejects: -test, test-, -, --
        # But allows: test-ritual, _test, test_, a, run-tests
        if not re.match(r"^[a-zA-Z0-9_]([a-zA-Z0-9_-]*[a-zA-Z0-9_])?$", v):
            raise ValueError(
                "Ritual name must start and end with alphanumeric characters or underscores. "
                "May contain hyphens in the middle. No spaces or special characters allowed."
            )
        if len(v) > 100:
            raise ValueError("Ritual name must be at most 100 characters")
        return v

    @field_validator("conditions")
    @classmethod
    def validate_conditions_field(cls, v: dict | None) -> dict | None:
        """Validate conditions use supported fields and operators."""
        return validate_conditions(v)


class RitualUpdate(PartialUpdate):
    """Schema for updating a ritual."""

    never_empty: ClassVar[frozenset[str]] = frozenset({
        "name", "prompt", "trigger", "approval_mode", "note_required", "claim_before_approval",
        "weight", "is_active",
    })

    name: str | None = Field(default=None, min_length=1, max_length=100)
    prompt: str | None = None
    trigger: RitualTrigger | None = None
    approval_mode: ApprovalMode | None = None
    note_required: bool | None = None
    artifact: RitualArtifact | None = None  # CHT-1359; an explicit null unsets it
    # See RitualCreate. Moving the ritual off ticket_claim or review turns it off.
    claim_before_approval: bool | None = None
    # See RitualCreate. null turns it off, as does moving the ritual to a
    # sprint or out of review.
    owner_review: OwnerReview | None = None
    conditions: dict | None = None  # Django-style conditions e.g. {"estimate__gte": 3}
    group_id: str | None = None  # Optional group membership (use "" to remove from group)
    weight: float | None = Field(default=None, ge=0)  # Weight for random selection
    percentage: float | None = Field(default=None, ge=0, le=100)  # For PERCENTAGE mode
    is_active: bool | None = None  # Set to True to restore a soft-deleted ritual

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str | None) -> str | None:
        """Validate ritual name contains only alphanumeric, hyphens, and underscores.

        Names cannot start or end with hyphens (to avoid CLI parsing issues).
        """
        if v is not None:
            # Regex allows alphanumeric/underscore at start and end, hyphens only in middle
            # This rejects: -test, test-, -, --
            # But allows: test-ritual, _test, test_, a, run-tests
            if not re.match(r"^[a-zA-Z0-9_]([a-zA-Z0-9_-]*[a-zA-Z0-9_])?$", v):
                raise ValueError(
                    "Ritual name must start and end with alphanumeric characters or underscores. "
                    "May contain hyphens in the middle. No spaces or special characters allowed."
                )
            if len(v) > 100:
                raise ValueError("Ritual name must be at most 100 characters")
        return v

    @field_validator("conditions")
    @classmethod
    def validate_conditions_field(cls, v: dict | None) -> dict | None:
        """Validate conditions use supported fields and operators."""
        return validate_conditions(v)


class RitualResponse(BaseModel):
    """Schema for ritual response."""

    id: str
    project_id: str
    name: str
    prompt: str
    trigger: RitualTrigger
    approval_mode: ApprovalMode
    note_required: bool
    artifact: RitualArtifact | None = None
    claim_before_approval: bool = False  # Attested is enough to claim; the review comes after (CHT-1379)
    owner_review: OwnerReview | None = None  # Whoever looks after the ticket's part may answer (CHT-2456)
    conditions: dict | None = None  # Django-style conditions
    group_id: str | None = None
    group_name: str | None = None  # Populated from relationship
    weight: float = 1.0
    percentage: float | None = None
    is_active: bool = True
    created_at: DateTimeUTC
    updated_at: DateTimeUTC

    model_config = ConfigDict(from_attributes=True)

    @field_validator("trigger", mode="before")
    @classmethod
    def coerce_trigger(cls, v):
        return _coerce_enum(RitualTrigger, v)

    @field_validator("approval_mode", mode="before")
    @classmethod
    def coerce_approval_mode(cls, v):
        return _coerce_enum(ApprovalMode, v)

    @field_validator("conditions", mode="before")
    @classmethod
    def parse_conditions(cls, v):
        """Parse JSON string to dict if needed."""
        if v is None:
            return None
        if isinstance(v, str):
            return json.loads(v)
        return v


class RitualAttestationCreate(BaseModel):
    """Schema for creating a ritual attestation. `document_id` / `url` is
    the artifact a ritual with `artifact` set requires (CHT-1359)."""

    note: str | None = None
    document_id: str | None = None
    url: str | None = None


class RitualApproveCreate(BaseModel):
    """The body of an approve (CHT-2359). The note is optional: what the
    approver wants whoever asked to know, such as which option they pick.
    A blank note is no note, and so is no body at all."""

    note: str | None = Field(default=None, max_length=10_000)

    @field_validator("note")
    @classmethod
    def blank_is_none(cls, v: str | None) -> str | None:
        return (v or "").strip() or None


class RitualRejectCreate(BaseModel):
    """The body of a reject (CHT-1606). The reason is required: it is what
    the attesting agent reads to know what to fix."""

    note: str = Field(min_length=1, max_length=10_000)

    @field_validator("note")
    @classmethod
    def note_not_blank(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("A rejection needs a reason")
        return v


class RitualRejectionResponse(HasPrincipals, BaseModel):
    """A rejected gate request or review attestation (CHT-1606).

    ``attested_*`` describe what was rejected: the REVIEW attestation that
    was sent back (deleted on reject, so this is its only record), or for a
    GATE the request that is still waiting. ``superseded_at`` is set once
    the attester tried again or the gate was completed anyway.
    """

    principal_fields: ClassVar[dict[str, str]] = {"attester": "attested_by", "rejecter": "rejected_by"}
    principal_name_fields: ClassVar[dict[str, str]] = {
        "attester": "attested_by_name", "rejecter": "rejected_by_name",
    }

    id: str
    ritual_id: str
    issue_id: str
    approval_mode: ApprovalMode
    attested_by: str | None = None
    attested_by_name: str | None = None
    attested_at: DateTimeUTC | None = None
    attestation_note: str | None = None
    artifact_ref: str | None = None
    rejected_by: str | None = None
    rejected_by_name: str | None = None
    rejected_at: DateTimeUTC
    note: str
    superseded_at: DateTimeUTC | None = None
    attester: PrincipalSummary | None = None
    rejecter: PrincipalSummary | None = None

    @field_validator("approval_mode", mode="before")
    @classmethod
    def coerce_approval_mode(cls, v):
        return _coerce_enum(ApprovalMode, v)


class RitualAttestationResponse(HasPrincipals, BaseModel):
    """Schema for ritual attestation response."""

    principal_fields: ClassVar[dict[str, str]] = {"attester": "attested_by", "approver": "approved_by"}
    principal_name_fields: ClassVar[dict[str, str]] = {
        "attester": "attested_by_name", "approver": "approved_by_name",
    }

    id: str
    ritual_id: str
    sprint_id: str | None  # For sprint rituals
    issue_id: str | None  # For ticket-close rituals
    attested_by: str
    attested_by_name: str | None = None  # User's display name
    attested_at: DateTimeUTC
    note: str | None
    artifact_ref: str | None = None  # The verified document id or URL (CHT-1359)
    approved_by: str | None
    approved_by_name: str | None = None  # Approver's display name
    approved_at: DateTimeUTC | None
    approval_note: str | None = None  # What the approver said, if anything (CHT-2359)
    # When the ticket was claimed on this attestation, ahead of its approval (CHT-1379).
    claimed_unapproved_at: DateTimeUTC | None = None
    # The owners asked to answer it, by name (CHT-2456). Said while it waits;
    # empty when a team admin was asked.
    asked: list[str] = []
    # Why no owner was, where the ritual would let one answer.
    no_owner_because: str | None = None
    # Who, as a person or an agent (CHT-1500); see app.schemas.principal.
    attester: PrincipalSummary | None = None
    approver: PrincipalSummary | None = None

    model_config = ConfigDict(from_attributes=True)


class RitualAnsweredResponse(RitualAttestationResponse):
    """An answered ritual (attested, approved or completed), for whoever
    answered it: `warnings` says what the answer should have set going and
    did not, such as closing the ticket or ending the sprint. The answer
    itself is saved (CHT-2425, CHT-2426)."""

    warnings: list[str] = Field(default_factory=list)


class RitualClaimCreate(BaseModel):
    """Take a sprint ritual, or, with `to`, hand on the one you hold."""

    to: str | None = None  # The user id of whoever takes it over


class RitualClaimResponse(HasPrincipals, BaseModel):
    """Who is answering a sprint ritual, and until when (CHT-2631)."""

    principal_fields: ClassVar[dict[str, str]] = {"user": "user_id"}

    user_id: str
    user: PrincipalSummary | None = None
    expires_at: DateTimeUTC


class RitualClaimedResponse(RitualClaimResponse):
    """A claim just made, renewed or handed on."""

    # The limbo's room, when the others were told there.
    room_id: str | None = None


class RitualReleasedResponse(BaseModel):
    """`released` is false when they did not hold it."""

    released: bool


class PendingRitualResponse(BaseModel):
    """Schema for a pending ritual (not yet attested for current sprint)."""

    id: str
    name: str
    prompt: str
    trigger: RitualTrigger | None = None  # ticket_close, ticket_claim, or every_sprint (limbo rows)
    approval_mode: ApprovalMode
    # The mode in words, for a sprint ritual (CHT-2630); None for a ticket's.
    who_may_answer: str | None = None
    note_required: bool
    artifact: RitualArtifact | None = None  # What the attestation must carry (CHT-1359)
    claim_before_approval: bool = False  # Attested is enough to claim; the review comes after (CHT-1379)
    conditions: dict | None = None  # Django-style conditions
    # If attested but pending approval
    attestation: RitualAttestationResponse | None = None
    # Who is answering it, for a sprint ritual (CHT-2631); None when nobody
    # is, or they have answered.
    claim: RitualClaimResponse | None = None
    # The newest rejection of this ritual on this ticket (CHT-1606), so the
    # attester reads why before trying again. Kept after a re-attest
    # (superseded_at set) as context for the reviewer; None for sprint
    # rituals and for a ritual never rejected.
    last_rejection: RitualRejectionResponse | None = None

    @field_validator("trigger", mode="before")
    @classmethod
    def coerce_trigger(cls, v):
        if v is None:
            return v
        return _coerce_enum(RitualTrigger, v)

    @field_validator("approval_mode", mode="before")
    @classmethod
    def coerce_approval_mode(cls, v):
        return _coerce_enum(ApprovalMode, v)

    @field_validator("conditions", mode="before")
    @classmethod
    def parse_conditions(cls, v):
        """Parse JSON string to dict if needed."""
        if v is None:
            return None
        if isinstance(v, str):
            return json.loads(v)
        return v


class CompletedRitualResponse(BaseModel):
    """Schema for a completed ritual with attestation details.

    Includes all fields from RitualResponse for backward compatibility,
    plus the attestation details.
    """

    id: str
    project_id: str
    name: str
    prompt: str
    trigger: RitualTrigger
    approval_mode: ApprovalMode
    conditions: dict | None = None  # Django-style conditions
    created_at: DateTimeUTC
    updated_at: DateTimeUTC
    attestation: RitualAttestationResponse

    @field_validator("trigger", mode="before")
    @classmethod
    def coerce_trigger(cls, v):
        return _coerce_enum(RitualTrigger, v)

    @field_validator("approval_mode", mode="before")
    @classmethod
    def coerce_approval_mode(cls, v):
        return _coerce_enum(ApprovalMode, v)

    @field_validator("conditions", mode="before")
    @classmethod
    def parse_conditions(cls, v):
        """Parse JSON string to dict if needed."""
        if v is None:
            return None
        if isinstance(v, str):
            return json.loads(v)
        return v


class LimboStatusResponse(BaseModel):
    """Schema for limbo status check."""

    in_limbo: bool
    sprint_id: str | None
    # The open room where it is being settled (CHT-2629), where the project has one.
    room_id: str | None = None
    pending_rituals: list[PendingRitualResponse]
    completed_rituals: list[CompletedRitualResponse]


class TicketRitualsStatusResponse(BaseModel):
    """Schema for ticket-close rituals status check."""

    issue_id: str
    pending_rituals: list[PendingRitualResponse]
    completed_rituals: list[CompletedRitualResponse]


class RitualAttestationHistoryItem(HasPrincipals, HasWebLink, BaseModel):
    """Schema for attestation history response."""

    principal_fields: ClassVar[dict[str, str]] = {
        "attester": "attested_by", "approver": "approved_by", "rejecter": "rejected_by",
    }

    id: str
    ritual_name: str
    ritual_trigger: str
    approval_mode: str
    sprint_id: str | None = None
    sprint_name: str | None = None
    issue_id: str | None = None
    issue_identifier: str | None = None
    url: str | None = None  # the ticket's page in the web app (CHT-1871)
    attested_by_name: str
    attested_at: DateTimeUTC
    note: str | None = None
    approved_by_name: str | None = None
    approved_at: DateTimeUTC | None = None
    approval_note: str | None = None  # What the approver said, if anything (CHT-2359)
    # Who, as a person or an agent (CHT-1500); see app.schemas.principal.
    attested_by: str | None = None
    approved_by: str | None = None
    attester: PrincipalSummary | None = None
    approver: PrincipalSummary | None = None
    # A rejection row (CHT-1606): what was sent back, by whom and why. A
    # rejected GATE request has no attestation note; its attested_at is
    # when the gated transition was requested.
    rejected_by: str | None = None
    rejected_by_name: str | None = None
    rejected_at: DateTimeUTC | None = None
    rejection_note: str | None = None
    rejecter: PrincipalSummary | None = None


class PendingGateRitualInfo(HasPrincipals, BaseModel):
    """Info about a pending GATE ritual on an issue in limbo."""

    principal_fields: ClassVar[dict[str, str]] = {"requester": "requested_by"}

    ritual_id: str
    ritual_name: str
    ritual_prompt: str
    trigger: str  # ticket_close or ticket_claim
    limbo_type: str  # claim or close
    requested_by: str | None = None  # Who is waiting for approval
    requested_by_name: str
    requester: PrincipalSummary | None = None
    requested_at: str | None  # ISO timestamp of when they tried


class PendingGateIssueResponse(HasWebLink, BaseModel):
    """Schema for an issue in limbo waiting for GATE approval."""

    web_link_issue: ClassVar[str | None] = "identifier"
    web_link_document: ClassVar[str | None] = None

    issue_id: str
    identifier: str
    url: str | None = None  # its page in the web app (CHT-1871)
    title: str
    status: str
    project_id: str
    project_name: str
    pending_gates: list[PendingGateRitualInfo]


class PendingApprovalRitualInfo(HasPrincipals, BaseModel):
    """Info about a pending approval (GATE or REVIEW) on an issue."""

    principal_fields: ClassVar[dict[str, str]] = {"requester": "requested_by", "rejecter": "rejected_by"}

    ritual_id: str
    ritual_name: str
    ritual_prompt: str
    trigger: str  # ticket_close or ticket_claim
    approval_mode: str  # gate or review
    limbo_type: str | None  # claim or close (GATE only)
    requested_by: str | None = None  # Who is waiting (GATE: who tried, REVIEW: who attested)
    requested_by_name: str
    requester: PrincipalSummary | None = None
    requested_at: str | None  # ISO timestamp
    attestation_note: str | None  # The attestation content (REVIEW only)
    # GATE only (CHT-1606): an outstanding rejection of this request. The
    # gate stays listed (a human may still complete it), marked as sent
    # back until the requester asks again.
    rejected_by: str | None = None
    rejected_by_name: str | None = None
    rejecter: PrincipalSummary | None = None
    rejected_at: str | None = None
    rejection_note: str | None = None


class PendingApprovalIssueResponse(HasWebLink, BaseModel):
    """Schema for an issue with pending approvals (GATE and/or REVIEW)."""

    web_link_issue: ClassVar[str | None] = "identifier"
    web_link_document: ClassVar[str | None] = None

    issue_id: str
    identifier: str
    url: str | None = None  # its page in the web app (CHT-1871)
    title: str
    status: str
    project_id: str
    project_name: str
    pending_approvals: list[PendingApprovalRitualInfo]


class LimboClearedResponse(BaseModel):
    """Schema for force_clear_limbo's response (CHT-1223).

    Same fields the handler already returned as an ad hoc dict; this just
    documents/validates the shape (additive, no field removed or renamed).
    """

    message: str
    next_sprint_name: str | None = None


class TicketLimboClearedResponse(BaseModel):
    """Schema for force_clear_ticket_limbo's response (CHT-1223)."""

    message: str
    cleared_count: int
