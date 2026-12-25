"""Oxyde ORM Project model."""
import uuid
from datetime import datetime, timezone
from app.utils.datetimes import DateTimeUTC
from oxyde import Model, Field, Index
from app.enums import EstimateScale, ReadyStatuses, UnestimatedHandling
from app.oxyde_models.enums import DbEnum


class OxydeProject(Model):
    """Project model for organizing issues."""

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    team_id: str = Field()
    name: str = Field()
    # Not db_unique=True: keys are only unique *within* a team (two teams
    # may share a key). See Meta.indexes for the compound constraint
    # (CHT-1223) -- migration 0008 adds it; ProjectService.create()
    # catches the resulting IntegrityError on a lost create-create race.
    key: str = Field(db_index=True)
    description: str | None = Field(default=None)
    color: str = Field(default="#6366f1")
    icon: str | None = Field(default=None)
    lead_id: str | None = Field(default=None)
    issue_count: int = Field(default=0)
    estimate_scale: DbEnum(EstimateScale) = Field(default=EstimateScale.FIBONACCI)
    unestimated_handling: DbEnum(UnestimatedHandling) = Field(default=UnestimatedHandling.DEFAULT_ONE_POINT)

    default_sprint_budget: int | None = Field(default=None)
    human_rituals_required: bool = Field(default=False)
    require_estimate_on_claim: bool = Field(default=False)
    # CHT-1900: off by default, agent requests only, like the estimate knob.
    require_assignee_on_claim: bool = Field(default=False)
    require_epic_on_close: bool = Field(default=False)
    # CHT-2455: `owner tell` reports failure for a change with a file that
    # nobody looks after. Off: it only says so.
    require_owners: bool = Field(default=False)
    # When somebody last stopped reviewing something here: their paths were
    # cleared or cut, their account deleted, or the part they met was cut
    # (its owner's `builds`). The rows say nothing of it
    # afterwards, and a review may pass by itself only where there never was
    # anybody to ask (app.services.owner_review, CHT-2659).
    reviewers_left_at: DateTimeUTC | None = Field(default=None)
    # CHT-2629: a sprint that goes into limbo opens a room for the crew to
    # settle it in, and says where it is.
    limbo_room: bool = Field(default=False)
    # An open epic in this project. New non-epic issues created with no
    # parent are filed under it, and under require_epic_on_close a close
    # with no parent files the issue under it instead of refusing. No
    # foreign key (SQLite cannot add one without a table rebuild): a
    # deleted or closed epic is simply not used.
    default_epic_id: str | None = Field(default=None)
    # CHT-2357: what `issue ready` lists. TODO keeps the backlog out of it,
    # so a ticket is picked up only once someone has chosen it.
    ready_statuses: DbEnum(ReadyStatuses) = Field(default=ReadyStatuses.BACKLOG_AND_TODO)
    # CHT-2150: a JSON list of this team's label names, spelled as the
    # labels are (NULL: none). A ticket with one of them is in no ready
    # list and cannot be started. Names, so that a client can show the
    # setting as it reads it; renaming or deleting a label follows here
    # (label_service.update_label, delete_label).
    never_ready_labels: str | None = Field(default=None)
    created_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Meta:
        is_table = True
        table_name = "projects"
        indexes = [
            Index(("team_id", "key"), unique=True, name="projects_team_id_key_idx"),
        ]
