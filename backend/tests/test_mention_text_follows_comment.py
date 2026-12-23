"""A mention's inbox entry says what its comment says now (CHT-2386)."""
from datetime import datetime, timezone

import pytest

from app.enums import InboxEntryKind
from app.oxyde_models.document import OxydeDocument
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.issue import OxydeIssue
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.team import OxydeTeamMember
from app.oxyde_models.user import OxydeUser
from app.schemas.document import DocumentCommentCreate, DocumentCommentUpdate
from app.schemas.issue import IssueCommentCreate, IssueCommentUpdate
from app.services.document_service import DocumentService
from app.services.inbox_service import COMMENT_GONE, MENTION_BODY_LIMIT, InboxService, _member_handle
from app.services.issue_service import IssueService

from .test_inbox import _add_distinct_member

SECRET = "the password is hunter2"


@pytest.fixture
async def zara(db, test_team):
    user = await _add_distinct_member(test_team.id, "Zara")
    return user, _member_handle(user.name, user.email)


@pytest.fixture(params=["issue", "document"])
async def thread(request, test_team, test_issue, test_user):
    """(post, edit, delete) for comments on a ticket, then on a document."""
    if request.param == "issue":
        service, about, create, update = IssueService(), test_issue, IssueCommentCreate, IssueCommentUpdate
    else:
        about = await OxydeDocument.objects.create(team_id=test_team.id, author_id=test_user.id, title="Notes")
        service, create, update = DocumentService(), DocumentCommentCreate, DocumentCommentUpdate

    async def post(text):
        return await service.create_comment(about.id, create(content=text), test_user.id)

    async def edit(comment, text):
        return await service.update_comment(await service.get_comment_by_id(comment.id), update(content=text))

    async def delete(comment):
        await service.delete_comment(await service.get_comment_by_id(comment.id))

    return post, edit, delete


async def _bodies(user) -> list[str | None]:
    rows = await OxydeInboxEntry.objects.filter(
        recipient_user_id=user.id, kind=InboxEntryKind.MENTION,
    ).order_by("created_at").all()
    return [row.body for row in rows]


async def test_deleted(thread, zara):
    post, _, delete = thread
    user, handle = zara
    await delete(await post(f"@{handle} {SECRET}"))
    # Still there, so they know somebody turned to them.
    assert await _bodies(user) == [COMMENT_GONE]


async def test_edited_then_deleted(thread, zara):
    post, edit, delete = thread
    user, handle = zara
    comment = await post(f"@{handle} {SECRET}")
    await edit(comment, f"@{handle} ask me for it")
    assert await _bodies(user) == [f"@{handle} ask me for it"]
    await delete(comment)
    assert await _bodies(user) == [COMMENT_GONE]


async def test_a_long_one(thread, zara):
    post, _, delete = thread
    user, handle = zara
    comment = await post(f"@{handle} " + "word " * MENTION_BODY_LIMIT)
    assert (await _bodies(user))[0].endswith("…")
    await delete(comment)
    assert await _bodies(user) == [COMMENT_GONE]


async def test_the_same_words_twice(thread, zara):
    post, edit, _ = thread
    user, handle = zara
    first = await post(f"@{handle} ping")
    await post(f"@{handle} ping")
    await edit(first, f"@{handle} never mind")
    assert await _bodies(user) == [f"@{handle} never mind", f"@{handle} ping"]


async def test_an_edit_read_before_another_landed(thread, zara, monkeypatch):
    """Both requests loaded the comment before either wrote."""
    post, edit, delete = thread
    user, handle = zara
    comment = await post(f"@{handle} {SECRET}")
    await edit(comment, f"@{handle} two")
    service = InboxService()
    await service.reword_mentions(comment, None)  # still the first text
    assert await _bodies(user) == [COMMENT_GONE]


async def test_the_new_text_is_not_sent_to_someone_who_cannot_read_it(thread, zara, test_team):
    """Mentioned while a member, and gone when the comment is edited."""
    post, edit, _ = thread
    user, handle = zara
    comment = await post(f"@{handle} one")
    await OxydeTeamMember.objects.filter(team_id=test_team.id, user_id=user.id).delete()
    await edit(comment, f"@{handle} two")
    assert await _bodies(user) == [COMMENT_GONE]


async def test_nor_to_an_agent_whose_project_it_left(thread, zara, test_user, test_team, test_project):
    post, edit, _ = thread
    agent = await OxydeUser.objects.create(
        name="Helper", email="helper@agent.local", hashed_password="x", is_agent=True, parent_user_id=test_user.id,
        agent_team_id=test_team.id, agent_project_id=test_project.id,
    )
    comment = await post(f"@{zara[1]} for now")
    model, about = (OxydeIssue, comment.issue_id) if hasattr(comment, "issue_id") else (OxydeDocument, comment.document_id)
    await model.objects.filter(id=about).update(project_id=test_project.id)
    comment = await post("@Helper one")
    assert await _bodies(agent) == ["@Helper one"]
    elsewhere = await OxydeProject.objects.create(team_id=test_team.id, name="Other", key="OTH")
    await model.objects.filter(id=about).update(project_id=elsewhere.id)
    await edit(comment, "@Helper two")
    assert await _bodies(agent) == [COMMENT_GONE]


@pytest.mark.parametrize("cut", [None, 280])
async def test_an_entry_from_before_the_link(thread, zara, cut):
    post, _, delete = thread
    user, handle = zara
    text = f"@{handle} " + "long " * 100
    comment = await post(text)
    await OxydeInboxEntry.objects.filter(recipient_user_id=user.id).update(comment_id=None, body=text[:cut])
    await delete(comment)
    assert await _bodies(user) == [COMMENT_GONE]


async def test_others_from_the_same_moment_keep_theirs(thread, zara):
    post, _, delete = thread
    user, handle = zara
    plain = await post("nobody is named here")
    first = await post(f"@{handle} first")
    await post(f"@{handle} second")
    await delete(plain)
    assert await _bodies(user) == [f"@{handle} first", f"@{handle} second"]
    await delete(first)
    assert await _bodies(user) == [COMMENT_GONE, f"@{handle} second"]


async def test_a_synced_inbox_hears_of_it_and_nobody_is_told_again(thread, zara, monkeypatch):
    from app import websocket
    post, edit, _ = thread
    user, handle = zara
    comment = await post(f"@{handle} one")
    await OxydeInboxEntry.objects.filter(recipient_user_id=user.id).update(read_at=datetime.now(timezone.utc))
    before = await OxydeInboxEntry.objects.get(recipient_user_id=user.id)
    events, pushed = [], []

    async def event(team_id, event_type, data, **kwargs):
        events.append(event_type)

    async def push(self, entries, actor_id=None):
        pushed.extend(entries)

    monkeypatch.setattr(websocket, "broadcast_inbox_event", event)
    monkeypatch.setattr(InboxService, "push", push)
    await edit(comment, f"@{handle} two")
    after = await OxydeInboxEntry.objects.get(recipient_user_id=user.id)
    assert after.updated_at > before.updated_at and after.read_at == before.read_at
    assert (events, pushed) == (["updated"], [])
