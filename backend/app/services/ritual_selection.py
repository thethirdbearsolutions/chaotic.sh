"""Ritual group selection, as a pure function (CHT-1408).

Which rituals a group offers for a given sprint or ticket is the
subsystem's core invariant: every listing, validation and attestation
must compute the SAME selection from the same inputs while the sprint or
ticket is open, or the UI offers one ritual and the gate demands another.
So the computation lives here with no I/O at all: `select` takes the
rituals, the groups they belong to and a seed, and returns what is chosen
plus what a rotation would record. The callers (sprint_rotation for a sprint, RitualService
for a ticket) load the groups once and write the round-robin advances only
when the sprint rotates or the ticket moves (CHT-1280, CHT-1405).

Semantics, per group `selection_mode`:

* RANDOM_ONE  -- one ritual, weighted by `weight`, drawn from
  `random.Random(seed)` so the same seed (sprint id, issue id) always
  picks the same sibling.
* PERCENTAGE  -- each ritual independently, with probability
  `percentage`/100 from `random.Random(f"{seed}:{ritual.id}")`.
* ROUND_ROBIN -- the sibling after `group.last_selected_ritual_id` in
  `created_at` order (the first when the pointer is unset). When a
  member leaves a group (deleted, regrouped, deactivated) the service
  moves the pointer to the member before it with `pointer_after_removal`,
  so the rotation continues from where it was instead of restarting
  (CHT-1405); a pointer that still names a ritual no longer in the group
  (a hand edit) restarts at the first.

Ungrouped rituals are passed through as given (the callers list a
project's active rituals to begin with). A ritual whose group row is gone
is treated as ungrouped. Inactive grouped rituals are never chosen, and a
group with no active member offers nothing.

Callers must hand `select` the same rituals for the same seed: the
service's listings filter by trigger and (for ticket rituals) by
conditions before selecting, and the attest-time validation builds the
identical input and calls `select` too, so it can only ever accept what
the listing offered.
"""
from __future__ import annotations

import random
from dataclasses import dataclass, field

from app.enums import ApprovalMode, SelectionMode


@dataclass
class Selection:
    """What a selection produced.

    `chosen` is the offered rituals, ungrouped ones first, then one
    group at a time in first-seen order. `round_robin_advances` maps a
    ROUND_ROBIN group id to the ritual id its pointer should move to if
    this selection is the one a rotation lands on; empty when the
    pointer already names the chosen sibling.
    """

    chosen: list = field(default_factory=list)
    round_robin_advances: dict = field(default_factory=dict)


def select_random_one(rituals: list, seed: str | None = None):
    """One ritual, weighted by `weight`; None when nothing has weight."""
    if not rituals:
        return None
    weights = [r.weight for r in rituals]
    if sum(weights) <= 0:
        return None
    rng = random.Random(seed) if seed else random
    return rng.choices(rituals, weights=weights, k=1)[0]


def select_round_robin(group, rituals: list):
    """The sibling after the group's pointer, in `created_at` order. Pure:
    reads `group.last_selected_ritual_id`, never writes it."""
    if not rituals:
        return None
    # `id` breaks created_at ties so the order does not depend on the
    # order the caller happened to load the siblings in.
    ordered = sorted(rituals, key=lambda r: (r.created_at, r.id))
    index = 0
    if group.last_selected_ritual_id:
        for i, r in enumerate(ordered):
            if r.id == group.last_selected_ritual_id:
                index = (i + 1) % len(ordered)
                break
    return ordered[index]


def select_by_percentage(rituals: list, seed: str | None = None) -> list:
    """Each ritual independently, with probability `percentage`/100."""
    chosen = []
    for ritual in rituals:
        if ritual.percentage is None or ritual.percentage <= 0:
            continue
        rng = random.Random(f"{seed}:{ritual.id}") if seed else random
        if rng.random() * 100 < ritual.percentage:
            chosen.append(ritual)
    return chosen


def select(rituals: list, groups: dict, seed: str | None = None) -> Selection:
    """Apply every group's selection mode. `groups` maps group id to the
    group row for every `group_id` the rituals carry; a missing entry
    means the group was deleted and its members count as ungrouped."""
    if not rituals:
        return Selection()

    chosen = [r for r in rituals if r.group_id is None]
    by_group: dict[str, list] = {}
    for ritual in rituals:
        if ritual.group_id is not None:
            by_group.setdefault(ritual.group_id, []).append(ritual)

    advances: dict[str, str] = {}
    for group_id, members in by_group.items():
        group = groups.get(group_id)
        if group is None:
            chosen.extend(members)
            continue
        active = [r for r in members if r.is_active]
        if not active:
            continue
        if group.selection_mode == SelectionMode.RANDOM_ONE:
            picked = select_random_one(active, seed=seed)
            if picked is not None:
                chosen.append(picked)
        elif group.selection_mode == SelectionMode.ROUND_ROBIN:
            picked = select_round_robin(group, active)
            if picked is not None:
                chosen.append(picked)
                if group.last_selected_ritual_id != picked.id:
                    advances[group.id] = picked.id
        elif group.selection_mode == SelectionMode.PERCENTAGE:
            chosen.extend(select_by_percentage(active, seed=seed))
    return Selection(chosen=chosen, round_robin_advances=advances)


def _order_key(ritual):
    return (ritual.created_at, ritual.id)


def pointer_after_removal(siblings: list, removed) -> str | None:
    """Where a ROUND_ROBIN pointer that names `removed` should point once
    `removed` leaves the group: the member just before it in rotation
    order, so the next selection is the one that would have followed
    `removed`. None when nothing precedes it (the next selection is then
    the first remaining member, which is also what followed it)."""
    before = [s for s in siblings if s.id != removed.id and _order_key(s) < _order_key(removed)]
    if not before:
        return None
    return max(before, key=_order_key).id


def is_pending(ritual, attestation) -> bool:
    """Whether a ritual still waits, given its attestation (or None): on the
    attestation itself or, unless its mode is AUTO, on an approval."""
    if attestation is None:
        return True
    return ritual.approval_mode != ApprovalMode.AUTO and attestation.approved_at is None
