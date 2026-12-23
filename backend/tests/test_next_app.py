"""The page at /next (CHT-2477): served beside the current app, never framed."""
import pytest

from app import main


@pytest.mark.asyncio
async def test_next_serves_its_own_page_on_every_path(client, tmp_path, monkeypatch):
    page = tmp_path / "static" / "next"
    page.mkdir(parents=True)
    (page / "index.html").write_text("<title>next</title>")
    monkeypatch.setattr(main, "FRONTEND_DIR", str(tmp_path))
    for path in ("/next", "/next/inbox", "/next/issue/ENG-1"):
        response = await client.get(path)
        assert response.status_code == 200
        assert "<title>next</title>" in response.text
        assert "frame-ancestors" in response.headers["content-security-policy"]


@pytest.mark.asyncio
async def test_next_says_how_to_build_it(client, tmp_path, monkeypatch):
    monkeypatch.setattr(main, "FRONTEND_DIR", str(tmp_path))
    response = await client.get("/next")
    assert response.status_code == 404
    assert "chaotic system upgrade" in response.text, "on a server, that builds it (CHT-2594)"
    assert "npm run build" in response.text


@pytest.mark.asyncio
async def test_the_built_page_is_not_framed_at_its_file_address_either(tmp_path):
    from starlette.applications import Starlette
    from starlette.testclient import TestClient

    from app.http_caching import CachedStaticFiles

    (tmp_path / "index.html").write_text("<title>next</title>")
    (tmp_path / "app.js").write_text("1")
    app = Starlette()
    app.mount("/static", CachedStaticFiles(directory=str(tmp_path)))
    with TestClient(app) as files:
        page = files.get("/static/index.html")
        assert "frame-ancestors" in page.headers["content-security-policy"]
        assert page.headers["x-frame-options"] == "DENY"
        # A page kept by the browser is told the same when it asks again.
        again = files.get("/static/index.html", headers={"If-None-Match": page.headers["etag"]})
        assert again.status_code == 304
        assert "content-security-policy" not in files.get("/static/app.js").headers
