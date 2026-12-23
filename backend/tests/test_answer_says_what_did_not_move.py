"""Answering the last ritual says so when the ticket or the sprint it
should have moved did not move (CHT-2425, CHT-2426)."""

import pytest

from app.enums import ActivityType, ApprovalMode, IssueStatus, RitualTrigger, SprintStatus, UnestimatedHandling
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity
from app.oxyde_models.ritual import OxydeRitual
from app.oxyde_models.sprint import OxydeSprint
from app.schemas.issue import IssueUpdate
from app.services import epics, sprint_rotation, waiting_move
from app.services.issue_service import (
    AssigneeChangedError, ClaimUndoneError, ClaimUnreviewedError, IssueAlreadyClaimedError, IssueService, TicketRitualsError,
)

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

        # "Once that is settled, ask for the close again."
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


async def _ask_to_start(issue, user):
    from app.services.issue_service import ClaimRitualsError

    with pytest.raises(ClaimRitualsError):
        await IssueService().update(
            issue, IssueUpdate(status=IssueStatus.IN_PROGRESS), user_id=user.id, is_human_request=False,
        )


async def _intent_rows(issue):
    rows = await OxydeIssueActivity.objects.filter(issue_id=issue.id).all()
    return [(r.activity_type, r.field_name) for r in rows
            if r.activity_type in (ActivityType.INTENT_CLEARED, ActivityType.INTENT_CANCELED)]


async def test_a_start_that_a_label_holds(
    client, auth_headers, test_project, test_issue, test_user, test_label,
):
    ritual = await _ritual(test_project, RitualTrigger.TICKET_CLAIM, ApprovalMode.AUTO)
    await _ask_to_start(test_issue, test_user)
    response = await client.post(f"/api/issues/{test_issue.id}/labels", json={"label_id": test_label.id}, headers=auth_headers)
    assert response.status_code < 300, response.text
    response = await client.patch(
        f"/api/projects/{test_project.id}", json={"never_ready_labels": [test_label.name]}, headers=auth_headers,
    )
    assert response.status_code == 200, response.text
    [said] = (await _answer(client, auth_headers, ritual, test_issue))["warnings"]
    assert "was not started. A label keeps it from being started." in said
    assert said.endswith("Once that is settled, start it again.")


async def _ask_to_close_unclaimed(issue, user):
    from app.services.waiting_move import UnclaimedCloseRitualsError

    with pytest.raises(UnclaimedCloseRitualsError):
        await IssueService().update(
            issue, IssueUpdate(status=IssueStatus.DONE), user_id=user.id, is_human_request=False,
        )


@pytest.mark.parametrize("mode", list(ApprovalMode))
async def test_a_close_that_only_starts_the_ticket_says_so(
    client, auth_headers, test_project, test_issue, test_user, mode,
):
    """CHT-2517: nobody had claimed it, so its claim ritual came first."""
    await _sprint(test_project)
    ritual = await _ritual(test_project, RitualTrigger.TICKET_CLAIM, mode)
    await _ask_to_close_unclaimed(test_issue, test_user)

    [said] = (await _answer(client, auth_headers, ritual, test_issue))["warnings"]
    assert f"{test_issue.identifier} is started, not closed" in said and "can be asked for now" in said
    issue = await OxydeIssue.objects.get(id=test_issue.id)
    assert issue.status == IssueStatus.IN_PROGRESS
    # Whoever asked for the close hears it too.
    assert await _intent_rows(test_issue) == [(ActivityType.INTENT_CLEARED, waiting_move.STARTED_NOT_CLOSED)]

    # And it is true: the close goes through.
    await IssueService().update(
        issue, IssueUpdate(status=IssueStatus.DONE), user_id=test_user.id, is_human_request=False)
    assert (await OxydeIssue.objects.get(id=issue.id)).status == IssueStatus.DONE


async def test_a_close_someone_has_made_meanwhile_stands(client, auth_headers, test_project, test_issue, test_user):
    """By a person whom rituals do not hold: the answer does not open it again."""
    ritual = await _ritual(test_project, RitualTrigger.TICKET_CLAIM, ApprovalMode.AUTO)
    await _ask_to_close_unclaimed(test_issue, test_user)
    test_project.human_rituals_required = False
    await test_project.save()
    await IssueService().update(
        await OxydeIssue.objects.get(id=test_issue.id), IssueUpdate(status=IssueStatus.DONE), user_id=test_user.id)
    assert (await _answer(client, auth_headers, ritual, test_issue))["warnings"] == []
    assert (await OxydeIssue.objects.get(id=test_issue.id)).status == IssueStatus.DONE
    assert await _intent_rows(test_issue) == [(ActivityType.INTENT_CLEARED, None)]


@pytest.mark.parametrize("fails", [False, True])
async def test_a_ticket_someone_else_started_is_not_closed_either(
    client, auth_headers, test_project, test_issue, test_user, monkeypatch, fails,
):
    ritual = await _ritual(test_project, RitualTrigger.TICKET_CLAIM, ApprovalMode.AUTO)
    await _ask_to_close_unclaimed(test_issue, test_user)

    async def starts(*_a, **_k):
        await OxydeIssue.objects.filter(id=test_issue.id).update(status=IssueStatus.IN_PROGRESS)
        raise RuntimeError("after the move")

    if fails:
        monkeypatch.setattr(IssueService, "move", starts)
    else:
        await OxydeIssue.objects.filter(id=test_issue.id).update(status=IssueStatus.IN_PROGRESS)
    told = []

    async def broadcast(_team, _event, payload, **_k):
        told.append(payload.get("reason"))

    monkeypatch.setattr("app.websocket.broadcast_activity_event", broadcast)
    [said] = (await _answer(client, auth_headers, ritual, test_issue))["warnings"]
    assert "is started, not closed" in said
    assert await _intent_rows(test_issue) == [(ActivityType.INTENT_CLEARED, waiting_move.STARTED_NOT_CLOSED)]
    assert waiting_move.STARTED_NOT_CLOSED in told


async def test_a_label_that_holds_the_start_does_not_hold_the_close(
    client, auth_headers, test_project, test_issue, test_user, test_label,
):
    ritual = await _ritual(test_project, RitualTrigger.TICKET_CLAIM, ApprovalMode.AUTO)
    await _ask_to_close_unclaimed(test_issue, test_user)
    await client.post(f"/api/issues/{test_issue.id}/labels", json={"label_id": test_label.id}, headers=auth_headers)
    await client.patch(
        f"/api/projects/{test_project.id}", json={"never_ready_labels": [test_label.name]}, headers=auth_headers)
    [said] = (await _answer(client, auth_headers, ritual, test_issue))["warnings"]
    assert "A label keeps it from being started." in said
    assert said.endswith("That does not keep it from being closed: ask for the close again.")
    await IssueService().update(
        await OxydeIssue.objects.get(id=test_issue.id), IssueUpdate(status=IssueStatus.DONE),
        user_id=test_user.id, is_human_request=False)


async def test_what_was_asked_for_last_is_what_counts(client, auth_headers, test_project, test_issue, test_user):
    ritual = await _ritual(test_project, RitualTrigger.TICKET_CLAIM, ApprovalMode.AUTO)
    await _ask_to_close_unclaimed(test_issue, test_user)
    await _ask_to_start(await OxydeIssue.objects.get(id=test_issue.id), test_user)
    assert (await _answer(client, auth_headers, ritual, test_issue))["warnings"] == []
    assert await _intent_rows(test_issue) == [(ActivityType.INTENT_CLEARED, None)]


async def test_a_start_asked_for_first_and_then_a_close(client, auth_headers, test_project, test_issue, test_user):
    ritual = await _ritual(test_project, RitualTrigger.TICKET_CLAIM, ApprovalMode.AUTO)
    await _ask_to_start(test_issue, test_user)
    await _ask_to_close_unclaimed(await OxydeIssue.objects.get(id=test_issue.id), test_user)
    [said] = (await _answer(client, auth_headers, ritual, test_issue))["warnings"]
    assert "is started, not closed" in said


async def test_a_close_that_could_not_even_start_the_ticket(client, auth_headers, test_project, test_issue, test_user):
    sprint = await _sprint(test_project, budget=1)
    ritual = await _ritual(test_project, RitualTrigger.TICKET_CLAIM, ApprovalMode.AUTO)
    await _ask_to_close_unclaimed(test_issue, test_user)
    await OxydeSprint.objects.filter(id=sprint.id).update(points_spent=5)
    [said] = (await _answer(client, auth_headers, ritual, test_issue))["warnings"]
    assert "was not started. Sprint is in arrears" in said
    assert said.endswith("Once that is settled, ask for the close again.")


async def test_a_start_that_a_waiting_sprint_holds(client, auth_headers, test_project, test_issue, test_user):
    ritual = await _ritual(test_project, RitualTrigger.TICKET_CLAIM, ApprovalMode.AUTO)
    await _ask_to_start(test_issue, test_user)
    await _sprint(test_project, limbo=True)
    await OxydeRitual.objects.create(
        project_id=test_project.id, name="retro", prompt="p", trigger=RitualTrigger.EVERY_SPRINT,
        approval_mode=ApprovalMode.AUTO,
    )
    [said] = (await _answer(client, auth_headers, ritual, test_issue))["warnings"]
    assert "was not started. Sprint is in limbo" in said and "retro" in said


async def test_a_ticket_someone_else_started_ends_the_wait(
    client, auth_headers, test_project, test_issue, test_user,
):
    ritual = await _ritual(test_project, RitualTrigger.TICKET_CLAIM, ApprovalMode.AUTO)
    await _ask_to_start(test_issue, test_user)
    await OxydeIssue.objects.filter(id=test_issue.id).update(status=IssueStatus.IN_PROGRESS)
    assert (await _answer(client, auth_headers, ritual, test_issue))["warnings"] == []
    assert await _intent_rows(test_issue) == [(ActivityType.INTENT_CLEARED, None)]


@pytest.mark.parametrize("error, reason", [
    (lambda i: ClaimUnreviewedError(i.identifier), "its claim is still waiting for review"),
    (lambda i: ClaimUndoneError(i.id, i.identifier, None), "its claim was rejected"),
    (lambda i: IssueAlreadyClaimedError(i.id, i.identifier, "u1"), "someone else has it"),
    (lambda i: AssigneeChangedError(i.id, i.identifier, None), "it changed at the same moment"),
])
async def test_a_lost_race_is_not_a_server_fault(
    client, auth_headers, test_project, test_issue, test_user, monkeypatch, error, reason,
):
    ritual = await _ritual(test_project, RitualTrigger.TICKET_CLOSE, ApprovalMode.AUTO)
    await _ask_to_close(test_issue, test_user)

    async def loses(*args, **kwargs):
        raise error(test_issue)

    monkeypatch.setattr(IssueService, "update", loses)
    [said] = (await _answer(client, auth_headers, ritual, test_issue))["warnings"]
    assert reason in said.lower() and "server" not in said
    assert await _intent_rows(test_issue) == [(ActivityType.INTENT_CANCELED, reason)]


async def test_attesting_through_an_update_says_so_too(client, auth_headers, test_project, test_issue, test_user):
    """PATCH with `attest` and no status may close the ticket as well."""
    sprint = await _sprint(test_project, budget=1)
    await _ritual(test_project, RitualTrigger.TICKET_CLOSE, ApprovalMode.AUTO)
    await _ask_to_close(test_issue, test_user)
    await OxydeSprint.objects.filter(id=sprint.id).update(points_spent=5)
    response = await client.patch(
        f"/api/issues/{test_issue.id}", headers=auth_headers, json={"attest": {"look-back": "Yes."}, "priority": "high"},
    )
    assert response.status_code == 200, response.text
    [said] = response.json()["warnings"]
    assert "was not closed. Sprint is in arrears" in said
    assert response.json()["priority"] == "high"


async def test_an_answer_with_an_idempotency_key(client, auth_headers, test_project, test_issue, test_user):
    """Kept with its warning, and a repeat answers the same."""
    sprint = await _sprint(test_project, budget=1)
    ritual = await _ritual(test_project, RitualTrigger.TICKET_CLOSE, ApprovalMode.REVIEW)
    await _ask_to_close(test_issue, test_user)
    await OxydeSprint.objects.filter(id=sprint.id).update(points_spent=5)
    await client.post(f"/api/rituals/{ritual.id}/attest-issue/{test_issue.id}", json={}, headers=auth_headers)
    answers = [
        await client.post(
            f"/api/rituals/{ritual.id}/approve-issue/{test_issue.id}", json={},
            headers={**auth_headers, "Idempotency-Key": "answer-1"},
        ) for _ in range(2)
    ]
    assert answers[0].json() == answers[1].json()
    assert len(answers[0].json()["warnings"]) == 1
    assert len(await _intent_rows(test_issue)) == 1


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

    monkeypatch.setattr(epics, "notify_children_closed", fails)
    assert (await _answer(client, auth_headers, ritual, test_issue))["warnings"] == []
    assert (await OxydeIssue.objects.get(id=test_issue.id)).status == IssueStatus.DONE
    assert await _intent_rows(test_issue) == [(ActivityType.INTENT_CLEARED, None)]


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
