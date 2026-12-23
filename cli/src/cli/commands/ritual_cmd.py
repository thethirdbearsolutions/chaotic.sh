"""Ritual management commands."""
import json as json_module
import sys

import click
from chaotic_mcp_tools.constants import AWAITING_APPROVAL_NEXT, AWAITING_APPROVAL_NEXT_SPRINT
from rich.markup import escape
from rich.panel import Panel
from ..markup import Markup, Table, esc, markup

from ..principals import principal_markup
from .shared import _client, console, ritual_line_markup, print_ritual_prompt, resolve_content_value, resolve_document_id, conditions_text


def print_approval_note(attestation: dict, indent: str = "      ") -> None:
    """What the approver said, under a completed ritual (CHT-2359)."""
    if attestation.get("approval_note"):
        who_markup = principal_markup(attestation.get("approver"), attestation.get("approved_by_name")) or "Someone"
        console.print(f"{esc(indent)}[green]Approved by {who_markup}:[/green] {esc(attestation['approval_note'])}")


def print_note_outcome(approval: dict, note: str | None) -> None:
    """Whether the note given with an approval was kept: a server from
    before CHT-2359 approves and silently drops it."""
    if not note:
        return
    if not (approval or {}).get("approval_note"):
        console.print("[yellow]This server is too old to keep a note with an approval: it was approved, "
                      "but your note was not saved. Post it with `chaotic issue comment`.[/yellow]")
        return
    console.print("[dim]Your note is saved with the approval.[/dim]")


def print_rejection(rejection: dict) -> None:
    """The reason a human sent this ritual back (CHT-1606), shown before
    the attester is asked to attest again."""
    who_markup = principal_markup(rejection.get("rejecter"), rejection.get("rejected_by_name")) or "Someone"
    console.print(f"\n[red]\u2717 Rejected by {who_markup}:[/red] {escape(rejection.get('note') or '')}")


# How ritual conditions read, for every surface that sets them (CHT-1459).
# Semantics: RitualService._evaluate_conditions.
CONDITIONS_HELP = (
    "JSON conditions a ticket must meet for this ticket_close/ticket_claim ritual to apply, "
    "e.g. '{\"estimate__gte\": 3, \"issue_type__in\": [\"bug\", \"feature\"]}'. "
    "Keys are field__operator: fields estimate, priority, issue_type, status, labels; "
    "operators eq, in (a list), gte and lte (estimate only, and include the value), "
    "contains (labels: a name, or a list the ticket must have all of), isnull (true/false). "
    "All conditions must hold (AND; there is no OR). "
    "A ticket with no estimate fails estimate__gte/lte; match it with '{\"estimate__isnull\": true}' "
    "in a second ritual."
)


def _read_prompt_file(path: str) -> str:
    """The prompt in --prompt-file PATH, or stdin for "-" (CHT-2190). Read
    exactly, bar trailing newlines (a file or heredoc ends with one, a
    typed prompt doesn't). Empty is refused, naming where it came from."""
    if path == "-":
        if sys.stdin.isatty():
            click.echo("Reading the prompt from stdin; end it with Ctrl-D.", err=True)
        text, source = sys.stdin.read(), "stdin"
    else:
        try:
            with open(path, encoding="utf-8") as f:
                text = f.read()
        except UnicodeDecodeError as exc:
            raise click.UsageError(f"Could not read --prompt-file {path!r}: not valid UTF-8 text ({exc})")
        except OSError as exc:
            raise click.UsageError(f"Could not read --prompt-file {path!r}: {exc.strerror or exc}")
        source = repr(path)
    text = text.rstrip("\n")
    if not text.strip():
        raise click.UsageError(f"The prompt read from {source} is empty.")
    return text


def _one_ticket(argument, option):
    """The ticket named by TICKET_ID or --ticket. Both may be given when
    they name the same ticket (keys compare case-insensitively, as the
    server reads them); two different tickets are a usage error (CHT-2186)."""
    if option is not None and not option.strip():
        raise click.UsageError("--ticket needs a ticket, e.g. --ticket ENG-1.")
    if argument is not None and not argument.strip():
        raise click.UsageError("TICKET_ID is blank; give a ticket, e.g. ENG-1.")
    argument = argument.strip() if argument else argument
    option = option.strip() if option else option
    if argument and option and argument.upper() != option.upper():
        raise click.UsageError(
            f"TICKET_ID '{argument}' and --ticket '{option}' name different tickets; give one.")
    return argument or option


def _parse_conditions(conditions: str) -> dict:
    """The --conditions JSON, or a ClickException (exit 1; a JSON error
    under --json, CHT-2155)."""
    try:
        parsed = json_module.loads(conditions)
    except json_module.JSONDecodeError as e:
        raise click.ClickException(f"--conditions is not valid JSON ({e.msg}): {conditions}") from e
    if not isinstance(parsed, dict):
        raise click.ClickException(f"--conditions must be a JSON object, e.g. '{{\"estimate__gte\": 3}}': {conditions}")
    return parsed


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


def _next_pending(rituals_list):
    """The ritual `ritual pending` names: the first one not yet attested,
    else the first one (attested, awaiting approval or approved)."""
    for candidate in rituals_list:
        if not candidate.get("attestation"):
            return candidate
    return rituals_list[0] if rituals_list else None


def _pending_json(ticket_id, rituals_list):
    """`ritual pending --json` (CHT-1181): the same answer and exit status
    as the text output, as one JSON object on stdout."""
    nxt = _next_pending(rituals_list)
    approved = nxt is not None and nxt.get("attestation") and nxt["attestation"].get("approved_at")
    waiting = not (nxt is None or approved)
    # "waiting" says what the exit status says, for a caller that reads
    # only the JSON.
    _main().output_json({"ticket": ticket_id, "waiting": waiting, "next": nxt,
                         "pending_rituals": rituals_list})
    raise SystemExit(1 if waiting else 0)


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
    @_main().json_option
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
                console.print(f"[red]Issue '{esc(ticket_id)}' not found.[/red]")
                raise SystemExit(1)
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
                "Complete pending rituals to continue.\n"
                "Run [bold]chaotic ritual pending[/bold] to see what to do next.",
                title="Limbo Status"
            ))

        if status["pending_rituals"]:
            console.print("\n[bold]Pending Sprint Rituals:[/bold]")
            for r in status["pending_rituals"]:
                mode_markup = f"[dim]({esc(r['approval_mode'])})[/dim]"
                if r.get("attestation"):
                    if r["attestation"].get("approved_at"):
                        console.print(f"  [green]\u2713[/green] {esc(r['name'])} {mode_markup}")
                    else:
                        console.print(f"  [yellow]\u23f3[/yellow] {esc(r['name'])} {mode_markup} - attested, pending approval")
                else:
                    console.print(f"  [red]\u25cb[/red] {esc(r['name'])} {mode_markup}")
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
    @_main().json_option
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
        rit = next((r for r in rituals if r["name"].lower() == ritual_name.lower()), None)

        if not rit:
            console.print(f"[red]Ritual '{esc(ritual_name)}' not found.[/red]")
            console.print("Run `chaotic ritual list` to see available rituals.")
            raise SystemExit(1)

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
            "auto": "Auto (agent clears immediately)",
            "review": "Review (agent attests, human approves)",
            "gate": "Gate (human only)",
        }.get(rit.get("approval_mode", "auto"), rit.get("approval_mode", "auto"))
        console.print(f"  Mode: {esc(mode_desc)}")
        if rit.get("claim_before_approval"):
            console.print("  Claim before approval: yes (attesting is enough to claim; the ticket "
                          "cannot close until a human approves, and a rejection undoes the claim)")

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

    @ritual.command("pending")
    @click.argument("ticket_id", required=False)
    @click.option("--ticket", "ticket_option",
                  help="The ticket to show pending rituals for, the same as TICKET_ID (e.g., CHT-123)")
    @_main().json_option
    @_main().require_project
    @_main().handle_error
    def ritual_pending(ticket_id, ticket_option):
        """Show the next ritual you need to complete.

        Without arguments, shows the next pending sprint ritual (during limbo).
        With a TICKET_ID argument, shows the next pending ticket ritual.

        With --json: {"ticket", "waiting", "next", "pending_rituals"},
        where "next" is the ritual the text output names (null when none is
        pending). The exit status is the same as without --json: 1 while a
        ritual still waits on an attestation or an approval ("waiting").
        """
        m = _main()
        project_id = m.get_current_project()
        # `--ticket` as `ritual attest` and `ritual status` take it (CHT-2186).
        ticket_id = _one_ticket(ticket_id, ticket_option)

        if ticket_id:
            issue = _client().get_issue_by_identifier(ticket_id)
            if not issue:
                raise click.ClickException(f"Issue '{ticket_id}' not found.")
            pending_rituals = _client().get_pending_issue_rituals(issue["id"])
            rituals_list = pending_rituals.get("pending_rituals", [])
            if m.is_json_output():
                _pending_json(ticket_id, rituals_list)
            if not rituals_list:
                console.print(f"[green]No pending rituals for {esc(ticket_id)}.[/green]")
                return
            # Find first un-attested ritual
            r = None
            for candidate in rituals_list:
                if not candidate.get("attestation"):
                    r = candidate
                    break
            if not r:
                # All attested — show first (pending approval or approved)
                r = rituals_list[0]
            mode_markup = f"[dim]({esc(r.get('approval_mode', 'auto'))})[/dim]"
            if r.get("attestation"):
                if r["attestation"].get("approved_at"):
                    console.print(f"[green]\u2713[/green] {esc(r['name'])} {mode_markup} - approved")
                    return
                else:
                    console.print(f"[yellow]\u23f3[/yellow] {esc(r['name'])} {mode_markup} - attested, pending approval")
                    raise SystemExit(1)
            else:
                rejection = r.get("last_rejection")
                if rejection and not rejection.get("superseded_at"):
                    print_rejection(rejection)
                console.print(f"\n[bold]Next pending ritual for {esc(ticket_id)}:[/bold] {esc(r['name'])} {mode_markup}")
                print_ritual_prompt(r['prompt'])
                console.print(f"\n  [dim]Usage: chaotic ritual attest {esc(r['name'])} --ticket {esc(ticket_id)} --note @FILE (Markdown; or --note - for stdin)[/dim]")
                raise SystemExit(1)
        else:
            status = _client().get_limbo_status(project_id)
            pending_rituals = status.get("pending_rituals", [])
            if m.is_json_output():
                _pending_json(None, pending_rituals)
            if not pending_rituals:
                console.print("[green]No pending sprint rituals.[/green]")
                return
            # Find first un-attested ritual
            next_r = None
            for r in pending_rituals:
                if not r.get("attestation"):
                    next_r = r
                    break
            if not next_r:
                # All attested — show first (pending approval or approved)
                next_r = pending_rituals[0]
            mode_markup = f"[dim]({esc(next_r.get('approval_mode', 'auto'))})[/dim]"
            if next_r.get("attestation"):
                if next_r["attestation"].get("approved_at"):
                    console.print(f"[green]\u2713[/green] {esc(next_r['name'])} {mode_markup} - approved")
                    return
                else:
                    console.print(f"[yellow]\u23f3[/yellow] {esc(next_r['name'])} {mode_markup} - attested, pending approval")
                    raise SystemExit(1)
            else:
                console.print(f"\n[bold]Next pending ritual:[/bold] {esc(next_r['name'])} {mode_markup}")
                print_ritual_prompt(next_r['prompt'])
                console.print(f"\n  [dim]Usage: chaotic ritual attest {esc(next_r['name'])} --note @FILE (Markdown; or --note - for stdin)[/dim]")
                raise SystemExit(1)

    @ritual.command("attest")
    @click.argument("ritual_name")
    @click.option("--note", "--notes", help="Your answer to the ritual's prompt, rendered as Markdown (required by default; error shows ritual prompt if omitted). For a multi-part answer write one line or bullet per item and pass it as @FILE or - (stdin).", callback=resolve_content_value)
    @click.option("--ticket", "ticket_id", help="Issue identifier for ticket-level rituals (e.g., CHT-123)")
    @click.option("--document", "document_ref", help="For a ritual whose artifact is a document: the document you wrote for it (id, id prefix, or title)")
    @click.option("--url", help="For a ritual whose artifact is a URL: the link to it (a PR review comment, a report)")
    @_main().require_project
    @_main().handle_error
    def ritual_attest(ritual_name, note, ticket_id, document_ref, url):
        """Attest to a ritual (confirm you did it).

        RITUAL_NAME is the name of the ritual to attest.

        For ticket-level rituals (close or claim), use --ticket to specify the issue.
        A ritual that declares an artifact needs --document or --url as well;
        the server checks a document is yours and written for this sprint or ticket.
        """
        m = _main()
        project_id = m.get_current_project()

        # Get rituals to find the ID
        rituals = _client().get_rituals(project_id)
        rit = next((r for r in rituals if r["name"] == ritual_name), None)

        if not rit:
            console.print(f"[red]Ritual '{esc(ritual_name)}' not found.[/red]")
            console.print("Run `chaotic ritual list` to see available rituals.")
            raise SystemExit(1)
        document_id = resolve_document_id(document_ref, m.get_current_team()) if document_ref else None

        # Check if note is required (reject empty/whitespace-only notes)
        if rit.get("note_required", True) and not (note and note.strip()):
            console.print("[red]Error: Attestation requires a note.[/red]", soft_wrap=True)
            console.print()
            console.print(f"[bold]This ritual asks:[/bold] \"{esc(rit['prompt'])}\"")
            console.print()
            if ticket_id:
                console.print(f"[dim]Usage: chaotic ritual attest {esc(ritual_name)} --ticket {esc(ticket_id)} --note @FILE (Markdown; or --note - for stdin)[/dim]")
            else:
                console.print(f"[dim]Usage: chaotic ritual attest {esc(ritual_name)} --note @FILE (Markdown; or --note - for stdin)[/dim]")
            raise SystemExit(1)

        # Check if this is a ticket-level ritual (close or claim)
        if rit.get("trigger") in ("ticket_close", "ticket_claim"):
            if not ticket_id:
                trigger_type = "ticket-close" if rit.get("trigger") == "ticket_close" else "ticket-claim"
                console.print(f"[red]Ritual '{esc(ritual_name)}' is a {esc(trigger_type)} ritual. Use --ticket <issue-id>.[/red]")
                raise SystemExit(1)

            # Get the issue to get its ID
            issue = _client().get_issue_by_identifier(ticket_id)
            result = _client().attest_ritual_for_issue(
                rit["id"], issue["id"], note, document_id=document_id, url=url,
            )

            if result.get("approved_at"):
                console.print(f"[green]Ritual '{esc(ritual_name)}' cleared for {esc(ticket_id)}.[/green]")
            else:
                console.print(f"[yellow]Ritual '{esc(ritual_name)}' attested for {esc(ticket_id)}, pending human approval.[/yellow]")
                console.print(f"[dim]{esc(AWAITING_APPROVAL_NEXT)}[/dim]")
        else:
            # Sprint ritual
            if ticket_id:
                console.print(f"[yellow]Note: --ticket ignored for sprint rituals.[/yellow]")

            result = _client().attest_ritual(rit["id"], project_id, note, document_id=document_id, url=url)

            if result.get("approved_at"):
                # Check if limbo cleared
                status = _client().get_limbo_status(project_id)
                if not status["in_limbo"]:
                    console.print(f"[green]Ritual '{esc(ritual_name)}' cleared. Limbo complete.[/green]")
                else:
                    pending_count = len(status["pending_rituals"])
                    console.print(f"[green]Ritual '{esc(ritual_name)}' cleared.[/green] {esc(pending_count)} remaining.")
                    console.print("Run `chaotic ritual list` to continue.")
            else:
                console.print(f"[yellow]Ritual '{esc(ritual_name)}' attested, pending human approval.[/yellow]")
                console.print(f"[dim]{esc(AWAITING_APPROVAL_NEXT_SPRINT)}[/dim]")

    @ritual.command("create")
    @click.argument("name")
    @click.argument("ritual_prompt", required=False)
    @click.option("--prompt-file", "prompt_file", metavar="PATH",
                  help="Read the prompt from PATH (- for stdin) instead of RITUAL_PROMPT: safe for `backticks` and $VARS")
    @click.option("--mode", default="auto", type=click.Choice(["auto", "review", "gate"]),
                  help="Approval mode: auto (agent clears), review (human approves), gate (human only)")
    @click.option("--trigger", default="every_sprint", type=click.Choice(["every_sprint", "ticket_close", "ticket_claim"]),
                  help="When ritual is required: every_sprint, ticket_close (when closing), or ticket_claim (when claiming, or closing a never-claimed ticket)")
    @click.option("--note-required/--no-note-required", default=True,
                  help="Require a note when attesting (default: required)")
    @click.option("--artifact", type=click.Choice(["document", "url"]),
                  help="Bind attestations to an artifact: a document the attester wrote for it, or a URL (CHT-1359)")
    @click.option("--group", help="Name of ritual group to add this ritual to (for random/rotation selection; members must share a trigger)")
    @click.option("--weight", type=float, default=1.0, help="Weight for random selection in group (default: 1.0)")
    @click.option("--percentage", type=float, help="Percentage chance (0-100) for PERCENTAGE mode groups")
    @click.option("--conditions", help=CONDITIONS_HELP)
    @_main().json_option
    @_main().require_project
    @_main().handle_error
    def ritual_create(name, ritual_prompt, prompt_file, mode, trigger, note_required, artifact, group, weight, percentage, conditions):
        """Create a new ritual for the project.

        Triggers:
          every_sprint - Required when closing a sprint (default)
          ticket_close - Required when closing tickets (moving to done)
          ticket_claim - Required when claiming tickets (moving to in_progress),
                         and when closing a ticket that was never claimed

        Modes:
          auto   - Agent attestation clears immediately (default)
          review - Agent attests, human must approve
          gate   - Only human can complete (agent cannot attest)

        Groups:
          Add ritual to a group for alternative selection. Use --group to specify.
          For RANDOM_ONE groups, use --weight for weighted selection.
          For PERCENTAGE groups, use --percentage to set chance (0-100).

        \b
        Prompt text:
          Give the prompt as RITUAL_PROMPT, or with --prompt-file PATH
          (--prompt-file - reads stdin). Use the file when the prompt has
          `backticks` or $VARIABLES: inside "double quotes" the shell runs
          `...` as a command and expands $VARIABLES before chaotic sees
          them. Single quotes work for a prompt without an apostrophe.
          `ritual update` takes --prompt-file too.

        \b
        Conditions:
          --conditions limits a ticket ritual to matching tickets, e.g.
          '{"estimate__gte": 3}' for tickets of 3 points or more. Change
          them later with `ritual update --conditions`.
        """
        if ritual_prompt is not None and prompt_file is not None:
            raise click.UsageError("Give the prompt as RITUAL_PROMPT or with --prompt-file, not both.")
        if ritual_prompt is None and prompt_file is None:
            raise click.UsageError("Give the prompt as RITUAL_PROMPT or with --prompt-file PATH.")
        if prompt_file is not None:
            ritual_prompt = _read_prompt_file(prompt_file)
        m = _main()
        project_id = m.get_current_project()
        parsed_conditions = _parse_conditions(conditions) if conditions is not None else None
        if parsed_conditions and trigger == "every_sprint":
            # Conditions are matched against a ticket; a sprint ritual has
            # none, so they would be stored and never used (PR #587 review).
            raise click.ClickException(
                "--conditions applies to ticket rituals. Add --trigger ticket_close or --trigger ticket_claim."
            )

        # Check if project is in limbo and warn
        status = _client().get_limbo_status(project_id)
        if status["in_limbo"]:
            console.print("[yellow]Warning: Project is in limbo. This ritual will be added to the pending rituals list.[/yellow]")
            if not m.confirm_action("Continue creating ritual?"):
                raise SystemExit(0)

        # Resolve group name to ID if provided
        group_id = None
        if group:
            groups = _client().get_ritual_groups(project_id)
            matching = next((g for g in groups if g["name"] == group), None)
            if not matching:
                raise click.ClickException(
                    f"Ritual group '{group}' not found. Run `chaotic ritual group list` to see available groups."
                )
            group_id = matching["id"]

        result = _client().create_ritual(
            project_id,
            name,
            ritual_prompt,
            approval_mode=mode,
            trigger=trigger,
            note_required=note_required,
            artifact=artifact,
            group_id=group_id,
            weight=weight,
            percentage=percentage,
            **({"conditions": parsed_conditions} if parsed_conditions else {}),
        )
        if m.is_json_output():
            m.output_json(result)
            return
        trigger_desc = {"every_sprint": "sprint-close", "ticket_close": "ticket-close", "ticket_claim": "ticket-claim"}.get(trigger, trigger)
        group_info = f" (group: {group})" if group else ""
        artifact_info = f", attestations bound to a {artifact}" if artifact else ""
        console.print(f"[green]Ritual created: {esc(result['name'])} ({esc(trigger_desc)}){esc(group_info)}{esc(artifact_info)}[/green]")
        if result.get("conditions"):
            console.print(f"  Applies only to tickets matching: {esc(conditions_text(result['conditions']))}")

    @ritual.command("update")
    @click.argument("ritual_name")
    @click.option("--prompt", "new_prompt", callback=resolve_content_value,
                  help="New prompt text. As before, @FILE reads a file and - reads stdin (@@ for a literal @); "
                       "prefer --prompt-file, which also drops trailing newlines and refuses an empty file")
    @click.option("--prompt-file", "prompt_file", metavar="PATH",
                  help="Read the new prompt from PATH (- for stdin): safe for `backticks` and $VARS")
    @click.option("--name", "new_name", help="New name for the ritual")
    @click.option("--mode", type=click.Choice(["auto", "review", "gate"]),
                  help="New approval mode")
    @click.option("--note-required/--no-note-required", default=None,
                  help="Require a note when attesting")
    @click.option("--artifact", type=click.Choice(["document", "url", "none"]),
                  help="Bind attestations to a document or a URL; 'none' removes the binding (CHT-1359)")
    @click.option("--group", help="Name of ritual group (members must share a trigger; use empty string '' to remove from group)")
    @click.option("--weight", type=float, help="Weight for random selection in group")
    @click.option("--percentage", type=float, help="Percentage chance (0-100) for PERCENTAGE mode groups")
    @click.option("--conditions", help=CONDITIONS_HELP + " Use '{}' to clear.")
    @click.option("--no-claim-before-approval", "claims_wait", is_flag=True,
                  help="Make claims wait for a human's approval again. Letting them go ahead of it "
                       "is turned on only in the web app, by a person signed in there (CHT-1379)")
    @_main().require_project
    @_main().handle_error
    def ritual_update(ritual_name, new_prompt, prompt_file, new_name, mode, note_required, artifact, group, weight, percentage, conditions, claims_wait):
        """Update a ritual's prompt, name, mode, group or conditions.

        RITUAL_NAME is the current name of the ritual to update.

        \b
        Conditions use Django-style lookups:
          estimate__gte: 3    (estimate >= 3)
          estimate__lte: 5    (estimate <= 5)
          priority__in: ["urgent", "high"]
          issue_type__eq: "bug"
        """
        if new_prompt is not None and prompt_file is not None:
            raise click.UsageError("Give --prompt or --prompt-file, not both.")
        if prompt_file is not None:
            # Read before any request, as `ritual create` does.
            new_prompt = _read_prompt_file(prompt_file)
        m = _main()
        project_id = m.get_current_project()

        # Get rituals to find the ID
        rituals = _client().get_rituals(project_id)
        rit = next((r for r in rituals if r["name"] == ritual_name), None)

        if not rit:
            console.print(f"[red]Ritual '{esc(ritual_name)}' not found.[/red]")
            console.print("Run `chaotic ritual list` to see available rituals.")
            raise SystemExit(1)

        # Build update kwargs
        kwargs = {}
        if new_prompt:
            kwargs["prompt"] = new_prompt
        if new_name:
            kwargs["name"] = new_name
        if mode:
            kwargs["approval_mode"] = mode
        if note_required is not None:
            kwargs["note_required"] = note_required
        if artifact is not None:
            kwargs["artifact"] = None if artifact == "none" else artifact
        if weight is not None:
            kwargs["weight"] = weight
        if percentage is not None:
            kwargs["percentage"] = percentage
        if claims_wait:
            kwargs["claim_before_approval"] = False
        if conditions is not None:
            kwargs["conditions"] = _parse_conditions(conditions)
            if kwargs["conditions"] and rit.get("trigger") not in ("ticket_close", "ticket_claim"):
                # As on create: a sprint ritual has no ticket to match
                # (CHT-2186). Anything not a ticket trigger is refused.
                raise click.ClickException(
                    f"'{ritual_name}' is a sprint ritual; --conditions applies only to "
                    "ticket_close and ticket_claim rituals. (--conditions '{}' clears any it has.)")

        # Handle group: empty string means remove, otherwise resolve name to ID
        if group is not None:
            if group == "":
                kwargs["group_id"] = ""  # Signal to remove from group
            else:
                groups = _client().get_ritual_groups(project_id)
                matching = next((g for g in groups if g["name"] == group), None)
                if not matching:
                    console.print(f"[red]Ritual group '{esc(group)}' not found.[/red]")
                    console.print("Run `chaotic ritual group list` to see available groups.")
                    raise SystemExit(1)
                kwargs["group_id"] = matching["id"]

        if not kwargs:
            console.print("[yellow]No changes specified. Use --prompt, --prompt-file, --name, --mode, --group, --weight, --percentage, or --conditions.[/yellow]")
            raise SystemExit(1)

        result = _client().update_ritual(rit["id"], **kwargs)
        console.print(f"[green]Ritual '{esc(result['name'])}' updated.[/green]")
        if "conditions" in kwargs and rit.get("trigger") in ("ticket_close", "ticket_claim"):
            # What was sent, not what came back: an older server's answer
            # may not carry the field (PR #721 review 2).
            applied = result.get("conditions", kwargs["conditions"])
            if applied:
                console.print(f"  Applies only to tickets matching: {esc(conditions_text(applied))}")
            else:
                console.print("  Applies to every ticket (no conditions).")

    @ritual.command("delete")
    @click.argument("ritual_name")
    @click.option("--yes", "-y", is_flag=True, help="Skip confirmation")
    @_main().require_project
    @_main().handle_error
    def ritual_delete(ritual_name, yes):
        """Delete (deactivate) a ritual.

        RITUAL_NAME is the name of the ritual to delete.

        This soft-deletes the ritual, preserving attestation history.
        The ritual will no longer appear in lists or be required for new tickets/sprints.
        """
        m = _main()
        project_id = m.get_current_project()

        # Get rituals to find the ID
        rituals = _client().get_rituals(project_id)
        rit = next((r for r in rituals if r["name"] == ritual_name), None)

        if not rit:
            console.print(f"[red]Ritual '{esc(ritual_name)}' not found.[/red]")
            console.print("Run `chaotic ritual list` to see available rituals.")
            raise SystemExit(1)

        if not yes:
            if not m.confirm_action(f"Delete ritual '{ritual_name}'?"):
                console.print("[yellow]Cancelled.[/yellow]")
                raise SystemExit(0)

        _client().delete_ritual(rit["id"])
        console.print(f"[green]Ritual '{esc(ritual_name)}' deleted.[/green]")

    @ritual.command("restore")
    @click.argument("ritual_name")
    @_main().require_project
    @_main().handle_error
    def ritual_restore(ritual_name):
        """Restore a deleted (inactive) ritual.

        RITUAL_NAME is the name of the ritual to restore.

        Use 'chaotic ritual list --deleted' to see deleted rituals.
        """
        m = _main()
        project_id = m.get_current_project()

        # Search including inactive rituals
        rituals = _client().get_rituals(project_id, include_inactive=True)
        rit = next((r for r in rituals if r["name"] == ritual_name), None)

        if not rit:
            console.print(f"[red]Ritual '{esc(ritual_name)}' not found.[/red]")
            console.print("Run `chaotic ritual list --deleted` to see deleted rituals.")
            raise SystemExit(1)

        if rit.get("is_active", True):
            console.print(f"[yellow]Ritual '{esc(ritual_name)}' is already active.[/yellow]")
            return

        _client().update_ritual(rit["id"], is_active=True)
        console.print(f"[green]Ritual '{esc(ritual_name)}' restored.[/green]")

    @ritual.command("status")
    @click.argument("identifier", required=False)
    @click.option("--ticket", "ticket_id", help="Show ticket-level ritual status for an issue (e.g., CHT-123)")
    @_main().json_option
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
                        console.print(f"  [red]\u25cb[/red] {esc(r['name'])}")
            else:
                console.print("[green]Not in limbo[/green]")

    @ritual.command("approve")
    @click.argument("ritual_name")
    @click.option("--ticket", "ticket_id", help="Issue identifier, to approve a ticket's REVIEW attestation (e.g., CHT-123)")
    @click.option("--note", default=None, callback=resolve_content_value,
                  help="What you want whoever asked to know, e.g. which option you pick (optional). @file or - read it from a file or stdin")
    @_main().require_project
    @_main().handle_error
    def ritual_approve(ritual_name, ticket_id, note):
        """Approve a ritual attestation (admin only, for REVIEW mode).

        For a ticket-level ritual (close or claim), pass --ticket. The
        opposite is `chaotic ritual reject`.

        With --note, a "yes, and do it this way" is still a yes: the
        approval does all it does without one, and the note reaches the
        attester (and an agent's owner) in the inbox and shows on the
        ticket.
        """
        note = (note or "").strip() or None
        m = _main()
        project_id = m.get_current_project()

        # Get rituals to find the ID
        rituals = _client().get_rituals(project_id)
        rit = next((r for r in rituals if r["name"] == ritual_name), None)

        if not rit:
            console.print(f"[red]Ritual '{esc(ritual_name)}' not found.[/red]")
            console.print("Run `chaotic ritual list` to see available rituals.")
            raise SystemExit(1)

        if rit.get("trigger") in ("ticket_close", "ticket_claim"):
            if not ticket_id:
                console.print(f"[red]Ritual '{esc(ritual_name)}' is a ticket-level ritual. Use --ticket <issue-id>.[/red]")
                raise SystemExit(1)
            issue = _client().get_issue_by_identifier(ticket_id)
            approval = _client().approve_issue_attestation(rit["id"], issue["id"], note)
            console.print(f"[green]Ritual '{esc(ritual_name)}' approved for {esc(ticket_id)}.[/green]")
            print_note_outcome(approval, note)
            return
        if ticket_id:
            console.print("[yellow]Note: --ticket ignored for sprint rituals.[/yellow]")

        approval = _client().approve_ritual(rit["id"], project_id, note)

        # Check if limbo cleared
        status = _client().get_limbo_status(project_id)
        if not status["in_limbo"]:
            console.print(f"[green]Ritual '{esc(ritual_name)}' approved. Limbo complete.[/green]")
        else:
            pending_count = len(status["pending_rituals"])
            console.print(f"[green]Ritual '{esc(ritual_name)}' approved.[/green] {esc(pending_count)} remaining.")
            console.print("Run `chaotic ritual list` to continue.")
        print_note_outcome(approval, note)

    @ritual.command("reject")
    @click.argument("ritual_name")
    @click.option("--ticket", "ticket_id", required=True, help="Issue identifier of the ticket the ritual gates (e.g., CHT-123)")
    @click.option("--note", "--reason", "note", required=True, callback=resolve_content_value,
                  help="Why it is rejected (required): what the attester has to fix. @file or - read it from a file or stdin")
    @_main().require_project
    @_main().handle_error
    def ritual_reject(ritual_name, ticket_id, note):
        """Reject a ticket's GATE request or REVIEW attestation (human admin only).

        The gate stays pending and the ticket does not move: a REVIEW
        attestation is withdrawn so the agent attests again, and a GATE
        request waits until the requester asks again. The reason reaches
        the attester (and an agent's owner) in the inbox and the ticket's
        activity, and shows in `chaotic ritual pending`.
        """
        if not (note and note.strip()):
            console.print("[red]A rejection needs a reason: --note \"what to fix\".[/red]")
            raise SystemExit(1)
        m = _main()
        project_id = m.get_current_project()

        rituals = _client().get_rituals(project_id)
        rit = next((r for r in rituals if r["name"] == ritual_name), None)
        if not rit:
            console.print(f"[red]Ritual '{esc(ritual_name)}' not found.[/red]")
            console.print("Run `chaotic ritual list` to see available rituals.")
            raise SystemExit(1)
        if rit.get("trigger") not in ("ticket_close", "ticket_claim"):
            console.print(f"[red]Ritual '{esc(ritual_name)}' is not a ticket-level ritual; only a ticket's close/claim rituals can be rejected.[/red]")
            raise SystemExit(1)

        issue = _client().get_issue_by_identifier(ticket_id)
        rejection = _client().reject_ritual_for_issue(rit["id"], issue["id"], note.strip())
        attester_markup = principal_markup(rejection.get("attester"), rejection.get("attested_by_name"))
        to_markup = f" {attester_markup} has been told why." if attester_markup else ""
        console.print(f"[yellow]Ritual '{esc(ritual_name)}' rejected for {esc(ticket_id)}.[/yellow]{to_markup}")

    @ritual.command("complete")
    @click.argument("ritual_name")
    @click.option("--note", help="Optional note about completion", callback=resolve_content_value)
    @click.option("--ticket", "ticket_id", help="Issue identifier for ticket-level rituals (e.g., CHT-123)")
    @click.option("--document", "document_ref", help="For a ritual whose artifact is a document: the document you wrote for it (id, id prefix, or title)")
    @click.option("--url", help="For a ritual whose artifact is a URL: the link to it")
    @_main().require_project
    @_main().handle_error
    def ritual_complete(ritual_name, note, ticket_id, document_ref, url):
        """Complete a GATE mode ritual (human-only, admin only).

        For ticket-level rituals (close or claim), use --ticket to specify the issue.
        """
        m = _main()
        project_id = m.get_current_project()

        # Get rituals to find the ID
        rituals = _client().get_rituals(project_id)
        rit = next((r for r in rituals if r["name"] == ritual_name), None)

        if not rit:
            console.print(f"[red]Ritual '{esc(ritual_name)}' not found.[/red]")
            console.print("Run `chaotic ritual list` to see available rituals.")
            raise SystemExit(1)
        document_id = resolve_document_id(document_ref, m.get_current_team()) if document_ref else None

        # Check if this is a ticket-level ritual (close or claim)
        if rit.get("trigger") in ("ticket_close", "ticket_claim"):
            if not ticket_id:
                trigger_type = "ticket-close" if rit.get("trigger") == "ticket_close" else "ticket-claim"
                console.print(f"[red]Ritual '{esc(ritual_name)}' is a {esc(trigger_type)} ritual. Use --ticket <issue-id>.[/red]")
                raise SystemExit(1)

            # Get the issue to get its ID
            issue = _client().get_issue_by_identifier(ticket_id)
            _client().complete_gate_ritual_for_issue(
                rit["id"], issue["id"], note, document_id=document_id, url=url,
            )
            console.print(f"[green]Ritual '{esc(ritual_name)}' completed for {esc(ticket_id)}.[/green]")
        else:
            # Sprint ritual
            if ticket_id:
                console.print(f"[yellow]Note: --ticket ignored for sprint rituals.[/yellow]")

            _client().complete_gate_ritual(rit["id"], project_id, note, document_id=document_id, url=url)

            # Check if limbo cleared
            status = _client().get_limbo_status(project_id)
            if not status["in_limbo"]:
                console.print(f"[green]Ritual '{esc(ritual_name)}' completed. Limbo complete.[/green]")
            else:
                pending_count = len(status["pending_rituals"])
                console.print(f"[green]Ritual '{esc(ritual_name)}' completed.[/green] {esc(pending_count)} remaining.")
                console.print("Run `chaotic ritual list` to continue.")

    @ritual.command("history")
    @click.option("--limit", "-n", type=int, default=20, help="Number of entries to show (default: 20)")
    @_main().json_option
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
                note = f"{entry.get('approved_by_name') or 'Approver'}: {entry['approval_note']}"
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

    @ritual.command("force-clear")
    @click.option("--yes", "-y", is_flag=True, help="Skip confirmation prompt")
    @click.option("--ticket", default=None, help="Clear ticket-level limbo for a specific issue")
    @_main().require_project
    @_main().handle_error
    def ritual_force_clear(yes, ticket):
        """Force-clear limbo without completing rituals (admin only).

        Without --ticket: clears sprint-level limbo (completes the limbo sprint
        and activates the next sprint without attestations).

        With --ticket: clears ticket-level limbo for a specific issue, allowing
        it to proceed with its blocked action (claim/close).
        """
        m = _main()
        project_id = m.get_current_project()

        if ticket:
            # Ticket-level limbo clearing
            from cli.commands.shared import resolve_issue_id
            team_id = m.get_current_team()
            issue_id = resolve_issue_id(ticket, team_id)

            if not yes:
                console.print(f"[yellow]Warning: This will force-clear ticket limbo for {esc(ticket)}.[/yellow]")
                if not m.confirm_action("Are you sure?"):
                    console.print("[dim]Cancelled.[/dim]")
                    return

            result = _client().force_clear_ticket_limbo(issue_id)
            cleared = result.get("cleared_count", 0)
            console.print(f"[green]Cleared {esc(cleared)} ticket limbo record(s) for {esc(ticket)}.[/green]")
        else:
            # Sprint-level limbo clearing (existing behavior)
            status = _client().get_limbo_status(project_id)
            if not status["in_limbo"]:
                console.print("[yellow]Project is not in limbo.[/yellow]")
                return

            pending_count = len(status["pending_rituals"])

            if not yes:
                console.print(f"[yellow]Warning: This will skip {esc(pending_count)} pending ritual(s).[/yellow]")
                if not m.confirm_action("Are you sure you want to force-clear limbo?"):
                    console.print("[dim]Cancelled.[/dim]")
                    return

            result = _client().force_clear_limbo(project_id)
            next_name = result.get("next_sprint_name", "the next sprint")
            console.print(f"[green]Limbo cleared. {esc(next_name)} is now active.[/green]")

    # Ritual Group commands
    @ritual.group("group")
    def ritual_group():
        """Ritual group management commands.

        Groups allow configuring alternative selection for rituals:
        - RANDOM_ONE: Pick one ritual randomly (weighted)
        - ROUND_ROBIN: Rotate through rituals per sprint
        - PERCENTAGE: Each ritual has independent X% chance
        """
        pass

    @ritual_group.command("list")
    @_main().json_option
    @_main().require_project
    @_main().handle_error
    def ritual_group_list():
        """List ritual groups for the project."""
        m = _main()
        project_id = m.get_current_project()
        groups = _client().get_ritual_groups(project_id)
        if m.is_json_output():
            # Each group with its member rituals, as the text lists them.
            rituals = _client().get_rituals(project_id) if groups else []
            m.output_json([
                {**g, "rituals": [
                    {"name": r["name"], "weight": r.get("weight"), "percentage": r.get("percentage")}
                    for r in rituals if r.get("group_id") == g["id"]
                ]}
                for g in groups
            ])
            return

        if not groups:
            console.print("[yellow]No ritual groups configured.[/yellow]")
            console.print("[dim]Create groups with 'chaotic ritual group create'.[/dim]")
            return

        console.print("[bold]Ritual Groups:[/bold]\n")
        for group in groups:
            mode_desc = {
                "random_one": "Random (pick one weighted)",
                "round_robin": "Round-robin (rotate per sprint)",
                "percentage": "Percentage (independent chance)",
            }.get(group["selection_mode"], group["selection_mode"])

            console.print(f"  [cyan]{esc(group['name'])}[/cyan] - {esc(mode_desc)}")
            triggers = group.get("triggers") or []
            if len(triggers) > 1:
                console.print(
                    f"    [red]mixed triggers: {esc(', '.join(triggers))} -- members must share a trigger; "
                    f"move the odd ones out (CHT-1403)[/red]"
                )

            # Show rituals in this group
            rituals = _client().get_rituals(project_id)
            group_rituals = [r for r in rituals if r.get("group_id") == group["id"]]
            if group_rituals:
                for r in group_rituals:
                    if group["selection_mode"] == "percentage":
                        pct = r.get("percentage", 0)
                        console.print(f"    \u2022 {esc(r['name'])} ({esc(pct)}%)")
                    else:
                        wt = r.get("weight", 1.0)
                        console.print(f"    \u2022 {esc(r['name'])} (weight: {esc(wt)})")
            else:
                console.print("    [dim](no rituals in group)[/dim]")
            console.print()

    @ritual_group.command("create")
    @click.argument("name")
    @click.option("--mode", default="random_one",
                  type=click.Choice(["random_one", "round_robin", "percentage"]),
                  help="Selection mode (default: random_one)")
    @_main().require_project
    @_main().handle_error
    def ritual_group_create(name, mode):
        """Create a ritual group.

        NAME is the group name (e.g., "weekly-mindfulness").

        Selection modes:
          random_one  - Pick one ritual randomly (weighted) per sprint
          round_robin - Rotate through rituals per sprint
          percentage  - Each ritual has independent X% chance
        """
        m = _main()
        project_id = m.get_current_project()
        result = _client().create_ritual_group(project_id, name, mode)
        console.print(f"[green]Ritual group created: {esc(result['name'])} ({esc(mode)})[/green]")

    @ritual_group.command("update")
    @click.argument("name")
    @click.option("--new-name", help="New name for the group")
    @click.option("--mode", type=click.Choice(["random_one", "round_robin", "percentage"]),
                  help="New selection mode")
    @_main().require_project
    @_main().handle_error
    def ritual_group_update(name, new_name, mode):
        """Update a ritual group.

        NAME is the current name of the group to update.
        """
        m = _main()
        project_id = m.get_current_project()

        # Get groups to find the ID
        groups = _client().get_ritual_groups(project_id)
        group = next((g for g in groups if g["name"] == name), None)

        if not group:
            console.print(f"[red]Ritual group '{esc(name)}' not found.[/red]")
            console.print("Run `chaotic ritual group list` to see available groups.")
            raise SystemExit(1)

        kwargs = {}
        if new_name:
            kwargs["name"] = new_name
        if mode:
            kwargs["selection_mode"] = mode

        if not kwargs:
            console.print("[yellow]No changes specified. Use --new-name or --mode.[/yellow]")
            raise SystemExit(1)

        result = _client().update_ritual_group(group["id"], **kwargs)
        console.print(f"[green]Ritual group '{esc(result['name'])}' updated.[/green]")

    @ritual_group.command("delete")
    @click.argument("name")
    @click.option("--yes", "-y", is_flag=True, help="Skip confirmation")
    @_main().require_project
    @_main().handle_error
    def ritual_group_delete(name, yes):
        """Delete a ritual group.

        NAME is the name of the group to delete.

        Rituals in the group will be ungrouped (not deleted).
        """
        m = _main()
        project_id = m.get_current_project()

        # Get groups to find the ID
        groups = _client().get_ritual_groups(project_id)
        group = next((g for g in groups if g["name"] == name), None)

        if not group:
            console.print(f"[red]Ritual group '{esc(name)}' not found.[/red]")
            console.print("Run `chaotic ritual group list` to see available groups.")
            raise SystemExit(1)

        if not yes:
            if not m.confirm_action(f"Delete ritual group '{name}'? (rituals will be ungrouped)"):
                console.print("[dim]Cancelled.[/dim]")
                return

        _client().delete_ritual_group(group["id"])
        console.print(f"[green]Ritual group '{esc(name)}' deleted. Rituals ungrouped.[/green]")

    return ritual
