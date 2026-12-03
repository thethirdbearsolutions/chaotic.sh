"""Freeze a project or team marked as moved (CHT-2115).

A mark in ``migrated_scopes`` (0052) says a project, or a whole team, now
lives on another instance. This migration makes the data under a standing
mark read-only *in the database*: BEFORE INSERT/UPDATE/DELETE triggers on
every table that holds a project's or team's data raise
``RAISE(ABORT, 'moved_elsewhere')``, so no code path (a batch update, a
team-keyed create, a cascade from a label delete, an MCP tool, code not
written yet) can change a tombstone. The app turns the abort into a 410
``moved_elsewhere`` (app.main).

A mark is in force while ``undone_at`` and ``finalized_at`` are both
NULL. ``finalized_at`` (added here by makemigrations, declared on
OxydeMigratedScope) is set when the project or team is deleted, which is
what makes a move final: the freeze lifts for that deletion, and the row
stays so old identifiers keep redirecting. ``member_ids`` (also added
here) keeps who was in the team, and ``last_numbers`` the highest issue
number of each project key, so old identifiers redirect only those people
and only numbers that existed.

These changes stay allowed under a mark:

* an UPDATE whose only effect is to clear references (the table's
  ``ON DELETE SET NULL`` columns): deleting a person's account, or a row
  elsewhere a frozen row points to, must not fail because of a moved
  project;
* deleting a link row (issue_labels, document_labels, issue_relations,
  document_issues) as a cascade from deleting its other end, a team label
  or another project's issue or document; a direct delete of the link
  is refused (LINK_DELETE_ALSO_REQUIRES);
* a team's labels are frozen only by a team mark, bar deleting one a
  moved issue or document carries (DELETE_ALSO_FROZEN);
* rows of tables that are not the project's data: claim/close intents
  (ticket_limbo; the issues they would change are frozen), inbox entries,
  team activity, audit logs, accounts and credentials. An agent
  scoped (new, or re-scoped) to a frozen project or team is refused,
  though.

The trigger SQL is generated below from TABLES, which names each frozen
table, how a row reaches its project or team, and its columns. The
columns are listed here (a migration never reads the models), and
tests/test_moved_elsewhere.py checks them against the schema, so a column
added later is caught and the triggers re-created by a new migration.

The schema part (the column) is declarative; the triggers are
``ctx.execute`` (not schema the migration record tracks). The downgrade
drops both.
"""

depends_on = "0052_migrated_scopes"


def _frozen_project(expr: str) -> str:
    return (
        "EXISTS (SELECT 1 FROM migrated_scopes m WHERE m.undone_at IS NULL AND m.finalized_at IS NULL "
        f"AND (m.project_id = ({expr}) OR (m.project_id IS NULL AND m.team_id = "
        f"(SELECT p.team_id FROM projects p WHERE p.id = ({expr})))))"
    )


def _frozen_team(expr: str) -> str:
    return (
        "EXISTS (SELECT 1 FROM migrated_scopes m WHERE m.undone_at IS NULL AND m.finalized_at IS NULL "
        f"AND m.project_id IS NULL AND m.team_id = ({expr}))"
    )


def _issue(col: str) -> str:
    return _frozen_project(f"SELECT i.project_id FROM issues i WHERE i.id = R.{col}")


def _sprint(col: str) -> str:
    return _frozen_project(f"SELECT s.project_id FROM sprints s WHERE s.id = R.{col}")


def _ritual(col: str) -> str:
    return _frozen_project(f"SELECT r.project_id FROM rituals r WHERE r.id = R.{col}")


def _document(col: str) -> str:
    return (
        f"(EXISTS (SELECT 1 FROM documents d WHERE d.id = R.{col} AND "
        + "((d.project_id IS NOT NULL AND " + _frozen_project("d.project_id") + ") OR "
        + "(d.project_id IS NULL AND " + _frozen_team("d.team_id") + "))))"
    )


# table -> (frozen condition over row R, the table's columns, its
# ON DELETE SET NULL columns, operations frozen).
ALL = ("INSERT", "UPDATE", "DELETE")
TABLES = {
    "teams": (_frozen_team("R.id"),
              ["id", "name", "key", "description", "logo_url", "created_at", "updated_at"], [], ("UPDATE", "DELETE")),
    "team_members": (_frozen_team("R.team_id"),
                     ["id", "team_id", "role", "joined_at", "user_id"], [], ("INSERT", "UPDATE")),
    "team_invitations": (_frozen_team("R.team_id"),
                         ["id", "team_id", "email", "role", "token", "status", "created_at", "expires_at",
                          "invited_by_id"], [], ("INSERT", "UPDATE")),
    "labels": (_frozen_team("R.team_id"), ["id", "team_id", "name", "color", "description", "created_at"],
               [], ALL),
    "templates": (_frozen_team("R.team_id"),
                  ["id", "team_id", "name", "description", "body", "created_at", "updated_at"], [], ALL),
    "projects": ("(" + _frozen_project("R.id") + " OR " + _frozen_team("R.team_id") + ")",
                 ["id", "team_id", "name", "key", "description", "color", "icon", "lead_id", "issue_count",
                  "estimate_scale", "unestimated_handling", "default_sprint_budget", "human_rituals_required",
                  "require_estimate_on_claim", "created_at", "updated_at", "require_assignee_on_claim",
                  "require_epic_on_close", "default_epic_id"], ["lead_id"], ALL),
    "sprints": (_frozen_project("R.project_id"),
                ["id", "project_id", "name", "description", "status", "activated_at", "closed_at", "budget",
                 "points_spent", "limbo", "created_at", "updated_at", "budget_explicit"], [], ALL),
    "ritual_groups": (_frozen_project("R.project_id"),
                      ["id", "project_id", "name", "selection_mode", "last_selected_ritual_id", "created_at"],
                      [], ALL),
    "rituals": (_frozen_project("R.project_id"),
                ["id", "project_id", "name", "prompt", "trigger", "approval_mode", "note_required", "conditions",
                 "weight", "percentage", "created_at", "updated_at", "is_active", "group_id", "artifact"],
                ["group_id"], ALL),
    "issues": (_frozen_project("R.project_id"),
               ["id", "project_id", "identifier", "number", "title", "description", "status", "priority",
                "issue_type", "estimate", "assignee_id", "sprint_id", "parent_id", "due_date", "completed_at",
                "created_at", "updated_at", "creator_id", "lease_expires_at", "claimed_at", "status_pinned",
                "import_id"], ["assignee_id", "sprint_id", "parent_id", "creator_id"], ALL),
    "issue_labels": (_issue("issue_id"), ["issue_id", "label_id"], [], ALL),
    "issue_aliases": (_issue("issue_id"), ["id", "identifier", "project_id", "number", "created_at", "issue_id"],
                      [], ALL),
    "issue_relations": ("(" + _issue("issue_id") + " OR " + _issue("related_issue_id") + ")",
                        ["id", "issue_id", "related_issue_id", "relation_type", "created_at"], [], ALL),
    "issue_comments": (_issue("issue_id"), ["id", "issue_id", "content", "created_at", "updated_at", "author_id"],
                       ["author_id"], ALL),
    "issue_activities": (_issue("issue_id"),
                         ["id", "activity_type", "field_name", "old_value", "new_value", "created_at", "issue_id",
                          "user_id"], ["user_id"], ALL),
    "issue_description_revisions": (_issue("issue_id"),
                                    ["id", "issue_id", "version", "description", "author_id", "created_at"],
                                    ["author_id"], ALL),
    "attachments": (_issue("issue_id"),
                    ["id", "sha256", "size", "content_type", "filename", "created_at", "issue_id", "comment_id",
                     "uploader_id"], ["comment_id", "uploader_id"], ALL),
    "ritual_attestations": ("(" + _issue("issue_id") + " OR " + _sprint("sprint_id") + ")",
                            ["id", "attested_by", "attested_at", "note", "approved_by", "approved_at", "ritual_id",
                             "sprint_id", "issue_id", "artifact_ref"], ["attested_by", "approved_by"], ALL),
    "ritual_rejections": (_issue("issue_id"),
                          ["id", "attested_at", "attestation_note", "artifact_ref", "rejected_at", "note",
                           "superseded_at", "ritual_id", "issue_id", "attested_by_id", "rejected_by_id"],
                          ["attested_by_id", "rejected_by_id"], ALL),
    "budget_transactions": (_sprint("sprint_id"),
                            ["id", "sprint_id", "issue_id", "user_id", "points", "tokens", "issue_identifier",
                             "issue_title", "sprint_name", "created_at"], ["issue_id", "user_id"], ALL),
    "documents": ("((R.project_id IS NOT NULL AND " + _frozen_project("R.project_id") + ") OR "
                  "(R.project_id IS NULL AND " + _frozen_team("R.team_id") + "))",
                  ["id", "team_id", "project_id", "sprint_id", "title", "content", "icon", "created_at",
                   "updated_at", "author_id", "import_id"], ["project_id", "sprint_id", "author_id"], ALL),
    "document_labels": (_document("document_id"), ["document_id", "label_id"], [], ALL),
    "document_issues": ("(" + _document("document_id") + " OR " + _issue("issue_id") + ")",
                        ["document_id", "issue_id", "created_at"], [], ALL),
    "document_revisions": (_document("document_id"),
                           ["id", "document_id", "version", "title", "content", "author_id", "created_at"],
                           ["author_id"], ALL),
    "document_comments": (_document("document_id"),
                          ["id", "document_id", "content", "created_at", "updated_at", "author_id"],
                          ["author_id"], ALL),
    "document_activities": (_document("document_id"),
                            ["id", "team_id", "activity_type", "document_title", "document_icon", "created_at",
                             "document_id", "user_id"],
                            ["user_id"], ALL),
}

# A link row between a frozen row and another may still go when the other
# end is deleted (a team label, an issue or document of another project):
# a cascade's BEFORE DELETE trigger runs after its parent row is gone, so
# requiring both ends to exist refuses only a direct delete of the link.
LINK_DELETE_ALSO_REQUIRES = {
    "issue_labels": "EXISTS (SELECT 1 FROM labels l WHERE l.id = R.label_id)",
    "document_labels": "EXISTS (SELECT 1 FROM labels l WHERE l.id = R.label_id)",
    "issue_relations": ("EXISTS (SELECT 1 FROM issues a WHERE a.id = R.issue_id) AND "
                        "EXISTS (SELECT 1 FROM issues b WHERE b.id = R.related_issue_id)"),
    "document_issues": ("EXISTS (SELECT 1 FROM documents d WHERE d.id = R.document_id) AND "
                        "EXISTS (SELECT 1 FROM issues i WHERE i.id = R.issue_id)"),
}

# A team label stays the team's under a project mark (renamed, recoloured),
# but is not deleted while a moved issue or document carries it: the
# cascade would take it off them.
DELETE_ALSO_FROZEN = {
    "labels": ("EXISTS (SELECT 1 FROM issue_labels il JOIN issues i ON i.id = il.issue_id "
               "WHERE il.label_id = R.id AND " + _frozen_project("i.project_id") + ") OR "
               "EXISTS (SELECT 1 FROM document_labels dl WHERE dl.label_id = R.id AND "
               + _document("dl.document_id").replace("R.dl.document_id", "dl.document_id") + ")"),
}

# No agent is scoped to a moved project or team, new or re-scoped.
_AGENT_INTO_FROZEN = ("(NEW.agent_project_id IS NOT NULL AND " + _frozen_project("NEW.agent_project_id") + ") OR "
                      "(NEW.agent_team_id IS NOT NULL AND " + _frozen_team("NEW.agent_team_id") + ")")
AGENT_INSERT = ("CREATE TRIGGER moved_freeze_users_insert BEFORE INSERT ON users FOR EACH ROW WHEN "
                + _AGENT_INTO_FROZEN + " BEGIN SELECT RAISE(ABORT, 'moved_elsewhere'); END")
AGENT_UPDATE = ("CREATE TRIGGER moved_freeze_users_update BEFORE UPDATE OF agent_project_id, agent_team_id ON users "
                "FOR EACH ROW WHEN (NEW.agent_project_id IS NOT OLD.agent_project_id OR "
                "NEW.agent_team_id IS NOT OLD.agent_team_id) AND (" + _AGENT_INTO_FROZEN + ") "
                "BEGIN SELECT RAISE(ABORT, 'moved_elsewhere'); END")


# The table each ON DELETE SET NULL column points to (users unless named).
SET_NULL_PARENT = {"sprint_id": "sprints", "parent_id": "issues", "issue_id": "issues",
                   "project_id": "projects", "group_id": "ritual_groups", "comment_id": "issue_comments"}


def _only_user_refs_cleared(columns: list[str], user_refs: list[str]) -> str:
    """An UPDATE whose only effect is to clear references (each table's
    ON DELETE SET NULL columns) whose row is gone: the foreign key's own
    SET NULL action, which runs after the referenced row is deleted. A
    hand-written clear of a reference to a row that still exists is a
    change like any other."""
    if not user_refs:
        return "0"
    same = [f"NEW.{c} IS OLD.{c}" for c in columns if c not in user_refs]
    cleared = [f"(NEW.{c} IS OLD.{c} OR (NEW.{c} IS NULL AND NOT EXISTS "
               f"(SELECT 1 FROM {SET_NULL_PARENT.get(c, 'users')} x WHERE x.id = OLD.{c})))" for c in user_refs]
    return "(" + " AND ".join(same + cleared) + ")"


def trigger_sql() -> list[tuple[str, str]]:
    """(trigger name, CREATE TRIGGER statement) for every frozen table
    and operation."""
    out = []
    for table, (cond, columns, user_refs, ops) in TABLES.items():
        for op in ops:
            row = "OLD" if op == "DELETE" else "NEW"
            when = cond.replace("R.", f"{row}.")
            if op == "DELETE" and table in DELETE_ALSO_FROZEN:
                when = f"({when} OR {DELETE_ALSO_FROZEN[table].replace('R.', 'OLD.')})"
            if op == "DELETE" and table in LINK_DELETE_ALSO_REQUIRES:
                when = f"({when}) AND {LINK_DELETE_ALSO_REQUIRES[table].replace('R.', 'OLD.')}"
            if op == "UPDATE":
                # Frozen before or after (a row moved into a moved project).
                when = ("(" + cond.replace("R.", "OLD.") + " OR " + cond.replace("R.", "NEW.") + ")"
                        + f" AND NOT {_only_user_refs_cleared(columns, user_refs)}")
            name = f"moved_freeze_{table}_{op.lower()}"
            out.append((name, f"CREATE TRIGGER {name} BEFORE {op} ON {table} FOR EACH ROW WHEN {when} "
                              "BEGIN SELECT RAISE(ABORT, 'moved_elsewhere'); END"))
    out.append(("moved_freeze_users_insert", AGENT_INSERT))
    out.append(("moved_freeze_users_update", AGENT_UPDATE))
    return out


def upgrade(ctx):
    """Apply migration."""
    ctx.add_column("migrated_scopes", {
    'name': 'finalized_at',
    'python_type': 'datetime',
    'db_type': None,
    'nullable': True,
    'primary_key': False,
    'unique': False,
    'default': None,
    'auto_increment': False,
    'max_length': None,
    'max_digits': None,
    'decimal_places': None
})

    ctx.add_column("migrated_scopes", {
    'name': 'member_ids',
    'python_type': 'str',
    'db_type': None,
    'nullable': True,
    'primary_key': False,
    'unique': False,
    'default': None,
    'auto_increment': False,
    'max_length': None,
    'max_digits': None,
    'decimal_places': None
})

    ctx.add_column("migrated_scopes", {
    'name': 'last_numbers',
    'python_type': 'str',
    'db_type': None,
    'nullable': True,
    'primary_key': False,
    'unique': False,
    'default': None,
    'auto_increment': False,
    'max_length': None,
    'max_digits': None,
    'decimal_places': None
})

    # Not schema the record tracks: invisible to the replay, by design.
    for _, sql in trigger_sql():
        ctx.execute(sql)


def downgrade(ctx):
    """Revert migration."""
    for name, _ in trigger_sql():
        ctx.execute(f"DROP TRIGGER IF EXISTS {name}")
    ctx.drop_column("migrated_scopes", "last_numbers")
    ctx.drop_column("migrated_scopes", "member_ids")
    ctx.drop_column("migrated_scopes", "finalized_at")
