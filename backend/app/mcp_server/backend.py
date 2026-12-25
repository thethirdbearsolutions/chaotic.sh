"""``InProcessBackend`` -- the remote MCP server's ``Backend`` (CHT-1374).

Implements ``chaotic_mcp_tools.Backend`` over ``app.api`` directly: a
hosted server obviously can't loop back through itself over HTTP, so every
data method calls the API-layer function the corresponding REST route
would have, as the user ``auth.py`` resolved from the caller's API key
(``context.current_mcp_principal``). Those functions return their response
schema by construction (CHT-1348; ADR-0005), so what an adapter method
hands back after ``model_dump(mode="json")`` is exactly what an HTTP
client sees after ``response_model`` -- filtered to the schema's fields,
enums in wire form. Nothing here ever dumps an ORM row, and
tests/test_api_return_contract.py fails if an API function reachable from
this module stops declaring a schema return type.

Scope comes from ``scope.py`` (an API key's user may belong to several
teams/projects, hence the HTTP-only ``team`` parameter this backend
advertises via ``Capabilities(team_param=True)``).

Error translation happens at this edge, via ``_translated``: an
``HTTPException`` becomes a ``BackendError`` carrying the same structured
``detail`` and status a REST caller would see; a pydantic
``ValidationError`` raised while building a request schema becomes the
same value-blind 422 payload the REST handler produces. The tool bodies
and the shared boundary never see FastAPI or pydantic exceptions.
"""
from __future__ import annotations

import functools

from fastapi import HTTPException
from pydantic import ValidationError as PydanticValidationError

from chaotic_mcp_tools import BackendError, Capabilities, ToolInputError, backend_error_payload, lookup

from app.api import attachments as attachments_api
from app.api import documents as documents_api
from app.api import inbox as inbox_api
from app.api import issues as issues_api
from app.api import labels as labels_api
from app.api import owners as owners_api
from app.api import projects as projects_api
from app.api import rituals as rituals_api
from app.api import rooms as rooms_api
from app.api import sprints as sprints_api
from app.api import teams as teams_api
from app.api import users as users_api
from app.enums import IssuePriority, IssueRelationType, IssueStatus, IssueType, SprintStatus
from app.api.deps import check_not_app_session
from app.auth.access import Access, access_of, admit
from app.auth.authorize import refuse_by_policy
from app.auth.reach import can_access_document, can_see_project, confined_project_id, teams_in_directory
from app.config import get_settings
from app.mcp_server import scope
from app.mcp_server.context import get_current_mcp_principal, get_current_mcp_user
from app.schemas.document import DocumentCommentCreate, DocumentCreate, DocumentUpdate
from app.schemas.issue import (
    AddLabelRequest, IssueCommentCreate, IssueCreate, IssueMoveRequest, IssueRelationCreate, IssueUpdate,
)
from app.schemas.owner import ChangedFiles, ProjectOwnerUpdate
from app.schemas.pace import PaceSet
from app.schemas.quota import QuotaReport
from app.schemas.ritual import RitualApproveCreate, RitualAttestationCreate, RitualClaimCreate, RitualRejectCreate
from app.schemas.user import UserUpdate
from app.services.attachment_service import too_large
from app.db.write_queue import BUSY_DETAIL, WriterBusy
from app.services.project_service import ProjectService


def translate_http_exception(e: HTTPException) -> BackendError:
    """The REST error a client would have seen, as a BackendError.
    Governance 409s carry a structured dict with `error_code` and
    `message`; string details become the message; validation lists are
    kept for the shared validation payload."""
    detail = e.detail
    message = None if isinstance(detail, (dict, list)) else str(detail)
    return BackendError(message, e.status_code, detail)


def translate_validation_error(e: PydanticValidationError) -> BackendError:
    """In-process there is no 422 handler to strip `input`; build the same
    value-blind loc/msg list the stdio side gets over REST."""
    return BackendError(
        None, 422,
        [{"loc": list(err.get("loc", ())), "msg": err.get("msg", "")} for err in e.errors()],
    )


def http_error_payload(e: HTTPException) -> dict:
    """The envelope's inner dict for an HTTPException (the two-step the
    boundary performs, exposed for tests that pin the shape)."""
    return backend_error_payload(translate_http_exception(e))


def _translated(api_fn):
    """Wrap a backend method that calls the API function ``api_fn``: the
    registrar and scope rules, then error translation.

    The rules are REST's (``app.auth.access.admit``, CHT-1561 and
    CHT-1562), judged by the ``@reads``/``@writes``/``@registers`` marker
    of ``api_fn``, the same marker its REST route is judged by. An
    unclassified ``api_fn`` is an error here, at import, rather than a
    refusal on every call. ``api_fn`` may instead be an ``Access`` for a
    method that calls no ``app.api`` function (``server_info``).
    tests/test_agent_register.py checks each method calls the function it
    names.
    """
    access = access_of(api_fn)
    if access is None:
        raise TypeError(f"{api_fn.__module__}.{api_fn.__qualname__} has no @reads/@writes classification")

    def decorate(fn):
        @functools.wraps(fn)
        async def wrapper(self, *args, **kwargs):
            try:
                admit(get_current_mcp_principal(), access)
                await refuse_by_policy(api_fn)
                return await fn(self, *args, **kwargs)
            except HTTPException as e:
                raise translate_http_exception(e) from e
            except PydanticValidationError as e:
                raise translate_validation_error(e) from e
            except WriterBusy as e:
                # REST's 503 (app.main.busy_exception_handler).
                raise BackendError(None, 503, BUSY_DETAIL) from e
        wrapper.api_access = access
        wrapper.api_fn = None if isinstance(api_fn, Access) else api_fn
        return wrapper
    return decorate


def _dump(obj):
    """Wire form: response schemas -> dicts (ADR-0005); dicts pass through
    (create_relation may return one already); None stays None."""
    if obj is None or isinstance(obj, (dict, list, str, int, float, bool)):
        return obj
    return obj.model_dump(mode="json")


def _dump_list(rows) -> list:
    return [_dump(r) for r in (rows or [])]


async def _team_id_for_project(user, project_id: str) -> str:
    """The team of a project ``user`` may see. One it may not see is "not
    found", as a missing one is (CHT-1785)."""
    project = await ProjectService().get_by_id(project_id)
    if not await can_see_project(user, project):
        raise ToolInputError("Project not found.")
    return project.team_id


async def _resolve_document_id(user, document_id: str) -> str:
    """Resolve an exact document id, or fuzzy-match an id-prefix/exact
    title across every team this API key's user can access -- the
    in-process counterpart of the CLI's ``resolve_document_id``.
    """
    from app.services.document_service import DocumentService

    doc_service = DocumentService()
    # An exact id the caller cannot see falls through to the fuzzy search
    # below, which only looks where it can: so it reads "No document
    # found", exactly as an id that does not exist does (CHT-1785).
    exact = await doc_service.get_by_id(document_id)
    if exact and await can_access_document(user, exact):
        return exact.id

    # A project-scoped agent matches only its own project's documents: a
    # match elsewhere would only be refused by the read, and meanwhile says
    # that a title exists in a project it cannot see (CHT-1780).
    confined_to = confined_project_id(user)

    visible = [
        doc for team in await teams_in_directory(user) for doc in await doc_service.list_by_team(team.id, limit=1000)
        if not confined_to or doc.project_id == confined_to
    ]
    try:
        return lookup.find_document(visible, document_id).id
    except lookup.LookupFailed as e:
        raise ToolInputError(str(e)) from e


class InProcessBackend:
    capabilities = Capabilities(team_param=True)

    @property
    def _user(self):
        return get_current_mcp_user()

    # -- scope / context ----------------------------------------------------
    #
    # Resolvers are reads, and every tool calls one before its data method,
    # so each is behind the same check (CHT-1562 review, B1): a principal
    # whose scopes permit no read is refused here, before a name lookup
    # can list projects or ``resolve_sprint`` can materialize a sprint.

    @_translated(Access.READ)
    async def resolve_team(self, team: str | None) -> str:
        return await scope.resolve_team(self._user, team)

    @_translated(Access.READ)
    async def resolve_member_team(self, team: str | None) -> str:
        return await scope.resolve_member_team(self._user, team)

    @_translated(Access.READ)
    async def resolve_named_team(self, team: str) -> str:
        return await scope.resolve_member_team(self._user, team)

    @_translated(Access.READ)
    async def resolve_project(self, project: str | None, team: str | None) -> tuple[str, str]:
        return await scope.resolve_project(self._user, project, team)

    @_translated(Access.READ)
    async def optional_project(self, project: str | None, team: str | None) -> tuple[str | None, str]:
        # No profile to fall back on: the default project is the single
        # accessible one, or the caller is asked to pass `project`.
        return await scope.resolve_project(self._user, project, team)

    @_translated(Access.READ)
    async def team_for_project(self, project_id: str) -> str:
        return await _team_id_for_project(self._user, project_id)

    @_translated(Access.READ)
    async def resolve_assignee(
        self, value: str, team_id: str, project_id: str | None = None, purpose: str = "assign",
    ) -> str:
        return await scope.resolve_assignee(self._user, team_id, value, project_id, purpose)

    @_translated(Access.READ)
    async def resolve_sprint(self, value: str, project_id: str) -> str:
        return await scope.resolve_sprint(project_id, value)

    @_translated(Access.READ)
    async def resolve_document(self, value: str) -> str:
        return await _resolve_document_id(self._user, value)

    @_translated(Access.READ)
    async def me_id(self) -> str:
        return self._user.id

    # -- issues --------------------------------------------------------------

    @_translated(issues_api.get_issue_by_identifier)
    async def get_issue(self, identifier: str) -> dict:
        return _dump(await issues_api.get_issue_by_identifier(identifier, self._user))

    @_translated(issues_api.list_issues)
    async def list_issues(
        self, *, project_id, team_id, statuses, priorities, assignee_id, label, search,
        sprint_id, parent_id, limit, sort_by, order, skip=None,
    ) -> list:
        extra = {} if skip is None else {"skip": skip}
        rows = await issues_api.list_issues(
            current_user=self._user,
            project_id=project_id,
            team_id=team_id,
            statuses=[IssueStatus(s) for s in statuses] if statuses else None,
            priorities=[IssuePriority(p) for p in priorities] if priorities else None,
            assignee_id=assignee_id,
            labels=[label] if label else None,
            search=search,
            sprint_id=sprint_id,
            parent_id=parent_id,
            limit=limit,
            sort_by=sort_by,
            order=order,
            **extra,
        )
        return _dump_list(rows)

    @_translated(issues_api.query_issues)
    async def query_issues(
        self, *, project_id, team_id, where, filter_json, order, limit, skip=0,
    ) -> dict:
        return _dump(await issues_api.query_issues(
            current_user=self._user,
            project_id=project_id,
            team_id=team_id,
            where=where,
            filter_json=filter_json,
            order=order,
            skip=skip,
            limit=limit,
        ))

    @_translated(issues_api.list_ready_issues)
    async def list_ready_issues(self, *, project_id, team_id, mine, include_assigned, lapsed, limit) -> list:
        rows = await issues_api.list_ready_issues(
            current_user=self._user,
            project_id=project_id,
            team_id=team_id,
            mine=mine,
            include_assigned=include_assigned,
            lapsed=lapsed,
            limit=limit,
        )
        return _dump_list(rows)

    @_translated(issues_api.create_issue)
    async def create_issue(
        self, project_id, *, title, description, status, priority, issue_type, estimate, parent_id,
        assignee_id=None, owner_id=None,
    ) -> dict:
        issue_in = IssueCreate(
            title=title,
            description=description,
            status=IssueStatus(status),
            priority=IssuePriority(priority),
            issue_type=IssueType(issue_type),
            estimate=estimate,
            parent_id=parent_id,
            assignee_id=assignee_id,
            owner_id=owner_id,
        )
        created = await issues_api.create_issue(project_id=project_id, issue_in=issue_in, current_user=self._user)
        return _dump(created)

    @_translated(issues_api.update_issue)
    async def update_issue(self, issue_id: str, **fields) -> dict:
        # Build with only the caller's fields set: the service keys off
        # model_dump(exclude_unset=True).
        if "status" in fields:
            fields["status"] = IssueStatus(fields["status"])
        if "priority" in fields:
            fields["priority"] = IssuePriority(fields["priority"])
        updated = await issues_api.update_issue(
            issue_id=issue_id, issue_in=IssueUpdate(**fields), current_user=self._user,
        )
        return _dump(updated)

    @_translated(issues_api.create_comment)
    async def create_comment(self, issue_id: str, content: str) -> dict:
        comment = await issues_api.create_comment(
            issue_id=issue_id, comment_in=IssueCommentCreate(content=content), current_user=self._user,
        )
        return _dump(comment)

    @_translated(issues_api.list_comments)
    async def list_comments(self, issue_id: str, limit: int, skip: int = 0) -> list:
        return _dump_list(await issues_api.list_comments(issue_id, self._user, skip=skip, limit=limit))

    # -- attachments (CHT-1996) ----------------------------------------------

    @_translated(Access.READ)
    async def read_local_file(self, path: str, *, base64_arg: str = "content_base64") -> tuple[bytes, str]:
        # This server runs on the Chaotic host, not the caller's machine:
        # a path would name a file of the server's (CHT-1996).
        with_name = " (with filename)" if base64_arg == "content_base64" else ""
        raise ToolInputError(
            f"This MCP server cannot read files on your machine: send the file as {base64_arg}"
            f"{with_name}, or use the stdio server (`chaotic mcp`), which can read a path."
        )

    @_translated(attachments_api.attach_file)
    async def upload_attachment(self, issue_id: str, data: bytes, filename: str | None) -> dict:
        max_bytes = get_settings().attachment_max_bytes
        if len(data) > max_bytes:
            # What REST answers from the Content-Length, before any work.
            refused = too_large(max_bytes)
            raise HTTPException(status_code=413, detail={"error_code": refused.error_code, "message": str(refused)})

        async def chunks():
            yield data

        return _dump(await attachments_api.attach_file(issue_id, self._user, chunks(), filename=filename))

    @_translated(attachments_api.list_attachments)
    async def list_attachments(self, issue_id: str) -> list:
        return _dump_list(await attachments_api.list_attachments(issue_id, self._user))

    @_translated(attachments_api.delete_attachment)
    async def delete_attachment(self, attachment_id: str) -> None:
        await attachments_api.delete_attachment(attachment_id, self._user)

    @_translated(issues_api.list_sub_issues)
    async def list_sub_issues(self, issue_id: str, limit: int) -> list:
        return _dump_list(await issues_api.list_sub_issues(issue_id, self._user, limit=limit))

    @_translated(issues_api.list_relations)
    async def list_relations(self, issue_id: str) -> list:
        return _dump_list(await issues_api.list_relations(issue_id=issue_id, current_user=self._user))

    @_translated(issues_api.create_relation)
    async def create_relation(self, issue_id: str, related_issue_id: str, relation_type: str) -> dict:
        created = await issues_api.create_relation(
            issue_id=issue_id,
            relation_in=IssueRelationCreate(
                related_issue_id=related_issue_id,
                relation_type=IssueRelationType(relation_type),
            ),
            current_user=self._user,
        )
        return _dump(created)

    @_translated(issues_api.delete_relation)
    async def delete_relation(self, issue_id: str, relation_id: str) -> None:
        await issues_api.delete_relation(issue_id=issue_id, relation_id=relation_id, current_user=self._user)

    @_translated(issues_api.move_issue_to_project)
    async def move_issue(
        self, issue_id: str, project_id: str, *, with_children: bool, dry_run: bool,
    ) -> dict:
        moved = await issues_api.move_issue_to_project(
            issue_id=issue_id,
            body=IssueMoveRequest(project_id=project_id, with_children=with_children, dry_run=dry_run),
            current_user=self._user,
        )
        return _dump(moved)

    @_translated(issues_api.add_label_to_issue)
    async def add_label(self, issue_id: str, label_id: str) -> None:
        await issues_api.add_label_to_issue(
            issue_id=issue_id, body=AddLabelRequest(label_id=label_id), current_user=self._user,
        )

    @_translated(issues_api.remove_label_from_issue)
    async def remove_label(self, issue_id: str, label_id: str) -> None:
        await issues_api.remove_label_from_issue(issue_id=issue_id, label_id=label_id, current_user=self._user)

    @_translated(labels_api.list_labels)
    async def list_labels(self, team_id: str, limit: int) -> list:
        return _dump_list(await labels_api.list_labels(team_id=team_id, current_user=self._user, limit=limit))

    # -- documents ----------------------------------------------------------

    @_translated(documents_api.list_documents)
    async def list_documents(self, team_id: str, *, project_id, search, limit) -> list:
        rows = await documents_api.list_documents(
            team_id=team_id, current_user=self._user, project_id=project_id, search=search, limit=limit,
        )
        return _dump_list(rows)

    @_translated(documents_api.get_document)
    async def get_document(self, document_id: str) -> dict:
        return _dump(await documents_api.get_document(document_id, self._user))

    @_translated(documents_api.list_comments)
    async def list_document_comments(self, document_id: str, *, skip: int = 0, limit: int = 100) -> list:
        return _dump_list(await documents_api.list_comments(document_id, self._user, skip=skip, limit=limit))

    @_translated(documents_api.create_comment)
    async def create_document_comment(self, document_id: str, content: str) -> dict:
        return _dump(await documents_api.create_comment(document_id, DocumentCommentCreate(content=content), self._user))

    @_translated(rooms_api.list_rooms)
    async def list_rooms(self, project_id: str, *, limit: int) -> list:
        return _dump_list(await rooms_api.list_rooms(project_id, self._user, limit=limit))

    @_translated(rooms_api.get_room)
    async def get_room(self, room_id: str) -> dict:
        return _dump(await rooms_api.get_room(room_id, self._user))

    @_translated(rooms_api.join_room)
    async def join_room(self, room_id: str) -> dict:
        return _dump(await rooms_api.join_room(room_id, self._user))

    @_translated(rooms_api.leave_room)
    async def leave_room(self, room_id: str) -> dict:
        return _dump(await rooms_api.leave_room(room_id, self._user))

    @_translated(documents_api.get_document_issues)
    async def list_document_issues(self, document_id: str) -> list:
        return _dump_list(await documents_api.get_document_issues(document_id, self._user))

    @_translated(documents_api.create_document)
    async def create_document(self, team_id: str, *, title, content, icon, project_id) -> dict:
        document_in = DocumentCreate(title=title, content=content, icon=icon, project_id=project_id)
        created = await documents_api.create_document(
            team_id=team_id, document_in=document_in, current_user=self._user,
        )
        return _dump(created)

    @_translated(documents_api.update_document)
    async def update_document(self, document_id: str, **fields) -> dict:
        # Only the caller's fields set: DocumentService.update() keys off
        # model_dump(exclude_unset=True), and that same dict decides
        # whether the edit snapshots a new revision.
        updated = await documents_api.update_document(
            document_id=document_id, document_in=DocumentUpdate(**fields), current_user=self._user,
        )
        return _dump(updated)

    @_translated(documents_api.link_document_to_issue)
    async def link_document(self, document_id: str, issue_id: str) -> None:
        await documents_api.link_document_to_issue(
            document_id=document_id, issue_id=issue_id, current_user=self._user,
        )

    @_translated(documents_api.unlink_document_from_issue)
    async def unlink_document(self, document_id: str, issue_id: str) -> None:
        await documents_api.unlink_document_from_issue(
            document_id=document_id, issue_id=issue_id, current_user=self._user,
        )

    # -- sprints --------------------------------------------------------------

    @_translated(sprints_api.get_current_sprint)
    async def get_current_sprint(self, project_id: str) -> dict:
        return _dump(await sprints_api.get_current_sprint(project_id=project_id, current_user=self._user))

    @_translated(sprints_api.list_sprints)
    async def list_sprints(self, project_id: str, status: str | None) -> list:
        rows = await sprints_api.list_sprints(
            project_id=project_id,
            current_user=self._user,
            sprint_status=SprintStatus(status) if status else None,
        )
        return _dump_list(rows)

    @_translated(sprints_api.get_sprint)
    async def get_sprint(self, sprint_id: str) -> dict:
        return _dump(await sprints_api.get_sprint(sprint_id=sprint_id, current_user=self._user))

    @_translated(sprints_api.close_sprint)
    async def close_sprint(self, sprint_id: str) -> dict:
        return _dump(await sprints_api.close_sprint(sprint_id=sprint_id, current_user=self._user))

    @_translated(sprints_api.list_transactions)
    async def list_transactions(self, sprint_id: str) -> list:
        return _dump_list(await sprints_api.list_transactions(sprint_id=sprint_id, current_user=self._user))

    # -- rituals --------------------------------------------------------------

    @_translated(rituals_api.list_rituals)
    async def list_rituals(self, project_id: str, include_inactive: bool = False) -> list:
        rows = await rituals_api.list_rituals(
            project_id=project_id, current_user=self._user, include_inactive=include_inactive,
        )
        return _dump_list(rows)

    @_translated(rituals_api.get_limbo_status)
    async def get_limbo_status(self, project_id: str) -> dict:
        status = await rituals_api.get_limbo_status(project_id=project_id, current_user=self._user)
        return _dump(status) if status else {}

    @_translated(rituals_api.attest_ritual)
    async def attest_ritual(
        self, ritual_id: str, project_id: str, note: str | None,
        document_id: str | None = None, url: str | None = None,
    ) -> dict:
        result = await rituals_api.attest_ritual(
            ritual_id=ritual_id,
            attestation_in=RitualAttestationCreate(note=note, document_id=document_id, url=url),
            current_user=self._user, project_id=project_id,
        )
        return _dump(result)

    @_translated(rituals_api.claim_ritual)
    async def claim_ritual(self, ritual_id: str, to: str | None = None) -> dict:
        return _dump(await rituals_api.claim_ritual(
            ritual_id=ritual_id, claim_in=RitualClaimCreate(to=to), current_user=self._user))

    @_translated(rituals_api.release_ritual)
    async def release_ritual(self, ritual_id: str) -> dict:
        return _dump(await rituals_api.release_ritual(ritual_id=ritual_id, current_user=self._user))

    @_translated(rituals_api.complete_gate_ritual)
    async def complete_gate_ritual(
        self, ritual_id: str, project_id: str, note: str | None,
        document_id: str | None = None, url: str | None = None,
    ) -> dict:
        result = await rituals_api.complete_gate_ritual(
            ritual_id=ritual_id,
            attestation_in=RitualAttestationCreate(note=note, document_id=document_id, url=url),
            current_user=self._user, project_id=project_id,
        )
        return _dump(result)

    @_translated(rituals_api.get_pending_ticket_rituals)
    async def get_pending_issue_rituals(self, issue_id: str) -> dict:
        return _dump(await rituals_api.get_pending_ticket_rituals(issue_id=issue_id, current_user=self._user))

    @_translated(rituals_api.attest_ritual_for_issue)
    async def attest_ritual_for_issue(
        self, ritual_id: str, issue_id: str, note: str | None,
        document_id: str | None = None, url: str | None = None,
    ) -> dict:
        result = await rituals_api.attest_ritual_for_issue(
            ritual_id=ritual_id, issue_id=issue_id,
            attestation_in=RitualAttestationCreate(note=note, document_id=document_id, url=url),
            current_user=self._user,
        )
        return _dump(result)

    @_translated(rituals_api.complete_gate_ritual_for_issue)
    async def complete_gate_ritual_for_issue(
        self, ritual_id: str, issue_id: str, note: str | None,
        document_id: str | None = None, url: str | None = None,
    ) -> dict:
        result = await rituals_api.complete_gate_ritual_for_issue(
            ritual_id=ritual_id, issue_id=issue_id,
            attestation_in=RitualAttestationCreate(note=note, document_id=document_id, url=url),
            current_user=self._user,
        )
        return _dump(result)

    @_translated(rituals_api.approve_issue_attestation)
    async def approve_ritual_for_issue(self, ritual_id: str, issue_id: str, note: str | None) -> dict:
        return _dump(await rituals_api.approve_issue_attestation(
            ritual_id=ritual_id, issue_id=issue_id, approve_in=RitualApproveCreate(note=note),
            current_user=self._user,
        ))

    @_translated(rituals_api.reject_issue_attestation)
    async def reject_ritual_for_issue(self, ritual_id: str, issue_id: str, note: str) -> dict:
        result = await rituals_api.reject_issue_attestation(
            ritual_id=ritual_id, issue_id=issue_id,
            reject_in=RitualRejectCreate(note=note),
            current_user=self._user,
        )
        return _dump(result)

    # -- projects / activity ----------------------------------------------------

    @_translated(Access.READ)
    async def server_info(self) -> dict:
        # The /api/version handler is the one place that assembles this
        # payload (it needs the MCP toolset fingerprint, which lives in
        # app.mcp_server.tools). The chain app.main -> mcp_server.asgi ->
        # mcp_server.tools -> this module makes a module-level import a
        # cycle, so it is deferred to call time; in the server process
        # app.main is already loaded and this is a dict lookup.
        from app.main import version_info
        return await version_info()

    @_translated(projects_api.list_projects)
    async def list_projects(self, team_id: str, limit: int) -> list:
        return _dump_list(await projects_api.list_projects(team_id=team_id, current_user=self._user, limit=limit))

    @_translated(projects_api.get_project)
    async def get_project(self, project_id: str) -> dict:
        return _dump(await projects_api.get_project(project_id=project_id, current_user=self._user))

    # -- revision history (CHT-1335) ------------------------------------------

    @_translated(documents_api.list_document_revisions)
    async def list_document_revisions(self, document_id: str, *, limit: int) -> list:
        return _dump_list(await documents_api.list_document_revisions(
            document_id=document_id, current_user=self._user, skip=0, limit=limit,
        ))

    @_translated(documents_api.get_document_revision)
    async def get_document_revision(self, document_id: str, version: int) -> dict:
        return _dump(await documents_api.get_document_revision(
            document_id=document_id, version=version, current_user=self._user,
        ))

    @_translated(issues_api.list_description_revisions)
    async def list_issue_description_revisions(self, issue_id: str, *, limit: int) -> list:
        return _dump_list(await issues_api.list_description_revisions(
            issue_id=issue_id, current_user=self._user, skip=0, limit=limit,
        ))

    @_translated(issues_api.get_description_revision)
    async def get_issue_description_revision(self, issue_id: str, version: int) -> dict:
        return _dump(await issues_api.get_description_revision(
            issue_id=issue_id, version=version, current_user=self._user,
        ))

    # -- inbox (CHT-1338) ------------------------------------------------------

    @_translated(inbox_api.list_inbox)
    async def list_inbox(self, team_id: str | None, *, unread: bool, limit: int) -> list:
        return _dump_list(await inbox_api.list_inbox(
            current_user=self._user, principal=get_current_mcp_principal(),
            team_id=team_id, unread=unread, skip=0, limit=limit,
        ))

    @_translated(inbox_api.mark_inbox_read)
    async def mark_inbox_read(self, entry_id: str) -> dict:
        return _dump(await inbox_api.mark_inbox_read(
            entry_id=entry_id, current_user=self._user, principal=get_current_mcp_principal(),
        ))

    @_translated(inbox_api.mark_all_inbox_read)
    async def mark_all_inbox_read(self, team_id: str | None) -> dict:
        return _dump(await inbox_api.mark_all_inbox_read(current_user=self._user, team_id=team_id))

    # -- team roster and your own profile (CHT-1982) ------------------------------

    @_translated(teams_api.team_roster)
    async def get_team_roster(self, team_id: str, *, include_idle: bool) -> list:
        return _dump_list(await teams_api.team_roster(
            team_id=team_id, current_user=self._user, principal=get_current_mcp_principal(), include_idle=include_idle,
        ))

    @_translated(users_api.update_me)
    async def update_me(self, **fields) -> dict:
        # The route refuses a built-in app's session (NotAppSession); so
        # does this, before it builds the body.
        check_not_app_session(get_current_mcp_principal())
        return _dump(await users_api.update_me(UserUpdate(**fields), self._user, None))

    @_translated(users_api.get_my_quota)
    async def get_quota(self, project_id: str | None = None) -> dict:
        return _dump(await users_api.get_my_quota(self._user, project_id))

    @_translated(users_api.get_my_pace)
    async def get_pace(self) -> dict:
        return _dump(await users_api.get_my_pace(self._user))

    @_translated(users_api.set_my_pace)
    async def set_pace(self, words: str, project_id: str | None, until) -> dict:
        pace = PaceSet(words=words, project_id=project_id, until=until)
        return _dump(await users_api.set_my_pace(pace, self._user))

    @_translated(users_api.clear_my_pace)
    async def clear_pace(self, project_id: str | None) -> dict:
        return _dump(await users_api.clear_my_pace(self._user, project_id))

    @_translated(owners_api.list_owners)
    async def list_owners(self, project_id: str) -> list:
        return _dump_list(await owners_api.list_owners(project_id, self._user))

    @_translated(owners_api.set_owner)
    async def set_owner(self, project_id: str, user_id: str, **change) -> dict:
        return _dump(await owners_api.set_owner(project_id, user_id, ProjectOwnerUpdate(**change), self._user))

    @_translated(owners_api.tell_owners)
    async def tell_owners(self, issue_id: str, files: list[str], review: bool) -> dict:
        return _dump(await owners_api.tell_owners(issue_id, ChangedFiles(files=files, review=review), self._user))

    @_translated(owners_api.clear_owner)
    async def clear_owner(self, project_id: str, user_id: str) -> None:
        await owners_api.clear_owner(project_id, user_id, self._user)

    @_translated(users_api.report_my_quota)
    async def report_quota(self, used_percent: float, resets_at, free_reset_until) -> dict:
        reading = QuotaReport(
            used_percent=used_percent, resets_at=resets_at, free_reset_until=free_reset_until,
        )
        return _dump(await users_api.report_my_quota(reading, self._user))

    @_translated(users_api.set_my_avatar)
    async def upload_avatar(self, data: bytes) -> dict:
        check_not_app_session(get_current_mcp_principal())

        async def chunks():
            yield data

        return _dump(await users_api.set_my_avatar(self._user, chunks()))

    @_translated(users_api.delete_my_avatar)
    async def delete_avatar(self) -> dict:
        check_not_app_session(get_current_mcp_principal())
        return _dump(await users_api.delete_my_avatar(self._user, None))

    @_translated(issues_api.list_team_activities)
    async def list_activities(self, team_id: str, *, limit: int, project_id) -> list:
        rows = await issues_api.list_team_activities(
            team_id=team_id, current_user=self._user, limit=limit, project_id=project_id,
        )
        return _dump_list(rows)
