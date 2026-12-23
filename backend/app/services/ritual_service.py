"""Ritual service for managing rituals and attestations."""
import json
import logging
import time
from datetime import datetime, timezone

from oxyde import IntegrityError, execute_raw
from app.db.transactions import atomic

from app.enums import (
    InboxEntryKind,
    RitualArtifact,
    ApprovalMode,
    RitualTrigger,
    SelectionMode,
)
from app.enums import IssueStatus, IssuePriority, IssueType, ActivityType
from app.enums import LimboType
from app.schemas.ritual import RitualCreate, RitualUpdate, RitualGroupCreate, RitualGroupUpdate
from app.services import claim_review
from app.services.ritual_selection import Selection, pointer_after_removal, select
from app.services.sprint_service import SprintService
from app.oxyde_models.sprint import OxydeSprint
from urllib.parse import urlsplit

from app.oxyde_models.document import OxydeDocument
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity
from app.oxyde_models.ritual import (
    OxydeRitual,
    OxydeRitualAttestation,
    OxydeRitualGroup,
    OxydeRitualRejection,
)
from app.oxyde_models.issue import OxydeTicketLimbo, OxydeTicketLimboBlocker
from app.oxyde_models.user import OxydeUser

logger = logging.getLogger(__name__)

# check_limbo's self-heal retries a failed limbo completion on every read
# (CHT-1721), and every ritual endpoint reads it. A persistent failure
# would otherwise write a stack trace per request, so a sprint's failure
# is logged in full at most once per interval; repeats go to DEBUG.
# Keyed by project, holding (limbo sprint id, when its traceback was last
# logged): a project has at most one limbo sprint, so check_limbo drops
# the entry as soon as it finds the project out of that limbo, however
# the limbo cleared (self-heal, attest, approve, force-clear, a deleted
# sprint), not only after a successful self-heal (CHT-1724).
SELF_HEAL_LOG_INTERVAL = 60.0
_self_heal_failure_logged_at: dict[str, tuple[str, float]] = {}


def _self_heal_failure_should_log(project_id: str, sprint_id: str) -> bool:
    now = time.monotonic()
    entry = _self_heal_failure_logged_at.get(project_id)
    if entry is not None and entry[0] == sprint_id and now - entry[1] < SELF_HEAL_LOG_INTERVAL:
        return False
    _self_heal_failure_logged_at[project_id] = (sprint_id, now)
    return True


def _self_heal_failure_is_retry(project_id: str, sprint_id: str) -> bool:
    entry = _self_heal_failure_logged_at.get(project_id)
    return entry is not None and entry[0] == sprint_id


def _forget_self_heal_failure(project_id: str, sprint_id: str | None) -> None:
    """Drop the project's entry unless it is for ``sprint_id``, the
    sprint still in limbo (None: no sprint is)."""
    entry = _self_heal_failure_logged_at.get(project_id)
    if entry is not None and entry[0] != sprint_id:
        del _self_heal_failure_logged_at[project_id]


class PersonRequiredError(Exception):
    """Only a person signed in to the web app may do this (CHT-1379)."""


class RitualAlreadyResolvedError(Exception):
    """A gate or review was already decided (CHT-1606): approved, or
    rejected and not tried again since. The API answers 409 with who
    decided it and when, so a second approver (a phone acting on a stale
    notification) can show that instead of a bare failure."""

    def __init__(self, resolution: str, resolved_by: str | None, resolved_at: datetime | None):
        self.resolution = resolution  # "approved" or "rejected"
        self.resolved_by = resolved_by
        self.resolved_at = resolved_at
        super().__init__(f"Already {resolution}.")


class NothingToRejectError(Exception):
    """A reject with nothing waiting: no attestation on a REVIEW ritual,
    no open request on a GATE (CHT-1606). The API answers 404."""


_CONDITION_OPS = {"eq": "is", "in": "is one of", "gte": ">=", "lte": "<=", "contains": "include"}


class RitualNotApplicableError(ValueError):
    """Attesting a ticket ritual whose conditions leave the ticket out
    (CHT-2016): not a failure to work around; the ritual was never
    required there. The API answers 400 ``ritual_not_applicable``."""

    error_code = "ritual_not_applicable"


def _shown(value) -> str:
    """A condition value as its author wrote it: JSON spelling for
    true/false/null, a list as "a, b"."""
    if isinstance(value, list):
        return ", ".join(_shown(v) for v in value)
    if isinstance(value, (bool, type(None))):
        return json.dumps(value)
    return str(value)


def describe_conditions(raw) -> str:
    """A ritual's stored conditions in words, for messages (CHT-2016):
    {"estimate__gte": 5, "labels__contains": "ui"} reads
    "estimate >= 5; labels include ui"."""
    try:
        conditions = json.loads(raw) if isinstance(raw, str) else (raw or {})
    except json.JSONDecodeError:
        return "its conditions (unreadable)"
    if not isinstance(conditions, dict) or not conditions:
        return "its conditions"
    parts = []
    for key, value in conditions.items():
        field, _, op = key.partition("__")
        if op == "isnull":
            parts.append(f"{field} is {'empty' if value else 'set'}")
        elif op == "contains" and isinstance(value, list) and len(value) > 1:
            parts.append(f"{field} include all of {_shown(value)}")
        else:
            parts.append(f"{field} {_CONDITION_OPS.get(op, op)} {_shown(value)}")
    return "; ".join(parts)


def unreadable_conditions(raw, fields, operators) -> str | None:
    """Why stored conditions cannot be evaluated, or None (PR #685
    review). Such a ritual applies to no ticket (it fails closed), which
    reads like a condition the ticket fails unless it is said."""
    try:
        conditions = json.loads(raw) if isinstance(raw, str) else raw
    except json.JSONDecodeError:
        return "they are not valid JSON"
    if not isinstance(conditions, dict):
        return "they are not a JSON object"
    for key, value in conditions.items():
        field, sep, op = key.partition("__")
        if not sep or field not in fields or op not in operators:
            return f"{key!r} is not a field__operator the server knows"
        if op in ("gte", "lte") and (isinstance(value, bool) or not isinstance(value, (int, float))):
            return f"{key!r} needs a number, not {json.dumps(value)}"
    return None


class RitualService:
    """Service for ritual operations."""

    def __init__(self, db=None):
        self.db = db  # Kept for API compat during transition; not used by Oxyde

    # ------------------------------------------------------------------
    # Service-layer validation helpers. These run regardless of caller
    # (HTTP API, internal task, future webhook) so the API layer is not
    # the only enforcement boundary.
    # ------------------------------------------------------------------

    @staticmethod
    def _validate_note(ritual: "OxydeRitual", note: str | None) -> None:
        """Reject empty/whitespace-only notes when the ritual requires one.
        Applies to all attestation/completion paths, not just attest.
        """
        if ritual.note_required and not (note and note.strip()):
            raise ValueError(
                f"Ritual '{ritual.name}' requires a note. "
                f"Prompt: {ritual.prompt}"
            )

    async def _validate_not_agent_for_gate(
        self, ritual: "OxydeRitual", user_id: str
    ) -> None:
        """GATE rituals can only be performed by humans. The is_agent
        check lives at the service layer so internal callers (background
        tasks, future webhooks) can't bypass the human-only invariant.
        """
        if ritual.approval_mode != ApprovalMode.GATE:
            return
        user = await OxydeUser.objects.get_or_none(id=user_id)
        if user is not None and user.is_agent:
            raise ValueError(
                f"Ritual '{ritual.name}' is GATE mode and requires a human. "
                f"Agents cannot attest or complete GATE rituals."
            )

    async def _validate_artifact(
        self, ritual: "OxydeRitual", user_id: str, *,
        document_id: str | None, url: str | None,
        since: "datetime | None", since_label: str,
        scope: tuple[str, str],
    ) -> str | None:
        """The reference an attestation records for the ritual's artifact,
        once it is checked to be the real thing (CHT-1359).

        Before this an attestation was a note: "wrote the retro" cleared
        the ritual whether or not a retro existed. A ritual with
        `artifact` set binds the attestation to it. A DOCUMENT must exist
        in the ritual's team (a document elsewhere is "not found", so
        neither its existence nor its title is confirmed across teams),
        be by the attester, be created after `since` (the sprint's
        activation, the ticket's creation) so a document from a previous
        sprint cannot be attested twice, and not already be the artifact
        of another attestation (`scope` names the attestation being made,
        so an idempotent retry of the same one passes) so one document
        cannot close every ticket of the sprint. A URL must have an http
        or https scheme and a host; it is not checked for reuse, since
        one PR legitimately closes several tickets. A ritual without
        `artifact` records nothing, so `artifact_ref` is always verified.

        This runs before the idempotent "already attested" return, like
        the note check: a caller does not learn "already done" by sending
        nothing.
        """
        if ritual.artifact is None:
            return None
        if ritual.artifact == RitualArtifact.DOCUMENT:
            if not document_id:
                raise ValueError(
                    f"Ritual '{ritual.name}' requires a document: pass the id of the "
                    f"document you wrote for it. Prompt: {ritual.prompt}"
                )
            document = await OxydeDocument.objects.get_or_none(id=document_id)
            project = await OxydeProject.objects.get_or_none(id=ritual.project_id)
            if (
                document is None or project is None or document.team_id != project.team_id
                or not await self._attester_sees(user_id, document)
            ):
                raise ValueError(
                    f"Document '{document_id}' not found; ritual '{ritual.name}' "
                    "requires the document you wrote for it."
                )
            if document.author_id != user_id:
                raise ValueError(
                    f"Document '{document.title}' is not yours; ritual '{ritual.name}' "
                    "requires a document written by the attester."
                )
            if since is not None and document.created_at < since:
                raise ValueError(
                    f"Document '{document.title}' predates {since_label}; ritual "
                    f"'{ritual.name}' requires one written for it."
                )
            await self._require_unused_artifact(document, ritual, scope)
            return document.id
        if ritual.artifact == RitualArtifact.URL:
            parts = urlsplit((url or "").strip())
            if parts.scheme not in ("http", "https") or not parts.netloc:
                raise ValueError(
                    f"Ritual '{ritual.name}' requires a URL (http:// or https://) to "
                    f"the artifact. Prompt: {ritual.prompt}"
                )
            return url.strip()
        raise ValueError(f"Ritual '{ritual.name}' has an unknown artifact kind")

    @staticmethod
    async def _attester_sees(user_id: str, document: "OxydeDocument") -> bool:
        """May the attester read ``document``? One it may not is "not
        found" like a missing one (CHT-1819): the same team is not enough,
        since a project-scoped agent sees neither a sibling project's
        documents nor the team-level ones (CHT-1780), and the replies
        below name the document's title."""
        from app.api.deps import can_access_document

        user = await OxydeUser.objects.get_or_none(id=user_id)
        return user is not None and await can_access_document(user, document)

    async def _require_unused_artifact(
        self, document: "OxydeDocument", ritual: "OxydeRitual", scope: tuple[str, str],
    ) -> None:
        """A document is the artifact of at most one attestation, the one
        `scope` (("sprint_id", id) or ("issue_id", id)) names when it is
        being retried."""
        field, value = scope
        for used in await OxydeRitualAttestation.objects.filter(artifact_ref=document.id).all():
            if used.ritual_id == ritual.id and getattr(used, field) == value:
                continue
            raise ValueError(
                f"Document '{document.title}' is already the artifact of another attestation; "
                f"ritual '{ritual.name}' requires one written for it."
            )

    async def _sprint_artifact(
        self, ritual: "OxydeRitual", sprint_id: str, user_id: str,
        document_id: str | None, url: str | None,
    ) -> str | None:
        """`_validate_artifact` for a sprint ritual: the artifact must
        postdate the sprint's activation (nothing is checked for a sprint
        that predates activated_at, CHT-1366)."""
        since = None
        if ritual.artifact == RitualArtifact.DOCUMENT:
            sprint = await OxydeSprint.objects.get_or_none(id=sprint_id)
            since = sprint.activated_at if sprint is not None else None
        return await self._validate_artifact(
            ritual, user_id, document_id=document_id, url=url,
            since=since, since_label="the sprint's activation", scope=("sprint_id", sprint_id),
        )

    async def check_applies(self, ritual: "OxydeRitual", issue: "OxydeIssue") -> None:
        """Raise ``RitualNotApplicableError`` unless `ritual`'s conditions
        hold for `issue`. Routes call it before asking for a note or a
        human (PR #685 review): an agent should not do a ritual's work and
        only then learn it never applied."""
        loaded = await OxydeIssue.objects.prefetch("labels").filter(id=issue.id).first()
        await self._validate_conditions_match(ritual, loaded or issue)

    async def _validate_conditions_match(
        self, ritual: "OxydeRitual", issue: "OxydeIssue"
    ) -> None:
        """Re-evaluate ritual conditions against the issue at attest time.
        Listing-time selection is advisory; this is enforcement.
        """
        if not ritual.conditions:
            return
        # _evaluate_conditions is a sync method that returns bool; do NOT await.
        if not self._evaluate_conditions(ritual, issue):
            # Not a failure to fix: the ritual does not apply to this
            # ticket, so it never needed attesting. Say so, with what does
            # (CHT-2016); "conditions do not match" sent agents looking for
            # a workaround.
            broken = unreadable_conditions(ritual.conditions, self.CONDITION_FIELDS, self.CONDITION_OPERATORS)
            if broken:
                raise RitualNotApplicableError(
                    f"Ritual '{ritual.name}' applies to no ticket: its conditions cannot be read ({broken}), "
                    f"so there is nothing to attest on {issue.identifier}. Fix them with "
                    f"`chaotic ritual update {ritual.name} --conditions '...'`."
                )
            when = "close" if ritual.trigger == RitualTrigger.TICKET_CLOSE else "claim"
            if ritual.trigger == RitualTrigger.TICKET_CLAIM and getattr(issue, "claimed_at", None):
                still = f"{issue.identifier} is already claimed, so no claim ritual gates it now."
            else:
                pending = await self._pending_ticket_rituals(ritual.project_id, issue.id, ritual.trigger)
                still = (
                    f"{issue.identifier}'s pending {when} rituals are: {', '.join(r.name for r in pending)}."
                    if pending else f"{issue.identifier} has no pending {when} rituals."
                )
            conditions = json.loads(ritual.conditions)
            unestimated = (
                f" {issue.identifier} has no estimate."
                if issue.estimate is None and any(
                    k.startswith("estimate__") and not k.endswith("__isnull") for k in conditions
                ) else ""
            )
            raise RitualNotApplicableError(
                f"Ritual '{ritual.name}' does not apply to {issue.identifier} "
                f"(it applies only to tickets where {describe_conditions(ritual.conditions)}), "
                f"so there is nothing to attest.{unestimated} {still}"
            )

    async def _validate_group_selection(
        self, ritual: "OxydeRitual", issue_id: str, issue: "OxydeIssue | None" = None,
    ) -> None:
        """For RANDOM_ONE / ROUND_ROBIN groups, only the selected ritual
        may be attested.

        Builds the same input the ticket listings build -- the group's
        active siblings with this ritual's trigger, filtered by
        `_evaluate_conditions` against the issue, in `created_at` order --
        and runs the same `_select_for_issue` (same seed, same pins), so
        this can only ever accept what `get_pending_ticket_rituals` /
        `get_pending_claim_rituals` offered. (An earlier version restated
        the pointer arithmetic here over an unfiltered sibling set and
        could reject the very ritual the listing offered.)
        """
        if not ritual.group_id:
            return
        group = await OxydeRitualGroup.objects.get_or_none(id=ritual.group_id)
        if group is None:
            return
        if group.selection_mode == SelectionMode.PERCENTAGE:
            # Independent rolls per ritual; selection is per-ritual, not per-group.
            return

        siblings = await OxydeRitual.objects.filter(
            group_id=group.id, is_active=True, trigger=ritual.trigger,
        ).order_by("created_at").all()
        if issue is None:
            issue = await OxydeIssue.objects.prefetch("labels").filter(id=issue_id).first()
        if issue is not None:
            siblings = [s for s in siblings if self._evaluate_conditions(s, issue)]
        if not siblings:
            # The listing would have offered nothing from this group;
            # nothing to validate against, so do not reject.
            return

        chosen = (await self._select_for_issue(siblings, issue_id, ritual.trigger)).chosen
        if any(c.id == ritual.id for c in chosen):
            return
        offered = chosen[0].name if chosen else "none"
        raise ValueError(
            f"Ritual '{ritual.name}' is not the selected ritual in "
            f"group '{group.name}' for this issue; choose '{offered}' instead."
        )

    async def _validate_group_trigger(
        self, group: OxydeRitualGroup, trigger: RitualTrigger, *, exclude_ritual_id: str | None = None,
    ) -> None:
        """A group's members must share a trigger (CHT-1403).

        A group is one selection over one event: the sprint rotation
        advances a ROUND_ROBIN pointer over the group's EVERY_SPRINT
        members, the ticket listings select over its TICKET_CLOSE or
        TICKET_CLAIM members, and validation now filters by trigger too.
        Mixing triggers gives one pointer two unrelated event streams, so
        a new member (or a member changing trigger) must match the
        active members already there.
        """
        others = await OxydeRitual.objects.filter(group_id=group.id, is_active=True).all()
        for member in others:
            if member.id == exclude_ritual_id:
                continue
            if member.trigger != trigger:
                raise ValueError(
                    f"All rituals in a group must share a trigger: group '{group.name}' holds "
                    f"{member.trigger.value} ritual '{member.name}', so a ritual with trigger "
                    f"{trigger.value} cannot join it."
                )

    @staticmethod
    def _check_claim_before_approval(trigger: RitualTrigger, mode: ApprovalMode, by_person: bool) -> None:
        """May ``claim_before_approval`` be turned on (CHT-1379)? It loosens
        a gate someone set, so it takes a signed-in person."""
        if trigger != RitualTrigger.TICKET_CLAIM or mode != ApprovalMode.REVIEW:
            raise ValueError(
                "claim_before_approval applies only to a ticket_claim ritual in review mode: "
                "it lets the ticket be claimed once attested, with the review still to come."
            )
        if not by_person:
            raise PersonRequiredError(
                "Only a person signed in to the web app can let tickets be claimed before approval. "
                "Ask a team admin to turn it on in the project's ritual settings."
            )

    async def create(
        self, ritual_in: RitualCreate, project_id: str, *, by_person: bool = False,
    ) -> OxydeRitual:
        """Create a new ritual for a project. ``by_person``: whoever asks
        is a person signed in to the web app, which turning on
        ``claim_before_approval`` needs."""
        if ritual_in.claim_before_approval:
            self._check_claim_before_approval(ritual_in.trigger, ritual_in.approval_mode, by_person)
        # Check for duplicate name
        existing = await self.get_by_name(project_id, ritual_in.name)
        if existing:
            raise ValueError(f"A ritual named '{ritual_in.name}' already exists in this project")

        # Validate group membership. An empty id is a missing group too
        # (it used to fail the groups foreign key with a 500).
        if ritual_in.group_id is not None:
            group = await self.get_group_by_id(ritual_in.group_id) if ritual_in.group_id else None
            # Another project's group answers like a missing one: that
            # project may be one the caller cannot see (CHT-1819).
            if not group or group.project_id != project_id:
                raise ValueError(f"Ritual group '{ritual_in.group_id}' not found in this project")

            if group.selection_mode == SelectionMode.PERCENTAGE:
                if ritual_in.percentage is None or ritual_in.percentage <= 0:
                    raise ValueError(
                        f"Rituals in a PERCENTAGE group must have percentage > 0. "
                        f"Got: {ritual_in.percentage}"
                    )
            elif group.selection_mode in (SelectionMode.RANDOM_ONE, SelectionMode.ROUND_ROBIN):
                if ritual_in.weight <= 0:
                    raise ValueError(
                        f"Rituals in a {group.selection_mode.value} group must have weight > 0. "
                        f"Got: {ritual_in.weight}"
                    )

        # Serialize conditions to JSON if provided
        conditions_json = None
        if ritual_in.conditions is not None:
            conditions_json = json.dumps(ritual_in.conditions)

        # The shared-trigger check and the insert share a transaction: two
        # joins racing on an empty group are serialised by SQLite, and the
        # loser fails at its write rather than landing a mixed group
        # (CHT-1403; the deferred-BEGIN caveat is CHT-1411).
        async with atomic():
            if ritual_in.group_id:
                await self._validate_group_trigger(group, ritual_in.trigger)
            ritual = await OxydeRitual.objects.create(
                project_id=project_id,
                name=ritual_in.name,
                prompt=ritual_in.prompt,
                trigger=ritual_in.trigger,
                approval_mode=ritual_in.approval_mode,
                note_required=ritual_in.note_required,
                artifact=ritual_in.artifact,
                claim_before_approval=ritual_in.claim_before_approval,
                conditions=conditions_json,
                group_id=ritual_in.group_id,
                weight=ritual_in.weight,
                percentage=ritual_in.percentage,
            )
        return ritual

    async def get_by_id(self, ritual_id: str, include_inactive: bool = False) -> OxydeRitual | None:
        """Get ritual by ID."""
        query = OxydeRitual.objects.join("group").filter(id=ritual_id)
        if not include_inactive:
            query = query.filter(is_active=True)
        ritual = await query.first()
        return ritual

    async def get_by_name(self, project_id: str, name: str, include_inactive: bool = False) -> OxydeRitual | None:
        """Get ritual by name within a project."""
        query = OxydeRitual.objects.join("group").filter(project_id=project_id, name=name)
        if not include_inactive:
            query = query.filter(is_active=True)
        ritual = await query.first()
        return ritual

    async def update(
        self, ritual: OxydeRitual, ritual_in: RitualUpdate, *, by_person: bool = False,
    ) -> OxydeRitual:
        """Update a ritual. ``by_person`` as in ``create``; anyone who may
        update a ritual may turn ``claim_before_approval`` off."""
        update_data = ritual_in.model_dump(exclude_unset=True)

        if update_data.get("claim_before_approval") is None:
            update_data.pop("claim_before_approval", None)
        trigger = update_data.get("trigger") or ritual.trigger
        mode = update_data.get("approval_mode") or ritual.approval_mode
        if update_data.get("claim_before_approval") and not ritual.claim_before_approval:
            self._check_claim_before_approval(trigger, mode, by_person)
        elif ritual.claim_before_approval and (
            trigger != RitualTrigger.TICKET_CLAIM or mode != ApprovalMode.REVIEW
        ):
            # It means nothing there, and must not come back by itself if
            # the ritual does.
            update_data["claim_before_approval"] = False
        lets_go = (
            trigger != RitualTrigger.TICKET_CLAIM or mode == ApprovalMode.AUTO
            or update_data.get("is_active") is False
        )
        if lets_go:
            await self._check_lets_nothing_go(ritual, by_person)

        # Check for duplicate name if renaming
        if "name" in update_data and update_data["name"] != ritual.name:
            existing = await self.get_by_name(ritual.project_id, update_data["name"])
            if existing:
                raise ValueError(f"A ritual named '{update_data['name']}' already exists in this project")

        # Handle group_id="" as "remove from group"
        if "group_id" in update_data and update_data["group_id"] == "":
            update_data["group_id"] = None

        # Validate group membership
        new_group_id = update_data.get("group_id", ritual.group_id)
        if new_group_id:
            group = await self.get_group_by_id(new_group_id)
            # As in create: another project's group is not found (CHT-1819).
            if not group or group.project_id != ritual.project_id:
                raise ValueError(f"Ritual group '{new_group_id}' not found in this project")

            new_weight = update_data.get("weight", ritual.weight)
            new_percentage = update_data.get("percentage", ritual.percentage)

            if group.selection_mode == SelectionMode.PERCENTAGE:
                if new_percentage is None or new_percentage <= 0:
                    raise ValueError(
                        f"Rituals in a PERCENTAGE group must have percentage > 0. "
                        f"Got: {new_percentage}"
                    )
            elif group.selection_mode in (SelectionMode.RANDOM_ONE, SelectionMode.ROUND_ROBIN):
                if new_weight <= 0:
                    raise ValueError(
                        f"Rituals in a {group.selection_mode.value} group must have weight > 0. "
                        f"Got: {new_weight}"
                    )
            # Only a transition that can change the invariant is checked:
            # joining a (different) group, changing trigger, or coming back
            # to life among active siblings. A member of a group that
            # already mixes triggers stays editable (prompt, weight, name);
            # `chaotic ritual group list` flags such groups (CHT-1403).
            if "trigger" in update_data and update_data["trigger"] is None:
                raise ValueError("trigger cannot be null")
            new_trigger = update_data.get("trigger", ritual.trigger)
            joining = new_group_id != ritual.group_id
            retriggering = new_trigger != ritual.trigger
            reactivating = update_data.get("is_active") is True and not ritual.is_active
            if joining or retriggering or reactivating:
                await self._validate_group_trigger(group, new_trigger, exclude_ritual_id=ritual.id)

        # Serialize conditions to JSON if provided
        if "conditions" in update_data:
            if update_data["conditions"] is not None:
                update_data["conditions"] = json.dumps(update_data["conditions"])

        # Leaving a group (regroup, ungroup) or going inactive through update
        # moves the group's ROUND_ROBIN pointer off this ritual (CHT-1405).
        # Evaluated against the pre-mutation row, and committed with the
        # save: a repoint that outlived a failed save would leave the
        # pointer on the predecessor of a member still in rotation.
        leaving = bool(ritual.group_id) and new_group_id != ritual.group_id
        deactivating = update_data.get("is_active") is False and ritual.is_active

        # A mode change moves what each issue waits on (CHT-1626).
        mode_changed = update_data.get("approval_mode", ritual.approval_mode) != ritual.approval_mode
        # A sprint ritual's entries (CHT-2032) follow its mode and trigger,
        # and its coming back: a limbo may now wait on it, or no longer.
        was_sprint = ritual.trigger == RitualTrigger.EVERY_SPRINT
        is_sprint = update_data.get("trigger", ritual.trigger) == RitualTrigger.EVERY_SPRINT
        activating = update_data.get("is_active") is True and not ritual.is_active
        sprint_moved = (was_sprint or is_sprint) and (mode_changed or was_sprint != is_sprint or activating)

        async with atomic():
            if leaving or deactivating:
                await self._repoint_group_past(ritual)
            for field, value in update_data.items():
                setattr(ritual, field, value)
            ritual.updated_at = datetime.now(timezone.utc)
            changed_fields = set(update_data.keys()) | {"updated_at"}
            await ritual.save(update_fields=changed_fields)
            if lets_go:
                await self._let_claims_go(ritual)
            if mode_changed and ritual.is_active:
                await self._carry_decisions_to_mode(ritual)

        if deactivating:
            await self._resolve_inbox_for_ritual(ritual.id)
        elif sprint_moved:
            await self._resync_sprint_ritual_entries(ritual)
            if was_sprint and not is_sprint:
                await self._recheck_limbo(ritual.project_id)

        # Reload to get fresh data
        return await self.get_by_id(ritual.id, include_inactive=True)

    async def _resolve_inbox_for_ritual(self, ritual_id: str) -> None:
        """A deleted or deactivated ritual waits on nobody: settle its
        gate/review inbox entries so a syncing client drops them
        (CHT-1607). Best-effort, after commit."""
        try:
            from app.services.inbox_service import InboxService
            await InboxService().resolve_for_ritual(ritual_id)
        except Exception:
            logger.exception("Failed to resolve inbox entries of inactive ritual=%s", ritual_id)

    async def _carry_decisions_to_mode(self, ritual: OxydeRitual) -> None:
        """After ``ritual`` changed approval mode, make its inbox ask for
        what each issue now waits on (CHT-1626). An issue that still waits
        on a human gets the new mode's entry: GATE_PENDING in GATE mode
        while the ritual is not approved for it, REVIEW_REQUESTED in
        REVIEW mode while an attestation awaits approval. Every other
        open GATE_PENDING or REVIEW_REQUESTED entry of the ritual is
        settled: its actions no longer fit the ritual (a gate cannot be
        approved as a review, nor the reverse), and in AUTO mode, or in
        REVIEW mode before anyone has attested, nobody needs to act.
        GATE_REJECTED entries stay: the rejection still stands and the
        requester still has to answer it. Considered: the issues with an
        open entry of the ritual, and those with an open intent it
        blocks.

        Runs inside the mode change's transaction, so no approval can
        land between the change and the carry (PR #358 re-review, N3);
        a failure here fails the change. A fixed number of queries
        whatever the number of issues, plus the writes."""
        from app.services.inbox_service import InboxService

        inbox = InboxService()
        issue_ids = set(await inbox.open_decision_issue_ids(ritual.id))
        blockers = await OxydeTicketLimboBlocker.objects.filter(
            ritual_id=ritual.id, resolved_at=None,
        ).all()
        if blockers:
            limbos = await OxydeTicketLimbo.objects.filter(
                id__in=sorted({b.limbo_id for b in blockers}), cleared_at=None,
            ).all()
            issue_ids |= {limbo.issue_id for limbo in limbos}
        if not issue_ids:
            return
        ordered = sorted(issue_ids)
        attestations = {
            a.issue_id: a for a in await OxydeRitualAttestation.objects.filter(
                ritual_id=ritual.id, issue_id__in=ordered,
            ).all()
        }
        waiting: dict[str, InboxEntryKind] = {}
        for issue_id in ordered:
            attestation = attestations.get(issue_id)
            unapproved = attestation is not None and attestation.approved_at is None
            if ritual.approval_mode == ApprovalMode.GATE and (attestation is None or unapproved):
                waiting[issue_id] = InboxEntryKind.GATE_PENDING
            elif ritual.approval_mode == ApprovalMode.REVIEW and unapproved:
                waiting[issue_id] = InboxEntryKind.REVIEW_REQUESTED
        await inbox.settle_decisions_except(ritual.id, waiting)
        if not waiting:
            return
        project = await OxydeProject.objects.get_or_none(id=ritual.project_id)
        if project is None:
            return
        issues = {i.id: i for i in await OxydeIssue.objects.filter(id__in=sorted(waiting)).all()}
        for issue_id, kind in waiting.items():
            issue = issues.get(issue_id)
            if issue is None:
                continue
            if kind is InboxEntryKind.GATE_PENDING:
                # No email: nobody asked again; the request moved.
                await inbox.notify_gate_pending(
                    ritual=ritual, issue=issue, project=project,
                    requested_by_name="Someone", email=False,
                )
            else:
                # Not pushed to the attester, as at attest time (N2).
                await inbox.notify_review_requested(
                    ritual=ritual, issue=issue, project=project, attested_by_name="Someone",
                    attested_by_id=attestations[issue_id].attested_by,
                    attestation_note=attestations[issue_id].note,
                )

    @staticmethod
    async def _check_lets_nothing_go(ritual: OxydeRitual, by_person: bool) -> None:
        """A change after which nobody decides this ritual would let go the
        tickets claimed ahead of it (CHT-1379), so while there are any it
        takes a signed-in person, like turning the option on."""
        if not by_person and await claim_review.holds_any(ritual.id):
            raise PersonRequiredError(
                f"Tickets were claimed ahead of '{ritual.name}' and wait for its review, which this would "
                "skip. Have a person approve or reject them first, or make the change in the web app."
            )

    @staticmethod
    async def _let_claims_go(ritual: OxydeRitual) -> None:
        """Nobody decides this ritual now, so no claim waits for it. For
        good: changing it back must not hold them again, with nothing in
        any inbox to say so."""
        await OxydeRitualAttestation.objects.filter(
            ritual_id=ritual.id, approved_at=None,
        ).update(claimed_unapproved_at=None)

    async def delete(
        self, ritual: OxydeRitual, deleted_by_id: str | None = None, *, by_person: bool = False,
    ) -> None:
        """Soft-delete a ritual by marking it inactive. ``by_person`` as in
        ``create``.

        Open intents blocked by this ritual are explicitly released with
        an audit trail (INTENT_CANCELED), not silently orphaned: the
        deleted ritual would otherwise vanish from pending lists while
        the limbo row stayed open forever. Scrub semantics — no
        auto-transition fires; the user re-attempts.
        """
        from app.oxyde_models.issue import OxydeTicketLimbo, OxydeTicketLimboBlocker

        await self._check_lets_nothing_go(ritual, by_person)
        now = datetime.now(timezone.utc)
        # All-or-nothing: deactivation and blocker release commit together.
        # A crash between them would otherwise leave an inactive ritual
        # holding an open blocker that no pending list shows and that the
        # orphan cleanup (which requires an approved attestation) can
        # never recover.
        async with atomic():
            await self._repoint_group_past(ritual)
            ritual.is_active = False
            await ritual.save(update_fields={"is_active"})
            await self._let_claims_go(ritual)

            blockers = await OxydeTicketLimboBlocker.objects.filter(
                ritual_id=ritual.id, resolved_at=None,
            ).all()
            for blocker in blockers:
                intent = await OxydeTicketLimbo.objects.get_or_none(id=blocker.limbo_id)
                if intent is None or intent.cleared_at is not None:
                    continue
                # Conditional update: a concurrent gate-complete/approve
                # resolving the same blocker wins; don't clobber its
                # attribution.
                resolved = await OxydeTicketLimboBlocker.objects.filter(
                    id=blocker.id, resolved_at=None,
                ).update(resolved_at=now, resolved_by_id=deleted_by_id)
                if not resolved:
                    continue

                remaining = await OxydeTicketLimboBlocker.objects.filter(
                    limbo_id=intent.id, resolved_at=None,
                ).all()
                if remaining:
                    continue
                intent.cleared_at = now
                intent.cleared_by_id = deleted_by_id
                await intent.save(update_fields={"cleared_at", "cleared_by_id"})
                await OxydeIssueActivity.objects.create(
                    issue_id=intent.issue_id,
                    user_id=deleted_by_id or intent.requested_by_id,
                    activity_type=ActivityType.INTENT_CANCELED,
                    # The limbo type in new_value, as every other
                    # INTENT_CANCELED row; the reason in field_name (CHT-2193).
                    new_value=intent.limbo_type.value,
                    field_name=f"ritual '{ritual.name}' deleted",
                )

        await self._resolve_inbox_for_ritual(ritual.id)

    async def list_by_project(self, project_id: str, include_inactive: bool = False) -> list[OxydeRitual]:
        """List all rituals for a project."""
        query = OxydeRitual.objects.join("group").filter(project_id=project_id)
        if not include_inactive:
            query = query.filter(is_active=True)
        query = query.order_by("created_at")
        rituals = await query.all()

        return rituals

    # =========================================================================
    # Ritual Group CRUD
    # =========================================================================

    async def create_group(self, group_in: RitualGroupCreate, project_id: str) -> OxydeRitualGroup:
        """Create a new ritual group."""
        existing = await self.get_group_by_name(project_id, group_in.name)
        if existing:
            raise ValueError(f"A ritual group named '{group_in.name}' already exists in this project")

        group = await OxydeRitualGroup.objects.create(
            project_id=project_id,
            name=group_in.name,
            selection_mode=group_in.selection_mode,
        )
        # Attach empty rituals list for response compat
        group.rituals = []
        return group

    async def get_group_by_id(self, group_id: str) -> OxydeRitualGroup | None:
        """Get ritual group by ID."""
        group = await OxydeRitualGroup.objects.get_or_none(id=group_id)
        if group:
            rituals = await OxydeRitual.objects.filter(group_id=group_id, is_active=True).all()
            group.rituals = rituals
        return group

    async def get_group_by_name(self, project_id: str, name: str) -> OxydeRitualGroup | None:
        """Get ritual group by name within a project."""
        group = await OxydeRitualGroup.objects.filter(project_id=project_id, name=name).first()
        if group:
            rituals = await OxydeRitual.objects.filter(group_id=group.id, is_active=True).all()
            group.rituals = rituals
        return group

    async def list_groups_by_project(self, project_id: str) -> list[OxydeRitualGroup]:
        """List all ritual groups for a project."""
        groups = await OxydeRitualGroup.objects.filter(
            project_id=project_id
        ).order_by("created_at").all()
        for group in groups:
            rituals = await OxydeRitual.objects.filter(group_id=group.id, is_active=True).all()
            group.rituals = rituals
        return groups

    async def update_group(self, group: OxydeRitualGroup, group_in: RitualGroupUpdate) -> OxydeRitualGroup:
        """Update a ritual group."""
        update_data = group_in.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(group, field, value)
        await group.save(update_fields=set(update_data.keys()))
        return await self.get_group_by_id(group.id)

    async def delete_group(self, group: OxydeRitualGroup) -> None:
        """Delete a ritual group. Rituals get group_id=NULL via ON DELETE SET NULL."""
        await group.delete()

    # =========================================================================
    # Group Selection (the computation is pure, in ritual_selection.py)
    # =========================================================================

    async def _load_groups(self, rituals: list[OxydeRitual]) -> dict[str, OxydeRitualGroup]:
        """Every group the rituals belong to, in one query."""
        group_ids = sorted({r.group_id for r in rituals if r.group_id})
        if not group_ids:
            return {}
        return {g.id: g for g in await OxydeRitualGroup.objects.filter(id__in=group_ids).all()}

    async def _select(self, rituals: list[OxydeRitual], seed: str | None) -> Selection:
        """The selection for `seed` (a sprint id or an issue id). Reads
        only; see record_sprint_rotation for the one write."""
        return select(rituals, await self._load_groups(rituals), seed)

    async def _select_for_issue(
        self, rituals: list[OxydeRitual], issue_id: str, trigger: RitualTrigger,
        *, intent_id: str | None = None,
    ) -> Selection:
        """The selection for a ticket: `select` seeded by the issue id,
        except that a group whose member already blocks one of this
        ticket's intents stays on that member (CHT-1405).

        A ROUND_ROBIN pointer moves whenever *another* ticket claims or
        closes, so between the moment a ticket was offered `a` (an intent
        opened with a blocker on `a`) and the moment `a` is attested, the
        pure computation can already say `b`. The blocker row is the
        record of what was offered; pinning to it keeps the listing, the
        attest-time validation and the rotation this ticket records
        on the same ritual. `intent_id` names an intent that has just
        been cleared and is now being applied, which the open-intent
        lookup would no longer see.
        """
        groups = await self._load_groups(rituals)
        pins = await self._pinned_members(rituals, groups, issue_id, trigger, intent_id)
        if not pins:
            return select(rituals, groups, issue_id)
        free = [r for r in rituals if r.group_id not in pins]
        base = select(free, groups, issue_id)
        pinned_ids = set(pins.values())
        chosen = base.chosen + [r for r in rituals if r.id in pinned_ids]
        advances = dict(base.round_robin_advances)
        for group_id, ritual_id in pins.items():
            group = groups[group_id]
            if group.selection_mode == SelectionMode.ROUND_ROBIN and group.last_selected_ritual_id != ritual_id:
                advances[group_id] = ritual_id
        return Selection(chosen=chosen, round_robin_advances=advances)

    async def _pinned_members(
        self, rituals: list[OxydeRitual], groups: dict[str, OxydeRitualGroup],
        issue_id: str, trigger: RitualTrigger, intent_id: str | None,
    ) -> dict[str, str]:
        """group id -> the member a blocker on one of this ticket's open
        intents (plus `intent_id`) names, for the groups whose selection
        is one member. A blocker whose ritual is no longer in `rituals`
        (deleted, deactivated, conditions no longer matching) pins
        nothing, and the group is selected afresh."""
        if trigger == RitualTrigger.TICKET_CLAIM:
            limbo_type = LimboType.CLAIM
        elif trigger == RitualTrigger.TICKET_CLOSE:
            limbo_type = LimboType.CLOSE
        else:
            return {}
        candidates = {
            r.id: r for r in rituals
            if r.group_id in groups and groups[r.group_id].selection_mode != SelectionMode.PERCENTAGE
        }
        if not candidates:
            return {}
        intent_ids = {
            i.id for i in await OxydeTicketLimbo.objects.filter(
                issue_id=issue_id, limbo_type=limbo_type, cleared_at=None,
            ).all()
        }
        if intent_id:
            intent_ids.add(intent_id)
        pins: dict[str, str] = {}
        if trigger == RitualTrigger.TICKET_CLAIM:
            # A claim that went ahead of its review opened no intent; what
            # it was gated on is the ritual it still waits for (CHT-1379).
            for held in await claim_review.rituals_waiting_on(issue_id):
                if held.id in candidates:
                    pins.setdefault(candidates[held.id].group_id, held.id)
        if not intent_ids:
            return pins
        blockers = await OxydeTicketLimboBlocker.objects.filter(
            limbo_id__in=sorted(intent_ids),
        ).order_by("id").all()
        for blocker in blockers:
            ritual = candidates.get(blocker.ritual_id)
            if ritual is not None:
                pins.setdefault(ritual.group_id, ritual.id)
        return pins

    def _is_ritual_pending(self, ritual: OxydeRitual, attestation: OxydeRitualAttestation | None) -> bool:
        """Check if a ritual is still pending based on its attestation state."""
        if attestation is None:
            return True
        if ritual.approval_mode == ApprovalMode.REVIEW and attestation.approved_at is None:
            return True
        if ritual.approval_mode == ApprovalMode.GATE and attestation.approved_at is None:
            return True
        return False

    async def record_sprint_rotation(self, project_id: str, sprint_id: str) -> None:
        """Advance every ROUND_ROBIN sprint group past the ritual that gated
        `sprint_id`, so the next sprint's close selects its sibling
        (CHT-1280).

        Selection is pure while a sprint is open: get_pending_rituals
        computes "the ritual after last_selected" without writing, so the
        same ritual is offered by every listing, attestation and validation
        until the sprint rotates. The pointer moves exactly once, here, when
        the rotation actually happens (close_sprint's no-limbo path and
        complete_limbo's winner), and lands on the ritual this sprint was
        gated on, which is what the next selection advances from. Nothing
        else may advance it, or listing and validation drift apart.
        """
        rituals = await self.list_by_project(project_id)
        sprint_rituals = [r for r in rituals if r.trigger == RitualTrigger.EVERY_SPRINT]
        await self._apply_advances(await self._select(sprint_rituals, sprint_id))

    async def prepare_ticket_rotation(
        self, project_id: str, issue_id: str, trigger: RitualTrigger, *, intent_id: str | None = None,
    ) -> Selection:
        """The selection a pending claim (TICKET_CLAIM) or close
        (TICKET_CLOSE) of this ticket is gated on, for
        `record_ticket_rotation` to commit once the transition has
        happened (CHT-1405).

        Same rule as the sprint rotation: selection is pure while the
        transition is pending and the pointer moves exactly once, to the
        ritual the ticket was gated on. IssueService.update calls this
        *before* it writes the transition, over the same input the
        listing used (the trigger's rituals whose conditions match the
        pre-transition issue, seeded by the issue id, pinned to the
        ticket's intent), and commits the result inside the transition's
        transaction. Computing it after the write would evaluate a
        `status` condition against the new status and could land on a
        member the ticket was never offered. Empty when no ritual of the
        trigger is grouped, so the common case costs one query.
        """
        rituals = await self._ticket_rituals(project_id, issue_id, trigger)
        if not any(r.group_id for r in rituals):
            return Selection()
        return await self._select_for_issue(rituals, issue_id, trigger, intent_id=intent_id)

    async def record_ticket_rotation(self, selection: Selection) -> None:
        """Commit the pointer moves `prepare_ticket_rotation` computed.
        Called by IssueService.update inside the transition's transaction,
        after the status is saved."""
        await self._apply_advances(selection)

    async def _apply_advances(self, selection: Selection) -> None:
        for group_id, ritual_id in selection.round_robin_advances.items():
            await OxydeRitualGroup.objects.filter(id=group_id).update(last_selected_ritual_id=ritual_id)

    async def _repoint_group_past(self, ritual: OxydeRitual) -> None:
        """A member is leaving its group (deleted, deactivated, regrouped):
        if the group's ROUND_ROBIN pointer names it, move the pointer to
        the member before it so the rotation continues (CHT-1405). Runs
        against the ritual's pre-mutation `group_id`. Siblings are the
        members selection sees: active, same trigger."""
        if not ritual.group_id:
            return
        group = await OxydeRitualGroup.objects.get_or_none(id=ritual.group_id)
        if group is None or group.last_selected_ritual_id != ritual.id:
            return
        siblings = await OxydeRitual.objects.filter(
            group_id=ritual.group_id, is_active=True, trigger=ritual.trigger,
        ).all()
        group.last_selected_ritual_id = pointer_after_removal(siblings, ritual)
        await group.save(update_fields={"last_selected_ritual_id"})

    async def notify_sprint_limbo(self, sprint: OxydeSprint) -> None:
        """The sprint just entered limbo: put each pending sprint ritual an
        admin can act on in the admins' inboxes (CHT-2032). Best-effort,
        after commit: a failure here must not fail the close.

        Any entry still open from an earlier limbo of the project is
        settled first: only one sprint is ever in limbo, so it asks about
        nothing, and left open it would stand in for this limbo's entry
        under the earlier sprint's title (PR #549 review)."""
        await self.settle_sprint_ritual_entries(sprint.project_id)
        try:
            project = await OxydeProject.objects.get_or_none(id=sprint.project_id)
            if project is None:
                return
            for ritual in await self.get_pending_rituals(sprint.project_id, sprint.id):
                await self._notify_sprint_ritual(ritual, sprint, project)
        except Exception:
            logger.exception("Failed to write sprint ritual inbox entries for sprint=%s", sprint.id)

    async def _notify_sprint_ritual(self, ritual: OxydeRitual, sprint: OxydeSprint, project) -> None:
        """One pending sprint ritual's entry, if an admin is what it waits
        on: a GATE always, a REVIEW once attested. AUTO waits on whoever
        attests, which is not a decision."""
        from app.services.inbox_service import InboxService

        if ritual.approval_mode == ApprovalMode.GATE:
            await InboxService().notify_sprint_ritual(ritual=ritual, sprint=sprint, project=project)
        elif ritual.approval_mode == ApprovalMode.REVIEW:
            attestation = await self.get_attestation(ritual.id, sprint.id)
            if attestation is not None and attestation.approved_at is None:
                await InboxService().notify_sprint_ritual(
                    ritual=ritual, sprint=sprint, project=project, attestation=attestation,
                )

    async def settle_sprint_ritual_entries(self, project_id: str, ritual_id: str | None = None) -> None:
        """Settle SPRINT_RITUAL inbox entries (CHT-2032), best-effort."""
        try:
            from app.services.inbox_service import InboxService
            await InboxService().resolve_sprint_rituals(project_id, ritual_id)
        except Exception:
            logger.exception(
                "Failed to settle sprint ritual inbox entries for project=%s ritual=%s",
                project_id, ritual_id,
            )

    async def _resync_sprint_ritual_entries(self, ritual: OxydeRitual) -> None:
        """A sprint ritual changed mode: what its entries offer no longer
        fits (a gate is signed off, a review approved). Settle them, and
        if the project is in limbo on it, ask again in the new mode."""
        await self.settle_sprint_ritual_entries(ritual.project_id, ritual.id)
        try:
            sprint = await OxydeSprint.objects.filter(project_id=ritual.project_id, limbo=True).first()
            if sprint is None:
                return
            pending = await self.get_pending_rituals(ritual.project_id, sprint.id)
            if any(r.id == ritual.id for r in pending):
                project = await OxydeProject.objects.get_or_none(id=ritual.project_id)
                if project is not None:
                    await self._notify_sprint_ritual(ritual, sprint, project)
        except Exception:
            logger.exception("Failed to re-ask sprint ritual=%s after a mode change", ritual.id)

    async def _recheck_limbo(self, project_id: str) -> None:
        """A ritual stopped being a sprint ritual: the project's limbo may
        have been waiting on nothing else. Best-effort, after commit."""
        try:
            sprint = await OxydeSprint.objects.filter(project_id=project_id, limbo=True).first()
            if sprint is not None:
                await self._maybe_clear_limbo(sprint.id)
        except Exception:
            logger.exception("Failed to recheck limbo for project=%s", project_id)

    async def get_pending_rituals(
        self, project_id: str, sprint_id: str
    ) -> list[OxydeRitual]:
        """Get EVERY_SPRINT rituals that haven't been completed for a sprint."""
        rituals = await self.list_by_project(project_id)

        sprint_rituals = [r for r in rituals if r.trigger == RitualTrigger.EVERY_SPRINT]
        selected_rituals = (await self._select(sprint_rituals, sprint_id)).chosen

        pending = []
        for ritual in selected_rituals:
            attestation = await self.get_attestation(ritual.id, sprint_id)
            if self._is_ritual_pending(ritual, attestation):
                pending.append(ritual)

        return pending

    CONDITION_FIELDS = {"estimate", "priority", "issue_type", "status", "labels"}
    CONDITION_OPERATORS = {"eq", "in", "gte", "lte", "contains", "isnull"}

    def _evaluate_conditions(self, ritual: OxydeRitual, issue: OxydeIssue) -> bool:
        """Evaluate ritual conditions against an issue."""
        if not ritual.conditions:
            return True

        try:
            conditions = json.loads(ritual.conditions)
        except json.JSONDecodeError:
            return False

        if not conditions:
            return True
        if not isinstance(conditions, dict):
            # Not a field__operator map: applies to no ticket (fails
            # closed, like an unknown field) instead of a 500.
            return False

        # Get label names — labels are loaded via prefetch or manual attachment
        labels = getattr(issue, 'labels', []) or []
        label_names = [label.name for label in labels]

        for key, expected_value in conditions.items():
            parts = key.split("__")
            if len(parts) != 2:
                return False

            field, operator = parts

            if field not in self.CONDITION_FIELDS:
                return False
            if operator not in self.CONDITION_OPERATORS:
                return False

            if field == "estimate":
                actual_value = issue.estimate
            elif field == "priority":
                pval = issue.priority
                # Oxyde stores enum NAMES; conditions use VALUES
                if isinstance(pval, IssuePriority):
                    actual_value = pval.value
                elif pval:
                    actual_value = IssuePriority[pval].value
                else:
                    actual_value = None
            elif field == "issue_type":
                tval = issue.issue_type
                if isinstance(tval, IssueType):
                    actual_value = tval.value
                elif tval:
                    actual_value = IssueType[tval].value
                else:
                    actual_value = None
            elif field == "status":
                sval = issue.status
                if isinstance(sval, IssueStatus):
                    actual_value = sval.value
                elif sval:
                    actual_value = IssueStatus[sval].value
                else:
                    actual_value = None
            elif field == "labels":
                actual_value = label_names
            else:
                return False

            try:
                if not self._condition_holds(operator, actual_value, expected_value):
                    return False
            except TypeError:
                # A value stored before validation checked types (CHT-1459):
                # fail closed, like an unknown field, instead of a 500, and
                # say so, since the ritual is now skipped (PR #587 review).
                logger.warning(
                    "Ritual %s (%s) has a condition the server cannot compare, %s=%r; "
                    "it applies to no ticket until fixed with `chaotic ritual update --conditions`",
                    ritual.name, ritual.id, key, expected_value,
                )
                return False

        return True

    @staticmethod
    def _condition_holds(operator: str, actual_value, expected_value) -> bool:
        """One condition against an issue's value; gte/lte against a null
        value are false (fail-closed)."""
        if operator == "eq":
            return actual_value == expected_value
        if operator == "gte":
            return actual_value is not None and actual_value >= expected_value
        if operator == "lte":
            return actual_value is not None and actual_value <= expected_value
        if operator == "in":
            return actual_value in expected_value
        if operator == "contains":
            wanted = expected_value if isinstance(expected_value, list) else [expected_value]
            return all(v in actual_value for v in wanted)
        if operator == "isnull":
            # No labels counts as empty, like no estimate.
            return (actual_value is None or actual_value == []) == expected_value
        return False

    async def _ticket_rituals(
        self, project_id: str, issue_id: str, trigger: RitualTrigger,
    ) -> list[OxydeRitual]:
        """The project's active rituals of `trigger` whose conditions
        match the issue as it is now: the input of every ticket selection."""
        issue = await OxydeIssue.objects.prefetch("labels").filter(id=issue_id).first()
        if not issue:
            return []
        rituals = await self.list_by_project(project_id)
        return [
            r for r in rituals
            if r.trigger == trigger and self._evaluate_conditions(r, issue)
        ]

    async def _pending_ticket_rituals(
        self, project_id: str, issue_id: str, trigger: RitualTrigger,
    ) -> list[OxydeRitual]:
        rituals = await self._ticket_rituals(project_id, issue_id, trigger)
        selected = (await self._select_for_issue(rituals, issue_id, trigger)).chosen
        pending = []
        for ritual in selected:
            attestation = await self.get_issue_attestation(ritual.id, issue_id)
            if self._is_ritual_pending(ritual, attestation):
                pending.append(ritual)
        return pending

    async def get_pending_ticket_rituals(
        self, project_id: str, issue_id: str
    ) -> list[OxydeRitual]:
        """Get TICKET_CLOSE rituals that haven't been completed for an issue."""
        return await self._pending_ticket_rituals(project_id, issue_id, RitualTrigger.TICKET_CLOSE)

    async def get_pending_claim_rituals(
        self, project_id: str, issue_id: str
    ) -> list[OxydeRitual]:
        """Get TICKET_CLAIM rituals that haven't been completed for an
        issue. One it was claimed ahead of (CHT-1379) stays pending until
        a person decides it, even if the ticket has since stopped matching
        its conditions."""
        pending = await self._pending_ticket_rituals(project_id, issue_id, RitualTrigger.TICKET_CLAIM)
        listed = {r.id for r in pending}
        held = [r for r in await claim_review.rituals_waiting_on(issue_id) if r.id not in listed]
        # Its group asked for that one, so for no other member.
        taken = {
            g.id for g in (await self._load_groups(held)).values() if g.selection_mode != SelectionMode.PERCENTAGE
        }
        return [r for r in pending if r.group_id not in taken] + held

    async def attestations_to_claim_on(
        self, pending: list[OxydeRitual], issue_id: str,
    ) -> list[OxydeRitualAttestation] | None:
        """The attestations that let a ticket be claimed ahead of its
        review (CHT-1379): one for every pending claim ritual, each of
        which allows it. None when any of them does not."""
        found = []
        for ritual in pending:
            if not ritual.claim_before_approval or ritual.approval_mode != ApprovalMode.REVIEW:
                return None
            attestation = await self.get_issue_attestation(ritual.id, issue_id)
            if attestation is None:
                return None
            found.append(attestation)
        return found or None

    async def mark_claimed_unapproved(self, attestations: list[OxydeRitualAttestation]) -> bool:
        """Record that a ticket was claimed on these attestations. False
        if one was rejected since it was read, and so is gone. Runs inside
        the claim's transaction. A claim taken up again after its lease
        ran out keeps the time of the first: the work began then."""
        now = datetime.now(timezone.utc)
        for attestation in attestations:
            await OxydeRitualAttestation.objects.filter(
                id=attestation.id, approved_at=None, claimed_unapproved_at=None,
            ).update(claimed_unapproved_at=now)
            if not await OxydeRitualAttestation.objects.filter(id=attestation.id).exists():
                return False
        return True

    async def _claim_review_answered(self, attestation: OxydeRitualAttestation) -> None:
        """A person approved the attestation a ticket was claimed on: tell
        open pages, whose ticket says it waits for review. Best effort."""
        if attestation.claimed_unapproved_at is None:
            return
        try:
            from app.services.issue_service import IssueService

            issue = await OxydeIssue.objects.get_or_none(id=attestation.issue_id)
            if issue is not None:
                await IssueService()._broadcast_issue_updated(issue)
        except Exception:
            logger.exception("Failed to broadcast the answered claim of issue=%s", attestation.issue_id)

    async def get_issue_attestation(
        self, ritual_id: str, issue_id: str
    ) -> OxydeRitualAttestation | None:
        """Get attestation for a ritual/issue combo."""
        return await OxydeRitualAttestation.objects.filter(
            ritual_id=ritual_id, issue_id=issue_id,
        ).first()

    async def get_attestation(
        self, ritual_id: str, sprint_id: str
    ) -> OxydeRitualAttestation | None:
        """Get attestation for a ritual/sprint combo."""
        return await OxydeRitualAttestation.objects.filter(
            ritual_id=ritual_id, sprint_id=sprint_id,
        ).first()

    async def attest(
        self,
        ritual: OxydeRitual,
        sprint_id: str,
        user_id: str,
        note: str | None = None,
        *,
        document_id: str | None = None,
        url: str | None = None,
    ) -> OxydeRitualAttestation:
        """Attest to a ritual for a sprint."""
        if ritual.trigger != RitualTrigger.EVERY_SPRINT:
            raise ValueError(
                f"Ritual '{ritual.name}' is not a sprint ritual. "
                f"Only rituals with trigger=EVERY_SPRINT can be attested for sprints. "
                f"This ritual has trigger={ritual.trigger.value}."
            )

        await self._validate_not_agent_for_gate(ritual, user_id)
        if ritual.approval_mode == ApprovalMode.GATE:
            raise ValueError(
                f"Ritual '{ritual.name}' is GATE mode. "
                "Use complete_gate_ritual to perform it."
            )
        self._validate_note(ritual, note)
        artifact_ref = await self._sprint_artifact(ritual, sprint_id, user_id, document_id, url)

        ritual_id = ritual.id

        existing = await self.get_attestation(ritual_id, sprint_id)
        if existing:
            return existing

        data = dict(
            ritual_id=ritual_id,
            sprint_id=sprint_id,
            attested_by=user_id,
            note=note,
            artifact_ref=artifact_ref,
        )

        if ritual.approval_mode == ApprovalMode.AUTO:
            data["approved_by"] = user_id
            data["approved_at"] = datetime.now(timezone.utc)

        try:
            attestation = await OxydeRitualAttestation.objects.create(**data)
        except IntegrityError:
            # Race condition — check if another request created it
            existing = await self.get_attestation(ritual_id, sprint_id)
            if existing:
                return existing
            raise

        # Check if this clears limbo
        try:
            await self._maybe_clear_limbo(sprint_id)
        except Exception:
            logger.exception(
                "Failed to check/clear limbo for sprint=%s after attestation",
                sprint_id,
            )

        # A REVIEW attestation on a sprint in limbo now waits on an admin
        # (CHT-2032). Before limbo, the close asks for it.
        if ritual.approval_mode == ApprovalMode.REVIEW:
            try:
                sprint = await OxydeSprint.objects.get_or_none(id=sprint_id)
                if sprint is not None and sprint.limbo:
                    project = await OxydeProject.objects.get_or_none(id=sprint.project_id)
                    if project is not None:
                        await self._notify_sprint_ritual(ritual, sprint, project)
            except Exception:
                logger.exception("Failed to write the sprint review inbox entry for ritual=%s", ritual.id)

        # Broadcast sprint attest. Sprint-level events were silent before;
        # without this, frontends and the agent await primitive can't see
        # them.
        await self._broadcast_sprint_event(
            ritual, sprint_id, "ritual_attested",
            {"ritual_id": ritual.id, "ritual_name": ritual.name,
             "sprint_id": sprint_id, "attestation_id": attestation.id},
        )

        return attestation

    async def _broadcast_sprint_event(
        self, ritual: OxydeRitual, sprint_id: str,
        event_type: str, payload: dict,
    ) -> None:
        """Broadcast a sprint-level attestation event. Best-effort."""
        try:
            from app.oxyde_models.project import OxydeProject as _OP
            from app.websocket import broadcast_attestation_event
            project = await _OP.objects.get_or_none(id=ritual.project_id)
            if project is None:
                return
            await broadcast_attestation_event(
                project.team_id, event_type, payload,
                project_id=project.id,
            )
        except Exception:
            logger.exception(
                "Failed to broadcast sprint event %s for ritual=%s sprint=%s",
                event_type, ritual.id, sprint_id,
            )

    async def attest_for_issue(
        self,
        ritual: OxydeRitual,
        issue_id: str,
        user_id: str,
        note: str | None = None,
        *,
        document_id: str | None = None,
        url: str | None = None,
    ) -> OxydeRitualAttestation:
        """Attest to a ticket ritual for an issue."""
        allowed_triggers = {RitualTrigger.TICKET_CLOSE, RitualTrigger.TICKET_CLAIM}
        if ritual.trigger not in allowed_triggers:
            raise ValueError(
                f"Ritual '{ritual.name}' is not a ticket-level ritual. "
                f"Only rituals with trigger=TICKET_CLOSE or TICKET_CLAIM can be attested for issues. "
                f"This ritual has trigger={ritual.trigger.value}."
            )

        # Prefetch labels so _validate_conditions_match can evaluate
        # `labels__contains` / `labels__eq` rules without silently
        # treating issue.labels as empty.
        issue = await OxydeIssue.objects.prefetch("labels").filter(id=issue_id).first()
        if not issue:
            raise ValueError(f"Issue '{issue_id}' not found")
        if ritual.project_id != issue.project_id:
            raise ValueError(
                f"Ritual '{ritual.name}' does not belong to the same project as the issue"
            )

        # Attest is decoupled from the gate: the gate fires at the actual
        # status transition (in IssueService), so attestation is allowed
        # in any status — including retroactive record-keeping after the
        # transition already occurred. The trigger names express intent
        # (which rituals to list when), not enforcement at attest time.
        await self._validate_not_agent_for_gate(ritual, user_id)
        if ritual.approval_mode == ApprovalMode.GATE:
            # Humans use complete_gate_ritual_for_issue, which both attests
            # and approves in one step. Direct attest on a GATE ritual is
            # the wrong entry point — route the caller to the right path.
            raise ValueError(
                f"Ritual '{ritual.name}' is GATE mode. "
                "Use complete_gate_ritual_for_issue to perform it."
            )
        # Whether it applies comes before the note (PR #685 review).
        await self._validate_conditions_match(ritual, issue)
        self._validate_note(ritual, note)
        await self._validate_group_selection(ritual, issue_id, issue)
        artifact_ref = await self._validate_artifact(
            ritual, user_id, document_id=document_id, url=url,
            since=issue.created_at, since_label="the ticket", scope=("issue_id", issue_id),
        )

        ritual_id = ritual.id
        ritual_name = ritual.name

        existing = await self.get_issue_attestation(ritual_id, issue_id)
        if existing:
            return existing

        data = dict(
            ritual_id=ritual_id,
            issue_id=issue_id,
            attested_by=user_id,
            note=note,
            artifact_ref=artifact_ref,
        )

        if ritual.approval_mode == ApprovalMode.AUTO:
            data["approved_by"] = user_id
            data["approved_at"] = datetime.now(timezone.utc)

        try:
            attestation = await OxydeRitualAttestation.objects.create(**data)
            # Log activity
            await OxydeIssueActivity.objects.create(
                issue_id=issue_id,
                user_id=user_id,
                activity_type=ActivityType.RITUAL_ATTESTED,
                field_name=ritual_name,
                new_value=note,
            )
        except IntegrityError:
            existing = await self.get_issue_attestation(ritual_id, issue_id)
            if existing:
                return existing
            raise

        # A re-attest answers an earlier rejection (CHT-1606).
        try:
            await self.supersede_rejections(ritual_id, issue_id)
        except Exception:
            logger.exception(
                "Failed to supersede rejections for ritual=%s issue=%s", ritual_id, issue_id,
            )

        # Broadcast issue-level attest. Emitted here (not just at the API
        # layer) so internal callers are observable too — same doctrine as
        # the other intent-lifecycle events.
        try:
            from app.websocket import broadcast_attestation_event
            from app.oxyde_models.project import OxydeProject as _OP
            project = await _OP.objects.get_or_none(id=issue.project_id)
            if project is not None:
                await broadcast_attestation_event(
                    project.team_id,
                    "ritual_attested",
                    {
                        "ritual_id": ritual_id,
                        "ritual_name": ritual_name,
                        "issue_id": issue_id,
                        "attestation_id": attestation.id,
                    },
                    project_id=project.id,
                )
        except Exception:
            logger.exception(
                "Failed to broadcast ritual_attested for issue=%s", issue_id,
            )

        # AUTO attestation is also approval — it clears limbo (and may fire
        # the one-step auto-transition if it's the last block). If there's
        # no existing limbo (standalone attest with no prior intent
        # expression), ensure one exists so the state-machine event has an
        # audit row, then clear it.
        if ritual.approval_mode == ApprovalMode.AUTO:
            try:
                await self._ensure_and_clear_limbo_for_attest(
                    ritual, issue_id, user_id,
                )
            except Exception:
                logger.exception(
                    "Failed to clear ticket limbo after AUTO attest "
                    "ritual=%s issue=%s", ritual_id, issue_id,
                )

        # REVIEW mode: this attestation now needs an admin's approval --
        # fan out an inbox entry (CHT-1250). No email (CHT-1251 is
        # gate-requests + invitations only).
        if ritual.approval_mode == ApprovalMode.REVIEW:
            try:
                await self._notify_review_requested(ritual, issue, user_id, attestation.note)
            except Exception:
                logger.exception(
                    "Failed to write review-requested inbox entries for "
                    "ritual=%s issue=%s", ritual_id, issue_id,
                )

        return attestation

    async def _notify_review_requested(
        self, ritual: "OxydeRitual", issue: "OxydeIssue", attested_by_id: str, note: str | None,
    ) -> None:
        """CHT-1250: fan a review_requested inbox entry out to every team
        admin now that `ritual` has been attested on `issue`.
        """
        from app.oxyde_models.project import OxydeProject as _OP
        from app.services.inbox_service import InboxService
        from app.services.user_service import UserService

        project = await _OP.objects.get_or_none(id=issue.project_id)
        if project is None:
            return
        attester = await UserService().get_by_id(attested_by_id) if attested_by_id else None
        await InboxService().notify_review_requested(
            ritual=ritual, issue=issue, project=project,
            attested_by_name=attester.name if attester else "Someone",
            attested_by_id=attested_by_id,
            attestation_note=note,
        )

    async def _ensure_and_clear_limbo_for_attest(
        self, ritual: OxydeRitual, issue_id: str, user_id: str,
    ) -> None:
        """For AUTO attestations: guarantee a blocker audit row exists
        for this (ritual, issue) under an intent of the right type,
        then resolve it. Covers both normal flow (intent opened by
        status update) and standalone attest (no prior intent — a
        single-blocker audit-only intent is created here).

        Standalone attest MUST NOT trigger the one-step auto-transition:
        the user never expressed intent. We detect "no prior intent"
        and pass fire_transition=False through `_clear_ticket_limbo`.

        Wrapped in `async with atomic():` so a concurrent claim/close
        attempt cannot steal the intent slot between our SELECT and
        INSERT. If a real intent appears mid-flight, the IntegrityError
        on our INSERT triggers an in-transaction re-check; we treat
        the resulting state as "had_prior_intent" so the caller's
        legitimate auto-transition can fire.
        """
        from app.oxyde_models.issue import OxydeTicketLimboBlocker

        if ritual.trigger == RitualTrigger.TICKET_CLAIM:
            limbo_type = LimboType.CLAIM
        elif ritual.trigger == RitualTrigger.TICKET_CLOSE:
            limbo_type = LimboType.CLOSE
        else:
            return

        # Decision rule for had_prior_intent:
        #   * had_prior_intent = True  iff a blocker for OUR ritual was
        #     already registered under an open intent at attest time.
        #     That's the only definitive signal that someone else
        #     EXPRESSED intent involving this ritual (via the
        #     status-update path in _open_intent_with_limbo).
        #   * had_prior_intent = False otherwise — including when an
        #     audit-only intent (or another user's intent for a
        #     different ritual) happens to be open. Standalone attests
        #     don't fire transitions through other people's intents.
        had_prior_intent = False

        # Whole audit lifecycle inside one atomic block: create the
        # audit intent, attach our blocker, immediately resolve and
        # close. By commit time the audit intent is already cleared and
        # invisible to any future SELECT … cleared_at IS NULL — so it
        # can't lock out a legitimate claim/close, and it can't be
        # mistaken for a real intent by a concurrent peer attest.
        # Serialised by atomic(), which is SQLite's writer from its start
        # (app.db.write_queue, CHT-1411): of two callers here, the second
        # reads what the first committed.
        now = datetime.now(timezone.utc)
        async with atomic():
            existing_intent = await OxydeTicketLimbo.objects.filter(
                issue_id=issue_id,
                limbo_type=limbo_type,
                cleared_at=None,
            ).first()

            if existing_intent is not None:
                # Real or peer-audit intent. Only flip
                # had_prior_intent if our ritual was already a blocker
                # under this intent — that proves an
                # _open_intent_with_limbo path put it there. Otherwise
                # treat as audit (peer's intent doesn't grant ours).
                existing_blocker = await OxydeTicketLimboBlocker.objects.filter(
                    limbo_id=existing_intent.id,
                    ritual_id=ritual.id,
                ).first()
                had_prior_intent = existing_blocker is not None and existing_blocker.resolved_at is None
                if existing_blocker is None:
                    try:
                        new_blocker = await OxydeTicketLimboBlocker.objects.create(
                            limbo_id=existing_intent.id,
                            ritual_id=ritual.id,
                        )
                        # If we joined a peer's intent, resolve our
                        # blocker right here so we don't leave the
                        # peer's intent dangling on our ritual.
                        new_blocker.resolved_at = now
                        new_blocker.resolved_by_id = user_id
                        await new_blocker.save(update_fields={"resolved_at", "resolved_by_id"})
                    except IntegrityError:
                        pass
                elif existing_blocker.resolved_at is None and not had_prior_intent:
                    # Existing blocker but already resolved? Shouldn't
                    # happen given the filter above, but defensive.
                    pass
            else:
                # No intent open. Create audit intent + blocker, both
                # immediately resolved/cleared so they never expose an
                # exclusive-lock window or mislead a peer.
                try:
                    audit_intent = await OxydeTicketLimbo.objects.create(
                        issue_id=issue_id,
                        limbo_type=limbo_type,
                        requested_by_id=user_id,
                    )
                    audit_blocker = await OxydeTicketLimboBlocker.objects.create(
                        limbo_id=audit_intent.id,
                        ritual_id=ritual.id,
                    )
                    audit_blocker.resolved_at = now
                    audit_blocker.resolved_by_id = user_id
                    await audit_blocker.save(update_fields={"resolved_at", "resolved_by_id"})
                    audit_intent.cleared_at = now
                    audit_intent.cleared_by_id = user_id
                    await audit_intent.save(update_fields={"cleared_at", "cleared_by_id"})
                except IntegrityError:
                    # A real claim/close just opened in another tx
                    # before our INSERT could land. Re-check inside
                    # this transaction — if its blocker for our
                    # ritual is already there, we've genuinely racing
                    # past a real intent and should fire.
                    rechecked = await OxydeTicketLimbo.objects.filter(
                        issue_id=issue_id,
                        limbo_type=limbo_type,
                        cleared_at=None,
                    ).first()
                    if rechecked is not None:
                        rechecked_blocker = await OxydeTicketLimboBlocker.objects.filter(
                            limbo_id=rechecked.id,
                            ritual_id=ritual.id,
                        ).first()
                        had_prior_intent = (
                            rechecked_blocker is not None
                            and rechecked_blocker.resolved_at is None
                        )

        # Outside the atomic: if a real prior intent existed, fire the
        # one-step auto-transition through _clear_ticket_limbo (which
        # may emit broadcasts via apply_intent_transition). The audit
        # path needs no further work — it's already closed.
        if had_prior_intent:
            await self._clear_ticket_limbo(
                ritual, issue_id, user_id, fire_transition=True,
            )

    async def complete_gate_ritual_for_issue(
        self,
        ritual: OxydeRitual,
        issue_id: str,
        user_id: str,
        note: str | None = None,
        *,
        document_id: str | None = None,
        url: str | None = None,
    ) -> OxydeRitualAttestation:
        """Complete a GATE mode ticket ritual — human-only."""
        allowed_triggers = {RitualTrigger.TICKET_CLOSE, RitualTrigger.TICKET_CLAIM}
        if ritual.trigger not in allowed_triggers:
            raise ValueError(
                f"Ritual '{ritual.name}' is not a ticket-level ritual. "
                f"Only rituals with trigger=TICKET_CLOSE or TICKET_CLAIM can be completed for issues. "
                f"This ritual has trigger={ritual.trigger.value}."
            )

        # Prefetch labels (see attest_for_issue for rationale).
        issue = await OxydeIssue.objects.prefetch("labels").filter(id=issue_id).first()
        if not issue:
            raise ValueError(f"Issue '{issue_id}' not found")
        if ritual.project_id != issue.project_id:
            raise ValueError(
                f"Ritual '{ritual.name}' does not belong to the same project as the issue"
            )

        # Decoupled from the status gate (same reasoning as attest_for_issue).
        if ritual.approval_mode != ApprovalMode.GATE:
            raise ValueError(
                f"Ritual '{ritual.name}' is not a GATE ritual. "
                "Use attest_for_issue instead."
            )
        await self._validate_not_agent_for_gate(ritual, user_id)
        # Whether it applies comes before the note (PR #685 review). A
        # ticket claimed ahead of it waits for it whatever changed since.
        held = ritual.id in {r.id for r in await claim_review.rituals_waiting_on(issue_id)}
        if not held:
            await self._validate_conditions_match(ritual, issue)
        self._validate_note(ritual, note)
        if not held:
            await self._validate_group_selection(ritual, issue_id, issue)
        artifact_ref = await self._validate_artifact(
            ritual, user_id, document_id=document_id, url=url,
            since=issue.created_at, since_label="the ticket", scope=("issue_id", issue_id),
        )

        ritual_id = ritual.id
        ritual_name = ritual.name

        existing = await self.get_issue_attestation(ritual_id, issue_id)
        if existing and existing.approved_at is not None:
            return existing
        now = datetime.now(timezone.utc)
        if existing:
            # Attested while the ritual was in REVIEW mode and never
            # approved; it is a GATE now (CHT-1626 review, finding 1).
            # Returning it as it was left the issue blocked with nothing
            # able to approve it. The completion replaces it, as a fresh
            # one would read: the completer's note and artifact, by them,
            # now. The attester's evidence is never approved in the
            # completer's name (PR #358 re-review, N1). Compare-and-set on
            # approved_at, like _approve_atomic: a concurrent approver wins.
            completion = dict(
                attested_by=user_id, attested_at=now, approved_by=user_id, approved_at=now,
                note=note, artifact_ref=artifact_ref,
            )
            updated = await OxydeRitualAttestation.objects.filter(
                id=existing.id, approved_at=None,
            ).update(**completion)
            if updated:
                for field, value in completion.items():
                    setattr(existing, field, value)
                await OxydeIssueActivity.objects.create(
                    issue_id=issue_id, user_id=user_id,
                    activity_type=ActivityType.RITUAL_ATTESTED, field_name=ritual_name, new_value=note,
                )
                return await self._after_gate_completed(ritual, issue_id, user_id, existing)
            # Lost the race. An approver who won is answered with their
            # row. A reject that deleted the attestation in between leaves
            # nothing, and the completion goes ahead as a fresh one below:
            # a human may complete a gate after a rejection, which it then
            # supersedes (PR #358 re-review 2, R1).
            fresh = await self.get_issue_attestation(ritual_id, issue_id)
            if fresh is not None:
                return fresh

        try:
            attestation = await OxydeRitualAttestation.objects.create(
                ritual_id=ritual_id,
                issue_id=issue_id,
                attested_by=user_id,
                attested_at=now,
                approved_by=user_id,
                approved_at=now,
                note=note,
                artifact_ref=artifact_ref,
            )
            await OxydeIssueActivity.objects.create(
                issue_id=issue_id,
                user_id=user_id,
                activity_type=ActivityType.RITUAL_ATTESTED,
                field_name=ritual_name,
                new_value=note,
            )
        except IntegrityError:
            existing = await self.get_issue_attestation(ritual_id, issue_id)
            if existing:
                return existing
            raise

        return await self._after_gate_completed(ritual, issue_id, user_id, attestation)

    async def _after_gate_completed(
        self, ritual: OxydeRitual, issue_id: str, user_id: str, attestation: OxydeRitualAttestation,
    ) -> OxydeRitualAttestation:
        """What follows a gate's completion: rejections, limbo, inbox."""
        ritual_id = ritual.id
        # A human completed the gate after all: any rejection of the
        # request is moot (CHT-1606).
        try:
            await self.supersede_rejections(ritual_id, issue_id)
        except Exception:
            logger.exception(
                "Failed to supersede rejections for ritual=%s issue=%s", ritual_id, issue_id,
            )

        try:
            await self._clear_ticket_limbo(ritual, issue_id, user_id)
        except Exception:
            logger.exception(
                "Failed to clear ticket limbo for ritual=%s issue=%s",
                ritual_id, issue_id,
            )

        # CHT-1250: the gate just got completed -- no one is "awaiting" it
        # anymore, so resolve every admin's gate_pending inbox entry for it.
        try:
            from app.services.inbox_service import InboxService
            await InboxService().resolve_gate_or_review(ritual_id=ritual_id, issue_id=issue_id)
        except Exception:
            logger.exception(
                "Failed to resolve gate-pending inbox entries for ritual=%s issue=%s",
                ritual_id, issue_id,
            )

        await self._claim_review_answered(attestation)
        return attestation

    async def _validate_approve_mode_and_pending(
        self, attestation: OxydeRitualAttestation, expected_trigger: "RitualTrigger | None" = None,
    ) -> "OxydeRitual":
        """Service-layer guards for approve(): the attestation's ritual
        must be REVIEW mode (AUTO is auto-approved at write; GATE is
        approved-on-attestation), the attestation must not already be
        approved, and the trigger must match the call site (sprint vs
        issue).
        """
        if attestation.approved_at is not None:
            raise ValueError(
                "Attestation is already approved; cannot approve again."
            )
        ritual = await OxydeRitual.objects.get_or_none(id=attestation.ritual_id)
        if ritual is None:
            raise ValueError(
                f"Attestation references missing ritual {attestation.ritual_id}."
            )
        if ritual.approval_mode != ApprovalMode.REVIEW:
            raise ValueError(
                f"Ritual '{ritual.name}' is {ritual.approval_mode.value} mode; "
                "only REVIEW attestations require explicit approval."
            )
        if expected_trigger is not None and ritual.trigger != expected_trigger:
            raise ValueError(
                f"Ritual '{ritual.name}' has trigger={ritual.trigger.value}; "
                f"this approve path requires trigger={expected_trigger.value}."
            )
        return ritual

    @staticmethod
    async def _approve_atomic(
        attestation: OxydeRitualAttestation, approver_id: str, note: str | None = None,
    ) -> None:
        """Compare-and-set approval: a single conditional UPDATE guarded
        by `approved_at IS NULL`. The instance-level check in
        `_validate_approve_mode_and_pending` is only a fast-path guard —
        two concurrent approvers both pass it, so the DB write must be
        the serializer. The loser matches zero rows and gets the same
        already-approved error, and its note is never stored.
        """
        now = datetime.now(timezone.utc)
        updated = await OxydeRitualAttestation.objects.filter(
            id=attestation.id, approved_at=None,
        ).update(approved_by=approver_id, approved_at=now, approval_note=note)
        if not updated:
            raise ValueError(
                "Attestation is already approved; cannot approve again."
            )
        attestation.approved_by = approver_id
        attestation.approved_at = now
        attestation.approval_note = note

    async def _tell_attester_of_note(
        self, ritual: OxydeRitual, attestation: OxydeRitualAttestation,
    ) -> None:
        """Put an approval's note in the attester's inbox (CHT-2359).
        Best-effort, and nothing without a note: a plain approval tells
        nobody, as before."""
        if not attestation.approval_note:
            return
        try:
            from app.services.inbox_service import InboxService

            project = await OxydeProject.objects.get_or_none(id=ritual.project_id)
            if project is None:
                return
            issue = sprint = None
            if attestation.issue_id:
                issue = await OxydeIssue.objects.get_or_none(id=attestation.issue_id)
            elif attestation.sprint_id:
                sprint = await OxydeSprint.objects.get_or_none(id=attestation.sprint_id)
            if issue is None and sprint is None:
                return
            await InboxService().notify_review_approved(
                ritual=ritual, project=project, attestation=attestation, issue=issue, sprint=sprint,
            )
        except Exception:
            logger.exception(
                "Failed to notify the attester of an approval note ritual=%s attestation=%s",
                ritual.id, attestation.id,
            )

    async def approve(
        self, attestation: OxydeRitualAttestation, approver_id: str, *, note: str | None = None,
    ) -> OxydeRitualAttestation:
        """Approve a sprint-level REVIEW ritual attestation, with the
        approver's optional note (CHT-2359)."""
        note = (note or "").strip() or None
        ritual = await self._validate_approve_mode_and_pending(
            attestation, expected_trigger=RitualTrigger.EVERY_SPRINT,
        )

        await self._approve_atomic(attestation, approver_id, note)

        await self.settle_sprint_ritual_entries(ritual.project_id, ritual.id)

        await self._maybe_clear_limbo(attestation.sprint_id)

        await self._broadcast_sprint_event(
            ritual, attestation.sprint_id, "ritual_approved",
            {"ritual_id": ritual.id, "ritual_name": ritual.name,
             "sprint_id": attestation.sprint_id,
             "attestation_id": attestation.id},
        )

        await self._tell_attester_of_note(ritual, attestation)

        return attestation

    async def approve_for_issue(
        self, attestation: OxydeRitualAttestation, approver_id: str, *, note: str | None = None,
    ) -> OxydeRitualAttestation:
        """Approve a ticket-level REVIEW ritual attestation, with the
        approver's optional note (CHT-2359). The note changes nothing
        about what the approval does."""
        note = (note or "").strip() or None
        # Either ticket-level trigger is acceptable here; we allow both.
        ritual = await self._validate_approve_mode_and_pending(attestation)
        if ritual.trigger not in (
            RitualTrigger.TICKET_CLOSE, RitualTrigger.TICKET_CLAIM,
        ):
            raise ValueError(
                f"Ritual '{ritual.name}' has trigger={ritual.trigger.value}; "
                "ticket-level approve requires TICKET_CLOSE or TICKET_CLAIM."
            )

        ritual_id = attestation.ritual_id
        issue_id = attestation.issue_id

        await self._approve_atomic(attestation, approver_id, note)

        # Emit RITUAL_APPROVED before clearing limbo: the approval is the
        # primary event; intent_cleared (if any) is downstream. The
        # ritual name goes in new_value (`chaotic await` matches on it
        # there), and the approver's note, when there is one, in
        # field_name, where an INTENT_CANCELED row keeps its reason too.
        try:
            await OxydeIssueActivity.objects.create(
                issue_id=issue_id,
                user_id=approver_id,
                activity_type=ActivityType.RITUAL_APPROVED,
                field_name=note,
                new_value=ritual.name,
            )
        except Exception:
            logger.exception(
                "Failed to write RITUAL_APPROVED activity for issue=%s",
                issue_id,
            )

        try:
            from app.websocket import broadcast_attestation_event
            issue = await OxydeIssue.objects.get_or_none(id=issue_id)
            project = None
            if issue is not None:
                from app.oxyde_models.project import OxydeProject as _OP
                project = await _OP.objects.get_or_none(id=issue.project_id)
            if project is not None:
                await broadcast_attestation_event(
                    project.team_id,
                    "ritual_approved",
                    {
                        "ritual_id": ritual_id,
                        "ritual_name": ritual.name,
                        "issue_id": issue_id,
                        "attestation_id": attestation.id,
                    },
                    project_id=project.id,
                )
        except Exception:
            logger.exception(
                "Failed to broadcast ritual_approved for issue=%s", issue_id,
            )

        try:
            await self._clear_ticket_limbo(ritual, issue_id, approver_id)
        except Exception:
            logger.exception(
                "Failed to clear ticket limbo for ritual=%s issue=%s",
                ritual_id, issue_id,
            )

        # CHT-1250: the review just got approved -- resolve every admin's
        # review_requested inbox entry for it.
        try:
            from app.services.inbox_service import InboxService
            await InboxService().resolve_gate_or_review(ritual_id=ritual_id, issue_id=issue_id)
        except Exception:
            logger.exception(
                "Failed to resolve review-requested inbox entries for ritual=%s issue=%s",
                ritual_id, issue_id,
            )

        await self._tell_attester_of_note(ritual, attestation)
        await self._claim_review_answered(attestation)

        return attestation

    # ------------------------------------------------------------------
    # Reject (CHT-1606)
    # ------------------------------------------------------------------

    async def latest_rejection(
        self, ritual_id: str, issue_id: str,
    ) -> "OxydeRitualRejection | None":
        """The newest rejection of `ritual_id` on `issue_id`, if any."""
        return await OxydeRitualRejection.objects.filter(
            ritual_id=ritual_id, issue_id=issue_id,
        ).order_by("-rejected_at").first()

    async def outstanding_rejection(
        self, ritual_id: str, issue_id: str,
    ) -> "OxydeRitualRejection | None":
        """The rejection the attester has not answered yet: no re-attest,
        no re-request, and the gate not completed since."""
        return await OxydeRitualRejection.objects.filter(
            ritual_id=ritual_id, issue_id=issue_id, superseded_at=None,
        ).order_by("-rejected_at").first()

    async def supersede_rejections(self, ritual_id: str, issue_id: str) -> int:
        """Mark every outstanding rejection of this (ritual, issue) as
        answered: the attester tried again or a human completed the gate.
        The attester's GATE_REJECTED inbox entry is settled with it (best
        effort); the owner's copy stays, as a record of what happened."""
        outstanding = await OxydeRitualRejection.objects.filter(
            ritual_id=ritual_id, issue_id=issue_id, superseded_at=None,
        ).all()
        if not outstanding:
            return 0
        count = await OxydeRitualRejection.objects.filter(
            ritual_id=ritual_id, issue_id=issue_id, superseded_at=None,
        ).update(superseded_at=datetime.now(timezone.utc))
        try:
            from app.services.inbox_service import InboxService
            await InboxService().resolve_rejected(
                ritual_id=ritual_id, issue_id=issue_id,
                recipient_user_ids=[r.attested_by_id for r in outstanding if r.attested_by_id],
            )
        except Exception:
            logger.exception(
                "Failed to resolve rejected inbox entries ritual=%s issue=%s", ritual_id, issue_id,
            )
        return count

    async def _open_gate_request(self, ritual_id: str, issue_id: str):
        """The open intent whose unresolved blocker is this GATE ritual on
        this issue: the request a GATE reject refuses. None when nobody
        is waiting on the gate."""
        intents = await OxydeTicketLimbo.objects.filter(
            issue_id=issue_id, cleared_at=None,
        ).all()
        for intent in intents:
            blocker = await OxydeTicketLimboBlocker.objects.filter(
                limbo_id=intent.id, ritual_id=ritual_id, resolved_at=None,
            ).first()
            if blocker is not None:
                return intent
        return None

    async def reject_for_issue(
        self, ritual: OxydeRitual, issue_id: str, rejecter_id: str, note: str,
    ) -> "OxydeRitualRejection":
        """Send a ticket-level GATE request or REVIEW attestation back,
        with a reason (CHT-1606).

        The gate stays pending ("keep"): the ticket does not move and no
        intent is cleared. The one exception is a ticket claimed on the
        attestation ahead of its review (CHT-1379): the claim is undone
        with it (``IssueService.undo_claim``), in this transaction.

          * REVIEW: the unapproved attestation is deleted, so the ritual
            reads as unattested again and the agent attests anew (the
            unique (ritual, issue) attestation would otherwise make a
            re-attest return the rejected row). Its attester, note and
            artifact are copied onto the rejection first.
          * GATE: the open request's blocker stays unresolved. The
            requester sees the reason and asks again, which re-notifies
            the approvers (IssueService._open_intent_with_limbo). An
            unapproved attestation left from REVIEW mode is deleted, as
            for REVIEW, and what it said is copied onto the rejection.

        Raises RitualAlreadyResolvedError when the gate/review was already
        approved, or was already rejected and not tried again since;
        NothingToRejectError when nothing is waiting (no attestation for a
        REVIEW, no open request for a GATE); ValueError for a ritual that
        is not a ticket-level GATE or REVIEW ritual.
        """
        if ritual.trigger not in (RitualTrigger.TICKET_CLOSE, RitualTrigger.TICKET_CLAIM):
            raise ValueError(
                f"Ritual '{ritual.name}' has trigger={ritual.trigger.value}; "
                "only ticket-level rituals (ticket_close, ticket_claim) can be rejected."
            )
        if ritual.approval_mode not in (ApprovalMode.GATE, ApprovalMode.REVIEW):
            raise ValueError(
                f"Ritual '{ritual.name}' is {ritual.approval_mode.value} mode; "
                "only GATE and REVIEW rituals wait on a human, so only they can be rejected."
            )
        note = (note or "").strip()
        if not note:
            raise ValueError("A rejection needs a reason.")

        from app.services.issue_service import IssueService

        undone = None
        try:
            async with atomic():
                # Take SQLite's writer lock before reading (CHT-1617). A
                # deferred transaction only locks at its first write, so a
                # gate completion could commit between the approval check
                # below and the insert, leaving a rejection on an approved
                # gate. Taken first, a completion either committed before
                # (and is seen) or waits for this commit. This must be the
                # transaction's first statement: a caller that has already
                # read inside its own transaction gets SQLITE_BUSY_SNAPSHOT
                # here instead of a wait (CHT-1411). Only an outer
                # transaction that took the lock itself, as @idempotent's
                # does, may wrap this call.
                await execute_raw("UPDATE ritual_rejections SET note = note WHERE 0")
                attestation = await self.get_issue_attestation(ritual.id, issue_id)
                if attestation is not None and attestation.approved_at is not None:
                    raise RitualAlreadyResolvedError(
                        "approved", attestation.approved_by, attestation.approved_at,
                    )
                outstanding = await self.outstanding_rejection(ritual.id, issue_id)

                if ritual.approval_mode == ApprovalMode.REVIEW:
                    if attestation is None:
                        if outstanding is not None:
                            raise RitualAlreadyResolvedError(
                                "rejected", outstanding.rejected_by_id, outstanding.rejected_at,
                            )
                        raise NothingToRejectError(
                            f"Ritual '{ritual.name}' has no attestation on this ticket to reject."
                        )
                    # Compare-and-delete, the counterpart of _approve_atomic: an
                    # approval that landed after the read above wins.
                    deleted = await OxydeRitualAttestation.objects.filter(
                        id=attestation.id, approved_at=None,
                    ).delete()
                    if not deleted:
                        fresh = await self.get_issue_attestation(ritual.id, issue_id)
                        raise RitualAlreadyResolvedError(
                            "approved",
                            fresh.approved_by if fresh else None,
                            fresh.approved_at if fresh else None,
                        )
                    if outstanding is not None:
                        # An attestation newer than a rejection answers it;
                        # the attest's own best-effort supersede must have
                        # failed. Settle it here so the one-outstanding
                        # index does not refuse this reject.
                        await self.supersede_rejections(ritual.id, issue_id)
                    record = dict(
                        attested_by_id=attestation.attested_by,
                        attested_at=attestation.attested_at,
                        attestation_note=attestation.note,
                        artifact_ref=attestation.artifact_ref,
                    )
                else:
                    if outstanding is not None:
                        raise RitualAlreadyResolvedError(
                            "rejected", outstanding.rejected_by_id, outstanding.rejected_at,
                        )
                    intent = await self._open_gate_request(ritual.id, issue_id)
                    if intent is not None:
                        record = dict(
                            attested_by_id=intent.requested_by_id,
                            attested_at=intent.requested_at,
                        )
                    elif attestation is not None and attestation.claimed_unapproved_at is not None:
                        # Claimed ahead of its review, before the ritual
                        # became a GATE: the claim is what waits on it.
                        record = dict(
                            attested_by_id=attestation.attested_by, attested_at=attestation.attested_at,
                        )
                    else:
                        raise NothingToRejectError(
                            f"Nobody is waiting on gate '{ritual.name}' for this ticket; "
                            "there is no request to reject."
                        )
                    if attestation is not None:
                        # Evidence attested in REVIEW mode before the ritual
                        # became a GATE: rejected, it goes, as a REVIEW
                        # reject's does, so no completion can approve it
                        # (PR #358 re-review, N1). Copied onto the
                        # rejection first.
                        deleted = await OxydeRitualAttestation.objects.filter(
                            id=attestation.id, approved_at=None,
                        ).delete()
                        if not deleted:
                            fresh = await self.get_issue_attestation(ritual.id, issue_id)
                            raise RitualAlreadyResolvedError(
                                "approved",
                                fresh.approved_by if fresh else None,
                                fresh.approved_at if fresh else None,
                            )
                        # Still addressed to the requester, who has to
                        # answer it (re-review 2, R2); what the attestation
                        # said is kept with it.
                        record.update(
                            attestation_note=attestation.note,
                            artifact_ref=attestation.artifact_ref,
                        )

                # attested_by on an attestation has no foreign key (0017),
                # so a legacy row can name a user that is gone; this table's
                # column does reference users, so record "unknown" rather
                # than fail the reject (PR #353 review finding 5).
                if record["attested_by_id"] and not await OxydeUser.objects.filter(
                    id=record["attested_by_id"],
                ).exists():
                    record["attested_by_id"] = None

                rejection = await OxydeRitualRejection.objects.create(
                    ritual_id=ritual.id,
                    issue_id=issue_id,
                    rejected_by_id=rejecter_id,
                    note=note,
                    **record,
                )
                # Same shape as RITUAL_ATTESTED: the ritual in field_name, the
                # note (here the reason) in new_value.
                await OxydeIssueActivity.objects.create(
                    issue_id=issue_id,
                    user_id=rejecter_id,
                    activity_type=ActivityType.RITUAL_REJECTED,
                    field_name=ritual.name,
                    new_value=note,
                )
                if attestation is not None and attestation.claimed_unapproved_at is not None:
                    undone = await IssueService().undo_claim(issue_id, rejecter_id)
        except IntegrityError:
            # uq_ritual_rejection_outstanding: a concurrent reject of the
            # same (ritual, issue) committed first (PR #353 review finding
            # 3). The whole transaction rolled back, including a REVIEW's
            # attestation delete, so report the winner like any reject
            # after a reject.
            winner = await self.outstanding_rejection(ritual.id, issue_id)
            if winner is None:
                raise
            raise RitualAlreadyResolvedError(
                "rejected", winner.rejected_by_id, winner.rejected_at,
            ) from None

        if undone is not None:
            await IssueService().after_claim_undone(undone, rejecter_id)
        await self._after_reject(ritual, issue_id, rejection, undone)
        return rejection

    async def _after_reject(
        self, ritual: OxydeRitual, issue_id: str, rejection: "OxydeRitualRejection", undone=None,
    ) -> None:
        """Side effects of a committed reject, each best-effort: the
        approvers' inbox entries are resolved (a review's all of them, a
        gate's only the rejecter's), the attester (and its owner,
        for an agent) is told why, and the team sees a ritual_rejected
        event. ``undone`` is the claim the reject undid, if any: whoever
        held it is told too.
        """
        from app.services.inbox_service import InboxService

        inbox = InboxService()
        try:
            if ritual.approval_mode == ApprovalMode.REVIEW:
                # The attestation is gone: nothing is left to review.
                await inbox.resolve_gate_or_review(ritual_id=ritual.id, issue_id=issue_id)
            else:
                # The gate is still pending and any approver can still
                # complete it: only the rejecter's own prompt is settled
                # (PR #353 review finding 4). Asking again re-notifies the
                # rejecter with a new entry; the others' open entries are
                # reopened if they had read or archived them, else left as
                # they are (InboxService._reopen, CHT-1623).
                await inbox.resolve_gate_or_review(
                    ritual_id=ritual.id, issue_id=issue_id,
                    recipient_user_id=rejection.rejected_by_id,
                )
        except Exception:
            logger.exception(
                "Failed to resolve inbox entries after reject ritual=%s issue=%s",
                ritual.id, issue_id,
            )

        issue = await OxydeIssue.objects.get_or_none(id=issue_id)
        project = await OxydeProject.objects.get_or_none(id=issue.project_id) if issue else None
        if issue is None or project is None:
            return

        try:
            # A completion or re-attest can commit between the reject's
            # commit and here, superseding the rejection while it has no
            # inbox entry yet to settle (CHT-1617). Already answered: tell
            # nobody.
            fresh = await OxydeRitualRejection.objects.get_or_none(id=rejection.id)
            if fresh is not None and fresh.superseded_at is None:
                await inbox.notify_gate_rejected(
                    ritual=ritual, issue=issue, project=project, rejection=rejection, undone=undone,
                )
                # Superseded while the entry was being written: settle it.
                # One landing after this read finds the entry and settles it
                # itself. Not when a newer rejection is outstanding: its
                # entry is live.
                fresh = await OxydeRitualRejection.objects.get_or_none(id=rejection.id)
                if (
                    fresh is not None and fresh.superseded_at is not None and fresh.attested_by_id
                    and await self.outstanding_rejection(ritual.id, issue_id) is None
                ):
                    await inbox.resolve_rejected(
                        ritual_id=ritual.id, issue_id=issue_id,
                        recipient_user_ids=[fresh.attested_by_id],
                    )
        except Exception:
            logger.exception(
                "Failed to notify the attester of a reject ritual=%s issue=%s",
                ritual.id, issue_id,
            )

        try:
            from app.websocket import broadcast_attestation_event
            await broadcast_attestation_event(
                project.team_id,
                "ritual_rejected",
                {
                    "ritual_id": ritual.id,
                    "ritual_name": ritual.name,
                    "issue_id": issue_id,
                    "rejection_id": rejection.id,
                },
                project_id=project.id,
            )
        except Exception:
            logger.exception(
                "Failed to broadcast ritual_rejected for issue=%s", issue_id,
            )

    async def _clear_ticket_limbo(
        self, ritual: "OxydeRitual", issue_id: str, cleared_by_id: str,
        fire_transition: bool = True,
    ) -> None:
        """Resolve the blocker for a (ritual, issue) intent. If that was
        the last unresolved blocker on the parent intent, mark the
        intent cleared and fire the one-step auto-transition.

        Takes the ritual object directly (callers always have it in
        scope) to avoid an extra DB round-trip and to surface
        post-deletion races as a logged warning rather than a silent
        no-op.

        Scoped by `ritual.trigger`: a TICKET_CLAIM ritual can only
        resolve blockers under CLAIM intents; a TICKET_CLOSE ritual can
        only resolve blockers under CLOSE intents. Without this scope,
        a single attest could collapse both a CLOSE and a CLAIM intent
        if they happened to share the gating ritual.

        fire_transition=False is used by callers that want pure
        blocker resolution without triggering the status update —
        notably the standalone-attest path where the user never
        expressed intent.
        """
        from app.oxyde_models.issue import OxydeTicketLimboBlocker

        if ritual is None:
            logger.warning(
                "_clear_ticket_limbo invoked with None ritual for issue=%s",
                issue_id,
            )
            return
        ritual_id = ritual.id

        if ritual.trigger == RitualTrigger.TICKET_CLAIM:
            expected_limbo_type = LimboType.CLAIM.name
        elif ritual.trigger == RitualTrigger.TICKET_CLOSE:
            expected_limbo_type = LimboType.CLOSE.name
        else:
            return

        # Find unresolved blockers for this ritual under open intents
        # of the matching type. Multi-intent scenarios on the same
        # issue (e.g. CLOSE intent followed by CLAIM intent on a
        # re-opened ticket) stay isolated because we filter by
        # `expected_limbo_type`.
        open_intents = await OxydeTicketLimbo.objects.filter(
            issue_id=issue_id,
            limbo_type=expected_limbo_type,
            cleared_at=None,
        ).all()
        if not open_intents:
            return

        intent_ids = [i.id for i in open_intents]
        blockers = await OxydeTicketLimboBlocker.objects.filter(
            limbo_id__in=intent_ids,
            ritual_id=ritual_id,
            resolved_at=None,
        ).all()
        if not blockers:
            return

        now = datetime.now(timezone.utc)
        affected_intent_ids = set()
        for blocker in blockers:
            blocker.resolved_at = now
            blocker.resolved_by_id = cleared_by_id
            await blocker.save(update_fields={"resolved_at", "resolved_by_id"})
            affected_intent_ids.add(blocker.limbo_id)

        # For each intent we just touched a blocker on, check if any
        # blockers remain. If none, the intent is fully resolved.
        intents_by_id = {i.id: i for i in open_intents}
        for limbo_id in affected_intent_ids:
            remaining = await OxydeTicketLimboBlocker.objects.filter(
                limbo_id=limbo_id, resolved_at=None,
            ).all()
            if remaining:
                # Blocker progress renews the intent's freshness stamp:
                # an initiator attesting a multi-ritual gate one call
                # at a time must not lose the intent to the
                # stale-intent TTL between attests (CHT-1326, PR #261
                # review finding 2).
                intent = intents_by_id[limbo_id]
                intent.requested_at = now
                await intent.save(update_fields={"requested_at"})
                continue
            intent = intents_by_id[limbo_id]
            intent.cleared_at = now
            intent.cleared_by_id = cleared_by_id
            await intent.save(update_fields={"cleared_at", "cleared_by_id"})

            if not fire_transition:
                continue
            # Lazy import to avoid circular IssueService <-> RitualService.
            from app.services.issue_service import IssueService
            try:
                await IssueService().apply_intent_transition(
                    issue_id, intent.limbo_type, cleared_by_id, intent_id=intent.id,
                )
            except Exception:
                logger.exception(
                    "Auto-transition failed for issue=%s limbo_type=%s",
                    issue_id, intent.limbo_type,
                )

    async def _cleanup_orphaned_ticket_limbo(self, project_id: str) -> int:
        """Resolve orphaned blockers whose ritual is already attested
        and approved. Closes the parent intent if all blockers under it
        end up resolved. This recovers from cases where an attestation
        landed without going through `_clear_ticket_limbo` (e.g. a
        rollback or pre-refactor data).
        """
        from app.oxyde_models.issue import OxydeTicketLimboBlocker

        issues = await OxydeIssue.objects.filter(project_id=project_id).all()
        issue_ids = [i.id for i in issues]
        if not issue_ids:
            return 0

        open_intents = await OxydeTicketLimbo.objects.filter(
            issue_id__in=issue_ids, cleared_at=None,
        ).all()
        if not open_intents:
            return 0

        intent_ids = [i.id for i in open_intents]
        unresolved_blockers = await OxydeTicketLimboBlocker.objects.filter(
            limbo_id__in=intent_ids, resolved_at=None,
        ).all()
        if not unresolved_blockers:
            return 0

        intent_by_id = {i.id: i for i in open_intents}
        # For each unresolved blocker, look up an approved attestation
        # for that (ritual, issue) and resolve the blocker if found.
        ritual_ids = list({b.ritual_id for b in unresolved_blockers})
        issue_lookup = list({intent_by_id[b.limbo_id].issue_id for b in unresolved_blockers})
        attestations = await OxydeRitualAttestation.objects.filter(
            ritual_id__in=ritual_ids, issue_id__in=issue_lookup,
        ).all()
        att_map = {(a.ritual_id, a.issue_id): a for a in attestations}

        cleared_count = 0
        now = datetime.now(timezone.utc)
        affected_intents: dict[str, str | None] = {}
        for blocker in unresolved_blockers:
            intent = intent_by_id[blocker.limbo_id]
            attestation = att_map.get((blocker.ritual_id, intent.issue_id))
            if attestation and attestation.approved_at is not None:
                blocker.resolved_at = now
                blocker.resolved_by_id = attestation.approved_by
                await blocker.save(update_fields={"resolved_at", "resolved_by_id"})
                cleared_count += 1
                affected_intents[intent.id] = attestation.approved_by

        # Close any intents whose blockers are now all resolved.
        for limbo_id, approved_by in affected_intents.items():
            remaining = await OxydeTicketLimboBlocker.objects.filter(
                limbo_id=limbo_id, resolved_at=None,
            ).all()
            if remaining:
                continue
            intent = intent_by_id[limbo_id]
            intent.cleared_at = now
            # Best-effort attribution: the approver of a blocker this
            # sweep resolved for the intent (not necessarily the
            # historically-final one). A user id, unlike the old literal
            # "system" which violated the FK; NULL if unknown.
            intent.cleared_by_id = approved_by
            await intent.save(update_fields={"cleared_at", "cleared_by_id"})

        if cleared_count:
            logger.info(
                "Cleaned up %d orphaned ticket limbo blockers for project=%s",
                cleared_count, project_id,
            )

        return cleared_count

    async def complete_gate_ritual(
        self,
        ritual: OxydeRitual,
        sprint_id: str,
        user_id: str,
        note: str | None = None,
        *,
        document_id: str | None = None,
        url: str | None = None,
    ) -> OxydeRitualAttestation:
        """Complete a GATE mode ritual (human-only)."""
        if ritual.trigger != RitualTrigger.EVERY_SPRINT:
            raise ValueError(
                f"Ritual '{ritual.name}' is not a sprint ritual. "
                f"Only rituals with trigger=EVERY_SPRINT can be completed for sprints. "
                f"This ritual has trigger={ritual.trigger.value}."
            )
        if ritual.approval_mode != ApprovalMode.GATE:
            raise ValueError(
                f"Ritual '{ritual.name}' is not a GATE ritual. "
                "Use attest instead."
            )
        await self._validate_not_agent_for_gate(ritual, user_id)
        self._validate_note(ritual, note)
        artifact_ref = await self._sprint_artifact(ritual, sprint_id, user_id, document_id, url)

        ritual_id = ritual.id

        existing = await self.get_attestation(ritual_id, sprint_id)
        if existing and existing.approved_at is not None:
            return existing

        now = datetime.now(timezone.utc)
        try:
            if existing:
                # Attested while the ritual was a REVIEW, then switched to
                # GATE: signing off approves that attestation, so limbo can
                # move on (PR #549 review). Before, this returned it as it
                # was, and the sprint waited on it for good.
                updated = await OxydeRitualAttestation.objects.filter(
                    id=existing.id, approved_at__isnull=True,
                ).update(approved_by=user_id, approved_at=now)
                attestation = await self.get_attestation(ritual_id, sprint_id)
                if not updated:
                    return attestation  # someone else signed off meanwhile
            else:
                attestation = await OxydeRitualAttestation.objects.create(
                    ritual_id=ritual_id,
                    sprint_id=sprint_id,
                    attested_by=user_id,
                    attested_at=now,
                    approved_by=user_id,
                    approved_at=now,
                    note=note,
                    artifact_ref=artifact_ref,
                )
        except IntegrityError:
            existing = await self.get_attestation(ritual_id, sprint_id)
            if existing:
                return existing
            raise

        await self.settle_sprint_ritual_entries(ritual.project_id, ritual_id)

        try:
            await self._maybe_clear_limbo(sprint_id)
        except Exception:
            logger.exception(
                "Failed to check/clear limbo for sprint=%s after gate completion",
                sprint_id,
            )

        await self._broadcast_sprint_event(
            ritual, sprint_id, "ritual_completed",
            {"ritual_id": ritual_id, "ritual_name": ritual.name,
             "sprint_id": sprint_id, "attestation_id": attestation.id},
        )

        return attestation

    async def _maybe_clear_limbo(self, sprint_id: str) -> None:
        """Clear limbo if all rituals are complete."""
        sprint = await OxydeSprint.objects.get_or_none(id=sprint_id)
        if not sprint or not sprint.limbo:
            return

        pending = await self.get_pending_rituals(sprint.project_id, sprint_id)
        if not pending:
            sprint_service = SprintService()
            await sprint_service.complete_limbo(sprint)

    async def maybe_clear_limbo_for_project(self, project_id: str) -> None:
        """Check if project's limbo should be cleared."""
        limbo_sprint = await OxydeSprint.objects.filter(
            project_id=project_id, limbo=True,
        ).first()
        if limbo_sprint:
            await self._maybe_clear_limbo(limbo_sprint.id)

    async def check_limbo(self, project_id: str) -> tuple[bool, OxydeSprint | None, list[OxydeRitual]]:
        """Check if project is in limbo and get pending rituals.

        Self-heals a limbo with nothing to attest (CHT-1278): a sprint
        can be flagged limbo=True with zero pending EVERY_SPRINT rituals
        -- e.g. it entered limbo via the old has_rituals-counts-any-ritual
        bug (a project with only TICKET_CLOSE/TICKET_CLAIM rituals), or
        every sprint ritual was attested/approved without any caller
        happening to re-check afterward. Either way there is nothing
        left to gate on, so this read path clears it via the same
        `_maybe_clear_limbo` the attest/approve paths already call --
        reusing that rule rather than re-implementing it here. This
        means a stuck sprint recovers loudly on the very next status
        check (`GET /rituals/limbo`, `chaotic ritual pending`, etc.)
        instead of requiring force-clear-limbo.
        """
        limbo_sprint = await OxydeSprint.objects.filter(
            project_id=project_id, limbo=True,
        ).first()
        _forget_self_heal_failure(project_id, limbo_sprint.id if limbo_sprint else None)

        if not limbo_sprint:
            return False, None, []

        pending = await self.get_pending_rituals(project_id, limbo_sprint.id)
        if not pending:
            retrying = _self_heal_failure_is_retry(project_id, limbo_sprint.id)
            (logger.debug if retrying else logger.warning)(
                "Sprint %s (project %s) was in limbo with zero pending "
                "sprint rituals; self-healing by completing limbo "
                "(CHT-1278).",
                limbo_sprint.id, project_id,
            )
            try:
                await self._maybe_clear_limbo(limbo_sprint.id)
                _forget_self_heal_failure(project_id, None)
            except Exception:
                # Same wrap as the attest/gate-complete callers. If the
                # heal itself fails, report the real limbo state instead
                # of raising: every ritual endpoint (including
                # force-clear-limbo, the recovery path of last resort)
                # calls check_limbo first, and an unhandled error here
                # would 500 them all -- bricking the escape hatch behind
                # the very mutation that's failing (PR #223 review).
                # Rate-limited (PR #404 review L1): a stuck limbo is
                # retried on every read, see SELF_HEAL_LOG_INTERVAL.
                if _self_heal_failure_should_log(project_id, limbo_sprint.id):
                    logger.exception(
                        "Self-heal failed for limbo sprint=%s (project %s); "
                        "reporting limbo as-is so force-clear-limbo can still "
                        "reach complete_limbo directly. Repeats are logged at "
                        "DEBUG for %ss.",
                        limbo_sprint.id, project_id, int(SELF_HEAL_LOG_INTERVAL),
                    )
                else:
                    logger.debug(
                        "Self-heal failed again for limbo sprint=%s (project %s)",
                        limbo_sprint.id, project_id, exc_info=True,
                    )
                return True, limbo_sprint, []
            return False, None, []

        return True, limbo_sprint, pending

    async def get_issues_with_pending_gates(self, project_id: str) -> list[dict]:
        """Get issues in limbo — waiting for GATE ritual approval."""
        from app.oxyde_models.project import OxydeProject
        project = await OxydeProject.objects.get_or_none(id=project_id)
        if not project:
            return []

        limbo_records = await self._get_pending_gate_limbo_records(project_id)
        if not limbo_records:
            return []

        issues_map: dict[str, dict] = {}
        for limbo, issue, ritual, requested_by in limbo_records:
            if issue.id not in issues_map:
                issues_map[issue.id] = {
                    "issue_id": issue.id,
                    "identifier": issue.identifier,
                    "title": issue.title,
                    "status": issue.status.value if issue.status else issue.status,
                    "project_id": project_id,
                    "project_name": project.name,
                    "pending_gates": [],
                }

            issues_map[issue.id]["pending_gates"].append({
                "ritual_id": ritual.id,
                "ritual_name": ritual.name,
                "ritual_prompt": ritual.prompt,
                "trigger": ritual.trigger.value,
                "limbo_type": limbo.limbo_type.value,
                "requested_by_name": requested_by.name if requested_by else "Unknown",
                "requested_at": limbo.requested_at.isoformat() if limbo.requested_at else None,
            })

        return list(issues_map.values())

    async def _get_pending_gate_limbo_records(self, project_id: str):
        """Get uncleared limbo records for a project."""
        try:
            await self._cleanup_orphaned_ticket_limbo(project_id)
        except Exception:
            logger.exception(
                "Failed to cleanup orphaned limbo records for project=%s",
                project_id,
            )

        from app.oxyde_models.user import OxydeUser

        # Get all issues in this project that aren't done/canceled
        done_statuses = {IssueStatus.DONE, IssueStatus.CANCELED}
        issues = await OxydeIssue.objects.filter(project_id=project_id).all()
        active_issues = {i.id: i for i in issues if i.status not in done_statuses}

        if not active_issues:
            return []

        # Function name and caller (`get_issues_with_pending_approvals`,
        # which hardcodes `approval_mode: "gate"` on every emitted
        # payload) require GATE-only scoping. Pre-refactor only GATE
        # rituals created limbo rows so the filter was implicit;
        # post-refactor AUTO and REVIEW intents also create blockers,
        # so the filter must be explicit here to avoid mislabeling
        # REVIEW (and transient AUTO) blockers as GATE in the API.
        active_rituals = {r.id: r for r in await OxydeRitual.objects.filter(
            project_id=project_id,
            is_active=True,
            approval_mode=ApprovalMode.GATE,
        ).all()}

        # Get uncleared limbo records and their unresolved blockers,
        # batched to keep this O(constant) DB round-trips regardless of
        # the number of issues / blockers in the project.
        from app.oxyde_models.issue import OxydeTicketLimboBlocker

        all_intents = await OxydeTicketLimbo.objects.filter(
            issue_id__in=list(active_issues), cleared_at=None,
        ).all()
        if not all_intents:
            return []

        intent_ids = [i.id for i in all_intents]
        all_blockers = await OxydeTicketLimboBlocker.objects.filter(
            limbo_id__in=intent_ids, resolved_at=None,
        ).all()
        if not all_blockers:
            return []

        user_ids = list({i.requested_by_id for i in all_intents})
        users = {
            u.id: u
            for u in await OxydeUser.objects.filter(id__in=user_ids).all()
        }
        intent_by_id = {i.id: i for i in all_intents}

        results = []
        for blocker in all_blockers:
            if blocker.ritual_id not in active_rituals:
                continue
            intent = intent_by_id[blocker.limbo_id]
            issue = active_issues.get(intent.issue_id)
            if issue is None:
                continue
            ritual = active_rituals[blocker.ritual_id]
            requested_by = users.get(intent.requested_by_id)
            results.append((intent, issue, ritual, requested_by))

        return results

    async def get_issues_with_pending_approvals(self, project_id: str) -> list[dict]:
        """Get issues with any pending human action — GATE or REVIEW rituals."""
        from app.oxyde_models.project import OxydeProject
        from app.oxyde_models.user import OxydeUser

        project = await OxydeProject.objects.get_or_none(id=project_id)
        if not project:
            return []

        issues_map: dict[str, dict] = {}

        def _ensure_issue(issue_id, issue):
            if issue_id not in issues_map:
                issues_map[issue_id] = {
                    "issue_id": issue.id,
                    "identifier": issue.identifier,
                    "title": issue.title,
                    "status": issue.status.value if issue.status else issue.status,
                    "project_id": project_id,
                    "project_name": project.name,
                    "pending_approvals": [],
                }

        # 1. GATE rituals from TicketLimbo
        for limbo, issue, ritual, requested_by in await self._get_pending_gate_limbo_records(project_id):
            _ensure_issue(issue.id, issue)
            # A rejected request stays listed, marked as sent back
            # (CHT-1606).
            rejection = await self.outstanding_rejection(ritual.id, issue.id)
            rejecter = (
                await OxydeUser.objects.get_or_none(id=rejection.rejected_by_id)
                if rejection and rejection.rejected_by_id else None
            )
            issues_map[issue.id]["pending_approvals"].append({
                "rejected_by_name": (rejecter.name if rejecter else "Unknown") if rejection else None,
                "rejected_at": rejection.rejected_at.isoformat() if rejection else None,
                "rejection_note": rejection.note if rejection else None,
                "ritual_id": ritual.id,
                "ritual_name": ritual.name,
                "ritual_prompt": ritual.prompt,
                "trigger": ritual.trigger.value,
                "approval_mode": "gate",
                "limbo_type": limbo.limbo_type.value,
                "requested_by_name": requested_by.name if requested_by else "Unknown",
                "requested_at": limbo.requested_at.isoformat() if limbo.requested_at else None,
                "attestation_note": None,
            })

        # 2. REVIEW rituals from attestations (unapproved, for issues in this project)
        done_statuses = {IssueStatus.DONE, IssueStatus.CANCELED}
        review_rituals = await OxydeRitual.objects.filter(
            project_id=project_id,
            approval_mode=ApprovalMode.REVIEW,
            is_active=True,
        ).all()

        for ritual in review_rituals:
            # Get unapproved attestations for this ritual with issue_id set
            attestations = await OxydeRitualAttestation.objects.filter(
                ritual_id=ritual.id, approved_at=None,
            ).all()
            for att in attestations:
                if not att.issue_id:
                    continue
                issue = await OxydeIssue.objects.get_or_none(id=att.issue_id)
                if not issue or issue.project_id != project_id:
                    continue
                if issue.status in done_statuses:
                    continue
                _ensure_issue(issue.id, issue)
                attester = await OxydeUser.objects.get_or_none(id=att.attested_by) if att.attested_by else None
                issues_map[issue.id]["pending_approvals"].append({
                    "ritual_id": ritual.id,
                    "ritual_name": ritual.name,
                    "ritual_prompt": ritual.prompt,
                    "trigger": ritual.trigger.value,
                    "approval_mode": "review",
                    "limbo_type": None,
                    "requested_by_name": attester.name if attester else "Unknown",
                    "requested_at": att.attested_at.isoformat() if att.attested_at else None,
                    "attestation_note": att.note,
                })

        return list(issues_map.values())

    async def list_attestation_history(
        self, project_id: str, skip: int = 0, limit: int = 50
    ) -> list[dict]:
        """List attestation history for a project, newest first.

        Returns dicts instead of ORM objects since the route needs
        to access related objects (ritual, sprint, issue, attester, approver).
        """
        from app.oxyde_models.user import OxydeUser

        # Get all ritual IDs for this project
        rituals = await OxydeRitual.objects.filter(project_id=project_id).all()
        ritual_ids = [r.id for r in rituals]

        if not ritual_ids:
            return []

        # Get all attestations for these rituals in one query with FK joins
        all_attestations = await OxydeRitualAttestation.objects.join(
            "ritual", "sprint", "issue"
        ).filter(ritual_id__in=ritual_ids).all()

        # Rejections (CHT-1606) are history too: a rejected REVIEW
        # attestation is deleted, so its rejection row is its only record.
        rejections = await OxydeRitualRejection.objects.join(
            "ritual", "issue"
        ).filter(ritual_id__in=ritual_ids).all()

        epoch = datetime.min.replace(tzinfo=timezone.utc)

        def _when(row):
            if isinstance(row, OxydeRitualRejection):
                return row.rejected_at or epoch
            return row.attested_at or epoch

        # Newest first: an attestation by when it was made, a rejection by
        # when it was rejected.
        rows = [*all_attestations, *rejections]
        rows.sort(key=_when, reverse=True)

        # Apply pagination
        paginated = rows[skip:skip + limit]

        # Batch-fetch all attester/approver/rejecter users in one query
        user_ids = set()
        for row in paginated:
            if isinstance(row, OxydeRitualRejection):
                user_ids.update(u for u in (row.attested_by_id, row.rejected_by_id) if u)
                continue
            if row.attested_by:
                user_ids.add(row.attested_by)
            if row.approved_by:
                user_ids.add(row.approved_by)

        user_map = {}
        if user_ids:
            users = await OxydeUser.objects.filter(id__in=list(user_ids)).all()
            user_map = {u.id: u for u in users}

        results = []
        for row in paginated:
            if isinstance(row, OxydeRitualRejection):
                row.attester = user_map.get(row.attested_by_id)
                row.rejecter = user_map.get(row.rejected_by_id)
            else:
                row.attester = user_map.get(row.attested_by)
                row.approver = user_map.get(row.approved_by)
            results.append(row)

        return results
