"""`chaotic system audit`: read-only checks of the server database."""
import re
import shlex
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

import click

from .markup import LineConsole, esc
from .output import output_json

console = LineConsole()


class AuditError(Exception):
    """The audit could not run (no database, or not a Chaotic one)."""


# Exit statuses of `system audit removed-members`.
AUDIT_CLEAN = 0
AUDIT_FINDINGS = 1
AUDIT_FAILED = 2
AUDIT_PARTIAL = 4  # nothing found, but only the database was checked

# Since migration 0038 a removal the server makes (an admin's, a member
# leaving, an account deleted) is a team_activities row (action
# MEMBER_REMOVED, target_user_id the user, team_id the team), written in
# the transaction that deletes the membership (CHT-1843); a delete made by
# hand in the database is not, unless it writes the row as _remedy does. action holds
# the enum's name, as every DbEnum column does. When 0038 was applied is
# its oxyde_migrations row (SQLite's datetime('now'): UTC, whole seconds).
_ACTIVITY_REMOVALS_SQL = (
    "SELECT tm.id AS member_id, tm.team_id, tm.user_id, tm.role, tm.joined_at, "
    "ta.id AS activity_id, ta.created_at AS removed_at "
    "FROM team_members tm JOIN team_activities ta "
    "ON ta.action = 'MEMBER_REMOVED' AND ta.target_user_id = tm.user_id AND ta.team_id = tm.team_id "
    "WHERE tm.user_id IS NOT NULL "
    "ORDER BY tm.team_id, tm.user_id, ta.created_at"
)
_ACTIVITY_MIGRATION = "0038_team_activities"
# How an older record of a removal is told to be an activity row's own
# (_matched): the revocation event is written in the activity row's
# transaction, so within this many seconds of it either way.
_SAME_REMOVAL_SECONDS = 5
# The request log line is written when the request answers, after the
# commit, and the request first waits for its revocation hooks (up to
# credential_events.DISPATCH_TIMEOUT_SECONDS, 15 s): so the removal a
# 204 line records happened from this many seconds before the line to
# the line itself (to the end of its second, for a whole-second time;
# never after it). A line whose span crosses a membership's join cannot
# say which side the removal was on, so unmatched it is reported as
# order unknown, never as a leftover (CHT-1862). A request slower still
# lists its removal a second time, with that same caution when it
# crosses a join.
_LOG_LINE_LAG_SECONDS = 60

# Before that, a removal was recorded only as the revocation_events row
# RevocationService.revoke_for_member writes in the same transaction
# (target_type MEMBER, target_id the user, team_id the team), and only
# when the removal ended something: a holder session or an unredeemed
# code or ticket (`_record` skips an empty cascade). Removing a member
# (teams.remove_member) is its only caller.
_REMOVED_MEMBERS_SQL = (
    "SELECT tm.id AS member_id, tm.team_id, tm.user_id, tm.role, tm.joined_at, "
    "re.id AS event_id, re.created_at AS removed_at "
    "FROM team_members tm JOIN revocation_events re "
    "ON re.target_type = 'MEMBER' AND re.target_id = tm.user_id AND re.team_id = tm.team_id "
    "WHERE tm.user_id IS NOT NULL "
    "ORDER BY tm.team_id, tm.user_id, re.created_at"
)

# Every removal is in the server's request log, as uvicorn's access line
# for the one route that removes a member, which answers 204 on success:
#   INFO:     127.0.0.1:5000 - "DELETE /api/teams/<team>/members/<user> HTTP/1.1" 204 No Content
# bare (~/.chaotic/logs/server.log), or after journalctl's prefix
# ("<time> <host> <ident>[<pid>]: "). The whole line must have that shape,
# so a removal quoted inside some other log message does not count. With
# `journalctl -o short-iso` (or short-iso-precise) the prefix carries a
# time with its UTC offset, which is used; journalctl's default prefix
# has neither year nor offset, and the bare log no time at all.
_REMOVAL_LOG_LINE = re.compile(
    r"^(?:(?:(?P<ts>\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:[.,]\d+)?(?:Z|[+-]\d\d:?\d\d)?)"
    r"|[A-Z][a-z]{2} [ \d]\d \d\d:\d\d:\d\d(?:\.\d+)?) \S+ [^\s:]+: )?"
    r'INFO:\s+\S+ - "DELETE /api/teams/(?P<team>[^/\s?"]+)/members/(?P<user>[^/\s?"]+)'
    r'(?:\?[^\s"]*)? HTTP/[0-9.]+" 204(?: No Content)?\s*$'
)
_LOG_TIME = re.compile(
    r"^(?P<base>\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:[.,](?P<frac>\d+))?(?P<tz>Z|[+-]\d\d:?\d\d)?$"
)


class LoggedRemoval:
    """One successful removal in the request log, with its time when the
    log line carries one (as naive UTC, `at`, and the latest moment it
    can stand for, `until`: a whole-second time covers that second)."""

    __slots__ = ("team_id", "user_id", "text", "at", "until")

    def __init__(self, team_id: str, user_id: str, text: str | None = None,
                 at: datetime | None = None, until: datetime | None = None):
        self.team_id, self.user_id, self.text, self.at, self.until = team_id, user_id, text, at, until


def _parse_log_time(text: str | None) -> tuple[datetime | None, datetime | None]:
    """(at, until) for a journalctl short-iso time, as naive UTC; (None,
    None) when there is none or it has no UTC offset to place it by."""
    match = _LOG_TIME.match(text or "")
    if not match or not match.group("tz"):
        return None, None
    tz = match.group("tz")
    tz = "+00:00" if tz == "Z" else (tz if ":" in tz else f"{tz[:3]}:{tz[3:]}")
    frac = match.group("frac")
    try:
        at = datetime.fromisoformat(f"{match.group('base')}.{(frac or '0')[:6].ljust(6, '0')}{tz}")
    except ValueError:
        return None, None
    at = at.astimezone(timezone.utc).replace(tzinfo=None)
    until = at + timedelta(seconds=1) if frac is None else at
    return at, until


def removals_in_log(lines) -> list[LoggedRemoval]:
    """Each successful member removal in server log lines (journalctl
    output or ~/.chaotic/logs/server.log), with its time when the line
    has one (see _REMOVAL_LOG_LINE)."""
    found = []
    for line in lines:
        match = _REMOVAL_LOG_LINE.search(line.rstrip("\r\n"))
        if match:
            at, until = _parse_log_time(match.group("ts"))
            found.append(LoggedRemoval(
                match.group("team"), match.group("user"), match.group("ts") if at else None, at, until,
            ))
    return found


def _parse_stored_datetime(value) -> datetime | None:
    """A stored datetime as naive UTC, or None if it does not parse.
    Stored text is naive UTC ('2026-02-19 18:17:39.823056', migration
    0006); older writers left offset- or 'Z'-suffixed variants."""
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        parsed = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    if parsed.tzinfo is not None:
        parsed = parsed.astimezone(timezone.utc).replace(tzinfo=None)
    return parsed


def _ordering(joined: datetime | None, at: datetime | None, until: datetime | None) -> str | None:
    """How a removal at [at, until] stands to a membership joined at
    `joined`: None when it was before (they were let back in afterwards,
    not a leftover), "removed_after_joined", or "unknown"."""
    if joined is None or at is None:
        return "unknown"
    if until <= joined:
        return None
    return "removed_after_joined" if at > joined else "unknown"


def _side(joined: datetime | None, at: datetime, until: datetime) -> int:
    """Which side of a membership's join time a removal that happened
    somewhere in [at, until] is on: -1 before (or at) it, 1 after it, 0
    when the span crosses it. With no join time everything is on one
    side. A revocation event is one instant, so it is never 0; only a
    request log line's span (see _log_span) can be."""
    if joined is None:
        return 1
    if until <= joined:
        return -1
    return 1 if at > joined else 0


def _log_span(removal: "LoggedRemoval") -> tuple[datetime | None, datetime | None]:
    """When the removal a timed 204 log line records may have happened:
    up to _LOG_LINE_LAG_SECONDS before the line, and no later than it."""
    if removal.at is None:
        return None, None
    return removal.at - timedelta(seconds=_LOG_LINE_LAG_SECONDS), removal.until


def _matched(records, logged, joined: datetime | None) -> set[int]:
    """Which of `records` are removals the activity log already has
    (CHT-1862). A record is (lo, hi, span_at, span_until): it can be the
    removal of an activity row written at a time in [lo, hi], and the
    removal it records happened in [span_at, span_until] (`_side`). Each
    activity time in `logged` accounts for one record at most, and only
    one on its side of the membership's join time `joined`, so a removal,
    a rejoin and a second removal close together stay two removals. A
    record whose span crosses the join (a log line, see _log_span) may
    be either side's. A record with no time is never matched. Returns
    the indexes of the matched records.

    Records are taken by the end of their window, each with the earliest
    free activity time inside it: the greedy that matches as many as
    can be, whatever the windows' lengths."""
    free = sorted(logged)
    matched = set()
    timed = sorted(
        (r[1], r[0], i) for i, r in enumerate(records) if r[0] is not None and r[1] is not None
    )
    for hi, lo, i in timed:
        side = _side(joined, records[i][2], records[i][3])
        for k, logged_at in enumerate(free):
            if logged_at > hi:
                break
            if logged_at >= lo and (side == 0 or _side(joined, logged_at, logged_at) == side):
                matched.add(i)
                del free[k]
                break
    return matched


def _remedy(finding: dict, db_path: Path, logged: bool = False, other_owner: bool = False,
            successor: dict | None = None) -> list[str]:
    """What ends a leftover membership, as steps for the operator.

    A member's, or an owner's while the team has another owner (a person
    with an active account, not itself a leftover; `other_owner`), the
    API ends: since CHT-1848 an owner removes another owner. The team's
    only owner it never removes, and a team left with no owner cannot get
    one back through the API, so the hand-run recipe makes `successor`
    (a member row: the longest-standing admin who is a person with an
    active account, else such a member) the owner in the same
    transaction, and deletes the leftover only if that promotion took.
    With no successor there is no recipe: ending it would leave the team
    with no owner (PR #455 review 4). With `logged` (the database has
    team_activities), the recipe also writes the rows the server would:
    ROLE_CHANGED for the successor and MEMBER_REMOVED for the leftover,
    each only if its statement changed a row (PR #451 review 5)."""
    team, user = finding["team_id"], finding["user_id"]
    if finding["role"] != "OWNER":
        return [
            f"as an admin of team {team}: chaotic team use {team}",
            f"chaotic team remove-member {user}",
        ]
    if other_owner:
        return [
            f"as another owner of team {team}: chaotic team use {team}",
            f"chaotic team remove-member {user}",
        ]
    ask = (
        f"if they can be asked, they hand the team on first, signed in: chaotic team use {team}, "
        "then chaotic team transfer-ownership NEW_OWNER; the new owner then runs: "
        f"chaotic team remove-member {user}"
    )
    head = f"user {user} is the team's only owner, and the API never removes a team's last owner."
    if successor is None:
        return [
            head,
            ask,
            "otherwise leave it: the team has no other member who could own it (a person with an "
            "active account), and ending this membership would leave it with no owner, which "
            "nothing but the database can repair. Deleting the team (as its owner) also ends it.",
        ]

    def lit(value) -> str:
        return "'" + str(value).replace("'", "''") + "'"

    def logged_row(action: str, target: str, role: str, old_role: str | None) -> str:
        # The row the server writes (OxydeTeamActivity), with no actor:
        # the operator did it by hand. Stored forms: enum names, naive UTC
        # text. Only when the statement before it changed a row.
        return (
            "INSERT INTO team_activities (id, team_id, action, actor_id, target_user_id, role, old_role, created_at) "
            f"SELECT {lit(uuid.uuid4())}, {lit(team)}, {lit(action)}, NULL, {lit(target)}, {lit(role)}, "
            f"{lit(old_role) if old_role else 'NULL'}, strftime('%Y-%m-%d %H:%M:%f', 'now') WHERE changes() = 1; "
        )

    promote = (
        f"UPDATE team_members SET role = 'OWNER' WHERE id = {lit(successor['member_id'])} "
        f"AND role = {lit(successor['role'])}; "
    )
    delete = (
        f"DELETE FROM team_members WHERE id = {lit(finding['member_id'])} AND EXISTS ("
        f"SELECT 1 FROM team_members WHERE id = {lit(successor['member_id'])} AND role = 'OWNER'); "
    )
    sql = "BEGIN; " + promote
    if logged:
        sql += logged_row("ROLE_CHANGED", successor["user_id"], "OWNER", successor["role"])
    sql += delete
    if logged:
        sql += logged_row("MEMBER_REMOVED", user, "OWNER", None)
    sql += "COMMIT;"
    return [
        head,
        ask,
        f"otherwise, by hand, making user {successor['user_id']} (now {successor['role'].lower()}) "
        "the owner in the same transaction (the delete happens only if that took):",
        "chaotic system backup",
        f"sqlite3 {shlex.quote(str(db_path))} {shlex.quote(sql)}",
        f"then, as an owner of team {team}, revoke the keys user {user} holds for its agents "
        "(chaotic agent keys list AGENT / chaotic agent keys revoke AGENT KEY), and cancel the pending "
        "invitations they sent that you don't want",
    ]


def audit_removed_members(db_path: Path, logged_removals=None) -> dict:
    """Membership rows that may have outlived a removal of their user from
    their team (CHT-1820). Reads only.

    Before CHT-1791 a user could hold two team_members rows for one team;
    removing them deleted one and the other kept them a member, and
    migration 0033's dedupe cannot see that leftover, because it is the
    only row left.

    Three sources of removals:

    * the team activity log (team_activities, migration 0038), which has
      the removals the server made since 0038 was applied
      (`activity_since`). The primary source (CHT-1843). Not in it: a
      removal by an older server still running after a hand-run
      `oxyde migrate` (until its restart), or one made by hand in the
      database.
    * the database's MEMBER revocation events. Only removals that ended a
      session, code or ticket are recorded, and only since migration
      0024 (`recorded_since` is the oldest).
    * `logged_removals` (a list from `removals_in_log`), the server's
      request log.

    A revocation event or a timed log line written close to an activity
    row for the same team and user, on the same side of the membership's
    join time, is that row's removal and is not listed again; each row
    accounts for one of each at most (`_matched`). Every other one is
    listed, whenever it happened, so the window above is still covered
    by the older sources.

    `coverage` is "complete" when every membership row was created after
    the activity log began, so every removal that could concern it was
    made by a server that logs removals (bar the hand-run-migrate window
    above, which a leftover cannot fall in: leftovers need two rows for
    one team and user, which 0033's unique index has refused since). Otherwise removals before it are known only in part:
    "partial", or "database+log" with `logged_removals`. On a database
    older than 0038 that is always the case, and the leftovers this
    looks for all date from before 0033 (its unique index keeps a user to
    one row per team since), so an older database needs the log.

    A removal with a time is compared with the row's joined_at, and a row
    created after it (the user was let back in) is not reported. A timed
    log line stands for a removal up to _LOG_LINE_LAG_SECONDS before it,
    so one whose span crosses the join is reported "unknown". A
    removal with no time, or a timestamp that does not parse, is reported
    with ordering "unknown": a leftover, or a later rejoin; check by hand.

    The file is opened read-only (mode=ro), as `system backup` does, so
    no data is written and this is safe while the server runs.
    """
    if not db_path.is_file():
        raise AuditError(f"no database file at {db_path}")
    try:
        conn = sqlite3.connect(f"{db_path.resolve().as_uri()}?mode=ro", uri=True, timeout=10)
    except sqlite3.Error as e:
        raise AuditError(f"cannot open {db_path} read-only: {e}") from e
    try:
        conn.row_factory = sqlite3.Row
        tables = {row[0] for row in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
        if "team_members" not in tables:
            raise AuditError(f"{db_path} has no team_members table; it is not a Chaotic database")
        has_events = "revocation_events" in tables  # migration 0024
        has_activity = "team_activities" in tables  # migration 0038
        event_times = [row[0] for row in conn.execute(
            "SELECT created_at FROM revocation_events WHERE target_type = 'MEMBER'"
        )] if has_events else []
        rows = conn.execute(_REMOVED_MEMBERS_SQL).fetchall() if has_events else []
        activity_rows = conn.execute(_ACTIVITY_REMOVALS_SQL).fetchall() if has_activity else []
        activity_since = None
        if has_activity and "oxyde_migrations" in tables:
            found = conn.execute(
                "SELECT applied_at FROM oxyde_migrations WHERE name = ?", (_ACTIVITY_MIGRATION,)
            ).fetchone()
            activity_since = found[0] if found else None
        members = conn.execute(
            "SELECT id AS member_id, team_id, user_id, role, joined_at FROM team_members "
            "WHERE user_id IS NOT NULL ORDER BY team_id, user_id"
        ).fetchall()
        # Owners who can act as one, for the owner remedy (CHT-1848): the
        # server counts a person with an active account, never an agent.
        owner_rows = conn.execute(
            "SELECT tm.id, tm.team_id FROM team_members tm JOIN users u ON u.id = tm.user_id "
            "WHERE tm.role = 'OWNER' AND u.is_agent = 0 AND u.is_active = 1"
            if "users" in tables else
            "SELECT id, team_id FROM team_members WHERE role = 'OWNER'"
        ).fetchall()
        # Who could succeed a team's only owner, best first: admins, then
        # members, longest-standing first, people with active accounts.
        successor_rows = conn.execute(
            "SELECT tm.id AS member_id, tm.team_id, tm.user_id, tm.role FROM team_members tm "
            + ("JOIN users u ON u.id = tm.user_id AND u.is_agent = 0 AND u.is_active = 1 "
               if "users" in tables else "")
            + "WHERE tm.role IN ('ADMIN', 'MEMBER') AND tm.user_id IS NOT NULL "
            "ORDER BY tm.team_id, tm.role = 'ADMIN' DESC, tm.joined_at, tm.id"
        ).fetchall()
    except sqlite3.Error as e:
        raise AuditError(f"cannot read {db_path}: {e}") from e
    finally:
        conn.close()

    # A database with team_activities but no record of when it began (built
    # by hand, or by a test harness) is treated as having history before it.
    since = _parse_stored_datetime(activity_since)

    activity_at: dict[tuple[str, str], list[datetime]] = {}
    for row in activity_rows:
        if (at := _parse_stored_datetime(row["removed_at"])) is not None:
            activity_at.setdefault((row["team_id"], row["user_id"]), []).append(at)

    # The oldest recorded removal, by time (stored text of mixed legacy
    # forms does not sort as time does).
    parsed_times = [(t, text) for text in event_times if (t := _parse_stored_datetime(text)) is not None]
    recorded_since = min(parsed_times)[1] if parsed_times else (min(event_times) if event_times else None)

    findings: dict[str, dict] = {}

    def finding_for(row) -> dict:
        return findings.setdefault(row["member_id"], {
            "member_id": row["member_id"],
            "team_id": row["team_id"],
            "user_id": row["user_id"],
            "role": row["role"],
            "joined_at": row["joined_at"],
            "removals": [],
        })

    for row in activity_rows:
        removed = _parse_stored_datetime(row["removed_at"])
        ordering = _ordering(_parse_stored_datetime(row["joined_at"]), removed, removed)
        if ordering is not None:
            finding_for(row)["removals"].append({
                "source": "team_activity",
                "activity_id": row["activity_id"],
                "revocation_event_id": None,
                "removed_at": row["removed_at"],
                "ordering": ordering,
            })
    events_by_member: dict[str, list] = {}
    for row in rows:
        events_by_member.setdefault(row["member_id"], []).append(row)
    for member_rows in events_by_member.values():
        joined = _parse_stored_datetime(member_rows[0]["joined_at"])
        times = [_parse_stored_datetime(row["removed_at"]) for row in member_rows]
        window = timedelta(seconds=_SAME_REMOVAL_SECONDS)
        in_log = _matched(
            [(t and t - window, t and t + window, t, t) for t in times],
            activity_at.get((member_rows[0]["team_id"], member_rows[0]["user_id"]), ()),
            joined,
        )
        for i, row in enumerate(member_rows):
            if i in in_log:
                continue  # the activity log has it
            ordering = _ordering(joined, times[i], times[i])
            if ordering is not None:
                finding_for(row)["removals"].append({
                    "source": "revocation_event",
                    "activity_id": None,
                    "revocation_event_id": row["event_id"],
                    "removed_at": row["removed_at"],
                    "ordering": ordering,
                })
    by_pair: dict[tuple[str, str], list[LoggedRemoval]] = {}
    for removal in logged_removals or ():
        by_pair.setdefault((removal.team_id, removal.user_id), []).append(removal)
    for row in members:
        joined = _parse_stored_datetime(row["joined_at"])
        pair = (row["team_id"], row["user_id"])
        removals = by_pair.get(pair, [])
        spans = [_log_span(r) for r in removals]
        in_log = _matched([(*span, *span) for span in spans], activity_at.get(pair, ()), joined)
        for i, removal in enumerate(removals):
            if i in in_log:
                continue  # the activity log has it
            # By the span, not the line's own time: a line after the
            # join may record a removal from before it (CHT-1862).
            ordering = _ordering(joined, *spans[i])
            if ordering is not None:
                finding_for(row)["removals"].append({
                    "source": "request_log",
                    "activity_id": None,
                    "revocation_event_id": None,
                    "removed_at": removal.text,
                    "ordering": ordering,
                })
    result = sorted(findings.values(), key=lambda f: (f["team_id"], f["user_id"], f["member_id"]))
    # A leftover owner is no owner to count on: the remedy may end it too.
    leftover_ids = {f["member_id"] for f in result}
    owner_teams = {row[1] for row in owner_rows if row[0] not in leftover_ids}
    successors: dict[str, dict] = {}
    for row in successor_rows:
        if row["member_id"] not in leftover_ids:
            successors.setdefault(row["team_id"], dict(row))
    for finding in result:
        finding["remedy"] = _remedy(
            finding, db_path, logged=has_activity, other_owner=finding["team_id"] in owner_teams,
            successor=successors.get(finding["team_id"]),
        )

    # Every membership created after the activity log began can only have
    # been removed since, and every such removal is in it.
    covered = since is not None and all(
        (joined := _parse_stored_datetime(row["joined_at"])) is not None and joined >= since
        for row in members
    )
    if covered:
        coverage = "complete"
    else:
        coverage = "database+log" if logged_removals is not None else "partial"
    return {
        "database": str(db_path),
        "coverage": coverage,
        "activity_since": activity_since,
        "recorded_since": recorded_since,
        "log_removals": len(logged_removals) if logged_removals is not None else None,
        "findings": result,
    }


@click.group("audit")
def system_audit():
    """Read-only checks of the server database.

    An audit opens the database read-only and writes no data, so it is
    safe while the server runs.
    """


def _audit_fail(as_json: bool, message: str):
    if as_json:
        output_json({"error": message, "error_code": "command_error"})
    else:
        console.print(f"[red]The audit could not run: {esc(message)}[/red]")
    raise SystemExit(AUDIT_FAILED)


@system_audit.command("removed-members")
@click.option("--db", "db_path", type=click.Path(dir_okay=False, path_type=Path), default=None,
              help="Database file to audit (default: the installed server's).")
@click.option("--log", "log_file", type=click.File("r", errors="replace"), default=None,
              help="Server log to take removals from as well ('-' for stdin).")
@click.option("--json", "as_json", is_flag=True, help="Output the report as JSON.")
def system_audit_removed_members(db_path, log_file, as_json):
    """List memberships that may have outlived a removal (CHT-1820).

    Before CHT-1791 a user could hold two memberships of one team.
    Removing them deleted one, and the other kept them a member; the
    upgrade's duplicate cleanup (migration 0033) cannot see it. This lists
    each team_members row whose user was removed from that team after the
    row was created, by id, with the steps that end it.

    The team activity log (server version with migration 0038 and
    later) records the removals the server makes; it is the main source
    (not in it: deletes made by hand in the database, and removals by an
    older server still running after a hand-run migrate, until its
    restart; their revocation events and log lines still count). Before it, the
    database recorded a removal only when it ended a connection, code or
    ticket, so for memberships older than the activity log the check is
    partial without --log. The leftovers this looks for all date from
    before migration 0033, so on a database that old pass the server
    log, with times, like this:

      journalctl --user -u chaotic -o short-iso --no-pager | chaotic system audit removed-members --log -

    (on macOS: --log ~/.chaotic/logs/server.log, which has no times). A
    removal with no time is reported for a check by hand: a leftover, or
    a member let back in afterwards. A log reaches back only as far as it
    has been kept.

    The database is opened read-only and no data is written (SQLite may
    leave empty -wal/-shm files beside a stopped server's database, as
    'system backup' does).

    Exit status: 0 nothing found, with every membership covered by the
    activity log or the log passed, 1 memberships reported, 2 the audit
    could not run, 4 nothing found but memberships older than the
    activity log were checked against the database alone (not a clean
    result).
    """
    if db_path is None:
        if not _system.is_server_installed():
            _audit_fail(as_json, "the Chaotic server is not installed; pass --db PATH to audit a database file")
        db_path = _system.DATABASE_PATH
    logged = removals_in_log(log_file) if log_file is not None else None
    try:
        report = audit_removed_members(db_path, logged)
    except AuditError as e:
        _audit_fail(as_json, str(e))

    findings = report["findings"]
    partial = report["coverage"] == "partial"
    status = AUDIT_FINDINGS if findings else (AUDIT_PARTIAL if partial else AUDIT_CLEAN)
    if as_json:
        output_json(report)
        raise SystemExit(status)

    activity_since = report["activity_since"]
    if activity_since is not None:
        console.print(f"The team activity log records the member removals the server made since "
                      f"{esc(activity_since)} (not ones made by hand in the database, nor by an older "
                      "server still running after a hand-run migrate).")
    since = report["recorded_since"]
    if since is None:
        console.print("The revocation events record no member removal.")
    else:
        console.print(f"Revocation events record member removals that ended a connection since {esc(since)}.")
    if report["coverage"] == "complete":
        console.print("Every membership is newer than the activity log, which records every removal "
                      "the server made since; any other record of a removal is listed below to check.")
    elif partial:
        console.print("[yellow]Before the team activity log, the database covers only removals that ended "
                      "a connection, code or ticket, so this check is partial for older memberships. "
                      "Rerun with the server log: --log (see --help).[/yellow]")
    else:
        console.print(f"The log holds {esc(report['log_removals'])} member removal(s).")
    if not findings:
        if partial:
            console.print("[yellow]No leftover found among the removals the database records. "
                          "That is not a clean result.[/yellow]")
        else:
            console.print("[green]No membership outlived a removal in the database or the log.[/green]")
        raise SystemExit(status)
    console.print(f"[yellow]{esc(len(findings))} membership(s) may have outlived a removal:[/yellow]")
    for finding in findings:
        console.print(
            f"  member {esc(finding['member_id'])}  team {esc(finding['team_id'])}  "
            f"user {esc(finding['user_id'])}  role {esc(finding['role'])}  joined {esc(finding['joined_at'])}"
        )
        for removal in finding["removals"]:
            source = {
                "request_log": "per the log",
                "team_activity": f"team activity {removal['activity_id']}",
            }.get(removal["source"], f"revocation event {removal['revocation_event_id']}")
            when = removal["removed_at"] or "at an unknown time"
            note = ("" if removal["ordering"] == "removed_after_joined"
                    else " (order unknown: a leftover, or let back in later; check by hand)")
            console.print(f"    removed {esc(when)}, {esc(source)}{esc(note)}")
        console.print("    to end it:")
        for step in finding["remedy"]:
            console.print(f"      {esc(step)}")
    console.print("No data was written. Check each one before ending it.")
    raise SystemExit(status)


# --- accounts sharing an address (CHT-1827) --------------------------------

_ASCII_FOLD = str.maketrans("ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz")


def _fold_email(email: str) -> str:
    """The server's app.utils.email_address.fold_email: stripped,
    ASCII-lowercased (backend/tests/test_email_change.py pins the two together)."""
    return (email or "").strip().translate(_ASCII_FOLD)


def audit_shared_addresses(db_path: Path) -> dict:
    """Accounts with no users.email_folded (CHT-1827). Reads only.

    Migration 0034 (CHT-1804) gives each folded address to the oldest
    account at it; the others keep NULL. They keep working, but share
    the older account's email-verification limits. Each finding has the
    account's id and created_at, its address (only for --show-emails),
    and why it is NULL:

    * ``shared``: ``holder_id`` holds the address (a case variant).
    * ``free``: no account holds the address any more; the server gives
      it to the oldest such account at its next start.
    * ``unreadable``: the address is not text, or has a NUL character.
    """
    if not db_path.is_file():
        raise AuditError(f"no database file at {db_path}")
    try:
        conn = sqlite3.connect(f"{db_path.resolve().as_uri()}?mode=ro", uri=True, timeout=10)
    except sqlite3.Error as e:
        raise AuditError(f"cannot open {db_path} read-only: {e}") from e
    try:
        conn.row_factory = sqlite3.Row
        columns = {row[1] for row in conn.execute("PRAGMA table_info(users)")}
        if not columns:
            raise AuditError(f"{db_path} has no users table; it is not a Chaotic database")
        if "email_folded" not in columns:
            raise AuditError(f"{db_path} has no users.email_folded: migration 0034 has not run "
                             "(chaotic system upgrade runs it)")
        rows = conn.execute(
            "SELECT id, email, created_at FROM users WHERE email_folded IS NULL ORDER BY created_at, id"
        ).fetchall()
        holders = {}
        for row in rows:
            email = row["email"]
            if isinstance(email, str) and "\x00" not in email:
                folded = _fold_email(email)
                if folded not in holders:
                    held = conn.execute("SELECT id FROM users WHERE email_folded = ?", (folded,)).fetchone()
                    holders[folded] = held[0] if held else None
    except sqlite3.Error as e:
        raise AuditError(f"cannot read {db_path}: {e}") from e
    finally:
        conn.close()

    findings = []
    for row in rows:
        email = row["email"]
        readable = isinstance(email, str) and "\x00" not in email
        holder = holders.get(_fold_email(email)) if readable else None
        findings.append({
            "user_id": row["id"],
            "created_at": row["created_at"],
            "email": email if isinstance(email, str) else None,
            "status": "unreadable" if not readable else ("shared" if holder else "free"),
            "holder_id": holder,
        })
    return {"database": str(db_path), "findings": findings}


@system_audit.command("shared-addresses")
@click.option("--db", "db_path", type=click.Path(dir_okay=False, path_type=Path), default=None,
              help="Database file to audit (default: the installed server's).")
@click.option("--show-emails", is_flag=True, help="Print each account's address too.")
@click.option("--json", "as_json", is_flag=True, help="Output the report as JSON.")
def system_audit_shared_addresses(db_path, show_emails, as_json):
    """List accounts that share an email address with an older one (CHT-1827).

    Before CHT-1790 two accounts could hold addresses that differ only in
    case. The upgrade (migration 0034) gave each address to the oldest
    account at it; the others keep working and keep their address, but
    share the older account's email-verification limits, and the server
    warns about them at every start. This lists them by id, with the id
    of the account that holds the address. Addresses are printed only
    with --show-emails.

    To resolve one, ask its owner to change their address while signed in
    as that account: `chaotic auth change-email NEW_ADDRESS`. When the
    older account is deleted or changes its address, the next oldest
    takes the address on its own.

    The database is opened read-only and no data is written.

    Exit status: 0 none found, 1 accounts reported, 2 the audit could not run.
    """
    if db_path is None:
        if not _system.is_server_installed():
            _audit_fail(as_json, "the Chaotic server is not installed; pass --db PATH to audit a database file")
        db_path = _system.DATABASE_PATH
    try:
        report = audit_shared_addresses(db_path)
    except AuditError as e:
        _audit_fail(as_json, str(e))
    findings = report["findings"]
    if not show_emails:
        for finding in findings:
            del finding["email"]
    status = AUDIT_FINDINGS if findings else AUDIT_CLEAN
    if as_json:
        output_json(report)
        raise SystemExit(status)
    if not findings:
        console.print("[green]Every account holds its own email address.[/green]")
        raise SystemExit(status)
    console.print(f"[yellow]{esc(len(findings))} account(s) do not hold their email address:[/yellow]")
    for finding in findings:
        if finding["status"] == "shared":
            note = f"shares it with older user {finding['holder_id']}"
        elif finding["status"] == "free":
            note = "address now free (at its next start the server gives it to the oldest account listed at it)"
        else:
            note = "address unreadable (not text, or has a NUL character)"
        if show_emails and finding.get("email") is not None:
            note += f"  <{finding['email']}>"
        console.print(
            f"  user {esc(finding['user_id'])}  created {esc(finding['created_at'])}  {esc(note)}",
            highlight=False,
        )
    console.print(
        "To resolve one, ask its owner to change their address, signed in as that account: "
        "chaotic auth change-email NEW_ADDRESS"
    )
    console.print("No data was written.")
    raise SystemExit(status)


from . import system as _system  # noqa: E402 -- last: that module imports this one
