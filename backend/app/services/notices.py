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
- **A question that is answered is settled** for everyone it was put to:
  ``Event.settles`` names the entries that no longer ask anything, and
  their notifications are withdrawn.
"""
from __future__ import annotations

import logging
from collections.abc import Sequence
from dataclasses import dataclass
from enum import Enum

from oxyde import IntegrityError

from app.db.transactions import atomic
from app.enums import InboxEntryKind, IssueType
from app.oxyde_models.inbox import OxydeInboxEntry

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
    InboxEntryKind.REVIEW_REQUESTED: Rule("every team admin", Wakes.NOW, Again.ASK_ANEW),
    InboxEntryKind.SPRINT_RITUAL: Rule("every team admin", Wakes.NOW, Again.SKIP),
    # The answer to what they asked.
    InboxEntryKind.GATE_REJECTED: Rule("whoever asked, an agent's owner, and whoever lost their claim by it", Wakes.YES),
    InboxEntryKind.REVIEW_APPROVED: Rule("whoever asked, and an agent's owner, when the approver left a note", Wakes.YES),
    # Someone turned to them.
    InboxEntryKind.MENTION: Rule("everyone the text @mentions, at most 25, never its author", Wakes.YES),
    InboxEntryKind.ASSIGNMENT: Rule("the new assignee, unless they took it themselves", Wakes.YES),
    # Something of theirs changed.
    InboxEntryKind.CHILDREN_CLOSED: Rule(
        "the parent's assignee, else its creator, and that agent's owner", Wakes.YES, Again.SKIP,
    ),
    InboxEntryKind.AGENT_STATUS: Rule(
        "whoever answers for the agent, connection or @handle", Wakes.IF_ASKED,
    ),
    InboxEntryKind.PUSH_DEVICE_ADDED: Rule("the person whose device it is said to be", Wakes.ALWAYS),
}


# --- telling -----------------------------------------------------------------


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
    #: Whom the entry shows as its sender.
    source_id: str | None = None
    #: Who caused it, when the entry does not show them: not woken by it.
    by_id: str | None = None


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


async def tell(event: Event, *, wake: bool = True) -> None:
    """Tell whoever should hear of ``event``. In the transaction that
    saves it; all of it or none (module docstring)."""
    from app.services.inbox_service import InboxService

    inbox = InboxService()
    async with atomic():
        for filters in await event.settles():
            await inbox.settle(filters)
        for notice in await event.notices():
            await _deliver(notice, inbox, wake=wake)


async def try_to_tell(event: Event, *, wake: bool = True) -> None:
    """``tell`` for what follows a commit: a failure is logged, and
    leaves none of it."""
    try:
        await tell(event, wake=wake)
    except Exception:
        logger.exception("Failed to tell anyone of %s", type(event).__name__)


async def _deliver(notice: Notice, inbox, *, wake: bool) -> None:
    told = []
    for user_id in dict.fromkeys(notice.to):
        entry = await _entry_for(user_id, notice, RULES[notice.kind].again)
        if entry is not None:
            told.append(entry)
            await inbox.announce(entry)
    if wake:
        await inbox.push(told, notice.by_id)


async def _entry_for(user_id: str, notice: Notice, again: Again) -> OxydeInboxEntry | None:
    """The entry that tells ``user_id``, or None when one already does."""
    if again is not Again.TELL:
        standing = await OxydeInboxEntry.objects.filter(
            recipient_user_id=user_id, kind=notice.kind, ritual_id=notice.ritual_id,
            issue_id=notice.issue_id, resolved_at=None,
        ).first()
        if standing is not None:
            return None
    fields = dict(
        recipient_user_id=user_id, kind=notice.kind, team_id=notice.team_id,
        project_id=notice.project_id, issue_id=notice.issue_id, document_id=notice.document_id,
        ritual_id=notice.ritual_id, source_user_id=notice.source_id, title=notice.title, body=notice.body,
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


# The kinds that ask a human to decide a ritual, and the answer to such a
# decision: what goes stale when the ritual or the gate goes away.
DECISIONS = (
    InboxEntryKind.GATE_PENDING, InboxEntryKind.REVIEW_REQUESTED, InboxEntryKind.GATE_REJECTED,
    InboxEntryKind.SPRINT_RITUAL,
)


@dataclass(frozen=True, kw_only=True)
class NothingToDecide(Event):
    """No ritual waits on ``issue_id`` now: it was canceled or moved, or
    its rituals were cleared by hand. Without this a synced device would
    keep an approve button whose call 404s (CHT-1607 review, finding 4)."""

    issue_id: str

    async def settles(self) -> Sequence[dict]:
        return [{"issue_id": self.issue_id, "kind__in": list(DECISIONS)}]


@dataclass(frozen=True, kw_only=True)
class Deleted(Event):
    """A ticket or a document is gone, and entries about it point at
    nothing."""

    issue_id: str | None = None
    document_id: str | None = None

    async def settles(self) -> Sequence[dict]:
        if self.issue_id is not None:
            return [{"issue_id": self.issue_id}]
        return [{"document_id": self.document_id}]


