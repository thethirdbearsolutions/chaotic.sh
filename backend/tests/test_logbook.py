"""An agent's logbook (CHT-2252): one principal's activity feed, with whom
each comment reached, and where each agent was last listening (presence,
held in memory)."""

from datetime import datetime, timezone

import pytest

from app.enums import TeamRole
from app.oxyde_models.team import OxydeTeamMember
from app.oxyde_models.user import OxydeUser
from app.services import presence
from app.utils.security import create_access_token, get_password_hash

pytestmark = pytest.mark.asyncio


@pytest.fixture(autouse=True)
def _fresh_presence():
    presence._reset()
    yield
    presence._reset()


def _headers(user):
    return {"Authorization": f"Bearer {create_access_token(data={'sub': user.id})}"}


async def _member(team_id, name):
    user = await OxydeUser.objects.create(
        email=f"{name.lower()}@example.com", hashed_password=get_password_hash("x"), name=name,
    )
    await OxydeTeamMember.objects.create(team_id=team_id, user_id=user.id, role=TeamRole.MEMBER)
    return user


async def _feed(client, headers, team_id, **params):
    query = "&".join(f"{k}={v}" for k, v in {"team_id": team_id, "limit": 50, **params}.items())
    r = await client.get(f"/api/issues/activities?{query}", headers=headers)
    assert r.status_code == 200, r.text
    return r.json()


async def _since():
    return datetime(2000, 1, 1, tzinfo=timezone.utc).isoformat().replace("+00:00", "Z")


async def test_user_id_keeps_one_principals_rows_with_recipients(
    client, auth_headers, agent_headers, agent_user, test_team, test_issue, test_user,
):
    zara = await _member(test_team.id, "Zara")
    r = await client.post(
        f"/api/issues/{test_issue.id}/comments", json={"content": "@zara take this"}, headers=agent_headers,
    )
    assert r.status_code in (200, 201), r.text
    await client.post(f"/api/issues/{test_issue.id}/comments", json={"content": "mine"}, headers=auth_headers)

    rows = await _feed(client, auth_headers, test_team.id, user_id=agent_user.id)
    assert rows and {row["user_id"] for row in rows} == {agent_user.id}
    commented = [row for row in rows if row["activity_type"] == "commented"]
    assert [rec["id"] for rec in commented[0]["recipients"]] == [zara.id]

    # The team feed without user_id leaves recipients empty: a poll pays nothing for them.
    everyone = await _feed(client, auth_headers, test_team.id)
    assert {row["user_id"] for row in everyone} >= {agent_user.id, test_user.id}
    assert all(row["recipients"] == [] for row in everyone)


async def test_user_id_reaches_document_rows_too(client, agent_headers, auth_headers, agent_user, test_team):
    r = await client.post(
        f"/api/teams/{test_team.id}/documents", json={"title": "Notes", "content": "x", "icon": "📓"}, headers=agent_headers,
    )
    assert r.status_code == 201, r.text
    rows = await _feed(client, auth_headers, test_team.id, user_id=agent_user.id)
    assert any(row.get("document_id") == r.json()["id"] for row in rows)


async def test_an_agents_poll_records_where_it_listens(
    client, auth_headers, agent_headers, agent_user, test_team, test_project, test_issue,
):
    await _feed(client, agent_headers, test_team.id, issue_id=test_issue.id, since=await _since())
    r = await client.get(f"/api/teams/{test_team.id}/presence", headers=auth_headers)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["server_started_at"]
    [entry] = body["entries"]
    assert entry["user_id"] == agent_user.id
    assert entry["issue_identifier"] == test_issue.identifier
    assert entry["project_key"] == test_project.key


async def test_a_project_poll_names_the_project(client, auth_headers, agent_headers, test_team, test_project):
    await _feed(client, agent_headers, test_team.id, project_id=test_project.id, since=await _since())
    [entry] = (await client.get(f"/api/teams/{test_team.id}/presence", headers=auth_headers)).json()["entries"]
    assert entry["issue_id"] is None
    assert entry["project_key"] == test_project.key


async def test_only_agents_polls_are_noted(client, auth_headers, test_team, test_issue):
    # A person reading the feed (the web dashboard, a page) is not listening anywhere.
    await _feed(client, auth_headers, test_team.id, issue_id=test_issue.id, since=await _since())
    assert (await client.get(f"/api/teams/{test_team.id}/presence", headers=auth_headers)).json()["entries"] == []


async def test_a_read_without_since_is_not_a_poll(client, auth_headers, agent_headers, test_team, test_issue):
    await _feed(client, agent_headers, test_team.id, issue_id=test_issue.id)
    assert (await client.get(f"/api/teams/{test_team.id}/presence", headers=auth_headers)).json()["entries"] == []


async def test_presence_is_per_team(client, auth_headers, agent_user, test_team):
    presence.record(agent_user.id, "another-team", issue_id=None, project_id=None)
    assert (await client.get(f"/api/teams/{test_team.id}/presence", headers=auth_headers)).json()["entries"] == []


async def test_an_issue_now_in_another_team_is_not_named(client, auth_headers, agent_user, test_team, db):
    from app.oxyde_models.issue import OxydeIssue
    from app.oxyde_models.project import OxydeProject
    from app.oxyde_models.team import OxydeTeam

    other = await OxydeTeam.objects.create(name="Other", key="OTH")
    project = await OxydeProject.objects.create(team_id=other.id, name="Elsewhere", key="ELS")
    issue = await OxydeIssue.objects.create(
        project_id=project.id, identifier="ELS-1", number=1, title="Secret", creator_id=agent_user.id,
    )
    presence.record(agent_user.id, test_team.id, issue_id=issue.id, project_id=None)
    [entry] = (await client.get(f"/api/teams/{test_team.id}/presence", headers=auth_headers)).json()["entries"]
    assert entry["issue_identifier"] is None and entry["issue_title"] is None and entry["project_key"] is None


async def test_presence_is_refused_outside_the_team(client, test_team, db):
    outsider = await OxydeUser.objects.create(
        email="out@example.com", hashed_password=get_password_hash("x"), name="Out",
    )
    r = await client.get(f"/api/teams/{test_team.id}/presence", headers=_headers(outsider))
    assert r.status_code == 403


async def test_presence_is_refused_to_a_project_scoped_agent(client, test_team, test_project, db):
    agent = await OxydeUser.objects.create(
        email="pagent@agent.local", hashed_password="", name="PAgent",
        is_agent=True, agent_project_id=test_project.id, agent_team_id=test_team.id,
    )
    r = await client.get(f"/api/teams/{test_team.id}/presence", headers=_headers(agent))
    assert r.status_code == 403


# --- PR #645 review -----------------------------------------------------------

async def _presence(client, headers, team_id):
    r = await client.get(f"/api/teams/{team_id}/presence", headers=headers)
    assert r.status_code == 200, r.text
    return r.json()["entries"]


async def test_the_logbook_shows_a_comment_as_it_is_now(client, auth_headers, agent_headers, agent_user, test_team, test_issue):
    edited = (await client.post(
        f"/api/issues/{test_issue.id}/comments", json={"content": "first draft"}, headers=agent_headers,
    )).json()
    gone = (await client.post(
        f"/api/issues/{test_issue.id}/comments", json={"content": "a secret"}, headers=agent_headers,
    )).json()
    r = await client.patch(
        f"/api/issues/{test_issue.id}/comments/{edited['id']}", json={"content": "final"}, headers=agent_headers,
    )
    assert r.status_code == 200, r.text
    r = await client.delete(f"/api/issues/{test_issue.id}/comments/{gone['id']}", headers=agent_headers)
    assert r.status_code in (200, 204), r.text

    rows = {row["comment_id"]: row for row in await _feed(client, auth_headers, test_team.id, user_id=agent_user.id)
            if row["activity_type"] == "commented"}
    assert rows[edited["id"]]["new_value"] == "final"
    assert rows[gone["id"]]["new_value"] is None


async def test_user_id_pages_across_issue_and_document_rows(client, auth_headers, agent_headers, agent_user, test_team, test_issue):
    for n in range(3):
        await client.post(f"/api/issues/{test_issue.id}/comments", json={"content": f"c{n}"}, headers=agent_headers)
        await client.post(
            f"/api/teams/{test_team.id}/documents", json={"title": f"d{n}", "content": "x", "icon": "📓"},
            headers=agent_headers,
        )
    everything = await _feed(client, auth_headers, test_team.id, user_id=agent_user.id)
    paged = []
    for skip in range(0, len(everything), 2):
        paged += await _feed(client, auth_headers, test_team.id, user_id=agent_user.id, skip=skip, limit=2)
    assert [row["id"] for row in paged] == [row["id"] for row in everything]
    assert any(row.get("document_id") for row in paged) and any(row.get("issue_id") for row in paged)


async def test_a_refused_poll_records_nothing(client, auth_headers, test_team, test_issue, db):
    from app.oxyde_models.project import OxydeProject

    other = await OxydeProject.objects.create(team_id=test_team.id, name="Other", key="OTP")
    agent = await OxydeUser.objects.create(
        email="pagent@agent.local", hashed_password="", name="PAgent",
        is_agent=True, agent_project_id=other.id, agent_team_id=test_team.id,
    )
    since = await _since()
    # Team-wide (issue without project) is refused to a project-scoped agent.
    r = await client.get(
        f"/api/issues/activities?team_id={test_team.id}&issue_id={test_issue.id}&since={since}", headers=_headers(agent),
    )
    assert r.status_code == 403
    assert await _presence(client, auth_headers, test_team.id) == []


async def test_a_project_scoped_agents_poll_records_its_project(client, auth_headers, test_team, test_project, db):
    agent = await OxydeUser.objects.create(
        email="pagent@agent.local", hashed_password="", name="PAgent",
        is_agent=True, agent_project_id=test_project.id, agent_team_id=test_team.id,
    )
    await _feed(client, _headers(agent), test_team.id, project_id=test_project.id, since=await _since())
    [entry] = await _presence(client, auth_headers, test_team.id)
    assert (entry["kind"], entry["project_key"]) == ("project", test_project.key)


async def test_a_document_poll_names_the_document(client, auth_headers, agent_headers, test_team):
    doc = (await client.post(
        f"/api/teams/{test_team.id}/documents", json={"title": "Plan", "content": "x", "icon": "📓"}, headers=agent_headers,
    )).json()
    await _feed(client, agent_headers, test_team.id, document_id=doc["id"], since=await _since())
    [entry] = await _presence(client, auth_headers, test_team.id)
    assert (entry["kind"], entry["document_title"]) == ("document", "Plan")


async def test_a_team_wide_poll_is_kind_team(client, auth_headers, agent_headers, test_team):
    await _feed(client, agent_headers, test_team.id, since=await _since())
    [entry] = await _presence(client, auth_headers, test_team.id)
    assert entry["kind"] == "team" and entry["issue_id"] is None and entry["project_id"] is None


async def test_a_deactivated_agent_is_not_listening(client, auth_headers, agent_headers, agent_user, test_team):
    await _feed(client, agent_headers, test_team.id, since=await _since())
    await OxydeUser.objects.filter(id=agent_user.id).update(is_active=False)
    assert await _presence(client, auth_headers, test_team.id) == []


async def test_presence_keeps_at_most_limit_principals(monkeypatch):
    monkeypatch.setattr(presence, "LIMIT", 3)
    for n in range(5):
        presence.record(f"u{n}", "t", issue_id=None, project_id=None)
    presence.record("u2", "t", issue_id=None, project_id=None)  # a fresh poll moves it to the back
    presence.record("u5", "t", issue_id=None, project_id=None)
    assert sorted(p.user_id for p in presence.in_team("t")) == ["u2", "u4", "u5"]


async def test_with_asked_credits_a_close_to_whoever_asked_for_it(
    client, auth_headers, agent_headers, agent_user, test_team, test_project, test_issue, test_user,
):
    """A close that waited for a review is written under whoever approved it (CHT-2785)."""
    r = await client.post(f"/api/projects/{test_project.id}/rituals", headers=auth_headers, json={
        "name": "second-look", "prompt": "Look.", "trigger": "ticket_close", "approval_mode": "review",
    })
    assert r.status_code == 201, r.text
    ritual = r.json()["id"]
    await client.patch(f"/api/issues/{test_issue.id}", json={"status": "in_progress"}, headers=agent_headers)
    blocked = await client.patch(f"/api/issues/{test_issue.id}", json={"status": "done"}, headers=agent_headers)
    assert blocked.status_code == 409, blocked.text
    r = await client.post(f"/api/rituals/{ritual}/attest-issue/{test_issue.id}", json={"note": "Looked."}, headers=agent_headers)
    assert r.status_code == 200, r.text
    r = await client.post(f"/api/rituals/{ritual}/approve-issue/{test_issue.id}", json={}, headers=auth_headers)
    assert r.status_code == 200, r.text

    def closes(rows):
        return [(row["user_id"], row["asked_by_id"]) for row in rows if row["new_value"] == "done"]

    plain = await _feed(client, auth_headers, test_team.id, user_id=agent_user.id)
    assert {row["user_id"] for row in plain} == {agent_user.id} and closes(plain) == []
    theirs = await _feed(client, auth_headers, test_team.id, user_id=agent_user.id, with_asked="true")
    assert closes(theirs) == [(test_user.id, agent_user.id)]
    # In its place by time, and pages neither repeat nor skip a row.
    assert [r["created_at"] for r in theirs] == sorted((r["created_at"] for r in theirs), reverse=True)
    pages = [await _feed(client, auth_headers, test_team.id, user_id=agent_user.id, with_asked="true", limit=1, skip=n) for n in range(len(theirs))]
    assert [r["id"] for [r] in pages] == [r["id"] for r in theirs]
    # Whoever approved it can tell that the close wasn't their own work.
    approver = await _feed(client, auth_headers, test_team.id, user_id=test_user.id, with_asked="true")
    assert closes(approver) == [(test_user.id, agent_user.id)]
    # Nobody else's feed says whose request it was.
    assert closes(await _feed(client, auth_headers, test_team.id)) == [(test_user.id, None)]
