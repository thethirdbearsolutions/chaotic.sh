"""Clear inbox rows left by accounts and agents deleted before CHT-1540.

Data only: no schema change, so the replay (collect mode) skips it.

`inbox_entries.recipient_user_id` and `source_user_id` carry no
foreign key (no migration ever created one), and until CHT-1540 a
delete did not clear them by hand either. So a database that has seen
a delete can still hold:

- entries addressed to a principal that no longer exists. Nothing reads
  them (their recipient cannot sign in), but they keep the text of
  mentions, reviews and gate requests. They are deleted;
- other people's entries naming a deleted principal as the sender. The
  inbox API stops sending such an id (CHT-1540), but the column keeps
  it. It is set to NULL. Open entries (not settled, not archived) also
  get a fresh updated_at, so a synced device re-fetches them without the
  sender, as InboxService.forget_principals does for a new delete;
  settled and archived ones are not re-sent.

Rows whose ids name an existing user are never touched. The downgrade
does nothing: the deleted rows named no one, and the cleared ids named
no one either.
"""

depends_on = "0054_settle_read_decision_entries"

_GONE = "NOT IN (SELECT id FROM users)"
_NOW = "strftime('%Y-%m-%d %H:%M:%f', 'now') || '000'"

FORGET_SQL = [
    f"DELETE FROM inbox_entries WHERE recipient_user_id {_GONE}",
    f"UPDATE inbox_entries SET source_user_id = NULL, updated_at = {_NOW} "
    f"WHERE source_user_id IS NOT NULL AND source_user_id {_GONE} "
    "AND resolved_at IS NULL AND archived_at IS NULL",
    f"UPDATE inbox_entries SET source_user_id = NULL "
    f"WHERE source_user_id IS NOT NULL AND source_user_id {_GONE}",
]


def _recording(ctx) -> bool:
    """True in the replay (collect mode); see 0017."""
    return getattr(ctx, "_mode", "execute") == "collect"


def upgrade(ctx):
    """Apply migration."""
    if _recording(ctx):
        return
    for statement in FORGET_SQL:
        ctx.execute(statement)


def downgrade(ctx):
    """Nothing to undo (see the docstring)."""
