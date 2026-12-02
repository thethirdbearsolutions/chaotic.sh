"""Oxyde ORM model: a project or team that moved to another instance (CHT-2115)."""
import uuid
from datetime import datetime, timezone

from oxyde import Field, Index, Model

from app.utils.datetimes import DateTimeUTC


class OxydeMigratedScope(Model):
    """A mark that a project (``project_id`` set) or a whole team
    (``project_id`` None) now lives on another Chaotic instance, at
    ``target_url``. While it stands (``undone_at`` None), every route that
    loads one of its rows answers 410 ``moved_elsewhere`` with where it
    went, instead of the row (app.api.visibility); the data stays, so the
    mark can be undone until the source data is deleted.

    ``key_map`` is JSON, source project key -> its key at the target (an
    import may rename one, CHT-2114); a key not in it kept its name.
    """

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    team_id: str = Field()
    project_id: str | None = Field(default=None)
    target_url: str = Field()
    key_map: str = Field(default="{}")
    created_by_id: str | None = Field(default=None)
    created_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))
    undone_at: DateTimeUTC | None = Field(default=None)
    undone_by_id: str | None = Field(default=None)

    class Meta:
        is_table = True
        table_name = "migrated_scopes"
        indexes = [
            Index(("team_id",), name="ix_migrated_scopes_team"),
            Index(("project_id",), name="ix_migrated_scopes_project"),
        ]
