"""Clean up duplicate planned sprints (CHT-2176).

Data only: no schema change, so `makemigrations` sees nothing and the
replay records nothing.

A project has one planned ("next") sprint, which a close activates, but
concurrent first calls to SprintService.ensure_sprints_exist each found
none and each created one (ten requests made thirteen). The service now
keeps the first one inserted and deletes the others
(`SprintService._create_planned_sprint`); this removes the duplicates
already made.

A project with more than one planned sprint keeps the oldest
(created_at, then id). The service settles a live race by rowid instead,
but a rowid is not stable across a VACUUM or a rebuilt table, and
created_at is what get_next_sprint (and so `close`) already prefers. The issues and documents of the others move to
it, so nothing planned for "next sprint" is lost. Then each duplicate is
deleted, unless budget transactions or ritual attestations name it (a
planned sprint is never charged or attested, so this is not expected);
such a duplicate is closed instead (status COMPLETED, closed_at and
updated_at now), as 0051 closed duplicate active sprints, so no history
is lost.

The downgrade does nothing: deleted duplicates stay deleted.

Created: 2026-12-20 05:52:58
"""

depends_on = "0063_inbox_entry_handle_user_id"


# Stored datetime format (0040).
_NOW = "strftime('%Y-%m-%d %H:%M:%f', 'now') || '000'"

# A planned sprint that is not its project's oldest planned one. Enums
# are stored by name.
_EXTRA = (
    "SELECT s.id FROM sprints s WHERE s.status = 'PLANNED' AND EXISTS ("
    "SELECT 1 FROM sprints older WHERE older.project_id = s.project_id AND older.status = 'PLANNED' "
    "AND (older.created_at < s.created_at OR (older.created_at = s.created_at AND older.id < s.id)))"
)

# The planned sprint a duplicate's rows move to: its project's oldest.
_KEPT_FOR = (
    "SELECT keep.id FROM sprints keep JOIN sprints dup ON dup.project_id = keep.project_id "
    "WHERE dup.id = {col} AND keep.status = 'PLANNED' AND NOT EXISTS ("
    "SELECT 1 FROM sprints older WHERE older.project_id = keep.project_id AND older.status = 'PLANNED' "
    "AND (older.created_at < keep.created_at OR (older.created_at = keep.created_at AND older.id < keep.id)))"
)


def upgrade(ctx):
    """Apply migration."""
    # Data, not schema, so the replay ignores it. Rows move first, while
    # the duplicates are still PLANNED and can be found.
    for table in ("issues", "documents"):
        ctx.execute(
            f"UPDATE {table} SET sprint_id = ({_KEPT_FOR.format(col=table + '.sprint_id')}) "
            f"WHERE sprint_id IN ({_EXTRA})"
        )
    ctx.execute(
        f"DELETE FROM sprints WHERE id IN ({_EXTRA}) "
        "AND NOT EXISTS (SELECT 1 FROM budget_transactions bt WHERE bt.sprint_id = sprints.id) "
        "AND NOT EXISTS (SELECT 1 FROM ritual_attestations ra WHERE ra.sprint_id = sprints.id)"
    )
    ctx.execute(
        f"UPDATE sprints SET status = 'COMPLETED', closed_at = COALESCE(closed_at, {_NOW}), "
        f"updated_at = {_NOW} WHERE id IN ({_EXTRA})"
    )


def downgrade(ctx):
    """Revert migration: nothing to undo (a data cleanup)."""
