"""Every write a request can reach declares the policy actions it performs (CHT-1437).

The declaration is on the access mark itself, ``@writes("issue.close", ...)``
(``app.auth.access``), with names only from ``app.auth.policy.ACTIONS``, so
the vocabulary policies are written in and the one writes declare are the
same list. These tests walk what the app serves and what the MCP tools call:

* every REST route that takes a write has a mark naming at least one action;
* every write served outside an ``APIRoute`` (the MCP transport) is listed in
  ``TRANSPORT_WRITE_ACTIONS``, every mount and websocket is accounted for,
  and the table names nothing the app does not serve;
* every MCP backend method that writes names an ``app.api`` function carrying
  actions (an in-process MCP write need not be any route's endpoint);
* every non-read action in ``ACTIONS`` is declared by some write, so the
  vocabulary has no action that nothing performs.

Nothing enforces the actions at runtime yet; that is CHT-1439.
"""

import importlib
import inspect
import pkgutil

import pytest
from fastapi.routing import APIRoute, APIWebSocketRoute, iter_route_contexts
from starlette.routing import Mount, Route, WebSocketRoute

from app.auth.access import PER_TOOL, TRANSPORT_WRITE_ACTIONS, Access, access_of, actions_of, writes
from app.auth.policy import ACTIONS

WRITE_METHODS = frozenset({"POST", "PUT", "PATCH", "DELETE"})

# Mounted sub-apps and websockets serve no write route the walk can see.
# Each is listed with why it takes no write; a new one fails the test until
# it is listed (PR #613 review: a mount escaped the route walk).
NOT_WRITES = {
    ("mount", "/static"): "StaticFiles: GET and HEAD only",
    ("websocket", "/ws"): "server-to-client broadcast; what a client sends is read and dropped (app.main.websocket_endpoint)",
}


def _contexts():
    from app.main import app

    return list(iter_route_contexts(app.routes))


def _rest_writes():
    return [
        (sorted(rc.methods & WRITE_METHODS), rc.path, rc.endpoint)
        for rc in _contexts()
        if isinstance(rc.original_route, APIRoute) and rc.methods & WRITE_METHODS
    ]


def _api_write_functions():
    """Every function in ``app.api`` marked @writes or @registers."""
    import app.api as api_pkg

    found = {}
    for info in pkgutil.iter_modules(api_pkg.__path__):
        module = importlib.import_module(f"app.api.{info.name}")
        for name, fn in inspect.getmembers(module, inspect.isfunction):
            if fn.__module__ == module.__name__ and access_of(fn) in (Access.WRITE, Access.REGISTER):
                found[f"{fn.__module__}.{name}"] = fn
    return found


def test_the_walk_sees_the_api_router():
    writes_found = _rest_writes()
    assert len(writes_found) > 90, len(writes_found)
    assert any(path == "/api/issues/{issue_id}" for _, path, _ in writes_found)


def test_every_rest_write_declares_actions():
    bad = [
        (methods, path, f"{endpoint.__module__}.{endpoint.__qualname__}")
        for methods, path, endpoint in _rest_writes()
        if access_of(endpoint) not in (Access.WRITE, Access.REGISTER) or not actions_of(endpoint)
    ]
    assert bad == [], f"write routes whose endpoint declares no action: {bad}"


def test_every_transport_write_is_listed_and_nothing_else():
    """Every route the walk yields is a kind this test knows. A kind it does
    not know (a ``Host``, a router type added later) fails rather than
    passing unseen (PR #630 review, I6)."""
    served, unlisted, unknown = set(), [], []
    for rc in _contexts():
        route = rc.original_route
        if isinstance(route, APIRoute):
            continue
        if isinstance(route, Mount):
            if ("mount", rc.path) not in NOT_WRITES:
                unlisted.append(("mount", rc.path))
            continue
        if isinstance(route, (APIWebSocketRoute, WebSocketRoute)):
            if ("websocket", rc.path) not in NOT_WRITES:
                unlisted.append(("websocket", rc.path))
            continue
        if type(route) is not Route:
            unknown.append((type(route).__name__, rc.path))
            continue
        for method in (rc.methods or set()) & WRITE_METHODS:
            served.add((method, rc.path))
    assert unknown == [], f"route kinds this guard does not know how to check: {unknown}"
    assert unlisted == [], f"mounts or websockets not accounted for in NOT_WRITES: {unlisted}"
    assert served == set(TRANSPORT_WRITE_ACTIONS), (
        f"not listed: {sorted(served - set(TRANSPORT_WRITE_ACTIONS))}; "
        f"listed but not served: {sorted(set(TRANSPORT_WRITE_ACTIONS) - served)}"
    )
    for key, actions in TRANSPORT_WRITE_ACTIONS.items():
        assert actions is PER_TOOL or (actions and all(a in ACTIONS for a in actions)), key


def _endpoint_never_called(_):  # pragma: no cover -- never called
    pass


@pytest.mark.parametrize("extra, needle", [
    ("websocket", "ws-extra"),
    ("host", "Host"),
])
def test_the_route_walk_sees_every_kind_the_guard_checks(monkeypatch, extra, needle):
    """The guard is only as good as the walk: a starlette WebSocketRoute and
    a Host added to the app must each be seen and refused, on their own
    (PR #630 re-review)."""
    from starlette.routing import Host, Router

    from app.main import app

    route = (
        WebSocketRoute("/ws-extra", _endpoint_never_called) if extra == "websocket"
        else Host("api.example.com", Router([Route("/hidden", _endpoint_never_called, methods=["POST"])]))
    )
    monkeypatch.setattr(app.router, "routes", [*app.router.routes, route])
    with pytest.raises(AssertionError) as refused:
        test_every_transport_write_is_listed_and_nothing_else()
    assert needle in str(refused.value)


def test_every_mcp_write_declares_actions():
    """An MCP tool writes through the ``app.api`` function its backend method
    names (``_translated``); that function, route endpoint or not, must carry
    actions. A write method that names no function has nothing to carry them."""
    from app.mcp_server.backend import InProcessBackend

    bad, seen = [], 0
    for name, fn in inspect.getmembers(InProcessBackend, inspect.iscoroutinefunction):
        if name.startswith("_") or getattr(fn, "api_access", None) not in (Access.WRITE, Access.REGISTER):
            continue
        seen += 1
        if fn.api_fn is None or not actions_of(fn.api_fn):
            bad.append(name)
    assert seen > 20, seen
    assert bad == [], f"MCP write methods with no declared actions: {bad}"


def test_every_write_action_is_declared_by_some_write():
    """PR #613 review C1: actions that no route produced. A policy may name
    only what some write can do, so an action nothing performs is dead
    vocabulary (or a write that forgot to declare it)."""
    declared = {a for fn in _api_write_functions().values() for a in actions_of(fn)}
    declared |= {a for actions in TRANSPORT_WRITE_ACTIONS.values() if actions is not PER_TOOL for a in actions}
    orphans = sorted(a for a in ACTIONS if not a.endswith(".read") and a not in declared)
    assert orphans == [], f"actions in policy.ACTIONS that no write declares: {orphans}"


def test_no_write_declares_a_read_action():
    """``*.read`` actions belong to reads, which ``@reads`` classifies; a write
    naming one would be granted by the read policy's ``*.read``."""
    declared = {a for fn in _api_write_functions().values() for a in actions_of(fn)}
    assert not any(a.endswith(".read") for a in declared)


class TestTheMark:
    def test_bare_writes_is_refused(self):
        with pytest.raises(TypeError, match="needs the actions"):
            @writes
            async def f():  # pragma: no cover
                pass

    def test_no_actions_is_refused(self):
        with pytest.raises(TypeError, match="at least one action"):
            writes()

    def test_an_unknown_action_is_refused(self):
        with pytest.raises(TypeError, match="not in app.auth.policy.ACTIONS"):
            writes("issue.updat")

    def test_a_repeated_action_is_refused(self):
        with pytest.raises(TypeError, match="twice"):
            writes("issue.close", "issue.close")

    def test_the_actions_are_readable(self):
        @writes("issue.close", "issue.update_status")
        async def f():  # pragma: no cover
            pass

        assert access_of(f) is Access.WRITE
        assert actions_of(f) == ("issue.close", "issue.update_status")

    def test_a_second_mark_cannot_change_the_actions(self):
        """PR #630 review, M3: stacked marks used to overwrite silently."""
        @writes("issue.close")
        async def f():  # pragma: no cover
            pass

        with pytest.raises(TypeError, match="already declares"):
            writes("issue.delete")(f)
        writes("issue.close")(f)  # the same mark again is harmless

    def test_registers_declares_identity_register(self):
        from app.api.agents import register_agent

        assert actions_of(register_agent) == ("identity.register",)

    def test_a_read_declares_nothing(self):
        from app.api.issues import get_issue

        assert actions_of(get_issue) == ()
