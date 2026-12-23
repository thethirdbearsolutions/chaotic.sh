"""Who is acting on this request, and on what authority (CHT-1432).

One ``ActorContext`` per request, in one ``ContextVar``, set by each edge
after its credential resolves: the REST dependency (``app.api.deps``
``get_current_user``) and the /mcp auth wrapper (``app.mcp_server.auth``).
Code below the edge asks it instead of re-deriving the answer from the
user row or a header: ``is_human_request()`` is the one reading of "a
person at an interactive client" (CHT-1302), where the issue routes each
used to combine ``is_agent`` with ``X-Chaotic-Interactive`` themselves.

``CurrentUser`` still returns the effective user, so a handler that only
needs the user changes nothing.

Fields that later phases of the agent identities work fill in
(``grantee``, ``request_context``) are present and default to
None; ``holder_session_id`` is set for an OAuth access token already.
"""
from __future__ import annotations

import contextvars
from dataclasses import dataclass, field

from app.db import write_guard
from app.auth.credentials import CredentialKind, Principal
from app.oxyde_models.user import OxydeUser as User

# The header a client sets to say a person is at an interactive terminal
# or browser (CHT-1302). Client-asserted: a guard against an agent
# accidentally signed in as a person, not against a forged header.
INTERACTIVE_HEADER = "X-Chaotic-Interactive"


class Ledger:
    """What ``app.auth.authorize`` has established for this request: the
    credential's policy, once read, and the actions that passed. A task
    the request starts shares it."""

    __slots__ = ("policy", "actions", "asked")

    def __init__(self):
        self.policy = None  # an EffectivePolicy
        self.actions: set[str] = set()
        self.asked = False


@dataclass(frozen=True)
class ActorContext:
    """The resolved actor of one request."""

    principal: Principal
    # The client said a person is at an interactive terminal or browser.
    interactive: bool = False
    # Filled in by later phases (spec 2026-09, §2.3): the principal a
    # grant lets this credential act for, and what the caller declared about the request.
    grantee: User | None = None
    request_context: dict | None = None
    ledger: Ledger = field(default_factory=Ledger, compare=False, repr=False)

    @property
    def effective(self) -> User:
        """The user the request acts as."""
        return self.principal.user

    @property
    def via(self) -> CredentialKind:
        """What kind of credential the request came with."""
        return self.principal.kind

    @property
    def policy(self) -> str:
        """The name of the credential's policy."""
        return self.principal.policy_name

    @property
    def credential_id(self) -> str | None:
        """The credential's row id: an API key's id; None for a session
        JWT and an OAuth access token."""
        return self.principal.credential_id

    @property
    def holder_session_id(self) -> str | None:
        """The OAuth holder session an access token belongs to."""
        return self.principal.holder_session_id

    @property
    def scope_project_ids(self) -> tuple[str, ...] | None:
        """The projects the actor is confined to; None: not confined.
        A project-scoped agent's project, by the one rule for that
        (``confined_project_id``). An OAuth session's own project scope
        is not enforced yet and not reported here (CHT-1575)."""
        from app.auth.reach import confined_project_id

        project_id = confined_project_id(self.effective)
        return (project_id,) if project_id else None

    @property
    def is_agent(self) -> bool:
        return bool(self.effective.is_agent)

    @property
    def is_human_request(self) -> bool:
        """A person, at an interactive client: the one caller ritual and
        estimate exemptions are for (CHT-1302). A person's key used by a
        script is not one; neither is any agent."""
        return not self.is_agent and self.interactive


current_actor: contextvars.ContextVar[ActorContext | None] = contextvars.ContextVar("current_actor", default=None)


def set_actor(principal: Principal, *, interactive: bool = False) -> contextvars.Token:
    """Record the actor of the request being served; returns the token
    for ``current_actor.reset``."""
    return current_actor.set(ActorContext(principal=principal, interactive=interactive))


def get_current_actor() -> ActorContext | None:
    """The actor of the request being served, or None outside one (a
    test, a script, startup).

    A task started while serving a request (a fire-and-forget email, a
    push delivery) copies the request's context, actor included, and
    keeps it after the request ends: ActorScopeMiddleware's reset does
    not reach a copy. Such a task acts for the request that started it
    and must not take this as the actor of anything later (PR #619
    review)."""
    return current_actor.get()


def is_human_request() -> bool:
    """Whether the request being served is a person at an interactive
    client; False outside a request."""
    actor = get_current_actor()
    return bool(actor and actor.is_human_request)


def interactive_header(value: str | None) -> bool:
    """The ``X-Chaotic-Interactive`` header's value as the flag: only
    ``1`` means interactive."""
    return value == "1"


def _has_asked() -> bool:
    actor = get_current_actor()
    return actor is not None and actor.ledger.asked


def _is_limited() -> bool:
    """Whether the actor's policy is any but ``write``: always the built-in
    one (``get_policy``), which allows everything unless somebody edits
    its row by hand."""
    actor = get_current_actor()
    return actor is not None and actor.policy != "write"


class ActorScopeMiddleware:
    """Ends each request's actor with the request, and lets the request
    write only once it has asked (``app.db.write_guard``). Pure ASGI.

    The REST dependency sets the actor inside the request's own task, so
    in production it ends with the task. A caller that serves several
    requests in one task (httpx's ASGI transport in tests) would
    otherwise carry the last request's actor into the next, and into any
    in-process call made between them."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] not in ("http", "websocket"):
            await self.app(scope, receive, send)
            return
        token = current_actor.set(None)
        try:
            with write_guard.serving(_has_asked, _is_limited):
                await self.app(scope, receive, send)
        finally:
            current_actor.reset(token)
