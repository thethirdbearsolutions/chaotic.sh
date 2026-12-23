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

from chaotic_mcp_tools.errors import code_for, validation_payload
from starlette.exceptions import HTTPException
from starlette.requests import Request
from starlette.responses import JSONResponse, Response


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
            "error_code": code or code_for(status_code, detail),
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
