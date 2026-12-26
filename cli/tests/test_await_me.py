"""`chaotic await me` (CHT-2634)."""
import json

import click
import httpx
import pytest
from click.testing import CliRunner

import cli.main  # noqa: F401 - await looks its helpers up there
from cli import config, session_identity
from cli.client import APIError
from cli.commands import await_cmd, await_me, await_poll

REAL_PROJECTS = await_me._projects


class Clock:
    def __init__(self):
        self.now, self.slept = 1000.0, []

    def time(self):
        return self.now

    def sleep(self, seconds):
        self.slept.append(seconds)
        self.now += seconds


def entry(n, at, kind="mention", **more):
    return {"id": f"e{n}", "kind": kind, "title": f"Ada mentioned you in ENG-{n}", "body": None,
            "created_at": f"2026-01-01T{at}Z", **more}


def sprint(n, limbo=False):
    return {"id": f"s{n}", "name": f"Sprint {n}", "limbo": limbo}


class Client:
    """Each look answers with the next of `inboxes` and `sprints` (the last repeats)."""

    def __init__(self, inboxes=((),), sprints=(sprint(1),), rituals=(), me=None):
        self.inboxes, self.sprints, self.rituals = list(inboxes), list(sprints), list(rituals)
        self.me, self.polls = me or {"id": "me"}, []

    @staticmethod
    def _next(items):
        item = items.pop(0) if len(items) > 1 else items[0]
        if isinstance(item, Exception):
            raise item
        return item

    def get_me(self):
        return self.me

    def get_inbox(self, team_id, unread=False, limit=50):
        assert unread and team_id == "t1"
        return list(self._next(self.inboxes))

    def get_current_sprint(self, project_id):
        return self._next(self.sprints)

    def get_limbo_status(self, project_id):
        return {"in_limbo": True, "pending_rituals": self.rituals}

    def get_my_rooms(self):
        return []

    def get_team_activities(self, **kwargs):
        self.polls.append(kwargs)
        return []


@pytest.fixture
def run(monkeypatch, tmp_path):
    clock = Clock()
    for module in (await_cmd, await_poll):
        monkeypatch.setattr(module, "time", clock)
    monkeypatch.setattr(config, "GLOBAL_CONFIG_DIR", tmp_path)
    monkeypatch.setenv(session_identity.SESSION_ENV, "one")
    monkeypatch.setattr(await_cmd, "_require_current_team", lambda: "t1")
    monkeypatch.setattr(await_me, "_projects", lambda named: list(named) or ["p1"])

    def _run(client, *extra):
        monkeypatch.setattr(await_cmd, "_client", lambda: client)

        @click.group()
        def root():
            pass

        await_cmd.register(root)
        return CliRunner().invoke(root, ["await", "me", "--timeout", "1m", *extra])

    _run.clock = clock
    return _run


def news(result):
    assert result.exit_code == 0, result.output
    return json.loads(result.stdout)


def ids(result):
    return [e["id"] for e in news(result)["inbox"]]


OLD, NEW, NEWER = entry(1, "10:00:00"), entry(2, "11:00:00"), entry(3, "12:00:00")


def test_a_first_wait_starts_from_now(run):
    result = run(Client([[OLD], [NEW, OLD]]), "--json")
    assert ids(result) == ["e2"] and len(run.clock.slept) == 1


def test_nothing_new_times_out(run):
    result = run(Client([[OLD]]), "--json")
    assert result.exit_code == 124 and result.stdout == "" and "timeout" in result.stderr


def test_nothing_is_missed_or_repeated_between_two_waits(run):
    assert ids(run(Client([[OLD], [NEW, OLD]]), "--json")) == ["e2"]
    again = run(Client([[NEWER, NEW, OLD]]), "--json")
    assert ids(again) == ["e3"]
    assert run(Client([[NEWER, NEW, OLD]]), "--json").exit_code == 124


def test_news_after_an_empty_inbox_is_heard(run):
    assert run(Client([[]])).exit_code == 124
    assert ids(run(Client([[OLD]]), "--json")) == ["e1"]


def test_reading_everything_does_not_bring_old_news_back(run):
    run(Client([[OLD], [NEW, OLD]]))
    assert run(Client([[]])).exit_code == 124
    assert ids(run(Client([[NEWER]]), "--json")) == ["e3"]


def test_one_that_was_written_a_moment_earlier_but_arrives_later_is_heard(run):
    run(Client([[], [NEW]]))
    assert ids(run(Client([[NEW, entry(9, "10:59:59")]]), "--json")) == ["e9"]


def test_quiet_kinds_do_not_wake_and_unknown_ones_do(run):
    quiet = [entry(i, "11:00:00", kind=k) for i, k in enumerate(sorted(await_me.QUIET))]
    assert run(Client([[], quiet])).exit_code == 124
    assert ids(run(Client([[entry(8, "12:00:00", kind="from_the_future")]]), "--json")) == ["e8"]


def test_limbo_is_said_once_even_when_it_began_before_the_first_wait(run):
    rituals = [{"name": "retro", "attestation": None}, {"name": "sign-off", "attestation": {"id": "a"}}]
    limbo = lambda: Client(sprints=[sprint(1, limbo=True)], rituals=rituals)  # noqa: E731
    [said] = news(run(limbo(), "--json"))["sprints"]
    assert (said["event"], said["to_attest"], said["awaiting_approval"]) == ("limbo", ["retro"], ["sign-off"])
    assert list(said["who_may_answer"]) == ["retro"]
    gate = Client(sprints=[sprint(1), sprint(1, limbo=True)], rituals=[{"name": "sign-off", "approval_mode": "gate", "attestation": None}])
    assert "  sign-off: only a person can answer: a team admin." in run(gate).stdout
    assert run(limbo()).exit_code == 124


def test_the_next_sprint_opening_is_said_once(run):
    result = run(Client(sprints=[sprint(1), sprint(2)]), "--json")
    assert [(s["event"], s["sprint_name"]) for s in news(result)["sprints"]] == [("sprint_opened", "Sprint 2")]
    assert run(Client(sprints=[sprint(2)])).exit_code == 124


def test_limbo_then_the_next_sprint_across_two_waits(run):
    assert "is in limbo" in run(Client(sprints=[sprint(1), sprint(1, limbo=True)])).stdout
    assert "Sprint 2 is open" in run(Client(sprints=[sprint(1, limbo=True), sprint(2)])).stdout


def test_everything_new_comes_in_one_answer(run):
    out = news(run(Client([[], [NEWER, NEW]], sprints=[sprint(1), sprint(1, limbo=True)]), "--json"))
    assert [e["id"] for e in out["inbox"]] == ["e2", "e3"] and out["sprints"][0]["event"] == "limbo"


def test_text_from_others_cannot_drive_the_terminal(run):
    result = run(Client([[], [entry(2, "11:00:00", body="look\x1b[2J\nhere")]]))
    assert "\x1b" not in result.stdout and "  look[2J here" in result.stdout


def test_it_shows_as_listening(run):
    client = Client()
    run(client)
    assert client.polls[0]["since"] and client.polls[0]["project_id"] == "p1"


def test_a_dropped_connection_is_ridden_out_and_a_refusal_is_not(run):
    assert ids(run(Client([[], httpx.ConnectError("down"), [NEW]]), "--json")) == ["e2"]
    refused = run(Client([APIError("No.", status_code=403)]))
    assert refused.exit_code == 1 and "No." in refused.stderr


def test_it_stops_when_the_session_becomes_someone_else(run, monkeypatch):
    who = iter(["app:search", "app:search", None])
    monkeypatch.setattr(session_identity, "current_owner", lambda: next(who, None))
    result = run(Client())
    assert result.exit_code == 1 and "nobody in particular, not app:search" in result.stderr


def test_sessions_and_people_are_told_apart(run, monkeypatch):
    run(Client([[], [NEW]]))
    monkeypatch.setenv(session_identity.SESSION_ENV, "two")
    assert run(Client([[NEW]])).exit_code == 124  # its own first wait: from now
    monkeypatch.setenv(session_identity.SESSION_ENV, "one")
    assert run(Client([[NEWER]], me={"id": "other"})).exit_code == 124


def test_after_waking_it_starts_from_what_wake_showed(run):
    await_me.remember_waking("me", await_cmd._main().get_api_url(), "t1", [OLD])
    assert ids(run(Client([[NEW, OLD]]), "--json")) == ["e2"]


def test_it_works_when_it_cannot_remember(run, monkeypatch):
    def full(*_):
        raise OSError("disk full")
    monkeypatch.setattr(session_identity, "write_cache", full)
    result = run(Client([[], [NEW]]), "--json")
    assert ids(result) == ["e2"] and "disk full" in result.stderr


def test_a_sprint_opening_is_heard_when_it_cannot_remember_and_it_warns_once(run, monkeypatch):
    def full(*_):
        raise OSError("disk full")
    monkeypatch.setattr(session_identity, "write_cache", full)
    result = run(Client([[]], sprints=[sprint(1), sprint(1), sprint(1)]))
    assert result.exit_code == 124 and result.stderr.count("disk full") == 1
    opened = news(run(Client([[]], sprints=[sprint(1), sprint(1), sprint(2)]), "--json"))
    assert [s["event"] for s in opened["sprints"]] == ["sprint_opened"]


class During(Client):
    """Runs `then` in the middle of its second look: something else this
    session does while it waits."""

    def __init__(self, then, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.then, self.looks = then, 0

    def get_current_sprint(self, project_id):
        self.looks += 1
        if self.looks == 2:
            self.then()
        return super().get_current_sprint(project_id)


def other_wait(told, *projects):
    path = await_me._told_path("me", await_cmd._main().get_api_url(), "t1")
    return lambda: await_me._save(path, told, projects)


def test_two_waits_of_one_session_keep_what_the_other_was_told(run):
    begun = {"inbox": None, "sprints": {"p2": {"sprint": "s1", "limbo": False}}}
    heard = run(During(other_wait(begun, "p2"), [[], [], [NEW]]), "--json")
    assert ids(heard) == ["e2"]
    opened = news(run(Client([[NEW]], sprints=[sprint(2)]), "--project", "p2", "--json"))
    assert [s["event"] for s in opened["sprints"]] == ["sprint_opened"]


def test_what_one_wait_said_the_other_does_not_repeat(run):
    said = {"inbox": await_me._inbox_mark([NEW]), "sprints": {}}
    assert run(During(other_wait(said), [[], [], [NEW]])).exit_code == 124


def test_teams_are_told_apart(run, monkeypatch):
    run(Client([[], [NEWER]]))
    monkeypatch.setattr(await_cmd, "_require_current_team", lambda: "t2")
    monkeypatch.setattr(Client, "get_inbox", lambda self, team_id, **_: list(self._next(self.inboxes)))
    assert ids(run(Client([[], [NEW]]), "--json")) == ["e2"]


@pytest.mark.parametrize("error", [APIError("Gone", status_code=404), httpx.ReadTimeout("slow")])
def test_a_mention_is_said_though_the_sprint_cannot_be_read(run, error):
    run(Client([[]]))
    assert ids(run(Client([[NEW]], sprints=[error]), "--json")) == ["e2"]


def test_a_sprint_that_cannot_be_read_is_an_error_when_there_is_nothing_to_say(run):
    assert run(Client(sprints=[APIError("Gone", status_code=404)])).exit_code == 1


def failing_feed(monkeypatch, error):
    def fail(self, **_):
        raise error
    monkeypatch.setattr(Client, "get_team_activities", fail)


def test_a_busy_feed_does_not_end_the_wait(run, monkeypatch):
    failing_feed(monkeypatch, httpx.ReadTimeout("slow"))
    result = run(Client([[], [], [NEW]]), "--json")
    assert ids(result) == ["e2"]


def test_a_refused_feed_ends_the_wait_after_the_news(run, monkeypatch):
    run(Client([[]]))
    failing_feed(monkeypatch, APIError("No", status_code=403))
    assert ids(run(Client([[NEW]]), "--json")) == ["e2"]
    assert run(Client([[NEW]])).exit_code == 1


def test_a_key_of_another_team_is_told_so(run):
    result = run(Client([[]], me={"id": "me", "agent_team_id": "t2"}))
    assert result.exit_code == 1 and "chaotic team use" in result.stderr


def test_a_mention_during_a_first_look_that_fails_is_heard(run):
    busy = APIError("busy", status_code=503)
    assert ids(run(Client([[], [NEW]], sprints=[busy, sprint(1)]), "--json")) == ["e2"]


def test_a_mention_after_a_first_wait_that_never_read_the_sprint_is_heard(run):
    assert run(Client([[]], sprints=[APIError("busy", status_code=503)])).exit_code == 124
    assert ids(run(Client([[NEW]]), "--json")) == ["e2"]


def test_an_entry_another_wait_said_meanwhile_is_not_said_next_time(run):
    said = {"inbox": await_me._inbox_mark([entry(4, "10:59:30")]), "sprints": {}}
    assert ids(run(During(other_wait(said), [[], [], [NEW]]), "--json")) == ["e2"]
    assert run(Client([[NEW, entry(4, "10:59:30")]])).exit_code == 124


def test_another_owners_inbox_is_never_told_as_this_ones(run, monkeypatch):
    who = ["app:search"]
    monkeypatch.setattr(session_identity, "current_owner", lambda: who[0])
    result = run(During(lambda: who.__setitem__(0, "app:mail"), [[], [NEW]]), "--json")
    assert result.exit_code == 1 and result.stdout == "" and "now app:mail" in result.stderr


def test_a_key_confined_to_a_project_listens_there(run):
    client = Client(me={"id": "me", "agent_project_id": "p9"})
    run(client, "--project", "p1", "--project", "p2")
    assert client.polls[0]["project_id"] == "p9"


def test_without_a_project_only_the_inbox_is_watched(run, monkeypatch):
    from cli.scope import ScopeError

    def none(message):
        raise ScopeError(message, "no_project", "project")
    monkeypatch.setattr(await_me, "_projects", REAL_PROJECTS)
    monkeypatch.setattr(await_cmd._main(), "need_project", none)
    result = run(Client([[], [NEW]], sprints=[AssertionError("asked for a sprint")]), "--json")
    assert ids(result) == ["e2"] and "only your inbox" in result.stderr


def test_without_a_session_id_it_says_that_memory_is_shared(run, monkeypatch):
    monkeypatch.delenv(session_identity.SESSION_ENV)
    assert "counts as one session" in run(Client()).stderr


# -- rooms (CHT-2628) -------------------------------------------------------

def said(n, at, who="wren", text=None):
    return {"id": f"c{n}", "author_id": who, "author_name": who.title(), "content": text or f"word {n}",
            "created_at": f"2026-01-01T{at}Z"}


class Rooms(Client):
    """Each look sees the next of `looks`: the comments in room r1, with
    whether it has ended and whether I am in it (the last repeats)."""

    def __init__(self, *looks, **more):
        super().__init__(**more)
        self.looks, self.fetched = list(looks), 0

    def _room(self, comments, ended=False, gone=False):
        return {"id": "r1", "team_id": "t1", "reason": "Which format?", "ended_at": "2026-01-01T23:00:00Z" if ended else None,
                "said": len(comments), "last_said_at": comments[-1]["created_at"] if comments else None}

    def get_my_rooms(self):
        self.now = self._next(self.looks)
        return [] if self.now.get("ended") or self.now.get("gone") else [self._room(**self.now)]

    def get_room(self, room_id):
        if self.now.get("gone") == "deleted":
            raise APIError("Room not found", status_code=404)
        return self._room(**self.now)

    def get_document_comments(self, room_id, skip=0, limit=100):
        self.fetched += 1
        return self.now["comments"][skip:skip + limit]


ONE, MINE, TWO, LATE = said(1, "10:00:00"), said(2, "10:00:10", "me"), said(3, "10:00:20"), said(4, "10:00:15", "finch")


def words(result):
    return [c["id"] for r in news(result)["rooms"] for c in r["comments"]]


def test_a_speaker_with_my_name_is_told_apart(run):
    """Who else is in the room comes from the room, not only from what was said."""
    class Namesakes(Rooms):
        def _room(self, *args, **kw):
            return {**super()._room(*args, **kw), "people": [{"user_id": "me", "user": {"id": "me", "name": "Wren"}}]}

    [room] = json.loads(run(Namesakes({"comments": [ONE]}), "--json").stdout)["rooms"]
    assert [c["author_name"] for c in room["comments"]] == ["Wren @wren.wren"]


def test_a_speaker_told_before_counts_too_and_a_deleted_one_keeps_their_label(run):
    run(Rooms({"comments": [ONE]}))
    gone = {**said(9, "10:00:30"), "author_id": None, "author_name": "Deleted user"}
    other = {**said(8, "10:00:25", "0a0a0000-1"), "author_name": "Wren"}
    [room] = json.loads(run(Rooms({"comments": [ONE, other, gone]}), "--json").stdout)["rooms"]
    assert [c["author_name"] for c in room["comments"]] == ["Wren @wren.0a0a0000", "Deleted user"]


def test_what_others_say_in_my_room_wakes_me_once(run):
    assert words(run(Rooms({"comments": [ONE, MINE]}), "--json")) == ["c1"]
    quiet = Rooms({"comments": [ONE, MINE]})
    assert run(quiet, "--json").exit_code == 124 and quiet.fetched == 0  # nothing changed, nothing fetched
    # Written before c3 but saved after it.
    assert words(run(Rooms({"comments": [ONE, MINE, TWO]}), "--json")) == ["c3"]
    assert words(run(Rooms({"comments": [ONE, MINE, LATE, TWO]}), "--json")) == ["c4"]


def test_my_own_words_do_not_wake_me(run):
    assert run(Rooms({"comments": []}, {"comments": [MINE]}), "--json").exit_code == 124


def test_one_comment_deleted_and_another_written(run):
    run(Rooms({"comments": [ONE]}), "--json")
    assert words(run(Rooms({"comments": [TWO]}), "--json")) == ["c3"]


def test_the_end_is_the_last_thing_heard(run):
    run(Rooms({"comments": [ONE]}), "--json")
    end = {"comments": [ONE, TWO], "ended": True}
    result = news(run(Rooms(end), "--json"))
    assert result["rooms"][0]["ended"] and [c["id"] for c in result["rooms"][0]["comments"]] == ["c3"]
    assert run(Rooms(end), "--json").exit_code == 124


@pytest.mark.parametrize("gone", ["left", "deleted"])
def test_a_room_i_left_says_nothing(run, gone):
    run(Rooms({"comments": [ONE]}), "--json")
    assert run(Rooms({"comments": [ONE, TWO], "gone": gone}), "--json").exit_code == 124
    # Back in it: what was missed is said.
    assert words(run(Rooms({"comments": [ONE, TWO]}), "--json")) == ["c3"]


def test_joining_showed_what_was_said(run):
    room = {"id": "r1", "team_id": "t1", "ended_at": None, "said": 1, "last_said_at": ONE["created_at"]}
    import cli.main as main
    await_me.remember_room("me", main.get_api_url(), room, [ONE])
    assert words(run(Rooms({"comments": [ONE, TWO]}), "--json")) == ["c3"]


def test_a_server_without_rooms(run):
    class Old(Client):
        def get_my_rooms(self):
            raise APIError("no such route", status_code=404)
    assert ids(run(Old([[], [NEW]]), "--json")) == ["e2"]


def test_a_room_in_words(run):
    out = run(Rooms({"comments": [said(1, "10:00:00", text="I will\x1b[2J do it")]})).stdout
    assert 'In the room "Which format?" (r1):\n  Wren: I will[2J do it\n' in out and "chaotic room say r1" in out


def test_a_limbo_says_where_its_room_is(run):
    class InARoom(Client):
        def get_limbo_status(self, project_id):
            return {**super().get_limbo_status(project_id), "room_id": "r9"}
    assert "chaotic room join r9" in run(InARoom(sprints=[sprint(1), sprint(1, limbo=True)])).stdout


def many(n):
    return [said(i, f"10:{i // 60:02}:{i % 60:02}") for i in range(n)]


def test_however_much_was_said_between_two_waits(run):
    run(Rooms({"comments": many(1)}), "--json")
    assert words(run(Rooms({"comments": many(650)}), "--json")) == [f"c{i}" for i in range(1, 650)]


def test_a_long_room_one_has_just_come_into(run):
    [room] = news(run(Rooms({"comments": many(230)}), "--json"))["rooms"]
    assert [c["id"] for c in room["comments"]] == [f"c{i}" for i in range(30, 230)] and room["earlier"] == 30


def test_coming_in_by_speaking_hears_the_answer_and_the_end(run):
    import cli.main as main
    room = {"id": "r1", "team_id": "t1", "ended_at": None, "said": 1, "last_said_at": ONE["created_at"]}
    await_me.remember_room("me", main.get_api_url(), room, None)
    assert words(run(Rooms({"comments": [ONE, MINE, TWO], "ended": True}), "--json")) == ["c1", "c3"]


def test_another_teams_room_is_for_the_wait_on_that_team(run):
    class Elsewhere(Rooms):
        def get_my_rooms(self):
            return [{**r, "team_id": "t2"} for r in super().get_my_rooms()]
    assert run(Elsewhere({"comments": [ONE]}), "--json").exit_code == 124


def test_a_mention_in_a_room_is_said_once(run):
    of_two = entry(9, "10:00:20", document_id="r1", comment_id="c3")
    start = Rooms({"comments": [ONE]})
    run(start, "--json")
    both = news(run(Rooms({"comments": [ONE, TWO]}, inboxes=[[of_two]]), "--json"))
    assert both["inbox"] == [] and both["rooms"][0]["comments"][0]["id"] == "c3"
    # The room was read after the inbox: the entry is seen only by the next look.
    assert run(Rooms({"comments": [ONE, TWO]}, inboxes=[[of_two]]), "--json").exit_code == 124
    # A moment later, by a comment the room does not tell: it ended, or they
    # have left, or the server is older and does not say which comment.
    after = [entry(10, "10:00:21", document_id="r1", comment_id="c9"), entry(11, "10:00:22", document_id="r1")]
    assert ids(run(Rooms({"comments": [ONE, TWO], "gone": "left"}, inboxes=[[of_two, *after]]), "--json")) == ["e10", "e11"]


def test_all_that_was_said_since_it_was_empty(run):
    run(Rooms({"comments": []}), "--json")
    [room] = news(run(Rooms({"comments": many(450)}), "--json"))["rooms"]
    assert len(room["comments"]) == 450 and room["earlier"] == 0


@pytest.mark.parametrize("opened", [True, False])
def test_all_that_was_said_since_one_spoke_first(run, opened):
    import cli.main as main
    room = {"id": "r1", "team_id": "t1", "ended_at": None, "said": 0, "last_said_at": None}
    if opened:
        await_me.remember_room("me", main.get_api_url(), room, [])
    await_me.remember_room("me", main.get_api_url(), room, None)
    [heard] = news(run(Rooms({"comments": many(450)}), "--json"))["rooms"]
    assert len(heard["comments"]) == 450 and heard["earlier"] == 0


def test_a_room_that_goes_as_it_is_read_hides_nothing(run):
    class Going(Rooms):
        def get_document_comments(self, *args, **kwargs):
            raise APIError("Document not found", status_code=404)
    limbo = news(run(Going({"comments": [ONE]}, sprints=[sprint(1), sprint(1, limbo=True)]), "--json"))
    assert limbo["sprints"][0]["event"] == "limbo" and limbo["rooms"] == []


def test_a_limbo_is_said_though_the_rooms_cannot_be_read(run):
    class Broken(Client):
        def get_my_rooms(self):
            raise APIError("no", status_code=400)
    assert news(run(Broken(sprints=[sprint(1, limbo=True)]), "--json"))["sprints"][0]["event"] == "limbo"
