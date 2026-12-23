"""chaotic_mcp_tools.lookup: what a value means (CHT-2486)."""
from types import SimpleNamespace

import pytest
from chaotic_mcp_tools import lookup
from chaotic_mcp_tools.names import Teammate, find

DOCS = [{"id": "aa11", "title": "Plan"}, {"id": "aa22", "title": "aa11"}, {"id": "bb33", "title": None}]
SPRINTS = [{"id": f"s-{n}", "name": f"Sprint {n}"} for n in (1, 2, 12)]
LABELS = [{"id": "l-1", "name": "Bug"}, {"id": "l-2", "name": "bug"}, {"id": "m-3", "name": "Docs"}]
PROJECTS = [{"id": "p-1", "name": "OPS", "key": "APP"}, {"id": "p-2", "name": "Ops", "key": "OPS"}]


@pytest.mark.parametrize("find_one,rows,value,found", [
    (lookup.find_document, DOCS, "aa11", "aa11"),  # an id before a title
    (lookup.find_document, DOCS, "PLAN", "aa11"),
    (lookup.find_document, DOCS, "bb", "bb33"),
    (lookup.find_sprint, SPRINTS, "1", "s-1"),  # not Sprint 12
    (lookup.find_sprint, SPRINTS, " sprint 2 ", "s-2"),
    (lookup.find_sprint, SPRINTS, "12", "s-12"),
    (lookup.find_project, PROJECTS, "ops", "p-2"),  # a key before a name
    (lookup.find_project, PROJECTS, "p-1", "p-1"),
    (lookup.find_label, LABELS, " DOCS ", "m-3"),
    (lookup.find_label, LABELS, "l-2", "l-2"),
    (lookup.find_label, LABELS, "m", "m-3"),
])
def test_finds(find_one, rows, value, found):
    assert find_one(rows, value)["id"] == found
    assert find_one([SimpleNamespace(**r) for r in rows], value).id == found


@pytest.mark.parametrize("find_one,rows,value,message", [
    (lookup.find_document, DOCS, "aa", "Ambiguous document ID prefix 'aa'. Matches: Plan (id=aa11), aa11 (id=aa22)."),
    (lookup.find_document, DOCS, "x", "No document found matching 'x'."),
    (lookup.find_document, DOCS, "", "No document found matching ''."),
    (lookup.find_sprint, SPRINTS, "9", "Sprint '9' not found in this project. Sprints here: Sprint 1, Sprint 2, Sprint 12."),
    (lookup.find_sprint, [], "9", "Sprint '9' not found in this project. Sprints here: none."),
    (lookup.find_project, PROJECTS, "x", "Project 'x' not found in this team. Available: OPS (APP), Ops (OPS)."),
    # However it is typed: which of the two was meant is a guess (CHT-2231).
    (lookup.find_label, LABELS, "bug", "Ambiguous label name 'bug'. Matches: Bug (id=l-1), bug (id=l-2)."),
    (lookup.find_label, LABELS, "BUG", "Ambiguous label name 'BUG'. Matches: Bug (id=l-1), bug (id=l-2)."),
    (lookup.find_label, LABELS, "x", "Label 'x' not found in this team. Available: Bug, Docs, bug."),
    (lookup.find_label, LABELS, " ", "A label name or id is blank."),
    (lookup.find_label, [], "x", "No labels exist in this team yet."),
])
def test_refuses(find_one, rows, value, message):
    with pytest.raises(lookup.LookupFailed) as refused:
        find_one(rows, value)
    assert str(refused.value) == message


def test_a_refusal_lists_only_so_many():
    many = [{"id": str(n), "name": f"Sprint {n}"} for n in range(30)]
    with pytest.raises(lookup.LookupFailed, match="Sprint 19 and 10 more"):
        lookup.find_sprint(many, "nope")


def test_a_whole_name_as_a_handle():
    bob = Teammate(id="1", name="Bob Example", handle="bob")
    assert find([bob], "@bob-example") == find([bob], "bob-example") == find([bob], "@bob") == [bob]
    assert find([bob], "@") == []
    other = Teammate(id="2", name="Someone", handle="bob-example")
    assert find([bob, other], "@bob-example") == [other]  # the handle shown wins


def test_a_handle_is_the_one_the_server_makes():
    from chaotic_mcp_tools.names import folded_handle
    assert folded_handle("José  Díaz (Mac)") == "jose-diaz-mac"


@pytest.mark.parametrize("args", [
    ["issue", "create", "T", "--label", "bug"], ["epic", "create", "T", "--label", "bug"],
    ["issue", "update", "APP-1", "--label", "bug"], ["issue", "update", "APP-1", "--remove-label", "bug"],
])
def test_no_command_guesses_between_labels(args, monkeypatch):
    """CHT-2231: create took the first, update the last."""
    from unittest.mock import MagicMock

    from click.testing import CliRunner

    import cli.main as main

    client = MagicMock()
    client.get_labels.return_value = LABELS
    client.get_issue_by_identifier.return_value = {"id": "i-1", "identifier": "APP-1", "project_id": "p-1"}
    client.get_project.return_value = {"id": "p-1", "team_id": "t-1"}
    monkeypatch.setattr(main, "client", client)
    for name, value in (("get_token", "t"), ("get_current_team", "t-1"), ("get_current_project", "p-1")):
        monkeypatch.setattr(main, name, lambda value=value: value)
    result = CliRunner().invoke(main.cli, args)
    assert result.exit_code == 1 and "Ambiguous label name 'bug'" in result.stderr
    for write in (client.create_issue, client.update_issue, client.add_label_to_issue, client.remove_label_from_issue):
        write.assert_not_called()


@pytest.mark.parametrize("project,found", [("p-1", "a-1"), ("p-2", "a-2"), (None, "refused")])
def test_a_name_means_the_agent_who_can_have_the_work(project, found, monkeypatch):
    """CHT-2495: two agents called Search, each confined to its project."""
    from unittest.mock import MagicMock

    import click

    import cli.main as main

    client = MagicMock()
    client.get_team_members.return_value = []
    client.get_team_agents.return_value = [
        {"id": f"a-{n}", "name": "Search", "agent_project_id": f"p-{n}"} for n in (1, 2)]
    monkeypatch.setattr(main, "client", client)
    try:
        assert main.resolve_assignee_id("search", "t-1", project) == found
    except click.ClickException as e:
        assert found == "refused" and "Search" in e.format_message()


NAMESAKES = {
    "eligible but idle": ([("a-1", "p-1", False), ("a-2", "p-2", True)], "a-1"),
    "one here, one idle, both elsewhere": ([("a-1", "p-2", False), ("a-2", "p-2", True)], "a-2"),
    "one for the whole team": ([("a-1", None, True), ("a-2", "p-2", True)], "a-1"),
}


@pytest.mark.parametrize("args", [
    ["issue", "assign", "APP-1", "Search"], ["issue", "update", "APP-1", "--assignee", "Search"],
    ["issue", "comment", "APP-1", "Yours", "--assign-to", "Search"],
])
@pytest.mark.parametrize("case", NAMESAKES)
def test_every_way_to_assign_picks_the_same_agent(args, case, monkeypatch):
    """In the issue's team, t-2, while another is current (CHT-2495)."""
    from unittest.mock import MagicMock

    from click.testing import CliRunner

    import cli.main as main

    agents, chosen = NAMESAKES[case]
    client = MagicMock()
    client.get_team_members.return_value = []
    client.get_team_agents.side_effect = lambda team: [
        {"id": i, "name": "Search", "agent_project_id": p, "is_active": here} for i, p, here in agents
    ] if team == "t-2" else []
    client.get_issue_by_identifier.return_value = {"id": "i-1", "identifier": "APP-1", "project_id": "p-1"}
    client.get_project.return_value = {"id": "p-1", "team_id": "t-2"}
    monkeypatch.setattr(main, "client", client)
    for name, value in (("get_token", "t"), ("get_current_team", "t-1"), ("get_current_project", "p-9")):
        monkeypatch.setattr(main, name, lambda value=value: value)
    result = CliRunner().invoke(main.cli, args)
    assert client.update_issue.call_args.kwargs == {"assignee_id": chosen}, result.output


def test_a_label_named_two_ways_is_added_once(monkeypatch):
    """CHT-1806, by id as well as by name."""
    from unittest.mock import MagicMock

    from click.testing import CliRunner

    import cli.main as main

    client = MagicMock()
    client.get_labels.return_value = [{"id": "l-3", "name": " Docs"}]
    client.get_issue_by_identifier.return_value = {"id": "i-1", "identifier": "APP-1", "project_id": "p-1"}
    monkeypatch.setattr(main, "client", client)
    for name, value in (("get_token", "t"), ("get_current_team", "t-1"), ("get_current_project", "p-1")):
        monkeypatch.setattr(main, name, lambda value=value: value)
    result = CliRunner().invoke(main.cli, ["issue", "update", "APP-1", "-l", "docs", "-l", "l-3", "-l", " DOCS "])
    client.add_label_to_issue.assert_called_once_with("i-1", "l-3")
    result = CliRunner().invoke(main.cli, ["issue", "update", "APP-1", "-l", "nope", "--title", "X"])
    assert "Nothing was updated." in result.stderr
    client.update_issue.assert_not_called()


def test_a_long_list_of_labels_says_where_the_rest_are(monkeypatch):
    import click

    from cli.commands import shared

    monkeypatch.setattr(shared, "fetch_all_labels", lambda team: [{"id": f"l{n}", "name": f"n{n}"} for n in range(30)])
    with pytest.raises(click.ClickException, match="and 10 more. 'chaotic label list' shows them all"):
        shared.resolve_label_id("x", "t-1")


@pytest.mark.parametrize("purpose,passed", [("assign", "p-1"), ("filter", None)])
def test_mcp_names_the_project_only_to_assign(purpose, passed, monkeypatch):
    import asyncio

    import cli.main as main
    from cli.mcp_backend import RestBackend

    asked = []
    monkeypatch.setattr(main, "get_token", lambda: "t")
    monkeypatch.setattr(main, "resolve_assignee_id", lambda *args: asked.append(args) or "a-1")
    asyncio.run(RestBackend().resolve_assignee("Search", "t-1", "p-1", purpose))
    assert asked == [("Search", "t-1", passed)]


def test_a_noted_error_keeps_its_code():
    from chaotic_mcp_tools import BackendError
    from chaotic_mcp_tools.errors import backend_error_payload
    from chaotic_mcp_tools.tools.issues import _with_note

    noted = _with_note(BackendError("Issue not found", 404, "Issue not found"), "", "nothing was posted")
    assert backend_error_payload(noted)["error_code"] == "issue_not_found"


def test_comment_that_cant_look_up_the_issues_team_says_nothing_happened(monkeypatch):
    from unittest.mock import MagicMock

    from click.testing import CliRunner

    import cli.main as main

    client = MagicMock()
    client.get_issue_by_identifier.return_value = {"id": "i-1", "identifier": "APP-1", "project_id": "p-1"}
    client.get_project.side_effect = main.APIError("Busy", 503, "Busy")
    monkeypatch.setattr(main, "client", client)
    monkeypatch.setattr(main, "get_token", lambda: "t")
    result = CliRunner().invoke(main.cli, ["issue", "comment", "APP-1", "Hi", "--assign-to", "Ada"])
    assert "Busy (nothing was assigned or posted)." in result.stderr
    client.create_comment.assert_not_called()
