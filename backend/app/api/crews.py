"""Crews: people and agents called together by one name (CHT-2625)."""
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, HTTPException, status

from app.api.deps import CurrentUser, can_access_document
from app.api.visibility import not_found, visible_document, visible_team
from app.auth.access import reads, writes
from app.auth.authorize import authorize
from app.auth.reach import confined_project_id
from app.schemas.crew import CrewCreate, CrewResponse, CrewUpdate, CrewWork
from app.services import crew_service, crew_work
from app.websocket import broadcast_crew_event

router = APIRouter()


async def _shown(user, crews) -> list[CrewResponse]:
    """A page the caller cannot see is left out, its title with it."""
    seen = [d for d in await crew_service.pages(crews) if await can_access_document(user, d)]
    return await crew_service.show_all(crews, seen)


async def _visible_crew(user, team_id: str, name: str):
    await visible_team(user, team_id)
    crew = await crew_service.named(team_id, name)
    if crew is None:
        raise not_found("Crew not found")
    return crew


async def _tell(crew, event: str) -> None:
    """Only which crew: who may see its page differs, so whoever hears asks."""
    await broadcast_crew_event(crew.team_id, event, {"id": crew.id}, project_id=None)


async def _check_page(user, team_id: str, page_id: str | None) -> None:
    if page_id is not None and (await visible_document(user, page_id)).team_id != team_id:
        raise not_found("Document not found")


def _refused(e: crew_service.CrewRefused) -> HTTPException:
    taken = isinstance(e, crew_service.CrewNameTaken)
    return HTTPException(status.HTTP_409_CONFLICT if taken else status.HTTP_400_BAD_REQUEST, str(e))


@router.get("/{team_id}/crews", response_model=list[CrewResponse])
@reads
async def list_crews(team_id: str, current_user: CurrentUser) -> list[CrewResponse]:
    """The team's crews, by name, and who is in each."""
    await visible_team(current_user, team_id)
    return await _shown(current_user, await crew_service.in_team(team_id))


@router.post("/{team_id}/crews", response_model=CrewResponse, status_code=status.HTTP_201_CREATED)
@writes("crew.set")
async def create_crew(team_id: str, crew_in: CrewCreate, current_user: CurrentUser) -> CrewResponse:
    """Name a crew. Being in one allows nobody anything."""
    await visible_team(current_user, team_id)
    await authorize("crew.set")
    await _check_page(current_user, team_id, crew_in.page_id)
    try:
        crew = await crew_service.create(team_id, crew_in)
    except crew_service.CrewRefused as e:
        raise _refused(e) from e
    await _tell(crew, "created")
    return (await _shown(current_user, [crew]))[0]


@router.get("/{team_id}/crews/{name}", response_model=CrewResponse)
@reads
async def get_crew(team_id: str, name: str, current_user: CurrentUser) -> CrewResponse:
    """A crew, by its name."""
    return (await _shown(current_user, [await _visible_crew(current_user, team_id, name)]))[0]


@router.get("/{team_id}/crews/{name}/work", response_model=CrewWork)
@reads
async def get_crew_work(
    team_id: str, name: str, current_user: CurrentUser, since: datetime | None = None,
) -> CrewWork:
    """What a crew has in progress and what it finished, by who did it.
    Finished means since ``since`` (eight weeks ago if not given), or for a
    goal that is still open. Only tickets the caller can see."""
    crew = await _visible_crew(current_user, team_id, name)
    since = since or datetime.now(timezone.utc) - timedelta(weeks=8)
    try:
        return await crew_work.of_crew(crew, since, confined_project_id(current_user))
    except OverflowError as e:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "since is out of range") from e


@router.patch("/{team_id}/crews/{name}", response_model=CrewResponse)
@writes("crew.set")
async def update_crew(team_id: str, name: str, change: CrewUpdate, current_user: CurrentUser) -> CrewResponse:
    """Change who is in a crew, its page or its name. Anyone on the team
    can, in it or not; only its page takes someone who can see the page."""
    crew = await _visible_crew(current_user, team_id, name)
    await authorize("crew.set")
    # On purpose, this says that there is a page, where reading the crew says
    # nothing: better than letting somebody clear one they never saw.
    if "page_id" in change.model_fields_set and any(
        [not await can_access_document(current_user, d) for d in await crew_service.pages([crew])]
    ):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This crew's page is one you cannot see, so you cannot change it.")
    await _check_page(current_user, team_id, change.page_id)
    try:
        changed = await crew_service.change(crew, change)
    except crew_service.CrewRefused as e:
        raise _refused(e) from e
    if changed is None:
        raise not_found("Crew not found")
    await _tell(changed, "updated")
    return (await _shown(current_user, [changed]))[0]


@router.delete("/{team_id}/crews/{name}", status_code=status.HTTP_204_NO_CONTENT)
@writes("crew.set")
async def disband_crew(team_id: str, name: str, current_user: CurrentUser) -> None:
    """Forget the list. Everyone on it stays, and so does their page. An
    agent cannot: a crew is the team's to keep."""
    crew = await _visible_crew(current_user, team_id, name)
    if current_user.is_agent:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Agents cannot disband a crew. Ask a person.")
    await authorize("crew.set")
    await crew_service.disband(crew)
    await _tell(crew, "deleted")
