"""E2E: `await issue ID --until-unblocked`, and the same answer on waking (CHT-1249)."""
import json
import threading
import time
from unittest.mock import patch

import httpx
from click.testing import CliRunner

from conftest import TEST_BASE_URL


def _cli(key, team_id, *args):
    from cli.main import cli as chaotic_cli

    with patch("cli.client.get_api_url", return_value=TEST_BASE_URL), \
         patch("cli.client.get_token", return_value=None), \
         patch("cli.client.get_api_key", return_value=key), \
         patch("cli.main.get_token", return_value=None), \
         patch("cli.main.get_api_key", return_value=key), \
         patch("cli.main.get_current_team", return_value=team_id), \
         patch("cli.main.get_current_project", return_value=None):
        return CliRunner().invoke(chaotic_cli, list(args))


def test_it_wakes_when_the_last_blocker_closes(api_client, auth_token, test_team, test_project):
    key = api_client.create_project_agent(test_project["id"], "Lane")["api_key"]
    mine, first, second = (api_client.create_issue(test_project["id"], t) for t in ("Mine", "First", "Second"))
    api_client.create_relation(first["id"], mine["id"], "blocks")

    def wait(*args):
        return _cli(key, test_team["id"], "await", "issue", mine["identifier"], "--until-unblocked", "--json", *args)

    left = wait("--timeout", "1s")
    assert left.exit_code == 124, left.output
    assert [b["identifier"] for b in json.loads(left.stdout)["still_open"]] == [first["identifier"]]

    # Over plain HTTP: _cli patches the credentials of every Client in the
    # process, so another person's changes cannot go through one.
    def others():
        with httpx.Client(base_url=TEST_BASE_URL, headers={"Authorization": f"Bearer {auth_token}"}) as person:
            time.sleep(0.5)
            person.post(f"/issues/{second['id']}/relations", json={
                "related_issue_id": mine["id"], "relation_type": "blocks"}).raise_for_status()
            person.patch(f"/issues/{first['id']}", json={"status": "done"}).raise_for_status()
            time.sleep(0.5)
            person.patch(f"/issues/{second['id']}", json={"status": "canceled"}).raise_for_status()

    with patch("cli.commands.await_unblocked._UNBLOCKED_INTERVAL", 0.1):
        thread = threading.Thread(target=others)
        thread.start()
        woke = wait("--timeout", "20s")
        thread.join()
    assert woke.exit_code == 0, woke.output
    answer = json.loads(woke.stdout)
    assert [b["identifier"] for b in answer["done"]] == [first["identifier"]]
    assert [b["identifier"] for b in answer["canceled"]] == [second["identifier"]]


def test_waking_reads_the_same_answer(api_client, test_team, test_project):
    from cli import owner_life
    from cli.client import Client

    agent = api_client.create_project_agent(test_project["id"], "Lane")
    free, stuck, blocker, still = (
        api_client.create_issue(test_project["id"], t) for t in ("Free", "Stuck", "Blocker", "Still going"))
    api_client.create_relation(blocker["id"], free["id"], "blocks")
    api_client.create_relation(still["id"], stuck["id"], "blocks")
    api_client.update_issue(blocker["id"], status="done")

    with patch("cli.client.get_api_url", return_value=TEST_BASE_URL), \
         patch("cli.client.get_token", return_value=None), \
         patch("cli.client.get_api_key", return_value=agent["api_key"]):
        client = Client()
        me = client.get_me()["id"]
        for issue in (free, stuck):
            api_client.update_issue(issue["id"], assignee_id=me)
        life = owner_life.read(client, None)
    assert life["unread_parts"] == {}
    assert {b["issue_identifier"]: b["unblocked"] for b in life["blockers"]} == {
        free["identifier"]: True, stuck["identifier"]: False}
