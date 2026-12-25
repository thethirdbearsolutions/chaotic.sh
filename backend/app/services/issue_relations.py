"""Links between tickets: blocks, duplicates and relates to.

A pair of tickets has one row each way at most. A specific relation
(blocks, duplicates) replaces a plain relates_to. No set of BLOCKS rows
may form a cycle, since every ticket in one would wait for ever, nor any
of DUPLICATES rows, since no ticket in one would be left to do the work.
Cross references are the relates_to rows made from identifiers named in
a description or comment.
"""
from __future__ import annotations

import re

from oxyde import execute_raw, IntegrityError, Q
from oxyde.db.transaction import get_active_transaction

from app.db.transactions import atomic, take_writer_lock
from app.enums import IssueRelationType, IssueStatus
from app.oxyde_models.issue import OxydeIssue, OxydeIssueRelation
from app.oxyde_models.project import OxydeProject
from app.schemas.issue import IssueRelationCreate
from app.utils.markdown import strip_code_spans


class RelationAcrossTeamsError(Exception):
    """The tickets are in projects of different teams."""

    def __init__(self):
        super().__init__("Cannot create relations between issues in different teams")


class RelationToItselfError(Exception):
    """A ticket can't block, duplicate or relate to itself (CHT-298)."""

    def __init__(self):
        super().__init__("An issue cannot have a relation to itself")


class RelationCycleError(Exception):
    """Creating the relation would close a cycle of BLOCKS (CHT-298) or of
    DUPLICATES (CHT-2718), or there are too many of them to check (possible
    pre-existing cycle)."""


class RelationConflictError(Exception):
    """The pair already has a different specific relation (BLOCKS vs
    DUPLICATES) than the one asked for. Answered as a 409 naming the
    existing relation, never as the unchanged row (CHT-2013)."""

    def __init__(self, relation_id: str, existing: IssueRelationType, requested: IssueRelationType):
        self.relation_id = relation_id
        self.existing = existing
        self.requested = requested
        super().__init__(
            f"These issues already have a '{existing.value}' relation "
            f"(id {relation_id}); remove it before relating them as "
            f"'{requested.value}'"
        )


# Issue Relations
GRAPH_LIMIT = 5000


async def _refuse_cycle(issue_id: str, related_issue_id: str, kind: IssueRelationType) -> None:
    """A new "X blocks Y" edge closes a cycle iff Y already
    (transitively) blocks X -- and any BLOCKS cycle is a permanent
    deadlock, because list_ready_issues treats an issue with a
    non-DONE incoming BLOCKS as never-ready, so no issue in the cycle
    can ever start (CHT-298). So does a new "X duplicates Y": each is
    closed in favour of the next, and nothing open is left for the work
    (CHT-2718). A relates_to closes nothing. Walk the existing graph of
    this kind forward from Y; if it reaches X, refuse. Visited-guarded and
    bounded so pre-existing corruption cannot loop forever.

    The edge list is fetched in one query and walked in memory: this
    runs under the database-wide writer lock (every other writer
    waits behind it), so the walk must not cost a round trip per
    node."""
    if kind == IssueRelationType.RELATES_TO:
        return
    edges = await OxydeIssueRelation.objects.filter(
        relation_type=kind,
    ).values_list("issue_id", "related_issue_id").all()
    ahead: dict[str, list[str]] = {}
    for source, target in edges:
        ahead.setdefault(source, []).append(target)
    frontier = [related_issue_id]
    visited: set[str] = set()
    while frontier:
        if len(visited) > GRAPH_LIMIT:
            raise RelationCycleError(
                f"Too many tickets are linked by '{kind.value}' to check that this one closes no circle"
            )
        node = frontier.pop()
        if node == issue_id:
            if kind == IssueRelationType.BLOCKS:
                raise RelationCycleError("Cannot create relation: would close a blocking cycle")
            raise RelationCycleError(await _already_its_duplicate(issue_id, related_issue_id, ahead))
        if node in visited:
            continue
        visited.add(node)
        frontier.extend(ahead.get(node, ()))


async def _already_its_duplicate(issue_id: str, related_issue_id: str, ahead: dict[str, list[str]]) -> str:
    """Why the issue can't be a duplicate of the other one, and which of
    them to keep. Names only those two: whoever asks may not see the
    tickets between them. That there are some does show, as it does when
    a circle of blocks is refused."""
    both = {i.id: i for i in await OxydeIssue.objects.filter(id__in=[issue_id, related_issue_id]).all()}
    ours, other = both[issue_id].identifier, both[related_issue_id].identifier
    direct = issue_id in ahead[related_issue_id]
    through = "" if direct else " through one or more other tickets"
    undo = "If it's the other way round, remove that link first." if direct else (
        "If that's wrong, remove one of the links between them first.")
    # Not the one to keep if it's closed, or is a duplicate itself.
    closed = both[issue_id].status in (IssueStatus.DONE, IssueStatus.CANCELED)
    keep = "" if closed or issue_id in ahead else f" Keep {ours} open until the work is done."
    return f"{other} is already a duplicate of {ours}{through}, so {ours} can't be a duplicate of {other}.{keep} {undo}"


async def _drop_reverse_relates_to(issue_id: str, related_issue_id: str) -> None:
    """A blocks or duplicates relation from `issue_id` to
    `related_issue_id` makes a plain relates_to the other way
    redundant (CHT-2015): usually the auto-link a mention in the other
    issue's description made, which would otherwise show beside the
    block as "relates to". Deleted in create_relation's transaction,
    under its lock. While the stronger relation stands the pair loses
    nothing (a relates_to is undirected); deleting that relation later
    leaves the pair unrelated, and the mention link is not re-made."""
    await OxydeIssueRelation.objects.filter(
        issue_id=related_issue_id,
        related_issue_id=issue_id,
        relation_type=IssueRelationType.RELATES_TO,
    ).delete()


async def create_relation(
    issue_id: str, relation_in: IssueRelationCreate
) -> OxydeIssueRelation:
    """Create a relationship between two issues, idempotently, refusing
    one across teams, one to itself, and a BLOCKS or DUPLICATES edge that
    would close a cycle. The caller has loaded both: one that is missing is not refused
    here.

    The (issue_id, related_issue_id) pair has a UNIQUE constraint, and
    common CLI flows (e.g. `issue update --blocked-by X` re-run against
    an issue already blocked by X) call this with duplicates. Treat a
    pre-existing pair with the same relation (or a request for a plain
    relates_to on a pair that already has a specific one) as a no-op
    and return the existing row instead of surfacing an
    IntegrityError as a 500. A pre-existing relates_to is upgraded in
    place to a requested blocks/duplicates; a pre-existing blocks or
    duplicates asked to become the other raises
    RelationConflictError (CHT-2013). A new or upgraded blocks or
    duplicates also removes a plain relates_to the other way round on
    the same pair, which it makes redundant, and a relates_to asked
    for on a pair already related the other way is a no-op returning
    that row (CHT-2015).

    The cycle check and the insert are one transaction that takes the
    writer lock before the check (CHT-1311): two concurrent inverse
    BLOCKS edges used to both pass a check made against the same
    snapshot and both land, closing exactly the cycle the check
    exists to prevent. Now the second waits for the first to commit
    and then sees its edge.
    """
    if get_active_transaction() is not None:
        # The callers all come without one, and an outer one would keep
        # every other writer waiting for longer than the walk takes.
        raise RuntimeError("create_relation must open its own transaction (CHT-1311)")
    # Before the lock: a ticket never changes teams.
    projects = await OxydeIssue.objects.filter(
        id__in=[issue_id, relation_in.related_issue_id],
    ).values_list("project_id", flat=True).all()
    teams = await OxydeProject.objects.filter(id__in=list(set(projects))).values_list("team_id", flat=True).all()
    if len(set(teams)) > 1:
        raise RelationAcrossTeamsError
    if issue_id == relation_in.related_issue_id:
        raise RelationToItselfError
    async with atomic():
        await take_writer_lock()
        # The duplicate check comes before the walk: a re-run of the
        # same pair is a no-op without a walk, and without a cycle
        # error for a pre-existing cycle elsewhere in the graph.
        existing = await OxydeIssueRelation.objects.filter(
            issue_id=issue_id,
            related_issue_id=relation_in.related_issue_id,
        ).first()
        requested = IssueRelationType(relation_in.relation_type)
        if existing is not None:
            current = IssueRelationType(existing.relation_type)
            if current == requested or requested == IssueRelationType.RELATES_TO:
                # The same relation, or a plain association the
                # existing specific one already implies: a no-op.
                return existing
            if current != IssueRelationType.RELATES_TO:
                raise RelationConflictError(existing.id, current, requested)
            # CHT-2013: a plain relates_to (usually the auto-link a
            # mention in a description made) is upgraded in place to
            # the specific relation asked for. The pair is UNIQUE, so
            # the two cannot sit side by side, and returning the old
            # row unchanged told the caller a block had been set when
            # it had not.
            await _refuse_cycle(issue_id, relation_in.related_issue_id, requested)
            await OxydeIssueRelation.objects.filter(id=existing.id).update(
                relation_type=requested,
            )
            existing.relation_type = requested
            await _drop_reverse_relates_to(issue_id, relation_in.related_issue_id)
            return existing
        if requested == IssueRelationType.RELATES_TO:
            # A relates_to is undirected: any relation the other way on
            # the pair already says it, so adding one would only list
            # the pair twice ("relates to" beside "blocked by",
            # CHT-2015). A no-op, like the same-direction case above.
            reverse = await OxydeIssueRelation.objects.filter(
                issue_id=relation_in.related_issue_id, related_issue_id=issue_id,
            ).first()
            if reverse is not None:
                return reverse
        await _refuse_cycle(issue_id, relation_in.related_issue_id, requested)
        try:
            created = await OxydeIssueRelation.objects.create(
                issue_id=issue_id,
                related_issue_id=relation_in.related_issue_id,
                relation_type=relation_in.relation_type,
            )
            if requested != IssueRelationType.RELATES_TO:
                await _drop_reverse_relates_to(issue_id, relation_in.related_issue_id)
            return created
        except IntegrityError:
            # Under the writer lock, after the check above, the unique
            # pair cannot fail; Oxyde retries nothing. Any
            # IntegrityError here is something else (NOT NULL, a
            # foreign key) and propagates; the re-query is a defensive
            # no-op kept so a duplicate would still read as one.
            existing = await OxydeIssueRelation.objects.filter(
                issue_id=issue_id,
                related_issue_id=relation_in.related_issue_id,
            ).first()
            if existing is not None:
                return existing
            raise


async def get_relation_by_id(relation_id: str) -> OxydeIssueRelation | None:
    """Get relation by ID."""
    return await OxydeIssueRelation.objects.get_or_none(id=relation_id)


async def delete_relation(relation) -> None:
    """Delete a relation."""
    await relation.delete()


# Cross-reference auto-linking (CHT-133)
_IDENTIFIER_RE = re.compile(r'\b([A-Z]{2,10}-\d+)\b')


async def create_cross_references(
    issue_id: str, text: str, *, project_id: str | None = None,
) -> list[OxydeIssueRelation]:
    """Extract issue identifiers from text and create relates_to links.

    ``project_id`` confines the targets to one project: the author's,
    when the author is a project-scoped agent. Otherwise its text could
    name a sibling issue, link it, and read its title back through
    the relations list (CHT-1780).
    """
    if not text:
        return []

    # CHT-801: don't auto-link identifiers that appear inside code spans
    # (```fences``` or `inline`) -- e.g. "run `CHT-123`" in a snippet is
    # illustrative, not a real reference. Strip code first, mirroring the
    # mention path (inbox_service), via the shared helper.
    identifiers = set(_IDENTIFIER_RE.findall(strip_code_spans(text).upper()))
    if not identifiers:
        return []

    # Look up source issue's identifier and team
    source = await OxydeIssue.objects.get_or_none(id=issue_id)
    source_project = source and await OxydeProject.objects.get_or_none(id=source.project_id)
    if not source_project:
        return []

    identifiers.discard(source.identifier)
    if not identifiers:
        return []
    identifiers = set(list(identifiers)[:50])

    # Batch lookup: resolve identifiers to issues in same team
    placeholders = ",".join("?" for _ in identifiers)
    confine = " AND i.project_id = ?" if project_id else ""
    scope = [source_project.team_id] + ([project_id] if project_id else [])
    # raw: a UNION of tickets and their old identifiers, with joins
    target_rows = await execute_raw(
        f"SELECT i.id, i.identifier FROM issues i "
        f"JOIN projects p ON i.project_id = p.id "
        f"WHERE i.identifier IN ({placeholders}) AND p.team_id = ?{confine} "
        # An identifier an issue had before a move still names it (CHT-2106).
        f"UNION SELECT i.id, a.identifier FROM issue_aliases a "
        f"JOIN issues i ON a.issue_id = i.id "
        f"JOIN projects p ON i.project_id = p.id "
        f"WHERE a.identifier IN ({placeholders}) AND p.team_id = ?{confine}",
        list(identifiers) + scope + list(identifiers) + scope,
    )
    if not target_rows:
        return []

    targets = {r["identifier"]: r["id"] for r in target_rows}
    target_ids = list(targets.values())

    # Batch check existing relations
    existing_pairs = {
        frozenset(pair) for pair in await OxydeIssueRelation.objects.filter(
            Q(issue_id=issue_id, related_issue_id__in=target_ids)
            | Q(related_issue_id=issue_id, issue_id__in=target_ids)
        ).values_list("issue_id", "related_issue_id").all()
    }

    created = []
    async with atomic():
        for identifier in identifiers:
            target_id = targets.get(identifier)
            if not target_id or target_id == issue_id:
                # The second: the issue's own old identifier.
                continue
            if frozenset((issue_id, target_id)) in existing_pairs:
                continue

            relation = await OxydeIssueRelation.objects.create(
                issue_id=issue_id,
                related_issue_id=target_id,
                relation_type=IssueRelationType.RELATES_TO,
            )
            created.append(relation)

    return created


async def list_relations(
    issue_id: str, team_id: str | None = None, *, project_id: str | None = None,
) -> list[dict]:
    """List all relations for an issue (both outgoing and incoming).

    ``project_id`` (with ``team_id``) keeps only relations whose other
    issue is in that project: the viewer's, when it is a project-scoped
    agent (CHT-1780)."""
    async def with_other_issue(ours: str, other: str) -> list[dict]:
        where, params = f"ir.{ours} = ?", [issue_id]
        if team_id is not None:
            where += " AND p.team_id = ?"
            params.append(team_id)
            if project_id:
                where += " AND i.project_id = ?"
                params.append(project_id)
        # raw: a join along a plain id column, which the ORM knows no relation for
        return await execute_raw(
            "SELECT ir.*, i.identifier as rel_identifier, i.title as rel_title, i.status as rel_status "
            f"FROM issue_relations ir JOIN issues i ON ir.{other} = i.id "
            f"JOIN projects p ON i.project_id = p.id WHERE {where}",
            params,
        )

    return [
        _seen(row, incoming, identifier=row["rel_identifier"], title=row["rel_title"], status=row["rel_status"])
        for incoming, rows in (
            (False, await with_other_issue("issue_id", "related_issue_id")),
            (True, await with_other_issue("related_issue_id", "issue_id")),
        )
        for row in rows
    ]


def seen_from(issue_id: str, relation: OxydeIssueRelation, other: OxydeIssue) -> dict:
    """One relation of the issue as `list_relations` gives it. `other` is
    the ticket at its other end."""
    row = {**dict(relation), "relation_type": IssueRelationType(relation.relation_type).name}
    return _seen(row, relation.issue_id != issue_id, identifier=other.identifier, title=other.title, status=other.status)


def _seen(row: dict, incoming: bool, *, identifier: str, title: str, status) -> dict:
    """A relation from the side of one of its tickets, with what the other
    one is called."""
    ours, other = ("related_issue_id", "issue_id") if incoming else ("issue_id", "related_issue_id")
    relation_type = row["relation_type"].lower()
    return {
        "id": row["id"],
        "issue_id": row[ours],
        "related_issue_id": row[other],
        "relation_type": "blocked_by" if incoming and relation_type == "blocks" else relation_type,
        "direction": "incoming" if incoming else "outgoing",
        "created_at": row["created_at"],
        "related_issue_identifier": identifier,
        "related_issue_title": title,
        "related_issue_status": status,
    }
