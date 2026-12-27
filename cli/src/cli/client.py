"""API client for CLI."""
import logging
import re
import time
import uuid
import httpx

from .output import at_a_terminal
from urllib.parse import unquote, urlencode
from chaotic_mcp_tools.limbo import ONE_ANSWER, owed
from cli.config import get_api_url, get_token, get_api_key
from cli import session_identity
from cli.api_errors import APIError, WriteOutcomeUnknown, issue_not_found_message  # noqa: F401 - and for its callers
from cli.principals import principal_label
from cli.routes import Routes, disposition_filename  # noqa: F401 - and for its callers
from cli.web_links import reachable_answer

logger = logging.getLogger(__name__)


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
    ("POST", "/rituals/{ritual_id}/claim"),
    ("POST", "/rituals/{ritual_id}/attest-issue/{issue_id}"),
    ("POST", "/sprints/{sprint_id}/close"),
    ("POST", "/documents/{document_id}/comments"),
    ("POST", "/projects/{project_id}/rooms"),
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


class Client(Routes):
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
        if {".", ".."} & set(unquote(re.split("[?#]", path)[0]).split("/")):
            # httpx would fold it, or a proxy that decodes %2e first, and
            # /teams/T/crews/.. is /teams/T (CHT-2625).
            raise APIError("Nothing here is named '.' or '..'.", error_code="not_found")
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
        pending` reads the current project, which may be another one. Where
        the crew is settling it in a room, say where (CHT-2629)."""
        said = cls._limbo_words(detail)
        rituals = [r for r in detail.get("pending_rituals") or [] if isinstance(r, dict)]
        if rituals:
            said = "\n".join([said, ONE_ANSWER, *owed(rituals)])
        room = detail.get("room_id")
        between = "\n" if rituals else " "
        return f"{said}{between}The crew is settling it in a room: `chaotic room join {room}`." if room else said

    @classmethod
    def _limbo_words(cls, detail: dict) -> str:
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


client = Client()
