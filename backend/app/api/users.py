"""User API routes."""
from collections.abc import AsyncIterator

from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Request, status
from app.auth.access import reads, writes
from app.api.deps import CurrentUser, NotAppSession, body_of
from app.enums import AgentKind
from app.schemas.pace import PaceList, PaceSet
from app.schemas.quota import QuotaReport, QuotaStatus
from app.schemas.user import ProfileUpdated, UserLookupResponse, UserUpdate, UserResponse
from app.services.pace_service import PaceService
from app.services.quota_service import QuotaService
from app.services.user_service import SoleOwnerDeletionRefused, UserDeletionRefusedError, UserService
from app.api.visibility import visible_project, visible_user

router = APIRouter()


@router.get("/{user_id}", response_model=UserLookupResponse)
@reads
async def get_user(user_id: str, current_user: CurrentUser) -> UserLookupResponse:
    """Get user by ID."""
    # Yourself, or someone a team directory you are in lists (CHT-1841);
    # anyone else answers like a missing user (CHT-1785).
    user = await visible_user(current_user, user_id)

    response = UserLookupResponse.model_validate(user)
    response.parent_user_name, response.registered_by_name = await UserService().related_names(user)
    if user.is_agent:
        from app.api.agents import sees_external_ref

        if not await sees_external_ref(current_user, user):
            response.external_ref = None
            # A session identity's address was made from its external_ref
            # until CHT-1864 (migration 0039 rewrote those), so it still
            # hides with it, as in the activity feeds (shown_emails). Any
            # other agent's address (agent-<uuid>@agent.local) carries nothing.
            if user.kind == AgentKind.SESSION:
                response.email = None
    return response


@router.patch("/me", response_model=ProfileUpdated)
@writes("identity.update_profile")
async def update_me(user_in: UserUpdate, current_user: CurrentUser, _app_session: NotAppSession) -> ProfileUpdated:
    """Update your own name, avatar and profile (bio, pronouns, tagline;
    CHT-1979). Every member may, people and agents alike. An agent's own
    name is held to the same rules as on PATCH /agents/{own id}: not
    blank, not a person's or another agent's name in its team. A
    person's new name may not be the name or @handle of an active agent
    in any team they are in (409 ``name_matches_agent``, CHT-1989).

    `warnings` says when the new name moved an @handle in a team you are
    in (CHT-1778): an agent's, which now falls back to another handle
    (its owner and the agent get an inbox entry too), or your own, when
    your most readable handle reaches someone else."""
    from app.db.transactions import atomic
    from app.services.handle_changes import HandleWatch, take_writer_lock

    if current_user.is_agent and user_in.name is not None:
        from app.api.agents import check_own_agent_name

        user_in.name = await check_own_agent_name(current_user, user_in.name)
    old_name = current_user.name
    renamed = user_in.name is not None and user_in.name != old_name
    user_service = UserService()
    if not renamed:
        user = await user_service.update(current_user, user_in)
        return ProfileUpdated(**UserResponse.model_validate(user).model_dump())
    # The writer lock first, so no other write lands between the
    # snapshots and is reported as this rename's doing (CHT-1778). The
    # naming rules run under it too, as the agent side's do (agent
    # create and rename), so neither side's write lands between the
    # other's check and write; and against the row as it is now, not as
    # it was loaded before the lock (CHT-1989 review).
    async with atomic():
        await take_writer_lock()
        await current_user.refresh()
        old_name = current_user.name
        if current_user.is_agent:
            from app.api.agents import check_own_agent_name

            await check_own_agent_name(current_user, user_in.name)
        else:
            from app.api.agents import check_person_name

            await check_person_name(current_user, user_in.name)
        watch = await HandleWatch.for_user(current_user)
        user = await user_service.update(current_user, user_in)
        warnings = await watch.finish(subject=user, actor=user, old_name=old_name, new_name=user.name)
    return ProfileUpdated(**UserResponse.model_validate(user).model_dump(), warnings=warnings)


@router.get("/me/quota", response_model=QuotaStatus)
@reads
async def get_my_quota(
    current_user: CurrentUser,
    project_id: Annotated[str | None, Query(description="The project work is about to start in.")] = None,
) -> QuotaStatus:
    """How your weekly AI quota stands, from the readings you and your
    agents reported (CHT-2371). An agent gets its owner's: the quota is
    the person's account's. `line` starts with the pace the person asked
    for, if any (CHT-2372): the one that counts for `project_id`, or
    without it every one that counts somewhere. It is null with neither a
    pace nor a reading in the last two weeks."""
    if project_id is not None:
        await visible_project(current_user, project_id)
    return await QuotaService().status(current_user, project_id=project_id)


@router.post("/me/quota", response_model=QuotaStatus)
@writes("quota.report")
async def report_my_quota(reading: QuotaReport, current_user: CurrentUser) -> QuotaStatus:
    """Report how much of the week's quota is used now, and get how it
    stands. An agent reports for its owner."""
    return await QuotaService().report(current_user, reading)


@router.get("/me/pace", response_model=PaceList)
@reads
async def get_my_pace(current_user: CurrentUser) -> PaceList:
    """How fast you asked for work to go, in your own words (CHT-2372).
    Only you and your agents see it; an agent gets its owner's, for the
    projects it can see. One that has ended is gone."""
    return PaceList(paces=await PaceService().current(current_user))


@router.put("/me/pace", response_model=PaceList)
@writes("pace.set")
async def set_my_pace(pace: PaceSet, current_user: CurrentUser) -> PaceList:
    """Say how fast you want work to go, for one project or for
    everything, until a time. Replaces what you last said about the same.
    Whoever of your agents picks up a ticket there reads it; it blocks
    nothing, and nothing measures it. An agent passes on its owner's
    words."""
    project = await visible_project(current_user, pace.project_id) if pace.project_id is not None else None
    return await PaceService().set(current_user, pace, project)


@router.delete("/me/pace", response_model=PaceList)
@writes("pace.set")
async def clear_my_pace(
    current_user: CurrentUser,
    project_id: Annotated[str | None, Query(description="Left out: the one for everything.")] = None,
) -> PaceList:
    """Take back what you said about one project's pace, or about
    everything's. Fine when there is none."""
    project = await visible_project(current_user, project_id) if project_id is not None else None
    return await PaceService().clear(current_user, project)


@router.put("/me/avatar", response_model=UserResponse)
@writes("identity.update_profile")
async def upload_my_avatar(
    request: Request, current_user: CurrentUser, _app_session: NotAppSession,
) -> UserResponse:
    """Upload your own profile picture (CHT-1992): the raw image as the
    request body (PNG, JPEG, WebP or GIF, at most 256 KB), recognised by
    its bytes. Replaces any earlier upload and points your avatar_url at
    ``/api/avatars/{sha256}``. Every member may, people and agents alike,
    a registered identity with its own key included (CHT-2045)."""
    return await set_my_avatar(current_user, body_of(request))


@writes("identity.update_profile")
async def set_my_avatar(current_user, chunks: AsyncIterator[bytes]) -> UserResponse:
    """What ``upload_my_avatar`` does with the body, for a caller that has
    the bytes some other way: the in-process MCP server's
    ``profile_update`` (CHT-2045). The caller refuses an app session."""
    from app.api.avatars import store_avatar

    await store_avatar(current_user, chunks)
    return UserResponse.model_validate(current_user)


@router.delete("/me/avatar", response_model=UserResponse)
@writes("identity.update_profile")
async def delete_my_avatar(current_user: CurrentUser, _app_session: NotAppSession) -> UserResponse:
    """Remove your uploaded profile picture (CHT-1992). Your avatar_url is
    cleared if it pointed at the upload; an emoji or URL stays."""
    from app.services.avatar_service import AvatarService

    return UserResponse.model_validate(await AvatarService().clear(current_user))


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
@writes("account.manage")
async def delete_me(current_user: CurrentUser, _app_session: NotAppSession):
    """Delete the current user and their agents. An agent that authored
    work, or that they inherited, passes to its team's first owner instead
    (CHT-2353). Refused (409) when the user authored anything, or a non-agent row
    names the user as its parent (CHT-1467), or the user is a team's only
    owner (CHT-1865): transfer ownership or delete the team first."""
    if current_user.is_agent:
        # An agent is deleted by its owner or a team admin, through the
        # agent route and its guard; its own API key is not enough.
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Agents cannot delete themselves; the owner deletes an agent with `chaotic agent delete`",
        )
    from app.services.handle_changes import sweep_team
    from app.services.team_service import TeamService

    user_service = UserService()
    # Their agents are in these teams too: an agent's team is one its
    # owner is a member of.
    team_ids = [t.id for t in await TeamService().get_user_teams(current_user.id)]
    try:
        await user_service.delete(current_user)
    except (UserDeletionRefusedError, SoleOwnerDeletionRefused) as refused:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(refused)) from refused
    # The handles they and their agents held are free again (CHT-1778).
    for team_id in team_ids:
        await sweep_team(team_id)
