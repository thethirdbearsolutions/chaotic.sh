"""Issue management commands."""
import sys

import click
from rich.markdown import Markdown
from rich.markup import escape
from rich.panel import Panel
from ..output import yes_option
from ..markup import Markup, Table, esc, markup


from ..principals import principal_markup
from . import issue_comments, issue_lists, issue_moves
from .issue_comments import _print_attachments
from .issue_owners import _owner_id, _suggest_owner, _warn_lost_owner
from .ritual_cmd import print_approval_note
from .shared import (
    _warn_off_scale_estimate,
    print_warnings,
    _report_close_followups,
    _client,
    attestations,
    report_attested,
    console,
    fetch_all_comments,
    resolve_label_ids,
    resolve_content_value,
)


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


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


def register(cli):
    """Register issue commands on the CLI group."""

    @cli.group()
    def issue():
        """Issue management commands."""
        pass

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
            project_id = m.need_project(
                "No project selected. Use --project or run 'chaotic project use <key>' first."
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
            data["assignee_id"] = m.resolve_assignee_id(assignee, team_id, project_id)
        if owner is not None and (owner_id := _owner_id(m, project_id, owner, its_team)):
            data["owner_id"] = owner_id
        if labels:
            data["label_ids"] = resolve_label_ids(labels, team_id)
        if sprint is not None:
            if sprint.lower() == "none" or sprint == "":
                data["sprint_id"] = None
            else:
                data["sprint_id"] = m.resolve_sprint_id(sprint, project_id)
        result = _client().create_issue(project_id, title, **data)
        _warn_off_scale_estimate(project_id, data.get("estimate"))
        print_warnings(result)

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
                       "--attest 'close-gate:ADR written' (the note may be @FILE, or - for stdin). Unlike "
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
            if iss["project_id"] == m.usable_project():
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
                                   else m.resolve_assignee_id(assignee, issue_team_id(), iss.get("project_id")))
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
            try:
                ids = resolve_label_ids(add_labels + remove_labels, issue_team_id())
            except click.ClickException as e:
                raise click.ClickException(f"{e.format_message()} Nothing was updated.") from e
            # A label given twice, however it is named, counts once
            # (CHT-1806), under the first name.
            def once_each(names, ids):
                first = {}
                for name, id_ in zip(names, ids):
                    first.setdefault(id_, name)
                return [(name, id_) for id_, name in first.items()]

            label_adds = once_each(add_labels, ids[:len(add_labels)])
            label_removes = once_each(remove_labels, ids[len(add_labels):])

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
                print_warnings(updated)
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

    issue_lists.register(issue)
    issue_comments.register(issue)
    issue_moves.register(issue)

    # Add 'ticket' as alias for 'issue' command group
    cli.add_command(issue, name="ticket")

    return issue
