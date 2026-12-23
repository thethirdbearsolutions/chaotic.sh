"""What an API function does, for the registrar rule (CHT-1561).

Every ``app/api`` function a request can reach, whether as a REST
route's endpoint or as the function an MCP tool calls in-process
(ADR-0005), is classified once, here, by a decorator:

* ``@reads``: reads. A registrar may call it.
* ``@writes("noun.verb", ...)``: writes, naming the policy actions it
  can perform (CHT-1437; ``actions_of``). A registrar may not call it.
* ``@registers``: a write a registrar may call (``POST /agents/register``
  and nothing else).

REST (``deps.get_current_user``) looks up the matched route's endpoint,
and /mcp (``mcp_server.backend._translated``) looks up the API function
the tool's backend method declares it calls. Both apply
``refuse_registrar_write``. Before this, REST went by HTTP method and
/mcp by backend method name (``get_``/``list_``), and the two could
disagree.

Fail closed: an unclassified function is refused to a registrar. The
guard tests in ``tests/test_agent_register.py`` require every
authenticated route and every MCP backend method to be classified, so
that path is a backstop, not the rule.

A read here is what a registrar may call, not a promise of no side
effects. Some reads reconcile stored state lazily, as unattributed
bookkeeping a caller cannot direct; ``READS_WITH_BOOKKEEPING`` below
lists them, and tests/test_agent_register.py pins that list against the
service calls known to do it (a new mechanism must be added there). A register-only principal and a read-scoped OAuth token may trigger
them too; why is under ``READS_WITH_BOOKKEEPING`` (CHT-1568).

OAuth scopes (CHT-1562) attach to the same classification, at the same
two places: ``SCOPE_GRANTS`` says which markers each advertised scope
(``app.oauth.discovery.RESOURCE_SCOPES``) lets a principal call, and
``admit`` applies the registrar rule and then the scope rule. API
keys and session JWTs carry ``ALL_SCOPES``, so the scope rule refuses
them nothing; it bites only once a narrower credential exists (OAuth
access tokens, CHT-1576).

``signup`` and ``login`` are classified too though no registrar rule
reaches them (they do not authenticate): every route carries a marker,
for completeness and for the scopes to come.
"""
from __future__ import annotations

import enum

from fastapi import HTTPException, status


class Access(str, enum.Enum):
    READ = "read"
    WRITE = "write"
    REGISTER = "register"


_ATTR = "chaotic_access"

class _AllScopes:
    """The wildcard scope's type. Not a string, so no scope string parsed
    off the wire (``scope=*``, say) can ever equal it (CHT-1562 review,
    S1); only code that means it can hand it out."""

    __slots__ = ()

    def __repr__(self) -> str:
        return "ALL"


# The wildcard scope: every scope there is. What an API key or a session
# JWT carries (``app.auth.credentials``). A narrower credential lists its
# scopes, as strings, instead.
ALL = _AllScopes()
ALL_SCOPES: frozenset = frozenset({ALL})


_ACTIONS_ATTR = "chaotic_actions"


def _mark(access: Access, actions: tuple[str, ...] = ()):
    def decorate(fn):
        existing = getattr(fn, _ATTR, None)
        if existing is not None and existing is not access:
            raise TypeError(f"{fn.__qualname__} is already classified {existing.value}")
        existing_actions = getattr(fn, _ACTIONS_ATTR, None)
        if actions and existing_actions is not None and existing_actions != actions:
            raise TypeError(f"{fn.__qualname__} already declares {list(existing_actions)}")
        setattr(fn, _ATTR, access)
        if actions:
            setattr(fn, _ACTIONS_ATTR, actions)
        return fn
    return decorate


reads = _mark(Access.READ)


def writes(*actions: str):
    """Classify a write and name the policy actions it can perform
    (CHT-1437): ``@writes("issue.update_fields", "issue.close")``.

    Every name must be in ``app.auth.policy.ACTIONS``, the vocabulary a
    policy's rules are written in, so a write can never declare an action
    no policy can grant or refuse; a typo fails at import. A field-bag
    write (``PATCH /issues/{id}``) lists every action some request to it
    can perform. Which of them one request performs is CHT-1438's
    per-field mapping (``app.auth.field_actions``); ``app.auth.authorize`` checks
    them against the caller's policy. ``tests/test_write_actions.py`` requires every write a
    request can reach, by REST or by an MCP tool, to carry this mark.
    """
    if len(actions) == 1 and callable(actions[0]):
        raise TypeError(f"@writes on {actions[0].__qualname__} needs the actions it performs: @writes(\"noun.verb\", ...)")
    if not actions:
        raise TypeError("@writes() needs at least one action")
    from app.auth.policy import ACTIONS

    unknown = [a for a in actions if a not in ACTIONS]
    if unknown:
        raise TypeError(f"@writes names actions not in app.auth.policy.ACTIONS: {unknown}")
    if len(set(actions)) != len(actions):
        raise TypeError(f"@writes names an action twice: {list(actions)}")
    return _mark(Access.WRITE, tuple(actions))


# ``POST /agents/register`` and nothing else (see the module docstring).
registers = _mark(Access.REGISTER, ("identity.register",))


def actions_of(fn) -> tuple[str, ...]:
    """The policy actions ``fn`` declares it can perform: those named in
    its ``@writes(...)``, ``("identity.register",)`` for ``@registers``,
    and none for a read or an unclassified function."""
    return getattr(fn, _ACTIONS_ATTR, ())


# Write routes the app serves that are not ``APIRoute``s, so no endpoint
# carries a mark: the MCP transport (a mounted ASGI handler). POST /mcp
# carries tool calls, and each tool's write is judged by the ``app.api``
# function its backend method calls, which is marked like any route's
# endpoint (``mcp_server.backend._translated``); so POST declares no
# action of its own; ``PER_TOOL`` says so, and is not an empty tuple so
# that it cannot be read as "declares nothing" (PR #630 review, M4). The
# session an MCP ``initialize`` opens is transport bookkeeping, not a tool
# and not a policy action. DELETE /mcp ends the caller's MCP session.
# tests/test_write_actions.py requires every non-APIRoute write the app
# serves to be listed here, and nothing else.
class _PerTool:
    __slots__ = ()

    def __repr__(self) -> str:
        return "PER_TOOL"


PER_TOOL = _PerTool()
TRANSPORT_WRITE_ACTIONS: dict[tuple[str, str], "tuple[str, ...] | _PerTool"] = {
    ("POST", "/mcp"): PER_TOOL,
    ("POST", "/mcp/{api_key}"): PER_TOOL,
    ("DELETE", "/mcp"): ("session.end",),
    ("DELETE", "/mcp/{api_key}"): ("session.end",),
}

# Reads that write as a side effect, by qualified name -> what they do.
# Each is unattributed reconciliation, triggered by any reader:
#   lease release (CHT-1246): an expired claim lease reverts the issue to
#     todo (keeping its assignee), records LEASE_EXPIRED and broadcasts;
#   limbo self-heal (CHT-1278): check_limbo completes a sprint's limbo
#     once nothing is pending;
#   orphan cleanup: a ticket-limbo record whose gate is gone is resolved
#     and its blockers cleared;
#   sprint materialization (CHT-1557): a project's first current/next
#     sprints are created.
# The list covers ``app.api`` functions only. One MCP resolver does the
# same outside ``app.api``: ``app.mcp_server.scope.resolve_sprint``
# materializes on ``current``/``next``, as ``get_current_sprint`` does.
# It is checked as a read (``InProcessBackend.resolve_sprint``) and is
# under the same policy below. ``MCP_READS_WITH_BOOKKEEPING`` lists it.
#
# Policy (CHT-1568): any principal that may read the row may trigger its
# reconciliation, a read-scoped OAuth token and a registrar included
# (option (a) of the three in the ticket). That is safe because each one
#   * is reconciliation, not an action: it moves stored state to what it
#     already is by the rules (a lease that has expired, a limbo with
#     nothing pending, a gate that no longer exists, a project with no
#     sprint), the same result whoever reads first, or a sweeper would;
#   * takes nothing from the caller but which row is read: no field,
#     value or target the caller chooses is written;
#   * is never attributed to the reader: LEASE_EXPIRED is recorded
#     against the lapsed assignee, the rest record no actor at all
#     (tests/test_scope_enforcement.py pins the lease case for a
#     read-scoped principal).
# Gating it on a write scope (b) would make a read-only token see stale
# state: an expired claim still in progress, a sprint that does not
# exist, so reads would stop being useful and still not be pure. Moving
# it to a sweeper (c) is the clean end state, and nothing here prevents
# it, but it is not needed for read scopes to be safe. A new entry here
# must keep all three properties; one that writes caller-chosen data, or
# stamps the caller, is a write and must be classified ``@writes``.
_LEASE = "lease release (CHT-1246)"
READS_WITH_BOOKKEEPING: dict[str, str] = {
    "app.api.issues.get_issue": _LEASE,
    "app.api.issues.get_issue_by_identifier": _LEASE,
    "app.api.issues.list_issues": _LEASE,
    "app.api.issues.list_team_activities": _LEASE,
    "app.api.issues.list_ready_issues": _LEASE,
    "app.api.issues.query_issues": _LEASE,
    "app.api.nested.list_project_ready_issues": _LEASE,
    "app.api.nested.list_team_ready_issues": _LEASE,
    "app.api.rituals.get_limbo_status": "limbo self-heal (CHT-1278)",
    "app.api.rituals.get_issues_with_pending_gates": "orphaned ticket-limbo cleanup",
    "app.api.rituals.get_issues_with_pending_approvals": "orphaned ticket-limbo cleanup",
    "app.api.sprints.get_current_sprint": "sprint materialization (CHT-1557)",
}

# The same, for MCP helpers outside app.api (see above).
MCP_READS_WITH_BOOKKEEPING: dict[str, str] = {
    "app.mcp_server.scope.resolve_sprint": "sprint materialization (CHT-1557)",
}

# What a registrar may call.
REGISTRAR_MAY = frozenset({Access.READ, Access.REGISTER})


def access_of(fn) -> Access | None:
    """``fn``'s classification, or None if it has none. An ``Access``
    stands for itself (an MCP method that calls no API function)."""
    if isinstance(fn, Access):
        return fn
    return getattr(fn, _ATTR, None)


# What each advertised resource scope (design doc §4.4: the policy names
# ``read``/``triage``/``worker``/``write`` as ``chaotic:<policy>``) lets a
# principal call, by marker. Must name exactly the scopes
# ``app.oauth.discovery.RESOURCE_SCOPES`` advertises (a test pins it).
#
# ``triage`` and ``worker`` are policies whose writes are a subset of
# ``write`` (some fields, some transitions). A marker cannot express a
# subset, so until the policy check in the services exists (RBAC,
# CHT-1435..1440) they grant reads only: fail closed. Consent cannot
# issue them before then either (design §2.3, greyed out).
#
# ``@registers`` is a write (it creates identities and mints keys), so it
# needs ``chaotic:write``; the registrar capability is checked
# separately, by the route. ``offline_access`` and anything unknown
# grant nothing.
SCOPE_GRANTS: dict[str, frozenset[Access]] = {
    "chaotic:write": frozenset({Access.READ, Access.WRITE, Access.REGISTER}),
    "chaotic:worker": frozenset({Access.READ}),
    "chaotic:triage": frozenset({Access.READ}),
    "chaotic:read": frozenset({Access.READ}),
}


def scopes_permit(scopes: frozenset, fn) -> bool:
    """May a principal holding ``scopes`` call ``fn`` (an API function or
    an ``Access``)? The wildcard permits everything, unclassified
    included, which is what every credential had before scopes. Anything
    narrower fails closed on an unclassified ``fn``.

    A set of scopes permits the union of what each grants. The design
    grants one policy per token (§4.4), so a set of two is not expected;
    if one arrives it is not a narrowing: {read, write} is write."""
    if ALL in scopes:
        return True
    access = access_of(fn)
    return access is not None and any(access in SCOPE_GRANTS.get(s, ()) for s in scopes)


def scopes_granting(access: Access | None) -> list[str]:
    """The scopes that would permit ``access``, for the refusal message."""
    return [s for s, grants in SCOPE_GRANTS.items() if access in grants]


def refuse_out_of_scope(scopes: frozenset, fn) -> None:
    """403 ``policy_denied`` unless ``scopes`` permit ``fn``. Not the RFC
    6750 ``insufficient_scope`` step-up: the policy was chosen by a human
    at consent, and a client cannot escalate it (design §4.4), so it is a
    tool-level refusal, the same envelope as any other (ADR-0006)."""
    if scopes_permit(scopes, fn):
        return
    access = access_of(fn)
    needed = scopes_granting(access)
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail={
            "error_code": "policy_denied",
            "message": (
                f"This credential's scope does not allow a {access.value if access else 'unclassified'} call. "
                + (f"It needs one of: {', '.join(needed)}. " if needed else "")
                + "Reconnect with a broader policy to do this."
            ),
            "required_scopes": needed,
            "granted_scopes": sorted(str(s) if isinstance(s, str) else repr(s) for s in scopes),
        },
    )


def admit(principal, fn) -> None:
    """Every rule a resolved principal must pass to call ``fn``: the
    registrar rule, then the scope rule. REST (``deps.get_current_user``)
    and /mcp (``mcp_server.backend._translated``) both call this, with the
    same ``fn`` marker, so they cannot disagree. What the credential's
    policy allows is asked next (``app.auth.authorize``)."""
    refuse_registrar_write(principal.user, fn)
    refuse_out_of_scope(principal.scopes, fn)


def is_registrar(user) -> bool:
    """An agent with the registrar capability (CHT-1498)."""
    return bool(user.is_agent and user.can_register)


REGISTRAR_CANNOT_WRITE = {
    "error_code": "registrar_cannot_write",
    "message": (
        "This agent is a registrar: it may register session identities (POST /api/agents/register) "
        "and read, nothing else. Write with a registered identity's key instead."
    ),
}


def refuse_registrar_write(user, fn) -> None:
    """Registrars are register-only (CHT-1498, spec I8: fail closed). If
    registration fails, nothing may quietly fall back to writing as the
    shared harness identity, which is the collapse registration exists to
    end. A registrar may call what is classified ``@reads`` or
    ``@registers``; anything else, unclassified included, is 403."""
    if not is_registrar(user) or access_of(fn) in REGISTRAR_MAY:
        return
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=dict(REGISTRAR_CANNOT_WRITE))
