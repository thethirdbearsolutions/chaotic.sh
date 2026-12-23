"""Tell `chaotic system upgrade` that this database has been served (CHT-2369).

An upgrade leaves `<database>.not-served` beside the database when it takes
it out of use. A server removes that file before it takes its first request,
so while the file is there nobody has written to the database since, and the
backup from before the upgrade may go back. Without it, never.

The CLI looks for this file (`backend/app/db/first_served.py`) in the version it
upgrades to: a version without it says nothing, and counts as having served.
"""
import os
from pathlib import Path

from app.config import get_settings
from app.services.attachment_service import sqlite_path

SUFFIX = ".not-served"


def say_so() -> None:
    """Raises OSError when it cannot: the server must not start then, or a
    later repair could put a backup over what people write now."""
    database = sqlite_path(get_settings().database_url)
    if not database:
        return
    path = Path(database)
    try:
        path.with_name(path.name + SUFFIX).unlink()
    except FileNotFoundError:
        return
    folder = os.open(path.parent, os.O_RDONLY)
    try:
        os.fsync(folder)  # before a power cut can bring it back
    finally:
        os.close(folder)
