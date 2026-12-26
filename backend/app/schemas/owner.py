"""What a person or an agent looks after in a project (CHT-2454)."""
from typing import ClassVar

from chaotic_mcp_tools.owners import MAX_FILES, MAX_PATHS, FileName, clean_path
from pydantic import AwareDatetime, BaseModel, Field, field_validator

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

    always_review: list[str] | None = Field(
        default=None, max_length=MAX_PATHS,
        description=f"Whoever changes these needs their review, without having to ask for it. {_PATHS}",
    )
    if_updated_at: AwareDatetime | None = Field(
        default=None,
        description="The `updated_at` of the part this change was made from, null when they had none. If it has changed "
        "since, nothing is saved and the answer is 409 `owner_changed`. Leave it out to save whatever happened since.",
    )

    @field_validator("rule")
    @classmethod
    def _one_line(cls, v: str | None) -> str | None:
        return " ".join(_clean_text(v, keep="\n\t").split()) or None if v is not None else None

    @field_validator("builds", "reviews", "always_review")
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
    always_review: list[str] = []
    # False: nobody looks after this part now. They left the team, were
    # deactivated, or are a session identity unused for a week.
    here: bool
    # A lasting owner nobody is awake as.
    asleep: bool = False
    # Who last changed this. Null once they are deleted.
    set_by_id: str | None = None
    # A team admin confirmed these paths, so they may answer rituals about
    # them where a ritual allows it (CHT-2456). New paths need one again.
    set_by_admin: bool = False
    set_by: PrincipalSummary | None = None
    updated_at: DateTimeUTC


class ChangedFiles(BaseModel):
    """What a change touches."""

    files: list[FileName] = Field(
        min_length=1, max_length=MAX_FILES,
        description="Every file the change touches, from the top of the repository.",
    )
    review: bool = Field(default=False, description="Ask everyone it tells for a review, instead of only letting them know.")


class ToldOwner(BaseModel):
    """An owner a change touches, and what of theirs it is."""

    user_id: str
    name: str
    asleep: bool
    # How many files, and which: a long list is shortened, `docs/` for all of them there.
    files: int
    paths: list[str]
    # The change needs their review: it was asked for, or they always want one there.
    review: bool
    # False: it is their own change (they made this request, or have the ticket), so nobody told them.
    told: bool


class SharedFile(BaseModel):
    """A file that several builders claim equally."""

    path: str
    names: list[str]


class OwnersTold(BaseModel):
    """Whose parts a change is in, and what nobody looks after."""

    owners: list[ToldOwner]
    shared: list[SharedFile]
    shared_files: int
    nobody: list[str]
    nobody_files: int
    # The project wants an owner for every file, so `nobody` is a failure.
    require_owners: bool
