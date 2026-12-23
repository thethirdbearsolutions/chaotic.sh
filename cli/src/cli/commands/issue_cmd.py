"""Issue management commands."""
import errno
import os
import sys
from collections.abc import Callable
from pathlib import Path

import click
import httpx
from rich.markdown import Markdown
from rich.markup import escape
from rich.panel import Panel
from ..output import yes_option
from ..markup import Markup, Table, esc, markup

from chaotic_mcp_tools import ToolInputError
from chaotic_mcp_tools.attachments import (
    check_local_file,
    OUTCOME_UNKNOWN,
    attachment_markdown,
    read_local_file,
    removal_note,
    lift_warnings,
    with_attachment_lines,
)
from chaotic_mcp_tools.tools.issues import ALREADY_ASSIGNED
from chaotic_mcp_tools.ready import count_wheres, keeps_labels_out, labels_message, nothing_ready_message, todo_only

from ..principals import principal_markup
from .quota_cmd import print_quota_line
from .ritual_cmd import print_approval_note
from .shared import (
    _warn_off_scale_estimate,
    _warn_unreached_mentions,
    _report_close_followups,
    _client,
    attestations,
    report_attested,
    console,
    fetch_all_comments,
    fetch_all_labels,
    parse_duration,
    print_ritual_prompt,
    resolve_content_value,
    team_wide_or_agent_project,
    size_text,
)


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


def _read_attachment(path: str) -> tuple[bytes, str]:
    """A file to upload (CHT-1996)."""
    try:
        return read_local_file(path)
    except ToolInputError as e:
        raise click.ClickException(str(e)) from e


def _check_attachment(path: str) -> None:
    """Refuse a file `_read_attachment` would, without reading it."""
    try:
        check_local_file(path)
    except ToolInputError as e:
        raise click.ClickException(str(e)) from e


def _outcome_unknown(e: Exception) -> bool:
    """A write that went out and got no answer (CHT-1957): it may have
    been done. A connection refused never reached the server."""
    detail = getattr(e, "detail", None)
    return isinstance(detail, dict) and detail.get("error_code") == OUTCOME_UNKNOWN


def _print_attachments(attachments) -> None:
    for a in attachments:
        console.print(
            f"  \u2022 {esc(a.get('filename'))} [dim]({esc(a.get('content_type'))}, "
            f"{esc(size_text(a.get('size')))}, id {esc(a.get('id'))})[/dim]"
        )


# Priority levels in order (lowest to highest)
PRIORITY_LEVELS = ["no_priority", "low", "medium", "high", "urgent"]

# Canonical issue types and aliases
# One copy, shared with both MCP servers (CHT-1374).
from chaotic_mcp_tools import ISSUE_TYPE_ALIASES, ISSUE_TYPES  # noqa: E402


class IssueTypeChoice(click.ParamType):
    """Click type that accepts issue types with aliases."""

    name = "issue_type"

    def get_metavar(self, param, **kwargs):
        return "[" + "|".join(ISSUE_TYPES) + "]"

    def convert(self, value, param, ctx):
        if value is None:
            return None
        lower = value.lower()
        if lower in ISSUE_TYPES:
            return lower
        if lower in ISSUE_TYPE_ALIASES:
            return ISSUE_TYPE_ALIASES[lower]
        choices_str = ", ".join(ISSUE_TYPES)
        aliases_str = ", ".join(f"{k}→{v}" for k, v in ISSUE_TYPE_ALIASES.items())
        self.fail(
            f"'{value}' is not a valid issue type.\n"
            f"  Valid types: {choices_str}\n"
            f"  Aliases: {aliases_str}",
            param, ctx,
        )


def _text(value, default="-"):
    """One relation field as a string: never raises. Not escaped here:
    markup.Table escapes every plain cell (CHT-1526)."""
    if value is None or value == "":
        return default
    return str(value)


def _relation_row(r) -> tuple:
    """One `issue relations` table row from an IssueRelationResponse dict.

    The wire shape (backend/app/schemas/issue.py IssueRelationResponse) is
    flat: ``related_issue_identifier`` / ``related_issue_title`` /
    ``related_issue_status``, with ``relation_type`` already read from this
    issue's side (incoming blocks arrive as ``blocked_by``). There is no
    nested ``related_issue`` object; reading one is what crashed CHT-1431.
    Every lookup tolerates a missing or wrong-typed field, so a malformed
    row renders as "-" rather than a traceback.
    """
    if not isinstance(r, dict):
        r = {}
    rel_id = r.get("id")
    rel_id = f"{rel_id[:8]}..." if isinstance(rel_id, str) and len(rel_id) > 8 else rel_id
    rel_type = r.get("relation_type")
    if rel_type == "duplicates" and r.get("direction") == "incoming":
        # The server relabels only incoming blocks (as blocked_by); an
        # incoming duplicates edge means the *other* issue duplicates this one.
        rel_type = "duplicated_by"
    rel_type = rel_type.replace("_", " ").title() if isinstance(rel_type, str) else rel_type
    status = r.get("related_issue_status")
    status = status.replace("_", " ").title() if isinstance(status, str) else status
    return (
        _text(rel_id),
        _text(rel_type),
        _text(r.get("related_issue_identifier") or r.get("related_issue_id")),
        _text(r.get("related_issue_title"), default=""),
        _text(status),
        _text(r.get("direction")),
    )


def _assignee_markup(iss) -> str:
    """The Assignee line's value: an assigned issue whose assignee no
    longer resolves (or an old backend without assignee_name) shows the
    id prefix rather than claiming "Unassigned", as the list view does."""
    if not iss.get("assignee_id"):
        return "Unassigned"
    return principal_markup(iss.get("assignee"), iss.get("assignee_name")) or escape(iss["assignee_id"][:8] + "...")


def _relations_or_none(iss):
    """The issue's relations, or None when the relations call failed.

    Relations are not on the issue payload, so show/view fetch them
    separately (CHT-1431). A failure is None, not [], so a --json consumer
    checking for blockers cannot mistake an API error for "unblocked".
    """
    try:
        return _client().get_relations(iss["id"]) or []
    except _main().APIError:
        return None


def _attachments_or_none(iss):
    """The files attached to the issue (CHT-1996), or None when the call
    failed (a server from before attachments has no such route)."""
    try:
        return _client().list_attachments(iss["id"]) or []
    except _main().APIError:
        return None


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

    if not all_projects and not m.get_current_project():
        raise m.no_project_error(
            "No project selected. Run 'chaotic project use <key>', set CHAOTIC_PROJECT=<key>, or pass --all-projects."
        )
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

    project_id = None if all_projects else m.get_current_project()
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


def _owner_id(m, project_id: str, owner: str, team_id: Callable[[], str]) -> str | None:
    """Whom `--owner` names among those who look after part of the project
    (CHT-2457); None for 'nobody'."""
    from chaotic_mcp_tools.owners import means_nobody, owner_named

    if means_nobody(owner):
        return None
    owners, me = _client().get_owners(project_id), _client().get_me()["id"]
    try:
        return owner_named(owners, owner, me)["user_id"]
    except ValueError as e:
        # A handle or an email, which the list of owners does not carry.
        try:
            return owner_named(owners, m.resolve_assignee_id(owner, team_id()), me)["user_id"]
        except (click.ClickException, m.APIError, ValueError):
            raise click.ClickException(str(e)) from e


def _warn_lost_owner(iss: dict, owner_id: str | None) -> None:
    """An older server drops the field it does not know, and answers success."""
    if owner_id and "owner_id" not in iss:
        console.print("[yellow]Whose part it is was not kept: this server is too old for --owner.[/yellow]")


def _suggest_owner(project_id: str, iss: dict, *texts: str | None) -> None:
    """Say whose part the paths a new ticket names are in (CHT-2457). The
    ticket is filed already, so nothing here may fail it."""
    from chaotic_mcp_tools.owners import named_in, suggest

    if not named_in("\n".join(t for t in texts if t)):
        return
    try:
        found = suggest(_client().get_owners(project_id), *texts)
    except Exception:
        return
    if not found:
        return
    iss["suggested_owner"] = found
    for row in found["owners"]:
        console.print(f"[dim]{esc(row['name'])} looks after {esc(', '.join(row['paths'][:3]))}"
                      f"{' and more' if len(row['paths']) > 3 else ''}.[/dim]", soft_wrap=True)
    if found["owners"]:
        import shlex
        console.print(f"[dim]  To put it in their queue: chaotic issue update {esc(iss['identifier'])} "
                      f"--owner {esc(shlex.quote(found['owners'][0]['name']))}[/dim]", soft_wrap=True)
    else:
        console.print(f"[dim]Nobody looks after {esc(', '.join(found['nobody'][:3]))}"
                      f"{' and more' if len(found['nobody']) > 3 else ''}.[/dim]", soft_wrap=True)


def _once_each(names) -> list[str]:
    """`names` without repeats, compared case-insensitively, as this
    command looks label names up (`label_lookup` is keyed by the lowercased
    name); the first spelling is kept, in order (CHT-1806)."""
    first: dict[str, str] = {}
    for name in names:
        first.setdefault(name.lower(), name)
    return list(first.values())


_COMMENT_PAGE = 200


_CURSOR_PROBE_ID = "00000000-0000-0000-0000-000000000000"


def _server_reads_after_a_cursor(issue_id: str) -> bool:
    """Whether the server honours `after`/`since` on an issue's comments
    (CHT-2249). One that does answers an `after` naming no comment with a
    404; one that predates it ignores the parameter and answers 200."""
    try:
        _client().get_comments(issue_id, limit=1, after=_CURSOR_PROBE_ID)
    except _main().APIError as exc:
        if getattr(exc, "status_code", None) == 404:
            return True
        raise
    return False


def _comments_after(issue_id: str, *, after=None, since=None, limit=None) -> list:
    """An issue's comments, oldest first, after a cursor and/or from a
    time, paged to the end (or `limit`).

    With neither, it pages by offset as `issue show` does, which every
    server supports. With either, it first checks that the server
    honours them: an older one would ignore them and answer from the
    first comment, which is an error here rather than a wrong answer
    (PR #643 review)."""
    if after is None and since is None:
        comments = fetch_all_comments(issue_id)
        return comments if limit is None else comments[:limit]
    if not _server_reads_after_a_cursor(issue_id):
        raise click.ClickException(
            "This Chaotic server cannot list comments after a given one or from a time "
            "(--after/--since); upgrade the server, or read them all with "
            "`chaotic issue comments` without those options."
        )
    out: list = []
    cursor = after
    while limit is None or len(out) < limit:
        want = _COMMENT_PAGE if limit is None else min(_COMMENT_PAGE, limit - len(out))
        page = _client().get_comments(issue_id, limit=want, after=cursor, since=since) or []
        out.extend(page)
        if len(page) < want:
            break
        cursor = page[-1]["id"]
    return out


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
            projects = _client().get_projects(scope["team_id"], limit=1000)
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


def register(cli):
    """Register issue commands on the CLI group."""

    @cli.group()
    def issue():
        """Issue management commands."""
        pass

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
        if not all_projects and not m.get_current_project():
            raise m.no_project_error(
                "No project selected. Run 'chaotic project use <key>', set CHAOTIC_PROJECT=<key>, or pass --all-projects."
            )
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

        project_id = None if all_projects else m.get_current_project()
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
        --never-ready-label'), which 'issue start' refuses too. Unassigned by default;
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
        if not all_projects and not m.get_current_project():
            raise m.no_project_error(
                "No project selected. Run 'chaotic project use <key>', set CHAOTIC_PROJECT=<key>, or pass --all-projects."
            )

        scope = {"project_id": m.get_current_project()}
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

        Searches issue titles, descriptions, and identifiers.
        If a project is selected (via 'chaotic project use'), searches only that project.
        Use --all to search across all projects in the team.
        """
        m = _main()
        project_id = None if search_all else m.get_current_project()

        team_id = m.get_current_team()

        def search(confined_to):
            return _client().search_issues(team_id, query, confined_to or project_id, limit=limit, status=status)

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

        title = f"Search Results: '{query}'" + (" (all projects)" if search_all else "")
        table = Table(title=title)
        table.add_column("ID")
        table.add_column("Title")
        table.add_column("Project")
        table.add_column("Status")
        table.add_column("Priority")

        for i in issues:
            table.add_row(
                i["identifier"],
                i["title"][:50] + ("..." if len(i["title"]) > 50 else ""),
                i.get("project_key", "-"),
                i["status"].replace("_", " ").title(),
                i["priority"].replace("_", " ").title()
            )

        console.print(table)

        # Truncation warning for search results (CHT-948)
        if len(issues) >= limit:
            console.print(f"\n[yellow]Showing {esc(limit)} results (may be truncated). Use --limit to see more.[/yellow]")

    @issue.command("create")
    @click.argument("title", required=False)
    @click.option("--title", "-t", "title_opt", help="Issue title (alternative to positional argument)")
    @click.option("--description", default="", callback=resolve_content_value)
    @click.option("--status", default="backlog", type=click.Choice(["backlog", "todo", "in_progress", "in_review", "done"], case_sensitive=False))
    @click.option("--priority", default="no_priority", type=click.Choice(["no_priority", "low", "medium", "high", "urgent"], case_sensitive=False))
    @click.option("--type", "issue_type", default="task", type=IssueTypeChoice(), help="Issue type")
    @click.option("--estimate", "--points", type=int, help="Story point estimate (0 is a zero-point ticket: charges nothing on close)")
    @click.option("--sprint", help="Set sprint (name, 'current', 'next', 'none', or ID)")
    @click.option("--parent", help="Parent issue identifier (e.g., PRJ-123) to create a sub-issue, in the parent's project")
    @click.option("--epic", help="Epic identifier (e.g., PRJ-123) - shorthand for --parent with an epic")
    @click.option("--label", "labels", multiple=True, help="Label name(s) to assign (can be used multiple times)")
    @click.option("--blocked-by", "blocked_by", multiple=True, help="Issue identifier(s) that block this issue (can be used multiple times)")
    @click.option("--relates-to", "relates_to", multiple=True, help="Related issue identifier(s) (can be used multiple times)")
    @click.option("--assignee", help="Assign the new issue: 'me', a user/agent ID, or a name/email ('unassigned' for none, the default)")
    @click.option("--owner", help="Whose part of the project it is: 'me' or a name from `chaotic owner list`")
    @click.option("--project", "project_key", help="Project (ID, key, or name) - overrides current project")
    @_main().require_team
    @_main().handle_error
    def issue_create(title, title_opt, description, status, priority, issue_type, estimate, sprint, parent, epic, labels, blocked_by, relates_to, assignee, owner, project_key):
        """Create a new issue (or sub-issue with --parent/--epic)."""
        m = _main()
        # Resolve title from positional arg or --title option
        title = (title or title_opt or "").strip()
        if not title:
            raise click.ClickException("Title is required. Use: chaotic issue create \"My Title\" or --title \"My Title\"")

        if parent and epic:
            raise click.UsageError("Cannot use both --parent and --epic")
        parent_ref = parent or epic
        parent_issue = _client().get_issue_by_identifier(parent_ref) if parent_ref else None
        parent_project = parent_issue.get("project_id") if parent_issue else None

        # Resolve project ID. A sub-issue lives in its parent's project
        # (CHT-1706): that wins over the current project, and an explicit
        # --project naming another is refused before anything is created.
        if project_key:
            project_id = m.resolve_project_id(project_key)
            if parent_project and project_id != parent_project:
                parent_key = parent_issue.get("project_key") or parent_project
                raise click.ClickException(
                    f"{parent_ref} is in project {parent_key}, not {project_key}: a sub-issue is created "
                    f"in its parent's project. Drop --project, or pass --project {parent_key}."
                )
        elif parent_project:
            project_id = parent_project
        else:
            project_id = m.get_current_project()
            if not project_id:
                raise m.no_project_error(
                    "No project selected. Use --project or run 'chaotic project use <project_id>' first."
                )

        data = {"description": description or None, "status": status, "priority": priority, "issue_type": issue_type}
        if estimate is not None:  # 0 is a real (zero-point) estimate, not "unset" (CHT-1397)
            data["estimate"] = estimate
        if parent_issue:
            data["parent_id"] = parent_issue["id"]
        # Labels and the assignee are looked up in the team of the project
        # the issue is created in (CHT-1709): a parent or --project can name
        # a project in another team than the current one.
        if assignee and assignee.strip().lower() == "unassigned":
            assignee = None  # issue_update's word for no assignee; here, the default
        def its_team():
            return (
                _client().get_project(project_id)["team_id"] if parent_project or project_key
                else m.get_current_team()
            )

        team_id = its_team() if assignee or labels else None
        if assignee:
            # Before the create, so a name that matches nobody refuses the
            # command instead of leaving an unassigned issue (CHT-1951).
            data["assignee_id"] = m.resolve_assignee_id(assignee, team_id=team_id)
        if owner is not None and (owner_id := _owner_id(m, project_id, owner, its_team)):
            data["owner_id"] = owner_id
        if labels:
            all_labels = fetch_all_labels(team_id)
            label_ids = []
            for label_name in labels:
                label = next((l for l in all_labels if l["name"].lower() == label_name.lower()), None)
                if not label:
                    raise click.ClickException(
                        f"Label '{label_name}' not found. Available labels: {', '.join(l['name'] for l in all_labels)}"
                    )
                label_ids.append(label["id"])
            data["label_ids"] = label_ids
        if sprint is not None:
            if sprint.lower() == "none" or sprint == "":
                data["sprint_id"] = None
            else:
                data["sprint_id"] = m.resolve_sprint_id(sprint, project_id)
        result = _client().create_issue(project_id, title, **data)
        _warn_off_scale_estimate(project_id, data.get("estimate"))
        _warn_unreached_mentions(result)

        if parent:
            console.print(f"[green]Sub-issue created: {esc(result['identifier'])} - {esc(result['title'])} (parent: {esc(parent)})[/green]")
        elif epic:
            console.print(f"[green]Issue created: {esc(result['identifier'])} - {esc(result['title'])} (epic: {esc(epic)})[/green]")
        else:
            console.print(f"[green]Issue created: {esc(result['identifier'])} - {esc(result['title'])}[/green]")
        if result.get("url"):
            console.print(f"[dim]{esc(result['url'])}[/dim]", soft_wrap=True)
        _warn_lost_owner(result, data.get("owner_id"))
        if owner is None:
            _suggest_owner(project_id, result, title, description)

        # Create relations if specified. Must run unconditionally, before
        # any --json return, or --json silently drops --blocked-by/--relates-to
        # entirely (CHT-1222).
        relations_created = []
        for blocker_id in blocked_by:
            blocker = _client().get_issue_by_identifier(blocker_id)
            relation = _client().create_relation(blocker["id"], result["id"], "blocks")
            relations_created.append(relation)
            console.print(f"[dim]  Blocked by {esc(blocker_id)}[/dim]")
        for related_id in relates_to:
            related = _client().get_issue_by_identifier(related_id)
            relation = _client().create_relation(result["id"], related["id"], "relates_to")
            relations_created.append(relation)
            console.print(f"[dim]  Related to {esc(related_id)}[/dim]")

        if m.is_json_output():
            if relations_created:
                result["relations_created"] = relations_created
            m.output_json(result)

    @issue.command("show")
    @click.argument("identifiers", nargs=-1)
    @click.option("--last", "last", type=click.IntRange(min=1), default=None,
                  help="Show only the newest N comments (all are shown by default)")
    @_main().require_auth
    @_main().handle_error
    def issue_show(identifiers, last=None):
        """Show issue details.

        Pass one identifier for detailed view, or multiple for a summary table.
        Every comment is shown, oldest first; --last N keeps only the newest
        N, and takes a single identifier. The single-issue JSON always
        carries comment_count, the total.

        Examples:
            chaotic issue show CHT-123
            chaotic issue show CHT-123 --last 5
            chaotic issue show CHT-123 CHT-124 CHT-125
        """
        m = _main()
        if not identifiers:
            console.print("[yellow]Usage: chaotic issue show IDENTIFIER [IDENTIFIER...][/yellow]")
            return
        if last and len(identifiers) > 1:
            raise click.UsageError("--last takes a single identifier")

        # JSON output mode (CHT-170)
        if m.is_json_output():
            if len(identifiers) == 1:
                iss = _client().get_issue_by_identifier(identifiers[0])
                comments = fetch_all_comments(iss["id"])
                iss['comment_count'] = len(comments)
                iss['comments'] = comments[-last:] if last else comments
                try:
                    iss['sub_issues'] = _client().get_sub_issues(iss["id"])
                except m.APIError:
                    iss['sub_issues'] = []
                iss['relations'] = _relations_or_none(iss)
                iss['attachments'] = _attachments_or_none(iss)
                m.output_json(iss)
            else:
                issues = [_client().get_issue_by_identifier(i) for i in identifiers]
                for iss in issues:
                    iss['relations'] = _relations_or_none(iss)
                m.output_json(issues)
            return

        # Single issue: show detailed view
        if len(identifiers) == 1:
            iss = _client().get_issue_by_identifier(identifiers[0])
            comments = fetch_all_comments(iss["id"])
            comment_total = len(comments)
            if last:
                comments = comments[-last:]

            # Build panel lines
            panel_lines_markup = [
                f"[bold]{esc(iss['title'])}[/bold]\n",
                f"[dim]Status:[/dim] {esc(iss['status'].replace('_', ' ').title())}",
                f"[dim]Priority:[/dim] {esc(iss['priority'].replace('_', ' ').title())}",
                f"[dim]Type:[/dim] {esc(iss.get('issue_type', 'task').replace('_', ' ').title())}",
                f"[dim]Estimate:[/dim] {esc('-' if iss.get('estimate') is None else iss['estimate'])} points",
                f"[dim]Assignee:[/dim] {_assignee_markup(iss)}",
                f"[dim]Creator:[/dim] {principal_markup(iss.get('creator'), iss.get('creator_name')) or 'Unknown'}",
            ]
            if iss.get("owner_id"):
                panel_lines_markup.insert(-1, f"[dim]Owner:[/dim] {principal_markup(iss.get('owner'), iss.get('owner_name'))}")
            if iss.get("claim_pending_review"):
                panel_lines_markup.insert(2, "[yellow]Claimed before its review: it cannot close until a human approves.[/yellow]")

            # Show parent info if this is a sub-issue
            if iss.get('parent_id'):
                try:
                    parent = _client().get_issue(iss['parent_id'])
                    panel_lines_markup.append(f"[dim]Parent:[/dim] {esc(parent['identifier'])}: {esc(parent['title'])}")
                except m.APIError:
                    panel_lines_markup.append(f"[dim]Parent:[/dim] [dim](unable to load)[/dim]")

            # Show sub-issue summary
            try:
                sub_issues = _client().get_sub_issues(iss['id'])
                if sub_issues:
                    done_count = sum(1 for s in sub_issues if s.get('status') in ('done', 'canceled'))
                    panel_lines_markup.append(f"[dim]Sub-issues:[/dim] {esc(done_count)}/{esc(len(sub_issues))} done")
            except m.APIError:
                pass

            console.print(Panel("\n".join(panel_lines_markup), title=esc(iss["identifier"])))
            if iss.get("url"):
                # Outside the panel, so that a long address stays whole.
                console.print(f"[dim]{esc(iss['url'])}[/dim]", soft_wrap=True)

            console.print("\n[dim]Description:[/dim]")
            description = iss.get('description') or 'No description'
            if iss.get('description'):
                console.print(Markdown(description))
            else:
                console.print(f"  {esc(description)}")

            if comments:
                if len(comments) < comment_total:
                    console.print(f"\n[bold]Comments:[/bold] [dim](newest {esc(len(comments))} of {esc(comment_total)})[/dim]")
                else:
                    console.print("\n[bold]Comments:[/bold]")
                for c in comments:
                    # Format date if available (CHT-462)
                    created_at = c.get('created_at', '')
                    if created_at:
                        try:
                            from datetime import datetime
                            dt = datetime.fromisoformat(created_at.replace('Z', '+00:00'))
                            date_str = dt.strftime('%Y-%m-%d %H:%M')
                        except (ValueError, AttributeError):
                            date_str = created_at[:16] if len(created_at) > 16 else created_at
                        console.print(f"  \u2022 [dim]{principal_markup(c.get('author'), c.get('author_name', 'User'))} ({esc(date_str)}):[/dim]")
                    else:
                        console.print(f"  \u2022 [dim]{principal_markup(c.get('author'), c.get('author_name', 'User'))}:[/dim]")
                    console.print(Markdown(c.get('content', '')))

            # Files attached to the issue (CHT-1996), comment or none.
            attachments = _attachments_or_none(iss)
            if attachments:
                console.print("\n[bold]Attachments:[/bold]")
                _print_attachments(attachments)

            # Show relations (CHT-1431): blockers matter before claiming.
            relations = _relations_or_none(iss)
            if relations is None:
                console.print("\n[dim](relations unavailable)[/dim]")
            elif relations:
                console.print("\n[bold]Relations:[/bold]")
                for r in relations:
                    _, rel_type, related, title, status, _ = _relation_row(r)
                    suffix = f": {title}" if title else ""
                    console.print(f"  • {esc(rel_type)} {esc(related)}{esc(suffix)} [dim]({esc(status)})[/dim]")

            # Show ritual attestation notes
            try:
                ritual_status = _client().get_pending_issue_rituals(iss["id"])
                completed_rituals = ritual_status.get("completed_rituals", [])
                attestations_with_notes = [
                    r for r in completed_rituals
                    if r.get("attestation") and (r["attestation"].get("note") or r["attestation"].get("approval_note"))
                ]
                if attestations_with_notes:
                    console.print("\n[bold]Ritual Attestations:[/bold]")
                    for r in attestations_with_notes:
                        att = r["attestation"]
                        console.print(f"  \u2713 [green]{esc(r['name'])}[/green] - {principal_markup(att.get('attester'), att.get('attested_by_name', 'Unknown'))}")
                        if att.get("note"):
                            console.print(f"    [dim]{esc(att['note'])}[/dim]")
                        print_approval_note(att, indent="    ")
            except m.APIError:
                pass  # Silently ignore if rituals API fails

            # Show linked documents
            try:
                linked_docs = _client().get_issue_documents(iss['id'])
                if linked_docs:
                    console.print("\n[bold]Linked Documents:[/bold]")
                    for doc in linked_docs:
                        icon = doc.get('icon') or '\U0001f4c4'
                        console.print(f"  \u2022 {esc(icon)} {esc(doc['title'])}")
            except m.APIError:
                pass  # Silently ignore if API doesn't support this yet
            return

        # Multiple issues: show compact table
        table = Table(title="Issues")
        table.add_column("ID")
        table.add_column("Title")
        table.add_column("Status")
        table.add_column("Priority")
        table.add_column("Type")
        table.add_column("Estimate")

        for identifier in identifiers:
            try:
                iss = _client().get_issue_by_identifier(identifier)
                table.add_row(
                    iss["identifier"],
                    iss["title"][:50] + ("..." if len(iss["title"]) > 50 else ""),
                    iss["status"].replace("_", " ").title(),
                    iss["priority"].replace("_", " ").title(),
                    iss.get("issue_type", "task").replace("_", " ").title(),
                    "-" if iss.get("estimate") is None else str(iss["estimate"]),
                )
            except m.APIError as e:
                table.add_row(identifier, Markup(f"[red]Error: {escape(str(e))}[/red]"), "-", "-", "-", "-")

        console.print(table)

    @issue.command("view")
    @click.argument("identifiers", nargs=-1)
    @click.option("--last", "last", type=click.IntRange(min=1), default=None,
                  help="Show only the newest N comments (all are shown by default)")
    @_main().require_auth
    @_main().handle_error
    def issue_view(identifiers, last=None):
        """Show issue details.

        Alias for 'issue show'.
        """
        return issue_show.callback(identifiers, last=last)

    @issue.command("open")
    @click.argument("identifier")
    @_main().require_auth
    @_main().handle_error
    def issue_open(identifier):
        """Open issue in browser."""
        m = _main()
        iss = _client().get_issue_by_identifier(identifier)
        web_url = m.get_web_url()
        url = f"{web_url}/#/issue/{iss['identifier']}"
        console.print(f"[dim]Opening {esc(url)}...[/dim]")
        m.webbrowser.open(url)

    @issue.command("get")
    @click.argument("identifier")
    @_main().require_auth
    @_main().handle_error
    def issue_get(identifier):
        """Show issue details (alias for 'show')."""
        # issue_show expects a tuple (nargs=-1), so wrap the single identifier
        return issue_show.callback((identifier,))

    @issue.command("update")
    @click.argument("identifier")
    @click.option("--title")
    @click.option("--description", callback=resolve_content_value)
    @click.option("--status", type=click.Choice(["backlog", "todo", "in_progress", "in_review", "done", "canceled"], case_sensitive=False))
    @click.option("--priority", type=click.Choice(["no_priority", "low", "medium", "high", "urgent"], case_sensitive=False))
    @click.option("--type", "issue_type", type=IssueTypeChoice(), help="Issue type")
    @click.option("--estimate", "--points", type=int, help="Story point estimate (0 is a zero-point ticket: charges nothing on close)")
    @click.option("--assignee", help="Assign: 'me', a user/agent ID, or a name/email; 'unassigned' clears it")
    @click.option("--sprint", help="Set sprint (name, 'current', 'next', 'none', or ID)")
    @click.option("--no-sprint", "clear_sprint", is_flag=True, help="Remove from sprint")
    @click.option("--owner", help="Whose part of the project it is: 'me', a name from `chaotic owner list`, or 'nobody'")
    @click.option("--parent", help="Set parent issue (e.g., CHT-123) to make this a sub-issue")
    @click.option("--no-parent", "clear_parent", is_flag=True, help="Detach from parent issue")
    @click.option("--follow-children", is_flag=True,
                  help="Epics only: let the status follow the sub-issues again after it was set by hand")
    @click.option("--label", "-l", "add_labels", multiple=True, help="Add label(s) to issue (can be used multiple times)")
    @click.option("--remove-label", "remove_labels", multiple=True, help="Remove label(s) from issue (can be used multiple times)")
    @click.option("--blocked-by", "blocked_by", multiple=True, help="Add blocked-by relation(s) (can be used multiple times)")
    @click.option("--relates-to", "relates_to", multiple=True, help="Add relates-to relation(s) (can be used multiple times)")
    @click.option("--unceremoniously-attest-all-rituals", "unceremonious", is_flag=True,
                  help="Auto-attest all pending ticket rituals (requires --note)")
    @click.option("--note", help="Note for ritual attestations, rendered as Markdown; pass @FILE or - for a multi-line note (required with --unceremoniously-attest-all-rituals)", callback=resolve_content_value)
    @click.option("--attest", "attest_specs", multiple=True, metavar="RITUAL:NOTE",
                  help="Attest a specific pending ticket ritual with its own note "
                       "before applying the update (repeatable), e.g. "
                       "--attest 'close-gate:ADR written'. Unlike "
                       "--unceremoniously-attest-all-rituals this is per-ritual "
                       "and deliberate (CHT-1326).")
    @_main().require_auth
    @_main().handle_error
    def issue_update(identifier, title, description, status, priority, issue_type, estimate, assignee, sprint, clear_sprint, owner, parent, clear_parent, follow_children, add_labels, remove_labels, blocked_by, relates_to, unceremonious, note, attest_specs):
        """Update an issue.

        An epic's status follows its sub-issues until set by hand with
        --status; --follow-children undoes that (CHT-1901).
        """
        m = _main()
        if follow_children and status:
            raise click.UsageError("Pass either --status or --follow-children, not both.")
        if parent and clear_parent:
            raise click.UsageError("Cannot use --parent and --no-parent together.")
        if sprint is not None and clear_sprint:
            raise click.UsageError("Cannot use --sprint and --no-sprint together.")
        if unceremonious and (not note or not note.strip()):
            raise click.ClickException(
                "--unceremoniously-attest-all-rituals requires --note to explain why rituals are being skipped.\n"
                "Example: --note 'Trivial fix, rituals not warranted'"
            )
        iss = _client().get_issue_by_identifier(identifier)

        # Everything is looked up before anything is written (CHT-2014):
        # relation targets, the parent, the sprint and the labels. An
        # unknown name then changes nothing, and says so.
        def nothing_written(flag, e):
            note_ = f"{flag}: {e} (nothing was updated)."
            if isinstance(e, m.APIError):
                return m.APIError(note_, status_code=getattr(e, "status_code", None),
                                  detail=getattr(e, "detail", None), error_code=getattr(e, "error_code", None))
            return click.ClickException(note_)

        def resolve(flag, ref):
            try:
                return ref, _client().get_issue_by_identifier(ref)
            except m.APIError as e:
                raise nothing_written(f"{flag} {ref}", e) from e

        def once_per_issue(pairs):
            seen, out = set(), []
            for ref, other in pairs:
                if other["id"] not in seen:
                    seen.add(other["id"])
                    out.append((ref, other))
            return out

        def issue_team_id():
            # An issue in the current project is in the current team, so
            # the common case skips the project lookup.
            if iss["project_id"] == m.get_current_project():
                return m.get_current_team()
            return _client().get_project(iss["project_id"])["team_id"]

        blockers = once_per_issue([resolve("--blocked-by", ref) for ref in blocked_by])
        related = once_per_issue([resolve("--relates-to", ref) for ref in relates_to])
        for ref, other in blockers + related:
            if other["id"] == iss["id"]:
                raise click.ClickException(
                    f"An issue cannot be related to itself ({ref}); nothing was updated."
                )

        data = {}
        if title is not None:
            data["title"] = title
        if description is not None:
            data["description"] = description
        if status:
            data["status"] = status
        if follow_children:
            data["status_follows_children"] = True
        if priority:
            data["priority"] = priority
        if issue_type:
            data["issue_type"] = issue_type
        if estimate is not None:
            data["estimate"] = estimate
        if owner is not None:
            data["owner_id"] = _owner_id(m, iss["project_id"], owner, issue_team_id)
        if parent:
            parent_issue = resolve("--parent", parent)[1]
            if parent_issue["id"] == iss["id"]:
                raise click.ClickException("An issue cannot be its own parent; nothing was updated.")
            data["parent_id"] = parent_issue["id"]
        if clear_parent:
            data["parent_id"] = None
        if assignee is not None:
            data["assignee_id"] = (None if assignee.strip().lower() == "unassigned"
                                   else m.resolve_assignee_id(assignee, issue_team_id()))
        if clear_sprint:
            data["sprint_id"] = None
        elif sprint is not None:
            if sprint.lower() == "none" or sprint == "":
                data["sprint_id"] = None
            else:
                project_id = iss.get("project_id") or m.get_current_project()
                if not project_id:
                    raise click.ClickException("No project context. Set a project with 'chaotic project use <id>' or specify a sprint ID directly.")
                data["sprint_id"] = m.resolve_sprint_id(sprint, project_id)

        # Labels (CHT-697): resolved among the labels of the issue's own
        # project team (CHT-1711), before anything is written.
        label_adds, label_removes = [], []
        if add_labels or remove_labels:
            all_labels = fetch_all_labels(issue_team_id())
            label_lookup = {l["name"].lower(): l["id"] for l in all_labels}

            def label_id(name):
                found = label_lookup.get(name.lower())
                if not found:
                    raise click.ClickException(
                        f"Label '{name}' not found; nothing was updated. "
                        f"Available labels: {', '.join(l['name'] for l in all_labels)}"
                    )
                return found

            # A name given twice, in any case, counts once (CHT-1806).
            label_adds = [(n, label_id(n)) for n in _once_each(add_labels)]
            label_removes = [(n, label_id(n)) for n in _once_each(remove_labels)]

        # Warn if --note used without --unceremoniously-attest-all-rituals
        if note and not unceremonious:
            console.print("[yellow]Note: --note has no effect without --unceremoniously-attest-all-rituals[/yellow]")

        # Sent with the update, as one write (CHT-1472).
        attest = attestations(attest_specs).get("attest", {})

        # Before the rituals are read: which apply can depend on the labels.
        labels_modified = False
        for label_name, lid in label_adds:
            _client().add_label_to_issue(iss["id"], lid)
            console.print(f"[dim]Added label: {esc(label_name)}[/dim]")
            labels_modified = True
        for label_name, lid in label_removes:
            _client().remove_label_from_issue(iss["id"], lid)
            console.print(f"[dim]Removed label: {esc(label_name)}[/dim]")
            labels_modified = True

        # Handle unceremonious ritual attestation
        if unceremonious:
            # Get and attest all pending rituals for this issue
            ritual_status = _client().get_pending_issue_rituals(iss["id"])
            pending = ritual_status.get("pending_rituals", [])

            # Filter out GATE mode rituals (require human approval, can't be auto-attested)
            attestable = [r for r in pending if r.get("approval_mode") != "gate"]
            gate_rituals = [r for r in pending if r.get("approval_mode") == "gate"]

            if gate_rituals:
                console.print(f"[yellow]Warning: {esc(len(gate_rituals))} GATE ritual(s) require human approval and cannot be auto-attested:[/yellow]")
                for r in gate_rituals:
                    console.print(f"  [dim]\u26a0 {esc(r['name'])}[/dim]")

            if attestable:
                console.print(f"[yellow]Auto-attesting {esc(len(attestable))} ritual(s)...[/yellow]")
                for rit in attestable:
                    attest.setdefault(rit["name"], note or "")
            elif not gate_rituals:
                console.print("[dim]No pending rituals to attest.[/dim]")

        if attest:
            data["attest"] = attest
        if not data and not labels_modified and not blockers and not related:
            console.print("[yellow]No updates provided.[/yellow]")
            return

        if data:
            try:
                updated = _client().update_issue(iss["id"], **data)
                report_attested(updated)
                _report_close_followups(updated)
                _warn_lost_owner(updated, data.get("owner_id"))
                _warn_unreached_mentions(updated)
            except m.APIError as e:
                # Say what already happened, and that no relation was sent.
                done = ["labels changed before this"] if labels_modified else []
                if blockers or related:
                    done.append("no relation was sent")
                if done:
                    tail = f" ({'; '.join(done)})"
                    raise m.APIError(f"{e}{tail}", status_code=getattr(e, "status_code", None),
                                     detail=getattr(e, "detail", None), error_code=getattr(e, "error_code", None)) from e
                raise
            _warn_off_scale_estimate(iss.get("project_id"), data.get("estimate"))

        # Relations last (CHT-843, CHT-844, CHT-2014): a refused one (a
        # cycle, a conflicting relation) no longer leaves the fields unsent
        # or stops the others.
        refused, unknown = [], []

        def relate(label, ref, fn):
            try:
                fn()
            except Exception as e:  # noqa: BLE001 -- say what was and wasn't done
                detail = getattr(e, "detail", None)
                if isinstance(detail, dict) and detail.get("error_code") == "write_outcome_unknown":
                    unknown.append(f"{label} {ref}: {e}")  # may have landed
                elif isinstance(e, m.APIError):
                    refused.append(f"{label} {ref}: {e}")
                else:  # a network error before an answer
                    unknown.append(f"{label} {ref}: not sent ({type(e).__name__}: {e})")
                return
            console.print(f"[dim]  {esc(label.capitalize())} {esc(ref)}[/dim]")

        for ref, blocker in blockers:
            relate("blocked by", ref, lambda b=blocker: _client().create_relation(b["id"], iss["id"], "blocks"))
        for ref, other in related:
            relate("related to", ref, lambda o=other: _client().create_relation(iss["id"], o["id"], "relates_to"))
        if refused or unknown:
            applied = data or labels_modified or (
                len(refused) + len(unknown) < len(blockers) + len(related)
            )
            head = f"Issue {identifier} was updated, but" if applied else f"Issue {identifier} was not changed:"
            lines = []
            if refused:
                lines.append(f"{head} {'this relation was' if len(refused) == 1 else 'these relations were'} refused:")
                lines += [f"  {r}" for r in refused]
            if unknown:
                lines.append(("Not confirmed" if refused else f"{head} not confirmed") + " (check `chaotic issue relations` before retrying):")
                lines += [f"  {u}" for u in unknown]
            raise m.APIError("\n".join(lines), detail={
                "error_code": "relation_refused" if refused else "write_outcome_unknown",
                "message": "\n".join(lines),
            })

        if m.is_json_output():
            shown = _client().get_issue_by_identifier(identifier)
            if data and updated.get("warnings"):
                shown["warnings"] = updated["warnings"]  # said once, to the write (CHT-2270)
            m.output_json(shown)
            return
        console.print(f"[green]Issue {esc(identifier)} updated.[/green]")

    @issue.command("comment")
    @click.argument("identifier")
    @click.argument("content")
    @click.option("--note", "--notes", help="Additional context appended to the comment (e.g., commit hash)", callback=resolve_content_value)
    @click.option("--assign-to", help="Also assign the issue (use 'me', a user ID, or name/email)")
    @click.option("--attach", "attach_paths", multiple=True, metavar="FILE",
                  help="Attach a file with the comment (repeatable): PNG, JPEG, GIF, WebP, PDF or "
                       "plain text. Images show inline.")
    @_main().require_auth
    @_main().handle_error
    def issue_comment(identifier, content, note, assign_to, attach_paths):
        """Add a comment to an issue.

        With --attach, the files are uploaded first and the comment ends
        with a line linking each one. If a file is refused, nothing is
        posted and the files already uploaded are removed again.

        With --assign-to, the issue is assigned just before the comment is
        posted: if the assignment is refused, nothing is posted (and any
        files are removed again), so the command can be run again without
        a duplicate comment. Use it to ask a person to decide something:
        when it gives them the ticket, the web app shows them your comment
        at the top of it until they reply, with a button that answers and
        hands it back to you. If the ticket was theirs already, they are
        not notified: @mention them instead.
        """
        m = _main()
        body = "\n".join([content, note]) if note else content
        files = [_read_attachment(path) for path in attach_paths]
        iss = _client().get_issue_by_identifier(identifier)
        # Resolved before anything is sent: an unknown name posts nothing.
        assignee_id = None
        if assign_to:
            try:
                assignee_id = m.resolve_assignee_id(assign_to)
            except click.ClickException as e:
                raise click.ClickException(f"{e.format_message()} (nothing was assigned or posted).") from e
        if files:
            return _comment_with_attachments(m, identifier, iss, body, files, assign_to, assignee_id)
        _assign_before_posting(m, identifier, iss, assign_to, assignee_id, uploaded=[])
        try:
            comment = _client().create_comment(iss["id"], body)
        except m.APIError as e:
            if not assign_to:
                raise
            if _outcome_unknown(e):
                raise _noted(m, e, "The comment may or may not have been posted: ", _ASSIGNED) from e
            raise _noted(m, e, "The comment was not posted: ", _ASSIGNED) from e
        console.print(f"[green]Comment added to {esc(identifier)}.[/green]")
        # @handles that reached nobody (CHT-1735); also in the --json output.
        comment = _warn_if_already_assigned(comment, iss, assign_to, assignee_id)
        for warning in comment.get("warnings") or []:
            console.print(f"[yellow]Warning: {esc(warning)}[/yellow]")
        return comment

    @issue.command("comments")
    @click.argument("identifier")
    @click.option("--after", "after", default=None, metavar="COMMENT_ID",
                  help="Only comments posted after this one: pass the last id you read "
                       "(or a wake's comment_id) to read just what is new.")
    @click.option("--since", "since", default=None, metavar="TIME",
                  help="Only comments created at or after TIME (ISO 8601, e.g. 2026-12-12T10:00:00Z).")
    @click.option("--limit", "-n", type=click.IntRange(min=1), default=None,
                  help="At most N comments (default: all of them).")
    @_main().require_auth
    @_main().handle_error
    def issue_comments(identifier, after, since, limit):
        """List an issue's comments, oldest first.

        On a ticket used as a team channel, read only what arrived since
        your last look (CHT-2249):

        \b
          chaotic issue comments CHT-1334 --after <last comment id> --json
        """
        m = _main()
        iss = _client().get_issue_by_identifier(identifier)
        comments = _comments_after(iss["id"], after=after, since=since, limit=limit)

        if m.is_json_output():
            m.output_json(comments)
            return
        if not comments:
            console.print("[yellow]No comments.[/yellow]" if not (after or since) else "[yellow]Nothing new.[/yellow]")
            return
        for c in comments:
            date = (c.get("created_at") or "")[:19].replace("T", " ")
            by_markup = principal_markup(c.get("author"), c.get("author_name") or "-")
            console.print(f"[dim]{esc(date)}[/dim] {by_markup} [dim]{esc(c['id'])}[/dim]")
            console.print(esc(c.get("content") or ""))
            console.print()

    @issue.command("comment-edit")
    @click.argument("identifier")
    @click.argument("comment_id")
    @click.argument("content")
    @_main().require_auth
    @_main().handle_error
    def issue_comment_edit(identifier, comment_id, content):
        """Edit a comment on an issue."""
        iss = _client().get_issue_by_identifier(identifier)
        comment = _client().update_comment(iss["id"], comment_id, content)
        console.print(f"[green]Comment updated on {esc(identifier)}.[/green]")
        return comment

    @issue.command("comment-delete")
    @click.argument("identifier")
    @click.argument("comment_id")
    @yes_option
    @_main().require_auth
    @_main().handle_error
    def issue_comment_delete(identifier, comment_id):
        """Delete a comment on an issue."""
        m = _main()
        if not m.confirm_action("Are you sure you want to delete this comment?"):
            raise SystemExit(0)
        iss = _client().get_issue_by_identifier(identifier)
        _client().delete_comment(iss["id"], comment_id)
        console.print(f"[green]Comment deleted from {esc(identifier)}.[/green]")
        return {"deleted": True, "id": comment_id, "issue_id": iss["id"], "identifier": identifier}

    _ASSIGNED = "the issue was assigned as asked; running it again re-sends that assignee"

    def _noted(m, e, prefix, note):
        """``e`` as an APIError still, so --json keeps its error_code, with
        ``prefix`` and ``note`` around its message (CHT-1858)."""
        message = f"{prefix}{str(e).rstrip('.')}" + (f" ({note})." if note else ".")
        detail = {**e.detail, "message": message} if isinstance(e.detail, dict) else e.detail
        # Same class (WriteOutcomeUnknown stays one), built without its own
        # __init__, whose arguments differ (PR #637 re-review, N1).
        noted = type(e).__new__(type(e))
        Exception.__init__(noted, message)
        noted.status_code, noted.detail = e.status_code, detail
        return noted

    def _assign_before_posting(m, identifier, iss, assign_to, assignee_id, uploaded):
        """Assign just before the comment is posted (CHT-1858): a refused
        assignment leaves no comment for a rerun to post twice, and removes
        the files already uploaded for it. A rerun after a failed post
        re-sends the assignee it was asked for."""
        if not assign_to:
            return
        try:
            _client().update_issue(iss["id"], assignee_id=assignee_id)
        except m.APIError as e:
            note = "; ".join(filter(None, ["the comment was not posted", _undo_uploads(uploaded) if uploaded else ""]))
            if _outcome_unknown(e):
                raise _noted(m, e, "The assignment may or may not have been made: ", note) from e
            raise _noted(m, e, "The issue was not assigned: ", note) from e
        except BaseException:
            # A connection error, Ctrl-C, anything else: the comment is not
            # posted, so its files go too (PR #637 re-review, N3).
            note = _undo_uploads(uploaded) if uploaded else ""
            click.echo("The assignment did not complete; the comment was not posted"
                       + (f" ({note})" if note else "") + ".", err=True)
            raise
        console.print(f"[green]Issue {esc(identifier)} assigned.[/green]")

    def _comment_with_attachments(m, identifier, iss, body, files, assign_to=None, assignee_id=None):
        """`issue comment --attach`: upload, then post the comment linking
        each file. A failed upload, or a comment the server refused,
        removes what was uploaded and posts nothing; a comment that got no
        answer keeps them, since it may be there, linking to them."""
        uploaded = []
        for data, name in files:
            try:
                uploaded.append(_client().upload_attachment(iss["id"], data, filename=name))
            except (m.APIError, httpx.HTTPError) as e:
                note = _undo_uploads(uploaded)
                if _outcome_unknown(e):
                    note = "; ".join(filter(None, [note, f"{name} itself may have been stored: see `chaotic issue attachments {identifier}`"]))
                raise click.ClickException(
                    f"Could not attach {name}, so the comment was not posted: {e}" + (f" ({note})." if note else "")
                ) from e
            except BaseException:
                # Ctrl-C, or anything else, between uploads: the comment is
                # not posted, so its files go too, then the interrupt goes on.
                note = _undo_uploads(uploaded)
                click.echo(
                    f"Interrupted while attaching {name}; the comment was not posted"
                    + (f" ({note})" if note else "")
                    + f". {name} itself may have been stored: see `chaotic issue attachments {identifier}`.",
                    err=True,
                )
                raise
            console.print(f"[dim]Uploaded {esc(name)}[/dim]")
        _assign_before_posting(m, identifier, iss, assign_to, assignee_id, uploaded)
        assigned = _ASSIGNED if assign_to else ""
        try:
            comment = _client().create_comment(iss["id"], with_attachment_lines(body, uploaded))
        except BaseException as e:
            if not isinstance(e, (m.APIError, httpx.HTTPError)):
                kept = ", ".join(f"{a['filename']} ({a['id']})" for a in uploaded)
                click.echo(f"Interrupted: the comment may or may not have been posted (its files are attached: {kept}).",
                           err=True)
                raise
            if _outcome_unknown(e):
                kept = ", ".join(f"{a['filename']} ({a['id']})" for a in uploaded)
                note = "; ".join(filter(None, [f"its files are attached: {kept}", assigned]))
                raise _noted(m, e, "The comment may or may not have been posted: ", note) from e
            note = "; ".join(filter(None, [_undo_uploads(uploaded), assigned]))
            if not isinstance(e, m.APIError):
                # A network error (httpx) has no code or detail to keep.
                raise click.ClickException(f"The comment was not posted: {e}" + (f" ({note})." if note else ".")) from e
            raise _noted(m, e, "The comment was not posted: ", note) from e
        console.print(f"[green]Comment added to {esc(identifier)} with {esc(len(uploaded))} attachment(s).[/green]")
        nearly_full = lift_warnings(uploaded)
        comment = _warn_if_already_assigned(comment, iss, assign_to, assignee_id)
        if nearly_full:
            comment = {**comment, "warnings": [*(comment.get("warnings") or []), *nearly_full]}
        for warning in comment.get("warnings") or []:
            console.print(f"[yellow]Warning: {esc(warning)}[/yellow]")
        return {**comment, "attachments": uploaded}

    def _warn_if_already_assigned(comment, iss, assign_to, assignee_id):
        """Assigning a ticket to whoever holds it changes nothing, so nobody
        is told (CHT-2146). Not worth saying about yourself."""
        if not assign_to or iss.get("assignee_id") != assignee_id or comment.get("author_id") == assignee_id:
            return comment
        return {**comment, "warnings": [*(comment.get("warnings") or []), ALREADY_ASSIGNED]}

    def _undo_uploads(uploaded) -> str:
        """Delete what a failed `comment --attach` uploaded; what became
        of them, for the error."""
        m = _main()
        removed, left = [], []
        for attachment in uploaded:
            try:
                _client().delete_attachment(attachment["id"])
            except (m.APIError, httpx.HTTPError):
                left.append(attachment)
            else:
                removed.append(attachment["id"])
        return removal_note(removed, left)

    @issue.command("attach")
    @click.argument("identifier")
    @click.argument("files", nargs=-1, required=True, metavar="FILE...")
    @_main().require_auth
    @_main().handle_error
    def issue_attach(identifier, files):
        """Attach files to an issue, with no comment.

        Each file is a PNG, JPEG, GIF, WebP, PDF or UTF-8 plain text, at
        most 10 MiB unless the server is configured otherwise. Prints the
        markdown that shows each in a comment (--json: a list, one entry
        per file). To attach files with a comment, use
        `chaotic issue comment ID "text" --attach FILE`.
        """
        m = _main()
        # Each checked first, so a bad one sends nothing; then read and
        # sent one at a time, so only one is ever held in memory.
        for path in files:
            _check_attachment(path)
        iss = _client().get_issue_by_identifier(identifier)
        attached = []
        for path in files:
            data, name = _read_attachment(path)
            try:
                attachment = _client().upload_attachment(iss["id"], data, filename=name)
            except (m.APIError, httpx.HTTPError) as e:
                if attached:
                    # Each file is its own attachment: the ones before it stay.
                    done = ", ".join(f"{a['filename']} ({a['id']})" for a in attached)
                    raise click.ClickException(f"Could not attach {name}: {e} (attached before it: {done}).") from e
                raise
            attached.append({**attachment, "markdown": attachment_markdown(attachment)})
            console.print(f"[green]Attached {esc(attachment['filename'])} to {esc(identifier)}[/green] [dim]({esc(attachment['id'])})[/dim]")
            console.print(f"  {esc(attachment_markdown(attachment))}")
        # Once, after the last file: each upload past 90% carries it.
        latest = next((a["warnings"] for a in reversed(attached) if a.get("warnings")), [])
        for warning in latest:
            console.print(f"[yellow]Warning: {esc(warning)}[/yellow]")
        return attached

    @issue.command("attachments")
    @click.argument("identifier")
    @_main().require_auth
    @_main().handle_error
    def issue_attachments(identifier):
        """List the files attached to an issue."""
        iss = _client().get_issue_by_identifier(identifier)
        attachments = _client().list_attachments(iss["id"]) or []
        if not attachments:
            console.print(f"[dim]No attachments on {esc(identifier)}.[/dim]")
        else:
            _print_attachments(attachments)
        return attachments

    @issue.command("attachment-download")
    @click.argument("attachment_id")
    @click.option("--output", "-o", type=click.Path(dir_okay=True, writable=True),
                  help="Where to save it: a file, or a directory to save it in under its name "
                       "(default: the current directory). '-' writes to stdout.")
    @click.option("--force", is_flag=True, help="Overwrite an existing file")
    @_main().require_auth
    @_main().handle_error
    def issue_attachment_download(attachment_id, output, force):
        """Download an attachment by its id (`chaotic issue attachments ID` lists them)."""
        if output == "-" and _main().is_json_output():
            raise click.UsageError("--json reports where the file was saved; it cannot go with -o -.")
        download = _client().download_attachment(attachment_id)
        data = download["content"]
        if output == "-":
            click.echo(data, nl=False)
            return None
        target = Path(output) if output else Path.cwd()
        if target.is_dir():
            target = target / _download_name(download.get("filename"), attachment_id)
        try:
            _save(target, data, force)
        except FileExistsError:
            raise click.ClickException(f"{target} already exists; pass --force to overwrite it.") from None
        except OSError as e:
            raise click.ClickException(f"Could not save to {target}: {e.strerror or e}") from e
        console.print(f"[green]Saved {esc(len(data))} bytes to {esc(target)}[/green]")
        return {"id": attachment_id, "path": str(target), "size": len(data),
                "content_type": download.get("content_type")}

    _NO_HARD_LINKS = {errno.EPERM, errno.EXDEV, getattr(errno, "ENOTSUP", errno.EPERM),
                      getattr(errno, "EOPNOTSUPP", errno.EPERM)}

    def _save(target: Path, data: bytes, force: bool) -> None:
        """Write `data` to `target` whole or not at all, never through a
        symbolic link there: written beside it and moved into place. With
        `force` it replaces whatever is at `target` (a link itself, not
        what it points to); without, anything at all there, a dangling
        link included, is FileExistsError."""
        temp = target.with_name(f".{target.name}.{os.getpid()}.part")
        fd = os.open(temp, os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, "O_BINARY", 0), 0o644)
        try:
            with os.fdopen(fd, "wb") as out:
                out.write(data)
            if force:
                os.replace(temp, target)
            else:
                # A hard link fails when anything is at `target`, so two
                # downloads cannot both think they made it.
                try:
                    os.link(temp, target)
                except OSError as e:
                    if e.errno not in _NO_HARD_LINKS:
                        raise
                    # A filesystem without hard links: checked, then moved.
                    if os.path.lexists(target):
                        raise FileExistsError(target) from None
                    os.replace(temp, target)
        finally:
            try:
                os.unlink(temp)
            except FileNotFoundError:
                pass

    def _download_name(filename: str | None, attachment_id: str) -> str:
        """The server's name for the file as a bare file name in the
        target directory, never a path out of it; the id when there is
        no such name."""
        name = (filename or "").replace("\\", "/").rsplit("/", 1)[-1].strip()
        if name in ("", ".", "..") or name.startswith("."):
            return attachment_id
        return name

    @issue.command("attachment-delete")
    @click.argument("attachment_id")
    @yes_option
    @_main().require_auth
    @_main().handle_error
    def issue_attachment_delete(attachment_id):
        """Delete an attachment: its uploader or a team admin may.
        Comments that link to it then show a broken link."""
        m = _main()
        if not m.confirm_action("Are you sure you want to delete this attachment?"):
            raise SystemExit(0)
        _client().delete_attachment(attachment_id)
        console.print(f"[green]Attachment {esc(attachment_id)} deleted.[/green]")
        return {"deleted": True, "id": attachment_id}

    @issue.command("delete")
    @click.argument("identifier")
    @yes_option
    @_main().require_auth
    @_main().handle_error
    def issue_delete(identifier):
        """Delete an issue."""
        m = _main()
        if not m.confirm_action("Are you sure you want to delete this issue?"):
            raise SystemExit(0)
        iss = _client().get_issue_by_identifier(identifier)
        _client().delete_issue(iss["id"])
        console.print(f"[green]Issue {esc(identifier)} deleted.[/green]")
        return {"deleted": True, "id": iss["id"], "identifier": identifier}

    @issue.command("sub-issues")
    @click.argument("identifier")
    @_main().require_auth
    @_main().handle_error
    def issue_sub_issues(identifier):
        """List sub-issues of an issue."""
        m = _main()
        iss = _client().get_issue_by_identifier(identifier)
        sub_issues = _client().get_sub_issues(iss["id"])
        if m.is_json_output():
            m.output_json(sub_issues or [])
            return

        if not sub_issues:
            console.print(f"[yellow]No sub-issues found for {esc(identifier)}.[/yellow]")
            return

        table = Table(title=f"Sub-issues of {identifier}")
        table.add_column("ID")
        table.add_column("Title")
        table.add_column("Status")
        table.add_column("Priority")
        table.add_column("Estimate")

        for i in sub_issues:
            table.add_row(
                i["identifier"],
                i["title"][:50] + ("..." if len(i["title"]) > 50 else ""),
                i["status"].replace("_", " ").title(),
                i["priority"].replace("_", " ").title(),
                "-" if i.get("estimate") is None else str(i["estimate"]),
            )

        console.print(table)

    @issue.command("relations")
    @click.argument("identifier")
    @_main().require_auth
    @_main().handle_error
    def issue_relations(identifier):
        """Show blocking and related issues."""
        m = _main()
        iss = _client().get_issue_by_identifier(identifier)
        relations = _client().get_relations(iss["id"])
        if m.is_json_output():
            m.output_json(relations or [])
            return

        if not relations:
            console.print(f"[yellow]No relations found for {esc(identifier)}.[/yellow]")
            return

        table = Table(title=f"Relations for {identifier}")
        table.add_column("Relation ID", style="dim")
        table.add_column("Type")
        table.add_column("Related Issue")
        table.add_column("Title")
        table.add_column("Status")
        table.add_column("Direction")

        for r in relations:
            table.add_row(*_relation_row(r))

        console.print(table)

    @issue.command("history")
    @click.argument("identifier")
    @click.option("--version", "-v", type=int, help="Show the full description snapshot for one version")
    @_main().require_auth
    @_main().handle_error
    def issue_history(identifier, version):
        """Show description revision history for an issue.

        Every edit that changes the description is snapshotted (v1 is
        the state at creation). Without --version, lists the versions;
        with --version N, prints that snapshot's description.
        """
        m = _main()
        iss = _client().get_issue_by_identifier(identifier)

        if version is not None:
            rev = _client().get_issue_description_revision(iss["id"], version)
            if m.is_json_output():
                m.output_json(rev)
                return
            body = rev.get("description") or "(empty)"
            author_markup = principal_markup(rev.get("author"), rev.get("author_name") or "Unknown")
            date = (rev.get("created_at") or "")[:19].replace("T", " ")
            console.print(Panel(
                Markdown(body),
                title=f"{esc(identifier)} description v{esc(rev['version'])}",
                subtitle=f"{author_markup} · {esc(date)}",
            ))
            return

        revisions = _client().get_issue_description_revisions(iss["id"])
        if m.is_json_output():
            m.output_json(revisions or [])
            return

        if not revisions:
            console.print(f"[yellow]No description revisions found for {esc(identifier)}.[/yellow]")
            return

        table = Table(title=f"Description history for {identifier}")
        table.add_column("Version")
        table.add_column("Author")
        table.add_column("Date", style="dim")

        for rev in revisions:
            table.add_row(
                f"v{rev['version']}",
                markup(principal_markup(rev.get("author"), rev.get("author_name") or "Unknown")),
                (rev.get("created_at") or "")[:19].replace("T", " "),
            )

        console.print(table)
        console.print(f"[dim]Use 'chaotic issue history {esc(identifier)} --version N' to view a snapshot.[/dim]")

    @issue.command("block")
    @click.argument("identifier")
    @click.argument("blocked_identifier")
    @click.option("--type", "relation_type", default="blocks",
                  type=click.Choice(["blocks", "relates_to", "duplicates"]),
                  help="Type of relation")
    @_main().require_auth
    @_main().handle_error
    def issue_block(identifier, blocked_identifier, relation_type):
        """Create a relation between issues.

        IDENTIFIER blocks BLOCKED_IDENTIFIER (for 'blocks' type).
        """
        iss = _client().get_issue_by_identifier(identifier)
        blocked = _client().get_issue_by_identifier(blocked_identifier)
        relation = _client().create_relation(iss["id"], blocked["id"], relation_type)

        if relation_type == "blocks":
            console.print(f"[green]{esc(identifier)} now blocks {esc(blocked_identifier)}.[/green]")
        elif relation_type == "duplicates":
            console.print(f"[green]{esc(identifier)} marked as duplicate of {esc(blocked_identifier)}.[/green]")
        else:
            console.print(f"[green]{esc(identifier)} related to {esc(blocked_identifier)}.[/green]")
        return relation

    @issue.command("unblock")
    @click.argument("identifier")
    @click.argument("relation_id")
    @_main().require_auth
    @_main().handle_error
    def issue_unblock(identifier, relation_id):
        """Remove a relation from an issue."""
        iss = _client().get_issue_by_identifier(identifier)
        _client().delete_relation(iss["id"], relation_id)
        console.print(f"[green]Relation removed from {esc(identifier)}.[/green]")
        return {"deleted": True, "id": relation_id, "issue_id": iss["id"], "identifier": identifier}

    @issue.command("rehome")
    @click.argument("identifier")
    @click.option("--to", "to_project", required=True, help="Target project (key, name or id) in the current team")
    @click.option("--with-children", is_flag=True, help="Move every descendant too (required if it has sub-issues)")
    @click.option("--dry-run", is_flag=True, help="Show what would happen and change nothing")
    @_main().require_auth
    @_main().require_team
    @_main().handle_error
    def issue_rehome(identifier, to_project, with_children, dry_run):
        """Move an issue to another project of the team (CHT-2106).

        (`issue move` changes an issue's status; this changes its project.)

        Each moved issue is renumbered in the target project; its old
        identifier keeps resolving to it. --json returns the old-to-new map.
        """
        iss = _client().get_issue_by_identifier(identifier)
        target_id = _main().resolve_project_id(to_project)
        result = _client().move_issue(iss["id"], target_id, with_children=with_children, dry_run=dry_run)

        dry = bool(result.get("dry_run"))
        for m in result.get("moved", []):
            if dry:
                console.print(f"[green]Would move {esc(m['old'])} -> {esc(m['new'])}[/green]")
            else:
                console.print(f"[green]Moved {esc(m['old'])} -> {esc(m['new'])}[/green]")
        if result.get("detached_parent"):
            console.print(f"[yellow]Detached from parent {esc(result['detached_parent'])}, which stays.[/yellow]")
        if result.get("removed_from_sprint"):
            console.print(f"[yellow]Taken out of their sprint: {esc(', '.join(result['removed_from_sprint']))}[/yellow]")
        if result.get("canceled_intents"):
            console.print(f"[yellow]Open claim/close intents canceled: {esc(', '.join(result['canceled_intents']))}[/yellow]")
        for w in result.get("warnings", []):
            console.print(f"[yellow]{esc(w)}[/yellow]")
        return result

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
        2. Add a comment explaining the closure
        3. Close the duplicate as 'canceled' (skips ritual checks)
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

        # Create the duplicates relation
        _client().create_relation(duplicate["id"], original["id"], "duplicates")

        # Add comment explaining the closure
        _client().create_comment(
            duplicate["id"],
            f"Closed as duplicate of {original_identifier}."
        )

        # Close the duplicate as canceled (skips rituals per CHT-171)
        _client().update_issue(duplicate["id"], status="canceled")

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
        m = _main()
        iss = _client().get_issue_by_identifier(identifier)

        if assignee is None:
            _client().update_issue(iss["id"], assignee_id=None)
            console.print(f"[green]Issue {esc(identifier)} unassigned.[/green]")
        else:
            assignee_id = m.resolve_assignee_id(assignee)
            _client().update_issue(iss["id"], assignee_id=assignee_id)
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
                       "(repeatable), e.g. --attest 'close-gate:ADR written'. "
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
                       "(repeatable). See 'issue close --help' (CHT-1326).")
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
                       "See 'issue close --help' (CHT-1326).")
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
                       "(repeatable). See 'issue close --help' (CHT-1326).")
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

    # Add 'ticket' as alias for 'issue' command group
    cli.add_command(issue, name="ticket")

    def _feed_project(project_key):
        """The project `--project` names for a feed, or None without it.
        An empty value is refused rather than read as "no filter"."""
        if project_key is None:
            return None
        if not project_key.strip():
            raise click.UsageError("--project needs a project key, name or ID.")
        return _main().resolve_project(project_key)

    @cli.command("activity")
    @click.option("--limit", "-n", type=int, default=20, help="Number of activities to show (default: 20)")
    @click.option("--project", "project_key", help="Only this project's activity (ID, key, or name)")
    @_main().require_team
    @_main().handle_error
    def activity_list(limit, project_key):
        """Show recent team activity (comments, status changes, etc.).

        With --project, shows only that project's activity. The current
        project (`project use`, CHAOTIC_PROJECT) does not narrow it.
        Without --project, a project-scoped identity sees its own
        project's activity, since the team-wide feed is refused to it.
        """
        # --project: CHT-2069. The scoped fallback: CHT-1955.
        m = _main()
        team_id = m.get_current_team()
        project = _feed_project(project_key)
        if project:
            # One project's feed, as MCP activity_recent(project=...) (CHT-2069).
            activities = _client().get_team_activities(team_id, limit=limit, project_id=project["id"])
        else:
            # The team's feed; a project-scoped agent gets its own project's
            # (CHT-1955), as `await` already does.
            activities = team_wide_or_agent_project(
                team_id, lambda confined_to: _client().get_team_activities(
                    team_id, limit=limit, **({"project_id": confined_to} if confined_to else {}),
                ),
            )

        if m.is_json_output():
            m.output_json(activities or [])
            return

        if not activities:
            console.print("[yellow]No recent activity.[/yellow]")
            return

        table = Table(title=f"Recent Activity: {project['key']}" if project else "Recent Activity")
        table.add_column("Date", style="dim")
        table.add_column("Issue/Doc")
        table.add_column("Action")
        table.add_column("By")
        table.add_column("Details", max_width=40)

        for a in activities:
            date = (a.get("created_at") or "")[:16].replace("T", " ")
            # Issue or document activity
            if a.get("issue_identifier"):
                ref = a["issue_identifier"]
            elif a.get("document_title"):
                icon = a.get("document_icon") or "\U0001f4c4"
                ref = f"{icon} {a['document_title'][:20]}"
            else:
                ref = "-"

            action = (a.get("activity_type") or "").replace("_", " ")
            by_markup = principal_markup(a.get("user"), a.get("user_name") or a.get("user_email") or "-")

            # Build details
            details = activity_details(a)  # a plain str: the table escapes it

            table.add_row(date, ref, action, markup(by_markup), details)

        console.print(table)

    @cli.command("comments")
    @click.option("--limit", "-n", type=int, default=20, help="Number of comments to show (default: 20)")
    @click.option("--project", "project_key", help="Only this project's comments (ID, key, or name)")
    @_main().require_team
    @_main().handle_error
    def comments_list(limit, project_key):
        """Show recent team comments (across issues and documents).

        With --project, shows only that project's comments. The current
        project (`project use`, CHAOTIC_PROJECT) does not narrow it.
        Without --project, a project-scoped identity sees its own
        project's comments, since the team-wide feed is refused to it.
        """
        # --project: CHT-2069. The scoped fallback: CHT-1952.
        m = _main()
        team_id = m.get_current_team()
        project = _feed_project(project_key)
        if project:
            # CHT-2069
            comments = _client().get_team_comments(team_id, limit=limit, project_id=project["id"])
        else:
            comments = team_wide_or_agent_project(
                team_id,
                lambda project_id: _client().get_team_comments(team_id, limit=limit, project_id=project_id),
            )

        if m.is_json_output():
            m.output_json(comments or [])
            return

        if not comments:
            console.print("[yellow]No recent comments.[/yellow]")
            return

        table = Table(title=f"Recent Comments: {project['key']}" if project else "Recent Comments")
        table.add_column("Date", style="dim")
        table.add_column("Source")
        table.add_column("By")
        table.add_column("Comment", max_width=60)

        for c in comments:
            date = (c.get("created_at") or "")[:16].replace("T", " ")

            if c.get("source_type") == "issue" and c.get("issue_identifier"):
                source = c["issue_identifier"]
            elif c.get("source_type") == "document" and c.get("document_title"):
                icon = c.get("document_icon") or "\U0001f4c4"
                source = f"{icon} {c['document_title'][:20]}"
            else:
                source = c.get("source_type", "-")

            by_markup = principal_markup(c.get("author"), c.get("author_name") or "-")
            content = (c.get("content") or "").replace("\n", " ")[:80]

            table.add_row(date, source, markup(by_markup), content)

        console.print(table)

    return issue


def activity_details(a: dict) -> str:
    """The Details cell of one `chaotic activity` row ("" for none).
    Sprint rows read by name, never the raw sprint id: a sprint of a
    project the caller can't see (a moved issue's old one) or a deleted
    sprint comes with no name (CHT-2131)."""
    if a.get("activity_type") in ("moved_to_sprint", "removed_from_sprint"):
        # A null name: another project's sprint, or a deleted one.
        name = a.get("sprint_name") or "a sprint not shown (another project's, or deleted)"
        return f"into {name}" if a["activity_type"] == "moved_to_sprint" else f"out of {name}"
    if a.get("activity_type") in ("intent_opened", "intent_cleared", "intent_canceled"):
        # A pending start or close (waiting on rituals). An INTENT_CANCELED
        # row keeps its reason in field_name and the displaced requester's
        # id in old_value, which is not for display (CHT-2193); older rows
        # kept a ritual deletion's reason in new_value.
        kind = (a.get("new_value") or "").lower()
        known = kind in ("claim", "close")
        verb = "start" if kind == "claim" else "close"
        reason = a.get("field_name") or ("" if known else a.get("new_value") or "")
        return f"pending {verb}" + (f" ({reason})" if reason else "")
    if a.get("activity_type") == "ritual_approved":
        # The ritual is in new_value and the approver's note, if any, in
        # field_name (CHT-2359).
        name = a.get("new_value") or ""
        return f"{name}: {a['field_name']}" if a.get("field_name") else ""
    if a.get("field_name") == "owner_id":
        return "whose part it is" if a.get("new_value") else "in nobody's part"
    if a.get("field_name"):
        old = a.get("old_value") or ""
        new = a.get("new_value") or ""
        return f"{a['field_name']}: {old} \u2192 {new}" if old else f"{a['field_name']}: {new}"
    return ""
