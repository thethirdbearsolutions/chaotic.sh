"""Every `from x import y` finds its y, those inside functions too: neither
ruff nor starting the command line looks at them (CHT-2578)."""
import ast
import importlib
from pathlib import Path

import cli.main  # noqa: F401 - first, as in real use: its commands look it up

SRC = Path(__file__).parent.parent / "src"


def test_every_import_resolves():
    missing, seen = [], 0
    for package in ("cli", "chaotic_mcp_tools"):
        for path in (SRC / package).rglob("*.py"):
            parent = ".".join(path.relative_to(SRC).parts[:-1])
            for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
                if not isinstance(node, ast.ImportFrom):
                    continue
                name = "." * node.level + (node.module or "")
                for alias in node.names:
                    seen += 1
                    try:
                        if not hasattr(importlib.import_module(name, parent), alias.name):
                            importlib.import_module(f"{name.rstrip('.')}.{alias.name}" if node.module else name + alias.name, parent)
                    except ImportError as exc:
                        missing.append(f"{path.relative_to(SRC)}:{node.lineno}: {exc}")
    assert seen > 200 and not missing, missing
