"""Which policy actions one field-bag request performs (CHT-1438).

Spec: the Chaotic doc "Agent identities -- spec (2026-09)", §5.4. A
field-bag write such as ``PATCH /issues/{id}`` declares (``@writes``,
CHT-1437) every action *some* request to it can perform. A policy has to
judge the actions *this* request performs: a worker may edit a ticket's
title but not close someone else's, so "may it PATCH this issue" is a
question about the fields sent and about the row they land on.

Each function here takes the request body and what the caller knows of
the subject's current state, and returns the ``Need``s the request has:
one per action, with the status or labels a ``status_in`` or
``labels_in`` constraint is judged on. A field the state carries
(status, assignee, sprint, labels, issue type) sent with the value it
already has needs nothing, except where the service acts anyway (a
self-claim that re-sends in_progress renews the lease, so it needs
``issue.lease``). The state does not carry the other plain fields
(title, priority...), so any of those sent counts as a change: a
read-only caller asking to set a title is refused even when the title
would not change. The functions mirror the service's rules
(``IssueService.update`` above all) and must move with them; the tests
pin each field.

Out of scope on purpose:

* Side effects the server derives rather than the caller asks for: an
  epic's status following its children (CHT-1901) when a child is
  created, closed or re-parented. The actor did not ask to change the
  epic; only the child's own needs are judged.
* Parents the server fills in: the project's default epic on create,
  and on a non-human close under ``require_epic_on_close`` (CHT-1900).
  The caller did not send that ``parent_id``.
* The "relates to" links the server makes for ticket ids mentioned in a
  description or a comment (CHT-133). Writing the text is what was asked.
* Single-action writes (``POST /issues/{id}/labels`` is ``label.apply``,
  ``DELETE`` of one ``label.remove``): their ``@writes`` declaration is
  already the answer, so they need no mapping.

* What goes with the thing itself. Removing a member ends their agents'
  keys; retiring or deleting an agent ends its own; deleting a team,
  project or account deletes what is in it. Each is only the named action
  (``team.manage_members``, ``agent.manage``, ``project.delete``...):
  nobody can do more afterwards. Making a key is the other way round, and
  is always asked about (``authorize.authorize_new_key``).

Constraint context: a ``Need`` carries a status only where a status is
being set, labels only on ``label.apply``/``label.remove``, and a project
only when a document moves. A constraint judged on a need that carries
none of what it reads fails closed: ``status_in`` on ``issue.assign``, or
``labels_in`` on ``issue.create``, never passes. Such a rule is refused
when a policy is read (``policy.JUDGED``, CHT-2462).

``authorize()`` fills in what a ``Need`` leaves to the caller (the
subject's project, whether the actor owns it) and
resolves label ids to names for ``labels_in``.

State-dependent writes (PR #630 re-review): attesting or approving a
ticket ritual can apply the claim or close it was gating, and a sprint
ritual or a ritual edit can rotate a sprint in limbo. Those are not
field bags; ``ritual_actions`` composes their needs from what the call
will in fact trigger, which only the caller can know.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Iterable

from app.auth.policy import ACTIONS
from app.enums import IssueStatus, IssueType
from app.schemas.agent import AgentUpdate
from app.schemas.document import DocumentUpdate
from app.schemas.issue import IssueBatchUpdate, IssueCreate, IssueUpdate
from app.schemas.user import IDENTITY_FIELDS

_CLOSED = frozenset({IssueStatus.DONE, IssueStatus.CANCELED})

# The IssueUpdate fields whose change is ``issue.update_fields`` and
# nothing more. Every other IssueUpdate field has its own rule below; a
# test fails when a field is added to the schema without one.
ISSUE_PLAIN_FIELDS = frozenset({
    "title", "description", "priority", "issue_type", "estimate", "parent_id", "due_date", "owner_id",
})
DOCUMENT_FIELDS = frozenset({"title", "content", "icon", "project_id", "sprint_id"})


@dataclass(frozen=True)
class Need:
    """One action a request performs, with what its constraints are
    judged on. ``status`` is the status an issue is created with or
    moved to (for ``status_in``); ``label_ids`` the labels this action
    applies or removes (for ``labels_in``; ids, which the caller resolves
    to names). Both are None when they do not apply."""

    # ``status`` is set on issue.create, issue.update_status and
    # issue.close when the target status is known. It is None for an
    # epic told to follow its children (the status is derived by the
    # server), so a status_in constraint fails closed there.
    action: str
    status: IssueStatus | None = None
    label_ids: frozenset[str] | None = None
    # A document moved to another project (or, with project_id None, to
    # team level): ``projects_in`` is judged on this target as well as
    # on the subject's own project, so a policy confined to project A
    # cannot move a document out of it (PR #634 review, I2).
    moves_to_project: bool = False
    project_id: str | None = None

    def __post_init__(self):
        if self.action not in ACTIONS:
            raise ValueError(f"unknown action {self.action!r}")


@dataclass(frozen=True)
class IssueState:
    """What an issue update is judged against: the row as the route
    reads it before the update. ``PATCH /issues/{id}`` does not release
    an expired lease first (only reads do), so an expired lease still
    set on the row counts here as it does in ``IssueService.update``,
    which renews or clears it. ``claimed_at`` is the claim marker
    (CHT-1672); a cleared claim intent reads it. ``label_ids`` are the
    issue's current labels."""

    status: IssueStatus
    assignee_id: str | None = None
    sprint_id: str | None = None
    label_ids: frozenset[str] = frozenset()
    lease_expires_at: datetime | None = None
    issue_type: IssueType = IssueType.TASK
    status_pinned: bool = False
    claimed_at: datetime | None = None

    @classmethod
    def of(cls, issue, label_ids: Iterable[str] = ()) -> "IssueState":
        """From an issue row (``OxydeIssue``) and its label ids."""
        return cls(
            status=issue.status,
            assignee_id=issue.assignee_id,
            sprint_id=issue.sprint_id,
            label_ids=frozenset(label_ids),
            lease_expires_at=issue.lease_expires_at,
            issue_type=issue.issue_type,
            status_pinned=bool(issue.status_pinned),
            claimed_at=issue.claimed_at,
        )


def _ordered(needs: Iterable[Need]) -> tuple[Need, ...]:
    """Deduplicated, in ``ACTIONS`` order, so equal requests give equal
    tuples and a denial always names the same first action."""
    seen: dict[Need, None] = dict.fromkeys(needs)
    return tuple(sorted(seen, key=lambda n: ACTIONS.index(n.action)))


def _status_need(new: IssueStatus) -> Need:
    return Need("issue.close" if new in _CLOSED else "issue.update_status", status=new)


def _label_diff(current: frozenset[str], wanted: Iterable[str]) -> list[Need]:
    wanted = frozenset(wanted)
    needs = []
    if wanted - current:
        needs.append(Need("label.apply", label_ids=frozenset(wanted - current)))
    if current - wanted:
        needs.append(Need("label.remove", label_ids=frozenset(current - wanted)))
    return needs


class _Unknown:
    __slots__ = ()


# IssueState does not carry the plain fields (title, priority...), so any
# of them that is sent counts as a change. Sending a title unchanged is
# still an edit request a read-only policy should refuse.
_UNKNOWN = _Unknown()


def issue_update_actions(update: IssueUpdate, state: IssueState, actor_id: str | None) -> tuple[Need, ...]:
    """``PATCH /issues/{id}``, and each change of ``POST /issues/batch``:
    what ``update`` does to an issue in ``state``
    when ``actor_id`` sends it. ``actor_id`` is None only for a call with
    no acting principal (the service's ``user_id=None``), which never
    self-claims.

    * status: to done or canceled ``issue.close``, else ``issue.update_status``.
      ``status_follows_children`` on a pinned epic, or making an open issue
      an epic, is ``issue.update_status`` with no status: the server
      re-derives it from the children at once.
    * assignee_id ``issue.assign``; sprint_id ``sprint.modify``.
    * label_ids replace the set: ``label.apply`` for those added,
      ``label.remove`` for those dropped.
    * The lease (``IssueService.update``): a self-claim (final status
      in_progress, final assignee the actor) grants or renews it, and a
      live lease is cleared when the issue leaves in_progress or the
      assignee is sent; either is ``issue.lease``.
    * attest ``ritual.attest``. Completing a gate that way is
      ``ritual.approve``, which only the ritual's row can say.
    * expect needs nothing: it only refuses.
    * Every other field ``issue.update_fields``.
    """
    sent = update.model_fields_set
    data = {f: getattr(update, f) for f in sent}
    needs: list[Need] = []

    for field in sent & ISSUE_PLAIN_FIELDS:
        current = getattr(state, field, _UNKNOWN)
        if current is _UNKNOWN or data[field] != current:
            needs.append(Need("issue.update_fields"))
            break

    final_type = data["issue_type"] if "issue_type" in data else state.issue_type
    follow = bool(update.status_follows_children) and final_type == IssueType.EPIC
    status_moves = False
    if follow:
        data.pop("status", None)
    elif "status" in data and data["status"] is not None and data["status"] != state.status:
        needs.append(_status_need(data["status"]))
        status_moves = True
    elif data.get("status") == IssueStatus.CANCELED:
        # Canceled again ends any claim or close still waiting on it (CHT-2193).
        needs.append(_status_need(IssueStatus.CANCELED))
    # The issue's own status re-derived from its children (CHT-1901),
    # which ``derive_epic_status`` does only for an open, unpinned epic:
    # a pinned epic told to follow them again, or an issue that becomes
    # an epic, unless a status sent with it pins the result. An epic that
    # re-sends its type (the web edit form does on every save) stays as
    # it is: pinned, or already following (PR #634 re-review, N1). The
    # target status is the server's, so the need carries none and a
    # status_in constraint fails closed (PR #634 review, C1). Two limits,
    # both because the children are not in the state:
    # * This takes an unpinned epic's stored status to be its derived
    #   one. When it is stale (a failed best-effort re-derive, or an
    #   epic's own lease expiring, which moves it to todo without a
    #   re-derive: CHT-2236), a follow request or a save that re-sends
    #   the type moves it unreported until the service fix lands
    #   (re-review N3, R1).
    # * The need is reported even when the derived status equals the
    #   current one (a backlog task made an epic with no open children),
    #   which fails closed (re-review R2).
    becomes_epic = "issue_type" in data and final_type == IssueType.EPIC and state.issue_type != IssueType.EPIC
    rederives = (follow and state.status_pinned) or becomes_epic
    if rederives and not status_moves and state.status not in _CLOSED:
        needs.append(Need("issue.update_status"))

    if "assignee_id" in data and (
        data["assignee_id"] != state.assignee_id
        # Named again on a todo ticket whose claim may have lapsed, which
        # makes it theirs on purpose (CHT-2010).
        or (data["assignee_id"] is not None and state.status == IssueStatus.TODO and state.claimed_at is not None)
    ):
        needs.append(Need("issue.assign"))
    if "sprint_id" in data and data["sprint_id"] != state.sprint_id:
        needs.append(Need("sprint.modify"))
    if update.label_ids is not None:
        needs.extend(_label_diff(state.label_ids, update.label_ids))

    final_status = data["status"] if data.get("status") is not None else state.status
    final_assignee = data["assignee_id"] if "assignee_id" in data else state.assignee_id
    self_claim = final_status == IssueStatus.IN_PROGRESS and actor_id is not None and final_assignee == actor_id
    if self_claim or (
        state.lease_expires_at is not None
        and (final_status != IssueStatus.IN_PROGRESS or "assignee_id" in data)
    ):
        needs.append(Need("issue.lease"))
    if update.attest:
        needs.append(Need("ritual.attest"))
    return _ordered(needs)


def issue_create_actions(create: IssueCreate) -> tuple[Need, ...]:
    """``POST /projects/{id}/issues``: ``issue.create`` judged on the
    status it is created with (never ``issue.update_status``: a create
    in a status passes no claim or close ritual, so the status is part of
    the create), plus what the other fields do at once: a
    done or canceled status ``issue.close``, an assignee ``issue.assign``
    (and ``issue.lease`` when it starts in progress),
    labels ``label.apply``, a sprint ``sprint.modify``."""
    needs = [Need("issue.create", status=create.status)]
    if create.status in _CLOSED:
        needs.append(Need("issue.close", status=create.status))
    if create.assignee_id is not None:
        needs.append(Need("issue.assign"))
        if create.status == IssueStatus.IN_PROGRESS and create.issue_type != IssueType.EPIC:
            # An agent given it holds it under a lease (CHT-2011). Whether the
            # assignee is one is not known here, so a person counts too.
            needs.append(Need("issue.lease"))
    if create.label_ids:
        needs.append(Need("label.apply", label_ids=frozenset(create.label_ids)))
    if create.sprint_id is not None:
        needs.append(Need("sprint.modify"))
    return _ordered(needs)


def issue_batch_update_actions(batch: IssueBatchUpdate, state: IssueState) -> tuple[Need, ...]:
    """``POST /issues/batch-update``, for one of its issues: priority and
    estimate ``issue.update_fields``; ``label_ids`` replace the set
    (``label.apply`` / ``label.remove`` for the difference);
    ``add_label_ids`` ``label.apply`` for those not already on it. The
    batch takes no status, assignee or sprint, so it never leases.
    ``IssueState`` carries neither priority nor estimate, so either one
    sent counts as a change."""
    needs: list[Need] = []
    if batch.priority is not None or batch.estimate is not None:
        needs.append(Need("issue.update_fields"))
    if batch.label_ids is not None:
        needs.extend(_label_diff(state.label_ids, batch.label_ids))
    elif batch.add_label_ids is not None:
        added = frozenset(batch.add_label_ids) - state.label_ids
        if added:
            needs.append(Need("label.apply", label_ids=added))
    return _ordered(needs)


def document_update_actions(update: DocumentUpdate, current_project_id: str | None) -> tuple[Need, ...]:
    """``PATCH /documents/{id}``: any field sent is ``doc.update``, judged
    on the document's project. A ``project_id`` that moves it adds a
    ``doc.update`` judged on the target (``Need.moves_to_project``).
    Linking a sprint changes the document, not the sprint, so it is not
    ``sprint.modify``."""
    sent = update.model_fields_set
    if not sent & DOCUMENT_FIELDS:
        return ()
    needs = [Need("doc.update")]
    # The route reads "" as None (team level), and so does this.
    target = update.project_id or None
    if "project_id" in sent and target != (current_project_id or None):
        needs.append(Need("doc.update", moves_to_project=True, project_id=target))
    return tuple(needs)


def comment_update_actions() -> tuple[Need, ...]:
    """``PATCH`` on an issue or document comment: ``comment.edit_own``.
    Only the author may (the route refuses anyone else), so the caller
    sets ``PolicyContext.is_own`` (``app.auth.policy``) to the author
    check's answer."""
    return (Need("comment.edit_own"),)


def agent_update_actions(update: AgentUpdate, *, actor_id: str, agent_id: str) -> tuple[Need, ...]:
    """``PATCH /agents/{id}``: an agent changing only its own identity
    (name, avatar, profile; the route's ``_is_self_edit``) is
    ``identity.update_profile``; anything else, a manager's rename
    included, is ``agent.manage``. Mapped by (who, field), not by field
    alone (PR #630 review, I8)."""
    sent = update.model_fields_set
    if not sent:
        return ()
    self_edit = (
        actor_id == agent_id
        and sent <= IDENTITY_FIELDS
        and not ("name" in sent and update.name is None)
    )
    return (Need("identity.update_profile" if self_edit else "agent.manage"),)


def agent_picture_actions(*, actor_id: str, agent_id: str) -> tuple[Need, ...]:
    """``PUT``/``DELETE /agents/{id}/avatar``: the agent's own picture is
    ``identity.update_profile``; another agent's ``agent.manage``."""
    return (Need("identity.update_profile" if actor_id == agent_id else "agent.manage"),)


def claim_transition_actions(
    state: IssueState, *, requester_id: str | None, requester_can_hold: bool, clearer_id: str | None,
) -> tuple[Need, ...]:
    """What a cleared claim intent does when the last ritual on it is
    attested or approved (``waiting_move.apply``):
    the ticket moves to in_progress, and on a ticket nobody else holds
    (unassigned, the requester's, or a lapsed claim) whose requester can
    still be assigned work there (``_can_hold``, which the caller asks),
    the requester is assigned and leased, as their own claim would. Pass
    ``requester_id=None`` when the intent row is gone (the service then
    only moves the ticket). Pass the result as
    ``ritual_actions(..., applies=...)``."""
    if state.status == IssueStatus.IN_PROGRESS:
        return ()
    lapsed = state.claimed_at is not None
    update, actor = IssueUpdate(status=IssueStatus.IN_PROGRESS), clearer_id
    if requester_id and (state.assignee_id in (None, requester_id) or lapsed) and requester_can_hold:
        update, actor = IssueUpdate(status=IssueStatus.IN_PROGRESS, assignee_id=requester_id), requester_id
    return issue_update_actions(update, state, actor)


def close_transition_actions(state: IssueState, *, clearer_id: str | None) -> tuple[Need, ...]:
    """What a cleared close intent does: the ticket moves to done
    (``issue.close``), and a live lease is cleared."""
    if state.status == IssueStatus.DONE:
        return ()
    return issue_update_actions(IssueUpdate(status=IssueStatus.DONE), state, clearer_id)


def ritual_actions(
    action: str,
    *,
    applies: tuple[Need, ...] = (),
    rotates_sprint: bool = False,
) -> tuple[Need, ...]:
    """A ritual write (``ritual.attest``, ``ritual.approve``,
    ``ritual.configure``, ``ritual.override``) and what it will trigger.

    ``applies``: the needs of the claim or close this call applies when
    it clears the ticket's last pending ritual (``claim_transition_actions``
    or ``close_transition_actions``). ``rotates_sprint``:
    the call clears a sprint's limbo, or rechecks it, and so rotates the
    sprint (``sprint.modify``). Only the caller knows either, so a call
    that triggers nothing needs only its own action.

    Example: an attest that clears the last close ritual of a ticket the
    actor holds::

        close = close_transition_actions(state, clearer_id=actor_id)
        ritual_actions("ritual.attest", applies=close)
        # -> issue.close (status done), issue.lease, ritual.attest
    """
    if not action.startswith("ritual."):
        raise ValueError(f"{action!r} is not a ritual action")
    needs = [Need(action), *applies]
    if rotates_sprint:
        needs.append(Need("sprint.modify"))
    return _ordered(needs)
