"""What is in the attachment bucket (CHT-2712)."""
from datetime import datetime, timezone

from oxyde import Field, Model

from app.utils.datetimes import DateTimeUTC


def _now() -> datetime:
    return datetime.now(timezone.utc)


class OxydeStoredFile(Model):
    """A file this server put in its bucket, or was about to: the row is
    written first, so nothing is ever there without one. Which attachments
    use the file is for ``attachments.sha256`` to say.

    Empty on a server that keeps its files on disk. How the row is used is
    in ``app.services.attachment_bucket``.
    """

    sha256: str = Field(db_pk=True)
    size: int = Field()
    # Which one, as AttachmentBucket.name: another may be configured since.
    bucket: str = Field()
    created_at: DateTimeUTC = Field(default_factory=_now)
    # Uploaded, attached again, or let go by an attachment that was
    # deleted: whichever was last. The sweep's grace counts from here.
    last_used_at: DateTimeUTC = Field(default_factory=_now)
    # When its deletion was last begun; the row goes once it has succeeded.
    deleting_at: DateTimeUTC | None = Field(default=None)

    class Meta:
        is_table = True
        table_name = "stored_files"
