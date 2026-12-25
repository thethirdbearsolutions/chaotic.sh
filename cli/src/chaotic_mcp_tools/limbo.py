"""Who may answer a sprint's ritual, in words: one text for the server, the
CLI and both MCP servers (CHT-2630).

A ritual stores its mode as `auto`, `review` or `gate`, and commands and
APIs take those names. Read cold, `auto` sounds automated and limbo like
waiting for a person, so whatever reports a limbo says who can answer.
"""
from __future__ import annotations

import unicodedata

# mode: (what a list shows, the whole sentence)
_WHO = {
    "auto": ("anyone", "anyone on the team can answer, agent or person"),
    "review": ("reviewed", "anyone on the team can answer, agent or person, and then a person approves: a team admin"),
    "gate": ("person", "only a person can answer: a team admin"),
}

ONE_ANSWER = "Each ritual needs one answer, for the whole team."

_QUOTED = 200
_LISTED = 10


def who_label(mode: str | None) -> str:
    """One word for a list; a mode this version does not know, as it is."""
    return _WHO[mode][0] if mode in _WHO else str(mode or "")


def who_may_answer(mode: str | None) -> str:
    return _WHO[mode][1] if mode in _WHO else str(mode or "")


def what_it_waits_for(ritual: dict) -> str:
    """What a pending sprint ritual still needs, and from whom."""
    mode = ritual.get("approval_mode")
    if ritual.get("attestation"):
        # Answered before the ritual became a gate: approving is refused.
        return f"answered; a team admin {'completes' if mode == 'gate' else 'approves'} it next"
    claim = ritual.get("claim")
    if claim:
        return f"{one_line((claim.get('user') or {}).get('name')) or 'somebody'} is answering it"
    return who_may_answer(mode)


def one_line(text) -> str:
    """Someone else's words on one line, with nothing a terminal would obey."""
    return "".join(c for c in " ".join(str(text or "").split()) if unicodedata.category(c) != "Cc")


def owed(rituals: list[dict]) -> list[str]:
    """A line for each pending sprint ritual: its name, what it waits for,
    and how its prompt begins, in the project's own words."""
    lines = []
    for r in rituals[:_LISTED]:
        lines.append(f"  {r.get('name', 'unknown')}: {what_it_waits_for(r)}")
        asks = one_line(r.get("prompt"))
        if asks and not r.get("attestation"):
            lines.append(f"    \"{asks[:_QUOTED]}{'…' if len(asks) > _QUOTED else ''}\"")
    if len(rituals) > _LISTED:
        lines.append(f"  and {len(rituals) - _LISTED} more")
    return lines
