"""Authentication API routes."""
from fastapi import APIRouter, HTTPException, Request, Response, status
from app.db.write_guard import system_work
from app.auth.access import reads, writes
from app.api.deps import CurrentUser, NotAppSession
from app.auth.actor import get_current_actor
from app.auth.credentials import CredentialKind
from app.services.api_key_service import APIKeyService
from app.schemas.user import (
    CredentialSummary,
    EmailChange,
    EmailVerificationConfirm,
    EmailVerificationSent,
    MeResponse,
    PasswordChange,
    Token,
    UserCreate,
    UserLogin,
    UserResponse,
    is_agent_address,
)
from app.services import sign_in_limits
from app.services.email_service import EmailService
from app.services.email_verification_service import EmailVerificationService, VerificationRefused
from app.services.signup_claim_service import SignupClaimService, check_signup_rate
from app.services.user_service import EmailChangeRefused, EmailTakenError, PasswordChangeRefused, UserService
from app.utils.security import WEB_LOGIN, WEB_LOGIN_CLAIM, create_access_token

router = APIRouter()


@router.post("/signup", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
@writes("account.signup")
async def signup(user_in: UserCreate, request: Request) -> UserResponse:
    """Register a new user.

    The password is at least 8 characters and at most 72 bytes of UTF-8,
    bcrypt's limit; a longer one is a 422 (CHT-2139).

    An address another account holds, ignoring case, gets 400 "Email
    already registered" on a server without SMTP. With SMTP (CHT-1793),
    it gets 400 ``email_registered_mailed`` and the address is mailed:
    when the holding account never verified it and holds nothing, the
    mail has a code, and the same signup sent again with it as
    ``verification_code`` deletes that account and returns the new one,
    already verified. Otherwise the mail says to sign in or ask an admin
    to release the address. The answer is the same either way. A wrong
    or expired code is 400 ``invalid_verification_code``; 409
    ``address_not_releasable`` when the holding account verified or
    gained data after the code was mailed; 429
    ``email_verification_rate_limited`` (Retry-After) past one mail a
    minute or five an hour to the address, or past the server's hourly
    caps on signup mails in all and per source address (settings
    ``SIGNUP_MAILS_MAX_PER_HOUR``, ``SIGNUP_MAILS_MAX_PER_IP_PER_HOUR``,
    CHT-2259); 502 ``email_send_failed``.

    Any signup is refused with 429 ``signup_rate_limited`` (Retry-After)
    past ``SIGNUP_MAX_PER_IP_PER_HOUR`` (default 20) from one source
    address (IPv4 address, IPv6 /64) in an hour, checked before anything
    is looked up (CHT-1860). The source is the client as the server sees
    it: behind a proxy, as ``FORWARDED_ALLOW_IPS`` lets it read it.
    """
    source_ip = request.client.host if request.client else None
    try:
        check_signup_rate(source_ip)
    except VerificationRefused as refused:
        raise _refusal(refused) from refused
    user_service = UserService()

    # Ignoring case (CHT-1790): addresses differing only in case would
    # share one email-verification limit, so one could lock the other out.
    # The database enforces it too (users.email_folded is unique, CHT-1804):
    # of two signups racing for one address, the second fails its INSERT
    # and gets the same answer here.
    holders = await user_service.find_by_email_ignoring_case(user_in.email)
    try:
        if not holders:
            with system_work("signing up: nobody to ask about yet"):
                user = await user_service.create(user_in)
        elif not EmailService().is_configured():
            # Nothing can prove the mailbox, so nothing is replaced.
            raise EmailTakenError(user_in.email)
        elif user_in.verification_code is None:
            await SignupClaimService().answer_taken(user_in.email, holders, source_ip=source_ip)
        else:
            user = await SignupClaimService().claim(user_in, holders)
    except VerificationRefused as refused:
        raise _refusal(refused) from refused
    except EmailTakenError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered",
        ) from None
    return UserResponse.model_validate(user)


@router.post("/login", response_model=Token)
@writes("session.create")
async def login(user_in: UserLogin, request: Request, response: Response):
    """Login and get access token.

    401 "Incorrect email or password" for a wrong address or password.
    An agent's address (``agent-<uuid>@agent.local`` or
    ``session-<hex>@agent.local``) gets 401 ``agent_uses_api_key``
    instead, decided on the address's shape alone: agents sign in with an
    API key, never a password (CHT-2195).

    429 ``sign_in_rate_limited`` (Retry-After) after too many failures in
    an hour, even with the right password: past
    ``SIGN_IN_FAILURES_MAX_PER_IP_PER_HOUR`` (default 30) from one source
    address, or ``SIGN_IN_FAILURES_MAX_PER_ACCOUNT_PER_HOUR`` (default 50)
    at one account from anywhere. It says nothing about whether the
    account exists. A successful sign-in sets a cookie for that account;
    a sign-in that brings it back is held to a cap of its own instead, so
    strangers cannot keep a browser out that has signed in (CHT-2349).
    """
    if is_agent_address(user_in.email):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "error_code": "agent_uses_api_key",
                "message": "That is an agent's account. Agents never sign in with a password: "
                "they use an API key (in the CLI, chaotic auth set-key) or the connection "
                "that created them.",
            },
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        attempt = await sign_in_limits.Attempt.start(
            user_in.email, request.client.host if request.client else None, request.cookies)
    except VerificationRefused as refused:
        raise _refusal(refused) from refused
    try:
        user = await UserService().authenticate(user_in.email, user_in.password)
    except BaseException:  # nothing was learned about the password
        attempt.take_back()
        raise
    if user:
        attempt.take_back()
        sign_in_limits.remember_device(response, user, secure=request.url.scheme == "https")
    else:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    claims = {"sub": user.id}
    if user_in.client == "web":
        claims[WEB_LOGIN_CLAIM] = WEB_LOGIN
    access_token = create_access_token(data=claims)
    return Token(access_token=access_token)


async def _credential_summary() -> CredentialSummary | None:
    """The credential this request came with (CHT-1432), from its actor;
    None outside a request."""
    actor = get_current_actor()
    if actor is None:
        return None
    if actor.via is CredentialKind.API_KEY:
        key = await APIKeyService().get_by_id(actor.credential_id) if actor.credential_id else None
        return CredentialSummary(kind=actor.via.value, id=actor.credential_id, name=key.name if key else None)
    if actor.via is CredentialKind.OAUTH_ACCESS:
        kind = "app_session" if actor.principal.is_app_session else actor.via.value
        return CredentialSummary(kind=kind, id=actor.holder_session_id)
    return CredentialSummary(kind=actor.via.value)


@router.get("/me", response_model=MeResponse)
@reads
async def get_me(current_user: CurrentUser) -> MeResponse:
    """Get current user info, and the credential this request came with."""
    parent_user_name, registered_by_name = await UserService().related_names(current_user)

    return MeResponse(
        id=current_user.id,
        email=current_user.email,
        name=current_user.name,
        avatar_url=current_user.avatar_url,
        bio=current_user.bio,
        pronouns=current_user.pronouns,
        tagline=current_user.tagline,
        is_active=current_user.is_active,
        is_agent=current_user.is_agent,
        parent_user_name=parent_user_name,
        created_at=current_user.created_at,
        updated_at=current_user.updated_at,
        email_verified_at=current_user.email_verified_at,
        kind=current_user.kind,
        external_ref=current_user.external_ref,
        registered_by_id=current_user.registered_by_id,
        registered_by_name=registered_by_name,
        can_register=current_user.can_register,
        agent_team_id=current_user.agent_team_id,
        agent_project_id=current_user.agent_project_id,
        credential=await _credential_summary(),
    )


HUMAN_REQUIRED = {
    "error_code": "human_required",
    "message": "Email verification is for people; an agent has no mailbox to verify.",
}


def _refusal(refused: VerificationRefused) -> HTTPException:
    return HTTPException(status_code=refused.status_code, detail=refused.detail(), headers=refused.headers)


def _require_person(user) -> None:
    if user.is_agent:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=dict(HUMAN_REQUIRED))


@router.post("/email-verification", response_model=EmailVerificationSent, status_code=status.HTTP_202_ACCEPTED)
@writes("account.manage")
async def request_email_verification(
    current_user: CurrentUser, _app_session: NotAppSession,
) -> EmailVerificationSent:
    """Mail a six-digit code to the signed-in person's address (CHT-1790).

    Confirm it with ``POST /api/auth/email-verification/confirm`` within
    15 minutes. A new code retires any older one. At most one code a
    minute and five an hour (429 ``email_verification_rate_limited``,
    with Retry-After). 409 ``email_already_verified`` once verified;
    409 ``email_verification_unavailable`` when the server has no SMTP
    (then invitations do not require a verified address); 502
    ``email_send_failed`` when the mail relay failed. People only: an
    agent gets 403 ``human_required``.
    """
    _require_person(current_user)
    try:
        row = await EmailVerificationService().request_code(current_user)
    except VerificationRefused as refused:
        raise _refusal(refused) from refused
    return EmailVerificationSent(email=current_user.email, expires_at=row.expires_at)


@router.post("/email", response_model=UserResponse)
@writes("account.manage")
async def change_email(
    body: EmailChange, current_user: CurrentUser, _app_session: NotAppSession,
) -> UserResponse:
    """Change the signed-in person's own address (CHT-1827), confirmed
    with their password, and return the account.

    The address is then unverified (``email_verified_at`` null): verify
    the new one with ``POST /api/auth/email-verification``. Codes sent
    for the old address stop working, and with SMTP configured a notice
    goes to the old address. Sessions and API keys stay valid.

    400 ``email_change_refused`` for a wrong password and for an address
    another account holds, ignoring case: one answer for both. 400
    ``email_unchanged`` when it is the account's address already. 429
    ``email_change_rate_limited`` past five tries an hour or three
    changes a day. People with a password only: an agent gets 403
    ``human_required``.
    """
    try:
        user = await UserService().change_email(current_user, body.email, body.password)
    except EmailChangeRefused as refused:
        raise HTTPException(
            status_code=refused.status_code, detail=refused.detail(), headers=refused.headers,
        ) from refused
    return UserResponse.model_validate(user)


@router.post("/password", response_model=UserResponse)
@writes("account.manage")
async def change_password(
    body: PasswordChange, current_user: CurrentUser, _app_session: NotAppSession,
    request: Request, response: Response,
) -> UserResponse:
    """Change the signed-in person's own password (CHT-2136), confirmed
    with the current one, and return the account.

    ``new_password`` takes at least 8 characters (as at signup) and at
    most 72 bytes of UTF-8, all bcrypt reads. With SMTP
    configured a notice goes to the account's address. Sessions and API
    keys stay valid.

    400 ``password_change_refused`` for a wrong current password; 400
    ``password_unchanged`` when the new one is the same; 409
    ``password_changed_meanwhile`` when another request changed it first. 429
    ``password_change_rate_limited`` past five tries an hour. People
    with a password only: an agent gets 403 ``human_required``.
    """
    try:
        user = await UserService().change_password(current_user, body.current_password, body.new_password)
    except PasswordChangeRefused as refused:
        raise HTTPException(
            status_code=refused.status_code, detail=refused.detail(), headers=refused.headers,
        ) from refused
    # The old password's device cookies are void now (CHT-2349).
    sign_in_limits.remember_device(response, user, secure=request.url.scheme == "https")
    return UserResponse.model_validate(user)


@router.post("/email-verification/confirm", response_model=UserResponse)
@writes("account.manage")
async def confirm_email_verification(
    body: EmailVerificationConfirm, current_user: CurrentUser, _app_session: NotAppSession,
) -> UserResponse:
    """Confirm the code from the verification email (CHT-1790) and
    return the account, now with ``email_verified_at`` set.

    A wrong, expired, superseded or used-up code (five tries per code)
    all get the same 400 ``invalid_verification_code``. 409
    ``email_already_verified`` once verified. People only: an agent gets
    403 ``human_required``.
    """
    _require_person(current_user)
    try:
        user = await EmailVerificationService().confirm(current_user, body.code)
    except VerificationRefused as refused:
        raise _refusal(refused) from refused
    return UserResponse.model_validate(user)
