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


async def follow(
    issue: OxydeIssue, *, reviewers: bool, reopened: bool = False, event: str = "updated",
    shown: list[IssueResponse] | None = None,
) -> None:
    """Call it after the change, with the ticket as it is now.
    ``reviewers``: its owner, its holder or its status is another, so other
    people may answer its reviews. ``reopened``: it was canceled, which asks
    nobody, so whoever answers is asked again, admins too. ``shown``, when
    given, gets the ticket as open pages are told it."""
    if reviewers:
        from app.services.ritual_service import RitualService  # it moves tickets, so it imports this

        try:
            await RitualService.ask_again(issue.project_id, issue_id=issue.id, of_admins=reopened)
        except Exception:
            logger.exception("Failed to ask who answers the reviews of issue=%s", issue.id)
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
