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

    run.main, run.world = world.main, world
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
    """CHT-2285."""
    row = [("CHAOTIC_PROJECT", (None, "p-run"))]
    for args in (["project", "list"], ["team", "show"], ["doc", "list", "--all"]):
        ask(row, *args, caller="agent of APP")
        assert ask.result.exit_code == 0, (args, ask.result.output)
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


@pytest.fixture
def waits(ask, monkeypatch):
    """Runs an `await` command: where it waits, or how it ends."""
    from cli.commands import await_cmd

    def run(row, *args, caller="in both teams"):
        waited = []
        monkeypatch.setattr(await_cmd, "_await_event", lambda **kw: waited.append((kw["team_id"], kw["project_id"])))
        ask.server, _ = ask.world(caller, row)
        result = CliRunner().invoke(ask.main.cli, ["await", *args])
        return waited[0] if waited else (result.exit_code, result.stderr.strip())

    return run


@pytest.mark.parametrize("row,args,caller,expected", [
    # Nothing chosen: what any other command would use, else a usage error.
    ([], ["team"], "in ENG only", ("team-eng", None)),
    ([], ["issues"], "agent of APP", ("team-eng", "p-app")),
    ([], ["team"], "agent of APP", ("team-eng", "p-app")),
    ([("CHAOTIC_PROJECT", (None, "p-run"))], ["project"], "in both teams", ("team-ops", "p-run")),
    ([("folder", ("team-eng", None))], ["issues"], "in both teams",
     (2, "await: No current project. Run 'chaotic project use <key>' first.")),
    ([], ["team"], "in both teams",
     (2, "await: No team selected, and this key has access to several teams (Engineering (ENG), Operations (OPS)). "
         "Run 'chaotic team use <key>', or set CHAOTIC_TEAM=<key>.")),
])
def test_await_waits_where_other_commands_work(waits, row, args, caller, expected):
    assert waits(row, *args, caller=caller) == expected


def test_await_refuses_a_choice_that_cant_be_used(waits):
    code, said = waits(RUN_IN_ENG, "issues")
    assert code == 1 and said.startswith("await: Your saved project, Runbooks (RUN) in ./.chaotic, is in team")


def test_await_signed_out(waits, monkeypatch):
    from cli import main
    monkeypatch.setattr(main, "has_credential", lambda: False)
    code, said = waits([("folder", ("team-eng", "p-app"))], "issues")
    assert code == 1 and said.startswith("await: Not authenticated.")


@pytest.mark.parametrize("status,signed_in,code", [(401, False, "unauthorized"), (503, True, "server_error")])
def test_status_does_not_call_a_refused_key_signed_in(ask, monkeypatch, status, signed_in, code):
    """CHT-2284."""
    def refuse(**kw):
        raise ask.main.APIError("Invalid API key", status)

    monkeypatch.setattr(ask.main.client, "get_me", refuse, raising=False)
    said = ask([("folder", ("team-eng", "p-app"))], "status")
    assert (said["authenticated"], said["user"], said["user_error_code"]) == (signed_in, None, code)
