"""Spread the bulk of the seeded issues over the last four months.

    python3 next/dev/age.py path/to/demo.db

Everything seeded arrives within seconds, so every date would read "now".
"""
import random
import sqlite3
import sys

random.seed(3)
db = sqlite3.connect(sys.argv[1])
rows = db.execute(
    "select i.id, i.number, i.status from issues i join projects p on p.id = i.project_id "
    "where p.key = 'ENG' and i.number <= (select max(number) - 21 from issues where project_id = p.id)"
).fetchall()
most = max(2000, len(rows))
for id_, number, status in rows:
    age = (most - number) / most * 120 + random.random() * 2 + 1
    touched = age * random.random() * (0.25 if status in ("IN_PROGRESS", "IN_REVIEW", "TODO") else 1)
    db.execute(
        "update issues set created_at = datetime('now', ?), updated_at = datetime('now', ?), "
        "completed_at = case when completed_at is null then null else datetime('now', ?) end where id = ?",
        (f"-{age:.4f} days", f"-{touched:.4f} days", f"-{touched:.4f} days", id_),
    )
    db.execute("update issue_activities set created_at = datetime('now', ?) where issue_id = ?", (f"-{age:.4f} days", id_))
# The hand-written ones happened over the last day, each thread in its own order.
crafted = db.execute(
    "select i.id, i.number from issues i join projects p on p.id = i.project_id where p.key = 'ENG' "
    "and i.number > (select max(number) - 21 from issues where project_id = p.id) order by i.number desc"
).fetchall()
for n, (id_, _) in enumerate(crafted):
    shift = f"-{20 + n * 47} minutes"
    for table in ("issue_comments", "issue_activities", "inbox_entries", "ritual_attestations"):
        column = "attested_at" if table == "ritual_attestations" else "created_at"
        db.execute(f"update {table} set {column} = strftime('%Y-%m-%d %H:%M:%f', {column}, ?) where issue_id = ?", (shift, id_))
    # Finished when its history says so.
    db.execute("update issues set completed_at = strftime('%Y-%m-%d %H:%M:%f', completed_at, ?) where id = ? and completed_at is not null", (shift, id_))
# The agent who has gone quiet did nothing at all for seven hours, and got the other project's tickets done before that.
QUILL = "(select id from users where name = 'Quill')"
for column, hours in (("created_at", 9), ("updated_at", 7), ("completed_at", 8)):
    db.execute(
        f"update issues set {column} = min({column}, datetime('now', '-{hours} hours')) "
        f"where {column} is not null and (assignee_id in {QUILL} or creator_id in {QUILL})"
    )
db.execute(f"update issue_comments set created_at = min(created_at, datetime('now', '-8 hours')) where author_id in {QUILL}")
db.execute(
    "update issue_activities set created_at = min(created_at, datetime('now', '-8 hours')) "
    f"where user_id in {QUILL} or issue_id in (select id from issues where assignee_id in {QUILL})"
)
db.commit()
