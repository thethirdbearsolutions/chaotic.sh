"""Finding a ticket: by id, or by identifier among those a caller may see.
Reads only, and needs nothing but the models, so anything may import it."""
from __future__ import annotations

from oxyde import execute_raw

from app.oxyde_models.issue import OxydeIssue


async def get_by_id(issue_id: str) -> OxydeIssue | None:
    """Get issue by ID."""
    return await OxydeIssue.objects.filter(id=issue_id).join("creator").prefetch("labels").first()


async def find_id_by_identifier_in_scope(
    identifier: str, scope_clause: str, scope_params: list,
) -> str | None:
    """The id of the issue ``identifier`` names (e.g. ``PRJ-123``),
    current or old (CHT-2106), among issues whose project (aliased
    ``p``) meets ``scope_clause``; a current identifier wins over an
    old one. There is deliberately no unscoped lookup by identifier:
    an identifier is guessable, so the scope goes into the lookup
    (``app.auth.reach.project_access_sql`` for a caller's).

    One statement, whether the issue is missing or out of scope, so
    no access check runs after a row is found that a missing one
    would skip (CHT-1805). See ``identifier_lookup_sql`` for what the
    statement does inside."""
    ident = identifier.upper()
    # raw: a UNION of tickets and their old identifiers, with joins
    rows = await execute_raw(
        identifier_lookup_sql(scope_clause), [*scope_params, ident, ident, *scope_params],
    )
    return rows[0]["id"] if rows else None


def identifier_lookup_sql(scope_clause: str) -> str:
    """The statement behind ``find_id_by_identifier_in_scope``:
    parameters are ``scope_clause``'s, the identifier twice, then
    ``scope_clause``'s again.

    A current identifier is looked up from the caller's side (CHT-1805):
    the outer loop walks the projects ``scope_clause`` admits, which
    depends only on the caller, and seeks each in
    ``ix_issues_project_identifier``. An identifier that exists out of
    scope then misses every seek exactly as a missing one does: the same
    SQLite VM steps, not only the same statement
    (``tests/test_lookup_cost_uniform.py`` counts them). ``CROSS JOIN``
    fixes that order (SQLite never reorders one) and ``INDEXED BY`` the
    index, which the unique index on ``identifier`` alone would
    otherwise win.

    An old identifier (CHT-2106) is still found by its own unique index
    and checked against the scope after: an alias names its *old*
    project, and nothing indexes it by the issue's current one. So for an
    old identifier that exists out of scope the statement does a few
    B-tree probes more than for a missing one. That residual is known and
    small (microseconds, inside one statement)."""
    return (
        "SELECT i.id AS id, 0 AS via FROM projects p "
        "CROSS JOIN issues i INDEXED BY ix_issues_project_identifier "
        f"WHERE {scope_clause} AND i.project_id = p.id AND i.identifier = ? "
        "UNION ALL "
        "SELECT i.id AS id, 1 AS via FROM issue_aliases a JOIN issues i ON a.issue_id = i.id "
        f"JOIN projects p ON i.project_id = p.id WHERE a.identifier = ? AND {scope_clause} "
        "ORDER BY via LIMIT 1"
    )
