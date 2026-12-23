"""migrations/0075_tell_owners.py (CHT-2455): one open line per owner and
ticket, and a downgrade that leaves nothing older code cannot read."""
import sqlite3
import subprocess
import sys
from contextlib import closing

import pytest

from .test_api_key_hash_migration import _ROLLBACK
from .test_parent_user_fk_migration import BACKEND, _migrate

THIS = "0075_tell_owners"
_ENTRY = (
    "INSERT INTO inbox_entries (id, recipient_user_id, kind, team_id, title, created_at, updated_at, issue_id) "
    "VALUES (?, 'u1', ?, 't1', 'x', '2026-10-01', '2026-10-01', 'i1')"
)
_CHOICE = "INSERT INTO push_preferences (id, user_id, kind, enabled, updated_at) VALUES (?, 'u1', ?, 1, '2026-10-01')"


def test_down_takes_only_its_own_rows(tmp_path):
    path = str(tmp_path / "db.sqlite")
    _migrate(path, target=THIS)
    with closing(sqlite3.connect(path)) as c:
        for n, kind in enumerate(("PART_REVIEW", "MENTION")):
            c.execute(_ENTRY, (f"e{n}", kind))
            c.execute(_CHOICE, (f"p{n}", kind))
        with pytest.raises(sqlite3.IntegrityError):
            c.execute(_ENTRY, ("again", "PART_CHANGED"))
        c.commit()
    result = subprocess.run(
        [sys.executable, "-c", _ROLLBACK, path], cwd=BACKEND, capture_output=True, text=True, timeout=300,
        stdin=subprocess.DEVNULL,
    )
    assert result.returncode == 0 and THIS in result.stdout, result.stderr[-2000:]
    with closing(sqlite3.connect(path)) as c:
        for table in ("inbox_entries", "push_preferences"):
            assert c.execute(f"SELECT kind FROM {table}").fetchall() == [("MENTION",)]
    _migrate(path, target=THIS)
