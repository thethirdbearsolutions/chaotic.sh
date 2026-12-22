"""E2E: `issue ready` where only todo counts as ready (CHT-2357)."""
from unittest.mock import patch

from click.testing import CliRunner

from conftest import TEST_BASE_URL


def _cli(key, team_id, project_id, *args):
    from cli.main import cli as chaotic_cli

    with patch("cli.client.get_api_url", return_value=TEST_BASE_URL), \
         patch("cli.client.get_token", return_value=None), \
         patch("cli.client.get_api_key", return_value=key), \
         patch("cli.main.get_token", return_value=None), \
         patch("cli.main.get_api_key", return_value=key), \
         patch("cli.main.get_current_team", return_value=team_id), \
         patch("cli.main.get_current_project", return_value=project_id):
        return CliRunner().invoke(chaotic_cli, list(args))


def test_the_backlog_is_counted_and_not_listed(api_client, test_team, test_project):
    key = api_client.create_project_agent(test_project["id"], "Lane")["api_key"]
    api_client.create_issue(test_project["id"], "Filed ticket", status="backlog")
    sibling = api_client.create_project(test_team["id"], "Sibling", "SIB")
    api_client.create_issue(sibling["id"], "Hidden ticket", status="backlog")

    def ready(project_id, *args):
        result = _cli(key, test_team["id"], project_id, "issue", "ready", *args)
        assert result.exit_code == 0, result.output
        return " ".join(result.output.split())

    assert "Filed ticket" in ready(test_project["id"])

    result = _cli(key, test_team["id"], test_project["id"], "project", "update", "--ready-statuses", "todo")
    assert result.exit_code == 0, result.output
    assert ready(test_project["id"]) == "Nothing is chosen. 1 in the backlog."
    # A project-scoped agent's team-wide read narrows to its project, and so does the count.
    assert ready(None, "--all-projects") == "Nothing is chosen. 1 in the backlog."
