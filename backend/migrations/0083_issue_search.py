"""The words in tickets, for finding one you half remember (CHT-2566).

`issue_search` is SQLite's full-text table (FTS5) over each ticket's title
and description, and `issue_search_rows` says which of its rows is which
ticket. Three triggers on `issues` keep them in step, whoever writes the
ticket: the service, raw SQL, or a project's deletion.

It holds its own copy of the text. Pointing at `issues` instead would go by
SQLite's hidden row numbers, which VACUUM may change. `issue_search_rows` has
no foreign key: a cascade could take the row before the trigger needs it.

Neither table has a model, so the record of the schema doesn't know them.
`tests/test_issue_search.py` checks that they stay in step.
"""

changes_existing_data = False

depends_on = "0082_reviewers_left"

TRIGGERS = ("issue_search_insert", "issue_search_delete", "issue_search_update")


def upgrade(ctx):
    """Apply migration."""
    ctx.execute("CREATE TABLE issue_search_rows (id INTEGER PRIMARY KEY, issue_id VARCHAR(255) NOT NULL UNIQUE)")
    ctx.execute(
        "CREATE VIRTUAL TABLE issue_search USING fts5(title, description, "
        "tokenize='porter unicode61 remove_diacritics 2')"
    )
    # The DELETE: something left behind in the index never stops a new ticket.
    ctx.execute(
        "CREATE TRIGGER issue_search_insert AFTER INSERT ON issues BEGIN "
        "INSERT INTO issue_search_rows (issue_id) VALUES (NEW.id); "
        "DELETE FROM issue_search WHERE rowid = (SELECT id FROM issue_search_rows WHERE issue_id = NEW.id); "
        "INSERT INTO issue_search (rowid, title, description) "
        "SELECT id, NEW.title, NEW.description FROM issue_search_rows WHERE issue_id = NEW.id; "
        "END"
    )
    ctx.execute(
        "CREATE TRIGGER issue_search_delete AFTER DELETE ON issues BEGIN "
        "DELETE FROM issue_search WHERE rowid = (SELECT id FROM issue_search_rows WHERE issue_id = OLD.id); "
        "DELETE FROM issue_search_rows WHERE issue_id = OLD.id; "
        "END"
    )
    # The WHEN: saving a ticket writes every column, changed or not.
    ctx.execute(
        "CREATE TRIGGER issue_search_update AFTER UPDATE OF title, description ON issues "
        "WHEN OLD.title IS NOT NEW.title OR OLD.description IS NOT NEW.description BEGIN "
        "UPDATE issue_search SET title = NEW.title, description = NEW.description "
        "WHERE rowid = (SELECT id FROM issue_search_rows WHERE issue_id = NEW.id); "
        "END"
    )
    ctx.execute("INSERT INTO issue_search_rows (issue_id) SELECT id FROM issues")
    ctx.execute(
        "INSERT INTO issue_search (rowid, title, description) "
        "SELECT r.id, i.title, i.description FROM issue_search_rows r JOIN issues i ON i.id = r.issue_id"
    )


def downgrade(ctx):
    """Revert migration."""
    for trigger in TRIGGERS:
        ctx.execute(f"DROP TRIGGER {trigger}")
    ctx.execute("DROP TABLE issue_search")
    ctx.execute("DROP TABLE issue_search_rows")
