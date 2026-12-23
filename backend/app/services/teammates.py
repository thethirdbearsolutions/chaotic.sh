"""Looking a teammate up by name on the server (CHT-2408): the rule in
``chaotic_mcp_tools.names``, over user rows. The MCP resolver and the
``where`` language both come here, so they agree."""
from __future__ import annotations

from chaotic_mcp_tools import names

from app.services.agent_service import AgentService, is_asleep, is_idle
from app.services.mention_handles import MentionDirectory, team_agents_ever


async def find_teammates(users, team_id: str, who: str) -> tuple[list[names.Teammate], list[names.Teammate]]:
    """Whom `who` names among `users`, the principals the caller may name:
    none, one, or several to refuse; and everyone it looked among, for
    ``names.ambiguous_message``. Nobody outside `users` is considered or
    told of."""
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

    everyone = [teammate(u) for u in users]
    return names.find(everyone, who, claimants=directory.claimants), everyone
