"""`attest` on PATCH /issues/{id} (CHT-1472): the attestations and the
update are one write, so a refused update leaves nothing behind."""
import pytest

from app.enums import ApprovalMode, IssueStatus, RitualTrigger, SprintStatus
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity, OxydeTicketLimbo
from app.oxyde_models.ritual import OxydeRitualAttestation
from app.oxyde_models.sprint import OxydeSprint


async def patch(client, issue, headers, **body):
    return await client.patch(f"/api/issues/{issue.id}", headers=headers, json=body)


async def nothing_written(issue):
    row = await OxydeIssue.objects.get(id=issue.id)
    return (
        row.status == issue.status and row.assignee_id == issue.assignee_id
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
async def test_a_close_the_attestation_fired_is_undone_with_it(
    client, agent_headers, test_issue, test_sprint, auto_close_ritual,
):
    """An open close intent: attesting the last ritual closes the ticket
    and charges the sprint. A bad field in the same request undoes that."""
    await OxydeSprint.objects.filter(id=test_sprint.id).update(status=SprintStatus.ACTIVE)
    assert (await patch(client, test_issue, agent_headers, status="done")).status_code == 409
    before = (await OxydeSprint.objects.get(id=test_sprint.id)).points_spent
    r = await patch(client, test_issue, agent_headers, status="done", assignee_id="nobody",
                    attest={auto_close_ritual.name: "ok"})
    assert r.status_code == 400
    assert (await OxydeIssue.objects.get(id=test_issue.id)).status != IssueStatus.DONE
    assert (await OxydeSprint.objects.get(id=test_sprint.id)).points_spent == before
    assert not await OxydeRitualAttestation.objects.filter(issue_id=test_issue.id).count()
    # Asked again without it, the same call goes through, charged once.
    r = await patch(client, test_issue, agent_headers, status="done", attest={auto_close_ritual.name: "ok"})
    assert r.json()["status"] == "done"
    assert (await OxydeSprint.objects.get(id=test_sprint.id)).points_spent == before + (test_issue.estimate or 1)


@pytest.mark.asyncio
async def test_one_note_missing_records_none(client, agent_headers, test_issue, make_ritual, auto_close_ritual):
    other = await make_ritual(name="other", trigger=RitualTrigger.TICKET_CLOSE, approval_mode=ApprovalMode.AUTO)
    r = await patch(client, test_issue, agent_headers, status="done", attest={auto_close_ritual.name: "ok"})
    detail = r.json()["detail"]
    assert detail["unattested"] == [other.name] and detail["attested"] == []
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
