"""Tests for migrations/0056_invitations_survive_their_sender.py (CHT-1504).

Before 0056, deleting a person's account deleted every team invitation
they had sent (team_invitations.invited_by_id ON DELETE CASCADE),
including pending ones for other people. The chain test builds a
database at 0055, adds an invitation, migrates, deletes the sender with
foreign keys ON (as every production connection has them), and checks
the invitation stayed with no sender.
"""
import sqlite3
from contextlib import closing

import pytest

from .test_authorship_fk_migration import MIGRATIONS_DIR, NOW, _Ctx, _migrate, _run_in_one_transaction

MIGRATION = MIGRATIONS_DIR / "0056_invitations_survive_their_sender.py"


def _load_migration():
    import importlib.util

    spec = importlib.util.spec_from_file_location("m0056", MIGRATION)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _seed(path: str) -> None:
    with closing(sqlite3.connect(path)) as c:
        c.execute("PRAGMA foreign_keys = ON")
        c.execute("INSERT INTO teams (id, name, key, created_at, updated_at) VALUES ('t1', 'T', 'T', ?, ?)", (NOW, NOW))
        c.execute(
            "INSERT INTO users (id, email, hashed_password, name, created_at, updated_at, is_agent) "
            "VALUES ('alice', 'alice@example.com', 'x', 'Alice', ?, ?, 0)",
            (NOW, NOW),
        )
        c.execute(
            "INSERT INTO team_invitations (id, team_id, email, role, token, invited_by_id, status, created_at, "
            "expires_at) VALUES ('inv1', 't1', 'bob@example.com', 'MEMBER', 'tok', 'alice', 'PENDING', ?, ?)",
            (NOW, NOW),
        )
        c.commit()


def _on_delete(path: str) -> str:
    with closing(sqlite3.connect(path)) as c:
        [action] = [
            fk[6] for fk in c.execute("PRAGMA foreign_key_list('team_invitations')")
            if fk[3] == "invited_by_id" and fk[2] == "users"
        ]
        return action


def _indexes(path: str) -> set:
    with closing(sqlite3.connect(path)) as c:
        return set(c.execute("SELECT tbl_name, name, sql FROM sqlite_master WHERE type = 'index'").fetchall())


@pytest.fixture
def at_0055(tmp_path):
    path = str(tmp_path / "chain.db")
    _migrate(path, target="0055_forget_deleted_principals_in_inbox")
    _seed(path)
    return path


def test_0055_cascades_which_is_the_bug(at_0055):
    assert _on_delete(at_0055) == "CASCADE"


def test_deleting_the_sender_after_0056_keeps_the_invitation(at_0055):
    indexes = _indexes(at_0055)

    _migrate(at_0055, target="0056_invitations_survive_their_sender")

    assert _on_delete(at_0055) == "SET NULL"
    assert _indexes(at_0055) == indexes, "the migration must not drop or alter an index"
    with closing(sqlite3.connect(at_0055)) as c:
        assert c.execute("PRAGMA integrity_check").fetchall() == [("ok",)]
        assert c.execute("PRAGMA foreign_key_check").fetchall() == []
        c.execute("PRAGMA foreign_keys = ON")
        c.execute("DELETE FROM users WHERE id = 'alice'")
        c.commit()
        rows = c.execute("SELECT id, invited_by_id, status FROM team_invitations").fetchall()
    assert rows == [("inv1", None, "PENDING")]


def test_downgrade_restores_cascade(at_0055):
    _migrate(at_0055, target="0056_invitations_survive_their_sender")

    ctx = _Ctx(at_0055)
    try:
        _load_migration().downgrade(ctx)
    finally:
        ctx.close()
    _run_in_one_transaction(at_0055, ctx.statements)
    assert _on_delete(at_0055) == "CASCADE"
    with closing(sqlite3.connect(at_0055)) as c:
        assert c.execute("SELECT count(*) FROM team_invitations").fetchone()[0] == 1


def test_a_rewrite_that_misses_fails_the_transaction_and_changes_nothing(at_0055, monkeypatch):
    module = _load_migration()
    monkeypatch.setattr(module, "rewrite_create_table", lambda sql, column, action: sql)

    ctx = _Ctx(at_0055)
    try:
        module.upgrade(ctx)
    finally:
        ctx.close()
    with pytest.raises(sqlite3.IntegrityError, match="CHECK"):
        _run_in_one_transaction(at_0055, ctx.statements)
    assert _on_delete(at_0055) == "CASCADE"


def test_the_replay_records_set_null():
    from oxyde.migrations.context import MigrationContext

    ctx = MigrationContext(mode="collect")
    _load_migration().upgrade(ctx)
    added = [op for op in ctx.get_collected_operations() if op["type"] == "add_foreign_key"]
    assert [(op["table"], op["fk"]["columns"][0], op["fk"]["on_delete"]) for op in added] == [
        ("team_invitations", "invited_by_id", "SET NULL")
    ]


def test_the_template_schema_is_migrated(schema_template):
    assert _on_delete(schema_template) == "SET NULL"
