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
  (``AGENT_STATUS``), unless they made it themselves;
- the renamed principal itself, when its handle changed and it is not
  its most readable candidate: the warning says who that candidate
  reaches instead and which handle reaches the renamed one.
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


def _who(user_id: str, users: dict, you: str | None) -> str:
    """How a principal is named in a notice: "you" for the reader, else
    its name, an agent's as "the agent <name>"."""
    if you is not None and user_id == you:
        return "you"
    user = users.get(user_id)
    if user is None:
        return "someone"
    return f"the agent {user.name}" if user.is_agent else user.name


def _join(names: list[str]) -> str:
    if len(names) <= 2:
        return " and ".join(names)
    return ", ".join(names[:-1]) + f" and {names[-1]}"


def _names_now(after: _Snapshot, token: str, you: str | None) -> str:
    """What `token` reaches after the write, as a clause."""
    claim = after.directory.claimants(token)
    # The reader first, then by name, so the text is stable.
    ordered = sorted(claim, key=lambda i: (i != you, _who(i, after.users, you)))
    names = [_who(i, after.users, you) for i in ordered]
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
        warnings: list[str] = []
        changes: list[tuple[AgentHandleChange, _Snapshot]] = []
        for team in self._teams:
            before = self._before[team.id]
            after = await _snapshot(team.id)
            for user_id, user in after.users.items():
                if not user.is_agent or user_id == subject.id:
                    continue
                old = before.directory.handle_for(user_id)
                new = after.directory.handle_for(user_id)
                if old is None or new is None or old == new or after.directory.resolve(old) == user_id:
                    continue
                change = AgentHandleChange(team, user, old, new)
                changes.append((change, after))
                warnings.append(
                    f"In team {team.key}, @{old} no longer reaches the agent {user.name}: "
                    f"{_names_now(after, old, actor.id)}. The agent is now reached as @{new}."
                )
            own = self._own_warning(team, before, after, subject, actor)
            if own:
                warnings.append(own)
        for change, after in changes:
            await self._notify(change, after, subject=subject, actor=actor, old_name=old_name, new_name=new_name)
        return warnings

    @staticmethod
    def _own_warning(team, before: _Snapshot, after: _Snapshot, subject, actor) -> str | None:
        """The subject's handle moved and is not its most readable
        candidate: say who that candidate reaches instead."""
        new = after.directory.handle_for(subject.id)
        named = after.directory.named_handles(subject.id)
        if new is None or not named or new == named[0]:
            return None
        if before.directory.handle_for(subject.id) == new:
            return None
        first = named[0]
        you = subject.id == actor.id
        reached = "you are" if you else f"{_who(subject.id, after.users, None)} is"
        what = _names_now(after, first, actor.id).removeprefix("it now ")
        if after.directory.resolve(first) is not None:
            target = "you" if you else _who(subject.id, after.users, None)
            what = f"{what}, not {target}"
        return f"In team {team.key}, @{first} {what}; {reached} reached as @{new}."

    async def _notify(
        self, change: AgentHandleChange, after: _Snapshot, *, subject, actor, old_name, new_name,
    ) -> None:
        """An inbox entry for the agent and its owner, each unless they
        made the change, and only while they are in its team."""
        from app.services.inbox_service import InboxService

        inbox = InboxService()
        agent = change.agent
        if new_name is None:
            cause = f"{subject.name} joined the team"
        elif subject.id == actor.id:
            cause = f'{old_name} renamed themselves "{new_name}"'
        else:
            cause = f'{actor.name} renamed the agent {old_name} "{new_name}"'
        what = _names_now(after, change.before, None)
        for recipient_id in dict.fromkeys((agent.id, agent.parent_user_id)):
            if not recipient_id or recipient_id == actor.id:
                continue
            if change.team.id not in await inbox.current_team_ids(recipient_id):
                continue
            if recipient_id == agent.id:
                title = f"Your @handle in {change.team.key} is now @{change.after}"
                whom = "you"
            else:
                title = f"Your agent {agent.name} is now @{change.after} in {change.team.key}"
                whom = "it"
            await inbox.notify_handle_changed(
                recipient_user_id=recipient_id, team_id=change.team.id,
                project_id=agent.agent_project_id, actor_id=actor.id, title=title,
                body=(
                    f"{cause}, so @{change.before} no longer reaches {whom}: {what}. "
                    + (f"You are now reached as @{change.after}." if whom == "you"
                       else f"Mention it as @{change.after}.")
                ),
            )
