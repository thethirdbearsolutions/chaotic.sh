"""Inbox service (CHT-1250): the unified 'awaiting you' surface.

Entries are written by the same service-layer paths that already produce
the underlying events -- gate rituals blocking a ticket, review-mode
attestations awaiting approval, assignment changes, and @mentions in
comments -- so the inbox can't drift from the activity log / websocket
feeds those paths already emit.

Scope note: GATE/REVIEW entries only cover ticket-level rituals (the
TICKET_CLAIM/TICKET_CLOSE triggers surfaced in gate-approvals.js's
"Waiting to Claim/Close" and "Awaiting Review Approval" sections) --
sprint-level EVERY_SPRINT ritual gates are a separate limbo flow with no
per-recipient targeting today and are out of scope here.

Targeting: GATE and REVIEW rituals aren't per-user -- any team admin can
act on them (RitualService gates completion/approval on
TeamService.is_team_admin, not on a specific assignee). So both kinds
fan out one entry per team admin, mirroring the authorization check.
"""
import logging
import re
from collections.abc import Sequence
from datetime import datetime, timezone
from typing import TYPE_CHECKING

from oxyde import IntegrityError, execute_raw

from app.db.transactions import atomic, on_commit, on_commit_collect
from app.enums import ActivityType, ApprovalMode, InboxEntryKind, IssueType, TeamRole
from app.oxyde_models.inbox import OxydeInboxEntry
from app.services.claim_review import INBOX_RANK
from app.services.email_service import EmailService, fire_and_forget
from app.services.mention_handles import MentionDirectory, legacy_first_word_handle, normalize_token
from app.services.team_service import TeamService
from app.utils.markdown import strip_code_spans

if TYPE_CHECKING:
    from app.oxyde_models.document import OxydeDocument
    from app.oxyde_models.issue import OxydeIssue

logger = logging.getLogger(__name__)

# Matches the frontend's mention-autocomplete handle charset
# (frontend/src/mention-autocomplete.js: `@([a-zA-Z0-9._-]*)`), applied to
# committed text rather than a live-typing prefix.
_MENTION_RE = re.compile(r"(?:^|(?<=\s))@([a-zA-Z0-9._-]+)")

# CHT-1272: fenced ``` code blocks and inline `code` spans are stripped
# before mention-matching -- a literal @handle pasted as example code
# shouldn't page anyone. Mirrors the frontend's rendering pipeline
# (rich-text.js's addIssueLinksAndMentions walks the *rendered* markdown
# DOM and skips text nodes under <code>/<pre>, which marked already
# produces for both ``` fences and inline `code`); this strips the same
# spans out of the raw markdown source before regex-matching, since the
# backend never renders to DOM. Fences are stripped first (DOTALL, so a
# fence spanning multiple lines is removed as one block), then any
# remaining inline spans.
# The hardened fence/inline regexes now live in app.utils.markdown, shared
# with the cross-reference path (CHT-801) so there's one copy to keep correct.
_strip_code_spans = strip_code_spans


# A person's pre-CHT-1731 handle (first word of the name); still one of
# their candidates. See app.services.mention_handles for the full rule.
_member_handle = legacy_first_word_handle

# At most this many principals are notified by one comment; later
# handles are ignored (and logged).
MAX_MENTION_RECIPIENTS = 25
# At most this many @handles get a warning of their own (CHT-1735), and
# an ambiguous one lists at most this many of its candidates.
MAX_MENTION_WARNINGS = 10
MAX_MENTION_CANDIDATES = 10


def _mention_tokens(text: str | None) -> list[str]:
    """The @handles in `text`, normalized, once each, in order."""
    found = (normalize_token(m) for m in _MENTION_RE.findall(_strip_code_spans(text or "")))
    return [t for t in dict.fromkeys(found) if t]


def adds_mentions(content: str | None, before: str | None) -> bool:
    """Whether `content` has an @handle `before` did not have."""
    return bool(set(_mention_tokens(content)) - set(_mention_tokens(before)))


def from_first_added_mention(content: str, before: str | None) -> str:
    """`content` from the paragraph with the first @handle `before` did not
    have: what an edited text's mention entry carries, so that it shows the
    mention and what follows it and not the text's old beginning."""
    already = set(_mention_tokens(before))

    def starting_at(gaps: str, text: str) -> tuple[str, int]:
        """`text` from its first part, between `gaps`, with an added
        handle, and that part's length."""
        start = 0
        for gap in [*re.finditer(gaps, text), None]:
            end = gap.start() if gap else len(text)
            if any(t not in already for t in _mention_tokens(text[start:end])):
                return text[start:].strip("\n"), end - start
            start = gap.end() if gap else end
        return text, 0

    said, paragraph = starting_at(r"\n[ \t]*\n", content)
    # A paragraph too long to be carried whole could lose the mention: its line, then.
    return starting_at(r"\n", said)[0] if paragraph > MENTION_BODY_LIMIT else said


def _unknown_mention_warning(token: str) -> str:
    return f"@{token} matches nobody who can be mentioned here; nobody was notified."


def _already_mentioned_warning(token: str, what: str) -> str:
    return (
        f"@{token} was mentioned in an earlier version of this {what}, so they were not notified again. "
        "To reach them, mention them in a comment."
    )


def _ambiguous_mention_warning(token: str, handles: list[str]) -> str:
    shown = ", ".join(f"@{h}" for h in handles[:MAX_MENTION_CANDIDATES])
    if len(handles) > MAX_MENTION_CANDIDATES:
        shown += f" (and {len(handles) - MAX_MENTION_CANDIDATES} more)"
    return f"@{token} is ambiguous; nobody was notified. Use one of: {shown}."


# How much of the comment a mention's entry carries (CHT-2300). Enough to
# answer it from the inbox without opening the ticket (CHT-2393); it was
# 280, which cut questions off mid-sentence. Only a pasted log is longer.
MENTION_BODY_LIMIT = 4000


def _mention_body(content: str | None) -> str:
    """The comment as its entry carries it: whole, or cut at a word and
    ending with "…"."""
    text = content or ""
    if len(text) <= MENTION_BODY_LIMIT:
        return text
    cut = text[:MENTION_BODY_LIMIT]
    space = max(cut.rfind(" "), cut.rfind("\n"))
    if space > MENTION_BODY_LIMIT - 200:  # not a single long word
        cut = cut[:space]
    return cut.rstrip() + "…"


# Markdown that means something only at the start of a line (reply_text).
# The last alternative is a rule: three or more of -, * or _ alone on a line.
_BLOCK_START_RE = re.compile(
    r"(?:```|~~~|>|<|\||#{1,6}\s|[-*+]\s|\d+[.)]\s|([-*_])(?:[ \t]*\1){2,}[ \t]*(?:\n|$))"
)

# How many settled ids a 'resolved' event names; ``count`` gives the total.
_RESOLVED_IDS_CAP = 100


class InboxService:
    """Writes and reads InboxEntry rows."""

    # ------------------------------------------------------------------
    # Writers
    # ------------------------------------------------------------------

    async def _team_admins(self, team_id: str) -> list:
        """OWNER/ADMIN members of a team, with .user loaded."""
        members = await TeamService().get_members(team_id)
        return [m for m in members if m.role in (TeamRole.OWNER, TeamRole.ADMIN)]

    async def _open_entry(
        self, recipient_user_id: str, kind: InboxEntryKind,
        ritual_id: str | None = None, issue_id: str | None = None,
    ):
        """The unsettled entry already covering this (recipient, kind,
        ritual, issue), or None -- de-dupes repeated triggers (e.g. the
        same GATE ritual firing again) into one inbox row per recipient.

        Unsettled (resolved_at) is what counts (CHT-1623). It used to be
        unread, so an admin who read a gate entry without deciding it got
        a second one, with its own approve/reject, when the gate fired
        again; and an archived, undecided request still shows under
        Approvals (CHT-2032), so archiving doubled it there. Migration
        0054 settles read entries from before resolved_at existed, which
        would otherwise count as open for ever.
        """
        return await OxydeInboxEntry.objects.filter(
            recipient_user_id=recipient_user_id, kind=kind.name,
            ritual_id=ritual_id, issue_id=issue_id, resolved_at=None,
        ).first()

    async def _reopen(self, entry, **changes):
        """A request fired again while ``entry`` still covers it. Its
        ``changes`` (a review's new note and attester) are written either
        way, so the entry shows what is being decided now. If its
        recipient had read or archived it, it is also asked anew: unread,
        back in the inbox, and returned so the caller notifies as for a
        new entry (PR #608 review: otherwise whoever had read it heard
        nothing). An entry still unread and in the inbox already asks:
        None, and nothing is sent.

        Guarded on resolved_at: a decision that settled the entry since
        it was read wins, and nothing is reopened or sent (PR #608
        re-review)."""
        asked_anew = entry.read_at is not None or entry.archived_at is not None
        if not asked_anew and not changes:
            return None
        fields = dict(changes)
        if asked_anew:
            fields.update(read_at=None, archived_at=None)
        updated = await OxydeInboxEntry.objects.filter(id=entry.id, resolved_at=None).update(
            updated_at=datetime.now(timezone.utc), **fields,
        )
        if not updated or not asked_anew:
            return None
        return await OxydeInboxEntry.objects.get(id=entry.id)

    async def _broadcast(self, team_id: str, event_type: str, entry) -> None:
        """Tell the recipient's sockets, once the entry is committed: a
        client that refetches on the event must find it (a writer can run
        inside a transaction, as the ritual mode change's carry does)."""
        from app.schemas.inbox import InboxEntryEvent

        payload = InboxEntryEvent.model_validate(entry).model_dump(mode="json")
        recipient_user_id = entry.recipient_user_id

        async def send() -> None:
            try:
                from app.websocket import broadcast_inbox_event
                await broadcast_inbox_event(team_id, event_type, payload, recipient_user_id=recipient_user_id)
            except Exception:
                logger.exception("Failed to broadcast inbox event %s for entry=%s", event_type, entry.id)

        try:
            await on_commit(send)
        except RuntimeError:  # inside oxyde.atomic(): nothing would call it later
            logger.exception("Inbox event %s for entry=%s broadcast before commit", event_type, entry.id)
            await send()

    async def _broadcast_resolved(self, settling: list) -> None:
        """Tell each recipient's sockets that entries of theirs were
        settled (CHT-1927), so an open inbox refetches: its unread count
        and the rows' read state change. One event per recipient per
        transaction, however many entries and however many ``_resolve``
        calls it took: a project delete settles in chunks of 500 and must
        not send a refetch per chunk (PR #491 review 1). The payload names
        the settled ids (up to ``_RESOLVED_IDS_CAP``) and their count, so
        a client never mistakes one id for all of them (review 3)."""
        by_recipient: dict[tuple[str, str], list[str]] = {}
        for entry in settling:
            by_recipient.setdefault((entry.team_id, entry.recipient_user_id), []).append(entry.id)

        for (team_id, recipient_user_id), ids in by_recipient.items():
            async def flush(batches: list[list[str]], team_id=team_id, recipient_user_id=recipient_user_id) -> None:
                settled = [i for batch in batches for i in batch]
                try:
                    from app.websocket import broadcast_inbox_event
                    await broadcast_inbox_event(team_id, "resolved", {
                        "recipient_user_id": recipient_user_id,
                        "ids": settled[:_RESOLVED_IDS_CAP],
                        "count": len(settled),
                    }, recipient_user_id=recipient_user_id)
                except Exception:
                    logger.exception("Failed to broadcast inbox resolved for user=%s", recipient_user_id)

            try:
                await on_commit_collect(("inbox.resolved", team_id, recipient_user_id), ids, flush)
            except RuntimeError:  # inside oxyde.atomic(): nothing would call it later
                logger.exception("Inbox resolved event for user=%s broadcast before commit", recipient_user_id)
                await flush([ids])

    async def _push(self, entries: list, actor_id: str | None = None) -> None:
        """Push the new entries to their recipients' devices (CHT-1605),
        except to whoever caused them. Never raises."""
        from app.services.push_sender import push_created

        await push_created(entries, actor_id=actor_id)

    async def notify_gate_pending(
        self, *, ritual, issue, project, requested_by_name: str, requested_by_id: str | None = None,
        email: bool = True,
    ) -> None:
        """A GATE ritual just became blocking on `issue`. Fan out an
        inbox entry + email to every team admin. The requester, when an
        admin, gets the entry but no push (CHT-1605). ``email=False``
        when nobody asked anew: a request carried over from REVIEW mode
        (CHT-1626).
        """
        admins = await self._team_admins(project.team_id)
        title = f"Gate pending: {ritual.name} on {issue.identifier}"
        email_svc = EmailService()
        created = []
        for member in admins:
            existing = await self._open_entry(member.user_id, InboxEntryKind.GATE_PENDING, ritual.id, issue.id)
            if existing is not None:
                entry = await self._reopen(existing)
                if entry is None:
                    continue
            else:
                entry = await OxydeInboxEntry.objects.create(
                    recipient_user_id=member.user_id,
                    kind=InboxEntryKind.GATE_PENDING,
                    team_id=project.team_id,
                    project_id=project.id,
                    issue_id=issue.id,
                    ritual_id=ritual.id,
                    title=title,
                    body=ritual.prompt,
                )
            created.append(entry)
            await self._broadcast(project.team_id, "created", entry)

            recipient_email = getattr(member.user, "email", None) if member.user else None
            if recipient_email and email:
                self._dispatch_gate_pending_email(
                    to=recipient_email, issue=issue, ritual=ritual,
                    requested_by_name=requested_by_name, email_svc=email_svc,
                )
        await self._push(created, requested_by_id)

    def _dispatch_gate_pending_email(self, *, to, issue, ritual, requested_by_name, email_svc: EmailService) -> None:
        """Fire-and-forget the gate-pending email; on a configured-but-
        failing send, write a loud OxydeIssueActivity note (CHT-1251
        fail-loud doctrine) since there's an issue to attach it to.
        """
        from app.config import get_settings

        # The email's entire job is the clickthrough (PR #218 review
        # finding 1): /issue/<identifier> is the frontend's canonical
        # deep-link route (router.js's navigateToIssueByIdentifier).
        base_url = get_settings().app_base_url.rstrip("/")
        subject, body = email_svc.render_gate_pending(
            requested_by_name=requested_by_name,
            issue_identifier=issue.identifier,
            issue_title=issue.title,
            ritual_name=ritual.name,
            ritual_prompt=ritual.prompt,
            issue_url=f"{base_url}/issue/{issue.identifier}",
        )

        async def _job():
            sent = await email_svc.send(to, subject, body)
            if not sent and email_svc.is_configured():
                try:
                    from app.oxyde_models.issue import OxydeIssueActivity
                    await OxydeIssueActivity.objects.create(
                        issue_id=issue.id,
                        activity_type=ActivityType.EMAIL_DELIVERY_FAILED,
                        field_name="gate_pending_email",
                        new_value=f"Failed to deliver gate-pending email to {to}",
                    )
                except Exception:
                    logger.exception(
                        "Failed to write email-delivery-failed activity for issue=%s", issue.id,
                    )

        fire_and_forget(_job())

    async def notify_review_requested(
        self, *, ritual, issue, project, attested_by_name: str, attested_by_id: str | None = None,
        attestation_note: str | None = None,
    ) -> None:
        """A REVIEW ritual was just attested on `issue` and needs admin
        approval. Fan out an inbox entry to every team admin. No email
        per CHT-1251 (email is gate-requests + invitations only). The
        attester, when an admin, gets the entry but no push (CHT-1605).

        The body is what was attested, not what the ritual asks: the
        admin deciding already knows the ritual, and the note is what
        they are deciding on (CHT-2031). An attestation with no note
        leaves the body empty.
        """
        admins = await self._team_admins(project.team_id)
        title = f"Review requested: {ritual.name} on {issue.identifier}"
        created = []
        body = (attestation_note or "").strip() or None
        for member in admins:
            existing = await self._open_entry(member.user_id, InboxEntryKind.REVIEW_REQUESTED, ritual.id, issue.id)
            if existing is not None:
                # Asked anew: the new attestation is what they decide on.
                entry = await self._reopen(existing, source_user_id=attested_by_id, body=body)
                if entry is None:
                    continue
            else:
                entry = await OxydeInboxEntry.objects.create(
                    recipient_user_id=member.user_id,
                    kind=InboxEntryKind.REVIEW_REQUESTED,
                    team_id=project.team_id,
                    project_id=project.id,
                    issue_id=issue.id,
                    ritual_id=ritual.id,
                    # Who attested: the row's avatar and "from" (CHT-2031).
                    source_user_id=attested_by_id,
                    title=title,
                    body=body,
                )
            created.append(entry)
            await self._broadcast(project.team_id, "created", entry)
        await self._push(created, attested_by_id)

    async def notify_sprint_ritual(
        self, *, ritual, sprint, project, attestation=None,
    ) -> None:
        """A sprint in limbo is waiting on an admin for `ritual` (CHT-2032):
        a GATE to sign off, or a REVIEW attestation to approve. Fan out an
        entry to every team admin. For a review the body is the note and
        the source the attester, as for a ticket review (CHT-2031); for a
        gate the body is what the ritual asks. No email: email is ticket
        gate requests and invitations only (CHT-1251).

        One open entry per (recipient, ritual): a project has at most one
        sprint in limbo, and leaving limbo settles every entry of the
        project's sprint rituals (``resolve_sprint_rituals``).
        """
        admins = await self._team_admins(project.team_id)
        attester_id = attestation.attested_by if attestation is not None else None
        if attestation is not None:
            title = f"Review requested: {ritual.name} for {sprint.name}"
            body = (attestation.note or "").strip() or None
        else:
            title = f"Sign-off needed: {ritual.name} for {sprint.name}"
            body = ritual.prompt
        created = []
        for member in admins:
            existing = await OxydeInboxEntry.objects.filter(
                recipient_user_id=member.user_id, kind=InboxEntryKind.SPRINT_RITUAL,
                ritual_id=ritual.id, resolved_at=None,
            ).first()
            if existing is not None:
                continue
            entry = await OxydeInboxEntry.objects.create(
                recipient_user_id=member.user_id,
                kind=InboxEntryKind.SPRINT_RITUAL,
                team_id=project.team_id,
                project_id=project.id,
                ritual_id=ritual.id,
                source_user_id=attester_id,
                title=title,
                body=body,
            )
            created.append(entry)
            await self._broadcast(project.team_id, "created", entry)
        await self._push(created, attester_id)

    async def resolve_sprint_rituals(self, project_id: str, ritual_id: str | None = None) -> int:
        """Settle the open SPRINT_RITUAL entries of a project (CHT-2032):
        of one ritual when it was approved or signed off, of all of them
        when the sprint left limbo (it rotated, or limbo was force-cleared)."""
        filters: dict = {"project_id": project_id, "kind": InboxEntryKind.SPRINT_RITUAL}
        if ritual_id is not None:
            filters["ritual_id"] = ritual_id
        return await self._resolve(filters)

    async def notify_gate_rejected(self, *, ritual, issue, project, rejection, undone=None) -> None:
        """A human rejected a gate request or review attestation (CHT-1606).
        Tell whoever it was addressed to, and that agent's owner, why: the
        reason is the entry's body. Nobody is told about their own reject,
        and an owner who is also the attester gets one entry. ``undone``
        is the claim the reject undid, if any (CHT-1379): the entry says
        so, and whoever held the ticket is told when that was not them.
        """
        on = f"{ritual.name} on {issue.identifier}"
        back = (
            f" ({issue.identifier} is {'' if undone.issue.assignee_id else 'unassigned and '}back in "
            f"{undone.issue.status.value})" if undone is not None else ""
        )
        what = "review" if ritual.approval_mode == ApprovalMode.REVIEW else "gate request"
        await self._answer_attester(
            kind=InboxEntryKind.GATE_REJECTED, verb="rejected", what=what,
            subject=on + back, ritual=ritual, project=project, issue=issue,
            attester_id=rejection.attested_by_id, decider_id=rejection.rejected_by_id, note=rejection.note,
        )
        if undone is not None and undone.holder_id != rejection.attested_by_id:
            await self._answer_attester(
                kind=InboxEntryKind.GATE_REJECTED, verb="undid", what="claim",
                subject=on + back, ritual=ritual, project=project, issue=issue,
                attester_id=undone.holder_id, decider_id=rejection.rejected_by_id, note=rejection.note,
            )

    async def notify_review_approved(
        self, *, ritual, project, attestation, issue=None, sprint=None,
    ) -> None:
        """A human approved a review attestation and left a note
        (CHT-2359). Tell whoever attested, and that agent's owner: the
        note is the entry's body. The approver gets none, even when the
        attester is their own agent. A sprint ritual's entry has no issue.
        """
        await self._answer_attester(
            kind=InboxEntryKind.REVIEW_APPROVED, verb="approved", what="review",
            subject=f"{ritual.name} on {issue.identifier}" if issue is not None else f"{ritual.name} for {sprint.name}",
            ritual=ritual, project=project, issue=issue,
            attester_id=attestation.attested_by, decider_id=attestation.approved_by, note=attestation.approval_note,
        )

    async def _answer_attester(
        self, *, kind: InboxEntryKind, verb: str, what: str, subject: str, ritual, project, issue,
        attester_id: str | None, decider_id: str | None, note: str,
    ) -> None:
        """Write what a human decided, and why, to the attester's inbox
        and, for an agent, its owner's; never to whoever decided it."""
        from app.services.user_service import UserService

        if not attester_id:
            return
        users = UserService()
        attester = await users.get_by_id(attester_id)
        if attester is None:
            return  # deleted since
        decider = await users.get_by_id(decider_id) if decider_id else None
        recipients = [attester_id]
        if attester.is_agent and attester.parent_user_id:
            recipients.append(attester.parent_user_id)

        who = decider.name if decider else "Someone"
        seen = set()
        created = []
        for recipient_id in recipients:
            if recipient_id in seen or recipient_id == decider_id:
                continue
            seen.add(recipient_id)
            whose = "your" if recipient_id == attester_id else f"{attester.name}'s"
            entry = await OxydeInboxEntry.objects.create(
                recipient_user_id=recipient_id,
                kind=kind,
                team_id=project.team_id,
                project_id=project.id,
                issue_id=issue.id if issue is not None else None,
                ritual_id=ritual.id,
                source_user_id=decider_id,
                title=f"{who} {verb} {whose} {what}: {subject}",
                body=note,
            )
            created.append(entry)
            await self._broadcast(project.team_id, "created", entry)
        await self._push(created, decider_id)

    async def notify_assignment(self, *, issue, project, assignee_id: str, assigned_by) -> None:
        """An issue was assigned to `assignee_id`. Skip self-assignment --
        no one needs to be told they assigned themselves something.
        """
        if assigned_by is not None and assignee_id == assigned_by.id:
            return
        entry = await OxydeInboxEntry.objects.create(
            recipient_user_id=assignee_id,
            kind=InboxEntryKind.ASSIGNMENT,
            team_id=project.team_id,
            project_id=project.id,
            issue_id=issue.id,
            source_user_id=assigned_by.id if assigned_by else None,
            title=f"{assigned_by.name if assigned_by else 'Someone'} assigned you {issue.identifier}",
            body=issue.title,
        )
        await self._broadcast(project.team_id, "created", entry)
        await self._push([entry], assigned_by.id if assigned_by else None)

    async def notify_children_closed(self, *, parent, project, actor_id: str | None, how: str) -> None:
        """``parent`` is open and has no open sub-issues left, and the
        change that did it had nobody to ask "close it, or add more?"
        (CHT-1909): a cleared intent closed the last one, it was deleted,
        or it moved to another parent. Tell whoever owns the parent: its
        assignee, else its creator, and that agent's owner when it is an
        agent, counting only people who may still work in the project
        (active, still in the team: ``eligible_on_project_work``). The
        person who made the change is told too, since none of these paths
        asked them (a gate approver is the usual case); the push skips
        them. An entry still unresolved for the parent is not repeated, even by
        two closes at once (a partial unique index, CHT-1928).
        """
        recipients = await self._children_closed_recipients(parent, project)
        noun = "epic" if parent.issue_type == IssueType.EPIC else "issue"
        created = []
        for recipient_id in recipients:
            if await OxydeInboxEntry.objects.filter(
                recipient_user_id=recipient_id, kind=InboxEntryKind.CHILDREN_CLOSED.name,
                issue_id=parent.id, resolved_at=None,
            ).exists():
                continue
            try:
                # A savepoint, so a duplicate rolls back only itself.
                async with atomic():
                    entry = await OxydeInboxEntry.objects.create(
                        recipient_user_id=recipient_id,
                        kind=InboxEntryKind.CHILDREN_CLOSED,
                        team_id=project.team_id,
                        project_id=project.id,
                        issue_id=parent.id,
                        source_user_id=actor_id,
                        title=f"Nothing is left open under {parent.identifier}",
                        body=(
                            f"The last open sub-issue of {parent.identifier} ({parent.title}) {how}. "
                            f"Close the {noun}, or add more."
                        ),
                    )
            except IntegrityError as e:
                # Another close wrote it between the check and here; the
                # partial unique index keeps one (CHT-1928). Any other
                # constraint (a recipient deleted meanwhile) still raises,
                # to the caller's logging (PR #490 review 1).
                if "UNIQUE" not in str(e):
                    raise
                continue
            created.append(entry)
            await self._broadcast(project.team_id, "created", entry)
        await self._push(created, actor_id)

    async def _children_closed_recipients(self, parent, project) -> list[str]:
        """The first of the parent's assignee and creator who yields
        anyone eligible: that person, and their owner when it is an
        agent, each only if they may still work in the project."""
        from app.services.team_service import eligible_on_project_work
        from app.services.user_service import UserService

        users, teams = UserService(), TeamService()

        async def eligible(user) -> bool:
            is_member = (
                user is not None and not user.is_agent
                and await teams.get_member(project.team_id, user.id) is not None
            )
            return eligible_on_project_work(user, project.team_id, project.id, is_member=is_member)

        for candidate_id in dict.fromkeys(i for i in (parent.assignee_id, parent.creator_id) if i):
            candidate = await users.get_by_id(candidate_id)
            if candidate is None:
                continue
            found = [candidate.id] if await eligible(candidate) else []
            if candidate.is_agent and candidate.parent_user_id:
                owner = await users.get_by_id(candidate.parent_user_id)
                if owner is not None and owner.id not in found and await eligible(owner):
                    found.append(owner.id)
            if found:
                return found
        return []

    async def has_unresolved_children_closed(self, issue_id: str) -> bool:
        return await OxydeInboxEntry.objects.filter(
            issue_id=issue_id, kind=InboxEntryKind.CHILDREN_CLOSED.name, resolved_at=None,
        ).exists()

    async def resolve_children_closed(self, issue_id: str) -> int:
        """Settle the CHILDREN_CLOSED entries about ``issue_id``: it was
        closed, or it has an open sub-issue again, so the question is
        answered (CHT-1909)."""
        return await self._resolve({"issue_id": issue_id, "kind": InboxEntryKind.CHILDREN_CLOSED.name})

    async def notify_agent_status(self, *, agent, actor, verb: str) -> None:
        """Someone other than its creator deactivated or reactivated an
        agent (CHT-1494): tell the creator who, so a bot that starts
        failing auth has an explanation in the app."""
        if verb == "deactivated":
            body = (
                "Its API keys were revoked and it can no longer sign in. "
                "Its authored work is kept. It can be reactivated with "
                "`chaotic agent reactivate`."
            )
        else:
            body = (
                "It can sign in again once it has a key; its old keys stay "
                "revoked. Mint one with `chaotic agent keys create`."
            )
        entry = await OxydeInboxEntry.objects.create(
            recipient_user_id=agent.parent_user_id,
            kind=InboxEntryKind.AGENT_STATUS,
            team_id=agent.agent_team_id,
            project_id=agent.agent_project_id,
            source_user_id=actor.id,
            title=f"{actor.name} {verb} your agent {agent.name}",
            body=body,
        )
        await self._broadcast(agent.agent_team_id, "created", entry)
        await self._push([entry], actor.id)

    async def open_handle_notices(self, team_id: str) -> list[OxydeInboxEntry]:
        """The team's open @handle notices (CHT-1778): not resolved, not
        archived."""
        return await OxydeInboxEntry.objects.filter(
            team_id=team_id, handle_user_id__isnull=False, resolved_at=None, archived_at=None,
        ).all()

    async def write_handle_notice(
        self, *, existing: OxydeInboxEntry | None, recipient_user_id: str, team_id: str,
        project_id: str | None, handle_user_id: str, handle_was: str | None, handle_now: str,
        source_user_id: str | None, title: str, state: str, cause: str | None, quiet: bool = False,
    ) -> None:
        """Write one @handle notice (CHT-1778), written by
        ``handle_changes``. `state` says what is true now; `cause`, the
        change that made it so, follows it in the body.

        A recipient has one open notice per principal and team (a partial
        unique index). With `existing`, that notice is rewritten only when
        `handle_now`, the handle it tells the recipient to type, changes:
        then what it said is wrong, so it is unread again, keeps its
        created_at, is announced as ``updated`` and pushed again. With
        `quiet` (the recipient made this change and has the warning in
        the response) it is rewritten but keeps its read state and is
        not pushed. Otherwise it is left as it is: its body may name
        others differently by now, but what to type has not changed. A
        new notice that loses a race to the index rewrites the one that
        won."""
        body = state + (f" Last change: {cause}" if cause else "")
        if existing is None and await self._reopen_handle_notice(
            recipient_user_id=recipient_user_id, team_id=team_id, project_id=project_id,
            handle_user_id=handle_user_id, handle_was=handle_was, handle_now=handle_now,
            source_user_id=source_user_id, title=title, body=body, quiet=quiet,
        ):
            return
        if existing is None:
            try:
                async with atomic():
                    entry = await OxydeInboxEntry.objects.create(
                        recipient_user_id=recipient_user_id,
                        kind=InboxEntryKind.AGENT_STATUS,
                        team_id=team_id,
                        project_id=project_id,
                        source_user_id=source_user_id,
                        handle_user_id=handle_user_id,
                        handle_was=handle_was,
                        handle_now=handle_now,
                        title=title,
                        body=body,
                    )
            except IntegrityError as e:
                if "UNIQUE" not in str(e):
                    raise
                existing = await OxydeInboxEntry.objects.filter(
                    recipient_user_id=recipient_user_id, team_id=team_id, handle_user_id=handle_user_id,
                    resolved_at=None, archived_at=None,
                ).first()
                if existing is None:
                    raise
            else:
                await self._broadcast(team_id, "created", entry)
                await self._push([entry], source_user_id)
                return
        if existing.handle_now == handle_now:
            return
        now = datetime.now(timezone.utc)
        existing.title, existing.body, existing.source_user_id = title, body, source_user_id
        existing.handle_now, existing.project_id, existing.updated_at = handle_now, project_id, now
        fields = {"title", "body", "source_user_id", "handle_now", "project_id", "updated_at"}
        if not quiet:
            existing.read_at = None
            fields.add("read_at")
        await existing.save(update_fields=fields)
        await self._broadcast(team_id, "updated", existing)
        if not quiet:
            await self._push([existing], source_user_id)

    async def _reopen_handle_notice(
        self, *, recipient_user_id: str, team_id: str, project_id: str | None, handle_user_id: str,
        handle_was: str | None, handle_now: str, source_user_id: str | None, title: str, body: str,
        quiet: bool,
    ) -> bool:
        """Instead of a new notice, reopen the latest settled one about the
        same handle of the same principal, to the same recipient (CHT-1989
        review): a rename back and forth would otherwise add a row each
        time. Unread again unless it says to type the same handle as it
        did when settled (the recipient was told that already) or the
        recipient made this change (`quiet`); pushed when unread. Not
        one the recipient archived. Returns whether it reopened one."""
        settled = await OxydeInboxEntry.objects.filter(
            recipient_user_id=recipient_user_id, team_id=team_id, handle_user_id=handle_user_id,
            handle_was=handle_was, resolved_at__isnull=False, archived_at=None,
        ).order_by("-updated_at").first()
        if settled is None:
            return False
        if await OxydeInboxEntry.objects.filter(
            recipient_user_id=recipient_user_id, team_id=team_id, handle_user_id=handle_user_id,
            resolved_at=None, archived_at=None,
        ).exists():
            return False  # an open one won a race: the caller's path rewrites it
        unread = not quiet and settled.handle_now != handle_now
        now = datetime.now(timezone.utc)
        settled.title, settled.body, settled.source_user_id = title, body, source_user_id
        settled.handle_now, settled.project_id, settled.updated_at = handle_now, project_id, now
        settled.resolved_at = None
        fields = {"title", "body", "source_user_id", "handle_now", "project_id", "updated_at", "resolved_at"}
        if unread:
            settled.read_at = None
            fields.add("read_at")
        await settled.save(update_fields=fields)
        await self._broadcast(team_id, "updated", settled)
        if unread:
            await self._push([settled], source_user_id)
        return True

    async def resolve_handle_notices(self, entry_ids: list[str]) -> int:
        """Settle these @handle notices (CHT-1778): the handle they are
        about reaches its principal again, or the principal left, or was
        renamed, or the recipient left the team."""
        if not entry_ids:
            return 0
        return await self._resolve({"id__in": entry_ids})

    async def notify_agent_keys_released(
        self, *, recipient_user_id: str, agent, actor, removed, revoked: int, new_owner,
        what: str | None = None,
    ) -> None:
        """A member left the agent's team and took keys or ownership with
        them (CHT-1510): tell a team admin, so the bot that just started
        failing auth has an explanation and someone mints it a new key.
        `what` replaces "left the team" when something else ended them; no
        `actor` when that was their account's deletion."""
        who = removed.name if removed else "A member"
        left = removed is not None and actor is not None and removed.id == actor.id
        verb = what or ("left the team" if left else "was removed from the team")
        actor_id = actor.id if actor else None
        parts = []
        if revoked:
            parts.append(
                f"{revoked} API key{'s' if revoked != 1 else ''} they held for it "
                f"{'were' if revoked != 1 else 'was'} revoked, so anything running on "
                f"{'them' if revoked != 1 else 'it'} has stopped."
            )
        elif new_owner is None:
            parts.append("A connection they had approved to act as it was ended. "
                         "Someone who manages the agent can connect the app again.")
        if new_owner is not None:
            parts.append(
                # Inherited, so only while an owner or admin (CHT-2200).
                "You now own the agent, for as long as you are an owner or admin of this team."
                if new_owner.id == recipient_user_id
                else f"{new_owner.name} now owns the agent, for as long as they are an owner or admin of this team."
            )
        if revoked or new_owner is not None:
            parts.append("Mint a replacement key with `chaotic agent keys create` if it is still in use.")
        entry = await OxydeInboxEntry.objects.create(
            recipient_user_id=recipient_user_id,
            kind=InboxEntryKind.AGENT_STATUS,
            team_id=agent.agent_team_id,
            project_id=agent.agent_project_id,
            source_user_id=actor_id,
            title=f"{who} {verb}: agent {agent.name} needs attention",
            body=" ".join(parts),
        )
        await self._broadcast(agent.agent_team_id, "created", entry)
        await self._push([entry], actor_id)

    async def notify_connection_revoked_for_reuse(self, *, session, principal) -> None:
        """A refresh token of a connection was presented a second time and
        the connection was revoked (CHT-1516, design §2.4): tell the human
        who answers for it. Either the client misbehaved or someone else
        has a copy of the token; either way the app stops working until it
        is reconnected, and this is the explanation."""
        from app.enums import HolderVia

        team_id = session.team_id
        if session.via == HolderVia.APP:
            # A built-in app signed in as the recipient (CHT-1602). Its
            # session has no team, and an inbox entry needs one: the
            # first of their teams, as for a push-device notice; a person
            # in no team has no inbox and gets none.
            title = "An app signed in as you was signed out"
            team_ids = await self.current_team_ids(session.holder_user_id)
            if not team_ids:
                return
            team_id = team_ids[0]
        else:
            name = principal.name if principal is not None else "an agent"
            title = f"A connection acting as {name} was revoked"
        entry = await OxydeInboxEntry.objects.create(
            recipient_user_id=session.holder_user_id,
            kind=InboxEntryKind.AGENT_STATUS,
            team_id=team_id,
            title=title,
            body=(
                "One of its refresh tokens was used twice, which happens when a token "
                "has been copied. Every token of the connection was revoked. If you still "
                "use the app, reconnect it; if you don't recognise this, check who has access."
            ),
        )
        await self._broadcast(team_id, "created", entry)
        await self._push([entry])

    async def add_push_device_entry(
        self, *, user_id: str, device, created: bool, credential_label: str,
    ) -> OxydeInboxEntry | None:
        """A device was registered for this person's push notifications,
        or an existing one's endpoint changed (CHT-1604). Whoever holds any
        of their credentials can register one, so they are told, in one
        entry in the first of their teams (an inbox entry needs a team; a
        person in no team has no inbox and gets none).

        Written in the registration's own transaction, so a device is
        never registered without its notice; the caller broadcasts the
        entry after commit (``broadcast_created``)."""
        team_ids = await self.current_team_ids(user_id)
        if not team_ids:
            return None
        from urllib.parse import urlsplit

        name = device.label or device.platform or "a device"
        host = urlsplit(device.endpoint).hostname or "an unknown host"
        # Quoted: the label is the registrant's own text.
        title = f'New device for push notifications: "{name}"' if created else (
            f'Push notifications for "{name}" now go to a new address'
        )
        entry = await OxydeInboxEntry.objects.create(
            recipient_user_id=user_id,
            kind=InboxEntryKind.PUSH_DEVICE_ADDED,
            team_id=team_ids[0],
            source_user_id=user_id,
            title=title,
            body=(
                f"Registered with {credential_label}; notifications are delivered through {host}. "
                "If this wasn't you, remove the device under Settings > Push Devices, "
                "and revoke the API key or session it was registered with."
            ),
        )
        return entry

    async def broadcast_created(self, entry: OxydeInboxEntry) -> None:
        """Announce an entry written inside a transaction, once it
        committed, and push it (CHT-1605)."""
        await self._broadcast(entry.team_id, "created", entry)
        await self._push([entry])

    async def notify_mentions(
        self, *, content: str, team_id: str, author, issue=None, document=None,
    ) -> list[str]:
        """Parse @handles out of `content`; write a MENTION entry for each
        principal they resolve to (excluding the author). Exactly one of
        issue/document should be given. Returns the author's warnings
        (see resolve_mentions).
        """
        project_id = issue.project_id if issue is not None else document.project_id
        recipient_ids, warnings = await self.resolve_mentions(
            content=content, team_id=team_id, author=author, project_id=project_id,
        )
        await self.write_mention_entries(
            recipient_ids=recipient_ids, content=content, team_id=team_id, author=author,
            issue=issue, document=document,
        )
        return warnings

    async def resolve_mentions(
        self, *, content: str, team_id: str, author, project_id: str | None,
        before: Sequence[str | None] = (), what: str = "comment",
    ) -> tuple[list[str], list[str]]:
        """Who the @handles in `content` reach, and the author's warnings.
        Reads only: an issue comment records the result with itself
        (CHT-2247) before the entries are written.

        Every principal reached, uncapped, and the author too when they
        mention themselves: that is who the comment is addressed to, which
        `await --for-me` goes by (a note to self is not a broadcast). Who
        is *notified* is narrower: write_mention_entries skips the author
        and caps the list.

        Humans and agents (session identities included) are resolved by
        app.services.mention_handles (CHT-1731): a handle reaches the one
        principal that claims it, and an ambiguous one reaches nobody. A
        project-scoped agent is reached only from its own project.

        @handles inside fenced ``` blocks or inline `code` spans are not
        real mentions (CHT-1272) -- see _strip_code_spans.

        Returns warnings for the author (CHT-1735): one per @handle that
        reached nobody, unknown or ambiguous, an ambiguous one listing the
        unique handles of its candidates the author could reach from
        here (never a principal they could not mention), and one when the
        recipient cap cut the list. A word with an '@' inside it (an
        email) is no mention, so it never warns.

        `before` is an edited text's earlier versions, newest first
        (CHT-2270). Whoever any of them mentions, under whatever handle, is
        left out: rewriting one text tells nobody twice, also not when a
        mention is dropped and comes back. An earlier version may name
        someone it never reached (they joined later, say), so the author is
        told when an added handle is skipped. Handles the newest of them has
        are not warned about again. `what` names the text in the warnings.
        """
        # In order of appearance, so the cap below keeps the first ones;
        # "@ada" and "@Ada." are one token.
        said = set(_mention_tokens(before[0])) if before else set()
        tokens = [t for t in _mention_tokens(content) if t not in said]
        if not tokens:
            return [], []

        directory = await MentionDirectory.for_team(team_id)
        told = {
            ids[0] for token in dict.fromkeys(t for text in before for t in _mention_tokens(text))
            if len(ids := list(directory.claimants(token))) == 1
        }
        matched: dict[str, None] = {}
        unreached: list[str] = []
        for token in tokens:
            ids = directory.claimants(token)
            reachable = [i for i in ids if directory.can_reach(i, project_id)]
            if len(ids) == 1 and reachable:
                if reachable[0] not in told:
                    matched[reachable[0]] = None
                elif reachable[0] != author.id:
                    unreached.append(_already_mentioned_warning(token, what))
                continue
            if len(ids) > 1:
                logger.info("@%s is ambiguous in team %s; nobody was notified", token, team_id)
            if len(ids) > 1 and reachable:
                handles = sorted(directory.handle_for(i) for i in reachable)
                unreached.append(_ambiguous_mention_warning(token, handles))
            else:
                # Unknown, or only principals the author cannot mention
                # from here: the same words, so neither is revealed.
                unreached.append(_unknown_mention_warning(token))
        warnings = unreached[:MAX_MENTION_WARNINGS]
        if len(unreached) > MAX_MENTION_WARNINGS:
            warnings.append(f"{len(unreached) - MAX_MENTION_WARNINGS} more @handles reached nobody.")
        others = [i for i in matched if i != author.id]
        if len(others) > MAX_MENTION_RECIPIENTS:
            # One comment pasting a long `agent list` must not write
            # hundreds of entries, broadcasts and pushes (CHT-1731 review).
            logger.warning(
                "The %s by %s mentions %d principals; notifying the first %d",
                what, author.id, len(others), MAX_MENTION_RECIPIENTS,
            )
            warnings.append(
                f"This {what} mentions {len(others)} members; only the first "
                f"{MAX_MENTION_RECIPIENTS} were notified."
                + (" Mention the others in a comment." if what == "description" else "")
            )
        return list(matched), warnings

    async def write_mention_entries(
        self, *, recipient_ids: list[str], content: str, team_id: str, author,
        issue=None, document=None,
    ) -> None:
        """A MENTION inbox entry, broadcast and push for each principal
        resolve_mentions found, but the author, capped at
        MAX_MENTION_RECIPIENTS."""
        recipient_ids = [i for i in recipient_ids if i != author.id][:MAX_MENTION_RECIPIENTS]
        if not recipient_ids:
            return
        project_id = issue.project_id if issue is not None else document.project_id

        if issue is not None:
            title = f"{author.name} mentioned you in {issue.identifier}"
            issue_id = issue.id
            document_id = None
        else:
            title = f"{author.name} mentioned you in {document.title}"
            issue_id = None
            document_id = document.id

        body = _mention_body(content)
        created = []
        for user_id in recipient_ids:
            entry = await OxydeInboxEntry.objects.create(
                recipient_user_id=user_id,
                kind=InboxEntryKind.MENTION,
                team_id=team_id,
                project_id=project_id,
                issue_id=issue_id,
                document_id=document_id,
                source_user_id=author.id,
                title=title,
                body=body,
            )
            created.append(entry)
            await self._broadcast(team_id, "created", entry)
        await self._push(created, author.id)

    async def resolve_gate_or_review(
        self, *, ritual_id: str, issue_id: str, recipient_user_id: str | None = None,
    ) -> int:
        """Mark every open GATE_PENDING/REVIEW_REQUESTED entry for this
        (ritual, issue) as read, for every recipient -- the underlying
        gate/review was just resolved, so it's no longer 'awaiting'
        anyone. Best-effort: called from a fail-soft try/except at the
        call site, same as the other post-resolution side effects there.

        With `recipient_user_id`, only that recipient's entries: a gate
        reject settles the rejecter's prompt while the gate stays pending
        for the other approvers (CHT-1606).
        """
        filters = dict(
            ritual_id=ritual_id, issue_id=issue_id,
            kind__in=[InboxEntryKind.GATE_PENDING.name, InboxEntryKind.REVIEW_REQUESTED.name],
        )
        if recipient_user_id is not None:
            filters["recipient_user_id"] = recipient_user_id
        return await self._resolve(filters)

    # The kinds that ask a human to decide a ritual on an issue, and the
    # answer to such a decision: what goes stale when the ritual or the
    # gate goes away.
    _DECISION_KINDS = (
        InboxEntryKind.GATE_PENDING, InboxEntryKind.REVIEW_REQUESTED, InboxEntryKind.GATE_REJECTED,
        InboxEntryKind.SPRINT_RITUAL,
    )

    async def resolve_for_issue(self, issue_id: str, *, decisions_only: bool = False) -> int:
        """Settle the entries about `issue_id` (CHT-1607 review, finding 4):
        every kind when the issue is deleted (the entry points at nothing),
        only the gate/review kinds when its pending rituals were cleared
        some other way (an admin force-clear). Without this a synced
        device would keep an approve button whose call 404s or 400s."""
        filters: dict = {"issue_id": issue_id}
        if decisions_only:
            filters["kind__in"] = [k.name for k in self._DECISION_KINDS]
        return await self._resolve(filters)

    async def resolve_for_ritual(self, ritual_id: str) -> int:
        """Settle the gate/review entries of a ritual that was deleted or
        deactivated: nothing is waiting on it any more (finding 4)."""
        return await self._resolve({
            "ritual_id": ritual_id, "kind__in": [k.name for k in self._DECISION_KINDS],
        })

    # Ids per IN (...) list: well under SQLite's bound-variable limit.
    _RESOLVE_CHUNK = 500

    async def resolve_for_project(self, project_id: str) -> int:
        """Settle the entries about the issues and documents of a project
        about to be deleted (CHT-1626). The database cascade removes the
        issues without going through ``IssueService.delete``, and an
        entry's ``issue_id`` has no foreign key, so without this their
        entries would stay open with approve/reject actions that 404.
        Call it inside the delete's transaction, before the rows go:
        the push withdrawals wait for the commit."""
        from app.oxyde_models.document import OxydeDocument
        from app.oxyde_models.issue import OxydeIssue

        unread = 0
        for model, column in ((OxydeIssue, "issue_id"), (OxydeDocument, "document_id")):
            ids = [row["id"] for row in await model.objects.filter(project_id=project_id).values("id").all()]
            for start in range(0, len(ids), self._RESOLVE_CHUNK):
                unread += await self._resolve({f"{column}__in": ids[start:start + self._RESOLVE_CHUNK]})
        # A sprint ritual's entry names the project, not an issue (CHT-2032).
        unread += await self.resolve_sprint_rituals(project_id)
        # Nor does the answer to a sprint ritual's review (CHT-2359).
        unread += await self._resolve({
            "project_id": project_id, "issue_id": None, "kind": InboxEntryKind.REVIEW_APPROVED.name,
        })
        return unread

    _ASK_KINDS = (InboxEntryKind.GATE_PENDING, InboxEntryKind.REVIEW_REQUESTED)

    async def open_decision_issue_ids(self, ritual_id: str) -> list[str]:
        """The issues with an open GATE_PENDING or REVIEW_REQUESTED entry
        of this ritual."""
        rows = await OxydeInboxEntry.objects.filter(
            ritual_id=ritual_id, kind__in=[k.name for k in self._ASK_KINDS], resolved_at=None,
        ).values("issue_id").all()
        return sorted({row["issue_id"] for row in rows if row["issue_id"]})

    async def settle_decisions_except(self, ritual_id: str, keep: dict[str, InboxEntryKind]) -> int:
        """Settle this ritual's open GATE_PENDING and REVIEW_REQUESTED
        entries, except, for each issue in ``keep``, those of the kind
        given for it: a mode change (CHT-1626). GATE_REJECTED entries
        are left alone; the rejection still stands. One resolve per
        group of issues, not per issue."""
        groups: dict[tuple[str, ...], list[str]] = {}
        for issue_id in await self.open_decision_issue_ids(ritual_id):
            kinds = tuple(k.name for k in self._ASK_KINDS if keep.get(issue_id) is not k)
            groups.setdefault(kinds, []).append(issue_id)
        unread = 0
        for kinds, ids in groups.items():
            for start in range(0, len(ids), self._RESOLVE_CHUNK):
                unread += await self._resolve({
                    "ritual_id": ritual_id, "issue_id__in": ids[start:start + self._RESOLVE_CHUNK],
                    "kind__in": list(kinds),
                })
        return unread

    async def resolve_for_document(self, document_id: str) -> int:
        """Settle the entries about a deleted document (CHT-1607)."""
        return await self._resolve({"document_id": document_id})

    async def forget_principals(self, user_ids: list[str]) -> None:
        """For deleted accounts or agents (CHT-1540): their own inbox goes
        with them, and entries they triggered in other people's inboxes
        stop naming them. ``recipient_user_id`` and ``source_user_id``
        carry no foreign key, so nothing in the database does either.
        An open entry that changes gets a fresh ``updated_at``, so a
        synced device re-fetches it without the sender, as a rename
        re-sends the open entries showing the name (``touch``); settled
        and archived ones are not re-sent, since devices dropped them.
        No index serves ``source_user_id``: a full scan, under the delete's
        writer lock, for a rare operation."""
        if not user_ids:
            return
        await OxydeInboxEntry.objects.filter(recipient_user_id__in=user_ids).delete()
        await OxydeInboxEntry.objects.filter(
            source_user_id__in=user_ids, resolved_at=None, archived_at=None,
        ).update(source_user_id=None, updated_at=datetime.now(timezone.utc))
        await OxydeInboxEntry.objects.filter(source_user_id__in=user_ids).update(source_user_id=None)

    async def touch(self, **filters) -> int:
        """Bump updated_at on the open entries matching `filters`: text an
        entry shows changed (a document title, a person's name) though the
        entry itself did not, and a synced device should re-fetch it
        (CHT-1607 review, finding 6). Tombstones are left alone."""
        return await OxydeInboxEntry.objects.filter(
            **filters, resolved_at=None, archived_at=None,
        ).update(updated_at=datetime.now(timezone.utc))

    async def touch_safely(self, **filters) -> None:
        """touch(), best-effort, for the rename paths: a failure here must
        not fail the rename."""
        try:
            await self.touch(**filters)
        except Exception:
            logger.exception("Failed to bump inbox entries %s", filters)

    async def _resolve(self, filters: dict) -> int:
        """Settle the unresolved entries matching `filters` (CHT-1607):
        each gets resolved_at, and read_at if it had none, and a fresh
        updated_at so a syncing client sees the change. An entry the
        recipient already read is resolved too: the device still holds
        it and must learn to drop it. Returns how many were unread, which
        is what callers have always been told.

        Two statements, and only the second touches what a sync reads
        (updated_at): every row it settles changes in that one statement,
        so a sync can never see some of them at an instant and miss the
        rest at the same instant (PR #355 review, finding 1). The first
        only fills read_at, which moves no cursor.

        Every resolve path comes through here, so this is where a device
        is told to withdraw the entry's notification (CHT-1605): the rows
        about to be settled are read first, and a ``resolved`` push is
        scheduled for them once the update is in."""
        settling = await OxydeInboxEntry.objects.filter(**filters, resolved_at=None).all()
        unread = await self._mark_read_for_resolve(filters)
        now = datetime.now(timezone.utc)
        await OxydeInboxEntry.objects.filter(
            **filters, resolved_at=None,
        ).update(resolved_at=now, updated_at=now)
        if settling:
            from app.services.push_sender import push_resolved

            await push_resolved(settling)
            await self._broadcast_resolved(settling)
        return unread

    async def _mark_read_for_resolve(self, filters: dict) -> int:
        """Step one of _resolve: read_at on the unread rows, nothing else."""
        return await OxydeInboxEntry.objects.filter(
            **filters, resolved_at=None, read_at=None,
        ).update(read_at=datetime.now(timezone.utc))

    async def resolve_rejected(
        self, *, ritual_id: str, issue_id: str, recipient_user_ids: list[str],
    ) -> int:
        """Mark the open GATE_REJECTED entries of these recipients for this
        (ritual, issue) as read: they answered the rejection (attested or
        asked again), or a human completed the gate anyway (CHT-1606).
        """
        if not recipient_user_ids:
            return 0
        return await self._resolve(dict(
            ritual_id=ritual_id, issue_id=issue_id,
            kind=InboxEntryKind.GATE_REJECTED.name,
            recipient_user_id__in=list(recipient_user_ids),
        ))

    # ------------------------------------------------------------------
    # Readers
    # ------------------------------------------------------------------

    async def current_team_ids(self, user_id: str) -> list[str]:
        """Team ids the user CURRENTLY has access to.

        Inbox reads must be scoped to live access: entries only cascade on
        user/team DELETION, never on member removal, so a removed member would
        otherwise keep reading (and live-refetching) entries from a team they've
        left (CHT-1274/CHT-1271). Every inbox entry has a non-null team_id, so
        scoping reads to this set is sufficient; an empty set correctly yields
        no entries.

        Delegates to TeamService.get_user_teams so it branches correctly for
        AGENTS (scoped via user.agent_team_id, no TeamMember row) as well as
        humans (TeamMember membership) — a direct TeamMember query would lock
        every agent out of its own inbox.
        """
        teams = await TeamService().get_user_teams(user_id)
        return [t.id for t in teams]

    async def is_member_of_entry_team(self, user_id: str, entry: OxydeInboxEntry) -> bool:
        """Whether the user is currently a member of the entry's team (CHT-1274)."""
        return entry.team_id in await self.current_team_ids(user_id)

    async def resolve_display_fields(
        self, entries: list[OxydeInboxEntry], *, confined_to: str | None = None,
    ) -> tuple[dict[str, "OxydeIssue"], dict[str, "OxydeDocument"]]:
        """The issues and documents a page of entries refers to, keyed by
        id, in two queries for the whole page (CHT-1399). The source user
        is a principal summary, which the API batch-loads with
        ``fill_principals`` (CHT-1500).

        The API used to resolve each entry's issue identifier, document
        title and source user name with one service lookup apiece, per
        entry: several queries per row, up to a page of 200. The distinct
        ids are collected first and each set is fetched with one `id__in`
        filter; an empty set costs no query. This is the one place that
        decides what an inbox row may show about the things it points at,
        so an access rule for those lookups belongs here, not in the route:
        a reader ``confined_to`` one project (a project-scoped agent) is
        told nothing of an issue or document that is not in it, such as one
        moved away since the entry was written (CHT-2394).
        """
        from app.oxyde_models.document import OxydeDocument
        from app.oxyde_models.issue import OxydeIssue

        issue_ids = sorted({e.issue_id for e in entries if e.issue_id})
        document_ids = sorted({e.document_id for e in entries if e.document_id})

        issues = {i.id: i for i in await OxydeIssue.objects.filter(id__in=issue_ids).all()} if issue_ids else {}
        documents = (
            {d.id: d for d in await OxydeDocument.objects.filter(id__in=document_ids).all()}
            if document_ids else {}
        )
        if confined_to is not None:
            issues = {k: i for k, i in issues.items() if i.project_id == confined_to}
            documents = {k: d for k, d in documents.items() if d.project_id == confined_to}
        return issues, documents

    async def rituals_by_id(self, entries: list[OxydeInboxEntry]) -> dict:
        """The rituals a page of entries names, keyed by id, in one query:
        their names (CHT-2394), and for a sprint ritual which call decides
        it and whether that call takes a note (CHT-2032)."""
        from app.oxyde_models.ritual import OxydeRitual

        ids = sorted({e.ritual_id for e in entries if e.ritual_id})
        if not ids:
            return {}
        return {r.id: r for r in await OxydeRitual.objects.filter(id__in=ids).all()}

    async def reply_text(self, entry: OxydeInboxEntry, text: str) -> str:
        """`text` as the comment answering a mention (CHT-2393): it opens
        with an @mention of whoever is being answered, so the answer
        reaches them, unless it reaches them already or they can no
        longer be reached from there."""
        asker_id = entry.source_user_id
        if not asker_id or asker_id == entry.recipient_user_id:
            return text
        directory = await MentionDirectory.for_team(entry.team_id)
        handle = directory.handle_for(asker_id)
        if handle is None or not directory.can_reach(asker_id, entry.project_id):
            return text
        for match in _MENTION_RE.findall(_strip_code_spans(text)):
            if directory.claimants(normalize_token(match)) == {asker_id}:
                return text
        # On its own line before anything that must start one: a list, a
        # quote, a heading, a table or a code fence.
        gap = "\n\n" if _BLOCK_START_RE.match(text) else " "
        return f"@{handle}{gap}{text}"

    async def list_for_user(
        self, user_id: str, *, team_id: str | None = None,
        unread_only: bool = False, kinds: list[InboxEntryKind] | None = None,
        include_archived: bool = False, skip: int = 0, limit: int = 50,
        before: OxydeInboxEntry | None = None,
    ) -> list[OxydeInboxEntry]:
        """The user's open entries, newest first, ``id`` breaking ties;
        before them, the decisions that work is already under way on
        (CHT-1379), since saying no to those costs more every hour.

        ``before`` (an entry of this user) keeps the entries strictly
        after it in that order: the last entry of a page is the cursor
        for the next, which repeats none when entries arrive between the
        two reads, as an offset does (CHT-1861).
        """
        team_ids = await self.current_team_ids(user_id)
        if team_id:
            team_ids = [t for t in team_ids if t == team_id]
        if not team_ids:
            return []
        # Raw for the (created_at, id) row comparison, which the ORM has
        # no lookup for on a text id; one query for both paths so the
        # filters cannot drift apart. Enum members bind as their stored
        # names here (CLAUDE.md).
        where = [
            "recipient_user_id = ?",
            f"team_id IN ({', '.join('?' for _ in team_ids)})",
            # Settled elsewhere (a review approved on the ticket, a gate
            # signed off): nothing is waiting any more, so it leaves too
            # (CHT-2031). Sync still sends it, as a tombstone.
            "resolved_at IS NULL",
        ]
        params: list = [user_id, *team_ids]
        if not include_archived:
            # CHT-1316: archived entries leave the inbox.
            where.append("archived_at IS NULL")
        else:
            # With include_archived, the decisions still waiting come back
            # (CHT-2032): the resolved filter above already drops the
            # settled ones. Other kinds never settle, so they stay out.
            where.append(
                f"(archived_at IS NULL OR kind IN ({', '.join('?' for _ in self._DECISION_KINDS)}))"
            )
            params += [k.name for k in self._DECISION_KINDS]
        if unread_only:
            where.append("read_at IS NULL")
        if kinds:
            where.append(f"kind IN ({', '.join('?' for _ in kinds)})")
            params += [InboxEntryKind(k).name for k in kinds]
        if before is not None:
            # The cursor row's own values, bound: a row deleted since the
            # route loaded it still marks the place (PR #654 review M2).
            # Its created_at was read from the column and binds back as
            # the same text, so the text comparison is in time order.
            # The first page held every decision with work under way, so
            # the rest go by time alone. One claimed between two pages is
            # left out of them; a reload shows it, first.
            where.append(f"{INBOX_RANK} = 0 AND (created_at, id) < (?, ?)")
            params += [before.created_at, before.id]
        elif not skip:
            # The first page takes in every decision with work under way and
            # at least one entry after them, even past `limit`. So the
            # cursor for the next page is an ordinary entry, whose place
            # does not change when a decision is made between the two.
            ahead = await execute_raw(
                f"SELECT COUNT(*) AS n FROM inbox_entries WHERE {' AND '.join(where)} AND {INBOX_RANK} = 1", params,
            )
            if ahead[0]["n"]:
                limit = max(limit, ahead[0]["n"] + 1)
        rows = await execute_raw(
            f"SELECT id FROM inbox_entries WHERE {' AND '.join(where)} "
            f"ORDER BY {INBOX_RANK} DESC, created_at DESC, id DESC LIMIT ? OFFSET ?",
            [*params, limit, skip],
        )
        if not rows:
            return []
        ids = [r["id"] for r in rows]
        by_id = {e.id: e for e in await OxydeInboxEntry.objects.filter(id__in=ids).all()}
        return [by_id[i] for i in ids if i in by_id]

    async def sync_for_user(
        self, user_id: str, *, since: tuple[datetime, str] | None, limit: int,
        team_ids: list[str] | None = None,
    ) -> list[OxydeInboxEntry]:
        """One page of the user's entries in (updated_at, id) order, after
        the position `since` (CHT-1607). Up to `limit` + 1 rows, so the
        caller can tell whether another page follows.

        With no position (a first sync) only open entries come back: a
        device that holds nothing needs no tombstones. After a position,
        archived and resolved entries come back too, so the device drops
        its copy. Scoped to the teams the user can read now, like every
        other read (CHT-1274); the caller hands back that team list so the
        device can drop entries from a team it lost.
        """
        if team_ids is None:
            team_ids = await self.current_team_ids(user_id)
        if not team_ids:
            return []
        # Raw because Oxyde has no ordering lookups (__gt) on a str column,
        # and the tie-break on id is what keeps a bulk update (mark-all-read,
        # a resolve), which stamps many rows with one instant, from losing
        # rows at a page boundary. Datetimes bind as the same text Oxyde
        # stores, so they compare in time order.
        sql = (
            "SELECT id FROM inbox_entries WHERE recipient_user_id = ? "
            f"AND team_id IN ({', '.join('?' for _ in team_ids)}) "
        )
        params: list = [user_id, *team_ids]
        if since is None:
            sql += "AND archived_at IS NULL AND resolved_at IS NULL "
        else:
            at, row_id = since
            sql += "AND (updated_at > ? OR (updated_at = ? AND id > ?)) "
            params += [at, at, row_id]
        sql += "ORDER BY updated_at, id LIMIT ?"
        params.append(limit + 1)
        ids = [row["id"] for row in await execute_raw(sql, params)]
        if not ids:
            return []
        rows = {e.id: e for e in await OxydeInboxEntry.objects.filter(id__in=ids).all()}
        return [rows[i] for i in ids if i in rows]

    async def admin_team_ids(self, user_id: str, team_ids: set[str]) -> set[str]:
        """Which of `team_ids` the user is an OWNER or ADMIN of now: the
        teams where a gate or review entry may offer approve and reject
        (CHT-1607). One query for the whole page, mirroring
        TeamService.is_team_admin, which the ritual endpoints check."""
        if not team_ids:
            return set()
        from app.oxyde_models.team import OxydeTeamMember

        members = await OxydeTeamMember.objects.filter(
            user_id=user_id, team_id__in=sorted(team_ids),
        ).all()
        return {m.team_id for m in members if m.role in (TeamRole.OWNER, TeamRole.ADMIN)}

    async def unread_count(self, user_id: str, *, team_id: str | None = None) -> int:
        query = OxydeInboxEntry.objects.filter(
            recipient_user_id=user_id, read_at=None,
            archived_at=None,  # CHT-1316: archived entries don't count
            team_id__in=await self.current_team_ids(user_id),
        )
        if team_id:
            query = query.filter(team_id=team_id)
        return await query.count()

    async def get_by_id(self, entry_id: str) -> OxydeInboxEntry | None:
        return await OxydeInboxEntry.objects.get_or_none(id=entry_id)

    async def mark_read(self, entry: OxydeInboxEntry) -> OxydeInboxEntry:
        if entry.read_at is None:
            entry.read_at = entry.updated_at = datetime.now(timezone.utc)
            await entry.save(update_fields={"read_at", "updated_at"})
        return entry

    async def archive(self, entry: OxydeInboxEntry) -> OxydeInboxEntry:
        """Archive an entry (CHT-1316): it leaves the inbox list + unread
        count. Archiving implies handled, so also mark it read if it wasn't."""
        if entry.archived_at is None:
            now = datetime.now(timezone.utc)
            entry.archived_at = entry.updated_at = now
            fields = {"archived_at", "updated_at"}
            if entry.read_at is None:
                entry.read_at = now
                fields.add("read_at")
            await entry.save(update_fields=fields)
        return entry

    async def mark_all_read(self, user_id: str, *, team_id: str | None = None) -> int:
        query = OxydeInboxEntry.objects.filter(
            recipient_user_id=user_id, read_at=None,
            team_id__in=await self.current_team_ids(user_id),
        )
        if team_id:
            query = query.filter(team_id=team_id)
        now = datetime.now(timezone.utc)
        return await query.update(read_at=now, updated_at=now)
