"""A ticket finds its owner (CHT-2457)."""
import pytest

from app.enums import TeamRole
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity
from app.oxyde_models.team import OxydeTeamMember
from app.services import issue_move_service


@pytest.fixture
async def owners(client, auth_headers, test_project, test_user):
    r = await client.patch(
        f"/api/projects/{test_project.id}/owners/{test_user.id}", headers=auth_headers, json={"builds": ["src"]})
    assert r.status_code == 200, r.text
    return test_user


@pytest.fixture
def create(client, auth_headers, test_project):
    async def _create(**fields):
        return await client.post(
            f"/api/projects/{test_project.id}/issues", headers=auth_headers, json={"title": "T", **fields})
    return _create


async def _found(client, headers, project, where):
    r = await client.get(f"/api/projects/{project.id}/issues/query", headers=headers, params={"where": where})
    assert r.status_code == 200, r.text
    return {i["identifier"] for i in r.json()["issues"]}


async def test_a_ticket_has_an_owner_who_is_not_its_assignee(client, auth_headers, create, owners, test_project):
    r = await create(owner_id=owners.id)
    assert r.status_code == 201, r.text
    ticket = r.json()
    assert (ticket["owner_id"], ticket["owner_name"], ticket["assignee_id"]) == (owners.id, owners.name, None)
    assert ticket["owner"]["id"] == owners.id
    plain = (await create()).json()
    assert plain["owner_id"] is plain["owner"] is None
    assert await _found(client, auth_headers, test_project, "owner=me") == {ticket["identifier"]}
    assert await _found(client, auth_headers, test_project, "owner=") == {plain["identifier"]}
    assert await _found(client, auth_headers, test_project, "owner!=me") == {plain["identifier"]}


async def test_changing_it_is_in_the_history(client, auth_headers, create, owners):
    ticket = (await create()).json()
    for value in (owners.id, None):
        r = await client.patch(f"/api/issues/{ticket['id']}", headers=auth_headers, json={"owner_id": value})
        assert r.status_code == 200 and r.json()["owner_id"] == value
    rows = await OxydeIssueActivity.objects.filter(issue_id=ticket["id"], field_name="owner_id").all()
    assert sorted((a.old_value or "", a.new_value or "") for a in rows) == [("", owners.id), (owners.id, "")]


async def test_only_someone_with_a_part_owns_a_ticket(client, auth_headers, create, owners, test_user2, test_project):
    for who in (test_user2.id, "nobody-by-this-id", ""):
        r = await create(owner_id=who)
        assert (r.status_code, r.json()["detail"].split(":")[0]) == (400, "Owner not found"), who
    ticket = (await create(owner_id=owners.id)).json()
    r = await client.patch(f"/api/issues/{ticket['id']}", headers=auth_headers, json={"owner_id": test_user2.id})
    assert r.status_code == 400
    # One who gave up their part keeps the tickets, and the ticket can still be saved.
    await client.delete(f"/api/projects/{test_project.id}/owners/{owners.id}", headers=auth_headers)
    r = await client.patch(f"/api/issues/{ticket['id']}", headers=auth_headers, json={"owner_id": owners.id, "title": "New"})
    assert r.status_code == 200 and r.json()["owner_id"] == owners.id


@pytest.mark.parametrize("there_too", [False, True])
async def test_a_moved_ticket_keeps_only_an_owner_of_the_new_project(
    client, auth_headers, create, owners, test_team, there_too,
):
    r = await client.post(
        f"/api/teams/{test_team.id}/projects", headers=auth_headers, json={"name": "Other", "key": "OTH"})
    assert r.status_code == 201, r.text
    if there_too:
        await client.patch(f"/api/projects/{r.json()['id']}/owners/{owners.id}", headers=auth_headers, json={"rule": "r"})
    ticket = (await create(owner_id=owners.id)).json()
    moved = await client.post(
        f"/api/issues/{ticket['id']}/move", headers=auth_headers, json={"project_id": r.json()["id"]})
    assert moved.status_code == 200, moved.text
    assert (await OxydeIssue.objects.get(id=ticket["id"])).owner_id == (owners.id if there_too else None)


async def test_someone_who_left_gets_no_tickets_and_theirs_can_still_be_listed(
    client, auth_headers, create, owners, test_user2, test_team, test_project,
):
    member = await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id, role=TeamRole.MEMBER)
    await client.patch(
        f"/api/projects/{test_project.id}/owners/{test_user2.id}", headers=auth_headers, json={"builds": ["web"]})
    ticket = (await create(owner_id=test_user2.id)).json()
    await OxydeTeamMember.objects.filter(id=member.id).delete()
    assert (await create(owner_id=test_user2.id)).status_code == 400
    for who in (test_user2.id, f'"{test_user2.name}"'):
        assert await _found(client, auth_headers, test_project, f"owner={who}") == {ticket["identifier"]}
    r = await client.get(
        f"/api/projects/{test_project.id}/issues/query", headers=auth_headers, params={"where": "owner=unassigned"})
    assert "write `owner=`" in r.json()["detail"]
    await client.delete(f"/api/projects/{test_project.id}/owners/{test_user2.id}", headers=auth_headers)
    assert await _found(client, auth_headers, test_project, f"owner={test_user2.id}") == {ticket["identifier"]}
    assert (await client.get(
        f"/api/projects/{test_project.id}/issues/query", headers=auth_headers,
        params={"where": f"assignee={test_user2.id}"})).status_code == 400


async def test_a_move_says_which_tickets_lose_their_owner(
    client, auth_headers, create, owners, test_user2, test_team, test_project, monkeypatch,
):
    """Each ticket by its own owner, and by the owner it has when it moves."""
    await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id, role=TeamRole.MEMBER)
    other = (await client.post(
        f"/api/teams/{test_team.id}/projects", headers=auth_headers, json={"name": "Other", "key": "OTH"})).json()
    for project, who in ((test_project.id, test_user2.id), (other["id"], test_user2.id)):
        await client.patch(f"/api/projects/{project}/owners/{who}", headers=auth_headers, json={"rule": "r"})
    top = (await create(owner_id=owners.id)).json()
    kept = (await create(owner_id=test_user2.id, parent_id=top["id"])).json()
    late = (await create(parent_id=top["id"])).json()

    async def move(**body):
        r = await client.post(
            f"/api/issues/{top['id']}/move", headers=auth_headers,
            json={"project_id": other["id"], "with_children": True, **body})
        assert r.status_code == 200, r.text
        return [w.split(":")[0] for w in r.json()["warnings"]]

    assert await move(dry_run=True) == [top["identifier"]]

    unchanged = issue_move_service._unchanged_since_planned

    async def set_meanwhile(*args, **kwargs):
        await OxydeIssue.objects.filter(id=late["id"]).update(owner_id=test_user2.id)
        await unchanged(*args, **kwargs)

    monkeypatch.setattr(issue_move_service, "_unchanged_since_planned", set_meanwhile)
    assert await move() == [top["identifier"]]
    assert [(await OxydeIssue.objects.get(id=i["id"])).owner_id for i in (top, kept, late)] == [
        None, test_user2.id, test_user2.id]


async def test_an_owner_is_not_set_on_a_ticket_that_moves_meanwhile(
    client, auth_headers, create, owners, test_team, monkeypatch,
):
    from app.services import issue_pointers

    other = (await client.post(
        f"/api/teams/{test_team.id}/projects", headers=auth_headers, json={"name": "Other", "key": "OTH"})).json()
    ticket = (await create()).json()
    checked = issue_pointers.owner

    async def then_move(*args):
        await checked(*args)
        r = await client.post(
            f"/api/issues/{ticket['id']}/move", headers=auth_headers, json={"project_id": other["id"]})
        assert r.status_code == 200, r.text

    monkeypatch.setattr(issue_pointers, "owner", then_move)
    r = await client.patch(f"/api/issues/{ticket['id']}", headers=auth_headers, json={"owner_id": owners.id})
    assert r.status_code == 400 and "moved" in r.json()["detail"]
    assert (await OxydeIssue.objects.get(id=ticket["id"])).owner_id is None


async def test_deleting_an_owner_leaves_their_tickets_to_nobody(client, auth_headers, create, test_team, test_project):
    agent = (await client.post(
        f"/api/teams/{test_team.id}/agents", headers=auth_headers, json={"name": "Search"})).json()
    r = await client.patch(
        f"/api/projects/{test_project.id}/owners/{agent['id']}", headers=auth_headers, json={"builds": ["src"]})
    assert r.status_code == 200, r.text
    ticket = (await create(owner_id=agent["id"])).json()
    assert (await client.delete(f"/api/agents/{agent['id']}", headers=auth_headers)).status_code == 204
    assert (await OxydeIssue.objects.get(id=ticket["id"])).owner_id is None
    assert await _found(client, auth_headers, test_project, "owner=") >= {ticket["identifier"]}
