"""Crews: people and agents called together by one name (CHT-2625)."""
import asyncio
from datetime import datetime, timedelta, timezone

import pytest

from app.oxyde_models.api_key import OxydeAPIKey
from app.oxyde_models.crew import OxydeCrew, OxydeCrewMember
from app.oxyde_models.document import OxydeDocument
from app.oxyde_models.user import OxydeUser
from app.schemas.agent import AgentCreate
from app.schemas.crew import MOST
from app.services import crew_service
from app.services.agent_service import AgentService

pytestmark = pytest.mark.asyncio


@pytest.fixture
async def birds(test_user, test_team, test_project):
    """Tern and Wren work anywhere on the team, Finch in one project."""
    made = {}
    for name, project in (("Tern", None), ("Wren", None), ("Finch", test_project.id)):
        agent, key, _ = await AgentService().create(AgentCreate(name=name), test_user, test_team.id, project)
        made[name] = (agent, {"Authorization": f"Bearer {key}"})
    return made


@pytest.fixture
def call(client, auth_headers, test_team):
    async def _call(method, path="", body=None, headers=auth_headers, status=200):
        r = await client.request(method, f"/api/teams/{test_team.id}/crews{path}", json=body, headers=headers)
        assert r.status_code == status, r.text
        return r.json() if r.content else None
    return _call


def _names(crew):
    return [p["user"]["name"] for p in crew["people"]]


async def test_an_agent_names_a_crew_and_anyone_on_the_team_finds_it(call, birds, test_project):
    ids = [birds[n][0].id for n in ("Wren", "Finch", "Wren")]
    made = await call("POST", body={"name": " Night-Watch ", "people": ids}, headers=birds["Tern"][1], status=201)
    assert made["name"] == "night-watch" and made["page"] is None and _names(made) == ["Finch", "Wren"]
    assert [(p["handle"], p["project_id"], p["asleep"], p["idle"]) for p in made["people"]] == [
        ("finch", test_project.id, False, False), ("wren", None, False, False)]
    assert await call("GET", "/NIGHT-watch", headers=birds["Finch"][1]) == made
    assert await call("GET") == [made]


async def test_a_crew_changes(call, birds, test_user):
    tern, wren = birds["Tern"][0].id, birds["Wren"][0].id
    await call("POST", body={"name": "watch", "people": [tern]}, status=201)
    assert len((await call("PATCH", "/watch", {"add": [tern, wren, test_user.id]}))["people"]) == 3
    changed = await call("PATCH", "/watch", {"name": "dawn", "remove": [tern, "nobody"]})
    assert changed["name"] == "dawn" and tern not in [p["user_id"] for p in changed["people"]]
    await call("GET", "/watch", status=404)
    # Somebody can be in two, and one name is one crew.
    await call("POST", body={"name": "dusk", "people": [wren]}, status=201)
    await call("POST", body={"name": "DUSK"}, status=409)
    await call("PATCH", "/dusk", {"name": "dawn"}, status=409)
    await call("PATCH", "/dusk", {"name": "Dusk", "add": [tern]})
    assert (await call("PATCH", "/dusk", {"name": None}))["name"] == "dusk"


async def test_what_is_refused_changes_nothing(call, birds, test_user2):
    tern = birds["Tern"][0].id
    for name in ("", "two words", "-x", "a--b", "a/b", "x" * 51):
        await call("POST", body={"name": name}, status=422)
    await call("POST", body={"name": "watch", "people": [tern, test_user2.id]}, status=400)
    assert await call("GET") == []
    await call("POST", body={"name": "watch", "people": [tern]}, status=201)
    await call("PATCH", "/watch", {"name": "dawn", "remove": [tern], "add": ["nobody"]}, status=400)
    assert _names(await call("GET", "/watch")) == ["Tern"]


async def test_no_more_than_a_room_can_call(call, birds, test_user, test_team):
    more = [(await AgentService().create(AgentCreate(name=f"Gull {n}"), test_user, test_team.id))[0].id for n in range(MOST)]
    await call("POST", body={"name": "gulls", "people": more}, status=201)
    refused = await call("PATCH", "/gulls", {"add": [birds["Tern"][0].id]}, status=400)
    assert str(MOST) in refused["detail"]


async def test_its_page_is_named_only_to_those_who_can_see_it(call, birds, test_team, test_project, test_user):
    page = await OxydeDocument.objects.create(team_id=test_team.id, author_id=test_user.id, title="How we work", content="x")
    made = await call("POST", body={"name": "watch", "page_id": page.id}, status=201)
    assert made["page"]["title"] == "How we work" and made["page"]["url"].endswith(f"/document/{page.id}")
    # Finch is confined to a project, and the page is the team's.
    hidden = await call("GET", "/watch", headers=birds["Finch"][1])
    assert (hidden["page"], hidden["page_id"], made["page_id"]) == (None, None, page.id)
    await call("PATCH", "/watch", {"page_id": page.id}, headers=birds["Finch"][1], status=403)
    await call("PATCH", "/watch", {"page_id": None}, headers=birds["Finch"][1], status=403)
    # Untouched unless it is given, and null is none.
    assert (await call("PATCH", "/watch", {"add": [test_user.id]}))["page"]["id"] == page.id
    assert (await call("PATCH", "/watch", {"page_id": None}))["page"] is None
    await call("PATCH", "/watch", {"page_id": page.id})
    await OxydeDocument.objects.filter(id=page.id).delete()
    assert (await call("GET", "/watch"))["page"] is None


async def test_who_left_shows_as_gone(call, birds, user2_in_team):
    wren = birds["Wren"][0].id
    await call("POST", body={"name": "watch", "people": [wren, birds["Tern"][0].id]}, status=201)
    await OxydeUser.objects.filter(id=wren).update(is_active=False)
    assert {p["user"]["name"]: p["handle"] for p in (await call("GET", "/watch"))["people"]} == {"Tern": "tern", "Wren": None}
    assert _names(await call("PATCH", "/watch", {"remove": [wren]})) == ["Tern"]
    # A deactivated person stays a member; a deactivated agent is off the team.
    await OxydeUser.objects.filter(id=user2_in_team.id).update(is_active=False)
    for gone in (wren, user2_in_team.id):
        await call("PATCH", "/watch", {"add": [gone]}, status=400)
    # Nor does one who was in it already look like someone to call.
    crew = await OxydeCrew.objects.get(name="watch")
    await OxydeCrewMember.objects.create(crew_id=crew.id, user_id=user2_in_team.id)
    shown = {p["user_id"]: p["handle"] for p in (await call("GET", "/watch"))["people"]}
    assert shown[user2_in_team.id] is None


async def test_only_a_person_disbands_one_and_everyone_stays(call, birds):
    tern = birds["Tern"][0].id
    await call("POST", body={"name": "watch", "people": [tern]}, status=201)
    await call("DELETE", "/watch", headers=birds["Tern"][1], status=403)
    await call("DELETE", "/watch", status=204)
    assert not await OxydeCrew.objects.all() and not await OxydeCrewMember.objects.all()
    assert await OxydeUser.objects.get_or_none(id=tern)


async def test_it_says_who_is_asleep_and_who_is_idle(client, call, test_user, test_team):
    _, key, _ = await AgentService().create(AgentCreate(name="Registrar", can_register=True), test_user, test_team.id)
    ids = {}
    for ref, session in (("app:search", "a"), ("claude-code:session:1", None)):
        r = await client.post("/api/agents/register", json={"external_ref": ref, **({"session": session} if session else {})},
                              headers={"Authorization": f"Bearer {key}"})
        assert r.status_code == 201, r.text
        ids[ref] = r.json()["agent"]["id"]
    await call("POST", body={"name": "watch", "people": list(ids.values())}, status=201)

    async def states():
        by_id = {p["user_id"]: (p["asleep"], p["idle"]) for p in (await call("GET", "/watch"))["people"]}
        return [by_id[i] for i in ids.values()]
    assert await states() == [(False, False), (False, False)]
    then = datetime.now(timezone.utc) - timedelta(days=30)
    await OxydeAPIKey.objects.filter(principal_user_id__in=list(ids.values())).update(created_at=then, last_used_at=then)
    assert await states() == [(True, False), (False, True)]


async def test_two_at_once_make_one_crew(client, auth_headers, test_team):
    made = await asyncio.gather(*(
        client.post(f"/api/teams/{test_team.id}/crews", json={"name": "watch"}, headers=auth_headers) for _ in range(4)))
    assert sorted(r.status_code for r in made) == [201, 409, 409, 409]
    assert len(await OxydeCrew.objects.all()) == 1


@pytest.mark.parametrize("meanwhile", ["disbanded", "renamed"])
async def test_a_change_that_meets_another(call, birds, monkeypatch, meanwhile):
    await call("POST", body={"name": "watch"}, status=201)
    real = crew_service.change

    async def late(crew, change_in):
        if meanwhile == "disbanded":
            await crew_service.disband(crew)
        else:
            await OxydeCrew.objects.filter(id=crew.id).update(name="dawn")
        return await real(crew, change_in)
    monkeypatch.setattr(crew_service, "change", late)
    add = {"add": [birds["Tern"][0].id]}
    if meanwhile == "disbanded":
        await call("PATCH", "/watch", add, status=404)
    else:
        changed = await call("PATCH", "/watch", add)
        assert changed["name"] == "dawn" and _names(changed) == ["Tern"]
