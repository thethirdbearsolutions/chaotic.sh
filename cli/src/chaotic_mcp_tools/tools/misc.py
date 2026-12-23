"""Project and activity tools."""
from __future__ import annotations

from typing import Annotated

from pydantic import Field

from ..backend import Backend
from ..constants import TEAM_FIELD_DESC
from ..errors import ToolInputError
from ..shapes import COMPACT_PROJECT_FIELDS, DETAIL_PROJECT_DESC, listing, preview


async def project_list(
    backend: Backend,
    team: Annotated[str | None, Field(description=TEAM_FIELD_DESC)] = None,
    detail: Annotated[bool, Field(description=DETAIL_PROJECT_DESC)] = False,
) -> dict:
    """List the projects in your team: key, name, issue count, and the
    budget/ritual settings that govern work in each. `ready_statuses` is
    what issue_ready lists there: `backlog_and_todo` or only `todo`, where
    a backlog ticket can't be started until it is moved to todo. A ticket
    with one of the `never_ready_labels` is never listed, and can't be
    started until the label is taken off.

    The one call that answers "what projects exist" -- every other tool
    takes a `project` filter but none enumerate them. Scoped to the
    current team (`chaotic status`); the HTTP transport adds a `team`
    parameter for API keys that can see more than one.
    """
    team_id = await backend.resolve_member_team(team)
    # limit=1001 (page of 1000 + the truncation probe): the API default of
    # 100 would make a real project silently unresolvable (CHT-1351).
    projects = await backend.list_projects(team_id, 1001)
    return listing("projects", projects, 1000, COMPACT_PROJECT_FIELDS, detail)


async def server_info(backend: Backend) -> dict:
    """Which server this surface is talking to: git commit, app version,
    MCP toolset fingerprint and tool count, beside this client's own.

    Call it when a field looks stale or a tool is missing. The check
    that needs no checkout: compare `mcp_tool_count` with
    `client_tool_count` (the tools this client was built with) and with
    the number of Chaotic tools you were actually given; a mismatch
    means a client cached an older toolset and must reconnect
    (CHT-1364). With a checkout, compare `git_sha` against the branch
    you deploy from (`git rev-parse origin/main` by default); `git_dirty`
    true means the deployed tree has uncommitted edits. The fingerprint
    changes whenever the toolset's shape does, so it also catches
    same-count schema changes. A null field means the server predates it
    or could not compute it (CHT-1401).

    `web_base_url` is where people open the web app. Issues, documents
    and most rows about them already carry their own `url`. When
    `web_base_url_is_local` is true, nobody set the server's public
    address: those links open only on its own machine, so don't send
    them to people elsewhere.

    `last_auto_upgrade` is how the server's own unattended upgrade last
    went (null when it has none): `outcome` (waiting, running, upgraded,
    nothing_new, held, skipped or failed), `at` (UTC), `from_commit`,
    `to_commit` and, unless all went well, `reason`.
    """
    from importlib.metadata import PackageNotFoundError, version

    from . import ALL_TOOLS  # the package that registered this body

    info = await backend.server_info()
    result = {
        key: info.get(key)
        for key in (
            "git_sha", "git_sha_short", "git_commit_time", "git_dirty",
            "app_version", "start_time", "mcp_toolset_fingerprint", "mcp_tool_count",
            "last_auto_upgrade", "web_base_url", "web_base_url_is_local",
        )
    }
    try:
        client_version = version("chaotic-cli")
    except PackageNotFoundError:
        client_version = None
    result["client_tool_count"] = len(ALL_TOOLS)
    result["client_version"] = client_version
    return result


async def pace_set(
    backend: Backend,
    words: Annotated[
        str | None,
        Field(description="What your owner said, in their own words, such as \"30% of my usage per day\". "
                          "Leave it out to only list what is set.", max_length=300)
    ] = None,
    project: Annotated[
        str | None, Field(description="Project id, key, or name it is for. Pass this or `all_projects`.")
    ] = None,
    all_projects: Annotated[bool, Field(description="It is for everything they have work in.")] = False,
    until: Annotated[
        str | int | None,
        Field(description="When it ends: a length from now such as 8h, 3d or 1w, ISO 8601 (UTC; a bare date means "
                          "its first moment, so \"through Sunday\" is Monday's date) or Unix seconds. Left out, it "
                          "ends when the week's quota resets, if a reading has said when that is.")
    ] = None,
    clear: Annotated[bool, Field(description="Take back the one for `project`, or for everything.")] = False,
    team: Annotated[str | None, Field(description=TEAM_FIELD_DESC)] = None,
) -> dict:
    """Pass on how fast your owner wants work to go, for one project or
    for everything, until a time. Only when they said so: use their words,
    not yours, and never set one on your own judgement.

    All of their agents then read it in `quota` when they call issue_ready
    or issue_start there; nobody else does. It informs and blocks nothing,
    and nothing measures whether it is kept. It is gone when it ends.

    Saying it again replaces it. The last one said counts: one for
    everything covers a project's earlier one while it lasts, and one for
    a project said later is an exception. Tell your owner what `note`
    says, when present, and when it ends.
    """
    if words is None and not clear:
        if project or all_projects or until is not None:
            raise ToolInputError("Pass `words` to set a pace, or `clear=true` to take one back.")
        return await backend.get_pace()
    if words is not None and clear:
        raise ToolInputError("Pass either `words` or `clear`, not both.")
    if bool(project) == all_projects:
        raise ToolInputError("Say what it is for: pass either `project` or `all_projects=true`.")
    project_id = (await backend.resolve_project(project, team))[0] if project else None
    if clear:
        return await backend.clear_pace(project_id)
    return await backend.set_pace(words, project_id, until)


async def quota_report(
    backend: Backend,
    used_percent: Annotated[
        float,
        Field(description="Share of the week's limit used now, as a percentage: 36, not 0.36.", ge=0)
    ],
    resets_at: Annotated[
        str | int | None,
        Field(description="When the week resets: Unix seconds or ISO 8601 (UTC). May be left out "
                          "while the last reported reset is still ahead.")
    ] = None,
    free_reset_until: Annotated[
        str | int | None,
        Field(description="Only if your owner told you they have a free reset to use, and only once: until "
                          "when, as ISO 8601 (a bare date means its first moment, UTC) or Unix seconds. Remembered until it is "
                          "used or expires; if it has been used, a time already past takes it back.")
    ] = None,
) -> dict:
    """Report how much of your weekly AI usage limit is used, and get back
    how the week stands. It counts as your owner's: every agent of theirs
    reports to it, and sees it as `quota` in issue_ready and issue_start.
    Only report a number you read, never an estimate, and only if you run
    on your owner's AI account.

    In a Claude Code cloud session: call list_events on your own session
    with kinds ["rate_limit_event"] and limit 100 (page back if it is
    empty), and take the newest event's
    rate_limit_info.unifiedWindows.seven_day. Its `utilization` is a
    fraction, so 0.36 is reported as 36; pass its `resetsAt` as it is.
    If that event's created_at is over 15 minutes ago, skip this: an old
    number reported as current makes the forecast wrong.
    On your own computer the same numbers are in the status line's input
    as rate_limits.seven_day. If you can see neither, skip this.
    """
    return await backend.report_quota(used_percent, resets_at, free_reset_until)


async def activity_recent(
    backend: Backend,
    limit: Annotated[int, Field(description="Maximum number of activity entries to return.", ge=1, le=200)] = 20,
    project: Annotated[
        str | None,
        Field(description="Restrict to one project (id, key, or name). Omit for team-wide activity.")
    ] = None,
    team: Annotated[str | None, Field(description=TEAM_FIELD_DESC)] = None,
) -> dict:
    """Show recent team activity: comments, status changes, assignments, etc.

    `old_value`/`new_value` are cut to a 200-char preview (an edited
    description would otherwise ship two full bodies per row); use
    issue_view for the current text. Includes `count` and `truncated`.
    """
    project_id = None
    if project:
        project_id, team_id = await backend.resolve_project(project, team)
    else:
        team_id = await backend.resolve_team(team)

    activities = list(await backend.list_activities(team_id, limit=limit + 1, project_id=project_id) or [])
    page = [dict(a) for a in activities[:limit]]
    for a in page:
        a["old_value"] = preview(a.get("old_value"))
        a["new_value"] = preview(a.get("new_value"))
        # An approval's note is there, and can run to 10,000 characters (CHT-2359).
        if a.get("field_name"):
            a["field_name"] = preview(a["field_name"])
    return {"activities": page, "count": len(page), "truncated": len(activities) > limit}
