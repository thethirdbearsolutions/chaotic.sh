"""Whom a name means: one rule, wherever a name is accepted (CHT-2408).

The CLI, both MCP servers and the ``where`` language all look a teammate
up here, and @mentions (``app.services.mention_handles``) follow the same
rule: **a name means whoever is here now.** Names get used again: a crew
names its sessions by role, and each new "Search" session shares its name
with every one before it. So those who are *away* (a session identity
unused for 7 days, a deactivated account) count only when nobody here has
the name. A lasting owner is never away, only asleep.

An id always means its owner, here or away. A name that still fits
several teammates is refused, never guessed, by a message that says what
tells them apart.
"""
from __future__ import annotations

import re
import unicodedata
from collections import Counter
from collections.abc import Callable, Collection, Iterable
from dataclasses import dataclass
from datetime import datetime, timezone

# Shorter than this, a word is not taken for the start of an id.
MIN_ID_PREFIX = 4
SHOWN_ID_LEN = 8
# How many teammates one refusal lists.
MAX_LISTED = 6

# A word and the first 8 (or all 32) hex digits of an id, as
# app.services.mention_handles builds it. No name can claim one.
_ID_HANDLE = re.compile(r"@?[a-z0-9-]+\.([0-9a-f]{32}|[0-9a-f]{8})")

_ASCII_FOLD = str.maketrans("ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz")


@dataclass(frozen=True)
class Teammate:
    """What a lookup needs to know of one person or agent."""

    id: str
    name: str = ""
    email: str | None = None
    handle: str | None = None
    is_agent: bool = False
    owner: str | None = None
    active: bool = True
    idle: bool = False
    asleep: bool = False
    #: A session identity's last use: a datetime, or ISO text off the wire.
    last_used: datetime | str | None = None

    @property
    def here(self) -> bool:
        return self.active and not self.idle


def is_here(teammate: Teammate) -> bool:
    return teammate.here


def fold_name(name: str | None) -> str:
    """The form two names are compared in: any case, any run of spaces."""
    return " ".join((name or "").split()).casefold()


def folded_handle(name: str | None) -> str:
    """"José Example" as a handle: "jose-example", as the server's
    ``slugify`` makes it."""
    plain = unicodedata.normalize("NFKD", name or "").encode("ascii", "ignore").decode()
    return "-".join(re.findall(r"[a-z0-9]+", plain.lower()))


def _hex(teammate_id: str) -> str:
    return teammate_id.replace("-", "").lower()


def _fold_email(email: str | None) -> str:
    # ASCII letters only, as the server compares addresses (CHT-1804).
    return (email or "").strip().translate(_ASCII_FOLD)


def find(
    teammates: Iterable[Teammate],
    who: str,
    *,
    prefer: Callable[[Teammate], bool] | None = is_here,
    claimants: Callable[[str], Collection[str]] | None = None,
    min_id_prefix: int = MIN_ID_PREFIX,
) -> list[Teammate]:
    """The teammates `who` names: none, one, or several to refuse.

    An exact id, id handle (``search.01d00000``) or email first. Then an
    email in another case, a name or an @handle (with or without its @),
    among those `prefer` accepts and, only if that finds nobody, among
    everyone. Last, the start of an id.

    `prefer`: who counts first, those here by default. ``None`` counts
    everyone alike, for an action that cannot be undone.
    `claimants`: the ids an @handle names, where the caller can work that
    out (the server's ``MentionDirectory``); otherwise each teammate's
    own `handle` is compared.
    """
    everyone = list({t.id: t for t in teammates}.values())
    value = who.strip()
    if not value:
        return []
    if exact := [t for t in everyone if t.id == value]:
        return exact
    # These name one teammate wherever they are, so nobody here takes them:
    # an id handle, and an address spelled as it is stored.
    if handle := _ID_HANDLE.fullmatch(value.lower()):
        if owners := [t for t in everyone if _hex(t.id).startswith(handle[1])]:
            return owners
    if spelled := [t for t in everyone if t.email == value]:
        return spelled
    pools = [everyone] if prefer is None else [[t for t in everyone if prefer(t)], everyone]
    named = _named(pools, value, claimants)
    starts = [t for t in everyone if t.id.startswith(value.lower())] if len(value) >= min_id_prefix else []
    if named and len(value) >= SHOWN_ID_LEN:
        # A refusal tells people to pass the start of an id this long, so
        # a name that looks like one must not quietly take its place.
        return named + [t for t in starts if t not in named]
    return named or starts


def _named(pools: list[list[Teammate]], value: str, claimants) -> list[Teammate]:
    token = value.removeprefix("@")
    folded = fold_name(token)
    named_by = claimants(token) if claimants is not None else None

    def by_email(pool: list[Teammate]) -> list[Teammate]:
        return [t for t in pool if t.email and _fold_email(t.email) == _fold_email(value)]

    def by_name(pool: list[Teammate]) -> list[Teammate]:
        return [t for t in pool if folded and fold_name(t.name) == folded]

    def by_handle(pool: list[Teammate]) -> list[Teammate]:
        if named_by is not None:
            return [t for t in pool if t.id in named_by]
        return [t for t in pool if token and (t.handle or "").casefold() == token.casefold()]

    def by_folded_name(pool: list[Teammate]) -> list[Teammate]:
        # The whole name run together with hyphens, which `claimants`
        # accepts too (CHT-2486).
        if named_by is not None:
            return []
        return [t for t in pool if token and folded_handle(t.name) == token.casefold()]

    if value.startswith("@"):
        # Typed as a handle: whoever has that handle, here or away, before
        # anyone who is only called that.
        steps = [(by_handle, pool) for pool in pools] \
            + [(kind, pool) for pool in pools for kind in (by_folded_name, by_name)]
    else:
        kinds = [by_email, by_name, by_handle] if "@" in value else [by_name, by_handle, by_folded_name]
        steps = [(kind, pool) for pool in pools for kind in kinds]
    return next((found for kind, pool in steps if (found := kind(pool))), [])


def _when(value: datetime | str) -> str | None:
    if isinstance(value, str):
        try:
            value = datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            return None
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")


def _short_id(teammate: Teammate, everyone: list[Teammate]) -> str:
    """The start of its id that no other teammate's id shares."""
    others = [t.id for t in everyone if t.id != teammate.id]
    n = SHOWN_ID_LEN
    while n < len(teammate.id) and any(o.startswith(teammate.id[:n]) for o in others):
        n += 1
    return teammate.id[:n]


def describe(teammate: Teammate, everyone: list[Teammate]) -> str:
    """One teammate, with what tells it from its namesakes."""
    parts = [f"id {_short_id(teammate, everyone)}"]
    if teammate.handle:
        parts.append(f"@{teammate.handle}")
    parts.append("agent" if teammate.is_agent else "person")
    if teammate.is_agent and teammate.owner:
        parts.append(f"owner {teammate.owner}")
    if teammate.last_used and (when := _when(teammate.last_used)):
        parts.append(f"last used {when}")
    if not teammate.active:
        parts.append("deactivated")
    elif teammate.idle:
        parts.append("idle")
    elif teammate.asleep:
        parts.append("asleep")
    return f"{teammate.name or teammate.email or 'unnamed'} ({', '.join(parts)})"


# Neither spaces nor format characters, but as invisible: what emoji carry
# along, the Braille blank and the Hangul fillers.
_BLANK = frozenset([*map(chr, range(0xFE00, 0xFE10)), *"\u2800\u115f\u1160\u3164\uffa0"])


def _looks(name: str) -> str:
    """The form in which two names that look the same are equal, close to
    the server's ``normalize_name``: no invisible characters, no spaces."""
    plain = unicodedata.normalize("NFKC", name)
    return "".join(
        c for c in plain if not c.isspace() and unicodedata.category(c) not in ("Cc", "Cf") and c not in _BLANK
    ).casefold()


def told_apart(who: Iterable[tuple[str | None, str | None]]) -> dict[str, str]:
    """What to call each of `who`, (id, name) pairs shown together: the
    name, and where two of them look the same, also the @handle of
    that one (CHT-2697), as ``Wren @wren.1a2b3c4d``: a mention needs
    the space before it, so this can be pasted. A name with an @ in it gets
    one too, as it may imitate that. Whoever has no id or no name is left out."""
    names = {i: " ".join(name.split()) for i, name in who if i and name and name.strip()}
    shared = Counter(map(_looks, names.values()))
    starts = Counter(_hex(i)[:SHOWN_ID_LEN] for i in names)

    def handle(i: str) -> str:
        # The server reads the id in one, whatever the word before it.
        start = _hex(i)[:SHOWN_ID_LEN]
        word = folded_handle(names[i].split()[0]) or "agent"
        return f"{word}.{start if starts[start] == 1 else _hex(i)}"

    return {
        i: f"{name} @{handle(i)}" if shared[_looks(name)] > 1 or "@" in _looks(name) else name for i, name in names.items()
    }


def told_apart_in(room: dict, comments: Iterable[dict] = ()) -> dict[str, str]:
    """`told_apart` for a room: whoever is or was in it or is called to it,
    and whoever wrote `comments`."""
    return told_apart([
        *((p["user_id"], (p.get("user") or {}).get("name")) for p in room.get("people") or ()),
        *((c.get("author_id"), c.get("author_name")) for c in comments),
    ])


_AMBIGUOUS = "Ambiguous: "


def is_ambiguous(message: object) -> bool:
    """Was a name refused because it fits several, not because it fits nobody?"""
    return str(message).startswith(_AMBIGUOUS)


def ambiguous_message(who: str, matches: list[Teammate], teammates: Iterable[Teammate]) -> str:
    """Why `who` was refused: whom it fits, those here first."""
    everyone = list(teammates)
    listed = sorted(matches, key=lambda t: not t.here)[:MAX_LISTED]
    more = f"; and {len(matches) - len(listed)} more" if len(matches) > len(listed) else ""
    return (
        f"{_AMBIGUOUS}'{who}' matches more than one teammate: "
        + "; ".join(describe(t, everyone) for t in listed)
        + more + ". Pass one of those ids."
    )


def not_found_message(who: str) -> str:
    """A name nobody has. It says the same whoever does have it elsewhere."""
    return f"Assignee not found: '{who}'. Use a user/agent ID, name, @handle, email, or 'me'."
