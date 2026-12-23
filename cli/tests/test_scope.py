"""What a refusal to choose a team or project says, and what still works
meanwhile (CHT-2543). Which one is chosen is test_scope_table.py."""
import json

import httpx
import pytest
from click.testing import CliRunner

from cli import scope
from test_scope_table import PROJECTS, _new_process, world  # noqa: F401 - a fixture

RUN_IN_ENG = [("folder", ("team-eng", "p-run"))]


@pytest.fixture
def ask(world):  # noqa: F811
    def run(row, *args, caller="in both teams", keep=False):
        if not keep:
            run.server, _ = world(caller, row)
        run.result = CliRunner().invoke(world.main.cli, [*args, "--json"])
        return json.loads(run.result.stdout)

    run.main = world.main
    return run


def test_a_saved_project_of_another_team_says_whose_and_where(ask):
    said = ask(RUN_IN_ENG, "issue", "list")
    assert said == {
        "error": "Your saved project, Runbooks (RUN) in ./.chaotic, is in team Operations (OPS), but the current "
                 "team is Engineering (ENG). Run 'chaotic project use <key>' to choose one of this team's, or run "
                 "'chaotic team use OPS' to work in that one.",
        "error_code": "stale_current_project",
    }
    assert ask.result.exit_code == 1


@pytest.mark.parametrize("args", [
    ("issue", "create", "A title"), ("doc", "create", "A title"), ("sprint", "close"), ("doc", "list"),
    ("issue", "search", "x"), ("epic", "create", "A title"), ("project", "update", "--name", "New"),
])
def test_nothing_is_read_from_or_written_to_another_team(ask, args):
    """`Server` fails the test on any request it does not know, a write
    among them."""
    assert ask(RUN_IN_ENG, *args)["error_code"] == "stale_current_project"
    assert ask.server.listed == []


def test_a_saved_project_that_is_gone(ask):
    said = ask([("folder", ("team-eng", "p-deleted"))], "issue", "list")
    assert said["error_code"] == "stale_current_project"
    assert "in ./.chaotic, no longer exists or isn't one this key can see" in said["error"]


@pytest.mark.parametrize("args", [("project", "list"), ("project", "use", "APP"), ("project", "show", "APP")])
def test_the_way_out_of_a_wrong_project_stays_open(ask, args):
    ask(RUN_IN_ENG, *args)
    assert ask.result.exit_code == 0, ask.result.output


def test_status_says_so_too(ask):
    said = ask(RUN_IN_ENG, "status")
    assert ask.result.exit_code == 0
    assert (said["team_id"], said["project_id"], said["project_error_code"]) == (
        "team-eng", None, "stale_current_project")
    assert said["project_config_file"].endswith("/.chaotic")


def test_a_server_that_cant_answer_refuses_nothing(ask, monkeypatch):
    def down(*a, **kw):
        raise httpx.ReadTimeout("slow")

    row = [("folder", ("team-eng", "p-app"))]
    monkeypatch.setattr(ask.main.client, "get_project", down, raising=False)
    ask(row, "issue", "list")
    assert ask.server.listed == ["p-app"]


def test_a_variable_that_names_no_project_stops_only_what_reads_it(ask):
    row = [("CHAOTIC_PROJECT", (None, "p-run"))]
    ask(row, "project", "list", caller="agent of APP")
    assert ask.result.exit_code == 0, ask.result.output
    said = ask(row, "issue", "list", caller="agent of APP")
    assert said == {
        "error": "CHAOTIC_PROJECT='RUN': This API key is scoped to project 'App' (APP); 'RUN' is not accessible to it.",
        "error_code": "project_env_unmatched",
    }


def test_a_project_in_another_team_is_pointed_to(ask):
    said = ask([("folder", ("team-eng", None))], "doc", "list", "--project", "run")
    assert said == {
        "error": "Project 'run' not found in this team. Available: App (APP), Other (OTH). "
                 "Runbooks (RUN) is in team Operations (OPS): run 'chaotic team use OPS' first.",
        "error_code": "project_not_found",
    }
    said = ask([("CHAOTIC_TEAM", ("team-eng", None))], "doc", "list", "--project", "RUN")
    assert said["error"].endswith("set CHAOTIC_TEAM=OPS first.")


def test_a_long_running_server_sees_a_project_deleted_and_made_again(ask, monkeypatch):
    """CHT-2288: what a variable names is good for LOOKUP_TTL."""
    now = [1000.0]
    monkeypatch.setattr(scope, "_clock", lambda: now[0])
    ask([("CHAOTIC_PROJECT", (None, "p-app"))], "issue", "list", caller="in ENG only")
    remade = {**PROJECTS["p-app"], "id": "p-app-2"}
    monkeypatch.setitem(PROJECTS, "p-app-2", remade)
    ask.server.projects = ["p-app-2", "p-oth"]
    assert ask.main.get_current_project() == "p-app"
    now[0] += scope.LOOKUP_TTL
    assert ask.main.get_current_project() == "p-app-2"


def test_a_gone_scoped_project_is_not_asked_about_on_every_call(ask, monkeypatch):
    """CHT-2288, the other half."""
    now, asked = [1000.0], []
    monkeypatch.setattr(scope, "_clock", lambda: now[0])
    ask([], "status", caller="agent of APP")
    _new_process()
    ask.server.projects = []
    real = ask.main.client.get_me
    monkeypatch.setattr(ask.main.client, "get_me", lambda **kw: asked.append(1) or real(**kw), raising=False)
    for _ in range(3):
        with pytest.raises(ask.main.ScopedProjectGone):
            scope.key_project()
    assert len(asked) == 1
    now[0] += scope.LOOKUP_TTL
    with pytest.raises(ask.main.ScopedProjectGone):
        scope.key_project()
    assert len(asked) == 2
