"""Clean Oxyde ``.pyi`` stubs (CHT-1386).

``oxyde generate-stubs`` (and ``oxyde makemigrations``, which runs it)
writes an ``Annotated`` field type as the Python ``repr`` of its
metadata, e.g. for every ``DateTimeUTC`` field::

    Annotated[datetime.datetime, BeforeValidator(func=<function ensure_utc at 0x7f...>, ...)]

``<function ... at 0x...>`` is not valid Python, so a type checker or IDE
reading the stub rejects the whole file, and the address changes every
run, so each regeneration rewrites every such line. Until Oxyde renders
these itself, this rewrites each ``Annotated[T, ...]`` to ``T`` (the
type a caller passes and gets back; the metadata only matters at
runtime), naming ``T`` the way the stub imports it.

Run ``just stubs`` (``uv run python -m app.utils.oxyde_stubs`` in
backend/) after changing a model, and after ``oxyde makemigrations``,
which writes the raw stubs again. ``tests/test_oxyde_stubs_current.py``
compares the checked-in stubs with this output.
"""
from __future__ import annotations

import inspect
import re
from pathlib import Path

_ANNOTATED = "Annotated["
_FROM_IMPORT = re.compile(r"^from\s+\S+\s+import\s+(.+)$", re.MULTILINE)


def _imported_names(text: str) -> set[str]:
    names: set[str] = set()
    for match in _FROM_IMPORT.finditer(text):
        for part in match.group(1).split(","):
            part = part.strip().strip("()")
            if part:
                names.add(part.split(" as ")[-1].strip())
    return names


def _close(text: str, start: int) -> tuple[int, int]:
    """For the ``[`` at ``start``: the index of the first top-level comma
    (or of the closing bracket if there is none), and of the closing
    bracket. ``<...>`` reprs are skipped as opaque."""
    depth = 0
    comma = -1
    i = start
    while i < len(text):
        ch = text[i]
        if ch == "<":
            end = text.find(">", i)
            if end == -1:
                raise ValueError(f"unterminated repr at {i}")
            i = end + 1
            continue
        if ch in "[(":
            depth += 1
        elif ch in "])":
            depth -= 1
            if depth == 0:
                return (comma if comma != -1 else i), i
        elif ch == "," and depth == 1 and comma == -1:
            comma = i
        i += 1
    raise ValueError(f"unbalanced Annotated[ at {start}")


def _short(type_text: str, imported: set[str]) -> str:
    """``datetime.datetime`` -> ``datetime`` when the stub imports the
    bare name; otherwise as given."""
    if "." in type_text and "[" not in type_text:
        last = type_text.rsplit(".", 1)[1]
        if last in imported:
            return last
    return type_text


def clean_stub(text: str) -> str:
    """``text`` with every ``Annotated[T, ...]`` replaced by ``T``."""
    imported = _imported_names(text)
    out: list[str] = []
    pos = 0
    while True:
        found = text.find(_ANNOTATED, pos)
        if found == -1:
            out.append(text[pos:])
            break
        bracket = found + len(_ANNOTATED) - 1
        first_end, close = _close(text, bracket)
        inner = clean_stub(text[bracket + 1:first_end]).strip()
        out.append(text[pos:found])
        out.append(_short(inner, imported))
        pos = close + 1
    return "".join(out)


def generate() -> dict[Path, str]:
    """The cleaned stubs for every table model in ``app.oxyde_models``,
    by path. Writes nothing."""
    from oxyde.codegen import generate_stubs_for_models
    from oxyde.models.registry import registered_tables

    import app.oxyde_models  # noqa: F401 -- importing registers every table model

    models_dir = Path(app.oxyde_models.__file__).parent
    # Only the app's own models: the registry is process-global, so a
    # table model defined elsewhere (a test module) would leak in.
    models = [m for m in registered_tables().values() if Path(inspect.getfile(m)).parent == models_dir]
    return {path: clean_stub(content) for path, content in generate_stubs_for_models(models).items()}


def main() -> None:
    stubs = generate()
    changed = 0
    for path, content in sorted(stubs.items()):
        if not path.exists() or path.read_text() != content:
            path.write_text(content)
            changed += 1
    print(f"{len(stubs)} stub(s), {changed} rewritten")


if __name__ == "__main__":
    main()
