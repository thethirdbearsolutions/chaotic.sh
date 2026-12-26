"""Who may reach what: the access rules, in one place (CHT-2459).

One function per question, each taking a user and a row or its id:

* a project and everything in it: ``check_user_project_access``, or
  ``can_see_project`` for a row that may be None. ``project_access_sql`` is
  the same rule as SQL;
* a team's data (every project's issues, feeds, team documents,
  templates): ``can_read_team_data``;
* a team's directory (the team, its members, agents and labels):
  ``is_in_team_directory``;
* the teams and projects those two add up to, for a list or to look a
  name up in: ``teams_with_data``, ``teams_in_directory``,
  ``projects_in_reach``;
* one document: ``can_access_document``. One label: ``can_see_label``;
* the one project a caller is confined to: ``confined_project_id``;
* who may be given work: ``is_eligible_project_member``;
* whether a person is an admin of a team: ``is_person_admin``;
* who may manage an agent: ``can_manage_agent``. What of an agent only
  some may see: ``sees_external_ref``, ``sees_inheritance``,
  ``shown_emails``.

Ask one of these rather than comparing ``agent_team_id``,
``agent_project_id`` or a membership yourself. Routes load rows through
``app.api.visibility``, which turns a no into the answer a missing row
gives. Services, the MCP server and the websocket import from here;
``app.api.deps`` still offers the old names to the routes. Nothing here
knows about HTTP. ``tests/test_access_table.py`` records what the rules
add up to for every route and tool.
"""
from __future__ import annotations

from app.enums import AgentKind, TeamRole
from app.oxyde_models.user import OxydeUser as User
from app.services.team_service import TeamService, eligible_on_project_work


def is_project_scoped_agent(user: User) -> bool:
    """An agent confined to one project (``agent_project_id`` set). Such
    an agent also carries ``agent_team_id`` (its project's team), which
    is *not* a grant of team-wide access (CHT-1780)."""
    return bool(user.is_agent and user.agent_project_id)


def confined_project_id(user: User) -> str | None:
    """The one project a project-scoped agent may see, else None. For
    team-wide queries that must narrow to it rather than refuse: the
    relations of an issue, cross-reference targets (CHT-1780)."""
    return user.agent_project_id if is_project_scoped_agent(user) else None


async def can_read_team_data(user: User, team_id: str) -> bool:
    """May ``user`` read and write ``team_id``'s team-wide data: every
    project's issues, the team activity and comment feeds, team-level
    (project-less) documents, templates?

    For humans: must be a team member.
    For agents: must be *team*-scoped to this team. A project-scoped
    agent is refused even for its own team (CHT-1780): it reaches its
    project through ``check_user_project_access``, and the few team
    reads it needs (the team row, its members and agents, labels) go
    through ``is_in_team_directory``.
    """
    if user.is_agent:
        if user.agent_project_id:
            return False
        # Fail closed on a missing side (CHT-1844): an agent retired with
        # its deleted project or team has no team, and None == None must
        # never read as access.
        if not user.agent_team_id or not team_id:
            return False
        return user.agent_team_id == team_id

    team_service = TeamService()
    member = await team_service.get_member(team_id, user.id)
    return member is not None


async def can_access_document(user: User, document) -> bool:
    """The read rule for one document: project access for a project's
    document, team access for a team-level one. ``GET /documents/{id}``
    applies it, and so must every route that returns documents some other
    way, such as the documents linked to an issue (CHT-1780)."""
    if document.project_id:
        from app.services.project_service import ProjectService

        project = await ProjectService().get_by_id(document.project_id)
        return project is not None and await check_user_project_access(user, project)
    return await can_read_team_data(user, document.team_id)


async def accessible_project_ids(user: User, project_ids) -> set[str]:
    """Of ``project_ids``, those ``user`` may read: one access check per
    distinct project, for filtering a mixed list of issues (CHT-1780)."""
    from app.services.project_service import ProjectService

    allowed = set()
    for project_id in set(project_ids):
        project = await ProjectService().get_by_id(project_id)
        if project and await check_user_project_access(user, project):
            allowed.add(project_id)
    return allowed


async def is_in_team_directory(user: User, team_id: str) -> bool:
    """Is ``user`` part of ``team_id`` at all -- a member, or an agent of
    that team at either scope? This is the bar for the team's *directory*,
    which a project-scoped agent needs for ordinary work in its project:
    the team row, its members and agents (to resolve an assignee or a
    mention), and its labels (to label its issues). Never use it for
    team-wide *data*; that is ``can_read_team_data`` (CHT-1780).
    """
    if not team_id:
        return False
    if user.is_agent:
        return user.agent_team_id == team_id
    return await can_read_team_data(user, team_id)


async def is_eligible_project_member(user: User | None, team_id: str, project_id: str | None) -> bool:
    """May ``user`` be named on work in a project of ``team_id``: an
    issue's assignee, a project's lead? One rule for both (CHT-1830):

    * an active human member of the team;
    * an active team-scoped agent of the team;
    * an active project-scoped agent of *this* project (``project_id``)
      that carries this team (every agent has one, CHT-1837). A project-scoped
      agent cannot open any other project, so it is never eligible for
      one, nor for a project that does not exist yet (``project_id`` None).

    A deactivated account can never sign in to do the work (CHT-1494).
    Callers answer every refusal with one "not found" that names nobody,
    so the reply never says whether an account exists elsewhere or has
    been retired (CHT-1785, CHT-1819). Re-sending the value a row
    already holds is not a new choice; callers skip this check for it.
    """
    if user is None or not user.is_active or not team_id:
        return False
    is_member = not user.is_agent and await TeamService().get_member(team_id, user.id) is not None
    return eligible_on_project_work(user, team_id, project_id, is_member=is_member)


def agent_refusal(user: User, agent: User, text: str) -> str:
    """The 403 text for ``user`` who may not manage ``agent``: ``text``,
    plus why when they are its parent only by inheritance (CHT-2200), so
    someone listed as an agent's owner learns why they can't manage it."""
    if agent.parent_user_id == user.id and getattr(agent, "parent_inherited_at", None) is not None:
        return (
            f"{text}: it was passed to you, not created by you, and only the team's "
            "owners and admins manage an inherited agent"
        )
    return text


async def can_manage_agent(user: User, agent: User) -> bool:
    """May `user` manage `agent`? See ``AgentService.can_manage``: team
    admins, and the agent's creator while still in the agent's team
    (CHT-1508)."""
    from app.services.agent_service import AgentService

    return await AgentService().can_manage(user, agent)


async def check_user_project_access(user: User, project) -> bool:
    """May ``user`` read and write ``project`` (a project row)?

    For humans: must be a member of the project's team.
    For agents:
      - If project-scoped: must be scoped to this specific project
      - If team-scoped: must be scoped to this project's team

    The team is read off the row, never taken from the caller
    (CHT-1807): the old ``(user, project_id, team_id)`` form trusted a
    ``team_id`` that four routes took from the URL next to a query or
    body ``project_id``, so each had to pin the project to the team by
    hand. A route holding a ``project_id`` and a ``team_id`` loads the
    project with ``app.api.visibility.visible_project_in_team``, which
    checks and pins in one step. Anything but a project row (an id,
    None, a document row that also has ``team_id``) is refused.
    """
    from app.oxyde_models.project import OxydeProject

    if not isinstance(project, OxydeProject):
        raise TypeError(
            "check_user_project_access takes a project row (OxydeProject), not an id "
            "or another row (CHT-1807); "
            "load it with app.api.visibility.visible_project / visible_project_in_team"
        )
    if user.is_agent:
        # Project-scoped agent: must match the specific project
        if user.agent_project_id:
            return user.agent_project_id == project.id
        # Team-scoped agent: must match the project's team (never on a
        # missing team, CHT-1844)
        return bool(user.agent_team_id) and user.agent_team_id == project.team_id

    # Human user: check membership of the project's team
    team_service = TeamService()
    member = await team_service.get_member(project.team_id, user.id)
    return member is not None


def project_access_sql(user: User, project_alias: str = "p") -> tuple[str, list]:
    """``check_user_project_access`` as a SQL condition on the
    ``projects`` row aliased ``project_alias``: ``(clause, params)``.

    For a lookup by a guessable key (an issue identifier) that must
    cost the same whether the row is missing or out of scope
    (CHT-1805): put this in the lookup's WHERE, and an invisible row is
    never handed back, so no access check runs after it that a missing
    row would skip. Whether the work inside the statement is also the
    same depends on how the lookup drives it (see
    ``app.services.issue_lookup.identifier_lookup_sql``). The two must
    agree; change them together (``tests/test_lookup_cost_uniform.py``
    checks they do for every kind of caller). Every branch
    is the same single condition, whatever the user's standing, and an
    agent with no project or team (retired, CHT-1844) binds NULL, which
    matches nothing.
    """
    p = project_alias
    if user.is_agent:
        if user.agent_project_id:
            return f"{p}.id = ?", [user.agent_project_id]
        return f"{p}.team_id = ?", [user.agent_team_id or None]
    return f"{p}.team_id IN (SELECT tm.team_id FROM team_members tm WHERE tm.user_id = ?)", [user.id]


async def can_see_project(user, project) -> bool:
    """``project`` (a row or None) exists and ``user`` may read it."""
    return project is not None and await check_user_project_access(user, project)


async def can_see_label(user, label) -> bool:
    """``label`` (a row or None) exists and is in a team ``user`` is in."""
    return label is not None and await is_in_team_directory(user, label.team_id)


async def teams_with_data(user: User) -> list:
    """The teams whose team-wide data ``user`` may read
    (``can_read_team_data``)."""
    return [t for t in await TeamService().get_user_teams(user.id) if await can_read_team_data(user, t.id)]


async def teams_in_directory(user: User) -> list:
    """The teams ``user`` is part of at all (``is_in_team_directory``)."""
    return [t for t in await TeamService().get_user_teams(user.id) if await is_in_team_directory(user, t.id)]


async def projects_in_reach(user: User, team_id: str, skip: int = 0, limit: int = 100) -> list:
    """The projects of ``team_id`` that ``user`` may read: every one, for
    a caller who reads the team's data; its own alone, for an agent
    confined to one (CHT-1780); none, for anyone else."""
    from app.services.project_service import ProjectService

    confined_to = confined_project_id(user)
    if confined_to:
        own = await ProjectService().get_by_id(confined_to)
        mine = own is not None and own.team_id == team_id and await is_in_team_directory(user, team_id)
        return [own][skip:skip + limit] if mine else []
    if not await can_read_team_data(user, team_id):
        return []
    return await ProjectService().list_by_team(team_id, skip, limit)


async def is_person_admin(user, team_id: str | None) -> bool:
    """A person who is an owner or admin of the team."""
    if user.is_agent or not team_id:
        return False
    member = await TeamService().get_member(team_id, user.id)
    return member is not None and member.role in (TeamRole.OWNER, TeamRole.ADMIN)


async def sees_external_ref(viewer, agent, *, admin: bool | None = None) -> bool:
    """`external_ref` (a harness session address) is shown only to the
    identity itself, the human who owns and holds it, and admins of its
    team (CHT-1498 review). Other teammates see null. One exception: a
    registrar is told which of its own lasting owners a slip may have
    meant (``RegistrationService._check_similar``, CHT-2765)."""
    if not agent.external_ref:
        return True
    if viewer.id in (agent.id, agent.parent_user_id):
        return True
    return admin if admin is not None else await is_person_admin(viewer, agent.agent_team_id)


async def sees_inheritance(viewer, agent, *, admin: bool | None = None) -> bool:
    """`parent_inherited_at` says a member left and that the listed owner
    didn't create the agent. Shown only to that owner and the team's
    admins, who see the team's activity anyway; other members see null
    (CHT-2200, PR #731 re-review N3)."""
    if agent.parent_inherited_at is None or viewer.id == agent.parent_user_id:
        return True
    return admin if admin is not None else await is_person_admin(viewer, agent.agent_team_id)


async def shown_emails(viewer, users) -> dict[str, str | None]:
    """Each of `users`' address as `viewer` may see it, by user id.

    A session identity's address hides wherever its external_ref does
    (``sees_external_ref``), as on GET /users/{id} (CHT-1841). Since
    CHT-1864 the address carries no ref material (it is
    ``session-<random>@agent.local``), so this is defence in depth, not
    the only guard. Every other user's address is returned as is. Each
    session identity is checked once, however many rows it has, and the
    viewer's admin standing once per team (CHT-1869)."""
    shown: dict[str, str | None] = {}
    admin_of: dict[str | None, bool] = {}
    for user in users:
        if user is None or user.id in shown:
            continue
        email = user.email
        if user.is_agent and user.kind == AgentKind.SESSION and user.external_ref:
            team_id = user.agent_team_id
            if viewer.id not in (user.id, user.parent_user_id) and team_id not in admin_of:
                admin_of[team_id] = await is_person_admin(viewer, team_id)
            if not await sees_external_ref(viewer, user, admin=admin_of.get(team_id, False)):
                email = None
        shown[user.id] = email
    return shown
