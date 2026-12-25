"""The hosted MCP server lets a caller name exactly the teams and projects
REST lets them open (CHT-2460). ``mcp_server/scope.py`` used to compare an
agent's team and project itself, a second copy of the rules."""
import ast
import pathlib

import pytest

from app.mcp_server import scope
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.team import OxydeTeam

from .test_access_table import CALLERS, table_world  # noqa: F401 -- the fixture

# The two left out besides are the owner again, from another client.
ACTING = [c for c in CALLERS if c not in ("signed_out", "owner_web", "owner_at_terminal")]


async def _accepts(resolving):
    try:
        await resolving
    except scope.ToolContextError:
        return False
    return True


@pytest.mark.parametrize("caller", ACTING)
@pytest.mark.asks_by_hand("its rows are written by hand")
async def test_mcp_and_rest_open_the_same_teams_and_projects(client, table_world, caller):  # noqa: F811
    user, headers = table_world.principals[caller].user, table_world.headers[caller]

    async def rest(path):
        return (await client.get(path, headers=headers)).status_code == 200

    opened = set()
    for team in await OxydeTeam.objects.all():
        for how in (team.id, team.key, team.name):
            data = await _accepts(scope.resolve_team(user, how))
            directory = await _accepts(scope.resolve_member_team(user, how))
            assert data == await rest(f"/api/teams/{team.id}/templates"), (team.name, how)
            assert directory == await rest(f"/api/teams/{team.id}"), (team.name, how)
            opened |= {team.key} if directory else set()
    for project in await OxydeProject.objects.all():
        team = await OxydeTeam.objects.get(id=project.team_id)
        for how in (project.id, project.key, project.name):
            assert await _accepts(scope.resolve_project(user, how, team.id)) == (
                await rest(f"/api/projects/{project.id}")
            ), (project.key, how)
            opened |= {project.key} if await rest(f"/api/projects/{project.id}") else set()
    # Not vacuous: each caller opens exactly what its standing gives it.
    assert opened == {
        "no_team": set(), "outsider": {"TB", "QQQ"}, "other_team_agent": {"TB", "QQQ"},
        "project_agent": {"TA", "PROJ"}, "sibling_agent": {"TA", "SIB"},
        "two_teams": {"TA", "PROJ", "SIB", "FREE", "TB", "QQQ"},
    }.get(caller, {"TA", "PROJ", "SIB", "FREE"})


def test_the_mcp_server_never_works_out_a_scope_itself():
    """Not as an attribute, a filter's keyword, a ``getattr`` string or a
    membership lookup of its own, anywhere in the package."""
    ours = {"agent_team_id", "agent_project_id", "OxydeTeamMember", "team_members", "get_member", "get_user_teams"}
    for path in pathlib.Path(scope.__file__).parent.rglob("*.py"):
        said = {
            getattr(n, field, None) for n in ast.walk(ast.parse(path.read_text()))
            for field in ("attr", "arg", "id", "name", "value") if isinstance(getattr(n, field, None), str)
        }
        assert not said & ours, path.name
