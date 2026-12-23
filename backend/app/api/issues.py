"""Issue API routes."""
import json
import logging
import time
from datetime import datetime, timedelta, timezone
from functools import partial
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Request, status
from pydantic import ValidationError
from app.auth.access import reads, writes
from app.auth.actor import is_human_request as actor_is_human_request
from app.auth.authorize import authorize
from app.auth.field_actions import (
    IssueState, Need, issue_batch_update_actions, issue_create_actions, issue_update_actions,
)
from app.api.paging import MAX_PAGE_NUMBER, LimitParam, SkipParam
from app.api.errors import error_body
from app.api.idempotency import BUSY_DETAIL as IDEMPOTENCY_BUSY, REPLAYED_HEADER, IdempotentRoute, do_once, idempotent
from app.api.deps import (
    CurrentUser, can_access_document, can_read_team_data,
    confined_project_id, is_eligible_project_member,
)
from app.auth.reach import accessible_project_ids
from app.api.visibility import (
    team_data_refused,
    can_see_label, can_see_project, not_found, project_filter_in_team, shown_emails, visible_issue, visible_issue_by_identifier, visible_project, visible_sprint,
)
from app.db import write_queue
from app.db.transactions import atomic, take_writer_lock
from app.utils import ensure_utc

logger = logging.getLogger(__name__)
from app.schemas.issue import (
    IssueCreate,
    IssueExpect,
    IssueUpdate,
    IssueCreateResponse,
    IssueResponse,
    IssueUpdateResponse,
    ParentPrompt,
    OpenChildrenWarning,
    IssueBatchRequest,
    IssueBatchResponse,
    IssueChangeResult,
    IssueBatchUpdate,
    AddLabelRequest,
    IssueCommentCreate,
    IssueCommentUpdate,
    IssueCommentCreated,
    IssueCommentResponse,
    CommentRecipient,
    IssueActivityResponse,
    IssueActivityFeedResponse,
    IssueDescriptionRevisionListItem,
    IssueDescriptionRevisionResponse,
    TeamCommentResponse,
    IssueRelationCreate,
    IssueRelationResponse,
)
from app.schemas.document import DocumentResponse
from app.schemas.error import ErrorSummary
from app.schemas.issue import IssueMoveRequest, IssueMoveResponse
from app.schemas.ritual import RitualAttestationCreate
from app.services import issue_lookup
from app.services import epics
from app.services import label_service
from app.services import issue_relations
from app.services.issue_responses import issue_response, issue_to_response, issues_to_responses
from app.services import issue_lists
from app.services import issue_comments
from app.services import issue_history
from app.services import claim_leases
from app.services import ready_rules
from app.services.issue_move_service import IssueMoveError, move_issue
from app.schemas.epic import EpicOverviewResponse, OverviewDocument
from app.services.epic_progress import epic_overview_activity_ids, epic_overview_links, epic_overview_rows
from app.oxyde_models.document import OxydeDocument
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity, OxydeIssueComment, OxydeTicketLimbo
from app.schemas.issue_query import IssueQueryFieldsResponse, IssueQueryResponse
from app.services import issue_query
from app.oxyde_models.ritual import OxydeRitual
from app.services import presence
from app.services.ritual_service import RitualService
from app.services import waiting_move
from app.services.waiting_move import (
    ClaimRitualsError,
    ClaimUnreviewedError,
    IntentInFlightError,
    TicketRitualsError,
    UnclaimedCloseRitualsError,
    held_intents,
)
from app.services.document_service import DocumentService
from app.api import rituals as rituals_api
from app.api.rituals import pending_ritual_responses, pending_sprint_ritual_responses
from app.services.issue_relations import RelationConflictError, RelationCycleError
from app.services.issue_errors import RequirementMissingError
from app.services.issue_service import (
    IssueService,
    ParentProjectChangedError,
    IssueAlreadyClaimedError,
    AssigneeChangedError,
)
from app.services.principals import fill_principals
from app.services.owner_service import OwnerService
from app.services.project_service import ProjectService
from app.services.sprint_gate import SprintInArrearsError, SprintInLimboError, limbo_heal_failed_message
from app.services.sprint_service import SprintService
from app.services.team_service import TeamService
from app.oxyde_models.user import OxydeUser
from app.oxyde_models.label import OxydeLabel
from app.oxyde_models.project import OxydeProject
from app.enums import ApprovalMode, IssueStatus, IssuePriority, IssueType, ActivityType, LimboType
from app.enums import DocumentActivityType


def _activity_type_value(raw, enum_cls):
    """Convert a raw activity_type (possibly .name) to the .value string."""
    if isinstance(raw, str):
        # Already a .value?
        if raw in {e.value for e in enum_cls}:
            return raw
        # Try as .name
        try:
            return enum_cls[raw].value
        except KeyError:
            logger.warning("Unknown %s activity_type: %r", enum_cls.__name__, raw)
    elif hasattr(raw, 'value'):
        return raw.value
    return raw
from app.services.issue_service import Issue
from app.websocket import broadcast_issue_event, broadcast_comment_event, broadcast_activity_event, broadcast_relation_event

# Idempotency-Key on the app's writes (CHT-1621): the @idempotent routes.
router = APIRouter(route_class=IdempotentRoute)


async def _validate_assignee(
    assignee_id: str | None, team_id: str, project_id: str, current_assignee_id: str | None = None,
) -> None:
    """The assignee must be eligible for work in the project
    (``team_id``, ``project_id``; the same arguments as
    ``projects._validate_lead``): an active
    member of its team, or an active agent of that team or of this
    project (``is_eligible_project_member``, CHT-1830; the same rule as a
    project's lead). CHT-293 checked the team, CHT-1494 refused retired
    accounts, CHT-1780 kept a project-scoped agent in its own project.

    Every refusal is the same "Assignee not found", naming nobody: a
    name, or a "deactivated" reply, would confirm that an account exists
    (CHT-1785, CHT-1819). An empty string names no one and is "not
    found" too (it used to reach the users foreign key and fail with a
    500). Re-sending an issue's existing assignee
    (``current_assignee_id``) is not a new assignment, so an update that
    touches other fields of an issue held by someone since retired or
    moved still goes through. Both this check and that exemption judge
    the assignee read at the start of the request, so the service's
    assignee write is conditional on that value (CHT-1832): if another
    request has changed it since, the update is refused with a 409
    ``assignee_changed`` rather than writing the stale value back.
    """
    if assignee_id is None or (current_assignee_id is not None and assignee_id == current_assignee_id):
        return
    user = await OxydeUser.objects.get_or_none(id=assignee_id)
    if not await is_eligible_project_member(user, team_id, project_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Assignee not found",
        )


async def _validate_owner(owner_id: str | None, project, current_owner_id: str | None = None) -> None:
    """The owner of a ticket is someone here who looks after part of its
    project (CHT-2457): a queue of tickets for anybody else would be one
    that nobody has said they keep. The one it has may be sent again."""
    if owner_id is None or owner_id == current_owner_id:
        return
    if not await OwnerService().is_here(project, owner_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Owner not found: a ticket's owner must be someone who looks after part of its project.",
        )


async def _validate_sprint(current_user, sprint_id: str | None, project_id: str) -> None:
    """Validate that sprint exists and belongs to the project (CHT-294).
    A sprint in a project the caller cannot see is "not found" (CHT-1785)."""
    if not sprint_id:
        return
    sprint = await SprintService().get_by_id(sprint_id)
    sprint_project = await ProjectService().get_by_id(sprint.project_id) if sprint else None
    if not await can_see_project(current_user, sprint_project):
        raise not_found("Sprint not found", status.HTTP_400_BAD_REQUEST)
    if sprint.project_id != project_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Sprint does not belong to this project",
        )


async def _validate_labels(current_user, label_ids: list[str], team_id: str) -> None:
    """Validate that all labels exist and belong to the team (CHT-296).
    A label of a team the caller is not in counts as missing (CHT-1785)."""
    if not label_ids:
        return
    # A label named twice is the label once (CHT-1806).
    label_ids = list(dict.fromkeys(label_ids))
    # One membership check per team, not per label.
    seen_by_team: dict[str, bool] = {}
    labels = []
    for label in await OxydeLabel.objects.filter(id__in=label_ids).all():
        if label.team_id not in seen_by_team:
            seen_by_team[label.team_id] = await can_see_label(current_user, label)
        if seen_by_team[label.team_id]:
            labels.append(label)
    if len(labels) != len(label_ids):
        found = {l.id for l in labels}
        missing = set(label_ids) - found
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Labels not found: {missing}",
        )
    for label in labels:
        if label.team_id != team_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Label does not belong to this team",
            )


async def _validate_parent(
    current_user, parent_id: str | None, project_id: str, issue_id: str | None = None,
) -> None:
    """Validate that parent issue exists and belongs to the project (CHT-295).
    A parent in a project the caller cannot see is "not found" (CHT-1785)."""
    if not parent_id:
        return
    if issue_id and parent_id == issue_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An issue cannot be its own parent",
        )
    parent = await issue_lookup.get_by_id(parent_id)
    parent_project = await ProjectService().get_by_id(parent.project_id) if parent else None
    if not await can_see_project(current_user, parent_project):
        raise not_found("Parent issue not found", status.HTTP_400_BAD_REQUEST)
    if parent.project_id != project_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Parent issue does not belong to this project",
        )
    # CHT-297: reject cycles. The direct self-parent case is caught above;
    # here we walk the proposed parent's ancestor chain, and if this issue
    # appears in it, linking would close a loop (A→B→A). Bounded so a
    # pre-existing corrupt chain can't loop forever.
    if issue_id:
        ancestor_id = parent.parent_id
        depth = 0
        while ancestor_id is not None:
            if ancestor_id == issue_id:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Cannot set parent: would create a cycle in the issue hierarchy",
                )
            if depth >= 1000:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Parent chain too deep (possible pre-existing cycle)",
                )
            ancestor = await issue_lookup.get_by_id(ancestor_id)
            ancestor_id = ancestor.parent_id if ancestor else None
            depth += 1


def _is_epic(issue) -> bool:
    return issue.issue_type == IssueType.EPIC


_CLOSED = (IssueStatus.DONE, IssueStatus.CANCELED)


async def _close_followups(issue, old_status) -> dict:
    """What closing ``issue`` leaves for the caller (CHT-1901, CHT-1884),
    as IssueUpdateResponse fields. Empty unless this update moved it
    from open to closed.

    - parent_prompt: its parent is still open and now has no open
      children. Epics never close themselves, so whoever closed the
      last child is asked: close the parent, or add more.
    - open_children: it still has open children, which stay open under
      a closed parent.
    """
    if old_status in _CLOSED or issue.status not in _CLOSED:
        return {}
    out = {}
    if issue.parent_id:
        parent = await Issue.objects.get_or_none(id=issue.parent_id)
        if parent is not None and parent.status not in _CLOSED:
            if await epics.open_child_count(parent.id) == 0:
                out["parent_prompt"] = ParentPrompt(
                    id=parent.id, identifier=parent.identifier, title=parent.title,
                    issue_type=parent.issue_type,
                    message=(
                        f"That was the last open ticket under {parent.identifier} ({parent.title}). "
                        f"Close {parent.identifier}, or add more?"
                    ),
                )
    open_rows = await Issue.objects.filter(
        parent_id=issue.id, status__in=[
            IssueStatus.BACKLOG, IssueStatus.TODO, IssueStatus.IN_PROGRESS, IssueStatus.IN_REVIEW,
        ],
    ).order_by("number").values("identifier").all()
    if open_rows:
        identifiers = [r["identifier"] if isinstance(r, dict) else r.identifier for r in open_rows]
        n = len(identifiers)
        out["open_children"] = OpenChildrenWarning(
            count=n, identifiers=identifiers[:20],
            message=(
                f"{issue.identifier} still has {n} open sub-issue{'s' if n != 1 else ''}, "
                "which stay open under a closed parent. Close them, or move them to another parent."
            ),
        )
    return out


def _arrears_detail(e: SprintInArrearsError) -> dict:
    """The 409 body for a refusal caused by sprint arrears.

    Names the project and sprint that are over budget (CHT-1270): the
    refused ticket's project is not necessarily the caller's current one,
    and closing the wrong project's sprint releases nothing here.
    """
    where = f" in project {e.project_key}" if e.project_key else ""
    return {
        "error_code": "sprint_in_arrears",
        "message": (
            f"Sprint is in arrears{where}. Close that project's active sprint to "
            "continue; a spent budget ends a sprint, not a date."
        ),
        "budget": e.budget,
        "points_spent": e.points_spent,
        "arrears_by": e.arrears_by,
        "sprint_id": e.sprint_id,
        "sprint_name": e.sprint_name,
        "project_id": e.project_id,
        "project_key": e.project_key,
        "team_id": e.team_id,
    }


async def _limbo_detail(e: SprintInLimboError) -> dict:
    """The 409 body for a refusal caused by a sprint in limbo; names the
    project for the same reason as _arrears_detail (CHT-1270).

    ``pending_rituals`` are the rows GET /rituals/limbo returns, so the
    caller learns from the refusal itself which rituals need a document
    or a URL and which are attested and waiting on a human (CHT-1422)."""
    where = f" in project {e.project_key}" if e.project_key else ""
    rows = await pending_sprint_ritual_responses(e.sprint_id, e.rituals)
    pending = [r.model_dump(mode="json") for r in rows]
    return {
        "error_code": "sprint_in_limbo",
        "message": (
            limbo_heal_failed_message(where) if e.heal_failed
            else f"Sprint is in limbo{where}. Complete pending rituals to continue."
        ),
        "sprint_id": e.sprint_id,
        "pending_rituals": pending,
        # True when nothing was left to attest but clearing the limbo
        # failed: retry, or force-clear (CHT-2196).
        "heal_failed": e.heal_failed,
        "project_id": e.project_id,
        "project_key": e.project_key,
        "team_id": e.team_id,
    }


def _review_unattested(rows) -> list[str]:
    """Review-mode rituals the caller has yet to attest (CHT-2133). One a
    human has just rejected is left out: the refusal already names the
    rejection, which is what to answer (CHT-1606)."""
    return [
        r.name for r in rows
        if r.attestation is None and r.approval_mode == ApprovalMode.REVIEW
        and (r.last_rejection is None or r.last_rejection.superseded_at is not None)
    ]


async def _ritual_refusal_detail(
    e, error_code: str, lead: str, verb: str, on_create: str | None = None,
) -> dict:
    """The 409 detail for a claim/close refused by pending ticket rituals
    (CHT-1360). Rows are the same PendingRitualResponse shape ritual_pending
    returns -- approval_mode and attestation included -- and three name
    lists plus the message separate what the caller can still do from what
    only a human can:

      * ``unattested``: AUTO/REVIEW rituals with no attestation -> attest.
      * ``awaiting_approval``: attested, REVIEW -> a human approves.
      * ``gate``: GATE rituals -> a human completes (attesting is refused).

        "Ticket has pending claim rituals: 1 unattested (work-on-branch);
         1 attested, awaiting human approval (design-review). Attest the
         unattested ones before claiming."

    Cost: one attestation lookup per ritual (plus two batched principal
    queries for all of them, CHT-1500) on top of the gating queries the
    service already ran;
    fine at today's ritual counts, revisit if projects grow dozens.

    ``on_create`` names the status a create asked for: there is no issue
    yet to attest against, so the action becomes "create it first"
    (CHT-1672).
    """
    rows = await pending_ritual_responses(e.issue_pk, e.rituals) if e.rituals else []
    if rows:
        gate = [r.name for r in rows if r.approval_mode == ApprovalMode.GATE and r.attestation is None]
        awaiting = [r.name for r in rows if r.attestation is not None]
        unattested = [r.name for r in rows if r.attestation is None and r.approval_mode != ApprovalMode.GATE]
        pending = [r.model_dump(mode="json") for r in rows]
    else:  # a raiser without rows: keep the minimal name/prompt list
        unattested = [r.get("name", "unknown") for r in e.pending_rituals]
        awaiting, gate = [], []
        pending = e.pending_rituals
    parts = []
    by_owner = {r.name: " or ".join(r.attestation.asked) for r in rows if r.attestation and r.attestation.asked}
    if unattested:
        parts.append(f"{len(unattested)} unattested ({', '.join(unattested)})")
    if awaiting:
        by_human = [
            f"{r.name}; no owner can answer it: {r.attestation.no_owner_because}" if r.attestation.no_owner_because else r.name
            for r in rows if r.attestation and r.name not in by_owner
        ]
        if by_human:
            parts.append(f"{len(by_human)} attested, awaiting human approval ({', '.join(by_human)})")
        parts.extend(f"{name} attested, awaiting {who}, who looks after this part" for name, who in by_owner.items())
    if gate:
        parts.append(f"{len(gate)} gate ritual{'s' if len(gate) != 1 else ''} only a human can complete ({', '.join(gate)})")
    # CHT-1606: a human's rejection is what the caller must fix, so the
    # refusal names it -- the outstanding ones, and the ones this attempt
    # answered by asking again (already marked superseded, but the reason
    # still has to reach whoever is retrying; PR #353 review finding 1).
    answered = getattr(e, "answered_rejection_ids", set())
    rejections = []
    for r in rows:
        rej = r.last_rejection
        if rej is None or (rej.superseded_at is not None and rej.id not in answered):
            continue
        rejections.append({
            "ritual_id": r.id,
            "ritual": r.name,
            "rejection_id": rej.id,
            "rejected_by": rej.rejected_by,
            "rejected_by_name": rej.rejected_by_name,
            "rejected_at": rej.rejected_at.isoformat() if rej.rejected_at else None,
            "note": rej.note,
            "asked_again": rej.superseded_at is not None,
        })
    if rejections:
        parts.extend(
            f"{x['ritual']} was rejected by {x['rejected_by_name'] or 'a human'}: {x['note']}"
            + (" (asked again; the approvers were notified)" if x["asked_again"] else "")
            for x in rejections
        )
    if on_create:
        action = (
            f"The issue does not exist yet, so nothing can be attested: create it without "
            f"status {on_create}, satisfy its rituals (ritual_pending lists the ones that apply "
            f"to it and what each needs), then move it to {on_create}."
        )
    elif unattested:
        action = f"Attest the unattested ones before {verb}."
        ahead = [r.name for r in rows if r.claim_before_approval and r.name in unattested]
        if ahead and verb == "claiming":
            action += (
                f" Attesting {', '.join(ahead)} is enough to claim: you can start while a person "
                "reviews it. The ticket cannot close until they approve, and a rejection undoes the claim."
            )
        review = _review_unattested(rows)
        if review:
            owners_may = any(r.name in review and getattr(r, "owner_review", None) for r in e.rituals)
            # CHT-2133: an agent read a review ritual's sign-off prompt as
            # "wait for a human before you may attest", and stalled. Say
            # how the mechanism works, not what to decide: the attestation
            # is the request, and a human approves or rejects it.
            action += (
                f" Attesting {', '.join(review)} does not approve it: your note becomes a request, "
                f"and {'whoever looks after this part, or a team admin,' if owners_may else 'a human'} approves or "
                "rejects it. If the prompt asks whether someone signed "
                "off, answer that truthfully in the note; it is what "
                f"{'they review' if owners_may else 'the human reviews'}."
            )
    else:
        human = []
        if len(awaiting) > len(by_owner):
            human.append("approve the attested ones")
        if gate:
            human.append(f"complete the gate ritual{'s' if len(gate) != 1 else ''}")
        acts = [f"{who} (or a team admin) must approve {name}" for name, who in by_owner.items()]
        if human or not acts:
            acts.append(f"a human must {' and '.join(human) or 'act'}")
        action = f"Nothing more to attest; {', and '.join(acts)} before {verb}."
    return {
        "error_code": error_code,
        "message": f"{lead}: {'; '.join(parts)}. {action}",
        "issue_id": e.issue_id,
        "pending_rituals": pending,
        "unattested": unattested,
        "awaiting_approval": awaiting,
        "gate": gate,
        "rejections": rejections,
        # What to do next, per ritual (CHT-2133): review rituals are
        # attested by the caller and then approved by a human.
        "review_unattested": [] if on_create else _review_unattested(rows),
    }


@writes("issue.create", "issue.update_status", "issue.close", "issue.assign", "issue.lease", "label.apply", "sprint.modify")
async def create_issue(
    project_id: str,
    issue_in: IssueCreate,
    current_user: CurrentUser,
) -> IssueCreateResponse:
    """Create a new issue. `warnings` names each @handle in the
    description that reached nobody.

    Not directly routed here (CHT-1223): canonical route is the
    path-nested ``POST /projects/{project_id}/issues`` in nested.py.
    ``GET /issues`` (list_issues, below) keeps project_id/team_id/
    sprint_id/assignee_id as alternative query-based scope filters --
    no path-nested list alias, see nested.py's module docstring.
    """
    issue_service = IssueService()

    # Team membership for humans, agent scope for agents; a project the
    # caller cannot see answers like a missing one (CHT-1785).
    project = await visible_project(current_user, project_id)
    await authorize(issue_create_actions(issue_in), project_id=project.id)

    # Validate assignee, sprint, labels, and parent (CHT-293, CHT-294, CHT-296, CHT-295)
    await _validate_assignee(issue_in.assignee_id, project.team_id, project.id)
    await _validate_owner(issue_in.owner_id, project)
    await _validate_sprint(current_user, issue_in.sprint_id, project_id)
    await _validate_labels(current_user, issue_in.label_ids, project.team_id)
    await _validate_parent(current_user, issue_in.parent_id, project_id)

    # Ritual/estimate exemption requires BOTH a human account AND an
    # interactive caller (CHT-1302, hybrid gate), read off the request's
    # actor (CHT-1432; app.auth.actor). The interactive signal is
    # client-asserted via X-Chaotic-Interactive: best-effort defense
    # against an agent accidentally authed as a human, not a guard against
    # a malicious client forging the header. Who sends "1": the CLI when
    # both stdin+stdout are a TTY, and the web app unconditionally (a
    # browser is a live human). Callers that omit the header (the MCP
    # tools, remote /mcp and the stdio adapter, whose stdio is piped, and
    # any raw API script) are treated as non-interactive and thus gated.
    # That is intentional: MCP/programmatic traffic is agentic regardless
    # of whose credentials back it.
    # The request's actor is the one this route acts for; the guard on
    # current_user also holds for an in-process caller (PR #619 review).
    is_human_request = actor_is_human_request() and not current_user.is_agent

    # Ritual and constraint checks are now enforced in create() when status
    # is DONE or IN_PROGRESS (CHT-536)
    warnings: list[str] = []
    try:
        issue = await issue_service.create(issue_in, project, current_user.id, is_human_request, warnings=warnings)
    except ParentProjectChangedError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    except RequirementMissingError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )
    except SprintInLimboError as e:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=await _limbo_detail(e),
        )
    except SprintInArrearsError as e:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=_arrears_detail(e),
        )
    except TicketRitualsError as e:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=await _ritual_refusal_detail(
                e, "ticket_rituals_pending", "Cannot create issue as done - ticket has pending rituals", "closing",
                on_create="done",
            ),
        )
    except ClaimRitualsError as e:
        asked = "done" if isinstance(e, UnclaimedCloseRitualsError) else "in_progress"
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=await _ritual_refusal_detail(
                e, "claim_rituals_pending",
                f"Cannot create issue as {asked} - ticket has pending claim rituals",
                e.verb, on_create=asked,
            ),
        )
    except IntentInFlightError as e:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error_code": "intent_in_flight",
                "message": str(e),
                "issue_id": e.issue_id,
                "intent_type": e.intent_type,
                "initiator_user_id": e.initiator_user_id,
            },
        )

    base = await issue_response(issue)
    response = IssueCreateResponse(**base.model_dump(), warnings=warnings)

    # Auto-link cross-referenced issues (CHT-133)
    try:
        await issue_relations.create_cross_references(
            issue.id, issue_in.description, project_id=confined_project_id(current_user),
        )
    except Exception:
        logger.warning("Failed to create cross-references for issue %s", issue.id, exc_info=True)

    # Broadcast real-time updates
    await broadcast_issue_event(project.team_id, "created", base.model_dump(mode="json"), project_id=project.id)
    await broadcast_activity_event(project.team_id, "created", {"issue_id": issue.id}, project_id=project.id)

    return response


@reads
async def list_ready_issues(
    current_user: CurrentUser,
    project_id: str | None = None,
    team_id: str | None = None,
    mine: bool = False,
    include_assigned: bool = False,
    lapsed: bool = False,
    limit: LimitParam = 50,
) -> list[IssueResponse]:
    """What can I start right now (CHT-1245) -- the agent's first
    shell-out. A project's ``ready_statuses`` decides whether its backlog
    counts (CHT-2357), and its ``never_ready_labels`` keep tickets with
    one of them out (CHT-2150), except from whoever held it until their
    claim ran out (CHT-2547). Not directly routed here: canonical routes are the
    path-nested ``GET /projects/{project_id}/issues/ready`` and
    ``GET /teams/{team_id}/issues/ready`` in nested.py (CHT-1223's
    convention for new endpoints -- see nested.py's module docstring).

    ``mine``/``include_assigned`` resolve to the service's
    ``assignee_id`` filter convention (None = unassigned only, a user id
    = that principal only, "any" = no filter). ``lapsed`` asks for
    tickets whose holder's claim ran out, whoever the holder is (CHT-2010).
    """
    if mine + include_assigned + lapsed > 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Use only one of mine, include_assigned and lapsed",
        )

    if project_id:
        await visible_project(current_user, project_id)
    elif team_id:
        if not await can_read_team_data(current_user, team_id):
            raise await team_data_refused(current_user, team_id)
    else:
        raise HTTPException(status_code=400, detail="Must provide project_id or team_id")

    if mine:
        assignee_filter = current_user.id
    elif include_assigned or lapsed:
        assignee_filter = "any"
    else:
        assignee_filter = None

    issues = await ready_rules.list_ready_issues(
        project_id=project_id, team_id=team_id,
        assignee_id=assignee_filter, limit=limit, lapsed=lapsed, viewer_id=current_user.id,
    )
    return await issues_to_responses(issues)


async def _check_list_scope(
    current_user, *, project_id: str | None = None, team_id: str | None = None,
) -> str:
    """The issue list's access rule for a project or a team scope; returns
    the scope's team id. ``list_issues`` and ``query_issues`` (CHT-1718)
    both go through here, so a query sees exactly what a list would."""
    if project_id:
        return (await visible_project(current_user, project_id)).team_id
    if team_id:
        if not await can_read_team_data(current_user, team_id):
            raise await team_data_refused(current_user, team_id)
        return team_id
    raise HTTPException(status_code=400, detail="Must provide project_id or team_id")


@reads
async def query_issues(
    current_user: CurrentUser,
    project_id: str | None = None,
    team_id: str | None = None,
    where: str | None = None,
    filter_json: str | None = None,
    order: str | None = None,
    skip: SkipParam = 0,
    limit: LimitParam = 100,
) -> IssueQueryResponse:
    """Run an issue query (CHT-1718). Not routed here: the routes are
    ``GET /projects/{project_id}/issues/query`` and
    ``GET /teams/{team_id}/issues/query`` in nested.py.

    ``where`` is the text form and ``filter_json`` the structure as JSON
    (``app.schemas.issue_query``); when both are given they are ANDed.
    ``order`` is ``field,-field`` (``-`` for descending). Scope and access
    are the issue list's (``_check_list_scope``). A query that does not
    parse, fails validation, or names a user/label/sprint/project/issue
    that is not there is a 400 whose detail says which.
    """
    if skip < 0 or not 1 <= limit <= 1000:
        raise HTTPException(status_code=400, detail="skip must be >= 0 and limit 1..1000")
    scope_team_id = await _check_list_scope(current_user, project_id=project_id, team_id=team_id)

    try:
        query = issue_query.build_query(where=where, filter_json=filter_json, order=order)
    except issue_query.QueryError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from None

    # Lazy auto-release of expired claim leases (CHT-1246), as list_issues does.
    if project_id:
        await claim_leases.release_expired_leases(project_id=project_id)
        project_ids = [project_id]
    else:
        await claim_leases.release_expired_leases(team_id=scope_team_id)
        project_ids = [p.id for p in await OxydeProject.objects.filter(team_id=scope_team_id).all()]

    scope = issue_query.QueryScope(user=current_user, team_id=scope_team_id, project_ids=project_ids)
    try:
        issues, total = await issue_query.run_query(query, scope, skip=skip, limit=limit)
    except issue_query.QueryError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from None

    return IssueQueryResponse(
        query=query,
        where=issue_query.render_where(query.filter),
        order=issue_query.render_order(query.order_by),
        total=total,
        skip=skip,
        limit=limit,
        issues=await issues_to_responses(issues),
    )


@router.get("", response_model=list[IssueResponse])
@reads
async def list_issues(
    current_user: CurrentUser,
    project_id: str | None = None,
    sprint_id: str | None = None,
    assignee_id: str | None = None,
    team_id: str | None = None,
    parent_id: str | None = None,
    # Query metadata lives in Annotated so the Python default is a real
    # value: this function is also called in-process (the MCP tools,
    # ADR-0005) where a bare Query(None) default would be a live,
    # truthy Query object instead of None (CHT-1375).
    statuses: Annotated[list[IssueStatus] | None, Query(alias="status")] = None,
    priorities: Annotated[list[IssuePriority] | None, Query(alias="priority")] = None,
    issue_type: Annotated[IssueType | None, Query(alias="issue_type")] = None,
    labels: Annotated[list[str] | None, Query(alias="label")] = None,
    label_match: Annotated[str, Query(pattern="^(all|any)$")] = "all",
    exclude_labels: Annotated[list[str] | None, Query(alias="exclude_label")] = None,
    exclude_statuses: Annotated[list[IssueStatus] | None, Query(alias="exclude_status")] = None,
    exclude_priorities: Annotated[list[IssuePriority] | None, Query(alias="exclude_priority")] = None,
    exclude_issue_types: Annotated[list[IssueType] | None, Query(alias="exclude_issue_type")] = None,
    exclude_assignee_ids: Annotated[list[str] | None, Query(alias="exclude_assignee_id")] = None,
    search: Annotated[str | None, Query(min_length=1, max_length=200)] = None,
    sort_by: Annotated[str | None, Query(pattern="^(created|updated|priority|status|title|estimate|random)$")] = None,
    order: Annotated[str | None, Query(pattern="^(asc|desc)$")] = None,
    fields: Annotated[str | None, Query(pattern="^(full|list)$")] = None,
    skip: SkipParam = 0,
    limit: LimitParam = 1000,
) -> list[IssueResponse]:
    """List issues with filters. Pass multiple status/priority/label values to filter by multiple values.

    ``fields=list`` returns the compact shape a list view needs (CHT-1893):
    the same rows with ``description`` null, since a list never shows it
    and it is most of a row's bytes. ``full`` (the default) returns every
    field.

    ``label_match`` controls multi-``label`` semantics: ``all`` (default —
    issue must carry every named label; the CLI's documented contract) or
    ``any`` (issue must carry at least one; used by the web UI's
    multi-select filter).

    Exclude filters (``exclude_label``, ``exclude_status``, ``exclude_priority``,
    ``exclude_issue_type``, ``exclude_assignee_id``) remove matching issues
    from the result. For labels, an issue is excluded if it carries any of
    the named labels. Use ``exclude_assignee_id=unassigned`` to hide
    issues with no assignee.

    All filter parameters work consistently whether querying by project_id or team_id.
    """
    team_service = TeamService()

    # Validate access and determine scope
    if project_id:
        await _check_list_scope(current_user, project_id=project_id)

        # Lazy auto-release of expired claim leases (CHT-1246) before
        # listing, so a just-expired lease's issue shows up correctly
        # released rather than still IN_PROGRESS in this same response.
        await claim_leases.release_expired_leases(project_id=project_id)

        # Use unified list_issues with project scope
        issues = await issue_lists.list_issues(
            project_id=project_id,
            skip=skip,
            limit=limit,
            statuses=statuses,
            priorities=priorities,
            issue_type=issue_type,
            sprint_id=sprint_id,
            parent_id=parent_id,
            assignee_id=assignee_id,
            search=search,
            sort_by=sort_by,
            order=order,
            label_names=labels,
            label_match=label_match,
            exclude_label_names=exclude_labels,
            exclude_statuses=exclude_statuses,
            exclude_priorities=exclude_priorities,
            exclude_assignee_ids=exclude_assignee_ids,
            exclude_issue_types=exclude_issue_types,
        )
    elif team_id:
        await _check_list_scope(current_user, team_id=team_id)

        # Lazy auto-release of expired claim leases (CHT-1246), team-wide.
        await claim_leases.release_expired_leases(team_id=team_id)

        # Use unified list_issues with team scope
        issues = await issue_lists.list_issues(
            team_id=team_id,
            skip=skip,
            limit=limit,
            statuses=statuses,
            priorities=priorities,
            issue_type=issue_type,
            sprint_id=sprint_id,
            parent_id=parent_id,
            assignee_id=assignee_id,
            search=search,
            sort_by=sort_by,
            order=order,
            label_names=labels,
            label_match=label_match,
            exclude_label_names=exclude_labels,
            exclude_statuses=exclude_statuses,
            exclude_priorities=exclude_priorities,
            exclude_assignee_ids=exclude_assignee_ids,
            exclude_issue_types=exclude_issue_types,
        )
    elif sprint_id:
        # Sprint-only query: check access via sprint -> project -> team
        sprint, _project = await visible_sprint(current_user, sprint_id)
        # Lazy lease sweep (CHT-1246, PR #217 review finding 3): the web
        # UI's sprint board queries by sprint_id alone, so without this a
        # stale claim could sit on the board indefinitely.
        await claim_leases.release_expired_leases(project_id=sprint.project_id)
        issues = await issue_lists.list_by_sprint(
            sprint_id, skip, limit, issue_type=issue_type, sort_by=sort_by, order=order
        )
    elif assignee_id:
        # Assignee-only query: scope to user's accessible teams, and a
        # project-scoped agent to its own project (CHT-1780).
        confine_to = confined_project_id(current_user)
        if current_user.is_agent:
            # Every agent carries its team, a project-scoped one its
            # project's (CHT-1837).
            team_ids = [current_user.agent_team_id] if current_user.agent_team_id else []
        else:
            user_teams = await team_service.get_user_teams(current_user.id)
            team_ids = [t.id for t in user_teams]
        if not team_ids:
            issues = []
        else:
            # Lazy lease sweep (CHT-1246, PR #217 review finding 3):
            # `issue mine` queries by assignee alone -- an agent checking
            # its own claims must not see a phantom in_progress issue
            # whose lease already lapsed server-side (it is still its,
            # back in todo: CHT-2009).
            if confine_to:
                await claim_leases.release_expired_leases(project_id=confine_to)
            else:
                for tid in team_ids:
                    await claim_leases.release_expired_leases(team_id=tid)
            issues = await issue_lists.list_by_assignee(
                assignee_id, skip, limit,
                statuses=statuses, priorities=priorities, issue_type=issue_type, team_ids=team_ids,
                sort_by=sort_by, order=order, project_id=confine_to,
            )
    else:
        raise HTTPException(
            status_code=400,
            detail="Must provide project_id, team_id, sprint_id, or assignee_id",
        )

    responses = await issues_to_responses(issues)
    if fields == "list":
        responses = [r.model_copy(update={"description": None}) for r in responses]
    return responses


@router.get("/query/fields", response_model=IssueQueryFieldsResponse)
@reads
async def get_issue_query_fields(current_user: CurrentUser) -> IssueQueryFieldsResponse:
    """The issue query's vocabulary (CHT-1783): each field with its value
    kind and operators, each operator's arity and text form, the enum
    values, the order fields and the caps. It is what a query builder
    needs to build its row editors, served from the allow-list the query
    endpoints validate against. It is the same for every caller and
    holds no data, so any signed-in caller may read it."""
    return issue_query.vocabulary()


@router.get("/search", response_model=list[IssueResponse])
@reads
async def search_issues(
    team_id: str,
    q: Annotated[str, Query(min_length=1, max_length=200)],
    current_user: CurrentUser,
    project_id: str | None = None,
    issue_status: IssueStatus | None = None,
    skip: SkipParam = 0,
    limit: LimitParam = 50,
    statuses: Annotated[list[IssueStatus] | None, Query(alias="status")] = None,
):
    """Search issues by title, description, or identifier.

    ``status`` filters by status and may be repeated, as on every list;
    ``issue_status`` is its older name here, for one value, and counts
    only without ``status`` (CHT-2483).

    If project_id is provided, only search within that project.
    Otherwise, search across all projects in the team.
    """
    # With project_id this is a project search, which project access
    # covers (a project-scoped agent's own, CHT-1780), pinned to the URL's
    # team (CHT-1807); without one it is team-wide.
    if project_id:
        await project_filter_in_team(
            current_user, project_id, team_id, elsewhere_detail="Project not found in this team",
        )
    elif not await can_read_team_data(current_user, team_id):
        raise await team_data_refused(current_user, team_id)

    wanted = statuses or ([issue_status] if issue_status else None)
    issues = await issue_lists.search(team_id, q, skip, limit, project_id=project_id, statuses=wanted)
    return await issues_to_responses(issues)


# How long one POST /issues/batch goes on, standing in line included, before
# it answers for the rest that they were not reached: clients give up at
# 30 s or later, and would lose every answer.
BATCH_SECONDS = 20.0


@router.post("/batch", response_model=IssueBatchResponse)
@writes("issue.update_fields", "issue.update_status", "issue.close", "issue.assign", "issue.lease", "label.apply", "label.remove", "sprint.modify", "ritual.attest", "ritual.approve")
async def change_issues(batch: IssueBatchRequest, current_user: CurrentUser, request: Request) -> IssueBatchResponse:
    """Change many tickets in one call, each with an answer of its own
    (CHT-2551).

    Each change is what ``PATCH /issues/{id}`` takes. They are done in the
    order sent, each saved or refused by itself, and other people's writes
    go in between: the answer is 200 even when every one was refused. So
    closing many can go over the sprint's budget partway, and the rest are
    then refused as sprint_in_arrears.

    Give each change a ``key``, as a PATCH's ``Idempotency-Key``: after a
    lost answer, send it again with the same key, alone or in any batch.
    That header on this call does nothing.

    A result has a PATCH's status and body, not its headers; ``replayed``
    is its ``Idempotent-Replayed``. On a busy server the call stops, and
    the changes it did not get to have status 503: send those again.
    """
    sent = json.loads(await request.body())["changes"]
    results: list[IssueChangeResult] = []
    stop_at = time.monotonic() + BATCH_SECONDS
    busy = False
    for change, raw in zip(batch.changes, sent):
        result = IssueChangeResult(issue_id=change.issue_id, saved=False, status=status.HTTP_200_OK)
        results.append(result)
        left = stop_at - time.monotonic()
        try:
            if busy or left <= 0:
                raise write_queue.WriterBusy("not reached")
            answer, result.replayed = await do_once(
                request, current_user.id, change.key, method="PATCH", path=f"/api/issues/{change.issue_id}",
                body=raw["update"], do=partial(update_issue, change.issue_id, change.update, current_user),
                wait=min(left, write_queue.MAX_WAIT_SECONDS),
            )
            result.saved = True
        except HTTPException as e:
            refusal = e
            result.replayed = REPLAYED_HEADER in (e.headers or {})
        except Exception as e:
            busy = write_queue.is_busy(e)
            if busy:
                refusal = HTTPException(
                    status.HTTP_503_SERVICE_UNAVAILABLE, IDEMPOTENCY_BUSY if change.key else _NOT_REACHED)
            else:
                logger.exception("Could not change issue %s in a batch", change.issue_id)
                refusal = HTTPException(status.HTTP_500_INTERNAL_SERVER_ERROR, "Internal server error")
        if result.saved:
            try:
                result.issue = IssueUpdateResponse.model_validate(answer)
            except ValidationError:  # kept by an earlier version, with another shape
                if not result.replayed:
                    raise
        else:
            result.status = refusal.status_code
            body = error_body(refusal.status_code, refusal.detail)
            result.detail, result.error = body["detail"], ErrorSummary(**body["error"])
    return IssueBatchResponse(results=results)


_NOT_REACHED = {
    "error_code": write_queue.BUSY_DETAIL["error_code"],
    "message": "The server is busy with other writes. This change was not saved; try again shortly.",
}


@router.post("/batch-update", response_model=list[IssueResponse])
@writes("issue.update_fields", "label.apply", "label.remove")
async def batch_update_issues(
    batch_in: IssueBatchUpdate,
    current_user: CurrentUser,
):
    """Batch update multiple issues with safe fields (priority, estimate, labels).

    Does NOT support status, assignee, or sprint changes, which require
    per-issue validation. Use the single-issue PATCH endpoint for those.
    """
    issue_service = IssueService()

    # Deduplicate issue IDs
    unique_ids = list(dict.fromkeys(batch_in.issue_ids))

    # Bulk fetch all issues, and the projects they are in
    issue_list = await Issue.objects.filter(id__in=unique_ids).join("creator").all()
    project_ids = list({iss.project_id for iss in issue_list})
    project_list = await OxydeProject.objects.filter(id__in=project_ids).all()
    # Access per distinct project (not per issue). An issue the caller
    # cannot see is reported as missing, with the missing ones, so the
    # answer does not say which ids exist elsewhere (CHT-1785).
    projects = {p.id: p for p in project_list if await can_see_project(current_user, p)}
    issues = {iss.id: iss for iss in issue_list if iss.project_id in projects}

    if len(issues) != len(unique_ids):
        missing = set(unique_ids) - set(issues.keys())
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Issues not found: {missing}",
        )

    label_ids = await label_service.label_ids_by_issue(list(issues))
    for issue in issues.values():
        await authorize(issue_batch_update_actions(batch_in, IssueState.of(issue, label_ids[issue.id])), issue)

    # All issues must belong to the same team for label validation
    team_ids = {p.team_id for p in projects.values()}
    if len(team_ids) != 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="All issues in a batch must belong to the same team",
        )
    team_id = team_ids.pop()

    # Label ids the caller cannot see answer like missing ones (CHT-1785),
    # before the service gets a chance to say anything about them.
    for ids in (batch_in.label_ids, batch_in.add_label_ids):
        if ids:
            await _validate_labels(current_user, list(dict.fromkeys(ids)), team_id)

    # Build update dict from safe fields only
    update_data = {}
    for field in ("priority", "estimate"):
        value = getattr(batch_in, field)
        if value is not None:
            update_data[field] = value

    try:
        updated = await issue_service.batch_update(
            list(issues.values()), update_data,
            label_ids=batch_in.label_ids,
            add_label_ids=batch_in.add_label_ids,
            team_id=team_id,
            user_id=current_user.id,
        )
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )

    responses = await issues_to_responses(updated)
    for resp in responses:
        await broadcast_issue_event(team_id, "updated", resp.model_dump(mode="json"), project_id=resp.project_id)
        await broadcast_activity_event(team_id, "created", {"issue_id": resp.id}, project_id=resp.project_id)
    return responses


# Activities

# How deep the activity feed pages (CHT-2244 review): each request reads
# skip + limit rows from each source, so skip is bounded. `chaotic await`
# pages at most 10 x 200 rows deep in one poll.
MAX_FEED_SKIP = 5000


@router.get("/activities", response_model=list[IssueActivityFeedResponse])
@reads
async def list_team_activities(
    team_id: str,
    current_user: CurrentUser,
    skip: Annotated[int, Query(ge=0, le=MAX_FEED_SKIP)] = 0,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    project_id: str | None = None,
    issue_id: str | None = None,
    document_id: str | None = None,
    since: datetime | None = None,
    for_me: bool = False,
    user_id: str | None = None,
) -> list[IssueActivityFeedResponse]:
    """List recent activities for a team (issues and documents), newest first.

    ``user_id`` keeps one principal's rows, with whom each of their
    comments was addressed to (``recipients``): an agent's logbook
    (CHT-2252). A principal outside the team simply has no rows here.

    A poll (``since``) by an agent names where it is listening: the
    issue, or else the project. It is noted in this process's memory
    (``app.services.presence``), never the database (CHT-2252).

    Optionally narrowed to a project; to one issue (``issue_id``: that
    issue's activities only) or one document (``document_id``); and to
    rows created at or after ``since`` (ISO 8601; encode a ``+`` offset as
    %2B, or use ``Z``). `chaotic await issue X` passes
    the issue and its poll floor, so a poll reads that one issue's new
    rows instead of the whole project's feed (CHT-2244). A server that
    predates these filters ignores them, and await still filters
    client-side.

    ``for_me`` keeps only issue comments addressed to the caller or to
    nobody: an @mention that reached them, or no @mention that reached
    anyone (a broadcast). It is what `chaotic await issue X --for-me`
    asks for, so a lane on a channel ticket wakes for its own messages
    and for announcements, not for every other lane's (CHT-2248). Who a
    comment reached is what was recorded when it was posted (CHT-2247).
    """
    if issue_id and document_id:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Pass issue_id or document_id, not both",
        )
    if since is not None and since.tzinfo is None:
        since = since.replace(tzinfo=timezone.utc)
    sprint_service = SprintService()
    document_service = DocumentService()

    # As in search_issues: project access for one project's feed (what a
    # project-scoped agent's `chaotic await` polls), team access for the
    # team's (CHT-1780).
    if project_id:
        await project_filter_in_team(
            current_user, project_id, team_id, elsewhere_detail="Project not found",
        )
    elif not await can_read_team_data(current_user, team_id):
        raise await team_data_refused(current_user, team_id)

    # Bounded lazy lease sweep (CHT-1246, PR #217 review finding 2).
    # This is the read every waiter funnels through: `chaotic await`
    # polls this feed, and the web UI's dashboard fetches it -- so
    # running the sweep here is what lets an expired lease's
    # LEASE_EXPIRED activity appear *because* something is waiting for
    # it, with no third-party issue reads required. Cheap: the scan is
    # backed by migration 0011's partial index and capped by scan_limit.
    await claim_leases.release_expired_leases(team_id=team_id)

    # Fetch both issue and document activities (CHT-639), merge, sort,
    # then page. Each source must supply its first skip + limit rows: the
    # page could be drawn entirely from either. (This used to fetch
    # limit * 2 from each, so pages past that depth came back short or
    # empty, CHT-2246.) A one-issue or one-document feed reads one side.
    # Rows are ordered by (created_at, id), here and in both sources, so
    # equal timestamps page deterministically.
    # After the access checks above: a refused poll records nothing.
    if since is not None and current_user.is_agent:
        presence.record(
            current_user.id, team_id, issue_id=issue_id, project_id=project_id, document_id=document_id,
        )

    window = skip + limit
    issue_rows = [] if document_id else await issue_history.list_team_activities(
        team_id, 0, window, project_id=project_id, issue_id=issue_id, since=since,
        addressed_to=current_user.id if for_me else None, user_id=user_id,
    )
    doc_rows = [] if issue_id or for_me else await document_service.list_team_activities(
        team_id, 0, window, project_id=project_id, document_id=document_id, since=since,
        user_id=user_id,
    )
    merged = [(ensure_utc(a.created_at), a.id, False, a) for a in issue_rows]
    merged += [(ensure_utc(a.created_at), a.id, True, a) for a in doc_rows]
    merged.sort(key=lambda row: (row[0], row[1]), reverse=True)
    page = merged[skip:skip + limit]

    # Everything below is per row of the page only, not the whole window.
    issue_activities = [a for _, _, is_doc, a in page if not is_doc]
    doc_activities = [a for _, _, is_doc, a in page if is_doc]

    # Batch lookup sprint names for sprint-related activities
    sprint_ids = set()
    moved_to_sprint_val = ActivityType.MOVED_TO_SPRINT.value
    removed_from_sprint_val = ActivityType.REMOVED_FROM_SPRINT.value
    for a in issue_activities:
        act_type = _activity_type_value(a.activity_type, ActivityType)
        if act_type == moved_to_sprint_val and a.new_value:
            sprint_ids.add(a.new_value)
        elif act_type == removed_from_sprint_val and a.old_value:
            sprint_ids.add(a.old_value)
    sprint_names = await _visible_sprint_names(current_user, sprint_ids, sprint_service)

    def get_sprint_name(activity):
        """Get sprint name for sprint-related activities."""
        act_type = _activity_type_value(activity.activity_type, ActivityType)
        if act_type == moved_to_sprint_val:
            return sprint_names.get(activity.new_value)
        elif act_type == removed_from_sprint_val:
            return sprint_names.get(activity.old_value)
        return None

    # A session identity's address hides with its external_ref (CHT-1864).
    emails = await shown_emails(current_user, [a.user for a in issue_activities + doc_activities])

    # A logbook shows whom each comment reached, and the comment as it is
    # now: rows of comments edited or deleted before CHT-2255 still have
    # the first text (PR #645 review 5). A poll asks for neither.
    comment_ids = [a.comment_id for a in issue_activities if a.comment_id] if user_id else []
    reached = await issue_comments.comment_recipients(comment_ids) if comment_ids else {}
    live = {
        c["id"]: c["content"] for c in await OxydeIssueComment.objects.filter(id__in=comment_ids)
        .values("id", "content").all()
    } if comment_ids else {}

    def body(a):
        if not (user_id and a.comment_id):
            return a.new_value
        return live.get(a.comment_id)  # None: the comment was deleted

    def issue_response(a) -> IssueActivityFeedResponse:
        return IssueActivityFeedResponse(
            id=a.id,
            issue_id=a.issue_id,
            issue_identifier=a.issue.identifier if a.issue else None,
            issue_title=a.issue.title if a.issue else None,
            user_id=a.user_id,
            user_name=a.user.name if a.user else None,
            user_email=emails.get(a.user.id) if a.user else None,
            activity_type=_activity_type_value(a.activity_type, ActivityType),
            field_name=a.field_name,
            old_value=a.old_value,
            new_value=body(a),
            sprint_name=get_sprint_name(a),
            comment_id=a.comment_id,
            recipients=[CommentRecipient(id=rid, name=name) for rid, name in reached.get(a.comment_id, [])],
            created_at=ensure_utc(a.created_at),
        )

    def doc_response(a) -> IssueActivityFeedResponse:
        return IssueActivityFeedResponse(
            id=a.id,
            document_id=a.document_id,
            document_title=a.document_title or (a.document and a.document.title),
            document_icon=a.document_icon or (a.document and a.document.icon),
            user_id=a.user_id,
            user_name=a.user and a.user.name,
            user_email=emails.get(a.user.id) if a.user else None,
            activity_type=_activity_type_value(a.activity_type, DocumentActivityType),
            created_at=ensure_utc(a.created_at),
        )

    return await fill_principals([
        doc_response(a) if is_doc else issue_response(a) for _, _, is_doc, a in page
    ])


@router.get("/comments", response_model=list[TeamCommentResponse])
@reads
async def list_team_comments(
    team_id: str,
    current_user: CurrentUser,
    project_id: str | None = None,
    skip: Annotated[int, Query(ge=0, le=MAX_PAGE_NUMBER)] = 0,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> list[TeamCommentResponse]:
    """List recent comments for a team (both issue and document comments).

    ``project_id`` narrows the feed to one project's issues and documents.
    That is the project-confined path, as in ``list_documents``: project
    access is enough, so a project-scoped agent (refused the team-wide
    feed, CHT-1780) can read its own project's comments (CHT-1952). A
    project the caller sees in another team answers 404, as on the
    activity feed beside it.
    """
    document_service = DocumentService()

    if project_id:
        await project_filter_in_team(
            current_user, project_id, team_id, elsewhere_detail="Project not found",
        )
    elif not await can_read_team_data(current_user, team_id):
        raise await team_data_refused(current_user, team_id)

    # Fetch skip + limit from each source to handle worst case where
    # all top results come from one source
    fetch_count = skip + limit
    on_issues = await issue_comments.list_team_comments(team_id, 0, fetch_count, project_id=project_id)
    doc_comments = await document_service.list_team_comments(team_id, 0, fetch_count, project_id=project_id)

    # Convert to unified response format
    issue_responses = [
        TeamCommentResponse(
            id=c.id,
            source_type="issue",
            issue_id=c.issue_id,
            issue_identifier=issue.identifier if issue else None,
            issue_title=issue.title if issue else None,
            author_id=c.author_id,
            author_name=c.author.name if c.author else None,
            content=c.content,
            created_at=ensure_utc(c.created_at),
            updated_at=ensure_utc(c.updated_at),
        )
        for c, issue in on_issues
    ]

    doc_responses = [
        TeamCommentResponse(
            id=c.id,
            source_type="document",
            document_id=c.document_id,
            document_title=doc.title if doc else None,
            document_icon=doc.icon if doc else None,
            author_id=c.author_id,
            author_name=c.author.name if c.author else None,
            content=c.content,
            created_at=ensure_utc(c.created_at),
            updated_at=ensure_utc(c.updated_at),
        )
        for c, doc in doc_comments
    ]

    # Merge and sort by created_at descending
    all_comments = issue_responses + doc_responses
    all_comments.sort(key=lambda x: x.created_at, reverse=True)

    # Apply pagination
    return await fill_principals(all_comments[skip:skip + limit])


@router.get("/identifier/{identifier}", response_model=IssueResponse)
@reads
async def get_issue_by_identifier(
    identifier: str, current_user: CurrentUser
) -> IssueResponse:
    """Get issue by identifier (e.g., PRJ-123)."""
    # Out of scope answers like missing: no identifier oracle (CHT-809,
    # CHT-1785).
    issue, _project = await visible_issue_by_identifier(current_user, identifier)

    # Lazy auto-release of an expired claim lease (CHT-1246): an issue
    # read is one of the surfaces that must never keep surfacing a
    # crashed agent's stale claim.
    issue = await claim_leases.release_lease_if_expired(issue)

    return await issue_response(issue)


@router.get("/{issue_id}", response_model=IssueResponse)
@reads
async def get_issue(issue_id: str, current_user: CurrentUser) -> IssueResponse:
    """Get issue by ID."""
    issue, project = await visible_issue(current_user, issue_id)

    # Lazy auto-release of an expired claim lease (CHT-1246).
    issue = await claim_leases.release_lease_if_expired(issue)

    return await issue_response(issue)


@router.patch("/{issue_id}", response_model=IssueUpdateResponse)
@writes("issue.update_fields", "issue.update_status", "issue.close", "issue.assign", "issue.lease", "label.apply", "label.remove", "sprint.modify", "ritual.attest", "ritual.approve")
@idempotent
async def update_issue(
    issue_id: str,
    issue_in: IssueUpdate,
    current_user: CurrentUser,
) -> IssueUpdateResponse:
    """Update an issue.

    Closing one also reports what that leaves open (CHT-1901, CHT-1884):
    ``parent_prompt`` when it was the last open child of an open parent,
    ``open_children`` when it still has open children.

    ``attest`` (CHT-1472) attests ticket rituals and updates the issue as
    one write: a refusal undoes both. One kind of refusal keeps the
    attestations, naming them in its ``attested``: when all that is left
    is for a person to approve or complete, since that request is what
    the person answers.

    ``expect`` (CHT-2549) saves only if the fields it names still hold
    what the caller last saw. If one does not, nothing is saved, and the
    409 ``changed_since`` has ``changed``, their names, and ``issue``, the
    ticket as it is now. A server from before CHT-2549 ignores ``expect``
    and saves.
    """
    expect = issue_in.expect
    issue_in = issue_in.model_copy(update={"expect": None})
    issue_in.model_fields_set.discard("expect")
    if expect is None:
        return await _attest_or_update(issue_id, issue_in, current_user)
    refusal = None
    # One transaction, so nobody changes the ticket between the look and
    # the write.
    async with atomic():
        await take_writer_lock()
        issue, _project = await visible_issue(current_user, issue_id)
        try:
            # As a read does, so it is compared as the caller would see it.
            await _refuse_if_changed(await claim_leases.release_lease_if_expired(issue), expect)
            response = await _attest_or_update(issue_id, issue_in, current_user)
        except HTTPException as e:
            if e.status_code >= status.HTTP_500_INTERNAL_SERVER_ERROR:
                raise
            # What a refusal leaves behind stays, as without `expect`: the
            # request for an approval, say, or a lapsed claim let go.
            refusal = e
    if refusal is not None:
        raise refusal
    return response


async def _refuse_if_changed(issue, expect: IssueExpect) -> None:
    now = issue_to_response(issue)
    holds, saw = now.model_dump(), expect.model_dump(exclude_unset=True)
    holds["label_ids"] = {label.id for label in now.labels}
    if "label_ids" in saw:
        saw["label_ids"] = set(saw["label_ids"] or [])
    if "due_date" in saw:
        saw["due_date"] = ensure_utc(saw["due_date"])
    changed = sorted(field for field, value in saw.items() if value != holds[field])
    if not changed:
        return
    raise HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail={
            "error_code": "changed_since",
            "message": (
                f"{issue.identifier} has changed since you last saw it "
                f"({', '.join(changed)}). Nothing was saved."
            ),
            "changed": changed,
            "issue": (await issue_response(issue)).model_dump(mode="json"),
        },
    )


async def _attest_or_update(issue_id: str, issue_in: IssueUpdate, current_user) -> IssueUpdateResponse:
    if not issue_in.attest:
        return await _update_issue(issue_id, issue_in, current_user)
    try:
        return await _attest_and_update(issue_id, issue_in, current_user)
    except _NotRecorded as e:
        # Said from what the rollback left, not from the rows it undid.
        original = e.refusal.error
        original.rituals = original.rituals + [r for r in e.recorded if r.id not in {p.id for p in original.rituals}]
        original.answered_rejection_ids = set()
        refusal = await _rituals_refusal(original)
        refusal.detail["attested"] = []
        refusal.detail["message"] += " Nothing was recorded, the notes sent with this included: send them all together."
        raise refusal from e


class _RitualsPending(HTTPException):
    """The 409 for a claim or close its rituals still hold, with the
    service ``error`` it was made from."""
    error: TicketRitualsError | ClaimRitualsError


class _NotRecorded(Exception):
    """Undoes an attest-and-update that left rituals unattested."""
    def __init__(self, refusal: _RitualsPending, recorded: list):
        self.refusal, self.recorded = refusal, recorded


async def _attest_and_update(issue_id: str, issue_in: IssueUpdate, current_user) -> IssueUpdateResponse:
    refusal = None
    async with atomic():
        issue, _project = await visible_issue(current_user, issue_id)
        if issue_in.status is None:
            # As attesting on its own route: it may claim or close the
            # ticket for whoever asked. The other fields go first, so a
            # close charges the estimate sent with it.
            warnings = []
            if issue_in.model_fields_set - {"attest"}:
                warnings = (await _update_issue(issue_id, issue_in, current_user)).warnings
            _, awaiting, unmoved = await _attest_by_name(issue, issue_in.attest, current_user)
            issue, _project = await visible_issue(current_user, issue_id)
            response = IssueUpdateResponse(**(await issue_response(issue)).model_dump(), warnings=[*warnings, *unmoved])
        else:
            held: list = []
            abandoned = await _abandoned_intent_ids(issue, current_user)
            token = held_intents.set(held)
            try:
                recorded, awaiting, _ = await _attest_by_name(issue, issue_in.attest, current_user)
                await _settle_held_intents(issue, held, abandoned, issue_in.status, current_user)
                if (
                    issue_in.status == IssueStatus.IN_PROGRESS and "assignee_id" not in issue_in.model_fields_set
                    and any(i.limbo_type == LimboType.CLAIM and i.requested_by_id == current_user.id for i in held)
                    and await IssueService().claim_assigns(issue, current_user.id)
                ):
                    issue_in = issue_in.model_copy(update={"assignee_id": current_user.id})
                response = await _update_issue(issue_id, issue_in, current_user)
            except _RitualsPending as e:
                if e.detail.get("unattested"):
                    raise _NotRecorded(e, recorded) from e
                e.detail["attested"] = list(issue_in.attest)
                e.detail["message"] += (
                    f" Your attestations are recorded ({', '.join(issue_in.attest)}); the other fields were not changed."
                )
                refusal = e
            finally:
                held_intents.reset(token)
    if refusal is not None:
        raise refusal
    response.attested = list(issue_in.attest)
    response.awaiting_approval = awaiting or None
    return response


async def _attest_by_name(issue, attest: dict[str, str], current_user) -> tuple[list, list[str], list[str]]:
    """Attest (or, for a gate, complete) each named ritual pending on
    ``issue`` as its own route would. One attested already is passed over,
    so a call can be repeated. Returns the rituals recorded now, the
    names that wait for a person's approval, and what the answers should
    have set going and did not (CHT-2425)."""
    status_ = await rituals_api.get_pending_ticket_rituals(issue.id, current_user)
    pending = {r.name: r for r in status_.pending_rituals}
    completed = {r.name for r in status_.completed_rituals}
    unknown = [name for name in attest if name not in pending and name not in completed]
    if unknown:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "error_code": "ritual_not_pending",
                "message": (
                    f"Ritual {', '.join(map(repr, unknown))} is not a pending ticket ritual for {issue.identifier}. "
                    f"Pending: {', '.join(sorted(pending)) or 'none'}. No attestation or field was recorded."
                ),
            },
        )
    recorded, awaiting, unmoved = [], [], []
    for name, note in attest.items():
        ritual = pending.get(name)
        if ritual is None:
            continue
        attestation = ritual.attestation
        if attestation is None:
            gate = ritual.approval_mode == ApprovalMode.GATE
            record = rituals_api.complete_gate_ritual_for_issue if gate else rituals_api.attest_ritual_for_issue
            attestation = await record(ritual.id, issue.id, RitualAttestationCreate(note=note), current_user)
            unmoved += attestation.warnings
            recorded.append(await OxydeRitual.objects.get(id=ritual.id))
        if attestation.approved_at is None:
            awaiting.append(name)
    return recorded, awaiting, unmoved


async def _abandoned_intent_ids(issue, current_user) -> set[str]:
    """Other principals' open claims and closes that anyone may take over.
    Asked before attesting: one that waits on a person never lapses, and
    once its last ritual is attested it no longer looks like one."""
    return {
        i.id for i in await OxydeTicketLimbo.objects.filter(issue_id=issue.id, cleared_at=None).all()
        if i.requested_by_id != current_user.id and await waiting_move.is_stale(i)
    }


async def _settle_held_intents(issue, held: list, abandoned: set[str], new_status: IssueStatus, current_user) -> None:
    """The claims and closes this request's attestations completed, now
    that its own status moves the ticket. Another principal's is theirs to
    have: this request is refused, unless they have abandoned it."""
    for intent in held:
        if intent.requested_by_id != current_user.id and intent.id not in abandoned:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={
                    "error_code": "intent_in_flight",
                    "message": (
                        f"Someone else has already asked to {intent.limbo_type.value} {issue.identifier} and "
                        "waits on these rituals. Nothing was recorded. Send the attestations without a status "
                        "to complete theirs."
                    ),
                    "issue_id": issue.id,
                    "intent_type": intent.limbo_type.value,
                    "initiator_user_id": intent.requested_by_id,
                },
            )
        await waiting_move.end_held(issue, intent, new_status, current_user.id)


async def _rituals_refusal(e: TicketRitualsError | ClaimRitualsError) -> _RitualsPending:
    if isinstance(e, TicketRitualsError):
        detail = await _ritual_refusal_detail(e, "ticket_rituals_pending", "Ticket has pending rituals", "closing")
    else:
        detail = await _ritual_refusal_detail(
            e, "claim_rituals_pending",
            "Ticket was claimed before its review, and nobody has decided it yet"
            if isinstance(e, ClaimUnreviewedError) else "Ticket has pending claim rituals",
            e.verb,
        )
    refusal = _RitualsPending(status_code=status.HTTP_409_CONFLICT, detail=detail)
    refusal.error = e
    return refusal


async def _update_issue(
    issue_id: str, issue_in: IssueUpdate, current_user: CurrentUser,
) -> IssueUpdateResponse:
    """The update itself."""
    issue_service = IssueService()

    issue, project = await visible_issue(current_user, issue_id)
    label_ids = await ready_rules.label_ids_of(issue.id) if issue_in.label_ids is not None else ()
    await authorize(issue_update_actions(issue_in, IssueState.of(issue, label_ids), current_user.id), issue)
    old_status = issue.status
    old_work = (issue.owner_id, issue.assignee_id, issue.status)

    # Validate assignee, sprint, labels, parent if provided (CHT-293, CHT-294, CHT-296, CHT-295)
    await _validate_owner(issue_in.owner_id, project, issue.owner_id)
    if issue_in.assignee_id is not None:
        await _validate_assignee(issue_in.assignee_id, project.team_id, project.id, issue.assignee_id)
    if issue_in.sprint_id is not None:
        await _validate_sprint(current_user, issue_in.sprint_id, issue.project_id)
    if issue_in.label_ids is not None:
        await _validate_labels(current_user, issue_in.label_ids, project.team_id)
    if issue_in.parent_id is not None:
        await _validate_parent(current_user, issue_in.parent_id, issue.project_id, issue_id=issue_id)

    # Ritual/estimate exemption requires BOTH a human account AND an
    # interactive caller (CHT-1302, hybrid gate): see create_issue.
    # The request's actor is the one this route acts for; the guard on
    # current_user also holds for an in-process caller (PR #619 review).
    is_human_request = actor_is_human_request() and not current_user.is_agent

    warnings: list[str] = []
    try:
        issue = await issue_service.update(
            issue, issue_in, current_user.id, is_human_request=is_human_request, warnings=warnings,
        )
    except RequirementMissingError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )
    except SprintInLimboError as e:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=await _limbo_detail(e),
        )
    except SprintInArrearsError as e:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=_arrears_detail(e),
        )
    except (TicketRitualsError, ClaimRitualsError) as e:
        raise await _rituals_refusal(e) from e
    except IntentInFlightError as e:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error_code": "intent_in_flight",
                "message": str(e),
                "issue_id": e.issue_id,
                "intent_type": e.intent_type,
                "initiator_user_id": e.initiator_user_id,
            },
        )
    except IssueAlreadyClaimedError as e:
        # Self-claim lost -- either the fast-path guard (valid lease held
        # by someone else) or the CAS (raced another claimant and lost).
        # CHT-1246, PR #217 review finding 1.
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error_code": "already_claimed",
                "message": str(e),
                "issue_id": e.issue_id,
                "assignee_id": e.assignee_id,
            },
        )
    except ParentProjectChangedError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    except AssigneeChangedError as e:
        # Another request changed the assignee between our read and our
        # write (CHT-1832); same body as already_claimed, naming the
        # assignee the issue has now.
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error_code": "assignee_changed",
                "message": str(e),
                "issue_id": e.issue_id,
                "assignee_id": e.assignee_id,
            },
        )

    if (issue.owner_id, issue.assignee_id, issue.status) != old_work:
        # After the commit: the change stands whether or not they hear of it.
        try:
            await RitualService.ask_again(project.id, issue_id=issue.id)
        except Exception:
            logger.exception("Failed to ask who answers the reviews of issue=%s", issue.id)

    base = await issue_response(issue)
    # The warnings are the editor's alone: the broadcast sends `base`.
    response = IssueUpdateResponse(
        **base.model_dump(), **await _close_followups(issue, old_status), warnings=warnings,
    )

    # Auto-link cross-referenced issues when description changes (CHT-133)
    if issue_in.description is not None:
        try:
            await issue_relations.create_cross_references(
                issue.id, issue_in.description, project_id=confined_project_id(current_user),
            )
        except Exception:
            logger.warning("Failed to create cross-references for issue %s", issue.id, exc_info=True)

    # Broadcast real-time updates
    await broadcast_issue_event(project.team_id, "updated", base.model_dump(mode="json"), project_id=project.id)
    await broadcast_activity_event(project.team_id, "created", {"issue_id": issue.id}, project_id=project.id)

    return response


@router.delete("/{issue_id}", status_code=status.HTTP_204_NO_CONTENT)
@writes("issue.delete")
async def delete_issue(issue_id: str, current_user: CurrentUser):
    """Delete an issue."""
    issue_service = IssueService()

    issue, project = await visible_issue(current_user, issue_id)
    await authorize("issue.delete", issue)

    # Broadcast before deleting (need the ID)
    # Title and actor let the web toast say what went and who did it (CHT-2034).
    await broadcast_issue_event(
        project.team_id,
        "deleted",
        {
            "id": issue.id,
            "identifier": issue.identifier,
            "title": issue.title,
            "deleted_by_id": current_user.id,
            "deleted_by_name": current_user.name,
        },
        project_id=project.id,
    )

    await issue_service.delete(issue, actor_id=current_user.id)


@router.post("/{issue_id}/move", response_model=IssueMoveResponse)
@writes("issue.move")
async def move_issue_to_project(
    issue_id: str, body: IssueMoveRequest, current_user: CurrentUser,
) -> IssueMoveResponse:
    """Move an issue, and with ``with_children`` its descendants, to another
    project of the same team (CHT-2106). Each moved issue is renumbered in
    the target; its old identifier keeps resolving to it. ``dry_run``
    reports the plan and writes nothing."""
    issue, source = await visible_issue(current_user, issue_id)
    target = await visible_project(current_user, body.project_id)
    # Taken out of one project and put into the other, each issue that goes.
    needs = [Need("issue.move"), Need("issue.move", moves_to_project=True, project_id=target.id)]
    try:
        plan = await move_issue(
            issue, source, target, current_user.id,
            with_children=body.with_children, dry_run=body.dry_run,
            ask=lambda moving: authorize(needs, moving),
        )
    except IssueMoveError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    return IssueMoveResponse(**plan.as_dict())


# Labels
@router.post("/{issue_id}/labels", response_model=IssueResponse)
@writes("label.apply")
async def add_label_to_issue(
    issue_id: str,
    body: AddLabelRequest,
    current_user: CurrentUser,
) -> IssueResponse:
    """Add a label to an issue."""
    issue, project = await visible_issue(current_user, issue_id)

    # Another team's label answers like a missing one (CHT-1785).
    label = await label_service.get_label_by_id(body.label_id)
    if not await can_see_label(current_user, label):
        raise not_found("Label not found")

    if label.team_id != project.team_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Label does not belong to this team",
        )
    await authorize(Need("label.apply", label_ids=frozenset({label.id})), issue)

    issue = await label_service.add_label_to_issue(issue, label)
    response = await issue_response(issue)
    await broadcast_issue_event(project.team_id, "updated", response.model_dump(mode="json"), project_id=project.id)
    return response


@router.delete("/{issue_id}/labels/{label_id}", response_model=IssueResponse)
@writes("label.remove")
async def remove_label_from_issue(
    issue_id: str,
    label_id: str,
    current_user: CurrentUser,
) -> IssueResponse:
    """Remove a label from an issue."""
    issue, project = await visible_issue(current_user, issue_id)

    # Another team's label answers like a missing one (CHT-1785).
    label = await label_service.get_label_by_id(label_id)
    if not await can_see_label(current_user, label):
        raise not_found("Label not found")

    if label.team_id != project.team_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Label does not belong to this team",
        )
    await authorize(Need("label.remove", label_ids=frozenset({label.id})), issue)

    issue = await label_service.remove_label_from_issue(issue, label)
    response = await issue_response(issue)
    await broadcast_issue_event(project.team_id, "updated", response.model_dump(mode="json"), project_id=project.id)
    return response


@router.get("/{issue_id}/epic-overview", response_model=EpicOverviewResponse)
@reads
async def get_epic_overview(
    issue_id: str,
    current_user: CurrentUser,
    activity_skip: Annotated[int, Query(ge=0, le=MAX_PAGE_NUMBER)] = 0,
    activity_limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> EpicOverviewResponse:
    """The epic-wide picture for its page (CHT-2097): every ticket under
    the issue, at any depth, with its nearest epic and the sprint it
    closed in; the documents linked to the issue or anything under it;
    and the activity across all of it, newest first, a page at a time.
    Works for any issue with children, not only an epic."""
    issue, project = await visible_issue(current_user, issue_id)
    tickets = await epic_overview_rows(issue.id, project.id)
    # The sprint a ticket closed in comes from its budget transaction,
    # which stays with a moved ticket: one of another project's sprints is
    # left out for a caller who can't see that project (CHT-2131 review).
    hidden = await _hidden_sprint_ids(current_user, {t.closed_in.id for t in tickets if t.closed_in})
    if hidden:
        tickets = [
            t.model_copy(update={"closed_in": None}) if t.closed_in and t.closed_in.id in hidden else t
            for t in tickets
        ]
    ticket_ids = [t.id for t in tickets]
    full = []
    for start in range(0, len(ticket_ids), 500):  # bounded IN lists
        full += await OxydeIssue.objects.filter(id__in=ticket_ids[start:start + 500]).join("creator").prefetch("labels").all()
    order = {i: n for n, i in enumerate(ticket_ids)}
    full.sort(key=lambda i: order[i.id])
    issues = [r.model_copy(update={"description": None}) for r in await issues_to_responses(full)]

    # Each document once, the issues it is linked to in tree order (the
    # epic's own first); a link does not grant access (CHT-1780).
    linked: dict[str, list[str]] = {}
    for link in await epic_overview_links(issue.id, project.id):
        linked.setdefault(link["document_id"], []).append(link["issue_id"])
    identifiers = {issue.id: issue.identifier, **{t.id: t.identifier for t in tickets}}
    docs = []
    doc_ids = list(linked)
    for start in range(0, len(doc_ids), 500):  # bounded IN lists
        docs += await OxydeDocument.objects.filter(id__in=doc_ids[start:start + 500]).join("author").all()
    docs.sort(key=lambda d: ensure_utc(d.updated_at), reverse=True)
    documents = [
        OverviewDocument(
            id=doc.id, title=doc.title, icon=doc.icon,
            author_name=doc.author and doc.author.name, updated_at=ensure_utc(doc.updated_at),
            linked_to=[identifiers[i] for i in linked[doc.id] if i in identifiers],
        )
        for doc in docs
        if await can_access_document(current_user, doc)
    ]

    page = await epic_overview_activity_ids(issue.id, project.id, activity_skip, activity_limit + 1)
    rows = await OxydeIssueActivity.objects.filter(id__in=page[:activity_limit]).join("user").all() if page else []
    position = {a: n for n, a in enumerate(page)}
    rows.sort(key=lambda a: position[a.id])
    return EpicOverviewResponse(
        tickets=tickets, issues=issues, documents=documents,
        activities=await _activity_responses(current_user, rows),
        more_activity=len(page) > activity_limit,
    )


@router.get("/{issue_id}/activities", response_model=list[IssueActivityResponse])
@reads
async def list_activities(
    issue_id: str,
    current_user: CurrentUser,
    skip: SkipParam = 0,
    limit: LimitParam = 50,
):
    """List activities for an issue."""
    issue, project = await visible_issue(current_user, issue_id)

    activities = await issue_history.list_activities(issue_id, skip, limit)
    return await _activity_responses(current_user, activities)


async def _sprint_visibility(current_user, sprint_ids, sprint_service=None) -> tuple[dict[str, str], set[str]]:
    """``(names, hidden)`` for ``sprint_ids``: the names of the sprints
    whose project the caller can see, and the ids of those that exist in a
    project it can't. A moved issue's history names sprints of the project
    it left (CHT-2131); a caller who can see the new project but not the
    old one (an agent scoped to the new project) gets no name for them, as
    for a deleted sprint. One project lookup per project, not per sprint."""
    sprint_service = sprint_service or SprintService()
    names: dict[str, str] = {}
    hidden: set[str] = set()
    seen: dict[str, bool] = {}
    for sprint_id in sprint_ids:
        sprint = await sprint_service.get_by_id(sprint_id)
        if not sprint:
            continue
        if sprint.project_id not in seen:
            project = await ProjectService().get_by_id(sprint.project_id)
            seen[sprint.project_id] = await can_see_project(current_user, project)
        if seen[sprint.project_id]:
            names[sprint_id] = sprint.name
        else:
            hidden.add(sprint_id)
    return names, hidden


async def _visible_sprint_names(current_user, sprint_ids, sprint_service) -> dict[str, str]:
    return (await _sprint_visibility(current_user, sprint_ids, sprint_service))[0]


async def _hidden_sprint_ids(current_user, sprint_ids) -> set[str]:
    return (await _sprint_visibility(current_user, sprint_ids))[1]


async def _activity_responses(current_user, activities) -> list[IssueActivityResponse]:
    """Activity rows as the API answers them: sprint names filled in,
    addresses hidden as the caller may see them."""
    sprint_service = SprintService()

    # Batch lookup sprint names for sprint-related activities
    sprint_ids = set()
    moved_val = ActivityType.MOVED_TO_SPRINT.value
    removed_val = ActivityType.REMOVED_FROM_SPRINT.value
    for a in activities:
        act_type = _activity_type_value(a.activity_type, ActivityType)
        if act_type == moved_val and a.new_value:
            sprint_ids.add(a.new_value)
        elif act_type == removed_val and a.old_value:
            sprint_ids.add(a.old_value)
    sprint_names = await _visible_sprint_names(current_user, sprint_ids, sprint_service)

    def get_sprint_name(activity):
        """Get sprint name for sprint-related activities."""
        act_type = _activity_type_value(activity.activity_type, ActivityType)
        if act_type == moved_val:
            return sprint_names.get(activity.new_value)
        elif act_type == removed_val:
            return sprint_names.get(activity.old_value)
        return None

    # A session identity's address hides with its external_ref (CHT-1864).
    emails = await shown_emails(current_user, [a.user for a in activities])

    return await fill_principals([
        IssueActivityResponse(
            id=a.id,
            issue_id=a.issue_id,
            user_id=a.user_id,
            user_name=a.user.name if a.user else None,
            user_email=emails.get(a.user.id) if a.user else None,
            activity_type=_activity_type_value(a.activity_type, ActivityType),
            field_name=a.field_name,
            old_value=a.old_value,
            new_value=a.new_value,
            sprint_name=get_sprint_name(a),
            created_at=ensure_utc(a.created_at),
        )
        for a in activities
    ])


def _description_revision_author_name(rev) -> str | None:
    author = getattr(rev, "author", None)
    return author.name if author else None


async def _get_issue_checked(issue_id: str, current_user) -> "Issue":
    """Load an issue the caller may see, else 404 (CHT-1785)."""
    issue, _project = await visible_issue(current_user, issue_id)
    return issue


@router.get(
    "/{issue_id}/description-revisions",
    response_model=list[IssueDescriptionRevisionListItem],
)
@reads
async def list_description_revisions(
    issue_id: str,
    current_user: CurrentUser,
    skip: SkipParam = 0,
    limit: LimitParam = 100,
) -> list[IssueDescriptionRevisionListItem]:
    """List description revisions for an issue, newest first."""
    limit = min(limit, 10000)
    await _get_issue_checked(issue_id, current_user)

    revisions = await issue_history.list_description_revisions(issue_id, skip, limit)
    return await fill_principals([
        IssueDescriptionRevisionListItem(
            id=rev.id,
            issue_id=rev.issue_id,
            version=rev.version,
            author_id=rev.author_id,
            author_name=_description_revision_author_name(rev),
            created_at=ensure_utc(rev.created_at),
        )
        for rev in revisions
    ])


@router.get(
    "/{issue_id}/description-revisions/{version}",
    response_model=IssueDescriptionRevisionResponse,
)
@reads
async def get_description_revision(
    issue_id: str,
    version: int,
    current_user: CurrentUser,
) -> IssueDescriptionRevisionResponse:
    """Get a single description-revision snapshot by version number."""
    await _get_issue_checked(issue_id, current_user)

    rev = await issue_history.get_description_revision(issue_id, version)
    if not rev:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Revision not found",
        )

    return await fill_principals(IssueDescriptionRevisionResponse(
        id=rev.id,
        issue_id=rev.issue_id,
        version=rev.version,
        description=rev.description,
        author_id=rev.author_id,
        author_name=_description_revision_author_name(rev),
        created_at=ensure_utc(rev.created_at),
    ))


# Sub-issues
@router.get("/{issue_id}/sub-issues", response_model=list[IssueResponse])
@reads
async def list_sub_issues(
    issue_id: str,
    current_user: CurrentUser,
    skip: SkipParam = 0,
    limit: LimitParam = 100,
) -> list[IssueResponse]:
    """List sub-issues for an issue."""
    issue, project = await visible_issue(current_user, issue_id)

    sub_issues = await issue_lists.list_sub_issues(issue_id, skip, limit)
    return await issues_to_responses(sub_issues)


# Comments
@router.post(
    "/{issue_id}/comments",
    response_model=IssueCommentCreated,
    status_code=status.HTTP_201_CREATED,
)
@writes("comment.create")
@idempotent
async def create_comment(
    issue_id: str,
    comment_in: IssueCommentCreate,
    current_user: CurrentUser,
) -> IssueCommentCreated:
    """Create a comment on an issue. `warnings` names each @handle that
    reached nobody (CHT-1735)."""
    issue, project = await visible_issue(current_user, issue_id)
    await authorize("comment.create", issue)

    warnings: list[str] = []
    comment = await issue_comments.create_comment(issue_id, comment_in, current_user.id, warnings=warnings)

    # Auto-link cross-referenced issues (CHT-133)
    try:
        await issue_relations.create_cross_references(
            issue_id, comment_in.content, project_id=confined_project_id(current_user),
        )
    except Exception:
        logger.warning("Failed to create cross-references for issue %s", issue_id, exc_info=True)

    response = IssueCommentCreated(
        id=comment.id,
        issue_id=comment.issue_id,
        author_id=comment.author_id,
        author_name=current_user.name,
        content=comment.content,
        created_at=ensure_utc(comment.created_at),
        updated_at=ensure_utc(comment.updated_at),
        warnings=warnings,
    )
    await fill_principals(response)
    await _with_recipients([response])
    # The warnings are the author's alone.
    await broadcast_comment_event(
        project.team_id, "created", response.model_dump(mode="json", exclude={"warnings"}),
        project_id=project.id,
    )
    await broadcast_activity_event(project.team_id, "created", {"issue_id": comment.issue_id}, project_id=project.id)
    return response


# The most rows one cursor read returns (PR #643 review): that path loads
# its page by id, one SQL parameter each.
MAX_COMMENT_CURSOR_PAGE = 1000


async def _with_recipients(responses: list) -> list:
    """Fill each comment response's `recipients` (CHT-2251): one query
    per list."""
    found = await issue_comments.comment_recipients([r.id for r in responses])
    for r in responses:
        r.recipients = [CommentRecipient(id=i, name=n) for i, n in found.get(r.id, [])]
    return responses


@router.get("/{issue_id}/comments", response_model=list[IssueCommentResponse])
@reads
async def list_comments(
    issue_id: str,
    current_user: CurrentUser,
    skip: Annotated[int, Query(ge=0, le=MAX_PAGE_NUMBER)] = 0,
    # No page-size cap: released CLIs page at 1000 (fetch_all_comments).
    # MAX_PAGE_NUMBER only keeps it inside a SQL integer (CHT-1861).
    limit: Annotated[int, Query(ge=1, le=MAX_PAGE_NUMBER)] = 100,
    after: str | None = None,
    since: datetime | None = None,
    newest: bool = False,
) -> list[IssueCommentResponse]:
    """List comments for an issue, oldest first.

    ``newest`` counts ``skip`` and ``limit`` from the other end: the last
    ``limit`` comments, still returned oldest first.

    ``after`` (a comment id of this issue) returns only the comments
    posted after it, in order: pass the last one read to page forward or
    to catch up after `chaotic await` wakes (CHT-2249). ``since`` keeps
    those created at or after a time (ISO 8601). A cursor deleted since
    it was read starts from about when it was posted (a comment may
    repeat; none is skipped). With either, ``limit`` is at most
    MAX_COMMENT_CURSOR_PAGE. A server that predates them ignores both
    and returns from the first comment; an ``after`` naming no comment
    of this issue, ever, is a 404 here, which is how a client tells the
    two apart.
    """
    issue, project = await visible_issue(current_user, issue_id)

    if (after is not None or since is not None) and limit > MAX_COMMENT_CURSOR_PAGE:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"limit: at most {MAX_COMMENT_CURSOR_PAGE} with after or since",
        )
    if since is not None and since.tzinfo is None:
        since = since.replace(tzinfo=timezone.utc)
    cursor = None
    if after is not None:
        cursor = await issue_comments.get_comment_by_id(after)
        if cursor is not None and cursor.issue_id != issue.id:
            cursor = None
        elif cursor is None:
            # A cursor deleted since it was read (PR #643 review): its
            # history row survives with the id, so start from about when
            # it was posted. The second of slack may repeat a comment or
            # two, never skip one; readers dedupe by id.
            row = await issue_comments.get_comment_activity(issue.id, after)
            if row is not None:
                bound = ensure_utc(row.created_at) - timedelta(seconds=1)
                since = bound if since is None else max(since, bound)
                after = None
        if after is not None and cursor is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comment not found")
    comments = await issue_comments.list_comments(
        issue.id, skip, limit, after=cursor, since=since, newest=newest,
    )
    return await _with_recipients(await fill_principals([
        IssueCommentResponse(
            id=c.id,
            issue_id=c.issue_id,
            author_id=c.author_id,
            author_name=c.author.name if c.author else None,
            content=c.content,
            created_at=ensure_utc(c.created_at),
            updated_at=ensure_utc(c.updated_at),
        )
        for c in comments
    ]))


@router.patch("/{issue_id}/comments/{comment_id}", response_model=IssueCommentResponse)
@writes("comment.edit_own")
async def update_comment(
    issue_id: str,
    comment_id: str,
    comment_in: IssueCommentUpdate,
    current_user: CurrentUser,
):
    """Update a comment."""
    project_service = ProjectService()

    issue, project = await visible_issue(current_user, issue_id)

    comment = await issue_comments.get_comment_by_id(comment_id)
    if not comment or comment.issue_id != issue_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Comment not found",
        )
    await authorize("comment.edit_own", comment, project_id=project.id)

    if comment.author_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Can only update own comments",
        )

    comment = await issue_comments.update_comment(comment, comment_in)
    # CHT-803: re-run cross-referencing on edit, consistent with comment
    # creation and description updates -- editing a comment to add a
    # "CHT-123" reference should auto-link it too. Idempotent: existing
    # relations are a no-op (see create_cross_references).
    await issue_relations.create_cross_references(
        issue_id, comment.content, project_id=confined_project_id(current_user),
    )
    response = IssueCommentResponse(
        id=comment.id,
        issue_id=comment.issue_id,
        author_id=comment.author_id,
        author_name=current_user.name,
        content=comment.content,
        created_at=ensure_utc(comment.created_at),
        updated_at=ensure_utc(comment.updated_at),
    )
    await fill_principals(response)
    await _with_recipients([response])
    project = await project_service.get_by_id(issue.project_id)
    if project:
        await broadcast_comment_event(project.team_id, "updated", response.model_dump(mode="json"), project_id=project.id)
    return response


@router.delete(
    "/{issue_id}/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT
)
@writes("comment.delete_own")
async def delete_comment(
    issue_id: str,
    comment_id: str,
    current_user: CurrentUser,
):
    """Delete a comment."""
    issue, project = await visible_issue(current_user, issue_id)

    comment = await issue_comments.get_comment_by_id(comment_id)
    if not comment or comment.issue_id != issue_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Comment not found",
        )
    await authorize("comment.delete_own", comment, project_id=project.id)

    if comment.author_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Can only delete own comments",
        )

    await issue_comments.delete_comment(comment)
    if project:
        await broadcast_comment_event(
            project.team_id,
            "deleted",
            {"id": comment.id, "issue_id": comment.issue_id},
            project_id=project.id,
        )


# Issue Relations
@router.post(
    "/{issue_id}/relations",
    response_model=IssueRelationResponse,
    status_code=status.HTTP_201_CREATED,
)
@writes("issue.relate")
async def create_relation(
    issue_id: str,
    relation_in: IssueRelationCreate,
    current_user: CurrentUser,
) -> IssueRelationResponse:
    """Create a relation between two issues."""
    # Both issues must exist and be visible to the caller; one it cannot
    # see answers like a missing one (CHT-1785).
    issue, project = await visible_issue(current_user, issue_id)
    related_issue, related_project = await visible_issue(
        current_user, relation_in.related_issue_id, detail="Related issue not found",
    )
    # It changes both.
    await authorize("issue.relate", issue)
    await authorize("issue.relate", related_issue)

    # Prevent cross-team relations
    if project.team_id != related_project.team_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cannot create relations between issues in different teams",
        )

    # CHT-298: no self-relations (an issue can't block/duplicate/relate to itself).
    if issue_id == relation_in.related_issue_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An issue cannot have a relation to itself",
        )

    # CHT-298: a BLOCKS edge that would close a cycle is refused. The
    # check lives in the service, inside the insert's transaction and
    # behind the writer lock, so two concurrent inverse edges cannot both
    # pass it (CHT-1311).
    try:
        relation = await issue_relations.create_relation(issue_id, relation_in)
    except RelationCycleError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    except RelationConflictError as e:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error_code": "relation_conflict",
                "message": str(e),
                "relation_id": e.relation_id,
                "existing_relation_type": e.existing.value,
            },
        )
    await broadcast_relation_event(
        project.team_id,
        "created",
        {"source_issue_id": relation.issue_id, "target_issue_id": relation.related_issue_id},
        project_ids=[project.id, related_project.id],
    )
    # Fill in the related-issue fields and "direction" that list_relations
    # already computes, so create and list return the same shape (CHT-1223).
    # A relates_to asked for on a pair already related the other way is a
    # no-op returning that row (CHT-2015): seen from this issue it is
    # incoming, labelled as the list labels it ("blocked_by").
    relation_type = (relation.relation_type if isinstance(relation.relation_type, str) else relation.relation_type.name).lower()
    incoming = relation.issue_id != issue_id
    if incoming and relation_type == "blocks":
        relation_type = "blocked_by"
    return IssueRelationResponse(
        id=relation.id,
        issue_id=issue_id,
        related_issue_id=related_issue.id,
        relation_type=relation_type,
        created_at=relation.created_at,
        related_issue_identifier=related_issue.identifier,
        related_issue_title=related_issue.title,
        related_issue_status=related_issue.status,
        direction="incoming" if incoming else "outgoing",
    )


@router.get("/{issue_id}/relations", response_model=list[IssueRelationResponse])
@reads
async def list_relations(
    issue_id: str,
    current_user: CurrentUser,
    skip: SkipParam = 0,
    limit: LimitParam = 1000,
) -> list[IssueRelationResponse]:
    """List all relations for an issue."""
    issue, project = await visible_issue(current_user, issue_id)

    relations = await issue_relations.list_relations(
        issue_id, team_id=project.team_id, project_id=confined_project_id(current_user),
    )
    return [IssueRelationResponse.model_validate(r) for r in relations[skip:skip + limit]]


@router.delete(
    "/{issue_id}/relations/{relation_id}", status_code=status.HTTP_204_NO_CONTENT
)
@writes("issue.relate")
async def delete_relation(
    issue_id: str,
    relation_id: str,
    current_user: CurrentUser,
) -> None:
    """Delete a relation."""
    issue, project = await visible_issue(current_user, issue_id)

    relation = await issue_relations.get_relation_by_id(relation_id)
    if not relation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Relation not found",
        )

    # Check that the relation belongs to this issue (either direction)
    if relation.issue_id != issue_id and relation.related_issue_id != issue_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Relation not found",
        )

    relation_data = {"source_issue_id": relation.issue_id, "target_issue_id": relation.related_issue_id}
    # The payload names both issues, so the event names both projects
    # (CHT-1840); one whose issue is gone is unknown (None), which no
    # confined socket matches.
    other_id = relation.related_issue_id if relation.issue_id == issue_id else relation.issue_id
    other = await issue_lookup.get_by_id(other_id)
    projects = {issue_id: project.id, other_id: other.project_id if other else None}
    await authorize("issue.relate", issue)
    # The other end too, unless the caller can't see it: then a refusal
    # would say which project it is in.
    if other is not None and await accessible_project_ids(current_user, [other.project_id]):
        await authorize("issue.relate", other)
    await issue_relations.delete_relation(relation)
    await broadcast_relation_event(
        project.team_id, "deleted", relation_data,
        project_ids=[projects[relation.issue_id], projects[relation.related_issue_id]],  # source, target
    )


@router.get("/{issue_id}/documents", response_model=list[DocumentResponse])
@reads
async def get_issue_documents(issue_id: str, current_user: CurrentUser):
    """Get documents linked to an issue."""
    document_service = DocumentService()

    await visible_issue(current_user, issue_id)

    # A link does not grant access: only the documents this caller could
    # open by id (CHT-1780).
    documents = [
        doc for doc in await document_service.get_linked_documents_for_issue(issue_id)
        if await can_access_document(current_user, doc)
    ]
    return await fill_principals([
        DocumentResponse(
            id=doc.id,
            team_id=doc.team_id,
            author_id=doc.author_id,
            author_name=doc.author and doc.author.name,
            project_id=doc.project_id,
            sprint_id=doc.sprint_id,
            title=doc.title,
            content=doc.content,
            icon=doc.icon,
            created_at=ensure_utc(doc.created_at),
            updated_at=ensure_utc(doc.updated_at),
        )
        for doc in documents
    ])
