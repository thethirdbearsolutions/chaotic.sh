"""CHT-2186: ritual conditions shown in `ritual list` and `ritual create`,
`ritual pending --ticket`, and conditions refused on a sprint ritual by
`ritual update` as `ritual create` already does."""
from unittest.mock import MagicMock

import pytest


@pytest.fixture(autouse=True)
def mock_dependencies(patched_client, patched_auth, patched_project):
    yield


NOT_IN_LIMBO = {"in_limbo": False, "pending_rituals": [], "completed_rituals": []}


def _ritual(name, trigger, conditions=None):
    return {"id": f"id-{name}", "name": name, "prompt": "Do it.", "trigger": trigger,
            "approval_mode": "auto", "note_required": True, "is_active": True,
            "conditions": conditions}


class TestListShowsConditions:
    def test_a_ticket_rituals_conditions_are_on_its_line(self, cli_runner):
        from cli.main import cli, client
        client.get_limbo_status = MagicMock(return_value=NOT_IN_LIMBO)
        client.get_rituals = MagicMock(return_value=[
            _ritual("big-review", "ticket_close", {"estimate__gte": 3}),
            _ritual("tests", "ticket_close"),
        ])
        result = cli_runner.invoke(cli, ["ritual", "list"])
        assert result.exit_code == 0, result.output
        line = next(l for l in result.output.splitlines() if "big-review" in l)
        assert '[when: {"estimate__gte": 3}]' in line
        plain = next(l for l in result.output.splitlines() if "• tests" in l)
        assert "when:" not in plain

    def test_markup_in_a_condition_value_is_shown_as_typed(self, cli_runner):
        from cli.main import cli, client
        client.get_limbo_status = MagicMock(return_value=NOT_IN_LIMBO)
        client.get_rituals = MagicMock(return_value=[
            _ritual("tagged", "ticket_close", {"labels__contains": "[red]x"}),
        ])
        result = cli_runner.invoke(cli, ["ritual", "list"])
        assert '"labels__contains": "[red]x"' in result.output


class TestCreateAndUpdateShowConditions:
    def test_create_says_which_tickets_it_applies_to(self, cli_runner):
        from cli.main import cli, client
        client.get_limbo_status = MagicMock(return_value=NOT_IN_LIMBO)
        client.create_ritual = MagicMock(return_value=_ritual(
            "big-review", "ticket_close", {"estimate__gte": 3}))
        result = cli_runner.invoke(cli, [
            "ritual", "create", "big-review", "Review it.", "--trigger", "ticket_close",
            "--conditions", '{"estimate__gte": 3}'])
        assert result.exit_code == 0, result.output
        assert 'Applies only to tickets matching: {"estimate__gte": 3}' in result.output

    def test_create_without_conditions_says_nothing_extra(self, cli_runner):
        from cli.main import cli, client
        client.get_limbo_status = MagicMock(return_value=NOT_IN_LIMBO)
        client.create_ritual = MagicMock(return_value=_ritual("r", "ticket_close"))
        result = cli_runner.invoke(cli, ["ritual", "create", "r", "Do.", "--trigger", "ticket_close"])
        assert result.exit_code == 0, result.output
        assert "Applies only" not in result.output

    def test_update_refuses_conditions_on_a_sprint_ritual(self, cli_runner):
        from cli.main import cli, client
        client.get_rituals = MagicMock(return_value=[_ritual("retro", "every_sprint")])
        client.update_ritual = MagicMock()
        result = cli_runner.invoke(cli, [
            "ritual", "update", "retro", "--conditions", '{"estimate__gte": 3}'])
        assert result.exit_code == 1
        assert "sprint ritual" in result.output
        client.update_ritual.assert_not_called()

    def test_update_may_clear_conditions_on_a_sprint_ritual(self, cli_runner):
        from cli.main import cli, client
        client.get_rituals = MagicMock(return_value=[_ritual("retro", "every_sprint", {"estimate__gte": 3})])
        client.update_ritual = MagicMock(return_value=_ritual("retro", "every_sprint"))
        result = cli_runner.invoke(cli, ["ritual", "update", "retro", "--conditions", "{}"])
        assert result.exit_code == 0, result.output
        # A sprint ritual is not about tickets: no "applies to" line.
        assert "Applies" not in result.output

    def test_update_shows_the_new_conditions(self, cli_runner):
        from cli.main import cli, client
        client.get_rituals = MagicMock(return_value=[_ritual("big", "ticket_close")])
        client.update_ritual = MagicMock(return_value=_ritual("big", "ticket_close", {"priority__in": ["high"]}))
        result = cli_runner.invoke(cli, ["ritual", "update", "big", "--conditions", '{"priority__in": ["high"]}'])
        assert result.exit_code == 0, result.output
        assert 'Applies only to tickets matching: {"priority__in": ["high"]}' in result.output


class TestPendingTicketOption:
    def _pending(self, cli_runner, *args):
        from cli.main import cli, client
        client.get_issue_by_identifier = MagicMock(return_value={"id": "issue-1", "identifier": "ENG-1"})
        client.get_pending_issue_rituals = MagicMock(return_value={"pending_rituals": []})
        return cli_runner.invoke(cli, ["ritual", "pending", *args]), client

    def test_ticket_option_works_like_the_argument(self, cli_runner):
        by_option, client = self._pending(cli_runner, "--ticket", "ENG-1")
        assert by_option.exit_code == 0, by_option.output
        client.get_issue_by_identifier.assert_called_once_with("ENG-1")
        by_arg, _ = self._pending(cli_runner, "ENG-1")
        assert by_arg.output == by_option.output

    def test_both_naming_the_same_ticket_is_fine(self, cli_runner):
        result, _ = self._pending(cli_runner, "ENG-1", "--ticket", "ENG-1")
        assert result.exit_code == 0, result.output

    def test_two_different_tickets_is_a_usage_error(self, cli_runner):
        result, client = self._pending(cli_runner, "ENG-1", "--ticket", "ENG-2")
        assert result.exit_code == 2
        assert "different tickets" in result.output
        client.get_issue_by_identifier.assert_not_called()

    def test_the_same_ticket_in_another_case_is_fine(self, cli_runner):
        result, _ = self._pending(cli_runner, "eng-1", "--ticket", "ENG-1")
        assert result.exit_code == 0, result.output


class TestStatusTicketConflict:
    def test_status_refuses_two_different_tickets_too(self, cli_runner):
        from cli.main import cli, client
        client.get_issue_by_identifier = MagicMock()
        result = cli_runner.invoke(cli, ["ritual", "status", "ENG-1", "--ticket", "ENG-2"])
        assert result.exit_code == 2
        assert "different tickets" in result.output
        client.get_issue_by_identifier.assert_not_called()


class TestReviewFollowUps:
    """PR #721 review."""

    def test_a_ritual_without_a_trigger_is_refused_conditions(self, cli_runner):
        from cli.main import cli, client
        rit = _ritual("old", None)
        rit.pop("trigger")
        client.get_rituals = MagicMock(return_value=[rit])
        client.update_ritual = MagicMock()
        result = cli_runner.invoke(cli, ["ritual", "update", "old", "--conditions", '{"estimate__gte": 3}'])
        assert result.exit_code == 1
        client.update_ritual.assert_not_called()

    def test_clearing_a_ticket_rituals_conditions_says_every_ticket(self, cli_runner):
        from cli.main import cli, client
        client.get_rituals = MagicMock(return_value=[_ritual("big", "ticket_close", {"estimate__gte": 3})])
        client.update_ritual = MagicMock(return_value={"name": "big"})
        result = cli_runner.invoke(cli, ["ritual", "update", "big", "--conditions", "{}"])
        assert result.exit_code == 0, result.output
        assert "Applies to every ticket" in result.output

    def test_an_answer_without_conditions_still_shows_what_was_set(self, cli_runner):
        from cli.main import cli, client
        client.get_rituals = MagicMock(return_value=[_ritual("big", "ticket_close")])
        client.update_ritual = MagicMock(return_value={"name": "big"})
        result = cli_runner.invoke(cli, ["ritual", "update", "big", "--conditions", '{"estimate__gte": 3}'])
        assert 'Applies only to tickets matching: {"estimate__gte": 3}' in result.output

    def test_sprint_rituals_show_no_conditions_and_deleted_comes_first(self, cli_runner):
        from cli.main import cli, client
        client.get_limbo_status = MagicMock(return_value=NOT_IN_LIMBO)
        gone = _ritual("gone", "ticket_claim", {"estimate__gte": 3})
        gone["is_active"] = False
        client.get_rituals = MagicMock(return_value=[_ritual("retro", "every_sprint", {"estimate__gte": 3}), gone])
        result = cli_runner.invoke(cli, ["ritual", "list", "--deleted"])
        assert result.exit_code == 0, result.output
        retro = next(l for l in result.output.splitlines() if "retro" in l)
        assert "when:" not in retro
        gone_line = next(l for l in result.output.splitlines() if "gone" in l)
        assert gone_line.index("[deleted]") < gone_line.index("[when:")

    def test_control_characters_are_escaped(self, cli_runner):
        from cli.commands.shared import conditions_text
        assert "\\u202e" in conditions_text({"labels__contains": "a\u202eb"})

    def test_an_empty_ticket_option_is_a_usage_error(self, cli_runner):
        from cli.main import cli
        result = cli_runner.invoke(cli, ["ritual", "pending", "--ticket", ""])
        assert result.exit_code == 2

    def test_the_ticket_is_sent_trimmed(self, cli_runner):
        from cli.main import cli, client
        client.get_issue_by_identifier = MagicMock(return_value={"id": "issue-1"})
        client.get_pending_issue_rituals = MagicMock(return_value={"pending_rituals": []})
        result = cli_runner.invoke(cli, ["ritual", "pending", " eng-1 ", "--ticket", "ENG-1"])
        assert result.exit_code == 0, result.output
        client.get_issue_by_identifier.assert_called_once_with("eng-1")
