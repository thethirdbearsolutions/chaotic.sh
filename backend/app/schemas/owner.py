"""What a person or an agent looks after in a project (CHT-2454)."""
from typing import ClassVar

from chaotic_mcp_tools.owners import MAX_PATHS, clean_path
from pydantic import BaseModel, Field, field_validator

from app.schemas.principal import HasPrincipals, PrincipalSummary
from app.schemas.user import _clean_text
from app.utils.datetimes import DateTimeUTC

_PATHS = (
    "Paths from the top of the repository: a file, a folder (and everything in it), or a pattern, where * is any "
    "run of characters in one name and ** any number of folders."
)


class ProjectOwnerUpdate(BaseModel):
    """Only the fields sent change; a list replaces the whole list."""

    rule: str | None = Field(
        default=None, max_length=300,
        description="The one thing they decide, in a sentence, such as \"who gets told, and how\". Null clears it.",
    )
    builds: list[str] | None = Field(
        default=None, max_length=MAX_PATHS,
        description=f"What they build. Where two builders' paths meet, the more specific has it. {_PATHS}",
    )
    reviews: list[str] | None = Field(
        default=None, max_length=MAX_PATHS, description=f"What they review when someone else changes it. {_PATHS}",
    )

    @field_validator("rule")
    @classmethod
    def _one_line(cls, v: str | None) -> str | None:
        return " ".join(_clean_text(v, keep="\n\t").split()) or None if v is not None else None

    @field_validator("builds", "reviews")
    @classmethod
    def _clean(cls, v: list[str] | None) -> list[str] | None:
        return list(dict.fromkeys(map(clean_path, v))) if v is not None else None


class ProjectOwnerResponse(HasPrincipals, BaseModel):
    """One owner's part of one project."""

    principal_fields: ClassVar[dict[str, str]] = {"user": "user_id", "set_by": "set_by_id"}

    project_id: str
    project_key: str
    user_id: str
    user: PrincipalSummary | None = None
    rule: str | None = None
    builds: list[str]
    reviews: list[str]
    # False: nobody looks after this part now. They left the team, were
    # deactivated, or are a session identity unused for a week.
    here: bool
    # A lasting owner nobody is awake as.
    asleep: bool = False
    # Who last changed this. Null once they are deleted.
    set_by_id: str | None = None
    set_by: PrincipalSummary | None = None
    updated_at: DateTimeUTC
