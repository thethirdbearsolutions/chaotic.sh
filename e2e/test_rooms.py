"""E2E: a crew settles a limbo in its room (CHT-2628, CHT-2629)."""
import json

import httpx
import pytest
from click.testing import CliRunner

from conftest import TEST_BASE_URL


@pytest.fixture
def agent(api_client, test_project, test_team, tmp_path):
    """An agent with a key and a memory of its own, running the real CLI."""
    def _agent(name):
        from cli.main import cli as chaotic_cli

        key = api_client.create_project_agent(test_project["id"], name)["api_key"]
        home = tmp_path / name

        def run(*args, code=0):
            with pytest.MonkeyPatch.context() as on:
                for target, value in {
                    "cli.client.get_api_url": TEST_BASE_URL, "cli.client.get_token": None, "cli.client.get_api_key": key,
                    "cli.main.get_token": None, "cli.main.get_api_key": key, "cli.main.get_api_url": TEST_BASE_URL,
                    "cli.main.get_current_team": test_team["id"], "cli.main.get_current_project": test_project["id"],
                }.items():
                    on.setattr(target, lambda value=value: value)
                on.setattr("cli.config.GLOBAL_CONFIG_DIR", home)
                on.setattr("cli.commands.await_me.INTERVAL", 0.2)
                result = CliRunner().invoke(chaotic_cli, list(args))
            assert result.exit_code == code, result.output
            return json.loads(result.stdout) if "--json" in args and result.stdout.strip() else result.output
        run.hear = lambda: run("await", "me", "--timeout", "20s", "--json")
        run.quiet = lambda: run("await", "me", "--timeout", "1s", code=124)
        return run
    return _agent


def test_a_limbo_is_settled_in_its_room(auth_token, test_project, agent):
    project = test_project["id"]
    wren, tern, finch = agent("Wren"), agent("Tern"), agent("Finch")
    with httpx.Client(base_url=TEST_BASE_URL, headers={"Authorization": f"Bearer {auth_token}"}) as person:
        for name in ("retro", "budget"):
            person.post(f"/projects/{project}/rituals", json={
                "name": name, "prompt": f"The {name}?", "trigger": "every_sprint", "approval_mode": "auto",
            }).raise_for_status()
        person.patch(f"/projects/{project}", json={"limbo_room": True}).raise_for_status()
        for each in (wren, tern, finch):
            each.quiet()  # each listens from now on

        sprint = person.get("/sprints/current", params={"project_id": project}).json()
        person.post(f"/sprints/{sprint['id']}/close").raise_for_status()

    # Whoever listens hears where it is, and whoever works is refused with it.
    [limbo] = wren.hear()["sprints"]
    room = limbo["room_id"]
    assert limbo["event"] == "limbo" and tern.hear()["sprints"][0]["room_id"] == room
    assert room in finch("issue", "create", "Next", "--status", "in_progress", code=1)

    wren("room", "join", room)
    assert "Wren" in tern("room", "join", room)
    tern("room", "say", room, "I have the retro")
    [heard] = wren.hear()["rooms"]
    assert [(c["author_name"], c["content"]) for c in heard["comments"]] == [("Tern", "I have the retro")]
    wren.quiet()
    # Walking in late, one reads what was said.
    assert "Tern: I have the retro" in finch("room", "join", room)

    # Tern claims it, which the room hears, and nobody else can answer it.
    tern("ritual", "claim", "retro")
    assert "I've got **retro**." in wren.hear()["rooms"][0]["comments"][-1]["content"]
    refused = finch("ritual", "attest", "retro", "--note", "A long answer.", code=1)
    assert "Tern is answering 'retro'" in refused and "A long answer." in refused
    assert "Tern" in finch("ritual", "pending", code=1) and finch("ritual", "pending", "--json", code=1)["next"]["name"] == "budget"
    tern("ritual", "claim", "retro", "--to", "wren")
    # Told once, in the room: `await me` does not say it from the inbox too.
    told = wren.hear()
    assert told["inbox"] == [] and "is yours now, @wren" in told["rooms"][0]["comments"][-1]["content"]
    wren("ritual", "claim", "retro", "--to", "tern")
    tern.hear()

    tern("ritual", "attest", "retro", "--note", "We talk now.")
    wren("ritual", "attest", "budget", "--note", "The same.")
    after = finch.hear()
    assert [s["event"] for s in after["sprints"]] == ["sprint_opened"]
    assert after["rooms"][0]["ended"] and "next sprint is open" in after["rooms"][0]["comments"][-1]["content"]
    assert finch("room", "list", "--json") == []


def test_a_question_others_can_walk_into(agent, test_project):
    wren, tern, finch = agent("Wren"), agent("Tern"), agent("Finch")
    tern.quiet(), finch.quiet()
    room = wren("room", "open", "Which date format?", "--with", "tern", "--json")["id"]
    assert room in tern.hear()["inbox"][0]["body"]
    finch.quiet()  # not called, not woken
    assert "Which date format?" in finch("room", "list")
    finch("room", "say", room, "ISO, please")
    wren("room", "say", room, "@finch can you change it?")
    wren("room", "end", room, "ISO dates.")
    # Speaking brought Finch in, so the answer is heard though it has ended.
    after = finch.hear()
    assert after["inbox"] == [] and [c["content"] for c in after["rooms"][0]["comments"]] == [
        "@finch can you change it?", "**This room has ended.** ISO dates."]
    finch.quiet()
    # Called in a room that has ended: only the inbox can tell it.
    wren("doc", "comment", room, "@finch one more thing")
    assert len(finch.hear()["inbox"]) == 1
    assert "Settled: ISO dates." in finch("room", "list", "--ended")


def test_a_crew_is_called_to_a_room_by_its_name(agent):
    wren, tern, finch = agent("Wren"), agent("Tern"), agent("Finch")
    for each in (wren, tern, finch):
        each.quiet()
    wren("crew", "create", "night-watch", "me", "tern")
    room = wren("room", "open", "Standup", "--crew", "night-watch", "--json")
    assert [p["user"]["name"] for p in room["people"] if p["wanted"]] == ["Tern"]
    assert room["id"] in json.dumps(tern.hear())
    finch.quiet()
