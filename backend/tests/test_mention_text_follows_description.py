"""A description's @mention entry says what the description says now
(CHT-2502)."""
from datetime import timedelta

import pytest

from app.enums import InboxEntryKind
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.issue import OxydeIssue
from app.oxyde_models.team import OxydeTeamMember
from app.schemas.issue import IssueCommentCreate, IssueCreate, IssueUpdate
from app.services import issue_comments
from app.services.inbox_service import DESCRIPTION_GONE, _member_handle, mention_body
from app.services.issue_service import IssueService

from .test_inbox import _add_distinct_member


@pytest.fixture
async def zara(db, test_team):
    user = await _add_distinct_member(test_team.id, "Zara")
    return user, _member_handle(user.name, user.email)


@pytest.fixture
def write(test_project, test_user):
    """Create a ticket with a description, or give ``issue`` another."""
    async def write(text, issue=None):
        if issue is None:
            return await IssueService().create(
                IssueCreate(title="t", description=text), test_project, test_user.id,
            )
        issue = await OxydeIssue.objects.get(id=issue.id)
        return await IssueService().update(issue, IssueUpdate(description=text), test_user.id)

    return write


async def _bodies(user) -> list[str | None]:
    rows = await OxydeInboxEntry.objects.filter(
        recipient_user_id=user.id, kind=InboxEntryKind.MENTION,
    ).order_by("created_at").all()
    return [row.body for row in rows]


async def test_every_edit(write, zara):
    user, handle = zara
    issue = await write(f"@{handle} the password is hunter2")
    await write(f"@{handle} ask me", issue)
    assert await _bodies(user) == [f"@{handle} ask me"]
    await write("nobody in particular", issue)
    assert await _bodies(user) == ["nobody in particular"]
    await write(None, issue)
    assert await _bodies(user) == [DESCRIPTION_GONE]
    await write(f"@{handle} back", issue)
    assert await _bodies(user) == [f"@{handle} back"]


async def test_added_later_it_still_starts_at_the_mention(write, zara):
    user, handle = zara
    issue = await write("Background.\n\nMore.")
    await write(f"Background.\n\nMore.\n\n@{handle} hunter2\n", issue)
    assert await _bodies(user) == [f"@{handle} hunter2"]
    await write(f"New background.\n\nMore.\n\n@{handle} look\n\nEnd.", issue)
    assert await _bodies(user) == [f"@{handle} look\n\nEnd."]


async def test_a_long_one(write, zara):
    user, handle = zara
    issue = await write(f"@{handle} " + "long words " * 1000)
    after = f"@{handle} " + "other words " * 1000
    await write(after, issue)
    assert await _bodies(user) == [mention_body(after)]


async def test_text_put_in_front_does_not_push_the_mention_out(write, zara):
    user, handle = zara
    issue = await write(f"@{handle} look")
    front = "Background. " * 400
    await write(f"{front}\n\n@{handle} look", issue)
    assert await _bodies(user) == [f"@{handle} look"]


async def test_an_old_comment_with_the_same_words(write, zara, test_user):
    user, handle = zara
    issue = await write(f"@{handle} ping")
    await issue_comments.create_comment(issue.id, IssueCommentCreate(content=f"@{handle} ping"), test_user.id)
    await OxydeInboxEntry.objects.filter(recipient_user_id=user.id).update(comment_id=None)
    # Written at different times, as they would be.
    first = await OxydeInboxEntry.objects.filter(recipient_user_id=user.id).order_by("created_at").first()
    await OxydeInboxEntry.objects.filter(id=first.id).update(created_at=first.created_at - timedelta(minutes=1))
    await write(None, issue)
    assert await _bodies(user) == [DESCRIPTION_GONE, f"@{handle} ping"]


async def test_a_comment_with_the_same_words_a_moment_before(write, zara, test_user):
    user, handle = zara
    issue = await write("one")
    await issue_comments.create_comment(issue.id, IssueCommentCreate(content=f"@{handle} ping"), test_user.id)
    await write(f"@{handle} ping", issue)
    await write(None, issue)
    assert await _bodies(user) == [f"@{handle} ping", DESCRIPTION_GONE]


async def test_a_comment_is_left_alone(write, zara, test_user):
    user, handle = zara
    issue = await write("one")
    await issue_comments.create_comment(issue.id, IssueCommentCreate(content=f"@{handle} one"), test_user.id)
    await write("two", issue)
    # Nor one from before comments were linked.
    await OxydeInboxEntry.objects.filter(recipient_user_id=user.id).update(comment_id=None)
    await write("three", issue)
    assert await _bodies(user) == [f"@{handle} one"]


async def test_not_for_someone_who_cannot_read_it(write, zara, test_team):
    user, handle = zara
    issue = await write(f"@{handle} one")
    await OxydeTeamMember.objects.filter(team_id=test_team.id, user_id=user.id).delete()
    await write(f"@{handle} two", issue)
    assert await _bodies(user) == [DESCRIPTION_GONE]


async def test_it_stays_read_and_is_announced_once(write, zara, monkeypatch):
    from app.services.inbox_service import InboxService

    user, handle = zara
    issue = await write(f"@{handle} one")
    entry = await OxydeInboxEntry.objects.get(recipient_user_id=user.id)
    await InboxService().mark_read(entry)
    announced = []

    async def announce(self, entry, event_type="created"):
        announced.append(event_type)

    monkeypatch.setattr(InboxService, "announce", announce)
    await write(f"@{handle} two", issue)
    assert announced == ["updated"]
    assert (await OxydeInboxEntry.objects.get(id=entry.id)).read_at is not None
