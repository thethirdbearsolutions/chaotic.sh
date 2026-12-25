"""Every command is either reached by an MCP tool, or says why not (CHT-2700).

Rooms shipped on the command line with no way in for an agent that has only
the MCP tools, and nobody noticed until the first one was used. So a new
command fails here until it is on one of these lists. That needn't mean a
new tool: the list of tools has a size limit (e2e/test_mcp_cost.py), and an
argument on a tool that is there, or a reason, will often do.
"""
import click

from chaotic_mcp_tools.expected import EXPECTED_TOOLS
from cli.main import cli

# Tool: the commands whose job it does, comma-separated.
REACHED = {
    "activity_recent": "activity, comments",
    "doc_create": "doc create",
    "doc_link": "doc link",
    "doc_list": "doc list",
    "doc_revisions": "doc history",
    "doc_unlink": "doc unlink",
    "doc_update": "doc update",
    "doc_view": "doc show, doc view, doc get, doc read",
    "inbox_list": "inbox, inbox list",
    "inbox_mark_all_read": "inbox mark-all-read",
    "inbox_mark_read": "inbox mark-read",
    "issue_attach": "issue attach",
    "issue_block": "issue block",
    "issue_comment": "issue comment",
    "issue_create": "issue create, epic create",
    "issue_list": "issue list, issue mine, issue search, epic list, sprint issues",
    "issue_move": "issue rehome",
    "issue_ready": "issue ready",
    "issue_relations": "issue relations",
    "issue_revisions": "issue history",
    "issue_start": "issue start, issue claim",
    "issue_unblock": "issue unblock",
    "issue_update": (
        "issue update, issue assign, issue move, issue close, issue complete, issue cancel, issue wontfix, "
        "issue escalate, issue deescalate, issue duplicate"  # the relation is issue_block's
    ),
    "issue_view": "issue show, issue view, issue get, issue comments, issue sub-issues, epic show",
    "label_list": "label list",
    "owner_for": "owner for",
    "owner_list": "owner list, owner show",
    "owner_set": "owner set, owner clear",
    "owner_tell": "owner tell",
    "pace_set": "pace",
    "profile_update": "auth profile, profile update",
    "project_list": "project list, project show",
    "quota_report": "quota, quota report",
    "ritual_attest": "ritual attest",
    "ritual_claim": "ritual claim, ritual release",
    "ritual_complete": "ritual complete",
    "ritual_list": "ritual list, ritual show",
    "ritual_pending": "ritual pending, ritual status, issue rituals",
    "ritual_reject": "ritual reject",
    "room": "room list, room join, room say, room leave",
    "sprint_add": "sprint add",
    "sprint_close": "sprint close",
    "sprint_current": "sprint current, sprint status, sprint create, budget",
    "sprint_list": "sprint list, sprint show",
    "sprint_remove": "sprint remove",
    "sprint_transactions": "sprint transactions",
    "team_member": "team whois, auth whoami, whoami, me",
    "team_roster": "team roster, team members, agent list",
}

# Why no tool does it: the commands, comma-separated. `system *` is every
# command in that group, for a group where no command could ever need one.
NOT_REACHED = {
    "it is about the machine it runs on, or the CLI itself":
        "system *, config *, upgrade, mcp, init, quickstart, status, doc open, issue open, "
        "profile create, profile current, profile delete, profile list, profile show, profile avatar, "
        "project use, team use",
    "it is about who is signed in, and a connection signs in by itself":
        "auth login, auth logout, auth signup, auth verify-email, auth set-key, auth clear-key, auth rename, "
        "auth change-email, auth change-password, auth keys *, auth connections *, agent register, agent keys *, "
        "wake, sleep",
    "it waits, and a tool call has to answer at once":
        "await *",
    "it sets up or runs a team, which people do":
        "agent create, agent deactivate, agent delete, agent reactivate, agent update, "
        "team create, team list, team show, team activity, team accept-invite, team cancel-invite, team invite, "
        "team invitations, team invitation-code, team leave, team remove-member, team role, team transfer-ownership, "
        "project create, project update, project attachments, project clear-attachments, "
        "ritual create, ritual update, ritual delete, ritual restore, ritual group *, template *, "
        "sprint update, sprint budget, label create, label update, label delete",
    "only a person decides it":
        "ritual approve, ritual force-clear",
    "it destroys something, which an agent can ask a person to do":
        "issue delete, issue comment-delete, issue attachment-delete, doc delete, doc comment-delete",
    "whoever opened the room does it, on the command line (CHT-2655)":
        "room open, room end",
    # Agents could use these; `doc comment` is CHT-2751. Move one up when a tool does it.
    "nothing does yet":
        "doc comment, doc comment-edit, issue comment-edit, issue attachments, issue attachment-download, "
        "ritual history",
}


def _commands(group, path=()):
    """Every command as typed, and each group that does something by itself.
    `ticket` is `issue` under another name."""
    for name, command in group.commands.items():
        if command is group.commands.get("issue") and name != "issue":
            continue
        here = (*path, name)
        if isinstance(command, click.Group):
            if command.invoke_without_command:
                yield " ".join(here)
            yield from _commands(command, here)
        else:
            yield " ".join(here)


def _listed():
    return [c.strip() for text in (*REACHED.values(), *NOT_REACHED.values()) for c in text.split(",")]


def _covers(entry, command):
    return command.startswith(entry[:-1]) if entry.endswith(" *") else command == entry


def test_every_command_has_a_tool_or_a_reason():
    unsaid = [c for c in _commands(cli) if not any(_covers(e, c) for e in _listed())]
    assert not unsaid, (
        f"{unsaid}: can an agent that has only the MCP tools do this? Put each beside the tool that does it "
        "(REACHED), or beside the reason none does (NOT_REACHED)."
    )


def test_nothing_listed_is_gone_or_said_twice():
    commands = list(_commands(cli))
    for entry in _listed():
        assert any(_covers(entry, c) for c in commands), f"no such command: {entry}"
    twice = [c for c in commands if sum(_covers(e, c) for e in _listed()) > 1]
    assert not twice


def test_the_tools_named_exist():
    assert set(REACHED) <= set(EXPECTED_TOOLS)
