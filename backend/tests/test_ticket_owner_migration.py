"""migrations/0076_ticket_owner.py (CHT-2457): down and up again leaves the
table as it was, and deleting an owner clears it from their tickets."""
import sqlite3
import subprocess
import sys
from contextlib import closing

from .test_api_key_hash_migration import _ROLLBACK
from .test_parent_user_fk_migration import BACKEND, _migrate

THIS = "0076_ticket_owner"


def test_there_and_back(tmp_path):
    path = str(tmp_path / "db.sqlite")

    def table():
        with closing(sqlite3.connect(path)) as c:
            return sorted(c.execute("SELECT name, sql FROM sqlite_schema WHERE tbl_name = 'issues'").fetchall())

    _migrate(path, target=THIS)
    before = table()
    assert any("ix_issues_owner_id" == name for name, _ in before)
    result = subprocess.run(
        [sys.executable, "-c", _ROLLBACK, path], cwd=BACKEND, capture_output=True, text=True, timeout=300,
        stdin=subprocess.DEVNULL,
    )
    assert result.returncode == 0 and THIS in result.stdout, result.stderr[-2000:]
    assert not any("owner_id" in (sql or "") for _, sql in table())
    _migrate(path, target=THIS)
    assert table() == before


def test_deleting_an_owner_clears_it(tmp_path):
    path = str(tmp_path / "db.sqlite")
    _migrate(path, target=THIS)
    with closing(sqlite3.connect(path)) as c:
        [key] = [r for r in c.execute("PRAGMA foreign_key_list(issues)") if r[3] == "owner_id"]
    assert (key[2], key[4], key[6]) == ("users", "id", "SET NULL")
