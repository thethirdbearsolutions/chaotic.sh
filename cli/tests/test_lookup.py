"""chaotic_mcp_tools.lookup: what a value means (CHT-2486)."""
from types import SimpleNamespace

import pytest
from chaotic_mcp_tools import lookup
from chaotic_mcp_tools.names import Teammate, find

DOCS = [{"id": "aa11", "title": "Plan"}, {"id": "aa22", "title": "aa11"}, {"id": "bb33", "title": None}]
SPRINTS = [{"id": f"s-{n}", "name": f"Sprint {n}"} for n in (1, 2, 12)]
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
