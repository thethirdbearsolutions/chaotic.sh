"""The one MCP error envelope (CHT-1350, ADR-0006) and the three exception
types a ``Backend`` adapter raises so the shared boundary can build it.

``{"error": {"message": str, "error_code": str, "http_status"?: int, ...}}``
-- ``message`` is always a human/agent readable sentence; everything else
is additive structure a caller can switch on without parsing prose.
Identical on both transports because it is built in exactly one place.
"""
from __future__ import annotations

# The server's 404 text for an issue that is missing or out of reach
# (backend app/api/visibility.py, visible_issue).
ISSUE_NOT_FOUND_DETAIL = "Issue not found"
ISSUE_OUT_OF_REACH_HINT = (
    "It may not exist, or it is in a team or project this identity can't see: an agent sees "
    "only the teams it was added to, and a project-scoped key only its project. project_list "
    "shows the projects you can reach."
)


class ToolInputError(Exception):
    """Bad input or missing context the caller can fix: an unknown issue
    type, no project selected, an ambiguous label name. Reported with
    ``error_code: tool_input``, or the ``error_code`` given, for a cause
    with a stable name of its own (``scoped_project_gone``, CHT-1986).
    Raised by tool bodies and by adapters' scope resolvers alike."""

    def __init__(self, message: str = "", error_code: str | None = None):
        super().__init__(message)
        self.error_code = error_code


class BackendError(Exception):
    """The data source refused or failed a request: a REST 4xx/5xx on the
    stdio side, an ``HTTPException`` or pydantic ``ValidationError`` in
    process. Adapters translate their native exception into this at
    their edge, preserving the server's structured ``detail`` (governance
    dicts with ``error_code``/``message``/``pending_rituals``; validation
    lists of ``{loc, msg}``; plain strings) and the status code.

    ``message`` may be None when the detail is a dict without its own
    ``message`` and the adapter has no human rendering of it; the payload
    builder supplies a sentence.
    """

    def __init__(self, message: str | None, http_status: int | None = None, detail=None):
        super().__init__(message or "")
        self.message = message
        self.http_status = http_status
        self.detail = detail


class TransportError(Exception):
    """The data source could not be reached at all (stdio side only:
    connection refused, timeout, protocol error). Carries the
    ``error_code`` the envelope should report -- the adapter decides the
    wording, since it knows the server URL."""

    def __init__(self, message: str, error_code: str):
        super().__init__(message)
        self.error_code = error_code


_STATUS_CODES = {
    400: "bad_request", 401: "unauthorized", 403: "forbidden", 404: "not_found", 409: "conflict",
    413: "too_large", 422: "validation_error", 429: "rate_limited",
}


def code_for_status(http_status: int | None) -> str:
    """The ``error_code`` for a refusal the server gave no code of its own,
    so a caller always has one to switch on (CHT-2470)."""
    if http_status is None:
        return "request_failed"
    return _STATUS_CODES.get(http_status) or ("server_error" if http_status >= 500 else "request_failed")


def error_envelope(message: str, error_code: str | None = None, **extra) -> dict:
    """Build ``{"error": {...}}``. ``extra`` is merged verbatim, like the
    detail-dict builders below."""
    payload = {"message": message}
    if error_code:
        payload["error_code"] = error_code
    payload.update(extra)
    return {"error": payload}


def validation_payload(errors: list) -> dict:
    """Inner dict for a validation failure: ``errors`` is loc/msg only
    (never the submitted value -- the REST 422 handler and the CLI's
    formatter are value-blind on purpose, so this is too), ``message`` is
    ``<field>: <msg>`` per line, and it reports the 422 a REST caller
    would have seen."""
    cleaned, lines = [], []
    for err in errors:
        if not isinstance(err, dict) or "msg" not in err:
            cleaned.append({"loc": [], "msg": str(err)})
            lines.append(str(err))
            continue
        # `loc` is kept as the server sent it (list indexes are ints in the
        # REST 422 shape); only the rendered message stringifies it.
        loc = list(err.get("loc", []))
        cleaned.append({"loc": loc, "msg": err["msg"]})
        parts = [str(p) for p in loc]
        field = ".".join(p for p in parts if p not in ("body", "query", "path", "header")) or ".".join(parts)
        lines.append(f"{field}: {err['msg']}" if field else str(err["msg"]))
    return {
        "message": "\n".join(lines) or "Validation error.",
        "error_code": "validation_error",
        "errors": cleaned,
        "http_status": 422,
    }


def backend_error_payload(e: BackendError) -> dict:
    """Turn a BackendError into the envelope's inner dict, keeping whatever
    structure the server sent. Governance errors carry their own
    ``message`` (tests/test_mcp_tools_direct pins that every structured
    HTTPException in app/api does), so both transports say the same
    thing; a dict without one falls back to the adapter's rendering, then
    to a generic sentence naming the code."""
    detail = e.detail
    if isinstance(detail, dict):
        payload = dict(detail)
        payload.setdefault(
            "message",
            e.message or f"Request failed ({payload.get('error_code') or f'HTTP {e.http_status}'}).",
        )
    elif isinstance(detail, list):
        payload = validation_payload(detail)
    elif e.http_status == 404 and detail == ISSUE_NOT_FOUND_DETAIL:
        # An issue the caller may not see answers exactly like a missing
        # one (CHT-1785), so say it may be out of reach, the same way on
        # both transports, and with a code to switch on (CHT-1958). The
        # stdio adapter's message is the CLI's, which names CLI commands.
        payload = {
            "message": f"Issue not found. {ISSUE_OUT_OF_REACH_HINT}",
            "error_code": "issue_not_found",
        }
    else:
        payload = {"message": e.message if e.message is not None else str(detail)}
    # Always one to switch on (CHT-2536).
    payload["error_code"] = payload.get("error_code") or code_for_status(e.http_status)
    if e.http_status is not None:
        payload.setdefault("http_status", e.http_status)
    return payload
