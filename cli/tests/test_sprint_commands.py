"""Tests for sprint CLI commands (CHT-722).

Tests for sprint current, sprint show, sprint list, sprint budget, and sprint close.
"""
import json
from unittest.mock import patch, MagicMock
import click
import pytest


@pytest.fixture(autouse=True)
def mock_dependencies(patched_client, patched_auth, patched_project):
    """Mock client, config, and auth before importing main."""
    yield


@pytest.fixture
def mock_sprint():
    """Standard active sprint."""
    return {
        "id": "sprint-uuid-123",
        "name": "Sprint 30",
        "status": "active",
        "budget": 20,
        "points_spent": 11,
        "activated_at": "2026-02-01T00:00:00Z",
        "closed_at": None,
        "limbo": False,
        "project_id": "test-project-123",
    }


class TestSprintCurrent:
    """Tests for sprint current command."""

    def test_sprint_current_shows_active_sprint(self, cli_runner, mock_sprint):
        """sprint current shows the active sprint panel."""
        from cli.main import cli, client

        client.get_current_sprint = MagicMock(return_value=mock_sprint)

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'):
            result = cli_runner.invoke(cli, ['sprint', 'current'])

        assert result.exit_code == 0
        assert 'Sprint 30' in result.output
        assert 'Active' in result.output

    def test_sprint_current_shows_budget(self, cli_runner, mock_sprint):
        """sprint current includes budget info."""
        from cli.main import cli, client

        client.get_current_sprint = MagicMock(return_value=mock_sprint)

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'):
            result = cli_runner.invoke(cli, ['sprint', 'current'])

        assert result.exit_code == 0
        assert '11/20' in result.output

    def test_sprint_current_shows_limbo(self, cli_runner, mock_sprint):
        """sprint current shows limbo indicator when in limbo."""
        from cli.main import cli, client

        mock_sprint["limbo"] = True
        client.get_current_sprint = MagicMock(return_value=mock_sprint)

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'):
            result = cli_runner.invoke(cli, ['sprint', 'current'])

        assert result.exit_code == 0
        assert 'LIMBO' in result.output

    def test_sprint_current_api_error(self, cli_runner):
        """sprint current shows error on API failure."""
        from cli.main import cli, client
        # Use APIError from cli.main to match the class bound in handle_error
        from cli.main import APIError

        client.get_current_sprint = MagicMock(side_effect=APIError("No active sprint"))

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'):
            result = cli_runner.invoke(cli, ['sprint', 'current'])

        assert result.exit_code != 0
        assert 'No active sprint' in result.output


class TestSprintShow:
    """Tests for sprint show command."""

    def test_sprint_show_default_shows_current(self, cli_runner, mock_sprint):
        """sprint show without args shows current sprint."""
        from cli.main import cli, client

        client.get_sprint = MagicMock(return_value=mock_sprint)
        client.get_issues = MagicMock(return_value=[])

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-123'):
            result = cli_runner.invoke(cli, ['sprint', 'show'])

        assert result.exit_code == 0
        assert 'Sprint 30' in result.output

    def test_sprint_show_with_issues(self, cli_runner, mock_sprint):
        """sprint show displays sprint issues in a table."""
        from cli.main import cli, client

        issues = [
            {
                "identifier": "CHT-100",
                "title": "Test issue",
                "status": "in_progress",
                "priority": "high",
                "estimate": 3,
            },
        ]
        client.get_sprint = MagicMock(return_value=mock_sprint)
        client.get_issues = MagicMock(return_value=issues)

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-123'):
            result = cli_runner.invoke(cli, ['sprint', 'show'])

        assert result.exit_code == 0
        assert 'CHT-100' in result.output
        assert 'Test issue' in result.output

    def test_sprint_show_no_issues(self, cli_runner, mock_sprint):
        """sprint show with empty sprint shows message."""
        from cli.main import cli, client

        client.get_sprint = MagicMock(return_value=mock_sprint)
        client.get_issues = MagicMock(return_value=[])

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-123'):
            result = cli_runner.invoke(cli, ['sprint', 'show'])

        assert result.exit_code == 0
        assert 'No issues' in result.output

    def test_sprint_show_with_explicit_id(self, cli_runner, mock_sprint):
        """sprint show with explicit sprint ID resolves it."""
        from cli.main import cli, client

        client.get_sprint = MagicMock(return_value=mock_sprint)
        client.get_issues = MagicMock(return_value=[])

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-123') as mock_resolve:
            result = cli_runner.invoke(cli, ['sprint', 'show', 'Sprint 30'])

        assert result.exit_code == 0
        mock_resolve.assert_called_once_with('Sprint 30', 'test-project-123')


class TestSprintList:
    """Tests for sprint list command."""

    def test_sprint_list_shows_budget_and_its_source(self, cli_runner):
        """sprint list shows each budget and, for planned sprints, whether
        it follows the project default or was set by hand (CHT-1701)."""
        from cli.main import cli, client

        client.get_sprints = MagicMock(return_value=[
            {"id": "s-1", "name": "Sprint 30", "status": "active", "budget": 20,
             "budget_explicit": True, "activated_at": None, "closed_at": None},
            {"id": "s-2", "name": "Sprint 31", "status": "planned", "budget": 24,
             "budget_explicit": False, "activated_at": None, "closed_at": None},
            {"id": "s-3", "name": "Sprint 32", "status": "planned", "budget": None,
             "budget_explicit": True, "activated_at": None, "closed_at": None},
        ])
        from rich.console import Console
        from cli.commands import shared
        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch.object(shared.console, "_stdout_console", Console(width=200)):
            result = cli_runner.invoke(cli, ['sprint', 'list'])

        assert result.exit_code == 0, result.output
        assert '24 (follows project default)' in result.output
        assert 'unlimited (set by hand)' in result.output
        assert '20 (' not in result.output

    def test_sprint_list_shows_sprints(self, cli_runner):
        """sprint list displays sprints in a table."""
        from cli.main import cli, client

        sprints = [
            {
                "id": "sprint-1",
                "name": "Sprint 29",
                "status": "completed",
                "activated_at": "2026-01-15T00:00:00Z",
                "closed_at": "2026-01-28T00:00:00Z",
            },
            {
                "id": "sprint-2",
                "name": "Sprint 30",
                "status": "active",
                "activated_at": "2026-02-01T00:00:00Z",
                "closed_at": None,
            },
        ]
        client.get_sprints = MagicMock(return_value=sprints)

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'):
            result = cli_runner.invoke(cli, ['sprint', 'list'])

        assert result.exit_code == 0
        assert 'Sprint 29' in result.output
        assert 'Sprint 30' in result.output
        # The Activated/Closed columns are outputs, not plans (CHT-1366).
        assert 'Activated' in result.output and 'Closed' in result.output
        assert '2026-01-15' in result.output and '2026-01-28' in result.output

    def test_sprint_list_no_sprints(self, cli_runner):
        """sprint list with no sprints shows message."""
        from cli.main import cli, client

        client.get_sprints = MagicMock(return_value=[])

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'):
            result = cli_runner.invoke(cli, ['sprint', 'list'])

        assert result.exit_code == 0
        assert 'No sprints found' in result.output

    def test_sprint_list_status_filter(self, cli_runner):
        """sprint list --status active filters by status."""
        from cli.main import cli, client

        client.get_sprints = MagicMock(return_value=[])

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'):
            result = cli_runner.invoke(cli, ['sprint', 'list', '--status', 'active'])

        assert result.exit_code == 0
        client.get_sprints.assert_called_once_with('test-project-123', 'active')


class TestSprintBudget:
    """Tests for sprint budget command."""

    def test_sprint_budget_shows_budget(self, cli_runner, mock_sprint):
        """sprint budget shows budget breakdown."""
        from cli.main import cli, client

        client.get_current_sprint = MagicMock(return_value=mock_sprint)

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'):
            result = cli_runner.invoke(cli, ['sprint', 'budget'])

        assert result.exit_code == 0
        assert '20' in result.output  # budget
        assert '11' in result.output  # spent
        assert '9' in result.output   # remaining
        # CHT-1296: legend explains what "spent" means so the model is legible
        assert 'CLOSED' in result.output and 'unestimated' in result.output

    def test_sprint_budget_unlimited(self, cli_runner, mock_sprint):
        """sprint budget with no budget set shows unlimited."""
        from cli.main import cli, client

        mock_sprint["budget"] = None
        client.get_current_sprint = MagicMock(return_value=mock_sprint)

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'):
            result = cli_runner.invoke(cli, ['sprint', 'budget'])

        assert result.exit_code == 0
        assert 'Unlimited' in result.output

    def test_sprint_budget_in_arrears(self, cli_runner, mock_sprint):
        """sprint budget shows arrears when over budget."""
        from cli.main import cli, client

        mock_sprint["points_spent"] = 25
        client.get_current_sprint = MagicMock(return_value=mock_sprint)

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'):
            result = cli_runner.invoke(cli, ['sprint', 'budget'])

        assert result.exit_code == 0
        assert 'over budget' in result.output.lower()
        assert 'BLOCKED' in result.output

    def test_sprint_budget_set_active_sprint(self, cli_runner):
        """sprint budget 25 (one numeric arg) sets the ACTIVE sprint's
        budget via the same write path as 'sprint update --budget' (CHT-343)."""
        from cli.main import cli, client

        client.update_sprint = MagicMock(return_value={"name": "Sprint 30"})

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-123') as mock_resolve:
            result = cli_runner.invoke(cli, ['sprint', 'budget', '25'])

        assert result.exit_code == 0, result.output
        mock_resolve.assert_called_once_with('current', 'test-project-123')
        client.update_sprint.assert_called_once_with('sprint-uuid-123', budget=25)
        assert 'Sprint 30' in result.output
        assert '25' in result.output

    def test_sprint_budget_set_by_id(self, cli_runner):
        """sprint budget <SPRINT_ID> 25 (two args) sets that sprint's
        budget instead of the active one (CHT-343)."""
        from cli.main import cli, client

        client.update_sprint = MagicMock(return_value={"name": "Sprint 29"})

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-999') as mock_resolve:
            result = cli_runner.invoke(cli, ['sprint', 'budget', 'Sprint 29', '25'])

        assert result.exit_code == 0, result.output
        mock_resolve.assert_called_once_with('Sprint 29', 'test-project-123')
        client.update_sprint.assert_called_once_with('sprint-uuid-999', budget=25)
        assert 'Sprint 29' in result.output
        assert '25' in result.output

    def test_sprint_budget_set_by_numeric_sprint_id_and_amount(self, cli_runner):
        """A numeric-looking first arg is still treated as SPRINT_ID when a
        second arg is present -- only a LONE numeric arg means 'amount for
        the active sprint' (CHT-343)."""
        from cli.main import cli, client

        client.update_sprint = MagicMock(return_value={"name": "Sprint 5"})

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-5') as mock_resolve:
            result = cli_runner.invoke(cli, ['sprint', 'budget', '5', '25'])

        assert result.exit_code == 0, result.output
        mock_resolve.assert_called_once_with('5', 'test-project-123')
        client.update_sprint.assert_called_once_with('sprint-uuid-5', budget=25)

    def test_sprint_budget_default_resets_next_sprint(self, cli_runner):
        """sprint budget --default (CHT-1701) makes the next planned sprint
        follow the project default again."""
        from cli.main import cli, client

        client.update_sprint = MagicMock(return_value={
            "name": "Sprint 31", "status": "planned", "budget": 24, "budget_explicit": False,
        })

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-31') as mock_resolve:
            result = cli_runner.invoke(cli, ['sprint', 'budget', '--default'])

        assert result.exit_code == 0, result.output
        mock_resolve.assert_called_once_with('next', 'test-project-123')
        client.update_sprint.assert_called_once_with('sprint-uuid-31', budget_follows_default=True)
        assert 'follows the project default budget again' in result.output
        assert '24 points' in result.output
        assert 'Warning' not in result.output

    def test_sprint_budget_default_by_sprint_id(self, cli_runner):
        """A lone arg with --default is a SPRINT_ID, even a numeric one."""
        from cli.main import cli, client

        client.update_sprint = MagicMock(return_value={
            "name": "Sprint 31", "status": "planned", "budget": None, "budget_explicit": False,
        })

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-31') as mock_resolve:
            result = cli_runner.invoke(cli, ['sprint', 'budget', '31', '--default'])

        assert result.exit_code == 0, result.output
        mock_resolve.assert_called_once_with('31', 'test-project-123')
        client.update_sprint.assert_called_once_with('sprint-uuid-31', budget_follows_default=True)
        assert 'unlimited' in result.output
        flat = " ".join(result.output.split())
        assert 'Warning: the project has no default sprint budget' in flat
        assert 'arrears will not apply' in flat

    def test_sprint_budget_default_with_amount_is_rejected(self, cli_runner):
        from cli.main import cli, client

        client.update_sprint = MagicMock()
        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-31'):
            result = cli_runner.invoke(cli, ['sprint', 'budget', 'Sprint 31', '25', '--default'])

        assert result.exit_code != 0
        assert '--default takes no AMOUNT' in result.output
        client.update_sprint.assert_not_called()

    def test_sprint_budget_default_json(self, cli_runner):
        from cli.main import cli, client

        payload = {"name": "Sprint 31", "status": "planned", "budget": 24, "budget_explicit": False}
        client.update_sprint = MagicMock(return_value=payload)
        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-31'):
            result = cli_runner.invoke(cli, ['sprint', 'budget', '--default', '--json'])

        assert result.exit_code == 0, result.output
        assert json.loads(result.output) == payload

    def test_sprint_budget_set_on_planned_sprint_says_how_to_undo(self, cli_runner):
        from cli.main import cli, client

        client.update_sprint = MagicMock(return_value={
            "name": "Sprint 31", "status": "planned", "budget": 25, "budget_explicit": True,
        })
        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-31'):
            result = cli_runner.invoke(cli, ['sprint', 'budget', 'Sprint 31', '25'])

        assert result.exit_code == 0, result.output
        assert 'no longer follows the project default' in result.output
        assert 'sprint budget sprint-uuid-31 --default' in " ".join(result.output.split())

    def test_sprint_budget_panel_shows_source_for_planned_sprint(self, cli_runner, mock_sprint):
        from cli.main import cli, client

        planned = {**mock_sprint, "status": "planned", "points_spent": 0, "budget_explicit": False}
        client.get_sprint = MagicMock(return_value=planned)
        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-123'):
            result = cli_runner.invoke(cli, ['sprint', 'budget', 'next'])

        assert result.exit_code == 0, result.output
        assert 'Budget source: follows project default' in result.output

    def test_sprint_budget_panel_hides_source_for_active_sprint(self, cli_runner, mock_sprint):
        from cli.main import cli, client

        client.get_current_sprint = MagicMock(return_value={**mock_sprint, "budget_explicit": True})
        with patch('cli.main.get_current_project', return_value='test-project-123'):
            result = cli_runner.invoke(cli, ['sprint', 'budget'])

        assert result.exit_code == 0, result.output
        assert 'Budget source' not in result.output

    def test_sprint_budget_read_by_sprint_id(self, cli_runner, mock_sprint):
        """A lone non-numeric arg is a SPRINT_ID and reads that sprint's
        budget read-only (CHT-343)."""
        from cli.main import cli, client

        client.get_sprint = MagicMock(return_value=mock_sprint)

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-123') as mock_resolve:
            result = cli_runner.invoke(cli, ['sprint', 'budget', 'Sprint 30'])

        assert result.exit_code == 0, result.output
        mock_resolve.assert_called_once_with('Sprint 30', 'test-project-123')
        client.get_sprint.assert_called_once_with('sprint-uuid-123')
        assert 'Sprint 30' in result.output
        assert '9' in result.output  # remaining

    def test_sprint_budget_set_invalid_amount(self, cli_runner):
        """sprint budget <SPRINT_ID> <non-numeric> gives a clear error
        instead of a raw ValueError (CHT-343)."""
        from cli.main import cli, client

        client.update_sprint = MagicMock()

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-123'):
            result = cli_runner.invoke(cli, ['sprint', 'budget', 'Sprint 30', 'abc'])

        assert result.exit_code != 0
        assert 'Invalid budget amount' in result.output
        client.update_sprint.assert_not_called()

    def test_sprint_budget_set_zero_rejected(self, cli_runner):
        """sprint budget 0 is rejected client-side (backend requires ge=1)
        instead of hitting a cryptic backend validation error (CHT-343)."""
        from cli.main import cli, client

        client.update_sprint = MagicMock()

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-123'):
            result = cli_runner.invoke(cli, ['sprint', 'budget', '0'])

        assert result.exit_code != 0
        assert 'must be at least 1' in result.output
        client.update_sprint.assert_not_called()

    def test_sprint_budget_set_negative_rejected(self, cli_runner):
        """sprint budget <SPRINT_ID> -5 is rejected client-side (CHT-343).

        (A bare leading-dash arg is parsed by Click as an option, so the
        negative case reaches _parse_budget_amount via the two-arg form.)"""
        from cli.main import cli, client

        client.update_sprint = MagicMock()

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-123'):
            result = cli_runner.invoke(cli, ['sprint', 'budget', 'Sprint 30', '--', '-5'])

        assert result.exit_code != 0
        assert 'must be at least 1' in result.output
        client.update_sprint.assert_not_called()

    def test_sprint_budget_set_api_error(self, cli_runner):
        """sprint budget 25 surfaces an APIError (e.g. arrears/limbo
        rejection) the same way other sprint write commands do (CHT-343)."""
        from cli.main import cli, client, APIError

        client.update_sprint = MagicMock(side_effect=APIError("Sprint not found"))

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-123'):
            result = cli_runner.invoke(cli, ['sprint', 'budget', '25'])

        assert result.exit_code != 0
        assert 'Sprint not found' in result.output


class TestSprintClose:
    """Tests for sprint close command."""

    def test_sprint_close_with_limbo(self, cli_runner):
        """sprint close enters limbo when rituals are pending."""
        from cli.main import cli, client

        client.close_sprint = MagicMock(return_value={
            "name": "Sprint 30",
            "limbo": True,
        })
        client.get_project = MagicMock(return_value={"id": "test-project-123", "key": "CUR"})

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-123'):
            result = cli_runner.invoke(cli, ['sprint', 'close'])

        assert result.exit_code == 0
        assert 'Sprint 30' in result.output
        assert 'ritual' in result.output.lower()

    def test_sprint_close_no_limbo(self, cli_runner):
        """sprint close without rituals activates next sprint."""
        from cli.main import cli, client

        client.close_sprint = MagicMock(return_value={
            "name": "Sprint 30",
            "limbo": False,
        })
        client.get_project = MagicMock(return_value={"id": "test-project-123", "key": "CUR"})
        client.get_current_sprint = MagicMock(return_value={
            "name": "Sprint 31", "budget": 20, "points_spent": 0,
        })

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-123'):
            result = cli_runner.invoke(cli, ['sprint', 'close'])

        assert result.exit_code == 0
        assert 'Sprint 30' in result.output
        assert 'closed' in result.output.lower()


class TestSprintUpdate:
    """Tests for sprint update command."""

    def test_sprint_update_name(self, cli_runner, mock_sprint):
        """sprint update --name updates the sprint name."""
        from cli.main import cli, client

        client.update_sprint = MagicMock(return_value={
            "name": "Sprint 30 Renamed",
        })

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-123'):
            result = cli_runner.invoke(cli, [
                'sprint', 'update', 'sprint-uuid-123', '--name', 'Sprint 30 Renamed',
            ])

        assert result.exit_code == 0
        assert 'Sprint 30 Renamed' in result.output
        assert 'updated' in result.output.lower()
        client.update_sprint.assert_called_once_with('sprint-uuid-123', name='Sprint 30 Renamed')

    def test_sprint_update_description(self, cli_runner, mock_sprint):
        """sprint update --description updates the description."""
        from cli.main import cli, client

        client.update_sprint = MagicMock(return_value={
            "name": "Sprint 30",
        })

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-123'):
            result = cli_runner.invoke(cli, [
                'sprint', 'update', 'sprint-uuid-123', '--description', 'New description',
            ])

        assert result.exit_code == 0
        client.update_sprint.assert_called_once_with('sprint-uuid-123', description='New description')

    def test_sprint_update_empty_description(self, cli_runner, mock_sprint):
        """sprint update --description '' clears the description."""
        from cli.main import cli, client

        client.update_sprint = MagicMock(return_value={
            "name": "Sprint 30",
        })

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-123'):
            result = cli_runner.invoke(cli, [
                'sprint', 'update', 'sprint-uuid-123', '--description', '',
            ])

        assert result.exit_code == 0
        client.update_sprint.assert_called_once_with('sprint-uuid-123', description='')

    def test_sprint_update_budget(self, cli_runner, mock_sprint):
        """sprint update --budget sets the point budget."""
        from cli.main import cli, client

        client.update_sprint = MagicMock(return_value={
            "name": "Sprint 30",
        })

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-123'):
            result = cli_runner.invoke(cli, [
                'sprint', 'update', 'sprint-uuid-123', '--budget', '25',
            ])

        assert result.exit_code == 0
        client.update_sprint.assert_called_once_with('sprint-uuid-123', budget=25)

    def test_sprint_update_no_budget(self, cli_runner):
        """sprint update --no-budget removes the budget limit."""
        from cli.main import cli, client

        client.update_sprint = MagicMock(return_value={
            "name": "Sprint 30",
        })

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-123'):
            result = cli_runner.invoke(cli, [
                'sprint', 'update', 'sprint-uuid-123', '--no-budget',
            ])

        assert result.exit_code == 0
        client.update_sprint.assert_called_once_with('sprint-uuid-123', budget=None)

    def test_sprint_update_no_budget_overrides_budget(self, cli_runner):
        """--no-budget takes precedence over --budget."""
        from cli.main import cli, client

        client.update_sprint = MagicMock(return_value={
            "name": "Sprint 30",
        })

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-123'):
            result = cli_runner.invoke(cli, [
                'sprint', 'update', 'sprint-uuid-123', '--no-budget', '--budget', '25',
            ])

        assert result.exit_code == 0
        # --no-budget sets budget=None, overriding --budget
        client.update_sprint.assert_called_once_with('sprint-uuid-123', budget=None)

    def test_sprint_update_combined(self, cli_runner):
        """sprint update with multiple options sends all updates."""
        from cli.main import cli, client

        client.update_sprint = MagicMock(return_value={
            "name": "New Name",
        })

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-123'):
            result = cli_runner.invoke(cli, [
                'sprint', 'update', 'sprint-uuid-123',
                '--name', 'New Name', '--budget', '30',
            ])

        assert result.exit_code == 0
        client.update_sprint.assert_called_once_with(
            'sprint-uuid-123', name='New Name', budget=30,
        )

    def test_sprint_update_no_options_shows_warning(self, cli_runner):
        """sprint update with no options shows warning and makes no API call."""
        from cli.main import cli, client

        client.update_sprint = MagicMock()

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-123'):
            result = cli_runner.invoke(cli, [
                'sprint', 'update', 'sprint-uuid-123',
            ])

        assert result.exit_code == 0
        assert 'No updates provided' in result.output
        client.update_sprint.assert_not_called()

    def test_sprint_update_resolves_sprint_id(self, cli_runner):
        """sprint update resolves sprint ID via resolve_sprint_id."""
        from cli.main import cli, client

        client.update_sprint = MagicMock(return_value={
            "name": "Sprint 30",
        })

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-123') as mock_resolve:
            result = cli_runner.invoke(cli, [
                'sprint', 'update', 'Sprint 30', '--name', 'Renamed',
            ])

        assert result.exit_code == 0
        mock_resolve.assert_called_once_with('Sprint 30', 'test-project-123')

    def test_sprint_update_api_error(self, cli_runner):
        """sprint update shows error on API failure."""
        from cli.main import cli, client, APIError

        client.update_sprint = MagicMock(side_effect=APIError("Sprint not found"))

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-123'):
            result = cli_runner.invoke(cli, [
                'sprint', 'update', 'sprint-uuid-123', '--name', 'New Name',
            ])

        assert result.exit_code != 0
        assert 'Sprint not found' in result.output

    def test_sprint_update_empty_name_sent_to_api(self, cli_runner):
        """sprint update --name '' sends empty string to API (consistent with --description)."""
        from cli.main import cli, client

        client.update_sprint = MagicMock(return_value={"name": ""})

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-123'):
            result = cli_runner.invoke(cli, [
                'sprint', 'update', 'sprint-uuid-123', '--name', '',
            ])

        assert result.exit_code == 0
        client.update_sprint.assert_called_once_with('sprint-uuid-123', name='')

    def test_sprint_update_resolve_failure(self, cli_runner):
        """sprint update shows error when sprint ID resolution fails."""
        import click
        from cli.main import cli

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id',
                   side_effect=click.ClickException("Sprint 'xyz' not found")):
            result = cli_runner.invoke(cli, [
                'sprint', 'update', 'xyz', '--name', 'New Name',
            ])

        assert result.exit_code != 0
        assert 'not found' in result.output

    def test_sprint_update_no_project_skips_resolve(self, cli_runner):
        """sprint update without project passes raw ID without resolution."""
        from cli.main import cli, client

        client.update_sprint = MagicMock(return_value={
            "name": "Sprint 30",
        })

        with patch('cli.main.get_current_project', return_value=None), \
             patch('cli.main.resolve_sprint_id') as mock_resolve:
            result = cli_runner.invoke(cli, [
                'sprint', 'update', 'raw-sprint-id', '--name', 'Renamed',
            ])

        assert result.exit_code == 0
        mock_resolve.assert_not_called()
        client.update_sprint.assert_called_once_with('raw-sprint-id', name='Renamed')

    def test_sprint_update_defaults_to_current(self, cli_runner):
        """sprint update without SPRINT_ID defaults to current sprint (CHT-780)."""
        from cli.main import cli, client

        client.update_sprint = MagicMock(return_value={
            "name": "Current Sprint",
        })

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='current-sprint-id') as mock_resolve:
            result = cli_runner.invoke(cli, [
                'sprint', 'update', '--budget', '22',
            ])

        assert result.exit_code == 0
        mock_resolve.assert_called_once_with('current', 'test-project-123')
        client.update_sprint.assert_called_once_with('current-sprint-id', budget=22)

    def test_sprint_update_no_sprint_id_no_project_errors(self, cli_runner):
        """sprint update without SPRINT_ID and no project gives clear error (CHT-780)."""
        from cli.main import cli

        with patch('cli.main.get_current_project', return_value=None):
            result = cli_runner.invoke(cli, ['sprint', 'update', '--budget', '10'])

        assert result.exit_code != 0
        assert 'No project selected' in result.output

    def test_sprint_update_no_current_sprint_errors(self, cli_runner):
        """sprint update without SPRINT_ID when no current sprint gives API error (CHT-780)."""
        from cli.main import cli

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', side_effect=click.ClickException("No current sprint found")):
            result = cli_runner.invoke(cli, ['sprint', 'update', '--budget', '10'])

        assert result.exit_code != 0
        assert 'No current sprint' in result.output


class TestSprintAdd:
    """Tests for chaotic sprint add (CHT-830)."""

    def test_add_single_issue(self, cli_runner):
        """sprint add adds a single issue to current sprint."""
        from cli.main import cli, client

        client.get_current_sprint = MagicMock(return_value={"id": "sprint-1"})
        client.get_issue_by_identifier = MagicMock(return_value={"id": "issue-1", "identifier": "CHT-10"})
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['sprint', 'add', 'CHT-10'])

        assert result.exit_code == 0
        assert 'Added CHT-10 to current sprint' in result.output
        client.update_issue.assert_called_once_with("issue-1", sprint_id="sprint-1")

    def test_add_multiple_issues(self, cli_runner):
        """sprint add adds multiple issues at once."""
        from cli.main import cli, client

        client.get_current_sprint = MagicMock(return_value={"id": "sprint-1"})
        client.get_issue_by_identifier = MagicMock(side_effect=[
            {"id": "issue-1", "identifier": "CHT-10"},
            {"id": "issue-2", "identifier": "CHT-11"},
        ])
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['sprint', 'add', 'CHT-10', 'CHT-11'])

        assert result.exit_code == 0
        assert 'Added CHT-10' in result.output
        assert 'Added CHT-11' in result.output
        assert client.update_issue.call_count == 2

    def test_add_no_identifiers_shows_usage(self, cli_runner):
        """sprint add with no identifiers shows usage."""
        from cli.main import cli

        result = cli_runner.invoke(cli, ['sprint', 'add'])

        assert result.exit_code != 0

    def test_add_no_project_errors(self, cli_runner):
        """sprint add without a project selected shows error."""
        from cli.main import cli

        with patch('cli.main.get_current_project', return_value=None):
            result = cli_runner.invoke(cli, ['sprint', 'add', 'CHT-10'])

        assert result.exit_code != 0
        assert 'No project selected' in result.output

    def test_add_json(self, cli_runner):
        """sprint add --json outputs a single JSON object with per-issue
        results (CHT-1222)."""
        from cli.main import cli, client

        client.get_current_sprint = MagicMock(return_value={"id": "sprint-1"})
        client.get_issue_by_identifier = MagicMock(side_effect=[
            {"id": "issue-1", "identifier": "CHT-10"},
            {"id": "issue-2", "identifier": "CHT-11"},
        ])
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['sprint', 'add', 'CHT-10', 'CHT-11', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data['sprint_id'] == 'sprint-1'
        assert data['results'] == [
            {"identifier": "CHT-10", "id": "issue-1", "success": True},
            {"identifier": "CHT-11", "id": "issue-2", "success": True},
        ]

    def test_add_partial_failure_continues_and_reports_per_issue(self, cli_runner):
        """A bad identifier used to abort the whole batch via handle_error
        with no indication which issues (if any) had already succeeded.
        Now continues past the failure and reports success/failure per
        issue, in both text and --json (CHT-1222)."""
        from cli.main import cli, client, APIError

        client.get_current_sprint = MagicMock(return_value={"id": "sprint-1"})

        def fake_get_issue(identifier):
            if identifier == "CHT-BAD":
                raise APIError("Issue not found")
            return {"id": f"id-{identifier}", "identifier": identifier}

        client.get_issue_by_identifier = MagicMock(side_effect=fake_get_issue)
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, [
            'sprint', 'add', 'CHT-10', 'CHT-BAD', 'CHT-11', '--json',
        ])

        assert result.exit_code == 1
        data = json.loads(result.stdout)
        assert [r["identifier"] for r in data["results"]] == ["CHT-10", "CHT-BAD", "CHT-11"]
        assert data["results"][0]["success"] is True
        assert data["results"][1]["success"] is False
        # CHT-11 (after the bad one) was still attempted -- not aborted.
        assert data["results"][2]["success"] is True
        assert client.update_issue.call_count == 2

    def test_add_transport_error_mid_batch_reported_per_issue(self, cli_runner):
        """A transient httpx transport failure (ConnectError/Timeout) mid-
        batch is NOT an APIError; it used to escape to the outer
        handle_error, discarding the per-issue results accumulated so far
        (CHT-1222 review finding #6). Now it gets the same per-issue
        reporting as data failures."""
        import httpx
        from cli.main import cli, client

        client.get_current_sprint = MagicMock(return_value={"id": "sprint-1"})

        def fake_get_issue(identifier):
            if identifier == "CHT-NET":
                raise httpx.ConnectError("connection refused")
            return {"id": f"id-{identifier}", "identifier": identifier}

        client.get_issue_by_identifier = MagicMock(side_effect=fake_get_issue)
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, [
            'sprint', 'add', 'CHT-10', 'CHT-NET', 'CHT-11', '--json',
        ])

        assert result.exit_code == 1
        data = json.loads(result.stdout)
        assert data["results"][0]["success"] is True
        assert data["results"][1]["success"] is False
        assert 'connection refused' in data["results"][1]["error"]
        # The transport error didn't abort the batch.
        assert data["results"][2]["success"] is True


class TestSprintRemove:
    """Tests for chaotic sprint remove (CHT-830)."""

    def test_remove_single_issue(self, cli_runner):
        """sprint remove removes an issue from its sprint."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(return_value={"id": "issue-1", "identifier": "CHT-10"})
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['sprint', 'remove', 'CHT-10'])

        assert result.exit_code == 0
        assert 'Removed CHT-10 from sprint' in result.output
        client.update_issue.assert_called_once_with("issue-1", sprint_id=None)

    def test_remove_multiple_issues(self, cli_runner):
        """sprint remove removes multiple issues."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(side_effect=[
            {"id": "issue-1", "identifier": "CHT-10"},
            {"id": "issue-2", "identifier": "CHT-11"},
        ])
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['sprint', 'remove', 'CHT-10', 'CHT-11'])

        assert result.exit_code == 0
        assert 'Removed CHT-10' in result.output
        assert 'Removed CHT-11' in result.output
        assert client.update_issue.call_count == 2

    def test_remove_json(self, cli_runner):
        """sprint remove --json outputs a single JSON object with
        per-issue results (CHT-1222)."""
        from cli.main import cli, client

        client.get_issue_by_identifier = MagicMock(side_effect=[
            {"id": "issue-1", "identifier": "CHT-10"},
            {"id": "issue-2", "identifier": "CHT-11"},
        ])
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, ['sprint', 'remove', 'CHT-10', 'CHT-11', '--json'])

        assert result.exit_code == 0, result.output
        data = json.loads(result.stdout)
        assert data['results'] == [
            {"identifier": "CHT-10", "id": "issue-1", "success": True},
            {"identifier": "CHT-11", "id": "issue-2", "success": True},
        ]

    def test_remove_partial_failure_continues_and_reports_per_issue(self, cli_runner):
        """Same continue-past-failure fix as sprint add (CHT-1222)."""
        from cli.main import cli, client, APIError

        def fake_get_issue(identifier):
            if identifier == "CHT-BAD":
                raise APIError("Issue not found")
            return {"id": f"id-{identifier}", "identifier": identifier}

        client.get_issue_by_identifier = MagicMock(side_effect=fake_get_issue)
        client.update_issue = MagicMock()

        result = cli_runner.invoke(cli, [
            'sprint', 'remove', 'CHT-10', 'CHT-BAD', '--json',
        ])

        assert result.exit_code == 1
        data = json.loads(result.stdout)
        assert data["results"][0]["success"] is True
        assert data["results"][1]["success"] is False


class TestSprintIssues:
    """Tests for chaotic sprint issues (CHT-836)."""

    def test_sprint_issues_shows_table(self, cli_runner):
        """sprint issues displays issues in the current sprint."""
        from cli.main import cli, client

        issues = [
            {
                "identifier": "CHT-100",
                "title": "Test issue",
                "status": "in_progress",
                "priority": "high",
                "issue_type": "feature",
                "estimate": 3,
                "sprint_id": "sprint-1",
            },
        ]
        sprints = [{"id": "sprint-1", "name": "Sprint 30"}]
        client.get_issues = MagicMock(return_value=issues)
        client.get_sprints = MagicMock(return_value=sprints)

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-1'):
            result = cli_runner.invoke(cli, ['sprint', 'issues'])

        assert result.exit_code == 0
        assert 'CHT-100' in result.output
        assert 'Test issue' in result.output
        assert 'Sprint 30' in result.output

    def test_sprint_issues_empty(self, cli_runner):
        """sprint issues with no issues shows message."""
        from cli.main import cli, client

        client.get_issues = MagicMock(return_value=[])

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-1'):
            result = cli_runner.invoke(cli, ['sprint', 'issues'])

        assert result.exit_code == 0
        assert 'No issues' in result.output

    def test_sprint_issues_json(self, cli_runner):
        """sprint issues --json outputs JSON."""
        from cli.main import cli, client

        issues = [{"identifier": "CHT-100", "title": "Test"}]
        client.get_issues = MagicMock(return_value=issues)

        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-1'):
            result = cli_runner.invoke(cli, ['sprint', 'issues', '--json'])

        assert result.exit_code == 0
        assert 'CHT-100' in result.output


class TestSprintCloseProject:
    """CHT-1270: arrears is per project; close names it and can target one."""

    def _invoke(self, cli_runner, args, close_result, active=None, current='test-project-123'):
        from cli.main import cli, client

        client.close_sprint = MagicMock(return_value=close_result)
        client.get_project = MagicMock(return_value={"id": "test-project-123", "key": "CUR"})
        client.get_current_sprint = MagicMock(return_value=active or {
            "name": "Sprint 31", "budget": 20, "points_spent": 0,
        })
        resolve = MagicMock(return_value={"id": "other-project-456", "key": "OTH"})
        resolve_sprint = MagicMock(return_value='sprint-uuid-123')
        with patch('cli.main.get_current_project', return_value=current), \
             patch('cli.main.resolve_project', resolve), \
             patch('cli.main.resolve_sprint_id', resolve_sprint):
            result = cli_runner.invoke(cli, args)
        return result, client, resolve, resolve_sprint

    def test_rotation_reports_new_active_sprint_unblocked(self, cli_runner):
        result, client, _, _ = self._invoke(
            cli_runner, ['sprint', 'close'],
            {"name": "Sprint 30", "limbo": False, "budget": 20, "points_spent": 23},
        )
        assert result.exit_code == 0, result.output
        assert "Sprint 30" in result.output and "CUR" in result.output
        assert "Sprint 31" in result.output
        assert "0/20" in result.output
        assert "no longer in arrears" in result.output
        client.get_current_sprint.assert_called_once_with("test-project-123")

    def test_project_option_closes_that_projects_sprint(self, cli_runner):
        result, client, resolve, resolve_sprint = self._invoke(
            cli_runner, ['sprint', 'close', '--project', 'OTH'],
            {"name": "Sprint 7", "limbo": False},
        )
        assert result.exit_code == 0, result.output
        resolve.assert_called_once_with('OTH')
        resolve_sprint.assert_called_once_with('current', 'other-project-456')
        client.get_current_sprint.assert_called_once_with('other-project-456')
        assert "OTH" in result.output

    def test_project_option_works_without_a_current_project(self, cli_runner):
        result, _, resolve, _ = self._invoke(
            cli_runner, ['sprint', 'close', '--project', 'OTH'],
            {"name": "Sprint 7", "limbo": False}, current=None,
        )
        assert result.exit_code == 0, result.output
        resolve.assert_called_once_with('OTH')

    def test_no_project_at_all_is_a_clear_error(self, cli_runner):
        result, client, _, _ = self._invoke(
            cli_runner, ['sprint', 'close'], {"name": "x", "limbo": False}, current=None,
        )
        assert result.exit_code != 0
        assert "--project" in result.output
        client.close_sprint.assert_not_called()

    def test_limbo_says_not_rotated_and_still_blocked(self, cli_runner):
        result, client, _, _ = self._invoke(
            cli_runner, ['sprint', 'close', '--project', 'OTH'],
            {"name": "Sprint 7", "limbo": True},
        )
        assert result.exit_code == 0, result.output
        assert "limbo" in result.output and "not rotated" in result.output
        assert "chaotic project use OTH" in result.output
        assert "ritual pending" in result.output
        client.get_current_sprint.assert_not_called()

    def test_new_active_sprint_still_over_budget_is_flagged(self, cli_runner):
        # The closed sprint was in arrears too, so only the `spent <= budget`
        # guard keeps "no longer in arrears" out (PR #732 review, I1).
        result, _, _, _ = self._invoke(
            cli_runner, ['sprint', 'close'],
            {"name": "Sprint 30", "limbo": False, "budget": 20, "points_spent": 21},
            active={"name": "Sprint 31", "budget": 5, "points_spent": 9},
        )
        assert result.exit_code == 0, result.output
        assert "over budget" in result.output
        assert "no longer in arrears" not in result.output

    def test_failed_lookup_after_close_still_reports_the_close(self, cli_runner):
        from cli.main import cli, client

        client.close_sprint = MagicMock(return_value={"name": "Sprint 30", "limbo": False})
        client.get_project = MagicMock(return_value={"id": "test-project-123", "key": "CUR"})
        client.get_current_sprint = MagicMock(side_effect=RuntimeError("timeout"))
        with patch('cli.main.get_current_project', return_value='test-project-123'), \
             patch('cli.main.resolve_sprint_id', return_value='sprint-uuid-123'):
            result = cli_runner.invoke(cli, ['sprint', 'close'])
        assert result.exit_code == 0, result.output
        assert "closed" in result.output


def test_sprint_help_lines_say_what_each_command_does(cli_runner):
    """CHT-2212: `sprint create` was listed as "Show the current sprint.",
    a copy of `current`'s line, so nobody could tell it creates nothing.
    Every subcommand's one-line help is distinct."""
    from cli.main import cli

    result = cli_runner.invoke(cli, ["sprint", "--help"])
    assert result.exit_code == 0, result.output
    commands = result.output.split("Commands:", 1)[1]
    lines = {}
    for row in commands.strip().splitlines():
        name, _, help_line = row.strip().partition(" ")
        lines[name] = help_line.strip()
    # The row's start only: a long sibling name narrows the column (PR #729 review, M5).
    assert lines["create"].startswith("Sprints are created automatically")
    others = {name: line for name, line in lines.items() if name != "status"}  # status is current's alias
    assert len(set(others.values())) == len(others), others


@pytest.mark.parametrize("args", [
    ["Sprint Q1"], ["--budget", "5"], ["--budget", "0"], ["--no-budget"], [""],
    ["--description", ""], ["--description", "@missing.txt"],
])
def test_sprint_create_says_what_it_ignored(cli_runner, args):
    """CHT-2212 loop: `sprint create NAME` printed the current sprint and
    exited 0, silently dropping the name."""
    from cli.main import cli, client

    client.get_current_sprint = MagicMock(return_value={
        "id": "s1", "name": "Sprint 2", "status": "active", "budget": 20, "points_spent": 0,
        "activated_at": None, "closed_at": None, "limbo": False, "project_id": "test-project-123",
    })
    with patch('cli.main.get_current_project', return_value='test-project-123'):
        result = cli_runner.invoke(cli, ['sprint', 'create', *args])
    assert result.exit_code == 0, result.output
    assert "The name and options given were ignored" in result.output
    assert "chaotic sprint close" in result.output


def _current_sprint_client():
    from cli.main import client

    client.get_current_sprint = MagicMock(return_value={
        "id": "s1", "name": "Sprint 2", "status": "active", "budget": 20, "points_spent": 0,
        "activated_at": None, "closed_at": None, "limbo": False, "project_id": "test-project-123",
    })


def test_sprint_create_bare_warns_nothing(cli_runner):
    from cli.main import cli

    _current_sprint_client()
    with patch('cli.main.get_current_project', return_value='test-project-123'):
        result = cli_runner.invoke(cli, ['sprint', 'create'])
    assert result.exit_code == 0, result.output
    assert "ignored" not in result.output


def test_sprint_create_json_warns_on_stderr_only():
    """PR #729 review, I1: under --json the warning used to be skipped;
    now it goes to stderr and stdout stays one JSON value."""
    from click.testing import CliRunner

    from cli.main import cli

    _current_sprint_client()
    runner = CliRunner(mix_stderr=False) if "mix_stderr" in CliRunner.__init__.__code__.co_varnames else CliRunner()
    with patch('cli.main.get_current_project', return_value='test-project-123'):
        result = runner.invoke(cli, ['sprint', 'create', 'Q1', '--budget', '5', '--json'])
    assert result.exit_code == 0, result.output
    assert json.loads(result.stdout)["name"] == "Sprint 2"
    assert "ignored" in result.stderr
def test_a_long_error_is_not_wrapped_mid_command(cli_runner, monkeypatch):
    """CHT-2211: Rich hard-wrapped `Error: …` at the terminal width, so the
    suggested command in an arrears refusal came out split across lines and
    a copied command carried the line break into the shell."""
    from cli.main import APIError, cli, client
    from cli.commands.shared import console

    # Pin the width (Rich reads COLUMNS once, at import: PR #730 review, M1).
    monkeypatch.setattr(console._stdout_console, "_width", 80)
    message = (
        "Sprint 'Sprint 30' is over budget (in arrears by 3 points). "
        "Run `chaotic sprint close 0b4e7c1a-2f8d-4c55-9b0e-1a2b3c4d5e6f --project APP` to start the next one."
    )
    client.get_current_sprint = MagicMock(side_effect=APIError(message))
    with patch('cli.main.get_current_project', return_value='test-project-123'):
        result = cli_runner.invoke(cli, ['sprint', 'current'])

    assert result.exit_code == 1
    assert f"Error: {message}" in result.output



@pytest.mark.parametrize("width", [40, 80])
def test_hints_and_warnings_print_unwrapped_too(cli_runner, monkeypatch, width):
    """PR #730 review, I1-I3: not only `Error:` lines. Every plain line the
    CLI prints, a hint naming a command or a warning, copies in one piece."""
    from cli.commands.shared import console

    monkeypatch.setattr(console._stdout_console, "_width", width)
    with console._stdout_console.capture() as captured:
        console.print("Run `chaotic sprint close 0b4e7c1a-2f8d-4c55-9b0e-1a2b3c4d5e6f --project APP` to continue.")
    assert captured.get().count("\n") == 1


def test_not_authenticated_hint_prints_unwrapped(cli_runner, monkeypatch):
    """PR #730 review, I1: the not-signed-in hint is printed outside
    handle_error, and was still broken mid-command."""
    from cli.main import cli
    from cli.commands.shared import console

    monkeypatch.setattr(console._stdout_console, "_width", 40)
    with patch('cli.main.get_token', return_value=None), patch('cli.main.get_api_key', return_value=None):
        result = cli_runner.invoke(cli, ['sprint', 'current'])
    assert result.exit_code != 0
    # The whole hint, on one line (PR #730 re-review, N2).
    hint = next(line for line in result.output.splitlines() if "chaotic auth" in line)
    assert len(hint) > 40, hint


def test_panels_and_markdown_still_lay_out_to_the_width(monkeypatch):
    """PR #730 re-review, N1: soft wrap applies to plain lines only. A
    Panel or Markdown wraps to the width and loses nothing."""
    from rich.markdown import Markdown
    from rich.panel import Panel

    from cli.commands.shared import console

    monkeypatch.setattr(console._stdout_console, "_width", 40)
    long = "a long issue title that is much wider than forty columns and ends here"
    for renderable in (Panel(long), Markdown(f"- {long}")):
        with console._stdout_console.capture() as captured:
            console.print(renderable)
        text = " ".join(captured.get().replace("│", " ").replace("•", " ").split())
        assert "ends here" in text, captured.get()
        assert all(len(line) <= 40 for line in captured.get().splitlines())
def _close(cli_runner, close_result, active):
    """`sprint close` with the given close response and new active sprint."""
    return TestSprintCloseProject._invoke(TestSprintCloseProject(), cli_runner, ['sprint', 'close'],
                                          close_result, active=active)


class TestSprintCloseArrearsLine:
    """CHT-2216: "KEY is no longer in arrears." only when the closed
    sprint was in arrears; otherwise it read as if something had been wrong."""

    @pytest.mark.parametrize("closed, active", [
        ({"budget": None, "points_spent": 7}, {"name": "Sprint 31", "budget": None, "points_spent": 0}),
        ({"budget": 20, "points_spent": 20}, {"name": "Sprint 31", "budget": 20, "points_spent": 0}),
        ({"budget": 20, "points_spent": 3}, {"name": "Sprint 31", "budget": None, "points_spent": 0}),
        ({}, {"name": "Sprint 31", "budget": 20, "points_spent": 0}),
        ({"budget": 0, "points_spent": 0}, {"name": "Sprint 31", "budget": 0, "points_spent": 0}),
    ])
    def test_not_said_when_never_in_arrears(self, cli_runner, closed, active):
        result, _, _, _ = _close(cli_runner, {"name": "Sprint 30", "limbo": False, **closed}, active)
        assert result.exit_code == 0, result.output
        assert "Now active: 'Sprint 31'" in result.output
        assert "arrears" not in result.output

    def test_said_after_a_zero_budget_sprint_went_over(self, cli_runner):
        """Budget 0 is a budget (CHT-2035): one point over is arrears (PR #732 review, I2)."""
        result, _, _, _ = _close(
            cli_runner, {"name": "Sprint 30", "limbo": False, "budget": 0, "points_spent": 1},
            {"name": "Sprint 31", "budget": 0, "points_spent": 0},
        )
        assert result.exit_code == 0, result.output
        assert "CUR is no longer in arrears." in result.output

    @pytest.mark.parametrize("active", [
        {"name": "Sprint 31", "budget": None, "points_spent": 0},
        {"name": "Sprint 31", "budget": 20, "points_spent": 0},
    ])
    def test_said_when_the_closed_sprint_was_in_arrears(self, cli_runner, active):
        result, _, _, _ = _close(cli_runner, {"name": "Sprint 30", "limbo": False, "budget": 20, "points_spent": 21}, active)
        assert result.exit_code == 0, result.output
        assert "CUR is no longer in arrears." in result.output
