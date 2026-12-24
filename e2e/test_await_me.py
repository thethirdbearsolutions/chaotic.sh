"""E2E: `await me` hears a mention, a limbo and the next sprint (CHT-2634)."""
import json
import threading
import time
from unittest.mock import patch

import httpx
import pytest
from click.testing import CliRunner

from conftest import TEST_BASE_URL


@pytest.fixture
def wait(tmp_path):
    def _wait(key, team_id, project_id, *args):
        from cli.main import cli as chaotic_cli

        with patch("cli.client.get_api_url", return_value=TEST_BASE_URL), \
             patch("cli.config.GLOBAL_CONFIG_DIR", tmp_path), \
             patch("cli.client.get_token", return_value=None), \
             patch("cli.client.get_api_key", return_value=key), \
             patch("cli.main.get_token", return_value=None), \
             patch("cli.main.get_api_key", return_value=key), \
             patch("cli.main.get_current_team", return_value=team_id), \
             patch("cli.main.get_current_project", return_value=project_id), \
             patch("cli.commands.await_me.INTERVAL", 0.2):
            return CliRunner().invoke(chaotic_cli, ["await", "me", "--json", *args])
    return _wait


def test_a_crew_member_hears_what_is_theirs(api_client, auth_token, test_team, test_project, wait):
    project, team = test_project["id"], test_team["id"]
    key = api_client.create_project_agent(project, "Lane")["api_key"]
    elsewhere = api_client.create_issue(project, "Not Lane's ticket")

    with httpx.Client(base_url=TEST_BASE_URL, headers={"Authorization": f"Bearer {auth_token}"}) as person:
        def post(path, **body):
            person.post(path, json=body).raise_for_status()

        def during(do, *args):
            def later():
                time.sleep(0.7)
                do()
            thread = threading.Thread(target=later)
            thread.start()
            result = wait(key, team, project, "--timeout", "20s", *args)
            thread.join()
            assert result.exit_code == 0, result.output
            return json.loads(result.stdout)

        post(f"/projects/{project}/rituals", name="retro", prompt="What did we learn?",
             trigger="every_sprint", approval_mode="auto")

        def comment(text):
            post(f"/issues/{elsewhere['id']}/comments", content=text)

        heard = during(lambda: (comment("nobody in particular"), comment("@lane can you look?")))
        assert [e["issue_identifier"] for e in heard["inbox"]] == [elsewhere["identifier"]]
        assert heard["sprints"] == []

        listening = person.get(f"/teams/{team}/presence").raise_for_status().json()["entries"]
        assert len(listening) == 1

        sprint = person.get("/sprints/current", params={"project_id": project}).json()
        heard = during(lambda: post(f"/sprints/{sprint['id']}/close"))
        assert [(s["event"], s["to_attest"]) for s in heard["sprints"]] == [("limbo", ["retro"])]
        assert wait(key, team, project, "--timeout", "1s").exit_code == 124  # said once

        # The crew settles it between two waits: the next one still says so.
        ritual = person.get("/rituals/limbo", params={"project_id": project}).json()["pending_rituals"][0]
        post(f"/rituals/{ritual['id']}/attest?project_id={project}", note="We learned to listen.")
        after = wait(key, team, project, "--timeout", "20s")
        assert after.exit_code == 0, after.output
        assert [s["event"] for s in json.loads(after.stdout)["sprints"]] == ["sprint_opened"]
