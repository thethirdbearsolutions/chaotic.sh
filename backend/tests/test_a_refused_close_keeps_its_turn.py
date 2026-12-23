"""A ticket whose turn in a round-robin group was answered is not asked for
another ritual because its move was refused for something else (CHT-2518)."""
import pytest

from app.enums import ApprovalMode, IssueStatus, RitualTrigger, SelectionMode, SprintStatus
from app.oxyde_models.issue import OxydeIssue, OxydeTicketLimbo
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
        async def begin(self, trigger=RitualTrigger.TICKET_CLOSE, **ticket):
            self.group = await OxydeRitualGroup.objects.create(
                project_id=test_project.id, name="turns", selection_mode=SelectionMode.ROUND_ROBIN)
            self.rituals = {}
            for name in ("one", "two"):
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
                for n in (901, 902)]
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
    assert not await OxydeTicketLimbo.objects.filter(keeps_turn=True).exists()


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
