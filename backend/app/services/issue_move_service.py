"""Move an issue, with its descendants, to another project (CHT-2106, CHT-2107).

A move renumbers each issue in the target project and keeps its old
identifier as an alias (``OxydeIssueAlias``): every lookup by the old
identifier reaches the moved issue, and the old project never hands
that number out again.

Everything keyed by the issue's id travels as is: comments, description
revisions, activity, relations (a relation to an issue that stays behind
becomes a cross-project relation), attachments, linked documents, labels
(team-wide, so no mapping is needed) and ritual attestations (history:
they name the old project's rituals, and the target's rituals are what
gate the issue from now on).

What does not fit the target is mapped, and every mapping is reported:

- sprint membership: the old project's sprint means nothing in the
  target, so the issue leaves it (REMOVED_FROM_SPRINT activity);
- the root's parent, when it stays behind: detached;
- open claim/close intents: their blockers are the old project's
  rituals, so they are canceled (INTENT_CANCELED activity);
- an owner with no part in the target (CHT-2457): the issue has none there;
- an estimate off the target's estimate scale: kept, with a warning.

A project's default epic cannot move: the project would point its new
tickets at an epic in another project. Budget transactions and inbox
titles keep the old identifier as text; it still resolves.

``dry_run`` returns the same report and writes nothing. The write is one
transaction: a failed move changes nothing.
"""
from __future__ import annotations

import logging
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field

from oxyde import IntegrityError

from app.db.transactions import atomic, take_writer_lock
from app.enums import ActivityType
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity, OxydeTicketLimbo
from app.oxyde_models.issue_alias import OxydeIssueAlias
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.project_owner import OxydeProjectOwner
from app.services import epics, issue_lookup, ticket_changed, waiting_move
from app.services.claim_review import held_issue_ids
from app.services.issue_numbers import count_up_to, last_number_counted, next_free_number
from app.services.notices import NothingToDecide, tell
from app.services.ritual_service import RitualService

logger = logging.getLogger(__name__)

# A runaway tree is a data problem, not a move: refuse rather than walk it.
_MAX_MOVE = 2000
_MAX_RETRIES = 5


class IssueMoveError(Exception):
    """A move that cannot be made as asked; the message says why."""


class _NumbersTaken(Exception):
    """Another create or move took a number this move picked."""


@dataclass
class MovePlan:
    target_project_key: str
    dry_run: bool
    moved: list[dict] = field(default_factory=list)
    detached_parent: str | None = None
    removed_from_sprint: list[str] = field(default_factory=list)
    canceled_intents: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)

    def as_dict(self) -> dict:
        return {
            "target_project": self.target_project_key,
            "dry_run": self.dry_run,
            "moved": self.moved,
            "detached_parent": self.detached_parent,
            "removed_from_sprint": self.removed_from_sprint,
            "canceled_intents": self.canceled_intents,
            "warnings": self.warnings,
        }


async def _subtree(root: OxydeIssue) -> list[OxydeIssue]:
    """``root`` and every descendant, root first, then breadth-first."""
    ordered = [root]
    seen = {root.id}
    frontier = [root.id]
    while frontier:
        children = await OxydeIssue.objects.filter(parent_id__in=frontier).order_by("number").all()
        frontier = []
        for child in children:
            if child.id in seen:
                continue
            seen.add(child.id)
            ordered.append(child)
            frontier.append(child.id)
            if len(ordered) - 1 > _MAX_MOVE:
                raise IssueMoveError(f"{root.identifier} has more than {_MAX_MOVE} descendants.")
    return ordered


async def move_issue(
    issue: OxydeIssue,
    source: OxydeProject,
    target: OxydeProject,
    user_id: str,
    *,
    with_children: bool = False,
    dry_run: bool = False,
    ask: Callable[[OxydeIssue], Awaitable[None]],
) -> MovePlan:
    """Move ``issue`` (and, with ``with_children``, its descendants) from
    ``source`` to ``target``. The caller has already checked that the
    user can see both projects. ``ask`` is called with every issue that
    will go, before anything is written, and raises when it may not."""
    from chaotic_mcp_tools.estimates import off_scale_warning

    if target.id == source.id:
        raise IssueMoveError(f"{issue.identifier} is already in {target.key}.")
    if target.team_id != source.team_id:
        raise IssueMoveError("Issues can only move between projects of the same team.")

    if with_children:
        issues = await _subtree(issue)
    else:
        has_children = await OxydeIssue.objects.filter(parent_id=issue.id).exists()
        if has_children:
            raise IssueMoveError(
                f"{issue.identifier} has sub-issues. Move them with it (with_children), "
                "or re-parent them first."
            )
        issues = [issue]
    for moving in issues:
        await ask(moving)

    ids = {i.id for i in issues}
    default_epic_of = await OxydeProject.objects.filter(default_epic_id__in=list(ids)).first()
    if default_epic_of is not None:
        epic = next(i for i in issues if i.id == default_epic_of.default_epic_id)
        raise IssueMoveError(
            f"{epic.identifier} is the default epic of {default_epic_of.key}. "
            "Set another default epic first."
        )

    # Its review belongs to this project's ritual, and a rejection would
    # have to undo the claim from there (CHT-1379).
    held = await held_issue_ids(ids)
    if held:
        names = ", ".join(i.identifier for i in issues if i.id in held)
        raise IssueMoveError(f"{names} was claimed before its review. A person has to approve or reject that first.")

    plan = MovePlan(target_project_key=target.key, dry_run=dry_run)
    old_parent_id = issue.parent_id if issue.parent_id and issue.parent_id not in ids else None
    if old_parent_id:
        parent = await OxydeIssue.objects.filter(id=old_parent_id).first()
        plan.detached_parent = parent.identifier if parent else old_parent_id

    open_intents = await OxydeTicketLimbo.objects.filter(
        issue_id__in=list(ids), cleared_at=None,
    ).all()
    intent_issue_ids = {li.issue_id for li in open_intents}

    scale = target.estimate_scale.value if target.estimate_scale is not None else None
    for i in issues:
        if i.sprint_id:
            plan.removed_from_sprint.append(i.identifier)
        if i.id in intent_issue_ids:
            plan.canceled_intents.append(i.identifier)
        warning = off_scale_warning(i.estimate, scale)
        if warning:
            plan.warnings.append(f"{i.identifier}: {warning}")

    mapped = plan.warnings
    plan.warnings = mapped + _owner_warnings(await _losing_owner(issues, target), target)
    for attempt in range(_MAX_RETRIES):
        start = await next_free_number(target.id, target.key)
        plan.moved = [
            {"id": i.id, "old": i.identifier, "new": f"{target.key}-{start + n}"}
            for n, i in enumerate(issues)
        ]
        if dry_run:
            return plan
        try:
            await _apply(issues, plan, source, target, start, old_parent_id, open_intents, user_id,
                         with_children=with_children, mapped=mapped)
            break
        except (_NumbersTaken, IntegrityError):
            # Another create or move took the same numbers; take fresh ones.
            if attempt == _MAX_RETRIES - 1:
                raise IssueMoveError("Could not allocate identifiers in the target project; try again.")
    else:  # pragma: no cover - the loop either breaks or raises
        raise IssueMoveError("Could not allocate identifiers in the target project.")

    # The move has committed: nothing after this point may fail it.
    try:
        if old_parent_id:
            await epics.rederive_parents([old_parent_id], user_id)
        # The moved root may itself be an epic whose status is derived.
        await epics.rederive_parents([issue.id], user_id)
    except Exception:
        logger.exception("Failed to re-derive parents after moving issue=%s", issue.id)
    for intent in open_intents:
        try:
            moved = await issue_lookup.get_by_id(intent.issue_id)
            if moved is not None:
                await waiting_move.announce(
                    moved, user_id, intent.limbo_type, ActivityType.INTENT_CANCELED,
                    extra={"intent_initiator_id": intent.requested_by_id},
                )
        except Exception:
            logger.exception("Failed to broadcast canceled intent issue=%s", intent.issue_id)
    for i in issues:
        try:
            # It may have been here before, with a review that still waits.
            await RitualService.ask_again(target.id, issue_id=i.id, of_admins=True)
        except Exception:
            logger.exception("Failed to ask who answers the reviews of moved issue=%s", i.id)
        try:
            moved = await issue_lookup.get_by_id(i.id)
            if moved is not None:
                await ticket_changed.follow(moved, reviewers=False)  # asked above
        except Exception:
            logger.exception("Failed to broadcast moved issue=%s", i.id)
    return plan


async def _losing_owner(issues, target) -> dict[str, tuple[str, str]]:
    """{issue id: (identifier, owner)} of those whose owner looks after
    nothing in the target. Read again, as someone may just have set one."""
    rows = await OxydeIssue.objects.filter(id__in=[i.id for i in issues]).values("id", "identifier", "owner_id").all()
    if not any(r["owner_id"] for r in rows):
        return {}
    there = {o.user_id for o in await OxydeProjectOwner.objects.filter(project_id=target.id).all()}
    return {r["id"]: (r["identifier"], r["owner_id"]) for r in rows if r["owner_id"] and r["owner_id"] not in there}


def _owner_warnings(losing: dict[str, tuple[str, str]], target) -> list[str]:
    return [f"{identifier}: whoever's part it is looks after nothing in {target.key}, so it is in nobody's part there."
            for identifier, _ in losing.values()]


async def _unchanged_since_planned(issues, source, old_parent_id, *, with_children: bool) -> None:
    """Inside the write transaction: refuse the move if what was planned
    has changed since it was read (CHT-2128). A child created under the
    tree would stay behind with a parent in another project; a concurrent
    move of the same issue would make this one fail on its alias (a 500).
    Both now get a clear refusal, and the transaction writes nothing."""
    root = await OxydeIssue.objects.filter(id=issues[0].id).first()
    if root is None:
        raise IssueMoveError(f"{issues[0].identifier} was deleted while it was being moved.")
    if root.project_id != source.id or root.identifier != issues[0].identifier:
        # Naming the identifier it has now is safe: a move stays within one
        # team, and whoever may move an issue sees every project of it (a
        # project-scoped agent cannot move one anywhere).
        raise IssueMoveError(
            f"{issues[0].identifier} was moved by someone else while this move ran ({root.identifier} now)."
        )
    if root.parent_id != issues[0].parent_id:
        raise IssueMoveError(f"{root.identifier}'s parent changed while it was being moved. Try again.")
    if await OxydeProject.objects.filter(default_epic_id__in=[i.id for i in issues]).exists():
        raise IssueMoveError(
            f"Part of {root.identifier}'s tree became a project's default epic while it was being moved."
        )
    if with_children:
        current = {i.id for i in await _subtree(root)}
        planned = {i.id for i in issues}
        if current != planned:
            raise IssueMoveError(
                f"{root.identifier}'s sub-issues changed while it was being moved. Try again."
            )
    elif await OxydeIssue.objects.filter(parent_id=root.id).exists():
        raise IssueMoveError(
            f"{root.identifier} was given sub-issues while it was being moved. Move them with it "
            "(with_children), or re-parent them first."
        )
    # Compared with each issue as planned, not with the source: a tree that
    # already holds a child in another project (left there before CHT-2128)
    # must still move, which reunites it (PR #676 review I1).
    planned = {i.id: (i.project_id, i.identifier) for i in issues}
    rows = await OxydeIssue.objects.filter(id__in=list(planned)).values("id", "project_id", "identifier").all()
    if len(rows) != len(planned) or any(planned[r["id"]] != (r["project_id"], r["identifier"]) for r in rows):
        raise IssueMoveError(f"Part of {root.identifier}'s tree was moved or deleted while this move ran. Try again.")


async def _apply(issues, plan, source, target, start, old_parent_id, open_intents, user_id, *, mapped, with_children=False):
    new_identifiers = [f"{target.key}-{start + n}" for n in range(len(issues))]
    async with atomic():
        # Under SQLite's writer lock, so the
        # re-read below sees every write committed before it, and a racing
        # move or child create waits instead of both passing their checks on
        # one snapshot (the second then failed with SQLITE_BUSY: a 500).
        await take_writer_lock()
        await _unchanged_since_planned(issues, source, old_parent_id, with_children=with_children)
        now_open = await OxydeTicketLimbo.objects.filter(
            issue_id__in=[i.id for i in issues], cleared_at=None,
        ).values("id").all()
        if {r["id"] for r in now_open} != {li.id for li in open_intents}:
            # A claim or close began on the tree after the move was planned:
            # it would be left open under the old project's rituals.
            raise IssueMoveError(
                f"A claim or close started on {issues[0].identifier}'s tree while it was being moved. Try again."
            )
        # Checked inside the write transaction, so a racing create or move
        # that took one of these numbers sends us back for fresh ones.
        if (
            await OxydeIssue.objects.filter(identifier__in=new_identifiers).exists()
            or await OxydeIssueAlias.objects.filter(identifier__in=new_identifiers).exists()
            or await last_number_counted(target.id, target.key) >= start
        ):
            raise _NumbersTaken()
        losing_owner = await _losing_owner(issues, target)
        plan.warnings = mapped + _owner_warnings(losing_owner, target)
        for n, i in enumerate(issues):
            await waiting_move.none_due(i.id)
            new_number = start + n
            new_identifier = f"{target.key}-{new_number}"
            old_identifier = i.identifier
            old_sprint_id = i.sprint_id

            await OxydeIssueAlias.objects.create(
                issue_id=i.id,
                identifier=old_identifier,
                project_id=source.id,
                number=i.number,
            )
            try:
                await OxydeIssue.objects.filter(id=i.id).update(
                    project_id=target.id, identifier=new_identifier, number=new_number, sprint_id=None,
                )
                if i.id in losing_owner:
                    await OxydeIssue.objects.filter(id=i.id).update(owner_id=None)
            except RuntimeError as e:
                # The driver reports a unique violation on update as a plain
                # RuntimeError: a racing create took the number after our check.
                if "unique" in str(e).lower():
                    raise _NumbersTaken() from e
                raise
            if i.id == issues[0].id and old_parent_id:
                await OxydeIssue.objects.filter(id=i.id).update(parent_id=None)
                # What was under a ticket still says who worked on that (CHT-2653).
                await OxydeIssueActivity.objects.create(
                    issue_id=i.id, user_id=user_id, activity_type=ActivityType.UPDATED,
                    field_name="parent_id", old_value=old_parent_id,
                )

            await OxydeIssueActivity.objects.create(
                issue_id=i.id,
                user_id=user_id,
                activity_type=ActivityType.MOVED,
                field_name="project_id",
                old_value=old_identifier,
                new_value=new_identifier,
            )
            if i.id in losing_owner:
                await OxydeIssueActivity.objects.create(
                    issue_id=i.id, user_id=user_id, activity_type=ActivityType.UPDATED,
                    field_name="owner_id", old_value=losing_owner[i.id][1],
                )
            if old_sprint_id:
                await OxydeIssueActivity.objects.create(
                    issue_id=i.id,
                    user_id=user_id,
                    activity_type=ActivityType.REMOVED_FROM_SPRINT,
                    field_name="sprint_id",
                    old_value=old_sprint_id,
                )

        for intent in open_intents:
            await waiting_move.call_off(intent, user_id)

        ids = [i.id for i in issues]
        await OxydeInboxEntry.objects.filter(issue_id__in=ids).update(project_id=target.id)
        # What waited on a decision was the old project's to decide, a review
        # asked for ahead of a close too (CHT-2607). In here, because whoever
        # asks in the new project opens new ones (CHT-2604).
        await tell(NothingToDecide(issue_ids=ids))

        # Raise the counter, never lower it: `target` was read before this
        # transaction, and a create may have bumped it since (review I2).
        await count_up_to(target.id, start + len(issues) - 1)
