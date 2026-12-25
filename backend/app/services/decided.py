"""What was last decided about a ticket, for as long as it's news (CHT-2567).

An approval or a rejection moves nothing by itself, so without this a
ticket reads the same before and after.
"""
from __future__ import annotations

from oxyde import execute_raw

from app.oxyde_models.ritual import OxydeRitualAttestation, OxydeRitualRejection
from app.schemas.issue import IssueDecision

_CHUNK = 400

# Sent back stands until somebody asks again, or the ticket is finished: an
# agent who has taken it up is still answering it. Approved stands until the
# status moves. A ritual that no longer decides about this ticket (it's in
# another project now, say) leaves nothing standing: nobody could ask again.
# Nor does a no to a claim that went ahead: a claim is asked about once.
# Its conditions aren't looked at, so one that stopped applying by those does.
#
# An automatic answer has whoever gave it as its approver, and its ritual may
# have become a review since. Only a gate is rightly answered and approved by
# one and the same, and never by an agent.
#
# By way of the project's rituals, of which there are few: that is how both
# tables are indexed.
_DECIDED = """
    WITH asked AS (
        SELECT i.id AS issue_id, r.id AS ritual_id, r.name AS ritual_name, r.approval_mode AS mode,
            r.trigger = 'TICKET_CLAIM' AND i.claimed_at IS NOT NULL AS claimed
        FROM issues i CROSS JOIN rituals r
        WHERE i.id IN ({ids}) AND i.status NOT IN ('DONE', 'CANCELED') AND r.project_id = i.project_id
        AND r.is_active = 1 AND r.trigger IN ('TICKET_CLOSE', 'TICKET_CLAIM') AND r.approval_mode IN ('REVIEW', 'GATE')
    )
    SELECT q.issue_id, q.ritual_id, q.ritual_name, 'sent_back' AS verdict,
        d.rejected_by_id AS by_id, u.name AS by_name, d.rejected_at AS at, d.note AS note
    FROM asked q CROSS JOIN ritual_rejections d ON d.ritual_id = q.ritual_id AND d.issue_id = q.issue_id
    LEFT JOIN users u ON u.id = d.rejected_by_id
    WHERE d.superseded_at IS NULL AND NOT q.claimed AND NOT EXISTS (
        SELECT 1 FROM issue_activities m WHERE m.issue_id = q.issue_id AND m.created_at >= d.rejected_at
        AND m.activity_type = 'STATUS_CHANGED' AND LOWER(m.new_value) IN ('done', 'canceled')
    )
    UNION ALL
    SELECT q.issue_id, q.ritual_id, q.ritual_name, 'approved', d.approved_by, u.name, d.approved_at,
        CASE q.mode WHEN 'GATE' THEN COALESCE(d.approval_note, d.note) ELSE d.approval_note END
    FROM asked q CROSS JOIN ritual_attestations d ON d.ritual_id = q.ritual_id AND d.issue_id = q.issue_id
    JOIN users u ON u.id = d.approved_by
    WHERE d.approved_at IS NOT NULL
    AND (d.approved_by IS NOT d.attested_by OR (q.mode = 'GATE' AND u.is_agent = 0))
    AND NOT EXISTS (
        SELECT 1 FROM issue_activities m WHERE m.issue_id = q.issue_id AND m.created_at >= d.approved_at
        AND m.activity_type = 'STATUS_CHANGED'
    )
"""


async def last_decisions(issue_ids) -> dict[str, IssueDecision]:
    """The newest decision on each of these tickets that has one. One that
    sent the ticket back comes before any approval: it still needs work."""
    ids, found = sorted({i for i in issue_ids if i}), {}
    for start in range(0, len(ids), _CHUNK):
        chunk = ids[start:start + _CHUNK]
        # raw: compares an approval with the ticket's status changes, in a subquery
        rows = await execute_raw(_DECIDED.format(ids=", ".join("?" for _ in chunk)), chunk)
        rows.sort(key=lambda row: (row["verdict"] == "sent_back", row["at"], row["ritual_id"]))
        found.update({row["issue_id"]: IssueDecision(**{k: v for k, v in row.items() if k != "issue_id"}) for row in rows})
    return found


async def standing(ritual_id: str) -> set[str]:
    """The tickets whose last decision is this ritual's."""
    said = [
        *await OxydeRitualRejection.objects.filter(ritual_id=ritual_id, superseded_at=None).all(),
        *await OxydeRitualAttestation.objects.filter(ritual_id=ritual_id, approved_at__isnull=False).all(),
    ]
    return {i for i, d in (await last_decisions(x.issue_id for x in said)).items() if d.ritual_id == ritual_id}
