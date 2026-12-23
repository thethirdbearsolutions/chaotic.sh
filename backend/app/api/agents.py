"""Agent routes."""
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from app.auth.access import reads, registers, writes
from app.auth.authorize import authorize
from app.auth.field_actions import Need, agent_picture_actions, agent_update_actions
from app.api.deps import (
    CurrentPrincipal, CurrentUser, NotAppSession, agent_refusal, body_of, can_manage_agent, check_not_app_session,
    get_api_key_record,
)
from app.api.visibility import team_hidden, visible_agent, visible_project, visible_team
from app.enums import AgentKind
from app.oxyde_models.user import OxydeUser
from app.schemas.user import IDENTITY_FIELDS
from app.schemas.agent import (
    AgentCreate, AgentRegister, AgentRegistered, AgentUpdate, AgentUpdated, AgentResponse, AgentCreated,
)
from app.enums import TeamRole
from app.services.registration_service import (
    RegistrationRefused, RegistrationService, member_named, name_matches_agent_detail, name_matches_member_detail,
    normalize_name,
)
from app.schemas.api_key import AgentKeyResponse, APIKeyCreated
from app.services.agent_service import (
    AgentHasAuthoredContentError, AgentInactiveError, AgentManageDeniedError, AgentService, SessionUse, is_asleep, is_idle,
)
from app.services.api_key_service import APIKeyService
from app.services.handle_changes import take_writer_lock
from app.services.mention_handles import MentionDirectory
from app.services.team_service import TeamService
from app.services.user_service import UserService

router = APIRouter()


async def _is_team_admin(user, team_id: str | None) -> bool:
    if user.is_agent or not team_id:
        return False
    member = await TeamService().get_member(team_id, user.id)
    return member is not None and member.role in (TeamRole.OWNER, TeamRole.ADMIN)


async def sees_external_ref(viewer, agent, *, admin: bool | None = None) -> bool:
    """`external_ref` (a harness session address) is shown only to the
    identity itself, the human who owns and holds it, and admins of its
    team (CHT-1498 review). Other teammates see null."""
    if not agent.external_ref:
        return True
    if viewer.id in (agent.id, agent.parent_user_id):
        return True
    return admin if admin is not None else await _is_team_admin(viewer, agent.agent_team_id)


async def sees_inheritance(viewer, agent, *, admin: bool | None = None) -> bool:
    """`parent_inherited_at` says a member left and that the listed owner
    didn't create the agent. Shown only to that owner and the team's
    admins, who see the team's activity anyway; other members see null
    (CHT-2200, PR #731 re-review N3)."""
    if agent.parent_inherited_at is None or viewer.id == agent.parent_user_id:
        return True
    return admin if admin is not None else await _is_team_admin(viewer, agent.agent_team_id)


async def _refuse_member_name(team_id: str, name: str) -> None:
    """Rule 8 for every agent name, not only registered ones: an agent may
    not carry a person's name in its team (normalized, CHT-1498)."""
    if await member_named(team_id, name):
        raise HTTPException(status_code=422, detail=name_matches_member_detail(name))


async def _create_named_agent(agent_in: AgentCreate, parent_user, *, team_id: str, project_id: str | None):
    """``AgentService.create`` after the people's-names rule, both under
    SQLite's writer lock in one transaction, so a person's rename
    (PATCH /users/me, which checks agents under the same lock) cannot
    land between the check and the insert (CHT-1989 review)."""
    from app.db.transactions import atomic

    async with atomic():
        await take_writer_lock()
        await _refuse_member_name(team_id, agent_in.name)
        return await AgentService().create(
            agent_in=agent_in, parent_user=parent_user, team_id=team_id, project_id=project_id,
        )


def agent_response(
    agent, *, show_inherited: bool, show_ref: bool = True, use: SessionUse | None = None,
    mention_handle: str | None = None,
) -> AgentResponse:
    """The wire form of an agent row (with `parent_user` joined).
    `show_ref`: see ``sees_external_ref``. `show_inherited`: see
    ``sees_inheritance``; required, so no response path forgets it. `use`: from
    ``AgentService.session_use``, for a session identity.
    `mention_handle`: from ``MentionDirectory.handle_for`` (CHT-1731)."""
    return AgentResponse(
        mention_handle=mention_handle,
        last_used_at=use.last_used_at if use else None,
        idle=is_idle(use),
        asleep=is_asleep(use),
        id=agent.id,
        name=agent.name,
        avatar_url=agent.avatar_url,
        bio=agent.bio,
        pronouns=agent.pronouns,
        tagline=agent.tagline,
        is_active=agent.is_active,
        parent_user_id=agent.parent_user_id,
        parent_user_name=agent.parent_user.name if agent.parent_user else None,
        parent_inherited_at=agent.parent_inherited_at if show_inherited else None,
        agent_team_id=agent.agent_team_id,
        agent_project_id=agent.agent_project_id,
        created_at=agent.created_at,
        updated_at=agent.updated_at,
        kind=agent.kind,
        external_ref=agent.external_ref if show_ref else None,
        registered_by_id=agent.registered_by_id,
        can_register=agent.can_register,
    )


async def _mention_handle(agent) -> str | None:
    """The @handle that reaches `agent` in its team (CHT-1731)."""
    if not agent.agent_team_id:
        return None
    return (await MentionDirectory.for_team(agent.agent_team_id)).handle_for(agent.id)


async def _use(agent) -> SessionUse | None:
    """`use` for ``agent_response`` (None unless a session identity), so
    every response states `idle` and `asleep` truly (CHT-1501)."""
    return (await AgentService.session_use([agent])).get(agent.id)


@router.post(
    "/teams/{team_id}/agents",
    response_model=AgentCreated,
    status_code=status.HTTP_201_CREATED,
)
@writes("agent.manage", "credential.manage")
async def create_team_agent(
    team_id: str,
    agent_in: AgentCreate,
    current_user: CurrentUser,
    _app_session: NotAppSession,
):
    """Create a team-scoped agent. The API key is only shown once."""
    # Verify user has permission to create agents in this team
    team_service = TeamService()
    # Visible (else 404, as if missing), then membership (403) (CHT-1785).
    await visible_team(current_user, team_id)
    await authorize([Need("agent.manage"), Need("credential.manage")])

    # The caller can see the team, so the refusal names the action: an
    # agent is refused as an agent, not as an outsider (CHT-1842).
    # Only humans can create agents
    if current_user.is_agent:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Agents cannot create other agents",
        )

    # Check if user is a member of the team
    member = await team_service.get_member(team_id, current_user.id)
    if not member:
        raise team_hidden()

    agent, api_key, api_key_id = await _create_named_agent(
        agent_in, current_user, team_id=team_id, project_id=None,  # Team-scoped
    )

    return AgentCreated(
        id=agent.id,
        name=agent.name,
        avatar_url=agent.avatar_url,
        bio=agent.bio,
        pronouns=agent.pronouns,
        tagline=agent.tagline,
        agent_team_id=agent.agent_team_id,
        agent_project_id=agent.agent_project_id,
        api_key=api_key,
        api_key_id=api_key_id,
        created_at=agent.created_at,
        kind=agent.kind,
        can_register=agent.can_register,
    )


@router.post(
    "/projects/{project_id}/agents",
    response_model=AgentCreated,
    status_code=status.HTTP_201_CREATED,
)
@writes("agent.manage", "credential.manage")
async def create_project_agent(
    project_id: str,
    agent_in: AgentCreate,
    current_user: CurrentUser,
    _app_session: NotAppSession,
):
    """Create a project-scoped agent. The API key is only shown once."""
    # Verify project exists and user has access
    # Visible (else 404, as if missing), then membership (403) (CHT-1785).
    project = await visible_project(current_user, project_id)
    await authorize([Need("agent.manage"), Need("credential.manage")])

    # The caller can see the project, so the refusal names the action
    # (CHT-1842).
    # Only humans can create agents
    if current_user.is_agent:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Agents cannot create other agents",
        )

    # Check if user is a member of the project's team
    team_service = TeamService()
    member = await team_service.get_member(project.team_id, current_user.id)
    if not member:
        raise team_hidden()

    agent, api_key, api_key_id = await _create_named_agent(
        agent_in, current_user, team_id=project.team_id, project_id=project_id,  # Project-scoped
    )

    return AgentCreated(
        id=agent.id,
        name=agent.name,
        avatar_url=agent.avatar_url,
        bio=agent.bio,
        pronouns=agent.pronouns,
        tagline=agent.tagline,
        agent_team_id=agent.agent_team_id,
        agent_project_id=agent.agent_project_id,
        api_key=api_key,
        api_key_id=api_key_id,
        created_at=agent.created_at,
        kind=agent.kind,
        can_register=agent.can_register,
    )


@router.get("/teams/{team_id}/agents", response_model=list[AgentResponse])
@reads
async def list_team_agents(
    team_id: str,
    current_user: CurrentUser,
    hide_idle: Annotated[bool, Query(
        description="Leave out idle session identities (keys unused for 7 days).",
    )] = False,
) -> list[AgentResponse]:
    """List a team's agents (includes project-scoped agents). Each session
    identity carries `last_used_at` and `idle` (CHT-1501); `hide_idle`
    leaves the idle ones out, which is what `agent list` and the web
    pickers show by default. The default stays the full list because
    clients resolve an assignee or agent *name* against it, and an idle
    identity must still resolve.
    """
    # Verify user has access to the team
    # Team directory: members and agents of the team at either scope,
    # project-scoped agents included (CHT-732, CHT-1780); anyone else gets
    # the missing team's 404 (CHT-1785).
    await visible_team(current_user, team_id)

    agent_service = AgentService()
    agents = await agent_service.list_by_team(team_id)
    uses = await agent_service.session_use(agents)

    admin = await _is_team_admin(current_user, team_id)
    directory = await MentionDirectory.for_team(team_id)
    responses = [
        agent_response(
            agent, show_ref=await sees_external_ref(current_user, agent, admin=admin),
            show_inherited=await sees_inheritance(current_user, agent, admin=admin),
            use=uses.get(agent.id), mention_handle=directory.handle_for(agent.id),
        )
        for agent in agents
    ]
    return [r for r in responses if not r.idle] if hide_idle else responses


@router.get("/agents/{agent_id}", response_model=AgentResponse)
@reads
async def get_agent(
    agent_id: str,
    current_user: CurrentUser,
):
    """Get an agent by ID."""
    # Team directory, as for the list above (CHT-732, CHT-1780); outside
    # it, the missing agent's 404 (CHT-1785).
    agent = await visible_agent(current_user, agent_id)

    return agent_response(
        agent, show_ref=await sees_external_ref(current_user, agent),
        show_inherited=await sees_inheritance(current_user, agent), use=await _use(agent),
        mention_handle=await _mention_handle(agent),
    )


def _is_self_edit(current_user: OxydeUser, agent: OxydeUser, agent_in: AgentUpdate) -> bool:
    """Is this an agent changing only its own identity (CHT-1979): any of
    name, avatar and profile, and nothing else? Every agent may, hand-made
    or registered, as every person may on PATCH /users/me. CHT-1918 began
    this for a session's name alone. A null for a field that can be empty counts as a change."""
    return (
        current_user.id == agent.id
        and bool(agent_in.model_fields_set)
        and agent_in.model_fields_set <= IDENTITY_FIELDS
        and not ("name" in agent_in.model_fields_set and agent_in.name is None)
    )


async def check_own_agent_name(agent: OxydeUser, name: str) -> str:
    """The naming rules for an agent choosing its own name, on every path
    that lets it (PATCH /agents/{own id}, PATCH /users/me; CHT-1918,
    CHT-1979). Returns the name trimmed. Refuses a blank name (422
    ``name_blank``), a person's name in the team (422
    ``name_matches_member``), and another agent's name or @handle in the
    team (409 ``name_matches_agent``). Keeping its current name passes."""
    name = name.strip()
    if not normalize_name(name):
        raise HTTPException(
            status_code=422,
            detail={"error_code": "name_blank", "message": "A name must not be blank."},
        )
    if name != agent.name:
        await _refuse_member_name(agent.agent_team_id, name)
        await _refuse_agent_name(agent, name)
    return name


async def _refuse_agent_name(agent: OxydeUser, name: str) -> None:
    """A self-rename may not take another active agent's name or strong
    @handle in the team (CHT-1918): an ambiguous handle reaches nobody, so
    `@claude-mcp` would stop reaching Claude MCP, and the session could
    pass for it. A manager's rename is not held to this, as before."""
    from app.services.mention_handles import agent_name_handles

    wanted, claims = normalize_name(name), agent_name_handles(name)
    others = await OxydeUser.objects.filter(
        agent_team_id=agent.agent_team_id, is_agent=True, is_active=True,
    ).all()
    if any(
        other.id != agent.id
        and (normalize_name(other.name) == wanted or not claims.isdisjoint(agent_name_handles(other.name)))
        for other in others
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=name_matches_agent_detail(
                f"{name!r} is the name or @handle of another agent in this team; choose another.",
            ),
        )


async def check_person_name(person: OxydeUser, name: str) -> None:
    """A person renaming themselves (PATCH /users/me) may not take the
    name or @handle of an active agent in any team they are in
    (CHT-1989), the person-side twin of ``_refuse_agent_name`` and
    ``member_named``: an ambiguous handle reaches nobody, so
    `@claude-mcp` would stop reaching Claude MCP, and the person could
    pass for it. Refused when the names are equal normalized, or when
    any handle the new name gives the person (its first word included)
    is one of the agent's strong handles (its whole name, a session's
    tail handle). A first word the agent claims only weakly ("Claude"
    beside "Claude MCP") is not a clash: the @handle rules settle that
    one (CHT-1740). Only a clash the rename makes counts: keeping the
    current name passes, and so does a change of case or spacing
    ("Quill" to "quill") when an agent shares the name already (the
    person joined its team, or the agent predates these rules;
    reactivation refuses a clash since CHT-1990): the person held that
    name and those handles before. 409 ``name_matches_agent``, naming
    the agent (it is in the person's team directory)."""
    from types import SimpleNamespace

    from app.oxyde_models.team import OxydeTeamMember
    from app.services.mention_handles import handle_words

    if name == person.name:
        return
    team_ids = [m.team_id for m in await OxydeTeamMember.objects.filter(user_id=person.id).all()]
    if not team_ids:
        return
    agents = await OxydeUser.objects.filter(
        agent_team_id__in=team_ids, is_agent=True, is_active=True,
    ).all()
    renamed = SimpleNamespace(is_agent=False, kind=None, name=name, email=person.email)
    held = normalize_name(person.name or "")
    wanted = normalize_name(name)
    new_claims = handle_words(renamed) - handle_words(person)
    for agent in sorted(agents, key=lambda a: (a.name or "", a.id)):
        if _person_name_clashes(agent, wanted, held, new_claims):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=name_matches_agent_detail(
                    f"{name!r} is the name or @handle of the agent {agent.name!r} in your team; "
                    "an @mention of it would stop reaching the agent. Choose another name.",
                ),
            )


def _person_name_clashes(agent: OxydeUser, wanted: str, held: str, new_claims: frozenset[str]) -> bool:
    """Does a person's rename to a name normalized `wanted` (from one
    normalized `held`), claiming handles `new_claims` they did not hold,
    newly take `agent`'s name or a strong @handle of it?"""
    from app.services.mention_handles import strong_handles

    agents_name = normalize_name(agent.name or "")
    if agents_name == wanted and agents_name != held:
        return True
    return not new_claims.isdisjoint(strong_handles(agent))


@router.patch("/agents/{agent_id}", response_model=AgentUpdated)
@writes("identity.update_profile", "agent.manage")
async def update_agent(
    agent_id: str,
    agent_in: AgentUpdate,
    current_user: CurrentUser,
    principal: CurrentPrincipal,
) -> AgentUpdated:
    """Update an agent's identity (name, avatar, profile) or make it a
    registrar (`can_register`, CHT-1498). Allowed to its creator while in
    the agent's team and to that team's admins. A built-in app's session
    may rename, but not change `can_register` (CHT-1602): a registrar
    mints keys, a capability that would outlive the session.

    Every agent may also change its own identity, and nothing else
    (CHT-1918, CHT-1979): its name, avatar, bio, pronouns and tagline are
    its own to write. Its own name is held to ``check_own_agent_name``.
    It still may not change any other agent.

    `warnings` says when the new name moved an @handle in the agent's
    team (CHT-1778): another agent's, which now falls back to another
    handle (its owner and that agent get an inbox entry too), or this
    one's, when its most readable handle reaches someone else."""
    from app.db.transactions import atomic
    from app.services.handle_changes import HandleWatch

    if agent_in.can_register is not None:
        check_not_app_session(principal)
    agent_service = AgentService()
    # Visible (else 404, as if missing), then manageable (403) (CHT-1785).
    agent = await visible_agent(current_user, agent_id)
    await authorize(agent_update_actions(agent_in, actor_id=current_user.id, agent_id=agent.id))

    self_edit = _is_self_edit(current_user, agent, agent_in)
    if not (self_edit or await can_manage_agent(current_user, agent)):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=agent_refusal(current_user, agent, "Not authorized to update this agent"),
        )

    if agent_in.can_register is not None and (
        agent.registered_by_id is not None or agent.kind == AgentKind.SESSION
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error_code": "registered_identity_cannot_register",
                "message": "A registered identity cannot be made a registrar: registration is one level deep.",
            },
        )

    if self_edit and agent_in.name is not None:
        agent_in.name = await check_own_agent_name(agent, agent_in.name)

    old_name = agent.name
    renamed = agent_in.name is not None and agent_in.name != old_name
    warnings: list[str] = []
    if renamed:
        # The writer lock first, so no other write lands between the
        # snapshots and is reported as this rename's doing (CHT-1778),
        # and no person's rename between the naming rules and this one
        # (CHT-1989 review): they run under it.
        async with atomic():
            await take_writer_lock()
            if self_edit:
                await check_own_agent_name(agent, agent_in.name)
            else:
                await _refuse_member_name(agent.agent_team_id, agent_in.name)
            watch = await HandleWatch.for_user(agent)
            agent = await agent_service.update(agent, agent_in)
            warnings = await watch.finish(subject=agent, actor=current_user, old_name=old_name, new_name=agent.name)
    else:
        agent = await agent_service.update(agent, agent_in)

    response = agent_response(
        agent, show_ref=await sees_external_ref(current_user, agent),
        show_inherited=await sees_inheritance(current_user, agent), use=await _use(agent),
    )
    return AgentUpdated(**response.model_dump(), warnings=warnings)


async def _picture_target(current_user: OxydeUser, agent_id: str) -> OxydeUser:
    """The agent whose picture `current_user` sets or removes (CHT-2045):
    visible (else the missing agent's 404), then theirs to change (403).
    The agent itself may, as on PATCH /agents/{own id}, a registered
    identity with its own key included; so may whoever may manage it (its
    creator while in its team, the team's admins). A registrar's own key
    only registers and reads (CHT-1561), so it sets an identity's picture
    with that identity's key, which it holds."""
    agent = await visible_agent(current_user, agent_id)
    await authorize(agent_picture_actions(actor_id=current_user.id, agent_id=agent.id))
    if not (current_user.id == agent.id or await can_manage_agent(current_user, agent)):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=agent_refusal(current_user, agent, "Not authorized to change this agent's picture"),
        )
    return agent


async def _picture_response(current_user: OxydeUser, agent: OxydeUser) -> AgentResponse:
    agent = await AgentService().get_by_id(agent.id)  # with parent_user joined
    return agent_response(
        agent, show_ref=await sees_external_ref(current_user, agent),
        show_inherited=await sees_inheritance(current_user, agent), use=await _use(agent),
        mention_handle=await _mention_handle(agent),
    )


@router.put("/agents/{agent_id}/avatar", response_model=AgentResponse)
@writes("identity.update_profile", "agent.manage")
async def upload_agent_avatar(agent_id: str, request: Request, current_user: CurrentUser) -> AgentResponse:
    """Upload an agent's profile picture (CHT-2045): the raw image as the
    request body, with the limits of PUT /users/me/avatar (PNG, JPEG,
    WebP or GIF, at most 256 KB, 413 ``avatar_too_large``, else 422).
    Replaces any earlier upload and points the agent's avatar_url at it.
    Allowed to the agent itself, its creator while in its team, and that
    team's admins."""
    from app.api.avatars import store_avatar

    async def picture():
        async for chunk in body_of(request):
            yield chunk
        await _picture_target(current_user, agent_id)  # as before the body (CHT-2579)

    agent = await _picture_target(current_user, agent_id)
    await store_avatar(agent, picture())
    return await _picture_response(current_user, agent)


@router.delete("/agents/{agent_id}/avatar", response_model=AgentResponse)
@writes("identity.update_profile", "agent.manage")
async def delete_agent_avatar(agent_id: str, current_user: CurrentUser) -> AgentResponse:
    """Remove an agent's uploaded picture (CHT-2045), allowed as for the
    upload. Its avatar_url is cleared if it pointed at the upload; an
    emoji or URL stays."""
    from app.services.avatar_service import AvatarService

    agent = await _picture_target(current_user, agent_id)
    await AvatarService().clear(agent)
    return await _picture_response(current_user, agent)


@router.post(
    "/agents/{agent_id}/keys",
    response_model=APIKeyCreated,
    status_code=status.HTTP_201_CREATED,
)
@writes("agent.manage", "credential.manage")
async def create_agent_key(
    agent_id: str,
    current_user: CurrentUser,
    _app_session: NotAppSession,
):
    """Mint a new API key for an existing agent. The key is only shown once."""
    agent_service = AgentService()
    # Visible (else 404, as if missing), then manageable (403) (CHT-1785).
    agent = await visible_agent(current_user, agent_id)
    await authorize([Need("agent.manage"), Need("credential.manage")])

    if not await can_manage_agent(current_user, agent):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=agent_refusal(current_user, agent, "Not authorized to mint a key for this agent"),
        )

    try:
        full_key, api_key_id = await agent_service.create_key(agent_id, current_user)
    except AgentManageDeniedError as refused:
        # Lost the right between the check above and the mint (CHT-1508).
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(refused)) from refused
    except AgentInactiveError as refused:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(refused)) from refused
    except ValueError as gone:
        # Deleted between the lookup above and the mint.
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Agent not found") from gone

    api_key_service = APIKeyService()
    api_key = await api_key_service.get_by_id(api_key_id)

    return APIKeyCreated(
        id=api_key.id,
        name=api_key.name,
        key=full_key,
        key_prefix=api_key.key_prefix,
        created_at=api_key.created_at,
        expires_at=api_key.expires_at,
    )


@router.get("/agents/{agent_id}/keys", response_model=list[AgentKeyResponse])
@reads
async def list_agent_keys(
    agent_id: str,
    current_user: CurrentUser,
) -> list[AgentKeyResponse]:
    """Every API key that authenticates as the agent, active or revoked,
    newest first: the ones people minted for it and the ones it minted
    for itself (CHT-1508). Same authorization as minting one. Revoke one
    with DELETE /api-keys/{id}."""
    agent_service = AgentService()
    # Visible (else 404, as if missing), then manageable (403) (CHT-1785).
    agent = await visible_agent(current_user, agent_id)

    if not await can_manage_agent(current_user, agent):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=agent_refusal(current_user, agent, "Not authorized to list this agent's keys"),
        )

    keys = await agent_service.list_keys(agent.id)
    user_service = UserService()
    names: dict[str | None, str | None] = {None: None}
    for key in keys:
        if key.holder_user_id not in names:
            holder = await user_service.get_by_id(key.holder_user_id)
            names[key.holder_user_id] = holder.name if holder else None

    return [
        AgentKeyResponse(
            id=key.id,
            name=key.name,
            key_prefix=key.key_prefix,
            created_at=key.created_at,
            last_used_at=key.last_used_at,
            expires_at=key.expires_at,
            is_active=key.is_active,
            owner_id=key.holder_user_id,
            owner_name=names[key.holder_user_id],
            legacy_self_minted=False,
        )
        for key in keys
    ]


@router.post("/agents/{agent_id}/deactivate", response_model=AgentResponse)
@writes("agent.manage")
async def deactivate_agent(
    agent_id: str,
    current_user: CurrentUser,
) -> AgentResponse:
    """Retire an agent: revoke all its API keys and block it from signing
    in, keeping its authored work attributed (CHT-1494). Allowed to the
    agent's parent user while still a member of the agent's team, and to
    admins of that team (``can_manage_agent``, CHT-1508) -- the same
    people who may delete it, so an admin can retire an agent whose
    delete is refused for having authored work."""
    return await _set_agent_active(agent_id, current_user, active=False)


@router.post("/agents/{agent_id}/reactivate", response_model=AgentResponse)
@writes("agent.manage")
async def reactivate_agent(
    agent_id: str,
    current_user: CurrentUser,
    _app_session: NotAppSession,
) -> AgentResponse:
    """Undo a deactivation (CHT-1494). Its revoked keys stay revoked:
    mint a new one with POST /agents/{agent_id}/keys. Same authorization
    as deactivate."""
    return await _set_agent_active(agent_id, current_user, active=True)


async def _set_agent_active(agent_id: str, current_user, *, active: bool) -> AgentResponse:
    action = "reactivate" if active else "deactivate"
    agent_service = AgentService()
    # Visible (else 404, as if missing), then manageable (403) (CHT-1785).
    agent = await visible_agent(current_user, agent_id)

    if not await can_manage_agent(current_user, agent):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=agent_refusal(current_user, agent, f"Not authorized to {action} this agent"),
        )

    retired = None
    if active:
        from app.db.transactions import atomic

        # Under the writer lock, so no rename lands between the check and
        # the reactivation (as for a rename, CHT-1989 review).
        async with atomic():
            await take_writer_lock()
            await _refuse_reactivation_name_clash(agent)
            agent = await agent_service.reactivate(agent, current_user)
    else:
        agent, retired = await agent_service.deactivate_with_identities(agent, current_user)
    if agent is None:
        # Deleted between the lookup and the write.
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Agent not found",
        )
    if not active:
        from app.services.handle_changes import sweep_team

        # A retired agent's handle notices are settled, and so are those
        # its handles were holding open (CHT-1778).
        await sweep_team(agent.agent_team_id)

    response = agent_response(
        agent, show_ref=await sees_external_ref(current_user, agent),
        show_inherited=await sees_inheritance(current_user, agent), use=await _use(agent),
    )
    response.deactivated_identities = retired
    return response


async def _refuse_reactivation_name_clash(agent: OxydeUser) -> None:
    """Reactivating an agent may not leave two active principals sharing a
    name or strong @handle in its team (CHT-1990): the shared @handle would
    reach nobody. Usually the name was taken while the agent was
    deactivated (the naming rules check active agents only, so a
    deactivated agent reserves no name); any clash counts, since
    reactivating would make it. Refused with 409, ``name_matches_member``
    when a person holds the name and ``name_matches_agent`` when another
    active agent does: rename this agent first. Each side's handles are
    taken by its real kind (``strong_handles``), so a first word, which
    is weak, is no clash. Reactivating an already active agent stays a
    no-op."""
    from app.oxyde_models.team import OxydeTeamMember
    from app.services.mention_handles import handle_words, strong_handles

    current = await OxydeUser.objects.filter(id=agent.id, is_agent=True).first()
    if current is None or current.is_active:
        return
    name = current.name or ""
    wanted, claims = normalize_name(name), strong_handles(current)
    hint = (
        f"Rename this agent first (chaotic agent update {current.id} --name NEW), then reactivate it. "
        "A name that does not start with the same word also leaves the other its short @handle."
    )
    member_ids = [m.user_id for m in await OxydeTeamMember.objects.filter(team_id=current.agent_team_id).all()]
    people = await OxydeUser.objects.filter(id__in=member_ids, is_agent=False, is_active=True).all() if member_ids else []
    if any(normalize_name(p.name or "") == wanted or not claims.isdisjoint(handle_words(p)) for p in people):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error_code": "name_matches_member",
                "message": f"A person in this team has the name or @handle of the agent {name!r}. {hint}",
            },
        )
    others = await OxydeUser.objects.filter(
        agent_team_id=current.agent_team_id, is_agent=True, is_active=True,
    ).all()
    if any(
        other.id != current.id
        and (normalize_name(other.name or "") == wanted or not claims.isdisjoint(strong_handles(other)))
        for other in others
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=name_matches_agent_detail(
                f"Another active agent in this team has the name or @handle of the agent {name!r}. {hint}",
            ),
        )


@router.delete("/agents/{agent_id}", status_code=status.HTTP_204_NO_CONTENT)
@writes("agent.manage")
async def delete_agent(
    agent_id: str,
    current_user: CurrentUser,
):
    """Delete an agent and its API keys. Refused (409) when the agent
    authored anything (CHT-1427)."""
    agent_service = AgentService()
    # Visible (else 404, as if missing), then manageable (403) (CHT-1785).
    agent = await visible_agent(current_user, agent_id)

    if not await can_manage_agent(current_user, agent):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=agent_refusal(current_user, agent, "Not authorized to delete this agent"),
        )

    try:
        await agent_service.delete(agent)
    except AgentHasAuthoredContentError as refused:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(refused)) from refused
    from app.services.handle_changes import sweep_team

    # As for a deactivation (CHT-1778).
    await sweep_team(agent.agent_team_id)


@router.post(
    "/agents/register",
    response_model=AgentRegistered,
    status_code=status.HTTP_201_CREATED,
    responses={200: {"model": AgentRegistered, "description": "An existing identity, with a fresh key"}},
)
@registers
async def register_agent(
    req: AgentRegister,
    current_user: CurrentUser,
    _app_session: NotAppSession,
    calling_key: Annotated[object | None, Depends(get_api_key_record)],
    response: Response,
) -> AgentRegistered:
    """Get or create the session identity a registrar knows by
    `external_ref`, and mint it a fresh expiring key (CHT-1498). 201 when
    created, 200 when it already existed (its other keys are revoked:
    one live key per identity). The key is shown only here.

    Callers: an agent with `can_register` (with one of its own keys), or
    a person in the team. Rules and refusals: app.services.registration_service.
    """
    try:
        reg = await RegistrationService().register(current_user, calling_key, req)
    except RegistrationRefused as refused:
        raise HTTPException(
            status_code=refused.status_code, detail=refused.detail(), headers=refused.headers,
        ) from refused
    if not reg.created:
        response.status_code = status.HTTP_200_OK
    return AgentRegistered(
        agent=agent_response(
            reg.agent, show_inherited=await sees_inheritance(current_user, reg.agent),
            use=await _use(reg.agent),
            mention_handle=await _mention_handle(reg.agent),
        ),
        created=reg.created,
        api_key=reg.full_key,
        api_key_id=reg.api_key.id,
        expires_at=reg.api_key.expires_at,
        session=reg.api_key.session,
        asleep_since=reg.asleep_since,
    )
