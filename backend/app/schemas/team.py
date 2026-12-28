"""Team schemas."""
import json
from typing import ClassVar

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator
from app.schemas.partial import PartialUpdate
from app.enums import AgentKind, TeamActivityAction, TeamRole, InvitationStatus
from app.schemas.principal import HasPrincipals, PrincipalSummary
from app.schemas.web_link import HasWebLink
from app.utils import DateTimeUTC


def _coerce_enum(enum_cls, v):
    """Coerce enum name strings from Oxyde to enum members."""
    if isinstance(v, enum_cls):
        return v
    if isinstance(v, str):
        try:
            return enum_cls[v]
        except KeyError:
            return enum_cls(v)
    return v


class TeamCreate(BaseModel):
    """Schema for creating a team."""

    name: str = Field(min_length=1, max_length=255)
    key: str = Field(min_length=2, max_length=10, pattern=r"^[A-Z0-9]+$")
    description: str | None = None


# What a team can hide from its web app (CHT-433, CHT-2789). Display only:
# the API, CLI and MCP keep every field.
HIDEABLE_FIELDS = ("due_date", "estimate", "issue_type", "labels", "templates")


class TeamUpdate(PartialUpdate):
    """Schema for updating a team."""

    never_empty: ClassVar[frozenset[str]] = frozenset({"name"})

    name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = None
    logo_url: str | None = None
    # The fields the team's web app hides; replaces the whole list, and
    # [] or null shows them all again (CHT-2789).
    hidden_fields: list[str] | None = Field(
        default=None, max_length=len(HIDEABLE_FIELDS) * 2,
        description="Fields the team's web app hides: any of " + ", ".join(HIDEABLE_FIELDS)
        + ". Replaces the whole list (at most 10 entries; repeats are folded); [] or null shows them all. "
        "To change some without undoing a change someone else made meanwhile, send hide_fields and show_fields "
        "instead. Display only: the API keeps every field.",
    )

    # Or a change to the list as it stands when it is saved, so two admins
    # at once both keep their change (CHT-2800).
    hide_fields: list[str] | None = Field(
        default=None, max_length=len(HIDEABLE_FIELDS) * 2,
        description="Fields to add to the hidden list as it stands when this is saved, so a change made at the same "
        "time by someone else is kept. Not with hidden_fields.",
    )
    show_fields: list[str] | None = Field(
        default=None, max_length=len(HIDEABLE_FIELDS) * 2,
        description="Fields to take off the hidden list as it stands when this is saved. Not with hidden_fields.",
    )

    @field_validator("hidden_fields", "hide_fields", "show_fields")
    @classmethod
    def known_hideable_fields(cls, v, info):
        if v is None:
            return v
        unknown = sorted(set(v) - set(HIDEABLE_FIELDS))
        if unknown:
            verb = "show" if info.field_name == "show_fields" else "hide"
            raise ValueError(
                f"Cannot {verb} {', '.join(repr(u) for u in unknown)}: a team can hide {', '.join(HIDEABLE_FIELDS)}"
            )
        return sorted(set(v))

    @model_validator(mode="after")
    def one_way_to_change_the_list(self):
        if "hidden_fields" in self.model_fields_set and (self.hide_fields or self.show_fields):
            raise ValueError("Give hidden_fields, or hide_fields and show_fields, not both")
        both = sorted(set(self.hide_fields or ()) & set(self.show_fields or ()))
        if both:
            raise ValueError(f"Cannot both hide and show {', '.join(both)}")
        return self


class TeamRoleUpdate(BaseModel):
    """Schema for updating a team member's role (CHT-1223).

    PATCH /teams/{team_id}/members/{user_id} previously bound `role` as a
    bare (query-string) function param, but every client (CLI included)
    sends it as a JSON body -- this schema makes the body path work.
    """

    role: TeamRole


class TeamOwnershipTransfer(BaseModel):
    """Body of POST /teams/{team_id}/transfer-ownership (CHT-1848): the
    member who becomes an owner. The caller, an owner, becomes an admin
    in the same transaction."""

    user_id: str = Field(min_length=1)


class TeamResponse(BaseModel):
    """Schema for team response."""

    id: str
    name: str
    key: str
    description: str | None
    logo_url: str | None
    # Fields the team's web app hides (CHT-2789); [] for none.
    hidden_fields: list[str] = []
    created_at: DateTimeUTC
    updated_at: DateTimeUTC

    model_config = ConfigDict(from_attributes=True)

    @field_validator("hidden_fields", mode="before")
    @classmethod
    def parse_hidden_fields(cls, v):
        # The column holds JSON text, NULL for none. Text that isn't a JSON
        # list (hand-edited, say) reads as nothing hidden, not a 500.
        if isinstance(v, str):
            try:
                v = json.loads(v)
            except ValueError:
                return []
        return [f for f in v if isinstance(f, str)] if isinstance(v, list) else []


class TeamMemberResponse(HasPrincipals, BaseModel):
    """Schema for team member response.

    ``user`` is the member as a principal summary, so a client can tell a
    person from an agent without a second lookup (CHT-1429)."""

    principal_fields: ClassVar[dict[str, str]] = {"user": "user_id"}
    principal_name_fields: ClassVar[dict[str, str]] = {"user": "user_name"}

    id: str
    user_id: str
    team_id: str
    role: TeamRole
    joined_at: DateTimeUTC
    user_name: str | None = None
    user_email: str | None = None
    # False for a deactivated account, which stays a member.
    is_active: bool = True
    # The @handle that mentions exactly this member in the team (CHT-1731);
    # null where not computed.
    mention_handle: str | None = None
    user: PrincipalSummary | None = None

    model_config = ConfigDict(from_attributes=True)

    @field_validator("role", mode="before")
    @classmethod
    def coerce_role(cls, v):
        return _coerce_enum(TeamRole, v)


class RosterEntry(BaseModel):
    """One teammate on ``GET /teams/{id}/roster`` (CHT-1980): a person or
    an agent, with the identity they wrote for themselves (CHT-1979)."""

    user_id: str
    name: str
    avatar_url: str | None = None
    pronouns: str | None = None
    tagline: str | None = None
    bio: str | None = None
    # The @handle that mentions exactly this teammate (CHT-1731).
    mention_handle: str | None = None
    is_agent: bool = False
    # A person's role; an agent's too when it holds a membership.
    role: TeamRole | None = None
    # Agents only: assistant, service or session (CHT-1497), the person
    # who owns it, and the project it is confined to (null: team-wide).
    kind: AgentKind | None = None
    owner_id: str | None = None
    owner_name: str | None = None
    project_id: str | None = None
    # A session identity's: when its keys were last used, and whether that
    # is 7 days ago or more (CHT-1501). Null and false for everyone else.
    last_used_at: DateTimeUTC | None = None
    idle: bool = False
    # A lasting owner no session is awake as now (CHT-2358). Never idle.
    asleep: bool = False
    # When they joined: a person's membership, an agent's creation.
    joined_at: DateTimeUTC
    # May the caller edit this teammate's profile (CHT-2004)? Their own;
    # an agent they may manage (its creator while in the agent's own team,
    # that team's admins). For a guest agent that is its home team, not
    # this one. Clients show an edit button exactly when this is true.
    can_edit: bool = False

    @field_validator("role", mode="before")
    @classmethod
    def coerce_role(cls, v):
        return None if v is None else _coerce_enum(TeamRole, v)


class TeamInvitationCreate(BaseModel):
    """Schema for creating a team invitation."""

    # EmailStr, as on signup (CHT-1804): an invitation's address is
    # validated and normalised (domain lowercased, IDN domains encoded)
    # the same way as an account's, so the two compare equal.
    email: EmailStr
    role: TeamRole = TeamRole.MEMBER


class TeamInvitationResponse(BaseModel):
    """Schema for team invitation response."""

    id: str
    team_id: str
    email: str
    role: TeamRole
    status: InvitationStatus
    created_at: DateTimeUTC
    expires_at: DateTimeUTC

    model_config = ConfigDict(from_attributes=True)

    @field_validator("role", mode="before")
    @classmethod
    def coerce_role(cls, v):
        return _coerce_enum(TeamRole, v)

    @field_validator("status", mode="before")
    @classmethod
    def coerce_status(cls, v):
        return _coerce_enum(InvitationStatus, v)


class TeamInvitationCreatedResponse(TeamInvitationResponse):
    """The create answer: the invitation, plus its accept link
    (CHT-1794, CHT-1824).

    ``accept_url`` holds the invitation token, a bearer credential
    (CHT-1790), so it is shown once, to the admin who created the
    invitation. It is never in the list (``TeamInvitationResponse``) or
    a log line. ``email_queued`` is true when the server queued an email
    with the link too. Queued is all it knows: the send runs after this
    answer, so delivery is never confirmed here, and the admin keeps the
    link in case it fails."""

    accept_url: str | None = None
    email_queued: bool = False


class InvitationAccept(BaseModel):
    """The optional body of an accept (CHT-1828): a code, either the one
    a team admin issued for this invitation or a mailed verification
    code, for an account whose address is not verified yet."""

    # Bounded but not pattern-checked here, so a malformed code gets the
    # same answer as a wrong one.
    code: str | None = Field(default=None, min_length=1, max_length=32)


class InvitationCodeAccount(BaseModel):
    """The account an admin-issued verification code is for (CHT-1828):
    what the admin needs to check with the invitee that it is theirs.
    An account someone else made with the invited address (from a
    leaked link) shows up here as a name, signup time or other team the
    invitee does not recognise."""

    name: str
    email: str
    created_at: DateTimeUTC
    # In any team at all: a brand-new invitee is normally in none.
    member_of_any_team: bool


class InvitationVerificationCodeResponse(BaseModel):
    """A code for the account at a pending invitation's address, issued
    to a team admin to hand over by hand when the mailed verification
    code cannot arrive (CHT-1828). Shown once; never logged or stored in
    the clear. It lets that account accept this one invitation, from a
    session signed in as it (``chaotic team accept-invite <link> --code``);
    it does not verify the address."""

    code: str
    expires_at: DateTimeUTC
    # To judge the account's signup time against.
    invitation_created_at: DateTimeUTC
    account: InvitationCodeAccount
    # What to do before handing it over.
    instructions: str


class InvitationPreviewResponse(BaseModel):
    """What the public /invite/<token> page shows before anyone signs in
    (CHT-1265). Only what the page needs: no ids, no token, no status
    (a preview exists only for a valid invitation), and the invited
    address only masked, enough to say which account to sign in with."""

    team_name: str
    role: TeamRole
    invited_by_name: str | None
    email_hint: str
    expires_at: DateTimeUTC

    @field_validator("role", mode="before")
    @classmethod
    def coerce_role(cls, v):
        return _coerce_enum(TeamRole, v)


class TeamActivityResponse(HasPrincipals, BaseModel):
    """One row of a team's administrative log (CHT-1843, CHT-1845).

    ``actor_*`` did it, ``target_user_*`` it concerns (the same user when
    a member left on their own). ``email`` is the invited address on
    invitation rows. ``role`` is the role granted (the new one on
    role_changed, the one held on member_removed, owner on
    ownership_transferred), or on invitation_created,
    invitation_cancelled and invitation_invalidated the role offered
    (on invitation_invalidated never granted: the admin or owner
    invitation was voided, CHT-1868); ``old_role`` only on role_changed and
    ownership_transferred (the new owner's role before it). Names are
    null for a user since deleted. ``actor`` and ``target_user`` are the
    same two as principal summaries, null for a user since deleted
    (CHT-1429)."""

    principal_fields: ClassVar[dict[str, str]] = {"actor": "actor_id", "target_user": "target_user_id"}

    id: str
    team_id: str
    action: TeamActivityAction
    actor_id: str | None = None
    actor_name: str | None = None
    target_user_id: str | None = None
    target_user_name: str | None = None
    invitation_id: str | None = None
    email: str | None = None
    role: TeamRole | None = None
    old_role: TeamRole | None = None
    created_at: DateTimeUTC
    actor: PrincipalSummary | None = None
    target_user: PrincipalSummary | None = None

    @field_validator("action", mode="before")
    @classmethod
    def coerce_action(cls, v):
        return _coerce_enum(TeamActivityAction, v)

    @field_validator("role", "old_role", mode="before")
    @classmethod
    def coerce_roles(cls, v):
        return _coerce_enum(TeamRole, v)


class PresenceEntry(HasWebLink, BaseModel):
    """Where one principal was last polling `chaotic await` (CHT-2252).

    ``kind`` says what was polled: ``issue`` (`await issue X`),
    ``document`` (`await doc X`), ``project`` (`await issues` in a
    project, sprint and ritual waits) or ``team`` (a team-wide `await
    issues`). A deleted issue, document or project leaves its fields null.
    """

    user_id: str
    kind: str
    document_id: str | None = None
    document_title: str | None = None
    issue_id: str | None = None
    issue_identifier: str | None = None
    issue_title: str | None = None
    url: str | None = None  # that issue's or document's page in the web app (CHT-1871)
    project_id: str | None = None
    project_key: str | None = None
    seen_at: DateTimeUTC


class TeamPresenceResponse(BaseModel):
    """Each principal's latest poll since ``server_started_at``: presence
    is held in the server process's memory, never stored (CHT-2252)."""

    server_started_at: DateTimeUTC
    entries: list[PresenceEntry] = Field(default_factory=list)
