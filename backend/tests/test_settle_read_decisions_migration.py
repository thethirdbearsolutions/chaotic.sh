"""Migration 0054: read gate/review entries from before 0027 are settled
(CHT-1623). Run on a plain SQLite database with the tables it touches."""
import importlib.util
import os
import sqlite3

_MIGRATION = os.path.join(os.path.dirname(__file__), os.pardir, "migrations", "0054_settle_read_decision_entries.py")


def _module():
    spec = importlib.util.spec_from_file_location("m0054", _MIGRATION)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class _Ctx:
    def __init__(self, conn, mode="execute"):
        self.conn, self._mode = conn, mode

    def execute(self, sql):
        self.conn.execute(sql)


def _db(applied_0027="2026-10-13 22:30:00"):
    conn = sqlite3.connect(":memory:")
    conn.execute("CREATE TABLE oxyde_migrations (id INTEGER PRIMARY KEY, name TEXT UNIQUE, applied_at TIMESTAMP)")
    if applied_0027:
        conn.execute("INSERT INTO oxyde_migrations (name, applied_at) VALUES ('0027_inbox_sync_columns', ?)",
                     (applied_0027,))
    conn.execute(
        "CREATE TABLE inbox_entries (id TEXT PRIMARY KEY, kind TEXT, created_at TEXT, read_at TEXT, "
        "archived_at TEXT, resolved_at TEXT, updated_at TEXT)"
    )
    rows = [
        # id, kind, created_at, read_at, resolved_at
        ("old-read-gate", "GATE_PENDING", "2026-10-01 10:00:00.000001", "2026-10-02 09:00:00.5", None),
        ("old-read-review", "REVIEW_REQUESTED", "2026-10-01T10:00:00+00:00", "2026-10-02 09:00:00", None),
        ("old-unread-gate", "GATE_PENDING", "2026-10-01 10:00:00", None, None),
        ("old-read-mention", "MENTION", "2026-10-01 10:00:00", "2026-10-02 09:00:00", None),
        ("new-read-gate", "GATE_PENDING", "2026-11-01 10:00:00", "2026-11-02 09:00:00", None),
        ("old-resolved-gate", "GATE_PENDING", "2026-10-01 10:00:00", "2026-10-02 09:00:00", "2026-10-03 00:00:00"),
    ]
    for rid, kind, created, read, resolved in rows:
        conn.execute(
            "INSERT INTO inbox_entries VALUES (?, ?, ?, ?, NULL, ?, '1970-01-01 00:00:00')",
            (rid, kind, created, read, resolved),
        )
    conn.execute(
        "INSERT INTO inbox_entries VALUES ('old-archived-gate', 'GATE_PENDING', '2026-10-01 10:00:00', "
        "'2026-10-02 09:00:00', '2026-10-02 09:30:00', NULL, '1970-01-01 00:00:00')"
    )
    return conn


def _state(conn):
    return {r[0]: (r[1], r[2]) for r in conn.execute("SELECT id, resolved_at, updated_at FROM inbox_entries")}


def test_only_read_decision_entries_from_before_0027_are_settled():
    conn = _db()
    _module().upgrade(_Ctx(conn))
    state = _state(conn)
    assert state["old-read-gate"][0] == "2026-10-02 09:00:00.5"
    assert state["old-read-review"][0] == "2026-10-02 09:00:00"
    assert state["old-archived-gate"][0] == "2026-10-02 09:00:00"  # archiving is not deciding
    for rid in ("old-read-gate", "old-read-review", "old-archived-gate"):
        assert state[rid][1] > "2026-12-01"  # a fresh updated_at, for sync
        assert len(state[rid][1].rsplit(".", 1)[1]) == 6  # microseconds, as the app writes
    for rid in ("old-unread-gate", "old-read-mention", "new-read-gate"):
        assert state[rid] == (None, "1970-01-01 00:00:00"), rid
    assert state["old-resolved-gate"] == ("2026-10-03 00:00:00", "1970-01-01 00:00:00")


def test_without_a_0027_record_nothing_changes():
    conn = _db(applied_0027=None)
    _module().upgrade(_Ctx(conn))
    assert all(v == (None, "1970-01-01 00:00:00") for k, v in _state(conn).items() if k != "old-resolved-gate")


def test_the_replay_executes_nothing():
    conn = _db()
    _module().upgrade(_Ctx(conn, mode="collect"))
    assert _state(conn)["old-read-gate"][0] is None
    _module().downgrade(_Ctx(conn))
