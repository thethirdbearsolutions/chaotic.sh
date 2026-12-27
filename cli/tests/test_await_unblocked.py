"""`chaotic await issue X --until-unblocked` (CHT-1249)."""
import json
import os
import signal

import click
import httpx
import pytest
from click.testing import CliRunner

from cli.client import APIError
from cli.commands import await_cmd, await_poll, await_unblocked


def _blocker(n, status, title=None):
    return {"id": f"r{n}", "issue_id": "i1", "related_issue_id": f"i{n}", "relation_type": "blocked_by",
            "related_issue_identifier": f"ENG-{n}", "related_issue_title": title or f"Ticket {n}",
            "related_issue_status": status, "direction": "incoming"}


BLOCKS = {**_blocker(9, "todo"), "relation_type": "blocks", "direction": "outgoing"}


class Clock:
    """time.time/time.sleep, without the waiting."""

    def __init__(self):
        self.now, self.slept = 1000.0, []

    def time(self):
        return self.now

    def sleep(self, seconds):
        self.slept.append(seconds)
        self.now += seconds


class Client:
    """Answers each look with the next of `looks` (the last one repeats):
    a list of relations, or an exception to raise."""

    def __init__(self, looks, statuses=("todo",), me=None):
        self.looks, self.statuses, self.me = list(looks), list(statuses), me or {"id": "me"}

    @staticmethod
    def _next(items):
        item = items.pop(0) if len(items) > 1 else items[0]
        if isinstance(item, Exception):
            raise item
        return item

    def _issue(self, status):
        return {"id": "i1", "identifier": "ENG-1", "title": "Mine", "status": status, "team_id": "t1"}

    def get_issue_by_identifier(self, identifier):
        return self._issue("todo")

    def get_issue(self, issue_id):
        return self._issue(self._next(self.statuses))

    def get_relations(self, issue_id):
        return self._next(self.looks)

    def get_me(self):
        return self.me


@pytest.fixture
def run(monkeypatch):
    clock = Clock()
    for module in (await_cmd, await_poll, await_unblocked):
        monkeypatch.setattr(module, "time", clock)

    def _run(client, *extra):
        for module in (await_cmd, await_unblocked):
            monkeypatch.setattr(module, "_client", lambda: client)

        @click.group()
        def root():
            pass

        await_cmd.register(root)
        return CliRunner().invoke(root, ["await", "issue", "ENG-1", "--until-unblocked", *extra])

    _run.clock = clock
    return _run


def test_nothing_in_the_way_returns_at_once(run):
    result = run(Client([[BLOCKS]]), "--json")
    assert result.exit_code == 0 and run.clock.slept == []
    out = json.loads(result.stdout)
    assert out["unblocked"] is True and out["issue_identifier"] == "ENG-1"
    assert out["done"] == out["canceled"] == out["removed"] == out["still_open"] == []


def test_a_blocker_that_closed_before_the_wait_is_still_named(run):
    """The wait was killed with its container and run again: the answer
    does not depend on having been awake when the blocker closed."""
    result = run(Client([[_blocker(2, "done")]]), "--json")
    out = json.loads(result.stdout)
    assert result.exit_code == 0
    assert [(b["identifier"], b["while_waiting"]) for b in out["done"]] == [("ENG-2", False)]


def test_wakes_when_the_last_blocker_closes_and_says_which_was_canceled(run):
    result = run(Client([
        [_blocker(2, "in_progress"), _blocker(3, "todo")],
        [_blocker(2, "done"), _blocker(3, "todo")],
        [_blocker(2, "done"), _blocker(3, "canceled")],
    ]))
    assert result.exit_code == 0 and len(run.clock.slept) == 2
    assert "Nothing is in the way of ENG-1 now." in result.stdout
    assert 'Done: ENG-2 "Ticket 2".' in result.stdout
    assert 'Canceled, not done: ENG-3 "Ticket 3".' in result.stdout


def test_json_keeps_done_and_canceled_apart(run):
    result = run(Client([[_blocker(2, "todo")], [_blocker(2, "canceled")]]), "--json")
    out = json.loads(result.stdout)
    assert out["done"] == [] and out["canceled"][0]["identifier"] == "ENG-2"
    assert out["canceled"][0]["while_waiting"] is True


def test_a_blocker_added_while_waiting_is_waited_for_too(run):
    result = run(Client([
        [_blocker(2, "todo")],
        [_blocker(2, "done"), _blocker(3, "todo")],
        [_blocker(2, "done"), _blocker(3, "done")],
    ]), "--json")
    assert result.exit_code == 0
    assert [b["identifier"] for b in json.loads(result.stdout)["done"]] == ["ENG-2", "ENG-3"]
    assert "waiting on ENG-3" in result.stderr


def test_a_reopened_blocker_is_in_the_way_again(run):
    result = run(Client([
        [_blocker(2, "todo"), _blocker(3, "todo")],
        [_blocker(2, "done"), _blocker(3, "todo")],
        [_blocker(2, "in_progress"), _blocker(3, "done")],
        [_blocker(2, "done"), _blocker(3, "done")],
    ]))
    assert result.exit_code == 0 and len(run.clock.slept) == 3


def test_an_unlinked_blocker_is_not_called_done(run):
    result = run(Client([[_blocker(2, "todo")], []]), "--json")
    out = json.loads(result.stdout)
    assert result.exit_code == 0 and out["done"] == [] and out["removed"][0]["identifier"] == "ENG-2"


@pytest.mark.parametrize("extra", [(), ("--json",)])
def test_a_timeout_says_what_is_left(run, extra):
    result = run(Client([[_blocker(2, "done"), _blocker(3, "in_progress")]]), "--timeout", "1m", *extra)
    assert result.exit_code == 124 and sum(run.clock.slept) == pytest.approx(60)
    if extra:
        out = json.loads(result.stdout)
        assert out["unblocked"] is False and out["still_open"][0]["identifier"] == "ENG-3"
    else:
        assert result.stdout == ""
        assert 'still waiting on ENG-3 "Ticket 3" [in_progress]' in result.stderr


def test_a_server_never_reached_is_not_reported_as_unblocked(run):
    result = run(Client([httpx.ReadTimeout("slow")]), "--timeout", "1m", "--json")
    assert result.exit_code == 124 and result.stdout == ""


def test_errors_that_pass_are_waited_out(run):
    result = run(Client([APIError("busy", status_code=503), httpx.ConnectError("down"), []]))
    assert result.exit_code == 0 and len(run.clock.slept) == 2


def test_the_ticket_deleted_while_waiting_ends_it(run):
    result = run(Client([[_blocker(2, "todo")]], statuses=["todo", APIError("Issue not found", status_code=404)]))
    assert result.exit_code == 1 and "Issue not found" in result.stderr


@pytest.mark.parametrize("status", ["done", "canceled"])
def test_the_ticket_itself_closing_ends_it(run, status):
    """Exit 1, so `await ... && issue start` does not reopen it."""
    result = run(Client([[_blocker(2, "todo")]], statuses=["todo", status]), "--json")
    assert result.exit_code == 1 and result.stdout == "" and f"itself {status}" in result.stderr


@pytest.mark.parametrize("extra", [("--type", "commented"), ("--until", "true"), ("--for-me",)])
def test_event_filters_are_refused(run, extra):
    result = run(Client([[]]), *extra)
    assert result.exit_code == 2 and "--until-unblocked" in result.stderr


def test_a_one_project_key_is_told_what_it_cannot_see(run):
    result = run(Client([[]], me={"id": "me", "agent_project_id": "p1"}), "--json")
    assert json.loads(result.stdout)["one_project_only"] is True
    assert "one project only" in result.stderr


def test_titles_cannot_write_to_the_terminal(run):
    result = run(Client([[_blocker(2, "done", title="a\x1b[2Jb\nc")]]))
    assert "\x1b" not in result.stdout and 'ENG-2 "a [2Jb c"' in result.stdout


def test_sigterm_ends_it_cleanly(run):
    client = Client([[_blocker(2, "todo")]])
    client.get_relations = lambda issue_id: os.kill(os.getpid(), signal.SIGTERM)
    assert run(client).exit_code == 143


def _pipe_run(run, monkeypatch, client, stream, *extra):
    """Run with a reader that has gone away from stdout or stderr."""
    def broken(*args, **kwargs):
        raise BrokenPipeError
    if stream == "stderr":
        for module in (await_poll, await_unblocked):
            monkeypatch.setattr(module, "_stderr", broken)
    else:
        monkeypatch.setattr(await_unblocked.json, "dumps", broken)
    return run(client, "--json", *extra)


@pytest.mark.parametrize("stream", ["stdout", "stderr"])
def test_a_closed_pipe_never_turns_still_blocked_into_exit_0(run, monkeypatch, stream):
    result = _pipe_run(run, monkeypatch, Client([[_blocker(2, "todo")]]), stream, "--timeout", "1m")
    assert result.exit_code == 124


def test_a_closed_pipe_after_the_last_blocker_closed_is_exit_0(run, monkeypatch):
    assert _pipe_run(run, monkeypatch, Client([[]]), "stdout").exit_code == 0


class OneProject(Client):
    """A key that sees one project; `gone` are ids it can no longer read."""

    def __init__(self, looks, gone=(), **kwargs):
        super().__init__(looks, me={"id": "me", "agent_project_id": "p1"}, **kwargs)
        self.gone = gone

    def get_issue(self, issue_id):
        if issue_id in self.gone:
            raise APIError("Issue not found", status_code=404)
        return super().get_issue(issue_id)


def test_a_blocker_moved_out_of_sight_is_not_called_unblocked(run):
    result = run(OneProject([[_blocker(2, "todo")], []], gone=["i2"]), "--json")
    assert result.exit_code == 1 and result.stdout == ""
    assert "ENG-2" in result.stderr and "may still be in the way" in result.stderr


def test_a_blocker_unlinked_in_sight_of_a_one_project_key_is(run):
    result = run(OneProject([[_blocker(2, "todo")], []]), "--json")
    assert result.exit_code == 0 and json.loads(result.stdout)["removed"][0]["identifier"] == "ENG-2"


def test_not_knowing_what_the_key_sees_is_null_not_false(run):
    client = Client([[]])
    client.get_me = lambda: (_ for _ in ()).throw(APIError("no", status_code=403))
    result = run(client, "--json")
    assert json.loads(result.stdout)["one_project_only"] is None and "could not tell" in result.stderr


def test_a_removed_blocker_has_the_status_last_seen(run):
    result = run(Client([
        [_blocker(2, "in_progress"), _blocker(3, "todo")],
        [_blocker(2, "done"), _blocker(3, "todo")],
        [_blocker(3, "done")],
    ]), "--json")
    assert [(b["identifier"], b["status"]) for b in json.loads(result.stdout)["removed"]] == [("ENG-2", "done")]


def test_a_blocker_added_and_closed_between_looks_closed_while_waiting(run):
    result = run(Client([
        [_blocker(2, "todo"), _blocker(4, "done")],
        [_blocker(2, "done"), _blocker(3, "done"), _blocker(4, "done")],
    ]), "--json")
    assert {b["identifier"]: b["while_waiting"] for b in json.loads(result.stdout)["done"]} == {
        "ENG-2": True, "ENG-3": True, "ENG-4": False}


def test_a_timeout_with_the_server_gone_says_how_old_the_answer_is(run):
    result = run(Client([[_blocker(2, "todo")], httpx.ConnectError("down")]), "--timeout", "10m", "--json")
    assert result.exit_code == 124
    as_of = json.loads(result.stdout)["as_of"]
    assert as_of == "1970-01-01T00:16:40+00:00"  # the first look, at 1000 s
    assert f"this is how it was at {as_of}" in result.stderr
