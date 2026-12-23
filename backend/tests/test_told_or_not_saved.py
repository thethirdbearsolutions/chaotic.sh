"""A comment, an assignment or a request for approval is saved with its
inbox entries or not at all (CHT-2427): the sender never gets a success
for something the person it was for was not told."""
import pytest

from app.enums import InboxEntryKind
from app.oxyde_models.document import OxydeDocument, OxydeDocumentComment
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.issue import (
    OxydeIssue, OxydeIssueActivity, OxydeIssueComment, OxydeIssueDescriptionRevision,
)
from app.oxyde_models.ritual import OxydeRitualAttestation, OxydeRitualRejection
from app.oxyde_models.issue import OxydeTicketLimbo
from app.schemas.document import DocumentCommentCreate
from app.schemas.issue import IssueCommentCreate, IssueCreate, IssueUpdate
from app.services.document_service import DocumentService
from app.services.inbox_service import _member_handle
from app.services.issue_service import IssueService, TicketRitualsError
from app.services.ritual_service import RitualService

from .test_inbox import _add_distinct_member
from .test_ritual_reject import agent, owner  # noqa: F401 -- fixtures


class InboxDown(Exception):
    pass


@pytest.fixture
def inbox_down(monkeypatch):
    """A context in which no inbox entry can be written."""
    class Down:
        def __enter__(self):
            async def refuse(*args, **kwargs):
                raise InboxDown
            self.patch = pytest.MonkeyPatch()
            self.patch.setattr(OxydeInboxEntry.objects, "create", refuse)

        def __exit__(self, *exc):
            self.patch.undo()

    return Down()


@pytest.fixture
async def zara(db, test_team):
    user = await _add_distinct_member(test_team.id, "Zara")
    return user, _member_handle(user.name, user.email)


async def _told(user_id, kind) -> int:
    return await OxydeInboxEntry.objects.filter(recipient_user_id=user_id, kind=kind.name).count()


async def test_a_comment(test_issue, test_user, zara, inbox_down):
    user, handle = zara
    say = IssueCommentCreate(content=f"@{handle} can you look?")
    warnings: list[str] = []
    with inbox_down, pytest.raises(InboxDown):
        await IssueService().create_comment(test_issue.id, say, test_user.id, warnings=warnings)
    assert await OxydeIssueComment.objects.count() == 0
    assert await OxydeIssueActivity.objects.filter(issue_id=test_issue.id).count() == 0

    await IssueService().create_comment(test_issue.id, say, test_user.id)
    assert await OxydeIssueComment.objects.count() == 1
    assert await _told(user.id, InboxEntryKind.MENTION) == 1


async def test_a_document_comment(test_team, test_user, zara, inbox_down):
    user, handle = zara
    document = await OxydeDocument.objects.create(team_id=test_team.id, author_id=test_user.id, title="Notes")
    say = DocumentCommentCreate(content=f"@{handle} can you look?")
    with inbox_down, pytest.raises(InboxDown):
        await DocumentService().create_comment(document.id, say, test_user.id)
    assert await OxydeDocumentComment.objects.count() == 0

    await DocumentService().create_comment(document.id, say, test_user.id)
    assert await _told(user.id, InboxEntryKind.MENTION) == 1


@pytest.mark.parametrize("how", ["assigned", "mentioned"])
async def test_a_new_issue(test_project, test_user, zara, inbox_down, how):
    user, handle = zara
    new = IssueCreate(title="New", **({"assignee_id": user.id} if how == "assigned" else {"description": f"@{handle}"}))
    with inbox_down, pytest.raises(InboxDown):
        await IssueService().create(new, test_project, test_user.id)
    assert await OxydeIssue.objects.count() == 0

    await IssueService().create(new, test_project, test_user.id)
    kind = InboxEntryKind.ASSIGNMENT if how == "assigned" else InboxEntryKind.MENTION
    assert await _told(user.id, kind) == 1


@pytest.mark.parametrize("how", ["assigned", "mentioned"])
async def test_an_edited_issue(test_issue, test_user, zara, inbox_down, how):
    user, handle = zara
    edit = IssueUpdate(**({"assignee_id": user.id} if how == "assigned" else {"description": f"@{handle}"}))
    before = await IssueService().get_by_id(test_issue.id)
    revisions = await OxydeIssueDescriptionRevision.objects.filter(issue_id=test_issue.id).count()
    with inbox_down, pytest.raises(InboxDown):
        await IssueService().update(await IssueService().get_by_id(test_issue.id), edit, test_user.id)
    after = await IssueService().get_by_id(test_issue.id)
    assert (after.assignee_id, after.description) == (before.assignee_id, before.description)
    assert await OxydeIssueDescriptionRevision.objects.filter(issue_id=test_issue.id).count() == revisions

    await IssueService().update(after, edit, test_user.id)
    kind = InboxEntryKind.ASSIGNMENT if how == "assigned" else InboxEntryKind.MENTION
    assert await _told(user.id, kind) == 1


async def _close(issue, user_id):
    await IssueService().update(
        await IssueService().get_by_id(issue.id), IssueUpdate(status="done"), user_id, is_human_request=False,
    )


async def test_a_gate_request(test_issue, agent, owner, gate_close_ritual, inbox_down):  # noqa: F811
    with inbox_down, pytest.raises(InboxDown):
        await _close(test_issue, agent.id)
    assert await OxydeTicketLimbo.objects.count() == 0

    # Asked again, it asks: no blocker was left to pass for a request.
    with pytest.raises(TicketRitualsError):
        await _close(test_issue, agent.id)
    assert await _told(owner.id, InboxEntryKind.GATE_PENDING) == 1


async def test_an_attestation_that_needs_review(test_issue, agent, owner, review_close_ritual, inbox_down):  # noqa: F811
    async def attest():
        await RitualService().attest_for_issue(
            ritual=review_close_ritual, issue_id=test_issue.id, user_id=agent.id, note="done",
        )

    with inbox_down, pytest.raises(InboxDown):
        await attest()
    assert await OxydeRitualAttestation.objects.count() == 0

    await attest()
    assert await _told(owner.id, InboxEntryKind.REVIEW_REQUESTED) == 1


@pytest.mark.parametrize("answer", ["approved with a note", "rejected"])
async def test_the_answer_to_a_review(
    test_issue, agent, owner, review_close_ritual, inbox_down, answer,  # noqa: F811
):
    rituals = RitualService()
    attestation = await rituals.attest_for_issue(
        ritual=review_close_ritual, issue_id=test_issue.id, user_id=agent.id, note="done",
    )

    async def decide():
        if answer == "rejected":
            await rituals.reject_for_issue(review_close_ritual, test_issue.id, owner.id, "not yet")
        else:
            row = await OxydeRitualAttestation.objects.get(id=attestation.id)
            await rituals.approve_for_issue(row, owner.id, note="option two")

    with inbox_down, pytest.raises(InboxDown):
        await decide()
    row = await OxydeRitualAttestation.objects.get(id=attestation.id)
    assert row.approved_at is None and await OxydeRitualRejection.objects.count() == 0
    # Still waiting on whoever decides it.
    assert await OxydeInboxEntry.objects.filter(
        kind=InboxEntryKind.REVIEW_REQUESTED.name, recipient_user_id=owner.id, resolved_at=None,
    ).count() == 1

    await decide()
    kind = InboxEntryKind.GATE_REJECTED if answer == "rejected" else InboxEntryKind.REVIEW_APPROVED
    assert await _told(agent.id, kind) == 1


async def test_nothing_is_announced_for_what_was_not_saved(test_issue, test_user, zara, monkeypatch):
    """The live event and the push wait for the commit, so a comment that
    fails after its entries were written announces none of them."""
    from app import websocket
    from app.services import push_sender

    user, handle = zara
    sent = []

    async def record(*args, **kwargs):
        sent.append(args)

    monkeypatch.setattr(websocket, "broadcast_inbox_event", record)
    monkeypatch.setattr(push_sender, "_flush_created", record)
    monkeypatch.setattr("app.services.inbox_service.MAX_MENTION_RECIPIENTS", 2)
    second = await _add_distinct_member((await _team(test_issue)), "Yuri")
    real, calls = OxydeInboxEntry.objects.create, []

    async def second_fails(**kwargs):
        calls.append(kwargs)
        if len(calls) == 2:
            raise InboxDown
        return await real(**kwargs)

    monkeypatch.setattr(OxydeInboxEntry.objects, "create", second_fails)
    say = IssueCommentCreate(content=f"@{handle} @{_member_handle(second.name, second.email)} hello")
    with pytest.raises(InboxDown):
        await IssueService().create_comment(test_issue.id, say, test_user.id)
    assert len(calls) == 2 and sent == []

    await IssueService().create_comment(test_issue.id, say, test_user.id)
    assert await _told(user.id, InboxEntryKind.MENTION) == 1
    assert len(sent) == 3  # an event each, one push batch


async def _team(issue) -> str:
    from app.oxyde_models.project import OxydeProject

    return (await OxydeProject.objects.get(id=issue.project_id)).team_id
