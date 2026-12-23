"""Tests for sprint endpoints.

Note: Manual sprint creation via API was removed in CHT-588.
Sprints are now created automatically via the cadence system (ensure_sprints_exist).
"""
import pytest
from app.oxyde_models.sprint import OxydeSprint
from app.oxyde_models.issue import OxydeIssue, OxydeBudgetTransaction
from app.enums import SprintStatus, UnestimatedHandling
from app.services import sprint_rotation


@pytest.mark.asyncio
async def test_list_sprints(client, auth_headers, test_project, test_sprint):
    """Test listing sprints."""
    response = await client.get(
        f"/api/projects/{test_project.id}/sprints",
        headers=auth_headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) >= 1
    assert any(s["id"] == test_sprint.id for s in data)


@pytest.mark.asyncio
async def test_list_sprints_with_status_filter(client, auth_headers, test_project, db):
    """Status filter must EXCLUDE non-matching sprints.

    CHT-1295: the nested route ``GET /projects/{id}/sprints`` silently dropped
    ``sprint_status``, so this filter was a no-op. The old test created only an
    active sprint and asserted ``all(status == "active")`` — trivially true even
    when the filter is ignored. This creates a completed sprint too and asserts
    it's excluded, which fails without the forward-through fix.
    """
    await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Active Sprint",
        status=SprintStatus.ACTIVE,
    )
    await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Old Completed Sprint",
        status=SprintStatus.COMPLETED,
    )

    response = await client.get(
        f"/api/projects/{test_project.id}/sprints?sprint_status=active",
        headers=auth_headers,
    )
    assert response.status_code == 200
    data = response.json()
    names = {s["name"] for s in data}
    assert "Active Sprint" in names
    assert "Old Completed Sprint" not in names  # the filter must exclude it
    assert all(s["status"] == "active" for s in data)


@pytest.mark.asyncio
async def test_get_sprint(client, auth_headers, test_sprint):
    """Test getting sprint by ID."""
    response = await client.get(
        f"/api/sprints/{test_sprint.id}",
        headers=auth_headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert data["id"] == test_sprint.id
    assert data["name"] == test_sprint.name


@pytest.mark.asyncio
async def test_update_sprint(client, auth_headers, test_sprint):
    """Test updating a sprint."""
    response = await client.patch(
        f"/api/sprints/{test_sprint.id}",
        headers=auth_headers,
        json={
            "name": "Updated Sprint",
            "description": "Updated description",
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["name"] == "Updated Sprint"
    assert data["description"] == "Updated description"


@pytest.mark.asyncio
async def test_get_current_sprint(client, auth_headers, test_project):
    """Test getting/creating current sprint."""
    response = await client.get(
        f"/api/sprints/current?project_id={test_project.id}",
        headers=auth_headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "active"
    assert data["project_id"] == test_project.id


@pytest.mark.asyncio
async def test_close_sprint(client, auth_headers, test_project, db):
    """Test closing a sprint and rotating to next."""
    # Create active and next sprints
    active_sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Current Sprint",
        status=SprintStatus.ACTIVE,
    )

    next_sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Next Sprint",
        status=SprintStatus.PLANNED,
    )

    response = await client.post(
        f"/api/sprints/{active_sprint.id}/close",
        headers=auth_headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "completed"


@pytest.mark.asyncio
async def test_close_sprint_not_active(client, auth_headers, test_sprint):
    """Test closing sprint that isn't active."""
    response = await client.post(
        f"/api/sprints/{test_sprint.id}/close",
        headers=auth_headers,
    )
    assert response.status_code == 400
    assert "active" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_complete_limbo_idempotent(db, test_project):
    """Test that sequential complete_limbo calls are idempotent.

    Verifies the atomic UPDATE pattern handles the case where another request
    already cleared limbo. The second call should be a no-op rather than
    creating duplicate sprints or raising an exception.
    """
    from app.services.sprint_service import SprintService

    # Create active sprint in limbo + planned next sprint
    active_sprint = await OxydeSprint.objects.create(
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

    sprint_service = SprintService()

    # First call should succeed
    result1 = await sprint_service.complete_limbo(active_sprint)
    assert result1.status == SprintStatus.COMPLETED
    assert result1.limbo is False

    # First call rotated: exactly one ACTIVE sprint now exists.
    sprints_after_first = await OxydeSprint.objects.filter(
        project_id=test_project.id,
    ).all()
    count_after_first = len(sprints_after_first)
    assert len([s for s in sprints_after_first if s.status == SprintStatus.ACTIVE]) == 1

    # Second call (simulating the loser of a concurrent race): the atomic
    # UPDATE ... WHERE limbo = 1 matches zero rows, so the loser must
    # return early WITHOUT activating or creating anything. PR #223
    # review fixed the guard to check the UPDATE's row count (via
    # RETURNING) -- the old refresh-based check was dead code, so every
    # racer proceeded to activate the next sprint and could double-rotate.
    result2 = await sprint_service.complete_limbo(active_sprint)
    assert result2.status == SprintStatus.COMPLETED
    assert result2.limbo is False

    sprints_after_second = await OxydeSprint.objects.filter(
        project_id=test_project.id,
    ).all()
    assert len(sprints_after_second) == count_after_first  # no duplicate sprints
    assert len([s for s in sprints_after_second if s.status == SprintStatus.ACTIVE]) == 1  # no double activation


@pytest.mark.asyncio
async def test_budget_deducted_on_done_not_claim(client, auth_headers, test_project, test_user, db):
    """Test that sprint budget is deducted when issue is completed, NOT when claimed.

    Regression test for CHT-347: Budget should only be deducted when an issue
    transitions to DONE status, not when it's claimed (IN_PROGRESS).

    Note: Budget is deducted from the project's current ACTIVE sprint, regardless
    of which sprint the issue is assigned to. See CHT-351 for documentation.
    """
    # Create an active sprint with a budget
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Budget Test Sprint",
        status=SprintStatus.ACTIVE,
        budget=10,
        points_spent=0,
    )

    # Create an issue with an estimate
    issue = await OxydeIssue.objects.create(
        project_id=test_project.id,
        identifier=f"{test_project.key}-100",
        number=100,
        title="Test Budget Issue",
        estimate=3,
        creator_id=test_user.id,
    )

    # Verify initial state: 0 points spent
    assert sprint.points_spent == 0, "Initial points_spent should be 0"

    # Claim the issue (move to in_progress)
    response = await client.patch(
        f"/api/issues/{issue.id}",
        headers=auth_headers,
        json={"status": "in_progress"},
    )
    assert response.status_code == 200

    # Budget should NOT be deducted after claiming
    sprint = await OxydeSprint.objects.get(id=sprint.id)
    assert sprint.points_spent == 0, "Budget should NOT be deducted on claim (in_progress)"

    # Complete the issue (move to done)
    response = await client.patch(
        f"/api/issues/{issue.id}",
        headers=auth_headers,
        json={"status": "done"},
    )
    assert response.status_code == 200

    # Budget SHOULD be deducted after completion
    sprint = await OxydeSprint.objects.get(id=sprint.id)
    assert sprint.points_spent == 3, "Budget SHOULD be deducted on completion (done)"


@pytest.mark.asyncio
async def test_budget_not_deducted_on_sprint_add(client, auth_headers, test_project, test_user, db):
    """CHT-1277: adding estimated tickets to a fresh sprint must not move
    points_spent. Reproduced against current main via e2e/CLI before this
    test was added: `sprint budget` correctly showed Spent: 0 right after
    `sprint add`ing 4 tickets totaling 9pts -- the reported "stale Spent: 2"
    did not reproduce. points_spent only moves on completion (see
    test_budget_deducted_on_done_not_claim / CHT-347); this test locks that
    in for the specific "just added, nothing completed" case.
    """
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Add Test Sprint",
        status=SprintStatus.ACTIVE,
        budget=20,
        points_spent=0,
    )

    estimates = [2, 3, 2, 2]
    for i, est in enumerate(estimates):
        issue = await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier=f"{test_project.key}-{300 + i}",
            number=300 + i,
            title=f"Ticket {i}",
            estimate=est,
            creator_id=test_user.id,
        )
        response = await client.patch(
            f"/api/issues/{issue.id}",
            headers=auth_headers,
            json={"sprint_id": sprint.id},
        )
        assert response.status_code == 200

    sprint = await OxydeSprint.objects.get(id=sprint.id)
    assert sprint.points_spent == 0, (
        "Adding tickets to a sprint must not deduct budget -- only "
        "completion does (CHT-1277)"
    )


@pytest.mark.asyncio
async def test_budget_not_deducted_on_cancel(client, auth_headers, test_project, test_user, db):
    """Test that sprint budget is NOT deducted when issue is canceled.

    Canceled issues should not consume sprint budget.
    """
    # Create an active sprint with a budget
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Cancel Test Sprint",
        status=SprintStatus.ACTIVE,
        budget=10,
        points_spent=0,
    )

    # Create an issue with an estimate
    issue = await OxydeIssue.objects.create(
        project_id=test_project.id,
        identifier=f"{test_project.key}-101",
        number=101,
        title="Test Cancel Issue",
        estimate=5,
        creator_id=test_user.id,
    )

    # Cancel the issue
    response = await client.patch(
        f"/api/issues/{issue.id}",
        headers=auth_headers,
        json={"status": "canceled"},
    )
    assert response.status_code == 200

    # Budget should NOT be deducted
    assert sprint.points_spent == 0, "Budget should NOT be deducted on cancel"


@pytest.mark.asyncio
async def test_budget_deduction_unestimated_defaults_to_one(client, auth_headers, test_project, test_user, db):
    """Test that unestimated issues default to 1 point when project uses DEFAULT_ONE_POINT.

    When an issue without an estimate is completed, the budget deduction depends
    on the project's unestimated_handling setting.
    """
    # Set project to use default one point for unestimated issues
    test_project.unestimated_handling = UnestimatedHandling.DEFAULT_ONE_POINT
    await test_project.save(update_fields={"unestimated_handling"})

    # Create an active sprint with a budget
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Unestimated Test Sprint",
        status=SprintStatus.ACTIVE,
        budget=10,
        points_spent=0,
    )

    # Create an issue WITHOUT an estimate
    issue = await OxydeIssue.objects.create(
        project_id=test_project.id,
        identifier=f"{test_project.key}-200",
        number=200,
        title="Unestimated Issue",
        estimate=None,  # No estimate
        creator_id=test_user.id,
    )

    # Complete the issue
    response = await client.patch(
        f"/api/issues/{issue.id}",
        headers=auth_headers,
        json={"status": "done"},
    )
    assert response.status_code == 200

    # Budget should be deducted by 1 (default for unestimated)
    sprint = await OxydeSprint.objects.get(id=sprint.id)
    assert sprint.points_spent == 1, "Unestimated issue should deduct 1 point (DEFAULT_ONE_POINT)"


class TestBudgetDeductionRaceSafe:
    """CHT-329: the budget deduction must be race-safe.

    The arrears *gate* (sprint_gate.refuse_if_stopped) is a read done before the
    increment, so two concurrent DONE closes could both pass it and both
    increment, overshooting the budget without either being blocked. The
    fix makes the increment a conditional atomic UPDATE (increment only
    while not already over budget) + RETURNING to detect a lost race, so
    it — not the read-based gate — is the real serializer.

    These tests exhaustively pin the deduction's boundary behavior and,
    critically, exercise the conditional-UPDATE backstop directly (two
    deductions that both got past the fast-path gate — the exact race
    scenario), which HTTP-level serialized closes can't reproduce because
    the fast-path gate catches the second one first.
    """

    async def _issue(self, test_project, test_user, n, estimate=1):
        return await OxydeIssue.objects.create(
            project_id=test_project.id,
            identifier=f"{test_project.key}-{n}",
            number=n,
            title=f"Issue {n}",
            estimate=estimate,
            creator_id=test_user.id,
        )

    @pytest.mark.asyncio
    async def test_crossing_ticket_is_allowed(self, test_project, test_user, db):
        """A close that crosses the budget line is allowed (block only
        once *over* budget), matching the pre-fix boundary."""
        from app.services.issue_service import IssueService

        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id, name="S", status=SprintStatus.ACTIVE,
            budget=3, points_spent=3,  # exactly at budget
        )
        issue = await self._issue(test_project, test_user, 900, estimate=2)
        await IssueService()._charge_sprint(issue, test_user.id)
        sprint = await OxydeSprint.objects.get(id=sprint.id)
        assert sprint.points_spent == 5, "at-budget close should cross the line, not be blocked"

    @pytest.mark.asyncio
    async def test_deduct_backstops_a_bypassed_fastpath(self, test_project, test_user, db):
        """The core TOCTOU fix: two deductions that both got past the
        read-based gate (simulated by charging directly). The
        first crosses over budget; the second must be blocked by the
        conditional UPDATE, raise SprintInArrearsError, NOT increment,
        and leave NO orphan transaction row."""
        from app.services.issue_service import IssueService, SprintInArrearsError

        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id, name="S", status=SprintStatus.ACTIVE,
            budget=5, points_spent=5,  # at budget: first close will cross
        )
        svc = IssueService()
        first = await self._issue(test_project, test_user, 901, estimate=2)
        second = await self._issue(test_project, test_user, 902, estimate=2)

        # First crosses (5 -> 7, over budget) — allowed.
        await svc._charge_sprint(first, test_user.id)
        # Second got past the fast-path gate too, but the sprint is now
        # over budget — the conditional UPDATE must block it.
        with pytest.raises(SprintInArrearsError):
            await svc._charge_sprint(second, test_user.id)

        sprint = await OxydeSprint.objects.get(id=sprint.id)
        assert sprint.points_spent == 7, "blocked deduction must NOT increment (no overshoot)"
        txns = await OxydeBudgetTransaction.objects.filter(sprint_id=sprint.id).all()
        assert len(txns) == 1, "blocked deduction must leave no orphan transaction row"
        assert txns[0].issue_id == first.id

    @pytest.mark.asyncio
    async def test_null_budget_never_blocks(self, test_project, test_user, db):
        """An uncapped sprint (budget IS NULL) always increments — the
        conditional UPDATE's `budget IS NULL` branch."""
        from app.services.issue_service import IssueService

        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id, name="S", status=SprintStatus.ACTIVE,
            budget=None, points_spent=100,
        )
        svc = IssueService()
        for n in (910, 911, 912):
            await svc._charge_sprint(
                await self._issue(test_project, test_user, n, estimate=5), test_user.id
            )
        sprint = await OxydeSprint.objects.get(id=sprint.id)
        assert sprint.points_spent == 115

    @pytest.mark.asyncio
    async def test_create_as_done_blocked_when_over_budget(self, client, auth_headers, test_project, test_user, db):
        """The create-issue-as-DONE path charges the same way, so it must honor
        the same arrears backstop (create() charges inside atomic() just
        like update()). Creating a DONE issue while over budget is a 409,
        with no deduction and no transaction row."""
        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id, name="S", status=SprintStatus.ACTIVE,
            budget=3, points_spent=5,  # already over budget
        )
        resp = await client.post(
            f"/api/projects/{test_project.id}/issues",
            headers=auth_headers,
            json={"title": "Born done", "status": "done", "estimate": 2},
        )
        assert resp.status_code == 409, "creating an issue as DONE while over budget must be rejected"
        # CHT-1270: the create path's refusal names the project and sprint too.
        detail = resp.json()["detail"]
        assert detail["error_code"] == "sprint_in_arrears"
        assert detail["project_key"] == test_project.key
        assert detail["project_id"] == test_project.id
        assert detail["team_id"] == test_project.team_id
        assert detail["sprint_id"] == sprint.id
        sprint = await OxydeSprint.objects.get(id=sprint.id)
        assert sprint.points_spent == 5, "no deduction on a blocked create-as-done"
        txns = await OxydeBudgetTransaction.objects.filter(sprint_id=sprint.id).all()
        assert len(txns) == 0, "no transaction row for a blocked create-as-done"

    @pytest.mark.asyncio
    async def test_close_blocked_when_already_over_budget_rolls_back(self, client, auth_headers, test_project, test_user, db):
        """End-to-end: closing a ticket while the sprint is already over
        budget returns an arrears error, does NOT deduct, does NOT mark
        the issue done, and creates no transaction (full rollback)."""
        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id, name="S", status=SprintStatus.ACTIVE,
            budget=3, points_spent=5,  # already over budget
        )
        issue = await self._issue(test_project, test_user, 920, estimate=2)
        resp = await client.patch(
            f"/api/issues/{issue.id}", headers=auth_headers, json={"status": "done"},
        )
        assert resp.status_code == 409, "arrears close must be rejected"
        sprint = await OxydeSprint.objects.get(id=sprint.id)
        assert sprint.points_spent == 5, "no deduction on a blocked close"
        issue = await OxydeIssue.objects.get(id=issue.id)
        assert issue.status != "DONE", "blocked close must not mark the issue done"
        txns = await OxydeBudgetTransaction.objects.filter(issue_id=issue.id).all()
        assert len(txns) == 0, "no transaction row for a blocked close"


@pytest.mark.asyncio
async def test_block_until_estimated_prevents_completion(client, auth_headers, test_project, test_user, db):
    """Test that unestimated issues cannot be completed when project uses BLOCK_UNTIL_ESTIMATED.

    When BLOCK_UNTIL_ESTIMATED is set, completing an issue without an estimate should fail.
    """
    # Set project to block until estimated
    test_project.unestimated_handling = UnestimatedHandling.BLOCK_UNTIL_ESTIMATED
    await test_project.save(update_fields={"unestimated_handling"})

    # Create an active sprint with a budget
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Block Test Sprint",
        status=SprintStatus.ACTIVE,
        budget=10,
        points_spent=0,
    )

    # Create an issue WITHOUT an estimate
    issue = await OxydeIssue.objects.create(
        project_id=test_project.id,
        identifier=f"{test_project.key}-201",
        number=201,
        title="Unestimated Issue That Should Be Blocked",
        estimate=None,  # No estimate
        creator_id=test_user.id,
    )

    # Try to complete the issue - should fail
    response = await client.patch(
        f"/api/issues/{issue.id}",
        headers=auth_headers,
        json={"status": "done"},
    )
    assert response.status_code == 400, "Should block completion of unestimated issue"
    assert "must be estimated" in response.json()["detail"].lower()

    # Budget should NOT be affected
    assert sprint.points_spent == 0, "Budget should not be deducted when completion is blocked"

    # Now add an estimate and try again
    response = await client.patch(
        f"/api/issues/{issue.id}",
        headers=auth_headers,
        json={"estimate": 3},
    )
    assert response.status_code == 200

    # Now complete should work
    response = await client.patch(
        f"/api/issues/{issue.id}",
        headers=auth_headers,
        json={"status": "done"},
    )
    assert response.status_code == 200

    # Budget should be deducted by the estimate
    sprint = await OxydeSprint.objects.get(id=sprint.id)
    assert sprint.points_spent == 3, "Budget should be deducted by estimate after successful completion"


@pytest.mark.asyncio
async def test_ensure_sprints_exist_creates_both(db, test_project):
    """Test ensure_sprints_exist creates both Current and Next sprints."""
    from app.services.sprint_service import SprintService

    service = SprintService()
    current, next_sprint = await service.ensure_sprints_exist(test_project.id)

    assert current is not None
    assert current.status == SprintStatus.ACTIVE
    assert next_sprint is not None
    assert next_sprint.status == SprintStatus.PLANNED


@pytest.mark.asyncio
async def test_ensure_sprints_exist_idempotent(db, test_project):
    """Test ensure_sprints_exist is idempotent."""
    from app.services.sprint_service import SprintService

    service = SprintService()

    # First call creates sprints
    current1, next1 = await service.ensure_sprints_exist(test_project.id)

    # Second call returns existing sprints
    current2, next2 = await service.ensure_sprints_exist(test_project.id)

    assert current1.id == current2.id
    assert next1.id == next2.id


@pytest.mark.asyncio
async def test_service_get_current_sprint(db, test_project):
    """SprintService.get_current_sprint returns the active sprint (service layer; the API-level test of the same name is above)."""
    from app.services.sprint_service import SprintService

    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Current Sprint",
        status=SprintStatus.ACTIVE,
    )

    service = SprintService()
    result = await service.get_current_sprint(test_project.id)

    assert result is not None
    assert result.id == sprint.id


@pytest.mark.asyncio
async def test_get_next_sprint(db, test_project):
    """Test getting the next sprint."""
    from app.services.sprint_service import SprintService

    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Next Sprint",
        status=SprintStatus.PLANNED,
    )

    service = SprintService()
    result = await service.get_next_sprint(test_project.id)

    assert result is not None
    assert result.id == sprint.id


@pytest.mark.asyncio
async def test_close_sprint_already_in_limbo_fails(db, test_project):
    """Test that closing a sprint already in limbo fails."""
    from app.services.sprint_service import SprintService

    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Limbo Sprint",
        status=SprintStatus.ACTIVE,
        limbo=True,
    )

    service = SprintService()

    with pytest.raises(ValueError, match="already in limbo"):
        await service.close_sprint(sprint)


@pytest.mark.asyncio
async def test_close_sprint_with_rituals_enters_limbo(db, test_project):
    """Test closing sprint with a pending EVERY_SPRINT ritual enters limbo."""
    from app.services.sprint_service import SprintService
    from app.oxyde_models.ritual import OxydeRitual
    from app.enums import RitualTrigger

    await OxydeRitual.objects.create(
        project_id=test_project.id,
        name="Sprint Ritual",
        prompt="Attest something",
        trigger=RitualTrigger.EVERY_SPRINT,
    )

    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Current Sprint",
        status=SprintStatus.ACTIVE,
    )
    next_sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Next Sprint",
        status=SprintStatus.PLANNED,
    )

    service = SprintService()
    result = await service.close_sprint(sprint)

    assert result.limbo is True
    assert result.status == SprintStatus.ACTIVE  # Still active, just in limbo


@pytest.mark.asyncio
async def test_close_sprint_with_only_ticket_rituals_does_not_enter_limbo(db, test_project):
    """CHT-1278: a project with only TICKET_CLOSE/TICKET_CLAIM rituals (no
    EVERY_SPRINT ritual) must NOT enter limbo on close -- there would be
    nothing to attest, and the old any-ritual has_rituals check left such
    sprints stuck in limbo forever.
    """
    from app.services.sprint_service import SprintService
    from app.oxyde_models.ritual import OxydeRitual
    from app.enums import RitualTrigger

    await OxydeRitual.objects.create(
        project_id=test_project.id,
        name="Ticket Close Ritual",
        prompt="Do a thing on close",
        trigger=RitualTrigger.TICKET_CLOSE,
    )
    await OxydeRitual.objects.create(
        project_id=test_project.id,
        name="Ticket Claim Ritual",
        prompt="Do a thing on claim",
        trigger=RitualTrigger.TICKET_CLAIM,
    )

    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Current Sprint",
        status=SprintStatus.ACTIVE,
    )
    await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Next Sprint",
        status=SprintStatus.PLANNED,
    )

    service = SprintService()
    result = await service.close_sprint(sprint)

    assert result.limbo is False
    assert result.status == SprintStatus.COMPLETED


@pytest.mark.asyncio
async def test_close_sprint_moves_incomplete_issues(db, test_project, test_user):
    """Test that closing sprint moves incomplete issues to next sprint."""
    from app.services.sprint_service import SprintService

    current_sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Current Sprint",
        status=SprintStatus.ACTIVE,
    )
    next_sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Next Sprint",
        status=SprintStatus.PLANNED,
    )

    # Create incomplete issue in current sprint
    from app.oxyde_models.issue import OxydeIssue
    from app.enums import IssueStatus
    issue = await OxydeIssue.objects.create(
        project_id=test_project.id,
        sprint_id=current_sprint.id,
        identifier=f"{test_project.key}-500",
        number=500,
        title="Incomplete Issue",
        status=IssueStatus.IN_PROGRESS,
        creator_id=test_user.id,
    )

    service = SprintService()
    await service.close_sprint(current_sprint)

    # Issue should be moved to next sprint (re-fetch to see updated DB state)
    issue = await OxydeIssue.objects.get(id=issue.id)
    assert issue.sprint_id == next_sprint.id


# ============== Additional edge case tests ==============
# Note: API tests for sprint creation removed in CHT-588


@pytest.mark.asyncio
async def test_list_sprints_project_not_found(client, auth_headers):
    """Test listing sprints for project that doesn't exist."""
    response = await client.get(
        "/api/projects/00000000-0000-0000-0000-000000000000/sprints",
        headers=auth_headers,
    )
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_list_sprints_not_member(client, auth_headers2, test_project):
    """Test listing sprints when not a team member."""
    response = await client.get(
        f"/api/projects/{test_project.id}/sprints",
        headers=auth_headers2,
    )
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_get_current_sprint_project_not_found(client, auth_headers):
    """Test getting current sprint for project that doesn't exist."""
    response = await client.get(
        "/api/sprints/current?project_id=00000000-0000-0000-0000-000000000000",
        headers=auth_headers,
    )
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_get_current_sprint_not_member(client, auth_headers2, test_project):
    """Test getting current sprint when not a team member."""
    response = await client.get(
        f"/api/sprints/current?project_id={test_project.id}",
        headers=auth_headers2,
    )
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_get_sprint_not_found(client, auth_headers):
    """Test getting sprint that doesn't exist."""
    response = await client.get(
        "/api/sprints/00000000-0000-0000-0000-000000000000",
        headers=auth_headers,
    )
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_get_sprint_not_member(client, auth_headers2, test_sprint):
    """Test getting sprint when not a team member."""
    response = await client.get(
        f"/api/sprints/{test_sprint.id}",
        headers=auth_headers2,
    )
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_update_sprint_not_found(client, auth_headers):
    """Test updating sprint that doesn't exist."""
    response = await client.patch(
        "/api/sprints/00000000-0000-0000-0000-000000000000",
        headers=auth_headers,
        json={"name": "Updated"},
    )
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_update_sprint_not_member(client, auth_headers2, test_sprint):
    """Test updating sprint when not a team member."""
    response = await client.patch(
        f"/api/sprints/{test_sprint.id}",
        headers=auth_headers2,
        json={"name": "Unauthorized Update"},
    )
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_close_sprint_not_found(client, auth_headers):
    """Test closing sprint that doesn't exist."""
    response = await client.post(
        "/api/sprints/00000000-0000-0000-0000-000000000000/close",
        headers=auth_headers,
    )
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_close_sprint_not_member(client, auth_headers2, test_project, db):
    """Test closing sprint when not a team member."""
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Active Sprint",
        status=SprintStatus.ACTIVE,
    )

    response = await client.post(
        f"/api/sprints/{sprint.id}/close",
        headers=auth_headers2,
    )
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_list_sprints_with_pagination(client, auth_headers, test_project, db):
    """Test listing sprints with skip and limit."""
    # Create multiple sprints
    for i in range(5):
        sprint = await OxydeSprint.objects.create(
            project_id=test_project.id,
            name=f"Sprint {i}",
            status=SprintStatus.PLANNED,
        )

    response = await client.get(
        f"/api/projects/{test_project.id}/sprints?skip=1&limit=2",
        headers=auth_headers,
    )
    assert response.status_code == 200
    data = response.json()
    # We have at least 6 sprints (test_sprint + 5 created), limit is 2
    assert len(data) == 2


@pytest.mark.asyncio
async def test_update_sprint_status(client, auth_headers, test_project, db):
    """Test updating sprint status via patch."""
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Status Update Sprint",
        status=SprintStatus.PLANNED,
    )

    response = await client.patch(
        f"/api/sprints/{sprint.id}",
        headers=auth_headers,
        json={"status": "active"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "active"
    # PATCH is a lifecycle transition too: it stamps the same outputs the
    # service's own activation paths do (CHT-1366, PR #282 review).
    assert data["activated_at"] is not None
    assert data["closed_at"] is None

    # A non-transition PATCH (same status, or a rename) leaves both alone.
    response = await client.patch(
        f"/api/sprints/{sprint.id}", headers=auth_headers, json={"name": "renamed", "status": "active"},
    )
    assert response.status_code == 200, response.text
    assert response.json()["activated_at"] == data["activated_at"], "activation stamp is written once"
    assert response.json()["closed_at"] is None


@pytest.mark.parametrize("start,asked", [
    (SprintStatus.ACTIVE, "completed"),
    (SprintStatus.ACTIVE, "planned"),
    (SprintStatus.COMPLETED, "active"),
    (SprintStatus.COMPLETED, "planned"),
    (SprintStatus.PLANNED, "completed"),
])
async def test_patch_refuses_status_changes_that_belong_to_close(client, auth_headers, test_project, start, asked):
    """CHT-2177: completing or reopening a sprint by PATCH skipped
    everything close does (rotation, limbo, moving open issues). Only
    planned -> active is a PATCH; the rest are a 409 naming `sprint
    close`, and nothing in the PATCH is written."""
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id, name="S", status=start, budget=10,
    )
    issue = await OxydeIssue.objects.create(
        project_id=test_project.id, identifier=f"{test_project.key}-77", number=77,
        title="open", sprint_id=sprint.id,
    )
    r = await client.patch(
        f"/api/sprints/{sprint.id}", headers=auth_headers,
        json={"status": asked, "name": "renamed", "budget": 30},
    )
    assert r.status_code == 409, r.text
    detail = r.json()["detail"]
    assert "changes only by closing the active sprint" in detail
    if start == SprintStatus.ACTIVE:
        assert f"/api/sprints/{sprint.id}/close" in detail
    before_updated = sprint.updated_at
    await sprint.refresh()
    assert (sprint.status, sprint.name, sprint.budget, sprint.budget_explicit) == (start, "S", 10, False)
    assert sprint.closed_at is None
    assert sprint.updated_at == before_updated
    await issue.refresh()
    assert issue.sprint_id == sprint.id


async def test_patch_refuses_completing_a_sprint_in_limbo(client, auth_headers, test_project):
    """A sprint in limbo is still ACTIVE: PATCH cannot complete it around
    its rituals (CHT-2177, PR #709 review)."""
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id, name="S", status=SprintStatus.ACTIVE, limbo=True,
    )
    r = await client.patch(f"/api/sprints/{sprint.id}", headers=auth_headers, json={"status": "completed"})
    assert r.status_code == 409, r.text
    assert "chaotic ritual pending" in r.json()["detail"]
    await sprint.refresh()
    assert (sprint.status, sprint.limbo) == (SprintStatus.ACTIVE, True)


async def test_resending_a_completed_status_is_a_no_op(client, auth_headers, test_project):
    """The current status sent again is "leave it": a rename on a
    completed sprint that also sends `completed` succeeds."""
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id, name="S", status=SprintStatus.COMPLETED,
    )
    r = await client.patch(
        f"/api/sprints/{sprint.id}", headers=auth_headers, json={"status": "completed", "name": "Renamed"},
    )
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "completed" and r.json()["name"] == "Renamed"
    assert r.json()["closed_at"] is None


async def test_a_resent_status_never_undoes_a_rotation(test_project):
    """PR #709 review I1: a PATCH read the sprint as PLANNED and resent
    `planned` with a rename; a rotation activated the sprint before the
    write. The rename lands and the sprint stays ACTIVE."""
    from app.schemas.sprint import SprintUpdate
    from app.services.sprint_service import SprintService

    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id, name="S", status=SprintStatus.PLANNED,
    )
    stale = await OxydeSprint.objects.get(id=sprint.id)
    await OxydeSprint.objects.filter(id=sprint.id).update(status=SprintStatus.ACTIVE)
    out = await SprintService().update(stale, SprintUpdate(status=SprintStatus.PLANNED, name="Renamed"))
    assert (out.status, out.name) == (SprintStatus.ACTIVE, "Renamed")


async def test_a_start_after_the_sprint_moved_on_is_refused(test_project):
    """PR #709 review I1: the PATCH read the sprint as PLANNED, but it was
    activated and closed before the write. Starting it is refused and
    the sprint stays COMPLETED."""
    from app.schemas.sprint import SprintUpdate
    from app.services.sprint_service import SprintService, SprintStatusChangeError

    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id, name="S", status=SprintStatus.PLANNED,
    )
    stale = await OxydeSprint.objects.get(id=sprint.id)
    await OxydeSprint.objects.filter(id=sprint.id).update(status=SprintStatus.COMPLETED)
    with pytest.raises(SprintStatusChangeError):
        await SprintService().update(stale, SprintUpdate(status=SprintStatus.ACTIVE, name="Renamed"))
    await sprint.refresh()
    assert (sprint.status, sprint.name) == (SprintStatus.COMPLETED, "S")


async def test_a_start_that_hits_the_active_index_is_a_409_and_writes_nothing(
    client, auth_headers, test_project, monkeypatch,
):
    """The pre-check passed, but another sprint is active at the write:
    the conditional start hits the unique index, the answer is the
    "already active" 409, and the rename and budget in the same PATCH
    are rolled back with it (PR #709 re-review M2/M3)."""
    from app.services.sprint_service import SprintService

    async def saw_none(self, sprint):
        return None

    await OxydeSprint.objects.create(project_id=test_project.id, name="Now", status=SprintStatus.ACTIVE)
    planned = await OxydeSprint.objects.create(
        project_id=test_project.id, name="Later", status=SprintStatus.PLANNED, budget=5,
    )
    monkeypatch.setattr(SprintService, "_another_active_sprint", saw_none)
    r = await client.patch(
        f"/api/sprints/{planned.id}", headers=auth_headers,
        json={"status": "active", "name": "Renamed", "budget": 9},
    )
    assert r.status_code == 409, r.text
    assert "already has an active sprint" in r.json()["detail"]
    await planned.refresh()
    assert (planned.status, planned.name, planned.budget, planned.budget_explicit) == (
        SprintStatus.PLANNED, "Later", 5, False,
    )


async def test_resending_active_after_a_real_close_is_not_a_500(test_project):
    """PR #709 re-review M3: the PATCH read the active sprint, then a real
    close rotated it. Resending `active` with a rename keeps it completed
    and saves the rename."""
    from app.schemas.sprint import SprintUpdate
    from app.services.sprint_service import SprintService

    service = SprintService()
    current, _ = await service.ensure_sprints_exist(test_project.id)
    stale = await OxydeSprint.objects.get(id=current.id)
    await service.close_sprint(current)
    out = await service.update(stale, SprintUpdate(status=SprintStatus.ACTIVE, name="Renamed"))
    assert (out.status, out.name) == (SprintStatus.COMPLETED, "Renamed")


async def test_a_start_that_a_rotation_beat_applies_the_rest(test_project):
    """PR #709 re-review M1: the PATCH read a planned sprint and asked to
    start it; a rotation started it first. That is what was asked: no
    409, and the rename is saved."""
    from app.schemas.sprint import SprintUpdate
    from app.services.sprint_service import SprintService

    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id, name="S", status=SprintStatus.PLANNED,
    )
    stale = await OxydeSprint.objects.get(id=sprint.id)
    await OxydeSprint.objects.filter(id=sprint.id).update(status=SprintStatus.ACTIVE)
    out = await SprintService().update(stale, SprintUpdate(status=SprintStatus.ACTIVE, name="Renamed"))
    assert (out.status, out.name) == (SprintStatus.ACTIVE, "Renamed")


async def test_a_refused_activation_writes_no_follow_default(client, auth_headers, test_project):
    """The "already has an active sprint" 409 comes before the
    budget_follows_default write, so it changes nothing (CHT-2177 loop)."""
    await OxydeSprint.objects.create(project_id=test_project.id, name="Now", status=SprintStatus.ACTIVE)
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id, name="S", status=SprintStatus.PLANNED, budget=7, budget_explicit=True,
    )
    r = await client.patch(
        f"/api/sprints/{sprint.id}", headers=auth_headers,
        json={"status": "active", "budget_follows_default": True},
    )
    assert r.status_code == 409, r.text
    assert "already has an active sprint" in r.json()["detail"]
    await sprint.refresh()
    assert (sprint.status, sprint.budget, sprint.budget_explicit) == (SprintStatus.PLANNED, 7, True)


async def test_patch_refused_status_writes_no_follow_default(client, auth_headers, test_project):
    """The refusal comes before budget_follows_default's own write
    (CHT-2177): a refused PATCH changes nothing."""
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id, name="S", status=SprintStatus.PLANNED, budget=7, budget_explicit=True,
    )
    r = await client.patch(
        f"/api/sprints/{sprint.id}", headers=auth_headers,
        json={"status": "completed", "budget_follows_default": True},
    )
    assert r.status_code == 409, r.text
    await sprint.refresh()
    assert (sprint.status, sprint.budget, sprint.budget_explicit) == (SprintStatus.PLANNED, 7, True)


@pytest.mark.asyncio
async def test_update_sprint_budget(client, auth_headers, test_project, db):
    """Test updating sprint budget."""
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Budget Update Sprint",
        status=SprintStatus.PLANNED,
        budget=10,
    )

    response = await client.patch(
        f"/api/sprints/{sprint.id}",
        headers=auth_headers,
        json={"budget": 25},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["budget"] == 25


@pytest.mark.asyncio
async def test_close_sprint_with_rituals_enters_limbo_via_api(client, auth_headers, test_project, db):
    """Test closing sprint via API enters limbo when rituals exist."""
    from app.oxyde_models.ritual import OxydeRitual
    from app.enums import RitualTrigger, ApprovalMode

    # Create a ritual for the project
    ritual = await OxydeRitual.objects.create(
        project_id=test_project.id,
        name="Test Ritual",
        prompt="Run the test suite",
        trigger=RitualTrigger.EVERY_SPRINT,
        approval_mode=ApprovalMode.AUTO,
    )

    # Create active and next sprint
    active_sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Current Sprint",
        status=SprintStatus.ACTIVE,
    )
    next_sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Next Sprint",
        status=SprintStatus.PLANNED,
    )

    response = await client.post(
        f"/api/sprints/{active_sprint.id}/close",
        headers=auth_headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert data["limbo"] is True
    assert data["status"] == "active"  # Still active, just in limbo


@pytest.mark.asyncio
async def test_close_sprint_with_only_ticket_rituals_does_not_enter_limbo_via_api(
    client, auth_headers, test_project, db
):
    """CHT-1278 regression: a project configured with only ticket-scoped
    rituals (TICKET_CLOSE/TICKET_CLAIM) must fully rotate on close, not
    get stuck in limbo=True with nothing to attest. Mirrors the ticket's
    repro: create_ritual(trigger="ticket_close") only, then close_sprint.
    """
    from app.oxyde_models.ritual import OxydeRitual
    from app.enums import RitualTrigger, ApprovalMode

    await OxydeRitual.objects.create(
        project_id=test_project.id,
        name="Ticket Close Ritual",
        prompt="Do a thing on close",
        trigger=RitualTrigger.TICKET_CLOSE,
        approval_mode=ApprovalMode.AUTO,
    )

    active_sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Current Sprint",
        status=SprintStatus.ACTIVE,
    )
    await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Next Sprint",
        status=SprintStatus.PLANNED,
    )

    response = await client.post(
        f"/api/sprints/{active_sprint.id}/close",
        headers=auth_headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert data["limbo"] is False
    assert data["status"] == "completed"

    # And the project must not report itself in limbo afterward.
    limbo_response = await client.get(
        f"/api/rituals/limbo?project_id={test_project.id}",
        headers=auth_headers,
    )
    assert limbo_response.status_code == 200
    assert limbo_response.json()["in_limbo"] is False


# ============== Budget Transaction Tests (CHT-401) ==============


@pytest.mark.asyncio
async def test_budget_transaction_created_on_issue_done(client, auth_headers, test_project, test_user, db):
    """Test that a BudgetTransaction is created when an issue is completed.

    CHT-401: When an issue is marked as done, a transaction record should be
    created in the budget_transactions table for audit purposes.
    """
    from app.oxyde_models.issue import OxydeBudgetTransaction

    # Create an active sprint with a budget
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Transaction Test Sprint",
        status=SprintStatus.ACTIVE,
        budget=20,
        points_spent=0,
    )

    # Create an issue with an estimate
    issue = await OxydeIssue.objects.create(
        project_id=test_project.id,
        identifier=f"{test_project.key}-300",
        number=300,
        title="Transaction Test Issue",
        estimate=5,
        creator_id=test_user.id,
    )

    # Complete the issue
    response = await client.patch(
        f"/api/issues/{issue.id}",
        headers=auth_headers,
        json={"status": "done"},
    )
    assert response.status_code == 200

    # Verify a BudgetTransaction was created
    transactions = await OxydeBudgetTransaction.objects.filter(issue_id=issue.id).all()
    assert len(transactions) == 1, "BudgetTransaction should be created on issue completion"
    transaction = transactions[0]
    assert transaction.sprint_id == sprint.id
    assert transaction.points == 5
    assert transaction.issue_identifier == f"{test_project.key}-300"
    assert transaction.issue_title == "Transaction Test Issue"
    assert transaction.sprint_name == "Transaction Test Sprint"


@pytest.mark.asyncio
async def test_budget_transaction_contains_denormalized_data(client, auth_headers, test_project, test_user, db):
    """Test that BudgetTransaction contains denormalized issue/sprint data.

    CHT-401: The transaction should store a snapshot of issue_identifier,
    issue_title, and sprint_name at the time of completion for historical accuracy.
    """
    from app.oxyde_models.issue import OxydeBudgetTransaction

    # Create an active sprint
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Original Sprint Name",
        status=SprintStatus.ACTIVE,
        budget=10,
    )

    # Create and complete an issue
    issue = await OxydeIssue.objects.create(
        project_id=test_project.id,
        identifier=f"{test_project.key}-301",
        number=301,
        title="Original Issue Title",
        estimate=2,
        creator_id=test_user.id,
    )

    response = await client.patch(
        f"/api/issues/{issue.id}",
        headers=auth_headers,
        json={"status": "done"},
    )
    assert response.status_code == 200

    # Now rename both the sprint and issue
    sprint.name = "Renamed Sprint"
    issue.title = "Renamed Issue Title"
    await issue.save(update_fields={"title"})

    # The transaction should still have the ORIGINAL names (denormalized)
    transactions = await OxydeBudgetTransaction.objects.filter(issue_id=issue.id).all()
    assert len(transactions) == 1
    transaction = transactions[0]

    assert transaction.sprint_name == "Original Sprint Name", "Sprint name should be denormalized"
    assert transaction.issue_title == "Original Issue Title", "Issue title should be denormalized"


@pytest.mark.asyncio
async def test_list_transactions_endpoint(client, auth_headers, test_project, test_user, db):
    """Test GET /sprints/{sprint_id}/transactions endpoint.

    CHT-401: Endpoint should return the list of budget transactions for a sprint.
    """
    from app.oxyde_models.issue import OxydeBudgetTransaction

    # Create an active sprint
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Transactions List Sprint",
        status=SprintStatus.ACTIVE,
        budget=50,
    )

    # Create multiple transactions directly
    for i in range(3):
        tx = await OxydeBudgetTransaction.objects.create(
            sprint_id=sprint.id,
            issue_id=None,  # Can be null
            user_id=test_user.id,
            points=i + 1,
            issue_identifier=f"{test_project.key}-{400 + i}",
            issue_title=f"Transaction Issue {i}",
            sprint_name=sprint.name,
        )

    # Fetch transactions via API
    response = await client.get(
        f"/api/sprints/{sprint.id}/transactions",
        headers=auth_headers,
    )
    assert response.status_code == 200
    data = response.json()

    assert len(data) == 3
    # Should be ordered by created_at desc (most recent first)
    assert data[0]["points"] == 3
    assert data[1]["points"] == 2
    assert data[2]["points"] == 1


@pytest.mark.asyncio
async def test_list_transactions_empty(client, auth_headers, test_project, db):
    """Test GET /sprints/{sprint_id}/transactions returns empty list for new sprint."""
    # Create a sprint with no transactions
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Empty Sprint",
        status=SprintStatus.ACTIVE,
    )

    response = await client.get(
        f"/api/sprints/{sprint.id}/transactions",
        headers=auth_headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert data == []


@pytest.mark.asyncio
async def test_list_transactions_not_found(client, auth_headers):
    """Test GET /sprints/{sprint_id}/transactions returns 404 for nonexistent sprint."""
    response = await client.get(
        "/api/sprints/00000000-0000-0000-0000-000000000000/transactions",
        headers=auth_headers,
    )
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_list_transactions_not_member(client, auth_headers2, test_project, db):
    """Test GET /sprints/{sprint_id}/transactions returns 404 when not a team member."""
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Member Check Sprint",
        status=SprintStatus.ACTIVE,
    )

    response = await client.get(
        f"/api/sprints/{sprint.id}/transactions",
        headers=auth_headers2,
    )
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_list_transactions_with_pagination(client, auth_headers, test_project, test_user, db):
    """Test GET /sprints/{sprint_id}/transactions supports skip and limit."""
    from app.oxyde_models.issue import OxydeBudgetTransaction

    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Pagination Sprint",
        status=SprintStatus.ACTIVE,
    )

    # Create 5 transactions
    for i in range(5):
        tx = await OxydeBudgetTransaction.objects.create(
            sprint_id=sprint.id,
            user_id=test_user.id,
            points=i + 1,
            issue_identifier=f"{test_project.key}-{500 + i}",
            issue_title=f"Paginated Issue {i}",
            sprint_name=sprint.name,
        )

    response = await client.get(
        f"/api/sprints/{sprint.id}/transactions?skip=1&limit=2",
        headers=auth_headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2


@pytest.mark.asyncio
async def test_budget_transaction_no_duplicate_on_status_unchanged(client, auth_headers, test_project, test_user, db):
    """Test that updating a done issue doesn't create duplicate transactions.

    If an issue is already done and we update it (e.g., change title),
    no new BudgetTransaction should be created.
    """
    from app.oxyde_models.issue import OxydeBudgetTransaction
    from app.enums import IssueStatus

    # Create an active sprint
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="No Duplicate Sprint",
        status=SprintStatus.ACTIVE,
        budget=20,
    )

    # Create an issue already marked as done
    issue = await OxydeIssue.objects.create(
        project_id=test_project.id,
        identifier=f"{test_project.key}-600",
        number=600,
        title="Already Done Issue",
        estimate=3,
        status=IssueStatus.DONE,
        creator_id=test_user.id,
    )

    # Update the issue title (not status)
    response = await client.patch(
        f"/api/issues/{issue.id}",
        headers=auth_headers,
        json={"title": "Renamed Done Issue"},
    )
    assert response.status_code == 200

    # Count transactions for this issue - should be 0
    transactions = await OxydeBudgetTransaction.objects.filter(issue_id=issue.id).all()
    assert len(transactions) == 0, "No transaction should be created when done issue is updated"


# --- Sprint model property tests (CHT-921) ---

class TestSprintModelProperties:
    """Unit tests for Sprint model computed properties."""

    def test_in_arrears_no_budget(self):
        """Sprint with no budget is never in arrears."""
        sprint = OxydeSprint(name="test", project_id="p1", budget=None, points_spent=100)
        assert sprint.in_arrears is False

    def test_in_arrears_under_budget(self):
        """Sprint under budget is not in arrears."""
        sprint = OxydeSprint(name="test", project_id="p1", budget=20, points_spent=15)
        assert sprint.in_arrears is False

    def test_in_arrears_over_budget(self):
        """Sprint over budget is in arrears."""
        sprint = OxydeSprint(name="test", project_id="p1", budget=20, points_spent=25)
        assert sprint.in_arrears is True

    def test_a_budget_of_zero_is_a_budget(self):
        sprint = OxydeSprint(name="test", project_id="p1", budget=0, points_spent=1)
        assert (sprint.in_arrears, sprint.arrears_by, sprint.points_remaining) == (True, 1, -1)

    def test_arrears_by_is_zero_unless_over(self):
        for budget, spent in ((None, 5), (5, 5), (5, 3)):
            assert OxydeSprint(name="t", project_id="p1", budget=budget, points_spent=spent).arrears_by == 0

    def test_points_remaining_none(self):
        """Sprint with no budget returns None remaining."""
        sprint = OxydeSprint(name="test", project_id="p1", budget=None, points_spent=5)
        assert sprint.points_remaining is None

    def test_points_remaining_value(self):
        """Sprint with budget returns correct remaining."""
        sprint = OxydeSprint(name="test", project_id="p1", budget=20, points_spent=8)
        assert sprint.points_remaining == 12



# --- Sprint service-level coverage tests (CHT-922) ---

@pytest.mark.asyncio
async def test_sprint_service_close_non_active_raises(db, test_project):
    """Closing a non-active sprint raises ValueError (covers sprint_service.py L127)."""
    from app.services.sprint_service import SprintService

    planned_sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Planned Sprint",
        status=SprintStatus.PLANNED,
    )

    service = SprintService()
    with pytest.raises(ValueError, match="Can only close an active sprint"):
        await service.close_sprint(planned_sprint)


@pytest.mark.asyncio
async def test_sprint_service_close_creates_next_if_missing(db, test_project):
    """Closing active sprint when no next sprint exists creates one (covers sprint_service.py L137-146)."""
    from app.services.sprint_service import SprintService

    # Remove any existing planned sprints so close_sprint has to create one
    from oxyde import execute_raw
    await execute_raw(
        "DELETE FROM sprints WHERE project_id = ? AND status = ?",
        [test_project.id, SprintStatus.PLANNED.name],
    )

    # Create an active sprint with no next sprint
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Active Sprint",
        status=SprintStatus.ACTIVE,
        budget=20,
    )

    service = SprintService()
    await service.close_sprint(sprint)

    # Without rituals, sprint should be completed (not limbo)
    sprint = await OxydeSprint.objects.get(id=sprint.id)
    assert sprint.status == SprintStatus.COMPLETED

    # A new planned sprint should have been created
    from oxyde import execute_raw
    planned_result = await execute_raw(
        "SELECT COUNT(*) as cnt FROM sprints WHERE project_id = ? AND status = ?",
        [test_project.id, SprintStatus.PLANNED.name],
    )
    assert planned_result[0]["cnt"] >= 1


@pytest.mark.asyncio
async def test_sprint_service_delete(db, test_project):
    """Test SprintService.delete (covers sprint_service.py L245-246)."""
    from app.services.sprint_service import SprintService

    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="To Delete",
        status=SprintStatus.PLANNED,
    )
    sprint_id = sprint.id

    service = SprintService()
    await service.delete(sprint)

    result = await OxydeSprint.objects.filter(id=sprint_id).all()
    assert len(result) == 0


# --- Sprints record when they ran; nothing schedules them (CHT-1366) ---


@pytest.mark.asyncio
async def test_sprint_dates_are_outputs_of_rotation(db, test_project):
    """activated_at is stamped when a sprint becomes active and closed_at
    when the close rotates it; neither is ever an input. A sprint ends when
    its budget is spent, not on a date, so these are the only dates it has."""
    from datetime import datetime, timezone

    from app.services.sprint_service import SprintService

    service = SprintService()
    before = datetime.now(timezone.utc)
    current, next_sprint = await service.ensure_sprints_exist(test_project.id)

    assert current.activated_at is not None and current.activated_at >= before
    assert current.closed_at is None
    assert next_sprint.activated_at is None and next_sprint.closed_at is None

    closed = await service.close_sprint(current)
    assert closed.status == SprintStatus.COMPLETED
    assert closed.closed_at is not None and closed.closed_at >= closed.activated_at

    now_active = await service.get_current_sprint(test_project.id)
    assert now_active.id == next_sprint.id
    assert now_active.activated_at is not None and now_active.activated_at >= closed.activated_at
    assert now_active.closed_at is None


@pytest.mark.asyncio
async def test_sprint_create_and_update_ignore_dates(client, auth_headers, test_sprint):
    """A client that still sends start_date/end_date is not rejected; the
    fields are simply not part of the sprint any more."""
    response = await client.patch(
        f"/api/sprints/{test_sprint.id}",
        json={"start_date": "2026-01-01T00:00:00Z", "end_date": "2026-01-14T00:00:00Z", "budget": 21},
        headers=auth_headers,
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["budget"] == 21
    assert "start_date" not in body and "end_date" not in body
    assert "activated_at" in body and "closed_at" in body


@pytest.mark.asyncio
async def test_round_robin_sprint_group_rotates_across_closes(db, test_project, test_user):
    """CHT-1280: a ROUND_ROBIN EVERY_SPRINT group gates a different sibling
    on each successive sprint close. Observed live for four closes running
    before this: the first sibling every time, the second never, because no
    rotation path ever advanced the group's pointer."""
    from app.enums import RitualTrigger, SelectionMode
    from app.oxyde_models.ritual import OxydeRitualGroup, OxydeRitual
    from app.services.ritual_service import RitualService
    from app.services.sprint_service import SprintService

    group = await OxydeRitualGroup.objects.create(
        project_id=test_project.id, name="Deep Work Rotation", selection_mode=SelectionMode.ROUND_ROBIN,
    )
    first = await OxydeRitual.objects.create(
        project_id=test_project.id, name="architecture-review", prompt="review", weight=1,
        trigger=RitualTrigger.EVERY_SPRINT, group_id=group.id,
    )
    second = await OxydeRitual.objects.create(
        project_id=test_project.id, name="document-feature", prompt="document", weight=1,
        trigger=RitualTrigger.EVERY_SPRINT, group_id=group.id,
    )
    sprint = await OxydeSprint.objects.create(project_id=test_project.id, name="S1", status=SprintStatus.ACTIVE)
    await OxydeSprint.objects.create(project_id=test_project.id, name="S2", status=SprintStatus.PLANNED)
    rituals, sprints = RitualService(), SprintService()

    gated = []
    for _ in range(3):
        closed = await sprints.close_sprint(sprint)
        assert closed.limbo is True
        pending = await rituals.get_pending_rituals(test_project.id, sprint.id)
        assert len(pending) == 1
        gated.append(pending[0].name)
        # The offer is stable for the whole limbo: listing again must name
        # the same ritual (nothing advances the pointer before rotation).
        assert (await rituals.get_pending_rituals(test_project.id, sprint.id))[0].name == pending[0].name
        # AUTO approval: attesting the last pending ritual completes the
        # limbo itself, so the explicit complete_limbo below is the loser
        # of that race and must not advance the group a second time.
        await rituals.attest(pending[0], sprint_id=sprint.id, user_id=test_user.id, note="done")
        await sprints.complete_limbo(sprint)
        sprint = await sprints.get_current_sprint(test_project.id)

    assert gated == ["architecture-review", "document-feature", "architecture-review"], gated
    group = await OxydeRitualGroup.objects.get(id=group.id)
    assert group.last_selected_ritual_id == first.id
    assert second.id != first.id


@pytest.mark.asyncio
async def test_round_robin_advances_on_an_immediate_rotation_too(db, test_project, test_user):
    """A sprint whose selected ritual was attested before the close rotates
    without limbo; the group still moves on, so the next sprint is gated on
    the other sibling rather than the same one again."""
    from app.enums import RitualTrigger, SelectionMode
    from app.oxyde_models.ritual import OxydeRitualGroup, OxydeRitual
    from app.services.ritual_service import RitualService
    from app.services.sprint_service import SprintService

    group = await OxydeRitualGroup.objects.create(
        project_id=test_project.id, name="rr", selection_mode=SelectionMode.ROUND_ROBIN,
    )
    a = await OxydeRitual.objects.create(
        project_id=test_project.id, name="a", prompt="a", weight=1,
        trigger=RitualTrigger.EVERY_SPRINT, group_id=group.id,
    )
    b = await OxydeRitual.objects.create(
        project_id=test_project.id, name="b", prompt="b", weight=1,
        trigger=RitualTrigger.EVERY_SPRINT, group_id=group.id,
    )
    sprint = await OxydeSprint.objects.create(project_id=test_project.id, name="S1", status=SprintStatus.ACTIVE)
    await OxydeSprint.objects.create(project_id=test_project.id, name="S2", status=SprintStatus.PLANNED)
    rituals, sprints = RitualService(), SprintService()

    await rituals.attest(a, sprint_id=sprint.id, user_id=test_user.id, note="early")  # pre-close attestation
    closed = await sprints.close_sprint(sprint)
    assert closed.limbo is False and closed.status == SprintStatus.COMPLETED

    nxt = await sprints.get_current_sprint(test_project.id)
    assert [r.name for r in await rituals.get_pending_rituals(test_project.id, nxt.id)] == ["b"]
    assert (await OxydeRitualGroup.objects.get(id=group.id)).last_selected_ritual_id == a.id
    assert b.id != a.id


@pytest.mark.asyncio
async def test_two_closes_of_one_sprint_rotate_once(db, test_project, test_user):
    """CHT-1404: close_sprint's pre-checks run on the caller's copy of the
    row, so two closes that both read it ACTIVE both reach the rotation
    branch. The transition is claimed with a conditional UPDATE: the loser
    must not activate a second sprint, create a second Next, or advance a
    round-robin group a second time (A -> B -> A would skip a sibling)."""
    from app.enums import RitualTrigger, SelectionMode
    from app.oxyde_models.ritual import OxydeRitualGroup, OxydeRitual
    from app.services.ritual_service import RitualService
    from app.services.sprint_service import SprintService

    group = await OxydeRitualGroup.objects.create(
        project_id=test_project.id, name="rr", selection_mode=SelectionMode.ROUND_ROBIN,
    )
    a = await OxydeRitual.objects.create(
        project_id=test_project.id, name="a", prompt="a", weight=1,
        trigger=RitualTrigger.EVERY_SPRINT, group_id=group.id,
    )
    b = await OxydeRitual.objects.create(
        project_id=test_project.id, name="b", prompt="b", weight=1,
        trigger=RitualTrigger.EVERY_SPRINT, group_id=group.id,
    )
    sprint = await OxydeSprint.objects.create(project_id=test_project.id, name="S1", status=SprintStatus.ACTIVE)
    await OxydeSprint.objects.create(project_id=test_project.id, name="S2", status=SprintStatus.PLANNED)
    rituals, sprints = RitualService(), SprintService()
    # Both siblings attested up front, so neither close finds anything
    # pending and both reach the rotation branch (the second would
    # otherwise be diverted into limbo by the sibling the first advanced to).
    await rituals.attest(a, sprint_id=sprint.id, user_id=test_user.id, note="early")
    await rituals.attest(b, sprint_id=sprint.id, user_id=test_user.id, note="early")

    # Two callers, each holding its own ACTIVE copy of the row.
    first_copy = await OxydeSprint.objects.get(id=sprint.id)
    second_copy = await OxydeSprint.objects.get(id=sprint.id)
    assert second_copy.status == SprintStatus.ACTIVE and second_copy.limbo is False

    winner = await sprints.close_sprint(first_copy)
    assert winner.status == SprintStatus.COMPLETED
    loser = await sprints.close_sprint(second_copy)  # stale copy: does not raise, does not rotate
    assert loser.status == SprintStatus.COMPLETED and loser.limbo is False

    all_sprints = await OxydeSprint.objects.filter(project_id=test_project.id).all()
    by_status = {}
    for s in all_sprints:
        by_status.setdefault(s.status, []).append(s.name)
    assert by_status[SprintStatus.ACTIVE] == ["S2"], by_status  # not S2 and S3
    assert len(by_status[SprintStatus.PLANNED]) == 1, by_status  # one new Next, not two
    assert (await OxydeRitualGroup.objects.get(id=group.id)).last_selected_ritual_id == a.id  # advanced once
    assert loser.closed_at == winner.closed_at  # not re-stamped by the loser


@pytest.mark.asyncio
async def test_a_stale_close_does_not_move_spillover_after_the_rotation(db, test_project, test_user):
    """The loser must write nothing. Before the guard ran first, a stale
    close still looked up "the next sprint" (now the freshly created
    PLANNED one, past the newly ACTIVE one) and moved any incomplete issue
    still on the closed sprint there, skipping the active sprint."""
    from app.enums import IssueStatus
    from app.services.sprint_service import SprintService

    sprint = await OxydeSprint.objects.create(project_id=test_project.id, name="S1", status=SprintStatus.ACTIVE)
    await OxydeSprint.objects.create(project_id=test_project.id, name="S2", status=SprintStatus.PLANNED)
    sprints = SprintService()
    first_copy = await OxydeSprint.objects.get(id=sprint.id)
    second_copy = await OxydeSprint.objects.get(id=sprint.id)

    await sprints.close_sprint(first_copy)
    # An issue assigned to the (now COMPLETED) sprint after the close:
    # PATCH /issues accepts any existing sprint of the project.
    late = await OxydeIssue.objects.create(
        project_id=test_project.id, identifier="PROJ-900", number=900, title="late",
        status=IssueStatus.TODO, creator_id=test_user.id, sprint_id=sprint.id,
    )
    await sprints.close_sprint(second_copy)

    late = await OxydeIssue.objects.get(id=late.id)
    assert late.sprint_id == sprint.id  # untouched; the loser did no work


@pytest.mark.asyncio
async def test_a_stale_close_after_rotation_cannot_put_a_completed_sprint_in_limbo(db, test_project, test_user):
    """The limbo branch's guard: the winner rotates and advances the
    round-robin pointer to `a`; the stale loser then computes its pending
    set AFTER that, gets sibling `b` (unattested), and takes the limbo
    branch against a COMPLETED row. Without the `status = ACTIVE` clause
    that left a COMPLETED sprint with limbo = 1."""
    from app.enums import RitualTrigger, SelectionMode
    from app.oxyde_models.ritual import OxydeRitualGroup, OxydeRitual
    from app.services.ritual_service import RitualService
    from app.services.sprint_service import SprintService

    group = await OxydeRitualGroup.objects.create(
        project_id=test_project.id, name="rr", selection_mode=SelectionMode.ROUND_ROBIN,
    )
    a = await OxydeRitual.objects.create(
        project_id=test_project.id, name="a", prompt="a", weight=1,
        trigger=RitualTrigger.EVERY_SPRINT, group_id=group.id,
    )
    await OxydeRitual.objects.create(
        project_id=test_project.id, name="b", prompt="b", weight=1,
        trigger=RitualTrigger.EVERY_SPRINT, group_id=group.id,
    )
    sprint = await OxydeSprint.objects.create(project_id=test_project.id, name="S1", status=SprintStatus.ACTIVE)
    await OxydeSprint.objects.create(project_id=test_project.id, name="S2", status=SprintStatus.PLANNED)
    rituals, sprints = RitualService(), SprintService()
    await rituals.attest(a, sprint_id=sprint.id, user_id=test_user.id, note="early")  # only a

    first_copy = await OxydeSprint.objects.get(id=sprint.id)
    second_copy = await OxydeSprint.objects.get(id=sprint.id)
    winner = await sprints.close_sprint(first_copy)
    assert winner.status == SprintStatus.COMPLETED
    assert [r.name for r in await rituals.get_pending_rituals(test_project.id, sprint.id)] == ["b"]

    loser = await sprints.close_sprint(second_copy)
    assert loser.status == SprintStatus.COMPLETED and loser.limbo is False


@pytest.mark.asyncio
async def test_status_and_name_null_leave_them(client, auth_headers, test_project, db):
    """CHT-1924 review 3: an explicit null was written and failed NOT NULL (500)."""
    from datetime import datetime, timezone
    from app.enums import SprintStatus
    from app.oxyde_models.sprint import OxydeSprint

    await OxydeSprint.objects.filter(project_id=test_project.id).delete()
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id, name="S", status=SprintStatus.ACTIVE, budget=10, budget_explicit=True,
        activated_at=datetime.now(timezone.utc),
    )
    r = await client.patch(f"/api/sprints/{sprint.id}", headers=auth_headers,
                           json={"status": None, "name": None, "description": "d"})
    assert r.status_code == 200, r.text
    assert (r.json()["status"], r.json()["name"]) == ("active", "S")


@pytest.mark.asyncio
async def test_an_agent_can_raise_a_sprint_budget(client, agent_headers, test_project, db):
    """Budgets are not gates (CHT-1924 reverted)."""
    from datetime import datetime, timezone
    from app.enums import SprintStatus
    from app.oxyde_models.sprint import OxydeSprint

    await OxydeSprint.objects.filter(project_id=test_project.id).delete()
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id, name="S", status=SprintStatus.ACTIVE, budget=10, budget_explicit=True,
        activated_at=datetime.now(timezone.utc),
    )
    r = await client.patch(f"/api/sprints/{sprint.id}", headers=agent_headers, json={"budget": 50})
    assert r.status_code == 200, r.text
    assert r.json()["budget"] == 50


@pytest.mark.asyncio
async def test_an_agent_can_change_a_sprint_status_by_hand(client, agent_headers, test_project, db):
    """CHT-1924 reverted (PR #492 review 4)."""

    await OxydeSprint.objects.filter(project_id=test_project.id).delete()
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id, name="Next", status=SprintStatus.PLANNED, budget=10, budget_explicit=True,
    )
    r = await client.patch(f"/api/sprints/{sprint.id}", headers=agent_headers, json={"status": "active"})
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "active"


async def test_a_second_active_sprint_is_refused_with_409(client, auth_headers, test_project):
    """A project has exactly one active sprint (CHT-1242): setting a
    planned sprint active by hand while another is active is a 409, and
    the planned one stays planned."""
    active = await OxydeSprint.objects.create(
        project_id=test_project.id, name="Now", status=SprintStatus.ACTIVE,
    )
    planned = await OxydeSprint.objects.create(
        project_id=test_project.id, name="Later", status=SprintStatus.PLANNED,
    )
    r = await client.patch(f"/api/sprints/{planned.id}", headers=auth_headers, json={"status": "active"})
    assert r.status_code == 409, r.text
    assert "already has an active sprint" in r.json()["detail"]
    await planned.refresh()
    await active.refresh()
    assert planned.status == SprintStatus.PLANNED
    assert planned.activated_at is None
    assert active.status == SprintStatus.ACTIVE


async def test_an_activation_that_loses_the_race_is_a_409(client, auth_headers, test_project, monkeypatch):
    """The pre-check passed but another sprint was activated before the
    write: the unique index refuses it, and the caller gets the same 409
    (CHT-1242, PR #581 review I2)."""
    from app.services.sprint_service import SprintService

    async def saw_none(self, sprint):
        return None

    await OxydeSprint.objects.create(project_id=test_project.id, name="Now", status=SprintStatus.ACTIVE)
    planned = await OxydeSprint.objects.create(
        project_id=test_project.id, name="Later", status=SprintStatus.PLANNED,
    )
    monkeypatch.setattr(SprintService, "_another_active_sprint", saw_none)
    r = await client.patch(f"/api/sprints/{planned.id}", headers=auth_headers, json={"status": "active"})
    assert r.status_code == 409, r.text
    assert "already has an active sprint" in r.json()["detail"]
    await planned.refresh()
    assert planned.status == SprintStatus.PLANNED
    assert await OxydeSprint.objects.filter(project_id=test_project.id, status=SprintStatus.ACTIVE).count() == 1


@pytest.mark.asyncio
async def test_rotation_never_reuses_a_renamed_sprints_number(client, auth_headers, db, test_project):
    """CHT-1700: renaming the newest sprint ("Sprint 2" became "Launch
    week", through the API as people do) used to free its number, so the
    next rotation named a second "Sprint 2"."""
    from app.oxyde_models.sprint import OxydeSprint
    from app.services.sprint_service import SprintService

    service = SprintService()
    current, planned = await service.ensure_sprints_exist(test_project.id)
    assert (current.name, planned.name) == ("Sprint 1", "Sprint 2")
    renamed = await client.patch(f"/api/sprints/{planned.id}", json={"name": "Launch week"}, headers=auth_headers)
    assert renamed.status_code == 200, renamed.text

    await service.close_sprint(await OxydeSprint.objects.get(id=current.id))
    names = [s.name for s in await OxydeSprint.objects.filter(project_id=test_project.id).all()]
    assert sorted(names) == ["Launch week", "Sprint 1", "Sprint 3"]


@pytest.mark.asyncio
async def test_next_number_is_past_a_hand_made_higher_name(db, test_project):
    """A gap in the names (here made by hand) is kept, not filled."""
    from app.oxyde_models.sprint import OxydeSprint

    for name in ("Sprint 1", "Sprint 5", "Sprint ９", "Sprint 1_000"):
        await OxydeSprint.objects.create(project_id=test_project.id, name=name, status=SprintStatus.COMPLETED)
    # Only "Sprint <ASCII digits>" counts: not a full-width digit or an
    # underscore, either of which would give 10 or 1001 (PR #622 review).
    assert await sprint_rotation.next_sprint_number(test_project.id) == 6
    # Spaces around a name typed by hand don't hide its number (PR #624).
    await OxydeSprint.objects.create(project_id=test_project.id, name="Sprint 7 ", status=SprintStatus.COMPLETED)
    assert await sprint_rotation.next_sprint_number(test_project.id) == 8


async def test_concurrent_first_calls_make_one_planned_sprint(test_project):
    """CHT-2176: concurrent first calls to ensure_sprints_exist used to
    leave a dozen planned sprints. Now every caller gets the same one."""
    import asyncio
    from app.services.sprint_service import SprintService

    results = await asyncio.gather(*(
        SprintService().ensure_sprints_exist(test_project.id) for _ in range(10)
    ))
    assert len({nxt.id for _, nxt in results}) == 1
    assert len({cur.id for cur, _ in results}) == 1
    assert await OxydeSprint.objects.filter(
        project_id=test_project.id, status=SprintStatus.PLANNED,
    ).count() == 1


async def test_a_planned_insert_that_loses_the_race_returns_the_winner(test_project, monkeypatch):
    """The "no planned sprint yet" read passed, but another caller
    inserted one first: the loser deletes its own sprint before
    committing and returns the first one inserted, even when its own
    created_at would sort first (CHT-2176)."""
    from datetime import datetime, timedelta, timezone
    from app.services.sprint_service import SprintService

    service = SprintService()
    current, winner = await service.ensure_sprints_exist(test_project.id)
    # Our created_at would sort first, but the winner was inserted first.
    await OxydeSprint.objects.filter(id=winner.id).update(
        created_at=datetime.now(timezone.utc) + timedelta(hours=1),
    )
    real_get_next = sprint_rotation.planned_sprint
    calls = {"n": 0}

    async def none_then_real(project_id):
        calls["n"] += 1
        return None if calls["n"] == 1 else await real_get_next(project_id)

    monkeypatch.setattr(sprint_rotation, "planned_sprint", none_then_real)
    _, got = await service.ensure_sprints_exist(test_project.id)
    assert calls["n"] == 2, "the race was not taken"
    assert got.id == winner.id
    assert await OxydeSprint.objects.filter(
        project_id=test_project.id, status=SprintStatus.PLANNED,
    ).count() == 1


async def test_a_loser_whose_winner_was_activated_tries_again(test_project, monkeypatch):
    """PR #708 review I1: if a close activated the winner after the
    loser's check, the loser must not hand back the active sprint as
    "next". It tries again and makes the planned sprint (CHT-2176)."""
    from app.services.sprint_service import SprintService

    service = SprintService()
    current, winner = await service.ensure_sprints_exist(test_project.id)
    real_get_next = sprint_rotation.planned_sprint
    calls = {"n": 0}

    async def race_a_close(project_id):
        calls["n"] += 1
        if calls["n"] == 1:
            return None  # ensure_sprints_exist's own read: "none yet"
        if calls["n"] == 2:
            # After the loser committed: a close rotated meanwhile.
            await OxydeSprint.objects.filter(id=current.id).update(status=SprintStatus.COMPLETED)
            await OxydeSprint.objects.filter(id=winner.id).update(status=SprintStatus.ACTIVE)
        return await real_get_next(project_id)

    monkeypatch.setattr(sprint_rotation, "planned_sprint", race_a_close)
    monkeypatch.setattr(sprint_rotation, "active_sprint", lambda pid: _sprint(current))
    _, got = await service.ensure_sprints_exist(test_project.id)
    assert calls["n"] >= 2, "the race was not taken"
    assert got.id != winner.id
    assert got.status == SprintStatus.PLANNED
    assert await OxydeSprint.objects.filter(
        project_id=test_project.id, status=SprintStatus.PLANNED,
    ).count() == 1


async def _sprint(value):
    return value


class TestAFirstCloseBeforeAnySprint:
    """Sprints are made when first asked for; a new project's first close
    can come before that, and is charged like any other (CHT-2348)."""

    @pytest.fixture
    async def new_project(self, test_project):
        from app.oxyde_models.project import OxydeProject
        await OxydeProject.objects.filter(id=test_project.id).update(default_sprint_budget=10)
        assert not await OxydeSprint.objects.filter(project_id=test_project.id).exists()
        return test_project

    @pytest.fixture
    def announced(self, monkeypatch):
        """Each sprint message sent: its points, and that it went out after
        the commit."""
        from oxyde.db.transaction import get_active_transaction
        seen = []

        async def send(team_id, message):
            if message["entity"] == "sprint":
                data = message["data"]
                seen.append((message["type"], data["name"], data["points_spent"], get_active_transaction() is None))
        # Below the layer that holds a message until the commit.
        monkeypatch.setattr("app.websocket.manager._send_to_team", send)
        return seen

    @pytest.mark.parametrize("filed_as", ["todo", "done"])
    async def test_it_charges_sprint_1(self, client, auth_headers, new_project, announced, filed_as):
        r = await client.post(f"/api/projects/{new_project.id}/issues", headers=auth_headers,
                              json={"title": "first", "estimate": 3, "status": filed_as})
        assert r.status_code == 201, r.text
        if filed_as != "done":
            r = await client.patch(f"/api/issues/{r.json()['id']}", headers=auth_headers, json={"status": "done"})
            assert r.status_code == 200, r.text

        sprint = (await client.get(f"/api/sprints/current?project_id={new_project.id}", headers=auth_headers)).json()
        assert (sprint["name"], sprint["points_spent"], sprint["budget"]) == ("Sprint 1", 3, 10)
        [charge] = await OxydeBudgetTransaction.objects.filter(sprint_id=sprint["id"]).all()
        assert (charge.issue_id, charge.points) == (r.json()["id"], 3)
        rows = await OxydeSprint.objects.filter(project_id=new_project.id).all()
        assert sorted(s.status.value for s in rows) == ["active", "planned"]
        assert announced == [("created", "Sprint 1", 3, True)]

    async def test_a_refused_close_leaves_no_sprint(self, client, auth_headers, new_project, announced):
        from app.oxyde_models.project import OxydeProject
        await OxydeProject.objects.filter(id=new_project.id).update(
            unestimated_handling=UnestimatedHandling.BLOCK_UNTIL_ESTIMATED)
        r = await client.post(f"/api/projects/{new_project.id}/issues", headers=auth_headers, json={"title": "first"})
        r = await client.patch(f"/api/issues/{r.json()['id']}", headers=auth_headers, json={"status": "done"})
        assert r.status_code == 400, r.text
        assert not await OxydeSprint.objects.filter(project_id=new_project.id).exists()
        assert announced == []

    async def test_two_first_closes_at_once_share_it(self, client, auth_headers, new_project):
        import asyncio
        ids = []
        for n in range(4):
            r = await client.post(f"/api/projects/{new_project.id}/issues", headers=auth_headers,
                                  json={"title": f"t{n}", "estimate": 1})
            ids.append(r.json()["id"])
        rs = await asyncio.gather(*(
            client.patch(f"/api/issues/{i}", headers=auth_headers, json={"status": "done"}) for i in ids))
        assert [r.status_code for r in rs] == [200] * 4
        [active] = await OxydeSprint.objects.filter(project_id=new_project.id, status=SprintStatus.ACTIVE).all()
        assert active.points_spent == 4
