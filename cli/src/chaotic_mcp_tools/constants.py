"""Value lists shared by every tool signature (and by the CLI's own
``issue`` commands, which import them from here so there is exactly one
copy)."""
from __future__ import annotations

from typing import Literal

ISSUE_TYPES = ["task", "bug", "feature", "chore", "docs", "tech_debt", "refactor", "epic"]
ISSUE_TYPE_ALIASES = {
    "feat": "feature",
    "improvement": "feature",
    "doc": "docs",
    "debt": "tech_debt",
    "techdebt": "tech_debt",
    "tech-debt": "tech_debt",
}

STATUS_VALUES = Literal["backlog", "todo", "in_progress", "in_review", "done", "canceled"]
PRIORITY_VALUES = Literal["no_priority", "low", "medium", "high", "urgent"]
SORT_FIELDS = Literal["created", "updated", "priority", "status", "title", "estimate"]
SORT_ORDER = Literal["asc", "desc"]
RELATION_TYPES = Literal["blocks", "relates_to", "duplicates"]
SPRINT_STATUS_VALUES = Literal["planned", "active", "completed"]

# issue_list's `where` (CHT-1718); the syntax is docs/issue-query.md.
WHERE_DESC = (
    "A query, ANDed with the other filters. Clauses are `field op values`, "
    "space-separated and ANDed; `or` binds looser; parentheses nest. Ops: "
    "= (any of, comma-separated), != (none of), ~= contains, !~= does not "
    "contain, ^= begins with; an empty value means empty (`sprint=`), "
    "`a..b`/`a..`/`..b` is a range for estimate and dates. Fields: status, "
    "priority, type, assignee, owner (whose part it is; `owner=` for nobody's), creator, project, sprint, label, estimate, "
    "parent, blocks, blocked_by, related, identifier, created, updated, "
    "completed, due, title, text (blocks=CHT-1: issues that block CHT-1). "
    "Dates take YYYY-MM-DD, today, or -7d/-2w/-12h. A name that matches "
    "nothing (label, person, sprint, issue) is an error, not an empty list. Examples: "
    "`status=todo,in_progress priority!=low`, `assignee=me or assignee=`, "
    "`label=bug estimate=3..`, `created=-7d..`, `title~=\"login page\"`. "
    "sort_by/order still apply."
)

# The one HTTP-only parameter. Present on a tool's schema only when the
# bound backend's Capabilities.team_param is True (registry.bind).
TEAM_FIELD_DESC = (
    "Team id, key, or name. Only needed when this key can see several teams."
)


# CHT-2133: after a review-mode attestation, say what happens next, so an
# agent neither reads it as self-approval nor stalls waiting for one. A
# ticket ritual's attestation tells the team's admins at once; a sprint
# ritual's tells them only once the sprint is closed and waits on it.
AWAITING_APPROVAL_NEXT = (
    "Recorded as a request for approval; this approved nothing. A human approves (or "
    "rejects) it next, and the team's admins are told in their inbox. Until then the "
    "claim or close it gates stays refused; other work may go on."
)


def awaiting_next(attestation: dict) -> str:
    """What comes after attesting a ticket's review ritual: whom it waits
    for (CHT-2456)."""
    if asked := attestation.get("asked"):
        return (
            f"Recorded as a request for approval; this approved nothing. {' or '.join(asked)} looks after this part "
            "and approves or rejects it next; they are told in their inbox, and a team admin can answer too. Until "
            "then the claim or close it gates stays refused; other work may go on."
        )
    if why := attestation.get("no_owner_because"):
        return f"{AWAITING_APPROVAL_NEXT} No owner can answer it: {why}."
    return AWAITING_APPROVAL_NEXT


AWAITING_APPROVAL_NEXT_SPRINT = (
    "Recorded as a request for approval; this approved nothing. A human approves (or "
    "rejects) it next; the team's admins are told in their inbox once the sprint is closed "
    "and waits on its rituals. The sprint's rotation waits for that approval; other work may go on."
)
