"""Ritual, sprint and project writes ask the credential's policy, and so
does what answering a ritual sets off (CHT-2465)."""
import json

import pytest

from app.enums import ApprovalMode, IssueStatus, RitualTrigger, SelectionMode, SprintStatus
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity, OxydeTicketLimbo, OxydeTicketLimboBlocker
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.ritual import (
    OxydeRitual, OxydeRitualAttestation, OxydeRitualGroup, OxydeRitualRejection,
)
from app.oxyde_models.sprint import OxydeSprint
from app.services import ritual_selection
from app.services.sprint_service import SprintService

from .test_policy_at_issue_writes import _refused, send  # noqa: F401 -- the fixture

ALL = {"allow": {"*": {}}}


def _without(*actions):
    return {"allow": {"*": {}}, "deny": list(actions)}


async def _everything():
    models = (OxydeIssue, OxydeIssueActivity, OxydeTicketLimbo, OxydeTicketLimboBlocker, OxydeRitual, OxydeRitualGroup,
              OxydeRitualAttestation, OxydeRitualRejection, OxydeSprint, OxydeProject)
    return [
        sorted((r.model_dump(mode="json") for r in await model.objects.all()), key=lambda r: json.dumps(r, sort_keys=True))
        for model in models
    ]


async def _refused_and_unsaved(send, rules, action, method, path, body=None, constraint=None):  # noqa: F811
    before = await _everything()
    _refused(await send(rules, method, path, body), action, constraint)
    assert await _everything() == before


# --- What answering a ticket's ritual sets off -------------------------------

@pytest.mark.parametrize("status,trigger,actions,moved_to", [
    ("done", RitualTrigger.TICKET_CLOSE, ["issue.close"], IssueStatus.DONE),
    ("in_progress", RitualTrigger.TICKET_CLAIM, ["issue.update_status", "issue.assign", "issue.lease"],
     IssueStatus.IN_PROGRESS),
])
@pytest.mark.parametrize("mode", [ApprovalMode.AUTO, ApprovalMode.REVIEW, ApprovalMode.GATE])
@pytest.mark.parametrize("asked", ["", "patch"])
async def test_the_answer_that_moves_a_ticket_needs_what_the_move_needs(
    send, make_ritual, test_issue, status, trigger, actions, moved_to, mode, asked,  # noqa: F811
):
    if asked and mode == ApprovalMode.REVIEW:
        pytest.skip("a PATCH can't approve")
    ritual = await make_ritual("r", trigger=trigger, approval_mode=mode)
    issue = f"/issues/{test_issue.id}"
    pending = await send(ALL, "PATCH", issue, {"status": status})
    assert pending.status_code == 409, pending.text
    if mode == ApprovalMode.REVIEW:
        # Written, it waits on the approval, and moves nothing.
        written = await send(_without(*actions), "POST", f"/rituals/{ritual.id}/attest-issue/{test_issue.id}", {"note": "n"})
        assert written.is_success, written.text
    if asked:
        call = ("PATCH", issue, {"attest": {"r": "n"}})
    else:
        verb = {ApprovalMode.AUTO: "attest", ApprovalMode.REVIEW: "approve", ApprovalMode.GATE: "complete"}[mode]
        call = ("POST", f"/rituals/{ritual.id}/{verb}-issue/{test_issue.id}", {"note": "n"})
    answer = "ritual.attest" if mode == ApprovalMode.AUTO else "ritual.approve"
    for action in [answer, *actions]:
        await _refused_and_unsaved(send, _without(action), action, *call)
    done = await send(ALL, *call)
    assert done.is_success, done.text
    assert (await OxydeIssue.objects.get(id=test_issue.id)).status == moved_to


async def test_an_answer_that_moves_nothing_needs_only_itself(send, make_ritual, test_issue):  # noqa: F811
    """Nobody has asked for the close, so there is none."""
    ritual = await make_ritual("r", trigger=RitualTrigger.TICKET_CLOSE, approval_mode=ApprovalMode.AUTO)
    only = {"allow": {"ritual.attest": {}}}
    done = await send(only, "POST", f"/rituals/{ritual.id}/attest-issue/{test_issue.id}", {"note": "n"})
    assert done.is_success, done.text


async def test_closing_somebody_elses_ticket_by_its_ritual_is_not_own(
    send, make_ritual, test_issue, test_user2,  # noqa: F811
):
    """The built-in worker's rule: it may close its own work only."""
    ritual = await make_ritual("r", trigger=RitualTrigger.TICKET_CLOSE, approval_mode=ApprovalMode.AUTO)
    await send(ALL, "PATCH", f"/issues/{test_issue.id}", {"status": "done"})
    await OxydeIssue.objects.filter(id=test_issue.id).update(creator_id=test_user2.id)
    rules = {"allow": {"ritual.attest": {}, "issue.close": {"own_only": True}}}
    await _refused_and_unsaved(
        send, rules, "issue.close", "POST", f"/rituals/{ritual.id}/attest-issue/{test_issue.id}", {"note": "n"},
        constraint="own_only")


async def test_attesting_with_a_close_needs_the_close(send, make_ritual, test_issue):  # noqa: F811
    await make_ritual("r", trigger=RitualTrigger.TICKET_CLOSE, approval_mode=ApprovalMode.AUTO)
    for action in ("issue.close", "ritual.attest"):
        await _refused_and_unsaved(send, _without(action), action, "PATCH", f"/issues/{test_issue.id}",
                                   {"status": "done", "attest": {"r": "n"}})


async def test_the_second_answer_goes_by_the_ticket_the_first_one_moved(
    send, make_ritual, test_issue, test_user, test_user2,  # noqa: F811
):
    """The first answer starts the ticket, which makes it the caller's own,
    and only then may they give the second (CHT-2602)."""
    await make_ritual("gate", trigger=RitualTrigger.TICKET_CLAIM, approval_mode=ApprovalMode.GATE)
    await make_ritual("tests", trigger=RitualTrigger.TICKET_CLOSE, approval_mode=ApprovalMode.AUTO)
    await OxydeIssue.objects.filter(id=test_issue.id).update(creator_id=test_user2.id)
    issue = f"/issues/{test_issue.id}"
    asked = await send(ALL, "PATCH", issue, {
        "status": "in_progress", "assignee_id": test_user.id, "lease_seconds": 600})
    assert asked.status_code == 409, asked.text
    rules = {"allow": {"*": {}, "ritual.attest": {"own_only": True}}}
    await _refused_and_unsaved(
        send, rules, "ritual.attest", "PATCH", issue, {"attest": {"tests": "n"}}, constraint="own_only")
    done = await send(rules, "PATCH", issue, {"attest": {"gate": "n", "tests": "n"}})
    assert done.is_success, done.text


async def test_rejecting_a_claim_made_ahead_needs_what_undoing_it_needs(
    send, make_ritual, test_issue, test_user,  # noqa: F811
):
    ritual = await make_ritual("r", trigger=RitualTrigger.TICKET_CLAIM, approval_mode=ApprovalMode.REVIEW)
    await OxydeRitual.objects.filter(id=ritual.id).update(claim_before_approval=True)
    claimed = await send(ALL, "PATCH", f"/issues/{test_issue.id}", {
        "status": "in_progress", "assignee_id": test_user.id, "attest": {"r": "n"}})
    assert claimed.json()["claim_pending_review"], claimed.text
    call = ("POST", f"/rituals/{ritual.id}/reject-issue/{test_issue.id}", {"note": "no"})
    for action in ("ritual.approve", "issue.update_status", "issue.assign"):
        await _refused_and_unsaved(send, _without(action), action, *call)
    done = await send(ALL, *call)
    assert done.is_success, done.text
    assert (await OxydeIssue.objects.get(id=test_issue.id)).status == IssueStatus.TODO


# --- Sprints -----------------------------------------------------------------

@pytest.fixture
async def in_limbo(make_ritual, test_project):
    async def go(mode):
        ritual = await make_ritual("s", trigger=RitualTrigger.EVERY_SPRINT, approval_mode=mode)
        sprint, _ = await SprintService().ensure_sprints_exist(test_project.id)
        await SprintService().close_sprint(sprint)
        assert (await OxydeSprint.objects.get(id=sprint.id)).limbo
        return ritual, sprint
    return go


@pytest.mark.parametrize("mode,verb,answer", [
    (ApprovalMode.AUTO, "attest", "ritual.attest"), (ApprovalMode.REVIEW, "approve", "ritual.approve"),
    (ApprovalMode.GATE, "complete", "ritual.approve"),
])
async def test_the_last_answer_to_a_sprint_moves_it_on(send, in_limbo, mode, verb, answer):  # noqa: F811
    ritual, sprint = await in_limbo(mode)
    if mode == ApprovalMode.REVIEW:
        written = await send(_without("sprint.modify"), "POST", f"/rituals/{ritual.id}/attest", {"note": "n"})
        assert written.is_success, written.text
    call = ("POST", f"/rituals/{ritual.id}/{verb}", {"note": "n"})
    for action in (answer, "sprint.modify"):
        await _refused_and_unsaved(send, _without(action), action, *call)
    done = await send(ALL, *call)
    assert done.is_success, done.text
    assert (await OxydeSprint.objects.get(id=sprint.id)).status == SprintStatus.COMPLETED


@pytest.mark.parametrize("method,body", [
    ("DELETE", None), ("PATCH", {"is_active": False}), ("PATCH", {"trigger": "ticket_close"}),
])
async def test_taking_away_what_a_sprint_waits_on_moves_it_on(send, in_limbo, method, body):  # noqa: F811
    ritual, _sprint = await in_limbo(ApprovalMode.GATE)
    for action in ("ritual.configure", "sprint.modify"):
        await _refused_and_unsaved(send, _without(action), action, method, f"/rituals/{ritual.id}", body)
    assert (await send(ALL, method, f"/rituals/{ritual.id}", body)).is_success
    assert (await send(ALL, "PATCH", f"/rituals/{ritual.id}", {"weight": 2})).status_code in (200, 404)


@pytest.mark.asks_by_hand("the entry keeps the old words, CHT-2717")
async def test_editing_a_ritual_moves_no_sprint(send, in_limbo):  # noqa: F811
    ritual, sprint = await in_limbo(ApprovalMode.GATE)
    edited = await send({"allow": {"ritual.configure": {}}}, "PATCH", f"/rituals/{ritual.id}", {"prompt": "other"})
    assert edited.is_success, edited.text
    assert (await OxydeSprint.objects.get(id=sprint.id)).limbo


async def test_a_new_ritual_that_changes_the_draw_moves_a_sprint_on(
    send, in_limbo, make_ritual, test_project, monkeypatch,  # noqa: F811
):
    """A group that draws one ritual may draw another when a member joins:
    one that is answered already leaves the sprint nothing to wait for."""
    monkeypatch.setattr(
        ritual_selection, "select_random_one",
        lambda active, seed=None: next(r for r in active if r.name == ("second" if len(active) == 3 else "s")))
    group = await OxydeRitualGroup.objects.create(
        project_id=test_project.id, name="g", selection_mode=SelectionMode.RANDOM_ONE)
    first, sprint = await in_limbo(ApprovalMode.GATE)
    second = await make_ritual("second", trigger=RitualTrigger.EVERY_SPRINT, approval_mode=ApprovalMode.AUTO)
    await OxydeRitual.objects.filter(id__in=[first.id, second.id]).update(group_id=group.id)
    answered = await send(ALL, "POST", f"/rituals/{second.id}/attest", {"note": "n"})
    assert answered.is_success, answered.text
    assert (await OxydeSprint.objects.get(id=sprint.id)).limbo
    call = ("POST", f"/projects/{test_project.id}/rituals",
            {"name": "third", "prompt": "p", "trigger": "every_sprint", "group_id": group.id})
    await _refused_and_unsaved(send, _without("sprint.modify"), "sprint.modify", *call)
    assert (await send(ALL, *call)).is_success


async def test_a_new_default_budget_changes_the_planned_sprint(send, test_project):  # noqa: F811
    await SprintService().ensure_sprints_exist(test_project.id)
    path = f"/projects/{test_project.id}"
    await _refused_and_unsaved(send, _without("sprint.modify"), "sprint.modify", "PATCH", path, {"default_sprint_budget": 77})
    for rules, body in ((_without("sprint.modify"), {"name": "New"}), (ALL, {"default_sprint_budget": 77})):
        done = await send(rules, "PATCH", path, body)
        assert done.is_success, done.text


async def test_force_clearing(send, in_limbo, make_ritual, test_project, test_issue):  # noqa: F811
    await make_ritual("r", trigger=RitualTrigger.TICKET_CLOSE, approval_mode=ApprovalMode.GATE)
    await send(ALL, "PATCH", f"/issues/{test_issue.id}", {"status": "done"})
    await in_limbo(ApprovalMode.GATE)
    clear = f"/rituals/force-clear-limbo?project_id={test_project.id}"
    for action in ("ritual.override", "sprint.modify"):
        await _refused_and_unsaved(send, _without(action), action, "POST", clear)
    await _refused_and_unsaved(send, _without("ritual.override"), "ritual.override", "POST",
                               f"/rituals/force-clear-ticket-limbo?issue_id={test_issue.id}")


# --- Each in its own project -------------------------------------------------

@pytest.fixture
async def there(test_team):
    project = await OxydeProject.objects.create(team_id=test_team.id, name="There", key="THR")
    sprint, _ = await SprintService().ensure_sprints_exist(project.id)
    group = await OxydeRitualGroup.objects.create(project_id=project.id, name="g")
    ritual = await OxydeRitual.objects.create(project_id=project.id, name="r", prompt="p")
    return {"project": project.id, "sprint": sprint.id, "group": group.id, "ritual": ritual.id}


@pytest.mark.parametrize("method,path,body,action", [
    ("POST", "/projects/{project}/rituals", {"name": "n", "prompt": "p"}, "ritual.configure"),
    ("PATCH", "/rituals/{ritual}", {"prompt": "x"}, "ritual.configure"),
    ("DELETE", "/rituals/{ritual}", None, "ritual.configure"),
    ("POST", "/rituals/groups?project_id={project}", {"name": "n"}, "ritual.configure"),
    ("PATCH", "/rituals/groups/{group}", {"name": "x"}, "ritual.configure"),
    ("DELETE", "/rituals/groups/{group}", None, "ritual.configure"),
    ("POST", "/projects/{project}/sprints", None, "sprint.modify"),
    ("PATCH", "/sprints/{sprint}", {"name": "x"}, "sprint.modify"),
    ("POST", "/sprints/{sprint}/close", None, "sprint.modify"),
    ("PATCH", "/projects/{project}", {"name": "x"}, "project.configure"),
    ("DELETE", "/projects/{project}", None, "project.delete"),
])
async def test_a_policy_for_one_project_configures_no_other(
    send, there, test_project, method, path, body, action,  # noqa: F811
):
    def rules(*projects):
        return {"allow": {action: {"projects_in": list(projects)}}}
    path = path.format(**there)
    await _refused_and_unsaved(send, rules(test_project.id), action, method, path, body, constraint="projects_in")
    both = await send(rules(test_project.id, there["project"]), method, path, body)
    assert both.is_success, both.text


async def test_creating_a_project(send, test_team):  # noqa: F811
    await _refused_and_unsaved(send, _without("project.create"), "project.create", "POST",
                               f"/teams/{test_team.id}/projects", {"name": "n", "key": "NEW"})
