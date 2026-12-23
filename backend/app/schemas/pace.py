"""A person's pace, in their own words (CHT-2372)."""
import re
from datetime import datetime, timedelta, timezone

from pydantic import BaseModel, Field, ValidationError, field_validator

from app.utils.datetimes import DateTimeUTC, ensure_utc

_LENGTH = re.compile(r"(\d{1,4})\s*([mhdw])", re.IGNORECASE)
_UNIT = {"m": timedelta(minutes=1), "h": timedelta(hours=1), "d": timedelta(days=1), "w": timedelta(weeks=1)}


class PaceSet(BaseModel):
    """How fast you want work to go, for one project or for everything."""

    words: str = Field(
        max_length=300,
        description="The person's own words, such as \"30% of my usage per day\". Shown as they are.",
    )
    project_id: str | None = Field(default=None, description="The project it is for; left out, it is for everything.")
    until: datetime | None = Field(
        default=None,
        description="When it ends: ISO 8601 (UTC if it names no zone; a bare date means its first moment), Unix "
                    "seconds, or a length from now such as 8h, 3d or 1w. Left out, it ends when the week's quota "
                    "resets, if a reading has said when that is. At most 31 days ahead.",
    )

    @field_validator("words")
    @classmethod
    def _one_line(cls, v: str) -> str:
        v = " ".join(v.split())
        if not v:
            raise ValueError("say the pace in a few words")
        return v

    @field_validator("until", mode="wrap")
    @classmethod
    def _length_from_now(cls, v, parse):
        if isinstance(v, str) and (length := _LENGTH.fullmatch(v.strip())):
            return datetime.now(timezone.utc) + int(length[1]) * _UNIT[length[2].lower()]
        try:
            return parse(v)
        except ValidationError:
            raise ValueError("say when it ends as a length such as 8h, 3d or 1w, or as an ISO 8601 time") from None

    @field_validator("until")
    @classmethod
    def _utc(cls, v: datetime | None) -> datetime | None:
        return ensure_utc(v)


class PaceResponse(BaseModel):
    """One pace that has not ended."""

    # Both null: it is for everything.
    project_id: str | None = None
    project_key: str | None = None
    words: str
    until: DateTimeUTC
    said_at: DateTimeUTC
    # An agent passed it on; false when the person said it themselves.
    passed_on: bool = False
    # Which agent. Only the person, and that agent, are told; null once it is deleted.
    passed_on_by_name: str | None = None
    # A pace for everything was said later and counts here until it ends.
    covered: bool = False


class PaceList(BaseModel):
    """The paces that have not ended, the one for everything first."""

    paces: list[PaceResponse]
    # What setting this one changed about the others, in a sentence.
    note: str | None = None
