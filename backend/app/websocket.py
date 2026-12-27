"""WebSocket connection manager for real-time updates."""
from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import TYPE_CHECKING, Callable, Dict, Sequence, Set

from fastapi import WebSocket

if TYPE_CHECKING:
    from app.auth.credentials import Principal
    from app.services.credential_events import CredentialsEnded

logger = logging.getLogger(__name__)

# The close codes of app.ws_auth, repeated here so this module does not
# import the auth stack (ws_auth imports app.auth.reach).
CLOSE_UNAUTHENTICATED = 4001
CLOSE_FORBIDDEN = 4003


@dataclass(frozen=True)
class SocketOwner:
    """Who a socket was authenticated as (CHT-1616), so it can be closed
    the moment that credential ends, and what it may receive (CHT-1840).

    ``project_id`` is the socket's reach: the one project its principal
    is confined to (``app.auth.reach.confined_project_id``), or None for a
    principal that reads all of ``team_id``'s data. It has no default, so
    nothing builds an owner without saying which; ``of`` derives it from
    the principal. A confined socket receives only the broadcasts tagged
    with its own project (``ConnectionManager._may_receive``).
    """

    team_id: str
    user_id: str  # the principal
    project_id: str | None  # the reach; None is team-wide (CHT-1840)
    holder_user_id: str | None = None
    credential_id: str | None = None  # an API key's id
    holder_session_id: str | None = None  # an OAuth token's session

    @classmethod
    def of(cls, team_id: str, principal: Principal) -> SocketOwner:
        # Imported here, like the close codes above: this module stays
        # out of the auth stack's import graph.
        from app.auth.reach import confined_project_id

        user = principal.user
        project_id = confined_project_id(user)
        # Defensive while /ws refuses agents (``app.ws_auth.authenticate``):
        # should that change, an agent's reach is still recorded here. A
        # project-scoped one gets its project above, a team-scoped one the
        # whole team, and either only on its own team (a project-scoped
        # agent carries its project's team, CHT-1837). An agent on any
        # other team is refused, not given a socket that hears nothing or
        # one with team-wide fan-out (CHT-1840).
        if user.is_agent and (not team_id or user.agent_team_id != team_id):
            raise ValueError(f"agent {user.id} has no recorded reach on team {team_id}")
        return cls(
            team_id=team_id,
            user_id=user.id,
            project_id=project_id,
            holder_user_id=principal.holder_user_id,
            credential_id=principal.credential_id,
            holder_session_id=principal.holder_session_id,
        )


class ConnectionManager:
    """Manages WebSocket connections and broadcasts messages."""

    def __init__(self):
        # Map of team_id -> set of WebSocket connections
        self.active_connections: Dict[str, Set[WebSocket]] = {}
        # Who each socket is, for close_for (CHT-1616) and for what it may
        # receive (CHT-1840). Every connected socket has one.
        self.owners: Dict[WebSocket, SocketOwner] = {}

    async def connect(
        self, websocket: WebSocket, team_id: str, *, owner: SocketOwner,
        subprotocol: str | None = None,
    ):
        """Accept a new WebSocket connection, selecting ``subprotocol``
        (``chaotic`` when the client offered it, CHT-1603). ``owner`` is
        required and must be for ``team_id``: it records the socket's
        reach, which every broadcast is filtered by (CHT-1840)."""
        if not isinstance(owner, SocketOwner) or owner.team_id != team_id:
            raise ValueError(f"a socket on team {team_id} needs a SocketOwner for that team, got {owner!r}")
        await websocket.accept(subprotocol=subprotocol)
        if team_id not in self.active_connections:
            self.active_connections[team_id] = set()
        self.active_connections[team_id].add(websocket)
        self.owners[websocket] = owner

    def disconnect(self, websocket: WebSocket, team_id: str) -> bool:
        """Remove a WebSocket connection. True if it was connected."""
        self.owners.pop(websocket, None)
        sockets = self.active_connections.get(team_id)
        if sockets is None or websocket not in sockets:
            return False
        sockets.discard(websocket)
        if not sockets:
            del self.active_connections[team_id]
        return True

    async def close(self, websocket: WebSocket, team_id: str, code: int) -> bool:
        """Stop broadcasting to a socket and close it with ``code``, once:
        False, and nothing sent, if it was no longer connected (another
        path closed it first). The disconnect comes before the close is
        awaited, so no broadcast reaches it meanwhile."""
        if not self.disconnect(websocket, team_id):
            return False
        try:
            await websocket.close(code=code)
        except Exception:  # already gone
            pass
        return True

    async def close_matching(self, predicate: Callable[[SocketOwner], bool], code: int) -> int:
        """Close every socket whose owner matches. Returns how many."""
        matched = [(ws, owner) for ws, owner in list(self.owners.items()) if predicate(owner)]
        # Every match leaves the broadcast sets before any close is
        # awaited: a broadcast running between two closes reaches none.
        matched = [(ws, owner) for ws, owner in matched if self.disconnect(ws, owner.team_id)]
        for ws, _owner in matched:
            try:
                await ws.close(code=code)
            except Exception:  # already gone
                pass
        return len(matched)

    async def close_for(self, *, user_id: str, team_id: str | None = None, code: int) -> int:
        """Close the sockets of principal ``user_id`` (on ``team_id``'s
        feed only, when given). Returns how many."""
        return await self.close_matching(
            lambda o: o.user_id == user_id and (team_id is None or o.team_id == team_id), code,
        )

    def _may_receive(self, connection: WebSocket, message: dict) -> bool:
        """May ``connection`` be sent ``message``? Decided per socket from
        its recorded owner, not left to /ws refusing every principal that
        could not read the whole team, nor to the client (CHT-1840):

        * a message for one recipient (the envelope's
          ``recipient_user_id``: inbox events) reaches only that
          recipient's sockets;
        * a socket confined to one project receives a message only if
          every project it names is that project (``project_ids``, else
          ``project_id``); one naming another project, or none
          (team-level: team documents), never reaches it;
        * a ``confined_only`` message (a document leaving a project)
          reaches confined sockets only: team-wide ones still see it;
        * a socket with no recorded owner receives nothing.
        """
        owner = self.owners.get(connection)
        if owner is None:
            return False
        if "recipient_user_id" in message and message["recipient_user_id"] != owner.user_id:
            return False
        if owner.project_id is None:
            return not message.get("confined_only", False)
        named = message.get("project_ids", [message.get("project_id")])
        return bool(named) and all(p == owner.project_id for p in named)

    async def broadcast_to_team(self, team_id: str, message: dict):
        """Broadcast a message to the team's connections that may receive
        it (``_may_receive``): now, or,
        inside a transaction (``app.db.transactions.atomic``), once it
        has committed, and not at all if it rolls back. A client that
        refetches on the event must find what it announces; a keyed
        write runs inside one for its whole request (CHT-1621)."""
        from app.db import transactions

        if transactions.active():
            async def send() -> None:
                await self._send_to_team(team_id, message)

            await transactions.on_commit(send)
            return
        await self._send_to_team(team_id, message)

    async def _send_to_team(self, team_id: str, message: dict):
        # A snapshot (PR #352 review, finding 1): each send awaits, and a
        # connection can be added or removed meanwhile (a client closing,
        # or /ws closing a socket whose credential failed its re-check).
        # Iterating the live set raised "Set changed size during
        # iteration" and turned the committed write that broadcast into a
        # 500.
        dead_connections = set()
        for connection in list(self.active_connections.get(team_id, ())):
            # Closed since the snapshot (a revocation, PR #356 review, 4):
            # skip it. A send already in flight cannot be recalled.
            if connection not in self.active_connections.get(team_id, ()):
                continue
            if not self._may_receive(connection, message):
                continue
            try:
                await connection.send_json(message)
            except Exception:
                dead_connections.add(connection)

        # Clean up dead connections; the team's set may be gone by now.
        for connection in dead_connections:
            self.disconnect(connection, team_id)


# Global connection manager instance
manager = ConnectionManager()


async def on_credentials_ended(event: CredentialsEnded) -> None:
    """The credential-ended hook (``app.services.credential_events``):
    close the sockets the event ended, at once rather than at their next
    re-check (CHT-1616), with the code that re-check would give. In this
    process only; the re-check covers the rest."""
    # Imported here: credential_events imports this module.
    from app.services.revocation_service import REASON_PRINCIPAL_DELETED

    if event.key_ids or event.holder_session_ids:
        await manager.close_matching(
            lambda o: o.credential_id in event.key_ids or o.holder_session_id in event.holder_session_ids,
            CLOSE_UNAUTHENTICATED,
        )
    if event.user_ids or event.holder_user_ids:
        # A user deleted no longer exists (4001, as 401 on REST); one
        # deactivated does but may not connect (4003).
        code = CLOSE_UNAUTHENTICATED if event.reason == REASON_PRINCIPAL_DELETED else CLOSE_FORBIDDEN
        await manager.close_matching(
            lambda o: o.user_id in event.user_ids or o.user_id in event.holder_user_ids
            or (o.holder_user_id is not None and o.holder_user_id in event.holder_user_ids),
            code,
        )
    if event.removed_member is not None:
        # /ws refuses agents, so the member is the socket's principal.
        # Should agents be let in (CHT-1840), a socket held through an
        # agent the removed member answers for would need closing by
        # holder_user_id here too; until then this is all it can be.
        team_id, user_id = event.removed_member
        await manager.close_for(user_id=user_id, team_id=team_id, code=CLOSE_FORBIDDEN)
    if event.deleted_team_id is not None:
        await manager.close_matching(lambda o: o.team_id == event.deleted_team_id, CLOSE_FORBIDDEN)


def _envelope(event_type: str, entity: str, data: dict, project_id: str | None, **extra) -> dict:
    """The wire message. ``project_id`` is the project the event belongs
    to, or None for a team-level one; the manager filters on it per
    socket (CHT-1840), and on ``extra`` routing keys (``project_ids``,
    ``recipient_user_id``, ``confined_only``) where one is given. A
    client that does not know a field ignores it."""
    return {"type": event_type, "entity": entity, "data": data, "project_id": project_id, **extra}


# Each broadcast takes the event's ``project_id`` as a required keyword
# (None: team-level), so every call site says where its event belongs: a
# socket confined to a project receives only that project's events
# (CHT-1840). ``tests/test_ws_broadcast_tags.py`` checks the tags.


# `project_id: None` on purpose: a team event is never a project's, and the
# keyword without a default is what test_ws_project_reach.py asks of every
# broadcast, so each call site says where its event belongs.
async def broadcast_team_event(team_id: str, event_type: str, team_data: dict, *, project_id: None):
    """A change to the team itself (CHT-2789), such as the fields its web
    app hides: team-level (``project_id=None``, said at the call site like
    every other broadcast), so a socket confined to a project doesn't hear
    it."""
    await manager.broadcast_to_team(team_id, _envelope(event_type, "team", team_data, project_id))


async def broadcast_crew_event(team_id: str, event_type: str, crew_data: dict, *, project_id: None):
    """A crew was named, changed or disbanded (CHT-2802): the team's, so
    team-level like the event above."""
    await manager.broadcast_to_team(team_id, _envelope(event_type, "crew", crew_data, project_id))


async def broadcast_issue_event(team_id: str, event_type: str, issue_data: dict, *, project_id: str | None):
    """Broadcast an issue event to the team."""
    await manager.broadcast_to_team(team_id, _envelope(event_type, "issue", issue_data, project_id))


async def broadcast_project_event(team_id: str, event_type: str, project_data: dict, *, project_id: str | None):
    """Broadcast a project event to the team."""
    await manager.broadcast_to_team(team_id, _envelope(event_type, "project", project_data, project_id))


async def broadcast_comment_event(team_id: str, event_type: str, comment_data: dict, *, project_id: str | None):
    """Broadcast a comment event to the team: an issue's (its project) or
    a document's (the document's project, None for a team document)."""
    await manager.broadcast_to_team(team_id, _envelope(event_type, "comment", comment_data, project_id))


async def broadcast_document_event(team_id: str, event_type: str, document_data: dict, *, project_id: str | None):
    """Broadcast a document event to the team (CHT-1213).

    Documents previously broadcast nothing on create/update/delete — every
    other entity (issue, project, sprint, comment) does. Document *comments*
    already broadcast via broadcast_comment_event above; this covers the
    document itself.
    """
    await manager.broadcast_to_team(team_id, _envelope(event_type, "document", document_data, project_id))


async def broadcast_document_left_project(team_id: str, document_data: dict, *, project_id: str):
    """A document moved out of ``project_id`` (CHT-1840): a ``deleted``
    for the sockets confined to that project, which can no longer read
    it. Team-wide sockets do not get it (``confined_only``): they still
    can, and hear the move as the ``updated`` tagged with its new home."""
    await manager.broadcast_to_team(
        team_id, _envelope("deleted", "document", document_data, project_id, confined_only=True),
    )


async def broadcast_document_link_event(
    team_id: str, event_type: str, link_data: dict, *, project_ids: Sequence[str | None],
):
    """A document linked to or unlinked from an issue (CHT-2187):
    ``event_type`` is ``linked`` or ``unlinked`` and ``link_data`` names
    ``document_id`` and ``issue_id``. Routed like a relation, naming the
    document's project (None for a team document) and the issue's: a
    socket confined to one project hears it only when both are that
    project."""
    named = list(project_ids)
    single = named[0] if named and all(p == named[0] for p in named) else None
    await manager.broadcast_to_team(
        team_id, _envelope(event_type, "document_link", link_data, single, project_ids=named),
    )


async def broadcast_activity_event(team_id: str, event_type: str, activity_data: dict, *, project_id: str | None):
    """Broadcast an activity event to the team (CHT-359)."""
    await manager.broadcast_to_team(team_id, _envelope(event_type, "activity", activity_data, project_id))


async def broadcast_relation_event(
    team_id: str, event_type: str, relation_data: dict, *, project_ids: Sequence[str | None],
):
    """Broadcast a relation event to the team (CHT-875), naming the
    projects of both its issues (CHT-1840): a socket confined to one
    project hears it only when both issues are in that project, since
    the payload names both. ``project_id`` is that one project, or None
    for a relation across projects."""
    named = list(project_ids)
    single = named[0] if named and all(p == named[0] for p in named) else None
    await manager.broadcast_to_team(
        team_id, _envelope(event_type, "relation", relation_data, single, project_ids=named),
    )


async def broadcast_sprint_event(team_id: str, event_type: str, sprint_data: dict, *, project_id: str | None):
    """Broadcast a sprint event to the team (CHT-877)."""
    await manager.broadcast_to_team(team_id, _envelope(event_type, "sprint", sprint_data, project_id))


async def broadcast_attestation_event(
    team_id: str, event_type: str, attestation_data: dict, *, project_id: str | None,
):
    """Broadcast an attestation event to the team (CHT-881)."""
    await manager.broadcast_to_team(team_id, _envelope(event_type, "attestation", attestation_data, project_id))


async def broadcast_inbox_event(team_id: str, event_type: str, inbox_data: dict, *, recipient_user_id: str):
    """Send an inbox event to its recipient's sockets on the team, and no
    one else's (CHT-1250, CHT-1840).

    Until CHT-1840 it went to every socket in the team and the client
    filtered on ``recipient_user_id``, so any member could read every
    other member's inbox traffic off the socket. The envelope now carries
    the recipient, and the manager sends it to that principal's sockets
    only. It is team-level (``project_id`` None), so a socket confined to
    one project does not get it either.
    """
    await manager.broadcast_to_team(
        team_id, _envelope(event_type, "inbox", inbox_data, None, recipient_user_id=recipient_user_id),
    )
