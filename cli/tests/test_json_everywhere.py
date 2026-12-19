"""--json on every read command (CHT-1181).

A command that silently ignores --json breaks a script that pipes its
output into a JSON parser, so every command takes --json unless it is
listed below as one that has nothing to report as data.
"""
import json
from unittest.mock import MagicMock, patch

import click
import pytest


@pytest.fixture(autouse=True)
def mock_dependencies(patched_client, patched_auth, patched_project):
    yield


# Commands without --json, each for a reason: interactive or long-running
# (init, login, mcp, system logs), a local or server-side operation that
# manages the server rather than reading Chaotic data (use, set-key, every
# `system` command), or a write. Some of those writes return data and
# should take --json too (agent/auth keys create, epic/ritual create):
# CHT-2155. A new read command must take --json. Remove a name here when
# its command gains it.
WITHOUT_JSON = {
    "upgrade",
    "config set-session-identity", "config set-registrar-key-via", "config set-url",
    "profile create", "profile delete",
    "auth logout", "auth set-key", "auth clear-key",
    "auth keys create", "auth keys revoke", "auth connections revoke",
    "team use", "team remove-member", "team leave", "team role", "team cancel-invite",
    "project use", "project update",
    "label create", "label update", "label delete",
    "agent create", "agent delete", "agent keys create", "agent keys revoke",
    "epic create", "doc open", "issue open", "ticket open",
    "sprint close", "sprint update",
    "ritual attest", "ritual create", "ritual update", "ritual delete", "ritual restore",
    "ritual approve", "ritual reject", "ritual complete", "ritual force-clear",
    "ritual group create", "ritual group update", "ritual group delete",
    "mcp", "template delete",
    "system install", "system status", "system start", "system stop", "system reconfigure",
    "system logs", "system upgrade", "system backup",
    "system audit removed-members", "system audit shared-addresses",
    "system config list", "system config get", "system config set", "system config unset",
    "system config adopt", "system config check",
    # JSON-aware through the global flag (`chaotic --json init`), without
    # a subcommand --json of their own.
    "init", "quickstart", "auth signup", "auth login",
}


def _leaves(cmd, path=()):
    if isinstance(cmd, click.Group):
        for name, sub in cmd.commands.items():
            yield from _leaves(sub, path + (name,))
    else:
        yield " ".join(path), cmd


def test_every_command_takes_json_or_is_listed():
    from cli.main import cli

    leaves = dict(_leaves(cli))
    missing = sorted(
        name for name, cmd in leaves.items()
        if name not in WITHOUT_JSON and "json_output" not in [p.name for p in cmd.params]
    )
    assert not missing, f"commands ignoring --json: {missing}"
    stale = sorted(name for name in WITHOUT_JSON if name not in leaves or "json_output" in [p.name for p in leaves[name].params])
    assert not stale, f"WITHOUT_JSON lists commands that are gone or take --json: {stale}"


def _json(result):
    return json.loads(result.stdout)


class TestWhoami:
    def test_json_with_api_key(self, cli_runner):
        from cli.main import cli, client
        client.get_me = MagicMock(return_value={"name": "Ada", "email": "ada@example.com", "is_agent": True})
        with patch("cli.main.has_credential", return_value=True), \
             patch("cli.main.get_api_key", return_value="ck_abcdefghijklmnopqrstuvwxyz"):
            result = cli_runner.invoke(cli, ["whoami", "--json"])
        assert result.exit_code == 0, result.output
        data = _json(result)
        assert data["name"] == "Ada" and data["is_agent"] is True
        assert data["auth"] == {"method": "api_key", "key_prefix": "ck_abcdefghi"}
        assert "ck_abcdefghijklmnopqrstuvwxyz" not in result.stdout

    def test_global_flag_jwt(self, cli_runner):
        from cli.main import cli, client
        client.get_me = MagicMock(return_value={"name": "Bob", "email": "bob@example.com"})
        with patch("cli.main.has_credential", return_value=True):
            result = cli_runner.invoke(cli, ["--json", "whoami"])
        assert result.exit_code == 0, result.output
        assert _json(result)["auth"] == {"method": "jwt"}

    def test_not_authenticated_is_a_json_error(self, cli_runner):
        from cli.main import cli
        with patch("cli.main.has_credential", return_value=False):
            result = cli_runner.invoke(cli, ["whoami", "--json"])
        assert result.exit_code == 1
        assert _json(result)["error_code"] == "not_authenticated"


PENDING = {"name": "run-tests", "prompt": "Did you?", "approval_mode": "auto", "attestation": None}
ATTESTED = {"name": "design", "prompt": "Design?", "approval_mode": "review",
            "attestation": {"note": "x", "approved_at": None}}


class TestRitualPending:
    def test_ticket_json_names_next_and_keeps_exit_status(self, cli_runner):
        from cli.main import cli, client
        client.get_issue_by_identifier = MagicMock(return_value={"id": "i1"})
        client.get_pending_issue_rituals = MagicMock(return_value={"pending_rituals": [ATTESTED, PENDING]})
        result = cli_runner.invoke(cli, ["ritual", "pending", "APP-1", "--json"])
        assert result.exit_code == 1
        data = _json(result)
        assert data["ticket"] == "APP-1" and data["waiting"] is True
        assert data["next"]["name"] == "run-tests"
        assert [r["name"] for r in data["pending_rituals"]] == ["design", "run-tests"]

    def test_sprint_json_nothing_pending_exits_zero(self, cli_runner):
        from cli.main import cli, client
        client.get_limbo_status = MagicMock(return_value={"in_limbo": False, "pending_rituals": []})
        result = cli_runner.invoke(cli, ["--json", "ritual", "pending"])
        assert result.exit_code == 0, result.output
        assert _json(result) == {"ticket": None, "waiting": False, "next": None, "pending_rituals": []}

    def test_approved_next_exits_zero(self, cli_runner):
        from cli.main import cli, client
        approved = {**ATTESTED, "attestation": {"approved_at": "2026-01-01T00:00:00Z"}}
        client.get_limbo_status = MagicMock(return_value={"in_limbo": True, "pending_rituals": [approved]})
        result = cli_runner.invoke(cli, ["ritual", "pending", "--json"])
        assert result.exit_code == 0
        assert _json(result)["next"]["name"] == "design"


class TestRitualReads:
    def test_status_ticket_json(self, cli_runner):
        from cli.main import cli, client
        status = {"pending_rituals": [PENDING], "completed_rituals": []}
        client.get_issue_by_identifier = MagicMock(return_value={"id": "i1"})
        client.get_pending_issue_rituals = MagicMock(return_value=status)
        result = cli_runner.invoke(cli, ["ritual", "status", "APP-1", "--json"])
        assert result.exit_code == 0, result.output
        assert _json(result) == status

    def test_status_sprint_json(self, cli_runner):
        from cli.main import cli, client
        status = {"in_limbo": True, "pending_rituals": [PENDING], "completed_rituals": []}
        client.get_limbo_status = MagicMock(return_value=status)
        result = cli_runner.invoke(cli, ["--json", "ritual", "status"])
        assert result.exit_code == 0, result.output
        assert _json(result) == status

    def test_history_json(self, cli_runner):
        from cli.main import cli, client
        entries = [{"ritual_name": "run-tests", "attested_at": "2026-01-01T00:00:00Z"}]
        client.get_ritual_history = MagicMock(return_value=entries)
        result = cli_runner.invoke(cli, ["ritual", "history", "-n", "5", "--json"])
        assert result.exit_code == 0, result.output
        assert _json(result) == entries
        client.get_ritual_history.assert_called_once_with("test-project-123", limit=5)

    def test_group_list_json_carries_members(self, cli_runner):
        from cli.main import cli, client
        client.get_ritual_groups = MagicMock(return_value=[{"id": "g1", "name": "checks", "selection_mode": "random_one"}])
        client.get_rituals = MagicMock(return_value=[
            {"name": "lint", "group_id": "g1", "weight": 2.0, "percentage": None},
            {"name": "retro", "group_id": None},
        ])
        result = cli_runner.invoke(cli, ["ritual", "group", "list", "--json"])
        assert result.exit_code == 0, result.output
        assert _json(result) == [{"id": "g1", "name": "checks", "selection_mode": "random_one",
                                  "rituals": [{"name": "lint", "weight": 2.0, "percentage": None}]}]

    def test_group_list_json_empty(self, cli_runner):
        from cli.main import cli, client
        client.get_ritual_groups = MagicMock(return_value=[])
        result = cli_runner.invoke(cli, ["ritual", "group", "list", "--json"])
        assert result.exit_code == 0, result.output
        assert _json(result) == []


class TestBudget:
    def test_budget_shortcut_takes_json(self, cli_runner):
        from cli.main import cli, client
        sprint = {"id": "s1", "name": "Sprint 3", "budget": 20, "points_spent": 5}
        client.get_current_sprint = MagicMock(return_value=sprint)
        result = cli_runner.invoke(cli, ["budget", "--json"])
        assert result.exit_code == 0, result.output
        assert _json(result)["name"] == "Sprint 3"


class TestProfiles:
    def test_list_json(self, cli_runner):
        from cli.main import cli
        with patch("cli.main.list_profiles", return_value=["default", "ops"]), \
             patch("cli.main.non_file_profiles", return_value=[]), \
             patch("cli.main.profile_loads", return_value=True), \
             patch("cli.main.get_effective_profile", return_value="ops"):
            result = cli_runner.invoke(cli, ["profile", "list", "--json"])
        assert result.exit_code == 0, result.output
        assert _json(result) == [{"name": "default", "active": False, "readable": True},
                                 {"name": "ops", "active": True, "readable": True}]

    def test_show_json_masks_the_key(self, cli_runner):
        from cli.main import cli
        cfg = {"api_url": "http://localhost:24267/api", "api_key": "ck_secretsecretsecret1234",
               "current_team": "t1"}
        with patch("cli.main.list_profiles", return_value=["ops"]), \
             patch("cli.main.load_global_config", return_value=cfg):
            result = cli_runner.invoke(cli, ["profile", "show", "ops", "--json"])
        assert result.exit_code == 0, result.output
        data = _json(result)
        assert data["auth"] == {"method": "api_key", "key_masked": "ck_secre...1234"}
        assert data["current_team"] == "t1"
        assert "secretsecret" not in result.stdout

    def test_show_missing_is_a_json_error(self, cli_runner):
        from cli.main import cli
        with patch("cli.main.list_profiles", return_value=[]), \
             patch("cli.main.non_file_profiles", return_value=[]):
            result = cli_runner.invoke(cli, ["profile", "show", "nope", "--json"])
        assert result.exit_code == 1
        assert _json(result)["error_code"] == "profile_not_found"

    def test_current_json_never_prints_the_token(self, cli_runner):
        from cli.main import cli
        with patch("cli.main.get_effective_profile", return_value="default"), \
             patch("cli.main.get_profile", return_value=None), \
             patch("cli.main.load_config", return_value={"token": "eyJsecret"}):
            result = cli_runner.invoke(cli, ["profile", "current", "--json"])
        assert result.exit_code == 0, result.output
        data = _json(result)
        assert data["auth"] == {"method": "jwt"} and data["source"] == "default"
        assert "eyJsecret" not in result.stdout


class TestPreconditionErrorsAreJson:
    """A missing login, team or project answers --json with one JSON
    object on stdout, as other failures do (CHT-1181)."""

    def test_no_project(self, cli_runner):
        from cli.main import cli
        with patch("cli.main.get_current_project", return_value=None), \
             patch("cli.main.default_project", return_value=None, create=True):
            result = cli_runner.invoke(cli, ["budget", "--json"])
        assert result.exit_code == 1
        assert json.loads(result.stdout)["error_code"] == "no_project"

    def test_no_team(self, cli_runner):
        from cli.main import cli
        with patch("cli.main.get_current_team", return_value=None), \
             patch("cli.main._default_scope", new=lambda: None):
            result = cli_runner.invoke(cli, ["--json", "ritual", "group", "list"])
        assert result.exit_code == 1
        assert json.loads(result.stdout)["error_code"] == "no_team"

    def test_not_authenticated(self, cli_runner):
        from cli.main import cli
        with patch("cli.main.has_credential", return_value=False):
            result = cli_runner.invoke(cli, ["ritual", "history", "--json"])
        assert result.exit_code == 1
        assert json.loads(result.stdout)["error_code"] == "not_authenticated"


class TestReviewFollowUps:
    """From the PR review: paths that left stdout empty or untested."""

    def test_all_attested_but_unapproved_still_waits(self, cli_runner):
        from cli.main import cli, client
        client.get_limbo_status = MagicMock(return_value={"in_limbo": True, "pending_rituals": [ATTESTED]})
        result = cli_runner.invoke(cli, ["ritual", "pending", "--json"])
        assert result.exit_code == 1
        data = _json(result)
        assert data["waiting"] is True and data["next"]["name"] == "design"

    def test_ritual_status_blank_ticket_is_a_json_usage_error(self, cli_runner):
        from cli.main import cli
        result = cli_runner.invoke(cli, ["ritual", "status", "  ", "--json"])
        assert result.exit_code == 2
        assert _json(result)["error_code"] == "usage_error"

    def test_transactions_with_no_active_sprint_is_an_empty_list(self, cli_runner):
        from cli.main import cli, client
        client.get_sprints = MagicMock(return_value=[])
        result = cli_runner.invoke(cli, ["sprint", "transactions", "--json"])
        assert result.exit_code == 0, result.output
        assert _json(result) == []

    def test_template_export_json(self, cli_runner):
        from cli.main import cli
        doc = {"name": "starter", "rituals": []}
        with patch("cli.commands.template_cmd._resolve_template", return_value={"id": "t1"}), \
             patch("cli.commands.template_cmd._template_to_doc", return_value=doc):
            result = cli_runner.invoke(cli, ["--json", "template", "export", "starter"])
        assert result.exit_code == 0, result.output
        assert _json(result) == doc

    def test_budget_text_still_prints(self, cli_runner):
        from cli.main import cli, client
        client.get_current_sprint = MagicMock(return_value={"id": "s1", "name": "Sprint 3", "budget": 20, "points_spent": 5})
        result = cli_runner.invoke(cli, ["budget"])
        assert result.exit_code == 0, result.output
        assert "Sprint 3" in result.output
        with pytest.raises(ValueError):
            json.loads(result.stdout)

    def test_profile_list_global_flag(self, cli_runner):
        from cli.main import cli
        with patch("cli.main.list_profiles", return_value=["default"]), \
             patch("cli.main.non_file_profiles", return_value=[]), \
             patch("cli.main.profile_loads", return_value=True), \
             patch("cli.main.get_effective_profile", return_value="default"):
            result = cli_runner.invoke(cli, ["--json", "profile", "list"])
        assert result.exit_code == 0, result.output
        assert _json(result) == [{"name": "default", "active": True, "readable": True}]

    def test_template_export_to_a_file_says_where(self, cli_runner, tmp_path):
        from cli.main import cli
        out = tmp_path / "t.yaml"
        with patch("cli.commands.template_cmd._resolve_template", return_value={"id": "t1"}), \
             patch("cli.commands.template_cmd._template_to_doc", return_value={"name": "starter"}):
            result = cli_runner.invoke(cli, ["template", "export", "starter", "-o", str(out), "--json"])
        assert result.exit_code == 0, result.output
        assert _json(result) == {"name": "starter", "path": str(out)}
        assert out.read_text().strip()
