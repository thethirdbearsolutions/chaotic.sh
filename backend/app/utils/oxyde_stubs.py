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

# `Annotated[` as a name of its own: not `typing.Annotated[` (handled by
# the generator never emitting it) nor `NotAnnotated[` (PR #604 review).
_ANNOTATED = re.compile(r"(?<![\w.])Annotated\[")
_FROM_IMPORT = re.compile(r"^from[ \t]+([\w.]+)[ \t]+import[ \t]+(\([^)]*\)|[^\n]+)", re.MULTILINE)


def _imports(text: str) -> dict[tuple[str, str], str]:
    """(module, name) -> the local name a ``from module import name [as
    local]`` line binds, parenthesised multi-line imports included."""
    bound: dict[tuple[str, str], str] = {}
    for module, names in _FROM_IMPORT.findall(text):
        for part in names.strip("()").replace("\n", " ").split(","):
            part = part.strip()
            if not part:
                continue
            name, _, alias = part.partition(" as ")
            bound[(module, name.strip())] = (alias or name).strip()
    return bound


def _skip_string(text: str, i: int) -> int:
    """Index just past the quoted string starting at ``i``."""
    quote = text[i]
    j = i + 1
    while j < len(text):
        if text[j] == "\\":
            j += 2
            continue
        if text[j] == quote:
            return j + 1
        j += 1
    raise ValueError(f"unterminated string at {i}")


def _skip_repr(text: str, i: int) -> int:
    """Index just past the ``<...>`` repr starting at ``i``, nested ones
    (``<function DbEnum.<locals>.coerce at 0x...>``) included."""
    depth = 0
    j = i
    while j < len(text):
        if text[j] == "<":
            depth += 1
        elif text[j] == ">":
            depth -= 1
            if depth == 0:
                return j + 1
        elif text[j] == "\n":
            break
        j += 1
    raise ValueError(f"unterminated repr at {i}")


def _close(text: str, start: int) -> tuple[int, int]:
    """For the ``[`` at ``start``: the index of the first top-level comma
    (or of the closing bracket if there is none), and of the closing
    bracket. Quoted strings and ``<...>`` reprs are skipped as opaque, so
    a ``<``, ``]`` or ``,`` inside either changes nothing."""
    depth = 0
    comma = -1
    i = start
    while i < len(text):
        ch = text[i]
        if ch in "'\"":
            i = _skip_string(text, i)
            continue
        if ch == "<" and i + 1 < len(text) and text[i + 1].isalpha():
            i = _skip_repr(text, i)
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


def _short(type_text: str, imports: dict[tuple[str, str], str]) -> str:
    """``module.Name`` -> the local name the stub binds for exactly that
    module's ``Name`` (``datetime.datetime`` -> ``datetime``, or ``dt``
    under ``import ... as dt``); otherwise as given."""
    if "." in type_text and "[" not in type_text:
        module, _, name = type_text.rpartition(".")
        if (module, name) in imports:
            return imports[(module, name)]
    return type_text


def _rewrite(text: str, imports: dict[tuple[str, str], str]) -> str:
    out: list[str] = []
    pos = 0
    while True:
        found = _ANNOTATED.search(text, pos)
        if found is None:
            out.append(text[pos:])
            break
        bracket = found.end() - 1
        first_end, close = _close(text, bracket)
        inner = _rewrite(text[bracket + 1:first_end], imports).strip()
        out.append(text[pos:found.start()])
        out.append(_short(inner, imports))
        pos = close + 1
    return "".join(out)


_DEF = re.compile(r"^(\s*)(?:async\s+)?def\s+\w+\(\s*(#.*)?$")
_PARAM = re.compile(r"^\s*(\*{0,2}\w+)\s*[:=,]")


def _drop_duplicate_params(text: str) -> str:
    """Drop a repeated keyword parameter from a multi-line signature.

    The generated ``create()`` lists Oxyde's own keyword arguments
    (``client``, ``using``) and then one per model field, so a model with
    a field named ``client`` gets ``client`` twice: a SyntaxError for
    ``compile()`` and every type checker (PR #604 review). The first one
    is what Oxyde binds at runtime, so the field's is dropped: passing
    ``client=`` to ``create()`` reaches the database client, and the field
    has to be set through ``client_id``."""
    lines = text.split("\n")
    out: list[str] = []
    seen: set[str] | None = None
    for line in lines:
        if seen is None and _DEF.match(line):
            seen = set()
        elif seen is not None:
            if line.strip().startswith(")"):
                seen = None
            else:
                m = _PARAM.match(line)
                if m:
                    if m.group(1) in seen and m.group(1) not in ("*", "self"):
                        continue
                    seen.add(m.group(1))
        out.append(line)
    return "\n".join(out)


def clean_stub(text: str) -> str:
    """``text`` with every ``Annotated[T, ...]`` replaced by ``T`` and no
    signature repeating a parameter."""
    return _drop_duplicate_params(_rewrite(text, _imports(text)))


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


def orphans(stubs: dict[Path, str]) -> list[Path]:
    """Checked-in stubs no model generates any more (a model deleted or
    renamed)."""
    models_dir = next(iter(stubs)).parent
    return sorted(set(models_dir.glob("*.pyi")) - set(stubs))


def main() -> None:
    stubs = generate()
    changed = 0
    for path, content in sorted(stubs.items()):
        if not path.exists() or path.read_text() != content:
            path.write_text(content)
            changed += 1
    stale = orphans(stubs)
    for path in stale:
        path.unlink()
    print(f"{len(stubs)} stub(s), {changed} rewritten, {len(stale)} removed")


if __name__ == "__main__":
    main()
