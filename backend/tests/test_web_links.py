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
    (said,) = await _json(client, auth_headers, "GET", f"/issues/comments?team_id={test_team.id}")
    assert said["url"] == one["url"]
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


async def test_an_inbox_row_links_to_a_document_only_when_it_names_it(client, auth_headers, test_team, test_user):
    """Outside a project-scoped agent's project the title is withheld, as
    is a gone document's; the address goes with it."""
    from app.enums import InboxEntryKind
    from app.oxyde_models.inbox import OxydeInboxEntry

    doc = await _json(
        client, auth_headers, "POST", f"/teams/{test_team.id}/documents", {"title": "Notes", "content": "x"}, 201)
    for document_id in (doc["id"], "gone"):
        await OxydeInboxEntry.objects.create(
            recipient_user_id=test_user.id, kind=InboxEntryKind.MENTION, team_id=test_team.id,
            document_id=document_id, title="hi",
        )
    rows = await _json(client, auth_headers, "GET", f"/inbox?team_id={test_team.id}")
    assert {r["document_title"]: r["url"] for r in rows} == {"Notes": doc["url"], None: None}


def _named_rows():
    """Every response schema with a field naming a ticket or document."""
    import importlib
    import pkgutil

    from pydantic import BaseModel

    import app.schemas
    for module in pkgutil.iter_modules(app.schemas.__path__):
        importlib.import_module(f"app.schemas.{module.name}")
    todo, seen = [BaseModel], set()
    while todo:
        for cls in todo.pop().__subclasses__():
            if cls not in seen:
                seen.add(cls)
                todo.append(cls)
    names = {"identifier", "issue_identifier", "related_issue_identifier", "document_id"}
    return {c.__name__: c for c in seen if c.__module__.startswith("app.schemas.") and names & set(c.model_fields)}


# Named rows with no address of their own, and why.
_NO_LINK = {
    # What the web app's own Epics pages read; they route by identifier.
    "EpicTicket", "AwaitingHuman", "EpicProgress", "OverviewTicket",
    # The comments of one document, whose answer has the address.
    "DocumentCommentResponse", "DocumentCommentCreated",
    # The same document's old versions.
    "DocumentRevisionListItem", "DocumentRevisionResponse",
    # Ids on a websocket; clients refetch the row.
    "InboxEntryEvent",
    # Its `url` is the file's own.
    "ProjectAttachment",
}


async def test_every_row_that_names_one_links_to_it_or_says_why_not():
    from app.schemas.web_link import HasWebLink

    rows = {n: c for n, c in _named_rows().items() if not n.endswith(("Create", "Update", "Request"))}
    without = {n for n, c in rows.items() if not issubclass(c, HasWebLink)}
    assert without == _NO_LINK
    for name, cls in rows.items():
        if name in _NO_LINK:
            continue
        assert "url" in cls.model_fields, name
        field = cls.web_link_issue or cls.web_link_document
        assert field in cls.model_fields, name
        extra = cls.web_link_requires.get(field)
        row = cls.model_construct(**{**dict.fromkeys(cls.model_fields), field: "ENG-4", **({extra: "x"} if extra else {})})
        HasWebLink._fill_web_link(row)
        assert row.url and row.url.endswith("/ENG-4"), name
        if extra:
            setattr(row, extra, None)
            row.url = None
            HasWebLink._fill_web_link(row)
            assert row.url is None, name


@pytest.mark.parametrize(("base", "local"), [(BASE, False), ("http://localhost:24267", True)])
async def test_the_version_answer_says_where_the_web_app_is(client, monkeypatch, base, local):
    monkeypatch.setenv("APP_BASE_URL", base)
    get_settings.cache_clear()
    info = (await client.get("/api/version")).json()
    assert (info["web_base_url"], info["web_base_url_is_local"]) == (base, local)
