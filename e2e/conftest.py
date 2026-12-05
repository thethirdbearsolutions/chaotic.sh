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

import pytest
from unittest.mock import patch
import httpx
import uvicorn

from app.main import app
from app.utils.security import get_password_hash, create_access_token
from app.oxyde_models.user import OxydeUser
from cli.client import Client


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

def _free_port() -> int:
    """A port nothing listens on now, so two e2e runs on one machine
    (parallel worktrees, two agents) do not collide (CHT-1469). The OS
    picks it; E2E_PORT overrides it."""
    import socket

    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


TEST_PORT = int(os.environ.get("E2E_PORT") or _free_port())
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
        self.thread = threading.Thread(target=self.server.run, daemon=True)
        self.thread.start()
        for _ in range(100):
            try:
                resp = httpx.get(f"http://127.0.0.1:{TEST_PORT}/health", timeout=1.0)
                if resp.status_code == 200:
                    return
            except (httpx.ConnectError, httpx.ReadError):
                time.sleep(0.1)
        raise RuntimeError("Test server failed to start")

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


@pytest.fixture(autouse=True)
def _no_session_identity(monkeypatch):
    """Session identity (CHT-1499) is off unless a test turns it on, so
    the CLAUDE_CODE_SESSION_ID of a Claude Code session running the
    suite cannot change which key a Client sends.

    The shell's Chaotic server and credentials go too (CHT-1469): a
    CHAOTIC_API_URL left pointing at a real instance would otherwise be
    where a CLI call that falls back on the environment sends its
    writes. Anything that does now reaches this suite's server."""
    monkeypatch.delenv("CHAOTIC_SESSION_IDENTITY", raising=False)
    monkeypatch.delenv("CLAUDE_CODE_SESSION_ID", raising=False)
    monkeypatch.setenv("CHAOTIC_API_URL", TEST_BASE_URL)
    for name in ("CHAOTIC_API_KEY", "CHAOTIC_TOKEN"):
        monkeypatch.delenv(name, raising=False)


@pytest.fixture(autouse=True)
def reset_ws_refusal_limits():
    """Each test starts with no /ws refusals counted (CHT-1635): the caps
    on refusals in flight and the refusal-log limiter are process-wide,
    and would otherwise carry from one test to the next. The e2e server
    runs in this process, so this resets its state."""
    from app import ws_auth

    ws_auth.reset_refusal_limits()
    yield


@pytest.fixture(autouse=True)
def reset_db_between_tests():
    """Delete all data between tests for isolation."""
    yield

    async def _clear_data():
        from oxyde import execute_raw
        rows = await execute_raw(
            "SELECT name FROM sqlite_master WHERE type='table' "
            "AND name NOT LIKE 'sqlite_%' AND name != 'oxyde_migrations'"
        )
        await execute_raw("PRAGMA foreign_keys = OFF")
        try:
            for row in rows:
                await execute_raw(f'DELETE FROM "{row["name"]}"')
        finally:
            await execute_raw("PRAGMA foreign_keys = ON")

    _run_async(_clear_data())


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


@pytest.fixture
def api_client(auth_token):
    """CLI Client authenticated as test_user, pointed at test server."""
    with patch('cli.client.get_api_url', return_value=TEST_BASE_URL), \
         patch('cli.client.get_token', return_value=auth_token), \
         patch('cli.client.get_api_key', return_value=None):
        yield Client()


@pytest.fixture
def api_client2(auth_token2):
    """CLI Client authenticated as test_user2."""
    with patch('cli.client.get_api_url', return_value=TEST_BASE_URL), \
         patch('cli.client.get_token', return_value=auth_token2), \
         patch('cli.client.get_api_key', return_value=None):
        yield Client()


@pytest.fixture
def unauthenticated_client():
    """CLI Client with no auth."""
    with patch('cli.client.get_api_url', return_value=TEST_BASE_URL), \
         patch('cli.client.get_token', return_value=None), \
         patch('cli.client.get_api_key', return_value=None):
        yield Client()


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
