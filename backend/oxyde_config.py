"""Oxyde ORM configuration."""
import os

# `oxyde migrate` imports this module and nothing else of Chaotic's, so
# this is where it gets Chaotic's fixes to Oxyde's migration machinery
# (app/oxyde_fixes, applied by importing `app`). Migrating without them
# is not safe, so a failure stops the command here with the real error.
# Oxyde's load_config() catches every Exception from this module and
# reports "No oxyde_config.py found"; SystemExit is not an Exception, so
# it gets through and `oxyde` exits 1.
try:
    import app  # noqa: F401
except Exception:
    import sys
    import traceback

    traceback.print_exc()
    print(
        "oxyde_config.py: could not apply Chaotic's fixes to Oxyde (backend/app/oxyde_fixes), "
        "so no migration was run. The error is above (CHT-1420, CHT-1473).",
        file=sys.stderr,
    )
    raise SystemExit(1)

# List of Python modules containing OxydeModel classes
MODELS = ["app.oxyde_models"]

# Database dialect: "postgres", "sqlite", or "mysql"
DIALECT = "sqlite"

# Directory for migration files
MIGRATIONS_DIR = "migrations"


def _resolve_default_url() -> str:
    """Resolve the default database URL.

    Honors DATABASE_URL from the environment so that `oxyde migrate` targets
    the same database the running server opens (set by the systemd unit /
    launchd plist installed by `chaotic system install`). Falls back to a
    sibling `chaotic.db` for local development.
    """
    url = os.environ.get("DATABASE_URL")
    if url:
        # Strip async driver prefixes — Oxyde uses its own native async driver.
        if url.startswith("sqlite+aiosqlite:///"):
            path = url[len("sqlite+aiosqlite:///"):]
            if not path.startswith("/"):
                path = os.path.abspath(path)
            return f"sqlite:///{path}"
        if "+asyncpg" in url:
            return url.replace("+asyncpg", "")
        return url

    db_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "chaotic.db"))
    return f"sqlite:///{db_path}"


DATABASES = {
    "default": _resolve_default_url(),
}
