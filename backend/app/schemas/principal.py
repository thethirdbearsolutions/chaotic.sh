"""Who did something, as an embedded summary (CHT-1500, partial CHT-1429).

Responses that name an actor used to carry only an id and a ``*_name``
string, so a client could not tell a person from an agent, or say whose
agent it is, without a second lookup per row. Each such response now
also carries a ``PrincipalSummary`` next to the name it already had
(additive, ADR-0005): ``creator``/``assignee`` on issues, ``author`` on
comments and documents, ``user`` on activity, ``source_user`` on inbox
entries, ``attester``/``approver`` on ritual attestations.

The summary is built by ``app.services.principals.fill_principals`` from
two batched queries per response (the principals, then their owners),
never from the ORM relation: an ``OxydeUser`` row carries the password
hash and agent-scoping columns, and a summary must not.

A principal that no longer exists (author deleted, CHT-1427) is ``None``;
the companion ``*_name`` already says "Deleted user".

``kind`` says what sort of agent it is (assistant, service = a
registrar, session = an identity a registrar registered), and a
registered identity also names its registrar (CHT-1498), so a client can
render "session · via <registrar>".
"""
from typing import ClassVar

from pydantic import BaseModel
from pydantic_core import PydanticCustomError

from app.enums import AgentKind
from app.schemas.user import check_avatar_source

# The longest avatar a summary carries (CHT-2147). An uploaded photo's path
# is 76 characters; a stored avatar may be up to 100 KB (AVATAR_URL_MAX).
SUMMARY_AVATAR_MAX = 2048
# An emoji or short text drawn in a box the size of a letter: a few
# graphemes (a flag or a family emoji is several code points).
SUMMARY_TEXT_AVATAR_MAX = 16


def summary_avatar(avatar_url: str | None) -> str | None:
    """The avatar a principal summary carries for `avatar_url`: an https
    URL or uploaded photo up to SUMMARY_AVATAR_MAX characters, or a text
    avatar up to SUMMARY_TEXT_AVATAR_MAX; None for anything else: an
    inline data: image, a value the server's avatar rule refuses now (an
    http: link saved before CHT-2003), or one too long."""
    if not avatar_url or len(avatar_url) > SUMMARY_AVATAR_MAX:
        return None
    try:
        checked = check_avatar_source(avatar_url)
    except PydanticCustomError:
        return None
    if checked is None or checked[:5].lower() == "data:":
        return None
    if checked.startswith(("https://", "/api/avatars/")):
        return checked
    return checked if len(checked) <= SUMMARY_TEXT_AVATAR_MAX else None


class PrincipalSummary(BaseModel):
    """A person or an agent, as a response names it."""

    id: str
    name: str
    is_agent: bool = False
    # An agent's owner: the human who created it (users.parent_user).
    # Both None for a person.
    owner_id: str | None = None
    owner_name: str | None = None
    # None for a person (CHT-1498).
    kind: AgentKind | None = None
    # The registrar of a registered identity; both None otherwise.
    registered_by_id: str | None = None
    registered_by_name: str | None = None
    # Their avatar (CHT-2147): an emoji, an https URL or an uploaded
    # photo's /api/avatars/... path (summary_avatar). None when they have
    # none, and for an inline data: image or a value too long to copy into
    # every row that names them, or one the avatar rule now refuses:
    # those show an initial.
    avatar_url: str | None = None


class HasPrincipals:
    """Mixin for a response that embeds principal summaries.

    ``principal_fields`` maps each summary field to the id field it
    summarises, e.g. ``{"creator": "creator_id"}``.
    ``fill_principals`` reads it, so a schema declares its actors once.

    ``principal_name_fields`` optionally maps a summary field to its
    ``*_name`` companion, which ``fill_principals`` sets from the summary
    when the builder left it unset, so a builder need not look names up.
    """

    principal_fields: ClassVar[dict[str, str]] = {}
    principal_name_fields: ClassVar[dict[str, str]] = {}
