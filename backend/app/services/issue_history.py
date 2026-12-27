"""What happened to a ticket: its activity, a team's feed of it, and the
earlier versions of its description.

Every description a ticket has had is a numbered revision, written in
the transaction that saves the ticket, so the newest one is always the
stored description.
"""
from __future__ import annotations

from datetime import datetime
from enum import Enum

from oxyde import execute_raw, IntegrityError

from app.enums import ActivityType
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity, OxydeIssueDescriptionRevision


def activity_value(value) -> str | None:
    """The string an activity row records for a field's old or new value.

    An enum member is recorded as its ``.value`` (``"high"``), the wire
    form every client parses, never its ``.name`` or ``str(member)``:
    ``old_value`` / ``new_value`` are plain ``str`` columns, returned to
    clients as stored (CHT-1347). Anything else is ``str()``-ed; None
    and "" are recorded as None, and 0 as "0" (an estimate set to 0 is
    not a cleared one).
    """
    if isinstance(value, Enum):
        return value.value
    if value is None or value == "":
        return None
    return str(value)


async def recorded_description(issue: OxydeIssue) -> str | None:
    """The description the newest revision recorded, which the
    revision invariant says is the stored one; the row's own value
    when it has no revisions."""
    newest = await OxydeIssueDescriptionRevision.objects.filter(
        issue_id=issue.id,
    ).order_by("-version").first()
    return newest.description if newest is not None else issue.description


async def _next_description_revision_version(issue_id: str) -> int:
    """Compute the next description-revision number for an issue.

    Revision numbers are dense and monotonic per-issue. The UNIQUE
    (issue_id, version) index serializes concurrent appends — a
    duplicate-key error means two writers raced, and the loser
    retries in snapshot_description_revision.
    """
    latest = await OxydeIssueDescriptionRevision.objects.filter(
        issue_id=issue_id
    ).max("version")
    return (latest or 0) + 1


async def snapshot_description_revision(
    issue: OxydeIssue,
    author_id: str | None,
) -> OxydeIssueDescriptionRevision:
    """Append a description-revision snapshot for the issue.

    Fail-loud inside the caller's atomic() block, same rationale as
    DocumentService._snapshot_revision: no silent history gaps.

    Retries on UNIQUE-constraint races (two writers both reading
    MAX(version)=N). The IssueService.create path is already
    wrapped in its own retry loop on a separate identifier-race,
    so this snapshot also benefits from that outer loop on create —
    the retry here covers the update path where there is no outer
    loop.

    Retrying inside the caller's still-open atomic() relies on
    SQLite not poisoning a transaction on statement failure: the
    failed INSERT is discarded and the transaction stays usable.
    Revisit if we ever move to Postgres, where an errored statement
    aborts the transaction until rollback (each attempt would need
    a savepoint).

    Revisions are uncapped and unpruned by conscious decision:
    bodies are kilobyte-scale and edits are human-paced at current
    scale, so the table stays small. Revisit if either changes.
    """
    last_error = None
    for _ in range(5):
        try:
            version = await _next_description_revision_version(issue.id)
            return await OxydeIssueDescriptionRevision.objects.create(
                issue_id=issue.id,
                version=version,
                description=issue.description,
                author_id=author_id,
            )
        except IntegrityError as e:
            last_error = e
    raise last_error


async def list_description_revisions(
    issue_id: str, skip: int = 0, limit: int = 100
) -> list[OxydeIssueDescriptionRevision]:
    """List description revisions for an issue, newest first."""
    return await OxydeIssueDescriptionRevision.objects.filter(
        issue_id=issue_id
    ).join("author").order_by("-version").offset(skip).limit(limit).all()


async def get_description_revision(
    issue_id: str, version: int
) -> OxydeIssueDescriptionRevision | None:
    """Get a single description revision."""
    return await OxydeIssueDescriptionRevision.objects.filter(
        issue_id=issue_id, version=version
    ).join("author").first()


async def list_activities(
    issue_id: str, skip: int = 0, limit: int = 50
) -> list[OxydeIssueActivity]:
    """List activities for an issue."""
    return await OxydeIssueActivity.objects.filter(
        issue_id=issue_id,
    ).join("user").order_by("-created_at").offset(skip).limit(limit).all()


async def list_team_activities(
    team_id: str, skip: int = 0, limit: int = 50, project_id: str | None = None,
    *, issue_id: str | None = None, since: datetime | None = None,
    addressed_to: str | None = None, user_id: str | None = None, with_asked: bool = False,
) -> list:
    """List recent activities for a team, newest first.

    ``user_id`` keeps one principal's rows (an agent's logbook,
    CHT-2252; backed by ix_issue_activities_user_created). ``with_asked``
    adds the moves they asked for and somebody else's answer set off
    (CHT-2785). Asking wrote a row of their own on that ticket, which is
    how those are found without an index on asked_by_id.

    Optionally narrowed to a project, to one issue, and to rows
    created at or after ``since`` (what a `chaotic await` poll asks
    for, CHT-2244). Ordered by (created_at, id), newest first, so equal
    timestamps page deterministically. Backed by the issue_activities
    indexes of CHT-2240.

    ``addressed_to`` keeps only comments that reached that principal
    or reached nobody (CHT-2248): no recipient rows, or a row older
    than recipients (comment_id NULL), is a broadcast. A deleted
    comment is neither (its recipients went with it). Filtered in
    SQL, so LIMIT/OFFSET page the filtered rows.
    """
    # Raw SQL for multi-join: issue_activities → issues → projects (CHT-1166 tracks ORM migration)
    where = "p.team_id = ?"
    params: list = [team_id]
    if project_id:
        where += " AND i.project_id = ?"
        params.append(project_id)
    if issue_id:
        where += " AND ia.issue_id = ?"
        params.append(issue_id)
    if since is not None:
        where += " AND ia.created_at >= ?"
        params.append(since)
    if addressed_to is not None:
        where += (
            " AND ia.activity_type = ? AND ("
            "ia.comment_id IS NULL"
            " OR (NOT EXISTS (SELECT 1 FROM issue_comment_recipients r WHERE r.comment_id = ia.comment_id)"
            " AND EXISTS (SELECT 1 FROM issue_comments c WHERE c.id = ia.comment_id))"
            " OR EXISTS (SELECT 1 FROM issue_comment_recipients r"
            " WHERE r.comment_id = ia.comment_id AND r.user_id = ?))"
        )
        params.extend([ActivityType.COMMENTED.name, addressed_to])
    theirs: list[tuple[str, list]] = [("", [])]
    if user_id:
        theirs = [(" AND ia.user_id = ?", [user_id])]
    if user_id and with_asked:
        # Apart, for one query with OR reads the whole team's history.
        theirs.append((
            " AND ia.asked_by_id = ? AND ia.user_id IS NOT ? AND ia.issue_id IN"
            " (SELECT o.issue_id FROM issue_activities o WHERE o.user_id = ? AND o.activity_type = ?)",
            [user_id, user_id, user_id, ActivityType.INTENT_OPENED.name],
        ))
    # Each part supplies all the page could need, where there's more than one.
    apart = len(theirs) > 1
    rows = []
    for only, more in theirs:
        # raw: a join along a plain id column, which the ORM knows no relation for
        rows += await execute_raw(
            "SELECT ia.* FROM issue_activities ia "
            "JOIN issues i ON ia.issue_id = i.id "
            "JOIN projects p ON i.project_id = p.id "
            f"WHERE {where}{only} "
            "ORDER BY ia.created_at DESC, ia.id DESC LIMIT ? OFFSET ?",
            [*params, *more, skip + limit if apart else limit, 0 if apart else skip],
        )
    if apart:
        rows = sorted(rows, key=lambda r: (str(r["created_at"]), r["id"]), reverse=True)[skip:skip + limit]
    if not rows:
        return []

    # Build activity objects with loaded relations
    activity_ids = [r["id"] for r in rows]
    activities = await OxydeIssueActivity.objects.filter(
        id__in=activity_ids,
    ).join("user", "issue").order_by("-created_at", "-id").all()

    return activities
