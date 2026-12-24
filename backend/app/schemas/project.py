"""Project schemas."""
import json
from typing import ClassVar

from pydantic import BaseModel, ConfigDict, Field, field_validator
from app.schemas.partial import PartialUpdate
from app.enums import EstimateScale, ReadyStatuses, UnestimatedHandling
from app.utils import DateTimeUTC


class ProjectCreate(BaseModel):
    """Schema for creating a project."""

    name: str = Field(min_length=1, max_length=255)
    key: str = Field(min_length=2, max_length=10, pattern=r"^[A-Z0-9]+$")
    description: str | None = None
    color: str = "#6366f1"
    icon: str | None = None
    lead_id: str | None = None
    estimate_scale: EstimateScale = EstimateScale.FIBONACCI
    unestimated_handling: UnestimatedHandling = UnestimatedHandling.DEFAULT_ONE_POINT
    default_sprint_budget: int | None = Field(default=None, ge=1)
    human_rituals_required: bool = False  # Whether humans must complete rituals
    require_estimate_on_claim: bool = False
    require_assignee_on_claim: bool = False
    require_epic_on_close: bool = False
    # A change to a file nobody looks after fails `owner tell` (CHT-2455).
    require_owners: bool = False
    # A sprint that goes into limbo opens a room to settle it in (CHT-2629).
    limbo_room: bool = False
    ready_statuses: ReadyStatuses = ReadyStatuses.BACKLOG_AND_TODO
    never_ready_labels: list[str] = Field(default=[], max_length=50)


class ProjectUpdate(PartialUpdate):
    """Schema for updating a project."""

    never_empty: ClassVar[frozenset[str]] = frozenset({
        "name", "color", "estimate_scale", "unestimated_handling", "human_rituals_required",
        "require_estimate_on_claim", "require_assignee_on_claim", "require_epic_on_close", "require_owners",
        "limbo_room", "ready_statuses",
    })

    name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = None
    color: str | None = None
    icon: str | None = None
    lead_id: str | None = None
    estimate_scale: EstimateScale | None = None
    unestimated_handling: UnestimatedHandling | None = None
    default_sprint_budget: int | None = Field(default=None, ge=1)
    human_rituals_required: bool | None = None
    require_estimate_on_claim: bool | None = None
    require_assignee_on_claim: bool | None = None
    require_epic_on_close: bool | None = None
    require_owners: bool | None = None
    limbo_room: bool | None = None
    # An epic's issue id in this project; null clears it (CHT-1900).
    default_epic_id: str | None = None
    # What `issue ready` lists: "todo" leaves the backlog out (CHT-2357).
    ready_statuses: ReadyStatuses | None = None
    # Names of the team's labels whose tickets are never ready and cannot
    # be started (CHT-2150). Replaces the whole list; [] or null clears it.
    never_ready_labels: list[str] | None = Field(default=None, max_length=50)


class ProjectResponse(BaseModel):
    """Schema for project response."""

    id: str
    team_id: str
    name: str
    key: str
    description: str | None
    color: str
    icon: str | None
    lead_id: str | None
    issue_count: int
    estimate_scale: EstimateScale
    unestimated_handling: UnestimatedHandling
    default_sprint_budget: int | None
    human_rituals_required: bool
    require_estimate_on_claim: bool
    require_assignee_on_claim: bool = False
    require_epic_on_close: bool = False
    # A change to a file nobody looks after fails `owner tell` (CHT-2455).
    require_owners: bool = False
    # A sprint that goes into limbo opens a room to settle it in (CHT-2629).
    limbo_room: bool = False
    default_epic_id: str | None = None
    ready_statuses: ReadyStatuses = ReadyStatuses.BACKLOG_AND_TODO
    # Tickets with one of these labels are never ready (CHT-2150).
    never_ready_labels: list[str] = []
    created_at: DateTimeUTC
    updated_at: DateTimeUTC

    model_config = ConfigDict(from_attributes=True)

    @field_validator("never_ready_labels", mode="before")
    @classmethod
    def parse_never_ready_labels(cls, v):
        # The column holds JSON text, NULL for none (CHT-2150).
        return json.loads(v) if isinstance(v, str) else v or []

    @field_validator("estimate_scale", mode="before")
    @classmethod
    def coerce_estimate_scale(cls, v):
        if isinstance(v, EstimateScale):
            return v
        if isinstance(v, str):
            try:
                return EstimateScale[v]
            except KeyError:
                return EstimateScale(v)
        return v

    @field_validator("unestimated_handling", mode="before")
    @classmethod
    def coerce_unestimated_handling(cls, v):
        if isinstance(v, UnestimatedHandling):
            return v
        if isinstance(v, str):
            try:
                return UnestimatedHandling[v]
            except KeyError:
                return UnestimatedHandling(v)
        return v

    @field_validator("ready_statuses", mode="before")
    @classmethod
    def coerce_ready_statuses(cls, v):
        if isinstance(v, ReadyStatuses):
            return v
        if isinstance(v, str):
            try:
                return ReadyStatuses[v]
            except KeyError:
                return ReadyStatuses(v)
        return v
