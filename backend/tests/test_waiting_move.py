"""One module opens, settles and ends a request to start or close a
ticket (CHT-2540). What it does is tested where tickets and rituals are."""
import ast
from pathlib import Path

import app.services

SERVICES = Path(app.services.__file__).parent


def test_it_imports_neither_service():
    # Inside functions too, and the classes the package exports.
    found = set()
    for node in ast.walk(ast.parse((SERVICES / "waiting_move.py").read_text())):
        if isinstance(node, ast.ImportFrom):
            found |= {node.module or "", *(alias.name for alias in node.names)}
        elif isinstance(node, ast.Import):
            found |= {alias.name for alias in node.names}
    assert not {name for name in found if name.split(".")[-1] in {
        "issue_service", "ritual_service", "IssueService", "RitualService"}}
