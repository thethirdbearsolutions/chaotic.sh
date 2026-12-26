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
        self.delete_fails = 0
        self.during_delete = lambda: None
        self.awake: dict[str, str] = {}  # ref -> session
        self.known: set[str] = set()
        self.meant: dict[str, list[str]] = {}  # ref -> the owners it is a slip for

    def _refused(self, body):
        ref = body["external_ref"]
        if body.get("if_similar") == "refuse" and ref not in self.known and (meant := self.meant.get(ref)):
            similar = [{"external_ref": m, "name": "Search", "asleep": True} for m in meant]
            return httpx.Response(409, json={"detail": {
                "error_code": "similar_owner", "message": f"There is no owner {ref} yet.", "similar": similar}})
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
            if self.delete_fails:
                self.delete_fails -= 1
                return httpx.Response(503, json={"detail": "busy"})
            self.during_delete()
            identity = self.live_keys.pop(key)
            self.awake = {r: s for r, s in self.awake.items() if not identity.endswith(r)}
            return httpx.Response(204)
        if path != "/agents/register" or self.old:
            return super().handler(request)
        body = json.loads(request.content)
        refused = self._refused(body)
        if refused:
            return refused
        response = super().handler(request)
        self.known.add(body["external_ref"])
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
    assert list(server.awake) == ["app:billing"] and len(server.live_keys) == 1


def test_an_owner_it_could_not_let_go_is_tried_again(server):
    si.wake(OWNER)
    server.delete_fails = 2
    assert si.wake("app:billing")["still_awake"] == [OWNER]
    assert si.active_ref() == "app:billing"
    assert si.wake("app:billing")["still_awake"] == [OWNER]
    assert si.sleep() == "app:billing"
    assert server.live_keys == {} and si.active_ref() == REF


def test_one_owner_that_cannot_be_let_go_does_not_keep_the_other_awake(server):
    """Its server may be gone for good."""
    si.wake(OWNER)
    server.delete_fails = 1
    si.wake("app:billing")
    real, stuck = si._let_go, si.SessionIdentityError("Could not put app:search to sleep: gone")

    def let_go(scope):
        if scope["external_ref"] == OWNER:
            raise stuck
        real(scope)

    with pytest.MonkeyPatch.context() as m:
        m.setattr(si, "_let_go", let_go)
        with pytest.raises(si.SessionIdentityError, match="app:search to sleep: gone.*no longer acts as an owner"):
            si.sleep()
    assert si.active_ref() == REF and list(server.awake) == [OWNER]
    assert si.sleep() == OWNER and server.live_keys == {}


def test_a_sleep_killed_halfway_is_finished_by_the_next(server):
    si.wake(OWNER)

    def killed():
        raise KeyboardInterrupt

    server.during_delete = killed
    with pytest.raises(KeyboardInterrupt):
        si.sleep()
    server.during_delete = lambda: None
    assert si.active_ref() == REF
    assert si.sleep() == OWNER and server.live_keys == {}


def test_an_unreadable_choice_leaves_a_way_out(server, home, monkeypatch):  # noqa: F811
    si.wake(OWNER)
    si.owner_path().write_text("not json")
    monkeypatch.setenv(si.MODE_ENV, "off")
    assert si.active_ref() is None
    monkeypatch.setenv(si.MODE_ENV, "auto")
    with pytest.raises(si.SessionIdentityError, match="no longer acts as an owner"):
        si.sleep()
    assert si.active_ref() == REF


def test_a_request_sent_during_sleep_does_not_wake_the_owner_again(server, monkeypatch):
    """`chaotic mcp` polling while `chaotic sleep` runs."""
    si.wake(OWNER)
    registrar, url = si.registrar_settings()
    held = si.session_key(OWNER, registrar, url)
    # A request that chose the owner before sleep, refused after it.
    si.sleep()
    with pytest.raises(si.SessionIdentityError, match="stopped being app:search"):
        si.session_key(OWNER, registrar, url, failed_key=held)
    assert server.live_keys == {} and len(server.registrations) == 1


def test_the_choice_is_forgotten_before_the_key_is_revoked(server):
    si.wake(OWNER)
    seen = []
    server.during_delete = lambda: seen.append(si.current_owner())
    si.sleep()
    assert seen == [None]


def test_another_server_is_refused_not_given_an_owner_too(server, monkeypatch):
    si.wake(OWNER)
    credential, url = si.registrar_settings()
    monkeypatch.setattr(si, "registrar_settings", lambda: (credential, "http://other.test/api"))
    with pytest.raises(APIError, match="is awake as app:search on"):
        _act()
    assert len(server.registrations) == 1
    # Sleeping still finds the key where it is.
    assert si.sleep() == OWNER and server.live_keys == {}


def test_a_choice_that_cannot_be_trusted_is_an_error(server, home):  # noqa: F811
    si.wake(OWNER)
    (home / "sessions").chmod(0o755)
    with pytest.raises(si.SessionIdentityError, match="cannot be read or trusted"):
        si.active_ref()
    si.wake(OWNER)
    assert si.active_ref() == OWNER


def test_a_new_owner_can_be_given_a_name(server):
    assert si.wake(OWNER, name="Finder")["agent_name"] == "Finder"


def test_a_person_registrars_owner_stays_in_the_team_it_woke_in(monkeypatch, auto, configured):  # noqa: F811
    srv = _serve(monkeypatch, OwnerServer())
    srv.me = {"id": "u1", "name": "Ada", "is_agent": False}
    team = ["team-1"]
    monkeypatch.setattr(si._choices, "get_current_team", lambda: team[0])
    monkeypatch.setattr(si._choices, "configured_team", lambda: team[0])
    si.wake(OWNER)
    held = _act()
    team[0] = "team-2"
    assert _act() == held and len(srv.registrations) == 1
    assert si.sleep() == OWNER and srv.live_keys == {}


def test_a_failed_sleep_can_be_tried_again(server, monkeypatch):
    si.wake(OWNER)
    real = server.handler
    down = lambda r: httpx.Response(503, json={"detail": "busy"}) if r.method == "DELETE" else real(r)  # noqa: E731
    monkeypatch.setattr(server, "handler", down)
    with pytest.raises(si.SessionIdentityError, match="Could not put"):
        si.sleep()
    # It stopped acting as the owner, and remembers whose key to revoke.
    assert si.active_ref() == REF and len(server.live_keys) == 1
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

    def test_an_expired_key_does_not_take_it_back(self, server, become):
        server.expires_in = timedelta(seconds=30)
        si.wake(OWNER)
        with pytest.raises(APIError, match="has expired"):
            _act()
        assert len(server.registrations) == 1


class TestCommands:
    """`chaotic wake` and `chaotic sleep` themselves."""

    @pytest.fixture
    def run(self, server, monkeypatch):
        from click.testing import CliRunner

        from cli import owner_life
        from cli.main import cli

        life = {
            "me": {"id": "u1", "name": "Search", "bio": "I look after search."}, "asleep_since": None, "inbox": [], "epics": [], "queue": [],
            "tickets": [], "filed": [], "blockers": [], "documents": [], "unread_parts": {},
        }
        monkeypatch.setattr(owner_life, "read", lambda client, since, name: life)
        monkeypatch.setattr(owner_life, "same_name", lambda client, me: self.namesakes)
        self.namesakes = []
        return lambda *args: CliRunner().invoke(cli, args)

    def test_wake_then_sleep(self, run):
        woken = run("wake", OWNER)
        assert woken.exit_code == 0, woken.output
        assert "You are Search." in woken.output and "I look after search." in woken.output
        assert "chaotic sleep" in woken.output and "too old" not in woken.output
        assert "chaotic await me" in woken.output
        [told] = si.sessions_dir().glob("*.told.json")
        assert json.loads(told.read_text())["inbox"] == {"until": None, "seen": []}  # so whatever comes next is new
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

    def test_a_slip_makes_nobody_and_says_who_is_there(self, run, server):
        """CHT-2765."""
        server.meant = {"search": [OWNER], "odd;": ["a;b", OWNER]}
        refused = run("wake", "search")
        assert refused.exit_code == 1 and not server.known and si.active_ref() == si.REF_PREFIX + SESSION_ID
        assert "Nobody was made. If you meant that one: `chaotic wake app:search`. " in refused.output
        assert "`chaotic wake search --new`" in refused.output
        odd = run("wake", "odd;", "--name", "A b").output
        assert "one of those: `chaotic wake 'a;b'` or `chaotic wake app:search`" in odd
        assert "`chaotic wake 'odd;' --new --name 'A b'`" in odd
        body = json.loads(run("wake", "search", "--json").output)
        assert body["error_code"] == "similar_owner" and body["similar"][0]["external_ref"] == OWNER
        assert run("wake", "search", "--new").exit_code == 0 and server.known == {"search"}
        assert run("wake", "search").exit_code == 0  # there now
        server.live_keys.clear()
        _act()  # renews by itself, and asks nothing
        assert server.registrations[-1]["wake"] == "renew" and "if_similar" not in server.registrations[-1]

    def test_an_old_server_is_pointed_out(self, run, server):
        server.old = True
        assert "too old" in run("wake", OWNER).output

    def test_a_new_owner_is_told_who_has_its_name(self, run):
        self.namesakes = [{"id": "a", "handle": "search.6cbc4de0"}, {"id": "b", "handle": None}]
        first = run("wake", OWNER).output
        assert "too (@search.6cbc4de0), so" in first and "chaotic auth rename" in first
        # Not on every waking: it has had its say.
        assert "chaotic auth rename" not in run("wake", OWNER).output


def test_a_wake_during_a_sleep_waits_and_keeps_its_choice(server):
    """A subagent's (CHT-2384). Before, sleep then removed its choice."""
    import threading

    si.wake(OWNER)
    woken = threading.Thread(target=lambda: si.wake("app:billing"))

    def meanwhile():
        server.during_delete = lambda: None
        woken.start()
        woken.join(0.3)
        assert woken.is_alive()  # waiting for the sleep to finish

    server.during_delete = meanwhile
    assert si.sleep() == OWNER
    woken.join(10)
    assert si.active_ref() == "app:billing" and list(server.awake) == ["app:billing"]


def test_sleep_and_wake_in_two_processes_wait_for_each_other(server):
    import fcntl
    import os

    si.wake(OWNER)
    with si._changing_owner():
        fd = os.open(si.owner_path().with_suffix(".lock"), os.O_RDWR)
        with pytest.raises(BlockingIOError):
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        os.close(fd)


def test_a_sleep_during_the_first_wake_waits_for_it(server, monkeypatch):
    """The choice is not written yet when it starts."""
    import threading

    slept = []
    sleeping = threading.Thread(target=lambda: slept.append(si.sleep()))
    real = si.session_key

    def meanwhile(*args, **kwargs):
        monkeypatch.setattr(si, "session_key", real)
        sleeping.start()
        sleeping.join(0.3)
        assert sleeping.is_alive()
        return real(*args, **kwargs)

    monkeypatch.setattr(si, "session_key", meanwhile)
    si.wake(OWNER)
    sleeping.join(10)
    assert slept == [OWNER] and si.active_ref() != OWNER and not server.awake
