"""Document service for document management.

Uses Oxyde ORM (Phase 1 migration from SQLAlchemy).
"""
import logging
from datetime import datetime, timezone
from oxyde import execute_raw, IntegrityError
from app import websocket
from app.auth.authorize import authorize
from app.db.transactions import atomic

logger = logging.getLogger(__name__)
from app.oxyde_models.document import (
    OxydeDocument,
    OxydeDocumentComment,
    OxydeDocumentActivity,
    OxydeDocumentIssue,
    OxydeDocumentLabel,
    OxydeDocumentRevision,
)
from app.oxyde_models.issue import OxydeIssue
from app.oxyde_models.label import OxydeLabel
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.user import OxydeUser
from app.enums import DocumentActivityType
from app.schemas.document import (
    DocumentCommentCreate, DocumentCommentCreated, DocumentCommentResponse, DocumentCommentUpdate, DocumentCreate,
    DocumentResponse, DocumentUpdate,
)
from app.schemas.issue import LabelResponse
from app.services.notices import Deleted, Mentioned, tell, try_to_tell
from app.services.principals import fill_principals
from app.utils import ensure_utc

# The longest title the schema takes.
TITLE_MAX = 500

# Type aliases for API compatibility
Document = OxydeDocument
DocumentComment = OxydeDocumentComment
DocumentActivity = OxydeDocumentActivity
DocumentRevision = OxydeDocumentRevision


def comment_response(comment, author_name: str | None = None) -> DocumentCommentResponse:
    """Build a DocumentCommentResponse with author_name."""
    return DocumentCommentResponse(
        id=comment.id,
        document_id=comment.document_id,
        author_id=comment.author_id,
        author_name=author_name if author_name is not None else (comment.author and comment.author.name),
        content=comment.content,
        created_at=ensure_utc(comment.created_at),
        updated_at=ensure_utc(comment.updated_at),
    )


def document_response(doc, author_name: str | None = None) -> DocumentResponse:
    """Build a DocumentResponse with author_name."""
    return DocumentResponse(
        id=doc.id,
        team_id=doc.team_id,
        author_id=doc.author_id,
        author_name=author_name if author_name is not None else (doc.author and doc.author.name),
        project_id=doc.project_id,
        sprint_id=doc.sprint_id,
        title=doc.title,
        content=doc.content,
        icon=doc.icon,
        created_at=ensure_utc(doc.created_at),
        updated_at=ensure_utc(doc.updated_at),
        labels=[
            LabelResponse(
                id=label.id,
                team_id=label.team_id,
                name=label.name,
                color=label.color,
                description=label.description,
                created_at=ensure_utc(label.created_at),
            )
            for label in (doc.labels or [])
        ],
    )


async def announce(document: OxydeDocument, event: str, author_name: str | None = None) -> DocumentResponse:
    """Show a document just created or updated to whoever is looking, once
    it is saved, and return it as they see it."""
    response = await fill_principals(document_response(document, author_name))
    await websocket.broadcast_document_event(
        document.team_id, event, response.model_dump(mode="json"), project_id=document.project_id)
    return response


class DocumentService:
    """Service for document operations."""

    def __init__(self, db=None):
        # db parameter kept for API compatibility during migration.
        pass

    async def _log_activity(
        self,
        activity_type: DocumentActivityType,
        team_id: str,
        user_id: str,
        document_id: str | None = None,
        document_title: str | None = None,
        document_icon: str | None = None,
    ) -> None:
        """Log a document activity."""
        await OxydeDocumentActivity.objects.create(
            activity_type=activity_type,
            team_id=team_id,
            user_id=user_id,
            document_id=document_id,
            document_title=document_title,
            document_icon=document_icon,
        )

    async def _recorded_body(self, document: OxydeDocument) -> tuple[str, str | None]:
        """(title, content) as the newest revision recorded them, which
        the revision invariant says is what is stored; the row's own
        values when it has no revisions."""
        newest = await OxydeDocumentRevision.objects.filter(
            document_id=document.id,
        ).order_by("-version").first()
        if newest is None:
            return document.title, document.content
        return newest.title, newest.content

    async def _next_revision_version(self, document_id: str) -> int:
        """Compute the next revision number for a document.

        Revision numbers are dense and monotonic per-document. The
        UNIQUE (document_id, version) index serializes concurrent
        appends — a duplicate-key error means two writers raced, and
        the loser retries in _snapshot_revision.
        """
        latest = await OxydeDocumentRevision.objects.filter(
            document_id=document_id
        ).max("version")
        return (latest or 0) + 1

    async def _snapshot_revision(
        self,
        document: OxydeDocument,
        author_id: str | None,
    ) -> OxydeDocumentRevision:
        """Append a revision row capturing the document's current title/content.

        Runs inside the caller's atomic() block, deliberately fail-loud:
        an edit either persists together with its snapshot or the whole
        save fails visibly. A best-effort snapshot would silently gap
        the history, and the history is exactly what makes "Save again
        to overwrite" conflict resolution safe — a quiet gap there is
        worse than a retryable failed save (the editor + draft
        machinery keep the user's text on failure).

        Two concurrent writers can both read `MAX(version)=N` and both
        attempt to INSERT `version=N+1`; the UNIQUE (document_id,
        version) index serializes them and the loser raises
        IntegrityError. We retry a handful of times — each retry
        re-reads MAX and picks the next slot, which converges fast
        because the winner has already committed.

        Retrying inside the caller's still-open atomic() relies on
        SQLite not poisoning a transaction on statement failure: the
        failed INSERT is discarded and the transaction stays usable.
        Revisit if we ever move to Postgres, where an errored statement
        aborts the transaction until rollback (each attempt would need
        a savepoint).

        Revisions are uncapped and unpruned by conscious decision:
        bodies are kilobyte-scale and edits are human-paced at current
        scale, so the table stays small. Revisit if either changes.
        """
        last_error = None
        for _ in range(5):
            try:
                version = await self._next_revision_version(document.id)
                return await OxydeDocumentRevision.objects.create(
                    document_id=document.id,
                    version=version,
                    title=document.title,
                    content=document.content,
                    author_id=author_id,
                )
            except IntegrityError as e:
                last_error = e
        raise last_error

    async def create(
        self, document_in: DocumentCreate, team_id: str, author_id: str
    ) -> OxydeDocument:
        """Create a new document."""
        async with atomic():
            document = await OxydeDocument.objects.create(
                team_id=team_id,
                author_id=author_id,
                title=document_in.title,
                content=document_in.content,
                icon=document_in.icon,
                project_id=document_in.project_id,
                sprint_id=document_in.sprint_id,
            )

            await self._snapshot_revision(document, author_id)

            # Log activity (CHT-639)
            await self._log_activity(
                DocumentActivityType.CREATED,
                team_id,
                author_id,
                document_id=document.id,
                document_title=document.title,
                document_icon=document.icon,
            )

        await document.refresh()
        return await self.get_by_id(document.id)

    async def get_by_id(self, document_id: str) -> OxydeDocument | None:
        """Get document by ID."""
        return await OxydeDocument.objects.filter(
            id=document_id
        ).join("author").prefetch("labels").first()

    async def update(
        self, document: OxydeDocument, document_in: DocumentUpdate, user_id: str
    ) -> OxydeDocument:
        """Update a document."""
        update_data = document_in.model_dump(exclude_unset=True)

        # The pre-update title/content, to decide whether this edit
        # warrants a new revision row. Field updates like
        # icon/project_id/sprint_id don't change document body and don't
        # justify a new revision. Read from the newest revision, not the
        # caller's in-memory row (CHT-1340): the columns are written
        # unconditionally below, so a stale object writing the body a
        # concurrent edit had already moved away from would otherwise put
        # it back without a revision saying so.
        prev_title, prev_content = await self._recorded_body(document)

        for field, value in update_data.items():
            setattr(document, field, value)
        document.updated_at = datetime.now(timezone.utc)

        body_changed = (
            ("title" in update_data and document.title != prev_title)
            or ("content" in update_data and document.content != prev_content)
        )

        async with atomic():
            await document.save(update_fields=set(update_data.keys()) | {"updated_at"})

            if body_changed:
                await self._snapshot_revision(document, user_id)

            # Log activity (CHT-639)
            await self._log_activity(
                DocumentActivityType.UPDATED,
                document.team_id,
                user_id,
                document_id=document.id,
                document_title=document.title,
                document_icon=document.icon,
            )

        if "title" in update_data and document.title != prev_title:
            from app.services.inbox_service import InboxService
            await InboxService().touch_safely(document_id=document.id)

        await document.refresh()
        return await self.get_by_id(document.id)

    async def delete(self, document: OxydeDocument, user_id: str) -> None:
        """Delete a document."""
        async with atomic():
            # Log activity before deletion (CHT-639)
            await self._log_activity(
                DocumentActivityType.DELETED,
                document.team_id,
                user_id,
                document_id=None,  # Will be cascade deleted
                document_title=document.title,
                document_icon=document.icon,
            )
            # Manual cascade: delete child records
            await OxydeDocumentComment.objects.filter(document_id=document.id).delete()
            await OxydeDocumentIssue.objects.filter(document_id=document.id).delete()
            await OxydeDocumentLabel.objects.filter(document_id=document.id).delete()
            await OxydeDocumentActivity.objects.filter(document_id=document.id).delete()
            await OxydeDocumentRevision.objects.filter(document_id=document.id).delete()
            await document.delete()

        # Its inbox entries point at nothing now (CHT-1607).
        await try_to_tell(Deleted(document_id=document.id))

    async def list_by_team(
        self, team_id: str, skip: int = 0, limit: int = 100
    ) -> list[OxydeDocument]:
        """List documents for a team."""
        return await OxydeDocument.objects.filter(
            team_id=team_id
        ).join("author").prefetch("labels").order_by("-updated_at").offset(skip).limit(limit).all()

    async def list_by_project(
        self, project_id: str, skip: int = 0, limit: int = 100
    ) -> list[OxydeDocument]:
        """List documents for a project."""
        return await OxydeDocument.objects.filter(
            project_id=project_id
        ).join("author").prefetch("labels").order_by("-updated_at").offset(skip).limit(limit).all()

    async def list_by_sprint(
        self, sprint_id: str, skip: int = 0, limit: int = 100
    ) -> list[OxydeDocument]:
        """List documents for a sprint."""
        return await OxydeDocument.objects.filter(
            sprint_id=sprint_id
        ).join("author").prefetch("labels").order_by("-updated_at").offset(skip).limit(limit).all()

    async def search(
        self, team_id: str, query: str, skip: int = 0, limit: int = 100
    ) -> list[OxydeDocument]:
        """Search documents by title."""
        return await OxydeDocument.objects.filter(
            team_id=team_id, title__icontains=query
        ).join("author").prefetch("labels").order_by("-updated_at").offset(skip).limit(limit).all()

    async def list_filtered(
        self,
        team_id: str,
        project_id: str | None = None,
        sprint_id: str | None = None,
        search: str | None = None,
        skip: int = 0,
        limit: int = 100,
    ) -> list[OxydeDocument]:
        """List documents with composable filters (CHT-973)."""
        qs = OxydeDocument.objects.filter(team_id=team_id)
        if project_id:
            qs = qs.filter(project_id=project_id)
        if sprint_id:
            qs = qs.filter(sprint_id=sprint_id)
        if search:
            # Every word, in any order: a title is seldom remembered exactly.
            words = dict.fromkeys(search.split())
            if len(" ".join(words)) > TITLE_MAX:
                return []  # more than any title holds, and too much for one query
            for word in words:
                qs = qs.filter(title__icontains=word)
        return await qs.join("author").prefetch("labels").order_by("-updated_at").offset(skip).limit(limit).all()

    async def get_linked_issues(self, document_id: str) -> list[OxydeIssue]:
        """Issues linked to a document, with their creator and labels."""
        issue_ids = await OxydeDocumentIssue.objects.filter(
            document_id=document_id,
        ).values_list("issue_id", flat=True).all()
        return await OxydeIssue.objects.filter(
            id__in=issue_ids,
        ).join("creator").prefetch("labels").order_by("-updated_at").all()

    async def link_issue(self, document_id: str, issue_id: str) -> bool:
        """Link a document to an issue. True when a link was made, False
        when it already existed (CHT-2187: nothing to broadcast then)."""
        # Verify document and issue belong to the same team
        doc = await OxydeDocument.objects.get_or_none(id=document_id)
        if not doc:
            raise ValueError("Document or issue not found")

        issue = await OxydeIssue.objects.get_or_none(id=issue_id)
        project = issue and await OxydeProject.objects.get_or_none(id=issue.project_id)
        if not project:
            raise ValueError("Document or issue not found")

        if doc.team_id != project.team_id:
            raise ValueError("Cannot link document and issue from different teams")

        # Check if already linked
        existing = await OxydeDocumentIssue.objects.filter(
            document_id=document_id, issue_id=issue_id
        ).first()
        if existing:
            return False  # Already linked

        await OxydeDocumentIssue.objects.create(
            document_id=document_id,
            issue_id=issue_id,
        )
        return True

    async def unlink_issue(self, document_id: str, issue_id: str) -> bool:
        """Unlink a document from an issue. True when a link was removed."""
        deleted = await OxydeDocumentIssue.objects.filter(
            document_id=document_id, issue_id=issue_id
        ).delete()
        return bool(deleted)

    async def get_linked_documents_for_issue(self, issue_id: str) -> list[OxydeDocument]:
        """Get documents linked to an issue."""
        links = await OxydeDocumentIssue.objects.filter(issue_id=issue_id).all()
        if not links:
            return []
        doc_ids = [link.document_id for link in links]
        return await OxydeDocument.objects.filter(
            id__in=doc_ids
        ).join("author").prefetch("labels").order_by("-updated_at").all()

    # Label methods
    async def get_label_by_id(self, label_id: str) -> OxydeLabel | None:
        """Get label by ID."""
        return await OxydeLabel.objects.get_or_none(id=label_id)

    async def add_label(self, document_id: str, label_id: str) -> None:
        """Add a label to a document."""
        existing = await OxydeDocumentLabel.objects.filter(
            document_id=document_id, label_id=label_id
        ).first()
        if existing:
            return  # Already linked

        await OxydeDocumentLabel.objects.create(
            document_id=document_id,
            label_id=label_id,
        )

    async def remove_label(self, document_id: str, label_id: str) -> None:
        """Remove a label from a document."""
        await OxydeDocumentLabel.objects.filter(
            document_id=document_id, label_id=label_id
        ).delete()

    # Comment methods
    async def post_comment(
        self, document: OxydeDocument, comment_in: DocumentCommentCreate, author: OxydeUser,
    ) -> DocumentCommentCreated:
        """Comment on a document ``author`` can see, once their credential's
        policy allows it, and show it to whoever is looking. The answer's
        `warnings` names each @handle that reached nobody (CHT-1735)."""
        await authorize("doc.comment", document)
        warnings: list[str] = []
        comment = await self.create_comment(document.id, comment_in, author.id, warnings=warnings)
        response = await fill_principals(DocumentCommentCreated(
            **comment_response(comment, author_name=author.name).model_dump(), warnings=warnings,
        ))
        # The warnings are the author's alone.
        await websocket.broadcast_comment_event(
            document.team_id, "created", response.model_dump(mode="json", exclude={"warnings"}),
            project_id=document.project_id,
        )
        return response

    async def create_comment(
        self, document_id: str, comment_in: DocumentCommentCreate, author_id: str,
        *, warnings: list[str] | None = None,
    ) -> OxydeDocumentComment:
        """Save a comment on a document, asking nothing and showing it to
        nobody: `post_comment` does. `warnings`, when given, receives
        the author's @mention warnings (CHT-1735). As for an issue's
        comment, it is saved with everyone it mentions told, or not at all
        (CHT-2427)."""
        from app.services.inbox_service import InboxService
        from app.services.user_service import UserService

        # Get the document to access team_id for activity logging
        document = await self.get_by_id(document_id)
        author = await UserService().get_by_id(author_id) if document else None
        recipient_ids: list[str] = []
        mention_warnings: list[str] = []
        if author is not None:
            # Before the transaction: every other writer waits for that.
            # (With an Idempotency-Key the request already is one.)
            recipient_ids, mention_warnings = await InboxService().resolve_mentions(
                content=comment_in.content, team_id=document.team_id, author=author,
                project_id=document.project_id,
            )

        async with atomic():
            comment = await OxydeDocumentComment.objects.create(
                document_id=document_id,
                author_id=author_id,
                content=comment_in.content,
            )

            # Log activity (CHT-677)
            if document:
                await self._log_activity(
                    DocumentActivityType.COMMENTED,
                    document.team_id,
                    author_id,
                    document_id=document.id,
                    document_title=document.title,
                    document_icon=document.icon,
                )
            if author is not None:
                await tell(Mentioned(
                    text=comment_in.content, to=recipient_ids, by=author, team_id=document.team_id, document=document,
                    comment_id=comment.id,
                ))

        await comment.refresh()
        if warnings is not None:
            warnings.extend(mention_warnings)

        return await self.get_comment_by_id(comment.id)

    async def get_comment_by_id(self, comment_id: str) -> OxydeDocumentComment | None:
        """Get comment by ID."""
        return await OxydeDocumentComment.objects.filter(
            id=comment_id
        ).join("author").first()

    async def update_comment(
        self, comment: OxydeDocumentComment, comment_in: DocumentCommentUpdate
    ) -> OxydeDocumentComment:
        """Update a comment, and what the inboxes of those it mentions show."""
        from app.services.inbox_service import InboxService

        async with atomic():
            await InboxService().reword_mentions(comment, comment_in.content)
            comment.content = comment_in.content
            comment.updated_at = datetime.now(timezone.utc)
            await comment.save(update_fields={"content", "updated_at"})
        await comment.refresh()
        # Re-fetch with author
        return await self.get_comment_by_id(comment.id)

    async def delete_comment(self, comment: OxydeDocumentComment) -> None:
        """Delete a comment. The inbox entries of those it mentions stay,
        without the text."""
        from app.services.inbox_service import InboxService

        async with atomic():
            await InboxService().reword_mentions(comment, None)
            await comment.delete()

    async def list_comments(
        self, document_id: str, skip: int = 0, limit: int = 100
    ) -> list[OxydeDocumentComment]:
        """List comments for a document."""
        return await OxydeDocumentComment.objects.filter(
            document_id=document_id
        ).join("author").order_by("created_at").offset(skip).limit(limit).all()

    async def list_team_comments(
        self, team_id: str, skip: int = 0, limit: int = 50, project_id: str | None = None
    ) -> list[tuple]:
        """List recent document comments for a team.

        Returns list of (comment, document) tuples so the caller can
        access document.title and document.icon.
        """
        # raw: a join along a plain id column, which the ORM knows no relation for
        rows = await execute_raw(
            "SELECT dc.id, dc.document_id FROM document_comments dc "
            "JOIN documents d ON dc.document_id = d.id "
            "WHERE d.team_id = ? "
            + ("AND d.project_id = ? " if project_id else "")
            + "ORDER BY dc.created_at DESC LIMIT ? OFFSET ?",
            [team_id, *([project_id] if project_id else []), limit, skip],
        )
        if not rows:
            return []

        comment_ids = [r["id"] for r in rows]
        doc_ids = list({r["document_id"] for r in rows})

        comments = await OxydeDocumentComment.objects.filter(
            id__in=comment_ids,
        ).join("author").order_by("-created_at").all()

        docs = await OxydeDocument.objects.filter(id__in=doc_ids).all()
        doc_map = {d.id: d for d in docs}

        return [(c, doc_map.get(c.document_id)) for c in comments]

    async def list_revisions(
        self, document_id: str, skip: int = 0, limit: int = 100
    ) -> list[OxydeDocumentRevision]:
        """List revisions for a document, newest first."""
        return await OxydeDocumentRevision.objects.filter(
            document_id=document_id
        ).join("author").order_by("-version").offset(skip).limit(limit).all()

    async def get_revision(
        self, document_id: str, version: int
    ) -> OxydeDocumentRevision | None:
        """Get a single revision by document_id + version."""
        return await OxydeDocumentRevision.objects.filter(
            document_id=document_id, version=version
        ).join("author").first()

    async def list_team_activities(
        self, team_id: str, skip: int = 0, limit: int = 50, project_id: str | None = None,
        *, document_id: str | None = None, since: datetime | None = None,
        user_id: str | None = None,
    ) -> list[OxydeDocumentActivity]:
        """List document activities for a team, newest first.

        Optionally narrowed to a project, to one document, to rows
        created at or after ``since`` (what a `chaotic await` poll asks
        for, CHT-2244), and to one principal's rows (``user_id``: an
        agent's logbook, CHT-2252).
        """
        filters: dict = {"team_id": team_id}
        if project_id:
            # Scope through the joined document in SQL. This used to load
            # every document in the project, bodies included, to collect
            # their ids, on every `await` poll (CHT-2242).
            filters["document__project_id"] = project_id
        if document_id:
            filters["document_id"] = document_id
        if since is not None:
            filters["created_at__gte"] = since
        if user_id:
            filters["user_id"] = user_id
        return await OxydeDocumentActivity.objects.filter(
            **filters,
        ).join("user", "document").order_by("-created_at", "-id").offset(skip).limit(limit).all()
