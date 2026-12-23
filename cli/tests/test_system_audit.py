"""`chaotic system audit removed-members` (CHT-1820).

Before CHT-1791 a user could hold two team_members rows for one team.
Removing them deleted one, and the other kept them a member. The audit
finds rows whose (team, user) has a removal after the row's joined_at,
from the team activity log (CHT-1843), the database's MEMBER revocation
events and the server's request log, and writes no data.
"""
import hashlib
import json
import shlex
import sqlite3
from datetime import datetime, timedelta

import pytest
from click.testing import CliRunner

from cli import system, system_audit

SCHEMA = """
CREATE TABLE team_members (
    id TEXT PRIMARY KEY, team_id TEXT NOT NULL, user_id TEXT,
    role TEXT NOT NULL, joined_at TEXT NOT NULL
);
CREATE TABLE revocation_events (
    id TEXT PRIMARY KEY, seq INTEGER NOT NULL, team_id TEXT, actor_id TEXT,
    target_type TEXT NOT NULL, target_id TEXT, filter TEXT, dry_run INTEGER NOT NULL DEFAULT 0,
    cascade_counts TEXT, reason TEXT, created_at TEXT NOT NULL
);
"""

ACTIVITY_SCHEMA = """
CREATE TABLE IF NOT EXISTS oxyde_migrations (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, applied_at TIMESTAMP NOT NULL
);
CREATE TABLE team_activities (
    id TEXT PRIMARY KEY, team_id TEXT NOT NULL, action TEXT NOT NULL, actor_id TEXT,
    target_user_id TEXT, invitation_id TEXT, email TEXT, role TEXT, old_role TEXT,
    created_at TEXT NOT NULL
);
"""


class Db:
    def __init__(self, path):
        self.path = path
        self.conn = sqlite3.connect(path)
        self.conn.execute("PRAGMA journal_mode=WAL")
        self.conn.executescript(SCHEMA)
        self.seq = 0

    def member(self, id, team, user, joined, role="MEMBER"):
        self.conn.execute(
            "INSERT INTO team_members (id, team_id, user_id, role, joined_at) VALUES (?, ?, ?, ?, ?)",
            (id, team, user, role, joined),
        )
        self.conn.commit()

    def event(self, id, team, target, at, target_type="MEMBER"):
        self.seq += 1
        self.conn.execute(
            "INSERT INTO revocation_events (id, seq, team_id, target_type, target_id, reason, created_at) "
            "VALUES (?, ?, ?, ?, ?, 'member_removed', ?)",
            (id, self.seq, team, target_type, target, at),
        )
        self.conn.commit()

    def activity_log(self, applied_at="2026-10-15 00:00:00"):
        """Migration 0038: the team_activities table, applied at
        `applied_at` (None: a table with no migration record)."""
        self.conn.executescript(ACTIVITY_SCHEMA)
        if applied_at is not None:
            self.conn.execute(
                "INSERT INTO oxyde_migrations (name, applied_at) VALUES ('0038_team_activities', ?)",
                (applied_at,),
            )
        self.conn.commit()

    def activity(self, id, team, target, at, action="MEMBER_REMOVED"):
        self.conn.execute(
            "INSERT INTO team_activities (id, team_id, action, actor_id, target_user_id, created_at) "
            "VALUES (?, ?, ?, 'admin', ?, ?)",
            (id, team, action, target, at),
        )
        self.conn.commit()

    def digest(self):
        return hashlib.sha256("\n".join(self.conn.iterdump()).encode()).hexdigest()


@pytest.fixture
def db(tmp_path):
    database = Db(tmp_path / "chaotic.db")
    yield database
    database.conn.close()


def run(*args, input=None):
    return CliRunner().invoke(system.system, ["audit", "removed-members", *args], input=input)


def ACCESS(team, user, status="204 No Content", method="DELETE", query=""):
    return f'INFO:     127.0.0.1:5000 - "{method} /api/teams/{team}/members/{user}{query} HTTP/1.1" {status}'


# Untimed: journalctl's default prefix has no year or offset; the bare log no time.
LOG = "\n".join([
    f"Oct 01 10:00:00 host uv[1]: {ACCESS('t1', 'u1')}",
    f"Oct 01 10:00:01 host uv[1]: {ACCESS('t1', 'u9', status='404 Not Found')}",
    f"Oct 01 10:00:02 host uv[1]: {ACCESS('t1', 'u8', status='403 Forbidden')}",
    f"Oct 01 10:00:03 host uv[1]: {ACCESS('t1', 'u7', method='GET', status='200 OK')}",
    ACCESS("t2", "u2", query="?x=1"),
]) + "\n"


def ids(report):
    return [f["member_id"] for f in report["findings"]]


class TestRemovalsInLog:
    def test_only_successful_member_deletes(self):
        found = system_audit.removals_in_log(LOG.splitlines(keepends=True))
        assert [(r.team_id, r.user_id) for r in found] == [("t1", "u1"), ("t2", "u2")]
        assert all(r.at is None for r in found)

    def test_a_bare_204_without_the_reason_phrase_counts(self):
        line = 'INFO:     127.0.0.1:1 - "DELETE /api/teams/t1/members/u1 HTTP/1.1" 204'
        assert len(system_audit.removals_in_log([line])) == 1

    @pytest.mark.parametrize("line", [
        # quoted inside another message, not uvicorn's access line
        'WARNING: title was INFO:     1.2.3.4:1 - "DELETE /api/teams/t1/members/u1 HTTP/1.1" 204',
        'Oct 01 10:00:00 host uv[1]: ERROR: x - "DELETE /api/teams/t1/members/u1 HTTP/1.1" 204',
        # the access line followed by more text
        'INFO:     1.2.3.4:1 - "DELETE /api/teams/t1/members/u1 HTTP/1.1" 204 No Content and more',
        # an app logger's line, which has no space after "INFO:"
        'INFO:app.x:     1.2.3.4:1 - "DELETE /api/teams/t1/members/u1 HTTP/1.1" 204',
    ])
    def test_the_whole_line_must_be_an_access_line(self, line):
        assert system_audit.removals_in_log([line]) == []

    def test_short_iso_times_are_read_as_utc(self):
        (whole, precise) = system_audit.removals_in_log([
            f"2026-10-14T14:00:00+0200 host uv[1]: {ACCESS('t1', 'u1')}",
            f"2026-10-14T12:00:00.250000+00:00 host uv[1]: {ACCESS('t1', 'u2')}",
        ])
        assert whole.at == datetime(2026, 10, 14, 12, 0, 0)
        assert whole.until == datetime(2026, 10, 14, 12, 0, 1)  # a whole second covers that second
        assert whole.text == "2026-10-14T14:00:00+0200"
        assert precise.at == precise.until == datetime(2026, 10, 14, 12, 0, 0, 250000)


class TestAuditRemovedMembers:
    def test_reports_a_leftover_and_not_a_rejoin_or_a_bystander(self, db):
        # u1 held two rows; the removal deleted one, this one is left over.
        db.member("m-left", "t1", "u1", "2026-10-01 09:00:00.000000")
        db.event("e1", "t1", "u1", "2026-10-14 12:00:00.000000")
        # u2 was removed, then invited back: the new row postdates the removal.
        db.event("e2", "t1", "u2", "2026-10-14 12:00:00.000000")
        db.member("m-back", "t1", "u2", "2026-10-14 13:00:00.000000")
        # u1 is still a legitimate member of another team.
        db.member("m-other", "t2", "u1", "2026-10-01 09:00:00.000000")
        # u3 was never removed; a non-member event about u3 does not count.
        db.member("m-u3", "t1", "u3", "2026-10-01 09:00:00.000000")
        db.event("e3", "t1", "u3", "2026-10-14 12:00:00.000000", target_type="IDENTITY")

        report = system_audit.audit_removed_members(db.path)

        assert report["coverage"] == "partial" and report["log_removals"] is None
        assert report["recorded_since"] == "2026-10-14 12:00:00.000000"
        assert report["findings"] == [{
            "member_id": "m-left", "team_id": "t1", "user_id": "u1", "role": "MEMBER",
            "joined_at": "2026-10-01 09:00:00.000000",
            "removals": [{
                "source": "revocation_event", "activity_id": None, "revocation_event_id": "e1",
                "removed_at": "2026-10-14 12:00:00.000000", "ordering": "removed_after_joined",
            }],
            "remedy": ["as an admin of team t1: chaotic team use t1", "chaotic team remove-member u1"],
        }]

    def test_compares_times_not_text(self, db):
        # As text, a legacy 'T' form sorts after every space form of the
        # same day, so m2's removal would look later than its 13:00
        # membership. It is earlier, and m2 is not reported.
        db.event("e1", "t1", "u1", "2026-10-14T12:00:00+00:00")
        db.member("m1", "t1", "u1", "2026-10-14 11:30:00.000000+00:00")
        db.member("m2", "t2", "u1", "2026-10-14 13:00:00")
        db.event("e2", "t2", "u1", "2026-10-14T12:00:00Z")
        assert ids(system_audit.audit_removed_members(db.path)) == ["m1"]

    def test_recorded_since_is_the_earliest_by_time(self, db):
        db.event("e1", "t1", "u1", "2026-10-14T09:00:00")      # sorts last as text, earliest in time
        db.event("e2", "t1", "u2", "2026-10-14 10:00:00.000000")
        assert system_audit.audit_removed_members(db.path)["recorded_since"] == "2026-10-14T09:00:00"

    def test_unparseable_timestamps_are_reported_not_dropped(self, db):
        db.member("m1", "t1", "u1", "garbage")
        db.event("e1", "t1", "u1", "2026-10-14 12:00:00")
        (finding,) = system_audit.audit_removed_members(db.path)["findings"]
        assert finding["removals"][0]["ordering"] == "unknown"

    def test_several_removals_of_one_row_are_listed_together(self, db):
        db.member("m1", "t1", "u1", "2026-10-01 09:00:00")
        db.event("e1", "t1", "u1", "2026-10-14 12:00:00")
        db.event("e2", "t1", "u1", "2026-10-14 15:00:00")
        (finding,) = system_audit.audit_removed_members(db.path)["findings"]
        assert [r["revocation_event_id"] for r in finding["removals"]] == ["e1", "e2"]

    def test_an_only_owner_leftover_is_ended_by_hand_with_a_successor(self, db):
        """PR #455 review 4: the recipe never leaves the team without an
        owner: it promotes the longest-standing admin (else member) in the
        same transaction, and deletes only if that took."""
        db.member("m-own", "t1", "u1", "2026-10-01 09:00:00", role="OWNER")
        db.member("m-mem", "t1", "u5", "2026-09-01 09:00:00", role="MEMBER")
        db.member("m-adm2", "t1", "u7", "2026-10-02 09:00:00", role="ADMIN")
        db.member("m-adm", "t1", "u6", "2026-10-01 10:00:00", role="ADMIN")
        db.event("e1", "t1", "u1", "2026-10-14 12:00:00")
        (finding,) = system_audit.audit_removed_members(db.path)["findings"]
        remedy = "\n".join(finding["remedy"])
        assert "the team's only owner" in remedy
        assert "chaotic team transfer-ownership NEW_OWNER" in remedy
        assert "chaotic system backup" in remedy
        assert "making user u6 (now admin) the owner" in remedy
        assert "revoke the keys user u1 holds" in remedy
        (step,) = [s for s in finding["remedy"] if s.startswith("sqlite3 ")]
        db.conn.executescript(shlex.split(step)[2])
        rows = dict(db.conn.execute("SELECT id, role FROM team_members").fetchall())
        assert rows == {"m-mem": "MEMBER", "m-adm": "OWNER", "m-adm2": "ADMIN"}

    def test_a_successor_whose_role_changed_meanwhile_deletes_nothing(self, db):
        db.member("m-own", "t1", "u1", "2026-10-01 09:00:00", role="OWNER")
        db.member("m-adm", "t1", "u6", "2026-10-01 10:00:00", role="ADMIN")
        db.event("e1", "t1", "u1", "2026-10-14 12:00:00")
        (finding,) = system_audit.audit_removed_members(db.path)["findings"]
        (step,) = [s for s in finding["remedy"] if s.startswith("sqlite3 ")]
        db.conn.execute("UPDATE team_members SET role = 'MEMBER' WHERE id = 'm-adm'")
        db.conn.commit()
        db.conn.executescript(shlex.split(step)[2])
        rows = dict(db.conn.execute("SELECT id, role FROM team_members").fetchall())
        assert rows == {"m-own": "OWNER", "m-adm": "MEMBER"}

    def test_an_only_owner_with_no_one_to_succeed_them_gets_no_recipe(self, db):
        db.member("m-own", "t1", "u1", "2026-10-01 09:00:00", role="OWNER")
        db.event("e1", "t1", "u1", "2026-10-14 12:00:00")
        (finding,) = system_audit.audit_removed_members(db.path)["findings"]
        remedy = "\n".join(finding["remedy"])
        assert not any(step.startswith("sqlite3 ") for step in finding["remedy"])
        assert "would leave it with no owner" in remedy
        assert "chaotic team transfer-ownership NEW_OWNER" in remedy

    def test_an_owner_leftover_beside_another_owner_is_ended_through_the_api(self, db):
        """CHT-1848: an owner removes another owner while one remains."""
        db.member("m-own", "t1", "u1", "2026-10-01 09:00:00", role="OWNER")
        db.member("m-other", "t1", "u2", "2026-10-01 09:00:00", role="OWNER")
        db.event("e1", "t1", "u1", "2026-10-14 12:00:00")
        (finding,) = system_audit.audit_removed_members(db.path)["findings"]
        assert finding["remedy"] == [
            "as another owner of team t1: chaotic team use t1",
            "chaotic team remove-member u1",
        ]

    def test_an_owner_who_cannot_act_as_one_does_not_count(self, db):
        """With a users table, the other owner must be a person with an
        active account, as the server requires."""
        db.conn.executescript(
            "CREATE TABLE users (id TEXT PRIMARY KEY, is_agent INTEGER NOT NULL, is_active INTEGER NOT NULL);"
            "INSERT INTO users VALUES ('u1', 0, 1), ('u-agent', 1, 1), ('u-off', 0, 0), ('u-ok', 0, 1);"
        )
        db.member("m-own", "t1", "u1", "2026-10-01 09:00:00", role="OWNER")
        db.member("m-agent", "t1", "u-agent", "2026-10-01 09:00:00", role="OWNER")
        db.member("m-off", "t1", "u-off", "2026-10-01 09:00:00", role="OWNER")
        db.event("e1", "t1", "u1", "2026-10-14 12:00:00")
        (finding,) = system_audit.audit_removed_members(db.path)["findings"]
        assert finding["remedy"][0].startswith("user u1 is the team's only owner")
        db.member("m-ok", "t1", "u-ok", "2026-10-01 09:00:00", role="OWNER")
        (finding,) = system_audit.audit_removed_members(db.path)["findings"]
        assert finding["remedy"][-1] == "chaotic team remove-member u1"

    def test_two_owner_leftovers_do_not_count_each_other(self, db):
        db.member("m-a", "t1", "u1", "2026-10-01 09:00:00", role="OWNER")
        db.member("m-b", "t1", "u2", "2026-10-01 09:00:00", role="OWNER")
        db.event("e1", "t1", "u1", "2026-10-14 12:00:00")
        db.event("e2", "t1", "u2", "2026-10-14 12:00:00")
        findings = system_audit.audit_removed_members(db.path)["findings"]
        assert len(findings) == 2
        for finding in findings:
            assert finding["remedy"][0].endswith("the API never removes a team's last owner.")

    def test_a_successor_must_be_an_active_person(self, db):
        db.conn.executescript(
            "CREATE TABLE users (id TEXT PRIMARY KEY, is_agent INTEGER NOT NULL, is_active INTEGER NOT NULL);"
            "INSERT INTO users VALUES ('u1', 0, 1), ('u-agent', 1, 1), ('u-off', 0, 0), ('u-ok', 0, 1);"
        )
        db.member("m-own", "t1", "u1", "2026-10-01 09:00:00", role="OWNER")
        db.member("m-agent", "t1", "u-agent", "2026-09-01 09:00:00", role="ADMIN")
        db.member("m-off", "t1", "u-off", "2026-09-01 09:00:00", role="ADMIN")
        db.member("m-ok", "t1", "u-ok", "2026-10-05 09:00:00", role="MEMBER")
        db.event("e1", "t1", "u1", "2026-10-14 12:00:00")
        (finding,) = system_audit.audit_removed_members(db.path)["findings"]
        assert "making user u-ok (now member)" in "\n".join(finding["remedy"])

    def test_changes_no_data(self, db):
        db.member("m-left", "t1", "u1", "2026-10-01 09:00:00")
        db.event("e1", "t1", "u1", "2026-10-14 12:00:00")
        before = db.digest()
        assert run("--db", str(db.path)).exit_code == 1
        assert db.digest() == before


class TestActivitySource:
    """The team activity log (migration 0038) has every removal since it
    was applied, connection or not (CHT-1843)."""

    def test_a_removal_that_ended_nothing_is_found(self, db):
        db.activity_log()
        db.member("m-left", "t1", "u1", "2026-10-01 09:00:00")
        db.activity("a1", "t1", "u1", "2026-10-16 12:00:00.000000")
        db.activity("a2", "t1", "u1", "2026-10-16 13:00:00.000000", action="ROLE_CHANGED")
        report = system_audit.audit_removed_members(db.path)
        assert report["activity_since"] == "2026-10-15 00:00:00"
        (finding,) = report["findings"]
        assert finding["removals"] == [{
            "source": "team_activity", "activity_id": "a1", "revocation_event_id": None,
            "removed_at": "2026-10-16 12:00:00.000000", "ordering": "removed_after_joined",
        }]
        result = run("--db", str(db.path))
        assert result.exit_code == 1 and "team activity a1" in result.output

    def test_a_rejoin_after_the_removal_is_not_reported(self, db):
        db.activity_log()
        db.activity("a1", "t1", "u1", "2026-10-16 12:00:00")
        db.member("m-back", "t1", "u1", "2026-10-16 13:00:00")
        report = system_audit.audit_removed_members(db.path)
        assert report["findings"] == [] and report["coverage"] == "complete"

    def test_memberships_newer_than_the_log_make_a_clean_result_without_one(self, db):
        db.activity_log()
        db.member("m1", "t1", "u1", "2026-10-15 00:00:00")
        result = run("--db", str(db.path), "--json")
        assert result.exit_code == system_audit.AUDIT_CLEAN
        assert json.loads(result.stdout)["coverage"] == "complete"
        text = " ".join(run("--db", str(db.path)).output.split())
        assert "records every removal the server made since" in text and "No membership outlived a removal" in text

    def test_an_older_membership_still_needs_the_log(self, db):
        db.activity_log()
        db.member("m-old", "t1", "u1", "2026-10-14 23:59:59")
        assert run("--db", str(db.path)).exit_code == system_audit.AUDIT_PARTIAL
        result = run("--db", str(db.path), "--log", "-", "--json", input="")
        assert result.exit_code == system_audit.AUDIT_CLEAN
        assert json.loads(result.stdout)["coverage"] == "database+log"

    def test_a_table_without_a_migration_record_is_not_complete(self, db):
        db.activity_log(applied_at=None)
        db.member("m1", "t1", "u1", "2026-10-16 00:00:00")
        report = system_audit.audit_removed_members(db.path)
        assert report["activity_since"] is None and report["coverage"] == "partial"

    def test_older_sources_count_only_before_the_log(self, db):
        """A removal after 0038 is the activity row's; the revocation event
        and the timed log line of the same removal are not listed again.
        Ones from before it, and an untimed line, still are."""
        db.activity_log()
        db.member("m1", "t1", "u1", "2026-10-01 09:00:00")
        db.activity("a1", "t1", "u1", "2026-10-16 12:00:00")
        db.event("e-new", "t1", "u1", "2026-10-16 12:00:00")
        db.event("e-old", "t1", "u1", "2026-10-14 12:00:00")
        log = "\n".join([
            f"2026-10-16T12:00:00+0000 host uv[1]: {ACCESS('t1', 'u1')}",
            f"2026-10-14T12:00:00+0000 host uv[1]: {ACCESS('t1', 'u1')}",
            ACCESS("t1", "u1"),
        ])
        report = json.loads(run("--db", str(db.path), "--log", "-", "--json", input=log).stdout)
        (finding,) = report["findings"]
        assert [(r["source"], r["activity_id"] or r["revocation_event_id"] or r["removed_at"])
                for r in finding["removals"]] == [
            ("team_activity", "a1"),
            ("revocation_event", "e-old"),
            ("request_log", "2026-10-14T12:00:00+0000"),
            ("request_log", None),
        ]

    def test_changes_no_data(self, db):
        db.activity_log()
        db.member("m-left", "t1", "u1", "2026-10-01 09:00:00")
        db.activity("a1", "t1", "u1", "2026-10-16 12:00:00")
        before = db.digest()
        assert run("--db", str(db.path)).exit_code == 1
        assert db.digest() == before


class TestActivityLogGaps:
    """PR #451 review 5: what the activity log does not have."""

    def test_a_removal_by_an_older_server_after_the_migrate_is_still_found(self, db):
        """A hand-run migrate against a live server: until it restarts, its
        removals write no activity row. Their revocation event and log
        line still count."""
        db.activity_log("2026-10-15 00:00:00")
        db.member("m-left", "t1", "u1", "2026-10-01 09:00:00")
        db.event("e-window", "t1", "u1", "2026-10-15 00:05:00")
        log = f"2026-10-15T00:06:00+0000 host uv[1]: {ACCESS('t1', 'u1')}"
        report = json.loads(run("--db", str(db.path), "--log", "-", "--json", input=log).stdout)
        (finding,) = report["findings"]
        assert [r["source"] for r in finding["removals"]] == ["revocation_event", "request_log"]

    def test_the_owner_remedy_writes_the_log_rows_too(self, db):
        db.activity_log()
        db.member("m-own", "t1", "u1", "2026-10-01 09:00:00", role="OWNER")
        db.member("m-adm", "t1", "u6", "2026-10-01 10:00:00", role="ADMIN")
        db.activity("a1", "t1", "u1", "2026-10-16 12:00:00")
        (finding,) = system_audit.audit_removed_members(db.path)["findings"]
        (step,) = [s for s in finding["remedy"] if s.startswith("sqlite3 ")]
        sql = shlex.split(step)[2]
        assert sql.startswith("BEGIN; UPDATE team_members SET role = 'OWNER' WHERE id = 'm-adm'")
        db.conn.executescript(sql)
        assert dict(db.conn.execute("SELECT id, role FROM team_members").fetchall()) == {"m-adm": "OWNER"}
        rows = db.conn.execute(
            "SELECT team_id, action, actor_id, target_user_id, role, old_role, created_at FROM team_activities "
            "WHERE id != 'a1' ORDER BY action DESC"
        ).fetchall()
        assert [r[:6] for r in rows] == [
            ("t1", "ROLE_CHANGED", None, "u6", "OWNER", "ADMIN"),
            ("t1", "MEMBER_REMOVED", None, "u1", "OWNER", None),
        ]
        assert all(system_audit._parse_stored_datetime(r[6]) is not None for r in rows)

    def test_a_recipe_that_does_nothing_logs_nothing(self, db):
        db.activity_log()
        db.member("m-own", "t1", "u1", "2026-10-01 09:00:00", role="OWNER")
        db.member("m-adm", "t1", "u6", "2026-10-01 10:00:00", role="ADMIN")
        db.activity("a1", "t1", "u1", "2026-10-16 12:00:00")
        (finding,) = system_audit.audit_removed_members(db.path)["findings"]
        (step,) = [s for s in finding["remedy"] if s.startswith("sqlite3 ")]
        db.conn.execute("DELETE FROM team_members WHERE id = 'm-adm'")
        db.conn.commit()
        db.conn.executescript(shlex.split(step)[2])
        assert db.conn.execute("SELECT count(*) FROM team_activities WHERE id != 'a1'").fetchone()[0] == 0
        assert db.conn.execute("SELECT count(*) FROM team_members").fetchone()[0] == 1

    def test_without_the_activity_table_the_owner_remedy_writes_no_log(self, db):
        db.member("m-own", "t1", "u1", "2026-10-01 09:00:00", role="OWNER")
        db.member("m-adm", "t1", "u6", "2026-10-01 10:00:00", role="ADMIN")
        db.event("e1", "t1", "u1", "2026-10-14 12:00:00")
        (finding,) = system_audit.audit_removed_members(db.path)["findings"]
        (step,) = [s for s in finding["remedy"] if s.startswith("sqlite3 ")]
        assert "team_activities" not in step

    def test_a_recipe_whose_delete_found_nothing_logs_no_removal(self, db):
        """CHT-1862: the promotion took but the leftover was gone by then
        (ended meanwhile): the role change is logged, no removal is."""
        db.activity_log()
        db.member("m-own", "t1", "u1", "2026-10-01 09:00:00", role="OWNER")
        db.member("m-adm", "t1", "u6", "2026-10-01 10:00:00", role="ADMIN")
        db.activity("a1", "t1", "u1", "2026-10-16 12:00:00")
        (finding,) = system_audit.audit_removed_members(db.path)["findings"]
        (step,) = [s for s in finding["remedy"] if s.startswith("sqlite3 ")]
        db.conn.execute("DELETE FROM team_members WHERE id = 'm-own'")
        db.conn.commit()
        db.conn.executescript(shlex.split(step)[2])
        assert db.conn.execute(
            "SELECT action, target_user_id FROM team_activities WHERE id != 'a1'"
        ).fetchall() == [("ROLE_CHANGED", "u6")]


class TestMatchingOlderRecords:
    """CHT-1862: which revocation events and log lines are an activity
    row's own removal, and so are not listed again."""

    def test_a_rejoin_between_two_close_removals_keeps_the_second(self, db):
        """Removed (logged), let back in and removed again within seconds
        by a server not yet writing the log: the second removal's event
        is after the join, the row before it, so they are two removals."""
        db.activity_log()
        db.activity("a1", "t1", "u1", "2026-10-16 12:00:00")
        db.member("m-back", "t1", "u1", "2026-10-16 12:00:02")
        db.event("e2", "t1", "u1", "2026-10-16 12:00:04")
        (finding,) = system_audit.audit_removed_members(db.path)["findings"]
        assert [(r["source"], r["revocation_event_id"], r["ordering"]) for r in finding["removals"]] == [
            ("revocation_event", "e2", "removed_after_joined"),
        ]

    def test_a_row_accounts_for_one_event_only(self, db):
        db.activity_log()
        db.member("m-left", "t1", "u1", "2026-10-01 09:00:00")
        db.activity("a1", "t1", "u1", "2026-10-16 12:00:00")
        db.event("e1", "t1", "u1", "2026-10-16 12:00:00.100000")
        db.event("e2", "t1", "u1", "2026-10-16 12:00:03")
        (finding,) = system_audit.audit_removed_members(db.path)["findings"]
        assert [r["activity_id"] or r["revocation_event_id"] for r in finding["removals"]] == ["a1", "e2"]

    def test_a_slow_request_is_listed_once(self, db):
        """The log line is written when the request answers, which can be
        well over 5 s after its row when the revocation hooks are slow."""
        db.activity_log()
        db.member("m-left", "t1", "u1", "2026-10-01 09:00:00")
        db.activity("a1", "t1", "u1", "2026-10-16 12:00:00")
        log = "\n".join([
            f"2026-10-16T12:00:20+0000 host uv[1]: {ACCESS('t1', 'u1')}",   # a1's, 20 s on
            f"2026-10-16T12:00:30+0000 host uv[1]: {ACCESS('t1', 'u1')}",   # a second line: not a1's
            f"2026-10-16T12:05:00+0000 host uv[1]: {ACCESS('t1', 'u1')}",   # too late to be a1's
            f"2026-10-16T11:59:50+0000 host uv[1]: {ACCESS('t1', 'u1')}",   # before a1 was written
        ])
        report = json.loads(run("--db", str(db.path), "--log", "-", "--json", input=log).stdout)
        (finding,) = report["findings"]
        assert [r["activity_id"] or r["removed_at"] for r in finding["removals"]] == [
            "a1", "2026-10-16T12:00:30+0000", "2026-10-16T12:05:00+0000", "2026-10-16T11:59:50+0000",
        ]

    def _audit(self, db, *lines):
        log = "\n".join(f"{at} host uv[1]: {ACCESS('t1', 'u1')}" for at in lines)
        return json.loads(run("--db", str(db.path), "--log", "-", "--json", input=log).stdout)

    def _listed(self, report):
        return [(r["source"], r["activity_id"] or r["revocation_event_id"] or r["removed_at"], r["ordering"])
                for f in report["findings"] for r in f["removals"]]

    def test_a_removals_late_line_after_a_rejoin_is_the_removals(self, db):
        """PR #655 review I1: the line is written up to a minute after the
        removal, so one after a quick rejoin is the earlier removal's own,
        and no finding is made against the new membership."""
        db.activity_log()
        db.activity("a1", "t1", "u1", "2026-10-16 12:00:00.200000")
        db.member("m-back", "t1", "u1", "2026-10-16 12:00:05")
        assert self._audit(db, "2026-10-16T12:00:12+0000")["findings"] == []
        assert self._audit(db, "2026-10-16T12:00:04+0000")["findings"] == []

    def test_an_unmatched_line_that_may_predate_the_join_is_order_unknown(self, db):
        """Its removal may be from before the join: listed to check by
        hand, never as a leftover. On main this was a firm leftover."""
        db.activity_log()
        db.member("m-back", "t1", "u1", "2026-10-16 12:00:05")
        report = self._audit(db, "2026-10-16T12:00:12+0000")
        assert self._listed(report) == [("request_log", "2026-10-16T12:00:12+0000", "unknown")]
        log = f"2026-10-16T12:00:12+0000 host uv[1]: {ACCESS('t1', 'u1')}"
        text = " ".join(run("--db", str(db.path), "--log", "-", input=log).output.split())
        assert "order unknown" in text and "check by hand" in text
        # A minute and more after the join it is a leftover again.
        assert self._listed(self._audit(db, "2026-10-16T12:01:05.500000+0000")) == [
            ("request_log", "2026-10-16T12:01:05.500000+0000", "removed_after_joined"),
        ]

    def test_mixed_precision_lines_match_as_many_rows_as_can_be(self, db):
        """Review M1: a whole-second line's window ends a second later
        than its time; taken by start, it took the row the precise line
        needed, and one line was listed again."""
        db.activity_log()
        db.member("m-left", "t1", "u1", "2026-10-01 09:00:00")
        db.activity("a1", "t1", "u1", "2026-10-16 12:00:00.200000")
        db.activity("a2", "t1", "u1", "2026-10-16 12:00:00.800000")
        report = self._audit(db, "2026-10-16T12:00:00+0000", "2026-10-16T12:00:00.500000+0000")
        assert [r[1] for r in self._listed(report)] == ["a1", "a2"]

    def test_a_line_is_never_a_later_rows(self, db):
        """Review M2: a 204 line is written after its row; it reads
        earlier only by its time's rounding (a whole second)."""
        db.activity_log()
        db.member("m-left", "t1", "u1", "2026-10-01 09:00:00")
        db.activity("a1", "t1", "u1", "2026-10-16 12:00:01")
        db.activity("a2", "t1", "u1", "2026-10-16 13:00:00.500000")
        report = self._audit(
            db,
            "2026-10-16T12:00:00+0000",            # covers 12:00:00 to 12:00:01: a1's
            "2026-10-16T13:00:00.400000+0000",     # 0.1 s before a2: not a2's
        )
        assert [r[1] for r in self._listed(report)] == ["a1", "a2", "2026-10-16T13:00:00.400000+0000"]
        report = self._audit(db, "2026-10-16T11:59:59+0000")  # ends 12:00:00, before a1
        assert [r[1] for r in self._listed(report)] == ["a1", "a2", "2026-10-16T11:59:59+0000"]

    def test_window_edges(self, db):
        """Review M3: a line exactly a minute after its row, an event
        exactly 5 s from it, match; a microsecond more does not."""
        db.activity_log()
        db.member("m-left", "t1", "u1", "2026-10-01 09:00:00")
        db.activity("a1", "t1", "u1", "2026-10-16 12:00:00")
        db.activity("a2", "t1", "u1", "2026-10-16 14:00:00")
        db.event("e-edge", "t1", "u1", "2026-10-16 11:59:55")
        db.event("e-past", "t1", "u1", "2026-10-16 14:00:05.000001")
        report = self._audit(db, "2026-10-16T12:01:00.000000+0000", "2026-10-16T14:01:00.000001+0000")
        assert [r[1] for r in self._listed(report)] == [
            "a1", "a2", "e-past", "2026-10-16T14:01:00.000001+0000",
        ]

    def test_two_events_for_two_rows_across_a_join(self, db):
        """Review M3: an event before the join is the row before it's, the
        one after the row after it's, though each is within 5 s of both."""
        db.activity_log()
        db.activity("a1", "t1", "u1", "2026-10-16 11:59:58")
        db.event("e1", "t1", "u1", "2026-10-16 11:59:59")
        db.member("m-back", "t1", "u1", "2026-10-16 12:00:00")
        db.event("e2", "t1", "u1", "2026-10-16 12:00:02")
        db.activity("a2", "t1", "u1", "2026-10-16 12:00:03")
        (finding,) = system_audit.audit_removed_members(db.path)["findings"]
        assert [r["activity_id"] or r["revocation_event_id"] for r in finding["removals"]] == ["a2"]
        t = datetime(2026, 10, 16, 12)
        s = timedelta(seconds=1)
        records = [(t - 6 * s, t + 4 * s, t - s, t - s), (t - 3 * s, t + 7 * s, t + 2 * s, t + 2 * s)]
        assert system_audit._matched(records, [t - 2 * s, t + 3 * s], t) == {0, 1}
        # Without the row after the join, the event after it stays listed.
        assert system_audit._matched(records, [t - 2 * s], t) == {0}


class TestLogSource:
    def test_log_removals_are_reported_with_unknown_order(self, db, tmp_path):
        db.member("m-left", "t1", "u1", "2026-10-01 09:00:00")   # removal only in the log
        db.member("m-ok", "t1", "u3", "2026-10-01 09:00:00")     # never removed
        db.member("m-both", "t2", "u2", "2026-10-01 09:00:00")   # in the log and the database
        db.event("e1", "t2", "u2", "2026-10-14 12:00:00")
        log = tmp_path / "server.log"
        log.write_text(LOG)
        result = run("--db", str(db.path), "--log", str(log), "--json")
        assert result.exit_code == 1
        report = json.loads(result.stdout)
        assert report["coverage"] == "database+log" and report["log_removals"] == 2
        by_id = {f["member_id"]: f for f in report["findings"]}
        assert set(by_id) == {"m-left", "m-both"}
        assert by_id["m-left"]["removals"] == [{
            "source": "request_log", "activity_id": None, "revocation_event_id": None,
            "removed_at": None, "ordering": "unknown",
        }]
        assert [r["source"] for r in by_id["m-both"]["removals"]] == ["revocation_event", "request_log"]

    def test_timed_log_removals_drop_rejoins(self, db):
        log = "\n".join([
            f"2026-10-14T12:00:00+0000 host uv[1]: {ACCESS('t1', 'u1')}",  # before m-back
            f"2026-10-14T12:00:00+0000 host uv[1]: {ACCESS('t1', 'u2')}",  # after m-left2
            f"2026-10-14T12:00:00+0000 host uv[1]: {ACCESS('t1', 'u3')}",  # same second as m-close
        ])
        db.member("m-back", "t1", "u1", "2026-10-14 12:00:05")
        db.member("m-left2", "t1", "u2", "2026-10-01 09:00:00")
        db.member("m-close", "t1", "u3", "2026-10-14 12:00:00.500000")
        report = json.loads(run("--db", str(db.path), "--log", "-", "--json", input=log).stdout)
        by_id = {f["member_id"]: f["removals"][0] for f in report["findings"]}
        assert set(by_id) == {"m-left2", "m-close"}
        assert by_id["m-left2"]["ordering"] == "removed_after_joined"
        assert by_id["m-left2"]["removed_at"] == "2026-10-14T12:00:00+0000"
        assert by_id["m-close"]["ordering"] == "unknown"

    def test_log_from_stdin(self, db):
        db.member("m-left", "t1", "u1", "2026-10-01 09:00:00")
        result = run("--db", str(db.path), "--log", "-", input=LOG)
        assert result.exit_code == 1, result.output
        assert "member m-left" in result.output and "per the log" in result.output
        assert "chaotic team use t1" in result.output and "chaotic team remove-member u1" in result.output

    def test_database_before_0024_is_audited_from_the_log_alone(self, tmp_path):
        path = tmp_path / "old.db"
        conn = sqlite3.connect(path)
        conn.execute("CREATE TABLE team_members (id TEXT, team_id TEXT, user_id TEXT, role TEXT, joined_at TEXT)")
        conn.execute("INSERT INTO team_members VALUES ('m1', 't1', 'u1', 'MEMBER', '2026-01-01 00:00:00')")
        conn.commit()
        conn.close()
        assert run("--db", str(path)).exit_code == system_audit.AUDIT_PARTIAL
        log = tmp_path / "server.log"
        log.write_text(LOG)
        result = run("--db", str(path), "--log", str(log), "--json")
        assert result.exit_code == 1
        assert ids(json.loads(result.stdout)) == ["m1"]


class TestOutcomes:
    def test_text_output_lists_ids_and_exits_1(self, db):
        db.member("m-left", "t1", "u1", "2026-10-01 09:00:00")
        db.event("e1", "t1", "u1", "2026-10-14 12:00:00")
        result = run("--db", str(db.path))
        assert result.exit_code == 1, result.output
        assert "member m-left" in result.output and "user u1" in result.output
        assert "revocation event e1" in result.output
        assert "No data was written" in result.output

    def test_nothing_found_without_a_log_is_not_clean(self, db):
        db.member("m1", "t1", "u1", "2026-10-01 09:00:00")
        result = run("--db", str(db.path))
        assert result.exit_code == system_audit.AUDIT_PARTIAL == 4
        text = " ".join(result.output.split())  # Rich wraps long lines
        assert "partial" in text and "--log" in text
        assert "not a clean result" in text
        result = run("--db", str(db.path), "--json")
        assert result.exit_code == 4
        assert json.loads(result.stdout)["coverage"] == "partial"

    def test_nothing_found_with_a_log_is_clean(self, db, tmp_path):
        db.member("m1", "t1", "u1", "2026-10-01 09:00:00")
        log = tmp_path / "server.log"
        log.write_text("")
        result = run("--db", str(db.path), "--log", str(log))
        assert result.exit_code == 0, result.output
        assert "No membership outlived a removal in the database or the log" in result.output
        report = json.loads(run("--db", str(db.path), "--log", str(log), "--json").stdout)
        assert report["coverage"] == "database+log" and report["findings"] == []

    def test_not_a_chaotic_database(self, tmp_path):
        path = tmp_path / "other.db"
        sqlite3.connect(path).execute("CREATE TABLE things (id TEXT)").connection.close()
        result = run("--db", str(path))
        assert result.exit_code == 2
        assert "team_members" in result.output

    def test_failure_under_json_is_json(self, tmp_path):
        result = run("--db", str(tmp_path / "nope.db"), "--json")
        assert result.exit_code == 2
        assert "no database file" in json.loads(result.stdout)["error"]

    def test_missing_file_is_not_created(self, tmp_path):
        path = tmp_path / "nope.db"
        result = run("--db", str(path))
        assert result.exit_code == 2
        assert not path.exists()

    def test_defaults_to_the_installed_servers_database(self, db, monkeypatch):
        monkeypatch.setattr(system, "is_server_installed", lambda: True)
        monkeypatch.setattr(system, "DATABASE_PATH", db.path)
        db.member("m-left", "t1", "u1", "2026-10-01 09:00:00")
        db.event("e1", "t1", "u1", "2026-10-14 12:00:00")
        assert run().exit_code == 1

    def test_without_an_install_or_db_it_says_what_to_pass(self, monkeypatch):
        monkeypatch.setattr(system, "is_server_installed", lambda: False)
        result = run()
        assert result.exit_code == 2
        assert "--db" in result.output
        result = run("--json")
        assert result.exit_code == 2 and "--db" in json.loads(result.stdout)["error"]
