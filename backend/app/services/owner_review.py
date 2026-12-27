"""Who may answer a review ritual besides a team admin (CHT-2456): the
owner of the ticket's part, never whoever did the work.

A ticket's part is its owner's (``issues.owner_id``). When the owner did
the work or is no longer here, it falls to those who review that whole
part. Nobody may choose their own reviewer, so three things don't count:

* what someone looks after, until a team admin has said it
  (``project_owners.set_by_admin``): anyone who can work in a project may
  write in that list;
* whose part a ticket is, when whoever did the work said so, unless that
  is a team admin, who could answer it anyway;
* an agent that someone who did the work may make a key for, and so answer
  as (``AgentService.can_manage``), again unless that is a team admin. Two
  agents of one person may still review each other.

This keeps honest agents apart. It is no proof against a session that sets
out to approve its own work: whoever holds a registrar's key can wake as
any identity it registered, once nobody is awake as that one.

When nobody is left, ``why_nobody`` says why, and the ritual's
``owner_review`` decides: wait for an admin, or pass. It passes only where
there never was anybody to ask (``never_anybody``). Whatever took a
reviewer away may have been done by whoever would gain from it, so then
it waits. What leaves no trace by itself is written down when it goes: an
owner whose account is deleted, in the ticket's history
(``OwnerService.leaving``); a reviewer who is cleared, cut or deleted, or
no longer meets a part that was cut, in ``projects.reviewers_left_at``,
which holds for every ticket filed before. A ticket that came from another
project waits too: whoever could be asked there is not looked up.

Whoever worked on a ticket under this one, at any depth, did part of the
work too (CHT-2653): under it now or before, canceled ones too, with
whatever is under those now. That an epic started because one of them did
says nothing about who worked on it, so that counts for nobody. Nor is it
work to approve what somebody else asked for, though the ticket then moves
in the name of whoever approved it; one that did before the move said who
asked counts for the approver. "Attested" is this ritual, there as here.

A deleted ticket or project takes its history with it, and so whoever worked
on it, but not whoever worked on what is under it (``deleting``). Not found: a ticket
that moved to another project before that wrote its parent down.
"""
from dataclasses import dataclass

from chaotic_mcp_tools.owners import matches, name_of
from oxyde import Q, execute_raw

from app.enums import ActivityType, IssueStatus, IssueType
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity, OxydeIssueFormerParent
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.ritual import OxydeRitualAttestation, OxydeRitualRejection
from app.oxyde_models.user import OxydeUser
from app.schemas.owner import ProjectOwnerResponse


@dataclass(frozen=True)
class Answers:
    """``owners`` may answer; empty, and ``why_nobody`` ends a sentence
    that says so."""

    owners: tuple[ProjectOwnerResponse, ...] = ()
    why_nobody: str | None = None
    never_anybody: bool = False

    @property
    def all_asleep(self) -> bool:
        """An inbox entry wakes nobody (CHT-2501), so a team admin has to
        hear of it as well."""
        return bool(self.owners) and all(o.asleep for o in self.owners)


#: Statuses that a ticket reaches by being worked on.
_UNDER_WAY = {s.value for s in (IssueStatus.IN_PROGRESS, IssueStatus.IN_REVIEW, IssueStatus.DONE)}


def _workers(issue, ritual, history, attested_by: str | None) -> set[str]:
    """Whoever attested ``ritual``, now or before, everyone who has had the
    ticket, so that handing it on does not make its last holder somebody
    else, and whoever moved it along without taking it. A claim that ran
    out moved it too, by nobody's hand. An epic is in progress as soon as
    something under it is, so that is no work on the epic. A move that an
    answer set off (``asked_by_id``) is the work of whoever asked for it, and
    of whoever gave the answer only if they attested something here."""
    attested = {r.user_id for r in history if r.activity_type == ActivityType.RITUAL_ATTESTED}
    kinds = [row for row in history if row.field_name == "issue_type"]
    filed_as_epic = is_epic = (kinds[0].old_value if kinds else issue.issue_type.value) == IssueType.EPIC.value

    def worked_on(status: str | None, epic: bool) -> bool:
        return status in _UNDER_WAY and not (epic and status == IssueStatus.IN_PROGRESS.value)

    who, moves = {attested_by, issue.assignee_id}, []
    for row in history:
        if row.field_name == "assignee_id":
            who |= {row.old_value, row.new_value}
        elif row.field_name == "issue_type":
            is_epic = row.new_value == IssueType.EPIC.value
        elif row.activity_type == ActivityType.RITUAL_ATTESTED and row.field_name == ritual.name:
            who.add(row.user_id)
        elif row.activity_type in (ActivityType.STATUS_CHANGED, ActivityType.LEASE_EXPIRED):
            moves.append(row)
            if worked_on(row.new_value, is_epic):
                who.add(row.asked_by_id)
                if not row.asked_by_id or row.user_id in attested:
                    who.add(row.user_id)
    if worked_on(moves[0].old_value if moves else issue.status.value, filed_as_epic):
        who.add(issue.creator_id)  # filed as already under way
    return who - {None, ""}


#: More tickets than this under one, and a team admin answers.
_MOST_UNDER = 2000
#: ``deleting`` looks at no more pairs of a ticket and what it was under than
#: this, and past it marks the tickets above instead (CHT-2777). A ticket that
#: was only ever under a deleted epic takes one for the epic, and one for each
#: that the epic was under.
_MOST_PAIRS = 10_000


async def _under(issue_id: str) -> list[str] | None:
    """Every ticket that is or was under it. None if that is too many, or
    ``deleting`` could not write them all down."""
    # raw: a recursive CTE
    rows = await execute_raw(
        "WITH RECURSIVE under(id) AS (SELECT ? "
        "UNION SELECT i.id FROM under u JOIN issues i ON i.parent_id = u.id "
        "UNION SELECT a.issue_id FROM under u JOIN issue_activities a "
        "ON a.old_value = u.id AND a.field_name = 'parent_id' "
        "UNION SELECT f.issue_id FROM under u JOIN issue_former_parents f ON f.parent_id = u.id) "
        "SELECT id, EXISTS (SELECT 1 FROM issue_former_parents f WHERE f.issue_id = u.id AND f.parent_id = u.id) AS lost "
        "FROM under u LIMIT ?", [issue_id, _MOST_UNDER + 2])
    if len(rows) > _MOST_UNDER + 1 or any(r["lost"] for r in rows):
        return None
    return [r["id"] for r in rows if r["id"] != issue_id]


async def _above(of: str, but: str, key: str) -> list[tuple[str, str]]:
    # raw: a recursive CTE
    rows = await execute_raw(
        f"WITH RECURSIVE above(id) AS (SELECT id FROM issues WHERE {of} = ? "
        "UNION SELECT i.parent_id FROM above u JOIN issues i ON i.id = u.id WHERE i.parent_id IS NOT NULL "
        "UNION SELECT a.old_value FROM above u JOIN issue_activities a "
        "ON a.issue_id = u.id AND a.field_name = 'parent_id' WHERE a.old_value IS NOT NULL "
        "UNION SELECT f.parent_id FROM above u JOIN issue_former_parents f ON f.issue_id = u.id) "
        f"SELECT i.id, i.project_id FROM above u JOIN issues i ON i.id = u.id WHERE i.{but} != ?", [key, key])
    return [(r["id"], r["project_id"]) for r in rows]


async def above(issue_id: str) -> list[tuple[str, str]]:
    """(id, project id) of every ticket this one is or was under: whoever
    works on it may no longer answer their reviews."""
    return await _above("id", "id", issue_id)


async def above_project(project_id: str) -> list[tuple[str, str]]:
    """The same for everything in a project, in the others."""
    return await _above("project_id", "project_id", project_id)


async def deleting(*, issue_id: str | None = None, project_id: str | None = None) -> None:
    """In the transaction that deletes a ticket, or a project with all of
    its: what is or was under one was under whatever that is or was under,
    and could be found through it no more.

    That can be every ticket under every other. Past ``_MOST_PAIRS`` each
    ticket above gets one row instead, that it was under itself, and a team
    admin answers its reviews and those of whatever it is under."""
    key = issue_id or project_id
    gone = f"(SELECT id FROM issues WHERE {'id' if issue_id else 'project_id'} = ?)"
    # raw: a recursive CTE
    query = (
        "WITH RECURSIVE up(child, parent) AS ("
        f"SELECT id, parent_id FROM issues WHERE parent_id IN {gone} AND id NOT IN {gone} "
        "UNION SELECT issue_id, old_value FROM issue_activities "
        f"WHERE field_name = 'parent_id' AND old_value IN {gone} AND issue_id NOT IN {gone} "
        f"UNION SELECT issue_id, parent_id FROM issue_former_parents WHERE parent_id IN {gone} AND issue_id NOT IN {gone} "
        f"UNION SELECT u.child, i.parent_id FROM up u JOIN issues i ON i.id = u.parent WHERE i.id IN {gone} AND i.parent_id IS NOT NULL "
        "UNION SELECT u.child, a.old_value FROM up u JOIN issue_activities a "
        f"ON a.issue_id = u.parent AND a.field_name = 'parent_id' WHERE a.issue_id IN {gone} AND a.old_value IS NOT NULL "
        "UNION SELECT u.child, f.parent_id FROM up u JOIN issue_former_parents f "
        f"ON f.issue_id = u.parent WHERE f.issue_id IN {gone} LIMIT {_MOST_PAIRS + 1}) "
        "SELECT child, parent, child != parent AND parent NOT IN "
        f"{gone} AND EXISTS (SELECT 1 FROM issues p WHERE p.id = parent) AND NOT EXISTS "
        "(SELECT 1 FROM issue_former_parents f WHERE f.issue_id = child AND f.parent_id = parent) AS new FROM up")
    # raw: a recursive CTE
    rows = await execute_raw(query, [key] * query.count("?"))
    write = [(r["child"], r["parent"]) for r in rows if r["new"]]
    # raw: compares two columns
    lost = await execute_raw(f"SELECT 1 FROM issue_former_parents WHERE issue_id = parent_id AND issue_id IN {gone} LIMIT 1", [key])
    if lost or len(rows) > _MOST_PAIRS:
        # raw: compares two columns
        marked = {r["issue_id"] for r in await execute_raw("SELECT issue_id FROM issue_former_parents WHERE issue_id = parent_id", [])}
        above_it = await (above(issue_id) if issue_id else above_project(project_id))
        write = [(i, i) for i, _ in above_it if i not in marked]
    if write:
        await OxydeIssueFormerParent.objects.bulk_create(
            [OxydeIssueFormerParent(issue_id=child, parent_id=parent) for child, parent in write], batch_size=500)


async def _workers_under(ids: list[str], ritual) -> set[str]:
    who: set[str] = set()
    for start in range(0, len(ids), 500):  # bounded IN lists
        some = ids[start:start + 500]
        history: dict[str, list] = {}
        for row in await OxydeIssueActivity.objects.filter(
            Q(field_name__in=["assignee_id", "status", "issue_type"]) | Q(activity_type=ActivityType.RITUAL_ATTESTED),
            issue_id__in=some,
        ).order_by("created_at").all():
            history.setdefault(row.issue_id, []).append(row)
        for issue in await OxydeIssue.objects.filter(id__in=some).all():
            who |= _workers(issue, ritual, history.get(issue.id, ()), None)
        # By id, as the ritual may have had another name.
        for model, by in ((OxydeRitualAttestation, "attested_by"), (OxydeRitualRejection, "attested_by_id")):
            who |= {getattr(r, by) for r in await model.objects.filter(ritual_id=ritual.id, issue_id__in=some).all()}
    return who - {None, ""}


def _may_meet(a: str, b: str) -> bool:
    """Whether a file could be in both: they name the same folders until
    one of them ends or has a star."""
    for one, other in zip(a.split("/"), b.split("/")):
        if "*" in one or "*" in other:
            return True
        if one != other:
            return False
    return True


async def _is_admin(user_id: str, project) -> bool:
    from app.auth.reach import is_person_admin  # it imports the services

    user = await OxydeUser.objects.get_or_none(id=user_id)
    return user is not None and await is_person_admin(user, project.team_id)


async def _run_by(workers: set[str], user_ids: set[str], project) -> set[str]:
    """Those of ``user_ids`` that one of ``workers`` may act as."""
    from app.services.agent_service import AgentService

    agents = [
        a for a in await OxydeUser.objects.filter(id__in=list(user_ids)).all()
        if a.is_agent and a.parent_user_id in workers
    ]
    people = {u.id: u for u in await OxydeUser.objects.filter(
        id__in=list({a.parent_user_id for a in agents})).all()} if agents else {}
    return {
        a.id for a in agents
        if (parent := people.get(a.parent_user_id))
        and not await _is_admin(parent.id, project)
        and await AgentService().can_manage(parent, a)
    }


async def who_answers(issue, ritual, *, attested_by: str | None, everyone=None) -> Answers:
    """``everyone``: the project's owners, when they are loaded already."""
    from app.services.owner_service import OwnerService

    history = await OxydeIssueActivity.objects.filter(issue_id=issue.id).order_by("created_at").all()
    named = [row for row in history if row.field_name == "owner_id" and row.activity_type == ActivityType.UPDATED]
    had_another = any(row.old_value for row in named)
    moved = any(row.activity_type == ActivityType.MOVED for row in history)
    if not issue.owner_id:
        had_one = had_another or any(row.new_value for row in named)
        why = "the ticket has no owner any more" if had_one else "the ticket has no owner"
        if moved and not had_one:
            why = "the ticket has no owner, and came from another project"
        return Answers(why_nobody=why, never_anybody=not had_one and not moved)
    project = await OxydeProject.objects.get(id=issue.project_id)
    owners = everyone if everyone is not None else await OwnerService().in_project(project)
    owner = next((o for o in owners if o.user_id == issue.owner_id), None)
    if owner is None:
        return Answers(why_nobody="the ticket's owner no longer looks after anything here")
    name = name_of(owner.model_dump())
    if not owner.set_by_admin:
        return Answers(why_nobody=f"no team admin has confirmed what {name} looks after")
    under = await _under(issue.id)
    if under is None:
        return Answers(why_nobody="too many tickets are or were under it to tell who worked on them")
    worked_under = await _workers_under(under, ritual)
    worked_here = _workers(issue, ritual, history, attested_by) | {
        # By id: the history has the ritual's name, which can change.
        r.attested_by_id
        for r in await OxydeRitualRejection.objects.filter(ritual_id=ritual.id, issue_id=issue.id).all()
        if r.attested_by_id
    }
    worked = worked_here | worked_under
    named_by = named[-1].user_id if named else issue.creator_id
    run = await _run_by(worked, ({o.user_id for o in owners} | {named_by}) - {None}, project)
    # Taking a ticket nobody had into your own part only rules you out.
    if named_by in worked | run and (had_another or named_by != owner.user_id) and not await _is_admin(named_by, project):
        did = "worked on a ticket under it" if named_by in worked_under - worked_here else "did the work"
        return Answers(why_nobody=f"whoever {did} also said that it is in {name}'s part")

    def may(o: ProjectOwnerResponse) -> bool:
        return o.here and o.user_id not in worked | run

    if may(owner):
        return Answers(owners=(owner,))
    reviewers = [
        o for o in owners
        if o.user_id != owner.user_id and o.set_by_admin and owner.builds
        and all(any(matches(theirs, part) for theirs in (*o.reviews, *o.always_review)) for part in owner.builds)
    ]
    if others := tuple(o for o in reviewers if may(o)):
        return Answers(owners=others)
    # Someone who has a piece of it is not nobody.
    has_a_piece = any(
        _may_meet(theirs, part)
        for o in owners if o.user_id != owner.user_id
        for theirs in (*o.reviews, *o.always_review) for part in owner.builds
    )
    somebody_left = (
        moved or any(v and v != owner.user_id for row in named for v in (row.old_value, row.new_value))
        or project.reviewers_left_at is not None and issue.created_at <= project.reviewers_left_at)
    if owner.user_id in worked_here:
        did = f"{name} did the work"
    elif owner.user_id in worked_under:
        did = f"{name} worked on a ticket under it"
    elif owner.user_id in run:
        did = f"whoever did the work created {name}"
    else:
        did = f"{name} is no longer here"
    return Answers(
        why_nobody=f"{did}, and nobody else who can answer reviews that part",
        # Who reviews a part that nobody has described is not known. In
        # ``run``, the owner may be whoever did the work, attesting as
        # an agent they created.
        never_anybody=(
            attested_by == owner.user_id and owner.user_id not in run | worked_under
            and bool(owner.builds) and not has_a_piece and not somebody_left),
    )
