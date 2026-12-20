"""Tests for migrations/0064_one_planned_sprint_per_project.py (CHT-2176).

A project that already has more than one planned sprint keeps the
oldest; the issues and documents of the others move to it, and the
others are deleted, or closed when budget transactions or ritual
attestations name them. Active and completed sprints, and other
projects, are left alone.
"""
import sqlite3
from contextlib import closing

import pytest

from .test_parent_user_fk_migration import _migrate

PREVIOUS = "0063_inbox_entry_handle_user_id"
THIS = "0064_one_planned_sprint_per_project"

T1, T2, T3 = "2026-10-01 09:00:00.000000", "2026-10-01 10:00:00.000000", "2026-10-01 11:00:00.000000"

_SPRINT = (
    "INSERT INTO sprints (id, project_id, name, status, limbo, points_spent, created_at, updated_at) "
    "VALUES (?, ?, ?, ?, 0, 0, ?, ?)"
)
_ISSUE = (
    "INSERT INTO issues (id, project_id, identifier, number, title, status, sprint_id, created_at, updated_at) "
    "VALUES (?, ?, ?, ?, 'x', ?, ?, ?, ?)"
)
_DOC = (
    "INSERT INTO documents (id, team_id, project_id, sprint_id, title, created_at, updated_at) "
    "VALUES (?, 'team', ?, ?, 'd', ?, ?)"
)


@pytest.fixture
def at_before(tmp_path):
    path = str(tmp_path / "sprints.db")
    _migrate(path, target=PREVIOUS)
    with closing(sqlite3.connect(path)) as c:
        c.executemany(_SPRINT, [
            # ENG: three planned; the oldest stays.
            ("eng-active", "eng", "Sprint 1", "ACTIVE", T1, T1),
            ("eng-p-b", "eng", "Sprint 3", "PLANNED", T2, T2),
            ("eng-p-a", "eng", "Sprint 2", "PLANNED", T1, T1),
            ("eng-p-c", "eng", "Sprint 4", "PLANNED", T3, T3),
            ("eng-done", "eng", "Sprint 0", "COMPLETED", T1, T1),
            # OPS: equal created_at, the smaller id stays; the other has a
            # budget transaction, so it is closed rather than deleted.
            ("ops-y", "ops", "Sprint 2", "PLANNED", T1, T1),
            ("ops-x", "ops", "Sprint 2", "PLANNED", T1, T1),
            # APP: one planned, untouched.
            ("app-p", "app", "Sprint 2", "PLANNED", T1, T1),
        ])
        c.executemany(_ISSUE, [
            ("i-b", "eng", "ENG-1", 1, "TODO", "eng-p-b", T1, T1),
            ("i-c-done", "eng", "ENG-2", 2, "DONE", "eng-p-c", T1, T1),
            ("i-a", "eng", "ENG-3", 3, "BACKLOG", "eng-p-a", T1, T1),
            ("i-active", "eng", "ENG-4", 4, "TODO", "eng-active", T1, T1),
            ("i-ops", "ops", "OPS-1", 1, "TODO", "ops-y", T1, T1),
        ])
        c.executemany(_DOC, [
            ("d-c", "eng", "eng-p-c", T1, T1),
            ("d-active", "eng", "eng-active", T1, T1),
        ])
        c.execute(
            "INSERT INTO budget_transactions (id, sprint_id, points, issue_identifier, issue_title, sprint_name, "
            "created_at) VALUES ('bt', 'ops-y', 1, 'OPS-9', 'x', 'Sprint 2', ?)", (T1,),
        )
        c.commit()
    return path


def _sprints(path):
    with closing(sqlite3.connect(path)) as c:
        return {r[0]: r[1:] for r in c.execute("SELECT id, status, closed_at FROM sprints")}


def _sprint_of(path, table):
    with closing(sqlite3.connect(path)) as c:
        return dict(c.execute(f"SELECT id, sprint_id FROM {table}"))


def test_duplicates_go_keeping_the_oldest(at_before):
    _migrate(at_before, target=THIS)
    sprints = _sprints(at_before)
    planned = {sid for sid, row in sprints.items() if row[0] == "PLANNED"}
    assert planned == {"eng-p-a", "ops-x", "app-p"}
    # Nothing names eng-p-b or eng-p-c once their rows moved: deleted.
    assert "eng-p-b" not in sprints and "eng-p-c" not in sprints
    # A budget transaction names ops-y: closed, not deleted.
    assert sprints["ops-y"][0] == "COMPLETED" and sprints["ops-y"][1] is not None
    # Other sprints are untouched.
    assert sprints["eng-active"] == ("ACTIVE", None)
    assert sprints["eng-done"] == ("COMPLETED", None)


def test_issues_and_documents_move_to_the_sprint_that_stays(at_before):
    _migrate(at_before, target=THIS)
    assert _sprint_of(at_before, "issues") == {
        "i-b": "eng-p-a",
        "i-c-done": "eng-p-a",
        "i-a": "eng-p-a",
        "i-active": "eng-active",
        "i-ops": "ops-x",
    }
    assert _sprint_of(at_before, "documents") == {"d-c": "eng-p-a", "d-active": "eng-active"}
    with closing(sqlite3.connect(at_before)) as c:
        assert c.execute("SELECT sprint_id FROM budget_transactions").fetchall() == [("ops-y",)]


def test_the_result_has_one_planned_sprint_per_project_and_is_sound(at_before):
    _migrate(at_before, target=THIS)
    with closing(sqlite3.connect(at_before)) as c:
        counts = dict(c.execute(
            "SELECT project_id, COUNT(*) FROM sprints WHERE status = 'PLANNED' GROUP BY project_id"
        ))
        assert counts == {"eng": 1, "ops": 1, "app": 1}
        assert c.execute("PRAGMA integrity_check").fetchall() == [("ok",)]


def test_a_database_with_no_duplicates_is_unchanged(tmp_path):
    path = str(tmp_path / "clean.db")
    _migrate(path, target=PREVIOUS)
    with closing(sqlite3.connect(path)) as c:
        c.execute(_SPRINT, ("a", "eng", "Sprint 1", "ACTIVE", T1, T1))
        c.execute(_SPRINT, ("p", "eng", "Sprint 2", "PLANNED", T1, T1))
        c.execute(_ISSUE, ("i", "eng", "ENG-1", 1, "TODO", "p", T1, T1))
        c.commit()
    _migrate(path, target=THIS)
    assert _sprints(path) == {"a": ("ACTIVE", None), "p": ("PLANNED", None)}
    assert _sprint_of(path, "issues") == {"i": "p"}
