"""One module says whether a sprint stops you, and charges it (CHT-2510)."""
import ast
from pathlib import Path

import pytest

import app.services
from app.enums import IssueStatus, RitualTrigger, SprintStatus
from app.oxyde_models.issue import OxydeIssue
from app.oxyde_models.ritual import OxydeRitual
from app.oxyde_models.sprint import OxydeSprint
from app.schemas.sprint import SprintResponse
from app.services import sprint_gate

SERVICES = Path(app.services.__file__).parent


def test_it_does_not_load_the_service_that_calls_it():
    imported = {
        name
        for node in ast.walk(ast.parse((SERVICES / "sprint_gate.py").read_text()))
        if isinstance(node, (ast.Import, ast.ImportFrom))
        for name in (getattr(node, "module", None) or "", *(a.name for a in node.names))
    }
    assert not {n for n in imported if "issue_service" in n or "ritual_service" in n}


async def _sprint(project, **fields):
    return await OxydeSprint.objects.create(
        project_id=project.id, name="Sprint 1", status=SprintStatus.ACTIVE, **fields)


@pytest.mark.parametrize("budget, spent, said", [
    (10, 12, (True, 2, -2)),
    (10, 10, (False, 0, 0)),
    (10, 4, (False, 0, 6)),
    (0, 1, (True, 1, -1)),
    (None, 9, (False, 0, None)),
])
async def test_the_sprint_says_what_the_gate_does(
    client, auth_headers, test_project, test_user, budget, spent, said,
):
    """What the response calls arrears is what refuses a claim and a charge."""
    sprint = await _sprint(test_project, budget=budget, points_spent=spent)
    body = (await client.get(f"/api/sprints/{sprint.id}", headers=auth_headers)).json()
    assert (body["in_arrears"], body["arrears_by"], body["points_remaining"]) == said

    issue = await OxydeIssue.objects.create(
        project_id=test_project.id, identifier=f"{test_project.key}-1", number=1, title="One",
        creator_id=test_user.id)
    for attempt in (
        lambda: sprint_gate.refuse_if_stopped(test_project.id),
        lambda: sprint_gate.charge(issue, test_project, 1),
    ):
        if said[0]:
            with pytest.raises(sprint_gate.SprintInArrearsError) as refused:
                await attempt()
            assert refused.value.arrears_by == said[1]
        else:
            await attempt()


async def test_limbo_is_said_before_arrears(test_project):
    await OxydeRitual.objects.create(
        project_id=test_project.id, name="retro", prompt="?", trigger=RitualTrigger.EVERY_SPRINT)
    await _sprint(test_project, budget=1, points_spent=5, limbo=True)
    with pytest.raises(sprint_gate.SprintInLimboError):
        await sprint_gate.refuse_if_stopped(test_project.id)


@pytest.mark.parametrize("status", list(IssueStatus))
async def test_a_full_sprint_stops_three_moves(client, auth_headers, test_project, test_issue, status):
    await _sprint(test_project, budget=1, points_spent=5)
    came_from = IssueStatus.IN_REVIEW if status == IssueStatus.TODO else IssueStatus.TODO
    await OxydeIssue.objects.filter(id=test_issue.id).update(status=came_from)
    answer = await client.patch(
        f"/api/issues/{test_issue.id}", headers=auth_headers, json={"status": status.value})
    stopped = status in {IssueStatus.IN_PROGRESS, IssueStatus.DONE, IssueStatus.CANCELED}
    assert answer.status_code == (409 if stopped else 200)


def test_a_sprint_event_carries_it_too():
    sprint = OxydeSprint(name="S", project_id="p", budget=3, points_spent=5)
    said = SprintResponse.model_validate(sprint, from_attributes=True).model_dump(mode="json")
    assert (said["in_arrears"], said["arrears_by"], said["points_remaining"]) == (True, 2, -2)
