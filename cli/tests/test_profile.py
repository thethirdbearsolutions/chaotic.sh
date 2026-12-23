"""Tests for profile management functionality (CHT-638)."""
import os
import json
import pytest
from pathlib import Path
from unittest.mock import patch
from click.testing import CliRunner


@pytest.fixture
def temp_chaotic_home(tmp_path):
    """Create a temporary .chaotic directory for testing."""
    chaotic_home = tmp_path / ".chaotic"
    chaotic_home.mkdir()
    return chaotic_home


class TestListProfiles:
    """Tests for list_profiles() function."""

    def test_empty_directory(self, temp_chaotic_home):
        """list_profiles returns empty list when no profiles exist."""
        from cli.config import list_profiles

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            profiles = list_profiles()

        assert profiles == []

    def test_single_default_profile(self, temp_chaotic_home):
        """list_profiles returns ['default'] when only config.json exists."""
        from cli.config import list_profiles

        (temp_chaotic_home / "config.json").write_text('{}')

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            profiles = list_profiles()

        assert profiles == ['default']

    def test_multiple_profiles(self, temp_chaotic_home):
        """list_profiles returns all profile names sorted."""
        from cli.config import list_profiles

        (temp_chaotic_home / "config.json").write_text('{}')
        (temp_chaotic_home / "claude.json").write_text('{}')
        (temp_chaotic_home / "codex.json").write_text('{}')

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            profiles = list_profiles()

        assert profiles == ['claude', 'codex', 'default']

    def test_ignores_non_json_files(self, temp_chaotic_home):
        """list_profiles ignores non-.json files."""
        from cli.config import list_profiles

        (temp_chaotic_home / "config.json").write_text('{}')
        (temp_chaotic_home / "notes.txt").write_text('some notes')
        (temp_chaotic_home / "backup").mkdir()

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            profiles = list_profiles()

        assert profiles == ['default']

    def test_ignores_symlinks(self, temp_chaotic_home):
        """list_profiles ignores symlinks for security."""
        from cli.config import list_profiles

        (temp_chaotic_home / "config.json").write_text('{}')
        # Create a symlink to a file outside the directory
        external_file = temp_chaotic_home.parent / "external.json"
        external_file.write_text('{}')
        symlink = temp_chaotic_home / "malicious.json"
        symlink.symlink_to(external_file)

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            profiles = list_profiles()

        # Should only return 'default', not 'malicious'
        assert profiles == ['default']

    def test_nonexistent_directory(self, tmp_path):
        """list_profiles returns empty list when chaotic home doesn't exist."""
        from cli.config import list_profiles

        nonexistent = tmp_path / "nonexistent"

        with patch('cli.config.get_chaotic_home', return_value=nonexistent):
            profiles = list_profiles()

        assert profiles == []

    def test_permission_error_returns_empty_list(self, temp_chaotic_home):
        """list_profiles returns empty list on permission error."""
        from cli.config import list_profiles

        (temp_chaotic_home / "config.json").write_text('{}')

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            with patch.object(Path, 'iterdir', side_effect=PermissionError("Access denied")):
                profiles = list_profiles()

        assert profiles == []


class TestGetEffectiveProfile:
    """Tests for get_effective_profile() function."""

    def test_returns_default_when_no_profile_set(self):
        """get_effective_profile returns 'default' when no profile is set."""
        from cli.config import get_effective_profile, set_profile

        set_profile(None)
        with patch.dict(os.environ, {}, clear=True):
            profile = get_effective_profile()

        assert profile == 'default'

    def test_returns_profile_from_module_state(self):
        """get_effective_profile returns profile set via set_profile()."""
        from cli.config import get_effective_profile, set_profile

        set_profile('claude')
        profile = get_effective_profile()
        set_profile(None)  # Clean up

        assert profile == 'claude'

    def test_returns_profile_from_env_var(self):
        """get_effective_profile returns profile from CHAOTIC_PROFILE env var."""
        from cli.config import get_effective_profile, set_profile

        set_profile(None)
        with patch.dict(os.environ, {'CHAOTIC_PROFILE': 'codex'}):
            profile = get_effective_profile()

        assert profile == 'codex'

    def test_module_state_takes_precedence_over_env(self):
        """Module state (--profile flag) takes precedence over env var."""
        from cli.config import get_effective_profile, set_profile

        set_profile('claude')
        with patch.dict(os.environ, {'CHAOTIC_PROFILE': 'codex'}):
            profile = get_effective_profile()
        set_profile(None)  # Clean up

        assert profile == 'claude'


class TestCheckProfileAmbiguity:
    """Tests for check_profile_ambiguity() function."""

    def test_no_error_when_profile_explicitly_set(self, temp_chaotic_home):
        """No error when profile is explicitly selected."""
        from cli.config import check_profile_ambiguity, set_profile

        (temp_chaotic_home / "config.json").write_text('{}')
        (temp_chaotic_home / "claude.json").write_text('{}')

        set_profile('claude')
        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            # Should not raise
            check_profile_ambiguity()
        set_profile(None)

    def test_no_error_with_single_profile(self, temp_chaotic_home):
        """No error when only one profile exists."""
        from cli.config import check_profile_ambiguity, set_profile

        (temp_chaotic_home / "config.json").write_text('{}')

        set_profile(None)
        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            with patch.dict(os.environ, {}, clear=True):
                # Should not raise
                check_profile_ambiguity()

    def test_no_error_with_no_profiles(self, temp_chaotic_home):
        """No error when no profiles exist."""
        from cli.config import check_profile_ambiguity, set_profile

        set_profile(None)
        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            with patch.dict(os.environ, {}, clear=True):
                # Should not raise
                check_profile_ambiguity()

    def test_raises_error_with_multiple_profiles_no_selection(self, temp_chaotic_home):
        """Raises ProfileAmbiguityError when multiple profiles exist without selection."""
        from cli.config import check_profile_ambiguity, set_profile, ProfileAmbiguityError

        (temp_chaotic_home / "config.json").write_text('{}')
        (temp_chaotic_home / "claude.json").write_text('{}')

        set_profile(None)
        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            with patch.dict(os.environ, {}, clear=True):
                with pytest.raises(ProfileAmbiguityError) as exc_info:
                    check_profile_ambiguity()

        assert 'claude' in str(exc_info.value)
        assert 'default' in str(exc_info.value)
        assert 'CHAOTIC_PROFILE' in str(exc_info.value)

    def test_error_includes_all_profiles(self, temp_chaotic_home):
        """ProfileAmbiguityError includes all available profiles."""
        from cli.config import check_profile_ambiguity, set_profile, ProfileAmbiguityError

        (temp_chaotic_home / "config.json").write_text('{}')
        (temp_chaotic_home / "claude.json").write_text('{}')
        (temp_chaotic_home / "codex.json").write_text('{}')
        (temp_chaotic_home / "gemini.json").write_text('{}')

        set_profile(None)
        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            with patch.dict(os.environ, {}, clear=True):
                with pytest.raises(ProfileAmbiguityError) as exc_info:
                    check_profile_ambiguity()

        error = exc_info.value
        assert 'claude' in error.profiles
        assert 'codex' in error.profiles
        assert 'default' in error.profiles
        assert 'gemini' in error.profiles


class TestProfileAmbiguityError:
    """Tests for ProfileAmbiguityError class."""

    def test_error_message_format(self):
        """ProfileAmbiguityError has expected message format."""
        from cli.config import ProfileAmbiguityError

        error = ProfileAmbiguityError(['claude', 'codex', 'default'])

        assert 'Multiple profiles found' in str(error)
        assert 'CHAOTIC_PROFILE not set' in str(error)
        assert 'claude, codex, default' in str(error)
        assert '--profile' in str(error)

    def test_error_stores_profiles(self):
        """ProfileAmbiguityError stores the profile list."""
        from cli.config import ProfileAmbiguityError

        profiles = ['claude', 'codex', 'default']
        error = ProfileAmbiguityError(profiles)

        assert error.profiles == profiles


class TestProfileListCommand:
    """Tests for 'chaotic profile list' command."""

    def test_shows_all_profiles(self, cli_runner, temp_chaotic_home):
        """profile list shows all available profiles."""
        from cli.main import cli

        (temp_chaotic_home / "config.json").write_text('{}')
        (temp_chaotic_home / "claude.json").write_text('{}')

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            result = cli_runner.invoke(cli, ['profile', 'list'])

        assert result.exit_code == 0
        assert 'default' in result.output
        assert 'claude' in result.output

    def test_indicates_active_profile(self, temp_chaotic_home):
        """profile list marks active profile with asterisk."""
        from cli.main import cli

        runner = CliRunner(env={'CHAOTIC_PROFILE': 'claude'})

        (temp_chaotic_home / "config.json").write_text('{}')
        (temp_chaotic_home / "claude.json").write_text('{}')

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            result = runner.invoke(cli, ['profile', 'list'])

        assert result.exit_code == 0
        # Active profile should be marked
        assert '* claude' in result.output or '*claude' in result.output

    def test_shows_message_when_no_profiles(self, cli_runner, temp_chaotic_home):
        """profile list shows message when no profiles exist."""
        from cli.main import cli

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            result = cli_runner.invoke(cli, ['profile', 'list'])

        assert result.exit_code == 0
        assert 'No profiles' in result.output or 'no profiles' in result.output.lower()


class TestProfileCurrentCommand:
    """Tests for 'chaotic profile current' command."""

    def test_shows_current_profile(self, temp_chaotic_home):
        """profile current shows the active profile."""
        from cli.main import cli

        runner = CliRunner(env={'CHAOTIC_PROFILE': 'claude'})

        (temp_chaotic_home / "claude.json").write_text('{"api_key": "test-key"}')

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            with patch('cli.config.GLOBAL_CONFIG_DIR', temp_chaotic_home):
                result = runner.invoke(cli, ['profile', 'current'])

        assert result.exit_code == 0
        assert 'claude' in result.output

    def test_shows_default_when_no_profile_set(self, cli_runner, temp_chaotic_home):
        """profile current shows 'default' when no profile explicitly set."""
        from cli.main import cli

        (temp_chaotic_home / "config.json").write_text('{}')

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            with patch('cli.config.GLOBAL_CONFIG_DIR', temp_chaotic_home):
                result = cli_runner.invoke(cli, ['profile', 'current'])

        assert result.exit_code == 0
        assert 'default' in result.output


class TestProfileCommandsBypassAmbiguityCheck:
    """Tests that profile commands work even with ambiguous profiles."""

    def test_profile_list_works_without_profile_selection(self, temp_chaotic_home):
        """profile list command bypasses ambiguity check."""
        from cli.main import cli

        # Don't set CHAOTIC_PROFILE
        runner = CliRunner()

        (temp_chaotic_home / "config.json").write_text('{}')
        (temp_chaotic_home / "claude.json").write_text('{}')

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            result = runner.invoke(cli, ['profile', 'list'])

        # Should succeed, not fail with ambiguity error
        assert result.exit_code == 0

    def test_check_profile_ambiguity_raises_error(self, temp_chaotic_home):
        """check_profile_ambiguity raises error when multiple profiles exist without selection.

        This verifies the underlying logic that other commands (via CLI callback) would fail.
        """
        from cli.config import check_profile_ambiguity, set_profile, ProfileAmbiguityError

        (temp_chaotic_home / "config.json").write_text('{}')
        (temp_chaotic_home / "claude.json").write_text('{}')

        set_profile(None)  # Ensure no profile is set
        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            with patch.dict(os.environ, {}, clear=True):
                with pytest.raises(ProfileAmbiguityError) as exc_info:
                    check_profile_ambiguity()

        assert 'Multiple profiles' in str(exc_info.value)
        assert 'claude' in str(exc_info.value)
        assert 'default' in str(exc_info.value)


class TestProfileCreateCommand:
    """Tests for 'chaotic profile create' command."""

    def test_create_new_profile(self, temp_chaotic_home):
        """profile create creates a new profile JSON file."""
        from cli.main import cli

        runner = CliRunner(env={'CHAOTIC_PROFILE': 'default'})

        (temp_chaotic_home / "config.json").write_text('{}')

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            with patch('cli.config.GLOBAL_CONFIG_DIR', temp_chaotic_home):
                result = runner.invoke(cli, ['profile', 'create', 'newagent'])

        assert result.exit_code == 0
        assert "created" in result.output.lower()
        assert (temp_chaotic_home / "newagent.json").exists()

    def test_create_with_options(self, temp_chaotic_home):
        """profile create accepts --api-url and --api-key."""
        from cli.main import cli

        runner = CliRunner(env={'CHAOTIC_PROFILE': 'default'})

        (temp_chaotic_home / "config.json").write_text('{}')

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            with patch('cli.config.GLOBAL_CONFIG_DIR', temp_chaotic_home):
                result = runner.invoke(cli, [
                    'profile', 'create', 'myagent',
                    '--api-url', 'http://localhost:9999/api',
                    '--api-key', 'ck_test123',
                ])

        assert result.exit_code == 0
        cfg = json.loads((temp_chaotic_home / "myagent.json").read_text())
        assert cfg["api_url"] == "http://localhost:9999/api"
        assert cfg["api_key"] == "ck_test123"

    def test_create_existing_profile_fails(self, temp_chaotic_home):
        """profile create fails if profile already exists."""
        from cli.main import cli

        runner = CliRunner(env={'CHAOTIC_PROFILE': 'default'})

        (temp_chaotic_home / "config.json").write_text('{}')
        (temp_chaotic_home / "claude.json").write_text('{}')

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            with patch('cli.config.GLOBAL_CONFIG_DIR', temp_chaotic_home):
                result = runner.invoke(cli, ['profile', 'create', 'claude'])

        assert result.exit_code == 1
        assert "already exists" in result.output.lower()

    def test_create_invalid_name_fails(self, temp_chaotic_home):
        """profile create rejects invalid profile names."""
        from cli.main import cli

        runner = CliRunner(env={'CHAOTIC_PROFILE': 'default'})

        (temp_chaotic_home / "config.json").write_text('{}')

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            with patch('cli.config.GLOBAL_CONFIG_DIR', temp_chaotic_home):
                result = runner.invoke(cli, ['profile', 'create', '../evil'])

        assert result.exit_code == 1


class TestProfileShowCommand:
    """Tests for 'chaotic profile show' command."""

    def test_show_existing_profile(self, temp_chaotic_home):
        """profile show displays profile configuration."""
        from cli.main import cli

        runner = CliRunner(env={'CHAOTIC_PROFILE': 'default'})

        (temp_chaotic_home / "config.json").write_text('{}')
        (temp_chaotic_home / "claude.json").write_text(json.dumps({
            "api_url": "http://localhost:24267/api",
            "api_key": "ck_test1234567890",
        }))

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            with patch('cli.config.GLOBAL_CONFIG_DIR', temp_chaotic_home):
                result = runner.invoke(cli, ['profile', 'show', 'claude'])

        assert result.exit_code == 0
        assert 'claude' in result.output
        assert 'http://localhost:24267/api' in result.output
        assert 'ck_test1' in result.output  # Masked key prefix

    def test_show_nonexistent_profile_fails(self, temp_chaotic_home):
        """profile show fails for nonexistent profile."""
        from cli.main import cli

        runner = CliRunner(env={'CHAOTIC_PROFILE': 'default'})

        (temp_chaotic_home / "config.json").write_text('{}')

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            with patch('cli.config.GLOBAL_CONFIG_DIR', temp_chaotic_home):
                result = runner.invoke(cli, ['profile', 'show', 'nonexistent'])

        assert result.exit_code == 1
        assert "not found" in result.output.lower()


class TestProfileDeleteCommand:
    """Tests for 'chaotic profile delete' command."""

    def test_delete_profile(self, temp_chaotic_home):
        """profile delete removes the profile file."""
        from cli.main import cli

        runner = CliRunner(env={'CHAOTIC_PROFILE': 'default'})

        (temp_chaotic_home / "config.json").write_text('{}')
        (temp_chaotic_home / "claude.json").write_text('{}')

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            with patch('cli.config.GLOBAL_CONFIG_DIR', temp_chaotic_home):
                result = runner.invoke(cli, ['profile', 'delete', 'claude', '--yes'])

        assert result.exit_code == 0
        assert "deleted" in result.output.lower()
        assert not (temp_chaotic_home / "claude.json").exists()

    def test_delete_nonexistent_fails(self, temp_chaotic_home):
        """profile delete fails for nonexistent profile."""
        from cli.main import cli

        runner = CliRunner(env={'CHAOTIC_PROFILE': 'default'})

        (temp_chaotic_home / "config.json").write_text('{}')

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            with patch('cli.config.GLOBAL_CONFIG_DIR', temp_chaotic_home):
                result = runner.invoke(cli, ['profile', 'delete', 'ghost', '--yes'])

        assert result.exit_code == 1
        assert "not found" in result.output.lower()

    def test_delete_active_profile_fails(self, temp_chaotic_home):
        """profile delete prevents deleting the active profile."""
        from cli.main import cli

        runner = CliRunner(env={'CHAOTIC_PROFILE': 'claude'})

        (temp_chaotic_home / "config.json").write_text('{}')
        (temp_chaotic_home / "claude.json").write_text('{}')

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            with patch('cli.config.GLOBAL_CONFIG_DIR', temp_chaotic_home):
                result = runner.invoke(cli, ['profile', 'delete', 'claude', '--yes'])

        assert result.exit_code == 1
        assert "active profile" in result.output.lower() or "cannot delete" in result.output.lower()
        # File should still exist
        assert (temp_chaotic_home / "claude.json").exists()

    def test_delete_default_rejected(self, temp_chaotic_home):
        """profile delete rejects 'default' name."""
        from cli.main import cli

        runner = CliRunner(env={'CHAOTIC_PROFILE': 'claude'})

        (temp_chaotic_home / "config.json").write_text('{}')
        (temp_chaotic_home / "claude.json").write_text('{}')

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            with patch('cli.config.GLOBAL_CONFIG_DIR', temp_chaotic_home):
                result = runner.invoke(cli, ['profile', 'delete', 'default', '--yes'])

        assert result.exit_code == 1

    def test_delete_with_confirmation_prompt(self, temp_chaotic_home):
        """profile delete prompts for confirmation without --yes."""
        from cli.main import cli

        runner = CliRunner(env={'CHAOTIC_PROFILE': 'default'})

        (temp_chaotic_home / "config.json").write_text('{}')
        (temp_chaotic_home / "agent.json").write_text('{}')

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            with patch('cli.config.GLOBAL_CONFIG_DIR', temp_chaotic_home):
                # Confirm with 'y'
                result = runner.invoke(cli, ['profile', 'delete', 'agent'], input='y\n')

        assert result.exit_code == 0
        assert not (temp_chaotic_home / "agent.json").exists()

    def test_delete_confirmation_cancelled(self, temp_chaotic_home):
        """profile delete cancels when user says no."""
        from cli.main import cli

        runner = CliRunner(env={'CHAOTIC_PROFILE': 'default'})

        (temp_chaotic_home / "config.json").write_text('{}')
        (temp_chaotic_home / "agent.json").write_text('{}')

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            with patch('cli.config.GLOBAL_CONFIG_DIR', temp_chaotic_home):
                result = runner.invoke(cli, ['profile', 'delete', 'agent'], input='n\n')

        assert result.exit_code == 0
        assert "cancelled" in result.output.lower()
        assert (temp_chaotic_home / "agent.json").exists()


class TestProfileCreateDefaultRejection:
    """Tests for 'default' name rejection in profile create."""

    def test_create_default_rejected(self, temp_chaotic_home):
        """profile create rejects 'default' as a name."""
        from cli.main import cli

        runner = CliRunner(env={'CHAOTIC_PROFILE': 'default'})

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            with patch('cli.config.GLOBAL_CONFIG_DIR', temp_chaotic_home):
                result = runner.invoke(cli, ['profile', 'create', 'default'])

        assert result.exit_code == 1
        assert "reserved" in result.output.lower()


class TestProfileShowBranches:
    """Tests for show command display branches."""

    def test_show_with_token(self, temp_chaotic_home):
        """profile show displays JWT token auth."""
        from cli.main import cli

        runner = CliRunner(env={'CHAOTIC_PROFILE': 'default'})

        (temp_chaotic_home / "config.json").write_text('{}')
        (temp_chaotic_home / "agent.json").write_text(json.dumps({
            "token": "eyJhbGciOiJIUzI1NiJ9.test",
        }))

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            with patch('cli.config.GLOBAL_CONFIG_DIR', temp_chaotic_home):
                result = runner.invoke(cli, ['profile', 'show', 'agent'])

        assert result.exit_code == 0
        assert 'JWT token' in result.output

    def test_show_with_team_and_project(self, temp_chaotic_home):
        """profile show displays team and project IDs."""
        from cli.main import cli

        runner = CliRunner(env={'CHAOTIC_PROFILE': 'default'})

        (temp_chaotic_home / "config.json").write_text('{}')
        (temp_chaotic_home / "agent.json").write_text(json.dumps({
            "api_key": "ck_longapikey12345678",
            "current_team": "team-uuid-123",
            "current_project": "project-uuid-456",
        }))

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            with patch('cli.config.GLOBAL_CONFIG_DIR', temp_chaotic_home):
                result = runner.invoke(cli, ['profile', 'show', 'agent'])

        assert result.exit_code == 0
        assert 'team-uuid-123' in result.output
        assert 'project-uuid-456' in result.output

    def test_show_unconfigured_hint(self, temp_chaotic_home):
        """profile show hints at configuration for empty profiles."""
        from cli.main import cli

        runner = CliRunner(env={'CHAOTIC_PROFILE': 'default'})

        (temp_chaotic_home / "config.json").write_text('{}')
        (temp_chaotic_home / "empty.json").write_text('{}')

        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home):
            with patch('cli.config.GLOBAL_CONFIG_DIR', temp_chaotic_home):
                result = runner.invoke(cli, ['profile', 'show', 'empty'])

        assert result.exit_code == 0
        assert 'auth login' in result.output.lower()


class TestAmbiguityUnderJson:
    """With several profiles and none chosen, `--json` in either position
    gets one JSON error on stdout and the explanation on stderr
    (CHT-2153)."""

    @pytest.fixture
    def two_profiles(self, temp_chaotic_home):
        from cli.config import set_profile
        (temp_chaotic_home / "config.json").write_text('{}')
        (temp_chaotic_home / "claude.json").write_text('{}')
        set_profile(None)
        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home), \
             patch.dict(os.environ, {}, clear=True):
            yield
        set_profile(None)

    @pytest.mark.parametrize("args", [
        ["auth", "whoami", "--json"],
        ["--json", "auth", "whoami"],
        ["issue", "list", "--json"],
        ["--json"],
        # The profile shortcuts check on their own (the group skips
        # `profile`): the same error (PR #696 review).
        ["profile", "update", "--json", "--bio", "x"],
        ["--json", "profile", "update", "--bio", "x"],
    ])
    def test_one_json_error_on_stdout(self, two_profiles, args):
        import json
        from click.testing import CliRunner
        from cli.main import cli

        result = CliRunner().invoke(cli, args)

        assert result.exit_code == 1
        body = json.loads(result.stdout)
        assert body["error_code"] == "profile_ambiguous"
        assert "Multiple profiles found" in body["error"] and "claude" in body["error"]
        assert "Multiple profiles found" in result.stderr

    @pytest.mark.parametrize("args", [
        ["auth", "change-password"], ["auth", "signup", "--name", "Ada", "--email", "a@example.com"],
        ["issue", "create", "T", "--description", "-"],
    ])
    def test_nothing_is_asked_for_first(self, two_profiles, monkeypatch, args):
        """Not a password, nor the text on stdin."""
        import click
        from click.testing import CliRunner
        from cli.commands import auth
        from cli.main import cli

        def ask(*a, **kw):
            raise AssertionError("asked")

        monkeypatch.setattr(click, "prompt", ask)
        monkeypatch.setattr("click.core.prompt", ask)
        monkeypatch.setattr(auth, "_interactive", lambda: True)
        result = CliRunner().invoke(cli, args, input="text")

        assert result.exit_code == 1 and "Multiple profiles found" in result.stderr, result.output

    def test_in_process_callers_get_the_exception(self, two_profiles):
        """standalone_mode=False propagates it, with its code, rather
        than a bare SystemExit."""
        from cli.main import cli, ProfileAmbiguityError

        with pytest.raises(ProfileAmbiguityError) as exc:
            cli.main(["auth", "whoami"], standalone_mode=False)
        assert exc.value.exit_code == 1 and exc.value.error_code == "profile_ambiguous"

    def test_without_json_the_error_goes_to_stderr(self, two_profiles):
        from click.testing import CliRunner
        from cli.main import cli

        result = CliRunner().invoke(cli, ["auth", "whoami"])

        assert result.exit_code == 1
        assert result.stdout == ""
        assert "Multiple profiles found" in result.stderr


class TestCorruptProfileFile:
    """A profile file that is not a JSON object is one error naming the
    file, exit 1, from every profile command: never a traceback, and never
    reported as an unconfigured profile (CHT-2156)."""

    @pytest.fixture
    def corrupt(self, temp_chaotic_home):
        from cli.config import set_profile
        (temp_chaotic_home / "config.json").write_text('{}')
        (temp_chaotic_home / "alice.json").write_text('{"api_key": ')
        set_profile(None)
        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home), \
             patch('cli.config.GLOBAL_CONFIG_DIR', temp_chaotic_home), \
             patch.dict(os.environ, {}, clear=True):
            yield temp_chaotic_home
        set_profile(None)

    TEXT_COMMANDS = [
        ["profile", "show", "alice"],
        ["-p", "alice", "profile", "current"],
        ["-p", "alice", "profile", "update", "--bio", "x"],
        ["-p", "alice", "issue", "list"],
    ]

    @pytest.mark.parametrize("args", TEXT_COMMANDS)
    def test_text_is_one_line_naming_the_file(self, corrupt, args):
        from cli.main import cli

        result = CliRunner().invoke(cli, args)

        assert result.exit_code == 1
        assert isinstance(result.exception, SystemExit)  # not the RuntimeError
        assert result.stdout == ""
        assert result.stderr.startswith("Error: Invalid JSON in ")
        assert str(corrupt / "alice.json") in result.stderr
        assert "Auth: Not configured" not in result.output

    @pytest.mark.parametrize("args", [
        ["profile", "show", "alice", "--json"],
        ["--json", "profile", "show", "alice"],
        ["-p", "alice", "profile", "current", "--json"],
        ["--json", "-p", "alice", "profile", "current"],
        ["-p", "alice", "profile", "update", "--json", "--bio", "x"],
        ["-p", "alice", "issue", "list", "--json"],
    ])
    def test_json_is_one_error_object(self, corrupt, args):
        from cli.main import cli

        result = CliRunner().invoke(cli, args)

        assert result.exit_code == 1
        body = json.loads(result.stdout)
        assert body["error_code"] == "profile_invalid"
        assert str(corrupt / "alice.json") in body["error"]
        assert "auth" not in body

    def test_json_array_is_invalid_too(self, corrupt):
        """Valid JSON that is not an object used to crash on `.get`."""
        from cli.main import cli

        (corrupt / "alice.json").write_text('[]')
        result = CliRunner().invoke(cli, ["profile", "show", "alice", "--json"])

        assert result.exit_code == 1
        body = json.loads(result.stdout)
        assert body["error_code"] == "profile_invalid"
        assert "expected a JSON object" in body["error"]

    def test_unreadable_profile_has_its_own_code(self, corrupt):
        from cli.main import cli

        (corrupt / "alice.json").unlink()
        (corrupt / "alice.json").mkdir()  # exists, but cannot be read as a file
        result = CliRunner().invoke(cli, ["-p", "alice", "profile", "current", "--json"])

        assert result.exit_code == 1
        assert json.loads(result.stdout)["error_code"] == "config_unreadable"

    def test_in_process_callers_get_a_specific_exception(self, corrupt):
        """Still a RuntimeError for old callers, but its own type, with
        its code."""
        from cli.config import ConfigFileError, load_global_config, set_profile

        set_profile("alice")
        with pytest.raises(ConfigFileError) as exc:
            load_global_config()
        assert isinstance(exc.value, RuntimeError)
        assert exc.value.exit_code == 1 and exc.value.error_code == "profile_invalid"

    def test_corrupt_local_config_is_config_invalid(self, corrupt, tmp_path, monkeypatch):
        from cli.config import ConfigFileError, load_local_config

        project = tmp_path / "proj"
        project.mkdir()
        (project / ".git").mkdir()
        (project / ".chaotic").write_text("not json")
        monkeypatch.chdir(project)
        with pytest.raises(ConfigFileError) as exc:
            load_local_config()
        assert exc.value.error_code == "config_invalid"
        assert str(project / ".chaotic") in exc.value.format_message()

    def test_message_says_how_to_recover(self, corrupt):
        from cli.main import cli

        result = CliRunner().invoke(cli, ["profile", "show", "alice", "--json"])

        assert json.loads(result.stdout)["error"].endswith(
            "Fix or remove this file, then log in again with 'chaotic -p alice auth login'.")
        # Never `profile delete`, which refuses the active profile.
        assert "profile delete" not in result.stdout

    def test_default_profile_recovery_is_log_in_again(self, corrupt):
        from cli.main import cli

        (corrupt / "config.json").write_text("{")
        (corrupt / "alice.json").unlink()
        result = CliRunner().invoke(cli, ["profile", "current", "--json"])

        assert result.exit_code == 1
        body = json.loads(result.stdout)
        assert body["error_code"] == "profile_invalid"
        assert str(corrupt / "config.json") in body["error"]
        assert body["error"].endswith(
            "Fix or remove this file, then log in again with 'chaotic auth login'.")

    def test_local_config_recovery(self, corrupt, tmp_path, monkeypatch):
        from cli.config import ConfigFileError, load_local_config

        project = tmp_path / "proj"
        project.mkdir()
        (project / ".git").mkdir()
        (project / ".chaotic").write_text("[1]")
        monkeypatch.chdir(project)
        with pytest.raises(ConfigFileError) as exc:
            load_local_config()
        assert exc.value.error_code == "config_invalid"
        assert exc.value.format_message().endswith("expected a JSON object. Fix or remove this file.")


class TestProfilePathNotAFile:
    """A ~/.chaotic/{name}.json that is a directory is reported as
    unreadable by every profile command, never as "not found"
    (CHT-2156)."""

    @pytest.fixture
    def bob_dir(self, temp_chaotic_home):
        from cli.config import set_profile
        (temp_chaotic_home / "config.json").write_text('{}')
        (temp_chaotic_home / "bob.json").mkdir()
        set_profile(None)
        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home), \
             patch('cli.config.GLOBAL_CONFIG_DIR', temp_chaotic_home), \
             patch.dict(os.environ, {}, clear=True):
            yield temp_chaotic_home
        set_profile(None)

    @pytest.mark.parametrize("args", [
        ["profile", "show", "bob", "--json"],
        ["--json", "profile", "show", "bob"],
        ["-p", "bob", "profile", "current", "--json"],
    ])
    def test_show_and_current_say_unreadable(self, bob_dir, args):
        from cli.main import cli

        result = CliRunner().invoke(cli, args)

        assert result.exit_code == 1
        body = json.loads(result.stdout)
        assert body["error_code"] == "config_unreadable"
        assert body["error"] == (f"Expected file but found directory: {bob_dir / 'bob.json'}. "
                                 "Move or remove that directory.")

    def test_show_text_is_one_line(self, bob_dir):
        from cli.main import cli

        result = CliRunner().invoke(cli, ["profile", "show", "bob"])

        assert result.exit_code == 1
        assert result.stdout == ""
        assert result.stderr.startswith("Error: Expected file but found directory: ")
        assert "not found" not in result.stderr

    def test_list_marks_it(self, bob_dir):
        from cli.main import cli

        result = CliRunner().invoke(cli, ["profile", "list", "--json"])
        assert result.exit_code == 0
        assert json.loads(result.stdout) == [
            {"name": "bob", "active": False, "readable": False},
            {"name": "default", "active": True, "readable": True},
        ]

        result = CliRunner().invoke(cli, ["profile", "list"])
        assert result.exit_code == 0
        assert "bob (unreadable: see 'chaotic profile show bob')" in result.output

    def test_not_counted_as_a_second_profile(self, bob_dir):
        """The ambiguity check counts usable profiles only: a stray
        directory does not make every command demand --profile."""
        from cli.config import check_profile_ambiguity, list_profiles, non_file_profiles

        assert list_profiles() == ["default"]
        assert non_file_profiles() == ["bob"]
        check_profile_ambiguity()  # does not raise

    def test_unknown_name_is_still_not_found(self, bob_dir):
        from cli.main import cli

        result = CliRunner().invoke(cli, ["profile", "show", "carol", "--json"])

        assert result.exit_code == 1
        assert json.loads(result.stdout)["error_code"] == "profile_not_found"


class TestProfileReviewFollowUps:
    """PR #702 review: a bad profile name, the recovery hint for the
    active and default profiles, delete on a non-file, a FIFO, what
    `readable` means, each read failure, and a command outside `profile`
    (CHT-2156)."""

    @pytest.fixture
    def home(self, temp_chaotic_home):
        from cli.config import set_profile
        (temp_chaotic_home / "config.json").write_text('{}')
        set_profile(None)
        with patch('cli.config.get_chaotic_home', return_value=temp_chaotic_home), \
             patch('cli.config.GLOBAL_CONFIG_DIR', temp_chaotic_home), \
             patch.dict(os.environ, {}, clear=True):
            yield temp_chaotic_home
        set_profile(None)

    @pytest.mark.parametrize("args", [
        ["-p", "bad.name", "profile", "current"],
        ["-p", "bad.name", "issue", "list"],
    ])
    def test_bad_profile_name_is_one_line(self, home, args):
        from cli.main import cli

        result = CliRunner().invoke(cli, args)

        assert result.exit_code == 1
        assert isinstance(result.exception, SystemExit)
        assert result.stderr.startswith("Error: Invalid profile name 'bad.name'")

    @pytest.mark.parametrize("args", [
        ["-p", "bad.name", "profile", "current", "--json"],
        ["--json", "-p", "bad.name", "issue", "list"],
    ])
    def test_bad_profile_name_json(self, home, args):
        from cli.main import cli

        result = CliRunner().invoke(cli, args)

        assert result.exit_code == 1
        body = json.loads(result.stdout)
        assert body["error_code"] == "profile_invalid_name"
        assert "bad.name" in body["error"]

    def test_profile_error_is_still_a_value_error(self):
        from cli.config import ProfileError
        assert issubclass(ProfileError, ValueError)

    def test_hint_for_a_profile_chosen_by_the_environment(self, home):
        from cli.main import cli

        (home / "alice.json").write_text("{")
        result = CliRunner(env={"CHAOTIC_PROFILE": "alice"}).invoke(cli, ["issue", "list", "--json"])

        assert result.exit_code == 1
        body = json.loads(result.stdout)
        assert body["error_code"] == "profile_invalid"
        assert str(home / "alice.json") in body["error"]
        assert body["error"].endswith("then log in again with 'chaotic -p alice auth login'.")
        assert "profile delete" not in body["error"]

    def test_hint_for_default_never_suggests_delete(self, home):
        from cli.main import cli

        (home / "config.json").write_text("{")
        result = CliRunner(env={"CHAOTIC_PROFILE": "default"}).invoke(
            cli, ["profile", "current", "--json"])

        assert result.exit_code == 1
        body = json.loads(result.stdout)
        assert body["error"].endswith("then log in again with 'chaotic auth login'.")
        assert "profile delete" not in body["error"]

    def test_delete_a_directory_profile_says_not_a_file(self, home):
        from cli.main import cli

        (home / "bob.json").mkdir()
        result = CliRunner().invoke(cli, ["profile", "delete", "bob", "--yes"])

        assert result.exit_code == 1
        assert result.stderr.startswith("Error: Expected file but found directory: ")
        assert "not found" not in result.output
        assert (home / "bob.json").is_dir()

    def test_delete_unknown_is_still_not_found(self, home):
        from cli.main import cli

        result = CliRunner().invoke(cli, ["profile", "delete", "carol", "--yes"])

        assert result.exit_code == 1
        assert "not found" in result.output

    @pytest.mark.skipif(not hasattr(os, "mkfifo"), reason="no FIFOs here")
    @pytest.mark.parametrize("args", [
        ["profile", "show", "carol", "--json"],
        ["-p", "carol", "profile", "current", "--json"],
    ])
    def test_a_fifo_is_unreadable_and_never_opened(self, home, args):
        from cli.main import cli

        os.mkfifo(home / "carol.json")
        with patch("builtins.open", side_effect=AssertionError("opened a FIFO")):
            result = CliRunner().invoke(cli, args)

        assert result.exit_code == 1
        body = json.loads(result.stdout)
        assert body == {"error": f"Not a regular file: {home / 'carol.json'}. Move or remove it.",
                        "error_code": "config_unreadable"}

    def test_readable_means_the_profile_loads(self, home):
        from cli.main import cli

        (home / "alice.json").write_text('{"api_key": "ck_x"}')
        (home / "bob.json").write_text("{")
        (home / "carol.json").write_text("[]")
        (home / "dave.json").mkdir()
        result = CliRunner().invoke(cli, ["profile", "list", "--json"])

        assert result.exit_code == 0
        assert {p["name"]: p["readable"] for p in json.loads(result.stdout)} == {
            "alice": True, "bob": False, "carol": False, "dave": False, "default": True}

    def test_list_marks_a_corrupt_default(self, home):
        from cli.main import cli

        (home / "config.json").write_text("{")
        result = CliRunner().invoke(cli, ["profile", "list"])

        assert result.exit_code == 0
        assert "default (active) (unreadable: see 'chaotic profile show default')" in result.output

    @pytest.mark.parametrize("error, code, text", [
        (PermissionError(13, "Permission denied"), "config_unreadable", "Permission denied reading "),
        (UnicodeDecodeError("utf-8", b"\xff", 0, 1, "invalid start byte"), "profile_invalid",
         "not UTF-8 text"),
        (OSError(5, "Input/output error"), "config_unreadable", "Cannot read config file "),
    ])
    def test_each_read_failure(self, home, error, code, text):
        from cli.config import ConfigFileError, load_global_config, set_profile

        (home / "alice.json").write_text("{}")
        set_profile("alice")
        with patch("cli.config.open", side_effect=error, create=True), \
             pytest.raises(ConfigFileError) as exc:
            load_global_config()
        assert exc.value.error_code == code
        message = exc.value.format_message()
        assert text in message and str(home / "alice.json") in message
        assert message.endswith("then log in again with 'chaotic -p alice auth login'.")

    def test_issue_list_json_with_a_corrupt_profile(self, home):
        """A command outside `profile`: one JSON error before any request."""
        from cli.main import cli

        (home / "alice.json").write_text('{"api_key": ')
        result = CliRunner().invoke(cli, ["-p", "alice", "issue", "list", "--json"])

        assert result.exit_code == 1, result.output
        body = json.loads(result.stdout)
        assert body["error_code"] == "profile_invalid"
        assert str(home / "alice.json") in body["error"]


class TestDefaultProfileAndHelp:
    """CHT-2185 / CHT-2318: `default` is config.json everywhere, and help
    text needs no profile even when several exist."""

    @pytest.fixture
    def home(self, tmp_path, monkeypatch):
        import cli.config as config
        monkeypatch.setattr(config, "GLOBAL_CONFIG_DIR", tmp_path)
        monkeypatch.setenv("CHAOTIC_HOME", str(tmp_path))
        for var in ("CHAOTIC_PROFILE", "CHAOTIC_API_URL", "CHAOTIC_API_KEY"):
            monkeypatch.delenv(var, raising=False)
        config.set_profile(None)
        config.defer_profile_ambiguity_check(False)
        (tmp_path / "config.json").write_text(json.dumps(
            {"api_url": "http://alice.example", "token": "alice-jwt"}))
        (tmp_path / "bot.json").write_text(json.dumps(
            {"api_url": "http://bot.example", "api_key": "ck_bot"}))
        yield tmp_path
        config.set_profile(None)
        config.defer_profile_ambiguity_check(False)

    def test_default_profile_reads_config_json(self, home):
        from cli.config import set_profile, get_global_config_file, load_global_config
        set_profile("default")
        assert get_global_config_file() == home / "config.json"
        assert load_global_config()["token"] == "alice-jwt"

    def test_a_left_over_default_json_refuses_default_by_name(self, home):
        """PR #715 review 1: never swap default.json's identity for
        config.json's without the caller knowing."""
        import cli.config as config
        (home / "default.json").write_text(json.dumps({"api_key": "ck_agent"}))
        config.set_profile("default")
        for _ in range(2):  # every read, not once per process
            with pytest.raises(config.ConfigFileError) as e:
                config.load_global_config()
            assert e.value.error_code == "profile_legacy_default"
            assert "old-default.json" in str(e.value)

    def test_a_left_over_default_json_refuses_at_the_cli(self, home):
        from cli.main import cli
        (home / "default.json").write_text(json.dumps({"api_key": "ck_agent"}))
        result = CliRunner(env={"CHAOTIC_PROFILE": "default"}).invoke(cli, ["--json", "auth", "whoami"])
        assert result.exit_code == 1
        assert json.loads(result.stdout)["error_code"] == "profile_legacy_default"

    def test_no_default_json_no_refusal(self, home):
        import cli.config as config
        config.set_profile("default")
        assert config.load_global_config()["token"] == "alice-jwt"

    def test_a_swallowed_deferred_refusal_keeps_refusing(self, home):
        import cli.config as config
        config.defer_profile_ambiguity_check()
        for _ in range(2):
            with pytest.raises(config.ProfileAmbiguityError):
                config.get_global_config_file()

    def test_profile_show_default_shows_config_json(self, home):
        from cli.main import cli
        result = CliRunner().invoke(cli, ["profile", "show", "default"])
        assert result.exit_code == 0, result.output
        assert "http://alice.example" in result.output
        assert "not configured" not in result.output

    def test_dash_p_default_is_the_original_login(self, home):
        from cli.main import cli
        result = CliRunner().invoke(cli, ["-p", "default", "config", "show"])
        assert "Multiple profiles found" not in result.output
        assert "http://alice.example" in result.output

    @pytest.mark.parametrize("args", [
        ["--help"],
        ["issue", "--help"],
        ["issue", "list", "--help"],
        ["sprint", "close", "--help"],
    ])
    def test_help_needs_no_profile(self, home, args):
        from cli.main import cli
        result = CliRunner().invoke(cli, args)
        assert result.exit_code == 0, result.output
        assert "Usage:" in result.output
        assert "Multiple profiles found" not in result.output

    def test_a_command_still_fails_closed(self, home):
        from cli.main import cli
        result = CliRunner().invoke(cli, ["issue", "list"])
        assert result.exit_code == 1
        assert "Multiple profiles found" in result.output

    def test_help_as_an_option_value_still_fails_closed(self, home):
        """`--help` that is really a value lets the command run, and the
        check happens when it reads the config, before any request."""
        from cli.main import cli
        result = CliRunner().invoke(
            cli, ["issue", "create", "--title", "--help", "--json"])
        assert result.exit_code == 1
        body = json.loads(result.stdout)
        assert body["error_code"] == "profile_ambiguous"

    def test_help_after_double_dash_is_not_help(self, home):
        from cli.main import cli
        result = CliRunner().invoke(cli, ["issue", "view", "--", "--help"])
        assert result.exit_code == 1
        assert "Multiple profiles found" in result.output

    @pytest.mark.parametrize("args", [
        ["issue"], ["issue", "lst"], ["issue", "list", "--bogus"], ["issue", "-h"], ["-h"], ["issue", "comment"],
        ["issue", "list", "--", "--help"], ["await", "issues", "--bogus"], ["lst"], ["system"], ["inbox", "lst"],
    ])
    def test_usage_is_the_same_with_no_profile_chosen(self, home, args):
        """CHT-2339."""
        from cli.main import cli
        chosen = CliRunner().invoke(cli, ["-p", "default", *args])
        import cli.config as config
        config.set_profile(None)
        unchosen = CliRunner().invoke(cli, args)
        assert (unchosen.exit_code, unchosen.output) == (chosen.exit_code, chosen.output)
        assert "sage:" in unchosen.output

    @pytest.mark.parametrize("args", [
        [], ["inbox"], ["quota"], ["status"], ["await", "issues"], ["config", "show"], ["auth", "logout"],
        ["auth", "set-key", "ck_x"], ["project", "use", "APP"], ["init"], ["quickstart"], ["mcp"],
    ])
    def test_a_command_refuses_before_its_own_code(self, home, args, monkeypatch):
        from cli.main import cli
        monkeypatch.setenv("CHAOTIC_API_KEY", "ck_env")
        before = {f.name: f.read_text() for f in home.iterdir()}
        result = CliRunner().invoke(cli, args)
        assert result.exit_code == 1 and result.stdout == ""
        assert result.stderr.startswith("Error: Multiple profiles found")
        assert {f.name: f.read_text() for f in home.iterdir()} == before

    @pytest.mark.parametrize("args", [["profile", "list"], ["profile", "show", "bot"]])
    def test_managing_profiles_needs_no_choice(self, home, args):
        from cli.main import cli
        assert CliRunner().invoke(cli, args).exit_code == 0

    def test_none_is_active_until_one_is_chosen(self, home):
        """CHT-2335."""
        from cli.main import cli
        rows = json.loads(CliRunner().invoke(cli, ["profile", "list", "--json"]).stdout)
        assert [(r["name"], r["active"]) for r in rows] == [("bot", False), ("default", False)]
        assert "No profile is chosen" in CliRunner().invoke(cli, ["profile", "list"]).output
        result = CliRunner().invoke(cli, ["profile", "current", "--json"])
        assert result.exit_code == 1
        assert json.loads(result.stdout)["error_code"] == "profile_ambiguous"

    @pytest.mark.parametrize("args,env,source", [
        (["-p", "bot"], None, "--profile"), (["--profile", "bot"], None, "--profile"),
        (["-p", "bot"], "default", "--profile"), ([], "bot", "CHAOTIC_PROFILE"),
    ])
    def test_current_says_what_chose_it(self, home, args, env, source):
        from cli.main import cli
        result = CliRunner(env={"CHAOTIC_PROFILE": env}).invoke(cli, [*args, "profile", "current", "--json"])
        data = json.loads(result.stdout)
        assert (data["name"], data["source"]) == ("bot", source)

    def test_the_only_profile_is_the_active_one(self, home):
        from cli.main import cli
        (home / "config.json").unlink()
        data = json.loads(CliRunner().invoke(cli, ["profile", "current", "--json"]).stdout)
        assert (data["name"], data["source"]) == ("bot", "only_profile")
        import cli.config as config
        config.set_profile(None)
        rows = json.loads(CliRunner().invoke(cli, ["profile", "list", "--json"]).stdout)
        assert [(r["name"], r["active"]) for r in rows] == [("bot", True)]

    @pytest.mark.parametrize("args,env,named", [
        (["-p", "nope", "issue", "list"], None, "--profile nope"),
        (["issue", "list"], "Default", "CHAOTIC_PROFILE=Default"),
        (["-p", "nope", "profile", "current"], None, "--profile nope"),
    ])
    def test_a_profile_that_isnt_there(self, home, args, env, named):
        """CHT-2336."""
        from cli.main import cli
        result = CliRunner(env={"CHAOTIC_PROFILE": env}).invoke(cli, [*args, "--json"])
        assert result.exit_code == 1
        body = json.loads(result.stdout)
        name = named.replace("=", " ").split()[1]
        assert body == {
            "error": f"Profile '{name}' not found ({named}). Available profiles: bot, default. "
                     f"To make it, run 'chaotic profile create {name}'.",
            "error_code": "profile_not_found",
        }

    def test_status_names_a_profile_that_isnt_there(self, home):
        from cli.main import cli
        result = CliRunner().invoke(cli, ["-p", "nope", "status"])
        assert result.exit_code == 0
        assert "Profile 'nope' not found (--profile nope)" in " ".join(result.output.split())
        data = json.loads(CliRunner().invoke(cli, ["-p", "nope", "status", "--json"]).stdout)
        assert (data["authenticated"], data["user_error_code"]) == (False, "profile_not_found")

    def test_a_new_profile_can_still_be_logged_in_to(self, home):
        from cli.main import cli
        with patch("cli.main.client.get_me", return_value={"id": "u", "name": "Bo", "email": "b@x.example"}):
            result = CliRunner().invoke(cli, ["-p", "fresh", "auth", "set-key", "ck_fresh"])
        assert "not found" not in result.output
        assert json.loads((home / "fresh.json").read_text())["api_key"] == "ck_fresh"

    def test_a_key_in_the_environment_needs_no_profile_file(self, home, monkeypatch):
        import cli.main as main
        monkeypatch.setenv("CHAOTIC_API_KEY", "ck_env")
        with patch("cli.main.client.get_me", return_value={"id": "u", "name": "Bo", "email": "b@x.example"}):
            assert CliRunner().invoke(main.cli, ["-p", "nope", "auth", "whoami"]).exit_code == 0

    def test_help_with_a_profile_chosen(self, home):
        from cli.main import cli
        result = CliRunner().invoke(cli, ["-p", "bot", "issue", "list", "--help"])
        assert result.exit_code == 0, result.output
        assert "Usage:" in result.output

    def test_the_deferral_ends_with_the_run(self, home):
        """PR #715 review 3: a --help run leaves nothing deferred behind."""
        import cli.config as config
        from cli.main import cli
        assert CliRunner().invoke(cli, ["issue", "list", "--help"]).exit_code == 0
        assert config._ambiguity_deferred is False
        assert config.profile_loads("default") is True


class TestProfileStateAcrossRuns:
    """PR #715 review 6 and 9."""

    @pytest.fixture
    def home(self, tmp_path, monkeypatch):
        import cli.config as config
        monkeypatch.setattr(config, "GLOBAL_CONFIG_DIR", tmp_path)
        for var in ("CHAOTIC_PROFILE", "CHAOTIC_API_URL", "CHAOTIC_API_KEY"):
            monkeypatch.delenv(var, raising=False)
        config.set_profile(None)
        (tmp_path / "config.json").write_text(json.dumps({"api_url": "http://alice.example", "token": "t"}))
        (tmp_path / "bot.json").write_text(json.dumps({"api_url": "http://bot.example", "api_key": "k"}))
        yield tmp_path
        config.set_profile(None)

    def test_an_earlier_runs_profile_flag_does_not_shadow_the_env(self, home):
        from cli.main import cli
        CliRunner().invoke(cli, ["--profile=bot", "config", "show"])
        result = CliRunner(env={"CHAOTIC_PROFILE": "default"}).invoke(cli, ["config", "show", "--json"])
        assert result.exit_code == 0, result.output
        assert json.loads(result.stdout)["api_url"] == "http://alice.example"

    def test_profile_loads_default_sees_a_left_over_default_json(self, home):
        import cli.config as config
        assert config.profile_loads("default") is True
        (home / "default.json").write_text("{}")
        assert config.profile_loads("default") is False
