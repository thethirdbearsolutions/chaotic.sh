"""Answering the last ritual says so when the ticket or the sprint it
should have moved did not move (CHT-2425, CHT-2426)."""

import pytest

from app.enums import ActivityType, ApprovalMode, IssueStatus, RitualTrigger, SprintStatus, UnestimatedHandling
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity
from app.oxyde_models.ritual import OxydeRitual
from app.oxyde_models.sprint import OxydeSprint
from app.schemas.issue import IssueUpdate
from app.services import sprint_rotation
from app.services.issue_service import IssueService, TicketRitualsError

pytestmark = pytest.mark.asyncio


async def _ritual(project, trigger, mode):
    return await OxydeRitual.objects.create(
        project_id=project.id, name="look-back", prompt="Done?", trigger=trigger,
        approval_mode=mode, note_required=False,
    )


async def _sprint(project, **fields):
    return await OxydeSprint.objects.create(
        project_id=project.id, name="Sprint 1", number=1, status=SprintStatus.ACTIVE, **fields,
    )


async def _answer(client, auth_headers, ritual, issue):
    """Attest, approve or complete, as the ritual's mode asks. The answer
    to the last of them."""
    paths = {
        ApprovalMode.AUTO: ["attest-issue"], ApprovalMode.REVIEW: ["attest-issue", "approve-issue"],
        ApprovalMode.GATE: ["complete-issue"],
    }[ritual.approval_mode]
    for path in paths:
        response = await client.post(f"/api/rituals/{ritual.id}/{path}/{issue.id}", headers=auth_headers, json={})
        assert response.status_code == 200, response.text
    return response.json()


async def _ask_to_close(issue, user):
    with pytest.raises(TicketRitualsError):
        await IssueService().update(
            issue, IssueUpdate(status=IssueStatus.DONE), user_id=user.id, is_human_request=False,
        )


@pytest.mark.parametrize("mode", list(ApprovalMode))
class TestTheTicket:
    async def test_that_moved_warns_of_nothing(
        self, client, auth_headers, test_project, test_issue, test_user, mode,
    ):
        await _sprint(test_project)
        ritual = await _ritual(test_project, RitualTrigger.TICKET_CLOSE, mode)
        await _ask_to_close(test_issue, test_user)
        assert (await _answer(client, auth_headers, ritual, test_issue))["warnings"] == []
        assert (await OxydeIssue.objects.get(id=test_issue.id)).status == IssueStatus.DONE

    async def test_that_a_spent_budget_holds(
        self, client, auth_headers, test_project, test_issue, test_user, mode,
    ):
        sprint = await _sprint(test_project, budget=1)
        ritual = await _ritual(test_project, RitualTrigger.TICKET_CLOSE, mode)
        await _ask_to_close(test_issue, test_user)
        await OxydeSprint.objects.filter(id=sprint.id).update(points_spent=5)

        answer = await _answer(client, auth_headers, ritual, test_issue)
        assert answer["approved_at"]
        [said] = answer["warnings"]
        assert f"{test_issue.identifier} was not closed. Sprint is in arrears" in said
        assert (await OxydeIssue.objects.get(id=test_issue.id)).status != IssueStatus.DONE
        # Whoever asked for the close can see that it is not coming.
        [row] = await OxydeIssueActivity.objects.filter(
            issue_id=test_issue.id, activity_type=ActivityType.INTENT_CANCELED,
        ).all()
        assert (row.new_value, row.field_name) == ("close", "the sprint is over its budget")

        # "once that is settled, it can be closed"
        await OxydeSprint.objects.filter(id=sprint.id).update(points_spent=0)
        await IssueService().update(
            await OxydeIssue.objects.get(id=test_issue.id), IssueUpdate(status=IssueStatus.DONE),
            user_id=test_user.id, is_human_request=False,
        )


async def test_a_ticket_that_needs_an_estimate(client, auth_headers, test_project, test_issue, test_user):
    await _sprint(test_project)
    ritual = await _ritual(test_project, RitualTrigger.TICKET_CLOSE, ApprovalMode.AUTO)
    await _ask_to_close(test_issue, test_user)
    test_project.unestimated_handling = UnestimatedHandling.BLOCK_UNTIL_ESTIMATED
    await test_project.save()
    await OxydeIssue.objects.filter(id=test_issue.id).update(estimate=None)
    [said] = (await _answer(client, auth_headers, ritual, test_issue))["warnings"]
    assert "must be estimated before it can be completed" in said


async def test_a_ticket_canceled_meanwhile(client, auth_headers, test_project, test_issue, test_user):
    """The ended cases were silent too."""
    ritual = await _ritual(test_project, RitualTrigger.TICKET_CLOSE, ApprovalMode.AUTO)
    await _ask_to_close(test_issue, test_user)
    await OxydeIssue.objects.filter(id=test_issue.id).update(status=IssueStatus.CANCELED)
    [said] = (await _answer(client, auth_headers, ritual, test_issue))["warnings"]
    assert said == f"Your answer is saved, but {test_issue.identifier} was not closed. Ticket canceled."


async def test_a_failure_after_the_ticket_moved_is_not_a_ticket_that_did_not(
    client, auth_headers, test_project, test_issue, test_user, monkeypatch,
):
    ritual = await _ritual(test_project, RitualTrigger.TICKET_CLOSE, ApprovalMode.AUTO)
    await _ask_to_close(test_issue, test_user)

    async def fails(*args, **kwargs):
        raise RuntimeError("no inbox")

    monkeypatch.setattr(IssueService, "notify_children_closed", fails)
    assert (await _answer(client, auth_headers, ritual, test_issue))["warnings"] == []
    assert (await OxydeIssue.objects.get(id=test_issue.id)).status == IssueStatus.DONE


@pytest.mark.parametrize("mode", list(ApprovalMode))
async def test_the_sprint_says_so_until_it_moves(
    client, auth_headers, test_project, monkeypatch, mode,
):
    sprint = await _sprint(test_project, limbo=True)
    ritual = await _ritual(test_project, RitualTrigger.EVERY_SPRINT, mode)
    finish = sprint_rotation.finish_limbo

    async def fails(sprint):
        raise RuntimeError("disk I/O error")

    async def post(path):
        response = await client.post(
            f"/api/rituals/{ritual.id}/{path}", params={"project_id": test_project.id},
            headers=auth_headers, json={},
        )
        assert response.status_code == 200, response.text
        return response.json()

    last = {ApprovalMode.AUTO: "attest", ApprovalMode.REVIEW: "approve", ApprovalMode.GATE: "complete"}[mode]
    if mode == ApprovalMode.REVIEW:
        assert (await post("attest"))["warnings"] == []
    monkeypatch.setattr(sprint_rotation, "finish_limbo", fails)
    answer = await post(last)
    assert answer["approved_at"]
    [said] = answer["warnings"]
    assert "the sprint did not move on" in said and "disk" not in said
    assert (await OxydeSprint.objects.get(id=sprint.id)).limbo is True

    # Answering again is no plain success either, while it still fails.
    again = "complete" if mode == ApprovalMode.GATE else "attest"
    assert (await post(again))["warnings"] == [said]

    monkeypatch.setattr(sprint_rotation, "finish_limbo", finish)
    status = await client.get(
        "/api/rituals/limbo", params={"project_id": test_project.id}, headers=auth_headers,
    )
    assert status.json()["in_limbo"] is False
    assert (await OxydeSprint.objects.get(id=sprint.id)).status == SprintStatus.COMPLETED
