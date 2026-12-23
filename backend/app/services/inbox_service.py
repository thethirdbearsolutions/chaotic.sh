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
from collections.abc import Iterable, Sequence
from datetime import datetime, timedelta, timezone
from typing import TYPE_CHECKING

from oxyde import IntegrityError, execute_raw

from app.auth.authorize import authorize
from app.db.transactions import atomic, on_commit, on_commit_collect
from app.enums import InboxEntryKind, TeamRole
from app.oxyde_models.document import OxydeDocument
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.issue import OxydeIssue, OxydeIssueComment
from app.services.claim_review import INBOX_RANK
from app.services.mention_handles import MentionDirectory, legacy_first_word_handle, normalize_token
from app.services import notices
from app.services.team_service import TeamService
from app.utils.markdown import strip_code_spans

if TYPE_CHECKING:
    from app.oxyde_models.document import OxydeDocument
    from app.oxyde_models.issue import OxydeIssue, OxydeIssueComment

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


def only_mentions(texts: Iterable[str | None]) -> str:
    """One short text that @mentions whoever any of ``texts`` does."""
    return " ".join(f"@{token}" for token in dict.fromkeys(t for text in texts for t in _mention_tokens(text)))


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


#: What a mention's entry says once its comment is deleted, or the
#: description it was in is emptied, or is no longer the recipient's to read.
COMMENT_GONE = "This comment is no longer available."
DESCRIPTION_GONE = "This description is no longer available."


def _ahead_of(body: str | None, description: str | None) -> str | None:
    """The part of ``description`` ahead of the text that ``body`` carries
    (``from_first_added_mention``), or None when that text is not in it."""
    text = description or ""
    if body in (mention_body(text), text[:280]):  # 280: before CHT-2300
        return ""
    for said in (body, (body or "").removesuffix("…")):
        at = text.rfind(said) if said else -1
        rest = text[at:].strip("\n")
        if at < 0 or text[:at].rstrip(" \t")[-1:] not in ("", "\n"):
            continue  # not there, or not from the start of a line
        if body in (mention_body(text[at:]), mention_body(rest), rest[:280]):
            return text[:at]
    return None


def mention_body(content: str | None) -> str:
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

    async def announce(self, entry, event_type: str = "created") -> None:
        """Tell the recipient's sockets, once the entry is committed: a
        client that refetches on the event must find it (a writer can run
        inside a transaction, as the ritual mode change's carry does)."""
        from app.schemas.inbox import InboxEntryEvent

        payload = InboxEntryEvent.model_validate(entry).model_dump(mode="json")
        team_id, recipient_user_id = entry.team_id, entry.recipient_user_id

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
        transaction, however many entries and however many ``settle``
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

    async def push(self, entries: list, actor_id: str | None = None) -> None:
        """Push the new entries to their recipients' devices (CHT-1605),
        except to whoever caused them. Never raises."""
        from app.services.push_sender import push_created

        await push_created(entries, actor_id=actor_id)

    async def has_unresolved_children_closed(self, issue_id: str) -> bool:
        return await OxydeInboxEntry.objects.filter(
            issue_id=issue_id, kind=InboxEntryKind.CHILDREN_CLOSED.name, resolved_at=None,
        ).exists()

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
                await self.announce(entry)
                await self.push([entry], source_user_id)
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
        await self.announce(existing, "updated")
        if not quiet:
            await self.push([existing], source_user_id)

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
        await self.announce(settled, "updated")
        if unread:
            await self.push([settled], source_user_id)
        return True

    async def resolve_handle_notices(self, entry_ids: list[str]) -> int:
        """Settle these @handle notices (CHT-1778): the handle they are
        about reaches its principal again, or the principal left, or was
        renamed, or the recipient left the team."""
        if not entry_ids:
            return 0
        return await self.settle({"id__in": entry_ids})

    async def reword_mentions(self, comment, text: str | None) -> None:
        """A comment on a ticket or a document is being edited to ``text``,
        or deleted (None). A mention's entry carries the comment: it now
        says what the comment says, so that what was taken back is not
        kept in other people's inboxes (CHT-2386). Nobody is told again,
        and someone who cannot read the comment any more (the ticket moved,
        they left) does not get the new text. Call it first in the
        transaction that changes the comment."""
        # As it is now: another edit may have landed since it was read.
        comment = await type(comment).objects.get_or_none(id=comment.id)
        if comment is None:
            return
        entries = await OxydeInboxEntry.objects.filter(comment_id=comment.id).all()
        if not entries:
            entries = await self._unlinked_mentions(comment)
        if not entries:
            return
        # Where it is now, not where the entry says: that stays behind when
        # a document moves.
        if hasattr(comment, "issue_id"):
            about = await OxydeIssue.objects.get(id=comment.issue_id)
        else:
            about = await OxydeDocument.objects.get(id=comment.document_id)
        await self._reword([(entry, text) for entry in entries], about.project_id, gone=COMMENT_GONE)

    async def reword_description(self, issue: OxydeIssue, before: str | None) -> None:
        """``issue``'s description was ``before`` and has changed: the same
        for the entries of the people it mentions (CHT-2502). Call it in
        the transaction that saves the edit, ahead of telling whoever it
        mentions now.

        An entry names no description, so it is found by its text: every
        edit keeps the two in step. One that an edit before CHT-2502 left
        behind is not found (CHT-2498)."""
        now_says: dict[str, str | None] = {}  # the many of one edit say the same
        said = []
        for entry in await OxydeInboxEntry.objects.filter(
            kind=InboxEntryKind.MENTION, issue_id=issue.id, comment_id=None,
        ).all():
            if not entry.body:
                continue
            if entry.body not in now_says:
                now_says[entry.body] = self._description_for(entry.body, before, issue.description)
            text = now_says[entry.body]
            if text is not None and not await self._is_an_old_comments(entry):
                said.append((entry, text or None))
        await self._reword(said, issue.project_id, gone=DESCRIPTION_GONE)

    @staticmethod
    def _description_for(body: str, before: str | None, now: str | None) -> str | None:
        """What an entry that said ``body`` says of the description ``now``
        ("" once it is empty), or None when ``body`` is not from ``before``."""
        ahead = "" if body == DESCRIPTION_GONE else _ahead_of(body, before)
        if ahead is None:
            return None
        now = now or ""
        # Whole if it was and still fits, so that it holds the mention. Else
        # from the first mention that the part ahead of it did not have.
        if not ahead.strip() and len(now) <= MENTION_BODY_LIMIT:
            return now
        return from_first_added_mention(now, ahead)

    async def _is_an_old_comments(self, entry: OxydeInboxEntry) -> bool:
        """Whether ``entry`` is a comment's, from before 0074 linked them."""
        comments = await OxydeIssueComment.objects.filter(
            issue_id=entry.issue_id, author_id=entry.source_user_id,
            created_at__gt=entry.created_at - timedelta(seconds=2), created_at__lte=entry.created_at,
        ).all()
        same = [c.id for c in comments if entry.body in (mention_body(c.content), (c.content or "")[:280])]
        # One that an entry names is linked, so this one is not its.
        return bool(same) and not await OxydeInboxEntry.objects.filter(comment_id__in=same).exists()

    async def _reword(
        self, said: list[tuple[OxydeInboxEntry, str | None]], project_id: str | None, *, gone: str,
    ) -> None:
        """Give each entry the text beside it, or ``gone`` for one without a
        text and for a recipient who cannot read about ``project_id``."""
        if not said:
            return
        directory = None
        if any(text is not None for _, text in said):
            directory = await MentionDirectory.for_team(said[0][0].team_id)
        for entry, text in said:
            readable = text is not None and directory.can_reach(entry.recipient_user_id, project_id)
            body = mention_body(text) if readable else gone
            if body == entry.body:
                continue
            entry.body, entry.updated_at = body, datetime.now(timezone.utc)
            await entry.save(update_fields={"body", "updated_at"})
            await self.announce(entry, "updated")

    async def _unlinked_mentions(self, comment) -> list[OxydeInboxEntry]:
        """The entries from before 0074 of the people ``comment`` mentions:
        those written in the same moment, just after it, with its text,
        whole or cut short (at 280 characters before CHT-2300). One whose
        comment was edited before CHT-2386 is not found."""
        about = "issue_id" if hasattr(comment, "issue_id") else "document_id"
        entries = await OxydeInboxEntry.objects.filter(
            kind=InboxEntryKind.MENTION, comment_id=None, source_user_id=comment.author_id,
            **{about: getattr(comment, about)},
            created_at__gte=comment.created_at, created_at__lt=comment.created_at + timedelta(seconds=2),
        ).all()
        said = comment.content or ""
        return [e for e in entries if e.body and e.body in (said, said[:280], mention_body(said))]

    async def resolve_mentions(
        self, *, content: str, team_id: str, author, project_id: str | None,
        before: Sequence[str | None] = (), what: str = "comment",
        directory: MentionDirectory | None = None,
    ) -> tuple[list[str], list[str]]:
        """Who the @handles in `content` reach, and the author's warnings.
        Reads only: an issue comment records the result with itself
        (CHT-2247) before the entries are written.

        Every principal reached, uncapped, and the author too when they
        mention themselves: that is who the comment is addressed to, which
        `await --for-me` goes by (a note to self is not a broadcast). Who
        is *notified* is narrower: notices.Mentioned skips the author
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

        With `directory`, read by a caller about to open a transaction,
        this queries nothing.
        """
        # In order of appearance, so the cap below keeps the first ones;
        # "@ada" and "@Ada." are one token.
        said = set(_mention_tokens(before[0])) if before else set()
        tokens = [t for t in _mention_tokens(content) if t not in said]
        if not tokens:
            return [], []

        if directory is None:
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

    async def settle(self, filters: dict) -> int:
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
        """Step one of settle: read_at on the unread rows, nothing else."""
        return await OxydeInboxEntry.objects.filter(
            **filters, resolved_at=None, read_at=None,
        ).update(read_at=datetime.now(timezone.utc))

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
                f"(archived_at IS NULL OR kind IN ({', '.join('?' for _ in notices.DECISIONS)}))"
            )
            params += [k.name for k in notices.DECISIONS]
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
            # raw: counts by INBOX_RANK, an expression over another table
            ahead = await execute_raw(
                f"SELECT COUNT(*) AS n FROM inbox_entries WHERE {' AND '.join(where)} AND {INBOX_RANK} = 1", params,
            )
            if ahead[0]["n"]:
                limit = max(limit, ahead[0]["n"] + 1)
        # raw: orders by INBOX_RANK, an expression over another table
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
        # raw: the cursor compares two columns at once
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

    async def put_away(self, entry: OxydeInboxEntry) -> OxydeInboxEntry:
        """Archive an entry of whoever asks, once their credential's policy
        allows it, and take it off their other screens."""
        from app.websocket import broadcast_inbox_event

        await authorize("inbox.update")
        entry = await self.archive(entry)
        try:
            await broadcast_inbox_event(entry.team_id, "archived", {
                "id": entry.id, "recipient_user_id": entry.recipient_user_id,
            }, recipient_user_id=entry.recipient_user_id)
        except Exception:
            logger.warning("Failed to broadcast inbox archived for user=%s", entry.recipient_user_id, exc_info=True)
        return entry

    async def archive(self, entry: OxydeInboxEntry) -> OxydeInboxEntry:
        """Save an entry as archived, asking nothing and telling nobody:
        `put_away` does (CHT-1316). It leaves the inbox list + unread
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
