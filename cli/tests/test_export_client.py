"""The client's streaming export download on the wire (CHT-2113)."""
import io

import httpx
import pytest

import cli.client as client_mod
from cli.client import APIError, Client


@pytest.fixture
def server(monkeypatch):
    class Server:
        seen = []
        answer = staticmethod(lambda request: httpx.Response(200, content=b""))

    real = httpx.Client
    monkeypatch.setattr(client_mod.httpx, "Client",
                        lambda **kw: real(transport=httpx.MockTransport(lambda r: (Server.seen.append(r), Server.answer(r))[1]), **kw))
    monkeypatch.setattr(client_mod, "get_api_url", lambda: "http://chaotic.test/api")
    monkeypatch.setattr(client_mod, "get_token", lambda: "tok")
    monkeypatch.setattr(client_mod, "get_api_key", lambda: None)
    Server.seen = []
    return Server


def test_streams_the_body_into_the_file(server):
    body = b"x" * 300_000
    server.answer = staticmethod(lambda r: httpx.Response(200, content=body, headers={
        "content-type": "application/gzip",
        "content-disposition": 'attachment; filename="ENG-1.chaotic.tar.gz"'}))
    out = io.BytesIO()
    info = Client().export_team("t-1", out)
    assert out.getvalue() == body
    assert info == {"bytes": len(body), "content_type": "application/gzip", "filename": "ENG-1.chaotic.tar.gz"}
    (request,) = server.seen
    assert request.method == "GET" and request.url.path == "/api/teams/t-1/export"
    assert request.headers["authorization"] == "Bearer tok"


def test_project_export_path(server):
    server.answer = staticmethod(lambda r: httpx.Response(200, content=b"x"))
    Client().export_project("p-1", io.BytesIO())
    assert server.seen[0].url.path == "/api/projects/p-1/export"


def test_an_error_raises_and_writes_nothing(server):
    server.answer = staticmethod(lambda r: httpx.Response(403, json={"detail": {
        "error_code": "export_admin_only", "message": "Only an owner or admin of the team can export it."}}))
    out = io.BytesIO()
    with pytest.raises(APIError) as e:
        Client()._download_to("/teams/t/export", out)
    assert e.value.status_code == 403 and "owner or admin" in str(e.value)
    assert out.getvalue() == b""


def test_a_non_json_error(server):
    server.answer = staticmethod(lambda r: httpx.Response(502, content=b"<html>bad gateway</html>"))
    with pytest.raises(APIError) as e:
        Client()._download_to("/teams/t/export", io.BytesIO())
    assert e.value.status_code == 502


def test_an_expired_session_key_is_renewed_once(server, monkeypatch):
    """M5: with a session identity, a 401 re-registers and retries, as
    _request does."""
    keys = iter(["key-1", "key-2"])
    monkeypatch.setattr(client_mod.session_identity, "active_ref", lambda: "claude-code:session:x")
    monkeypatch.setattr(client_mod.session_identity, "registrar_settings", lambda: ("reg", "http://chaotic.test/api"))
    monkeypatch.setattr(client_mod.session_identity, "registrar_key_via", lambda: "authorization")
    monkeypatch.setattr(Client, "_session_key", lambda self, *a, **k: next(keys))
    seen = []

    def answer(r):
        seen.append(r.headers.get("authorization"))
        return httpx.Response(401, json={"detail": "expired"}) if len(seen) == 1 else httpx.Response(200, content=b"ok")

    server.answer = staticmethod(answer)
    out = io.BytesIO()
    assert Client()._download_to("/teams/t/export", out)["bytes"] == 2
    assert seen == ["Bearer key-1", "Bearer key-2"] and out.getvalue() == b"ok"


def test_import_streams_the_archive_with_its_query(server, tmp_path):
    archive = tmp_path / "b.tar.gz"
    archive.write_bytes(b"x" * 600_000)
    server.answer = staticmethod(lambda r: httpx.Response(200, json={"plan_hash": "h"}))
    assert Client().import_bundle(str(archive), team_id="t-1", dry_run=False, plan_hash="h") == {"plan_hash": "h"}
    (request,) = server.seen
    assert request.method == "POST" and request.url.path == "/api/imports"
    assert dict(request.url.params) == {"dry_run": "false", "team_id": "t-1", "plan_hash": "h"}
    assert request.headers["content-length"] == "600000" and request.read() == b"x" * 600_000


def test_import_errors_raise(server, tmp_path):
    archive = tmp_path / "b.tar.gz"
    archive.write_bytes(b"x")
    server.answer = staticmethod(lambda r: httpx.Response(409, json={"detail": {
        "error_code": "plan_changed", "message": "The target changed since the dry run"}}))
    with pytest.raises(APIError) as e:
        Client().import_bundle(str(archive))
    assert e.value.status_code == 409 and "changed" in str(e.value)


def test_an_explicit_timeout_reaches_the_wire(server):
    """PR #573 re-review N3: a long call keeps its own read timeout, for a
    write too."""
    seen = []
    server.answer = staticmethod(lambda r: (seen.append(r.extensions["timeout"]["read"]),
                                            httpx.Response(200, json={"ok": True}))[1])
    Client()._request("POST", "/imports", content=b"x", timeout=900.0)
    Client()._download_to("/teams/t/export", io.BytesIO())
    assert seen == [900.0, 600.0]
