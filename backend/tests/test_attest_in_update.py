"""`attest` on PATCH /issues/{id} (CHT-1472): the attestations and the
update are one write, so a refused update leaves nothing behind."""
from datetime import datetime, timedelta, timezone

import pytest

from app.enums import ActivityType, ApprovalMode, IssueStatus, ReadyStatuses, RitualTrigger, SelectionMode, SprintStatus
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity, OxydeIssueLabel, OxydeTicketLimbo
from app.oxyde_models.label import OxydeLabel
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.ritual import OxydeRitualAttestation, OxydeRitualGroup
from app.oxyde_models.sprint import OxydeSprint


async def patch(client, issue, headers, **body):
    return await client.patch(f"/api/issues/{issue.id}", headers=headers, json=body)


async def nothing_written(issue):
    row = await OxydeIssue.objects.get(id=issue.id)
    return (
        all(getattr(row, f) == getattr(issue, f) for f in ("status", "assignee_id", "claimed_at", "lease_expires_at"))
        and not await OxydeRitualAttestation.objects.filter(issue_id=issue.id).count()
        and not await OxydeTicketLimbo.objects.filter(issue_id=issue.id).count()
        and not await OxydeIssueActivity.objects.filter(issue_id=issue.id).count()
    )


@pytest.mark.asyncio
async def test_attests_and_closes_in_one_request(client, agent_headers, test_issue, auto_close_ritual):
    r = await patch(client, test_issue, agent_headers, status="done", attest={auto_close_ritual.name: "ran them"})
    assert r.status_code == 200, r.text
    assert (r.json()["status"], r.json()["attested"]) == ("done", [auto_close_ritual.name])


@pytest.mark.asyncio
async def test_an_update_without_attest_says_so(client, agent_headers, test_issue):
    r = await patch(client, test_issue, agent_headers, title="New")
    assert r.json()["attested"] is None


@pytest.mark.asyncio
@pytest.mark.parametrize("body", [{"assignee_id": "nobody"}, {"parent_id": "nothing"}])
async def test_a_refused_field_records_nothing(client, agent_headers, test_issue, auto_close_ritual, body):
    r = await patch(client, test_issue, agent_headers, status="done", attest={auto_close_ritual.name: "ok"}, **body)
    assert r.status_code in (400, 404), r.text
    assert await nothing_written(test_issue)


@pytest.mark.asyncio
async def test_arrears_records_nothing(client, agent_headers, test_issue, test_sprint, auto_close_ritual):
    await OxydeSprint.objects.filter(id=test_sprint.id).update(status=SprintStatus.ACTIVE, budget=1, points_spent=5)
    r = await patch(client, test_issue, agent_headers, status="done", attest={auto_close_ritual.name: "ok"})
    assert r.json()["detail"]["error_code"] == "sprint_in_arrears"
    assert await nothing_written(test_issue)


@pytest.mark.asyncio
async def test_a_missing_estimate_records_nothing(client, agent_headers, test_issue, test_project, auto_claim_ritual):
    test_project.require_estimate_on_claim = True
    await test_project.save(update_fields={"require_estimate_on_claim"})
    test_issue.estimate = None
    await test_issue.save(update_fields={"estimate"})
    r = await patch(client, test_issue, agent_headers, status="in_progress", attest={auto_claim_ritual.name: "ok"})
    assert r.status_code == 400
    assert await nothing_written(test_issue)


@pytest.mark.asyncio
@pytest.mark.parametrize("refused_for", ["arrears", "estimate", "label", "backlog"])
async def test_a_start_no_answer_can_allow_asks_nobody_to_approve_it(
    client, agent_headers, test_issue, test_project, test_sprint, test_team, review_claim_ritual, refused_for,
    captured_broadcasts,
):
    """The answer to a review ritual asks the admins to approve the start,
    so one that is refused anyway must leave no such request (CHT-2481)."""
    said = refused_for
    if refused_for == "arrears":
        await OxydeSprint.objects.filter(id=test_sprint.id).update(
            status=SprintStatus.ACTIVE, budget=1, points_spent=5,
        )
    elif refused_for == "estimate":
        await OxydeProject.objects.filter(id=test_project.id).update(require_estimate_on_claim=True)
        await OxydeIssue.objects.filter(id=test_issue.id).update(estimate=None)
        said = "Estimate is required"
    elif refused_for == "label":
        label = await OxydeLabel.objects.create(team_id=test_team.id, name="Someday")
        await OxydeIssueLabel.objects.create(issue_id=test_issue.id, label_id=label.id)
        await OxydeProject.objects.filter(id=test_project.id).update(never_ready_labels='["Someday"]')
        said = "has the label 'Someday'"
    else:
        await OxydeProject.objects.filter(id=test_project.id).update(ready_statuses=ReadyStatuses.TODO)
        await OxydeIssue.objects.filter(id=test_issue.id).update(status=IssueStatus.BACKLOG)
        said = "hasn't been chosen yet"
    before = await OxydeIssue.objects.get(id=test_issue.id)
    captured_broadcasts.clear()

    r = await patch(client, test_issue, agent_headers, status="in_progress", attest={review_claim_ritual.name: "plan"})

    assert r.status_code == (409 if refused_for == "arrears" else 400), r.text
    assert said in r.text
    assert await nothing_written(before)
    assert not await OxydeInboxEntry.objects.filter(issue_id=test_issue.id).count()
    assert captured_broadcasts == []


async def activities(issue, *types):
    rows = await OxydeIssueActivity.objects.filter(issue_id=issue.id).all()
    return [r.activity_type for r in rows if r.activity_type in types]


@pytest.mark.asyncio
async def test_a_retried_close_charges_the_estimate_sent_with_it(
    client, agent_headers, test_issue, test_sprint, auto_close_ritual,
):
    """The refused close left an open intent, which the attestation
    completes. The request moves the ticket itself, once, with its fields."""
    await OxydeSprint.objects.filter(id=test_sprint.id).update(status=SprintStatus.ACTIVE)
    assert (await patch(client, test_issue, agent_headers, status="done")).status_code == 409
    before = (await OxydeSprint.objects.get(id=test_sprint.id)).points_spent
    notes = {auto_close_ritual.name: "ok"}

    r = await patch(client, test_issue, agent_headers, status="done", assignee_id="nobody", attest=notes)
    assert r.status_code in (400, 404)
    assert (await OxydeIssue.objects.get(id=test_issue.id)).status == test_issue.status
    assert (await OxydeSprint.objects.get(id=test_sprint.id)).points_spent == before
    assert (await OxydeTicketLimbo.objects.get(issue_id=test_issue.id)).cleared_at is None

    r = await patch(client, test_issue, agent_headers, status="done", estimate=5, attest=notes)
    assert r.status_code == 200, r.text
    assert (await OxydeSprint.objects.get(id=test_sprint.id)).points_spent == before + 5
    assert await activities(test_issue, ActivityType.INTENT_CLEARED) == [ActivityType.INTENT_CLEARED]


@pytest.mark.asyncio
async def test_attest_with_fields_but_no_status_charges_the_new_estimate(
    client, agent_headers, test_issue, test_sprint, auto_close_ritual,
):
    await OxydeSprint.objects.filter(id=test_sprint.id).update(status=SprintStatus.ACTIVE)
    before = (await OxydeSprint.objects.get(id=test_sprint.id)).points_spent
    await patch(client, test_issue, agent_headers, status="done")
    r = await patch(client, test_issue, agent_headers, estimate=5, attest={auto_close_ritual.name: "ok"})
    assert (r.json()["status"], r.json()["estimate"]) == ("done", 5)
    assert (await OxydeSprint.objects.get(id=test_sprint.id)).points_spent == before + 5


@pytest.mark.asyncio
async def test_someone_elses_claim_is_not_taken(client, agent_headers, auth_headers, test_issue, test_user, auto_claim_ritual):
    """Their claim waits on the ritual: attesting to claim the ticket
    oneself says so, and attesting alone completes theirs."""
    test_project = await OxydeProject.objects.get(id=test_issue.project_id)
    test_project.human_rituals_required = True
    await test_project.save(update_fields={"human_rituals_required"})
    r = await patch(client, test_issue, auth_headers, status="in_progress", assignee_id=test_user.id)
    assert r.status_code == 409, r.text
    notes = {auto_claim_ritual.name: "ok"}
    r = await patch(client, test_issue, agent_headers, status="in_progress", attest=notes)
    assert r.json()["detail"]["error_code"] == "intent_in_flight"
    assert not await OxydeRitualAttestation.objects.filter(issue_id=test_issue.id).count()
    r = await patch(client, test_issue, agent_headers, attest=notes)
    assert (r.json()["status"], r.json()["assignee_id"]) == ("in_progress", test_user.id)


@pytest.mark.asyncio
async def test_attest_alone_leaves_the_lease(client, agent_headers, test_issue, auto_close_ritual):
    r = await client.get("/api/auth/me", headers=agent_headers)
    r = await patch(client, test_issue, agent_headers, status="in_progress",
                    assignee_id=r.json()["id"], lease_seconds=8 * 3600)
    lease = r.json()["lease_expires_at"]
    r = await patch(client, test_issue, agent_headers, attest={auto_close_ritual.name: "ok"})
    assert lease and r.json()["lease_expires_at"] == lease


@pytest.mark.asyncio
async def test_what_was_undone_is_not_described_as_there(
    client, agent_headers, test_issue, review_close_ritual, auto_close_ritual,
):
    r = await patch(client, test_issue, agent_headers, status="done", attest={review_close_ritual.name: "ok"})
    detail = r.json()["detail"]
    assert set(detail["unattested"]) == {review_close_ritual.name, auto_close_ritual.name}
    assert detail["awaiting_approval"] == [] and detail["attested"] == []
    assert all(p["attestation"] is None for p in detail["pending_rituals"])
    assert "awaiting human approval" not in detail["message"]


@pytest.mark.asyncio
async def test_a_person_can_complete_a_gate_this_way(client, auth_headers, test_issue, gate_close_ritual):
    r = await patch(client, test_issue, auth_headers, status="done", attest={gate_close_ritual.name: "ok"})
    assert r.status_code == 200 and r.json()["status"] == "done", r.text
    assert r.json()["awaiting_approval"] is None


@pytest.mark.asyncio
async def test_a_claim_ahead_of_its_review_names_it(client, agent_headers, test_issue, review_claim_ritual):
    review_claim_ritual.claim_before_approval = True
    await review_claim_ritual.save(update_fields={"claim_before_approval"})
    r = await patch(client, test_issue, agent_headers, status="in_progress", attest={review_claim_ritual.name: "plan"})
    assert r.status_code == 200, r.text
    assert r.json()["claim_pending_review"] and r.json()["awaiting_approval"] == [review_claim_ritual.name]


@pytest.mark.asyncio
async def test_a_kept_refusal_resent_with_its_key_records_once(client, agent_headers, test_issue, review_claim_ritual):
    headers = {**agent_headers, "Idempotency-Key": "k-1"}
    for _ in range(2):
        r = await patch(client, test_issue, headers, status="in_progress", attest={review_claim_ritual.name: "plan"})
        assert r.status_code == 409 and r.json()["detail"]["attested"] == [review_claim_ritual.name]
    assert await OxydeRitualAttestation.objects.filter(issue_id=test_issue.id).count() == 1


@pytest.mark.asyncio
async def test_one_note_missing_records_none(client, agent_headers, test_issue, make_ritual, auto_close_ritual):
    other = await make_ritual(name="other", trigger=RitualTrigger.TICKET_CLOSE, approval_mode=ApprovalMode.AUTO)
    r = await patch(client, test_issue, agent_headers, status="done", attest={auto_close_ritual.name: "ok"})
    detail = r.json()["detail"]
    assert detail["unattested"] == [other.name, auto_close_ritual.name] and detail["attested"] == []
    assert "Nothing was recorded" in detail["message"]
    assert await nothing_written(test_issue)


@pytest.mark.asyncio
async def test_a_request_for_review_is_kept(client, agent_headers, auth_headers, test_issue, review_claim_ritual):
    """All that is left is a person's approval, so the attestation, which
    is what they approve, stays, and approving it moves the ticket."""
    r = await patch(client, test_issue, agent_headers, status="in_progress", attest={review_claim_ritual.name: "plan"})
    detail = r.json()["detail"]
    assert r.status_code == 409 and detail["attested"] == [review_claim_ritual.name]
    assert detail["awaiting_approval"] == [review_claim_ritual.name]
    assert "are recorded" in detail["message"]
    assert await OxydeRitualAttestation.objects.filter(issue_id=test_issue.id).count() == 1
    assert await OxydeInboxEntry.objects.filter(issue_id=test_issue.id).count()
    r = await client.post(
        f"/api/rituals/{review_claim_ritual.id}/approve-issue/{test_issue.id}", headers=auth_headers, json={},
    )
    assert r.status_code == 200, r.text
    assert (await OxydeIssue.objects.get(id=test_issue.id)).status == IssueStatus.IN_PROGRESS


@pytest.mark.asyncio
async def test_an_unknown_ritual_is_refused_by_name(client, agent_headers, test_issue, auto_close_ritual):
    r = await patch(client, test_issue, agent_headers, status="done",
                    attest={auto_close_ritual.name: "ok", "typo": "ok"})
    assert r.status_code == 400 and r.json()["detail"]["error_code"] == "ritual_not_pending"
    assert auto_close_ritual.name in r.json()["detail"]["message"]
    assert await nothing_written(test_issue)


@pytest.mark.asyncio
async def test_an_agent_cannot_complete_a_gate_this_way(client, agent_headers, test_issue, gate_close_ritual):
    r = await patch(client, test_issue, agent_headers, status="done", attest={gate_close_ritual.name: "ok"})
    assert r.status_code == 403
    assert await nothing_written(test_issue)


@pytest.mark.asyncio
async def test_attest_alone_and_again(client, agent_headers, test_issue, auto_close_ritual):
    for _ in range(2):
        r = await patch(client, test_issue, agent_headers, attest={auto_close_ritual.name: "ok"})
        assert r.status_code == 200 and r.json()["attested"] == [auto_close_ritual.name]
    assert r.json()["status"] == test_issue.status.value
    assert await OxydeRitualAttestation.objects.filter(issue_id=test_issue.id).count() == 1


@pytest.mark.asyncio
@pytest.mark.parametrize("trigger, new_status", [
    (RitualTrigger.TICKET_CLOSE, "done"), (RitualTrigger.TICKET_CLAIM, "in_progress"),
    (RitualTrigger.TICKET_CLAIM, "done"),
])
async def test_a_rotating_group_keeps_the_ritual_it_asked_for(
    client, agent_headers, test_issue, test_project, make_ritual, trigger, new_status,
):
    """Another ticket moves the rotation on between the refusal and the
    retry: this one is still held to what it was told, and records it."""
    group = await OxydeRitualGroup.objects.create(
        project_id=test_project.id, name="turns", selection_mode=SelectionMode.ROUND_ROBIN)
    a = await make_ritual(name="a", trigger=trigger, group_id=group.id)
    b = await make_ritual(name="b", trigger=trigger, group_id=group.id)
    r = await patch(client, test_issue, agent_headers, status=new_status)
    asked, = r.json()["detail"]["unattested"]
    await OxydeRitualGroup.objects.filter(id=group.id).update(last_selected_ritual_id={"a": a, "b": b}[asked].id)

    r = await patch(client, test_issue, agent_headers, status=new_status, attest={asked: "ok"})
    assert r.status_code == 200, r.text
    assert (r.json()["status"], r.json()["attested"]) == (new_status, [asked])
    assert (await OxydeRitualGroup.objects.get(id=group.id)).last_selected_ritual_id == {"a": a, "b": b}[asked].id


@pytest.mark.asyncio
@pytest.mark.parametrize("gate", [True, False])
async def test_a_claim_waiting_on_a_person_never_lapses(
    client, agent_headers, auth_headers, test_issue, test_user, make_ritual, gate,
):
    """Only one that waits on its own requester can be taken over, and the
    record then says whose it was."""
    ritual = await make_ritual(
        name="ask", trigger=RitualTrigger.TICKET_CLAIM, approval_mode=ApprovalMode.GATE if gate else ApprovalMode.AUTO)
    agent = (await client.get("/api/auth/me", headers=agent_headers)).json()["id"]
    r = await patch(client, test_issue, agent_headers, status="in_progress", assignee_id=agent)
    assert r.status_code == 409
    long_ago = datetime.now(timezone.utc) - timedelta(hours=1)
    await OxydeTicketLimbo.objects.filter(issue_id=test_issue.id).update(requested_at=long_ago)

    r = await patch(client, test_issue, auth_headers, status="in_progress", assignee_id=test_user.id, attest={ritual.name: "ok"})
    if gate:
        assert r.json()["detail"]["error_code"] == "intent_in_flight"
        assert (await OxydeTicketLimbo.objects.get(issue_id=test_issue.id)).cleared_at is None
    else:
        assert r.status_code == 200, r.text
        row = await OxydeIssueActivity.objects.get(issue_id=test_issue.id, activity_type=ActivityType.INTENT_CANCELED)
        assert row.old_value == agent


@pytest.mark.asyncio
async def test_retrying_ones_own_claim_with_a_status_alone_holds_the_ticket(
    client, agent_headers, test_issue, auto_claim_ritual,
):
    agent = (await client.get("/api/auth/me", headers=agent_headers)).json()["id"]
    await patch(client, test_issue, agent_headers, status="in_progress", assignee_id=agent)
    r = await patch(client, test_issue, agent_headers, status="in_progress", attest={auto_claim_ritual.name: "ok"})
    assert (r.json()["status"], r.json()["assignee_id"]) == ("in_progress", agent)
    assert r.json()["lease_expires_at"]


@pytest.mark.asyncio
async def test_a_close_that_passes_its_claim_ritual_met_that_claim(
    client, agent_headers, test_issue, auto_claim_ritual,
):
    await patch(client, test_issue, agent_headers, status="done")
    r = await patch(client, test_issue, agent_headers, status="done", attest={auto_claim_ritual.name: "ok"})
    assert r.json()["status"] == "done"
    assert await activities(test_issue, ActivityType.INTENT_CLEARED, ActivityType.INTENT_CANCELED) == [
        ActivityType.INTENT_CLEARED]


async def test_a_request_answered_beside_a_status_leaves_nothing_to_finish(
    client, agent_headers, test_issue, auto_close_ritual,
):
    """The status sent with the answer is the last word on where the ticket
    goes, even one it has already: no later start of the server closes it
    (CHT-2537)."""
    await OxydeIssue.objects.filter(id=test_issue.id).update(claimed_at=test_issue.created_at)
    assert (await patch(client, test_issue, agent_headers, status="done")).status_code == 409
    r = await patch(
        client, test_issue, agent_headers, status=test_issue.status.value, attest={auto_close_ritual.name: "ok"})
    assert r.status_code == 200, r.text
    assert await OxydeTicketLimbo.objects.filter(issue_id=test_issue.id, cleared_at__isnull=False).count() == 1
    assert await OxydeTicketLimbo.objects.filter(issue_id=test_issue.id, move_due=True).count() == 0
