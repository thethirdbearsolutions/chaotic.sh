"""Tests for migrations/0067_project_ready_statuses.py (CHT-2357)."""
import sqlite3
from contextlib import closing

from .test_parent_user_fk_migration import _migrate

PREVIOUS = "0066_attestation_approval_note"
THIS = "0067_project_ready_statuses"
T0 = "2026-10-01 09:00:00.000000"


def test_an_existing_project_gets_the_default_as_the_enums_name(tmp_path):
    db = tmp_path / "t.db"
    _migrate(db, target=PREVIOUS)
    with closing(sqlite3.connect(db)) as c:
        c.execute("INSERT INTO teams (id, name, key, created_at, updated_at) VALUES ('t', 'T', 'T', ?, ?)", (T0, T0))
        c.execute(
            "INSERT INTO projects (id, team_id, name, key, created_at, updated_at) VALUES ('p', 't', 'P', 'ENG', ?, ?)",
            (T0, T0),
        )
        c.commit()
    _migrate(db, target=THIS)
    with closing(sqlite3.connect(db)) as c:
        assert c.execute("SELECT ready_statuses FROM projects").fetchall() == [("BACKLOG_AND_TODO",)]
