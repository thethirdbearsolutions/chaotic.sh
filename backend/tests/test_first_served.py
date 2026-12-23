"""CHT-2369: a server says that its database has been served, so that
`chaotic system upgrade` never puts a backup over what people wrote."""
from types import contextlib
import SimpleNamespace

import pytest

from app import main
from app.db import first_served


@pytest.fixture
def mark(tmp_path, monkeypatch):
    database = tmp_path / "chaotic.db"
    monkeypatch.setattr(first_served, "get_settings",
                        lambda: SimpleNamespace(database_url=f"sqlite+aiosqlite:///{database}"))
    monkeypatch.setattr(main.settings, "debug", True)  # the default SECRET_KEY will do
    # The name the CLI writes (cli/src/cli/upgrade_journal.py).
    mark = tmp_path / "chaotic.db.not-served"
    mark.write_text("")
    return mark


def test_removes_the_mark_and_does_not_mind_when_there_is_none(mark):
    first_served.say_so()
    assert not mark.exists()
    first_served.say_so()


def test_a_mark_it_cannot_remove_stops_the_start(mark):
    mark.unlink()
    mark.mkdir()
    with pytest.raises(OSError):
        first_served.say_so()


async def test_the_server_says_so_before_it_takes_requests(mark, monkeypatch):
    async def nothing(*args, **kwargs):
        return None
    for name in ("init_oxyde", "bootstrap_if_empty", "verify_migrations_current", "close_oxyde"):
        monkeypatch.setattr(main, name, nothing)
    # Its session manager starts once per process, and another test may have.
    monkeypatch.setattr(main, "mcp_lifespan", contextlib.nullcontext)
    async with main.lifespan(main.app):
        assert not mark.exists()


async def test_one_that_refuses_its_database_does_not(mark, monkeypatch):
    async def nothing(*args, **kwargs):
        return None

    async def behind(*args, **kwargs):
        raise RuntimeError("behind")
    monkeypatch.setattr(main, "init_oxyde", nothing)
    monkeypatch.setattr(main, "bootstrap_if_empty", nothing)
    monkeypatch.setattr(main, "verify_migrations_current", behind)
    with pytest.raises(RuntimeError, match="behind"):
        async with main.lifespan(main.app):
            pass
    assert mark.exists()
