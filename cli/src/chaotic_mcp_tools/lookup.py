"""Which document, sprint, team, project or label a value means, among the ones the
caller can see: one rule and one set of words (CHT-2486).

The CLI (and through it ``chaotic mcp``) and the hosted server fetch their
rows differently, dicts off the wire or schema objects, and ask here what
a value means. People and agents have ``names``.

``LookupFailed`` carries the sentence to show; each caller raises its own
error type with it.
"""
from __future__ import annotations

import re

# How many rows one refusal lists.
MAX_LISTED = 20

# How much of a project's or team's id names it: what the CLI's tables show.
# Any less is more likely another one's key or a slip, and work would go to
# the wrong place (CHT-2487).
MIN_ID_PREFIX = 8


class LookupFailed(Exception):
    """Nothing, or more than one thing, is meant by the value."""


class NotFound(LookupFailed):
    """Nothing is."""


def _get(row, field: str) -> str:
    value = row.get(field) if isinstance(row, dict) else getattr(row, field, None)
    return value or ""


def _listed(shown: list[str]) -> str:
    more = len(shown) - MAX_LISTED
    return ", ".join(shown[:MAX_LISTED]) + (f" and {more} more" if more > 0 else "")


def _only(rows: list, what: str, value: str, label: str):
    """The one row, None for none; several are refused with their ids."""
    if len(rows) > 1:
        def shown(row):
            key = f"{_get(row, 'key')}, " if _get(row, "key") else ""
            return f"{_get(row, label)} ({key}id={_get(row, 'id')})"
        found = _listed([shown(r) for r in rows])
        raise LookupFailed(f"Ambiguous {what} '{value}'. Matches: {found}.")
    return rows[0] if rows else None


def _by_id(rows, value: str) -> list:
    return [r for r in rows if _get(r, "id") == value]


def _by_prefix(rows, value: str) -> list:
    return [r for r in rows if value and _get(r, "id").startswith(value)]


def _called(rows, value: str, field: str) -> list:
    return [r for r in rows if value and _get(r, field).strip().lower() == value.strip().lower()]


def find_document(documents, value: str):
    """By id, then title, then the start of an id."""
    found = (
        _only(_by_id(documents, value), "document ID", value, "title")
        or _only(_called(documents, value, "title"), "document title", value, "title")
        or _only(_by_prefix(documents, value), "document ID prefix", value, "title")
    )
    if found is None:
        raise LookupFailed(f"No document found matching '{value}'.")
    return found


def find_sprint(sprints, value: str):
    """By id, number ("44" is "Sprint 44", CHT-892), name, part of a name,
    then the start of an id. 'current' and 'next' are the caller's."""
    value = value.strip()
    number = re.compile(rf"\b{re.escape(value)}\b") if value.isdigit() else None
    found = (
        _only(_by_id(sprints, value), "sprint ID", value, "name")
        or _only([s for s in sprints if number and number.search(_get(s, "name"))], "sprint number", value, "name")
        or _only(_called(sprints, value, "name"), "sprint name", value, "name")
        or _only([s for s in sprints if value and value.lower() in _get(s, "name").lower()], "sprint name substring", value, "name")
        or _only(_by_prefix(sprints, value), "sprint ID prefix", value, "name")
    )
    if found is None:
        known = _listed([_get(s, "name") for s in sprints]) or "none"
        raise LookupFailed(f"Sprint '{value}' not found in this project. Sprints here: {known}.")
    return found


def find_label(labels, value: str):
    """By id, name, then the start of an id. Labels whose names differ only
    in case are never told apart by it: which of them was meant is a guess,
    so the name is refused (CHT-2231)."""
    value = value.strip()
    if not value:
        raise LookupFailed("A label name or id is blank.")
    if not labels:
        raise NotFound("No labels exist in this team yet.")
    found = (
        _only(_by_id(labels, value), "label ID", value, "name")
        or _only(_called(labels, value, "name"), "label name", value, "name")
        or _only(_by_prefix(labels, value), "label ID prefix", value, "name")
    )
    if found is None:
        known = _listed(sorted(_get(label, "name") for label in labels))
        raise NotFound(f"Label '{value}' not found in this team. Available: {known}.")
    return found


def projects_shown(projects) -> str:
    """Projects, or teams, by name and key."""
    return _listed([f"{_get(p, 'name')} ({_get(p, 'key')})" for p in projects])


def _by_id_key_or_name(rows, value: str, what: str):
    """By id, key, name, then the start of an id. A key is one row's alone;
    a name may be several rows', and which was meant is a guess, so it is
    refused: a ticket would go to the wrong one (CHT-2487)."""
    value = value.strip()
    return (
        _only(_by_id(rows, value), f"{what} ID", value, "name")
        or _only(_called(rows, value, "key"), f"{what} key", value, "name")
        or _only(_called(rows, value, "name"), f"{what} name", value, "name")
        or _only(_by_prefix(rows, value) if len(value) >= MIN_ID_PREFIX else [], f"{what} ID prefix", value, "name")
    )


def find_team(teams, value: str):
    """By id, key, name, then the start of an id (`MIN_ID_PREFIX` or more)."""
    found = _by_id_key_or_name(teams, value, "team")
    if found is None:
        raise NotFound(f"Team '{value}' not found or not accessible. Accessible teams: {projects_shown(teams)}.")
    return found


def find_project(projects, value: str):
    """By id, key, name, then the start of an id (`MIN_ID_PREFIX` or more)."""
    found = _by_id_key_or_name(projects, value, "project")
    if found is None:
        raise NotFound(f"Project '{value}' not found in this team. Available: {projects_shown(projects)}.")
    return found


def default_project(projects):
    """The project meant when none is named: the only one."""
    if not projects:
        raise LookupFailed("This team has no projects yet.")
    if len(projects) > 1:
        raise LookupFailed(
            f"This team has multiple projects ({projects_shown(projects)}); pass `project` to disambiguate."
        )
    return projects[0]


def outside_the_key(project, value: str) -> str:
    """What a key confined to ``project`` is told of any other."""
    return (
        f"This API key is scoped to project '{_get(project, 'name')}' ({_get(project, 'key')}); "
        f"'{value}' is not accessible to it."
    )
