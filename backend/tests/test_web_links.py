"""Tickets and documents say where they are in the web app (CHT-1871)."""
import pytest

from app.config import get_settings
from app.schemas.web_link import document_url, issue_url

pytestmark = pytest.mark.asyncio

BASE = "https://chaotic.example.com"


@pytest.fixture(autouse=True)
def origin(monkeypatch):
    monkeypatch.setenv("APP_BASE_URL", f"{BASE}/")
    get_settings.cache_clear()
    yield
    monkeypatch.undo()
    get_settings.cache_clear()


async def _json(client, headers, method, path, body=None, status=200):
    r = await client.request(method, f"/api{path}", json=body, headers=headers)
    assert r.status_code == status, r.text
    return r.json()


async def test_the_address_is_built_safely():
    assert issue_url("ENG-4") == f"{BASE}/issue/ENG-4"
    assert document_url("a/b?c") == f"{BASE}/document/a%2Fb%3Fc"


async def test_every_ticket_has_its_address(client, auth_headers, test_project):
    made = await _json(client, auth_headers, "POST", f"/projects/{test_project.id}/issues", {"title": "One"}, 201)
    url = f"{BASE}/issue/{made['identifier']}"
    assert made["url"] == url
    assert (await _json(client, auth_headers, "GET", f"/issues/{made['id']}"))["url"] == url
    assert (await _json(client, auth_headers, "PATCH", f"/issues/{made['id']}", {"title": "Two"}))["url"] == url
    listed = await _json(client, auth_headers, "GET", f"/issues?project_id={test_project.id}")
    assert [i["url"] for i in listed] == [url]


async def test_a_document_has_its_address(client, auth_headers, test_team):
    doc = await _json(
        client, auth_headers, "POST", f"/teams/{test_team.id}/documents", {"title": "Notes", "content": "x"}, 201)
    assert doc["url"] == f"{BASE}/document/{doc['id']}"
    listed = await _json(client, auth_headers, "GET", f"/teams/{test_team.id}/documents")
    assert [d["url"] for d in listed] == [doc["url"]]


async def test_a_row_about_one_has_its_address(client, auth_headers, test_team, test_project):
    one, two = [
        await _json(client, auth_headers, "POST", f"/projects/{test_project.id}/issues", {"title": t}, 201)
        for t in ("One", "Two")
    ]
    doc = await _json(
        client, auth_headers, "POST", f"/teams/{test_team.id}/documents", {"title": "Notes", "content": "x"}, 201)
    relation = await _json(client, auth_headers, "POST", f"/issues/{one['id']}/relations", {
        "related_issue_id": two["id"], "relation_type": "blocks"}, 201)
    assert relation["url"] == two["url"]
    (seen_from_two,) = await _json(client, auth_headers, "GET", f"/issues/{two['id']}/relations")
    assert seen_from_two["url"] == one["url"]

    await _json(client, auth_headers, "POST", f"/issues/{one['id']}/comments", {"content": "hello"}, 201)
    feed = await _json(client, auth_headers, "GET", f"/issues/activities?team_id={test_team.id}&limit=50")
    assert {a["url"] for a in feed} == {one["url"], two["url"], doc["url"]}
    assert all(a["url"].endswith(a["issue_identifier"] or a["document_id"]) for a in feed)


async def test_an_inbox_row_has_its_tickets_address(client, auth_headers, test_team, test_issue, test_user):
    from app.enums import InboxEntryKind
    from app.oxyde_models.inbox import OxydeInboxEntry

    for issue_id in (test_issue.id, None):
        await OxydeInboxEntry.objects.create(
            recipient_user_id=test_user.id, kind=InboxEntryKind.MENTION, team_id=test_team.id,
            issue_id=issue_id, title="hi",
        )
    rows = await _json(client, auth_headers, "GET", f"/inbox?team_id={test_team.id}")
    assert {r["issue_identifier"]: r["url"] for r in rows} == {
        test_issue.identifier: f"{BASE}/issue/{test_issue.identifier}", None: None}


async def test_the_version_answer_says_where_the_web_app_is(client):
    assert (await client.get("/api/version")).json()["web_base_url"] == BASE
