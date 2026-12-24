"""Rooms (CHT-2628)."""
import re
from typing import ClassVar

from pydantic import BaseModel, Field, field_validator, model_validator

from app.schemas.principal import HasPrincipals, PrincipalSummary
from app.schemas.web_link import document_url
from app.utils.datetimes import DateTimeUTC


def _some_text(v: str) -> str:
    if not v.strip():
        raise ValueError("must not be blank")
    return v.strip()


def _one_line(v: str) -> str:
    return " ".join(_some_text(v).split())


# As the @mention parser reads one, and something of it left once it has
# dropped punctuation: it would call only part of "a,b", and nobody for "...".
_HANDLE = re.compile(r"(?=.*[A-Za-z0-9])[A-Za-z0-9._-]+")


class RoomOpen(BaseModel):
    """What somebody opens a room with."""

    reason: str = Field(max_length=500, description="What it is about, in a line.")
    about: str | None = Field(default=None, description="More, in Markdown, for whoever walks in.")
    wanted: list[str] = Field(
        default=[], max_length=25,  # as many as one comment can call
        description="Whom to call, by their @mention handles. Everyone else can join too, but is not called.",
    )

    _reason = field_validator("reason")(_one_line)

    @field_validator("wanted")
    @classmethod
    def _handles(cls, v: list[str]) -> list[str]:
        handles = [h.strip().removeprefix("@") for h in v]
        if wrong := [h for h in handles if not _HANDLE.fullmatch(h)]:
            raise ValueError(f"each must be one @mention handle, not {wrong[0]!r}")
        return list(dict.fromkeys(handles))


class RoomEnd(BaseModel):
    outcome: str = Field(max_length=5000, description="What was settled, for whoever looks for it later.")

    _outcome = field_validator("outcome")(_some_text)


class RoomPerson(HasPrincipals, BaseModel):
    """Somebody who was called to the room, or came."""

    principal_fields: ClassVar[dict[str, str]] = {"user": "user_id"}

    user_id: str
    user: PrincipalSummary | None = None
    wanted: bool
    # When they last came, and whether they are in it now. Nobody checks
    # that they still listen: a session that dies in a room stays in it.
    joined_at: DateTimeUTC | None = None
    here: bool


class RoomResponse(HasPrincipals, BaseModel):
    """A room. Its id is its document's id, and what is said in it is that
    document's comments."""

    principal_fields: ClassVar[dict[str, str]] = {"opened_by": "opened_by_id", "ended_by": "ended_by_id"}

    id: str
    url: str | None = None  # its chat page in the web app
    team_id: str
    project_id: str | None
    reason: str
    about: str | None = None
    # The sprint whose limbo it settles; it ends with that limbo (CHT-2629).
    sprint_id: str | None = None
    # For a limbo's room, whoever closed the sprint. None: they were deleted.
    opened_by_id: str | None = None
    opened_by: PrincipalSummary | None = None
    opened_at: DateTimeUTC
    # None while it is open.
    ended_at: DateTimeUTC | None = None
    # None for a limbo's room, too: the sprint ends it.
    ended_by_id: str | None = None
    ended_by: PrincipalSummary | None = None
    outcome: str | None = None
    # How many comments, and when the newest was written.
    said: int = 0
    last_said_at: DateTimeUTC | None = None
    people: list[RoomPerson] = []

    @model_validator(mode="after")
    def _chat_page(self):
        self.url = f"{document_url(self.id)}/chat"
        return self
