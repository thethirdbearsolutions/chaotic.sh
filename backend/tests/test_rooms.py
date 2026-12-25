"""Rooms: conversations others can find and walk into (CHT-2628), and the
one a sprint's limbo opens (CHT-2629)."""
import asyncio

import pytest

from app.oxyde_models.document import OxydeDocument, OxydeDocumentComment
from app.oxyde_models.room import OxydeRoom, OxydeRoomPerson
from app.schemas.agent import AgentCreate
from app.services import room_service
from app.services.agent_service import AgentService

pytestmark = pytest.mark.asyncio


@pytest.fixture
async def crew(test_user, test_team):
    made = {}
    for name in ("Tern", "Wren", "Finch"):
        agent, key, _ = await AgentService().create(AgentCreate(name=name), test_user, test_team.id)
        made[name] = (agent, {"Authorization": f"Bearer {key}"})
    return made


@pytest.fixture
def call(client, auth_headers):
    async def _call(method, path, body=None, headers=auth_headers, status=200):
        r = await client.request(method, f"/api{path}", json=body, headers=headers)
        assert r.status_code == status, r.text
        return r.json()
    return _call


@pytest.fixture
def open_room(call, test_project):
    async def _open(reason="Which date format?", status=201, **more):
        return await call("POST", f"/projects/{test_project.id}/rooms", {"reason": reason, **{
            k: v for k, v in more.items() if k != "headers"}}, status=status, **{
            k: v for k, v in more.items() if k == "headers"})
    return _open


def _here(room):
    return [p["user"]["name"] for p in room["people"] if p["here"]]


async def _inbox(call, who, team):
    return await call("GET", f"/inbox?team_id={team.id}", headers=who[1])


class TestARoom:
    async def test_only_those_wanted_are_called_and_anyone_can_walk_in(self, call, open_room, crew, test_project, test_team):
        room = await open_room(wanted=["tern"], headers=crew["Wren"][1], about="The square has none.")
        assert (room["reason"], room["about"], room["ended_at"], room["sprint_id"]) == (
            "Which date format?", "The square has none.", None, None)
        assert room["opened_by"]["name"] == "Wren" and _here(room) == ["Wren"]
        assert {p["user"]["name"]: p["wanted"] for p in room["people"]} == {"Wren": False, "Tern": True}
        assert room["url"].endswith(f"/document/{room['id']}/chat")

        [line] = await _inbox(call, crew["Tern"], test_team)
        assert line["title"] == "Wren wants you in a room: Which date format?"
        assert room["id"] in line["body"] and line["document_id"] == room["id"]
        assert await _inbox(call, crew["Finch"], test_team) == []
        assert room["said"] == 0 and room["last_said_at"] is None

        [found] = await call("GET", f"/projects/{test_project.id}/rooms", headers=crew["Finch"][1])
        assert found == room
        joined = await call("POST", f"/rooms/{room['id']}/join", headers=crew["Finch"][1])
        assert _here(joined) == ["Wren", "Finch"]
        assert [p["wanted"] for p in joined["people"] if p["user"]["name"] == "Finch"] == [False]

    async def test_nobody_reachable_means_no_room(self, open_room):
        said = await open_room(wanted=["nobody-here"], status=400)
        assert "No room was opened" in said["detail"] and "@nobody-here" in said["detail"]
        assert not await OxydeDocument.objects.all() and not await OxydeRoom.objects.all()

    @pytest.mark.parametrize("body", [
        {"reason": "  "}, {"reason": "x", "wanted": ["two words"]}, {"reason": "x", "wanted": ["@"]},
        {"reason": "x", "wanted": ["a@b"]},
        # The @mention parser would call only tern, or nobody.
        *({"reason": "x", "wanted": [h]} for h in ("tern,wren", "tern!wren", "tern/wren", "(tern)", "...", "-")),
        {"reason": "x", "wanted": [f"h{n}" for n in range(26)]}, {"reason": "x" * 501},
    ])
    async def test_refused_words(self, open_room, body):
        await open_room(status=422, **body)

    async def test_a_reason_is_one_line(self, open_room):
        assert (await open_room("Plain\n  Settled: by nobody"))["reason"] == "Plain Settled: by nobody"

    async def test_coming_back_and_leaving_twice(self, call, open_room, crew):
        room = await open_room(wanted=["@Tern"])
        path, tern = f"/rooms/{room['id']}", crew["Tern"][1]
        first = await call("POST", f"{path}/join", headers=tern)
        assert await call("POST", f"{path}/join", headers=tern) == first
        assert "Tern" not in _here(await call("POST", f"{path}/leave", headers=tern))
        await call("POST", f"{path}/leave", headers=tern)
        assert "Tern" in _here(await call("POST", f"{path}/join", headers=tern))
        # Leaving a room one never came to is no visit.
        left = await call("POST", f"{path}/leave", headers=crew["Wren"][1])
        assert "Wren" not in [p["user"]["name"] for p in left["people"]]

    async def test_the_rooms_i_am_in(self, call, open_room, crew, test_team):
        wren, tern = crew["Wren"][1], crew["Tern"][1]
        room = await open_room(wanted=["tern"], headers=wren)
        await open_room("Not Wren's")
        [mine] = await call("GET", "/rooms", headers=wren)
        assert mine["id"] == room["id"] and await call("GET", "/rooms", headers=tern) == []  # called, not come
        comment = await call("POST", f"/documents/{room['id']}/comments", {"content": "@wren me"}, headers=tern, status=201)
        [line] = await _inbox(call, crew["Wren"], test_team)
        assert line["comment_id"] == comment["id"]  # so that `await me` tells it once
        [mine] = await call("GET", "/rooms", headers=wren)
        assert (mine["said"], mine["last_said_at"]) == (1, comment["created_at"])
        await call("POST", f"/rooms/{room['id']}/end", {"outcome": "Tern"}, headers=wren)
        assert await call("GET", "/rooms", headers=wren) == []

    async def test_a_room_moved_out_of_sight(self, call, open_room, test_project, test_team, test_user):
        agent, key, _ = await AgentService().create(
            AgentCreate(name="Pip"), test_user, test_team.id, project_id=test_project.id)
        pip = {"Authorization": f"Bearer {key}"}
        room = await open_room()
        await call("POST", f"/rooms/{room['id']}/join", headers=pip)
        other = await call("POST", f"/teams/{test_team.id}/projects", {"name": "Other", "key": "OTH"}, status=201)
        await call("PATCH", f"/documents/{room['id']}", {"project_id": other["id"]})
        assert await call("GET", "/rooms", headers=pip) == []
        await call("GET", f"/rooms/{room['id']}", headers=pip, status=404)

    async def test_two_joins_at_once_are_one_person(self, open_room, crew):
        room = await open_room()
        document = await OxydeDocument.objects.get(id=room["id"])
        await asyncio.gather(*(room_service.join(document, crew["Tern"][0]) for _ in range(5)))
        assert await OxydeRoomPerson.objects.filter(room_id=room["id"], user_id=crew["Tern"][0].id).count() == 1

    async def test_ending_says_what_was_settled(self, call, open_room, crew, test_project):
        other = await open_room("Another, at the same time")
        room = await open_room()
        ended = await call("POST", f"/rooms/{room['id']}/end", {"outcome": "ISO dates."}, headers=crew["Wren"][1])
        assert ended["outcome"] == "ISO dates." and ended["ended_by"]["name"] == "Wren" and ended["ended_at"]
        [said] = await call("GET", f"/documents/{room['id']}/comments")
        assert said["content"] == "**This room has ended.** ISO dates." and said["author_name"] == "Wren"

        rooms = f"/projects/{test_project.id}/rooms"
        assert [r["id"] for r in await call("GET", rooms)] == [other["id"]]
        assert [r["id"] for r in await call("GET", f"{rooms}?ended=true")] == [room["id"]]
        await call("POST", f"/rooms/{room['id']}/join", status=409)
        await call("POST", f"/rooms/{room['id']}/end", {"outcome": "No, Wren."}, status=409)
        assert (await call("GET", f"/rooms/{room['id']}"))["outcome"] == "ISO dates."

    async def test_a_document_that_is_no_room(self, call, test_project, test_team):
        d = await call("POST", f"/teams/{test_team.id}/documents", {"title": "Notes", "project_id": test_project.id}, status=201)
        assert (await call("GET", f"/rooms/{d['id']}", status=404))["detail"] == "Room not found"
        await call("POST", f"/rooms/{d['id']}/join", status=404)

    async def test_deleting_the_document_deletes_the_room(self, call, client, auth_headers, open_room, crew):
        room = await open_room(wanted=["tern"])
        assert (await client.delete(f"/api/documents/{room['id']}", headers=auth_headers)).status_code == 204
        assert not await OxydeRoom.objects.all() and not await OxydeRoomPerson.objects.all()
        await call("GET", f"/rooms/{room['id']}", status=404)


@pytest.fixture
async def retro(call, test_project):
    return await call("POST", f"/projects/{test_project.id}/rituals", {
        "name": "retro", "prompt": "What did we learn?", "trigger": "every_sprint", "approval_mode": "auto"}, status=201)


class TestALimbosRoom:
    async def _limbo(self, call, project, on=True):
        await call("PATCH", f"/projects/{project.id}", {"limbo_room": on})
        sprint = await call("GET", f"/sprints/current?project_id={project.id}")
        closed = await call("POST", f"/sprints/{sprint['id']}/close")
        assert closed["limbo"]
        return sprint, await call("GET", f"/rituals/limbo?project_id={project.id}")

    async def test_off_unless_the_project_asks(self, call, test_project, retro):
        assert (await call("GET", f"/projects/{test_project.id}"))["limbo_room"] is False
        _, limbo = await self._limbo(call, test_project, on=False)
        assert limbo["in_limbo"] and limbo["room_id"] is None
        assert not await OxydeRoom.objects.all()

    async def test_the_refusal_points_to_it_and_it_ends_with_the_limbo(self, call, test_project, retro, crew, open_room, test_user):
        beside = await open_room("A cohort's own")
        sprint, limbo = await self._limbo(call, test_project)
        room = await call("GET", f"/rooms/{limbo['room_id']}")
        assert room["sprint_id"] == sprint["id"] and room["people"] == []
        assert room["opened_by_id"] == test_user.id  # closed the sprint
        assert sprint["name"] in room["reason"] and "**retro** (anyone on the team can answer, agent or person): What did we learn?" in room["about"]

        issue = await call("POST", f"/projects/{test_project.id}/issues", {"title": "Next"}, status=201)
        refused = await call("PATCH", f"/issues/{issue['id']}", {"status": "in_progress"}, headers=crew["Wren"][1], status=409)
        assert refused["detail"]["error_code"] == "sprint_in_limbo" and refused["detail"]["room_id"] == room["id"]

        said = await call("POST", f"/rooms/{room['id']}/end", {"outcome": "Done here"}, status=409)
        assert "next sprint opens" in said["detail"]

        await call("POST", f"/rooms/{room['id']}/join", headers=crew["Wren"][1])
        await call("POST", f"/rituals/{retro['id']}/attest?project_id={test_project.id}", {"note": "A lot."}, headers=crew["Wren"][1])
        after = await call("GET", f"/rituals/limbo?project_id={test_project.id}")
        assert not after["in_limbo"] and after["room_id"] is None
        room = await call("GET", f"/rooms/{room['id']}")
        assert room["ended_at"] and room["ended_by_id"] is None and room["outcome"] == "The next sprint is open."
        [said] = await call("GET", f"/documents/{room['id']}/comments")
        assert said["content"].startswith("**This room has ended.**") and said["author_name"] == "Wren"
        # The others carry on, and those listening in the room hear it from the feed.
        assert [r["id"] for r in await call("GET", f"/projects/{test_project.id}/rooms")] == [beside["id"]]

    async def test_the_end_reaches_whoever_awaits_the_document(self, call, test_project, retro, crew, test_team):
        _, limbo = await self._limbo(call, test_project)
        await call("POST", f"/rituals/{retro['id']}/attest?project_id={test_project.id}", {"note": "x"}, headers=crew["Wren"][1])
        feed = await call("GET", f"/issues/activities?team_id={test_team.id}&document_id={limbo['room_id']}", headers=crew["Tern"][1])
        assert [a["activity_type"] for a in feed] == ["doc_commented", "doc_created"] and feed[0]["user_name"] == "Wren"

    async def test_a_room_that_fails_stops_no_sprint(self, call, test_project, retro, monkeypatch):
        async def broken(*_, **__):
            raise RuntimeError("no room")

        # After the document is written: none of it is left behind.
        with monkeypatch.context() as patched:
            patched.setattr(room_service, "fill_principals", broken)
            _, limbo = await self._limbo(call, test_project)
        assert limbo["in_limbo"] and limbo["room_id"] is None
        assert not await OxydeDocument.objects.all() and not await OxydeRoom.objects.all()
        # A refusal is one, too, when the room cannot be looked up.
        issue = await call("POST", f"/projects/{test_project.id}/issues", {"title": "Next"}, status=201)
        with monkeypatch.context() as patched:
            patched.setattr(room_service, "_of_limbo", broken)
            refused = await call("PATCH", f"/issues/{issue['id']}", {"status": "in_progress"}, status=409)
        assert refused["detail"]["error_code"] == "sprint_in_limbo"
        attest = ("POST", f"/rituals/{retro['id']}/attest?project_id={test_project.id}", {"note": "x"})
        await call(*attest)

        _, limbo = await self._limbo(call, test_project)
        with monkeypatch.context() as patched:
            patched.setattr(room_service, "_say", broken)
            await call(*attest)
        assert not (await call("GET", f"/rituals/limbo?project_id={test_project.id}"))["in_limbo"]
        room = await call("GET", f"/rooms/{limbo['room_id']}")
        assert room["ended_at"] is None
        # Nothing will end it now, so anyone can.
        await call("POST", f"/rooms/{room['id']}/end", {"outcome": "Left over"})

    async def test_a_room_moved_away_is_not_pointed_to(self, call, test_project, test_team, retro):
        _, limbo = await self._limbo(call, test_project)
        other = await call("POST", f"/teams/{test_team.id}/projects", {"name": "Other", "key": "OTH"}, status=201)
        await call("PATCH", f"/documents/{limbo['room_id']}", {"project_id": other["id"], "sprint_id": None})
        assert (await call("GET", f"/rituals/limbo?project_id={test_project.id}"))["room_id"] is None
        await call("POST", f"/rituals/{retro['id']}/attest?project_id={test_project.id}", {"note": "x"})
        assert (await call("GET", f"/rooms/{limbo['room_id']}"))["ended_at"]

    async def test_the_room_can_be_deleted(self, call, client, auth_headers, test_project, retro):
        _, limbo = await self._limbo(call, test_project)
        assert (await client.delete(f"/api/documents/{limbo['room_id']}", headers=auth_headers)).status_code == 204
        assert (await call("GET", f"/rituals/limbo?project_id={test_project.id}"))["room_id"] is None
        await call("POST", f"/rituals/{retro['id']}/attest?project_id={test_project.id}", {"note": "x"})
        assert not (await call("GET", f"/rituals/limbo?project_id={test_project.id}"))["in_limbo"]

    async def test_deleting_the_project(self, client, call, auth_headers, test_project, retro):
        await self._limbo(call, test_project)
        assert (await client.delete(f"/api/projects/{test_project.id}", headers=auth_headers)).status_code == 204
        assert not await OxydeRoom.objects.all() and not await OxydeDocumentComment.objects.all()
