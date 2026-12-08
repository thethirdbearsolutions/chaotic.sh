"""Settle read gate and review entries from before resolved_at (CHT-1623).

Data only: no schema change, so the replay (collect mode) skips it.

The inbox now de-dupes a re-fired gate or review against entries that
are neither settled (`resolved_at`) nor archived, instead of against
unread ones (`InboxService._has_open_entry`). Since 0027 every settle
path stamps `resolved_at`. A GATE_PENDING or REVIEW_REQUESTED entry
created *before* 0027 that its recipient had read was either decided
or only read, and nothing recorded which (0027's docstring). Left as
is, it would look open for ever and swallow the next real request for
the same ritual and issue.

So every such entry, created before 0027 was applied, read, and with
no resolved_at, is settled now: resolved_at = read_at, and a fresh
updated_at so a syncing device sees it go. One whose gate is in fact
still pending loses its approve/reject row, which its recipient had
already seen. The gate itself is untouched, stays decidable from the
issue, and the next time it fires a new entry is created.

Archived entries are included: the de-dupe ignores archiving (an
archived, undecided request still shows under Approvals), so an old
archived one would block the next request just the same.

0027's applied_at comes from oxyde_migrations. A database without that
row (hand-built, never migrated through 0027) matches nothing: the
subquery is NULL. Unread and post-0027 rows are never touched.
updated_at is written with microseconds, as the app writes it. No
push withdrawal is sent for these: they were already read.

The downgrade does nothing: which rows were settled here is not
recorded, and the data is correct for the old code too (it keys
on read_at, which this leaves alone).
"""

depends_on = "0053_access_policies"

SETTLE_SQL = (
    "UPDATE inbox_entries "
    "SET resolved_at = read_at, updated_at = strftime('%Y-%m-%d %H:%M:%f', 'now') || '000' "
    "WHERE kind IN ('GATE_PENDING', 'REVIEW_REQUESTED') "
    "AND resolved_at IS NULL AND read_at IS NOT NULL "
    "AND datetime(created_at) < ("
    "SELECT datetime(applied_at) FROM oxyde_migrations WHERE name = '0027_inbox_sync_columns')"
)


def _recording(ctx) -> bool:
    """True in the replay (collect mode); see 0017."""
    return getattr(ctx, "_mode", "execute") == "collect"


def upgrade(ctx):
    """Apply migration."""
    if not _recording(ctx):
        ctx.execute(SETTLE_SQL)


def downgrade(ctx):
    """Nothing to undo (see the docstring)."""
