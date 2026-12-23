"""What stops a ticket from starting or closing is asked however it starts
or closes (CHT-2603)."""
import pytest

from app.enums import ActivityType, ApprovalMode, IssueStatus, LimboType, RitualTrigger, UnestimatedHandling
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity, OxydeIssueLabel, OxydeTicketLimbo
from app.oxyde_models.label import OxydeLabel
from app.oxyde_models.ritual import OxydeRitual
from app.oxyde_models.user import OxydeUser
from app.services import start_and_close, waiting_move
from app.services.issue_errors import RequirementMissingError, StartHeldError

WORDS = "Nothing moves while the paint is wet"

STATUSES = pytest.mark.parametrize("status", [IssueStatus.IN_PROGRESS, IssueStatus.DONE])


@pytest.fixture
def ways(client, agent_headers, agent_user, test_project, test_issue):
    """Each way to start or close a ticket, giving what is said of it."""
    async def create(status):
        r = await client.post(
            f"/api/projects/{test_project.id}/issues", headers=agent_headers,
            json={"title": "New", "status": status.value},
        )
        return r.status_code, r.json()["detail"]

    async def update(status):
        r = await client.patch(f"/api/issues/{test_issue.id}", headers=agent_headers, json={"status": status.value})
        return r.status_code, r.json()["detail"]

    async def waited(status):
        intent = await OxydeTicketLimbo.objects.create(
            issue_id=test_issue.id, requested_by_id=agent_user.id, move_due=True,
            limbo_type=LimboType.CLAIM if status == IssueStatus.IN_PROGRESS else LimboType.CLOSE,
        )
        return await waiting_move.finish(test_issue.id, intent, agent_user.id)

    return create, update, waited


async def _ritual(project, trigger, name):
    return await OxydeRitual.objects.create(
        project_id=project.id, name=name, prompt="Did you?", trigger=trigger, approval_mode=ApprovalMode.AUTO)


@pytest.mark.asyncio
@STATUSES
async def test_a_new_rule_stops_every_way_in_with_the_same_words(monkeypatch, ways, test_issue, status):
    async def made_up(ticket):
        raise RequirementMissingError(WORDS)

    rules = "START_RULES" if status == IssueStatus.IN_PROGRESS else "CLOSE_RULES"
    monkeypatch.setattr(start_and_close, rules, [*getattr(start_and_close, rules), made_up])
    before = await OxydeIssue.objects.count()
    create, update, waited = ways

    assert await create(status) == (400, WORDS)
    assert await update(status) == (400, WORDS)
    assert f"{WORDS}." in await waited(status)

    assert await OxydeIssue.objects.count() == before
    assert (await OxydeIssue.objects.get(id=test_issue.id)).status == test_issue.status


@pytest.mark.asyncio
@STATUSES
async def test_an_estimate_is_asked_for_before_any_ritual(ways, test_project, status):
    """Nobody is asked about a start or close that could not happen."""
    test_project.require_estimate_on_claim = True
    test_project.unestimated_handling = UnestimatedHandling.BLOCK_UNTIL_ESTIMATED
    await test_project.save(update_fields={"require_estimate_on_claim", "unestimated_handling"})
    await _ritual(test_project, RitualTrigger.TICKET_CLAIM, "design")
    await _ritual(test_project, RitualTrigger.TICKET_CLOSE, "tests")
    create, update, _ = ways

    for way in (create, update):
        code, said = await way(status)
        assert code == 400 and "stimate" in said
    assert not await OxydeTicketLimbo.objects.count()


@pytest.mark.asyncio
async def test_a_waiting_start_is_judged_by_who_asked_for_it(
    agent_user, test_user, test_team, test_project, test_issue,
):
    """The holder of a lapsed claim may take a held-back ticket up again,
    whoever answers, and though they can no longer be assigned it."""
    test_project.never_ready_labels = '["Later"]'
    await test_project.save(update_fields={"never_ready_labels"})
    label = await OxydeLabel.objects.create(team_id=test_team.id, name="Later")
    await OxydeIssueLabel.objects.create(issue_id=test_issue.id, label_id=label.id)
    await OxydeIssue.objects.filter(id=test_issue.id).update(assignee_id=agent_user.id, status=IssueStatus.TODO)
    await OxydeIssueActivity.objects.create(
        issue_id=test_issue.id, user_id=agent_user.id, activity_type=ActivityType.LEASE_EXPIRED)
    intent = await OxydeTicketLimbo.objects.create(
        issue_id=test_issue.id, requested_by_id=agent_user.id, move_due=True, limbo_type=LimboType.CLAIM)
    await OxydeUser.objects.filter(id=agent_user.id).update(is_active=False)

    assert await waiting_move.finish(test_issue.id, intent, test_user.id) is None
    assert (await OxydeIssue.objects.get(id=test_issue.id)).status == IssueStatus.IN_PROGRESS


@pytest.mark.asyncio
@pytest.mark.parametrize("error, advice", [
    (StartHeldError, "That does not keep it from being closed: ask for the close again."),
    (RequirementMissingError, "Once that is settled, ask for the close again."),
])
async def test_someone_who_wanted_a_close_is_told_whether_the_rule_stops_that_too(
    monkeypatch, agent_user, test_issue, error, advice,
):
    async def made_up(ticket):
        raise error(WORDS)

    monkeypatch.setattr(start_and_close, "START_RULES", [made_up])
    intent = await OxydeTicketLimbo.objects.create(
        issue_id=test_issue.id, requested_by_id=agent_user.id, move_due=True,
        limbo_type=LimboType.CLAIM, for_close=True)
    assert (await waiting_move.finish(test_issue.id, intent, agent_user.id)).endswith(f"{WORDS}. {advice}")
