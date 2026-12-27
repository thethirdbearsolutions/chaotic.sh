"""Access policies: a named RBAC matrix of actions and constraints (CHT-1435).

Spec: the Chaotic doc "Agent identities -- spec (2026-09)", §5.4. A
policy says, for each action, allow, allow under constraints, or deny.
Credentials, grants and identities will each carry one, and a request's
effective authority is the intersection of every policy in its chain:
an action is allowed only if every policy allows it, and the
constraints of all of them must hold. The most restrictive wins.

This module is the model and the evaluator only. Nothing calls it on a
request path yet: the action registry (CHT-1437), the field-to-action
mapping (CHT-1438, ``app.auth.field_actions``) and ``authorize()`` at every write (CHT-1439) do.

Rules
-----
A policy's ``rules`` is JSON of this shape::

    {"allow": {"*.read": {}, "issue.create": {"status_in": ["triage"]}},
     "deny": ["issue.delete"]}

* ``allow`` maps an action, or a pattern, to its constraints (``{}`` for
  none). A pattern's only wildcard is ``*``, any run of characters:
  ``*`` is every action, ``*.read`` every read, ``comment.*_own`` the two
  own-comment actions. Every key must name or match at least one action
  in ``ACTIONS``, so a typo is refused rather than silently granting
  nothing. A pattern covers the actions in ``ACTIONS`` when it is
  evaluated, so a new action is granted by every pattern it matches;
  the built-in matrix test fails until each new action's row is written,
  which is where that is decided.
* ``deny`` lists actions or patterns that are refused whatever ``allow``
  says. Anything not allowed is denied anyway; ``deny`` is for saying so
  explicitly, and for carving an exception out of a wide pattern.
* The constraints of every ``allow`` entry that matches an action, exact
  or pattern, are conjoined: a narrower entry can add constraints but
  never lift a wider one's (PR #603 review). Duplicate keys in the JSON
  are refused rather than letting the last one win.

Constraints
-----------
Each is checked against a ``PolicyContext`` the caller fills in. A
constraint whose context field the caller left as None fails: the
evaluator never guesses (fail closed).

* ``status_in``: the status the issue is created with, or moved to, is
  one of these (``IssueStatus`` values, e.g. ``"backlog"``, or
  ``"triage"``, the pre-backlog status the spec adds separately (§5.4,
  §13 Q2); until it exists, ``triage``'s ``issue.create`` cannot pass).
  Anything else is refused when the rules are read. The context may give
  the status as a member, its value or its stored name.
* ``own_only``: the actor authored the subject or holds its lease.
* ``labels_in``: every label being applied is one of these (names).
* ``projects_in``: the subject's project is one of these (project ids).

A constraint is refused, when the rules are read, on an action it can
never pass (``JUDGED``) and on a read, where nothing asks it: a rule that
reads as a limit must be one (CHT-2462). A pattern is held to this for
every action it matches that ``deny`` does not take away. The spec's
``max_per_hour`` is refused altogether until something counts.
"""
from __future__ import annotations

import json
import re
from dataclasses import dataclass
from fnmatch import fnmatchcase
from types import MappingProxyType
from typing import Any, Mapping

from app.enums import IssueStatus

# The action set: spec §5.4's initial set, one per kind of write plus
# the reads, and the actions CHT-1437 added so that every write the app
# serves can name what it does (``app.auth.access.writes``). Every write
# a request can reach declares actions from this tuple, and every
# non-read action here is declared by at least one write
# (tests/test_write_actions.py). A new action needs a row in
# tests/test_access_policy.py's MATRIX, which is where whether each
# built-in policy grants it is decided.
ACTIONS: tuple[str, ...] = (
    "issue.read",
    "issue.create",
    "issue.update_fields",
    "issue.update_status",
    "issue.close",
    "issue.delete",
    "issue.assign",
    "issue.lease",
    "issue.relate",
    "comment.create",
    "comment.edit_own",
    "comment.delete_own",
    "label.apply",
    "label.remove",
    "label.read",
    "doc.read",
    "doc.create",
    "doc.update",
    "doc.comment",
    "sprint.modify",
    "ritual.attest",
    "identity.update_profile",
    "identity.register",
    "project.create",
    "project.configure",
    # Added by CHT-1437. None is granted by read, triage or worker.
    "issue.move",
    "label.manage",
    "doc.delete",
    "attachment.create",
    "attachment.delete",
    "ritual.configure",
    "ritual.approve",
    "ritual.override",
    "project.delete",
    "team.create",
    "team.configure",
    "team.delete",
    "team.manage_members",
    "team.join",
    "template.manage",
    "agent.manage",
    "credential.manage",
    "account.signup",
    "account.manage",
    "session.create",
    "session.end",
    "client.register",
    "notification.configure",
    "inbox.update",
    "quota.report",
    "pace.set",
    "owner.set",
    "crew.set",
)

CONSTRAINTS: tuple[str, ...] = ("status_in", "own_only", "labels_in", "projects_in")

# The actions each constraint can be judged on: what ``authorize()`` is
# told about at the writes that perform them.
_ON_A_ROW = frozenset({
    "issue.update_fields", "issue.update_status", "issue.close", "issue.delete", "issue.assign", "issue.lease",
    "issue.relate", "issue.move", "comment.create", "comment.edit_own", "comment.delete_own", "label.apply",
    "label.remove", "doc.update", "doc.delete", "doc.comment", "attachment.create", "attachment.delete",
    "sprint.modify", "ritual.attest", "ritual.approve", "ritual.override",
})
JUDGED: dict[str, frozenset[str]] = {
    "status_in": frozenset({"issue.create", "issue.update_status", "issue.close"}),
    "own_only": _ON_A_ROW,
    "labels_in": frozenset({"label.apply", "label.remove"}),
    "projects_in": _ON_A_ROW | {
        "issue.create", "doc.create", "ritual.configure", "project.configure", "project.delete", "owner.set",
    },
}

# What ``status_in`` may name: every IssueStatus value, plus the triage
# status the spec plans (§5.4), so the built-in ``triage`` policy can be
# written now and starts working when the status lands.
STATUS_VALUES: frozenset[str] = frozenset(s.value for s in IssueStatus) | {"triage"}

# ``status_in`` on these is judged on the status the issue goes to, and
# which of the two is asked depends on it.
_CLOSING = frozenset({IssueStatus.DONE.value, IssueStatus.CANCELED.value})
_GOES_TO: dict[str, frozenset[str]] = {
    "issue.close": _CLOSING,
    "issue.update_status": STATUS_VALUES - _CLOSING,
}

# The built-in policies, as seeded by migration 0053 (team_id NULL).
# Migrations are frozen, so 0053 carries its own copy; a test pins the
# two together. Changing a built-in means a new migration that bumps its
# version, not an edit here alone.
BUILTIN_RULES: dict[str, dict[str, Any]] = {
    # Every read; nothing else.
    "read": {"allow": {"*.read": {}}},
    # Everything today's keys can do: the backfill for existing keys,
    # so adopting policies changes no one's behaviour.
    "write": {"allow": {"*": {}}},
    # Reads, comments and new issues that land in triage; labels. Never
    # moves, closes, deletes or assigns work.
    "triage": {
        "allow": {
            "*.read": {},
            "comment.create": {},
            "issue.create": {"status_in": ["triage"]},
            "label.apply": {},
        },
        "deny": [
            "issue.update_status",
            "issue.close",
            "issue.delete",
            "issue.assign",
            "sprint.modify",
            "ritual.attest",
        ],
    },
    # Picks up and completes its own work, and comments on it; deletes
    # nothing, plans nothing. The spec's table lists `comment.*_own` only,
    # which would let a worker edit its comments but never write one;
    # `comment.create` is added as the evident intent (CHT-1435 review).
    "worker": {
        "allow": {
            "*.read": {},
            "issue.create": {},
            "issue.lease": {},
            "issue.update_fields": {},
            "issue.update_status": {"own_only": True},
            "issue.close": {"own_only": True},
            "comment.create": {},
            "comment.*_own": {},
            "ritual.attest": {},
        },
        "deny": ["issue.delete", "sprint.modify"],
    },
}


class PolicyRuleError(ValueError):
    """A policy's rules are malformed: unknown key, action, pattern or
    constraint, or a constraint value of the wrong type."""


@dataclass(frozen=True)
class PolicyContext:
    """What the caller knows about the action being authorized. Leave a
    field None when it does not apply; a constraint that needs it then
    fails rather than passes."""

    project_id: str | None = None
    # The status the issue is being created with or moved to (a value,
    # e.g. "triage"; an IssueStatus member works too).
    status: Any = None
    # Labels being applied, by name.
    labels: frozenset[str] | None = None
    # The actor authored the subject, or holds its lease.
    is_own: bool | None = None

    def __post_init__(self):
        # A caller bug must not turn into an allow or a crash: a str of
        # labels would be read letter by letter.
        if self.labels is not None:
            if isinstance(self.labels, (str, bytes)) or not isinstance(self.labels, (set, frozenset, list, tuple)):
                raise TypeError("PolicyContext.labels must be a set of label names")
            object.__setattr__(self, "labels", frozenset(self.labels))
        if self.is_own is not None and not isinstance(self.is_own, bool):
            raise TypeError("PolicyContext.is_own must be a bool")


@dataclass(frozen=True)
class Decision:
    """The outcome of one check. Truthy when allowed. On a denial,
    ``policy`` names the policy that refused and ``constraint`` the
    failing constraint (None when the action itself is not allowed),
    which is what a ``403 policy_denied`` reports (spec §5.4)."""

    allowed: bool
    action: str
    policy: str | None = None
    constraint: str | None = None
    reason: str = ""

    def __bool__(self) -> bool:
        return self.allowed


def _status_value(status: Any) -> Any:
    """A member, its value or its stored name, as the value."""
    if isinstance(status, IssueStatus):
        return status.value
    if isinstance(status, str) and status in IssueStatus.__members__:
        return IssueStatus[status].value
    return status


def _check_constraint(name: str, value: Any, ctx: PolicyContext) -> str | None:
    """None if ``name`` holds in ``ctx``, else why not."""
    if name == "status_in":
        if ctx.status is None:
            return "the status is not known"
        if _status_value(ctx.status) not in value:
            return f"status {_status_value(ctx.status)!r} is not one of {sorted(value)}"
    elif name == "own_only":
        if ctx.is_own is None:
            return "whether the actor owns the subject is not known"
        if not ctx.is_own:
            return "the actor neither authored the subject nor holds its lease"
    elif name == "labels_in":
        if ctx.labels is None:
            return "the labels are not known"
        outside = sorted(set(ctx.labels) - set(value))
        if outside:
            return f"labels {outside} are not among {sorted(value)}"
    elif name == "projects_in":
        if ctx.project_id is None:
            return "the project is not known"
        if ctx.project_id not in value:
            # Not which: the caller may not be able to see it.
            return "the project is not one of the policy's projects"
    else:  # pragma: no cover -- Policy refuses unknown constraints when built
        return f"unknown constraint {name!r}"
    return None


def _validate_constraints(where: str, constraints: Any) -> dict[str, Any]:
    if not isinstance(constraints, Mapping):
        raise PolicyRuleError(f"{where}: constraints must be an object, got {type(constraints).__name__}")
    out: dict[str, Any] = {}
    for name, value in constraints.items():
        if name == "max_per_hour":
            raise PolicyRuleError(f"{where}: max_per_hour can't be used yet, because nothing counts actions")
        if name not in CONSTRAINTS:
            raise PolicyRuleError(f"{where}: unknown constraint {name!r} (known: {', '.join(CONSTRAINTS)})")
        if name in ("status_in", "labels_in", "projects_in"):
            if not isinstance(value, (list, tuple, set, frozenset)) or not all(isinstance(v, str) for v in value):
                raise PolicyRuleError(f"{where}: {name} must be a list of strings")
            if not value:
                raise PolicyRuleError(f"{where}: {name} is empty, so nothing could pass; deny the action instead")
            if name == "status_in":
                unknown = sorted(set(value) - STATUS_VALUES)
                if unknown:
                    raise PolicyRuleError(
                        f"{where}: status_in names unknown statuses {unknown} (known: {', '.join(sorted(STATUS_VALUES))})")
            out[name] = frozenset(value)
        else:  # own_only
            if value is not True:
                raise PolicyRuleError(f"{where}: own_only must be true (omit it to not constrain)")
            out[name] = True
    return out


# An action name, or a pattern whose only wildcard is `*`: fnmatch's `?`
# and `[...]` classes (`[!x]*` matches everything) are not part of the
# format (PR #603 review).
_PATTERN = re.compile(r"[a-z_.*]+")


def _validate_pattern(where: str, pattern: Any) -> str:
    if not isinstance(pattern, str) or not _PATTERN.fullmatch(pattern):
        raise PolicyRuleError(f"{where}: {pattern!r} is not an action or a `*` pattern")
    if not any(fnmatchcase(a, pattern) for a in ACTIONS):
        raise PolicyRuleError(f"{where}: {pattern!r} names no known action")
    return pattern


def _refuse_unjudgeable(where: str, pattern: str, constraints: Mapping[str, Any], deny: tuple[str, ...]) -> None:
    """Refuse a constraint on an action it could never pass, or on a read."""
    matched = [a for a in ACTIONS if fnmatchcase(a, pattern) and not any(fnmatchcase(a, d) for d in deny)]
    for name in constraints:
        reads = [a for a in matched if a.endswith(".read")]
        if reads:
            raise PolicyRuleError(
                f"{where}: {name} on {', '.join(reads)}: a read can't be limited this way; "
                f"put {name} on the writes it is for, by name")
        never = [a for a in matched if a not in JUDGED[name]]
        if never:
            raise PolicyRuleError(
                f"{where}: {name} on {', '.join(never)} could never pass, because nothing about that action "
                f"says whether it holds; {name} works on {', '.join(sorted(JUDGED[name]))}")
    for action in matched:
        reached = _GOES_TO.get(action, STATUS_VALUES)
        if "status_in" in constraints and not constraints["status_in"] & reached:
            raise PolicyRuleError(
                f"{where}: status_in on {action} could never pass with these statuses; "
                f"{action} is for {', '.join(sorted(reached))}")


def _no_duplicate_keys(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    seen: dict[str, Any] = {}
    for key, value in pairs:
        if key in seen:
            raise PolicyRuleError(f"duplicate key {key!r} in the rules")
        seen[key] = value
    return seen


@dataclass(frozen=True)
class Policy:
    """One parsed, validated policy. Build it with ``from_rules``."""

    name: str
    version: int
    allow: Mapping[str, Mapping[str, Any]]
    deny: tuple[str, ...] = ()

    def __post_init__(self):
        # Every way of building a Policy validates the same way, so one
        # built directly cannot carry what from_rules would refuse: an
        # unknown constraint, a str where a list belongs (it would match
        # as a substring), an fnmatch class pattern (PR #603 re-review).
        # Then read-only all the way down: built-ins are shared.
        name = self.name
        if not isinstance(self.allow, Mapping):
            raise PolicyRuleError(f"policy {name!r}: allow must be an object")
        if isinstance(self.deny, (str, bytes)) or not isinstance(self.deny, (list, tuple)):
            raise PolicyRuleError(f"policy {name!r}: deny must be a list")
        allow = {
            _validate_pattern(f"policy {name!r} allow", p): _validate_constraints(f"policy {name!r} allow {p!r}", c)
            for p, c in self.allow.items()
        }
        deny = tuple(_validate_pattern(f"policy {name!r} deny", p) for p in self.deny)
        for p, c in allow.items():
            _refuse_unjudgeable(f"policy {name!r} allow {p!r}", p, c, deny)
        object.__setattr__(self, "allow", MappingProxyType({p: MappingProxyType(c) for p, c in allow.items()}))
        object.__setattr__(self, "deny", deny)
        for action in ACTIONS:
            for constraint, value in (self.constraints_for(action) or {}).items():
                if value == frozenset():
                    raise PolicyRuleError(
                        f"policy {name!r}: the entries that allow {action} have no {constraint} in common, "
                        "so nothing could pass; deny the action instead")

    def rules(self) -> dict[str, Any]:
        """The rules as plain JSON-able data (lists, not sets)."""
        out: dict[str, Any] = {"allow": {
            p: {k: (sorted(v) if isinstance(v, frozenset) else v) for k, v in c.items()}
            for p, c in self.allow.items()
        }}
        if self.deny:
            out["deny"] = list(self.deny)
        return out

    def __reduce__(self):
        # MappingProxyType does not pickle; rebuild from plain rules, which
        # validates again (copy.deepcopy and pickle both come through here).
        return (Policy.from_rules, (self.name, self.rules(), self.version))

    @classmethod
    def from_rules(cls, name: str, rules: Mapping[str, Any] | str, version: int = 1) -> "Policy":
        if isinstance(rules, str):
            try:
                rules = json.loads(rules, object_pairs_hook=_no_duplicate_keys)
            except PolicyRuleError as e:
                raise PolicyRuleError(f"policy {name!r}: {e}") from e
            except ValueError as e:
                raise PolicyRuleError(f"policy {name!r}: rules are not valid JSON: {e}") from e
        if not isinstance(rules, Mapping):
            raise PolicyRuleError(f"policy {name!r}: rules must be an object")
        unknown = set(rules) - {"allow", "deny"}
        if unknown:
            raise PolicyRuleError(f"policy {name!r}: unknown keys {sorted(unknown)} (expected allow, deny)")
        allow_in = rules.get("allow", {})
        deny_in = rules.get("deny", [])
        if not isinstance(deny_in, list):
            raise PolicyRuleError(f"policy {name!r}: deny must be a list")
        # Validation is in __post_init__, so it is the same for every Policy.
        return cls(name=name, version=version, allow=allow_in, deny=tuple(deny_in))

    def constraints_for(self, action: str) -> dict[str, Any] | None:
        """The constraints this policy puts on ``action``, or None if it
        does not allow it at all (or it is not an action). Constraints
        from every matching entry are conjoined: a list constraint becomes
        the intersection of its lists."""
        if action not in ACTIONS or any(fnmatchcase(action, p) for p in self.deny):
            return None
        matching = [c for p, c in self.allow.items() if fnmatchcase(action, p)]
        return _conjoin(matching) if matching else None

    def allows(self, action: str, ctx: PolicyContext | None = None) -> Decision:
        if action not in ACTIONS:
            # A caller bug, not this policy's refusal: name no policy.
            return Decision(False, action, None, None, f"{action!r} is not a known action")
        constraints = self.constraints_for(action)
        if constraints is None:
            return Decision(False, action, self.name, None, f"policy {self.name!r} does not allow {action}")
        ctx = ctx or PolicyContext()
        # Every constraint present is checked, in a fixed order so the
        # reported one is stable; one the evaluator does not know refuses.
        order = {name: i for i, name in enumerate(CONSTRAINTS)}
        for name in sorted(constraints, key=lambda n: order.get(n, len(order))):
            why = _check_constraint(name, constraints[name], ctx)
            if why is not None:
                return Decision(False, action, self.name, name, f"policy {self.name!r}: {why}")
        return Decision(True, action, self.name)


def _conjoin(constraint_sets: list[Mapping[str, Any]]) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for cs in constraint_sets:
        for name, value in cs.items():
            if name not in out:
                out[name] = value
            elif name == "own_only":
                out[name] = True
            else:
                out[name] = out[name] & value
    return out


@dataclass(frozen=True)
class EffectivePolicy:
    """The intersection of a request's policies (identity, grant,
    credential: spec §5.3, invariant I1). Allowed only if every one
    allows; the first refusal, in chain order, is the one reported."""

    policies: tuple[Policy, ...]

    def __post_init__(self):
        if not self.policies:
            # An empty intersection would allow everything; nothing should
            # ever build one, so refuse rather than fail open.
            raise ValueError("an effective policy needs at least one policy")

    @classmethod
    def of(cls, *policies: Policy) -> "EffectivePolicy":
        return cls(tuple(policies))

    @property
    def name(self) -> str:
        return " ∩ ".join(p.name for p in self.policies)

    def constraints_for(self, action: str) -> dict[str, Any] | None:
        """The conjoined constraints on ``action``, or None if any policy
        refuses it. Lets a caller compute only the context it needs (label
        names only when some policy has ``labels_in``)."""
        parts = [p.constraints_for(action) for p in self.policies]
        if any(c is None for c in parts):
            return None
        return _conjoin(parts)

    def allows(self, action: str, ctx: PolicyContext | None = None) -> Decision:
        for policy in self.policies:
            decision = policy.allows(action, ctx)
            if not decision:
                return decision
        return Decision(True, action, self.name)


BUILTIN_POLICIES: dict[str, Policy] = {name: Policy.from_rules(name, rules) for name, rules in BUILTIN_RULES.items()}
