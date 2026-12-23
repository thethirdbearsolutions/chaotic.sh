"""Shared fixtures for CLI tests (CHT-736).

Provides composable fixtures that eliminate duplicated setup across test files:
- _FakeAPIError: Real exception class for when cli.client is mocked
- cli_runner: Click test runner with CHAOTIC_PROFILE set
- mock_client_module: MagicMock with APIError attached
- patched_client: Patches sys.modules with mock client
- patched_auth: Patches get_token, get_current_team, get_api_key
- patched_project: Patches scope.get_current_project
"""
import atexit
import os
import shutil
import sys
import tempfile
from pathlib import Path

import pytest
from unittest.mock import patch, MagicMock
from click.testing import CliRunner

# The suite runs on developers' machines as the CI gate (CHT-2140), where
# ~/.chaotic holds real profiles and maybe a real server install, and
# CHAOTIC_* variables may name a server and a key. Point HOME at an empty
# directory before any cli module computes a path from it, and drop every
# one of those variables, so no test reads (or writes) them.
_temp = tempfile.mkdtemp(prefix="chaotic-cli-tests-")  # one in each xdist worker
_pid = os.getpid()  # not a fork's to remove
atexit.register(lambda: os.getpid() == _pid and shutil.rmtree(_temp, ignore_errors=True))
_HOME = Path(_temp, "home")
_HOME.mkdir()
os.environ["HOME"] = str(_HOME)
for _name in [n for n in os.environ if n.startswith("CHAOTIC_")]:
    del os.environ[_name]

# And no test reaches a server it did not start, here or in a Python it
# runs (CHT-2413), or writes the checkout's own .chaotic (CHT-2370).
_GUARD_DIR = str(Path(__file__).parent / "network_guard")
sys.path.insert(0, _GUARD_DIR)
import network_guard  # noqa: E402

network_guard.install(os.path.join(_temp, "refused"))
os.environ["PYTHONPATH"] = os.pathsep.join(filter(None, [_GUARD_DIR, os.environ.get("PYTHONPATH")]))


def _refused(server_down=False) -> str:
    """What the guard refused since this was last asked, and what to do
    about it, or ''. A server that is down is no excuse to write the
    checkout."""
    refused = [r for r in network_guard.take() if r["checkout"] or not server_down]
    if not refused:
        return ""
    advice = [text for text, wanted in (
        ("mock the call (CHT-2413)", any(not r["checkout"] for r in refused)),
        ("run it in a temporary folder (CHT-2370)", any(r["checkout"] for r in refused)),
    ) if wanted]
    return ", ".join(dict.fromkeys(
        r["what"]
        + (" in another process" if r["pid"] != os.getpid() else "")
        + (f" in thread {r['thread']}, which an earlier test may have left" if r["thread"] else "")
        for r in refused
    )) + ": " + " and ".join(advice)


@pytest.fixture(autouse=True)
def _no_forgotten_mock(request):
    """A call the guard refused fails the test that made it, however well
    the code under test copes with a server that is down. A test of just
    that says so with ``@pytest.mark.server_down``: still refused."""
    before = _refused()
    if before:
        pytest.fail(f"before this test, in a wider fixture, an import or a thread left running, "
                    f"something tried to {before}", pytrace=False)
    yield
    tried = _refused(server_down=request.node.get_closest_marker("server_down"))
    if tried:
        pytest.fail(f"this test tried to {tried}", pytrace=False)


_late_in_workers = []


def pytest_sessionfinish(session):
    """What was refused after the last test looked. xdist ignores the exit
    status of a worker, so a worker hands it on and the run fails."""
    late = ", ".join(filter(None, [_refused(), *_late_in_workers]))
    if not late:
        return
    if hasattr(session.config, "workeroutput"):
        session.config.workeroutput["refused_late"] = late
        return
    print(f"\nafter the last test, something tried to {late}", file=sys.stderr)
    session.exitstatus = pytest.ExitCode.TESTS_FAILED


@pytest.hookimpl(optionalhook=True)  # xdist's
def pytest_testnodedown(node):
    _late_in_workers.append(getattr(node, "workeroutput", {}).get("refused_late"))


@pytest.fixture(autouse=True)
def _empty_working_directory(tmp_path_factory):
    """The CLI reads and writes the ``.chaotic`` of the checkout it runs
    in, a developer's own: with a server and a key in it perhaps, and the
    suite used to overwrite its team and project (CHT-2413). Not through
    monkeypatch, whose undo() would lead back there."""
    before = os.getcwd()
    os.chdir(tmp_path_factory.mktemp("cwd"))
    yield
    os.chdir(before)


# The real ones: a test may have its own in place still.
_rmtree, _unlink = shutil.rmtree, os.unlink


@pytest.fixture(autouse=True)
def _signed_out(monkeypatch):
    """Every test starts signed out, on the default profile (CHT-2370). The
    paths under ~/.chaotic are worked out once, at import, so the home stays
    the same folder and is emptied, after each test: what cannot be removed
    then fails the test that left it. A login or a CHAOTIC_* variable from a
    wider fixture lasts for one test."""
    from cli import config
    monkeypatch.setattr(config, "_current_profile", None)
    yield
    for name in [n for n in os.environ if n.startswith("CHAOTIC_")]:
        del os.environ[name]  # set past monkeypatch
    _HOME.mkdir(exist_ok=True)
    for left in _HOME.iterdir():  # ours, whatever $HOME says by now
        if left.is_dir() and not left.is_symlink():
            _rmtree(left)
        else:
            _unlink(left)


@pytest.fixture(autouse=True)
def _client_as_it_was():
    """Tests assign mocks on the one ``cli.main.client`` every file shares.
    Left there, they answered for a later test that forgot its own, which
    then passed in the suite and called the server when run alone
    (CHT-1391, CHT-2413)."""
    main = sys.modules.get("cli.main")
    before = dict(vars(main.client)) if main else {}
    yield
    # Looked up again: this test may have been the first to import it.
    main = main or sys.modules.get("cli.main")
    if main:
        vars(main.client).clear()
        vars(main.client).update(before)


class _FakeAPIError(Exception):
    """Fake APIError for testing when cli.client is mocked. Takes the real
    one's keyword arguments, so code that re-raises an APIError with more
    context works under it too."""

    def __init__(self, message="", status_code=None, detail=None, error_code=None):
        super().__init__(message)
        self.status_code = status_code
        self.detail = detail
        self.error_code = error_code


@pytest.fixture(autouse=True)
def _no_session_identity(monkeypatch):
    """Session identity (CHT-1499) is off unless a test turns it on: a
    developer's own CHAOTIC_SESSION_IDENTITY, or the CLAUDE_CODE_SESSION_ID
    of the Claude Code session running the suite, must not change what
    the CLI sends."""
    monkeypatch.delenv("CHAOTIC_SESSION_IDENTITY", raising=False)
    monkeypatch.delenv("CLAUDE_CODE_SESSION_ID", raising=False)


@pytest.fixture(autouse=True)
def _no_process_team(monkeypatch):
    """The in-memory default teams (CHT-1687) never carry over from one
    test to the next."""
    from cli import config, scope
    monkeypatch.setattr(scope, "_process_teams", {})
    monkeypatch.setattr(scope, "_only_teams", {})
    # The CLI's defaults and the environment's choice (CHT-1950) neither.
    monkeypatch.setattr(scope, "_process_projects", {})
    monkeypatch.setattr(scope, "_key_projects", {})
    monkeypatch.setattr(scope, "_known_me", {})
    monkeypatch.setattr(scope, "_env_teams", {})
    monkeypatch.setattr(scope, "_env_projects", {})
    monkeypatch.setattr(scope, "_env_project_teams", {})
    monkeypatch.setattr(scope, "_env_failures", {})
    monkeypatch.setattr(scope, "_saved_projects", {})
    monkeypatch.setattr(scope, "_key_projects_gone", {})
    monkeypatch.setattr(config, "_profile_source", None)
    # A --help run's deferred profile check (CHT-2185) never outlives it.
    monkeypatch.setattr(config, "_ambiguity_deferred", False)
    monkeypatch.delenv(scope.TEAM_ENV, raising=False)
    monkeypatch.delenv(scope.PROJECT_ENV, raising=False)


@pytest.fixture(autouse=True)
def _staging_in_tmp(monkeypatch, tmp_path_factory):
    """`system upgrade` prepares the target in a staging checkout
    (CHT-1969). No test may reach the real ~/.chaotic/staging, which
    prepare_release() may delete and recreate."""
    from cli import system
    monkeypatch.setattr(system, "STAGING_DIR", tmp_path_factory.mktemp("staging-root") / "staging")


@pytest.fixture(autouse=True)
def _upgrade_lock_in_tmp(monkeypatch, tmp_path_factory):
    """`system upgrade` holds ~/.chaotic/upgrade.lock (CHT-1977). Each test
    gets its own, and none leaves it held for the next."""
    from cli import system
    monkeypatch.setattr(system, "UPGRADE_LOCK", tmp_path_factory.mktemp("upgrade-lock") / "upgrade.lock")
    # What a killed upgrade leaves for the next one (CHT-2369).
    monkeypatch.setattr(system, "UPGRADE_JOURNAL", system.UPGRADE_LOCK.with_name("upgrade-in-progress.json"))
    system.release_upgrade_lock()
    yield
    system.release_upgrade_lock()


@pytest.fixture(autouse=True)
def _no_socket_activation_by_default(monkeypatch, tmp_path_factory):
    """Service-file tests written before socket activation (CHT-1970)
    expect the classic unit whether or not this machine has flock(1).
    tests/test_socket_activation.py opts in."""
    from cli import system
    monkeypatch.setattr(system, "socket_activation_supported", lambda: False)
    gate_dir = tmp_path_factory.mktemp("gate")
    monkeypatch.setattr(system, "DEPLOY_GATE", gate_dir / "deploy.lock")
    monkeypatch.setattr(system, "DEPLOY_HOLD", gate_dir / "deploy.hold")
    monkeypatch.setattr(system, "STOPPED_BY_HAND", gate_dir / "stopped-by-hand")
    # A developer's own socket-activated install must not make older
    # tests take the gated paths (PR #510 review).
    monkeypatch.setattr(system, "get_socket_file_path", lambda: gate_dir / "no-such.socket")
    system.release_deploy_gate()


@pytest.fixture(autouse=True)
def _no_staging_by_default(monkeypatch):
    """Upgrade tests written before staging (CHT-1969) see the old
    behaviour, everything in the stopped window, whatever this machine
    has on PATH. tests/test_upgrade_staging.py opts in."""
    from cli import system
    monkeypatch.setattr(system, "prepare_release",
                        lambda target_commit: system.PreparedRelease(True, "staging off in tests"))


@pytest.fixture(autouse=True)
def _no_cli_reinstall_after_upgrade(monkeypatch):
    """The upgrade reinstalls the CLI after the new server is up
    (CHT-2000). Tests that mock run_migrations would otherwise run the
    real `uv tool install`; this one succeeds, as run_migrations' mock
    used to. Tests of that step use REAL_REINSTALL_CLI_AFTER_UPGRADE."""
    from cli import system

    def fake(progress):
        progress["cli_reinstall_started"] = True
        progress["cli_installed"] = True
        progress.setdefault("cli_path_warning", None)
        return True, "CLI reinstalled (tests)", False
    monkeypatch.setattr(system, "_reinstall_cli_after_upgrade", fake)
    # An already-current upgrade checks the installed CLI against the
    # checkout; never against this machine's real uv tool.
    monkeypatch.setattr(system, "_installed_cli_is_stale", lambda: False)


@pytest.fixture
def cli_runner():
    """Create a Click test runner with profile set."""
    return CliRunner(env={'CHAOTIC_PROFILE': 'default'})


@pytest.fixture
def mock_client_module():
    """Create a mock client module with APIError attached."""
    mock_mod = MagicMock()
    mock_mod.APIError = _FakeAPIError
    # A person's key, which has no project of its own.
    mock_mod.client.get_me.return_value = {"id": "u-1", "is_agent": False}
    # No quota reading (CHT-2371): `issue ready` and `issue start` add no line.
    mock_mod.client.get_quota.return_value = {"line": None, "stale": False}
    mock_mod.client.get_pace.return_value = {"paces": [], "note": None}
    return mock_mod


@pytest.fixture
def patched_client(mock_client_module, _client_as_it_was):
    """Patch sys.modules with mock client module.

    On exit ``patch.dict`` drops every module imported during the test
    (``cli.main`` among them) from ``sys.modules``, but the import also set
    it as an attribute of its parent package, and that attribute survives.
    On Python 3.10, ``mock.patch('cli.main.get_token')`` resolves its target
    through those attributes, so the next test's ``patched_auth`` patched
    the stale ``cli.main`` while the test's own ``from cli.main import cli``
    re-imported a fresh, unpatched one: "Not authenticated" for every test
    after a file's first, unless an earlier file had imported ``cli.main``
    for good (CHT-1825). 3.11+ resolves through ``sys.modules`` and never
    saw it. Unbind the ``cli.*`` submodules ``patch.dict`` removed so both
    agree again; other packages' attributes are left as they were.
    """
    main = sys.modules.get("cli.main")
    if main:
        # Already imported, so bound to the client it was imported with:
        # mock every call of that one, or this fixture mocks nothing.
        # _client_as_it_was takes them away again. dir(): most are Routes'.
        for name in dir(type(main.client)):
            if callable(getattr(type(main.client), name)) and not name.startswith("_"):
                setattr(main.client, name, getattr(mock_client_module.client, name))
    with patch.dict('sys.modules', {'cli.client': mock_client_module}):
        before = set(sys.modules)
        yield mock_client_module
        added = {name: sys.modules[name] for name in set(sys.modules) - before
                 if name.startswith('cli.')}
    for name, module in added.items():
        parent_name, _, child = name.rpartition('.')
        parent = sys.modules.get(parent_name)
        if parent is not None and name not in sys.modules \
                and getattr(parent, child, None) is module:
            delattr(parent, child)


@pytest.fixture
def quiet_client(_client_as_it_was):
    """For a file that mocks single calls of the real ``cli.main.client``:
    the reads many commands add to their own work, with nothing to say. A
    person's key (so no project of its own), no quota line, a project
    without an estimate scale. Every other call is still the test's."""
    from cli.main import client

    client.get_me = MagicMock(return_value={"id": "u-1", "is_agent": False})
    client.get_quota = MagicMock(return_value={"line": None, "stale": False})
    client.get_project = MagicMock(return_value={"id": "test-project-123"})


# These two patch through monkeypatch, not patch(): a test that also
# monkeypatches one of the same names (cli.main.get_token, say) then
# unwinds in order. With patch() here, monkeypatch, set up first by the
# autouse fixtures, was undone last and put back the MagicMock it had
# saved, so a later test in the run saw a stale mock (CHT-2156).
@pytest.fixture
def patched_auth(monkeypatch):
    """Patch auth functions (get_token, get_current_team, get_api_key)."""
    monkeypatch.setattr('cli.main.get_token', MagicMock(return_value='fake-token'))
    monkeypatch.setattr('cli.main.get_current_team', MagicMock(return_value='test-team-123'))
    monkeypatch.setattr('cli.main.get_api_key', MagicMock(return_value=None))
    yield


@pytest.fixture
def patched_project(monkeypatch):
    """Patch the current project, asked for with and without its check."""
    monkeypatch.setattr('cli.main.get_current_project', MagicMock(return_value='test-project-123'))
    monkeypatch.setattr('cli.main.chosen_project', MagicMock(return_value='test-project-123'))
    yield
