"""Who looks after a file (CHT-2454): the matching rule both MCP servers and
the CLI share, and `chaotic owner`."""
import json
import subprocess
from unittest.mock import MagicMock

import pytest

from chaotic_mcp_tools import owners as rule


def _owner(name, builds=(), reviews=(), here=True, asleep=False, said=None):
    return {"user_id": f"id-{name}", "user": {"name": name}, "rule": said, "builds": list(builds),
            "reviews": list(reviews), "here": here, "asleep": asleep}


def _names(rows):
    return [r["name"] for r in rows]


class TestPaths:
    @pytest.mark.parametrize("pattern, path, hit", [
        ("src/inbox.py", "src/inbox.py", True),
        ("src/inbox.py", "src/inbox.pyi", False),
        ("src", "src/a/b.py", True),
        ("src", "srcs/a.py", False),
        ("a", "b/a", False),
        ("src/*.py", "src/a.py", True),
        ("src/*.py", "src/a/b.py", False),
        ("src/*", "src/a/b.py", True),
        ("src/ritual_*", "src/ritual_service.py", True),
        ("**/*.sql", "a.sql", True),
        ("**/*.sql", "x/y/a.sql", True),
        ("x/**/a.py", "x/a.py", True),
        ("x/**/a.py", "x/1/2/a.py", True),
        ("x/**/a.py", "y/1/a.py", False),
        ("**", "anything/at/all", True),
        ("a[b].py", "a[b].py", True),
        ("a[b].py", "ab.py", False),
    ])
    def test_matches(self, pattern, path, hit):
        assert rule.matches(pattern, path) is hit

    def test_a_hostile_pattern_is_quick(self):
        assert not rule.matches("/".join(["**", "*a" * 100] * 2), "/".join(["a" * 200 + "b"] * 50))

    @pytest.mark.parametrize("given, kept", [
        ("./src/", "src"), ("/src//a", "src/a"), (".", "**"), ("/", "**"), (" a b ", "a b"),
    ])
    def test_clean(self, given, kept):
        assert rule.clean_path(given) == kept

    @pytest.mark.parametrize("bad", ["", "  ", "..", "a/../b", "a\x1bb", "x" * 301])
    def test_a_path_that_names_nothing(self, bad):
        with pytest.raises(ValueError):
            rule.clean_path(bad)


class TestWho:
    def test_the_more_specific_builder_has_it(self):
        owners = [_owner("Cable", ["cli/src"]), _owner("Ada", ["cli/src/system.py"])]
        found = rule.for_paths(owners, ["cli/src/system.py", "cli/src/main.py", "README.md"])
        assert [(r["name"], r["paths"]) for r in found["builds"]] == [
            ("Ada", ["cli/src/system.py"]), ("Cable", ["cli/src/main.py"])]
        assert found["nobody"] == ["README.md"] and found["shared"] == []

    @pytest.mark.parametrize("more, less", [("src/a/*", "src/a"), ("src/inbox_*", "src"), ("a.py", "**/a.py"), ("src", "**")])
    def test_what_counts_as_more_specific(self, more, less):
        assert rule.specificity(more) > rule.specificity(less)

    def test_equal_claims_are_said_not_guessed(self):
        found = rule.for_paths([_owner("Ada", ["src"]), _owner("Bob", ["src"])], ["src/a"])
        assert found["shared"] == [{"path": "src/a", "names": ["Ada", "Bob"]}]
        assert _names(found["builds"]) == ["Ada", "Bob"] and found["nobody"] == []

    def test_reviewers_are_any_number_and_never_the_builder(self):
        owners = [_owner("Ada", ["src"], ["src"]), _owner("Bob", [], ["src/*.sql"]), _owner("Cy", [], ["**"])]
        found = rule.for_paths(owners, ["src/a.sql", "docs/x"])
        assert _names(found["reviews"]) == ["Cy", "Bob"]
        assert found["nobody"] == ["docs/x"], "a reviewed file still has no builder"

    def test_an_owner_who_left_looks_after_nothing(self):
        gone = _owner("Ada", ["src"], here=False)
        assert rule.for_paths([gone], ["src/a"])["nobody"] == ["src/a"]
        assert rule.for_paths([gone, _owner("Bob", ["**"])], ["src/a"])["builds"][0]["name"] == "Bob"
        assert rule.overlaps([gone, _owner("Bob", ["src"])]) == []

    def test_overlaps(self):
        found = rule.overlaps([_owner("Cable", ["cli", "docs"]), _owner("Ada", ["cli/system.py", "docs"]), _owner("Bob", ["web"])])
        assert [(o["path"], o["name"], o["inside_name"], o["shared"]) for o in found] == [
            ("docs", "Cable", "Ada", True), ("cli/system.py", "Ada", "Cable", False)]

    def test_folders_stand_for_their_files_only_when_all_of_them_are_meant(self):
        every = ["docs/a", "docs/deep/b", "src/a", "src/b", "x"]
        assert rule.folders(["docs/a", "docs/deep/b", "src/a", "x"], every) == ["docs/", "src/a", "x"]
        assert rule.folders([], every) == []

    def test_find_owner(self):
        owners = [_owner("Ada"), _owner("Bob", here=False), _owner("Cy"), _owner("cy")]
        owners[3]["user_id"] = "other"
        assert rule.find_owner(owners, "bob")["user_id"] == "id-Bob"
        assert rule.find_owner(owners, "Cy") is None and rule.find_owner(owners, "nobody") is None


OWNERS = [
    _owner("Cable", ["cli"], said="the command line [bold]"),
    _owner("Ada", ["cli/system.py"], ["**/*.sql"], asleep=True, said="nothing is lost"),
    _owner("Gone", ["web"], here=False),
]


@pytest.fixture
def client(patched_client, patched_auth, patched_project):
    from cli.main import client

    client.get_projects = MagicMock(return_value=[{"id": "p1", "key": "ENG", "name": "Engine"}])
    client.get_owners = MagicMock(return_value=OWNERS)
    client.set_owner = MagicMock(return_value=OWNERS[1])
    client.clear_owner = MagicMock(return_value=None)
    client.get_me = MagicMock(return_value={"id": "id-Ada", "name": "Ada"})
    return client


@pytest.fixture
def repo(tmp_path, monkeypatch):
    def git(*args):
        subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@example.com", *args], cwd=tmp_path, check=True,
                       capture_output=True)

    for name in ("cli/system.py", "cli/main.py", "docs/a b.md", "docs/c.md", "web/x.js"):
        (tmp_path / name).parent.mkdir(exist_ok=True)
        (tmp_path / name).write_text(name * 20)
    git("init", "-q")
    git("add", ".")
    git("commit", "-qm", "one")
    git("mv", "cli/main.py", "docs/main.py")
    git("commit", "-qm", "two")
    monkeypatch.chdir(tmp_path)
    return tmp_path


def _run(cli_runner, *args, code=0):
    from cli.main import cli

    result = cli_runner.invoke(cli, ["owner", *args])
    assert result.exit_code == code, result.output
    return result.output


class TestCommands:
    def test_list(self, cli_runner, client):
        out = _run(cli_runner, "list")
        assert "Cable: the command line [bold]\n  builds  cli\n" in out
        assert "Ada (asleep): nothing is lost\n  builds  cli/system.py\n  reviews  **/*.sql\n" in out
        assert "Gone: no rule said  No longer here, so nobody looks after this." in out
        assert "cli/system.py: Ada has it, inside Cable's cli" in out
        assert json.loads(_run(cli_runner, "list", "--json"))["overlaps"][0]["name"] == "Ada"

    def test_list_says_how_to_begin(self, cli_runner, client):
        client.get_owners.return_value = []
        assert "chaotic owner set me" in _run(cli_runner, "list")

    def test_show(self, cli_runner, client):
        for who in ("ada", "me"):
            assert "nothing is lost" in _run(cli_runner, "show", who)
        assert json.loads(_run(cli_runner, "show", "Gone", "--json"))["here"] is False

    def test_a_change_names_a_renamed_file_under_both_names(self, cli_runner, client, repo):
        found = json.loads(_run(cli_runner, "for", "--range", "HEAD~1..HEAD", "--json"))
        assert [(r["name"], r["paths"]) for r in found["builds"]] == [("Cable", ["cli/main.py"])]
        assert found["nobody"] == ["docs/main.py"]

    def test_a_range_that_is_not_one(self, cli_runner, client, repo):
        assert "--range takes commits" in _run(cli_runner, "for", "--range=--output=x", code=2)
        assert "nope" in _run(cli_runner, "for", "--range", "nope..HEAD", code=1)

    def test_all(self, cli_runner, client, repo):
        out = _run(cli_runner, "for", "--all")
        assert "Ada (asleep) builds 1 file: nothing is lost" in out
        assert "Nobody builds 4 files:\n  docs/\n  web/\n" in out

    def test_paths_are_from_where_you_are(self, cli_runner, client, repo, monkeypatch):
        monkeypatch.chdir(repo / "cli")
        found = json.loads(_run(cli_runner, "for", "system.py", "new.py", "../docs", "--json"))
        assert {r["name"]: r["paths"] for r in found["builds"]} == {"Ada": ["cli/system.py"], "Cable": ["cli/new.py"]}
        assert found["nobody"] == ["docs/a b.md", "docs/c.md", "docs/main.py"]

    def test_outside_a_checkout_paths_are_as_typed(self, cli_runner, client, tmp_path, monkeypatch):
        monkeypatch.chdir(tmp_path)
        assert "Cable builds 1 file" in _run(cli_runner, "for", "./cli/x.py")
        assert "not one" in _run(cli_runner, "for", "--all", code=2)

    def test_one_way_to_say_which_files(self, cli_runner, client):
        assert "Say which files" in _run(cli_runner, "for", code=2)
        assert "Say which files" in _run(cli_runner, "for", "a", "--all", code=2)

    def test_set_sends_only_what_was_passed(self, cli_runner, client):
        _run(cli_runner, "set", "me", "--builds", "./a/", "--builds", "b")
        client.set_owner.assert_called_with("test-project-123", "id-Ada", builds=["a", "b"])
        _run(cli_runner, "set", "me", "--rule", "", "--reviews", "", "--project", "ENG")
        client.set_owner.assert_called_with("p1", "id-Ada", rule="", reviews=[])
        assert "Say what they look after" in _run(cli_runner, "set", "me", code=2)
        assert "leaves the repository" in _run(cli_runner, "set", "me", "--builds", "../x", code=2)

    def test_clear(self, cli_runner, client):
        assert "Gone looks after nothing" in _run(cli_runner, "clear", "Gone", "--project", "ENG")
        client.clear_owner.assert_called_with("p1", "id-Gone")
