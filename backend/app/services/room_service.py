"""Rooms: conversations that others can find and walk into (CHT-2628).

Two sessions that only need each other can message each other. A room is
for when a third might need to hear it. It has a reason, the people wanted
and an end, and is open to whoever can see its project.

A room is a document with a row in ``rooms``, under the document's id. The
document's comments are what is said in it, so its chat page, @mentions
and `chaotic await doc` work as they do on any document, and only what a
document lacks is here: who is wanted, who is in it, and how it ended.

A project may have a sprint's limbo open one (``limbo_room``, CHT-2629).
The sprint opens it and ends it (``app.services.sprint_rotation``), so
nobody ends that one by hand. How a room is run is for those in it.
"""
import logging
from datetime import datetime, timezone

from chaotic_mcp_tools.limbo import who_may_answer
from oxyde import execute_raw

from app import websocket
from app.db.transactions import atomic, on_commit
from app.oxyde_models.document import OxydeDocument
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.room import OxydeRoom, OxydeRoomPerson
from app.oxyde_models.sprint import OxydeSprint
from app.schemas.document import DocumentCommentCreate, DocumentCreate
from app.schemas.room import RoomOpen, RoomPerson, RoomResponse
from app.services.document_service import DocumentService, comment_response
from app.services.notices import CalledToRoom, tell
from app.services.principals import fill_principals
from app.utils import ensure_utc

logger = logging.getLogger(__name__)

ICON = "🚪"


class NobodyCalled(ValueError):
    """Somebody wanted cannot be reached, so the room was not opened."""


class RoomEnded(ValueError):
    """The room has ended."""


class RoomEndsWithLimbo(ValueError):
    """A limbo's room is ended by its sprint."""


# -- reading ----------------------------------------------------------------

async def is_room(document_id: str) -> bool:
    return await OxydeRoom.objects.filter(document_id=document_id).exists()


async def show(document: OxydeDocument) -> RoomResponse | None:
    """The room ``document`` is, or None."""
    return next(iter(await show_all([document])), None)


async def in_project(project_id: str, *, ended: bool, skip: int, limit: int) -> list[RoomResponse]:
    """The project's rooms, newest first: those open, or those that ended."""
    # raw: a sort by the document's own column, across the join
    rows = await execute_raw(
        "SELECT d.id FROM rooms r JOIN documents d ON d.id = r.document_id "
        f"WHERE d.project_id = ? AND r.ended_at IS {'NOT ' if ended else ''}NULL "
        "ORDER BY d.created_at DESC, d.id LIMIT ? OFFSET ?",
        [project_id, limit, skip],
    )
    if not rows:
        return []
    documents = {d.id: d for d in await OxydeDocument.objects.filter(id__in=[r["id"] for r in rows]).all()}
    return await show_all([documents[r["id"]] for r in rows if r["id"] in documents])


async def where(user_id: str) -> list[OxydeDocument]:
    """The open rooms somebody is in, newest first. Whether they can still
    see each is the caller's to ask."""
    # raw: a join of two tables with no relation between them
    rows = await execute_raw(
        "SELECT r.document_id AS id FROM room_people p JOIN rooms r ON r.document_id = p.room_id "
        "WHERE p.user_id = ? AND p.joined_at IS NOT NULL AND p.left_at IS NULL AND r.ended_at IS NULL",
        [user_id],
    )
    return await OxydeDocument.objects.filter(id__in=[r["id"] for r in rows]).order_by("-created_at").all() if rows else []


async def of_limbo(sprint_id: str | None) -> str | None:
    """The id of the open room where the sprint's limbo is being settled.
    Never raises: a refusal is one with or without it."""
    try:
        return await _of_limbo(sprint_id)
    except Exception:
        logger.exception("could not look for the room of the limbo of sprint %s", sprint_id)
        return None


async def _of_limbo(sprint_id: str | None) -> str | None:
    room = await OxydeRoom.objects.get_or_none(sprint_id=sprint_id, ended_at=None) if sprint_id else None
    if room is None:
        return None
    # Moved to another project, it is out of reach of some whom it is for.
    sprint = await OxydeSprint.objects.get(id=sprint_id)
    here = await OxydeDocument.objects.filter(id=room.document_id, project_id=sprint.project_id).exists()
    return room.document_id if here else None


async def show_all(documents: list[OxydeDocument]) -> list[RoomResponse]:
    """The rooms among ``documents``, in that order."""
    if not documents:
        return []
    ids = [d.id for d in documents]
    rooms = {r.document_id: r for r in await OxydeRoom.objects.filter(document_id__in=ids).all()}
    people: dict[str, list[RoomPerson]] = {}
    for p in await OxydeRoomPerson.objects.filter(room_id__in=ids).order_by("joined_at", "id").all():
        people.setdefault(p.room_id, []).append(RoomPerson(
            user_id=p.user_id, wanted=p.wanted, joined_at=p.joined_at,
            here=p.joined_at is not None and p.left_at is None,
        ))
    marks = ",".join("?" for _ in ids)
    # raw: two aggregates, grouped by a plain id column
    counted = await execute_raw(
        "SELECT document_id, COUNT(*) AS n, MAX(created_at) AS last FROM document_comments "
        f"WHERE document_id IN ({marks}) GROUP BY document_id", ids,
    )
    said = {r["document_id"]: r for r in counted}
    found = [
        RoomResponse(
            id=d.id, team_id=d.team_id, project_id=d.project_id, reason=d.title, about=d.content, sprint_id=room.sprint_id,
            opened_by_id=d.author_id, opened_at=ensure_utc(d.created_at), ended_at=room.ended_at,
            ended_by_id=room.ended_by_id, outcome=room.outcome, people=people.get(d.id, []),
            said=said[d.id]["n"] if d.id in said else 0, last_said_at=said[d.id]["last"] if d.id in said else None,
        )
        for d in documents if (room := rooms.get(d.id))
    ]
    await fill_principals([p for room in found for p in room.people])
    return await fill_principals(found)


# -- opening ----------------------------------------------------------------

async def open_room(user, project: OxydeProject, room_in: RoomOpen) -> OxydeDocument:
    """Open a room and call those wanted; whoever opens it is in it."""
    from app.services.inbox_service import InboxService

    called, unreached = await InboxService().resolve_mentions(
        content=" ".join(f"@{h}" for h in room_in.wanted), team_id=project.team_id, author=user, project_id=project.id,
    )
    if unreached:
        raise NobodyCalled(f"No room was opened. {' '.join(unreached)}")
    async with atomic():
        document = await DocumentService().create(
            DocumentCreate(title=room_in.reason, content=room_in.about, icon=ICON, project_id=project.id),
            project.team_id, user.id,
        )
        await OxydeRoom.objects.create(document_id=document.id)
        for user_id in dict.fromkeys(called):
            if user_id != user.id:
                await OxydeRoomPerson.objects.create(room_id=document.id, user_id=user_id, wanted=True)
        await _come(document.id, user.id)
        await tell(CalledToRoom(document=document, to=called, by=user))
    return document


# -- coming and going -------------------------------------------------------

async def _come(room_id: str, user_id: str) -> None:
    now = datetime.now(timezone.utc)
    async with atomic():
        person = await OxydeRoomPerson.objects.get_or_none(room_id=room_id, user_id=user_id)
        if person is None:
            await OxydeRoomPerson.objects.create(room_id=room_id, user_id=user_id, joined_at=now)
        elif person.joined_at is None or person.left_at is not None:
            await OxydeRoomPerson.objects.filter(id=person.id).update(joined_at=now, left_at=None)


async def join(document: OxydeDocument, user) -> None:
    """Again, from somebody already in it, changes nothing."""
    async with atomic():
        room = await OxydeRoom.objects.get(document_id=document.id)
        if room.ended_at is not None:
            raise RoomEnded("This room has ended.")
        await _come(document.id, user.id)


async def leave(document: OxydeDocument, user) -> None:
    """From somebody who is not in it, changes nothing."""
    person = await OxydeRoomPerson.objects.get_or_none(room_id=document.id, user_id=user.id)
    if person is not None and person.joined_at is not None and person.left_at is None:
        await OxydeRoomPerson.objects.filter(id=person.id).update(left_at=datetime.now(timezone.utc))


# -- ending -----------------------------------------------------------------

async def end(document: OxydeDocument, user, outcome: str) -> None:
    """End it for everyone. What was settled is said in the room too, which
    is how those listening hear of it."""
    async with atomic():
        room = await OxydeRoom.objects.get(document_id=document.id)
        if room.ended_at is None and room.sprint_id is not None and await OxydeSprint.objects.filter(
            id=room.sprint_id, limbo=True,
        ).exists():
            raise RoomEndsWithLimbo("This room settles a sprint's limbo. It ends by itself when the next sprint opens.")
        if not await _end(document, user.id, outcome):
            raise RoomEnded("This room has ended already.")


async def _end(document: OxydeDocument, user_id: str | None, outcome: str, *, says: str | None = None) -> bool:
    """`says`: who tells the room, when nobody ended it."""
    ended = await OxydeRoom.objects.filter(document_id=document.id, ended_at=None).update(
        ended_at=datetime.now(timezone.utc), ended_by_id=user_id, outcome=outcome,
    )
    if ended:
        await _say(document, user_id or says, f"**This room has ended.** {outcome}")
    return bool(ended)


async def _say(document: OxydeDocument, user_id: str | None, text: str) -> None:
    comment = await DocumentService().create_comment(document.id, DocumentCommentCreate(content=text), user_id)
    said = await fill_principals(comment_response(comment))

    async def show_it():
        await websocket.broadcast_comment_event(
            document.team_id, "created", said.model_dump(mode="json"), project_id=document.project_id)

    await on_commit(show_it)


# -- a sprint's limbo (CHT-2629) --------------------------------------------

def _whose_request() -> str | None:
    """Who the room's own words are from: whoever closed the sprint, or
    answered its last ritual. With no author they would read as a deleted
    user's."""
    # Here, since app.auth.actor imports the services.
    from app.auth.actor import get_current_actor

    actor = get_current_actor()
    return actor.effective.id if actor else None


async def open_for_limbo(sprint: OxydeSprint, project: OxydeProject, rituals: list) -> None:
    """In the transaction that puts the sprint in limbo. It calls nobody:
    `chaotic await me` tells those who are awake of the limbo and its room,
    and so does the refusal they meet at a claim or a close.

    A limbo works without its room, so a failure here is logged and the
    sprint closes all the same."""
    try:
        async with atomic():
            await _open_for_limbo(sprint, project, rituals)
    except Exception:
        logger.exception("no room was opened for the limbo of sprint %s", sprint.id)


async def _open_for_limbo(sprint: OxydeSprint, project: OxydeProject, rituals: list) -> None:
    from app.api.documents import build_document_response

    owed = "\n".join(
        f"- **{r.name}** ({who_may_answer(r.approval_mode.value)}): {' '.join(r.prompt.split())}" for r in rituals)
    document = await DocumentService().create(
        DocumentCreate(
            title=f"{sprint.name}: limbo"[:500], icon=ICON, project_id=project.id, sprint_id=sprint.id,
            content=(
                f"{sprint.name} waits for its rituals. Nothing in the project can be started or closed until each has "
                f"one answer, for the whole team:\n\n{owed}\n\n"
                "Settle here who answers which. The room ends when the next sprint opens."
            ),
        ),
        project.team_id, _whose_request(),
    )
    await OxydeRoom.objects.create(document_id=document.id, sprint_id=sprint.id)
    shown = await fill_principals(build_document_response(document))

    async def show_it():
        await websocket.broadcast_document_event(
            document.team_id, "created", shown.model_dump(mode="json"), project_id=document.project_id)

    await on_commit(show_it)


async def say_in_limbo(sprint_id: str, user_id: str, text: str) -> str | None:
    """Say `text`, as `user_id`, in the open room of the sprint's limbo, and
    return its id; None when there is none. As with anything said in a room,
    it brings them in. Never raises: a claim is one with or without it."""
    try:
        async with atomic():
            room_id = await _of_limbo(sprint_id)
            document = await DocumentService().get_by_id(room_id) if room_id else None
            if document is None:
                return None
            await _come(room_id, user_id)
            await _say(document, user_id, text)
            return room_id
    except Exception:
        logger.exception("could not speak in the room of the limbo of sprint %s", sprint_id)
        return None


async def end_for_limbo(sprint: OxydeSprint) -> None:
    """In the transaction that ends the sprint's limbo. The next sprint
    opens whether or not this works: a room left open can then be ended by
    hand (`end`)."""
    try:
        async with atomic():
            room = await OxydeRoom.objects.get_or_none(sprint_id=sprint.id, ended_at=None)
            document = await DocumentService().get_by_id(room.document_id) if room else None
            if document is not None:
                # Not "the rituals are done": an admin may have cleared or removed them.
                await _end(document, None, "The next sprint is open.", says=_whose_request())
    except Exception:
        logger.exception("the room of the limbo of sprint %s was not ended", sprint.id)
