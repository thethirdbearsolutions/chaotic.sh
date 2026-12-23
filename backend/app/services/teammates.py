"""Looking teammates up by name on the server (CHT-2408): the rule in
``chaotic_mcp_tools.names``, over user rows. The MCP resolver and the
``where`` language both come here, so they agree."""
from __future__ import annotations

from chaotic_mcp_tools import names

from app.services.agent_service import AgentService, is_asleep, is_idle
from app.services.mention_handles import MentionDirectory, team_agents_ever


class TeammateLookup:
    """The principals a caller may name, ready to look names up in.

    Loading it reads the agents' last use and works out every handle, so
    load it once and call ``find`` for each name (PR #764 review, 1)."""

    def __init__(self, everyone: list[names.Teammate], directory: MentionDirectory) -> None:
        self.everyone = everyone
        self._directory = directory

    @classmethod
    async def load(cls, users, team_id: str) -> "TeammateLookup":
        """Among `users` only: nobody else is considered or told of."""
        uses = await AgentService.session_use([u for u in users if u.is_agent])
        idle = frozenset(i for i, use in uses.items() if is_idle(use))
        directory = MentionDirectory(users, idle, await team_agents_ever(team_id))
        names_by_id = {u.id: u.name for u in users}

        def teammate(user) -> names.Teammate:
            use = uses.get(user.id)
            return names.Teammate(
                id=user.id, name=user.name or "", email=user.email, handle=directory.handle_for(user.id),
                is_agent=bool(user.is_agent), owner=names_by_id.get(user.parent_user_id) if user.is_agent else None,
                active=bool(user.is_active), idle=user.id in idle, asleep=is_asleep(use),
                last_used=use.last_used_at if use else None,
            )

        return cls([teammate(u) for u in users], directory)

    def find(self, who: str) -> list[names.Teammate]:
        """Whom `who` names: none, one, or several to refuse."""
        return names.find(self.everyone, who, claimants=self._directory.claimants)

    def ambiguous(self, who: str, matches: list[names.Teammate]) -> str:
        return names.ambiguous_message(who, matches, self.everyone)
