"""Team API routes."""
import logging
from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Response, status
from app.auth.access import reads, writes
from app.auth.authorize import authorize, policy_allows
from app.api.paging import MAX_PAGE_NUMBER, LimitParam, SkipParam
from app.api.deps import CurrentPrincipal, CurrentUser, NotAppSession, can_read_team_data, is_in_team_directory
from app.api.visibility import team_hidden, visible_team
from app.schemas.team import (
    TeamCreate,
    TeamUpdate,
    TeamResponse,
    TeamMemberResponse,
    RosterEntry,
    TeamActivityResponse,
    TeamRoleUpdate,
    TeamOwnershipTransfer,
    TeamInvitationCreate,
    TeamInvitationResponse,
    TeamInvitationCreatedResponse,
    InvitationPreviewResponse,
    InvitationAccept,
    InvitationCodeAccount,
    InvitationVerificationCodeResponse,
    PresenceEntry,
    TeamPresenceResponse,
)
from app.config import get_settings
from app.oxyde_models.document import OxydeDocument
from app.oxyde_models.issue import OxydeIssue
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.team import OxydeTeamActivity, OxydeTeamMember
from app.oxyde_models.user import OxydeUser
from app.services.agent_service import AgentService, is_asleep, is_idle
from app.services.credential_events import revoking
from app.services import presence
from app.services.mention_handles import MentionDirectory
from app.services.team_service import (
    LastOwnerError, MembershipChanged, NotAnOwnerCandidate, InvitationRefused, TeamService,
)
from app.services.user_service import UserService
from app.services.email_service import EmailService
from app.services.email_verification_service import (
    CODE_NOT_NEEDED, INVALID_CODE_MESSAGE, EmailVerificationService, VerificationRefused,
)
from app.utils import ensure_utc
from app.utils.email_address import same_email
from app.db.transactions import atomic
from app.enums import TeamActivityAction, TeamRole

logger = logging.getLogger(__name__)

router = APIRouter()


@router.post("", response_model=TeamResponse, status_code=status.HTTP_201_CREATED)
@writes("team.create")
async def create_team(team_in: TeamCreate, current_user: CurrentUser, _app_session: NotAppSession):
    """Create a new team."""
    if current_user.is_agent:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Agents cannot create teams",
        )

    team_service = TeamService()

    existing_team = await team_service.get_by_key(team_in.key)
    if existing_team:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Team key already exists",
        )

    team = await team_service.create(team_in, current_user)
    return team


@router.get("", response_model=list[TeamResponse])
@reads
async def list_my_teams(current_user: CurrentUser):
    """List teams for current user."""
    team_service = TeamService()
    teams = await team_service.get_user_teams(current_user.id)
    return teams


@router.get("/{team_id}", response_model=TeamResponse)
@reads
async def get_team(team_id: str, current_user: CurrentUser):
    """Get team by ID."""
    # Team directory: members and agents of the team at either scope,
    # project-scoped agents included (CHT-732, CHT-1780). Anyone else gets
    # the missing team's 404 (CHT-1785).
    return await visible_team(current_user, team_id)


@router.patch("/{team_id}", response_model=TeamResponse)
@writes("team.configure")
async def update_team(
    team_id: str, team_in: TeamUpdate, current_user: CurrentUser
):
    """Update a team."""
    team_service = TeamService()
    # Visible (else 404, as if missing), then admin (403) (CHT-1785).
    team = await visible_team(current_user, team_id)

    if not await team_service.is_team_admin(team_id, current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can update team",
        )

    team = await team_service.update(team, team_in)
    return team


@router.delete("/{team_id}", status_code=status.HTTP_204_NO_CONTENT)
@writes("team.delete")
async def delete_team(team_id: str, current_user: CurrentUser):
    """Delete a team."""
    team_service = TeamService()
    # Visible (else 404, as if missing), then owner (403) (CHT-1785).
    team = await visible_team(current_user, team_id)

    member = await team_service.get_member(team_id, current_user.id)
    if not member or member.role != TeamRole.OWNER:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only owner can delete team",
        )

    await team_service.delete(team, actor_id=current_user.id)


# Members
@router.get("/{team_id}/members", response_model=list[TeamMemberResponse])
@reads
async def list_team_members(
    team_id: str,
    current_user: CurrentUser,
    skip: SkipParam = 0,
    limit: LimitParam = 1000,
):
    """List team members."""
    team_service = TeamService()

    # Team directory: members and agents of the team at either scope,
    # project-scoped agents included (CHT-732, CHT-1780).
    if not await is_in_team_directory(current_user, team_id):
        raise team_hidden()

    all_members = await team_service.get_members(team_id)
    members = all_members[skip:skip + limit]
    # Handles are unique across the whole team, agents included (CHT-1731).
    directory = await MentionDirectory.for_team(team_id, members=all_members)
    return [
        TeamMemberResponse(
            id=m.id,
            user_id=m.user_id,
            team_id=m.team_id,
            role=m.role,
            joined_at=m.joined_at,
            user_name=m.user and m.user.name,
            user_email=m.user and m.user.email,
            is_active=m.user is None or bool(m.user.is_active),
            mention_handle=directory.handle_for(m.user_id),
        )
        for m in members
    ]


_ROLE_ORDER = {TeamRole.OWNER: 0, TeamRole.ADMIN: 1, TeamRole.MEMBER: 2}


async def _profile_writes_allowed(principal) -> tuple[bool, bool]:
    """May this login edit its own profile (PATCH /users/me), and agents'
    (PATCH /agents/{id})? Whatever the user may do, the credential can
    forbid it (PR #681 review): a registrar's key only registers and
    reads, a built-in app's session may not change the account, and a
    read-only token's scopes allow no write. Asked of the same checks the
    edit routes run, so the roster's ``can_edit`` cannot drift from them."""
    from app.api.agents import update_agent
    from app.api.users import update_me
    from app.auth.access import admit

    async def allowed(fn, action) -> bool:
        try:
            admit(principal, fn)
        except HTTPException:
            return False
        return await policy_allows(action)

    return (
        await allowed(update_me, "identity.update_profile") and not principal.is_app_session,
        await allowed(update_agent, "agent.manage"),
    )


async def _agents_manageable_by(user: OxydeUser, agents) -> set[str]:
    """The ids of `agents` that `user` may manage, by the rule of
    ``AgentService.can_manage`` (CHT-2004), with one membership query for
    all of them rather than one per agent: admins of an agent's own team,
    and its creator while a member of that team. Agents manage no agent."""
    if user.is_agent or not agents:
        return set()
    team_ids = list({a.agent_team_id for a in agents if a.agent_team_id})
    roles = {
        m.team_id: m.role
        for m in await OxydeTeamMember.objects.filter(user_id=user.id, team_id__in=team_ids).all()
    }
    return {
        a.id for a in agents
        if a.agent_team_id in roles
        and (
            roles[a.agent_team_id] in (TeamRole.OWNER, TeamRole.ADMIN)
            # Its creator only: an inherited parent has no rights of its
            # own (CHT-2200, PR #731 review I4).
            or (a.parent_user_id == user.id and a.parent_inherited_at is None)
        )
    }


@router.get("/{team_id}/roster", response_model=list[RosterEntry])
@reads
async def team_roster(
    team_id: str,
    current_user: CurrentUser,
    principal: CurrentPrincipal,
    include_idle: Annotated[bool, Query(
        description="Also list idle session identities (keys unused for 7 days); left out by default.",
    )] = False,
) -> list[RosterEntry]:
    """Everyone on the team, people and agents, each with the identity
    they wrote for themselves (CHT-1980): name, avatar, pronouns,
    tagline, bio and @handle. People first (owners, admins, members),
    then agents, each by name. Deactivated accounts are left out, and so
    are idle session identities unless ``include_idle``: a roster is who
    to ask, and sessions pile up (PR #516 review).

    Readable by anyone in the team directory (CHT-1780), project-scoped
    agents included; anyone else gets the missing team's 404 (CHT-1785),
    through ``visible_team`` as its sibling ``/teams/{id}/agents`` does,
    so the roster and the agent list answer an outsider alike. No
    addresses: the roster is who people are, not how to mail them.
    An agent's owner is named even when deactivated: it is who made it."""
    await visible_team(current_user, team_id)

    members = await TeamService().get_members(team_id)
    agent_service = AgentService()
    team_agents = await agent_service.list_by_team(team_id)
    # The team's own active agents, oldest first, are what the mention
    # directory is built from; built here rather than by
    # MentionDirectory.for_team so the agents and their key use are read
    # once (PR #516 review).
    directory_agents = sorted((a for a in team_agents if a.is_active), key=lambda a: a.created_at)
    # An agent of another team that holds a membership here is on the
    # roster too, with its role (PR #516 review).
    own = {a.id for a in directory_agents}
    guests = [m.user for m in members if m.user and m.user.is_agent and m.user.is_active and m.user.id not in own]
    agents = directory_agents + guests
    owners = {a.id: a.parent_user for a in directory_agents if a.parent_user}
    guest_owner_ids = {g.parent_user_id for g in guests if g.parent_user_id}
    if guest_owner_ids:
        for owner in await OxydeUser.objects.filter(id__in=list(guest_owner_ids)).all():
            owners.update({g.id: owner for g in guests if g.parent_user_id == owner.id})
    uses = await agent_service.session_use(agents)
    idle_ids = {a.id for a in agents if is_idle(uses.get(a.id))}
    directory = MentionDirectory(
        [m.user for m in members if m.user] + directory_agents,
        frozenset(i for i in idle_ids if i in own),
        team_agents,  # deactivated ones too: they date a word's claim (CHT-1740)
    )
    roles = {m.user_id: m for m in members}
    may_edit_self, may_edit_agents = await _profile_writes_allowed(principal)
    manageable = await _agents_manageable_by(current_user, agents) if may_edit_agents else set()

    def entry(user, **extra) -> RosterEntry:
        own = user.id == current_user.id
        return RosterEntry(
            user_id=user.id, name=user.name, avatar_url=user.avatar_url,
            pronouns=user.pronouns, tagline=user.tagline, bio=user.bio,
            mention_handle=directory.handle_for(user.id), is_agent=bool(user.is_agent),
            can_edit=(own and may_edit_self) or (not own and user.id in manageable), **extra,
        )

    # The id breaks ties, so two teammates of one name keep their order.
    people = sorted(
        (m for m in members if m.user and m.user.is_active and not m.user.is_agent),
        key=lambda m: (_ROLE_ORDER.get(m.role, 9), m.user.name.casefold(), m.user.id),
    )
    roster = [entry(m.user, role=m.role, joined_at=m.joined_at) for m in people]
    for agent in sorted(agents, key=lambda a: (a.name.casefold(), a.id)):
        idle = agent.id in idle_ids
        if idle and not include_idle:
            continue
        membership = roles.get(agent.id)
        owner = owners.get(agent.id)
        roster.append(entry(
            agent, role=membership.role if membership else None, kind=agent.kind,
            owner_id=agent.parent_user_id,
            owner_name=owner.name if owner else None,
            # A guest's project is in its own team: not this roster's to show.
            project_id=agent.agent_project_id if agent.id in own else None,
            last_used_at=uses[agent.id].last_used_at if agent.id in uses else None,
            idle=idle, asleep=is_asleep(uses.get(agent.id)), joined_at=agent.created_at,
        ))
    return roster


@router.patch("/{team_id}/members/{user_id}", response_model=TeamMemberResponse)
@writes("team.manage_members")
async def update_member_role(
    team_id: str,
    user_id: str,
    role_in: TeamRoleUpdate,
    current_user: CurrentUser,
    _app_session: NotAppSession,
):
    """Update a member's role.

    CHT-1223: the server used to read ``role`` only from the query
    string (a bare, non-Body-annotated param), but the CLI -- and every
    other PATCH endpoint's convention in this codebase -- sends it as a
    JSON body, so the only shipped client could never successfully
    drive this endpoint. Body is now the only accepted shape (breaking
    wire change, sanctioned: no query-string caller exists to break).
    """
    team_service = TeamService()
    resolved_role = role_in.role

    if not await team_service.is_team_admin(team_id, current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can update member roles",
        )

    member = await team_service.get_member(team_id, user_id)
    if not member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Member not found",
        )

    # Owners are made and unmade only by owners (CHT-1848): an admin who
    # could grant OWNER could make themselves one and remove the others.
    if TeamRole.OWNER in (member.role, resolved_role) and not await _is_team_owner(team_id, current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only owners can change an owner's role or make a member an owner",
        )
    if resolved_role == TeamRole.OWNER and member.role != TeamRole.OWNER:
        await _require_owner_candidate(member.user_id)

    try:
        member = await team_service.update_member_role(member, resolved_role, actor_id=current_user.id)
    except LastOwnerError:
        raise _last_owner() from None
    except MembershipChanged:
        raise _membership_changed() from None
    except NotAnOwnerCandidate:
        raise _not_an_owner_candidate() from None
    if member is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Member not found",
        )
    return TeamMemberResponse(
        id=member.id,
        user_id=member.user_id,
        team_id=member.team_id,
        role=member.role,
        joined_at=member.joined_at,
    )


@router.delete("/{team_id}/members/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
@writes("team.manage_members")
async def remove_member(
    team_id: str, user_id: str, current_user: CurrentUser
):
    """Remove a member from team."""
    team_service = TeamService()

    # Allow removing self or admin removing others
    is_admin = await team_service.is_team_admin(team_id, current_user.id)
    if user_id != current_user.id and not is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can remove other members",
        )

    member = await team_service.get_member(team_id, user_id)
    if not member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Member not found",
        )

    # An owner leaves on their own, or is removed by another owner, and
    # only while another owner remains (checked in the delete) (CHT-1848).
    # The delete re-checks the role, so a member made an owner after this
    # read is not removed by a caller who may not remove owners.
    may_remove_owner = user_id == current_user.id or await _is_team_owner(team_id, current_user)
    if member.role == TeamRole.OWNER and not may_remove_owner:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only owners can remove an owner",
        )

    # Leaving the team ends the agent keys the member holds for it, in the
    # same transaction (CHT-1510): those secrets left with them. Agents
    # they created pass to the team's longest-standing owner, whoever
    # removed them (CHT-1530).
    agent_service = AgentService()
    async with revoking():
        try:
            removed_now = await team_service.remove_member(
                member, actor_id=current_user.id, may_remove_owner=may_remove_owner,
            )
        except LastOwnerError:
            raise _last_owner() from None
        except MembershipChanged:
            raise _membership_changed() from None
        if not removed_now:
            # Removed meanwhile (another admin, a retried request).
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Member not found",
            )
        # The owner who joined first among those who can act as one: a
        # person with an active account, as the last-owner check counts them, never an
        # agent's OWNER row or a deactivated account (PR #455 review 3).
        # Not the admin removing them: an inherited creator's right would
        # outlive that admin's later demotion (CHT-1530).
        owners = await team_service.acting_owner_ids(team_id, excluding=user_id)
        new_owner_id = owners[0] if owners else None
        if new_owner_id is None and user_id != current_user.id and not current_user.is_agent:
            # No owner can act (an agent's OWNER row, a deactivated
            # account): the admin removing them keeps the agents reachable
            # rather than leaving them with the ex-member (PR #600 review 2).
            # Never an agent: no agent is another agent's parent.
            new_owner_id = current_user.id
        released = await agent_service.release_member_agents(
            team_id, user_id, new_owner_id, actor_id=current_user.id,
        )

    from app.services.handle_changes import sweep_team

    # Their leaving frees handles and ends notices about them (CHT-1778).
    await sweep_team(team_id)
    if released:
        removed = await UserService().get_by_id(user_id)
        new_owner = await UserService().get_by_id(new_owner_id) if new_owner_id else None
        await agent_service.notify_member_agents_released(
            team_id=team_id, released=released, removed=removed, actor=current_user, new_owner=new_owner,
        )


async def _is_team_owner(team_id: str, user) -> bool:
    """Does ``user`` act as an owner of the team: a person holding the
    OWNER role. An agent never does, whatever its row says (CHT-1848)."""
    if user.is_agent:
        return False
    member = await TeamService().get_member(team_id, user.id)
    return member is not None and member.role == TeamRole.OWNER


def _last_owner() -> HTTPException:
    # 400, as the old blanket "Cannot remove owner" was.
    return HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="A team must keep an owner: make another member an owner first "
               "(chaotic team transfer-ownership USER)",
    )


def _membership_changed() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail="The team's memberships changed meanwhile; check them and try again",
    )


def _not_an_owner_candidate() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Only a person with an active account can own a team",
    )


async def _require_owner_candidate(user_id: str) -> None:
    """An owner is a person with an active account (CHT-1848): an agent
    acts for a person, and a deactivated account cannot act at all. The
    write checks it again (team_service._ROW_IS_A_PERSON); this answers
    the common case with a more specific text."""
    user = await UserService().get_by_id(user_id)
    if user is None or user.is_agent:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only a person can own a team, not an agent",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A deactivated account cannot own a team",
        )


@router.post("/{team_id}/transfer-ownership", response_model=TeamMemberResponse)
@writes("team.manage_members")
async def transfer_ownership(
    team_id: str,
    transfer_in: TeamOwnershipTransfer,
    current_user: CurrentUser,
    _app_session: NotAppSession,
) -> TeamMemberResponse:
    """Hand the team on to another member (CHT-1848).

    The member named becomes an owner and the caller, who must be an
    owner, becomes an admin, in one transaction, so the team is never
    without an owner. The new owner must be a current member of the team
    and a person with an active account, not an agent. A team with
    several owners keeps them all; to add an owner without stepping
    down, change the member's role to owner instead.

    Anyone outside the team's directory gets ``team_hidden()``; a member
    of it who is not an owner (an agent never is, here), 403. Answers
    the new owner's membership.
    """
    team_service = TeamService()
    if not await is_in_team_directory(current_user, team_id):
        raise team_hidden()
    if not await _is_team_owner(team_id, current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only owners can transfer team ownership",
        )
    if transfer_in.user_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Name the member who should own the team, not yourself",
        )
    # An agent of this team has no membership row; say why it is refused
    # rather than "not found". Any other non-member is not found.
    candidate = await UserService().get_by_id(transfer_in.user_id)
    if candidate is not None and candidate.is_agent and candidate.agent_team_id == team_id:
        await _require_owner_candidate(candidate.id)
    target = await team_service.get_member(team_id, transfer_in.user_id)
    if target is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Member not found",
        )
    if target.role == TeamRole.OWNER:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="That member is already an owner; to step down, change your own role",
        )
    await _require_owner_candidate(target.user_id)

    try:
        target = await team_service.transfer_ownership(target, actor_id=current_user.id)
    except MembershipChanged:
        # Also a target deactivated meanwhile: the promotion requires an
        # active person in the write itself.
        raise _membership_changed() from None
    return TeamMemberResponse(
        id=target.id,
        user_id=target.user_id,
        team_id=target.team_id,
        role=target.role,
        joined_at=target.joined_at,
        user_name=candidate and candidate.name,
        user_email=candidate and candidate.email,
    )


@router.get("/{team_id}/presence", response_model=TeamPresenceResponse)
@reads
async def team_presence(team_id: str, current_user: CurrentUser) -> TeamPresenceResponse:
    """Where each of the team's agents was last listening (CHT-2252).

    Every `chaotic await` poll an agent makes names the issue, or the
    project, it is waiting on; the server notes the newest one per
    principal in its own memory (``app.services.presence``). This reads
    that note. It is lost on restart, which ``server_started_at`` says.

    Team-wide data like the activity feed it is drawn from: a member, or
    an agent that is not project-scoped, reads it; anyone else gets the
    one ``team_hidden()`` 403 (the route never loads the team row).
    """
    if not await can_read_team_data(current_user, team_id):
        raise team_hidden()
    seen = presence.in_team(team_id)
    # Only the team's agents as they are now: one deactivated, deleted or
    # moved since its poll is not listening here (PR #645 review 7).
    current = {
        u["id"] for u in await OxydeUser.objects.filter(
            id__in=sorted({p.user_id for p in seen}), is_agent=True, is_active=True, agent_team_id=team_id,
        ).values("id").all()
    } if seen else set()
    seen = [p for p in seen if p.user_id in current]
    document_ids = sorted({p.document_id for p in seen if p.document_id})
    documents = {
        d["id"]: d for d in await OxydeDocument.objects.filter(id__in=document_ids, team_id=team_id)
        .values("id", "title").all()
    } if document_ids else {}
    issue_ids = sorted({p.issue_id for p in seen if p.issue_id})
    project_ids = sorted({p.project_id for p in seen if p.project_id})
    issues = {
        i["id"]: i for i in await OxydeIssue.objects.filter(id__in=issue_ids)
        .values("id", "identifier", "title", "project_id").all()
    } if issue_ids else {}
    project_ids = sorted(set(project_ids) | {i["project_id"] for i in issues.values()})
    projects = {
        p["id"]: p for p in await OxydeProject.objects.filter(id__in=project_ids, team_id=team_id)
        .values("id", "key").all()
    } if project_ids else {}
    entries = []
    for p in seen:
        issue = issues.get(p.issue_id) if p.issue_id else None
        # An issue moved to another team's project is not this team's to show.
        if issue and issue["project_id"] not in projects:
            issue = None
        project_id = issue["project_id"] if issue else p.project_id
        project = projects.get(project_id) if project_id else None
        document = documents.get(p.document_id) if p.document_id else None
        kind = ("issue" if p.issue_id else "document" if p.document_id
                else "project" if p.project_id else "team")
        entries.append(PresenceEntry(
            user_id=p.user_id,
            kind=kind,
            document_id=document["id"] if document else None,
            document_title=document["title"] if document else None,
            issue_id=issue["id"] if issue else None,
            issue_identifier=issue["identifier"] if issue else None,
            issue_title=issue["title"] if issue else None,
            project_id=project["id"] if project else None,
            project_key=project["key"] if project else None,
            seen_at=p.seen_at,
        ))
    return TeamPresenceResponse(server_started_at=presence.STARTED_AT, entries=entries)


@router.get("/{team_id}/activity", response_model=list[TeamActivityResponse])
@reads
async def list_team_activity(
    team_id: str,
    current_user: CurrentUser,
    skip: Annotated[int, Query(ge=0, le=MAX_PAGE_NUMBER)] = 0,
    limit: Annotated[int, Query(ge=1, le=500)] = 50,
    action: Annotated[TeamActivityAction | None, Query()] = None,
    before: Annotated[str | None, Query(
        description="The id of a row of this log: only the rows after it, newest first. Pass "
                    "the last row of a page to get the next one; unlike skip, it repeats no "
                    "row when new ones are written between the two reads (CHT-1861).",
    )] = None,
) -> list[TeamActivityResponse]:
    """The team's administrative log, newest first (CHT-1843, CHT-1845).

    Members added, removed (or leaving) and given another role,
    invitations created, cancelled and accepted, and invitation
    verification codes issued. For the team's admins only. The route
    keys on ``team_id`` and never loads the team row, so anyone else
    (a member, an outsider, the caller of a missing team) gets the one
    ``team_hidden()`` 403 (CLAUDE.md, CHT-1842). Paged with
    ``before`` (the last row's id) or ``skip``/``limit``; ``action``
    keeps one kind of row. A ``before`` that names no row of this
    team's log is a 404. Names are resolved at read time, so a deleted
    user's rows keep only the id.
    """
    team_service = TeamService()
    if not await team_service.is_team_admin(team_id, current_user.id):
        raise team_hidden()

    cursor = None
    if before is not None:
        cursor = await OxydeTeamActivity.objects.get_or_none(id=before)
        if cursor is None or cursor.team_id != team_id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Activity not found")
    rows = await team_service.list_activity(
        team_id, action=action, skip=skip, limit=limit, before=cursor,
    )
    user_ids = {uid for r in rows for uid in (r.actor_id, r.target_user_id) if uid}
    names = {
        u["id"]: u["name"]
        for u in await OxydeUser.objects.filter(id__in=sorted(user_ids)).values("id", "name").all()
    } if user_ids else {}
    return [
        TeamActivityResponse(
            id=r.id,
            team_id=r.team_id,
            action=r.action,
            actor_id=r.actor_id,
            actor_name=names.get(r.actor_id),
            target_user_id=r.target_user_id,
            target_user_name=names.get(r.target_user_id),
            invitation_id=r.invitation_id,
            email=r.email,
            role=r.role,
            old_role=r.old_role,
            created_at=r.created_at,
        )
        for r in rows
    ]


# Invitations
@router.post(
    "/{team_id}/invitations",
    response_model=TeamInvitationCreatedResponse,
    status_code=status.HTTP_201_CREATED,
)
@writes("team.manage_members")
async def create_invitation(
    team_id: str,
    invitation_in: TeamInvitationCreate,
    current_user: CurrentUser,
    response: Response,
    _app_session: NotAppSession,
) -> TeamInvitationCreatedResponse:
    """Create a team invitation.

    The answer carries the accept link, once, for the admin to hand over
    themselves (CHT-1794): without SMTP it is the only way it travels,
    and with SMTP the email is only queued, so the admin has it in case
    delivery fails (CHT-1824). ``email_queued`` says which."""
    team_service = TeamService()

    # Admin check first, from the team id alone, like the other invitation
    # routes (CHT-1803): it is a membership query, which a missing team
    # fails the same way, so a non-admin gets the same 403 for an existing
    # team and a missing one, and cannot probe team ids (CHT-1785).
    if not await team_service.is_team_admin(team_id, current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can invite members",
        )
    # Only owners make owners, invitations included (PR #455 review 1):
    # otherwise an admin invites an address they control as owner and,
    # once it is accepted, removes the real owners.
    if invitation_in.role == TeamRole.OWNER and not await _is_team_owner(team_id, current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only owners can invite an owner",
        )

    team = await team_service.get_by_id(team_id)
    if not team:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Team not found",
        )

    # Already a member? Every account at the address, ignoring case: an
    # older database can hold two that differ only in case (left without
    # email_folded by migration 0034), and the address is a member if
    # either account is (CHT-1804).
    user_service = UserService()
    for existing_user in await user_service.find_by_email_ignoring_case(invitation_in.email):
        if await team_service.get_member(team_id, existing_user.id):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="User is already a team member",
            )

    # One live invitation per (team, address) (CHT-1265 review F5): with
    # two, accepting used up both and silently applied whichever role
    # the first claim carried. Cancel the old one to send another; the
    # refusal says so, with the id to cancel, since the usual reason to
    # invite again is that the first email never arrived (CHT-1824).
    pending = await team_service.get_live_invitation(team_id, invitation_in.email)
    if pending:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error_code": "invitation_pending",
                "message": "A pending invitation for this email already exists. "
                           "If it did not reach them, cancel it and invite again for a new link.",
                "invitation_id": pending.id,
            },
        )

    try:
        invitation = await team_service.create_invitation(team, invitation_in, current_user)
    except MembershipChanged:
        raise _membership_changed() from None

    # CHT-1251: the invitation token is otherwise undeliverable without DB
    # access (TeamInvitationResponse deliberately omits it) -- email the
    # accept link. send_invitation_email itself only schedules a
    # fire-and-forget task (never blocks, never raises in normal
    # operation) -- this try/except is the fail-soft backstop for that
    # dispatch call itself, so the invitation create can never 500 on
    # email trouble.
    accept_url = f"{get_settings().app_base_url.rstrip('/')}/invite/{invitation.token}"
    email_service = EmailService()
    dispatched = False
    try:
        email_service.send_invitation_email(
            invitation_in.email,
            team_name=team.name,
            role=invitation_in.role.value,
            invited_by_name=current_user.name,
            accept_url=accept_url,
        )
        dispatched = True
    except Exception:
        logger.exception("Failed to dispatch invitation email for team=%s", team.id)
    # Without SMTP the send above only logs that it skipped.
    email_queued = dispatched and email_service.is_configured()

    # The link goes to the inviting admin, here and only here: never in
    # the list, never logged (CHT-1794). Always, not only without SMTP:
    # the email is sent in the background after this answer, so nothing
    # here knows it arrived, and an admin left with no link when it
    # fails cannot get one (CHT-1824). It grants the admin nothing: they
    # could invite an address of their own. A bearer credential in a
    # body: not to be cached.
    created = TeamInvitationCreatedResponse.model_validate(invitation)
    created.accept_url = accept_url
    created.email_queued = email_queued
    response.headers.update(INVITATION_HEADERS)
    return created


@router.get("/{team_id}/invitations", response_model=list[TeamInvitationResponse])
@reads
async def list_team_invitations(
    team_id: str,
    current_user: CurrentUser,
    skip: SkipParam = 0,
    limit: LimitParam = 1000,
):
    """List pending team invitations."""
    team_service = TeamService()

    if not await team_service.is_team_admin(team_id, current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can view invitations",
        )

    invitations = await team_service.get_team_invitations(team_id)
    return invitations[skip:skip + limit]


def mask_email(email: str) -> str:
    """``alice@example.com`` -> ``a***@example.com``: enough for the
    invite page to say which account to use, without handing the full
    address to whoever holds the link (CHT-1265). A one-character local
    part would be shown whole, so it is masked entirely: ``***@x.com``."""
    local, at, domain = (email or "").partition("@")
    if not at or not local or not domain:
        return "***"
    if len(local) == 1:
        return f"***@{domain}"
    return f"{local[0]}***@{domain}"


INVITATION_GONE = "This invitation is no longer valid"
# Every answer about an invitation, error or not: never stored by a
# cache, never sent on as a Referer.
INVITATION_HEADERS = {"Cache-Control": "no-store", "Referrer-Policy": "no-referrer"}


INVITATION_CODE_STALE = {
    "error_code": "invitation_code_expired",
    "message": "The code a team admin gave you for this invitation has expired, been used up "
               "or been replaced. Ask the admin for a new one.",
}


EMAIL_UNVERIFIED = {
    "error_code": "email_unverified",
    "message": "Verify your email address before accepting an invitation: "
               "run `chaotic auth verify-email`, then accept again.",
}


def _invitation_gone() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_404_NOT_FOUND, detail=INVITATION_GONE, headers=INVITATION_HEADERS,
    )


@router.get("/invitations/{token}", response_model=InvitationPreviewResponse)
@reads
async def preview_invitation(token: str, response: Response) -> InvitationPreviewResponse:
    """The public preview the /invite/<token> page shows (CHT-1265).

    Unauthenticated: the emailed link is opened before anyone signs in.
    It tells the token's holder only what the page needs (team name,
    role, inviter, a masked address, expiry), and answers an unknown,
    expired, accepted, declined or revoked token with the same 404, so
    a lookup cannot tell them apart.

    Threat model: the token is a bearer credential, not only a pointer
    to an inbox. Signup does not verify email ownership. With SMTP
    configured, accepting requires a verified address (CHT-1790), so a
    leaked token alone is not enough; without SMTP nothing can verify
    one, and while the invited address has no account, anyone holding
    the token can sign up as that address and accept. Keep it out of every log,
    Referer and history entry: it is redacted from the request log
    (app.log_redaction), and the /invite/ page is served no-referrer and
    moves it out of the address bar on load.

    Not rate limited here, on purpose (CHT-1369): rate limiting is the
    reverse proxy's job, and an in-process per-address counter behind a
    proxy would see one address for everyone, so one client could lock
    every invitee out. The token's 256 random bits are what make
    guessing hopeless.
    """
    response.headers.update(INVITATION_HEADERS)
    team_service = TeamService()
    invitation = await team_service.get_valid_invitation_by_token(token)
    team = await team_service.get_by_id(invitation.team_id) if invitation else None
    if invitation is None or team is None:
        raise _invitation_gone()
    inviter = (
        await UserService().get_by_id(invitation.invited_by_id)
        if invitation.invited_by_id else None
    )
    return InvitationPreviewResponse(
        team_name=team.name,
        role=invitation.role,
        invited_by_name=inviter.name if inviter else None,
        email_hint=mask_email(invitation.email),
        expires_at=invitation.expires_at,
    )


@router.post("/invitations/{token}/accept", response_model=TeamMemberResponse)
@writes("team.join", "account.manage")
async def accept_invitation(
    token: str, current_user: CurrentUser, _app_session: NotAppSession, body: InvitationAccept | None = None,
):
    """Accept a team invitation.

    An account whose address is not verified (with SMTP configured) may
    send ``{"code": ...}``: the code a team admin issued for this
    invitation (CHT-1828), which lets it past the gate for this
    invitation only and leaves the address unverified, or else a mailed
    verification code, which verifies the address as
    ``/auth/email-verification/confirm`` does. A wrong one gets 400
    ``invalid_verification_code``.

    An unknown, expired, accepted, declined or revoked invitation gets
    the preview's one 404, checked before the email match, so whatever
    account asks, the answer does not tell those states apart (CHT-1265
    review F10). Before CHT-1788 a used token could be accepted again
    and added a second membership row.

    An owner invitation is refused with 403 to an account that is not a
    person with an active account (the invitation stays pending), and
    when its sender is no longer an owner of the team; that refusal
    also voids it (CHT-1868), so the link then gets the 404 and the
    address can be invited again.
    An admin invitation is refused, and voided, the same way when its
    sender is no longer an active admin or owner (CHT-2374).

    A join that moves an @handle (the newcomer's name shares it) writes
    an inbox entry to whoever lost it (an agent's owner too), and to the
    newcomer (CHT-1778).
    """
    await authorize("team.join")
    team_service = TeamService()
    invitation = await team_service.get_valid_invitation_by_token(token)

    if invitation is None:
        raise _invitation_gone()

    # CHT-1790: signup takes any address on trust, so with SMTP configured
    # the account must have proved it receives mail at its address. Checked
    # before the email match, so an unverified account gets this same
    # answer whichever address it has and cannot use the mismatch 403 to
    # guess the invitee's. Without SMTP nothing can verify an address and
    # the invitation link (handed over by hand) is the only delivery path,
    # so the token itself stays the credential, as before.
    if EmailService().is_configured() and current_user.email_verified_at is None:
        code = body.code if body else None
        if not code:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN, detail=dict(EMAIL_UNVERIFIED), headers=INVITATION_HEADERS,
            )
        verification = EmailVerificationService()
        # The admin's code vouches for this invitation and this account
        # only; nothing about the address is recorded (PR #446 review 1).
        # While one is live, only it is checked, so a wrong try costs one
        # of its attempts and never counts against the address's daily
        # failure cap; with none, the code can only be a mailed one.
        redeemed = await verification.redeem_for_invitation(current_user, invitation.id, code)
        if redeemed == "wrong":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"error_code": "invalid_verification_code", "message": INVALID_CODE_MESSAGE},
                headers=INVITATION_HEADERS,
            )
        if redeemed == "stale":
            # Not tried as a mailed code: that would spend a mailed code's
            # attempt on what is almost surely the admin's old code.
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=dict(INVITATION_CODE_STALE),
                headers=INVITATION_HEADERS,
            )
        if redeemed == "none":
            await authorize("account.manage")  # it verifies the account's address
            try:
                await verification.confirm(current_user, code)
            except VerificationRefused as refused:
                raise HTTPException(
                    status_code=refused.status_code, detail=refused.detail(), headers=INVITATION_HEADERS,
                ) from refused

    # Ignoring case (CHT-1789): an address's case is not part of whose it is.
    if not same_email(invitation.email, current_user.email):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invitation is for a different email",
            headers=INVITATION_HEADERS,
        )

    from app.db.transactions import atomic
    from app.services.handle_changes import HandleWatch, take_writer_lock

    # Joining can move @handles; whoever loses one is told (CHT-1778).
    # The writer lock first, so the snapshots bracket this join alone.
    refused = None
    async with atomic():
        await take_writer_lock()
        watch = await HandleWatch.start([await team_service.get_by_id(invitation.team_id)])
        try:
            member = await team_service.accept_invitation(invitation, current_user)
        except InvitationRefused as e:
            # Caught inside: the invitation it voided must commit.
            refused, member = e, None
        if member is not None:
            await watch.finish(subject=current_user, actor=current_user)
    if refused is not None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail=refused.message, headers=INVITATION_HEADERS,
        ) from None
    if member is None:
        # Accepted, declined or revoked by someone else meanwhile.
        raise _invitation_gone()
    return TeamMemberResponse(
        id=member.id,
        user_id=member.user_id,
        team_id=member.team_id,
        role=member.role,
        joined_at=member.joined_at,
    )


@router.delete(
    "/{team_id}/invitations/{invitation_id}", status_code=status.HTTP_204_NO_CONTENT
)
@writes("team.manage_members")
async def delete_invitation(
    team_id: str, invitation_id: str, current_user: CurrentUser
):
    """Delete a team invitation."""
    team_service = TeamService()

    if not await team_service.is_team_admin(team_id, current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can delete invitations",
        )

    invitations = await team_service.get_team_invitations(team_id)
    invitation = next((i for i in invitations if i.id == invitation_id), None)

    if not invitation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invitation not found",
        )

    if not await team_service.delete_invitation(invitation, actor_id=current_user.id):
        # Accepted or cancelled since it was read.
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invitation not found",
        )


ISSUE_CODE_INSTRUCTIONS = (
    "Send this code only through a channel you already trust for the invitee, never to "
    "whoever asked you for it: a person who signed up with the invitee's address from a "
    "leaked link can ask too, and chooses the name shown here. A signup shortly after you "
    "sent the link fits both the invitee and someone who saw the link: confirm with the "
    "invitee directly. One that predates the invitation was not made from the link, but "
    "check that the invitee recognises it. The code lets this account accept this "
    "invitation only (it verifies nothing else), works only from a session signed in as "
    "this account, and expires in 15 minutes."
)

NOT_WAITING = {
    "error_code": "no_verification_requested",
    "message": "No unverified account with the invited address has asked for a verification code "
               "since this invitation was created (within the last 24 hours). Ask the invitee to "
               "sign up and request one (on the invitation page, or with `chaotic auth "
               "verify-email`); if it doesn't arrive, issue the code then. An invitee whose "
               "address is already verified can accept without one.",
}


@router.post(
    "/{team_id}/invitations/{invitation_id}/verification-code",
    response_model=InvitationVerificationCodeResponse,
    status_code=status.HTTP_201_CREATED,
)
@writes("team.manage_members")
async def issue_invitation_verification_code(
    team_id: str,
    invitation_id: str,
    current_user: CurrentUser,
    response: Response,
    _app_session: NotAppSession,
) -> InvitationVerificationCodeResponse:
    """Give a team admin a code that lets the invitee accept this one
    invitation without a verified address (CHT-1828).

    With SMTP configured, accepting an invitation needs a verified
    address (CHT-1790). When the relay fails, the mailed code fails too,
    and the invitee is stuck. The admin hands this code over instead,
    and the invitee passes it when accepting
    (``POST /api/teams/invitations/{token}/accept`` with ``{"code": ...}``).

    It vouches for (this invitation, this account) and nothing more: it
    never sets ``email_verified_at`` (PR #446 review 1). Anyone can be
    the admin of a team of their own, so a server-wide verification
    issued by an admin would let anyone verify an address they don't
    own and then accept another team's leaked link. Entry to the admin's
    own team they could grant anyway. Details:
    ``EmailVerificationService.issue_for_invitation``.

    Refusals, in order, so the action tells nobody more than the
    invitation already does: 403 for a non-admin (from the team id
    alone, like every invitation route); the delete route's 404 for an
    invitation that is not this team's, pending and unexpired; 409
    ``email_verification_unavailable`` without SMTP, before any lookup
    of the address; then one 409 ``no_verification_requested`` for every
    address with no account that is active, a person's, unverified and
    asked for a mailed code itself in the last day (the stuck invitee
    has). A missing account, a passive one and a verified one get that
    same answer, after the same queries, so neither existence nor
    verification is told (review 5, 6). Then 409 ``ambiguous_account``
    on an old database with two accounts differing in case, and 429
    past ``INVITATION_ISSUE_LIMIT`` codes a day for this team and
    address (cancelling and inviting again does not reset it).

    The answer names the account (name, email, signup time, whether it
    is in any team) and when the invitation was created, so the admin
    can judge whether it is the invitee's. The issue is recorded in the
    team's activity log (VERIFICATION_CODE_ISSUED: who, for which
    account and invitation), never the code.
    """
    team_service = TeamService()
    if not await team_service.is_team_admin(team_id, current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can issue verification codes",
        )

    invitation = next(
        (i for i in await team_service.get_team_invitations(team_id) if i.id == invitation_id),
        None,
    )
    if invitation is None or ensure_utc(invitation.expires_at) < datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invitation not found",
        )

    verification = EmailVerificationService()
    if not verification.email.is_configured():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=CODE_NOT_NEEDED.detail())

    # People only: an agent account has no mailbox and cannot accept.
    # And only an unverified account that asked for a mailed code itself
    # since this invitation was created, which is what a stuck invitee
    # has done: anyone can make a team and
    # invite any address, so without this the answer would describe any
    # account (PR #446 self-review F1). With no account, the same query
    # runs for nobody, so both paths do the same work (review 6).
    accounts = [
        u for u in await UserService().find_by_email_ignoring_case(invitation.email)
        if not u.is_agent and u.is_active
    ]
    eligible = []
    for account in accounts or [None]:
        asked = await verification.asked_recently(
            account.id if account else "", invitation.email, invitation.created_at,
        )
        if account is not None and asked and account.email_verified_at is None:
            eligible.append(account)
    if not eligible:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=dict(NOT_WAITING))
    if len(eligible) > 1:
        # Only on a database older than case-insensitive signup (CHT-1790):
        # which one is the invitee's is for the operator to sort out.
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error_code": "ambiguous_account",
                "message": "More than one account has the invited address (differing only in "
                           "case). Ask the server's operator to remove the one that is not the invitee's.",
            },
        )
    account = eligible[0]

    # The code and its row in the team's log commit together (CHT-1845).
    async with atomic():
        try:
            code, row = await verification.issue_for_invitation(account, invitation.id, team_id, invitation.email)
        except VerificationRefused as refused:
            raise HTTPException(
                status_code=refused.status_code, detail=refused.detail(), headers=refused.headers,
            ) from refused
        await team_service.record_activity(
            team_id, TeamActivityAction.VERIFICATION_CODE_ISSUED, actor_id=current_user.id,
            target_user_id=account.id, invitation_id=invitation.id, email=invitation.email,
        )

    in_a_team = await OxydeTeamMember.objects.filter(user_id=account.id).first() is not None
    # A credential in a body: not to be cached.
    response.headers.update(INVITATION_HEADERS)
    return InvitationVerificationCodeResponse(
        code=code,
        expires_at=row.expires_at,
        invitation_created_at=invitation.created_at,
        account=InvitationCodeAccount(
            name=account.name,
            email=account.email,
            created_at=account.created_at,
            member_of_any_team=in_a_team,
        ),
        instructions=ISSUE_CODE_INSTRUCTIONS,
    )
