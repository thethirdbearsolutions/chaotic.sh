"""Issue service for issue management.

Uses Oxyde ORM (Phase 2 migration from SQLAlchemy).
"""
import json
import logging
import re
import random
from collections.abc import Sequence
from dataclasses import dataclass, replace
from datetime import datetime, timedelta, timezone
from enum import Enum
from oxyde import execute_raw, IntegrityError
from app.db.transactions import atomic
from oxyde.db.transaction import get_active_transaction

logger = logging.getLogger(__name__)


from app.config import get_settings
from app.utils.markdown import strip_code_spans
from app.oxyde_models.issue import (
    OxydeIssue,
    OxydeIssueComment,
    OxydeIssueCommentRecipient,
    OxydeIssueActivity,
    OxydeIssueRelation,
    OxydeIssueLabel,
    OxydeTicketLimbo,
    OxydeTicketLimboBlocker,
    OxydeBudgetTransaction,
    OxydeIssueDescriptionRevision,
)
from app.oxyde_models.label import OxydeLabel
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.ritual import OxydeRitualAttestation, OxydeRitualRejection
from app.oxyde_models.sprint import OxydeSprint
from app.enums import IssueStatus, IssueType, ActivityType, IssueRelationType
from app.enums import SprintStatus, UnestimatedHandling
from app.enums import LimboType
from app.enums import ApprovalMode, ReadyStatuses, RitualTrigger
from app.services import claim_review
from app.services.mention_handles import MentionDirectory
from app.services.ritual_service import RitualService
from app.services.sprint_service import SprintService
from app.schemas.sprint import SprintResponse
from app.schemas.issue import (
    IssueCreate,
    IssueUpdate,
    IssueCommentCreate,
    IssueCommentUpdate,
    LabelCreate,
    LabelUpdate,
    IssueRelationCreate,
)


# Type aliases for API compatibility
Issue = OxydeIssue
IssueComment = OxydeIssueComment
IssueActivity = OxydeIssueActivity
IssueRelation = OxydeIssueRelation
IssueDescriptionRevision = OxydeIssueDescriptionRevision
Label = OxydeLabel


def _issue_has_label_in(label_ids: list[str]) -> str:
    """SQL for "the issue carries one of these labels"; the caller adds
    the ids as params. No ids matches nothing."""
    if not label_ids:
        return "0"
    placeholders = ",".join("?" for _ in label_ids)
    return f"i.id IN (SELECT il.issue_id FROM issue_labels il WHERE il.label_id IN ({placeholders}))"


class SprintInArrearsError(Exception):
    """Raised when sprint is in arrears and budget-consuming operations are blocked.

    Carries which project's sprint is over budget (CHT-1270): arrears is
    keyed on the ticket's project, and a caller whose current project is
    a different one would otherwise "close the current sprint" in the
    wrong project, over and over, without ever unblocking this one.
    """

    def __init__(
        self, budget: int, points_spent: int, *,
        sprint_id: str | None = None, sprint_name: str | None = None,
        project_id: str | None = None, project_key: str | None = None,
        team_id: str | None = None,
    ):
        self.budget = budget
        self.points_spent = points_spent
        self.arrears_by = points_spent - budget
        self.sprint_id = sprint_id
        self.sprint_name = sprint_name
        self.project_id = project_id
        self.project_key = project_key
        self.team_id = team_id
        where = f" in project {project_key}" if project_key else ""
        super().__init__(
            f"Sprint is in arrears{where}. Close that project's active sprint to continue; "
            f"a spent budget ends a sprint, not a date. "
            f"(budget: {budget}, spent: {points_spent}, arrears by: {self.arrears_by})"
        )


class SprintInLimboError(Exception):
    """Raised when sprint is in limbo (pending rituals) and operations are blocked.

    Carries the pending ``OxydeRitual`` rows, so the API layer can report
    each one as the full row GET /rituals/limbo returns (approval_mode,
    artifact, attestation; CHT-1422). ``pending_rituals`` is the
    name/prompt list derived from them, for the log line.
    """

    def __init__(
        self, sprint_id: str, *,
        project_id: str | None = None, project_key: str | None = None,
        team_id: str | None = None, rituals=None, heal_failed: bool = False,
    ):
        self.sprint_id = sprint_id
        # Nothing was left to attest, but clearing the limbo failed
        # (CHT-2196 review I1): the refusal says to retry, not to attest.
        self.heal_failed = heal_failed
        self.rituals = list(rituals or [])
        self.pending_rituals = [{"name": r.name, "prompt": r.prompt} for r in self.rituals]
        # Like arrears, limbo is the refused ticket's project's, not the
        # caller's current one; say which (CHT-1270).
        self.project_id = project_id
        self.project_key = project_key
        self.team_id = team_id
        ritual_names = [r["name"] for r in self.pending_rituals]
        where = f" in project {project_key}" if project_key else ""
        super().__init__(
            limbo_heal_failed_message(where) if heal_failed else
            f"Sprint is in limbo{where}. Complete pending rituals to continue: {', '.join(ritual_names)}"
        )


def limbo_heal_failed_message(where: str) -> str:
    """The refusal when a limbo has nothing left to attest but clearing it
    failed (CHT-2196 review I1)."""
    return (
        f"Sprint is in limbo{where} with no rituals left to do, but clearing the limbo failed. "
        "Try again; if it keeps failing, an admin can run `chaotic ritual force-clear`."
    )


class TicketRitualsError(Exception):
    """Raised when a ticket has pending rituals and cannot be closed.

    Carries the pending ``OxydeRitual`` rows and (when the issue exists)
    its id so the API layer can report each ritual's approval_mode and
    attestation state (CHT-1360); ``pending_rituals`` is the derived
    name/prompt list kept for compatibility. This message is the
    service-level log line; the wire-form message, which says what is
    attestable and what only a human can do, is built by the API layer.
    """

    def __init__(
        self, issue_id: str, pending_rituals: list[dict] | None = None, rituals=None,
        issue_pk: str | None = None, answered_rejection_ids: set[str] | None = None,
    ):
        self.issue_id = issue_id
        # Rejections this very attempt answered by asking again (CHT-1606):
        # already marked superseded, but the refusal still shows them.
        self.answered_rejection_ids = set(answered_rejection_ids or ())
        self.rituals = list(rituals or [])
        self.pending_rituals = pending_rituals if pending_rituals is not None else [
            {"name": r.name, "prompt": r.prompt} for r in self.rituals
        ]
        self.issue_pk = issue_pk
        ritual_names = [r.get("name", "unknown") for r in self.pending_rituals]
        super().__init__(
            f"Ticket has pending rituals: {', '.join(ritual_names)} "
            "(see the API error detail for each one's attestation state)."
        )


class IntentInFlightError(Exception):
    """Raised when an intent (claim/close) is already open on a ticket
    by another principal. The ticket is locked under the unified
    intent+limbo model — second claimants cannot stack new intents on
    top of an existing open one.
    """

    def __init__(
        self, issue_id: str, intent_type: str, initiator_user_id: str
    ):
        self.issue_id = issue_id
        self.intent_type = intent_type
        self.initiator_user_id = initiator_user_id
        super().__init__(
            f"{intent_type} intent already in flight on ticket {issue_id} "
            f"(initiated by {initiator_user_id}). Wait for the open intent "
            "to clear or be cancelled."
        )


class ClaimRitualsError(Exception):
    """Raised when a ticket has pending claim rituals and cannot be claimed.

    Carries the pending ``OxydeRitual`` rows and (when the issue exists)
    its id so the API layer can report each ritual's approval_mode and
    attestation state (CHT-1360); ``pending_rituals`` is the derived
    name/prompt list kept for compatibility. This message is the
    service-level log line; the wire-form message, which says what is
    attestable and what only a human can do, is built by the API layer.
    ``verb`` is the refused action as that message names it.
    """

    verb = "claiming"

    def __init__(
        self, issue_id: str, pending_rituals: list[dict] | None = None, rituals=None,
        issue_pk: str | None = None, answered_rejection_ids: set[str] | None = None,
    ):
        self.issue_id = issue_id
        # Rejections this very attempt answered by asking again (CHT-1606):
        # already marked superseded, but the refusal still shows them.
        self.answered_rejection_ids = set(answered_rejection_ids or ())
        self.rituals = list(rituals or [])
        self.pending_rituals = pending_rituals if pending_rituals is not None else [
            {"name": r.name, "prompt": r.prompt} for r in self.rituals
        ]
        self.issue_pk = issue_pk
        ritual_names = [r.get("name", "unknown") for r in self.pending_rituals]
        super().__init__(
            f"Ticket has pending claim rituals: {', '.join(ritual_names)} "
            "(see the API error detail for each one's attestation state)."
        )


class UnclaimedCloseRitualsError(ClaimRitualsError):
    """A close (-> done) of a ticket that was never claimed, refused by
    its pending claim rituals (CHT-1672).

    Claim rituals used to be checked only on the -> in_progress
    transition, so moving a ticket straight from backlog/todo to done
    skipped them: a review-mode design gate could be bypassed by simply
    never claiming. Same rows and API shape as ClaimRitualsError (it
    *is* one, so every handler of that catches this too); ``verb`` lets
    the refusal say "before closing" instead of "before claiming".
    """

    verb = "closing"


class ClaimUnreviewedError(ClaimRitualsError):
    """A close (-> done) of a ticket claimed on an attestation nobody has
    approved yet (CHT-1379). Carries the rituals a person has to decide."""

    verb = "closing"


@dataclass(frozen=True)
class UndoneClaim:
    """A claim that rejecting its review undid (CHT-1379)."""

    issue: OxydeIssue  # as it is now
    holder_id: str | None  # who had it
    intents: tuple = ()  # requests on the ticket that ended with it


class RelationCycleError(Exception):
    """Creating the relation would close a BLOCKS cycle (CHT-298), or the
    BLOCKS graph is too large to check (possible pre-existing cycle)."""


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


class LabelNotReadyError(RequirementMissingError):
    """never_ready_labels: a ticket with a label its project keeps out of
    the ready list was started (CHT-2150)."""


class NotChosenError(RequirementMissingError):
    """ready_statuses is todo, and a ticket nobody moved out of the
    backlog was started (CHT-2452)."""


class EpicRequiredError(RequirementMissingError):
    """require_epic_on_close: an agent closed a non-epic ticket that has
    no parent, and the project has no usable default epic (CHT-1900)."""


_EPIC_REQUIRED_MESSAGE = (
    "This project requires closed tickets to belong to an epic: set a parent "
    "epic first (or ask an admin to set the project's default epic)"
)

# An epic's derived status as SQL over `issues` (the outer row being the
# epic), stored by name. Shared by derive_epic_status and migration 0042.
_DERIVED_EPIC_STATUS_SQL = (
    "(CASE WHEN EXISTS (SELECT 1 FROM issues c WHERE c.parent_id = issues.id "
    "AND c.status IN ('IN_PROGRESS', 'IN_REVIEW', 'DONE')) THEN 'IN_PROGRESS' "
    "WHEN EXISTS (SELECT 1 FROM issues c WHERE c.parent_id = issues.id "
    "AND c.status = 'TODO') THEN 'TODO' ELSE 'BACKLOG' END)"
)

# Same bound as _validate_parent's ancestor walk in api/issues.py.
_PARENT_WALK_LIMIT = 1000

# Statuses after which a ticket is closed (done or abandoned).
CLOSED_STATUSES = frozenset({IssueStatus.DONE, IssueStatus.CANCELED})

# The reason an INTENT_CANCELED row gives when its ticket was canceled
# (CHT-2193); the feeds show it after "Canceled the pending close".
TICKET_CANCELED_REASON = "ticket canceled"
# SQL: nothing has happened to issue ``i``'s status or assignee since a
# lapsed lease released it.
_LEASE_LAPSED = """(
    SELECT a.activity_type FROM issue_activities a
    WHERE a.issue_id = i.id
      AND a.activity_type IN ('LEASE_EXPIRED', 'STATUS_CHANGED', 'ASSIGNED', 'UNASSIGNED')
    ORDER BY a.created_at DESC LIMIT 1
) = 'LEASE_EXPIRED'"""

# SQL, of a lapsed ticket ``i``: its holder had claimed it. What put it in
# progress and in their hands was their own doing; someone else assigning
# and starting it for them (CHT-2011) is an assignment, whatever its lease did.
_HOLDER_CLAIMED = """i.assignee_id = (
    SELECT b.user_id FROM issue_activities b
    WHERE b.issue_id = i.id
      AND b.activity_type IN ('CREATED', 'STATUS_CHANGED', 'ASSIGNED', 'UNASSIGNED')
    ORDER BY b.created_at DESC LIMIT 1
)"""

NEVER_READY_REASON = "a label keeps it from being started"  # CHT-2150
NOT_CHOSEN_REASON = "nobody has chosen it from the backlog"  # CHT-2452
CLAIM_UNREVIEWED_REASON = "its claim is still waiting for review"  # CHT-1379
CLAIM_REJECTED_REASON = "its claim was rejected"  # CHT-1379
# Why the last ritual's answer did not move the ticket (CHT-2425).
ARREARS_REASON = "the sprint is over its budget"
LIMBO_REASON = "the sprint is waiting on its rituals"
TAKEN_REASON = "someone else has it"
CHANGED_REASON = "it changed at the same moment"
MOVE_FAILED_REASON = "something went wrong on the server"


def _why_not_moved(exc: Exception) -> tuple[str | None, str | None]:
    """A refused move as the short reason its activity row keeps and the
    sentence for whoever answered. (None, None) for anything that is not a
    refusal."""
    if isinstance(exc, SprintInArrearsError):
        return ARREARS_REASON, str(exc)
    if isinstance(exc, SprintInLimboError):
        return LIMBO_REASON, str(exc)
    if isinstance(exc, RequirementMissingError):
        said = str(exc).rstrip(".")
        return said, f"{said}."
    reason = None
    if isinstance(exc, ClaimUnreviewedError):
        reason = CLAIM_UNREVIEWED_REASON
    elif isinstance(exc, ClaimUndoneError):
        reason = CLAIM_REJECTED_REASON
    elif isinstance(exc, IssueAlreadyClaimedError):
        reason = TAKEN_REASON
    elif isinstance(exc, (AssigneeChangedError, ParentProjectChangedError)):
        reason = CHANGED_REASON
    return reason, _as_sentence(reason) if reason else None


def _as_sentence(reason: str) -> str:
    return f"{reason[0].upper()}{reason[1:]}."


class ParentProjectChangedError(Exception):
    """The new issue's parent was moved to another project after the
    request checked it (CHT-2128): creating it would leave a child in one
    project under a parent in another."""


class IssueAlreadyClaimedError(Exception):
    """Raised when a self-claim loses to another claimant (CHT-1246,
    PR #217 review finding 1).

    Two paths raise this:
    * fast-path -- the issue is already held under a valid (unexpired)
      lease by someone else at read time;
    * CAS -- the conditional assignee UPDATE matched zero rows because
      another claimant won the race between our read and our write.
    """

    def __init__(self, issue_id: str, identifier: str, assignee_id: str | None):
        self.issue_id = issue_id
        self.identifier = identifier
        self.assignee_id = assignee_id
        holder = assignee_id or "another claimant"
        super().__init__(
            f"Issue {identifier} is already claimed by {holder}."
        )


class AssigneeChangedError(Exception):
    """Raised when an update that writes ``assignee_id`` loses a race
    (CHT-1832): another request changed the assignee between this one's
    read of the issue and its write, so the conditional assignee UPDATE
    matched zero rows.

    Without it, the assignee validation and the "existing assignee
    re-sent unchanged" exemption in the API both judged a value that was
    no longer current, and an unconditional write could put back an
    assignee another request had just changed or removed (a stale client
    re-sending the whole row). The caller re-reads and retries.
    """

    def __init__(self, issue_id: str, identifier: str, assignee_id: str | None):
        self.issue_id = issue_id
        self.identifier = identifier
        self.assignee_id = assignee_id
        super().__init__(
            f"The assignee of {identifier} changed while this update was "
            "being applied; reload the issue and try again."
        )


class ClaimUndoneError(AssigneeChangedError):
    """The same lost race, against the rejection of the review the ticket
    was claimed ahead of (CHT-1379)."""

    def __init__(self, issue_id: str, identifier: str, assignee_id: str | None):
        super().__init__(issue_id, identifier, assignee_id)
        self.args = (
            f"The review {identifier} was claimed ahead of was rejected while this update was being "
            "applied, which undid the claim. Read why, attest again, then claim it again.",
        )


async def _claim_was_undone(issue) -> bool:
    """Whether ``issue``, read while claimed, has since had its claim
    undone. For use inside the transaction that acts on it."""
    if issue.claimed_at is None:
        return False
    now = await OxydeIssue.objects.get_or_none(id=issue.id)
    return now is not None and now.claimed_at is None


# Semantic ordering maps for Python-side sorting
# Keys include both enum names (DB storage) and values (API/Pydantic) for robustness
_PRIORITY_ORDER = {
    "URGENT": 0, "urgent": 0, "HIGH": 1, "high": 1, "MEDIUM": 2, "medium": 2,
    "LOW": 3, "low": 3, "NO_PRIORITY": 4, "no_priority": 4,
}
_STATUS_ORDER = {
    "IN_PROGRESS": 0, "in_progress": 0, "IN_REVIEW": 1, "in_review": 1,
    "TODO": 2, "todo": 2, "BACKLOG": 3, "backlog": 3,
    "DONE": 4, "done": 4, "CANCELED": 5, "canceled": 5,
}

# Fields that can be sorted in SQL (simple column references only)
_SORT_SQL_FIELDS = {
    "created": "i.created_at",
    "updated": "i.updated_at",
    "title": "i.title",
    "estimate": "i.estimate",
}

def _get_order(order_map, value):
    """Get sort order for a value, handling enum members and raw strings."""
    # Try direct lookup first
    result = order_map.get(value)
    if result is not None:
        return result
    # Try .name for enum members, .value for enum values
    for attr in ('name', 'value'):
        if hasattr(value, attr):
            result = order_map.get(getattr(value, attr))
            if result is not None:
                return result
    return 99

# Fields that require Python-side sorting (semantic ordering)
_SORT_PYTHON_KEYS = {
    "priority": lambda i: (_get_order(_PRIORITY_ORDER, i.priority), i.created_at),
    "status": lambda i: (_get_order(_STATUS_ORDER, i.status), i.created_at),
}


def _without_status_conditions(ritual):
    """`ritual` with its `status__*` conditions dropped, for evaluating
    a create (see IssueService._claim_rituals_for_new_issue). Conditions
    that do not parse are left as they are, so evaluation still refuses
    to match them."""
    from types import SimpleNamespace

    try:
        conditions = json.loads(ritual.conditions) if ritual.conditions else None
    except (TypeError, ValueError):
        return ritual
    if not isinstance(conditions, dict):
        return ritual
    kept = {k: v for k, v in conditions.items() if not k.startswith("status__")}
    return SimpleNamespace(conditions=json.dumps(kept))


async def _warn_if_no_active_sprint(project_id: str, consequence: str) -> None:
    """A project that has sprints but none ACTIVE is broken (a rotation
    that did not finish, CHT-1721): the arrears gate passes, and the next
    close opens a new sprint to be charged to (CHT-2348). This only makes it
    loud. A project that has never had a sprint stays quiet."""
    if await OxydeSprint.objects.filter(project_id=project_id).exists():
        logger.warning(
            "Project %s has sprints but no active one: %s (CHT-1721)",
            project_id, consequence,
        )


def activity_value(value) -> str | None:
    """The string an activity row records for a field's old or new value.

    An enum member is recorded as its ``.value`` (``"high"``), the wire
    form every client parses, never its ``.name`` or ``str(member)``:
    ``old_value`` / ``new_value`` are plain ``str`` columns, returned to
    clients as stored (CHT-1347). Anything else is ``str()``-ed; None
    and "" are recorded as None, and 0 as "0" (an estimate set to 0 is
    not a cleared one).
    """
    if isinstance(value, Enum):
        return value.value
    if value is None or value == "":
        return None
    return str(value)


def identifier_lookup_sql(scope_clause: str) -> str:
    """The statement behind ``IssueService.find_id_by_identifier_in_scope``:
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


#: How many earlier versions of a description say who it told already.
EARLIER_DESCRIPTIONS = 100


@dataclass(frozen=True)
class _Mentions:
    """Who may be @mentioned in a description, and by whom."""

    author: object
    directory: MentionDirectory
    #: An edit's earlier descriptions, newest first: the last one, then
    #: the @handles of the others.
    before: Sequence[str | None] = ()
    #: The newest revision among them.
    seen: int = 0


class IssueService:
    """Service for issue operations."""

    def __init__(self, db=None):
        # db parameter kept for ritual_service interop during migration.
        self.db = db

    async def _check_sprint_limbo(self, project_id: str) -> None:
        """Check if project has a sprint in limbo and raise error if so.

        A limbo with nothing left to attest heals here as it does on any
        read of the limbo status (`RitualService.check_limbo`, CHT-1278),
        so a claim or close is never refused with an empty ritual list
        that only a status read would clear (CHT-2196).
        """
        limbo_sprint = await OxydeSprint.objects.filter(
            project_id=project_id, limbo=True,
        ).first()
        if not limbo_sprint:
            return

        # check_limbo reads the limbo row again itself: it may have healed
        # since the read above.
        ritual_service = RitualService()
        in_limbo, limbo_sprint, pending_rituals = await ritual_service.check_limbo(project_id)
        if not in_limbo:
            return
        heal_failed = False
        if not pending_rituals:
            # The heal failed. Another request may have rotated the sprint
            # meanwhile (review I2): refuse only if the limbo is still there.
            limbo_sprint = await OxydeSprint.objects.filter(project_id=project_id, limbo=True).first()
            if limbo_sprint is None:
                return
            heal_failed = True
        project = await OxydeProject.objects.get_or_none(id=project_id)
        raise SprintInLimboError(
            limbo_sprint.id, rituals=pending_rituals,
            project_id=project_id, project_key=project.key if project else None,
            team_id=project.team_id if project else None, heal_failed=heal_failed,
        )

    async def _check_sprint_arrears(self, project_id: str) -> None:
        """Check if the current sprint is in arrears and raise error if so."""
        current_sprint = await OxydeSprint.objects.filter(
            project_id=project_id, status=SprintStatus.ACTIVE,
        ).first()
        if not current_sprint:
            await _warn_if_no_active_sprint(project_id, "the arrears gate is off")
            return

        if current_sprint.budget is not None and current_sprint.points_spent > current_sprint.budget:
            project = await OxydeProject.objects.get_or_none(id=project_id)
            raise SprintInArrearsError(
                current_sprint.budget, current_sprint.points_spent,
                sprint_id=current_sprint.id, sprint_name=current_sprint.name,
                project_id=project_id, project_key=project.key if project else None,
                team_id=project.team_id if project else None,
            )

    async def intent_is_stale(self, intent: "OxydeTicketLimbo") -> bool:
        """Whether an open intent has outlived its TTL and can be taken
        over by a different principal (CHT-1326).

        Every open intent's initiating request failed by construction —
        `_open_intent_with_limbo` only creates the row when the
        transition is blocked, then raises. If the initiator then walked
        away, the intent is abandoned and must not exclude other
        principals forever. `requested_at` doubles as the freshness
        stamp: same-principal re-attempts and blocker progress both bump
        it (the lock is a renewable lease — PR #261 review finding 2),
        so the TTL only expires intents with no initiator activity at
        all. Exceptions:

        * TTL disabled (`intent_ttl_minutes <= 0`) — never stale.
        * Unresolved GATE blockers — the intent is actionable by a
          human in the admin inbox and may legitimately wait days for
          approval; it stays exclusive until force-cleared or approved.
        * Unresolved blockers whose ritual is already attested and
          awaiting REVIEW approval — the initiator DID come back and
          attest; the wait is the admin's, not theirs (PR #261 review
          finding 1). Same human-loop reasoning as GATE.
        """
        from app.oxyde_models.ritual import OxydeRitual, OxydeRitualAttestation

        ttl_minutes = get_settings().intent_ttl_minutes
        if ttl_minutes <= 0:
            return False

        requested_at = intent.requested_at
        if requested_at is None:
            # Not creatable via the ORM today (requested_at has a default),
            # but reachable via manual inserts or a future migration bug.
            # Fail closed: an undatable intent keeps its exclusivity rather
            # than being stealable forever (PR #261 review finding 2).
            return False
        if requested_at.tzinfo is None:
            requested_at = requested_at.replace(tzinfo=timezone.utc)
        age = datetime.now(timezone.utc) - requested_at
        if age < timedelta(minutes=ttl_minutes):
            return False

        unresolved = await OxydeTicketLimboBlocker.objects.filter(
            limbo_id=intent.id, resolved_at=None,
        ).all()
        if unresolved:
            ritual_ids = list({b.ritual_id for b in unresolved})
            rituals = await OxydeRitual.objects.filter(id__in=ritual_ids).all()
            if any(r.approval_mode == ApprovalMode.GATE for r in rituals):
                return False
            # Attested-but-unapproved (REVIEW pending) pins the intent
            # too: that blocker is waiting on an admin, not the
            # initiator.
            attestations = await OxydeRitualAttestation.objects.filter(
                ritual_id__in=ritual_ids, issue_id=intent.issue_id,
            ).all()
            if any(a.approved_at is None for a in attestations):
                return False
        return True

    async def _touch_intent(self, intent: "OxydeTicketLimbo") -> None:
        """Renew an open intent's freshness stamp (PR #261 review
        finding 2). Called on same-principal re-attempts so an actively
        working initiator never loses their intent to the TTL. Runs in
        the caller's transaction."""
        intent.requested_at = datetime.now(timezone.utc)
        await intent.save(update_fields={"requested_at"})

    async def _cancel_intent(
        self, intent: "OxydeTicketLimbo", canceled_by_id: str | None,
        reason: str | None = None,
    ) -> None:
        """Cancel an open intent: scrub its outstanding blockers,
        stamp the parent cleared, and record INTENT_CANCELED activity.
        Same scrub *state* semantics as the admin force-clear endpoint
        (blockers resolved + intent cleared, all-or-nothing in the
        caller's transaction); two deliberate differences (PR #261
        review findings 3 and 4):

        * the activity write is guarded so a failed audit row can never
          fail the takeover itself (state transactional, observability
          best-effort);
        * scrubbed blockers keep `resolved_by_id` NULL — the taker
          never satisfied those rituals, and force-clear's convention
          of stamping the actor is reserved for admins. The parent's
          `cleared_by_id` identifies the taker.

        Runs inside the caller's `atomic()` — the matching WebSocket
        broadcast must be emitted by the caller AFTER commit.
        """
        now = datetime.now(timezone.utc)
        blockers = await OxydeTicketLimboBlocker.objects.filter(
            limbo_id=intent.id, resolved_at=None,
        ).all()
        for blocker in blockers:
            blocker.resolved_at = now
            blocker.resolved_by_id = None
            await blocker.save(update_fields={"resolved_at", "resolved_by_id"})
        intent.cleared_at = now
        intent.cleared_by_id = canceled_by_id
        await intent.save(update_fields={"cleared_at", "cleared_by_id"})
        limbo_type_value = intent.limbo_type.value
        try:
            await OxydeIssueActivity.objects.create(
                issue_id=intent.issue_id,
                user_id=canceled_by_id,
                activity_type=ActivityType.INTENT_CANCELED,
                # old_value carries the displaced initiator so a
                # `chaotic await` consumer (or the feed) can tell WHOSE
                # intent was canceled (PR #261 review finding 3).
                old_value=intent.requested_by_id,
                new_value=limbo_type_value,
                # Why it ended, when not a takeover (CHT-2193): the feeds
                # show it after "Canceled the pending close".
                field_name=reason,
            )
        except Exception:
            logger.exception(
                "Failed to write INTENT_CANCELED activity for issue=%s",
                intent.issue_id,
            )

    async def _enforce_exclusive_intent_lock(
        self, issue_id: str, limbo_type: "LimboType", requesting_user_id: str,
        allow_takeover: bool = True,
    ) -> "tuple[OxydeTicketLimbo | None, OxydeTicketLimbo | None]":
        """Check whether an open intent of this type exists on the
        ticket. Returns `(owned_lock, canceled_stale_intent)`:

        * `(intent, None)` — the requester owns the existing intent (so
          they can be told to attest, same as before).
        * `(None, None)` — no open intent.
        * `(None, intent)` — a DIFFERENT principal's intent was stale
          (see `intent_is_stale`) and has been canceled in-transaction
          (CHT-1326); the caller may open a fresh intent and must
          broadcast INTENT_CANCELED after commit.

        `allow_takeover=False` makes the check side-effect-free (no
        cancel can occur) — used by the IntegrityError re-check, where
        a takeover is unreachable anyway (the racing intent is seconds
        old) and any cancel would be silently rolled back unbroadcast
        (PR #261 review finding 5).

        Raises IntentInFlightError if a different principal owns a
        still-live intent.
        """
        existing = await OxydeTicketLimbo.objects.filter(
            issue_id=issue_id,
            limbo_type=limbo_type,
            cleared_at=None,
        ).all()
        if not existing:
            return None, None
        # All open rows of a given (issue, type) belong to one intent.
        # The requested_by_id of any row identifies the initiator.
        intent = existing[0]
        initiator = intent.requested_by_id
        if initiator == requesting_user_id:
            return intent, None
        # Another principal owns the intent. A live intent stays an
        # exclusive lock; a stale one (abandoned after its initiating
        # request failed — the CHT-1326 stranding trap) is canceled so
        # the new principal can proceed.
        if not allow_takeover or not await self.intent_is_stale(intent):
            raise IntentInFlightError(
                issue_id=issue_id,
                # The wire form, like every other enum field (CHT-1353):
                # clients used to receive "CLOSE" here and "close" everywhere else.
                intent_type=limbo_type.value,
                initiator_user_id=initiator,
            )
        await self._cancel_intent(intent, requesting_user_id)
        return None, intent

    async def _open_intent_with_limbo(
        self,
        issue,
        user_id: str,
        is_human_request: bool,
        limbo_type: "LimboType",
        error_class: type,
    ) -> None:
        """Generalized intent-open under the unified intent+limbo model:
        returns when nothing is pending, else opens the intent and raises
        `error_class`.

        Wraps the open in a transaction so concurrent claimants
        serialize: the partial UNIQUE on `ticket_limbo(issue_id,
        limbo_type) WHERE cleared_at IS NULL` plus `BEGIN IMMEDIATE`
        (SQLite) means the second writer to commit gets an
        IntegrityError, then re-checks the lock and raises
        IntentInFlightError. This is the race-safe counterpart to the
        select-then-act check in `_enforce_exclusive_intent_lock`,
        which is sufficient for sequential calls.

        For each pending ritual, inserts a child blocker row pointing
        at the parent intent. INTENT_OPENED activity + broadcast fires
        once per intent (not per blocker).
        """
        async def read_pending() -> list:
            read = (
                RitualService().get_pending_claim_rituals if limbo_type == LimboType.CLAIM
                else RitualService().get_pending_ticket_rituals
            )
            return await read(issue.project_id, issue.id)

        if not await read_pending():
            return

        # Capture whether we should broadcast INTENT_OPENED after the
        # transaction commits. Broadcasts must NOT be emitted inside
        # `atomic()` because subscribers would see events for state
        # that hasn't yet committed (or never commits on rollback).
        broadcast_intent_opened = False

        # Rituals that got a genuinely NEW blocker row in this call (as
        # opposed to a repeat/idempotent re-raise against an
        # already-blocked intent) -- these are the ones that just became
        # "pending for a human", so the admins are asked (CHT-1250).
        newly_blocked_rituals: list = []

        # A stale intent canceled during the takeover path (CHT-1326):
        # its INTENT_CANCELED broadcast is deferred until after commit.
        canceled_stale_intent = None

        # Serialised by atomic(), which is SQLite's writer from its start
        # (app.db.write_queue, CHT-1411): of two callers here, the second
        # reads what the first committed.
        async with atomic():
            if await _claim_was_undone(issue):
                # Else the request would outlive the claim it rests on.
                raise ClaimUndoneError(issue.id, issue.identifier, None)
            # Asked again now that nothing else can write: the last ritual
            # may have been attested while this waited its turn, and an
            # intent blocked on it would wait for ever (CHT-2391).
            pending_rituals = await read_pending()
            if not pending_rituals:
                return

            existing_lock, canceled_stale_intent = await self._enforce_exclusive_intent_lock(
                issue.id, limbo_type, user_id,
            )

            if existing_lock is None:
                try:
                    intent = await OxydeTicketLimbo.objects.create(
                        issue_id=issue.id,
                        limbo_type=limbo_type,
                        requested_by_id=user_id,
                    )
                except IntegrityError:
                    # Lost the race. Re-check who owns the intent and
                    # raise IntentInFlightError if it's a different
                    # principal — the canonical "second claimant"
                    # outcome. If it's us (idempotent re-issue), fall
                    # through to the normal blocked path. Takeover is
                    # disabled for this re-check: the racer's intent was
                    # created moments ago (never past the TTL), and a
                    # cancel here would roll back unbroadcast with the
                    # error raised below (PR #261 review findings 4/5).
                    intent, _ = await self._enforce_exclusive_intent_lock(
                        issue.id, limbo_type, user_id, allow_takeover=False,
                    )
                    if intent is None:
                        # Race resolved by the other writer clearing
                        # the intent before we re-checked. Treat as no
                        # active intent; nothing more to do here.
                        raise error_class(issue.identifier, rituals=pending_rituals, issue_pk=issue.id)
                else:
                    for ritual in pending_rituals:
                        await OxydeTicketLimboBlocker.objects.create(
                            limbo_id=intent.id,
                            ritual_id=ritual.id,
                        )
                        newly_blocked_rituals.append(ritual)
                    await self._record_intent_activity(
                        issue, user_id, limbo_type, ActivityType.INTENT_OPENED,
                    )
                    broadcast_intent_opened = True
            else:
                # Same principal re-attempting. Pending rituals may
                # have grown since the original attempt (admin added a
                # new TICKET_CLAIM ritual to the project) — in which
                # case those new rituals must show up as blockers
                # under the existing intent, otherwise auto-transition
                # would fire past them. INSERT OR IGNORE is idempotent
                # against the UNIQUE(limbo_id, ritual_id).
                intent = existing_lock
                # Renew the lease: an initiator actively re-attempting
                # must never lose their intent to the stale-intent TTL
                # (PR #261 review finding 2).
                await self._touch_intent(intent)
                existing_blocker_rituals = {
                    b.ritual_id for b in await OxydeTicketLimboBlocker.objects.filter(
                        limbo_id=intent.id,
                    ).all()
                }
                for ritual in pending_rituals:
                    if ritual.id in existing_blocker_rituals:
                        continue
                    try:
                        await OxydeTicketLimboBlocker.objects.create(
                            limbo_id=intent.id,
                            ritual_id=ritual.id,
                        )
                        newly_blocked_rituals.append(ritual)
                    except IntegrityError:
                        pass
                # Don't re-emit INTENT_OPENED on a same-principal
                # re-issue — only the initial open is the canonical
                # event.

            # The request and the entries that ask the admins are saved
            # together (CHT-2427): a request nobody was told of would
            # answer "waiting for a human" for ever, and asking again
            # adds no blocker, so it would tell nobody either.
            gate_rituals = [r for r in newly_blocked_rituals if r.approval_mode == ApprovalMode.GATE]
            again, answered_rejection_ids = await self._rejected_gates_asked_again(
                issue, pending_rituals, gate_rituals,
            )
            if gate_rituals or again:
                await self._notify_gate_pending(issue, user_id, [*gate_rituals, *again])

        # Atomic block exited successfully — safe to broadcast.
        if canceled_stale_intent is not None:
            await self._broadcast_intent_event(
                issue, user_id, limbo_type, ActivityType.INTENT_CANCELED,
                extra={
                    "intent_initiator_id": canceled_stale_intent.requested_by_id,
                },
            )
        if broadcast_intent_opened:
            await self._broadcast_intent_event(
                issue, user_id, limbo_type, ActivityType.INTENT_OPENED,
            )

        raise error_class(
            issue.identifier, rituals=pending_rituals, issue_pk=issue.id,
            answered_rejection_ids=answered_rejection_ids,
        )

    async def _rejected_gates_asked_again(
        self, issue, pending_rituals: list, already: list,
    ) -> tuple[list, set[str]]:
        """GATE rituals a human rejected that the requester is now asking
        for again (CHT-1606), and the ids of the rejections this attempt
        answers.

        A reject keeps the request's blocker open under the same intent,
        so asking again adds no new blocker and would notify nobody: the
        approvers' entries were resolved by the reject. The rituals
        returned are the ones to notify about again. Every rejection of
        a gate being notified about here (newly blocked or asked again) is
        marked answered, so the next attempt does not re-notify; its id is
        returned so the refusal for *this* attempt still shows the reason
        (PR #353 review finding 1).

        One query for the issue's outstanding rejections, then one update
        per gate that has one; nothing else when nothing was rejected.
        """
        outstanding = await OxydeRitualRejection.objects.filter(
            issue_id=issue.id, superseded_at=None,
        ).all()
        if not outstanding:
            return [], set()
        rejected_ritual_ids = {r.ritual_id for r in outstanding}
        already_ids = {r.id for r in already}
        again = [
            r for r in pending_rituals
            if r.approval_mode == ApprovalMode.GATE
            and r.id not in already_ids
            and r.id in rejected_ritual_ids
        ]
        answered_ritual_ids = {r.id for r in [*already, *again]} & rejected_ritual_ids
        ritual_service = RitualService()
        for ritual_id in answered_ritual_ids:
            await ritual_service.supersede_rejections(ritual_id, issue.id)
        return again, {r.id for r in outstanding if r.ritual_id in answered_ritual_ids}

    async def _notify_gate_pending(self, issue, requester_id: str, gate_rituals: list) -> None:
        """CHT-1250/CHT-1251: a GATE ritual just became blocking on
        `issue`. Fan an inbox entry + email out to every team admin, one
        per newly-blocked ritual, in the request's transaction. The
        email, the push and the live event wait for its commit.
        """
        from app.services.inbox_service import InboxService
        from app.services.user_service import UserService

        project = await OxydeProject.objects.get_or_none(id=issue.project_id)
        if project is None:
            return
        requester = await UserService().get_by_id(requester_id) if requester_id else None
        requester_name = requester.name if requester else "Someone"

        inbox_service = InboxService()
        for ritual in gate_rituals:
            await inbox_service.notify_gate_pending(
                ritual=ritual, issue=issue, project=project,
                requested_by_name=requester_name, requested_by_id=requester_id,
            )

    async def end_held_intent(self, issue, intent: "OxydeTicketLimbo", new_status: IssueStatus, user_id: str) -> None:
        """Record the end of an intent whose last ritual was attested in
        the request that also moves the ticket (CHT-1472): cleared when
        ``new_status`` is what it asked for, else canceled. Closing a
        ticket nobody claimed asks for its claim too. Its row is stamped."""
        asked = {LimboType.CLAIM: (IssueStatus.IN_PROGRESS, IssueStatus.DONE), LimboType.CLOSE: (IssueStatus.DONE,)}
        met = intent.requested_by_id == user_id and new_status in asked[intent.limbo_type]
        await self._emit_intent_event(
            issue, user_id, intent.limbo_type,
            ActivityType.INTENT_CLEARED if met else ActivityType.INTENT_CANCELED,
            displaced_id=None if met else intent.requested_by_id,
        )

    async def claim_assigns(self, issue, requester_id: str) -> bool:
        """Whether a cleared claim gives ``requester_id`` the ticket:
        nobody else holds it, and they may work on it."""
        lapsed_claim = issue.claimed_at is not None and issue.status != IssueStatus.IN_PROGRESS
        return (issue.assignee_id in (None, requester_id) or lapsed_claim) \
            and await self._can_hold(requester_id, issue.project_id)

    async def _record_intent_activity(
        self, issue, user_id: str, limbo_type: "LimboType",
        activity_type: "ActivityType", displaced_id: str | None = None,
    ) -> None:
        """Write the OxydeIssueActivity row for an intent event. This
        is the transactional half of intent observability — safe to
        call from inside `async with atomic():` because everything
        here is part of the surrounding transaction.

        The intent type goes in `new_value` rather than `field_name`:
        `field_name` is by convention an issue column name (status,
        priority, sprint_id), and downstream consumers filter/group on
        that. Putting "claim"/"close" there would pollute those buckets.
        One exception: an INTENT_CANCELED row carries its reason
        ("ticket canceled", "ritual 'x' deleted") in `field_name`
        (CHT-2193); the web feed and `chaotic activity` read it so.
        """
        try:
            await OxydeIssueActivity.objects.create(
                issue_id=issue.id,
                user_id=user_id,
                activity_type=activity_type,
                old_value=displaced_id,  # whose it was, as in _cancel_intent
                new_value=limbo_type.value,
            )
        except Exception:
            logger.exception(
                "Failed to write %s activity for issue=%s",
                activity_type.value, issue.id,
            )

    async def _broadcast_intent_event(
        self, issue, user_id: str, limbo_type: "LimboType",
        activity_type: "ActivityType", extra: dict | None = None,
    ) -> None:
        """Fire the WebSocket broadcast for an intent event. This is
        the non-transactional half — must run AFTER any surrounding
        `atomic()` block commits, otherwise subscribers receive
        events for state that hasn't been persisted (and may never be
        persisted if the transaction rolls back).

        `extra` merges additional payload keys (e.g. the displaced
        `intent_initiator_id` on a takeover INTENT_CANCELED, for parity
        with the admin force-clear broadcast — PR #261 review finding 3).
        """
        try:
            from app.websocket import broadcast_activity_event
            project = await OxydeProject.objects.get_or_none(id=issue.project_id)
            if project is not None:
                payload = {
                    "issue_id": issue.id,
                    "issue_identifier": issue.identifier,
                    "limbo_type": limbo_type.value,
                    "user_id": user_id,
                }
                if extra:
                    payload.update(extra)
                await broadcast_activity_event(
                    project.team_id,
                    activity_type.value,
                    payload,
                    project_id=project.id,
                )
        except Exception:
            logger.exception(
                "Failed to broadcast %s for issue=%s",
                activity_type.value, issue.id,
            )

    async def _emit_intent_event(
        self, issue, user_id: str, limbo_type: "LimboType",
        activity_type: "ActivityType", displaced_id: str | None = None,
    ) -> None:
        """Convenience wrapper for callers NOT in a transaction.
        Writes activity + broadcasts. Inside-atomic call sites should
        use `_record_intent_activity` and call `_broadcast_intent_event`
        after the transaction commits.
        """
        await self._record_intent_activity(issue, user_id, limbo_type, activity_type, displaced_id)
        await self._broadcast_intent_event(issue, user_id, limbo_type, activity_type)

    async def _check_ticket_rituals(
        self, issue, user_id: str, is_human_request: bool = False
    ) -> bool:
        """Check if ticket has pending rituals; open intent + limbo + raise.
        Returns whether the gate was consulted at all: False when a human
        bypasses it (`human_rituals_required` off)."""
        if is_human_request:
            project = await OxydeProject.objects.get_or_none(id=issue.project_id)
            if project and not project.human_rituals_required:
                return False

        await self._open_intent_with_limbo(
            issue, user_id, is_human_request,
            LimboType.CLOSE, TicketRitualsError,
        )
        return True

    async def _check_claim_rituals(
        self, issue, user_id: str, is_human_request: bool = False,
        error_class: type = None, claim_on: list | None = None,
    ) -> bool:
        """Check if ticket has pending claim rituals; open intent + limbo + raise.
        Returns whether the gate was consulted, as `_check_ticket_rituals`.

        A claim passes `claim_on`, a list: when every pending ritual is
        attested and lets the ticket be claimed ahead of its approval
        (CHT-1379), nothing is raised and the attestations to mark are
        added to it. A close never passes it: closing needs the approval.

        `error_class` is ClaimRitualsError for a claim, and
        UnclaimedCloseRitualsError when a close of a never-claimed ticket
        is what the claim rituals gate (CHT-1672)."""
        if is_human_request:
            project = await OxydeProject.objects.get_or_none(id=issue.project_id)
            if project and not project.human_rituals_required:
                return False

        if claim_on is not None:
            ritual_service = RitualService()
            pending_rituals = await ritual_service.get_pending_claim_rituals(
                issue.project_id, issue.id
            )
            attestations = await ritual_service.attestations_to_claim_on(pending_rituals, issue.id)
            if attestations:
                claim_on.extend(attestations)
                return True

        await self._open_intent_with_limbo(
            issue, user_id, is_human_request,
            LimboType.CLAIM, error_class or ClaimRitualsError,
        )
        return True

    async def _claim_ahead_of_review(self, issue, user_id: str | None, attestations: list):
        """Mark the attestations a claim goes ahead on (CHT-1379), inside
        its transaction. Refuses it when one was rejected meanwhile, or
        when someone else has asked for the ticket (the same lock a
        refused claim takes). Returns the intents it ended, each with how
        (INTENT_CANCELED for someone else's abandoned one, INTENT_CLEARED
        for the claimer's own), for the caller to broadcast after commit."""
        ritual_service = RitualService()
        _, stale = await self._enforce_exclusive_intent_lock(issue.id, LimboType.CLAIM, user_id)
        if not await ritual_service.mark_claimed_unapproved(attestations):
            raise ClaimRitualsError(
                issue.identifier, issue_pk=issue.id,
                rituals=[r for a in attestations if (r := await ritual_service.get_by_id(a.ritual_id))],
            )
        # What an earlier, refused try by the same claimer left open has
        # got what it asked for. Left open, the approval would claim the
        # ticket again, wherever it is by then.
        ended = [(stale, ActivityType.INTENT_CANCELED)] if stale is not None else []
        now = datetime.now(timezone.utc)
        for intent in await OxydeTicketLimbo.objects.filter(
            issue_id=issue.id, limbo_type=LimboType.CLAIM, cleared_at=None,
        ).all():
            await OxydeTicketLimboBlocker.objects.filter(
                limbo_id=intent.id, resolved_at=None,
            ).update(resolved_at=now)
            intent.cleared_at, intent.cleared_by_id = now, user_id
            await intent.save(update_fields={"cleared_at", "cleared_by_id"})
            await self._record_intent_activity(issue, user_id, LimboType.CLAIM, ActivityType.INTENT_CLEARED)
            ended.append((intent, ActivityType.INTENT_CLEARED))
        return ended

    @staticmethod
    async def _held_when_work_stopped(issue) -> str | None:
        """Who had ``issue`` when it last left in_progress or in_review
        (CHT-2432): its assignee now, taken back through each assignment
        since. Not always who claimed it: a ticket can be handed over
        while the work goes on. When several rows in a row say it stopped
        (a write that raced the lapse adds one), the first of them did."""
        under_way = {activity_value(IssueStatus.IN_PROGRESS), activity_value(IssueStatus.IN_REVIEW)}
        held_by = stopped_with = issue.assignee_id
        for row in await execute_raw(
            "SELECT activity_type, user_id, old_value, new_value FROM issue_activities WHERE issue_id = ? "
            "AND activity_type IN ('LEASE_EXPIRED', 'STATUS_CHANGED', 'ASSIGNED', 'UNASSIGNED') "
            "ORDER BY created_at DESC, rowid DESC",
            [issue.id],
        ):
            if row["activity_type"] == "LEASE_EXPIRED":
                stopped_with = row["user_id"]
            elif row["activity_type"] != "STATUS_CHANGED":
                held_by = row["old_value"]
            elif row["new_value"] in under_way:
                break
            elif row["old_value"] in under_way:
                stopped_with = held_by
        return stopped_with

    async def undo_claim(self, issue_id: str, actor_id: str) -> UndoneClaim | None:
        """Undo a claim whose review was rejected (CHT-1379): the ticket
        goes back to todo, unassigned, as if never claimed, so its claim
        rituals are asked again. One already back there (its lease ran
        out, or it was put back by hand) is unassigned too, unless it was
        given to someone else since. Inside the reject's transaction; the
        caller runs ``after_claim_undone`` once it commits. None when the
        ticket was closed: only its claim marker goes then."""
        issue = await OxydeIssue.objects.get_or_none(id=issue_id)
        if issue is None:
            return None
        # Any other review the claim went ahead of still stands, but
        # nothing is under way on it now.
        await OxydeRitualAttestation.objects.filter(
            issue_id=issue_id, approved_at=None,
        ).update(claimed_unapproved_at=None)
        now = datetime.now(timezone.utc)
        status, holder_id = issue.status, issue.assignee_id
        if status in (IssueStatus.DONE, IssueStatus.CANCELED):
            await OxydeIssue.objects.filter(id=issue_id).update(claimed_at=None, updated_at=now)
            return None
        intents = await OxydeTicketLimbo.objects.filter(issue_id=issue_id, cleared_at=None).all()
        for intent in intents:
            await self._cancel_intent(intent, actor_id, reason=CLAIM_REJECTED_REASON)
        under_way = status in (IssueStatus.IN_PROGRESS, IssueStatus.IN_REVIEW)
        held_by = holder_id if under_way else await self._held_when_work_stopped(issue)
        if holder_id and held_by != holder_id:
            await OxydeIssue.objects.filter(id=issue_id).update(claimed_at=None, updated_at=now)
            return UndoneClaim(
                issue=await OxydeIssue.objects.get(id=issue_id), holder_id=held_by, intents=tuple(intents),
            )
        await OxydeIssue.objects.filter(id=issue_id).update(
            status=IssueStatus.TODO if under_way else status, assignee_id=None, lease_expires_at=None, status_pinned=False,
            claimed_at=None, updated_at=now,
        )
        if under_way:
            await OxydeIssueActivity.objects.create(
                issue_id=issue_id, user_id=actor_id, activity_type=ActivityType.STATUS_CHANGED,
                field_name="status", old_value=activity_value(status), new_value=activity_value(IssueStatus.TODO),
            )
        if holder_id:
            await OxydeIssueActivity.objects.create(
                issue_id=issue_id, user_id=actor_id, activity_type=ActivityType.UNASSIGNED,
                field_name="assignee_id", old_value=holder_id,
            )
        return UndoneClaim(
            issue=await OxydeIssue.objects.get(id=issue_id), holder_id=held_by, intents=tuple(intents),
        )

    async def after_claim_undone(self, undone: UndoneClaim, actor_id: str) -> None:
        """What follows a committed ``undo_claim``, best effort."""
        issue = undone.issue
        try:
            await self.rederive_parents([issue.id, issue.parent_id], actor_id)
        except Exception:
            logger.exception("Failed to re-derive parents after undoing the claim of issue=%s", issue.id)
        await self._broadcast_issue_updated(await self.get_by_id(issue.id) or issue)
        for intent in undone.intents:
            await self._broadcast_intent_event(
                issue, actor_id, intent.limbo_type, ActivityType.INTENT_CANCELED,
                extra={"intent_initiator_id": intent.requested_by_id, "reason": CLAIM_REJECTED_REASON},
            )

    async def _deduct_from_sprint_budget(self, issue, user_id: str | None = None) -> None:
        """Deduct issue estimate from the current sprint's budget."""
        from app.websocket import broadcast_sprint_event

        created = False
        project = await OxydeProject.objects.get_or_none(id=issue.project_id)
        if not project:
            return

        current_sprint = await OxydeSprint.objects.filter(
            project_id=issue.project_id, status=SprintStatus.ACTIVE,
        ).first()
        if not current_sprint:
            # Sprints are made when something first asks for them, and a
            # new project's first close can come before that. It charges
            # Sprint 1, as a close a moment later would (CHT-2348).
            await _warn_if_no_active_sprint(
                issue.project_id, f"{issue.identifier}'s close is charged to a new one",
            )
            current_sprint, _, created = await SprintService().ensure_sprints_exist_reporting(project.id)

        if issue.estimate is not None:
            points = issue.estimate
        elif project.unestimated_handling == UnestimatedHandling.DEFAULT_ONE_POINT:
            points = 1
        else:
            raise EstimateRequiredError(
                f"Issue {issue.identifier} must be estimated before it can be completed. "
                f"Project '{project.name}' requires estimates on completion."
            )

        # Race-safe budget deduction (CHT-329). The arrears gate earlier
        # in the flow (_check_sprint_arrears) is a *read*, taken BEFORE
        # atomic() opens: two concurrent DONE closes could both pass that
        # stale read and both increment, overshooting budget without
        # either being blocked. This conditional UPDATE is what actually
        # closes the window -- same shape as the claim-lease CAS above:
        # increment ONLY while the sprint isn't already over budget, and
        # RETURNING tells us whether it applied. A NULL budget means "no
        # cap". The serialization boundary is the enclosing atomic()
        # itself: SQLite (WAL) takes the DB-wide writer lock at the
        # transaction's first write (the issue.save above, before this)
        # and holds it to commit, so two racing closes fully serialize
        # there. When the second finally gets the lock, this WHERE
        # re-validates against the just-committed points_spent, matches
        # zero rows, and we raise inside the caller's atomic() so the
        # issue's status change rolls back with it. `points_spent <=
        # budget` mirrors the fast-path boundary (block only once *over*
        # budget, so the ticket that crosses the line is still allowed).
        won = await execute_raw(
            "UPDATE sprints SET points_spent = points_spent + ? "
            "WHERE id = ? AND (budget IS NULL OR points_spent <= budget) "
            "RETURNING id",
            [points, current_sprint.id],
        )
        if not won:
            # Lost the race (or entered already in arrears). Re-read the
            # live row for accurate budget+spent figures in the 409 body.
            fresh = await OxydeSprint.objects.filter(id=current_sprint.id).first() or current_sprint
            raise SprintInArrearsError(
                fresh.budget, fresh.points_spent,
                sprint_id=fresh.id, sprint_name=fresh.name,
                project_id=project.id, project_key=project.key, team_id=project.team_id,
            )

        # Record the transaction only after the increment actually applied,
        # so a blocked deduction never leaves an orphan transaction row.
        await OxydeBudgetTransaction.objects.create(
            sprint_id=current_sprint.id,
            issue_id=issue.id,
            user_id=user_id,
            points=points,
            issue_identifier=issue.identifier,
            issue_title=issue.title,
            sprint_name=current_sprint.name,
        )

        if created:
            # Whoever made the sprint announces it, here with the charge in
            # it. Inside a transaction this waits for the commit.
            await current_sprint.refresh()
            await broadcast_sprint_event(
                project.team_id, "created",
                SprintResponse.model_validate(current_sprint, from_attributes=True).model_dump(mode="json"),
                project_id=project.id,
            )

    @staticmethod
    async def _is_agent(user_id: str | None) -> bool:
        """Is ``user_id`` an agent? False for None or an unknown id."""
        if user_id is None:
            return False
        from app.oxyde_models.user import OxydeUser

        user = await OxydeUser.objects.get_or_none(id=user_id)
        return bool(user and user.is_agent)

    @staticmethod
    async def _can_hold(user_id: str, project_id: str) -> bool:
        """May ``user_id`` be assigned work in ``project_id`` now? The
        API's assignee rule (``is_eligible_project_member``, CHT-1830)."""
        from app.api.deps import is_eligible_project_member
        from app.oxyde_models.project import OxydeProject
        from app.oxyde_models.user import OxydeUser

        project = await OxydeProject.objects.get_or_none(id=project_id)
        if project is None:
            return False
        user = await OxydeUser.objects.get_or_none(id=user_id)
        return await is_eligible_project_member(user, project.team_id, project.id)

    async def _claim_held_by(self, issue, intent_id: str | None) -> str | None:
        """What keeps a cleared claim intent from starting the ticket: the
        same two rules ``_refuse_not_ready`` holds a start to."""
        intent = await OxydeTicketLimbo.objects.get_or_none(id=intent_id) if intent_id else None
        project = await OxydeProject.objects.get_or_none(id=issue.project_id)
        try:
            if project:
                await self._refuse_not_ready(
                    issue, project, intent.requested_by_id if intent else None, await self._label_ids_of(issue.id))
        except LabelNotReadyError:
            return NEVER_READY_REASON
        except NotChosenError:
            return NOT_CHOSEN_REASON
        return None

    async def apply_intent_transition(
        self, issue_id: str, limbo_type: "LimboType", user_id: str,
        intent_id: str | None = None,
    ) -> str | None:
        """Fire the auto-transition for a fully-cleared intent. Returns why
        the ticket did not move, None if it did or was there already.

        Called by RitualService when the last limbo block on an intent
        is resolved. Bypasses ritual checks because the gate has already
        been resolved by the limbo lifecycle. Emits INTENT_CLEARED
        activity + broadcast as the canonical wake event for the agent's
        await primitive, AND (CHT-1225) an 'issue' broadcast -- this is a
        real status change, same as any direct PATCH, and board/issue-list/
        sprints only listen for 'issue' events, not 'activity'. Before this
        fix an agent-driven claim/close via the ritual/gate flow updated the
        DB correctly but left every other client's board/list/sprints view
        silently stale.
        """
        from app.enums import LimboType
        from app.schemas.issue import IssueUpdate

        issue = await OxydeIssue.objects.get_or_none(id=issue_id)
        if issue is None:
            return None

        if limbo_type == LimboType.CLAIM:
            new_status = IssueStatus.IN_PROGRESS
        elif limbo_type == LimboType.CLOSE:
            new_status = IssueStatus.DONE
        else:
            return None

        if issue.status == new_status:
            # Moved already, by someone else perhaps: whoever asked still
            # hears that the wait is over.
            if intent_id:
                await self._emit_intent_event(issue, user_id, limbo_type, ActivityType.INTENT_CLEARED)
            return None

        ended = None
        held_by = await self._claim_held_by(issue, intent_id) if limbo_type == LimboType.CLAIM else None
        if issue.status == IssueStatus.CANCELED:
            # A canceled ticket is not claimed or closed by its rituals
            # clearing: the intent ends instead (PR #720 review 1). Covers
            # a ticket canceled while its intent was open before CHT-2193.
            ended = TICKET_CANCELED_REASON
        elif held_by:
            # Nor is one started that a label keeps out (CHT-2150) or that
            # nobody has chosen (CHT-2452): the setting came after the
            # intent, or a close opened it, since a ticket never claimed
            # passes its claim rituals first. The rituals stay passed, so
            # the close can be asked for again.
            ended = held_by
        elif limbo_type == LimboType.CLOSE and await claim_review.rituals_waiting_on(issue.id):
            ended = CLAIM_UNREVIEWED_REASON
        if ended:
            intents = await OxydeTicketLimbo.objects.filter(
                issue_id=issue.id, limbo_type=limbo_type,
            ).all()
            for intent in [i for i in intents if i.id == intent_id] or intents[-1:]:
                intent.cleared_at = intent.cleared_at or datetime.now(timezone.utc)
                await intent.save(update_fields={"cleared_at"})
                await OxydeIssueActivity.objects.create(
                    issue_id=issue.id, user_id=user_id,
                    activity_type=ActivityType.INTENT_CANCELED,
                    new_value=limbo_type.value, field_name=ended,
                )
            await self._broadcast_intent_event(
                issue, user_id, limbo_type, ActivityType.INTENT_CANCELED,
                extra={"reason": ended},
            )
            return ended

        # A cleared CLAIM intent is a claim by whoever opened it
        # (CHT-1672): on a ticket nobody else holds, the transition is
        # theirs, so it assigns them and grants the lease the way their
        # own issue_start would have. Otherwise the ticket would sit in
        # in_progress unowned, with no lease to expire, out of the ready
        # queue. A lapsed claim counts as held by nobody: an expired
        # lease keeps its assignee (CHT-2009), and a ticket that was
        # claimed before (claimed_at) and is not in progress has no live
        # lease, so the requester takes it over as a direct issue_start
        # would. A ticket assigned to someone else and never claimed
        # keeps its assignee, and the transition stays the clearer's. So does a
        # ticket whose requester could no longer be assigned it (CHT-1830):
        # deactivated, or out of the team or project while the intent
        # waited. The cleared gate still moves the ticket, and its
        # assignee stays whatever it was, as an API caller would find it.
        update = IssueUpdate(status=new_status)
        actor_id = user_id
        if limbo_type == LimboType.CLAIM and intent_id:
            intent = await OxydeTicketLimbo.objects.get_or_none(id=intent_id)
            requester = intent.requested_by_id if intent else None
            if requester and await self.claim_assigns(issue, requester):
                update = IssueUpdate(status=new_status, assignee_id=requester)
                actor_id = requester

        updated_issue = await self.update(
            issue,
            update,
            user_id=actor_id,
            is_human_request=False,
            skip_ritual_check=True,
            gate_intent_id=intent_id,
        )

        await self._broadcast_issue_updated(updated_issue)
        if new_status == IssueStatus.DONE:
            # Nobody is waiting on this response to ask "close the
            # parent, or add more?", so its owner's inbox asks (CHT-1909).
            await self.notify_children_closed(
                updated_issue.parent_id, actor_id, "was closed when its gate cleared",
            )

        await self._emit_intent_event(
            issue, user_id, limbo_type, ActivityType.INTENT_CLEARED,
        )
        return None

    async def finish_intent(self, issue_id: str, intent: OxydeTicketLimbo, user_id: str) -> str | None:
        """Move the ticket for an intent whose last ritual ``user_id`` just
        answered. The answer is saved whatever happens here, so nothing is
        raised: a move that did not happen comes back as a sentence for them,
        saying so and what to do (CHT-2425). It ends the request too, with
        the reason, so whoever asked for the claim or close hears of it
        (`chaotic await`, the ticket's activity) rather than wait on."""
        close = intent.limbo_type == LimboType.CLOSE
        target = IssueStatus.DONE if close else IssueStatus.IN_PROGRESS
        try:
            reason = await self.apply_intent_transition(
                issue_id, intent.limbo_type, user_id, intent_id=intent.id,
            )
            detail = _as_sentence(reason) if reason else None
        except Exception as exc:
            reason, detail = _why_not_moved(exc)
            if reason is None:
                logger.exception(
                    "Auto-transition failed for issue=%s limbo_type=%s", issue_id, intent.limbo_type,
                )
                reason, detail = MOVE_FAILED_REASON, _as_sentence(MOVE_FAILED_REASON)
            issue = await OxydeIssue.objects.get_or_none(id=issue_id)
            if issue is None:
                return None
            if issue.status == target:
                # It moved; what failed came after, before the event below.
                await self._emit_intent_event(issue, user_id, intent.limbo_type, ActivityType.INTENT_CLEARED)
                return None
            try:
                await OxydeIssueActivity.objects.create(
                    issue_id=issue.id, user_id=user_id, activity_type=ActivityType.INTENT_CANCELED,
                    new_value=intent.limbo_type.value, field_name=reason,
                )
            except Exception:
                logger.exception("Failed to record why issue=%s did not move", issue_id)
            await self._broadcast_intent_event(
                issue, user_id, intent.limbo_type, ActivityType.INTENT_CANCELED, extra={"reason": reason},
            )
        if not reason:
            return None
        issue = await OxydeIssue.objects.get_or_none(id=issue_id)
        if issue is None:
            return None
        said = f"Your answer is saved, but {issue.identifier} was not {'closed' if close else 'started'}. {detail}"
        if reason == TICKET_CANCELED_REASON:
            return said
        if close:
            return f"{said} Once that is settled, ask for the close again."
        # A close of a never-claimed ticket waits on its claim rituals first,
        # and these reasons need not hold a close (CHT-1672).
        return f"{said} Once that is settled, start it again. If it was being closed, ask for the close again."

    async def _broadcast_issue_updated(self, issue) -> None:
        """Broadcast an 'issue' updated event for a service-layer status
        change (CHT-1225). Mirrors every direct-PATCH broadcast in
        api/issues.py (issue_to_response + broadcast_issue_event); kept
        best-effort/logged like every other broadcast helper in this file
        so a transient websocket failure never fails the underlying
        transition.
        """
        try:
            from app.websocket import broadcast_issue_event
            from app.api.issues import issue_response

            project = await OxydeProject.objects.get_or_none(id=issue.project_id)
            if project is None:
                return
            response = await issue_response(issue)
            await broadcast_issue_event(
                project.team_id, "updated", response.model_dump(mode="json"),
                project_id=project.id,
            )
        except Exception:
            logger.exception(
                "Failed to broadcast issue update for issue=%s", issue.id,
            )

    async def _claim_rituals_for_new_issue(self, project_id: str, issue_in: IssueCreate) -> list:
        """The active claim rituals whose conditions match the issue
        `issue_in` would create, for a create straight into in_progress
        or done (CHT-1672). `estimate__gte`, labels and the like are
        evaluated against the ticket as requested. A `status` condition
        is treated as matched: it describes the status a ticket is
        claimed *from*, which a create has none of, so the conservative
        reading is that it applies (PR #373 final check). A
        ROUND_ROBIN or percentage group reports every matching member:
        there is no issue id yet to seed its selection, which is why the
        refusal tells the caller to create the ticket first.
        """
        rituals = await RitualService().list_by_project(project_id)
        claim_rituals = [r for r in rituals if r.trigger == RitualTrigger.TICKET_CLAIM and r.is_active]
        if not claim_rituals:
            return []
        labels = (
            await OxydeLabel.objects.filter(id__in=issue_in.label_ids).all()
            if issue_in.label_ids else []
        )
        probe = OxydeIssue(
            project_id=project_id, identifier="NEW", number=0, title=issue_in.title,
            status=issue_in.status, priority=issue_in.priority,
            issue_type=issue_in.issue_type, estimate=issue_in.estimate,
        )
        probe.labels = labels
        ritual_service = RitualService()
        return [
            r for r in claim_rituals
            if ritual_service._evaluate_conditions(_without_status_conditions(r), probe)
        ]

    async def usable_default_epic(self, project, issue_id: str | None = None) -> str | None:
        """The project's default epic id (CHT-1900), if it can take
        ``issue_id`` as a child now: it still exists in this project, is
        an open epic, is not the issue itself, and does not sit beneath
        it (filing the issue under it would close a loop). None
        otherwise, in which case nothing is defaulted."""
        epic_id = getattr(project, "default_epic_id", None)
        if not epic_id or epic_id == issue_id:
            return None
        epic = await OxydeIssue.objects.get_or_none(id=epic_id)
        if (
            epic is None
            or epic.project_id != project.id
            or epic.issue_type != IssueType.EPIC
            or epic.status in CLOSED_STATUSES
        ):
            return None
        if issue_id is not None:
            # Walk up from the epic with the bound _validate_parent uses
            # (api/issues.py), refusing at the bound as it does.
            row = epic
            for _ in range(_PARENT_WALK_LIMIT):
                if not row.parent_id:
                    return epic.id
                if row.parent_id == issue_id:
                    return None
                row = await OxydeIssue.objects.get_or_none(id=row.parent_id)
                if row is None:
                    return epic.id
            return None
        return epic.id

    async def has_epic_ancestor(self, parent_id: str | None) -> bool:
        """Whether a ticket under ``parent_id`` belongs to an epic: the
        parent, or one of its ancestors, is an epic (CHT-1900). A sub-task
        of a task that is under no epic does not."""
        for _ in range(_PARENT_WALK_LIMIT):
            if not parent_id:
                return False
            row = await OxydeIssue.objects.get_or_none(id=parent_id)
            if row is None:
                return False
            if row.issue_type == IssueType.EPIC:
                return True
            parent_id = row.parent_id
        return False

    async def derive_epic_status(self, epic_id: str | None, actor_id: str | None = None) -> OxydeIssue | None:
        """Move an open, unpinned epic to the status its children imply
        (CHT-1901), and return it if that changed anything.

        in_progress once any child is in progress, in review or done;
        todo when any child is todo; else backlog. It never closes an
        epic: when the last child closes, the closer is asked instead
        (see app.api.issues._close_followups). A pinned epic, a closed
        one, or a non-epic is left alone.

        The children are read by the same UPDATE that writes, so two
        derivations racing each other cannot leave a status computed from
        a stale read (PR 2 review 4). Gates (arrears, rituals) do not
        apply: nobody is claiming or closing the epic, its children
        already passed theirs.
        """
        if not epic_id:
            return None
        epic = await OxydeIssue.objects.get_or_none(id=epic_id)
        if (
            epic is None or epic.issue_type != IssueType.EPIC
            or epic.status_pinned or epic.status in CLOSED_STATUSES
        ):
            return None
        async with atomic():
            rows = await execute_raw(
                "UPDATE issues SET status = " + _DERIVED_EPIC_STATUS_SQL + ", updated_at = ? "
                "WHERE id = ? AND status = ? AND status_pinned = 0 "
                "AND " + _DERIVED_EPIC_STATUS_SQL + " != status RETURNING status",
                [datetime.now(timezone.utc), epic.id, epic.status.name],
            )
            if not rows:
                return None
            await OxydeIssueActivity.objects.create(
                issue_id=epic.id,
                user_id=actor_id,
                activity_type=ActivityType.STATUS_CHANGED,
                field_name="status",
                old_value=activity_value(epic.status),
                new_value=activity_value(IssueStatus[rows[0]["status"]]),
            )
        return await self.get_by_id(epic.id)

    async def rederive_parents(self, parent_ids, actor_id: str | None = None) -> None:
        """Re-derive each named epic after a child changed (CHT-1901) and
        broadcast the ones that moved; an epic that moved is itself a
        child, so its own parent is re-derived next (nested epics, PR 2
        review 2). Best-effort, after the child's own write has
        committed: a failure here is logged, never surfaced as a failure
        of that write."""
        queue = [p for p in parent_ids if p]
        seen: set[str] = set()
        while queue and len(seen) < _PARENT_WALK_LIMIT:
            parent_id = queue.pop(0)
            if parent_id in seen:
                continue
            seen.add(parent_id)
            await self._settle_children_closed(parent_id, only_if_reopened=True)
            try:
                epic = await self.derive_epic_status(parent_id, actor_id)
            except Exception:
                logger.exception("Failed to derive epic status for issue=%s", parent_id)
                continue
            if epic is not None:
                await self._broadcast_issue_updated(epic)
                if epic.parent_id:
                    queue.append(epic.parent_id)

    async def _open_child_count(self, parent_id: str) -> int:
        return await OxydeIssue.objects.filter(
            parent_id=parent_id, status__in=[
                IssueStatus.BACKLOG, IssueStatus.TODO, IssueStatus.IN_PROGRESS, IssueStatus.IN_REVIEW,
            ],
        ).count()

    async def notify_children_closed(self, parent_id: str | None, actor_id: str | None, how: str) -> None:
        """When ``parent_id`` is open and has no open sub-issues left after
        a change nobody was asked about (a cleared intent's auto-close, a
        delete), put the question in its owner's inbox (CHT-1909). A PATCH
        close asks its caller instead (``parent_prompt``). Best-effort:
        the change itself has already committed."""
        if not parent_id:
            return
        try:
            parent = await OxydeIssue.objects.get_or_none(id=parent_id)
            if parent is None or parent.status in CLOSED_STATUSES:
                return
            if await self._open_child_count(parent_id):
                return
            project = await OxydeProject.objects.get_or_none(id=parent.project_id)
            if project is None:
                return
            from app.services.inbox_service import InboxService

            await InboxService().notify_children_closed(
                parent=parent, project=project, actor_id=actor_id, how=how,
            )
        except Exception:
            logger.exception("Failed to notify that issue=%s has no open children", parent_id)

    async def _settle_children_closed(self, issue_id: str, only_if_reopened: bool = False) -> None:
        """Resolve the "nothing is left open under it" entries of
        ``issue_id`` once it is closed, or (``only_if_reopened``) once it
        has an open sub-issue again (CHT-1909). Best-effort."""
        try:
            from app.services.inbox_service import InboxService

            inbox = InboxService()
            if not await inbox.has_unresolved_children_closed(issue_id):
                return
            if only_if_reopened and not await self._open_child_count(issue_id):
                return
            await inbox.resolve_children_closed(issue_id)
        except Exception:
            logger.exception("Failed to settle children-closed entries for issue=%s", issue_id)

    async def _allocate_issue_number(self, project_id: str, project_key: str) -> int:
        """Take the next issue number for a project, inside the create's
        transaction.

        Past every number the project has handed out: its counter
        (projects.issue_count, a high-water mark that a delete never
        lowers, so a deleted ticket's identifier is never reused,
        CHT-2181), every issue with the key, every old identifier with it
        (CHT-2106), and the counter of every other project with the same
        key: identifiers are unique across teams, and two teams can each
        have a project keyed ENG, so one team's deleted ENG-7 must not
        come back in the other's. One UPDATE reads and bumps the counter, so it takes
        SQLite's write lock and concurrent creates get distinct numbers
        instead of racing on the identifier's unique index (CHT-2325).
        A create that fails rolls the counter back with it.
        """
        like = f"{project_key}-%"
        rows = await execute_raw(
            "UPDATE projects SET issue_count = MAX("
            "COALESCE(issue_count, 0), "
            "(SELECT COALESCE(MAX(number), 0) FROM issues WHERE identifier LIKE ?), "
            "(SELECT COALESCE(MAX(number), 0) FROM issue_aliases WHERE identifier LIKE ?), "
            "(SELECT COALESCE(MAX(issue_count), 0) FROM projects WHERE key = ?)"
            ") + 1 WHERE id = ? RETURNING issue_count",
            [like, like, project_key, project_id],
        )
        return rows[0]["issue_count"]

    @staticmethod
    async def _label_ids_of(issue_id: str) -> list[str]:
        rows = await execute_raw("SELECT label_id FROM issue_labels WHERE issue_id = ?", [issue_id])
        return [r["label_id"] for r in rows]

    @staticmethod
    async def _never_ready_among(project, label_ids: list[str]) -> list[str]:
        """The project's never-ready labels (CHT-2150) among these, by name."""
        never = json.loads(project.never_ready_labels or "[]")
        if not never or not label_ids:
            return []
        labels = await OxydeLabel.objects.filter(id__in=list(label_ids)).all()
        return [label.name for label in labels if label.name in never]

    @staticmethod
    async def _may_resume(issue, user_id: str | None) -> bool:
        """Whether moving this ticket to in progress goes on with work
        already under way, which a never-ready label does not stop: it
        went from in progress to review and comes back, or its holder,
        whose claim just lapsed, takes it up again. Read off its history:
        ``claimed_at`` outlives the claim, so it would let anyone restart a
        ticket that was started once and put back."""
        if issue.status == IssueStatus.IN_REVIEW:
            rows = await execute_raw(
                "SELECT old_value FROM issue_activities WHERE issue_id = ? AND activity_type = 'STATUS_CHANGED' "
                "ORDER BY created_at DESC LIMIT 1", [issue.id],
            )
            return bool(rows) and rows[0]["old_value"] == activity_value(IssueStatus.IN_PROGRESS)
        if user_id is None or issue.assignee_id != user_id:
            return False
        return bool(await execute_raw(
            f"SELECT 1 FROM issues i WHERE i.id = ? AND i.status = 'TODO' AND {_LEASE_LAPSED}", [issue.id],
        ))

    async def _refuse_not_ready(self, issue, project, user_id: str | None, label_ids: list[str]) -> None:
        """Refuse to start a ticket its project's rules keep out of the
        ready list, unless it goes on with work already under way."""
        if await self._may_resume(issue, user_id):
            return
        await self._refuse_never_ready(issue.identifier, project, label_ids)
        if project.ready_statuses == ReadyStatuses.TODO and not await self._was_chosen(issue):
            self._refuse_not_chosen(issue.identifier, project)

    @staticmethod
    async def _was_chosen(issue) -> bool:
        """Whether someone moved the ticket out of the backlog to work on
        (CHT-2452). Review, done and canceled are no way round: what counts
        is the last of backlog, todo and in progress it was in, and a ticket
        filed straight into one of them was in none."""
        if issue.status in (IssueStatus.TODO, IssueStatus.IN_PROGRESS):
            return True
        if issue.status == IssueStatus.BACKLOG:
            return False
        rows = await execute_raw(
            "SELECT old_value FROM issue_activities WHERE issue_id = ? AND activity_type = 'STATUS_CHANGED' "
            "AND old_value IN (?, ?, ?) ORDER BY created_at DESC LIMIT 1",
            [issue.id, *(activity_value(s) for s in (IssueStatus.BACKLOG, IssueStatus.TODO, IssueStatus.IN_PROGRESS))],
        )
        return bool(rows) and rows[0]["old_value"] != activity_value(IssueStatus.BACKLOG)

    @staticmethod
    def _refuse_not_chosen(what: str, project, choose: str = "move it to todo") -> None:
        """Refuse to start a ticket nobody moved to todo, where only todo
        is ready (CHT-2452)."""
        if project.ready_statuses == ReadyStatuses.TODO:
            raise NotChosenError(
                f"{what} hasn't been chosen yet: {project.key} starts only tickets in todo. "
                f"To choose it, {choose} first."
            )

    async def _refuse_never_ready(self, what: str, project, label_ids: list[str]) -> None:
        """Refuse to start a ticket that has one of its project's
        never-ready labels (CHT-2150)."""
        held = [f"'{name}'" for name in await self._never_ready_among(project, label_ids)]
        if held:
            raise LabelNotReadyError(
                f"{what} has the label {', '.join(held)}, which {project.key} keeps from being started. "
                "Whoever decides it is ready removes the label first."
            )

    async def create(
        self, issue_in: IssueCreate, project, creator_id: str,
        is_human_request: bool = True, warnings: list[str] | None = None,
    ) -> OxydeIssue:
        """Create a new issue. `warnings`, when given, gets what the author
        should know about @handles in the description (CHT-2270)."""
        project_id = project.id
        project_key = project.key

        # A new non-epic ticket with no parent goes under the project's
        # default epic, whoever files it (CHT-1900).
        if issue_in.parent_id is None and issue_in.issue_type != IssueType.EPIC:
            default_epic_id = await self.usable_default_epic(project)
            if default_epic_id:
                issue_in = issue_in.model_copy(update={"parent_id": default_epic_id})

        # Check constraints for non-default statuses (CHT-536)
        if issue_in.status in {IssueStatus.DONE, IssueStatus.CANCELED, IssueStatus.IN_PROGRESS}:
            await self._check_sprint_limbo(project_id)
            await self._check_sprint_arrears(project_id)

        if issue_in.status == IssueStatus.IN_PROGRESS:
            await self._refuse_never_ready("This ticket", project, issue_in.label_ids or [])
            self._refuse_not_chosen("This ticket", project, choose="file it in todo")
            if project.require_estimate_on_claim and not is_human_request:
                if issue_in.estimate is None:
                    raise EstimateRequiredError(
                        "Estimate is required before claiming issues in this project"
                    )
            if project.require_assignee_on_claim and not is_human_request:
                if issue_in.assignee_id is None:
                    raise AssigneeRequiredError(
                        "An assignee is required before claiming issues in this project"
                    )
            if not is_human_request:
                claim_rituals = await self._claim_rituals_for_new_issue(project_id, issue_in)
                if claim_rituals:
                    raise ClaimRitualsError("NEW", rituals=claim_rituals)

        if (
            issue_in.status == IssueStatus.DONE
            and project.require_epic_on_close
            and not is_human_request
            and issue_in.issue_type != IssueType.EPIC
            and not await self.has_epic_ancestor(issue_in.parent_id)
        ):
            raise EpicRequiredError(_EPIC_REQUIRED_MESSAGE)

        if issue_in.status == IssueStatus.DONE and not is_human_request:
            # Created as done is also a close of a never-claimed ticket,
            # so the claim rituals gate it before the close rituals do
            # (CHT-1672).
            claim_rituals = await self._claim_rituals_for_new_issue(project_id, issue_in)
            if claim_rituals:
                raise UnclaimedCloseRitualsError("NEW", rituals=claim_rituals)
            ritual_service = RitualService()
            rituals = await ritual_service.list_by_project(project_id)
            close_rituals = [r for r in rituals if r.trigger == RitualTrigger.TICKET_CLOSE and r.is_active]
            if close_rituals:
                raise TicketRitualsError("NEW", rituals=close_rituals)

        max_retries = 5
        last_error = None

        # An agent given a ticket that starts in progress holds it under a
        # lease, as if it had claimed it, so it is released if the agent
        # never works it (CHT-2011).
        lease_expires_at = None
        if (
            issue_in.status == IssueStatus.IN_PROGRESS
            and issue_in.issue_type != IssueType.EPIC
            and await self._is_agent(issue_in.assignee_id)
        ):
            lease_expires_at = datetime.now(timezone.utc) + timedelta(
                seconds=get_settings().default_lease_minutes * 60,
            )
        # Read before the transaction: every other writer waits for that.
        mentions = await self._description_mentions(issue_in.description, project, creator_id)
        for attempt in range(max_retries):
            try:
                async with atomic():
                    issue_number = await self._allocate_issue_number(project_id, project_key)
                    identifier = f"{project_key}-{issue_number}"
                    if issue_in.parent_id:
                        # The API checked the parent's project before this
                        # transaction; an issue move can have taken the
                        # parent elsewhere since. Under the writer lock the
                        # move either committed (seen here) or waits for this
                        # create and then finds the new child (CHT-2128).
                        # The number allocation above already holds SQLite's
                        # writer lock; taken again for clarity, it is a no-op.
                        from app.services.handle_changes import take_writer_lock
                        await take_writer_lock()
                        parent_now = await OxydeIssue.objects.filter(id=issue_in.parent_id).first()
                        if parent_now is None or parent_now.project_id != project_id:
                            raise ParentProjectChangedError(
                                "Parent issue does not belong to this project (it was moved or "
                                "deleted while this issue was being created)."
                            )
                    issue = await OxydeIssue.objects.create(
                        project_id=project_id,
                        identifier=identifier,
                        number=issue_number,
                        title=issue_in.title,
                        description=issue_in.description,
                        status=issue_in.status,
                        priority=issue_in.priority,
                        issue_type=issue_in.issue_type,
                        estimate=issue_in.estimate,
                        assignee_id=issue_in.assignee_id,
                        creator_id=creator_id,
                        sprint_id=issue_in.sprint_id,
                        parent_id=issue_in.parent_id,
                        due_date=issue_in.due_date,
                        completed_at=datetime.now(timezone.utc) if issue_in.status == IssueStatus.DONE else None,
                        claimed_at=datetime.now(timezone.utc) if issue_in.status == IssueStatus.IN_PROGRESS else None,
                        lease_expires_at=lease_expires_at,
                        # An epic created with a status other than the
                        # default was given it by hand (CHT-1901).
                        status_pinned=(
                            issue_in.issue_type == IssueType.EPIC
                            and issue_in.status != IssueStatus.BACKLOG
                        ),
                    )

                    # Handle labels via junction table
                    if issue_in.label_ids:
                        for label_id in dict.fromkeys(issue_in.label_ids):  # once each (CHT-1806)
                            await OxydeIssueLabel.objects.create(
                                issue_id=issue.id, label_id=label_id,
                            )

                    # Log creation activity
                    await OxydeIssueActivity.objects.create(
                        issue_id=issue.id,
                        user_id=creator_id,
                        activity_type=ActivityType.CREATED,
                    )

                    await self._snapshot_description_revision(issue, creator_id)

                    # Deduct from sprint budget if creating as DONE
                    if issue_in.status == IssueStatus.DONE:
                        await self._deduct_from_sprint_budget(issue, creator_id)

                    said = await self._tell_whom_it_names(
                        issue, project, creator_id, assignee_id=issue.assignee_id, mentions=mentions,
                    )

                await self.rederive_parents([issue.parent_id], creator_id)
                if warnings is not None:
                    warnings.extend(said)
                # Reload with relations
                return await self.get_by_id(issue.id)

            except IntegrityError as e:
                last_error = e
                if attempt < max_retries - 1:
                    import asyncio
                    await asyncio.sleep(0.01)
                    continue
                raise

        raise last_error

    async def get_by_id(self, issue_id: str) -> OxydeIssue | None:
        """Get issue by ID."""
        return await OxydeIssue.objects.filter(id=issue_id).join("creator").prefetch("labels").first()

    async def find_id_by_identifier_in_scope(
        self, identifier: str, scope_clause: str, scope_params: list,
    ) -> str | None:
        """The id of the issue ``identifier`` names (e.g. ``PRJ-123``),
        current or old (CHT-2106), among issues whose project (aliased
        ``p``) meets ``scope_clause``; a current identifier wins over an
        old one. There is deliberately no unscoped lookup by identifier:
        an identifier is guessable, so the scope goes into the lookup
        (``app.api.deps.project_access_sql`` for a caller's).

        One statement, whether the issue is missing or out of scope, so
        no access check runs after a row is found that a missing one
        would skip (CHT-1805). See ``identifier_lookup_sql`` for what the
        statement does inside."""
        ident = identifier.upper()
        rows = await execute_raw(
            identifier_lookup_sql(scope_clause), [*scope_params, ident, ident, *scope_params],
        )
        return rows[0]["id"] if rows else None

    async def update(
        self, issue, issue_in: IssueUpdate, user_id: str | None = None,
        is_human_request: bool = True,
        skip_ritual_check: bool = False,
        gate_intent_id: str | None = None,
        warnings: list[str] | None = None,
    ) -> OxydeIssue:
        """Update an issue and log activity. `warnings`, when given, gets
        what the editor should know about @handles they added to the
        description (CHT-2270).

        skip_ritual_check is used by the one-step intent transition: once
        an intent's limbo has fully cleared (rituals satisfied by
        attestation/approval), the auto-transition fires by calling this
        method with skip_ritual_check=True. The ritual check is bypassed
        because the gate has already been resolved by the limbo lifecycle;
        gate_intent_id names that cleared intent so the ticket-scoped
        ROUND_ROBIN rotation lands on the ritual it was blocked on
        (CHT-1405).
        """
        update_data = issue_in.model_dump(
            exclude_unset=True, exclude={"label_ids", "lease_seconds", "status_follows_children", "attest"},
        )
        # Epic status (CHT-1901): a status set by hand pins it; asking for
        # it to follow the children again unpins it and re-derives below.
        old_parent_id = issue.parent_id
        was_open = issue.status not in CLOSED_STATUSES
        final_type = update_data.get("issue_type", issue.issue_type)
        follow_children = bool(issue_in.status_follows_children) and final_type == IssueType.EPIC
        if final_type != IssueType.EPIC and issue.status_pinned:
            # A pin belongs to an epic; one that becomes a task drops it,
            # so becoming an epic again starts by following (PR 2 review 6).
            update_data["status_pinned"] = False
        if follow_children:
            update_data.pop("status", None)
            update_data["status_pinned"] = False
        elif (
            final_type == IssueType.EPIC
            and "status" in update_data
            and update_data["status"] != issue.status
        ):
            update_data["status_pinned"] = True

        # Decide upfront whether this update will snapshot the
        # description, against the newest revision rather than the
        # caller's in-memory row (CHT-1340): the column is written
        # unconditionally below, so a stale object writing the value a
        # concurrent edit had already moved away from would otherwise
        # put the row back without a revision saying so. An issue with
        # no history (created outside the service) falls back to the row.
        description_before = await self._recorded_description(issue) if "description" in update_data else None
        description_changed = (
            "description" in update_data
            and update_data["description"] != description_before
        )

        # Track changes for activity log
        activities = []
        # CHT-1250: the new assignee (if this update actually (re)assigns
        # the issue), who is told in the same transaction. None for
        # unassignment/no-op/non-human updates.
        new_assignee_id = None
        if user_id:
            for field, new_value in update_data.items():
                if field == "status_pinned":
                    continue  # bookkeeping; the status change is the activity
                old_value = getattr(issue, field)
                old_cmp = old_value
                new_cmp = new_value
                if old_cmp != new_cmp:
                    activity_type = ActivityType.UPDATED
                    if field == "status":
                        activity_type = ActivityType.STATUS_CHANGED
                    elif field == "priority":
                        activity_type = ActivityType.PRIORITY_CHANGED
                    elif field == "assignee_id":
                        activity_type = (
                            ActivityType.ASSIGNED if new_value else ActivityType.UNASSIGNED
                        )
                        if new_value:
                            new_assignee_id = new_value
                    elif field == "sprint_id":
                        activity_type = (
                            ActivityType.MOVED_TO_SPRINT
                            if new_value
                            else ActivityType.REMOVED_FROM_SPRINT
                        )

                    activities.append({
                        "issue_id": issue.id,
                        "user_id": user_id,
                        "activity_type": activity_type,
                        "field_name": field,
                        "old_value": activity_value(old_value),
                        "new_value": activity_value(new_value),
                    })

            # Naming the holder of a lapsed claim again changes no field,
            # but it is a decision: the ticket is theirs on purpose now, and
            # the history has to say so (CHT-2010).
            kept = update_data.get("assignee_id")
            if (
                kept and kept == issue.assignee_id and issue.status == IssueStatus.TODO
                and update_data.get("status", issue.status) == IssueStatus.TODO
                and await execute_raw(f"SELECT 1 FROM issues i WHERE i.id = ? AND {_LEASE_LAPSED}", [issue.id])
            ):
                activities.append({
                    "issue_id": issue.id, "user_id": user_id, "activity_type": ActivityType.ASSIGNED,
                    "field_name": "assignee_id", "old_value": kept, "new_value": kept,
                })

        # Check if status change requires limbo/arrears/ticket ritual checks
        needs_budget_deduction = False
        # The ticket-scoped ROUND_ROBIN rotation this transition commits
        # (CHT-1405): computed here, over the pre-transition issue and only
        # when a ritual gate was actually consulted (the limbo
        # auto-transition counts; a human bypass with
        # human_rituals_required off does not, since nothing gated it),
        # and written inside the transaction below once the status is saved.
        rotations = []
        # The unapproved attestations this claim goes ahead on (CHT-1379).
        claim_on: list = []
        if issue_in.status is not None and "status" in update_data:
            new_status = issue_in.status
            old_status = issue.status

            # Sprint limbo/arrears before the ticket-level rituals
            # (CHT-1672): a ritual gate refused first would open an
            # intent whose auto-transition then fails on the same
            # arrears, clearing the intent with the ticket unmoved; and
            # the caller should learn first that no attestation helps
            # until the sprint is closed.
            blocked_statuses = {IssueStatus.DONE, IssueStatus.CANCELED, IssueStatus.IN_PROGRESS}
            if new_status in blocked_statuses and old_status != new_status:
                await self._check_sprint_limbo(issue.project_id)
                await self._check_sprint_arrears(issue.project_id)

            project = None
            if new_status != old_status and new_status in (IssueStatus.IN_PROGRESS, IssueStatus.DONE):
                project = await OxydeProject.objects.get_or_none(id=issue.project_id)

            # Then ticket-level rituals (CHT-145)
            if new_status == IssueStatus.IN_PROGRESS and old_status != IssueStatus.IN_PROGRESS:
                # Whoever asks, a person included: someone has to take the
                # label off (CHT-2150) or choose the ticket (CHT-2452)
                # first. Under skip_ritual_check apply_intent_transition
                # has asked already.
                if project and not skip_ritual_check:
                    await self._refuse_not_ready(
                        issue, project, user_id,
                        issue_in.label_ids if issue_in.label_ids is not None
                        else await self._label_ids_of(issue.id),
                    )
                if project and project.require_estimate_on_claim and not is_human_request:
                    estimate_value = update_data.get("estimate", issue.estimate)
                    if estimate_value is None:
                        raise EstimateRequiredError(
                            "Estimate is required before claiming issues in this project"
                        )
                # Not under skip_ritual_check: that is a cleared intent's
                # auto-transition, which nothing can answer if it is
                # refused here (PR #462 review 2).
                if (
                    project and project.require_assignee_on_claim
                    and not is_human_request and not skip_ritual_check
                ):
                    if update_data.get("assignee_id", issue.assignee_id) is None:
                        raise AssigneeRequiredError(
                            "An assignee is required before claiming issues in this project"
                        )
                gated = skip_ritual_check or await self._check_claim_rituals(
                    issue, user_id, is_human_request, claim_on=claim_on,
                )
                # A claim taken up again ahead of its review was counted
                # for its group the first time.
                again = bool(claim_on) and all(a.claimed_unapproved_at for a in claim_on)
                if gated and not again:
                    rotations.append(await RitualService().prepare_ticket_rotation(
                        issue.project_id, issue.id, RitualTrigger.TICKET_CLAIM, intent_id=gate_intent_id,
                    ))

            if new_status == IssueStatus.DONE and old_status != IssueStatus.DONE and not skip_ritual_check:
                # Claimed ahead of its review (CHT-1379): nobody closes it
                # until a person has decided, `human_rituals_required` off
                # or not. No intent is opened: the approval must not close
                # the ticket by itself. Under skip_ritual_check
                # apply_intent_transition has asked already.
                undecided = await claim_review.rituals_waiting_on(issue.id)
                if undecided:
                    raise ClaimUnreviewedError(issue.identifier, rituals=undecided, issue_pk=issue.id)

            final_parent_id = update_data.get("parent_id", issue.parent_id)
            if (
                new_status == IssueStatus.DONE and old_status != IssueStatus.DONE
                and project and project.require_epic_on_close and not is_human_request
                and update_data.get("issue_type", issue.issue_type) != IssueType.EPIC
                and not await self.has_epic_ancestor(final_parent_id)
            ):
                # CHT-1900: a parentless ticket is filed under the default
                # epic; otherwise the close is refused. Before the ritual
                # gates, like the estimate check: an attestation cannot
                # supply a missing epic. A cleared intent's auto-transition
                # (skip_ritual_check) still takes the default but is never
                # refused: nothing could answer that refusal.
                default_epic_id = (
                    await self.usable_default_epic(project, issue.id)
                    if final_parent_id is None else None
                )
                if default_epic_id is None:
                    if not skip_ritual_check:
                        raise EpicRequiredError(_EPIC_REQUIRED_MESSAGE)
                else:
                    update_data["parent_id"] = default_epic_id
                    if user_id:
                        # One row for the net change, replacing any the
                        # generic loop wrote for a parent_id this request
                        # sent (PR #462 review 5).
                        activities = [a for a in activities if a["field_name"] != "parent_id"]
                        activities.append({
                            "issue_id": issue.id,
                            "user_id": user_id,
                            "activity_type": ActivityType.UPDATED,
                            "field_name": "parent_id",
                            "old_value": issue.parent_id,
                            "new_value": default_epic_id,
                        })

            if new_status == IssueStatus.DONE and old_status != IssueStatus.DONE:
                # Closing a ticket nobody ever claimed must pass its
                # claim rituals first, the same way issue_start would
                # (CHT-1672), or a claim gate is bypassed by never
                # claiming (straight from backlog/todo, or via an ungated
                # in_review). "Never claimed" is the recorded claim
                # marker, not the current status: a ticket whose lease
                # expired back to todo, or that was canceled and
                # reopened, passed its gate already, and re-checking it
                # would misfire for a ROUND_ROBIN claim group, whose
                # selection follows the pointer once the claim intent
                # has cleared. Not under skip_ritual_check: the
                # auto-transition firing here is a cleared CLOSE intent,
                # which this gate already let open. Canceling is
                # deliberately not gated: it abandons the work rather
                # than doing it, charges no budget, and close rituals do
                # not apply to it either.
                if issue.claimed_at is None and not skip_ritual_check:
                    gated = await self._check_claim_rituals(
                        issue, user_id, is_human_request, error_class=UnclaimedCloseRitualsError,
                    )
                    if gated:
                        rotations.append(await RitualService().prepare_ticket_rotation(
                            issue.project_id, issue.id, RitualTrigger.TICKET_CLAIM,
                        ))
                gated = skip_ritual_check or await self._check_ticket_rituals(issue, user_id, is_human_request)
                if gated:
                    rotations.append(await RitualService().prepare_ticket_rotation(
                        issue.project_id, issue.id, RitualTrigger.TICKET_CLOSE, intent_id=gate_intent_id,
                    ))

            if new_status == IssueStatus.DONE and old_status != IssueStatus.DONE:
                update_data["completed_at"] = datetime.now(timezone.utc)
                needs_budget_deduction = True
            elif old_status == IssueStatus.DONE and new_status != IssueStatus.DONE:
                update_data["completed_at"] = None

        # Claim lease (CHT-1246): grant/extend on self-claim (final
        # assignee_id == the acting principal, final status IN_PROGRESS --
        # covers both a fresh claim and a heartbeat re-claim, since
        # `chaotic issue start` always resends both fields); clear
        # whenever the issue leaves IN_PROGRESS or is reassigned away
        # from a self-claim. Computed from the *final* state (update_data
        # falling back to the issue's current value) so this fires
        # correctly whether or not this particular PATCH touches
        # `status` -- an assignee-only reassignment while already
        # IN_PROGRESS still invalidates a stale lease.
        final_status = update_data.get("status", issue.status)
        final_assignee_id = update_data.get("assignee_id", issue.assignee_id)
        # The claim marker (CHT-1672): stamped the first time the ticket
        # enters in_progress, by whatever path (gated claim, intent
        # auto-transition, human bypass), and cleared only when the claim
        # is undone because its review was rejected (undo_claim).
        if final_status == IssueStatus.IN_PROGRESS and issue.claimed_at is None:
            update_data["claimed_at"] = datetime.now(timezone.utc)
        assignee_touched = "assignee_id" in update_data
        # Captured before the setattr loop below overwrites the instance:
        # the CAS predicate must be the value we *read*, not the value we
        # are about to write.
        old_assignee_id = issue.assignee_id
        is_self_claim = (
            final_status == IssueStatus.IN_PROGRESS
            and user_id is not None
            and final_assignee_id == user_id
        )
        if is_self_claim:
            lease_seconds = issue_in.lease_seconds
            if lease_seconds is None:
                lease_seconds = get_settings().default_lease_minutes * 60
            now = datetime.now(timezone.utc)
            update_data["lease_expires_at"] = now + timedelta(seconds=lease_seconds)
            # Fast-path claim guard (PR #217 review finding 1): the issue
            # is already held by someone else under a valid lease. The
            # CAS below is the real serializer -- this just gives the
            # common sequential case a precise error without burning a
            # write.
            if (
                issue.assignee_id is not None
                and issue.assignee_id != user_id
                and issue.lease_expires_at is not None
                and issue.lease_expires_at >= now
            ):
                raise IssueAlreadyClaimedError(
                    issue.id, issue.identifier, issue.assignee_id,
                )
        elif (
            final_status == IssueStatus.IN_PROGRESS
            and (issue.status != IssueStatus.IN_PROGRESS or final_assignee_id != old_assignee_id)
            and issue.issue_type != IssueType.EPIC
            and await self._is_agent(final_assignee_id)
        ):
            # Someone other than the assignee moved an agent's ticket into
            # in_progress (a status-only PATCH, `issue move`, a board drag),
            # or handed an in-progress ticket to an agent. Without a lease
            # nothing would ever expire, and the ticket would sit under that
            # agent out of every ready queue (CHT-2011). The agent gets the
            # lease a claim would give it. A person's ticket gets none: it
            # is theirs until they move it, as before. Always the default
            # length: lease_seconds is the claimer's own choice, and this is
            # not the agent's claim. An epic gets none: its status follows
            # its children, and a lapse would set it by hand (PR #673 review).
            update_data["lease_expires_at"] = datetime.now(timezone.utc) + timedelta(
                seconds=get_settings().default_lease_minutes * 60,
            )
        elif issue.lease_expires_at is not None and (
            final_status != IssueStatus.IN_PROGRESS or final_assignee_id != old_assignee_id
        ):
            # A new holder or a status off in_progress ends the lease. The
            # same assignee sent again is no reassignment: it keeps its
            # lease (CHT-2011).
            update_data["lease_expires_at"] = None

        # Read before the transaction: every other writer waits for that.
        project = mentions = None
        if new_assignee_id or description_changed:
            project = await OxydeProject.objects.get_or_none(id=issue.project_id)
        if description_changed:
            mentions = await self._description_mentions(
                update_data["description"], project, user_id, before=description_before, issue_id=issue.id,
            )
        said: list[str] = []

        canceled_intents: list = []
        ended_intents: list = []
        was_claimed = issue.claimed_at is not None
        closing = needs_budget_deduction
        works_on = update_data.get("status") in (IssueStatus.IN_PROGRESS, IssueStatus.IN_REVIEW)
        # Apply field updates
        update_data["updated_at"] = datetime.now(timezone.utc)
        for field, value in update_data.items():
            setattr(issue, field, value)

        async with atomic():
            if update_data.get("parent_id"):
                # The API checked the new parent's project before this
                # transaction; a move may have taken it elsewhere since
                # (CHT-2128, PR #676 review I2). The writer lock first, then
                # the re-read: a move either committed (seen here) or waits.
                from app.services.handle_changes import take_writer_lock
                await take_writer_lock()
                parent_now = await OxydeIssue.objects.filter(id=update_data["parent_id"]).first()
                if parent_now is None or parent_now.project_id != issue.project_id:
                    raise ParentProjectChangedError(
                        "Parent issue does not belong to this project (it was moved or deleted while "
                        "this issue was being updated)."
                    )
            if closing or (was_claimed and works_on):
                # The checks above read the ticket before this transaction.
                # A rejection may have undone its claim since, or another
                # request claimed it ahead of its review (CHT-1379); a
                # stale write must not carry on the one or close the other.
                from app.services.handle_changes import take_writer_lock
                await take_writer_lock()
                now_row = await OxydeIssue.objects.get_or_none(id=issue.id)
                if now_row is not None and was_claimed and now_row.claimed_at is None:
                    raise ClaimUndoneError(issue.id, issue.identifier, now_row.assignee_id)
                undecided = await claim_review.rituals_waiting_on(issue.id) if closing else []
                if undecided:
                    raise ClaimUnreviewedError(issue.identifier, rituals=undecided, issue_pk=issue.id)
            if is_self_claim:
                # Compare-and-set claim acquisition (PR #217 review
                # finding 1, same shape as RitualService._approve_atomic):
                # the assignee write is guarded by "assignee_id is still
                # what we read it as", so of two concurrent claimants
                # exactly one wins; the loser matches zero rows, raises,
                # and this transaction rolls back before any ASSIGNED
                # activity is written. Also covers heartbeats (predicate
                # = ourselves) so a re-claim that raced a lease release +
                # rival claim fails loudly instead of silently stealing.
                if old_assignee_id == user_id:
                    claimed = await OxydeIssue.objects.filter(
                        id=issue.id, assignee_id=old_assignee_id,
                    ).update(assignee_id=user_id)
                else:
                    # A takeover is also conditional on no live lease
                    # (CHT-2009). An expired lease keeps its assignee, so
                    # the owner's re-claim writes A -> A and leaves the
                    # value a rival read in place; the assignee alone
                    # would let the rival's stale claim overwrite the
                    # owner's fresh lease. Raw SQL, like
                    # _release_expired_lease: the check and the write are
                    # one guarded UPDATE.
                    claimed = await execute_raw(
                        "UPDATE issues SET assignee_id = ? WHERE id = ? AND assignee_id IS ? "
                        "AND (lease_expires_at IS NULL OR lease_expires_at < ?) RETURNING id",
                        [user_id, issue.id, old_assignee_id, now],
                    )
                if not claimed:
                    current = await OxydeIssue.objects.get_or_none(id=issue.id)
                    raise IssueAlreadyClaimedError(
                        issue.id, issue.identifier,
                        current.assignee_id if current else None,
                    )
            elif assignee_touched:
                # Every other assignee write is conditional on the value
                # read too (CHT-1832). The API validated the new assignee,
                # or exempted it as "the current assignee re-sent", against
                # that read; if another request has changed the assignee
                # since, this write would undo it unchecked. Losing rolls
                # the whole update back before any activity is written.
                written = await OxydeIssue.objects.filter(
                    id=issue.id, assignee_id=old_assignee_id,
                ).update(assignee_id=update_data["assignee_id"])
                if not written:
                    current = await OxydeIssue.objects.get_or_none(id=issue.id)
                    raise AssigneeChangedError(
                        issue.id, issue.identifier,
                        current.assignee_id if current else None,
                    )
            await issue.save(update_fields=set(update_data.keys()))

            if claim_on:
                ended_intents = await self._claim_ahead_of_review(issue, user_id, claim_on)

            # The claim / close happened: ticket-scoped ROUND_ROBIN groups
            # advance to the ritual that gated it, in this transaction
            # (CHT-1405). Every status transition, the limbo auto-transition
            # included, comes through here.
            for rotation in rotations:
                await RitualService().record_ticket_rotation(rotation)

            # Handle labels via junction table
            if issue_in.label_ids is not None:
                await OxydeIssueLabel.objects.filter(issue_id=issue.id).delete()
                for label_id in dict.fromkeys(issue_in.label_ids):  # once each (CHT-1806)
                    await OxydeIssueLabel.objects.create(
                        issue_id=issue.id, label_id=label_id,
                    )

            # Add activity records
            for act_data in activities:
                await OxydeIssueActivity.objects.create(**act_data)

            if description_changed:
                revision = await self._snapshot_description_revision(issue, user_id)
                if mentions is not None:
                    # Those saved since the others were read, so of several
                    # edits at once that add the same person, one tells them.
                    since = await OxydeIssueDescriptionRevision.objects.filter(
                        issue_id=issue.id, version__gt=mentions.seen, version__lt=revision.version,
                    ).order_by("-version").all()
                    mentions = replace(mentions, before=[*(r.description for r in since), *mentions.before])
            if new_assignee_id or mentions is not None:
                said = await self._tell_whom_it_names(
                    issue, project, user_id, assignee_id=new_assignee_id, mentions=mentions,
                )

            # Deduct from sprint budget inside transaction (CHT-974 review fix)
            if needs_budget_deduction:
                await self._deduct_from_sprint_budget(issue, user_id)

            # A canceled ticket will never be claimed or closed: an intent
            # still waiting on its rituals ends here, saying so (CHT-2193).
            # Canceled again (canceled -> canceled) sweeps too: a ticket
            # canceled before this rule may still hold one (PR #720 review 1).
            if update_data.get("status") == IssueStatus.CANCELED:
                for intent in await OxydeTicketLimbo.objects.filter(
                    issue_id=issue.id, cleared_at=None,
                ).all():
                    await self._cancel_intent(intent, user_id, reason=TICKET_CANCELED_REASON)
                    canceled_intents.append(intent)

        if claim_on:
            # A synced inbox shows how far such work has got, and first.
            from app.services.inbox_service import InboxService
            await InboxService().touch_safely(
                issue_id=issue.id, ritual_id__in=[a.ritual_id for a in claim_on],
            )
        for intent, how in ended_intents:
            await self._broadcast_intent_event(
                issue, user_id, intent.limbo_type, how, extra={"intent_initiator_id": intent.requested_by_id},
            )

        if canceled_intents:
            for intent in canceled_intents:
                await self._broadcast_intent_event(
                    issue, user_id, intent.limbo_type, ActivityType.INTENT_CANCELED,
                    extra={"intent_initiator_id": intent.requested_by_id, "reason": TICKET_CANCELED_REASON},
                )
            # Nothing on the ticket waits on a decision now (as force-clear).
            try:
                from app.services.inbox_service import InboxService
                await InboxService().resolve_for_issue(issue.id, decisions_only=True)
            except Exception:
                logger.exception("Failed to resolve inbox entries after cancel issue=%s", issue.id)

        # The epic(s) this ticket belongs to, or belonged to, may move
        # (CHT-1901); and an epic told to follow its children again, or
        # just made an epic, takes its derived status now.
        rederive = []
        if "status" in update_data or "parent_id" in update_data:
            rederive += [old_parent_id, issue.parent_id]
        if follow_children or ("issue_type" in update_data and final_type == IssueType.EPIC):
            rederive.append(issue.id)
        if rederive:
            await self.rederive_parents(rederive, user_id)
        if was_open and issue.status in CLOSED_STATUSES:
            # Closed: a "nothing is left open under it" entry is answered.
            await self._settle_children_closed(issue.id)
        if was_open and old_parent_id and issue.parent_id != old_parent_id:
            # Moving an open ticket away can empty its old parent, and the
            # PATCH response only asks about a close (CHT-1909 review).
            await self.notify_children_closed(old_parent_id, user_id, "moved to another parent")

        if warnings is not None:
            warnings.extend(said)

        # Reload with relations
        return await self.get_by_id(issue.id)

    async def _description_mentions(
        self, description: str | None, project, author_id: str | None, *, before: str | None = None,
        issue_id: str | None = None,
    ) -> "_Mentions | None":
        """What it takes to tell whoever a description @mentions, read
        ahead of the transaction that saves it; None when it adds no
        @handle to ``before``, or there is nobody to say it is from. An
        edit gives ``issue_id``: its earlier descriptions are read and
        searched here, since a long history takes a while."""
        from app.services.inbox_service import adds_mentions, only_mentions
        from app.services.user_service import UserService

        if project is None or not author_id or not adds_mentions(description, before):
            return None
        author = await UserService().get_by_id(author_id)
        if author is None:
            return None
        directory = await MentionDirectory.for_team(project.team_id)
        if issue_id is None:
            return _Mentions(author, directory)
        earlier = await OxydeIssueDescriptionRevision.objects.filter(
            issue_id=issue_id,
        ).order_by("-version").limit(EARLIER_DESCRIPTIONS).all()
        if not earlier:
            return _Mentions(author, directory, [before])
        last, *others = earlier
        return _Mentions(
            author, directory, [last.description, only_mentions(r.description for r in others)], last.version,
        )

    async def _tell_whom_it_names(
        self, issue: OxydeIssue, project, actor_id: str | None, *,
        assignee_id: str | None, mentions: "_Mentions | None",
    ) -> list[str]:
        """The inbox entries a new or edited issue owes (CHT-2201): its new
        assignee's, and those of whoever its description @mentions, by a
        comment's rules; for an edit, only people no earlier text mentions
        (CHT-2270). The assignee is told once, by the assignment.

        Runs in the transaction that saves the issue, and lets its errors
        out: an assignment nobody was told of would answer as a success
        (CHT-2427). Returns the author's warnings about handles that
        reached nobody."""
        from app.services.inbox_service import InboxService, from_first_added_mention

        if assignee_id and project is not None:
            await self._notify_assignment(
                issue, actor_id, assignee_id, project=project, actor=mentions.author if mentions else None,
            )
        if mentions is None:
            return []
        inbox, before = InboxService(), mentions.before
        recipient_ids, warnings = await inbox.resolve_mentions(
            content=issue.description, team_id=project.team_id, author=mentions.author,
            project_id=issue.project_id, before=before, what="description", directory=mentions.directory,
        )
        await inbox.write_mention_entries(
            recipient_ids=[i for i in recipient_ids if i != assignee_id],
            content=from_first_added_mention(issue.description, before[0]) if before else issue.description,
            team_id=project.team_id, author=mentions.author, issue=issue,
        )
        return warnings

    async def _notify_assignment(self, issue, actor_id: str | None, assignee_id: str, *, project, actor=None) -> None:
        """CHT-1250: an inbox entry for the new assignee. Skips
        self-assignment (see InboxService.notify_assignment). `actor`,
        when the caller has it, saves the lookup."""
        from app.services.inbox_service import InboxService
        from app.services.user_service import UserService

        if actor is None and actor_id:
            actor = await UserService().get_by_id(actor_id)
        await InboxService().notify_assignment(
            issue=issue, project=project, assignee_id=assignee_id, assigned_by=actor,
        )

    async def _recorded_description(self, issue: OxydeIssue) -> str | None:
        """The description the newest revision recorded, which the
        revision invariant says is the stored one; the row's own value
        when it has no revisions."""
        newest = await OxydeIssueDescriptionRevision.objects.filter(
            issue_id=issue.id,
        ).order_by("-version").first()
        return newest.description if newest is not None else issue.description

    async def _next_description_revision_version(self, issue_id: str) -> int:
        """Compute the next description-revision number for an issue.

        Revision numbers are dense and monotonic per-issue. The UNIQUE
        (issue_id, version) index serializes concurrent appends — a
        duplicate-key error means two writers raced, and the loser
        retries in _snapshot_description_revision.
        """
        latest = await OxydeIssueDescriptionRevision.objects.filter(
            issue_id=issue_id
        ).max("version")
        return (latest or 0) + 1

    async def _snapshot_description_revision(
        self,
        issue: OxydeIssue,
        author_id: str | None,
    ) -> OxydeIssueDescriptionRevision:
        """Append a description-revision snapshot for the issue.

        Fail-loud inside the caller's atomic() block, same rationale as
        DocumentService._snapshot_revision: no silent history gaps.

        Retries on UNIQUE-constraint races (two writers both reading
        MAX(version)=N). The IssueService.create path is already
        wrapped in its own retry loop on a separate identifier-race,
        so this snapshot also benefits from that outer loop on create —
        the retry here covers the update path where there is no outer
        loop.

        Retrying inside the caller's still-open atomic() relies on
        SQLite not poisoning a transaction on statement failure: the
        failed INSERT is discarded and the transaction stays usable.
        Revisit if we ever move to Postgres, where an errored statement
        aborts the transaction until rollback (each attempt would need
        a savepoint).

        Revisions are uncapped and unpruned by conscious decision:
        bodies are kilobyte-scale and edits are human-paced at current
        scale, so the table stays small. Revisit if either changes.
        """
        last_error = None
        for _ in range(5):
            try:
                version = await self._next_description_revision_version(issue.id)
                return await OxydeIssueDescriptionRevision.objects.create(
                    issue_id=issue.id,
                    version=version,
                    description=issue.description,
                    author_id=author_id,
                )
            except IntegrityError as e:
                last_error = e
        raise last_error

    async def list_description_revisions(
        self, issue_id: str, skip: int = 0, limit: int = 100
    ) -> list[OxydeIssueDescriptionRevision]:
        """List description revisions for an issue, newest first."""
        return await OxydeIssueDescriptionRevision.objects.filter(
            issue_id=issue_id
        ).join("author").order_by("-version").offset(skip).limit(limit).all()

    async def get_description_revision(
        self, issue_id: str, version: int
    ) -> OxydeIssueDescriptionRevision | None:
        """Get a single description revision."""
        return await OxydeIssueDescriptionRevision.objects.filter(
            issue_id=issue_id, version=version
        ).join("author").first()

    async def list_activities(
        self, issue_id: str, skip: int = 0, limit: int = 50
    ) -> list[OxydeIssueActivity]:
        """List activities for an issue."""
        return await OxydeIssueActivity.objects.filter(
            issue_id=issue_id,
        ).join("user").order_by("-created_at").offset(skip).limit(limit).all()

    async def list_team_activities(
        self, team_id: str, skip: int = 0, limit: int = 50, project_id: str | None = None,
        *, issue_id: str | None = None, since: datetime | None = None,
        addressed_to: str | None = None, user_id: str | None = None,
    ) -> list:
        """List recent activities for a team, newest first.

        ``user_id`` keeps one principal's rows (an agent's logbook,
        CHT-2252; backed by ix_issue_activities_user_created).

        Optionally narrowed to a project, to one issue, and to rows
        created at or after ``since`` (what a `chaotic await` poll asks
        for, CHT-2244). Ordered by (created_at, id), newest first, so equal
        timestamps page deterministically. Backed by the issue_activities
        indexes of CHT-2240.

        ``addressed_to`` keeps only comments that reached that principal
        or reached nobody (CHT-2248): no recipient rows, or a row older
        than recipients (comment_id NULL), is a broadcast. A deleted
        comment is neither (its recipients went with it). Filtered in
        SQL, so LIMIT/OFFSET page the filtered rows.
        """
        # Raw SQL for multi-join: issue_activities → issues → projects (CHT-1166 tracks ORM migration)
        where = "p.team_id = ?"
        params: list = [team_id]
        if project_id:
            where += " AND i.project_id = ?"
            params.append(project_id)
        if issue_id:
            where += " AND ia.issue_id = ?"
            params.append(issue_id)
        if since is not None:
            where += " AND ia.created_at >= ?"
            params.append(since)
        if user_id:
            where += " AND ia.user_id = ?"
            params.append(user_id)
        if addressed_to is not None:
            where += (
                " AND ia.activity_type = ? AND ("
                "ia.comment_id IS NULL"
                " OR (NOT EXISTS (SELECT 1 FROM issue_comment_recipients r WHERE r.comment_id = ia.comment_id)"
                " AND EXISTS (SELECT 1 FROM issue_comments c WHERE c.id = ia.comment_id))"
                " OR EXISTS (SELECT 1 FROM issue_comment_recipients r"
                " WHERE r.comment_id = ia.comment_id AND r.user_id = ?))"
            )
            params.extend([ActivityType.COMMENTED.name, addressed_to])
        params.extend([limit, skip])
        rows = await execute_raw(
            "SELECT ia.* FROM issue_activities ia "
            "JOIN issues i ON ia.issue_id = i.id "
            "JOIN projects p ON i.project_id = p.id "
            f"WHERE {where} "
            "ORDER BY ia.created_at DESC, ia.id DESC LIMIT ? OFFSET ?",
            params,
        )
        if not rows:
            return []

        # Build activity objects with loaded relations
        activity_ids = [r["id"] for r in rows]
        activities = await OxydeIssueActivity.objects.filter(
            id__in=activity_ids,
        ).join("user", "issue").order_by("-created_at", "-id").all()

        return activities

    async def list_team_comments(
        self, team_id: str, skip: int = 0, limit: int = 50, project_id: str | None = None
    ) -> list[tuple]:
        """List recent issue comments for a team.

        Returns list of (comment, issue) tuples so the caller can
        access issue.identifier and issue.title.
        """
        rows = await execute_raw(
            "SELECT ic.id, ic.issue_id FROM issue_comments ic "
            "JOIN issues i ON ic.issue_id = i.id "
            "JOIN projects p ON i.project_id = p.id "
            "WHERE p.team_id = ? "
            + ("AND i.project_id = ? " if project_id else "")
            + "ORDER BY ic.created_at DESC LIMIT ? OFFSET ?",
            [team_id, *([project_id] if project_id else []), limit, skip],
        )
        if not rows:
            return []

        comment_ids = [r["id"] for r in rows]
        issue_ids = list({r["issue_id"] for r in rows})

        comments = await OxydeIssueComment.objects.filter(
            id__in=comment_ids,
        ).join("author").order_by("-created_at").all()

        issues = await OxydeIssue.objects.filter(id__in=issue_ids).all()
        issue_map = {i.id: i for i in issues}

        return [(c, issue_map.get(c.issue_id)) for c in comments]

    async def delete(self, issue, *, actor_id: str | None) -> None:
        """Delete an issue.

        The child-table deletes below are defense in depth, not a
        necessity: PRAGMA foreign_keys is ON on every connection Oxyde's
        driver opens (measured on the runtime and test connections;
        tests/test_infrastructure.py pins it, since nothing in this repo
        sets it and a driver change could flip it), so the schema's ON
        DELETE CASCADE rules fire and other services' delete() methods
        rely on them with no gap (CHT-1341). They stay here because the
        order is explicit and greppable, and because an issue's children
        span nine tables that a future migration could add to without
        a cascade.
        """
        parent_id = issue.parent_id
        was_open = issue.status not in CLOSED_STATUSES
        await self._delete_rows(issue)
        await self.rederive_parents([parent_id])
        if was_open:
            await self.notify_children_closed(parent_id, actor_id, "was deleted")

    async def _delete_rows(self, issue) -> None:
        """delete()'s writes, in one transaction."""
        from app.oxyde_models.attachment import OxydeAttachment
        from app.oxyde_models.ritual import OxydeRitualAttestation, OxydeRitualRejection

        async with atomic():
            # A project whose default epic this was stops defaulting
            # (CHT-1900); the column has no foreign key to do it.
            await OxydeProject.objects.filter(default_epic_id=issue.id).update(default_epic_id=None)
            await OxydeIssueComment.objects.filter(issue_id=issue.id).delete()
            await OxydeIssueActivity.objects.filter(issue_id=issue.id).delete()
            await OxydeIssueLabel.objects.filter(issue_id=issue.id).delete()
            await OxydeIssueRelation.objects.filter(issue_id=issue.id).delete()
            await OxydeIssueRelation.objects.filter(related_issue_id=issue.id).delete()
            await OxydeIssueDescriptionRevision.objects.filter(issue_id=issue.id).delete()
            # Attachment rows (CHT-1996); their blobs stay for the sweep,
            # dated now so its grace starts here.
            from app.services.attachment_service import AttachmentService
            await AttachmentService().release(issue_id=issue.id)
            await OxydeAttachment.objects.filter(issue_id=issue.id).delete()
            # Ritual attestations on this issue. Without explicit
            # cleanup, orphan attestations accumulate pointing at a
            # deleted issue.
            await OxydeRitualAttestation.objects.filter(issue_id=issue.id).delete()
            await OxydeRitualRejection.objects.filter(issue_id=issue.id).delete()
            # Limbo intents + blockers. Blockers go first so we don't
            # leave dangling rows when the parent table is cleared.
            limbos = await OxydeTicketLimbo.objects.filter(issue_id=issue.id).all()
            limbo_ids = [l.id for l in limbos]
            if limbo_ids:
                await OxydeTicketLimboBlocker.objects.filter(
                    limbo_id__in=limbo_ids
                ).delete()
            await OxydeTicketLimbo.objects.filter(issue_id=issue.id).delete()
            await issue.delete()

        # The issue's inbox entries point at nothing now: settle them so a
        # syncing client drops them (CHT-1607). Best-effort, after commit.
        try:
            from app.services.inbox_service import InboxService
            await InboxService().resolve_for_issue(issue.id)
        except Exception:
            logger.exception("Failed to resolve inbox entries of deleted issue=%s", issue.id)

    async def _label_ids_by_name(
        self, project_id: str | None, team_id: str | None
    ) -> dict[str, list[str]]:
        """Lowercased label name -> ids, for the team the list is in. A
        team can hold `Bug` and `bug` both; naming either means both."""
        if project_id:
            # The project's own team, whatever team_id says: a list
            # scoped to a project matches that project's labels.
            project = await OxydeProject.objects.get_or_none(id=project_id)
            team_id = project.team_id if project else None
        if not team_id:
            return {}
        by_name: dict[str, list[str]] = {}
        for row in await OxydeLabel.objects.filter(team_id=team_id).values("id", "name").all():
            by_name.setdefault(row["name"].lower(), []).append(row["id"])
        return by_name

    async def list_issues(
        self,
        project_id: str | None = None,
        team_id: str | None = None,
        skip: int = 0,
        limit: int = 100,
        statuses: list | None = None,
        priorities: list | None = None,
        issue_type=None,
        sprint_id: str | None = None,
        parent_id: str | None = None,
        assignee_id: str | None = None,
        search: str | None = None,
        sort_by: str | None = None,
        order: str | None = None,
        label_names: list[str] | None = None,
        label_match: str = "all",
        exclude_label_names: list[str] | None = None,
        exclude_statuses: list | None = None,
        exclude_priorities: list | None = None,
        exclude_assignee_ids: list[str] | None = None,
        exclude_issue_types: list | None = None,
    ) -> list[OxydeIssue]:
        """Unified issue listing with all filter options.

        ``label_match`` controls multi-``label_names`` semantics:
        ``"all"`` (default) requires an issue to carry every named label —
        the CLI's documented ``--label a,b`` contract; ``"any"`` requires
        at least one — the web UI's multi-select filter semantics
        (CHT-1212). Both match case-insensitively.

        Exclude filters (``exclude_*``) remove matching issues from the
        result set. For ``exclude_label_names``, an issue is removed if
        it carries *any* of the given labels (case-insensitive).
        """
        if not project_id and not team_id:
            raise ValueError("Must provide either project_id or team_id")

        # Build raw SQL for complex filtering
        conditions = []
        params = []

        if project_id:
            conditions.append("i.project_id = ?")
            params.append(project_id)
        else:
            conditions.append("p.team_id = ?")
            params.append(team_id)

        if statuses:
            status_vals = [s.name for s in statuses]
            placeholders = ",".join("?" for _ in status_vals)
            conditions.append(f"i.status IN ({placeholders})")
            params.extend(status_vals)

        if priorities:
            priority_vals = [p.name for p in priorities]
            placeholders = ",".join("?" for _ in priority_vals)
            conditions.append(f"i.priority IN ({placeholders})")
            params.extend(priority_vals)

        if issue_type:
            type_val = issue_type.name
            conditions.append("i.issue_type = ?")
            params.append(type_val)

        if sprint_id:
            if sprint_id == "no_sprint":
                conditions.append("i.sprint_id IS NULL")
            else:
                conditions.append("i.sprint_id = ?")
                params.append(sprint_id)

        if parent_id:
            conditions.append("i.parent_id = ?")
            params.append(parent_id)

        if assignee_id:
            if assignee_id == "unassigned":
                conditions.append("i.assignee_id IS NULL")
            else:
                conditions.append("i.assignee_id = ?")
                params.append(assignee_id)

        if search:
            conditions.append(
                "(i.title LIKE ? OR i.description LIKE ? OR i.identifier LIKE ?)"
            )
            pattern = f"%{search}%"
            params.extend([pattern, pattern, pattern])

        # Label names match without case. SQLite's LOWER() folds only
        # ASCII (LOWER('ÜBER') is 'Über'), so the names are resolved to
        # ids here, folding both sides in Python (CHT-1920).
        label_ids_by_name = (
            await self._label_ids_by_name(project_id=project_id, team_id=team_id)
            if label_names or exclude_label_names
            else {}
        )

        if label_names:
            if label_match == "any":
                # OR-of-names: single IN-based subquery — the web UI's
                # multi-select filter semantics (its pre-CHT-1212
                # client-side .filter() used .some()), consistent with
                # exclude_label_names' OR-of-names below.
                ids = [i for name in label_names for i in label_ids_by_name.get(name.lower(), [])]
                conditions.append(_issue_has_label_in(ids))
                params.extend(ids)
            else:
                # AND-per-name (default): the CLI documents `--label a,b`
                # as "issues must have ALL labels" and was the only
                # server-side consumer of this param before CHT-1212 —
                # its wire contract stays the default.
                for label_name in label_names:
                    ids = label_ids_by_name.get(label_name.lower(), [])
                    conditions.append(_issue_has_label_in(ids))
                    params.extend(ids)

        if exclude_statuses:
            status_vals = [s.name for s in exclude_statuses]
            placeholders = ",".join("?" for _ in status_vals)
            conditions.append(f"i.status NOT IN ({placeholders})")
            params.extend(status_vals)

        if exclude_priorities:
            priority_vals = [p.name for p in exclude_priorities]
            placeholders = ",".join("?" for _ in priority_vals)
            conditions.append(f"i.priority NOT IN ({placeholders})")
            params.extend(priority_vals)

        if exclude_issue_types:
            type_vals = [t.name for t in exclude_issue_types]
            placeholders = ",".join("?" for _ in type_vals)
            conditions.append(f"i.issue_type NOT IN ({placeholders})")
            params.extend(type_vals)

        if exclude_assignee_ids:
            real_ids = [a for a in exclude_assignee_ids if a != "unassigned"]
            exclude_unassigned = "unassigned" in exclude_assignee_ids
            if real_ids:
                placeholders = ",".join("?" for _ in real_ids)
                # NOT IN treats NULLs as unknown, so unassigned rows survive
                conditions.append(
                    f"(i.assignee_id IS NULL OR i.assignee_id NOT IN ({placeholders}))"
                )
                params.extend(real_ids)
            if exclude_unassigned:
                conditions.append("i.assignee_id IS NOT NULL")

        if exclude_label_names:
            # Drop issues carrying any of the named labels; a name no label
            # has excludes nothing
            ids = [i for name in exclude_label_names for i in label_ids_by_name.get(name.lower(), [])]
            if ids:
                conditions.append(f"NOT {_issue_has_label_in(ids)}")
                params.extend(ids)

        # Build query
        if team_id and not project_id:
            from_clause = "FROM issues i JOIN projects p ON i.project_id = p.id"
        else:
            from_clause = "FROM issues i"

        where_clause = " AND ".join(conditions) if conditions else "1=1"

        # Sorting: use SQL for simple fields, Python for semantic ordering
        needs_shuffle = sort_by == "random"
        python_sort_key = _SORT_PYTHON_KEYS.get(sort_by)
        if needs_shuffle or python_sort_key:
            # Fetch with a stable fallback order; re-sort in Python after
            order_clause = "ORDER BY i.created_at DESC"
        else:
            default_sort = "i.updated_at" if team_id else "i.created_at"
            sort_field = _SORT_SQL_FIELDS.get(sort_by, default_sort)
            direction = "ASC" if order == "asc" else "DESC"
            order_clause = f"ORDER BY {sort_field} {direction}"

        sql = f"SELECT i.id {from_clause} WHERE {where_clause} {order_clause} LIMIT ? OFFSET ?"
        params.extend([limit, skip])

        rows = await execute_raw(sql, params)
        if not rows:
            return []

        # Fetch full issue objects with creator and labels
        issue_ids = [r["id"] for r in rows]
        issues = await OxydeIssue.objects.filter(
            id__in=issue_ids,
        ).join("creator").prefetch("labels").all()

        if needs_shuffle:
            random.shuffle(issues)
        elif python_sort_key:
            reverse = order != "asc"
            issues.sort(key=python_sort_key, reverse=reverse)
        else:
            # Preserve sort order from SQL
            id_order = {iid: idx for idx, iid in enumerate(issue_ids)}
            issues.sort(key=lambda i: id_order.get(i.id, 0))

        return issues

    async def release_expired_leases(
        self, project_id: str | None = None, team_id: str | None = None,
        scan_limit: int = 50,
    ) -> list[OxydeIssue]:
        """Lazily auto-release issues whose claim lease has expired (CHT-1246).

        No cron: this is called inline at the top of every read path that
        could otherwise surface a stale claim -- list_ready_issues below,
        plus get_by_id/the identifier lookup/list_issues/team-activity-feed
        callers in api/issues.py -- same lazy, on-read, loud shape as
        RitualService._cleanup_orphaned_ticket_limbo's orphan cleanup.
        The activity-feed placement is what lets `chaotic await issue X
        --type lease_expired` self-trigger (PR #217 review finding 2):
        await polls that feed, so the poll itself runs the sweep.

        Reverts status to TODO, clears lease_expires_at, and writes one
        LEASE_EXPIRED activity per released issue. The assignee stays: the
        lease ends the claim, not the ownership (CHT-2009), so a principal
        that paused (a rate limit, a restart, the night) still finds its
        tickets assigned to it. Without a live lease, another principal's
        `issue start` takes the ticket over (the claim guard protects only
        a valid lease). An owner that can no longer be assigned work in
        the project (deactivated, or out of the team or project) is
        unassigned instead, so its tickets return to the ready queue.
        Best-effort per issue: one issue's release failing (logged) never
        blocks the others or the caller's read. ``scan_limit`` bounds the
        work done on any single read (the partial index from migration
        0011 keeps the scan itself cheap); a pathological backlog of
        expired leases drains across successive reads instead of stalling
        one of them.
        """
        if not project_id and not team_id:
            raise ValueError("Must provide either project_id or team_id")

        now = datetime.now(timezone.utc)
        if project_id:
            rows = await execute_raw(
                "SELECT id FROM issues WHERE project_id = ? AND status = 'IN_PROGRESS' "
                "AND lease_expires_at IS NOT NULL AND lease_expires_at < ? LIMIT ?",
                [project_id, now, scan_limit],
            )
        else:
            rows = await execute_raw(
                "SELECT i.id FROM issues i JOIN projects p ON i.project_id = p.id "
                "WHERE p.team_id = ? AND i.status = 'IN_PROGRESS' "
                "AND i.lease_expires_at IS NOT NULL AND i.lease_expires_at < ? LIMIT ?",
                [team_id, now, scan_limit],
            )
        if not rows:
            return []

        released = []
        for row in rows:
            # Re-fetch under a fresh read: a heartbeat or reassignment may
            # have landed between the scan above and here; the CAS inside
            # _release_expired_lease is the real serializer either way
            # (a CAS-lost row returns None and is simply not ours to
            # report -- whoever won already emitted the activity).
            issue = await self.get_by_id(row["id"])
            if (
                issue is None
                or issue.status != IssueStatus.IN_PROGRESS
                or issue.lease_expires_at is None
                or issue.lease_expires_at >= now
            ):
                continue
            try:
                updated = await self._release_expired_lease(issue, now)
            except Exception:
                logger.exception("Failed to release expired lease for issue=%s", issue.id)
                continue
            if updated is not None:
                released.append(updated)
        return released

    async def release_lease_if_expired(self, issue: OxydeIssue | None) -> OxydeIssue | None:
        """Single-issue variant of the lazy release check (CHT-1246),
        for read paths keyed on one issue (GET /issues/{id}, GET by
        identifier) that don't need a full project/team scan just to
        check one row. Returns the issue unchanged if its lease (if any)
        hasn't expired, or the current (released -- by us or by a
        concurrent winner) issue if it had. Best-effort: a release
        failure is logged and the original issue is returned rather than
        failing the caller's read.
        """
        if issue is None:
            return None
        if issue.status != IssueStatus.IN_PROGRESS or issue.lease_expires_at is None:
            return issue
        if issue.lease_expires_at >= datetime.now(timezone.utc):
            return issue
        try:
            released = await self._release_expired_lease(issue, datetime.now(timezone.utc))
            if released is not None:
                return released
            # CAS-lost: another releaser (or a heartbeat) got there first.
            # Return the current row so the caller's read reflects it.
            return await self.get_by_id(issue.id)
        except Exception:
            logger.exception("Failed to release expired lease for issue=%s", issue.id)
            return issue

    async def _release_expired_lease(self, issue, now: datetime) -> OxydeIssue | None:
        """Revert one expired-lease issue to TODO, still assigned, loudly.

        Compare-and-set (PR #217 review finding 3, same shape as
        RitualService._approve_atomic): the write is guarded by "still
        IN_PROGRESS with a still-expired lease", so of N concurrent
        readers hitting the same expired lease exactly one performs the
        release and emits the one LEASE_EXPIRED activity + broadcast for
        the one logical expiry event; the rest match zero rows and
        return None. A concurrent heartbeat also wins against us here
        (lease_expires_at moves past ``now``), correctly aborting the
        release. End-state idempotence was already guaranteed; this
        makes the *side effects* exactly-once too.
        """
        # An owner who can no longer be assigned work here (deactivated,
        # or out of the team or project) would strand the ticket outside
        # every default ready queue, so that one release still unassigns
        # (CHT-2009). Anyone else keeps the ticket.
        keep_owner = issue.assignee_id is None or await self._can_hold(issue.assignee_id, issue.project_id)

        async with atomic():
            # Raw SQL rather than the ORM filter: the expiry comparison
            # must live inside the guarded UPDATE itself. RETURNING gives us the row count (SQLite >= 3.35,
            # already required by this codebase's Python floor). The
            # datetime param serializes exactly like the scan query in
            # release_expired_leases, which is proven against stored rows.
            # Also conditional on the assignee read: the activity is
            # credited to the holder whose lease lapsed, and keep_owner was
            # decided for that holder. A reassignment in between makes this
            # match nothing, and the next read releases it afresh.
            old_assignee_id = issue.assignee_id
            won = await execute_raw(
                "UPDATE issues SET status = 'TODO', "
                + ("" if keep_owner else "assignee_id = NULL, ")
                + "lease_expires_at = NULL, updated_at = ? "
                "WHERE id = ? AND status = 'IN_PROGRESS' AND assignee_id IS ? "
                "AND lease_expires_at IS NOT NULL AND lease_expires_at < ? "
                "RETURNING id",
                [now, issue.id, old_assignee_id, now],
            )
            if not won:
                return None
            await OxydeIssueActivity.objects.create(
                issue_id=issue.id,
                user_id=old_assignee_id,
                activity_type=ActivityType.LEASE_EXPIRED,
                field_name="status",
                old_value=activity_value(IssueStatus.IN_PROGRESS),
                new_value=activity_value(IssueStatus.TODO),
            )

        # Its epic may have had this as its only active child (CHT-1901).
        await self.rederive_parents([issue.parent_id], old_assignee_id)
        updated = await self.get_by_id(issue.id)
        logger.info(
            "Released expired lease for issue=%s (identifier=%s, held by %s, %s)",
            issue.id, updated.identifier if updated else issue.id, old_assignee_id,
            "still assigned" if keep_owner else "unassigned: it can no longer hold the ticket",
        )
        await self._broadcast_issue_updated(updated)
        return updated

    async def list_ready_issues(
        self,
        project_id: str | None = None,
        team_id: str | None = None,
        assignee_id: str | None = None,
        limit: int = 50,
        lapsed: bool = False,
    ) -> list[OxydeIssue]:
        """'What can I start right now' -- Beads' bd-ready equivalent (CHT-1245).

        Open (BACKLOG/TODO, or TODO alone in a project whose
        ``ready_statuses`` says so, CHT-2357), unblocked (no unresolved
        incoming BLOCKS relation), sorted urgent-first then oldest-first within a
        priority tier. ``assignee_id`` is a plain filter, not a
        CLI-flag translator: pass ``None`` for "unassigned only" (the
        default 'ready' semantics -- claimed work isn't ready), a user
        id to restrict to that principal's own assigned-but-not-started
        issues (``--mine``), or the sentinel ``"any"`` to widen to all
        issues regardless of assignee (``--include-assigned``).

        ``lapsed`` narrows any of these to tickets somebody holds only
        because their claim ran out (CHT-2010): still assigned, and
        nothing has happened to the status or the assignee since the
        release; and claimed by them, not started for them. That is read off the ticket's own history, which the
        release writes, so a ticket assigned on purpose never matches,
        and one that lapsed before this was asked does.

        Epics are excluded (PR #217 review finding 5): an epic is a
        container for work, not work -- a fleet agent should never
        'start' one. Its sub-issues surface individually on their own
        merits. So are tickets with one of their project's
        ``never_ready_labels`` (CHT-2150).

        Lazily releases expired leases in this scope first (CHT-1246) so
        an issue whose lease just expired can appear as ready in this
        same call, not just the next one.

        Deliberately does not push ``limit`` into the SQL query before
        sorting (unlike list_issues' pagination-oriented approach): the
        whole point of 'ready' is a correct global priority ordering
        within the queried scope, so every matching row is fetched and
        sorted in Python, then sliced to ``limit``.
        """
        if not project_id and not team_id:
            raise ValueError("Must provide either project_id or team_id")

        await self.release_expired_leases(project_id=project_id, team_id=team_id)

        conditions = [
            # Each issue follows its own project's setting, team-wide too.
            "(i.status = 'TODO' OR (i.status = 'BACKLOG' AND p.ready_statuses != 'TODO'))",
            # Epics are containers, not startable work (finding 5).
            "i.issue_type != 'EPIC'",
        ]
        params: list = []
        # Nor what a label keeps out, in the projects that say so
        # (CHT-2150). Read once, from the settings: `issue_labels` has no
        # index by issue, so asking it per ticket is quadratic.
        held = """i.id NOT IN (
            SELECT il.issue_id FROM projects hp
            JOIN json_each(hp.never_ready_labels) never
            JOIN labels l ON l.team_id = hp.team_id AND l.name = never.value
            JOIN issue_labels il ON il.label_id = l.id
            JOIN issues h ON h.id = il.issue_id AND h.project_id = hp.id
            WHERE hp.never_ready_labels IS NOT NULL AND """ + ("hp.id = ?" if project_id else "hp.team_id = ?") + ")"
        params.append(project_id or team_id)
        if assignee_id and assignee_id != "any":
            # Its holder may resume what they had started (_may_resume).
            held = f"({held} OR (i.status = 'TODO' AND {_LEASE_LAPSED}))"
        conditions.append(held)
        if project_id:
            conditions.append("i.project_id = ?")
            params.append(project_id)
        else:
            conditions.append("p.team_id = ?")
            params.append(team_id)
        from_clause = "FROM issues i JOIN projects p ON i.project_id = p.id"

        if assignee_id == "any":
            pass  # --include-assigned: no assignee filter
        elif assignee_id:
            conditions.append("i.assignee_id = ?")
            params.append(assignee_id)
        else:
            conditions.append("i.assignee_id IS NULL")
        if lapsed:
            conditions.append(f"i.assignee_id IS NOT NULL AND {_LEASE_LAPSED} AND {_HOLDER_CLAIMED}")

        conditions.append("""NOT EXISTS (
            SELECT 1 FROM issue_relations ir
            JOIN issues blocker ON ir.issue_id = blocker.id
            WHERE ir.related_issue_id = i.id
              AND ir.relation_type = 'BLOCKS'
              AND blocker.status NOT IN ('DONE', 'CANCELED')
        )""")

        where_clause = " AND ".join(conditions)
        sql = f"SELECT i.id {from_clause} WHERE {where_clause}"

        rows = await execute_raw(sql, params)
        if not rows:
            return []

        issue_ids = [r["id"] for r in rows]
        issues = await OxydeIssue.objects.filter(
            id__in=issue_ids,
        ).join("creator").prefetch("labels").all()

        issues.sort(key=_SORT_PYTHON_KEYS["priority"])
        return issues[:limit]

    async def list_by_project(
        self,
        project_id: str,
        skip: int = 0,
        limit: int = 100,
        statuses=None,
        priorities=None,
        issue_type=None,
        sprint_id: str | None = None,
        parent_id: str | None = None,
        assignee_id: str | None = None,
        search: str | None = None,
        sort_by: str | None = None,
        order: str | None = None,
    ):
        """List issues for a project. DEPRECATED: Use list_issues() instead."""
        return await self.list_issues(
            project_id=project_id, skip=skip, limit=limit,
            statuses=statuses, priorities=priorities, issue_type=issue_type,
            sprint_id=sprint_id, parent_id=parent_id, assignee_id=assignee_id,
            search=search, sort_by=sort_by, order=order,
        )

    async def list_by_sprint(
        self, sprint_id: str, skip: int = 0, limit: int = 100,
        issue_type=None,
        sort_by: str | None = None, order: str | None = None,
    ) -> list[OxydeIssue]:
        """List issues for a sprint."""
        conditions = ["i.sprint_id = ?"]
        params = [sprint_id]

        if issue_type:
            type_val = issue_type.name
            conditions.append("i.issue_type = ?")
            params.append(type_val)

        where_clause = " AND ".join(conditions)
        needs_shuffle = sort_by == "random"
        python_sort_key = _SORT_PYTHON_KEYS.get(sort_by)
        if needs_shuffle or python_sort_key:
            order_clause = "ORDER BY i.created_at DESC"
        else:
            sort_field = _SORT_SQL_FIELDS.get(sort_by, "i.created_at")
            direction = "ASC" if order == "asc" else "DESC"
            order_clause = f"ORDER BY {sort_field} {direction}"

        rows = await execute_raw(
            f"SELECT i.id FROM issues i WHERE {where_clause} {order_clause} LIMIT ? OFFSET ?",
            params + [limit, skip],
        )
        if not rows:
            return []

        issue_ids = [r["id"] for r in rows]
        issues = await OxydeIssue.objects.filter(id__in=issue_ids).join("creator").prefetch("labels").all()

        if needs_shuffle:
            random.shuffle(issues)
        elif python_sort_key:
            reverse = order != "asc"
            issues.sort(key=python_sort_key, reverse=reverse)
        else:
            id_order = {iid: idx for idx, iid in enumerate(issue_ids)}
            issues.sort(key=lambda i: id_order.get(i.id, 0))

        return issues

    async def list_by_assignee(
        self, user_id: str, skip: int = 0, limit: int = 100,
        statuses=None, priorities=None, issue_type=None,
        team_ids: list[str] | None = None,
        sort_by: str | None = None, order: str | None = None,
        project_id: str | None = None,
    ) -> list[OxydeIssue]:
        """List issues assigned to a user, optionally scoped to specific
        teams and/or one project (a project-scoped agent's, CHT-1780)."""
        conditions = ["i.assignee_id = ?"]
        params = [user_id]

        if project_id:
            conditions.append("i.project_id = ?")
            params.append(project_id)

        if team_ids:
            placeholders = ",".join("?" for _ in team_ids)
            conditions.append(f"p.team_id IN ({placeholders})")
            params.extend(team_ids)

        if statuses:
            status_vals = [s.name for s in statuses]
            placeholders = ",".join("?" for _ in status_vals)
            conditions.append(f"i.status IN ({placeholders})")
            params.extend(status_vals)

        if priorities:
            priority_vals = [p.name for p in priorities]
            placeholders = ",".join("?" for _ in priority_vals)
            conditions.append(f"i.priority IN ({placeholders})")
            params.extend(priority_vals)

        if issue_type:
            type_val = issue_type.name
            conditions.append("i.issue_type = ?")
            params.append(type_val)

        where_clause = " AND ".join(conditions)
        from_clause = "FROM issues i JOIN projects p ON i.project_id = p.id" if team_ids else "FROM issues i"

        needs_shuffle = sort_by == "random"
        if needs_shuffle:
            order_clause = "ORDER BY i.created_at DESC"
        else:
            sort_field = _SORT_SQL_FIELDS.get(sort_by, "i.created_at")
            direction = "ASC" if order == "asc" else "DESC"
            order_clause = f"ORDER BY {sort_field} {direction}"

        rows = await execute_raw(
            f"SELECT i.id {from_clause} WHERE {where_clause} {order_clause} LIMIT ? OFFSET ?",
            params + [limit, skip],
        )
        if not rows:
            return []

        issue_ids = [r["id"] for r in rows]
        issues = await OxydeIssue.objects.filter(id__in=issue_ids).join("creator").prefetch("labels").all()
        id_order = {iid: idx for idx, iid in enumerate(issue_ids)}
        issues.sort(key=lambda i: id_order.get(i.id, 0))

        if needs_shuffle:
            random.shuffle(issues)

        return issues

    async def list_by_team(
        self,
        team_id: str,
        skip: int = 0,
        limit: int = 100,
        statuses=None,
        priorities=None,
        issue_type=None,
        assignee_id: str | None = None,
        sprint_id: str | None = None,
        search: str | None = None,
        sort_by: str | None = None,
        order: str | None = None,
    ):
        """List all issues for a team. DEPRECATED: Use list_issues() instead."""
        return await self.list_issues(
            team_id=team_id, skip=skip, limit=limit,
            statuses=statuses, priorities=priorities, issue_type=issue_type,
            assignee_id=assignee_id, sprint_id=sprint_id, search=search,
            sort_by=sort_by, order=order,
        )

    async def search(
        self,
        team_id: str,
        query: str,
        skip: int = 0,
        limit: int = 50,
        project_id: str | None = None,
        statuses: list[IssueStatus] | None = None,
    ) -> list[OxydeIssue]:
        """Search issues by title, description, or identifier."""
        pattern = f"%{query}%"
        conditions = [
            "p.team_id = ?",
            "(i.title LIKE ? OR i.description LIKE ? OR i.identifier LIKE ?)",
        ]
        params = [team_id, pattern, pattern, pattern]

        if project_id:
            conditions.append("i.project_id = ?")
            params.append(project_id)

        if statuses:
            conditions.append(f"i.status IN ({', '.join('?' * len(statuses))})")
            params.extend(s.name for s in statuses)

        where_clause = " AND ".join(conditions)
        rows = await execute_raw(
            f"SELECT i.id FROM issues i JOIN projects p ON i.project_id = p.id "
            f"WHERE {where_clause} ORDER BY i.updated_at DESC LIMIT ? OFFSET ?",
            params + [limit, skip],
        )
        if not rows:
            return []

        issue_ids = [r["id"] for r in rows]
        issues = await OxydeIssue.objects.filter(id__in=issue_ids).join("creator").prefetch("labels").all()
        id_order = {iid: idx for idx, iid in enumerate(issue_ids)}
        issues.sort(key=lambda i: id_order.get(i.id, 0))
        return issues

    # Comment operations
    async def create_comment(
        self, issue_id: str, comment_in: IssueCommentCreate, author_id: str,
        *, warnings: list[str] | None = None,
    ) -> OxydeIssueComment:
        """Create a comment on an issue. `warnings`, when given, receives
        the author's @mention warnings (CHT-1735, see resolve_mentions).

        Who the comment's @mentions reach is resolved once, just before,
        and recorded in the comment's own transaction
        (OxydeIssueCommentRecipient, CHT-2247), so `await --for-me` never
        sees the comment before its recipients. Their inbox entries are
        written in it too: a comment is saved with everyone it mentions
        told, or not at all, and the author can post it again (CHT-2427).
        """
        from app.services.inbox_service import InboxService

        inbox = InboxService()
        # Resolved before the transaction: it only reads, and inside it
        # every other writer would wait on the directory queries behind
        # SQLite's write lock (PR #643 review).
        recipient_ids: list[str] = []
        mention_warnings: list[str] = []
        issue, project, author = await self._comment_context(issue_id, author_id)
        if issue is not None:
            recipient_ids, mention_warnings = await inbox.resolve_mentions(
                content=comment_in.content, team_id=project.team_id, author=author,
                project_id=issue.project_id,
            )
        async with atomic():
            comment = await OxydeIssueComment.objects.create(
                issue_id=issue_id,
                author_id=author_id,
                content=comment_in.content,
            )
            for user_id in recipient_ids:
                await OxydeIssueCommentRecipient.objects.create(comment_id=comment.id, user_id=user_id)
            await OxydeIssueActivity.objects.create(
                issue_id=issue_id,
                user_id=author_id,
                activity_type=ActivityType.COMMENTED,
                field_name="comment",
                new_value=comment_in.content,
                comment_id=comment.id,
            )
            if issue is not None:
                await inbox.write_mention_entries(
                    recipient_ids=recipient_ids, content=comment_in.content,
                    team_id=project.team_id, author=author, issue=issue,
                )
        await comment.refresh()
        if warnings is not None:
            warnings.extend(mention_warnings)

        return await self.get_comment_by_id(comment.id)

    async def _comment_context(self, issue_id: str, author_id: str):
        """The issue, its project and the author a comment's mentions are
        resolved against; (None, None, None) when any is gone."""
        from app.services.user_service import UserService

        issue = await self.get_by_id(issue_id)
        if issue is None:
            return None, None, None
        project = await OxydeProject.objects.get_or_none(id=issue.project_id)
        if project is None:
            return None, None, None
        author = await UserService().get_by_id(author_id)
        if author is None:
            return None, None, None
        return issue, project, author

    async def comment_recipients(self, comment_ids: list[str]) -> dict[str, list[tuple[str, str]]]:
        """(id, name) of whom each comment reached (CHT-2247), by comment
        id, in name order; recipients since deleted are left out. In
        chunks: a comment list has no upper bound."""
        out: dict[str, list[tuple[str, str]]] = {}
        for i in range(0, len(comment_ids), 500):
            chunk = comment_ids[i:i + 500]
            marks = ",".join("?" * len(chunk))
            rows = await execute_raw(
                "SELECT r.comment_id, u.id, u.name FROM issue_comment_recipients r"
                " JOIN users u ON u.id = r.user_id"
                f" WHERE r.comment_id IN ({marks}) ORDER BY u.name, u.id",
                chunk,
            )
            for row in rows:
                out.setdefault(row["comment_id"], []).append((row["id"], row["name"]))
        return out

    async def get_comment_activity(self, issue_id: str, comment_id: str) -> OxydeIssueActivity | None:
        """The COMMENTED history row of a comment on this issue, which
        outlives the comment (CHT-2247)."""
        return await OxydeIssueActivity.objects.filter(issue_id=issue_id, comment_id=comment_id).first()

    async def get_comment_by_id(self, comment_id: str) -> OxydeIssueComment | None:
        """Get comment by ID."""
        return await OxydeIssueComment.objects.filter(
            id=comment_id,
        ).join("author").first()

    async def update_comment(
        self, comment, comment_in: IssueCommentUpdate
    ) -> OxydeIssueComment:
        """Update a comment, and the text its history row shows."""
        async with atomic():
            await self._rewrite_comment_activity(comment, comment_in.content)
            comment.content = comment_in.content
            comment.updated_at = datetime.now(timezone.utc)
            await comment.save(update_fields={"content", "updated_at"})
        await comment.refresh()
        return await self.get_comment_by_id(comment.id)

    async def delete_comment(self, comment) -> None:
        """Delete a comment. Its history row stays, without the text."""
        async with atomic():
            await self._rewrite_comment_activity(comment, None)
            await comment.delete()

    @staticmethod
    async def _rewrite_comment_activity(comment, text: str | None) -> None:
        """The COMMENTED row holds a copy of the comment: make it ``text``,
        or a retracted secret would live on in the activity feed (CHT-2255)."""
        rows = OxydeIssueActivity.objects.filter(issue_id=comment.issue_id, activity_type=ActivityType.COMMENTED)
        if await rows.filter(comment_id=comment.id).update(new_value=text):
            return
        # A row from before CHT-2247 names no comment, but it was written in
        # the same moment, just after it. Not matched by text: that may
        # have been edited since, or be another comment's as well.
        row = await rows.filter(
            comment_id=None, user_id=comment.author_id, created_at__gte=comment.created_at,
            created_at__lt=comment.created_at + timedelta(seconds=2),
        ).order_by("created_at", "id").first()
        if row is not None:
            await OxydeIssueActivity.objects.filter(id=row.id).update(new_value=text)

    async def list_comments(
        self, issue_id: str, skip: int = 0, limit: int = 100,
        *, after=None, since: datetime | None = None, newest: bool = False,
    ) -> list[OxydeIssueComment]:
        """List comments for an issue, oldest first. ``newest`` takes the
        page from the newest end instead, in the same order (CHT-2388).

        ``id`` breaks ties on ``created_at`` so that paging with ``skip``
        is stable: without it, two comments sharing a timestamp could swap
        places between two OFFSET queries and one of them never arrive
        (CHT-2064).

        ``after`` (a comment of this issue) keeps those strictly after it
        in that same order, so the last one read is a cursor that neither
        repeats nor skips a comment posted at the same instant;
        ``since`` keeps those created at or after a time (CHT-2249).
        """
        query = OxydeIssueComment.objects.filter(issue_id=issue_id)
        if after is None and since is None:
            order = ("-created_at", "-id") if newest else ("created_at", "id")
            page = await query.join("author").order_by(*order).offset(skip).limit(limit).all()
            return page[::-1] if newest else page
        # Raw for the (created_at, id) row comparison, which the ORM has
        # no lookup for on a text id.
        where, params = "issue_id = ?", [issue_id]
        if after is not None:
            # Against the cursor row's own stored created_at: a bound
            # datetime need not be formatted as the column is (a whole
            # second binds without ".000000"), and text comparison
            # would then never move past it.
            where += (
                " AND (created_at, id) > "
                "(SELECT created_at, id FROM issue_comments WHERE id = ?)"
            )
            params.append(after.id)
        if since is not None:
            where += " AND created_at >= ?"
            params.append(since)
        order = "created_at DESC, id DESC" if newest else "created_at, id"
        rows = await execute_raw(
            f"SELECT id FROM issue_comments WHERE {where} ORDER BY {order} LIMIT ? OFFSET ?",
            [*params, limit, skip],
        )
        if not rows:
            return []
        ids = [r["id"] for r in rows]
        return await query.filter(id__in=ids).join("author").order_by("created_at", "id").all()

    async def list_sub_issues(
        self, parent_id: str, skip: int = 0, limit: int = 100
    ) -> list[OxydeIssue]:
        """List sub-issues for an issue."""
        return await OxydeIssue.objects.filter(
            parent_id=parent_id,
        ).join("creator").prefetch("labels").order_by("created_at").offset(skip).limit(limit).all()

    # Label operations
    async def create_label(self, label_in: LabelCreate, team_id: str) -> OxydeLabel:
        """Create a label, idempotently on (team_id, name).

        Unlike create_project, this had no duplicate-name check at all
        before -- any client retry after a dropped response created a
        second label with the same name in the same team, silently. A
        DB-level UNIQUE(team_id, name) index (migration 0008) backstops
        it: on IntegrityError, return the existing row instead of a 500,
        mirroring IssueService.create_relation's fallback.
        """
        try:
            return await OxydeLabel.objects.create(
                team_id=team_id,
                name=label_in.name,
                color=label_in.color,
                description=label_in.description,
            )
        except IntegrityError:
            existing = await OxydeLabel.objects.filter(
                team_id=team_id, name=label_in.name,
            ).first()
            if existing is not None:
                return existing
            raise

    async def get_label_by_id(self, label_id: str) -> OxydeLabel | None:
        """Get label by ID."""
        return await OxydeLabel.objects.get_or_none(id=label_id)

    async def update_label(self, label, label_in: LabelUpdate) -> tuple[OxydeLabel, list]:
        """Update a label. Also returns the projects whose settings named
        it and follow its rename."""
        update_data = label_in.model_dump(exclude_unset=True)
        renamed_in: list = []
        async with atomic():
            # Its name now, not as read before this: another rename may
            # have landed since, and the projects hold that one (CHT-2150).
            await self._take_relation_write_lock()
            now = await OxydeLabel.objects.get_or_none(id=label.id)
            old_name = now.name if now else label.name
            for field, value in update_data.items():
                setattr(label, field, value)
            await label.save(update_fields=set(update_data.keys()))
            if label.name != old_name:
                from app.services.project_service import ProjectService
                renamed_in = await ProjectService.rename_never_ready_label(label.team_id, old_name, label.name)
        await label.refresh()
        return label, renamed_in

    async def delete_label(self, label) -> list:
        """Delete a label. Returns the projects whose settings named it."""
        from app.services.project_service import ProjectService

        async with atomic():
            await self._take_relation_write_lock()
            now = await OxydeLabel.objects.get_or_none(id=label.id)
            await OxydeIssueLabel.objects.filter(label_id=label.id).delete()
            await label.delete()
            return await ProjectService.rename_never_ready_label(
                label.team_id, now.name if now else label.name, None,
            )

    async def list_labels(
        self, team_id: str, skip: int = 0, limit: int = 100
    ) -> list[OxydeLabel]:
        """List labels for a team."""
        return await OxydeLabel.objects.filter(
            team_id=team_id,
        ).order_by("name").offset(skip).limit(limit).all()

    # Issue Relations
    BLOCKS_GRAPH_LIMIT = 5000

    async def _take_relation_write_lock(self) -> None:
        """Take SQLite's database-wide writer lock now, before reading.

        ``atomic()`` itself does this since CHT-1411, so here it only says
        that the reads below depend on it. Why they do: Oxyde begins a
        deferred transaction, and one that reads first would only get the
        writer lock at its first write; two
        transactions can both read the same graph and both insert. A
        zero-row UPDATE is a write statement, so it takes the lock (or
        waits, up to the pool's busy_timeout, for the holder to commit)
        without changing anything, and every read after it sees the
        previous writer's commit (CHT-1311).

        This only waits when it is the transaction's FIRST statement. A
        transaction that has already read holds a snapshot, and SQLite
        refuses to upgrade it once another writer has committed
        (SQLITE_BUSY_SNAPSHOT, immediately, no wait: the CHT-1411 case),
        so the caller must open the transaction itself, which
        create_relation does and asserts.
        """
        await execute_raw("UPDATE issue_relations SET relation_type = relation_type WHERE 0")

    async def _reject_blocking_cycle(self, issue_id: str, related_issue_id: str) -> None:
        """A new "X blocks Y" edge closes a cycle iff Y already
        (transitively) blocks X -- and any BLOCKS cycle is a permanent
        deadlock, because list_ready_issues treats an issue with a
        non-DONE incoming BLOCKS as never-ready, so no issue in the cycle
        can ever start (CHT-298). Walk the existing BLOCKS graph forward
        from Y; if it reaches X, refuse. Visited-guarded and bounded so
        pre-existing corruption cannot loop forever.

        The edge list is fetched in one query and walked in memory: this
        runs under the database-wide writer lock (every other writer
        waits behind it), so the walk must not cost a round trip per
        node."""
        rows = await execute_raw(
            "SELECT issue_id, related_issue_id FROM issue_relations WHERE relation_type = ?",
            [IssueRelationType.BLOCKS.name],
        )
        blocks: dict[str, list[str]] = {}
        for row in rows:
            blocks.setdefault(row["issue_id"], []).append(row["related_issue_id"])
        frontier = [related_issue_id]
        visited: set[str] = set()
        while frontier:
            if len(visited) > self.BLOCKS_GRAPH_LIMIT:
                raise RelationCycleError(
                    "Blocks graph too large to validate (possible pre-existing cycle)"
                )
            node = frontier.pop()
            if node == issue_id:
                raise RelationCycleError("Cannot create relation: would close a blocking cycle")
            if node in visited:
                continue
            visited.add(node)
            frontier.extend(blocks.get(node, ()))

    async def _drop_reverse_relates_to(self, issue_id: str, related_issue_id: str) -> None:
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
        self, issue_id: str, relation_in: IssueRelationCreate
    ) -> OxydeIssueRelation:
        """Create a relationship between two issues, idempotently, refusing
        a BLOCKS edge that would close a cycle.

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
            # See _take_relation_write_lock: inside a transaction that has
            # already read, the lock cannot wait, it fails.
            raise RuntimeError("create_relation must open its own transaction (CHT-1311)")
        async with atomic():
            await self._take_relation_write_lock()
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
                if requested == IssueRelationType.BLOCKS:
                    await self._reject_blocking_cycle(issue_id, relation_in.related_issue_id)
                await OxydeIssueRelation.objects.filter(id=existing.id).update(
                    relation_type=requested,
                )
                existing.relation_type = requested
                await self._drop_reverse_relates_to(issue_id, relation_in.related_issue_id)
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
            if relation_in.relation_type == IssueRelationType.BLOCKS:
                await self._reject_blocking_cycle(issue_id, relation_in.related_issue_id)
            try:
                created = await OxydeIssueRelation.objects.create(
                    issue_id=issue_id,
                    related_issue_id=relation_in.related_issue_id,
                    relation_type=relation_in.relation_type,
                )
                if requested != IssueRelationType.RELATES_TO:
                    await self._drop_reverse_relates_to(issue_id, relation_in.related_issue_id)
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

    async def get_relation_by_id(self, relation_id: str) -> OxydeIssueRelation | None:
        """Get relation by ID."""
        return await OxydeIssueRelation.objects.get_or_none(id=relation_id)

    async def delete_relation(self, relation) -> None:
        """Delete a relation."""
        await relation.delete()

    # Cross-reference auto-linking (CHT-133)
    _IDENTIFIER_RE = re.compile(r'\b([A-Z]{2,10}-\d+)\b')

    async def create_cross_references(
        self, issue_id: str, text: str, *, project_id: str | None = None,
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
        identifiers = set(self._IDENTIFIER_RE.findall(strip_code_spans(text).upper()))
        if not identifiers:
            return []

        # Look up source issue's identifier and team
        rows = await execute_raw(
            "SELECT i.identifier, p.team_id FROM issues i "
            "JOIN projects p ON i.project_id = p.id WHERE i.id = ?",
            [issue_id],
        )
        if not rows:
            return []
        source_identifier = rows[0]["identifier"]
        source_team_id = rows[0]["team_id"]

        identifiers.discard(source_identifier)
        if not identifiers:
            return []
        identifiers = set(list(identifiers)[:50])

        # Batch lookup: resolve identifiers to issues in same team
        placeholders = ",".join("?" for _ in identifiers)
        confine = " AND i.project_id = ?" if project_id else ""
        scope = [source_team_id] + ([project_id] if project_id else [])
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
        placeholders_t = ",".join("?" for _ in target_ids)
        existing_rows = await execute_raw(
            f"SELECT issue_id, related_issue_id FROM issue_relations WHERE "
            f"(issue_id = ? AND related_issue_id IN ({placeholders_t})) OR "
            f"(related_issue_id = ? AND issue_id IN ({placeholders_t}))",
            [issue_id] + target_ids + [issue_id] + target_ids,
        )
        existing_pairs = set()
        for row in existing_rows:
            existing_pairs.add(frozenset((row["issue_id"], row["related_issue_id"])))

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
        self, issue_id: str, team_id: str | None = None, *, project_id: str | None = None,
    ) -> list[dict]:
        """List all relations for an issue (both outgoing and incoming).

        ``project_id`` (with ``team_id``) keeps only relations whose other
        issue is in that project: the viewer's, when it is a project-scoped
        agent (CHT-1780)."""
        # Outgoing relations
        if team_id is not None:
            confine = " AND i.project_id = ?" if project_id else ""
            extra = [project_id] if project_id else []
            outgoing_rows = await execute_raw(
                "SELECT ir.*, i.identifier as rel_identifier, i.title as rel_title, i.status as rel_status "
                "FROM issue_relations ir JOIN issues i ON ir.related_issue_id = i.id "
                "JOIN projects p ON i.project_id = p.id "
                "WHERE ir.issue_id = ? AND p.team_id = ?" + confine,
                [issue_id, team_id] + extra,
            )
            incoming_rows = await execute_raw(
                "SELECT ir.*, i.identifier as rel_identifier, i.title as rel_title, i.status as rel_status "
                "FROM issue_relations ir JOIN issues i ON ir.issue_id = i.id "
                "JOIN projects p ON i.project_id = p.id "
                "WHERE ir.related_issue_id = ? AND p.team_id = ?" + confine,
                [issue_id, team_id] + extra,
            )
        else:
            outgoing_rows = await execute_raw(
                "SELECT ir.*, i.identifier as rel_identifier, i.title as rel_title, i.status as rel_status "
                "FROM issue_relations ir JOIN issues i ON ir.related_issue_id = i.id "
                "WHERE ir.issue_id = ?",
                [issue_id],
            )
            incoming_rows = await execute_raw(
                "SELECT ir.*, i.identifier as rel_identifier, i.title as rel_title, i.status as rel_status "
                "FROM issue_relations ir JOIN issues i ON ir.issue_id = i.id "
                "WHERE ir.related_issue_id = ?",
                [issue_id],
            )

        relations = []

        for row in outgoing_rows:
            relations.append({
                "id": row["id"],
                "issue_id": row["issue_id"],
                "related_issue_id": row["related_issue_id"],
                "relation_type": row["relation_type"].lower(),
                "direction": "outgoing",
                "created_at": row["created_at"],
                "related_issue_identifier": row["rel_identifier"],
                "related_issue_title": row["rel_title"],
                "related_issue_status": row["rel_status"],
            })

        for row in incoming_rows:
            display_type = row["relation_type"].lower()
            if display_type == "blocks":
                display_type = "blocked_by"

            relations.append({
                "id": row["id"],
                "issue_id": row["related_issue_id"],
                "related_issue_id": row["issue_id"],
                "relation_type": display_type,
                "direction": "incoming",
                "created_at": row["created_at"],
                "related_issue_identifier": row["rel_identifier"],
                "related_issue_title": row["rel_title"],
                "related_issue_status": row["rel_status"],
            })

        return relations

    async def add_label_to_issue(self, issue, label) -> OxydeIssue:
        """Add a label to an issue without replacing existing labels."""
        existing = await OxydeIssueLabel.objects.filter(
            issue_id=issue.id, label_id=label.id,
        ).first()
        if not existing:
            await OxydeIssueLabel.objects.create(
                issue_id=issue.id, label_id=label.id,
            )
        return await self.get_by_id(issue.id)

    async def remove_label_from_issue(self, issue, label) -> OxydeIssue:
        """Remove a label from an issue."""
        await OxydeIssueLabel.objects.filter(
            issue_id=issue.id, label_id=label.id,
        ).delete()
        return await self.get_by_id(issue.id)

    async def batch_update(
        self, issues, update_data: dict,
        label_ids: list[str] | None = None, add_label_ids: list[str] | None = None,
        team_id: str | None = None, user_id: str | None = None,
    ) -> list[OxydeIssue]:
        """Batch update multiple issues with safe fields only."""
        if "description" in update_data:
            # The body has revision history that only `update` writes
            # (CHT-1340); this path saves columns without snapshotting.
            raise ValueError("description cannot be batch-updated; use update per issue")
        issue_ids = [iss.id for iss in issues]
        # A label named twice is the label once (CHT-1806).
        if add_label_ids:
            add_label_ids = list(dict.fromkeys(add_label_ids))
        if label_ids is not None:
            label_ids = list(dict.fromkeys(label_ids))

        # Validate labels
        labels_to_add = []
        if add_label_ids:
            labels_to_add = await OxydeLabel.objects.filter(id__in=add_label_ids).all()
            if len(labels_to_add) != len(add_label_ids):
                found = {l.id for l in labels_to_add}
                missing = set(add_label_ids) - found
                raise ValueError(f"Labels not found: {missing}")
            if team_id:
                for label in labels_to_add:
                    if label.team_id != team_id:
                        raise ValueError(f"Label {label.id} does not belong to this team")

        replace_labels = []
        if label_ids is not None:
            replace_labels = await OxydeLabel.objects.filter(id__in=label_ids).all()
            if len(replace_labels) != len(label_ids):
                found = {l.id for l in replace_labels}
                missing = set(label_ids) - found
                raise ValueError(f"Labels not found: {missing}")
            if team_id:
                for label in replace_labels:
                    if label.team_id != team_id:
                        raise ValueError(f"Label {label.id} does not belong to this team")

        async with atomic():
            for issue in issues:
                # Log activity for field changes
                if user_id:
                    for field, new_value in update_data.items():
                        old_value = getattr(issue, field)
                        if old_value != new_value:
                            activity_type = ActivityType.UPDATED
                            if field == "priority":
                                activity_type = ActivityType.PRIORITY_CHANGED
                            await OxydeIssueActivity.objects.create(
                                issue_id=issue.id,
                                user_id=user_id,
                                activity_type=activity_type,
                                field_name=field,
                                old_value=activity_value(old_value),
                                new_value=activity_value(new_value),
                            )

                # Apply field updates
                for field, value in update_data.items():
                    setattr(issue, field, value)
                issue.updated_at = datetime.now(timezone.utc)
                await issue.save(update_fields=set(update_data.keys()) | {"updated_at"})

                # Replace labels if specified
                if label_ids is not None:
                    await OxydeIssueLabel.objects.filter(issue_id=issue.id).delete()
                    for label in replace_labels:
                        await OxydeIssueLabel.objects.create(
                            issue_id=issue.id, label_id=label.id,
                        )

                # Add labels if specified
                if labels_to_add:
                    existing_links = await OxydeIssueLabel.objects.filter(issue_id=issue.id).all()
                    existing_label_ids = {link.label_id for link in existing_links}
                    for label in labels_to_add:
                        if label.id not in existing_label_ids:
                            await OxydeIssueLabel.objects.create(
                                issue_id=issue.id, label_id=label.id,
                            )

        # Reload all issues
        return await OxydeIssue.objects.filter(id__in=issue_ids).join("creator").prefetch("labels").all()
