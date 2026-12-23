"""``RestBackend`` -- the stdio MCP server's ``Backend`` (CHT-1374).

Implements ``chaotic_mcp_tools.Backend`` over ``cli.client.Client``: every
data method is one REST call, every scope method is the CLI's own
resolver (``cli.main.resolve_project_id`` and friends) or profile getter
(``get_current_team``/``get_current_project``). Auth/context therefore
comes from the exact same CHAOTIC_PROFILE / CHAOTIC_HOME / config.json
resolution the CLI itself uses; whatever ``chaotic status`` reports is
what the MCP server sees, except that with no current team it uses the
key's only accessible team (CHT-1687).

Two mechanics worth knowing:

* **Late binding to ``cli.main``.** Like every ``cli.commands.*`` module,
  this one reaches the client and the resolvers through
  ``sys.modules['cli.main']`` at call time, not at import time --
  ``cli.main`` is only fully initialised once the CLI has started, and
  the test suite patches attributes on that module object.
* **Sync client, async protocol.** ``Client`` is synchronous httpx and
  every CLI command depends on it staying that way; the tool bodies are
  coroutines (mcp 2.x runs ``async def`` handlers on the event loop and
  ``def`` ones on worker threads -- one kind, everywhere). ``_call``
  bridges the two with ``anyio.to_thread.run_sync`` so a slow request
  never blocks the server's event loop, and translates the client's
  failure modes into the shared exception types the tool boundary
  understands: ``APIError`` -> ``BackendError`` (structured detail and
  status preserved), ``click.ClickException`` from a resolver ->
  ``ToolInputError``, httpx transport failures -> ``TransportError`` with
  the same actionable sentences the CLI's ``handle_error`` prints.
"""
from __future__ import annotations

import functools
import os
import sys
from pathlib import Path

import anyio
import click
import httpx

from chaotic_mcp_tools import BackendError, Capabilities, ToolInputError, TransportError, lookup
from chaotic_mcp_tools.attachments import binary_type, read_local_file

from .client import APIError


def _main():
    """Late-bind to cli.main (mirrors every other commands/*.py module)."""
    return sys.modules['cli.main']


# The env var that lets the stdio server's `path` read a file that is
# not an image or a PDF (CHT-1996).
ATTACH_TEXT_ENV = "CHAOTIC_MCP_ATTACH_TEXT"

# Hidden directories a `path` may go through: agents' git worktrees,
# which Claude Code keeps in `<repo>/.claude/worktrees/` and which may be
# the working directory itself. Only these two components are let
# through; the rest of the path is checked like any other.
_ALLOWED_HIDDEN = (".claude", "worktrees")


def _hidden(candidate: Path) -> bool:
    """Whether `candidate` is a hidden file or lies inside a hidden
    directory, other than through _ALLOWED_HIDDEN."""
    if candidate.name.startswith("."):
        return True
    parts = list(candidate.parent.parts)
    width = len(_ALLOWED_HIDDEN)
    for i in range(len(parts) - width, -1, -1):
        if tuple(parts[i:i + width]) == _ALLOWED_HIDDEN and i + width < len(parts):
            del parts[i:i + width]
    return any(part.startswith(".") and part not in (".", "..") for part in parts)


def _chaotic_config(candidate: Path) -> bool:
    """Whether `candidate` is this CLI's own home or config, whatever they
    are named (CHAOTIC_HOME need not start with a dot)."""
    from .config import GLOBAL_CONFIG_DIR, get_chaotic_home

    for own in (get_chaotic_home(), GLOBAL_CONFIG_DIR):
        try:
            own = own.expanduser().resolve()
        except (OSError, RuntimeError):
            continue
        if candidate == own or candidate.is_relative_to(own):
            return True
    return False


def refused_local_path(path: str) -> str | None:
    """Why the stdio server will not read `path` for an attachment, or
    None when it may (RestBackend.read_local_file says why it asks)."""
    expanded = Path(path).expanduser().absolute()
    try:
        resolved = expanded.resolve()
    except (OSError, RuntimeError):
        resolved = expanded
    if any(_hidden(candidate) for candidate in (expanded, resolved)):
        return "it is, or is inside, a hidden file or directory, where credentials live"
    if _chaotic_config(resolved) or _chaotic_config(expanded):
        return "it is this CLI's own configuration, which holds its API key"
    return None


# The HTTP /mcp's words for a project-scoped key without a team. Such a
# key cannot authenticate today (it is always issued in its project's
# team), so this is a safeguard against "No team selected" advice that
# could not help it.
PROJECT_SCOPED_TEAM_WIDE = (
    "This API key is scoped to a single project, not a team -- "
    "team-wide reads (activity_recent without `project`, "
    "all_projects=true) aren't available for it. Pass `project` "
    "instead, or use a team-scoped or human API key."
)

# The HTTP /mcp's words for a project-scoped key whose project was deleted
# (the CLI says the same, CHT-1950).
from .config import PROJECT_SCOPE_GONE  # noqa: E402,F401



def _as_configured() -> bool:
    """Whether the default-team and project-scope lookups go with the
    configured key itself. Yes, except when a proxy supplies the registrar
    key (CHT-1906): no key is configured then (or one that header mode
    does not use), and the session identity, an agent in the registrar's
    team, answers them."""
    from . import session_identity

    return session_identity.proxied_ref() is None


def _without_body(detail):
    """A 422's locations without the leading "body", which says where in an
    HTTP request a field was; the HTTP /mcp has none (CHT-2486)."""
    if not isinstance(detail, list):
        return detail
    return [
        {**row, "loc": row["loc"][1:]} if isinstance(row, dict) and list(row.get("loc") or [])[:1] == ["body"] else row
        for row in detail
    ]


class RestBackend:
    capabilities = Capabilities(team_param=False)

    # -- plumbing ---------------------------------------------------------

    @staticmethod
    def _client():
        return _main().client

    @staticmethod
    def _require_auth() -> None:
        m = _main()
        if not m.has_credential():
            raise ToolInputError(
                "Not authenticated. Run 'chaotic auth login' or 'chaotic auth set-key' "
                "first, or 'chaotic quickstart' to get set up."
            )

    async def _require_team(self) -> str:
        """The configured current team, else the key's only accessible
        team (CHT-1687), the default the HTTP /mcp applies. A setup made
        of env vars alone (CHAOTIC_API_URL + CHAOTIC_API_KEY) or `auth
        set-key` has no current team, and a team-scoped agent key is
        unambiguous. The teams are listed with the configured key itself:
        with session identity on, that is the registrar, and a person
        registrar needs the team before its session key can exist (an
        agent registrar's session identity is in its own team). The
        answer is kept for this process only (config.set_process_team),
        so the CLI resolvers and session identity see it too."""
        self._require_auth()
        # Through _call: CHAOTIC_TEAM, which overrides the configured
        # team, is looked up on first read (CHT-1950).
        team_id = await self._call(_main().get_current_team)
        if team_id:
            return team_id
        from . import config
        # One lookup per (server, key) shared with session identity, which
        # may already have listed them for a person registrar (CHT-1691).
        # Keyed like the process team (config._process_team_slot).
        teams = await self._call(
            config.accessible_teams, config.get_api_url(), config.lookup_credential() or "",
            functools.partial(self._client().get_teams, as_configured=_as_configured()),
        ) or []
        if len(teams) == 1:
            config.set_process_team(teams[0]["id"])
            return teams[0]["id"]
        if not teams:
            # A failed scope lookup leaves the general message (CHT-1690
            # review L1): the safeguard must not turn it into an outage.
            if await self._key_project_or_none():
                raise ToolInputError(PROJECT_SCOPED_TEAM_WIDE)
            raise ToolInputError(
                "No team selected. Run 'chaotic team list' to see available teams, "
                "or 'chaotic quickstart' if you don't have one yet."
            )
        if config.env_project():
            # The team of the project CHAOTIC_PROJECT names, as the CLI
            # chooses it (CHT-2214).
            return await self._call(_main().default_team)
        options = ", ".join(f"{t.get('name')} ({t.get('key')})" for t in teams)
        raise ToolInputError(
            f"No team selected, and this key has access to several teams ({options}). "
            "Run 'chaotic team use <key>' in the directory the MCP server starts in."
        )

    async def _current_project(self) -> str | None:
        """The current project: what CHAOTIC_PROJECT names, which is
        looked up on first read (CHT-1950), else the configured one."""
        return await self._call(_main().get_current_project)

    async def _key_project(self) -> dict | None:
        """The project the configured key is confined to when it is a
        project-scoped agent key (/auth/me: an agent with a project),
        else None (CHT-1690). Asked when no project was passed or
        configured, and on the first team-wide call (CHT-1786), then kept
        for the process; a failed lookup is not kept. The lookup and its memo are the CLI's
        (cli.main.key_project), so both say the same of a deleted
        project."""
        return await self._call(_main().key_project)

    async def _key_project_or_none(self) -> dict | None:
        """_key_project for callers that have a pre-CHT-1690 answer to
        fall back on: a failed lookup (5xx, network) counts as "not
        project-scoped" for this call and is asked again next time. A
        deleted project still says so."""
        try:
            return await self._key_project()
        except (BackendError, TransportError):
            return None

    async def _call(self, fn, *args, **kwargs):
        """Run a blocking client/resolver call off the event loop and
        translate its failures."""
        self._require_auth()
        try:
            return await anyio.to_thread.run_sync(functools.partial(fn, *args, **kwargs))
        except APIError as e:
            raise BackendError(str(e), e.status_code, _without_body(getattr(e, "detail", None))) from e
        except click.ClickException as e:
            # A ClickException with its own code keeps it (CHT-1986).
            raise ToolInputError(e.format_message(), getattr(e, "error_code", None)) from e
        except httpx.ConnectError as e:
            raise TransportError(
                f"Could not connect to server at {_main().get_api_url()}. Is the server running?",
                "connect_error",
            ) from e
        except httpx.TimeoutException as e:
            raise TransportError(
                "Request timed out. The server may be overloaded or unreachable.", "timeout",
            ) from e
        except httpx.HTTPError as e:
            raise TransportError(f"Network error: {e}", "network_error") from e

    # -- scope / context ----------------------------------------------------

    async def resolve_team(self, team: str | None) -> str:
        # `team` is the HTTP-only disambiguator (registry.bind drops it
        # here); the profile's team, or the key's only one, is the scope.
        # A team-wide read is refused for a project-scoped key, in the
        # HTTP /mcp's words, rather than by the server's 403 (CHT-1786).
        # The team is resolved first, as before; the order only decides
        # which error a misconfigured CHAOTIC_TEAM gives such a key. The lookup is the cached one
        # resolve_project uses; a failed one leaves the call to the
        # server, as before.
        team_id = await self._require_team()
        try:
            scoped = await self._key_project_or_none()
        except ToolInputError as e:
            # A deleted scoped project: team-wide tools still run, as
            # team-wide CLI commands do (CHT-1986).
            if e.error_code != "scoped_project_gone":
                raise
            scoped = None
        if scoped:
            raise ToolInputError(PROJECT_SCOPED_TEAM_WIDE)
        return team_id

    async def resolve_member_team(self, team: str | None) -> str:
        # The profile has one team, a project-scoped key's included; the
        # server confines what such a key reads there (CHT-1780).
        return await self._require_team()

    async def resolve_named_team(self, team: str) -> str:
        # The profile's team needs no lookup (and covers a key that cannot
        # list teams); any other is matched among the teams the key sees.
        current = await self._require_team()
        if team == current:
            return current
        teams = await self._call(functools.partial(self._client().get_teams, as_configured=_as_configured())) or []
        wanted = team.strip().lower()
        for row in teams:
            if row.get("id") == team or wanted in {(row.get("key") or "").lower(), (row.get("name") or "").lower()}:
                return row["id"]
        raise ToolInputError(f"Team '{team}' not found among the teams this key can see.")

    async def resolve_project(self, project: str | None, team: str | None) -> tuple[str, str]:
        team_id = await self._require_team()
        if project:
            return await self._named_project(project), team_id
        project_id = await self._current_project()
        if project_id:
            return project_id, team_id
        # Nothing passed or configured: a project-scoped key's own
        # project, the default the HTTP /mcp applies (CHT-1690).
        key_project = await self._key_project()
        if key_project:
            return key_project["id"], key_project["team_id"]
        # Else the team's only project, or the choice, as the HTTP /mcp
        # has it (CHT-2486).
        projects = await self._call(self._client().get_projects, team_id, limit=1000) or []
        try:
            return lookup.default_project(projects)["id"], team_id
        except lookup.LookupFailed as e:
            raise ToolInputError(str(e)) from e

    async def _named_project(self, project: str) -> str:
        """``project``'s id. A key confined to one project is told so."""
        try:
            return await self._call(_main().resolve_project_id, project)
        except ToolInputError as e:
            if e.error_code != "scoped_project_gone" and (own := await self._key_project_or_none()):
                raise ToolInputError(lookup.outside_the_key(own, project)) from e
            raise

    async def optional_project(self, project: str | None, team: str | None) -> tuple[str | None, str]:
        team_id = await self._require_team()
        if project:
            return await self._named_project(project), team_id
        project_id = await self._current_project()
        if project_id:
            return project_id, team_id
        # As in resolve_project: a project-scoped key is never team-wide.
        # Unlike there, a failed lookup keeps the old answer, the team
        # (CHT-1690 review L1): this call used to make no request at all.
        key_project = await self._key_project_or_none()
        if key_project:
            return key_project["id"], key_project["team_id"]
        return None, team_id

    async def team_for_project(self, project_id: str | None) -> str:
        # The profile's (or the key's only, CHT-1687) team owns the current
        # project. Any other project -- a `project` argument, a parent's --
        # can be in another team the key sees, and names are looked up
        # there (CHT-1951, as the CLI does for labels since CHT-1709).
        if not project_id or project_id == _main().get_current_project():
            return await self._require_team()
        return (await self._call(self._client().get_project, project_id))["team_id"]

    async def resolve_assignee(
        self, value: str, team_id: str, project_id: str | None = None, purpose: str = "assign",
    ) -> str:
        # Among the members and agents of `team_id`, the team the caller
        # resolved (team_for_project / resolve_team, which apply the
        # CHT-1687 only-team fallback), not the profile's current team.
        return await self._call(_main().resolve_assignee_id, value, team_id or await self._require_team())

    async def resolve_sprint(self, value: str, project_id: str) -> str:
        return await self._call(_main().resolve_sprint_id, value, project_id)

    async def resolve_document(self, value: str) -> str:
        team_id = await self._require_team()
        return await self._call(_main().resolve_document_id, value, team_id)

    async def me_id(self) -> str:
        return (await self._call(self._client().get_me))["id"]

    # -- issues --------------------------------------------------------------

    async def get_issue(self, identifier: str) -> dict:
        return await self._call(self._client().get_issue_by_identifier, identifier)

    async def list_issues(
        self, *, project_id, team_id, statuses, priorities, assignee_id, label, search,
        sprint_id, parent_id, limit, sort_by, order, skip=None,
    ) -> list:
        kwargs = dict(
            project_id=project_id,
            team_id=team_id,
            status=",".join(statuses) if statuses else None,
            priority=",".join(priorities) if priorities else None,
            assignee_id=assignee_id,
            label=label,
            search=search,
            sprint_id=sprint_id,
            parent_id=parent_id,
            limit=limit,
            sort_by=sort_by,
            order=order,
        )
        if skip is not None:
            kwargs["skip"] = skip
        return await self._call(self._client().get_issues, **kwargs)

    async def query_issues(
        self, *, project_id, team_id, where, filter_json, order, limit, skip=0,
    ) -> dict:
        return await self._call(
            self._client().query_issues,
            project_id=project_id, team_id=team_id, where=where,
            filter_json=filter_json, order=order, skip=skip, limit=limit,
        )

    async def list_ready_issues(self, *, project_id, team_id, mine, include_assigned, lapsed, limit) -> list:
        return await self._call(
            self._client().get_ready_issues,
            project_id=project_id, team_id=team_id, mine=mine,
            include_assigned=include_assigned, lapsed=lapsed, limit=limit,
        )

    async def create_issue(
        self, project_id, *, title, description, status, priority, issue_type, estimate, parent_id,
        assignee_id=None, owner_id=None,
    ) -> dict:
        data = {
            "description": description,
            "status": status,
            "priority": priority,
            "issue_type": issue_type,
        }
        if estimate is not None:
            data["estimate"] = estimate
        if parent_id:
            data["parent_id"] = parent_id
        if assignee_id:
            data["assignee_id"] = assignee_id
        if owner_id:
            data["owner_id"] = owner_id
        return await self._call(self._client().create_issue, project_id, title, **data)

    async def update_issue(self, issue_id: str, **fields) -> dict:
        return await self._call(self._client().update_issue, issue_id, **fields)

    async def create_comment(self, issue_id: str, content: str) -> dict:
        return await self._call(self._client().create_comment, issue_id, content)

    async def list_comments(self, issue_id: str, limit: int, skip: int = 0) -> list:
        if skip:
            return await self._call(self._client().get_comments, issue_id, limit=limit, skip=skip)
        return await self._call(self._client().get_comments, issue_id, limit=limit)

    # -- attachments (CHT-1996) ---------------------------------------------

    async def read_local_file(self, path: str, *, base64_arg: str = "content_base64") -> tuple[bytes, str]:
        # This server runs on the caller's machine, as the caller, and an
        # MCP client may have no other way to read its files. A request to
        # attach one could come from text the agent read (a ticket, a web
        # page), and the file then sits on a ticket the whole team can
        # download. So, for `path` only:
        # - no hidden file, nor anything in a hidden directory (bar an
        #   agent's worktree under .claude/worktrees/), nor this CLI's
        #   own home or config: keys, tokens and its API key live there
        #   (~/.ssh, .git/config, .claude/settings.local.json, .env);
        # - only an image or a PDF unless CHAOTIC_MCP_ATTACH_TEXT=1, since
        #   almost every credential (/etc, /run/secrets, *.key, tfstate)
        #   is text, and the use is screenshots;
        # - the path checked is the path opened, with no link followed at
        #   its last component, and the open file is what is checked.
        target = Path(path).expanduser().absolute()
        try:
            target = target.resolve()
        except (OSError, RuntimeError):
            pass
        reason = refused_local_path(path)
        if reason:
            raise ToolInputError(
                f"Not reading {path}: {reason}. Copy the file somewhere else first, or send its bytes "
                f"as {base64_arg}."
            )
        data, _ = await anyio.to_thread.run_sync(
            functools.partial(read_local_file, str(target), follow_links=False)
        )
        if binary_type(data[:16]) is None and os.environ.get(ATTACH_TEXT_ENV) != "1":
            raise ToolInputError(
                f"Not reading {path}: through `path` this server attaches only images (PNG, JPEG, GIF, "
                f"WebP) and PDFs unless {ATTACH_TEXT_ENV}=1 is set where it runs, since a text file "
                f"is where credentials usually are. Send a text file's bytes as {base64_arg} instead."
            )
        return data, Path(path).expanduser().name

    async def upload_attachment(self, issue_id: str, data: bytes, filename: str | None) -> dict:
        return await self._call(self._client().upload_attachment, issue_id, data, filename=filename)

    async def list_attachments(self, issue_id: str) -> list:
        return await self._call(self._client().list_attachments, issue_id)

    async def delete_attachment(self, attachment_id: str) -> None:
        await self._call(self._client().delete_attachment, attachment_id)

    async def list_sub_issues(self, issue_id: str, limit: int) -> list:
        return await self._call(self._client().get_sub_issues, issue_id, limit=limit)

    async def list_relations(self, issue_id: str) -> list:
        return await self._call(self._client().get_relations, issue_id)

    async def create_relation(self, issue_id: str, related_issue_id: str, relation_type: str) -> dict:
        return await self._call(self._client().create_relation, issue_id, related_issue_id, relation_type)

    async def delete_relation(self, issue_id: str, relation_id: str) -> None:
        await self._call(self._client().delete_relation, issue_id, relation_id)

    async def move_issue(
        self, issue_id: str, project_id: str, *, with_children: bool, dry_run: bool,
    ) -> dict:
        return await self._call(
            self._client().move_issue, issue_id, project_id,
            with_children=with_children, dry_run=dry_run,
        )

    async def add_label(self, issue_id: str, label_id: str) -> None:
        await self._call(self._client().add_label_to_issue, issue_id, label_id)

    async def remove_label(self, issue_id: str, label_id: str) -> None:
        await self._call(self._client().remove_label_from_issue, issue_id, label_id)

    async def list_labels(self, team_id: str, limit: int) -> list:
        return await self._call(self._client().get_labels, team_id, limit=limit)

    # -- documents ----------------------------------------------------------

    async def list_documents(self, team_id: str, *, project_id, search, limit) -> list:
        return await self._call(
            self._client().get_documents, team_id, project_id=project_id, search=search, limit=limit,
        )

    async def get_document(self, document_id: str) -> dict:
        return await self._call(self._client().get_document, document_id)

    async def list_document_comments(self, document_id: str) -> list:
        return await self._call(self._client().get_document_comments, document_id)

    async def list_document_issues(self, document_id: str) -> list:
        return await self._call(self._client().get_document_issues, document_id)

    async def create_document(self, team_id: str, *, title, content, icon, project_id) -> dict:
        return await self._call(
            self._client().create_document, team_id, title,
            content=content, icon=icon, project_id=project_id,
        )

    async def update_document(self, document_id: str, **fields) -> dict:
        return await self._call(self._client().update_document, document_id, **fields)

    async def link_document(self, document_id: str, issue_id: str) -> None:
        await self._call(self._client().link_document_to_issue, document_id, issue_id)

    async def unlink_document(self, document_id: str, issue_id: str) -> None:
        await self._call(self._client().unlink_document_from_issue, document_id, issue_id)

    # -- sprints --------------------------------------------------------------

    async def get_current_sprint(self, project_id: str) -> dict:
        return await self._call(self._client().get_current_sprint, project_id)

    async def list_sprints(self, project_id: str, status: str | None) -> list:
        return await self._call(self._client().get_sprints, project_id, status=status)

    async def get_sprint(self, sprint_id: str) -> dict:
        return await self._call(self._client().get_sprint, sprint_id)

    async def close_sprint(self, sprint_id: str) -> dict:
        return await self._call(self._client().close_sprint, sprint_id)

    async def list_transactions(self, sprint_id: str) -> list:
        return await self._call(self._client().get_sprint_transactions, sprint_id)

    # -- rituals --------------------------------------------------------------

    async def list_rituals(self, project_id: str, include_inactive: bool = False) -> list:
        if include_inactive:
            return await self._call(self._client().get_rituals, project_id, include_inactive=True)
        return await self._call(self._client().get_rituals, project_id)

    async def get_limbo_status(self, project_id: str) -> dict:
        return await self._call(self._client().get_limbo_status, project_id)

    async def attest_ritual(
        self, ritual_id: str, project_id: str, note: str | None,
        document_id: str | None = None, url: str | None = None,
    ) -> dict:
        return await self._call(
            self._client().attest_ritual, ritual_id, project_id, note, document_id=document_id, url=url,
        )

    async def complete_gate_ritual(
        self, ritual_id: str, project_id: str, note: str | None,
        document_id: str | None = None, url: str | None = None,
    ) -> dict:
        return await self._call(
            self._client().complete_gate_ritual, ritual_id, project_id, note, document_id=document_id, url=url,
        )

    async def get_pending_issue_rituals(self, issue_id: str) -> dict:
        return await self._call(self._client().get_pending_issue_rituals, issue_id)

    async def attest_ritual_for_issue(
        self, ritual_id: str, issue_id: str, note: str | None,
        document_id: str | None = None, url: str | None = None,
    ) -> dict:
        return await self._call(
            self._client().attest_ritual_for_issue, ritual_id, issue_id, note, document_id=document_id, url=url,
        )

    async def complete_gate_ritual_for_issue(
        self, ritual_id: str, issue_id: str, note: str | None,
        document_id: str | None = None, url: str | None = None,
    ) -> dict:
        return await self._call(
            self._client().complete_gate_ritual_for_issue, ritual_id, issue_id, note,
            document_id=document_id, url=url,
        )

    async def approve_ritual_for_issue(self, ritual_id: str, issue_id: str, note: str | None) -> dict:
        return await self._call(self._client().approve_issue_attestation, ritual_id, issue_id, note)

    async def reject_ritual_for_issue(self, ritual_id: str, issue_id: str, note: str) -> dict:
        return await self._call(self._client().reject_ritual_for_issue, ritual_id, issue_id, note)

    # -- projects / activity ----------------------------------------------------

    async def list_projects(self, team_id: str, limit: int) -> list:
        return await self._call(self._client().get_projects, team_id, limit=limit)

    async def server_info(self) -> dict:
        # /api/version needs no credential, but this goes through _call
        # like every other tool so an unconfigured profile fails the same
        # way everywhere (one error shape, CHT-1401); `chaotic system
        # status` is the credential-free way to ask the same question.
        return await self._call(self._client().get_version)

    async def get_project(self, project_id: str) -> dict:
        return await self._call(self._client().get_project, project_id)

    # -- revision history (CHT-1335) ------------------------------------------

    async def list_document_revisions(self, document_id: str, *, limit: int) -> list:
        return list(await self._call(self._client().get_document_revisions, document_id, limit=limit) or [])

    async def get_document_revision(self, document_id: str, version: int) -> dict:
        return await self._call(self._client().get_document_revision, document_id, version)

    async def list_issue_description_revisions(self, issue_id: str, *, limit: int) -> list:
        return list(await self._call(self._client().get_issue_description_revisions, issue_id, limit=limit) or [])

    async def get_issue_description_revision(self, issue_id: str, version: int) -> dict:
        return await self._call(self._client().get_issue_description_revision, issue_id, version)

    # -- inbox (CHT-1338) ------------------------------------------------------

    async def list_inbox(self, team_id: str | None, *, unread: bool, limit: int) -> list:
        return await self._call(self._client().get_inbox, team_id, unread=unread, limit=limit)

    async def mark_inbox_read(self, entry_id: str) -> dict:
        return await self._call(self._client().mark_inbox_read, entry_id)

    async def mark_all_inbox_read(self, team_id: str | None) -> dict:
        return await self._call(self._client().mark_all_inbox_read, team_id)

    async def get_team_roster(self, team_id: str, *, include_idle: bool) -> list:
        return await self._call(self._client().get_team_roster, team_id, include_idle=include_idle)

    async def update_me(self, **fields) -> dict:
        return await self._call(self._client().update_me, **fields)

    async def upload_avatar(self, data: bytes) -> dict:
        return await self._call(self._client().upload_avatar, data)

    async def delete_avatar(self) -> dict:
        return await self._call(self._client().delete_avatar)

    async def get_quota(self, project_id: str | None = None) -> dict:
        return await self._call(self._client().get_quota, project_id)

    async def get_pace(self) -> dict:
        return await self._call(self._client().get_pace)

    async def set_pace(self, words: str, project_id: str | None, until) -> dict:
        return await self._call(self._client().set_pace, words, project_id, until)

    async def clear_pace(self, project_id: str | None) -> dict:
        return await self._call(self._client().clear_pace, project_id)

    async def list_owners(self, project_id: str) -> list:
        return await self._call(self._client().get_owners, project_id)

    async def set_owner(self, project_id: str, user_id: str, **change) -> dict:
        return await self._call(self._client().set_owner, project_id, user_id, **change)

    async def tell_owners(self, issue_id: str, files: list[str], review: bool) -> dict:
        return await self._call(self._client().tell_owners, issue_id, files, review=review)

    async def clear_owner(self, project_id: str, user_id: str) -> None:
        await self._call(self._client().clear_owner, project_id, user_id)

    async def report_quota(self, used_percent: float, resets_at, free_reset_until) -> dict:
        return await self._call(self._client().report_quota, used_percent, resets_at, free_reset_until)

    async def list_activities(self, team_id: str, *, limit: int, project_id) -> list:
        return await self._call(
            self._client().get_team_activities, team_id, limit=limit, project_id=project_id,
        )
