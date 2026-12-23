"""`expect` on PATCH /issues/{id} (CHT-2549): saved only if the fields it
names still hold what the caller last saw."""
import asyncio
from datetime import datetime, timedelta, timezone
from unittest.mock import patch as mock_patch

import pytest

from app.enums import InboxEntryKind, IssueStatus
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity, OxydeIssueLabel, OxydeTicketLimbo
from app.oxyde_models.ritual import OxydeRitualAttestation
from app.schemas.issue import IssueExpect, IssueResponse, IssueUpdate
from app.services.issue_service import IssueService

pytestmark = pytest.mark.asyncio


async def patch(client, issue, headers, **body):
    return await client.patch(f"/api/issues/{issue.id}", headers=headers, json=body)


async def test_a_field_still_as_seen_is_saved(client, auth_headers, test_issue):
    r = await patch(client, test_issue, auth_headers, title="New", expect={"title": test_issue.title})
    assert r.status_code == 200, r.text
    assert r.json()["title"] == "New"


async def test_a_field_changed_since_is_kept_and_the_ticket_is_in_the_answer(client, auth_headers, test_issue):
    await patch(client, test_issue, auth_headers, description="Theirs")
    before = await OxydeIssueActivity.objects.count()

    r = await patch(
        client, test_issue, auth_headers, description="Mine", title="Mine too",
        expect={"description": test_issue.description, "title": test_issue.title},
    )
    assert r.status_code == 409, r.text
    detail = r.json()["detail"]
    assert detail["error_code"] == r.json()["error"]["error_code"] == "changed_since"
    assert detail["changed"] == ["description"]
    now = (await client.get(f"/api/issues/{test_issue.id}", headers=auth_headers)).json()
    assert detail["issue"] == now
    assert (now["description"], now["title"]) == ("Theirs", test_issue.title)
    assert await OxydeIssueActivity.objects.count() == before


async def test_a_change_to_another_field_does_not_refuse_it(client, auth_headers, test_issue):
    await patch(client, test_issue, auth_headers, priority="urgent")
    r = await patch(client, test_issue, auth_headers, title="New", expect={"title": test_issue.title})
    assert (r.status_code, r.json()["priority"]) == (200, "urgent")


async def test_every_field_as_the_server_sent_it_is_as_seen(client, auth_headers, test_issue, test_user, test_label):
    """What a client got back is what it can send, spelled as it was; and
    each field is looked at."""
    full = await patch(
        client, test_issue, auth_headers, description="Words\r\nmore ", assignee_id=test_user.id, estimate=3,
        due_date="2027-03-04T05:06:07.123456Z", label_ids=[test_label.id],
    )
    assert full.status_code == 200, full.text
    fields = set(IssueExpect.model_fields)
    seen = {f: full.json()[f] for f in fields - {"label_ids"}} | {"label_ids": [test_label.id]}
    r = await patch(client, test_issue, auth_headers, expect=seen)
    assert r.status_code == 200, r.text

    other = {
        "title": "x", "description": None, "status": "canceled", "priority": "low", "issue_type": "bug",
        "estimate": None, "assignee_id": None, "owner_id": "x", "sprint_id": "x", "parent_id": "x", "due_date": None, "label_ids": None,
    }
    assert set(other) == fields
    r = await patch(client, test_issue, auth_headers, title="No", expect=other)
    assert (r.status_code, r.json()["detail"]["changed"]) == (409, sorted(fields))


async def test_an_empty_field_is_expected_with_null(client, auth_headers, test_issue):
    r = await patch(client, test_issue, auth_headers, estimate=2, expect={"estimate": None, "label_ids": []})
    assert r.status_code == 200, r.text
    r = await patch(client, test_issue, auth_headers, estimate=5, expect={"estimate": None})
    assert r.json()["detail"]["changed"] == ["estimate"]


async def test_the_order_of_labels_is_no_change(client, auth_headers, test_issue, test_team, test_label):
    from app.oxyde_models.label import OxydeLabel

    other = await OxydeLabel.objects.create(team_id=test_team.id, name="other")
    for label in (test_label, other):
        await OxydeIssueLabel.objects.create(issue_id=test_issue.id, label_id=label.id)
    for ids in ([test_label.id, other.id], [other.id, test_label.id]):
        r = await patch(client, test_issue, auth_headers, title="New", expect={"label_ids": ids})
        assert r.status_code == 200, r.text


async def test_a_name_it_does_not_know_is_refused(client, auth_headers, test_issue):
    r = await patch(client, test_issue, auth_headers, title="New", expect={"titel": "x"})
    assert r.status_code == 422
    assert (await OxydeIssue.objects.get(id=test_issue.id)).title == test_issue.title


async def test_every_field_can_be_expected():
    """All that PATCH writes, and all of it in the answer to compare with."""
    not_columns = {"lease_seconds", "status_follows_children", "attest", "expect"}
    assert set(IssueExpect.model_fields) == set(IssueUpdate.model_fields) - not_columns
    assert set(IssueExpect.model_fields) - {"label_ids"} <= set(IssueResponse.model_fields)


async def test_a_refused_close_still_asks_for_its_approval(
    client, agent_headers, test_issue, gate_close_ritual,
):
    """As without `expect`: the refusal keeps the request it made."""
    r = await patch(client, test_issue, agent_headers, status="done", expect={"status": test_issue.status.value})
    assert (r.status_code, r.json()["detail"]["error_code"]) == (409, "ticket_rituals_pending")
    assert await OxydeTicketLimbo.objects.filter(issue_id=test_issue.id).count() == 1
    assert await OxydeInboxEntry.objects.filter(kind=InboxEntryKind.GATE_PENDING).count() >= 1


async def test_and_so_it_does_with_a_key(client, agent_headers, test_issue, gate_close_ritual):
    keyed = {**agent_headers, "Idempotency-Key": "k-1"}
    r = await patch(client, test_issue, keyed, status="done", expect={"status": test_issue.status.value})
    assert (r.status_code, r.json()["detail"]["error_code"]) == (409, "ticket_rituals_pending")
    assert await OxydeTicketLimbo.objects.filter(issue_id=test_issue.id, cleared_at=None).count() == 1


async def test_an_attestation_that_waits_on_a_person_is_kept(
    client, agent_headers, test_issue, review_close_ritual,
):
    r = await patch(
        client, test_issue, agent_headers, status="done", attest={review_close_ritual.name: "ok"},
        expect={"title": test_issue.title},
    )
    assert (r.status_code, r.json()["detail"]["attested"]) == (409, [review_close_ritual.name])
    assert await OxydeRitualAttestation.objects.count() == 1


async def test_a_failure_after_the_write_saves_and_says_nothing(client, auth_headers, test_issue):
    from app.websocket import manager

    sent = []
    with (
        mock_patch.object(manager, "_send_to_team", side_effect=lambda *a: sent.append(a)),
        mock_patch("app.api.issues.broadcast_activity_event", side_effect=RuntimeError("no")),
        pytest.raises(RuntimeError),
    ):
        await patch(client, test_issue, auth_headers, title="New", expect={"title": test_issue.title})
    assert sent == []
    assert (await OxydeIssue.objects.get(id=test_issue.id)).title == test_issue.title


async def test_a_lapsed_claim_is_let_go_first_as_a_read_does(client, auth_headers, test_issue, agent_user):
    await OxydeIssue.objects.filter(id=test_issue.id).update(
        status=IssueStatus.IN_PROGRESS, assignee_id=agent_user.id,
        lease_expires_at=datetime.now(timezone.utc) - timedelta(hours=1),
    )
    r = await patch(client, test_issue, auth_headers, title="New", expect={"title": "x", "status": "in_progress"})
    detail = r.json()["detail"]
    assert (r.status_code, detail["changed"], detail["issue"]["status"]) == (409, ["status", "title"], "todo")
    assert detail["issue"] == (await client.get(f"/api/issues/{test_issue.id}", headers=auth_headers)).json()

    r = await patch(client, test_issue, auth_headers, title="New", expect={"title": test_issue.title, "status": "todo"})
    assert r.status_code == 200, r.text


@pytest.mark.parametrize("spelled", ["2027-03-04T05:06:07", "2027-03-04T10:36:07+05:30", "2027-03-04T05:06:07.000Z"])
async def test_a_due_date_in_any_spelling(client, auth_headers, test_issue, spelled):
    await patch(client, test_issue, auth_headers, due_date="2027-03-04T05:06:07Z")
    r = await patch(client, test_issue, auth_headers, title="New", expect={"due_date": spelled})
    assert r.status_code == 200, r.text


async def test_with_attest_nothing_is_attested_when_it_changed(
    client, agent_headers, test_issue, auto_close_ritual,
):
    attest = {auto_close_ritual.name: "ran them"}
    r = await patch(client, test_issue, agent_headers, status="done", attest=attest, expect={"title": "Old"})
    assert r.json()["detail"]["error_code"] == "changed_since"
    assert await OxydeRitualAttestation.objects.count() == 0

    r = await patch(client, test_issue, agent_headers, status="done", attest=attest, expect={"title": test_issue.title})
    assert (r.status_code, r.json()["status"], r.json()["attested"]) == (200, "done", [auto_close_ritual.name])


async def test_a_resend_with_a_key(client, auth_headers, test_issue):
    """Saved: the resend gets that answer, not a refusal by its own
    change. Refused: it is asked again."""
    keyed = {**auth_headers, "Idempotency-Key": "k-1"}
    first = await patch(client, test_issue, keyed, title="New", expect={"title": test_issue.title})
    again = await patch(client, test_issue, keyed, title="New", expect={"title": test_issue.title})
    assert first.status_code == again.status_code == 200
    assert again.json() == first.json()

    keyed = {**auth_headers, "Idempotency-Key": "k-2"}
    assert (await patch(client, test_issue, keyed, title="Next", expect={"title": "Newer"})).status_code == 409
    await patch(client, test_issue, auth_headers, title="Newer")
    assert (await patch(client, test_issue, keyed, title="Next", expect={"title": "Newer"})).status_code == 200


async def test_of_two_at_once_one_is_refused(client, auth_headers, test_issue, pool_of_four, monkeypatch):
    """Both saw the same title. Each looks while no other can write, so
    the second sees the first one's."""
    original = IssueService.update

    async def slow(self, *args, **kwargs):
        await asyncio.sleep(0.05)
        return await original(self, *args, **kwargs)

    monkeypatch.setattr(IssueService, "update", slow)
    answers = await asyncio.gather(*(
        patch(client, test_issue, auth_headers, title=t, expect={"title": test_issue.title}) for t in ("A", "B")
    ))
    assert sorted(a.status_code for a in answers) == [200, 409]
    saved = next(a for a in answers if a.status_code == 200).json()["title"]
    refused = next(a for a in answers if a.status_code == 409).json()["detail"]
    assert refused["issue"]["title"] == saved == (await OxydeIssue.objects.get(id=test_issue.id)).title


async def test_a_ticket_the_caller_cannot_see_is_missing(client, auth_headers2, test_issue):
    r = await patch(client, test_issue, auth_headers2, title="New", expect={"title": "x"})
    assert (r.status_code, "issue" in str(r.json()["detail"])) == (404, False)
    assert (await OxydeIssue.objects.get(id=test_issue.id)).status == IssueStatus(test_issue.status)
