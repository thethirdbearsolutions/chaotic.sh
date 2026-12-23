"""migrations/0078_owner_review.py (CHT-2456): every ritual and owner that
exists starts strict, and down and up again leaves both tables as they were."""
import sqlite3
import subprocess
import sys
from contextlib import closing

from .test_api_key_hash_migration import _ROLLBACK
from .test_parent_user_fk_migration import BACKEND, _migrate

THIS = "0078_owner_review"


def test_there_and_back(tmp_path):
    path = str(tmp_path / "db.sqlite")

    def tables():
        with closing(sqlite3.connect(path)) as c:
            return sorted(c.execute(
                "SELECT name, sql FROM sqlite_schema WHERE tbl_name IN ('rituals', 'project_owners')").fetchall())

    def rows(sql):
        with closing(sqlite3.connect(path)) as c:
            return c.execute(sql).fetchall()

    _migrate(path, target="0077_ticket_owner")
    with closing(sqlite3.connect(path)) as c:
        c.execute("INSERT INTO project_owners (id, project_id, user_id, builds, reviews, always_review, created_at, updated_at) "
                  "VALUES ('o1', 'p1', 'u1', '[\"src\"]', '[]', '[]', '2026-10-01', '2026-10-01')")
        c.commit()
    _migrate(path, target=THIS)
    assert rows("SELECT builds, set_by_admin FROM project_owners") == [('["src"]', 0)]
    before = tables()
    result = subprocess.run(
        [sys.executable, "-c", _ROLLBACK, path], cwd=BACKEND, capture_output=True, text=True, timeout=300,
        stdin=subprocess.DEVNULL,
    )
    assert result.returncode == 0 and THIS in result.stdout, result.stderr[-2000:]
    assert not any("owner_review" in (sql or "") or "set_by_admin" in (sql or "") for _, sql in tables())
    assert rows("SELECT id, builds FROM project_owners") == [("o1", '["src"]')]
    _migrate(path, target=THIS)
    assert tables() == before
