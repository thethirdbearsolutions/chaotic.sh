"""A ticket whose turn in a round-robin group was answered is not asked for
another ritual because its move was refused for something else (CHT-2518)."""
import pytest

from app.enums import ApprovalMode, IssueStatus, RitualTrigger, SelectionMode, SprintStatus
from app.oxyde_models.issue import OxydeIssue
from app.oxyde_models.ritual import OxydeRitual, OxydeRitualGroup
from app.oxyde_models.sprint import OxydeSprint
from app.schemas.issue import IssueUpdate
from app.services.issue_service import ClaimRitualsError, IssueService, TicketRitualsError
from app.services.ritual_service import RitualService

pytestmark = pytest.mark.asyncio


@pytest.fixture
async def turns(test_project, test_user):
    """Two rituals that take turns, two claimed tickets, and a sprint."""
    class Turns:
        async def begin(self, trigger=RitualTrigger.TICKET_CLOSE, names=("one", "two"), **ticket):
            self.group = await OxydeRitualGroup.objects.create(
                project_id=test_project.id, name="turns", selection_mode=SelectionMode.ROUND_ROBIN)
            self.rituals = {}
            for name in names:
                self.rituals[name] = await OxydeRitual.objects.create(
                    project_id=test_project.id, name=name, prompt="?", trigger=trigger,
                    approval_mode=ApprovalMode.AUTO, group_id=self.group.id, note_required=False)
            self.sprint = await OxydeSprint.objects.create(
                project_id=test_project.id, name="Sprint 1", status=SprintStatus.ACTIVE, budget=100)
            self.tickets = [
                await OxydeIssue.objects.create(**{**dict(
                    project_id=test_project.id, identifier=f"{test_project.key}-{n}", number=n, title="t",
                    status=IssueStatus.IN_PROGRESS, creator_id=test_user.id, estimate=1,
                    claimed_at="2026-01-01T00:00:00+00:00"), **ticket})
                for n in range(901, 901 + len(names))]
            return self.tickets

        async def full(self, yes=True):
            await OxydeSprint.objects.filter(id=self.sprint.id).update(points_spent=500 if yes else 0)

        async def move(self, issue, status=IssueStatus.DONE):
            """Ask for it: the names of the rituals it waits on, [] if it moved."""
            try:
                await IssueService().update(
                    await OxydeIssue.objects.get(id=issue.id), IssueUpdate(status=status),
                    user_id=test_user.id, is_human_request=False)
            except (TicketRitualsError, ClaimRitualsError) as exc:
                return [r.name for r in exc.rituals]
            return []

        async def answer(self, issue, name):
            warnings = []
            await RitualService().attest_for_issue(
                self.rituals[name], issue.id, test_user.id, note="ran", warnings=warnings)
            return warnings

    return Turns()


async def _status(issue):
    return (await OxydeIssue.objects.get(id=issue.id)).status


async def _refused_once(turns, first, second, status=IssueStatus.DONE):
    """`first` is asked for a ritual and answers it, but a full sprint refuses
    the move; then `second` moves, which passes the turn on."""
    [asked] = await turns.move(first, status)
    await turns.full()
    assert await turns.answer(first, asked)
    await turns.full(False)
    assert await turns.move(second, status) == [asked]
    assert await turns.answer(second, asked) == []
    assert await _status(second) == status
    return asked


@pytest.mark.parametrize("trigger, status, ticket", [
    (RitualTrigger.TICKET_CLOSE, IssueStatus.DONE, {}),
    (RitualTrigger.TICKET_CLAIM, IssueStatus.IN_PROGRESS, {"status": IssueStatus.TODO, "claimed_at": None}),
])
async def test_the_answered_ticket_is_not_asked_again(turns, trigger, status, ticket):
    first, second = await turns.begin(trigger, **ticket)
    await _refused_once(turns, first, second, status)
    assert await turns.move(first, status) == []
    assert await _status(first) == status


async def test_a_reopened_ticket_takes_a_new_turn(turns):
    first, second = await turns.begin()
    asked = await _refused_once(turns, first, second)
    assert await turns.move(first) == []
    assert await turns.move(first, IssueStatus.TODO) == []
    [now] = await turns.move(first)
    assert now != asked


async def test_a_person_who_closes_it_ends_its_turn_too(turns, test_project, test_user):
    """Rituals need not hold them, so no ritual says that the turn is over."""
    first, second = await turns.begin()
    asked = await _refused_once(turns, first, second)
    test_project.human_rituals_required = False
    await test_project.save()
    await IssueService().update(
        await OxydeIssue.objects.get(id=first.id), IssueUpdate(status=IssueStatus.DONE),
        user_id=test_user.id, is_human_request=True)
    await turns.move(first, IssueStatus.TODO)
    [now] = await turns.move(first)
    assert now != asked


async def test_a_ritual_switched_off_meanwhile_holds_nothing(turns):
    first, second = await turns.begin()
    asked = await _refused_once(turns, first, second)
    await OxydeRitual.objects.filter(id=turns.rituals[asked].id).update(is_active=False)
    [now] = await turns.move(first)
    assert now != asked


@pytest.mark.asks_by_hand("the ritual is switched off by hand")
async def test_an_answer_with_a_change_that_is_refused_counts(turns, client, auth_headers, test_project):
    """The answer is kept though the close, sent with it, waits on another
    ritual (PR 861's review, finding 1)."""
    first, second = await turns.begin()
    review = await OxydeRitual.objects.create(
        project_id=test_project.id, name="review", prompt="?", trigger=RitualTrigger.TICKET_CLOSE,
        approval_mode=ApprovalMode.REVIEW, note_required=False)
    response = await client.patch(f"/api/issues/{first.id}", headers=auth_headers, json={
        "status": "done", "attest": {"one": "ran", "review": "read"}})
    assert response.status_code == 409, response.text
    await OxydeRitual.objects.filter(id=review.id).update(is_active=False)
    assert await turns.move(second) == ["one"]
    assert await turns.answer(second, "one") == []
    assert await turns.move(first) == []


async def test_an_answer_counts_when_the_request_ends_otherwise(turns, test_project, test_user):
    """The other ritual it waited on is deleted (finding 3)."""
    first, second = await turns.begin()
    other = await OxydeRitual.objects.create(
        project_id=test_project.id, name="other", prompt="?", trigger=RitualTrigger.TICKET_CLOSE,
        approval_mode=ApprovalMode.AUTO, note_required=False)
    assert await turns.move(first) == ["other", "one"]
    await turns.answer(first, "one")
    await RitualService().delete(other, deleted_by_id=test_user.id)
    assert await turns.move(second) == ["one"]
    assert await turns.answer(second, "one") == []
    assert await turns.move(first) == []


async def test_an_answer_given_while_it_is_done_is_no_turn(turns, test_project, test_user):
    """A person closes it past the ritual; the answer comes after (finding 2)."""
    first, second = await turns.begin()
    assert await turns.move(first) == ["one"]
    await OxydeIssue.objects.filter(id=first.id).update(status=IssueStatus.DONE)
    await turns.full()
    await turns.answer(first, "one")
    await turns.full(False)
    assert await turns.move(second) == ["one"]
    assert await turns.answer(second, "one") == []
    await turns.move(first, IssueStatus.TODO)
    assert await turns.move(first) == ["two"]


async def test_a_turn_used_late_does_not_move_the_others_back(turns):
    first, second, third = await turns.begin(names=("one", "two", "three"))
    assert await _refused_once(turns, first, second) == "one"
    assert await turns.move(third) == ["two"]
    assert await turns.answer(third, "two") == []
    assert await turns.move(first) == []
    await turns.move(second, IssueStatus.TODO)
    assert await turns.move(second) == ["three"]


async def test_an_answer_that_waits_for_approval_keeps_nothing(turns):
    first, second = await turns.begin()
    await OxydeRitual.objects.filter(id=turns.rituals["one"].id).update(approval_mode=ApprovalMode.REVIEW)
    ritual = await OxydeRitual.objects.get(id=turns.rituals["one"].id)
    service = RitualService()
    assert await service._answered_and_not_used(first.id, [ritual], ritual.trigger) == []
    await service.attest_for_issue(ritual, first.id, first.creator_id, note="ran")
    assert await service._answered_and_not_used(first.id, [ritual], ritual.trigger) == []


async def test_an_old_answer_approved_after_reopening_is_no_turn(turns, test_user):
    first, second = await turns.begin()
    await OxydeRitual.objects.filter(id=turns.rituals["one"].id).update(approval_mode=ApprovalMode.REVIEW)
    turns.rituals["one"] = await OxydeRitual.objects.get(id=turns.rituals["one"].id)
    service = RitualService()
    answer = await service.attest_for_issue(turns.rituals["one"], first.id, test_user.id, note="ran")
    await OxydeIssue.objects.filter(id=first.id).update(status=IssueStatus.DONE)
    await turns.move(first, IssueStatus.TODO)
    await service.approve_for_issue(answer, test_user.id)
    await OxydeRitualGroup.objects.filter(id=turns.group.id).update(last_selected_ritual_id=turns.rituals["one"].id)
    assert await turns.move(first) == ["two"]


async def test_a_start_that_need_not_wait_for_its_review_keeps_its_turn(turns):
    """Written is enough to start there, so written is enough to keep it."""
    first, second = await turns.begin(RitualTrigger.TICKET_CLAIM, status=IssueStatus.TODO, claimed_at=None)
    await OxydeRitual.objects.filter(group_id=turns.group.id).update(
        approval_mode=ApprovalMode.REVIEW, claim_before_approval=True)
    ritual = await OxydeRitual.objects.get(id=turns.rituals["one"].id)
    await RitualService().attest_for_issue(ritual, first.id, first.creator_id, note="plan")
    await OxydeRitualGroup.objects.filter(id=turns.group.id).update(last_selected_ritual_id=ritual.id)
    assert await turns.move(first, IssueStatus.IN_PROGRESS) == []
    assert await _status(first) == IssueStatus.IN_PROGRESS
