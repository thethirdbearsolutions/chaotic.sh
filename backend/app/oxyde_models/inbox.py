"""Oxyde ORM Inbox model (CHT-1250).

One row per 'awaiting you' item for a specific human. Written by the same
service-layer paths that already produce the underlying events (mentions,
gate-pending rituals, review requests, assignment changes) so the inbox
can never drift from the activity log / websocket feeds it's derived from.
"""
import uuid
from datetime import datetime, timezone
from pydantic import field_validator

from app.utils.datetimes import DateTimeUTC, ensure_utc
from oxyde import Model, Field, Index
from app.enums import InboxEntryKind
from app.oxyde_models.enums import DbEnum


class OxydeInboxEntry(Model):
    """An 'awaiting you' entry for a specific human recipient."""

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    # db_on_delete below is declared but not in the database: no migration
    # ever created these foreign keys (CHT-1410 explains why the replay
    # does not see them). Deleting a principal clears its rows by hand,
    # InboxService.forget_principals (CHT-1540); do not remove that.
    recipient_user_id: str = Field(db_index=True, db_on_delete="CASCADE")
    kind: DbEnum(InboxEntryKind) = Field()
    team_id: str = Field(db_index=True, db_on_delete="CASCADE")
    # Source refs -- whichever apply to this entry's kind. All optional
    # since a single entry only ever points at one kind of source.
    project_id: str | None = Field(default=None)
    issue_id: str | None = Field(default=None)
    document_id: str | None = Field(default=None)
    ritual_id: str | None = Field(default=None)
    # The comment, on the issue or the document, that a mention was made
    # in: its text is in ``body``, and follows it (CHT-2386). Null when a
    # description made it, and on entries from before 0074.
    comment_id: str | None = Field(default=None)
    source_user_id: str | None = Field(default=None)  # who triggered this (mentioner, assigner, requester)
    # The principal whose @handle this entry is about (CHT-1778): set
    # only on a notice that a rename or a team join moved an @handle (an
    # agent's, a person's, or a newcomer's own), null on every other
    # entry. A client words such a notice by it rather than by the kind's
    # generic verb. A recipient has at most one open notice per principal
    # and team; every later change in the team rewrites or settles it
    # (``handle_changes``).
    handle_user_id: str | None = Field(default=None)
    # The handle the notice is about: the one people typed for that
    # principal before it stopped reaching it (for a principal whose own
    # new name collides, the handle its name would give it; for a
    # newcomer, the handle they joined with).
    handle_was: str | None = Field(default=None)
    # The handle the notice tells the recipient to use now. It is
    # rewritten when that changes, and settled once `handle_was` reaches
    # the principal again while this is another handle.
    handle_now: str | None = Field(default=None)
    title: str = Field()
    body: str | None = Field(default=None)
    created_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))
    read_at: DateTimeUTC | None = Field(default=None)
    # A real archive (CHT-1316): archived entries drop out of the inbox list
    # + unread count entirely, instead of piggybacking on read-state.
    archived_at: DateTimeUTC | None = Field(default=None)
    # What the entry asked for was settled elsewhere (CHT-1607): the gate
    # was completed, the review approved or rejected, the rejection
    # answered. Distinct from read_at, which the recipient sets by reading;
    # a syncing client drops a resolved entry.
    resolved_at: DateTimeUTC | None = Field(default=None)
    # Bumped by every change a syncing client must see: created, read,
    # archived, resolved (CHT-1607). The sync cursor orders on
    # (updated_at, id). Every writer of the columns above sets it too.
    # The db_default exists only so migration 0027 could add the column NOT
    # NULL to a table with rows (SQLite needs a constant); the migration
    # backfills every row, and every insert sets the Python default.
    # Typed plain `datetime` because pydantic folds an Annotated type's
    # metadata into a plain FieldInfo, which drops Oxyde's db_default; the
    # validator below does what DateTimeUTC would.
    updated_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        db_default="'1970-01-01 00:00:00'",
    )

    @field_validator("updated_at", mode="before")
    @classmethod
    def _updated_at_utc(cls, v):
        return ensure_utc(v)

    class Meta:
        is_table = True
        table_name = "inbox_entries"
        indexes = [
            # Every list/unread-count query filters by one of these. 0012
            # created them by hand (makemigrations does not emit an index
            # for db_index=True); declared here so the migration record
            # keeps them across a table rebuild (CHT-1410).
            Index(("recipient_user_id",), name="inbox_entries_recipient_user_id_idx"),
            Index(("team_id",), name="inbox_entries_team_id_idx"),
            # The sync scan (CHT-1607): one recipient's entries in cursor order.
            Index(
                ("recipient_user_id", "updated_at", "id"),
                name="inbox_entries_recipient_updated_idx",
            ),
            # Settling the entries of an issue or document that went away,
            # in bulk when a project is deleted (CHT-1626).
            Index(("issue_id",), name="inbox_entries_issue_id_idx"),
            Index(("document_id",), name="inbox_entries_document_id_idx"),
            # Every edit or delete of a comment looks for its entries (CHT-2386).
            Index(("comment_id",), name="inbox_entries_comment_id_idx"),
            # One open "nothing is left open under X" entry per recipient
            # and parent (CHT-1928): two closes racing past the service's
            # exists check would otherwise both write one.
            Index(
                ("recipient_user_id", "issue_id"),
                name="inbox_entries_open_children_closed_uq",
                unique=True,
                where="kind = 'CHILDREN_CLOSED' AND resolved_at IS NULL",
            ),
            # One open line per owner and change (CHT-2455): telling them
            # again rewrites it.
            Index(
                ("recipient_user_id", "issue_id"),
                name="inbox_entries_open_part_changed_uq",
                unique=True,
                where="kind IN ('PART_CHANGED', 'PART_REVIEW') AND resolved_at IS NULL",
            ),
            # One open @handle notice per recipient, team and principal
            # (CHT-1778): two writers racing past the service's lookup
            # would otherwise both add one.
            Index(
                ("recipient_user_id", "team_id", "handle_user_id"),
                name="inbox_entries_open_handle_notice_uq",
                unique=True,
                where="handle_user_id IS NOT NULL AND resolved_at IS NULL AND archived_at IS NULL",
            ),
            # Every watched change reads a team's open @handle notices.
            Index(("team_id", "handle_user_id"), name="inbox_entries_team_handle_idx"),
        ]
