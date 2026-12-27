"""Looking at rituals: `ritual list`, `show`, `status` and `history`.
Answering them is in ritual_answers.py, setting them up in ritual_setup.py."""
import json as json_module
import sys

import click
from chaotic_mcp_tools.limbo import ONE_ANSWER, who_label
from rich.panel import Panel
from ..output import Fail
from ..markup import Markup, Table, esc, markup

from ..principals import principal_markup
from . import ritual_answers, ritual_setup
from .ritual_answers import _one_ticket, who_has_it_markup
from .shared import _client, _named, console, ritual_line_markup, print_ritual_prompt


#: How the note of a review that passed because no owner could answer it
#: begins (CHT-2456). Nobody approved it.
UNSEEN = "Nobody else looked at this"


def print_approval_note(attestation: dict, indent: str = "      ") -> None:
    """What the approver said, under a completed ritual (CHT-2359)."""
    if attestation.get("approval_note") and not attestation.get("approved_by") and attestation["approval_note"].startswith(UNSEEN):
        console.print(f"{esc(indent)}[yellow]{esc(attestation['approval_note'])}[/yellow]")
    elif attestation.get("approval_note"):
        who_markup = principal_markup(attestation.get("approver"), attestation.get("approved_by_name")) or "Someone"
        console.print(f"{esc(indent)}[green]Approved by {who_markup}:[/green] {esc(attestation['approval_note'])}")


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


def register(cli):
    """Register ritual commands on the CLI group."""

    @cli.group()
    def ritual():
        """Ritual management commands.

        Rituals are checkpoints someone must attest before work moves on.
        Each has a trigger: every_sprint rituals gate the sprint close
        (the sprint waits in limbo until they are attested); ticket_close
        and ticket_claim rituals gate closing or claiming a ticket. A
        ticket ritual can carry conditions so it applies only to some
        tickets, e.g. estimate 3 or more: see `ritual create --help`.
        """
        pass

    @ritual.command("list")
    @click.option("--pending", is_flag=True, help="Show only pending/incomplete rituals")
    @click.option("--ticket", "ticket_id", help="Show pending rituals for a specific ticket (e.g., CHT-123)")
    @click.option("--deleted", is_flag=True, help="Include deleted (inactive) rituals")
    @_main().require_project
    @_main().handle_error
    def ritual_list(pending, ticket_id, deleted):
        """List rituals and show limbo status."""
        m = _main()
        project_id = m.get_current_project()

        # JSON output mode
        if m.is_json_output():
            if ticket_id:
                issue = _client().get_issue_by_identifier(ticket_id)
                pending_rituals = _client().get_pending_issue_rituals(issue["id"])
                m.output_json(pending_rituals)
            else:
                status = _client().get_limbo_status(project_id)
                rituals = _client().get_rituals(project_id, include_inactive=deleted)
                result = {"limbo_status": status, "rituals": rituals}
                if pending:
                    result.pop("rituals")  # --pending: only show limbo status
                m.output_json(result)
            return

        # If --ticket is specified, show pending rituals for that ticket
        if ticket_id:
            issue = _client().get_issue_by_identifier(ticket_id)
            if not issue:
                raise Fail(f"Issue '{ticket_id}' not found.", "issue_not_found")
            pending_rituals = _client().get_pending_issue_rituals(issue["id"])
            rituals_list = pending_rituals.get("pending_rituals", [])
            if not rituals_list:
                console.print(f"[green]No pending rituals for {esc(ticket_id)}.[/green]")
                return
            console.print(f"\n[bold]Pending Rituals for {esc(ticket_id)}:[/bold]")
            for r in rituals_list:
                mode_markup = f"[dim]({esc(r.get('approval_mode', 'auto'))})[/dim]"
                if r.get("attestation"):
                    if r["attestation"].get("approved_at"):
                        console.print(f"  [green]\u2713[/green] {esc(r['name'])} {mode_markup}")
                    else:
                        console.print(f"  [yellow]\u23f3[/yellow] {esc(r['name'])} {mode_markup} - attested, pending approval")
                else:
                    console.print(f"  [red]\u25cb[/red] {esc(r['name'])} {mode_markup}")
                    print_ritual_prompt(r['prompt'])
            return

        status = _client().get_limbo_status(project_id)

        if status["in_limbo"]:
            console.print(Panel(
                "[yellow]Sprint is in LIMBO[/yellow]\n"
                f"{esc(ONE_ANSWER)}\n"
                "Run [bold]chaotic ritual pending[/bold] to see what to do next.",
                title="Limbo Status"
            ))

        if status["pending_rituals"]:
            console.print("\n[bold]Pending Sprint Rituals:[/bold]")
            for r in status["pending_rituals"]:
                mode_markup = f"[dim]({esc(who_label(r['approval_mode']))})[/dim]"
                if r.get("attestation"):
                    if r["attestation"].get("approved_at"):
                        console.print(f"  [green]\u2713[/green] {esc(r['name'])} {mode_markup}")
                    else:
                        console.print(f"  [yellow]\u23f3[/yellow] {esc(r['name'])} {mode_markup} - attested, pending approval")
                else:
                    has_markup = f" - {who_has_it_markup(r)}" if who_has_it_markup(r) else ""
                    console.print(f"  [red]\u25cb[/red] {esc(r['name'])} {mode_markup}{has_markup}")
                    print_ritual_prompt(r['prompt'])

        # Skip completed rituals if --pending flag is set
        if status["completed_rituals"] and not pending:
            console.print("\n[bold]Completed Sprint Rituals:[/bold]")
            for r in status["completed_rituals"]:
                console.print(f"  [green]\u2713[/green] {esc(r['name'])}")

        # Always show all configured rituals grouped by trigger type
        rituals = _client().get_rituals(project_id, include_inactive=deleted)
        if rituals:
            sprint_rituals = [r for r in rituals if r.get("trigger", "every_sprint") == "every_sprint"]
            ticket_close_rituals = [r for r in rituals if r.get("trigger") == "ticket_close"]
            ticket_claim_rituals = [r for r in rituals if r.get("trigger") == "ticket_claim"]

            if not status["pending_rituals"] and not status["completed_rituals"]:
                # Not in limbo, show all configured rituals
                if sprint_rituals:
                    console.print("\n[bold]Sprint-Close Rituals:[/bold]")
                    for r in sprint_rituals:
                        console.print(ritual_line_markup(r))
                        print_ritual_prompt(r['prompt'])

            if ticket_close_rituals:
                console.print("\n[bold]Ticket-Close Rituals:[/bold]")
                for r in ticket_close_rituals:
                    console.print(ritual_line_markup(r))
                    print_ritual_prompt(r['prompt'])
                console.print("  [dim]Use 'chaotic ritual attest <name> --ticket <issue>' to attest.[/dim]")

            if ticket_claim_rituals:
                console.print("\n[bold]Ticket-Claim Rituals:[/bold]")
                for r in ticket_claim_rituals:
                    console.print(ritual_line_markup(r))
                    print_ritual_prompt(r['prompt'])
                console.print("  [dim]Use 'chaotic ritual attest <name> --ticket <issue>' to attest.[/dim]")

        if not rituals:
            console.print("[yellow]No rituals configured for this project.[/yellow]")
            console.print("[dim]Create rituals with 'chaotic ritual create'.[/dim]")

    @ritual.command("show")
    @click.argument("ritual_name")
    @_main().require_project
    @_main().handle_error
    def ritual_show(ritual_name):
        """Show details for a specific ritual.

        RITUAL_NAME is the name of the ritual to inspect.
        """
        m = _main()
        project_id = m.get_current_project()

        # Find ritual by name, case-insensitive (include inactive so we can
        # show deleted ones too)
        rituals = _client().get_rituals(project_id, include_inactive=True)
        rit = _named(rituals, ritual_name, any_case=True)

        if m.is_json_output():
            m.output_json(rit)
            return

        # Header
        active_badge_markup = "" if rit.get("is_active", True) else " [red](deleted)[/red]"
        console.print(f"[bold]{esc(rit['name'])}[/bold]{active_badge_markup}")

        # Trigger
        trigger_desc = {
            "every_sprint": "Sprint close",
            "ticket_close": "Ticket close",
            "ticket_claim": "Ticket claim",
        }.get(rit.get("trigger", "every_sprint"), rit.get("trigger", "every_sprint"))
        console.print(f"  Trigger: {esc(trigger_desc)}")

        # Mode
        mode_desc = {
            "auto": "auto (anyone on the team, agent or person: one answer is enough)",
            "review": "review (anyone on the team answers, then it needs approval)",
            "gate": "gate (only a person)",
        }.get(rit.get("approval_mode", "auto"), rit.get("approval_mode", "auto"))
        console.print(f"  Mode: {esc(mode_desc)}")
        if rit.get("claim_before_approval"):
            console.print("  Claim before approval: yes (attesting is enough to claim; the ticket "
                          "cannot close until a human approves, and a rejection undoes the claim)")

        if rit.get("owner_review"):
            nobody = {"wait": "it waits for a team admin", "pass": "it passes, noted as not looked at, and so does any ticket without an owner"}
            console.print("  Owners answer: yes (whoever looks after the ticket's part, never whoever did the work; "
                          f"when nobody can, {esc(nobody.get(rit['owner_review'], rit['owner_review']))})")

        # Note required
        note_req = rit.get("note_required", True)
        console.print(f"  Note required: {esc('yes' if note_req else 'no')}")
        if rit.get("artifact"):
            console.print(f"  Artifact: {esc(rit['artifact'])} (attestations are bound to one)")

        # Prompt
        console.print(f"  Prompt: \"{esc(rit.get('prompt', ''))}\"")

        # Conditions
        conditions = rit.get("conditions")
        if conditions:
            console.print(f"  Conditions: {esc(json_module.dumps(conditions))}")

        # Group
        if rit.get("group_id"):
            groups = _client().get_ritual_groups(project_id)
            group = next((g for g in groups if g["id"] == rit["group_id"]), None)
            group_name = group["name"] if group else rit["group_id"][:8]
            console.print(f"  Group: {esc(group_name)}")
            if rit.get("weight") is not None:
                console.print(f"  Weight: {esc(rit['weight'])}")
            if rit.get("percentage") is not None:
                console.print(f"  Percentage: {esc(rit['percentage'])}%")

    @ritual.command("status")
    @click.argument("identifier", required=False)
    @click.option("--ticket", "ticket_id", help="Show ticket-level ritual status for an issue (e.g., CHT-123)")
    @_main().require_project
    @_main().handle_error
    def ritual_status(identifier, ticket_id):
        """Check limbo status or ticket ritual status.

        Without IDENTIFIER or --ticket: shows sprint limbo status.
        With IDENTIFIER or --ticket: shows ticket-level ritual status for that issue.

        Examples:
            chaotic ritual status CHT-123
            chaotic ritual status --ticket CHT-123
        """
        m = _main()
        project_id = m.get_current_project()

        effective_ticket_id = _one_ticket(identifier, ticket_id)

        if effective_ticket_id:
            # Show ticket-level ritual status
            effective_ticket_id = effective_ticket_id.strip()
            if not effective_ticket_id:
                raise click.UsageError("Ticket ID cannot be empty.")

            issue = _client().get_issue_by_identifier(effective_ticket_id)
            status = _client().get_pending_issue_rituals(issue["id"])
            if m.is_json_output():
                m.output_json(status)
                return
            pending = status.get("pending_rituals", [])
            completed = status.get("completed_rituals", [])

            if not pending and not completed:
                console.print(f"[dim]No ticket-level rituals configured for this project.[/dim]")
                return

            console.print(f"[bold]Ticket-level rituals for {esc(effective_ticket_id)}:[/bold]")

            for r in completed:
                console.print(f"  [green]\u2713[/green] {esc(r['name'])}")
                # Show attestation details for completed rituals
                if r.get("attestation"):
                    att = r["attestation"]
                    if att.get("note"):
                        console.print(f"      [dim]Note: {esc(att['note'])}[/dim]")
                    if att.get("attested_at"):
                        attested_date = att["attested_at"][:10]
                        console.print(f"      [dim]Attested: {esc(attested_date)}[/dim]")
                    print_approval_note(att)

            for r in pending:
                mode_markup = f"[dim]({esc(r['approval_mode'])})[/dim]"
                if r.get("attestation"):
                    if r["attestation"].get("approved_at"):
                        console.print(f"  [green]\u2713[/green] {esc(r['name'])} {mode_markup}")
                    else:
                        console.print(f"  [yellow]\u23f3[/yellow] {esc(r['name'])} {mode_markup} - pending approval")
                        # Show attestation note for pending approval
                        att = r["attestation"]
                        if att.get("note"):
                            console.print(f"      [dim]Note: {esc(att['note'])}[/dim]")
                else:
                    console.print(f"  [red]\u25cb[/red] {esc(r['name'])} {mode_markup}")
                    print_ritual_prompt(r['prompt'])

            if pending:
                console.print(f"\n[dim]Run 'chaotic ritual attest <name> --ticket {esc(effective_ticket_id)}' to attest.[/dim]")
        else:
            # Show sprint limbo status
            status = _client().get_limbo_status(project_id)
            if m.is_json_output():
                m.output_json(status)
                return

            if status["in_limbo"]:
                pending_count = len(status["pending_rituals"])
                console.print(f"[yellow]IN LIMBO[/yellow] - {esc(pending_count)} ritual(s) pending")
                for r in status["pending_rituals"]:
                    if r.get("attestation") and not r["attestation"].get("approved_at"):
                        console.print(f"  [yellow]\u23f3[/yellow] {esc(r['name'])} - pending approval")
                    else:
                        has_markup = f" - {who_has_it_markup(r)}" if who_has_it_markup(r) else ""
                        console.print(f"  [red]\u25cb[/red] {esc(r['name'])}{has_markup}")
            else:
                console.print("[green]Not in limbo[/green]")

    @ritual.command("history")
    @click.option("--limit", "-n", type=int, default=20, help="Number of entries to show (default: 20)")
    @_main().require_project
    @_main().handle_error
    def ritual_history(limit):
        """Show recent ritual attestation history."""
        m = _main()
        project_id = m.get_current_project()
        entries = _client().get_ritual_history(project_id, limit=limit)
        if m.is_json_output():
            m.output_json(entries)
            return

        if not entries:
            console.print("[dim]No attestation history found.[/dim]")
            return

        table = Table(title="Attestation History")
        table.add_column("Date", style="dim")
        table.add_column("Ritual")
        table.add_column("Type", style="dim")
        table.add_column("Context")
        table.add_column("Attested By")
        table.add_column("Status")
        table.add_column("Note", max_width=40)

        for entry in entries:
            # Format date
            date = entry["attested_at"][:10] if entry.get("attested_at") else "?"

            # Format trigger type
            trigger = entry.get("ritual_trigger", "")
            type_display = {"every_sprint": "Sprint", "ticket_close": "Close", "ticket_claim": "Claim"}.get(trigger, trigger)

            # Format context (sprint name or issue identifier)
            context = entry.get("sprint_name") or entry.get("issue_identifier") or ""

            # Format status
            if entry.get("rejected_at"):
                rejecter_markup = principal_markup(entry.get("rejecter"), entry.get("rejected_by_name", ""))
                status_markup = f"[red]Rejected[/red] by {rejecter_markup}"
            elif entry.get("approved_at"):
                approval_mode = entry.get("approval_mode", "auto")
                if approval_mode == "auto":
                    status_markup = "[green]Auto[/green]"
                elif not entry.get("approved_by") and (entry.get("approval_note") or "").startswith(UNSEEN):
                    status_markup = "[yellow]Let through[/yellow]"
                else:
                    approver_markup = principal_markup(entry.get("approver"), entry.get("approved_by_name", ""))
                    status_markup = f"[green]Approved[/green] by {approver_markup}"
            else:
                status_markup = "[yellow]Pending[/yellow]"

            # Free text, cut to 40 characters; markup.Table escapes it
            # after the cut, so the cut cannot split an escape sequence
            # (CHT-1606, CHT-1526).
            note = entry.get("rejection_note") or entry.get("note") or ""
            if entry.get("approval_note"):
                # Named: the row's own column is "Attested By" (CHT-2359).
                by = "" if entry["approval_note"].startswith(UNSEEN) else f"{entry.get('approved_by_name') or 'Approver'}: "
                note = f"{by}{entry['approval_note']}"
            note = note[:40]

            table.add_row(
                date,
                entry.get("ritual_name", "?"),
                type_display,
                context,
                markup(principal_markup(entry.get("attester"), entry.get("attested_by_name", "?"))),
                Markup(status_markup),
                note,
            )

        console.print(table)

    ritual_answers.register(ritual)
    ritual_setup.register(ritual)

    return ritual
