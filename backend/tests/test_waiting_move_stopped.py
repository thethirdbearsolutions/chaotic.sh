"""A start or close that waits on somebody, stopped between each write
(CHT-2540).

Two facts are each saved whole or not at all:

* the answer: the attestation, its activity, and the request it settles;
* the move: the ticket's status, its activity, the sprint's points and the
  transaction that says why.

They are two, not one: an answer stands when the move it allows is
refused (a sprint over budget, say). So a server that stops between them
leaves the answer and an unmoved ticket, never a move without its answer
or its charge; and when it starts again it makes the move (CHT-2537).
"""
import contextlib
import os

import pytest
from oxyde.db import transaction as oxyde_transaction
from oxyde.db.pool import AsyncDatabase

from app.enums import ActivityType, ApprovalMode, IssueStatus, LimboType, RitualTrigger, SprintStatus
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.issue import (
    OxydeBudgetTransaction, OxydeIssue, OxydeIssueActivity, OxydeTicketLimbo, OxydeTicketLimboBlocker,
)
from app.oxyde_models.ritual import OxydeRitual, OxydeRitualAttestation, OxydeRitualRejection
from app.oxyde_models.sprint import OxydeSprint
from app.schemas.issue import IssueUpdate
from app.services import waiting_move
from app.services.issue_errors import CannotPointAtError
from app.services.issue_service import ClaimRitualsError, IssueService, TicketRitualsError
from app.services.ritual_service import RitualService

from .test_ritual_reject import agent, owner  # noqa: F401 -- fixtures


class Stopped(BaseException):
    """The server is gone: nothing catches it, nothing runs after it."""


class Refused(Exception):
    """One write failed; the server goes on."""


class Writes:
    """Counts the writes, commits included, and stops at the ``at``-th."""

    def __init__(self, at: int, how: type):
        self.at, self.how, self.seen, self.log, self.off = at, how, 0, [], False

    def next(self, what: str) -> None:
        if self.off:
            return
        if self.how is Stopped and self.seen >= self.at:
            raise Stopped
        self.seen += 1
        self.log.append(what)
        if self.seen == self.at:
            raise self.how

    def statement(self, ir: dict) -> None:
        if ir["op"] == "raw":
            sql = " ".join(ir["sql"].split())
            if sql.upper().startswith(("SELECT", "WITH")) or sql.endswith("WHERE 0"):
                return
            self.next(" ".join(sql.split()[:3]))
        elif ir["op"] != "select":
            self.next(f"{ir['op']} {ir['table']}")

    @contextlib.contextmanager
    def __call__(self):
        def watched(real):
            async def execute(db, ir):
                self.statement(ir)
                return await real(db, ir)
            return execute

        real_commit = oxyde_transaction._commit_transaction

        async def commit(tx_id):
            try:
                self.next("commit")
            except BaseException:  # as SQLite does for a server that is gone, or a refused commit
                await oxyde_transaction._rollback_transaction(tx_id)
                raise
            await real_commit(tx_id)

        with pytest.MonkeyPatch.context() as patch:
            patch.setattr(AsyncDatabase, "execute", watched(AsyncDatabase.execute))
            patch.setattr(oxyde_transaction.AsyncTransaction, "execute", watched(oxyde_transaction.AsyncTransaction.execute))
            patch.setattr(oxyde_transaction, "_commit_transaction", commit)
            yield self


@pytest.fixture
def world(test_project, test_user, agent, owner):  # noqa: F811
    """Fresh tickets of one project, with an active sprint."""
    class World:
        number = 0
        project, person, worker = test_project, test_user, agent

        async def sprint(self):
            return await OxydeSprint.objects.create(
                project_id=test_project.id, name="Sprint 1", status=SprintStatus.ACTIVE, budget=10_000)

        async def ritual(self, trigger, mode, **fields):
            return await OxydeRitual.objects.create(
                project_id=test_project.id, name="tests", prompt="?", trigger=trigger, approval_mode=mode, **fields)

        async def ticket(self, **fields):
            World.number += 1
            n = 500 + World.number
            return await OxydeIssue.objects.create(**{**dict(
                project_id=test_project.id, identifier=f"{test_project.key}-{n}", number=n, title="One",
                status=IssueStatus.TODO, estimate=2, creator_id=test_user.id), **fields})

        async def ask(self, issue, status):
            with pytest.raises((ClaimRitualsError, TicketRitualsError)):
                await IssueService().update(
                    issue, IssueUpdate(status=status), user_id=agent.id, is_human_request=False)

    return World()


async def _count(model, **where) -> int:
    return await model.objects.filter(**where).count()


async def _until_unstopped(prepare, act, check, how):
    """Run ``act`` on something new each time, stopped one write later each
    time, until it gets to its end. Returns what ``check`` said of each."""
    found = []
    for at in range(1, 200):
        subject = await prepare()
        writes = Writes(at, how)
        with writes():
            # A refused write reaches the caller as the ORM's error.
            with contextlib.suppress(Stopped if how is Stopped else Exception):
                await act(subject)
        found.append(await check(subject, writes))
        if writes.seen < at:
            if path := os.environ.get("WRITE_LOG"):
                with open(path, "a") as f:
                    f.write(f"{os.environ['PYTEST_CURRENT_TEST']}\n  " + "\n  ".join(writes.log) + "\n")
            return found
    raise AssertionError("never got to its end")


def _whole(facts: dict, writes: Writes) -> bool:
    """All of the facts or none of them."""
    assert len(set(facts.values())) == 1, f"saved in part, stopped at {writes.log[-1:]} ({writes.at}): {facts}"
    return next(iter(facts.values()))


@pytest.mark.parametrize("how", [Stopped, Refused])
@pytest.mark.parametrize("mode", list(ApprovalMode))
@pytest.mark.parametrize("move", [LimboType.CLAIM, LimboType.CLOSE])
async def test_the_last_answer(world, move, mode, how):
    closing = move == LimboType.CLOSE
    status = IssueStatus.DONE if closing else IssueStatus.IN_PROGRESS
    sprint = await world.sprint()
    ritual = await world.ritual(RitualTrigger.TICKET_CLOSE if closing else RitualTrigger.TICKET_CLAIM, mode)
    points = 0

    async def prepare():
        nonlocal points
        issue = await world.ticket()
        if closing:  # claimed once, so only the close is asked about
            await OxydeIssue.objects.filter(id=issue.id).update(claimed_at=issue.created_at)
            issue = await OxydeIssue.objects.get(id=issue.id)
        await world.ask(issue, status)
        points = (await OxydeSprint.objects.get(id=sprint.id)).points_spent
        if mode == ApprovalMode.REVIEW:
            return issue, await RitualService().attest_for_issue(ritual, issue.id, world.worker.id, note="ran")
        return issue, None

    async def act(subject):
        issue, attestation = subject
        if mode == ApprovalMode.REVIEW:
            await RitualService().approve_for_issue(attestation, world.person.id)
        elif mode == ApprovalMode.GATE:
            await RitualService().complete_gate_ritual_for_issue(ritual, issue.id, world.person.id, note="ok")
        else:
            await RitualService().attest_for_issue(ritual, issue.id, world.worker.id, note="ran")

    async def look(issue, writes):
        said = ActivityType.RITUAL_APPROVED if mode == ApprovalMode.REVIEW else ActivityType.RITUAL_ATTESTED
        [request] = await OxydeTicketLimbo.objects.filter(issue_id=issue.id).all()
        answered = _whole({
            "attestation": await _count(OxydeRitualAttestation, issue_id=issue.id, approved_at__isnull=False) == 1,
            "activity": await _count(OxydeIssueActivity, issue_id=issue.id, activity_type=said) == 1,
            "blocker": await _count(OxydeTicketLimboBlocker, limbo_id=request.id, resolved_at__isnull=False) == 1,
            "request": request.cleared_at is not None,
        }, writes)
        row = await OxydeIssue.objects.get(id=issue.id)
        facts = {
            "status": row.status == status,
            "activity": await _count(
                OxydeIssueActivity, issue_id=issue.id, activity_type=ActivityType.STATUS_CHANGED) == 1,
        }
        if closing:
            charged = (await OxydeSprint.objects.get(id=sprint.id)).points_spent - points
            assert charged in (0, 2)
            facts |= {
                "completed_at": row.completed_at is not None,
                "points": charged == 2,
                "transaction": await _count(OxydeBudgetTransaction, issue_id=issue.id) == 1,
            }
        else:
            facts |= {"claimed_at": row.claimed_at is not None, "assignee": row.assignee_id == world.worker.id}
        moved = _whole(facts, writes)
        ended = await _count(OxydeIssueActivity, issue_id=issue.id, activity_type__in=[
            ActivityType.INTENT_CLEARED, ActivityType.INTENT_CANCELED])
        return answered, moved, ended

    async def check(subject, writes):
        issue, _ = subject
        before = await look(issue, writes)
        # The server starts again, twice.
        assert await waiting_move.finish_interrupted() == (before == (True, False, 0))
        assert await waiting_move.finish_interrupted() == 0
        assert await look(issue, writes) == ((True, True, 1) if before == (True, False, 0) else before)
        return before

    found = await _until_unstopped(prepare, act, check, how)
    assert found[0] == (False, False, 0)
    assert found[-1] == (True, True, 1)
    assert all(answered for answered, moved, _ in found if moved)
    if how is Stopped:
        # The gap between the two transactions, which `check` sees finished.
        assert (True, False, 0) in found
        assert (True, True, 0) in found  # moved, and `chaotic await` not told
    else:
        # The server went on: whoever waits always hears how it ended, unless
        # the write that failed is the one that says so.
        assert found.count((True, False, 0)) == 0
        assert (True, False, 1) in found


@pytest.mark.parametrize("how", [Stopped, Refused])
@pytest.mark.parametrize("mode", list(ApprovalMode))
async def test_asking(world, mode, how):
    """The request, what it waits on, and the asking of whoever decides."""
    ritual = await world.ritual(RitualTrigger.TICKET_CLAIM, mode)

    async def act(issue):
        with contextlib.suppress(ClaimRitualsError):
            await IssueService().update(
                issue, IssueUpdate(status=IssueStatus.IN_PROGRESS), user_id=world.worker.id, is_human_request=False)

    async def check(issue, writes):
        requests = await OxydeTicketLimbo.objects.filter(issue_id=issue.id).all()
        facts = {
            "request": len(requests) == 1,
            "waits on": bool(requests) and await _count(
                OxydeTicketLimboBlocker, limbo_id=requests[0].id, ritual_id=ritual.id) == 1,
        }
        if mode == ApprovalMode.GATE:
            facts["asked"] = await _count(OxydeInboxEntry, issue_id=issue.id) > 0
        assert (await OxydeIssue.objects.get(id=issue.id)).status == IssueStatus.TODO
        return _whole(facts, writes)

    found = await _until_unstopped(world.ticket, act, check, how)
    assert (found[0], found[-1]) == (False, True)


@pytest.mark.parametrize("how", [Stopped, Refused])
async def test_canceling_the_ticket_calls_it_off(world, how):
    await world.ritual(RitualTrigger.TICKET_CLAIM, ApprovalMode.GATE)

    async def prepare():
        issue = await world.ticket()
        await world.ask(issue, IssueStatus.IN_PROGRESS)
        return await OxydeIssue.objects.get(id=issue.id)

    async def act(issue):
        await IssueService().update(
            issue, IssueUpdate(status=IssueStatus.CANCELED), user_id=world.person.id, is_human_request=True)

    async def check(issue, writes):
        [request] = await OxydeTicketLimbo.objects.filter(issue_id=issue.id).all()
        return _whole({
            "status": (await OxydeIssue.objects.get(id=issue.id)).status == IssueStatus.CANCELED,
            "request": request.cleared_at is not None,
            "blocker": await _count(OxydeTicketLimboBlocker, limbo_id=request.id, resolved_at__isnull=False) == 1,
        }, writes)

    found = await _until_unstopped(prepare, act, check, how)
    assert (found[0], found[-1]) == (False, True)


@pytest.mark.parametrize("how", [Stopped, Refused])
async def test_rejecting_a_claim_that_went_ahead_undoes_it(world, how):
    """CHT-1379: the rejection and the undoing are one fact."""
    ritual = await world.ritual(RitualTrigger.TICKET_CLAIM, ApprovalMode.REVIEW, claim_before_approval=True)

    async def prepare():
        issue = await world.ticket()
        await RitualService().attest_for_issue(ritual, issue.id, world.worker.id, note="plan")
        await IssueService().update(
            issue, IssueUpdate(status=IssueStatus.IN_PROGRESS, assignee_id=world.worker.id),
            user_id=world.worker.id, is_human_request=False)
        return issue

    async def act(issue):
        await RitualService().reject_for_issue(ritual, issue.id, world.person.id, "no")

    async def check(issue, writes):
        row = await OxydeIssue.objects.get(id=issue.id)
        return _whole({
            "rejection": await _count(OxydeRitualRejection, issue_id=issue.id) == 1,
            "attestation gone": await _count(OxydeRitualAttestation, issue_id=issue.id) == 0,
            "status": row.status == IssueStatus.TODO,
            "unassigned": row.assignee_id is None,
            "claim mark": row.claimed_at is None,
        }, writes)

    found = await _until_unstopped(prepare, act, check, how)
    assert (found[0], found[-1]) == (False, True)


async def _answered_then_stopped(world, ritual, target, **fields):
    """A ticket whose last answer was saved, and the server stopped there."""
    issue = await world.ticket(**fields)
    await world.ask(issue, target)
    with pytest.MonkeyPatch.context() as patch:
        async def stop(*_a, **_k):
            raise Stopped
        patch.setattr(waiting_move, "go_on", stop)
        with pytest.raises(Stopped):
            await RitualService().complete_gate_ritual_for_issue(ritual, issue.id, world.person.id, note="ok")
    return await OxydeIssue.objects.get(id=issue.id)


async def _how_it_ended(issue):
    return [(a.activity_type, a.field_name) for a in await OxydeIssueActivity.objects.filter(
        issue_id=issue.id, activity_type__in=[ActivityType.INTENT_CLEARED, ActivityType.INTENT_CANCELED]).all()]


async def test_a_full_sprint_still_refuses_the_move_at_startup(world):
    """It ends with the reason, and a later start does not try again."""
    sprint = await world.sprint()
    ritual = await world.ritual(RitualTrigger.TICKET_CLAIM, ApprovalMode.GATE)
    issue = await _answered_then_stopped(world, ritual, IssueStatus.IN_PROGRESS)
    await OxydeSprint.objects.filter(id=sprint.id).update(budget=1, points_spent=5)

    assert await waiting_move.finish_interrupted() == 1
    [(how, why)] = await _how_it_ended(issue)
    assert how == ActivityType.INTENT_CANCELED and why

    await OxydeSprint.objects.filter(id=sprint.id).update(budget=100)
    assert await waiting_move.finish_interrupted() == 0
    assert (await OxydeIssue.objects.get(id=issue.id)).status == IssueStatus.TODO


async def test_a_refused_move_is_not_made_at_a_later_startup(world):
    sprint = await world.sprint()
    ritual = await world.ritual(RitualTrigger.TICKET_CLAIM, ApprovalMode.GATE)
    issue = await world.ticket()
    await world.ask(issue, IssueStatus.IN_PROGRESS)
    await OxydeSprint.objects.filter(id=sprint.id).update(budget=1, points_spent=5)
    await RitualService().complete_gate_ritual_for_issue(ritual, issue.id, world.person.id, note="ok")
    assert [how for how, _ in await _how_it_ended(issue)] == [ActivityType.INTENT_CANCELED]

    await OxydeSprint.objects.filter(id=sprint.id).update(budget=100)
    assert await waiting_move.finish_interrupted() == 0
    assert (await OxydeIssue.objects.get(id=issue.id)).status == IssueStatus.TODO


async def test_a_ticket_canceled_meanwhile_stays_canceled(world):
    ritual = await world.ritual(RitualTrigger.TICKET_CLAIM, ApprovalMode.GATE)
    issue = await _answered_then_stopped(world, ritual, IssueStatus.IN_PROGRESS)
    await OxydeIssue.objects.filter(id=issue.id).update(status=IssueStatus.CANCELED)

    assert await waiting_move.finish_interrupted() == 1
    assert await waiting_move.finish_interrupted() == 0
    assert await _how_it_ended(issue) == [(ActivityType.INTENT_CANCELED, waiting_move.TICKET_CANCELED_REASON)]
    assert (await OxydeIssue.objects.get(id=issue.id)).status == IssueStatus.CANCELED


async def test_an_answer_nobody_waited_for_moves_nothing_at_startup(world):
    """It leaves a settled row too, but asked for no move."""
    ritual = await world.ritual(RitualTrigger.TICKET_CLAIM, ApprovalMode.AUTO)
    issue = await world.ticket()
    await RitualService().attest_for_issue(ritual, issue.id, world.worker.id, note="ran")
    assert await _count(OxydeTicketLimbo, issue_id=issue.id, cleared_at__isnull=False) == 1

    assert await waiting_move.finish_interrupted() == 0
    assert (await OxydeIssue.objects.get(id=issue.id)).status == IssueStatus.TODO


async def test_two_that_finish_the_same_close_charge_the_sprint_once(world):
    sprint = await world.sprint()
    ritual = await world.ritual(RitualTrigger.TICKET_CLOSE, ApprovalMode.GATE)
    issue = await _answered_then_stopped(
        world, ritual, IssueStatus.DONE, claimed_at="2026-01-01T00:00:00+00:00")
    [request] = await OxydeTicketLimbo.objects.filter(issue_id=issue.id).all()

    # Both read the ticket before either moves it.
    also = await OxydeIssue.objects.get(id=issue.id)
    await IssueService().move(issue, IssueStatus.DONE, world.person.id, request.id)
    with pytest.raises(waiting_move.MoveNotDueError):
        await IssueService().move(also, IssueStatus.DONE, world.person.id, request.id)
    assert (await OxydeSprint.objects.get(id=sprint.id)).points_spent == 2
    # What the loser says, not that the server went wrong.
    for changed in (waiting_move.MoveNotDueError(request.id), CannotPointAtError("Assignee not found")):
        assert IssueService().why_not_moved(changed)[0] == "it changed at the same moment"


async def _by_hand(world, issue, *statuses):
    for status in statuses:
        await IssueService().update(
            await OxydeIssue.objects.get(id=issue.id), IssueUpdate(status=status),
            user_id=world.person.id, is_human_request=True)


@pytest.mark.parametrize("closing, by_hand", [
    (False, [IssueStatus.IN_PROGRESS, IssueStatus.DONE]),
    (False, [IssueStatus.IN_PROGRESS, IssueStatus.TODO]),
    (False, [IssueStatus.CANCELED, IssueStatus.BACKLOG]),
    (True, [IssueStatus.DONE, IssueStatus.TODO]),
])
async def test_what_people_did_since_stands(world, closing, by_hand):
    """A mark a failure left behind, on a server that went on: a start weeks
    later must not move the ticket again, nor charge the sprint again."""
    sprint = await world.sprint()
    ritual = await world.ritual(
        RitualTrigger.TICKET_CLOSE if closing else RitualTrigger.TICKET_CLAIM, ApprovalMode.GATE)
    fields = {"claimed_at": "2026-01-01T00:00:00+00:00"} if closing else {}
    issue = await _answered_then_stopped(
        world, ritual, IssueStatus.DONE if closing else IssueStatus.IN_PROGRESS, **fields)
    await _by_hand(world, issue, *by_hand)
    points = (await OxydeSprint.objects.get(id=sprint.id)).points_spent

    assert await waiting_move.finish_interrupted() == 0
    assert (await OxydeIssue.objects.get(id=issue.id)).status == by_hand[-1]
    assert (await OxydeSprint.objects.get(id=sprint.id)).points_spent == points


async def test_a_ticket_already_there_ends_the_request_once(world):
    ritual = await world.ritual(RitualTrigger.TICKET_CLAIM, ApprovalMode.GATE)
    issue = await _answered_then_stopped(world, ritual, IssueStatus.IN_PROGRESS)
    await OxydeIssue.objects.filter(id=issue.id).update(status=IssueStatus.IN_PROGRESS)
    assert await waiting_move.finish_interrupted() == 1
    assert await waiting_move.finish_interrupted() == 0
    assert await _how_it_ended(issue) == [(ActivityType.INTENT_CLEARED, None)]


@pytest.mark.parametrize("there", [True, False])
async def test_a_move_that_fails_leaves_nothing_due(world, monkeypatch, there):
    """Moved by someone else as it failed, or not moved, when even the reason
    can't be written."""
    ritual = await world.ritual(RitualTrigger.TICKET_CLAIM, ApprovalMode.GATE)
    issue = await world.ticket()
    await world.ask(issue, IssueStatus.IN_PROGRESS)

    async def fails(self, issue, *_a, **_k):
        if there:
            await OxydeIssue.objects.filter(id=issue.id).update(status=IssueStatus.IN_PROGRESS)
        else:
            monkeypatch.setattr(OxydeIssueActivity.objects, "create", fails_too)
        raise RuntimeError("no")

    async def fails_too(*_a, **_k):
        raise RuntimeError("no")

    monkeypatch.setattr(IssueService, "move", fails)
    await RitualService().complete_gate_ritual_for_issue(ritual, issue.id, world.person.id, note="ok")
    assert await _count(OxydeTicketLimbo, issue_id=issue.id, move_due=True) == 0


async def test_a_claim_undone_since_leaves_nothing_to_close(world):
    ritual = await world.ritual(RitualTrigger.TICKET_CLOSE, ApprovalMode.GATE)
    issue = await _answered_then_stopped(
        world, ritual, IssueStatus.DONE, claimed_at="2026-01-01T00:00:00+00:00", status=IssueStatus.IN_PROGRESS)
    await waiting_move.undo_claim(issue.id, world.person.id)
    assert await waiting_move.finish_interrupted() == 0
    assert (await OxydeIssue.objects.get(id=issue.id)).status == IssueStatus.TODO
