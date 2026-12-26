"""One rule for whom a name means (CHT-2408, CHT-2294)."""
import json
from unittest.mock import MagicMock

import pytest

from chaotic_mcp_tools.names import MAX_LISTED, Teammate, ambiguous_message, find, told_apart

ALICE = Teammate("a11ce000-1", "Alice", email="alice@example.com", handle="alice")
OLD = Teammate("01d00000-1", "Search", handle="search.01d00000", is_agent=True, owner="Alice",
               idle=True, last_used="2026-03-01T09:30:00Z")
NEW = Teammate("4e300000-1", "Search", handle="search", is_agent=True, owner="Alice",
               last_used="2026-03-14T10:00:00Z")
GONE = Teammate("60e00000-1", "Search", is_agent=True, owner="Alice", active=False)
OWNER = Teammate("0e4e7000-1", "Search", handle="search.0e4e7000", is_agent=True, owner="Alice",
                 asleep=True, last_used="2026-01-02T00:00:00Z")


def ids(found):
    return [t.id for t in found]


class TestToldApart:
    def test_only_a_shared_name_gets_a_handle(self):
        assert told_apart([(OLD.id, "Search"), (NEW.id, " search"), (ALICE.id, "Alice"), (OLD.id, "Search")]) == {
            OLD.id: "Search @search.01d00000", NEW.id: "search @search.4e300000", ALICE.id: "Alice"}

    def test_the_handle_finds_that_one(self):
        for each in (OLD, NEW):
            handle = told_apart([(OLD.id, "Search it"), (NEW.id, "Search it")])[each.id].removeprefix("Search it ")
            assert handle.startswith("@search.")
            assert find([ALICE, OLD, NEW], handle) == [each]

    def test_ids_that_start_alike_are_given_whole(self):
        one, two = "01d00000-0000-4000-8000-000000000001", "01d00000-0000-4000-8000-000000000002"
        assert told_apart([(one, "探す"), (two, "探す")])[one] == "探す @agent.01d00000000040008000000000000001"

    @pytest.mark.parametrize("one, other", [("Wren", "Wr\u200ben"), ("Wren", "Wren\x07"), ("Jos\u00e9", "Jose\u0301"), ("Wren B", "WrenB"),
                                            ("Wren", "Wren\ufe0f"), ("Wren", "Wren\u2800"), ("Wren", "Wren\u3164")])
    def test_names_that_look_the_same_are_shared(self, one, other):
        assert all(" @" in label for label in told_apart([("a", one), ("b", other)]).values())

    def test_a_name_cannot_pass_for_a_handle(self):
        assert told_apart([(NEW.id, "Wren @wren.01d00000")]) == {NEW.id: "Wren @wren.01d00000 @wren.4e300000"}
        assert told_apart([(NEW.id, "Wren \uff20wren.01d00000")])[NEW.id].endswith(" @wren.4e300000")

    def test_nobody_and_the_nameless_are_left_out(self):
        assert told_apart([(None, "Deleted user"), (None, "Deleted user"), ("a", None), ("b", " ")]) == {}


class TestFind:
    @pytest.mark.parametrize("who", ["Search", "search", " SEARCH ", "@search"])
    def test_a_name_means_whoever_is_here(self, who):
        assert find([ALICE, OLD, GONE, NEW], who) == [NEW]

    def test_someone_away_counts_when_nobody_here_has_the_name(self):
        assert find([ALICE, OLD], "Search") == [OLD]
        assert find([ALICE, GONE], "search") == [GONE]
        assert ids(find([ALICE, OLD, GONE], "Search")) == [OLD.id, GONE.id]

    def test_a_sleeping_owner_is_here(self):
        assert find([OLD, OWNER], "Search") == [OWNER]
        assert ids(find([OWNER, NEW, OLD], "Search")) == [OWNER.id, NEW.id]

    def test_an_id_or_its_start_means_its_owner_even_away(self):
        assert find([OLD, NEW], OLD.id) == [OLD]
        assert find([OLD, NEW], "01d0") == [OLD]
        assert find([OLD, NEW], "01d") == []  # too short to be taken for an id
        assert find([OLD, NEW], "01d", min_id_prefix=1) == [OLD]

    def test_an_old_ones_own_handle_still_reaches_it(self):
        assert find([OLD, NEW], "@search.01d00000") == [OLD]

    def test_a_name_beats_the_start_of_an_id(self):
        cafe = Teammate("99990000-1", "cafe", is_agent=True)
        other = Teammate("cafe0000-1", "Other", is_agent=True)
        assert find([other, cafe], "cafe") == [cafe]

    def test_a_name_like_the_id_a_refusal_shows_is_refused(self):
        """PR #764 review, 5: the message says to pass that id."""
        named = Teammate("99990000-1", "01d00000", is_agent=True)
        assert ids(find([OLD, NEW, named], "01d00000")) == [named.id, OLD.id]

    @pytest.mark.parametrize("who", ["@search.01d00000", "search.01d00000", "@Search.01D00000"])
    def test_no_name_takes_an_id_handle(self, who):
        """PR #764 review, 3."""
        squatter = Teammate("99990000-1", "search.01d00000", handle="search-01d00000", is_agent=True)
        assert find([OLD, NEW, squatter], who) == [OLD]
        assert find([OLD, NEW, squatter], who, claimants=lambda token: {OLD.id}) == [OLD]

    def test_a_typed_handle_goes_to_who_has_it_before_who_is_called_it(self):
        called = Teammate("b0700000-1", "old-search", handle="other", is_agent=True)
        away = Teammate("b0800000-1", "Old Search", handle="old-search", is_agent=True, idle=True)
        assert find([called, away], "@old-search") == [away]
        assert find([called, away], "old-search") == [called]

    def test_a_here_teammates_handle_beats_an_away_ones_name(self):
        bot = Teammate("b0700000-1", "Search Bot", handle="search", is_agent=True)
        assert find([OLD, bot], "search") == [bot]

    def test_email_any_case_but_an_exact_spelling_wins(self):
        upper = Teammate("x1000000-1", "Bob", email="Bob@example.com")
        lower = Teammate("x2000000-1", "Rob", email="bob@example.com")
        assert find([ALICE], "ALICE@Example.com") == [ALICE]
        assert find([upper, lower], "bob@example.com") == [lower]
        assert len(find([upper, lower], "BOB@example.com")) == 2
        # Deactivated or not (PR #764 review, 6).
        gone = Teammate("x3000000-1", "Bo", email="bob@example.com", active=False)
        assert find([upper, gone], "bob@example.com") == [gone]
        assert find([upper, gone], "BOB@example.com") == [upper]

    def test_nothing_is_nobody(self):
        assert find([ALICE, Teammate("n0000000-1")], "  ") == []
        assert find([ALICE, Teammate("n0000000-1")], "@") == []
        assert find([ALICE], "nobody") == []

    def test_prefer_none_counts_everyone_alike(self):
        assert ids(find([OLD, NEW], "Search", prefer=None)) == [OLD.id, NEW.id]


class TestMessage:
    def test_it_says_what_tells_them_apart(self):
        everyone = [OLD, NEW, OWNER, GONE]
        assert ambiguous_message("Search", everyone, everyone) == (
            "Ambiguous: 'Search' matches more than one teammate: "
            "Search (id 4e300000, @search, agent, owner Alice, last used 2026-03-14 10:00 UTC); "
            "Search (id 0e4e7000, @search.0e4e7000, agent, owner Alice, last used 2026-01-02 00:00 UTC, asleep); "
            "Search (id 01d00000, @search.01d00000, agent, owner Alice, last used 2026-03-01 09:30 UTC, idle); "
            "Search (id 60e00000, agent, owner Alice, deactivated). Pass one of those ids."
        )

    def test_each_id_shown_reaches_its_teammate(self):
        one, two = Teammate("abcdef12-34", "Sam"), Teammate("abcdef12-99", "Sam")
        message = ambiguous_message("Sam", [one, two], [one, two])
        assert "id abcdef12-3," in message and "id abcdef12-9," in message
        assert find([one, two], "abcdef12-3") == [one]

    def test_a_long_list_is_cut(self):
        crowd = [Teammate(f"{i:08x}-1", "Search", is_agent=True) for i in range(MAX_LISTED + 3)]
        assert "; and 3 more. Pass one" in ambiguous_message("Search", crowd, crowd)

    def test_an_unreadable_last_use_is_left_out(self):
        odd = Teammate("0dd00000-1", "Search", last_used="whenever")
        assert ambiguous_message("Search", [odd], [odd]).count("last used") == 0


def _agent(id, name="Sage", **fields):
    return {"id": id, "name": name, "parent_user_name": "Alice", "is_active": True, **fields}


OLD_SAGE = _agent("01d00000-aaaa", idle=True, mention_handle="sage.01d00000", last_used_at="2026-03-01T09:30:00Z")
NEW_SAGE = _agent("4e300000-bbbb", mention_handle="sage", last_used_at="2026-03-14T10:00:00Z")
GONE_SAGE = _agent("60e00000-cccc", is_active=False)


@pytest.fixture
def api(patched_client, patched_auth, patched_project, monkeypatch):
    from cli.main import client

    for name, value in {
        "get_team_members": [], "get_team_agents": [], "update_agent": NEW_SAGE,
        "reactivate_agent": GONE_SAGE, "deactivate_agent": NEW_SAGE, "get_team_roster": [],
    }.items():
        monkeypatch.setattr(client, name, MagicMock(return_value=value))
    return client


@pytest.fixture
def run(cli_runner):
    from cli.main import cli

    return lambda *args: cli_runner.invoke(cli, list(args))


class TestTheCli:
    @pytest.mark.parametrize("who", ["Sage", "@sage", "4e300000"])
    def test_an_assignee_is_whoever_is_here(self, api, who):
        from cli.main import resolve_assignee_id

        api.get_team_agents.return_value = [OLD_SAGE, GONE_SAGE, NEW_SAGE]
        assert resolve_assignee_id(who, "team-1") == NEW_SAGE["id"]

    def test_update_takes_the_one_here(self, api, run):
        api.get_team_agents.return_value = [GONE_SAGE, OLD_SAGE, NEW_SAGE]
        assert run("agent", "update", "sage", "--name", "Sage 2").exit_code == 0
        api.update_agent.assert_called_once_with(NEW_SAGE["id"], name="Sage 2")

    def test_reactivate_takes_the_deactivated_one(self, api, run):
        api.get_team_agents.return_value = [NEW_SAGE, GONE_SAGE]
        assert run("agent", "reactivate", "Sage").exit_code == 0
        api.reactivate_agent.assert_called_once_with(GONE_SAGE["id"])

    def test_deactivate_never_picks_between_namesakes(self, api, run):
        api.get_team_agents.return_value = [OLD_SAGE, NEW_SAGE]
        result = run("--yes", "agent", "deactivate", "Sage")
        assert result.exit_code == 1
        api.deactivate_agent.assert_not_called()
        said = " ".join(result.output.split())
        assert "id 01d00000, @sage.01d00000, agent, owner Alice, last used 2026-03-01 09:30 UTC, idle" in said
        assert "id 4e300000" in said

    def test_deactivate_passes_over_one_already_deactivated(self, api, run):
        """PR #764 review, 4."""
        api.get_team_agents.return_value = [GONE_SAGE, NEW_SAGE]
        result = run("--yes", "agent", "deactivate", "Sage")
        assert result.exit_code == 0, result.output
        api.deactivate_agent.assert_called_once_with(NEW_SAGE["id"])

    def test_a_deactivated_person_is_away(self, api):
        """PR #764 review, 2."""
        from cli.main import resolve_assignee_id

        def member(id, **fields):
            return {"id": f"row-{id}", "user_id": id, "user_name": "Alice", "user_email": f"{id}@example.com", **fields}

        api.get_team_members.return_value = [member("a1", is_active=False), member("a2", is_active=True)]
        assert resolve_assignee_id("Alice", "team-1") == "a2"
        api.get_team_members.return_value.pop()
        assert resolve_assignee_id("Alice", "team-1") == "a1"

    @pytest.mark.parametrize("command", ["remove-member", "transfer-ownership"])
    def test_a_member_command_asks_about_somebody_by_name(self, api, run, monkeypatch, command):
        """PR #764 review, 9: the word typed may be a short handle."""
        asked = []
        monkeypatch.setattr("cli.main.confirm_action", lambda text: asked.append(text) or False)
        api.get_team_members.return_value = [
            {"user_id": "b0b00000-1", "user_name": "Bob Smith", "user_email": "bob@example.com", "mention_handle": "bob"},
        ]
        assert run("team", command, "bob").exit_code == 0
        assert "Bob Smith (id b0b00000, @bob, person)" in asked[0]

    def test_whois_takes_the_one_here_and_tells_two_apart(self, api, run):
        def entry(agent):
            return {**agent, "user_id": agent["id"], "is_agent": True, "owner_name": "Alice"}

        api.get_team_roster.return_value = [entry(OLD_SAGE), entry(NEW_SAGE)]
        result = run("team", "whois", "Sage", "--json")
        assert json.loads(result.output)["user_id"] == NEW_SAGE["id"]
        asleep = entry(_agent("0e4e7000-dddd", asleep=True))
        api.get_team_roster.return_value.append(asleep)
        result = run("team", "whois", "Sage")
        assert result.exit_code == 1 and "id 0e4e7000, agent, owner Alice, asleep" in " ".join(result.output.split())
