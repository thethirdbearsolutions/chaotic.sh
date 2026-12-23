"""May this request do this, by its credential's policy (CHT-2461)?

Two questions are asked of every write, in this order:

1. May the caller reach the row at all? ``app.auth.reach``, through the
   loaders in ``app.api.visibility``. A no is the answer a missing row
   gives.
2. May this credential do this to it? ``authorize`` below. A no is a 403
   ``policy_denied`` that names the policy, the action and, when the
   action is allowed only under a condition, the condition.

An ``app.api`` write asks the second right after the loader answers::

    issue, project = await visible_issue(current_user, issue_id)
    await authorize("issue.relate", issue)

A write that a service makes for more than one route asks there instead,
just before it (``issue_comments.post``).

It cannot be a decorator or a route dependency: a policy may turn on the
row (whose it is, which project), and that is not loaded yet. A write
whose actions depend on the body passes ``Need``s from
``app.auth.field_actions``. A write that touches several rows asks about
each before it changes any.

The caller is the request's actor (``app.auth.actor``); with none there is
nobody to ask about, and that is an error, never a yes. What passed is
kept on the actor (``ActorContext.ledger``).

API keys and signed-in people have the ``write`` policy, which allows
everything, so only a narrower credential is ever refused here.
"""
from __future__ import annotations

from collections.abc import Iterable
from datetime import datetime, timezone
from typing import TYPE_CHECKING, Any

from fastapi import HTTPException, status

from app.auth.access import Access, access_of, actions_of
from app.auth.field_actions import Need
from app.auth.policy import JUDGED, Decision, EffectivePolicy, PolicyContext, PolicyRuleError

if TYPE_CHECKING:  # it imports the services, which import this
    from app.auth.actor import ActorContext

# Allowed whatever the policy says: giving up authority never widens it,
# and a read-only token must be able to sign out (CHT-1439, Q1).
ALWAYS_ALLOWED = frozenset({"session.end"})


class NoActorContext(RuntimeError):
    """A write was reached with nobody recorded as doing it: a bug in the
    caller, so a 500 and no write."""


class PolicyDenied(HTTPException):
    """The credential's policy does not allow this. One shape for REST and
    MCP, whose error boundary passes ``detail`` through (ADR-0006)."""

    def __init__(self, *, policy: str, action: str, message: str, reason: str,
                 version: int | None = None, constraint: str | None = None):
        super().__init__(status_code=status.HTTP_403_FORBIDDEN, detail={
            "error_code": "policy_denied",
            "message": message,
            "policy": policy,
            "policy_version": version,
            "action": action,
            "constraint": constraint,
            "reason": reason,
        })


def _denied(decision: Decision, effective: EffectivePolicy) -> PolicyDenied:
    version = next((p.version for p in effective.policies if p.name == decision.policy), None)
    if decision.constraint is None:
        message = f"This credential's policy, '{decision.policy}', does not allow {decision.action}."
    else:
        why = decision.reason.split(": ", 1)[-1]
        message = (
            f"This credential's policy, '{decision.policy}', allows {decision.action} "
            f"only within its {decision.constraint} rule: {why}."
        )
    return PolicyDenied(policy=decision.policy or effective.name, version=version, action=decision.action,
                        constraint=decision.constraint, message=message, reason=decision.reason)


def _actor() -> ActorContext:
    from app.auth.actor import get_current_actor

    actor = get_current_actor()
    if actor is None:
        raise NoActorContext("authorize() was called outside a request: nobody is recorded as acting")
    return actor


async def _policy_of(actor: ActorContext, action: str) -> EffectivePolicy:
    """The policy of the actor's credential, read once per request. One
    that is gone, or whose stored rules no longer parse (they name an
    action or status since removed), allows nothing, and says so: a 500
    would hide which policy to fix."""
    if actor.ledger.policy is None:
        from app.services.access_policy_service import PolicyNotFound, get_policy

        name = actor.principal.policy_name
        try:
            policy = await get_policy(name, actor.principal.policy_team_id)
        except (PolicyNotFound, PolicyRuleError) as e:
            raise PolicyDenied(
                policy=name, action=action, reason=str(e),
                message=f"This credential's policy, '{name}', can't be read, so it allows nothing "
                        "until a team admin fixes it or issues a new credential.",
            ) from e
        actor.ledger.policy = EffectivePolicy.of(policy)
    return actor.ledger.policy


async def refuse_by_policy(fn) -> None:
    """Refuse a call to ``fn`` before it runs, when the actor's policy
    allows none of the actions ``fn`` declares it can perform.

    For a write that declares one action, and one no rule can put a
    condition on (``policy.JUDGED``), that is the whole answer, and ``fn``
    asks nothing itself. Any other write asks ``authorize`` about the row
    or the body."""
    if access_of(fn) not in (Access.WRITE, Access.REGISTER):
        return
    actions = [a for a in actions_of(fn) if a not in ALWAYS_ALLOWED]
    if not actions or len(actions) < len(actions_of(fn)):
        return
    effective = await _policy_of(_actor(), actions[0])
    if all(effective.constraints_for(a) is None for a in actions):
        raise _denied(effective.allows(actions[0]), effective)
    if len(actions) == 1 and not any(actions[0] in judged for judged in JUDGED.values()):
        ledger = _actor().ledger
        ledger.actions.add(actions[0])
        ledger.asked = True


async def policy_allows(action: str) -> bool:
    """Whether the actor's policy allows ``action`` at all, for an answer
    that says what could be done. Nothing is done, so nothing was asked."""
    try:
        return (await _policy_of(_actor(), action)).constraints_for(action) is not None
    except PolicyDenied:
        return False


async def authorize_new_key() -> None:
    """A key may do everything its user can, so only a credential that may
    too can make one: under a narrower policy it would be a way out of it.
    Asked where every key is made (``APIKeyService.create``), whatever
    action led there; registering an identity is one (CHT-2466). To be
    loosened when a key can carry a policy of its own (CHT-1440)."""
    from app.auth.actor import get_current_actor

    actor = get_current_actor()
    if actor is None or actor.policy == "write":
        return
    raise PolicyDenied(
        policy=actor.policy, action="credential.manage", reason="a new key would not be held to this policy",
        message=f"This credential's policy, '{actor.policy}', does not allow making a key: "
                "a key may do everything, so it would not be held to this policy.",
    )


def _holds(row, actor_id: str) -> bool:
    """Has the actor claimed this issue, with the claim still running?"""
    lease = row.lease_expires_at
    if row.assignee_id != actor_id or lease is None:
        return False
    if lease.tzinfo is None:
        lease = lease.replace(tzinfo=timezone.utc)
    return lease > datetime.now(timezone.utc)


# What a constraint is judged on, per kind of row: (its project's id or
# None, whether it is the actor's own or None where nobody owns one).
# None fails the constraint that needs it.
def _facts(subject, actor_id: str) -> tuple[str | None, bool | None]:
    from app.oxyde_models.attachment import OxydeAttachment
    from app.oxyde_models.document import OxydeDocument, OxydeDocumentComment
    from app.oxyde_models.issue import OxydeIssue, OxydeIssueComment
    from app.oxyde_models.project import OxydeProject
    from app.oxyde_models.ritual import OxydeRitual, OxydeRitualGroup
    from app.oxyde_models.sprint import OxydeSprint

    if subject is None:
        return None, None
    if isinstance(subject, OxydeIssue):
        return subject.project_id, subject.creator_id == actor_id or _holds(subject, actor_id)
    if isinstance(subject, OxydeProject):
        return subject.id, None
    if isinstance(subject, OxydeDocument):
        return subject.project_id, subject.author_id == actor_id
    if isinstance(subject, (OxydeSprint, OxydeRitual, OxydeRitualGroup)):
        return subject.project_id, None
    # These do not carry their project: the caller passes ``project_id``.
    if isinstance(subject, (OxydeIssueComment, OxydeDocumentComment)):
        return None, subject.author_id == actor_id
    if isinstance(subject, OxydeAttachment):
        return None, subject.uploader_id == actor_id
    raise TypeError(f"authorize() does not know what a {type(subject).__name__} is judged on")


def _carries_project(subject) -> bool:
    """Whether the row itself says its project, in which case the caller
    may not: a team-level document's None is an answer."""
    from app.oxyde_models.project import OxydeProject

    return hasattr(subject, "project_id") or isinstance(subject, OxydeProject)


async def _label_names(label_ids: frozenset[str], user) -> frozenset[str]:
    """Names for ``labels_in``. An id with no row, or whose label the user
    can't see, keeps its id: no list of names has it, so it fails, and the
    refusal doesn't say which of the two it was."""
    from app.auth.reach import can_see_label
    from app.oxyde_models.label import OxydeLabel

    names = {
        label.id: label.name for label in await OxydeLabel.objects.filter(id__in=list(label_ids)).all()
        if await can_see_label(user, label)
    }
    return frozenset(names.get(i, i) for i in label_ids)


async def authorize(needs: str | Need | Iterable[Need], subject: Any = None, *, project_id: str | None = None) -> None:
    """Raise ``PolicyDenied`` unless the actor's policy allows every one of
    ``needs`` on ``subject``.

    ``needs``: an action, a ``Need``, or several. None at all (a body that
    changes nothing) asks nothing. ``subject``: the row as it is before
    the write, or None when there is none yet. ``project_id``: its
    project, for a row being created and for one that does not carry it
    (a comment, an attachment)."""
    if isinstance(needs, str):
        needs = (Need(needs),)
    elif isinstance(needs, Need):
        needs = (needs,)
    actor = _actor()
    for need in needs:
        if need.action not in ALWAYS_ALLOWED:
            effective = await _policy_of(actor, need.action)
            constraints = effective.constraints_for(need.action) or {}
            row_project, is_own = _facts(subject, actor.effective.id)
            if not _carries_project(subject):
                row_project = project_id
            decision = effective.allows(need.action, PolicyContext(
                # A move is judged on where the row goes; the need for where
                # it is comes separately (CHT-1438).
                project_id=need.project_id if need.moves_to_project else row_project,
                status=need.status,
                labels=(await _label_names(need.label_ids, actor.effective)
                        if "labels_in" in constraints and need.label_ids is not None else None),
                is_own=is_own,
            ))
            if not decision:
                raise _denied(decision, effective)
        actor.ledger.actions.add(need.action)
    # A write that changes nothing was still asked about.
    actor.ledger.asked = True


async def authorize_consequence(needs: str | Need | Iterable[Need], subject: Any) -> None:
    """``authorize``, for what a write sets off further in: the close or
    claim that the last answer to a ritual lets through, or the sprint that
    moves on. Only the service knows, so it asks, inside the transaction
    that saves the answer: a no undoes the whole request.

    The route has asked about the write itself first, and that fails with
    no actor. So none here is the server's own work, which has no
    credential to ask about."""
    from app.auth.actor import get_current_actor

    if get_current_actor() is not None:
        await authorize(needs, subject)
