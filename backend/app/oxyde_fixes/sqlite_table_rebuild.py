"""SQLite column alters: index order, foreign keys, and a refusal instead
of any silent change (CHT-1420).

SQLite cannot alter a column in place, so Oxyde turns `ctx.alter_column`
into a table rebuild: create `_new_<table>` from the migration record,
copy the rows, drop the old table, rename the new one. Oxyde 0.7 gets
this wrong in ways that range from a failed migration to lost data:

1. It emits the table's `CREATE INDEX ... ON "<table>"` statements after
   the DROP and before the RENAME, when `<table>` does not exist, so the
   migration fails with "no such table". Fixed: they run after the RENAME.
2. It rebuilds from the record's fields and indexes only, dropping every
   foreign key and CHECK. Its SQL generator takes them
   (`table_foreign_keys`, `table_checks`); `alter_column` never passes
   them. Fixed: the record's foreign keys and checks are passed through.
3. Every connection runs with `PRAGMA foreign_keys = ON`, and the
   `PRAGMA foreign_keys=OFF` Oxyde emits is a no-op inside the migration's
   transaction, so the DROP is an implicit `DELETE FROM <table>` that
   fires every incoming ON DELETE (CASCADE deletes the rows that point at
   it). Not fixable inside a transaction: refused.
4. The rebuilt table is whatever the record says, and the record can
   disagree with the database (0017 left most foreign keys out of it; a
   column added by hand is not in it at all). Anything the database has
   that the record lacks or states differently is dropped or changed.
   Refused: see "The comparison" below.
5. The record is updated only after a whole migration has run, so a
   second `alter_column` (or an `add_column`, or raw SQL) on the same
   table earlier in the same migration is undone by the rebuild, which
   starts from the record as it stood before the migration. Refused at
   upgrade() time, before any SQL runs: split such a migration in two.
   Raw SQL counts when it names the table anywhere, string literals
   included, and SQL that mentions sqlite_master/sqlite_schema or
   writable_schema counts as touching every table (a writable_schema
   edit the comparison below cannot see until the schema is reloaded).
6. A composite primary key makes Oxyde emit two PRIMARY KEY clauses,
   which SQLite rejects. Refused with a message saying so.
7. A rebuild of an AUTOINCREMENT table resets its `sqlite_sequence` row,
   so ids already handed out could be handed out again. Refused.

The comparison. Just before the DROP, inside the migration's transaction,
the table's complete definition is read from the database; after the
rebuild and its indexes it is read again, and the migration fails (and
rolls back) unless the two are equal except for the properties of the
altered column that the operation changes (its type, NOT NULL, default,
or single-column UNIQUE). The definition is built from SQLite's own
catalogue, so it does not depend on how the CREATE text was written:

* columns: every `pragma_table_xinfo` field (position, name, declared
  type, NOT NULL, default text, primary-key position, hidden/generated);
* per column, from the CREATE TABLE text, what no pragma reports: its
  COLLATE, its GENERATED expression, AUTOINCREMENT, a PRIMARY KEY's
  ASC/DESC, and each ON CONFLICT clause;
* the table's CHECK expressions, inline or table-level, as a multiset of
  normalised token strings (constraint names are not compared), and the
  table options after the closing parenthesis (WITHOUT ROWID, STRICT);
* every index on the table (`pragma_index_list` with `pragma_index_xinfo`:
  unique, origin, partial, and per key column its position, name, DESC
  and collation) plus, for created indexes, the normalised WHERE clause
  of their CREATE INDEX text. Created indexes are keyed by name;
  UNIQUE/PRIMARY KEY autoindexes, whose names are not stable, by their
  columns;
* every foreign key (`pragma_foreign_key_list`, grouped by constraint:
  local and referenced columns in order, referenced table, ON UPDATE,
  ON DELETE, MATCH);
* every trigger on the table (a DROP TABLE drops them).

Normalising text means tokenising it and comparing tokens, with
identifiers and keywords case-folded and unquoted and whitespace and
comments dropped; string literals stay as written.

The checks run as Python between the rebuild's statements, so
`MigrationContext._execute_collected_sql` is replaced by a port of
Oxyde's own that runs probe markers (`_Probe`, a str whose SQL text
raises if anything else ever executes it) on the transaction. Every
other operation, and every other dialect, goes to Oxyde's own code.
`tests/test_oxyde_fixes_sqlite_rebuild.py` pins the Oxyde bugs and the
source of the replaced method, so an Oxyde upgrade is noticed.
"""
from __future__ import annotations

import json
import re
from typing import Any

from oxyde._msgpack import msgpack
from oxyde.core import begin_transaction, commit_transaction, execute_in_transaction, rollback_transaction
from oxyde.core.ir import build_raw_sql_ir
from oxyde.db.pool import _msgpack_encoder
from oxyde.migrations import context as _context
from oxyde.migrations.context import MigrationContext
from oxyde.migrations.utils import parse_query_result

_original_execute_operation = MigrationContext._execute_operation
_original_execute_collected_sql = MigrationContext._execute_collected_sql
_original_execute = MigrationContext.execute

# sha256 of the source of Oxyde's `_execute_collected_sql`, which
# `_execute_collected_sql` below ports.
PORTED_FROM = "b9626c4609b776eaca655a2bc1b441c3041b73e40b92993e4541df3e15ddc78a"

_SEE = "see the Database section of CLAUDE.md"
_HOW_REFERENCED = (
    "hand-write it without a rebuild, editing the stored CREATE TABLE text under PRAGMA writable_schema "
    f"as migrations 0019, 0020 and 0056 do; {_SEE}"
)
_HOW_UNRECORDED = f"hand-write this migration, or first record what the table has in the migration state; {_SEE}"


def _ident(name: str) -> str:
    return '"' + name.replace('"', '""') + '"'


def _literal(value: str) -> str:
    return "'" + value.replace("'", "''") + "'"


# --- SQL text, normalised --------------------------------------------------

_TOKEN = re.compile(
    r"""
    (?P<space>\s+|--[^\n]*(?:\n|$)|/\*.*?(?:\*/|$))
    | (?P<string>'(?:[^']|'')*')
    | (?P<quoted>"(?:[^"]|"")*"|`(?:[^`]|``)*`|\[[^\]]*\])
    | (?P<blob>[xX]'[0-9a-fA-F]*')
    | (?P<word>[A-Za-z_][A-Za-z0-9_$]*)
    | (?P<number>(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)
    | (?P<op><=|>=|<>|!=|==|\|\||<<|>>|\S)
    """,
    re.VERBOSE | re.DOTALL,
)


def tokens(sql: str) -> list[str]:
    """SQL as comparable tokens: identifiers and keywords unquoted and
    lower-cased, literals as written, whitespace and comments dropped."""
    out: list[str] = []
    for match in _TOKEN.finditer(sql):
        kind, text = match.lastgroup, match.group()
        if kind == "space":
            continue
        if kind == "quoted":
            inner = text[1:-1]
            text = inner.replace('""', '"') if text[0] == '"' else inner.replace("``", "`")
            out.append(text.lower())
        elif kind == "word":
            out.append(text.lower())
        else:
            out.append(text)
    return out


def _group_end(toks: list[str], start: int) -> int:
    """Index just past the parenthesised group opening at toks[start]."""
    depth = 0
    for i in range(start, len(toks)):
        if toks[i] == "(":
            depth += 1
        elif toks[i] == ")":
            depth -= 1
            if depth == 0:
                return i + 1
    raise ValueError("unbalanced parentheses")


def _split_top(toks: list[str], sep: str = ",") -> list[list[str]]:
    items: list[list[str]] = [[]]
    depth = 0
    for tok in toks:
        if tok == "(":
            depth += 1
        elif tok == ")":
            depth -= 1
        if tok == sep and depth == 0:
            items.append([])
        else:
            items[-1].append(tok)
    return [item for item in items if item]


_TABLE_CONSTRAINT = {"constraint", "primary", "unique", "check", "foreign"}


def parse_create_table(sql: str) -> dict[str, Any]:
    """What a CREATE TABLE says that no pragma reports (see the module
    docstring): per-column features, CHECK expressions, table options."""
    toks = tokens(sql)
    open_at = toks.index("(")
    close_at = _group_end(toks, open_at)
    columns: dict[str, dict[str, Any]] = {}
    checks: list[str] = []
    table_constraints: list[str] = []
    for item in _split_top(toks[open_at + 1:close_at - 1]):
        features: dict[str, Any] = {}
        i = 0
        while i < len(item):
            tok = item[i]
            if tok == "(":
                i = _group_end(item, i)
                continue
            if tok == "check" and i + 1 < len(item) and item[i + 1] == "(":
                end = _group_end(item, i + 1)
                checks.append(" ".join(item[i + 2:end - 1]))
                i = end
                continue
            if tok == "collate" and i + 1 < len(item):
                features["collate"] = item[i + 1]
            elif tok == "autoincrement":
                features["autoincrement"] = True
            elif tok == "as" and i + 1 < len(item) and item[i + 1] == "(":
                end = _group_end(item, i + 1)
                features["generated"] = " ".join(item[i + 2:end - 1])
                i = end
                continue
            elif tok == "key" and i > 0 and item[i - 1] == "primary" and i + 1 < len(item):
                if item[i + 1] in ("asc", "desc"):
                    features["primary_key_order"] = item[i + 1]
            elif tok == "conflict" and i > 0 and item[i - 1] == "on" and i + 1 < len(item):
                # The constraint keyword the clause belongs to, as a label.
                owner = next((t for t in reversed(item[:i - 1]) if t in ("null", "key", "unique", ")")), "?")
                features.setdefault("on_conflict", []).append(f"{owner}:{item[i + 1]}")
            i += 1
        if "on_conflict" in features:
            features["on_conflict"] = sorted(features["on_conflict"])
        if item[0] in _TABLE_CONSTRAINT:
            # PRIMARY KEY/UNIQUE/FOREIGN KEY table constraints are compared
            # through table_xinfo, the autoindexes and the foreign key list;
            # an ON CONFLICT clause is the one thing none of those shows.
            if "on_conflict" in features:
                body = item[2:] if item[0] == "constraint" else item
                table_constraints.append(f"{' '.join(body)}")
            continue
        columns[item[0]] = features
    return {
        "columns": columns,
        "checks": sorted(checks),
        "table_constraints": sorted(table_constraints),
        "options": " ".join(toks[close_at:]),
    }


def _index_where(sql: str | None) -> str | None:
    if not sql:
        return None
    toks = tokens(sql)
    depth = 0
    for i, tok in enumerate(toks):
        if tok == "(":
            depth += 1
        elif tok == ")":
            depth -= 1
        elif tok == "where" and depth == 0:
            return " ".join(toks[i + 1:])
    return None


# --- The definition, read from the database ---------------------------------

Query = Any  # async (sql) -> list[dict]


async def read_definition(query: Query, table: str) -> dict[tuple, Any]:
    """The table's complete definition as {key: value}; see the module
    docstring. Keys name what a difference is in."""
    t = _literal(table)
    rows = await query(f"SELECT sql FROM main.sqlite_master WHERE type = 'table' AND name = {t}")
    if not rows:
        raise RuntimeError(f"CHT-1420: table {table} not found")
    parsed = parse_create_table(rows[0]["sql"])
    definition: dict[tuple, Any] = {}

    for col in await query(f"SELECT * FROM pragma_table_xinfo({t})"):
        name = col["name"].lower()
        definition[("column", name)] = {
            "position": col["cid"], "name": col["name"], "type": col["type"], "notnull": col["notnull"],
            "default": col["dflt_value"], "pk": col["pk"], "hidden": col["hidden"],
            **parsed["columns"].get(name, {}),
        }
    unknown = set(parsed["columns"]) - {key[1] for key in definition if key[0] == "column"}
    if unknown:  # the parse found a column the catalogue does not have: do not trust it
        raise RuntimeError(f"CHT-1420: could not read the definition of {table} (columns {sorted(unknown)})")
    definition[("checks",)] = parsed["checks"]
    definition[("table constraints",)] = parsed["table_constraints"]
    definition[("table options",)] = parsed["options"]

    for index in await query(f"SELECT * FROM pragma_index_list({t})"):
        keys = await query(f"SELECT * FROM pragma_index_xinfo({_literal(index['name'])})")
        key_columns = [
            (k["seqno"], k["name"].lower() if k["name"] else None, k["desc"], (k["coll"] or "").lower())
            for k in keys if k["key"]
        ]
        value = {"unique": index["unique"], "origin": index["origin"], "partial": index["partial"],
                 "columns": key_columns}
        if index["origin"] == "c":
            sql = await query(f"SELECT sql FROM main.sqlite_master WHERE type = 'index' AND name = {_literal(index['name'])}")
            value["where"] = _index_where(sql[0]["sql"] if sql else None)
            definition[("index", index["name"].lower())] = value
        else:
            label = "unique constraint" if index["origin"] == "u" else "primary key index"
            definition[(label, tuple(c[1] for c in key_columns))] = value

    foreign_keys: dict[int, dict[str, Any]] = {}
    for fk in await query(f"SELECT * FROM pragma_foreign_key_list({t})"):
        entry = foreign_keys.setdefault(fk["id"], {
            "table": fk["table"].lower(), "on_update": fk["on_update"], "on_delete": fk["on_delete"],
            "match": fk["match"], "pairs": [],
        })
        entry["pairs"].append((fk["seq"], fk["from"].lower(), (fk["to"] or "").lower() or None))
    seen: dict[tuple, int] = {}
    for entry in foreign_keys.values():
        pairs = sorted(entry.pop("pairs"))
        base = ("foreign key", tuple(p[1] for p in pairs), entry["table"])
        seen[base] = seen.get(base, 0) + 1
        definition[(*base, seen[base])] = {**entry, "references": [p[2] for p in pairs]}

    triggers = await query(
        f"SELECT name FROM main.sqlite_master WHERE type = 'trigger' AND tbl_name = {t} ORDER BY name"
    )
    definition[("triggers",)] = [r["name"] for r in triggers]
    return definition


# What the operation may change on the altered column, by field of its
# definition; everything else must come out of the rebuild as it went in.
_CHANGE_ALLOWS = {
    "python_type": "type", "db_type": "type", "max_length": "type", "max_digits": "type",
    "decimal_places": "type", "nullable": "notnull", "default": "default",
}


def allowed_changes(op: dict[str, Any]) -> set[str]:
    old, new = op["old_field"], op["new_field"]
    allowed = {_CHANGE_ALLOWS[k] for k in _CHANGE_ALLOWS if old.get(k) != new.get(k)}
    if old.get("unique") != new.get("unique"):
        allowed.add("unique")
    return allowed


def differences(before: dict, after: dict, column: str, allowed: set[str]) -> list[str]:
    column = column.lower()
    found = []
    for key in sorted(set(before) | set(after), key=repr):
        old, new = before.get(key), after.get(key)
        if key == ("column", column) and old is not None and new is not None:
            old = {k: v for k, v in old.items() if k not in allowed}
            new = {k: v for k, v in new.items() if k not in allowed}
        if key == ("unique constraint", (column,)) and "unique" in allowed:
            continue
        if old != new:
            label = " ".join(str(part) for part in key)
            if old is None:
                found.append(f"{label}: added {new}")
            elif new is None:
                found.append(f"{label}: dropped (was {old})")
            else:
                found.append(f"{label}: {old} became {new}")
    return found


# --- Probes: checks run between the rebuild's statements -------------------


class _Probe(str):
    """A check that the replaced `_execute_collected_sql` runs as Python.
    Its text is SQL that fails, so a path that executes it as SQL stops
    instead of skipping the check."""

    def __new__(cls, table: str, step: str, op: dict[str, Any]):
        self = super().__new__(cls, f"SELECT RAISE(ABORT, 'CHT-1420 {step} probe for {table} run as SQL')")
        self.table, self.step, self.op = table, step, op
        return self

    async def run(self, ctx: MigrationContext, query: Query) -> None:
        snapshots = ctx.__dict__.setdefault("_cht1420_definitions", {})
        if self.step == "before":
            referencing = await query(
                "SELECT m.name AS name FROM main.sqlite_master AS m JOIN pragma_foreign_key_list(m.name) AS f "
                f"WHERE m.type = 'table' AND m.name <> {_literal(self.table)} "
                f"AND lower(f.\"table\") = lower({_literal(self.table)}) "
                "AND (SELECT foreign_keys FROM pragma_foreign_keys) = 1"
            )
            if referencing:
                # The rebuild's own copy (_new_<table>) references the table
                # only when the table references itself.
                names = sorted({
                    "itself" if r["name"].lower() == f"_new_{self.table}".lower() else r["name"]
                    for r in referencing
                })
                raise RuntimeError(
                    f"CHT-1420: a generated column alter on {self.table} would fire the ON DELETE of every "
                    f"foreign key that points at it (from {', '.join(names)}); {_HOW_REFERENCED}"
                )
            definition = await read_definition(query, self.table)
            if any(v.get("autoincrement") for k, v in definition.items() if k[0] == "column"):
                raise RuntimeError(
                    f"CHT-1420: {self.table} uses AUTOINCREMENT, and a rebuild resets its sqlite_sequence "
                    "high-water mark, so ids it has already handed out could be reused; "
                    f"hand-write this migration; {_SEE}"
                )
            snapshots[self.table] = definition
            return
        before = snapshots.pop(self.table)
        after = await read_definition(query, self.table)
        column = self.op["new_field"]["name"]
        found = differences(before, after, column, allowed_changes(self.op))
        if found:
            raise RuntimeError(
                f"CHT-1420: a generated column alter on {self.table} would change more than "
                f"{self.table}.{column}: " + "; ".join(found) + f"; {_HOW_UNRECORDED}"
            )


# --- The patched MigrationContext methods ----------------------------------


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


def rebuild_statements(op: dict[str, Any], statements: list[str]) -> list[str]:
    """Oxyde's rebuild of the op's table, reordered and with its probes
    (see the module docstring). Raises RuntimeError if the statements are
    not the shape this was written against, so an Oxyde change is
    noticed, not guessed at."""
    table = op["table"]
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

    head = [s for s in statements[:i_drop] if s not in indexes]
    between = [s for s in statements[i_drop + 1:i_rename] if s not in indexes]
    tail = [s for s in statements[i_rename + 1:] if s not in indexes]
    return [
        *head, _Probe(table, "before", op), drop, *between, rename, *indexes, *tail, _Probe(table, "after", op),
    ]


def _touched(ctx: MigrationContext) -> set[str]:
    return ctx.__dict__.setdefault("_cht1420_touched", set())


def _tables_of(op: dict[str, Any]) -> set[str]:
    """The tables an Oxyde operation names."""
    names = [op.get("table"), op.get("old_name"), op.get("new_name")]
    if op.get("type") == "drop_table":
        names.append(op.get("name"))
    names = [n.get("name") if isinstance(n, dict) else n for n in names]
    return {n.lower() for n in names if isinstance(n, str)}


def _execute_operation(self: MigrationContext, op: dict[str, Any]) -> None:
    rebuild = self._dialect == "sqlite" and op.get("type") == "alter_column" and "table_fields" in op
    if not rebuild:
        _touched(self).update(_tables_of(op))
        return _original_execute_operation(self, op)
    table = op["table"]
    if table.lower() in _touched(self) or _EVERY_TABLE in _touched(self):
        raise RuntimeError(
            f"CHT-1420: a generated column alter on {table} comes after another change to {table} (or raw SQL "
            "that may change it, such as a schema edit) in the same migration, and Oxyde would rebuild the "
            "table from the state before that change, undoing it. Split the migration: put the earlier change "
            "(a backfill such as an UPDATE before a NOT NULL, a schema edit, another alter) in one migration "
            f"and this alter in the next; {_SEE}"
        )
    _touched(self).add(table.lower())
    if sum(1 for f in op["table_fields"] if f.get("primary_key")) > 1:
        raise RuntimeError(
            f"CHT-1420: {table} has a composite primary key, which Oxyde's table rebuild cannot express "
            f"(it emits one PRIMARY KEY per column); hand-write this migration; {_SEE}"
        )
    op = _with_record_constraints(op, self._schema_state)
    # Looked up on the module, as Oxyde's own method does.
    statements = _context.migration_to_sql(json.dumps([op]), self._dialect)
    for sql in rebuild_statements(op, list(statements)):
        self._execute_raw_sql(sql)


_EVERY_TABLE = "*"
_SCHEMA_WORDS = {"sqlite_master", "sqlite_schema", "sqlite_temp_master", "sqlite_temp_schema", "writable_schema"}


def names_in(sql: str) -> set[str]:
    """Every word the SQL names, including inside string literals (a
    `writable_schema` edit names its table only as `'notes'`), case-folded.
    `_EVERY_TABLE` if it touches the schema itself, which can change any
    table without naming it."""
    words: set[str] = set()
    for tok in tokens(sql):
        if tok[:1] == "'":
            words.update(t for t in tokens(tok[1:-1].replace("''", "'")) if t[:1].isalpha() or t[:1] == "_")
        elif tok[:1].isalpha() or tok[:1] == "_":
            words.add(tok)
    if words & _SCHEMA_WORDS:
        words.add(_EVERY_TABLE)
    return words


def _execute(self: MigrationContext, sql: str) -> None:
    """Oxyde's ctx.execute, noting the tables the SQL may touch (point 5
    above). Over-counts on purpose: a word equal to a table name counts."""
    if self._mode == "execute":
        _touched(self).update(names_in(sql))
    return _original_execute(self, sql)


async def _execute_collected_sql(self: MigrationContext) -> None:
    """Oxyde's `_execute_collected_sql`, ported, that also runs `_Probe`s
    on the transaction. Without a probe it does what Oxyde's does."""
    statements = getattr(self, "_sql_statements", None)
    if statements is None or not any(isinstance(s, _Probe) for s in statements):
        return await _original_execute_collected_sql(self)
    if self._db_conn is None:
        raise RuntimeError("Cannot execute SQL: no database connection provided")
    name = self._db_conn.name
    tx_id = await begin_transaction(name)

    async def query(sql: str) -> list[dict[str, Any]]:
        ir = msgpack.packb(build_raw_sql_ir(sql=sql), default=_msgpack_encoder)
        return parse_query_result(await execute_in_transaction(name, tx_id, ir))

    try:
        for sql in statements:
            if isinstance(sql, _Probe):
                await sql.run(self, query)
            else:
                ir = msgpack.packb(build_raw_sql_ir(sql=sql), default=_msgpack_encoder)
                await execute_in_transaction(name, tx_id, ir)
        await commit_transaction(tx_id)
    except Exception:
        try:
            await rollback_transaction(tx_id)
        except Exception:
            pass
        raise
    finally:
        self._sql_statements = []


_execute_operation.__wrapped__ = _original_execute_operation  # type: ignore[attr-defined]
_execute_collected_sql.__wrapped__ = _original_execute_collected_sql  # type: ignore[attr-defined]
_execute.__wrapped__ = _original_execute  # type: ignore[attr-defined]


def apply() -> None:
    MigrationContext._execute_operation = _execute_operation  # type: ignore[method-assign]
    MigrationContext._execute_collected_sql = _execute_collected_sql  # type: ignore[method-assign]
    MigrationContext.execute = _execute  # type: ignore[method-assign]
