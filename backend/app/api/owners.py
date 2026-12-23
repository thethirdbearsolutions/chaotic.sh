"""Who looks after what in a project (CHT-2454)."""
from fastapi import APIRouter, status

from app.api.deps import CurrentUser, is_eligible_project_member
from app.api.visibility import not_found, visible_project, visible_user
from app.auth.access import reads, writes
from app.schemas.owner import ProjectOwnerResponse, ProjectOwnerUpdate
from app.services.owner_service import OwnerService
from app.services.user_service import UserService

router = APIRouter()
user_router = APIRouter()


@router.get("/{project_id}/owners", response_model=list[ProjectOwnerResponse])
@reads
async def list_owners(project_id: str, current_user: CurrentUser) -> list[ProjectOwnerResponse]:
    """Everyone who looks after a part of the project: the rule they decide,
    the paths they build and the paths they review. The server keeps the
    paths as text and does not know which files a repository has."""
    return await OwnerService().in_project(await visible_project(current_user, project_id))


@router.patch("/{project_id}/owners/{user_id}", response_model=ProjectOwnerResponse)
@writes("owner.set")
async def set_owner(
    project_id: str, user_id: str, change: ProjectOwnerUpdate, current_user: CurrentUser,
) -> ProjectOwnerResponse:
    """Say what a person or an agent looks after, or change it: their
    part is made if they have none, which answers 200 too. They must be able to work in the
    project. It refuses nobody else's changes to those files."""
    project = await visible_project(current_user, project_id)
    service = OwnerService()
    # Someone who has a part keeps it when they leave, so it can still be changed.
    if not await service.has_part(project.id, user_id) and not await is_eligible_project_member(
        await UserService().get_by_id(user_id), project.team_id, project.id,
    ):
        raise not_found("User not found")
    return await service.set(current_user, project, user_id, change)


@router.delete("/{project_id}/owners/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
@writes("owner.set")
async def clear_owner(project_id: str, user_id: str, current_user: CurrentUser) -> None:
    """They look after nothing in the project any more."""
    project = await visible_project(current_user, project_id)
    if not await OwnerService().clear(project, user_id):
        raise not_found("Owner not found")


@user_router.get("/{user_id}/looks-after", response_model=list[ProjectOwnerResponse])
@reads
async def looks_after(user_id: str, current_user: CurrentUser) -> list[ProjectOwnerResponse]:
    """What a person or an agent looks after, in every project you can see."""
    await visible_user(current_user, user_id)
    return await OwnerService().of(user_id, current_user)
