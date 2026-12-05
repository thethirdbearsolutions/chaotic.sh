"""Activity old_value/new_value carry an enum's value, not its name (CHT-1347).

`issue_activities.old_value` / `new_value` are plain text columns that
clients get back as stored. For a status, priority or type change the
writer recorded the enum member's name ("HIGH", "IN_PROGRESS"), and an
older writer once recorded `str(member)` ("IssueStatus.BACKLOG"), while
every other enum on the wire is the value ("high", "in_progress"). The
writer now records the value (`issue_service.activity_value`); this
rewrites the rows already written, so history and new rows agree and
no client has to compensate.

Only field changes are touched (activity types STATUS_CHANGED,
PRIORITY_CHANGED, UPDATED and LEASE_EXPIRED), only where `field_name`
is `status`, `priority` or `issue_type`, and only values in the frozen
maps below. Anything else is left alone: ids, identifiers, titles, and
the notes of ritual rows, whose `field_name` is a ritual's name and so
could be "status". Data only, so the replay ignores it.

The downgrade leaves the values in place. The web app before this
migration lowercased whatever it read, so it shows them unchanged; the
CLI, MCP tools and Android app display them as stored, lowercase.

Created: 2026-12-05
"""

depends_on = "0051_one_active_sprint_per_project"

# The activity types that record a field's old and new value.
_FIELD_CHANGES = "('STATUS_CHANGED', 'PRIORITY_CHANGED', 'UPDATED', 'LEASE_EXPIRED')"

# field_name -> (enum class name, members' names), frozen 2026-12-05.
# Every member's value is its name lowercased.
_FIELDS = {
    "status": ("IssueStatus", ["BACKLOG", "TODO", "IN_PROGRESS", "IN_REVIEW", "DONE", "CANCELED"]),
    "priority": ("IssuePriority", ["NO_PRIORITY", "URGENT", "HIGH", "MEDIUM", "LOW"]),
    "issue_type": ("IssueType", ["TASK", "BUG", "FEATURE", "CHORE", "DOCS", "TECH_DEBT", "REFACTOR", "EPIC"]),
}


def _rewrites(cls, names):
    """Stored form -> value, for the bare name and the str(member) form."""
    out = {}
    for name in names:
        out[name] = name.lower()
        out[f"{cls}.{name}"] = name.lower()
    return out


def upgrade(ctx):
    """Apply migration."""
    for field, (cls, names) in _FIELDS.items():
        mapping = _rewrites(cls, names)
        in_list = ", ".join(f"'{stored}'" for stored in mapping)
        for col in ("old_value", "new_value"):
            whens = " ".join(f"WHEN '{stored}' THEN '{value}'" for stored, value in mapping.items())
            ctx.execute(
                f"UPDATE issue_activities SET {col} = CASE {col} {whens} ELSE {col} END "
                f"WHERE activity_type IN {_FIELD_CHANGES} AND field_name = '{field}' AND {col} IN ({in_list})"
            )


def downgrade(ctx):
    """Revert migration."""
    # Nothing to restore: the values are the wire form, and the earlier
    # web app lowercased names anyway.
