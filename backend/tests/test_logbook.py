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
