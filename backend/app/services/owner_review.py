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
"""
from dataclasses import dataclass

from chaotic_mcp_tools.owners import matches, name_of

from app.enums import ActivityType, IssueStatus
from app.oxyde_models.issue import OxydeIssueActivity
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.ritual import OxydeRitualRejection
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
    out moved it too, by nobody's hand."""
    who, moves = {attested_by, issue.assignee_id}, []
    for row in history:
        if row.field_name == "assignee_id":
            who |= {row.old_value, row.new_value}
        elif row.activity_type == ActivityType.RITUAL_ATTESTED and row.field_name == ritual.name:
            who.add(row.user_id)
        elif row.activity_type in (ActivityType.STATUS_CHANGED, ActivityType.LEASE_EXPIRED):
            moves.append(row)
            if row.new_value in _UNDER_WAY:
                who.add(row.user_id)
    if (moves[0].old_value if moves else issue.status.value) in _UNDER_WAY:
        who.add(issue.creator_id)  # filed as already under way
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
    from app.services.team_service import TeamService

    user = await OxydeUser.objects.get_or_none(id=user_id)
    return user is not None and not user.is_agent and await TeamService().is_team_admin(project.team_id, user_id)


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
    worked = _workers(issue, ritual, history, attested_by) | {
        # By id: the history has the ritual's name, which can change.
        r.attested_by_id
        for r in await OxydeRitualRejection.objects.filter(ritual_id=ritual.id, issue_id=issue.id).all()
        if r.attested_by_id
    }
    named_by = named[-1].user_id if named else issue.creator_id
    run = await _run_by(worked, ({o.user_id for o in owners} | {named_by}) - {None}, project)
    # Taking a ticket nobody had into your own part only rules you out.
    if named_by in worked | run and (had_another or named_by != owner.user_id) and not await _is_admin(named_by, project):
        return Answers(why_nobody=f"whoever did the work also said that it is in {name}'s part")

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
    if owner.user_id in worked:
        did = f"{name} did the work"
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
            attested_by == owner.user_id and owner.user_id not in run
            and bool(owner.builds) and not has_a_piece and not somebody_left),
    )
