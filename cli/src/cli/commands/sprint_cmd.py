"""Sprint management commands."""
import sys

import click
import httpx
from chaotic_mcp_tools.limbo import ONE_ANSWER, owed
from chaotic_mcp_tools.shapes import with_budget_state
from rich.panel import Panel
from ..markup import Table, esc, plain

from .agent import _UUID
from .shared import _client, budget_source, console, print_sprint_panel, resolve_content_value


# One line, printed by `sprint list` / `sprint current` / `sprint budget`
# (CHT-1366): the moment a reader sees a sprint is the moment they assume
# it is a calendar period. It is not.
_SPRINT_EXPLAINER_MARKUP = (
    "[dim]a spent budget ends a sprint, not a date; "
    "activated/closed record when that happened[/dim]"
)


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


def _parse_budget_amount(value):
    """Parse a budget CLI arg as an integer point count (>= 1, mirrors backend ge=1)."""
    try:
        amount = int(value)
    except ValueError:
        raise click.ClickException(f"Invalid budget amount: '{value}' (expected an integer).")
    if amount < 1:
        raise click.ClickException(f"Invalid budget amount: {amount} (must be at least 1).")
    return amount


def _print_budget_panel(result):
    """Render the read-only budget breakdown panel for a sprint."""
    result = with_budget_state(result)
    name = result["name"]
    budget = result.get("budget")
    spent = result.get("points_spent", 0)
    source = budget_source(result)
    source_markup = f"Budget source: {esc(source)}\n" if source else ""

    if budget is None:
        console.print(Panel(
            f"[bold]{esc(name)}[/bold]\n"
            f"Budget: [dim]Unlimited[/dim]\n"
            f"{source_markup}"
            f"Spent: {esc(spent)} points",
            title="Sprint Budget"
        ))
        return

    if result["in_arrears"]:
        status_markup = f"Arrears: [red]{esc(result['arrears_by'])} points over budget[/red]\nStatus: [red bold]BLOCKED - close sprint to continue[/red bold]"
    else:
        status_markup = f"Remaining: {esc(result['points_remaining'])} points\nStatus: [green]OK[/green]"

    console.print(Panel(
        f"[bold]{esc(name)}[/bold]\n"
        f"Budget: {esc(budget)} points\n"
        f"{source_markup}"
        f"Spent: {esc(spent)} points\n"
        f"{status_markup}\n"
        f"[dim]spent = points from tickets CLOSED while this sprint is active "
        f"(unestimated = 1pt); one active sprint at a time, close to rotate; "
        f"a spent budget ends a sprint, not a date[/dim]",
        title="Sprint Budget"
    ))


def register(cli):
    """Register sprint commands on the CLI group."""

    @cli.group()
    def sprint():
        """Sprint management commands."""
        pass

    @sprint.command("create")
    @click.argument("name", required=False)
    @click.option("--budget", type=int, hidden=True)
    @click.option("--no-budget", is_flag=True, hidden=True)
    # Not read as @file or - (stdin): the value is ignored, so reading it
    # would only block on stdin or fail on a missing file (PR #729 review, M2).
    @click.option("--description", hidden=True)
    @_main().require_project
    @_main().handle_error
    def sprint_create(name, budget, no_budget, description):
        """Sprints are created automatically: shows the current one.

        A project always has an active sprint and a planned next one;
        'sprint close' ends the active sprint and starts the next. A name
        or option given here is ignored, with a warning (CHT-2212).
        """
        m = _main()
        if name is not None or budget is not None or no_budget or description is not None:
            # Say so rather than drop them (loop review). A warning, not an
            # error: agents call `sprint create` to make sure a sprint
            # exists, and it does (PR #729 review, M6). The console sends
            # it to stderr under --json, so stdout stays one JSON value (I1).
            console.print(
                "[yellow]The name and options given were ignored: "
                "sprints are created and named automatically.[/yellow]"
            )
        project_id = m.get_current_project()
        result = _client().get_current_sprint(project_id)
        if m.is_json_output():
            m.output_json(result)
            return
        console.print(
            "[yellow]Sprints are managed automatically. Current sprint (run 'chaotic sprint close' "
            "to end it and start the next):[/yellow]"
        )
        print_sprint_panel(result)

    @sprint.command("list")
    @click.option("--status", type=click.Choice(["planned", "active", "completed"]))
    @_main().require_project
    @_main().handle_error
    def sprint_list(status):
        """List sprints in current project."""
        m = _main()
        sprints = _client().get_sprints(m.get_current_project(), status)

        # JSON output mode (CHT-170)
        if m.is_json_output():
            m.output_json(sprints)
            return

        if not sprints:
            console.print("[yellow]No sprints found.[/yellow]")
            return

        table = Table(title="Sprints")
        table.add_column("ID", style="dim")
        table.add_column("Name")
        table.add_column("Status")
        table.add_column("Budget")
        table.add_column("Activated")
        table.add_column("Closed")

        for s in sprints:
            budget_cell = "unlimited" if s.get("budget") is None else str(s["budget"])
            source = budget_source(s)
            if source:
                budget_cell += f" ({source})"
            table.add_row(
                s["id"],
                s["name"],
                s["status"].title(),
                budget_cell,
                s.get("activated_at", "-")[:10] if s.get("activated_at") else "-",
                s.get("closed_at", "-")[:10] if s.get("closed_at") else "-"
            )

        console.print(table)
        console.print(_SPRINT_EXPLAINER_MARKUP)

    @sprint.command("current")
    @_main().require_project
    @_main().handle_error
    def sprint_current():
        """Show the current (active) sprint."""
        m = _main()
        result = _client().get_current_sprint(m.get_current_project())
        if m.is_json_output():
            m.output_json(result)
            return
        print_sprint_panel(result, title="Current Sprint")
        console.print(_SPRINT_EXPLAINER_MARKUP)

    @sprint.command("status")
    @_main().require_project
    @_main().handle_error
    def sprint_status():
        """Show current sprint status (alias for 'current')."""
        return sprint_current.callback()

    @sprint.command("budget")
    @click.argument("sprint_id", required=False)
    @click.argument("amount", required=False)
    @click.option(
        "--default", "follow_default", is_flag=True,
        help="Make a planned sprint follow the project default budget again "
             "(SPRINT_ID defaults to the next planned sprint).",
    )
    @_main().require_project
    @_main().handle_error
    def sprint_budget(sprint_id, amount, follow_default):
        """Show or set a sprint's point budget.

        \b
        No args:           show the active sprint's budget.
        AMOUNT:             set the active sprint's budget, e.g. 'sprint budget 25'.
        SPRINT_ID AMOUNT:   set that sprint's budget instead of the active one.
        [SPRINT_ID] --default: a planned sprint follows the project default
                           again (default: the next planned sprint).

        A lone numeric arg is always AMOUNT for the active sprint (never a
        sprint-number lookup); a lone non-numeric arg is SPRINT_ID and shows
        that sprint's budget read-only. With --default a lone arg is always
        SPRINT_ID.

        A planned sprint's budget follows the project's default sprint
        budget until you set it here; --default undoes that.
        """
        m = _main()
        project_id = m.get_current_project()

        if follow_default:
            if amount is not None:
                raise click.UsageError("--default takes no AMOUNT: it sets the budget to the project default.")
            target_id = m.resolve_sprint_id(sprint_id or "next", project_id)
            result = _client().update_sprint(target_id, budget_follows_default=True)
            if m.is_json_output():
                m.output_json(result)
                return
            budget = result.get("budget")
            console.print(
                f"[green]'{esc(result['name'])}' follows the project default budget again "
                f"({'unlimited' if budget is None else esc(budget) + ' points'}).[/green]"
            )
            if budget is None:
                # The project default is unlimited (PR #391 review L1).
                console.print(
                    "[yellow]Warning: the project has no default sprint budget, so this sprint "
                    "(and later sprints that follow the default) will have no budget and "
                    "arrears will not apply. Set one with 'chaotic project update "
                    "--default-sprint-budget N'.[/yellow]"
                )
            return

        set_amount = None
        target_id = None
        if amount is not None:
            # Two args: SPRINT_ID AMOUNT.
            target_id = m.resolve_sprint_id(sprint_id, project_id)
            set_amount = _parse_budget_amount(amount)
        elif sprint_id is not None:
            # A lone numeric arg is AMOUNT-for-active; a non-numeric arg is a
            # SPRINT_ID read. Only validate the range once we know it's numeric.
            try:
                int(sprint_id)
            except ValueError:
                target_id = m.resolve_sprint_id(sprint_id, project_id)
            else:
                set_amount = _parse_budget_amount(sprint_id)

        if set_amount is not None:
            if target_id is None:
                target_id = m.resolve_sprint_id("current", project_id)
            # Same write path as 'sprint update --budget'.
            result = _client().update_sprint(target_id, budget=set_amount)
            if m.is_json_output():
                m.output_json(result)
                return
            console.print(f"[green]Budget for '{esc(result['name'])}' set to {esc(set_amount)} points.[/green]")
            if budget_source(result) == "set by hand":
                console.print(
                    "[dim]It no longer follows the project default; "
                    f"'chaotic sprint budget {esc(target_id)} --default' undoes that.[/dim]"
                )
            return

        result = _client().get_sprint(target_id) if target_id else _client().get_current_sprint(project_id)
        if m.is_json_output():
            m.output_json(result)
            return
        _print_budget_panel(result)

    @sprint.command("show")
    @click.argument("sprint_id", required=False)
    @click.option("--current", "-c", "show_current", is_flag=True, help="Show the current (active) sprint")
    @_main().require_project
    @_main().handle_error
    def sprint_show(sprint_id, show_current):
        """Show sprint details and its issues.

        If no SPRINT_ID is given, shows the current (active) sprint.
        Use --current to explicitly request the active sprint.
        """
        m = _main()
        project_id = m.get_current_project()
        if show_current or not sprint_id:
            resolved_id = m.resolve_sprint_id("current", project_id)
        else:
            resolved_id = m.resolve_sprint_id(sprint_id, project_id)
        result = _client().get_sprint(resolved_id)

        # JSON output mode (CHT-170)
        if m.is_json_output():
            issues = _client().get_issues(project_id=result.get("project_id", project_id), sprint_id=result["id"])
            result['issues'] = issues
            m.output_json(result)
            return

        print_sprint_panel(result)

        # Fetch and display the sprint's issues
        issues = _client().get_issues(project_id=result.get("project_id", project_id), sprint_id=result["id"])
        if not issues:
            console.print("[dim]No issues in this sprint.[/dim]")
            return

        table = Table(title="Sprint Issues")
        table.add_column("ID")
        table.add_column("Title")
        table.add_column("Status")
        table.add_column("Priority")
        table.add_column("Estimate")

        for i in issues:
            table.add_row(
                i["identifier"],
                i["title"][:50] + ("..." if len(i["title"]) > 50 else ""),
                i["status"].replace("_", " ").title(),
                i["priority"].replace("_", " ").title(),
                "-" if i.get("estimate") is None else str(i["estimate"]),
            )

        console.print(table)

    @sprint.command("close")
    @click.argument("sprint_id", required=False)
    @click.option("--project", "project_key", help="Project (ID, key, or name) - overrides current project")
    @_main().require_team
    @_main().handle_error
    def sprint_close(sprint_id, project_key):
        """Close the current sprint and rotate to next.

        SPRINT_ID can be a full ID, prefix, or omitted for current sprint.
        If the project has sprint rituals, the sprint goes into limbo until each
        has one answer, for the whole team.

        Arrears is per project: when a refusal names a project other than
        your current one, close that project's sprint with --project KEY.
        """
        m = _main()
        if project_key:
            current_project_id = m.usable_project()
            project = m.resolve_project(project_key)
        else:
            current_project_id = m.need_project(
                "No project selected. Pass --project KEY, or run 'chaotic project use KEY'."
            )
            project = _client().get_project(current_project_id)
        project_id = project["id"]
        key = project.get("key") or project_id
        sprint_id = m.resolve_sprint_id(sprint_id or "current", project_id)

        result = _client().close_sprint(sprint_id)

        if result.get("limbo"):
            # Limbo is not a rotation: the sprint is still the active one,
            # so arrears still blocks this project until the rituals clear.
            # Closing again does nothing but fail (CHT-1270).
            console.print(
                f"[yellow]Sprint '{esc(result['name'])}' in {esc(key)} entered limbo: it has not rotated yet, "
                f"and {esc(key)} stays blocked until its sprint rituals are done.[/yellow]"
            )
            try:
                rituals = _client().get_limbo_status(project_id).get("pending_rituals") or []
            except Exception:
                rituals = []  # the close went through: a failed look must not read as a failed close
            if rituals:
                for line in [ONE_ANSWER, *owed(rituals)]:
                    console.print(esc(line))
            if project_id != current_project_id:
                console.print(f"Run `chaotic project use {esc(key)}`, then `chaotic ritual pending` to continue.")
            else:
                console.print("Run `chaotic ritual pending` to continue.")
            return result

        console.print(f"[green]Sprint '{esc(result['name'])}' in {esc(key)} closed. Next sprint is now active.[/green]")
        # Say what the caller actually needs to know -- "am I unblocked?" --
        # from the sprint that is active now, not the closed one, which
        # stays over budget forever (CHT-1351, CHT-1270). The close has
        # already committed, so a failed lookup must not read as a failed
        # close and invite another one.
        try:
            active = _client().get_current_sprint(project_id)
        except Exception:
            return result
        state = with_budget_state(active)
        budget = active.get("budget")
        spent = active.get("points_spent") or 0
        # "No longer in arrears" only when the closed sprint was: on a
        # project that never went over budget it read as if something had
        # been wrong (CHT-2216).
        was_in_arrears = with_budget_state(result)["in_arrears"]
        if budget is None:
            console.print(f"Now active: '{esc(active.get('name'))}' (no budget).")
        elif state["in_arrears"]:
            console.print(
                f"[red]Now active: '{esc(active.get('name'))}' ({esc(spent)}/{esc(budget)} points), "
                f"which is itself over budget.[/red]"
            )
        else:
            console.print(
                f"Now active: '{esc(active.get('name'))}' ({esc(spent)}/{esc(budget)} points)."
            )
        if was_in_arrears and not state["in_arrears"]:
            console.print(f"{esc(key)} is no longer in arrears.")
        return {**result, "active_sprint": active}

    @sprint.command("update")
    @click.argument("sprint_id", required=False)
    @click.option("--name", help="Sprint name")
    @click.option("--description", help="Sprint description", callback=resolve_content_value)
    @click.option("--budget", type=int, help="Point budget for the sprint")
    @click.option("--no-budget", is_flag=True, help="Remove budget limit (unlimited)")
    @_main().require_auth
    @_main().handle_error
    def sprint_update(sprint_id, name, description, budget, no_budget):
        """Update a sprint.

        SPRINT_ID can be a full ID, prefix, or 'current'. Defaults to current sprint if omitted.
        """
        m = _main()
        if sprint_id is None:
            project_id = m.need_project(
                "No project selected and no SPRINT_ID given. Run 'chaotic project use <key>' first."
            )
            sprint_id = m.resolve_sprint_id("current", project_id)
        elif project_id := (m.usable_project() if _UUID.fullmatch(sprint_id) else m.get_current_project()):
            sprint_id = m.resolve_sprint_id(sprint_id, project_id)
        data = {}
        if name is not None:
            data["name"] = name
        if description is not None:
            data["description"] = description
        if no_budget:
            data["budget"] = None
        elif budget is not None:
            data["budget"] = budget

        if not data:
            console.print("[yellow]No updates provided.[/yellow]")
            return

        result = _client().update_sprint(sprint_id, **data)
        console.print(f"[green]Sprint '{esc(result['name'])}' updated.[/green]")
        return result

    @sprint.command("add")
    @click.argument("identifiers", nargs=-1, required=True)
    @_main().require_auth
    @_main().handle_error
    def sprint_add(identifiers):
        """Add issues to the current sprint.

        IDENTIFIERS are issue identifiers (e.g., CHT-123 CHT-456).

        \b
        Examples:
            chaotic sprint add CHT-123
            chaotic sprint add CHT-123 CHT-456 CHT-789
        """
        m = _main()
        project_id = m.need_project("No project selected. Run 'chaotic project use <key>' first.")
        sprint_id = m.resolve_sprint_id("current", project_id)

        # Note: the backend's /issues/batch-update endpoint intentionally
        # excludes sprint_id (status/assignee/sprint changes need
        # per-issue validation), so this can't collapse to a single batch
        # call. Instead: continue past per-identifier failures (rather
        # than aborting the whole batch on the first bad identifier) and
        # report per-issue success/failure -- both in --json and as
        # per-line text -- so a partial-failure run over many identifiers
        # is machine-diagnosable (CHT-1222).
        results = []
        for identifier in identifiers:
            try:
                issue = _client().get_issue_by_identifier(identifier)
                _client().update_issue(issue["id"], sprint_id=sprint_id)
                console.print(f"[green]Added {esc(issue['identifier'])} to current sprint.[/green]")
                results.append({"identifier": issue["identifier"], "id": issue["id"], "success": True})
            except (m.APIError, httpx.HTTPError) as e:
                # httpx.HTTPError too: a transient transport failure
                # (ConnectError/Timeout) mid-batch shouldn't discard the
                # per-issue results accumulated so far by escaping to the
                # outer handle_error (CHT-1222).
                click.echo(f"Error: Failed to add {identifier}: {plain(m.error_fields(e)['error'])}", err=True)
                # error_code too: a lost update says write_outcome_unknown (CHT-1957).
                results.append({"identifier": identifier, "success": False, **m.error_fields(e)})

        any_failed = any(not r["success"] for r in results)
        if m.is_json_output():
            m.output_json({"sprint_id": sprint_id, "results": results})
        if any_failed:
            raise SystemExit(1)

    @sprint.command("remove")
    @click.argument("identifiers", nargs=-1, required=True)
    @_main().require_auth
    @_main().handle_error
    def sprint_remove(identifiers):
        """Remove issues from their sprint.

        IDENTIFIERS are issue identifiers (e.g., CHT-123 CHT-456).

        \b
        Examples:
            chaotic sprint remove CHT-123
            chaotic sprint remove CHT-123 CHT-456
        """
        m = _main()
        # See sprint_add's comment: batch-update can't cover sprint_id, so
        # this continues past per-identifier failures and reports
        # per-issue success/failure instead (CHT-1222).
        results = []
        for identifier in identifiers:
            try:
                issue = _client().get_issue_by_identifier(identifier)
                _client().update_issue(issue["id"], sprint_id=None)
                console.print(f"[green]Removed {esc(issue['identifier'])} from sprint.[/green]")
                results.append({"identifier": issue["identifier"], "id": issue["id"], "success": True})
            except (m.APIError, httpx.HTTPError) as e:
                # See sprint_add: transport errors also get per-issue
                # reporting instead of aborting the batch (CHT-1222).
                click.echo(f"Error: Failed to remove {identifier}: {plain(m.error_fields(e)['error'])}", err=True)
                # error_code too: a lost update says write_outcome_unknown (CHT-1957).
                results.append({"identifier": identifier, "success": False, **m.error_fields(e)})

        any_failed = any(not r["success"] for r in results)
        if m.is_json_output():
            m.output_json({"results": results})
        if any_failed:
            raise SystemExit(1)

    @sprint.command("issues")
    @_main().require_project
    @_main().handle_error
    def sprint_issues():
        """List issues in the current sprint.

        Shorthand for 'chaotic issue list --sprint current'.
        """
        m = _main()
        project_id = m.get_current_project()
        sprint_id = m.resolve_sprint_id("current", project_id)
        issues = _client().get_issues(project_id=project_id, sprint_id=sprint_id, limit=50)

        if m.is_json_output():
            m.output_json(issues)
            return

        if not issues:
            console.print("[yellow]No issues in the current sprint.[/yellow]")
            return

        sprints = _client().get_sprints(project_id)
        sprint_names = {s["id"]: s["name"] for s in sprints}

        table = Table(title="Issues")
        table.add_column("ID")
        table.add_column("Title")
        table.add_column("Status")
        table.add_column("Priority")
        table.add_column("Type")
        table.add_column("Estimate")
        table.add_column("Sprint")

        for issue in issues:
            est = str(issue.get("estimate", "")) if issue.get("estimate") is not None else ""
            sname = sprint_names.get(issue.get("sprint_id"), "") if issue.get("sprint_id") else ""
            table.add_row(
                issue.get("identifier", ""),
                issue.get("title", ""),
                (issue.get("status") or "").replace("_", " ").title(),
                (issue.get("priority") or "").replace("_", " ").title(),
                (issue.get("issue_type") or "").title(),
                est,
                sname,
            )

        console.print(table)

    @sprint.command("transactions")
    @click.argument("sprint_id", required=False)
    @_main().require_project
    @_main().handle_error
    def sprint_transactions(sprint_id):
        """Show budget transactions for a sprint.

        Omit SPRINT_ID to show transactions for the current sprint.
        """
        m = _main()
        if not sprint_id:
            project_id = m.get_current_project()
            sprints = _client().get_sprints(project_id, status="active")
            if not sprints:
                if m.is_json_output():
                    m.output_json([])  # no active sprint: no transactions (CHT-1181)
                console.print("[yellow]No active sprint found.[/yellow]")
                return
            sprint_id = sprints[0]["id"]

        txns = _client().get_sprint_transactions(sprint_id)
        if m.is_json_output():
            m.output_json(txns or [])
            return
        if not txns:
            console.print("[yellow]No transactions found.[/yellow]")
            return

        table = Table(
            title="Sprint Transactions",
            caption="one row per ticket CLOSED while this sprint was active (unestimated = 1pt)",
        )
        table.add_column("Date")
        table.add_column("Issue")
        table.add_column("Title")
        table.add_column("Points", justify="right")
        for t in txns:
            date = t.get("created_at", "")[:10]
            table.add_row(date, t.get("issue_identifier", ""), t.get("issue_title", ""), str(t.get("points", 0)))
        console.print(table)

    # Also register the 'budget' shortcut at the CLI root level
    @cli.command("budget")
    @_main().require_project
    @_main().handle_error
    def budget_shortcut():
        """Show current sprint budget status (shortcut for 'sprint budget')."""
        return sprint_budget.callback(sprint_id=None, amount=None, follow_default=False)

    return sprint
