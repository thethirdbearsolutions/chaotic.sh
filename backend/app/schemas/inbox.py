"""Inbox schemas (CHT-1250)."""
from typing import ClassVar, Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator
from app.enums import InboxActionKind, InboxActionNote, InboxEntryKind, InboxEntryState, IssueStatus
from app.schemas.principal import HasPrincipals, PrincipalSummary
from app.schemas.web_link import HasWebLink
from app.utils import DateTimeUTC


def _coerce_enum(enum_cls, v):
    """Coerce enum name strings from Oxyde to enum members."""
    if isinstance(v, enum_cls):
        return v
    if isinstance(v, str):
        try:
            return enum_cls[v]  # by name: "GATE_PENDING"
        except KeyError:
            return enum_cls(v)  # by value: "gate_pending"
    return v


class InboxEntryAction(BaseModel):
    """One call the recipient can make on this entry, spelled out so a
    client (and a notification button) never builds a URL (CHT-1607).
    `path` is absolute from the server root and already carries the ids;
    send the request with the user's own credentials. `note` says whether
    the JSON body takes {"note": "..."}."""

    kind: InboxActionKind
    method: Literal["POST"] = "POST"
    path: str
    note: InboxActionNote = InboxActionNote.NONE


class ClaimedWork(HasPrincipals, BaseModel):
    """Work that went ahead of the review an entry asks for (CHT-1379):
    rejecting it costs whoever is doing it what they have done since."""

    principal_fields: ClassVar[dict[str, str]] = {"claimer": "claimed_by"}

    since: DateTimeUTC  # when the ticket was claimed
    status: IssueStatus  # where it is now
    claimed_by: str | None = None  # who has it now
    claimed_by_name: str | None = None
    claimer: PrincipalSummary | None = None
    comments: int = 0  # on the ticket since then
    last_comment: str | None = None  # the start of the newest of them
    last_comment_at: DateTimeUTC | None = None


class InboxEntryResponse(HasPrincipals, HasWebLink, BaseModel):
    """An 'awaiting you' entry, with source names filled in for display."""

    principal_fields: ClassVar[dict[str, str]] = {"source_user": "source_user_id"}
    # A document outside the reader's project has no title here (CHT-2394).
    web_link_requires: ClassVar[dict[str, str]] = {"document_id": "document_title"}

    id: str
    recipient_user_id: str
    kind: InboxEntryKind
    team_id: str
    project_id: str | None = None
    issue_id: str | None = None
    issue_identifier: str | None = None  # populated by the API layer, for deep-linking
    issue_title: str | None = None  # its title now, so a row can say what it is about (CHT-2394)
    document_id: str | None = None
    document_title: str | None = None
    comment_id: str | None = None  # the comment it is about, on that issue or document
    url: str | None = None  # that issue's or document's page in the web app (CHT-1871)
    ritual_id: str | None = None
    ritual_name: str | None = None  # its name now, None once deleted (CHT-2394)
    source_user_id: str | None = None
    source_user_name: str | None = None
    # Who, as a person or an agent (CHT-1500); see app.schemas.principal.
    source_user: PrincipalSummary | None = None
    # Set only on a notice that a rename or team join moved this
    # principal's @handle (CHT-1778): word the notice by it, not by the
    # kind's generic verb.
    handle_user_id: str | None = None
    title: str
    body: str | None = None
    created_at: DateTimeUTC
    read_at: DateTimeUTC | None = None
    # Sync fields (CHT-1607). `state` is derived from the timestamps: a
    # RESOLVED or ARCHIVED entry is a tombstone a syncing device drops.
    archived_at: DateTimeUTC | None = None
    resolved_at: DateTimeUTC | None = None
    updated_at: DateTimeUTC
    state: InboxEntryState = InboxEntryState.OPEN
    # Set while the ticket was claimed ahead of this decision. GET /inbox
    # lists these entries first (CHT-1379).
    claimed_work: ClaimedWork | None = None
    # What the recipient can do about it in one call: archive only on a
    # resolved entry, nothing on an archived one, and nothing at all for a
    # credential that cannot write.
    actions: list[InboxEntryAction] = []

    model_config = ConfigDict(from_attributes=True)

    @field_validator("kind", mode="before")
    @classmethod
    def coerce_kind(cls, v):
        return _coerce_enum(InboxEntryKind, v)


class InboxEntryEvent(BaseModel):
    """The ``data`` of an inbox ``created`` event on /ws: dumped in json
    mode, so ``kind`` is its wire value (``"mention"``), like REST, not
    the stored name it used to go out as (CHT-1840)."""

    id: str
    recipient_user_id: str
    kind: InboxEntryKind
    issue_id: str | None = None
    document_id: str | None = None
    ritual_id: str | None = None

    model_config = ConfigDict(from_attributes=True)

    @field_validator("kind", mode="before")
    @classmethod
    def coerce_kind(cls, v):
        return _coerce_enum(InboxEntryKind, v)


class InboxSyncResponse(BaseModel):
    """One page of GET /inbox/sync (CHT-1607). The client contract:

    * Store `next_cursor` and send it back as `since` next time. While
      `has_more` is true, fetch again at once; otherwise wait for the next
      poll or push.
    * Upsert every entry by `id`; drop it when `state` is `resolved` or
      `archived`. The same entry can come more than once: the cursor stays
      a few seconds behind the newest change, so recent changes are sent
      again on the next sync.
    * When `retry_after` is set, the cursor is being held back behind
      rows just sent: syncing again sooner than that many seconds returns
      the same rows. Push or user action may still sync earlier.
    * When `reset` is true, the server restarted the sync (the caller's
      teams changed since the cursor was issued): clear the cache before
      applying this page, then page on as usual.
    * Drop any held entry whose team is not in `team_ids` (a left or
      deleted team sends no tombstones).
    * Display fields (`issue_identifier`, `document_title`, `source_user`)
      are resolved when sent. A document title or a person's name change
      re-sends the open entries that show it; anything else that changes
      them does not, so treat them as a snapshot.
    """

    entries: list[InboxEntryResponse]
    next_cursor: str | None = None
    has_more: bool = False
    retry_after: int | None = None
    reset: bool = False
    team_ids: list[str]


class InboxReplyCreate(BaseModel):
    """The body of POST /inbox/{id}/reply, in the shape every inbox action
    with a note takes."""

    note: str = Field(min_length=1)

    @field_validator("note")
    @classmethod
    def not_blank(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("A reply needs some text")
        return v


class InboxReplyResponse(BaseModel):
    """What a reply did (CHT-2393): the comment posted, the author's
    @mention warnings about it, and the entry, archived."""

    comment_id: str
    content: str
    warnings: list[str] = []
    entry: InboxEntryResponse


class MarkAllReadResponse(BaseModel):
    """Response for POST /inbox/mark-all-read."""

    marked_count: int


class UnreadCountResponse(BaseModel):
    """Response for GET /inbox/unread-count."""

    unread_count: int
