"""A change to a ticket refused: it points at something it may not, or a
claim or close lacks something its project asks for first. They import
nothing, so any service can raise them."""
from __future__ import annotations


class CannotPointAtError(ValueError):
    """The assignee, owner, sprint, label or parent given to a ticket is
    not one it may have (``issue_pointers``). Answered as a 400 with the
    message."""


class ParentProjectChangedError(CannotPointAtError):
    """The new issue's parent was moved to another project after the
    request checked it (CHT-2128): creating it would leave a child in one
    project under a parent in another."""


class RequirementMissingError(Exception):
    """A per-project requirement refused a claim or close: the ticket
    lacks something the project says it must have first (an estimate,
    an assignee, an epic). Answered as a 400 with the message."""

    def __init__(self, message: str):
        super().__init__(message)


class EstimateRequiredError(RequirementMissingError):
    """Raised when estimate is required but missing."""


class AssigneeRequiredError(RequirementMissingError):
    """require_assignee_on_claim: an agent claimed a ticket and left it
    unassigned (CHT-1900)."""


class StartHeldError(RequirementMissingError):
    """Keeps the ticket from being started, but not from being closed."""


class LabelNotReadyError(StartHeldError):
    """never_ready_labels: a ticket with a label its project keeps out of
    the ready list was started (CHT-2150)."""


class NotChosenError(StartHeldError):
    """ready_statuses is todo, and a ticket nobody moved out of the
    backlog was started (CHT-2452)."""


class EpicRequiredError(RequirementMissingError):
    """require_epic_on_close: an agent closed a non-epic ticket that has
    no parent, and the project has no usable default epic (CHT-1900)."""
