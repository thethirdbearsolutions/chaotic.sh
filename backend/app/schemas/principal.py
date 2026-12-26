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

from app.enums import AgentKind

# The longest avatar a summary carries (CHT-2147). An uploaded photo's path
# is 76 characters; a stored avatar may be up to 100 KB (AVATAR_URL_MAX).
SUMMARY_AVATAR_MAX = 2048


def summary_avatar(avatar_url: str | None) -> str | None:
    """The avatar a principal summary carries for `avatar_url`: the value
    itself, unless it is an inline data: image or longer than
    SUMMARY_AVATAR_MAX (see PrincipalSummary.avatar_url)."""
    if not avatar_url or len(avatar_url) > SUMMARY_AVATAR_MAX:
        return None
    if avatar_url[:5].lower() == "data:":
        return None
    return avatar_url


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
    # photo's /api/avatars/... path. None when they have none, and for an
    # inline data: image or any value over SUMMARY_AVATAR_MAX, which would
    # be copied into every row that names them: those show an initial.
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
