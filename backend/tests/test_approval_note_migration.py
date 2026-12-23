"""Tests for migrations/0066_attestation_approval_note.py (CHT-2359).

An older server does not know the REVIEW_APPROVED kind, and one row of an
unknown kind fails the whole inbox list, or all of a person's push
preferences (CHT-2446), so the downgrade removes them.
"""
import importlib.util
import sqlite3
from contextlib import closing
from pathlib import Path
from types import SimpleNamespace

from .test_parent_user_fk_migration import _migrate

THIS = "0066_attestation_approval_note"
T0 = "2026-10-01 09:00:00.000000"


def test_downgrade_removes_only_the_new_kind(tmp_path):
    db = tmp_path / "t.db"
    _migrate(db, target=THIS)
    spec = importlib.util.spec_from_file_location("m0066", Path(__file__).parent.parent / "migrations" / f"{THIS}.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    dropped = []
    with closing(sqlite3.connect(db)) as c:
        c.execute("PRAGMA foreign_keys = OFF")
        for kind in ("REVIEW_APPROVED", "GATE_REJECTED"):
            c.execute(
                "INSERT INTO inbox_entries (id, recipient_user_id, team_id, kind, title, created_at, updated_at) "
                "VALUES (?, 'u', 't', ?, 'x', ?, ?)", (kind, kind, T0, T0),
            )
            c.execute(
                "INSERT INTO push_preferences (id, user_id, kind, enabled, updated_at) VALUES (?, 'u', ?, 0, ?)",
                (kind, kind, T0),
            )
        module.downgrade(SimpleNamespace(execute=c.execute, drop_column=lambda *a: dropped.append(a)))
        for table in ("inbox_entries", "push_preferences"):
            assert [r[0] for r in c.execute(f"SELECT kind FROM {table}")] == ["GATE_REJECTED"], table
    assert dropped == [("ritual_attestations", "approval_note")]
