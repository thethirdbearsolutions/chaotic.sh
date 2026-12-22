"""Oxyde ORM User model."""
import uuid
from datetime import datetime, timezone
from app.utils.datetimes import DateTimeUTC
from oxyde import Model, Field, Index
from app.enums import AgentKind
from app.oxyde_models.enums import DbEnum


class OxydeUser(Model):
    """User model for authentication and identification."""

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    email: str = Field(db_unique=True, db_index=True)
    hashed_password: str = Field()
    name: str = Field()
    avatar_url: str | None = Field(default=None)
    # The identity a member writes for themselves (CHT-1979, migration
    # 0045): people and agents alike, each through their own PATCH
    # /users/me. `bio` is markdown (an agent's persona goes here);
    # `tagline` is one line under the name on the roster. Lengths are
    # capped by the schemas (app.schemas.user.PROFILE_LIMITS), not here.
    bio: str | None = Field(default=None)
    pronouns: str | None = Field(default=None)
    tagline: str | None = Field(default=None)
    is_active: bool = Field(default=True)
    is_superuser: bool = Field(default=False)
    created_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))
    # When the person proved they receive mail at `email` by entering a
    # code sent there (CHT-1790, migration 0032). NULL: never verified,
    # which every account made before 0032 starts as. With SMTP
    # configured, accepting a team invitation requires it. Always NULL
    # for an agent.
    email_verified_at: DateTimeUTC | None = Field(default=None)
    # `email` as `app.utils.email_address.fold_email` folds it (CHT-1804,
    # migration 0034): what makes one account per address, ignoring
    # case, a database rule (`ux_users_email_folded` below). Every code
    # path that creates an account sets it. NULL only on an account that
    # 0034 found sharing a folded address with an older one: it keeps its
    # email and its login, and the oldest account holds the address.
    email_folded: str | None = Field(default=None)
    # When a rename last changed the first word of the name (CHT-1740,
    # migration 0061): the short @handle a person and an agent can share.
    # NULL: not since the account was made (or since 0061, which could
    # not know of older renames). A person only comes first on a shared
    # first word (``@claude``) when this is NULL or earlier than every
    # agent's claim on it, so a rename cannot take an agent's short
    # handle away (app.services.mention_handles).
    first_word_changed_at: DateTimeUTC | None = Field(default=None)

    # Agent-specific fields
    is_agent: bool = Field(default=False)
    # RESTRICT, not CASCADE: UserService.delete removes a human's agents
    # itself, behind the authored-content guard (CHT-1467, migration 0020).
    parent_user: "OxydeUser | None" = Field(default=None, db_on_delete="RESTRICT")
    # When `parent_user` was set by inheritance, not creation: a removed
    # member's agents pass to the team's first-joined owner
    # (AgentService.release_member_agents). Inherited parenthood gives no
    # rights of its own: only an owner or admin manages such an agent, so
    # an heir later made a plain member loses it (CHT-2200). NULL for an
    # agent its parent created, and for a human.
    parent_inherited_at: DateTimeUTC | None = Field(default=None)
    # Every agent has a team (CHT-1837): a team-scoped agent's own, a
    # project-scoped agent's project's team. `derive_on_create` refuses
    # to insert an agent without one, and migration 0036 backfilled the
    # project agents made before that. NULL for a human; for an agent
    # 0036 could not place (its project or that project's team was
    # already gone); and, since the guard covers INSERT only, for the
    # agents of a deleted team: the column's `REFERENCES teams ON DELETE
    # SET NULL` clears it (CHT-1844). An agent with NULL here can reach
    # nothing: every check refuses a missing team, and its keys need
    # their holder to be a member of it.
    agent_team_id: str | None = Field(default=None)
    agent_project_id: str | None = Field(default=None)

    # Agent identity (CHT-1497, migration 0023). All NULL/false for a human.
    # `kind`: assistant (hand-made), service (a registrar), session (an
    # identity a registrar registered).
    kind: DbEnum(AgentKind) | None = Field(default=None)
    # The address a registrar registered this identity under, e.g.
    # `claude-code:session:<id>`. A lookup key, never a credential: getting
    # a key for it takes the registrar's own key (CHT-1498).
    external_ref: str | None = Field(default=None)
    # The registrar (or human) that registered this identity. A historical
    # id with no foreign key on purpose: provenance, not ownership, and a
    # foreign key on users is a hand-written table rebuild. It can name a
    # user that has since been deleted; readers treat that as "registrar
    # unknown" (the principal summary's registered_by_name is then null).
    registered_by_id: str | None = Field(default=None)
    # May this agent register session identities? To be set only by the
    # agent's creator or a team admin (PATCH /agents/{id}, CHT-1498), after
    # which the agent may do nothing else that writes.
    can_register: bool = Field(default=False)

    @classmethod
    def derive_on_create(cls, data: dict) -> None:
        """Fill ``email_folded`` from ``email`` on every INSERT that does
        not set it (CHT-1804); app.oxyde_db's create patch calls this, so
        no code path that makes an account can forget it. Never applied
        to rows read back: an account 0034 left NULL stays NULL.

        It also refuses an agent without a team (CHT-1837), the rule a
        database CHECK cannot hold on SQLite here (see migration 0036)."""
        if data.get("is_agent") and not data.get("agent_team_id"):
            raise ValueError(
                "an agent must have a team: set agent_team_id (a project-scoped "
                "agent's is its project's team) (CHT-1837)"
            )
        if data.get("email_folded") is None and data.get("email") is not None:
            from app.utils.email_address import fold_email
            data["email_folded"] = fold_email(data["email"])

    class Meta:
        is_table = True
        table_name = "users"
        indexes = [
            # One identity per address per team. SQLite treats NULLs as
            # distinct, so humans and hand-made agents (no external_ref)
            # never collide. Created by migration 0023.
            Index(("agent_team_id", "external_ref"), name="users_team_external_ref_uq", unique=True),
            # A registrar's identities: its two caps count by this (CHT-1498).
            Index(("registered_by_id",), name="ix_users_registered_by_id"),
            # One account per address regardless of case (CHT-1804). NULLs
            # are distinct, so the accounts 0034 left NULL do not collide.
            # Created by migration 0034.
            Index(("email_folded",), name="ux_users_email_folded", unique=True),
        ]
