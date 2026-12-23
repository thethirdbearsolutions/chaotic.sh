"""Oxyde ORM model for what an owner looks after (CHT-2454, migration 0073)."""
import uuid
from datetime import datetime, timezone

from oxyde import Field, Index, Model

from app.oxyde_models.project import OxydeProject
from app.oxyde_models.user import OxydeUser
from app.utils.datetimes import DateTimeUTC


class OxydeProjectOwner(Model):
    """The part of a project one person or agent looks after
    (app.services.owner_service). At most one row for each of them in a
    project: everything they look after there is one part."""

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    project: OxydeProject | None = Field(default=None, db_nullable=False, db_on_delete="CASCADE")
    user: OxydeUser | None = Field(default=None, db_nullable=False, db_on_delete="CASCADE")
    # The one thing they decide, in a sentence.
    rule: str | None = Field(default=None)
    # JSON lists of path patterns, as text: the server has no checkout and
    # never matches them (chaotic_mcp_tools.owners does).
    builds: str = Field(default="[]")
    reviews: str = Field(default="[]")
    # A change to one of these needs their review without being asked (CHT-2455).
    always_review: str = Field(default="[]")
    # A team admin, a person, said that these are their paths. Only then may
    # they answer rituals for them (CHT-2456).
    set_by_admin: bool = Field(default=False)
    set_by: OxydeUser | None = Field(default=None, db_on_delete="SET NULL")
    created_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Meta:
        is_table = True
        table_name = "project_owners"
        indexes = [
            Index(("project_id", "user_id"), unique=True, name="ux_project_owners_project_user"),
            # The CASCADE and SET NULL on a user delete.
            Index(("user_id",), name="ix_project_owners_user_id"),
            Index(("set_by_id",), name="ix_project_owners_set_by_id"),
        ]
