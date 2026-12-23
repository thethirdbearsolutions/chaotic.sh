"""Weekly quota readings (CHT-2371)."""
from datetime import datetime

from pydantic import BaseModel, Field, field_validator

from app.utils.datetimes import DateTimeUTC, ensure_utc


class QuotaReport(BaseModel):
    """How much of the week is used right now."""

    used_percent: float = Field(
        ge=0, allow_inf_nan=False,
        description="Share of the week used, as a percentage: 36, not 0.36. Over 100 counts as 100.",
    )
    # Not DateTimeUTC: its validator runs first and cannot take Unix seconds.
    resets_at: datetime | None = Field(
        default=None,
        description="When the week resets: ISO 8601 (UTC if it names no zone) or Unix seconds. "
                    "May be left out while the last reported reset is still ahead.",
    )

    free_reset_until: datetime | None = Field(
        default=None,
        description="Until when a free reset of the week can still be used, if you have one. A bare date means "
                    "its first moment, UTC. Remembered until it is used or expires; a time already past takes it back.",
    )

    @field_validator("used_percent")
    @classmethod
    def _percent_not_fraction(cls, v: float) -> float:
        # Claude Code's event log has a fraction, its status line a percentage.
        if 0 < v < 1:
            raise ValueError("used_percent is a percentage: report 36, not 0.36")
        return v

    @field_validator("resets_at", "free_reset_until")
    @classmethod
    def _utc(cls, v: datetime | None) -> datetime | None:
        return ensure_utc(v)


class QuotaStatus(BaseModel):
    """How the week stands. Everything but `line` and `stale` is null when
    nobody has reported a reading in the last two weeks."""

    # A few sentences for whoever is about to pick up work: first the pace
    # the owner asked for (CHT-2372), then the quota. Null with neither.
    line: str | None = None
    used_percent: float | None = None
    resets_at: DateTimeUTC | None = None
    read_at: DateTimeUTC | None = None
    # A free reset still to be used, as the person or an agent said.
    free_reset_until: DateTimeUTC | None = None
    # The reading is old enough that a fresh one is worth asking for.
    stale: bool = False
