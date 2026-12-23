"""POST /issues/batch (CHT-2551): many tickets in one call, each change
saved or refused by itself, as PATCH /issues/{id} would."""
import asyncio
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


async def send(client, headers, *changes):
    """Each change: (ticket, update) or (ticket, update, key)."""
    body = {"changes": [
        {"issue_id": i, "update": update, **({"key": key[0]} if key else {})} for i, update, *key in changes
    ]}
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


async def test_a_change_resent_with_its_key_in_any_batch_is_answered_as_before(client, auth_headers, make):
    a, b, c = await make(3)
    changes = [
        (a["id"], {"title": "New", "expect": {"title": "T0"}}, "k-a"),
        (b["id"], {"assignee_id": "nobody"}, "k-b"),
        (c["id"], {"priority": "high"}, "k-c"),
    ]
    first = (await send(client, auth_headers, *changes)).json()["results"]
    assert [x["saved"] for x in first] == [True, False, True]
    await client.patch(f"/api/issues/{c['id']}", json={"priority": "low"}, headers=auth_headers)

    assert (await send(client, auth_headers, changes[2], changes[1])).json()["results"] == [first[2], first[1]]
    assert (await send(client, auth_headers, changes[0])).json()["results"] == [first[0]]
    assert (await OxydeIssue.objects.get(id=c["id"])).priority.value == "low"  # not done again


async def test_a_key_is_the_same_key_on_a_patch(client, auth_headers, make):
    a, b = await make(2)

    async def alone(issue, key, body):
        return await client.patch(
            f"/api/issues/{issue['id']}", content=body, headers={**auth_headers, "Idempotency-Key": key, "Content-Type": "application/json"})

    [batched] = (await send(client, auth_headers, (a["id"], {"title": "Né", "estimate": 2}, "k-a"))).json()["results"]
    again = await alone(a, "k-a", '{"estimate":2,"title":"Né"}')
    assert (again.json(), again.headers["Idempotent-Replayed"]) == (batched["issue"], "true")

    first = await alone(b, "k-b", '{"title": "New"}')
    [replayed] = (await send(client, auth_headers, (b["id"], {"title": "New"}, "k-b"))).json()["results"]
    assert replayed["issue"] == first.json()

    # For another change it is refused, and nothing else is.
    results = (await send(
        client, auth_headers, (b["id"], {"title": "Other"}, "k-b"), (a["id"], {"title": "Last"}, "k-c"))).json()["results"]
    assert [x["error"] and x["error"]["error_code"] for x in results] == ["idempotency_key_reused", None]


async def test_a_refusal_of_the_moment_is_asked_again(client, auth_headers, make):
    [a] = await make(1)
    change = (a["id"], {"title": "Mine", "expect": {"title": "Theirs"}}, "k-1")
    assert (await send(client, auth_headers, change)).json()["results"][0]["error"]["error_code"] == "changed_since"
    await client.patch(f"/api/issues/{a['id']}", json={"title": "Theirs"}, headers=auth_headers)
    assert (await send(client, auth_headers, change)).json()["results"][0]["saved"] is True


async def test_a_refused_close_with_a_key_still_asks(client, agent_headers, make, gate_close_ritual):
    [a] = await make(1)
    [refused] = (await send(client, agent_headers, (a["id"], {"status": "done"}, "k-1"))).json()["results"]
    assert refused["error"]["error_code"] == "ticket_rituals_pending"
    assert await OxydeTicketLimbo.objects.filter(issue_id=a["id"], cleared_at=None).count() == 1


@pytest.mark.parametrize("key", [[], ["k-1"]])
async def test_one_that_fails_saves_nothing_of_itself_and_can_be_sent_again(client, auth_headers, make, key):
    from app.websocket import manager

    a, b, c = await make(3)
    sent = []
    changes = [(a["id"], {"title": "New"}), (b["id"], {"title": "Fails"}, *key), (c["id"], {"title": "New"})]
    with (
        mock_patch.object(manager, "_send_to_team", side_effect=lambda _t, m: sent.append(m["data"].get("title"))),
        mock_patch("app.api.issues.broadcast_activity_event", side_effect=[None, RuntimeError("no"), None]),
    ):
        results = (await send(client, auth_headers, *changes)).json()["results"]
    assert [(x["saved"], x["status"]) for x in results] == [(True, 200), (False, 500), (True, 200)]
    assert results[1]["error"]["error_code"] == "unexpected"
    assert (await OxydeIssue.objects.get(id=b["id"])).title == "T1"
    assert "Fails" not in sent
    assert (await send(client, auth_headers, changes[1])).json()["results"][0]["saved"] is True


async def test_a_busy_server_is_asked_once(client, auth_headers, make):
    """The rest would each wait as long, and be told the same."""
    from app.api import issues
    from app.db.write_queue import WriterBusy

    a, b, c = await make(3)
    with mock_patch.object(issues, "update_issue", create=False) as asked:
        asked.side_effect = [await issues_answer(client, auth_headers, a), WriterBusy("busy")]
        results = (await send(client, auth_headers, *((t["id"], {"title": "New"}, t["id"]) for t in (a, b, c)))).json()["results"]
    assert asked.call_count == 2
    assert [(x["saved"], x["status"]) for x in results] == [(True, 200), (False, 503), (False, 503)]
    assert results[2]["error"]["error_code"] == "server_busy"
    assert (await send(client, auth_headers, (b["id"], {"title": "New"}, b["id"]))).json()["results"][0]["saved"] is True


async def issues_answer(client, headers, issue):
    from app.schemas.issue import IssueUpdateResponse

    return IssueUpdateResponse(**(await client.get(f"/api/issues/{issue['id']}", headers=headers)).json())


async def test_the_same_change_twice_at_once_is_done_once(client, auth_headers, make, pool_of_four):
    [a] = await make(1)
    change = (a["id"], {"title": "New", "expect": {"title": "T0"}}, "k-1")
    answers = await asyncio.gather(*(send(client, auth_headers, change) for _ in range(3)))
    results = [r.json()["results"] for r in answers]
    assert results[0][0]["saved"] is True
    assert results[1] == results[2] == results[0]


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
        [], [(a["id"], {"title": "New"}), ("x", {"title": ""})], [(a["id"], {"title": "New"}, "has space")],
        [(str(n), {}) for n in range(MAX_BATCH_CHANGES + 1)],
    ):
        assert (await send(client, auth_headers, *changes)).status_code == 422
    assert (await OxydeIssue.objects.get(id=a["id"])).title == "T0"
