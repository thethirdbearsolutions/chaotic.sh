"""Document management commands."""
import sys
from urllib.parse import quote

import click
from rich.markdown import Markdown
from rich.panel import Panel
from ..markup import Table, esc, markup

from ..principals import principal_markup
from .shared import _client, console, status_color_markup, resolve_content_value, list_documents_or_own_project


# Characters escaped in a markdown link's text. The same set as
# escapeLinkText in frontend/src/doc-ref-syntax.js, which the web app's
# [[ picker inserts, so a link printed here renders the same way
# (tests/test_doc_commands.py checks that the two stay in step).
LINK_TEXT_SPECIALS = "\\[]`*_~<>&!|"


def markdown_link_text(title) -> str:
    """`title` as the text of a markdown link: whitespace (line breaks
    included, which would end the link) folds to one space, and every
    character in LINK_TEXT_SPECIALS is backslash-escaped, so the title
    shows as typed and the link stays one link (CHT-2183)."""
    text = " ".join(str(title or "").split())
    return "".join("\\" + c if c in LINK_TEXT_SPECIALS else c for c in text) or "Untitled"

def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


# The CLI's own code (cli/README.md), not the server's: the server says
# only "Project not found" (CHT-1976).
STALE_CURRENT_PROJECT = "stale_current_project"


def _stale_current_project(m, team_id: str):
    """Say why the current project was not found and what to do, then
    exit 1 (CHT-1976): the server answers a project of another team with
    404 "Project not found", and the profile's current project is most
    likely another team's. Under ``--json``, one error object with the
    CLI's ``error_code``, as `require_project` emits ``no_project``."""
    try:
        team = _client().get_team(team_id)
        team_name = (team.get("key") or team.get("name")) if isinstance(team, dict) else None
    except Exception:  # only the wording depends on it
        team_name = None
    where = f"in team {team_name}" if team_name else "in the current team"
    message = (
        f"Project not found {where}: your current project may belong to another team. "
        "Run `chaotic project use <key>` to pick one of this team's projects, "
        "`chaotic team use <team>` to switch to the project's team, or pass --project or --all."
    )
    if m.is_json_output():
        m.output_json({"error": message, "error_code": STALE_CURRENT_PROJECT})
    else:
        console.print(f"[red]Error: {esc(message)}[/red]", soft_wrap=True)
    raise SystemExit(1)


def _is_project_not_found(e) -> bool:
    """The 404 the project filter answers, not another one the listing
    can give (a sprint deleted since it was resolved: "Sprint not found")."""
    if getattr(e, "status_code", None) != 404:
        return False
    detail = getattr(e, "detail", None)
    return (detail if isinstance(detail, str) else str(e)) == "Project not found"


def register(cli):
    """Register doc commands on the CLI group."""

    @cli.group()
    def doc():
        """Document management commands."""
        pass

    @doc.command("list")
    @click.option("--search", help="Search documents by title")
    @click.option("--project", help="Filter by project (ID, key, or name)")
    @click.option("--sprint", help="Filter by sprint (name, 'current', 'next', or ID)")
    @click.option("--all", "show_all", is_flag=True, help="Show all docs (not just current project); --sprint then needs --project")
    @_main().json_option
    @_main().require_team
    @_main().handle_error
    def doc_list(search, project, sprint, show_all):
        """List documents in current team."""
        m = _main()
        project_id = None
        sprint_id = None
        if project:
            project_id = m.resolve_project_id(project)
        elif not show_all:
            # Default to current project if set
            project_id = m.get_current_project()

        if sprint and show_all and not project:
            # A sprint is one project's: --all has no project to resolve it
            # in, and the current project may be another team's (CHT-1976).
            raise click.UsageError("--sprint names a sprint of one project: drop --all, or pass --project.")
        if sprint:
            proj = project_id or m.get_current_project()
            if proj:
                sprint_id = m.resolve_sprint_id(sprint, proj)
            else:
                console.print("[yellow]Warning: --sprint ignored (no project context)[/yellow]")

        if project_id:
            try:
                documents = _client().get_documents(
                    m.get_current_team(), project_id=project_id, sprint_id=sprint_id, search=search,
                )
            except m.APIError as e:
                # A current project of another team answers 404 (CHT-1976).
                # A --project is resolved in the current team, so only the
                # profile's project gets this hint.
                if project or not _is_project_not_found(e):
                    raise
                _stale_current_project(m, m.get_current_team())
        else:
            # Team-wide, which a project-scoped agent is refused: it lists
            # its own project instead (CHT-1949).
            documents = list_documents_or_own_project(m.get_current_team(), sprint_id=sprint_id, search=search)
        if m.is_json_output():
            m.output_json(documents or [])
            return
        if not documents:
            console.print("[yellow]No documents found.[/yellow]")
            return

        table = Table(title="Documents")
        table.add_column("ID", style="dim")
        table.add_column("Title")
        table.add_column("Scope", style="cyan")
        table.add_column("Updated")

        for d in documents:
            scope = "Global" if not d.get("project_id") else ("Sprint" if d.get("sprint_id") else "Project")
            table.add_row(
                d["id"][:8] + "...",
                d["title"][:50] + ("..." if len(d["title"]) > 50 else ""),
                scope,
                d["updated_at"][:10]
            )

        console.print(table)

    @doc.command("create")
    @click.argument("title_words", nargs=-1)
    @click.option("--title", "title_opt", help="Document title (alternative to positional argument)")
    @click.option("--content", "--body", "--description", default="", callback=resolve_content_value)
    @click.option("--icon", default="", help="Emoji (or short label) for the document. Required when you are an agent.")
    @click.option("--project", help="Project to attach doc to (ID, key, or name). Omit for global/team-wide.")
    @click.option("--sprint", help="Sprint to attach doc to (ID, name, or 'current')")
    @click.option("--global", "is_global", is_flag=True, help="Create as global doc (not attached to current project)")
    @_main().json_option
    @_main().require_team
    @_main().handle_error
    def doc_create(title_words, title_opt, content, icon, project, sprint, is_global):
        """Create a new document.

        TITLE can be provided as positional argument(s) or with --title.
        Multiple words are joined: `doc create Sprint 24 Report` -> "Sprint 24 Report"
        """
        m = _main()
        # Allow --title as alternative to positional argument
        title = " ".join(title_words) if title_words else title_opt
        if not title:
            raise click.UsageError("Missing title. Provide as argument or with --title.")
        project_id = None
        sprint_id = None
        if project:
            project_id = m.resolve_project_id(project)
        elif not is_global:
            # Default to current project if set
            project_id = m.get_current_project()

        if sprint:
            proj = project_id or m.get_current_project()
            if proj:
                sprint_id = m.resolve_sprint_id(sprint, proj)
            else:
                console.print("[yellow]Warning: --sprint ignored (no project context)[/yellow]")

        data = {"content": content or None, "icon": icon or None, "project_id": project_id, "sprint_id": sprint_id}
        result = _client().create_document(m.get_current_team(), title, **data)
        if m.is_json_output():
            m.output_json(result)
            return
        scope = "sprint" if sprint_id else ("project" if project_id else "global")
        console.print(f"[green]Document created ({esc(scope)}): {esc(result['title'])}[/green]", soft_wrap=True)
        if result.get("url"):
            console.print(f"[dim]{esc(result['url'])}[/dim]", highlight=False, soft_wrap=True)
        # The id is what links to it from markdown (CHT-2120), so say it
        # here rather than send people to `doc list` (CHT-2183).
        doc_id = result.get("id")
        if doc_id:
            console.print(f"ID: {esc(doc_id)}", highlight=False, soft_wrap=True)
            link = f"[{markdown_link_text(result['title'])}](/document/{quote(str(doc_id), safe='')})"
            console.print(f"[dim]Link it from markdown as[/dim] {esc(link)}", highlight=False, soft_wrap=True)

    @doc.command("show")
    @click.argument("document_id")
    @click.option("--no-comments", is_flag=True, help="Hide document comments")
    @_main().json_option
    @_main().require_team
    @_main().handle_error
    def doc_show(document_id, no_comments):
        """Show document content.

        DOCUMENT_ID can be a full ID, title, or a prefix.
        """
        m = _main()
        team_id = m.get_current_team()
        document_id = m.resolve_document_id(document_id, team_id)

        comments = not no_comments
        d = _client().get_document(document_id)
        if m.is_json_output():
            if comments:
                d['comments'] = _client().get_document_comments(d['id'])
            d['linked_issues'] = _client().get_document_issues(d['id'])
            m.output_json(d)
            return
        content = d.get('content') or 'No content'
        # Build subtitle with author and scope
        subtitle_parts_markup = []
        if d.get('author_name'):
            subtitle_parts_markup.append(f"By {principal_markup(d.get('author'), d['author_name'])}")
        if d.get("sprint_id"):
            scope = "Sprint-scoped"
        elif d.get("project_id"):
            scope = "Project-scoped"
        else:
            scope = "Global"
        subtitle_parts_markup.append(esc(scope))
        subtitle_markup = " | ".join(subtitle_parts_markup)
        # Render content as markdown
        md_content = Markdown(content)
        console.print(Panel(
            md_content,
            title=f"{esc(d.get('icon') or '')} {esc(d['title'])}".strip(),
            subtitle=subtitle_markup
        ))
        if d.get("url"):
            console.print(f"[dim]{esc(d['url'])}[/dim]", highlight=False, soft_wrap=True)

        # Show linked issues
        linked_issues = _client().get_document_issues(d['id'])
        if linked_issues:
            console.print("\n[bold]Linked Issues:[/bold]")
            for issue in linked_issues:
                color_markup = status_color_markup(issue.get('status', 'backlog'))
                console.print(f"  \u2022 [{color_markup}]{esc(issue['identifier'])}[/{color_markup}] {esc(issue['title'])}")

        # Show comments if requested
        if comments:
            doc_comments = _client().get_document_comments(d['id'])
            if doc_comments:
                console.print("\n[bold]Comments:[/bold]")
                for c in doc_comments:
                    # Format date if available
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
            else:
                console.print("\n[dim]No comments[/dim]")

    @doc.command("get")
    @click.argument("document_id")
    @click.option("--no-comments", is_flag=True, help="Hide document comments")
    @_main().json_option
    @_main().require_team
    @_main().handle_error
    def doc_get(document_id, no_comments):
        """Show document content (alias for 'show')."""
        doc_show.callback(document_id, no_comments)

    @doc.command("read")
    @click.argument("document_id")
    @click.option("--no-comments", is_flag=True, help="Hide document comments")
    @_main().json_option
    @_main().require_team
    @_main().handle_error
    def doc_read(document_id, no_comments):
        """Show document content (alias for 'show')."""
        doc_show.callback(document_id, no_comments)

    @doc.command("view")
    @click.argument("document_id")
    @click.option("--no-comments", is_flag=True, help="Hide document comments")
    @_main().json_option
    @_main().require_team
    @_main().handle_error
    def doc_view(document_id, no_comments):
        """Show document content (alias for 'show').

        Named like `chaotic issue view` and the MCP tool `doc_view`.
        DOCUMENT_ID can be a full ID, title, or a prefix.
        """
        doc_show.callback(document_id, no_comments)

    @doc.command("history")
    @click.argument("document_id")
    @click.option("--version", "-v", type=int, help="Show the full snapshot for one version")
    @_main().json_option
    @_main().require_team
    @_main().handle_error
    def doc_history(document_id, version):
        """Show revision history for a document.

        Every edit that changes the title or content is snapshotted
        (v1 is the state at creation). Without --version, lists the
        versions; with --version N, prints that snapshot.

        DOCUMENT_ID can be a full ID, title, or a prefix.
        """
        m = _main()
        team_id = m.get_current_team()
        document_id = m.resolve_document_id(document_id, team_id)

        if version is not None:
            rev = _client().get_document_revision(document_id, version)
            if m.is_json_output():
                m.output_json(rev)
                return
            body = rev.get("content") or "(empty)"
            author_markup = principal_markup(rev.get("author"), rev.get("author_name") or "Unknown")
            date = (rev.get("created_at") or "")[:19].replace("T", " ")
            console.print(Panel(
                Markdown(body),
                title=f"{esc(rev['title'])} — v{esc(rev['version'])}",
                subtitle=f"{author_markup} · {esc(date)}",
            ))
            return

        revisions = _client().get_document_revisions(document_id)
        if m.is_json_output():
            m.output_json(revisions or [])
            return

        if not revisions:
            console.print("[yellow]No revisions found.[/yellow]")
            return

        table = Table(title="Document history")
        table.add_column("Version")
        table.add_column("Title")
        table.add_column("Author")
        table.add_column("Date", style="dim")

        for rev in revisions:
            table.add_row(
                f"v{rev['version']}",
                rev.get("title") or "",
                markup(principal_markup(rev.get("author"), rev.get("author_name") or "Unknown")),
                (rev.get("created_at") or "")[:19].replace("T", " "),
            )

        console.print(table)
        console.print("[dim]Use 'chaotic doc history <id> --version N' to view a snapshot.[/dim]")

    @doc.command("comment")
    @click.argument("document_id")
    @click.argument("content")
    @_main().json_option
    @_main().require_team
    @_main().handle_error
    @_main().json_result()
    def doc_comment(document_id, content):
        """Add a comment to a document.

        DOCUMENT_ID can be a full ID, title, or a prefix.
        """
        m = _main()
        team_id = m.get_current_team()
        document_id = m.resolve_document_id(document_id, team_id)
        comment = _client().create_document_comment(document_id, content)
        console.print("[green]Comment added.[/green]")
        return comment

    @doc.command("comment-edit")
    @click.argument("document_id")
    @click.argument("comment_id")
    @click.argument("content")
    @_main().json_option
    @_main().require_team
    @_main().handle_error
    @_main().json_result()
    def doc_comment_edit(document_id, comment_id, content):
        """Edit a comment on a document.

        DOCUMENT_ID can be a full ID, title, or a prefix.
        """
        m = _main()
        team_id = m.get_current_team()
        document_id = m.resolve_document_id(document_id, team_id)
        comment = _client().update_document_comment(document_id, comment_id, content)
        console.print("[green]Comment updated.[/green]")
        return comment

    @doc.command("comment-delete")
    @click.argument("document_id")
    @click.argument("comment_id")
    @_main().json_option
    @_main().require_team
    @_main().handle_error
    @_main().json_result()
    def doc_comment_delete(document_id, comment_id):
        """Delete a comment on a document.

        DOCUMENT_ID can be a full ID, title, or a prefix.
        """
        m = _main()
        team_id = m.get_current_team()
        if not m.confirm_action("Are you sure you want to delete this comment?"):
            raise SystemExit(0)
        document_id = m.resolve_document_id(document_id, team_id)
        _client().delete_document_comment(document_id, comment_id)
        console.print("[green]Comment deleted.[/green]")
        return {"deleted": True, "id": comment_id, "document_id": document_id}

    @doc.command("update")
    @click.argument("document_id")
    @click.option("--title")
    @click.option("--content", callback=resolve_content_value)
    @click.option("--icon")
    @click.option("--project", help="Move to project (ID, key, or name)")
    @click.option("--sprint", help="Attach to sprint (name, 'current', 'next', or ID)")
    @click.option("--no-sprint", "no_sprint", is_flag=True, help="Remove from sprint")
    @click.option("--global", "is_global", is_flag=True, help="Make global (remove from project)")
    @_main().json_option
    @_main().require_team
    @_main().handle_error
    @_main().json_result()
    def doc_update(document_id, title, content, icon, project, sprint, no_sprint, is_global):
        """Update a document.

        DOCUMENT_ID can be a full ID, title, or a prefix.
        """
        m = _main()
        team_id = m.get_current_team()
        document_id = m.resolve_document_id(document_id, team_id)

        data = {}
        if title:
            data["title"] = title
        if content is not None:
            data["content"] = content
        if icon is not None:
            data["icon"] = icon
        if project:
            data["project_id"] = m.resolve_project_id(project)
        elif is_global:
            data["project_id"] = None
        if sprint:
            proj = m.get_current_project()
            if proj:
                data["sprint_id"] = m.resolve_sprint_id(sprint, proj)
            else:
                console.print("[yellow]Warning: --sprint ignored (no project context)[/yellow]")
        elif no_sprint:
            data["sprint_id"] = None

        if not data:
            console.print("[yellow]No updates provided.[/yellow]")
            return {"updated": False, "document_id": document_id}

        updated = _client().update_document(document_id, **data)
        console.print("[green]Document updated.[/green]")
        return updated

    @doc.command("delete")
    @click.argument("document_id")
    @_main().json_option
    @_main().require_team
    @_main().handle_error
    @_main().json_result()
    def doc_delete(document_id):
        """Delete a document.

        DOCUMENT_ID can be a full ID, title, or a prefix.
        """
        m = _main()
        if not m.confirm_action("Are you sure you want to delete this document?"):
            raise SystemExit(0)
        team_id = m.get_current_team()
        document_id = m.resolve_document_id(document_id, team_id)

        _client().delete_document(document_id)
        console.print("[green]Document deleted.[/green]")
        return {"deleted": True, "id": document_id}

    @doc.command("link")
    @click.argument("document_id")
    @click.argument("issue_identifier")
    @_main().json_option
    @_main().require_team
    @_main().handle_error
    @_main().json_result()
    def doc_link(document_id, issue_identifier):
        """Link a document to an issue.

        DOCUMENT_ID can be a full ID, title, or a prefix.
        ISSUE_IDENTIFIER is the issue identifier (e.g., CHT-123).
        """
        m = _main()
        team_id = m.get_current_team()
        document_id = m.resolve_document_id(document_id, team_id)

        # Resolve issue
        issue = _client().get_issue_by_identifier(issue_identifier)
        issue_id = issue['id']

        result = _client().link_document_to_issue(document_id, issue_id)
        console.print(f"[green]Document linked to {esc(issue_identifier)}.[/green]")
        return result if result is not None else {
            "linked": True, "document_id": document_id, "issue_id": issue_id,
        }

    @doc.command("unlink")
    @click.argument("document_id")
    @click.argument("issue_identifier")
    @_main().json_option
    @_main().require_team
    @_main().handle_error
    @_main().json_result()
    def doc_unlink(document_id, issue_identifier):
        """Unlink a document from an issue.

        DOCUMENT_ID can be a full ID, title, or a prefix.
        ISSUE_IDENTIFIER is the issue identifier (e.g., CHT-123).
        """
        m = _main()
        team_id = m.get_current_team()
        document_id = m.resolve_document_id(document_id, team_id)

        # Resolve issue
        issue = _client().get_issue_by_identifier(issue_identifier)
        issue_id = issue['id']

        _client().unlink_document_from_issue(document_id, issue_id)
        console.print(f"[green]Document unlinked from {esc(issue_identifier)}.[/green]")
        return {"unlinked": True, "document_id": document_id, "issue_id": issue_id}

    @doc.command("open")
    @click.argument("document_id")
    @_main().require_team
    @_main().handle_error
    def doc_open(document_id):
        """Open document in browser.

        DOCUMENT_ID can be a full ID, title, or a prefix.
        """
        m = _main()
        team_id = m.get_current_team()
        document_id = m.resolve_document_id(document_id, team_id)
        web_url = m.get_web_url()
        url = f"{web_url}/document/{document_id}"
        console.print(f"[dim]Opening {esc(url)}...[/dim]")
        m.webbrowser.open(url)

    return doc
