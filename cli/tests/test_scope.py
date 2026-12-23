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


@pytest.mark.parametrize("answer,code", [
    (httpx.Response(503, json={"detail": "Busy"}), "unavailable"),
    (httpx.Response(404, json={"detail": "Not Found"}), "not_found"),
    (httpx.Response(404, html="<html>no such page</html>"), "not_the_api"),
    (httpx.ReadTimeout("slow"), "timeout"),
])
def test_an_unchecked_project_is_not_used(ask, monkeypatch, answer, code):
    """Whose it is isn't known, so nothing goes there; the error is the
    server's or the proxy's own, not "no longer exists"."""
    from test_scope_table import Server

    real, asked = Server.__call__, []

    def serve(self, request):
        if request.url.path != "/api/projects/p-app":
            return real(self, request)
        asked.append(1)
        if isinstance(answer, Exception):
            raise answer
        return answer

    monkeypatch.setattr(Server, "__call__", serve)
    for args in (["issue", "list"], ["issue", "create", "A title"]):
        asked.clear()
        said = ask([("folder", ("team-eng", "p-app"))], *args)
        assert said["error_code"] == code and "saved project" not in said["error"]
        assert ask.server.listed == [] and len(asked) == 1


def test_a_scoped_key_whose_saved_project_is_gone(ask, monkeypatch):
    """`project use` could not put that right."""
    from test_scope_table import CALLERS

    teams, _, me = CALLERS["agent of APP"]
    monkeypatch.setitem(CALLERS, "agent of APP", (teams, [], me))
    said = ask([("folder", ("team-eng", "p-app"))], "issue", "list", caller="agent of APP")
    assert said["error_code"] == "scoped_project_gone"


@pytest.mark.parametrize("row,shown", [
    ([("folder", ("team-eng", "p-run"))], ("team-eng", "p-run")),
    ([("CHAOTIC_TEAM", ("team-ops", None)), ("folder", ("team-eng", "p-app"))], ("team-ops", None)),
])
def test_config_show_says_what_is_set(ask, monkeypatch, row, shown):
    """Usable or not, and without asking whose the project is."""
    monkeypatch.setattr(ask.main.client, "get_project", None, raising=False)
    said = ask(row, "config", "show")
    assert (said["team_id"], said["project_id"]) == shown


def test_sprint_update_by_name_needs_the_project(ask):
    assert ask(RUN_IN_ENG, "sprint", "update", "current", "--name", "X")["error_code"] == "stale_current_project"


def test_a_scoped_keys_document_goes_to_its_project(ask, monkeypatch):
    made = []
    monkeypatch.setattr(ask.main.client, "create_document",
                        lambda *a, **kw: made.append(kw.get("project_id")) or {"id": "d-1", "title": "T"}, raising=False)
    ask([("folder", ("team-eng", None))], "doc", "create", "T", caller="agent of APP")
    assert made == ["p-app"]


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


def test_await_with_a_refused_key(waits, monkeypatch):
    from cli import main

    def refuse(**kw):
        raise main.APIError("Invalid API key", 401)

    monkeypatch.setattr(main.client, "get_teams", refuse, raising=False)
    code, said = waits([], "team")
    assert code == 1 and said.startswith("await: ") and "Traceback" not in said


def test_await_tries_a_busy_server_again(waits, monkeypatch):
    from cli import main
    from cli.commands import await_cmd

    real, tries = main.client.get_me, []

    def busy_once(**kw):
        tries.append(1)
        if len(tries) == 1:
            raise main.APIError("Busy", 503)
        return real(**kw)

    monkeypatch.setattr(main.client, "get_me", busy_once, raising=False)
    monkeypatch.setattr(await_cmd.time, "sleep", lambda s: None)
    assert waits([("folder", ("team-eng", None))], "issues", caller="agent of APP") == ("team-eng", "p-app")


def test_await_signed_out(waits, monkeypatch):
    from cli import main
    monkeypatch.setattr(main, "has_credential", lambda: False)
    code, said = waits([("folder", ("team-eng", "p-app"))], "issues")
    assert code == 1 and said.startswith("await: Not authenticated.")


@pytest.mark.parametrize("status,signed_in,code", [(401, False, "not_authenticated"), (503, True, "unavailable")])
def test_status_does_not_call_a_refused_key_signed_in(ask, monkeypatch, status, signed_in, code):
    """CHT-2284."""
    def refuse(**kw):
        raise ask.main.APIError("Invalid API key", status)

    monkeypatch.setattr(ask.main.client, "get_me", refuse, raising=False)
    said = ask([("folder", ("team-eng", "p-app"))], "status")
    assert (said["authenticated"], said["user"], said["user_error_code"]) == (signed_in, None, code)


def test_mcp_tools_can_name_a_project_while_the_saved_one_is_wrong(ask):
    import asyncio

    from chaotic_mcp_tools import ToolInputError
    from cli.mcp_backend import RestBackend

    ask.world("in both teams", RUN_IN_ENG)
    backend = RestBackend()
    with pytest.raises(ToolInputError) as refused:
        asyncio.run(backend.resolve_project(None, None))
    assert refused.value.error_code == "stale_current_project"
    assert str(refused.value).endswith("Or pass `project` with one of this team's.")
    assert asyncio.run(backend.resolve_project("APP", None)) == ("p-app", "team-eng")


@pytest.mark.parametrize("row", [
    [("CHAOTIC_TEAM", ("team-eng", None)), ("folder", ("team-eng", "p-app"))],
    [("folder", (None, "p-app"))],
])
@pytest.mark.parametrize("answer", [
    httpx.Response(503, json={"detail": "Busy"}), httpx.Response(404, json={"detail": "Not Found"}),
    httpx.ReadTimeout("slow"),
])
def test_a_failed_check_stops_only_what_uses_the_project(ask, monkeypatch, row, answer):
    """CHT-2571: `project use`, the way out, among the others."""
    from test_scope_table import Server

    real = Server.__call__

    def serve(self, request):
        if request.url.path != "/api/projects/p-app":
            return real(self, request)
        if isinstance(answer, Exception):
            raise answer
        return answer

    monkeypatch.setattr(Server, "__call__", serve)
    caller = "in ENG only"
    for args in (["doc", "list", "--all"], ["project", "list"], ["team", "show"], ["project", "use", "OTH"],
                 ["doc", "list", "--project", "OTH"]):
        ask(row, *args, caller=caller)
        assert ask.result.exit_code == 0, (args, ask.result.output)
    ask(row, "issue", "list", caller=caller)
    assert ask.result.exit_code == 1 and ask.server.listed == []


def test_status_says_what_a_server_error_is_about(ask, monkeypatch):
    def busy(*a, **kw):
        raise ask.main.APIError("Busy", 503)

    monkeypatch.setattr(ask.main.client, "get_project", busy, raising=False)
    monkeypatch.setattr(ask.main.client, "get_me", lambda **kw: {"id": "u-1", "name": "Ada", "email": "a@example.com"},
                        raising=False)
    ask.world("in both teams", [("folder", ("team-eng", "p-app"))])
    said = CliRunner().invoke(ask.main.cli, ["status"])
    assert "Project: could not be looked up. Busy" in said.output
