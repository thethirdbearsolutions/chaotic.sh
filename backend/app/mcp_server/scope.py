"""Team/project/assignee/sprint resolution for the remote MCP transport.

The stdio server (cli/src/cli/mcp_server.py) leans on the CLI's local
profile (CHAOTIC_PROFILE config.json: current team, current project) to
fill in what a tool call didn't say explicitly. This server has no
profile -- only an API key. CHT-1266's scoping call: an API key belongs to
a user, and tools resolve context from *that user's* memberships,
by the access rules every other endpoint uses. They are asked here, never
written out again (``app.auth.reach``, CHT-2460); this module only picks
one team or project from what they allow, by id, key or name:

* Team-wide tools (``activity_recent`` without a project, and
  ``issue_list``/``doc_list`` with ``all_projects=true``) resolve through
  ``resolve_team``, among ``teams_with_data``: a human
  must be a team member; an agent must be team-scoped. A *project*-scoped
  agent carries its project's team in ``agent_team_id`` too, but that is
  not team-wide access, via REST or here (CHT-1780).
* Team *directory* tools (``label_list``, ``project_list``, the inbox's
  team filter) resolve through ``resolve_member_team``, among
  ``teams_in_directory``: a project-scoped agent gets its own team, and
  the API confines what it reads there (``project_list`` lists only its
  project).
* Project-scoped tools resolve among ``projects_in_reach``: a
  project-scoped agent defaults to (and is confined to) its own project;
  everyone else resolves within an accessible team.
* Defaults: exactly one accessible team/project -> use it silently (the
  common single-team-single-project case this ships for). More than one
  -> the tool call must pass `team`/`project` explicitly, and the error
  message lists the options so the model can self-correct.

None of this exists for the stdio server because the CLI's `--project`/
`chaotic project use` already do it client-side against a single active
profile; this is new, backend-only plumbing, not duplicated logic.
"""
from __future__ import annotations

from typing import Literal

from chaotic_mcp_tools import ToolInputError, lookup, names

from app.auth.reach import (
    can_see_project, confined_project_id, is_project_scoped_agent, projects_in_reach, teams_in_directory, teams_with_data,
)
from app.oxyde_models.user import OxydeUser as User
from app.services.issue_query import filter_principals
from app.services.mention_handles import team_users
from app.services.project_service import ProjectService
from app.services.team_service import eligible_on_project_work
from app.services.teammates import TeammateLookup


class ToolContextError(ToolInputError):
    """Raised by every resolver below. A subclass of the shared toolset's
    ``ToolInputError`` so the one error boundary
    (``chaotic_mcp_tools.registry.call_guarded``) reports it as
    ``error_code: tool_input`` -- these are the disambiguation prompts
    the `team`/`project` parameters exist for, not server bugs (PR #271
    review, finding 1) -- or as the more specific ``error_code`` one is
    raised with: ``project_not_found`` and ``ambiguous_project``, or
    ``scoped_project_gone`` for a project-scoped key whose
    project was deleted (CHT-1986), as the stdio server and the CLI say.
    """


def _is(row, value: str, find) -> bool:
    """Whether ``value`` means ``row``, the only one its caller has."""
    try:
        return find([row], value) is row
    except lookup.LookupFailed:
        return False


async def resolve_team(user: User, team: str | None) -> str:
    """Resolve a team-wide scope. See module docstring for the rules."""
    teams = await teams_with_data(user)
    if user.is_agent:
        if not teams:
            raise ToolContextError(
                "This API key is scoped to a single project, not a team -- "
                "team-wide reads (activity_recent without `project`, "
                "all_projects=true) aren't available for it. Pass `project` "
                "instead, or use a team-scoped or human API key."
            )
        if team and not _is(teams[0], team, lookup.find_team):
            raise ToolContextError(
                f"This API key is scoped to team '{teams[0].name}'; '{team}' is not accessible to it."
            )
        return teams[0].id

    if not teams:
        raise ToolContextError("This API key's user has no accessible team.")
    if team:
        try:
            return lookup.find_team(teams, team).id
        except lookup.LookupFailed as e:
            raise ToolContextError(str(e)) from e
    if len(teams) == 1:
        return teams[0].id
    raise ToolContextError(
        f"This API key's user belongs to multiple teams ({lookup.projects_shown(teams)}); pass `team` to disambiguate."
    )


async def resolve_member_team(user: User, team: str | None) -> str:
    """Resolve the team whose directory (labels, project list, inbox
    filter) a tool reads. As ``resolve_team``, except that a
    project-scoped agent resolves to its own project's team."""
    if not is_project_scoped_agent(user):
        return await resolve_team(user, team)
    teams = await teams_in_directory(user)
    if not teams:
        # An agent with no team: one migration 0036 could not place
        # (its project or that project's team was already gone,
        # CHT-1837), or one retired when its project or team was
        # deleted (CHT-1844). Its keys are dead anyway; fail closed.
        raise ToolContextError("This API key's scoped project no longer exists.", error_code="scoped_project_gone")
    if team and not _is(teams[0], team, lookup.find_team):
        raise ToolContextError(
            f"This API key is scoped to a project in team '{teams[0].name}'; '{team}' is not accessible to it."
        )
    return teams[0].id


async def resolve_project(user: User, project: str | None, team: str | None = None) -> tuple[str, str]:
    """Resolve a project-scoped scope. Returns (project_id, team_id)."""
    confined_to = confined_project_id(user)
    if confined_to:
        this_project = await ProjectService().get_by_id(confined_to)
        if not await can_see_project(user, this_project):
            raise ToolContextError("This API key's scoped project no longer exists.", error_code="scoped_project_gone")
        if project and not _is(this_project, project, lookup.find_project):
            raise ToolContextError(lookup.outside_the_key(this_project, project), error_code="project_not_found")
        return this_project.id, this_project.team_id

    team_id = await resolve_team(user, team)
    projects = await projects_in_reach(user, team_id, limit=1000)
    if project and projects:
        try:
            return lookup.find_project(projects, project).id, team_id
        except lookup.NotFound as e:
            raise ToolContextError(str(e), error_code="project_not_found") from e
        except lookup.LookupFailed as e:
            raise ToolContextError(str(e), error_code="ambiguous_project") from e
    try:
        return lookup.default_project(projects).id, team_id
    except lookup.LookupFailed as e:
        raise ToolContextError(str(e), error_code="project_not_found" if project else None) from e


async def resolve_sprint(project_id: str, sprint: str) -> str:
    """Resolve a sprint reference within a project: 'current', 'next', or
    whatever ``lookup.find_sprint`` takes, as the CLI and the stdio server
    do (CHT-1351).

    ``current``/``next`` MATERIALIZE. ``ensure_sprints_exist`` is what the
    routed ``GET /sprints/current`` calls, so the stdio transport -- which
    reaches this over HTTP -- has always created a sprint on demand. Doing
    a bare read here meant every sprint tool failed on a project whose
    first sprint had never been created, while the same call over stdio
    succeeded (CHT-1351).
    """
    from app.services.sprint_service import SprintService

    sprint_service = SprintService()
    lowered = sprint.strip().lower()

    if lowered in ("current", "next"):
        current, next_sprint = await sprint_service.ensure_sprints_exist(project_id)
        found = current if lowered == "current" else next_sprint
        if not found:
            raise ToolContextError(f"No {lowered} sprint for this project.")
        return found.id

    by_id = await sprint_service.get_by_id(sprint)
    if by_id and by_id.project_id == project_id:
        return by_id.id

    sprints = await sprint_service.list_by_project(project_id, limit=1000)

    try:
        return lookup.find_sprint(sprints, sprint).id
    except lookup.LookupFailed as e:
        raise ToolContextError(str(e)) from e


AssigneePurpose = Literal["assign", "filter"]


async def resolve_assignee(
    user: User, team_id: str, assignee: str, project_id: str | None = None,
    purpose: AssigneePurpose = "assign",
) -> str | None:
    """Resolve an assignee reference: 'me', 'unassigned' (-> None), or one
    of the team's principals by id, email, display name or handle
    (``@claude-mcp``, or the same without the ``@``) (CHT-1839).

    Who can be named depends on ``purpose``:

    * ``"assign"`` (the default): who may be *given* work here, by the
      rule the API applies to the id it is sent
      (``is_eligible_project_member``, CHT-1830): the team's active
      people and team-scoped agents, and a project-scoped agent only in
      its own project. With no ``project_id``, a project-scoped agent
      counts in its own project.
    * ``"filter"``: who a list may be *filtered* by. The same set as the
      ``where`` language's (``issue_query.filter_principals``), so the
      two agree: every member and agent of the team, deactivated ones
      included, so their history stays searchable, minus agents of a
      sibling project for a caller confined to one project. The team
      directory (``GET /teams/{id}/members``) already lists all of them
      to the same callers, so naming them discloses nothing.

    Every form of reference is looked up among those candidates alone.
    So anyone else (someone on another team, an agent of a project the
    caller cannot see, for assignment a deactivated account) and no
    account at all get the one not-found error below, which names
    nobody: the lookup cannot tell a caller which ids, addresses or names
    exist on this server (CHT-1802, CHT-1804). The candidates are loaded
    before the value is read, so no query depends on it.

    Agents are named like people (CHT-1831): "Claude MCP", ``@claude-mcp``
    and ``claude-mcp`` reach the agent. A name means whoever is here now
    (``chaotic_mcp_tools.names``, CHT-2408): an idle session identity or a
    deactivated account counts only when nobody else has the name. One
    that still fits more than one candidate (a person and an agent both
    called "Ethan", or a first word two people share) is refused with
    what tells them apart; it never picks one.
    """
    lowered = assignee.strip().lower()
    if lowered == "me":
        return user.id
    if lowered == "unassigned":
        return None

    if purpose == "filter":
        candidates = await filter_principals(team_id, confined_project_id(user))
    else:
        # The members come from team_members, so a person among them is a
        # member; the rule is applied to the rows already loaded.
        candidates = [
            u for u in await team_users(team_id)
            if eligible_on_project_work(
                u, team_id, project_id if project_id is not None else confined_project_id(u),
                is_member=not u.is_agent,
            )
        ]
    teammates = await TeammateLookup.load(candidates, team_id)
    matches = teammates.find(assignee)
    if len(matches) > 1:
        raise ToolContextError(teammates.ambiguous(assignee, matches))
    if matches:
        return matches[0].id

    raise ToolContextError(names.not_found_message(assignee))
