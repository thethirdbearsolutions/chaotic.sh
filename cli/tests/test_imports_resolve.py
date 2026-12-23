"""Every `from x import y` finds its y, and every name looked up on cli.main
is there, inside functions too: neither ruff nor starting the command line
looks at those (CHT-2578)."""
import ast
import importlib
from pathlib import Path

import cli.main  # first, as in real use: its commands look it up

SRC = Path(__file__).parent.parent / "src"


def _trees():
    for package in ("cli", "chaotic_mcp_tools"):
        for path in (SRC / package).rglob("*.py"):
            yield path.relative_to(SRC), ast.parse(path.read_text(encoding="utf-8"))


def _fallbacks(tree):
    """Imports in a `try` that says what to do without them."""
    return {
        id(node) for tried in ast.walk(tree) if isinstance(tried, ast.Try)
        and any("ImportError" in ast.dump(h.type) for h in tried.handlers if h.type)
        for part in tried.body for node in ast.walk(part)
    }


def test_every_import_resolves():
    missing, seen = [], 0
    for path, tree in _trees():
        parent, skipped = ".".join(path.parts[:-1]), _fallbacks(tree)
        for node in ast.walk(tree):
            if not isinstance(node, ast.ImportFrom) or id(node) in skipped:
                continue
            name = "." * node.level + (node.module or "")
            for alias in node.names:
                seen += 1
                try:
                    if not hasattr(importlib.import_module(name, parent), alias.name):
                        importlib.import_module(f"{name}.{alias.name}" if node.module else name + alias.name, parent)
                except ImportError as exc:
                    missing.append(f"{path}:{node.lineno}: {exc}")
    assert seen > 200 and not missing, missing


def _is_main(node) -> bool:
    return isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id == "_main"


def test_every_name_looked_up_on_main_is_there():
    missing, seen = [], 0
    for path, tree in _trees():
        for scope in ast.walk(tree):
            if not isinstance(scope, (ast.FunctionDef, ast.AsyncFunctionDef, ast.Module)):
                continue
            is_m = any(isinstance(n, ast.Assign) and _is_main(n.value) and ast.unparse(n.targets[0]) == "m"
                       for n in ast.walk(scope)) and not isinstance(scope, ast.Module)
            for node in ast.walk(scope):
                if isinstance(node, ast.Attribute) and (
                        _is_main(node.value) or is_m and isinstance(node.value, ast.Name) and node.value.id == "m"):
                    seen += 1
                    if not hasattr(cli.main, node.attr):
                        missing.append(f"{path}:{node.lineno}: {node.attr}")
    assert seen > 200 and not missing, sorted(set(missing))
