"""Crews (CHT-2625)."""
import re
from typing import Annotated, ClassVar

from pydantic import AfterValidator, BaseModel, Field

from app.schemas.partial import PartialUpdate
from app.schemas.principal import HasPrincipals, PrincipalSummary
from app.schemas.web_link import HasWebLink
from app.utils.datetimes import DateTimeUTC

#: As many as one room can call.
MOST = 25


def _crew_name(v: str) -> str:
    v = v.strip().lower()
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", v):
        raise ValueError("a crew's name is letters, digits and single dashes, such as night-watch")
    return v


CrewName = Annotated[str, Field(max_length=50), AfterValidator(_crew_name)]
People = Annotated[list[str], Field(max_length=MOST)]


class CrewCreate(BaseModel):
    name: CrewName = Field(description="Letters, digits and dashes; kept in lower case.")
    people: People = Field(default=[], description="The ids of the people and agents in it.")
    page_id: str | None = Field(default=None, description="The document that says how they work.")


class CrewUpdate(PartialUpdate):
    """Only what is given changes."""

    never_empty: ClassVar[frozenset[str]] = frozenset({"name"})

    name: CrewName | None = None
    add: People | None = Field(default=None, description="Ids to add; one that is in it already stays.")
    remove: People | None = Field(default=None, description="Ids to take out; one that is not in it is no error.")
    page_id: str | None = Field(default=None, description="The document that says how they work; null for none.")


class CrewPage(HasWebLink, BaseModel):
    web_link_issue: ClassVar[str | None] = None
    web_link_document: ClassVar[str | None] = "id"

    id: str
    url: str | None = None
    title: str


class CrewMember(HasPrincipals, BaseModel):
    principal_fields: ClassVar[dict[str, str]] = {"user": "user_id"}

    user_id: str
    user: PrincipalSummary | None = None
    # What reaches them in an @mention. None: nothing does, since they
    # were deactivated or left the team.
    handle: str | None = None
    # The only project an agent confined to one can be called in.
    project_id: str | None = None
    # A lasting owner nobody is awake as.
    asleep: bool = False
    # One session's identity that nobody has used for a week. Nobody can
    # wake as it, so there may be no one to hear.
    idle: bool = False


class CrewResponse(BaseModel):
    id: str
    team_id: str
    name: str
    # Both None when there is none, or it is one you cannot see.
    page_id: str | None = None
    page: CrewPage | None = None
    people: list[CrewMember] = []


class CrewStart(BaseModel):
    """Who started a ticket that is in progress, and when."""

    issue_id: str
    user_id: str | None = Field(default=None, description="May be somebody outside the crew, when the ticket has since passed to a member. Null when nobody knows.")
    at: DateTimeUTC


class CrewFinish(BaseModel):
    """Who finished a ticket, and when."""

    issue_id: str
    user_id: str
    at: DateTimeUTC
    approver_ids: list[str] = Field(default=[], description="Whose approval let it close, the finisher's own aside.")


class CrewWork(BaseModel):
    """What a crew has in progress and what it finished, each the newest first."""

    started: list[CrewStart] = Field(default=[], description="In progress: started by someone in the crew, or assigned to one now.")
    finished: list[CrewFinish] = Field(default=[], description="Finished by someone in the crew. A done ticket is missing when nobody knows who finished it, so this is no count of all that is done.")
