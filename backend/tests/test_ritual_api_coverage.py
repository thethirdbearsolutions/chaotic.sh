"""Tests for ritual API edge cases and access control (CHT-886).

Covers uncovered lines in rituals.py: group management, attestation flows,
ritual CRUD access control. All via HTTP client.
"""
import datetime
import pytest
import pytest_asyncio
from app.oxyde_models.team import OxydeTeam, OxydeTeamMember
from app.oxyde_models.user import OxydeUser
from app.oxyde_models.ritual import OxydeRitual, OxydeRitualAttestation
from app.enums import TeamRole, RitualTrigger, ApprovalMode
from app.oxyde_models.sprint import OxydeSprint
from app.utils.security import get_password_hash, create_access_token
from app.services import sprint_rotation
from app.services.ritual_selection import is_pending


@pytest_asyncio.fixture
async def other_team(db):
    """Team that test_user is NOT a member of."""
    team = await OxydeTeam.objects.create(name="Ritual Other Team", key="ROT", description="Other team")
    return team


@pytest_asyncio.fixture
async def non_admin_user(db, test_team):
    """User on test_team but as MEMBER (not admin)."""
    user = await OxydeUser.objects.create(
        email="member@example.com",
        hashed_password=get_password_hash("testpassword123"),
        name="Member User",
    )
    member = await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=user.id, role=TeamRole.MEMBER)
    return user


@pytest_asyncio.fixture
async def non_admin_headers(non_admin_user):
    """Auth headers for non-admin user."""
    token = create_access_token(data={"sub": non_admin_user.id})
    return {"Authorization": f"Bearer {token}"}


@pytest_asyncio.fixture
async def test_ritual(db, test_project):
    """Create a test ritual."""
    ritual = await OxydeRitual.objects.create(
        project_id=test_project.id,
        name="test-ritual",
        prompt="Test ritual prompt",
        trigger=RitualTrigger.EVERY_SPRINT,
        approval_mode=ApprovalMode.AUTO,
    )
    return ritual


@pytest.mark.asyncio
class TestRitualGroupCRUD:
    """Test ritual group create/read/update/delete."""

    async def test_create_ritual_group(
        self, client, auth_headers, test_project
    ):
        """POST /rituals/groups creates a group."""
        response = await client.post(
            f"/api/rituals/groups?project_id={test_project.id}",
            headers=auth_headers,
            json={"name": "Test Group", "selection_mode": "random_one"},
        )
        assert response.status_code == 201
        data = response.json()
        assert data["name"] == "Test Group"
        assert data["selection_mode"] == "random_one"

    async def test_create_ritual_group_non_admin(
        self, client, non_admin_headers, test_project
    ):
        """POST /rituals/groups returns 403 for non-admin."""
        response = await client.post(
            f"/api/rituals/groups?project_id={test_project.id}",
            headers=non_admin_headers,
            json={"name": "Unauthorized Group"},
        )
        assert response.status_code == 403
        assert "Only admins" in response.json()["detail"]

    async def test_list_ritual_groups(
        self, client, auth_headers, test_project
    ):
        """GET /rituals/groups lists groups."""
        # Create one first
        await client.post(
            f"/api/rituals/groups?project_id={test_project.id}",
            headers=auth_headers,
            json={"name": "Listed Group"},
        )
        response = await client.get(
            f"/api/rituals/groups?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        assert len(response.json()) >= 1

    async def test_get_ritual_group(
        self, client, auth_headers, test_project
    ):
        """GET /rituals/groups/{id} returns the group."""
        create_resp = await client.post(
            f"/api/rituals/groups?project_id={test_project.id}",
            headers=auth_headers,
            json={"name": "Get Group"},
        )
        group_id = create_resp.json()["id"]

        response = await client.get(
            f"/api/rituals/groups/{group_id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        assert response.json()["name"] == "Get Group"

    async def test_get_ritual_group_not_found(
        self, client, auth_headers
    ):
        """GET /rituals/groups/{id} returns 404 for nonexistent group."""
        response = await client.get(
            "/api/rituals/groups/00000000-0000-0000-0000-000000000002",
            headers=auth_headers,
        )
        assert response.status_code == 404

    async def test_update_ritual_group(
        self, client, auth_headers, test_project
    ):
        """PATCH /rituals/groups/{id} updates the group."""
        create_resp = await client.post(
            f"/api/rituals/groups?project_id={test_project.id}",
            headers=auth_headers,
            json={"name": "Original Name"},
        )
        group_id = create_resp.json()["id"]

        response = await client.patch(
            f"/api/rituals/groups/{group_id}",
            headers=auth_headers,
            json={"name": "Updated Name"},
        )
        assert response.status_code == 200
        assert response.json()["name"] == "Updated Name"

    async def test_update_ritual_group_not_found(
        self, client, auth_headers
    ):
        """PATCH /rituals/groups/{id} returns 404 for nonexistent group."""
        response = await client.patch(
            "/api/rituals/groups/00000000-0000-0000-0000-000000000002",
            headers=auth_headers,
            json={"name": "Nope"},
        )
        assert response.status_code == 404

    async def test_update_ritual_group_non_admin(
        self, client, auth_headers, non_admin_headers, test_project
    ):
        """PATCH /rituals/groups/{id} returns 403 for non-admin."""
        create_resp = await client.post(
            f"/api/rituals/groups?project_id={test_project.id}",
            headers=auth_headers,
            json={"name": "Admin Group"},
        )
        group_id = create_resp.json()["id"]

        response = await client.patch(
            f"/api/rituals/groups/{group_id}",
            headers=non_admin_headers,
            json={"name": "Hacked"},
        )
        assert response.status_code == 403

    async def test_delete_ritual_group(
        self, client, auth_headers, test_project
    ):
        """DELETE /rituals/groups/{id} deletes the group."""
        create_resp = await client.post(
            f"/api/rituals/groups?project_id={test_project.id}",
            headers=auth_headers,
            json={"name": "Delete Me"},
        )
        group_id = create_resp.json()["id"]

        response = await client.delete(
            f"/api/rituals/groups/{group_id}",
            headers=auth_headers,
        )
        assert response.status_code == 204

        # Verify it's gone
        get_resp = await client.get(
            f"/api/rituals/groups/{group_id}",
            headers=auth_headers,
        )
        assert get_resp.status_code == 404

    async def test_delete_ritual_group_not_found(
        self, client, auth_headers
    ):
        """DELETE /rituals/groups/{id} returns 404 for nonexistent group."""
        response = await client.delete(
            "/api/rituals/groups/00000000-0000-0000-0000-000000000002",
            headers=auth_headers,
        )
        assert response.status_code == 404

    async def test_delete_ritual_group_non_admin(
        self, client, auth_headers, non_admin_headers, test_project
    ):
        """DELETE /rituals/groups/{id} returns 403 for non-admin."""
        create_resp = await client.post(
            f"/api/rituals/groups?project_id={test_project.id}",
            headers=auth_headers,
            json={"name": "Protected Group"},
        )
        group_id = create_resp.json()["id"]

        response = await client.delete(
            f"/api/rituals/groups/{group_id}",
            headers=non_admin_headers,
        )
        assert response.status_code == 403


@pytest.mark.asyncio
class TestRitualCRUD:
    """Test ritual create/read/update/delete edge cases."""

    async def test_create_ritual(
        self, client, auth_headers, test_project
    ):
        """POST /rituals creates a ritual."""
        response = await client.post(
            f"/api/projects/{test_project.id}/rituals",
            headers=auth_headers,
            json={
                "name": "new-ritual",
                "prompt": "Do something important",
                "trigger": "every_sprint",
                "approval_mode": "auto",
            },
        )
        assert response.status_code == 201
        data = response.json()
        assert data["name"] == "new-ritual"

    async def test_create_ritual_non_admin(
        self, client, non_admin_headers, test_project
    ):
        """POST /rituals returns 403 for non-admin."""
        response = await client.post(
            f"/api/projects/{test_project.id}/rituals",
            headers=non_admin_headers,
            json={
                "name": "unauthorized-ritual",
                "prompt": "Should fail",
            },
        )
        assert response.status_code == 403

    async def test_get_ritual(
        self, client, auth_headers, test_ritual
    ):
        """GET /rituals/{id} returns the ritual."""
        response = await client.get(
            f"/api/rituals/{test_ritual.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        assert response.json()["name"] == "test-ritual"

    async def test_get_ritual_not_found(
        self, client, auth_headers
    ):
        """GET /rituals/{id} returns 404 for nonexistent ritual."""
        response = await client.get(
            "/api/rituals/00000000-0000-0000-0000-000000000000",
            headers=auth_headers,
        )
        assert response.status_code == 404

    async def test_delete_ritual(
        self, client, auth_headers, test_project
    ):
        """DELETE /rituals/{id} deletes the ritual."""
        create_resp = await client.post(
            f"/api/projects/{test_project.id}/rituals",
            headers=auth_headers,
            json={"name": "delete-me", "prompt": "Temporary ritual"},
        )
        ritual_id = create_resp.json()["id"]

        response = await client.delete(
            f"/api/rituals/{ritual_id}",
            headers=auth_headers,
        )
        assert response.status_code == 204

    async def test_delete_ritual_non_admin(
        self, client, non_admin_headers, test_ritual
    ):
        """DELETE /rituals/{id} returns 403 for non-admin."""
        response = await client.delete(
            f"/api/rituals/{test_ritual.id}",
            headers=non_admin_headers,
        )
        assert response.status_code == 403

    async def test_update_ritual(
        self, client, auth_headers, test_ritual
    ):
        """PATCH /rituals/{id} updates the ritual."""
        response = await client.patch(
            f"/api/rituals/{test_ritual.id}",
            headers=auth_headers,
            json={"prompt": "Updated prompt"},
        )
        assert response.status_code == 200
        assert response.json()["prompt"] == "Updated prompt"

    async def test_update_ritual_non_admin(
        self, client, non_admin_headers, test_ritual
    ):
        """PATCH /rituals/{id} returns 403 for non-admin."""
        response = await client.patch(
            f"/api/rituals/{test_ritual.id}",
            headers=non_admin_headers,
            json={"prompt": "Hacked"},
        )
        assert response.status_code == 403

    async def test_get_ritual_unauthenticated(self, client, test_ritual):
        """GET /rituals/{id} returns 401 without auth headers."""
        response = await client.get(f"/api/rituals/{test_ritual.id}")
        assert response.status_code == 401


@pytest.mark.asyncio
class TestRitualAttestationFlow:
    """Test the full ritual attestation lifecycle via API."""

    async def test_attest_and_list_pending(
        self, client, auth_headers, test_project, test_issue, db
    ):
        """Attest a ticket-close ritual for an issue and check pending status."""
        # Create a ticket-close ritual
        ticket_ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="close-ritual",
            prompt="What did you learn?",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.AUTO,
            note_required=True,
        )

        # Attest
        response = await client.post(
            f"/api/rituals/{ticket_ritual.id}/attest-issue/{test_issue.id}",
            headers=auth_headers,
            json={"note": "Learned something valuable"},
        )
        assert response.status_code == 200

        # Check pending ticket rituals
        response = await client.get(
            f"/api/rituals/issue/{test_issue.id}/pending",
            headers=auth_headers,
        )
        assert response.status_code == 200

    async def test_attest_ritual_not_found(
        self, client, auth_headers, test_issue
    ):
        """POST /rituals/{id}/attest-issue/{id} returns 404 for nonexistent ritual."""
        response = await client.post(
            f"/api/rituals/00000000-0000-0000-0000-000000000000/attest-issue/{test_issue.id}",
            headers=auth_headers,
            json={"note": "Should fail"},
        )
        assert response.status_code == 404

    async def test_attest_ritual_cross_team_denied(
        self, client, db, test_project, test_issue, other_team
    ):
        """POST /rituals/{id}/attest-issue/{id} returns 404 for non-team-member."""
        # Create user on other_team
        other_user = await OxydeUser.objects.create(
            email="attest-other@example.com",
            hashed_password=get_password_hash("test"),
            name="Attest Other",
        )
        member = await OxydeTeamMember.objects.create(team_id=other_team.id, user_id=other_user.id, role=TeamRole.OWNER)
        token = create_access_token(data={"sub": other_user.id})
        other_headers = {"Authorization": f"Bearer {token}"}

        ticket_ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="cross-team-ritual",
            prompt="Cross team test",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.AUTO,
        )

        response = await client.post(
            f"/api/rituals/{ticket_ritual.id}/attest-issue/{test_issue.id}",
            headers=other_headers,
            json={"note": "Should be denied"},
        )
        assert response.status_code == 404


@pytest.mark.asyncio
class TestLimboStatus:
    """Test limbo status endpoint."""

    async def test_get_limbo_status(
        self, client, auth_headers, test_project
    ):
        """GET /rituals/limbo returns limbo status."""
        response = await client.get(
            f"/api/rituals/limbo?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert "in_limbo" in data

    async def test_get_pending_gates(
        self, client, auth_headers, test_project
    ):
        """GET /rituals/pending-gates returns pending gate issues."""
        response = await client.get(
            f"/api/rituals/pending-gates?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        assert isinstance(response.json(), list)

    async def test_get_pending_approvals(
        self, client, auth_headers, test_project
    ):
        """GET /rituals/pending-approvals returns pending approval issues."""
        response = await client.get(
            f"/api/rituals/pending-approvals?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        assert isinstance(response.json(), list)


@pytest_asyncio.fixture
async def agent_user(db, test_team):
    """Agent user on test_team (admin)."""
    user = await OxydeUser.objects.create(
        email="agent@example.com",
        hashed_password=get_password_hash("testpassword123"),
        name="Agent User",
        is_agent=True,
        agent_team_id=test_team.id,
    )
    member = await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=user.id, role=TeamRole.OWNER)
    return user


@pytest_asyncio.fixture
async def agent_headers(agent_user):
    """Auth headers for agent user."""
    token = create_access_token(data={"sub": agent_user.id})
    return {"Authorization": f"Bearer {token}"}


@pytest_asyncio.fixture
async def limbo_sprint(db, test_project):
    """Sprint in limbo state for test_project."""
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Limbo Sprint",
        description="Sprint in limbo",
        limbo=True,
    )
    return sprint


@pytest.mark.asyncio
class TestPendingApprovalsEdgeCases:
    """Test pending-approvals endpoint edge cases (lines 221, 227)."""

    async def test_pending_approvals_project_not_found(
        self, client, auth_headers
    ):
        """GET /rituals/pending-approvals returns 404 for nonexistent project."""
        response = await client.get(
            "/api/rituals/pending-approvals?project_id=00000000-0000-0000-0000-000000000008",
            headers=auth_headers,
        )
        assert response.status_code == 404
        assert "Project not found" in response.json()["detail"]

    async def test_pending_approvals_non_member(
        self, client, db, test_project, other_team
    ):
        """GET /rituals/pending-approvals returns 404 for non-team-member."""
        other_user = await OxydeUser.objects.create(
            email="pending-other@example.com",
            hashed_password=get_password_hash("test"),
            name="Other User",
        )
        member = await OxydeTeamMember.objects.create(team_id=other_team.id, user_id=other_user.id, role=TeamRole.OWNER)
        token = create_access_token(data={"sub": other_user.id})
        other_headers = {"Authorization": f"Bearer {token}"}

        response = await client.get(
            f"/api/rituals/pending-approvals?project_id={test_project.id}",
            headers=other_headers,
        )
        assert response.status_code == 404
        assert response.json()["detail"] == "Project not found"


@pytest.mark.asyncio
class TestLimboWithCompletedRituals:
    """Test limbo status with completed rituals (lines 150-153)."""

    async def test_limbo_shows_completed_rituals(
        self, client, auth_headers, db, test_project, test_user, limbo_sprint
    ):
        """GET /rituals/limbo includes completed ritual attestation details."""
        # CHT-1278: check_limbo self-heals a limbo with zero pending
        # rituals. This ritual is about to be fully attested+approved
        # (not pending), so add a second, genuinely-pending ritual to
        # keep the sprint in limbo long enough to inspect the response.
        await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-keeper-ritual",
            prompt="Keeps the sprint in limbo",
            trigger=RitualTrigger.EVERY_SPRINT,
        )

        # Create an EVERY_SPRINT ritual
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="sprint-ritual",
            prompt="Do the thing",
            trigger=RitualTrigger.EVERY_SPRINT,
            approval_mode=ApprovalMode.AUTO,
        )

        # Create an attestation for this ritual+sprint (marking it completed)
        attestation = await OxydeRitualAttestation.objects.create(
            ritual_id=ritual.id,
            sprint_id=limbo_sprint.id,
            attested_by=test_user.id,
            note="Done",
            approved_at=datetime.datetime.now(datetime.timezone.utc),
        )

        response = await client.get(
            f"/api/rituals/limbo?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert data["in_limbo"] is True
        assert len(data["completed_rituals"]) >= 1
        completed = data["completed_rituals"][0]
        assert completed["name"] == "sprint-ritual"
        assert completed["attestation"] is not None
        assert completed["attestation"]["note"] == "Done"
        assert completed["attestation"]["approved_at"] is not None


@pytest.mark.asyncio
class TestAttestIssueEdgeCases:
    """Test attest-issue endpoint edge cases (lines 471-472)."""

    async def test_attest_wrong_trigger_type(
        self, client, auth_headers, db, test_project, test_issue
    ):
        """POST attest-issue with EVERY_SPRINT ritual returns 400."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="sprint-only",
            prompt="Sprint ritual",
            trigger=RitualTrigger.EVERY_SPRINT,
            approval_mode=ApprovalMode.AUTO,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/attest-issue/{test_issue.id}",
            headers=auth_headers,
            json={"note": "Should fail"},
        )
        assert response.status_code == 400
        assert "not a ticket-level ritual" in response.json()["detail"]


@pytest.mark.asyncio
class TestSprintLevelAttestEdgeCases:
    """Test sprint-level attest endpoint edge cases (lines 1044, 1071-1072)."""

    async def test_attest_wrong_trigger_type(
        self, client, auth_headers, db, test_project, limbo_sprint
    ):
        """POST /{ritual_id}/attest with TICKET_CLOSE ritual returns 400."""
        # CHT-1278: check_limbo self-heals a limbo with zero pending
        # rituals -- a TICKET_CLOSE ritual never counts as pending, so
        # add a genuinely-pending EVERY_SPRINT ritual to keep the sprint
        # in limbo long enough to reach the wrong-trigger validation.
        await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-keeper-ritual",
            prompt="Keeps the sprint in limbo",
            trigger=RitualTrigger.EVERY_SPRINT,
        )
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="ticket-ritual",
            prompt="Ticket ritual",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.AUTO,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/attest?project_id={test_project.id}",
            headers=auth_headers,
            json={"note": "Should fail"},
        )
        assert response.status_code == 400
        assert "not a sprint-level ritual" in response.json()["detail"]

    async def test_attest_not_in_limbo(
        self, client, auth_headers, db, test_project
    ):
        """POST /{ritual_id}/attest without limbo returns 400."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="no-limbo-ritual",
            prompt="No limbo",
            trigger=RitualTrigger.EVERY_SPRINT,
            approval_mode=ApprovalMode.AUTO,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/attest?project_id={test_project.id}",
            headers=auth_headers,
            json={"note": "Should fail"},
        )
        assert response.status_code == 400
        assert "not in limbo" in response.json()["detail"]

    async def test_attest_gate_ritual_rejected(
        self, client, auth_headers, db, test_project, limbo_sprint
    ):
        """POST /{ritual_id}/attest with GATE ritual returns 403."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-ritual",
            prompt="Gate",
            trigger=RitualTrigger.EVERY_SPRINT,
            approval_mode=ApprovalMode.GATE,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/attest?project_id={test_project.id}",
            headers=auth_headers,
            json={"note": "Should fail"},
        )
        assert response.status_code == 403
        assert "gate mode" in response.json()["detail"].lower()


@pytest.mark.asyncio
class TestAgentApprovalDenied:
    """Test agent cannot approve attestations (line 1115)."""

    async def test_agent_cannot_approve(
        self, client, agent_headers, agent_user, db, test_project, limbo_sprint
    ):
        """POST /{ritual_id}/approve by agent returns 403."""
        # Scoped to the team, so it sees the ritual (CHT-1785).
        agent_user.agent_team_id = test_project.team_id
        await agent_user.save(update_fields={"agent_team_id"})
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="review-ritual",
            prompt="Review this",
            trigger=RitualTrigger.EVERY_SPRINT,
            approval_mode=ApprovalMode.REVIEW,
        )

        # Create an unapproved attestation
        attestation = await OxydeRitualAttestation.objects.create(
            ritual_id=ritual.id,
            sprint_id=limbo_sprint.id,
            attested_by=agent_user.id,
            note="Needs approval",
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/approve?project_id={test_project.id}",
            headers=agent_headers,
        )
        assert response.status_code == 403
        assert "Agents cannot approve" in response.json()["detail"]


@pytest.mark.asyncio
class TestCompleteGateEdgeCases:
    """Test complete_gate_ritual edge cases (line 1208)."""

    async def test_complete_gate_wrong_trigger(
        self, client, auth_headers, db, test_project, limbo_sprint
    ):
        """POST /{ritual_id}/complete with TICKET_CLOSE ritual returns 400."""
        # CHT-1278: check_limbo self-heals a limbo with zero pending
        # rituals -- a TICKET_CLOSE ritual never counts as pending, so
        # add a genuinely-pending EVERY_SPRINT ritual to keep the sprint
        # in limbo long enough to reach the wrong-trigger validation.
        await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="gate-keeper-ritual",
            prompt="Keeps the sprint in limbo",
            trigger=RitualTrigger.EVERY_SPRINT,
        )
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="ticket-gate",
            prompt="Wrong trigger",
            trigger=RitualTrigger.TICKET_CLOSE,
            approval_mode=ApprovalMode.GATE,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/complete?project_id={test_project.id}",
            headers=auth_headers,
            json={"note": "Should fail"},
        )
        assert response.status_code == 400
        assert "not a sprint-level ritual" in response.json()["detail"]

    async def test_complete_gate_non_gate_ritual(
        self, client, auth_headers, db, test_project, limbo_sprint
    ):
        """POST /{ritual_id}/complete with AUTO ritual returns 400."""
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id,
            name="auto-ritual",
            prompt="Not gate",
            trigger=RitualTrigger.EVERY_SPRINT,
            approval_mode=ApprovalMode.AUTO,
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/complete?project_id={test_project.id}",
            headers=auth_headers,
            json={"note": "Should fail"},
        )
        assert response.status_code == 400
        assert "not a GATE mode ritual" in response.json()["detail"]


# --- Service-level ritual_service.py coverage tests (CHT-920) ---

@pytest.mark.asyncio
async def test_update_ritual_group_percentage_validation(client, auth_headers, test_project, db):
    """Updating ritual into PERCENTAGE group with invalid percentage raises error (covers L141-153)."""
    from app.oxyde_models.ritual import OxydeRitualGroup
    from app.enums import SelectionMode

    # Create a PERCENTAGE group
    group = await OxydeRitualGroup.objects.create(
        project_id=test_project.id,
        name="pct-group",
        selection_mode=SelectionMode.PERCENTAGE,
    )

    # Create a ritual
    ritual = await OxydeRitual.objects.create(
        project_id=test_project.id,
        name="pct-test-ritual",
        prompt="test",
        trigger=RitualTrigger.EVERY_SPRINT,
        approval_mode=ApprovalMode.AUTO,
    )

    # Try to assign to percentage group without setting percentage
    response = await client.patch(
        f"/api/rituals/{ritual.id}?project_id={test_project.id}",
        headers=auth_headers,
        json={"group_id": group.id, "percentage": 0},
    )
    assert response.status_code == 400
    assert "percentage" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_update_ritual_group_weight_validation(client, auth_headers, test_project, db):
    """Updating ritual into RANDOM_ONE group with zero weight raises error (covers L151-156)."""
    from app.oxyde_models.ritual import OxydeRitualGroup
    from app.enums import SelectionMode

    # Create a RANDOM_ONE group
    group = await OxydeRitualGroup.objects.create(
        project_id=test_project.id,
        name="rng-group",
        selection_mode=SelectionMode.RANDOM_ONE,
    )

    # Create a ritual with zero weight
    ritual = await OxydeRitual.objects.create(
        project_id=test_project.id,
        name="rng-test-ritual",
        prompt="test",
        trigger=RitualTrigger.EVERY_SPRINT,
        approval_mode=ApprovalMode.AUTO,
        weight=0,
    )

    # Try to assign to random_one group with zero weight
    response = await client.patch(
        f"/api/rituals/{ritual.id}?project_id={test_project.id}",
        headers=auth_headers,
        json={"group_id": group.id},
    )
    assert response.status_code == 400
    assert "weight" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_duplicate_group_name_raises(client, auth_headers, test_project, db):
    """Creating a group with duplicate name raises ValueError (covers L203)."""
    from app.oxyde_models.ritual import OxydeRitualGroup
    from app.enums import SelectionMode

    group = await OxydeRitualGroup.objects.create(
        project_id=test_project.id,
        name="unique-group",
        selection_mode=SelectionMode.RANDOM_ONE,
    )

    # Try creating another group with same name
    response = await client.post(
        f"/api/rituals/groups?project_id={test_project.id}",
        headers=auth_headers,
        json={"name": "unique-group", "selection_mode": "random_one"},
    )
    assert response.status_code == 400
    assert "already exists" in response.json()["detail"]


@pytest.mark.asyncio
async def test_evaluate_conditions_empty_conditions(db, test_project, test_user):
    """_evaluate_conditions returns True for empty conditions dict (covers L491)."""
    from app.services.ritual_service import RitualService
    from app.oxyde_models.issue import OxydeIssue

    issue = await OxydeIssue.objects.create(
        project_id=test_project.id,
        title="Test Issue",
        identifier="TST-1",
        number=1,
        creator_id=test_user.id,
    )

    # Attach empty labels list (simulates eager load)
    issue.labels = []

    ritual = await OxydeRitual.objects.create(
        project_id=test_project.id,
        name="empty-cond",
        prompt="test",
        trigger=RitualTrigger.TICKET_CLOSE,
        approval_mode=ApprovalMode.AUTO,
        conditions="{}",
    )

    service = RitualService()
    assert service._evaluate_conditions(ritual, issue) is True


@pytest.mark.asyncio
async def test_evaluate_conditions_invalid_key_format(db, test_project, test_user):
    """_evaluate_conditions returns False for malformed condition key (covers L501)."""
    from app.services.ritual_service import RitualService
    from app.oxyde_models.issue import OxydeIssue

    issue = await OxydeIssue.objects.create(
        project_id=test_project.id,
        title="Test Issue 2",
        identifier="TST-2",
        number=2,
        creator_id=test_user.id,
    )

    # Attach empty labels list (simulates eager load)
    issue.labels = []

    ritual = await OxydeRitual.objects.create(
        project_id=test_project.id,
        name="bad-cond",
        prompt="test",
        trigger=RitualTrigger.TICKET_CLOSE,
        approval_mode=ApprovalMode.AUTO,
        conditions='{"badkey": 1}',
    )

    service = RitualService()
    assert service._evaluate_conditions(ritual, issue) is False


@pytest.mark.asyncio
async def test_pending_ticket_rituals_issue_not_found(db, test_project):
    """get_pending_ticket_rituals returns empty for non-existent issue (covers L574)."""
    from app.services.ritual_service import RitualService

    service = RitualService()
    result = await service.get_pending_ticket_rituals(test_project.id, "00000000-0000-0000-0000-000000000003")
    assert result == []


@pytest.mark.asyncio
async def test_is_ritual_pending_gate_mode(db, test_project, test_user):
    """is_pending returns True for GATE mode without approval (covers L427)."""
    from app.services.ritual_service import RitualService

    ritual = await OxydeRitual.objects.create(
        project_id=test_project.id,
        name="gate-test",
        prompt="test",
        trigger=RitualTrigger.EVERY_SPRINT,
        approval_mode=ApprovalMode.GATE,
    )

    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Gate Sprint",
    )

    # Attestation without approval
    attestation = await OxydeRitualAttestation.objects.create(
        ritual_id=ritual.id,
        sprint_id=sprint.id,
        attested_by=test_user.id,
        attested_at=datetime.datetime.now(datetime.timezone.utc),
        approved_at=None,
    )

    service = RitualService()
    assert is_pending(ritual, attestation) is True


@pytest.mark.asyncio
async def test_pending_claim_rituals_issue_not_found(db, test_project):
    """get_pending_claim_rituals returns empty for non-existent issue (covers L623)."""
    from app.services.ritual_service import RitualService

    service = RitualService()
    result = await service.get_pending_claim_rituals(test_project.id, "00000000-0000-0000-0000-000000000003")
    assert result == []


@pytest.mark.asyncio
async def test_select_random_one_no_seed(db, test_project):
    """select_random_one works without a seed (falls back to the module RNG)."""
    from app.services.ritual_selection import select_random_one

    r1 = await OxydeRitual.objects.create(project_id=test_project.id, name="a", prompt="p", trigger=RitualTrigger.EVERY_SPRINT, approval_mode=ApprovalMode.AUTO, weight=1.0)
    r2 = await OxydeRitual.objects.create(project_id=test_project.id, name="b", prompt="p", trigger=RitualTrigger.EVERY_SPRINT, approval_mode=ApprovalMode.AUTO, weight=1.0)

    assert select_random_one([r1, r2], seed=None) in [r1, r2]


@pytest.mark.asyncio
async def test_select_round_robin_empty(db, test_project):
    """select_round_robin returns None for an empty list."""
    from app.services.ritual_selection import select_round_robin
    from app.oxyde_models.ritual import OxydeRitualGroup
    from app.enums import SelectionMode

    group = await OxydeRitualGroup.objects.create(project_id=test_project.id, name="rr", selection_mode=SelectionMode.ROUND_ROBIN)

    assert select_round_robin(group, []) is None


@pytest.mark.asyncio
async def test_select_percentage_no_seed(db, test_project):
    """select_by_percentage works without a seed."""
    from app.services.ritual_selection import select_by_percentage

    r1 = await OxydeRitual.objects.create(project_id=test_project.id, name="a", prompt="p", trigger=RitualTrigger.EVERY_SPRINT, approval_mode=ApprovalMode.AUTO, percentage=100.0)

    assert r1 in select_by_percentage([r1], seed=None)


@pytest.mark.asyncio
async def test_selection_includes_orphans_of_a_deleted_group(db, test_project):
    """A ritual whose group row is gone counts as ungrouped: the service's
    one-query group load finds nothing for it and select() passes it
    through."""
    from app.services.ritual_service import RitualService
    from oxyde import execute_raw

    # Insert a ritual with a non-existent group_id using raw SQL to bypass FK checks
    import uuid
    ritual_id = str(uuid.uuid4())
    now = datetime.datetime.now(datetime.timezone.utc).isoformat()
    await execute_raw("PRAGMA foreign_keys = OFF", [])
    await execute_raw(
        "INSERT INTO rituals (id, project_id, name, prompt, \"trigger\", approval_mode, group_id, is_active, weight, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [ritual_id, test_project.id, "orphan", "p", "EVERY_SPRINT", "AUTO", "00000000-0000-0000-0000-000000000002", True, 1.0, now, now],
    )
    await execute_raw("PRAGMA foreign_keys = ON", [])

    r1 = await OxydeRitual.objects.get(id=ritual_id)

    service = RitualService()
    assert await sprint_rotation.load_groups([r1]) == {}
    assert r1 in (await sprint_rotation._offer([r1], "s1")).chosen


@pytest.mark.asyncio
async def test_selection_skips_a_group_with_no_active_rituals(db, test_project):
    """A group whose members are all inactive offers nothing."""
    from app.services.ritual_service import RitualService
    from app.oxyde_models.ritual import OxydeRitualGroup
    from app.enums import SelectionMode

    group = await OxydeRitualGroup.objects.create(
        id="g-inactive", project_id=test_project.id, name="inactive-group",
        selection_mode=SelectionMode.RANDOM_ONE,
    )
    r1 = await OxydeRitual.objects.create(
        id="r-inactive", project_id=test_project.id, name="inactive", prompt="p",
        trigger=RitualTrigger.EVERY_SPRINT, approval_mode=ApprovalMode.AUTO,
        group_id=group.id, is_active=False,
    )

    service = RitualService()
    assert list((await sprint_rotation.load_groups([r1])).keys()) == [group.id]  # one query, keyed by id
    assert (await sprint_rotation._offer([r1], "s1")).chosen == []


@pytest.mark.asyncio
async def test_evaluate_conditions_malformed_json(db, test_project, test_user):
    """_evaluate_conditions returns False for malformed JSON conditions (covers L486-488)."""
    from app.services.ritual_service import RitualService
    from app.oxyde_models.issue import OxydeIssue

    issue = await OxydeIssue.objects.create(
        project_id=test_project.id, title="Test", identifier="TST-99",
        number=99, creator_id=test_user.id,
    )
    # Attach empty labels list (simulates eager load)
    issue.labels = []

    ritual = await OxydeRitual.objects.create(
        project_id=test_project.id, name="bad-json", prompt="test",
        trigger=RitualTrigger.TICKET_CLOSE, approval_mode=ApprovalMode.AUTO,
        conditions="not-valid-json",
    )

    service = RitualService()
    assert service._evaluate_conditions(ritual, issue) is False


@pytest.mark.asyncio
async def test_select_percentage_zero_excludes(db, test_project):
    """select_by_percentage excludes rituals with 0% chance."""
    from app.services.ritual_selection import select_by_percentage

    r1 = await OxydeRitual.objects.create(
        project_id=test_project.id, name="zero-pct", prompt="p",
        trigger=RitualTrigger.EVERY_SPRINT, approval_mode=ApprovalMode.AUTO,
        percentage=0.0,
    )

    assert r1 not in select_by_percentage([r1], seed=None)


@pytest.mark.asyncio
class TestAttestRitualThatDoesNotApply:
    """CHT-2016: attesting a ritual whose conditions leave this ticket out
    says the ritual does not apply, names its conditions and lists what is
    pending, instead of reading as a failure."""

    async def test_message_names_conditions_and_pending(
        self, client, auth_headers, test_project, test_issue, db
    ):
        big = await OxydeRitual.objects.create(
            project_id=test_project.id, name="design-review", prompt="Design?",
            trigger=RitualTrigger.TICKET_CLOSE, approval_mode=ApprovalMode.AUTO,
            conditions='{"estimate__gte": 5}',
        )
        await OxydeRitual.objects.create(
            project_id=test_project.id, name="write-tests", prompt="Tests?",
            trigger=RitualTrigger.TICKET_CLOSE, approval_mode=ApprovalMode.AUTO,
        )

        response = await client.post(
            f"/api/rituals/{big.id}/attest-issue/{test_issue.id}",
            headers=auth_headers, json={"note": "approved"},
        )

        assert response.status_code == 400, response.text
        body = response.json()["detail"]
        assert body["error_code"] == "ritual_not_applicable"
        detail = body["message"]
        assert f"'design-review' does not apply to {test_issue.identifier}" in detail
        assert "estimate >= 5" in detail
        assert "nothing to attest" in detail
        assert f"{test_issue.identifier} has no estimate." in detail
        assert f"{test_issue.identifier}'s pending close rituals are: write-tests" in detail
        assert "conditions do not match" not in detail

    async def test_no_pending_claim_rituals(self, client, auth_headers, test_project, test_issue, db):
        ritual = await OxydeRitual.objects.create(
            project_id=test_project.id, name="branch", prompt="Branch?",
            trigger=RitualTrigger.TICKET_CLAIM, approval_mode=ApprovalMode.AUTO,
            conditions='{"labels__contains": ["ui"], "priority__in": ["high", "urgent"]}',
        )

        response = await client.post(
            f"/api/rituals/{ritual.id}/attest-issue/{test_issue.id}",
            headers=auth_headers, json={"note": "x"},
        )

        assert response.status_code == 400, response.text
        detail = response.json()["detail"]["message"]
        assert "labels include ui; priority is one of high, urgent" in detail
        assert f"{test_issue.identifier} has no pending claim rituals" in detail
        assert "has no estimate" not in detail


def test_describe_conditions_forms():
    from app.services.ritual_service import describe_conditions

    assert describe_conditions('{"estimate__isnull": true}') == "estimate is empty"
    assert describe_conditions({"estimate__isnull": False, "status__eq": "todo"}) == "estimate is set; status is todo"
    assert describe_conditions({"labels__contains": ["a", "b"], "priority__eq": None}) == "labels include all of a, b; priority is null"
    assert describe_conditions("not json") == "its conditions (unreadable)"
    assert describe_conditions("{}") == "its conditions"



@pytest.mark.asyncio
class TestNotApplicableReview:
    """PR #685 review."""

    async def _ritual(self, project, name, conditions, **extra):
        return await OxydeRitual.objects.create(
            project_id=project.id, name=name, prompt="Do it?",
            trigger=extra.pop("trigger", RitualTrigger.TICKET_CLOSE),
            approval_mode=extra.pop("approval_mode", ApprovalMode.AUTO),
            note_required=True, conditions=conditions, **extra,
        )

    async def test_said_before_asking_for_a_note(self, client, auth_headers, test_project, test_issue, db):
        ritual = await self._ritual(test_project, "big", '{"estimate__gte": 5}')

        response = await client.post(
            f"/api/rituals/{ritual.id}/attest-issue/{test_issue.id}", headers=auth_headers, json={},
        )

        assert response.status_code == 400, response.text
        assert response.json()["detail"]["error_code"] == "ritual_not_applicable"

    async def test_said_before_sending_a_gate_ritual_to_a_human(self, client, auth_headers, test_project, test_issue, db):
        ritual = await self._ritual(test_project, "gate", '{"estimate__gte": 5}', approval_mode=ApprovalMode.GATE)

        response = await client.post(
            f"/api/rituals/{ritual.id}/attest-issue/{test_issue.id}", headers=auth_headers, json={"note": "x"},
        )

        assert response.status_code == 400, response.text
        assert response.json()["detail"]["error_code"] == "ritual_not_applicable"

    async def test_complete_route_says_it_too(self, client, auth_headers, test_project, test_issue, db):
        ritual = await self._ritual(test_project, "gate2", '{"estimate__gte": 5}', approval_mode=ApprovalMode.GATE)

        response = await client.post(
            f"/api/rituals/{ritual.id}/complete-issue/{test_issue.id}", headers=auth_headers, json={"note": "x"},
        )

        assert response.status_code == 400, response.text
        assert response.json()["detail"]["error_code"] == "ritual_not_applicable"

    async def test_unreadable_conditions_say_so(self, client, auth_headers, test_project, test_issue, db):
        ritual = await self._ritual(test_project, "broken", '{"estimate__gte": "5"}')

        response = await client.post(
            f"/api/rituals/{ritual.id}/attest-issue/{test_issue.id}", headers=auth_headers, json={"note": "x"},
        )

        message = response.json()["detail"]["message"]
        assert "applies to no ticket" in message and "needs a number" in message
        assert "chaotic ritual update broken --conditions" in message

    async def test_non_object_conditions_do_not_500(self, client, auth_headers, test_project, test_issue, db):
        ritual = await self._ritual(test_project, "listy", '[1]')

        response = await client.post(
            f"/api/rituals/{ritual.id}/attest-issue/{test_issue.id}", headers=auth_headers, json={"note": "x"},
        )

        assert response.status_code == 400, response.text
        assert "not a JSON object" in response.json()["detail"]["message"]

    async def test_isnull_condition_does_not_say_no_estimate(self, client, auth_headers, test_project, test_issue, db):
        ritual = await self._ritual(test_project, "nulls", '{"estimate__isnull": true, "priority__eq": "urgent"}')

        response = await client.post(
            f"/api/rituals/{ritual.id}/attest-issue/{test_issue.id}", headers=auth_headers, json={"note": "x"},
        )

        message = response.json()["detail"]["message"]
        assert "estimate is empty; priority is urgent" in message
        assert "has no estimate" not in message

    async def test_claimed_ticket_says_claim_rituals_no_longer_gate(self, client, auth_headers, test_project, test_issue, db):
        from datetime import datetime, timezone
        from app.oxyde_models.issue import OxydeIssue

        await OxydeIssue.objects.filter(id=test_issue.id).update(claimed_at=datetime.now(timezone.utc))
        ritual = await self._ritual(test_project, "claimy", '{"estimate__gte": 5}', trigger=RitualTrigger.TICKET_CLAIM)

        response = await client.post(
            f"/api/rituals/{ritual.id}/attest-issue/{test_issue.id}", headers=auth_headers, json={"note": "x"},
        )

        assert "is already claimed" in response.json()["detail"]["message"]
