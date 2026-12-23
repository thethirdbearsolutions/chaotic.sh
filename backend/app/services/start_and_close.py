"""What stops a ticket from starting, and what stops it from closing.

A ticket starts or closes in four ways: it is created already started or
done, an update starts it, an update closes it, or a request that waited
for somebody's answer goes through (`waiting_move`). Each asks `refuse`. A
new rule is one function here and its name in `START_RULES` or
`CLOSE_RULES`; the first rule that refuses is the one that is told. It raises
a `RequirementMissingError` with the words for whoever asked, or a
`StartHeldError` if it stops a start and never a close.

Rituals are not here. Asking about them asks people, so each way does it
after `refuse`: nobody is asked about a start or a close that could not
happen anyway (CHT-2481, CHT-2545).
"""
from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass

from app.enums import IssueStatus, IssueType, UnestimatedHandling
from app.oxyde_models.issue import OxydeIssue
from app.oxyde_models.project import OxydeProject
from app.services import claim_review, epics, ready_rules, sprint_gate
from app.services.issue_errors import AssigneeRequiredError, EpicRequiredError, EstimateRequiredError
from app.services.waiting_move import ClaimUnreviewedError


@dataclass(frozen=True, kw_only=True)
class Ticket:
    """A ticket as it will be once it has started or closed."""

    project: OxydeProject
    issue: OxydeIssue | None  # as it is now; None while it is being created
    issue_type: IssueType
    estimate: int | None
    assignee_id: str | None
    parent_id: str | None
    label_ids: Sequence[str] | None  # None: those it has now
    starter_id: str | None  # who starts it
    is_human: bool  # a person at the web app or a terminal
    # The rituals are answered and the move goes through by itself. A rule
    # that leaves such a move alone says why.
    answered: bool = False


async def refuse(new_status: IssueStatus, ticket: Ticket) -> None:
    """Raise if the ticket may not take ``new_status``, the sprint first:
    whoever asks should learn first that nothing helps until it is closed
    (CHT-1672)."""
    if new_status in (IssueStatus.IN_PROGRESS, IssueStatus.DONE, IssueStatus.CANCELED):
        await sprint_gate.refuse_if_stopped(ticket.project.id)
    rules = {IssueStatus.IN_PROGRESS: START_RULES, IssueStatus.DONE: CLOSE_RULES}.get(new_status, ())
    for rule in rules:
        await rule(ticket)


async def _ready(ticket: Ticket) -> None:
    """Whoever asks, a person included: someone has to take the label off
    (CHT-2150) or choose the ticket (CHT-2452) first."""
    if ticket.issue is None:
        await ready_rules.refuse_never_ready("This ticket", ticket.project, ticket.label_ids)
        ready_rules.refuse_not_chosen("This ticket", ticket.project, choose="file it in todo")
    else:
        label_ids = ticket.label_ids
        if label_ids is None:
            label_ids = await ready_rules.label_ids_of(ticket.issue.id)
        await ready_rules.refuse_not_ready(ticket.issue, ticket.project, ticket.starter_id, label_ids)


async def _estimated_to_start(ticket: Ticket) -> None:
    if ticket.project.require_estimate_on_claim and not ticket.is_human and ticket.estimate is None:
        raise EstimateRequiredError("Estimate is required before claiming issues in this project")


async def _assigned(ticket: Ticket) -> None:
    """Not asked of an answered move: nothing could answer it there
    (PR #462 review 2)."""
    if (
        ticket.project.require_assignee_on_claim and not ticket.is_human and not ticket.answered
        and ticket.assignee_id is None
    ):
        raise AssigneeRequiredError("An assignee is required before claiming issues in this project")


async def _claim_reviewed(ticket: Ticket) -> None:
    """Claimed ahead of its review (CHT-1379): nobody closes it until a
    person has decided, `human_rituals_required` off or not. No intent is
    opened: the approval must not close the ticket by itself."""
    undecided = await claim_review.rituals_waiting_on(ticket.issue.id) if ticket.issue else []
    if undecided:
        raise ClaimUnreviewedError(ticket.issue.identifier, rituals=undecided, issue_pk=ticket.issue.id)


def wants_epic(ticket_type: IssueType, project: OxydeProject, is_human: bool) -> bool:
    return bool(project.require_epic_on_close) and not is_human and ticket_type != IssueType.EPIC


async def _under_an_epic(ticket: Ticket) -> None:
    """CHT-1900. A ticket with no parent is filed under the default epic
    before this is asked. Not asked of an answered move: nothing could
    answer it there."""
    if (
        wants_epic(ticket.issue_type, ticket.project, ticket.is_human) and not ticket.answered
        and not await epics.has_epic_ancestor(ticket.parent_id)
    ):
        raise EpicRequiredError(
            "This project requires closed tickets to belong to an epic: set a parent "
            "epic first (or ask an admin to set the project's default epic)"
        )


async def _estimated_to_close(ticket: Ticket) -> None:
    points_to_close(ticket.issue.identifier if ticket.issue else None, ticket.estimate, ticket.project)


def points_to_close(identifier: str | None, estimate: int | None, project: OxydeProject) -> int:
    """What closing the ticket with ``estimate`` costs. Refused when it has
    none and the project wants one: here before anybody is asked, and again
    by the charge."""
    if estimate is not None:
        return estimate
    if project.unestimated_handling == UnestimatedHandling.DEFAULT_ONE_POINT:
        return 1
    raise EstimateRequiredError(
        f"{f'Issue {identifier}' if identifier else 'This issue'} must be estimated before it can be completed. "
        f"Project '{project.name}' requires estimates on completion."
    )


START_RULES = [_ready, _estimated_to_start, _assigned]
CLOSE_RULES = [_claim_reviewed, _under_an_epic, _estimated_to_close]
