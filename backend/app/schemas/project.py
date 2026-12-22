"""Project schemas."""
from pydantic import BaseModel, ConfigDict, Field, field_validator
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
    ready_statuses: ReadyStatuses = ReadyStatuses.BACKLOG_AND_TODO


class ProjectUpdate(BaseModel):
    """Schema for updating a project."""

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
    # An epic's issue id in this project; null clears it (CHT-1900).
    default_epic_id: str | None = None
    # What `issue ready` lists: "todo" leaves the backlog out (CHT-2357).
    ready_statuses: ReadyStatuses | None = None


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
    default_epic_id: str | None = None
    ready_statuses: ReadyStatuses = ReadyStatuses.BACKLOG_AND_TODO
    created_at: DateTimeUTC
    updated_at: DateTimeUTC

    model_config = ConfigDict(from_attributes=True)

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
