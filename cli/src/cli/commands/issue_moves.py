"""Who has an issue and how far it is: claiming, assigning, closing, and the
rituals in the way."""
import sys

import click
import httpx

from ..markup import esc
from .quota_cmd import print_quota_line
from .ritual_cmd import print_approval_note
from .shared import (
    assignee_on,
    _report_close_followups,
    _client,
    attestations,
    report_attested,
    console,
    parse_duration,
    print_ritual_prompt,
    resolve_content_value,
)


# Priority levels in order (lowest to highest)
PRIORITY_LEVELS = ["no_priority", "low", "medium", "high", "urgent"]


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


def _pair_relations(dup_id: str, orig_id: str) -> dict:
    """The relations between the two tickets, by id, each as the
    (from, to, type) `create_relation` would take to make it again."""
    pair = {}
    for r in _client().get_relations(dup_id) or []:
        if not isinstance(r, dict) or r.get("related_issue_id") != orig_id:
            continue
        kind = "blocks" if r.get("relation_type") == "blocked_by" else r.get("relation_type")
        ends = (orig_id, dup_id) if r.get("direction") == "incoming" else (dup_id, orig_id)
        pair[r.get("id")] = (*ends, kind)
    return pair


def _failures():
    """What a request can fail with: the server's answer, or the network."""
    return (_main().APIError, httpx.HTTPError)


def _closed_after_all(duplicate: dict) -> bool | None:
    """After the close failed: is the ticket closed anyway? A timeout or a
    5xx can come after the server committed (CHT-255 review). True or False
    from a fresh read; None when that read fails too."""
    try:
        return _client().get_issue(duplicate["id"]).get("status") in ("done", "canceled")
    except _failures():
        return None


def _undo_relation(duplicate: dict, original: dict, before: dict, dup_identifier: str,
                   orig_identifier: str) -> str:
    """After a refused close: undo what linking did to the pair (CHT-255).
    Only this command's own change is undone: the duplicates row from the
    duplicate to the original, when it wasn't there before, and a relates_to
    the server upgraded into it or dropped for it, which is made again.
    Anything else between the two, someone else's, is left alone. Says what
    is left."""
    mine = (duplicate["id"], original["id"], "duplicates")
    try:
        now = _pair_relations(duplicate["id"], original["id"])
        for rel_id, rel in now.items():
            if rel == mine and before.get(rel_id) != mine:
                _client().delete_relation(duplicate["id"], rel_id)
        for rel_id, (src, dst, kind) in before.items():
            if kind == "relates_to" and now.get(rel_id) != (src, dst, kind):
                _client().create_relation(src, dst, kind)
    except _failures():
        return (f"{dup_identifier} is still open, but it may still be linked as a duplicate of {orig_identifier}; "
                f"see 'chaotic issue relations {dup_identifier}'.")
    return (f"{dup_identifier} is still open, and its links to {orig_identifier} are back as they were "
            "(one made again has a new id).")


def _partly_done(e: Exception, what_is_left: str) -> Exception:
    """The server's refusal (or the network's), in its own words and with
    its own code, and on a line of its own after it, what the command had
    done by then and what is left (CHT-255)."""
    fields = _main().error_fields(e)
    return _main().Reported({**fields, "error": f"{fields['error']}\n{what_is_left}"})


def register(issue):
    """Register these on the `issue` group."""

    @issue.command("duplicate")
    @click.argument("duplicate_identifier")
    @click.argument("original_identifier")
    @_main().require_auth
    @_main().handle_error
    @_main().json_result(lambda duplicate_identifier, **_: _client().get_issue_by_identifier(duplicate_identifier))
    def issue_duplicate(duplicate_identifier, original_identifier):
        """Mark an issue as a duplicate of another and close it.

        DUPLICATE_IDENTIFIER is the duplicate that will be closed.
        ORIGINAL_IDENTIFIER is the original issue to keep open.

        This will:
        1. Create a 'duplicates' relation
        2. Close the duplicate as 'canceled' (skips ritual checks)
        3. Add a comment explaining the closure

        If the close is refused (a sprint's pause, arrears, permission),
        the link this made is taken back and the ticket stays open.
        If a later step fails, the error says which part is missing.
        """
        duplicate = _client().get_issue_by_identifier(duplicate_identifier)
        original = _client().get_issue_by_identifier(original_identifier)

        # Validate not same issue
        if duplicate["id"] == original["id"]:
            raise click.ClickException("Cannot mark an issue as a duplicate of itself.")

        # Check if duplicate is already closed
        if duplicate["status"] in ("done", "canceled"):
            raise click.ClickException(
                f"{duplicate_identifier} is already {duplicate['status']}. "
                "Cannot mark a closed issue as duplicate."
            )

        # How the pair is related now, so a refused close can put it back:
        # the server upgrades or replaces a relates_to it had (CHT-255).
        before = _pair_relations(duplicate["id"], original["id"])

        # The relation first: a pair already related as 'blocks' is refused
        # here (CHT-2013), before anything is changed.
        _client().create_relation(duplicate["id"], original["id"], "duplicates")

        # Close the duplicate as canceled (skips rituals per CHT-171). This is
        # the step a pause, arrears or a permission refuses.
        try:
            _client().update_issue(duplicate["id"], status="canceled")
        except _failures() as e:
            closed = _closed_after_all(duplicate)
            if closed is None:
                raise _partly_done(e, (
                    f"Could not tell whether {duplicate_identifier} was closed; it is linked as a duplicate of "
                    f"{original_identifier}. See 'chaotic issue show {duplicate_identifier}'.")) from e
            if not closed:
                raise _partly_done(e, _undo_relation(duplicate, original, before, duplicate_identifier,
                                                     original_identifier)) from e
            # The close went through after all: carry on to the comment.

        try:
            _client().create_comment(duplicate["id"], f"Closed as duplicate of {original_identifier}.")
        except _failures() as e:
            raise _partly_done(e, f"{duplicate_identifier} is closed as a duplicate of {original_identifier}, "
                                  "but the comment saying so may not have been added.") from e

        console.print(f"[green]{esc(duplicate_identifier)} closed as duplicate of {esc(original_identifier)}.[/green]")

    @issue.command("assign")
    @click.argument("identifier")
    @click.argument("assignee", required=False)
    @click.option("--comment", "comment_text", help="Also add a comment to the issue", callback=resolve_content_value)
    @_main().require_auth
    @_main().handle_error
    @_main().json_result(lambda identifier, **_: _client().get_issue_by_identifier(identifier))
    def issue_assign(identifier, assignee, comment_text):
        """Assign an issue to a user.

        ASSIGNEE can be 'me' (assign to yourself), a user/agent ID, or a name/email.
        Omit ASSIGNEE to unassign.
        """
        iss = _client().get_issue_by_identifier(identifier)

        if assignee is None:
            _client().update_issue(iss["id"], assignee_id=None)
            console.print(f"[green]Issue {esc(identifier)} unassigned.[/green]")
        else:
            _client().update_issue(iss["id"], assignee_id=assignee_on(iss, assignee))
            console.print(f"[green]Issue {esc(identifier)} assigned.[/green]")
        if comment_text:
            _client().create_comment(iss["id"], comment_text)
            console.print(f"[green]Comment added to {esc(identifier)}.[/green]")

    @issue.command("move")
    @click.argument("identifier")
    @click.argument("status", type=click.Choice(["backlog", "todo", "in_progress", "in_review", "done", "canceled"], case_sensitive=False))
    @_main().require_auth
    @_main().handle_error
    @_main().json_result(lambda identifier, **_: _client().get_issue_by_identifier(identifier))
    def issue_move(identifier, status):
        """Move an issue to a different status.

        Shortcut for 'issue update IDENTIFIER --status STATUS'.
        """
        iss = _client().get_issue_by_identifier(identifier)
        _report_close_followups(_client().update_issue(iss["id"], status=status))
        console.print(f"[green]Issue {esc(identifier)} moved to {esc(status.replace('_', ' ').title())}.[/green]")

    @issue.command("close")
    @click.argument("identifier")
    @click.option("--attest", "attest_specs", multiple=True, metavar="RITUAL:NOTE",
                  help="Attest a pending ticket ritual with a note before closing "
                       "(repeatable), e.g. --attest 'close-gate:ADR written'. The note may be @FILE, or - for stdin. "
                       "Lets non-interactive callers satisfy note-required close "
                       "rituals instead of stranding a blocked intent (CHT-1326).")
    @_main().require_auth
    @_main().handle_error
    @_main().json_result(lambda identifier, **_: _client().get_issue_by_identifier(identifier))
    def issue_close(identifier, attest_specs):
        """Close an issue (move to done).

        Shortcut for 'issue move IDENTIFIER done'. Pending close rituals
        can be attested inline with repeated --attest 'name:note'.
        """
        iss = _client().get_issue_by_identifier(identifier)
        closed = _client().update_issue(iss["id"], status="done", **attestations(attest_specs))
        report_attested(closed)
        _report_close_followups(closed)
        console.print(f"[green]Issue {esc(identifier)} closed.[/green]")

    @issue.command("complete")
    @click.argument("identifier")
    @click.option("--attest", "attest_specs", multiple=True, metavar="RITUAL:NOTE",
                  help="Attest a pending ticket ritual with a note before closing "
                       "(repeatable). The note may be @FILE, or - for stdin. See 'issue close --help' (CHT-1326).")
    @_main().require_auth
    @_main().handle_error
    def issue_complete(identifier, attest_specs):
        """Mark an issue as done.

        Alias for 'issue close IDENTIFIER'.
        """
        # No @json_result here: issue_close.callback(...) below runs
        # close's own full decorator stack (including its json_result),
        # which already sees --json via the shared ctx.obj this command's
        # own @json_option just set. Adding a second json_result here
        # would double-emit the JSON payload (CHT-1222). Keyword call so
        # close's json_result build lambda (identifier, **_) still sees
        # a single positional-free signature (same shape as issue_start).
        return issue_close.callback(identifier=identifier, attest_specs=attest_specs)

    @issue.command("wontfix")
    @click.argument("identifier")
    @_main().require_auth
    @_main().handle_error
    @_main().json_result(lambda identifier, **_: _client().get_issue_by_identifier(identifier))
    def issue_wontfix(identifier):
        """Mark an issue as wontfix (canceled).

        Use this when you decide not to do an issue. Unlike 'issue close',
        this does not require ticket-level rituals to be completed.
        """
        iss = _client().get_issue_by_identifier(identifier)
        if iss["status"] == "canceled":
            console.print(f"[dim]Issue {esc(identifier)} is already canceled.[/dim]")
            return iss
        _report_close_followups(_client().update_issue(iss["id"], status="canceled"))
        console.print(f"[green]Issue {esc(identifier)} marked as wontfix (canceled).[/green]")

    @issue.command("cancel")
    @click.argument("identifier")
    @_main().require_auth
    @_main().handle_error
    def issue_cancel(identifier):
        """Cancel an issue.

        Alias for 'issue wontfix IDENTIFIER'.
        """
        # See issue_complete's comment: no @json_result here, delegates
        # to wontfix's own (CHT-1222).
        return issue_wontfix.callback(identifier)

    @issue.command("claim")
    @click.argument("identifier")
    @click.option("--lease", "lease_spec", default=None,
                  help="Claim lease duration override (e.g. 30m, 4h, 1h30m). "
                       "Default: server-configured (CHT-1246).")
    @click.option("--attest", "attest_specs", multiple=True, metavar="RITUAL:NOTE",
                  help="Attest a pending claim ritual with a note before claiming "
                       "(repeatable), e.g. --attest 'claim-gate:branch cut'. "
                       "The note may be @FILE, or - for stdin. See 'issue close --help' (CHT-1326).")
    @_main().require_auth
    @_main().handle_error
    @_main().json_result(lambda identifier, **_: _client().get_issue_by_identifier(identifier))
    def issue_claim(identifier, lease_spec, attest_specs):
        """Assign an issue to yourself and move to in_progress.

        Shortcut for 'issue assign IDENTIFIER me' + 'issue move IDENTIFIER in_progress'.
        Acquires (or, if you already hold the ticket, extends/heartbeats)
        a claim lease -- see 'chaotic issue ready' and CHT-1246. A lease
        that expires while still IN_PROGRESS is auto-released back to
        todo the next time anyone reads or lists the issue; it stays
        assigned to you, and anyone else's 'issue start' takes it over.
        Pending claim rituals can be attested inline with repeated
        --attest 'name:note'. Where the project counts only todo as ready,
        a backlog issue is refused until someone moves it to todo.
        """
        lease_seconds = parse_duration(lease_spec, flag_name="--lease")
        iss = _client().get_issue_by_identifier(identifier)
        user = _client().get_me()
        kwargs = {"assignee_id": user["id"], "status": "in_progress", **attestations(attest_specs)}
        if lease_seconds is not None:
            kwargs["lease_seconds"] = int(lease_seconds)
        claimed = _client().update_issue(iss["id"], **kwargs)
        report_attested(claimed)
        console.print(f"[green]Issue {esc(identifier)} claimed and moved to In Progress.[/green]")
        if isinstance(claimed, dict) and claimed.get("claim_pending_review"):
            console.print(
                "[yellow]A human still has to review what you attested.[/yellow] You can work meanwhile. "
                "The ticket cannot close until they approve, and a rejection puts it back in todo, unassigned."
            )
        print_quota_line(_client(), iss.get("project_id"))

    @issue.command("start")
    @click.argument("identifier")
    @click.option("--lease", "lease_spec", default=None,
                  help="Claim lease duration override (e.g. 30m, 4h, 1h30m). "
                       "Default: server-configured (CHT-1246).")
    @click.option("--attest", "attest_specs", multiple=True, metavar="RITUAL:NOTE",
                  help="Attest a pending claim ritual with a note before claiming "
                       "(repeatable). The note may be @FILE, or - for stdin. See 'issue close --help' (CHT-1326).")
    @_main().require_auth
    @_main().handle_error
    def issue_start(identifier, lease_spec, attest_specs):
        """Start working on an issue.

        Alias for 'issue claim IDENTIFIER [--lease ...]'.
        """
        # See issue_complete's comment: no @json_result here, delegates
        # to claim's own (CHT-1222). Keyword call (unlike the other
        # single-arg aliases above): claim's build lambda only spreads
        # **kwargs, and Click's own normal invocation always calls by
        # keyword too, so this matches that shape instead of overloading
        # positional args onto a 2-arg callback.
        return issue_claim.callback(
            identifier=identifier, lease_spec=lease_spec, attest_specs=attest_specs,
        )

    @issue.command("rituals")
    @click.argument("identifier")
    @_main().require_auth
    @_main().handle_error
    def issue_rituals(identifier):
        """Show pending rituals for an issue.

        Displays which ticket-level rituals (close or claim) still need to be
        completed before the issue can be claimed or marked done.
        """
        m = _main()
        iss = _client().get_issue_by_identifier(identifier)
        status = _client().get_pending_issue_rituals(iss["id"])
        pending = status.get("pending_rituals", [])
        completed = status.get("completed_rituals", [])

        if m.is_json_output():
            m.output_json(status)
            return

        if not pending and not completed:
            console.print(f"[dim]No ticket-level rituals configured for this project.[/dim]")
            return

        console.print(f"[bold]Ticket-level rituals for {esc(identifier)}:[/bold]")

        for r in completed:
            console.print(f"  [green]\u2713[/green] {esc(r['name'])}")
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
                    att = r["attestation"]
                    if att.get("note"):
                        console.print(f"      [dim]Note: {esc(att['note'])}[/dim]")
            else:
                console.print(f"  [red]\u25cb[/red] {esc(r['name'])} {mode_markup}")
                print_ritual_prompt(r['prompt'])

        if pending:
            console.print(f"\n[dim]Run 'chaotic ritual attest <name> --ticket {esc(identifier)}' to attest.[/dim]")

    @issue.command("escalate")
    @click.argument("identifier")
    @_main().require_auth
    @_main().handle_error
    @_main().json_result(lambda identifier, **_: _client().get_issue_by_identifier(identifier))
    def issue_escalate(identifier):
        """Bump issue priority up one level.

        Increases priority: no_priority -> low -> medium -> high -> urgent.
        If already at urgent, no change is made.

        Example: chaotic issue escalate CHT-123
        """
        iss = _client().get_issue_by_identifier(identifier)
        current = iss.get("priority", "no_priority")

        try:
            current_index = PRIORITY_LEVELS.index(current)
        except ValueError:
            current_index = 0  # Default to no_priority if unknown

        if current_index >= len(PRIORITY_LEVELS) - 1:
            console.print(f"[yellow]Issue {esc(identifier)} is already at highest priority (urgent).[/yellow]")
            return

        new_priority = PRIORITY_LEVELS[current_index + 1]
        _client().update_issue(iss["id"], priority=new_priority)
        console.print(f"[green]Issue {esc(identifier)} priority escalated: {esc(current)} \u2192 {esc(new_priority)}[/green]")

    @issue.command("deescalate")
    @click.argument("identifier")
    @_main().require_auth
    @_main().handle_error
    @_main().json_result(lambda identifier, **_: _client().get_issue_by_identifier(identifier))
    def issue_deescalate(identifier):
        """Bump issue priority down one level.

        Decreases priority: urgent -> high -> medium -> low -> no_priority.
        If already at no_priority, no change is made.

        Example: chaotic issue deescalate CHT-123
        """
        iss = _client().get_issue_by_identifier(identifier)
        current = iss.get("priority", "no_priority")

        try:
            current_index = PRIORITY_LEVELS.index(current)
        except ValueError:
            current_index = 0  # Default to no_priority if unknown

        if current_index <= 0:
            console.print(f"[yellow]Issue {esc(identifier)} is already at lowest priority (no_priority).[/yellow]")
            return

        new_priority = PRIORITY_LEVELS[current_index - 1]
        _client().update_issue(iss["id"], priority=new_priority)
        console.print(f"[green]Issue {esc(identifier)} priority deescalated: {esc(current)} \u2192 {esc(new_priority)}[/green]")
