"""Oxyde ORM models for crews (CHT-2625)."""
import uuid
from datetime import datetime, timezone

from oxyde import Field, Index, Model

from app.oxyde_models.document import OxydeDocument
from app.oxyde_models.team import OxydeTeam
from app.oxyde_models.user import OxydeUser
from app.utils.datetimes import DateTimeUTC


class OxydeCrew(Model):
    """A named list of people and agents (app.services.crew_service)."""

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    team: OxydeTeam | None = Field(default=None, db_nullable=False, db_on_delete="CASCADE")
    # Lower case, so that one name is one crew.
    name: str = Field()
    # The document that says how they work, if they have written one.
    page: OxydeDocument | None = Field(default=None, db_on_delete="SET NULL")
    created_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Meta:
        is_table = True
        table_name = "crews"
        indexes = [
            Index(("team_id", "name"), unique=True, name="ux_crews_team_name"),
            Index(("page_id",), name="ix_crews_page_id"),
        ]


class OxydeCrewMember(Model):
    """Somebody in a crew. They can be in several."""

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    crew: OxydeCrew | None = Field(default=None, db_nullable=False, db_on_delete="CASCADE")
    user: OxydeUser | None = Field(default=None, db_nullable=False, db_on_delete="CASCADE")

    class Meta:
        is_table = True
        table_name = "crew_members"
        indexes = [
            Index(("crew_id", "user_id"), unique=True, name="ux_crew_members_crew_user"),
            Index(("user_id",), name="ix_crew_members_user_id"),
        ]
