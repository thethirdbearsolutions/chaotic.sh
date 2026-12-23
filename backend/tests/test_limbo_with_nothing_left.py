"""A sprint in limbo moves on as soon as a change to its rituals leaves it
nothing to wait on, not when somebody next looks (CHT-2503)."""
import pytest

from app.enums import ApprovalMode, RitualTrigger, SelectionMode, SprintStatus
from app.oxyde_models.ritual import OxydeRitual, OxydeRitualAttestation, OxydeRitualGroup
from app.oxyde_models.sprint import OxydeSprint
from app.services import sprint_rotation

pytestmark = pytest.mark.asyncio


@pytest.fixture
async def waiting(test_project):
    limbo = await OxydeSprint.objects.create(
        project_id=test_project.id, name="Sprint 1", status=SprintStatus.ACTIVE, limbo=True, budget=10)
    await OxydeSprint.objects.create(
        project_id=test_project.id, name="Sprint 2", status=SprintStatus.PLANNED, budget=10)
    return limbo


async def _ritual(project, name="retro", mode=ApprovalMode.AUTO, **fields):
    return await OxydeRitual.objects.create(
        project_id=project.id, name=name, prompt="?", trigger=RitualTrigger.EVERY_SPRINT, approval_mode=mode, **fields)


async def _still_waits(sprint):
    """Read from the row: every other way to ask finishes the limbo."""
    return (await OxydeSprint.objects.get(id=sprint.id)).status == SprintStatus.ACTIVE


async def _change(client, headers, path, **body):
    response = await client.patch(f"/api/rituals/{path}", headers=headers, json=body)
    assert response.status_code == 200, response.text


async def test_the_last_one_switched_off(client, auth_headers, test_project, waiting):
    first, last = await _ritual(test_project), await _ritual(test_project, "notes")
    await _change(client, auth_headers, first.id, is_active=False)
    assert await _still_waits(waiting)
    await _change(client, auth_headers, last.id, is_active=False)
    assert not await _still_waits(waiting)


async def test_an_attested_review_that_no_longer_needs_approval(
    client, auth_headers, test_project, test_user, waiting,
):
    ritual = await _ritual(test_project, mode=ApprovalMode.REVIEW)
    await OxydeRitualAttestation.objects.create(ritual_id=ritual.id, sprint_id=waiting.id, attested_by=test_user.id)
    await _change(client, auth_headers, ritual.id, prompt="Done?")
    assert await _still_waits(waiting)
    await _change(client, auth_headers, ritual.id, approval_mode="auto")
    assert not await _still_waits(waiting)


async def _group_waiting_on_one_of_two(project, user, sprint):
    """One member is picked always and not answered; the other is answered."""
    group = await OxydeRitualGroup.objects.create(
        project_id=project.id, name="either", selection_mode=SelectionMode.PERCENTAGE)
    asked = await _ritual(project, "asked", group_id=group.id, percentage=100.0, weight=1.0)
    answered = await _ritual(project, "answered", group_id=group.id, percentage=100.0, weight=1.0)
    await OxydeRitualGroup.objects.filter(id=group.id).update(last_selected_ritual_id=asked.id)
    await OxydeRitualAttestation.objects.create(
        ritual_id=answered.id, sprint_id=sprint.id, attested_by=user.id,
        approved_by=user.id, approved_at="2026-01-01T00:00:00+00:00")
    return group, asked


async def test_a_group_that_now_picks_an_answered_one(client, auth_headers, test_project, test_user, waiting):
    group, _ = await _group_waiting_on_one_of_two(test_project, test_user, waiting)
    assert await _still_waits(waiting)
    await _change(client, auth_headers, f"groups/{group.id}", selection_mode="round_robin")
    assert not await _still_waits(waiting)


async def test_a_deleted_group(client, auth_headers, test_project, test_user, waiting):
    """Its members are all asked for then, so the limbo ends only if each is
    answered; here one was answered without the limbo ending."""
    group, asked = await _group_waiting_on_one_of_two(test_project, test_user, waiting)
    await OxydeRitualAttestation.objects.create(
        ritual_id=asked.id, sprint_id=waiting.id, attested_by=test_user.id,
        approved_by=test_user.id, approved_at="2026-01-01T00:00:00+00:00")
    response = await client.delete(f"/api/rituals/groups/{group.id}", headers=auth_headers)
    assert response.status_code == 204, response.text
    assert not await _still_waits(waiting)


async def test_a_sprint_that_cannot_move_on_does_not_undo_the_change(
    client, auth_headers, test_project, waiting, monkeypatch,
):
    async def fails(_project_id):
        raise RuntimeError("no")

    monkeypatch.setattr(sprint_rotation, "finish_project_limbo_if_done", fails)
    ritual = await _ritual(test_project)
    await _change(client, auth_headers, ritual.id, is_active=False)
    assert (await OxydeRitual.objects.get(id=ritual.id)).is_active is False


async def test_a_ticket_ritual_that_becomes_the_answered_ones_sibling(
    client, auth_headers, test_project, test_user, waiting,
):
    """Its joining moves the turn to one that is answered."""
    group = await OxydeRitualGroup.objects.create(
        project_id=test_project.id, name="turns", selection_mode=SelectionMode.ROUND_ROBIN)
    asked = await _ritual(test_project, "asked", group_id=group.id)
    joins = await OxydeRitual.objects.create(
        project_id=test_project.id, name="joins", prompt="?", trigger=RitualTrigger.TICKET_CLOSE,
        approval_mode=ApprovalMode.AUTO)
    await OxydeRitualGroup.objects.filter(id=group.id).update(last_selected_ritual_id=asked.id)
    await OxydeRitualAttestation.objects.create(
        ritual_id=joins.id, sprint_id=waiting.id, attested_by=test_user.id,
        approved_by=test_user.id, approved_at="2026-01-01T00:00:00+00:00")
    assert await _still_waits(waiting)
    await _change(client, auth_headers, joins.id, trigger="every_sprint", group_id=group.id)
    assert not await _still_waits(waiting)
