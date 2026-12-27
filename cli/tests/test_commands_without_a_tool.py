"""Every command is either reached by an MCP tool, or says why not (CHT-2700).

Rooms shipped on the command line with no way in for an agent that has only
the MCP tools, and nobody noticed until the first one was used. So a new
command fails here until it is on one of these lists. That needn't mean a
new tool: the list of tools has a size limit (e2e/test_mcp_cost.py), and an
argument on a tool that is there, or a reason, will often do.

A line here is about the command, not each of its options: a new option
isn't noticed.
"""
import click

from chaotic_mcp_tools.expected import EXPECTED_TOOLS
from cli.main import cli

# Tool: the commands whose job it does, comma-separated. What it leaves out of
# one is in PARTLY.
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
    "issue_view": "issue show, issue view, issue get, issue comments, issue attachments, issue sub-issues, epic show",
    "label_list": "label list",
    "owner_for": "owner for",
    "owner_list": "owner list, owner show",
    "owner_set": "owner set, owner add, owner remove, owner clear",
    "owner_tell": "owner tell",
    "pace_set": "pace",
    "profile_update": "auth profile, auth rename, profile update, profile avatar",
    "project_list": "project list, project show",
    "quota_report": "quota, quota report",
    "ritual_attest": "ritual attest",
    "ritual_claim": "ritual claim, ritual release",
    "ritual_complete": "ritual complete, ritual approve",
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

# Command: what an agent with only the MCP tools still can't do.
PARTLY = {
    "comments": "activity_recent cuts each to 200 characters, and has no text of a document's",
    "doc create": "no sprint",
    "doc list": "no sprint",
    "doc update": "no sprint",
    "owner add": "keeping the rest: owner_set takes the whole list",
    "owner remove": "keeping the rest: owner_set takes the whole list",
    "project show": "not the attachment space used",
    "quota": "reading it alone: issue_ready and issue_start show it",
    "ritual approve": "a sprint's: a person does that",
    "ritual release": "an admin freeing somebody else's claim",
    "room join": "coming in without a word: `say` brings you in, reading doesn't",
    "room list": "those that ended, and what each settled",
    "team members": "no email addresses",
    "whoami": "not which key you use",
}

# Why no tool does it: the commands, comma-separated. `system *` is every
# command in that group, for a group where no command could ever need one.
NOT_REACHED = {
    "it is about the machine it runs on, or the CLI itself":
        "system *, config *, upgrade, mcp, init, quickstart, status, doc open, issue open, "
        "profile create, profile current, profile delete, profile list, profile show, "
        "project use, team use",
    "it is about who is signed in, and a connection signs in by itself":
        "auth login, auth logout, auth signup, auth verify-email, auth set-key, auth clear-key, "
        "auth change-email, auth change-password, auth keys *, auth connections *, agent register, agent keys *, "
        "wake, sleep",
    "it waits, and a tool call has to answer at once":
        "await me, await issue, await issues, await doc, await docs, await project, await team, await sprint, "
        "await ritual, await rituals",
    "it sets up or runs a team or a project, which is left to people on purpose":
        "agent create, agent deactivate, agent delete, agent reactivate, agent update, "
        "team create, team activity, team accept-invite, team cancel-invite, team invite, "
        "team invitations, team invitation-code, team leave, team remove-member, team role, team transfer-ownership, team update, "
        "project create, project update, project clear-attachments, "
        "ritual create, ritual update, ritual delete, ritual restore, "
        "ritual group create, ritual group update, ritual group delete, ritual group list, "
        "template apply, template create, template delete, template export, template import, template install, "
        "template list, template show, "
        "label update, label delete",
    "only a team admin may":
        "ritual force-clear",
    "it destroys something, which an agent can ask a person to do":
        "issue delete, issue comment-delete, issue attachment-delete, doc delete, doc comment-delete, crew disband",
    # Agents could use these; `doc comment` is CHT-2751. Move one up when a tool does it.
    "nothing does yet":
        "doc comment, doc comment-edit, issue comment-edit, issue attachment-download, ritual history, "
        "room open, room end, label create, sprint update, sprint budget, project attachments, team list, team show, "
        "crew list, crew show, crew create, crew add, crew remove, crew update",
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
        "(REACHED, with what it leaves out in PARTLY), or beside the reason none does (NOT_REACHED). If one "
        "should and doesn't, put it under 'nothing does yet' and file a ticket."
    )


def test_nothing_listed_is_gone_or_said_twice():
    commands = list(_commands(cli))
    for entry in _listed():
        assert any(_covers(entry, c) for c in commands), f"no such command: {entry}"
    twice = [c for c in commands if sum(_covers(e, c) for e in _listed()) > 1]
    assert not twice


def test_the_tools_named_exist():
    assert set(REACHED) <= set(EXPECTED_TOOLS)


def test_what_is_partly_reached_is_reached():
    assert set(PARTLY) <= {c.strip() for text in REACHED.values() for c in text.split(",")}
