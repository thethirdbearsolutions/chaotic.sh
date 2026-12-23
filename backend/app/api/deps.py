"""API dependencies."""
from collections.abc import AsyncIterator
from typing import Annotated
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from app.oxyde_models.user import OxydeUser as User
from app.auth.access import Access, access_of, authorize
from app.auth.actor import INTERACTIVE_HEADER, interactive_header, set_actor
from app.auth.reach import (  # noqa: F401 -- the rules; routes import them from here
    accessible_project_ids,
    agent_refusal,
    can_access_document,
    can_manage_agent,
    can_read_team_data,
    check_user_project_access,
    confined_project_id,
    is_eligible_project_member,
    is_in_team_directory,
    is_project_scoped_agent,
    project_access_sql,
)
from app.config import get_settings
from app.auth.credentials import CredentialError, CredentialKind, Principal, classify, rest_resolver
from app.services.api_key_service import APIKeyService
from app.utils.security import is_web_login

security = HTTPBearer(auto_error=False)

# The registrar's key in a header of its own (CHT-1906), so a cloud
# environment can keep it as a network secret: its proxy sets one header
# on every request to the server, and if that header were Authorization
# it would overwrite every session key with the registrar's.
REGISTRAR_KEY_HEADER = "X-Chaotic-Registrar-Key"

# An API key in a header of its own (CHT-1913). A cloud environment's
# proxy that injects a network secret for a host also drops the client's
# own Authorization header on that host, so a session key sent there never
# arrives. The CLI's header mode sends it here instead.
KEY_HEADER = "X-Chaotic-Key"


def _not_a_key(header: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail={
            "error_code": "registrar_header_not_a_key" if header == REGISTRAR_KEY_HEADER else "key_header_not_a_key",
            "message": (
                f"{header} takes a registrar's API key (ck_...)." if header == REGISTRAR_KEY_HEADER
                else f"{header} takes an API key (ck_...)."
            ),
        },
        headers={"WWW-Authenticate": "Bearer"},
    )


def _single_header(request: Request, header: str) -> str:
    """The header's one non-empty value, or "". Sent twice, or folded into
    one comma-separated value (a proxy that appends rather than replaces),
    is a 400: which key is meant is not ours to guess."""
    values = [v.strip() for v in request.headers.getlist(header) if v.strip()]
    if len(values) > 1 or any("," in v for v in values):
        code = "registrar_header_repeated" if header == REGISTRAR_KEY_HEADER else "key_header_repeated"
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error_code": code, "message": f"Send {header} once: this request carries it more than once."},
        )
    value = values[0] if values else ""
    if value and classify(value) is not CredentialKind.API_KEY:
        raise _not_a_key(header)
    return value


def presented(request: Request, credentials: HTTPAuthorizationCredentials | None) -> tuple[str | None, str | None]:
    """The credential this request authenticates with, and the header it
    came from when that is not Authorization (None when it is).

    In order:

    1. On a ``@registers`` route (``POST /agents/register``) only, a
       non-empty ``X-Chaotic-Registrar-Key`` (CHT-1906). A proxy that
       injects it adds it to every request, beside the session's own key;
       on register the registrar is the caller that matters (a session
       identity cannot register anyway), and everywhere else it is
       ignored, never authenticating and never refused.
    2. ``Authorization: Bearer``, so nothing changes for a client that
       sends it.
    3. ``X-Chaotic-Key: ck_...`` (CHT-1913), on every route, exactly as
       if it were the bearer: same resolver, same registrar and scope
       rules. Only read when there is no Authorization, so it never
       overrides one; an API key only, never a login or OAuth token.
    """
    if access_of(request.scope.get("endpoint")) is Access.REGISTER:
        registrar_key = _single_header(request, REGISTRAR_KEY_HEADER)
        if registrar_key:
            return registrar_key, REGISTRAR_KEY_HEADER
    if credentials:
        return credentials.credentials, None
    if "authorization" in request.headers:
        # Some other Authorization (Basic, another scheme, an empty
        # Bearer): left to the resolver as it always was. The key header
        # is read only when there is no Authorization at all.
        return None, None
    key = _single_header(request, KEY_HEADER)
    if key:
        return key, KEY_HEADER
    return None, None


def presented_credential(request: Request, credentials: HTTPAuthorizationCredentials | None) -> str | None:
    """The credential ``presented`` picks, without where it came from."""
    return presented(request, credentials)[0]


async def _sign_in(request: Request, credentials: HTTPAuthorizationCredentials | None) -> Principal:
    """Whoever the request's credential stands for, if they may call its
    route at all; else REST's 401 or 403."""
    credential, source = presented(request, credentials)
    try:
        principal = await rest_resolver.resolve(credential)
    except CredentialError as exc:
        error = _http_error(exc)
        if source:
            # Say where the refused key came from: a direct caller may not
            # know a proxy or the CLI's header mode put it there.
            error.detail = f"{exc.detail} (from {source})"
        raise error from None
    # The matched route's endpoint function (Starlette puts it in the
    # scope when routing), classified @reads/@writes/@registers
    # (app.auth.access, CHT-1561). Every authenticated REST route depends
    # on get_current_user, so this is the one place the registrar rule and
    # the scope rule (CHT-1562) need.
    authorize(principal, request.scope.get("endpoint"))
    return principal


async def get_current_user(
    request: Request,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(security)],
) -> User:
    """Get current authenticated user via JWT token or API key. The
    credential itself is resolved by ``app.auth.credentials`` (CHT-1560),
    shared with /mcp; this maps its failure to REST's 401/403. Which
    header it comes from: ``presented_credential``."""
    principal = await _sign_in(request, credentials)
    # For a route that needs more than the user: which credential this
    # request came with (CurrentPrincipal).
    request.state.principal = principal
    # Who is acting, for the code below the route (CHT-1432): reset at
    # the end of the request by ActorScopeMiddleware.
    set_actor(principal, interactive=interactive_header(request.headers.get(INTERACTIVE_HEADER)))
    return principal.user


async def check_sign_in_again(request: Request) -> None:
    """For a request whose body is read after it signed in: refuse it as a
    new one would be, once the body has arrived (CHT-2579). A route that
    declares a JSON body needs none of this: FastAPI reads that first."""
    await _sign_in(request, await security(request))


async def body_of(request: Request) -> AsyncIterator[bytes]:
    """The request's body as it arrives, for a route that reads it after
    its checks (an upload), and then ``check_sign_in_again``. The route
    repeats its own check of the row before it saves."""
    if hasattr(request, "_body"):  # an Idempotency-Key read it, and checked
        yield await request.body()
        return
    async for chunk in request.stream():
        yield chunk
    await check_sign_in_again(request)


def _http_error(exc: CredentialError) -> HTTPException:
    """REST's answer to a credential that did not resolve: the resolver's
    detail, with a Bearer challenge on a 401. With ``OAUTH_ENABLED`` on, a
    failed OAuth access token gets RFC 6750's ``error="invalid_token"``
    (refresh or re-authorize, CHT-1576); every other failure, and every
    failure with the flag off, keeps the bare challenge it always had."""
    if exc.status_code == status.HTTP_401_UNAUTHORIZED:
        invalid_token = exc.kind is CredentialKind.OAUTH_ACCESS and get_settings().oauth_enabled
        challenge = 'Bearer error="invalid_token"' if invalid_token else "Bearer"
        return HTTPException(
            status_code=exc.status_code,
            detail=exc.detail,
            headers={"WWW-Authenticate": challenge},
        )
    return HTTPException(status_code=exc.status_code, detail=exc.detail)


async def get_api_key_record(
    request: Request,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(security)],
):
    """The key row behind this request's `ck_...` key (the one
    ``presented_credential`` picks), or None for a JWT. Only meaningful
    alongside CurrentUser, which has already validated the token."""
    credential = presented_credential(request, credentials)
    if not credential or classify(credential) is not CredentialKind.API_KEY:
        return None
    api_key, _legacy = await APIKeyService().find_by_key(credential)
    return api_key


CurrentUser = Annotated[User, Depends(get_current_user)]


async def get_current_principal(request: Request, user: CurrentUser) -> Principal:
    """The resolved credential behind CurrentUser: the session or key
    the request came with, as well as its user. Resolved once, by
    get_current_user, which this depends on."""
    return request.state.principal


CurrentPrincipal = Annotated[Principal, Depends(get_current_principal)]


async def get_auth_method(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(security)],
) -> str:
    """Get the authentication method used (jwt, api_key or oauth).

    This is used to distinguish human requests (JWT from web UI login) from
    agent requests (API keys from CLI). The assumption is:
    - JWT tokens are obtained via web UI login → human user
    - API keys (ck_*) are used by CLI/programmatic access → agent

    This detection runs as a separate dependency alongside get_current_user.
    If token validation fails in get_current_user, the request will be rejected
    before this auth method value is used.
    """
    if not credentials:
        return "unknown"

    kind = classify(credentials.credentials)
    if kind is CredentialKind.API_KEY:
        return "api_key"
    if kind is CredentialKind.OAUTH_ACCESS:
        return "oauth"
    return "jwt"


AuthMethod = Annotated[str, Depends(get_auth_method)]


HUMAN_SESSION_REQUIRED = {
    "error_code": "human_session_required",
    "message": "Only a person signed in to the web app can review or approve an app's access.",
}
WEB_LOGIN_REQUIRED = {
    "error_code": "web_login_required",
    "message": "Sign in to the Chaotic web app again to review an app's access. "
               "A login made by the command-line tool can't approve apps.",
}


async def require_human_session(
    user: CurrentUser,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(security)],
) -> User:
    """The caller is a human using their web login (I18): not an agent,
    not an API key, not any OAuth token. Decided by the credential's
    class (``app.auth.credentials.classify``), so a token kind added later
    is refused unless it is a session JWT, and then by the web-login
    claim (``app.utils.security.is_web_login``): the CLI holds session
    JWTs too, on disk where an agent running as the human can read them,
    and those must not approve an app (threat S13)."""
    if (
        user.is_agent
        or credentials is None
        or classify(credentials.credentials) is not CredentialKind.SESSION_JWT
    ):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=dict(HUMAN_SESSION_REQUIRED))
    if not is_web_login(credentials.credentials):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=dict(WEB_LOGIN_REQUIRED))
    return user


HumanUser = Annotated[User, Depends(require_human_session)]


async def is_person_signed_in(
    user: CurrentUser,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(security)],
) -> bool:
    """`require_human_session`'s rule as an answer, for a route where only
    one field of the request needs it."""
    try:
        await require_human_session(user, credentials)
    except HTTPException:
        return False
    return True


PersonSignedIn = Annotated[bool, Depends(is_person_signed_in)]


APP_SESSION_REFUSED = {
    "error_code": "app_session_refused",
    "message": "A signed-in app can't do this; use the Chaotic web app or the command-line tool.",
}


def check_not_app_session(principal: Principal) -> None:
    """Raise 403 ``app_session_refused`` for a built-in app's session
    (CHT-1602). For a route that refuses it only for some bodies."""
    if principal.is_app_session:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=dict(APP_SESSION_REFUSED))


async def refuse_app_session(principal: CurrentPrincipal) -> None:
    """Refuse a built-in app's session (CHT-1602) on every route that
    creates something that outlives the session or takes over the
    account: a credential (API keys, agent keys, registration), access
    for someone (invitations, accepting one, team creation, member
    roles), an agent capability (``can_register``, reactivation), or a
    change to the account itself. The app acts as the person, but a
    phone's revocable sign-in must leave nothing behind that its
    revocation does not end. Other credentials pass."""
    check_not_app_session(principal)


NotAppSession = Annotated[None, Depends(refuse_app_session)]
