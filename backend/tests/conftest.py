"""Test configuration and fixtures.

Uses Oxyde ORM for all database operations. Each test gets a fresh
file-based SQLite database to ensure isolation.
"""
import logging
import os

# Before anything imports app.config: a bcrypt cost of 4 instead of the
# production 12 turns the ~250 ms fixture-user hash into ~1 ms. Verification
# is cost-agnostic, so every login test still exercises the real path
# (CHT-1413). setdefault, so an explicit environment wins.
os.environ.setdefault("BCRYPT_ROUNDS", "4")

import pytest
import pytest_asyncio
from unittest.mock import patch
from httpx import AsyncClient, ASGITransport

from app.db import write_guard
from app.utils.security import get_password_hash, create_access_token
from app.enums import TeamRole

# A write that nothing asked about fails the test, whoever makes it (CHT-2467).
write_guard.STRICT = True


# The test database is built by the real migration chain, once per session,
# into a template file that every test copies (CHT-1208). Until then the
# suite hand-maintained ~360 lines of CREATE TABLE that declared 44 ON DELETE
# CASCADE clauses production's migrations never had, so services could rely
# on cascades in tests that left orphans in production, and migrations
# 0001-0005 and 0009-0016 were never executed by any test.
_MIGRATIONS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), os.pardir, "migrations"))


def _build_schema_template(path: str) -> None:
    """Apply every migration to an empty SQLite file at `path` on a private
    event loop in a worker thread, so the session's Oxyde registry and the
    per-test loops never see the connection used to build it.

    Oxyde's registry is process-global: the builder registers `default`
    with overwrite=True and tears everything down with disconnect_all().
    So no Oxyde connection may be live in the process when it is called:
    the session fixture runs it before the first `db` test, and the guard
    in test_one_sqlite_per_file calls it from a test that uses no `db`
    (apply_migrations() only migrates `default`, so it cannot have a pool
    name of its own). A test that registers its own connection without
    going through `db` must call disconnect_all() itself, as
    test_bootstrap_empty_db does.
    """
    import asyncio
    import threading

    from .oxyde_files import leave_wal_mode

    async def _apply():
        from oxyde import AsyncDatabase, PoolSettings, disconnect_all
        from oxyde.migrations.executor import apply_migrations

        _db = AsyncDatabase(f"sqlite:///{path}", overwrite=True, settings=PoolSettings(max_connections=1))
        await _db.connect()
        import app.oxyde_models  # noqa: F401 -- register models before migrating
        try:
            await apply_migrations(migrations_dir=_MIGRATIONS_DIR)
            # Every test copies this file with Python's sqlite3, a second
            # SQLite library, and Oxyde's close can still be running when
            # disconnect_all() returns. Out of WAL mode there is no -shm or
            # -wal for the two to fight over (CHT-1491; tests/oxyde_files.py).
            await leave_wal_mode()
        finally:
            await disconnect_all()

    failure: list[BaseException] = []

    def _run():
        try:
            asyncio.run(_apply())
        except BaseException as e:  # surfaced below, on the calling thread
            failure.append(e)

    t = threading.Thread(target=_run, name="schema-template")
    t.start()
    t.join()
    if failure:
        raise failure[0]


@pytest.fixture(scope="session")
def schema_template(tmp_path_factory) -> str:
    """Path of a SQLite file carrying the fully migrated, empty schema."""
    path = str(tmp_path_factory.mktemp("schema") / "template.db")
    _build_schema_template(path)
    return path


def _copy_database(src: str, dst: str) -> None:
    """Snapshot `src` into `dst` through SQLite's backup API. `src` is the
    template, which the builder leaves in rollback-journal mode, so this
    second SQLite library never meets a WAL that Oxyde has open."""
    import sqlite3
    from contextlib import closing

    with closing(sqlite3.connect(src)) as source, closing(sqlite3.connect(dst)) as target:
        source.backup(target)


# And the write guard, whose refusal a best-effort caller may swallow (CHT-2467).
_PUSH_LOGGERS = ("app.services.push_sender", "app.db.transactions", "app.db.write_guard")
# ERROR records from those loggers during the current test.
push_errors: list[str] = []


class _PushErrorHandler(logging.Handler):
    def emit(self, record: logging.LogRecord) -> None:
        push_errors.append(f"{record.name}: {record.getMessage()}")


_push_error_handler = _PushErrorHandler(level=logging.ERROR)


@pytest.fixture(autouse=True)
def reset_ws_refusal_limits():
    """Each test starts with no /ws refusals counted (CHT-1635): the caps
    on refusals in flight and the refusal-log limiter are process-wide,
    and would otherwise carry from one test to the next."""
    from app import ws_auth

    ws_auth.reset_refusal_limits()
    yield


async def _assert_whoever_is_waited_on_was_told() -> None:
    """After every test with a database: whoever a ticket or a sprint waits
    on has an open inbox entry that says so, and nobody else does
    (CHT-2706). A test that writes such rows itself, or stops the telling
    on purpose, is marked ``asks_by_hand`` with the reason."""
    from .who_was_told import mismatches

    if wrong := await mismatches():
        pytest.fail(
            "the inbox and what waits on somebody (app/services/waits.py) don't agree:\n  " + "\n  ".join(wrong),
            pytrace=False)


@pytest_asyncio.fixture
async def db(request, monkeypatch, tmp_path, schema_template):
    """Initialize Oxyde with a fresh temp database for each test: a copy of
    the migrated template, so the schema under test IS the production
    schema (CHT-1208).

    It takes ``monkeypatch`` so that it ends first: what a test patched (which
    ritual a group draws, say) still stands for the checks after it.

    Yields None (kept as a fixture param for test signatures that
    reference 'db' even though Oxyde manages connections globally).
    """
    db_path = str(tmp_path / "test.db")
    db_url = f"sqlite:///{db_path}"
    _copy_database(schema_template, db_path)

    # Set env var so get_settings() picks it up for any code that reads it
    os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{db_path}"

    # Clear the cached settings so the new DATABASE_URL is picked up
    from app.config import get_settings
    get_settings.cache_clear()

    from oxyde import AsyncDatabase, PoolSettings, disconnect_all

    # Single connection: session-scoped PRAGMAs (foreign_keys OFF/ON in FK-corruption
    # tests) must hit the same connection as the statements they bracket.
    _db = AsyncDatabase(db_url, overwrite=True, settings=PoolSettings(max_connections=1))
    await _db.connect()

    # Import models so they register with Oxyde
    import app.oxyde_models  # noqa: F401

    # Monkey-patch QueryManager.create to re-fetch after insert so enum fields
    # are properly coerced by DbEnum validators (objects.create returns
    # raw strings for enum fields, objects.get runs validators).
    from oxyde.queries.manager import QueryManager
    _original_create = QueryManager.create

    async def _create_and_refetch(self, **kwargs):
        obj = await _original_create(self, **kwargs)
        # Re-fetch to run validators (especially DbEnum coercion)
        pk_field = "id"  # All our models use "id" as primary key
        pk_value = getattr(obj, pk_field, None)
        if pk_value is not None:
            try:
                return await self.get(**{pk_field: pk_value})
            except Exception:
                return obj  # Fall back to original if re-fetch fails
        return obj

    QueryManager.create = _create_and_refetch

    # Web Push (CHT-1605) never reaches the network from a test: a test
    # that registers a device gets a push service that accepts everything,
    # unless it installs its own (tests/test_push_sender.py).
    import httpx
    from app.services import push_sender
    push_sender._transport = httpx.MockTransport(lambda request: httpx.Response(201))
    # The push path and on-commit callbacks never raise into a request;
    # they log. Any ERROR they log fails the test that caused it, so a
    # bug there cannot hide behind a passing test (PR #357 review,
    # finding 6). A test that means to cause one clears push_errors.
    push_errors.clear()
    # The signup mail caps (CHT-2259) are in memory: each test starts empty.
    from app.services import signup_claim_service
    signup_claim_service.signup_mails.clear()
    signup_claim_service.signup_mails_by_ip.clear()
    signup_claim_service._last_logged.clear()
    signup_claim_service.signups_by_ip.clear()
    from app.services import sign_in_limits
    sign_in_limits.reset()
    for name in _PUSH_LOGGERS:
        logging.getLogger(name).addHandler(_push_error_handler)

    yield None

    # Deliveries still in flight finish against this database, not the next.
    try:
        await push_sender.drain()
    finally:
        push_sender._transport = None
        for name in _PUSH_LOGGERS:
            logging.getLogger(name).removeHandler(_push_error_handler)
    errors = list(push_errors)
    push_errors.clear()
    assert not errors, f"the push path or the write guard logged errors: {errors}"

    # Restore original create
    QueryManager.create = _original_create

    try:
        await _assert_revision_history_current()
        if not request.node.get_closest_marker("asks_by_hand"):
            await _assert_whoever_is_waited_on_was_told()
    finally:
        # disconnect_all clears the registry so the next test can register 'default'
        await disconnect_all()

        # Clean up env
        os.environ.pop("DATABASE_URL", None)
        get_settings.cache_clear()


REVISION_INVARIANTS = (
    # (what, SQL yielding one row per record whose newest revision does
    #  not match the live row). "IS NOT" is NULL-safe in SQLite.
    (
        "issue description",
        "SELECT i.identifier AS ref, r.version AS version "
        "FROM issues i JOIN issue_description_revisions r ON r.issue_id = i.id "
        "WHERE r.version = (SELECT MAX(version) FROM issue_description_revisions WHERE issue_id = i.id) "
        "AND r.description IS NOT i.description",
    ),
    (
        "document title/content",
        "SELECT d.id AS ref, r.version AS version "
        "FROM documents d JOIN document_revisions r ON r.document_id = d.id "
        "WHERE r.version = (SELECT MAX(version) FROM document_revisions WHERE document_id = d.id) "
        "AND (r.title IS NOT d.title OR r.content IS NOT d.content)",
    ),
)


async def _assert_revision_history_current() -> None:
    """Revision snapshot-on-edit is an invariant, not a convention
    (CHT-1340): after every test, each issue description and document
    body that has revision history at all must match its newest
    revision. A write path that changes the body without appending a
    revision leaves the live row ahead of its history, and any test
    that exercises the path fails here with the record named. Records
    with no revisions were created outside the services (a fixture's
    bare `objects.create`) and are not checked: v1 is written by the
    service create paths, so "no history" means "never went through
    them", not "history skipped".
    """
    from oxyde import execute_raw

    stale = []
    for what, sql in REVISION_INVARIANTS:
        try:
            rows = await execute_raw(sql)
        except Exception as e:
            if "no such table" in str(e):  # a test that dropped the tables
                continue
            raise
        stale.extend(f"{what} of {row['ref']} is ahead of revision v{row['version']}" for row in rows)
    assert not stale, (
        "Revision history is stale (CHT-1340): a write changed the body without "
        "snapshotting a revision -- " + "; ".join(stale)
    )


@pytest_asyncio.fixture
async def db_session(db):
    """Alias for db fixture -- kept for backward compatibility with tests
    that use db_session in their signature."""
    yield db


async def file_pool(busy_timeout_ms: int):
    """The test's database, on four connections instead of one."""
    from oxyde import AsyncDatabase, PoolSettings

    from app.config import get_settings

    url = get_settings().database_url.replace("sqlite+aiosqlite:///", "sqlite:///")
    pool = AsyncDatabase(
        url, overwrite=True, settings=PoolSettings(max_connections=4, sqlite_busy_timeout=busy_timeout_ms),
    )
    await pool.connect()
    return pool


@pytest_asyncio.fixture
async def pool_of_four(client):
    """The production shape: several connections, so writers meet on the
    database rather than on a busy pool, with the production busy timeout
    (Oxyde's 5000 ms)."""
    return await file_pool(5000)


@pytest_asyncio.fixture
async def client(db):
    """Create test HTTP client.

    Patches init_oxyde/close_oxyde to no-ops since the db fixture
    already initializes Oxyde, and patches apply_migrations since
    tables are already created.
    """
    from app.main import app

    async def noop_init():
        return None

    async def noop_close():
        pass

    async def noop_migrations(*args, **kwargs):
        return []

    with patch("app.main.init_oxyde", side_effect=noop_init), \
         patch("app.main.close_oxyde", side_effect=noop_close), \
         patch("oxyde.migrations.executor.apply_migrations", side_effect=noop_migrations):
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as ac:
            yield ac


@pytest_asyncio.fixture
async def test_user(db):
    """Create test user."""
    from app.oxyde_models.user import OxydeUser

    user = await OxydeUser.objects.create(
        email="test@example.com",
        hashed_password=get_password_hash("testpassword123"),
        name="Test User",
    )
    return user


@pytest_asyncio.fixture
async def test_user2(db):
    """Create second test user."""
    from app.oxyde_models.user import OxydeUser

    user = await OxydeUser.objects.create(
        email="test2@example.com",
        hashed_password=get_password_hash("testpassword123"),
        name="Test User 2",
    )
    return user


@pytest_asyncio.fixture
async def auth_headers(test_user):
    """Get authentication headers for test user."""
    token = create_access_token(data={"sub": test_user.id})
    return {"Authorization": f"Bearer {token}"}


@pytest_asyncio.fixture
async def auth_headers2(test_user2):
    """Get authentication headers for second test user."""
    token = create_access_token(data={"sub": test_user2.id})
    return {"Authorization": f"Bearer {token}"}


@pytest_asyncio.fixture
async def interactive_headers(auth_headers):
    """auth_headers plus the X-Chaotic-Interactive signal the CLI sends
    for a TTY session (CHT-1302). Human-account requests only get the
    ritual/estimate exemption when this is also present -- plain
    auth_headers now models a human account driven non-interactively
    (e.g. scripted/agent-as-human), which is gated like an agent."""
    return {**auth_headers, "X-Chaotic-Interactive": "1"}


@pytest_asyncio.fixture
async def test_team(db, test_user):
    """Create test team with test_user as owner."""
    from app.oxyde_models.team import OxydeTeam, OxydeTeamMember

    team = await OxydeTeam.objects.create(
        name="Test Team",
        key="TEST",
        description="A test team",
    )

    await OxydeTeamMember.objects.create(
        team_id=team.id,
        user_id=test_user.id,
        role=TeamRole.OWNER,
    )

    return team


@pytest_asyncio.fixture
async def user2_in_team(test_team, test_user2):
    """The second user as a member of the team, so they can be given work."""
    from app.oxyde_models.team import OxydeTeamMember

    await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id, role=TeamRole.MEMBER)
    return test_user2


@pytest_asyncio.fixture
async def test_project(db, test_team):
    """Create test project."""
    from app.oxyde_models.project import OxydeProject

    project = await OxydeProject.objects.create(
        team_id=test_team.id,
        name="Test Project",
        key="PROJ",
        description="A test project",
        color="#6366f1",
    )
    return project


@pytest_asyncio.fixture
async def test_issue(db, test_project, test_user):
    """Create test issue."""
    from app.oxyde_models.issue import OxydeIssue
    from oxyde import execute_raw

    # Increment issue_count on the project
    await execute_raw(
        "UPDATE projects SET issue_count = issue_count + 1 WHERE id = ?",
        [test_project.id],
    )
    # Refresh project to get updated count
    from app.oxyde_models.project import OxydeProject
    project = await OxydeProject.objects.get(id=test_project.id)
    number = project.issue_count

    issue = await OxydeIssue.objects.create(
        project_id=project.id,
        identifier=f"{project.key}-{number}",
        number=number,
        title="Test Issue",
        description="A test issue",
        creator_id=test_user.id,
    )
    return issue


@pytest_asyncio.fixture
async def test_sprint(db, test_project):
    """Create test sprint."""
    from app.oxyde_models.sprint import OxydeSprint

    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id,
        name="Sprint 1",
        description="First sprint",
    )
    return sprint


@pytest_asyncio.fixture
async def test_document(db, test_team, test_user):
    """Create test document."""
    from app.oxyde_models.document import OxydeDocument

    document = await OxydeDocument.objects.create(
        team_id=test_team.id,
        author_id=test_user.id,
        title="Test Document",
        content="Test content",
    )
    return document


@pytest_asyncio.fixture
async def test_label(db, test_team):
    """Create test label."""
    from app.oxyde_models.label import OxydeLabel

    label = await OxydeLabel.objects.create(
        team_id=test_team.id,
        name="Bug",
        color="#f85149",
        description="Bug label",
    )
    return label


@pytest_asyncio.fixture
async def agent_user(db, test_team):
    """Agent user on test_team (owner role for unrestricted access)."""
    from app.oxyde_models.user import OxydeUser
    from app.oxyde_models.team import OxydeTeamMember

    user = await OxydeUser.objects.create(
        email="agent@example.com",
        hashed_password=get_password_hash("testpassword123"),
        name="Agent User",
        is_agent=True,
        agent_team_id=test_team.id,
    )
    await OxydeTeamMember.objects.create(
        team_id=test_team.id,
        user_id=user.id,
        role=TeamRole.OWNER,
    )
    return user


@pytest_asyncio.fixture
async def agent_headers(agent_user):
    """Auth headers for agent user."""
    token = create_access_token(data={"sub": agent_user.id})
    return {"Authorization": f"Bearer {token}"}


@pytest_asyncio.fixture
async def make_ritual(db, test_project):
    """Factory for creating rituals with sensible defaults.

    Usage:
        ritual = await make_ritual(approval_mode=ApprovalMode.GATE)
        ritual = await make_ritual(
            trigger=RitualTrigger.TICKET_CLAIM,
            approval_mode=ApprovalMode.REVIEW,
            note_required=False,
        )
    """
    from app.oxyde_models.ritual import OxydeRitual
    from app.enums import RitualTrigger, ApprovalMode

    counter = {"n": 0}

    async def _make(
        name: str | None = None,
        prompt: str = "Did you do the thing?",
        trigger: "RitualTrigger" = RitualTrigger.TICKET_CLOSE,
        approval_mode: "ApprovalMode" = ApprovalMode.AUTO,
        note_required: bool = True,
        conditions: str | None = None,
        is_active: bool = True,
        **fields,
    ):
        counter["n"] += 1
        return await OxydeRitual.objects.create(
            project_id=test_project.id,
            name=name or f"ritual_{counter['n']}",
            prompt=prompt,
            trigger=trigger,
            approval_mode=approval_mode,
            note_required=note_required,
            conditions=conditions,
            is_active=is_active,
            **fields,
        )

    return _make


@pytest_asyncio.fixture
async def auto_close_ritual(make_ritual):
    """AUTO-mode TICKET_CLOSE ritual."""
    from app.enums import RitualTrigger, ApprovalMode
    return await make_ritual(
        name="auto_close",
        trigger=RitualTrigger.TICKET_CLOSE,
        approval_mode=ApprovalMode.AUTO,
    )


@pytest_asyncio.fixture
async def review_close_ritual(make_ritual):
    """REVIEW-mode TICKET_CLOSE ritual."""
    from app.enums import RitualTrigger, ApprovalMode
    return await make_ritual(
        name="review_close",
        trigger=RitualTrigger.TICKET_CLOSE,
        approval_mode=ApprovalMode.REVIEW,
    )


@pytest_asyncio.fixture
async def gate_close_ritual(make_ritual):
    """GATE-mode TICKET_CLOSE ritual."""
    from app.enums import RitualTrigger, ApprovalMode
    return await make_ritual(
        name="gate_close",
        trigger=RitualTrigger.TICKET_CLOSE,
        approval_mode=ApprovalMode.GATE,
    )


@pytest_asyncio.fixture
async def auto_claim_ritual(make_ritual):
    """AUTO-mode TICKET_CLAIM ritual."""
    from app.enums import RitualTrigger, ApprovalMode
    return await make_ritual(
        name="auto_claim",
        trigger=RitualTrigger.TICKET_CLAIM,
        approval_mode=ApprovalMode.AUTO,
    )


@pytest_asyncio.fixture
async def review_claim_ritual(make_ritual):
    """REVIEW-mode TICKET_CLAIM ritual."""
    from app.enums import RitualTrigger, ApprovalMode
    return await make_ritual(
        name="review_claim",
        trigger=RitualTrigger.TICKET_CLAIM,
        approval_mode=ApprovalMode.REVIEW,
    )


@pytest_asyncio.fixture
async def gate_claim_ritual(make_ritual):
    """GATE-mode TICKET_CLAIM ritual."""
    from app.enums import RitualTrigger, ApprovalMode
    return await make_ritual(
        name="gate_claim",
        trigger=RitualTrigger.TICKET_CLAIM,
        approval_mode=ApprovalMode.GATE,
    )


@pytest_asyncio.fixture
async def captured_broadcasts(db, monkeypatch):
    """Capture all WebSocket broadcasts as a list of (team_id, message) tuples.

    Tests assert against this list to verify state transitions emit the
    expected events without depending on a real WebSocket connection.
    Afterwards every captured envelope is checked for its routing tags
    (``tests/broadcast_tags.py``, CHT-1840): a broadcast tagged with no
    project, or the wrong one, fails the test that made it.
    """
    from tests.broadcast_tags import assert_tagged

    captured: list[tuple[str, dict]] = []

    async def _capture(team_id: str, message: dict):
        captured.append((team_id, message))

    monkeypatch.setattr("app.websocket.manager.broadcast_to_team", _capture)
    yield captured
    await assert_tagged([message for _team_id, message in captured])


@pytest.fixture(scope="session")
def storage():
    """An S3 server with one user, to whom alone it answers.
    Here, so that there is one of it: a second could not make its user."""
    import boto3
    from moto import settings as moto_settings
    from moto.core.authorization import ActionAuthenticatorMixin
    from moto.server import ThreadedMotoServer

    server = ThreadedMotoServer(ip_address="127.0.0.1", port=0, verbose=False)
    server.start()
    url = "http://%s:%s" % server.get_host_and_port()
    root = {"region_name": "us-east-1", "endpoint_url": url, "aws_access_key_id": "a", "aws_secret_access_key": "b"}
    iam = boto3.client("iam", **root)
    iam.create_user(UserName="chaotic")
    iam.put_user_policy(
        UserName="chaotic", PolicyName="files",
        PolicyDocument='{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":"s3:*","Resource":"*"}]}',
    )
    key = iam.create_access_key(UserName="chaotic")["AccessKey"]
    user = {**root, "aws_access_key_id": key["AccessKeyId"], "aws_secret_access_key": key["SecretAccessKey"]}
    boto3.client("s3", **root).create_bucket(Bucket="files")
    ActionAuthenticatorMixin.request_count = 0
    before, moto_settings.INITIAL_NO_AUTH_ACTION_COUNT = moto_settings.INITIAL_NO_AUTH_ACTION_COUNT, 0
    yield user
    moto_settings.INITIAL_NO_AUTH_ACTION_COUNT = before
    server.stop()
