"""Tests for ritual service and API endpoints."""
import pytest

from app.services import waiting_move
from app.services.ritual_selection import select_by_percentage, select_random_one
from datetime import datetime, timezone
from pydantic import ValidationError

from app.oxyde_models.ritual import OxydeRitual, OxydeRitualAttestation
from app.oxyde_models.sprint import OxydeSprint
from app.oxyde_models.issue import OxydeIssue
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.issue import OxydeTicketLimbo, OxydeTicketLimboBlocker
from app.enums import IssueStatus, RitualTrigger, ApprovalMode, SprintStatus, LimboType
from app.services.ritual_service import RitualService
from app.schemas.ritual import RitualCreate, RitualUpdate
from app.services import sprint_rotation


@pytest.mark.asyncio
class TestRitualService:
    """Tests for RitualService."""

    async def test_create_ritual(self, db, test_project):
        """Test creating a ritual."""
        service = RitualService()
        ritual_in = RitualCreate(
            name="test-ritual",
            prompt="Test prompt",
            trigger=RitualTrigger.EVERY_SPRINT,
            approval_mode=ApprovalMode.AUTO,
        )
        ritual = await service.create(ritual_in, test_project.id)

        assert ritual.name == "test-ritual"
        assert ritual.prompt == "Test prompt"
        assert ritual.trigger == RitualTrigger.EVERY_SPRINT
        assert ritual.approval_mode == ApprovalMode.AUTO
        assert ritual.is_active is True

    async def test_create_ritual_duplicate_name(self, db, test_project):
        """Test that duplicate ritual names are rejected."""
        service = RitualService()
        ritual_in = RitualCreate(
            name="duplicate-ritual",
            prompt="Test prompt",
        )
        await service.create(ritual_in, test_project.id)

        # Try to create another with the same name
        with pytest.raises(ValueError, match="already exists"):
            await service.create(ritual_in, test_project.id)

    async def test_get_by_id(self, db, test_project):
        """Test getting ritual by ID."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="get-by-id-ritual",
            prompt="Prompt",
        )

        service = RitualService()
        result = await service.get_by_id(ritual.id)
        assert result is not None
        assert result.name == "get-by-id-ritual"

    async def test_get_by_id_inactive(self, db, test_project):
        """Test that inactive rituals are excluded by default."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="inactive-ritual",
            prompt="Prompt",
            is_active=False,
        )

        service = RitualService()
        result = await service.get_by_id(ritual.id)
        assert result is None

        # But should be found with include_inactive=True
        result = await service.get_by_id(ritual.id, include_inactive=True)
        assert result is not None

    async def test_update_ritual(self, db, test_project):
        """Test updating a ritual."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="update-ritual",
            prompt="Old prompt",
        )

        service = RitualService()
        update = RitualUpdate(prompt="New prompt", approval_mode=ApprovalMode.REVIEW)
        updated = await service.update(ritual, update)

        assert updated.prompt == "New prompt"
        assert updated.approval_mode == ApprovalMode.REVIEW

    async def test_delete_ritual(self, db, test_project):
        """Test soft-deleting a ritual."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="delete-ritual",
            prompt="Prompt",
        )

        service = RitualService()
        await service.delete(ritual)

        # Should not be found by default
        result = await service.get_by_id(ritual.id)
        assert result is None

        # But should still exist
        result = await service.get_by_id(ritual.id, include_inactive=True)
        assert result is not None
        assert result.is_active is False


@pytest.mark.asyncio
class TestRitualGroupServiceValidation:
    """Tests for ritual group validation in service layer."""

    async def test_create_ritual_in_nonexistent_group(self, db, test_project):
        """Test that creating a ritual in a nonexistent group fails."""
        service = RitualService()
        ritual_in = RitualCreate(
            name="test-ritual",
            prompt="Test prompt",
            group_id="00000000-0000-0000-0000-000000000002",
        )
        with pytest.raises(ValueError, match="not found"):
            await service.create(ritual_in, test_project.id)

    async def test_create_ritual_with_an_empty_group_id(self, client, auth_headers, test_project):
        """An empty group id is a missing group's 400, not the groups
        foreign key's 500 (CHT-1829)."""
        responses = [
            await client.post(
                f"/api/projects/{test_project.id}/rituals",
                json={"name": f"r{i}", "prompt": "x", "group_id": group_id}, headers=auth_headers,
            )
            for i, group_id in enumerate(("", "missing-group"))
        ]
        assert [r.status_code for r in responses] == [400, 400], [r.text for r in responses]
        assert responses[0].json()["detail"] == "Ritual group '' not found in this project"

    async def test_create_ritual_in_other_project_group(self, db, test_project, test_team):
        """Test that creating a ritual in a group from another project fails."""
        from app.oxyde_models.project import OxydeProject
        from app.oxyde_models.ritual import OxydeRitualGroup
        from app.enums import SelectionMode

        # Create another project
        other_project = await OxydeProject.objects.create(team_id=test_team.id, name="Other", key="OTH")

        # Create group in other project
        group = await OxydeRitualGroup.objects.create(
            project_id=other_project.id,
            name="other-group",
            selection_mode=SelectionMode.RANDOM_ONE,
        )

        # Try to create ritual in test_project using other_project's group
        service = RitualService()
        ritual_in = RitualCreate(
            name="test-ritual",
            prompt="Test prompt",
            group_id=group.id,
            weight=1,
        )
        # Answered like a missing group (CHT-1819).
        with pytest.raises(ValueError, match="not found in this project"):
            await service.create(ritual_in, test_project.id)

    async def test_group_members_must_share_a_trigger(self, db, test_project):
        """A group is one selection over one event (CHT-1403): a
        TICKET_CLOSE ritual cannot join a group of EVERY_SPRINT rituals,
        whether it is created into it, moved into it, or retriggered
        while in it. A different group, or no group, is fine."""
        from app.oxyde_models.ritual import OxydeRitualGroup
        from app.enums import SelectionMode
        from app.schemas.ritual import RitualUpdate

        group = await OxydeRitualGroup.objects.create(
            project_id=test_project.id, name="sprint-rotation", selection_mode=SelectionMode.ROUND_ROBIN,
        )
        service = RitualService()
        await service.create(RitualCreate(
            name="report", prompt="p", trigger=RitualTrigger.EVERY_SPRINT, group_id=group.id,
        ), test_project.id)

        with pytest.raises(ValueError) as exc:
            await service.create(RitualCreate(
                name="close-gate", prompt="p", trigger=RitualTrigger.TICKET_CLOSE, group_id=group.id,
            ), test_project.id)
        msg = str(exc.value)
        assert "must share a trigger" in msg and "'report'" in msg
        assert "every_sprint" in msg and "ticket_close" in msg  # wire form, not names

        loose = await service.create(RitualCreate(
            name="close-gate", prompt="p", trigger=RitualTrigger.TICKET_CLOSE,
        ), test_project.id)
        with pytest.raises(ValueError, match="must share a trigger"):
            await service.update(loose, RitualUpdate(group_id=group.id))

        second = await service.create(RitualCreate(
            name="review", prompt="p", trigger=RitualTrigger.EVERY_SPRINT, group_id=group.id,
        ), test_project.id)
        with pytest.raises(ValueError, match="must share a trigger"):
            await service.update(second, RitualUpdate(trigger=RitualTrigger.TICKET_CLAIM))
        kept = await service.update(second, RitualUpdate(trigger=None))
        assert kept.trigger == RitualTrigger.EVERY_SPRINT

        # Compatible moves are fine: a ticket group takes the loose ticket
        # ritual, and the only member of a group may change trigger.
        ticket_group = await OxydeRitualGroup.objects.create(
            project_id=test_project.id, name="ticket-rotation", selection_mode=SelectionMode.ROUND_ROBIN,
        )
        moved = await service.update(loose, RitualUpdate(group_id=ticket_group.id))
        assert moved.group_id == ticket_group.id
        alone = await service.update(moved, RitualUpdate(trigger=RitualTrigger.TICKET_CLAIM))
        assert alone.trigger == RitualTrigger.TICKET_CLAIM

        # Reactivating into a mismatch is refused: a soft-deleted ticket
        # ritual cannot come back to life inside the sprint group.
        ghost = await OxydeRitual.objects.create(
            project_id=test_project.id, name="ghost", prompt="p", trigger=RitualTrigger.TICKET_CLOSE,
            group_id=group.id, is_active=False,
        )
        with pytest.raises(ValueError, match="must share a trigger"):
            await service.update(ghost, RitualUpdate(is_active=True))

    async def test_a_legacy_mixed_group_stays_editable_and_is_reported(self, db, test_project):
        """A group that mixed triggers before the rule (rows written
        directly, as any pre-CHT-1403 database has) keeps working: editing a
        member's prompt or weight is not a join and is allowed, and the
        group reports both triggers so it can be found and split."""
        from app.oxyde_models.ritual import OxydeRitualGroup
        from app.enums import SelectionMode
        from app.schemas.ritual import RitualUpdate

        group = await OxydeRitualGroup.objects.create(
            project_id=test_project.id, name="legacy", selection_mode=SelectionMode.ROUND_ROBIN,
        )
        a = await OxydeRitual.objects.create(
            project_id=test_project.id, name="a", prompt="p", trigger=RitualTrigger.EVERY_SPRINT, group_id=group.id,
        )
        await OxydeRitual.objects.create(
            project_id=test_project.id, name="b", prompt="p", trigger=RitualTrigger.TICKET_CLOSE, group_id=group.id,
        )
        service = RitualService()

        edited = await service.update(a, RitualUpdate(prompt="still mine", weight=2.0))
        assert edited.prompt == "still mine" and edited.weight == 2.0
        with pytest.raises(ValueError, match="must share a trigger"):
            await service.update(edited, RitualUpdate(trigger=RitualTrigger.TICKET_CLAIM))

        (reported,) = [g for g in await service.list_groups_by_project(test_project.id) if g.id == group.id]
        assert sorted({r.trigger.value for r in reported.rituals}) == ["every_sprint", "ticket_close"]

    async def test_create_ritual_in_percentage_group_requires_percentage(self, db, test_project):
        """Test that rituals in PERCENTAGE groups must have percentage > 0."""
        from app.oxyde_models.ritual import OxydeRitualGroup
        from app.enums import SelectionMode

        group = await OxydeRitualGroup.objects.create(
            project_id=test_project.id,
            name="percentage-group",
            selection_mode=SelectionMode.PERCENTAGE,
        )

        service = RitualService()
        # No percentage provided
        ritual_in = RitualCreate(
            name="test-ritual",
            prompt="Test prompt",
            group_id=group.id,
        )
        with pytest.raises(ValueError, match="percentage > 0"):
            await service.create(ritual_in, test_project.id)

        # Zero percentage
        ritual_in = RitualCreate(
            name="test-ritual",
            prompt="Test prompt",
            group_id=group.id,
            percentage=0,
        )
        with pytest.raises(ValueError, match="percentage > 0"):
            await service.create(ritual_in, test_project.id)

    async def test_create_ritual_in_random_group_requires_positive_weight(self, db, test_project):
        """Test that rituals in RANDOM_ONE groups must have weight > 0."""
        from app.oxyde_models.ritual import OxydeRitualGroup
        from app.enums import SelectionMode

        group = await OxydeRitualGroup.objects.create(
            project_id=test_project.id,
            name="random-group",
            selection_mode=SelectionMode.RANDOM_ONE,
        )

        service = RitualService()
        # Zero weight
        ritual_in = RitualCreate(
            name="test-ritual",
            prompt="Test prompt",
            group_id=group.id,
            weight=0,
        )
        with pytest.raises(ValueError, match="weight > 0"):
            await service.create(ritual_in, test_project.id)

    async def test_create_ritual_in_round_robin_group_requires_positive_weight(self, db, test_project):
        """Test that rituals in ROUND_ROBIN groups must have weight > 0."""
        from app.oxyde_models.ritual import OxydeRitualGroup
        from app.enums import SelectionMode

        group = await OxydeRitualGroup.objects.create(
            project_id=test_project.id,
            name="rr-group",
            selection_mode=SelectionMode.ROUND_ROBIN,
        )

        service = RitualService()
        ritual_in = RitualCreate(
            name="test-ritual",
            prompt="Test prompt",
            group_id=group.id,
            weight=0,
        )
        with pytest.raises(ValueError, match="weight > 0"):
            await service.create(ritual_in, test_project.id)

    async def test_update_ritual_to_nonexistent_group(self, db, test_project):
        """Test that updating a ritual to a nonexistent group fails."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="test-ritual",
            prompt="Test",
        )

        service = RitualService()
        update = RitualUpdate(group_id="00000000-0000-0000-0000-000000000000")
        with pytest.raises(ValueError, match="not found"):
            await service.update(ritual, update)

    async def test_update_ritual_to_other_project_group(self, db, test_project, test_team):
        """Test that updating a ritual to a group from another project fails."""
        from app.oxyde_models.project import OxydeProject
        from app.oxyde_models.ritual import OxydeRitualGroup
        from app.enums import SelectionMode

        other_project = await OxydeProject.objects.create(team_id=test_team.id, name="Other2", key="OT2")

        group = await OxydeRitualGroup.objects.create(
            project_id=other_project.id,
            name="other-group",
            selection_mode=SelectionMode.RANDOM_ONE,
        )

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="test-ritual",
            prompt="Test",
        )

        service = RitualService()
        update = RitualUpdate(group_id=group.id)
        # Answered like a missing group (CHT-1819).
        with pytest.raises(ValueError, match="not found in this project"):
            await service.update(ritual, update)

    async def test_update_ritual_remove_from_group(self, db, test_project):
        """Test that setting group_id to empty string removes from group."""
        from app.oxyde_models.ritual import OxydeRitualGroup
        from app.enums import SelectionMode

        group = await OxydeRitualGroup.objects.create(
            project_id=test_project.id,
            name="test-group",
            selection_mode=SelectionMode.RANDOM_ONE,
        )

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="test-ritual",
            prompt="Test",
            group_id=group.id,
            weight=1,
        )
        assert ritual.group_id == group.id

        service = RitualService()
        update = RitualUpdate(group_id="")
        updated = await service.update(ritual, update)
        assert updated.group_id is None


@pytest.mark.asyncio
class TestRitualGroupSelectionLogic:
    """Tests for ritual group selection algorithms."""

    async def test_apply_group_selection_ungrouped_always_included(self, db, test_project):
        """Test that ungrouped rituals are always included."""
        ritual1 = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="ungrouped-1",
            prompt="Test",
            trigger=RitualTrigger.EVERY_SPRINT,
        )
        ritual2 = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="ungrouped-2",
            prompt="Test",
            trigger=RitualTrigger.EVERY_SPRINT,
        )

        selected = (await sprint_rotation._offer([ritual1, ritual2], "test-sprint")).chosen
        assert len(selected) == 2

    async def test_random_one_selection_deterministic_with_seed(self, db, test_project):
        """Test that RANDOM_ONE selection is deterministic with same seed."""
        from app.oxyde_models.ritual import OxydeRitualGroup
        from app.enums import SelectionMode

        group = await OxydeRitualGroup.objects.create(
            project_id=test_project.id,
            name="random-group",
            selection_mode=SelectionMode.RANDOM_ONE,
        )

        rituals = []
        for i in range(5):
            r = await OxydeRitual.objects.create(
                project_id=test_project.id,
                name=f"ritual-{i}",
                prompt="Test",
                trigger=RitualTrigger.EVERY_SPRINT,
                group_id=group.id,
                weight=1,
            )
            rituals.append(r)

        # Same seed should give same result
        result1 = (await sprint_rotation._offer(rituals, "fixed-seed")).chosen
        result2 = (await sprint_rotation._offer(rituals, "fixed-seed")).chosen
        assert len(result1) == 1
        assert len(result2) == 1
        assert result1[0].id == result2[0].id

        # Different seed may give different result (probabilistic)
        result3 = (await sprint_rotation._offer(rituals, "different-seed")).chosen
        assert len(result3) == 1

    async def test_random_one_selection_respects_weights(self, db, test_project):
        """Test that RANDOM_ONE selection respects weights."""
        from app.oxyde_models.ritual import OxydeRitualGroup
        from app.enums import SelectionMode

        group = await OxydeRitualGroup.objects.create(
            project_id=test_project.id,
            name="weighted-group",
            selection_mode=SelectionMode.RANDOM_ONE,
        )

        # One ritual with high weight, one with low
        high_weight = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="high-weight",
            prompt="Test",
            trigger=RitualTrigger.EVERY_SPRINT,
            group_id=group.id,
            weight=100,
        )
        low_weight = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="low-weight",
            prompt="Test",
            trigger=RitualTrigger.EVERY_SPRINT,
            group_id=group.id,
            weight=1,
        )

        # Run multiple times - high weight should be selected more often
        high_count = 0
        for i in range(50):
            result = (await sprint_rotation._offer([high_weight, low_weight], f"seed-{i}")).chosen
            if result[0].name == "high-weight":
                high_count += 1
        # With 100:1 ratio, high weight should be selected ~99% of the time
        assert high_count > 40  # Allow some variance

    async def test_round_robin_advances_only_when_a_rotation_is_recorded(self, db, test_project):
        """select() reports the advance; apply_advances is the one
        place that writes it (CHT-1280/CHT-1408). Listing in between does
        not move the pointer."""
        from app.oxyde_models.ritual import OxydeRitualGroup
        from app.enums import SelectionMode

        group = await OxydeRitualGroup.objects.create(
            project_id=test_project.id,
            name="rr-group",
            selection_mode=SelectionMode.ROUND_ROBIN,
        )

        rituals = []
        for i in range(3):
            r = await OxydeRitual.objects.create(
                project_id=test_project.id,
                name=f"rr-ritual-{i}",
                prompt="Test",
                trigger=RitualTrigger.EVERY_SPRINT,
                group_id=group.id,
                weight=1,
            )
            rituals.append(r)

        # Listing reports what a rotation would record, and writes nothing.
        offered = await sprint_rotation._offer(rituals, "s1")
        assert len(offered.chosen) == 1
        first_selected = offered.chosen[0].id
        assert offered.round_robin_advances == {group.id: first_selected}
        assert (await OxydeRitualGroup.objects.get(id=group.id)).last_selected_ritual_id is None

        # The rotation is the write.
        await sprint_rotation.apply_advances(await sprint_rotation._gating(test_project.id, "s1"))
        assert (await OxydeRitualGroup.objects.get(id=group.id)).last_selected_ritual_id == first_selected

        # The next sprint is offered the next sibling.
        result2 = (await sprint_rotation._offer(rituals, "s2")).chosen
        assert len(result2) == 1
        assert result2[0].id != first_selected

    async def test_percentage_selection_deterministic_with_seed(self, db, test_project):
        """Test that PERCENTAGE selection is deterministic with same seed."""
        from app.oxyde_models.ritual import OxydeRitualGroup
        from app.enums import SelectionMode

        group = await OxydeRitualGroup.objects.create(
            project_id=test_project.id,
            name="pct-group",
            selection_mode=SelectionMode.PERCENTAGE,
        )

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="pct-ritual",
            prompt="Test",
            trigger=RitualTrigger.EVERY_SPRINT,
            group_id=group.id,
            percentage=50,
        )

        # Same seed should give same result
        result1 = (await sprint_rotation._offer([ritual], "fixed-seed")).chosen
        result2 = (await sprint_rotation._offer([ritual], "fixed-seed")).chosen
        assert result1 == result2

    async def test_percentage_selection_respects_percentage(self, db, test_project):
        """Test that PERCENTAGE selection respects the percentage value."""
        from app.oxyde_models.ritual import OxydeRitualGroup
        from app.enums import SelectionMode

        group = await OxydeRitualGroup.objects.create(
            project_id=test_project.id,
            name="pct-group",
            selection_mode=SelectionMode.PERCENTAGE,
        )

        # 100% should always be selected
        always_ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="always",
            prompt="Test",
            trigger=RitualTrigger.EVERY_SPRINT,
            group_id=group.id,
            percentage=100,
        )

        for i in range(10):
            result = (await sprint_rotation._offer([always_ritual], f"seed-{i}")).chosen
            assert len(result) == 1

    async def test_group_selection_skips_inactive_rituals(self, db, test_project):
        """Test that inactive rituals are skipped in group selection."""
        from app.oxyde_models.ritual import OxydeRitualGroup
        from app.enums import SelectionMode

        group = await OxydeRitualGroup.objects.create(
            project_id=test_project.id,
            name="test-group",
            selection_mode=SelectionMode.RANDOM_ONE,
        )

        active = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="active",
            prompt="Test",
            trigger=RitualTrigger.EVERY_SPRINT,
            group_id=group.id,
            weight=1,
            is_active=True,
        )
        inactive = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="inactive",
            prompt="Test",
            trigger=RitualTrigger.EVERY_SPRINT,
            group_id=group.id,
            weight=1,
            is_active=False,
        )

        result = (await sprint_rotation._offer([active, inactive], "test")).chosen
        assert len(result) == 1
        assert result[0].name == "active"

    async def test_group_selection_deleted_group_includes_all(self, db, test_project):
        """Test that rituals from deleted groups are all included."""
        from app.oxyde_models.ritual import OxydeRitualGroup
        from app.enums import SelectionMode

        group = await OxydeRitualGroup.objects.create(
            project_id=test_project.id,
            name="to-delete",
            selection_mode=SelectionMode.RANDOM_ONE,
        )

        ritual1 = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="ritual-1",
            prompt="Test",
            trigger=RitualTrigger.EVERY_SPRINT,
            group_id=group.id,
            weight=1,
        )
        ritual2 = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="ritual-2",
            prompt="Test",
            trigger=RitualTrigger.EVERY_SPRINT,
            group_id=group.id,
            weight=1,
        )

        # Delete the group - rituals still have the group_id but group no longer exists
        await group.delete()

        # Should include all rituals from deleted group
        result = (await sprint_rotation._offer([ritual1, ritual2], "test")).chosen
        assert len(result) == 2

    async def test_select_random_one_empty_list(self, db, test_project):
        """Test _select_random_one with empty list returns None."""
        service = RitualService()
        result = select_random_one([])
        assert result is None

    async def test_select_random_one_zero_total_weight(self, db, test_project):
        """Test _select_random_one with zero total weight returns None."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="zero-weight",
            prompt="Test",
            weight=0,
        )

        service = RitualService()
        result = select_random_one([ritual])
        assert result is None

    async def test_select_by_percentage_zero_percentage(self, db, test_project):
        """Test _select_by_percentage with zero percentage never selects."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="zero-pct",
            prompt="Test",
            percentage=0,
        )

        service = RitualService()
        for i in range(20):
            result = select_by_percentage([ritual], seed=f"seed-{i}")
            assert len(result) == 0

    async def test_select_by_percentage_null_percentage(self, db, test_project):
        """Test _select_by_percentage with null percentage never selects."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="null-pct",
            prompt="Test",
            percentage=None,
        )

        service = RitualService()
        result = select_by_percentage([ritual], seed="test")
        assert len(result) == 0


@pytest.mark.asyncio
class TestRitualAttestation:
    """Tests for ritual attestation flow."""

    async def test_attest_auto_mode(self, db, test_project, test_user):
        """Test attestation with AUTO mode (auto-approved)."""
        # Create sprint in limbo
        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Test Sprint",
            status=SprintStatus.ACTIVE,
            limbo=True,
        )

        # Create AUTO mode ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="auto-ritual",
            prompt="Do something",
            approval_mode=ApprovalMode.AUTO,
        )

        service = RitualService()
        attestation = await service.attest(ritual, sprint.id, test_user.id, note="Done")

        assert attestation.attested_by == test_user.id
        assert attestation.note == "Done"
        # AUTO mode should auto-approve
        assert attestation.approved_by == test_user.id
        assert attestation.approved_at is not None

    async def test_attest_review_mode(self, db, test_project, test_user):
        """Test attestation with REVIEW mode (pending approval)."""
        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Test Sprint",
            status=SprintStatus.ACTIVE,
            limbo=True,
        )

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="review-ritual",
            prompt="Do something",
            approval_mode=ApprovalMode.REVIEW,
        )

        service = RitualService()
        attestation = await service.attest(ritual, sprint.id, test_user.id, note="Done")

        assert attestation.attested_by == test_user.id
        # REVIEW mode should NOT auto-approve
        assert attestation.approved_by is None
        assert attestation.approved_at is None

    @pytest.mark.asks_by_hand("its rows are written by hand")
    async def test_attest_gate_mode_fails(self, db, test_project, test_user):
        """Test that GATE mode rituals cannot be attested (only completed)."""
        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Test Sprint",
            status=SprintStatus.ACTIVE,
            limbo=True,
        )

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-ritual",
            prompt="Do something",
            approval_mode=ApprovalMode.GATE,
        )

        service = RitualService()
        with pytest.raises(ValueError, match="is GATE mode"):
            await service.attest(ritual, sprint.id, test_user.id)

    async def test_approve_attestation(self, db, test_project, test_user, test_user2):
        """Test approving an attestation."""
        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Test Sprint",
            status=SprintStatus.ACTIVE,
            limbo=True,
        )

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="review-ritual",
            prompt="Do something",
            approval_mode=ApprovalMode.REVIEW,
            note_required=False,
        )

        service = RitualService()
        attestation = await service.attest(ritual, sprint.id, test_user.id)

        # Approve by a different user
        approved = await service.approve(attestation, test_user2.id)

        assert approved.approved_by == test_user2.id
        assert approved.approved_at is not None

    async def test_complete_gate_ritual(self, db, test_project, test_user):
        """Test completing a GATE mode ritual (human-only)."""
        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Test Sprint",
            status=SprintStatus.ACTIVE,
            limbo=True,
        )

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-ritual",
            prompt="Do something",
            approval_mode=ApprovalMode.GATE,
        )

        service = RitualService()
        attestation = await service.complete_gate_ritual(
            ritual, sprint.id, test_user.id, note="Completed by human"
        )

        # Both attested and approved
        assert attestation.attested_by == test_user.id
        assert attestation.approved_by == test_user.id
        assert attestation.approved_at is not None
        assert attestation.note == "Completed by human"

    async def test_attest_wrong_trigger_fails(self, db, test_project, test_user):
        """Test that attesting to a non-EVERY_SPRINT ritual fails."""
        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Test Sprint",
            status=SprintStatus.ACTIVE,
            limbo=True,
        )

        # Create TICKET_CLOSE ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="ticket-ritual",
            prompt="Ticket stuff",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.AUTO,
        )

        service = RitualService()
        with pytest.raises(ValueError, match="not a sprint ritual"):
            await service.attest(ritual, sprint.id, test_user.id)

    async def test_complete_gate_ritual_wrong_trigger_fails(self, db, test_project, test_user):
        """Test that completing a non-EVERY_SPRINT gate ritual fails."""
        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Test Sprint",
            status=SprintStatus.ACTIVE,
            limbo=True,
        )

        # Create TICKET_CLOSE gate ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="ticket-gate-ritual",
            prompt="Ticket gate",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        service = RitualService()
        with pytest.raises(ValueError, match="not a sprint ritual"):
            await service.complete_gate_ritual(ritual, sprint.id, test_user.id)


@pytest.mark.asyncio
class TestLimboFlow:
    """Tests for limbo entry and exit."""

    async def test_check_limbo_not_in_limbo(self, db, test_project):
        """Test check_limbo when project is not in limbo."""
        service = RitualService()
        in_limbo, sprint, pending = await service.check_limbo(test_project.id)

        assert in_limbo is False
        assert sprint is None
        assert pending == []

    async def test_check_limbo_in_limbo(self, db, test_project):
        """Test check_limbo when project is in limbo with pending rituals."""
        # Create limbo sprint
        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Test Sprint",
            status=SprintStatus.ACTIVE,
            limbo=True,
        )

        # Create ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="pending-ritual",
            prompt="Do something",
            trigger=RitualTrigger.EVERY_SPRINT,
        )

        service = RitualService()
        in_limbo, limbo_sprint, pending = await service.check_limbo(test_project.id)

        assert in_limbo is True
        assert limbo_sprint is not None
        assert len(pending) == 1
        assert pending[0].name == "pending-ritual"

    async def test_get_pending_rituals(self, db, test_project, test_user):
        """Test get_pending_rituals with mixed attestation states."""
        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Test Sprint",
            status=SprintStatus.ACTIVE,
            limbo=True,
        )

        # Create rituals with different states
        completed_ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="completed",
            prompt="Done",
            trigger=RitualTrigger.EVERY_SPRINT,
            approval_mode=ApprovalMode.AUTO,
            note_required=False,
        )
        pending_ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="pending",
            prompt="Not done",
            trigger=RitualTrigger.EVERY_SPRINT,
            approval_mode=ApprovalMode.AUTO,
            note_required=False,
        )
        ticket_ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="ticket-close",
            prompt="For tickets",
            trigger=RitualTrigger.TICKET_CLOSE,  # Should be excluded
            note_required=False,
        )

        # Attest the completed ritual
        service = RitualService()
        await service.attest(completed_ritual, sprint.id, test_user.id)

        # Get pending rituals
        pending = await service.get_pending_rituals(test_project.id, sprint.id)

        # Should only have the pending ritual (not completed, not ticket-close)
        assert len(pending) == 1
        assert pending[0].name == "pending"

    async def test_attesting_the_last_ritual_clears_limbo(self, db, test_project, test_user):
        """Attesting the last ritual clears limbo when all rituals complete."""
        # Create limbo sprint + next sprint
        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Current Sprint",
            status=SprintStatus.ACTIVE,
            limbo=True,
        )
        next_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Next Sprint",
            status=SprintStatus.PLANNED,
        )

        # Create single ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="only-ritual",
            prompt="Do it",
            trigger=RitualTrigger.EVERY_SPRINT,
            approval_mode=ApprovalMode.AUTO,
            note_required=False,
        )

        service = RitualService()
        # Attest the only ritual (AUTO mode auto-approves)
        await service.attest(ritual, sprint.id, test_user.id)

        # Re-fetch sprint to check limbo status
        sprint = await OxydeSprint.objects.get(id=sprint.id)
        assert sprint.limbo is False
        assert sprint.status == SprintStatus.COMPLETED


@pytest.mark.asyncio
class TestTicketCloseRituals:
    """Tests for TICKET_CLOSE rituals."""

    async def test_get_pending_ticket_rituals_none(self, db, test_project, test_issue):
        """Test get_pending_ticket_rituals when no rituals exist."""
        service = RitualService()
        pending = await service.get_pending_ticket_rituals(test_project.id, test_issue.id)
        assert pending == []

    async def test_get_pending_ticket_rituals_with_pending(self, db, test_project, test_issue):
        """Test get_pending_ticket_rituals returns ticket-close rituals."""
        # Create TICKET_CLOSE ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="ticket-ritual",
            prompt="Check before closing",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.AUTO,
        )

        service = RitualService()
        pending = await service.get_pending_ticket_rituals(test_project.id, test_issue.id)

        assert len(pending) == 1
        assert pending[0].name == "ticket-ritual"

    async def test_get_pending_ticket_rituals_excludes_sprint_rituals(self, db, test_project, test_issue):
        """Test that EVERY_SPRINT rituals are excluded from ticket rituals."""
        # Create both types
        sprint_ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="sprint-ritual",
            prompt="Sprint stuff",
            trigger=RitualTrigger.EVERY_SPRINT,
        )
        ticket_ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="ticket-ritual",
            prompt="Ticket stuff",
            trigger=RitualTrigger.TICKET_CLOSE,
        )

        service = RitualService()
        pending = await service.get_pending_ticket_rituals(test_project.id, test_issue.id)

        assert len(pending) == 1
        assert pending[0].name == "ticket-ritual"

    async def test_attest_for_issue_auto_mode(self, db, test_project, test_issue, test_user):
        """Test attesting to a TICKET_CLOSE ritual in AUTO mode."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="auto-ticket-ritual",
            prompt="Check it",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.AUTO,
        )

        service = RitualService()
        attestation = await service.attest_for_issue(ritual, test_issue.id, test_user.id, note="All good")

        assert attestation.attested_by == test_user.id
        assert attestation.note == "All good"
        assert attestation.approved_by == test_user.id  # AUTO mode auto-approves
        assert attestation.approved_at is not None

    async def test_attest_for_issue_review_mode(self, db, test_project, test_issue, test_user):
        """Test attesting to a TICKET_CLOSE ritual in REVIEW mode."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="review-ticket-ritual",
            prompt="Check it",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.REVIEW,
            note_required=False,
        )

        service = RitualService()
        attestation = await service.attest_for_issue(ritual, test_issue.id, test_user.id)

        assert attestation.attested_by == test_user.id
        assert attestation.approved_by is None  # Not auto-approved
        assert attestation.approved_at is None

    async def test_attest_for_issue_gate_mode_fails(self, db, test_project, test_issue, test_user):
        """Test that GATE mode ticket rituals cannot be attested."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-ticket-ritual",
            prompt="Human only",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        service = RitualService()
        with pytest.raises(ValueError, match="is GATE mode"):
            await service.attest_for_issue(ritual, test_issue.id, test_user.id)

    async def test_complete_gate_ritual_for_issue(self, db, test_project, test_issue, test_user):
        """Test completing a GATE mode ticket ritual."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-ticket-ritual",
            prompt="Human only",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        service = RitualService()
        attestation = await service.complete_gate_ritual_for_issue(
            ritual, test_issue.id, test_user.id, note="Human completed"
        )

        assert attestation.attested_by == test_user.id
        assert attestation.approved_by == test_user.id
        assert attestation.approved_at is not None
        assert attestation.note == "Human completed"

    async def test_approve_for_issue(self, db, test_project, test_issue, test_user, test_user2):
        """Test approving a ticket-close ritual attestation."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="review-ritual",
            prompt="Check it",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.REVIEW,
            note_required=False,
        )

        service = RitualService()
        attestation = await service.attest_for_issue(ritual, test_issue.id, test_user.id)

        # Approve by different user
        approved = await service.approve_for_issue(attestation, test_user2.id)

        assert approved.approved_by == test_user2.id
        assert approved.approved_at is not None

    async def test_get_issue_attestation(self, db, test_project, test_issue, test_user):
        """Test getting an issue attestation."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="test-ritual",
            prompt="Test",
            trigger=RitualTrigger.TICKET_CLOSE,
            note_required=False,
        )

        service = RitualService()

        # No attestation yet
        result = await service.get_issue_attestation(ritual.id, test_issue.id)
        assert result is None

        # Create attestation
        await service.attest_for_issue(ritual, test_issue.id, test_user.id)

        # Now should find it
        result = await service.get_issue_attestation(ritual.id, test_issue.id)
        assert result is not None
        assert result.issue_id == test_issue.id

    async def test_attest_for_issue_idempotent(self, db, test_project, test_issue, test_user):
        """Test that attesting twice returns the same attestation."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="test-ritual",
            prompt="Test",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.AUTO,
            note_required=False,
        )

        service = RitualService()

        # First attestation
        first = await service.attest_for_issue(ritual, test_issue.id, test_user.id)

        # Second attestation should return existing
        second = await service.attest_for_issue(ritual, test_issue.id, test_user.id)

        assert first.id == second.id

    async def test_get_pending_ticket_rituals_handles_null_project(self, db, test_project, test_issue):
        """Test get_pending_ticket_rituals when issue's project has been deleted."""
        # Create a ritual for the project
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="test-ritual",
            prompt="Test",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.AUTO,
        )

        service = RitualService()

        # Verify ritual exists before deletion
        pending = await service.get_pending_ticket_rituals(test_project.id, test_issue.id)
        assert len(pending) == 1

        # get_pending_ticket_rituals should return empty list for non-existent project
        # Since the service queries by project_id, it will return no rituals
        # (We skip the save that would violate FK constraints and just query directly)
        pending = await service.get_pending_ticket_rituals("non-existent-project-id", test_issue.id)
        assert pending == []

    async def test_complete_gate_ritual_for_issue_idempotent(self, db, test_project, test_issue, test_user):
        """Test that completing a gate ritual twice returns the same attestation."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-ritual",
            prompt="Test",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
            note_required=False,
        )

        service = RitualService()

        # First completion
        first = await service.complete_gate_ritual_for_issue(ritual, test_issue.id, test_user.id)

        # Second completion should return existing
        second = await service.complete_gate_ritual_for_issue(ritual, test_issue.id, test_user.id)

        assert first.id == second.id

    async def test_attest_for_issue_wrong_trigger_fails(self, db, test_project, test_issue, test_user):
        """Test that attesting to a non-TICKET_CLOSE ritual fails."""
        # Create EVERY_SPRINT ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="sprint-ritual",
            prompt="Sprint stuff",
            trigger=RitualTrigger.EVERY_SPRINT,
            approval_mode=ApprovalMode.AUTO,
        )

        service = RitualService()
        with pytest.raises(ValueError, match="not a ticket-level ritual"):
            await service.attest_for_issue(ritual, test_issue.id, test_user.id)

    async def test_complete_gate_ritual_for_issue_wrong_trigger_fails(self, db, test_project, test_issue, test_user):
        """Test that completing a non-TICKET_CLOSE gate ritual fails."""
        # Create EVERY_SPRINT gate ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="sprint-gate-ritual",
            prompt="Sprint gate",
            trigger=RitualTrigger.EVERY_SPRINT,
            approval_mode=ApprovalMode.GATE,
        )

        service = RitualService()
        with pytest.raises(ValueError, match="not a ticket-level ritual"):
            await service.complete_gate_ritual_for_issue(ritual, test_issue.id, test_user.id)

    async def test_attest_for_issue_wrong_project_fails(self, db, test_project, test_issue, test_user, test_team):
        """Test that attesting to a ritual from a different project fails."""
        from app.oxyde_models.project import OxydeProject

        # Create another project in the same team
        other_project = await OxydeProject.objects.create(team_id=test_team.id, name="Other Project", key="OTH")

        # Create ritual in the other project
        ritual = await OxydeRitual.objects.create(
            project_id=other_project.id,
            name="other-ritual",
            prompt="Other project ritual",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.AUTO,
        )

        service = RitualService()
        # test_issue belongs to test_project, ritual belongs to other_project
        with pytest.raises(ValueError, match="does not belong to the same project"):
            await service.attest_for_issue(ritual, test_issue.id, test_user.id)

    async def test_complete_gate_ritual_for_issue_wrong_project_fails(self, db, test_project, test_issue, test_user, test_team):
        """Test that completing a GATE ritual from a different project fails."""
        from app.oxyde_models.project import OxydeProject

        # Create another project in the same team
        other_project = await OxydeProject.objects.create(team_id=test_team.id, name="Other Project 2", key="OT2")

        # Create GATE ritual in the other project
        ritual = await OxydeRitual.objects.create(
            project_id=other_project.id,
            name="other-gate-ritual",
            prompt="Other project gate ritual",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        service = RitualService()
        # test_issue belongs to test_project, ritual belongs to other_project
        with pytest.raises(ValueError, match="does not belong to the same project"):
            await service.complete_gate_ritual_for_issue(ritual, test_issue.id, test_user.id)

    async def test_attest_for_issue_nonexistent_issue_fails(self, db, test_project, test_user):
        """Test that attesting for a nonexistent issue fails."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="test-ritual",
            prompt="Test",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.AUTO,
        )

        service = RitualService()
        with pytest.raises(ValueError, match="Issue .* not found"):
            await service.attest_for_issue(ritual, "00000000-0000-0000-0000-000000000000", test_user.id)

    async def test_complete_gate_ritual_for_issue_nonexistent_issue_fails(self, db, test_project, test_user):
        """Test that completing a GATE ritual for a nonexistent issue fails."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="test-gate-ritual",
            prompt="Test",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        service = RitualService()
        with pytest.raises(ValueError, match="Issue .* not found"):
            await service.complete_gate_ritual_for_issue(ritual, "00000000-0000-0000-0000-000000000000", test_user.id)

    async def test_attest_ticket_close_on_done_issue_succeeds(self, db, test_project, test_user):
        """Attesting TICKET_CLOSE on a done issue is allowed (retroactive
        record-keeping). The actual gate fires at status transition, not
        at attest time — so attestation in any status is purely audit.
        Flipped from -fails on the ritual-coherence-refactor branch.
        """
        from app.enums import IssueStatus

        done_issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TST-99",
            number=99,
            title="Already Done",
            status=IssueStatus.DONE,
            creator_id=test_user.id,
        )

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="close-check",
            prompt="Check before close",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.AUTO,
            note_required=False,
        )

        service = RitualService()
        attestation = await service.attest_for_issue(ritual, done_issue.id, test_user.id)
        assert attestation is not None
        assert attestation.issue_id == done_issue.id

    async def test_attest_ticket_close_on_canceled_issue_succeeds(self, db, test_project, test_user):
        """Attesting TICKET_CLOSE on a canceled issue is allowed
        (retroactive record-keeping). Flipped from -fails.
        """
        from app.enums import IssueStatus

        canceled_issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TST-98",
            number=98,
            title="Canceled Issue",
            status=IssueStatus.CANCELED,
            creator_id=test_user.id,
        )

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="close-check-2",
            prompt="Check before close",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.AUTO,
            note_required=False,
        )

        service = RitualService()
        attestation = await service.attest_for_issue(ritual, canceled_issue.id, test_user.id)
        assert attestation is not None
        assert attestation.issue_id == canceled_issue.id

    async def test_attest_ticket_close_on_in_progress_works(self, db, test_project, test_user):
        """Test that TICKET_CLOSE attestation works for in-progress issues."""
        from app.enums import IssueStatus

        in_progress_issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TST-97",
            number=97,
            title="In Progress Issue",
            status=IssueStatus.IN_PROGRESS,
            creator_id=test_user.id,
        )

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="close-check-3",
            prompt="Check before close",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.AUTO,
            note_required=False,
        )

        service = RitualService()
        attestation = await service.attest_for_issue(ritual, in_progress_issue.id, test_user.id)
        assert attestation is not None
        assert attestation.issue_id == in_progress_issue.id

    async def test_attest_ticket_claim_on_in_progress_succeeds(self, db, test_project, test_user):
        """Attesting TICKET_CLAIM on an already-claimed issue is allowed
        (retroactive record-keeping; symmetric with TICKET_CLOSE on done).
        The gate fires at the claim transition itself; attestation is
        decoupled. Flipped from -fails.
        """
        from app.enums import IssueStatus

        in_progress_issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TST-96",
            number=96,
            title="Already Claimed",
            status=IssueStatus.IN_PROGRESS,
            creator_id=test_user.id,
        )

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="claim-check",
            prompt="Check before claim",
            trigger=RitualTrigger.TICKET_CLAIM,
            approval_mode=ApprovalMode.AUTO,
            note_required=False,
        )

        service = RitualService()
        attestation = await service.attest_for_issue(ritual, in_progress_issue.id, test_user.id)
        assert attestation is not None
        assert attestation.issue_id == in_progress_issue.id

    async def test_attest_ticket_claim_on_done_succeeds(self, db, test_project, test_user):
        """Attesting TICKET_CLAIM on a done issue is allowed (retroactive
        record-keeping). Flipped from -fails.
        """
        from app.enums import IssueStatus

        done_issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TST-95",
            number=95,
            title="Already Done",
            status=IssueStatus.DONE,
            creator_id=test_user.id,
        )

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="claim-check-2",
            prompt="Check before claim",
            trigger=RitualTrigger.TICKET_CLAIM,
            approval_mode=ApprovalMode.AUTO,
            note_required=False,
        )

        service = RitualService()
        attestation = await service.attest_for_issue(ritual, done_issue.id, test_user.id)
        assert attestation is not None
        assert attestation.issue_id == done_issue.id

    async def test_attest_ticket_claim_on_backlog_works(self, db, test_project, test_user):
        """Test that TICKET_CLAIM attestation works for backlog issues."""
        from app.enums import IssueStatus

        backlog_issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TST-94",
            number=94,
            title="Backlog Issue",
            status=IssueStatus.BACKLOG,
            creator_id=test_user.id,
        )

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="claim-check-3",
            prompt="Check before claim",
            trigger=RitualTrigger.TICKET_CLAIM,
            approval_mode=ApprovalMode.AUTO,
            note_required=False,
        )

        service = RitualService()
        attestation = await service.attest_for_issue(ritual, backlog_issue.id, test_user.id)
        assert attestation is not None
        assert attestation.issue_id == backlog_issue.id


@pytest.mark.asyncio
class TestRitualServiceMisc:
    """Additional ritual service tests for coverage."""

    async def test_list_by_project(self, db, test_project):
        """Test listing rituals by project."""
        # Create multiple rituals
        ritual1 = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="ritual-1",
            prompt="First",
        )
        ritual2 = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="ritual-2",
            prompt="Second",
        )

        service = RitualService()
        rituals = await service.list_by_project(test_project.id)

        assert len(rituals) == 2
        assert {r.name for r in rituals} == {"ritual-1", "ritual-2"}

    async def test_list_by_project_excludes_inactive(self, db, test_project):
        """Test that list_by_project excludes inactive rituals by default."""
        active_ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="active",
            prompt="Active",
            is_active=True,
        )
        inactive_ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="inactive",
            prompt="Inactive",
            is_active=False,
        )

        service = RitualService()
        rituals = await service.list_by_project(test_project.id)

        assert len(rituals) == 1
        assert rituals[0].name == "active"

        # With include_inactive=True
        all_rituals = await service.list_by_project(test_project.id, include_inactive=True)
        assert len(all_rituals) == 2

    async def test_get_by_name(self, db, test_project):
        """Test getting ritual by name."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="unique-name",
            prompt="Test",
        )

        service = RitualService()
        result = await service.get_by_name(test_project.id, "unique-name")

        assert result is not None
        assert result.name == "unique-name"

    async def test_get_by_name_not_found(self, db, test_project):
        """Test getting ritual by name when it doesn't exist."""
        service = RitualService()
        result = await service.get_by_name(test_project.id, "nonexistent")

        assert result is None

    async def test_update_ritual_rename_duplicate_fails(self, db, test_project):
        """Test that renaming to an existing name fails."""
        ritual1 = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="ritual-1",
            prompt="First",
        )
        ritual2 = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="ritual-2",
            prompt="Second",
        )

        service = RitualService()
        update = RitualUpdate(name="ritual-2")  # Try to rename to existing name

        with pytest.raises(ValueError, match="already exists"):
            await service.update(ritual1, update)

    async def test_check_limbo_self_heals_stuck_limbo_with_no_pending_rituals(
        self, db, test_project
    ):
        """CHT-1278 recovery: a sprint already stuck in limbo=True with zero
        pending EVERY_SPRINT rituals (e.g. it entered limbo via the old
        any-ritual has_rituals bug, or only ticket-scoped rituals exist)
        must self-heal on the very next check_limbo call -- not stay
        stuck forever requiring force-clear-limbo.
        """
        # Only a ticket-scoped ritual -- never gates a sprint, so
        # get_pending_rituals for this sprint is always [].
        await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="ticket-ritual",
            prompt="Do it on ticket close",
            trigger=RitualTrigger.TICKET_CLOSE,
        )

        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Stuck Sprint",
            status=SprintStatus.ACTIVE,
            limbo=True,
        )
        next_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Next Sprint",
            status=SprintStatus.PLANNED,
        )

        service = RitualService()
        in_limbo, limbo_sprint, pending = await service.check_limbo(test_project.id)

        # Self-healed: no longer reports as in limbo.
        assert in_limbo is False
        assert limbo_sprint is None
        assert pending == []

        # And the underlying sprint was actually completed + rotated,
        # not just misreported.
        sprint = await OxydeSprint.objects.get(id=sprint.id)
        assert sprint.limbo is False
        assert sprint.status == SprintStatus.COMPLETED

        next_sprint = await OxydeSprint.objects.get(id=next_sprint.id)
        assert next_sprint.status == SprintStatus.ACTIVE

    async def test_check_limbo_self_heal_failure_reports_limbo_not_raises(
        self, db, test_project, monkeypatch
    ):
        """PR #223 review: if the self-heal itself blows up, check_limbo
        must NOT propagate -- every ritual endpoint (including
        force-clear-limbo, the recovery path of last resort) calls
        check_limbo first, so an unhandled error would 500 them all.
        Instead it logs and reports the real limbo state so force-clear
        can still reach complete_limbo directly.
        """
        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Stuck Sprint",
            status=SprintStatus.ACTIVE,
            limbo=True,
        )

        service = RitualService()

        async def boom(sprint_id):
            raise RuntimeError("simulated heal failure")

        monkeypatch.setattr(sprint_rotation, "finish_limbo_if_done", boom)

        in_limbo, limbo_sprint, pending = await service.check_limbo(test_project.id)

        # No exception; the true state is reported so callers can act.
        assert in_limbo is True
        assert limbo_sprint.id == sprint.id
        assert pending == []

        # Sprint untouched -- still in limbo for force-clear to handle.
        sprint = await OxydeSprint.objects.get(id=sprint.id)
        assert sprint.limbo is True

    async def test_check_limbo_does_not_self_heal_with_real_pending_rituals(
        self, db, test_project
    ):
        """Sanity check: check_limbo's self-heal must not fire when there
        genuinely is a pending EVERY_SPRINT ritual to attest.
        """
        await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="sprint-ritual",
            prompt="Do it",
            trigger=RitualTrigger.EVERY_SPRINT,
        )

        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Limbo Sprint",
            status=SprintStatus.ACTIVE,
            limbo=True,
        )

        service = RitualService()
        in_limbo, limbo_sprint, pending = await service.check_limbo(test_project.id)

        assert in_limbo is True
        assert limbo_sprint.id == sprint.id
        assert len(pending) == 1
        assert pending[0].name == "sprint-ritual"

        # Sprint must still be in limbo -- nothing was cleared.
        sprint = await OxydeSprint.objects.get(id=sprint.id)
        assert sprint.limbo is True

    async def test_maybe_clear_limbo_for_project(self, db, test_project):
        """Test maybe_clear_limbo_for_project when limbo exists."""
        # Create limbo sprint with no rituals
        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Limbo Sprint",
            status=SprintStatus.ACTIVE,
            limbo=True,
        )
        next_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Next Sprint",
            status=SprintStatus.PLANNED,
        )

        service = RitualService()
        await service.maybe_clear_limbo_for_project(test_project.id)

        # Re-fetch sprint to check limbo status
        sprint = await OxydeSprint.objects.get(id=sprint.id)
        # Should clear limbo since no rituals exist
        assert sprint.limbo is False
        assert sprint.status == SprintStatus.COMPLETED

    async def test_attest_idempotent(self, db, test_project, test_user):
        """Test that attesting twice returns the same attestation."""
        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Test Sprint",
            status=SprintStatus.ACTIVE,
            limbo=True,
        )
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="test-ritual",
            prompt="Test",
            trigger=RitualTrigger.EVERY_SPRINT,
            approval_mode=ApprovalMode.AUTO,
            note_required=False,
        )

        service = RitualService()

        # First attestation
        first = await service.attest(ritual, sprint.id, test_user.id)

        # Second attestation should return existing
        second = await service.attest(ritual, sprint.id, test_user.id)

        assert first.id == second.id

    async def test_complete_gate_ritual_idempotent(self, db, test_project, test_user):
        """Test that completing a gate ritual twice returns the same attestation."""
        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Test Sprint",
            status=SprintStatus.ACTIVE,
            limbo=True,
        )
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-ritual",
            prompt="Test",
            trigger=RitualTrigger.EVERY_SPRINT,
            approval_mode=ApprovalMode.GATE,
            note_required=False,
        )

        service = RitualService()

        # First completion
        first = await service.complete_gate_ritual(ritual, sprint.id, test_user.id)

        # Second completion should return existing
        second = await service.complete_gate_ritual(ritual, sprint.id, test_user.id)

        assert first.id == second.id


class TestRitualNameValidation:
    """Tests for ritual name validation."""

    def test_valid_ritual_names(self):
        """Test that valid ritual names are accepted."""
        valid_names = [
            "test-ritual",
            "test_ritual",
            "TestRitual",
            "ritual123",
            "test-ritual_123",
            "a",
            "A-B_C-1",
        ]

        for name in valid_names:
            ritual = RitualCreate(
                name=name,
                prompt="Test prompt",
            )
            assert ritual.name == name

    def test_invalid_ritual_names(self):
        """Test that invalid ritual names are rejected."""
        invalid_names = [
            "test ritual",  # space
            "test.ritual",  # period
            "test@ritual",  # @
            "test!ritual",  # !
            "test/ritual",  # slash
            "test\\ritual",  # backslash
            "test,ritual",  # comma
            "test;ritual",  # semicolon
            "test:ritual",  # colon
            "test(ritual)",  # parentheses
            "test[ritual]",  # brackets
            "test{ritual}",  # braces
            "test'ritual",  # single quote
            'test"ritual',  # double quote
            "test\nritual",  # newline
            "test\tritual",  # tab
            "-test-ritual",  # leading hyphen (CRITICAL: breaks CLI parsing)
            "test-ritual-",  # trailing hyphen (CRITICAL: breaks CLI parsing)
            "-test",  # leading hyphen
            "test-",  # trailing hyphen
            "-",  # just hyphen
            "--",  # multiple hyphens
            "---",  # multiple hyphens
            "-a",  # single char with leading hyphen
            "a-",  # single char with trailing hyphen
        ]

        for name in invalid_names:
            with pytest.raises(ValidationError) as exc_info:
                RitualCreate(
                    name=name,
                    prompt="Test prompt",
                )
            # Check that the error message mentions the validation issue
            error_str = str(exc_info.value).lower()
            assert "start" in error_str or "alphanumeric" in error_str

    def test_ritual_update_valid_names(self):
        """Test that RitualUpdate accepts valid names."""
        update = RitualUpdate(name="valid-name_123")
        assert update.name == "valid-name_123"

    def test_ritual_update_invalid_names(self):
        """Test that RitualUpdate rejects invalid names."""
        invalid_names = [
            "invalid name with spaces",
            "-leading-hyphen",
            "trailing-hyphen-",
            "-",
            "--",
        ]
        for name in invalid_names:
            with pytest.raises(ValidationError) as exc_info:
                RitualUpdate(name=name)
            error_str = str(exc_info.value).lower()
            assert "start" in error_str or "alphanumeric" in error_str

    def test_ritual_update_none_name(self):
        """Test that RitualUpdate accepts None for name."""
        update = RitualUpdate(name=None)
        assert update.name is None

    def test_ritual_name_max_length(self):
        """Test that ritual names longer than 100 characters are rejected."""
        # Create a name with exactly 100 characters (should pass)
        valid_name = "a" * 100
        ritual = RitualCreate(name=valid_name, prompt="Test")
        assert len(ritual.name) == 100

        # Create a name with 101 characters (should fail)
        invalid_name = "a" * 101
        with pytest.raises(ValidationError) as exc_info:
            RitualCreate(name=invalid_name, prompt="Test")
        error_str = str(exc_info.value).lower()
        assert "100" in error_str or "characters" in error_str

    def test_ritual_update_name_max_length(self):
        """Test that RitualUpdate rejects names longer than 100 characters."""
        invalid_name = "a" * 101
        with pytest.raises(ValidationError) as exc_info:
            RitualUpdate(name=invalid_name)
        error_str = str(exc_info.value).lower()
        assert "100" in error_str or "characters" in error_str


@pytest.mark.asyncio
class TestRitualAPIEndpointsNullProject:
    """The ticket-ritual endpoints' "issue exists but its project does not"
    404 branch.

    These four tests were shadowed by the later TestRitualAPIEndpoints class
    and never collected (CHT-1373). Revived, they failed: they created an
    issue with a bogus project_id, which the schema's FOREIGN KEY constraint
    now rejects, so the branch is unreachable through the database. It is
    exercised by making the project lookup come back empty instead. Since
    CHT-1785 a row whose project cannot be found is one nobody can see, so
    it answers with that row's own not-found (app.api.visibility).
    """

    @pytest.fixture
    def project_lookup_returns_none(self, monkeypatch):
        from app.services.project_service import ProjectService

        async def _none(self, project_id):
            return None

        monkeypatch.setattr(ProjectService, "get_by_id", _none)

    async def test_get_pending_ticket_rituals_null_project(
        self, client, auth_headers, test_issue, project_lookup_returns_none
    ):
        response = await client.get(
            f"/api/rituals/issue/{test_issue.id}/pending",
            headers=auth_headers,
        )
        assert response.status_code == 404
        assert response.json()["detail"] == "Issue not found"

    async def test_attest_ritual_for_issue_null_project(
        self, client, auth_headers, db, test_project, test_issue, project_lookup_returns_none
    ):
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="test-ritual",
            prompt="Test prompt",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.AUTO,
        )
        response = await client.post(
            f"/api/rituals/{ritual.id}/attest-issue/{test_issue.id}",
            headers=auth_headers,
            json={"note": "Test note"},
        )
        assert response.status_code == 404
        assert response.json()["detail"] == "Ritual not found"

    async def test_complete_gate_ritual_for_issue_null_project(
        self, client, auth_headers, db, test_project, test_issue, project_lookup_returns_none
    ):
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-ritual",
            prompt="Test prompt",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )
        response = await client.post(
            f"/api/rituals/{ritual.id}/complete-issue/{test_issue.id}",
            headers=auth_headers,
            json={"note": "Test note"},
        )
        assert response.status_code == 404
        assert response.json()["detail"] == "Ritual not found"

    async def test_approve_issue_attestation_null_project(
        self, client, auth_headers, db, test_project, test_issue, project_lookup_returns_none
    ):
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="review-ritual",
            prompt="Test prompt",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.REVIEW,
        )
        response = await client.post(
            f"/api/rituals/{ritual.id}/approve-issue/{test_issue.id}",
            headers=auth_headers,
        )
        assert response.status_code == 404
        assert response.json()["detail"] == "Ritual not found"


@pytest.mark.asyncio
class TestRitualConditions:
    """Tests for ritual condition evaluation (CHT-473)."""

    async def test_ritual_with_no_conditions_always_applies(self, db, test_project, test_user):
        """Test that rituals without conditions apply to all issues."""
        # Create issue
        issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TEST-1",
            number=1,
            title="Test Issue",
            status="backlog",
            priority="medium",
            estimate=1,
            creator_id=test_user.id,
        )

        # Create ritual without conditions
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="no-conditions",
            prompt="Always applies",
            trigger=RitualTrigger.TICKET_CLOSE,
            conditions=None,
        )

        service = RitualService()
        pending = await service.get_pending_ticket_rituals(test_project.id, issue.id)

        assert len(pending) == 1
        assert pending[0].name == "no-conditions"

    async def test_estimate_gte_condition_matches(self, db, test_project, test_user):
        """Test estimate__gte condition matches when estimate is >= threshold."""
        import json

        # Create issue with estimate = 5
        issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TEST-2",
            number=2,
            title="Big Issue",
            status="backlog",
            priority="medium",
            estimate=5,
            creator_id=test_user.id,
        )

        # Create ritual requiring estimate >= 3
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="big-ticket-ritual",
            prompt="Only for big tickets",
            trigger=RitualTrigger.TICKET_CLOSE,
            conditions=json.dumps({"estimate__gte": 3}),
        )

        service = RitualService()
        pending = await service.get_pending_ticket_rituals(test_project.id, issue.id)

        assert len(pending) == 1
        assert pending[0].name == "big-ticket-ritual"

    async def test_estimate_gte_condition_no_match(self, db, test_project, test_user):
        """Test estimate__gte condition doesn't match when estimate is < threshold."""
        import json

        # Create issue with estimate = 1
        issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TEST-3",
            number=3,
            title="Small Issue",
            status="backlog",
            priority="medium",
            estimate=1,
            creator_id=test_user.id,
        )

        # Create ritual requiring estimate >= 3
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="big-ticket-only",
            prompt="Only for big tickets",
            trigger=RitualTrigger.TICKET_CLOSE,
            conditions=json.dumps({"estimate__gte": 3}),
        )

        service = RitualService()
        pending = await service.get_pending_ticket_rituals(test_project.id, issue.id)

        # Should not include the ritual because estimate < 3
        assert len(pending) == 0

    async def test_priority_in_condition(self, db, test_project, test_user):
        """Test priority__in condition."""
        import json
        from app.enums import IssuePriority

        # Create high priority issue
        high_issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TEST-4",
            number=4,
            title="High Priority Issue",
            status="backlog",
            priority=IssuePriority.HIGH,
            creator_id=test_user.id,
        )

        # Create low priority issue
        low_issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TEST-5",
            number=5,
            title="Low Priority Issue",
            status="backlog",
            priority=IssuePriority.LOW,
            creator_id=test_user.id,
        )

        # Create ritual for urgent/high only
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="high-priority-ritual",
            prompt="Only for high priority",
            trigger=RitualTrigger.TICKET_CLOSE,
            conditions=json.dumps({"priority__in": ["urgent", "high"]}),
        )

        service = RitualService()

        # High priority should match
        pending_high = await service.get_pending_ticket_rituals(test_project.id, high_issue.id)
        assert len(pending_high) == 1

        # Low priority should not match
        pending_low = await service.get_pending_ticket_rituals(test_project.id, low_issue.id)
        assert len(pending_low) == 0

    async def test_the_api_answers_422_for_a_bad_value(self, client, auth_headers, test_project):
        """CHT-1459, PR #587 review: through the route, not only the schema."""
        response = await client.post(
            f"/api/projects/{test_project.id}/rituals",
            json={"name": "r", "prompt": "p", "trigger": "ticket_close", "conditions": {"estimate__gte": "big"}},
            headers=auth_headers,
        )
        assert response.status_code == 422
        assert "needs a number" in response.text

    async def test_a_stored_value_of_the_wrong_type_fails_closed(self, db, test_project, test_user):
        """A ritual stored before values were checked (CHT-1459) skips the
        ticket instead of answering 500."""
        import json
        issue = await OxydeIssue.objects.create(
            project_id=test_project.id, identifier="TEST-60", number=60, title="Estimated",
            status="backlog", estimate=2, creator_id=test_user.id,
        )
        await OxydeRitual.objects.create(
            project_id=test_project.id, name="bad-type", prompt="p",
            trigger=RitualTrigger.TICKET_CLOSE, conditions=json.dumps({"estimate__gte": "big"}),
        )
        assert await RitualService().get_pending_ticket_rituals(test_project.id, issue.id) == []

    async def test_a_skipped_bad_ritual_is_logged(self, db, test_project, test_user, caplog):
        import json
        issue = await OxydeIssue.objects.create(
            project_id=test_project.id, identifier="TEST-61", number=61, title="Estimated",
            status="backlog", estimate=2, creator_id=test_user.id,
        )
        await OxydeRitual.objects.create(
            project_id=test_project.id, name="bad-type-logged", prompt="p",
            trigger=RitualTrigger.TICKET_CLOSE, conditions=json.dumps({"estimate__gte": "big"}),
        )
        with caplog.at_level("WARNING"):
            await RitualService().get_pending_ticket_rituals(test_project.id, issue.id)
        assert "bad-type-logged" in caplog.text and "cannot compare" in caplog.text

    def test_labels_contains_a_list_means_all_of_them(self):
        holds = RitualService._condition_holds
        assert holds("contains", ["bug", "ui", "x"], ["bug", "ui"]) is True
        assert holds("contains", ["bug"], ["bug", "ui"]) is False
        assert holds("contains", ["bug"], "bug") is True

    def test_no_labels_is_empty(self):
        holds = RitualService._condition_holds
        assert holds("isnull", [], True) is True
        assert holds("isnull", ["bug"], True) is False
        assert holds("isnull", [], False) is False

    async def test_multiple_conditions_and_logic(self, db, test_project, test_user):
        """Test that multiple conditions use AND logic."""
        import json
        from app.enums import IssuePriority

        # Create issue that meets both conditions
        matching_issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TEST-6",
            number=6,
            title="Big High Priority Issue",
            status="backlog",
            priority=IssuePriority.HIGH,
            estimate=5,
            creator_id=test_user.id,
        )

        # Create issue that only meets one condition
        partial_issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TEST-7",
            number=7,
            title="Small High Priority Issue",
            status="backlog",
            priority=IssuePriority.HIGH,
            estimate=1,
            creator_id=test_user.id,
        )

        # Create ritual requiring both high priority AND estimate >= 3
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="complex-ritual",
            prompt="Complex conditions",
            trigger=RitualTrigger.TICKET_CLOSE,
            conditions=json.dumps({"priority__in": ["urgent", "high"], "estimate__gte": 3}),
        )

        service = RitualService()

        # Should match - both conditions met
        pending_match = await service.get_pending_ticket_rituals(test_project.id, matching_issue.id)
        assert len(pending_match) == 1

        # Should not match - only one condition met
        pending_partial = await service.get_pending_ticket_rituals(test_project.id, partial_issue.id)
        assert len(pending_partial) == 0

    async def test_create_ritual_with_conditions(self, db, test_project):
        """Test creating a ritual with conditions via service."""
        service = RitualService()
        ritual_in = RitualCreate(
            name="conditional-ritual",
            prompt="Conditional prompt",
            trigger=RitualTrigger.TICKET_CLOSE,
            conditions={"estimate__gte": 3},
        )
        ritual = await service.create(ritual_in, test_project.id)

        assert ritual.conditions is not None
        # Conditions are stored as JSON string
        import json
        parsed = json.loads(ritual.conditions)
        assert parsed == {"estimate__gte": 3}

    async def test_update_ritual_conditions(self, db, test_project):
        """Test updating ritual conditions."""
        import json

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="update-conditions",
            prompt="Test",
            trigger=RitualTrigger.TICKET_CLOSE,
            conditions=json.dumps({"estimate__gte": 3}),
        )

        service = RitualService()
        update = RitualUpdate(conditions={"estimate__gte": 5, "priority__in": ["urgent"]})
        updated = await service.update(ritual, update)

        parsed = json.loads(updated.conditions)
        assert parsed == {"estimate__gte": 5, "priority__in": ["urgent"]}

    async def test_unknown_field_fails_closed(self, db, test_project, test_user):
        """Test that unknown field in conditions causes ritual to NOT match (fail-closed)."""
        import json

        # Create issue
        issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TEST-FC1",
            number=100,
            title="Fail Closed Test",
            status="backlog",
            priority="high",
            estimate=5,
            creator_id=test_user.id,
        )

        # Create ritual with typo in field name (estiamte instead of estimate)
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="typo-ritual",
            prompt="Has a typo",
            trigger=RitualTrigger.TICKET_CLOSE,
            conditions=json.dumps({"estiamte__gte": 3}),  # Typo!
        )

        service = RitualService()
        pending = await service.get_pending_ticket_rituals(test_project.id, issue.id)

        # Should NOT match due to unknown field (fail-closed)
        assert len(pending) == 0

    async def test_unknown_operator_fails_closed(self, db, test_project, test_user):
        """Test that unknown operator in conditions causes ritual to NOT match (fail-closed)."""
        import json

        issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TEST-FC2",
            number=101,
            title="Fail Closed Test 2",
            status="backlog",
            priority="high",
            estimate=5,
            creator_id=test_user.id,
        )

        # Create ritual with unknown operator
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="bad-operator-ritual",
            prompt="Has unknown operator",
            trigger=RitualTrigger.TICKET_CLOSE,
            conditions=json.dumps({"estimate__gt": 3}),  # gt not supported, should be gte
        )

        service = RitualService()
        pending = await service.get_pending_ticket_rituals(test_project.id, issue.id)

        # Should NOT match due to unknown operator (fail-closed)
        assert len(pending) == 0

    async def test_malformed_json_fails_closed(self, db, test_project, test_user):
        """Test that malformed JSON conditions causes ritual to NOT match (fail-closed)."""
        issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TEST-FC3",
            number=102,
            title="Fail Closed Test 3",
            status="backlog",
            priority="high",
            estimate=5,
            creator_id=test_user.id,
        )

        # Create ritual with malformed JSON (stored directly, bypassing validation)
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="bad-json-ritual",
            prompt="Has malformed JSON",
            trigger=RitualTrigger.TICKET_CLOSE,
            conditions="not valid json {",
        )

        service = RitualService()
        pending = await service.get_pending_ticket_rituals(test_project.id, issue.id)

        # Should NOT match due to malformed JSON (fail-closed)
        assert len(pending) == 0

    @pytest.mark.parametrize("conditions, says", [
        ({"estimate__gte": "big"}, "needs a number"),
        ({"estimate__eq": "3"}, "needs a number"),
        ({"estimate__gte": True}, "needs a number"),
        ({"priority__in": "high"}, "non-empty list"),
        ({"priority__in": []}, "non-empty list"),
        ({"priority__eq": "hgh"}, "not a valid priority"),
        ({"status__in": ["todo", "doing"]}, "not a valid status"),
        ({"issue_type__eq": 3}, "non-blank text value"),
        ({"estimate__isnull": "yes"}, "true or false"),
        ({"labels__contains": 3}, "label name"),
        ({"labels__contains": []}, "label name"),
        ({"priority__contains": "x"}, "contains works on labels"),
        ({"priority__gte": "high"}, "works on estimate only"),
        ({"labels__eq": "bug"}, "labels__contains"),
        ({"labels__contains": ["bug", "  "]}, "label name"),
        ({"status__eq": "   "}, "non-blank"),
        ({"estimate__gte": float("nan")}, "needs a number"),
        ({"priority__eq": "High"}, "lower-case"),
    ])
    def test_values_the_evaluator_cannot_compare_are_refused(self, conditions, says):
        """CHT-1459: estimate__gte "big" used to be stored, then 500 every
        estimated ticket's ritual check."""
        from pydantic import ValidationError
        from app.schemas.ritual import RitualCreate, RitualUpdate
        for schema in (RitualCreate, RitualUpdate):
            with pytest.raises(ValidationError, match=says):
                schema(name="r", prompt="p", conditions=conditions) if schema is RitualCreate else schema(conditions=conditions)

    @pytest.mark.parametrize("conditions", [
        {"estimate__gte": 3, "estimate__lte": 8.5, "estimate__eq": 2, "estimate__isnull": False},
        {"priority__in": ["urgent", "high"], "status__eq": "todo", "issue_type__in": ["bug"]},
        {"labels__contains": "bug"}, {"labels__contains": ["bug", "ui"]}, {"labels__isnull": True},
    ])
    def test_well_typed_values_are_accepted(self, conditions):
        from app.schemas.ritual import RitualCreate
        assert RitualCreate(name="r", prompt="p", conditions=conditions).conditions == conditions

    def test_create_ritual_with_invalid_field_rejected(self):
        """Test that creating a ritual with unknown field is rejected at schema level."""
        with pytest.raises(ValueError, match="Unknown field 'estiamte'"):
            RitualCreate(
                name="bad-ritual",
                prompt="Test",
                conditions={"estiamte__gte": 3},  # Typo
            )

    def test_create_ritual_with_invalid_operator_rejected(self):
        """Test that creating a ritual with unknown operator is rejected at schema level."""
        with pytest.raises(ValueError, match="Unknown operator 'gt'"):
            RitualCreate(
                name="bad-ritual",
                prompt="Test",
                conditions={"estimate__gt": 3},  # gt not supported
            )

    def test_create_ritual_with_malformed_key_rejected(self):
        """Test that creating a ritual with malformed condition key is rejected."""
        with pytest.raises(ValueError, match="Must be in format 'field__operator'"):
            RitualCreate(
                name="bad-ritual",
                prompt="Test",
                conditions={"estimate": 3},  # Missing operator
            )

    async def test_issue_type_eq_condition(self, db, test_project, test_user):
        """Test issue_type__eq condition."""
        import json
        from app.enums import IssueType

        # Create feature issue
        feature_issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="COND-1",
            number=101,
            title="Feature Issue",
            status="backlog",
            issue_type=IssueType.FEATURE,
            creator_id=test_user.id,
        )
        # Create bug issue
        bug_issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="COND-2",
            number=102,
            title="Bug Issue",
            status="backlog",
            issue_type=IssueType.BUG,
            creator_id=test_user.id,
        )

        # Create ritual for features only
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="feature-ritual",
            prompt="For features",
            trigger=RitualTrigger.TICKET_CLOSE,
            conditions=json.dumps({"issue_type__eq": "feature"}),
        )

        service = RitualService()

        # Feature should match
        pending_feature = await service.get_pending_ticket_rituals(test_project.id, feature_issue.id)
        assert len(pending_feature) == 1

        # Bug should not match
        pending_bug = await service.get_pending_ticket_rituals(test_project.id, bug_issue.id)
        assert len(pending_bug) == 0

    async def test_status_in_condition(self, db, test_project, test_user):
        """Test status__in condition."""
        import json
        from app.enums import IssueStatus

        # Create in_progress issue
        progress_issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="COND-3",
            number=103,
            title="In Progress Issue",
            status=IssueStatus.IN_PROGRESS,
            creator_id=test_user.id,
        )
        # Create backlog issue
        backlog_issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="COND-4",
            number=104,
            title="Backlog Issue",
            status=IssueStatus.BACKLOG,
            creator_id=test_user.id,
        )

        # Create ritual for active statuses only
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="active-status-ritual",
            prompt="For active issues",
            trigger=RitualTrigger.TICKET_CLOSE,
            conditions=json.dumps({"status__in": ["in_progress", "in_review"]}),
        )

        service = RitualService()

        # In progress should match
        pending_progress = await service.get_pending_ticket_rituals(test_project.id, progress_issue.id)
        assert len(pending_progress) == 1

        # Backlog should not match
        pending_backlog = await service.get_pending_ticket_rituals(test_project.id, backlog_issue.id)
        assert len(pending_backlog) == 0

    async def test_labels_contains_condition(self, db, test_project, test_user, test_team):
        """Test labels__contains condition."""
        import json
        from app.oxyde_models.label import OxydeLabel

        # Create label
        needs_review = await OxydeLabel.objects.create(
            team_id=test_team.id,
            name="needs-review",
            color="#FF0000",
        )

        # Create issue with the label
        labeled_issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="COND-5",
            number=105,
            title="Labeled Issue",
            status="backlog",
            creator_id=test_user.id,
        )
        from app.oxyde_models.issue import OxydeIssueLabel
        await OxydeIssueLabel.objects.create(
            issue_id=labeled_issue.id,
            label_id=needs_review.id,
        )

        # Create issue without the label
        unlabeled_issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="COND-6",
            number=106,
            title="Unlabeled Issue",
            status="backlog",
            creator_id=test_user.id,
        )

        # Create ritual for labeled issues only
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="labeled-ritual",
            prompt="For issues needing review",
            trigger=RitualTrigger.TICKET_CLOSE,
            conditions=json.dumps({"labels__contains": "needs-review"}),
        )

        service = RitualService()

        # Labeled should match
        pending_labeled = await service.get_pending_ticket_rituals(test_project.id, labeled_issue.id)
        assert len(pending_labeled) == 1

        # Unlabeled should not match
        pending_unlabeled = await service.get_pending_ticket_rituals(test_project.id, unlabeled_issue.id)
        assert len(pending_unlabeled) == 0

    async def test_estimate_lte_condition(self, db, test_project, test_user):
        """Test estimate__lte condition."""
        import json

        # Create issue with estimate = 2
        small_issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="COND-7",
            number=107,
            title="Small Issue",
            status="backlog",
            estimate=2,
            creator_id=test_user.id,
        )
        # Create issue with estimate = 5
        large_issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="COND-8",
            number=108,
            title="Large Issue",
            status="backlog",
            estimate=5,
            creator_id=test_user.id,
        )

        # Create ritual for small estimates only
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="small-ticket-ritual",
            prompt="For small tickets",
            trigger=RitualTrigger.TICKET_CLOSE,
            conditions=json.dumps({"estimate__lte": 3}),
        )

        service = RitualService()

        # Small issue should match
        pending_small = await service.get_pending_ticket_rituals(test_project.id, small_issue.id)
        assert len(pending_small) == 1

        # Large issue should not match
        pending_large = await service.get_pending_ticket_rituals(test_project.id, large_issue.id)
        assert len(pending_large) == 0

    async def test_estimate_isnull_condition(self, db, test_project, test_user):
        """Test estimate__isnull condition."""
        import json

        # Create issue without estimate
        no_estimate = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="COND-9",
            number=109,
            title="No Estimate Issue",
            status="backlog",
            estimate=None,
            creator_id=test_user.id,
        )
        # Create issue with estimate
        has_estimate = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="COND-10",
            number=110,
            title="Estimated Issue",
            status="backlog",
            estimate=3,
            creator_id=test_user.id,
        )

        # Create ritual for unestimated issues only
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="unestimated-ritual",
            prompt="For unestimated tickets",
            trigger=RitualTrigger.TICKET_CLOSE,
            conditions=json.dumps({"estimate__isnull": True}),
        )

        service = RitualService()

        # No estimate should match
        pending_no = await service.get_pending_ticket_rituals(test_project.id, no_estimate.id)
        assert len(pending_no) == 1

        # Has estimate should not match
        pending_has = await service.get_pending_ticket_rituals(test_project.id, has_estimate.id)
        assert len(pending_has) == 0

    async def test_estimate_isnull_false_condition(self, db, test_project, test_user):
        """Test estimate__isnull: False condition (require estimate exists)."""
        import json

        # Create issue without estimate
        no_estimate = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="COND-11",
            number=111,
            title="No Estimate Issue 2",
            status="backlog",
            estimate=None,
            creator_id=test_user.id,
        )
        # Create issue with estimate
        has_estimate = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="COND-12",
            number=112,
            title="Estimated Issue 2",
            status="backlog",
            estimate=3,
            creator_id=test_user.id,
        )

        # Create ritual for estimated issues only (isnull: False)
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="estimated-ritual",
            prompt="For estimated tickets only",
            trigger=RitualTrigger.TICKET_CLOSE,
            conditions=json.dumps({"estimate__isnull": False}),
        )

        service = RitualService()

        # No estimate should NOT match
        pending_no = await service.get_pending_ticket_rituals(test_project.id, no_estimate.id)
        assert len(pending_no) == 0

        # Has estimate should match
        pending_has = await service.get_pending_ticket_rituals(test_project.id, has_estimate.id)
        assert len(pending_has) == 1

    async def test_estimate_lte_with_null_estimate(self, db, test_project, test_user):
        """Test estimate__lte condition with null estimate (should not match)."""
        import json

        # Create issue without estimate
        no_estimate = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="COND-13",
            number=113,
            title="No Estimate for LTE",
            status="backlog",
            estimate=None,
            creator_id=test_user.id,
        )

        # Create ritual with estimate__lte
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="lte-ritual",
            prompt="For small tickets",
            trigger=RitualTrigger.TICKET_CLOSE,
            conditions=json.dumps({"estimate__lte": 5}),
        )

        service = RitualService()

        # Null estimate should NOT match lte condition (fail-closed)
        pending = await service.get_pending_ticket_rituals(test_project.id, no_estimate.id)
        assert len(pending) == 0


@pytest.mark.asyncio
class TestTicketClaimRituals:
    """Tests for TICKET_CLAIM rituals (CHT-485)."""

    async def test_get_pending_claim_rituals_none(self, db, test_project, test_issue):
        """Test get_pending_claim_rituals when no claim rituals exist."""
        service = RitualService()
        pending = await service.get_pending_claim_rituals(test_project.id, test_issue.id)
        assert pending == []

    async def test_get_pending_claim_rituals_with_pending(self, db, test_project, test_issue):
        """Test get_pending_claim_rituals returns TICKET_CLAIM rituals."""
        # Create TICKET_CLAIM ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="claim-ritual",
            prompt="Check before claiming",
            trigger=RitualTrigger.TICKET_CLAIM,
            approval_mode=ApprovalMode.AUTO,
        )

        service = RitualService()
        pending = await service.get_pending_claim_rituals(test_project.id, test_issue.id)

        assert len(pending) == 1
        assert pending[0].name == "claim-ritual"

    async def test_get_pending_claim_rituals_excludes_other_triggers(
        self, db, test_project, test_issue
    ):
        """Test that EVERY_SPRINT and TICKET_CLOSE rituals are excluded from claim rituals."""
        # Create all three types
        sprint_ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="sprint-ritual",
            prompt="Sprint stuff",
            trigger=RitualTrigger.EVERY_SPRINT,
        )
        close_ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="close-ritual",
            prompt="Close stuff",
            trigger=RitualTrigger.TICKET_CLOSE,
        )
        claim_ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="claim-ritual",
            prompt="Claim stuff",
            trigger=RitualTrigger.TICKET_CLAIM,
        )

        service = RitualService()
        pending = await service.get_pending_claim_rituals(test_project.id, test_issue.id)

        assert len(pending) == 1
        assert pending[0].name == "claim-ritual"

    async def test_claiming_issue_blocked_by_pending_claim_ritual(
        self, db, test_project, test_issue, test_user
    ):
        """Test that claiming an issue is blocked when there are pending claim rituals."""
        from app.services.issue_service import IssueService, ClaimRitualsError
        from app.schemas.issue import IssueUpdate
        from app.enums import IssueStatus

        # Create TICKET_CLAIM ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="design-review",
            prompt="Review design before starting",
            trigger=RitualTrigger.TICKET_CLAIM,
            approval_mode=ApprovalMode.AUTO,
        )

        issue_service = IssueService()
        update = IssueUpdate(status=IssueStatus.IN_PROGRESS)

        # Should raise ClaimRitualsError when trying to claim
        with pytest.raises(ClaimRitualsError) as exc_info:
            await issue_service.update(test_issue, update, test_user.id, is_human_request=False)

        assert "design-review" in str(exc_info.value)
        assert exc_info.value.issue_id == test_issue.identifier

    async def test_claiming_issue_allowed_after_ritual_completed(
        self, db, test_project, test_issue, test_user
    ):
        """Test that claiming is allowed after claim rituals are completed."""
        from app.services.issue_service import IssueService
        from app.schemas.issue import IssueUpdate
        from app.enums import IssueStatus

        # Create TICKET_CLAIM ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="design-review",
            prompt="Review design before starting",
            trigger=RitualTrigger.TICKET_CLAIM,
            approval_mode=ApprovalMode.AUTO,
        )

        # Complete the ritual attestation
        ritual_service = RitualService()
        await ritual_service.attest_for_issue(ritual, test_issue.id, test_user.id, note="Design reviewed")

        # Now claiming should succeed
        issue_service = IssueService()
        update = IssueUpdate(status=IssueStatus.IN_PROGRESS)
        updated_issue = await issue_service.update(test_issue, update, test_user.id, is_human_request=False)

        assert updated_issue.status == IssueStatus.IN_PROGRESS

    async def test_claim_ritual_conditions_evaluated(
        self, db, test_project, test_user
    ):
        """Test that TICKET_CLAIM rituals respect conditions."""
        import json

        # Create issue with high estimate
        high_estimate_issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TEST-CLAIM-1",
            number=1000,
            title="Big Issue",
            status="backlog",
            priority="medium",
            estimate=5,
            creator_id=test_user.id,
        )

        # Create issue with low estimate
        low_estimate_issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TEST-CLAIM-2",
            number=1001,
            title="Small Issue",
            status="backlog",
            priority="medium",
            estimate=1,
            creator_id=test_user.id,
        )

        # Create TICKET_CLAIM ritual that only applies to estimate >= 3
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="big-ticket-review",
            prompt="Review big tickets before claiming",
            trigger=RitualTrigger.TICKET_CLAIM,
            conditions=json.dumps({"estimate__gte": 3}),
        )

        service = RitualService()

        # High estimate issue should have pending ritual
        pending_high = await service.get_pending_claim_rituals(test_project.id, high_estimate_issue.id)
        assert len(pending_high) == 1

        # Low estimate issue should NOT have pending ritual
        pending_low = await service.get_pending_claim_rituals(test_project.id, low_estimate_issue.id)
        assert len(pending_low) == 0

    async def test_human_can_skip_claim_rituals_when_not_required(
        self, db, test_project, test_issue, test_user
    ):
        """Test that humans can skip claim rituals when human_rituals_required is False."""
        from app.services.issue_service import IssueService
        from app.schemas.issue import IssueUpdate
        from app.enums import IssueStatus

        # Ensure project has human_rituals_required = False (default)
        assert test_project.human_rituals_required is False

        # Create TICKET_CLAIM ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="design-review",
            prompt="Review design before starting",
            trigger=RitualTrigger.TICKET_CLAIM,
            approval_mode=ApprovalMode.AUTO,
        )

        # Human request should succeed despite pending ritual
        issue_service = IssueService()
        update = IssueUpdate(status=IssueStatus.IN_PROGRESS)
        updated_issue = await issue_service.update(test_issue, update, test_user.id, is_human_request=True)

        assert updated_issue.status == IssueStatus.IN_PROGRESS

    async def test_human_blocked_when_rituals_required(
        self, db, test_project, test_issue, test_user
    ):
        """Test that humans are blocked by claim rituals when human_rituals_required is True."""
        from app.services.issue_service import IssueService, ClaimRitualsError
        from app.schemas.issue import IssueUpdate
        from app.enums import IssueStatus

        # Set project to require rituals for humans
        test_project.human_rituals_required = True
        await test_project.save(update_fields={"human_rituals_required"})

        # Create TICKET_CLAIM ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="design-review",
            prompt="Review design before starting",
            trigger=RitualTrigger.TICKET_CLAIM,
            approval_mode=ApprovalMode.AUTO,
        )

        # Human request should be blocked
        issue_service = IssueService()
        update = IssueUpdate(status=IssueStatus.IN_PROGRESS)
        with pytest.raises(ClaimRitualsError):
            await issue_service.update(test_issue, update, test_user.id, is_human_request=True)

    async def test_attest_for_issue_with_claim_trigger(
        self, db, test_project, test_issue, test_user
    ):
        """Test attesting to a TICKET_CLAIM ritual."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="claim-ritual",
            prompt="Check before claiming",
            trigger=RitualTrigger.TICKET_CLAIM,
            approval_mode=ApprovalMode.AUTO,
        )

        service = RitualService()
        attestation = await service.attest_for_issue(ritual, test_issue.id, test_user.id, note="Ready to claim")

        assert attestation.attested_by == test_user.id
        assert attestation.note == "Ready to claim"
        assert attestation.approved_by == test_user.id  # AUTO mode auto-approves

    async def test_claim_ritual_review_mode_pending_approval(
        self, db, test_project, test_issue, test_user
    ):
        """Test TICKET_CLAIM ritual in REVIEW mode stays pending until approved."""
        from app.services.issue_service import IssueService, ClaimRitualsError
        from app.schemas.issue import IssueUpdate
        from app.enums import IssueStatus

        # Create TICKET_CLAIM ritual in REVIEW mode
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="design-review",
            prompt="Design must be approved",
            trigger=RitualTrigger.TICKET_CLAIM,
            approval_mode=ApprovalMode.REVIEW,
            note_required=False,
        )

        # Attest but don't approve
        ritual_service = RitualService()
        await ritual_service.attest_for_issue(ritual, test_issue.id, test_user.id)

        # Ritual should still be pending (not approved)
        pending = await ritual_service.get_pending_claim_rituals(test_project.id, test_issue.id)
        assert len(pending) == 1

        # Claiming should still be blocked
        issue_service = IssueService()
        update = IssueUpdate(status=IssueStatus.IN_PROGRESS)
        with pytest.raises(ClaimRitualsError):
            await issue_service.update(test_issue, update, test_user.id, is_human_request=False)

    async def test_claim_ritual_gate_mode_agent_cannot_attest(
        self, db, test_project, test_issue, test_user
    ):
        """Test that agents cannot attest to GATE mode TICKET_CLAIM rituals."""
        # Create TICKET_CLAIM ritual in GATE mode
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-design-review",
            prompt="Human must review design",
            trigger=RitualTrigger.TICKET_CLAIM,
            approval_mode=ApprovalMode.GATE,
        )

        service = RitualService()
        with pytest.raises(ValueError, match="is GATE mode"):
            await service.attest_for_issue(ritual, test_issue.id, test_user.id)

    async def test_claim_ritual_gate_mode_human_can_complete(
        self, db, test_project, test_issue, test_user
    ):
        """Test that humans can complete GATE mode TICKET_CLAIM rituals."""
        from app.services.issue_service import IssueService
        from app.schemas.issue import IssueUpdate
        from app.enums import IssueStatus

        # Create TICKET_CLAIM ritual in GATE mode
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-design-review",
            prompt="Human must review design",
            trigger=RitualTrigger.TICKET_CLAIM,
            approval_mode=ApprovalMode.GATE,
        )

        # Human completes the GATE ritual
        ritual_service = RitualService()
        attestation = await ritual_service.complete_gate_ritual_for_issue(
            ritual, test_issue.id, test_user.id, note="Design approved by human"
        )

        # Attestation should be both attested and approved
        assert attestation.attested_by == test_user.id
        assert attestation.approved_by == test_user.id
        assert attestation.approved_at is not None

        # Now agent should be able to claim the issue
        issue_service = IssueService()
        update = IssueUpdate(status=IssueStatus.IN_PROGRESS)
        updated_issue = await issue_service.update(test_issue, update, test_user.id, is_human_request=False)

        assert updated_issue.status == IssueStatus.IN_PROGRESS


@pytest.mark.asyncio
class TestGateRitualAgentBlocking:
    """Tests for agent blocking on GATE ritual completion (CHT-523, CHT-548).

    GATE rituals require human completion - agent users should be rejected
    with HTTP 403 at the API level.
    """

    async def test_agent_cannot_complete_gate_ritual_for_issue(
        self, client, db, test_project, test_team, test_user
    ):
        """Test that agent users get 403 when trying to complete GATE ritual for issue."""
        from app.oxyde_models.user import OxydeUser
        from app.utils.security import get_password_hash, create_access_token
        from app.oxyde_models.team import OxydeTeamMember
        from app.enums import TeamRole

        # Create an agent user
        agent = await OxydeUser.objects.create(
            email="agent@agent.local",
            hashed_password=get_password_hash("agentpass"),
            name="Test Agent",
            is_agent=True,
            parent_user_id=test_user.id,
            agent_team_id=test_team.id,
        )

        # Make agent an admin (so it would pass the admin check)
        agent_membership = await OxydeTeamMember.objects.create(
            team_id=test_team.id,
            user_id=agent.id,
            role=TeamRole.ADMIN,
        )

        # Create a GATE mode ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-ritual",
            prompt="Test gate prompt",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        # Create a test issue
        issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TEST-1",
            number=1,
            title="Test Issue",
            status="in_progress",
            priority="no_priority",
            creator_id=test_user.id,
        )

        # Get agent auth headers
        agent_token = create_access_token(data={"sub": agent.id})
        agent_headers = {"Authorization": f"Bearer {agent_token}"}

        # Agent tries to complete the GATE ritual - should get 403
        response = await client.post(
            f"/api/rituals/{ritual.id}/complete-issue/{issue.id}",
            headers=agent_headers,
            json={"note": "Agent trying to complete"},
        )
        assert response.status_code == 403
        assert "GATE rituals require human completion" in response.json()["detail"]

    async def test_human_can_complete_gate_ritual_for_issue(
        self, client, auth_headers, db, test_project, test_user
    ):
        """Test that human admin users can complete GATE ritual for issue."""
        # Create a GATE mode ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-ritual",
            prompt="Test gate prompt",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        # Create a test issue
        issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TEST-2",
            number=2,
            title="Test Issue",
            status="in_progress",
            priority="no_priority",
            creator_id=test_user.id,
        )

        # Human tries to complete the GATE ritual - should succeed
        response = await client.post(
            f"/api/rituals/{ritual.id}/complete-issue/{issue.id}",
            headers=auth_headers,
            json={"note": "Human completing gate ritual"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["ritual_id"] == ritual.id
        assert data["approved_at"] is not None  # GATE completion is immediately approved

    @pytest.mark.asks_by_hand("its rows are written by hand")
    async def test_agent_cannot_complete_sprint_gate_ritual(
        self, client, db, test_project, test_team, test_user
    ):
        """Test that agent users get 403 when trying to complete sprint GATE ritual."""
        from app.oxyde_models.user import OxydeUser
        from app.utils.security import get_password_hash, create_access_token
        from app.oxyde_models.team import OxydeTeamMember
        from app.enums import TeamRole

        # Create an agent user
        agent = await OxydeUser.objects.create(
            email="agent2@agent.local",
            hashed_password=get_password_hash("agentpass"),
            name="Test Agent 2",
            is_agent=True,
            parent_user_id=test_user.id,
            agent_team_id=test_team.id,
        )

        # Make agent an admin
        agent_membership = await OxydeTeamMember.objects.create(
            team_id=test_team.id,
            user_id=agent.id,
            role=TeamRole.ADMIN,
        )

        # Create a GATE mode sprint ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="sprint-gate-ritual",
            prompt="Test sprint gate prompt",
            trigger=RitualTrigger.EVERY_SPRINT,
            approval_mode=ApprovalMode.GATE,
        )

        # Create a sprint in limbo
        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Test Sprint",
            status=SprintStatus.ACTIVE,
            limbo=True,
        )

        # Get agent auth headers
        agent_token = create_access_token(data={"sub": agent.id})
        agent_headers = {"Authorization": f"Bearer {agent_token}"}

        # Agent tries to complete the GATE ritual - should get 403
        response = await client.post(
            f"/api/rituals/{ritual.id}/complete?project_id={test_project.id}",
            headers=agent_headers,
            json={"note": "Agent trying to complete sprint ritual"},
        )
        assert response.status_code == 403
        assert "GATE rituals require human completion" in response.json()["detail"]


@pytest.mark.asyncio
class TestTicketLimbo:
    """Tests for ticket limbo functionality (CHT-552).

    When a user tries to claim/close a ticket blocked by GATE rituals,
    a limbo record is created to track who's waiting for approval.
    """

    async def test_limbo_record_created_on_claim_blocked(
        self, db, test_project, test_issue, test_user
    ):
        """Test that a limbo record is created when claim is blocked by GATE ritual."""
        from app.services.issue_service import IssueService, ClaimRitualsError
        from app.schemas.issue import IssueUpdate
        from app.enums import IssueStatus
        from app.oxyde_models.issue import OxydeTicketLimbo
        from app.enums import LimboType

        # Set project to require rituals for humans
        test_project.human_rituals_required = True
        await test_project.save(update_fields={"human_rituals_required"})

        # Create GATE mode TICKET_CLAIM ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="claim-gate",
            prompt="Requires approval before claiming",
            trigger=RitualTrigger.TICKET_CLAIM,
            approval_mode=ApprovalMode.GATE,
        )

        # Try to claim - should fail and create limbo record
        issue_service = IssueService()
        update = IssueUpdate(status=IssueStatus.IN_PROGRESS)
        with pytest.raises(ClaimRitualsError):
            await issue_service.update(test_issue, update, test_user.id, is_human_request=True)

        # Check limbo record was created
        limbo_records = await OxydeTicketLimbo.objects.filter(
            issue_id=test_issue.id,
        ).all()
        assert len(limbo_records) == 1
        limbo = limbo_records[0]
        assert limbo.limbo_type == LimboType.CLAIM
        assert limbo.requested_by_id == test_user.id
        assert limbo.cleared_at is None

    async def test_limbo_record_created_on_close_blocked(
        self, db, test_project, test_user
    ):
        """Test that a limbo record is created when close is blocked by GATE ritual."""
        from app.services.issue_service import IssueService, TicketRitualsError
        from app.schemas.issue import IssueUpdate
        from app.enums import IssueStatus
        from app.oxyde_models.issue import OxydeTicketLimbo
        from app.enums import LimboType

        # Set project to require rituals for humans
        test_project.human_rituals_required = True
        await test_project.save(update_fields={"human_rituals_required"})

        # Create issue in in_progress status
        issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TEST-LIMBO-1",
            number=999,
            title="Limbo Test Issue",
            status=IssueStatus.IN_PROGRESS,
            priority="medium",
            creator_id=test_user.id,
        )

        # Create GATE mode TICKET_CLOSE ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="close-gate",
            prompt="Requires approval before closing",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        # Try to close - should fail and create limbo record
        issue_service = IssueService()
        update = IssueUpdate(status=IssueStatus.DONE)
        with pytest.raises(TicketRitualsError):
            await issue_service.update(issue, update, test_user.id, is_human_request=True)

        # Check limbo record was created
        limbo_records = await OxydeTicketLimbo.objects.filter(
            issue_id=issue.id,
        ).all()
        assert len(limbo_records) == 1
        limbo = limbo_records[0]
        assert limbo.limbo_type == LimboType.CLOSE
        assert limbo.requested_by_id == test_user.id
        assert limbo.cleared_at is None

    async def test_limbo_cleared_when_gate_completed(
        self, db, test_project, test_user
    ):
        """Test that limbo records are cleared when GATE ritual is completed."""
        from app.services.ritual_service import RitualService
        from app.oxyde_models.issue import OxydeTicketLimbo
        from app.enums import LimboType

        # Create issue
        issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TEST-LIMBO-2",
            number=998,
            title="Limbo Clear Test",
            status="in_progress",
            priority="medium",
            creator_id=test_user.id,
        )

        # Create GATE mode ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="close-gate-2",
            prompt="Requires approval",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        # Manually create a limbo record (simulating blocked close)
        limbo = await OxydeTicketLimbo.objects.create(
            issue_id=issue.id,
            limbo_type=LimboType.CLOSE.name,
            requested_by_id=test_user.id,
        )
        await OxydeTicketLimboBlocker.objects.create(limbo_id=limbo.id, ritual_id=ritual.id)
        limbo_id = limbo.id

        # Complete the GATE ritual
        ritual_service = RitualService()
        await ritual_service.complete_gate_ritual_for_issue(
            ritual, issue.id, test_user.id, note="Approved!"
        )

        # Check limbo was cleared
        updated_limbo = await OxydeTicketLimbo.objects.get_or_none(id=limbo_id)
        assert updated_limbo is not None
        assert updated_limbo.cleared_at is not None
        assert updated_limbo.cleared_by_id == test_user.id

    @pytest.mark.asks_by_hand("its rows are written by hand")
    async def test_get_issues_with_pending_gates_returns_limbo_only(
        self, db, test_project, test_user
    ):
        """Test that get_issues_with_pending_gates only returns issues in limbo."""
        from app.services.ritual_service import RitualService
        from app.oxyde_models.issue import OxydeTicketLimbo
        from app.enums import LimboType
        from app.enums import IssueStatus

        # Create two issues in in_progress status
        issue_in_limbo = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TEST-LIMBO-3",
            number=997,
            title="Issue In Limbo",
            status=IssueStatus.IN_PROGRESS,
            priority="medium",
            creator_id=test_user.id,
        )
        issue_not_in_limbo = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TEST-LIMBO-4",
            number=996,
            title="Issue Not In Limbo",
            status=IssueStatus.IN_PROGRESS,
            priority="medium",
            creator_id=test_user.id,
        )

        # Create GATE mode ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="close-gate-3",
            prompt="Requires approval",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        # Create limbo record only for issue_in_limbo
        limbo = await OxydeTicketLimbo.objects.create(
            issue_id=issue_in_limbo.id,
            limbo_type=LimboType.CLOSE.name,
            requested_by_id=test_user.id,
        )
        await OxydeTicketLimboBlocker.objects.create(limbo_id=limbo.id, ritual_id=ritual.id)

        # Get pending gates
        ritual_service = RitualService()
        pending = await ritual_service.get_issues_with_pending_gates(test_project.id)

        # Should only have the issue in limbo
        assert len(pending) == 1
        assert pending[0]["issue_id"] == issue_in_limbo.id
        assert pending[0]["pending_gates"][0]["requested_by_name"] == test_user.name

    async def test_auto_mode_ritual_creates_intent_limbo(
        self, db, test_project, test_issue, test_user
    ):
        """AUTO mode rituals create limbo intent rows too. Under the
        unified intent+blockers model, limbo is the universal record of
        intent regardless of approval mode (pre-refactor only GATE
        created limbo)."""
        from app.services.issue_service import IssueService, ClaimRitualsError
        from app.schemas.issue import IssueUpdate
        from app.enums import IssueStatus
        from app.oxyde_models.issue import OxydeTicketLimbo

        # Set project to require rituals for humans
        test_project.human_rituals_required = True
        await test_project.save(update_fields={"human_rituals_required"})

        # Create AUTO mode TICKET_CLAIM ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="claim-auto",
            prompt="Self-service ritual",
            trigger=RitualTrigger.TICKET_CLAIM,
            approval_mode=ApprovalMode.AUTO,  # Not GATE
        )

        # Try to claim - should fail but NOT create limbo (AUTO mode)
        issue_service = IssueService()
        update = IssueUpdate(status=IssueStatus.IN_PROGRESS)
        with pytest.raises(ClaimRitualsError):
            await issue_service.update(test_issue, update, test_user.id, is_human_request=True)

        # An open CLAIM intent with an unresolved blocker for the ritual
        # must be recorded.
        limbo_records = await OxydeTicketLimbo.objects.filter(
            issue_id=test_issue.id,
        ).all()
        assert len(limbo_records) == 1
        limbo = limbo_records[0]
        assert limbo.limbo_type == LimboType.CLAIM
        assert limbo.cleared_at is None
        blockers = await OxydeTicketLimboBlocker.objects.filter(
            limbo_id=limbo.id,
        ).all()
        assert [b.ritual_id for b in blockers] == [ritual.id]
        assert blockers[0].resolved_at is None


# ============================================================================
# API-Level Tests for Ritual Endpoints
# ============================================================================


@pytest.mark.asyncio
class TestRitualAPIEndpoints:
    """Tests for ritual API endpoints (HTTP layer)."""

    async def test_create_ritual_api(self, client, auth_headers, test_project):
        """Test creating a ritual via API."""
        response = await client.post(
            f"/api/projects/{test_project.id}/rituals",
            headers=auth_headers,
            json={
                "name": "test-api-ritual",
                "prompt": "Did you test the API?",
                "trigger": "every_sprint",
                "approval_mode": "auto",
            },
        )
        assert response.status_code == 201
        data = response.json()
        assert data["name"] == "test-api-ritual"
        assert data["prompt"] == "Did you test the API?"
        assert data["trigger"] == "every_sprint"
        assert data["approval_mode"] == "auto"

    async def test_create_ritual_api_not_admin(self, client, auth_headers2, test_project, test_user2, db, test_team):
        """Test that non-admins cannot create rituals."""
        from app.oxyde_models.team import OxydeTeamMember
        from app.enums import TeamRole

        # Add user2 as a regular member (not admin)
        member = await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id, role=TeamRole.MEMBER)

        response = await client.post(
            f"/api/projects/{test_project.id}/rituals",
            headers=auth_headers2,
            json={
                "name": "unauthorized-ritual",
                "prompt": "Should fail",
            },
        )
        assert response.status_code == 403
        assert "Only admins" in response.json()["detail"]

    async def test_create_ritual_api_project_not_found(self, client, auth_headers):
        """Test creating ritual for non-existent project."""
        response = await client.post(
            "/api/projects/00000000-0000-0000-0000-000000000000/rituals",
            headers=auth_headers,
            json={
                "name": "test-ritual",
                "prompt": "Test",
            },
        )
        assert response.status_code == 404
        assert "Project not found" in response.json()["detail"]

    async def test_create_ritual_api_duplicate_name(self, client, auth_headers, test_project):
        """Test that duplicate ritual names are rejected via API."""
        # Create first ritual
        response = await client.post(
            f"/api/projects/{test_project.id}/rituals",
            headers=auth_headers,
            json={"name": "dup-ritual", "prompt": "Test"},
        )
        assert response.status_code == 201

        # Try to create another with the same name
        response = await client.post(
            f"/api/projects/{test_project.id}/rituals",
            headers=auth_headers,
            json={"name": "dup-ritual", "prompt": "Test 2"},
        )
        assert response.status_code == 400
        assert "already exists" in response.json()["detail"]

    async def test_list_rituals_api(self, client, auth_headers, test_project, db):
        """Test listing rituals via API."""
        # Create some rituals directly
        ritual1 = await OxydeRitual.objects.create(project_id=test_project.id, name="ritual-1", prompt="Prompt 1")
        ritual2 = await OxydeRitual.objects.create(project_id=test_project.id, name="ritual-2", prompt="Prompt 2")

        response = await client.get(
            f"/api/projects/{test_project.id}/rituals",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert len(data) == 2
        names = [r["name"] for r in data]
        assert "ritual-1" in names
        assert "ritual-2" in names

    async def test_list_rituals_api_project_not_found(self, client, auth_headers):
        """Test listing rituals for non-existent project."""
        response = await client.get(
            "/api/projects/00000000-0000-0000-0000-000000000000/rituals",
            headers=auth_headers,
        )
        assert response.status_code == 404

    async def test_list_rituals_api_not_team_member(self, client, auth_headers2, test_project):
        """Test that non-team members cannot list rituals."""
        response = await client.get(
            f"/api/projects/{test_project.id}/rituals",
            headers=auth_headers2,
        )
        assert response.status_code == 404

    async def test_get_ritual_api(self, client, auth_headers, test_project, db):
        """Test getting a single ritual via API."""
        ritual = await OxydeRitual.objects.create(project_id=test_project.id, name="get-ritual", prompt="Get test")

        response = await client.get(
            f"/api/rituals/{ritual.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "get-ritual"
        assert data["id"] == ritual.id

    async def test_get_ritual_api_not_found(self, client, auth_headers, test_project):
        """Test getting a non-existent ritual."""
        response = await client.get(
            "/api/rituals/00000000-0000-0000-0000-000000000000",
            headers=auth_headers,
        )
        assert response.status_code == 404

    async def test_update_ritual_api(self, client, auth_headers, test_project, db):
        """Test updating a ritual via API."""
        ritual = await OxydeRitual.objects.create(project_id=test_project.id, name="update-ritual", prompt="Original")

        response = await client.patch(
            f"/api/rituals/{ritual.id}",
            headers=auth_headers,
            json={"prompt": "Updated prompt", "approval_mode": "review"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["prompt"] == "Updated prompt"
        assert data["approval_mode"] == "review"

    async def test_update_ritual_api_not_admin(self, client, auth_headers2, test_project, test_user2, db, test_team):
        """Test that non-admins cannot update rituals."""
        from app.oxyde_models.team import OxydeTeamMember
        from app.enums import TeamRole

        member = await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id, role=TeamRole.MEMBER)

        ritual = await OxydeRitual.objects.create(project_id=test_project.id, name="no-update", prompt="No")

        response = await client.patch(
            f"/api/rituals/{ritual.id}",
            headers=auth_headers2,
            json={"prompt": "Hacked"},
        )
        assert response.status_code == 403

    async def test_delete_ritual_api(self, client, auth_headers, test_project, db):
        """Test deleting a ritual via API."""
        ritual = await OxydeRitual.objects.create(project_id=test_project.id, name="delete-ritual", prompt="Delete me")

        response = await client.delete(
            f"/api/rituals/{ritual.id}",
            headers=auth_headers,
        )
        assert response.status_code == 204

        # Verify it's gone
        response = await client.get(
            f"/api/rituals/{ritual.id}",
            headers=auth_headers,
        )
        assert response.status_code == 404

    async def test_delete_ritual_api_not_admin(self, client, auth_headers2, test_project, test_user2, db, test_team):
        """Test that non-admins cannot delete rituals."""
        from app.oxyde_models.team import OxydeTeamMember
        from app.enums import TeamRole

        member = await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id, role=TeamRole.MEMBER)

        ritual = await OxydeRitual.objects.create(project_id=test_project.id, name="no-delete", prompt="No")

        response = await client.delete(
            f"/api/rituals/{ritual.id}",
            headers=auth_headers2,
        )
        assert response.status_code == 403


@pytest.mark.asyncio
class TestLimboStatusAPI:
    """Tests for limbo status API endpoint."""

    async def test_get_limbo_status_not_in_limbo(self, client, auth_headers, test_project):
        """Test getting limbo status when not in limbo."""
        response = await client.get(
            f"/api/rituals/limbo?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert data["in_limbo"] is False
        assert data["sprint_id"] is None
        assert data["pending_rituals"] == []

    async def test_get_limbo_status_in_limbo(self, client, auth_headers, test_project, db):
        """Test getting limbo status when in limbo."""
        # Create a ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="limbo-ritual",
            prompt="Limbo test",
            trigger=RitualTrigger.EVERY_SPRINT,
        )

        # Create sprint in limbo state
        limbo_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Sprint 1",
            status=SprintStatus.COMPLETED,
            limbo=True,
        )

        response = await client.get(
            f"/api/rituals/limbo?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert data["in_limbo"] is True
        assert data["sprint_id"] == limbo_sprint.id
        assert len(data["pending_rituals"]) == 1
        assert data["pending_rituals"][0]["name"] == "limbo-ritual"

    async def test_get_limbo_status_self_heals_stuck_sprint(
        self, client, auth_headers, test_project, db
    ):
        """CHT-1278 recovery at the API surface: a sprint stuck in
        limbo=True with zero pending sprint rituals must resolve on the
        very first GET /rituals/limbo -- the response reports
        in_limbo=false AND the underlying sprint actually completes and
        rotates (not just a cosmetic answer).
        """
        # Only a ticket-scoped ritual: never pending for a sprint.
        await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="ticket-only",
            prompt="Ticket ritual",
            trigger=RitualTrigger.TICKET_CLOSE,
        )
        stuck_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Stuck Sprint",
            status=SprintStatus.ACTIVE,
            limbo=True,
        )
        next_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Next Sprint",
            status=SprintStatus.PLANNED,
        )

        response = await client.get(
            f"/api/rituals/limbo?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert data["in_limbo"] is False
        assert data["sprint_id"] is None
        assert data["pending_rituals"] == []

        stuck_sprint = await OxydeSprint.objects.get(id=stuck_sprint.id)
        assert stuck_sprint.limbo is False
        assert stuck_sprint.status == SprintStatus.COMPLETED
        next_sprint = await OxydeSprint.objects.get(id=next_sprint.id)
        assert next_sprint.status == SprintStatus.ACTIVE

    @pytest.mark.parametrize("target", ["in_progress", "done", "canceled"])
    async def test_a_claim_or_close_heals_a_limbo_with_nothing_pending(
        self, client, auth_headers, test_project, db, target,
    ):
        """CHT-2196: a claim or close met a limbo with zero pending sprint
        rituals and was refused with an empty ritual list until something
        read the limbo status. It now heals the limbo the same way and goes
        through, and the sprint rotates."""
        stuck_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id, name="Stuck Sprint", status=SprintStatus.ACTIVE, limbo=True,
        )
        next_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id, name="Next Sprint", status=SprintStatus.PLANNED,
        )
        created = await client.post(
            f"/api/projects/{test_project.id}/issues", headers=auth_headers, json={"title": "work"},
        )
        assert created.status_code == 201, created.text

        r = await client.patch(
            f"/api/issues/{created.json()['id']}", headers=auth_headers, json={"status": target},
        )
        assert r.status_code == 200, r.text
        assert r.json()["status"] == target
        stuck_sprint = await OxydeSprint.objects.get(id=stuck_sprint.id)
        assert (stuck_sprint.limbo, stuck_sprint.status) == (False, SprintStatus.COMPLETED)
        next_sprint = await OxydeSprint.objects.get(id=next_sprint.id)
        assert next_sprint.status == SprintStatus.ACTIVE
        # A close charges the sprint active when it closes: the new one.
        expected = 1 if target == "done" else 0
        assert (next_sprint.points_spent, stuck_sprint.points_spent) == (expected, 0)

    async def test_a_create_as_done_heals_a_limbo_with_nothing_pending(
        self, client, auth_headers, test_project, db,
    ):
        """The create path checks limbo too (CHT-2196 review M3)."""
        stuck = await OxydeSprint.objects.create(
            project_id=test_project.id, name="Stuck", status=SprintStatus.ACTIVE, limbo=True,
        )
        nxt = await OxydeSprint.objects.create(
            project_id=test_project.id, name="Next", status=SprintStatus.PLANNED,
        )
        r = await client.post(
            f"/api/projects/{test_project.id}/issues", headers=auth_headers,
            json={"title": "already done", "status": "done"},
        )
        assert r.status_code == 201, r.text
        nxt = await OxydeSprint.objects.get(id=nxt.id)
        assert (nxt.status, nxt.points_spent) == (SprintStatus.ACTIVE, 1)
        stuck = await OxydeSprint.objects.get(id=stuck.id)
        assert stuck.status == SprintStatus.COMPLETED

    async def test_a_failed_heal_says_to_retry_not_to_attest(
        self, client, auth_headers, test_project, db, monkeypatch,
    ):
        """CHT-2196 review I1: if clearing the limbo fails, the refusal
        says so and points to retry / force-clear, instead of asking to
        complete rituals that don't exist."""

        async def boom(sprint_id):
            raise RuntimeError("database is locked")

        await OxydeSprint.objects.create(
            project_id=test_project.id, name="Stuck", status=SprintStatus.ACTIVE, limbo=True,
        )
        created = await client.post(
            f"/api/projects/{test_project.id}/issues", headers=auth_headers, json={"title": "work"},
        )
        monkeypatch.setattr(sprint_rotation, "finish_limbo_if_done", boom)
        r = await client.patch(
            f"/api/issues/{created.json()['id']}", headers=auth_headers, json={"status": "in_progress"},
        )
        assert r.status_code == 409, r.text
        body = r.json()
        detail = body.get("detail", body)
        assert detail["error_code"] == "sprint_in_limbo"
        assert detail["pending_rituals"] == []
        assert "clearing the limbo failed" in detail["message"]
        assert "force-clear" in detail["message"]
        assert detail["heal_failed"] is True

    async def test_a_heal_that_lost_the_race_lets_the_claim_through(
        self, client, auth_headers, test_project, db, monkeypatch,
    ):
        """CHT-2196 review I2: another request rotated the sprint, and this
        request's own heal then failed. The limbo is gone, so the claim
        goes through rather than being refused on a stale read."""

        real = sprint_rotation.finish_limbo_if_done

        async def rotated_then_failed(sprint_id):
            await real(sprint_id)
            raise RuntimeError("database is locked")

        await OxydeSprint.objects.create(
            project_id=test_project.id, name="Stuck", status=SprintStatus.ACTIVE, limbo=True,
        )
        await OxydeSprint.objects.create(
            project_id=test_project.id, name="Next", status=SprintStatus.PLANNED,
        )
        created = await client.post(
            f"/api/projects/{test_project.id}/issues", headers=auth_headers, json={"title": "work"},
        )
        monkeypatch.setattr(sprint_rotation, "finish_limbo_if_done", rotated_then_failed)
        r = await client.patch(
            f"/api/issues/{created.json()['id']}", headers=auth_headers, json={"status": "in_progress"},
        )
        assert r.status_code == 200, r.text

    async def test_a_limbo_with_a_pending_ritual_still_refuses_and_names_it(
        self, client, auth_headers, test_project, db,
    ):
        """The refusal still stands while a sprint ritual is pending, and
        names it (CHT-2196)."""
        await OxydeRitual.objects.create(
            project_id=test_project.id, name="retro", prompt="Hold a retro",
            trigger=RitualTrigger.EVERY_SPRINT,
        )
        await OxydeSprint.objects.create(
            project_id=test_project.id, name="Stuck Sprint", status=SprintStatus.ACTIVE, limbo=True,
        )
        created = await client.post(
            f"/api/projects/{test_project.id}/issues", headers=auth_headers, json={"title": "work"},
        )
        r = await client.patch(
            f"/api/issues/{created.json()['id']}", headers=auth_headers, json={"status": "in_progress"},
        )
        assert r.status_code == 409, r.text
        assert "sprint_in_limbo" in r.text and "retro" in r.text
        stuck = await OxydeSprint.objects.filter(project_id=test_project.id, limbo=True).first()
        assert stuck is not None and stuck.status == SprintStatus.ACTIVE

    async def test_get_limbo_status_project_not_found(self, client, auth_headers):
        """Test getting limbo status for non-existent project."""
        response = await client.get(
            "/api/rituals/limbo?project_id=00000000-0000-0000-0000-000000000008",
            headers=auth_headers,
        )
        assert response.status_code == 404

    async def test_get_limbo_status_not_team_member(self, client, auth_headers2, test_project):
        """Test that non-team members cannot get limbo status."""
        response = await client.get(
            f"/api/rituals/limbo?project_id={test_project.id}",
            headers=auth_headers2,
        )
        assert response.status_code == 404


@pytest.mark.asyncio
class TestSprintRitualAttestationAPI:
    """Tests for sprint ritual attestation API endpoints."""

    async def test_attest_ritual_api(self, client, auth_headers, test_project, db):
        """Test attesting to a ritual via API."""
        # Setup: ritual and limbo state
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="attest-ritual",
            prompt="Test attestation",
            trigger=RitualTrigger.EVERY_SPRINT,
            approval_mode=ApprovalMode.AUTO,
        )

        limbo_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Sprint 1",
            status=SprintStatus.COMPLETED,
            limbo=True,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/attest?project_id={test_project.id}",
            headers=auth_headers,
            json={"note": "Tests passed"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["note"] == "Tests passed"
        assert data["approved_at"] is not None  # AUTO mode approves immediately

    async def test_attest_ritual_api_project_id_omitted(self, client, auth_headers, test_project, db):
        """CHT-1223: project_id is now optional -- derived from the ritual.

        Cheapest additive fix for the query-vs-path scoping-ID
        inconsistency: the value is redundant with the ritual's own
        project_id (validated against it immediately after), so it's
        safe to omit. Existing ?project_id= callers are covered by
        test_attest_ritual_api above.
        """
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="attest-ritual-noqs",
            prompt="Test attestation",
            trigger=RitualTrigger.EVERY_SPRINT,
            approval_mode=ApprovalMode.AUTO,
        )

        await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Sprint 1",
            status=SprintStatus.COMPLETED,
            limbo=True,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/attest",
            headers=auth_headers,
            json={"note": "Tests passed"},
        )
        assert response.status_code == 200
        assert response.json()["note"] == "Tests passed"

    async def test_attest_ritual_api_not_in_limbo(self, client, auth_headers, test_project, db):
        """Test that attestation fails when not in limbo.

        CHT-1276: pre-close attestation is intentionally rejected, but the
        error must tell the caller what to do instead (close the sprint
        first) rather than just stating the precondition failed.
        """
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="no-limbo-ritual",
            prompt="No limbo",
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/attest?project_id={test_project.id}",
            headers=auth_headers,
            json={"note": "Should fail"},
        )
        assert response.status_code == 400
        detail = response.json()["detail"]
        assert "not in limbo" in detail
        assert "sprint close" in detail

    @pytest.mark.asks_by_hand("its rows are written by hand")
    async def test_attest_ritual_api_gate_mode_rejected(self, client, auth_headers, test_project, db):
        """Test that GATE mode rituals cannot be attested via attest endpoint."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-ritual",
            prompt="Gate mode",
            approval_mode=ApprovalMode.GATE,
        )

        limbo_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Sprint 1",
            status=SprintStatus.COMPLETED,
            limbo=True,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/attest?project_id={test_project.id}",
            headers=auth_headers,
            json={"note": "Should fail"},
        )
        assert response.status_code == 403
        assert "gate mode" in response.json()["detail"].lower()

    async def test_attest_ritual_api_note_required(self, client, auth_headers, test_project, db):
        """Test that note is required when ritual has note_required=True."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="note-required",
            prompt="Provide details",
            note_required=True,
        )

        limbo_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Sprint 1",
            status=SprintStatus.COMPLETED,
            limbo=True,
        )

        # Try without note
        response = await client.post(
            f"/api/rituals/{ritual.id}/attest?project_id={test_project.id}",
            headers=auth_headers,
            json={},
        )
        assert response.status_code == 400
        assert "requires a note" in response.json()["detail"]

    async def test_approve_attestation_api(self, client, auth_headers, test_project, db, test_user):
        """Test approving an attestation via API."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="review-ritual",
            prompt="Needs review",
            approval_mode=ApprovalMode.REVIEW,
        )

        limbo_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Sprint 1",
            status=SprintStatus.COMPLETED,
            limbo=True,
        )

        # First attest
        attestation = await OxydeRitualAttestation.objects.create(
            ritual_id=ritual.id,
            sprint_id=limbo_sprint.id,
            attested_by=test_user.id,
            note="Pending approval",
        )

        # Now approve
        response = await client.post(
            f"/api/rituals/{ritual.id}/approve?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert data["approved_at"] is not None

    async def test_approve_attestation_api_non_review_mode_is_400(
        self, client, auth_headers, test_project, db, test_user
    ):
        """Approving a non-REVIEW attestation must be a 400 from the
        service ValueError, not an unhandled 500. Same wrap the
        GATE-complete endpoints use."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="auto-ritual-approve",
            prompt="Auto",
            approval_mode=ApprovalMode.AUTO,
        )
        # CHT-1278: check_limbo self-heals a limbo with zero pending
        # rituals, so this needs a genuinely-pending sprint ritual to
        # keep the sprint in limbo long enough to reach the
        # non-REVIEW-mode validation this test targets.
        await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-keeper-ritual",
            prompt="Keeps the sprint in limbo",
        )
        limbo_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Sprint 1",
            status=SprintStatus.COMPLETED,
            limbo=True,
        )
        await OxydeRitualAttestation.objects.create(
            ritual_id=ritual.id,
            sprint_id=limbo_sprint.id,
            attested_by=test_user.id,
            note="auto-attested",
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/approve?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 400
        assert "REVIEW" in response.json()["detail"]

    async def test_approve_attestation_api_not_in_limbo(self, client, auth_headers, test_project, db):
        """Test that approval fails when not in limbo."""
        ritual = await OxydeRitual.objects.create(project_id=test_project.id, name="no-limbo", prompt="No")

        response = await client.post(
            f"/api/rituals/{ritual.id}/approve?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 400
        assert "not in limbo" in response.json()["detail"]

    async def test_complete_gate_ritual_api(self, client, auth_headers, test_project, db):
        """Test completing a GATE ritual via API."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-complete",
            prompt="Human only",
            approval_mode=ApprovalMode.GATE,
        )

        limbo_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Sprint 1",
            status=SprintStatus.COMPLETED,
            limbo=True,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/complete?project_id={test_project.id}",
            headers=auth_headers,
            json={"note": "Human completed"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["approved_at"] is not None

    async def test_complete_gate_ritual_api_not_gate_mode(self, client, auth_headers, test_project, db):
        """Test that complete endpoint rejects non-GATE rituals."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="not-gate",
            prompt="Auto mode",
            approval_mode=ApprovalMode.AUTO,
        )

        limbo_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Sprint 1",
            status=SprintStatus.COMPLETED,
            limbo=True,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/complete?project_id={test_project.id}",
            headers=auth_headers,
            json={"note": "Should fail"},
        )
        assert response.status_code == 400
        assert "not a GATE mode ritual" in response.json()["detail"]


@pytest.mark.asyncio
class TestTicketRitualAPI:
    """Tests for ticket-level ritual API endpoints."""

    async def test_get_pending_ticket_rituals_api(self, client, auth_headers, test_project, test_issue, db):
        """Test getting pending ticket rituals via API."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="ticket-ritual",
            prompt="Ticket ritual",
            trigger=RitualTrigger.TICKET_CLOSE,
        )

        response = await client.get(
            f"/api/rituals/issue/{test_issue.id}/pending",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert data["issue_id"] == test_issue.id
        assert len(data["pending_rituals"]) == 1
        assert data["pending_rituals"][0]["name"] == "ticket-ritual"

    async def test_get_pending_ticket_rituals_api_issue_not_found(self, client, auth_headers, test_project):
        """Test getting pending rituals for non-existent issue."""
        response = await client.get(
            "/api/rituals/issue/00000000-0000-0000-0000-000000000003/pending",
            headers=auth_headers,
        )
        assert response.status_code == 404
        assert "Issue not found" in response.json()["detail"]

    async def test_attest_ritual_for_issue_api(self, client, auth_headers, test_project, test_issue, db):
        """Test attesting to a ticket ritual via API."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="attest-ticket",
            prompt="Attest test",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.AUTO,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/attest-issue/{test_issue.id}",
            headers=auth_headers,
            json={"note": "Ticket attested"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["approved_at"] is not None  # AUTO mode

    async def test_attest_ritual_for_issue_api_gate_mode_rejected(self, client, auth_headers, test_project, test_issue, db):
        """Test that GATE mode ticket rituals cannot be attested."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-ticket",
            prompt="Gate mode",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/attest-issue/{test_issue.id}",
            headers=auth_headers,
            json={"note": "Should fail"},
        )
        assert response.status_code == 403
        assert "gate mode" in response.json()["detail"].lower()

    async def test_attest_ritual_for_issue_api_wrong_trigger(self, client, auth_headers, test_project, test_issue, db):
        """Test that sprint rituals cannot be attested for issues."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="sprint-ritual",
            prompt="Sprint only",
            trigger=RitualTrigger.EVERY_SPRINT,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/attest-issue/{test_issue.id}",
            headers=auth_headers,
            json={"note": "Should fail"},
        )
        assert response.status_code == 400
        assert "not a ticket-level ritual" in response.json()["detail"]

    async def test_complete_gate_ritual_for_issue_api(self, client, auth_headers, test_project, test_issue, db):
        """Test completing a GATE ticket ritual via API."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-ticket-complete",
            prompt="Human only",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/complete-issue/{test_issue.id}",
            headers=auth_headers,
            json={"note": "Human completed"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["approved_at"] is not None

    async def test_approve_issue_attestation_api(self, client, auth_headers, test_project, test_issue, test_user, db):
        """Test approving a ticket attestation via API."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="review-ticket",
            prompt="Needs review",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.REVIEW,
        )

        # Create pending attestation using issue_id field
        attestation = await OxydeRitualAttestation.objects.create(
            ritual_id=ritual.id,
            issue_id=test_issue.id,
            attested_by=test_user.id,
            note="Pending",
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/approve-issue/{test_issue.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert data["approved_at"] is not None


@pytest.mark.asyncio
class TestForceClearLimboAPI:
    """Tests for force-clear limbo API endpoint."""

    async def test_force_clear_limbo_api(self, client, auth_headers, test_project, db):
        """Test force-clearing limbo via API."""
        # Setup limbo state
        ritual = await OxydeRitual.objects.create(project_id=test_project.id, name="limbo-ritual", prompt="Limbo")
        limbo_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Sprint 1",
            status=SprintStatus.COMPLETED,
            limbo=True,
        )

        response = await client.post(
            f"/api/rituals/force-clear-limbo?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert "cleared" in data["message"].lower()

    async def test_force_clear_limbo_api_not_in_limbo(self, client, auth_headers, test_project):
        """Test that force-clear fails when not in limbo."""
        response = await client.post(
            f"/api/rituals/force-clear-limbo?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 400
        assert "not in limbo" in response.json()["detail"]

    async def test_force_clear_limbo_api_not_admin(self, client, auth_headers2, test_project, test_user2, db, test_team):
        """Test that non-admins cannot force-clear limbo."""
        from app.oxyde_models.team import OxydeTeamMember
        from app.enums import TeamRole

        member = await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id, role=TeamRole.MEMBER)

        ritual = await OxydeRitual.objects.create(project_id=test_project.id, name="limbo", prompt="Limbo")
        limbo_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Sprint 1",
            status=SprintStatus.COMPLETED,
            limbo=True,
        )

        response = await client.post(
            f"/api/rituals/force-clear-limbo?project_id={test_project.id}",
            headers=auth_headers2,
        )
        assert response.status_code == 403


@pytest.mark.asyncio
class TestPendingGatesAPI:
    """Tests for pending gates API endpoint."""

    @pytest.mark.asks_by_hand("its rows are written by hand")
    async def test_get_issues_with_pending_gates_api(self, client, auth_headers, test_project, test_issue, db, test_user):
        """Test getting issues with pending GATE rituals via API."""
        from app.oxyde_models.issue import OxydeTicketLimbo
        from app.enums import LimboType

        # Create a GATE ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-ritual",
            prompt="Human approval needed",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        # Create limbo for the issue
        limbo = await OxydeTicketLimbo.objects.create(
            issue_id=test_issue.id,
            limbo_type=LimboType.CLOSE.name,
            requested_by_id=test_user.id,
        )
        await OxydeTicketLimboBlocker.objects.create(limbo_id=limbo.id, ritual_id=ritual.id)

        response = await client.get(
            f"/api/rituals/pending-gates?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert len(data) >= 1
        issue_ids = [item["issue_id"] for item in data]
        assert test_issue.id in issue_ids

    async def test_get_issues_with_pending_gates_api_empty(self, client, auth_headers, test_project):
        """Test getting pending gates when none exist."""
        response = await client.get(
            f"/api/rituals/pending-gates?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert data == []


@pytest.mark.asyncio
class TestRitualGroupsAPI:
    """Tests for ritual groups API endpoints."""

    async def test_group_responses_report_their_triggers(self, client, auth_headers, test_project, db):
        """Every group route carries `triggers`: one entry is the invariant,
        two is a legacy mixed group to split (CHT-1403)."""
        from app.oxyde_models.ritual import OxydeRitual, OxydeRitualGroup
        from app.enums import SelectionMode

        clean = await OxydeRitualGroup.objects.create(
            project_id=test_project.id, name="clean", selection_mode=SelectionMode.ROUND_ROBIN,
        )
        mixed = await OxydeRitualGroup.objects.create(
            project_id=test_project.id, name="mixed", selection_mode=SelectionMode.ROUND_ROBIN,
        )
        await OxydeRitual.objects.create(
            project_id=test_project.id, name="s1", prompt="p", trigger=RitualTrigger.EVERY_SPRINT, group_id=clean.id,
        )
        await OxydeRitual.objects.create(
            project_id=test_project.id, name="s2", prompt="p", trigger=RitualTrigger.EVERY_SPRINT, group_id=mixed.id,
        )
        await OxydeRitual.objects.create(
            project_id=test_project.id, name="t1", prompt="p", trigger=RitualTrigger.TICKET_CLOSE, group_id=mixed.id,
        )
        await OxydeRitual.objects.create(  # inactive members do not count
            project_id=test_project.id, name="t2", prompt="p", trigger=RitualTrigger.TICKET_CLAIM,
            group_id=clean.id, is_active=False,
        )

        response = await client.get(f"/api/rituals/groups?project_id={test_project.id}", headers=auth_headers)
        assert response.status_code == 200
        by_name = {g["name"]: g["triggers"] for g in response.json()}
        assert by_name == {"clean": ["every_sprint"], "mixed": ["every_sprint", "ticket_close"]}

        one = await client.get(f"/api/rituals/groups/{mixed.id}", headers=auth_headers)
        assert one.json()["triggers"] == ["every_sprint", "ticket_close"]

    async def test_create_ritual_group_api(self, client, auth_headers, test_project):
        """Test creating a ritual group via API."""
        response = await client.post(
            f"/api/rituals/groups?project_id={test_project.id}",
            headers=auth_headers,
            json={
                "name": "test-group",
                "description": "Test group description",
                "selection_mode": "random_one",
            },
        )
        assert response.status_code == 201
        data = response.json()
        assert data["name"] == "test-group"
        assert data["selection_mode"] == "random_one"

    async def test_create_ritual_group_api_not_admin(self, client, auth_headers2, test_project, test_user2, db, test_team):
        """Test that non-admins cannot create ritual groups."""
        from app.oxyde_models.team import OxydeTeamMember
        from app.enums import TeamRole

        member = await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id, role=TeamRole.MEMBER)

        response = await client.post(
            f"/api/rituals/groups?project_id={test_project.id}",
            headers=auth_headers2,
            json={"name": "test-group", "selection_mode": "random_one"},
        )
        assert response.status_code == 403

    async def test_list_ritual_groups_api(self, client, auth_headers, test_project, db):
        """Test listing ritual groups via API."""
        from app.oxyde_models.ritual import OxydeRitualGroup
        from app.enums import SelectionMode

        group1 = await OxydeRitualGroup.objects.create(
            project_id=test_project.id,
            name="group-1",
            selection_mode=SelectionMode.RANDOM_ONE,
        )
        group2 = await OxydeRitualGroup.objects.create(
            project_id=test_project.id,
            name="group-2",
            selection_mode=SelectionMode.ROUND_ROBIN,
        )

        response = await client.get(
            f"/api/rituals/groups?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert len(data) == 2
        names = [g["name"] for g in data]
        assert "group-1" in names
        assert "group-2" in names

    async def test_get_ritual_group_api(self, client, auth_headers, test_project, db):
        """Test getting a single ritual group via API."""
        from app.oxyde_models.ritual import OxydeRitualGroup
        from app.enums import SelectionMode

        group = await OxydeRitualGroup.objects.create(
            project_id=test_project.id,
            name="get-group",
            selection_mode=SelectionMode.RANDOM_ONE,
        )

        response = await client.get(
            f"/api/rituals/groups/{group.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "get-group"

    async def test_get_ritual_group_api_not_found(self, client, auth_headers):
        """Test getting a non-existent ritual group."""
        response = await client.get(
            "/api/rituals/groups/00000000-0000-0000-0000-000000000002",
            headers=auth_headers,
        )
        assert response.status_code == 404

    async def test_update_ritual_group_api(self, client, auth_headers, test_project, db):
        """Test updating a ritual group via API."""
        from app.oxyde_models.ritual import OxydeRitualGroup
        from app.enums import SelectionMode

        group = await OxydeRitualGroup.objects.create(
            project_id=test_project.id,
            name="update-group",
            selection_mode=SelectionMode.RANDOM_ONE,
        )

        response = await client.patch(
            f"/api/rituals/groups/{group.id}",
            headers=auth_headers,
            json={"name": "updated-group", "selection_mode": "round_robin"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "updated-group"
        assert data["selection_mode"] == "round_robin"

    async def test_update_ritual_group_api_not_admin(self, client, auth_headers2, test_project, test_user2, db, test_team):
        """Test that non-admins cannot update ritual groups."""
        from app.oxyde_models.team import OxydeTeamMember
        from app.enums import TeamRole
        from app.oxyde_models.ritual import OxydeRitualGroup
        from app.enums import SelectionMode

        member = await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id, role=TeamRole.MEMBER)

        group = await OxydeRitualGroup.objects.create(
            project_id=test_project.id,
            name="no-update-group",
            selection_mode=SelectionMode.RANDOM_ONE,
        )

        response = await client.patch(
            f"/api/rituals/groups/{group.id}",
            headers=auth_headers2,
            json={"name": "hacked"},
        )
        assert response.status_code == 403

    async def test_delete_ritual_group_api(self, client, auth_headers, test_project, db):
        """Test deleting a ritual group via API."""
        from app.oxyde_models.ritual import OxydeRitualGroup
        from app.enums import SelectionMode

        group = await OxydeRitualGroup.objects.create(
            project_id=test_project.id,
            name="delete-group",
            selection_mode=SelectionMode.RANDOM_ONE,
        )

        response = await client.delete(
            f"/api/rituals/groups/{group.id}",
            headers=auth_headers,
        )
        assert response.status_code == 204

        # Verify it's gone
        response = await client.get(
            f"/api/rituals/groups/{group.id}",
            headers=auth_headers,
        )
        assert response.status_code == 404

    async def test_delete_ritual_group_api_not_admin(self, client, auth_headers2, test_project, test_user2, db, test_team):
        """Test that non-admins cannot delete ritual groups."""
        from app.oxyde_models.team import OxydeTeamMember
        from app.enums import TeamRole
        from app.oxyde_models.ritual import OxydeRitualGroup
        from app.enums import SelectionMode

        member = await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id, role=TeamRole.MEMBER)

        group = await OxydeRitualGroup.objects.create(
            project_id=test_project.id,
            name="no-delete-group",
            selection_mode=SelectionMode.RANDOM_ONE,
        )

        response = await client.delete(
            f"/api/rituals/groups/{group.id}",
            headers=auth_headers2,
        )
        assert response.status_code == 403

    async def test_list_ritual_groups_api_project_not_found(self, client, auth_headers):
        """Test listing ritual groups for non-existent project."""
        response = await client.get(
            "/api/rituals/groups?project_id=00000000-0000-0000-0000-000000000008",
            headers=auth_headers,
        )
        assert response.status_code == 404

    async def test_list_ritual_groups_api_not_member(self, client, auth_headers2, test_project):
        """Test listing ritual groups when not a team member."""
        response = await client.get(
            f"/api/rituals/groups?project_id={test_project.id}",
            headers=auth_headers2,
        )
        assert response.status_code == 404

    async def test_create_ritual_group_api_project_not_found(self, client, auth_headers):
        """Test creating ritual group for non-existent project."""
        response = await client.post(
            "/api/rituals/groups?project_id=00000000-0000-0000-0000-000000000008",
            headers=auth_headers,
            json={"name": "test-group", "selection_mode": "random_one"},
        )
        assert response.status_code == 404

    async def test_get_ritual_group_api_not_member(self, client, auth_headers2, test_project, db):
        """Test getting ritual group when not a team member."""
        from app.oxyde_models.ritual import OxydeRitualGroup
        from app.enums import SelectionMode

        group = await OxydeRitualGroup.objects.create(
            project_id=test_project.id,
            name="private-group",
            selection_mode=SelectionMode.RANDOM_ONE,
        )

        response = await client.get(
            f"/api/rituals/groups/{group.id}",
            headers=auth_headers2,
        )
        assert response.status_code == 404


# ============================================================================
# Additional Edge Case Tests for API Endpoints
# ============================================================================


@pytest.mark.asyncio
class TestRitualAPIEdgeCases:
    """Additional edge case tests for ritual API endpoints."""

    async def test_get_ritual_api_not_team_member(self, client, auth_headers2, test_project, db):
        """Test getting ritual when not a team member."""
        ritual = await OxydeRitual.objects.create(project_id=test_project.id, name="private-ritual", prompt="Private")

        response = await client.get(
            f"/api/rituals/{ritual.id}",
            headers=auth_headers2,
        )
        assert response.status_code == 404
        assert response.json()["detail"] == "Ritual not found"

    async def test_update_ritual_api_not_found(self, client, auth_headers):
        """Test updating non-existent ritual."""
        response = await client.patch(
            "/api/rituals/00000000-0000-0000-0000-000000000000",
            headers=auth_headers,
            json={"prompt": "Updated"},
        )
        assert response.status_code == 404

    async def test_delete_ritual_api_not_found(self, client, auth_headers):
        """Test deleting non-existent ritual."""
        response = await client.delete(
            "/api/rituals/00000000-0000-0000-0000-000000000000",
            headers=auth_headers,
        )
        assert response.status_code == 404

    async def test_attest_ritual_api_ritual_not_found(self, client, auth_headers, test_project):
        """Test attesting to non-existent ritual."""
        response = await client.post(
            f"/api/rituals/00000000-0000-0000-0000-000000000000/attest?project_id={test_project.id}",
            headers=auth_headers,
            json={"note": "Test"},
        )
        assert response.status_code == 404

    async def test_attest_ritual_api_project_not_found(self, client, auth_headers, test_project, db):
        """Test attesting to ritual with non-existent project."""
        ritual = await OxydeRitual.objects.create(project_id=test_project.id, name="test", prompt="Test")

        response = await client.post(
            f"/api/rituals/{ritual.id}/attest?project_id=00000000-0000-0000-0000-000000000008",
            headers=auth_headers,
            json={"note": "Test"},
        )
        assert response.status_code == 404

    async def test_attest_ritual_api_not_team_member(self, client, auth_headers2, test_project, db):
        """Test attesting when not a team member."""
        ritual = await OxydeRitual.objects.create(project_id=test_project.id, name="test", prompt="Test")
        limbo_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Sprint 1",
            status=SprintStatus.COMPLETED,
            limbo=True,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/attest?project_id={test_project.id}",
            headers=auth_headers2,
            json={"note": "Test"},
        )
        assert response.status_code == 404

    async def test_attest_ritual_api_wrong_project(self, client, auth_headers, test_project, db, test_team):
        """Test attesting when ritual belongs to different project."""
        from app.oxyde_models.project import OxydeProject

        # Create another project
        other_project = await OxydeProject.objects.create(
            team_id=test_team.id,
            name="Other Project",
            key="OTH",
        )

        # Ritual belongs to other_project
        ritual = await OxydeRitual.objects.create(project_id=other_project.id, name="test", prompt="Test")
        # CHT-1278: check_limbo self-heals a limbo with zero pending
        # rituals, so test_project needs a genuinely-pending sprint
        # ritual of its own to stay in limbo for this request.
        await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-keeper-ritual",
            prompt="Keeps the sprint in limbo",
        )
        # But limbo is in test_project
        limbo_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Sprint 1",
            status=SprintStatus.COMPLETED,
            limbo=True,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/attest?project_id={test_project.id}",
            headers=auth_headers,
            json={"note": "Test"},
        )
        assert response.status_code == 400
        assert "does not belong to this project" in response.json()["detail"]

    async def test_approve_attestation_api_ritual_not_found(self, client, auth_headers, test_project):
        """Test approving attestation for non-existent ritual."""
        response = await client.post(
            f"/api/rituals/00000000-0000-0000-0000-000000000000/approve?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 404

    async def test_approve_attestation_api_project_not_found(self, client, auth_headers, test_project, db):
        """Test approving attestation with non-existent project."""
        ritual = await OxydeRitual.objects.create(project_id=test_project.id, name="test", prompt="Test")

        response = await client.post(
            f"/api/rituals/{ritual.id}/approve?project_id=00000000-0000-0000-0000-000000000008",
            headers=auth_headers,
        )
        assert response.status_code == 404

    async def test_approve_attestation_api_not_admin(self, client, auth_headers2, test_project, test_user2, db, test_team):
        """Test that non-admins cannot approve attestations."""
        from app.oxyde_models.team import OxydeTeamMember
        from app.enums import TeamRole

        member = await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id, role=TeamRole.MEMBER)

        ritual = await OxydeRitual.objects.create(project_id=test_project.id, name="test", prompt="Test", approval_mode=ApprovalMode.REVIEW)
        limbo_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Sprint 1",
            status=SprintStatus.COMPLETED,
            limbo=True,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/approve?project_id={test_project.id}",
            headers=auth_headers2,
        )
        assert response.status_code == 403
        assert "Only admins" in response.json()["detail"]

    async def test_approve_attestation_api_no_attestation(self, client, auth_headers, test_project, db):
        """Test approving when no attestation exists."""
        ritual = await OxydeRitual.objects.create(project_id=test_project.id, name="test", prompt="Test", approval_mode=ApprovalMode.REVIEW)
        limbo_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Sprint 1",
            status=SprintStatus.COMPLETED,
            limbo=True,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/approve?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 404
        assert "No attestation found" in response.json()["detail"]

    async def test_approve_attestation_api_already_approved(self, client, auth_headers, test_project, test_user, db):
        """Test approving attestation that's already approved."""
        from datetime import datetime

        ritual = await OxydeRitual.objects.create(project_id=test_project.id, name="test", prompt="Test", approval_mode=ApprovalMode.REVIEW)
        # CHT-1278: check_limbo self-heals a limbo with zero pending
        # rituals -- an already-approved attestation doesn't count as
        # pending, so add a genuinely-pending ritual to keep the sprint
        # in limbo long enough to reach the already-approved check.
        await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-keeper-ritual",
            prompt="Keeps the sprint in limbo",
        )
        limbo_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Sprint 1",
            status=SprintStatus.COMPLETED,
            limbo=True,
        )

        # Create already-approved attestation
        attestation = await OxydeRitualAttestation.objects.create(
            ritual_id=ritual.id,
            sprint_id=limbo_sprint.id,
            attested_by=test_user.id,
            note="Already approved",
            approved_at=datetime.now(),
            approved_by=test_user.id,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/approve?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 400
        assert "already approved" in response.json()["detail"]

    async def test_complete_gate_ritual_api_ritual_not_found(self, client, auth_headers, test_project):
        """Test completing non-existent GATE ritual."""
        response = await client.post(
            f"/api/rituals/00000000-0000-0000-0000-000000000000/complete?project_id={test_project.id}",
            headers=auth_headers,
            json={"note": "Test"},
        )
        assert response.status_code == 404

    async def test_complete_gate_ritual_api_project_not_found(self, client, auth_headers, test_project, db):
        """Test completing GATE ritual with non-existent project."""
        ritual = await OxydeRitual.objects.create(project_id=test_project.id, name="test", prompt="Test", approval_mode=ApprovalMode.GATE)

        response = await client.post(
            f"/api/rituals/{ritual.id}/complete?project_id=00000000-0000-0000-0000-000000000008",
            headers=auth_headers,
            json={"note": "Test"},
        )
        assert response.status_code == 404

    @pytest.mark.asks_by_hand("its rows are written by hand")
    async def test_complete_gate_ritual_api_not_admin(self, client, auth_headers2, test_project, test_user2, db, test_team):
        """Test that non-admins cannot complete GATE rituals."""
        from app.oxyde_models.team import OxydeTeamMember
        from app.enums import TeamRole

        member = await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id, role=TeamRole.MEMBER)

        ritual = await OxydeRitual.objects.create(project_id=test_project.id, name="test", prompt="Test", approval_mode=ApprovalMode.GATE)
        limbo_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Sprint 1",
            status=SprintStatus.COMPLETED,
            limbo=True,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/complete?project_id={test_project.id}",
            headers=auth_headers2,
            json={"note": "Test"},
        )
        assert response.status_code == 403
        assert "Only admins" in response.json()["detail"]

    async def test_complete_gate_ritual_api_not_in_limbo(self, client, auth_headers, test_project, db):
        """Test completing GATE ritual when not in limbo."""
        ritual = await OxydeRitual.objects.create(project_id=test_project.id, name="test", prompt="Test", approval_mode=ApprovalMode.GATE)

        response = await client.post(
            f"/api/rituals/{ritual.id}/complete?project_id={test_project.id}",
            headers=auth_headers,
            json={"note": "Test"},
        )
        assert response.status_code == 400
        assert "not in limbo" in response.json()["detail"]

    async def test_complete_gate_ritual_api_wrong_project(self, client, auth_headers, test_project, db, test_team):
        """Test completing GATE ritual that belongs to different project."""
        from app.oxyde_models.project import OxydeProject

        other_project = await OxydeProject.objects.create(team_id=test_team.id, name="Other", key="OTH")

        ritual = await OxydeRitual.objects.create(project_id=other_project.id, name="test", prompt="Test", approval_mode=ApprovalMode.GATE)
        # CHT-1278: check_limbo self-heals a limbo with zero pending
        # rituals, so test_project needs a genuinely-pending sprint
        # ritual of its own to stay in limbo for this request.
        await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-keeper-ritual",
            prompt="Keeps the sprint in limbo",
        )
        limbo_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Sprint 1",
            status=SprintStatus.COMPLETED,
            limbo=True,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/complete?project_id={test_project.id}",
            headers=auth_headers,
            json={"note": "Test"},
        )
        assert response.status_code == 400
        assert "does not belong to this project" in response.json()["detail"]

    @pytest.mark.asks_by_hand("its rows are written by hand")
    async def test_complete_gate_ritual_api_note_required_enforced(self, client, auth_headers, test_project, db):
        """GATE complete must enforce note_required, like attest does.
        Note_required and approval_mode are orthogonal: GATE means
        'human must perform,' note_required means 'you must explain.'
        Flipped from the prior test that locked in the bypass.
        """
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="test",
            prompt="Test",
            approval_mode=ApprovalMode.GATE,
            note_required=True,
        )
        limbo_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Sprint 1",
            status=SprintStatus.COMPLETED,
            limbo=True,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/complete?project_id={test_project.id}",
            headers=auth_headers,
            json={},
        )
        assert response.status_code == 400
        assert "note" in response.json()["detail"].lower()


@pytest.mark.asyncio
class TestTicketRitualAPIEdgeCases:
    """Additional edge case tests for ticket-level ritual API endpoints."""

    async def test_get_pending_ticket_rituals_api_not_member(self, client, auth_headers2, test_issue):
        """Test getting pending ticket rituals when not a team member."""
        response = await client.get(
            f"/api/rituals/issue/{test_issue.id}/pending",
            headers=auth_headers2,
        )
        assert response.status_code == 404

    async def test_attest_ritual_for_issue_api_ritual_not_found(self, client, auth_headers, test_issue):
        """Test attesting to non-existent ticket ritual."""
        response = await client.post(
            f"/api/rituals/00000000-0000-0000-0000-000000000000/attest-issue/{test_issue.id}",
            headers=auth_headers,
            json={"note": "Test"},
        )
        assert response.status_code == 404

    async def test_attest_ritual_for_issue_api_issue_not_found(self, client, auth_headers, test_project, db):
        """Test attesting when issue doesn't exist."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="test",
            prompt="Test",
            trigger=RitualTrigger.TICKET_CLOSE,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/attest-issue/00000000-0000-0000-0000-000000000003",
            headers=auth_headers,
            json={"note": "Test"},
        )
        assert response.status_code == 404

    async def test_attest_ritual_for_issue_api_not_member(self, client, auth_headers2, test_project, test_issue, db):
        """Test attesting when not a team member."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="test",
            prompt="Test",
            trigger=RitualTrigger.TICKET_CLOSE,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/attest-issue/{test_issue.id}",
            headers=auth_headers2,
            json={"note": "Test"},
        )
        assert response.status_code == 404

    async def test_attest_ritual_for_issue_api_wrong_project(self, client, auth_headers, test_project, test_issue, db, test_team):
        """Test attesting when ritual belongs to different project."""
        from app.oxyde_models.project import OxydeProject

        other_project = await OxydeProject.objects.create(team_id=test_team.id, name="Other", key="OTH")

        ritual = await OxydeRitual.objects.create(
            project_id=other_project.id,
            name="test",
            prompt="Test",
            trigger=RitualTrigger.TICKET_CLOSE,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/attest-issue/{test_issue.id}",
            headers=auth_headers,
            json={"note": "Test"},
        )
        assert response.status_code == 400
        assert "does not belong" in response.json()["detail"]

    async def test_attest_ritual_for_issue_api_note_required(self, client, auth_headers, test_project, test_issue, db):
        """Test attesting when note is required but not provided."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="test",
            prompt="Test",
            trigger=RitualTrigger.TICKET_CLOSE,
            note_required=True,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/attest-issue/{test_issue.id}",
            headers=auth_headers,
            json={},
        )
        assert response.status_code == 400
        assert "requires a note" in response.json()["detail"]

    async def test_complete_gate_ritual_for_issue_api_ritual_not_found(self, client, auth_headers, test_issue):
        """Test completing non-existent GATE ticket ritual."""
        response = await client.post(
            f"/api/rituals/00000000-0000-0000-0000-000000000000/complete-issue/{test_issue.id}",
            headers=auth_headers,
            json={"note": "Test"},
        )
        assert response.status_code == 404

    async def test_complete_gate_ritual_for_issue_api_issue_not_found(self, client, auth_headers, test_project, db):
        """Test completing GATE ritual when issue doesn't exist."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="test",
            prompt="Test",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/complete-issue/00000000-0000-0000-0000-000000000003",
            headers=auth_headers,
            json={"note": "Test"},
        )
        assert response.status_code == 404

    async def test_complete_gate_ritual_for_issue_api_not_admin(self, client, auth_headers2, test_project, test_issue, test_user2, db, test_team):
        """Test that non-admins cannot complete GATE ticket rituals."""
        from app.oxyde_models.team import OxydeTeamMember
        from app.enums import TeamRole

        member = await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id, role=TeamRole.MEMBER)

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="test",
            prompt="Test",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/complete-issue/{test_issue.id}",
            headers=auth_headers2,
            json={"note": "Test"},
        )
        assert response.status_code == 403
        assert "Only admins" in response.json()["detail"]

    async def test_complete_gate_ritual_for_issue_api_wrong_trigger(self, client, auth_headers, test_project, test_issue, db):
        """Test completing GATE ritual with wrong trigger type."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="test",
            prompt="Test",
            trigger=RitualTrigger.EVERY_SPRINT,  # Wrong trigger
            approval_mode=ApprovalMode.GATE,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/complete-issue/{test_issue.id}",
            headers=auth_headers,
            json={"note": "Test"},
        )
        assert response.status_code == 400
        assert "not a ticket-level ritual" in response.json()["detail"]

    async def test_complete_gate_ritual_for_issue_api_wrong_project(self, client, auth_headers, test_project, test_issue, db, test_team):
        """Test completing GATE ritual that belongs to different project."""
        from app.oxyde_models.project import OxydeProject

        other_project = await OxydeProject.objects.create(team_id=test_team.id, name="Other", key="OTH")

        ritual = await OxydeRitual.objects.create(
            project_id=other_project.id,
            name="test",
            prompt="Test",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/complete-issue/{test_issue.id}",
            headers=auth_headers,
            json={"note": "Test"},
        )
        assert response.status_code == 400
        assert "does not belong" in response.json()["detail"]

    async def test_complete_gate_ritual_for_issue_api_not_gate_mode(self, client, auth_headers, test_project, test_issue, db):
        """Test completing ticket ritual that's not GATE mode."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="test",
            prompt="Test",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.AUTO,  # Not GATE
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/complete-issue/{test_issue.id}",
            headers=auth_headers,
            json={"note": "Test"},
        )
        assert response.status_code == 400
        assert "not a GATE mode ritual" in response.json()["detail"]

    async def test_complete_gate_ritual_for_issue_api_note_required_enforced(self, client, auth_headers, test_project, test_issue, db):
        """Ticket-level GATE complete must enforce note_required.
        Flipped from the prior test that locked in the bypass.
        """
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="test",
            prompt="Test",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
            note_required=True,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/complete-issue/{test_issue.id}",
            headers=auth_headers,
            json={},
        )
        assert response.status_code == 400
        assert "note" in response.json()["detail"].lower()

    async def test_approve_issue_attestation_api_ritual_not_found(self, client, auth_headers, test_issue):
        """Test approving attestation for non-existent ritual."""
        response = await client.post(
            f"/api/rituals/00000000-0000-0000-0000-000000000000/approve-issue/{test_issue.id}",
            headers=auth_headers,
        )
        assert response.status_code == 404

    async def test_approve_issue_attestation_api_issue_not_found(self, client, auth_headers, test_project, db):
        """Test approving attestation when issue doesn't exist."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="test",
            prompt="Test",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.REVIEW,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/approve-issue/00000000-0000-0000-0000-000000000003",
            headers=auth_headers,
        )
        assert response.status_code == 404

    async def test_approve_issue_attestation_api_not_admin(self, client, auth_headers2, test_project, test_issue, test_user2, db, test_team):
        """Test that non-admins cannot approve ticket attestations."""
        from app.oxyde_models.team import OxydeTeamMember
        from app.enums import TeamRole

        member = await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id, role=TeamRole.MEMBER)

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="test",
            prompt="Test",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.REVIEW,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/approve-issue/{test_issue.id}",
            headers=auth_headers2,
        )
        assert response.status_code == 403
        assert "Only admins" in response.json()["detail"]

    async def test_approve_issue_attestation_api_wrong_project(self, client, auth_headers, test_project, test_issue, db, test_team):
        """Test approving attestation when ritual belongs to different project."""
        from app.oxyde_models.project import OxydeProject

        other_project = await OxydeProject.objects.create(team_id=test_team.id, name="Other", key="OTH")

        ritual = await OxydeRitual.objects.create(
            project_id=other_project.id,
            name="test",
            prompt="Test",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.REVIEW,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/approve-issue/{test_issue.id}",
            headers=auth_headers,
        )
        assert response.status_code == 400
        assert "does not belong" in response.json()["detail"]

    async def test_approve_issue_attestation_api_wrong_trigger(self, client, auth_headers, test_project, test_issue, db):
        """Test approving attestation when ritual has wrong trigger."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="test",
            prompt="Test",
            trigger=RitualTrigger.EVERY_SPRINT,  # Wrong trigger
            approval_mode=ApprovalMode.REVIEW,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/approve-issue/{test_issue.id}",
            headers=auth_headers,
        )
        assert response.status_code == 400
        assert "not a ticket-level ritual" in response.json()["detail"]

    async def test_approve_issue_attestation_api_not_review_mode(self, client, auth_headers, test_project, test_issue, db):
        """Test approving attestation when ritual is not REVIEW mode."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="test",
            prompt="Test",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.AUTO,  # Not REVIEW
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/approve-issue/{test_issue.id}",
            headers=auth_headers,
        )
        assert response.status_code == 400
        assert "not a REVIEW mode ritual" in response.json()["detail"]

    async def test_approve_issue_attestation_api_no_attestation(self, client, auth_headers, test_project, test_issue, db):
        """Test approving when no attestation exists."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="test",
            prompt="Test",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.REVIEW,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/approve-issue/{test_issue.id}",
            headers=auth_headers,
        )
        assert response.status_code == 404
        assert "No attestation found" in response.json()["detail"]

    async def test_approve_issue_attestation_api_already_approved(self, client, auth_headers, test_project, test_issue, test_user, db):
        """Test approving attestation that's already approved."""
        from datetime import datetime

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="test",
            prompt="Test",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.REVIEW,
        )

        attestation = await OxydeRitualAttestation.objects.create(
            ritual_id=ritual.id,
            issue_id=test_issue.id,
            attested_by=test_user.id,
            note="Already approved",
            approved_at=datetime.now(),
            approved_by=test_user.id,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/approve-issue/{test_issue.id}",
            headers=auth_headers,
        )
        # CHT-1606: a 409 that says who decided it and when.
        assert response.status_code == 409
        detail = response.json()["detail"]
        assert detail["error_code"] == "ritual_already_resolved"
        assert detail["resolution"] == "approved"
        assert detail["resolved_by"] == test_user.id
        assert detail["resolved_at"]


@pytest.mark.asyncio
class TestPendingGatesAPIEdgeCases:
    """Additional edge case tests for pending gates API endpoint."""

    async def test_get_issues_with_pending_gates_api_project_not_found(self, client, auth_headers):
        """Test getting pending gates for non-existent project."""
        response = await client.get(
            "/api/rituals/pending-gates?project_id=00000000-0000-0000-0000-000000000008",
            headers=auth_headers,
        )
        assert response.status_code == 404

    async def test_get_issues_with_pending_gates_api_not_member(self, client, auth_headers2, test_project):
        """Test getting pending gates when not a team member."""
        response = await client.get(
            f"/api/rituals/pending-gates?project_id={test_project.id}",
            headers=auth_headers2,
        )
        assert response.status_code == 404


@pytest.mark.asyncio
class TestForceClearLimboAPIEdgeCases:
    """Additional edge case tests for force-clear limbo API endpoint."""

    async def test_force_clear_limbo_api_project_not_found(self, client, auth_headers):
        """Test force-clearing limbo for non-existent project."""
        response = await client.post(
            "/api/rituals/force-clear-limbo?project_id=00000000-0000-0000-0000-000000000008",
            headers=auth_headers,
        )
        assert response.status_code == 404

    async def test_force_clear_limbo_api_success(
        self, client, auth_headers, test_project, db
    ):
        """Test successfully force-clearing limbo with a real pending ritual.

        Needs an actual EVERY_SPRINT ritual so check_limbo's CHT-1278
        self-heal doesn't beat the force-clear to the punch (a limbo
        sprint with zero pending rituals now auto-resolves on the very
        first check_limbo call, which force-clear-limbo itself makes --
        see test_force_clear_limbo_api_self_heals_before_force_needed
        below for that case).
        """
        await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="Sprint Ritual",
            prompt="Attest something",
            trigger=RitualTrigger.EVERY_SPRINT,
        )

        # Create limbo sprint and next sprint
        limbo_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Limbo Sprint",
            status=SprintStatus.ACTIVE,
            limbo=True,
        )
        next_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Next Sprint",
            status=SprintStatus.PLANNED,
        )

        response = await client.post(
            f"/api/rituals/force-clear-limbo?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert data["message"] == "Limbo cleared successfully"
        assert data["next_sprint_name"] == "Next Sprint"

    async def test_force_clear_limbo_api_self_heals_before_force_needed(
        self, client, auth_headers, test_project, db
    ):
        """CHT-1278: a limbo sprint with zero pending rituals self-heals
        the moment anything checks limbo status -- including force-clear-
        limbo's own internal check_limbo call. So by the time the force
        path would run, there's nothing left to force: the endpoint
        correctly reports "not in limbo" (400), and the sprint has
        already rotated on its own without needing the admin override.
        """
        limbo_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Limbo Sprint",
            status=SprintStatus.ACTIVE,
            limbo=True,
        )
        next_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Next Sprint",
            status=SprintStatus.PLANNED,
        )

        response = await client.post(
            f"/api/rituals/force-clear-limbo?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 400
        assert "not in limbo" in response.json()["detail"]

        # The self-heal already resolved it for real, not just in the
        # response -- confirm the DB state actually rotated.
        limbo_sprint = await OxydeSprint.objects.get(id=limbo_sprint.id)
        assert limbo_sprint.limbo is False
        assert limbo_sprint.status == SprintStatus.COMPLETED

        next_sprint = await OxydeSprint.objects.get(id=next_sprint.id)
        assert next_sprint.status == SprintStatus.ACTIVE

    async def test_force_clear_limbo_api_not_in_limbo(
        self, client, auth_headers, test_project, db
    ):
        """Test force-clearing when not in limbo."""
        # Create a non-limbo sprint
        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Active Sprint",
            status=SprintStatus.ACTIVE,
            limbo=False,
        )

        response = await client.post(
            f"/api/rituals/force-clear-limbo?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 400
        assert "not in limbo" in response.json()["detail"]

    async def test_force_clear_limbo_api_not_admin(
        self, client, auth_headers2, test_project, test_user2, test_team, db
    ):
        """Test that non-admins cannot force-clear limbo."""
        from app.oxyde_models.team import OxydeTeamMember
        from app.enums import TeamRole

        # Add user2 as member
        member = await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id, role=TeamRole.MEMBER)

        # Create limbo sprint
        limbo_sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Limbo Sprint",
            status=SprintStatus.ACTIVE,
            limbo=True,
        )

        response = await client.post(
            f"/api/rituals/force-clear-limbo?project_id={test_project.id}",
            headers=auth_headers2,
        )
        assert response.status_code == 403
        assert "Only admins" in response.json()["detail"]


@pytest.mark.asyncio
class TestPendingTicketRitualsAPISuccessPaths:
    """Tests for pending ticket rituals API success paths."""

    async def test_get_pending_ticket_rituals_with_rituals(
        self, client, auth_headers, test_project, test_user, db
    ):
        """Test getting pending ticket rituals when rituals exist."""
        # Create a ticket-close ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="close-ritual",
            prompt="Did you close properly?",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.AUTO,
        )

        # Create an issue
        issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TEST-PR1",
            number=1,
            title="Test Issue",
            status="in_progress",
            priority="medium",
            creator_id=test_user.id,
        )

        response = await client.get(
            f"/api/rituals/issue/{issue.id}/pending",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert data["issue_id"] == issue.id
        assert len(data["pending_rituals"]) == 1
        assert data["pending_rituals"][0]["name"] == "close-ritual"

    async def test_get_pending_ticket_rituals_empty(
        self, client, auth_headers, test_project, test_user, db
    ):
        """Test getting pending ticket rituals when none exist."""
        issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TEST-PR2",
            number=2,
            title="Test Issue No Rituals",
            status="in_progress",
            priority="medium",
            creator_id=test_user.id,
        )

        response = await client.get(
            f"/api/rituals/issue/{issue.id}/pending",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert data["issue_id"] == issue.id
        assert len(data["pending_rituals"]) == 0

    async def test_get_pending_ticket_rituals_issue_not_found(
        self, client, auth_headers
    ):
        """Test getting pending ticket rituals for non-existent issue."""
        response = await client.get(
            "/api/rituals/issue/00000000-0000-0000-0000-000000000003/pending",
            headers=auth_headers,
        )
        assert response.status_code == 404
        assert "Issue not found" in response.json()["detail"]


@pytest.mark.asyncio
class TestPendingGatesAPISuccessPaths:
    """Tests for pending gates API success paths."""

    @pytest.mark.asks_by_hand("its rows are written by hand")
    async def test_get_issues_with_pending_gates_success(
        self, client, auth_headers, test_project, test_user, db
    ):
        """Test getting issues with pending GATE rituals."""
        from app.oxyde_models.issue import OxydeTicketLimbo
        from app.enums import LimboType

        # Create a GATE ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-ritual",
            prompt="Requires human approval",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        # Create an issue
        issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TEST-GATE1",
            number=10,
            title="Gated Issue",
            status="in_progress",
            priority="medium",
            creator_id=test_user.id,
        )

        # Create a ticket limbo record
        limbo = await OxydeTicketLimbo.objects.create(
            issue_id=issue.id,
            limbo_type=LimboType.CLOSE.name,
            requested_by_id=test_user.id,
        )
        await OxydeTicketLimboBlocker.objects.create(limbo_id=limbo.id, ritual_id=ritual.id)

        response = await client.get(
            f"/api/rituals/pending-gates?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert len(data) >= 1
        # Find our issue in the response
        issue_data = next((i for i in data if i["issue_id"] == issue.id), None)
        assert issue_data is not None
        assert issue_data["title"] == "Gated Issue"
        [gate] = issue_data["pending_gates"]
        assert gate["requested_by"] == gate["requester"]["id"] == test_user.id

    async def test_get_issues_with_pending_gates_empty(
        self, client, auth_headers, test_project
    ):
        """Test getting pending gates when none exist."""
        response = await client.get(
            f"/api/rituals/pending-gates?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)


@pytest.mark.asyncio
class TestOrphanedLimboCleanup:
    """Tests for orphaned ticket limbo cleanup (CHT-730)."""

    async def test_orphaned_limbo_cleared_on_pending_gates_query(
        self, client, auth_headers, test_project, test_user, db
    ):
        """Orphaned limbo records should be cleared when querying pending gates."""
        from app.oxyde_models.issue import OxydeTicketLimbo
        from app.enums import LimboType
        from app.oxyde_models.user import OxydeUser
        from app.utils.security import get_password_hash

        # Create a separate approver user to verify cleared_by_id tracks approver
        approver = await OxydeUser.objects.create(
            email="approver-orphan@test.local",
            hashed_password=get_password_hash("pass"),
            name="Approver User",
        )

        # Create a GATE ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-orphan-test",
            prompt="Requires approval",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        # Create an issue
        issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TEST-ORPHAN1",
            number=20,
            title="Orphaned Limbo Issue",
            status="in_progress",
            priority="medium",
            creator_id=test_user.id,
        )

        # Create a limbo record (simulating a blocked close attempt)
        limbo = await OxydeTicketLimbo.objects.create(
            issue_id=issue.id,
            limbo_type=LimboType.CLOSE.name,
            requested_by_id=test_user.id,
        )
        await OxydeTicketLimboBlocker.objects.create(limbo_id=limbo.id, ritual_id=ritual.id)

        # Simulate an approved attestation existing (as if waiting_move.answered failed)
        attestation = await OxydeRitualAttestation.objects.create(
            ritual_id=ritual.id,
            issue_id=issue.id,
            attested_by=test_user.id,
            approved_by=approver.id,
            approved_at=datetime.now(timezone.utc),
            note="Approved but limbo not cleared",
        )

        # Query pending gates - should trigger cleanup
        response = await client.get(
            f"/api/rituals/pending-gates?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()

        # The orphaned limbo record should have been cleaned up,
        # so this issue should NOT appear in pending gates
        issue_ids = [i["issue_id"] for i in data]
        assert issue.id not in issue_ids

        # Re-fetch limbo to verify it was actually cleared in the database
        limbo = await OxydeTicketLimbo.objects.get(id=limbo.id)
        assert limbo.cleared_at is not None
        # cleared_by_id should match the approver, not the requester
        assert limbo.cleared_by_id == approver.id

    @pytest.mark.asks_by_hand("its rows are written by hand")
    async def test_non_orphaned_limbo_not_cleared(
        self, client, auth_headers, test_project, test_user, db
    ):
        """Limbo records without approved attestation should NOT be cleared."""
        from app.oxyde_models.issue import OxydeTicketLimbo
        from app.enums import LimboType

        # Create a GATE ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-pending-test",
            prompt="Requires approval",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        # Create an issue
        issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TEST-PENDING1",
            number=21,
            title="Pending Limbo Issue",
            status="in_progress",
            priority="medium",
            creator_id=test_user.id,
        )

        # Create a limbo record
        limbo = await OxydeTicketLimbo.objects.create(
            issue_id=issue.id,
            limbo_type=LimboType.CLOSE.name,
            requested_by_id=test_user.id,
        )
        await OxydeTicketLimboBlocker.objects.create(limbo_id=limbo.id, ritual_id=ritual.id)

        # NO attestation exists - limbo should remain

        # Query pending gates
        response = await client.get(
            f"/api/rituals/pending-gates?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()

        # The issue SHOULD appear in pending gates
        issue_ids = [i["issue_id"] for i in data]
        assert issue.id in issue_ids

        # Verify the limbo record was NOT cleared
        assert limbo.cleared_at is None

    @pytest.mark.asks_by_hand("its rows are written by hand")
    async def test_unapproved_attestation_does_not_clear_limbo(
        self, client, auth_headers, test_project, test_user, db
    ):
        """Limbo records with unapproved attestation should NOT be cleared."""
        from app.oxyde_models.issue import OxydeTicketLimbo
        from app.enums import LimboType

        # Create a REVIEW ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="review-pending-test",
            prompt="Needs review",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.REVIEW,
        )

        issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TEST-REVIEW1",
            number=22,
            title="Review Pending Issue",
            status="in_progress",
            priority="medium",
            creator_id=test_user.id,
        )

        limbo = await OxydeTicketLimbo.objects.create(
            issue_id=issue.id,
            limbo_type=LimboType.CLOSE.name,
            requested_by_id=test_user.id,
        )
        await OxydeTicketLimboBlocker.objects.create(limbo_id=limbo.id, ritual_id=ritual.id)

        # Create an attestation that is NOT yet approved
        attestation = await OxydeRitualAttestation.objects.create(
            ritual_id=ritual.id,
            issue_id=issue.id,
            attested_by=test_user.id,
            approved_by=None,
            approved_at=None,
            note="Awaiting review",
        )

        # Query pending gates
        response = await client.get(
            f"/api/rituals/pending-gates?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200

        # Verify the limbo record was NOT cleared (attestation not approved)
        assert limbo.cleared_at is None

    @pytest.mark.asks_by_hand("its rows are written by hand")
    async def test_cleanup_failure_does_not_break_pending_gates(
        self, client, auth_headers, test_project, test_user, db
    ):
        """If cleanup fails, pending gates query should still return correct results."""
        from app.oxyde_models.issue import OxydeTicketLimbo
        from app.enums import LimboType
        from unittest.mock import patch, AsyncMock

        # Create a GATE ritual and issue with limbo (no attestation = not orphaned)
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-failure-test",
            prompt="Requires approval",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier="TEST-FAIL1",
            number=23,
            title="Cleanup Failure Issue",
            status="in_progress",
            priority="medium",
            creator_id=test_user.id,
        )

        limbo = await OxydeTicketLimbo.objects.create(
            issue_id=issue.id,
            limbo_type=LimboType.CLOSE.name,
            requested_by_id=test_user.id,
        )
        await OxydeTicketLimboBlocker.objects.create(limbo_id=limbo.id, ritual_id=ritual.id)

        # Mock cleanup to raise an exception
        with patch(
            "app.services.waiting_move.settle_orphans",
            new_callable=AsyncMock,
            side_effect=Exception("DB connection lost"),
        ):
            response = await client.get(
                f"/api/rituals/pending-gates?project_id={test_project.id}",
                headers=auth_headers,
            )

        assert response.status_code == 200
        data = response.json()

        # The issue should still appear in pending gates despite cleanup failure
        issue_ids = [i["issue_id"] for i in data]
        assert issue.id in issue_ids


@pytest.mark.asyncio
class TestGetIssuesWithPendingApprovals:
    """Tests for get_issues_with_pending_approvals (CHT-885)."""

    async def test_empty_when_no_pending(self, db, test_project):
        """Returns empty list when no pending approvals exist."""
        service = RitualService()
        result = await service.get_issues_with_pending_approvals(test_project.id)
        assert result == []

    async def test_empty_for_nonexistent_project(self, db):
        """Returns empty list for nonexistent project ID."""
        service = RitualService()
        result = await service.get_issues_with_pending_approvals("00000000-0000-0000-0000-000000000000")
        assert result == []

    @pytest.mark.asks_by_hand("its rows are written by hand")
    async def test_returns_gate_ritual_from_limbo(self, db, test_project, test_issue, test_user):
        """Returns issues with pending GATE ritual limbo records."""
        service = RitualService()

        # Create a GATE ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-test",
            prompt="Approve this gate",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        # Create a limbo record
        limbo = await OxydeTicketLimbo.objects.create(
            issue_id=test_issue.id,
            limbo_type=LimboType.CLOSE.name,
            requested_by_id=test_user.id,
        )
        await OxydeTicketLimboBlocker.objects.create(limbo_id=limbo.id, ritual_id=ritual.id)

        result = await service.get_issues_with_pending_approvals(test_project.id)
        assert len(result) == 1
        assert result[0]["issue_id"] == test_issue.id
        assert result[0]["identifier"] == test_issue.identifier
        assert result[0]["project_name"] == test_project.name
        assert len(result[0]["pending_approvals"]) == 1
        approval = result[0]["pending_approvals"][0]
        assert approval["ritual_name"] == "gate-test"
        assert approval["approval_mode"] == "gate"
        assert approval["limbo_type"] == "close"
        assert approval["requested_by_name"] == test_user.name
        assert approval["rejected_by"] is approval["rejected_by_name"] is None

    @pytest.mark.asks_by_hand("its rows are written by hand")
    async def test_returns_review_ritual_pending_approval(self, db, test_project, test_issue, test_user):
        """Returns issues with pending REVIEW attestations (unapproved)."""
        service = RitualService()

        # Create a REVIEW ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="review-test",
            prompt="Review this",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.REVIEW,
        )

        # Create an unapproved attestation
        attestation = await OxydeRitualAttestation.objects.create(
            ritual_id=ritual.id,
            issue_id=test_issue.id,
            attested_by=test_user.id,
            attested_at=datetime.now(timezone.utc),
            note="Needs review",
        )

        result = await service.get_issues_with_pending_approvals(test_project.id)
        assert len(result) == 1
        assert result[0]["issue_id"] == test_issue.id
        assert len(result[0]["pending_approvals"]) == 1
        approval = result[0]["pending_approvals"][0]
        assert approval["ritual_name"] == "review-test"
        assert approval["approval_mode"] == "review"
        assert (approval["requested_by"], approval["requested_by_name"]) == (test_user.id, test_user.name)
        assert approval["attestation_note"] == "Needs review"

    async def test_excludes_approved_review_attestations(self, db, test_project, test_issue, test_user):
        """Already-approved REVIEW attestations should not appear."""
        service = RitualService()

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="review-approved",
            prompt="Already approved",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.REVIEW,
        )

        # Create an APPROVED attestation
        attestation = await OxydeRitualAttestation.objects.create(
            ritual_id=ritual.id,
            issue_id=test_issue.id,
            attested_by=test_user.id,
            attested_at=datetime.now(timezone.utc),
            approved_by=test_user.id,
            approved_at=datetime.now(timezone.utc),
        )

        result = await service.get_issues_with_pending_approvals(test_project.id)
        assert result == []

    @pytest.mark.asks_by_hand("its rows are written by hand")
    async def test_combines_gate_and_review_for_same_issue(self, db, test_project, test_issue, test_user):
        """An issue can have both GATE and REVIEW pending approvals."""
        service = RitualService()

        # GATE ritual
        gate_ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-combo",
            prompt="Gate it",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        limbo = await OxydeTicketLimbo.objects.create(
            issue_id=test_issue.id,
            limbo_type=LimboType.CLOSE.name,
            requested_by_id=test_user.id,
        )
        await OxydeTicketLimboBlocker.objects.create(limbo_id=limbo.id, ritual_id=gate_ritual.id)

        # REVIEW ritual
        review_ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="review-combo",
            prompt="Review it",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.REVIEW,
        )

        attestation = await OxydeRitualAttestation.objects.create(
            ritual_id=review_ritual.id,
            issue_id=test_issue.id,
            attested_by=test_user.id,
            attested_at=datetime.now(timezone.utc),
        )

        result = await service.get_issues_with_pending_approvals(test_project.id)
        assert len(result) == 1
        assert len(result[0]["pending_approvals"]) == 2

        modes = {a["approval_mode"] for a in result[0]["pending_approvals"]}
        assert modes == {"gate", "review"}

    @pytest.mark.asks_by_hand("its rows are written by hand")
    async def test_excludes_done_issues(self, db, test_project, test_user):
        """Pending approvals for DONE issues should not appear."""
        from app.enums import IssueStatus
        service = RitualService()

        # Create a done issue
        test_project.issue_count += 1
        done_issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier=f"{test_project.key}-{test_project.issue_count}",
            number=test_project.issue_count,
            title="Done Issue",
            status=IssueStatus.DONE,
            creator_id=test_user.id,
        )

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="review-done",
            prompt="Review it",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.REVIEW,
        )

        attestation = await OxydeRitualAttestation.objects.create(
            ritual_id=ritual.id,
            issue_id=done_issue.id,
            attested_by=test_user.id,
            attested_at=datetime.now(timezone.utc),
        )

        result = await service.get_issues_with_pending_approvals(test_project.id)
        assert result == []


@pytest.mark.asyncio
class TestGateCompletionEdgeCases:
    """Tests for complete_gate_ritual_for_issue edge cases (CHT-885)."""

    async def test_allows_done_issue_for_ticket_close(self, db, test_project, test_user):
        """GATE TICKET_CLOSE complete is allowed on done issues for
        retroactive record-keeping. The gate fires at the close
        transition; complete is decoupled. Flipped from -rejects.
        """
        from app.enums import IssueStatus
        service = RitualService()

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-close",
            prompt="Gate",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
            note_required=False,
        )

        test_project.issue_count += 1
        done_issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier=f"{test_project.key}-{test_project.issue_count}",
            number=test_project.issue_count,
            title="Already Done",
            status=IssueStatus.DONE,
            creator_id=test_user.id,
        )

        attestation = await service.complete_gate_ritual_for_issue(
            ritual=ritual,
            issue_id=done_issue.id,
            user_id=test_user.id,
        )
        assert attestation is not None

    async def test_allows_in_progress_issue_for_ticket_claim(self, db, test_project, test_user):
        """GATE TICKET_CLAIM complete is allowed on in-progress issues
        for retroactive record-keeping. Flipped from -rejects.
        """
        from app.enums import IssueStatus
        service = RitualService()

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-claim",
            prompt="Gate",
            trigger=RitualTrigger.TICKET_CLAIM,
            approval_mode=ApprovalMode.GATE,
            note_required=False,
        )

        test_project.issue_count += 1
        in_progress_issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier=f"{test_project.key}-{test_project.issue_count}",
            number=test_project.issue_count,
            title="In Progress",
            status=IssueStatus.IN_PROGRESS,
            creator_id=test_user.id,
        )

        attestation = await service.complete_gate_ritual_for_issue(
            ritual=ritual,
            issue_id=in_progress_issue.id,
            user_id=test_user.id,
        )
        assert attestation is not None

    async def test_rejects_wrong_trigger_type(self, db, test_project, test_issue, test_user):
        """EVERY_SPRINT trigger rituals cannot use complete_gate_ritual_for_issue."""
        service = RitualService()

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="sprint-ritual",
            prompt="Sprint",
            trigger=RitualTrigger.EVERY_SPRINT,
            approval_mode=ApprovalMode.GATE,
        )

        with pytest.raises(ValueError, match="not a ticket-level ritual"):
            await service.complete_gate_ritual_for_issue(
                ritual=ritual,
                issue_id=test_issue.id,
                user_id=test_user.id,
            )

    async def test_rejects_wrong_project(self, db, test_project, test_team, test_issue, test_user):
        """Ritual must belong to the same project as the issue."""
        service = RitualService()

        # Create a second project
        other_project = await OxydeProject.objects.create(
            team_id=test_team.id,
            name="Other Project",
            key="OTHER",
            color="#000000",
        )

        ritual = await OxydeRitual.objects.create(
            project_id=other_project.id,
            name="wrong-project-gate",
            prompt="Gate",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
            note_required=False,
        )

        with pytest.raises(ValueError, match="does not belong to the same project"):
            await service.complete_gate_ritual_for_issue(
                ritual=ritual,
                issue_id=test_issue.id,
                user_id=test_user.id,
            )

    async def test_returns_existing_if_already_completed(self, db, test_project, test_issue, test_user):
        """If attestation already exists, return it instead of creating duplicate."""
        service = RitualService()

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-idempotent",
            prompt="Gate",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
            note_required=False,
        )

        # Create an existing attestation
        existing = await OxydeRitualAttestation.objects.create(
            ritual_id=ritual.id,
            issue_id=test_issue.id,
            attested_by=test_user.id,
            attested_at=datetime.now(timezone.utc),
            approved_by=test_user.id,
            approved_at=datetime.now(timezone.utc),
        )

        result = await service.complete_gate_ritual_for_issue(
            ritual=ritual,
            issue_id=test_issue.id,
            user_id=test_user.id,
        )
        assert result.id == existing.id


@pytest.mark.asyncio
class TestCleanupOrphanedTicketLimbo:
    """Tests for waiting_move.settle_orphans (CHT-885)."""

    async def test_clears_orphaned_limbo_with_approved_attestation(self, db, test_project, test_issue, test_user):
        """Limbo records where attestation already approved should be cleared."""
        service = RitualService()

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="orphan-test",
            prompt="Test",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        # Create limbo record (simulating failed clear)
        limbo = await OxydeTicketLimbo.objects.create(
            issue_id=test_issue.id,
            limbo_type=LimboType.CLOSE.name,
            requested_by_id=test_user.id,
        )
        await OxydeTicketLimboBlocker.objects.create(limbo_id=limbo.id, ritual_id=ritual.id)

        # Create approved attestation
        attestation = await OxydeRitualAttestation.objects.create(
            ritual_id=ritual.id,
            issue_id=test_issue.id,
            attested_by=test_user.id,
            attested_at=datetime.now(timezone.utc),
            approved_by=test_user.id,
            approved_at=datetime.now(timezone.utc),
        )

        cleared = await waiting_move.settle_orphans(test_project.id)
        assert cleared == 1

        # Re-fetch limbo to verify it is now cleared
        limbo = await OxydeTicketLimbo.objects.get(id=limbo.id)
        assert limbo.cleared_at is not None

    @pytest.mark.asks_by_hand("its rows are written by hand")
    async def test_does_not_clear_limbo_without_attestation(self, db, test_project, test_issue, test_user):
        """Limbo records without an approved attestation should NOT be cleared."""
        service = RitualService()

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="no-orphan",
            prompt="Test",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        limbo = await OxydeTicketLimbo.objects.create(
            issue_id=test_issue.id,
            limbo_type=LimboType.CLOSE.name,
            requested_by_id=test_user.id,
        )
        await OxydeTicketLimboBlocker.objects.create(limbo_id=limbo.id, ritual_id=ritual.id)

        cleared = await waiting_move.settle_orphans(test_project.id)
        assert cleared == 0

    async def test_returns_zero_with_no_limbo(self, db, test_project):
        """Returns 0 when there are no limbo records."""
        service = RitualService()
        cleared = await waiting_move.settle_orphans(test_project.id)
        assert cleared == 0

    async def test_clears_multiple_orphaned_records(self, db, test_project, test_user):
        """Multiple orphaned limbo records are all cleared in one pass."""
        service = RitualService()

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="multi-orphan",
            prompt="Test",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        limbos = []
        for i in range(3):
            test_project.issue_count += 1
            issue = await OxydeIssue.objects.create(
                project_id=test_project.id,
                identifier=f"{test_project.key}-{test_project.issue_count}",
                number=test_project.issue_count,
                title=f"Multi Orphan {i}",
                creator_id=test_user.id,
            )

            limbo = await OxydeTicketLimbo.objects.create(
                issue_id=issue.id,
                limbo_type=LimboType.CLOSE.name,
                requested_by_id=test_user.id,
            )
            await OxydeTicketLimboBlocker.objects.create(limbo_id=limbo.id, ritual_id=ritual.id)
            limbos.append(limbo)

            attestation = await OxydeRitualAttestation.objects.create(
                ritual_id=ritual.id,
                issue_id=issue.id,
                attested_by=test_user.id,
                attested_at=datetime.now(timezone.utc),
                approved_by=test_user.id,
                approved_at=datetime.now(timezone.utc),
            )


        cleared = await waiting_move.settle_orphans(test_project.id)
        assert cleared == 3

        for limbo in limbos:
            limbo = await OxydeTicketLimbo.objects.get(id=limbo.id)
            assert limbo.cleared_at is not None

    async def test_skips_already_cleared_limbo(self, db, test_project, test_issue, test_user):
        """Already-cleared limbo records should not be re-processed."""
        service = RitualService()

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="cleared-limbo",
            prompt="Test",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        limbo = await OxydeTicketLimbo.objects.create(
            issue_id=test_issue.id,
            limbo_type=LimboType.CLOSE.name,
            requested_by_id=test_user.id,
            cleared_at=datetime.now(timezone.utc),
            cleared_by_id=test_user.id,
        )
        await OxydeTicketLimboBlocker.objects.create(limbo_id=limbo.id, ritual_id=ritual.id)

        cleared = await waiting_move.settle_orphans(test_project.id)
        assert cleared == 0


@pytest.mark.asyncio
class TestAttestationIsSavedWhole:
    """An attestation, a gate's completion and an approval each save their
    limbo rows with them, or save nothing and say so (CHT-2391). They used
    to answer a success and only log that the limbo rows were lost."""

    @pytest.fixture
    async def limbo_refuses(self, db):
        """The database itself refuses every write to the limbo rows."""
        from oxyde import execute_raw

        async def refuse():
            for verb in ("INSERT", "UPDATE"):
                await execute_raw(
                    f"CREATE TRIGGER refuse_{verb} BEFORE {verb} ON ticket_limbo_blockers "
                    "BEGIN SELECT RAISE(ABORT, 'limbo refused'); END"
                )

        async def allow():
            for verb in ("INSERT", "UPDATE"):
                await execute_raw(f"DROP TRIGGER IF EXISTS refuse_{verb}")

        refuse.allow = allow
        yield refuse
        await allow()

    async def _ask_to_close(self, issue, user):
        from app.schemas.issue import IssueUpdate
        from app.services.issue_service import IssueService, TicketRitualsError

        with pytest.raises(TicketRitualsError):
            await IssueService().update(
                issue, IssueUpdate(status=IssueStatus.DONE), user_id=user.id, is_human_request=False,
            )

    async def _nothing_saved(self, issue):
        assert await OxydeRitualAttestation.objects.filter(issue_id=issue.id).count() == 0
        assert await self._activity(issue) == []

    async def _activity(self, issue):
        from app.enums import ActivityType
        from app.oxyde_models.issue import OxydeIssueActivity

        rows = await OxydeIssueActivity.objects.filter(issue_id=issue.id).all()
        return [r.activity_type for r in rows
                if r.activity_type in (ActivityType.RITUAL_ATTESTED, ActivityType.RITUAL_APPROVED)]

    async def test_a_standalone_attest(self, test_issue, test_user, make_ritual, limbo_refuses):
        ritual = await make_ritual(approval_mode=ApprovalMode.AUTO)
        await limbo_refuses()
        with pytest.raises(Exception, match="limbo refused"):
            await RitualService().attest_for_issue(ritual, test_issue.id, test_user.id, note="done")
        await self._nothing_saved(test_issue)
        assert await OxydeTicketLimbo.objects.filter(issue_id=test_issue.id).count() == 0

        # Nothing half-done is in the way of trying again.
        await limbo_refuses.allow()
        attestation = await RitualService().attest_for_issue(ritual, test_issue.id, test_user.id, note="done")
        assert attestation.approved_at is not None
        [intent] = await OxydeTicketLimbo.objects.filter(issue_id=test_issue.id).all()
        assert intent.cleared_at is not None

    async def test_an_attest_someone_waits_for(self, test_issue, test_user, make_ritual, limbo_refuses):
        """The rejection it answers stays outstanding too."""
        from app.oxyde_models.ritual import OxydeRitualRejection

        ritual = await make_ritual(approval_mode=ApprovalMode.AUTO)
        await self._ask_to_close(test_issue, test_user)
        await OxydeRitualRejection.objects.create(ritual_id=ritual.id, issue_id=test_issue.id, note="no")
        await limbo_refuses()
        with pytest.raises(Exception, match="limbo refused"):
            await RitualService().attest_for_issue(ritual, test_issue.id, test_user.id, note="done")
        await self._nothing_saved(test_issue)
        assert await RitualService().outstanding_rejection(ritual.id, test_issue.id) is not None
        assert (await OxydeIssue.objects.get(id=test_issue.id)).status != IssueStatus.DONE

        await limbo_refuses.allow()
        await RitualService().attest_for_issue(ritual, test_issue.id, test_user.id, note="done")
        assert (await OxydeIssue.objects.get(id=test_issue.id)).status == IssueStatus.DONE

    async def test_a_gate_completion(self, test_issue, test_user, make_ritual, limbo_refuses):
        ritual = await make_ritual(approval_mode=ApprovalMode.GATE)
        await self._ask_to_close(test_issue, test_user)
        await limbo_refuses()
        with pytest.raises(Exception, match="limbo refused"):
            await RitualService().complete_gate_ritual_for_issue(ritual, test_issue.id, test_user.id, note="ok")
        await self._nothing_saved(test_issue)

        await limbo_refuses.allow()
        await RitualService().complete_gate_ritual_for_issue(ritual, test_issue.id, test_user.id, note="ok")
        assert (await OxydeIssue.objects.get(id=test_issue.id)).status == IssueStatus.DONE

    async def test_an_approval(self, test_issue, test_user, make_ritual, limbo_refuses):
        from app.enums import ActivityType

        ritual = await make_ritual(approval_mode=ApprovalMode.REVIEW)
        await self._ask_to_close(test_issue, test_user)
        service = RitualService()
        attestation = await service.attest_for_issue(ritual, test_issue.id, test_user.id, note="done")
        await limbo_refuses()
        with pytest.raises(Exception, match="limbo refused"):
            await service.approve_for_issue(attestation, test_user.id)
        saved = await service.get_issue_attestation(ritual.id, test_issue.id)
        assert saved.approved_at is None
        assert await self._activity(test_issue) == [ActivityType.RITUAL_ATTESTED]

        await limbo_refuses.allow()
        await service.approve_for_issue(saved, test_user.id)
        assert (await OxydeIssue.objects.get(id=test_issue.id)).status == IssueStatus.DONE

    async def test_a_move_that_is_refused_does_not_undo_the_attestation(
        self, test_issue, test_user, make_ritual, monkeypatch,
    ):
        """The ticket's own move is a second act, after the commit."""

        ritual = await make_ritual(approval_mode=ApprovalMode.AUTO)
        await self._ask_to_close(test_issue, test_user)

        async def refused(*args, **kwargs):
            raise RuntimeError("the move was refused")

        monkeypatch.setattr(waiting_move, "apply", refused)
        warnings = []
        await RitualService().attest_for_issue(ritual, test_issue.id, test_user.id, note="done", warnings=warnings)
        assert await OxydeRitualAttestation.objects.filter(issue_id=test_issue.id).count() == 1
        [intent] = await OxydeTicketLimbo.objects.filter(issue_id=test_issue.id).all()
        assert intent.cleared_at is not None
        # It says so, without the server's own words (CHT-2425).
        [said] = warnings
        assert f"{test_issue.identifier} was not closed. Something went wrong on the server." in said
        assert "refused" not in said


@pytest.mark.asyncio
class TestAttestationHistory:
    """Tests for attestation history (CHT-79)."""

    async def test_history_empty(self, db, test_project):
        """Test empty history returns empty list."""
        service = RitualService()
        result = await service.list_attestation_history(test_project.id)
        assert result == []

    async def test_history_returns_attestations(self, db, test_project, test_user):
        """Test history returns attestations ordered by date descending."""
        service = RitualService()

        # Create ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="history-test",
            prompt="Test prompt",
            trigger=RitualTrigger.EVERY_SPRINT,
            approval_mode=ApprovalMode.AUTO,
        )

        # Create sprint
        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Sprint 1",
            status=SprintStatus.COMPLETED,
        )

        # Create attestation
        att = await OxydeRitualAttestation.objects.create(
            ritual_id=ritual.id,
            sprint_id=sprint.id,
            attested_by=test_user.id,
            attested_at=datetime.now(timezone.utc),
            note="Test note",
            approved_by=test_user.id,
            approved_at=datetime.now(timezone.utc),
        )

        result = await service.list_attestation_history(test_project.id)
        assert len(result) == 1
        assert result[0].ritual.name == "history-test"
        assert result[0].attester.name == "Test User"
        assert result[0].note == "Test note"
        assert result[0].sprint.name == "Sprint 1"

    async def test_history_pagination(self, db, test_project, test_user):
        """Test history respects skip and limit."""
        service = RitualService()

        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="pagination-test",
            prompt="Test",
            trigger=RitualTrigger.EVERY_SPRINT,
            approval_mode=ApprovalMode.AUTO,
        )

        # Create 3 sprints with attestations
        for i in range(3):
            sprint = await OxydeSprint.objects.create(
                project_id=test_project.id,
                name=f"Sprint {i+1}",
                status=SprintStatus.COMPLETED,
            )

            att = await OxydeRitualAttestation.objects.create(
                ritual_id=ritual.id,
                sprint_id=sprint.id,
                attested_by=test_user.id,
                attested_at=datetime.now(timezone.utc),
            )


        # Get all
        all_results = await service.list_attestation_history(test_project.id)
        assert len(all_results) == 3

        # Limit
        limited = await service.list_attestation_history(test_project.id, limit=2)
        assert len(limited) == 2

        # Skip
        skipped = await service.list_attestation_history(test_project.id, skip=1)
        assert len(skipped) == 2


@pytest.mark.asyncio
class TestAttestationHistoryAPI:
    """API-level tests for GET /api/rituals/history (CHT-79)."""

    async def test_history_happy_path(self, client, auth_headers, db, test_project, test_user):
        """Test history endpoint returns attestations with proper schema."""
        # Create ritual + attestation
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="api-history-test",
            prompt="Test",
            trigger=RitualTrigger.EVERY_SPRINT,
            approval_mode=ApprovalMode.AUTO,
        )

        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name="Sprint 1",
            status=SprintStatus.COMPLETED,
        )

        att = await OxydeRitualAttestation.objects.create(
            ritual_id=ritual.id,
            sprint_id=sprint.id,
            attested_by=test_user.id,
            attested_at=datetime.now(timezone.utc),
            note="API test note",
            approved_by=test_user.id,
            approved_at=datetime.now(timezone.utc),
        )

        response = await client.get(
            f"/api/rituals/history?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert len(data) == 1
        entry = data[0]
        assert entry["ritual_name"] == "api-history-test"
        assert entry["attested_by_name"] == "Test User"
        assert entry["note"] == "API test note"
        assert entry["sprint_name"] == "Sprint 1"
        assert entry["approved_by_name"] == "Test User"

    async def test_history_empty(self, client, auth_headers, test_project):
        """Test history endpoint returns empty list for project with no attestations."""
        response = await client.get(
            f"/api/rituals/history?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        assert response.json() == []

    async def test_history_project_not_found(self, client, auth_headers):
        """Test history endpoint returns 404 for non-existent project."""
        response = await client.get(
            "/api/rituals/history?project_id=00000000-0000-0000-0000-000000000008",
            headers=auth_headers,
        )
        assert response.status_code == 404

    async def test_history_not_team_member(self, client, auth_headers2, test_project):
        """Test that non-team members cannot access history."""
        response = await client.get(
            f"/api/rituals/history?project_id={test_project.id}",
            headers=auth_headers2,
        )
        assert response.status_code == 404

    async def test_history_pagination(self, client, auth_headers, db, test_project, test_user):
        """Test history endpoint respects skip and limit."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="pagination-api-test",
            prompt="Test",
            trigger=RitualTrigger.EVERY_SPRINT,
            approval_mode=ApprovalMode.AUTO,
        )

        for i in range(3):
            sprint = await OxydeSprint.objects.create(
                project_id=test_project.id,
                name=f"Sprint {i+1}",
                status=SprintStatus.COMPLETED,
            )
            att = await OxydeRitualAttestation.objects.create(
                ritual_id=ritual.id,
                sprint_id=sprint.id,
                attested_by=test_user.id,
                attested_at=datetime.now(timezone.utc),
            )

        # Limit
        response = await client.get(
            f"/api/rituals/history?project_id={test_project.id}&limit=2",
            headers=auth_headers,
        )
        assert response.status_code == 200
        assert len(response.json()) == 2

        # Skip
        response = await client.get(
            f"/api/rituals/history?project_id={test_project.id}&skip=2",
            headers=auth_headers,
        )
        assert response.status_code == 200
        assert len(response.json()) == 1


# --- Ritual schema validation tests (CHT-923) ---

class TestRitualSchemaValidation:
    """Tests for ritual schema validators (covers schemas/ritual.py)."""

    def test_validate_conditions_none(self):
        """validate_conditions returns None for None input (L20)."""
        from app.schemas.ritual import validate_conditions
        assert validate_conditions(None) is None

    def test_validate_conditions_not_dict(self):
        """validate_conditions raises for non-dict input (L23)."""
        from app.schemas.ritual import validate_conditions
        with pytest.raises(ValueError, match="Conditions must be a dictionary"):
            validate_conditions("not a dict")

    def test_validate_conditions_valid(self):
        """validate_conditions returns valid conditions unchanged."""
        from app.schemas.ritual import validate_conditions
        cond = {"estimate__gte": 3, "priority__eq": "high"}
        assert validate_conditions(cond) == cond

    def test_validate_conditions_bad_key_format(self):
        """validate_conditions raises for malformed key."""
        from app.schemas.ritual import validate_conditions
        with pytest.raises(ValueError, match="Invalid condition key"):
            validate_conditions({"bad_key": 1})

    def test_validate_conditions_unknown_field(self):
        """validate_conditions raises for unknown field."""
        from app.schemas.ritual import validate_conditions
        with pytest.raises(ValueError, match="Unknown field"):
            validate_conditions({"unknown__eq": 1})

    def test_validate_conditions_unknown_operator(self):
        """validate_conditions raises for unknown operator."""
        from app.schemas.ritual import validate_conditions
        with pytest.raises(ValueError, match="Unknown operator"):
            validate_conditions({"estimate__nope": 1})

    def test_ritual_create_name_too_long(self):
        """RitualCreate rejects names over 100 chars (L116)."""
        from app.schemas.ritual import RitualCreate
        with pytest.raises(Exception):
            RitualCreate(
                name="a" * 101,
                prompt="test",
                trigger="every_sprint",
                approval_mode="auto",
            )

    def test_ritual_response_parse_conditions_json_string(self):
        """RitualResponse.parse_conditions handles JSON string (L194-196)."""
        from app.schemas.ritual import RitualResponse
        from datetime import datetime, timezone
        now = datetime.now(timezone.utc)
        data = {
            "id": "r1", "project_id": "p1", "name": "test", "prompt": "p",
            "trigger": "every_sprint", "approval_mode": "auto",
            "conditions": '{"estimate__gte": 3}',
            "created_at": now, "updated_at": now,
            "note_required": False, "is_active": True,
            "group_id": None, "weight": 1.0, "percentage": None,
            "selection_mode": None,
        }
        resp = RitualResponse(**data)
        assert resp.conditions == {"estimate__gte": 3}

    def test_pending_ritual_parse_conditions_json_string(self):
        """PendingRitualResponse.parse_conditions handles JSON string (L242-244)."""
        from app.schemas.ritual import PendingRitualResponse
        data = {
            "id": "r1", "name": "test", "prompt": "p",
            "approval_mode": "auto", "note_required": False,
            "conditions": '{"priority__eq": "high"}',
        }
        resp = PendingRitualResponse(**data)
        assert resp.conditions == {"priority__eq": "high"}

    def test_completed_ritual_parse_conditions_json_string(self):
        """CompletedRitualResponse.parse_conditions handles JSON string (L269-273)."""
        from app.schemas.ritual import CompletedRitualResponse
        from datetime import datetime, timezone
        now = datetime.now(timezone.utc)
        attestation_data = {
            "id": "a1", "ritual_id": "r1", "sprint_id": None,
            "issue_id": None, "attested_by": "u1",
            "attested_at": now,
            "note": None, "approved_by": None, "approved_at": None,
        }
        data = {
            "id": "r1", "project_id": "p1", "name": "test", "prompt": "p",
            "trigger": "every_sprint", "approval_mode": "auto",
            "conditions": '{"labels__contains": "urgent"}',
            "created_at": now, "updated_at": now,
            "attestation": attestation_data,
        }
        resp = CompletedRitualResponse(**data)
        assert resp.conditions == {"labels__contains": "urgent"}


@pytest.mark.asyncio
class TestRoundRobinContinuity:
    """CHT-1405: the rotation neither restarts when a member leaves nor
    stalls for ticket-scoped groups."""

    async def _rr_group(self, project_id, trigger, names):
        from app.oxyde_models.ritual import OxydeRitualGroup
        from app.enums import SelectionMode

        group = await OxydeRitualGroup.objects.create(
            project_id=project_id, name=f"rr-{trigger.value}", selection_mode=SelectionMode.ROUND_ROBIN,
        )
        members = []
        for name in names:
            members.append(await OxydeRitual.objects.create(
                project_id=project_id, name=name, prompt="p", trigger=trigger, group_id=group.id,
                approval_mode=ApprovalMode.AUTO, note_required=False,
            ))
        return group, members

    async def test_deleting_the_pointed_member_continues_the_rotation(self, db, test_project):
        """[a, b, c] with the pointer on b: deleting b used to restart at a;
        now the pointer moves to a and the next sprint is gated on c."""
        from app.oxyde_models.ritual import OxydeRitualGroup

        group, (a, b, c) = await self._rr_group(test_project.id, RitualTrigger.EVERY_SPRINT, ["a", "b", "c"])
        group.last_selected_ritual_id = b.id
        await group.save(update_fields={"last_selected_ritual_id"})
        service = RitualService()

        await service.delete(b)

        assert (await OxydeRitualGroup.objects.get(id=group.id)).last_selected_ritual_id == a.id
        offered = await service.get_pending_rituals(test_project.id, "sprint-x")
        assert [r.name for r in offered] == ["c"]

    async def test_regrouping_or_deactivating_the_pointed_member_repoints_too(self, db, test_project):
        from app.oxyde_models.ritual import OxydeRitualGroup
        from app.schemas.ritual import RitualUpdate

        group, (a, b, c) = await self._rr_group(test_project.id, RitualTrigger.EVERY_SPRINT, ["a", "b", "c"])
        group.last_selected_ritual_id = c.id
        await group.save(update_fields={"last_selected_ritual_id"})
        service = RitualService()

        await service.update(c, RitualUpdate(group_id=""))  # ungroup
        assert (await OxydeRitualGroup.objects.get(id=group.id)).last_selected_ritual_id == b.id

        # Now b is pointed at; deactivating it through update repoints to a.
        await service.update(b, RitualUpdate(is_active=False))
        assert (await OxydeRitualGroup.objects.get(id=group.id)).last_selected_ritual_id == a.id
        # Deleting the first member clears the pointer: the next is the new first.
        await service.delete(a)
        assert (await OxydeRitualGroup.objects.get(id=group.id)).last_selected_ritual_id is None

    async def test_ticket_scoped_round_robin_advances_when_the_ticket_transitions(
        self, db, test_project, test_user,
    ):
        """Two claim rituals in a ROUND_ROBIN group: the first ticket is
        gated on `a`; once its claim actually happens the pointer moves,
        and the next ticket is gated on `b`. Before CHT-1405 nothing
        advanced ticket-scoped groups, so every ticket got `a`."""
        from app.enums import IssueStatus
        from app.oxyde_models.ritual import OxydeRitualGroup
        from app.schemas.issue import IssueCreate, IssueUpdate
        from app.services.issue_service import IssueService

        group, (a, b) = await self._rr_group(test_project.id, RitualTrigger.TICKET_CLAIM, ["a", "b"])
        rituals, issues = RitualService(), IssueService()
        first = await issues.create(IssueCreate(title="first", project_id=test_project.id), test_project, test_user.id)
        second = await issues.create(IssueCreate(title="second", project_id=test_project.id), test_project, test_user.id)

        assert [r.name for r in await rituals.get_pending_claim_rituals(test_project.id, first.id)] == ["a"]
        await rituals.attest_for_issue(a, first.id, test_user.id, note="done")
        claimed = await issues.update(
            first, IssueUpdate(status=IssueStatus.IN_PROGRESS), user_id=test_user.id, is_human_request=False,
        )
        assert claimed.status == IssueStatus.IN_PROGRESS
        assert (await OxydeRitualGroup.objects.get(id=group.id)).last_selected_ritual_id == a.id

        assert [r.name for r in await rituals.get_pending_claim_rituals(test_project.id, second.id)] == ["b"]
        # The listing is a pre-transition gate: it is consulted when a ticket
        # is about to be claimed, not afterwards. Re-listing the already
        # claimed first ticket now reflects the moved pointer (`b`), which
        # is only what it would be gated on if it were claimed again.
        assert [r.name for r in await rituals.get_pending_claim_rituals(test_project.id, first.id)] == ["b"]

    async def test_closing_an_unclaimed_ticket_advances_the_claim_rotation_once(
        self, db, test_project, test_user,
    ):
        """A backlog -> done close is gated by the claim rituals (CHT-1672),
        so it records the claim rotation as a claim would. Closing the
        already-claimed ticket does not gate on (or advance) it again,
        although its listing has moved on to `b`."""
        from app.enums import IssueStatus
        from app.schemas.issue import IssueCreate, IssueUpdate
        from app.services.issue_service import IssueService

        group, (a, b) = await self._rr_group(test_project.id, RitualTrigger.TICKET_CLAIM, ["a", "b"])
        rituals, issues = RitualService(), IssueService()
        unclaimed = await issues.create(IssueCreate(title="u", project_id=test_project.id), test_project, test_user.id)
        await rituals.attest_for_issue(a, unclaimed.id, test_user.id, note="done")
        closed = await issues.update(
            unclaimed, IssueUpdate(status=IssueStatus.DONE), user_id=test_user.id, is_human_request=False,
        )
        assert closed.status == IssueStatus.DONE
        assert await self._pointer(group) == a.id

        claimed = await issues.create(IssueCreate(title="c", project_id=test_project.id), test_project, test_user.id)
        await rituals.attest_for_issue(b, claimed.id, test_user.id, note="done")
        claimed = await issues.update(
            claimed, IssueUpdate(status=IssueStatus.IN_PROGRESS), user_id=test_user.id, is_human_request=False,
        )
        assert await self._pointer(group) == b.id
        # Its listing now says `a` (unattested), but a claimed ticket's close is not re-gated.
        assert [r.name for r in await rituals.get_pending_claim_rituals(test_project.id, claimed.id)] == ["a"]
        closed = await issues.update(
            claimed, IssueUpdate(status=IssueStatus.DONE), user_id=test_user.id, is_human_request=False,
        )
        assert closed.status == IssueStatus.DONE
        assert await self._pointer(group) == b.id

    async def test_unclaimed_close_advances_claim_and_close_rotations_once_each(
        self, db, test_project, test_user,
    ):
        """One backlog -> done passes both gates, so it records both
        rotations (CHT-1672): the claim group and the close group each
        move once, to the member this ticket was gated on."""
        from app.enums import IssueStatus
        from app.schemas.issue import IssueCreate, IssueUpdate
        from app.services.issue_service import IssueService

        claim_group, (ca, _cb) = await self._rr_group(test_project.id, RitualTrigger.TICKET_CLAIM, ["ca", "cb"])
        close_group, (xa, _xb) = await self._rr_group(test_project.id, RitualTrigger.TICKET_CLOSE, ["xa", "xb"])
        rituals, issues = RitualService(), IssueService()
        issue = await issues.create(IssueCreate(title="u", project_id=test_project.id), test_project, test_user.id)
        assert [r.name for r in await rituals.get_pending_claim_rituals(test_project.id, issue.id)] == ["ca"]
        assert [r.name for r in await rituals.get_pending_ticket_rituals(test_project.id, issue.id)] == ["xa"]
        await rituals.attest_for_issue(ca, issue.id, test_user.id, note="done")
        await rituals.attest_for_issue(xa, issue.id, test_user.id, note="done")

        closed = await issues.update(
            issue, IssueUpdate(status=IssueStatus.DONE), user_id=test_user.id, is_human_request=False,
        )
        assert closed.status == IssueStatus.DONE
        assert await self._pointer(claim_group) == ca.id
        assert await self._pointer(close_group) == xa.id

    async def _issue(self, project, user, title, **fields):
        from app.schemas.issue import IssueCreate
        from app.services.issue_service import IssueService
        return await IssueService().create(IssueCreate(title=title, project_id=project.id, **fields), project, user.id)

    async def _pointer(self, group):
        from app.oxyde_models.ritual import OxydeRitualGroup
        return (await OxydeRitualGroup.objects.get(id=group.id)).last_selected_ritual_id

    async def test_close_rotation_is_computed_over_the_pre_transition_issue(
        self, db, test_project, test_user,
    ):
        """Members conditioned on `status == todo` gate a todo ticket's
        close. The rotation must be computed before the status flips to
        done, or the conditions match nothing and the pointer never moves
        (review finding on the first cut of CHT-1405)."""
        from app.enums import IssueStatus
        from app.schemas.issue import IssueUpdate
        from app.services.issue_service import IssueService

        group, (a, b) = await self._rr_group(test_project.id, RitualTrigger.TICKET_CLOSE, ["a", "b"])
        for member in (a, b):
            member.conditions = '{"status__eq": "todo"}'
            await member.save(update_fields={"conditions"})
        rituals, issues = RitualService(), IssueService()
        first = await self._issue(test_project, test_user, "first", status=IssueStatus.TODO)
        second = await self._issue(test_project, test_user, "second", status=IssueStatus.TODO)

        assert [r.name for r in await rituals.get_pending_ticket_rituals(test_project.id, first.id)] == ["a"]
        await rituals.attest_for_issue(a, first.id, test_user.id, note="done")
        closed = await issues.update(
            first, IssueUpdate(status=IssueStatus.DONE), user_id=test_user.id, is_human_request=False,
        )
        assert closed.status == IssueStatus.DONE
        assert await self._pointer(group) == a.id
        assert [r.name for r in await rituals.get_pending_ticket_rituals(test_project.id, second.id)] == ["b"]

    async def test_a_blocked_claim_leaves_the_pointer_and_the_limbo_transition_moves_it(
        self, db, test_project, test_user,
    ):
        """Nothing advances until the transition happens: a claim refused
        by the gate leaves the pointer alone; the attestation that clears
        the intent fires the auto-transition, which is what moves it."""
        from app.enums import IssueStatus
        from app.oxyde_models.issue import OxydeIssue
        from app.schemas.issue import IssueUpdate
        from app.services.issue_service import ClaimRitualsError, IssueService

        group, (a, b) = await self._rr_group(test_project.id, RitualTrigger.TICKET_CLAIM, ["a", "b"])
        rituals, issues = RitualService(), IssueService()
        first = await self._issue(test_project, test_user, "first")

        with pytest.raises(ClaimRitualsError):
            await issues.update(
                first, IssueUpdate(status=IssueStatus.IN_PROGRESS), user_id=test_user.id, is_human_request=False,
            )
        assert await self._pointer(group) is None

        await rituals.attest_for_issue(a, first.id, test_user.id, note="done")
        assert (await OxydeIssue.objects.get(id=first.id)).status == IssueStatus.IN_PROGRESS
        assert await self._pointer(group) == a.id

    async def test_concurrent_tickets_stay_pinned_to_the_member_they_were_offered(
        self, db, test_project, test_user,
    ):
        """Two tickets are refused on `a` before either is attested. The
        first attestation moves the pointer to `a`; the second ticket's
        listing, validation and rotation still say `a` -- its intent
        records what it was offered -- so `b` is refused for it and
        nothing is orphaned. The third ticket is the one gated on `b`."""
        from app.enums import IssueStatus
        from app.oxyde_models.issue import OxydeIssue, OxydeTicketLimbo
        from app.schemas.issue import IssueUpdate
        from app.services.issue_service import ClaimRitualsError, IssueService

        group, (a, b) = await self._rr_group(test_project.id, RitualTrigger.TICKET_CLAIM, ["a", "b"])
        rituals, issues = RitualService(), IssueService()
        x = await self._issue(test_project, test_user, "x")
        y = await self._issue(test_project, test_user, "y")
        z = await self._issue(test_project, test_user, "z")
        for ticket in (x, y):
            with pytest.raises(ClaimRitualsError):
                await issues.update(
                    ticket, IssueUpdate(status=IssueStatus.IN_PROGRESS), user_id=test_user.id, is_human_request=False,
                )

        await rituals.attest_for_issue(a, x.id, test_user.id, note="x")
        assert await self._pointer(group) == a.id

        assert [r.name for r in await rituals.get_pending_claim_rituals(test_project.id, y.id)] == ["a"]
        with pytest.raises(ValueError, match="choose 'a' instead"):
            await rituals.attest_for_issue(b, y.id, test_user.id, note="y")
        await rituals.attest_for_issue(a, y.id, test_user.id, note="y")
        assert (await OxydeIssue.objects.get(id=y.id)).status == IssueStatus.IN_PROGRESS
        assert await OxydeTicketLimbo.objects.filter(issue_id=y.id, cleared_at=None).all() == []
        assert await self._pointer(group) == a.id

        assert [r.name for r in await rituals.get_pending_claim_rituals(test_project.id, z.id)] == ["b"]

    async def test_a_human_bypassing_the_gate_does_not_advance(self, db, test_project, test_user):
        """With human_rituals_required off (the default) a human claim
        consults no gate, so no member gated it and the rotation stays."""
        from app.enums import IssueStatus
        from app.schemas.issue import IssueUpdate
        from app.services.issue_service import IssueService

        group, (a, b) = await self._rr_group(test_project.id, RitualTrigger.TICKET_CLAIM, ["a", "b"])
        assert test_project.human_rituals_required is False
        first = await self._issue(test_project, test_user, "first")

        claimed = await IssueService().update(
            first, IssueUpdate(status=IssueStatus.IN_PROGRESS), user_id=test_user.id, is_human_request=True,
        )
        assert claimed.status == IssueStatus.IN_PROGRESS
        assert await self._pointer(group) is None


@pytest.mark.asyncio
class TestArtifactBinding:
    """CHT-1359: a ritual with `artifact` set binds its attestation to a
    real, verified artifact. Before this, "wrote the retro" cleared the
    ritual whether or not a retro existed."""

    async def _ritual(self, project_id, trigger, artifact, name="bound"):
        return await OxydeRitual.objects.create(
            project_id=project_id, name=name, prompt="p", trigger=trigger,
            approval_mode=ApprovalMode.AUTO, note_required=False, artifact=artifact,
        )

    async def _document(self, team_id, author_id, created_at=None, title="retro"):
        from app.oxyde_models.document import OxydeDocument
        doc = await OxydeDocument.objects.create(team_id=team_id, author_id=author_id, title=title, content="c")
        if created_at is not None:
            doc.created_at = created_at
            await doc.save(update_fields={"created_at"})
        return doc

    async def _activated(self, sprint, when):
        sprint.activated_at = when
        await sprint.save(update_fields={"activated_at"})
        return sprint

    async def test_a_document_ritual_needs_the_attesters_document_from_this_sprint(
        self, db, test_project, test_team, test_user, test_user2, test_sprint,
    ):
        from datetime import timedelta
        from app.enums import RitualArtifact

        now = datetime.now(timezone.utc)
        await self._activated(test_sprint, now - timedelta(hours=1))
        ritual = await self._ritual(test_project.id, RitualTrigger.EVERY_SPRINT, RitualArtifact.DOCUMENT)
        service = RitualService()

        with pytest.raises(ValueError, match="requires a document"):
            await service.attest(ritual, test_sprint.id, test_user.id, note="wrote it")
        with pytest.raises(ValueError, match="not found"):
            await service.attest(ritual, test_sprint.id, test_user.id, note="n", document_id="no-such-doc")
        theirs = await self._document(test_team.id, test_user2.id)
        with pytest.raises(ValueError, match="is not yours"):
            await service.attest(ritual, test_sprint.id, test_user.id, note="n", document_id=theirs.id)
        old = await self._document(test_team.id, test_user.id, created_at=now - timedelta(days=3), title="last sprint's")
        with pytest.raises(ValueError, match="predates the sprint's activation"):
            await service.attest(ritual, test_sprint.id, test_user.id, note="n", document_id=old.id)
        assert await service.get_attestation(ritual.id, test_sprint.id) is None

        mine = await self._document(test_team.id, test_user.id)
        attestation = await service.attest(ritual, test_sprint.id, test_user.id, note="n", document_id=mine.id)
        assert attestation.artifact_ref == mine.id
        assert attestation.approved_at is not None

    async def test_a_sprint_without_an_activation_time_only_checks_authorship(
        self, db, test_project, test_team, test_user, test_sprint,
    ):
        """Sprints from before CHT-1366 carry no activated_at; the document
        still has to be the attester's own."""
        from datetime import timedelta
        from app.enums import RitualArtifact

        assert test_sprint.activated_at is None
        ritual = await self._ritual(test_project.id, RitualTrigger.EVERY_SPRINT, RitualArtifact.DOCUMENT)
        old = await self._document(
            test_team.id, test_user.id, created_at=datetime.now(timezone.utc) - timedelta(days=30),
        )
        attestation = await RitualService().attest(ritual, test_sprint.id, test_user.id, document_id=old.id)
        assert attestation.artifact_ref == old.id

    async def test_a_url_ritual_needs_a_url(self, db, test_project, test_user, test_sprint):
        from app.enums import RitualArtifact

        ritual = await self._ritual(test_project.id, RitualTrigger.EVERY_SPRINT, RitualArtifact.URL)
        service = RitualService()
        with pytest.raises(ValueError, match="requires a URL"):
            await service.attest(ritual, test_sprint.id, test_user.id, note="see PR")
        with pytest.raises(ValueError, match="requires a URL"):
            await service.attest(ritual, test_sprint.id, test_user.id, note="see PR", url="github.com/x/pull/1")
        attestation = await service.attest(
            ritual, test_sprint.id, test_user.id, note="see PR", url=" https://github.com/x/pull/1#issuecomment-2 ",
        )
        assert attestation.artifact_ref == "https://github.com/x/pull/1#issuecomment-2"

    async def test_a_ticket_ritual_needs_a_document_written_after_the_ticket(
        self, db, test_project, test_team, test_user, test_issue,
    ):
        from datetime import timedelta
        from app.enums import RitualArtifact

        ritual = await self._ritual(test_project.id, RitualTrigger.TICKET_CLOSE, RitualArtifact.DOCUMENT)
        service = RitualService()
        before = await self._document(
            test_team.id, test_user.id, created_at=test_issue.created_at - timedelta(minutes=1),
        )
        with pytest.raises(ValueError, match="predates the ticket"):
            await service.attest_for_issue(ritual, test_issue.id, test_user.id, document_id=before.id)
        after = await self._document(test_team.id, test_user.id)
        attestation = await service.attest_for_issue(ritual, test_issue.id, test_user.id, document_id=after.id)
        assert attestation.artifact_ref == after.id

    async def test_gate_completion_is_bound_the_same_way(
        self, db, test_project, test_team, test_user, test_issue, test_sprint,
    ):
        from app.enums import RitualArtifact

        ticket = await self._ritual(test_project.id, RitualTrigger.TICKET_CLOSE, RitualArtifact.URL, name="ticket-gate")
        ticket.approval_mode = ApprovalMode.GATE
        await ticket.save(update_fields={"approval_mode"})
        sprint = await self._ritual(test_project.id, RitualTrigger.EVERY_SPRINT, RitualArtifact.DOCUMENT, name="sprint-gate")
        sprint.approval_mode = ApprovalMode.GATE
        await sprint.save(update_fields={"approval_mode"})
        service = RitualService()

        with pytest.raises(ValueError, match="requires a URL"):
            await service.complete_gate_ritual_for_issue(ticket, test_issue.id, test_user.id, note="ok")
        done = await service.complete_gate_ritual_for_issue(
            ticket, test_issue.id, test_user.id, note="ok", url="https://example.com/review",
        )
        assert done.artifact_ref == "https://example.com/review"

        with pytest.raises(ValueError, match="requires a document"):
            await service.complete_gate_ritual(sprint, test_sprint.id, test_user.id, note="ok")
        mine = await self._document(test_team.id, test_user.id)
        done = await service.complete_gate_ritual(sprint, test_sprint.id, test_user.id, note="ok", document_id=mine.id)
        assert done.artifact_ref == mine.id

    async def test_an_unbound_ritual_records_no_artifact(self, db, test_project, test_user, test_sprint):
        """artifact_ref is always a verified reference: a ritual without an
        artifact stores nothing, whatever the caller offered."""
        ritual = await self._ritual(test_project.id, RitualTrigger.EVERY_SPRINT, None)
        attestation = await RitualService().attest(ritual, test_sprint.id, test_user.id, note="n", url="https://x/y")
        assert attestation.artifact_ref is None

    async def test_a_document_from_another_team_is_not_found(
        self, db, test_project, test_user, test_sprint,
    ):
        """Neither existence nor title of another team's document is
        confirmed: the error is the same as for an unknown id."""
        from app.enums import RitualArtifact
        from app.oxyde_models.team import OxydeTeam

        other = await OxydeTeam.objects.create(name="Other", key="OTH")
        theirs = await self._document(other.id, test_user.id, title="secret plan")
        ritual = await self._ritual(test_project.id, RitualTrigger.EVERY_SPRINT, RitualArtifact.DOCUMENT)
        with pytest.raises(ValueError, match="not found") as refused:
            await RitualService().attest(ritual, test_sprint.id, test_user.id, document_id=theirs.id)
        assert "secret plan" not in str(refused.value)

    async def test_a_document_is_the_artifact_of_one_attestation_only(
        self, db, test_project, test_team, test_user, test_issue,
    ):
        """One closing-notes document cannot close every ticket; retrying
        the same attestation with the same document still passes."""
        from app.enums import RitualArtifact
        from app.schemas.issue import IssueCreate
        from app.services.issue_service import IssueService

        ritual = await self._ritual(test_project.id, RitualTrigger.TICKET_CLOSE, RitualArtifact.DOCUMENT)
        other_ritual = await self._ritual(
            test_project.id, RitualTrigger.TICKET_CLOSE, RitualArtifact.DOCUMENT, name="also-bound",
        )
        second = await IssueService().create(
            IssueCreate(title="second", project_id=test_project.id), test_project, test_user.id,
        )
        notes = await self._document(test_team.id, test_user.id, title="closing notes")
        service = RitualService()
        first = await service.attest_for_issue(ritual, test_issue.id, test_user.id, document_id=notes.id)
        assert first.artifact_ref == notes.id
        again = await service.attest_for_issue(ritual, test_issue.id, test_user.id, document_id=notes.id)
        assert again.id == first.id
        with pytest.raises(ValueError, match="already the artifact of another attestation"):
            await service.attest_for_issue(ritual, second.id, test_user.id, document_id=notes.id)
        with pytest.raises(ValueError, match="already the artifact of another attestation"):
            await service.attest_for_issue(other_ritual, test_issue.id, test_user.id, document_id=notes.id)

    async def test_a_url_needs_a_scheme_and_a_host(self, db, test_project, test_user, test_sprint):
        from app.enums import RitualArtifact

        ritual = await self._ritual(test_project.id, RitualTrigger.EVERY_SPRINT, RitualArtifact.URL)
        for bad in ("https://", "http://  ", "https://#", "ftp://host/x", "example.com/pr/1"):
            with pytest.raises(ValueError, match="requires a URL"):
                await RitualService().attest(ritual, test_sprint.id, test_user.id, url=bad)

    async def test_an_explicit_null_unsets_the_artifact(self, client, auth_headers, db, test_project):
        created = await client.post(
            f"/api/projects/{test_project.id}/rituals", headers=auth_headers,
            json={"name": "retro", "prompt": "write it", "artifact": "document"},
        )
        cleared = await client.patch(
            f"/api/rituals/{created.json()['id']}", headers=auth_headers, json={"artifact": None},
        )
        assert cleared.status_code == 200, cleared.text
        assert cleared.json()["artifact"] is None
        untouched = await client.patch(
            f"/api/rituals/{created.json()['id']}", headers=auth_headers, json={"name": "retro2"},
        )
        assert untouched.json()["artifact"] is None

    async def test_the_api_carries_the_artifact_both_ways(
        self, client, auth_headers, db, test_project, test_team, test_user, test_issue,
    ):
        """document_id in the request body reaches the service; artifact on
        the ritual and artifact_ref on the attestation come back out."""
        from app.enums import RitualArtifact

        ritual = await self._ritual(test_project.id, RitualTrigger.TICKET_CLOSE, RitualArtifact.DOCUMENT)
        listed = await client.get(f"/api/projects/{test_project.id}/rituals", headers=auth_headers)
        assert [r["artifact"] for r in listed.json() if r["id"] == ritual.id] == ["document"]

        refused = await client.post(
            f"/api/rituals/{ritual.id}/attest-issue/{test_issue.id}", headers=auth_headers, json={"note": "n"},
        )
        assert refused.status_code == 400
        assert "requires a document" in refused.json()["detail"]

        mine = await self._document(test_team.id, test_user.id)
        ok = await client.post(
            f"/api/rituals/{ritual.id}/attest-issue/{test_issue.id}", headers=auth_headers,
            json={"note": "n", "document_id": mine.id},
        )
        assert ok.status_code == 200, ok.text
        assert ok.json()["artifact_ref"] == mine.id

    async def test_a_ritual_can_declare_its_artifact_through_the_api(
        self, client, auth_headers, db, test_project,
    ):
        created = await client.post(
            f"/api/projects/{test_project.id}/rituals", headers=auth_headers,
            json={"name": "retro", "prompt": "write it", "artifact": "document"},
        )
        assert created.status_code == 201, created.text
        assert created.json()["artifact"] == "document"
        updated = await client.patch(
            f"/api/rituals/{created.json()['id']}", headers=auth_headers, json={"artifact": "url"},
        )
        assert updated.status_code == 200, updated.text
        assert updated.json()["artifact"] == "url"
