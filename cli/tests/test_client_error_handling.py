"""Tests for CLI client error handling (CHT-158).

Tests cover:
- TicketRitualsError response parsing (new dict format)
- Backward compatibility with old format (string list)
- Edge cases: empty pending_rituals, missing keys
"""
from pathlib import Path
import json
import pytest
from unittest.mock import patch, MagicMock
from cli.client import Client, APIError, _is_web_app_refusing_a_write


class MockResponse:
    """Mock httpx response object."""

    def __init__(self, status_code, json_data):
        self._status_code = status_code
        self._json_data = json_data
        self.content = json.dumps(json_data).encode() if json_data is not None else b""

    @property
    def is_success(self):
        return 200 <= self._status_code < 300

    @property
    def status_code(self):
        return self._status_code

    def json(self):
        return self._json_data


class _MethodDispatchMock(MagicMock):
    """Mock httpx.Client that routes any HTTP method call to a shared return value.

    Set `mock.method_response` to the desired MockResponse, then any call
    to `mock.get(...)`, `mock.post(...)`, `mock.patch(...)`, etc. returns it.
    Also supports the legacy `mock.request(...)` path for older tests.
    """

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.method_response = None

    def __getattr__(self, name):
        if name == "method_response":
            return super().__getattr__(name)
        if name in ("get", "post", "put", "patch", "delete", "head", "options", "request"):
            m = MagicMock()
            m.return_value = self.method_response
            return m
        return super().__getattr__(name)


@pytest.fixture
def mock_client_request():
    """Mock httpx.Client and config for testing."""
    with patch("cli.client.httpx.Client") as mock_httpx, \
         patch("cli.client.get_api_url", return_value="http://test"), \
         patch("cli.client.get_api_key", return_value="test-key"):
        mock_http_client = _MethodDispatchMock()
        mock_httpx.return_value.__enter__.return_value = mock_http_client
        yield mock_http_client


def test_an_answers_links_are_on_the_address_reached():
    """CHT-1871: for every command, --json and the stdio MCP server."""
    with patch("cli.client.httpx.Client") as mock_httpx, \
         patch("cli.client.get_api_url", return_value="https://tracker.example.com/api"), \
         patch("cli.client.get_api_key", return_value="test-key"):
        http = _MethodDispatchMock()
        http.method_response = MockResponse(200, {"url": "http://localhost:24267/issue/ENG-4"})
        mock_httpx.return_value.__enter__.return_value = http
        assert Client()._request("GET", "/issues/1") == {"url": "https://tracker.example.com/issue/ENG-4"}


class TestTicketRitualsErrorParsing:
    """Tests for parsing ticket ritual error responses."""

    def test_parses_new_dict_format_with_name_and_prompt(self, mock_client_request):
        """Test parsing new format: pending_rituals as list of dicts with name and prompt."""
        # Simulate 409 response with new format
        response_data = {
            "detail": {
                "message": "Cannot close issue - ticket has pending rituals.",
                "issue_id": "CHT-123",
                "pending_rituals": [
                    {"name": "code-review", "prompt": "Get code review approval."},
                    {"name": "test-pass", "prompt": "Ensure all tests pass."},
                ],
            }
        }
        mock_client_request.method_response = MockResponse(409, response_data)

        client = Client()

        with pytest.raises(APIError) as exc_info:
            client._request("PATCH", "/api/issues/123", {"status": "done"})

        error_msg = str(exc_info.value)
        # Should show first ritual name
        assert "code-review" in error_msg
        # Should show prompt
        assert "Get code review approval" in error_msg
        # Should include attest command hint
        assert "chaotic ritual attest code-review --ticket CHT-123" in error_msg
        # Should NOT show second ritual — only first is revealed (CHT-900)
        assert "test-pass" not in error_msg
        assert "Ensure all tests pass" not in error_msg
        # Should hint that more rituals are pending
        assert "1 more ritual(s) pending" in error_msg

    def test_parses_old_string_format_for_backward_compatibility(self, mock_client_request):
        """Test backward compatibility: pending_rituals as list of strings."""
        # Simulate 409 response with old format (strings instead of dicts)
        response_data = {
            "detail": {
                "message": "Cannot close issue - ticket has pending rituals.",
                "issue_id": "CHT-456",
                "pending_rituals": ["legacy-ritual"],
            }
        }
        mock_client_request.method_response = MockResponse(409, response_data)

        client = Client()

        with pytest.raises(APIError) as exc_info:
            client._request("PATCH", "/api/issues/456", {"status": "done"})

        error_msg = str(exc_info.value)
        # Should show ritual name
        assert "legacy-ritual" in error_msg
        # Should include attest command hint
        assert "chaotic ritual attest legacy-ritual --ticket CHT-456" in error_msg

    def test_handles_empty_pending_rituals_list(self, mock_client_request):
        """Test edge case: pending_rituals is an empty list."""
        # Simulate 409 response with empty pending_rituals
        response_data = {
            "detail": {
                "message": "Cannot close issue - ticket has pending rituals.",
                "issue_id": "CHT-789",
                "pending_rituals": [],
            }
        }
        mock_client_request.method_response = MockResponse(409, response_data)

        client = Client()

        with pytest.raises(APIError) as exc_info:
            client._request("PATCH", "/api/issues/789", {"status": "done"})

        error_msg = str(exc_info.value)
        # Should show generic message for empty list
        assert "pending rituals" in error_msg.lower()

    def test_handles_ritual_dict_missing_prompt(self, mock_client_request):
        """Test edge case: ritual dict has name but no prompt."""
        response_data = {
            "detail": {
                "message": "Cannot close issue - ticket has pending rituals.",
                "issue_id": "CHT-101",
                "pending_rituals": [
                    {"name": "quick-check"},  # No prompt key
                ],
            }
        }
        mock_client_request.method_response = MockResponse(409, response_data)

        client = Client()

        with pytest.raises(APIError) as exc_info:
            client._request("PATCH", "/api/issues/101", {"status": "done"})

        error_msg = str(exc_info.value)
        # Should still work, just without the prompt line
        assert "quick-check" in error_msg
        assert "chaotic ritual attest quick-check --ticket CHT-101" in error_msg


class TestSprintLimboErrorParsing:
    """Tests for parsing sprint limbo error responses."""

    def test_recognizes_limbo_error_without_issue_id(self, mock_client_request):
        """Test that limbo errors (pending_rituals without issue_id) are handled correctly."""
        # Limbo error - has pending_rituals but no issue_id
        response_data = {
            "detail": {
                "message": "Sprint is in limbo.",
                "pending_rituals": [
                    {"name": "sprint-review", "prompt": "Review sprint goals."},
                ],
            }
        }
        mock_client_request.method_response = MockResponse(409, response_data)

        client = Client()

        with pytest.raises(APIError) as exc_info:
            client._request("POST", "/api/sprints/123/close", {})

        error_msg = str(exc_info.value)
        # Should suggest ritual pending command
        assert "chaotic ritual pending" in error_msg.lower()


class TestArrearsErrorParsing:
    """Tests for parsing sprint arrears error responses."""

    def test_recognizes_arrears_error(self, mock_client_request):
        """Test that arrears errors are handled correctly."""
        response_data = {
            "detail": {
                "message": "Sprint is in arrears.",
                "arrears_by": 5,
                "budget": 20,
                "points_spent": 25,
            }
        }
        mock_client_request.method_response = MockResponse(409, response_data)

        client = Client()

        with pytest.raises(APIError) as exc_info:
            client._request("POST", "/api/issues", {"title": "New Issue"})

        error_msg = str(exc_info.value)
        # Should suggest sprint close command
        assert "chaotic sprint close" in error_msg.lower()


    def test_arrears_error_names_the_project_to_close(self, mock_client_request):
        """CHT-1270: the refusal names the over-budget project and the exact close."""
        response_data = {
            "detail": {
                "error_code": "sprint_in_arrears",
                "message": "Sprint is in arrears in project OTH.",
                "arrears_by": 2,
                "budget": 10,
                "points_spent": 12,
                "sprint_id": "s-1",
                "sprint_name": "Sprint 7",
                "project_id": "p-1",
                "project_key": "OTH",
            }
        }
        mock_client_request.method_response = MockResponse(409, response_data)

        client = Client()

        with pytest.raises(APIError) as exc_info:
            client._request("PATCH", "/api/issues/1", {"status": "done"})

        error_msg = str(exc_info.value)
        assert "Sprint 7 in project OTH" in error_msg
        assert "12/10" in error_msg
        # Named by sprint id, so a repeat fails rather than closing the new sprint.
        assert "chaotic sprint close s-1 --project OTH" in error_msg
        assert "chaotic project use OTH" in error_msg  # before ritual pending
        assert "team use" not in error_msg  # no team_id: same-team server


class TestRefusalNamesProject:
    """CHT-1270: arrears/limbo advice switches to the refused project's team
    and project, since keys are unique only per team."""

    ARREARS = {
        "error_code": "sprint_in_arrears", "arrears_by": 1, "budget": 3,
        "points_spent": 4, "sprint_id": "s-9", "sprint_name": "Sprint 9",
        "project_id": "p-oth", "project_key": "OTH", "team_id": "t-other",
    }

    def _fmt(self, detail, team="t-cur", project="p-cur"):
        with patch("cli.scope.get_current_team", return_value=team), \
             patch("cli.scope.get_current_project", return_value=project):
            return Client()._format_error(detail)

    def test_other_team_switches_team_and_project_first(self):
        msg = self._fmt(self.ARREARS)
        assert "`chaotic team use t-other` then `chaotic project use OTH`" in msg
        assert "then `chaotic sprint close s-9`" in msg
        assert "--project" not in msg  # would resolve OTH in the wrong team

    def test_same_team_other_project_uses_project_flag(self):
        msg = self._fmt(self.ARREARS, team="t-other")
        assert "team use" not in msg
        assert "`chaotic sprint close s-9 --project OTH`" in msg
        assert "after `chaotic project use OTH`" in msg

    def test_refused_project_is_current(self):
        msg = self._fmt(self.ARREARS, team="t-other", project="p-oth")
        assert "project use" not in msg and "team use" not in msg
        assert "`chaotic sprint close s-9 --project OTH`" in msg

    def test_limbo_names_project_and_switch(self):
        detail = {
            "error_code": "sprint_in_limbo", "sprint_id": "s-9",
            "pending_rituals": [{"name": "retro", "prompt": "p"}],
            "project_id": "p-oth", "project_key": "OTH", "team_id": "t-other",
        }
        msg = self._fmt(detail)
        assert "project OTH is in limbo" in msg
        assert "`chaotic team use t-other` then `chaotic project use OTH`, then `chaotic ritual pending`" in msg

    def test_limbo_on_current_project(self):
        detail = {
            "pending_rituals": [], "sprint_id": "s-9",
            "project_id": "p-oth", "project_key": "OTH", "team_id": "t-other",
        }
        msg = self._fmt(detail, team="t-other", project="p-oth")
        assert msg == "Sprint in project OTH is in limbo. Run `chaotic ritual pending` to see what to do next."

    @pytest.mark.parametrize("env,switch", [
        ({}, "`chaotic team use t-other` then `chaotic project use OTH`"),
        ({"CHAOTIC_TEAM": "CUR"}, "`export CHAOTIC_TEAM=t-other` then `chaotic project use OTH`"),
        ({"CHAOTIC_PROJECT": "CUR"}, "`chaotic team use t-other` then `export CHAOTIC_PROJECT=OTH`"),
        ({"CHAOTIC_TEAM": "CUR", "CHAOTIC_PROJECT": "CUR"},
         "`export CHAOTIC_TEAM=t-other` then `export CHAOTIC_PROJECT=OTH`"),
    ])
    def test_the_advice_works_while_a_variable_is_set(self, monkeypatch, env, switch):
        """CHT-2215: `team use` changes nothing while CHAOTIC_TEAM overrides it."""
        for name, value in env.items():
            monkeypatch.setenv(name, value)
        msg = self._fmt(self.ARREARS)
        assert f"{switch}, then `chaotic sprint close" in msg

    @pytest.mark.parametrize("failing", ["cli.scope.get_current_team", "cli.scope.get_current_project"])
    def test_a_failing_current_lookup_keeps_the_arrears_refusal(self, failing):
        """CHT-2144: with CHAOTIC_PROJECT set, reading the current project
        can ask the server, and a refusal there must not replace the
        arrears refusal being formatted. Either read failing makes the
        current team and project unknown, so the advice names the sprint
        by id alone, which closes it wherever it is (PR #618 review)."""
        from cli.client import APIError as ClientAPIError
        with patch("cli.scope.get_current_team", return_value="t-cur"), \
             patch("cli.scope.get_current_project", return_value="p-cur"), \
             patch(failing, side_effect=ClientAPIError("Not authorized to access this team", status_code=403)):
            msg = Client()._format_error(self.ARREARS)
        assert msg.startswith("Sprint 9 in project OTH is in arrears (4/3 points).")
        assert "Run `chaotic sprint close s-9` to resolve" in msg
        assert "--project" not in msg  # would resolve OTH in an unknown team
        assert "with OTH as your current project" in msg
        assert "Not authorized" not in msg and " use " not in msg

    def test_only_the_project_read_failing_drops_no_team_step_silently(self):
        """The team read alone succeeding must not turn into advice that
        assumes the current team holds OTH (PR #618 review, finding 1)."""
        with patch("cli.scope.get_current_team", return_value="t-cur"), \
             patch("cli.scope.get_current_project", side_effect=RuntimeError("lookup failed")):
            msg = Client()._format_error(self.ARREARS)
        assert "`chaotic sprint close s-9`" in msg and "--project OTH" not in msg

    def test_a_failing_current_lookup_keeps_the_limbo_refusal(self):
        detail = {"pending_rituals": [], "sprint_id": "s-9", "project_id": "p-oth", "project_key": "OTH"}
        with patch("cli.scope.get_current_project", side_effect=RuntimeError("lookup failed")):
            msg = Client()._format_error(detail)
        assert msg == (
            "Sprint in project OTH is in limbo. Run `chaotic ritual pending`, "
            "with OTH as your current project, to see what to do next."
        )

    def test_old_server_limbo_keeps_old_advice(self):
        msg = self._fmt({"pending_rituals": [], "sprint_id": "s"})
        assert msg == "Sprint is in limbo. Run `chaotic ritual pending` to see what to do next."


class TestTeamHiddenHint:
    """A stale or missing current team gets a way out, not a bare 403 (CHT-1283)."""

    def _fmt(self, detail, team):
        with patch("cli.scope.get_current_team", return_value=team):
            return Client()._format_error(detail)

    def test_names_current_team_and_team_use(self):
        msg = self._fmt("Not authorized to access this team", "t1")
        assert msg.startswith("Not authorized to access this team.")
        assert "may not exist on this server, or you are not a member" in msg
        assert "Your current team is `t1`." in msg
        assert "`chaotic team list`" in msg and "`chaotic team use <key>`" in msg

    def test_without_current_team(self):
        msg = self._fmt("Not authorized to access this team", None)
        assert "current team" not in msg
        assert "`chaotic team use <key>`" in msg

    def test_matches_backend_text(self):
        from cli.client import TEAM_HIDDEN_DETAIL
        backend = Path(__file__).resolve().parents[2] / "backend" / "app" / "api" / "visibility.py"
        assert f'TEAM_HIDDEN_DETAIL = "{TEAM_HIDDEN_DETAIL}"' in backend.read_text()

    def test_team_not_found_gets_the_hint_too(self):
        """`team show` / `team roster` load the team row: 404 "Team not found"."""
        msg = self._fmt("Team not found", "t1")
        assert msg.startswith("Team not found.")
        assert "Your current team is `t1`." in msg and "`chaotic team use <key>`" in msg

    def test_backend_not_found_text(self):
        from cli.client import TEAM_NOT_FOUND_DETAIL
        backend = Path(__file__).resolve().parents[2] / "backend" / "app" / "api" / "visibility.py"
        assert f'detail: str = "{TEAM_NOT_FOUND_DETAIL}"' in backend.read_text()

    def test_other_text_untouched(self):
        assert self._fmt("Not authorized", "t1") == "Not authorized"

    def test_team_from_the_environment_says_to_change_the_variable(self, monkeypatch):
        """`team use` can't override CHAOTIC_TEAM (PR #585 review)."""
        monkeypatch.setenv("CHAOTIC_TEAM", "OLD")
        msg = self._fmt("Not authorized to access this team", "t1")
        assert "set CHAOTIC_TEAM to one of them or unset it" in msg
        assert "team use" not in msg

    def test_a_failing_team_lookup_keeps_the_original_error(self):
        with patch("cli.scope.get_current_team", side_effect=RuntimeError("lookup failed")):
            msg = Client()._format_error("Not authorized to access this team")
        assert msg.startswith("Not authorized to access this team.") and "current team" not in msg

    def test_end_to_end_through_the_command_error_handler(self, cli_runner, monkeypatch, patched_client, patched_auth, patched_project):
        """What a person sees from a real command (PR #585 review)."""
        monkeypatch.delenv("CHAOTIC_TEAM", raising=False)
        from cli.main import cli, client, APIError
        err = APIError(Client()._format_error("Not authorized to access this team"))
        with patch.object(client, "get_labels", side_effect=err, create=True), \
             patch.object(client, "list_labels", side_effect=err, create=True):
            result = cli_runner.invoke(cli, ["label", "list"])
        assert result.exit_code != 0
        assert "chaotic team use <key>" in " ".join(result.output.split())


class TestFormatError:
    """Tests for the _format_error helper method (CHT-788)."""

    def test_string_detail_returned_as_is(self):
        """String error details should be returned unchanged."""
        client = Client()
        assert client._format_error("Something went wrong") == "Something went wrong"

    def test_list_detail_formatted_readably(self):
        """List error details (e.g. FastAPI validation errors) render as
        readable `<field>: <message>` lines (CHT-1221) -- not a raw
        Python-repr dump of the whole list, which used to include
        pydantic's raw `input` value alongside `loc`/`msg`."""
        client = Client()
        detail = [{"loc": ["body", "title"], "msg": "field required"}]
        result = client._format_error(detail)
        assert isinstance(result, str)
        assert result == "title: field required"

    def test_list_detail_never_echoes_submitted_value(self):
        """CHT-1221 (password leak): even though the backend's validation
        handler already strips `input`, this stays value-blind on its own
        -- if `input`/`ctx`/`value` show up in a detail dict for any
        reason, they must never be rendered."""
        client = Client()
        detail = [{
            "type": "string_too_short",
            "loc": ["body", "password"],
            "msg": "String should have at least 8 characters",
            "input": "hunter2",
            "ctx": {"min_length": 8},
        }]
        result = client._format_error(detail)
        assert result == "password: String should have at least 8 characters"
        assert "hunter2" not in result
        assert "min_length" not in result

    def test_list_detail_multiple_errors_one_line_each(self):
        """Multiple validation errors render as one line per error."""
        client = Client()
        detail = [
            {"loc": ["body", "name"], "msg": "field required"},
            {"loc": ["body", "password"], "msg": "String should have at least 8 characters", "input": "abc"},
        ]
        result = client._format_error(detail)
        assert result == (
            "name: field required\n"
            "password: String should have at least 8 characters"
        )
        assert "abc" not in result

    def test_list_detail_strips_body_prefix_from_loc(self):
        """The `body`/`query`/`path`/`header` root segment is noise -- drop
        it so the field name reads cleanly."""
        client = Client()
        detail = [{"loc": ["query", "limit"], "msg": "value is not a valid integer"}]
        assert client._format_error(detail) == "limit: value is not a valid integer"

    def test_list_detail_nested_loc_joined_with_dots(self):
        """Nested field paths (e.g. list index) join with '.'."""
        client = Client()
        detail = [{"loc": ["body", "items", 0, "name"], "msg": "field required"}]
        assert client._format_error(detail) == "items.0.name: field required"

    def test_list_detail_non_dict_entries_fall_back_to_str(self):
        """Backward compatibility: a list of plain strings (not the
        loc/msg dict shape) still stringifies per-entry."""
        client = Client()
        detail = ["first problem", "second problem"]
        result = client._format_error(detail)
        assert result == "first problem\nsecond problem"

    def test_empty_list_detail(self):
        """Degenerate case: empty list shouldn't blow up."""
        client = Client()
        assert client._format_error([]) == "Validation error."

    def test_dict_with_message_key(self, mock_client_request):
        """Dict detail with message key should use the message."""
        response_data = {"detail": {"message": "Custom error message"}}
        mock_client_request.method_response = MockResponse(400, response_data)

        client = Client()
        with pytest.raises(APIError, match="Custom error message"):
            client._request("GET", "/test")

    def test_dict_without_message_falls_back_to_str(self, mock_client_request):
        """Dict detail without message key should stringify the dict."""
        response_data = {"detail": {"code": "UNKNOWN"}}
        mock_client_request.method_response = MockResponse(400, response_data)

        client = Client()
        with pytest.raises(APIError, match="UNKNOWN"):
            client._request("GET", "/test")

    def test_empty_body_success_returns_none(self, mock_client_request):
        """Empty body with success status should return None."""
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.is_success = True
        mock_response.content = b""
        mock_client_request.method_response = mock_response

        client = Client()
        result = client._request("DELETE", "/test")
        assert result is None

    def test_empty_body_error_raises(self, mock_client_request):
        """Empty body with error status should raise APIError."""
        mock_response = MagicMock()
        mock_response.status_code = 500
        mock_response.is_success = False
        mock_response.content = b""
        mock_client_request.method_response = mock_response

        client = Client()
        with pytest.raises(APIError, match="500 with no body"):
            client._request("GET", "/test")

    def test_204_returns_none(self, mock_client_request):
        """204 No Content should return None."""
        mock_response = MagicMock()
        mock_response.status_code = 204
        mock_client_request.method_response = mock_response

        client = Client()
        result = client._request("DELETE", "/test")
        assert result is None


class TestInteractiveHeader:
    """CHT-1302: the client stamps X-Chaotic-Interactive from isatty() so the
    backend can require BOTH a human account AND an interactive caller for the
    ritual/estimate exemption. Verify the client computes the header value."""

    @patch("cli.output.sys")
    def test_interactive_when_both_tty(self, mock_sys):
        mock_sys.stdin.isatty.return_value = True
        mock_sys.stdout.isatty.return_value = True
        assert Client()._headers()["X-Chaotic-Interactive"] == "1"

    @patch("cli.output.sys")
    def test_non_interactive_when_stdout_piped(self, mock_sys):
        mock_sys.stdin.isatty.return_value = True
        mock_sys.stdout.isatty.return_value = False
        assert Client()._headers()["X-Chaotic-Interactive"] == "0"

    @patch("cli.output.sys")
    def test_non_interactive_when_stdin_piped(self, mock_sys):
        mock_sys.stdin.isatty.return_value = False
        mock_sys.stdout.isatty.return_value = True
        assert Client()._headers()["X-Chaotic-Interactive"] == "0"

    @patch("cli.output.sys")
    def test_non_interactive_when_both_piped(self, mock_sys):
        mock_sys.stdin.isatty.return_value = False
        mock_sys.stdout.isatty.return_value = False
        assert Client()._headers()["X-Chaotic-Interactive"] == "0"


class TestTicketRitualErrorRendering:
    """_format_ticket_ritual_error distinguishes rituals still to attest from
    ones already attested and waiting on a human (CHT-1360)."""

    def _detail(self, *rows):
        return {"error_code": "claim_rituals_pending", "issue_id": "CHT-9", "pending_rituals": list(rows)}

    def test_unattested_ritual_gets_the_attest_hint(self):
        text = Client()._format_ticket_ritual_error(self._detail(
            {"name": "work-on-branch", "prompt": "Name the branch.", "approval_mode": "auto", "attestation": None},
        ))
        assert "Pending ritual: work-on-branch" in text
        assert "Name the branch." in text
        assert 'chaotic ritual attest work-on-branch --ticket CHT-9' in text
        assert "awaiting" not in text

    def test_attested_awaiting_approval_is_not_asked_for_again(self):
        text = Client()._format_ticket_ritual_error(self._detail(
            {"name": "design-review", "prompt": "Write it.", "approval_mode": "review",
             "attestation": {"attested_by_name": "ethan", "approved_at": None}},
        ))
        assert "Attested by ethan, awaiting human approval (review): design-review" in text
        assert "Nothing more to attest" in text
        assert "ritual attest" not in text

    def test_mixed_rows_show_state_then_the_next_thing_to_do(self):
        text = Client()._format_ticket_ritual_error(self._detail(
            {"name": "design-review", "prompt": "Write it.", "approval_mode": "review",
             "attestation": {"attested_by_name": "ethan"}},
            {"name": "work-on-branch", "prompt": "Name the branch.", "approval_mode": "auto"},
            {"name": "third", "prompt": "x"},
        ))
        assert text.index("awaiting human approval") < text.index("Pending ritual: work-on-branch")
        assert "chaotic ritual attest work-on-branch --ticket CHT-9" in text
        assert "(1 more ritual(s) pending after this one)" in text

    def test_gate_ritual_gets_the_complete_hint_not_the_attest_one(self):
        text = Client()._format_ticket_ritual_error(self._detail(
            {"name": "claim-gate", "prompt": "Gate.", "approval_mode": "gate", "attestation": None},
        ))
        assert "Gate ritual (human completion only): claim-gate" in text
        assert "chaotic ritual complete claim-gate --ticket CHT-9" in text
        assert "ritual attest" not in text
        assert "Nothing more to attest" in text

    def test_missing_attester_name_falls_back_to_the_id_or_nothing(self):
        text = Client()._format_ticket_ritual_error(self._detail(
            {"name": "r1", "approval_mode": "review", "attestation": {"attested_by": "user-42"}},
            {"name": "r2", "attestation": {}},
            {"name": "r3", "attestation": {"attested_by_name": None}},
        ))
        assert "Attested by user-42, awaiting human approval (review): r1" in text
        assert "by you" not in text
        # r2's empty attestation counts as unattested; r3 has no actor or mode
        assert "Attested, awaiting human approval: r3" in text
        assert "Pending ritual: r2" in text

    def test_legacy_string_rows_still_render(self):
        text = Client()._format_ticket_ritual_error(self._detail("old-style"))
        assert "Pending ritual: old-style" in text
        assert "chaotic ritual attest old-style --ticket CHT-9" in text


class _HtmlResponse:
    """The web app's catch-all page, as the server answers an unknown
    path outside /api (CHT-1688)."""

    def __init__(self, status_code=200, content_type="text/html; charset=utf-8",
                 body=b"<!DOCTYPE html>\n<html><head><title>Chaotic</title></head></html>"):
        self.status_code = status_code
        self.headers = {"content-type": content_type} if content_type else {}
        self.content = body

    @property
    def is_success(self):
        return 200 <= self.status_code < 300

    def json(self):
        raise ValueError("not JSON")


class TestWebPageIsNotTheApi:
    """CHT-1688: an API URL without /api gets the web app's page, which
    the CLI used to read as an empty answer ("No teams exist")."""

    def _request(self, response, url="http://127.0.0.1:24267"):
        with patch("cli.client.httpx.Client") as mock_httpx, \
             patch("cli.client.get_api_url", return_value=url), \
             patch("cli.client.get_api_key", return_value="test-key"):
            http = _MethodDispatchMock()
            http.method_response = response
            mock_httpx.return_value.__enter__.return_value = http
            with pytest.raises(APIError) as exc_info:
                Client()._request("GET", "/teams?limit=1000")
        return exc_info.value

    def test_names_the_url_and_suggests_api(self):
        err = self._request(_HtmlResponse())
        msg = str(err)
        assert "http://127.0.0.1:24267 answered GET /teams as the web app" in msg
        assert "http://127.0.0.1:24267/api" in msg
        assert err.detail["error_code"] == "not_the_api"

    def test_sniffs_html_without_a_content_type(self):
        assert "as the web app" in str(self._request(_HtmlResponse(content_type=None)))

    def test_a_proxy_error_page_says_proxy_not_wrong_url(self):
        """PR #621 review, 1: a 502/503/413 HTML page from nginx on a
        correct URL is not a wrong URL."""
        for status in (502, 503, 413):
            msg = str(self._request(_HtmlResponse(status_code=status), url="https://chaotic.example.com/api/"))
            assert f"with an HTML error page (HTTP {status})" in msg and "proxy or gateway" in msg
            assert "probably wrong" not in msg and "/api/api" not in msg

    def test_the_web_app_on_an_api_url_suggests_an_older_server(self):
        """PR #621 review, 2: the catch-all also answers /api paths an
        older server lacks."""
        msg = str(self._request(_HtmlResponse(), url="https://chaotic.example.com/api"))
        assert "older than this CLI" in msg and "usually at" not in msg

    def test_a_redirect_names_where_it_goes(self):
        response = _HtmlResponse(status_code=301)
        response.headers["location"] = "https://chaotic.example.com/api/teams"
        msg = str(self._request(response, url="http://chaotic.example.com/api"))
        assert "redirect to https://chaotic.example.com/api/teams" in msg

    def test_a_query_in_the_url_is_left_out_of_the_suggestion(self):
        msg = str(self._request(_HtmlResponse(), url="http://127.0.0.1:24267?x=1"))
        assert "http://127.0.0.1:24267/api:" in msg and "?x=1" not in msg

    def test_sniffs_past_a_bom_or_comment(self):
        for body in (b"\xef\xbb\xbf<!DOCTYPE html><html></html>", b"<!-- built --><html></html>"):
            assert "as the web app" in str(self._request(_HtmlResponse(content_type=None, body=body)))

    def test_a_download_that_is_the_web_page_is_refused(self):
        """PR #621 review, 3: no Content-Disposition, so not a file."""
        with patch("cli.client.httpx.Client") as mock_httpx, \
             patch("cli.client.get_api_url", return_value="http://127.0.0.1:24267"), \
             patch("cli.client.get_api_key", return_value="test-key"):
            http = _MethodDispatchMock()
            http.method_response = _HtmlResponse()
            mock_httpx.return_value.__enter__.return_value = http
            with pytest.raises(APIError) as exc_info:
                Client()._request("GET", "/attachments/a1/content", raw=True)
            assert "as the web app" in str(exc_info.value)
            page = _HtmlResponse()
            page.headers["content-disposition"] = 'attachment; filename="page.html"'
            http.method_response = page
            got = Client()._request("GET", "/attachments/a1/content", raw=True)
            assert got["content_disposition"].startswith("attachment")

    def test_json_is_untouched(self, mock_client_request):
        mock_client_request.method_response = MockResponse(200, [{"id": "t1"}])
        assert Client()._request("GET", "/teams") == [{"id": "t1"}]

    def test_the_team_command_says_so_instead_of_no_teams(self, cli_runner, monkeypatch, patched_auth):
        from cli.main import cli

        with patch("cli.client.httpx.Client") as mock_httpx, \
             patch("cli.client.get_api_url", return_value="http://127.0.0.1:24267"):
            http = _MethodDispatchMock()
            http.method_response = _HtmlResponse()
            mock_httpx.return_value.__enter__.return_value = http
            result = cli_runner.invoke(cli, ["team", "list"])
        out = " ".join(result.output.split())
        assert result.exit_code != 0
        assert "as the web app, not the Chaotic API" in out and "No teams" not in out


class _Bare405:
    """Starlette's answer to a write on the web app's GET-only catch-all."""

    status_code = 405
    headers = {"allow": "GET", "content-type": "application/json"}
    content = b'{"detail":"Method Not Allowed"}'
    is_success = False

    def json(self):
        return {"detail": "Method Not Allowed"}


class TestWriteToTheWebApp:
    def test_a_write_gets_the_same_hint(self):
        with patch("cli.client.httpx.Client") as mock_httpx, \
             patch("cli.client.get_api_url", return_value="http://127.0.0.1:24267"), \
             patch("cli.client.get_api_key", return_value="test-key"):
            http = _MethodDispatchMock()
            http.method_response = _Bare405()
            mock_httpx.return_value.__enter__.return_value = http
            with pytest.raises(APIError) as exc_info:
                Client()._request("POST", "/projects/p1/issues", {"title": "x"})
        assert "answered POST /projects/p1/issues as the web app" in str(exc_info.value)
        assert "http://127.0.0.1:24267/api" in str(exc_info.value)

    def test_a_newer_server_says_more_beside_detail(self):
        class Fuller(_Bare405):
            def json(self):
                return {"detail": "Method Not Allowed", "error": {"message": "x", "error_code": "method_not_allowed"}}

        assert _is_web_app_refusing_a_write(Fuller()) and _is_web_app_refusing_a_write(_Bare405())

    def test_an_api_405_with_more_methods_is_left_alone(self, mock_client_request):
        response = MockResponse(405, {"detail": "Method Not Allowed"})
        response.headers = {"allow": "GET, POST"}
        mock_client_request.method_response = response
        with pytest.raises(APIError) as exc_info:
            Client()._request("PUT", "/teams/t1", {})
        assert str(exc_info.value) == "Method Not Allowed"


class TestStatusNamesAWrongUrl:
    def _invoke(self, cli_runner, args):
        from cli.main import cli, client

        # Other tests replace the shared client's methods with mocks; this
        # one needs the real ones, down to _request.
        with patch.object(client, "get_me", Client.get_me.__get__(client)), \
             patch.object(client, "get_teams", Client.get_teams.__get__(client)), \
             patch("cli.client.httpx.Client") as mock_httpx, \
             patch("cli.client.get_api_url", return_value="http://127.0.0.1:24267"), \
             patch("cli.client.get_api_key", return_value="test-key"), \
             patch("cli.main.get_current_team", return_value=None), \
             patch("cli.main.get_current_project", return_value=None):
            http = _MethodDispatchMock()
            http.method_response = _HtmlResponse()
            mock_httpx.return_value.__enter__.return_value = http
            return cli_runner.invoke(cli, args)

    def test_status_shows_the_hint(self, cli_runner, patched_auth):
        """Through the real _request (PR #621 review, 9)."""
        out = " ".join(self._invoke(cli_runner, ["status"]).output.split())
        assert "unable to verify" in out and "as the web app, not the Chaotic API" in out

    def test_json_carries_the_error_code(self, cli_runner, patched_auth):
        import json as _json

        result = self._invoke(cli_runner, ["team", "list", "--json"])
        assert result.exit_code != 0
        body = _json.loads(result.output)
        assert body["error_code"] == "not_the_api" and "127.0.0.1:24267/api" in body["error"]


class TestIssueNotFoundHint:
    """An issue out of reach answers like a missing one (CHT-1785); the CLI
    says it may be out of reach and how to see what is in reach (CHT-1958)."""

    def _get(self, status, detail):
        client = Client()
        with patch.object(client, "_request", side_effect=APIError(str(detail), status_code=status, detail=detail)):
            with pytest.raises(APIError) as info:
                client.get_issue_by_identifier("ENG-12")
        return info.value

    def test_not_found_names_the_issue_and_the_way_out(self):
        err = self._get(404, "Issue not found")
        msg = str(err)
        assert msg.startswith("Issue ENG-12 not found.")
        assert "team or project this identity can't see" in msg
        assert "`chaotic team list`" in msg and "`chaotic project list`" in msg
        assert err.status_code == 404 and err.detail == "Issue not found"

    def test_other_errors_untouched(self):
        assert str(self._get(403, "Not authorized")) == "Not authorized"
        assert str(self._get(404, "Project not found")) == "Project not found"

    def test_json_carries_the_code(self):
        from cli.main import error_fields
        assert error_fields(self._get(404, "Issue not found"))["error_code"] == "issue_not_found"
        # Always a code to switch on, the server's own or the status's (CHT-2470).
        assert error_fields(self._get(404, "Project not found"))["error_code"] == "project_not_found"

    def test_real_request_path(self, mock_client_request):
        """Through _request itself, not a mocked lookup (review m4)."""
        mock_client_request.method_response = MockResponse(404, {"detail": "Issue not found"})
        with pytest.raises(APIError) as info:
            Client().get_issue_by_identifier("ENG-12")
        assert str(info.value).startswith("Issue ENG-12 not found.")
        assert info.value.error_code == "issue_not_found"

    def test_matches_backend_text(self):
        """The text the identifier route answers with (review I3)."""
        import re
        from chaotic_mcp_tools.errors import ISSUE_NOT_FOUND_DETAIL
        backend = Path(__file__).resolve().parents[2] / "backend" / "app" / "api" / "visibility.py"
        body = backend.read_text().split("async def visible_issue_by_identifier", 1)[1]
        body = re.split(r"\n(?:async )?def ", body, maxsplit=1)[0]
        assert f'raise not_found("{ISSUE_NOT_FOUND_DETAIL}")' in body


class TestReviewRitualRefusal:
    """CHT-2133: the CLI builds its own refusal text from the rows, so a
    review ritual's row says attesting is the request, not an approval."""

    def test_review_ritual_says_attest_now(self):
        detail = {
            "issue_id": "ENG-1",
            "pending_rituals": [{
                "name": "design-review", "prompt": "Did you get sign-off? If not, wait.",
                "approval_mode": "review", "attestation": None,
            }],
            "review_unattested": ["design-review"],
        }
        msg = Client()._format_error(detail)
        assert "Pending ritual: design-review" in msg
        assert "Review mode: attesting does not approve it" in msg
        assert msg.index("Review mode") < msg.index("Usage: chaotic ritual attest design-review")

    def test_a_rejected_review_ritual_shows_the_rejection_not_the_hint(self):
        """After a rejection the answer is to address it (CHT-1606), so
        the review-mode hint gives way to it (PR #678 review)."""
        detail = {
            "issue_id": "ENG-1",
            "pending_rituals": [{
                "name": "design-review", "prompt": "Signed off?", "approval_mode": "review", "attestation": None,
                "last_rejection": {"rejected_by_name": "Ada", "note": "Not yet", "superseded_at": None},
            }],
        }
        msg = Client()._format_error(detail)
        assert "Rejected by Ada: Not yet" in msg
        assert "Review mode" not in msg

    def test_auto_ritual_has_no_review_line(self):
        detail = {
            "issue_id": "ENG-1",
            "pending_rituals": [{"name": "run-tests", "prompt": "Ran them?", "approval_mode": "auto", "attestation": None}],
        }
        assert "approves nothing" not in Client()._format_error(detail)
