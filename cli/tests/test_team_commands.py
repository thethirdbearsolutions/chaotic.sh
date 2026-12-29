"""Tests for team CLI commands (CHT-887).

Tests cover: team list, create, use, show, members, invite, accept-invite.
"""
import json
from pathlib import Path
from unittest.mock import patch, MagicMock
import click
import pytest


def _api_error(cls, message, status_code, detail):
    """An APIError as the client raises it; the test double takes no kwargs."""
    error = cls(message)
    error.status_code = status_code
    error.detail = detail
    return error


@pytest.fixture(autouse=True)
def mock_dependencies(patched_client, patched_auth, patched_project):
    """Mock client, config, and auth before importing main."""
    yield


@pytest.fixture
def mock_team():
    """Standard team data."""
    return {
        "id": "team-uuid-123",
        "key": "CHT",
        "name": "Chaotic Team",
        "description": "Main team",
    }


class TestTeamList:
    """Tests for team list command."""

    def test_team_list_shows_teams(self, cli_runner, mock_team):
        """team list displays teams in a table."""
        from cli.main import cli, client

        client.get_teams = MagicMock(return_value=[mock_team])

        result = cli_runner.invoke(cli, ['team', 'list'])

        assert result.exit_code == 0
        assert 'Chaotic Team' in result.output
        assert 'CHT' in result.output

    def test_team_list_no_teams(self, cli_runner):
        """team list with no teams shows message."""
        from cli.main import cli, client

        client.get_teams = MagicMock(return_value=[])

        result = cli_runner.invoke(cli, ['team', 'list'])

        assert result.exit_code == 0
        assert 'No teams found' in result.output

    def test_team_list_marks_current(self, cli_runner, mock_team):
        """team list marks the current team with checkmark."""
        from cli.main import cli, client

        client.get_teams = MagicMock(return_value=[mock_team])

        with patch('cli.main.get_current_team', return_value='team-uuid-123'):
            result = cli_runner.invoke(cli, ['team', 'list'])

        assert result.exit_code == 0
        assert '✓' in result.output

    def test_team_list_json(self, cli_runner, mock_team):
        """team list --json outputs valid JSON."""
        from cli.main import cli, client

        client.get_teams = MagicMock(return_value=[mock_team])

        result = cli_runner.invoke(cli, ['team', 'list', '--json'])

        assert result.exit_code == 0
        data = json.loads(result.stdout)
        assert isinstance(data, list)
        assert data[0]['name'] == 'Chaotic Team'


class TestTeamCreate:
    """Tests for team create command."""

    def test_team_create_success(self, cli_runner):
        """team create creates a team and sets it as current."""
        from cli.main import cli, client

        client.create_team = MagicMock(return_value={
            "id": "new-team-id",
            "name": "New Team",
            "key": "NEW",
        })

        with patch('cli.main.set_current_team') as mock_set_team:
            result = cli_runner.invoke(cli, ['team', 'create', 'New Team', 'new'])

        assert result.exit_code == 0
        assert 'New Team' in result.output
        assert 'created' in result.output.lower()
        mock_set_team.assert_called_once_with('new-team-id')
        # Key should be uppercased
        client.create_team.assert_called_once_with('New Team', 'NEW', None)

    def test_team_create_with_description(self, cli_runner):
        """team create with --description."""
        from cli.main import cli, client

        client.create_team = MagicMock(return_value={
            "id": "new-team-id",
            "name": "Test",
            "key": "TST",
        })

        with patch('cli.main.set_current_team'):
            result = cli_runner.invoke(cli, [
                'team', 'create', 'Test', 'tst', '--description', 'A test team',
            ])

        assert result.exit_code == 0
        client.create_team.assert_called_once_with('Test', 'TST', 'A test team')

    def test_team_create_json(self, cli_runner):
        """team create --json outputs JSON."""
        from cli.main import cli, client

        client.create_team = MagicMock(return_value={
            "id": "new-team-id",
            "name": "JSON Team",
            "key": "JSN",
        })

        with patch('cli.main.set_current_team'):
            result = cli_runner.invoke(cli, ['team', 'create', 'JSON Team', 'jsn', '--json'])

        assert result.exit_code == 0
        assert 'JSON Team' in result.output


class TestTeamUse:
    """Tests for team use command."""

    def test_team_use_switches_team(self, cli_runner, mock_team, tmp_path, monkeypatch):
        """team use switches to specified team."""
        import cli.config as config
        monkeypatch.setattr(config, "GLOBAL_CONFIG_DIR", tmp_path / "home")
        monkeypatch.setattr(config, "get_git_root", lambda: None)
        (tmp_path / "work").mkdir()
        monkeypatch.chdir(tmp_path / "work")
        from cli.main import cli, client

        client.get_team = MagicMock(return_value=mock_team)

        with patch('cli.main.resolve_team_id', return_value='team-uuid-123'), \
             patch('cli.main.set_current_team') as mock_set_team:
            result = cli_runner.invoke(cli, ['team', 'use', 'CHT'])

        assert result.exit_code == 0
        assert 'Switched to team' in result.output
        assert 'Chaotic Team' in result.output
        mock_set_team.assert_called_once()
        assert mock_set_team.call_args.args == ('team-uuid-123',)


class TestTeamUseWritesTheRightFile:
    """CHT-2184: `team use` replaces the team where it was set, and keeps
    a current project that belongs to the new team."""

    @pytest.fixture
    def files(self, tmp_path, monkeypatch):
        import cli.config as config
        home = tmp_path / "home"
        home.mkdir()
        work = tmp_path / "work"
        work.mkdir()
        monkeypatch.setattr(config, "GLOBAL_CONFIG_DIR", home)
        monkeypatch.setattr(config, "get_git_root", lambda: None)
        monkeypatch.chdir(work)
        monkeypatch.delenv("CHAOTIC_PROFILE", raising=False)
        # Earlier tests' runners leave the module-level profile set.
        monkeypatch.setattr(config, "_current_profile", None)
        return home / "config.json", work / ".chaotic"

    @pytest.fixture
    def cli_runner(self):
        from click.testing import CliRunner
        return CliRunner()

    def _use(self, cli_runner, project_team="team-new"):
        from cli.main import cli, client
        client.get_team = MagicMock(return_value={"id": "team-new", "name": "New Team"})
        client.get_project = MagicMock(return_value={"id": "proj-1", "team_id": project_team})
        with patch('cli.main.resolve_team_id', return_value='team-new'):
            return cli_runner.invoke(cli, ['team', 'use', 'NEW'])

    def test_a_global_team_is_replaced_in_the_global_config(self, cli_runner, files):
        global_file, local_file = files
        global_file.write_text(json.dumps({"current_team": "team-stale"}))

        result = self._use(cli_runner)

        assert result.exit_code == 0, result.output
        assert json.loads(global_file.read_text())["current_team"] == "team-new"
        assert not local_file.exists()
        assert str(global_file) in "".join(result.output.split())

    def test_a_local_team_is_replaced_in_the_local_file(self, cli_runner, files):
        global_file, local_file = files
        global_file.write_text(json.dumps({"current_team": "team-global"}))
        local_file.write_text(json.dumps({"current_team": "team-old"}))

        result = self._use(cli_runner)

        assert result.exit_code == 0, result.output
        assert json.loads(local_file.read_text())["current_team"] == "team-new"
        assert json.loads(global_file.read_text())["current_team"] == "team-global"

    def test_no_team_anywhere_still_writes_a_local_file(self, cli_runner, files):
        global_file, local_file = files

        result = self._use(cli_runner)

        assert result.exit_code == 0, result.output
        assert json.loads(local_file.read_text())["current_team"] == "team-new"

    def test_a_project_in_the_new_team_is_kept(self, cli_runner, files):
        global_file, _ = files
        global_file.write_text(json.dumps(
            {"current_team": "team-stale", "current_project": "proj-1"}))

        result = self._use(cli_runner, project_team="team-new")

        assert result.exit_code == 0, result.output
        assert json.loads(global_file.read_text())["current_project"] == "proj-1"
        assert "cleared" not in result.output

    def test_a_project_in_another_team_is_cleared_and_said_so(self, cli_runner, files):
        global_file, _ = files
        global_file.write_text(json.dumps(
            {"current_team": "team-stale", "current_project": "proj-1"}))

        result = self._use(cli_runner, project_team="team-other")

        assert result.exit_code == 0, result.output
        assert "current_project" not in json.loads(global_file.read_text())
        assert "Current project cleared" in result.output

    def test_a_local_project_is_cleared_when_the_team_is_global(self, cli_runner, files):
        """The team is saved in config.json, the stale project sits in
        the local .chaotic: it is cleared there, not left in use."""
        global_file, local_file = files
        global_file.write_text(json.dumps({"current_team": "team-stale"}))
        local_file.write_text(json.dumps({"current_project": "proj-1"}))

        result = self._use(cli_runner, project_team="team-other")

        assert result.exit_code == 0, result.output
        assert json.loads(global_file.read_text())["current_team"] == "team-new"
        assert "current_project" not in json.loads(local_file.read_text())
        assert "Current project cleared" in result.output

    def test_a_global_project_is_cleared_when_the_team_is_local(self, cli_runner, files):
        global_file, local_file = files
        global_file.write_text(json.dumps({"current_project": "proj-1"}))
        local_file.write_text(json.dumps({"current_team": "team-old"}))

        result = self._use(cli_runner, project_team="team-other")

        assert result.exit_code == 0, result.output
        assert json.loads(local_file.read_text())["current_team"] == "team-new"
        assert "current_project" not in json.loads(global_file.read_text())

    def test_a_lookup_that_fails_keeps_the_project_and_says_so(self, cli_runner, files):
        """PR #716 review 2: a transient error is not "another team"."""
        from cli.main import cli, client
        global_file, _ = files
        global_file.write_text(json.dumps({"current_team": "t0", "current_project": "proj-1"}))
        client.get_team = MagicMock(return_value={"id": "team-new", "name": "New Team"})
        client.get_project = MagicMock(side_effect=RuntimeError("Connection reset"))
        with patch('cli.main.resolve_team_id', return_value='team-new'):
            result = cli_runner.invoke(cli, ['team', 'use', 'NEW'])
        assert result.exit_code == 0, result.output
        assert json.loads(global_file.read_text())["current_project"] == "proj-1"
        assert "Could not check" in result.output
        assert "cleared" not in result.output

    def test_another_files_own_team_and_project_are_left_alone(self, cli_runner, files):
        """PR #716 review 1 and 4: global {t0, p0} is another directory's
        default; the repo's {t1, p1} switches and keeps p1."""
        from cli.main import cli, client
        global_file, local_file = files
        global_file.write_text(json.dumps({"current_team": "t0", "current_project": "p0"}))
        local_file.write_text(json.dumps({"current_team": "t1", "current_project": "p1"}))
        client.get_team = MagicMock(return_value={"id": "team-new", "name": "New Team"})
        client.get_project = MagicMock(side_effect=lambda pid: {"id": pid, "team_id": "team-new" if pid == "p1" else "t0"})
        with patch('cli.main.resolve_team_id', return_value='team-new'):
            result = cli_runner.invoke(cli, ['team', 'use', 'NEW'])
        assert result.exit_code == 0, result.output
        assert json.loads(global_file.read_text()) == {"current_team": "t0", "current_project": "p0"}
        assert json.loads(local_file.read_text()) == {"current_team": "team-new", "current_project": "p1"}
        assert "Kept the current project" in result.output
        assert "cleared" not in result.output
        assert [c.args for c in client.get_project.call_args_list] == [("p1",)]

    def test_a_project_left_in_a_file_with_its_own_team_is_named(self, cli_runner, files):
        from cli.main import cli, client
        global_file, local_file = files
        global_file.write_text(json.dumps({"current_team": "t0", "current_project": "p0"}))
        local_file.write_text(json.dumps({"current_team": "t1"}))
        client.get_team = MagicMock(return_value={"id": "team-new", "name": "New Team"})
        client.get_project = MagicMock(return_value={"id": "p0", "team_id": "t0"})
        with patch('cli.main.resolve_team_id', return_value='team-new'):
            result = cli_runner.invoke(cli, ['team', 'use', 'NEW'])
        assert result.exit_code == 0, result.output
        assert json.loads(global_file.read_text())["current_project"] == "p0"
        assert "is in another team" in result.output
        assert str(global_file) in "".join(result.output.split())

    def test_the_warning_names_the_file_the_project_is_left_in(self, cli_runner, files):
        """PR #716 re-review N1: the repo's p1 is cleared, the global p0
        is what is left; the warning names the global file."""
        from cli.main import cli, client
        global_file, local_file = files
        global_file.write_text(json.dumps({"current_team": "t0", "current_project": "p0"}))
        local_file.write_text(json.dumps({"current_team": "t1", "current_project": "p1"}))
        client.get_team = MagicMock(return_value={"id": "team-new", "name": "New Team"})
        client.get_project = MagicMock(side_effect=lambda pid: {"id": pid, "team_id": "t0" if pid == "p0" else "t1"})
        with patch('cli.main.resolve_team_id', return_value='team-new'):
            result = cli_runner.invoke(cli, ['team', 'use', 'NEW'])
        assert result.exit_code == 0, result.output
        flat = "".join(result.output.split())
        assert str(global_file) in flat
        assert str(local_file) not in flat.replace("Savedin" + str(local_file), "")

    def test_no_project_anywhere_makes_no_lookup(self, cli_runner, files):
        """PR #716 review 3: no GET /projects/None."""
        from cli.main import cli, client
        global_file, _ = files
        global_file.write_text(json.dumps({"current_team": "t0"}))
        client.get_team = MagicMock(return_value={"id": "team-new", "name": "New Team"})
        client.get_project = MagicMock()
        with patch('cli.main.resolve_team_id', return_value='team-new'):
            result = cli_runner.invoke(cli, ['team', 'use', 'NEW'])
        assert result.exit_code == 0, result.output
        client.get_project.assert_not_called()

    def test_a_kept_project_is_said(self, cli_runner, files):
        global_file, _ = files
        global_file.write_text(json.dumps({"current_team": "t", "current_project": "proj-1"}))
        result = self._use(cli_runner, project_team="team-new")
        assert "Kept the current project" in result.output

    def test_a_project_that_is_not_found_is_cleared(self, cli_runner, files):
        from cli.main import client
        global_file, _ = files
        global_file.write_text(json.dumps(
            {"current_team": "team-stale", "current_project": "proj-gone"}))
        client.get_project = MagicMock(side_effect=_api_error(Exception, "Not found", 404, "Project not found"))

        from cli.main import cli
        client.get_team = MagicMock(return_value={"id": "team-new", "name": "New Team"})
        with patch('cli.main.resolve_team_id', return_value='team-new'):
            result = cli_runner.invoke(cli, ['team', 'use', 'NEW'])

        assert result.exit_code == 0, result.output
        assert "current_project" not in json.loads(global_file.read_text())


class TestTeamShow:
    """Tests for team show command."""

    def test_team_show_displays_details(self, cli_runner, mock_team):
        """team show displays team panel."""
        from cli.main import cli, client

        client.get_team = MagicMock(return_value=mock_team)

        result = cli_runner.invoke(cli, ['team', 'show'])

        assert result.exit_code == 0
        assert 'Chaotic Team' in result.output
        assert 'CHT' in result.output

    def test_team_show_json(self, cli_runner, mock_team):
        """team show --json outputs JSON."""
        from cli.main import cli, client

        client.get_team = MagicMock(return_value=mock_team)

        result = cli_runner.invoke(cli, ['team', 'show', '--json'])

        assert result.exit_code == 0
        assert 'Chaotic Team' in result.output


class TestTeamUpdate:
    """team update: name, description and the fields the web app hides (CHT-2789)."""

    def test_hide_adds_to_what_is_hidden(self, cli_runner, mock_team):
        from cli.main import cli, client
        client.get_team = MagicMock(return_value={**mock_team, "hidden_fields": ["labels"]})
        client.update_team = MagicMock(return_value={**mock_team, "hidden_fields": ["due_date", "labels"]})

        result = cli_runner.invoke(cli, ['team', 'update', '--hide', 'due_date'])

        assert result.exit_code == 0, result.output
        # The server adds it to the list as it stands, so a change made
        # at the same time by another admin stays (CHT-2800).
        client.update_team.assert_called_once_with("test-team-123", hide_fields=["due_date"])
        assert "due_date, labels" in result.output

    def test_show_takes_away_and_nothing_hidden_says_so(self, cli_runner, mock_team):
        from cli.main import cli, client
        client.get_team = MagicMock(return_value={**mock_team, "hidden_fields": ["labels"]})
        client.update_team = MagicMock(return_value={**mock_team, "hidden_fields": []})

        result = cli_runner.invoke(cli, ['team', 'update', '--show', 'labels'])

        assert result.exit_code == 0, result.output
        client.update_team.assert_called_once_with("test-team-123", show_fields=["labels"])
        assert "nothing" in result.output

    def test_a_server_that_ignores_the_change_gets_the_whole_list(self, cli_runner, mock_team):
        """A server from before CHT-2800 knows hidden_fields but ignores
        hide_fields: the CLI notices and writes the whole list instead."""
        from cli.main import cli, client
        client.get_team = MagicMock(return_value={**mock_team, "hidden_fields": ["labels"]})
        client.update_team = MagicMock(side_effect=[
            {**mock_team, "name": "Y", "hidden_fields": ["labels"]},
            {**mock_team, "name": "Y", "hidden_fields": ["estimate", "labels"]},
        ])

        result = cli_runner.invoke(cli, ['team', 'update', '--name', 'Y', '--hide', 'estimate'])

        assert result.exit_code == 0, result.output
        assert client.update_team.call_args_list[0].kwargs == {"name": "Y", "hide_fields": ["estimate"]}
        assert client.update_team.call_args_list[1].kwargs == {"hidden_fields": ["estimate", "labels"]}
        assert "estimate, labels" in result.output

    def test_a_failed_fallback_says_the_rename_went_in(self, cli_runner, mock_team):
        from cli.main import cli, client
        client.get_team = MagicMock(return_value={**mock_team, "hidden_fields": []})
        client.update_team = MagicMock(side_effect=[
            {**mock_team, "name": "Y", "hidden_fields": []},
            RuntimeError("connection reset"),
        ])

        result = cli_runner.invoke(cli, ['team', 'update', '--name', 'Y', '--hide', 'estimate'])

        assert result.exit_code != 0
        assert "name was changed" in result.output and "connection reset" in result.output

    def test_hide_and_show_together_are_sent_together(self, cli_runner, mock_team):
        from cli.main import cli, client
        client.get_team = MagicMock(return_value={**mock_team, "hidden_fields": ["labels"]})
        client.update_team = MagicMock(return_value={**mock_team, "hidden_fields": ["estimate"]})

        result = cli_runner.invoke(cli, ['team', 'update', '--hide', 'estimate', '--hide', 'estimate',
                                         '--show', 'labels'])

        assert result.exit_code == 0, result.output
        client.update_team.assert_called_once_with("test-team-123", hide_fields=["estimate"],
                                                   show_fields=["labels"])

    def test_name_and_description_alone_do_not_read_the_list(self, cli_runner, mock_team):
        from cli.main import cli, client
        client.get_team = MagicMock()
        client.update_team = MagicMock(return_value={**mock_team, "name": "Renamed"})

        result = cli_runner.invoke(cli, ['team', 'update', '--name', 'Renamed', '--description', ''])

        assert result.exit_code == 0, result.output
        client.update_team.assert_called_once_with("test-team-123", name="Renamed", description=None)
        client.get_team.assert_not_called()

    def test_an_old_server_that_ignores_the_field_is_an_error(self, cli_runner, mock_team):
        from cli.main import cli, client
        client.get_team = MagicMock(return_value=mock_team)  # no hidden_fields: an old server
        client.update_team = MagicMock(return_value=mock_team)

        result = cli_runner.invoke(cli, ['team', 'update', '--hide', 'estimate'])

        assert result.exit_code != 0
        assert "too old" in result.output + str(result.exception)
        client.update_team.assert_not_called()

    def test_an_old_server_changes_nothing_at_all(self, cli_runner, mock_team):
        """The read before the write shows the server is too old: nothing is
        sent, not even the rename asked for with it (PR review)."""
        from cli.main import cli, client
        client.get_team = MagicMock(return_value=mock_team)
        client.update_team = MagicMock(return_value=mock_team)

        result = cli_runner.invoke(cli, ['team', 'update', '--name', 'Y', '--hide', 'estimate'])

        assert result.exit_code != 0
        assert "nothing was changed" in result.output + str(result.exception)
        client.update_team.assert_not_called()

    def test_nothing_to_change_and_both_hide_and_show_are_refused(self, cli_runner):
        from cli.main import cli, client
        client.update_team = MagicMock()
        assert cli_runner.invoke(cli, ['team', 'update']).exit_code == 2
        both = cli_runner.invoke(cli, ['team', 'update', '--hide', 'labels', '--show', 'labels'])
        assert both.exit_code == 2 and "labels" in both.output
        assert cli_runner.invoke(cli, ['team', 'update', '--hide', 'priority']).exit_code == 2
        client.update_team.assert_not_called()

    def test_json_gives_the_team(self, cli_runner, mock_team):
        from cli.main import cli, client
        client.get_team = MagicMock(return_value={**mock_team, "hidden_fields": []})
        client.update_team = MagicMock(return_value={**mock_team, "hidden_fields": ["templates"]})

        result = cli_runner.invoke(cli, ['team', 'update', '--hide', 'templates', '--json'])

        assert result.exit_code == 0, result.output
        assert json.loads(result.output)["hidden_fields"] == ["templates"]

    def test_show_lists_hidden_fields(self, cli_runner, mock_team):
        from cli.main import cli, client
        client.get_team = MagicMock(return_value={**mock_team, "hidden_fields": ["due_date", "estimate"]})
        result = cli_runner.invoke(cli, ['team', 'show'])
        assert result.exit_code == 0
        assert "Hidden in the web app: due_date, estimate" in result.output

    def test_show_says_nothing_is_hidden_and_old_servers_get_no_line(self, cli_runner, mock_team):
        from cli.main import cli, client
        client.get_team = MagicMock(return_value={**mock_team, "hidden_fields": []})
        assert "Hidden in the web app: nothing" in cli_runner.invoke(cli, ['team', 'show']).output
        client.get_team = MagicMock(return_value=mock_team)
        assert "Hidden" not in cli_runner.invoke(cli, ['team', 'show']).output


class TestTeamMembers:
    """Tests for team members command."""

    def test_team_members_shows_table(self, cli_runner):
        """team members displays members in a table."""
        from cli.main import cli, client

        client.get_team_members = MagicMock(return_value=[
            {"user_name": "Alice", "user_email": "alice@test.com", "role": "admin"},
            {"user_name": "Bob", "user_email": "bob@test.com", "role": "member"},
        ])

        result = cli_runner.invoke(cli, ['team', 'members'])

        assert result.exit_code == 0
        assert 'Alice' in result.output
        assert 'Bob' in result.output
        assert 'admin' in result.output

    def test_team_members_json(self, cli_runner):
        """team members --json outputs JSON."""
        from cli.main import cli, client

        client.get_team_members = MagicMock(return_value=[
            {"user_name": "Alice", "user_email": "alice@test.com", "role": "admin"},
        ])

        result = cli_runner.invoke(cli, ['team', 'members', '--json'])

        assert result.exit_code == 0
        assert 'Alice' in result.output


ACTIVITY = [
    {"id": "a2", "team_id": "t", "action": "role_changed", "actor_id": "u-admin", "actor_name": "Alice",
     "target_user_id": "u-bob", "target_user_name": "Bob", "invitation_id": None, "email": None,
     "role": "admin", "old_role": "member", "created_at": "2026-10-15T12:00:00Z"},
    {"id": "a1", "team_id": "t", "action": "member_removed", "actor_id": "u-admin", "actor_name": "Alice",
     "target_user_id": "u-gone", "target_user_name": None, "invitation_id": None, "email": None,
     "role": "member", "old_role": None, "created_at": "2026-10-15T11:00:00Z"},
    {"id": "a0", "team_id": "t", "action": "invitation_created", "actor_id": "u-admin", "actor_name": "Alice",
     "target_user_id": None, "target_user_name": None, "invitation_id": "inv-1", "email": "new@example.com",
     "role": "member", "old_role": None, "created_at": "2026-10-15T10:00:00Z"},
]


class TestTeamActivity:
    """team activity: the team's administrative log (CHT-1843)."""

    def test_shows_who_did_what_to_whom(self, cli_runner):
        from cli.main import cli, client

        client.get_team_activity = MagicMock(return_value=ACTIVITY)
        result = cli_runner.invoke(cli, ['team', 'activity'])
        assert result.exit_code == 0, result.output
        out = " ".join(result.output.split())
        for text in ("role", "->", "removed", "u-gone",
                     "new@example.com", "inv-1", "Alice", "Bob"):
            assert text in out, text
        assert client.get_team_activity.call_args.kwargs == {
            "skip": 0, "limit": 50, "action": None, "before": None,
        }
        assert "--before" not in out  # fewer rows than the limit: nothing older to page to

    def test_passes_the_filter_and_paging_and_points_to_the_next_page(self, cli_runner):
        from cli.main import cli, client

        client.get_team_activity = MagicMock(return_value=ACTIVITY[:2])
        result = cli_runner.invoke(cli, ['team', 'activity', '--action', 'member_removed',
                                         '--limit', '2', '--skip', '4'])
        assert result.exit_code == 0, result.output
        assert client.get_team_activity.call_args.kwargs == {
            "skip": 4, "limit": 2, "action": "member_removed", "before": None,
        }
        assert "--before a1" in result.output  # the last row's id (CHT-1861)

    def test_before_pages_from_a_row(self, cli_runner):
        from cli.main import cli, client

        client.get_team_activity = MagicMock(return_value=ACTIVITY[2:])
        result = cli_runner.invoke(cli, ['team', 'activity', '--before', 'a1', '--limit', '1'])
        assert result.exit_code == 0, result.output
        assert client.get_team_activity.call_args.kwargs["before"] == "a1"
        assert "--before a0" in result.output

    def test_the_hint_carries_the_filters(self, cli_runner):
        """PR #654 review M1: the next page is of the same list."""
        from cli.main import cli, client

        client.get_team_activity = MagicMock(return_value=ACTIVITY[:2])
        result = cli_runner.invoke(cli, ['team', 'activity', '--action', 'member_removed', '--limit', '2'])
        assert "chaotic team activity --action member_removed --limit 2 --before a1" in " ".join(
            result.output.split())

    @pytest.mark.parametrize("as_json", [False, True])
    def test_a_server_that_ignores_before_says_to_use_skip(self, cli_runner, as_json):
        """PR #654 review I1: an older server returns the newest entries
        again, the cursor among them; following the hint would loop."""
        from cli.main import cli, client

        client.get_team_activity = MagicMock(return_value=ACTIVITY[:2])
        args = ['team', 'activity', '--limit', '2', '--before', 'a1'] + (['--json'] if as_json else [])
        result = cli_runner.invoke(cli, args)
        assert result.exit_code == 1
        out = " ".join(result.output.split())
        assert "predates --before" in out
        assert "chaotic team activity --limit 2 --skip 2" in out
        assert "There may be older entries" not in out
        if as_json:
            assert "predates --before" in json.loads(result.output)["error"]

    def test_rejects_an_unknown_action(self, cli_runner):
        from cli.main import cli, client

        client.get_team_activity = MagicMock(return_value=[])
        result = cli_runner.invoke(cli, ['team', 'activity', '--action', 'MEMBER_REMOVED'])
        assert result.exit_code == 2
        client.get_team_activity.assert_not_called()

    def test_empty(self, cli_runner):
        from cli.main import cli, client

        client.get_team_activity = MagicMock(return_value=[])
        result = cli_runner.invoke(cli, ['team', 'activity'])
        assert result.exit_code == 0 and "No team activity recorded" in result.output

    def test_json_is_the_rows(self, cli_runner):
        from cli.main import cli, client

        client.get_team_activity = MagicMock(return_value=ACTIVITY)
        result = cli_runner.invoke(cli, ['team', 'activity', '--json'])
        assert result.exit_code == 0
        assert json.loads(result.output) == ACTIVITY


class TestTeamInvite:
    """Tests for team invite command."""

    def test_team_invite_sends_invitation(self, cli_runner):
        """team invite sends an invitation."""
        from cli.main import cli, client

        client.invite_member = MagicMock()

        result = cli_runner.invoke(cli, ['team', 'invite', 'bob@test.com'])

        assert result.exit_code == 0
        assert 'Invitation created for' in result.output
        assert 'bob@test.com' in result.output

    def test_team_invite_admin_role(self, cli_runner):
        """team invite --role admin sets admin role."""
        from cli.main import cli, client

        client.invite_member = MagicMock()

        result = cli_runner.invoke(cli, ['team', 'invite', 'admin@test.com', '--role', 'admin'])

        assert result.exit_code == 0
        client.invite_member.assert_called_once()
        call_args = client.invite_member.call_args[0]
        assert call_args[2] == 'admin'


    def test_team_invite_without_smtp_prints_link_once(self, cli_runner):
        """CHT-1794: when the server cannot email the invitation, the create
        answer carries the accept link, and invite prints it whole."""
        from cli.main import cli, client

        url = "https://chaotic.example.com/invite/" + "t" * 120
        client.invite_member = MagicMock(return_value={"id": "inv-1", "email": "bob@test.com", "accept_url": url})

        result = cli_runner.invoke(cli, ['team', 'invite', 'bob@test.com'])

        assert result.exit_code == 0
        assert 'Invitation created for bob@test.com' in result.output
        assert 'Invitation sent' not in result.output
        assert 'send this link to them yourself' in result.output
        # One unbroken line, though longer than the console is wide.
        assert url in result.output.splitlines()

    def test_team_invite_with_smtp_prints_link_and_says_queued(self, cli_runner):
        """CHT-1824: with email configured the link comes too, and the
        output says the email was queued, not that it was delivered."""
        from cli.main import cli, client

        url = "https://chaotic.example.com/invite/" + "t" * 64
        client.invite_member = MagicMock(return_value={
            "id": "inv-1", "email": "bob@test.com", "accept_url": url, "email_queued": True})

        result = cli_runner.invoke(cli, ['team', 'invite', 'bob@test.com'])

        assert result.exit_code == 0
        assert 'Invitation created for bob@test.com' in result.output
        assert 'Invitation sent' not in result.output
        assert 'email was queued' in result.output
        assert "isn't confirmed" in result.output
        assert 'does not send email' not in result.output
        assert url in result.output.splitlines()

    def test_team_invite_old_server_with_smtp_does_not_claim_delivery(self, cli_runner):
        """A server before CHT-1824 sends no link when it has SMTP."""
        from cli.main import cli, client

        client.invite_member = MagicMock(return_value={"id": "inv-1", "email": "bob@test.com", "accept_url": None})

        result = cli_runner.invoke(cli, ['team', 'invite', 'bob@test.com'])

        assert result.exit_code == 0
        assert 'Invitation created for bob@test.com' in result.output
        assert 'Invitation sent' not in result.output
        assert "isn't confirmed" in " ".join(result.output.split())
        assert '/invite/' not in result.output

    def test_team_invite_pending_409_names_the_cancel_command(self, cli_runner):
        """CHT-1824: the refusal for a live invitation says how to send a new one."""
        from cli.main import cli, client, APIError

        detail = {"error_code": "invitation_pending", "message": "A pending invitation exists.",
                  "invitation_id": "inv-9"}
        client.invite_member = MagicMock(side_effect=_api_error(APIError, "A pending invitation exists.", 409, detail))

        result = cli_runner.invoke(cli, ['team', 'invite', 'bob@test.com'])

        assert result.exit_code == 1
        assert 'A pending invitation exists.' in result.output
        assert 'chaotic team cancel-invite inv-9' in " ".join(result.output.split())

    def test_team_invite_old_server_wording_does_not_claim_an_email(self, cli_runner):
        """Review of #438: a server older than CHT-1794 without SMTP also
        sends no link, so the message must not say an email was queued."""
        from cli.main import cli, client

        client.invite_member = MagicMock(return_value={"id": "inv-1", "email": "bob@test.com"})

        result = cli_runner.invoke(cli, ['team', 'invite', 'bob@test.com'])

        assert result.exit_code == 0
        assert 'queued' not in result.output
        assert 'If this server sends email' in " ".join(result.output.split())

    def test_team_invite_pending_409_json_is_structured(self, cli_runner):
        """CHT-1824: under --json the refusal keeps its code and the id."""
        import json
        from cli.main import cli, client, APIError

        detail = {"error_code": "invitation_pending", "message": "A pending invitation exists.",
                  "invitation_id": "inv-9"}
        client.invite_member = MagicMock(side_effect=_api_error(APIError, "A pending invitation exists.", 409, detail))

        result = cli_runner.invoke(cli, ['team', 'invite', 'bob@test.com', '--json'])

        assert result.exit_code == 1
        out = json.loads(result.output)
        assert out["error_code"] == "invitation_pending"
        assert out["invitation_id"] == "inv-9"
        assert "cancel-invite inv-9" in out["hint"]
        assert out["error"] == "A pending invitation exists."

    def test_team_invite_json_prints_the_invitation_with_the_display_link(self, cli_runner, monkeypatch):
        import json
        import cli.main as main_mod
        from cli.main import cli, client

        token = "t" * 64
        client.invite_member = MagicMock(return_value={
            "id": "inv-1", "email": "bob@test.com", "email_queued": True,
            "accept_url": f"http://localhost:24267/invite/{token}"})
        monkeypatch.setattr(main_mod, "get_web_url", lambda: "https://chaotic.example.com")

        result = cli_runner.invoke(cli, ['team', 'invite', 'bob@test.com', '--json'])

        assert result.exit_code == 0
        out = json.loads(result.output)
        assert out["accept_url"] == f"https://chaotic.example.com/invite/{token}"
        assert out["email_queued"] is True

    def test_team_invite_pending_409_from_an_old_server(self, cli_runner):
        from cli.main import cli, client, APIError

        msg = "A pending invitation for this email already exists; revoke it to send a new one"
        client.invite_member = MagicMock(side_effect=_api_error(APIError, msg, 409, msg))

        result = cli_runner.invoke(cli, ['team', 'invite', 'bob@test.com'])

        assert result.exit_code == 1
        assert 'chaotic team invitations' in " ".join(result.output.split())

    def test_team_invite_other_errors_are_unchanged(self, cli_runner):
        from cli.main import cli, client, APIError

        client.invite_member = MagicMock(side_effect=_api_error(APIError, "User is already a team member", 400,
                                                              "User is already a team member"))

        result = cli_runner.invoke(cli, ['team', 'invite', 'bob@test.com'])

        assert result.exit_code == 1
        assert 'cancel-invite' not in result.output

    def test_team_invite_rebuilds_a_loopback_link_on_the_profile_server(self, cli_runner, monkeypatch):
        """CHT-1822: a server that never set APP_BASE_URL builds the link on
        http://localhost:24267; print it on the server this profile reaches."""
        import cli.main as main_mod
        from cli.main import cli, client

        token = "t" * 64
        client.invite_member = MagicMock(return_value={
            "id": "inv-1", "email": "bob@test.com", "accept_url": f"http://localhost:24267/invite/{token}"})
        monkeypatch.setattr(main_mod, "get_web_url", lambda: "https://chaotic.example.com")

        result = cli_runner.invoke(cli, ['team', 'invite', 'bob@test.com'])

        assert result.exit_code == 0
        assert f"https://chaotic.example.com/invite/{token}" in result.output.splitlines()
        assert "localhost" not in result.output

    def test_team_invite_keeps_a_loopback_link_for_a_loopback_profile(self, cli_runner, monkeypatch):
        import cli.main as main_mod
        from cli.main import cli, client

        url = "http://localhost:24267/invite/" + "t" * 64
        client.invite_member = MagicMock(return_value={"id": "inv-1", "email": "bob@test.com", "accept_url": url})
        monkeypatch.setattr(main_mod, "get_web_url", lambda: "http://127.0.0.1:24267")

        result = cli_runner.invoke(cli, ['team', 'invite', 'bob@test.com'])

        assert result.exit_code == 0
        assert url in result.output.splitlines()


class TestTeamInvitationCode:
    """CHT-1828: an admin gets a code for a stuck invitee."""

    ISSUED = {
        "code": "123456",
        "expires_at": "2026-10-15T17:00:00Z",
        "invitation_created_at": "2026-10-15T14:00:00Z",
        "account": {"name": "Bob", "email": "bob@test.com",
                    "created_at": "2026-10-15T16:00:00Z", "member_of_any_team": False},
        "instructions": "Send this code only through a channel you already trust ...",
    }

    def test_leads_with_the_channel_rule_then_the_account_then_the_code(self, cli_runner):
        from cli.main import cli, client

        client.issue_invitation_verification_code = MagicMock(return_value=dict(self.ISSUED))

        result = cli_runner.invoke(cli, ['team', 'invitation-code', 'inv-1'])

        assert result.exit_code == 0, result.output
        assert client.issue_invitation_verification_code.call_args.args[1] == 'inv-1'
        flat = " ".join(result.output.split())
        assert flat.startswith('Send this code only through a channel you already trust for the invitee, '
                               'never to whoever asked you for it.')
        assert 'Bob' in flat and 'bob@test.com' in flat
        assert '2 h after the invitation was created' in flat
        assert 'Already in a team: no' in flat
        assert 'A signup shortly after you sent the link fits both the invitee and someone who saw the link' in flat
        assert 'One that predates the invitation was not made from the link' in flat
        assert flat.index('confirm with the invitee directly') < flat.index('123456')
        assert 'accept-invite <link> --code <code>' in flat

    def test_a_signup_before_the_invitation_says_so(self, cli_runner):
        from cli.main import cli, client

        issued = dict(self.ISSUED)
        issued["account"] = {**issued["account"], "created_at": "2026-10-10T14:00:00Z",
                             "member_of_any_team": True}
        client.issue_invitation_verification_code = MagicMock(return_value=issued)

        result = cli_runner.invoke(cli, ['team', 'invitation-code', 'inv-1'])

        flat = " ".join(result.output.split())
        assert '5 days before the invitation was created' in flat
        assert 'Already in a team: yes' in flat

    def test_json(self, cli_runner):
        from cli.main import cli, client

        client.issue_invitation_verification_code = MagicMock(return_value=dict(self.ISSUED))

        result = cli_runner.invoke(cli, ['team', 'invitation-code', 'inv-1', '--json'])

        assert result.exit_code == 0
        assert json.loads(result.output) == self.ISSUED

    def test_a_refusal_is_reported(self, cli_runner):
        from cli.main import cli, client, APIError

        msg = "No unverified account with the invited address has asked for a verification code."
        client.issue_invitation_verification_code = MagicMock(
            side_effect=_api_error(APIError, msg, 409, {"error_code": "no_verification_requested", "message": msg}))

        result = cli_runner.invoke(cli, ['team', 'invitation-code', 'inv-1'])

        assert result.exit_code == 1
        assert "has asked for a verification code" in " ".join(result.output.split())


class TestSignedUpRelative:
    def test_after_and_before(self):
        from cli.commands.team import signed_up_relative
        assert signed_up_relative("2026-10-15T14:05:00Z", "2026-10-15T14:00:00Z") == \
            "5 min after the invitation was created"
        assert signed_up_relative("2026-10-14T14:00:00Z", "2026-10-15T14:00:00Z") == \
            "24 h before the invitation was created"

    def test_unparseable(self):
        from cli.commands.team import signed_up_relative
        assert signed_up_relative("garbage", None) == "invitation time unknown"


class TestTeamAcceptInviteCode:
    def test_passes_the_code(self, cli_runner):
        from cli.main import cli, client

        client.accept_invitation = MagicMock(return_value={"team_id": "t"})

        result = cli_runner.invoke(cli, ['team', 'accept-invite', 't' * 43, '--code', '123456'])

        assert result.exit_code == 0, result.output
        client.accept_invitation.assert_called_once_with('t' * 43, '123456')

    def test_the_unverified_hint_mentions_the_admin_code(self, cli_runner):
        from cli.main import cli, client, APIError

        detail = {"error_code": "email_unverified", "message": "Verify your email address"}
        client.accept_invitation = MagicMock(side_effect=_api_error(APIError, "Verify", 403, detail))

        result = cli_runner.invoke(cli, ['team', 'accept-invite', 't' * 43])

        assert result.exit_code == 1
        assert '--code' in " ".join(result.output.split())


class TestInviteLinkForDisplay:
    """CHT-1822: only a loopback link on a non-loopback profile is rebuilt,
    and only the path is taken from the server's link."""

    TOK = "tok_" + "a" * 40

    @pytest.mark.parametrize("accept_url,web_url,expected", [
        ("http://localhost:24267/invite/{t}", "https://chaotic.example.com", "https://chaotic.example.com/invite/{t}"),
        ("http://127.0.0.1:24267/invite/{t}", "http://10.0.0.5:24267", "http://10.0.0.5:24267/invite/{t}"),
        ("http://[::1]:24267/invite/{t}", "https://h.example:8443", "https://h.example:8443/invite/{t}"),
        # The profile URL's own credentials and path are not carried over.
        ("http://localhost:24267/invite/{t}", "https://u:p@h.example/sub", "https://h.example/invite/{t}"),
        # Nothing but the path from the server's link.
        ("http://u:p@localhost:24267/invite/{t}?next=https://evil.example#x", "https://h.example",
         "https://h.example/invite/{t}"),
        # Left alone: a real APP_BASE_URL, a loopback profile, unusable profile URLs.
        ("https://chaotic.example.com/invite/{t}", "https://other.example", "https://chaotic.example.com/invite/{t}"),
        ("http://localhost:24267/invite/{t}", "http://localhost:24267", "http://localhost:24267/invite/{t}"),
        ("http://localhost:24267/invite/{t}", "http://app.localhost:8000", "http://localhost:24267/invite/{t}"),
        ("http://localhost:24267/invite/{t}", "", "http://localhost:24267/invite/{t}"),
        ("http://localhost:24267/invite/{t}", None, "http://localhost:24267/invite/{t}"),
        ("http://localhost:24267/invite/{t}", "ftp://h.example", "http://localhost:24267/invite/{t}"),
        ("http://localhost:24267/invite/{t}", "http://[x", "http://localhost:24267/invite/{t}"),
        ("http://[x/invite/{t}", "https://h.example", "http://[x/invite/{t}"),
    ])
    def test_cases(self, accept_url, web_url, expected):
        from cli.commands.team import invite_link_for_display
        assert invite_link_for_display(accept_url.format(t=self.TOK), web_url) == expected.format(t=self.TOK)

    @pytest.mark.parametrize("host", ["0.0.0.0", "[::]", "127.1", "[::ffff:127.0.0.1]"])
    def test_other_local_only_link_hosts_are_rewritten(self, host):
        from cli.commands.team import invite_link_for_display
        url = f"http://{host}:24267/invite/{self.TOK}"
        assert invite_link_for_display(url, "https://h.example") == f"https://h.example/invite/{self.TOK}"

    @pytest.mark.parametrize("web_url", ["http://0.0.0.0:24267/api", "http://[::ffff:127.0.0.1]:24267", "http://127.1"])
    def test_a_local_only_profile_keeps_the_link(self, web_url):
        from cli.commands.team import invite_link_for_display
        url = f"http://localhost:24267/invite/{self.TOK}"
        assert invite_link_for_display(url, web_url) == url

    @pytest.mark.parametrize("web_url,origin", [
        ("https://H.Example:8443/api", "https://h.example:8443"),
        ("http://[2001:DB8::1]:24267/api", "http://[2001:db8::1]:24267"),
        ("http://[2001:db8::1]/api", "http://[2001:db8::1]"),
    ])
    def test_the_origin_is_rebuilt_from_parsed_parts(self, web_url, origin):
        from cli.commands.team import invite_link_for_display
        url = f"http://localhost:24267/invite/{self.TOK}"
        assert invite_link_for_display(url, web_url) == f"{origin}/invite/{self.TOK}"

    @pytest.mark.parametrize("web_url", ["http://host:abc/api", "http://host:99999/api"])
    def test_a_profile_url_with_a_bad_port_leaves_the_link_alone(self, web_url):
        from cli.commands.team import invite_link_for_display
        url = f"http://localhost:24267/invite/{self.TOK}"
        assert invite_link_for_display(url, web_url) == url


_REPO = Path(__file__).resolve().parents[2]
_LOCAL_HOSTS = json.loads((_REPO / "testdata" / "local-hosts.json").read_text())


class TestIsLocalHost:
    """CHT-1822: the same table the backend twin and the web client's
    isLocalHost are tested against."""

    @pytest.mark.parametrize("host", _LOCAL_HOSTS["local"])
    def test_local(self, host):
        from cli.local_host import is_local_host
        assert is_local_host(host) is True

    @pytest.mark.parametrize("host", _LOCAL_HOSTS["not_local"] + [None])
    def test_not_local(self, host):
        from cli.local_host import is_local_host
        assert is_local_host(host) is False

    def test_identical_to_the_backend_twin(self):
        import cli.local_host as twin
        assert Path(twin.__file__).read_text() == (_REPO / "backend" / "app" / "utils" / "local_host.py").read_text()


class TestTeamAcceptInvite:
    """Tests for team accept-invite command."""

    def test_accept_invite_succeeds(self, cli_runner):
        """team accept-invite with valid token succeeds."""
        from cli.main import cli, client

        client.accept_invitation = MagicMock(return_value={})

        result = cli_runner.invoke(cli, ['team', 'accept-invite', 'inv-token-123456789'])

        assert result.exit_code == 0
        assert 'Joined team' in result.output
        client.accept_invitation.assert_called_once_with('inv-token-123456789')

    @pytest.mark.parametrize("token", [
        "-tnvAbcdefghijklmnopqrstuvwxyz0123456789_-Q",  # short-option shape
        "--codeAbcdefghijklmnopqrstuvwxyz0123456789_",  # long-option shape
        "--jsonAbcdefghijklmnopqrstuvwxyz0123456789_",
    ])
    def test_accept_invite_token_starting_with_dash(self, cli_runner, token):
        """CHT-2173: a bare token starting with "-" is the argument, not an option."""
        from cli.main import cli, client

        client.accept_invitation = MagicMock(return_value={})

        result = cli_runner.invoke(cli, ['team', 'accept-invite', token])

        assert result.exit_code == 0, result.output
        client.accept_invitation.assert_called_once_with(token)

    def test_accept_invite_dash_token_with_code(self, cli_runner):
        """CHT-2173: --code still parses beside a dash-led token, either order."""
        from cli.main import cli, client

        token = "-tnvAbc_" + "t" * 35
        for args in ([token, '--code', '123456'], ['--code', '123456', token]):
            client.accept_invitation = MagicMock(return_value={})
            result = cli_runner.invoke(cli, ['team', 'accept-invite', *args])
            assert result.exit_code == 0, result.output
            client.accept_invitation.assert_called_once_with(token, '123456')

    def test_accept_invite_dash_token_with_json(self, cli_runner):
        """CHT-2173: --json still works as a flag beside a dash-led token."""
        from cli.main import cli, client

        token = "-tnvAbc_" + "t" * 35
        client.accept_invitation = MagicMock(return_value={"team_id": "x"})
        result = cli_runner.invoke(cli, ['team', 'accept-invite', token, '--json'])
        assert result.exit_code == 0, result.output
        assert '"team_id"' in result.output

    @pytest.mark.parametrize("typo", [
        ["--jsn"], ["--cod", "123456"], ["-j"],
        ["--json-output-please-and-thank-you-kindly"],  # long, but option-shaped
    ])
    def test_accept_invite_mistyped_option_never_echoes_the_token(self, cli_runner, typo):
        """A mistyped option before or after a token is still "No such
        option", and the token (a credential) is never printed."""
        from cli.main import cli, client

        token = "-tnvSECRET" + "q" * 33
        for args in ([*typo, token], [token, *typo]):
            client.accept_invitation = MagicMock()
            result = cli_runner.invoke(cli, ['team', 'accept-invite', *args])
            assert result.exit_code == 2, result.output
            assert 'No such option' in result.output
            assert 'SECRET' not in result.output
            client.accept_invitation.assert_not_called()

    @pytest.mark.parametrize("args,shown", [
        (["{S}", "123456"], "Got unexpected extra argument (123456)"),  # code without --code
        (["{L}", "123456"], "Got unexpected extra argument (123456)"),
        (["{S}", "{S}"], "Got unexpected extra argument (<token>)"),
        (["{P}", "{P}"], "Got unexpected extra argument (<token>)"),  # plain token, too
        (["{S}", "--code"], "Option '--code' requires an argument"),
        (["{L}", "--code"], "Option '--code' requires an argument"),
        # PR #707 re-review: a token inside something else is hidden too.
        (["https://h.example/invite/{P}", "https://h.example/invite/{P}"],
         "Got unexpected extra argument (https://h.example/invite/<token>)"),
        (["{L}."], "No such option '<token>.'"),
        (["{L}>"], "No such option '<token>>'"),
        (["{P}.", "{P}."], "Got unexpected extra argument (<token>.)"),
    ])
    def test_accept_invite_usage_errors_never_print_the_token(self, cli_runner, args, shown):
        """PR #707 review: an extra argument, a token pasted twice or a
        --code with no value is Click's usual error, with the token
        shown as <token> (CHT-2173)."""
        from cli.main import cli, client

        toks = {"S": "-SECRETs" + "a" * 35, "L": "--SECRETl" + "b" * 34, "P": "SECRETp" + "c" * 36}
        client.accept_invitation = MagicMock()
        result = cli_runner.invoke(cli, ['team', 'accept-invite', *[a.format(**toks) for a in args]])
        assert result.exit_code == 2, result.output
        assert shown in result.output
        assert 'SECRET' not in result.output
        client.accept_invitation.assert_not_called()

    @pytest.mark.parametrize("args", [
        ["--code=123456", "{S}"],
        ["{S}", "--code=123456"],
    ])
    def test_accept_invite_code_equals_form(self, cli_runner, args):
        from cli.main import cli, client

        token = "-tnvAbc_" + "t" * 35
        client.accept_invitation = MagicMock(return_value={})
        result = cli_runner.invoke(cli, ['team', 'accept-invite', *[a.format(S=token) for a in args]])
        assert result.exit_code == 0, result.output
        client.accept_invitation.assert_called_once_with(token, '123456')

    def test_accept_invite_group_json_before_subcommand(self, cli_runner):
        from cli.main import cli, client

        token = "-tnvAbc_" + "t" * 35
        client.accept_invitation = MagicMock(return_value={"team_id": "x"})
        result = cli_runner.invoke(cli, ['--json', 'team', 'accept-invite', token])
        assert result.exit_code == 0, result.output
        assert '"team_id"' in result.output
        client.accept_invitation.assert_called_once_with(token)

    def test_accept_invite_short_dash_token(self, cli_runner):
        """A dash-led token shorter than the server's 43 characters but
        within INVITE_TOKEN_RE is taken too (PR #707 review M3)."""
        from cli.main import cli, client

        token = "--Abc_SECRET123456"
        client.accept_invitation = MagicMock(return_value={})
        result = cli_runner.invoke(cli, ['team', 'accept-invite', token])
        assert result.exit_code == 0, result.output
        client.accept_invitation.assert_called_once_with(token)

    def test_accept_invite_long_typo_is_shown_not_hidden(self, cli_runner):
        """An option-shaped typo is the user's own text: it is shown, while
        the token beside it is not (PR #707 re-review)."""
        from cli.main import cli, client

        client.accept_invitation = MagicMock()
        result = cli_runner.invoke(cli, [
            'team', 'accept-invite', '--json-output-please-and-thank-you-kindly', '-SECRETs' + 'a' * 35,
        ])
        assert result.exit_code == 2, result.output
        assert "No such option '--json-output-please-and-thank-you-kindly'" in result.output
        assert 'SECRET' not in result.output

    def test_accept_invite_double_dash_still_works(self, cli_runner):
        """The old workaround, `accept-invite -- <token>`, keeps working."""
        from cli.main import cli, client

        token = "-tnvAbc_" + "t" * 35
        client.accept_invitation = MagicMock(return_value={})
        result = cli_runner.invoke(cli, ['team', 'accept-invite', '--json', '--', token])
        assert result.exit_code == 0, result.output
        client.accept_invitation.assert_called_once_with(token)

    def test_accept_invite_unverified_email_hints_verify_email(self, cli_runner):
        """CHT-1790: the server's email_unverified refusal becomes a hint."""
        from cli.main import cli, client
        from cli.main import APIError

        client.accept_invitation = MagicMock(side_effect=_api_error(
            APIError, "Verify your email address before accepting an invitation", 403,
            {"error_code": "email_unverified", "message": "Verify your email address"},
        ))

        result = cli_runner.invoke(cli, ['team', 'accept-invite', 'inv-token-123456789'])

        assert result.exit_code == 1
        assert 'chaotic auth verify-email' in result.output
        assert 'Joined team' not in result.output

    def test_accept_invite_other_errors_are_unchanged(self, cli_runner):
        from cli.main import cli, client
        from cli.main import APIError

        client.accept_invitation = MagicMock(side_effect=_api_error(
            APIError, "Invitation is for a different email", 403,
            "Invitation is for a different email",
        ))

        result = cli_runner.invoke(cli, ['team', 'accept-invite', 'inv-token-123456789'])

        assert result.exit_code == 1
        assert 'Invitation is for a different email' in result.output
        assert 'verify-email' not in result.output

    def test_accept_invite_unverified_email_json(self, cli_runner):
        import json
        from cli.main import cli, client
        from cli.main import APIError

        client.accept_invitation = MagicMock(side_effect=_api_error(
            APIError, "Verify your email address", 403,
            {"error_code": "email_unverified", "message": "Verify your email address"},
        ))

        result = cli_runner.invoke(cli, ['team', 'accept-invite', 'inv-token-123456789', '--json'])

        assert result.exit_code == 1
        body = json.loads(result.stdout)
        assert body["error_code"] == "email_unverified"
        assert "chaotic auth verify-email" in body["hint"]

    def test_accept_invite_json_prints_the_membership(self, cli_runner):
        import json
        from cli.main import cli, client

        client.accept_invitation = MagicMock(return_value={"team_id": "t-1", "role": "member"})

        result = cli_runner.invoke(cli, ['team', 'accept-invite', 'inv-token-123456789', '--json'])

        assert result.exit_code == 0, result.output
        assert json.loads(result.stdout) == {"team_id": "t-1", "role": "member"}


class TestTeamAcceptInviteLink:
    """CHT-1823: accept-invite takes the whole /invite/<token> link."""

    TOKEN = "Zk3-q_9xTOKENsecret"

    @pytest.fixture
    def web_url(self, monkeypatch):
        import cli.main as main_mod

        def set_url(url):
            monkeypatch.setattr(main_mod, "get_web_url", lambda: url)
        set_url("https://chaotic.example.com")
        return set_url

    def _accept(self, cli_runner, arg, *extra):
        from cli.main import cli, client
        client.accept_invitation = MagicMock(return_value={"team_id": "t-1"})
        result = cli_runner.invoke(cli, ['team', 'accept-invite', arg, *extra])
        return result, client.accept_invitation

    @pytest.mark.parametrize("arg", [
        "https://chaotic.example.com/invite/{t}",
        "https://chaotic.example.com/invite/{t}/",
        "https://chaotic.example.com/invite/{t}?utm=x#frag",
        "  https://CHAOTIC.example.com./invite/{t}\n",
        "https://chaotic.example.com:8443/invite/{t}",
        "https://chaotic.example.com/sub/path/invite/{t}",
        "chaotic.example.com/invite/{t}",
        "/invite/{t}",
        "{t}",
        "  {t}  ",
    ])
    def test_takes_the_token_and_does_not_warn(self, cli_runner, web_url, arg):
        result, accept = self._accept(cli_runner, arg.format(t=self.TOKEN))
        assert result.exit_code == 0, result.output
        accept.assert_called_once_with(self.TOKEN)
        assert "Warning" not in result.output
        assert "Joined team" in result.output

    def test_warns_when_the_link_names_another_host(self, cli_runner, web_url):
        result, accept = self._accept(cli_runner, f"https://other.example.org/invite/{self.TOKEN}")
        assert result.exit_code == 0, result.output
        accept.assert_called_once_with(self.TOKEN)
        assert "Warning" in result.stderr
        assert "other.example.org" in result.stderr
        assert "chaotic.example.com" in result.stderr
        assert self.TOKEN not in result.stderr

    def test_warning_keeps_json_stdout_clean(self, cli_runner, web_url):
        import json
        result, _ = self._accept(cli_runner, f"https://other.example.org/invite/{self.TOKEN}", "--json")
        assert result.exit_code == 0, result.output
        assert json.loads(result.stdout) == {"team_id": "t-1"}
        assert "Warning" in result.stderr

    @pytest.mark.parametrize("server,link", [
        ("https://xn--bcher-kva.de", "https://bücher.de/invite/{t}"),
        ("https://bücher.de", "https://xn--bcher-kva.de/invite/{t}"),
        ("https://BÜCHER.de.", "https://XN--BCHER-KVA.DE/invite/{t}"),
    ])
    def test_an_idn_host_and_its_punycode_form_do_not_warn(self, cli_runner, web_url, server, link):
        """CHT-1826: the same host, written in Unicode or in punycode."""
        web_url(server)
        result, accept = self._accept(cli_runner, link.format(t=self.TOKEN))
        assert result.exit_code == 0, result.output
        accept.assert_called_once_with(self.TOKEN)
        assert "Warning" not in result.output

    def test_another_idn_host_still_warns(self, cli_runner, web_url):
        web_url("https://xn--bcher-kva.de")
        result, _ = self._accept(cli_runner, f"https://bucher.de/invite/{self.TOKEN}")
        assert result.exit_code == 0, result.output
        assert "Warning" in result.stderr

    def test_local_link_on_a_local_server_does_not_warn(self, cli_runner, web_url):
        web_url("http://127.0.0.1:24267")
        result, accept = self._accept(cli_runner, f"http://localhost:24267/invite/{self.TOKEN}")
        assert result.exit_code == 0, result.output
        accept.assert_called_once_with(self.TOKEN)
        assert "Warning" not in result.output

    def test_local_link_on_a_remote_server_warns(self, cli_runner, web_url):
        result, _ = self._accept(cli_runner, f"http://localhost:24267/invite/{self.TOKEN}")
        assert result.exit_code == 0, result.output
        assert "Warning" in result.stderr
        assert "APP_BASE_URL" in result.stderr
        assert "--profile" not in result.stderr
        assert self.TOKEN not in result.stderr

    def test_warning_drops_control_characters_from_the_host(self, cli_runner, web_url):
        result, accept = self._accept(cli_runner, f"https://ev\x1bil.example/invite/{self.TOKEN}")
        assert result.exit_code == 0, result.output
        accept.assert_called_once_with(self.TOKEN)
        assert "evil.example" in result.stderr
        assert "\x1b" not in result.stderr.replace("\x1b[33m", "").replace("\x1b[0m", "")

    @pytest.mark.parametrize("arg", ["", "   "])
    def test_an_empty_argument_is_a_usage_error(self, cli_runner, web_url, arg):
        result, accept = self._accept(cli_runner, arg)
        assert result.exit_code == 2
        accept.assert_not_called()
        assert "not an invitation link or token" in result.output

    @pytest.mark.parametrize("arg", [
        "https://chaotic.example.com/invite/",
        "https://chaotic.example.com/",
        "https://chaotic.example.com/issue/{t}",
        "{t}/extra",
        "https://[::1/invite/{t}",
        # CHT-1823 review: anything outside [A-Za-z0-9_-]{16,128} is refused.
        "https://chaotic.example.com/invite/..",
        "https://chaotic.example.com/invite/.",
        "https://chaotic.example.com/invite/{t}.",
        "<https://chaotic.example.com/invite/{t}>",
        "(https://chaotic.example.com/invite/{t})",
        "https://chaotic.example.com/invite/{t}\u200b",
        "https://chaotic.example.com/invite/{t} extra",
        "https://chaotic.example.com/invite/{t}%0A",
        "https://chaotic.example.com/invite/short",
        "https://chaotic.example.com/invite/" + "a" * 129,
        "{t}#x",
        "{t}?x",
        "{t}.",
        "{t}\u200b",
        "{t}\x07",
        "<{t}>",
        "short",
        "a" * 129,
    ])
    def test_a_link_without_a_token_fails_without_echoing_it(self, cli_runner, web_url, arg):
        result, accept = self._accept(cli_runner, arg.format(t=self.TOKEN))
        assert result.exit_code == 2
        accept.assert_not_called()
        assert "not an invitation link or token" in result.output
        assert self.TOKEN not in result.output

    def test_help_mentions_the_link(self, cli_runner):
        from cli.main import cli
        result = cli_runner.invoke(cli, ['team', 'accept-invite', '--help'])
        assert result.exit_code == 0
        assert "/invite/<token>" in result.output
        assert "LINK_OR_TOKEN" in result.output


class TestInviteTokenFromArg:
    def test_bare_token_has_no_host(self):
        from cli.commands.team import invite_token_from_arg
        token = "a" * 16
        assert invite_token_from_arg(f" {token}\n") == (token, None)

    def test_length_bounds(self):
        from cli.commands.team import invite_token_from_arg
        assert invite_token_from_arg("A-_9" * 32)[0] == "A-_9" * 32
        with pytest.raises(click.UsageError):
            invite_token_from_arg("a" * 15)

    def test_link_host(self):
        from cli.commands.team import invite_token_from_arg
        token = "x" * 43
        assert invite_token_from_arg(f"https://h.example/invite/{token}") == (token, "h.example")

    @pytest.mark.parametrize("link_host,web_url,expected", [
        (None, "https://a.example", None),
        ("a.example", "https://A.example.", None),
        ("a.example", "http://a.example:24267", None),
        ("b.example", "https://a.example", "a.example"),
        ("127.0.0.1", "http://localhost:24267", None),
        ("localhost", "https://a.example", "a.example"),
        ("a.example", "", None),
        ("a.example", "https://[bad", None),
        # CHT-1826: IDN and punycode forms of one host, both ways round.
        ("bücher.de", "https://xn--bcher-kva.de", None),
        ("xn--bcher-kva.de", "https://bücher.de", None),
        ("XN--BCHER-KVA.de.", "https://Bücher.DE", None),
        ("bücher.de", "https://xn--bcher-kva.de", None),  # NFC
        ("bucher.de", "https://xn--bcher-kva.de", "xn--bcher-kva.de"),
        # No IDNA 2003 nameprep: faß and fass are different hosts.
        ("faß.de", "https://fass.de", "fass.de"),
        ("xn--fa-hia.de", "https://faß.de", None),
        # Invalid or non-canonical punycode compares as written, no crash.
        ("xn--zzzzzzzzzzzzzzz.de", "https://xn--zzzzzzzzzzzzzzz.de", None),
        ("xn--zzzzzzzzzzzzzzz.de", "https://a.example", "a.example"),
        ("xn--.de", "https://a.example", "a.example"),
        ("xn--abc-.de", "https://abc.de", "abc.de"),
        # ACE labels that only match another host after normalising are
        # different DNS names and must warn (PR #441 review).
        ("xn--anban-r74b.example.com", "https://kanban.example.com", "kanban.example.com"),
        ("xn--bucher-xyd.de", "https://xn--bcher-kva.de", "xn--bcher-kva.de"),
        ("xn--wca.de", "https://xn--tda.de", "xn--tda.de"),
        ("xn--72g.de", "https://xn--5ca.de", "xn--5ca.de"),
        # Over DNS's 63 octets: not decoded, compared as written.
        ("xn--" + "a" * 60 + "-kva.de", "https://a.example", "a.example"),
        # IPv6 literals: same host (any port) is fine, another one warns.
        ("::1", "http://[::1]:8000", None),
        ("2001:db8::1", "https://[2001:DB8::1]", None),
        ("2001:db8::1", "https://[2001:db8::2]", "2001:db8::2"),
    ])
    def test_foreign_invite_host(self, link_host, web_url, expected):
        from cli.commands.team import foreign_invite_host
        assert foreign_invite_host(link_host, web_url) == expected


class TestTeamOwnership:
    """transfer-ownership, leave, and `role ... owner` (CHT-1848)."""

    def test_transfer_ownership_names_the_new_owner(self, cli_runner):
        from cli.main import cli, client

        client.get_team_members = MagicMock(return_value=[
            {"user_id": "u-bob", "user_name": "Bob", "user_email": "bob@test.com", "role": "member"},
        ])
        client.transfer_ownership = MagicMock(return_value={
            "id": "m1", "user_id": "u-bob", "team_id": "test-team-123", "role": "owner",
            "user_name": "Bob", "user_email": "bob@test.com",
        })
        result = cli_runner.invoke(cli, ['--yes', 'team', 'transfer-ownership', 'bob@test.com'])
        assert result.exit_code == 0, result.output
        client.transfer_ownership.assert_called_once_with("test-team-123", "u-bob")
        assert "Bob now owns the team" in result.output

    def test_transfer_ownership_json(self, cli_runner):
        from cli.main import cli, client

        member = {"id": "m1", "user_id": "u-bob", "team_id": "test-team-123", "role": "owner"}
        client.get_team_members = MagicMock(return_value=[{"user_id": "u-bob", "user_name": "Bob", "role": "member"}])
        client.transfer_ownership = MagicMock(return_value=member)
        result = cli_runner.invoke(cli, ['--yes', 'team', 'transfer-ownership', 'u-bob', '--json'])
        assert result.exit_code == 0, result.output
        assert json.loads(result.output) == member

    def test_transfer_ownership_asks_first(self, cli_runner):
        from cli.main import cli, client

        client.get_team_members = MagicMock(return_value=[{"user_id": "u-bob", "user_name": "Bob", "role": "member"}])
        client.transfer_ownership = MagicMock()
        result = cli_runner.invoke(cli, ['team', 'transfer-ownership', 'u-bob'], input="n\n")
        assert result.exit_code == 0
        client.transfer_ownership.assert_not_called()

    def test_leave_removes_your_own_membership(self, cli_runner):
        from cli.main import cli, client

        client.get_me = MagicMock(return_value={"id": "u-me"})
        client.remove_member = MagicMock(return_value=None)
        result = cli_runner.invoke(cli, ['--yes', 'team', 'leave'])
        assert result.exit_code == 0, result.output
        client.remove_member.assert_called_once_with("test-team-123", "u-me")
        assert "You left the team" in result.output

    def test_role_accepts_owner(self, cli_runner):
        from cli.main import cli, client

        client.get_me = MagicMock(return_value={"id": "u-me"})
        client.update_member_role = MagicMock(return_value={})
        result = cli_runner.invoke(cli, ['team', 'role', 'me', 'owner'])
        assert result.exit_code == 0, result.output
        client.update_member_role.assert_called_once_with("test-team-123", "u-me", "owner")


class TestUseAliases:
    """CHT-483: `team switch` / `team select` (and the same for `project`)
    run `use`, and stay out of --help."""

    @pytest.mark.parametrize("alias", ["switch", "select"])
    def test_team_alias_runs_use(self, cli_runner, mock_team, tmp_path, monkeypatch, alias):
        import cli.config as config
        monkeypatch.setattr(config, "GLOBAL_CONFIG_DIR", tmp_path / "home")
        monkeypatch.setattr(config, "get_git_root", lambda: None)
        (tmp_path / "work").mkdir()
        monkeypatch.chdir(tmp_path / "work")
        from cli.main import cli, client

        client.get_team = MagicMock(return_value=mock_team)
        with patch('cli.main.resolve_team_id', return_value='team-uuid-123'), \
             patch('cli.main.set_current_team') as mock_set_team:
            result = cli_runner.invoke(cli, ['team', alias, 'CHT'])

        assert result.exit_code == 0, result.output
        assert 'Switched to team' in result.output
        assert mock_set_team.call_args.args == ('team-uuid-123',)

    @pytest.mark.parametrize("alias", ["switch", "select"])
    def test_project_alias_runs_use(self, cli_runner, alias):
        from cli.main import cli

        project = {"id": "proj-uuid-123", "name": "Engineering", "key": "ENG", "team_id": "team-uuid-123"}
        with patch('cli.main.resolve_project', return_value=project), \
             patch('cli.main.set_current_project') as mock_set:
            result = cli_runner.invoke(cli, ['project', alias, 'ENG'])

        assert result.exit_code == 0, result.output
        assert 'Switched to project' in result.output
        mock_set.assert_called_once_with('proj-uuid-123')

    @pytest.mark.parametrize("group", ["team", "project"])
    def test_aliases_stay_out_of_help_and_errors_say_use(self, cli_runner, group):
        from cli.main import cli

        group_cmd = cli.commands[group]
        listed = group_cmd.list_commands(click.Context(group_cmd))
        assert 'use' in listed
        assert 'switch' not in listed and 'select' not in listed

        missing = cli_runner.invoke(cli, [group, 'switch'])
        assert missing.exit_code == 2
        assert f'{group} use' in missing.output

    def test_an_unknown_command_is_still_unknown(self, cli_runner):
        from cli.main import cli

        result = cli_runner.invoke(cli, ['team', 'swap'])
        assert result.exit_code == 2
        assert "No such command 'swap'" in result.output

    @pytest.mark.parametrize("group", ["team", "project"])
    def test_aliases_are_not_completed(self, group):
        from cli.main import cli

        group_cmd = cli.commands[group]
        ctx = click.Context(group_cmd, info_name=group)
        offered = [c.value for c in group_cmd.shell_complete(ctx, "s")]
        assert 'switch' not in offered and 'select' not in offered

    @pytest.mark.parametrize("group", ["team", "project"])
    def test_no_alias_is_also_a_command(self, group):
        from cli.main import cli

        cli.commands[group].check_aliases()

    def test_a_clashing_alias_is_refused(self):
        from cli.aliases import AliasGroup
        from types import MappingProxyType

        class Clashing(AliasGroup):
            aliases = MappingProxyType({"show": "use"})

        g = Clashing("demo")
        g.command("show")(lambda: None)
        g.command("use")(lambda: None)
        with pytest.raises(RuntimeError, match="alias also a command: show"):
            g.get_command(click.Context(g), "show")

    def test_an_alias_with_json_answers_in_json(self, cli_runner):
        from cli.main import cli

        # The refusal comes back in JSON on stdout, as for `team use`.
        result = cli_runner.invoke(cli, ['team', 'switch', 'NOPE', '--json'])

        assert result.exit_code == 1
        body = json.loads(result.stdout[result.stdout.index('{'):])
        assert body["error"] and body["error_code"]

    def test_json_detection_follows_an_alias(self):
        from cli.main import cli
        from cli.output import asks_for_json

        assert asks_for_json(cli, ['team', 'switch', 'ENG', '--json'])
        assert asks_for_json(cli, ['project', 'select', 'APP', '--json'])
