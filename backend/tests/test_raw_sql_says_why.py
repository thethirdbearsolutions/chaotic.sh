"""Every `execute_raw` in the app says why it is not the ORM (CHT-2480).

The reason stands in a comment on the call or right above its statement:

    # raw: a join along a plain id column, which the ORM knows no relation for
    rows = await execute_raw("SELECT ...", [...])

Raw SQL skips what the ORM does with a value on its way in and out: enums
arrive as their stored names, timestamps as text, and a typo in a column is
found when the line runs. So the ORM is the first choice. What it cannot say:
a join along a plain id column (one the model declares as a relation it can:
`filter(issue__project_id=...)`, though it then reads every column of the
related row), a sum, min or max over any join (it answers None instead of
failing), a filter that compares two columns, a subquery, a CTE, a window, a
row-value cursor, or the order rows were inserted in.
"""
import ast
import io
import re
import tokenize
from pathlib import Path

import pytest

import app

APP = Path(app.__file__).parent

# Functions from before this check whose calls nobody has gone through yet.
# Take one out when you have (CHT-2511); add one only when it moves here.
UNEXPLAINED = {
    ("services/inbox_service.py", "list_for_user"),
    ("services/inbox_service.py", "sync_for_user"),
    ("services/ritual_service.py", "reject_for_issue"),
    ("services/sprint_rotation.py", "_activate"),
    ("services/sprint_rotation.py", "create_planned_sprint"),
    ("services/sprint_rotation.py", "finish_limbo"),
    ("services/sprint_rotation.py", "request_close"),
    ("services/sprint_service.py", "update"),
}


def _unexplained(source: str) -> list[tuple[str, int]]:
    """Where `source` uses raw SQL without a reason: the function and the
    line. Each call needs a reason of its own, and any other use is one
    this check cannot follow (another name for it, handing it on)."""
    comments = {
        token.start[0]: token.string
        for token in tokenize.generate_tokens(io.StringIO(source).readline)
        if token.type == tokenize.COMMENT
    }
    lines = source.splitlines()
    calls, found = {}, []

    def visit(node, statement, function):
        if isinstance(node, ast.stmt):
            statement = node
        if isinstance(node, ast.FunctionDef | ast.AsyncFunctionDef):
            function = node.name
        if isinstance(node, ast.ImportFrom):
            if any(a.name == "RawSQL" or a.name == "execute_raw" and a.asname for a in node.names):
                found.append((function, node.lineno))
            return
        if isinstance(node, ast.Call) and _name(node.func) == "execute_raw":
            calls.setdefault(statement, []).append((function, node))
            children = [*node.args, *node.keywords]
        else:
            if _name(node) in ("execute_raw", "RawSQL"):
                found.append((function, node.lineno))
            children = ast.iter_child_nodes(node)
        for child in children:
            visit(child, statement, function)

    visit(ast.parse(source), None, "")
    for statement, here in calls.items():
        first = statement.lineno
        while first > 1 and lines[first - 2].lstrip().startswith("#"):
            first -= 1
        near = range(first, max(node.end_lineno for _, node in here) + 1)
        reasons = sum(bool(re.match(r"# raw: \w.{9,}", comments.get(line, ""))) for line in near)
        found += [(function, node.lineno) for function, node in here[reasons:]]
    return sorted(found, key=lambda f: f[1])


def _name(node) -> str | None:
    return getattr(node, "id", None) or getattr(node, "attr", None)


def test_raw_sql_says_why():
    found = {
        (str(path.relative_to(APP)), function): line
        for path in sorted(APP.rglob("*.py"))
        for function, line in _unexplained(path.read_text())
    }
    new = {f"{name}:{line}" for (name, function), line in found.items() if (name, function) not in UNEXPLAINED}
    assert not new, f"use the ORM, or say why not in a `# raw: ...` comment (see this file's docstring): {new}"
    assert not UNEXPLAINED - set(found), f"take these out of UNEXPLAINED: {UNEXPLAINED - set(found)}"


@pytest.mark.parametrize("source, unexplained", [
    ("# raw: a join of two tables\nrows = execute_raw('x')", []),
    ("# raw: a join of two tables,\n# and more about it\nrows = execute_raw('x')", []),
    ("rows = execute_raw(  # raw: a join of two tables\n    'x')", []),
    ("rows = oxyde.execute_raw('x')", [1]),
    ("# a join of two tables\nrows = execute_raw('x')", [2]),
    ("# raw: yes\nrows = execute_raw('x')", [2]),
    ("# raw: a join of two tables\nrows = execute_raw('x')\nmore = execute_raw('y')", [3]),
    ("# raw: a join of two tables\nif a:\n    rows = execute_raw('x')", [3]),
    ("# raw: a join of two tables\nboth = execute_raw('a') and execute_raw('b')", [2]),
    ("from oxyde import execute_raw as q", [1]),
    ("# raw: a join of two tables\nrun = execute_raw", [2]),
    ("# raw: a join of two tables\nrun = partial(execute_raw, 'x')", [2]),
    ("from oxyde import RawSQL", [1]),
    ("order = oxyde.RawSQL('x')", [1]),
])
def test_what_counts_as_a_reason(source, unexplained):
    assert [line for _, line in _unexplained(source)] == unexplained
