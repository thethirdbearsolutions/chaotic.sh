"""POST /issues/batch (CHT-2551): many tickets in one call, each change
saved or refused by itself, as PATCH /issues/{id} would."""
from unittest.mock import patch as mock_patch

import pytest

from app.enums import IssueStatus, SprintStatus
from app.oxyde_models.issue import OxydeIssue, OxydeTicketLimbo
from app.oxyde_models.sprint import OxydeSprint
from app.schemas.issue import MAX_BATCH_CHANGES

pytestmark = pytest.mark.asyncio


@pytest.fixture
def make(client, auth_headers, test_project):
    async def _make(count, **fields):
        made = []
        for n in range(count):
            r = await client.post(
                f"/api/projects/{test_project.id}/issues", json={"title": f"T{n}", **fields}, headers=auth_headers)
            assert r.status_code == 201, r.text
            made.append(r.json())
        return made
    return _make


async def send(client, headers, *changes, key=None):
    if key:
        headers = {**headers, "Idempotency-Key": key}
    body = {"changes": [{"issue_id": i, "update": update} for i, update in changes]}
    return await client.post("/api/issues/batch", json=body, headers=headers)


async def test_each_gets_its_own_change_and_answer_in_order(client, auth_headers, make):
    a, b, c = await make(3, estimate=3)
    r = await send(
        client, auth_headers, (b["id"], {"priority": "high"}), (a["id"], {"estimate": None}), (c["id"], {"title": "New"}),
    )
    assert r.status_code == 200, r.text
    results = r.json()["results"]
    assert [x["issue_id"] for x in results] == [b["id"], a["id"], c["id"]]
    assert all((x["saved"], x["status"], x["error"], x["detail"]) == (True, 200, None, None) for x in results)
    assert results[0]["issue"]["priority"] == "high"
    assert results[1]["issue"]["estimate"] is None  # null clears, as on PATCH
    now = (await client.get(f"/api/issues/{c['id']}", headers=auth_headers)).json()
    assert now.items() <= results[2]["issue"].items()


async def test_a_refusal_is_the_one_a_patch_gives_and_stops_nothing(client, auth_headers, make):
    a, b, c = await make(3)
    stale = {"title": "Mine", "expect": {"title": "Old"}}
    r = await send(
        client, auth_headers,
        (a["id"], stale), ("missing", {"title": "x"}), (b["id"], {"assignee_id": "nobody"}), (c["id"], {"title": "New"}),
    )
    assert r.status_code == 200, r.text
    results = r.json()["results"]
    for result, (issue_id, update) in zip(
        results, [(a["id"], stale), ("missing", {"title": "x"}), (b["id"], {"assignee_id": "nobody"})],
    ):
        alone = await client.patch(f"/api/issues/{issue_id}", json=update, headers=auth_headers)
        assert (result["saved"], result["issue"], result["status"]) == (False, None, alone.status_code)
        assert {"detail": result["detail"], "error": result["error"]} == alone.json()
    assert [x["error"]["error_code"] for x in results[:3]] == [
        "changed_since", "issue_not_found", "assignee_not_found"]
    assert (results[3]["saved"], results[3]["issue"]["title"]) == (True, "New")


async def test_closing_more_than_the_sprint_can_take(client, auth_headers, make, test_project):
    """Saved until the budget is gone; the rest say why, and stay open."""
    tickets = await make(4, estimate=1)
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id, name="Sprint 1", status=SprintStatus.ACTIVE, budget=1)
    r = await send(client, auth_headers, *((t["id"], {"status": "done"}) for t in tickets))
    results = r.json()["results"]
    assert [x["saved"] for x in results] == [True, True, False, False]
    assert {x["error"]["error_code"] for x in results[2:]} == {"sprint_in_arrears"}
    assert (await OxydeSprint.objects.get(id=sprint.id)).points_spent == 2
    assert await OxydeIssue.objects.filter(project_id=test_project.id, status=IssueStatus.DONE).count() == 2


async def test_a_refused_close_still_asks_for_its_approval(client, agent_headers, make, gate_close_ritual):
    a, b = await make(2)
    r = await send(client, agent_headers, (a["id"], {"status": "done"}), (b["id"], {"title": "New"}))
    refused, saved = r.json()["results"]
    assert refused["error"]["error_code"] == "ticket_rituals_pending"
    assert saved["saved"] is True
    assert await OxydeTicketLimbo.objects.filter(issue_id=a["id"], cleared_at=None).count() == 1


async def test_a_resend_with_a_key_gets_the_same_answers(client, auth_headers, make):
    a, b = await make(2)
    changes = [(a["id"], {"title": "New", "expect": {"title": "T0"}}), (b["id"], {"title": "x", "expect": {"title": "Old"}})]
    first = await send(client, auth_headers, *changes, key="k-1")
    again = await send(client, auth_headers, *changes, key="k-1")
    assert [x["saved"] for x in first.json()["results"]] == [True, False]
    assert again.json() == first.json()
    # With a new key it is asked again.
    assert [x["saved"] for x in (await send(client, auth_headers, *changes, key="k-2")).json()["results"]] == [False, False]


@pytest.mark.parametrize("key", [None, "k-1"])
async def test_a_failure_on_the_way_saves_and_announces_none(client, auth_headers, make, key):
    from app.api import issues
    from app.websocket import manager

    a, b = await make(2)
    original, sent = issues.update_issue, []

    async def fails_on_b(issue_id, *args):
        if issue_id == b["id"]:
            raise RuntimeError("no")
        return await original(issue_id, *args)

    with (
        mock_patch.object(manager, "_send_to_team", side_effect=lambda *a: sent.append(a)),
        mock_patch.object(issues, "update_issue", fails_on_b),
        pytest.raises(RuntimeError),
    ):
        await send(client, auth_headers, (a["id"], {"title": "New"}), (b["id"], {"title": "New"}), key=key)
    assert sent == []
    assert (await OxydeIssue.objects.get(id=a["id"])).title == "T0"


async def test_each_saved_ticket_is_announced_once(client, auth_headers, make):
    from app.websocket import manager

    a, b = await make(2)
    sent = []

    async def seen(_team_id, message):
        if message["entity"] == "issue":
            title = (await OxydeIssue.objects.get(id=message["data"]["id"])).title
            sent.append((message["data"]["id"], message["type"], title))

    with mock_patch.object(manager, "_send_to_team", side_effect=seen):
        await send(client, auth_headers, (a["id"], {"title": "New"}), (b["id"], {"title": "x", "expect": {"title": "Old"}}))
    assert sent == [(a["id"], "updated", "New")]


async def test_what_is_refused_whole(client, auth_headers, make):
    [a] = await make(1)
    for changes in (
        [], [(a["id"], {"title": "New"})] * 2, [(a["id"], {"title": "New"}), ("x", {"title": ""})],
        [(str(n), {}) for n in range(MAX_BATCH_CHANGES + 1)],
    ):
        assert (await send(client, auth_headers, *changes)).status_code == 422
    assert (await OxydeIssue.objects.get(id=a["id"])).title == "T0"
