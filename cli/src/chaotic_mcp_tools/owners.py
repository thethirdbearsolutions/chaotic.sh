"""Who looks after a file: the one rule, for the CLI and both MCP servers
(CHT-2454).

An owner is a person or an agent with a part of a project: the paths they
build in, and the paths they review. The server keeps those as text, since
it has no checkout; whoever has the file names (a checkout, or a list
passed to a tool) matches them here.

* A path names a file, a folder and everything in it, or a pattern: ``*``
  is any run of characters within one name, ``**`` is any number of
  folders. It starts at the top of the repository.
* A file has one builder. When several claim it, the most specific path
  has it; two equally specific ones share it, which is said, not guessed.
* It can have any number of reviewers. Its builder is not also one.
* An owner who can no longer work in the project looks after nothing.
"""
from __future__ import annotations

import unicodedata
from collections.abc import Iterable, Sequence

from . import names

MAX_PATH = 300
MAX_PATHS = 200


def clean_path(path: str) -> str:
    """`path` as it is kept: no ``./`` or slash around it. ``.`` (or
    ``/``) is the whole repository, ``**``. ValueError says what is wrong
    with one that cannot name anything in a repository."""
    path = path.strip()
    if not path:
        raise ValueError("a path is empty")
    if len(path) > MAX_PATH:
        raise ValueError(f"a path is longer than {MAX_PATH} characters")
    if any(unicodedata.category(c) in ("Cc", "Cf", "Zl", "Zp") for c in path):
        raise ValueError("a path has a character that cannot be shown")
    parts = [p for p in path.split("/") if p not in ("", ".")]
    if ".." in parts:
        raise ValueError(f"{path} leaves the repository; give a path from its top")
    return "/".join(parts) or "**"


def _glob(pattern: Sequence[str], text: Sequence[str], star: str, same) -> bool:
    """Does `pattern` match all of `text`, `star` standing for any run?
    Greedy with one step back, so it never takes more than
    len(pattern) * len(text) comparisons."""
    p = t = 0
    last_star, resume = -1, 0
    while t < len(text):
        if p < len(pattern) and pattern[p] == star:
            last_star, resume = p, t
            p += 1
        elif p < len(pattern) and same(pattern[p], text[t]):
            p, t = p + 1, t + 1
        elif last_star >= 0:
            resume += 1
            p, t = last_star + 1, resume
        else:
            return False
    return all(rest == star for rest in pattern[p:])


def matches(pattern: str, path: str) -> bool:
    """Is `path` what `pattern` names, or inside it?"""
    parts = [*pattern.split("/"), "**"]
    return _glob(parts, path.split("/"), "**", lambda name, part: _glob(name, part, "*", str.__eq__))


def specificity(pattern: str) -> tuple[int, int, int]:
    """More of the path spelled out is more specific; then more folders
    deep; then fewer wildcards."""
    parts = pattern.split("/")
    return (
        sum(len(p.replace("*", "")) for p in parts),
        sum(p != "**" for p in parts),
        -pattern.count("*"),
    )


def _best(patterns: Iterable[str], path: str) -> tuple[int, int, int] | None:
    return max((specificity(p) for p in patterns if matches(p, path)), default=None)


def looks_after(owners: list[dict], path: str) -> tuple[list[dict], list[dict]]:
    """``(builders, reviewers)`` of `path`, from the project's `owners` as
    the server lists them. More than one builder: they claim it equally."""
    here = [o for o in owners if o["here"]]
    claims = [(best, o) for o in here if (best := _best(o["builds"], path)) is not None]
    top = max((best for best, _ in claims), default=None)
    builders = [o for best, o in claims if best == top]
    reviewers = [o for o in here if o not in builders and _best(o["reviews"], path) is not None]
    return builders, reviewers


def name_of(owner: dict) -> str:
    return (owner.get("user") or {}).get("name") or "Deleted user"


def _who(owner: dict) -> dict:
    return {"user_id": owner["user_id"], "name": name_of(owner), "asleep": owner["asleep"]}


def for_paths(owners: list[dict], paths: Iterable[str]) -> dict:
    """Who looks after these files:

    - `builds`, `reviews`: one row for each owner, ``{user_id, name,
      asleep, rule, paths}``, whoever has the most files first;
    - `shared`: files two builders claim equally, ``{path, names}``;
    - `nobody`: files with no builder. A reviewer may still see them.
    """
    building: dict[str, dict] = {}
    reviewing: dict[str, dict] = {}
    shared, nobody = [], []
    for path in dict.fromkeys(paths):
        builders, reviewers = looks_after(owners, path)
        for rows, found in ((building, builders), (reviewing, reviewers)):
            for owner in found:
                row = rows.setdefault(owner["user_id"], {**_who(owner), "rule": owner["rule"], "paths": []})
                row["paths"].append(path)
        if not builders:
            nobody.append(path)
        elif len(builders) > 1:
            shared.append({"path": path, "names": [name_of(o) for o in builders]})

    def most_first(rows):
        return sorted(rows.values(), key=lambda r: (-len(r["paths"]), r["name"]))

    return {"builds": most_first(building), "reviews": most_first(reviewing), "shared": shared, "nobody": nobody}


def overlaps(owners: list[dict]) -> list[dict]:
    """Where one builder's path is inside another's, ``{path, name,
    inside, inside_name, shared}``: `name` has it, unless `shared` (both
    named the same path). Read from the paths alone, so two patterns that
    only meet in some file are not found here; ``for_paths`` finds them."""
    claims = [(path, o) for o in owners if o["here"] for path in o["builds"]]
    found = []
    for i, (path, owner) in enumerate(claims):
        for j, (outer, other) in enumerate(claims):
            if owner is other or not matches(outer, path):
                continue
            shared = specificity(outer) == specificity(path)
            if shared and (j < i and matches(path, outer)):
                continue  # said already, the other way round
            found.append({
                "path": path, "name": name_of(owner), "inside": outer, "inside_name": name_of(other), "shared": shared,
            })
    return found


def folders(some: Iterable[str], every: Iterable[str]) -> list[str]:
    """`some` of `every` file, with a folder (``docs/``) standing for its
    files where all of them are in `some`."""
    def under(paths):
        counts: dict[str, int] = {}
        for path in paths:
            parts = path.split("/")
            for depth in range(1, len(parts)):
                folder = "/".join(parts[:depth]) + "/"
                counts[folder] = counts.get(folder, 0) + 1
        return counts

    some = list(some)
    have, total = under(some), under(every)
    out: dict[str, None] = {}
    for path in some:
        parts = path.split("/")
        ups = ("/".join(parts[:d]) + "/" for d in range(1, len(parts)))
        out[next((f for f in ups if have[f] == total.get(f)), path)] = None
    return list(out)


def find_owner(owners: list[dict], who: str) -> dict | None:
    """The owner `who` names, by the rule for every name (``names.find``).
    None when nobody or, for the caller to refuse with its own message,
    more than one is meant."""
    hits = names.find(
        (names.Teammate(id=o["user_id"], name=name_of(o), active=o["here"]) for o in owners), who)
    return next(o for o in owners if o["user_id"] == hits[0].id) if len(hits) == 1 else None
