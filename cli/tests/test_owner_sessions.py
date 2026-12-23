"""A session awake as a lasting owner (`chaotic wake`, CHT-2358): the client
half, against a fake server that keeps the real one's rules, or an older
server's, which ignores the new fields and lets the last registration win.
"""
from __future__ import annotations

import json
from datetime import timedelta

import httpx
import pytest

from cli import session_identity as si
from cli.client import APIError, Client
from test_session_identity import (  # noqa: F401
    REF, REGISTRAR_KEY, SESSION_ID, FakeServer, auto, configured, home,
)

OWNER = "app:search"
OTHER_SESSION = "4f2a9c1e-7777-4abc-9def-000000000002"


class OwnerServer(FakeServer):
    """One session at a time per owner, unless `old`."""

    def __init__(self, *, old=False):
        super().__init__()
        self.old = old
        self.awake: dict[str, str] = {}  # ref -> session

    def _refused(self, body):
        holder, me, wake = self.awake.get(body["external_ref"]), body.get("session"), body.get("wake")
        if holder in (None, me) or wake == "take_over":
            return None
        code = "identity_replaced" if wake == "renew" else "identity_awake"
        return httpx.Response(409, json={"detail": {"error_code": code, "message": f"Search: {code}."}})

    def handler(self, request):
        path = request.url.path.removeprefix("/api")
        if request.method == "DELETE" and path.startswith("/api-keys/"):
            key = path.removeprefix("/api-keys/kid-")
            if self.presented(request) != key or key not in self.live_keys:
                return httpx.Response(401, json={"detail": "Could not validate credentials"})
            del self.live_keys[key]
            self.awake.clear()
            return httpx.Response(204)
        if path != "/agents/register" or self.old:
            return super().handler(request)
        body = json.loads(request.content)
        refused = self._refused(body)
        if refused:
            return refused
        response = super().handler(request)
        if body.get("session"):
            self.awake[body["external_ref"]] = body["session"]
        return httpx.Response(response.status_code, json={**response.json(), "session": body.get("session")})


def _serve(monkeypatch, srv):
    real = httpx.Client
    monkeypatch.setattr(httpx, "Client", lambda *a, **kw: real(transport=httpx.MockTransport(srv.handler)))
    return srv


@pytest.fixture(params=["key", "header"])
def server(request, monkeypatch, auto, configured):  # noqa: F811
    srv = _serve(monkeypatch, OwnerServer())
    if request.param == "header":
        _through_the_proxy(monkeypatch, srv)
    return srv


def _through_the_proxy(monkeypatch, srv):
    srv.proxy_registrar_key = REGISTRAR_KEY
    monkeypatch.delenv("CHAOTIC_API_KEY")
    monkeypatch.setattr("cli.client.get_api_key", lambda: None)
    monkeypatch.setenv(si.VIA_ENV, "header")


@pytest.fixture
def become(monkeypatch):
    """Be the other session, or this one again."""
    return lambda session_id: monkeypatch.setenv(si.SESSION_ENV, session_id)


def _act():
    return Client()._request("GET", "/issues")


def test_without_waking_registration_is_as_before(server):
    _act()
    body = server.registrations[0]
    assert body["external_ref"] == REF
    assert not {"session", "session_label", "wake"} & set(body)


def test_waking_makes_every_request_the_owners(server):
    record = si.wake(OWNER)
    assert record["agent_name"] == "Search" and record["one_session"] is True
    _act()
    _act()
    assert [r["external_ref"] for r in server.registrations] == [OWNER]
    body = server.registrations[0]
    assert body["wake"] == "if_asleep" and body["session"] == si.session_tag()
    assert SESSION_ID not in json.dumps(body)  # a session id is a capability


def test_waking_needs_no_setting(server, monkeypatch):
    monkeypatch.delenv(si.MODE_ENV)
    si.wake(OWNER)
    _act()
    assert [r["external_ref"] for r in server.registrations] == [OWNER]


def test_an_explicit_off_wins(server, monkeypatch):
    si.wake(OWNER)
    monkeypatch.setenv(si.MODE_ENV, "off")
    assert si.active_ref() is None
    with pytest.raises(si.SessionIdentityError, match="is off here"):
        si.wake(OWNER)


def test_a_second_session_is_refused_and_stays_itself(server, become):
    si.wake(OWNER)
    first = _act()
    become(OTHER_SESSION)
    with pytest.raises(si.SessionIdentityError, match="--take-over") as refused:
        si.wake(OWNER)
    assert refused.value.status_code == 409
    assert si.active_ref() == si.REF_PREFIX + OTHER_SESSION
    become(SESSION_ID)
    assert _act() == first


def test_after_sleep_the_next_session_wakes_at_once(server, become):
    si.wake(OWNER)
    assert si.sleep() == OWNER
    assert si.active_ref() == REF and server.live_keys == {}
    become(OTHER_SESSION)
    assert si.wake(OWNER)["agent_name"] == "Search"


def test_a_replaced_session_stops_and_does_not_take_it_back(server, become):
    si.wake(OWNER)
    become(OTHER_SESSION)
    si.wake(OWNER, take_over=True)
    held = _act()
    become(SESSION_ID)
    for _ in range(3):
        with pytest.raises(APIError, match="Stop working as app:search"):
            _act()
    become(OTHER_SESSION)
    assert _act() == held
    assert len(server.registrations) == 2


def test_sleeping_after_being_replaced_leaves_the_other_awake(server, become):
    si.wake(OWNER)
    become(OTHER_SESSION)
    si.wake(OWNER, take_over=True)
    held = _act()
    become(SESSION_ID)
    assert si.sleep() == OWNER
    become(OTHER_SESSION)
    assert _act() == held


def test_an_expiring_key_is_renewed_as_the_same_owner(server):
    server.expires_in = timedelta(seconds=30)
    si.wake(OWNER)
    _act()
    assert [r["wake"] for r in server.registrations] == ["if_asleep", "renew"]


def test_waking_as_another_owner_lets_the_first_go(server):
    si.wake(OWNER)
    si.wake("app:billing")
    assert si.active_ref() == "app:billing"
    assert len([r for r in server.registrations if r["external_ref"] == OWNER]) == 1


def test_a_failed_sleep_can_be_tried_again(server, monkeypatch):
    si.wake(OWNER)
    real = server.handler
    down = lambda r: httpx.Response(503, json={"detail": "busy"}) if r.method == "DELETE" else real(r)  # noqa: E731
    monkeypatch.setattr(server, "handler", down)
    with pytest.raises(si.SessionIdentityError, match="Could not put"):
        si.sleep()
    assert si.current_owner() == OWNER
    monkeypatch.setattr(server, "handler", real)
    assert si.sleep() == OWNER and si.sleep() is None


@pytest.mark.parametrize("ref", ["", "two words", "x" * (si.REF_MAX + 1), REF])
def test_a_ref_that_is_no_owner_is_refused_before_any_request(server, ref):
    with pytest.raises(si.SessionIdentityError):
        si.wake(ref)
    assert server.requests == []


def test_only_a_session_can_wake(server, monkeypatch):
    monkeypatch.delenv(si.SESSION_ENV)
    with pytest.raises(si.SessionIdentityError, match="is not set"):
        si.wake(OWNER)


class TestOlderServer:
    """One that ignores the new fields: the last to wake wins, and the
    session it replaced stops rather than swapping back."""

    @pytest.fixture(params=["key", "header"])
    def server(self, request, monkeypatch, auto, configured):  # noqa: F811
        srv = _serve(monkeypatch, OwnerServer(old=True))
        if request.param == "header":
            _through_the_proxy(monkeypatch, srv)
        return srv

    def test_it_never_swaps(self, server, become):
        assert si.wake(OWNER)["one_session"] is False
        become(OTHER_SESSION)
        si.wake(OWNER)
        held = _act()
        become(SESSION_ID)
        for _ in range(3):
            with pytest.raises(APIError, match="another session has probably woken"):
                _act()
        become(OTHER_SESSION)
        assert _act() == held
        assert len(server.registrations) == 2


class TestCommands:
    """`chaotic wake` and `chaotic sleep` themselves."""

    @pytest.fixture
    def run(self, server, monkeypatch):
        from click.testing import CliRunner

        from cli import owner_life
        from cli.main import cli

        life = {
            "me": {"name": "Search", "bio": "I look after search."}, "asleep_since": None, "inbox": [], "epics": [],
            "tickets": [], "filed": [], "documents": [], "unread_parts": {},
        }
        monkeypatch.setattr(owner_life, "read", lambda client, since: life)
        return lambda *args: CliRunner().invoke(cli, args)

    def test_wake_then_sleep(self, run):
        woken = run("wake", OWNER)
        assert woken.exit_code == 0, woken.output
        assert "You are Search." in woken.output and "I look after search." in woken.output
        assert "chaotic sleep" in woken.output and "too old" not in woken.output
        assert si.active_ref() == OWNER
        assert "is asleep" in run("sleep").output
        assert "has not woken" in run("sleep").output

    def test_json_never_shows_the_key(self, run):
        woken = run("wake", OWNER, "--json")
        body = json.loads(woken.output)
        assert body["external_ref"] == OWNER and body["one_session"] is True
        assert "ck_" not in woken.output
        assert json.loads(run("sleep", "--json").output) == {"external_ref": OWNER, "asleep": True}

    def test_a_refusal_fails_and_says_what_to_do(self, run, become):
        run("wake", OWNER)
        become(OTHER_SESSION)
        refused = run("wake", OWNER)
        assert refused.exit_code == 1 and "--take-over" in refused.output
        assert json.loads(run("wake", OWNER, "--json").output)["error_code"] == "identity_awake"
        assert run("wake", OWNER, "--take-over").exit_code == 0

    def test_an_old_server_is_pointed_out(self, run, server):
        server.old = True
        assert "too old" in run("wake", OWNER).output
