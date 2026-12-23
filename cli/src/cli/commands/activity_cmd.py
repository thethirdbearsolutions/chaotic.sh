"""`chaotic activity` and `chaotic comments`: what has happened lately."""
import sys

import click

from ..markup import Table, markup
from ..principals import principal_markup
from .shared import (
    _client,
    console,
    team_wide_or_agent_project,
)


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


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


def register(cli):
    """Register the commands."""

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
