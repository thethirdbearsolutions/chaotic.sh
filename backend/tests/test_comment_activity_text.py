"""CHT-2255: the activity feed holds no text a comment no longer has."""
from datetime import timedelta

import pytest_asyncio

from app.oxyde_models.issue import OxydeIssueActivity, OxydeIssueComment


@pytest_asyncio.fixture
async def comments(client, test_issue, auth_headers):
    """post(text) -> comment id, and the ticket's comments URL."""
    url = f"/api/issues/{test_issue.id}/comments"

    async def post(text):
        r = await client.post(url, json={"content": text}, headers=auth_headers)
        assert r.status_code == 201, r.text
        return r.json()["id"]
    post.url = url
    return post


async def _feed(client, issue, headers):
    r = await client.get(f"/api/issues/{issue.id}/activities", headers=headers)
    assert r.status_code == 200, r.text
    return [a["new_value"] for a in r.json() if a["activity_type"] == "commented"]


async def test_a_deleted_comment_leaves_its_row_without_the_text(client, comments, test_issue, auth_headers):
    secret = await comments("password: hunter2")
    await comments("password: hunter2")  # the same words in another comment stay
    assert (await client.delete(f"{comments.url}/{secret}", headers=auth_headers)).status_code == 204
    assert sorted(await _feed(client, test_issue, auth_headers), key=str) == [None, "password: hunter2"]


async def test_an_edited_comment_shows_as_it_is_now(client, comments, test_issue, auth_headers):
    one = await comments("frist")
    for text in ("first", "First."):
        r = await client.patch(f"{comments.url}/{one}", json={"content": text}, headers=auth_headers)
        assert r.status_code == 200
    assert await _feed(client, test_issue, auth_headers) == ["First."]


async def test_a_row_from_before_rows_named_their_comment(client, comments, test_issue, auth_headers):
    first, second = await comments("+1"), await comments("+1")
    await OxydeIssueActivity.objects.filter(comment_id=first).update(comment_id=None, field_name="first")
    await OxydeIssueActivity.objects.filter(comment_id=second).update(comment_id=None, field_name="second")
    await client.delete(f"{comments.url}/{second}", headers=auth_headers)
    rows = await OxydeIssueActivity.objects.filter(issue_id=test_issue.id, field_name__in=["first", "second"]).all()
    assert {r.field_name: r.new_value for r in rows} == {"first": "+1", "second": None}


async def test_an_old_row_whose_comment_was_edited_before_the_fix(client, comments, test_issue, auth_headers):
    """Found by when it was written: another comment has the text now."""
    secret = await comments("SECRET")
    await comments("+1")
    await OxydeIssueActivity.objects.filter(issue_id=test_issue.id).update(comment_id=None)
    await OxydeIssueComment.objects.filter(id=secret).update(content="+1")
    assert (await client.delete(f"{comments.url}/{secret}", headers=auth_headers)).status_code == 204
    assert sorted(await _feed(client, test_issue, auth_headers), key=str) == ["+1", None]


async def test_a_comment_with_no_row_touches_no_other(client, comments, test_issue, auth_headers):
    one = await comments("mine")
    await OxydeIssueActivity.objects.filter(comment_id=one).update(comment_id=None)
    row = await OxydeIssueComment.objects.get(id=one)
    await OxydeIssueComment.objects.filter(id=one).update(created_at=row.created_at - timedelta(minutes=1))
    assert (await client.delete(f"{comments.url}/{one}", headers=auth_headers)).status_code == 204
    assert await _feed(client, test_issue, auth_headers) == ["mine"]


async def test_both_or_neither(client, comments, test_issue, auth_headers, monkeypatch):
    """The row keeps its text if the comment could not be deleted."""
    one = await comments("still here")

    async def refuse(self):
        raise RuntimeError("no")
    monkeypatch.setattr(OxydeIssueComment, "delete", refuse)
    try:
        await client.delete(f"{comments.url}/{one}", headers=auth_headers)
    except RuntimeError:
        pass
    assert await _feed(client, test_issue, auth_headers) == ["still here"]
