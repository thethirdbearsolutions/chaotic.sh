"""Which team and project a command is for: the whole table (CHT-2543).

Every source on its own, and every pair that disagrees, for three callers,
through the command line and through ``chaotic mcp``. ``scope_table.txt``
is the answer; a change there is a change in what people's commands act
on. To write it again after a deliberate one:

    WRITE_SCOPE_TABLE=1 uv run pytest -q tests/test_scope_table.py
"""
import asyncio
import itertools
import json
import os
from pathlib import Path

import httpx
import pytest
from click.testing import CliRunner

from chaotic_mcp_tools import BackendError, ToolInputError
from cli import config, scope

TABLE = Path(__file__).with_name("scope_table.txt")

TEAMS = {
    "team-eng": {"id": "team-eng", "key": "ENG", "name": "Engineering"},
    "team-ops": {"id": "team-ops", "key": "OPS", "name": "Operations"},
}
PROJECTS = {
    "p-app": {"id": "p-app", "team_id": "team-eng", "key": "APP", "name": "App"},
    "p-oth": {"id": "p-oth", "team_id": "team-eng", "key": "OTH", "name": "Other"},
    "p-run": {"id": "p-run", "team_id": "team-ops", "key": "RUN", "name": "Runbooks"},
}
CALLERS = {
    # name: (teams they see, projects they see, /auth/me)
    "in both teams": (["team-eng", "team-ops"], list(PROJECTS), {"id": "u-1", "is_agent": False}),
    "in ENG only": (["team-eng"], ["p-app", "p-oth"], {"id": "u-2", "is_agent": False}),
    "agent of APP": (["team-eng"], ["p-app"], {
        "id": "a-1", "is_agent": True, "agent_team_id": "team-eng", "agent_project_id": "p-app"}),
}
# Each source, with the choices it can hold: (team, project).
SOURCES = {
    "--project": [(None, "p-app"), (None, "p-run")],
    "CHAOTIC_TEAM": [("team-eng", None), ("team-ops", None)],
    "CHAOTIC_PROJECT": [(None, "p-app"), (None, "p-run")],
    "folder": [("team-eng", None), ("team-ops", None), (None, "p-app"), (None, "p-run"),
               ("team-eng", "p-app"), ("team-ops", "p-run"), ("team-eng", "p-run"), ("team-eng", "p-deleted")],
    "own file": [("team-eng", None), ("team-ops", None), (None, "p-oth"), (None, "p-run"),
                 ("team-eng", "p-oth"), ("team-ops", "p-run"), ("team-eng", "p-run")],
}


def _key(row_id):
    row = TEAMS.get(row_id) or PROJECTS.get(row_id)
    return row["key"] if row else "gone"


def _label(choice):
    source, (team, project) = choice
    return f"{source} {'/'.join(filter(None, [team and _key(team), project and _key(project)]))}"


def _rows():
    choices = [(s, c) for s, held in SOURCES.items() for c in held]
    yield ()
    yield from ((c,) for c in choices)
    for a, b in itertools.combinations(choices, 2):
        if a[0] != b[0] and a[1] != b[1]:
            yield (a, b)


class Server:
    """What the real one answers these callers: what it hides is missing."""

    def __init__(self, caller):
        self.teams, self.projects, self.me = CALLERS[caller]
        self.listed = []

    def __call__(self, request):
        path = request.url.path.removeprefix("/api")
        parts = path.strip("/").split("/")
        if path == "/teams":
            return httpx.Response(200, json=[TEAMS[t] for t in self.teams])
        if path == "/auth/me":
            return httpx.Response(200, json=self.me)
        if parts[0] == "projects":
            if parts[1] in self.projects:
                return httpx.Response(200, json=PROJECTS[parts[1]])
            return httpx.Response(404, json={"detail": "Project not found"})
        if parts[0] == "teams" and parts[1] not in self.teams:
            return httpx.Response(403, json={"detail": "Not authorized to access this team"})
        if parts[0] == "teams" and parts[2:] == ["projects"]:
            return httpx.Response(200, json=[
                PROJECTS[p] for p in self.projects if PROJECTS[p]["team_id"] == parts[1]])
        if parts[0] == "teams" and len(parts) == 2:
            return httpx.Response(200, json=TEAMS[parts[1]])
        if path in ("/issues", "/documents") or parts[2:] == ["documents"]:
            project = request.url.params.get("project_id")
            if not project and self.me.get("agent_project_id"):
                return httpx.Response(403, json={"detail": "Not authorized to access this team"})
            if project and project not in self.projects:
                return httpx.Response(404, json={"detail": "Project not found"})
            self.listed.append(project)
            return httpx.Response(200, json=[])
        raise AssertionError(f"unexpected {request.method} {path}")


@pytest.fixture
def world(tmp_path, monkeypatch):
    """A folder and a home of our own, and the real command line and
    client against `Server`."""
    import cli.main as m

    home, repo = tmp_path / "home", tmp_path / "repo"
    home.mkdir()
    repo.mkdir()
    (repo / ".git").mkdir()
    monkeypatch.chdir(repo)
    monkeypatch.setattr(config, "GLOBAL_CONFIG_DIR", home)
    monkeypatch.setattr(config, "_current_profile", None)
    monkeypatch.setenv("CHAOTIC_API_URL", "http://chaotic.test/api")
    monkeypatch.setenv("CHAOTIC_API_KEY", "ck_test")
    real = httpx.Client
    state = {}
    monkeypatch.setattr(httpx, "Client", lambda *a, **kw: real(transport=httpx.MockTransport(state["server"])))

    def arrange(caller, row):
        for name in ("CHAOTIC_TEAM", "CHAOTIC_PROJECT"):
            monkeypatch.delenv(name, raising=False)
        for file in (home / "config.json", repo / ".chaotic"):
            file.unlink(missing_ok=True)
        _new_process()
        state["server"] = Server(caller)
        flag = None
        for source, (team, project) in row:
            if source == "--project":
                flag = _key(project)
            elif source.startswith("CHAOTIC_"):
                monkeypatch.setenv(source, _key(team or project))
            else:
                saved = {"current_team": team, "current_project": project}
                file = repo / ".chaotic" if source == "folder" else home / "config.json"
                file.write_text(json.dumps({k: v for k, v in saved.items() if v}))
        return state["server"], flag

    arrange.main = m
    return arrange


def _new_process():
    """What a fresh `chaotic` starts with: nothing remembered."""
    for memo in (scope._only_teams, scope._process_teams, scope._process_projects, scope._key_projects,
                 scope._known_me, scope._env_teams, scope._env_projects, scope._env_project_teams,
                 scope._env_failures, scope._saved_projects, scope._key_projects_gone):
        memo.clear()


def _where(team, project):
    """The team gone by, and the project read, flagged when it is another
    team's."""
    crossed = "" if not project or project not in PROJECTS or PROJECTS[project]["team_id"] == team else "  <- ANOTHER TEAM'S"
    return f"{_key(team)}/{_key(project)}{crossed}"


def _by_command(world, caller, row):
    server, flag = world(caller, row)
    args = ["doc", "list", "--project", flag] if flag else ["issue", "list"]
    result = CliRunner().invoke(world.main.cli, [*args, "--json"])
    if result.exit_code == 0:
        return _where(world.main.get_current_team(), server.listed[-1])
    return f"({json.loads(result.stdout)['error_code']})"


def _by_tool(world, caller, row):
    from cli.mcp_backend import RestBackend

    _, flag = world(caller, row)
    try:
        project, team = asyncio.run(RestBackend().resolve_project(flag, None))
    except (ToolInputError, BackendError) as e:
        return f"({getattr(e, 'error_code', None) or 'tool_input'})"
    return _where(team, project)


def _table(world):
    lines = []
    for row in _rows():
        lines.append(" + ".join(map(_label, row)) or "nothing chosen")
        for caller in CALLERS:
            command, tool = _by_command(world, caller, row), _by_tool(world, caller, row)
            lines.append(f"    {caller:14} {command}" + ("" if tool == command else f"   mcp: {tool}"))
    return "\n".join(lines) + "\n"


def test_every_source_alone_and_every_pair_that_disagrees(world):
    now = _table(world)
    if os.environ.get("WRITE_SCOPE_TABLE"):
        TABLE.write_text(now)
    assert now == TABLE.read_text()
