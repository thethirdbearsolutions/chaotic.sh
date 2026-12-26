"""Who looks after a file (CHT-2454): the matching rule both MCP servers and
the CLI share, and `chaotic owner`."""
import itertools
import json
import re
import subprocess
from unittest.mock import MagicMock, patch

import pytest

from chaotic_mcp_tools import owners as rule
from run_away import assert_keeps_pace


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
        pattern = "/".join(["**", "*a" * rule.MAX_STARS] * 2)

        def almost(length):
            path = "/".join(["a" * length + "b"] * 50)
            return lambda: rule.matches(pattern, path)

        assert_keeps_pace(almost, 10, 300, power=0)
        assert not almost(300)()

    @pytest.mark.parametrize("given, kept", [
        ("./src/", "src"), ("/src//a", "src/a"), (".", "**"), ("/", "**"), (" a b ", "a b"),
        ("src/**", "src"), ("src/*", "src"), ("a/**/*", "a"), ("a/**/**/b", "a/**/b"), ("*", "**"), ("**/*", "**"),
        ("a*/*", "a*/*"), ("*/*", "*/*"), ("a***b", "a*b"), ("a/***/b", "a/**/b"),
    ])
    def test_clean(self, given, kept):
        assert rule.clean_path(given) == kept

    @pytest.mark.parametrize("bad", ["", "  ", "..", "a/../b", "a\x1bb", "x" * 301, "*a" * 11])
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

    @pytest.mark.parametrize("more, less", [("backend/app", "**/*_service.py"), ("b/a", "**/*_very_long_service.py"), ("src/inbox_*", "src"), ("a.py", "**/a.py"), ("src", "**")])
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

    def test_two_ways_to_write_a_folder_are_the_same_claim(self):
        owners = [_owner("Ada", [rule.clean_path("src/**")]), _owner("Bob", ["src"])]
        assert rule.for_paths(owners, ["src/x.py"])["shared"][0]["names"] == ["Ada", "Bob"]
        assert [o["shared"] for o in rule.overlaps(owners)] == [True]

    def test_overlaps_name_whoever_has_the_files(self):
        """Against every small pattern: the paths and the files agree."""
        names = ["a", "b", "*", "**", "a*"]
        patterns = {rule.clean_path("/".join(p)) for n in (1, 2, 3) for p in itertools.product(names, repeat=n)}
        files = ["/".join(p) for n in (1, 2, 3) for p in itertools.product(["a", "b", "ab"], repeat=n)]
        for one, two in itertools.combinations(sorted(patterns), 2):
            owners = [_owner("Ada", [one]), _owner("Bob", [two])]
            found = rule.for_paths(owners, files)
            both = {f for f in files if rule.matches(one, f) and rule.matches(two, f)}
            had = {r["name"]: both.intersection(r["paths"]) for r in found["builds"]}
            for met in rule.overlaps(owners):
                if met["shared"]:
                    assert had["Ada"] == had["Bob"] == both, (one, two)
                else:
                    assert had.get(met["name"], set()) == both and not had.get(met["inside_name"]), (one, two)

    def test_a_full_project_is_looked_up_not_tried_path_by_path(self):
        def crowd(owners):
            crew = [_owner(f"P{i}", [f"src/part{i}/dir{j}" for j in range(rule.MAX_PATHS)]) for i in range(owners)]
            files = [f"src/part{n % owners}/dir{n % 100}/x/file{n}.py" for n in range(owners * rule.MAX_FILES // 20)]
            return lambda: (rule.for_paths(crew, files), rule.overlaps(crew))

        assert_keeps_pace(crowd, 1, 20)
        assert len(crowd(20)()[0]["builds"]) == 20

    def test_stars_do_not_run_away_on_a_name_that_almost_matches(self):
        def almost(length):
            hostile = _owner("H", ["*a" * rule.MAX_STARS + str(n) for n in range(10)])
            # Another owner's path can be such a name as well as a file.
            crew = [hostile, _owner("P", ["a" * length + "b"])]
            return lambda: (rule.for_paths(crew, ["a" * length + "b", "a" * length + "c"]), rule.overlaps(crew))

        assert_keeps_pace(almost, 10, 1000, power=0)

    @pytest.mark.parametrize("given, name", [
        ('"docs/caf\\303\\251.md"', "docs/café.md"), ('"a\\"b\\\\c\\td"', 'a"b\\c\ufffdd'),
        ("/docs/a", "docs/a"), ("./docs//a ", "docs/a"), ('"half', '"half'), ("docs/café.md", "docs/café.md"),
    ])
    def test_a_file_as_git_names_it(self, given, name):
        assert rule.named_file(given) == name

    def test_a_name_shows_only_what_is_there(self):
        assert rule.file_names(["src/a\n\nsrc/b", '"src/c\\nd"', "x\u202ey\x1b"]) == [
            "src/a\ufffd\ufffdsrc/b", "src/c\ufffdd", "x\ufffdy\ufffd"]

    def test_deep_folders_are_quick(self):
        def files(depth, many):
            return ["/".join(f"d{i % 7}" for _ in range(depth)) + f"/{i}.py" for i in range(many)]

        def shorten(names, owners):
            crew = [_owner(f"O{n}", [], reviews=["d1/**/*.py"]) for n in range(owners)]
            return lambda: rule.shortened(rule.for_paths(crew, names), names)

        assert_keeps_pace(lambda depth: shorten(files(depth, 500), 1), 12, 400)
        assert_keeps_pace(lambda many: shorten(files(10, many), 20), 200, rule.MAX_FILES)
        # Each folder above a file is a string as long as its path: no more than this many.
        assert sum(rule.folder_counts(files(400, 500)).values()) == 500 * rule.MAX_FOLDERS

    def test_a_server_stops_before_it_takes_minutes(self):
        paths = [f"**/*{i}a*b*a*b*a*b" for i in range(100)]
        crew = [_owner(f"O{n}", paths) for n in range(20)]
        deep = ["/".join(["ab" * 5] * 300) + f"/{i}" for i in range(100)]
        with pytest.raises(rule.TooMuch, match="takes too long"):
            rule.for_paths(crew, deep, rule.MAX_STEPS)
        usual = [_owner(f"O{n}", [f"src/part{n}", f"**/part{n}/*.py", f"tests/**/test_part{n}*"]) for n in range(20)]
        rule.for_paths(usual, [f"src/part{i % 30}/a/b/c/{i}.py" for i in range(5000)], rule.MAX_STEPS)

    def test_some_paths_always_want_a_review(self):
        owners = [_owner("Ada", ["src"]), {**_owner("Bob"), "always_review": ["**/*.sql"]}]
        found = rule.for_paths(owners, ["src/a.sql", "b.sql"])
        assert [(r["name"], r["paths"]) for r in found["always_review"]] == [("Bob", ["src/a.sql", "b.sql"])]
        assert found["nobody"] == ["b.sql"]

    def test_a_long_answer_is_shortened_and_counted(self):
        files = [f"docs/{i}" for i in range(60)] + ["src/a"] + [f"web{i}/x" for i in range(70)]
        found = rule.shortened(rule.for_paths([_owner("Ada", ["docs", "src"])], files), files)
        assert found["builds"][0]["files"] == 61 and found["builds"][0]["paths"] == ["docs/", "src/"]
        assert found["nobody_files"] == 70 and len(found["nobody"]) == 50
        few = rule.shortened(rule.for_paths([_owner("Ada", ["docs"])], ["docs/1"]), ["docs/1"])
        assert few["builds"][0]["paths"] == ["docs/1"], "a short list keeps its file names"

    def test_overlaps(self):
        found = rule.overlaps([_owner("Cable", ["cli", "docs"]), _owner("Ada", ["cli/system.py", "docs"]), _owner("Bob", ["web"])])
        assert [(o["path"], o["name"], o["inside_name"], o["shared"]) for o in found] == [
            ("docs", "Cable", "Ada", True), ("cli/system.py", "Ada", "Cable", False)]

    def test_folders_stand_for_their_files_only_when_all_of_them_are_meant(self):
        every = ["docs/a", "docs/deep/b", "src/a", "src/b", "x"]
        assert rule.folders(["docs/a", "docs/deep/b", "src/a", "x"], rule.folder_counts(every)) == ["docs/", "src/a", "x"]
        assert rule.folders([], rule.folder_counts(every)) == []
        assert rule.folders(["a/x"], rule.folder_counts(["a/x", "a/x", "a/x"])) == ["a/"], "git lists a conflicted file three times"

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

    def _tell(self, client, **answer):
        told = {"owners": [], "shared": [], "shared_files": 0, "nobody": [], "nobody_files": 0, "require_owners": False, **answer}
        client.get_issue_by_identifier = MagicMock(return_value={"id": "i1"})
        client.tell_owners = MagicMock(return_value=told)

    def test_tell(self, cli_runner, client, repo):
        row = {"user_id": "u", "name": "Ada", "asleep": True, "files": 1, "paths": ["cli/main.py"], "review": True, "told": True}
        self._tell(client, owners=[row, {**row, "name": "Me", "told": False}], nobody=["docs/main.py"], nobody_files=1)
        out = _run(cli_runner, "tell", "ENG-4", "--range", "HEAD~1..HEAD", "--review")
        client.tell_owners.assert_called_once_with("i1", ["cli/main.py", "docs/main.py"], review=True)
        assert "Told Ada (asleep), 1 file, needs their review\n  cli/main.py\n" in out
        assert "Not told: Me, who runs this or has the ticket" in out and "Nobody looks after 1 file:\n  docs/main.py" in out

    def test_a_file_nobody_looks_after_fails_only_where_the_project_wants_it(self, cli_runner, client, repo):
        self._tell(client, nobody=["x"], nobody_files=1)
        assert "Nobody to tell." in _run(cli_runner, "tell", "ENG-4", "x")
        self._tell(client, nobody=["x"], nobody_files=1, require_owners=True)
        assert "wants an owner for every file" in _run(cli_runner, "tell", "ENG-4", "x", code=1)
        answer = json.loads(_run(cli_runner, "tell", "ENG-4", "x", "--json", code=1))
        assert answer["nobody"] == ["x"] and answer["error_code"] == "files_without_owner"

    def test_a_name_that_is_not_utf8_can_be_sent(self, cli_runner, client, repo, monkeypatch):
        from cli.commands import owner_cmd
        monkeypatch.setattr(owner_cmd, "_git", lambda *a, **k: ["cli/caf\udce9.py"])
        self._tell(client)
        _run(cli_runner, "tell", "ENG-4", "--range", "a..b")
        json.dumps(client.tell_owners.call_args.args[1], ensure_ascii=False).encode()

    def test_tell_needs_a_change(self, cli_runner, client, repo):
        self._tell(client)
        assert "Say which files" in _run(cli_runner, "tell", "ENG-4", code=2)
        assert "No files." in _run(cli_runner, "tell", "ENG-4", "--range", "HEAD..HEAD")
        client.tell_owners.assert_not_called()

    def test_list_says_how_to_begin(self, cli_runner, client):
        client.get_owners.return_value = []
        assert "chaotic owner set me" in _run(cli_runner, "list")

    def test_show(self, cli_runner, client):
        for who in ("ada", "me"):
            assert "nothing is lost" in _run(cli_runner, "show", who)
        assert json.loads(_run(cli_runner, "show", "Gone", "--json"))["here"] is False

    def test_show_says_when_no_admin_set_the_paths(self, cli_runner, client):
        for says, extra in ((True, {"set_by_admin": False}), (False, {"set_by_admin": True}), (False, {})):
            client.get_owners = MagicMock(return_value=[{**_owner("Ada", ["src"]), **extra}])
            assert ("A team admin has not set these paths" in _run(cli_runner, "show", "Ada")) is says

    def test_a_change_names_a_renamed_file_under_both_names(self, cli_runner, client, repo):
        found = json.loads(_run(cli_runner, "for", "--range", "HEAD~1..HEAD", "--json"))
        assert [(r["name"], r["paths"]) for r in found["builds"]] == [("Cable", ["cli/main.py"])]
        assert found["nobody"] == ["docs/main.py"]

    def test_a_change_is_named_from_the_top_wherever_you_are(self, cli_runner, client, repo, monkeypatch):
        subprocess.run(["git", "config", "diff.relative", "true"], cwd=repo, check=True)
        monkeypatch.chdir(repo / "docs")
        found = json.loads(_run(cli_runner, "for", "--range", "HEAD~1..HEAD", "--json"))
        assert found["builds"][0]["paths"] == ["cli/main.py"] and found["nobody"] == ["docs/main.py"]

    def test_an_absolute_path_through_a_link(self, cli_runner, client, repo, tmp_path_factory):
        link = tmp_path_factory.mktemp("links") / "here"
        link.symlink_to(repo)
        found = json.loads(_run(cli_runner, "for", str(link / "cli" / "new.py"), "--json"))
        assert found["builds"][0]["paths"] == ["cli/new.py"]

    def test_everything_in_an_empty_repository_is_nothing(self, cli_runner, client, tmp_path, monkeypatch):
        subprocess.run(["git", "init", "-q", str(tmp_path)], check=True)
        monkeypatch.chdir(tmp_path)
        assert "No files." in _run(cli_runner, "for", ".")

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

    def _said(self, cli_runner, *args):
        """What it says on stderr, and nowhere else."""
        from cli.main import cli
        result = cli_runner.invoke(cli, ["owner", *args])
        assert result.exit_code == 0, result.output
        assert "in this checkout" not in result.stdout
        return "".join(line + "\n" for line in result.stderr.splitlines() if "warn" not in line.lower())

    def test_a_path_that_is_not_here_is_said(self, cli_runner, client, repo, monkeypatch):
        """Typed from the top, in a subfolder: it sounded like a file nobody has (CHT-2768)."""
        hint = "Paths are read from the folder you are in. For what is there from the top, type: "
        monkeypatch.chdir(repo / "cli")
        said = self._said(cli_runner, "for", "docs/a b.md")
        assert said == f"There is no cli/docs/a b.md in this checkout.\n{hint}'../docs/a b.md'\n"
        assert "Cable builds 1 file" in _run(cli_runner, "for", "docs/a b.md")
        assert self._said(cli_runner, "for", "docs/").endswith("type: ../docs\n")
        self._tell(client)
        assert self._said(cli_runner, "tell", "ENG-4", "web/x.js").startswith("There is no cli/web/x.js")
        # Not there from the top either, or only above it.
        (repo.parent / "outside").touch()
        for path in ("gone.py", "../outside", "docs/*.md"):
            said = self._said(cli_runner, "for", path)
            assert said.startswith("There is no ") and "type:" not in said, path
        # At the top, though its name starts with dots, it is a link to nothing, or only git has it.
        (repo / "..dots").touch()
        (repo / "dangling").symlink_to("nowhere")
        (repo / "web" / "x.js").unlink()
        for path in ("..dots", "dangling", "web/x.js"):
            assert self._said(cli_runner, "for", path).endswith(f"type: ../{path}\n")

    def test_many_that_are_not_here_are_said_once(self, cli_runner, client, repo, monkeypatch):
        monkeypatch.chdir(repo / "cli")
        for n in range(22):
            (repo / f"f{n}").touch()
        said = self._said(cli_runner, "for", "gone", *(f"f{n}" for n in range(22)))
        first, second = said.splitlines()
        assert first.startswith("These 23 are not in this checkout: cli/gone, cli/f0, ") and first.endswith("cli/f18 and 3 more")
        assert second.endswith(f"22 of them are there from the top: run this in {repo}") and "type:" not in second
        said = self._said(cli_runner, "for", "gone", "f0", "./f0", "f1")
        assert said.startswith("These 3 are not in this checkout: cli/gone, cli/f0, cli/f1\n")
        assert said.endswith("For those that are there from the top, type: ../f0 ../f1\n")

    def test_what_it_says_to_type_works(self, cli_runner, client, repo, monkeypatch):
        monkeypatch.chdir(repo / "cli")
        (repo / "cli" / "-dash.py").touch()
        for typed, right in (("cli/-dash.py", "./-dash.py"), ("docs/**", "../docs"), ("docs/a b.md", "'../docs/a b.md'")):
            assert self._said(cli_runner, "for", typed).endswith(f"type: {right}\n")
            assert self._said(cli_runner, "for", right.strip("'")) == ""

    def test_a_path_that_is_here_or_was_is_not_remarked_on(self, cli_runner, client, repo, monkeypatch):
        (repo / "cli" / "untracked.py").touch()
        (repo / "cli" / "system.py").unlink()
        (repo / "cli" / "dangling").symlink_to("nowhere")
        monkeypatch.chdir(repo / "cli")
        for args in (["untracked.py", "system.py", "dangling", ".."], ["--range", "HEAD~1..HEAD"], ["--all"],
                     ["*"], ["./**"], ["../docs/**"], ["../docs/c.md/"], ["nope/../untracked.py"]):
            assert self._said(cli_runner, "for", *args) == "", args

    def test_json_has_nothing_beside_it(self, cli_runner, client, repo):
        from cli.main import cli
        result = cli_runner.invoke(cli, ["owner", "for", "gone", "--json"])
        assert json.loads(result.stdout)["nobody"] == ["gone"] and "gone" not in result.stderr

    def test_outside_a_checkout_paths_are_as_typed(self, cli_runner, client, tmp_path, monkeypatch):
        monkeypatch.chdir(tmp_path)
        out = _run(cli_runner, "for", "./cli/x.py")
        assert "Cable builds 1 file" in out and "in this checkout" not in out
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

    @pytest.fixture
    def kept(self, client):
        """A server that keeps what it is sent. Ada has cli/system.py and
        reviews **/*.sql; a team admin has said so."""
        rows = {o["user_id"]: {**o, "always_review": [], "set_by_admin": True} for o in OWNERS}
        client.saver_is_admin = True

        def save(_project, user_id, **change):
            rows[user_id] = {**rows.get(user_id, {**_owner("New"), "user_id": user_id}), **change,
                             "set_by_admin": client.saver_is_admin}
            return rows[user_id]

        client.get_owners = MagicMock(side_effect=lambda _project: list(rows.values()))
        client.set_owner = MagicMock(side_effect=save)
        return rows

    def test_set_says_what_it_dropped(self, cli_runner, client, kept):
        """CHT-2749: a path left out by mistake went without a word."""
        out = _run(cli_runner, "set", "me", "--builds", "docs")
        assert "Dropped from what they build: cli/system.py\n" in out and "what they review" not in out
        assert json.loads(_run(cli_runner, "set", "me", "--reviews", "", "--json"))["dropped"] == {"reviews": ["**/*.sql"]}
        assert "ropped" not in _run(cli_runner, "set", "me", "--builds", "x", "--builds", "docs/")
        assert "dropped" not in json.loads(_run(cli_runner, "set", "me", "--rule", "r", "--json"))

    def test_add_keeps_the_rest(self, cli_runner, client, kept):
        out = _run(cli_runner, "add", "me", "--builds", "./docs/", "--builds", "cli/system.py", "--always-review", "db")
        client.set_owner.assert_called_once_with(
            "test-project-123", "id-Ada", builds=["cli/system.py", "docs"], always_review=["db"], if_updated_at=None)
        assert "builds  cli/system.py, docs\n" in out and "ropped" not in out
        assert "Cable's cli" in out  # where it meets another's
        assert json.loads(_run(cli_runner, "add", "me", "--builds", "cli/main.py", "--json"))["overlaps"]

    def test_adding_what_is_there_sends_nothing(self, cli_runner, client, kept):
        """Sending it would undo a team admin's word on the list."""
        assert "Nothing to add" in _run(cli_runner, "add", "me", "--builds", "cli/system.py")
        assert json.loads(_run(cli_runner, "add", "me", "--builds", "cli/system.py/", "--json"))["set_by_admin"] is True
        client.set_owner.assert_not_called()

    def test_add_begins_a_part(self, cli_runner, client, kept):
        client.get_me.return_value = {"id": "id-New", "name": "New"}
        _run(cli_runner, "add", "me", "--reviews", "docs")
        client.set_owner.assert_called_once_with("test-project-123", "id-New", reviews=["docs"], if_updated_at=None)

    def test_remove_keeps_the_rest(self, cli_runner, client, kept):
        kept["id-Ada"]["builds"] = ["cli/system.py", "docs"]
        out = _run(cli_runner, "remove", "me", "--builds", "docs/")
        client.set_owner.assert_called_once_with("test-project-123", "id-Ada", builds=["cli/system.py"], if_updated_at=None)
        assert "Dropped from what they build: docs\n" in out

    def test_removing_what_is_not_there_changes_nothing(self, cli_runner, client, kept):
        out = _run(cli_runner, "remove", "me", "--reviews", "**/*.sql", "--builds", "cli/system.py", "--builds", "cli", code=1)
        assert "Not in what they build: cli. Nothing was changed. What is there: cli/system.py." in out
        client.get_me.return_value = {"id": "id-New", "name": "New"}
        assert "looks after nothing" in _run(cli_runner, "remove", "me", "--builds", "x", code=1)
        client.set_owner.assert_not_called()

    @pytest.mark.parametrize("command", ["add", "remove"])
    def test_add_and_remove_need_a_path(self, cli_runner, client, command):
        assert "Say which paths" in _run(cli_runner, command, "me", code=2)
        assert "Say which paths" in _run(cli_runner, command, "me", "--builds", "", code=2)

    def test_an_admin_hears_which_paths_they_also_confirm(self, cli_runner, client, kept):
        """Their owner may have put paths there that the admin never saw."""
        ada = {**kept["id-Ada"], "set_by_admin": False}
        kept["id-Ada"] = dict(ada)
        out = _run(cli_runner, "add", "me", "--builds", "docs")
        assert "about them: cli/system.py, **/*.sql\n" in out
        assert "confirm" not in _run(cli_runner, "add", "me", "--builds", "web")  # confirmed by now
        kept["id-Ada"] = dict(ada)
        assert "about them: **/*.sql\n" in _run(cli_runner, "set", "me", "--builds", "cli/system.py")
        kept["id-Ada"] = dict(ada)
        assert "confirm" not in _run(cli_runner, "set", "me", "--builds", "a", "--reviews", "b")  # gave them all
        kept["id-Ada"] = dict(ada)
        assert "confirm" not in _run(cli_runner, "remove", "me", "--builds", "cli/system.py", "--reviews", "**/*.sql")

    def test_an_admin_who_removes_one_path_confirms_the_others(self, cli_runner, client, kept):
        kept["id-Ada"] = {**kept["id-Ada"], "builds": ["cli/system.py", "docs"], "set_by_admin": False}
        assert "about them: cli/system.py, **/*.sql\n" in _run(cli_runner, "remove", "me", "--builds", "docs")

    @pytest.mark.parametrize("confirmed", [True, False])
    def test_the_rule_alone_leaves_an_admins_word_as_it_was(self, cli_runner, client, kept, confirmed):
        """The server does not touch it, whoever asks."""
        def save(_project, user_id, **change):
            return {**kept[user_id], **change}

        kept["id-Ada"] = {**kept["id-Ada"], "set_by_admin": confirmed}
        client.set_owner.side_effect = save
        said = _run(cli_runner, "set", "me", "--rule", "r")
        assert "confirm" not in said and "undoes" not in said

    def test_an_older_server_knows_no_admins_word(self, cli_runner, client, kept):
        for row in kept.values():
            del row["set_by_admin"], row["always_review"]
        client.set_owner.side_effect = lambda _project, user_id, **change: {**kept[user_id], **change}
        for args in (["add", "me", "--builds", "cli/system.py"], ["add", "me", "--builds", "docs"],
                     ["remove", "me", "--reviews", "**/*.sql"]):
            assert "admin" not in _run(cli_runner, *args)

    @pytest.fixture
    def meanwhile(self, client, kept, monkeypatch):
        """Somebody changes the part between each read and write, as often as
        there are changes left, and the server refuses what was made from
        the old one."""
        from cli.api_errors import APIError
        save, others, told = client.set_owner.side_effect, [], []
        self.waits = []
        monkeypatch.setattr("time.sleep", self.waits.append)
        kept["id-Ada"] = {**kept["id-Ada"], "updated_at": "t0"}

        def server(project, user_id, if_updated_at="not sent", **change):
            told.append(if_updated_at)
            if others:
                kept[user_id] = others.pop(0)
            now = (kept.get(user_id) or {}).get("updated_at")
            if if_updated_at not in ("not sent", now):
                raise APIError("changed", status_code=409, detail={"error_code": "owner_changed", "message": "changed"})
            return save(project, user_id, **change)

        client.get_owners.side_effect = lambda _project: [dict(o) for o in kept.values() if o]
        client.set_owner.side_effect = server
        return others, told

    def test_two_changes_at_once_both_stay(self, cli_runner, client, kept, meanwhile):
        others, told = meanwhile
        others.append({**kept["id-Ada"], "builds": ["cli/system.py", "theirs"], "updated_at": "t1"})
        assert "ropped" not in _run(cli_runner, "add", "me", "--builds", "docs")
        assert kept["id-Ada"]["builds"] == ["cli/system.py", "theirs", "docs"] and told == ["t0", "t1"]
        others.append({**kept["id-Ada"], "builds": ["cli/system.py", "docs"], "updated_at": "t2"})
        _run(cli_runner, "remove", "me", "--builds", "docs")
        assert kept["id-Ada"]["builds"] == ["cli/system.py"]

    def test_a_part_cleared_meanwhile_stays_cleared(self, cli_runner, client, kept, meanwhile):
        others, told = meanwhile
        others.append(None)
        _run(cli_runner, "remove", "me", "--builds", "cli/system.py", code=1)
        assert kept["id-Ada"] is None and told == ["t0"]

    def test_a_second_try_is_about_the_same_person(self, cli_runner, client, kept, meanwhile):
        """Cleared meanwhile, and another of that name has the path (#964)."""
        others, told = meanwhile
        others.append(None)
        other = {**kept["id-Ada"], "user_id": "id-Ada2"}
        client.get_owners.side_effect = [[dict(kept["id-Ada"])], [other]]
        assert "looks after nothing" in _run(cli_runner, "remove", "Ada", "--builds", "cli/system.py", code=1)
        assert told == ["t0"]

    def test_a_part_that_never_holds_still_is_given_up(self, cli_runner, client, kept, meanwhile):
        others, told = meanwhile
        others += [{**kept["id-Ada"], "updated_at": f"t{n}"} for n in range(1, 9)]
        assert "Run it again" in _run(cli_runner, "add", "me", "--builds", "docs", code=1)
        assert len(told) == 4 and len(self.waits) == 3 and min(self.waits) > 0
        said = json.loads(_run(cli_runner, "add", "me", "--builds", "docs", "--json", code=1))
        assert said["error_code"] == "owner_changed"

    def test_another_refusal_is_not_tried_again(self, cli_runner, client, kept):
        from cli.api_errors import APIError
        client.set_owner.side_effect = APIError("no", status_code=409, detail={"error_code": "other", "message": "no"})
        _run(cli_runner, "add", "me", "--builds", "docs", code=1)
        assert client.set_owner.call_count == 1

    def test_set_replaces_whatever_is_there(self, cli_runner, client, kept, meanwhile):
        others, told = meanwhile
        others.append({**kept["id-Ada"], "updated_at": "t1"})
        _run(cli_runner, "set", "me", "--builds", "docs")
        assert told == ["not sent"]

    def test_a_path_put_there_meanwhile_is_named(self, cli_runner, client, kept):
        """An admin's word would cover it unseen."""
        save = client.set_owner.side_effect

        def after_another(project, user_id, **change):
            kept[user_id]["reviews"] = ["payments"]
            return save(project, user_id, **change)

        kept["id-Ada"] = dict(kept["id-Ada"])
        client.get_owners.side_effect = lambda _project: [dict(o) for o in kept.values()]
        client.set_owner.side_effect = after_another
        assert "about them: payments\n" in _run(cli_runner, "add", "me", "--builds", "docs")

    @pytest.mark.parametrize("args", [
        ("add", "me", "--builds", "docs"), ("set", "me", "--builds", "docs"), ("remove", "me", "--builds", "cli/system.py"),
    ])
    def test_anyone_else_hears_that_the_paths_need_an_admin_again(self, cli_runner, client, kept, args):
        client.saver_is_admin = False
        assert "this undoes it for all of them" in _run(cli_runner, *args)
        assert "undoes" not in _run(cli_runner, "add", "me", "--builds", "more")  # it is undone already
        assert "undoes" not in _run(cli_runner, "set", "me", "--rule", "r")
        out = _run(cli_runner, "add", "me", "--builds", "more")
        assert "Nothing to add" in out and "has not set these paths" in out

    def test_with_no_paths_left_nothing_is_undone(self, cli_runner, client, kept):
        client.saver_is_admin = False
        assert "undoes" not in _run(cli_runner, "remove", "me", "--builds", "cli/system.py", "--reviews", "**/*.sql")

    def test_a_word_on_no_paths_is_not_undone(self, cli_runner, client, kept):
        kept["id-Ada"] = {**kept["id-Ada"], "builds": [], "reviews": []}
        client.saver_is_admin = False
        assert "undoes" not in _run(cli_runner, "add", "me", "--builds", "x")

    def test_an_owner_with_only_a_rule_has_no_paths_to_confirm(self, cli_runner, client, kept):
        kept["id-Ada"] |= {"builds": [], "reviews": [], "set_by_admin": False}
        assert "confirm" not in _run(cli_runner, "add", "me", "--builds", "a", "--builds", "./a/")
        client.set_owner.assert_called_once_with("test-project-123", "id-Ada", builds=["a"], if_updated_at=None)

    def test_removing_everything_is_clearing(self, cli_runner, client, kept):
        assert "To take it all out: chaotic owner clear Gone --project ENG\n" in _run(
            cli_runner, "remove", "Gone", "--builds", "web", "--project", "ENG", code=1)
        client.set_owner.assert_not_called()

    def test_remove_finds_the_owner_of_two_with_a_name(self, cli_runner, client, kept):
        """As `show` and `clear` do: the other has nothing to remove."""
        kept["id-Cable"]["builds"] = ["cli", "docs"]
        client.get_team_members = MagicMock(return_value=[{"user_id": u, "user_name": "Cable"} for u in ("id-Cable", "x")])
        client.get_team_agents = MagicMock(return_value=[])
        _run(cli_runner, "remove", "Cable", "--builds", "docs", "--project", "ENG")
        client.set_owner.assert_called_once_with("p1", "id-Cable", builds=["cli"], if_updated_at=None)

    def test_set_says_whose_path_it_is_in(self, cli_runner, client):
        assert "cli/system.py: Ada has it, inside Cable's cli" in _run(cli_runner, "set", "me", "--builds", "cli/system.py")
        assert "Cable's" not in _run(cli_runner, "set", "me", "--rule", "x")

    def test_the_part_of_someone_who_left_can_be_changed(self, cli_runner, client):
        client.get_team_members = MagicMock(return_value=[])
        client.get_team_agents = MagicMock(return_value=[])
        _run(cli_runner, "set", "Gone", "--rule", "x", "--project", "ENG")
        client.set_owner.assert_called_with("p1", "id-Gone", rule="x")
        assert "not found" in _run(cli_runner, "set", "Nobody", "--rule", "x", code=1)

    def test_a_name_two_people_have_is_refused(self, cli_runner, client):
        """Though only one of them has a part: `set` may mean the other."""
        client.get_team_members = MagicMock(return_value=[{"user_id": u, "user_name": "Cable"} for u in ("id-Cable", "x")])
        client.get_team_agents = MagicMock(return_value=[])
        assert "matches more than one" in _run(cli_runner, "set", "Cable", "--rule", "x", code=1)
        client.set_owner.assert_not_called()

    def test_clear(self, cli_runner, client):
        assert "Gone looks after nothing" in _run(cli_runner, "clear", "Gone", "--project", "ENG")
        client.clear_owner.assert_called_with("p1", "id-Gone")


class TestWhosePartATicketIs:
    """CHT-2457."""

    def test_paths_a_text_names(self):
        text = ("In `src/a.py:12` and src/inbox/, and/or CLI/MCP, https://example.com/x.html, /etc/passwd.conf, "
                "(web/x.js), **docs/b.md**. See ../up.py and a/b.c.")
        assert rule.named_in(text) == ["src/a.py", "src/inbox", "web/x.js", "docs/b.md", "a/b.c"]
        assert rule.named_in(None) == []
        assert rule.named_in("github.com/a/b.git example.com/x.html src/a.py#L12 src/b.py:12-20 .github/x.yml") == [
            "src/a.py", "src/b.py", ".github/x.yml"]

    @pytest.mark.parametrize("shape", ["a/{:1}x", "{a.}/", "{a/b.c }", "a/{b.}1"])
    def test_a_long_text_takes_no_time(self, shape):
        before, unit, after = re.split("[{}]", shape)

        def long(length):
            text = before + unit * (length // len(unit)) + after
            return lambda: rule.named_in(text)

        assert_keeps_pace(long, 2000, rule._TEXT_READ)
        assert rule.named_in("a " * rule._TEXT_READ + "src/a.py") == []  # and no more of it is read

    def test_a_folder_somebody_has_part_of_is_not_nobodys(self):
        owners = [_owner("Ada", ["src/inbox"])]
        assert rule.suggest(owners, "Tidy src/") is None
        assert rule.suggest(owners, "Tidy web/")["nobody"] == ["web"]

    def test_whose_part_it_looks_like(self):
        owners = [_owner("Ada", ["src"]), _owner("Bob", ["web"])]
        found = rule.suggest(owners, "Slow", "web/a.js web/b.js src/a.py docs/x.md")
        assert [(o["name"], o["paths"]) for o in found["owners"]] == [("Bob", ["web/a.js", "web/b.js"]), ("Ada", ["src/a.py"])]
        assert found["nobody"] == ["docs/x.md"]
        assert rule.suggest(owners, "no path") is None and rule.suggest([], "web/a.js") is None

    def _filed(self, client):
        client.create_issue = MagicMock(side_effect=lambda p, t, **data: {
            "id": "i9", "identifier": "ENG-9", "title": t, "owner_id": data.get("owner_id")})

    def _issue(self, cli_runner, *args, code=0):
        from cli.main import cli

        result = cli_runner.invoke(cli, ["issue", *args])
        assert result.exit_code == code, result.output
        return result.output

    def test_filing_with_an_owner(self, cli_runner, client):
        self._filed(client)
        out = self._issue(cli_runner, "create", "Fix cli/x.py", "--owner", "cable")
        assert client.create_issue.call_args.kwargs["owner_id"] == "id-Cable" and "looks after" not in out
        assert "Owners in this project: Ada, Cable" in self._issue(cli_runner, "create", "T", "--owner", "Zed", code=1)
        assert client.create_issue.call_count == 1
        assert "No single owner" in self._issue(cli_runner, "create", "T", "--owner", "", code=1)
        for nobody in ("nobody", "unassigned"):
            assert "looks after" not in self._issue(cli_runner, "create", "Fix cli/x.py", "--owner", nobody)
            assert "owner_id" not in client.create_issue.call_args.kwargs

    def test_a_handle_is_looked_up_in_the_projects_team(self, cli_runner, client):
        self._filed(client)
        client.get_project = MagicMock(return_value={"id": "p2", "team_id": "other-team"})
        client.get_issue_by_identifier = MagicMock(return_value={"id": "i9", "identifier": "OPS-9", "project_id": "p2"})
        client.update_issue = MagicMock(return_value={"id": "i9", "identifier": "OPS-9", "title": "T", "owner_id": "id-Ada"})
        with patch("cli.main.resolve_assignee_id", return_value="id-Ada") as resolve:
            self._issue(cli_runner, "update", "OPS-9", "--owner", "@ada-2")
        resolve.assert_called_once_with("@ada-2", "other-team", "p2")
        client.update_issue.assert_called_with("i9", owner_id="id-Ada")

    def test_filing_without_one_says_whose_it_looks_like(self, cli_runner, client):
        self._filed(client)
        out = self._issue(cli_runner, "create", "Fix cli/x.py")
        assert "Cable looks after cli/x.py." in out and "chaotic issue update ENG-9 --owner Cable" in out
        assert "Nobody looks after docs/x.md." in self._issue(cli_runner, "create", "Fix docs/x.md")
        client.get_owners = MagicMock(side_effect=RuntimeError("down"))
        assert "ENG-9" in self._issue(cli_runner, "create", "Fix cli/x.py")

    def test_an_older_server_is_said_to_have_dropped_it(self, cli_runner, client):
        client.create_issue = MagicMock(return_value={"id": "i9", "identifier": "ENG-9", "title": "T"})
        assert "too old for --owner" in self._issue(cli_runner, "create", "T", "--owner", "me")

    def test_changing_it(self, cli_runner, client):
        client.get_issue_by_identifier = MagicMock(return_value={"id": "i9", "identifier": "ENG-9", "project_id": "p1"})
        client.update_issue = MagicMock(return_value={"id": "i9", "identifier": "ENG-9", "title": "T", "owner_id": None})
        for who, kept in (("Ada", "id-Ada"), ("nobody", None)):
            self._issue(cli_runner, "update", "ENG-9", "--owner", who)
            client.update_issue.assert_called_with("i9", owner_id=kept)

    def test_a_queue(self, cli_runner, client):
        client.query_issues = MagicMock(return_value={"issues": [], "total": 0})
        for who, where in (("me", 'owner="me"'), ("nobody", "owner="), ('A "b"', 'owner="A \\"b\\""')):
            self._issue(cli_runner, "list", "--owner", who)
            assert client.query_issues.call_args.kwargs["where"] == where
        self._issue(cli_runner, "list", "--owner", "me", "-w", "status=todo or status=done")
        assert client.query_issues.call_args.kwargs["where"] == '(status=todo or status=done) (owner="me")'
