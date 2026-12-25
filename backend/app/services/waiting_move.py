"""A start or a close that waits on somebody (CHT-2540).

Someone asks to start or close a ticket, and a ritual has to be answered
first. The refused move is kept, as a request (OxydeTicketLimbo) with one
blocker per ritual it waits on, and the ticket moves when the last is
answered. This is the one module that opens, settles and ends a request,
as sprint_rotation is for a sprint that waits.

    A request is        and then
    ------------------  ------------------------------------------------------
    (not there)         `ask`: opened, with what it waits on. The asker is
                        refused, with the list; the admins are asked about
                        gates. No other principal may ask for the same move.
    waiting             `ask` again by the asker: renewed, and any new ritual
                        is added.
                        `answered`: one ritual fewer; with the last, settled.
                        rejected: still waiting. The asker sees why. For a
                        gate, `ask` again asks the admins again; for a review,
                        answering again does.
                        `claimed_ahead`: ended (INTENT_CLEARED), the asker
                        having started the ticket ahead of its review.
                        `is_stale`, and somebody else asks: called off, and
                        theirs is opened. One that waits on a person's
                        decision never goes stale.
                        `call_off`: the ticket was canceled or changed
                        project, or its claim was rejected.
                        `ritual_deleted`: a ritual fewer; with the last,
                        called off, and the ticket does not move.
                        `force_clear`: called off by an admin.
                        `settle_orphans`: settled, for blockers whose ritual
                        turns out to be approved; the ticket does not move.
                        the ticket is deleted: the request goes with it.
                        the ritual is switched off (CHT-2557), or somebody
                        rituals do not hold moves the ticket (CHT-2558):
                        nothing. It stays open.
    settled, not moved  `go_on`: the ticket moves (INTENT_CLEARED), or it does
                        not and the reason is recorded (INTENT_CANCELED) and
                        said to whoever answered (CHT-2425).
                        `end_held`: the request that carried the answer moves
                        the ticket itself, or has not (INTENT_CANCELED).
                        The server stops here: `finish_interrupted` does the
                        same when it starts again (CHT-2537).
    ended               nothing. Asking again opens another.

A close of a ticket nobody had claimed is asked for as a CLAIM (`for_close`):
its answers start the ticket and say that the close is still to be asked for.

A ticket started ahead of its review is not a request: the mark is on the
attestation (claim_review). When the review is rejected, `undo_claim` calls
its requests off and puts work under way back in todo. A closed ticket only
stops counting as claimed.

Settled and ended both have `cleared_at`; `move_due` tells them apart. It is
set when an answer settles a request, and cleared in the transaction that moves
the ticket or says why it did not, or that changes its status by any other way:
what people do since counts for more than an old request. `settle_orphans`, and `answered_by_itself`
where nobody had asked, never set it: those rows are ended from the start.

What is saved together: an answer with the blocker it resolves and the
request it settles; then, in a transaction of its own, the move with its
activity and the sprint's charge. An answer stands when its move is
refused. `tests/test_waiting_move_stopped.py` stops both between each
write. A request with an Idempotency-Key is one transaction as a whole, and
these are savepoints in it: a stop loses both, and sending it again does both.

RitualService and IssueService call this module and it imports neither. It
asks a ticket to move through `Tickets`, which IssueService hands it.
"""
import logging
from collections.abc import Awaitable, Callable
from contextvars import ContextVar
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Protocol

from oxyde import IntegrityError, execute_raw

from app.auth.authorize import authorize_consequence
from app.auth.field_actions import IssueState, issue_update_actions
from app.config import get_settings
from app.db.transactions import atomic, take_writer_lock
from app.db.write_guard import system_work
from app.enums import ActivityType, ApprovalMode, InboxEntryKind, IssueStatus, LimboType, RitualTrigger
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.issue import (
    OxydeIssue,
    OxydeIssueActivity,
    OxydeTicketLimbo,
    OxydeTicketLimboBlocker,
)
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.ritual import OxydeRitual, OxydeRitualAttestation, OxydeRitualRejection
from app.schemas.issue import IssueUpdate
from app.services import epics, issue_lookup, issue_responses, ticket_changed
from app.services.issue_errors import StartHeldError
from app.services.issue_history import activity_value
from app.services.notices import GateRequested, NothingToDecide, RejectionAnswered, tell
from app.services.user_service import UserService

logger = logging.getLogger(__name__)

# Why a request ended without its move, as its activity row keeps it
# (CHT-2193); the feeds show it after "Canceled the pending close".
TICKET_CANCELED_REASON = "ticket canceled"
CLAIM_UNREVIEWED_REASON = "its claim is still waiting for review"  # CHT-1379
CLAIM_REJECTED_REASON = "its claim was rejected"  # CHT-1379
MOVE_FAILED_REASON = "something went wrong on the server"
# Why the wait to start is over and the ticket is not closed, when a close is
# what was asked for (CHT-2517): kept as those are, on INTENT_CLEARED.
STARTED_NOT_CLOSED = "started, not closed: the close can be asked for now"


def as_sentence(reason: str) -> str:
    return f"{reason[0].upper()}{reason[1:]}."


# Set (to a list) while a PATCH that carries both `attest` and a status
# attests: the claims and closes those attestations complete are put here
# instead of fired, since that PATCH moves the ticket itself (CHT-1472).
# While it does, a group stays on the member each of them was gated on.
held_intents: ContextVar[list | None] = ContextVar("held_intents", default=None)


@dataclass(frozen=True)
class UndoneClaim:
    """A claim that rejecting its review undid (CHT-1379)."""

    issue: OxydeIssue  # as it is now
    holder_id: str | None  # who had it
    intents: tuple = ()  # requests on the ticket that ended with it


class Tickets(Protocol):
    """What this module asks of tickets."""

    async def authorize_move(self, issue: OxydeIssue, intent: OxydeTicketLimbo, user_id: str) -> None:
        """Raise unless the caller's policy allows the `move` this settled
        request brings."""

    async def move(self, issue: OxydeIssue, new_status: IssueStatus, user_id: str, intent_id: str | None) -> None:
        """Move it, with its activity and its charge, or raise."""

    def why_not_moved(self, exc: Exception) -> tuple[str | None, str | None]:
        """A refused `move` as a short reason and a sentence."""


_mover: Tickets | None = None


def moves_with(tickets: Tickets) -> None:
    global _mover
    _mover = tickets


def _tickets() -> Tickets:
    if _mover is None:
        raise RuntimeError("nothing moves tickets: app.services.issue_service was never imported")
    return _mover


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


async def is_stale(intent: "OxydeTicketLimbo") -> bool:
    """Whether an open intent has outlived its TTL and can be taken
    over by a different principal (CHT-1326).

    Every open intent's initiating request failed by construction —
    `ask` only creates the row when the transition is blocked, then
    raises. If the initiator then walked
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


async def _renew(intent: "OxydeTicketLimbo", for_close: bool) -> None:
    """Renew an open intent's freshness stamp (PR #261 review
    finding 2). Called on same-principal re-attempts so an actively
    working initiator never loses their intent to the TTL. Runs in
    the caller's transaction. What they want is what they asked last."""
    intent.requested_at = datetime.now(timezone.utc)
    intent.for_close = for_close
    await intent.save(update_fields={"requested_at", "for_close"})


async def call_off(
    intent: "OxydeTicketLimbo", canceled_by_id: str | None,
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


async def hold(
    issue_id: str, limbo_type: "LimboType", requesting_user_id: str,
    allow_takeover: bool = True,
) -> "tuple[OxydeTicketLimbo | None, OxydeTicketLimbo | None]":
    """Check whether an open intent of this type exists on the
    ticket. Returns `(owned_lock, canceled_stale_intent)`:

    * `(intent, None)` — the requester owns the existing intent (so
      they can be told to attest, same as before).
    * `(None, None)` — no open intent.
    * `(None, intent)` — a DIFFERENT principal's intent was stale
      (see `is_stale`) and has been canceled in-transaction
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
    if not allow_takeover or not await is_stale(intent):
        raise IntentInFlightError(
            issue_id=issue_id,
            # The wire form, like every other enum field (CHT-1353):
            # clients used to receive "CLOSE" here and "close" everywhere else.
            intent_type=limbo_type.value,
            initiator_user_id=initiator,
        )
    await call_off(intent, requesting_user_id)
    return None, intent


async def ask(
    issue,
    user_id: str,
    is_human_request: bool,
    limbo_type: "LimboType",
    error_class: type,
    read_pending: Callable[[], Awaitable[list]],
    still_stands: Callable[[], Awaitable[None]],
) -> None:
    """Generalized intent-open under the unified intent+limbo model:
    returns when nothing is pending, else opens the intent and raises
    `error_class`.

    `read_pending` lists what the move still waits on, and `still_stands`
    raises if the ticket is no longer as the caller read it. Both are asked
    inside the transaction.

    Wraps the open in a transaction so concurrent claimants
    serialize: the partial UNIQUE on `ticket_limbo(issue_id,
    limbo_type) WHERE cleared_at IS NULL` plus `BEGIN IMMEDIATE`
    (SQLite) means the second writer to commit gets an
    IntegrityError, then re-checks the lock and raises
    IntentInFlightError. This is the race-safe counterpart to the
    select-then-act check in `hold`, which is sufficient for
    sequential calls.

    For each pending ritual, inserts a child blocker row pointing
    at the parent intent. INTENT_OPENED activity + broadcast fires
    once per intent (not per blocker).
    """
    if not await read_pending():
        return
    for_close = error_class is UnclaimedCloseRitualsError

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
        await still_stands()
        # Asked again now that nothing else can write: the last ritual
        # may have been attested while this waited its turn, and an
        # intent blocked on it would wait for ever (CHT-2391).
        pending_rituals = await read_pending()
        if not pending_rituals:
            return

        existing_lock, canceled_stale_intent = await hold(
            issue.id, limbo_type, user_id,
        )

        if existing_lock is None:
            try:
                intent = await OxydeTicketLimbo.objects.create(
                    issue_id=issue.id,
                    limbo_type=limbo_type,
                    requested_by_id=user_id,
                    for_close=for_close,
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
                intent, _ = await hold(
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
                await _record(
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
            await _renew(intent, for_close)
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
        again, answered_rejection_ids = await _rejected_gates_asked_again(
            issue, pending_rituals, gate_rituals,
        )
        if gate_rituals or again:
            await _ask_admins(issue, user_id, [*gate_rituals, *again])
        if issue.status == IssueStatus.CANCELED:
            await ticket_changed.ask_though_canceled(issue)

    # Atomic block exited successfully — safe to broadcast.
    if canceled_stale_intent is not None:
        await announce(
            issue, user_id, limbo_type, ActivityType.INTENT_CANCELED,
            extra={
                "intent_initiator_id": canceled_stale_intent.requested_by_id,
            },
        )
    if broadcast_intent_opened:
        await announce(
            issue, user_id, limbo_type, ActivityType.INTENT_OPENED,
        )
    if answered_rejection_ids:
        await issue_responses.show(issue.id)  # it isn't sent back any more

    raise error_class(
        issue.identifier, rituals=pending_rituals, issue_pk=issue.id,
        answered_rejection_ids=answered_rejection_ids,
    )


async def is_asked(issue_id: str, ritual_id: str) -> bool:
    """Whether a decision on the ritual is wanted here now: a start or a
    close waits on it, or somebody has been asked."""
    if await OxydeInboxEntry.objects.filter(
        issue_id=issue_id, ritual_id=ritual_id, kind=InboxEntryKind.REVIEW_REQUESTED, resolved_at=None,
    ).exists():
        return True
    intents = await OxydeTicketLimbo.objects.filter(issue_id=issue_id, cleared_at=None).all()
    return bool(intents) and await OxydeTicketLimboBlocker.objects.filter(
        limbo_id__in=[i.id for i in intents], ritual_id=ritual_id,
    ).exists()


async def _rejected_gates_asked_again(
    issue, pending_rituals: list, already: list,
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
    for ritual_id in answered_ritual_ids:
        await supersede_rejections(ritual_id, issue.id)
    return again, {r.id for r in outstanding if r.ritual_id in answered_ritual_ids}


async def _ask_admins(issue, requester_id: str, gate_rituals: list) -> None:
    """GATE rituals just became blocking on `issue`: ask for each, in
    the request's transaction."""
    project = await OxydeProject.objects.get_or_none(id=issue.project_id)
    if project is None:
        return
    requester = await UserService().get_by_id(requester_id) if requester_id else None
    for ritual in gate_rituals:
        await tell(GateRequested(ritual=ritual, issue=issue, team_id=project.team_id, by=requester))


async def end_held(issue, intent: "OxydeTicketLimbo", new_status: IssueStatus, user_id: str) -> None:
    """Record the end of an intent whose last ritual was attested in
    the request that also moves the ticket (CHT-1472): cleared when
    ``new_status`` is what it asked for, else canceled. Closing a
    ticket nobody claimed asks for its claim too. Its row is stamped."""
    asked = {LimboType.CLAIM: (IssueStatus.IN_PROGRESS, IssueStatus.DONE), LimboType.CLOSE: (IssueStatus.DONE,)}
    met = intent.requested_by_id == user_id and new_status in asked[intent.limbo_type]
    await _no_longer_due(intent.id)
    await _tell(
        issue, user_id, intent.limbo_type,
        ActivityType.INTENT_CLEARED if met else ActivityType.INTENT_CANCELED,
        displaced_id=None if met else intent.requested_by_id,
    )


async def _record(
    issue, user_id: str, limbo_type: "LimboType",
    activity_type: "ActivityType", displaced_id: str | None = None, reason: str | None = None,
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
    (CHT-2193), and an INTENT_CLEARED one STARTED_NOT_CLOSED; the web
    feed and `chaotic activity` read it so.
    """
    try:
        await OxydeIssueActivity.objects.create(
            issue_id=issue.id,
            user_id=user_id,
            activity_type=activity_type,
            old_value=displaced_id,  # whose it was, as in call_off
            new_value=limbo_type.value,
            field_name=reason,
        )
    except Exception:
        logger.exception(
            "Failed to write %s activity for issue=%s",
            activity_type.value, issue.id,
        )


async def announce(
    issue, user_id: str, limbo_type: "LimboType",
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


async def _tell(
    issue, user_id: str, limbo_type: "LimboType",
    activity_type: "ActivityType", displaced_id: str | None = None, reason: str | None = None,
) -> None:
    """Convenience wrapper for callers NOT in a transaction.
    Writes activity + broadcasts. Inside-atomic call sites should
    use `_record` and call `announce` after the transaction commits.
    """
    await _record(issue, user_id, limbo_type, activity_type, displaced_id, reason)
    await announce(issue, user_id, limbo_type, activity_type, extra={"reason": reason} if reason else None)


async def apply(
    issue_id: str, limbo_type: "LimboType", user_id: str,
    intent_id: str | None = None,
) -> str | None:
    """Fire the auto-transition for a fully-cleared intent. Returns why
    it ended the intent instead (the ticket is canceled), None if the
    ticket moved or was there already. Raises what refuses the move.

    Called when the last limbo block on an intent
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
    issue = await OxydeIssue.objects.get_or_none(id=issue_id)
    if issue is None:
        return None

    if limbo_type == LimboType.CLAIM:
        new_status = IssueStatus.IN_PROGRESS
    elif limbo_type == LimboType.CLOSE:
        new_status = IssueStatus.DONE
    else:
        return None

    if issue.status == IssueStatus.DONE and await _instead(intent_id):
        # A close was asked for, and someone whom rituals do not hold has
        # closed it: starting it now would open it again.
        await _no_longer_due(intent_id)
        await _tell(issue, user_id, limbo_type, ActivityType.INTENT_CLEARED)
        return None

    if issue.status == new_status:
        # Moved already, by someone else perhaps: whoever asked still
        # hears that the wait is over.
        if intent_id:
            await _no_longer_due(intent_id)
            await _tell(issue, user_id, limbo_type, ActivityType.INTENT_CLEARED, reason=await _instead(intent_id))
        return None

    if issue.status == IssueStatus.CANCELED:
        # A canceled ticket is not claimed or closed by its rituals
        # clearing: the intent ends instead (PR #720 review 1). Covers
        # a ticket canceled while its intent was open before CHT-2193.
        intents = await OxydeTicketLimbo.objects.filter(
            issue_id=issue.id, limbo_type=limbo_type,
        ).all()
        async with atomic():
            for intent in [i for i in intents if i.id == intent_id] or intents[-1:]:
                intent.cleared_at = intent.cleared_at or datetime.now(timezone.utc)
                intent.move_due = False
                await intent.save(update_fields={"cleared_at", "move_due"})
                await OxydeIssueActivity.objects.create(
                    issue_id=issue.id, user_id=user_id,
                    activity_type=ActivityType.INTENT_CANCELED,
                    new_value=limbo_type.value, field_name=TICKET_CANCELED_REASON,
                )
        await announce(
            issue, user_id, limbo_type, ActivityType.INTENT_CANCELED,
            extra={"reason": TICKET_CANCELED_REASON},
        )
        return TICKET_CANCELED_REASON

    await _tickets().move(issue, new_status, user_id, intent_id)

    await _tell(
        issue, user_id, limbo_type, ActivityType.INTENT_CLEARED, reason=await _instead(intent_id),
    )
    return None


async def _instead(intent_id: str | None) -> str | None:
    """What to say of a request whose ticket has started, if it was a close
    that was asked for (CHT-2517)."""
    intent = await OxydeTicketLimbo.objects.get_or_none(id=intent_id) if intent_id else None
    return STARTED_NOT_CLOSED if intent is not None and intent.for_close else None


class MoveNotDueError(Exception):
    """The move of this request was made, or given up, by someone else."""


async def take_move(intent_id: str) -> None:
    """Call in the transaction that moves the ticket for a settled request.
    Of two that try, one gets past this, so a sprint is charged once."""
    if not await OxydeTicketLimbo.objects.filter(id=intent_id, move_due=True).update(move_due=False):
        raise MoveNotDueError(intent_id)


async def _no_longer_due(intent_id: str) -> None:
    await OxydeTicketLimbo.objects.filter(id=intent_id).update(move_due=False)


async def none_due(issue_id: str) -> None:
    """The ticket's status was changed, or it left the project: a mark that a
    failure left behind must not move it at some later start."""
    await OxydeTicketLimbo.objects.filter(issue_id=issue_id, move_due=True).update(move_due=False)


async def _forget(intent_id: str) -> None:
    """`_no_longer_due` where a failure must not fail the answer."""
    try:
        await _no_longer_due(intent_id)
    except Exception:
        logger.exception("Request %s still says its ticket is to move", intent_id)


async def finish_interrupted() -> int:
    """At startup: finish each request that was answered just before the
    server stopped (CHT-2537). It moves its ticket, or ends with the reason,
    as if the server had gone on. Returns how many there were."""
    due = await OxydeTicketLimbo.objects.filter(move_due=True).order_by("cleared_at").all()
    for intent in due:
        try:
            await finish(intent.issue_id, intent, intent.cleared_by_id or intent.requested_by_id)
        except Exception:
            logger.exception("Could not finish the interrupted request %s", intent.id)
    if due:
        logger.info("%d answered requests had yet to move their ticket when the server stopped", len(due))
    return len(due)


async def finish(issue_id: str, intent: OxydeTicketLimbo, user_id: str) -> str | None:
    """Move the ticket for an intent whose last ritual ``user_id`` just
    answered. The answer is saved whatever happens here, so nothing is
    raised: a move that did not happen comes back as a sentence for them,
    saying so and what to do (CHT-2425). It ends the request too, with
    the reason, so whoever asked for the claim or close hears of it
    (`chaotic await`, the ticket's activity) rather than wait on."""
    close = intent.limbo_type == LimboType.CLOSE
    target = IssueStatus.DONE if close else IssueStatus.IN_PROGRESS
    not_to_start = False
    try:
        reason = await apply(
            issue_id, intent.limbo_type, user_id, intent_id=intent.id,
        )
        detail = as_sentence(reason) if reason else None
    except Exception as exc:
        # The rule came after the intent, or a close opened it, since a
        # ticket never claimed passes its claim rituals first.
        not_to_start = isinstance(exc, StartHeldError)
        reason, detail = _tickets().why_not_moved(exc)
        if reason is None:
            logger.exception(
                "Auto-transition failed for issue=%s limbo_type=%s", issue_id, intent.limbo_type,
            )
            reason, detail = MOVE_FAILED_REASON, as_sentence(MOVE_FAILED_REASON)
        issue = await OxydeIssue.objects.get_or_none(id=issue_id)
        if issue is None:
            return None
        if issue.status == target:
            # It moved; what failed came after, before the event below.
            await _forget(intent.id)
            await _tell(
                issue, user_id, intent.limbo_type, ActivityType.INTENT_CLEARED, reason=await _instead(intent.id))
            return _started_for_a_close(issue, intent)
        try:
            async with atomic():
                await _no_longer_due(intent.id)
                await OxydeIssueActivity.objects.create(
                    issue_id=issue.id, user_id=user_id, activity_type=ActivityType.INTENT_CANCELED,
                    new_value=intent.limbo_type.value, field_name=reason,
                )
        except Exception:
            logger.exception("Failed to record why issue=%s did not move", issue_id)
            # Whoever answered is told now that it did not move, so a later
            # start of the server must not move it after all.
            await _forget(intent.id)
        await announce(
            issue, user_id, intent.limbo_type, ActivityType.INTENT_CANCELED, extra={"reason": reason},
        )
    issue = await OxydeIssue.objects.get_or_none(id=issue_id)
    if issue is None:
        return None
    if not reason:
        return _started_for_a_close(issue, intent)
    said = f"Your answer is saved, but {issue.identifier} was not {'closed' if close else 'started'}. {detail}"
    if reason == TICKET_CANCELED_REASON:
        return said
    if not_to_start and intent.for_close:
        # A label or the backlog keeps a ticket from being started, not from
        # being closed (CHT-1672).
        return f"{said} That does not keep it from being closed: ask for the close again."
    return f"{said} Once that is settled, {'ask for the close' if close or intent.for_close else 'start it'} again."


def _started_for_a_close(issue: OxydeIssue, intent: OxydeTicketLimbo) -> str | None:
    """For whoever answered: the ticket moved, but not where it was asked to."""
    if not intent.for_close or issue.status == IssueStatus.DONE:
        return None
    return (
        f"Your answer is saved, and {issue.identifier} is started, not closed: a close was asked for, and it had to "
        "be started first. The close can be asked for now."
    )


async def answered(
    ritual: "OxydeRitual", issue_id: str, cleared_by_id: str,
) -> list[OxydeTicketLimbo]:
    """Resolve the blocker for a (ritual, issue) intent. If that was
    the last unresolved blocker on the parent intent, mark the
    intent cleared. Returns the intents cleared: once the caller's
    transaction has committed, `go_on` moves the ticket. Errors are
    the caller's, whose transaction this is part of (CHT-2391).

    Takes the ritual object directly (callers always have it in
    scope) to avoid an extra DB round-trip and to surface
    post-deletion races as a logged warning rather than a silent
    no-op.

    Scoped by `ritual.trigger`: a TICKET_CLAIM ritual can only
    resolve blockers under CLAIM intents; a TICKET_CLOSE ritual can
    only resolve blockers under CLOSE intents. Without this scope,
    a single attest could collapse both a CLOSE and a CLAIM intent
    if they happened to share the gating ritual.
    """
    if ritual is None:
        logger.warning(
            "answered invoked with None ritual for issue=%s",
            issue_id,
        )
        return []
    ritual_id = ritual.id

    if ritual.trigger == RitualTrigger.TICKET_CLAIM:
        expected_limbo_type = LimboType.CLAIM.name
    elif ritual.trigger == RitualTrigger.TICKET_CLOSE:
        expected_limbo_type = LimboType.CLOSE.name
    else:
        return []

    # Find unresolved blockers for this ritual under open intents
    # of the matching type. Multi-intent scenarios on the same
    # issue (e.g. CLOSE intent followed by CLAIM intent on a
    # re-opened ticket) stay isolated because we filter by
    # `expected_limbo_type`.
    open_intents = await OxydeTicketLimbo.objects.filter(
        issue_id=issue_id,
        limbo_type=expected_limbo_type,
        cleared_at=None,
    ).all()
    if not open_intents:
        return []

    intent_ids = [i.id for i in open_intents]
    blockers = await OxydeTicketLimboBlocker.objects.filter(
        limbo_id__in=intent_ids,
        ritual_id=ritual_id,
        resolved_at=None,
    ).all()
    if not blockers:
        return []

    now = datetime.now(timezone.utc)
    affected_intent_ids = set()
    for blocker in blockers:
        blocker.resolved_at = now
        blocker.resolved_by_id = cleared_by_id
        await blocker.save(update_fields={"resolved_at", "resolved_by_id"})
        affected_intent_ids.add(blocker.limbo_id)

    # For each intent we just touched a blocker on, check if any
    # blockers remain. If none, the intent is fully resolved.
    intents_by_id = {i.id: i for i in open_intents}
    cleared = []
    for limbo_id in affected_intent_ids:
        remaining = await OxydeTicketLimboBlocker.objects.filter(
            limbo_id=limbo_id, resolved_at=None,
        ).all()
        if remaining:
            # Blocker progress renews the intent's freshness stamp:
            # an initiator attesting a multi-ritual gate one call
            # at a time must not lose the intent to the
            # stale-intent TTL between attests (CHT-1326, PR #261
            # review finding 2).
            intent = intents_by_id[limbo_id]
            intent.requested_at = now
            await intent.save(update_fields={"requested_at"})
            continue
        intent = intents_by_id[limbo_id]
        intent.cleared_at = now
        intent.cleared_by_id = cleared_by_id
        intent.move_due = True
        await intent.save(update_fields={"cleared_at", "cleared_by_id", "move_due"})
        cleared.append(intent)
    if cleared and held_intents.get() is None:
        # The ticket moves for these, unless the PATCH that holds them moves
        # it itself, which it has asked about. Asked here, in the answer's
        # transaction, so a refusal saves nothing (CHT-2465).
        issue = await OxydeIssue.objects.get_or_none(id=issue_id)
        if issue is not None and issue.status != IssueStatus.CANCELED:
            for intent in cleared:
                await _tickets().authorize_move(issue, intent, cleared_by_id)
    return cleared


async def answered_by_itself(
    ritual: OxydeRitual, issue_id: str, user_id: str,
) -> list[OxydeTicketLimbo]:
    """For AUTO attestations: leave a resolved blocker for this
    (ritual, issue) under an intent of the right type. Returns the
    intents this cleared, for `go_on`.

    Runs inside the attestation's transaction and lets its errors
    out (CHT-2391). It used to run after it, log a failure and carry
    on, so an attestation could be answered as a success with these
    rows missing.

    Only a blocker that was already waiting on this ritual proves
    that someone asked for the claim or close, so only that can
    clear an intent that moves the ticket. A standalone attest never
    does: nobody expressed intent. It joins the open intent there is
    (perhaps somebody else's, for another ritual) with a blocker that
    is resolved at once, or else leaves an intent that is already
    cleared, so it neither locks out a real claim or close nor passes
    for one.
    """
    if ritual.trigger == RitualTrigger.TICKET_CLAIM:
        limbo_type = LimboType.CLAIM
    elif ritual.trigger == RitualTrigger.TICKET_CLOSE:
        limbo_type = LimboType.CLOSE
    else:
        return []

    now = datetime.now(timezone.utc)
    intent = await OxydeTicketLimbo.objects.filter(
        issue_id=issue_id, limbo_type=limbo_type, cleared_at=None,
    ).first()
    if intent is not None and await OxydeTicketLimboBlocker.objects.filter(
        limbo_id=intent.id, ritual_id=ritual.id,
    ).exists():
        return await answered(ritual, issue_id, user_id)

    if intent is None:
        intent = await OxydeTicketLimbo.objects.create(
            issue_id=issue_id,
            limbo_type=limbo_type,
            requested_by_id=user_id,
            cleared_at=now,
            cleared_by_id=user_id,
        )
    await OxydeTicketLimboBlocker.objects.create(
        limbo_id=intent.id,
        ritual_id=ritual.id,
        resolved_at=now,
        resolved_by_id=user_id,
    )
    return []


async def request_on(ritual_id: str, issue_id: str):
    """The open intent whose unresolved blocker is this GATE ritual on
    this issue: the request a GATE reject refuses. None when nobody
    is waiting on the gate."""
    intents = await OxydeTicketLimbo.objects.filter(
        issue_id=issue_id, cleared_at=None,
    ).all()
    for intent in intents:
        blocker = await OxydeTicketLimboBlocker.objects.filter(
            limbo_id=intent.id, ritual_id=ritual_id, resolved_at=None,
        ).first()
        if blocker is not None:
            return intent
    return None


async def supersede_rejections(ritual_id: str, issue_id: str) -> int:
    """Mark every outstanding rejection of this (ritual, issue) as
    answered: the attester tried again or a human completed the gate.
    The attester's notice of it is settled with it."""
    outstanding = await OxydeRitualRejection.objects.filter(
        ritual_id=ritual_id, issue_id=issue_id, superseded_at=None,
    ).all()
    if not outstanding:
        return 0
    count = await OxydeRitualRejection.objects.filter(
        ritual_id=ritual_id, issue_id=issue_id, superseded_at=None,
    ).update(superseded_at=datetime.now(timezone.utc))
    await tell(RejectionAnswered(
        ritual_id=ritual_id, issue_id=issue_id, by_ids=[r.attested_by_id for r in outstanding if r.attested_by_id],
    ))
    return count


async def go_on(
    issue_id: str, intents: list[OxydeTicketLimbo], cleared_by_id: str,
    warnings: list[str] | None,
) -> None:
    """The one-step auto-transition of each intent just cleared.
    Called after the atomic() block that cleared them. A ticket that
    did not move is said in ``warnings`` (CHT-2425)."""
    held = held_intents.get()
    if held is not None:
        held.extend(intents)
        return
    for intent in intents:
        said = await finish(issue_id, intent, cleared_by_id)
        if said and warnings is not None:
            warnings.append(said)


async def _orphans(project_id: str) -> list[tuple[OxydeTicketLimboBlocker, OxydeTicketLimbo, OxydeRitualAttestation]]:
    """The project's open blockers whose ritual has been approved, each
    with its request and that approval."""
    issues = await OxydeIssue.objects.filter(project_id=project_id).all()
    open_intents = await OxydeTicketLimbo.objects.filter(
        issue_id__in=[i.id for i in issues], cleared_at=None,
    ).all() if issues else []
    blockers = await OxydeTicketLimboBlocker.objects.filter(
        limbo_id__in=[i.id for i in open_intents], resolved_at=None,
    ).all() if open_intents else []
    if not blockers:
        return []
    intent_by_id = {i.id: i for i in open_intents}
    attestations = await OxydeRitualAttestation.objects.filter(
        ritual_id__in=list({b.ritual_id for b in blockers}),
        issue_id__in=list({intent_by_id[b.limbo_id].issue_id for b in blockers}),
        approved_at__isnull=False,
    ).all()
    approved = {(a.ritual_id, a.issue_id): a for a in attestations}
    found = []
    for blocker in blockers:
        intent = intent_by_id[blocker.limbo_id]
        if attestation := approved.get((blocker.ritual_id, intent.issue_id)):
            found.append((blocker, intent, attestation))
    return found


@system_work("a request whose rituals are all answered")
async def settle_orphans(project_id: str) -> int:
    """Resolve orphaned blockers whose ritual is already attested
    and approved. Closes the parent intent if all blockers under it
    end up resolved. This recovers from cases where an attestation
    landed without going through `answered` (e.g. a rollback or
    pre-refactor data).
    """
    if not await _orphans(project_id):
        return 0  # without waiting for the lock to say so
    now = datetime.now(timezone.utc)
    async with atomic():
        # Read again under the lock: somebody may have ended one since, and
        # who did must stand (CHT-2605).
        await take_writer_lock()
        orphans = await _orphans(project_id)
        for blocker, _intent, attestation in orphans:
            blocker.resolved_at = now
            blocker.resolved_by_id = attestation.approved_by
            await blocker.save(update_fields={"resolved_at", "resolved_by_id"})

        # Close any intents whose blockers are now all resolved.
        for intent, attestation in {i.id: (i, a) for _b, i, a in orphans}.values():
            if await OxydeTicketLimboBlocker.objects.filter(limbo_id=intent.id, resolved_at=None).exists():
                continue
            intent.cleared_at = now
            # Best-effort attribution: the approver of a blocker this
            # sweep resolved for the intent (not necessarily the
            # historically-final one). A user id, unlike the old literal
            # "system" which violated the FK; NULL if unknown.
            intent.cleared_by_id = attestation.approved_by
            await intent.save(update_fields={"cleared_at", "cleared_by_id"})

    if orphans:
        logger.info(
            "Cleaned up %d orphaned ticket limbo blockers for project=%s",
            len(orphans), project_id,
        )
    return len(orphans)


async def claimed_ahead(issue, user_id: str | None) -> list[OxydeTicketLimbo]:
    """End the claimer's own open requests to start a ticket they have now
    started ahead of its review. Inside the claim's transaction, which
    `hold` has cleared of anybody else's; the caller announces them."""
    now = datetime.now(timezone.utc)
    ended = []
    for intent in await OxydeTicketLimbo.objects.filter(
        issue_id=issue.id, limbo_type=LimboType.CLAIM, cleared_at=None,
    ).all():
        await OxydeTicketLimboBlocker.objects.filter(
            limbo_id=intent.id, resolved_at=None,
        ).update(resolved_at=now)
        intent.cleared_at, intent.cleared_by_id = now, user_id
        await intent.save(update_fields={"cleared_at", "cleared_by_id"})
        await _record(issue, user_id, LimboType.CLAIM, ActivityType.INTENT_CLEARED)
        ended.append(intent)
    return ended


async def _held_when_work_stopped(issue) -> str | None:
    """Who had ``issue`` when it last left in_progress or in_review
    (CHT-2432): its assignee now, taken back through each assignment
    since. Not always who claimed it: a ticket can be handed over
    while the work goes on. When several rows in a row say it stopped
    (a write that raced the lapse adds one), the first of them did."""
    under_way = {activity_value(IssueStatus.IN_PROGRESS), activity_value(IssueStatus.IN_REVIEW)}
    held_by = stopped_with = issue.assignee_id
    # raw: rowid breaks ties between activities of the same instant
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


async def undo_claim(issue_id: str, actor_id: str) -> UndoneClaim | None:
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
    await authorize_consequence(
        issue_update_actions(IssueUpdate(status=IssueStatus.TODO, assignee_id=None), IssueState.of(issue), None), issue,
    )
    await none_due(issue_id)
    intents = await OxydeTicketLimbo.objects.filter(issue_id=issue_id, cleared_at=None).all()
    for intent in intents:
        await call_off(intent, actor_id, reason=CLAIM_REJECTED_REASON)
    under_way = status in (IssueStatus.IN_PROGRESS, IssueStatus.IN_REVIEW)
    held_by = holder_id if under_way else await _held_when_work_stopped(issue)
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


async def after_claim_undone(undone: UndoneClaim, actor_id: str) -> None:
    """What follows a committed ``undo_claim``, best effort."""
    issue = undone.issue
    try:
        await epics.rederive_parents([issue.id, issue.parent_id], actor_id)
    except Exception:
        logger.exception("Failed to re-derive parents after undoing the claim of issue=%s", issue.id)
    await ticket_changed.follow(await issue_lookup.get_by_id(issue.id) or issue, reviewers=True)
    for intent in undone.intents:
        await announce(
            issue, actor_id, intent.limbo_type, ActivityType.INTENT_CANCELED,
            extra={"intent_initiator_id": intent.requested_by_id, "reason": CLAIM_REJECTED_REASON},
        )


async def ritual_deleted(ritual: OxydeRitual, deleted_by_id: str | None) -> None:
    """A deleted ritual holds nothing. Requests that waited on it alone are
    called off, saying so, and the ticket does not move. In the deletion's
    transaction."""
    now = datetime.now(timezone.utc)
    blockers = await OxydeTicketLimboBlocker.objects.filter(
        ritual_id=ritual.id, resolved_at=None,
    ).all()
    for blocker in blockers:
        intent = await OxydeTicketLimbo.objects.get_or_none(id=blocker.limbo_id)
        if intent is None or intent.cleared_at is not None:
            continue
        # Conditional update: a concurrent gate-complete/approve
        # resolving the same blocker wins; don't clobber its
        # attribution.
        resolved = await OxydeTicketLimboBlocker.objects.filter(
            id=blocker.id, resolved_at=None,
        ).update(resolved_at=now, resolved_by_id=deleted_by_id)
        if not resolved:
            continue

        remaining = await OxydeTicketLimboBlocker.objects.filter(
            limbo_id=intent.id, resolved_at=None,
        ).all()
        if remaining:
            continue
        intent.cleared_at = now
        intent.cleared_by_id = deleted_by_id
        await intent.save(update_fields={"cleared_at", "cleared_by_id"})
        await OxydeIssueActivity.objects.create(
            issue_id=intent.issue_id,
            user_id=deleted_by_id or intent.requested_by_id,
            activity_type=ActivityType.INTENT_CANCELED,
            # The limbo type in new_value, as every other
            # INTENT_CANCELED row; the reason in field_name (CHT-2193).
            new_value=intent.limbo_type.value,
            field_name=f"ritual '{ritual.name}' deleted",
        )


async def force_clear(issue, admin_id: str) -> int:
    """An admin calls off every request open on the ticket, all or none, so
    they can try again. Returns how many there were. Unlike `call_off`, the
    admin is named as who resolved each blocker, and an activity row or an
    inbox entry that can't be written undoes it."""
    open_on_it = OxydeTicketLimbo.objects.filter(issue_id=issue.id, cleared_at=None)
    if not await open_on_it.exists():
        return 0  # without waiting for the lock to say so
    now = datetime.now(timezone.utc)
    async with atomic():
        # Read under the lock: an answer may be ending one right now.
        await take_writer_lock()
        intents = await open_on_it.all()
        for intent in intents:
            await OxydeTicketLimboBlocker.objects.filter(
                limbo_id=intent.id, resolved_at=None,
            ).update(resolved_at=now, resolved_by_id=admin_id)
            intent.cleared_at = now
            intent.cleared_by_id = admin_id
            await intent.save(update_fields={"cleared_at", "cleared_by_id"})
            # Force-clear is "scrub" semantics: emit INTENT_CANCELED
            # rather than firing the auto-transition. The user must
            # re-attempt the claim/close, but the await primitive can
            # wake on the cancel.
            await OxydeIssueActivity.objects.create(
                issue_id=issue.id,
                user_id=admin_id,
                activity_type=ActivityType.INTENT_CANCELED,
                new_value=intent.limbo_type.value,
            )
        if intents:
            # Nothing on the ticket waits on a decision now: settle the gate
            # and review inbox entries, so a syncing client drops them
            # (CHT-1607). In here, because asking again opens new ones.
            await tell(NothingToDecide(issue_ids=[issue.id]))
    for intent in intents:
        await announce(
            issue, admin_id, intent.limbo_type, ActivityType.INTENT_CANCELED,
            extra={"intent_initiator_id": intent.requested_by_id},
        )
    return len(intents)
