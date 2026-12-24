"""The access-policy evaluator (CHT-1435, spec §5.4).

The full action x built-in matrix is written out by hand below, rather
than derived from the rules, so a change to a built-in has to change
this table too.
"""
import json

import pytest

from app.auth.policy import (
    ACTIONS,
    CONSTRAINTS,
    JUDGED,
    BUILTIN_POLICIES,
    BUILTIN_RULES,
    EffectivePolicy,
    Policy,
    PolicyContext,
    PolicyRuleError,
)
from app.enums import IssueStatus

# What each built-in decides for each action with no context:
#   "y" allowed outright, "c" allowed only under constraints (so refused
#   when the context does not show they hold), "n" refused.
MATRIX = {
    #                          read write triage worker
    "issue.read":              ("y", "y", "y", "y"),
    "issue.create":            ("n", "y", "c", "y"),
    "issue.update_fields":     ("n", "y", "n", "y"),
    "issue.update_status":     ("n", "y", "n", "c"),
    "issue.close":             ("n", "y", "n", "c"),
    "issue.delete":            ("n", "y", "n", "n"),
    "issue.assign":            ("n", "y", "n", "n"),
    "issue.lease":             ("n", "y", "n", "y"),
    "issue.relate":            ("n", "y", "n", "n"),
    "comment.create":          ("n", "y", "y", "y"),
    "comment.edit_own":        ("n", "y", "n", "y"),
    "comment.delete_own":      ("n", "y", "n", "y"),
    "label.apply":             ("n", "y", "y", "n"),
    "label.remove":            ("n", "y", "n", "n"),
    "label.read":              ("y", "y", "y", "y"),
    "doc.read":                ("y", "y", "y", "y"),
    "doc.create":              ("n", "y", "n", "n"),
    "doc.update":              ("n", "y", "n", "n"),
    "doc.comment":             ("n", "y", "n", "n"),
    "sprint.modify":           ("n", "y", "n", "n"),
    "ritual.attest":           ("n", "y", "n", "y"),
    "identity.update_profile": ("n", "y", "n", "n"),
    "identity.register":       ("n", "y", "n", "n"),
    "project.create":          ("n", "y", "n", "n"),
    "project.configure":       ("n", "y", "n", "n"),
    # CHT-1437: write only, until a policy is decided per action.
    "issue.move":              ("n", "y", "n", "n"),
    "label.manage":            ("n", "y", "n", "n"),
    "doc.delete":              ("n", "y", "n", "n"),
    "attachment.create":       ("n", "y", "n", "n"),
    "attachment.delete":       ("n", "y", "n", "n"),
    "ritual.configure":        ("n", "y", "n", "n"),
    "ritual.approve":          ("n", "y", "n", "n"),
    "ritual.override":         ("n", "y", "n", "n"),
    "project.delete":          ("n", "y", "n", "n"),
    "team.create":             ("n", "y", "n", "n"),
    "team.configure":          ("n", "y", "n", "n"),
    "team.delete":             ("n", "y", "n", "n"),
    "team.manage_members":     ("n", "y", "n", "n"),
    "team.join":               ("n", "y", "n", "n"),
    "template.manage":         ("n", "y", "n", "n"),
    "agent.manage":            ("n", "y", "n", "n"),
    "credential.manage":       ("n", "y", "n", "n"),
    "account.signup":          ("n", "y", "n", "n"),
    "account.manage":          ("n", "y", "n", "n"),
    "session.create":          ("n", "y", "n", "n"),
    "session.end":             ("n", "y", "n", "n"),
    "client.register":         ("n", "y", "n", "n"),
    "notification.configure":  ("n", "y", "n", "n"),
    "inbox.update":            ("n", "y", "n", "n"),
    "quota.report":            ("n", "y", "n", "n"),
    "pace.set":                ("n", "y", "n", "n"),
    "owner.set":               ("n", "y", "n", "n"),
    "crew.set":                ("n", "y", "n", "n"),
}
NAMES = ("read", "write", "triage", "worker")


def test_matrix_covers_every_action_and_builtin():
    assert set(MATRIX) == set(ACTIONS)
    assert set(BUILTIN_POLICIES) == set(NAMES)


@pytest.mark.parametrize("action", ACTIONS)
@pytest.mark.parametrize("index,name", list(enumerate(NAMES)))
def test_builtin_matrix(action, index, name):
    policy = BUILTIN_POLICIES[name]
    expected = MATRIX[action][index]
    decision = policy.allows(action)
    constraints = policy.constraints_for(action)
    if expected == "y":
        assert decision, decision.reason
        assert constraints == {}
    elif expected == "c":
        assert not decision
        assert decision.constraint is not None
        assert constraints
    else:
        assert not decision
        assert decision.constraint is None
        assert constraints is None
        assert decision.policy == name


def test_status_may_be_given_as_member_value_or_stored_name():
    p = Policy.from_rules("p", {"allow": {"issue.create": {"status_in": ["backlog"]}}})
    for status in (IssueStatus.BACKLOG, "backlog", "BACKLOG"):
        assert p.allows("issue.create", PolicyContext(status=status)), status
    assert not p.allows("issue.create", PolicyContext(status="todo"))


@pytest.mark.parametrize("kwargs", [
    {"labels": "bug"}, {"labels": 3}, {"is_own": 1},
])
def test_a_badly_typed_context_is_refused(kwargs):
    with pytest.raises(TypeError):
        PolicyContext(**kwargs)


def test_labels_may_be_any_collection():
    assert PolicyContext(labels=["a", "b"]).labels == frozenset({"a", "b"})


def test_a_projects_in_refusal_does_not_say_which_project():
    """The caller may not be able to see it."""
    p = Policy.from_rules("p", {"allow": {"doc.update": {"projects_in": ["p1"]}}})
    reason = p.allows("doc.update", PolicyContext(project_id="p2")).reason
    assert "not one of the policy's projects" in reason and "p2" not in reason


def test_triage_creates_only_in_triage():
    triage = BUILTIN_POLICIES["triage"]
    assert triage.allows("issue.create", PolicyContext(status="triage"))
    refused = triage.allows("issue.create", PolicyContext(status=IssueStatus.BACKLOG))
    assert not refused
    assert refused.constraint == "status_in"
    assert "backlog" in refused.reason


def test_worker_moves_and_closes_only_its_own():
    worker = BUILTIN_POLICIES["worker"]
    for action in ("issue.update_status", "issue.close"):
        assert worker.allows(action, PolicyContext(is_own=True))
        decision = worker.allows(action, PolicyContext(is_own=False))
        assert not decision and decision.constraint == "own_only"


def test_unknown_action_is_refused():
    decision = BUILTIN_POLICIES["write"].allows("issue.teleport")
    assert not decision
    assert "not a known action" in decision.reason
    assert decision.policy is None  # a caller bug, not the policy's refusal


def test_decision_is_falsy_when_refused():
    assert bool(BUILTIN_POLICIES["read"].allows("issue.create")) is False
    assert bool(BUILTIN_POLICIES["read"].allows("issue.read")) is True


# --- constraints -------------------------------------------------------------

def _policy(rules):
    return Policy.from_rules("p", rules)


def test_constraints_fail_closed_on_missing_context():
    full = {"status": "done", "is_own": True, "labels": frozenset({"bug"}), "project_id": "p1"}
    for field, action, rule in [
        ("status", "issue.close", {"status_in": ["done"]}), ("is_own", "issue.close", {"own_only": True}),
        ("labels", "label.apply", {"labels_in": ["bug"]}), ("project_id", "issue.close", {"projects_in": ["p1"]}),
    ]:
        p = _policy({"allow": {action: rule}})
        assert p.allows(action, PolicyContext(**full))
        decision = p.allows(action, PolicyContext(**{**full, field: None}))
        assert not decision and [decision.constraint] == list(rule), field
        assert "not known" in decision.reason


def test_labels_in_allows_a_subset_and_refuses_others():
    p = _policy({"allow": {"label.apply": {"labels_in": ["bug", "ux"]}}})
    assert p.allows("label.apply", PolicyContext(labels=frozenset({"bug"})))
    assert p.allows("label.apply", PolicyContext(labels=frozenset()))
    decision = p.allows("label.apply", PolicyContext(labels=frozenset({"bug", "security"})))
    assert not decision and "security" in decision.reason


def test_projects_in():
    p = _policy({"allow": {"doc.update": {"projects_in": ["p1"]}}})
    assert p.allows("doc.update", PolicyContext(project_id="p1"))
    assert not p.allows("doc.update", PolicyContext(project_id="p2"))


def test_deny_beats_a_wide_allow():
    p = _policy({"allow": {"*": {}}, "deny": ["issue.*"]})
    assert p.allows("doc.create")
    assert not p.allows("issue.read")
    assert p.constraints_for("issue.read") is None


def test_an_exact_entry_cannot_lift_a_wider_patterns_constraints():
    """PR #603 review: exact-wins let `"issue.delete": {}` escape `*`'s
    project limit. Every matching entry is conjoined."""
    p = _policy({"allow": {"issue.*e": {"projects_in": ["p1"]}, "issue.delete": {}}})
    assert p.constraints_for("issue.delete") == {"projects_in": frozenset({"p1"})}
    assert not p.allows("issue.delete", PolicyContext(project_id="p2"))
    assert p.allows("issue.delete", PolicyContext(project_id="p1"))


def test_an_unknown_constraint_on_a_directly_built_policy_is_refused():
    """PR #603 review: allows() skipped constraint names it did not know."""
    with pytest.raises(PolicyRuleError, match="unknown constraint"):
        Policy("x", 1, allow={"*": {"project_in": frozenset({"p1"})}})


@pytest.mark.parametrize("allow,deny,needle", [
    ({"*": {"projects_in": "p1-p2"}}, (), "list of strings"),
    ({"*": {"status_in": "backlog-ish"}}, (), "list of strings"),
    ({"[!x]*": {}}, (), "not an action or a"),
    ({"issue.read": {}}, ("[!x]*",), "not an action or a"),
    ({"issue.read": {}}, "issue.read", "deny must be a list"),
])
def test_a_directly_built_policy_is_validated_like_from_rules(allow, deny, needle):
    """PR #603 re-review N1: a str constraint matched as a substring, and
    an fnmatch class slipped past, when Policy was built without from_rules."""
    with pytest.raises(PolicyRuleError, match=needle):
        Policy("x", 1, allow=allow, deny=deny)


def test_a_policy_survives_deepcopy_and_pickle():
    import copy
    import pickle

    for name, policy in BUILTIN_POLICIES.items():
        for clone in (copy.deepcopy(policy), pickle.loads(pickle.dumps(policy))):
            assert clone == policy
            assert clone.rules() == BUILTIN_RULES[name]


def test_constraints_for_an_unknown_action_is_none():
    assert BUILTIN_POLICIES["write"].constraints_for("issue.teleport") is None
    eff = EffectivePolicy.of(BUILTIN_POLICIES["write"], BUILTIN_POLICIES["write"])
    assert eff.constraints_for("issue.teleport") is None


def test_builtins_cannot_be_mutated():
    with pytest.raises(TypeError):
        BUILTIN_POLICIES["read"].allow["*"] = {}
    with pytest.raises(TypeError):
        BUILTIN_POLICIES["worker"].allow["issue.close"]["own_only"] = False


def test_matching_patterns_are_conjoined():
    p = _policy({"allow": {
        "doc.*e": {"projects_in": ["p1", "p2"]},
        "doc.*date": {"projects_in": ["p2", "p3"], "own_only": True},
    }})
    assert p.constraints_for("doc.update") == {"projects_in": frozenset({"p2"}), "own_only": True}
    assert p.constraints_for("doc.create") == {"projects_in": frozenset({"p1", "p2"})}


def test_constraints_for_returns_a_copy():
    p = _policy({"allow": {"issue.close": {"own_only": True}}})
    p.constraints_for("issue.close")["own_only"] = False
    assert p.constraints_for("issue.close") == {"own_only": True}


# --- intersection ------------------------------------------------------------

def test_intersection_allows_only_what_every_policy_allows():
    eff = EffectivePolicy.of(BUILTIN_POLICIES["write"], BUILTIN_POLICIES["triage"])
    assert eff.allows("comment.create")
    decision = eff.allows("issue.close")
    assert not decision and decision.policy == "triage"
    assert eff.name == "write ∩ triage"


def test_intersection_with_read_is_read():
    for name in NAMES:
        eff = EffectivePolicy.of(BUILTIN_POLICIES[name], BUILTIN_POLICIES["read"])
        for action in ACTIONS:
            assert bool(eff.allows(action)) == (action.endswith(".read")), (name, action)


def test_intersection_conjoins_constraints():
    a = _policy({"allow": {"issue.close": {"status_in": ["done", "canceled"]}}})
    b = _policy({"allow": {"issue.close": {"status_in": ["canceled", "todo"], "own_only": True}}})
    eff = EffectivePolicy.of(a, b)
    assert eff.constraints_for("issue.close") == {"status_in": frozenset({"canceled"}), "own_only": True}
    assert eff.allows("issue.close", PolicyContext(status="canceled", is_own=True))
    assert not eff.allows("issue.close", PolicyContext(status="done", is_own=True))
    assert not eff.allows("issue.close", PolicyContext(status="todo", is_own=True))
    assert not eff.allows("issue.close", PolicyContext(status="canceled", is_own=False))


def test_intersection_reports_the_first_refusal_in_chain_order():
    worker, triage = BUILTIN_POLICIES["worker"], BUILTIN_POLICIES["triage"]
    assert EffectivePolicy.of(worker, triage).allows("issue.delete").policy == "worker"
    assert EffectivePolicy.of(triage, worker).allows("issue.delete").policy == "triage"


def test_intersection_constraints_for_none_when_any_refuses():
    eff = EffectivePolicy.of(BUILTIN_POLICIES["worker"], BUILTIN_POLICIES["triage"])
    assert eff.constraints_for("issue.close") is None
    assert eff.constraints_for("issue.read") == {}


def test_triage_and_worker_meet_at_reads():
    eff = EffectivePolicy.of(BUILTIN_POLICIES["worker"], BUILTIN_POLICIES["triage"])
    allowed = {a for a in ACTIONS if eff.allows(a, PolicyContext(status="triage", is_own=True))}
    assert allowed == {"issue.read", "label.read", "doc.read", "issue.create", "comment.create"}


def test_empty_intersection_is_refused():
    with pytest.raises(ValueError):
        EffectivePolicy.of()


# --- rule validation ---------------------------------------------------------

@pytest.mark.parametrize("rules,needle", [
    ({"allow": {"issue.teleport": {}}}, "names no known action"),
    ({"allow": {"*.write": {}}}, "names no known action"),
    ({"deny": ["nope"]}, "names no known action"),
    ({"allow": {"issue.read": {"colour": ["red"]}}}, "unknown constraint"),
    ({"allow": {"issue.read": {"status_in": "todo"}}}, "list of strings"),
    ({"allow": {"issue.create": {"status_in": ["triag"]}}}, "unknown statuses"),
    ({"allow": {"issue.create": {"status_in": ["TODO"]}}}, "unknown statuses"),
    ({"allow": {"issue.create": {"labels_in": []}}}, "is empty"),
    ({"allow": {"issue.read": {"labels_in": [1]}}}, "list of strings"),
    ({"allow": {"issue.read": {"own_only": False}}}, "own_only must be true"),
    ({"allow": {"comment.create": {"max_per_hour": 5}}}, "max_per_hour can't be used yet"),
    # A limit that could never pass, or that nothing asks (CHT-2462).
    ({"allow": {"issue.read": {"own_only": True}}}, "own_only on issue.read: a read can't be limited"),
    ({"allow": {"*": {"projects_in": ["p1"]}}}, "projects_in on issue.read, label.read, doc.read: a read"),
    ({"allow": {"issue.create": {"own_only": True}}}, "own_only on issue.create could never pass"),
    ({"allow": {"issue.assign": {"status_in": ["todo"]}}}, "status_in on issue.assign could never pass"),
    ({"allow": {"issue.create": {"labels_in": ["bug"]}}}, "labels_in on issue.create could never pass"),
    ({"allow": {"issue.update_status": {"status_in": ["done"]}}}, "status_in on issue.update_status could never pass"),
    ({"allow": {"issue.close": {"status_in": ["todo", "triage"]}}}, "status_in on issue.close could never pass"),
    ({"allow": {"issue.create": {"status_in": ["todo"]}, "issue.crea*": {"status_in": ["done"]}}},
     "have no status_in in common"),
    ({"allow": {"team.*": {"projects_in": ["p1"]}}}, "projects_in on team.create, team.configure"),
    ({"allow": {"issue.read": []}}, "constraints must be an object"),
    ({"allow": ["issue.read"]}, "allow must be an object"),
    ({"deny": "issue.read"}, "deny must be a list"),
    ({"permit": {}}, "unknown keys"),
    ({"allow": {"[!x]*": {}}}, "not an action or a"),
    ({"allow": {"issue.?ead": {}}}, "not an action or a"),
    ({"deny": ["Issue.Read"]}, "not an action or a"),
    ('{"deny": ["issue.delete"], "deny": []}', "duplicate key"),
    ('{"allow": {"issue.read": {}, "issue.read": {"own_only": true}}}', "duplicate key"),
    ([], "rules must be an object"),
    ("{not json", "not valid JSON"),
])
def test_malformed_rules_are_refused(rules, needle):
    with pytest.raises(PolicyRuleError, match=needle):
        Policy.from_rules("bad", rules)


def test_rules_parse_from_json_text():
    policy = Policy.from_rules("t", json.dumps(BUILTIN_RULES["triage"]), version=3)
    assert policy.version == 3
    assert policy.allows("comment.create")
    assert not policy.allows("issue.close")


def test_empty_rules_allow_nothing():
    policy = Policy.from_rules("nothing", {})
    assert not any(policy.allows(a) for a in ACTIONS)


def test_a_pattern_is_not_held_to_the_actions_deny_takes_away():
    p = _policy({"allow": {"issue.*": {"projects_in": ["p1"]}}, "deny": ["issue.read"]})
    assert p.allows("issue.create", PolicyContext(project_id="p1"))


def test_every_constraint_says_what_it_is_judged_on():
    assert set(JUDGED) == set(CONSTRAINTS)
    assert set().union(*JUDGED.values()) <= set(ACTIONS)
