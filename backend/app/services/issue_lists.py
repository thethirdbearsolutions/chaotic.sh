"""Lists of tickets: by project, team, sprint, assignee or parent, and by
the words in them. They answer which tickets and in what order, and leave
who may see them to the caller. ``issue ready`` is not one of them: what
may be started is a rule of its own, in ``IssueService``.
"""
from __future__ import annotations

import random

from oxyde import execute_raw

from app.enums import IssueStatus
from app.oxyde_models.issue import OxydeIssue
from app.oxyde_models.label import OxydeLabel
from app.oxyde_models.project import OxydeProject


def _issue_has_label_in(label_ids: list[str]) -> str:
    """SQL for "the issue carries one of these labels"; the caller adds
    the ids as params. No ids matches nothing."""
    if not label_ids:
        return "0"
    placeholders = ",".join("?" for _ in label_ids)
    return f"i.id IN (SELECT il.issue_id FROM issue_labels il WHERE il.label_id IN ({placeholders}))"


# Semantic ordering maps for Python-side sorting
# Keys include both enum names (DB storage) and values (API/Pydantic) for robustness
_PRIORITY_ORDER = {
    "URGENT": 0, "urgent": 0, "HIGH": 1, "high": 1, "MEDIUM": 2, "medium": 2,
    "LOW": 3, "low": 3, "NO_PRIORITY": 4, "no_priority": 4,
}


_STATUS_ORDER = {
    "IN_PROGRESS": 0, "in_progress": 0, "IN_REVIEW": 1, "in_review": 1,
    "TODO": 2, "todo": 2, "BACKLOG": 3, "backlog": 3,
    "DONE": 4, "done": 4, "CANCELED": 5, "canceled": 5,
}


# Fields that can be sorted in SQL (simple column references only)
_SORT_SQL_FIELDS = {
    "created": "i.created_at",
    "updated": "i.updated_at",
    "title": "i.title",
    "estimate": "i.estimate",
}


def _get_order(order_map, value):
    """Get sort order for a value, handling enum members and raw strings."""
    # Try direct lookup first
    result = order_map.get(value)
    if result is not None:
        return result
    # Try .name for enum members, .value for enum values
    for attr in ('name', 'value'):
        if hasattr(value, attr):
            result = order_map.get(getattr(value, attr))
            if result is not None:
                return result
    return 99


# Fields that require Python-side sorting (semantic ordering)
_SORT_PYTHON_KEYS = {
    "priority": lambda i: (_get_order(_PRIORITY_ORDER, i.priority), i.created_at),
    "status": lambda i: (_get_order(_STATUS_ORDER, i.status), i.created_at),
}


#: The sort of ``issue ready``: most urgent first, then oldest.
by_priority = _SORT_PYTHON_KEYS["priority"]


async def _label_ids_by_name(
    project_id: str | None, team_id: str | None
) -> dict[str, list[str]]:
    """Lowercased label name -> ids, for the team the list is in. A
    team can hold `Bug` and `bug` both; naming either means both."""
    if project_id:
        # The project's own team, whatever team_id says: a list
        # scoped to a project matches that project's labels.
        project = await OxydeProject.objects.get_or_none(id=project_id)
        team_id = project.team_id if project else None
    if not team_id:
        return {}
    by_name: dict[str, list[str]] = {}
    for row in await OxydeLabel.objects.filter(team_id=team_id).values("id", "name").all():
        by_name.setdefault(row["name"].lower(), []).append(row["id"])
    return by_name


async def list_issues(
    project_id: str | None = None,
    team_id: str | None = None,
    skip: int = 0,
    limit: int = 100,
    statuses: list | None = None,
    priorities: list | None = None,
    issue_type=None,
    sprint_id: str | None = None,
    parent_id: str | None = None,
    assignee_id: str | None = None,
    search: str | None = None,
    sort_by: str | None = None,
    order: str | None = None,
    label_names: list[str] | None = None,
    label_match: str = "all",
    exclude_label_names: list[str] | None = None,
    exclude_statuses: list | None = None,
    exclude_priorities: list | None = None,
    exclude_assignee_ids: list[str] | None = None,
    exclude_issue_types: list | None = None,
) -> list[OxydeIssue]:
    """Unified issue listing with all filter options.

    ``label_match`` controls multi-``label_names`` semantics:
    ``"all"`` (default) requires an issue to carry every named label —
    the CLI's documented ``--label a,b`` contract; ``"any"`` requires
    at least one — the web UI's multi-select filter semantics
    (CHT-1212). Both match case-insensitively.

    Exclude filters (``exclude_*``) remove matching issues from the
    result set. For ``exclude_label_names``, an issue is removed if
    it carries *any* of the given labels (case-insensitive).
    """
    if not project_id and not team_id:
        raise ValueError("Must provide either project_id or team_id")

    # Build raw SQL for complex filtering
    conditions = []
    params = []

    if project_id:
        conditions.append("i.project_id = ?")
        params.append(project_id)
    else:
        conditions.append("p.team_id = ?")
        params.append(team_id)

    if statuses:
        status_vals = [s.name for s in statuses]
        placeholders = ",".join("?" for _ in status_vals)
        conditions.append(f"i.status IN ({placeholders})")
        params.extend(status_vals)

    if priorities:
        priority_vals = [p.name for p in priorities]
        placeholders = ",".join("?" for _ in priority_vals)
        conditions.append(f"i.priority IN ({placeholders})")
        params.extend(priority_vals)

    if issue_type:
        type_val = issue_type.name
        conditions.append("i.issue_type = ?")
        params.append(type_val)

    if sprint_id:
        if sprint_id == "no_sprint":
            conditions.append("i.sprint_id IS NULL")
        else:
            conditions.append("i.sprint_id = ?")
            params.append(sprint_id)

    if parent_id:
        conditions.append("i.parent_id = ?")
        params.append(parent_id)

    if assignee_id:
        if assignee_id == "unassigned":
            conditions.append("i.assignee_id IS NULL")
        else:
            conditions.append("i.assignee_id = ?")
            params.append(assignee_id)

    if search:
        conditions.append(
            "(i.title LIKE ? OR i.description LIKE ? OR i.identifier LIKE ?)"
        )
        pattern = f"%{search}%"
        params.extend([pattern, pattern, pattern])

    # Label names match without case. SQLite's LOWER() folds only
    # ASCII (LOWER('ÜBER') is 'Über'), so the names are resolved to
    # ids here, folding both sides in Python (CHT-1920).
    label_ids_by_name = (
        await _label_ids_by_name(project_id=project_id, team_id=team_id)
        if label_names or exclude_label_names
        else {}
    )

    if label_names:
        if label_match == "any":
            # OR-of-names: single IN-based subquery — the web UI's
            # multi-select filter semantics (its pre-CHT-1212
            # client-side .filter() used .some()), consistent with
            # exclude_label_names' OR-of-names below.
            ids = [i for name in label_names for i in label_ids_by_name.get(name.lower(), [])]
            conditions.append(_issue_has_label_in(ids))
            params.extend(ids)
        else:
            # AND-per-name (default): the CLI documents `--label a,b`
            # as "issues must have ALL labels" and was the only
            # server-side consumer of this param before CHT-1212 —
            # its wire contract stays the default.
            for label_name in label_names:
                ids = label_ids_by_name.get(label_name.lower(), [])
                conditions.append(_issue_has_label_in(ids))
                params.extend(ids)

    if exclude_statuses:
        status_vals = [s.name for s in exclude_statuses]
        placeholders = ",".join("?" for _ in status_vals)
        conditions.append(f"i.status NOT IN ({placeholders})")
        params.extend(status_vals)

    if exclude_priorities:
        priority_vals = [p.name for p in exclude_priorities]
        placeholders = ",".join("?" for _ in priority_vals)
        conditions.append(f"i.priority NOT IN ({placeholders})")
        params.extend(priority_vals)

    if exclude_issue_types:
        type_vals = [t.name for t in exclude_issue_types]
        placeholders = ",".join("?" for _ in type_vals)
        conditions.append(f"i.issue_type NOT IN ({placeholders})")
        params.extend(type_vals)

    if exclude_assignee_ids:
        real_ids = [a for a in exclude_assignee_ids if a != "unassigned"]
        exclude_unassigned = "unassigned" in exclude_assignee_ids
        if real_ids:
            placeholders = ",".join("?" for _ in real_ids)
            # NOT IN treats NULLs as unknown, so unassigned rows survive
            conditions.append(
                f"(i.assignee_id IS NULL OR i.assignee_id NOT IN ({placeholders}))"
            )
            params.extend(real_ids)
        if exclude_unassigned:
            conditions.append("i.assignee_id IS NOT NULL")

    if exclude_label_names:
        # Drop issues carrying any of the named labels; a name no label
        # has excludes nothing
        ids = [i for name in exclude_label_names for i in label_ids_by_name.get(name.lower(), [])]
        if ids:
            conditions.append(f"NOT {_issue_has_label_in(ids)}")
            params.extend(ids)

    # Build query
    if team_id and not project_id:
        from_clause = "FROM issues i JOIN projects p ON i.project_id = p.id"
    else:
        from_clause = "FROM issues i"

    where_clause = " AND ".join(conditions) if conditions else "1=1"

    # Sorting: use SQL for simple fields, Python for semantic ordering
    needs_shuffle = sort_by == "random"
    python_sort_key = _SORT_PYTHON_KEYS.get(sort_by)
    if needs_shuffle or python_sort_key:
        # Fetch with a stable fallback order; re-sort in Python after
        order_clause = "ORDER BY i.created_at DESC"
    else:
        default_sort = "i.updated_at" if team_id else "i.created_at"
        sort_field = _SORT_SQL_FIELDS.get(sort_by, default_sort)
        direction = "ASC" if order == "asc" else "DESC"
        order_clause = f"ORDER BY {sort_field} {direction}"

    sql = f"SELECT i.id {from_clause} WHERE {where_clause} {order_clause} LIMIT ? OFFSET ?"
    params.extend([limit, skip])

    # raw: built from the caller's filters, with joins and a cursor
    rows = await execute_raw(sql, params)
    if not rows:
        return []

    # Fetch full issue objects with creator and labels
    issue_ids = [r["id"] for r in rows]
    issues = await OxydeIssue.objects.filter(
        id__in=issue_ids,
    ).join("creator").prefetch("labels").all()

    if needs_shuffle:
        random.shuffle(issues)
    elif python_sort_key:
        reverse = order != "asc"
        issues.sort(key=python_sort_key, reverse=reverse)
    else:
        # Preserve sort order from SQL
        id_order = {iid: idx for idx, iid in enumerate(issue_ids)}
        issues.sort(key=lambda i: id_order.get(i.id, 0))

    return issues


async def list_by_sprint(
    sprint_id: str, skip: int = 0, limit: int = 100,
    issue_type=None,
    sort_by: str | None = None, order: str | None = None,
) -> list[OxydeIssue]:
    """List issues for a sprint."""
    query = OxydeIssue.objects.filter(sprint_id=sprint_id)
    if issue_type:
        query = query.filter(issue_type=issue_type)

    needs_shuffle = sort_by == "random"
    python_sort_key = _SORT_PYTHON_KEYS.get(sort_by)
    if needs_shuffle or python_sort_key:
        order_by = "-created_at"
    else:
        column = _SORT_SQL_FIELDS.get(sort_by, "i.created_at").removeprefix("i.")
        order_by = column if order == "asc" else f"-{column}"
    issues = await query.join("creator").prefetch("labels").order_by(order_by, "id").offset(skip).limit(limit).all()

    if needs_shuffle:
        random.shuffle(issues)
    elif python_sort_key:
        reverse = order != "asc"
        issues.sort(key=python_sort_key, reverse=reverse)

    return issues


async def list_by_assignee(
    user_id: str, skip: int = 0, limit: int = 100,
    statuses=None, priorities=None, issue_type=None,
    team_ids: list[str] | None = None,
    sort_by: str | None = None, order: str | None = None,
    project_id: str | None = None,
) -> list[OxydeIssue]:
    """List issues assigned to a user, optionally scoped to specific
    teams and/or one project (a project-scoped agent's, CHT-1780)."""
    conditions = ["i.assignee_id = ?"]
    params = [user_id]

    if project_id:
        conditions.append("i.project_id = ?")
        params.append(project_id)

    if team_ids:
        placeholders = ",".join("?" for _ in team_ids)
        conditions.append(f"p.team_id IN ({placeholders})")
        params.extend(team_ids)

    if statuses:
        status_vals = [s.name for s in statuses]
        placeholders = ",".join("?" for _ in status_vals)
        conditions.append(f"i.status IN ({placeholders})")
        params.extend(status_vals)

    if priorities:
        priority_vals = [p.name for p in priorities]
        placeholders = ",".join("?" for _ in priority_vals)
        conditions.append(f"i.priority IN ({placeholders})")
        params.extend(priority_vals)

    if issue_type:
        type_val = issue_type.name
        conditions.append("i.issue_type = ?")
        params.append(type_val)

    where_clause = " AND ".join(conditions)
    from_clause = "FROM issues i JOIN projects p ON i.project_id = p.id" if team_ids else "FROM issues i"

    needs_shuffle = sort_by == "random"
    if needs_shuffle:
        order_clause = "ORDER BY i.created_at DESC"
    else:
        sort_field = _SORT_SQL_FIELDS.get(sort_by, "i.created_at")
        direction = "ASC" if order == "asc" else "DESC"
        order_clause = f"ORDER BY {sort_field} {direction}"

    # raw: a join along a plain id column, which the ORM knows no relation for
    rows = await execute_raw(
        f"SELECT i.id {from_clause} WHERE {where_clause} {order_clause} LIMIT ? OFFSET ?",
        params + [limit, skip],
    )
    if not rows:
        return []

    issue_ids = [r["id"] for r in rows]
    issues = await OxydeIssue.objects.filter(id__in=issue_ids).join("creator").prefetch("labels").all()
    id_order = {iid: idx for idx, iid in enumerate(issue_ids)}
    issues.sort(key=lambda i: id_order.get(i.id, 0))

    if needs_shuffle:
        random.shuffle(issues)

    return issues


async def search(
    team_id: str,
    query: str,
    skip: int = 0,
    limit: int = 50,
    project_id: str | None = None,
    statuses: list[IssueStatus] | None = None,
) -> list[OxydeIssue]:
    """Search issues by title, description, or identifier."""
    pattern = f"%{query}%"
    conditions = [
        "p.team_id = ?",
        "(i.title LIKE ? OR i.description LIKE ? OR i.identifier LIKE ?)",
    ]
    params = [team_id, pattern, pattern, pattern]

    if project_id:
        conditions.append("i.project_id = ?")
        params.append(project_id)

    if statuses:
        conditions.append(f"i.status IN ({', '.join('?' * len(statuses))})")
        params.extend(s.name for s in statuses)

    where_clause = " AND ".join(conditions)
    # raw: a join along a plain id column, which the ORM knows no relation for
    rows = await execute_raw(
        f"SELECT i.id FROM issues i JOIN projects p ON i.project_id = p.id "
        f"WHERE {where_clause} ORDER BY i.updated_at DESC LIMIT ? OFFSET ?",
        params + [limit, skip],
    )
    if not rows:
        return []

    issue_ids = [r["id"] for r in rows]
    issues = await OxydeIssue.objects.filter(id__in=issue_ids).join("creator").prefetch("labels").all()
    id_order = {iid: idx for idx, iid in enumerate(issue_ids)}
    issues.sort(key=lambda i: id_order.get(i.id, 0))
    return issues


async def list_sub_issues(
    parent_id: str, skip: int = 0, limit: int = 100
) -> list[OxydeIssue]:
    """List sub-issues for an issue."""
    return await OxydeIssue.objects.filter(
        parent_id=parent_id,
    ).join("creator").prefetch("labels").order_by("created_at").offset(skip).limit(limit).all()
