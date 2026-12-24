"""Rooms: conversations others can find and walk into (CHT-2628)."""
from fastapi import APIRouter, HTTPException, status

from app.api.deps import CurrentUser, can_access_document
from app.api.documents import build_document_response
from app.api.idempotency import IdempotentRoute, idempotent
from app.api.paging import LimitParam, SkipParam
from app.api.visibility import not_found, visible_document, visible_project
from app.auth.access import reads, writes
from app.auth.authorize import authorize
from app.schemas.room import RoomEnd, RoomOpen, RoomResponse
from app.services import room_service
from app.services.principals import fill_principals
from app.websocket import broadcast_document_event

# Idempotency-Key (CHT-2548): the @idempotent routes.
router = APIRouter(route_class=IdempotentRoute)
project_router = APIRouter(route_class=IdempotentRoute)


async def _visible_room(user, room_id: str):
    """The room's document. One the caller cannot see, and a document that
    is no room, answer like a missing one."""
    document = await visible_document(user, room_id, detail="Room not found")
    if not await room_service.is_room(document.id):
        raise not_found("Room not found")
    return document


@project_router.get("/{project_id}/rooms", response_model=list[RoomResponse])
@reads
async def list_rooms(
    project_id: str, current_user: CurrentUser, ended: bool = False, skip: SkipParam = 0, limit: LimitParam = 50,
) -> list[RoomResponse]:
    """The project's open rooms, newest first; with `ended`, those that
    have ended instead."""
    project = await visible_project(current_user, project_id)
    return await room_service.in_project(project.id, ended=ended, skip=skip, limit=limit)


@project_router.post("/{project_id}/rooms", response_model=RoomResponse, status_code=status.HTTP_201_CREATED)
@writes("doc.create")
@idempotent
async def open_room(project_id: str, room_in: RoomOpen, current_user: CurrentUser) -> RoomResponse:
    """Open a room in the project, and call whoever is wanted: a line in
    each one's inbox. If one of them cannot be reached, no room is opened."""
    project = await visible_project(current_user, project_id)
    await authorize("doc.create", project_id=project.id)
    try:
        document = await room_service.open_room(current_user, project, room_in)
    except room_service.NobodyCalled as e:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(e)) from e
    shown = await fill_principals(build_document_response(document))
    await broadcast_document_event(
        document.team_id, "created", shown.model_dump(mode="json"), project_id=document.project_id)
    return await room_service.show(document)


@router.get("", response_model=list[RoomResponse])
@reads
async def my_rooms(current_user: CurrentUser) -> list[RoomResponse]:
    """The open rooms the caller is in now, in every project."""
    rooms = await room_service.where(current_user.id)
    return await room_service.show_all([d for d in rooms if await can_access_document(current_user, d)])


@router.get("/{room_id}", response_model=RoomResponse)
@reads
async def get_room(room_id: str, current_user: CurrentUser) -> RoomResponse:
    """A room and who is in it. What was said in it is
    `GET /documents/{room_id}/comments`."""
    return await room_service.show(await _visible_room(current_user, room_id))


@router.post("/{room_id}/join", response_model=RoomResponse)
@writes("doc.comment")
async def join_room(room_id: str, current_user: CurrentUser) -> RoomResponse:
    """Come into the room, called or not. Joining again changes nothing;
    a room that has ended answers 409."""
    document = await _visible_room(current_user, room_id)
    await authorize("doc.comment", document)
    try:
        await room_service.join(document, current_user)
    except room_service.RoomEnded as e:
        raise HTTPException(status.HTTP_409_CONFLICT, str(e)) from e
    return await room_service.show(document)


@router.post("/{room_id}/leave", response_model=RoomResponse)
@writes("doc.comment")
async def leave_room(room_id: str, current_user: CurrentUser) -> RoomResponse:
    """Leave the room. It stays open for the others."""
    document = await _visible_room(current_user, room_id)
    await authorize("doc.comment", document)
    await room_service.leave(document, current_user)
    return await room_service.show(document)


@router.post("/{room_id}/end", response_model=RoomResponse)
@writes("doc.comment")
async def end_room(room_id: str, end_in: RoomEnd, current_user: CurrentUser) -> RoomResponse:
    """End the room for everyone, saying what was settled. Anyone who can
    talk in it can end it, except the room of a sprint's limbo, which ends
    when the next sprint opens (409, as for one that has ended)."""
    document = await _visible_room(current_user, room_id)
    await authorize("doc.comment", document)
    try:
        await room_service.end(document, current_user, end_in.outcome)
    except (room_service.RoomEnded, room_service.RoomEndsWithLimbo) as e:
        raise HTTPException(status.HTTP_409_CONFLICT, str(e)) from e
    return await room_service.show(document)
