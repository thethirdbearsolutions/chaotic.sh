"""User schemas."""
import re
import unicodedata
from typing import Literal
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator
from pydantic.networks import validate_email
from pydantic_core import PydanticCustomError
from app.enums import AgentKind
from app.utils import DateTimeUTC


# bcrypt hashes at most this many bytes of a password's UTF-8.
BCRYPT_MAX_BYTES = 72
PASSWORD_RULE = (
    "At least 8 characters and at most 72 bytes of UTF-8: 72 plain letters and digits, "
    "fewer with accented letters, symbols or emoji."
)


def _fits_bcrypt(value: str) -> str:
    """Refuse a password bcrypt would truncate (CHT-2136, CHT-2139)."""
    if len(value.encode("utf-8")) > BCRYPT_MAX_BYTES:
        # One message whether the password is long or merely has letters
        # that take several bytes each, and in words a person can act on.
        raise PydanticCustomError(
            "password_too_long",
            "Password is too long: use at most 72 bytes, which is 72 plain letters and digits, "
            "or fewer if it has accented letters, symbols or emoji.",
        )
    return value


class UserCreate(BaseModel):
    """Schema for creating a user."""

    email: EmailStr
    # bcrypt reads at most 72 bytes of UTF-8 and ignores the rest, so a
    # longer password would be cut without a word (CHT-2139, as
    # PasswordChange since CHT-2136). Checked in bytes below, with no
    # character ceiling of its own, so every over-long password gets
    # the same message (PR #693 review).
    password: str = Field(min_length=8, description=PASSWORD_RULE)
    name: str = Field(min_length=1, max_length=255)
    # The code mailed to an address another account holds (CHT-1793):
    # with it, a signup replaces that account when it never verified the
    # address and holds nothing. Ignored when the address is free.
    verification_code: str | None = Field(default=None, min_length=1, max_length=32)

    @field_validator("password")
    @classmethod
    def _fits_bcrypt(cls, value: str) -> str:
        return _fits_bcrypt(value)


# The longest each self-written profile field may be (CHT-1979).
PROFILE_LIMITS = {"bio": 4000, "pronouns": 40, "tagline": 120}
# Room for an image as a data: URI, which the web shows as an avatar,
# without letting one ride megabytes on every roster (CHT-1979 review).
AVATAR_URL_MAX = 100_000
# The fields a member writes about themselves. Every member may set their
# own, people and agents alike (CHT-1979); an agent's name is held to the
# naming rules on the way in (app.api.agents.check_own_agent_name).
IDENTITY_FIELDS = frozenset({"name", "avatar_url", "bio", "pronouns", "tagline"})

# Bidi embeddings, overrides and isolates: they make a line read other
# than it is written, so no self-written text keeps them.
_BIDI_CONTROLS = frozenset("\u202a\u202b\u202c\u202d\u202e\u2066\u2067\u2068\u2069")


def _clean_text(v: str, keep: str = "") -> str:
    """Drop control characters (all but those in ``keep``) and bidi
    controls. Joiners and other format characters stay: emoji need them."""
    return "".join(
        c for c in v
        if c in keep or (unicodedata.category(c) != "Cc" and c not in _BIDI_CONTROLS)
    )


def clean_name(v):
    """A chosen name, trimmed and cleaned like a tagline; a null name or
    one with nothing visible in it (spaces, zero-width characters) is
    refused, for people and agents alike."""
    if v is None:
        raise ValueError("name may not be null; leave it out to keep the current name")
    if isinstance(v, str):
        v = " ".join(_clean_text(v).split())
        visible = "".join(c for c in unicodedata.normalize("NFKC", v) if unicodedata.category(c) != "Cf")
        if not visible.strip():
            raise ValueError("A name must not be blank.")
    return v


# An avatar picture every viewer's browser loads, so only an https URL, an
# inline PNG/JPEG/WebP/GIF, or an uploaded picture (/api/avatars/<sha256>,
# set by the upload routes) is kept as a picture (CHT-2003). That rules
# out plain http (mixed content, readable on the wire) and odd schemes; it
# does not hide a viewer from the host of an https picture, which still
# sees each fetch. Anything else is an emoji or short text, shown as
# escaped text. Values a browser or client would resolve against a host
# are refused (scheme://, scheme:\, scheme:/\, data:, a path starting
# with / or \); other scheme-like text such as "note: hi" is kept.
_DATA_IMAGE_RE = re.compile(r"data:image/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+=*", re.ASCII)
_SCHEME_RE = re.compile(r"[A-Za-z][A-Za-z0-9+.\-]*:")
_UPLOADED_RE = re.compile(r"/api/avatars/[0-9a-f]{64}", re.ASCII)


def check_avatar_source(v: str | None) -> str | None:
    """Refuse an avatar that a client could load from anywhere but an
    https URL, an inline image or an upload."""
    if v is None:
        return v
    if v[:1] in ("/", "\\"):
        if _UPLOADED_RE.fullmatch(v):
            return v
        raise PydanticCustomError("avatar_url", "An avatar must be an emoji, an https:// image URL, an inline PNG, JPEG, WebP or GIF, or an uploaded photo.")
    if not _SCHEME_RE.match(v):
        return v
    scheme = v.split(":", 1)[0].lower()
    if scheme == "https":
        if not v.lower().startswith("https://") or len(v) <= len("https://"):
            raise PydanticCustomError("avatar_url", "An avatar URL must look like https://host/path.")
        return "https" + v[len("https"):]
    if scheme == "data":
        if not _DATA_IMAGE_RE.fullmatch(v):
            raise PydanticCustomError("avatar_url", "An inline avatar must be a base64 PNG, JPEG, WebP or GIF (data:image/png;base64,...).")
        return v
    if scheme == "http":
        raise PydanticCustomError("avatar_url", "An avatar URL must use https, not http.")
    # Not a URL anyone loads ("note: hi" reads as text): only a value
    # shaped like scheme://... is refused.
    rest = v[len(scheme) + 1:]
    if rest.startswith(("//", "/\\", "\\")):
        raise PydanticCustomError("avatar_url", "An avatar URL must use https.")
    return v


class ProfileFields(BaseModel):
    """``bio`` (markdown), ``pronouns``, ``tagline`` and ``avatar_url`` (one line each),
    as written by the member (CHT-1979). Each is trimmed and cleaned of
    control and bidi characters, and blank means cleared: it is stored
    as null."""

    bio: str | None = Field(default=None, max_length=PROFILE_LIMITS["bio"])
    pronouns: str | None = Field(default=None, max_length=PROFILE_LIMITS["pronouns"])
    tagline: str | None = Field(default=None, max_length=PROFILE_LIMITS["tagline"])
    # An emoji or an https image URL (check_avatar_source). Cleaned like a tagline, so no control
    # character reaches a teammate's terminal, and blank clears it
    # (PR #516 review).
    avatar_url: str | None = Field(default=None, max_length=AVATAR_URL_MAX)

    @field_validator("bio", mode="before")
    @classmethod
    def _trim_bio(cls, v):
        if isinstance(v, str):
            v = _clean_text(v, keep="\n\t").strip()
            return v or None
        return v

    @field_validator("pronouns", "tagline", "avatar_url", mode="before")
    @classmethod
    def _one_line(cls, v):
        # One line: any run of whitespace, newlines included, becomes one space.
        if isinstance(v, str):
            v = " ".join(_clean_text(v).split())
            return v or None
        return v

    @field_validator("avatar_url")
    @classmethod
    def _avatar_source(cls, v):
        return check_avatar_source(v)


class UserUpdate(ProfileFields):
    """Schema for updating a user: your own name, avatar and profile.

    No ``email`` on purpose: a change of address takes the password and
    clears ``email_verified_at`` (``POST /api/auth/email``,
    UserService.change_email, CHT-1827).
    """

    name: str | None = Field(default=None, min_length=1, max_length=255)

    @field_validator("name", mode="before")
    @classmethod
    def _clean_name(cls, v):
        return clean_name(v)


class UserResponse(BaseModel):
    """Schema for user response."""

    id: str
    email: str
    name: str
    avatar_url: str | None
    # Self-written profile (CHT-1979); null until set.
    bio: str | None = None
    pronouns: str | None = None
    tagline: str | None = None
    is_active: bool
    is_agent: bool = False
    parent_user_name: str | None = None
    created_at: DateTimeUTC
    updated_at: DateTimeUTC
    # When the person proved they receive mail at `email` (CHT-1790);
    # None: never verified, and always None for an agent. With SMTP
    # configured, accepting a team invitation requires it.
    email_verified_at: DateTimeUTC | None = None
    # Agent identity (CHT-1497); all None for a human. See AgentResponse.
    kind: AgentKind | None = None
    external_ref: str | None = None
    registered_by_id: str | None = None
    # The registrar's name, so `chaotic auth whoami` can say which
    # harness registered this session identity (CHT-1499).
    registered_by_name: str | None = None
    # A registrar sees its own capability on /auth/me (CHT-1497 review).
    can_register: bool = False
    # An agent's scope; both None for a human. A project-scoped agent has
    # its project's team and the project; /teams cannot tell it the
    # project, so the stdio MCP server learns its default here (CHT-1690).
    agent_team_id: str | None = None
    agent_project_id: str | None = None

    model_config = ConfigDict(from_attributes=True)


class CredentialSummary(BaseModel):
    """The credential a request came with (CHT-1432): what
    ``GET /auth/me`` says about how the caller is signed in."""

    # api_key; session_jwt (a web or CLI login); app_session (a built-in
    # app such as the Android app, signed in as you); oauth_access (an
    # OAuth connection, such as an AI client you connected).
    kind: Literal["api_key", "session_jwt", "app_session", "oauth_access"]
    # api_key: the key's id. app_session / oauth_access: the holder
    # session's id, what Connected apps lists and revokes. session_jwt:
    # None.
    id: str | None = None
    # An API key's name; None otherwise.
    name: str | None = None


class ProfileUpdated(UserResponse):
    """``PATCH /users/me``: your account after the change, with
    `warnings` when a new name moved an @handle in one of your teams
    (CHT-1778): an agent's, or your own most readable one. Empty
    otherwise."""

    warnings: list[str] = Field(default_factory=list)


class MeResponse(UserResponse):
    """``GET /auth/me``: the caller's account, and the credential this
    request came with (CHT-1432)."""

    credential: CredentialSummary | None = None


class UserLookupResponse(UserResponse):
    """``GET /users/{id}``: anyone in the caller's team directory, or the
    caller itself (CHT-1841). The routes that return the caller's own
    account keep ``UserResponse``, whose ``email`` is never null."""

    # None only for a session identity seen by someone who may not see
    # its external_ref: that address is made from the ref
    # (RegistrationService). A person's address, and any other agent's,
    # is always shown.
    email: str | None


class EmailVerificationSent(BaseModel):
    """A verification code was mailed (CHT-1790)."""

    # The address it went to: the account's own.
    email: str
    # When the code stops working. A newer code retires it sooner.
    expires_at: DateTimeUTC


class EmailVerificationConfirm(BaseModel):
    """The code from the verification email (CHT-1790)."""

    # Six digits as mailed. Bounded but not pattern-checked here, so a
    # malformed code gets the same answer as a wrong one.
    code: str = Field(min_length=1, max_length=32)


class EmailChange(BaseModel):
    """A person's new address, confirmed with their password (CHT-1827)."""

    email: EmailStr
    password: str = Field(min_length=1, max_length=1024)


class PasswordChange(BaseModel):
    """A person's new password, confirmed with their current one (CHT-2136)."""

    current_password: str = Field(min_length=1, max_length=1024)
    # Same floor and ceiling as signup (UserCreate.password).
    new_password: str = Field(min_length=8, description=PASSWORD_RULE)

    @field_validator("new_password")
    @classmethod
    def _fits_bcrypt(cls, value: str) -> str:
        return _fits_bcrypt(value)


# Every agent's account address is in this domain (``agent-<uuid>@`` or
# ``session-<hex>@``). It is a reserved name, so the email validator
# refuses it with text that tells nobody why (CHT-2195).
AGENT_EMAIL_DOMAIN = "agent.local"


# The two shapes the server mints: ``agent-<uuid4>`` for an agent made in
# a team (AgentService.create), ``session-<32 hex>`` for a session
# identity (registration_service). Anything else in the domain is not an
# agent's address and gets the validator's answer, as before.
_AGENT_ADDRESS = re.compile(
    r"(?:agent-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|session-[0-9a-f]{32})"
    + "@" + re.escape(AGENT_EMAIL_DOMAIN),
    # ASCII only: `ſ` (U+017F) or a dotless `ı` must not pass for `s`/`i`
    # under IGNORECASE (PR #727 review, M2).
    re.IGNORECASE | re.ASCII,
)


def is_agent_address(value: str) -> bool:
    """Whether ``value`` is shaped like an agent's account address. Only
    plain spaces around it are ignored: anything else (a newline, a
    no-break space, a control character) gets the email validator's
    answer, as before (PR #727 review, M1)."""
    # Over the validator's own length limit, the validator answers, as it
    # would for any address (PR #727 re-review, N1).
    return len(value) <= 254 and _AGENT_ADDRESS.fullmatch(value.strip(" ")) is not None


class UserLogin(BaseModel):
    """Schema for user login."""

    # An email address; an agent's address is let through as typed, so
    # the login route can say agents sign in with a key (CHT-2195).
    email: str = Field(json_schema_extra={"format": "email"})
    password: str

    @field_validator("email")
    @classmethod
    def _address(cls, value: str) -> str:
        if is_agent_address(value):
            return value.strip(" ")
        return validate_email(value)[1]
    # "web": the web app's own login form. Its JWT carries the web-login
    # claim that OAuth consent requires (CHT-1519); the CLI never sends it.
    client: Literal["web"] | None = None


class Token(BaseModel):
    """Schema for JWT token."""

    access_token: str
    token_type: str = "bearer"


class TokenData(BaseModel):
    """Schema for token payload."""

    user_id: str | None = None
