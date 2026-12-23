"""A rollback that cannot be finished is not started (CHT-2392)."""
import shutil
import sqlite3
from pathlib import Path

import pytest
from oxyde import migrations as oxyde_migrations
from oxyde.migrations import executor

from app.oxyde_fixes import whole_rollback

from .oxyde_cli import run_oxyde

BACKEND = Path(__file__).resolve().parents[1]


def _recorded(path):
    with sqlite3.connect(path) as db:
        return [name for name, in db.execute("SELECT name FROM oxyde_migrations ORDER BY name")]


@pytest.fixture
def copy(schema_template, tmp_path):
    path = tmp_path / "copy.db"
    shutil.copyfile(schema_template, path)
    return path


def test_the_fix_is_applied_where_oxyde_migrate_looks():
    assert oxyde_migrations.rollback_migrations is whole_rollback.rollback_migrations
    assert executor.rollback_migrations is whole_rollback.rollback_migrations


def test_zero_is_refused_before_anything_is_undone(copy):
    before = _recorded(copy)
    result = run_oxyde(BACKEND, "migrate", "zero", database=copy)
    assert result.returncode == 1, result.stdout + result.stderr
    assert "Nothing was rolled back. 0001_initial cannot be undone: it made the database" in result.stdout
    assert _recorded(copy) == before


def test_every_other_migration_can_be_undone_and_done_again(copy):
    """An empty database, all the way back and forward again: the schema
    comes out as it went in."""
    def schema():
        with sqlite3.connect(copy) as db:
            return sorted(
                (kind, name, table, sorted(db.execute(f'SELECT name, type, "notnull", pk FROM pragma_table_info({name!r})')))
                for kind, name, table in db.execute("SELECT type, name, tbl_name FROM sqlite_master")
            )

    before = schema()
    back = run_oxyde(BACKEND, "migrate", "0001_initial", database=copy)
    assert back.returncode == 0, back.stdout + back.stderr
    assert _recorded(copy) == ["0001_initial"]
    again = run_oxyde(BACKEND, "migrate", database=copy)
    assert again.returncode == 0, again.stdout + again.stderr
    assert schema() == before


@pytest.mark.parametrize("target, refused", [("0001_a", "0002_b"), ("0002_b", None)])
def test_only_what_would_be_undone_is_asked(tmp_path, target, refused):
    project = tmp_path / "project"
    shutil.copytree(BACKEND / "app", project / "app", ignore=shutil.ignore_patterns("__pycache__"))
    shutil.copy(BACKEND / "oxyde_config.py", project)
    (project / "migrations").mkdir()
    undo = '\n\ndef downgrade(ctx):\n    ctx.execute("DROP TABLE {}")\n'
    for name, after, back in (("0001_a", None, True), ("0002_b", "0001_a", False), ("0003_c", "0002_b", True)):
        (project / "migrations" / f"{name}.py").write_text(
            f'depends_on = {after!r}\n\n\ndef upgrade(ctx):\n    ctx.execute("CREATE TABLE {name[-1]} (x)")\n'
            + (undo.format(name[-1]) if back else "")
        )
    path = tmp_path / "x.db"
    assert run_oxyde(project, "migrate", database=path).returncode == 0
    result = run_oxyde(project, "migrate", target, database=path)
    if refused:
        assert result.returncode == 1 and f"{refused} cannot be undone: it has no downgrade()." in result.stdout
        assert _recorded(path) == ["0001_a", "0002_b", "0003_c"]
    else:
        assert result.returncode == 0, result.stdout + result.stderr
        assert _recorded(path) == ["0001_a", "0002_b"]
