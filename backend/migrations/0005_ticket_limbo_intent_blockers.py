"""Refactor ticket_limbo to intent + blockers model.

The pre-refactor schema had `ticket_limbo` as a per-ritual row table:
each pending ritual got its own row. That conflicted with the partial
UNIQUE on `(issue_id, limbo_type)` introduced in 0004 — issues with
2+ pending rituals of the same trigger silently lost all but one
limbo row (per the IntegrityError fallback in `_create_limbo_record`).

The unified intent+limbo model wants:
  * One row in `ticket_limbo` per intent: `(issue_id, limbo_type)`
    is unique while `cleared_at IS NULL` (the exclusive intent lock).
  * One row in the new `ticket_limbo_blockers` table per blocking
    ritual: `(limbo_id, ritual_id)` is unique. Each blocker has its
    own `resolved_at`/`resolved_by_id`. The intent is fully resolved
    when all of its blockers are resolved.

Data migration strategy:
  1. Note the existing `ticket_limbo` rows.
  2. Delete redundant OPEN rows only: they must be unique per
     `(issue_id, limbo_type)`, which 0004 already arranged for, but
     this re-asserts it. Closed rows are preserved as historical records.
  3. Rebuild `ticket_limbo` without the `ritual_id` column using the
     12-step CREATE/INSERT/DROP/RENAME pattern. ALTER TABLE DROP
     COLUMN is only available in SQLite 3.35+, and even then it
     interacts poorly with FK constraints; the rebuild pattern is
     portable across SQLite versions.
  4. Create the new `ticket_limbo_blockers` table.
  5. For each row noted, insert a corresponding blocker. Open rows
     (cleared_at IS NULL) go under the canonical OPEN row for their
     `(issue_id, limbo_type)` group. Closed rows stay individually owned
     (the canonical row for a closed group is itself), preserving
     per-historical-event audit.

Created: 2026-04-26
"""

depends_on = "0004_ritual_intent_unique_indexes"


def upgrade(ctx):
    """Apply migration."""
    # The 12-step rebuild (https://www.sqlite.org/lang_altertable.html)
    # requires foreign_keys=OFF during the table swap so the DROP of the
    # old `ticket_limbo` doesn't fail the FK check from blockers, AND
    # so SQLite rewrites cross-table FK references against the renamed
    # table without leaving stale ones behind.
    #
    # We toggle here and run `foreign_key_check` after the rebuild to
    # surface any orphaned references that may have been created by
    # earlier (foreign_keys=OFF default) operations. The original
    # PRAGMA value is restored at the end so callers that enabled it
    # for prod safety see consistent behavior post-migration.
    prev_fk = ctx.execute("PRAGMA foreign_keys")
    try:
        prev_fk_value = list(prev_fk)[0][0] if prev_fk is not None else 0
    except (TypeError, IndexError):
        prev_fk_value = 0
    ctx.execute("PRAGMA foreign_keys = OFF")

    # 1. Note the old rows. The blockers are made from these after the
    #    rebuild: `foreign_keys = OFF` does nothing inside the migration's
    #    transaction, so the DROP below would delete every blocker already
    #    there through its ON DELETE CASCADE (CHT-2392).
    ctx.execute("""
        CREATE TABLE ticket_limbo_before AS
        SELECT id, issue_id, limbo_type, ritual_id, cleared_at, cleared_by_id FROM ticket_limbo
    """)

    # 2. Delete redundant OPEN rows only — keep MIN(id) per group.
    #    Closed rows are preserved verbatim as historical records.
    ctx.execute("""
        DELETE FROM ticket_limbo
        WHERE cleared_at IS NULL
        AND id NOT IN (
            SELECT MIN(id) FROM ticket_limbo
            WHERE cleared_at IS NULL
            GROUP BY issue_id, limbo_type
        )
    """)

    # 3. Rebuild ticket_limbo without `ritual_id`. Portable across
    #    SQLite versions and avoids the FK-disable dance that DROP
    #    COLUMN requires when a column has a foreign key.
    ctx.execute("""
        CREATE TABLE ticket_limbo_new (
            id VARCHAR(36) NOT NULL PRIMARY KEY,
            issue_id VARCHAR(36) NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
            limbo_type VARCHAR(5) NOT NULL,
            requested_by_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            requested_at DATETIME NOT NULL,
            cleared_at DATETIME,
            cleared_by_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL
        )
    """)
    ctx.execute("""
        INSERT INTO ticket_limbo_new
            (id, issue_id, limbo_type, requested_by_id, requested_at, cleared_at, cleared_by_id)
        SELECT
            id, issue_id, limbo_type, requested_by_id, requested_at, cleared_at, cleared_by_id
        FROM ticket_limbo
    """)
    # The partial UNIQUE index on (issue_id, limbo_type) WHERE
    # cleared_at IS NULL was created in 0004 against the old table;
    # it's gone with the DROP. Re-create on the new table.
    ctx.execute("DROP INDEX IF EXISTS uq_ticket_limbo_open_intent")
    ctx.execute("DROP TABLE ticket_limbo")
    ctx.execute("ALTER TABLE ticket_limbo_new RENAME TO ticket_limbo")
    ctx.execute("""
        CREATE UNIQUE INDEX IF NOT EXISTS uq_ticket_limbo_open_intent
        ON ticket_limbo (issue_id, limbo_type)
        WHERE cleared_at IS NULL
    """)

    # 4. Create blockers table.
    ctx.execute("""
        CREATE TABLE IF NOT EXISTS ticket_limbo_blockers (
            id VARCHAR(36) NOT NULL PRIMARY KEY,
            limbo_id VARCHAR(36) NOT NULL REFERENCES ticket_limbo(id) ON DELETE CASCADE,
            ritual_id VARCHAR(36) NOT NULL REFERENCES rituals(id) ON DELETE CASCADE,
            resolved_at DATETIME,
            resolved_by_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL
        )
    """)
    ctx.execute("""
        CREATE UNIQUE INDEX IF NOT EXISTS uq_ticket_limbo_blocker
        ON ticket_limbo_blockers (limbo_id, ritual_id)
    """)

    # 5a. Open rows: parent every blocker under the canonical OPEN row
    #     of its (issue_id, limbo_type) group. Resolved fields stay null
    #     (the open row was never cleared).
    ctx.execute("""
        INSERT OR IGNORE INTO ticket_limbo_blockers
            (id, limbo_id, ritual_id, resolved_at, resolved_by_id)
        SELECT
            src.id,
            (SELECT MIN(tl.id) FROM ticket_limbo_before tl
             WHERE tl.issue_id = src.issue_id
               AND tl.limbo_type = src.limbo_type
               AND tl.cleared_at IS NULL),
            src.ritual_id,
            NULL,
            NULL
        FROM ticket_limbo_before src
        WHERE src.cleared_at IS NULL
    """)

    # 5b. Closed rows: each historical row stays individually owned
    #     (its blocker points at itself). Preserves per-event timestamp
    #     and attribution rather than collapsing distinct close events
    #     into a single "mega-event".
    ctx.execute("""
        INSERT OR IGNORE INTO ticket_limbo_blockers
            (id, limbo_id, ritual_id, resolved_at, resolved_by_id)
        SELECT
            src.id,
            src.id,
            src.ritual_id,
            src.cleared_at,
            src.cleared_by_id
        FROM ticket_limbo_before src
        WHERE src.cleared_at IS NOT NULL
    """)

    ctx.execute("DROP TABLE ticket_limbo_before")

    # Validate FK integrity post-rebuild and restore the original
    # foreign_keys PRAGMA value. `foreign_key_check` returns rows for
    # any remaining violations; if we get any back, surface them as a
    # migration failure so an operator can investigate rather than
    # silently shipping orphaned data.
    violations = ctx.execute("PRAGMA foreign_key_check")
    try:
        violation_rows = list(violations) if violations is not None else []
    except TypeError:
        violation_rows = []
    if violation_rows:
        raise RuntimeError(
            "Migration 0005 found FK violations after rebuild: "
            f"{violation_rows!r}. Investigate before re-running."
        )
    if prev_fk_value:
        ctx.execute("PRAGMA foreign_keys = ON")


def downgrade(ctx):
    """Revert migration.

    IRREVERSIBLE in the strict sense — restore from a pre-0005 backup
    if you need byte-exact recovery. This downgrade reconstructs an
    APPROXIMATION of the pre-0005 schema:

    * `ritual_id` column is re-added.
    * Intents fan back out into per-ritual rows, each open or cleared as
      its blocker was. The original per-row `requested_by_id` /
      `requested_at` are unrecoverable: every reconstructed row receives
      the canonical intent's values.
    * An issue can then have several open rows, which 0004's unique index
      does not allow, so the index stays dropped (CHT-2392): that keeps
      every pending ritual. Upgrading again makes the index again.
    * If a ritual was hard-deleted between upgrade and downgrade,
      its blocker survives but the reconstructed `ticket_limbo` row
      will violate the FK to `rituals`. Caller is responsible for
      checking integrity.
    """
    ctx.execute("DROP INDEX IF EXISTS uq_ticket_limbo_open_intent")
    ctx.execute("ALTER TABLE ticket_limbo ADD COLUMN ritual_id VARCHAR(36) REFERENCES rituals(id) ON DELETE CASCADE")

    # The row itself takes one blocker's ritual: its own blocker's (step 5b),
    # unless that is resolved and the intent is not, else one that is still
    # open, else any.
    ctx.execute("""
        UPDATE ticket_limbo
        SET ritual_id = COALESCE(
            (SELECT b.ritual_id FROM ticket_limbo_blockers b
             WHERE b.limbo_id = ticket_limbo.id AND b.id = ticket_limbo.id
               AND (ticket_limbo.cleared_at IS NOT NULL OR b.resolved_at IS NULL)),
            (SELECT b.ritual_id FROM ticket_limbo_blockers b
             WHERE b.limbo_id = ticket_limbo.id
             ORDER BY b.resolved_at IS NOT NULL, b.id LIMIT 1)
        )
    """)

    # Every other blocker becomes a row of its own. With a new id: the
    # blocker's may be that of the row it blocks.
    ctx.execute("""
        INSERT INTO ticket_limbo
            (id, issue_id, ritual_id, limbo_type, requested_by_id,
             requested_at, cleared_at, cleared_by_id)
        SELECT
            lower(hex(randomblob(16))),
            tl.issue_id,
            b.ritual_id,
            tl.limbo_type,
            tl.requested_by_id,
            tl.requested_at,
            COALESCE(b.resolved_at, tl.cleared_at),
            COALESCE(b.resolved_by_id, tl.cleared_by_id)
        FROM ticket_limbo_blockers b
        JOIN ticket_limbo tl ON tl.id = b.limbo_id
        WHERE b.ritual_id != tl.ritual_id
    """)

    ctx.execute("DROP INDEX IF EXISTS uq_ticket_limbo_blocker")
    ctx.execute("DROP TABLE IF EXISTS ticket_limbo_blockers")
