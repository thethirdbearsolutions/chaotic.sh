"""One module closes, holds and rotates sprints (CHT-1409, ADR-0009)."""
import ast
from pathlib import Path

import pytest

import app.services
from app.enums import RitualTrigger, SelectionMode, SprintStatus
from app.oxyde_models.ritual import OxydeRitual, OxydeRitualGroup
from app.oxyde_models.sprint import OxydeSprint
from app.services import sprint_rotation

SERVICES = Path(app.services.__file__).parent


def _imports(name: str) -> set[str]:
    """Every service module or class `name` imports, inside functions too."""
    found = set()
    for node in ast.walk(ast.parse((SERVICES / f"{name}.py").read_text())):
        if isinstance(node, ast.ImportFrom) and node.module == "app.services":
            found |= {alias.name for alias in node.names}
        elif isinstance(node, ast.ImportFrom) and (node.module or "").startswith("app.services."):
            found.add(node.module.split(".")[2])
        elif isinstance(node, ast.Import):
            found |= {a.name.split(".")[2] for a in node.names if a.name.startswith("app.services.")}
    return found


def test_neither_service_imports_the_other():
    # The package exports the classes too: `from app.services import SprintService`.
    either = {"sprint_service", "ritual_service", "SprintService", "RitualService"}
    assert not _imports("sprint_rotation") & either
    for service in ("sprint_service", "ritual_service"):
        assert "sprint_rotation" in _imports(service)
        assert not _imports(service) & either


@pytest.mark.parametrize("held", [False, True])
async def test_both_steps_rotate_alike(test_project, held):
    """Closed at once or out of limbo, a rotation stamps the close, moves
    the round-robin group on once and leaves one active and one planned."""
    group = await OxydeRitualGroup.objects.create(
        project_id=test_project.id, name="turns", selection_mode=SelectionMode.ROUND_ROBIN)
    rituals = [
        await OxydeRitual.objects.create(
            project_id=test_project.id, name=name, prompt="?", trigger=RitualTrigger.EVERY_SPRINT,
            group_id=group.id)
        for name in ("a", "b")
    ]
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id, name="Sprint 1", status=SprintStatus.ACTIVE, budget=5)
    if held:
        assert (await sprint_rotation.request_close(sprint)).limbo is True
        assert (await OxydeRitualGroup.objects.get(id=group.id)).last_selected_ritual_id is None
        await sprint_rotation.finish_limbo(sprint)
    else:
        from app.oxyde_models.ritual import OxydeRitualAttestation
        await OxydeRitualAttestation.objects.create(
            ritual_id=rituals[0].id, sprint_id=sprint.id, attested_by=None, note="done")
        await sprint_rotation.request_close(sprint)

    rows = {s.status: s for s in await OxydeSprint.objects.filter(project_id=test_project.id).all()}
    assert len(rows) == 3
    assert rows[SprintStatus.COMPLETED].id == sprint.id
    assert rows[SprintStatus.COMPLETED].closed_at and not rows[SprintStatus.COMPLETED].limbo
    assert rows[SprintStatus.ACTIVE].activated_at
    assert (await OxydeRitualGroup.objects.get(id=group.id)).last_selected_ritual_id == rituals[0].id
