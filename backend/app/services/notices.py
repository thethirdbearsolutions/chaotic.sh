"""Who hears about what, by what route, and whether it wakes them.

A service says once what happened, and this module does the rest::

    await tell(TicketAssigned(issue=issue, to=assignee_id, by=user))

**To add something people should hear about:** add its ``InboxEntryKind``
and its line in ``RULES``, write an ``Event`` that says who hears and in
what words, and ``tell`` it where it happens. The inbox, the live event,
the push and the email follow from the rule; no caller names them.

What holds for every notice:

- **Saved together, or not at all.** ``tell`` belongs in the transaction
  that saves what happened, and lets its errors out, so nobody gets a
  success for something the person it was for was not told (CHT-2427).
  What leaves the server (live event, push, email) waits for that commit
  and is best effort: the entry is already there for the next sync.
  ``try_to_tell`` is for what follows a commit and must not fail it.
- **Every notice is an inbox entry.** That is the record; the routes only
  announce it.
- **Nobody is woken by what they did themselves** (``push_sender``). A
  sender who knows that it can wait says so, ``tell(..., wake=False)``:
  the entry and the live event only.
- **Nobody is asked twice at once.** ``Again`` says what happens when the
  same thing happens while an earlier entry about it still stands.
- **An @handle that changed hands** is the one kind of news written
  elsewhere: ``InboxService.write_handle_notice`` keeps one standing entry
  per handle and rewrites it, for ``handle_changes``.
- **A question that is answered is settled** for everyone it was put to:
  ``Event.settles`` names the entries that no longer ask anything, and
  their notifications are withdrawn.
"""
from __future__ import annotations

import logging
import re
from collections import defaultdict
from collections.abc import Sequence
from dataclasses import dataclass, fields, replace
from datetime import datetime, timezone
from enum import Enum

from chaotic_mcp_tools.owners import name_of
from oxyde import IntegrityError

from app.db.transactions import atomic, on_commit
from app.enums import ActivityType, ApprovalMode, InboxEntryKind, IssueType, TeamRole
from app.oxyde_models.inbox import OxydeInboxEntry
from app.services.email_service import EmailService, fire_and_forget
from app.services.owner_review import Answers, who_answers

logger = logging.getLogger(__name__)


# --- the rules ---------------------------------------------------------------


class Wakes(Enum):
    """Whether a notice is pushed to its recipient's devices. People turn
    a kind on or off for themselves (``PushService.preferences``)."""

    NOW = "now"            # work is stopped until they answer: pushed as urgent
    YES = "yes"            # pushed
    IF_ASKED = "if asked"  # only to people who turned it on
    ALWAYS = "always"      # pushed, and cannot be turned off


class Again(Enum):
    """The same thing happens while an open entry about it (same person,
    kind, ritual and ticket) still stands."""

    TELL = "tell"        # a new entry: each one is its own news
    ASK_ANEW = "ask"     # the entry is brought up to date, and asks again if they had read or archived it
    SKIP = "skip"        # they have been told


@dataclass(frozen=True)
class Rule:
    who: str
    wakes: Wakes
    again: Again = Again.TELL
    email: bool = False


RULES: dict[InboxEntryKind, Rule] = {
    # Someone has to decide before work goes on.
    InboxEntryKind.GATE_PENDING: Rule("every team admin", Wakes.NOW, Again.ASK_ANEW, email=True),
    InboxEntryKind.REVIEW_REQUESTED: Rule(
        "every team admin; or, where the ritual lets them answer, whoever looks after the ticket's part, "
        "with the admins only when nobody there can or all are asleep", Wakes.NOW, Again.ASK_ANEW,
    ),
    InboxEntryKind.SPRINT_RITUAL: Rule("every team admin", Wakes.NOW, Again.SKIP),
    # The answer to what they asked.
    InboxEntryKind.GATE_REJECTED: Rule("whoever asked, an agent's owner, and whoever lost their claim by it", Wakes.YES),
    InboxEntryKind.REVIEW_APPROVED: Rule("whoever asked, and an agent's owner, when the approver left a note", Wakes.YES),
    # Someone turned to them.
    InboxEntryKind.MENTION: Rule("everyone the text @mentions, up to a limit, never its author", Wakes.YES),
    InboxEntryKind.ASSIGNMENT: Rule("the new assignee, unless they took it themselves", Wakes.YES),
    # Something of theirs changed.
    InboxEntryKind.CHILDREN_CLOSED: Rule(
        "the parent's assignee, else its creator, and that agent's owner", Wakes.YES, Again.SKIP,
    ),
    # Quiet by design (CHT-2455): someone who needs an answer now @mentions
    # them on the ticket.
    InboxEntryKind.PART_CHANGED: Rule(
        "whoever looks after a file that a change touches, unless it is their change", Wakes.IF_ASKED, Again.ASK_ANEW,
    ),
    InboxEntryKind.PART_REVIEW: Rule(
        "the same, when the change needs their review", Wakes.IF_ASKED, Again.ASK_ANEW,
    ),
    # (Of an @handle, InboxService.write_handle_notice keeps one open notice.)
    InboxEntryKind.AGENT_STATUS: Rule(
        "whoever answers for the agent, connection or @handle", Wakes.IF_ASKED,
    ),
    InboxEntryKind.PUSH_DEVICE_ADDED: Rule("the person whose device it is said to be", Wakes.ALWAYS),
}


# --- telling -----------------------------------------------------------------


@dataclass(frozen=True)
class Email:
    """What a kind whose rule has ``email`` also sends. The issue's history
    says so when one could not be delivered (CHT-1251)."""

    subject: str
    body: str
    issue_id: str


@dataclass(frozen=True, kw_only=True)
class Notice:
    """One piece of news for some people, before it is an entry each."""

    kind: InboxEntryKind
    to: Sequence[str]
    title: str
    body: str | None
    team_id: str
    project_id: str | None = None
    issue_id: str | None = None
    document_id: str | None = None
    ritual_id: str | None = None
    comment_id: str | None = None
    #: Whom the entry shows as its sender.
    source_id: str | None = None
    #: Who caused it, when the entry does not show them: not woken by it.
    by_id: str | None = None
    email: Email | None = None


@dataclass(frozen=True, kw_only=True)
class TeamEvent:
    """The live event every member's open page gets, whoever is told."""

    type: str
    data: dict
    team_id: str
    project_id: str


@dataclass(frozen=True, kw_only=True)
class Event:
    """Something that happened. A subclass says who hears, and what no
    longer asks anything of anybody."""

    async def notices(self) -> Sequence[Notice]:
        return ()

    async def settles(self) -> Sequence[dict]:
        """Filters for the open entries this answers, or leaves pointing
        at nothing."""
        return ()

    def live(self) -> TeamEvent | None:
        return None


class NotToldError(RuntimeError):
    """A notice could not be made, so what it is about was not saved."""


async def tell(event: Event, *, wake: bool = True) -> None:
    """Tell whoever should hear of ``event``. In the transaction that
    saves it; all of it or none (module docstring)."""
    from app.services.inbox_service import InboxService

    inbox = InboxService()
    try:
        async with atomic():
            for filters in await event.settles():
                await inbox.settle(filters)
            for notice in await event.notices():
                await _deliver(notice, inbox, wake=wake)
            if (live := event.live()) is not None:
                await on_commit(lambda: _broadcast(live))
    except ValueError as e:
        # The routes answer a service's ValueError with a 400 and its words,
        # and a keyed request keeps that answer. This is a fault of ours.
        raise NotToldError(f"Could not tell anyone of {type(event).__name__}") from e


async def try_to_tell(event: Event, *, wake: bool = True) -> None:
    """``tell`` for what follows a commit: a failure is logged, and
    leaves none of it."""
    try:
        await tell(event, wake=wake)
    except Exception:
        logger.exception("Failed to tell anyone of %s (%s)", type(event).__name__, _ids(event))


def _ids(event: Event) -> str:
    """What ``event`` is about, for the log: ids only, never a row, which
    may hold a password hash, or what somebody wrote."""
    about = {f.name: getattr(event, f.name) for f in fields(event)}
    ids = {
        name: v if name == "to" or name.endswith(("_id", "_ids")) else getattr(v, "id", None)
        for name, v in about.items()
    }
    return ", ".join(f"{name}={i}" for name, i in ids.items() if i is not None)


async def _broadcast(event: TeamEvent) -> None:
    from app.websocket import broadcast_attestation_event

    try:
        await broadcast_attestation_event(event.team_id, event.type, event.data, project_id=event.project_id)
    except Exception:
        logger.exception("Failed to broadcast %s %s", event.type, event.data)


async def _deliver(notice: Notice, inbox, *, wake: bool) -> None:
    rule = RULES[notice.kind]
    told = []
    for user_id in dict.fromkeys(notice.to):
        entry = await _entry_for(user_id, notice, rule.again)
        if entry is not None:
            told.append(entry)
            await inbox.announce(entry)
    if wake:
        await inbox.push(told, notice.by_id or notice.source_id)
        if rule.email and notice.email is not None:
            await _email(notice.email, [entry.recipient_user_id for entry in told])


async def _entry_for(user_id: str, notice: Notice, again: Again) -> OxydeInboxEntry | None:
    """The entry that tells ``user_id``, or None when one already does."""
    if again is not Again.TELL:
        standing = await OxydeInboxEntry.objects.filter(
            recipient_user_id=user_id, kind=notice.kind, ritual_id=notice.ritual_id,
            issue_id=notice.issue_id, resolved_at=None,
        ).first()
        # Settled, not read, is what ends one (CHT-1623): an admin who read
        # a gate entry without deciding it must not get a second.
        if standing is not None:
            return await _ask_anew(standing, notice) if again is Again.ASK_ANEW else None
    fields = dict(
        recipient_user_id=user_id, kind=notice.kind, team_id=notice.team_id,
        project_id=notice.project_id, issue_id=notice.issue_id, document_id=notice.document_id,
        ritual_id=notice.ritual_id, comment_id=notice.comment_id, source_user_id=notice.source_id, title=notice.title, body=notice.body,
    )
    if again is Again.TELL:
        return await OxydeInboxEntry.objects.create(**fields)
    try:
        # A savepoint, so a duplicate rolls back only itself.
        async with atomic():
            return await OxydeInboxEntry.objects.create(**fields)
    except IntegrityError as e:
        # A partial unique index keeps one (CHT-1928). Any other
        # constraint (a recipient deleted meanwhile) still raises.
        if "UNIQUE" not in str(e):
            raise
        return None


def _words(notice: Notice) -> dict:
    return {"source_user_id": notice.source_id, "title": notice.title, "body": notice.body}


def _new_words(entry: OxydeInboxEntry, notice: Notice) -> dict:
    return {name: value for name, value in _words(notice).items() if getattr(entry, name) != value}


#: Why the admins are asked beside a ticket's owners.
MAY_BE_ASLEEP = "can answer it, but may be asleep"


async def correct(
    waits: Sequence[Event], *, only: str | None = None, wake: bool = True, asleep_as_asked: bool = False,
) -> None:
    """These ``waits`` asked somebody to decide, and still wait, perhaps for
    others or under another name: whoever can't decide one now is not asked
    any more, and whoever wasn't asked is. Those who were are not told again:
    their entry takes the new words and stays read, or put away. A client
    sees those at its next sync or refetch. In the transaction that makes the
    change. The entries are read at once, however many wait: those of
    these tickets if they are few, else all of the rituals'.

    ``only``: where nobody has been asked at all, as of a review older than
    the inbox, nobody else is now. ``asleep_as_asked``: the change is no
    reason to look again whether a ticket's owner is asleep, so the admins
    are asked beside them only where the entries say so."""
    entries = defaultdict(list)
    tickets = {issue.id if (issue := getattr(wait, "issue", None)) else None for wait in waits}
    few = {"issue_id__in": list(tickets)} if None not in tickets and len(tickets) <= 100 else {}
    for chunk in in_chunks({wait.ritual.id for wait in waits}):
        for e in await OxydeInboxEntry.objects.filter(
            ritual_id__in=chunk, kind__in=[*ASKS, InboxEntryKind.SPRINT_RITUAL], resolved_at=None, **few,
        ).all():
            entries[e.kind, e.issue_id, e.ritual_id].append(e)
    for wait in waits:
        if asleep_as_asked and isinstance(wait, ReviewRequested) and wait.answers:
            asked = entries[InboxEntryKind.REVIEW_REQUESTED, wait.issue.id, wait.ritual.id]
            if {o.user_id for o in wait.answers.owners} <= {e.recipient_user_id for e in asked}:
                wait = replace(wait, admins_too=any((e.body or "").endswith(f"{MAY_BE_ASLEEP}._") for e in asked))
        for asks in await wait.notices():
            standing = entries[asks.kind, asks.issue_id, asks.ritual_id]
            if reworded := [e for e in standing if e.recipient_user_id in asks.to and _new_words(e, asks)]:
                await OxydeInboxEntry.objects.filter(id__in=[e.id for e in reworded]).update(
                    updated_at=datetime.now(timezone.utc), **_words(asks))
            if only and not standing:
                asks = replace(asks, to=[i for i in asks.to if i == only])
            if {e.recipient_user_id for e in standing} != set(asks.to):
                await tell(_AsksOthers(asks=asks, standing=standing), wake=wake)


async def _ask_anew(entry: OxydeInboxEntry, notice: Notice) -> OxydeInboxEntry | None:
    """Asked again while ``entry`` still covers it. It takes the new words
    (a review's note and attester) either way, so it shows what is being
    decided now. If its recipient had read or archived it, it asks again:
    unread, back in the inbox, and returned, to be announced as a new one
    is. One still unread already asks: None, and nothing is sent.

    Guarded on resolved_at: a decision that settled the entry since it was
    read wins, and nothing is reopened or sent (PR #608 re-review)."""
    fields = _new_words(entry, notice)
    asks_already = entry.read_at is None and entry.archived_at is None
    if not asks_already:
        fields.update(read_at=None, archived_at=None)
    if not fields:
        return None
    updated = await OxydeInboxEntry.objects.filter(id=entry.id, resolved_at=None).update(
        updated_at=datetime.now(timezone.utc), **fields,
    )
    if not updated or asks_already:
        return None
    return await OxydeInboxEntry.objects.get(id=entry.id)


async def _email(email: Email, user_ids: list[str]) -> None:
    from app.oxyde_models.user import OxydeUser

    for user in await OxydeUser.objects.filter(id__in=user_ids).all() if user_ids else ():
        if user.email:
            fire_and_forget(_send(email, user.email))


async def _send(email: Email, to: str) -> None:
    service = EmailService()
    if await service.send(to, email.subject, email.body) or not service.is_configured():
        return
    try:
        from app.oxyde_models.issue import OxydeIssueActivity

        await OxydeIssueActivity.objects.create(
            issue_id=email.issue_id, activity_type=ActivityType.EMAIL_DELIVERY_FAILED,
            field_name="gate_pending_email", new_value=f"Failed to deliver gate-pending email to {to}",
        )
    except Exception:
        logger.exception("Failed to write email-delivery-failed activity for issue=%s", email.issue_id)


@dataclass(frozen=True, kw_only=True)
class NoLongerAsked(Event):
    """What these entries asked for waits on nobody now."""

    entry_ids: Sequence[str]

    async def settles(self) -> Sequence[dict]:
        return [{"id__in": chunk} for chunk in in_chunks(self.entry_ids)]


@dataclass(frozen=True, kw_only=True)
class _AsksOthers(Event):
    """``asks`` stands, with the entries ``standing``, for whom it names now."""

    asks: Notice
    standing: Sequence[OxydeInboxEntry]

    async def settles(self) -> Sequence[dict]:
        gone = [e.id for e in self.standing if e.recipient_user_id not in self.asks.to]
        return [{"id__in": gone}] if gone else ()

    async def notices(self) -> Sequence[Notice]:
        asked = {e.recipient_user_id for e in self.standing}
        return [replace(self.asks, to=[i for i in self.asks.to if i not in asked], email=None)]


# --- tickets and documents ---------------------------------------------------


@dataclass(frozen=True, kw_only=True)
class TicketAssigned(Event):
    """``issue`` was given to ``to`` by ``by`` (None: nobody in particular)."""

    issue: object
    team_id: str
    to: str
    by: object | None

    async def notices(self) -> Sequence[Notice]:
        by_id = self.by.id if self.by else None
        if self.to == by_id:
            return ()
        return [Notice(
            kind=InboxEntryKind.ASSIGNMENT, to=[self.to],
            title=f"{self.by.name if self.by else 'Someone'} assigned you {self.issue.identifier}",
            body=self.issue.title,
            team_id=self.team_id, project_id=self.issue.project_id, issue_id=self.issue.id, source_id=by_id,
        )]


@dataclass(frozen=True, kw_only=True)
class Mentioned(Event):
    """``by`` wrote ``text`` on a ticket or document, which reached ``to``
    (``InboxService.resolve_mentions``)."""

    text: str
    to: Sequence[str]
    by: object
    team_id: str
    issue: object | None = None
    document: object | None = None
    #: The comment it is in; none for a description.
    comment_id: str | None = None

    async def notices(self) -> Sequence[Notice]:
        from app.services import inbox_service

        # One comment pasting a long `agent list` must not write hundreds
        # of entries, events and pushes (CHT-1731 review).
        to = [i for i in self.to if i != self.by.id][:inbox_service.MAX_MENTION_RECIPIENTS]
        if not to:
            return ()
        where = self.issue.identifier if self.issue is not None else self.document.title
        return [Notice(
            kind=InboxEntryKind.MENTION, to=to,
            title=f"{self.by.name} mentioned you in {where}", body=inbox_service.mention_body(self.text),
            team_id=self.team_id, project_id=(self.issue or self.document).project_id,
            issue_id=self.issue.id if self.issue is not None else None,
            document_id=self.document.id if self.document is not None else None,
            comment_id=self.comment_id, source_id=self.by.id,
        )]


@dataclass(frozen=True, kw_only=True)
class CalledToRoom(Event):
    """``by`` opened a room (``document``) and wants ``to`` in it
    (CHT-2628). To an inbox it is a mention in that document."""

    document: object
    to: Sequence[str]
    by: object

    async def notices(self) -> Sequence[Notice]:
        to = [i for i in self.to if i != self.by.id]
        if not to:
            return ()
        return [Notice(
            kind=InboxEntryKind.MENTION, to=to,
            title=f"{self.by.name} wants you in a room: {self.document.title}",
            body=f"Come in with `chaotic room join {self.document.id}`.",
            team_id=self.document.team_id, project_id=self.document.project_id, document_id=self.document.id,
            source_id=self.by.id,
        )]


@dataclass(frozen=True, kw_only=True)
class SubIssuesDone(Event):
    """``parent`` is open and has no open sub-issues left, and the change
    that did it (``how``) had nobody to ask "close it, or add more?"
    (CHT-1909). Whoever made the change is told too, since none of these
    paths asked them (a gate approver is the usual case); the push skips
    them."""

    parent: object
    team_id: str
    by_id: str | None
    how: str

    async def notices(self) -> Sequence[Notice]:
        parent = self.parent
        noun = "epic" if parent.issue_type == IssueType.EPIC else "issue"
        return [Notice(
            kind=InboxEntryKind.CHILDREN_CLOSED, to=await self._whose(),
            title=f"Nothing is left open under {parent.identifier}",
            body=(
                f"The last open sub-issue of {parent.identifier} ({parent.title}) {self.how}. "
                f"Close the {noun}, or add more."
            ),
            team_id=self.team_id, project_id=parent.project_id, issue_id=parent.id, source_id=self.by_id,
        )]

    async def _whose(self) -> list[str]:
        """The first of the parent's assignee and creator who yields
        anyone eligible: that person, and their owner when it is an
        agent, each only if they may still work in the project (active,
        still in the team: ``eligible_on_project_work``)."""
        from app.services.team_service import TeamService, eligible_on_project_work
        from app.services.user_service import UserService

        users, teams, parent = UserService(), TeamService(), self.parent

        async def eligible(user) -> bool:
            is_member = (
                user is not None and not user.is_agent
                and await teams.get_member(self.team_id, user.id) is not None
            )
            return eligible_on_project_work(user, self.team_id, parent.project_id, is_member=is_member)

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


@dataclass(frozen=True, kw_only=True)
class SubIssuesAnswered(Event):
    """``issue_id`` was closed, or has an open sub-issue again: nobody
    need decide about its sub-issues any more (CHT-1909)."""

    issue_id: str

    async def settles(self) -> Sequence[dict]:
        return [{"issue_id": self.issue_id, "kind": InboxEntryKind.CHILDREN_CLOSED}]


@dataclass(frozen=True, kw_only=True)
class TouchedFiles:
    """What a change touches of one owner's part."""

    owner_id: str
    files: Sequence[str]
    review: bool = False


@dataclass(frozen=True, kw_only=True)
class PartsChanged(Event):
    """A change for ``issue`` touches files that people look after
    (CHT-2455). One open line for each of them about the ticket. Telling
    them again brings it up to date; one they have read or archived comes
    back only for a file it did not name, or when a review is asked for.

    A line that needs their review takes the place of a quiet one, and
    stays asked for: the merge check that runs after the author does not
    know that they asked."""

    issue: object
    team_id: str
    by: object
    touched: Sequence[TouchedFiles]
    #: ``by`` asks for a review now; ``TouchedFiles.review`` may be a standing one.
    asks: bool = False

    #: Files a line names, in order; the rest are counted.
    NAMED = 100
    KINDS = (InboxEntryKind.PART_CHANGED, InboxEntryKind.PART_REVIEW)

    async def settles(self) -> Sequence[dict]:
        asked = [t.owner_id for t in self.touched if t.review]
        return [{
            "issue_id": self.issue.id, "kind": InboxEntryKind.PART_CHANGED, "recipient_user_id__in": asked,
        }] if asked else ()

    async def notices(self) -> Sequence[Notice]:
        from app.services.user_service import UserService

        standing = {e.recipient_user_id: e for e in await OxydeInboxEntry.objects.filter(
            issue_id=self.issue.id, kind__in=list(self.KINDS), resolved_at=None).all()}
        found = []
        for touched in self.touched:
            line = standing.get(touched.owner_id)
            review = touched.review or (line is not None and line.kind == InboxEntryKind.PART_REVIEW)
            body = self._files(touched.files)
            seen = line is not None and (line.read_at is not None or line.archived_at is not None)
            if seen and not self.asks and (line.kind == InboxEntryKind.PART_REVIEW) == review and not self._adds(body, line.body):
                continue
            # A line goes on naming whoever told them first: the author,
            # not the check that ran after.
            first = await UserService().get_by_id(line.source_user_id) if line and line.source_user_id else None
            by = first or self.by
            said = f"{by.name} changed files of yours in {self.issue.identifier}"
            found.append(Notice(
                kind=InboxEntryKind.PART_REVIEW if review else InboxEntryKind.PART_CHANGED, to=[touched.owner_id],
                title=f"Needs your review: {said}" if review else said, body=body,
                team_id=self.team_id, project_id=self.issue.project_id, issue_id=self.issue.id,
                source_id=by.id, by_id=self.by.id,
            ))
        return found

    @staticmethod
    def _adds(body: str, before: str | None) -> bool:
        """Whether ``body`` names, or counts, a file ``before`` did not.
        Of a cut list, a file that moved up into it is not news: as many
        names are new as the change has fewer files."""
        def read(text):
            *names, last = (text or "").split("\n")
            more = re.fullmatch(r"and (\d+) more", last)
            return {*names, *(() if more else (last,))}, int(more[1]) if more else 0

        (names, more), (names_before, more_before) = read(body), read(before)
        fewer = len(names_before) + more_before - len(names) - more
        new = len(names - names_before)
        return more > more_before or new > (max(fewer, 0) if more_before else 0)

    def _files(self, files: Sequence[str]) -> str:
        more = len(files) - self.NAMED
        return "\n".join([*files[:self.NAMED], *([f"and {more} more"] if more > 0 else [])])


@dataclass(frozen=True, kw_only=True)
class NothingToDecide(Event):
    """No ritual waits on these tickets now: they were canceled or moved,
    or their rituals were cleared by hand. Without this a synced device would
    keep an approve button whose call 404s (CHT-1607 review, finding 4).

    One query, not chunks: a move is held to 2,000 tickets, and its own
    transaction already binds lists that long."""

    issue_ids: Sequence[str]
    # What was sent back stays with whoever it was sent to.
    requests_only: bool = False

    async def settles(self) -> Sequence[dict]:
        kinds = ASKS if self.requests_only else DECISIONS
        return [{"issue_id__in": list(self.issue_ids), "kind__in": list(kinds)}]


@dataclass(frozen=True, kw_only=True)
class Deleted(Event):
    """A ticket or a document is gone, and entries about it point at
    nothing."""

    issue_id: str | None = None
    document_id: str | None = None

    async def settles(self) -> Sequence[dict]:
        # Never by a missing id: that would settle every entry without one.
        if self.issue_id:
            return [{"issue_id": self.issue_id}]
        return [{"document_id": self.document_id}] if self.document_id else ()


# --- rituals -----------------------------------------------------------------

# The kinds that ask a human to decide a ritual, and the answer to such a
# decision: what goes stale when the ritual or the gate goes away.
DECISIONS = (
    InboxEntryKind.GATE_PENDING, InboxEntryKind.REVIEW_REQUESTED, InboxEntryKind.GATE_REJECTED,
    InboxEntryKind.SPRINT_RITUAL,
)
# Those that are waiting for the decision.
ASKS = (InboxEntryKind.GATE_PENDING, InboxEntryKind.REVIEW_REQUESTED)


async def admins_of(team_id: str) -> list[str]:
    """Rituals ask no one in particular: any team admin may decide one
    (``TeamService.is_team_admin``), so all of them are asked."""
    from app.services.team_service import TeamService

    members = await TeamService().get_members(team_id)
    return [m.user_id for m in members if m.role in (TeamRole.OWNER, TeamRole.ADMIN)]


async def _the_admins(event) -> list[str]:
    return list(event.admins) if event.admins is not None else await admins_of(event.team_id)


@dataclass(frozen=True, kw_only=True)
class GateRequested(Event):
    """``by`` wants to claim or close ``issue``, and the GATE ``ritual``
    stands in the way. The requester, when an admin, gets the entry but is
    not woken."""

    ritual: object
    issue: object
    team_id: str
    by: object | None = None
    admins: Sequence[str] | None = None  # the team's, looked up here when not given

    async def notices(self) -> Sequence[Notice]:
        ritual, issue = self.ritual, self.issue
        return [Notice(
            kind=InboxEntryKind.GATE_PENDING, to=await _the_admins(self),
            title=f"Gate pending: {ritual.name} on {issue.identifier}", body=ritual.prompt,
            team_id=self.team_id, project_id=issue.project_id, issue_id=issue.id, ritual_id=ritual.id,
            by_id=self.by.id if self.by else None, email=self._email(),
        )]

    def _email(self) -> Email:
        from app.config import get_settings

        # The email's entire job is the clickthrough (PR #218 review
        # finding 1): /issue/<identifier> is the frontend's canonical
        # deep-link route (router.js's navigateToIssueByIdentifier).
        subject, body = EmailService().render_gate_pending(
            requested_by_name=self.by.name if self.by else "Someone",
            issue_identifier=self.issue.identifier,
            issue_title=self.issue.title,
            ritual_name=self.ritual.name,
            ritual_prompt=self.ritual.prompt,
            issue_url=f"{get_settings().app_base_url.rstrip('/')}/issue/{self.issue.identifier}",
        )
        return Email(subject, body, self.issue.id)


@dataclass(frozen=True, kw_only=True)
class ReviewRequested(Event):
    """An attestation of a REVIEW ``ritual`` on ``issue`` waits for an
    admin, or for whoever looks after the ticket's part where the ritual
    lets them answer (CHT-2456). When it does and nobody can, the admins
    are told why it came to them. The body is what was attested, not what the ritual asks: the
    admin already knows the ritual, and the note is what they are deciding
    on (CHT-2031). The attester, when an admin, is not woken."""

    ritual: object
    issue: object
    team_id: str
    attestation: object
    answers: Answers | None = None  # worked out here when not given
    admins: Sequence[str] | None = None  # as above
    admins_too: bool | None = None  # beside its owners; when not given, if they are all asleep

    async def notices(self) -> Sequence[Notice]:
        ritual, issue = self.ritual, self.issue
        to, body = [], (self.attestation.note or "").strip()
        if ritual.owner_review:
            answers = self.answers or await who_answers(issue, ritual, attested_by=self.attestation.attested_by)
            to, why = [o.user_id for o in answers.owners], answers.why_nobody
            if answers.owners and (answers.all_asleep if self.admins_too is None else self.admins_too):
                to = list(dict.fromkeys([*to, *await _the_admins(self)]))
                names = " and ".join(name_of(o.model_dump()) for o in answers.owners)
                why = f"{names} {MAY_BE_ASLEEP}"
            if why:
                body = f"{body}\n\n_Asked of the team admins because {why}._".strip()
        return [Notice(
            kind=InboxEntryKind.REVIEW_REQUESTED, to=to or await _the_admins(self),
            title=f"Review requested: {ritual.name} on {issue.identifier}",
            body=body or None,
            team_id=self.team_id, project_id=issue.project_id, issue_id=issue.id, ritual_id=ritual.id,
            source_id=self.attestation.attested_by,
        )]


@dataclass(frozen=True, kw_only=True)
class RitualAttested(ReviewRequested):
    """``ritual`` was attested on ``issue``: the team sees it live, and in
    REVIEW mode it waits for an admin."""

    async def notices(self) -> Sequence[Notice]:
        waits = self.ritual.approval_mode == ApprovalMode.REVIEW and not self.attestation.approved_at
        return await super().notices() if waits else ()

    def live(self) -> TeamEvent:
        return _on_ticket("ritual_attested", self.ritual, self.issue, self.team_id, attestation_id=self.attestation.id)


def _on_ticket(type: str, ritual, issue, team_id: str, **data) -> TeamEvent:
    return TeamEvent(
        type=type, team_id=team_id, project_id=issue.project_id,
        data={"ritual_id": ritual.id, "ritual_name": ritual.name, "issue_id": issue.id, **data},
    )


def _asked(ritual_id: str, issue_id: str) -> dict:
    """The open entries that ask for a decision on this ritual here."""
    return {"ritual_id": ritual_id, "issue_id": issue_id, "kind__in": list(ASKS)}


@dataclass(frozen=True, kw_only=True)
class GateCompleted(Event):
    """A person did what the GATE ``ritual_id`` asks: nobody else need."""

    ritual_id: str
    issue_id: str

    async def settles(self) -> Sequence[dict]:
        return [_asked(self.ritual_id, self.issue_id)]


@dataclass(frozen=True, kw_only=True)
class RitualApproved(Event):
    """A review of ``ritual`` was approved on ``issue``. A plain approval
    tells nobody; a note goes to whoever attested, and that agent's owner
    (CHT-2359)."""

    ritual: object
    issue: object
    team_id: str
    attestation: object

    async def settles(self) -> Sequence[dict]:
        return [_asked(self.ritual.id, self.issue.id)]

    async def notices(self) -> Sequence[Notice]:
        return await _approval_note(
            self.ritual, self.attestation, f"on {self.issue.identifier}", team_id=self.team_id, issue=self.issue,
        )

    def live(self) -> TeamEvent:
        return _on_ticket("ritual_approved", self.ritual, self.issue, self.team_id, attestation_id=self.attestation.id)


@dataclass(frozen=True, kw_only=True)
class SprintRitualApproved(Event):
    """The same for a sprint's ritual. What waited on it is settled by
    ``SprintRitualsDecided``."""

    ritual: object
    attestation: object

    async def notices(self) -> Sequence[Notice]:
        from app.oxyde_models.project import OxydeProject
        from app.oxyde_models.sprint import OxydeSprint

        sprint = await OxydeSprint.objects.get_or_none(id=self.attestation.sprint_id)
        project = await OxydeProject.objects.get_or_none(id=self.ritual.project_id)
        if sprint is None or project is None:
            return ()
        return await _approval_note(self.ritual, self.attestation, f"for {sprint.name}", team_id=project.team_id)


async def _approval_note(ritual, attestation, where: str, *, team_id: str, issue=None) -> Sequence[Notice]:
    if not attestation.approval_note:
        return ()
    return await _answer(
        InboxEntryKind.REVIEW_APPROVED, "approved", "review", f"{ritual.name} {where}",
        ritual=ritual, issue=issue, team_id=team_id, asked_by_id=attestation.attested_by,
        decided_by_id=attestation.approved_by, note=attestation.approval_note,
    )


@dataclass(frozen=True, kw_only=True)
class RitualRejected(Event):
    """A gate request or review attestation was sent back, with a reason
    (CHT-1606). ``undone`` is the claim the reject undid, if any
    (CHT-1379): the entry says so, and whoever held the ticket is told
    when that was not them.

    A review's attestation is gone, so nothing is left to review. A gate is
    still pending and any admin can still complete it: only the rejecter's
    own entry is settled (PR #353 review finding 4). Unless only an answer
    waited there, from when it was a review, and nobody's request
    (``nothing_waits``)."""

    ritual: object
    issue: object
    team_id: str
    rejection: object
    undone: object | None = None
    nothing_waits: bool = False

    async def settles(self) -> Sequence[dict]:
        asked = _asked(self.ritual.id, self.issue.id)
        if self.ritual.approval_mode != ApprovalMode.REVIEW and not self.nothing_waits:
            asked["recipient_user_id"] = self.rejection.rejected_by_id
        return [asked]

    async def notices(self) -> Sequence[Notice]:
        rejection, undone = self.rejection, self.undone
        about = f"{self.ritual.name} on {self.issue.identifier}"
        if undone is not None:
            about += (
                f" ({self.issue.identifier} is {'' if undone.issue.assignee_id else 'unassigned and '}back in "
                f"{undone.issue.status.value})"
            )
        said = dict(
            ritual=self.ritual, issue=self.issue, team_id=self.team_id,
            decided_by_id=rejection.rejected_by_id, note=rejection.note,
        )
        what = "review" if self.ritual.approval_mode == ApprovalMode.REVIEW else "gate request"
        notices = await _answer(
            InboxEntryKind.GATE_REJECTED, "rejected", what, about, asked_by_id=rejection.attested_by_id, **said,
        )
        if undone is not None and undone.holder_id != rejection.attested_by_id:
            notices += await _answer(
                InboxEntryKind.GATE_REJECTED, "undid", "claim", about, asked_by_id=undone.holder_id, **said,
            )
        return notices

    def live(self) -> TeamEvent:
        return _on_ticket("ritual_rejected", self.ritual, self.issue, self.team_id, rejection_id=self.rejection.id)


async def _answer(
    kind: InboxEntryKind, verb: str, what: str, about: str, *, ritual, issue, team_id: str,
    asked_by_id: str | None, decided_by_id: str | None, note: str,
) -> list[Notice]:
    """What a human decided, and why, for whoever asked and, for an agent,
    its owner; never for whoever decided it."""
    from app.services.user_service import UserService

    users = UserService()
    asker = await users.get_by_id(asked_by_id) if asked_by_id else None
    if asker is None:
        return []  # nobody, or deleted since
    decider = await users.get_by_id(decided_by_id) if decided_by_id else None
    owner_id = asker.parent_user_id if asker.is_agent else None
    return [
        Notice(
            kind=kind, to=[user_id],
            title=f"{decider.name if decider else 'Someone'} {verb} {whose} {what}: {about}", body=note,
            team_id=team_id, project_id=(issue or ritual).project_id, issue_id=issue.id if issue is not None else None,
            ritual_id=ritual.id, source_id=decided_by_id,
        )
        for user_id, whose in ((asker.id, "your"), (owner_id, f"{asker.name}'s"))
        if user_id and user_id != decided_by_id
    ]


@dataclass(frozen=True, kw_only=True)
class RejectionAnswered(Event):
    """``by_ids`` attested or asked again, or a human completed the gate
    anyway. The owner's copy stays, as a record of what happened."""

    ritual_id: str
    issue_id: str
    by_ids: Sequence[str]

    async def settles(self) -> Sequence[dict]:
        return [{
            "ritual_id": self.ritual_id, "issue_id": self.issue_id, "kind": InboxEntryKind.GATE_REJECTED,
            "recipient_user_id__in": list(self.by_ids),
        }] if self.by_ids else ()


@dataclass(frozen=True, kw_only=True)
class RitualGone(Event):
    """``ritual_id`` was deleted or deactivated: nothing waits on it."""

    ritual_id: str

    async def settles(self) -> Sequence[dict]:
        return [{"ritual_id": self.ritual_id, "kind__in": list(DECISIONS)}]


# Ids per IN (...) list: well under SQLite's bound-variable limit.
CHUNK = 500


def in_chunks(ids) -> list[list[str]]:
    ordered = sorted(ids)
    return [ordered[start:start + CHUNK] for start in range(0, len(ordered), CHUNK)]


@dataclass(frozen=True, kw_only=True)
class SprintWaitsOn(Event):
    """``sprint`` is in limbo and an admin has to decide ``ritual``
    (CHT-2032): a GATE to sign off, or a REVIEW ``attestation`` to approve.

    One open entry per admin and ritual: a project has at most one sprint
    in limbo, and leaving it settles them (``SprintRitualsDecided``)."""

    ritual: object
    sprint: object
    team_id: str
    attestation: object | None = None

    async def notices(self) -> Sequence[Notice]:
        ritual, attestation = self.ritual, self.attestation
        attester_id = attestation.attested_by if attestation is not None else None
        asks = "Sign-off needed" if attestation is None else "Review requested"
        return [Notice(
            kind=InboxEntryKind.SPRINT_RITUAL, to=await admins_of(self.team_id),
            title=f"{asks}: {ritual.name} for {self.sprint.name}",
            body=ritual.prompt if attestation is None else (attestation.note or "").strip() or None,
            team_id=self.team_id, project_id=self.sprint.project_id, ritual_id=ritual.id,
            source_id=attester_id,
        )]


@dataclass(frozen=True, kw_only=True)
class SprintRitualsDecided(Event):
    """One sprint ritual of a project was approved or signed off, or all
    of them: the sprint left limbo."""

    project_id: str
    ritual_id: str | None = None

    async def settles(self) -> Sequence[dict]:
        filters = {"project_id": self.project_id, "kind": InboxEntryKind.SPRINT_RITUAL}
        return [filters if self.ritual_id is None else {**filters, "ritual_id": self.ritual_id}]


@dataclass(frozen=True, kw_only=True)
class ProjectDeleted(Event):
    """The issues and documents of a project go with it by the database's
    cascade, without passing ``IssueService.delete``, and entries hold no
    foreign key, so theirs would stay open with buttons that 404
    (CHT-1626). Tell it before the rows go."""

    project_id: str

    async def settles(self) -> Sequence[dict]:
        from app.oxyde_models.document import OxydeDocument
        from app.oxyde_models.issue import OxydeIssue

        found: list[dict] = []
        for model, column in ((OxydeIssue, "issue_id"), (OxydeDocument, "document_id")):
            rows = await model.objects.filter(project_id=self.project_id).values("id").all()
            found += [{f"{column}__in": chunk} for chunk in in_chunks(row["id"] for row in rows)]
        # What a sprint's rituals ask and answer names the project, not an
        # issue (CHT-2032, CHT-2359).
        return [*found, *(
            {"project_id": self.project_id, "issue_id": None, "kind": kind}
            for kind in (InboxEntryKind.SPRINT_RITUAL, InboxEntryKind.REVIEW_APPROVED)
        )]


# --- agents, connections and devices -----------------------------------------


@dataclass(frozen=True, kw_only=True)
class AgentSwitched(Event):
    """``by`` deactivated or reactivated ``agent`` (CHT-1494). Its creator
    hears who, so a bot that starts failing auth has an explanation;
    unless they did it themselves, or have left the agent's team, on whose
    channel the news is (CHT-1508)."""

    agent: object
    by: object
    on: bool

    async def notices(self) -> Sequence[Notice]:
        from app.services.team_service import TeamService

        agent, creator_id = self.agent, self.agent.parent_user_id
        if not creator_id or creator_id == self.by.id:
            return ()
        if await TeamService().get_member(agent.agent_team_id, creator_id) is None:
            return ()
        body = (
            "It can sign in again once it has a key; its old keys stay "
            "revoked. Mint one with `chaotic agent keys create`."
        ) if self.on else (
            "Its API keys were revoked and it can no longer sign in. "
            "Its authored work is kept. It can be reactivated with "
            "`chaotic agent reactivate`."
        )
        return [Notice(
            kind=InboxEntryKind.AGENT_STATUS, to=[creator_id],
            title=f"{self.by.name} {'reactivated' if self.on else 'deactivated'} your agent {agent.name}", body=body,
            team_id=agent.agent_team_id, project_id=agent.agent_project_id, source_id=self.by.id,
        )]


@dataclass(frozen=True, kw_only=True)
class AgentsReleased(Event):
    """A member's departure took keys, a connection or ownership from
    agents of the team (CHT-1510). The admins hear of each, other than
    whoever did it, so someone mints a new key; and so does the creator of
    one, a plain member whose bot has just stopped.

    ``released`` is (agent, keys revoked, whether ``new_owner`` got it).
    ``what`` replaces "left the team" when a demotion (CHT-2352) or a
    deleted account (CHT-2353, no ``by``) ended them."""

    team_id: str
    released: Sequence[tuple[object, int, bool]]
    removed: object | None
    by: object | None
    new_owner: object | None
    what: str | None = None

    async def notices(self) -> Sequence[Notice]:
        from app.oxyde_models.team import OxydeTeamMember

        members = await OxydeTeamMember.objects.filter(team_id=self.team_id).all()
        by_id = self.by.id if self.by else None
        admin_ids = [m.user_id for m in members if m.role in (TeamRole.OWNER, TeamRole.ADMIN) and m.user_id != by_id]
        who = self.removed.name if self.removed else "A member"
        left = self.removed is not None and self.removed.id == by_id
        verb = self.what or ("left the team" if left else "was removed from the team")
        notices = []
        for agent, revoked, reassigned in self.released:
            to = list(admin_ids)
            creator_id = agent.parent_user_id if agent.parent_inherited_at is None else None
            if creator_id != by_id and creator_id in {m.user_id for m in members}:
                to.append(creator_id)
            new_owner = self.new_owner if reassigned else None
            notices += [
                Notice(
                    kind=InboxEntryKind.AGENT_STATUS, to=[user_id],
                    title=f"{who} {verb}: agent {agent.name} needs attention",
                    body=_released(revoked, new_owner, to_them=new_owner is not None and new_owner.id == user_id),
                    team_id=agent.agent_team_id, project_id=agent.agent_project_id, source_id=by_id,
                )
                for user_id in dict.fromkeys(to)
            ]
        return notices


def _released(revoked: int, new_owner, *, to_them: bool) -> str:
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
        # Inherited, so only while an owner or admin (CHT-2200).
        parts.append(
            "You now own the agent, for as long as you are an owner or admin of this team." if to_them
            else f"{new_owner.name} now owns the agent, for as long as they are an owner or admin of this team."
        )
    if revoked or new_owner is not None:
        parts.append("Mint a replacement key with `chaotic agent keys create` if it is still in use.")
    return " ".join(parts)


async def _first_team_of(user_id: str) -> str | None:
    """Where to put news about a person's own account: an entry needs a
    team. A person in none has no inbox."""
    from app.services.inbox_service import InboxService

    return next(iter(await InboxService().current_team_ids(user_id)), None)


@dataclass(frozen=True, kw_only=True)
class ConnectionCutOff(Event):
    """A refresh token of holder ``session`` was used a second time and the
    connection was revoked (CHT-1516, design §2.4). The human who answers
    for it hears why the app stopped: it misbehaved, or someone else has a
    copy of the token."""

    session: object

    async def notices(self) -> Sequence[Notice]:
        from app.enums import HolderVia
        from app.oxyde_models.user import OxydeUser

        session, team_id = self.session, self.session.team_id
        if session.via == HolderVia.APP:
            # A built-in app signed in as the person (CHT-1602): no team.
            title = "An app signed in as you was signed out"
            team_id = await _first_team_of(session.holder_user_id)
            if team_id is None:
                return ()
        else:
            principal = await OxydeUser.objects.get_or_none(id=session.principal_user_id)
            title = f"A connection acting as {principal.name if principal else 'an agent'} was revoked"
        return [Notice(
            kind=InboxEntryKind.AGENT_STATUS, to=[session.holder_user_id], title=title, team_id=team_id,
            body=(
                "One of its refresh tokens was used twice, which happens when a token "
                "has been copied. Every token of the connection was revoked. If you still "
                "use the app, reconnect it; if you don't recognise this, check who has access."
            ),
        )]


@dataclass(frozen=True, kw_only=True)
class PushDeviceRegistered(Event):
    """``device`` was registered for ``user_id``'s notifications, or an
    existing one now has another endpoint (CHT-1604). Whoever holds any of
    their credentials can do that, so they are always told, on all their
    devices. ``using`` names the credential."""

    user_id: str
    device: object
    created: bool
    using: str

    async def notices(self) -> Sequence[Notice]:
        from urllib.parse import urlsplit

        team_id = await _first_team_of(self.user_id)
        if team_id is None:
            return ()
        name = self.device.label or self.device.platform or "a device"
        host = urlsplit(self.device.endpoint).hostname or "an unknown host"
        return [Notice(
            kind=InboxEntryKind.PUSH_DEVICE_ADDED, to=[self.user_id], team_id=team_id, source_id=self.user_id,
            # Quoted: the label is the registrant's own text.
            title=f'New device for push notifications: "{name}"' if self.created else (
                f'Push notifications for "{name}" now go to a new address'
            ),
            body=(
                f"Registered with {self.using}; notifications are delivered through {host}. "
                "If this wasn't you, remove the device under Settings > Push Devices, "
                "and revoke the API key or session it was registered with."
            ),
        )]
