"""Who may answer a sprint's ritual, in words: one text for the server, the
CLI and both MCP servers (CHT-2630).

A ritual stores its mode as `auto`, `review` or `gate`, and commands and
APIs take those names. Read cold, `auto` sounds automated and limbo like
waiting for a person, so whatever reports a limbo says who can answer.
"""
from __future__ import annotations

# mode: (what a list shows, the whole sentence)
_WHO = {
    "auto": ("anyone", "anyone on the team can answer, agent or person"),
    "review": ("reviewed", "anyone on the team can answer, agent or person, and then a person approves"),
    "gate": ("person", "only a person can answer: a team admin"),
}

ONE_ANSWER = "Each ritual needs one answer, for the whole team."

_QUOTED = 200


def who_label(mode: str | None) -> str:
    """One word for a list; a mode this version does not know, as it is."""
    return _WHO[mode][0] if mode in _WHO else str(mode or "")


def who_may_answer(mode: str | None) -> str:
    return _WHO[mode][1] if mode in _WHO else str(mode or "")


def what_it_waits_for(ritual: dict) -> str:
    """What a pending sprint ritual still needs, and from whom."""
    if ritual.get("attestation"):
        return "answered; a person approves it next"
    return who_may_answer(ritual.get("approval_mode"))


def owed(rituals: list[dict]) -> list[str]:
    """A line for each pending sprint ritual: its name, what it waits for,
    and how its prompt begins, in the project's own words."""
    lines = []
    for r in rituals:
        lines.append(f"  {r.get('name', 'unknown')}: {what_it_waits_for(r)}")
        asks = " ".join((r.get("prompt") or "").split())
        if asks and not r.get("attestation"):
            lines.append(f"    \"{asks[:_QUOTED]}{'…' if len(asks) > _QUOTED else ''}\"")
    return lines
