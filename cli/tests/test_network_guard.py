"""The suite cannot reach a real server (CHT-2413)."""
import os
import shutil
import socket
import subprocess
import sys
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import httpx
import network_guard
import pytest

from cli import config
from cli.client import Client

pytestmark = pytest.mark.server_down


class _Server(BaseHTTPRequestHandler):
    heard = []

    def do_POST(self):
        self.heard.append(self.path)
        self.send_response(200)
        self.send_header("Content-Length", "2")
        self.end_headers()
        self.wfile.write(b"{}")

    def log_message(self, *args):
        pass


# A server in a process of its own, as a developer's real one is.
_ANOTHER_PROCESS = """
import http.server, sys
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        print("heard", self.path, flush=True)
        self.send_response(200); self.send_header("Content-Length", "2"); self.end_headers(); self.wfile.write(b"{}")
    def log_message(self, *a): pass
s = http.server.HTTPServer(("127.0.0.1", 0), H)
print(s.server_port, flush=True)
s.serve_forever()
"""


@pytest.fixture
def real_server():
    """Someone else's server on this machine, and what it heard."""
    process = subprocess.Popen([sys.executable, "-c", _ANOTHER_PROCESS], stdout=subprocess.PIPE, text=True)
    process.port = int(process.stdout.readline())

    def heard():
        process.terminate()
        return process.stdout.read()
    process.heard = heard
    yield process
    process.kill()
    process.wait()


def test_a_forgotten_write_never_arrives(real_server, monkeypatch):
    monkeypatch.setenv("CHAOTIC_API_URL", f"http://127.0.0.1:{real_server.port}/api")
    monkeypatch.setenv("CHAOTIC_API_KEY", "ck_real")
    with pytest.raises(httpx.ConnectError):
        Client()._request("POST", "/issues", {"title": "oops"})
    assert real_server.heard() == ""


def test_nor_from_a_python_the_test_starts(real_server):
    code = f"import httpx; httpx.post('http://127.0.0.1:{real_server.port}/api/issues')"
    child = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, timeout=60)
    assert child.returncode != 0 and "blocked by cli/tests/network_guard" in child.stderr
    assert real_server.heard() == ""


def test_nor_through_a_proxy(real_server, monkeypatch):
    monkeypatch.setenv("HTTP_PROXY", f"http://127.0.0.1:{real_server.port}")
    with pytest.raises(httpx.ConnectError):
        httpx.post("http://chaotic.example.com/api/issues")
    assert real_server.heard() == ""


def test_undoing_every_patch_does_not_undo_it(real_server, monkeypatch):
    monkeypatch.undo()
    with socket.socket() as sock, pytest.raises(ConnectionRefusedError, match="network_guard"):
        sock.connect(("127.0.0.1", real_server.port))
    with socket.socket() as sock, pytest.raises(ConnectionRefusedError, match="network_guard"):
        sock.connect_ex(("127.0.0.1", real_server.port))


def test_a_name_is_not_even_looked_up():
    with pytest.raises(socket.gaierror, match="network_guard"):
        socket.getaddrinfo("chaotic.example.com", 443)


def test_a_tests_own_server_is_reached():
    server = HTTPServer(("127.0.0.1", 0), _Server)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        assert httpx.post(f"http://127.0.0.1:{server.server_port}/mine", trust_env=False).status_code == 200
        assert _Server.heard == ["/mine"]
    finally:
        server.shutdown()
        server.server_close()


def test_the_machines_own_settings_are_not_read():
    assert not [n for n in os.environ if n.startswith("CHAOTIC_")]
    assert config.find_local_config() is None
    assert list(Path.cwd().iterdir()) == []
    assert config.get_api_key() is None and config.get_token() is None


@pytest.mark.parametrize("flags, env", [
    (["-I"], None), (["-E"], None), (["-S"], None), (["-uI"], None), ([], {"PATH": os.environ["PATH"]}),
])
def test_a_python_the_guard_cannot_reach_is_not_started(flags, env):
    with pytest.raises(PermissionError, match="network_guard"):
        subprocess.run([sys.executable, *flags, "-c", "pass"], env=env)


def test_nor_by_the_lower_level_calls():
    with pytest.raises(PermissionError, match="network_guard"):
        os.posix_spawn(sys.executable, [sys.executable, "-I", "-c", "pass"], os.environ)
    with pytest.raises(PermissionError, match="network_guard"):
        os.execve(sys.executable, [sys.executable, "-c", "pass"], {})


def test_other_programs_and_flags_that_mean_something_else_start():
    # -I here is the script's own, and a program that is not Python.
    subprocess.run([sys.executable, "-c", "pass", "-I"], check=True)
    subprocess.run(["true", "-I"], env={"PATH": os.environ["PATH"]}, check=True)


def test_the_same_port_number_elsewhere_is_not_the_tests_own(real_server):
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as mine:
        mine.bind(("127.0.0.1", real_server.port))
        with pytest.raises(httpx.ConnectError):
            httpx.post(f"http://127.0.0.1:{real_server.port}/api", trust_env=False)
    assert real_server.heard() == ""


SHRUG = """
import httpx, pytest, subprocess, sys, threading, time
def shrug():
    try: httpx.get('http://127.0.0.1:24267/api', trust_env=False)
    except httpx.HTTPError: pass
"""
TRIED = "tried to connect to 127.0.0.1:24267"


def _run_suite(tmp_path, body, *args):
    """The suite's own conftest, over a file of tests that swallow the
    error themselves."""
    tests = Path(__file__).parent
    (tmp_path / "conftest.py").write_text((tests / "conftest.py").read_text().replace(
        "Path(__file__).parent", f"Path({str(tests)!r})"))
    (tmp_path / "pytest.ini").write_text("[pytest]\nmarkers = server_down\n")
    (tmp_path / "test_it.py").write_text(SHRUG + body)
    run = subprocess.run([sys.executable, "-m", "pytest", "-q", "-p", "no:cacheprovider", *args, str(tmp_path)],
                         cwd=tmp_path, capture_output=True, text=True, timeout=120)
    return run.returncode, run.stdout + run.stderr


def test_a_forgotten_mock_fails_its_test_even_when_the_code_shrugs(tmp_path):
    code, out = _run_suite(tmp_path, """
def test_forgot(): shrug()
@pytest.mark.server_down
def test_meant_it(): shrug()
""")
    assert f"this test {TRIED}: mock the call" in out, out
    assert "2 passed, 1 error" in out and code, out


def test_so_does_one_in_a_child_that_shrugs(tmp_path):
    code, out = _run_suite(tmp_path, """
def test_forgot(): subprocess.run([sys.executable, '-c', 'import test_it; test_it.shrug()'], cwd=__file__[:-10], check=True)
""")
    assert f"this test {TRIED} in another process: mock the call" in out, out
    assert "1 passed, 1 error" in out and code, out


@pytest.mark.parametrize("body", [
    "shrug()\ndef test_innocent(): pass\n",
    "@pytest.fixture(scope='module')\ndef wide(): shrug()\ndef test_innocent(wide): pass\n",
], ids=["import", "wider-fixture"])
def test_so_does_one_made_before_any_test(tmp_path, body):
    code, out = _run_suite(tmp_path, body)
    assert f"before this test, in a wider fixture, an import or a thread left running, something {TRIED}" in out, out
    assert code, out


@pytest.mark.parametrize("args", [[], ["-n", "2"]], ids=["serial", "workers"])
def test_so_does_one_from_a_thread_after_the_last_test(tmp_path, args):
    code, out = _run_suite(tmp_path, """
def test_leaves_a_thread(): threading.Thread(target=lambda: (time.sleep(0.3), shrug())).start()
def pytest_unused(): pass
@pytest.fixture(scope='session', autouse=True)
def outlast():
    yield
    time.sleep(1)
""", *args)
    assert f"after the last test, something {TRIED} in thread" in out, out
    assert "1 passed" in out and code, out


def test_a_mock_left_on_the_shared_client_does_not_answer_for_the_next_test(tmp_path):
    """The first test is also the first to import cli.main."""
    code, out = _run_suite(tmp_path, """
def test_mocks(quiet_client):
    from cli.main import client
    assert client.get_me()['id'] == 'u-1'
def test_forgot():
    from cli.main import client
    try: client.get_me()
    except Exception: pass
""")
    assert "2 passed, 1 error" in out and "this test tried to connect" in out and code, out


# Opened to write but neither created nor emptied: harmless if the guard is gone.
WRITE = """
CONFIG = %r
def write(path=CONFIG): os.close(os.open(path, os.O_WRONLY))
""" % str(Path(__file__).resolve().parents[2] / ".chaotic")


def test_a_test_that_writes_the_checkouts_config_fails(tmp_path):
    """CHT-2370: git ignores the file, so nothing else would show it."""
    code, out = _run_suite(tmp_path, "import os" + WRITE + """
@pytest.mark.server_down  # no excuse for this one
def test_shrugs():
    try: write()
    except PermissionError: pass
def test_innocent(): pass
""")
    assert "this test tried to change" in out and "run it in a temporary folder (CHT-2370)" in out, out
    assert "mock the call" not in out
    assert "2 passed, 1 error" in out and code, out


def test_so_does_one_in_a_child_or_by_a_relative_path(tmp_path):
    code, out = _run_suite(tmp_path, "import os" + WRITE + """
def test_child(): subprocess.run([sys.executable, '-c', 'import test_it; test_it.write()'], cwd=__file__[:-10])
def test_relative():
    os.chdir(os.path.dirname(CONFIG))
    try: write('.chaotic')
    except PermissionError: pass
""")
    assert ".chaotic in another process: run it" in out, out
    assert "2 passed, 2 errors" in out and code, out


def test_reading_it_and_writing_ones_own_are_fine(tmp_path):
    code, out = _run_suite(tmp_path, "import os" + WRITE + """
def test_fine():
    try: open(CONFIG).close()
    except FileNotFoundError: pass
    open('.chaotic', 'w').close(); os.rename('.chaotic', 'x'); os.rename('x', '.chaotic'); os.remove('.chaotic')
""")
    assert "1 passed" in out and not code, out


def test_the_checkouts_configs_are_the_ones_a_command_would_write():
    cli_dir = Path(__file__).resolve().parents[1]
    assert network_guard._CHECKOUT_CONFIGS == {
        str(folder / ".chaotic") for folder in (cli_dir.parent, cli_dir, cli_dir / "tests")}


@pytest.fixture
def stand_in(tmp_path, monkeypatch):
    """A folder guarded as the checkout is, for calls that would harm a
    developer's own file if the guard were gone."""
    config_file = tmp_path / "checkout" / ".chaotic"
    config_file.parent.mkdir()
    config_file.write_text("{}")
    monkeypatch.setattr(network_guard, "_CHECKOUT_CONFIGS", {str(config_file.resolve())})
    yield config_file
    network_guard.take()


@pytest.mark.parametrize("change", [
    lambda c: c.write_text("x"),
    lambda c: c.open("a"),
    lambda c: c.unlink(),
    lambda c: c.rename(c.with_name("moved")),
    lambda c: os.replace(c.with_name("another"), c),
    lambda c: c.mkdir(),
], ids=["write", "append", "remove", "rename", "replace", "mkdir"])
def test_every_way_to_change_it_is_refused(stand_in, change):
    with pytest.raises(PermissionError, match="blocked by cli/tests/network_guard"):
        change(stand_in)
    assert stand_in.read_text() == "{}"
    assert [r["checkout"] for r in network_guard.take()] == [True]


def test_the_clis_own_write_is_refused(stand_in, monkeypatch):
    """It copes with a folder it may not write, so only the record tells."""
    monkeypatch.chdir(stand_in.parent)
    config.save_local_config({"team_id": "t"})
    assert stand_in.read_text() == "{}"
    assert [r["checkout"] for r in network_guard.take()] == [True]


def test_clearing_a_temporary_folder_from_the_checkout_is_fine(stand_in, monkeypatch, tmp_path):
    mine = tmp_path / "mine"
    mine.mkdir()
    (mine / ".chaotic").write_text("{}")
    monkeypatch.chdir(stand_in.parent)
    shutil.rmtree(mine)
    assert not network_guard.take()


def test_a_login_ends_with_its_test(tmp_path):
    code, out = _run_suite(tmp_path, """
import os
from cli import config
def test_signs_in(monkeypatch):
    monkeypatch.setattr('shutil.rmtree', lambda *a, **k: None)
    config.set_profile('work'); config.set_token('t'); assert config.get_token() == 't'
    os.environ['CHAOTIC_API_KEY'] = 'k'
def test_after():
    assert config.get_profile() is None and not config.GLOBAL_CONFIG_DIR.exists()
    assert 'CHAOTIC_API_KEY' not in os.environ
""")
    assert "2 passed" in out and not code, out
