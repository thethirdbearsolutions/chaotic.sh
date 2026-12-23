"""Saying so when a rename or a team join moves an @handle (CHT-1778).

A rename needs no one's say, and joining a team takes only an
invitation, yet either can change who a handle names: a person renamed
"Claude MCP" shares ``@claude-mcp`` with the agent of that name, so the
agent's advertised handle falls back to another candidate, and the
person may find their own first word is an agent's (CHT-1740). Safe,
since an ambiguous token reaches nobody, but silent until this.

``HandleWatch`` snapshots the advertised handles of the teams a write
touches, before it, and compares them with the same teams after it. It
asks the ``MentionDirectory`` both times and never applies the rules
itself. The routes take SQLite's writer lock first and run the snapshot,
the write and ``finish`` in that one transaction, so no other write
lands between the two snapshots and is blamed on this one. The lock is
held for a few queries per team the renamed principal is in (two
snapshots and the team's open notices), so a person in many teams holds
it longer; every other writer waits on SQLite's busy timeout meanwhile.

What it reports:

- **Lost handles.** Each principal other than the one renamed or joining
  (agent or person) whose old advertised handle no longer reaches it.
  Whoever made the change gets a warning in the response. The principal
  gets an inbox entry, and so does an agent's owner, unless they made
  the change themselves.
- **Taken words** (renames only, CHT-1989). A token another principal
  answered to without showing it as its handle, which the rename took:
  an owner renamed "Piper" takes ``@piper`` from their agent "Piper
  Bot", which keeps ``@piper-bot``. Warned and noticed as a lost handle.
- **The renamed or joining principal's own handle**, when it is not its
  most readable candidate: the warning says who that candidate reaches
  instead. The principal and an agent's owner get an entry too, unless
  they made the change; a newcomer always does, since a join's response
  carries no warnings. A newcomer who took someone's handle without
  losing their own is told so in an entry of their own.

Every notice is an ``AGENT_STATUS`` entry with ``handle_user_id`` (whose
handle) and ``handle_was`` (the handle it is about). A recipient has at
most one open notice per principal and team, and it is never left
wrong: every watched change recomputes each open notice in the team from
the directory as it now stands. It is settled once ``handle_was``
reaches its principal again, when a rename changes the principal's own
handles (the old handle went with its old name), when it is deactivated,
deleted or removed, or when the recipient left the team; otherwise it is
rewritten to say the handle that reaches the principal now
(``InboxService.write_handle_notice``). Deactivating or deleting an
agent, removing a member and deleting an account settle the team's
notices too (``sweep_team``).

Not watched, so they move handles silently (docs/agents.md lists them):
creating, reactivating or registering an agent, and a session identity
going idle or active.

Names collide here by construction, so the text names the renamed
principal by its previous name too ("Bob (now named Claude MCP)") and
adds the handle to any name two principals share.
"""
from __future__ import annotations

import logging
from dataclasses import dataclass, field

from oxyde import execute_raw

from app.services.mention_handles import MentionDirectory, team_agents_ever, team_principals

logger = logging.getLogger(__name__)


async def take_writer_lock() -> None:
    """SQLite's writer lock, as the first statement of the transaction a
    watched write runs in: a concurrent rename waits rather than landing
    between our snapshots. ``atomic()`` itself takes it since CHT-1411;
    this says at the call that the reads below depend on it."""
    await execute_raw("UPDATE inbox_entries SET title = title WHERE 0")


@dataclass(frozen=True)
class _Snapshot:
    directory: MentionDirectory
    users: dict  # user id -> user row


async def _snapshot(team_id: str) -> _Snapshot:
    users, idle = await team_principals(team_id)
    directory = MentionDirectory(users, idle, await team_agents_ever(team_id))
    return _Snapshot(directory, {u.id: u for u in users if u is not None})


def _join(names: list[str]) -> str:
    if len(names) <= 2:
        return " and ".join(names)
    return ", ".join(names[:-1]) + f" and {names[-1]}"


class _Namer:
    """How a principal is named in a notice read by `you` (None: a third
    party). "you" for the reader; the renamed principal by its previous
    name and its new one; an agent as "the agent <name>"; and, when
    another principal goes by the same words, with its handle."""

    def __init__(self, after: _Snapshot, *, you: str | None, renamed_id: str | None = None,
                 old_name: str | None = None) -> None:
        self._after = after
        self._you = you
        self._renamed_id = renamed_id
        self._old_name = old_name

    def _base(self, user) -> str:
        if user.id == self._renamed_id and self._old_name and self._old_name != user.name:
            name = f"{self._old_name} (now named {user.name})"
        else:
            name = user.name
        return f"the agent {name}" if user.is_agent else name

    def __call__(self, user_id: str) -> str:
        if self._you is not None and user_id == self._you:
            return "you"
        user = self._after.users.get(user_id)
        if user is None:
            return "someone"
        base = self._base(user)
        shared = any(
            other.id != user_id and self._base(other).casefold() == base.casefold()
            for other in self._after.users.values()
        )
        handle = self._after.directory.handle_for(user_id)
        return f"{base} (@{handle})" if shared and handle else base

    def now_names(self, token: str) -> str:
        """What `token` reaches now, as a clause."""
        claim = self._after.directory.claimants(token)
        names = sorted((self(i) for i in claim), key=lambda n: (n != "you", n.casefold()))
        if len(names) == 1:
            return f"it now reaches {names[0]}"
        if names:
            return f"it now names {_join(names)}, so it reaches no one"
        return "it now reaches no one"


def _recipients(user) -> tuple[str, ...]:
    """Who hears about `user`'s handle: itself, and an agent's owner."""
    owner = getattr(user, "parent_user_id", None) if user.is_agent else None
    return tuple(dict.fromkeys(i for i in (user.id, owner) if i))


@dataclass
class _Plan:
    """What one team's change means: warnings for the actor, notices to
    settle, notices to write."""

    warnings: list[str] = field(default_factory=list)
    resolve: list = field(default_factory=list)
    write: list[dict] = field(default_factory=list)


class _Team:
    """One team, after a change: works out the plan."""

    def __init__(self, team, after: _Snapshot, open_notices: list, *, renamed_id: str | None,
                 old_name: str | None, cause: str | None, source_id: str | None,
                 settle_id: str | None = None, quiet_id: str | None = None) -> None:
        self.team = team
        self.after = after
        self.open = open_notices
        self.renamed_id = renamed_id
        self.old_name = old_name
        self.cause = cause
        self.source_id = source_id
        # A principal whose own handles this rename changed: its old
        # handle went with its old name, so its notices are settled.
        self.settle_id = settle_id
        # Who made the change and has the warnings in the response: a
        # rewrite of their own notice keeps its read state (review R3).
        self.quiet_id = quiet_id

    def namer(self, you: str | None) -> _Namer:
        return _Namer(self.after, you=you, renamed_id=self.renamed_id, old_name=self.old_name)

    def notice(self, plan: _Plan, *, subject, recipient_id: str, handle_was: str | None, existing=None,
               state: str | None = None, taken: bool = False) -> None:
        """Queue one notice. `taken`: from ``_taken_words``, a token the
        subject answered to without showing it, so its handle did not
        move and the title says what it lost instead (CHT-1989). A
        rewrite in ``recompute`` happens only when the handle to use
        changed, so it takes the usual title."""
        now = self.after.directory.handle_for(subject.id)
        key = self.team.key
        own = recipient_id == subject.id
        if state is None:
            what = self.namer(recipient_id).now_names(handle_was)
            if own:
                state = f"@{handle_was} does not reach you: {what}. You are reached as @{now}."
            else:
                state = f"@{handle_was} does not reach it: {what}. Mention it as @{now}."
        if taken:
            title = (
                f"@{handle_was} no longer reaches you in {key}" if own
                else f"@{handle_was} no longer reaches your agent {subject.name} in {key}"
            )
        else:
            title = (
                f"Your @handle in {key} is now @{now}" if own
                else f"Your agent {subject.name} is now @{now} in {key}"
            )
        plan.write.append(dict(
            existing=existing, recipient_user_id=recipient_id, team_id=self.team.id,
            project_id=getattr(subject, "agent_project_id", None) if subject.is_agent else None,
            handle_user_id=subject.id, handle_was=handle_was, handle_now=now, source_user_id=self.source_id,
            title=title, state=state, cause=self.cause, quiet=recipient_id == self.quiet_id,
        ))

    def recompute(self, plan: _Plan) -> set[tuple[str, str]]:
        """Settle or rewrite each open notice from the directory as it
        now stands; the (recipient, principal) pairs left open.

        Settled: the principal is gone, or this rename changed its own
        handles, or the recipient left, or `handle_was` reaches the
        principal again while the notice says to use another handle (a
        newcomer's notice says to use the handle they joined with, so it
        stays until that moves). Otherwise rewritten, which changes it
        only when the handle to use changed."""
        kept: set[tuple[str, str]] = set()
        directory = self.after.directory
        for entry in self.open:
            subject = self.after.users.get(entry.handle_user_id)
            gone = subject is None or directory.handle_for(subject.id) is None
            restored = (
                not gone and entry.handle_was is not None and entry.handle_now != entry.handle_was
                and directory.resolve(entry.handle_was) == subject.id
            )
            if (
                gone or restored or entry.handle_user_id == self.settle_id
                or entry.recipient_user_id not in self.after.users
            ):
                plan.resolve.append(entry)
                continue
            kept.add((entry.recipient_user_id, entry.handle_user_id))
            if entry.handle_was == entry.handle_now == directory.handle_for(subject.id):
                continue  # a newcomer's notice, still true
            self.notice(plan, subject=subject, recipient_id=entry.recipient_user_id,
                        handle_was=entry.handle_was, existing=entry)
        return kept


async def _apply(plan: _Plan) -> None:
    """Write a plan: each notice on its own, in a savepoint, so one that
    fails is logged and costs only itself."""
    from app.db.transactions import atomic
    from app.services.inbox_service import InboxService

    inbox = InboxService()
    try:
        await inbox.resolve_handle_notices([e.id for e in plan.resolve])
    except Exception:
        logger.exception("Could not settle @handle notices")
    for notice in plan.write:
        try:
            async with atomic():
                await inbox.write_handle_notice(**notice)
        except Exception:
            logger.exception("Could not write an @handle notice to user=%s", notice["recipient_user_id"])


class HandleWatch:
    """The advertised handles of some teams before a write; ``finish``
    after it reports what moved. See the module docstring."""

    def __init__(self, teams: list, before: dict[str, _Snapshot]) -> None:
        self._teams = teams
        self._before = before

    @classmethod
    async def start(cls, teams: list) -> "HandleWatch":
        """Never raises: a failure is logged, and the write goes ahead
        with a watch that reports nothing."""
        try:
            teams = [t for t in teams if t is not None]
            return cls(teams, {t.id: await _snapshot(t.id) for t in teams})
        except Exception:
            logger.exception("Could not snapshot @handles; this write sends no notices")
            return cls([], {})

    @classmethod
    async def for_user(cls, user) -> "HandleWatch":
        """Every team `user` is in: a person's memberships, an agent's team."""
        from app.services.team_service import TeamService

        try:
            teams = await TeamService().get_user_teams(user.id)
        except Exception:
            logger.exception("Could not list the teams of user=%s; this write sends no notices", user.id)
            teams = []
        return await cls.start(teams)

    async def finish(
        self, *, subject, actor, old_name: str | None = None, new_name: str | None = None,
    ) -> list[str]:
        """Compare with the teams now; return the warnings for `actor`
        and write the notices. `subject`: who was renamed or joined.
        `old_name`, `new_name`: its names before and after a rename; both
        None for a team join.

        Never raises: the write it reports on is done. Every warning is
        worked out before any notice is written, so a notice that fails
        to write costs only itself; a team whose snapshot fails is
        skipped."""
        joined = new_name is None
        if joined:
            cause = f"{subject.name} joined the team."
        elif subject.id == actor.id:
            cause = f'{old_name} renamed themselves "{new_name}".'
        else:
            what = "the agent " if subject.is_agent else ""
            cause = f'{actor.name} renamed {what}{old_name} "{new_name}".'
        warnings: list[str] = []
        plans: list[_Plan] = []
        for team in self._teams:
            try:
                from app.services.inbox_service import InboxService

                after = await _snapshot(team.id)
                open_notices = await InboxService().open_handle_notices(team.id)
                before = self._before[team.id]
                own_moved = not joined and (
                    before.directory.named_handles(subject.id) != after.directory.named_handles(subject.id)
                )
                view = _Team(
                    team, after, open_notices, renamed_id=None if joined else subject.id,
                    old_name=old_name, cause=cause, source_id=None if joined else actor.id,
                    settle_id=subject.id if own_moved else None, quiet_id=None if joined else actor.id,
                )
                plan = self._plan(view, before, subject=subject, actor=actor, joined=joined)
            except Exception:
                logger.exception("Could not report @handle changes in team=%s", team.id)
                continue
            warnings += [f"In team {team.key}, {w}" for w in plan.warnings]
            plans.append(plan)
        for plan in plans:
            await _apply(plan)
        return warnings

    @classmethod
    def _plan(cls, view: _Team, before: _Snapshot, *, subject, actor, joined: bool) -> _Plan:
        plan = _Plan()
        after = view.after
        kept = view.recompute(plan)
        actor_namer = view.namer(actor.id)
        losses: list[str] = []
        for user_id, user in after.users.items():
            if user_id == subject.id:
                continue
            old = before.directory.handle_for(user_id)
            new = after.directory.handle_for(user_id)
            if old is None or new is None or old == new or after.directory.resolve(old) == user_id:
                continue
            reached = "The agent is" if user.is_agent else "They are"
            if user_id == actor.id:
                reached = "You are"
            plan.warnings.append(
                f"@{old} no longer reaches {actor_namer(user_id)}: {actor_namer.now_names(old)}. "
                f"{reached} now reached as @{new}."
            )
            newcomer_namer = view.namer(subject.id)
            losses.append(
                f"@{old} no longer reaches {newcomer_namer(user_id)}: {newcomer_namer.now_names(old)}."
            )
            for recipient_id in _recipients(user):
                if recipient_id == actor.id or recipient_id not in after.users or (recipient_id, user_id) in kept:
                    continue
                view.notice(plan, subject=user, recipient_id=recipient_id, handle_was=old)
        if not joined:
            cls._taken_words(view, before, plan, kept, subject=subject, actor=actor)
        own = cls._own_warning(before, after, subject, actor_namer)
        if own:
            plan.warnings.append(own)
            first = after.directory.named_handles(subject.id)[0]
            for recipient_id in _recipients(subject):
                if (recipient_id == actor.id and not joined) or recipient_id not in after.users:
                    continue
                view.notice(plan, subject=subject, recipient_id=recipient_id, handle_was=first)
        elif joined and losses and subject.id in after.users:
            handle = after.directory.handle_for(subject.id)
            view.notice(
                plan, subject=subject, recipient_id=subject.id, handle_was=handle,
                state=(
                    f"Your name collides with a teammate's handle in {view.team.key}; you are reached as "
                    f"@{handle}. " + " ".join(losses)
                ),
            )
        return plan

    @staticmethod
    def _taken_words(view: _Team, before: _Snapshot, plan: _Plan, kept: set, *, subject, actor) -> None:
        """A rename that takes a token another principal answered to but
        did not show as its handle (CHT-1989): an owner renamed "Piper"
        takes ``@piper`` from their agent "Piper Bot", which keeps
        ``@piper-bot``. Its handle did not move, so the loop over lost
        handles misses it; say so, and tell it (and its owner) too."""
        after = view.after
        namer = view.namer(actor.id)
        for user_id, user in after.users.items():
            if user_id == subject.id:
                continue
            old = before.directory.handle_for(user_id)
            new = after.directory.handle_for(user_id)
            if old is None or new is None or old != new:
                continue  # a lost handle: reported above
            for token in before.directory.named_handles(user_id):
                if token == old or before.directory.resolve(token) != user_id:
                    continue
                if after.directory.resolve(token) == user_id:
                    continue
                reached = "You are" if user_id == actor.id else ("The agent is" if user.is_agent else "They are")
                plan.warnings.append(
                    f"@{token} no longer reaches {namer(user_id)}: {namer.now_names(token)}. "
                    f"{reached} still reached as @{new}."
                )
                for recipient_id in _recipients(user):
                    if recipient_id == actor.id or recipient_id not in after.users or (recipient_id, user_id) in kept:
                        continue
                    view.notice(plan, subject=user, recipient_id=recipient_id, handle_was=token, taken=True)
                    kept.add((recipient_id, user_id))

    @staticmethod
    def _own_warning(before: _Snapshot, after: _Snapshot, subject, namer: _Namer) -> str | None:
        """The subject's handle moved and is not its most readable
        candidate: say who that candidate reaches instead."""
        new = after.directory.handle_for(subject.id)
        named = after.directory.named_handles(subject.id)
        if new is None or not named or new == named[0]:
            return None
        if before.directory.handle_for(subject.id) == new:
            return None
        first = named[0]
        target = namer(subject.id)
        reached = "you are" if target == "you" else f"{target} is"
        what = namer.now_names(first).removeprefix("it now ")
        if after.directory.resolve(first) is not None:
            what = f"{what}, not {target}"
        return f"@{first} {what}; {reached} reached as @{new}."


async def sweep_team(team_id: str) -> None:
    """Settle or rewrite a team's open @handle notices after a change
    that is not itself watched but can only free handles: an agent
    deactivated or deleted, a member removed (CHT-1778). Never raises."""
    from app.services.inbox_service import InboxService
    from app.services.team_service import TeamService

    from app.db.transactions import atomic

    try:
        # Under the writer lock, as a watched write is, so a rename
        # cannot commit between this read and its rewrite (review R4).
        async with atomic():
            await take_writer_lock()
            open_notices = await InboxService().open_handle_notices(team_id)
            if not open_notices:
                return
            team = await TeamService().get_by_id(team_id)
            if team is None:
                return
            view = _Team(team, await _snapshot(team_id), open_notices, renamed_id=None, old_name=None,
                         cause=None, source_id=None)
            plan = _Plan()
            view.recompute(plan)
            await _apply(plan)
    except Exception:
        logger.exception("Could not settle the @handle notices of team=%s", team_id)
