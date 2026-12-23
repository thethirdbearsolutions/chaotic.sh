"""need_project (CHT-1986): it says a project-scoped key's project
is gone, and asks the server only when the caller may be such a key,
within a short timeout."""
from unittest.mock import MagicMock

import httpx
import pytest

import cli.main as m
from cli import config, scope
from cli.client import APIError

MESSAGE = "No project selected. Run 'chaotic project use <key>'."


@pytest.fixture
def api(monkeypatch):
    me = MagicMock(return_value={"id": "a-1", "is_agent": True, "agent_project_id": "p-gone"})
    project = MagicMock(side_effect=APIError("Project not found", status_code=404))
    monkeypatch.setattr(m.client, "get_me", me)
    monkeypatch.setattr(m.client, "get_project", project)
    monkeypatch.setattr("cli.session_identity.proxied_ref", lambda: None)
    return me, project


def _api_key(monkeypatch, key="ck_bolt"):
    monkeypatch.setattr(config, "get_api_key", lambda: key)
    monkeypatch.setattr(scope, "lookup_credential", lambda: key)


def _refusal():
    with pytest.raises(m.ScopeError) as e:
        m.need_project(MESSAGE)
    return e.value


def _plain(err):
    assert (err.format_message(), err.error_code) == (MESSAGE, "no_project")


def test_a_scoped_key_whose_project_is_gone(api, monkeypatch):
    me, project = api
    _api_key(monkeypatch)
    err = _refusal()
    assert isinstance(err, m.ScopedProjectGone)
    assert m.error_fields(err) == {"error": scope.PROJECT_SCOPE_GONE, "error_code": "scoped_project_gone"}
    # Bounded: a local error does not wait out the 30 s read timeout.
    assert me.call_args.kwargs["timeout"] == scope.SCOPE_PROBE_TIMEOUT
    assert project.call_args.kwargs["timeout"] == scope.SCOPE_PROBE_TIMEOUT


def test_a_person_login_asks_nothing(api, monkeypatch):
    me, project = api
    monkeypatch.setattr(config, "get_api_key", lambda: None)
    monkeypatch.setattr(scope, "lookup_credential", lambda: "login-token")
    err = _refusal()
    _plain(err)
    me.assert_not_called()
    project.assert_not_called()


def test_a_known_person_asks_nothing(api, monkeypatch):
    """A person with an API key, whose /auth/me `status` already has."""
    me, project = api
    _api_key(monkeypatch)
    scope._known_me[scope._process_team_slot()] = {"id": "u-1", "is_agent": False}
    _plain(_refusal())
    me.assert_not_called()


def test_a_known_scope_asks_nothing(api, monkeypatch):
    me, project = api
    _api_key(monkeypatch)
    scope._key_projects[scope._process_team_slot()] = None  # not project-scoped
    _plain(_refusal())
    me.assert_not_called()


@pytest.mark.parametrize("failure", [
    httpx.ConnectError("refused"),
    httpx.ReadTimeout("slow"),
    APIError("boom", status_code=503),
])
def test_a_failed_lookup_gives_the_plain_message(api, monkeypatch, failure):
    me, _ = api
    _api_key(monkeypatch)
    me.side_effect = failure
    err = _refusal()
    _plain(err)
    assert me.call_count == 1
