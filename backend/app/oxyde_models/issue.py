"""Oxyde ORM Issue models.

Phase 2 migration from SQLAlchemy.
"""
import uuid
from datetime import datetime, timezone
from app.utils.datetimes import DateTimeUTC
from oxyde import Model, Field, Index
from app.oxyde_models.user import OxydeUser  # noqa: F401 — needed for FK resolution
from app.oxyde_models.label import OxydeLabel  # noqa: F401 — needed for FK/M2M resolution
from app.enums import IssueStatus, IssuePriority, IssueType, IssueRelationType, ActivityType, LimboType
from app.oxyde_models.enums import DbEnum


class OxydeIssue(Model):
    """Issue/task model."""

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    project_id: str = Field()
    identifier: str = Field(db_unique=True, db_index=True)
    number: int = Field()
    title: str = Field()
    description: str | None = Field(default=None)
    status: DbEnum(IssueStatus) = Field(default=IssueStatus.BACKLOG)
    priority: DbEnum(IssuePriority) = Field(default=IssuePriority.NO_PRIORITY)
    issue_type: DbEnum(IssueType) = Field(default=IssueType.TASK)
    estimate: int | None = Field(default=None)
    assignee_id: str | None = Field(default=None)
    # Whose part of the project it is (CHT-2457), someone in
    # ``project_owners``; the assignee is whose move it is now.
    owner_id: str | None = Field(default=None)
    creator: OxydeUser | None = Field(default=None, db_on_delete="SET NULL")
    sprint_id: str | None = Field(default=None)
    parent_id: str | None = Field(default=None)
    due_date: DateTimeUTC | None = Field(default=None)
    completed_at: DateTimeUTC | None = Field(default=None)
    # Claim lease (CHT-1246): set when an issue is self-claimed into
    # IN_PROGRESS (assignee_id == the claiming principal), extended by
    # re-claiming (heartbeat), and cleared whenever status leaves
    # IN_PROGRESS. NULL means "not leased" -- either never claimed, or
    # claimed via a path that doesn't grant a lease (e.g. a human
    # reassigning the ticket to someone else). An expired lease is
    # released back to TODO with its assignee kept (CHT-2009). See
    # IssueService.update() and claim_leases.release_expired_leases().
    lease_expires_at: DateTimeUTC | None = Field(default=None)
    # When the ticket was first claimed (CHT-1672): set the first time it
    # enters IN_PROGRESS, by any path, and never cleared. A close (-> done)
    # of a ticket with no claimed_at must pass its claim rituals, since
    # nothing else made it pass them. Not exposed in responses.
    claimed_at: DateTimeUTC | None = Field(default=None)
    # An epic's status follows its children (CHT-1901) until someone sets
    # it by hand, which pins it here. Ignored for other issue types.
    status_pinned: bool = Field(default=False)
    created_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))
    labels: list["OxydeLabel"] = Field(default_factory=list, db_m2m=True, db_through="OxydeIssueLabel")

    class Meta:
        is_table = True
        table_name = "issues"
        indexes = [
            # Mirrors migration 0011: keeps the lazy-release sweep's scan
            # (team activity-feed reads, PR #217 review finding 2) cheap.
            # Partial -- only actively-leased rows carry a value.
            Index(("lease_expires_at",), name="ix_issues_lease_expires_at",
                  where="lease_expires_at IS NOT NULL"),
            # Every project-scoped read, the parent walks (epic status,
            # epic progress, sub-issue lists) and sprint issue lists
            # filtered with no index until CHT-1935.
            Index(("project_id",), name="ix_issues_project_id"),
            # An identifier lookup walks the caller's projects and seeks
            # each one here, so an identifier out of scope misses exactly
            # as a missing one does (CHT-1805).
            Index(("project_id", "identifier"), name="ix_issues_project_identifier"),
            Index(("parent_id",), name="ix_issues_parent_id"),
            Index(("sprint_id",), name="ix_issues_sprint_id"),
            Index(("owner_id",), name="ix_issues_owner_id", where="owner_id IS NOT NULL"),
        ]


class OxydeIssueComment(Model):
    """Comment on an issue."""

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    issue_id: str = Field()
    author: OxydeUser | None = Field(default=None, db_on_delete="SET NULL")
    content: str = Field()
    created_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Meta:
        is_table = True
        table_name = "issue_comments"
        indexes = [
            # An issue's comments, newest first: issue view, the team
            # comment feed, a lane re-reading a channel ticket (CHT-2243).
            Index(("issue_id", "created_at"), name="ix_issue_comments_issue_created"),
        ]


class OxydeIssueCommentRecipient(Model):
    """Who an issue comment's @mentions reached, resolved once, in the
    comment's own transaction (CHT-2247). A comment with no rows here
    mentioned nobody it could reach: a broadcast, to `await --for-me`.
    The MENTION inbox entries are written from the same resolution."""

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    comment: OxydeIssueComment | None = Field(default=None, db_on_delete="CASCADE")
    # SET NULL, as for every record of who (CHT-1427): a comment whose
    # only recipient was deleted stays addressed, not a broadcast.
    user: OxydeUser | None = Field(default=None, db_on_delete="SET NULL")

    class Meta:
        is_table = True
        table_name = "issue_comment_recipients"
        indexes = [
            # One row per (comment, recipient); also what `--for-me`
            # probes, by comment then user.
            Index(("comment_id", "user_id"), unique=True, name="uq_issue_comment_recipient"),
            # Deleting a user sets their rows NULL; this finds them.
            Index(("user_id",), name="ix_issue_comment_recipients_user_id"),
        ]


class OxydeIssueActivity(Model):
    """Activity log for issues."""

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    issue: OxydeIssue | None = Field(default=None, db_on_delete="CASCADE")
    user: OxydeUser | None = Field(default=None, db_on_delete="SET NULL")
    activity_type: DbEnum(ActivityType) = Field()
    field_name: str | None = Field(default=None)
    old_value: str | None = Field(default=None)
    new_value: str | None = Field(default=None)
    # The comment a COMMENTED row records (CHT-2247); None on every other
    # type and on rows written before it. Not a foreign key: deleting a
    # comment leaves its history row, as before.
    comment_id: str | None = Field(default=None)
    # Whose request a move carried out, when an answer to a ritual set it
    # off: `user` gave the answer (CHT-2653). None on every other row and on
    # moves made before it. Not a foreign key. A logbook shows it when asked
    # to (`with_asked`, CHT-2785); no other response has it.
    asked_by_id: str | None = Field(default=None)
    created_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Meta:
        is_table = True
        table_name = "issue_activities"
        indexes = [
            # The activity feed every `chaotic await` polls joins through
            # this table; without these it scanned and sorted all of it on
            # every poll (CHT-2240).
            Index(("issue_id", "created_at"), name="ix_issue_activities_issue_created"),
            Index(("created_at", "issue_id"), name="ix_issue_activities_created_issue"),
            # One principal's rows, newest first: an agent's logbook (CHT-2252).
            Index(("user_id", "created_at"), name="ix_issue_activities_user_created"),
            # Which tickets used to be under one (CHT-2653).
            Index(("old_value",), name="ix_issue_activities_old_parent", where="field_name = 'parent_id'"),
        ]


class OxydeIssueFormerParent(Model):
    """What a ticket was under through one that was deleted since (CHT-2653).
    Its other former parents are in its history. Only for who may answer a
    review (services/owner_review.py); nobody is shown it."""

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    issue: OxydeIssue | None = Field(default=None, db_on_delete="CASCADE")
    parent: OxydeIssue | None = Field(default=None, db_on_delete="CASCADE")

    class Meta:
        is_table = True
        table_name = "issue_former_parents"
        indexes = [
            Index(("issue_id",), name="ix_issue_former_parents_issue"),
            Index(("parent_id",), name="ix_issue_former_parents_parent"),
        ]


class OxydeIssueRelation(Model):
    """Relationship between issues."""

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    issue_id: str = Field()
    related_issue_id: str = Field()
    relation_type: DbEnum(IssueRelationType) = Field(default=IssueRelationType.RELATES_TO)
    created_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Meta:
        is_table = True
        table_name = "issue_relations"
        indexes = [
            # One relation row per pair (0001, raw SQL); declared here so the
            # migration record keeps it (CHT-1410).
            Index(("issue_id", "related_issue_id"), unique=True, name="uq_issue_relation"),
        ]


class OxydeIssueLabel(Model):
    """Junction table for issue-label links."""

    issue: OxydeIssue | None = Field(default=None, db_pk=True, db_on_delete="CASCADE")
    label: OxydeLabel | None = Field(default=None, db_pk=True, db_on_delete="CASCADE")

    class Meta:
        is_table = True
        table_name = "issue_labels"


class OxydeTicketLimbo(Model):
    """One row per open intent on a ticket.

    Under the unified intent+limbo model, a single limbo row
    represents the user's intent to claim or close a ticket. The
    rituals blocking that intent live in the child
    `ticket_limbo_blockers` table — one blocker row per pending
    ritual. The intent is fully resolved when all of its blockers
    have `resolved_at` set; at that point `cleared_at` is stamped on
    the parent and the one-step auto-transition fires.

    db_on_delete annotations match the SQL constraints in migration
    0005's CREATE statement so `oxyde makemigrations` doesn't generate
    spurious schema-drift diffs.
    """

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    issue_id: str = Field(db_on_delete="CASCADE")
    # DbEnum, not a bare str (CHT-1353): the column stores the NAME
    # ("CLAIM"/"CLOSE") like every other enum column, reads back as a
    # member, and serialises to the VALUE on the wire -- so no boundary
    # has to translate it by hand, and test_dbenum_contract covers it.
    limbo_type: DbEnum(LimboType) = Field()
    requested_by_id: str = Field(db_on_delete="CASCADE")
    requested_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))
    cleared_at: DateTimeUTC | None = Field(default=None)
    cleared_by_id: str | None = Field(default=None, db_on_delete="SET NULL")
    # Its last ritual is answered and the ticket has yet to move: set with
    # the answer, cleared with the move or with the reason there was none.
    # Still set at startup, the server stopped in between (CHT-2537).
    move_due: bool = Field(default=False)
    # A CLAIM asked for by trying to close a ticket nobody had claimed. Its
    # answers start the ticket; the close still has to be asked for (CHT-2517).
    for_close: bool = Field(default=False)

    class Meta:
        is_table = True
        table_name = "ticket_limbo"
        indexes = [
            # The exclusive intent lock: one open intent per (issue, type)
            # (0004/0005, raw SQL); declared so the record keeps it (CHT-1410).
            Index(("issue_id", "limbo_type"), unique=True, name="uq_ticket_limbo_open_intent",
                  where="cleared_at IS NULL"),
        ]


class OxydeTicketLimboBlocker(Model):
    """One row per ritual blocking an intent.

    Lives under a parent `OxydeTicketLimbo`. Resolved (attested or
    approved) blockers carry `resolved_at` / `resolved_by_id`. When
    every blocker for a limbo is resolved, the parent intent fires.

    db_on_delete annotations match the SQL constraints in migration
    0005:
    * limbo_id: parent intent deletion cascades blockers.
    * ritual_id: ritual deletion cascades blockers (no orphans
      pointing at deleted rituals).
    * resolved_by_id: user deletion sets the field NULL so audit
      trails survive principal removal.
    """

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    limbo_id: str = Field(db_on_delete="CASCADE")
    ritual_id: str = Field(db_on_delete="CASCADE")
    resolved_at: DateTimeUTC | None = Field(default=None)
    resolved_by_id: str | None = Field(default=None, db_on_delete="SET NULL")

    class Meta:
        is_table = True
        table_name = "ticket_limbo_blockers"
        indexes = [
            # One blocker per (intent, ritual) (0005, raw SQL); declared so the
            # record keeps it (CHT-1410).
            Index(("limbo_id", "ritual_id"), unique=True, name="uq_ticket_limbo_blocker"),
        ]


class OxydeIssueDescriptionRevision(Model):
    """Immutable snapshot of an issue's description at a point in time.

    A new row is appended every time an issue update changes description.
    Version numbers are monotonically increasing per issue; v1 is the
    initial state at creation (even if the description was empty —
    "I started with nothing" is useful history).
    """

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    # No standalone index on issue_id: the composite UNIQUE
    # (issue_id, version) below covers per-issue lookups.
    issue_id: str = Field()
    version: int = Field()
    description: str | None = Field(default=None)
    author: OxydeUser | None = Field(default=None, db_on_delete="SET NULL")
    created_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Meta:
        is_table = True
        table_name = "issue_description_revisions"
        indexes = [
            Index(("issue_id", "version"), unique=True, name="uq_issue_description_revisions_issue_version"),
        ]


class OxydeBudgetTransaction(Model):
    """Records effort spent when issues are completed."""

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    sprint_id: str = Field()
    issue_id: str | None = Field(default=None)
    user_id: str | None = Field(default=None)
    points: int = Field()
    tokens: int | None = Field(default=None)
    issue_identifier: str = Field()
    issue_title: str = Field()
    sprint_name: str = Field()
    created_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Meta:
        is_table = True
        table_name = "budget_transactions"
        indexes = [
            # A sprint's transactions and the epic progress ticks (CHT-1935).
            Index(("sprint_id",), name="ix_budget_transactions_sprint_id"),
        ]
