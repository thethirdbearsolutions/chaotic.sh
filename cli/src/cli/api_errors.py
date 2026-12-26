"""How a request to the server fails."""


class APIError(Exception):
    """API error with message. `status_code` is the HTTP response status
    when the error originated from a server response, or None when the
    error is local (network failure, malformed response, etc.). Callers
    that need to distinguish transient (5xx/429) from non-transient
    (4xx) failures should branch on `status_code`.
    """

    def __init__(self, message: str, status_code: int | None = None, detail=None,
                 error_code: str | None = None):
        super().__init__(message)
        self.status_code = status_code
        # The server's own `detail.error_code` when it sent one, else the
        # stable name the CLI gives a failure whose detail is a plain
        # string (`issue_not_found`, CHT-1958).
        self.error_code = (detail.get("error_code") if isinstance(detail, dict) else None) or error_code
        # The server's raw `detail` (dict for governance errors, list for
        # validation errors, str otherwise), kept so callers that speak to
        # machines (the MCP server, CHT-1350) can forward the structure the
        # human-readable `message` flattens.
        self.detail = detail


class WriteOutcomeUnknown(APIError):
    """A write went out and no answer came back (CHT-1957): it timed out,
    or the connection dropped, after the request was sent. The server may
    have done it, so the caller must look before sending it again. The
    client has already resent it as far as that is safe (see
    `Client._request`)."""

    ERROR_CODE = "write_outcome_unknown"

    def __init__(self, method: str, path: str, cause: "Exception | str"):
        reason = cause if isinstance(cause, str) else type(cause).__name__
        message = (
            f"No answer from the server for {method} {path.split('?', 1)[0]} "
            f"({reason}). The write may have landed; check before retrying."
        )
        super().__init__(message, status_code=None, detail={"error_code": self.ERROR_CODE, "message": message})


# The server answers an issue the caller may not see exactly like a
# missing one (CHT-1785), so the CLI cannot say which it was either. An
# agent that sees only its own team or project is the usual cause, so
# say that it may be out of reach and how to see what is in reach
# (CHT-1958). The text (ISSUE_NOT_FOUND_DETAIL) is shared with the MCP
# tools' error payload.
def issue_not_found_message(identifier: str) -> str:
    return (
        f"Issue {identifier} not found. It may not exist, or it is in a team or project "
        "this identity can't see: an agent sees only the teams it was added to, and a "
        "project-scoped key only its project. Run `chaotic team list` and "
        "`chaotic project list` to see what you can reach; for more, ask the owner of the team that holds it."
    )
