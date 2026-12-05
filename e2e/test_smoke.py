"""Smoke test to verify the e2e harness works."""
import httpx
from cli.client import APIError
import pytest


from conftest import TEST_PORT


class TestHarnessSmoke:
    """Verify the test harness connects CLI client to real backend."""

    def test_server_is_reachable(self, test_server):
        """Raw HTTP request to health endpoint works."""
        resp = httpx.get(f"http://127.0.0.1:{TEST_PORT}/health", timeout=5.0)
        assert resp.status_code == 200

    def test_api_endpoint_reachable(self, test_server):
        """Raw HTTP request to /api/teams returns 401 without auth."""
        resp = httpx.get(f"http://127.0.0.1:{TEST_PORT}/api/teams", timeout=5.0)
        assert resp.status_code == 401

    def test_client_can_get_teams(self, api_client, test_team):
        """Client.get_teams() returns data from the real backend."""
        teams = api_client.get_teams()
        assert isinstance(teams, list)
        assert len(teams) >= 1
        assert any(t["name"] == "E2E Team" for t in teams)

    def test_unauthenticated_client_gets_401(self, unauthenticated_client):
        """Unauthenticated requests raise APIError."""
        with pytest.raises(APIError):
            unauthenticated_client.get_teams()


def test_the_cli_reads_no_profile_from_the_shell():
    """CHT-1469: the CLI's config home is the suite's empty one, fixed
    before any `cli` import, so no stored key, team or project from the
    shell's profile reaches a test."""
    import os

    import cli.config
    import conftest

    assert str(cli.config.GLOBAL_CONFIG_DIR) == conftest._CLI_HOME
    assert os.environ["CHAOTIC_HOME"] == conftest._CLI_HOME
    assert cli.config.get_api_key() is None
    assert cli.config.find_local_config() is None
