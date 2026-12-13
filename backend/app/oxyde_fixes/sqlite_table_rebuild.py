"""SQLite column alters: index order, foreign keys, and a loud refusal
instead of silent loss (CHT-1420).

SQLite cannot alter a column in place, so Oxyde turns `ctx.alter_column`
into a table rebuild: create `_new_<table>`, copy the rows, drop the old
table, rename the new one. Oxyde 0.7 gets three things wrong:

1. It emits the table's `CREATE INDEX ... ON "<table>"` statements after
   the DROP and before the RENAME, when `<table>` does not exist, so the
   migration fails with "no such table". Fixed here: they run after the
   RENAME.
2. It rebuilds from the record's fields and indexes only, so every
   foreign key on the table is gone afterwards. Oxyde's SQL generator
   takes the keys (`table_foreign_keys`, and `table_checks`); its
   `alter_column` just never passes them. Fixed here: the record's foreign
   keys and checks are passed through.
3. Every connection runs with `PRAGMA foreign_keys = ON`, and the
   `PRAGMA foreign_keys=OFF` Oxyde emits is a no-op inside the migration's
   transaction, so the DROP is an implicit `DELETE FROM <table>` that
   fires every other table's ON DELETE: CASCADE deletes the rows that
   point at it, SET NULL blanks them. Not fixable without taking the
   rebuild out of a transaction; refused here instead.

The rebuild is also checked against the live database, since the record
holds fewer foreign keys than the database does (0017): if after the
rebuild the table has lost a foreign key, an index (by name, columns,
uniqueness and partial-ness) or a CHECK it had before, or if any other
table (or the new copy, for a self-reference) has a foreign key to it
while foreign keys are enforced, the migration fails with a CHECK
constraint error that names the problem, and its transaction rolls back.
The checks are SQL statements added around Oxyde's own, so they run in
whatever transaction executes the migration.

Applied by replacing `MigrationContext._execute_operation`; every other
operation goes to Oxyde's own. `tests/test_oxyde_fixes_sqlite_rebuild.py`
fails when Oxyde fixes either bug upstream or changes the SQL it emits.
"""
from __future__ import annotations

import json
import re
from typing import Any

from oxyde.migrations import context as _context
from oxyde.migrations.context import MigrationContext

_original_execute_operation = MigrationContext._execute_operation

_GUARD = "_cht1420_guard"
_BEFORE_FKS = "_cht1420_foreign_keys"
_BEFORE_INDEXES = "_cht1420_indexes"
_BEFORE_CHECKS = "_cht1420_checks"


def _ident(name: str) -> str:
    return '"' + name.replace('"', '""') + '"'


def _literal(value: str) -> str:
    return "'" + value.replace("'", "''") + "'"


def _with_record_constraints(op: dict[str, Any], schema_state: Any) -> dict[str, Any]:
    """The op with the record's foreign keys and checks for the table, so
    the rebuilt table keeps them."""
    table = schema_state.tables.get(op["table"]) if schema_state is not None else None
    if not table:
        return op
    op = dict(op)
    op.setdefault("table_foreign_keys", list(table.get("foreign_keys", [])))
    op.setdefault("table_checks", list(table.get("checks", [])))
    return op


_SEE = "see the Database section of CLAUDE.md"
_HOW_REFERENCED = (
    "hand-write it without a rebuild, editing the stored CREATE TABLE text under PRAGMA writable_schema "
    f"as migrations 0019, 0020 and 0056 do; {_SEE}"
)
_HOW_UNRECORDED = f"hand-write this migration, or first record what the table has in the migration state; {_SEE}"


def _guard_table(table: str) -> str:
    """The temp table whose CHECKs fail the rebuild. Each constraint's
    name is the error the person running `oxyde migrate` sees."""

    def constraint(what: str, problem: str, how: str) -> str:
        name = f"CHT-1420: a generated column alter on {table} would {problem}; {how}"
        return f"CONSTRAINT {_ident(name)} CHECK (what <> {_literal(what)} OR n = 0)"

    return (
        f"CREATE TEMP TABLE {_GUARD} (what TEXT NOT NULL, n INTEGER NOT NULL, "
        + ", ".join([
            constraint("referenced", "fire the ON DELETE of every foreign key that points at it", _HOW_REFERENCED),
            constraint("foreign_keys", "drop a foreign key the record does not hold", _HOW_UNRECORDED),
            constraint("indexes", "drop or change an index the record does not hold", _HOW_UNRECORDED),
            constraint("checks", "drop a CHECK constraint the record does not hold", _HOW_UNRECORDED),
        ])
        + ")"
    )


def rebuild_statements(table: str, statements: list[str]) -> list[str]:
    """Oxyde's rebuild of `table`, reordered and guarded (see the module
    docstring). Raises RuntimeError if the statements are not the shape
    this was written against, so an Oxyde change is noticed, not guessed
    at."""
    new = f"_new_{table}"
    create = f"CREATE TABLE {_ident(new)} "
    drop = f"DROP TABLE {_ident(table)}"
    rename = f"ALTER TABLE {_ident(new)} RENAME TO {_ident(table)}"
    on_table = re.compile(r"^CREATE (UNIQUE )?INDEX .* ON " + re.escape(_ident(table)) + r" \(")

    def position(match) -> int:
        found = [i for i, sql in enumerate(statements) if match(sql)]
        if len(found) != 1:
            raise RuntimeError(f"CHT-1420: unexpected Oxyde table rebuild SQL for {table}: {statements}")
        return found[0]

    i_create = position(lambda s: s.startswith(create))
    i_insert = position(lambda s: s.startswith(f"INSERT INTO {_ident(new)} "))
    i_drop = position(lambda s: s == drop)
    i_rename = position(lambda s: s == rename)
    indexes = [s for s in statements if on_table.match(s)]
    pragmas = [s for s in statements if s.startswith("PRAGMA foreign_keys")]
    if not i_create < i_insert < i_drop < i_rename or len(indexes) + len(pragmas) + 4 != len(statements):
        raise RuntimeError(f"CHT-1420: unexpected Oxyde table rebuild SQL for {table}: {statements}")

    t = _literal(table)
    fks = f"SELECT \"from\" AS col, lower(\"table\") AS ref, on_delete AS act FROM pragma_foreign_key_list({t})"
    idx = (
        'SELECT l.name AS name, l."unique" AS uq, l.partial AS partial, i.seqno AS seqno, i.name AS col '
        f"FROM pragma_index_list({t}) AS l JOIN pragma_index_info(l.name) AS i WHERE l.origin = 'c'"
    )
    has_check = f"SELECT instr(upper(sql), 'CHECK') > 0 FROM main.sqlite_master WHERE type = 'table' AND name = {t}"
    before = [
        _guard_table(table),
        f"CREATE TEMP TABLE {_BEFORE_FKS} AS {fks}",
        f"CREATE TEMP TABLE {_BEFORE_INDEXES} AS {idx}",
        f"CREATE TEMP TABLE {_BEFORE_CHECKS} AS SELECT ({has_check}) AS had",
    ]
    referenced = (
        f"INSERT INTO {_GUARD} SELECT 'referenced', count(*) FROM main.sqlite_master AS m "
        "JOIN pragma_foreign_key_list(m.name) AS f "
        f"WHERE m.type = 'table' AND m.name <> {t} AND lower(f.\"table\") = lower({t}) "
        "AND (SELECT foreign_keys FROM pragma_foreign_keys) = 1"
    )
    after = [
        f"INSERT INTO {_GUARD} SELECT 'foreign_keys', count(*) FROM "
        f"(SELECT col, ref, act FROM temp.{_BEFORE_FKS} EXCEPT {fks})",
        f"INSERT INTO {_GUARD} SELECT 'indexes', count(*) FROM "
        f"(SELECT name, uq, partial, seqno, col FROM temp.{_BEFORE_INDEXES} EXCEPT {idx})",
        f"INSERT INTO {_GUARD} SELECT 'checks', count(*) FROM temp.{_BEFORE_CHECKS} "
        f"WHERE had AND NOT coalesce(({has_check}), 0)",
        *(f"DROP TABLE temp.{name}" for name in (_GUARD, _BEFORE_FKS, _BEFORE_INDEXES, _BEFORE_CHECKS)),
    ]
    head = [s for s in statements[:i_create] if s not in indexes]
    middle = [s for s in statements[i_create:i_drop] if s not in indexes]
    between = [s for s in statements[i_drop + 1:i_rename] if s not in indexes]
    tail = [s for s in statements[i_rename + 1:] if s not in indexes]
    return [
        *head, *before, *middle, referenced, drop, *between, rename, *indexes, *tail, *after,
    ]


def _execute_operation(self: MigrationContext, op: dict[str, Any]) -> None:
    if self._dialect != "sqlite" or op.get("type") != "alter_column" or "table_fields" not in op:
        return _original_execute_operation(self, op)
    op = _with_record_constraints(op, self._schema_state)
    # Looked up on the module, as Oxyde's own method does.
    statements = _context.migration_to_sql(json.dumps([op]), self._dialect)
    for sql in rebuild_statements(op["table"], list(statements)):
        self._execute_raw_sql(sql)


_execute_operation.__wrapped__ = _original_execute_operation  # type: ignore[attr-defined]


def apply() -> None:
    MigrationContext._execute_operation = _execute_operation  # type: ignore[method-assign]
