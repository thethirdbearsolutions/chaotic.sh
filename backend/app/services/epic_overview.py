"""The epic-wide picture for its page (CHT-2097), put together from the
queries in `epic_progress`."""
from app.auth.reach import can_access_document
from app.oxyde_models.document import OxydeDocument
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity
from app.schemas.epic import EpicOverviewResponse, OverviewDocument
from app.services import activity_feed
from app.services.epic_progress import epic_overview_activity_ids, epic_overview_links, epic_overview_rows
from app.services.issue_responses import issues_to_responses
from app.services.principals import fill_principals
from app.utils import ensure_utc


async def of(viewer, issue, project, skip: int, limit: int) -> EpicOverviewResponse:
    """Every ticket under the issue, the documents linked to any of it, and
    a page of what happened there, for a viewer who can see the issue."""
    tickets = await epic_overview_rows(issue.id, project.id)
    # The sprint a ticket closed in comes from its budget transaction,
    # which stays with a moved ticket: one of another project's sprints is
    # left out for a caller who can't see that project (CHT-2131 review).
    _names, hidden = await activity_feed.sprint_visibility(viewer, {t.closed_in.id for t in tickets if t.closed_in})
    if hidden:
        tickets = [
            t.model_copy(update={"closed_in": None}) if t.closed_in and t.closed_in.id in hidden else t
            for t in tickets
        ]
    ticket_ids = [t.id for t in tickets]
    full = []
    for start in range(0, len(ticket_ids), 500):  # bounded IN lists
        full += await OxydeIssue.objects.filter(id__in=ticket_ids[start:start + 500]).join("creator").prefetch("labels").all()
    order = {i: n for n, i in enumerate(ticket_ids)}
    full.sort(key=lambda i: order[i.id])
    issues = [r.model_copy(update={"description": None}) for r in await issues_to_responses(full)]

    # Each document once, the issues it is linked to in tree order (the
    # epic's own first); a link does not grant access (CHT-1780).
    linked: dict[str, list[str]] = {}
    for link in await epic_overview_links(issue.id, project.id):
        linked.setdefault(link["document_id"], []).append(link["issue_id"])
    identifiers = {issue.id: issue.identifier, **{t.id: t.identifier for t in tickets}}
    docs = []
    doc_ids = list(linked)
    for start in range(0, len(doc_ids), 500):  # bounded IN lists
        docs += await OxydeDocument.objects.filter(id__in=doc_ids[start:start + 500]).join("author").all()
    docs.sort(key=lambda d: ensure_utc(d.updated_at), reverse=True)
    documents = [
        OverviewDocument(
            id=doc.id, title=doc.title, icon=doc.icon,
            author_id=doc.author and doc.author.id, author_name=doc.author and doc.author.name, updated_at=ensure_utc(doc.updated_at),
            linked_to=[identifiers[i] for i in linked[doc.id] if i in identifiers],
        )
        for doc in docs
        if await can_access_document(viewer, doc)
    ]

    page = await epic_overview_activity_ids(issue.id, project.id, skip, limit + 1)
    rows = await OxydeIssueActivity.objects.filter(id__in=page[:limit]).join("user").all() if page else []
    position = {a: n for n, a in enumerate(page)}
    rows.sort(key=lambda a: position[a.id])
    return EpicOverviewResponse(
        tickets=tickets, issues=issues, documents=await fill_principals(documents),
        activities=await activity_feed.of_issues(viewer, rows),
        more_activity=len(page) > limit,
    )
