"""GET /issues/activities narrowed to one issue, one document, or rows
since a time (CHT-2244), and paged correctly at any depth (CHT-2246)."""

from datetime import datetime, timedelta, timezone

import pytest

from app.schemas.document import DocumentCreate
from app.services.document_service import DocumentService

pytestmark = pytest.mark.asyncio


async def _issue(client, headers, project_id, title):
    r = await client.post(f"/api/projects/{project_id}/issues", headers=headers, json={"title": title})
    assert r.status_code == 201, r.text
    return r.json()["id"]


async def _feed(client, headers, team_id, **params):
    query = "&".join(f"{k}={v}" for k, v in {"team_id": team_id, **params}.items())
    r = await client.get(f"/api/issues/activities?{query}", headers=headers)
    assert r.status_code == 200, r.text
    return r.json()


async def test_issue_id_gives_that_issues_activities_only(client, auth_headers, test_team, test_project, test_user):
    a = await _issue(client, auth_headers, test_project.id, "A")
    b = await _issue(client, auth_headers, test_project.id, "B")
    await client.patch(f"/api/issues/{a}", headers=auth_headers, json={"status": "in_progress"})
    await client.patch(f"/api/issues/{b}", headers=auth_headers, json={"status": "in_progress"})
    await DocumentService().create(DocumentCreate(title="d", content="x", project_id=test_project.id),
                                   test_team.id, test_user.id)

    rows = await _feed(client, auth_headers, test_team.id, project_id=test_project.id, issue_id=a, limit=50)
    assert rows and {r["issue_id"] for r in rows} == {a}
    assert not any(r.get("document_id") for r in rows)


async def test_document_id_gives_that_documents_activities_only(client, auth_headers, test_team, test_project, test_user):
    await _issue(client, auth_headers, test_project.id, "A")
    service = DocumentService()
    d1 = await service.create(DocumentCreate(title="one", content="x"), test_team.id, test_user.id)
    await service.create(DocumentCreate(title="two", content="x"), test_team.id, test_user.id)

    rows = await _feed(client, auth_headers, test_team.id, document_id=d1.id, limit=50)
    assert rows and {r["document_id"] for r in rows} == {d1.id}
    assert not any(r.get("issue_id") for r in rows)


async def test_issue_id_and_document_id_together_are_refused(client, auth_headers, test_team):
    r = await client.get(
        f"/api/issues/activities?team_id={test_team.id}&issue_id=x&document_id=y", headers=auth_headers,
    )
    assert r.status_code == 422


async def test_an_issue_in_another_project_gets_nothing(client, auth_headers, test_team, test_project):
    from app.oxyde_models.project import OxydeProject

    other = await OxydeProject.objects.create(team_id=test_team.id, name="Other", key="OTH")
    a = await _issue(client, auth_headers, test_project.id, "A")
    assert await _feed(client, auth_headers, test_team.id, project_id=other.id, issue_id=a) == []


@pytest.mark.parametrize("fmt", ["utc_z", "offset", "naive_utc"])
async def test_since_keeps_rows_at_or_after_it(client, auth_headers, test_team, test_project, fmt):
    a = await _issue(client, auth_headers, test_project.id, "A")
    for status in ("todo", "in_progress", "in_review"):
        await client.patch(f"/api/issues/{a}", headers=auth_headers, json={"status": status})
    rows = await _feed(client, auth_headers, test_team.id, issue_id=a, limit=50)
    assert len(rows) >= 4
    pivot = datetime.fromisoformat(rows[1]["created_at"].replace("Z", "+00:00"))
    expected = [r["id"] for r in rows
                if datetime.fromisoformat(r["created_at"].replace("Z", "+00:00")) >= pivot]

    if fmt == "utc_z":
        since = pivot.strftime("%Y-%m-%dT%H:%M:%S.%fZ")
    elif fmt == "offset":
        since = pivot.astimezone(timezone(timedelta(hours=-5))).isoformat().replace("+", "%2B")
    else:
        since = pivot.replace(tzinfo=None).isoformat()

    got = await _feed(client, auth_headers, test_team.id, issue_id=a, since=since, limit=50)
    assert [r["id"] for r in got] == expected
    assert rows[1]["id"] in [r["id"] for r in got]  # inclusive at the boundary


async def test_since_in_the_future_is_empty(client, auth_headers, test_team, test_project):
    await _issue(client, auth_headers, test_project.id, "A")
    future = (datetime.now(timezone.utc) + timedelta(hours=1)).strftime("%Y-%m-%dT%H:%M:%SZ")
    assert await _feed(client, auth_headers, test_team.id, since=future) == []


async def test_pages_past_twice_the_limit_are_complete(client, auth_headers, test_team, test_project):
    """Each source used to be fetched only limit * 2 deep, so skip=4 with
    limit=2 came back empty although there were more rows (CHT-2246)."""
    for i in range(7):
        await _issue(client, auth_headers, test_project.id, f"I{i}")
    whole = [r["id"] for r in await _feed(client, auth_headers, test_team.id, limit=100)]
    assert len(whole) >= 7
    paged = []
    for skip in range(0, len(whole), 2):
        paged += [r["id"] for r in await _feed(client, auth_headers, test_team.id, skip=skip, limit=2)]
    assert paged == whole


@pytest.mark.parametrize("narrow", ["document", "team"])
@pytest.mark.parametrize("fmt", ["utc_z", "offset"])
async def test_since_on_the_document_half(client, auth_headers, test_team, test_user, narrow, fmt):
    """The document half filters `since` through the ORM, not raw SQL."""
    from oxyde import execute_raw

    doc = await DocumentService().create(DocumentCreate(title="d", content="x"), test_team.id, test_user.id)
    base = datetime(2026, 12, 12, 10, 0, tzinfo=timezone.utc)
    for i, seconds in enumerate((0, 10, 20)):
        stamp = (base + timedelta(seconds=seconds)).strftime("%Y-%m-%d %H:%M:%S.%f")
        await execute_raw(
            "INSERT INTO document_activities (id, document_id, team_id, user_id, activity_type, document_title, created_at) "
            "VALUES (?, ?, ?, ?, 'UPDATED', 'd', ?)",
            [f"since-{i}", doc.id, test_team.id, test_user.id, stamp],
        )
    pivot = base + timedelta(seconds=10)
    since = (pivot.strftime("%Y-%m-%dT%H:%M:%SZ") if fmt == "utc_z"
             else pivot.astimezone(timezone(timedelta(hours=-5))).isoformat().replace("+", "%2B"))
    params = {"document_id": doc.id} if narrow == "document" else {}
    got = await _feed(client, auth_headers, test_team.id, since=since, limit=50, **params)
    ids = [r["id"] for r in got]
    assert "since-1" in ids and "since-2" in ids  # inclusive at the boundary
    assert "since-0" not in ids


async def test_equal_timestamps_page_once_each(client, auth_headers, test_team, test_project):
    """Ties are broken by id, so paging one row at a time neither repeats
    nor skips rows that share a created_at (CHT-2244 review)."""
    from oxyde import execute_raw

    for i in range(5):
        await _issue(client, auth_headers, test_project.id, f"T{i}")
    await execute_raw(
        "UPDATE issue_activities SET created_at = '2026-12-12 10:00:00.000000' "
        "WHERE issue_id IN (SELECT id FROM issues WHERE project_id = ?)",
        [test_project.id],
    )
    whole = [r["id"] for r in await _feed(client, auth_headers, test_team.id, limit=100)]
    paged = []
    for skip in range(len(whole)):
        paged += [r["id"] for r in await _feed(client, auth_headers, test_team.id, skip=skip, limit=1)]
    assert paged == whole
    assert len(set(paged)) == len(paged)
    tied = [i for i in whole if i]  # all share one timestamp here
    assert tied == sorted(tied, reverse=True)


@pytest.mark.parametrize("params", [
    "skip=-1", "limit=0", "limit=201", "skip=5001",
])
async def test_paging_is_bounded(client, auth_headers, test_team, params):
    r = await client.get(f"/api/issues/activities?team_id={test_team.id}&{params}", headers=auth_headers)
    assert r.status_code == 422
