"""The ``Backend`` Protocol: everything a tool body may ask of the world.

Two implementations exist -- ``cli.mcp_backend.RestBackend`` (REST via
``cli.client.Client``, context from the CLI profile) and
``app.mcp_server.backend.InProcessBackend`` (``app.api`` in process,
context from the caller's API key) -- and the bodies in ``tools/`` are
written against this interface only, so a behaviour divergence between
the two MCP servers is impossible by construction (CHT-1374).

Conventions every implementation keeps:

* Every method is ``async``. Bodies are coroutines because mcp 2.x
  dispatches ``def`` handlers to worker threads and ``async def`` ones on
  the event loop; one kind, everywhere.
* Data methods return **wire-form JSON**: plain dicts/lists, enums as
  their ``.value``, exactly what a REST client sees after
  ``response_model``. The in-process adapter ``model_dump(mode="json")``s
  at its edge (ADR-0005); the REST adapter already has dicts.
* Failures are raised as the three exceptions in ``errors.py`` --
  ``ToolInputError`` (caller can fix), ``BackendError`` (the data source
  refused/failed; keeps the structured detail and status), and
  ``TransportError`` (could not reach it). Nothing else escapes an
  adapter method; the shared boundary in ``registry.py`` turns those into
  the ADR-0006 envelope.
* Scope resolution is where the two sides legitimately differ ("where
  does context come from"), so it lives behind methods too. The
  ``team`` argument every scope method takes is the HTTP-only
  disambiguator; the REST adapter ignores it (a CLI profile has one
  team) and its tool schemas do not advertise it
  (``Capabilities.team_param``).
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class Capabilities:
    """What a backend can do that changes the tool *schemas*.

    ``team_param``: the tools that scope by team expose an optional
    ``team`` parameter. True for an API-key-authenticated server whose
    user may belong to several teams; False for the stdio server, whose
    profile has exactly one.
    """

    team_param: bool = False


class Backend(Protocol):
    capabilities: Capabilities

    # -- scope / context -------------------------------------------------

    async def resolve_team(self, team: str | None) -> str:
        """The team id a team-wide tool should act on. Raises
        ToolInputError when there is none, or when ``team`` is given and
        not accessible / ambiguous. A project-scoped key has no team-wide
        scope (CHT-1780): the HTTP side refuses it here, the stdio side
        leaves the refusal to the server."""

    async def resolve_member_team(self, team: str | None) -> str:
        """The team whose *directory* a tool reads: its labels, its
        project list, the inbox's team filter. Same as ``resolve_team``
        except that a project-scoped key, which ``resolve_team`` refuses,
        gets its own project's team; the server confines what it reads
        there (CHT-1780)."""

    async def resolve_named_team(self, team: str) -> str:
        """The id of the team `team` names (an id, key or name), among the
        teams this key can see; unknown -> ToolInputError. Unlike
        ``resolve_team``, the stdio side does not answer with its profile's
        team whatever is passed: a scope hint is checked against this
        (CHT-1951)."""

    async def resolve_project(self, project: str | None, team: str | None) -> tuple[str, str]:
        """``(project_id, team_id)`` for a project-scoped tool. A project
        MUST result: an explicit ``project`` is resolved (id, key, or
        name), otherwise the backend's default project is used; no
        default -> ToolInputError."""

    async def optional_project(self, project: str | None, team: str | None) -> tuple[str | None, str]:
        """Like resolve_project, but the backend's notion of a default
        project may be *absent*: ``(None, team_id)`` then means "the whole
        team". The stdio side returns None when the profile has no
        current project; the HTTP side has no profile, so it behaves
        exactly like resolve_project."""

    async def team_for_project(self, project_id: str) -> str:
        """The team that owns a project (for label/assignee lookups keyed
        off an issue's project)."""

    async def resolve_assignee(
        self, value: str, team_id: str, project_id: str | None = None, purpose: str = "assign",
    ) -> str:
        """'me', a user/agent id, a name or an email -> user id.
        ``project_id``: the project the person is named on, when there is
        one. ``purpose``: "assign" to give them work, "filter" to list
        by them. On the HTTP side an assignment resolves only principals
        eligible for the project (a project-scoped agent only from its
        own project, never a deactivated account), and a filter resolves
        what the ``where`` language does, deactivated members included
        (CHT-1839). The stdio side prefers those same principals for an
        assignment and leaves refusing the others to the API."""

    async def resolve_sprint(self, value: str, project_id: str) -> str:
        """'current', 'next', a name, a number, an id or id prefix -> sprint id."""

    async def resolve_document(self, value: str) -> str:
        """An exact id, an id prefix, or an exact title -> document id."""

    async def me_id(self) -> str:
        """The calling user's id."""

    # -- issues ------------------------------------------------------------

    async def get_issue(self, identifier: str) -> dict: ...

    async def list_issue_description_revisions(self, issue_id: str, *, limit: int) -> list: ...

    async def get_issue_description_revision(self, issue_id: str, version: int) -> dict: ...

    async def list_issues(
        self,
        *,
        project_id: str | None,
        team_id: str | None,
        statuses: list[str] | None,
        priorities: list[str] | None,
        assignee_id: str | None,
        label: str | None,
        search: str | None,
        sprint_id: str | None,
        parent_id: str | None,
        limit: int,
        sort_by: str,
        order: str,
        skip: int | None = None,
    ) -> list: ...

    async def query_issues(
        self,
        *,
        project_id: str | None,
        team_id: str | None,
        where: str | None,
        filter_json: str | None,
        order: str | None,
        limit: int,
        skip: int = 0,
    ) -> dict:
        """Run an issue query (CHT-1718) in a project or, with only
        ``team_id``, across the team. ``where`` is the text form,
        ``filter_json`` the structure as JSON; the server ANDs them.
        Returns the query response: ``issues``, ``total``, and the
        normalized ``query``/``where``/``order``."""

    async def list_ready_issues(
        self, *, project_id: str | None, team_id: str | None,
        mine: bool, include_assigned: bool, lapsed: bool, limit: int,
    ) -> list: ...

    async def create_issue(
        self, project_id: str, *, title: str, description: str | None, status: str,
        priority: str, issue_type: str, estimate: int | None, parent_id: str | None,
        assignee_id: str | None = None, owner_id: str | None = None,
    ) -> dict: ...

    async def update_issue(self, issue_id: str, **fields) -> dict:
        """Only the passed ``fields`` change. Wire-form values (status/
        priority as strings, ``sprint_id=None`` to unschedule,
        ``assignee_id=None`` to unassign, ``parent_id=None`` to detach
        from a parent). An explicit None must reach the API as a set
        field, not be dropped as "unset". ``attest`` (ritual name -> note)
        is recorded with the fields as one write."""

    async def create_comment(self, issue_id: str, content: str) -> dict: ...

    # -- attachments (CHT-1996) -------------------------------------------

    async def read_local_file(self, path: str, *, base64_arg: str = "content_base64") -> tuple[bytes, str]:
        """The bytes of a file on the machine this server runs on, and
        its name. Only the stdio side has the caller's files; the HTTP
        side raises ToolInputError (send ``content_base64`` instead).
        ``base64_arg`` is the calling tool's argument for the bytes, which
        a refusal names as the way to send them (CHT-2045)."""

    async def upload_attachment(self, issue_id: str, data: bytes, filename: str | None) -> dict: ...

    async def list_attachments(self, issue_id: str) -> list: ...

    async def delete_attachment(self, attachment_id: str) -> None: ...

    async def list_comments(self, issue_id: str, limit: int, skip: int = 0) -> list: ...

    async def list_sub_issues(self, issue_id: str, limit: int) -> list: ...

    async def list_relations(self, issue_id: str) -> list: ...

    async def create_relation(self, issue_id: str, related_issue_id: str, relation_type: str) -> dict: ...

    async def delete_relation(self, issue_id: str, relation_id: str) -> None: ...

    async def move_issue(
        self, issue_id: str, project_id: str, *, with_children: bool, dry_run: bool,
    ) -> dict: ...

    async def add_label(self, issue_id: str, label_id: str) -> None: ...

    async def remove_label(self, issue_id: str, label_id: str) -> None: ...

    async def list_labels(self, team_id: str, limit: int) -> list: ...

    # -- documents --------------------------------------------------------

    async def list_documents(
        self, team_id: str, *, project_id: str | None, search: str | None, limit: int,
    ) -> list: ...

    async def get_document(self, document_id: str) -> dict: ...

    async def list_document_revisions(self, document_id: str, *, limit: int) -> list: ...

    async def get_document_revision(self, document_id: str, version: int) -> dict: ...

    async def list_document_comments(self, document_id: str, *, skip: int = 0, limit: int = 100) -> list:
        """Oldest first."""

    async def create_document_comment(self, document_id: str, content: str) -> dict: ...

    async def list_document_issues(self, document_id: str) -> list: ...

    # -- rooms: each is a document, and its comments are what is said ------

    async def list_rooms(self, project_id: str, *, limit: int) -> list:
        """The project's open ones, newest first."""

    async def get_room(self, room_id: str) -> dict: ...

    async def join_room(self, room_id: str) -> dict: ...

    async def leave_room(self, room_id: str) -> dict: ...

    async def create_document(
        self, team_id: str, *, title: str, content: str | None, icon: str | None,
        project_id: str | None,
    ) -> dict: ...

    async def update_document(self, document_id: str, **fields) -> dict: ...

    async def link_document(self, document_id: str, issue_id: str) -> None: ...

    async def unlink_document(self, document_id: str, issue_id: str) -> None: ...

    # -- sprints ------------------------------------------------------------

    async def get_current_sprint(self, project_id: str) -> dict: ...

    async def list_sprints(self, project_id: str, status: str | None) -> list: ...

    async def get_sprint(self, sprint_id: str) -> dict: ...

    async def close_sprint(self, sprint_id: str) -> dict: ...

    async def list_transactions(self, sprint_id: str) -> list: ...

    # -- rituals ------------------------------------------------------------

    async def list_rituals(self, project_id: str, include_inactive: bool = False) -> list: ...

    async def get_limbo_status(self, project_id: str) -> dict: ...

    async def attest_ritual(
        self, ritual_id: str, project_id: str, note: str | None,
        document_id: str | None = None, url: str | None = None,
    ) -> dict: ...

    async def claim_ritual(self, ritual_id: str, to: str | None = None) -> dict: ...

    async def release_ritual(self, ritual_id: str) -> dict: ...

    async def complete_gate_ritual(
        self, ritual_id: str, project_id: str, note: str | None,
        document_id: str | None = None, url: str | None = None,
    ) -> dict: ...

    async def get_pending_issue_rituals(self, issue_id: str) -> dict: ...

    async def attest_ritual_for_issue(
        self, ritual_id: str, issue_id: str, note: str | None,
        document_id: str | None = None, url: str | None = None,
    ) -> dict: ...

    async def complete_gate_ritual_for_issue(
        self, ritual_id: str, issue_id: str, note: str | None,
        document_id: str | None = None, url: str | None = None,
    ) -> dict: ...

    async def approve_ritual_for_issue(self, ritual_id: str, issue_id: str, note: str | None) -> dict: ...

    async def reject_ritual_for_issue(self, ritual_id: str, issue_id: str, note: str) -> dict: ...

    # -- server (CHT-1401) ------------------------------------------------------

    async def server_info(self) -> dict:
        """What the server is: git sha, app version, MCP toolset fingerprint
        and tool count (the /api/version payload). Lets a caller notice
        it is talking to a deploy behind the code it has checked out."""

    # -- projects / activity ------------------------------------------------

    async def list_projects(self, team_id: str, limit: int) -> list: ...

    async def get_project(self, project_id: str) -> dict: ...

    async def list_activities(self, team_id: str, *, limit: int, project_id: str | None) -> list: ...

    # -- team roster and your own profile (CHT-1982) ------------------------------

    async def get_team_roster(self, team_id: str, *, include_idle: bool) -> list:
        """``GET /teams/{id}/roster``: people and agents with their
        self-written identities (CHT-1980)."""

    async def update_me(self, **fields) -> dict:
        """``PATCH /users/me``: the caller's own name, avatar_url,
        pronouns, tagline, bio (CHT-1979). Only the passed fields change;
        an explicit None clears one."""

    async def upload_avatar(self, data: bytes) -> dict:
        """``PUT /users/me/avatar``: store `data` as the caller's own
        profile picture and point their avatar_url at it (CHT-2045).
        Returns the caller's user row."""

    async def delete_avatar(self) -> dict:
        """``DELETE /users/me/avatar``: remove the caller's uploaded
        picture (CHT-2045). Returns the caller's user row."""

    # -- weekly quota (CHT-2371) --------------------------------------------------

    async def get_quota(self, project_id: str | None = None) -> dict:
        """``GET /users/me/quota``: the pace the caller (for an agent, its
        owner) asked for in this project, or everywhere, and how their
        weekly AI quota stands. ``line`` is None with neither."""

    async def get_pace(self) -> dict:
        """``GET /users/me/pace`` (CHT-2372): ``{"paces": [...], "note"}``,
        those that have not ended."""

    async def set_pace(self, words: str, project_id: str | None, until: str | int | None) -> dict:
        """``PUT /users/me/pace``: for one project, or None for everything.
        ``until`` None: the week's reset. Returns as ``get_pace``."""

    async def clear_pace(self, project_id: str | None) -> dict:
        """``DELETE /users/me/pace``. Returns as ``get_pace``."""

    # -- who looks after what (CHT-2454) ------------------------------------------

    async def list_owners(self, project_id: str) -> list:
        """``GET /projects/{id}/owners``: each owner's rule and paths."""

    async def set_owner(self, project_id: str, user_id: str, **change) -> dict:
        """``PATCH /projects/{id}/owners/{user_id}``: ``rule``, ``builds``,
        ``reviews``, ``always_review``; only what is passed changes. Returns the owner."""

    async def tell_owners(self, issue_id: str, files: list[str], review: bool) -> dict:
        """``POST /issues/{id}/tell-owners``: whom a change's files belong
        to, each now told in their inbox."""

    async def clear_owner(self, project_id: str, user_id: str) -> None:
        """``DELETE /projects/{id}/owners/{user_id}``."""

    async def report_quota(
        self, used_percent: float, resets_at: str | int | None, free_reset_until: str | int | None,
    ) -> dict:
        """``POST /users/me/quota``: one new reading. Returns the standing
        as ``get_quota`` does. Either time None: as last reported."""

    # -- inbox (CHT-1338) ------------------------------------------------------

    async def list_inbox(self, team_id: str | None, *, unread: bool, limit: int) -> list: ...

    async def mark_inbox_read(self, entry_id: str) -> dict: ...

    async def mark_all_inbox_read(self, team_id: str | None) -> dict: ...
