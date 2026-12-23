"""Oxyde ORM database configuration."""
import glob
import logging
import os
import typing
import uuid
from datetime import datetime, timezone
from pydantic_core import PydanticUndefined
from oxyde import AsyncDatabase
from app.config import get_settings
from app.db import write_queue


_db: AsyncDatabase | None = None


def _get_oxyde_url() -> str:
    """Get Oxyde-compatible database URL from settings.

    Settings may use async driver prefixes (sqlite+aiosqlite, +asyncpg)
    which need to be stripped for Oxyde's native async driver.
    """
    settings = get_settings()
    url = settings.database_url

    if url.startswith("sqlite+aiosqlite:///"):
        path = url.replace("sqlite+aiosqlite:///", "")
        if not path.startswith("/"):
            path = os.path.abspath(path)
        return f"sqlite:///{path}"

    if "+asyncpg" in url:
        return url.replace("+asyncpg", "")

    return url


def _patch_objects_create_to_apply_default_factory() -> None:
    """Make objects.create() honor Pydantic default_factory on non-PK fields.

    The installed Oxyde version applies a Field's `default_factory` only for
    primary-key columns (so a model's auto-uuid `id` works), but skips it for
    every other defaulted column. Our migrations declare timestamp columns
    like `users.created_at` / `users.updated_at` NOT NULL with no SQL-level
    default, so every signup / first-issue / first-team blew up with

        IntegrityError: NOT NULL constraint failed: users.created_at

    Patching QueryManager.create at startup means every service in the
    codebase (40+ call sites) gets the right behavior without each call site
    having to pass `created_at=datetime.now(timezone.utc)` explicitly.
    """
    from oxyde.queries.manager import QueryManager

    if getattr(QueryManager, "_chaotic_default_factory_patched", False):
        return

    _original_create = QueryManager.create

    def _model_for_manager(manager) -> type | None:
        # QueryManager is generic; the model class lives on one of a handful
        # of attributes depending on Oxyde version, or in the typing args.
        # `model_class` is the attribute Oxyde itself reads from in mutation.py.
        for attr in ("model_class", "model", "model_cls", "_model", "_model_cls", "cls", "_cls"):
            candidate = getattr(manager, attr, None)
            if candidate is not None and hasattr(candidate, "model_fields"):
                return candidate
        orig_class = getattr(manager, "__orig_class__", None)
        if orig_class is not None:
            args = typing.get_args(orig_class)
            if args and hasattr(args[0], "model_fields"):
                return args[0]
        for base in getattr(type(manager), "__orig_bases__", ()):
            args = typing.get_args(base)
            if args and hasattr(args[0], "model_fields"):
                return args[0]
        return None

    def _default_for_field(name: str, info) -> tuple[bool, object]:
        """Return (have_default, value) for a missing field.

        Oxyde's `Field(default_factory=..., db_pk=True)` strips the
        `default_factory` off Pydantic's FieldInfo and consumes it
        internally — but only for PK fields. Non-PK defaulted columns
        (created_at, updated_at, joined_at, …) and PK columns whose
        Oxyde-side generator doesn't actually run for a given call path
        end up with NULL in the row Oxyde sends to SQLite. We compensate
        with several fallbacks so every shape of declared default still
        produces a value.
        """
        # Skip list-typed fields — they're m2m relations
        # (e.g. `labels: list[OxydeLabel] = Field(default_factory=list, db_m2m=True)`),
        # which Oxyde's create() doesn't accept as kwargs.
        ann = getattr(info, "annotation", None)
        if typing.get_origin(ann) is list:
            return False, None

        # 1. Standard Pydantic default_factory.
        factory = getattr(info, "default_factory", None)
        if factory is not None:
            return True, factory()

        # 2. Oxyde may stash default_factory inside json_schema_extra.
        extra = getattr(info, "json_schema_extra", None) or {}
        if isinstance(extra, dict):
            extra_factory = extra.get("default_factory")
            if callable(extra_factory):
                return True, extra_factory()

        # 3. PK string fields: generate UUID. Oxyde's own PK-default path
        #    doesn't always fire (we've observed `id` arrive as NULL in
        #    the INSERT row), and SQLite happily accepts NULL into a TEXT
        #    NOT NULL PK column — the failure surfaces later as a
        #    Pydantic ValidationError on the returned row.
        is_pk = isinstance(extra, dict) and bool(extra.get("db_pk"))
        if is_pk and ann is str:
            return True, str(uuid.uuid4())

        # 4. Plain `default=` values (enums, bools, floats, None). Oxyde's
        #    INSERT dump uses exclude_unset=True, so a defaulted-but-unset
        #    column is omitted from the row entirely: NOT NULL columns with
        #    no SQL-level default fail (e.g. rituals.trigger), and SQL
        #    defaults that disagree with the model win (e.g.
        #    rituals.approval_mode DEFAULT 'NONE' vs model default AUTO).
        #    Model defaults are authoritative; None is passed explicitly so
        #    optionals never fall through to the datetime fallback below.
        default = getattr(info, "default", PydanticUndefined)
        if default is not PydanticUndefined:
            return True, default

        # 5. Datetime fields: default to now(). Covers created_at /
        #    updated_at / joined_at / attested_at / requested_at and any
        #    future timestamp added with default_factory. Fields are
        #    annotated DateTimeUTC (Annotated[datetime, ...]) — unwrap.
        base = typing.get_args(ann)[0] if hasattr(ann, "__metadata__") else ann
        if base is datetime:
            return True, datetime.now(timezone.utc)

        return False, None

    def _derive(model_cls, data: dict) -> dict:
        """Columns a model derives from others on INSERT: its
        ``derive_on_create(data)`` classmethod, if it has one, fills them
        in ``data`` (OxydeUser.email_folded, CHT-1804). Only rows being
        created pass through here, never rows read back."""
        derive = getattr(model_cls, "derive_on_create", None)
        if callable(derive):
            derive(data)
        return data

    def _fill_defaults(model_cls, data: dict) -> dict:
        for name, info in model_cls.model_fields.items():
            if name in data:
                continue
            have, value = _default_for_field(name, info)
            if have:
                data[name] = value
        return data

    def _revalidate_full(model_cls, instance):
        """Rebuild an instance from a full dump so every field counts as
        \"set\" — oxyde 0.7 serializes INSERTs with exclude_unset, which
        would otherwise drop Pydantic defaults from the row."""
        return model_cls.model_validate(_derive(model_cls, instance.model_dump()))

    async def _create_with_default_factory(self, **kwargs):
        model_cls = _model_for_manager(self)
        if kwargs.get("instance") is not None:
            # create(instance=...) forbids extra field kwargs — injecting
            # defaults here would raise ManagerError. Re-validate instead.
            if model_cls is not None and isinstance(kwargs["instance"], model_cls):
                kwargs["instance"] = _revalidate_full(model_cls, kwargs["instance"])
            return await _original_create(self, **kwargs)
        if model_cls is not None:
            try:
                _fill_defaults(model_cls, kwargs)
            except Exception:
                # Defensive: never block a create if introspection fails.
                pass
            # Outside the guard above: a derive hook may refuse the row
            # (an agent without a team, CHT-1837), and that must not be
            # swallowed.
            _derive(model_cls, kwargs)
        return await _original_create(self, **kwargs)

    _original_bulk_create = QueryManager.bulk_create

    async def _bulk_create_with_default_factory(self, objects, **kwargs):
        # Same exclude_unset problem as create(): dict payloads get defaults
        # injected, instances get re-validated from a full dump.
        model_cls = _model_for_manager(self)
        if model_cls is not None:
            objects = [
                _derive(model_cls, _fill_defaults(model_cls, dict(obj))) if isinstance(obj, dict)
                else _revalidate_full(model_cls, obj) if isinstance(obj, model_cls)
                else obj
                for obj in objects
            ]
        return await _original_bulk_create(self, objects, **kwargs)

    QueryManager.create = _create_with_default_factory
    QueryManager.bulk_create = _bulk_create_with_default_factory
    QueryManager._chaotic_default_factory_patched = True


# Apply the default_factory patch at module load so it's in place before any
# code path that hits objects.create() — including the test conftest, which
# captures QueryManager.create into `_original_create` before wrapping it for
# enum coercion.
_patch_objects_create_to_apply_default_factory()


def _patch_execute_to_wait_its_turn() -> None:
    """A writing statement outside a transaction stands in the same line
    as the transactions do (app.db.write_queue, CHT-1411); without it, it
    would only find SQLite's lock free by luck while they hand it on."""
    if getattr(AsyncDatabase, "_chaotic_write_queue_patched", False):
        return
    execute = AsyncDatabase.execute

    async def in_turn(self, ir):
        if not (write_queue.writes(ir) and self.url.startswith("sqlite")):
            return await execute(self, ir)
        async with write_queue.turn():
            with write_queue.busy_as_writer_busy():
                return await execute(self, ir)

    AsyncDatabase.execute = in_turn
    AsyncDatabase._chaotic_write_queue_patched = True


_patch_execute_to_wait_its_turn()


# Pool defaults (CHT-2241). Without settings, oxyde-core opens at most
# 10 connections (keeping 1), sqlx closes one idle for 10 minutes and
# recycles each after 30, and every connection gets PRAGMA
# cache_size=10000 *pages* (~40 MB at SQLite's 4 KB page). Under
# concurrent full-table reads each pooled connection filled its cache, and
# the pool sat near 10 x 40 MB: 871 MB on the 1 GB prod droplet
# (CHT-2239). The cache cap is the fix; the smaller pool and shorter idle
# time only trim the edges. (Freed cache goes back to the thread's malloc
# arena, which rarely returns it to the OS, so the cap on the peak is
# what bounds RSS.)
DEFAULT_MAX_CONNECTIONS = 8
DEFAULT_SQLITE_CACHE_KIB = 8000
DEFAULT_IDLE_TIMEOUT_SECS = 300


def _env_int(name: str, default: int, low: int, high: int) -> int:
    """An integer setting from the environment, blank meaning the default,
    refused at startup with its name when outside [low, high] (the bounds
    also keep it inside what oxyde-core's i32/u32 fields hold)."""
    raw = os.environ.get(name)
    if raw is None or not raw.strip():
        return default
    try:
        value = int(raw)
    except ValueError:
        raise RuntimeError(f"{name} must be an integer, got {raw!r}") from None
    if not low <= value <= high:
        raise RuntimeError(f"{name} must be between {low} and {high}, got {value}")
    return value


def pool_settings():
    """The pool settings init_oxyde connects with, from the environment.

    - OXYDE_MAX_CONNECTIONS caps the pool (default 8; test harnesses pin
      it to 1 so per-connection PRAGMAs like foreign_keys apply
      deterministically).
    - OXYDE_SQLITE_CACHE_KIB is each SQLite connection's page cache in
      KiB (default 8000, ~8 MB), passed as a negative cache_size so it is
      a size, not a page count.
    - OXYDE_IDLE_TIMEOUT_SECS closes a connection idle that long (default
      300). The last connection is always kept (oxyde's min_connections).

    Writers wait for each other in app.db.write_queue, without a
    connection, so they use at most one of the pool at a time.
    """
    from oxyde import PoolSettings

    return PoolSettings(
        max_connections=_env_int("OXYDE_MAX_CONNECTIONS", DEFAULT_MAX_CONNECTIONS, 1, 1000),
        idle_timeout=_env_int("OXYDE_IDLE_TIMEOUT_SECS", DEFAULT_IDLE_TIMEOUT_SECS, 1, 7 * 86400),
        sqlite_cache_size=-_env_int("OXYDE_SQLITE_CACHE_KIB", DEFAULT_SQLITE_CACHE_KIB, 1, 2_000_000),
    )


async def init_oxyde() -> AsyncDatabase:
    """Initialize the Oxyde database connection with pool_settings()."""
    global _db
    url = _get_oxyde_url()
    _db = AsyncDatabase(url, overwrite=True, settings=pool_settings())
    await _db.connect()

    # Import models so they register with Oxyde
    import app.oxyde_models  # noqa: F401

    return _db


MIGRATIONS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), os.pardir, "migrations"))


async def bootstrap_if_empty() -> list[str]:
    """Create the schema on a brand-new database by applying the whole
    migration chain (CHT-1195). Returns the migrations applied, [] when
    the database already had tables.

    "Empty" means no tables at all, or only an oxyde_migrations table with
    no rows in it: a first bootstrap that was interrupted before any
    migration committed leaves exactly that behind (Oxyde creates the
    bookkeeping table in autocommit first), and it provably holds no data.
    Once a single migration has been recorded the file is a partial schema,
    which is left to verify_migrations_current to refuse with the fix.

    This is the one state where applying migrations at startup cannot lose
    data or serve new code against an old schema, so a self-hoster who
    points uvicorn at a fresh DATABASE_URL gets a working server instead
    of "no such table" on the first request. It cannot corrupt, but it is
    not serialised either: SQLite has no migration lock in Oxyde, so two
    processes starting against the same empty file race, one applies the
    chain and the other fails loudly (a table that already exists, or the
    BEHIND refusal). Start one process first. Every database that already
    has a schema is left to verify_migrations_current: behind the code
    must be migrated deliberately, by an operator, before the new code
    serves it (the CHT-1317 incident). SQLite only, like the migrations
    themselves; any other dialect is left alone.
    """
    from oxyde import execute_raw

    if not _get_oxyde_url().startswith("sqlite"):
        return []
    # raw: reads the schema and Oxyde's own table, which have no model
    tables = {
        r["name"] for r in await execute_raw(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
        )
    }
    if tables - {"oxyde_migrations"}:
        return []
    if "oxyde_migrations" in tables:
        # raw: reads the schema and Oxyde's own table, which have no model
        recorded = await execute_raw("SELECT count(*) AS n FROM oxyde_migrations")
        if recorded and recorded[0]["n"]:
            return []  # a partial chain: the guard below says what to do
    from oxyde.migrations.executor import apply_migrations

    applied = await apply_migrations(migrations_dir=MIGRATIONS_DIR)
    # WARNING, not INFO: nothing configures app loggers in production, so
    # INFO is dropped, and an operator should see that a schema was created.
    logging.getLogger(__name__).warning(
        "Empty database at %s: created the schema by applying %d migration(s) (CHT-1195)",
        _get_oxyde_url(), len(applied),
    )
    return applied


async def verify_migrations_current() -> None:
    """Fail loud at startup if the DB is BEHIND (or AHEAD of) the code's
    migrations (CHT-1318).

    The lifespan connects but does NOT apply migrations, so without this a
    restart happily serves new code against an old schema -- exactly the
    CHT-1317 incident (new code queried a column a not-yet-migrated DB
    lacked, 500ing the inbox until caught by hand). Refusing to start turns
    those silent runtime 500s into one loud boot failure with the fix.

    Skips a DB that wasn't built via migrations (no oxyde_migrations table,
    i.e. a hand-built schema) -- there's nothing to compare against there.
    The test database is built by the migration chain (CHT-1208), so under
    tests this guard runs for real rather than taking that skip.
    """
    from oxyde import execute_raw

    try:
        # raw: Oxyde's own table, which has no model
        rows = await execute_raw("SELECT name FROM oxyde_migrations")
    except Exception as e:
        # A MISSING oxyde_migrations table means this DB wasn't built via
        # migrations (hand-built) -> nothing to verify,
        # skip. But any OTHER error (a real DB problem, a corrupted/dropped
        # table) must surface loudly at startup, not be silently swallowed
        # (PR #254 review).
        msg = str(e).lower()
        if "no such table" in msg or "oxyde_migrations" in msg:
            return
        raise

    applied = {r["name"] for r in rows}
    code = {
        os.path.splitext(os.path.basename(f))[0]
        for f in glob.glob(os.path.join(MIGRATIONS_DIR, "[0-9]*.py"))
    }
    pending = sorted(code - applied)
    ahead = sorted(applied - code)
    if pending:
        raise RuntimeError(
            f"DB schema is BEHIND the code -- {len(pending)} unapplied "
            f"migration(s): {pending}. Apply them BEFORE starting the service "
            "(`oxyde migrate`; droplet: "
            "`cd backend && DATABASE_URL=sqlite:////root/.chaotic/data/chaotic.db "
            ".venv/bin/oxyde migrate`). Refusing to serve new code against an "
            "old schema (CHT-1318)."
        )
    if ahead:
        raise RuntimeError(
            f"DB schema is AHEAD of the code -- {ahead} applied but absent "
            "from this code's migrations (bad rollback / wrong deploy?). "
            "Refusing to start (CHT-1318)."
        )


async def close_oxyde() -> None:
    """Close the Oxyde database connection."""
    global _db
    if _db:
        await _db.disconnect()
        _db = None
