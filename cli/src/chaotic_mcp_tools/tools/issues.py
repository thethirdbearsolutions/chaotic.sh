"""Issue and label tools."""
from __future__ import annotations

import json
import logging
import re
from typing import Annotated

import anyio
from pydantic import BaseModel, ConfigDict, Field

from ..attachments import (
    OUTCOME_UNKNOWN,
    attachment_markdown,
    lift_warnings,
    decode_base64,
    removal_note,
    with_attachment_lines,
)
from ..backend import Backend
from ..constants import (
    ISSUE_TYPE_ALIASES,
    ISSUE_TYPES,
    PRIORITY_VALUES,
    RELATION_TYPES,
    SORT_FIELDS,
    SORT_ORDER,
    STATUS_VALUES,
    TEAM_FIELD_DESC,
    WHERE_DESC,
)
from ..query import simple_filter_rows
from ..errors import (
    ISSUE_NOT_FOUND_DETAIL,
    ISSUE_OUT_OF_REACH_HINT,
    BackendError,
    ToolInputError,
    TransportError,
    backend_error_payload,
)
from ..estimates import off_scale_warning
from ..quota import ASK_AGENT, quota_line
from ..ready import count_wheres, keeps_labels_out, labels_message, nothing_ready_message, todo_only
from ..shapes import (
    COMPACT_ISSUE_FIELDS,
    DETAIL_ISSUE_DESC,
    ISSUE_VIEW_COMMENT_CAP,
    ISSUE_VIEW_FETCH_LIMIT,
    OFFSET_PROBE_SORT_KEYS,
    compact,
    listing,
)


def _resolve_issue_type(value: str) -> str:
    lower = value.lower()
    if lower in ISSUE_TYPES:
        return lower
    if lower in ISSUE_TYPE_ALIASES:
        return ISSUE_TYPE_ALIASES[lower]
    valid = ", ".join(ISSUE_TYPES)
    aliases = ", ".join(f"{k}->{v}" for k, v in ISSUE_TYPE_ALIASES.items())
    raise ToolInputError(f"'{value}' is not a valid issue type. Valid: {valid}. Aliases: {aliases}.")


async def _apply_ticket_attestations(backend: Backend, iss: dict, identifier: str, attest: dict[str, str]) -> None:
    """Record per-ritual attestations on a ticket before a gated transition.

    Shared by issue_update and issue_start (CHT-1326/CHT-1342): both are
    non-interactive callers, and a gated transition attempted without
    these opens an intent the caller can never satisfy. Attesting the
    last pending ritual may fire the one-step auto-transition
    server-side, which makes the caller's own status change a no-op
    rather than a conflict.
    """
    ritual_status = await backend.get_pending_issue_rituals(iss["id"]) or {}
    pending = {r["name"]: r for r in ritual_status.get("pending_rituals", []) or []}
    completed = {r["name"] for r in ritual_status.get("completed_rituals", []) or []}
    for name, note in attest.items():
        if not (note and note.strip()):
            raise ToolInputError(
                f"Attestation note for ritual '{name}' must be non-empty."
            )
        rit = pending.get(name)
        if rit is None:
            if name in completed:
                continue  # already attested — idempotent
            known = ", ".join(sorted(pending)) or "none"
            raise ToolInputError(
                f"Ritual '{name}' is not a pending ticket ritual for "
                f"{identifier}. Pending: {known}."
            )
        if rit.get("attestation"):
            continue  # attested, awaiting approval — nothing to add
        if rit.get("approval_mode") == "gate":
            # Gate completion is human-only; the server enforces it.
            await backend.complete_gate_ritual_for_issue(rit["id"], iss["id"], note)
        else:
            await backend.attest_ritual_for_issue(rit["id"], iss["id"], note)


_UUID = re.compile(r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")


async def _resolve_label_id(backend: Backend, team_id: str, value: str, cache: dict | None = None) -> str:
    """Resolve a label name or id to a label id: exact id, then
    case-insensitive name, then id prefix. `cache` holds the team's
    label list across the values of one call (PR #586 review)."""
    if not value:
        raise ToolInputError("A label name or id is blank.")
    # limit=1000: the API default is 100, and a team past that would make
    # a real label silently unresolvable -- reported as "no label matching
    # 'x'", a false negative dressed as user error (CHT-1351). project_list
    # widened for the same reason.
    try:
        if cache is not None and "labels" in cache:
            labels = cache["labels"]
        else:
            labels = await backend.list_labels(team_id, 1000)
            if cache is not None:
                cache["labels"] = labels
    except BackendError as e:
        # Labels are a team-level list. Every caller who can label an
        # issue can read its team's labels: a project-scoped agent through
        # the team directory (CHT-1780, CHT-1352). A refusal here therefore
        # means this server predates that. A full label id still works:
        # the write checks it. Say so rather than "Not authorized to access
        # this team", which names a team the caller never mentioned.
        if e.http_status in (401, 403):
            if _UUID.match(value):
                return value
            raise ToolInputError(
                "This server would not list this team's labels for your key, so "
                "label names can't be looked up. Pass a full label id instead of "
                "a name."
            ) from e
        raise
    if not labels:
        raise ToolInputError("No labels exist in this team yet.")

    for label in labels:
        if label["id"] == value:
            return label["id"]

    lowered = value.lower()
    by_name = [l for l in labels if (l.get("name") or "").lower() == lowered]
    if len(by_name) == 1:
        return by_name[0]["id"]
    if len(by_name) > 1:
        listed = ", ".join(f"{l['name']} (id={l['id']})" for l in by_name)
        raise ToolInputError(f"Ambiguous label name '{value}'. Matches: {listed}.")

    by_prefix = [l for l in labels if l["id"].startswith(value)]
    if len(by_prefix) == 1:
        return by_prefix[0]["id"]
    if len(by_prefix) > 1:
        raise ToolInputError(f"Ambiguous label id prefix '{value}'.")

    known = ", ".join(sorted(l["name"] for l in labels))
    raise ToolInputError(f"No label matching '{value}'. Team labels: {known}.")


async def issue_list(
    backend: Backend,
    status: Annotated[
        list[STATUS_VALUES] | None,
        Field(description="Filter by one or more statuses (OR'd together).")
    ] = None,
    priority: Annotated[
        list[PRIORITY_VALUES] | None,
        Field(description="Filter by one or more priorities (OR'd together).")
    ] = None,
    assignee: Annotated[
        str | None,
        Field(description="Filter by assignee: 'me', a user/agent id, or a name/email.")
    ] = None,
    label: Annotated[str | None, Field(description="Filter by label name.")] = None,
    search: Annotated[
        str | None,
        Field(description="Free-text search over title, description, and identifier.")
    ] = None,
    where: Annotated[
        str | None,
        Field(description=WHERE_DESC)
    ] = None,
    sprint: Annotated[
        str | None,
        Field(description="Filter by sprint: a sprint name, 'current', 'next', or a sprint id.")
    ] = None,
    epic: Annotated[
        str | None,
        Field(description="Filter to sub-issues of this epic/parent issue identifier (e.g. CHT-12).")
    ] = None,
    all_projects: Annotated[
        bool,
        Field(description="List across every project in the team instead of just the current project. "
                          "Ignored when `project` is passed explicitly; cannot be combined with `sprint`.")
    ] = False,
    project: Annotated[
        str | None,
        Field(description="Project id, key, or name to list in. Defaults to the configured current project. "
                          "Passing this always scopes to that one project, even if all_projects is also set.")
    ] = None,
    team: Annotated[str | None, Field(description=TEAM_FIELD_DESC)] = None,
    limit: Annotated[int, Field(description="Maximum number of issues to return.", ge=1, le=500)] = 50,
    sort_by: Annotated[SORT_FIELDS, Field(description="Sort field.")] = "updated",
    order: Annotated[SORT_ORDER, Field(description="Sort direction.")] = "desc",
    detail: Annotated[bool, Field(description=DETAIL_ISSUE_DESC)] = False,
) -> dict:
    """List issues in a project (or team-wide with all_projects=true), with filters.

    Returns compact rows plus `count` and `truncated`; truncated=true means
    `limit` cut the list -- narrow the filter rather than assume you saw
    everything. Pass detail=true for full rows. With `where`, the result
    also carries `total` (every match) and `where` (the query as the
    server read it).
    """
    project_id = None
    # Explicit `project` wins over all_projects -- same precedence as
    # doc_list/doc_create (and their CLI counterparts, where --project
    # beats --all). Previously all_projects silently dropped `project`
    # (PR #215 review).
    if all_projects and not project:
        # Sprints are project-scoped; the CLI's `issue list` rejects this
        # combination outright ("Cannot use --sprint with --all-projects").
        if sprint:
            raise ToolInputError(
                "Cannot combine `sprint` with all_projects=true: sprints are "
                "project-scoped. Pass `project` (or drop all_projects) to "
                "filter by sprint."
            )
        team_id = await backend.resolve_team(team)
    else:
        project_id, team_id = await backend.resolve_project(project, team)

    assignee_id = (
        await backend.resolve_assignee(assignee, team_id, project_id=project_id, purpose="filter")
        if assignee else None
    )

    parent_id = None
    if epic:
        parent_id = (await backend.get_issue(epic))["id"]

    sprint_id = None
    if sprint and project_id:
        sprint_id = await backend.resolve_sprint(sprint, project_id)

    if where is not None and where.strip():
        # The query endpoint (CHT-1718). The plain filters become rows
        # ANDed with `where`, so both kinds of argument keep their meaning.
        rows = simple_filter_rows(
            statuses=status, priorities=priority, assignee_id=assignee_id,
            label=label, search=search, sprint_id=sprint_id, parent_id=parent_id,
        )
        result = await backend.query_issues(
            project_id=project_id,
            team_id=team_id if not project_id else None,
            where=where,
            filter_json=json.dumps({"match": "all", "rows": rows}) if rows else None,
            order=("-" if order == "desc" else "") + sort_by,
            limit=limit,
        )
        out = listing("issues", result["issues"], limit, COMPACT_ISSUE_FIELDS, detail)
        out["truncated"] = result["total"] > len(result["issues"])
        out["total"] = result["total"]
        out["where"] = result["where"]
        return out

    filters = dict(
        project_id=project_id,
        team_id=team_id if not project_id else None,
        statuses=list(status) if status else None,
        priorities=list(priority) if priority else None,
        assignee_id=assignee_id,
        label=label,
        search=search,
        sprint_id=sprint_id,
        parent_id=parent_id,
    )
    issues = await backend.list_issues(
        **filters,
        limit=limit if sort_by in OFFSET_PROBE_SORT_KEYS else limit + 1,
        sort_by=sort_by,
        order=order,
    )
    result = listing("issues", issues, limit, COMPACT_ISSUE_FIELDS, detail)
    if sort_by in OFFSET_PROBE_SORT_KEYS:
        # See OFFSET_PROBE_SORT_KEYS: probe for a row past `limit` with the
        # same filters instead of over-fetching, which would perturb the
        # page after the service's Python re-sort.
        more = await backend.list_issues(
            **filters, skip=limit, limit=1, sort_by="created", order="desc",
        )
        result["truncated"] = bool(more)
    return result


async def _all_comments(backend: Backend, issue_id: str) -> list:
    """Every comment on an issue, oldest first, in pages of
    ISSUE_VIEW_FETCH_LIMIT (CHT-2073): one request for almost every issue,
    and past that many comments the count and the newest ones stay right.
    Stops at a short page, or at a page with nothing new (a server that
    ignored `skip` would otherwise loop forever). The CLI's
    `cli.commands.shared.fetch_all_comments` pages the same way; a fix
    to one belongs in both."""
    comments: list = []
    seen: set = set()
    while True:
        if comments:
            page = await backend.list_comments(issue_id, ISSUE_VIEW_FETCH_LIMIT, skip=len(comments)) or []
        else:
            page = await backend.list_comments(issue_id, ISSUE_VIEW_FETCH_LIMIT) or []
        fresh = [c for c in page if c.get("id") not in seen]
        comments.extend(fresh)
        seen.update(c.get("id") for c in fresh)
        if len(page) < ISSUE_VIEW_FETCH_LIMIT or not fresh:
            return comments


async def issue_view(
    backend: Backend,
    identifier: Annotated[str, Field(description="Issue identifier, e.g. CHT-123.")],
) -> dict:
    """Show full issue detail: fields, description, the newest comments
    (up to 20, with `comment_count`), and compact rows for its sub-issues
    (with `sub_issue_count`)."""
    iss = dict(await backend.get_issue(identifier))
    comments = await _all_comments(backend, iss["id"])
    iss["comment_count"] = len(comments)
    iss["comments"] = list(comments[-ISSUE_VIEW_COMMENT_CAP:])
    try:
        subs = await backend.list_sub_issues(iss["id"], ISSUE_VIEW_FETCH_LIMIT) or []
    except BackendError:
        subs = []
    iss["sub_issue_count"] = len(subs)
    iss["sub_issues"] = [compact(s, COMPACT_ISSUE_FIELDS) for s in subs]
    try:
        iss["attachments"] = list(await backend.list_attachments(iss["id"]) or [])
    except BackendError as e:
        # A server from before attachments (CHT-1996) has no such route:
        # null, as `chaotic issue view --json` says, so it cannot read as
        # "no files". Any other failure is the tool's error.
        if e.http_status not in (404, 405):
            raise
        iss["attachments"] = None
    return iss


async def issue_create(
    backend: Backend,
    title: Annotated[str, Field(description="Issue title.")],
    description: Annotated[str | None, Field(description="Issue description (markdown).")] = None,
    status: Annotated[STATUS_VALUES, Field(description=(
        "Initial status. Not in_progress where the project's `ready_statuses` is `todo`."
    ))] = "backlog",
    priority: Annotated[PRIORITY_VALUES, Field(description="Priority.")] = "no_priority",
    issue_type: Annotated[
        str,
        Field(description=f"Issue type. One of: {', '.join(ISSUE_TYPES)} (aliases accepted, e.g. 'feat').")
    ] = "task",
    estimate: Annotated[int | None, Field(description="Story point estimate.")] = None,
    project: Annotated[
        str | None,
        Field(description="Project id, key, or name. Defaults to the parent's project when `parent` "
                          "is given, else the configured current project.")
    ] = None,
    team: Annotated[str | None, Field(description=TEAM_FIELD_DESC)] = None,
    parent: Annotated[
        str | None,
        Field(description="Parent issue identifier (e.g. CHT-12) to create this as a sub-issue, "
                          "in the parent's project.")
    ] = None,
    assignee: Annotated[
        str | None,
        Field(description="Assign the new issue: 'me', a user/agent id, or a name/email "
                          "('unassigned' leaves it unassigned, the default).")
    ] = None,
) -> dict:
    """Create a new issue (optionally as a sub-issue of `parent`).

    An `estimate` off the project's declared estimate_scale is stored as
    given and reported back in `warnings` (absent otherwise), as is an
    @handle in the description that reached nobody.
    """
    resolved_type = _resolve_issue_type(issue_type)
    parent_row = await backend.get_issue(parent) if parent else None
    project_id = await _project_for_new_issue(backend, project, team, parent, parent_row)
    # Resolved before anything is created, so a name that matches nobody
    # (or several) refuses the call instead of leaving an unassigned issue.
    # 'unassigned' is issue_update's word for no assignee; here it is the default.
    assignee_id = (
        await backend.resolve_assignee(assignee, await backend.team_for_project(project_id), project_id=project_id)
        if assignee and assignee.strip().lower() != "unassigned" else None
    )
    created = await backend.create_issue(
        project_id,
        title=title,
        description=description,
        status=status,
        priority=priority,
        issue_type=resolved_type,
        estimate=estimate,
        parent_id=parent_row["id"] if parent_row else None,
        assignee_id=assignee_id,
    )
    return await _with_estimate_warning(backend, _without_empty_warnings(created), project_id, estimate)


async def _project_for_new_issue(
    backend: Backend, project: str | None, team: str | None, parent: str | None, parent_row: dict | None,
) -> str:
    """The project a new issue goes in (CHT-1706). A sub-issue lives in
    its parent's project, so with `parent` and no `project` that is the
    one: no default project, and no question when the key sees several.
    A `project` naming another project, or a `team` that does not own the
    parent's, is refused here, by name, rather than by the server's "does
    not belong to this project"."""
    parent_project = parent_row.get("project_id") if parent_row else None
    if not parent_project:
        # No parent, or (in a test double) a row without its project: the
        # usual resolution, and the server still checks the parent.
        return (await backend.resolve_project(project, team))[0]
    parent_key = parent_row.get("project_key") or parent_project
    if project is None:
        # `team` only picks the project, which the parent already did; one
        # that does not own it is refused like a mismatched `project`.
        if team is not None and await backend.resolve_member_team(team) != await backend.team_for_project(parent_project):
            raise ToolInputError(
                f"Parent {parent} is in project {parent_key}, which is not in team {team}: a sub-issue is "
                "created in its parent's project. Omit `team`, or pass the team that owns it."
            )
        return parent_project
    project_id = (await backend.resolve_project(project, team))[0]
    if project_id != parent_project:
        raise ToolInputError(
            f"Parent {parent} is in project {parent_key}, not {project}: a sub-issue is created in "
            f"its parent's project. Omit `project`, or pass {parent_key}."
        )
    return project_id


def _without_empty_warnings(row: dict) -> dict:
    """`row`, saying nothing about warnings when there are none."""
    if "warnings" in row and not row["warnings"]:
        return {k: v for k, v in row.items() if k != "warnings"}
    return row


async def _with_estimate_warning(backend: Backend, result: dict, project_id: str | None, estimate: int | None) -> dict:
    """Attach `warnings: [...]` when `estimate` is off the project's declared
    scale (CHT-1365). Warn, never block -- and never let the lookup that
    produces the warning fail a write that already succeeded."""
    if estimate is None or not project_id:
        return result
    try:
        scale = (await backend.get_project(project_id)).get("estimate_scale")
    except Exception:  # noqa: BLE001 -- advisory only
        return result
    warning = off_scale_warning(estimate, scale)
    if not warning:
        return result
    return {**result, "warnings": [*result.get("warnings", []), warning]}


PARENT_WALK_LIMIT = 50


async def _validate_new_parent(backend: Backend, iss: dict, identifier: str, parent: str) -> str:
    """Resolve `parent` to an id, refusing (as ToolInputError) an unknown
    parent, the issue itself, a parent in another project, and a parent
    that descends from the issue (a cycle). CHT-1460."""
    try:
        parent_row = await backend.get_issue(parent)
    except BackendError as e:
        if e.http_status == 404 and e.detail == ISSUE_NOT_FOUND_DETAIL:
            # Missing or out of reach: the server cannot say which (CHT-1958).
            raise ToolInputError(
                f"Parent issue {parent} not found. {ISSUE_OUT_OF_REACH_HINT}", error_code="issue_not_found",
            ) from e
        if e.http_status == 404:
            raise ToolInputError(f"Parent issue {parent} not found.") from e
        raise
    parent_id = parent_row["id"]
    if parent_id == iss["id"]:
        raise ToolInputError("An issue cannot be its own parent.")

    own_project, parent_project = iss.get("project_id"), parent_row.get("project_id")
    if not own_project or not parent_project:
        # Both transports always return project_id; a row without one
        # can't be checked, so refuse rather than treat None == None as
        # "same project".
        raise ToolInputError(
            f"Could not determine the projects of {identifier} and {parent} "
            "to check they match."
        )
    if own_project != parent_project:
        raise ToolInputError(
            f"Parent issue {parent} is in a different project; a parent "
            f"must be in the same project as {identifier}."
        )

    # Walk up from the new parent: meeting this issue means the link
    # would close a loop. Bounded; past the bound (or on a row the walk
    # can't follow) the API's own walk still decides.
    row = parent_row
    for _ in range(PARENT_WALK_LIMIT):
        ancestor_id = row.get("parent_id")
        if not ancestor_id:
            break
        if ancestor_id == iss["id"]:
            raise ToolInputError(
                f"Cannot make {parent} the parent of {identifier}: {parent} "
                f"is already beneath {identifier}, so this would create a "
                "cycle in the issue hierarchy."
            )
        ancestor_identifier = row.get("parent_identifier")
        if not ancestor_identifier:
            break
        try:
            row = await backend.get_issue(ancestor_identifier)
        except BackendError:
            break
    return parent_id


async def issue_update(
    backend: Backend,
    identifier: Annotated[str, Field(description="Issue identifier, e.g. CHT-123.")],
    status: Annotated[STATUS_VALUES | None, Field(description=(
        "New status. in_progress is refused where issue_start would refuse it, "
        "e.g. for a backlog ticket in a project whose `ready_statuses` is `todo`."
    ))] = None,
    priority: Annotated[PRIORITY_VALUES | None, Field(description="New priority.")] = None,
    estimate: Annotated[int | None, Field(description="New story point estimate.")] = None,
    assignee: Annotated[
        str | None,
        Field(description="New assignee: 'me', a user/agent id, a name/email, or 'unassigned' to clear it.")
    ] = None,
    title: Annotated[str | None, Field(description="New title.")] = None,
    description: Annotated[str | None, Field(description="New description (markdown).")] = None,
    issue_type: Annotated[
        str | None,
        Field(description=(
            f"New issue type. One of: {', '.join(ISSUE_TYPES)} (aliases accepted, "
            "e.g. 'feat'). Use 'epic' to promote a ticket that grew children."
        ))
    ] = None,
    parent: Annotated[
        str | None,
        Field(description=(
            "Parent issue identifier (e.g. CHT-12): moves this issue under "
            "it as a sub-issue, replacing any current parent. Works on "
            "existing issues, not only at creation."
        ))
    ] = None,
    no_parent: Annotated[
        bool,
        Field(description="Detach this issue from its parent. Cannot be combined with `parent`.")
    ] = False,
    follow_children: Annotated[
        bool,
        Field(description=(
            "Epics only: let the status follow the sub-issues again after it "
            "was set by hand. Cannot be combined with `status`."
        ))
    ] = False,
    attest: Annotated[
        dict[str, str] | None,
        Field(description=(
            "Ritual attestation notes to record BEFORE applying the update, "
            "as a map of ritual name -> note, e.g. "
            '{"close-gate": "ADR written", "doc-refresh": "README updated"}. '
            "Use when closing (status=done) or claiming (status=in_progress) "
            "a ticket whose rituals require notes — without them the status "
            "change is blocked by pending rituals (CHT-1326). Each note "
            "renders as Markdown: when a ritual's prompt asks several things, "
            "answer each on its own line or bullet, not in one paragraph."
        )),
    ] = None,
) -> dict:
    """Update an issue's status, priority, estimate, assignee, title, description, type, and/or parent.

    `parent` re-parents an existing issue (or makes it a sub-issue);
    `no_parent` detaches it. `issue_type` changes the type, e.g. to
    promote a task with children to an epic (CHT-1885). Labels go
    through issue_label, relations through issue_block/issue_unblock,
    and sprint membership through sprint_add/sprint_remove.

    An `estimate` off the project's declared estimate_scale is stored as
    given and reported back in `warnings` (absent otherwise), as is an
    @handle this adds to the description that reached nobody.

    Only fields explicitly passed are changed. Returns the updated issue.
    Pass `attest` to satisfy pending close/claim rituals in the same call.

    Closing a ticket can add `parent_prompt`: it was the last open child
    of an open parent, which never closes itself, so ask the user whether
    to close that parent or add more. `open_children` means the closed
    ticket still has open sub-issues. An epic's status follows its
    children until set by hand; `follow_children` undoes that.
    """
    if parent is not None and no_parent:
        raise ToolInputError("Pass either `parent` or `no_parent`, not both.")
    if follow_children and status is not None:
        raise ToolInputError("Pass either `status` or `follow_children`, not both.")
    if parent is not None and not parent.strip():
        raise ToolInputError("`parent` must be an issue identifier; use `no_parent` to detach.")
    # Resolved before any read or write, so a bad type fails the whole call.
    resolved_type = _resolve_issue_type(issue_type) if issue_type is not None else None

    iss = await backend.get_issue(identifier)

    # Resolve and validate the parent before any write (attestations
    # included), so a refused parent fails the whole call rather than
    # half of it: attesting the last pending ritual can fire a
    # server-side auto-transition that a later 400 would not undo. The
    # API repeats every check below; these exist only to fail first.
    parent_id = None
    if parent is not None:
        parent_id = await _validate_new_parent(backend, iss, identifier, parent.strip())

    # Per-ritual attestations first (CHT-1326), so a gated status change
    # finds its rituals satisfied instead of opening a blocked intent
    # this non-interactive caller could never attest. Attesting the last
    # pending ritual may fire the one-step auto-transition server-side;
    # the update below is then a no-op for the status field.
    if attest:
        await _apply_ticket_attestations(backend, iss, identifier, attest)

    fields: dict = {}
    if title is not None:
        fields["title"] = title
    if description is not None:
        fields["description"] = description
    if status is not None:
        fields["status"] = status
    if priority is not None:
        fields["priority"] = priority
    if estimate is not None:
        fields["estimate"] = estimate
    if resolved_type is not None:
        fields["issue_type"] = resolved_type
    if assignee is not None:
        if assignee.strip().lower() == "unassigned":
            fields["assignee_id"] = None
        else:
            fields["assignee_id"] = await _resolve_new_assignee(backend, iss, assignee)
    if parent_id is not None:
        fields["parent_id"] = parent_id
    if no_parent:
        fields["parent_id"] = None
    if follow_children:
        fields["status_follows_children"] = True

    if not fields and not attest:
        raise ToolInputError("No fields provided to update.")

    if not fields:
        return await backend.get_issue(identifier)

    updated = await backend.update_issue(iss["id"], **fields)
    # What a close left open (CHT-1901, CHT-1884): kept when present,
    # dropped when null so an ordinary update's output is unchanged.
    for key in ("parent_prompt", "open_children"):
        if key in updated and updated[key] is None:
            updated = {k: v for k, v in updated.items() if k != key}
    return await _with_estimate_warning(
        backend, _without_empty_warnings(updated), iss.get("project_id"), estimate,
    )


async def _resolve_new_assignee(backend: Backend, iss: dict, value: str) -> str | None:
    """The id to assign ``iss`` to. The issue's current assignee, given by
    id, is passed through unresolved: re-sending the value a row already
    holds is not a new choice, and the API accepts it even for someone
    no longer eligible (``is_eligible_project_member``), so an agent that
    reads a ticket and writes its fields back is not refused (CHT-1839)."""
    current = iss.get("assignee_id")
    if current and value.strip() == current:
        return current
    team_id = await backend.team_for_project(iss.get("project_id"))
    return await backend.resolve_assignee(value, team_id, project_id=iss.get("project_id"))


_PATH_DESC = (
    "A file on the machine the MCP server runs on, up to the server's full limit. Only the "
    "stdio server (`chaotic mcp`) can read one, and only an image or a PDF (text too where "
    "CHAOTIC_MCP_ATTACH_TEXT=1 is set), not a hidden file, nor one in a hidden directory "
    "(bar .claude/worktrees/), nor its own config; with the hosted server send content_base64."
)
_BASE64_DESC = (
    "The file's bytes, base64-encoded. Give this or path, not both. The hosted server takes a "
    "request of at most 4 MiB, so about 3 MiB of file per call, all files of one call together."
)
_FILENAME_DESC = "The name to show for it. Defaults to the path's file name (with content_base64: 'attachment')."
_ATTACH_TYPES = (
    "PNG, JPEG, GIF, WebP, PDF or UTF-8 plain text, at most 10 MiB each by default; "
    "as content_base64 on the hosted server, about 3 MiB for all of them together"
)


class AttachmentInput(BaseModel):
    """One file for issue_comment's `attach`."""

    model_config = ConfigDict(extra="forbid")

    path: Annotated[str | None, Field(description=_PATH_DESC)] = None
    content_base64: Annotated[str | None, Field(description=_BASE64_DESC)] = None
    filename: Annotated[str | None, Field(description=_FILENAME_DESC)] = None


async def _file_bytes(
    backend: Backend, path: str | None, content_base64: str | None, filename: str | None,
) -> tuple[bytes, str | None]:
    """A file given as `path` or `content_base64` (exactly one), and the
    name to show for it."""
    if (path is None) == (content_base64 is None):
        raise ToolInputError("Give a file as path or as content_base64 (exactly one).")
    if path is not None:
        data, name = await backend.read_local_file(path)
        return data, filename or name
    return decode_base64(content_base64), filename


async def _remove_uploaded(backend: Backend, uploaded: list[dict]) -> tuple[list[str], list[dict]]:
    """Delete what a failed attach-and-comment uploaded; (removed ids,
    attachments left behind)."""
    removed, left = [], []
    for attachment in uploaded:
        try:
            await backend.delete_attachment(attachment["id"])
        except (BackendError, TransportError):
            left.append(attachment)
        else:
            removed.append(attachment["id"])
    return removed, left


def _with_note(e: Exception, prefix: str, note: str) -> Exception:
    """``e`` with ``prefix`` and ``note`` around its message, keeping the
    server's structured detail (its error_code above all)."""
    if isinstance(e, TransportError):
        return TransportError(f"{prefix}{e}" + (f" ({note})." if note else ""), e.error_code)
    message = backend_error_payload(e)["message"].rstrip(".")
    full = f"{prefix}{message}" + (f" ({note})." if note else ".")
    detail = {**e.detail, "message": full} if isinstance(e.detail, dict) else {"message": full}
    return BackendError(full, e.http_status, detail)


def _unanswered(e: Exception) -> bool:
    """A write that went out and got no answer: it may have been done.
    The stdio client says so with `write_outcome_unknown` (CHT-1957); a
    connection refused, or any answer from the server, means it was not."""
    if isinstance(e, TransportError):
        return e.error_code != "connect_error"
    return isinstance(e.detail, dict) and e.detail.get("error_code") == OUTCOME_UNKNOWN


async def issue_attach(
    backend: Backend,
    identifier: Annotated[str, Field(description="Issue identifier, e.g. CHT-123.")],
    path: Annotated[str | None, Field(description=_PATH_DESC)] = None,
    content_base64: Annotated[str | None, Field(description=_BASE64_DESC)] = None,
    filename: Annotated[str | None, Field(description=_FILENAME_DESC)] = None,
) -> dict:
    """Attach a file to an issue with no comment: a screenshot as
    evidence, say. The file is a PNG, JPEG, GIF, WebP, PDF or UTF-8
    plain text, at most 10 MiB by default; sent as content_base64 to the
    hosted server, whose requests are capped at 4 MiB, at most about
    3 MiB (a larger request is refused with HTTP 413 before the tool
    runs). Returns the attachment; its
    `markdown` is the line that shows it in a comment. To attach files
    with a comment, use issue_comment's `attach`. `warnings`, when
    there, says the project's attachment space is nearly full: tell a
    person."""
    iss = await backend.get_issue(identifier)
    data, name = await _file_bytes(backend, path, content_base64, filename)
    attachment = await backend.upload_attachment(iss["id"], data, name)
    warnings = lift_warnings([attachment])
    return {
        **attachment, "markdown": attachment_markdown(attachment), **({"warnings": warnings} if warnings else {}),
    }


ALREADY_ASSIGNED = (
    "The ticket was already assigned to them, so the assignment did not notify them. "
    "If they need to see this comment, @mention them."
)


async def issue_comment(
    backend: Backend,
    identifier: Annotated[str, Field(description="Issue identifier, e.g. CHT-123.")],
    content: Annotated[str, Field(description="Comment body (markdown).")],
    assign_to: Annotated[
        str | None,
        Field(description="Also assign the issue: 'me', a user/agent id, or a name/email.")
    ] = None,
    attach: Annotated[
        list[AttachmentInput] | None,
        Field(description=(
            f"Files to attach with the comment ({_ATTACH_TYPES}), each as "
            "{path} or {content_base64, filename}. They are uploaded first; "
            "the comment then ends with a line for each (images show inline)."
        )),
    ] = None,
) -> dict:
    """Add a comment to an issue, optionally assigning it in the same call.

    `url` is the issue's page, for telling a person where you replied.

    An @handle that reached nobody (unknown, or ambiguous: it names
    several principals) is reported back in `warnings`, an ambiguous one
    with the unique handles to use instead (absent otherwise).

    With `attach`, the comment carries `attachments`. If a file is
    refused, nothing is posted and the files already uploaded are
    removed again; the error says so.

    With `assign_to`, the issue is assigned just before the comment is
    posted: if the assignment is refused, nothing is posted (and any
    files are removed again), so the call can be retried without a
    duplicate comment.

    This is also how to ask a person to decide something. When it gives
    them the ticket, the web app shows them this comment at the top of
    it until they reply, with a button that answers and hands the ticket
    back. So make it stand alone: what you need, what you recommend, and
    what happens if they agree. Keep the background in the description.
    A ticket that was theirs already shows no question and notifies
    nobody: `warnings` says so, and an @mention reaches them.
    """
    iss = await backend.get_issue(identifier)
    # Resolve the assignee before posting, so a name that resolves to
    # nobody fails the whole call instead of leaving the comment behind
    # (CHT-1839).
    assignee_id = None
    if assign_to:
        assignee_id = await _resolve_new_assignee(backend, iss, assign_to)
    # Every file is read before any is sent: a bad path or bad base64
    # leaves nothing behind.
    files = []
    for item in attach or []:
        # A direct call (a test, an in-process caller) may pass plain dicts.
        if not isinstance(item, AttachmentInput):
            try:
                item = AttachmentInput.model_validate(item)
            except ValueError as e:
                raise ToolInputError(f"attach: each file is {{path}} or {{content_base64, filename}} ({e}).") from e
        files.append(await _file_bytes(backend, item.path, item.content_base64, item.filename))
    uploaded: list[dict] = []
    for data, name in files:
        try:
            uploaded.append(await backend.upload_attachment(iss["id"], data, name))
        except (BackendError, TransportError) as e:
            removed, left = await _remove_uploaded(backend, uploaded)
            note = removal_note(removed, left)
            if _unanswered(e):
                note = "; ".join(filter(None, [note, f"{name or 'that file'} itself may have been stored: see issue_view"]))
            raise _with_note(e, f"Could not attach {name or 'a file'}, so the comment was not posted: ", note) from e
        except BaseException:
            # Cancelled (the client gave up on the call), or anything else,
            # between uploads: the comment is not posted, so its files go
            # too, shielded so the cancellation does not stop the undo.
            with anyio.CancelScope(shield=True):
                await _remove_uploaded(backend, uploaded)
            raise
    # Assign just before posting (CHT-1858): a refused assignment leaves
    # no comment behind for a retry to post twice (its files are removed
    # again), and a retry after a failed post re-sends the assignee it was
    # asked for. The new assignee is notified a moment before the comment
    # exists.
    assigned = ""
    if assign_to:
        try:
            await backend.update_issue(iss["id"], assignee_id=assignee_id)
        except (BackendError, TransportError) as e:
            removed, left = await _remove_uploaded(backend, uploaded)
            note = "; ".join(filter(None, ["the comment was not posted", removal_note(removed, left)]))
            if _unanswered(e):
                raise _with_note(e, "The assignment may or may not have been made: ", note) from e
            raise _with_note(e, "The issue was not assigned: ", note) from e
        except BaseException:
            # Cancelled mid-request: the comment is not posted, so its files
            # go too, shielded like the upload loop (PR #637 re-review, N3).
            with anyio.CancelScope(shield=True):
                await _remove_uploaded(backend, uploaded)
            raise
        assigned = "the issue was assigned as asked; a retry re-sends that assignee"
    body = with_attachment_lines(content, uploaded)
    try:
        comment = await backend.create_comment(iss["id"], body)
    except (BackendError, TransportError) as e:
        if not uploaded:
            if not assigned:
                raise
            if _unanswered(e):
                raise _with_note(e, "The comment may or may not have been posted: ", assigned) from e
            raise _with_note(e, "The comment was not posted: ", assigned) from e
        if _unanswered(e):
            # The comment may be there, linking to them: keep them.
            kept = ", ".join(f"{a.get('filename')} ({a.get('id')})" for a in uploaded)
            note = "; ".join(filter(None, [f"its files are attached: {kept}", assigned]))
            raise _with_note(e, "The comment may or may not have been posted: ", note) from e
        # The server answered: the comment is not there.
        removed, left = await _remove_uploaded(backend, uploaded)
        note = "; ".join(filter(None, [removal_note(removed, left), assigned]))
        raise _with_note(e, "The comment was not posted: ", note) from e
    comment = _without_empty_warnings(comment)
    if uploaded:
        nearly_full = lift_warnings(uploaded)
        comment = {**comment, "attachments": uploaded}
        if nearly_full:
            comment["warnings"] = [*(comment.get("warnings") or []), *nearly_full]
    if iss.get("url"):
        comment = {**comment, "url": iss["url"]}
    # Assigning it to whoever holds it changes nothing, so nobody is told
    # (CHT-2146). Not worth saying about yourself.
    if assign_to and iss.get("assignee_id") == assignee_id != comment.get("author_id"):
        comment = {**comment, "warnings": [*(comment.get("warnings") or []), ALREADY_ASSIGNED]}
    return comment


async def issue_start(
    backend: Backend,
    identifier: Annotated[str, Field(description="Issue identifier, e.g. CHT-123.")],
    attest: Annotated[
        dict[str, str] | None,
        Field(description=(
            "Ritual attestation notes to record BEFORE claiming, as a map of "
            'ritual name -> note, e.g. {"claim-gate": "branch cut"}. Required '
            "when the ticket has pending claim rituals -- without them the "
            "claim is blocked (CHT-1326). Use ritual_pending to see which "
            "rituals apply and what each one asks. Each note renders as "
            "Markdown: when a prompt asks several things, answer each on its "
            "own line or bullet, not in one paragraph."
        )),
    ] = None,
    lease_seconds: Annotated[
        int | None,
        Field(description="Claim lease duration in seconds. Defaults to the "
                          "server-configured lease (CHT-1246).", ge=1)
    ] = None,
) -> dict:
    """Claim an issue: assign it to yourself and move it to in_progress.

    Refused while the issue has one of its project's `never_ready_labels`
    (see project_list). Leave the label to whoever decides: don't take it
    off yourself to get past this. Also refused, where the project's
    `ready_statuses` is `todo`, while the issue is still in the backlog:
    nobody has chosen it. Moving it to todo chooses it, so do that only
    for a ticket you were asked to work on.

    Equivalent to `chaotic issue start` (itself an alias for `issue
    claim`). Re-claiming a ticket you already hold extends the lease.

    `quota`, when present, says how fast your owner wants work here to go,
    in their words, and how their weekly AI quota stands. It never blocks:
    carry on with this ticket and let it decide what you start after it.
    The wish comes before the quota's numbers. Nothing measures whether it
    is kept, so don't report that it is.
    """
    iss = await backend.get_issue(identifier)

    if attest:
        await _apply_ticket_attestations(backend, iss, identifier, attest)

    fields = {"assignee_id": await backend.me_id(), "status": "in_progress"}
    if lease_seconds is not None:
        fields["lease_seconds"] = int(lease_seconds)
    started = await backend.update_issue(iss["id"], **fields)
    return {**started, **await _quota(backend, iss.get("project_id"))}


async def _quota(backend: Backend, project_id: str | None) -> dict:
    """The ``quota`` key issue_start and issue_ready add (CHT-2371,
    CHT-2372). Nothing when nobody has said a pace or a reading, or it
    cannot be had: it only informs, so it must not fail the call it rides
    on."""
    try:
        line = quota_line(await backend.get_quota(project_id), ASK_AGENT)
    except (BackendError, TransportError):  # an older server, or a lost answer
        return {}
    except Exception:  # noqa: BLE001 - the ticket is already claimed, or the list already made
        logging.getLogger(__name__).exception("The weekly quota could not be read")
        return {}
    return {"quota": line} if line else {}


async def issue_ready(
    backend: Backend,
    mine: Annotated[
        bool,
        Field(description="Restrict to issues already assigned to you instead of unassigned ones.")
    ] = False,
    include_assigned: Annotated[
        bool,
        Field(description="Widen beyond unassigned-only to include already-assigned (but not-started) issues.")
    ] = False,
    lapsed: Annotated[
        bool,
        Field(description="Only issues still assigned to someone whose claim ran out. issue_start takes one over.")
    ] = False,
    project: Annotated[
        str | None,
        Field(description="Project id, key, or name to scope to. Defaults to the current project.")
    ] = None,
    all_projects: Annotated[
        bool,
        Field(description="Query across every project in the team instead of just the current/given one.")
    ] = False,
    team: Annotated[str | None, Field(description=TEAM_FIELD_DESC)] = None,
    limit: Annotated[int, Field(description="Maximum number of issues to return.", ge=1, le=500)] = 20,
    detail: Annotated[bool, Field(description=DETAIL_ISSUE_DESC)] = False,
) -> dict:
    """List issues that are open, unblocked, and unclaimed -- what you can start right now.

    Open + not-started only: backlog and todo, or just todo in a project
    whose `ready_statuses` is `todo` (see project_list). There the backlog
    is a memory, not a queue: with nothing chosen the list is empty and
    `message` says so with `backlog_count`. Report that rather than
    picking from the backlog yourself: issue_start refuses a backlog
    ticket there until someone moves it to todo. Excludes anything already
    in_progress/in_review/done/canceled, issues with an unresolved
    blocking relation, and issues with one of their project's
    `never_ready_labels`, which issue_start refuses too: leave those to
    whoever takes the label off. Priority-sorted (urgent first), then
    oldest first. Unassigned by default -- `mine` restricts to your own
    assigned-but-not-started work, `include_assigned` widens to every
    not-started issue regardless of assignee. An assigned issue there may
    be assigned on purpose; `lapsed` lists only those whose holder claimed
    them and let the claim run out, with nothing decided since. The holder
    may come back, so prefer unassigned work, and read the issue's
    comments before you take one over.

    Prefer this over issue_list when the question is "what should I pick
    up"; issue_list can filter by status and assignee but cannot express
    "has no unresolved blocker".

    Scope is never widened silently: with no `project` and no current
    project this refuses and says so, rather than answering with the
    whole team's work. Pass `all_projects=true` to ask for that.

    `quota`, when present, says how fast your owner wants work here to go,
    in their words, and how their weekly AI quota stands: weigh it before
    you pick up more, the wish before the numbers. When it asks for a
    fresh reading, see quota_report; to pass on a new wish, pace_set.
    """
    if mine + include_assigned + lapsed > 1:
        raise ToolInputError("Pass only one of `mine`, `include_assigned` and `lapsed`.")

    if all_projects and not project:
        project_id = None
        team_id = await backend.resolve_team(team)
    else:
        # resolve_project, not optional_project (CHT-1355): a missing
        # current project must be an error the caller sees, not a query
        # that quietly becomes team-wide -- this is the tool an agent uses
        # to choose its own next work, so a wrong scope means work started
        # in a project it was never pointed at.
        project_id, team_id = await backend.resolve_project(project, team)

    issues = await backend.list_ready_issues(
        project_id=project_id,
        team_id=None if project_id else team_id,
        mine=mine,
        include_assigned=include_assigned,
        lapsed=lapsed,
        limit=limit + 1,
    )
    if lapsed and any(not i.get("assignee_id") for i in issues):
        # An older server ignores it and lists unassigned work instead.
        raise ToolInputError("This server is too old for `lapsed`.")
    result = listing("issues", issues, limit, COMPACT_ISSUE_FIELDS, detail)
    if not issues and not lapsed:
        result.update(await _nothing_ready(
            backend, project_id, team_id, mine=mine, include_assigned=include_assigned,
        ))
    result.update(await _quota(backend, project_id))
    return result


async def _nothing_ready(
    backend: Backend, project_id: str | None, team_id: str, *, mine: bool, include_assigned: bool,
) -> dict:
    """What an empty issue_ready adds where only todo counts as ready
    (CHT-2357): ``message`` and ``backlog_count``. Empty elsewhere, and
    when a lookup fails: the empty list is still the right answer."""
    try:
        ids = None
        if project_id:
            projects = [await backend.get_project(project_id)]
        else:
            projects = await backend.list_projects(team_id, 1000)
        everywhere = projects
        projects = [p for p in projects if todo_only(p)]
        if not projects:
            said = labels_message(everywhere)
            return {"message": said} if said else {}
        if not project_id:
            ids = [p["id"] for p in projects]
        totals = {"todo": 0, "backlog": 0}
        for status in totals:
            for where in count_wheres(status, mine=mine, project_ids=ids):
                answer = await backend.query_issues(
                    project_id=project_id, team_id=None if project_id else team_id,
                    where=where, filter_json=None, order=None, limit=1,
                )
                totals[status] += answer["total"]
    except (BackendError, TransportError):
        return {}
    return {
        "message": nothing_ready_message(
            totals["todo"], totals["backlog"], mine=mine,
            include_assigned=include_assigned, team_wide=not project_id,
            labels=any(map(keeps_labels_out, projects)),
        ),
        "backlog_count": totals["backlog"],
    }


async def issue_revisions(
    backend: Backend,
    identifier: Annotated[str, Field(description="Issue identifier, e.g. CHT-123.")],
    limit: Annotated[int, Field(description="Maximum number of revisions to return.", ge=1, le=500)] = 20,
) -> dict:
    """List an issue's description revisions, newest first (CHT-1335).

    Every description edit snapshots the PREVIOUS text, so this is how you
    see what an issue used to say before overwriting it, and how to recover
    a description you clobbered. Rows are light (version, author,
    created_at); issue_revision fetches one snapshot's full text.
    """
    iss = await backend.get_issue(identifier)
    rows = await backend.list_issue_description_revisions(iss["id"], limit=limit + 1)
    return listing("revisions", rows, limit, (), True)


async def issue_revision(
    backend: Backend,
    identifier: Annotated[str, Field(description="Issue identifier, e.g. CHT-123.")],
    version: Annotated[int, Field(description="Revision version number, from issue_revisions.", ge=1)],
) -> dict:
    """Fetch one description-revision snapshot of an issue: the full text at that version."""
    iss = await backend.get_issue(identifier)
    return await backend.get_issue_description_revision(iss["id"], version)


async def issue_relations(
    backend: Backend,
    identifier: Annotated[str, Field(description="Issue identifier, e.g. CHT-123.")],
) -> dict:
    """Show an issue's relations: what it blocks, what blocks it, duplicates, and related work.

    Each relation carries a `direction` ("outgoing"/"incoming") and its
    own `id` -- pass that id to issue_unblock to remove it. Incoming
    `blocks` edges are reported as `blocked_by`, so the relation_type
    always reads from the perspective of the issue you asked about.

    Worth calling before issue_start: issue_view does not report
    blockers, so an issue can look startable there while being blocked.
    """
    iss = await backend.get_issue(identifier)
    return {"relations": list(await backend.list_relations(iss["id"]) or [])}


async def issue_block(
    backend: Backend,
    identifier: Annotated[str, Field(description="The blocking issue's identifier, e.g. CHT-123.")],
    blocked: Annotated[
        str,
        Field(description="The identifier of the issue on the other end of the relation, e.g. CHT-456.")
    ],
    relation_type: Annotated[
        RELATION_TYPES,
        Field(description="Relation to create. 'blocks': `identifier` blocks `blocked`. "
                          "'duplicates': `identifier` is a duplicate of `blocked`. "
                          "'relates_to': a plain association, no direction implied.")
    ] = "blocks",
) -> dict:
    """Relate two issues: by default, `identifier` blocks `blocked`.

    Direction matters for `blocks` -- the issue named first is the one
    holding the other up, and it's the second one that stops showing up
    in issue_ready.

    For closing a duplicate there is no single MCP tool: the CLI's
    `chaotic issue duplicate DUP ORIGINAL` does it in one step. Over MCP,
    relate with relation_type='duplicates', then issue_comment, then
    issue_update status='canceled'.

    Re-relating a pair with the same relation_type is a no-op that
    returns the existing relation. A plain relates_to on the pair (such
    as the auto-link made when one issue's text names the other) is
    upgraded to the 'blocks' or 'duplicates' you ask for, and one the
    other way round is removed (CHT-2015). A 'relates_to' on a pair
    already related either way returns that relation, seen from
    `identifier` (e.g. 'blocked_by'). A 'blocks'
    pair asked to become 'duplicates' (or the reverse) is refused with a
    conflict naming the existing relation: issue_unblock it first.
    """
    iss = await backend.get_issue(identifier)
    other = await backend.get_issue(blocked)
    return await backend.create_relation(iss["id"], other["id"], relation_type)


async def issue_unblock(
    backend: Backend,
    identifier: Annotated[str, Field(description="Issue identifier the relation hangs off, e.g. CHT-123.")],
    related: Annotated[
        str | None,
        Field(description="Identifier of the issue on the other end, e.g. CHT-456. "
                          "Resolved to a relation automatically. Use relation_id instead "
                          "if more than one relation connects the two.")
    ] = None,
    relation_id: Annotated[
        str | None,
        Field(description="Exact relation id from issue_relations. Takes precedence over `related`.")
    ] = None,
) -> dict:
    """Remove a relation between two issues.

    Name the other issue with `related` and the relation is looked up
    for you; pass `relation_id` from issue_relations when the two issues
    are connected by more than one relation.

    Removes only the relation -- neither issue is touched.
    """
    if not related and not relation_id:
        raise ToolInputError("Pass either `related` (the other issue) or `relation_id`.")

    iss = await backend.get_issue(identifier)

    if not relation_id:
        other = await backend.get_issue(related)
        matches = [
            r for r in (await backend.list_relations(iss["id"]) or [])
            if r.get("related_issue_id") == other["id"]
        ]
        if not matches:
            raise ToolInputError(f"No relation between {identifier} and {related}.")
        if len(matches) > 1:
            listed = ", ".join(f"{r['relation_type']} (id={r['id']})" for r in matches)
            raise ToolInputError(
                f"{identifier} and {related} are connected by {len(matches)} relations: "
                f"{listed}. Pass `relation_id` to say which one to remove."
            )
        relation_id = matches[0]["id"]

    await backend.delete_relation(iss["id"], relation_id)
    return {
        "deleted": True,
        "id": relation_id,
        "issue_id": iss["id"],
        "identifier": identifier,
    }


async def issue_move(
    backend: Backend,
    identifier: Annotated[str, Field(description="Issue identifier to move, e.g. CHT-123.")],
    project: Annotated[
        str, Field(description="Target project: id, key, or name, in the issue's own team.")
    ],
    with_children: Annotated[
        bool, Field(description="Move every descendant too. Required when the issue has sub-issues.")
    ] = False,
    dry_run: Annotated[
        bool, Field(description="Report what would happen and change nothing.")
    ] = False,
) -> dict:
    """Move an issue (and, with `with_children`, all its descendants) to another project in the same team.

    Each moved issue gets the next number in the target project. Its old
    identifier keeps working everywhere: viewing, updating, commenting
    or linking it reaches the moved issue. Comments, history, relations,
    labels, attachments and documents come along.

    The result maps old to new identifiers (`moved`, root first) and
    lists everything the target forced: `detached_parent` (the root's
    parent, when it stayed behind), `removed_from_sprint` (the old
    project's sprint), `canceled_intents` (open claim/close intents,
    whose rituals belonged to the old project) and `warnings` (e.g. an
    estimate off the target's scale). Run with `dry_run` first to see it.
    """
    iss = await backend.get_issue(identifier)
    team_id = await backend.team_for_project(iss["project_id"])
    project_id, _ = await backend.resolve_project(project, team_id)
    return await backend.move_issue(
        iss["id"], project_id, with_children=with_children, dry_run=dry_run,
    )


async def label_list(
    backend: Backend,
    team: Annotated[str | None, Field(description=TEAM_FIELD_DESC)] = None,
) -> dict:
    """List the team's labels: id, name, and color.

    The lookup that makes issue_list's `label` filter usable -- without
    it a caller has to already know the taxonomy to filter by it, or
    guess. Also the source of the names issue_label accepts.
    """
    team_id = await backend.resolve_member_team(team)
    return {"labels": list(await backend.list_labels(team_id, 1000) or [])}


async def issue_label(
    backend: Backend,
    identifier: Annotated[str, Field(description="Issue identifier, e.g. CHT-123.")],
    add: Annotated[
        list[str] | None,
        Field(description="Label names (or ids) to add. Names are matched case-insensitively.")
    ] = None,
    remove: Annotated[
        list[str] | None,
        Field(description="Label names (or ids) to remove. Names are matched case-insensitively.")
    ] = None,
) -> dict:
    """Add and/or remove labels on an issue.

    Additive and subtractive rather than replacing the whole set, so
    labelling an issue never silently drops someone else's label. Labels
    must already exist -- this does not create them, and no MCP tool
    does: create one with the CLI, `chaotic label create NAME`. Use
    label_list to see them. A project-scoped key may use label names too:
    they resolve among the labels of its project's team (CHT-1352).

    Adding a label the issue already has, or removing one it doesn't
    have, is a no-op rather than an error, so the same call is safe to
    repeat.
    """
    if not add and not remove:
        raise ToolInputError("Pass `add` and/or `remove` with at least one label.")

    iss = await backend.get_issue(identifier)
    team_id = await backend.team_for_project(iss.get("project_id"))

    existing = {l["id"] for l in (iss.get("labels") or []) if isinstance(l, dict)}

    # Resolve every value before writing any (CHT-1352 loop): a call that
    # names one unknown label is refused whole, rather than applying the
    # labels before it and reporting only the error.
    cache: dict = {}
    to_add = [(value.strip(), await _resolve_label_id(backend, team_id, value.strip(), cache)) for value in add or []]
    to_remove = [(value.strip(), await _resolve_label_id(backend, team_id, value.strip(), cache)) for value in remove or []]

    added, removed = [], []
    for value, label_id in to_add:
        if label_id not in existing:
            await backend.add_label(iss["id"], label_id)
            existing.add(label_id)
            added.append(value)
    for value, label_id in to_remove:
        if label_id in existing:
            await backend.remove_label(iss["id"], label_id)
            existing.discard(label_id)
            removed.append(value)

    result = dict(await backend.get_issue(identifier))
    result["labels_added"] = added
    result["labels_removed"] = removed
    return result
