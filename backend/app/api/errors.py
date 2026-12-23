"""What every error under ``/api`` says (CHT-2475, ADR-0010).

``{"detail": <as it always was>, "error": {"message": str, "error_code": str}}``

``detail`` is a string, an object or a list, depending on the refusal,
and never changes shape: released clients read it. ``error`` is the same
on every error, and the same envelope MCP answers with (ADR-0006):
``message`` is a sentence, ``error_code`` a name that does not change.

There is no top-level ``error_code``: released phone apps take one on a
403 or 404 to mean the refusal is not about the team, and would keep the
data of a team the person has left.

Outside ``/api`` an error stays as it was: OAuth and MCP have shapes of
their own, and a released CLI compares the web app's whole 405 body to
tell that its API URL is wrong.
"""
from __future__ import annotations

import re

from chaotic_mcp_tools.errors import validation_payload
from starlette.exceptions import HTTPException
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from app.api.visibility import PROJECT_SCOPED_TEAM_DATA_DETAIL, TEAM_HIDDEN_DETAIL

# Refusals whose `detail` is only text, and that a client has reason to
# tell from others of their status.
CODE_BY_DETAIL = {
    TEAM_HIDDEN_DETAIL: "team_hidden",
    PROJECT_SCOPED_TEAM_DATA_DETAIL: "project_scoped",
    "Email already registered": "email_taken",
    "Team key already exists": "key_taken",
    "Project key already exists in this team": "key_taken",
}
# "Issue not found" is issue_not_found, and so on: for a row named in the
# path (404) or in the body (400). Also "Labels not found: a, b" and
# "Ritual group 'x' not found in this project".
_ROW_NOT_FOUND = re.compile(
    r"([A-Z][A-Za-z]*?(?: [a-z]+)*?)s?(?: '[^']*')? not found(?: in this [a-z]+)?\.?(?:: .*)?", re.DOTALL,
)
# Any other, by status.
CODE_BY_STATUS = {
    400: "bad_request",
    401: "not_authenticated",
    403: "forbidden",
    404: "not_found",
    405: "method_not_allowed",
    409: "conflict",
    410: "gone",
    413: "too_large",
    422: "validation_error",
    429: "too_many_requests",
    503: "unavailable",
}


def _code(status_code: int, detail) -> str:
    if isinstance(detail, str):
        if detail in CODE_BY_DETAIL:
            return CODE_BY_DETAIL[detail]
        if status_code in (400, 404) and (row := _ROW_NOT_FOUND.fullmatch(detail)):
            return row[1].lower().replace(" ", "_") + "_not_found"
    return CODE_BY_STATUS.get(status_code, "unexpected" if status_code >= 500 else "refused")


def error_body(status_code: int, detail) -> dict:
    code, message = None, None
    if isinstance(detail, dict):
        code, message = detail.get("error_code"), detail.get("message")
    elif isinstance(detail, list):
        message = validation_payload(detail)["message"]
    elif detail:
        message = str(detail)
    return {
        "detail": detail,
        "error": {
            "message": message or f"Request failed (HTTP {status_code}).",
            "error_code": code or _code(status_code, detail),
        },
    }


def error_response(request: Request, status_code: int, detail, headers=None) -> JSONResponse:
    body = error_body(status_code, detail) if is_api_path(request.scope["path"]) else {"detail": detail}
    return JSONResponse(body, status_code=status_code, headers=headers)


async def http_exception_handler(request: Request, exc: HTTPException) -> Response:
    headers = getattr(exc, "headers", None)
    if exc.status_code in (204, 304) or exc.status_code < 200:  # these carry no body
        return Response(status_code=exc.status_code, headers=headers)
    return error_response(request, exc.status_code, exc.detail, headers)


def is_api_path(path: str) -> bool:
    return path == "/api" or path.startswith("/api/")


def no_such_route() -> HTTPException:
    """An ``/api`` path this server does not have: often a client newer
    than the server, which must not get the web app's page for an answer.
    The path is not repeated: it can hold a token."""
    return HTTPException(404, {
        "error_code": "no_such_route",
        "message": "This server has no such API route. It may be older than the client that asked.",
    })
