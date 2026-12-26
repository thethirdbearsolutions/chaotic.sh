"""What follows a change to a ticket once it is saved, whoever or whatever
changed it (CHT-2607): a request, a move to another project, the answer to the last ritual a start or
a close waited on, a claim that ran out or was undone, or an epic that
followed its children. The change stands whatever happens here: a failure
is logged."""
from __future__ import annotations

import logging

from app import websocket
from app.oxyde_models.issue import OxydeIssue
from app.oxyde_models.user import OxydeUser
from app.schemas.issue import IssueResponse
from app.services import issue_relations, issue_responses

logger = logging.getLogger(__name__)


async def ask_though_canceled(issue: OxydeIssue) -> None:
    """Somebody wants to start or close a canceled ticket, and it waits:
    whoever may answer what holds it is asked, which canceling had ended
    (CHT-2678). In the transaction that saves the request."""
    from app.services.ritual_service import RitualService  # it moves tickets, so it imports this

    await RitualService.ask_again(issue.project_id, issue_id=issue.id, of_admins=True)


async def ask_above(issue_id: str | None, *, above: list[tuple[str, str]] | None = None) -> None:
    """Whoever works on a ticket may no longer answer the reviews of what it
    is or was under (CHT-2653): ask whoever can. ``above`` when the ticket is
    gone and they were read before."""
    from app.services.ritual_service import RitualService  # it moves tickets, so it imports this

    for parent_id, project_id in await tickets_above(issue_id) if above is None else above:
        try:
            await RitualService.ask_again(project_id, issue_id=parent_id)
        except Exception:
            logger.exception("Failed to ask who answers the reviews of issue=%s, above another", parent_id)


async def tickets_above(issue_id: str | None = None, *, project_id: str | None = None) -> list[tuple[str, str]]:
    """Those to ask about, of a ticket or of all in a project; none when they
    can't be read."""
    from app.services import owner_review

    try:
        return await (owner_review.above(issue_id) if issue_id else owner_review.above_project(project_id))
    except Exception:
        logger.exception("Failed to read what is above issue=%s project=%s", issue_id, project_id)
        return []


async def follow(
    issue: OxydeIssue, *, reviewers: bool, reopened: bool = False, event: str = "updated",
    shown: list[IssueResponse] | None = None,
) -> None:
    """Call it after the change, with the ticket as it is now.
    ``reviewers``: its owner, its holder, its status or its parent is
    another, so other people may answer its reviews, or those above it. ``reopened``: it was canceled, which asks
    nobody, so whoever answers is asked again, admins too. ``shown``, when
    given, gets the ticket as open pages are told it."""
    if reviewers:
        from app.services.ritual_service import RitualService  # it moves tickets, so it imports this

        try:
            await RitualService.ask_again(issue.project_id, issue_id=issue.id, of_admins=reopened)
        except Exception:
            logger.exception("Failed to ask who answers the reviews of issue=%s", issue.id)
        await ask_above(issue.id)
    team_id = await issue_responses.broadcast_issue(issue, event, shown=shown)
    if team_id is None:
        return
    try:
        # Something is new in its history: a list of what happened reads that.
        await websocket.broadcast_activity_event(
            team_id, "created", {"issue_id": issue.id}, project_id=issue.project_id)
    except Exception:
        logger.exception("Failed to broadcast activity for issue=%s", issue.id)


async def link_named(issue_id: str, text: str | None, author_id: str | None) -> None:
    """Relate the ticket to those that ``text`` names (CHT-133), among the
    ones its author may see (CHT-1780)."""
    from app.auth.reach import confined_project_id

    if not text or not author_id:
        return
    try:
        author = await OxydeUser.objects.get(id=author_id)
        await issue_relations.create_cross_references(issue_id, text, project_id=confined_project_id(author))
    except Exception:
        logger.warning("Failed to create cross-references for issue %s", issue_id, exc_info=True)
