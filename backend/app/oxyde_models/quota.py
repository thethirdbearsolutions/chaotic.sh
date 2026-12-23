"""Oxyde ORM model for quota readings (CHT-2371, migration 0069)."""
import uuid
from datetime import datetime, timezone

from oxyde import Field, Index, Model

from app.oxyde_models.user import OxydeUser
from app.utils.datetimes import DateTimeUTC


class OxydeQuotaReading(Model):
    """How much of a person's weekly AI quota was used at one moment, as
    they or one of their agents reported it. A history, not one row per
    person: only the recent rate shows a week about to run out
    (app.services.quota_service). Rows two weeks old are deleted as new
    ones arrive."""

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    # The person, never an agent: the quota is their account's.
    user: OxydeUser | None = Field(default=None, db_nullable=False, db_on_delete="CASCADE")
    used_percent: float = Field()
    resets_at: DateTimeUTC = Field()
    # Until when a free reset can be used, which only the person can know.
    # Each reading carries it on from the last, so the newest one counts.
    free_reset_until: DateTimeUTC | None = Field(default=None, db_nullable=True)
    read_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Meta:
        is_table = True
        table_name = "quota_readings"
        indexes = [
            Index(("user_id", "read_at"), name="ix_quota_readings_user_id_read_at"),
        ]
