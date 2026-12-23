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
    assert "npm run build" in response.text
