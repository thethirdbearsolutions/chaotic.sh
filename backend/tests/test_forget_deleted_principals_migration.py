"""Migration 0055: inbox rows left by deletes before CHT-1540."""
import importlib.util
import os
import sqlite3

_MIGRATION = os.path.join(
    os.path.dirname(__file__), os.pardir, "migrations", "0055_forget_deleted_principals_in_inbox.py")


def _module():
    spec = importlib.util.spec_from_file_location("m0055", _MIGRATION)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class _Ctx:
    def __init__(self, conn, mode="execute"):
        self.conn, self._mode = conn, mode

    def execute(self, sql):
        self.conn.execute(sql)


OLD = "1970-01-01 00:00:00"


def _db():
    conn = sqlite3.connect(":memory:")
    conn.execute("CREATE TABLE users (id TEXT PRIMARY KEY)")
    conn.executemany("INSERT INTO users VALUES (?)", [("alice",), ("bob",)])
    conn.execute(
        "CREATE TABLE inbox_entries (id TEXT PRIMARY KEY, recipient_user_id TEXT, source_user_id TEXT, "
        "resolved_at TEXT, archived_at TEXT, updated_at TEXT)"
    )
    rows = [
        ("to-gone", "gone", "bob", None, None),
        ("from-gone-open", "alice", "gone", None, None),
        ("from-gone-settled", "alice", "gone", "2026-10-01 00:00:00", None),
        ("from-gone-archived", "alice", "gone", None, "2026-10-01 00:00:00"),
        ("from-bob", "alice", "bob", None, None),
        ("no-sender", "alice", None, None, None),
    ]
    for row in rows:
        conn.execute("INSERT INTO inbox_entries VALUES (?, ?, ?, ?, ?, ?)", (*row, OLD))
    return conn


def _state(conn):
    return {r[0]: (r[1], r[2]) for r in conn.execute("SELECT id, source_user_id, updated_at FROM inbox_entries")}


def test_rows_naming_no_one_are_cleared():
    conn = _db()
    _module().upgrade(_Ctx(conn))
    state = _state(conn)
    assert "to-gone" not in state
    sender, updated = state["from-gone-open"]
    assert sender is None and updated > "2026-12-01" and len(updated.rsplit(".", 1)[1]) == 6
    assert state["from-gone-settled"] == (None, OLD)
    assert state["from-gone-archived"] == (None, OLD)
    assert state["from-bob"] == ("bob", OLD)
    assert state["no-sender"] == (None, OLD)


def test_the_replay_executes_nothing():
    conn = _db()
    _module().upgrade(_Ctx(conn, mode="collect"))
    assert "to-gone" in _state(conn)
    _module().downgrade(_Ctx(conn))
