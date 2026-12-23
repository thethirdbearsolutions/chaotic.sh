"""The suite cannot reach a real server (CHT-2413)."""
import os
import socket
import subprocess
import sys
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import httpx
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


def test_a_forgotten_mock_fails_its_test_even_when_the_code_shrugs(tmp_path):
    """The suite's own conftest, on a file whose test swallows the error."""
    tests = Path(__file__).parent
    (tmp_path / "conftest.py").write_text((tests / "conftest.py").read_text().replace(
        "Path(__file__).parent", f"Path({str(tests)!r})"))
    (tmp_path / "pytest.ini").write_text("[pytest]\nmarkers = server_down\n")
    (tmp_path / "test_it.py").write_text(
        "import httpx, pytest\n"
        "def shrug():\n"
        "    try: httpx.get('http://127.0.0.1:24267/api')\n"
        "    except httpx.HTTPError: pass\n"
        "def test_forgot(): shrug()\n"
        "@pytest.mark.server_down\n"
        "def test_meant_it(): shrug()\n"
    )
    out = subprocess.run([sys.executable, "-m", "pytest", "-q", "-p", "no:cacheprovider", str(tmp_path)],
                         cwd=tmp_path, capture_output=True, text=True, timeout=120).stdout
    assert "this test tried to connect to 127.0.0.1:24267: mock the call" in out, out
    assert "2 passed, 1 error" in out, out
