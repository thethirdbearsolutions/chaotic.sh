"""Field-bag requests map to the policy actions they perform (CHT-1438).

The mapping is pure: a request body and the subject's state in, ``Need``s
out. These tests pin each field, check that no schema field goes unmapped,
that a mapping never produces an action its route does not declare
(``@writes``, CHT-1437), and, against the real ``IssueService.update``, that
``issue.lease`` is needed exactly when the update touches the lease.
"""
from datetime import datetime, timedelta, timezone

import pytest

from app.auth.access import actions_of
from app.auth.field_actions import (
    DOCUMENT_FIELDS,
    ISSUE_PLAIN_FIELDS,
    IssueState,
    Need,
    agent_picture_actions,
    agent_update_actions,
    claim_transition_actions,
    close_transition_actions,
    comment_update_actions,
    document_update_actions,
    issue_batch_update_actions,
    issue_create_actions,
    issue_update_actions,
    ritual_actions,
)
from app.enums import IssueStatus, IssueType
from app.schemas.agent import AgentUpdate
from app.schemas.document import DocumentUpdate
from app.services import waiting_move
from app.schemas.issue import IssueBatchUpdate, IssueCreate, IssueUpdate

ME, OTHER = "me-id", "other-id"
SOON = datetime.now(timezone.utc) + timedelta(hours=1)


def acts(needs):
    return [n.action for n in needs]


def state(**kw):
    kw.setdefault("status", IssueStatus.TODO)
    return IssueState(**kw)


def upd(**kw):
    return issue_update_actions(IssueUpdate(**kw), state(), ME)


# --- IssueUpdate, field by field ----------------------------------------


@pytest.mark.parametrize("field,value", [
    ("title", "New"),
    ("description", "Text"),
    ("priority", "high"),
    ("estimate", 3),
    ("parent_id", "p1"),
    ("due_date", "2027-01-01T00:00:00Z"),
    ("issue_type", "bug"),
])
def test_plain_fields_are_update_fields(field, value):
    assert acts(upd(**{field: value})) == ["issue.update_fields"]


def test_several_plain_fields_need_update_fields_once():
    assert acts(upd(title="a", priority="low", estimate=1)) == ["issue.update_fields"]


def test_issue_type_unchanged_needs_nothing():
    assert issue_update_actions(IssueUpdate(issue_type=IssueType.TASK), state(), ME) == ()


@pytest.mark.parametrize("to", [IssueStatus.BACKLOG, IssueStatus.IN_REVIEW])
def test_status_move_is_update_status_with_the_status(to):
    assert upd(status=to) == (Need("issue.update_status", status=to),)


@pytest.mark.parametrize("to", [IssueStatus.DONE, IssueStatus.CANCELED])
def test_status_to_done_or_canceled_is_close(to):
    assert upd(status=to) == (Need("issue.close", status=to),)


def test_reopening_is_update_status():
    s = state(status=IssueStatus.DONE)
    assert issue_update_actions(IssueUpdate(status=IssueStatus.TODO), s, ME) == (
        Need("issue.update_status", status=IssueStatus.TODO),)


def test_status_unchanged_needs_nothing():
    assert issue_update_actions(IssueUpdate(status=IssueStatus.TODO), state(), ME) == ()


def test_status_follows_children_on_a_pinned_epic_is_update_status():
    s = state(issue_type=IssueType.EPIC, status_pinned=True)
    assert acts(issue_update_actions(IssueUpdate(status_follows_children=True), s, ME)) == ["issue.update_status"]


def test_making_an_issue_an_epic_rederives_its_status():
    # PR #634 review, C1: the service re-derives a new epic's status.
    s = state(status=IssueStatus.IN_REVIEW)
    assert issue_update_actions(IssueUpdate(issue_type=IssueType.EPIC), s, ME) == (
        Need("issue.update_fields"), Need("issue.update_status"))
    assert issue_update_actions(
        IssueUpdate(issue_type=IssueType.EPIC, status_follows_children=True), s, ME) == (
        Need("issue.update_fields"), Need("issue.update_status"))


def test_an_epic_with_a_status_sent_is_pinned_not_rederived():
    s = state(status=IssueStatus.IN_REVIEW)
    assert issue_update_actions(IssueUpdate(issue_type=IssueType.EPIC, status=IssueStatus.TODO), s, ME) == (
        Need("issue.update_fields"), Need("issue.update_status", status=IssueStatus.TODO))


def test_a_closed_issue_made_an_epic_keeps_its_status():
    s = state(status=IssueStatus.DONE)
    assert acts(issue_update_actions(IssueUpdate(issue_type=IssueType.EPIC), s, ME)) == ["issue.update_fields"]


def test_status_follows_children_on_an_unpinned_epic_or_a_task_needs_nothing():
    assert issue_update_actions(
        IssueUpdate(status_follows_children=True), state(issue_type=IssueType.EPIC), ME) == ()
    assert issue_update_actions(
        IssueUpdate(status_follows_children=True), state(status_pinned=True), ME) == ()


def test_assignee_change_is_assign():
    assert acts(upd(assignee_id=OTHER)) == ["issue.assign"]


def test_unassigning_is_assign():
    s = state(assignee_id=OTHER)
    assert acts(issue_update_actions(IssueUpdate(assignee_id=None), s, ME)) == ["issue.assign"]


def test_assignee_unchanged_needs_nothing():
    s = state(assignee_id=OTHER)
    assert issue_update_actions(IssueUpdate(assignee_id=OTHER), s, ME) == ()


def test_sprint_change_is_sprint_modify():
    assert acts(upd(sprint_id="s1")) == ["sprint.modify"]
    s = state(sprint_id="s1")
    assert issue_update_actions(IssueUpdate(sprint_id="s1"), s, ME) == ()
    assert acts(issue_update_actions(IssueUpdate(sprint_id=None), s, ME)) == ["sprint.modify"]


def test_label_replace_is_diffed():
    s = state(label_ids=frozenset({"a", "b"}))
    assert issue_update_actions(IssueUpdate(label_ids=["b", "c"]), s, ME) == (
        Need("label.apply", label_ids=frozenset({"c"})),
        Need("label.remove", label_ids=frozenset({"a"})),
    )


def test_a_replace_that_only_removes_is_not_an_apply():
    # PR #603 review: labels_in on an empty added set is vacuously true,
    # so a removal must never be reported as an apply.
    s = state(label_ids=frozenset({"a"}))
    assert issue_update_actions(IssueUpdate(label_ids=[]), s, ME) == (
        Need("label.remove", label_ids=frozenset({"a"})),)


def test_label_replace_with_the_same_set_needs_nothing():
    s = state(label_ids=frozenset({"a"}))
    assert issue_update_actions(IssueUpdate(label_ids=["a", "a"]), s, ME) == ()


def test_lease_seconds_alone_needs_nothing():
    assert upd(lease_seconds=60) == ()


def test_an_empty_update_needs_nothing():
    assert upd() == ()


# --- Leases --------------------------------------------------------------


def test_self_claim_is_update_status_assign_and_lease():
    assert issue_update_actions(
        IssueUpdate(status=IssueStatus.IN_PROGRESS, assignee_id=ME), state(), ME,
    ) == (
        Need("issue.update_status", status=IssueStatus.IN_PROGRESS),
        Need("issue.assign"),
        Need("issue.lease"),
    )


def test_heartbeat_reclaim_is_lease_only():
    s = state(status=IssueStatus.IN_PROGRESS, assignee_id=ME, lease_expires_at=SOON)
    assert issue_update_actions(
        IssueUpdate(status=IssueStatus.IN_PROGRESS, assignee_id=ME), s, ME) == (Need("issue.lease"),)


def test_moving_someone_else_to_in_progress_takes_no_lease():
    assert acts(issue_update_actions(
        IssueUpdate(status=IssueStatus.IN_PROGRESS, assignee_id=OTHER), state(), ME,
    )) == ["issue.update_status", "issue.assign"]


def test_an_anonymous_actor_never_self_claims():
    s = state(status=IssueStatus.IN_PROGRESS)
    assert issue_update_actions(IssueUpdate(assignee_id=None), s, None) == ()


def test_leaving_in_progress_with_a_live_lease_releases_it():
    s = state(status=IssueStatus.IN_PROGRESS, assignee_id=ME, lease_expires_at=SOON)
    assert acts(issue_update_actions(IssueUpdate(status=IssueStatus.DONE), s, ME)) == ["issue.close", "issue.lease"]


def test_sending_the_assignee_releases_a_live_lease_even_unchanged():
    # IssueService.update clears the lease when assignee_id is sent at all
    # while the final state is not a self-claim.
    s = state(status=IssueStatus.IN_PROGRESS, assignee_id=OTHER, lease_expires_at=SOON)
    assert acts(issue_update_actions(IssueUpdate(assignee_id=OTHER), s, ME)) == ["issue.lease"]


def test_editing_a_title_under_someone_elses_lease_leaves_it():
    s = state(status=IssueStatus.IN_PROGRESS, assignee_id=OTHER, lease_expires_at=SOON)
    assert acts(issue_update_actions(IssueUpdate(title="x"), s, ME)) == ["issue.update_fields"]


# --- Every field has a rule ---------------------------------------------


def test_every_issue_update_field_has_a_rule():
    ruled = ISSUE_PLAIN_FIELDS | {
        "status", "status_follows_children", "assignee_id", "sprint_id", "label_ids", "lease_seconds", "attest",
        "expect",
    }
    assert set(IssueUpdate.model_fields) == ruled, "a new IssueUpdate field needs a rule in field_actions"


def test_every_document_update_field_has_a_rule():
    assert set(DocumentUpdate.model_fields) == DOCUMENT_FIELDS


def test_every_batch_field_has_a_rule():
    assert set(IssueBatchUpdate.model_fields) == {"issue_ids", "priority", "estimate", "label_ids", "add_label_ids"}


def test_every_issue_create_field_has_a_rule():
    # Fields create_issue maps beyond issue.create; the rest are part of it.
    assert set(IssueCreate.model_fields) == {
        "title", "description", "priority", "issue_type", "estimate", "parent_id", "due_date",
        "status", "assignee_id", "sprint_id", "label_ids", "owner_id",
    }


# --- IssueCreate ---------------------------------------------------------


def test_create_carries_its_status():
    assert issue_create_actions(IssueCreate(title="t")) == (Need("issue.create", status=IssueStatus.BACKLOG),)


def test_create_done_also_closes():
    needs = issue_create_actions(IssueCreate(title="t", status=IssueStatus.DONE))
    assert needs == (Need("issue.create", status=IssueStatus.DONE), Need("issue.close", status=IssueStatus.DONE))


def test_create_with_assignee_labels_and_sprint():
    needs = issue_create_actions(IssueCreate(title="t", assignee_id=OTHER, label_ids=["a"], sprint_id="s"))
    assert acts(needs) == ["issue.create", "issue.assign", "label.apply", "sprint.modify"]
    assert needs[2].label_ids == frozenset({"a"})


# --- Batch update --------------------------------------------------------


def test_batch_priority_and_estimate_are_update_fields():
    b = IssueBatchUpdate(issue_ids=["i"], priority="high", estimate=2)
    assert acts(issue_batch_update_actions(b, state())) == ["issue.update_fields"]


def test_batch_replace_labels_is_diffed_per_issue():
    b = IssueBatchUpdate(issue_ids=["i", "j"], label_ids=["a"])
    assert issue_batch_update_actions(b, state(label_ids=frozenset({"a"}))) == ()
    assert issue_batch_update_actions(b, state(label_ids=frozenset({"b"}))) == (
        Need("label.apply", label_ids=frozenset({"a"})),
        Need("label.remove", label_ids=frozenset({"b"})),
    )


def test_batch_add_labels_applies_only_the_new_ones():
    b = IssueBatchUpdate(issue_ids=["i"], add_label_ids=["a", "b"])
    assert issue_batch_update_actions(b, state(label_ids=frozenset({"a"}))) == (
        Need("label.apply", label_ids=frozenset({"b"})),)
    assert issue_batch_update_actions(b, state(label_ids=frozenset({"a", "b"}))) == ()


# --- Documents, comments, agents ----------------------------------------


@pytest.mark.parametrize("field,value", [
    ("title", "t"), ("content", "c"), ("icon", "x"), ("sprint_id", "s"),
])
def test_document_fields_are_doc_update(field, value):
    assert acts(document_update_actions(DocumentUpdate(**{field: value}), "p")) == ["doc.update"]


def test_moving_a_document_is_also_judged_on_the_target_project():
    # PR #634 review, I2: projects_in must see where the document goes.
    assert document_update_actions(DocumentUpdate(project_id="q"), "p") == (
        Need("doc.update"), Need("doc.update", moves_to_project=True, project_id="q"))
    assert document_update_actions(DocumentUpdate(project_id=None), "p") == (
        Need("doc.update"), Need("doc.update", moves_to_project=True, project_id=None))
    assert document_update_actions(DocumentUpdate(project_id="p"), "p") == (Need("doc.update"),)
    # The route reads "" as team level (PR #634 re-review, N2).
    assert document_update_actions(DocumentUpdate(project_id=""), None) == (Need("doc.update"),)
    assert document_update_actions(DocumentUpdate(project_id=""), "p") == (
        Need("doc.update"), Need("doc.update", moves_to_project=True, project_id=None))


def test_a_pinned_epic_resending_its_type_needs_no_status():
    # PR #634 re-review, N1: the web edit form sends issue_type every save.
    s = state(status=IssueStatus.IN_REVIEW, issue_type=IssueType.EPIC, status_pinned=True)
    assert acts(issue_update_actions(IssueUpdate(issue_type=IssueType.EPIC, title="x"), s, ME)) == [
        "issue.update_fields"]


def test_empty_document_update_needs_nothing():
    assert document_update_actions(DocumentUpdate(), "p") == ()


def test_comment_update_is_edit_own():
    assert acts(comment_update_actions()) == ["comment.edit_own"]


@pytest.mark.parametrize("field,value", [
    ("name", "New"), ("avatar_url", "🙂"), ("bio", "b"), ("pronouns", "they"), ("tagline", "t"),
])
def test_agent_editing_its_own_identity_is_update_profile(field, value):
    needs = agent_update_actions(AgentUpdate(**{field: value}), actor_id=ME, agent_id=ME)
    assert acts(needs) == ["identity.update_profile"]


def test_a_manager_renaming_an_agent_is_agent_manage():
    # PR #630 review, I8: the same field maps by who edits.
    assert acts(agent_update_actions(AgentUpdate(name="New"), actor_id=ME, agent_id=OTHER)) == ["agent.manage"]


def test_an_agent_changing_its_own_can_register_is_agent_manage():
    needs = agent_update_actions(AgentUpdate(name="N", can_register=True), actor_id=ME, agent_id=ME)
    assert acts(needs) == ["agent.manage"]


def test_empty_agent_update_needs_nothing():
    assert agent_update_actions(AgentUpdate(), actor_id=ME, agent_id=ME) == ()


def test_agent_picture():
    assert acts(agent_picture_actions(actor_id=ME, agent_id=ME)) == ["identity.update_profile"]
    assert acts(agent_picture_actions(actor_id=ME, agent_id=OTHER)) == ["agent.manage"]


# --- Rituals -------------------------------------------------------------


def test_attest_that_triggers_nothing_is_attest_alone():
    assert acts(ritual_actions("ritual.attest")) == ["ritual.attest"]


def test_attest_that_applies_a_close_needs_the_close():
    close = close_transition_actions(state(), clearer_id=ME)
    assert acts(ritual_actions("ritual.attest", applies=close)) == ["issue.close", "ritual.attest"]


def test_a_cleared_claim_assigns_and_leases_the_requester():
    # PR #634 review, I1: the approver is not the claimant.
    needs = claim_transition_actions(state(), requester_id=OTHER, requester_can_hold=True, clearer_id=ME)
    assert acts(needs) == ["issue.update_status", "issue.assign", "issue.lease"]


def test_a_cleared_claim_on_someone_elses_ticket_only_moves_it():
    s = state(assignee_id="third")
    needs = claim_transition_actions(s, requester_id=OTHER, requester_can_hold=True, clearer_id=ME)
    assert acts(needs) == ["issue.update_status"]


def test_a_cleared_claim_takes_over_a_lapsed_claim():
    s = state(assignee_id="third", claimed_at=SOON)
    needs = claim_transition_actions(s, requester_id=OTHER, requester_can_hold=True, clearer_id=ME)
    assert acts(needs) == ["issue.update_status", "issue.assign", "issue.lease"]


def test_a_cleared_claim_for_a_requester_who_cannot_hold_it_only_moves_it():
    needs = claim_transition_actions(state(), requester_id=OTHER, requester_can_hold=False, clearer_id=ME)
    assert acts(needs) == ["issue.update_status"]


def test_transitions_on_a_ticket_already_there_need_nothing():
    assert claim_transition_actions(
        state(status=IssueStatus.IN_PROGRESS), requester_id=OTHER, requester_can_hold=True, clearer_id=ME) == ()
    assert close_transition_actions(state(status=IssueStatus.DONE), clearer_id=ME) == ()


def test_a_ritual_call_that_clears_limbo_rotates_the_sprint():
    assert acts(ritual_actions("ritual.approve", rotates_sprint=True)) == ["sprint.modify", "ritual.approve"]


def test_ritual_actions_refuses_a_non_ritual_action():
    with pytest.raises(ValueError):
        ritual_actions("issue.close")


def test_need_refuses_an_unknown_action():
    with pytest.raises(ValueError):
        Need("issue.frobnicate")


# --- Never more than the route declares ---------------------------------


def _declared(fn_path):
    import importlib
    module, name = fn_path.rsplit(".", 1)
    return set(actions_of(getattr(importlib.import_module(module), name)))


ALL_STATES = [
    state(),
    state(status=IssueStatus.IN_PROGRESS, assignee_id=ME, lease_expires_at=SOON, label_ids=frozenset({"a"})),
    state(status=IssueStatus.DONE, assignee_id=OTHER, sprint_id="s", issue_type=IssueType.EPIC, status_pinned=True),
]
ISSUE_UPDATES = [
    IssueUpdate(title="t", status=IssueStatus.IN_PROGRESS, assignee_id=ME, sprint_id="s2", label_ids=["b"]),
    IssueUpdate(status=IssueStatus.DONE, assignee_id=None, label_ids=[]),
    IssueUpdate(status_follows_children=True, issue_type=IssueType.EPIC),
]


def test_issue_update_needs_are_declared_by_update_issue():
    declared = _declared("app.api.issues.update_issue")
    for s in ALL_STATES:
        for u in ISSUE_UPDATES:
            assert set(acts(issue_update_actions(u, s, ME))) <= declared


def test_a_batch_of_changes_declares_what_update_issue_does():
    assert _declared("app.api.issues.change_issues") == _declared("app.api.issues.update_issue")


def test_create_needs_are_declared_by_create_issue():
    declared = _declared("app.api.issues.create_issue")
    c = IssueCreate(title="t", status=IssueStatus.DONE, assignee_id=ME, label_ids=["a"], sprint_id="s")
    assert set(acts(issue_create_actions(c))) <= declared


def test_batch_needs_are_declared_by_batch_update_issues():
    declared = _declared("app.api.issues.batch_update_issues")
    for s in ALL_STATES:
        for b in (IssueBatchUpdate(issue_ids=["i"], priority="low", label_ids=["z"]),
                  IssueBatchUpdate(issue_ids=["i"], add_label_ids=["z"])):
            assert set(acts(issue_batch_update_actions(b, s))) <= declared


def test_document_comment_and_agent_needs_are_declared():
    assert set(acts(document_update_actions(DocumentUpdate(title="t", project_id="q"), "p"))) <= _declared(
        "app.api.documents.update_document")
    assert set(acts(comment_update_actions())) <= _declared("app.api.issues.update_comment")
    assert set(acts(comment_update_actions())) <= _declared("app.api.documents.update_comment")
    for actor in (ME, OTHER):
        assert set(acts(agent_update_actions(AgentUpdate(name="n"), actor_id=actor, agent_id=ME))) <= _declared(
            "app.api.agents.update_agent")
        assert set(acts(agent_picture_actions(actor_id=actor, agent_id=ME))) <= _declared(
            "app.api.agents.upload_agent_avatar")


# --- Against the real service: issue.lease iff the lease changes --------


LEASE_CASES = [
    # (start status, start assignee, start has lease, update kwargs)
    ("todo", None, False, {"status": "in_progress", "assignee_id": "ME"}),
    ("in_progress", "ME", True, {"status": "in_progress", "assignee_id": "ME"}),
    ("in_progress", "ME", True, {"status": "in_review"}),
    ("in_progress", "ME", True, {"assignee_id": "ME2"}),
    ("in_progress", "ME", True, {"title": "x"}),
    ("todo", None, False, {"status": "in_progress", "assignee_id": "ME2"}),
    ("todo", "ME", False, {"title": "y"}),
]


@pytest.mark.asyncio
@pytest.mark.parametrize("start_status,start_assignee,leased,kwargs", LEASE_CASES)
async def test_lease_need_matches_what_the_service_does(
    db, test_issue, test_user, user2_in_team, start_status, start_assignee, leased, kwargs,
):
    from app.services.issue_service import IssueService

    ids = {"ME": test_user.id, "ME2": user2_in_team.id, None: None}
    test_issue.status = IssueStatus(start_status)
    test_issue.assignee_id = ids[start_assignee]
    test_issue.lease_expires_at = SOON if leased else None
    if start_status == "in_progress":
        test_issue.claimed_at = datetime.now(timezone.utc)
    await test_issue.save()

    update = IssueUpdate(**{k: ids.get(v, v) if k == "assignee_id" else v for k, v in kwargs.items()})
    before = IssueState.of(test_issue)
    needs = acts(issue_update_actions(update, before, test_user.id))

    after = await IssueService().update(test_issue, update, user_id=test_user.id, skip_ritual_check=True)
    lease_changed = after.lease_expires_at != before.lease_expires_at
    assert ("issue.lease" in needs) == lease_changed, (kwargs, needs, before.lease_expires_at, after.lease_expires_at)


# --- Against the real service: every field the state carries -----------
#
# PR #634 review, I3: a need is reported exactly when the service changes
# what it covers. Status (update_status/close), assignee (assign), sprint
# (sprint.modify) and lease (issue.lease) are compared before and after.

SERVICE_CASES = [
    # (start status, start type, start assignee, update kwargs)
    ("in_review", "task", None, {"issue_type": "epic"}),
    ("in_review", "task", None, {"issue_type": "epic", "status_follows_children": True}),
    ("todo", "task", None, {"issue_type": "epic", "status": "in_review"}),
    ("done", "task", None, {"issue_type": "epic"}),
    ("in_review", "epic", None, {"status_follows_children": True}),
    ("backlog", "epic-following", None, {"issue_type": "epic", "title": "x"}),
    ("backlog", "epic-following", None, {"status_follows_children": True}),
    ("backlog", "epic-following", None, {"status": "todo"}),
    ("in_review", "epic", None, {"issue_type": "epic"}),
    ("in_review", "epic", None, {"issue_type": "epic", "title": "x"}),
    ("in_review", "epic", None, {"issue_type": "epic", "status": "in_review"}),
    ("todo", "task", None, {"status": "done"}),
    ("todo", "task", None, {"status": "todo", "assignee_id": "ME2"}),
    ("todo", "task", "ME2", {"assignee_id": None}),
    ("todo", "task", None, {"sprint_id": "SPRINT"}),
    ("todo", "task", None, {"status": "in_progress", "assignee_id": "ME"}),
    ("todo", "task", None, {"title": "x", "priority": "high"}),
]


@pytest.mark.asyncio
@pytest.mark.parametrize("start_status,start_type,start_assignee,kwargs", SERVICE_CASES)
async def test_needs_match_what_the_service_changes(
    db, test_issue, test_user, user2_in_team, test_sprint, start_status, start_type, start_assignee, kwargs,
):
    from app.services.issue_service import IssueService

    ids = {"ME": test_user.id, "ME2": user2_in_team.id, "SPRINT": test_sprint.id, None: None}
    test_issue.status = IssueStatus(start_status)
    test_issue.assignee_id = ids[start_assignee]
    # An epic whose status was set by hand is pinned, as the service
    # does; "epic-following" is an epic whose status follows its (no)
    # children, so its stored status is the derived one, backlog.
    if start_type == "epic-following":
        start_type = "epic"
        test_issue.status_pinned = False
    else:
        test_issue.status_pinned = start_type == "epic"
    test_issue.issue_type = IssueType(start_type)
    await test_issue.save()

    update = IssueUpdate(**{k: ids.get(v, v) if k in ("assignee_id", "sprint_id") else v for k, v in kwargs.items()})
    before = IssueState.of(test_issue)
    needs = acts(issue_update_actions(update, before, test_user.id))

    await IssueService().update(test_issue, update, user_id=test_user.id, skip_ritual_check=True)
    from app.oxyde_models.issue import OxydeIssue
    after = await OxydeIssue.objects.get(id=test_issue.id)

    changed = {
        "status": after.status != before.status,
        "assign": after.assignee_id != before.assignee_id,
        "sprint": after.sprint_id != before.sprint_id,
        "lease": after.lease_expires_at != before.lease_expires_at,
    }
    reported = {
        "status": "issue.update_status" in needs or "issue.close" in needs,
        "assign": "issue.assign" in needs,
        "sprint": "sprint.modify" in needs,
        "lease": "issue.lease" in needs,
    }
    assert reported == changed, (kwargs, needs, before.status, after.status)


# --- Against the real service: a cleared claim intent ------------------


@pytest.mark.asyncio
@pytest.mark.parametrize("requester,assignee,claimed", [
    ("AGENT", None, False),       # unassigned: the requester takes it
    ("AGENT", "AGENT", False),    # already the requester's
    ("AGENT", "ME2", False),      # someone else's, never claimed: stays theirs
    ("AGENT", "ME2", True),       # someone else's lapsed claim: taken over
    ("ME2", None, False),         # a requester who cannot hold work here
])
async def test_claim_transition_needs_match_waiting_move(
    db, test_issue, test_user, test_user2, agent_user, requester, assignee, claimed,
):
    from datetime import datetime, timezone

    from app.enums import LimboType
    from app.oxyde_models.issue import OxydeIssue, OxydeTicketLimbo
    from app.services.issue_service import IssueService

    ids = {"ME2": test_user2.id, "AGENT": agent_user.id, None: None}
    test_issue.status = IssueStatus.TODO
    test_issue.assignee_id = ids[assignee]
    test_issue.claimed_at = datetime.now(timezone.utc) if claimed else None
    await test_issue.save()
    service = IssueService()
    can_hold = await service._can_hold(ids[requester], test_issue.project_id)
    assert can_hold == (requester == "AGENT")
    intent = await OxydeTicketLimbo.objects.create(
        issue_id=test_issue.id, limbo_type=LimboType.CLAIM, requested_by_id=ids[requester], move_due=True,
    )
    before = IssueState.of(test_issue)
    needs = acts(claim_transition_actions(
        before, requester_id=ids[requester], requester_can_hold=can_hold, clearer_id=test_user.id))

    await waiting_move.apply(test_issue.id, LimboType.CLAIM, test_user.id, intent_id=intent.id)
    after = await OxydeIssue.objects.get(id=test_issue.id)

    assert after.status == IssueStatus.IN_PROGRESS and "issue.update_status" in needs
    assert ("issue.assign" in needs) == (after.assignee_id != before.assignee_id), needs
    assert ("issue.lease" in needs) == (after.lease_expires_at != before.lease_expires_at), needs
