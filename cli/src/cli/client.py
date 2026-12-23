"""API client for CLI."""
import logging
import re
import time
import uuid
import httpx

from .output import at_a_terminal
from urllib.parse import quote, unquote, urlencode
from cli.config import get_api_url, get_token, get_api_key
from cli import session_identity
from cli.principals import principal_label
from cli.web_links import reachable_answer
from chaotic_mcp_tools.errors import ISSUE_NOT_FOUND_DETAIL

logger = logging.getLogger(__name__)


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
        # A stable name the CLI gives a failure whose server detail is a
        # plain string (`issue_not_found`, CHT-1958); a dict detail's own
        # `error_code` wins.
        self.error_code = error_code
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


# How long a request may take (CHT-1957). httpx's default is 5 s for
# everything, which is also the server's SQLite busy_timeout: a write
# queued behind others could be done just after the client gave up on
# it. A write gets longer than a read, since giving up on one leaves its
# outcome unknown.
READ_TIMEOUT = httpx.Timeout(30.0, connect=10.0)
WRITE_TIMEOUT = httpx.Timeout(60.0, connect=10.0)
WRITE_METHODS = frozenset({"POST", "PUT", "PATCH", "DELETE"})
# The server's one answer for a team the caller cannot read, missing or not
# (backend app/api/visibility.py TEAM_HIDDEN_DETAIL, CHT-1842).
TEAM_HIDDEN_DETAIL = "Not authorized to access this team"
# ...and of a route that loads the team row (visible_team), e.g. `team show`.
TEAM_NOT_FOUND_DETAIL = "Team not found"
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


IDEMPOTENCY_HEADER = "Idempotency-Key"
# Attempts at one write (the first one included), and the waits between
# them when the server named none (Retry-After).
WRITE_ATTEMPTS = 3
WRITE_RETRY_WAITS = (1.0, 2.0)
# The longest Retry-After honoured; a longer one ends the retries.
MAX_RETRY_AFTER = 10.0
# All of one write's attempts and waits fit in this, so the CLI reports
# the outcome before a 120 s shell timeout (Claude Code's Bash default)
# kills it: a killed command says nothing, and invites a blind retry. The
# attempt that would overrun it gets a shorter timeout.
WRITE_DEADLINE = 100.0
# Too little time left to be worth an attempt.
MIN_ATTEMPT_SECONDS = 1.0

# The write routes the server answers once per Idempotency-Key (the
# @idempotent endpoints of backend/app/api, CHT-1621; the backend's
# tests/test_idempotency.py checks this list against them). A write that
# went out and got no answer is resent, with the same key, only on these:
# on any other route a resend could do the write twice.
IDEMPOTENT_ROUTES = (
    ("POST", "/projects/{project_id}/issues"),
    ("PATCH", "/issues/{issue_id}"),
    ("POST", "/issues/{issue_id}/comments"),
    ("POST", "/issues/{issue_id}/attachments"),
    ("POST", "/inbox/{entry_id}/read"),
    ("POST", "/inbox/{entry_id}/archive"),
    ("POST", "/inbox/{entry_id}/reply"),
    ("POST", "/rituals/{ritual_id}/approve"),
    ("POST", "/rituals/{ritual_id}/complete"),
    ("POST", "/rituals/{ritual_id}/complete-issue/{issue_id}"),
    ("POST", "/rituals/{ritual_id}/approve-issue/{issue_id}"),
    ("POST", "/rituals/{ritual_id}/reject-issue/{issue_id}"),
    ("POST", "/rituals/{ritual_id}/attest"),
    ("POST", "/rituals/{ritual_id}/attest-issue/{issue_id}"),
    ("POST", "/sprints/{sprint_id}/close"),
    ("POST", "/documents/{document_id}/comments"),
)


def route_pattern(template: str) -> str:
    """A route template as a regex: each `{placeholder}`, whatever its
    name, matches one path segment."""
    return "^" + re.sub(r"\\\{[^/{}]+\\\}", "[^/]+", re.escape(template)) + "$"


REPLAYED_HEADER = "Idempotent-Replayed"
# Routes that refuse (400) a write already done: that sprint is closed,
# that limbo is over. A server that did not keep the first attempt's key
# (older than CHT-2548, or it was when the first attempt came) answers a
# resend so, and "closed already" read as "not closed" has the caller
# close the next sprint too.
_REFUSED_ONCE_DONE = ("/sprints/{sprint_id}/close", "/rituals/{ritual_id}/attest")

_IDEMPOTENT_PATTERNS = tuple(
    (method, re.compile(route_pattern(template))) for method, template in IDEMPOTENT_ROUTES
)

_REFUSED_ONCE_DONE_PATTERNS = tuple(re.compile(route_pattern(template)) for template in _REFUSED_ONCE_DONE)

# Failures where the request never reached the server: any write may be
# sent again. (ConnectTimeout is a TimeoutException: test this first.)
_NOT_SENT = (httpx.ConnectError, httpx.ConnectTimeout, httpx.PoolTimeout)
# Failures after the request may have gone out: the outcome is unknown.
_NO_ANSWER = (httpx.TimeoutException, httpx.NetworkError, httpx.RemoteProtocolError)
# The server's "ask again shortly" answers to a keyed write (CHT-1621):
# the first attempt is still running, or the database was busy.
_RETRY_ME = {(409, "idempotency_in_flight"), (503, "idempotency_busy")}


def _header(response, name: str) -> str:
    headers = getattr(response, "headers", None) or {}
    try:
        return headers.get(name) or ""
    except AttributeError:
        return ""


def _is_web_page(response) -> bool:
    """An HTML answer: the web app (its catch-all route answers any
    unknown path with its page) or a proxy's page, never the API, which
    answers JSON (CHT-1688)."""
    if _header(response, "content-type").lower().startswith("text/html"):
        return True
    head = (response.content or b"")[:64].lstrip(b"\xef\xbb\xbf \t\r\n").lower()
    return head.startswith((b"<!doctype html", b"<html", b"<!--"))


def _is_web_app_refusing_a_write(response) -> bool:
    """The web app's catch-all serves GET only, so a write it catches gets
    Starlette's bare 405 with `Allow: GET` rather than the page (CHT-1688
    loop)."""
    if response.status_code != 405:
        return False
    try:
        allow = _header(response, "allow").replace(" ", "").upper()
        body = response.json()
    except Exception:
        return False
    return allow == "GET" and isinstance(body, dict) and body.get("detail") == "Method Not Allowed"


def _web_app_message(api_url: str, method: str, path: str, response) -> str:
    """Say what an HTML answer most likely means instead of reading it as
    an empty answer ("No teams exist", CHT-1688). The web app answering
    (2xx, or its GET-only 405) means the URL misses /api, or, when it
    ends in /api, a server older than this CLI or a proxy routing /api
    elsewhere. Any other HTML answer is a page from a proxy or gateway in
    front of the server: a restart, a rate limit, a size limit (PR #621
    review)."""
    base = api_url.split("?", 1)[0].split("#", 1)[0].rstrip("/")
    route = f"{method} {path.split('?', 1)[0]}"
    status = response.status_code
    if 300 <= status < 400 and _header(response, "location"):
        return (
            f"{base} answered {route} with a redirect to {_header(response, 'location')}. "
            "Set CHAOTIC_API_URL (or `chaotic config set-url`) to where it redirects."
        )
    if not (200 <= status < 300 or _is_web_app_refusing_a_write(response)):
        return (
            f"{base} answered {route} with an HTML error page (HTTP {status}), not the Chaotic API: "
            "most likely from a proxy or gateway in front of the server. Check the server, or try again shortly."
        )
    if base.endswith("/api"):
        return (
            f"{base} answered {route} as the web app, not the Chaotic API: the server may be older than "
            "this CLI and lack that route, or a proxy routes /api somewhere else."
        )
    return (
        f"{base} answered {route} as the web app, not the Chaotic API, so the API URL is probably wrong. "
        f"The API is usually at {base}/api: set CHAOTIC_API_URL (or `chaotic config set-url`) to that."
    )


def honours_idempotency_key(method: str, path: str) -> bool:
    """Whether the server answers this write once per Idempotency-Key."""
    bare = path.split("?", 1)[0]
    return any(m == method and pattern.match(bare) for m, pattern in _IDEMPOTENT_PATTERNS)


def _retry_after(response) -> float | None:
    """The wait a "retry me" answer asks for, or None when it is not one."""
    if response.status_code not in (409, 503):
        return None
    try:
        detail = response.json().get("detail")
    except Exception:
        return None
    code = detail.get("error_code") if isinstance(detail, dict) else None
    if (response.status_code, code) not in _RETRY_ME:
        return None
    headers = getattr(response, "headers", None) or {}
    try:
        return max(0.0, float(headers.get("Retry-After", 1)))
    except (TypeError, ValueError):
        return 1.0


def _app_error_code(response) -> str | None:
    """The app's `detail.error_code`, when the body is the app's JSON."""
    try:
        detail = response.json().get("detail")
    except Exception:
        return None
    return detail.get("error_code") if isinstance(detail, dict) else None


def _no_answer_status(response) -> bool:
    """An HTTP answer that is not the app's: a gateway's 502/503/504. A
    proxy in front of the server (docs/self-hosting-security.md) gives
    one when the server is slow or restarting, and the server may still
    do the write. The app's own 5xx refusals carry a `detail.error_code`
    (502 `email_send_failed`, 503 `registration_busy`, 503
    `idempotency_busy`); a proxy's error page does not, so those are
    answers, reported as themselves."""
    if response.status_code not in (502, 503, 504):
        return False
    return _app_error_code(response) is None


def _settles(response) -> bool:
    """Whether an answer to a resend says what became of the write. A
    keyed resend is answered from the first attempt when that one was
    done, so an answer of the app's settles it, except a failure (408,
    5xx) or one that may have been given before the key was looked at:
    401, 403, 407 and 429 come from authentication, the credential's
    scope, a proxy, or rate limiting, all ahead of the claim. A 403 from
    the endpoint itself would settle it, but the client cannot tell the
    two apart, so a 403 is "may have landed": the cost is one needless
    check, where the other answer's cost is a duplicate."""
    code = response.status_code
    return code < 500 and code not in (401, 403, 407, 408, 429)


class _WriteAttempts:
    """One write's attempts (CHT-1957). Kept across a 401 re-register, so
    the key, the deadline and an attempt that may have landed carry over."""

    def __init__(self, method: str, path: str, sleep, clock):
        self.method = method
        self.path = path
        self.keyed = honours_idempotency_key(method, path)
        self.sleep = sleep
        self.clock = clock
        self.deadline = clock() + WRITE_DEADLINE
        self.lost: "Exception | str | None" = None  # an attempt that may have landed

    def unknown(self, cause=None) -> WriteOutcomeUnknown:
        return WriteOutcomeUnknown(self.method, self.path, cause or self.lost)

    def remaining(self) -> float:
        return self.deadline - self.clock()

    def _timeout(self, remaining: float) -> httpx.Timeout:
        """httpx times connecting and reading apart: together they fit
        in what is left, so the deadline is a wall, not a target."""
        connect = min(WRITE_TIMEOUT.connect, remaining / 4)
        return httpx.Timeout(min(WRITE_TIMEOUT.read, remaining - connect), connect=connect)

    def send(self, send_one):
        """`send_one(timeout)` up to WRITE_ATTEMPTS times; the response
        that ends it, or raise."""
        failure = None  # what the last attempt got, if it did not end it
        for attempt in range(1, WRITE_ATTEMPTS + 1):
            remaining = self.deadline - self.clock()
            if remaining < MIN_ATTEMPT_SECONDS:
                break
            wait = WRITE_RETRY_WAITS[min(attempt - 1, len(WRITE_RETRY_WAITS) - 1)]
            try:
                response = send_one(self._timeout(remaining))
            except _NOT_SENT as exc:
                failure = exc
            except _NO_ANSWER as exc:
                if not self.keyed:
                    raise self.unknown(exc) from exc
                self.lost = failure = exc
            else:
                if _no_answer_status(response):
                    cause = f"HTTP {response.status_code} from a gateway"
                    if not self.keyed:
                        raise self.unknown(cause)
                    self.lost = cause
                    failure = response
                else:
                    asked = _retry_after(response)
                    if asked is None or asked > MAX_RETRY_AFTER:
                        return response
                    wait = asked
                    failure = response
            if attempt == WRITE_ATTEMPTS or self.deadline - self.clock() - wait < MIN_ATTEMPT_SECONDS:
                break
            self.sleep(wait)
        if self.lost is not None:
            raise self.unknown()
        if isinstance(failure, Exception):
            raise failure
        if failure is None:  # no time left for even one attempt
            message = f"No time left to send {self.method} {self.path.split('?', 1)[0]}; it was not sent."
            raise APIError(message, detail={"error_code": "write_not_sent", "message": message})
        return failure

    def settle(self, response):
        """The final answer, or WriteOutcomeUnknown when an attempt may
        have landed and this answer does not say."""
        if self.lost is not None and not (_settles(response) and self._not_already_done(response)):
            raise self.unknown()
        return response

    def _not_already_done(self, response) -> bool:
        """False for a 400 that may only mean that the lost attempt did
        the write (_REFUSED_ONCE_DONE); a replayed one is that attempt's
        own answer."""
        if response.status_code != 400 or _header(response, REPLAYED_HEADER):
            return True
        bare = self.path.split("?", 1)[0]
        return not any(pattern.match(bare) for pattern in _REFUSED_ONCE_DONE_PATTERNS)


def disposition_filename(header: str | None) -> str | None:
    """The file name a Content-Disposition header gives: its RFC 5987
    `filename*` when it has one, else its quoted `filename`."""
    if not header:
        return None
    match = re.search(r"filename\*=UTF-8''([^;\s]+)", header, re.IGNORECASE)
    if match:
        return unquote(match.group(1))
    match = re.search(r'filename="([^"]*)"', header, re.IGNORECASE)
    return match.group(1) if match else None


class Client:
    """API client."""

    # Seams for tests, which do not wait.
    _sleep = staticmethod(time.sleep)
    _clock = staticmethod(time.monotonic)

    @staticmethod
    def _configured_credential() -> str | None:
        """The profile's credential: the API key, else the login token."""
        return get_api_key() or get_token()

    def _headers(self, credential: str | None = None, *, key_header: bool = False, anonymous: bool = False) -> dict:
        """Get request headers.

        Reads config on each call to support profile switching.
        `credential` overrides the configured one (a session identity's
        key, CHT-1499). With `key_header` it goes as X-Chaotic-Key and
        no Authorization is sent (CHT-1913): a cloud proxy that injects
        the registrar key for this host drops the client's Authorization.
        """
        headers = {"Content-Type": "application/json"}
        if anonymous:
            # No credential of our own: a proxy's header is the one
            # (agent register in header mode, CHT-1919).
            pass
        elif key_header:
            # The session's key, or (no session, CHT-1916) the configured
            # API key: X-Chaotic-Key takes API keys only.
            headers[session_identity.KEY_HEADER] = credential or get_api_key()
        else:
            # Prefer API key over JWT token
            credential = credential or self._configured_credential()
            if credential:
                headers["Authorization"] = f"Bearer {credential}"
        # Signals whether this invocation is an interactive (TTY) session,
        # as opposed to an agent or other non-interactive automation. Used
        # by the backend to require both a human account AND an interactive
        # caller for the ritual/estimate exemption (CHT-1302).
        interactive = at_a_terminal()
        headers["X-Chaotic-Interactive"] = "1" if interactive else "0"
        return headers

    @staticmethod
    def _session_error(exc: session_identity.SessionIdentityError) -> "APIError":
        return APIError(str(exc), status_code=exc.status_code, detail=exc.detail)

    def _session_key(self, ref: str, credential: str | None, api_url: str, failed_key: str | None = None) -> str:
        try:
            return session_identity.session_key(ref, credential, api_url, failed_key=failed_key)
        except session_identity.SessionIdentityError as exc:
            raise self._session_error(exc) from exc

    @staticmethod
    def _with_query(path: str, **params) -> str:
        """`path` with the params that are not None as a query string, so a
        list method's `skip`/`limit` (and any other optional filter) is
        sent only when the caller set it and the server default applies
        otherwise (CHT-1383). A bool is sent as `true`/`false`, the form
        the API's query flags use; everything else as urlencode renders it."""
        rendered = {
            k: (str(v).lower() if isinstance(v, bool) else v)
            for k, v in params.items() if v is not None
        }
        query = urlencode(rendered)
        return f"{path}?{query}" if query else path

    def _request(
        self, method: str, path: str, data: dict = None, *, as_configured: bool = False,
        content: bytes | None = None, raw: bool = False, anonymous: bool = False,
        timeout: httpx.Timeout | float | None = None,
    ) -> dict | None:
        """Make API request.

        With session identity on (CHT-1499) the request is sent with this
        Claude Code session's own key, registered on first use, and a 401
        for that key re-registers once. `as_configured` sends the
        configured credential itself (`agent register`, which is the
        registrar's own call).

        A write (CHT-1957) carries one Idempotency-Key, made here, on
        every attempt, and is sent up to WRITE_ATTEMPTS times within
        WRITE_DEADLINE: again when it never reached the server; when the
        server asks for a retry (the first attempt still running, or a
        busy database); and, only on a route that honours the key, when
        it went out and got no answer (a timeout, a dropped connection,
        a gateway's 502/503/504), since the server then does it at most
        once. A write left without an answer, or whose later answers do
        not say what became of it, raises WriteOutcomeUnknown.

        `content` sends a raw body (with its Content-Length, which httpx
        sets for bytes); `raw` returns a successful answer's body
        unparsed, as {"content": bytes, "content_type",
        "content_disposition"} (an attachment's bytes, CHT-1996).
        `timeout` replaces the default one, for a read that only refines
        an error (CHT-1986).
        """
        ref = credential = None
        if not as_configured:
            try:
                ref = session_identity.active_ref()
                if ref:
                    credential, api_url = session_identity.registrar_settings()
            except session_identity.SessionIdentityError as exc:
                raise self._session_error(exc) from exc
        if not ref:
            api_url = get_api_url()
        url = f"{api_url}{path}"
        key = self._session_key(ref, credential, api_url) if ref else None
        # Header mode (no registrar key here): the session key goes in
        # X-Chaotic-Key, the header the proxy passes through (CHT-1913).
        # So does a configured API key on a request sent without a
        # session (`agent register`, session identity off): the proxy
        # drops Authorization on every request, not only the session's
        # (CHT-1916). A login token cannot go there and stays in
        # Authorization.
        try:
            key_header = session_identity.registrar_key_via() == "header" and bool(ref or get_api_key())
        except session_identity.SessionIdentityError as exc:
            if ref:
                raise self._session_error(exc) from exc
            # Without a session a bad setting changes nothing, as before
            # (PR #661 review): the request goes as configured.
            key_header = False
        method = method.upper()
        write = method in WRITE_METHODS
        idempotency_key = uuid.uuid4().hex if write else None
        if timeout is None:
            timeout = WRITE_TIMEOUT if write else READ_TIMEOUT
        with httpx.Client(timeout=timeout) as client:
            send = getattr(client, method.lower())

            def _send(credential, timeout=None):
                headers = self._headers(credential, key_header=key_header, anonymous=anonymous)
                if idempotency_key:
                    headers[IDEMPOTENCY_HEADER] = idempotency_key
                kwargs = {"headers": headers}
                if data is not None:
                    kwargs["json"] = data
                if timeout is not None:
                    kwargs["timeout"] = timeout
                if content is not None:
                    # A raw body (a profile picture, CHT-1992; an
                    # attachment, CHT-1996).
                    kwargs["content"] = content
                    kwargs["headers"] = {**kwargs["headers"], "Content-Type": "application/octet-stream"}
                return send(url, **kwargs)

            # One write's attempts, the key and the deadline included,
            # span the 401 re-register below.
            attempts = _WriteAttempts(method, path, self._sleep, self._clock) if write else None

            def send_once(credential):
                if attempts is None:
                    return _send(credential)
                return attempts.send(lambda timeout: _send(credential, timeout))

            response = send_once(key)
            if ref and response.status_code == 401:
                # Expired or revoked: register again, once. Within a
                # write's deadline (CHT-1957), registration included.
                token = None
                if attempts is not None:
                    token = session_identity.registrar_deadline.set(time.monotonic() + attempts.remaining())
                try:
                    key = self._session_key(ref, credential, api_url, failed_key=key)
                except (APIError, httpx.HTTPError):
                    if attempts is not None and attempts.lost is not None:
                        raise attempts.unknown()
                    raise
                finally:
                    if token is not None:
                        session_identity.registrar_deadline.reset(token)
                response = send_once(key)
            if attempts is not None:
                response = attempts.settle(response)

            if raw and response.is_success and _is_web_page(response) and not _header(response, "content-disposition"):
                # The web app's page, not a file: an attachment always comes
                # with its Content-Disposition (PR #621 review).
                message = _web_app_message(api_url, method, path, response)
                raise APIError(message, status_code=response.status_code,
                               detail={"error_code": "not_the_api", "message": message})

            if raw and response.is_success:
                headers = getattr(response, "headers", None) or {}
                return {
                    "content": response.content,
                    "content_type": headers.get("content-type"),
                    "content_disposition": headers.get("content-disposition"),
                }

            if response.status_code == 204:
                return None

            # Handle empty response bodies (some endpoints return 200 with no body)
            if not response.content or not response.content.strip():
                if response.is_success:
                    return None
                raise APIError(
                    f"Server returned {response.status_code} with no body",
                    status_code=response.status_code,
                )

            if _is_web_page(response) or _is_web_app_refusing_a_write(response):
                message = _web_app_message(api_url, method, path, response)
                raise APIError(
                    message, status_code=response.status_code,
                    detail={"error_code": "not_the_api", "message": message},
                )

            try:
                result = response.json()
            except Exception:
                if response.is_success:
                    return None
                raise APIError(
                    f"Server returned {response.status_code} with non-JSON body",
                    status_code=response.status_code,
                )

            if not response.is_success:
                detail = result.get("detail", "Unknown error")
                raise APIError(
                    self._format_error(detail),
                    status_code=response.status_code,
                    detail=detail,
                )

            return reachable_answer(result, api_url)

    def _format_error(self, detail) -> str:
        """Format an API error detail into a user-friendly message."""
        if isinstance(detail, list):
            return self._format_validation_errors(detail)

        if not isinstance(detail, dict):
            if detail in (TEAM_HIDDEN_DETAIL, TEAM_NOT_FOUND_DETAIL):
                return self._format_team_hidden(detail)
            return str(detail)

        if "pending_rituals" in detail and "issue_id" in detail:
            return self._format_ticket_ritual_error(detail)
        if "pending_rituals" in detail:
            return self._format_limbo_error(detail)
        if "arrears_by" in detail:
            return self._format_arrears_error(detail)
        return detail.get("message", str(detail))

    @staticmethod
    def _format_team_hidden(detail: str) -> str:
        """The server answers a team that does not exist exactly like one
        the caller may not read (it must not reveal which), so the CLI
        cannot tell them apart either. A stale team id in a local config
        (an old `.chaotic`, a team since deleted or left) is the common
        cause, so name the current team and how to change it (CHT-1283).
        """
        import os
        from cli.scope import TEAM_ENV, get_current_team

        # Building an error must never raise its own (PR #585 review).
        try:
            team = get_current_team()
        except Exception:
            team = None
        current = f" Your current team is `{team}`." if team else ""
        if os.environ.get(TEAM_ENV):
            # `team use` writes a config file, which the variable overrides.
            fix = f"Run `chaotic team list` to see your teams, then set {TEAM_ENV} to one of them or unset it."
        else:
            fix = "Run `chaotic team list` to see your teams and `chaotic team use <key>` to switch."
        return f"{detail}. It may not exist on this server, or you are not a member.{current} {fix}"

    @staticmethod
    def _switch_hint(detail: dict) -> str | None:
        """The steps that make a refused project current, "" when it
        already is, or None when the current team or project could not be
        read: `team use` and `project use`, or, where a variable overrides
        what those save, setting it (CHT-2215).

        Project keys are unique only within a team, and identifier lookups
        span every team the caller belongs to, so a refusal can name a
        project the current team does not hold, or holds a different
        project under the same key (CHT-1270 review).
        """
        from cli.scope import ScopeError, get_current_project, get_current_team, variable

        def step(kind, key):
            name, set_to = variable(kind)
            return f"`export {name}={key}`" if set_to else f"`chaotic {kind} use {key}`"

        # Building an error must never raise its own (CHT-2144). With
        # CHAOTIC_PROJECT set, the first read of the current project asks
        # the server for the current team's projects; with no team set
        # that is GET /teams/None/projects, refused with a 403 whose
        # APIError replaced the arrears refusal being formatted. Each read
        # is tried on its own, and either failing makes the answer
        # unknown (None), not "already current".
        current = []
        for what, read in (("team", get_current_team), ("project", get_current_project)):
            try:
                current.append(read())
            except ScopeError:
                current.append(None)  # what is chosen can't be used
            except Exception as exc:
                logger.debug("No switch hint: reading the current %s failed: %r", what, exc)
                return None
        current_team, current_project = current
        steps = []
        team_id = detail.get("team_id")
        if team_id and team_id != current_team:
            steps.append(step("team", team_id))
        if detail.get("project_id") != current_project:
            steps.append(step("project", detail["project_key"]))
        return " then ".join(steps)

    @classmethod
    def _format_arrears_error(cls, detail: dict) -> str:
        """Name the project that is over budget, and the close that fixes it.

        Arrears is keyed on the refused ticket's project, which need not be
        the current one; a bare `chaotic sprint close` then closes some
        other project's sprint, and repeating it never helps (CHT-1270).
        The remedy names the sprint by id, so a second agent running the
        same advice gets "Can only close an active sprint" instead of
        closing the fresh sprint the first one just started.
        Servers before CHT-1270 send no project_key; keep the old advice.
        """
        key = detail.get("project_key")
        if not key:
            return "Sprint is in arrears. Run `chaotic sprint close` to resolve, then complete rituals with `chaotic ritual pending`."
        name = detail.get("sprint_name") or "The active sprint"
        spent, budget = detail.get("points_spent"), detail.get("budget")
        figures = f" ({spent}/{budget} points)" if spent is not None and budget is not None else ""
        sprint_ref = f" {detail['sprint_id']}" if detail.get("sprint_id") else ""
        close = f"`chaotic sprint close{sprint_ref} --project {key}`"
        switch = cls._switch_hint(detail)
        if switch is None:
            # The current team and project are unknown, so advise nothing
            # that resolves in them: a full sprint id closes that sprint
            # wherever it is (CHT-2144 review).
            if sprint_ref:
                close = f"`chaotic sprint close{sprint_ref}`"
            return (
                f"{name} in project {key} is in arrears{figures}. "
                f"Run {close} to resolve: one close starts a fresh sprint. "
                f"If it enters limbo instead, complete project {key}'s rituals with "
                f"`chaotic ritual pending`, with {key} as your current project."
            )
        if "team use" in switch or "CHAOTIC_TEAM=" in switch:
            # Another team: --project KEY would resolve in the current team.
            close = f"{switch}, then `chaotic sprint close{sprint_ref}`"
        return (
            f"{name} in project {key} is in arrears{figures}. "
            f"Run {close} to resolve: one close starts a fresh sprint. "
            f"If it enters limbo instead, complete that project's rituals with `chaotic ritual pending`"
            + (f" (after {switch})." if switch else ".")
        )

    @classmethod
    def _format_limbo_error(cls, detail: dict) -> str:
        """Name the project whose sprint is in limbo (CHT-1270): `ritual
        pending` reads the current project, which may be another one."""
        key = detail.get("project_key")
        if not key:
            return "Sprint is in limbo. Run `chaotic ritual pending` to see what to do next."
        switch = cls._switch_hint(detail)
        if switch is None:
            return (
                f"Sprint in project {key} is in limbo. Run `chaotic ritual pending`, "
                f"with {key} as your current project, to see what to do next."
            )
        run = f"{switch}, then `chaotic ritual pending`" if switch else "`chaotic ritual pending`"
        return f"Sprint in project {key} is in limbo. Run {run} to see what to do next."

    def _format_validation_errors(self, detail: list) -> str:
        """Format a list of FastAPI/pydantic validation errors (422 body)
        readably, as `<field>: <message>` lines.

        Deliberately reads only `loc`/`msg` off each error and never
        touches `input`/`ctx`/`value` -- even though the backend's
        RequestValidationError handler already strips those, this stays
        value-blind so a too-short password (or any other field value)
        can never end up dumped to the terminal from here either.
        """
        if not detail:
            return "Validation error."

        lines = []
        for error in detail:
            if not isinstance(error, dict) or "msg" not in error:
                lines.append(str(error))
                continue
            loc = error.get("loc", [])
            field = ".".join(
                str(part) for part in loc if part not in ("body", "query", "path", "header")
            )
            if not field:
                field = ".".join(str(part) for part in loc)
            lines.append(f"{field}: {error['msg']}" if field else str(error["msg"]))
        return "\n".join(lines)

    def _format_ticket_ritual_error(self, detail: dict) -> str:
        """Format a ticket ritual error with actionable hint."""
        issue_id = detail.get("issue_id", "")
        pending = detail.get("pending_rituals", [])

        if not pending:
            return "Ticket has pending rituals."

        # Since CHT-1360 each row carries its attestation state and approval
        # mode: an attested ritual awaiting a human's approval is reported as
        # such rather than as something to attest again, and a GATE ritual
        # (human-completion only; attesting it is refused) gets the
        # `ritual complete` hint instead of the `ritual attest` one.
        def _is_dict(r):
            return isinstance(r, dict)

        awaiting = [r for r in pending if _is_dict(r) and r.get("attestation")]
        gate = [r for r in pending if _is_dict(r) and not r.get("attestation") and r.get("approval_mode") == "gate"]
        todo = [r for r in pending if r not in awaiting and r not in gate]

        # The server lists the rejections this refusal is about, including
        # one this very attempt answered by asking again (already marked
        # superseded on the row, but its reason is the point of the retry).
        listed = {
            x.get("ritual_id"): x for x in (detail.get("rejections") or []) if _is_dict(x)
        }

        def _rejected(r) -> str | None:
            """The rejection's line (CHT-1606): a human sent this ritual
            back; the reason is what to fix before trying again."""
            if not _is_dict(r):
                return None
            rej = r.get("last_rejection") or {}
            if r.get("id") in listed:
                x = listed[r.get("id")]
                by = principal_label(rej.get("rejecter"), x.get("rejected_by_name")) or "a human"
                again = " (asked again; the approvers were notified)" if x.get("asked_again") else ""
                return f"  Rejected by {by}: {x.get('note', '')}{again}"
            if not rej or rej.get("superseded_at"):
                return None
            by = principal_label(rej.get("rejecter"), rej.get("rejected_by_name")) or "a human"
            return f"  Rejected by {by}: {rej.get('note', '')}"

        lines = []
        for r in awaiting:
            att = r.get("attestation") or {}
            by = principal_label(att.get("attester"), att.get("attested_by_name") or att.get("attested_by"))
            mode = r.get("approval_mode")
            who = f" by {by}" if by else ""
            how = f" ({mode})" if mode else ""
            lines.append(f"Attested{who}, awaiting human approval{how}: {r.get('name', 'unknown')}")
        for r in gate:
            name = r.get("name", "unknown")
            lines.append(f"Gate ritual (human completion only): {name}")
            if _rejected(r):
                lines.append(_rejected(r))
            lines.append(f"  A human runs: chaotic ritual complete {name} --ticket {issue_id}")

        if todo:
            # Only show the first unattested ritual — subsequent ones are
            # revealed after the first is attested, to avoid overwhelming
            # the user.
            r = todo[0]
            if isinstance(r, dict):
                name = r.get("name", "unknown")
                prompt = r.get("prompt", "")
                lines.append(f"Pending ritual: {name}")
                if prompt:
                    lines.append(f"  {prompt}")
                if _rejected(r):
                    lines.append(_rejected(r))
                if r.get("claim_before_approval") and "before claiming" in str(detail.get("message", "")):
                    lines.append(
                        "  Attesting it is enough to claim: you can start while a human reviews your note. "
                        "The ticket cannot close until they approve, and a rejection undoes the claim."
                    )
                elif r.get("approval_mode") == "review" and not _rejected(r):
                    # CHT-2133: how review mode works, so a sign-off prompt
                    # does not read as "a human must act before you attest".
                    lines.append(
                        "  Review mode: attesting does not approve it. Your note becomes a request, and "
                        "a human approves or rejects it; if the prompt asks whether someone signed off, "
                        "answer that truthfully in the note."
                    )
                lines.append(
                    f"\nUsage: chaotic ritual attest {name} --ticket {issue_id} --note @FILE (Markdown; or --note - for stdin)"
                )
            else:
                lines.append(f"Pending ritual: {r}")
                lines.append(
                    f"\nUsage: chaotic ritual attest {r} --ticket {issue_id} --note @FILE (Markdown; or --note - for stdin)"
                )
            if len(todo) > 1:
                lines.append(f"\n({len(todo) - 1} more ritual(s) pending after this one)")
        else:
            lines.append(
                "\nNothing more to attest -- a human must approve/complete the ritual(s) above "
                "before this transition can proceed."
            )

        return "\n".join(lines)

    # Auth
    def signup(self, name: str, email: str, password: str, code: str | None = None) -> dict:
        body = {"name": name, "email": email, "password": password}
        if code:
            # The code mailed to an address another account holds (CHT-1793).
            body["verification_code"] = code
        return self._request("POST", "/auth/signup", body)

    def login(self, email: str, password: str) -> dict:
        return self._request("POST", "/auth/login", {"email": email, "password": password})

    def get_me(self, *, as_configured: bool = False, **kwargs) -> dict:
        return self._request("GET", "/auth/me", as_configured=as_configured, **kwargs)

    # Email verification (CHT-1790)
    def request_email_verification(self) -> dict:
        return self._request("POST", "/auth/email-verification")

    def confirm_email_verification(self, code: str) -> dict:
        return self._request("POST", "/auth/email-verification/confirm", {"code": code})

    def change_email(self, email: str, password: str) -> dict:
        return self._request("POST", "/auth/email", {"email": email, "password": password})

    def change_password(self, current_password: str, new_password: str) -> dict:
        return self._request("POST", "/auth/password", {
            "current_password": current_password, "new_password": new_password,
        })

    # Users (CHT-1383)
    def get_user(self, user_id: str) -> dict:
        return self._request("GET", f"/users/{user_id}")

    def update_me(self, **kwargs) -> dict:
        return self._request("PATCH", "/users/me", kwargs)

    def get_quota(self, project_id: str | None = None) -> dict:
        """The pace you asked for, in this project or everywhere, and how
        your weekly AI quota stands (CHT-2371, CHT-2372). A short wait: it
        follows commands whose work is already done."""
        query = f"?{urlencode({'project_id': project_id})}" if project_id else ""
        return self._request("GET", f"/users/me/quota{query}", timeout=3)

    def get_owners(self, project_id: str) -> list:
        """Who looks after what in a project (CHT-2454): each one's rule,
        the paths they build and the paths they review."""
        return self._request("GET", f"/projects/{project_id}/owners")

    def set_owner(self, project_id: str, user_id: str, **change) -> dict:
        """`change`: rule, builds, reviews, always_review; only what is passed changes."""
        return self._request("PATCH", f"/projects/{project_id}/owners/{user_id}", change)

    def tell_owners(self, issue_id: str, files: list[str], review: bool = False) -> dict:
        """Tell the owners whose files a change for this ticket touches."""
        return self._request("POST", f"/issues/{issue_id}/tell-owners", {"files": files, "review": review})

    def clear_owner(self, project_id: str, user_id: str) -> None:
        self._request("DELETE", f"/projects/{project_id}/owners/{user_id}")

    def get_pace(self) -> dict:
        """How fast you asked for work to go (CHT-2372)."""
        return self._request("GET", "/users/me/pace")

    def set_pace(self, words: str, project_id: str | None = None, until: str | int | None = None) -> dict:
        """For one project, or for everything; ``until`` None is the week's reset."""
        body = {"words": words}
        if project_id is not None:
            body["project_id"] = project_id
        if until is not None:
            body["until"] = until
        return self._request("PUT", "/users/me/pace", body)

    def clear_pace(self, project_id: str | None = None) -> dict:
        query = f"?{urlencode({'project_id': project_id})}" if project_id else ""
        return self._request("DELETE", f"/users/me/pace{query}")

    def report_quota(
        self, used_percent: float, resets_at: str | int | None = None, free_reset_until: str | int | None = None,
    ) -> dict:
        body = {"used_percent": used_percent}
        if resets_at is not None:
            body["resets_at"] = resets_at
        if free_reset_until is not None:
            body["free_reset_until"] = free_reset_until
        return self._request("POST", "/users/me/quota", body)

    def upload_avatar(self, data: bytes) -> dict:
        """Upload your own profile picture (CHT-1992)."""
        return self._request("PUT", "/users/me/avatar", content=data)

    def delete_avatar(self) -> dict:
        """Remove your uploaded profile picture (CHT-1992)."""
        return self._request("DELETE", "/users/me/avatar")

    def delete_me(self):
        return self._request("DELETE", "/users/me")

    # API keys
    def list_api_keys(self, skip: int | None = None, limit: int | None = None) -> list:
        return self._request("GET", self._with_query("/api-keys", skip=skip, limit=limit))

    def create_api_key(self, name: str, expires_at: str | None = None) -> dict:
        data = {"name": name}
        if expires_at:
            data["expires_at"] = expires_at
        return self._request("POST", "/api-keys", data)

    def revoke_api_key(self, api_key_id: str):
        return self._request("DELETE", f"/api-keys/{api_key_id}")

    # Connected apps: your own OAuth connections (CHT-1523)
    def list_connections(self) -> list:
        return self._request("GET", "/oauth/connections")

    def revoke_connection(self, connection_id: str):
        return self._request("DELETE", f"/oauth/connections/{connection_id}")

    # Teams
    def create_team(self, name: str, key: str, description: str = None) -> dict:
        data = {"name": name, "key": key}
        if description:
            data["description"] = description
        return self._request("POST", "/teams", data)

    def get_teams(self, *, as_configured: bool = False) -> list:
        return self._request("GET", "/teams", as_configured=as_configured)

    def get_team(self, team_id: str) -> dict:
        return self._request("GET", f"/teams/{team_id}")

    def update_team(self, team_id: str, **kwargs) -> dict:
        return self._request("PATCH", f"/teams/{team_id}", kwargs)

    def delete_team(self, team_id: str):
        return self._request("DELETE", f"/teams/{team_id}")

    # Team members
    def get_team_members(self, team_id: str, skip: int | None = None, limit: int | None = None) -> list:
        return self._request("GET", self._with_query(f"/teams/{team_id}/members", skip=skip, limit=limit))

    def get_team_roster(self, team_id: str, include_idle: bool | None = None) -> list:
        """Everyone on the team, people and agents, with the identity each
        wrote for themselves (CHT-1980). Idle session identities only with
        `include_idle`."""
        return self._request("GET", self._with_query(f"/teams/{team_id}/roster", include_idle=include_idle or None))

    def remove_member(self, team_id: str, user_id: str):
        return self._request("DELETE", f"/teams/{team_id}/members/{user_id}")

    def update_member_role(self, team_id: str, user_id: str, role: str) -> dict:
        return self._request("PATCH", f"/teams/{team_id}/members/{user_id}", {"role": role})

    def transfer_ownership(self, team_id: str, user_id: str) -> dict:
        """Make ``user_id`` an owner and the caller an admin (CHT-1848)."""
        return self._request("POST", f"/teams/{team_id}/transfer-ownership", {"user_id": user_id})

    def get_team_activity(
        self, team_id: str, skip: int | None = None, limit: int | None = None, action: str | None = None,
        before: str | None = None,
    ) -> list:
        """The team's log, newest first; ``before`` (a row id) lists only the rows after it (CHT-1861)."""
        return self._request(
            "GET", self._with_query(
                f"/teams/{team_id}/activity", skip=skip, limit=limit, action=action, before=before,
            ),
        )

    # Invitations
    def invite_member(self, team_id: str, email: str, role: str = "member") -> dict:
        return self._request("POST", f"/teams/{team_id}/invitations", {"email": email, "role": role})

    def get_invitations(self, team_id: str, skip: int | None = None, limit: int | None = None) -> list:
        return self._request("GET", self._with_query(f"/teams/{team_id}/invitations", skip=skip, limit=limit))

    def accept_invitation(self, token: str, code: str | None = None) -> dict:
        path = f"/teams/invitations/{quote(token, safe='')}/accept"
        if code is None:
            return self._request("POST", path)
        return self._request("POST", path, {"code": code})

    def delete_invitation(self, team_id: str, invitation_id: str):
        return self._request("DELETE", f"/teams/{team_id}/invitations/{invitation_id}")

    def issue_invitation_verification_code(self, team_id: str, invitation_id: str) -> dict:
        return self._request(
            "POST", f"/teams/{team_id}/invitations/{quote(invitation_id, safe='')}/verification-code",
        )

    # Projects
    def create_project(self, team_id: str, name: str, key: str, **kwargs) -> dict:
        # CHT-1223: team_id moved from a query param to the URL path.
        data = {"name": name, "key": key, **kwargs}
        return self._request("POST", f"/teams/{team_id}/projects", data)

    def get_projects(
        self, team_id: str, limit: int | None = 1000, skip: int | None = None, *, as_configured: bool = False,
    ) -> list:
        """All of them: the server sends 100 unless asked for more (CHT-2292)."""
        path = self._with_query(f"/teams/{team_id}/projects", skip=skip, limit=limit)
        return self._request("GET", path, **({"as_configured": True} if as_configured else {}))

    def get_project(self, project_id: str, **kwargs) -> dict:
        return self._request("GET", f"/projects/{project_id}", **kwargs)

    def get_version(self) -> dict:
        """GET /api/version: git sha, app version, MCP toolset fingerprint
        and tool count (unauthenticated deploy metadata, CHT-1294)."""
        return self._request("GET", "/version")

    def update_project(self, project_id: str, **kwargs) -> dict:
        return self._request("PATCH", f"/projects/{project_id}", kwargs)

    def delete_project(self, project_id: str):
        return self._request("DELETE", f"/projects/{project_id}")

    # Issues
    def create_issue(self, project_id: str, title: str, **kwargs) -> dict:
        # CHT-1223: project_id moved from a query param to the URL path.
        data = {"title": title, **kwargs}
        return self._request("POST", f"/projects/{project_id}/issues", data)

    def get_issues(self, project_id: str = None, sprint_id: str = None, assignee_id: str = None, status: str = None, priority: str = None, limit: int = None, parent_id: str = None, sort_by: str = None, order: str = None, label: str = None, search: str = None, issue_type: str = None, skip: int = None, exclude_label: str = None, exclude_status: str = None, exclude_priority: str = None, exclude_assignee_id: str = None, exclude_issue_type: str = None, team_id: str = None) -> list:
        params = {}
        if project_id:
            params["project_id"] = project_id
        if team_id:
            params["team_id"] = team_id
        if sprint_id:
            params["sprint_id"] = sprint_id
        if assignee_id:
            params["assignee_id"] = assignee_id
        if limit:
            params["limit"] = limit
        if parent_id:
            params["parent_id"] = parent_id
        if sort_by:
            params["sort_by"] = sort_by
        if order:
            params["order"] = order
        if search:
            params["search"] = search
        if issue_type:
            params["issue_type"] = issue_type
        if skip:
            params["skip"] = skip

        # Build base query with urlencode for single params
        query = urlencode(params) if params else ""

        # Handle comma-separated status values (CHT-502)
        if status:
            status_values = [s.strip() for s in status.split(",")]
            status_params = "&".join([f"status={quote(s)}" for s in status_values])
            query = f"{query}&{status_params}" if query else status_params

        # Handle comma-separated priority values
        if priority:
            priority_values = [p.strip() for p in priority.split(",")]
            priority_params = "&".join([f"priority={quote(p)}" for p in priority_values])
            query = f"{query}&{priority_params}" if query else priority_params

        # Handle comma-separated label values (CHT-696)
        if label:
            label_values = [l.strip() for l in label.split(",")]
            label_params = "&".join([f"label={quote(l)}" for l in label_values])
            query = f"{query}&{label_params}" if query else label_params

        # Exclude filters — comma-separated, repeated query params.
        def _append_multi(key, raw):
            nonlocal query
            if not raw:
                return
            values = [v.strip() for v in raw.split(",") if v.strip()]
            joined = "&".join([f"{key}={quote(v)}" for v in values])
            if joined:
                query = f"{query}&{joined}" if query else joined

        _append_multi("exclude_label", exclude_label)
        _append_multi("exclude_status", exclude_status)
        _append_multi("exclude_priority", exclude_priority)
        _append_multi("exclude_assignee_id", exclude_assignee_id)
        _append_multi("exclude_issue_type", exclude_issue_type)

        return self._request("GET", f"/issues?{query}")

    def get_issue(self, issue_id: str) -> dict:
        return self._request("GET", f"/issues/{issue_id}")

    def get_ready_issues(
        self, project_id: str = None, team_id: str = None,
        mine: bool = False, include_assigned: bool = False, lapsed: bool = False, limit: int = None,
    ) -> list:
        """CHT-1245: 'what can I start right now'. Path-nested per the
        CHT-1223 convention -- new endpoint, no flat query-param route.
        """
        if project_id:
            path = f"/projects/{project_id}/issues/ready"
        elif team_id:
            path = f"/teams/{team_id}/issues/ready"
        else:
            raise ValueError("Must provide project_id or team_id")
        params = {}
        if mine:
            params["mine"] = "true"
        if include_assigned:
            params["include_assigned"] = "true"
        if lapsed:
            params["lapsed"] = "true"
        if limit is not None:
            params["limit"] = limit
        query = urlencode(params)
        return self._request("GET", f"{path}?{query}" if query else path)

    def query_issues(
        self, project_id: str = None, team_id: str = None, where: str = None,
        filter_json: str = None, order: str = None, skip: int = None, limit: int = None,
    ) -> dict:
        """Run an issue query (CHT-1718): ``where`` text and/or the
        ``filter`` structure as JSON. Returns the response envelope
        (``issues``, ``total``, normalized ``query``/``where``/``order``)."""
        if project_id:
            path = f"/projects/{project_id}/issues/query"
        elif team_id:
            path = f"/teams/{team_id}/issues/query"
        else:
            raise ValueError("Must provide project_id or team_id")
        params = {}
        if where:
            params["where"] = where
        if filter_json:
            params["filter"] = filter_json
        if order:
            params["order"] = order
        if skip:
            params["skip"] = skip
        if limit is not None:
            params["limit"] = limit
        query = urlencode(params)
        return self._request("GET", f"{path}?{query}" if query else path)

    def get_issue_by_identifier(self, identifier: str) -> dict:
        try:
            return self._request("GET", f"/issues/identifier/{identifier}")
        except APIError as exc:
            if exc.status_code == 404 and exc.detail == ISSUE_NOT_FOUND_DETAIL:
                raise APIError(
                    issue_not_found_message(identifier), status_code=404, detail=exc.detail,
                    error_code="issue_not_found",
                ) from exc
            raise

    def search_issues(
        self, team_id: str, query: str, project_id: str = None, limit: int = None, status: str = None,
        skip: int | None = None,
    ) -> list:
        url = f"/issues/search?team_id={team_id}&q={quote(query)}"
        if project_id:
            url += f"&project_id={project_id}"
        if limit:
            url += f"&limit={limit}"
        if status:
            url += f"&issue_status={quote(status)}"
        if skip is not None:
            url += f"&skip={skip}"
        return self._request("GET", url)

    def update_issue(self, issue_id: str, *, attest: dict[str, str] | None = None, **kwargs) -> dict:
        """PATCH an issue. ``attest`` ({ritual name: note}) goes with it as
        one write: a refusal records neither (CHT-1472). A server from
        before that ignores the field, and its answer lacks ``attested``;
        the rituals are then attested one by one, and a refused update sent
        again, as this client used to do."""
        if not attest:
            return self._request("PATCH", f"/issues/{issue_id}", kwargs)
        updated = None
        try:
            updated = self._request("PATCH", f"/issues/{issue_id}", {**kwargs, "attest": attest})
            if "attested" in updated:
                return updated
        except APIError as e:
            if e.error_code not in ("ticket_rituals_pending", "claim_rituals_pending") or "attested" in (e.detail or {}):
                raise
        try:
            awaiting = self._attest_one_by_one(issue_id, attest)
        except APIError as e:
            if updated is None or not kwargs:
                raise
            raise APIError(f"{e} The other changes were saved.", status_code=e.status_code,
                           detail=e.detail, error_code=e.error_code) from e
        if updated is None or not kwargs:
            updated = self._request("PATCH", f"/issues/{issue_id}", kwargs)
        return {**updated, "attested": list(attest), "awaiting_approval": awaiting or None}

    def _attest_one_by_one(self, issue_id: str, attest: dict[str, str]) -> list[str]:
        """For servers that do not take ``attest`` on an update. Returns
        the names that wait for a person's approval."""
        awaiting = []
        rituals = self.get_pending_issue_rituals(issue_id) or {}
        pending = {r["name"]: r for r in rituals.get("pending_rituals") or []}
        completed = {r["name"] for r in rituals.get("completed_rituals") or []}
        for name, note in attest.items():
            ritual = pending.get(name)
            if ritual is None and name not in completed:
                known = ", ".join(sorted(pending)) or "none"
                raise APIError(f"Not a pending ticket ritual: {name}. Pending: {known}.", status_code=400)
            if ritual is None:
                continue
            if ritual.get("approval_mode") == "review":
                awaiting.append(name)
            if ritual.get("attestation"):
                continue
            if ritual.get("approval_mode") == "gate":
                self.complete_gate_ritual_for_issue(ritual["id"], issue_id, note)
            else:
                self.attest_ritual_for_issue(ritual["id"], issue_id, note)
        return awaiting

    def batch_update_issues(self, issue_ids: list[str], **fields) -> list:
        """POST /issues/batch-update: the safe fields (priority, estimate,
        label_ids, add_label_ids) on up to 200 issues at once (CHT-1383).
        Status, assignee and sprint changes go through update_issue."""
        return self._request("POST", "/issues/batch-update", {"issue_ids": issue_ids, **fields})

    def delete_issue(self, issue_id: str):
        return self._request("DELETE", f"/issues/{issue_id}")

    # Description revisions
    def get_issue_description_revisions(
        self, issue_id: str, limit: int | None = None, skip: int | None = None,
    ) -> list:
        return self._request(
            "GET", self._with_query(f"/issues/{issue_id}/description-revisions", skip=skip, limit=limit),
        )

    def get_issue_description_revision(self, issue_id: str, version: int) -> dict:
        return self._request("GET", f"/issues/{issue_id}/description-revisions/{version}")

    # Epic progress (CHT-1902): every epic with its progress, in one read.
    def get_project_epic_progress(self, project_id: str, sprint_window: int | None = None) -> dict:
        return self._request(
            "GET", self._with_query(f"/projects/{project_id}/epics", sprint_window=sprint_window),
        )

    def get_team_epic_progress(self, team_id: str, sprint_window: int | None = None) -> dict:
        return self._request(
            "GET", self._with_query(f"/teams/{team_id}/epics", sprint_window=sprint_window),
        )

    # Sub-issues
    def get_sub_issues(self, issue_id: str, limit: int | None = None, skip: int | None = None) -> list:
        return self._request("GET", self._with_query(f"/issues/{issue_id}/sub-issues", skip=skip, limit=limit))

    # Relations
    def get_relations(self, issue_id: str, skip: int | None = None, limit: int | None = None) -> list:
        return self._request("GET", self._with_query(f"/issues/{issue_id}/relations", skip=skip, limit=limit))

    def create_relation(self, issue_id: str, related_issue_id: str, relation_type: str = "blocks") -> dict:
        return self._request("POST", f"/issues/{issue_id}/relations", {
            "related_issue_id": related_issue_id,
            "relation_type": relation_type
        })

    def delete_relation(self, issue_id: str, relation_id: str):
        return self._request("DELETE", f"/issues/{issue_id}/relations/{relation_id}")

    def move_issue(
        self, issue_id: str, project_id: str, *, with_children: bool = False, dry_run: bool = False,
    ) -> dict:
        """Move an issue to another project of its team (CHT-2106)."""
        return self._request("POST", f"/issues/{issue_id}/move", {
            "project_id": project_id,
            "with_children": with_children,
            "dry_run": dry_run,
        })

    # Comments
    def create_comment(self, issue_id: str, content: str) -> dict:
        return self._request("POST", f"/issues/{issue_id}/comments", {"content": content})

    # Attachments (CHT-1996)
    def upload_attachment(
        self, issue_id: str, data: bytes, filename: str | None = None, comment_id: str | None = None,
    ) -> dict:
        """Attach a file to an issue: the raw bytes as the body, which the
        server identifies by their content. Sent with an Idempotency-Key
        and a Content-Length, so a resend after a lost answer stores it
        once."""
        path = self._with_query(f"/issues/{issue_id}/attachments", filename=filename, comment_id=comment_id)
        return self._request("POST", path, content=data)

    def list_attachments(self, issue_id: str) -> list:
        return self._request("GET", f"/issues/{issue_id}/attachments")

    def download_attachment(self, attachment_id: str) -> dict:
        """An attachment's bytes, as {"content", "content_type",
        "filename"}: the name the server gave in Content-Disposition."""
        result = self._request("GET", f"/attachments/{attachment_id}/content", raw=True)
        return {**result, "filename": disposition_filename(result.get("content_disposition"))}

    def delete_attachment(self, attachment_id: str):
        return self._request("DELETE", f"/attachments/{attachment_id}")

    def get_project_attachments(
        self, project_id: str, *, sort: str | None = None, closed: bool | None = None,
        skip: int | None = None, limit: int | None = None,
    ) -> dict:
        """What a project's attachments take, and a page of them with the
        ticket each is on (CHT-2409)."""
        return self._request("GET", self._with_query(
            f"/projects/{project_id}/attachments", sort=sort, closed=closed, skip=skip, limit=limit,
        ))

    def clear_project_attachments(self, project_id: str, closed_before: str, dry_run: bool = True) -> dict:
        """Delete the files on tickets closed before ``closed_before`` (an
        ISO time), or with ``dry_run`` say what would go (CHT-2409)."""
        return self._request(
            "POST", f"/projects/{project_id}/attachments/clear",
            {"closed_before": closed_before, "dry_run": dry_run},
        )

    def get_comments(
        self, issue_id: str, limit: int | None = None, skip: int | None = None,
        *, after: str | None = None, since: str | None = None,
    ) -> list:
        """An issue's comments, oldest first; `after` (a comment id) and
        `since` (ISO time) start later (CHT-2249)."""
        return self._request("GET", self._with_query(
            f"/issues/{issue_id}/comments", skip=skip, limit=limit, after=after, since=since,
        ))

    def update_comment(self, issue_id: str, comment_id: str, content: str) -> dict:
        return self._request("PATCH", f"/issues/{issue_id}/comments/{comment_id}", {"content": content})

    def delete_comment(self, issue_id: str, comment_id: str):
        return self._request("DELETE", f"/issues/{issue_id}/comments/{comment_id}")

    # Activities
    def get_issue_activities(self, issue_id: str, skip: int | None = None, limit: int | None = None) -> list:
        """The activity log of one issue (CHT-1383)."""
        return self._request("GET", self._with_query(f"/issues/{issue_id}/activities", skip=skip, limit=limit))

    def get_team_activities(
        self, team_id: str, skip: int = 0, limit: int = 20,
        project_id: str | None = None, *,
        issue_id: str | None = None, document_id: str | None = None,
        since: str | None = None, for_me: bool = False, user_id: str | None = None,
    ) -> list:
        """The team's activity feed, newest first. `issue_id` /
        `document_id` narrow it to one entity and `since` (ISO time) to
        rows at or after it (CHT-2244); `for_me` to issue comments
        addressed to the caller or to nobody (CHT-2248); `user_id` to one
        principal's rows, each comment with its `recipients` (CHT-2252).
        A server that predates them ignores them, so callers still
        filter what comes back."""
        query: dict = {"team_id": team_id, "skip": skip, "limit": limit}
        if project_id is not None:
            query["project_id"] = project_id
        if issue_id is not None:
            query["issue_id"] = issue_id
        if document_id is not None:
            query["document_id"] = document_id
        if since is not None:
            query["since"] = since
        if for_me:
            query["for_me"] = "true"
        if user_id is not None:
            query["user_id"] = user_id
        params = urlencode(query)
        return self._request("GET", f"/issues/activities?{params}")

    def get_team_presence(self, team_id: str) -> dict:
        """Where each of the team's agents last polled `chaotic await`, and
        since when the server has been noting it (CHT-2252)."""
        return self._request("GET", f"/teams/{team_id}/presence")

    # Comments (team-wide)
    def get_team_comments(
        self, team_id: str, skip: int = 0, limit: int = 50, project_id: str | None = None,
    ) -> list:
        query: dict = {"team_id": team_id, "skip": skip, "limit": limit}
        if project_id is not None:
            query["project_id"] = project_id
        params = urlencode(query)
        return self._request("GET", f"/issues/comments?{params}")

    # Sprints
    def get_sprints(
        self, project_id: str, status: str = None, skip: int | None = None, limit: int | None = None,
    ) -> list:
        # CHT-1223: project_id moved from a query param to the URL path.
        return self._request("GET", self._with_query(
            f"/projects/{project_id}/sprints", sprint_status=status or None, skip=skip, limit=limit,
        ))

    def create_sprint(self, project_id: str, name: str, **kwargs) -> dict:
        data = {"name": name, **kwargs}
        return self._request("POST", f"/projects/{project_id}/sprints", data)

    def get_sprint(self, sprint_id: str) -> dict:
        return self._request("GET", f"/sprints/{sprint_id}")

    def update_sprint(self, sprint_id: str, **kwargs) -> dict:
        return self._request("PATCH", f"/sprints/{sprint_id}", kwargs)

    def close_sprint(self, sprint_id: str) -> dict:
        return self._request("POST", f"/sprints/{sprint_id}/close")

    def get_sprint_transactions(self, sprint_id: str, skip: int | None = None, limit: int | None = None) -> list:
        return self._request("GET", self._with_query(f"/sprints/{sprint_id}/transactions", skip=skip, limit=limit))

    # Documents
    def create_document(self, team_id: str, title: str, **kwargs) -> dict:
        # CHT-1223: team_id moved from a query param to the URL path.
        data = {"title": title, **kwargs}
        return self._request("POST", f"/teams/{team_id}/documents", data)

    def get_documents(
        self, team_id: str, project_id: str = None, sprint_id: str = None, search: str = None,
        limit: int | None = None, skip: int | None = None,
    ) -> list:
        return self._request("GET", self._with_query(
            f"/teams/{team_id}/documents",
            project_id=project_id or None, sprint_id=sprint_id or None, search=search or None,
            skip=skip, limit=limit,
        ))

    def get_document(self, document_id: str) -> dict:
        return self._request("GET", f"/documents/{document_id}")

    def update_document(self, document_id: str, **kwargs) -> dict:
        return self._request("PATCH", f"/documents/{document_id}", kwargs)

    def delete_document(self, document_id: str):
        return self._request("DELETE", f"/documents/{document_id}")

    # Document revisions
    def get_document_revisions(
        self, document_id: str, limit: int | None = None, skip: int | None = None,
    ) -> list:
        return self._request("GET", self._with_query(f"/documents/{document_id}/revisions", skip=skip, limit=limit))

    def get_document_revision(self, document_id: str, version: int) -> dict:
        return self._request("GET", f"/documents/{document_id}/revisions/{version}")

    # Document-Issue Links
    def get_document_issues(self, document_id: str) -> list:
        return self._request("GET", f"/documents/{document_id}/issues")

    def link_document_to_issue(self, document_id: str, issue_id: str) -> dict:
        return self._request("POST", f"/documents/{document_id}/issues/{issue_id}")

    def unlink_document_from_issue(self, document_id: str, issue_id: str):
        return self._request("DELETE", f"/documents/{document_id}/issues/{issue_id}")

    def get_document_comments(self, document_id: str, skip: int | None = None, limit: int | None = None) -> list:
        return self._request("GET", self._with_query(f"/documents/{document_id}/comments", skip=skip, limit=limit))

    def create_document_comment(self, document_id: str, content: str) -> dict:
        return self._request("POST", f"/documents/{document_id}/comments", {"content": content})

    def update_document_comment(self, document_id: str, comment_id: str, content: str) -> dict:
        return self._request("PATCH", f"/documents/{document_id}/comments/{comment_id}", {"content": content})

    def delete_document_comment(self, document_id: str, comment_id: str):
        return self._request("DELETE", f"/documents/{document_id}/comments/{comment_id}")

    def get_issue_documents(self, issue_id: str) -> list:
        return self._request("GET", f"/issues/{issue_id}/documents")

    # Document labels (CHT-1383)
    def get_document_labels(self, document_id: str) -> list:
        return self._request("GET", f"/documents/{document_id}/labels")

    def add_label_to_document(self, document_id: str, label_id: str) -> dict:
        return self._request("POST", f"/documents/{document_id}/labels/{label_id}")

    def remove_label_from_document(self, document_id: str, label_id: str):
        return self._request("DELETE", f"/documents/{document_id}/labels/{label_id}")

    # Labels
    def create_label(self, team_id: str, name: str, **kwargs) -> dict:
        # CHT-1223: team_id moved from a query param to the URL path.
        data = {"name": name, **kwargs}
        return self._request("POST", f"/teams/{team_id}/labels", data)

    def get_labels(self, team_id: str, limit: int | None = None, skip: int | None = None) -> list:
        return self._request("GET", self._with_query(f"/teams/{team_id}/labels", skip=skip, limit=limit))

    def get_label(self, label_id: str) -> dict:
        return self._request("GET", f"/labels/{label_id}")

    def update_label(self, label_id: str, **kwargs) -> dict:
        return self._request("PATCH", f"/labels/{label_id}", kwargs)

    def delete_label(self, label_id: str):
        return self._request("DELETE", f"/labels/{label_id}")

    def add_label_to_issue(self, issue_id: str, label_id: str) -> dict:
        """Add a label to an issue."""
        return self._request("POST", f"/issues/{issue_id}/labels", {"label_id": label_id})

    def remove_label_from_issue(self, issue_id: str, label_id: str) -> dict:
        """Remove a label from an issue."""
        return self._request("DELETE", f"/issues/{issue_id}/labels/{label_id}")

    # Rituals
    def get_ritual(self, ritual_id: str) -> dict:
        return self._request("GET", f"/rituals/{ritual_id}")

    def get_pending_approvals(self, project_id: str) -> list:
        return self._request("GET", f"/rituals/pending-approvals?project_id={project_id}")

    def approve_issue_attestation(self, ritual_id: str, issue_id: str, note: str | None = None) -> dict:
        return self._request("POST", f"/rituals/{ritual_id}/approve-issue/{issue_id}", {"note": note} if note else {})

    def get_rituals(
        self, project_id: str, include_inactive: bool = False,
        skip: int | None = None, limit: int | None = None,
    ) -> list:
        # CHT-1223: project_id moved from a query param to the URL path.
        return self._request("GET", self._with_query(
            f"/projects/{project_id}/rituals",
            include_inactive=True if include_inactive else None, skip=skip, limit=limit,
        ))

    def get_ritual_history(self, project_id: str, skip: int = 0, limit: int = 50) -> list:
        return self._request("GET", f"/rituals/history?project_id={project_id}&skip={skip}&limit={limit}")

    def get_limbo_status(self, project_id: str) -> dict:
        return self._request("GET", f"/rituals/limbo?project_id={project_id}")

    def get_pending_gates(self, project_id: str) -> list:
        """A project's issues with an open GATE ritual awaiting a human (CHT-1383)."""
        return self._request("GET", f"/rituals/pending-gates?project_id={project_id}")

    def force_clear_limbo(self, project_id: str) -> dict:
        return self._request("POST", f"/rituals/force-clear-limbo?project_id={project_id}", {})

    def force_clear_ticket_limbo(self, issue_id: str) -> dict:
        return self._request("POST", f"/rituals/force-clear-ticket-limbo?issue_id={issue_id}", {})

    def create_ritual(self, project_id: str, name: str, prompt: str, **kwargs) -> dict:
        # CHT-1223: project_id moved from a query param to the URL path.
        data = {"name": name, "prompt": prompt, **kwargs}
        return self._request("POST", f"/projects/{project_id}/rituals", data)

    def update_ritual(self, ritual_id: str, **kwargs) -> dict:
        """Update a ritual. Accepts prompt, name, approval_mode, trigger,
        artifact, owner_review (None unsets either: null is a value there)."""
        data = {k: v for k, v in kwargs.items() if v is not None or k in ("artifact", "owner_review")}
        return self._request("PATCH", f"/rituals/{ritual_id}", data)

    def delete_ritual(self, ritual_id: str) -> None:
        """Delete (deactivate) a ritual."""
        self._request("DELETE", f"/rituals/{ritual_id}")

    @staticmethod
    def _attestation_body(note: str | None, document_id: str | None, url: str | None) -> dict:
        """The attestation request body: the note and, for a ritual that
        declares an artifact, the document id or URL it binds to (CHT-1359)."""
        data = {}
        if note:
            data["note"] = note
        if document_id:
            data["document_id"] = document_id
        if url:
            data["url"] = url
        return data

    def attest_ritual(
        self, ritual_id: str, project_id: str, note: str = None,
        document_id: str | None = None, url: str | None = None,
    ) -> dict:
        return self._request(
            "POST", f"/rituals/{ritual_id}/attest?project_id={project_id}",
            self._attestation_body(note, document_id, url),
        )

    def approve_ritual(self, ritual_id: str, project_id: str, note: str | None = None) -> dict:
        return self._request(
            "POST", f"/rituals/{ritual_id}/approve?project_id={project_id}", {"note": note} if note else {},
        )

    def complete_gate_ritual(
        self, ritual_id: str, project_id: str, note: str = None,
        document_id: str | None = None, url: str | None = None,
    ) -> dict:
        return self._request(
            "POST", f"/rituals/{ritual_id}/complete?project_id={project_id}",
            self._attestation_body(note, document_id, url),
        )

    def get_pending_issue_rituals(self, issue_id: str) -> dict:
        return self._request("GET", f"/rituals/issue/{issue_id}/pending")

    def attest_ritual_for_issue(
        self, ritual_id: str, issue_id: str, note: str = None,
        document_id: str | None = None, url: str | None = None,
    ) -> dict:
        return self._request(
            "POST", f"/rituals/{ritual_id}/attest-issue/{issue_id}",
            self._attestation_body(note, document_id, url),
        )

    def complete_gate_ritual_for_issue(
        self, ritual_id: str, issue_id: str, note: str = None,
        document_id: str | None = None, url: str | None = None,
    ) -> dict:
        return self._request(
            "POST", f"/rituals/{ritual_id}/complete-issue/{issue_id}",
            self._attestation_body(note, document_id, url),
        )

    def reject_ritual_for_issue(self, ritual_id: str, issue_id: str, note: str) -> dict:
        """Send a ticket's GATE request or REVIEW attestation back with a
        reason (CHT-1606). Human team admins only, like approve."""
        return self._request("POST", f"/rituals/{ritual_id}/reject-issue/{issue_id}", {"note": note})

    # Ritual Groups
    def get_ritual_groups(self, project_id: str, skip: int | None = None, limit: int | None = None) -> list:
        return self._request("GET", self._with_query("/rituals/groups", project_id=project_id, skip=skip, limit=limit))

    def get_ritual_group(self, group_id: str) -> dict:
        return self._request("GET", f"/rituals/groups/{group_id}")

    def create_ritual_group(self, project_id: str, name: str, selection_mode: str = "random_one") -> dict:
        data = {"name": name, "selection_mode": selection_mode}
        return self._request("POST", f"/rituals/groups?project_id={project_id}", data)

    def update_ritual_group(self, group_id: str, **kwargs) -> dict:
        data = {k: v for k, v in kwargs.items() if v is not None}
        return self._request("PATCH", f"/rituals/groups/{group_id}", data)

    def delete_ritual_group(self, group_id: str) -> None:
        self._request("DELETE", f"/rituals/groups/{group_id}")

    def get_current_sprint(self, project_id: str) -> dict:
        return self._request("GET", f"/sprints/current?project_id={project_id}")

    # Agents
    @staticmethod
    def _agent_body(name: str, can_register: bool) -> dict:
        # `can_register` only when asked for, so the body stays what an
        # older server accepts (CHT-1600).
        return {"name": name, "can_register": True} if can_register else {"name": name}

    def create_team_agent(self, team_id: str, name: str, can_register: bool = False) -> dict:
        """Create a team-scoped agent (a registrar with `can_register`)."""
        return self._request("POST", f"/teams/{team_id}/agents", self._agent_body(name, can_register))

    def create_project_agent(self, project_id: str, name: str, can_register: bool = False) -> dict:
        """Create a project-scoped agent (a registrar with `can_register`)."""
        return self._request("POST", f"/projects/{project_id}/agents", self._agent_body(name, can_register))

    def register_agent(self, external_ref: str, *, anonymous: bool = False, **kwargs) -> dict:
        """Get or create the session identity this registrar knows by
        `external_ref` and mint it a fresh expiring key (CHT-1498).
        kwargs: name, project_id, team_id (a person's call only).

        Always sent with the configured credential, never a session
        identity's key: the caller is the registrar (CHT-1499)."""
        body = {"external_ref": external_ref, **{k: v for k, v in kwargs.items() if v is not None}}
        return self._request("POST", "/agents/register", body, as_configured=True, anonymous=anonymous)

    def get_team_agents(self, team_id: str, hide_idle: bool | None = None) -> list:
        """List a team's agents. Every caller that resolves a name or id
        wants them all; `hide_idle` leaves out idle session identities
        (CHT-1501), which only `agent list` asks for."""
        return self._request("GET", self._with_query(f"/teams/{team_id}/agents", hide_idle=hide_idle or None))

    def get_agent(self, agent_id: str) -> dict:
        """Get agent by ID."""
        return self._request("GET", f"/agents/{agent_id}")

    def update_agent(self, agent_id: str, **kwargs) -> dict:
        """Update an agent's name, avatar or `can_register` (registrar)."""
        return self._request("PATCH", f"/agents/{agent_id}", kwargs)

    def upload_agent_avatar(self, agent_id: str, data: bytes) -> dict:
        """Upload an agent's profile picture as its owner, a team admin or
        the agent itself (CHT-2045)."""
        return self._request("PUT", f"/agents/{agent_id}/avatar", content=data)

    def delete_agent_avatar(self, agent_id: str) -> dict:
        """Remove an agent's uploaded profile picture (CHT-2045)."""
        return self._request("DELETE", f"/agents/{agent_id}/avatar")

    def delete_agent(self, agent_id: str):
        """Delete an agent."""
        return self._request("DELETE", f"/agents/{agent_id}")

    def deactivate_agent(self, agent_id: str) -> dict:
        """Deactivate an agent: revoke its keys, keep its authored work."""
        return self._request("POST", f"/agents/{agent_id}/deactivate")

    def reactivate_agent(self, agent_id: str) -> dict:
        """Reactivate a deactivated agent (its old keys stay revoked)."""
        return self._request("POST", f"/agents/{agent_id}/reactivate")

    def create_agent_key(self, agent_id: str) -> dict:
        """Mint a new API key for an existing agent."""
        return self._request("POST", f"/agents/{agent_id}/keys")

    def list_agent_keys(self, agent_id: str) -> list:
        """Every key that signs in as the agent, active or revoked."""
        return self._request("GET", f"/agents/{agent_id}/keys")

    # Inbox (CHT-1250)
    def get_inbox(
        self, team_id: str | None, unread: bool = False, skip: int = 0, limit: int = 50,
        kind: list[str] | None = None, include_archived: bool = False, before: str | None = None,
    ) -> list:
        """List the current user's inbox entries (every team when team_id is
        None), optionally only those of the given kinds (CHT-2031), and
        with include_archived the archived ones still waiting (CHT-2032).
        ``before`` (an entry id) lists only the entries after it (CHT-1861)."""
        params: dict = {"skip": skip, "limit": limit}
        if team_id is not None:
            params["team_id"] = team_id
        if unread:
            params["unread"] = "true"
        if kind:
            params["kind"] = list(kind)
        if include_archived:
            params["include_archived"] = "true"
        if before is not None:
            params["before"] = before
        query = urlencode(params, doseq=True)
        return self._request("GET", f"/inbox?{query}")

    def get_inbox_unread_count(self, team_id: str) -> dict:
        return self._request("GET", f"/inbox/unread-count?team_id={team_id}")

    def mark_inbox_read(self, entry_id: str) -> dict:
        return self._request("POST", f"/inbox/{entry_id}/read", {})

    def archive_inbox_entry(self, entry_id: str) -> dict:
        return self._request("POST", f"/inbox/{entry_id}/archive", {})

    def mark_all_inbox_read(self, team_id: str | None = None) -> dict:
        path = "/inbox/mark-all-read"
        if team_id is not None:
            path += f"?team_id={team_id}"
        return self._request("POST", path, {})

    # Templates (CHT-1259)
    def create_template(
        self, team_id: str, name: str, body: dict, description: str | None = None,
    ) -> dict:
        """Create a template from an explicit body (the import path)."""
        data = {"name": name, "body": body}
        if description:
            data["description"] = description
        return self._request("POST", f"/teams/{team_id}/templates", data)

    def create_template_from_project(
        self, team_id: str, name: str, project_id: str, description: str | None = None,
    ) -> dict:
        """Create a template by snapshotting a project's rituals + settings."""
        data = {"name": name, "project_id": project_id}
        if description:
            data["description"] = description
        return self._request("POST", f"/teams/{team_id}/templates/from-project", data)

    def get_templates(self, team_id: str) -> list:
        return self._request("GET", f"/teams/{team_id}/templates")

    def get_template(self, template_id: str) -> dict:
        return self._request("GET", f"/templates/{template_id}")

    def delete_template(self, template_id: str) -> None:
        self._request("DELETE", f"/templates/{template_id}")

    def apply_template(
        self,
        template_id: str,
        project_id: str,
        update_rituals: list | None = None,
        update_all: bool = False,
        dry_run: bool = False,
    ) -> dict:
        """Apply a template to a project; returns the structured change report."""
        data = {
            "project_id": project_id,
            "update_rituals": update_rituals or [],
            "update_all": update_all,
            "dry_run": dry_run,
        }
        return self._request("POST", f"/templates/{template_id}/apply", data)


client = Client()
