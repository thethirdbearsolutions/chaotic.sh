"""Which number a ticket gets. The one place that decides it, for a ticket
that is created and for one that moves in from another project."""
from __future__ import annotations

from oxyde import Q

from app.db.transactions import take_writer_lock
from app.oxyde_models.issue import OxydeIssue
from app.oxyde_models.issue_alias import OxydeIssueAlias
from app.oxyde_models.project import OxydeProject


async def last_number_counted(project_id: str, project_key: str) -> int:
    """The highest number this project, or any other with its key, has
    handed out (``projects.issue_count``, which a delete never lowers)."""
    counters = OxydeProject.objects.filter(Q(id=project_id) | Q(key=project_key))
    return await counters.max("issue_count") or 0


async def next_free_number(project_id: str, project_key: str) -> int:
    """The next number for a project: past everything that ever had one.

    That is its counter, so a deleted ticket's identifier is never reused
    (CHT-2181); every issue with the key, and every old identifier with it
    (CHT-2106); and the counter of every other project with the same key:
    identifiers are unique across teams, and two teams can each have a
    project keyed ENG, so one team's deleted ENG-7 must not come back in
    the other's."""
    held = f"{project_key}-"
    return 1 + max(
        await last_number_counted(project_id, project_key),
        await OxydeIssue.objects.filter(identifier__startswith=held).max("number") or 0,
        await OxydeIssueAlias.objects.filter(identifier__startswith=held).max("number") or 0,
    )


async def count_up_to(project_id: str, number: int) -> None:
    """Note that the project has handed out `number`. Never lowers the
    counter, whoever raised it meanwhile."""
    await OxydeProject.objects.filter(
        Q(issue_count__isnull=True) | Q(issue_count__lt=number), id=project_id,
    ).update(issue_count=number)


async def take_number(project_id: str, project_key: str) -> int:
    """Take the next number for a ticket being created, in the create's
    transaction: its writer lock is what gives two creates at once two
    numbers (CHT-2325). A create that fails gives the number back."""
    await take_writer_lock()
    number = await next_free_number(project_id, project_key)
    await count_up_to(project_id, number)
    return number
