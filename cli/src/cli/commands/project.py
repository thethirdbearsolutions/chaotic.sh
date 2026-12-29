"""Project management commands."""
import sys
from datetime import datetime, timedelta, timezone

import click
from rich.panel import Panel
from ..aliases import UseAliasGroup
from ..markup import Table, esc

from .shared import _client, console, parse_duration, resolve_content_value, size_text


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


READY_LABELS = {"backlog_and_todo": "Backlog and todo", "todo": "Todo only"}


def _yes_no(value) -> str:
    return "Yes" if value else "No"


def _default_epic_label(p: dict) -> str:
    """The default epic's identifier and title, or "None". A lookup
    failure (the epic was deleted, or the API is older) falls back to
    the raw id rather than failing `project show`."""
    epic_id = p.get("default_epic_id")
    if not epic_id:
        return "None"
    try:
        epic = _client().get_issue(epic_id)
    except Exception:
        return epic_id
    return f"{epic.get('identifier', epic_id)} {epic.get('title', '')}".strip()


def _space_text(usage: dict) -> str:
    """"312.4 MiB of 1.0 GiB (30%)", for `project show` and `project attachments`."""
    used, limit = usage["used_bytes"], usage["limit_bytes"]
    return f"{size_text(used)} of {size_text(limit)} ({used * 100 // limit}%)"


def _attachment_usage(project_id: str) -> dict | None:
    """The project's attachment space without the files (CHT-2409). None
    when it cannot be read, as from a server older than the route:
    `project show` has the rest to say."""
    try:
        usage = _client().get_project_attachments(project_id, limit=1)
    except _main().APIError:
        return None
    return {k: v for k, v in usage.items() if k != "attachments"}


def _space_call(call, *args, **kwargs):
    """An attachment space request, saying so when the server is from
    before them. The project was just read, so a 404 is the route's; an
    older server can also answer with the web app."""
    APIError = _main().APIError
    try:
        return call(*args, **kwargs)
    except APIError as e:
        code = e.detail.get("error_code") if isinstance(e.detail, dict) else None
        if e.status_code in (404, 405) or code == "not_the_api":
            raise click.ClickException(
                "This server is too old to show or clear a project's attachment space; upgrade it first."
            ) from e
        raise


def _project_or_current(identifier: str | None) -> dict:
    m = _main()
    if identifier:
        return m.resolve_project(identifier)
    return _client().get_project(m.need_project(
        "No current project set. Use 'chaotic project use <key>' or provide an identifier."
    ))


def register(cli):
    """Register project commands on the CLI group."""

    @cli.group(cls=UseAliasGroup)
    def project():
        """Project management commands."""
        pass

    @project.command("list")
    @_main().require_team
    @_main().handle_error
    def project_list():
        """List all projects in current team."""
        m = _main()
        projects = _client().get_projects(m.get_current_team())
        if m.is_json_output():
            m.output_json(projects)
            return

        if not projects:
            console.print("[yellow]No projects found. Create one with 'chaotic project create'[/yellow]")
            return

        current = m.usable_project()
        table = Table(title="Projects")
        table.add_column("ID", style="dim", overflow="fold")
        table.add_column("Key")
        table.add_column("Name")
        table.add_column("Issues")
        table.add_column("Current")

        for p in projects:
            is_current = "\u2713" if p["id"] == current else ""
            table.add_row(p["id"], p["key"], p["name"], str(p["issue_count"]), is_current)

        console.print(table)

    @project.command("create")
    @click.argument("name")
    @click.argument("key")
    @click.option("--description", default="", callback=resolve_content_value)
    @click.option("--color", default="#6366f1")
    @click.option("--estimate-scale", default="fibonacci",
                  type=click.Choice(["fibonacci", "linear", "powers_of_2", "tshirt"]),
                  help="Estimation scale for issues")
    @click.option("--default-sprint-budget", type=int, help="Default budget for new sprints")
    @click.option("--template", "template_name", metavar="NAME",
                  help="Apply a saved template or bundled starter pack after "
                       "creating (saved templates checked first, then packs; a "
                       "pack is installed as a team template on first use).")
    @_main().require_team
    @_main().handle_error
    def project_create(name, key, description, color, estimate_scale, default_sprint_budget, template_name):
        """Create a new project.

        With --template, applies a saved template (or bundled starter
        pack) to the new project right after creating it -- rituals and
        settings in one line. See 'chaotic template install' for the
        bundled packs.
        """
        m = _main()
        team_id = m.get_current_team()

        # Resolve --template BEFORE creating the project, so a typo'd
        # name fails loud with no side effects (CHT-1262).
        template = None
        if template_name:
            templates = _client().get_templates(team_id)
            template = next((t for t in templates if t["name"] == template_name), None)
            if template is None:
                from .template_cmd import available_packs, _doc_to_body
                packs = available_packs()
                if template_name in packs:
                    # First use of a bundled pack: install it as a team
                    # template, then apply that.
                    doc = packs[template_name]
                    template = _client().create_template(
                        team_id, doc["name"], _doc_to_body(doc),
                        description=doc.get("description"),
                    )
                    console.print(
                        f"[dim]Installed pack '{esc(template_name)}' as a team template.[/dim]"
                    )
                else:
                    # ClickException for --json error-shape consistency
                    # (PR #220 review finding 4).
                    raise click.ClickException(
                        f"No saved template or bundled pack named "
                        f"'{template_name}'. Run 'chaotic template list' for "
                        f"saved templates or 'chaotic template install' for "
                        f"bundled packs."
                    )

        result = _client().create_project(
            team_id, name, key.upper(),
            description=description or None, color=color, estimate_scale=estimate_scale,
            default_sprint_budget=default_sprint_budget
        )
        m.set_current_project(result["id"])

        report = None
        if template is not None:
            # Fresh project: no ritual collisions possible, so apply with
            # update_all rather than prompting per change.
            try:
                report = _client().apply_template(
                    template["id"], result["id"], update_all=True,
                )
            except Exception:
                # The project exists and is set current -- say so before the
                # error surfaces, or the partial state is invisible (PR #220
                # review finding 9). Goes to stderr under --json.
                console.print(
                    f"[yellow]Project {esc(result['key'])} was created, but the "
                    f"template was not applied. Fix the issue and run "
                    f"'chaotic template apply {esc(template_name)}'.[/yellow]"
                )
                raise

        if m.is_json_output():
            if report is not None:
                result = {**result, "template_applied": report}
            m.output_json(result)
            return
        console.print(f"[green]Project created: {esc(result['name'])} ({esc(result['key'])})[/green]")
        console.print(f"[dim]Set as current project[/dim]")
        m.warn_env_override("project")
        if report is not None:
            created = sum(1 for c in report["rituals"] if c["action"] == "create")
            set_count = sum(1 for c in report["settings"] if c["action"] == "set")
            console.print(
                f"[green]Applied template '{esc(report['template'])}': "
                f"{esc(created)} ritual(s) created, {esc(set_count)} setting(s) set.[/green]"
            )
            for warning in report.get("warnings", []):
                console.print(f"[yellow]Warning: {esc(warning)}[/yellow]")

    @project.command("use")
    @click.argument("identifier")
    @_main().require_team
    @_main().handle_error
    def project_use(identifier):
        """Set current project by ID, key, or name."""
        m = _main()
        p = m.resolve_project(identifier)
        m.set_current_project(p["id"])
        console.print(f"[green]Switched to project: {esc(p['name'])}[/green]")
        m.warn_env_override("project")
        return p

    @project.command("show")
    @click.argument("identifier", required=False)
    @_main().require_team
    @_main().handle_error
    def project_show(identifier):
        """Show project details.

        IDENTIFIER can be a project ID, key (e.g., CHT), or name.
        If not provided, shows the current project.
        """
        m = _main()
        p = _project_or_current(identifier)
        project_id = p["id"]
        space = _attachment_usage(project_id)

        if m.is_json_output():
            m.output_json({**p, "attachment_space": space})
            return

        space_markup = ""
        if space:
            full_markup = "[yellow], nearly full[/yellow]" if space["nearly_full"] else ""
            space_markup = f"Attachments: {esc(_space_text(space))}{full_markup}\n"
        scale = p.get('estimate_scale', 'fibonacci').replace('_', ' ').title()
        budget = p.get('default_sprint_budget')
        budget_str = str(budget) if budget is not None else "Unlimited"
        unest = p.get('unestimated_handling', 'default_one_point').replace('_', ' ').title()
        is_current = " (current)" if project_id == m.usable_project() else ""
        console.print(Panel(
            f"[bold]{esc(p['name'])}[/bold]{esc(is_current)}\n"
            f"Key: {esc(p['key'])}\n"
            f"Description: {esc(p.get('description') or 'None')}\n"
            f"Issues: {esc(p['issue_count'])}\n"
            f"{space_markup}"
            f"Estimate Scale: {esc(scale)}\n"
            f"Default Sprint Budget: {esc(budget_str)}\n"
            f"Unestimated Handling: {esc(unest)}\n"
            f"Require Estimate on Claim: {esc(_yes_no(p.get('require_estimate_on_claim')))}\n"
            f"Require Assignee on Claim: {esc(_yes_no(p.get('require_assignee_on_claim')))}\n"
            f"Require Epic on Close: {esc(_yes_no(p.get('require_epic_on_close')))}\n"
            f"Require Owners: {esc(_yes_no(p.get('require_owners')))}\n"
            f"Limbo Room: {esc(_yes_no(p.get('limbo_room')))}\n"
            f"Ready Statuses: {esc(READY_LABELS.get(p.get('ready_statuses'), 'Backlog and todo'))}\n"
            f"Labels Never Ready: {esc(', '.join(p.get('never_ready_labels') or []) or 'None')}\n"
            f"Default Epic: {esc(_default_epic_label(p))}",
            title="Project Details"
        ))

    @project.command("attachments")
    @click.argument("identifier", required=False)
    @click.option("--sort", type=click.Choice(["size", "oldest"]), default="size", show_default=True,
                  help="Largest first, or oldest first")
    @click.option("--closed/--open", "closed", default=None,
                  help="Only files on done or canceled tickets, or only on open ones")
    @click.option("--limit", type=click.IntRange(1, 500), default=20, show_default=True, help="How many to list")
    @_main().require_team
    @_main().handle_error
    def project_attachments(identifier, sort, closed, limit):
        """Show how much attachment space a project uses, and what takes it.

        IDENTIFIER can be a project ID, key or name; without one, the
        current project. Each file is listed with the ticket it is on.
        """
        p = _project_or_current(identifier)
        usage = _space_call(_client().get_project_attachments, p["id"], sort=sort, closed=closed, limit=limit)
        console.print(f"[bold]{esc(p['name'])}[/bold]: {esc(_space_text(usage))} in {esc(usage['count'])} file(s)")
        if usage["nearly_full"]:
            console.print("[yellow]Nearly full: once it is, new files are refused. Whoever runs the server can raise "
                          "CHAOTIC_ATTACHMENT_PROJECT_QUOTA_BYTES (`chaotic system config set`).[/yellow]")
        if usage["closed_count"]:
            console.print(f"[dim]On closed tickets: {esc(size_text(usage['closed_bytes']))} in "
                          f"{esc(usage['closed_count'])} file(s)[/dim]")
        if usage["attachments"]:
            table = Table()
            for heading in ("Size", "File", "Ticket", "Status", "Added", "By"):
                table.add_column(heading)
            for a in usage["attachments"]:
                table.add_row(
                    esc(size_text(a["size"])), esc(a["filename"]),
                    f"{esc(a['issue_identifier'])} {esc(a['issue_title'])}", esc(a["issue_status"]),
                    esc(a["created_at"][:10]), esc(a.get("uploader_name") or "?"),
                )
            console.print(table)
        return usage

    @project.command("clear-attachments")
    @click.argument("identifier", required=False)
    @click.option("--closed-for", required=True, metavar="DURATION",
                  help="Clear files on tickets that have been closed at least this long, e.g. 90d (one day or more)")
    @click.option("--dry-run", is_flag=True, help="Only say what would be deleted")
    @click.option("--yes", "-y", is_flag=True, help="Delete without asking first")
    @_main().require_team
    @_main().handle_error
    def project_clear_attachments(identifier, closed_for, dry_run, yes):
        """Delete the files on a project's long-closed tickets.

        For a team admin, in a terminal: agents and scripts are refused
        (--dry-run works anywhere for an admin). Says what would go and
        asks first. A file that something else still links to is kept:
        another ticket, a document, a ritual, a project. The tickets and their comments stay; a
        comment that shows a deleted file shows it as missing.
        """
        m = _main()
        question = "Delete them? This cannot be undone."
        if m.is_json_output() and not (dry_run or yes):
            m.confirm_action(question)  # refuses, before anything is looked up
        seconds = parse_duration(closed_for, "--closed-for")
        if seconds is None:
            raise click.BadParameter("--closed-for needs a duration, e.g. 90d.")
        try:
            before = (datetime.now(timezone.utc) - timedelta(seconds=seconds)).isoformat()
        except OverflowError:
            raise click.BadParameter(f"--closed-for {closed_for!r} is too long ago.") from None
        p = _project_or_current(identifier)
        plan = _space_call(_client().clear_project_attachments, p["id"], before, dry_run=True)
        kept = (f" {plan['kept_count']} more stay, because something else links to them."
                if plan["kept_count"] else "")
        if not plan["count"]:
            console.print(f"Nothing to delete in {esc(p['name'])}.{esc(kept)}")
            return plan
        console.print(f"{esc(plan['count'])} file(s) on {esc(plan['issue_count'])} closed ticket(s) in {esc(p['name'])}, "
                      f"{esc(size_text(plan['bytes']))}.{esc(kept)}")
        if dry_run:
            return plan
        if not yes and not m.confirm_action(question):
            raise click.Abort()
        done = _client().clear_project_attachments(p["id"], before, dry_run=False)
        console.print(f"[green]Deleted {esc(done['count'])} file(s). Now using {esc(_space_text(done))}.[/green]")
        return done

    @project.command("update")
    @click.option("--name")
    @click.option("--description", callback=resolve_content_value)
    @click.option("--color")
    @click.option("--estimate-scale",
                  type=click.Choice(["fibonacci", "linear", "powers_of_2", "tshirt"]),
                  help="Estimation scale for issues")
    @click.option("--default-sprint-budget", type=int, help="Default budget for new sprints")
    @click.option("--no-default-sprint-budget", is_flag=True, help="Remove default sprint budget")
    @click.option("--unestimated-handling",
                  type=click.Choice(["default_one_point", "block_until_estimated"], case_sensitive=False),
                  help="How unestimated tickets are handled on completion")
    @click.option("--require-estimate-on-claim/--no-require-estimate-on-claim", default=None,
                  help="Agents must estimate a ticket before claiming it")
    @click.option("--require-assignee-on-claim/--no-require-assignee-on-claim", default=None,
                  help="Agents must leave a ticket assigned when claiming it")
    @click.option("--require-epic-on-close/--no-require-epic-on-close", default=None,
                  help="Agents must file a ticket under an epic before closing it "
                       "(the default epic is used when one is set)")
    @click.option("--require-owners/--no-require-owners", default=None,
                  help="Make 'owner tell' fail for a change with a file nobody looks after")
    @click.option("--limbo-room/--no-limbo-room", default=None,
                  help="Open a room when a sprint goes into limbo, for the crew to settle its rituals in")
    @click.option("--ready-statuses", type=click.Choice(list(READY_LABELS), case_sensitive=False),
                  help="What 'issue ready' lists and what can be started: todo leaves the backlog "
                       "out until someone moves a ticket to todo (default: backlog_and_todo)")
    @click.option("--never-ready-label", "never_ready_labels", multiple=True, metavar="NAME",
                  help="Keep tickets with this label out of 'issue ready', and from being started, until "
                       "someone takes the label off. Repeat for more; replaces the current list")
    @click.option("--no-never-ready-labels", is_flag=True, help="Let every label's tickets be ready again")
    @click.option("--default-epic", metavar="ISSUE",
                  help="Epic (e.g. CHT-12) that new tickets without a parent are filed under")
    @click.option("--no-default-epic", is_flag=True, help="Stop filing new tickets under a default epic")
    @_main().require_project
    @_main().handle_error
    def project_update(name, description, color, estimate_scale, default_sprint_budget, no_default_sprint_budget,
                       unestimated_handling, require_estimate_on_claim, require_assignee_on_claim,
                       require_epic_on_close, require_owners, limbo_room, ready_statuses, never_ready_labels, no_never_ready_labels,
                       default_epic, no_default_epic):
        """Update the current project."""
        m = _main()
        if default_epic and no_default_epic:
            raise click.UsageError("Pass either --default-epic or --no-default-epic, not both.")
        if never_ready_labels and no_never_ready_labels:
            raise click.UsageError("Pass either --never-ready-label or --no-never-ready-labels, not both.")
        data = {}
        if name:
            data["name"] = name
        if description is not None:
            data["description"] = description
        if color:
            data["color"] = color
        if estimate_scale:
            data["estimate_scale"] = estimate_scale
        if no_default_sprint_budget:
            data["default_sprint_budget"] = None
        elif default_sprint_budget is not None:
            data["default_sprint_budget"] = default_sprint_budget
        if unestimated_handling:
            data["unestimated_handling"] = unestimated_handling
        for field, value in (
            ("require_estimate_on_claim", require_estimate_on_claim),
            ("require_assignee_on_claim", require_assignee_on_claim),
            ("require_epic_on_close", require_epic_on_close),
            ("require_owners", require_owners),
            ("limbo_room", limbo_room),
        ):
            if value is not None:
                data[field] = value
        if ready_statuses:
            data["ready_statuses"] = ready_statuses
        if never_ready_labels or no_never_ready_labels:
            data["never_ready_labels"] = list(never_ready_labels)
        if no_default_epic:
            data["default_epic_id"] = None
        elif default_epic:
            data["default_epic_id"] = _client().get_issue_by_identifier(default_epic.strip())["id"]

        if not data:
            console.print("[yellow]No updates provided.[/yellow]")
            return

        updated = _client().update_project(m.get_current_project(), **data)
        ignored = []
        if ready_statuses and updated.get("ready_statuses") != ready_statuses:
            ignored.append("--ready-statuses")
        if "never_ready_labels" in data and "never_ready_labels" not in updated:
            ignored.append("--never-ready-label" if never_ready_labels else "--no-never-ready-labels")
        if ignored:
            # An older server ignores a field it does not know.
            others = " Other changes were saved." if len(data) > len(ignored) else ""
            raise click.ClickException(
                f"This server is too old to store {' and '.join(ignored)}; upgrade it first.{others}"
            )
        console.print("[green]Project updated.[/green]")
        return updated

    return project
