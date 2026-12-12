"""A ticket as a channel (CHT-2245): who a comment reached is recorded
with it (CHT-2247), `for_me` wakes a lane only for its own comments and
broadcasts (CHT-2248), and `after` reads just what is new (CHT-2249)."""

import pytest

from app.enums import TeamRole
from app.oxyde_models import OxydeIssueActivity, OxydeIssueCommentRecipient
from app.oxyde_models.team import OxydeTeamMember
from app.oxyde_models.user import OxydeUser
from app.utils.security import create_access_token, get_password_hash

pytestmark = pytest.mark.asyncio


async def _member(team_id, first_name):
    user = await OxydeUser.objects.create(
        email=f"{first_name.lower()}@example.com",
        hashed_password=get_password_hash("x"),
        name=f"{first_name} Lane",
    )
    await OxydeTeamMember.objects.create(team_id=team_id, user_id=user.id, role=TeamRole.MEMBER)
    return user


def _headers(user):
    return {"Authorization": f"Bearer {create_access_token(data={'sub': user.id})}"}


async def _comment(client, headers, issue_id, content):
    r = await client.post(f"/api/issues/{issue_id}/comments", json={"content": content}, headers=headers)
    assert r.status_code in (200, 201), r.text
    return r.json()


async def _feed(client, headers, team_id, **params):
    query = "&".join(f"{k}={v}" for k, v in {"team_id": team_id, "limit": 50, **params}.items())
    r = await client.get(f"/api/issues/activities?{query}", headers=headers)
    assert r.status_code == 200, r.text
    return r.json()


@pytest.fixture
async def lanes(test_team):
    return await _member(test_team.id, "Zara"), await _member(test_team.id, "Yuri")


async def test_a_comment_records_who_it_reached(client, auth_headers, test_issue, lanes):
    zara, yuri = lanes
    c = await _comment(client, auth_headers, test_issue.id, "@zara and @yuri: look")
    rows = await OxydeIssueCommentRecipient.objects.filter(comment_id=c["id"]).all()
    assert {r.user_id for r in rows} == {zara.id, yuri.id}
    activity = await OxydeIssueActivity.objects.filter(comment_id=c["id"]).first()
    assert activity is not None and activity.new_value == "@zara and @yuri: look"


async def test_for_me_wakes_on_my_comments_and_broadcasts_only(
    client, auth_headers, test_team, test_project, test_issue, lanes,
):
    zara, yuri = lanes
    to_zara = await _comment(client, auth_headers, test_issue.id, "@zara take the read")
    to_yuri = await _comment(client, auth_headers, test_issue.id, "@yuri take the write")
    everyone = await _comment(client, auth_headers, test_issue.id, "Purser → Shoreside: hand convention")
    await client.patch(f"/api/issues/{test_issue.id}", json={"priority": "high"}, headers=auth_headers)

    got = await _feed(client, _headers(zara), test_team.id, project_id=test_project.id,
                      issue_id=test_issue.id, for_me="true")
    assert {r["comment_id"] for r in got} == {to_zara["id"], everyone["id"]}
    assert all(r["activity_type"] == "commented" for r in got)
    # The body rides in the wake, next to the cursor.
    assert {r["new_value"] for r in got} == {"@zara take the read", "Purser → Shoreside: hand convention"}

    got = await _feed(client, _headers(yuri), test_team.id, project_id=test_project.id,
                      issue_id=test_issue.id, for_me="true")
    assert {r["comment_id"] for r in got} == {to_yuri["id"], everyone["id"]}

    # Without for_me, everything, as before.
    got = await _feed(client, _headers(zara), test_team.id, issue_id=test_issue.id)
    assert {to_zara["id"], to_yuri["id"], everyone["id"]} <= {r["comment_id"] for r in got}
    assert any(r["activity_type"] != "commented" for r in got)


async def test_for_me_pages_the_filtered_rows(client, auth_headers, test_team, test_issue, lanes):
    """Filtered in SQL: a page of one is one of *my* rows, never a
    short page that ends a pager early."""
    zara, _ = lanes
    mine = []
    for i in range(3):
        mine.append((await _comment(client, auth_headers, test_issue.id, f"@zara {i}"))["id"])
        await _comment(client, auth_headers, test_issue.id, f"@yuri {i}")
    paged = []
    for skip in range(4):
        paged += [r["comment_id"] for r in await _feed(
            client, _headers(zara), test_team.id, issue_id=test_issue.id, for_me="true", skip=skip, limit=1,
        )]
    assert paged == list(reversed(mine))


async def test_a_deleted_recipient_leaves_the_comment_addressed(
    client, auth_headers, test_team, test_issue, lanes, test_user2,
):
    """SET NULL: the comment does not turn into a broadcast."""
    zara, _ = lanes
    await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id, role=TeamRole.MEMBER)
    gone = await _member(test_team.id, "Wren")
    c = await _comment(client, auth_headers, test_issue.id, "@wren only")
    await gone.delete()
    rows = await OxydeIssueCommentRecipient.objects.filter(comment_id=c["id"]).all()
    assert [r.user_id for r in rows] == [None]
    got = await _feed(client, _headers(zara), test_team.id, issue_id=test_issue.id, for_me="true")
    assert c["id"] not in {r["comment_id"] for r in got}


async def test_rows_from_before_recipients_count_as_broadcasts(client, auth_headers, test_team, test_issue, lanes):
    from oxyde import execute_raw

    zara, _ = lanes
    await _comment(client, auth_headers, test_issue.id, "@yuri old")
    await execute_raw("UPDATE issue_activities SET comment_id = NULL WHERE issue_id = ?", [test_issue.id])
    got = await _feed(client, _headers(zara), test_team.id, issue_id=test_issue.id, for_me="true")
    assert [r["new_value"] for r in got] == ["@yuri old"]


async def test_for_me_leaves_out_document_activity(client, auth_headers, test_team, test_user):
    from app.schemas.document import DocumentCreate
    from app.services.document_service import DocumentService

    await DocumentService().create(DocumentCreate(title="d", content="x"), test_team.id, test_user.id)
    assert await _feed(client, auth_headers, test_team.id, for_me="true") == []


# --- the comments cursor (CHT-2249) -----------------------------------------

async def _comments(client, headers, issue_id, **params):
    query = "&".join(f"{k}={v}" for k, v in params.items())
    r = await client.get(f"/api/issues/{issue_id}/comments?{query}", headers=headers)
    return r


async def test_after_reads_only_what_is_new_even_at_one_instant(client, auth_headers, test_issue):
    from oxyde import execute_raw

    ids = [(await _comment(client, auth_headers, test_issue.id, f"c{i}"))["id"] for i in range(5)]
    await execute_raw(
        "UPDATE issue_comments SET created_at = '2026-12-12 10:00:00.000000' WHERE issue_id = ?", [test_issue.id],
    )
    ordered = [c["id"] for c in (await _comments(client, auth_headers, test_issue.id)).json()]
    assert sorted(ordered) == ordered  # ties go by id
    seen, cursor = [], None
    for _ in range(10):  # 5 comments, 2 a page: a cursor that stalls fails, not hangs
        params = {"limit": 2, **({"after": cursor} if cursor else {})}
        page = (await _comments(client, auth_headers, test_issue.id, **params)).json()
        if not page:
            break
        seen += [c["id"] for c in page]
        cursor = page[-1]["id"]
    else:
        pytest.fail(f"the cursor never reached the end: {seen}")
    assert seen == ordered and sorted(seen) == sorted(ids)


async def test_after_must_be_a_comment_of_this_issue(client, auth_headers, test_issue, test_project):
    other = (await client.post(
        f"/api/projects/{test_project.id}/issues", json={"title": "other"}, headers=auth_headers,
    )).json()
    foreign = await _comment(client, auth_headers, other["id"], "elsewhere")
    for after in (foreign["id"], "no-such-comment"):
        r = await _comments(client, auth_headers, test_issue.id, after=after)
        assert r.status_code == 404 and r.json()["detail"] == "Comment not found"


async def test_since_keeps_comments_at_or_after_it(client, auth_headers, test_issue):
    from oxyde import execute_raw

    for i, stamp in enumerate(("09:59:59", "10:00:00", "10:00:01")):
        c = await _comment(client, auth_headers, test_issue.id, f"c{i}")
        await execute_raw(
            "UPDATE issue_comments SET created_at = ? WHERE id = ?", [f"2026-12-12 {stamp}.000000", c["id"]],
        )
    r = await _comments(client, auth_headers, test_issue.id, since="2026-12-12T10:00:00Z")
    assert [c["content"] for c in r.json()] == ["c1", "c2"]
