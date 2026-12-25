"""What was last decided about a ticket, for as long as it's news (CHT-2567).

An approval or a rejection moves nothing by itself, so without this a
ticket reads the same before and after.
"""
from __future__ import annotations

from oxyde import execute_raw

from app.schemas.issue import IssueDecision

_CHUNK = 400

# Sent back stands until somebody asks again, whatever the status: an agent
# who has taken it up is still answering it. Approved stands until the
# status moves. Neither is news once the ticket is finished, and an answer
# that came from nobody (an automatic one) isn't somebody's decision.
_DECIDED = """
    SELECT d.*, r.name AS ritual_name, u.name AS by_name
    FROM (
        SELECT issue_id, ritual_id, 'sent_back' AS verdict, rejected_by_id AS by_id, rejected_at AS at, note
        FROM ritual_rejections WHERE superseded_at IS NULL AND issue_id IN ({ids})
        UNION ALL
        SELECT issue_id, ritual_id, 'approved', approved_by, approved_at, approval_note
        FROM ritual_attestations a WHERE approved_at IS NOT NULL AND approved_by IS NOT NULL AND issue_id IN ({ids})
        AND NOT EXISTS (
            SELECT 1 FROM issue_activities m WHERE m.issue_id = a.issue_id
            AND m.activity_type = 'STATUS_CHANGED' AND m.created_at >= a.approved_at
        )
    ) d
    JOIN issues i ON i.id = d.issue_id JOIN rituals r ON r.id = d.ritual_id LEFT JOIN users u ON u.id = d.by_id
    WHERE r.is_active = 1 AND r.approval_mode IN ('REVIEW', 'GATE') AND i.status NOT IN ('DONE', 'CANCELED')
    ORDER BY d.verdict = 'sent_back', d.at, d.ritual_id
"""


async def last_decisions(issue_ids) -> dict[str, IssueDecision]:
    """The newest decision on each of these tickets that has one. One that
    sent the ticket back comes before any approval: it still needs work."""
    ids, found = sorted({i for i in issue_ids if i}), {}
    for start in range(0, len(ids), _CHUNK):
        chunk = ids[start:start + _CHUNK]
        # raw: compares an approval with the ticket's status changes, in a subquery
        rows = await execute_raw(_DECIDED.format(ids=", ".join("?" for _ in chunk)), [*chunk, *chunk])
        found.update({row["issue_id"]: IssueDecision(**{k: v for k, v in row.items() if k != "issue_id"}) for row in rows})
    return found
