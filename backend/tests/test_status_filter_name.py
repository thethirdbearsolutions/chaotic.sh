"""Every list with a status filter takes it as ``status`` (CHT-2483)."""
import pytest

from app.enums import IssueStatus, SprintStatus
from app.main import app


def test_no_list_ignores_the_usual_name():
    lists = [
        (path, {p["name"] for p in methods["get"].get("parameters", [])})
        for path, methods in app.openapi()["paths"].items() if "get" in methods
    ]
    assert [path for path, names in lists if names & {"issue_status", "sprint_status"} and "status" not in names] == []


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
