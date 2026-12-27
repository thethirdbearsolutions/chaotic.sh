"""Answering rituals: what is waiting, who has it, attesting, approving,
sending back, and clearing a limbo by force."""
import sys

import click
from chaotic_mcp_tools.constants import AWAITING_APPROVAL_NEXT_SPRINT, awaiting_next
from chaotic_mcp_tools.limbo import who_label, who_may_answer
from rich.markup import escape
from ..client import APIError
from ..output import Fail
from ..markup import esc

from ..principals import principal_markup
from .shared import _client, _named, console, print_warnings, print_ritual_prompt, resolve_content_value, resolve_document_id


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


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


def print_rejection(rejection: dict) -> None:
    """The reason a human sent this ritual back (CHT-1606), shown before
    the attester is asked to attest again."""
    who_markup = principal_markup(rejection.get("rejecter"), rejection.get("rejected_by_name")) or "Someone"
    console.print(f"\n[red]\u2717 Rejected by {who_markup}:[/red] {escape(rejection.get('note') or '')}")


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


def _say_sprint_answered(ritual_name: str, done: str, answer: dict, project_id: str) -> None:
    """After a sprint ritual is attested, approved or completed: whether
    that ended the limbo, or what is left. Reading the limbo status tries
    again what failed, so the answer's warnings are printed only if the
    sprint is still held (CHT-2426)."""
    status = _client().get_limbo_status(project_id)
    if not status["in_limbo"]:
        console.print(f"[green]Ritual '{esc(ritual_name)}' {esc(done)}. Limbo complete.[/green]")
        return
    pending_count = len(status["pending_rituals"])
    console.print(f"[green]Ritual '{esc(ritual_name)}' {esc(done)}.[/green] {esc(pending_count)} remaining.")
    if pending_count or not (answer or {}).get("warnings"):
        console.print("Run `chaotic ritual list` to continue.")
    print_warnings(answer)


def _next_pending(rituals_list):
    """The ritual `ritual pending` names: the first one not yet attested,
    else the first one (attested, awaiting approval or approved)."""
    for candidate in rituals_list:
        if not candidate.get("attestation"):
            return candidate
    return rituals_list[0] if rituals_list else None


def who_has_it_markup(ritual: dict) -> str | None:
    """Markup for who is answering a sprint ritual (CHT-2631); None once it
    is answered, and from a server that knows of no claims."""
    if ritual.get("attestation") or "claim" not in ritual:
        return None
    claim = ritual["claim"]
    return f"{principal_markup(claim['user'], 'Someone')} has it" if claim else "nobody yet"


def _mine_first(rituals: list) -> tuple[list, str | None]:
    """Sprint rituals in the order to take them: the ones the caller holds,
    then those nobody does, then other people's. And the caller's id, which
    is only asked for when somebody holds one."""
    if not any(r.get("claim") for r in rituals):
        return rituals, None
    me = _client().get_me()["id"]
    return sorted(rituals, key=lambda r: 1 if not r.get("claim") else 0 if r["claim"]["user_id"] == me else 2), me


def _answer_or_give_it_back(answer, note: str | None) -> dict:
    """`answer()`, a sprint ritual's. Refused because somebody else took the
    ritual on (CHT-2631), the note may be nowhere else: print it."""
    try:
        return answer()
    except APIError as e:
        held = isinstance(e.detail, dict) and e.detail.get("error_code") == "ritual_held"
        if held and note and not _main().is_json_output():
            click.echo(f"Your answer was not saved. This is what you wrote:\n\n{note}\n", err=True)
        raise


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


def register(ritual):
    """Register these on the `ritual` group."""

    @ritual.command("pending")
    @click.argument("ticket_id", required=False)
    @click.option("--ticket", "ticket_option",
                  help="The ticket to show pending rituals for, the same as TICKET_ID (e.g., CHT-123)")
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
            pending_rituals, me = _mine_first(status.get("pending_rituals", []))
            if m.is_json_output():
                _pending_json(None, pending_rituals)
            if not pending_rituals:
                console.print("[green]No pending sprint rituals.[/green]")
                return
            if status.get("room_id"):
                console.print(f"The crew is settling these in a room: `chaotic room join {esc(status['room_id'])}`", soft_wrap=True)
            if any(r.get("claim") for r in pending_rituals):
                for r in pending_rituals:
                    if who_has_it_markup(r):
                        console.print(f"  {esc(r['name'])}: {who_has_it_markup(r)}")
            # Find first un-attested ritual
            next_r = None
            for r in pending_rituals:
                if not r.get("attestation"):
                    next_r = r
                    break
            if not next_r:
                # All attested — show first (pending approval or approved)
                next_r = pending_rituals[0]
            mode_markup = f"[dim]({esc(who_label(next_r.get('approval_mode', 'auto')))})[/dim]"
            if next_r.get("attestation"):
                if next_r["attestation"].get("approved_at"):
                    console.print(f"[green]\u2713[/green] {esc(next_r['name'])} {mode_markup} - approved")
                    return
                else:
                    console.print(f"[yellow]\u23f3[/yellow] {esc(next_r['name'])} {mode_markup} - attested, pending approval")
                    raise SystemExit(1)
            else:
                if next_r.get("claim") and next_r["claim"]["user_id"] != me:
                    console.print("\nSomebody has each one that is not answered yet, so there is none for you to take.")
                    raise SystemExit(1)
                console.print(f"\n[bold]Next pending ritual:[/bold] {esc(next_r['name'])} {mode_markup}")
                console.print(f"  {esc(who_may_answer(next_r.get('approval_mode', 'auto')).capitalize())}. One answer serves the whole team.")
                print_ritual_prompt(next_r['prompt'])
                if next_r.get("approval_mode") == "gate":
                    console.print(f"\n  [dim]Usage: chaotic ritual complete {esc(next_r['name'])}[/dim]")
                    raise SystemExit(1)
                if "claim" in next_r and not next_r["claim"]:
                    console.print(f"\n  [dim]Say that you are answering it, so nobody else does: chaotic ritual claim {esc(next_r['name'])}[/dim]")
                console.print(f"\n  [dim]Usage: chaotic ritual attest {esc(next_r['name'])} --note @FILE (Markdown; or --note - for stdin)[/dim]")
                raise SystemExit(1)

    @ritual.command("claim")
    @click.argument("ritual_name")
    @click.option("--to", "to", metavar="WHO", help="Hand on the one you hold, to a teammate (handle, name or email)")
    @_main().require_project
    @_main().handle_error
    def ritual_claim(ritual_name, to):
        """Say that you are answering a sprint ritual, so that nobody else does.

        For a sprint in limbo. It holds for 30 minutes; run it again to renew
        it. Until then nobody else's answer to it is accepted. Answer it with
        `chaotic ritual attest`, or let it go with `chaotic ritual release`.
        """
        m = _main()
        project_id = m.get_current_project()
        rit = _named(_client().get_rituals(project_id), ritual_name)
        taker = m.resolve_teammate(to, project_id=project_id) if to else None
        claim = _client().claim_ritual(rit["id"], taker.id if taker else None)
        if taker:
            who_markup = principal_markup(claim.get("user"), taker.name)
            console.print(f"[green]{who_markup} has '{esc(ritual_name)}' now, for 30 minutes.[/green]")
            if not claim.get("room_id"):
                console.print("[yellow]The limbo has no room, so they have not been told: tell them.[/yellow]")
        else:
            console.print(f"[green]You have '{esc(ritual_name)}' for 30 minutes.[/green] Run this again to renew it.")
        if claim.get("room_id"):
            console.print(f"Said in the crew's room: `chaotic room join {esc(claim['room_id'])}`", soft_wrap=True)
        return claim

    @ritual.command("release")
    @click.argument("ritual_name")
    @click.option("--holder", metavar="WHO", help="Let go of a teammate's claim instead (admins): for a session that has died")
    @_main().require_project
    @_main().handle_error
    def ritual_release(ritual_name, holder):
        """Let go of a sprint ritual you claimed, so that anyone can take it."""
        m = _main()
        rit = _named(_client().get_rituals(m.get_current_project()), ritual_name)
        user_id = name = None
        if holder:
            # Whoever has it first: they may have left the team, or share
            # their name with somebody who is awake.
            pending = _client().get_limbo_status(m.get_current_project()).get("pending_rituals") or []
            has = next(((r.get("claim") or {}).get("user") for r in pending if r["id"] == rit["id"]), None) or {}
            if holder.removeprefix("@").casefold() in (has.get("id"), (has.get("name") or "").casefold()):
                user_id, name = has["id"], has["name"]
            else:
                who = m.resolve_teammate(holder)
                user_id, name = who.id, who.name
        result = _client().release_ritual(rit["id"], user_id)
        if result.get("released"):
            console.print(f"[green]Anyone can take '{esc(ritual_name)}' now.[/green]")
        else:
            console.print(f"[yellow]{esc(name or 'You')} did not hold '{esc(ritual_name)}'. Nothing changed.[/yellow]")
        return result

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
        rit = _named(rituals, ritual_name)
        document_id = resolve_document_id(document_ref, m.get_current_team()) if document_ref else None

        # Check if note is required (reject empty/whitespace-only notes)
        if rit.get("note_required", True) and not (note and note.strip()):
            on = f" --ticket {ticket_id}" if ticket_id else ""
            raise Fail(f"Attestation requires a note. This ritual asks: \"{rit['prompt']}\"", "note_required",
                       hint=f"Usage: chaotic ritual attest {ritual_name}{on} --note @FILE (Markdown; or --note - for stdin)")

        # Check if this is a ticket-level ritual (close or claim)
        if rit.get("trigger") in ("ticket_close", "ticket_claim"):
            if not ticket_id:
                trigger_type = "ticket-close" if rit.get("trigger") == "ticket_close" else "ticket-claim"
                raise Fail(f"Ritual '{ritual_name}' is a {trigger_type} ritual. Use --ticket <issue-id>.", "ticket_required")

            # Get the issue to get its ID
            issue = _client().get_issue_by_identifier(ticket_id)
            result = _client().attest_ritual_for_issue(
                rit["id"], issue["id"], note, document_id=document_id, url=url,
            )

            if result.get("approved_at"):
                console.print(f"[green]Ritual '{esc(ritual_name)}' cleared for {esc(ticket_id)}.[/green]")
                if result.get("approved_by") is None and result.get("approval_note"):
                    console.print(f"[yellow]{esc(result['approval_note'])}[/yellow]")
            else:
                waits = f"{' or '.join(result['asked'])}'s" if result.get("asked") else "human"
                console.print(f"[yellow]Ritual '{esc(ritual_name)}' attested for {esc(ticket_id)}, pending {esc(waits)} approval.[/yellow]")
                console.print(f"[dim]{esc(awaiting_next(result))}[/dim]")
            print_warnings(result)
        else:
            # Sprint ritual
            if ticket_id:
                console.print(f"[yellow]Note: --ticket ignored for sprint rituals.[/yellow]")

            result = _answer_or_give_it_back(lambda: _client().attest_ritual(
                rit["id"], project_id, note, document_id=document_id, url=url), note)

            if result.get("approved_at"):
                _say_sprint_answered(ritual_name, "cleared", result, project_id)
            else:
                console.print(f"[yellow]Ritual '{esc(ritual_name)}' attested, pending human approval.[/yellow]")
                console.print(f"[dim]{esc(AWAITING_APPROVAL_NEXT_SPRINT)}[/dim]")
        return result

    @ritual.command("approve")
    @click.argument("ritual_name")
    @click.option("--ticket", "ticket_id", help="Issue identifier, to approve a ticket's REVIEW attestation (e.g., CHT-123)")
    @click.option("--note", default=None, callback=resolve_content_value,
                  help="What you want whoever asked to know, e.g. which option you pick (optional). @file or - read it from a file or stdin")
    @_main().require_project
    @_main().handle_error
    def ritual_approve(ritual_name, ticket_id, note):
        """Approve a ritual attestation (for REVIEW mode).

        For a team admin or, where the ritual lets owners answer, whoever
        looks after the ticket's part. Never for whoever did the work.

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
        rit = _named(rituals, ritual_name)

        if rit.get("trigger") in ("ticket_close", "ticket_claim"):
            if not ticket_id:
                raise Fail(f"Ritual '{ritual_name}' is a ticket-level ritual. Use --ticket <issue-id>.", "ticket_required")
            issue = _client().get_issue_by_identifier(ticket_id)
            approval = _client().approve_issue_attestation(rit["id"], issue["id"], note)
            console.print(f"[green]Ritual '{esc(ritual_name)}' approved for {esc(ticket_id)}.[/green]")
            print_warnings(approval)
            print_note_outcome(approval, note)
            return approval
        if ticket_id:
            console.print("[yellow]Note: --ticket ignored for sprint rituals.[/yellow]")

        approval = _client().approve_ritual(rit["id"], project_id, note)

        _say_sprint_answered(ritual_name, "approved", approval, project_id)
        print_note_outcome(approval, note)
        return approval

    @ritual.command("reject")
    @click.argument("ritual_name")
    @click.option("--ticket", "ticket_id", required=True, help="Issue identifier of the ticket the ritual gates (e.g., CHT-123)")
    @click.option("--note", "--reason", "note", required=True, callback=resolve_content_value,
                  help="Why it is rejected (required): what the attester has to fix. @file or - read it from a file or stdin")
    @_main().require_project
    @_main().handle_error
    def ritual_reject(ritual_name, ticket_id, note):
        """Reject a ticket's GATE request or REVIEW attestation.

        For whoever may approve it.

        The gate stays pending and the ticket does not move: a REVIEW
        attestation is withdrawn so the agent attests again, and a GATE
        request waits until the requester asks again. The reason reaches
        the attester (and an agent's owner) in the inbox and the ticket's
        activity, and shows in `chaotic ritual pending`.
        """
        if not (note and note.strip()):
            raise Fail("A rejection needs a reason: --note \"what to fix\".", "note_required")
        m = _main()
        project_id = m.get_current_project()

        rituals = _client().get_rituals(project_id)
        rit = _named(rituals, ritual_name)
        if rit.get("trigger") not in ("ticket_close", "ticket_claim"):
            raise Fail(f"Ritual '{ritual_name}' is not a ticket-level ritual; only a ticket's close/claim rituals can be rejected.", "not_a_ticket_ritual")

        issue = _client().get_issue_by_identifier(ticket_id)
        rejection = _client().reject_ritual_for_issue(rit["id"], issue["id"], note.strip())
        attester_markup = principal_markup(rejection.get("attester"), rejection.get("attested_by_name"))
        to_markup = f" {attester_markup} has been told why." if attester_markup else ""
        console.print(f"[yellow]Ritual '{esc(ritual_name)}' rejected for {esc(ticket_id)}.[/yellow]{to_markup}")
        return rejection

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
        rit = _named(rituals, ritual_name)
        document_id = resolve_document_id(document_ref, m.get_current_team()) if document_ref else None

        # Check if this is a ticket-level ritual (close or claim)
        if rit.get("trigger") in ("ticket_close", "ticket_claim"):
            if not ticket_id:
                trigger_type = "ticket-close" if rit.get("trigger") == "ticket_close" else "ticket-claim"
                raise Fail(f"Ritual '{ritual_name}' is a {trigger_type} ritual. Use --ticket <issue-id>.", "ticket_required")

            # Get the issue to get its ID
            issue = _client().get_issue_by_identifier(ticket_id)
            result = _client().complete_gate_ritual_for_issue(
                rit["id"], issue["id"], note, document_id=document_id, url=url,
            )
            console.print(f"[green]Ritual '{esc(ritual_name)}' completed for {esc(ticket_id)}.[/green]")
            print_warnings(result)
        else:
            # Sprint ritual
            if ticket_id:
                console.print(f"[yellow]Note: --ticket ignored for sprint rituals.[/yellow]")

            result = _answer_or_give_it_back(lambda: _client().complete_gate_ritual(
                rit["id"], project_id, note, document_id=document_id, url=url), note)
            _say_sprint_answered(ritual_name, "completed", result, project_id)
        return result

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
            issue_id = _client().get_issue_by_identifier(ticket)["id"]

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
        return result
