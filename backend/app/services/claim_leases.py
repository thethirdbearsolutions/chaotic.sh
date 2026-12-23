"""Claims that ran out. An agent holds a ticket under a lease; when it
passes, the ticket goes back to todo, still assigned unless its owner can
no longer hold it (CHT-1246, CHT-2009). Nothing runs on a clock: the
reads that would show a stale claim release it first."""
from __future__ import annotations

import logging
from datetime import datetime, timezone

from oxyde import execute_raw

from app.db.transactions import atomic
from app.db.write_guard import system_work
from app.enums import ActivityType, IssueStatus
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity
from app.services import issue_lookup, issue_responses
from app.services import epics
from app.services.issue_history import activity_value
from app.services.issue_service import IssueService

logger = logging.getLogger(__name__)


@system_work("a claim whose time ran out")
async def release_expired_leases(
    project_id: str | None = None, team_id: str | None = None,
    scan_limit: int = 50,
) -> list[OxydeIssue]:
    """Lazily auto-release issues whose claim lease has expired (CHT-1246).

    No cron: this is called inline at the top of every read path that
    could otherwise surface a stale claim -- list_ready_issues in ready_rules,
    plus get_by_id/the identifier lookup/list_issues/team-activity-feed
    callers in api/issues.py -- same lazy, on-read, loud shape as
    RitualService._cleanup_orphaned_ticket_limbo's orphan cleanup.
    The activity-feed placement is what lets `chaotic await issue X
    --type lease_expired` self-trigger (PR #217 review finding 2):
    await polls that feed, so the poll itself runs the sweep.

    Reverts status to TODO, clears lease_expires_at, and writes one
    LEASE_EXPIRED activity per released issue. The assignee stays: the
    lease ends the claim, not the ownership (CHT-2009), so a principal
    that paused (a rate limit, a restart, the night) still finds its
    tickets assigned to it. Without a live lease, another principal's
    `issue start` takes the ticket over (the claim guard protects only
    a valid lease). An owner that can no longer be assigned work in
    the project (deactivated, or out of the team or project) is
    unassigned instead, so its tickets return to the ready queue.
    Best-effort per issue: one issue's release failing (logged) never
    blocks the others or the caller's read. ``scan_limit`` bounds the
    work done on any single read (the partial index from migration
    0011 keeps the scan itself cheap); a pathological backlog of
    expired leases drains across successive reads instead of stalling
    one of them.
    """
    if not project_id and not team_id:
        raise ValueError("Must provide either project_id or team_id")

    now = datetime.now(timezone.utc)
    if project_id:
        expired = await OxydeIssue.objects.filter(
            project_id=project_id, status=IssueStatus.IN_PROGRESS, lease_expires_at__lt=now,
        ).limit(scan_limit).values_list("id", flat=True).all()
    else:
        # raw: a join along a plain id column, which the ORM knows no relation for
        rows = await execute_raw(
            "SELECT i.id FROM issues i JOIN projects p ON i.project_id = p.id "
            "WHERE p.team_id = ? AND i.status = 'IN_PROGRESS' "
            "AND i.lease_expires_at IS NOT NULL AND i.lease_expires_at < ? LIMIT ?",
            [team_id, now, scan_limit],
        )
        expired = [row["id"] for row in rows]

    released = []
    for issue_id in expired:
        # Re-fetch under a fresh read: a heartbeat or reassignment may
        # have landed between the scan above and here; the CAS inside
        # _release_expired_lease is the real serializer either way
        # (a CAS-lost row returns None and is simply not ours to
        # report -- whoever won already emitted the activity).
        issue = await issue_lookup.get_by_id(issue_id)
        if (
            issue is None
            or issue.status != IssueStatus.IN_PROGRESS
            or issue.lease_expires_at is None
            or issue.lease_expires_at >= now
        ):
            continue
        try:
            updated = await _release_expired_lease(issue, now)
        except Exception:
            logger.exception("Failed to release expired lease for issue=%s", issue.id)
            continue
        if updated is not None:
            released.append(updated)
    return released


@system_work("a claim whose time ran out")
async def release_lease_if_expired(issue: OxydeIssue | None) -> OxydeIssue | None:
    """Single-issue variant of the lazy release check (CHT-1246),
    for read paths keyed on one issue (GET /issues/{id}, GET by
    identifier) that don't need a full project/team scan just to
    check one row. Returns the issue unchanged if its lease (if any)
    hasn't expired, or the current (released -- by us or by a
    concurrent winner) issue if it had. Best-effort: a release
    failure is logged and the original issue is returned rather than
    failing the caller's read.
    """
    if issue is None:
        return None
    if issue.status != IssueStatus.IN_PROGRESS or issue.lease_expires_at is None:
        return issue
    if issue.lease_expires_at >= datetime.now(timezone.utc):
        return issue
    try:
        released = await _release_expired_lease(issue, datetime.now(timezone.utc))
        if released is not None:
            return released
        # CAS-lost: another releaser (or a heartbeat) got there first.
        # Return the current row so the caller's read reflects it.
        return await issue_lookup.get_by_id(issue.id)
    except Exception:
        logger.exception("Failed to release expired lease for issue=%s", issue.id)
        return issue


async def _release_expired_lease(issue, now: datetime) -> OxydeIssue | None:
    """Revert one expired-lease issue to TODO, still assigned, loudly.

    Compare-and-set (PR #217 review finding 3, same shape as
    RitualService._approve_atomic): the write is guarded by "still
    IN_PROGRESS with a still-expired lease", so of N concurrent
    readers hitting the same expired lease exactly one performs the
    release and emits the one LEASE_EXPIRED activity + broadcast for
    the one logical expiry event; the rest match zero rows and
    return None. A concurrent heartbeat also wins against us here
    (lease_expires_at moves past ``now``), correctly aborting the
    release. End-state idempotence was already guaranteed; this
    makes the *side effects* exactly-once too.
    """
    # An owner who can no longer be assigned work here (deactivated,
    # or out of the team or project) would strand the ticket outside
    # every default ready queue, so that one release still unassigns
    # (CHT-2009). Anyone else keeps the ticket.
    keep_owner = issue.assignee_id is None or await IssueService()._can_hold(issue.assignee_id, issue.project_id)

    async with atomic():
        # The expiry comparison must live inside the guarded UPDATE
        # itself. It is also conditional on the assignee read: the activity is
        # credited to the holder whose lease lapsed, and keep_owner was
        # decided for that holder. A reassignment in between makes this
        # match nothing, and the next read releases it afresh.
        old_assignee_id = issue.assignee_id
        won = await OxydeIssue.objects.filter(
            id=issue.id, status=IssueStatus.IN_PROGRESS, assignee_id=old_assignee_id, lease_expires_at__lt=now,
        ).update(
            status=IssueStatus.TODO, lease_expires_at=None, updated_at=now,
            assignee_id=old_assignee_id if keep_owner else None,
        )
        if not won:
            return None
        await OxydeIssueActivity.objects.create(
            issue_id=issue.id,
            user_id=old_assignee_id,
            activity_type=ActivityType.LEASE_EXPIRED,
            field_name="status",
            old_value=activity_value(IssueStatus.IN_PROGRESS),
            new_value=activity_value(IssueStatus.TODO),
        )

    # Its epic may have had this as its only active child (CHT-1901).
    await epics.rederive_parents([issue.parent_id], old_assignee_id)
    updated = await issue_lookup.get_by_id(issue.id)
    logger.info(
        "Released expired lease for issue=%s (identifier=%s, held by %s, %s)",
        issue.id, updated.identifier if updated else issue.id, old_assignee_id,
        "still assigned" if keep_owner else "unassigned: it can no longer hold the ticket",
    )
    await issue_responses.broadcast_issue_updated(updated)
    return updated
