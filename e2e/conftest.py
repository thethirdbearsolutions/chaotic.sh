"""E2E test harness: real CLI client against real FastAPI backend.

No mocks anywhere in the request chain. The CLI's client.py makes real HTTP
calls to a real FastAPI server running in a background thread, backed by a
file-based SQLite database managed by the Oxyde ORM.

This is the contract test suite for the oxyde ORM port.
"""
import sys
import os
import shutil
import tempfile
import threading
import time
import asyncio

# Add backend to Python path FIRST
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'backend'))

# Set environment BEFORE any app imports
_db_dir = tempfile.mkdtemp()
_db_path = os.path.join(_db_dir, "e2e_test.db")
_MIGRATIONS_DIR = os.path.abspath(
    os.path.join(os.path.dirname(__file__), '..', 'backend', 'migrations')
)
os.environ["DEBUG"] = "false"
os.environ["SECRET_KEY"] = "e2e-test-secret-key-not-for-production"
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{_db_path}"
# Single connection so per-connection PRAGMAs (foreign_keys) in the
# between-test reset apply deterministically (same pin as backend/tests).
os.environ["OXYDE_MAX_CONNECTIONS"] = "1"
# Test-cost bcrypt (CHT-1413): most e2e tests register a user, and at the
# production cost that was ~45% of the suite's wall time. Verification is
# cost-agnostic, so the login path is exercised for real.
os.environ.setdefault("BCRYPT_ROUNDS", "4")
# The CLI's config home: empty, so no profile's stored key, team or
# project applies (CHT-1469). Set before any `cli` import, which fixes
# cli.config.GLOBAL_CONFIG_DIR at import time (PR #591 re-review).
_CLI_HOME = tempfile.mkdtemp(prefix="chaotic-e2e-home-")
os.environ["CHAOTIC_HOME"] = _CLI_HOME

import pytest
import httpx
import uvicorn

from app.db import write_guard
from app.main import app
from app.utils.security import get_password_hash, create_access_token
from app.oxyde_models.user import OxydeUser
from cli.client import Client

# As in backend/tests: a write that nothing asked about fails (CHT-2467).
write_guard.STRICT = True


# --- Async helper ---

def _run_async(coro):
    """Run an async coroutine synchronously."""
    loop = asyncio.new_event_loop()
    try:
        return loop.run_until_complete(coro)
    finally:
        loop.close()


# --- Database bootstrap ---

async def _create_schema():
    """Apply real Oxyde migrations against the e2e temp DB before the server
    starts, mirroring how a production deploy runs `oxyde migrate` ahead of
    `uvicorn`. The app's own lifespan (init_oxyde) reconnects to the same
    file once the server is up.
    """
    from oxyde import AsyncDatabase, disconnect_all
    from oxyde.migrations.executor import apply_migrations

    db = AsyncDatabase(f"sqlite:///{_db_path}", overwrite=True)
    await db.connect()
    import app.oxyde_models  # noqa: F401 -- register models before migrating
    await apply_migrations(migrations_dir=_MIGRATIONS_DIR)
    await disconnect_all()


# --- Server ---

def _bind_test_socket():
    """The e2e server's listening socket, bound here before anything else
    runs, so two e2e runs on one machine (parallel worktrees, two agents)
    never share a port (CHT-1469). The OS picks a free port; E2E_PORT
    picks one, and a port that is taken fails here, loudly, rather than
    letting the suite run against whatever server holds it (PR #591
    review). uvicorn serves on this very socket."""
    import socket

    raw = os.environ.get("E2E_PORT", "").strip()
    try:
        port = int(raw) if raw else 0
        if not 0 <= port <= 65535:
            raise ValueError
    except ValueError:
        raise RuntimeError(f"E2E_PORT must be a port number, not {raw!r}") from None
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        sock.bind(("127.0.0.1", port))
    except OSError as e:
        sock.close()
        raise RuntimeError(f"e2e server cannot bind 127.0.0.1:{port} (E2E_PORT={raw}): {e}") from None
    sock.listen(128)
    return sock


_TEST_SOCKET = _bind_test_socket()
TEST_PORT = _TEST_SOCKET.getsockname()[1]
TEST_BASE_URL = f"http://127.0.0.1:{TEST_PORT}/api"


class _Server:
    def __init__(self):
        config = uvicorn.Config(
            app=app, host="127.0.0.1", port=TEST_PORT,
            log_level="error",
            # As in production (CHT-1586): only the app applies
            # FORWARDED_ALLOW_IPS.
            proxy_headers=False,
        )
        self.server = uvicorn.Server(config)
        self.thread = None

    def start(self):
        self.thread = threading.Thread(
            target=self.server.run, kwargs={"sockets": [_TEST_SOCKET]}, daemon=True,
        )
        self.thread.start()
        # Ready means this suite's own server started; /health then
        # answers from it, on the socket it was handed.
        for _ in range(100):
            if not self.thread.is_alive():
                break
            if self.server.started:
                try:
                    resp = httpx.get(f"http://127.0.0.1:{TEST_PORT}/health", timeout=1.0)
                    if resp.status_code == 200:
                        return
                except httpx.TransportError:
                    pass
            time.sleep(0.1)
        raise RuntimeError(f"e2e test server failed to start on 127.0.0.1:{TEST_PORT}")

    def stop(self):
        self.server.should_exit = True
        if self.thread:
            self.thread.join(timeout=5)


@pytest.fixture(scope="session", autouse=True)
def test_server():
    """Start the FastAPI server for the entire test session.

    Schema is created via real Oxyde migrations before the server starts;
    the app's own lifespan (init_oxyde) then connects to that same file.
    """
    _run_async(_create_schema())
    server = _Server()
    server.start()
    yield server
    server.stop()
    shutil.rmtree(_db_dir, ignore_errors=True)
    shutil.rmtree(_CLI_HOME, ignore_errors=True)


@pytest.fixture(autouse=True)
def _no_session_identity(monkeypatch, tmp_path):
    """Session identity (CHT-1499) is off unless a test turns it on, so
    the CLAUDE_CODE_SESSION_ID of a Claude Code session running the
    suite cannot change which key a Client sends.

    The shell's Chaotic settings go too (CHT-1469): every CHAOTIC_*
    variable (server, key, token, team, project, profile, home) is
    dropped, the CLI's URL is this suite's server, its home is an empty
    directory, and each test runs from an empty directory outside the
    checkout, so neither a shell pointed at a real instance, a profile's
    stored key, nor a checkout's `.chaotic` file reaches a test."""
    monkeypatch.delenv("CLAUDE_CODE_SESSION_ID", raising=False)
    for name in [n for n in os.environ if n.startswith("CHAOTIC_")]:
        monkeypatch.delenv(name)
    monkeypatch.setenv("CHAOTIC_API_URL", TEST_BASE_URL)
    monkeypatch.setenv("CHAOTIC_HOME", _CLI_HOME)
    # A `.chaotic` in the checkout (the CLI reads one at the git root)
    # must not pick the team or project either (PR #591 re-review D).
    monkeypatch.chdir(tmp_path)


@pytest.fixture(autouse=True)
def reset_process_limits():
    """Each test starts with no /ws refusals (CHT-1635), signups or signup
    mails (CHT-1860, CHT-2259) counted: those caps are process-wide and
    would otherwise carry from one test to the next. The e2e server runs
    in this process, so this resets its state."""
    from app import ws_auth
    from app.services import sign_in_limits, signup_claim_service

    sign_in_limits.reset()
    ws_auth.reset_refusal_limits()
    for limiter in (signup_claim_service.signups_by_ip, signup_claim_service.signup_mails,
                    signup_claim_service.signup_mails_by_ip):
        limiter.clear()
    yield


def clear_db():
    """Delete every row, leaving the schema."""
    async def _clear_data():
        from oxyde import execute_raw
        rows = await execute_raw(
            # Not a "shadow" table: SQLite keeps the search index in those, and
            # emptying one breaks it. The index empties with the tickets.
            "SELECT name FROM pragma_table_list WHERE schema = 'main' AND type = 'table' "
            "AND name NOT LIKE 'sqlite_%' AND name != 'oxyde_migrations'"
        )
        await execute_raw("PRAGMA foreign_keys = OFF")
        try:
            for row in rows:
                await execute_raw(f'DELETE FROM "{row["name"]}"')
        finally:
            await execute_raw("PRAGMA foreign_keys = ON")

    _run_async(_clear_data())


@pytest.fixture(autouse=True)
def reset_db_between_tests():
    """Delete all data between tests for isolation."""
    yield
    clear_db()


# --- User creation ---

async def _create_user_in_db(email, name, password="testpassword123"):
    """Create a user directly in DB (needed to bootstrap auth tokens)."""
    return await OxydeUser.objects.create(
        email=email,
        hashed_password=get_password_hash(password),
        name=name,
    )


# --- Fixtures ---

@pytest.fixture
def test_user():
    return _run_async(_create_user_in_db("e2e@example.com", "E2E Test User"))


@pytest.fixture
def test_user2():
    return _run_async(_create_user_in_db("e2e2@example.com", "E2E Test User 2"))


@pytest.fixture
def auth_token(test_user):
    return create_access_token(data={"sub": test_user.id})


@pytest.fixture
def auth_token2(test_user2):
    return create_access_token(data={"sub": test_user2.id})


def _client_with(monkeypatch, token):
    """Through the test's own `monkeypatch`: a `patch` of the same names
    ends before what the test itself set, which then put the patched ones
    back for every later test (CHT-2486)."""
    monkeypatch.setattr("cli.client.get_api_url", lambda: TEST_BASE_URL)
    monkeypatch.setattr("cli.client.get_token", lambda: token)
    monkeypatch.setattr("cli.client.get_api_key", lambda: None)
    return Client()


@pytest.fixture
def api_client(auth_token, monkeypatch):
    """CLI Client authenticated as test_user, pointed at test server."""
    return _client_with(monkeypatch, auth_token)


@pytest.fixture
def api_client2(auth_token2, monkeypatch):
    """CLI Client authenticated as test_user2."""
    return _client_with(monkeypatch, auth_token2)


@pytest.fixture
def unauthenticated_client(monkeypatch):
    """CLI Client with no auth."""
    return _client_with(monkeypatch, None)


# --- Convenience fixtures that create data via the API ---

@pytest.fixture
def test_team(api_client):
    """Create a team via the API."""
    return api_client.create_team(name="E2E Team", key="E2E")


@pytest.fixture
def test_project(api_client, test_team):
    """Create a project via the API."""
    return api_client.create_project(
        team_id=test_team["id"], name="E2E Project", key="E2E"
    )
