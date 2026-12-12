"""init_oxyde's pool settings bound SQLite memory (CHT-2241, CHT-2239)."""

import pytest
from oxyde import AsyncDatabase, execute_raw

from app import oxyde_db
from app.oxyde_db import pool_settings

_VARS = ("OXYDE_MAX_CONNECTIONS", "OXYDE_SQLITE_CACHE_KIB", "OXYDE_IDLE_TIMEOUT_SECS")


@pytest.fixture
def clean_env(monkeypatch):
    for name in _VARS:
        monkeypatch.delenv(name, raising=False)
    return monkeypatch


def test_defaults_cap_the_pool_cache_and_idle_time(clean_env):
    settings = pool_settings()
    assert settings.max_connections == oxyde_db.DEFAULT_MAX_CONNECTIONS
    # Negative: a size in KiB, not oxyde's 10000 *pages* (~40 MB).
    assert settings.sqlite_cache_size == -oxyde_db.DEFAULT_SQLITE_CACHE_KIB
    assert settings.idle_timeout == oxyde_db.DEFAULT_IDLE_TIMEOUT_SECS


def test_environment_overrides(clean_env):
    clean_env.setenv("OXYDE_MAX_CONNECTIONS", "1")
    clean_env.setenv("OXYDE_SQLITE_CACHE_KIB", "2000")
    clean_env.setenv("OXYDE_IDLE_TIMEOUT_SECS", "60")
    settings = pool_settings()
    assert settings.max_connections == 1
    assert settings.sqlite_cache_size == -2000
    assert settings.idle_timeout == 60


def test_blank_values_fall_back_to_defaults(clean_env):
    clean_env.setenv("OXYDE_MAX_CONNECTIONS", " ")
    assert pool_settings().max_connections == oxyde_db.DEFAULT_MAX_CONNECTIONS


@pytest.mark.parametrize("name,value", [
    ("OXYDE_MAX_CONNECTIONS", "lots"),
    ("OXYDE_MAX_CONNECTIONS", "0"),
    ("OXYDE_SQLITE_CACHE_KIB", "-5"),
    ("OXYDE_SQLITE_CACHE_KIB", "0"),
    ("OXYDE_IDLE_TIMEOUT_SECS", "-1"),
    # 0 would be dropped from oxyde's payload, so sqlx's 10-minute default
    # would apply instead of "never": refused rather than misread.
    ("OXYDE_IDLE_TIMEOUT_SECS", "0"),
    # Past oxyde-core's i32 / u32 fields: refused here, by name, rather
    # than by a PyO3 conversion error inside connect().
    ("OXYDE_SQLITE_CACHE_KIB", str(2**31)),
    ("OXYDE_MAX_CONNECTIONS", str(2**32)),
])
def test_bad_values_refuse_to_start(clean_env, name, value):
    clean_env.setenv(name, value)
    with pytest.raises(RuntimeError, match=name):
        pool_settings()


@pytest.mark.asyncio
async def test_connections_get_the_capped_cache(clean_env, tmp_path):
    """The PRAGMA actually reaches the connection (a size, not pages)."""
    clean_env.setenv("OXYDE_SQLITE_CACHE_KIB", "2000")
    db = AsyncDatabase(
        f"sqlite:///{tmp_path / 'pool.db'}", name="cht2241", overwrite=True,
        settings=pool_settings(),
    )
    await db.connect()
    try:
        rows = await execute_raw("PRAGMA cache_size", [], using="cht2241")
        assert rows == [{"cache_size": -2000}]
    finally:
        await db.disconnect()
