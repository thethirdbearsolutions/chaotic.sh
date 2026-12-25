"""Whoever a sprint or a ticket waits on has been told, and nobody else is
asked. Every test with a database is held to that when it ends
(``who_was_told.py``, CHT-2706); these are what it found."""
import pytest

from app.enums import ApprovalMode, RitualTrigger, SelectionMode, SprintStatus
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.ritual import OxydeRitualGroup
from app.oxyde_models.sprint import OxydeSprint
from app.services import sprint_rotation

from .test_claim_before_approval import web  # noqa: F401

pytestmark = pytest.mark.asyncio


async def _asked(user):
    rows = await OxydeInboxEntry.objects.filter(recipient_user_id=user.id, resolved_at=None).order_by("title").all()
    return [row.title for row in rows]


async def test_attesting_what_a_group_did_not_draw_asks_nobody(client, web, make_ritual, test_project, test_user):  # noqa: F811
    """CHT-2715."""
    group = await OxydeRitualGroup.objects.create(
        project_id=test_project.id, name="one of", selection_mode=SelectionMode.ROUND_ROBIN)
    two = [await make_ritual(
        name=name, trigger=RitualTrigger.EVERY_SPRINT, approval_mode=ApprovalMode.REVIEW, group_id=group.id)
        for name in ("first", "second")]
    sprint = await OxydeSprint.objects.create(project_id=test_project.id, name="Sprint 1", status=SprintStatus.ACTIVE)
    await client.post(f"/api/sprints/{sprint.id}/close", headers=web)
    [drawn] = await sprint_rotation.pending_rituals(test_project.id, sprint.id)
    for ritual in sorted(two, key=lambda r: r.id == drawn.id):
        r = await client.post(
            f"/api/rituals/{ritual.id}/attest", params={"project_id": test_project.id}, headers=web, json={"note": "Done."})
        assert r.status_code == 200, r.text
        assert await _asked(test_user) == ([f"Review requested: {drawn.name} for Sprint 1"] if ritual.id == drawn.id else [])
