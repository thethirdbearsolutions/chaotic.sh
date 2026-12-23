"""Every `execute_raw` in the app says why it is not the ORM (CHT-2480).

The reason stands in a comment on the call or right above its statement:

    # raw: a join, and the ORM knows no relation between these tables
    rows = await execute_raw("SELECT ...", [...])

Raw SQL skips what the ORM does with a value on its way in and out: enums
arrive as their stored names, timestamps as text, and a typo in a column is
found when the line runs. So the ORM is the first choice. What it cannot say:
a join along a plain id column, a comparison of two columns, a subquery, a
CTE, a window, a row-value cursor, the order rows were inserted in, or a SET
from anything but `F("column") + 1`.
"""
import ast
import io
import re
import tokenize
from pathlib import Path

import pytest

import app

APP = Path(app.__file__).parent

# Calls from before this check that nobody has gone through yet. Lower a
# number when you have; never raise one.
UNEXPLAINED = {
    "api/idempotency.py": 5,
    "services/inbox_service.py": 3,
    "services/ritual_service.py": 1,
    "services/sprint_service.py": 8,
}


def _unexplained(source: str) -> list[int]:
    """The lines of the raw SQL calls in `source` without a reason."""
    comments = {
        token.start[0]: token.string
        for token in tokenize.generate_tokens(io.StringIO(source).readline)
        if token.type == tokenize.COMMENT
    }
    lines = source.splitlines()
    found = []

    def visit(node, statement):
        if isinstance(node, ast.stmt):
            statement = node
        if isinstance(node, ast.Call):
            name = getattr(node.func, "id", None) or getattr(node.func, "attr", None)
            if name == "execute_raw":
                first = statement.lineno
                while first > 1 and lines[first - 2].lstrip().startswith("#"):
                    first -= 1
                near = (comments.get(line, "") for line in range(first, node.end_lineno + 1))
                if not any(re.match(r"# raw: \w.{9,}", comment) for comment in near):
                    found.append(node.lineno)
        for child in ast.iter_child_nodes(node):
            visit(child, statement)

    visit(ast.parse(source), None)
    return found


def test_raw_sql_says_why():
    found = {
        str(path.relative_to(APP)): lines
        for path in sorted(APP.rglob("*.py"))
        if (lines := _unexplained(path.read_text()))
    }
    new = {name: lines for name, lines in found.items() if len(lines) > UNEXPLAINED.get(name, 0)}
    assert not new, f"use the ORM, or say why not in a `# raw: ...` comment (see this file's docstring): {new}"
    done = {name for name, count in UNEXPLAINED.items() if len(found.get(name, ())) < count}
    assert not done, f"lower these in UNEXPLAINED: {done}"


@pytest.mark.parametrize("source, unexplained", [
    ("# raw: a join of two tables\nrows = execute_raw('x')", []),
    ("# raw: a join of two tables,\n# and more about it\nrows = execute_raw('x')", []),
    ("rows = execute_raw(  # raw: a join of two tables\n    'x')", []),
    ("rows = oxyde.execute_raw('x')", [1]),
    ("# a join of two tables\nrows = execute_raw('x')", [2]),
    ("# raw: yes\nrows = execute_raw('x')", [2]),
    ("# raw: a join of two tables\nrows = execute_raw('x')\nmore = execute_raw('y')", [3]),
    ("# raw: a join of two tables\nif a:\n    rows = execute_raw('x')", [3]),
])
def test_what_counts_as_a_reason(source, unexplained):
    assert _unexplained(source) == unexplained
