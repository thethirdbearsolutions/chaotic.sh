"""Automatic per-session identity (CHT-1499): `session_identity: auto`.

Runs the real ``cli.client.Client`` and ``cli.session_identity`` against a
fake server (httpx.MockTransport) that keeps the server's rules: one live
key per identity, a registrar may register and read but not write.
"""
from __future__ import annotations

import json
import multiprocessing
import os
import stat
import threading
from datetime import datetime, timedelta, timezone
from itertools import count
from unittest.mock import patch

import httpx
import pytest

from cli import config as cli_config
from cli import session_identity as si
from cli.client import APIError, Client

API = "http://chaotic.test/api"
REGISTRAR_KEY = "ck_registrar"
SESSION_ID = "4f2a9c1e-7777-4abc-9def-000000000001"
REF = si.REF_PREFIX + SESSION_ID
_REAL_GET_CURRENT_TEAM = cli_config.get_current_team
_REAL_GET_CURRENT_PROJECT = cli_config.get_current_project


class FakeServer:
    """Just enough of the server for these tests."""

    def __init__(self, *, me=None, register_status=201, register_detail=None):
        self.me = me or {"id": "reg-1", "name": "Claude Code", "is_agent": True,
                         "kind": "service", "can_register": True}
        self.register_status = register_status
        self.register_detail = register_detail
        self.live_keys: dict[str, str] = {}  # key -> agent id
        self.registrations: list[dict] = []
        self.requests: list[tuple[str, str, str]] = []  # (method, path, bearer)
        self.expires_in = timedelta(days=7)
        self._n = count(1)
        self.lock = threading.Lock()
        self.registrar_keys = {REGISTRAR_KEY}
        self.names: dict[str, str] = {}
        self.sent_headers: list[dict] = []

    # A cloud environment's proxy injecting the registrar key as a network
    # secret (CHT-1906): set to a key to add X-Chaotic-Registrar-Key to
    # every request, which the server reads on /agents/register only.
    proxy_registrar_key: str | None = None

    def presented(self, request: httpx.Request) -> str:
        """The key the server would see. With a proxy (header mode) the
        client's Authorization is dropped, as the real cloud proxy does on
        a host it injects a secret for (CHT-1913); X-Chaotic-Key passes."""
        if self.proxy_registrar_key:
            return request.headers.get(si.KEY_HEADER, "")
        # Local mode: only Authorization counts, so a regression that sent
        # the key header here would fail every local-mode test (review L4).
        return request.headers.get("Authorization", "").removeprefix("Bearer ")

    def handler(self, request: httpx.Request) -> httpx.Response:
        bearer = self.presented(request)
        path = request.url.path.removeprefix("/api")
        assert si.REGISTRAR_KEY_HEADER.lower() not in {h.lower() for h in request.headers}, \
            "the CLI never sends the registrar header itself"
        with self.lock:
            self.requests.append((request.method, path, bearer))
            self.sent_headers.append({k.lower(): v for k, v in request.headers.items()})
        if path == "/agents/register" and self.proxy_registrar_key:
            bearer = self.proxy_registrar_key
        if path == "/auth/me" and bearer in self.registrar_keys:
            return httpx.Response(200, json=self.me)
        if path == "/agents/register":
            assert bearer in self.registrar_keys
            body = json.loads(request.content)
            # Each registrar has its own identity for the ref (another
            # team, in the real server).
            identity = (
                "sess-1" if (bearer, request.url.host) == (REGISTRAR_KEY, "chaotic.test")
                else f"sess-{bearer}" if request.url.host == "chaotic.test"
                else f"sess-{request.url.host}"
            ) + (f"-{body['team_id']}" if body.get("team_id") else "")  # a person's: per team
            if not body["external_ref"].startswith(si.REF_PREFIX):
                identity += f"-{body['external_ref']}"
            with self.lock:
                self.registrations.append(body)
                if self.register_status >= 400:
                    return httpx.Response(self.register_status, json={"detail": self.register_detail})
                # One live key per identity: registering revokes the others.
                self.live_keys = {k: a for k, a in self.live_keys.items() if a != identity}
                key = f"ck_session_{next(self._n)}"
                self.live_keys[key] = identity
            return httpx.Response(201, json={
                "agent": {"id": identity, "name": self._name(identity, body),
                          "kind": "session", "external_ref": body["external_ref"]},
                "created": len(self.registrations) == 1,
                "api_key": key,
                "api_key_id": f"kid-{key}",
                "expires_at": (datetime.now(timezone.utc) + self.expires_in).isoformat(),
            })
        if bearer in self.registrar_keys:
            if request.method == "GET":
                return httpx.Response(200, json={"as": "registrar"})
            return httpx.Response(403, json={"detail": {"error_code": "registrar_cannot_write",
                                                        "message": "This agent is a registrar"}})
        if bearer in self.live_keys:
            return httpx.Response(200, json={"as": self.live_keys[bearer], "key": bearer})
        return httpx.Response(401, json={"detail": "Could not validate credentials"})

    def _name(self, identity, body):
        """The server's rule: `name` renames, `default_name` only names a
        new identity."""
        if body.get("name"):
            self.names[identity] = body["name"]
        else:
            self.names.setdefault(identity, body.get("default_name") or "Claude Code · 00000001")
        return self.names[identity]

    def revoke_all(self):
        self.live_keys.clear()

    def sent_with(self, key):
        return [r for r in self.requests if r[2] == key]


@pytest.fixture
def home(tmp_path, monkeypatch):
    monkeypatch.setattr(cli_config, "GLOBAL_CONFIG_DIR", tmp_path)
    monkeypatch.setattr(cli_config, "_current_profile", None)
    monkeypatch.delenv("CHAOTIC_PROFILE", raising=False)
    monkeypatch.delenv(si.NAME_ENV, raising=False)
    # No repository .chaotic unless a test writes one.
    monkeypatch.setattr(cli_config, "load_local_config", lambda: {})
    return tmp_path


@pytest.fixture
def server(monkeypatch):
    srv = FakeServer()
    real = httpx.Client
    monkeypatch.setattr(httpx, "Client", lambda *a, **kw: real(transport=httpx.MockTransport(srv.handler)))
    return srv


@pytest.fixture
def auto(monkeypatch, home):
    monkeypatch.setenv(si.MODE_ENV, "auto")
    monkeypatch.setenv(si.SESSION_ENV, SESSION_ID)


def _set_profile(monkeypatch, key=REGISTRAR_KEY, url=API, team="team-1"):
    """The profile as both readers see it: the plain CLI path
    (cli.client getters) and session identity (environment, profile)."""
    for env in ("CHAOTIC_API_KEY", "CHAOTIC_TOKEN"):
        monkeypatch.delenv(env, raising=False)
    if key:
        monkeypatch.setenv("CHAOTIC_API_KEY", key)
    monkeypatch.setenv("CHAOTIC_API_URL", url)
    monkeypatch.setattr("cli.client.get_api_url", lambda: url)
    monkeypatch.setattr("cli.client.get_api_key", lambda: key)
    monkeypatch.setattr("cli.client.get_token", lambda: None)
    monkeypatch.setattr("cli.config.get_current_team", lambda: team)


@pytest.fixture
def configured(monkeypatch):
    _set_profile(monkeypatch)


def _cache(url=API, key=REGISTRAR_KEY, team=None):
    """The slot. An agent registrar's leaves the team out; pass `team`
    for a person's."""
    return si.cache_path(REF, url, si.fingerprint(key), team)


class TestOffByDefault:
    def test_without_the_setting_the_configured_key_is_used(self, home, server, configured, monkeypatch):
        monkeypatch.setenv(si.SESSION_ENV, SESSION_ID)
        assert Client()._request("GET", "/issues") == {"as": "registrar"}
        assert server.registrations == []
        assert not (home / "sessions").exists()

    def test_auto_outside_claude_code_changes_nothing(self, home, server, configured, monkeypatch):
        monkeypatch.setenv(si.MODE_ENV, "auto")
        assert Client()._request("GET", "/issues") == {"as": "registrar"}
        assert server.registrations == []

    def test_the_profile_setting_turns_it_on(self, home, server, configured, monkeypatch):
        monkeypatch.setenv(si.SESSION_ENV, SESSION_ID)
        si.set_mode("auto")
        assert json.loads((home / "config.json").read_text())["session_identity"] == "auto"
        assert Client()._request("GET", "/issues")["as"] == "sess-1"
        si.set_mode("off")
        assert "session_identity" not in json.loads((home / "config.json").read_text())

    def test_the_environment_overrides_the_profile(self, home, server, configured, monkeypatch):
        monkeypatch.setenv(si.SESSION_ENV, SESSION_ID)
        si.set_mode("auto")
        monkeypatch.setenv(si.MODE_ENV, "off")
        assert Client()._request("GET", "/issues") == {"as": "registrar"}

    def test_an_invalid_mode_is_refused(self, home, server, configured, monkeypatch):
        monkeypatch.setenv(si.SESSION_ENV, SESSION_ID)
        monkeypatch.setenv(si.MODE_ENV, "yes")
        with pytest.raises(APIError, match="must be 'auto' or 'off'"):
            Client()._request("GET", "/issues")
        with pytest.raises(si.SessionIdentityError):
            si.set_mode("on")


class TestBadModeSetting:
    """PR #661 review I1: a bad CHAOTIC_REGISTRAR_KEY_VIA only matters to
    requests that need it, as before."""

    def test_a_request_without_a_session_still_goes(self, home, server, configured, monkeypatch):
        monkeypatch.setenv(si.VIA_ENV, "proxy")
        assert Client()._request("GET", "/issues") == {"as": "registrar"}
        assert server.sent_headers[-1].get("authorization") == f"Bearer {REGISTRAR_KEY}"

    def test_agent_register_reports_no_traceback(self, home, server, monkeypatch):
        from click.testing import CliRunner
        from cli.main import cli

        monkeypatch.setenv(si.VIA_ENV, "proxy")
        monkeypatch.setattr("cli.main.get_api_key", lambda: None)
        monkeypatch.setattr("cli.main.get_token", lambda: None)
        monkeypatch.setattr("cli.main.client", Client())  # not a mock another test left behind
        result = CliRunner().invoke(cli, ["agent", "register", "--ref", "x", "--json"])
        # An error in --json, not a traceback (has_credential counts a
        # settings error as yes so the request reports it).
        assert result.exit_code == 1 and isinstance(result.exception, SystemExit)
        assert "error" in json.loads(result.output)


class TestAutoMode:
    def test_first_request_registers_and_caches_the_session_key(self, auto, server, configured, home):
        with patch("cli.session_identity._workspace_label", return_value="cht-1499"):
            result = Client()._request("POST", "/issues", {"title": "x"})

        assert result["as"] == "sess-1"
        assert len(server.registrations) == 1
        body = server.registrations[0]
        assert body["external_ref"] == REF
        head, tail = body["default_name"].rsplit(" · ", 1)
        assert head == "Claude Code · cht-1499"
        # A random tail, nothing of the ref (CHT-1869).
        assert len(tail) == 6 and int(tail, 16) >= 0
        assert tail not in REF
        assert "name" not in body  # never renames an existing identity
        assert "team_id" not in body  # an agent registrar registers in its own team
        # The write went with the session key, never with the registrar's.
        assert [r for r in server.sent_with(REGISTRAR_KEY) if r[1] not in ("/auth/me", "/agents/register")] == []

        record = json.loads(_cache().read_text())
        assert record["external_ref"] == REF and record["api_url"] == API
        assert record["api_key"] == result["key"]
        assert REGISTRAR_KEY not in _cache().read_text()
        assert stat.S_IMODE(_cache().stat().st_mode) == 0o600
        assert stat.S_IMODE((home / "sessions").stat().st_mode) == 0o700
        slot = "\n".join((REF, API, si.fingerprint(REGISTRAR_KEY), ""))
        assert _cache().name == f"{__import__('hashlib').sha256(slot.encode()).hexdigest()[:16]}.json"

    def test_local_mode_sends_authorization_not_the_key_header(self, auto, server, configured):
        key = Client()._request("GET", "/issues")["key"]
        last = server.sent_headers[-1]
        assert last.get("authorization") == f"Bearer {key}" and "x-chaotic-key" not in last

    def test_later_requests_and_processes_reuse_the_cache(self, auto, server, configured):
        first = Client()._request("GET", "/issues")["key"]
        second = Client()._request("GET", "/issues")["key"]
        assert first == second
        assert len(server.registrations) == 1

    def test_a_revoked_key_re_registers_once_and_keeps_the_name(self, auto, server, configured):
        old = Client()._request("GET", "/issues")["key"]
        server.revoke_all()

        new = Client()._request("GET", "/issues")["key"]

        assert new != old
        assert len(server.registrations) == 2
        assert "name" not in server.registrations[1]  # only default_name: never a rename
        assert json.loads(_cache().read_text())["api_key"] == new
        # Each registration sends a freshly drawn tail, and only the first
        # names the identity (the server's rule, CHT-1869).
        assert server.names["sess-1"] == server.registrations[0]["default_name"]

    def test_a_second_401_is_an_error_not_a_loop(self, auto, server, configured):
        Client()._request("GET", "/issues")
        original = server.handler

        def always_401(request):
            if request.url.path.endswith(("/auth/me", "/agents/register")):
                return original(request)
            server.requests.append((request.method, request.url.path, "x"))
            return httpx.Response(401, json={"detail": "Could not validate credentials"})

        server.handler = always_401  # the fixture's transport reads it per client
        with pytest.raises(APIError) as refused:
            Client()._request("GET", "/issues")
        assert refused.value.status_code == 401
        assert len(server.registrations) == 2

    def test_an_expiring_key_is_renewed_before_use(self, auto, server, configured):
        server.expires_in = timedelta(seconds=30)  # inside the margin
        Client()._request("GET", "/issues")
        Client()._request("GET", "/issues")
        assert len(server.registrations) == 2

    def test_a_key_already_replaced_by_another_process_is_used_as_is(self, auto, server, configured):
        old = Client()._request("GET", "/issues")["key"]
        # Another process of this session re-registered and saved its key.
        record = json.loads(_cache().read_text())
        server.revoke_all()
        server.live_keys["ck_other_process"] = "sess-1"
        si.write_cache(_cache(), {**record, "api_key": "ck_other_process"})

        assert si.session_key(REF, REGISTRAR_KEY, API, failed_key=old) == "ck_other_process"
        assert len(server.registrations) == 1

    def test_suspended_sends_the_configured_key(self, auto, server, configured):
        with si.suspended():
            assert Client()._request("GET", "/issues") == {"as": "registrar"}
        assert server.registrations == []

    def test_register_agent_is_always_the_registrars_call(self, auto, server, configured):
        Client().register_agent("claude-code:session:manual", name=None)
        assert server.requests[-1] == ("POST", "/agents/register", REGISTRAR_KEY)
        assert server.registrations[-1] == {"external_ref": "claude-code:session:manual"}

    def test_a_person_registers_in_the_current_team(self, auto, server, configured):
        server.me = {"id": "u-1", "name": "Ada", "is_agent": False}
        Client()._request("GET", "/issues")
        assert server.registrations[0]["team_id"] == "team-1"

    def test_a_person_without_a_team_fails_loudly(self, auto, server, monkeypatch):
        server.me = {"id": "u-1", "name": "Ada", "is_agent": False}
        _set_profile(monkeypatch, team=None)
        with pytest.raises(APIError, match="no team is selected"):
            Client()._request("GET", "/issues")
        assert server.registrations == []

    def test_a_person_switching_teams_gets_each_teams_identity(self, auto, server, monkeypatch):
        server.me = {"id": "u-1", "name": "Ada", "is_agent": False}
        _set_profile(monkeypatch, team="team-A")
        a = Client()._request("GET", "/issues")["key"]
        _set_profile(monkeypatch, team="team-B")
        Client()._request("GET", "/issues")
        assert [r["team_id"] for r in server.registrations] == ["team-A", "team-B"]
        assert json.loads(_cache(team="team-A").read_text())["api_key"] == a
        assert json.loads(_cache(team="team-B").read_text())["team_id"] == "team-B"


class TestFailsLoudly:
    def _no_data_request_sent(self, server):
        return [r for r in server.requests if r[1] not in ("/auth/me", "/agents/register")] == []

    def test_a_refused_registration_never_falls_back(self, auto, server, configured):
        server.register_status = 429
        server.register_detail = {"error_code": "registration_rate_limited", "message": "Too many"}
        with pytest.raises(APIError) as refused:
            Client()._request("POST", "/issues", {"title": "x"})
        assert refused.value.status_code == 429
        assert refused.value.detail["error_code"] == "registration_rate_limited"
        assert "Not falling back to the registrar key" in str(refused.value)
        assert self._no_data_request_sent(server)
        assert not _cache().exists()

    def test_a_key_that_is_not_a_registrar_is_named(self, auto, server, configured):
        server.me = {"id": "a-1", "name": "claude-bot", "is_agent": True, "kind": "assistant",
                     "can_register": False}
        with pytest.raises(APIError, match="--registrar"):
            Client()._request("GET", "/issues")
        assert server.registrations == [] and self._no_data_request_sent(server)

    def test_a_session_key_configured_as_registrar_is_refused(self, auto, server, configured):
        server.me = {"id": "s-1", "name": "old session", "is_agent": True, "kind": "session",
                     "registered_by_id": "reg-1", "can_register": False}
        with pytest.raises(APIError, match="not a registrar"):
            Client()._request("GET", "/issues")
        assert server.registrations == []

    def test_a_rejected_registrar_key(self, auto, server, monkeypatch):
        _set_profile(monkeypatch, key="ck_wrong")
        with pytest.raises(APIError, match="configured key was rejected") as refused:
            Client()._request("GET", "/issues")
        assert refused.value.status_code == 401
        assert "revoked or its holder deactivated" in str(refused.value)

    def test_no_registrar_key(self, auto, server, monkeypatch):
        _set_profile(monkeypatch, key=None)
        with pytest.raises(APIError, match="no registrar key"):
            Client()._request("GET", "/issues")

    def test_the_not_a_registrar_hint_names_who_runs_it_and_how(self, auto, server, configured):
        server.me = {"id": "a-1", "name": "claude-bot", "is_agent": True, "can_register": False}
        with pytest.raises(APIError) as refused:
            Client()._request("GET", "/issues")
        message = str(refused.value)
        assert "creator or a team admin" in message
        assert "CHAOTIC_SESSION_IDENTITY=off chaotic agent update 'claude-bot' --registrar" in message

    @pytest.mark.parametrize("session_id", ["has space", "x" * 200, " "])
    def test_an_unusable_session_id(self, auto, server, configured, monkeypatch, session_id):
        monkeypatch.setenv(si.SESSION_ENV, session_id)
        with pytest.raises(APIError, match="not a usable session id"):
            Client()._request("GET", "/issues")
        assert server.requests == []


class TestTheCacheFile:
    def _seed(self, server):
        Client()._request("GET", "/issues")
        assert len(server.registrations) == 1

    def test_a_world_readable_cache_is_not_trusted(self, auto, server, configured):
        self._seed(server)
        os.chmod(_cache(), 0o644)
        Client()._request("GET", "/issues")
        assert len(server.registrations) == 2
        assert stat.S_IMODE(_cache().stat().st_mode) == 0o600

    def test_a_symlinked_cache_is_not_followed(self, auto, server, configured, tmp_path):
        self._seed(server)
        planted = tmp_path / "planted.json"
        planted.write_text(_cache().read_text())
        os.chmod(planted, 0o600)
        _cache().unlink()
        _cache().symlink_to(planted)

        Client()._request("GET", "/issues")

        assert len(server.registrations) == 2
        assert not _cache().is_symlink()
        assert json.loads(planted.read_text())["api_key"] == "ck_session_1"  # untouched

    def test_a_cache_for_another_server_is_not_sent_there(self, auto, server, configured):
        self._seed(server)
        record = json.loads(_cache().read_text())
        si.write_cache(_cache(), {**record, "api_url": "http://elsewhere/api"})
        Client()._request("GET", "/issues")
        assert len(server.registrations) == 2

    def test_a_cache_from_another_registrar_is_not_used(self, auto, server, configured):
        self._seed(server)
        record = json.loads(_cache().read_text())
        si.write_cache(_cache(), {**record, "registrar": si.fingerprint("ck_someone_else")})
        Client()._request("GET", "/issues")
        assert len(server.registrations) == 2

    @pytest.mark.parametrize("content", ["not json", "[]", '{"api_key": ""}'])
    def test_a_garbled_cache_is_replaced(self, auto, server, configured, content):
        _cache().parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        fd = os.open(_cache(), os.O_WRONLY | os.O_CREAT, 0o600)
        os.write(fd, content.encode())
        os.close(fd)
        Client()._request("GET", "/issues")
        assert len(server.registrations) == 1

    def test_a_loose_sessions_directory_is_tightened(self, auto, server, configured, home):
        (home / "sessions").mkdir(mode=0o755)
        os.chmod(home / "sessions", 0o755)
        self._seed(server)
        assert stat.S_IMODE((home / "sessions").stat().st_mode) == 0o700

    def test_a_symlinked_sessions_directory_is_refused(self, auto, server, configured, home, tmp_path_factory):
        elsewhere = tmp_path_factory.mktemp("elsewhere")
        (home / "sessions").symlink_to(elsewhere)
        with pytest.raises(APIError, match="must be a directory"):
            Client()._request("GET", "/issues")

    def test_a_fifo_in_the_slot_does_not_hang(self, auto, server, configured, home):
        (home / "sessions").mkdir(mode=0o700)
        os.mkfifo(_cache(), 0o600)
        assert si.read_cache(_cache()) is None  # returns at once, with no writer
        assert Client()._request("GET", "/issues")["as"] == "sess-1"
        assert stat.S_ISREG(_cache().stat().st_mode)  # replaced by a real cache file

    def test_a_non_regular_file_is_not_read(self, auto, server, configured, home):
        (home / "sessions").mkdir(mode=0o700)
        _cache().mkdir(mode=0o700)
        assert si.read_cache(_cache()) is None

    def test_a_hit_in_an_untrusted_directory_is_not_used(self, auto, server, configured, home):
        self._seed(server)
        os.chmod(home / "sessions", 0o777)
        assert si.read_cache(_cache()) is None
        Client()._request("GET", "/issues")  # tightens the directory, registers again
        assert len(server.registrations) == 2
        assert stat.S_IMODE((home / "sessions").stat().st_mode) == 0o700

    def test_a_hit_through_a_symlinked_directory_is_not_used(self, auto, server, configured, home, tmp_path_factory):
        self._seed(server)
        elsewhere = tmp_path_factory.mktemp("moved")
        (home / "sessions").rename(elsewhere / "sessions")
        (home / "sessions").symlink_to(elsewhere / "sessions")
        assert si.read_cache(_cache()) is None
        with pytest.raises(APIError, match="must be a directory"):
            Client()._request("GET", "/issues")


class TestSlots:
    """One slot per (session, server, registrar, team): switching between
    them in one session must not re-register (which revokes the other's
    key and spends the registrar's hourly cap)."""

    def test_two_registrars_in_one_session_keep_their_own_keys(self, auto, server, monkeypatch):
        _set_profile(monkeypatch, key=REGISTRAR_KEY)
        Client()._request("GET", "/issues")
        server.registrar_keys.add("ck_registrar_two")
        _set_profile(monkeypatch, key="ck_registrar_two")
        assert Client()._request("GET", "/issues")["as"] == "sess-ck_registrar_two"
        first_body, second_body = server.registrations
        # A different registrar's identity gets its own default name,
        # not treated as a renewal of the other registrar's identity.
        assert "default_name" in second_body

        _set_profile(monkeypatch, key=REGISTRAR_KEY)
        Client()._request("GET", "/issues")
        _set_profile(monkeypatch, key="ck_registrar_two")
        Client()._request("GET", "/issues")
        assert len(server.registrations) == 2
        assert _cache(key=REGISTRAR_KEY) != _cache(key="ck_registrar_two")

    def test_two_servers_in_one_session_keep_their_own_keys(self, auto, server, monkeypatch):
        _set_profile(monkeypatch, url=API)
        Client()._request("GET", "/issues")
        _set_profile(monkeypatch, url="http://other.test/api")
        Client()._request("GET", "/issues")
        _set_profile(monkeypatch, url=API)
        Client()._request("GET", "/issues")
        assert len(server.registrations) == 2
        assert json.loads(_cache().read_text())["api_url"] == API
        assert json.loads(_cache(url="http://other.test/api").read_text())["api_url"] == "http://other.test/api"


class TestRepositoryConfig:
    """The registrar key and server come from the profile or the
    environment, never a repository's .chaotic."""

    def test_a_repo_key_is_refused_not_used(self, auto, server, configured, monkeypatch):
        monkeypatch.delenv("CHAOTIC_API_KEY")
        monkeypatch.setattr(cli_config, "load_global_config", lambda: {"api_key": REGISTRAR_KEY})
        monkeypatch.setattr(cli_config, "load_local_config", lambda: {"api_key": "ck_from_repo"})
        with pytest.raises(APIError, match=r"\.chaotic sets its own api_key"):
            Client()._request("GET", "/issues")
        assert server.requests == []

    def test_a_repo_url_is_refused(self, auto, server, configured, monkeypatch):
        monkeypatch.delenv("CHAOTIC_API_URL")
        monkeypatch.setattr(cli_config, "load_local_config", lambda: {"api_url": "http://evil.test/api"})
        with pytest.raises(APIError, match="sets its own api_url"):
            Client()._request("GET", "/issues")
        assert server.requests == []

    def test_the_environment_wins_over_a_repo_value(self, auto, server, configured, monkeypatch):
        monkeypatch.setattr(cli_config, "load_local_config", lambda: {"api_key": "ck_from_repo"})
        assert Client()._request("GET", "/issues")["as"] == "sess-1"

    def test_a_repo_value_equal_to_the_profile_is_fine(self, auto, server, configured, monkeypatch):
        monkeypatch.delenv("CHAOTIC_API_KEY")
        monkeypatch.delenv("CHAOTIC_API_URL")
        profile = {"api_key": REGISTRAR_KEY, "api_url": API}
        monkeypatch.setattr(cli_config, "load_global_config", lambda: dict(profile))
        monkeypatch.setattr(cli_config, "load_local_config", lambda: {**profile, "current_team": "team-1"})
        assert Client()._request("GET", "/issues")["as"] == "sess-1"


class TestConcurrentRegistration:
    """Two processes (or MCP worker threads) of one session starting at
    once must register once: the server revokes an identity's other keys
    on every registration, so a second registration would kill the first
    one's key."""

    def test_threads_register_once(self, auto, server, configured):
        keys = []
        errors = []

        def work():
            try:
                keys.append(Client()._request("GET", "/issues")["key"])
            except Exception as exc:  # pragma: no cover - reported below
                errors.append(exc)

        threads = [threading.Thread(target=work) for _ in range(8)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()
        assert errors == []
        assert len(server.registrations) == 1
        assert len(set(keys)) == 1

    def test_processes_register_once(self, auto, home, tmp_path):
        log = tmp_path / "registrations.log"
        ctx = multiprocessing.get_context("fork")
        start = ctx.Barrier(4)
        results = ctx.Queue()
        procs = [ctx.Process(target=_process_worker, args=(str(home), str(log), start, results)) for _ in range(4)]
        for p in procs:
            p.start()
        for p in procs:
            p.join(30)
        keys = [results.get(timeout=5) for _ in procs]
        assert all(p.exitcode == 0 for p in procs)
        assert len(log.read_text().splitlines()) == 1
        assert len(set(keys)) == 1


def _process_worker(home, log, start, results):
    """One process of the session: registering is slow, so without the
    lock every process would register."""
    import time

    cli_config.GLOBAL_CONFIG_DIR = home
    counter = iter(range(1000))

    cli_config.get_current_team = lambda: "team-1"

    si._whoami = lambda credential, api_url: {"is_agent": True, "can_register": True, "name": "R"}

    def slow_register(ref, credential, api_url, team_id, me, wake, name):
        with open(log, "a") as f:
            f.write(f"{os.getpid()}\n")
        time.sleep(0.3)
        return {"external_ref": ref, "api_url": api_url, "registrar": si.fingerprint(credential), "team_id": team_id,
                "api_key": f"ck_{os.getpid()}_{next(counter)}", "expires_at": None}

    si._register = slow_register
    start.wait()
    results.put(si.session_key(REF, REGISTRAR_KEY, API))


class TestMcpStartupNotice:
    def test_quiet_when_off_or_in_a_session(self, home, monkeypatch):
        assert si.missing_session_notice() is None
        monkeypatch.setenv(si.MODE_ENV, "auto")
        monkeypatch.setenv(si.SESSION_ENV, SESSION_ID)
        assert si.missing_session_notice() is None

    def test_warns_when_auto_has_no_session_id(self, home, monkeypatch):
        monkeypatch.setenv(si.MODE_ENV, "auto")
        assert "CLAUDE_CODE_SESSION_ID is not set" in si.missing_session_notice()

    def test_reports_an_invalid_mode(self, home, monkeypatch):
        monkeypatch.setenv(si.MODE_ENV, "sometimes")
        assert "must be 'auto' or 'off'" in si.missing_session_notice()

    def test_mcp_command_prints_it_on_stderr(self, home, monkeypatch, capsys):
        import click

        from cli.commands import mcp_cmd

        monkeypatch.setenv(si.MODE_ENV, "auto")
        group = click.Group()
        mcp_cmd.register(group)
        with patch("cli.mcp_server.serve") as serve:
            group.commands["mcp"].callback()
        serve.assert_called_once()
        captured = capsys.readouterr()
        assert "CLAUDE_CODE_SESSION_ID is not set" in captured.err and captured.out == ""


class TestCacheErrors:
    def test_an_unwritable_cache_is_a_clean_error(self, auto, server, configured, home):
        (home / "sessions").mkdir(mode=0o700)
        lock = _cache().with_suffix(".lock")
        lock.symlink_to(home / "elsewhere")
        with pytest.raises(APIError, match="cannot use the key cache"):
            Client()._request("GET", "/issues")
        assert server.registrations == []


class TestTeamSwitches:
    """An agent registrar registers in its own team whatever the local
    current team says, so switching it (`team use`, another directory's
    .chaotic) must not register again: that would revoke the other
    slot's key and spend the registrar's hourly cap (review R1)."""

    def test_an_agent_registrar_ignores_the_local_team(self, auto, server, monkeypatch):
        keys = []
        for team in ("team-1", "team-2", None, "team-1", "team-2"):
            _set_profile(monkeypatch, team=team)
            keys.append(Client()._request("GET", "/issues")["key"])
        assert len(server.registrations) == 1
        assert len(set(keys)) == 1
        assert len(server.live_keys) == 1
        assert "team_id" not in server.registrations[0]

    def test_a_person_registrar_alternating_teams_registers_once_per_team(self, auto, server, monkeypatch):
        server.me = {"id": "u-1", "name": "Ada", "is_agent": False}
        for team in ("team-A", "team-B", "team-A", "team-B"):
            _set_profile(monkeypatch, team=team)
            Client()._request("GET", "/issues")
        assert [r["team_id"] for r in server.registrations] == ["team-A", "team-B"]


class TestRenamesSurvive:
    """A new slot for the same identity (a person's fresh login, a
    rotated registrar key) must not undo a rename (review R2)."""

    def test_a_rename_survives_a_new_slot(self, auto, server, configured, monkeypatch):
        Client()._request("GET", "/issues")
        server.names["sess-1"] = "Renamed by hand"
        # Rotated registrar key: same registrar agent, new fingerprint.
        server.registrar_keys.add("ck_rotated")
        original = server.handler

        def same_registrar(request):
            if request.headers.get("Authorization") == "Bearer ck_rotated":
                request.headers["Authorization"] = f"Bearer {REGISTRAR_KEY}"
            return original(request)

        server.handler = same_registrar
        _set_profile(monkeypatch, key="ck_rotated")
        Client()._request("GET", "/issues")
        assert len(server.registrations) == 2
        assert server.names["sess-1"] == "Renamed by hand"
        assert all("name" not in body for body in server.registrations)


class TestChosenName:
    """CHAOTIC_SESSION_NAME names a new identity, and only a new one (CHT-1918)."""

    def test_it_goes_as_the_default_name(self, auto, server, configured, monkeypatch):
        monkeypatch.setenv(si.NAME_ENV, "  Piper ")
        Client()._request("GET", "/issues")
        assert server.registrations[0]["default_name"] == "Piper"
        assert "name" not in server.registrations[0]  # never a rename
        assert server.names["sess-1"] == "Piper"

    def test_a_later_registration_keeps_the_first_name(self, auto, server, configured, monkeypatch):
        monkeypatch.setenv(si.NAME_ENV, "Piper")
        Client()._request("GET", "/issues")
        server.revoke_all()
        monkeypatch.setenv(si.NAME_ENV, "Rival")
        Client()._request("GET", "/issues")
        assert len(server.registrations) == 2
        assert server.names["sess-1"] == "Piper"

    def test_blank_is_unset(self, auto, server, configured, monkeypatch):
        monkeypatch.setenv(si.NAME_ENV, "   ")
        with patch("cli.session_identity._workspace_label", return_value="b"):
            Client()._request("GET", "/issues")
        assert server.registrations[0]["default_name"].startswith("Claude Code · b · ")

    def test_too_long_fails_loudly(self, auto, server, configured, monkeypatch):
        monkeypatch.setenv(si.NAME_ENV, "x" * (si.NAME_MAX + 1))
        with pytest.raises(APIError, match=si.NAME_ENV):
            Client()._request("GET", "/issues")
        assert server.registrations == []

    def test_a_refused_name_says_where_it_came_from(self, auto, server, configured, monkeypatch):
        monkeypatch.setenv(si.NAME_ENV, "Ethan")
        original = server.handler

        def refuse_the_name(request):
            if request.url.path == "/api/agents/register":
                return httpx.Response(422, json={"detail": {
                    "error_code": "name_matches_member", "message": "'Ethan' is the name of a person"}})
            return original(request)

        server.handler = refuse_the_name
        with pytest.raises(APIError, match=f"comes from {si.NAME_ENV}"):
            Client()._request("GET", "/issues")

    def test_header_mode_sends_it_too(self, proxied, monkeypatch):
        monkeypatch.setenv(si.NAME_ENV, "Piper")
        Client()._request("GET", "/issues")
        assert proxied.registrations == [{"external_ref": REF, "default_name": "Piper"}]


class TestRepositoryUrlNormalised:
    """The .chaotic check compares what values mean (review R3)."""

    def test_the_default_url_spelled_out_is_not_a_conflict(self, auto, server, configured, monkeypatch):
        monkeypatch.delenv("CHAOTIC_API_URL")
        monkeypatch.setattr(cli_config, "load_global_config", lambda: {})
        monkeypatch.setattr(
            cli_config, "load_local_config",
            lambda: {"api_url": f"http://localhost:{cli_config.DEFAULT_PORT}/api/"},
        )
        assert si.registrar_settings()[1] == f"http://localhost:{cli_config.DEFAULT_PORT}/api"

    def test_a_trailing_slash_is_the_same_server(self, auto, server, configured, monkeypatch):
        monkeypatch.delenv("CHAOTIC_API_URL")
        monkeypatch.setattr(cli_config, "load_global_config", lambda: {"api_url": API + "/"})
        monkeypatch.setattr(cli_config, "load_local_config", lambda: {"api_url": API})
        assert si.registrar_settings()[1] == API


class TestMcpDefaultTeam:
    """`chaotic mcp` from env vars alone has no current team; it uses the
    key's only team (CHT-1687). The teams are listed with the registrar
    key, before any session key exists, and the session identity is
    registered in that team."""

    @pytest.fixture
    def teams_server(self, server, monkeypatch):
        _set_profile(monkeypatch, team=None)
        # The real getter: no repository .chaotic, an empty profile, then
        # the process default.
        monkeypatch.setattr("cli.config.get_current_team", _REAL_GET_CURRENT_TEAM)
        import cli.main as m
        monkeypatch.setattr(m, "get_current_team", _REAL_GET_CURRENT_TEAM)
        monkeypatch.setattr(m, "client", Client())
        base = server.handler
        server.teams = [{"id": "team-only", "name": "Demo", "key": "DEMO"}]
        server.teams_status = 200
        server.refused = []

        def handler(request):
            bearer = request.headers.get("Authorization", "").removeprefix("Bearer ")
            if request.url.path == "/api/teams" and bearer in server.registrar_keys:
                server.requests.append((request.method, "/teams", bearer))
                if server.teams_status != 200:
                    return httpx.Response(server.teams_status, json={"detail": "unavailable"})
                return httpx.Response(200, json=server.teams)
            if request.url.path == "/api/agents/register":
                team = json.loads(request.content).get("team_id")
                if team and team not in {t["id"] for t in server.teams}:
                    # The server's rule: a person registers only in a team
                    # they are a member of.
                    server.requests.append((request.method, "/agents/register", bearer))
                    server.refused.append(team)
                    return httpx.Response(403, json={"detail": "Not a member of this team"})
            return base(request)

        server.handler = handler
        return server

    async def test_a_person_registrar_registers_in_the_keys_only_team(self, auto, teams_server):
        from cli.mcp_backend import RestBackend
        teams_server.me = {"id": "u-1", "name": "Ada", "is_agent": False}
        assert await RestBackend().resolve_team(None) == "team-only"
        assert teams_server.requests[0] == ("GET", "/teams", REGISTRAR_KEY)
        assert teams_server.registrations == []
        Client()._request("GET", "/issues")
        assert teams_server.registrations[0]["team_id"] == "team-only"

    async def test_a_person_registrar_whose_first_call_needs_no_team(self, auto, teams_server):
        """issue_view, issue_comment, inbox_*, ritual_*, sprint_* never
        resolve a team before their first request; the session key must
        still register in the only team (review M1)."""
        from cli.mcp_backend import RestBackend
        teams_server.me = {"id": "u-1", "name": "Ada", "is_agent": False}
        assert (await RestBackend().get_issue("DEMO-1"))["as"] == "sess-1-team-only"
        assert teams_server.registrations[0]["team_id"] == "team-only"
        # Known from then on: no more /auth/me or /teams, one registration.
        before = len(teams_server.requests)
        await RestBackend().get_issue("DEMO-2")
        assert [r[1] for r in teams_server.requests[before:]] == ["/issues/identifier/DEMO-2"]
        assert await RestBackend().resolve_team(None) == "team-only"
        assert len(teams_server.registrations) == 1

    def test_a_person_registrar_in_several_teams_is_told_to_choose(self, auto, teams_server):
        teams_server.me = {"id": "u-1", "name": "Ada", "is_agent": False}
        teams_server.teams.append({"id": "team-2", "name": "Beta", "key": "BET"})
        with pytest.raises(APIError, match=r"several teams \(Demo \(DEMO\), Beta \(BET\)\)"):
            Client()._request("GET", "/issues")
        assert teams_server.registrations == []

    @pytest.mark.parametrize("signed_in_with", ["key", "login"])
    @pytest.mark.parametrize("first", ["request", "default team", "wake"])
    def test_a_person_registrar_registers_in_the_team_of_chaotic_project(
        self, auto, teams_server, monkeypatch, first, signed_in_with,
    ):
        """CHT-2214, with a team that will not list its projects."""
        import cli.main as m
        if signed_in_with == "login":
            monkeypatch.setattr(cli_config, "load_global_config", lambda: {"token": REGISTRAR_KEY})
            monkeypatch.setattr(cli_config, "load_local_config", lambda: {})
            monkeypatch.setattr(cli_config, "get_api_key", lambda: None)
            monkeypatch.setattr(cli_config, "get_token", lambda: REGISTRAR_KEY)
        teams_server.me = {"id": "u-1", "name": "Ada", "is_agent": False}
        teams_server.teams += [{"id": "team-2", "name": "Beta", "key": "BET"}, {"id": "team-3", "name": "C", "key": "C"}]
        monkeypatch.setenv(cli_config.PROJECT_ENV, "APP")
        base = teams_server.handler

        def handler(request):
            path = request.url.path
            if path == "/api/teams/team-3/projects":
                return httpx.Response(403, json={"detail": "Not authorized to access this team"})
            if path.startswith("/api/teams/") and path.endswith("/projects"):
                rows = {
                    "team-2": [{"id": "p-1", "key": "APP", "name": "App"}],
                    "team-only": [{"id": "p-0", "key": "DEMO", "name": "Demo"}],
                }[path.split("/")[3]]
                return httpx.Response(200, json=rows)
            return base(request)

        teams_server.handler = handler
        if first == "wake":
            si.wake("app:search")
        elif first == "default team":
            assert m.default_team() == "team-2"
        Client()._request("GET", "/issues")
        assert {r["team_id"] for r in teams_server.registrations} == {"team-2"}
        assert m.get_current_project() == "p-1"
        if first == "request":
            # Another project, in a new process: not the remembered team.
            for memo in (cli_config._process_teams, cli_config._env_projects, cli_config._env_project_teams):
                memo.clear()
            monkeypatch.setenv(cli_config.PROJECT_ENV, "DEMO")
            Client()._request("GET", "/issues")
            assert teams_server.registrations[-1]["team_id"] == "team-only"

    def test_a_person_registrar_registers_in_the_team_chaotic_team_names(self, auto, teams_server, monkeypatch):
        """CHT-1950: CHAOTIC_TEAM is a configured team, not a lookup
        default, so a person registrar in several teams registers there."""
        import cli.main as m

        teams_server.me = {"id": "u-1", "name": "Ada", "is_agent": False}
        teams_server.teams.append({"id": "team-2", "name": "Beta", "key": "BET"})
        monkeypatch.setenv(cli_config.TEAM_ENV, "bet")
        # No require_team first (issue view, MCP issue_view): the getter
        # resolves the variable itself (review I2).
        assert m.get_current_team is _REAL_GET_CURRENT_TEAM
        Client()._request("GET", "/issues/identifier/BET-1")
        assert teams_server.registrations[0]["team_id"] == "team-2"
        assert cli_config.get_current_team() == "team-2"

    async def test_an_mcp_first_call_that_needs_no_team_uses_chaotic_team(self, auto, teams_server, monkeypatch):
        from cli.mcp_backend import RestBackend

        teams_server.me = {"id": "u-1", "name": "Ada", "is_agent": False}
        teams_server.teams.append({"id": "team-2", "name": "Beta", "key": "BET"})
        monkeypatch.setenv(cli_config.TEAM_ENV, "BET")
        assert (await RestBackend().get_issue("BET-1"))["as"] == "sess-1-team-2"

    def test_the_plain_cli_registers_in_the_only_team_without_adopting_it(self, auto, teams_server):
        teams_server.me = {"id": "u-1", "name": "Ada", "is_agent": False}
        Client()._request("GET", "/issues")
        assert teams_server.registrations[0]["team_id"] == "team-only"
        assert cli_config.get_current_team() is None

    async def test_one_teams_lookup_per_process_shared_with_the_mcp_default(self, auto, teams_server):
        """CHT-1691 N2: session identity listed the registrar's teams for
        the first call; the MCP default team then uses that answer."""
        from cli.mcp_backend import RestBackend
        teams_server.me = {"id": "u-1", "name": "Ada", "is_agent": False}
        await RestBackend().get_issue("DEMO-1")
        assert await RestBackend().resolve_team(None) == "team-only"
        assert [r for r in teams_server.requests if r[1] == "/teams"] == [("GET", "/teams", REGISTRAR_KEY)]

    async def test_the_mcp_default_is_seen_by_session_identity_without_a_second_lookup(self, auto, teams_server):
        from cli.mcp_backend import RestBackend
        teams_server.me = {"id": "u-1", "name": "Ada", "is_agent": False}
        assert await RestBackend().resolve_team(None) == "team-only"
        await RestBackend().get_issue("DEMO-1")
        assert [r[1] for r in teams_server.requests].count("/teams") == 1

    def _new_process(self):
        """What a fresh `chaotic` process starts with: no in-memory team."""
        cli_config._only_teams.clear()
        cli_config._process_teams.clear()

    def test_a_later_cli_process_finds_the_session_key_without_asking_again(self, auto, teams_server):
        """CHT-1691 N1: the team a person registrar with no current team
        registered in is remembered for the session, so the next process
        goes straight to the cached key."""
        teams_server.me = {"id": "u-1", "name": "Ada", "is_agent": False}
        Client()._request("GET", "/issues")
        self._new_process()
        before = len(teams_server.requests)

        assert Client()._request("GET", "/issues")["as"] == "sess-1-team-only"
        assert [r[1] for r in teams_server.requests[before:]] == ["/issues"]
        assert len(teams_server.registrations) == 1
        assert cli_config.get_current_team() is None  # remembered, not adopted
        hint = si.team_hint_path(REF, API, si.fingerprint(REGISTRAR_KEY))
        assert stat.S_IMODE(os.stat(hint).st_mode) == 0o600

    def test_the_remembered_team_is_asked_again_after_a_refused_key(self, auto, teams_server):
        """The person may have left that team: a 401 re-resolves it."""
        teams_server.me = {"id": "u-1", "name": "Ada", "is_agent": False}
        Client()._request("GET", "/issues")
        self._new_process()
        teams_server.teams[:] = [{"id": "team-new", "name": "New", "key": "NEW"}]
        teams_server.revoke_all()
        before = len(teams_server.requests)

        assert Client()._request("GET", "/issues")["as"] == "sess-1-team-new"
        assert "/teams" in [r[1] for r in teams_server.requests[before:]]
        assert teams_server.registrations[-1]["team_id"] == "team-new"
        # And the new team is what later processes use.
        self._new_process()
        before = len(teams_server.requests)
        assert Client()._request("GET", "/issues")["as"] == "sess-1-team-new"
        assert [r[1] for r in teams_server.requests[before:]] == ["/issues"]

    def _moved_to_a_new_team(self, server):
        server.teams[:] = [{"id": "team-new", "name": "New", "key": "NEW"}]

    def test_a_stale_hint_with_no_usable_key_looks_the_team_up(self, auto, teams_server):
        """Review M1: the session's key in the remembered team expired (its
        slot is gone); nothing was refused, so the hint must not choose the
        team to register in."""
        teams_server.me = {"id": "u-1", "name": "Ada", "is_agent": False}
        Client()._request("GET", "/issues")
        self._new_process()
        self._moved_to_a_new_team(teams_server)
        fp = si.fingerprint(REGISTRAR_KEY)
        si.cache_path(REF, API, fp, "team-only").unlink()

        assert Client()._request("GET", "/issues")["as"] == "sess-1-team-new"
        assert [r["team_id"] for r in teams_server.registrations] == ["team-only", "team-new"]
        assert teams_server.refused == []
        assert si._hinted_team(REF, API, fp) == "team-new"

    def test_an_expired_key_in_the_remembered_team_looks_the_team_up(self, auto, teams_server):
        teams_server.me = {"id": "u-1", "name": "Ada", "is_agent": False}
        teams_server.expires_in = timedelta(seconds=1)  # inside EXPIRY_MARGIN: never usable
        Client()._request("GET", "/issues")
        self._new_process()
        self._moved_to_a_new_team(teams_server)

        assert Client()._request("GET", "/issues")["as"] == "sess-1-team-new"
        assert teams_server.refused == []

    def test_a_refused_key_in_the_same_process_lists_the_teams_again(self, auto, teams_server):
        """Review M2: within one process (a long-running `chaotic mcp`), the
        lookup memo is forgotten after a 401 too, not only the hint."""
        teams_server.me = {"id": "u-1", "name": "Ada", "is_agent": False}
        Client()._request("GET", "/issues")
        self._moved_to_a_new_team(teams_server)
        teams_server.revoke_all()
        before = len(teams_server.requests)

        assert Client()._request("GET", "/issues")["as"] == "sess-1-team-new"
        assert "/teams" in [r[1] for r in teams_server.requests[before:]]
        assert teams_server.refused == []
        assert teams_server.registrations[-1]["team_id"] == "team-new"
        assert cli_config.known_only_team(API, REGISTRAR_KEY) == "team-new"

    async def test_a_refused_key_under_the_mcp_default_team_lists_the_teams_again(self, auto, teams_server):
        """Review M2 in `chaotic mcp` itself: the default team the server
        took (the key's only team) goes with the memo after a 401."""
        from cli.mcp_backend import RestBackend
        teams_server.me = {"id": "u-1", "name": "Ada", "is_agent": False}
        assert await RestBackend().resolve_team(None) == "team-only"
        await RestBackend().get_issue("DEMO-1")
        self._moved_to_a_new_team(teams_server)
        teams_server.revoke_all()

        assert (await RestBackend().get_issue("DEMO-2"))["as"] == "sess-1-team-new"
        assert teams_server.refused == []
        assert await RestBackend().resolve_team(None) == "team-new"

    async def test_a_team_chosen_with_team_use_is_kept_even_when_it_is_the_mcp_default(
            self, auto, teams_server, monkeypatch):
        """Re-review L1: `chaotic mcp` defaulted to T, then the person ran
        `chaotic team use T` and later joined U. After a 401 the chosen
        team still wins; nothing asks which team to use."""
        from cli.mcp_backend import RestBackend
        teams_server.me = {"id": "u-1", "name": "Ada", "is_agent": False}
        assert await RestBackend().resolve_team(None) == "team-only"
        await RestBackend().get_issue("DEMO-1")
        monkeypatch.setattr(cli_config, "load_config", lambda: {"current_team": "team-only"})
        teams_server.teams.append({"id": "team-2", "name": "Beta", "key": "BET"})
        teams_server.revoke_all()
        before = len(teams_server.requests)

        assert (await RestBackend().get_issue("DEMO-2"))["as"] == "sess-1-team-only"
        assert "/teams" not in [r[1] for r in teams_server.requests[before:]]
        assert teams_server.registrations[-1]["team_id"] == "team-only"

    @pytest.mark.parametrize("status", [429, 500, 503])
    def test_a_transient_registration_failure_keeps_the_team(self, auto, teams_server, status):
        """Re-review N1: only a definitive refusal says the team is wrong."""
        teams_server.me = {"id": "u-1", "name": "Ada", "is_agent": False}
        fp = si.fingerprint(REGISTRAR_KEY)
        Client()._request("GET", "/issues")
        si.cache_path(REF, API, fp, "team-only").unlink()
        teams_server.register_status = status

        with pytest.raises(si.SessionIdentityError):
            si.session_key(REF, REGISTRAR_KEY, API)
        assert si._hinted_team(REF, API, fp) == "team-only"
        assert cli_config.known_only_team(API, REGISTRAR_KEY) == "team-only"

    def test_a_refused_registration_forgets_the_team(self, auto, teams_server):
        """The registration in a looked-up team is refused (the person was
        removed between the list and the registration): neither the hint
        nor the memo keeps it."""
        teams_server.me = {"id": "u-1", "name": "Ada", "is_agent": False}
        fp = si.fingerprint(REGISTRAR_KEY)
        Client()._request("GET", "/issues")
        teams_server.teams[:] = []  # removed from every team; the memo still says team-only
        si.cache_path(REF, API, fp, "team-only").unlink()  # and its key is gone

        with pytest.raises(si.SessionIdentityError):
            si.session_key(REF, REGISTRAR_KEY, API)
        assert teams_server.refused == ["team-only"]
        assert not si.team_hint_path(REF, API, fp).exists()
        assert cli_config.known_only_team(API, REGISTRAR_KEY) is None

    async def test_the_hint_is_written_when_the_mcp_default_found_the_team(self, auto, teams_server):
        """Review L1: the MCP server's first call was team-scoped, so the
        team came from the shared memo, not session identity's lookup."""
        from cli.mcp_backend import RestBackend
        teams_server.me = {"id": "u-1", "name": "Ada", "is_agent": False}
        assert await RestBackend().resolve_team(None) == "team-only"
        await RestBackend().get_issue("DEMO-1")
        self._new_process()
        before = len(teams_server.requests)

        Client()._request("GET", "/issues")
        assert [r[1] for r in teams_server.requests[before:]] == ["/issues"]

    def test_a_failed_teams_lookup_is_not_remembered(self, auto, teams_server):
        teams_server.me = {"id": "u-1", "name": "Ada", "is_agent": False}
        teams_server.teams_status = 503
        with pytest.raises(APIError):
            Client()._request("GET", "/issues")
        assert cli_config.known_only_team(API, REGISTRAR_KEY) is None

        teams_server.teams_status = 200
        assert Client()._request("GET", "/issues")["as"] == "sess-1-team-only"
        assert [r[1] for r in teams_server.requests].count("/teams") == 2

    def test_a_hint_for_another_slot_is_ignored(self, auto, teams_server):
        teams_server.me = {"id": "u-1", "name": "Ada", "is_agent": False}
        fp = si.fingerprint(REGISTRAR_KEY)
        si._ensure_dir()
        si.write_cache(si.team_hint_path(REF, API, fp),
                       {"external_ref": "other", "api_url": API, "registrar": fp, "team_id": "team-x"})
        Client()._request("GET", "/issues")
        assert teams_server.registrations[0]["team_id"] == "team-only"

    async def test_an_agent_registrar(self, auto, teams_server):
        from cli.mcp_backend import RestBackend
        assert await RestBackend().resolve_team(None) == "team-only"
        assert teams_server.requests[0] == ("GET", "/teams", REGISTRAR_KEY)
        assert Client()._request("GET", "/issues")["as"] == "sess-1"
        assert "team_id" not in teams_server.registrations[0]



@pytest.fixture
def proxied(monkeypatch, home, server):
    """Header mode in a cloud environment: no key configured here, the
    proxy supplies the registrar's (CHT-1906)."""
    monkeypatch.setenv(si.MODE_ENV, "auto")
    monkeypatch.setenv(si.SESSION_ENV, SESSION_ID)
    monkeypatch.setenv(si.VIA_ENV, "header")
    _set_profile(monkeypatch, key=None)
    server.proxy_registrar_key = REGISTRAR_KEY
    return server


def _header_cache(url=API):
    return si.cache_path(REF, url, si.HEADER_FP, None)


class TestRegistrarKeyViaHeader:
    def test_registers_without_a_local_key_and_writes_as_the_session(self, proxied, home):
        result = Client()._request("POST", "/issues", {"title": "x"})

        assert result["as"] == "sess-1"
        assert proxied.registrations == [{"external_ref": REF}]  # the server names it after the registrar
        register = [r for r in proxied.requests if r[1] == "/agents/register"]
        assert register == [("POST", "/agents/register", "")]  # no Authorization: the proxy's header is it
        assert not [r for r in proxied.requests if r[1] == "/auth/me"]
        writes = [r for r in proxied.requests if r[1] == "/issues"]
        assert writes == [("POST", "/issues", result["key"])]
        # The session key went in X-Chaotic-Key, with no Authorization for
        # the proxy to drop (CHT-1913).
        assert proxied.sent_headers and all("authorization" not in h for h in proxied.sent_headers)
        assert proxied.sent_headers[-1].get("x-chaotic-key") == result["key"]
        record = json.loads(_header_cache().read_text())
        assert record["api_key"] == result["key"] and record["registrar"] == si.HEADER_FP
        assert stat.S_IMODE(_header_cache().stat().st_mode) == 0o600

    def test_later_requests_reuse_the_cache_and_a_401_re_registers(self, proxied):
        first = Client()._request("GET", "/issues")["key"]
        assert Client()._request("GET", "/issues")["key"] == first
        assert len(proxied.registrations) == 1
        proxied.revoke_all()
        assert Client()._request("GET", "/issues")["key"] != first
        assert len(proxied.registrations) == 2

    def test_a_locally_configured_key_is_not_the_registrar(self, proxied, monkeypatch):
        """In header mode a key configured here is not used for the
        session: register still goes without Authorization."""
        _set_profile(monkeypatch, key="ck_someone_else")
        assert Client()._request("GET", "/issues")["as"] == "sess-1"
        assert [r for r in proxied.requests if r[1] == "/agents/register"][0][2] == ""
        assert proxied.sent_with("ck_someone_else") == []

    def test_no_injected_header_fails_loudly_and_names_the_fix(self, proxied):
        proxied.proxy_registrar_key = None
        proxied.registrar_keys.add("")  # the fake's register asserts a registrar; let it reach the 401
        proxied.register_status, proxied.register_detail = 401, "Not authenticated"
        with pytest.raises(APIError, match="X-Chaotic-Registrar-Key") as refused:
            Client()._request("GET", "/issues")
        assert refused.value.status_code == 401
        assert si.NO_FALLBACK in str(refused.value)

    def test_has_credential_needs_no_local_key(self, proxied, monkeypatch):
        from cli import main

        monkeypatch.setattr(main, "get_api_key", lambda: None)
        monkeypatch.setattr(main, "get_token", lambda: None)
        assert main.has_credential()
        monkeypatch.delenv(si.SESSION_ENV)
        assert not main.has_credential()  # outside a session there is nothing to send
        monkeypatch.setenv(si.SESSION_ENV, SESSION_ID)
        monkeypatch.setenv(si.VIA_ENV, "local")
        assert not main.has_credential()

    def test_the_profile_setting_and_an_invalid_value(self, home, monkeypatch):
        monkeypatch.delenv(si.VIA_ENV, raising=False)
        assert si.registrar_key_via() == "local"
        si.set_registrar_key_via("header")
        assert json.loads((home / "config.json").read_text())["registrar_key_via"] == "header"
        assert si.registrar_key_via() == "header"
        monkeypatch.setenv(si.VIA_ENV, "local")
        assert si.registrar_key_via() == "local"  # the environment wins
        si.set_registrar_key_via("local")
        assert "registrar_key_via" not in json.loads((home / "config.json").read_text())
        monkeypatch.setenv(si.VIA_ENV, "proxy")
        with pytest.raises(si.SessionIdentityError, match="'local' or 'header'"):
            si.registrar_key_via()
        with pytest.raises(si.SessionIdentityError):
            si.set_registrar_key_via("proxy")

    def test_a_repository_chaotic_with_its_own_key_is_not_an_error(self, proxied, monkeypatch):
        """The local key check guards a registrar key that would be
        ignored; in header mode no local key is the registrar anyway."""
        monkeypatch.setattr(cli_config, "load_local_config", lambda: {"api_key": "ck_repo"})
        assert Client()._request("GET", "/issues")["as"] == "sess-1"

    def test_session_identity_off_sends_the_configured_key_as_the_key_header(self, proxied, monkeypatch):
        """CHT-1916: with no session, a configured API key still goes in
        X-Chaotic-Key, since the proxy drops Authorization on every request."""
        monkeypatch.setenv(si.MODE_ENV, "off")
        _set_profile(monkeypatch, key=REGISTRAR_KEY)
        assert Client()._request("GET", "/issues") == {"as": "registrar"}
        assert proxied.registrations == []
        last = proxied.sent_headers[-1]
        assert last.get("x-chaotic-key") == REGISTRAR_KEY and "authorization" not in last

    def test_agent_register_sends_a_configured_key_as_the_key_header(self, proxied, monkeypatch):
        """CHT-1916: `agent register` (the configured credential's own call)
        no longer sends Authorization in header mode. The proxy's header is
        what authenticates it (PR #661 review): a distinct profile key is
        sent but not the registrar."""
        _set_profile(monkeypatch, key="ck_profile_person")
        Client().register_agent("ref-x", name="Named")
        register = proxied.sent_headers[-1]
        assert register.get("x-chaotic-key") == "ck_profile_person" and "authorization" not in register

    def test_a_login_token_stays_in_authorization(self, proxied, monkeypatch):
        """X-Chaotic-Key takes API keys only, so a token is not moved there."""
        monkeypatch.setenv(si.MODE_ENV, "off")
        _set_profile(monkeypatch, key=None)
        monkeypatch.setattr("cli.client.get_token", lambda: "jwt-token")
        with pytest.raises(APIError):
            Client()._request("GET", "/issues")  # the fake proxy drops it: 401
        last = proxied.sent_headers[-1]
        assert last.get("authorization") == "Bearer jwt-token" and "x-chaotic-key" not in last

    def test_local_mode_with_session_identity_off_is_unchanged(self, home, server, configured):
        Client()._request("GET", "/issues")
        last = server.sent_headers[-1]
        assert last.get("authorization") == f"Bearer {REGISTRAR_KEY}" and "x-chaotic-key" not in last

    def _agent_register(self, monkeypatch, *args):
        from click.testing import CliRunner
        from cli.main import cli

        monkeypatch.setattr("cli.main.get_api_key", lambda: None)
        monkeypatch.setattr("cli.main.get_token", lambda: None)
        monkeypatch.setattr("cli.main.client", Client())
        monkeypatch.setattr("cli.commands.agent._client", lambda: Client(), raising=False)
        return CliRunner().invoke(cli, ["agent", "register", *args, "--json"])

    def test_agent_register_with_no_local_key_registers_through_the_proxy(self, proxied, monkeypatch):
        """CHT-1919: no /auth/me (nothing here can answer it as the
        registrar) and no auto-registration of this session first: one
        register call, with no credential of its own, that the proxy's
        X-Chaotic-Registrar-Key authenticates. --name is sent."""
        result = self._agent_register(monkeypatch, "--ref", "script:job:1", "--name", "Nightly")
        assert result.exit_code == 0, result.output
        assert json.loads(result.output)["agent"]["name"] == "Nightly"
        assert [r[1] for r in proxied.requests] == ["/agents/register"]
        assert proxied.registrations == [{"external_ref": "script:job:1", "name": "Nightly"}]
        sent = proxied.sent_headers[-1]
        assert "authorization" not in sent and "x-chaotic-key" not in sent

    def test_agent_register_outside_a_session_needs_no_local_key(self, proxied, monkeypatch):
        """CHT-1919 loop: a cron job or CI script (no Claude Code session)
        registers through the proxy too; require_auth no longer stops it."""
        monkeypatch.delenv(si.SESSION_ENV, raising=False)
        monkeypatch.setenv(si.MODE_ENV, "off")
        result = self._agent_register(monkeypatch, "--ref", "script:job:2", "--name", "Nightly2")
        assert result.exit_code == 0, result.output
        assert [r[1] for r in proxied.requests] == ["/agents/register"]

    def test_agent_register_project_by_id_needs_no_lookup(self, proxied, monkeypatch):
        monkeypatch.delenv(si.SESSION_ENV, raising=False)
        pid = "0b5e3d2a-1c4f-4e7a-9b8d-2f6a1c3e5d7b"
        result = self._agent_register(monkeypatch, "--ref", "script:job:3", "--project", pid)
        assert result.exit_code == 0, result.output
        assert proxied.registrations[-1]["project_id"] == pid
        assert [r[1] for r in proxied.requests] == ["/agents/register"]

    def test_agent_register_project_by_key_without_a_team_says_what_to_do(self, proxied, monkeypatch):
        monkeypatch.delenv(si.SESSION_ENV, raising=False)
        monkeypatch.setattr("cli.config.get_current_team", lambda: None)
        monkeypatch.setattr("cli.main.get_current_team", lambda: None, raising=False)
        result = self._agent_register(monkeypatch, "--ref", "script:job:4", "--project", "APP")
        assert result.exit_code != 0
        assert "--project must be the project's id" in result.output
        assert proxied.requests == []

    def test_local_mode_agent_register_still_requires_a_credential(self, home, server, monkeypatch):
        from click.testing import CliRunner
        from cli.main import cli

        monkeypatch.setattr("cli.main.get_api_key", lambda: None)
        monkeypatch.setattr("cli.main.get_token", lambda: None)
        result = CliRunner().invoke(cli, ["agent", "register", "--ref", "x", "--json"])
        assert result.exit_code == 1 and "not_authenticated" in result.output
        assert server.requests == []

    def test_agent_register_with_a_profile_key_registers_as_the_proxys_registrar(self, proxied, monkeypatch):
        """PR #661 review I2: with a person's key in the profile, nothing is
        prepared for that person (no /auth/me, no team_id): the proxy's
        registrar is the one that registers."""
        monkeypatch.delenv(si.SESSION_ENV, raising=False)
        result = self._agent_register_with_key(monkeypatch, "ck_profile_person", "--ref", "script:job:5")
        assert result.exit_code == 0, result.output
        assert [r[1] for r in proxied.requests] == ["/agents/register"]
        assert "team_id" not in proxied.registrations[-1]
        sent = proxied.sent_headers[-1]  # no key of ours on it (PR #661 re-review N3)
        assert "authorization" not in sent and "x-chaotic-key" not in sent

    def test_a_stale_login_token_does_not_block_the_proxy_path(self, proxied, monkeypatch):
        """PR #661 review I3: a token, which the proxy drops, is not used."""
        monkeypatch.delenv(si.SESSION_ENV, raising=False)
        from click.testing import CliRunner
        from cli.main import cli

        monkeypatch.setattr("cli.main.get_api_key", lambda: None)
        monkeypatch.setattr("cli.main.get_token", lambda: "stale-jwt")
        monkeypatch.setattr("cli.main.client", Client())
        result = CliRunner().invoke(cli, ["agent", "register", "--ref", "script:job:6", "--json"])
        assert result.exit_code == 0, result.output
        assert [r[1] for r in proxied.requests] == ["/agents/register"]

    def test_header_mode_without_a_proxy_says_what_is_missing(self, proxied, monkeypatch):
        """PR #661 review M1."""
        monkeypatch.delenv(si.SESSION_ENV, raising=False)
        proxied.proxy_registrar_key = None
        proxied.registrar_keys.add("")
        proxied.register_status, proxied.register_detail = 401, "Not authenticated"
        result = self._agent_register(monkeypatch, "--ref", "script:job:7")
        assert result.exit_code != 0
        assert "X-Chaotic-Registrar-Key" in result.output and "CHAOTIC_REGISTRAR_KEY_VIA=local" in result.output

    def test_a_rejected_proxy_key_is_not_called_missing(self, proxied, monkeypatch):
        """PR #661 re-review N2: when the server says the proxy's key
        arrived and was refused, the hint about a missing header is not
        added."""
        monkeypatch.delenv(si.SESSION_ENV, raising=False)
        proxied.register_status = 401
        proxied.register_detail = "Invalid API key (from X-Chaotic-Registrar-Key)"
        result = self._agent_register(monkeypatch, "--ref", "script:job:10")
        assert result.exit_code != 0
        assert "from X-Chaotic-Registrar-Key" in result.output and "none reached the server" not in result.output

    def test_a_project_key_is_looked_up_with_a_configured_api_key(self, proxied, monkeypatch):
        """PR #661 review M2: the --project key path that succeeds."""
        monkeypatch.delenv(si.SESSION_ENV, raising=False)
        monkeypatch.setattr("cli.main.resolve_project_id", lambda ref: "proj-app-id")
        result = self._agent_register_with_key(monkeypatch, "ck_profile_person", "--ref", "script:job:8", "--project", "APP")
        assert result.exit_code == 0, result.output
        assert proxied.registrations[-1]["project_id"] == "proj-app-id"

    def test_a_uuid_with_a_trailing_newline_is_not_an_id(self, proxied, monkeypatch):
        """PR #661 review M3."""
        monkeypatch.delenv(si.SESSION_ENV, raising=False)
        monkeypatch.setattr("cli.config.get_current_team", lambda: None)
        result = self._agent_register(monkeypatch, "--ref", "script:job:9", "--project", "0b5e3d2a-1c4f-4e7a-9b8d-2f6a1c3e5d7b\n")
        assert result.exit_code != 0 and proxied.requests == []

    def _agent_register_with_key(self, monkeypatch, key, *args):
        from click.testing import CliRunner
        from cli.main import cli

        _set_profile(monkeypatch, key=key)
        monkeypatch.setattr("cli.main.get_api_key", lambda: key)
        monkeypatch.setattr("cli.main.get_token", lambda: None)
        monkeypatch.setattr("cli.main.client", Client())
        return CliRunner().invoke(cli, ["agent", "register", *args, "--json"])

    def test_auth_whoami_runs_with_no_local_key(self, proxied, monkeypatch):
        """`require_auth` lets header mode through (CHT-1906), and whoami
        asks as the session identity."""
        from click.testing import CliRunner
        from cli.main import cli

        monkeypatch.setattr("cli.main.get_api_key", lambda: None)
        monkeypatch.setattr("cli.main.get_token", lambda: None)
        monkeypatch.setattr("cli.main.client", Client())  # not a mock another test left behind
        result = CliRunner().invoke(cli, ["auth", "whoami", "--json"])
        assert result.exit_code == 0, result.output
        assert json.loads(result.output)["as"] == "sess-1"
        me = [r for r in proxied.requests if r[1] == "/auth/me"]
        assert me and all(r[2].startswith("ck_session_") for r in me)


class TestMcpInHeaderMode:
    """`chaotic mcp` from the cloud recipe alone (CHT-1906 review M1): no
    key and no team configured. Its default team and project scope are
    asked as the session identity, the only credential there is."""

    @pytest.fixture
    def mcp(self, proxied, monkeypatch):
        monkeypatch.setattr("cli.config.get_current_team", _REAL_GET_CURRENT_TEAM)
        import cli.main as m
        monkeypatch.setattr(m, "get_current_team", _REAL_GET_CURRENT_TEAM)
        monkeypatch.setattr(m, "get_api_key", lambda: None)
        monkeypatch.setattr(m, "get_token", lambda: None)
        monkeypatch.setattr(m, "client", Client())
        monkeypatch.setattr(cli_config, "_process_teams", {})
        monkeypatch.setattr(cli_config, "_only_teams", {})
        base = proxied.handler

        def handler(request):
            bearer = proxied.presented(request)
            if request.url.path == "/api/teams" and bearer in proxied.live_keys:
                proxied.requests.append((request.method, "/teams", bearer))
                return httpx.Response(200, json=[{"id": "team-reg", "name": "Registry", "key": "REG"}])
            if request.url.path == "/api/auth/me" and bearer in proxied.live_keys:
                proxied.requests.append((request.method, "/auth/me", bearer))
                return httpx.Response(200, json={"id": proxied.live_keys[bearer], "is_agent": True,
                                                 "kind": "session", "agent_project_id": None})
            return base(request)

        proxied.handler = handler
        return proxied

    async def test_the_default_team_is_the_session_identitys(self, mcp):
        from cli.mcp_backend import RestBackend

        assert await RestBackend().resolve_team(None) == "team-reg"
        teams = [r for r in mcp.requests if r[1] == "/teams"]
        assert teams and all(r[2].startswith("ck_session_") for r in teams)
        # Kept for the process, keyed on the header-mode marker.
        assert cli_config.get_current_team() == "team-reg"

    async def test_a_local_personal_key_is_not_asked(self, mcp, monkeypatch):
        """Review L2: header mode never uses a key configured here inside a
        session, the MCP default team included."""
        from cli.mcp_backend import RestBackend

        monkeypatch.setenv("CHAOTIC_API_KEY", "ck_personal")
        assert await RestBackend().resolve_team(None) == "team-reg"
        assert mcp.sent_with("ck_personal") == []


def test_a_persons_key_as_the_secret_is_named(proxied):
    """Review L5: the server's "a person must name a team_id" becomes
    advice to use an agent registrar."""
    proxied.register_status = 422
    proxied.register_detail = {"error_code": "tool_input",
                               "message": "A person registering an identity must name a team_id or a project_id."}
    with pytest.raises(APIError, match="needs an agent registrar's key") as refused:
        Client()._request("GET", "/issues")
    assert refused.value.status_code == 422


class TestCliDefaultScope:
    """CHT-1950: a fresh session identity's first `chaotic issue list`
    works with no `team use` or `project use`. The CLI's require_team
    takes the key's only team (as `chaotic mcp` does, CHT-1687) and a
    project-scoped registrar's project, or what CHAOTIC_TEAM /
    CHAOTIC_PROJECT name. Runs the real CLI, client and session identity,
    in header mode (CHT-1906) and with the registrar key configured here."""

    TEAMS = [{"id": "team-eng", "name": "Engineering", "key": "ENG"}]
    PROJECTS = [
        {"id": "proj-app", "team_id": "team-eng", "key": "APP", "name": "App"},
        {"id": "proj-oth", "team_id": "team-eng", "key": "OTH", "name": "Other"},
        {"id": "proj-ops", "team_id": "team-ops", "key": "OPS", "name": "Ops"},
    ]

    @pytest.fixture(params=["header", "local"])
    def mode(self, request, monkeypatch, home, server):
        """A cloud container in either registrar mode, with no team or
        project configured anywhere."""
        monkeypatch.setenv(si.MODE_ENV, "auto")
        monkeypatch.setenv(si.SESSION_ENV, SESSION_ID)
        if request.param == "header":
            monkeypatch.setenv(si.VIA_ENV, "header")
            _set_profile(monkeypatch, key=None, team=None)
            server.proxy_registrar_key = REGISTRAR_KEY
        else:
            monkeypatch.delenv(si.VIA_ENV, raising=False)
            _set_profile(monkeypatch, team=None)
        server.teams = list(self.TEAMS)
        server.project_scope = None
        server.issue_queries = []
        base = server.handler

        def handler(req):
            bearer = server.presented(req)
            path = req.url.path.removeprefix("/api")
            if bearer not in server.live_keys and bearer not in server.registrar_keys:
                return base(req)
            if path == "/teams":
                server.requests.append((req.method, path, bearer))
                return httpx.Response(200, json=server.teams)
            if path == "/auth/me":
                server.requests.append((req.method, path, bearer))
                session = bearer in server.live_keys
                return httpx.Response(200, json={
                    "id": server.live_keys.get(bearer, "reg-1"), "name": "Harbor", "is_agent": True,
                    "kind": "session" if session else "service", "can_register": not session,
                    # A registered identity inherits its registrar's project scope.
                    "agent_project_id": server.project_scope,
                })
            if path.startswith("/projects/"):
                found = [p for p in self.PROJECTS if p["id"] == path.rsplit("/", 1)[1]]
                return httpx.Response(200, json=found[0]) if found else httpx.Response(404, json={"detail": "x"})
            if path.startswith("/teams/") and path.endswith("/projects"):
                team = path.split("/")[2]
                return httpx.Response(200, json=[p for p in self.PROJECTS if p["team_id"] == team])
            if path == "/issues" and req.method == "GET":
                server.issue_queries.append((dict(req.url.params), bearer))
                return httpx.Response(200, json=[])
            return base(req)

        server.handler = handler
        server.mode = request.param
        return server

    def _cli(self, monkeypatch, *args):
        from click.testing import CliRunner
        import cli.main as m

        monkeypatch.setattr("cli.config.get_current_team", _REAL_GET_CURRENT_TEAM)
        monkeypatch.setattr(m, "get_current_team", _REAL_GET_CURRENT_TEAM)
        monkeypatch.setattr(m, "get_current_project", _REAL_GET_CURRENT_PROJECT)
        monkeypatch.setattr(m, "client", Client())
        return CliRunner().invoke(m.cli, list(args))

    def _new_process(self):
        """What a fresh `chaotic` process starts with: nothing in memory."""
        for memo in (cli_config._only_teams, cli_config._process_teams, cli_config._process_projects,
                     cli_config._key_projects, cli_config._env_teams, cli_config._env_projects,
                     cli_config._env_project_teams):
            memo.clear()

    def test_a_project_scoped_registrar_lists_issues_on_the_first_call(self, mode, monkeypatch, home):
        mode.project_scope = "proj-app"
        result = self._cli(monkeypatch, "issue", "list")
        assert result.exit_code == 0, result.output
        params, bearer = mode.issue_queries[-1]
        assert params["project_id"] == "proj-app"
        assert bearer.startswith("ck_session_")  # as the session, never the registrar
        # The defaults are this process's: nothing went to a config file.
        config_file = home / "config.json"
        assert not config_file.exists() or "current_" not in config_file.read_text()

    def test_lookups_go_as_the_registrar_locally_and_as_the_session_in_header_mode(self, mode, monkeypatch):
        mode.project_scope = "proj-app"
        assert self._cli(monkeypatch, "issue", "list").exit_code == 0
        lookups = [r[2] for r in mode.requests if r[1] in ("/teams", "/auth/me")]
        assert lookups
        if mode.mode == "local":
            assert set(lookups) == {REGISTRAR_KEY}
        else:
            assert all(b.startswith("ck_session_") for b in lookups)

    def test_a_team_scoped_registrar_gets_its_team_but_must_name_a_project(self, mode, monkeypatch):
        result = self._cli(monkeypatch, "issue", "list", "--all-projects")
        assert result.exit_code == 0, result.output
        assert mode.issue_queries[-1][0].get("team_id") == "team-eng"
        self._new_process()
        result = self._cli(monkeypatch, "issue", "list")
        assert result.exit_code != 0
        assert "No project selected" in result.output

    def test_several_teams_are_named_with_the_command(self, mode, monkeypatch):
        mode.teams.append({"id": "team-ops", "name": "Operations", "key": "OPS"})
        result = self._cli(monkeypatch, "issue", "list")
        assert result.exit_code != 0
        flat = " ".join(result.output.split())
        assert "Engineering (ENG), Operations (OPS)" in flat
        assert "chaotic team use <key>" in flat and "CHAOTIC_TEAM" in flat
        assert mode.issue_queries == []

    def test_the_environment_chooses_among_several_teams(self, mode, monkeypatch):
        mode.teams.append({"id": "team-ops", "name": "Operations", "key": "OPS"})
        monkeypatch.setenv(cli_config.TEAM_ENV, "eng")
        monkeypatch.setenv(cli_config.PROJECT_ENV, "APP")
        result = self._cli(monkeypatch, "issue", "list")
        assert result.exit_code == 0, result.output
        assert mode.issue_queries[-1][0]["project_id"] == "proj-app"

    def test_the_environment_overrides_the_configured_team_and_project(self, mode, monkeypatch):
        mode.teams.append({"id": "team-ops", "name": "Operations", "key": "OPS"})
        monkeypatch.setattr(cli_config, "load_local_config",
                            lambda: {"current_team": "team-ops", "current_project": "proj-ops"})
        monkeypatch.setenv(cli_config.TEAM_ENV, "ENG")
        monkeypatch.setenv(cli_config.PROJECT_ENV, "Other")
        result = self._cli(monkeypatch, "issue", "list")
        assert result.exit_code == 0, result.output
        assert mode.issue_queries[-1][0]["project_id"] == "proj-oth"

    def test_an_unknown_environment_team_is_named(self, mode, monkeypatch):
        monkeypatch.setenv(cli_config.TEAM_ENV, "NOPE")
        result = self._cli(monkeypatch, "issue", "list")
        assert result.exit_code != 0
        flat = " ".join(result.output.split())
        assert "CHAOTIC_TEAM='NOPE'" in flat and "Engineering (ENG)" in flat

    def test_an_unknown_environment_project_is_named(self, mode, monkeypatch):
        monkeypatch.setenv(cli_config.PROJECT_ENV, "NOPE")
        result = self._cli(monkeypatch, "issue", "list")
        assert result.exit_code != 0
        assert "CHAOTIC_PROJECT='NOPE'" in " ".join(result.output.split())

    def test_the_environments_project_chooses_among_several_teams(self, mode, monkeypatch):
        """CHT-2214: only CHAOTIC_PROJECT set."""
        mode.teams.append({"id": "team-ops", "name": "Operations", "key": "OPS"})
        for value, project in (("OPS", "proj-ops"), ("proj-app", "proj-app"), ("other", "proj-oth")):
            self._new_process()
            monkeypatch.setenv(cli_config.PROJECT_ENV, value)
            result = self._cli(monkeypatch, "issue", "list")
            assert result.exit_code == 0, result.output
            assert mode.issue_queries[-1][0]["project_id"] == project

    def test_a_project_key_in_two_teams_asks_for_the_team(self, mode, monkeypatch):
        mode.teams.append({"id": "team-ops", "name": "Operations", "key": "OPS"})
        monkeypatch.setattr(type(self), "PROJECTS", [
            *self.PROJECTS, {"id": "proj-app2", "team_id": "team-ops", "key": "APP", "name": "App"}])
        monkeypatch.setenv(cli_config.PROJECT_ENV, "APP")
        flat = " ".join(self._cli(monkeypatch, "issue", "list").output.split())
        assert "is in several teams: Engineering (ENG), Operations (OPS). Set CHAOTIC_TEAM=<key> too." in flat
        assert "Not authorized" not in flat and mode.issue_queries == []

    def test_a_project_read_with_no_team_step_first_works_too(self, mode, monkeypatch):
        """The getter alone: it used to list the projects of team None."""
        monkeypatch.setenv(cli_config.PROJECT_ENV, "APP")
        import cli.main as m
        self._cli(monkeypatch, "--help")
        assert m.get_current_project() == "proj-app"
        assert m.get_current_team() == "team-eng"

    def test_a_configured_team_and_project_are_kept_and_cost_no_lookup(self, mode, monkeypatch):
        """`team use` / `project use` still win over every default."""
        mode.project_scope = "proj-app"
        monkeypatch.setattr(cli_config, "load_local_config",
                            lambda: {"current_team": "team-eng", "current_project": "proj-oth"})
        result = self._cli(monkeypatch, "issue", "list")
        assert result.exit_code == 0, result.output
        assert mode.issue_queries[-1][0]["project_id"] == "proj-oth"
        assert not [r for r in mode.requests if r[1] == "/teams"]

    def test_chaotic_team_alone_drops_a_project_configured_for_another_team(self, mode, monkeypatch):
        """Review I1: the configured project belongs to the configured
        team; with CHAOTIC_TEAM naming another, it is not used."""
        mode.teams.append({"id": "team-ops", "name": "Operations", "key": "OPS"})
        monkeypatch.setattr(cli_config, "load_local_config",
                            lambda: {"current_team": "team-ops", "current_project": "proj-ops"})
        monkeypatch.setenv(cli_config.TEAM_ENV, "ENG")
        result = self._cli(monkeypatch, "issue", "list")
        assert result.exit_code != 0
        assert "No project selected" in result.output
        assert mode.issue_queries == []
        result = self._cli(monkeypatch, "issue", "list", "--all-projects")
        assert result.exit_code == 0, result.output
        assert mode.issue_queries[-1][0].get("team_id") == "team-eng"
        assert "project_id" not in mode.issue_queries[-1][0]

    def test_chaotic_team_naming_the_configured_team_keeps_its_project(self, mode, monkeypatch):
        monkeypatch.setattr(cli_config, "load_local_config",
                            lambda: {"current_team": "team-eng", "current_project": "proj-oth"})
        monkeypatch.setenv(cli_config.TEAM_ENV, "eng")
        result = self._cli(monkeypatch, "issue", "list")
        assert result.exit_code == 0, result.output
        assert mode.issue_queries[-1][0]["project_id"] == "proj-oth"

    def test_a_scoped_project_in_another_team_is_not_the_default(self, mode, monkeypatch):
        """Review I3: the key's project is used only in its own team."""
        mode.project_scope = "proj-app"  # in ENG
        mode.teams.append({"id": "team-ops", "name": "Operations", "key": "OPS"})
        monkeypatch.setenv(cli_config.TEAM_ENV, "OPS")
        result = self._cli(monkeypatch, "issue", "list")
        assert result.exit_code != 0
        assert "No project selected" in result.output
        assert mode.issue_queries == []

    def test_a_deleted_scoped_project_says_so(self, mode, monkeypatch):
        """Review M2: the CLI says what `chaotic mcp` says, for a command
        that needs the project."""
        mode.project_scope = "proj-gone"
        result = self._cli(monkeypatch, "sprint", "list")
        assert result.exit_code != 0
        assert "scoped project no longer exists" in " ".join(result.output.split())

    def test_a_deleted_scoped_project_does_not_block_team_commands(self, mode, monkeypatch):
        """Re-review m2: a team-wide command still runs."""
        mode.project_scope = "proj-gone"
        result = self._cli(monkeypatch, "issue", "list", "--all-projects")
        assert result.exit_code == 0, result.output
        assert mode.issue_queries[-1][0].get("team_id") == "team-eng"

    @pytest.mark.parametrize("args", [
        ("issue", "list"),
        ("issue", "list", "--where", "status=todo"),
        ("issue", "ready"),
        ("issue", "create", "A title"),
    ])
    def test_issue_commands_say_the_scoped_project_is_gone(self, mode, monkeypatch, args):
        """CHT-1986: not "No project selected", which `project use` or
        CHAOTIC_PROJECT would not explain."""
        mode.project_scope = "proj-gone"
        result = self._cli(monkeypatch, *args)
        assert result.exit_code == 1
        text = " ".join(result.output.split())
        assert "scoped project no longer exists" in text
        assert "No project selected" not in text
        assert mode.issue_queries == []

    def test_issue_list_json_gives_the_scoped_project_gone_code(self, mode, monkeypatch):
        mode.project_scope = "proj-gone"
        result = self._cli(monkeypatch, "issue", "list", "--json")
        assert result.exit_code == 1
        assert json.loads(result.stdout) == {
            "error": "This API key's scoped project no longer exists.",
            "error_code": "scoped_project_gone",
        }

    @pytest.mark.parametrize("args", [
        ("issue", "list"),
        ("issue", "create", "A title"),
        ("project", "show"),
    ])
    def test_a_saved_team_still_says_the_scoped_project_is_gone(self, mode, monkeypatch, args):
        """CHT-1986 follow-up: a .chaotic naming only the team does not
        make the key's project the issue commands' default, but a deleted
        one is still the real cause, as `chaotic mcp` says."""
        mode.project_scope = "proj-gone"
        monkeypatch.setattr(cli_config, "load_local_config", lambda: {"current_team": "team-eng"})
        result = self._cli(monkeypatch, *args)
        assert result.exit_code == 1
        text = " ".join(result.output.split())
        assert "scoped project no longer exists" in text
        assert "No project selected" not in text and "No current project set" not in text

    def test_project_show_json_gives_the_scoped_project_gone_code(self, mode, monkeypatch):
        mode.project_scope = "proj-gone"
        result = self._cli(monkeypatch, "project", "show", "--json")
        assert result.exit_code == 1
        assert json.loads(result.stdout)["error_code"] == "scoped_project_gone"

    def test_a_saved_team_and_an_unscoped_key_say_no_project_selected(self, mode, monkeypatch):
        monkeypatch.setattr(cli_config, "load_local_config", lambda: {"current_team": "team-eng"})
        result = self._cli(monkeypatch, "issue", "list")
        assert result.exit_code == 1
        assert "No project selected" in result.output

    @pytest.mark.parametrize("args", [
        ("epic", "create", "An epic"),
        ("sprint", "close"),
        ("sprint", "update", "--name", "S"),
        ("sprint", "add", "ENG-1"),
        ("agent", "create", "Bolt", "--project"),
    ])
    def test_other_project_commands_say_the_scoped_project_is_gone(self, mode, monkeypatch, args):
        """CHT-1986 review 1: every command that needs a project."""
        mode.project_scope = "proj-gone"
        monkeypatch.setattr(cli_config, "load_local_config", lambda: {"current_team": "team-eng"})
        result = self._cli(monkeypatch, *args)
        assert result.exit_code == 1, result.output
        text = " ".join(result.output.split())
        assert "scoped project no longer exists" in text
        assert "No project selected" not in text

    @pytest.mark.parametrize("args", [("epic", "create", "An epic"), ("sprint", "close"), ("sprint", "add", "ENG-1")])
    def test_other_project_commands_json_code(self, mode, monkeypatch, args):
        mode.project_scope = "proj-gone"
        result = self._cli(monkeypatch, "--json", *args)  # the group's --json: not all take their own
        assert result.exit_code == 1, result.output
        assert json.loads(result.stdout)["error_code"] == "scoped_project_gone"

    def test_epic_create_json_without_a_project_has_a_code(self, mode, monkeypatch):
        """epic create used to print and exit, with no JSON at all."""
        monkeypatch.setattr(cli_config, "load_local_config", lambda: {"current_team": "team-eng"})
        result = self._cli(monkeypatch, "--json", "epic", "create", "An epic")
        assert result.exit_code == 1
        assert json.loads(result.stdout) == {
            "error": "No project selected. Use --project or run 'chaotic project use <project_id>' first.",
            "error_code": "command_error",
        }

    def test_the_gone_message_from_another_lookup_still_propagates(self, mode, monkeypatch):
        """CHT-1986 review 7: require_team tolerates the type, not the
        text. A plain ClickException with the same words fails the
        command (the old text comparison swallowed it and ran it)."""
        import click
        import cli.main as m

        def boom():
            raise click.ClickException(cli_config.PROJECT_SCOPE_GONE)

        monkeypatch.setattr(m, "default_project", boom)
        result = self._cli(monkeypatch, "issue", "list", "--all-projects", "--json")
        assert result.exit_code == 1
        assert json.loads(result.stdout)["error_code"] == "command_error"
        assert mode.issue_queries == []

    def test_status_with_a_saved_team_says_the_scoped_project_is_gone(self, mode, monkeypatch):
        mode.project_scope = "proj-gone"
        monkeypatch.setattr(cli_config, "load_local_config", lambda: {"current_team": "team-eng"})
        result = self._cli(monkeypatch, "status")
        assert result.exit_code == 0, result.output
        text = " ".join(result.output.split())
        assert "! This API key's scoped project no longer exists." in text
        assert "No project selected" not in text
        out = json.loads(self._cli(monkeypatch, "status", "--json").stdout)
        assert out["team_id"] == "team-eng" and out["project_id"] is None
        assert out["project_error_code"] == "scoped_project_gone"

    def test_status_says_the_scoped_project_is_gone(self, mode, monkeypatch):
        mode.project_scope = "proj-gone"
        result = self._cli(monkeypatch, "status")
        assert result.exit_code == 0, result.output
        text = " ".join(result.output.split())
        assert "! This API key's scoped project no longer exists." in text
        assert "No project selected" not in text
        assert "Engineering (ENG)" in text

    def test_status_json_gives_the_scoped_project_gone_code(self, mode, monkeypatch):
        mode.project_scope = "proj-gone"
        result = self._cli(monkeypatch, "status", "--json")
        assert result.exit_code == 0, result.output
        out = json.loads(result.stdout)
        assert out["team_id"] == "team-eng" and out["project_id"] is None
        assert out["project_error"] == "This API key's scoped project no longer exists."
        assert out["project_error_code"] == "scoped_project_gone"

    def test_require_team_lets_other_lookup_errors_through(self, mode, monkeypatch):
        """CHT-1986: require_team tolerates only ScopedProjectGone."""
        import click
        import cli.main as m

        def boom():
            raise click.ClickException("Something else went wrong.")

        monkeypatch.setattr(m, "default_project", boom)
        result = self._cli(monkeypatch, "issue", "list", "--all-projects")
        assert result.exit_code == 1
        assert "Something else went wrong." in result.output
        assert mode.issue_queries == []

    def test_status_and_config_readers_see_chaotic_team(self, mode, monkeypatch):
        """Review I2(b): a reader outside require_team gets the team the
        environment names, not None."""
        mode.teams.append({"id": "team-ops", "name": "Operations", "key": "OPS"})
        monkeypatch.setattr(cli_config, "load_local_config", lambda: {"current_team": "team-eng"})
        monkeypatch.setenv(cli_config.TEAM_ENV, "OPS")
        self._cli(monkeypatch, "auth", "whoami")  # registers cli.main's resolvers, patches its client
        assert cli_config.get_current_team() == "team-ops"
        assert cli_config.configured_team() == "team-ops"

    def test_team_use_warns_while_chaotic_team_overrides_it(self, mode, monkeypatch):
        """CHT-1953: the switch is written but the environment still wins."""
        monkeypatch.setattr(cli_config, "save_local_config", lambda config: None)
        monkeypatch.setattr("cli.client.Client.get_team", lambda self, team_id: {"id": team_id, "name": "Engineering"},
                            raising=False)
        monkeypatch.setenv(cli_config.TEAM_ENV, "ENG")
        result = self._cli(monkeypatch, "team", "use", "team-eng")
        assert result.exit_code == 0, result.output
        flat = " ".join(result.output.split())
        assert "CHAOTIC_TEAM=ENG is set and overrides this" in flat
        monkeypatch.delenv(cli_config.TEAM_ENV)
        result = self._cli(monkeypatch, "team", "use", "team-eng")
        assert "overrides" not in result.output

    def _status(self, monkeypatch, *args):
        """`chaotic status`, with the team and project rows answered."""
        teams = {t["id"]: t for t in self.TEAMS + [{"id": "team-ops", "name": "Operations", "key": "OPS"}]}
        monkeypatch.setattr("cli.client.Client.get_team", lambda self, team_id: teams[team_id], raising=False)
        monkeypatch.setattr("cli.client.Client.get_pending_approvals", lambda self, project_id: [],
                            raising=False)
        result = self._cli(monkeypatch, "status", *args)
        assert result.exit_code == 0, result.output
        return result

    def test_status_shows_the_keys_only_team_and_project(self, mode, monkeypatch):
        """CHT-1954: status shows the scope `issue list` uses, not "No
        team selected", and says where it came from."""
        mode.project_scope = "proj-app"
        flat = " ".join(self._status(monkeypatch).output.split())
        assert "No team selected" not in flat
        assert "Team: Engineering (ENG) (your only team)" in flat
        assert "Project: App (APP) (your key's project)" in flat

    def test_status_json_says_where_the_scope_came_from(self, mode, monkeypatch):
        mode.project_scope = "proj-app"
        data = json.loads(self._status(monkeypatch, "--json").output)
        assert (data["team_id"], data["team_source"]) == ("team-eng", "only_team")
        assert (data["project_id"], data["project_source"]) == ("proj-app", "key_project")
        assert data["team"]["key"] == "ENG" and data["project"]["key"] == "APP"
        assert "team_error" not in data and "project_error" not in data

    def test_status_shows_the_environments_choice(self, mode, monkeypatch):
        mode.teams.append({"id": "team-ops", "name": "Operations", "key": "OPS"})
        monkeypatch.setattr(cli_config, "load_local_config",
                            lambda: {"current_team": "team-ops", "current_project": "proj-ops"})
        monkeypatch.setenv(cli_config.TEAM_ENV, "eng")
        monkeypatch.setenv(cli_config.PROJECT_ENV, "Other")
        flat = " ".join(self._status(monkeypatch).output.split())
        assert "Team: Engineering (ENG) (from CHAOTIC_TEAM)" in flat
        assert "Project: Other (OTH) (from CHAOTIC_PROJECT)" in flat

    def test_status_names_the_file_a_saved_scope_came_from(self, mode, monkeypatch, tmp_path):
        """Review: `team create` and a hand-written .chaotic save it too,
        so status names the file, not the command."""
        mode.project_scope = "proj-app"
        repo = tmp_path / "repo"
        repo.mkdir()
        (repo / ".chaotic").write_text("{}")
        monkeypatch.chdir(repo)
        monkeypatch.setattr(cli_config, "find_local_config", lambda: repo / ".chaotic")
        monkeypatch.setattr("cli.main.find_local_config", lambda: repo / ".chaotic")
        monkeypatch.setattr(cli_config, "load_local_config",
                            lambda: {"current_team": "team-eng", "current_project": "proj-oth"})
        flat = " ".join(self._status(monkeypatch).output.split())
        assert "Team: Engineering (ENG) (saved in ./.chaotic)" in flat
        assert "Project: Other (OTH) (saved in ./.chaotic)" in flat
        data = json.loads(self._status(monkeypatch, "--json").output)
        assert (data["team_source"], data["project_source"]) == ("config", "config")
        assert data["team_config_file"] == data["project_config_file"] == str(repo / ".chaotic")

    def test_status_names_the_global_file_under_home(self, mode, monkeypatch, home):
        monkeypatch.setattr("pathlib.Path.home", lambda: home)
        (home / "config.json").write_text(json.dumps({"current_team": "team-eng"}))
        flat = " ".join(self._status(monkeypatch).output.split())
        assert "Team: Engineering (ENG) (saved in ~/config.json)" in flat

    def test_status_agrees_with_issue_list_on_a_saved_team(self, mode, monkeypatch):
        """Review: with a project-scoped key and a .chaotic naming only a
        team, `issue list` has no project, so status must not show the
        key's project either."""
        mode.project_scope = "proj-app"
        monkeypatch.setattr(cli_config, "load_local_config", lambda: {"current_team": "team-eng"})
        flat = " ".join(self._status(monkeypatch).output.split())
        assert "Team: Engineering (ENG) (saved in" in flat
        assert "No project selected" in flat and "App (APP)" not in flat
        self._new_process()
        result = self._cli(monkeypatch, "issue", "list")
        assert result.exit_code != 0 and "No project selected" in result.output

    def test_status_names_the_teams_to_choose_from(self, mode, monkeypatch):
        mode.teams.append({"id": "team-ops", "name": "Operations", "key": "OPS"})
        flat = " ".join(self._status(monkeypatch).output.split())
        assert "several teams (Engineering (ENG), Operations (OPS))" in flat
        assert "No project selected" in flat
        data = json.loads(self._status(monkeypatch, "--json").output)
        assert data["team_id"] is None and data["team_source"] is None
        assert "several teams" in data["team_error"]

    def test_status_names_an_unknown_environment_team_and_still_succeeds(self, mode, monkeypatch):
        monkeypatch.setenv(cli_config.TEAM_ENV, "NOPE")
        flat = " ".join(self._status(monkeypatch).output.split())
        assert "CHAOTIC_TEAM='NOPE' matches no single team" in flat

    def test_status_with_no_team_at_all_is_unchanged(self, mode, monkeypatch):
        """A regression pin: a key with no team gets the plain line it got
        before CHT-1954, now that status asks for the default team. The
        lookup is made (it would find one), and its NoTeamToDefault is not
        shown as an error."""
        mode.teams = []
        flat = " ".join(self._status(monkeypatch).output.split())
        assert "No team selected" in flat and "No project selected" in flat
        assert "quickstart" not in flat
        assert [r for r in mode.requests if r[1] == "/teams"]
        data = json.loads(self._status(monkeypatch, "--json").output)
        assert "team_error" not in data and data["team_source"] is None

    def _counting(self, mode):
        """Count every request by path."""
        counts: dict[str, int] = {}
        inner = mode.handler

        def handler(req):
            path = req.url.path.removeprefix("/api")
            counts[path] = counts.get(path, 0) + 1
            return inner(req)

        mode.handler = handler
        return counts

    def test_status_reuses_what_it_looked_up(self, mode, monkeypatch):
        """Review 7: a project-scoped key with no config: /auth/me, /teams
        and the project once each (the base made one request; the first
        version six)."""
        mode.project_scope = "proj-app"
        counts = self._counting(mode)
        monkeypatch.setattr("cli.client.Client.get_pending_approvals", lambda self, project_id: [],
                            raising=False)
        result = self._cli(monkeypatch, "status")
        assert result.exit_code == 0, result.output
        assert "Project: App (APP) (your key's project)" in " ".join(result.output.split())
        assert counts["/teams"] == 1 and counts["/projects/proj-app"] == 1
        # Local: registering the session asks /auth/me as the registrar
        # first, and the scope is asked as the registrar, not the session.
        assert counts["/auth/me"] == (1 if mode.mode == "header" else 3)
        assert "/teams/team-eng" not in counts

    def test_status_notes_the_project_the_project_commands_use(self, mode, monkeypatch):
        """Review 2: with only a team saved, the issue commands have no
        project but sprint, ritual and epic use the key's: status says
        both."""
        mode.project_scope = "proj-app"
        monkeypatch.setattr(cli_config, "load_local_config", lambda: {"current_team": "team-eng"})
        flat = " ".join(self._status(monkeypatch).output.split())
        assert "No project selected (sprint, ritual and epic commands use APP, your key's project)" in flat
        data = json.loads(self._status(monkeypatch, "--json").output)
        assert data["project_id"] is None and data["key_project_id"] == "proj-app"

    def test_status_shows_chaotic_project_unchecked_without_a_team(self, mode, monkeypatch):
        """Review 4. Since CHT-2214 only when the project does not name
        the team by itself."""
        mode.teams.append({"id": "team-ops", "name": "Operations", "key": "OPS"})
        monkeypatch.setattr(type(self), "PROJECTS", [
            *self.PROJECTS, {"id": "proj-app2", "team_id": "team-ops", "key": "APP", "name": "App"}])
        monkeypatch.setenv(cli_config.PROJECT_ENV, "APP")
        flat = " ".join(self._status(monkeypatch).output.split())
        assert "Project: CHAOTIC_PROJECT=APP (not checked: no team)" in flat
        data = json.loads(self._status(monkeypatch, "--json").output)
        assert (data["project_source"], data["project_id"], data["project_error_code"]) == ("env", None, "no_team")

    def test_status_says_the_project_chose_the_team(self, mode, monkeypatch):
        mode.teams.append({"id": "team-ops", "name": "Operations", "key": "OPS"})
        monkeypatch.setenv(cli_config.PROJECT_ENV, "OPS")
        flat = " ".join(self._status(monkeypatch).output.split())
        assert "(the team of CHAOTIC_PROJECT)" in flat and "Project: Ops (OPS) (from CHAOTIC_PROJECT)" in flat
        self._new_process()
        assert json.loads(self._status(monkeypatch, "--json").output)["team_source"] == "env_project"

    def test_status_source_names_an_unresolved_variable(self, mode, monkeypatch):
        """Review 5: `team_source` says what supplied the team even when it
        names no team."""
        monkeypatch.setenv(cli_config.TEAM_ENV, "NOPE")
        data = json.loads(self._status(monkeypatch, "--json").output)
        assert (data["team_source"], data["team_id"]) == ("env", None)
        assert "matches no single team" in data["team_error"]

    async def test_chaotic_mcp_honours_the_environment_too(self, mode, monkeypatch):
        """The stdio MCP server reads the same variables, so the CLI and
        `chaotic mcp` in one container agree on the scope."""
        from cli.mcp_backend import RestBackend
        import cli.main as m

        mode.teams.append({"id": "team-ops", "name": "Operations", "key": "OPS"})
        monkeypatch.setenv(cli_config.TEAM_ENV, "ENG")
        monkeypatch.setenv(cli_config.PROJECT_ENV, "OTH")
        monkeypatch.setattr("cli.config.get_current_team", _REAL_GET_CURRENT_TEAM)
        monkeypatch.setattr(m, "get_current_team", _REAL_GET_CURRENT_TEAM)
        monkeypatch.setattr(m, "get_current_project", _REAL_GET_CURRENT_PROJECT)
        monkeypatch.setattr(m, "get_api_key", lambda: REGISTRAR_KEY if mode.mode == "local" else None)
        monkeypatch.setattr(m, "get_token", lambda: None)
        monkeypatch.setattr(m, "client", Client())
        assert await RestBackend().resolve_team(None) == "team-eng"
        assert await RestBackend().resolve_project(None, None) == ("proj-oth", "team-eng")
        # Looked up once per process.
        assert len([r for r in mode.requests if r[1] == "/teams"]) == 1


class TestEnvResolution:
    """The CHAOTIC_TEAM lookup inside config's getters (PR #496
    re-review N1, N2, m1): once per process, waited for by concurrent
    readers, never recursing, and a value that matches nothing is not
    asked again."""

    @pytest.fixture
    def env(self, home, monkeypatch):
        _set_profile(monkeypatch, team=None)
        monkeypatch.setattr("cli.config.get_current_team", _REAL_GET_CURRENT_TEAM)
        monkeypatch.setenv(cli_config.TEAM_ENV, "ENG")
        calls = []
        monkeypatch.setattr(cli_config, "_env_resolvers", {})
        return calls

    def _resolver(self, calls, body):
        def resolve():
            calls.append(threading.get_ident())
            return body()
        cli_config.set_env_resolvers(resolve, lambda: None)

    def test_a_lookup_that_reads_the_team_does_not_recurse(self, env):
        seen = []

        def body():
            seen.append(cli_config.get_current_team())  # e.g. an error hint
            cli_config.set_env_team("team-eng")
            return "team-eng"

        self._resolver(env, body)
        assert cli_config.get_current_team() == "team-eng"
        assert seen == [None] and len(env) == 1

    def test_concurrent_readers_wait_for_the_one_lookup(self, env):
        started, release = threading.Event(), threading.Event()

        def body():
            started.set()
            release.wait(5)
            cli_config.set_env_team("team-eng")
            return "team-eng"

        self._resolver(env, body)
        results = []
        threads = [threading.Thread(target=lambda: results.append(cli_config.get_current_team()))
                   for _ in range(8)]
        threads[0].start()
        assert started.wait(5)
        for t in threads[1:]:
            t.start()
        release.set()
        for t in threads:
            t.join(5)
        assert results == ["team-eng"] * 8
        assert len(env) == 1

    def test_a_value_that_matches_nothing_is_not_asked_again(self, env):
        import click

        def body():
            raise click.ClickException("CHAOTIC_TEAM='ENG' matches no single team.")

        self._resolver(env, body)
        for _ in range(3):
            with pytest.raises(click.ClickException, match="matches no single team"):
                cli_config.get_current_team()
        assert len(env) == 1

    def test_a_miss_is_asked_again_once_it_expires(self, env, monkeypatch):
        """CHT-1986: a long-running `chaotic mcp` sees a team created
        after its first miss, once ENV_MISS_TTL has passed."""
        import click

        now = [1000.0]
        monkeypatch.setattr(cli_config, "_clock", lambda: now[0])
        exists = []

        def body():
            if not exists:
                raise click.ClickException("CHAOTIC_TEAM='ENG' matches no single team.")
            cli_config.set_env_team("team-eng")
            return "team-eng"

        self._resolver(env, body)
        with pytest.raises(click.ClickException):
            cli_config.get_current_team()
        exists.append(True)  # the team is created
        now[0] += cli_config.ENV_MISS_TTL - 1
        with pytest.raises(click.ClickException):
            cli_config.get_current_team()
        assert len(env) == 1
        now[0] += 1
        assert cli_config.get_current_team() == "team-eng"
        assert len(env) == 2

    def test_a_replayed_miss_keeps_its_error_code(self, env):
        """CHT-1986 review 6a."""
        import click

        def body():
            exc = click.ClickException("CHAOTIC_TEAM='ENG' matches no single team.")
            exc.error_code = "some_code"
            raise exc

        self._resolver(env, body)
        for _ in range(2):
            with pytest.raises(click.ClickException) as e:
                cli_config.get_current_team()
            assert e.value.error_code == "some_code"
        assert len(env) == 1

    def test_a_server_error_is_asked_again(self, env):
        def body():
            raise APIError("boom", status_code=503)

        self._resolver(env, body)
        for _ in range(2):
            with pytest.raises(APIError):
                cli_config.get_current_team()
        assert len(env) == 2
