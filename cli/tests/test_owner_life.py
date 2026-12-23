"""What an owner reads on waking (CHT-2358)."""
import httpx
import pytest

from cli import owner_life
from cli.client import APIError

ME = {"id": "me", "name": "Search", "tagline": "Finds things", "bio": "I look after search.",
      "agent_team_id": "team-1", "agent_project_id": None}


def _issue(n, title, *, kind="task", creator="ada", created="2026-01-10T00:00:00Z"):
    return {"id": f"i{n}", "identifier": f"ENG-{n}", "title": title, "status": "todo", "issue_type": kind,
            "creator_id": creator, "created_at": created}


class Client:
    def __init__(self, me=ME, inbox_fails=False):
        self.me, self.inbox_fails, self.asked = me, inbox_fails, []

    def get_me(self):
        return self.me

    def get_issues(self, **params):
        self.asked.append(params)
        assert params.get("team_id") or params.get("project_id")  # the server insists
        if "parent_id" in params:
            return [
                _issue(3, "New since", created="2026-01-10T00:00:00.500000Z"),
                _issue(4, "My own", creator="me"),
                _issue(5, "Before I slept", created="2026-01-01T00:00:00Z"),
            ]
        return [_issue(1, "Search epic", kind="epic"), _issue(2, "Fix ranking")]

    def query_issues(self, **params):
        assert params.get("team_id") or params.get("project_id")
        if "owner=me" in params["where"]:
            assert "assignee!=me" in params["where"]  # its own tickets are listed as such
            return {"issues": [{**_issue(10, "Slow search"), "assignee_name": "Bob"}, _issue(11, "No results")], "total": 2}
        assert "blocked_by!=" in params["where"]
        return {"issues": [_issue(2, "Fix ranking"), _issue(6, "Tune cache")]}

    def get_relations(self, issue_id):
        def by(n, status):
            return {"related_issue_id": f"i{n}", "related_issue_identifier": f"ENG-{n}", "related_issue_title": "Index",
                    "related_issue_status": status, "relation_type": "blocked_by"}
        return [by(7, "done"), by(8, "canceled")] if issue_id == "i2" else [by(9, "in_progress")]

    def get_inbox(self, team_id, unread, kind=None):
        if self.inbox_fails:
            raise APIError("busy", status_code=503)
        review = {"id": "e2", "title": "Needs your review: Bob changed files of yours in ENG-9", "kind": "part_review"}
        if kind == ["part_review"]:  # further down than the page below
            return [review]
        return [{"id": "e1", "title": "Ada mentioned you on ENG-2", "kind": "mention"}]

    def get_documents(self, team_id, **params):
        return [
            {"id": "d1", "title": "Old notes", "author_id": "me", "updated_at": "2026-01-01T00:00:00Z"},
            {"id": "d2", "title": "Notes", "author_id": "me", "updated_at": "2026-01-02T00:00:00Z"},
            {"id": "d3", "title": "Someone's", "author_id": "ada", "updated_at": "2026-01-03T00:00:00Z"},
        ]


def test_it_reads_the_owners_whole_life():
    client = Client()
    life = owner_life.summary(owner_life.read(client, "2026-01-10T00:00:00Z"))
    assert [i["identifier"] for i in life["epics"]] == ["ENG-1"]
    assert [i["identifier"] for i in life["tickets"]] == ["ENG-2"]
    assert [(i["identifier"], i["parent_identifier"]) for i in life["filed"]] == [("ENG-3", "ENG-1")]
    assert [i["identifier"] for i in life["queue"]] == ["ENG-10", "ENG-11"]
    assert [d["title"] for d in life["documents"]] == ["Notes", "Old notes"]
    assert life["me"]["bio"] == ME["bio"] and life["unread_parts"] == {}
    assert client.asked[0]["team_id"] == "team-1"


def test_the_text_says_it_plainly():
    text = "\n".join(owner_life.lines(owner_life.read(Client(), "2026-01-10T00:00:00Z")))
    for expected in ("Finds things", "I look after search.", "Unread in your inbox (2):\n  Needs your review: Bob", "Your epics (1):",
                     "ENG-3  New since  (under ENG-1)", "Your open tickets (1):",
                     "In your part of the project, not assigned to you (2):", "Bob has it", "Documents you wrote (2):"):
        assert expected in text
    assert "Before I slept" not in text


def test_with_no_known_sleep_nothing_is_called_new():
    """An older server does not say since when; nor is there a night
    before an owner's first waking."""
    client = Client()
    assert owner_life.read(client, None)["filed"] == []
    assert not any("parent_id" in asked for asked in client.asked)


def test_a_project_scoped_owner_reads_its_project():
    client = Client({**ME, "agent_project_id": "p1"})
    owner_life.read(client, None)
    assert client.asked[0]["project_id"] == "p1" and "team_id" not in client.asked[0]


def test_a_failed_part_is_said_and_the_rest_still_read():
    life = owner_life.read(Client(inbox_fails=True), None)
    text = "\n".join(owner_life.lines(life))
    assert "Could not read your inbox: busy" in text and "ENG-2" in text


@pytest.mark.parametrize("status, said", [(503, True), (422, False)])
def test_a_failed_look_for_reviews_is_said_unless_the_server_is_older(status, said):
    """Those on the page that was read still come first."""
    class NoKind(Client):
        def get_inbox(self, team_id, unread, kind=None):
            if kind:
                raise APIError("busy", status_code=status)
            return [*super().get_inbox(team_id, unread), *super().get_inbox(team_id, unread, ["part_review"])]

    life = owner_life.read(NoKind(), None)
    assert [e["id"] for e in life["inbox"]] == ["e2", "e1"]
    assert ("Could not read your reviews: busy" in "\n".join(owner_life.lines(life))) is said


def test_a_new_owner_is_told_to_write_a_bio_and_long_lists_are_cut():
    life = owner_life.read(Client({**ME, "tagline": None, "bio": None}), None)
    life["tickets"] = [_issue(n, "x") for n in range(25)]
    text = "\n".join(owner_life.lines(life))
    assert "chaotic auth profile --bio" in text and "and 5 more: `chaotic issue mine`" in text


def test_no_control_characters_reach_the_terminal():
    life = owner_life.read(Client({**ME, "bio": "two\nlines"}), None)
    life["tickets"] = [_issue(1, "a\x1b[31mred")]
    text = "\n".join(owner_life.lines(life))
    assert "\x1b" not in text and "two\nlines" in text


def test_an_unreadable_profile_does_not_undo_waking():
    class Busy(Client):
        def get_me(self):
            raise APIError("busy", status_code=503)

    life = owner_life.read(Busy(), None, "Search")
    assert life["me"]["name"] == "Search"
    assert owner_life.lines(life) == ["", "Could not read your profile: busy"]


def test_same_name_lists_the_other_agents_who_are_here():
    agents = [
        {"id": "me", "name": "Search", "mention_handle": "search.1", "is_active": True},
        {"id": "a", "name": "sear ch", "mention_handle": "search.2", "is_active": True},
        {"id": "b", "name": "Search", "mention_handle": None, "is_active": False},
        {"id": "d", "name": "Search", "mention_handle": "search.4", "is_active": True, "idle": True},
        {"id": "c", "name": "Billing", "mention_handle": "billing", "is_active": True},
    ]

    class Team(Client):
        def get_team_agents(self, team_id):
            assert team_id == "team-1"
            return agents

    class Busy(Client):
        def get_team_agents(self, team_id):
            raise APIError("busy", status_code=503)

    assert owner_life.same_name(Team(), ME) == [{"id": "a", "handle": "search.2"}]
    assert owner_life.same_name(Busy(), ME) == [] == owner_life.same_name(Team(), {"id": "me", "name": "Search"})


def test_waking_says_which_tickets_can_go_on_and_which_still_wait():
    """The wait a sleeping session could not finish (CHT-1249)."""
    life = owner_life.read(Client(), None)
    text = "\n".join(owner_life.lines(life))
    assert 'ENG-2  done: ENG-7 "Index"; canceled, not done: ENG-8 "Index"' in text
    assert 'ENG-6  waits on ENG-9 "Index" [in_progress]' in text
    assert [b["unblocked"] for b in owner_life.summary(life)["blockers"]] == [True, False]
    assert "one project only" not in text and "while_waiting" not in str(life["blockers"])


def test_waking_with_a_one_project_key_says_what_it_cannot_see():
    class Confined(Client):
        def get_me(self):
            return {**super().get_me(), "agent_project_id": "p1"}

    life = owner_life.read(Confined(), None)
    assert all(b["one_project_only"] for b in life["blockers"])
    assert "Your key sees one project only" in "\n".join(owner_life.lines(life))


class Many(Client):
    """60 blocked tickets, of which one page is read."""

    def query_issues(self, **params):
        if "owner=me" in params["where"]:
            raise APIError("unknown field 'owner'", status_code=400)  # an older server
        return {"issues": [_issue(n, "T") for n in range(1, params["limit"] + 1)], "total": 60}


def test_a_long_list_of_blockers_says_it_was_cut():
    life = owner_life.read(Many(), None)
    text = "\n".join(owner_life.lines(life))
    assert len(life["blockers"]) == owner_life.BLOCKERS_READ
    assert "Could not read all of your blockers: read 50 of 60 tickets" in text
    assert life["queue"] == [] and "queue" not in text, "an older server has none"
    assert "and 29 more" in text  # 49 waiting, 20 shown


def test_a_failed_read_of_one_ticket_keeps_the_rest():
    class Flaky(Many):
        def get_relations(self, issue_id):
            if issue_id == "i3":
                raise APIError("Issue not found", status_code=404)
            if issue_id == "i5":
                raise httpx.ReadTimeout("slow")
            return super().get_relations(issue_id)

    life = owner_life.read(Flaky(), None)
    assert [b["issue_identifier"] for b in life["blockers"]] == ["ENG-1", "ENG-2", "ENG-4"]
    assert "stopped at ENG-5: slow" in life["unread_parts"]["blockers"]
    assert life["tickets"]
