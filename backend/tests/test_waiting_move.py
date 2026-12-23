"""One module opens, settles and ends a request to start or close a
ticket (CHT-2540). What it does is tested where tickets and rituals are."""
import ast
from pathlib import Path

import app.services

SERVICES = Path(app.services.__file__).parent


def _imports(name: str) -> set[str]:
    """Every module and name `name` imports, inside functions too."""
    found = set()
    for node in ast.walk(ast.parse((SERVICES / f"{name}.py").read_text())):
        if isinstance(node, ast.ImportFrom):
            names = {alias.name for alias in node.names}
            # Through the package, `services.IssueService` would go unseen.
            assert not names & {"services", "*"}
            found |= {node.module or "", *names}
        elif isinstance(node, ast.Import):
            names = {alias.name for alias in node.names}
            assert "app.services" not in names
            found |= names
    return {name.split(".")[-1] for name in found}


def test_the_services_call_it_and_it_calls_neither():
    # The package exports the classes too: `from app.services import IssueService`.
    tickets, rituals = {"issue_service", "IssueService"}, {"ritual_service", "RitualService"}
    assert not _imports("waiting_move") & (tickets | rituals)
    assert not _imports("ritual_service") & tickets
    for service in ("issue_service", "ritual_service"):
        assert "waiting_move" in _imports(service)
