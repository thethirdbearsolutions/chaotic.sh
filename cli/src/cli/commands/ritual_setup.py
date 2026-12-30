"""Setting rituals up: creating, changing and removing them, and their
groups."""
import json as json_module
import sys

import click
from ..output import Fail, yes_option
from ..markup import esc

from .shared import _client, _named, conditions_text, console, resolve_content_value


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


def _only_in_the_web_app(ctx, param, given: bool) -> None:
    """These loosen a gate, so only a person turns them on. Without the
    flag, Click offers whoever tries it the one that turns it off."""
    if given:
        raise Fail(
            f"Only a person signed in to the web app can turn on {param.opts[0]}.", "person_required",
            hint="Project settings, the ritual: "
            + ("Who can approve" if param.name == "owner_review" else "Let work start before a person approves") + ".",
        )


# How ritual conditions read, for every surface that sets them (CHT-1459).
# Semantics: RitualService._evaluate_conditions.
CONDITIONS_HELP = (
    "JSON conditions a ticket must meet for this ticket_close/ticket_claim ritual to apply, "
    "e.g. '{\"estimate__gte\": 3, \"issue_type__in\": [\"bug\", \"feature\"]}'. "
    "Keys are field__operator: fields estimate, priority, issue_type, status, labels, "
    "assignee and sprint (by id, e.g. '{\"assignee__isnull\": true}' for tickets nobody holds); "
    "operators eq, in (a list), gte and lte (estimate only, and include the value), "
    "contains (labels: a name, or a list the ticket must have all of), isnull (true/false). "
    "assignee and sprint ids come from `chaotic team roster --json` (user_id) and `chaotic sprint list --json`. "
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


def register(ritual):
    """Register these on the `ritual` group."""

    @ritual.command("create")
    @click.argument("name")
    @click.argument("ritual_prompt", required=False)
    @click.option("--prompt-file", "prompt_file", metavar="PATH",
                  help="Read the prompt from PATH (- for stdin) instead of RITUAL_PROMPT: safe for `backticks` and $VARS")
    @click.option("--mode", default="auto", type=click.Choice(["auto", "review", "gate"]),
                  help="Who may answer: auto (anyone on the team), review (anyone, then it needs approval), gate (only a person)")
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
    @yes_option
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
          (--prompt-file - reads stdin). RITUAL_PROMPT is always the text
          itself, @FILE and - included. Use the file when the prompt has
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
    @click.option("--conditions", help=CONDITIONS_HELP + " Replaces every condition the ritual has, so give them all; '{}' clears them.")
    @click.option("--no-claim-before-approval", "claims_wait", is_flag=True,
                  help="Make claims wait for a human's approval again. Letting them go ahead of it "
                       "is turned on only in the web app, by a person signed in there (CHT-1379)")
    @click.option("--claim-before-approval", is_flag=True, hidden=True, expose_value=False, callback=_only_in_the_web_app)
    @click.option("--owner-review", is_flag=True, hidden=True, expose_value=False, callback=_only_in_the_web_app)
    @click.option("--no-owner-review", "admins_only", is_flag=True,
                  help="Only team admins answer it again. Letting owners answer is turned on only in the "
                       "web app, by a person signed in there")
    @_main().require_project
    @_main().handle_error
    def ritual_update(ritual_name, new_prompt, prompt_file, new_name, mode, note_required, artifact, group, weight, percentage, conditions, claims_wait, admins_only):
        """Update a ritual's prompt, name, mode, group or conditions.

        RITUAL_NAME is the current name of the ritual to update.

        \b
        Conditions use Django-style lookups:
          estimate__gte: 3    (estimate >= 3)
          estimate__lte: 5    (estimate <= 5)
          priority__in: ["urgent", "high"]
          issue_type__eq: "bug"
          assignee__isnull: true   (nobody holds the ticket)
          sprint__eq: "<sprint id>"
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
        rit = _named(rituals, ritual_name)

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
        if admins_only:
            kwargs["owner_review"] = None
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
                matching = _named(groups, group, "ritual group")
                kwargs["group_id"] = matching["id"]

        if not kwargs:
            raise Fail("No changes specified. Use --prompt, --prompt-file, --name, --mode, --group, --weight, --percentage, or --conditions.", "nothing_to_change")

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
        return result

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
        rit = _named(rituals, ritual_name)

        if not yes:
            if not m.confirm_action(f"Delete ritual '{ritual_name}'?"):
                console.print("[yellow]Cancelled.[/yellow]")
                raise SystemExit(0)

        _client().delete_ritual(rit["id"])
        console.print(f"[green]Ritual '{esc(ritual_name)}' deleted.[/green]")
        return {"deleted": True, "id": rit["id"], "name": ritual_name}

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
        rit = _named(rituals, ritual_name, see="chaotic ritual list --deleted")

        if rit.get("is_active", True):
            console.print(f"[yellow]Ritual '{esc(ritual_name)}' is already active.[/yellow]")
            return

        result = _client().update_ritual(rit["id"], is_active=True)
        console.print(f"[green]Ritual '{esc(ritual_name)}' restored.[/green]")
        return result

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
        return result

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
        group = _named(groups, name, "ritual group")

        kwargs = {}
        if new_name:
            kwargs["name"] = new_name
        if mode:
            kwargs["selection_mode"] = mode

        if not kwargs:
            raise Fail("No changes specified. Use --new-name or --mode.", "nothing_to_change")

        result = _client().update_ritual_group(group["id"], **kwargs)
        console.print(f"[green]Ritual group '{esc(result['name'])}' updated.[/green]")
        return result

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
        group = _named(groups, name, "ritual group")

        if not yes:
            if not m.confirm_action(f"Delete ritual group '{name}'? (rituals will be ungrouped)"):
                console.print("[dim]Cancelled.[/dim]")
                return

        _client().delete_ritual_group(group["id"])
        console.print(f"[green]Ritual group '{esc(name)}' deleted. Rituals ungrouped.[/green]")
        return {"deleted": True, "id": group["id"], "name": name}
