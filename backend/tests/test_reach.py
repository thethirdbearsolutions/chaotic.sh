"""The access rules have one home, ``app.auth.reach`` (CHT-2459)."""
import ast
import inspect
import pathlib

import app
from app.api import deps, visibility
from app.auth import reach

ROOT = pathlib.Path(app.__file__).parent
RULES = {name for name, fn in vars(reach).items() if inspect.isfunction(fn) and fn.__module__ == reach.__name__}


def test_the_old_names_are_the_same_functions():
    for name in RULES:
        for module in (deps, visibility):
            assert getattr(module, name, getattr(reach, name)) is getattr(reach, name), name


def test_only_routes_take_a_rule_from_app_api():
    """A service, the MCP server or the websocket asks ``app.auth.reach``:
    a rule must not need the HTTP layer to be asked."""
    wrong = []
    for path in ROOT.rglob("*.py"):
        if path.is_relative_to(ROOT / "api"):
            continue
        for node in ast.walk(ast.parse(path.read_text())):
            if isinstance(node, ast.ImportFrom) and (node.module or "").startswith("app.api"):
                wrong += [f"{path.relative_to(ROOT)}: {a.name}" for a in node.names if a.name in RULES]
            # ``deps.can_read_team_data(...)``, by way of the module.
            if isinstance(node, ast.Attribute) and node.attr in RULES and getattr(node.value, "id", None) in (
                "deps", "visibility",
            ):
                wrong.append(f"{path.relative_to(ROOT)}: {node.value.id}.{node.attr}")
    assert not wrong, wrong


def test_the_rules_know_nothing_of_http():
    imported = {
        name for node in ast.walk(ast.parse(inspect.getsource(reach)))
        if isinstance(node, (ast.Import, ast.ImportFrom))
        for name in ([node.module or ""] if isinstance(node, ast.ImportFrom) else [a.name for a in node.names])
    }
    assert not {n for n in imported if n.startswith(("fastapi", "starlette", "app.api"))}
