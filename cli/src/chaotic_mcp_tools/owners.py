"""Who looks after a file: the one rule, for the CLI and both MCP servers
(CHT-2454).

An owner is a person or an agent with a part of a project: the paths they
build in, and the paths they review. The server keeps those as text, since
it has no checkout; whoever has the file names (a checkout, or a list
passed to a tool) matches them here.

* A path names a file, a folder and everything in it, or a pattern: ``*``
  is any run of characters within one name, ``**`` is any number of
  folders. It starts at the top of the repository.
* A file has one builder. When several claim it, the path that spells out
  more names has it (``specificity``); two that spell out as much share
  it, which is said, not guessed.
* It can have any number of reviewers. Its builder is not also one.
* An owner who is not here (left, deactivated, or a session identity
  nobody has used for a week) looks after nothing.
"""
from __future__ import annotations

import re
import unicodedata
from collections import Counter
from collections.abc import Iterable, Iterator
from typing import Annotated

from pydantic import Field

from . import names

MAX_PATH = 300
MAX_PATHS = 100
#: Stars in one path. With the two limits above, what keeps matching quick.
MAX_STARS = 10
#: What one question may ask about.
MAX_FILES = 5000
#: Folders deep that a long list is still shortened to.
MAX_FOLDERS = 20
#: How much comparing a server does for one answer: seconds. An ordinary
#: change of 5,000 files takes a small part of it.
MAX_STEPS = 5_000_000
FileName = Annotated[str, Field(max_length=1000)]


def clean_path(path: str) -> str:
    """`path` as it is kept, so that two ways to write the same files are
    one: no ``./`` or slash around it, and a folder without the ``/*`` or
    ``/**`` that everything in it goes without saying. ``.`` (or ``/``) is
    the whole repository, ``**``. ValueError says what is wrong with one
    that cannot name anything in a repository."""
    path = path.strip()
    if not path:
        raise ValueError("a path is empty")
    if len(path) > MAX_PATH:
        raise ValueError(f"a path is longer than {MAX_PATH} characters")
    if any(unicodedata.category(c) in ("Cc", "Cf", "Zl", "Zp") for c in path):
        raise ValueError("a path has a character that cannot be shown")
    given = [p for p in path.split("/") if p not in ("", ".")]
    if ".." in given:
        raise ValueError(f"{path} leaves the repository; give a path from its top")
    parts: list[str] = []
    for part in given:
        part = "**" if len(part) > 1 and not part.strip("*") else re.sub(r"\*+", "*", part)
        if not (part == "**" and parts[-1:] == ["**"]):
            parts.append(part)
    # `a/**` is `a`. So is `a/*`, unless `a` is itself a pattern: `a*/*` has
    # no file `ab`, which `a*` has.
    while parts and (parts[-1] == "**" or (parts[-1] == "*" and (len(parts) == 1 or parts[-2] == "**" or "*" not in parts[-2]))):
        parts.pop()
    if sum(p.count("*") for p in parts) > MAX_STARS:
        raise ValueError(f"a path has more than {MAX_STARS} stars")
    return "/".join(parts) or "**"


#: A path inside double quotes, as git prints one with a character outside ASCII.
_QUOTED = re.compile(r'"((?:[^"\\]|\\.)*)"')
_ESCAPED = re.compile(rb"\\([0-7]{3}|.)", re.DOTALL)
_LETTERS = {b"a": b"\a", b"b": b"\b", b"t": b"\t", b"n": b"\n", b"v": b"\v", b"f": b"\f", b"r": b"\r"}


def plain(path: str) -> str:
    """A file name with nothing in it that a reader cannot see: it is shown
    to other people, and a line break in one would look like a second file.
    Half of a character (a name that is not UTF-8) cannot be sent at all."""
    return "".join("\ufffd" if unicodedata.category(c) in ("Cc", "Cf", "Cs", "Zl", "Zp") else c for c in path)


def named_file(path: str) -> str:
    """A file name as people and git write it, from the top of the
    repository: ``"docs/caf\\303\\251.md"`` is ``docs/café.md``."""
    path = path.strip()
    if quoted := _QUOTED.fullmatch(path):
        path = _ESCAPED.sub(
            lambda m: bytes([int(m[1], 8) & 255]) if len(m[1]) == 3 else _LETTERS.get(m[1], m[1]),
            quoted[1].encode("utf-8", "surrogateescape"),
        ).decode("utf-8", "replace")
    return plain("/".join(p for p in path.split("/") if p not in ("", ".")))


def file_names(given: Iterable[str]) -> list[str]:
    """Each file ``given`` names, once."""
    return [f for f in dict.fromkeys(map(named_file, given)) if f]


class TooMuch(ValueError):
    """Comparing these files with these paths would take too long."""

    def __init__(self):
        super().__init__(
            "Comparing that many files with this project's owners takes too long.")


class _Steps:
    """The comparisons one answer has taken, and may take."""

    def __init__(self, at_most: int | None = None):
        self.taken, self.at_most = 0, at_most

    def take(self, n: int) -> None:
        self.taken += n
        if self.at_most is not None and self.taken > self.at_most:
            raise TooMuch


def _name_matches(pattern: str, name: str) -> bool:
    """One name against one, ``*`` standing for any run of characters."""
    first, *rest = pattern.split("*")
    if not rest:
        return pattern == name
    last = rest.pop()
    if len(name) < len(first) + len(last) or not (name.startswith(first) and name.endswith(last)):
        return False
    at, end = len(first), len(name) - len(last)
    for piece in rest:
        at = name.find(piece, at, end)
        if at < 0:
            return False
        at += len(piece)
    return True


def _rest_matches(pattern: tuple[str, ...], names: list[str], steps: _Steps | None = None) -> bool:
    """`pattern`, or a folder it names, against `names`. ``**`` is any run
    of names; greedy with one step back, so no more than
    len(pattern) * len(names) comparisons."""
    pattern = (*pattern, "**")
    p = t = 0
    last_star, resume = -1, 0
    while t < len(names):
        if steps:
            steps.take(1)
        if p < len(pattern) and pattern[p] == "**":
            if p == len(pattern) - 1:
                return True
            last_star, resume = p, t
            p += 1
        elif p < len(pattern) and _name_matches(pattern[p], names[t]):
            p, t = p + 1, t + 1
        elif last_star >= 0:
            resume += 1
            p, t = last_star + 1, resume
        else:
            return False
    return all(rest == "**" for rest in pattern[p:])


def matches(pattern: str, path: str) -> bool:
    """Is `path` what `pattern` names, or inside it?"""
    return _rest_matches(tuple(pattern.split("/")), path.split("/"))


def specificity(pattern: str) -> tuple[int, int, int, int]:
    """Which of two paths has a file both claim: the one that spells out
    more names (``src/app`` before ``src``, and before ``**/*_test.py``),
    then the one with more names at all (``src/push_*`` before ``src``),
    then the one with more of its part-spelled names spelled, then the one
    with fewer stars. How long a whole name is never matters."""
    parts = [p for p in pattern.split("/") if p != "**"]
    return (
        sum("*" not in p for p in parts),
        len(parts),
        sum(len(p) - p.count("*") for p in parts if "*" in p),
        -pattern.count("*"),
    )


class _Claims:
    """Every path of some owners, found by the folders above a file rather
    than tried one by one: a path is kept under the names it begins with,
    up to the first star."""

    def __init__(self, owners: list[dict], what: str, steps: _Steps | None = None):
        self._steps = steps
        self._under: dict[tuple[str, ...], list] = {}
        for owner in owners:
            for path in owner.get(what) or () if owner["here"] else ():
                parts = path.split("/")
                plain = next((i for i, p in enumerate(parts) if "*" in p), len(parts))
                claim = (tuple(parts[plain:]), specificity(path), path, owner)
                self._under.setdefault(tuple(parts[:plain]), []).append(claim)
        self._deepest = max(map(len, self._under), default=0)

    def on(self, path: str) -> Iterator[tuple[tuple, str, dict]]:
        """``(specificity, path, owner)`` for each claim on `path`."""
        names = path.split("/")
        for depth in range(min(len(names), self._deepest) + 1):
            for rest, how, claimed, owner in self._under.get(tuple(names[:depth]), ()):
                if not rest or _rest_matches(rest, names[depth:], self._steps):
                    yield how, claimed, owner


def name_of(owner: dict) -> str:
    return (owner.get("user") or {}).get("name") or "Deleted user"


#: An owner's lists of paths.
LISTS = ("builds", "reviews", "always_review")


def dropped(before: dict | None, after: dict) -> dict[str, list[str]]:
    """The paths ``after`` no longer has, by list. A list is replaced
    whole, so one left out by mistake is gone without a word (CHT-2749)."""
    gone = {what: [p for p in (before or {}).get(what) or () if p not in (after.get(what) or ())] for what in LISTS}
    return {what: paths for what, paths in gone.items() if paths}


def _who(owner: dict) -> dict:
    return {"user_id": owner["user_id"], "name": name_of(owner), "asleep": owner["asleep"]}


def _in_order(owners: list[dict], ids: set[str]) -> list[dict]:
    return [o for o in owners if o["user_id"] in ids] if ids else []


def for_paths(owners: list[dict], paths: Iterable[str], at_most_steps: int | None = None) -> dict:
    """Who looks after these files:

    - `builds`, `reviews`: one row for each owner, ``{user_id, name,
      asleep, rule, paths}``, whoever has the most files first;
    - `always_review`: the same, for files whose changes always need that
      owner's review, whoever builds them;
    - `shared`: files two builders claim equally, ``{path, names}``;
    - `nobody`: files with no builder. A reviewer may still see them.

    Raises ``TooMuch`` past `at_most_steps`, which a server sets.
    """
    steps = _Steps(at_most_steps)
    builds, reviews, always = (_Claims(owners, what, steps) for what in ("builds", "reviews", "always_review"))
    building: dict[str, dict] = {}
    reviewing: dict[str, dict] = {}
    insisting: dict[str, dict] = {}
    shared, nobody = [], []
    for path in dict.fromkeys(paths):
        claims = list(builds.on(path))
        top = max((how for how, _, _ in claims), default=None)
        builders = _in_order(owners, {o["user_id"] for how, _, o in claims if how == top})
        reviewers = _in_order(owners, {o["user_id"] for _, _, o in reviews.on(path)} - {o["user_id"] for o in builders})
        insisters = _in_order(owners, {o["user_id"] for _, _, o in always.on(path)})
        for rows, found in ((building, builders), (reviewing, reviewers), (insisting, insisters)):
            for owner in found:
                row = rows.setdefault(owner["user_id"], {**_who(owner), "rule": owner["rule"], "paths": []})
                row["paths"].append(path)
        if not builders:
            nobody.append(path)
        elif len(builders) > 1:
            shared.append({"path": path, "names": [name_of(o) for o in builders]})

    def most_first(rows):
        return sorted(rows.values(), key=lambda r: (-len(r["paths"]), r["name"]))

    return {
        "builds": most_first(building), "reviews": most_first(reviewing), "always_review": most_first(insisting),
        "shared": shared, "nobody": nobody,
    }


def overlaps(owners: list[dict]) -> list[dict]:
    """Where two builders' paths meet, ``{path, name, user_id, inside,
    inside_name, inside_user_id, shared}``: `name` has `path`, unless
    `shared`, when both spelled out as much. Read from the paths alone, so
    two patterns that only meet in some file are not found here;
    ``for_paths`` finds them."""
    claims = _Claims(owners, "builds")
    found: dict[tuple, dict] = {}
    for owner in owners:
        for path in owner["builds"] if owner["here"] else ():
            mine = (specificity(path), path, owner)
            for theirs in claims.on(path):
                if theirs[2]["user_id"] == owner["user_id"]:
                    continue
                (how, has, who), (less, inside, other) = (theirs, mine) if theirs[0] > mine[0] else (mine, theirs)
                pair = frozenset(((has, who["user_id"]), (inside, other["user_id"])))
                found.setdefault(pair, {
                    "path": has, "name": name_of(who), "user_id": who["user_id"],
                    "inside": inside, "inside_name": name_of(other), "inside_user_id": other["user_id"],
                    "shared": how == less,
                })
    return list(found.values())


def _ups(path: str) -> list[str]:
    """The folders a file is in, from the top: ``a/``, ``a/b/``."""
    ups, end = [], path.find("/")
    while end != -1 and len(ups) < MAX_FOLDERS:
        ups.append(path[:end + 1])
        end = path.find("/", end + 1)
    return ups


def folder_counts(paths: Iterable[str]) -> Counter:
    """How many of `paths` are in each folder."""
    return Counter(up for path in dict.fromkeys(paths) for up in _ups(path))


def folders(some: Iterable[str], total: Counter) -> list[str]:
    """`some` files, with a folder (``docs/``) standing for its files where
    all of them are in `some`. `total`: ``folder_counts`` of every file."""
    some = list(some)
    have = folder_counts(some)
    return list(dict.fromkeys(next((f for f in _ups(path) if have[f] == total[f]), path) for path in some))


def shortened(found: dict, every: list[str], at_most: int = 50) -> dict:
    """``for_paths``'s answer about `every` file, for a reader who pays for
    each line: `files` counts what is in each list, and a list longer than
    `at_most` says ``docs/`` for every file there, and stops at `at_most`."""
    total = folder_counts(every)

    def short(paths):
        return paths if len(paths) <= at_most else folders(paths, total)[:at_most]

    def rows(kind):
        return [{**row, "files": len(row["paths"]), "paths": short(row["paths"])} for row in found[kind]]

    return {
        **{kind: rows(kind) for kind in ("owners", "builds", "reviews", "always_review") if kind in found},
        "shared": found["shared"][:at_most], "shared_files": len(found["shared"]),
        "nobody": short(found["nobody"]), "nobody_files": len(found["nobody"]),
    }


def find_owner(owners: list[dict], who: str) -> dict | None:
    """The owner `who` names, by the rule for every name (``names.find``).
    None when nobody or, for the caller to refuse with its own message,
    more than one is meant."""
    hits = names.find(
        (names.Teammate(id=o["user_id"], name=name_of(o), active=o["here"]) for o in owners), who)
    return next(o for o in owners if o["user_id"] == hits[0].id) if len(hits) == 1 else None


#: What may be a file or a folder in a ticket's text.
_WORD = re.compile(r"[^\s`'\"()<>\[\]{},;|]+")
_HOST = re.compile(r"[^/.]+(\.[^/.]+)*\.(com|org|net|io|dev|sh|app|ai)/")
#: How much of a ticket's text is looked at for them.
_TEXT_READ = 100_000


def named_in(text: str | None) -> list[str]:
    """The files and folders a ticket's text names: words with a slash that
    end in a slash or an extension, such as ``src/inbox/`` or
    ``src/a.py:12``. "and/or" is not one, nor a web address."""
    found = []
    for word in _WORD.findall((text or "")[:_TEXT_READ]):
        if "://" in word:
            continue
        # A line number or an anchor goes: what a file is called ends there.
        word = word.partition(":")[0].partition("#")[0].rstrip(".!?*_").lstrip("*_")
        if "/" not in word or len(word) > MAX_PATH or word.startswith(("/", "~", "@")) or _HOST.match(word):
            continue
        if word.endswith("/") or re.search(r"[^/]\.[A-Za-z][A-Za-z0-9]{0,9}$", word):
            try:
                found.append(clean_path(word))
            except ValueError:
                continue
    return list(dict.fromkeys(found))[:MAX_PATHS]


def suggest(owners: list[dict], *texts: str | None) -> dict | None:
    """Whose part a ticket looks like, by the paths it names (CHT-2457):
    ``{owners: [{user_id, name, paths}], nobody}``, whoever has the most
    of them first. None when it names no path, or nobody has a part."""
    paths = named_in("\n".join(t for t in texts if t))
    if not paths or not owners:
        return None
    try:
        found = for_paths(owners, paths, MAX_STEPS // 10)
    except TooMuch:  # A suggestion is not worth a wait.
        return None
    # A folder that nobody has whole, but somebody has part of, is not nobody's.
    parts = [p for o in owners if o["here"] for p in o["builds"]]
    nobody = [path for path in found["nobody"] if not any(p.startswith(f"{path}/") for p in parts)]
    if not found["builds"] and not nobody:
        return None
    return {"owners": [{k: r[k] for k in ("user_id", "name", "paths")} for r in found["builds"]], "nobody": nobody}


def means_nobody(who: str) -> bool:
    """`nobody`, or the word that `assignee` takes for it."""
    return who.strip().casefold() in ("nobody", "unassigned")


def owner_named(owners: list[dict], who: str, my_id: str | None = None) -> dict:
    """The owner to give a ticket to. ValueError says why there is none."""
    owners = [o for o in owners if o["here"]]
    if who.strip().casefold() == "me":
        found = next((o for o in owners if o["user_id"] == my_id), None)
    else:
        found = find_owner(owners, who)
    if found is None:
        listed = ", ".join(sorted(name_of(o) for o in owners)) or "nobody yet"
        raise ValueError(
            f"No single owner here is called '{who}'. Owners in this project: {listed}. "
            "Someone becomes one by saying what they look after: `chaotic owner set`, or the tool `owner_set`.")
    return found
