"""Every command group prints server text as text (CHT-1596).

A title, name or message from the server is free text. Printed as Rich
markup, a `[/red]` in one raised MarkupError mid-print and a
`[link=...]` in one became a hidden terminal hyperlink. One
representative command per group is fed both and must print them back
verbatim, escaped once (no stray backslash). test_markup_guard.py keeps
the rest of the source in line; test_markup_escaping.py covers the show
commands and the shared helpers.
"""
from unittest.mock import MagicMock, patch

import pytest
from rich.console import Console

CLOSE = "Fix [/red] crash"
LINK = "[link=https://example.com]x[/link]"
PAYLOADS = pytest.mark.parametrize("payload", [CLOSE, LINK], ids=["close-tag", "link"])


@pytest.fixture
def deps(patched_client, patched_auth, patched_project):
    """A mocked client and a console wide enough that no cell wraps."""
    from cli.commands import shared
    with patch.object(shared.console, "_stdout_console", Console(width=250)):
        yield


def _person(name):
    return {"id": "u1", "name": name, "is_agent": False}


def _issue(payload, **extra):
    return {"id": "i1", "identifier": "ENG-1", "title": payload, "status": "todo", "priority": "high",
            "issue_type": "task", "estimate": None, "sprint_id": None, "project_id": "p1",
            "description": None, **extra}


# Each setup takes a MagicMock client and the payload, and returns the
# command line (plus any patches of cli.main it needs).

def _issue_comment(client, payload):
    client.get_issue_by_identifier.return_value = _issue(payload)
    client.create_comment.return_value = {"id": "c1", "warnings": [payload]}
    return ["issue", "comment", "ENG-1", "looks good"], {}


def _ritual_list(client, payload):
    client.get_limbo_status.return_value = {"in_limbo": False, "pending_rituals": [], "completed_rituals": []}
    client.get_rituals.return_value = [{
        "id": "r1", "name": payload, "prompt": "Check it", "trigger": "ticket_close",
        "approval_mode": "auto", "group_name": payload, "is_active": True,
    }]
    return ["ritual", "list"], {}


def _sprint_list(client, payload):
    client.get_sprints.return_value = [{
        "id": "s1", "name": payload, "status": "active", "budget": 10, "points_spent": 1,
        "activated_at": None, "closed_at": None,
    }]
    return ["sprint", "list"], {}


def _project_list(client, payload):
    client.get_projects.return_value = [{"id": "p1", "key": "ENG", "name": payload, "issue_count": 1}]
    return ["project", "list"], {}


def _team_show(client, payload):
    client.get_team.return_value = {"id": "t1", "key": "ENG", "name": payload, "description": payload}
    return ["team", "show"], {}


def _label_create(client, payload):
    client.create_label.return_value = {"id": "l1-abcdef", "name": payload, "color": "#fff"}
    return ["label", "create", payload], {}


def _doc_list(client, payload):
    client.get_documents.return_value = [{
        "id": "d1-123456789", "title": payload, "icon": None, "project_id": None, "sprint_id": None,
        "author": _person(payload), "author_name": payload, "updated_at": "2026-10-14T10:00:00Z",
        "created_at": "2026-10-14T10:00:00Z",
    }]
    return ["doc", "list"], {}


def _epic_show(client, payload):
    client.get_issue_by_identifier.return_value = _issue(payload, issue_type="epic")
    client.get_sub_issues.return_value = [_issue(payload, identifier="ENG-2")]
    return ["epic", "show", "ENG-1"], {}


def _template_show(client, payload):
    client.get_templates.return_value = [{
        "id": "tp1", "name": "starter", "description": payload,
        "body": {"sections": {"rituals": [{"name": payload, "trigger": "ticket_close", "prompt": payload}],
                              "settings": {"default_sprint_budget": payload}}},
    }]
    return ["template", "show", "starter"], {}


def _agent_list(client, payload):
    client.get_team_agents.return_value = [{
        "id": "a1-123456789", "name": payload, "kind": "agent", "is_active": True, "idle": False,
        "parent_user_name": payload, "agent_project_id": "p1", "agent_project_name": payload,
        "created_at": "2026-10-14T10:00:00Z",
    }]
    return ["agent", "list"], {}


def _profile_list(client, payload):
    # Profile names are local file names, not server text, but the same rule holds.
    return ["profile", "list"], {"list_profiles": MagicMock(return_value=["default", payload])}


def _inbox(client, payload):
    client.get_inbox.return_value = [{
        "id": "e1-123456789", "kind": "mention", "title": payload, "issue_identifier": None,
        "document_title": payload, "created_at": "2026-10-14T10:00:00Z", "read_at": None,
    }]
    return ["inbox"], {}


def _config_show(client, payload):
    return ["config", "show"], {"get_api_url": MagicMock(return_value=f"https://{payload}/api")}


def _status(client, payload):
    client.get_me.return_value = {"id": "u1", "name": payload, "email": "alice@example.com", "is_agent": False}
    client.get_team.return_value = {"id": "t1", "key": "ENG", "name": payload}
    client.get_project.return_value = {"id": "p1", "key": "ENG", "name": payload}
    client.get_pending_approvals.return_value = []
    client.get_current_sprint.return_value = None
    return ["status"], {"has_credential": MagicMock(return_value=True)}


SETUPS = {
    "issue comment": _issue_comment,
    "ritual list": _ritual_list,
    "sprint list": _sprint_list,
    "project list": _project_list,
    "team show": _team_show,
    "label create": _label_create,
    "doc list": _doc_list,
    "epic show": _epic_show,
    "template show": _template_show,
    "agent list": _agent_list,
    "profile list": _profile_list,
    "inbox": _inbox,
    "config show": _config_show,
    "status": _status,
}


@PAYLOADS
@pytest.mark.parametrize("setup", list(SETUPS.values()), ids=list(SETUPS))
def test_each_group_prints_server_text_verbatim(cli_runner, deps, setup, payload):
    import cli.main
    client = MagicMock()
    args, main_patches = setup(client, payload)
    with patch.multiple(cli.main, client=client, **main_patches):
        result = cli_runner.invoke(cli.main.cli, args)
    assert result.exception is None or isinstance(result.exception, SystemExit), repr(result.exception)
    assert result.exit_code == 0, result.output
    assert payload in result.output, result.output
    # Escaped twice, a bracket would print with its backslash.
    assert "\\[" not in result.output, result.output


@pytest.mark.parametrize("url", [
    "http://[::1]:24267/cli-auth?state=x",
    f"https://example.com/{LINK}",
    "https://example.com/a]b",
], ids=["ipv6", "link", "bracket"])
def test_init_prints_the_auth_url_as_a_link(url):
    """`chaotic init` prints the browser URL as a hyperlink. Built as
    `[link={esc(url)}]` markup, an IPv6 host's `[` or any `]` ended the
    tag early and the `[/link]` raised MarkupError."""
    from cli import main
    out = Console(record=True, width=250, color_system="truecolor", force_terminal=True)
    with patch.object(main.console, "_stdout_console", out):
        main.print_link(url)
    linked = [s.style for s in out._record_buffer if s.style and s.style.link]
    assert [style.link for style in linked] == [url]
    # Styled as Rich highlights a URL in plain text (PR #632 review 1).
    assert linked[0].underline and linked[0].color.name == "bright_blue"
    assert out.export_text() == f"{url}\n"


def test_a_url_with_control_characters_is_not_made_a_link():
    """PR #632 review 6: Rich writes a link target into the terminal's
    hyperlink escape sequence as is, so ESC in one could retitle or
    restyle the terminal. Shown without them, and not as a link."""
    from cli import main
    out = Console(record=True, width=250, color_system="truecolor", force_terminal=True)
    with patch.object(main.console, "_stdout_console", out):
        main.print_link("https://example.com/\x1b]0;owned\x07x")
    assert not [s for s in out._record_buffer if s.style and s.style.link]
    assert out.export_text() == "https://example.com/]0;ownedx\n"
