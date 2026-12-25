"""Finding issues: `issue list`, `mine`, `ready` and `search`."""
import sys

import click
import httpx

from ..markup import Table, esc, markup
from chaotic_mcp_tools.ready import count_wheres, keeps_labels_out, labels_message, nothing_ready_message, todo_only
from ..principals import principal_markup
from .quota_cmd import print_quota_line
from .shared import (
    _client,
    console,
    team_wide_or_agent_project,
)


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


# What a list says when no project is chosen.
NO_PROJECT = ("No project selected. Run 'chaotic project use <key>', set CHAOTIC_PROJECT=<key>, "
              "or pass --all-projects.")


def _print_issue_list(m, issues, *, all_projects, project_id, team_id, limit, skip, total=None):
    """Print `issue list` results (or JSON). ``total`` is the query
    endpoint's match count (CHT-1718); without it, a full page is taken
    to mean there may be more."""
    # JSON output mode (CHT-170)
    if m.is_json_output():
        m.output_json(issues)
        return

    if not issues:
        console.print("[yellow]No issues found.[/yellow]")
        return

    # Build project/sprint lookup maps
    project_keys = {}
    if all_projects:
        # One projects call for the Project column; sprints are
        # project-scoped, so fetch once per project that has sprinted
        # issues (bounded by project count, no per-issue calls)
        projects = _client().get_projects(team_id)
        project_keys = {p["id"]: p["key"] for p in projects}
        sprint_names = {}
        for pid in {i["project_id"] for i in issues if i.get("sprint_id")}:
            for s in _client().get_sprints(pid):
                sprint_names[s["id"]] = s["name"]
    else:
        sprints = _client().get_sprints(project_id)
        sprint_names = {s["id"]: s["name"] for s in sprints}

    table = Table(title="Issues (all projects)" if all_projects else "Issues")
    table.add_column("ID")
    table.add_column("Title")
    if all_projects:
        table.add_column("Project")
    table.add_column("Status")
    table.add_column("Priority")
    table.add_column("Type")
    table.add_column("Estimate")
    table.add_column("Sprint")

    for i in issues:
        row = [
            i["identifier"],
            i["title"][:50] + ("..." if len(i["title"]) > 50 else ""),
        ]
        if all_projects:
            row.append(project_keys.get(i.get("project_id"), "-"))
        row.extend([
            i["status"].replace("_", " ").title(),
            i["priority"].replace("_", " ").title(),
            i.get("issue_type", "task").replace("_", " ").title(),
            "-" if i.get("estimate") is None else str(i.get("estimate")),
            sprint_names.get(i.get("sprint_id"), "-"),
        ])
        table.add_row(*row)

    console.print(table)

    # Truncation warning (CHT-946) + pagination hint (CHT-950)
    next_skip = (skip or 0) + len(issues)
    if total is not None:
        if total > next_skip:
            console.print(f"\n[yellow]Showing {esc(len(issues))} of {esc(total)} issues. Use --skip {esc(next_skip)} to see the next page, or --limit to adjust.[/yellow]")
    elif len(issues) >= limit:
        next_skip = (skip or 0) + limit
        console.print(f"\n[yellow]Showing {esc(limit)} issues (results may be truncated). Use --skip {esc(next_skip)} to see next page, or --limit to adjust.[/yellow]")

    # Search tip (CHT-949)
    console.print("\n[dim]Tip: Use 'chaotic issue search <query>' to search by title, description, or identifier.[/dim]")


def _csv(value, lower=False):
    if not value:
        return None
    items = [v.strip() for v in value.split(",") if v.strip()]
    return [v.lower() for v in items] if lower else items


def _issue_query(m, *, where, status, priority, sprint, no_sprint, epic, label,
                 exclude_label, exclude_status, exclude_priority, exclude_issue_type,
                 exclude_assignee, assignee, search, limit, skip, sort_by, order,
                 all_projects):
    """`issue list --where` (CHT-1718): run the query endpoint. Every other
    filter flag becomes a query row ANDed with the --where text, so it
    means what it means without --where; the server parses and validates
    all of it and says what is wrong."""
    import json

    from click.core import ParameterSource

    from chaotic_mcp_tools.query import simple_filter_rows

    project_id = None if all_projects else m.need_project(NO_PROJECT)
    if sprint and no_sprint:
        raise click.UsageError("Cannot use both --sprint and --no-sprint")
    if sprint and all_projects:
        raise click.UsageError(
            "Cannot use --sprint with --all-projects (sprints are project-scoped); "
            "use --where 'sprint=current' to match each project's current sprint"
        )
    ctx = click.get_current_context()
    order_text = None
    if sort_by.lower() == "random":
        if ctx.get_parameter_source("sort_by") is not ParameterSource.DEFAULT:
            raise click.UsageError("--sort random cannot be combined with --where or --owner")
    else:
        order_text = ("-" if order.lower() == "desc" else "") + sort_by.lower()

    team_id = m.get_current_team() if all_projects else None
    excluded = None
    if exclude_assignee:
        excluded = [
            "unassigned" if token.lower() == "unassigned" else m.resolve_assignee_id(token)
            for token in _csv(exclude_assignee)
        ]
    rows = simple_filter_rows(
        statuses=_csv(status, lower=True),
        priorities=_csv(priority, lower=True),
        assignee_id=m.resolve_assignee_id(assignee) if assignee else None,
        labels_all=_csv(label),
        search=search,
        sprint_id=m.resolve_sprint_id(sprint, project_id) if sprint else None,
        no_sprint=no_sprint,
        parent_id=_client().get_issue_by_identifier(epic)["id"] if epic else None,
        exclude_statuses=_csv(exclude_status, lower=True),
        exclude_priorities=_csv(exclude_priority, lower=True),
        exclude_issue_types=_csv(exclude_issue_type, lower=True),
        exclude_assignee_ids=excluded,
        exclude_labels=_csv(exclude_label),
    )
    text = where[0] if len(where) == 1 else " ".join(f"({w})" for w in where)
    def run(confined_to):
        return _client().query_issues(
            project_id=confined_to or project_id, team_id=None if confined_to else team_id, where=text,
            filter_json=json.dumps({"match": "all", "rows": rows}) if rows else None,
            order=order_text, skip=skip or None, limit=limit,
        )

    # --all-projects reads team-wide, which a project-scoped agent is
    # refused: it gets every project it can see, its own (CHT-1955).
    result = team_wide_or_agent_project(team_id, run) if team_id else run(None)
    _print_issue_list(
        m, result["issues"], all_projects=all_projects, project_id=project_id,
        team_id=team_id, limit=limit, skip=skip, total=result["total"],
    )


def _nothing_ready(scope: dict, mine: bool, include_assigned: bool) -> str | None:
    """What an empty `issue ready` says where only todo counts as ready
    (CHT-2357), or None: a project on the default, or a failed lookup,
    which must not turn an empty answer into an error."""
    project_id = scope.get("project_id")
    # Late-bound like _client(): see team_wide_or_agent_project.
    APIError = _main().APIError
    try:
        ids = None
        if project_id:
            projects = [_client().get_project(project_id)]
        else:
            projects = _client().get_projects(scope["team_id"])
        everywhere = projects
        projects = [p for p in projects if todo_only(p)]
        if not projects:
            return labels_message(everywhere)
        if not project_id:
            ids = [p["id"] for p in projects]
        totals = [
            sum(
                _client().query_issues(**scope, where=where, limit=1)["total"]
                for where in count_wheres(status, mine=mine, project_ids=ids)
            )
            for status in ("todo", "backlog")
        ]
    except (APIError, httpx.HTTPError):
        return None
    return nothing_ready_message(
        *totals, mine=mine, include_assigned=include_assigned, team_wide=not project_id,
        labels=any(map(keeps_labels_out, projects)),
    )


def register(issue):
    """Register these on the `issue` group."""

    @issue.command("list")
    @click.option("--status", help="Filter by status (backlog, todo, in_progress, in_review, done, canceled). Comma-separated for multiple.")
    @click.option("--priority", help="Filter by priority (urgent, high, medium, low, no_priority). Comma-separated for multiple.")
    @click.option("--sprint", help="Filter by sprint (name, 'current', 'next', or ID)")
    @click.option("--no-sprint", "no_sprint", is_flag=True, help="Show only issues not assigned to any sprint")
    @click.option("--epic", "--parent", help="Filter by epic/parent issue (e.g., CHT-12)")
    @click.option("--label", "-l", help="Filter by label name. Comma-separated for multiple (issues must have ALL labels).")
    @click.option("--exclude-label", "exclude_label", help="Exclude issues that have any of these labels. Comma-separated for multiple.")
    @click.option("--exclude-status", "exclude_status", help="Exclude issues with these statuses. Comma-separated for multiple.")
    @click.option("--exclude-priority", "exclude_priority", help="Exclude issues with these priorities. Comma-separated for multiple.")
    @click.option("--exclude-type", "exclude_issue_type", help="Exclude issues with these types. Comma-separated for multiple.")
    @click.option("--exclude-assignee", "exclude_assignee", help="Exclude issues assigned to this user ('me', a name, user ID, or 'unassigned'). Comma-separated for multiple.")
    @click.option("--assignee", help="Filter by assignee ('me', a name, or user ID)")
    @click.option("--owner", help="Filter by whose part of the project it is ('me', a name, or 'nobody')")
    @click.option("--search", help="Search in title, description, and identifier.")
    @click.option("--where", "-w", "where", multiple=True, metavar="QUERY", help="Filter with a query (repeatable; all must match, and so must any other filter flag). Syntax above.")
    @click.option("--limit", "-n", type=int, default=50, help="Maximum number of issues to show (default: 50)")
    @click.option("--skip", type=int, default=0, help="Number of issues to skip (for pagination)")
    @click.option("--sort-by", "--sort", "-s", type=click.Choice(["created", "updated", "priority", "status", "title", "estimate", "random"], case_sensitive=False), default="random", help="Sort field (default: random; with --where: most recently updated)")
    @click.option("--order", "-o", type=click.Choice(["asc", "desc"], case_sensitive=False), default="desc", help="Sort direction (default: desc)")
    @click.option("--all-projects", "all_projects", is_flag=True, help="List issues across all projects in the team (adds a Project column)")
    @_main().require_team
    @_main().handle_error
    def issue_list(status, priority, sprint, no_sprint, epic, label, exclude_label, exclude_status, exclude_priority, exclude_issue_type, exclude_assignee, assignee, owner, search, where, limit, skip, sort_by, order, all_projects):
        """List issues in current project (or team-wide with --all-projects).

        \b
        --where takes a query: clauses `field op values`, separated by
        spaces and all required; `or` between clauses means either
        (AND binds tighter); parentheses group. Quote the whole query.
        \b
          =    is any of (comma-separated)     status=todo,in_progress
          !=   is none of                      priority!=low,no_priority
          ~=   contains   !~= doesn't contain  title~="login page"
          ^=   begins with                     title^=Fix
          f=   (no value) is empty; f!= is set  sprint=   assignee!=
          ..   range (estimate, dates)         estimate=3..8  created=-7d..
        \b
        Fields: status priority type assignee owner creator project sprint
        label estimate parent identifier created updated completed due
        title text. People: me, a name, an email or an id. Sprints: a
        name, an id or current. Dates: YYYY-MM-DD, today, yesterday,
        -7d, -2w, -12h (UTC). label=a,b has either; label=a label=b
        has both. A name that matches nothing (a label, person or
        sprint) is an error here, where --label alone lists nothing.
        \b
        Examples:
          chaotic issue list -w 'status!=done,canceled assignee=me or assignee='
          chaotic issue list --all-projects -w 'sprint=current label=bug'
          chaotic issue list -w 'updated=-2d.. (priority=urgent or type=bug)'
        \b
        Reference: docs/issue-query.md.
        """
        m = _main()
        if owner is not None:
            import json

            from chaotic_mcp_tools.owners import means_nobody

            # Quoted, so that a name is one value whatever is in it.
            who = "" if means_nobody(owner) else json.dumps(owner.strip(), ensure_ascii=False)
            where = (*where, f"owner={who}")
        if where:
            return _issue_query(
                m, where=where, status=status, priority=priority, sprint=sprint,
                no_sprint=no_sprint, epic=epic, label=label, exclude_label=exclude_label,
                exclude_status=exclude_status, exclude_priority=exclude_priority,
                exclude_issue_type=exclude_issue_type, exclude_assignee=exclude_assignee,
                assignee=assignee, search=search, limit=limit, skip=skip, sort_by=sort_by,
                order=order, all_projects=all_projects,
            )
        project_id = None if all_projects else m.need_project(NO_PROJECT)
        # Validate status values if provided (CHT-502)
        valid_statuses = ["backlog", "todo", "in_progress", "in_review", "done", "canceled"]
        if status:
            statuses = [s.strip().lower() for s in status.split(",")]
            for s in statuses:
                if s not in valid_statuses:
                    raise click.BadParameter(f"Invalid status: {s}. Must be one of: {', '.join(valid_statuses)}")
        if exclude_status:
            for s in (v.strip().lower() for v in exclude_status.split(",")):
                if s and s not in valid_statuses:
                    raise click.BadParameter(f"Invalid status: {s}. Must be one of: {', '.join(valid_statuses)}")

        # Validate priority values if provided
        valid_priorities = ["urgent", "high", "medium", "low", "no_priority"]
        if priority:
            priorities = [p.strip().lower() for p in priority.split(",")]
            for p in priorities:
                if p not in valid_priorities:
                    raise click.BadParameter(f"Invalid priority: {p}. Must be one of: {', '.join(valid_priorities)}")
        if exclude_priority:
            for p in (v.strip().lower() for v in exclude_priority.split(",")):
                if p and p not in valid_priorities:
                    raise click.BadParameter(f"Invalid priority: {p}. Must be one of: {', '.join(valid_priorities)}")

        # Resolve assignee filter
        assignee_id = None
        if assignee:
            assignee_id = m.resolve_assignee_id(assignee)

        # Resolve exclude_assignee — accepts comma-separated names / 'me' / 'unassigned' / IDs
        exclude_assignee_id = None
        if exclude_assignee:
            resolved = []
            for token in (v.strip() for v in exclude_assignee.split(",")):
                if not token:
                    continue
                if token.lower() == "unassigned":
                    resolved.append("unassigned")
                else:
                    resolved.append(m.resolve_assignee_id(token))
            exclude_assignee_id = ",".join(resolved) if resolved else None

        team_id = m.get_current_team() if all_projects else None
        parent_id = None
        if epic:
            epic_issue = _client().get_issue_by_identifier(epic)
            parent_id = epic_issue["id"]
        if sprint and no_sprint:
            raise click.UsageError("Cannot use both --sprint and --no-sprint")
        if sprint and all_projects:
            raise click.UsageError("Cannot use --sprint with --all-projects (sprints are project-scoped)")
        if no_sprint:
            sprint_id = "no_sprint"
        elif sprint:
            sprint_id = m.resolve_sprint_id(sprint, project_id)
        else:
            sprint_id = None
        def listing(confined_to):
            return _client().get_issues(
                project_id=confined_to or project_id, team_id=None if confined_to else team_id,
                status=status, priority=priority,
                sprint_id=sprint_id, limit=limit, parent_id=parent_id,
                sort_by=sort_by, order=order, label=label, search=search,
                skip=skip or None, assignee_id=assignee_id,
                exclude_label=exclude_label, exclude_status=exclude_status,
                exclude_priority=exclude_priority,
                exclude_issue_type=exclude_issue_type,
                exclude_assignee_id=exclude_assignee_id,
            )

        # --all-projects for a project-scoped agent: its own project (CHT-1955).
        issues = team_wide_or_agent_project(team_id, listing) if team_id else listing(None)

        _print_issue_list(
            m, issues, all_projects=all_projects, project_id=project_id,
            team_id=team_id, limit=limit, skip=skip,
        )

    @issue.command("mine")
    @click.option("--status", help="Filter by status (backlog, todo, in_progress, in_review, done, canceled). Comma-separated for multiple.")
    @click.option("--limit", "-n", type=int, default=50, help="Maximum number of issues to show (default: 50)")
    @click.option("--sort-by", "--sort", "-s", type=click.Choice(["created", "updated", "priority", "status", "title", "estimate", "random"], case_sensitive=False), default="random", help="Sort field (default: random)")
    @click.option("--order", "-o", type=click.Choice(["asc", "desc"], case_sensitive=False), default="desc", help="Sort direction (default: desc)")
    @_main().require_team
    @_main().handle_error
    def issue_mine(status, limit, sort_by, order):
        """List issues assigned to me."""
        m = _main()
        # Validate status values if provided (CHT-502)
        if status:
            valid_statuses = ["backlog", "todo", "in_progress", "in_review", "done", "canceled"]
            statuses = [s.strip().lower() for s in status.split(",")]
            for s in statuses:
                if s not in valid_statuses:
                    raise click.BadParameter(f"Invalid status: {s}. Must be one of: {', '.join(valid_statuses)}")

        user = _client().get_me()
        issues = _client().get_issues(assignee_id=user["id"], status=status, limit=limit, sort_by=sort_by, order=order)
        if m.is_json_output():
            m.output_json(issues)
            return
        if not issues:
            console.print("[yellow]No issues assigned to you.[/yellow]")
            return

        # Build sprint ID -> name map. issue mine can span multiple
        # projects (it's not project-scoped), so batch one get_sprints()
        # call per distinct project represented in the results instead of
        # one get_sprint() call per unique sprint id -- same fix
        # issue_list --all-projects already applies for the identical
        # N+1 shape (CHT-1222).
        sprint_names = {}
        project_ids = {
            i["project_id"] for i in issues
            if i.get("sprint_id") and i.get("project_id")
        }
        for pid in project_ids:
            try:
                for s in _client().get_sprints(pid):
                    sprint_names[s["id"]] = s["name"]
            except m.APIError:
                pass
        # Fall back to a truncated id for any sprint id that didn't
        # resolve (project_id missing on the issue, or that project's
        # sprint fetch failed).
        for i in issues:
            sid = i.get("sprint_id")
            if sid and sid not in sprint_names:
                sprint_names[sid] = sid[:8] + "..."

        table = Table(title="My Issues")
        table.add_column("ID")
        table.add_column("Title")
        table.add_column("Project")
        table.add_column("Status")
        table.add_column("Priority")
        table.add_column("Type")
        table.add_column("Estimate")
        table.add_column("Sprint")

        for i in issues:
            table.add_row(
                i["identifier"],
                i["title"][:50] + ("..." if len(i["title"]) > 50 else ""),
                i.get("project_key", "-"),
                i["status"].replace("_", " ").title(),
                i["priority"].replace("_", " ").title(),
                i.get("issue_type", "task").replace("_", " ").title(),
                "-" if i.get("estimate") is None else str(i.get("estimate")),
                sprint_names.get(i.get("sprint_id"), "-")
            )

        console.print(table)

    @issue.command("ready")
    @click.option("--mine", is_flag=True, help="Restrict to issues assigned to you (default: unassigned only).")
    @click.option("--all-projects", "all_projects", is_flag=True, help="Query across all projects in the team.")
    @click.option("--include-assigned", "include_assigned", is_flag=True, help="Widen beyond unassigned-only to include already-assigned (but not-started) issues too.")
    @click.option("--lapsed", is_flag=True, help="Only issues still assigned to someone whose claim ran out; 'issue start' takes one over.")
    @click.option("--limit", "-n", type=int, default=20, help="Maximum number of issues to show (default: 20)")
    @_main().require_team
    @_main().handle_error
    def issue_ready(mine, all_projects, include_assigned, lapsed, limit):
        """List issues that are open, unblocked, and unclaimed -- ready to
        start right now (CHT-1245). Beads' bd-ready equivalent; the
        agent's first shell-out. Priority-sorted (urgent first), then
        oldest-first.

        Open + not-started (backlog/todo) issues only -- excludes
        anything already in_progress/in_review/done/canceled. A project
        can count only todo as ready ('chaotic project update
        --ready-statuses todo'); then the backlog is never listed, and an
        empty answer says how big it is (on stderr with --json), and
        'issue start' refuses a backlog issue until someone moves it to
        todo. Excludes
        issues with an unresolved blocking relation (a 'blocks' relation
        whose blocker isn't done or canceled), and issues with a label the
        project never counts as ready ('chaotic project update
        --never-ready-label'), which 'issue start' refuses too, unless you
        held one until your claim ran out. Unassigned by default;
        --mine restricts to your own assigned-but-not-started issues;
        --include-assigned widens to all issues regardless of assignee.
        A lease that just expired (CHT-1246) is auto-released before this
        query runs, so it can show up as ready in this same call: under
        --mine for its owner, who keeps it (CHT-2009), and under
        --include-assigned for anyone taking it over. --include-assigned
        also lists work assigned on purpose; --lapsed lists only what its
        holder claimed and let lapse, with nothing decided since (CHT-2010).
        """
        m = _main()
        if mine + include_assigned + lapsed > 1:
            raise click.UsageError("Cannot use more than one of --mine, --include-assigned and --lapsed")
        scope = {"project_id": None if all_projects else m.need_project(NO_PROJECT)}
        if all_projects:
            # Team-wide; a project-scoped agent gets its own project (CHT-1955).
            def ready(confined_to):
                nonlocal scope
                scope = {"project_id": confined_to} if confined_to else {"team_id": m.get_current_team()}
                return _client().get_ready_issues(
                    **scope, mine=mine, include_assigned=include_assigned, lapsed=lapsed, limit=limit,
                )

            issues = team_wide_or_agent_project(m.get_current_team(), ready)
        else:
            issues = _client().get_ready_issues(
                **scope, mine=mine, include_assigned=include_assigned, lapsed=lapsed, limit=limit,
            )

        if lapsed and any(not i.get("assignee_id") for i in issues):
            # An older server ignores the parameter and answers with
            # unassigned work, which is not what was asked.
            raise click.ClickException("This server is too old for --lapsed; upgrade it first.")

        # An empty page asked for (--limit 0) says nothing about the queue.
        nothing_chosen = None if issues or lapsed or limit < 1 else _nothing_ready(scope, mine, include_assigned)
        if m.is_json_output():
            if nothing_chosen:
                console.print(f"[yellow]{esc(nothing_chosen)}[/yellow]")  # stderr under --json
            m.output_json(issues)
            print_quota_line(_client(), scope.get("project_id"))
            return

        if not issues:
            console.print(f"[yellow]{esc(nothing_chosen or ('No lapsed claims.' if lapsed else 'No ready issues.'))}[/yellow]")
            print_quota_line(_client(), scope.get("project_id"))
            return

        project_keys = {}
        if all_projects:
            projects = _client().get_projects(m.get_current_team())
            project_keys = {p["id"]: p["key"] for p in projects}

        table = Table(title="Ready Issues")
        table.add_column("ID")
        table.add_column("Title")
        if all_projects:
            table.add_column("Project")
        table.add_column("Priority")
        table.add_column("Type")
        table.add_column("Estimate")
        table.add_column("Assignee")

        for i in issues:
            row = [
                i["identifier"],
                i["title"][:50] + ("..." if len(i["title"]) > 50 else ""),
            ]
            if all_projects:
                row.append(project_keys.get(i.get("project_id"), "-"))
            row.extend([
                i["priority"].replace("_", " ").title(),
                i.get("issue_type", "task").replace("_", " ").title(),
                "-" if i.get("estimate") is None else str(i.get("estimate")),
                "Unassigned" if not i.get("assignee_id")
                else markup(principal_markup(i.get("assignee"), i.get("assignee_id")[:8] + "...")),
            ])
            table.add_row(*row)

        console.print(table)
        print_quota_line(_client(), scope.get("project_id"))

    @issue.command("search")
    @click.argument("query")
    @click.option("--status", type=click.Choice(["backlog", "todo", "in_progress", "in_review", "done", "canceled"], case_sensitive=False), help="Filter by status")
    @click.option("--all", "-a", "search_all", is_flag=True, help="Search all projects (ignore current project context)")
    @click.option("--limit", "-n", type=int, default=50, help="Maximum number of results (default: 50)")
    @_main().require_team
    @_main().handle_error
    def issue_search(query, status, search_all, limit):
        """Search issues.

        Searches issue titles, descriptions, and identifiers. Issues that share
        only some of the words are listed apart, under those that have the query
        as typed. --json gives just the latter, so an empty list means that no
        issue has it.
        If a project is selected (via 'chaotic project use'), searches only that project.
        Use --all to search across all projects in the team.
        """
        m = _main()
        project_id = None if search_all else m.get_current_project()

        team_id = m.get_current_team()

        def search(confined_to):
            return _client().search_issues(team_id, query, confined_to or project_id, limit=limit, status=status, loose=not m.is_json_output())

        # Without a project the search is team-wide; a project-scoped
        # agent gets its own project (CHT-1955).
        issues = search(None) if project_id else team_wide_or_agent_project(team_id, search)
        if m.is_json_output():
            m.output_json(issues or [])
            return
        if not issues:
            scope = " in current project" if project_id else ""
            console.print(f"[yellow]No issues found matching '{esc(query)}'{esc(scope)}.[/yellow]")
            return

        # An older server sends no `match`: all it finds has the phrase.
        loose = [i for i in issues if i.get("match", "phrase") != "phrase"]
        exact = [i for i in issues if i.get("match", "phrase") == "phrase"]

        def table_of(found, title):
            table = Table(title=title)
            for column in ("ID", "Title", "Project", "Status", "Priority"):
                table.add_column(column)
            for i in found:
                table.add_row(
                    i["identifier"],
                    i["title"][:50] + ("..." if len(i["title"]) > 50 else ""),
                    i.get("project_key", "-"),
                    i["status"].replace("_", " ").title(),
                    i["priority"].replace("_", " ").title()
                )
            return table

        if exact:
            console.print(table_of(exact, f"Search Results: '{query}'" + (" (all projects)" if search_all else "")))
        else:
            scope = " in current project" if project_id else ""
            console.print(f"[yellow]No issue has '{esc(query)}' as typed{esc(scope)}.[/yellow]")
        if loose:
            console.print()
            console.print(table_of(loose, "These share some of the words, best first"))
            # Under the table, so that it isn't cut.
            for i in loose:
                if i.get("excerpt"):
                    console.print(f"[dim]{i['identifier']}:[/dim] {esc(i['excerpt'])}")

        # Truncation warning for search results (CHT-948)
        if len(issues) >= limit:
            console.print(f"\n[yellow]Showing {esc(limit)} results (may be truncated). Use --limit to see more.[/yellow]")
