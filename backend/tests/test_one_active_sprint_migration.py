"""Tests for migrations/0051_one_active_sprint_per_project.py (CHT-1242).

A project that already has more than one active sprint keeps the oldest;
the others are closed and their open issues move to the one that stays.
Then the partial unique index refuses a second active sprint in a
project, and leaves planned and completed sprints, and other projects,
alone.
"""
import sqlite3
from contextlib import closing

import pytest

from .test_parent_user_fk_migration import _migrate

PREVIOUS = "0050_issue_aliases"
THIS = "0051_one_active_sprint_per_project"
INDEX = "sprints_one_active_per_project_uq"

T1, T2, T3 = "2026-10-01 09:00:00.000000", "2026-10-01 10:00:00.000000", "2026-10-01 11:00:00.000000"

_SPRINT = (
    "INSERT INTO sprints (id, project_id, name, status, limbo, points_spent, created_at, updated_at) "
    "VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
)
_ISSUE = (
    "INSERT INTO issues (id, project_id, identifier, number, title, status, sprint_id, created_at, updated_at) "
    "VALUES (?, ?, ?, ?, 'x', ?, ?, ?, ?)"
)


@pytest.fixture
def at_before(tmp_path):
    path = str(tmp_path / "sprints.db")
    _migrate(path, target=PREVIOUS)
    with closing(sqlite3.connect(path)) as c:
        c.executemany(_SPRINT, [
            # ENG: three active; the oldest stays.
            ("eng-b", "eng", "Sprint 2", "ACTIVE", 1, 3, T2, T2),
            ("eng-a", "eng", "Sprint 1", "ACTIVE", 0, 5, T1, T1),
            ("eng-c", "eng", "Sprint 3", "ACTIVE", 0, 0, T3, T3),
            ("eng-planned", "eng", "Sprint 4", "PLANNED", 0, 0, T3, T3),
            ("eng-done", "eng", "Sprint 0", "COMPLETED", 0, 20, T1, T1),
            # OPS: equal created_at, the smaller id stays.
            ("ops-y", "ops", "Sprint 1", "ACTIVE", 0, 0, T1, T1),
            ("ops-x", "ops", "Sprint 1", "ACTIVE", 0, 0, T1, T1),
            # APP: one active, untouched.
            ("app-a", "app", "Sprint 1", "ACTIVE", 0, 2, T1, T1),
        ])
        c.executemany(_ISSUE, [
            ("i-open", "eng", "ENG-1", 1, "TODO", "eng-b", T1, T1),
            ("i-review", "eng", "ENG-2", 2, "IN_REVIEW", "eng-c", T1, T1),
            ("i-done", "eng", "ENG-3", 3, "DONE", "eng-b", T1, T1),
            ("i-canceled", "eng", "ENG-4", 4, "CANCELED", "eng-c", T1, T1),
            ("i-kept", "eng", "ENG-5", 5, "BACKLOG", "eng-a", T1, T1),
            ("i-planned", "eng", "ENG-6", 6, "TODO", "eng-planned", T1, T1),
            ("i-ops", "ops", "OPS-1", 1, "IN_PROGRESS", "ops-y", T1, T1),
        ])
        c.commit()
    return path


def _sprints(path):
    with closing(sqlite3.connect(path)) as c:
        return {r[0]: r[1:] for r in c.execute("SELECT id, status, limbo, points_spent, closed_at FROM sprints")}


def _issue_sprints(path):
    with closing(sqlite3.connect(path)) as c:
        return dict(c.execute("SELECT id, sprint_id FROM issues"))


def test_duplicates_closed_keeping_the_oldest(at_before):
    _migrate(at_before, target=THIS)
    sprints = _sprints(at_before)
    active = {sid for sid, row in sprints.items() if row[0] == "ACTIVE"}
    assert active == {"eng-a", "ops-x", "app-a"}
    for sid in ("eng-b", "eng-c", "ops-y"):
        status, limbo, points, closed_at = sprints[sid]
        assert (status, limbo) == ("COMPLETED", 0)
        assert closed_at is not None
    # Points stay where they were charged; other sprints are untouched.
    assert sprints["eng-b"][2] == 3 and sprints["eng-a"][2] == 5
    assert sprints["eng-planned"][0] == "PLANNED"
    # eng-b was in limbo: the project stays blocked, on the kept sprint.
    assert sprints["eng-a"][1] == 1
    assert sprints["ops-x"][1] == 0 and sprints["app-a"][1] == 0
    assert sprints["eng-done"][0] == "COMPLETED" and sprints["eng-done"][3] is None


def test_open_issues_move_to_the_sprint_that_stays(at_before):
    _migrate(at_before, target=THIS)
    assert _issue_sprints(at_before) == {
        "i-open": "eng-a",
        "i-review": "eng-a",
        "i-done": "eng-b",
        "i-canceled": "eng-c",
        "i-kept": "eng-a",
        "i-planned": "eng-planned",
        "i-ops": "ops-x",
    }


def test_the_index_refuses_a_second_active_sprint_only(at_before):
    _migrate(at_before, target=THIS)
    with closing(sqlite3.connect(at_before)) as c:
        assert INDEX in {row[1] for row in c.execute("PRAGMA index_list('sprints')")}
        with pytest.raises(sqlite3.IntegrityError):
            c.execute(_SPRINT, ("eng-again", "eng", "Sprint 9", "ACTIVE", 0, 0, T3, T3))
        c.execute(_SPRINT, ("eng-p2", "eng", "Sprint 10", "PLANNED", 0, 0, T3, T3))
        c.execute(_SPRINT, ("new-a", "new", "Sprint 1", "ACTIVE", 0, 0, T3, T3))
        assert c.execute("PRAGMA integrity_check").fetchall() == [("ok",)]


def test_a_database_with_no_duplicates_is_unchanged(tmp_path):
    path = str(tmp_path / "clean.db")
    _migrate(path, target=PREVIOUS)
    with closing(sqlite3.connect(path)) as c:
        c.execute(_SPRINT, ("a", "eng", "Sprint 1", "ACTIVE", 0, 1, T1, T1))
        c.execute(_ISSUE, ("i", "eng", "ENG-1", 1, "TODO", "a", T1, T1))
        c.commit()
    _migrate(path, target=THIS)
    assert _sprints(path)["a"][0] == "ACTIVE" and _sprints(path)["a"][3] is None
    assert _issue_sprints(path) == {"i": "a"}
