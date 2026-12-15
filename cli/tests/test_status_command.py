"""Tests for status command (CHT-887).

Tests cover: status with/without auth, team, project, agent user,
custom profile, local config, pending gates, JSON output.
"""
import json
from unittest.mock import patch, MagicMock
import pytest


def _flat(output: str) -> str:
    """Collapse Rich's line-wrapping so substring checks aren't sensitive
    to where a long hint message happens to wrap."""
    return ' '.join(output.split())


@pytest.fixture(autouse=True)
def mock_dependencies(patched_client, patched_auth, patched_project):
    """Mock client, config, and auth before importing main."""
    yield


class TestStatus:
    """Tests for status command."""

    def test_status_not_logged_in(self, cli_runner):
        """status shows not logged in when no auth."""
        from cli.main import cli

        with patch('cli.main.get_token', return_value=None), \
             patch('cli.main.get_api_key', return_value=None), \
             patch('cli.main.get_current_team', return_value=None), \
             patch('cli.main.get_current_project', return_value=None), \
             patch('cli.main.find_local_config', return_value=None), \
             patch('cli.main.get_effective_profile', return_value='default'):
            result = cli_runner.invoke(cli, ['status'])

        assert result.exit_code == 0
        assert 'Not logged in' in result.output
        # CHT-1221: zero auth/team/project -> same "get set up" hint as
        # bare `chaotic` (main.py's no-subcommand welcome banner).
        assert 'chaotic quickstart' in _flat(result.output)

    def test_status_logged_in(self, cli_runner):
        """status shows user name and email."""
        from cli.main import cli, client

        client.get_me = MagicMock(return_value={
            "name": "Alice", "email": "alice@test.com", "is_agent": False,
        })

        with patch('cli.main.get_token', return_value='token-123'), \
             patch('cli.main.get_api_key', return_value=None), \
             patch('cli.main.get_current_team', return_value=None), \
             patch('cli.main.get_current_project', return_value=None), \
             patch('cli.main.find_local_config', return_value=None), \
             patch('cli.main.get_effective_profile', return_value='default'):
            result = cli_runner.invoke(cli, ['status'])

        assert result.exit_code == 0
        assert 'Alice' in result.output
        assert 'alice@test.com' in result.output
        # CHT-1221: authenticated -> not the zero-state case, no quickstart nag.
        assert 'chaotic quickstart' not in _flat(result.output)

    def test_status_agent_user(self, cli_runner):
        """status shows agent info with parent name."""
        from cli.main import cli, client

        client.get_me = MagicMock(return_value={
            "id": "agent-1", "name": "claude-bot", "is_agent": True,
        })
        client.get_agent = MagicMock(return_value={
            "parent_user_name": "Alice",
        })

        with patch('cli.main.get_token', return_value='token-123'), \
             patch('cli.main.get_api_key', return_value=None), \
             patch('cli.main.get_current_team', return_value=None), \
             patch('cli.main.get_current_project', return_value=None), \
             patch('cli.main.find_local_config', return_value=None), \
             patch('cli.main.get_effective_profile', return_value='default'):
            result = cli_runner.invoke(cli, ['status'])

        assert result.exit_code == 0
        assert 'claude-bot' in result.output
        assert 'agent' in result.output.lower()
        assert 'Alice' in result.output

    def test_status_with_team(self, cli_runner):
        """status shows team name and key."""
        from cli.main import cli, client

        client.get_me = MagicMock(return_value={
            "name": "Alice", "email": "alice@test.com", "is_agent": False,
        })
        client.get_team = MagicMock(return_value={
            "name": "My Team", "key": "MT",
        })

        with patch('cli.main.get_token', return_value='token-123'), \
             patch('cli.main.get_api_key', return_value=None), \
             patch('cli.main.get_current_team', return_value='team-uuid-1'), \
             patch('cli.main.get_current_project', return_value=None), \
             patch('cli.main.find_local_config', return_value=None), \
             patch('cli.main.get_effective_profile', return_value='default'):
            result = cli_runner.invoke(cli, ['status'])

        assert result.exit_code == 0
        assert 'My Team' in result.output
        assert 'MT' in result.output

    def test_status_with_project(self, cli_runner):
        """status shows project name and key."""
        from cli.main import cli, client

        client.get_me = MagicMock(return_value={
            "name": "Alice", "email": "alice@test.com", "is_agent": False,
        })
        client.get_team = MagicMock(return_value={"name": "Team", "key": "TM"})
        client.get_project = MagicMock(return_value={
            "name": "Chaotic", "key": "CHT",
        })

        with patch('cli.main.get_token', return_value='token-123'), \
             patch('cli.main.get_api_key', return_value=None), \
             patch('cli.main.get_current_team', return_value='team-1'), \
             patch('cli.main.get_current_project', return_value='project-1'), \
             patch('cli.main.find_local_config', return_value=None), \
             patch('cli.main.get_effective_profile', return_value='default'):
            result = cli_runner.invoke(cli, ['status'])

        assert result.exit_code == 0
        assert 'Chaotic' in result.output
        assert 'CHT' in result.output

    def test_status_custom_profile(self, cli_runner):
        """status shows profile name when not default."""
        from cli.main import cli, client

        client.get_me = MagicMock(return_value={
            "name": "Alice", "email": "alice@test.com", "is_agent": False,
        })

        with patch('cli.main.get_token', return_value='token-123'), \
             patch('cli.main.get_api_key', return_value=None), \
             patch('cli.main.get_current_team', return_value=None), \
             patch('cli.main.get_current_project', return_value=None), \
             patch('cli.main.find_local_config', return_value=None), \
             patch('cli.main.get_effective_profile', return_value='claude'):
            result = cli_runner.invoke(cli, ['status'])

        assert result.exit_code == 0
        assert 'claude' in result.output

    def test_status_survives_a_failed_default_team_lookup(self, cli_runner):
        """CHT-1954: with no team configured, status looks up the key's
        default team; a server it cannot reach still leaves status
        working, and says why there is no team."""
        import httpx
        from cli.main import cli, client

        refused = httpx.ConnectError("connection refused")
        # Scoped: the client mock can outlive this test (CHT-1825).
        with patch.object(client, 'get_me', side_effect=refused), \
             patch.object(client, 'get_teams', side_effect=refused), \
             patch('cli.main.get_token', return_value='token-123'), \
             patch('cli.main.get_api_key', return_value=None), \
             patch('cli.main.get_current_team', return_value=None), \
             patch('cli.main.get_current_project', return_value=None), \
             patch('cli.main.find_local_config', return_value=None), \
             patch('cli.main.get_effective_profile', return_value='default'):
            result = cli_runner.invoke(cli, ['status'])
            json_result = cli_runner.invoke(cli, ['status', '--json'])

        assert result.exit_code == 0, result.output
        flat = _flat(result.output)
        assert 'Team: unknown. Could not connect to server at' in flat
        assert 'Project: unknown (server unreachable)' in flat
        assert json_result.exit_code == 0, json_result.output
        data = json.loads(json_result.output)
        assert data["team_id"] is None and data["team_source"] is None
        assert 'connection refused' in data["team_error"]
        assert data["team_error_code"] == data["project_error_code"] == "connect_error"

    def test_status_logged_out_names_the_environments_team(self, cli_runner, monkeypatch):
        """CHT-1954 review: CHAOTIC_TEAM is not ignored while logged out;
        it is shown as not checked."""
        from cli.main import cli

        monkeypatch.setenv("CHAOTIC_TEAM", "ACME")
        with patch('cli.main.get_token', return_value=None), \
             patch('cli.main.get_api_key', return_value=None), \
             patch('cli.main.get_current_team', return_value=None), \
             patch('cli.main.get_current_project', return_value=None), \
             patch('cli.main.find_local_config', return_value=None), \
             patch('cli.main.get_effective_profile', return_value='default'):
            result = cli_runner.invoke(cli, ['status'])
            json_result = cli_runner.invoke(cli, ['status', '--json'])

        assert result.exit_code == 0, result.output
        flat = _flat(result.output)
        assert 'Team: CHAOTIC_TEAM=ACME (not checked: not logged in)' in flat
        assert 'No team selected' not in flat
        data = json.loads(json_result.output)
        assert (data["team_source"], data["team_error_code"]) == ("env", "not_authenticated")

    def test_status_with_pending_approvals(self, cli_runner):
        """status shows pending approvals (gate and review)."""
        from cli.main import cli, client

        client.get_me = MagicMock(return_value={
            "name": "Alice", "email": "alice@test.com", "is_agent": False,
        })
        client.get_team = MagicMock(return_value={"name": "Team", "key": "TM"})
        client.get_project = MagicMock(return_value={"name": "Chaotic", "key": "CHT"})
        client.get_pending_approvals = MagicMock(return_value=[
            {
                "identifier": "CHT-100", "title": "Fix bug",
                "pending_approvals": [{"ritual_name": "design-review", "approval_mode": "gate"}],
            },
        ])

        with patch('cli.main.get_token', return_value='token-123'), \
             patch('cli.main.get_api_key', return_value=None), \
             patch('cli.main.get_current_team', return_value='team-1'), \
             patch('cli.main.get_current_project', return_value='project-1'), \
             patch('cli.main.find_local_config', return_value=None), \
             patch('cli.main.get_effective_profile', return_value='default'):
            result = cli_runner.invoke(cli, ['status'])

        assert result.exit_code == 0
        assert 'awaiting approval' in result.output.lower()
        assert 'gate approval' in result.output.lower()
        assert 'CHT-100' in result.output
        assert 'design-review' in result.output

    def test_status_with_mixed_approvals(self, cli_runner):
        """status shows both gate and review approval counts."""
        from cli.main import cli, client

        client.get_me = MagicMock(return_value={
            "name": "Alice", "email": "alice@test.com", "is_agent": False,
        })
        client.get_team = MagicMock(return_value={"name": "Team", "key": "TM"})
        client.get_project = MagicMock(return_value={"name": "Chaotic", "key": "CHT"})
        client.get_pending_approvals = MagicMock(return_value=[
            {
                "identifier": "CHT-100", "title": "Fix bug",
                "pending_approvals": [{"ritual_name": "design-review", "approval_mode": "gate"}],
            },
            {
                "identifier": "CHT-101", "title": "Add feature",
                "pending_approvals": [{"ritual_name": "code-review", "approval_mode": "review"}],
            },
        ])

        with patch('cli.main.get_token', return_value='token-123'), \
             patch('cli.main.get_api_key', return_value=None), \
             patch('cli.main.get_current_team', return_value='team-1'), \
             patch('cli.main.get_current_project', return_value='project-1'), \
             patch('cli.main.find_local_config', return_value=None), \
             patch('cli.main.get_effective_profile', return_value='default'):
            result = cli_runner.invoke(cli, ['status'])

        assert result.exit_code == 0
        assert '2 issues awaiting approval' in result.output.lower()
        assert '1 gate approval' in result.output.lower()
        assert '1 review' in result.output.lower()

    def test_status_json(self, cli_runner):
        """status --json outputs valid structured JSON."""
        from cli.main import cli, client

        client.get_me = MagicMock(return_value={
            "name": "Alice", "email": "alice@test.com", "is_agent": False,
        })

        with patch('cli.main.get_token', return_value='token-123'), \
             patch('cli.main.get_api_key', return_value=None), \
             patch('cli.main.get_current_team', return_value=None), \
             patch('cli.main.get_current_project', return_value=None), \
             patch('cli.main.find_local_config', return_value=None), \
             patch('cli.main.get_effective_profile', return_value='default'):
            result = cli_runner.invoke(cli, ['status', '--json'])

        assert result.exit_code == 0
        data = json.loads(result.stdout)
        assert data['authenticated'] is True
        assert data['profile'] == 'default'
        assert data['user']['name'] == 'Alice'

    def test_status_json_with_team_error(self, cli_runner):
        """status --json includes team_error on failure."""
        from cli.main import cli, client

        client.get_me = MagicMock(return_value={
            "name": "Alice", "email": "alice@test.com", "is_agent": False,
        })
        client.get_team = MagicMock(side_effect=Exception("Team not found"))

        with patch('cli.main.get_token', return_value='token-123'), \
             patch('cli.main.get_api_key', return_value=None), \
             patch('cli.main.get_current_team', return_value='team-1'), \
             patch('cli.main.get_current_project', return_value=None), \
             patch('cli.main.find_local_config', return_value=None), \
             patch('cli.main.get_effective_profile', return_value='default'):
            result = cli_runner.invoke(cli, ['status', '--json'])

        assert result.exit_code == 0
        assert 'team_error' in result.output

    def test_status_no_team_no_project(self, cli_runner):
        """status shows no team/project messages."""
        from cli.main import cli, client

        client.get_me = MagicMock(return_value={
            "name": "Alice", "email": "alice@test.com", "is_agent": False,
        })

        with patch('cli.main.get_token', return_value='token-123'), \
             patch('cli.main.get_api_key', return_value=None), \
             patch('cli.main.get_current_team', return_value=None), \
             patch('cli.main.get_current_project', return_value=None), \
             patch('cli.main.find_local_config', return_value=None), \
             patch('cli.main.get_effective_profile', return_value='default'):
            result = cli_runner.invoke(cli, ['status'])

        assert result.exit_code == 0
        assert 'No team selected' in result.output
        assert 'No project selected' in result.output


class TestStatusGlobalConfigLabel:
    """The context header names the global directory actually in use (CHT-1196)."""

    def _status(self, cli_runner, config_file):
        from cli.main import cli

        with patch('cli.main.get_token', return_value=None), \
             patch('cli.main.get_api_key', return_value=None), \
             patch('cli.main.get_current_team', return_value=None), \
             patch('cli.main.get_current_project', return_value=None), \
             patch('cli.main.find_local_config', return_value=None), \
             patch('cli.main.get_effective_profile', return_value='default'), \
             patch('cli.main.get_global_config_file', return_value=config_file):
            return cli_runner.invoke(cli, ['status'])

    def test_chaotic_home_elsewhere_is_shown(self, cli_runner, tmp_path, monkeypatch):
        monkeypatch.setattr("pathlib.Path.home", lambda: tmp_path / "somebody")
        tmp_path = tmp_path / ("long-directory-name-" * 4)
        result = self._status(cli_runner, tmp_path / "alt-home" / "config.json")
        assert result.exit_code == 0
        # Unwrapped: a long path is on one line, so it can be copied.
        assert f"(global {tmp_path / 'alt-home'})" in result.output
        flat = _flat(result.output)
        assert "~/.chaotic" not in flat

    def test_default_home_is_abbreviated(self, cli_runner):
        from pathlib import Path

        result = self._status(cli_runner, Path.home() / ".chaotic" / "config.json")
        assert result.exit_code == 0
        assert "(global ~/.chaotic)" in _flat(result.output)

    def test_the_real_global_directory_reaches_the_label(self, cli_runner, tmp_path, monkeypatch):
        """Not patching get_global_config_file: the directory config.py
        reads (set from CHAOTIC_HOME at import) is what status prints."""
        from cli import config
        from cli.main import cli
        monkeypatch.setattr("pathlib.Path.home", lambda: tmp_path / "somebody")
        monkeypatch.setattr(config, "GLOBAL_CONFIG_DIR", tmp_path / "srv" / "chaotic")
        with patch('cli.main.get_token', return_value=None), \
             patch('cli.main.get_api_key', return_value=None), \
             patch('cli.main.get_current_team', return_value=None), \
             patch('cli.main.get_current_project', return_value=None), \
             patch('cli.main.find_local_config', return_value=None), \
             patch('cli.main.get_effective_profile', return_value='default'):
            result = cli_runner.invoke(cli, ['status'])
        assert f"(global {tmp_path / 'srv' / 'chaotic'})" in result.output

    def test_a_relative_or_tilde_home_prints_absolute(self, cli_runner, tmp_path, monkeypatch):
        """CHAOTIC_HOME="~/alt" is not expanded: it is ./~/alt, and must
        not print as if it were under the home directory."""
        from pathlib import Path
        monkeypatch.chdir(tmp_path)
        monkeypatch.setattr("pathlib.Path.home", lambda: tmp_path / "somebody")
        result = self._status(cli_runner, Path("~/alt") / "config.json")
        assert f"(global {tmp_path / '~' / 'alt'})" in result.output

    def test_markup_in_the_path_is_printed_literally(self, cli_runner, tmp_path, monkeypatch):
        monkeypatch.setattr("pathlib.Path.home", lambda: tmp_path / "somebody")
        result = self._status(cli_runner, tmp_path / "[red]x" / "config.json")
        assert "[red]x" in result.output

    def test_json_names_the_global_directory(self, cli_runner, tmp_path):
        import json as _j
        from cli.main import cli
        with patch('cli.main.get_token', return_value=None), \
             patch('cli.main.get_api_key', return_value=None), \
             patch('cli.main.get_current_team', return_value=None), \
             patch('cli.main.get_current_project', return_value=None), \
             patch('cli.main.find_local_config', return_value=None), \
             patch('cli.main.get_effective_profile', return_value='default'), \
             patch('cli.main.get_global_config_file', return_value=tmp_path / "h" / "config.json"):
            result = cli_runner.invoke(cli, ['status', '--json'])
        assert _j.loads(result.stdout)["global_config_dir"] == str(tmp_path / "h")
