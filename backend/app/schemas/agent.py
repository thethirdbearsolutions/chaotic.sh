"""Agent schemas."""
from typing import ClassVar, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator
from app.enums import AgentKind
from app.schemas.partial import PartialUpdate
from app.schemas.user import ProfileFields, _clean_text, clean_name
from app.utils import DateTimeUTC


class AgentCreate(ProfileFields):
    """Schema for creating an agent, optionally with its profile (CHT-1979)."""

    name: str = Field(min_length=1, max_length=255)

    @field_validator("name", mode="before")
    @classmethod
    def _clean_name(cls, v):
        return clean_name(v)

    # Make it a registrar (kind=service) from the start (CHT-1498).
    can_register: bool = False


class AgentUpdate(PartialUpdate, ProfileFields):
    """Schema for updating an agent: its identity (name, avatar, and the
    profile fields, CHT-1979), or its registrar capability."""

    never_empty: ClassVar[frozenset[str]] = frozenset({"can_register"})

    name: str | None = Field(default=None, min_length=1, max_length=255)

    # Trimmed; null or blank refused, for a manager's rename too (CHT-1979 review).
    @field_validator("name", mode="before")
    @classmethod
    def _clean_name(cls, v):
        return clean_name(v)

    # Turn the registrar capability on (kind becomes service) or off
    # (kind back to assistant). Refused for a registered identity
    # (CHT-1498): registration is one level deep.
    can_register: bool | None = None


class AgentResponse(BaseModel):
    """Schema for agent response."""

    id: str
    name: str
    avatar_url: str | None
    # Self-written profile (CHT-1979); null until set.
    bio: str | None = None
    pronouns: str | None = None
    tagline: str | None = None
    is_active: bool
    parent_user_id: str
    parent_user_name: str | None = None
    # When the parent inherited the agent from someone who left or was demoted;
    # null when the parent created it. An inherited parent manages it only
    # while a team owner or admin (CHT-2200). Shown to that parent and the
    # team's admins only; null for other members.
    parent_inherited_at: DateTimeUTC | None = None
    agent_team_id: str
    agent_project_id: str | None
    created_at: DateTimeUTC
    updated_at: DateTimeUTC
    # Agent identity (CHT-1497). `kind` is assistant for a hand-made
    # agent, service for a registrar, session for a registered identity;
    # `external_ref` and `registered_by_id` are set only on the last.
    kind: AgentKind | None = None
    external_ref: str | None = None
    registered_by_id: str | None = None
    can_register: bool = False
    # Set only on a deactivate response: how many identities this agent
    # had registered that the deactivation also retired (CHT-1498).
    deactivated_identities: int | None = None
    # For kind=session only, on every response (CHT-1501): when its keys
    # were last used, and whether that is longer ago than
    # IDLE_SESSION_AFTER (other kinds: null and false). `agent list` and the web pickers hide
    # an idle identity by default; it still resolves by id or name.
    last_used_at: DateTimeUTC | None = None
    idle: bool = False
    # A lasting owner no session is awake as (CHT-2358). Never idle.
    asleep: bool = False
    # The @handle that mentions exactly this agent in its team (CHT-1731);
    # null where not computed, or for a deactivated agent (not mentionable).
    mention_handle: str | None = None

    model_config = ConfigDict(from_attributes=True)


class AgentUpdated(AgentResponse):
    """``PATCH /agents/{id}``: the agent after the change, with `warnings`
    when a new name moved an @handle in its team (CHT-1778): another
    agent's, or this one's most readable one. Empty otherwise."""

    warnings: list[str] = Field(default_factory=list)


class AgentCreated(BaseModel):
    """Schema for newly created agent (includes API key, shown only once)."""

    id: str
    name: str
    avatar_url: str | None
    bio: str | None = None
    pronouns: str | None = None
    tagline: str | None = None
    agent_team_id: str
    agent_project_id: str | None
    api_key: str  # Full API key - only returned at creation time
    api_key_id: str
    created_at: DateTimeUTC
    # Echoed so a client can confirm a registrar was made (CHT-1600).
    kind: AgentKind | None = None
    can_register: bool = False

    model_config = ConfigDict(from_attributes=True)


# Address of a registered identity, e.g. `claude-code:session:<uuid>`:
# printable, no whitespace. An address, never a credential.
EXTERNAL_REF_PATTERN = r"^[!-~]+$"


class AgentRegister(BaseModel):
    """POST /agents/register (CHT-1498): get or create the session
    identity a registrar knows by `external_ref`, and mint it a key."""

    external_ref: str = Field(min_length=1, max_length=200, pattern=EXTERNAL_REF_PATTERN)
    # Display name. Optional: a new identity defaults to
    # "<registrar> · <8 random hex>" (CHT-1869); an existing one keeps its name.
    name: str | None = Field(default=None, min_length=1, max_length=255)
    # The name for a *new* identity only; an existing one keeps its name
    # (CHT-1499: the CLI's `<registrar> · <branch> · <session>` label must
    # not undo a rename when it registers again). `name` wins if both.
    default_name: str | None = Field(default=None, min_length=1, max_length=255)
    # Waking as a lasting owner (CHT-2358). `session` is the caller's own
    # opaque tag for itself: naming one means "one session at a time", so
    # an owner another session is awake as is refused (409
    # `identity_awake`). `session_label` tells people which session it is.
    session: str | None = Field(default=None, min_length=1, max_length=100, pattern=EXTERNAL_REF_PATTERN)
    session_label: str | None = Field(default=None, max_length=255)
    # `if_asleep`: refuse if another session is awake as it. `take_over`:
    # replace that session. `renew`: a new key for a session that is
    # already awake as it, refused (409 `identity_replaced`) once another
    # session has woken since, so a replaced session never takes it back
    # by itself.
    wake: Literal["if_asleep", "renew", "take_over"] = "if_asleep"
    # What to do when `external_ref` names nobody yet, but this caller has a
    # lasting owner that is likely meant (`cht:api` for `api`, CHT-2765).
    # `refuse`: make nobody, and name them (409 `similar_owner`).
    if_similar: Literal["create", "refuse"] = "create"
    # Only session identities can be registered in this slice.
    kind: Literal["session"] = "session"
    # Narrow a team-scoped registrar's identity to one project of its
    # team. Must be the registrar's own project for a project-scoped one.
    project_id: str | None = None
    # Only for a human caller, who belongs to teams rather than being
    # scoped to one; optional when project_id is given. An agent
    # registrar may pass its own team or nothing.
    team_id: str | None = None

    @field_validator("session_label")
    @classmethod
    def _printable_label(cls, v):
        # Whoever is refused reads it in their terminal.
        return _clean_text(v) if v else v


class AgentRegistered(BaseModel):
    """The identity and its fresh key. The key is shown only here."""

    agent: AgentResponse
    created: bool
    api_key: str
    api_key_id: str
    expires_at: DateTimeUTC
    # The `session` this key was minted for, echoed: a server that does
    # not know the field cannot keep two sessions apart (CHT-2358).
    session: str | None = None
    # When this identity was last heard from before this registration,
    # leaving out the asking session if it was still awake; null if it
    # never was, or with no `session`.
    asleep_since: DateTimeUTC | None = None
