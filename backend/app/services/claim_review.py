"""Claims that went ahead of their review (CHT-1379).

A claim ritual in REVIEW mode can let a ticket be claimed once its
attestation is written (``rituals.claim_before_approval``, off unless a
signed-in person turned it on). The attestation then carries the time of
that claim (``claimed_unapproved_at``), and that is the only record of
it: the claim waits for review exactly while the attestation is there,
unapproved, on a ritual a person still decides. Approving it ends the
wait and rejecting it deletes it, so neither can leave a mark behind.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime

from oxyde import execute_raw

from app.oxyde_models.ritual import OxydeRitualAttestation

# SQL over ``ritual_attestations a``, ``rituals r`` and ``issues i``. A
# ritual that was deleted, or that nobody decides any more (AUTO), holds
# nothing: there would be no way to answer it. A closed ticket waits for
# nothing either.
_WAITING = """
    a.claimed_unapproved_at IS NOT NULL AND a.approved_at IS NULL
    AND r.is_active = 1 AND r.trigger = 'TICKET_CLAIM' AND r.approval_mode IN ('REVIEW', 'GATE')
    AND i.status NOT IN ('DONE', 'CANCELED')
"""
_FROM = """
    ritual_attestations a JOIN rituals r ON r.id = a.ritual_id JOIN issues i ON i.id = a.issue_id
"""

# SQL: 1 for an ``inbox_entries`` row that asks for a decision on work
# already under way, else 0. Such rows come first in the inbox.
INBOX_RANK = f"""
    (CASE WHEN kind IN ('REVIEW_REQUESTED', 'GATE_PENDING') AND EXISTS (
        SELECT 1 FROM {_FROM} WHERE a.issue_id = inbox_entries.issue_id
        AND a.ritual_id = inbox_entries.ritual_id AND {_WAITING}
    ) THEN 1 ELSE 0 END)
"""

_CHUNK = 500


async def waiting(issue_ids) -> list[OxydeRitualAttestation]:
    """The attestations that claims on these tickets wait on."""
    ids, found = sorted({i for i in issue_ids if i}), []
    for start in range(0, len(ids), _CHUNK):
        chunk = ids[start:start + _CHUNK]
        rows = await execute_raw(
            f"SELECT a.id FROM {_FROM} WHERE a.issue_id IN ({', '.join('?' for _ in chunk)}) AND {_WAITING}", chunk,
        )
        found += [r["id"] for r in rows]
    return await OxydeRitualAttestation.objects.filter(id__in=found).all() if found else []


async def waiting_issue_ids(issue_ids) -> set[str]:
    return {a.issue_id for a in await waiting(issue_ids)}


async def rituals_waiting_on(issue_id: str) -> list:
    """The rituals a person has yet to decide before this ticket, claimed
    ahead of them, can close."""
    from app.oxyde_models.ritual import OxydeRitual

    ids = [a.ritual_id for a in await waiting([issue_id])]
    return await OxydeRitual.objects.filter(id__in=ids).order_by("created_at").all() if ids else []


@dataclass(frozen=True)
class Progress:
    """How far work claimed ahead of its review has got."""

    since: datetime
    comments: int
    last_comment: str | None
    last_comment_at: datetime | None


async def progress(pairs) -> dict[tuple[str, str], Progress]:
    """For each (ritual id, issue id) of ``pairs`` whose claim waits for
    review, how far the work has got: the comments since the claim."""
    from app.oxyde_models.issue import OxydeIssueComment

    pairs = set(pairs)
    attestations = [a for a in await waiting({i for _, i in pairs}) if (a.ritual_id, a.issue_id) in pairs]
    out = {}
    for a in attestations:  # one page of an inbox at most, and few of those
        since = OxydeIssueComment.objects.filter(issue_id=a.issue_id, created_at__gte=a.claimed_unapproved_at)
        last = await since.order_by("-created_at").first()
        out[(a.ritual_id, a.issue_id)] = Progress(
            since=a.claimed_unapproved_at, comments=await since.count(),
            last_comment=_excerpt(last.content) if last else None,
            last_comment_at=last.created_at if last else None,
        )
    return out


def _excerpt(text: str, limit: int = 200) -> str:
    line = " ".join(text.split())
    return line if len(line) <= limit else line[:limit - 1] + "…"
