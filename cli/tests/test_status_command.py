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

    @pytest.mark.parametrize("env, wakes", [
        ({"CLAUDE_CODE_SESSION_ID": "s-1", "CHAOTIC_REGISTRAR_KEY_VIA": "header"}, True),
        ({"CHAOTIC_REGISTRAR_KEY_VIA": "header"}, False),  # not in a session: `wake` refuses
        ({"CLAUDE_CODE_SESSION_ID": "s-1"}, False),  # no registrar's key
        ({"CLAUDE_CODE_SESSION_ID": "s-1", "CHAOTIC_REGISTRAR_KEY_VIA": "header",
          "CHAOTIC_SESSION_IDENTITY": "off"}, False),  # `wake` refuses
    ])
    def test_a_session_that_could_wake_is_told_so(self, cli_runner, monkeypatch, env, wakes):
        """CHT-2519: there, `chaotic wake` signs in and quickstart would make
        a new account. Said by status, by bare `chaotic` and by any command
        that needs a login."""
        from cli.output import Fail
        from cli.main import cli

        for name, value in env.items():
            monkeypatch.setenv(name, value)
        with patch('cli.main.get_token', return_value=None), \
             patch('cli.main.get_api_key', return_value=None), \
             patch('cli.main.get_current_team', return_value=None), \
             patch('cli.main.get_current_project', return_value=None), \
             patch('cli.main.find_local_config', return_value=None), \
             patch('cli.main.get_effective_profile', return_value='default'):
            status = cli_runner.invoke(cli, ['status'])
            refused = cli_runner.invoke(cli, ['auth', 'whoami'])
            bare = cli_runner.invoke(cli, [])
            as_json = json.loads(cli_runner.invoke(cli, ['--json', 'status']).stdout)
            refused_json = json.loads(cli_runner.invoke(cli, ['--json', 'auth', 'whoami']).stdout)
            # A profile that isn't there comes first (CHT-2336), and needs no quickstart.
            with patch('cli.main.missing_profile', side_effect=lambda: Fail("No such profile.", "profile_not_found")):
                misnamed = [cli_runner.invoke(cli, args).output for args in (['status'], ['auth', 'whoami'])]

        assert status.exit_code == 0 and refused.exit_code == 1
        assert 'Not logged in' in status.output and 'Not authenticated' in refused.output
        for said in (_flat(status.output), _flat(refused.output), _flat(bare.output)):
            assert ("chaotic wake <ref>" in said) is wakes
            assert ("chaotic quickstart" in said) is not wakes
        assert as_json["authenticated"] is False
        assert as_json.get("user_error_code") == ("not_authenticated" if wakes else None)
        assert refused_json["error_code"] == "not_authenticated"
        for said in map(_flat, misnamed):
            assert "No such profile." in said
            assert "chaotic wake" not in said and "chaotic quickstart" not in said

    def test_could_wake_agrees_with_wake(self, monkeypatch, tmp_path):
        """The profile's setting counts too; a mistyped one, or a server that
        only this directory's .chaotic names, is what `wake` refuses."""
        from cli import config, session_identity as si

        profile, here = {"registrar_key_via": "header"}, {}
        monkeypatch.setattr(config, "load_global_config", lambda: profile)
        monkeypatch.setattr(config, "load_local_config", lambda: here)
        monkeypatch.delenv("CHAOTIC_API_URL", raising=False)
        monkeypatch.setenv("CLAUDE_CODE_SESSION_ID", "s-1")
        assert si.could_wake()
        here["api_url"] = "https://elsewhere.example.com/api"
        assert not si.could_wake()
        here.clear()
        profile["registrar_key_via"] = "heder"
        assert not si.could_wake()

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

    def _down(self, cli_runner, me_fails=True, env_team=None, monkeypatch=None):
        """`status` and `status --json` against a server that refuses
        connections (only /teams, with me_fails=False). Returns both
        results and the mocked lookups, to count requests."""
        import httpx
        from cli.main import cli, client

        if env_team:
            monkeypatch.setenv("CHAOTIC_TEAM", env_team)
        refused = httpx.ConnectError("connection refused")
        me = MagicMock(side_effect=refused) if me_fails else MagicMock(
            return_value={"id": "u-1", "name": "Alice", "email": "alice@test.com", "is_agent": False})
        calls = {"get_me": me, "get_teams": MagicMock(side_effect=refused),
                 "get_team": MagicMock(side_effect=refused), "get_project": MagicMock(side_effect=refused),
                 "get_pending_approvals": MagicMock(side_effect=refused)}
        # Scoped: the client mock can outlive this test (CHT-1825).
        with patch.multiple(client, **calls), \
             patch('cli.main.get_token', return_value='token-123'), \
             patch('cli.main.get_api_key', return_value=None), \
             patch('cli.main.get_current_team', return_value=None), \
             patch('cli.main.get_current_project', return_value=None), \
             patch('cli.main.find_local_config', return_value=None), \
             patch('cli.main.get_effective_profile', return_value='default'):
            result = cli_runner.invoke(cli, ['status'])
            json_result = cli_runner.invoke(cli, ['status', '--json'])
        assert result.exit_code == 0, result.output
        assert json_result.exit_code == 0, json_result.output
        return _flat(result.output), json.loads(json_result.output), calls

    def test_a_down_server_is_asked_once_and_reported_once(self, cli_runner):
        """CHT-1954 review: status's own /auth/me finding the server down
        stops every other lookup; the auth line says why, once."""
        flat, data, calls = self._down(cli_runner)
        assert calls["get_me"].call_count == 2  # one per run: text, then --json
        for name in ("get_teams", "get_team", "get_project", "get_pending_approvals"):
            assert calls[name].call_count == 0, name
        assert flat.count("Could not connect to server at") == 1
        assert "Team: unknown (server unreachable)" in flat
        assert "Project: unknown (server unreachable)" in flat
        assert data["team_id"] is None and data["team_source"] is None
        assert data["team_error_code"] == data["project_error_code"] == "connect_error"

    def test_a_down_server_and_chaotic_team_is_not_asked_for_teams(self, cli_runner, monkeypatch):
        """The review's case: CHAOTIC_TEAM set, server down. /teams used to
        be asked three times."""
        flat, data, calls = self._down(cli_runner, env_team="ENG", monkeypatch=monkeypatch)
        assert calls["get_teams"].call_count == 0
        assert "Team: CHAOTIC_TEAM=ENG (not checked: server unreachable)" in flat
        assert (data["team_source"], data["team_id"]) == ("env", None)

    def test_a_server_that_fails_on_teams_is_reported_on_the_team_line(self, cli_runner):
        """/auth/me answered, /teams did not: one /teams request, the
        error on the team line, nothing more asked."""
        flat, data, calls = self._down(cli_runner, me_fails=False)
        assert calls["get_teams"].call_count == 2  # one per run
        for name in ("get_team", "get_project", "get_pending_approvals"):
            assert calls[name].call_count == 0, name
        assert "Team: unknown. Could not connect to server at" in flat
        assert "Project: unknown (server unreachable)" in flat
        assert "connection refused" in data["team_error"]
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

        # get_teams too: which client this is depends on what ran before.
        with patch.object(client, 'get_teams', return_value=[], create=True), \
             patch('cli.main.get_token', return_value='token-123'), \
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
        """A relative path (a literal "~" directory included) must not
        print as if it were under the home directory. CHAOTIC_HOME itself
        is expanded since CHT-2154; this guards the display alone."""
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


class TestConfigPathText:
    """How status names the file a saved team or project came from
    (CHT-1954 review 6): never ./home/..., and the global file never
    looks like a repository's .chaotic."""

    @pytest.fixture
    def home(self, tmp_path, monkeypatch):
        home = tmp_path / "home" / "alice"
        (home / ".chaotic").mkdir(parents=True)
        (home / "work" / "repo" / "src").mkdir(parents=True)
        monkeypatch.setattr("pathlib.Path.home", lambda: home)
        return home

    def _text(self, path, local):
        from cli.scope import config_path_text
        return config_path_text(path, local)

    def test_the_global_file_from_home_is_under_tilde(self, home, monkeypatch):
        monkeypatch.chdir(home)
        assert self._text(home / ".chaotic" / "config.json", False) == "~/.chaotic/config.json"

    def test_the_global_file_from_the_root_is_under_tilde(self, home, monkeypatch):
        monkeypatch.chdir("/")
        assert self._text(home / ".chaotic" / "config.json", False) == "~/.chaotic/config.json"

    def test_a_local_file_from_the_root_is_never_dot_slash(self, home, monkeypatch):
        monkeypatch.chdir("/")
        assert self._text(home / "work" / "repo" / ".chaotic", True) == "~/work/repo/.chaotic"

    def test_a_local_file_in_the_current_directory_is_dot_slash(self, home, monkeypatch):
        monkeypatch.chdir(home / "work" / "repo")
        assert self._text(home / "work" / "repo" / ".chaotic", True) == "./.chaotic"

    def test_a_local_file_above_the_current_directory_is_under_tilde(self, home, monkeypatch):
        monkeypatch.chdir(home / "work" / "repo" / "src")
        assert self._text(home / "work" / "repo" / ".chaotic", True) == "~/work/repo/.chaotic"

    def test_a_symlinked_home_still_shortens(self, home, tmp_path, monkeypatch):
        link = tmp_path / "home-link"
        link.symlink_to(home)
        monkeypatch.setattr("pathlib.Path.home", lambda: link)
        monkeypatch.chdir("/")
        assert self._text(home / "work" / "repo" / ".chaotic", True) == "~/work/repo/.chaotic"

    def test_outside_home_is_absolute(self, tmp_path, home, monkeypatch):
        monkeypatch.chdir("/")
        other = tmp_path / "srv" / "config.json"
        assert self._text(other, False) == str(other.resolve())
