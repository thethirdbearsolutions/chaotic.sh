"""Every list with a status filter takes it as ``status`` (CHT-2483)."""
import json

import pytest

from app.enums import IssueStatus, SprintStatus
from app.main import app


def test_no_list_ignores_the_usual_name():
    """By type, so that a new name is caught whatever it is."""
    other = []
    for path, methods in app.openapi()["paths"].items():
        filters = {
            p["name"] for p in methods.get("get", {}).get("parameters", [])
            if p["in"] == "query" and "Status\"" in json.dumps(p["schema"])
        }
        if filters - {"exclude_status"} and "status" not in filters:
            other.append((path, filters))
    assert other == []


@pytest.mark.parametrize("name", ["status", "issue_status"])
async def test_search(client, auth_headers, test_team, test_issue, name):
    url = f"/api/issues/search?team_id={test_team.id}&q={test_issue.title[:4]}"
    for status in (IssueStatus.DONE, test_issue.status):
        found = await client.get(f"{url}&{name}={status.value}", headers=auth_headers)
        assert [i["id"] for i in found.json()] == ([test_issue.id] if status == test_issue.status else [])


@pytest.mark.parametrize("name", ["status", "sprint_status"])
async def test_sprints(client, auth_headers, test_project, test_sprint, name):
    url = f"/api/projects/{test_project.id}/sprints"
    for status in SprintStatus:
        found = await client.get(url, params={name: status.value}, headers=auth_headers)
        assert found.status_code == 200
        assert {s["status"] for s in found.json()} <= {status.value}
        assert (test_sprint.id in [s["id"] for s in found.json()]) == (status == test_sprint.status)


async def test_repeated_it_means_any_of_them(client, auth_headers, test_team, test_project, test_issue, test_sprint):
    for url, row in (
        (f"/api/issues/search?team_id={test_team.id}&q={test_issue.title[:4]}", test_issue),
        (f"/api/projects/{test_project.id}/sprints?limit=10", test_sprint),
    ):
        other = next(s for s in type(row.status) if s != row.status)
        for first, second in ((row.status, other), (other, row.status)):
            found = await client.get(f"{url}&status={first.value}&status={second.value}", headers=auth_headers)
            assert row.id in [r["id"] for r in found.json()]


async def test_the_older_name_gives_way(client, auth_headers, test_team, test_issue):
    url = f"/api/issues/search?team_id={test_team.id}&q={test_issue.title[:4]}"
    found = await client.get(f"{url}&issue_status=done&status={test_issue.status.value}", headers=auth_headers)
    assert [i["id"] for i in found.json()] == [test_issue.id]
