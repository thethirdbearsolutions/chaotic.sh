"""Tests for migrations/0052_activity_values_carry_enum_values.py (CHT-1347).

Status, priority and type changes already in the activity log carry the
enum's value afterwards, whichever form they were written in; every
other activity value is left as it was.
"""
import sqlite3
from contextlib import closing

import pytest

from .test_parent_user_fk_migration import _migrate

PREVIOUS = "0051_one_active_sprint_per_project"
THIS = "0052_activity_values_carry_enum_values"

_ROW = (
    "INSERT INTO issue_activities (id, issue_id, activity_type, field_name, old_value, new_value, created_at) "
    "VALUES (?, NULL, ?, ?, ?, ?, '2026-10-01 09:00:00.000000')"
)

ROWS = [
    ("status", "STATUS_CHANGED", "status", "BACKLOG", "IN_PROGRESS"),
    ("legacy", "STATUS_CHANGED", "status", "IssueStatus.TODO", "IssueStatus.IN_REVIEW"),
    ("already", "STATUS_CHANGED", "status", "todo", "done"),
    ("priority", "PRIORITY_CHANGED", "priority", "NO_PRIORITY", "HIGH"),
    ("type", "UPDATED", "issue_type", "TASK", "TECH_DEBT"),
    ("none", "PRIORITY_CHANGED", "priority", None, "URGENT"),
    # Not an enum field: left alone even when it looks like a name.
    ("title", "UPDATED", "title", "HIGH", "DONE"),
    ("move", "UPDATED", "identifier", "ENG-1", "OPS-2"),
    ("note", "RITUAL_ATTESTED", "review", None, "BACKLOG"),
    # A ritual named "status" whose note is a bare enum name.
    ("ritual", "RITUAL_ATTESTED", "status", None, "DONE"),
    ("lease", "LEASE_EXPIRED", "status", "IN_PROGRESS", "TODO"),
    ("batch", "UPDATED", "status", "TODO", "DONE"),
    ("intent", "INTENT_CANCELED", None, "user-1", "close"),
]


@pytest.fixture
def at_before(tmp_path):
    path = str(tmp_path / "activity.db")
    _migrate(path, target=PREVIOUS)
    with closing(sqlite3.connect(path)) as c:
        c.executemany(_ROW, ROWS)
        c.commit()
    return path


def _values(path):
    with closing(sqlite3.connect(path)) as c:
        return {r[0]: (r[1], r[2]) for r in c.execute("SELECT id, old_value, new_value FROM issue_activities")}


def test_enum_fields_carry_values(at_before):
    _migrate(at_before, target=THIS)
    v = _values(at_before)
    assert v["status"] == ("backlog", "in_progress")
    assert v["legacy"] == ("todo", "in_review")
    assert v["already"] == ("todo", "done")
    assert v["priority"] == ("no_priority", "high")
    assert v["type"] == ("task", "tech_debt")
    assert v["none"] == (None, "urgent")
    assert v["lease"] == ("in_progress", "todo")
    assert v["batch"] == ("todo", "done")


def test_other_values_untouched(at_before):
    _migrate(at_before, target=THIS)
    v = _values(at_before)
    assert v["title"] == ("HIGH", "DONE")
    assert v["move"] == ("ENG-1", "OPS-2")
    assert v["note"] == (None, "BACKLOG")
    assert v["ritual"] == (None, "DONE")
    assert v["intent"] == ("user-1", "close")

