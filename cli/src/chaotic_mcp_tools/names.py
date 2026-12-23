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

from collections.abc import Callable, Collection, Iterable
from dataclasses import dataclass
from datetime import datetime, timezone

# Shorter than this, a word is not taken for the start of an id.
MIN_ID_PREFIX = 4
SHOWN_ID_LEN = 8
# How many teammates one refusal lists.
MAX_LISTED = 6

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

    An exact id first. Then an email, a name or an @handle (with or
    without its @), among those `prefer` accepts and, only if that finds
    nobody, among everyone. Last, the start of an id.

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
    pools = [everyone] if prefer is None else [[t for t in everyone if prefer(t)], everyone]
    for pool in pools:
        if named := _named(pool, value, claimants):
            return named
    if len(value) < min_id_prefix:
        return []
    return [t for t in everyone if t.id.startswith(value.lower())]


def _named(pool: list[Teammate], value: str, claimants) -> list[Teammate]:
    is_handle = value.startswith("@")
    if "@" in value and not is_handle:
        matches = [t for t in pool if t.email and _fold_email(t.email) == _fold_email(value)]
        # Any case, but an exact spelling wins over a folded one.
        if found := [t for t in matches if t.email == value] or matches:
            return found
    token = value.removeprefix("@")

    def by_name() -> list[Teammate]:
        folded = fold_name(token)
        return [t for t in pool if folded and fold_name(t.name) == folded]

    def by_handle() -> list[Teammate]:
        if claimants is not None:
            ids = claimants(token)
            return [t for t in pool if t.id in ids]
        return [t for t in pool if t.handle and t.handle.casefold() == token.casefold()]

    return by_handle() or by_name() if is_handle else by_name() or by_handle()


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


def ambiguous_message(who: str, matches: list[Teammate], teammates: Iterable[Teammate]) -> str:
    """Why `who` was refused: whom it fits, those here first."""
    everyone = list(teammates)
    listed = sorted(matches, key=lambda t: not t.here)[:MAX_LISTED]
    more = f"; and {len(matches) - len(listed)} more" if len(matches) > len(listed) else ""
    return (
        f"Ambiguous: '{who}' matches more than one teammate: "
        + "; ".join(describe(t, everyone) for t in listed)
        + more + ". Pass one of those ids."
    )
