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
itself, so whatever the rules say a handle is, this reports. It finds:

- each agent (other than the one renamed) whose old advertised handle no
  longer reaches it. Whoever made the change gets a warning in the
  response, and the agent and its owner get an inbox entry
  (``AGENT_STATUS`` with ``handle_user_id``), unless they made it
  themselves. An agent whose handle moved without losing the old one
  (someone renamed away again) has its earlier notices settled;
- the renamed principal itself, when its handle changed and it is not
  its most readable candidate: the warning says who that candidate
  reaches instead and which handle reaches the renamed one;
- on a team join, the newcomer gets an inbox entry of their own when
  their name collides: which handle reaches them, and whose they took.

Names collide here by construction, so the text names the renamed
principal by its previous name too ("Bob (now named Claude MCP)") and
adds the handle to any name two principals share.
"""
from __future__ import annotations

import logging
from dataclasses import dataclass

from app.services.mention_handles import MentionDirectory, team_agents_ever, team_principals

logger = logging.getLogger(__name__)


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
        """What `token` reaches after the write, as a clause."""
        claim = self._after.directory.claimants(token)
        names = sorted((self(i) for i in claim), key=lambda n: (n != "you", n.casefold()))
        if len(names) == 1:
            return f"it now reaches {names[0]}"
        if names:
            return f"it now names {_join(names)}, so it reaches no one"
        return "it now reaches no one"


@dataclass(frozen=True)
class AgentHandleChange:
    """An agent's advertised handle moved, and its old one no longer
    reaches it."""

    team: object
    agent: object
    before: str
    after: str


class HandleWatch:
    """The advertised handles of some teams before a write; ``finish``
    after it reports what moved. See the module docstring."""

    def __init__(self, teams: list, before: dict[str, _Snapshot]) -> None:
        self._teams = teams
        self._before = before

    @classmethod
    async def start(cls, teams: list) -> "HandleWatch":
        teams = [t for t in teams if t is not None]
        return cls(teams, {t.id: await _snapshot(t.id) for t in teams})

    @classmethod
    async def for_user(cls, user) -> "HandleWatch":
        """Every team `user` is in: a person's memberships, an agent's team."""
        from app.services.team_service import TeamService

        return await cls.start(await TeamService().get_user_teams(user.id))

    async def finish(
        self, *, subject, actor, old_name: str | None = None, new_name: str | None = None,
    ) -> list[str]:
        """Compare with the teams now; write the inbox entries and return
        the warnings for `actor`. `subject`: who was renamed or joined.
        `old_name`, `new_name`: its names before and after a rename; both
        None for a team join.

        Never raises: the write it reports on is done, so a failure here
        is logged and costs only the notices."""
        try:
            return await self._finish(subject=subject, actor=actor, old_name=old_name, new_name=new_name)
        except Exception:
            logger.exception("Could not report @handle changes for user=%s", subject.id)
            return []

    async def _finish(self, *, subject, actor, old_name: str | None, new_name: str | None) -> list[str]:
        from app.services.inbox_service import InboxService

        inbox = InboxService()
        joined = new_name is None
        warnings: list[str] = []
        for team in self._teams:
            before = self._before[team.id]
            after = await _snapshot(team.id)
            namer = _Namer(after, you=actor.id, renamed_id=subject.id, old_name=old_name)
            changes: list[AgentHandleChange] = []
            for user_id, user in after.users.items():
                if not user.is_agent or user_id == subject.id:
                    continue
                old = before.directory.handle_for(user_id)
                new = after.directory.handle_for(user_id)
                if old is None or new is None or old == new:
                    continue
                if after.directory.resolve(old) == user_id:
                    # It moved without losing the old handle (someone
                    # renamed away again): an earlier notice is stale.
                    await inbox.settle_handle_notices(team_id=team.id, handle_user_id=user_id)
                    continue
                changes.append(AgentHandleChange(team, user, old, new))
            team_warnings = [
                f"@{c.before} no longer reaches {namer(c.agent.id)}: {namer.now_names(c.before)}. "
                f"The agent is now reached as @{c.after}."
                for c in changes
            ]
            own = self._own_warning(before, after, subject, namer)
            if own:
                team_warnings.append(own)
            warnings += [f"In team {team.key}, {w}" for w in team_warnings]
            for change in changes:
                await self._notify(inbox, change, after, subject=subject, actor=actor,
                                   old_name=old_name, new_name=new_name)
            if joined and team_warnings:
                await self._notify_newcomer(inbox, team, after, subject, team_warnings)
        return warnings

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

    async def _notify(self, inbox, change: AgentHandleChange, after: _Snapshot, *, subject, actor,
                      old_name, new_name) -> None:
        """An inbox entry for the agent and its owner, each unless they
        made the change, and only while they are in its team."""
        agent = change.agent
        if new_name is None:
            cause = f"{subject.name} joined the team"
        elif subject.id == actor.id:
            cause = f'{old_name} renamed themselves "{new_name}"'
        else:
            cause = f'{actor.name} renamed the agent {old_name} "{new_name}"'
        for recipient_id in dict.fromkeys((agent.id, agent.parent_user_id)):
            if not recipient_id or recipient_id == actor.id:
                continue
            if change.team.id not in await inbox.current_team_ids(recipient_id):
                continue
            namer = _Namer(after, you=recipient_id, renamed_id=subject.id, old_name=old_name)
            what = namer.now_names(change.before)
            if recipient_id == agent.id:
                title = f"Your @handle in {change.team.key} is now @{change.after}"
                tail = f"no longer reaches you: {what}. You are now reached as @{change.after}."
            else:
                title = f"Your agent {agent.name} is now @{change.after} in {change.team.key}"
                tail = f"no longer reaches it: {what}. Mention it as @{change.after}."
            await inbox.notify_handle_changed(
                recipient_user_id=recipient_id, team_id=change.team.id, project_id=agent.agent_project_id,
                handle_user_id=agent.id, source_user_id=actor.id, title=title,
                body=f"{cause}, so @{change.before} {tail}",
            )

    @staticmethod
    async def _notify_newcomer(inbox, team, after: _Snapshot, subject, lines: list[str]) -> None:
        """A newcomer whose name collides in the team they joined: which
        handle reaches them, and whose handle they took."""
        handle = after.directory.handle_for(subject.id)
        if handle is None:
            return
        await inbox.notify_handle_changed(
            recipient_user_id=subject.id, team_id=team.id, project_id=None, handle_user_id=subject.id,
            source_user_id=None, title=f"Your @handle in {team.key} is @{handle}",
            body=f"Your name collides with a teammate's handle in {team.key}. " + " ".join(lines),
        )
