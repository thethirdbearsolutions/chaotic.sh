"""Attachment schemas (CHT-1996)."""
from datetime import datetime, timedelta, timezone
from enum import StrEnum
from typing import Annotated, ClassVar

from pydantic import AfterValidator, BaseModel, Field, model_validator

from app.schemas.authorship import name_deleted_author
from app.schemas.principal import HasPrincipals, PrincipalSummary
from app.enums import IssueStatus
from app.utils import DateTimeUTC
from app.utils.datetimes import ensure_utc


# Named, not a Literal: for a Literal query parameter with a default, the
# Android client generator writes a type that does not exist (CHT-2431).
class AttachmentSort(StrEnum):
    """The order of a project's files."""

    SIZE = "size"
    OLDEST = "oldest"


class AttachmentResponse(HasPrincipals, BaseModel):
    """A file attached to an issue. ``url`` is where its bytes are served
    (``GET /api/attachments/{id}/content``), with the same credential as
    any other route: there is no public or signed address."""

    principal_fields: ClassVar[dict[str, str]] = {"uploader": "uploader_id"}
    principal_name_fields: ClassVar[dict[str, str]] = {"uploader": "uploader_name"}

    id: str
    issue_id: str
    # The comment it was attached from; None for a file attached to the
    # issue alone, or whose comment was deleted.
    comment_id: str | None = None
    uploader_id: str | None = None  # None: uploader deleted (CHT-1427)
    uploader_name: str | None = None
    # Who, as a person or an agent (CHT-1500); see app.schemas.principal.
    uploader: PrincipalSummary | None = None
    filename: str
    # What the bytes are, by their signature (never what the client said).
    content_type: str
    size: int
    sha256: str
    url: str
    created_at: DateTimeUTC

    @model_validator(mode="after")
    def _name_deleted_uploader(self):
        return name_deleted_author(self, "uploader_id", "uploader_name")


class AttachmentCreated(AttachmentResponse):
    """What an upload answers: the attachment, and `warnings` when the
    project's attachment space is nearly full (CHT-2409)."""

    warnings: list[str] = Field(default_factory=list)


class ProjectAttachment(AttachmentResponse):
    """One file in a project's list, with the ticket it is on."""

    issue_identifier: str
    issue_title: str
    issue_status: IssueStatus
    # Done or canceled.
    issue_closed: bool


class ProjectAttachments(BaseModel):
    """What a project's attachments take, and a page of them (CHT-2409)."""

    used_bytes: int
    # The server's setting CHAOTIC_ATTACHMENT_PROJECT_QUOTA_BYTES.
    limit_bytes: int
    # At 90% or more: uploads warn, and at the limit they are refused.
    nearly_full: bool
    count: int
    # Of those, the files on done or canceled tickets.
    closed_count: int
    closed_bytes: int
    attachments: list[ProjectAttachment]


# The least a ticket must have been closed for its files to be cleared: a
# slip in the date must not take the work of the last few hours.
CLEAR_AFTER = timedelta(days=1)


def _long_enough_ago(value: datetime) -> datetime:
    try:
        value = ensure_utc(value).astimezone(timezone.utc)
    except OverflowError:
        raise ValueError("not a date this server can use") from None
    if value > datetime.now(timezone.utc) - CLEAR_AFTER:
        raise ValueError("must be at least a day ago")
    return value


class AttachmentsClear(BaseModel):
    """Which files to clear: those on tickets closed before a moment, at
    least a day ago."""

    closed_before: Annotated[datetime, AfterValidator(_long_enough_ago)]
    # Say what would go and delete nothing, unless told otherwise.
    dry_run: bool = True


class AttachmentsCleared(BaseModel):
    """What was deleted, or with `dry_run` what would be."""

    dry_run: bool
    count: int
    bytes: int
    issue_count: int
    # Files left because something else links to them: another ticket, a
    # comment or ritual note on one, a document, a ritual, a project.
    kept_count: int
    # What the project's attachments take now.
    used_bytes: int
    limit_bytes: int
