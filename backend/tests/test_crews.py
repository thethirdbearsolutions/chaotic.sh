"""Crews: people and agents called together by one name (CHT-2625)."""
import asyncio
from datetime import datetime, timedelta, timezone

import pytest

from app.enums import ActivityType
from app.oxyde_models.api_key import OxydeAPIKey
from app.oxyde_models.crew import OxydeCrew, OxydeCrewMember
from app.oxyde_models.document import OxydeDocument
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity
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


# ---- what a crew has done (CHT-2802) ----

@pytest.fixture
def ticket(client, auth_headers, test_project):
    async def _ticket(title, project=None, **fields):
        r = await client.post(f"/api/projects/{project or test_project.id}/issues", headers=auth_headers, json={"title": title, **fields})
        assert r.status_code == 201, r.text
        return r.json()["id"]
    return _ticket


@pytest.fixture
def move(client):
    async def _move(issue_id, headers, *statuses, status=200, **fields):
        for to in statuses:
            r = await client.patch(f"/api/issues/{issue_id}", headers=headers, json={"status": to, **fields})
            assert r.status_code == status, r.text
    return _move


async def test_what_a_crew_did_is_whoever_did_it_not_whoever_has_it(call, birds, ticket, move, test_user, auth_headers):
    tern, wren = birds["Tern"], birds["Wren"]
    await call("POST", body={"name": "watch", "people": [tern[0].id]}, status=201)
    assert await call("GET", "/watch/work") == {"started": [], "finished": []}
    mine, given, wrens, taken, epic = [
        await ticket("Tern does it"), await ticket("Tern did it for Wren", assignee_id=wren[0].id), await ticket("Wren did it"),
        await ticket("Tern has it now", assignee_id=tern[0].id), await ticket("A goal", issue_type="epic")]
    await move(mine, tern[1], "in_progress")
    await move(given, tern[1], "in_progress", "done")
    await move(wrens, wren[1], "in_progress", "done")
    await move(taken, auth_headers, "in_progress")
    await move(epic, tern[1], "done")
    work = await call("GET", "/watch/work")
    assert {(s["issue_id"], s["user_id"]) for s in work["started"]} == {(mine, tern[0].id), (taken, test_user.id)}
    assert [(f["issue_id"], f["user_id"], f["approver_ids"]) for f in work["finished"]] == [(given, tern[0].id, [])]
    # Reopened and finished by somebody else, it's theirs.
    await move(given, wren[1], "in_progress", "done")
    assert (await call("GET", "/watch/work"))["finished"] == []
    # Nobody in it did nothing.
    await call("POST", body={"name": "empty"}, status=201)
    assert await call("GET", "/empty/work") == {"started": [], "finished": []}
    await call("GET", "/nobody/work", status=404)


async def test_a_close_that_waited_is_the_askers_and_says_who_approved(call, client, birds, ticket, move, test_user, test_project, auth_headers):
    tern = birds["Tern"]
    await call("POST", body={"name": "watch", "people": [tern[0].id]}, status=201)
    await call("POST", body={"name": "desk", "people": [test_user.id]}, status=201)
    r = await client.post(f"/api/projects/{test_project.id}/rituals", headers=auth_headers, json={
        "name": "second-look", "prompt": "Look.", "trigger": "ticket_close", "approval_mode": "review"})
    ritual = r.json()["id"]
    it = await ticket("Needs a look")
    await move(it, tern[1], "in_progress")
    await move(it, tern[1], "done", status=409)
    for path, headers, body in (("attest-issue", tern[1], {"note": "Looked."}), ("approve-issue", auth_headers, {})):
        r = await client.post(f"/api/rituals/{ritual}/{path}/{it}", headers=headers, json=body)
        assert r.status_code == 200, r.text
    [done] = (await call("GET", "/watch/work"))["finished"]
    assert (done["issue_id"], done["user_id"], done["approver_ids"]) == (it, tern[0].id, [test_user.id])
    assert (await call("GET", "/desk/work"))["finished"] == []
    # From before a close said whose it was, it's nobody's.
    row = await OxydeIssueActivity.objects.filter(issue_id=it, new_value="done").first()
    row.asked_by_id = None
    await row.save(update_fields=["asked_by_id"])
    assert (await call("GET", "/watch/work"))["finished"] == (await call("GET", "/desk/work"))["finished"] == []


async def test_old_work_counts_for_as_long_as_its_goal_is_open(call, birds, ticket, move, auth_headers):
    tern = birds["Tern"]
    await call("POST", body={"name": "watch", "people": [tern[0].id]}, status=201)
    goal = await ticket("A goal", issue_type="epic")
    under, alone = await ticket("For the goal", parent_id=goal), await ticket("By itself")
    for it in (under, alone):
        await move(it, tern[1], "in_progress", "done")
        await OxydeIssue.objects.filter(id=it).update(completed_at=datetime.now(timezone.utc) - timedelta(weeks=20))

    async def finished(query=""):
        return {f["issue_id"] for f in (await call("GET", f"/watch/work{query}"))["finished"]}

    assert await finished() == {under}
    assert await finished("?since=2020-01-01T00:00:00Z") == {under, alone}
    await move(goal, auth_headers, "done")
    assert await finished() == set()


async def test_an_agent_in_one_project_is_told_only_of_that_one(call, client, birds, ticket, move, test_team, auth_headers):
    tern, finch = birds["Tern"], birds["Finch"]
    await call("POST", body={"name": "watch", "people": [tern[0].id]}, status=201)
    r = await client.post(f"/api/teams/{test_team.id}/projects", headers=auth_headers, json={"name": "Other", "key": "OTH"})
    here, there = await ticket("Here"), await ticket("There", project=r.json()["id"])
    for it in (here, there):
        await move(it, tern[1], "in_progress")
    assert {s["issue_id"] for s in (await call("GET", "/watch/work"))["started"]} == {here, there}
    assert {s["issue_id"] for s in (await call("GET", "/watch/work", headers=finch[1]))["started"]} == {here}


async def test_since_without_an_offset_is_utc_and_a_whole_day_counts(call, birds, ticket, move):
    tern = birds["Tern"]
    await call("POST", body={"name": "watch", "people": [tern[0].id]}, status=201)
    it = await ticket("Today's")
    await move(it, tern[1], "in_progress", "done")
    at = datetime(2026, 3, 5, 14, 33, 14, tzinfo=timezone.utc)
    await OxydeIssue.objects.filter(id=it).update(completed_at=at)
    for since, found in {
        "2026-03-05": 1, "2026-03-05T14:33:13": 1, "2026-03-05T14:33:15": 0, "2026-03-05T14:33:13Z": 1,
        "2026-03-05T16:33:13%2B02:00": 1, "2026-03-05T16:33:15%2B02:00": 0, "0001-01-01T00:00:00": 1, "9999-12-31T23:59:59": 0,
    }.items():
        assert len((await call("GET", f"/watch/work?since={since}"))["finished"]) == found, since
    for beyond in ("9999-12-31T23:59:59-14:00", "0001-01-01T00:00:00%2B14:00", "soon"):
        await call("GET", f"/watch/work?since={beyond}", status=422)


async def test_a_crew_is_told_of_its_own_teams_tickets_only(client, call, birds, ticket, move, test_user, auth_headers):
    await call("POST", body={"name": "watch", "people": [test_user.id]}, status=201)
    r = await client.post("/api/teams", headers=auth_headers, json={"name": "Elsewhere", "key": "ELS"})
    assert r.status_code == 201, r.text
    r = await client.post(f"/api/teams/{r.json()['id']}/projects", headers=auth_headers, json={"name": "Far", "key": "FAR"})
    assert r.status_code == 201, r.text
    far = r.json()["id"]
    here, there, going = await ticket("Here"), await ticket("There", project=far), await ticket("Going on there", project=far)
    for it in (here, there):
        await move(it, auth_headers, "in_progress", "done")
    await move(going, auth_headers, "in_progress")
    work = await call("GET", "/watch/work")
    assert ([f["issue_id"] for f in work["finished"]], work["started"]) == ([here], [])


async def test_one_created_as_it_is_was_put_there_by_its_creator(call, birds, ticket, test_user):
    await call("POST", body={"name": "desk", "people": [test_user.id]}, status=201)
    done, doing = await ticket("Done already", status="done"), await ticket("Under way", status="in_progress")
    brought = await ticket("Brought in", status="done")
    await OxydeIssue.objects.filter(id=brought).update(completed_at=datetime.now(timezone.utc) - timedelta(days=9))
    work = await call("GET", "/desk/work")
    assert [(f["issue_id"], f["user_id"]) for f in work["finished"]] == [(done, test_user.id)]
    assert [(s["issue_id"], s["user_id"]) for s in work["started"]] == [(doing, test_user.id)]


async def test_who_approved_is_of_this_time_it_was_finished(call, birds, ticket, test_user):
    tern, wren = birds["Tern"][0].id, birds["Wren"][0].id
    await call("POST", body={"name": "watch", "people": [tern]}, status=201)
    start = datetime.now(timezone.utc) - timedelta(days=1)

    async def told(title, *steps):
        """Its history, a minute between each: (what, who, who asked)."""
        it = await ticket(title)
        await OxydeIssue.objects.filter(id=it).update(
            status="IN_PROGRESS" if steps[-1][0] == "in_progress" else "DONE", completed_at=start)
        for n, (what, who, asked) in enumerate(steps):
            await OxydeIssueActivity.objects.create(
                issue_id=it, user_id=who, asked_by_id=asked, created_at=start + timedelta(minutes=n),
                activity_type=ActivityType.RITUAL_APPROVED if what == "ok" else ActivityType.STATUS_CHANGED,
                new_value="look" if what == "ok" else what)
        return it

    me = test_user.id
    claim = await told("The claim's", ("ok", wren, None), ("in_progress", tern, None), ("done", tern, None))
    again = await told("Finished twice", ("in_progress", tern, None), ("ok", wren, None), ("done", tern, None), ("in_progress", tern, None), ("ok", me, None), ("done", me, tern))
    back = await told("Sent back first", ("in_progress", tern, None), ("ok", wren, None), ("in_progress", tern, None), ("done", tern, None))
    own = await told("Approved by its finisher, long before", ("in_progress", tern, None), ("ok", tern, None), ("done", tern, None))
    asked = await told("Started on its behalf", ("in_progress", me, tern))
    work = await call("GET", "/watch/work")
    assert {f["issue_id"]: f["approver_ids"] for f in work["finished"]} == {claim: [], again: [me], back: [wren], own: []}
    assert [(s["issue_id"], s["user_id"]) for s in work["started"]] == [(asked, tern)]
    times = [f["at"] for f in work["finished"]]
    assert times == sorted(times, reverse=True) and len(set(times)) > 1


async def test_a_change_to_a_crew_is_announced_without_what_it_says(call, monkeypatch):
    told = []

    async def heard(team_id, message):
        told.append((message["type"], message["entity"], set(message["data"]), message["project_id"]))

    monkeypatch.setattr("app.websocket.manager.broadcast_to_team", heard)
    await call("POST", body={"name": "watch"}, status=201)
    await call("PATCH", "/watch", body={"name": "lookout"})
    await call("DELETE", "/lookout", status=204)
    assert told == [(what, "crew", {"id"}, None) for what in ("created", "updated", "deleted")]
