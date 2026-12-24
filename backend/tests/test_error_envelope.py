"""Every error under ``/api`` says the same two things beside ``detail``
(CHT-2475, ADR-0010; app/api/errors.py)."""
import re
from pathlib import Path
from unittest.mock import patch

import pytest
from httpx import ASGITransport, AsyncClient

from chaotic_mcp_tools.errors import CODE_BY_DETAIL

from app.api.errors import error_body
from app.api.visibility import PROJECT_SCOPED_TEAM_DATA_DETAIL, TEAM_HIDDEN_DETAIL
from app.db import write_queue
from app.main import app

API = Path(__file__).resolve().parents[1] / "app"

# Names clients may switch on. Rewording a refusal must not change one:
# give the new words their old name in CODE_BY_DETAIL.
ROW_NAMES = {
    "activity_not_found", "agent_not_found", "api_key_not_found", "assignee_not_found", "attachment_not_found",
    "comment_not_found", "connection_not_found", "device_not_found", "document_not_found", "room_not_found",
    "crew_not_found",
    "document_or_issue_not_found", "inbox_entry_not_found", "invitation_not_found", "issue_not_found",
    "label_not_found", "lead_not_found", "member_not_found", "owner_not_found", "parent_issue_not_found",
    "project_not_found",
    "related_issue_not_found", "relation_not_found", "revision_not_found", "ritual_group_not_found",
    "ritual_not_found", "sprint_not_found", "team_not_found", "template_not_found", "user_not_found",
}


def _source() -> str:
    return "\n".join(p.read_text() for folder in ("api", "services") for p in (API / folder).glob("*.py")
                     if p.name != "errors.py")


def test_each_row_that_can_be_missing_has_its_name():
    texts = set(re.findall(r'"([A-Z][A-Za-z ]+ not found)"', _source()))
    assert {error_body(404, text)["error"]["error_code"] for text in texts} == ROW_NAMES


def test_the_texts_given_a_name_are_still_sent():
    source = _source()
    # A long text is written over two lines: its first words will do.
    assert [text for text in CODE_BY_DETAIL if text[:40] not in source] == []
    # Whole sentences, for the two that are only copied there.
    assert {TEAM_HIDDEN_DETAIL, PROJECT_SCOPED_TEAM_DATA_DETAIL} <= set(CODE_BY_DETAIL)


@pytest.mark.parametrize("status, detail, expected", [
    (404, "Issue not found", {"message": "Issue not found", "error_code": "issue_not_found"}),
    (400, "Parent issue not found", {"message": "Parent issue not found", "error_code": "parent_issue_not_found"}),
    (400, "Labels not found: a, b\nc", {"message": "Labels not found: a, b\nc", "error_code": "label_not_found"}),
    (400, "Project not found in this team", {"message": "Project not found in this team", "error_code": "project_not_found"}),
    (400, "Ritual group 'x y' not found in this project",
     {"message": "Ritual group 'x y' not found in this project", "error_code": "ritual_group_not_found"}),
    (400, "Something else", {"message": "Something else", "error_code": "bad_request"}),
    (409, {"error_code": "sprint_in_arrears", "message": "Over budget.", "arrears_by": 2},
     {"message": "Over budget.", "error_code": "sprint_in_arrears"}),
    (409, {"status": "done"}, {"message": "Request failed (HTTP 409).", "error_code": "conflict"}),
    (422, [{"loc": ["body", "title"], "msg": "Field required"}],
     {"message": "title: Field required", "error_code": "validation_error"}),
    (500, None, {"message": "Request failed (HTTP 500).", "error_code": "unexpected"}),
    (418, "Teapot", {"message": "Teapot", "error_code": "refused"}),
])
def test_one_shape_whatever_the_detail(status, detail, expected):
    assert error_body(status, detail) == {"detail": detail, "error": expected}


class TestOverHttp:
    async def _error(self, response, status: int) -> dict:
        assert response.status_code == status, response.text
        body = response.json()
        # Nothing at the top level: a released phone app reads an
        # `error_code` there as "not about the team" (ADR-0010).
        assert set(body) == {"detail", "error"}
        assert set(body["error"]) == {"message", "error_code"}
        return body["error"]

    async def test_a_refusal_keeps_its_headers(self, client):
        response = await client.get("/api/teams")
        assert (await self._error(response, 401))["error_code"] == "not_authenticated"
        assert response.headers["WWW-Authenticate"] == "Bearer"

    async def test_a_team_out_of_reach(self, client, auth_headers2, test_team):
        response = await client.get(f"/api/teams/{test_team.id}/members", headers=auth_headers2)
        assert (await self._error(response, 403))["error_code"] == "team_hidden"

    async def test_a_body_that_does_not_validate(self, client, auth_headers):
        response = await client.post("/api/teams", json={"key": "OPS"}, headers=auth_headers)
        assert await self._error(response, 422) == {"message": "name: Field required", "error_code": "validation_error"}

    @pytest.mark.parametrize("path", ["/api", "/api/", "/api/nothing/here", "/api/teams/"])
    async def test_an_unknown_path_is_not_the_web_app(self, client, auth_headers, path):
        for method in ("GET", "POST", "PATCH", "DELETE"):
            response = await client.request(method, path, headers=auth_headers)
            assert (await self._error(response, 404))["error_code"] == "no_such_route"

    async def test_outside_the_api_nothing_changed(self, client):
        """A CLI with a wrong API URL knows it by this exact answer."""
        response = await client.post("/projects/p/issues", json={})
        assert (response.status_code, response.headers["Allow"]) == (405, "GET")
        assert response.json() == {"detail": "Method Not Allowed"}

    async def test_the_web_app_still_answers_its_own_paths(self, client):
        for path in ("/apiary", "/issue/ENG-1"):
            response = await client.get(path)
            assert response.status_code == 200 and "text/html" in response.headers["content-type"]

    async def test_the_wrong_method(self, client, auth_headers):
        response = await client.put("/api/teams", headers=auth_headers)
        assert (await self._error(response, 405))["error_code"] == "method_not_allowed"
        assert response.headers["Allow"]

    async def test_the_server_s_own_failures(self, client, auth_headers):
        lenient = AsyncClient(transport=ASGITransport(app=app, raise_app_exceptions=False), base_url="http://test")
        where = "app.api.teams.TeamService.get_user_teams"
        with patch(where, side_effect=RuntimeError("secret")):
            response = await lenient.get("/api/teams", headers=auth_headers)
        assert await self._error(response, 500) == {"message": "Internal server error", "error_code": "unexpected"}
        with patch(where, side_effect=write_queue.WriterBusy("busy")):
            response = await lenient.get("/api/teams", headers=auth_headers)
        assert (await self._error(response, 503))["error_code"] == "server_busy"
        assert response.headers["Retry-After"]
