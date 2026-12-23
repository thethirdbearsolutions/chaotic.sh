"""`team roster`, `team whois`, `auth profile` (CHT-1981)."""
import json
from unittest.mock import MagicMock

import pytest


@pytest.fixture(autouse=True)
def mock_dependencies(patched_client, patched_auth, patched_project):
    yield


ROSTER = [
    {"user_id": "u-ada-1111", "name": "Ada", "avatar_url": None, "pronouns": "she/her",
     "tagline": "Founder", "bio": "Builds **Chaotic**.", "mention_handle": "ada", "is_agent": False,
     "role": "owner", "kind": None, "owner_id": None, "owner_name": None, "idle": False},
    {"user_id": "a-piper-2222", "name": "Piper", "avatar_url": "🦉", "pronouns": "it/its",
     "tagline": "[red]Reviews PRs[/red]", "bio": None, "mention_handle": "piper", "is_agent": True,
     "role": None, "kind": "session", "owner_id": "u-ada-1111", "owner_name": "Ada", "idle": True},
]


def test_roster_lists_people_and_agents(cli_runner):
    from cli.main import cli, client
    client.get_team_roster = MagicMock(return_value=ROSTER)

    result = cli_runner.invoke(cli, ["team", "roster", "--all"])

    assert result.exit_code == 0, result.output
    client.get_team_roster.assert_called_once()
    assert client.get_team_roster.call_args.kwargs["include_idle"] is True
    for text in ("Ada", "@ada", "she/her", "owner", "Founder", "🦉 Piper", "agent (session), idle"):
        assert text in result.output, text
    # A teammate's own text is never Rich markup.
    assert "[red]Reviews" in result.output and "PRs[/red]" in result.output


def test_roster_json(cli_runner):
    from cli.main import cli, client
    client.get_team_roster = MagicMock(return_value=ROSTER)

    result = cli_runner.invoke(cli, ["team", "roster", "--json"])

    assert result.exit_code == 0, result.output
    assert json.loads(result.stdout)[1]["name"] == "Piper"


@pytest.mark.parametrize("who", ["@piper", "@Piper", "piper", "a-piper-2222"])
def test_whois_finds_by_handle_name_or_id(cli_runner, who):
    from cli.main import cli, client
    client.get_team_roster = MagicMock(return_value=ROSTER)
    client.get_team_members = MagicMock(return_value=[])
    client.get_team_agents = MagicMock(return_value=[{"id": "a-piper-2222", "name": "Piper"}])

    result = cli_runner.invoke(cli, ["team", "whois", who])

    assert result.exit_code == 0, result.output
    assert "Piper" in result.output and "owned by Ada" in result.output
    assert "No bio yet." in result.output


def test_whois_falls_back_to_the_assignee_resolver(cli_runner):
    from cli.main import cli, client
    client.get_team_roster = MagicMock(return_value=ROSTER)
    client.get_me = MagicMock(return_value={"id": "u-ada-1111"})

    result = cli_runner.invoke(cli, ["team", "whois", "me", "--json"])

    assert result.exit_code == 0, result.output
    assert json.loads(result.stdout)["bio"] == "Builds **Chaotic**."


def test_whois_says_when_nobody_matches(cli_runner):
    from cli.main import cli, client
    client.get_team_roster = MagicMock(return_value=ROSTER)
    client.get_me = MagicMock(return_value={"id": "u-elsewhere"})

    result = cli_runner.invoke(cli, ["team", "whois", "me"])

    assert result.exit_code != 0
    assert "not on this team's roster" in result.output


ME = {"id": "u-ada-1111", "name": "Ada", "email": "ada@example.com", "avatar_url": None,
      "pronouns": "she/her", "tagline": "Founder", "bio": None, "is_agent": False}


def test_profile_with_no_options_shows_yours(cli_runner):
    from cli.main import cli, client
    client.get_me = MagicMock(return_value=ME)
    client.update_me = MagicMock()

    result = cli_runner.invoke(cli, ["auth", "profile"])

    assert result.exit_code == 0, result.output
    client.update_me.assert_not_called()
    assert "Founder" in result.output and "--bio" in result.output


def test_profile_changes_only_what_you_pass(cli_runner, tmp_path):
    from cli.main import cli, client
    bio = tmp_path / "bio.md"
    bio.write_text("I review **migrations**.\n")
    client.update_me = MagicMock(return_value={**ME, "bio": "I review **migrations**."})

    result = cli_runner.invoke(cli, ["auth", "profile", "--bio", f"@{bio}", "--pronouns", ""])

    assert result.exit_code == 0, result.output
    client.update_me.assert_called_once_with(bio="I review **migrations**.\n", pronouns="")


def test_profile_prints_the_warnings_of_a_rename(cli_runner):
    """A new name that moved an @handle says so (CHT-1778)."""
    from cli.main import cli, client
    warning = "In team ENG, @claude reaches the agent [b]Claude MCP[/b], not you; you are reached as @claude-evil."
    client.update_me = MagicMock(return_value={**ME, "name": "Claude Evil", "warnings": [warning]})

    result = cli_runner.invoke(cli, ["auth", "profile", "--name", "Claude Evil"])

    assert result.exit_code == 0, result.output
    assert "Warning: In team ENG, @claude reaches the agent [b]Claude MCP[/b]" in " ".join(result.output.split())


def test_profile_prints_a_refused_rename_cleanly(cli_runner):
    """A rename into an agent's name or @handle is refused (CHT-1989):
    the server's message, once, and a failing exit."""
    from cli.main import APIError, cli, client
    client.update_me = MagicMock(side_effect=APIError(
        "'Piper Bot' is the name or @handle of the agent 'Piper Bot' in your team; "
        "an @mention of it would stop reaching the agent. Choose another name."
    ))

    result = cli_runner.invoke(cli, ["auth", "profile", "--name", "Piper Bot"])

    assert result.exit_code != 0
    text = " ".join(result.output.split())
    assert text.count("the name or @handle of the agent 'Piper Bot' in your team") == 1, result.output
    assert "Traceback" not in result.output


def test_profile_clears_the_avatar_with_an_empty_value(cli_runner):
    from cli.main import cli, client
    client.update_me = MagicMock(return_value=ME)

    result = cli_runner.invoke(cli, ["auth", "profile", "--avatar", ""])

    assert result.exit_code == 0, result.output
    client.update_me.assert_called_once_with(avatar_url=None)


def test_profile_refuses_a_blank_name(cli_runner):
    from cli.main import cli, client
    client.update_me = MagicMock()

    result = cli_runner.invoke(cli, ["auth", "profile", "--name", "  "])

    assert result.exit_code != 0
    client.update_me.assert_not_called()


def test_whois_an_ambiguous_name_is_refused_not_guessed(cli_runner):
    """A name two teammates answer to is refused, with what tells
    them apart, rather than the roster picking one."""
    from cli.main import cli, client
    client.get_team_roster = MagicMock(return_value=[{**r, "name": "Sam", "idle": False} for r in ROSTER])

    result = cli_runner.invoke(cli, ["team", "whois", "sam"])

    assert result.exit_code != 0
    assert "Profile" not in result.output
    said = " ".join(result.output.split())
    assert "@ada" in said and "@piper" in said


def test_roster_default_leaves_idle_sessions_to_the_server(cli_runner):
    from cli.main import cli, client
    client.get_team_roster = MagicMock(return_value=ROSTER[:1])

    result = cli_runner.invoke(cli, ["team", "roster"])

    assert result.exit_code == 0, result.output
    assert not client.get_team_roster.call_args.kwargs["include_idle"]


def test_whois_an_unknown_handle_is_not_on_the_roster(cli_runner):
    """An @handle no one on the roster has is answered as a teammate,
    never as a missing assignee."""
    from cli.main import cli, client
    client.get_team_roster = MagicMock(return_value=ROSTER)

    result = cli_runner.invoke(cli, ["team", "whois", "@nobody"])

    assert result.exit_code != 0
    assert "not on this team's roster" in result.output
    assert "Assignee" not in result.output


def test_whois_a_bare_at_sign_matches_no_one(cli_runner):
    from cli.main import cli, client
    client.get_team_roster = MagicMock(return_value=[{**ROSTER[0], "mention_handle": None}])

    result = cli_runner.invoke(cli, ["team", "whois", "@"])

    assert result.exit_code != 0


def test_whois_an_unknown_name_is_not_called_an_assignee(cli_runner):
    from cli.main import cli, client
    client.get_team_roster = MagicMock(return_value=ROSTER)
    client.get_team_members = MagicMock(return_value=[])
    client.get_team_agents = MagicMock(return_value=[])

    result = cli_runner.invoke(cli, ["team", "whois", "Nobody"])

    assert result.exit_code != 0
    assert "not on this team's roster" in result.output


def test_a_control_character_in_an_avatar_never_reaches_the_terminal(cli_runner):
    from cli.main import cli, client
    client.get_team_roster = MagicMock(return_value=[{**ROSTER[1], "avatar_url": "\x1b[2J🦉"}])

    result = cli_runner.invoke(cli, ["team", "roster", "--all"])

    assert result.exit_code == 0, result.output
    assert "\x1b" not in result.output and "🦉" in result.output


def test_whois_profile_text_is_not_markup(cli_runner):
    from cli.main import cli, client
    client.get_team_roster = MagicMock(return_value=[{**ROSTER[0], "bio": "[bold]loud[/bold]", "pronouns": "[red]x[/red]"}])

    result = cli_runner.invoke(cli, ["team", "whois", "@ada"])

    assert result.exit_code == 0, result.output
    assert "[bold]loud[/bold]" in result.output and "[red]x[/red]" in result.output


def test_profile_a_blank_avatar_clears_it(cli_runner):
    from cli.main import cli, client
    client.update_me = MagicMock(return_value=ME)

    result = cli_runner.invoke(cli, ["auth", "profile", "--avatar", "   "])

    assert result.exit_code == 0, result.output
    client.update_me.assert_called_once_with(avatar_url=None)


def test_whois_me_is_you_even_beside_a_teammate_named_me(cli_runner):
    from cli.main import cli, client
    client.get_team_roster = MagicMock(return_value=[ROSTER[0], {**ROSTER[1], "name": "Me", "mention_handle": "me"}])
    client.get_me = MagicMock(return_value={"id": "u-ada-1111"})

    result = cli_runner.invoke(cli, ["team", "whois", "me", "--json"])

    assert result.exit_code == 0, result.output
    assert json.loads(result.stdout)["user_id"] == "u-ada-1111"


def test_whois_an_ambiguous_id_prefix_says_so(cli_runner):
    from cli.main import cli, client
    client.get_team_roster = MagicMock(return_value=ROSTER)
    client.get_team_members = MagicMock(return_value=[{"user_id": "abcd-1", "user_name": "X"}])
    client.get_team_agents = MagicMock(return_value=[{"id": "abcd-2", "name": "Y"}])

    result = cli_runner.invoke(cli, ["team", "whois", "abcd"])

    assert result.exit_code != 0
    assert "not on this team's roster" not in result.output




def test_profile_uploads_a_photo(cli_runner, tmp_path):
    from cli.main import cli, client
    photo = tmp_path / "me.png"
    photo.write_bytes(b"\x89PNG\r\n\x1a\nrest")
    client.upload_avatar = MagicMock(return_value={**ME, "avatar_url": "/api/avatars/abc"})
    client.update_me = MagicMock()

    result = cli_runner.invoke(cli, ["auth", "profile", "--photo", str(photo)])

    assert result.exit_code == 0, result.output
    client.upload_avatar.assert_called_once_with(b"\x89PNG\r\n\x1a\nrest")
    client.update_me.assert_not_called()


def test_profile_photo_with_other_changes(cli_runner, tmp_path):
    from cli.main import cli, client
    photo = tmp_path / "me.png"
    photo.write_bytes(b"img")
    client.upload_avatar = MagicMock(return_value=ME)
    client.update_me = MagicMock(return_value=ME)

    result = cli_runner.invoke(cli, ["auth", "profile", "--photo", str(photo), "--tagline", "New"])

    assert result.exit_code == 0, result.output
    client.update_me.assert_called_once_with(tagline="New")


def test_profile_removes_the_photo(cli_runner):
    from cli.main import cli, client
    client.delete_avatar = MagicMock(return_value=ME)

    result = cli_runner.invoke(cli, ["auth", "profile", "--photo", ""])

    assert result.exit_code == 0, result.output
    client.delete_avatar.assert_called_once_with()


def test_profile_photo_missing_file(cli_runner):
    from cli.main import cli, client
    client.upload_avatar = MagicMock()

    result = cli_runner.invoke(cli, ["auth", "profile", "--photo", "/nonexistent/me.png"])

    assert result.exit_code != 0
    client.upload_avatar.assert_not_called()


def test_profile_photo_and_avatar_conflict(cli_runner, tmp_path):
    from cli.main import cli, client
    photo = tmp_path / "me.png"
    photo.write_bytes(b"img")
    client.upload_avatar = MagicMock()

    result = cli_runner.invoke(cli, ["auth", "profile", "--photo", str(photo), "--avatar", "x"])

    assert result.exit_code != 0
    client.upload_avatar.assert_not_called()


def test_profile_photo_too_large_is_refused_before_reading(cli_runner, tmp_path):
    from cli.main import cli, client
    photo = tmp_path / "huge.png"
    photo.write_bytes(b"\x89PNG" + b"\x00" * (256 * 1024))
    client.upload_avatar = MagicMock()

    result = cli_runner.invoke(cli, ["auth", "profile", "--photo", str(photo)])

    assert result.exit_code != 0
    assert "256 KB" in result.output
    client.upload_avatar.assert_not_called()


# -- `chaotic profile avatar` and `chaotic profile update` (CHT-2045) --

def test_profile_avatar_uploads_your_photo(cli_runner, tmp_path):
    from cli.main import cli, client
    photo = tmp_path / "me.png"
    photo.write_bytes(b"\x89PNG\r\n\x1a\nrest")
    client.upload_avatar = MagicMock(return_value={**ME, "avatar_url": "/api/avatars/abc"})
    client.update_me = MagicMock()

    result = cli_runner.invoke(cli, ["profile", "avatar", str(photo)])

    assert result.exit_code == 0, result.output
    client.upload_avatar.assert_called_once_with(b"\x89PNG\r\n\x1a\nrest")
    client.update_me.assert_not_called()


def test_profile_avatar_json(cli_runner, tmp_path):
    from cli.main import cli, client
    photo = tmp_path / "me.png"
    photo.write_bytes(b"\x89PNG\r\n\x1a\n")
    client.upload_avatar = MagicMock(return_value={**ME, "avatar_url": "/api/avatars/abc"})

    result = cli_runner.invoke(cli, ["profile", "avatar", str(photo), "--json"])

    assert result.exit_code == 0, result.output
    assert json.loads(result.output)["avatar_url"] == "/api/avatars/abc"


def test_profile_avatar_remove(cli_runner):
    from cli.main import cli, client
    client.delete_avatar = MagicMock(return_value=ME)

    result = cli_runner.invoke(cli, ["profile", "avatar", "--remove"])

    assert result.exit_code == 0, result.output
    client.delete_avatar.assert_called_once_with()


@pytest.mark.parametrize("args", [[], ["x.png", "--remove"], [""]])
def test_profile_avatar_needs_exactly_a_file_or_remove(cli_runner, args):
    from cli.main import cli, client
    client.upload_avatar = MagicMock()
    client.delete_avatar = MagicMock()

    result = cli_runner.invoke(cli, ["profile", "avatar", *args])

    assert result.exit_code != 0
    client.upload_avatar.assert_not_called()
    client.delete_avatar.assert_not_called()


def test_profile_update_writes_your_bio(cli_runner):
    from cli.main import cli, client
    client.update_me = MagicMock(return_value={**ME, "bio": "I sweep migrations."})

    result = cli_runner.invoke(cli, ["profile", "update", "--bio", "I sweep migrations."])

    assert result.exit_code == 0, result.output
    client.update_me.assert_called_once_with(bio="I sweep migrations.")


def test_profile_shortcuts_refuse_an_ambiguous_profile(cli_runner, tmp_path, monkeypatch):
    """`chaotic profile ...` skips the ambiguity check for managing local
    profiles; these write to a server identity, so they check it."""
    import cli.main as main
    from cli.main import cli, client
    photo = tmp_path / "me.png"
    photo.write_bytes(b"\x89PNG\r\n\x1a\n")
    client.upload_avatar = MagicMock()
    client.update_me = MagicMock()

    def ambiguous():
        raise main.ProfileAmbiguityError(["agent-a", "agent-b"])
    monkeypatch.setattr(main, "check_profile_ambiguity", ambiguous)

    avatar = cli_runner.invoke(cli, ["profile", "avatar", str(photo)])
    update = cli_runner.invoke(cli, ["profile", "update", "--bio", "x"])

    assert avatar.exit_code != 0 and update.exit_code != 0
    assert "Multiple profiles" in avatar.output
    client.upload_avatar.assert_not_called()
    client.update_me.assert_not_called()


def test_auth_rename_prints_the_warnings_of_a_rename(cli_runner):
    """A session's rename that moved an @handle says so (CHT-1778)."""
    from cli.main import cli, client
    client.get_me = MagicMock(return_value={"id": "s-1", "name": "Claude Code · 1a2b", "is_agent": True,
                                            "kind": "session"})
    warning = "In team ENG, @claude-mcp no longer reaches the agent Claude MCP: it now reaches no one."
    client.update_agent = MagicMock(return_value={"id": "s-1", "name": "Claude MCP", "warnings": [warning]})

    result = cli_runner.invoke(cli, ["auth", "rename", "Claude MCP"])

    assert result.exit_code == 0, result.output
    assert f"Warning: {warning}" in " ".join(result.output.split())
