"""A rollback that cannot be finished is not started (CHT-2392)."""
import hashlib
import inspect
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


def test_what_it_copies_from_oxyde_is_unchanged():
    """Fails when an Oxyde upgrade changes how it chooses what to undo:
    look whether `whole_rollback` still asks about the same migrations."""
    sources = {
        "executor.rollback_migrations": whole_rollback.oxyde_rollback_migrations,
        "executor._get_migration_dependency": executor._get_migration_dependency,
    }
    assert whole_rollback.PORTED_FROM == {
        name: hashlib.sha256(inspect.getsource(function).encode()).hexdigest() for name, function in sources.items()
    }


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


def test_a_fake_zero_only_forgets(copy):
    """`--fake` undoes nothing, so what cannot be undone does not matter."""
    result = run_oxyde(BACKEND, "migrate", "zero", "--fake", database=copy)
    assert result.returncode == 0, result.stdout + result.stderr
    assert _recorded(copy) == []
    with sqlite3.connect(copy) as db:
        assert db.execute("SELECT count(*) FROM issues").fetchone() == (0,)


def test_going_back_keeps_every_pending_ritual(copy):
    """0005 went back to one row per ritual, which the index for one row per
    intent refused as soon as a ticket was waiting for anything."""
    now = "2026-01-02 03:04:05"
    with sqlite3.connect(copy) as db:
        def add(table, **values):
            for _, name, kind, required, default, key in db.execute(f"PRAGMA table_info({table})").fetchall():
                if required and default is None and name not in values:
                    values[name] = now if "DATE" in kind.upper() or "TIME" in kind.upper() else (
                        0 if "INT" in kind.upper() or "BOOL" in kind.upper() else f"{table}-{name}-{values.get('id')}")
            db.execute(
                f"INSERT INTO {table} ({', '.join(values)}) VALUES ({', '.join('?' * len(values))})",
                list(values.values()),
            )

        add("users", id="u")
        add("teams", id="t")
        add("projects", id="p", team_id="t")
        for ritual in "abc":
            add("rituals", id=ritual, project_id="p", name=ritual)
        for issue in ("waits", "closed", "migrated"):
            add("issues", id=issue, project_id="p", creator_id="u", status="TODO", priority="LOW", issue_type="TASK")
        for limbo, cleared in (("waits", None), ("closed", now), ("migrated", None)):
            add("ticket_limbo", id=limbo, issue_id=limbo, limbo_type="CLOSE", requested_by_id="u", cleared_at=cleared)
        for blocker, limbo, ritual, resolved in (
            ("1", "waits", "a", now), ("2", "waits", "b", None), ("3", "waits", "c", None),
            ("4", "closed", "a", now), ("5", "closed", "b", now),
            # As 0005 itself makes them: the first blocker has its intent's id.
            ("migrated", "migrated", "a", now), ("6", "migrated", "b", None),
        ):
            add("ticket_limbo_blockers", id=blocker, limbo_id=limbo, ritual_id=ritual, resolved_at=resolved)

    back = run_oxyde(BACKEND, "migrate", "0004_ritual_intent_unique_indexes", database=copy)
    assert back.returncode == 0, back.stdout + back.stderr
    rows = [
        ("closed", "a", 1), ("closed", "b", 1), ("migrated", "a", 1), ("migrated", "b", 0),
        ("waits", "a", 1), ("waits", "b", 0), ("waits", "c", 0),
    ]
    with sqlite3.connect(copy) as db:
        assert db.execute(
            "SELECT issue_id, ritual_id, cleared_at IS NOT NULL FROM ticket_limbo ORDER BY 1, 2"
        ).fetchall() == rows

    again = run_oxyde(BACKEND, "migrate", database=copy)
    assert again.returncode == 0, again.stdout + again.stderr
    with sqlite3.connect(copy) as db:
        assert db.execute(
            "SELECT l.issue_id, b.ritual_id, b.resolved_at IS NOT NULL FROM ticket_limbo_blockers b "
            "JOIN ticket_limbo l ON l.id = b.limbo_id ORDER BY 1, 2"
        ).fetchall() == rows
        assert db.execute(
            "SELECT issue_id, count(*) FROM ticket_limbo WHERE cleared_at IS NULL GROUP BY 1 ORDER BY 1"
        ).fetchall() == [("migrated", 1), ("waits", 1)]


UNDO = '\n\ndef downgrade(ctx):\n    ctx.execute("DROP TABLE {}")\n'


@pytest.mark.parametrize("target, change, refused", [
    ("0001_a", {}, None),
    ("0002_b", {"0002_b": ""}, None),  # only what would be undone is asked
    ("0001_a", {"0002_b": ""}, "0002_b cannot be undone: it has no downgrade()."),
    ("0001_a", {"0002_b": "\n\ndowngrade = None\n"}, "0002_b cannot be undone: it has no downgrade()."),
    ("0001_a", {"0002_b": None}, "0002_b cannot be undone: its file is not in the migrations directory."),
    ("0001_a", "recorded out of order", "0002_b cannot be undone: 0003_c depends on it, and would still be there."),
])
def test_all_of_it_or_none(tmp_path, target, change, refused):
    """`change` is what becomes of a migration after it was applied: its
    downgrade, or no file (None)."""
    project = tmp_path / "project"
    shutil.copytree(BACKEND / "app", project / "app", ignore=shutil.ignore_patterns("__pycache__"))
    shutil.copy(BACKEND / "oxyde_config.py", project)
    names = ["0001_a", "0002_b", "0003_c"]
    after = dict(zip(names, (None, *names)))
    (project / "migrations").mkdir()

    def write(name, undo):
        (project / "migrations" / f"{name}.py").write_text(
            f'depends_on = {after[name]!r}\n\n\ndef upgrade(ctx):\n    ctx.execute("CREATE TABLE {name[-1]} (x)")\n{undo}')

    for name in names:
        write(name, UNDO.format(name[-1]))
    path = tmp_path / "x.db"
    assert run_oxyde(project, "migrate", database=path).returncode == 0
    if change == "recorded out of order":
        with sqlite3.connect(path) as db:
            db.executescript(
                "UPDATE oxyde_migrations SET name = 'x' WHERE name = '0002_b';"
                "UPDATE oxyde_migrations SET name = '0002_b' WHERE name = '0003_c';"
                "UPDATE oxyde_migrations SET name = '0003_c' WHERE name = 'x';"
            )
        change = {}
    for name, downgrade in change.items():
        if downgrade is None:
            (project / "migrations" / f"{name}.py").unlink()
        else:
            write(name, downgrade)

    result = run_oxyde(project, "migrate", target, database=path)
    if refused:
        assert result.returncode == 1 and f"Nothing was rolled back. {refused}" in " ".join(result.stdout.split())
        assert _recorded(path) == names
    else:
        assert result.returncode == 0, result.stdout + result.stderr
        assert _recorded(path) == names[:names.index(target) + 1]
