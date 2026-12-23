"""Oxyde ORM model for a person's pace (CHT-2372, migration 0070)."""
import uuid
from datetime import datetime, timezone

from oxyde import Field, Index, Model

from app.oxyde_models.project import OxydeProject
from app.oxyde_models.user import OxydeUser
from app.utils.datetimes import DateTimeUTC


class OxydePace(Model):
    """How fast a person wants work to go, in their own words, until a
    given time (app.services.pace_service). At most one per project and
    one for everything; the service replaces the old row under the write
    lock, since a unique index would not hold for a NULL project."""

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    # The person whose words they are, never an agent.
    user: OxydeUser | None = Field(default=None, db_nullable=False, db_on_delete="CASCADE")
    # None: everything they have work in.
    project: OxydeProject | None = Field(default=None, db_on_delete="CASCADE")
    words: str = Field()
    until: DateTimeUTC = Field()
    said_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))
    # Whether an agent passed the words on, and which. The flag stays when
    # the agent is deleted.
    passed_on: bool = Field(default=False)
    passed_on_by: OxydeUser | None = Field(default=None, db_on_delete="SET NULL")

    class Meta:
        is_table = True
        table_name = "paces"
        indexes = [
            Index(("user_id",), name="ix_paces_user_id"),
            # The CASCADE and SET NULL on a project or user delete.
            Index(("project_id",), name="ix_paces_project_id"),
            Index(("passed_on_by_id",), name="ix_paces_passed_on_by_id"),
        ]
