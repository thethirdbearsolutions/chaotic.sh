"""Inbox commands (CHT-1250).

`chaotic inbox` bare (no subcommand) lists entries -- same options as
`chaotic inbox list`, which is also kept as an explicit alias to match
every other resource group's `<noun> <verb>` shape (label list, ritual
attest, doc create, ...).
"""
import sys

import click
from chaotic_mcp_tools.shapes import INBOX_ANSWER_KINDS
from ..markup import Table, esc

from .shared import _client, console, page_hint


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


def _print_inbox_table(items):
    if not items:
        console.print("[yellow]Inbox is empty.[/yellow]")
        return

    table = Table(title="Inbox")
    table.add_column("ID", style="dim")
    table.add_column("Kind")
    table.add_column("Title")
    table.add_column("Source")
    table.add_column("Created")
    table.add_column("Read")

    for item in items:
        source = item.get("issue_identifier") or item.get("document_title") or ""
        table.add_row(
            (item["id"][:8] + "...") if item.get("id") else "",
            item.get("kind", ""),
            item.get("title", ""),
            source,
            (item.get("created_at") or "")[:19],
            "yes" if item.get("read_at") else "",
        )

    console.print(table)
    # A person's answer to something you asked: what they wrote, in full.
    # Under the table, where a narrow column cannot cut a URL (CHT-2359).
    for item in items:
        if item.get("kind") in INBOX_ANSWER_KINDS and item.get("body"):
            console.print(f"\n[bold]{esc(item.get('title') or '')}[/bold]", soft_wrap=True)
            console.print(esc(item["body"]), soft_wrap=True)


def _list_inbox(unread, limit, skip, before=None):
    m = _main()
    items = _client().get_inbox(
        m.get_current_team(), unread=unread, skip=skip, limit=limit, before=before,
    )
    flags = (["--unread"] if unread else []) + (["--limit", str(limit)] if limit != 50 else [])
    hint = page_hint("chaotic inbox", flags, items or [], limit, before)
    if m.is_json_output():
        m.output_json(items or [])
        return
    _print_inbox_table(items or [])
    if hint:
        # The full id: the table shortens it (CHT-1861).
        console.print(f"[dim]There may be older entries: {esc(hint)}[/dim]")


def register(cli):
    """Register inbox commands on the CLI group."""

    @cli.group(invoke_without_command=True)
    @click.option("--unread", is_flag=True, help="Show only unread entries")
    @click.option("--limit", "-n", type=int, default=50, help="Max entries to show")
    @click.option("--skip", type=int, default=0, help="Entries to skip (pagination)")
    @click.option("--before", default=None, metavar="ID",
                  help="Only entries older than this one: pass the last entry's id to see the next page.")
    @_main().json_option
    @_main().require_team
    @_main().handle_error
    @click.pass_context
    def inbox(ctx, unread, limit, skip, before):
        """Inbox: gates awaiting you, mentions, assignments, review requests.

        Bare `chaotic inbox` lists entries (same as `chaotic inbox list`).
        """
        if ctx.invoked_subcommand is not None:
            return
        _list_inbox(unread, limit, skip, before)

    @inbox.command("list")
    @click.option("--unread", is_flag=True, help="Show only unread entries")
    @click.option("--limit", "-n", type=int, default=50, help="Max entries to show")
    @click.option("--skip", type=int, default=0, help="Entries to skip (pagination)")
    @click.option("--before", default=None, metavar="ID",
                  help="Only entries older than this one: pass the last entry's id to see the next page.")
    @_main().json_option
    @_main().require_team
    @_main().handle_error
    def inbox_list(unread, limit, skip, before):
        """List inbox entries, newest first."""
        _list_inbox(unread, limit, skip, before)

    @inbox.command("mark-read")
    @click.argument("entry_id")
    @_main().json_option
    @_main().require_team
    @_main().handle_error
    @_main().json_result(lambda entry_id: _client().mark_inbox_read(entry_id))
    def inbox_mark_read(entry_id):
        """Mark a single inbox entry as read. ENTRY_ID is the full entry id
        (as shown, un-truncated, by `--json`; the table view truncates it
        for display only).
        """
        _client().mark_inbox_read(entry_id)
        console.print(f"[green]Marked {esc(entry_id)} as read.[/green]")

    @inbox.command("mark-all-read")
    @_main().json_option
    @_main().require_team
    @_main().handle_error
    def inbox_mark_all_read():
        """Mark every unread inbox entry (in the current team) as read."""
        m = _main()
        result = _client().mark_all_inbox_read(m.get_current_team())
        if m.is_json_output():
            m.output_json(result)
            return
        console.print(f"[green]Marked {esc(result.get('marked_count', 0))} entries as read.[/green]")

    return inbox
