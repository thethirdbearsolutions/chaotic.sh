"""Who looks after what in a project (CHT-2454): who may say it, what is
kept, and what is read back."""
import asyncio
from datetime import datetime, timedelta, timezone

import pytest

from app.oxyde_models.api_key import OxydeAPIKey
from app.oxyde_models.project_owner import OxydeProjectOwner
from app.schemas.agent import AgentCreate
from app.services.agent_service import IDLE_SESSION_AFTER, AgentService

pytestmark = pytest.mark.asyncio


async def _agent(owner, team, name="Quill", **scope):
    return (await AgentService().create(AgentCreate(name=name), owner, team.id, **scope))[0]


@pytest.fixture
def url(test_project):
    return f"/api/projects/{test_project.id}/owners"


@pytest.fixture
async def quill(test_user, test_team):
    return await _agent(test_user, test_team)


class TestSaying:
    async def test_a_part_is_made_then_read_back(self, client, auth_headers, url, quill, test_user):
        said = await client.patch(f"{url}/{quill.id}", headers=auth_headers, json={
            "rule": "  who gets\n told ", "builds": ["./backend/inbox/", "/push.py", "push.py"], "reviews": ["docs/**", "**/*.sql"],
        })
        assert said.status_code == 200, said.text
        assert (await client.get(url, headers=auth_headers)).json() == [said.json()]
        row = said.json()
        assert (row["rule"], row["builds"], row["reviews"]) == ("who gets told", ["backend/inbox", "push.py"], ["docs", "**/*.sql"])
        assert row["user"]["name"] == "Quill" and row["user"]["is_agent"] and row["here"]
        assert row["set_by"]["id"] == test_user.id

    async def test_only_what_is_sent_changes(self, client, auth_headers, url, test_user):
        """A person can own a part too."""
        await client.patch(f"{url}/{test_user.id}", headers=auth_headers, json={"rule": "bills", "builds": ["billing"]})
        row = (await client.patch(f"{url}/{test_user.id}", headers=auth_headers, json={"reviews": ["."]})).json()
        assert (row["rule"], row["builds"], row["reviews"]) == ("bills", ["billing"], ["**"])
        row = (await client.patch(f"{url}/{test_user.id}", headers=auth_headers, json={"rule": None, "builds": []})).json()
        assert (row["rule"], row["builds"], row["reviews"]) == (None, [], ["**"])
        assert await OxydeProjectOwner.objects.count() == 1

    async def test_a_change_made_from_an_older_part_is_refused(self, client, auth_headers, url, quill):
        """So that a path somebody else added stays, and a cleared part stays cleared (CHT-2761)."""
        async def say(**change):
            return await client.patch(f"{url}/{quill.id}", headers=auth_headers, json=change)

        first = (await say(builds=["a"], if_updated_at=None)).json()
        second = (await say(builds=["a", "b"], if_updated_at=first["updated_at"])).json()
        assert second["builds"] == ["a", "b"] and "if_updated_at" not in second
        for old in (first["updated_at"], None):
            r = await say(builds=["a", "c"], if_updated_at=old)
            assert r.status_code == 409 and r.json()["detail"]["error_code"] == "owner_changed"
        [now] = (await client.get(url, headers=auth_headers)).json()
        assert now == second
        await client.delete(f"{url}/{quill.id}", headers=auth_headers)
        assert (await say(builds=["a"], if_updated_at=second["updated_at"])).status_code == 409
        assert await OxydeProjectOwner.objects.count() == 0
        assert (await say(builds=["a"], if_updated_at="2026-01-01T00:00:00")).status_code == 422  # whose time?

    async def test_whoever_may_not_change_it_hears_only_that(self, client, auth_headers, url, quill, test_user, test_team):
        """An old part or not: a team admin said these paths."""
        await client.patch(f"{url}/{quill.id}", headers=auth_headers, json={"builds": ["a"]})
        _, key, *_ = await AgentService().create(AgentCreate(name="Other"), test_user, test_team.id)
        for extra in ({}, {"if_updated_at": None}):
            r = await client.patch(f"{url}/{quill.id}", headers={"Authorization": f"Bearer {key}"}, json={"builds": ["b"], **extra})
            assert r.status_code == 403, r.text

    async def test_of_two_at_once_one_is_refused(self, client, auth_headers, url, quill):
        was = (await client.patch(f"{url}/{quill.id}", headers=auth_headers, json={"builds": ["a"]})).json()["updated_at"]
        answers = await asyncio.gather(*(client.patch(
            f"{url}/{quill.id}", headers=auth_headers, json={"builds": ["a", p], "if_updated_at": was}) for p in "bcd"))
        assert sorted(r.status_code for r in answers) == [200, 409, 409]

    @pytest.mark.parametrize("nothing", [{}, {"rule": " "}, {"builds": []}, {"builds": None}])
    async def test_a_part_with_nothing_in_it_is_refused(self, client, auth_headers, url, quill, nothing):
        r = await client.patch(f"{url}/{quill.id}", headers=auth_headers, json=nothing)
        assert r.status_code == 422 and "what they look after" in r.json()["detail"]
        assert await OxydeProjectOwner.objects.count() == 0

    @pytest.mark.parametrize("path", ["", "../secrets", "a/../../b", "a\nb", "a\u202eb", "x" * 301])
    async def test_a_path_that_names_nothing_is_refused(self, client, auth_headers, url, quill, path):
        r = await client.patch(f"{url}/{quill.id}", headers=auth_headers, json={"builds": [path]})
        assert r.status_code == 422, path

    async def test_two_first_writes_at_once_are_one_part(self, client, auth_headers, url, quill):
        said = await asyncio.gather(*(
            client.patch(f"{url}/{quill.id}", headers=auth_headers, json=change)
            for change in ({"rule": "bills"}, {"builds": ["a"]}, {"reviews": ["b"]})))
        assert [r.status_code for r in said] == [200] * 3
        [row] = (await client.get(url, headers=auth_headers)).json()
        assert (row["rule"], row["builds"], row["reviews"]) == ("bills", ["a"], ["b"])

    async def test_clearing(self, client, auth_headers, url, quill):
        await client.patch(f"{url}/{quill.id}", headers=auth_headers, json={"rule": "x"})
        assert (await client.delete(f"{url}/{quill.id}", headers=auth_headers)).status_code == 204
        again = await client.delete(f"{url}/{quill.id}", headers=auth_headers)
        assert (again.status_code, again.json()["detail"]) == (404, "Owner not found")


class TestWho:
    async def test_someone_who_cannot_work_there_reads_as_missing(self, client, auth_headers, url, test_user, test_team, test_user2):
        from app.schemas.project import ProjectCreate
        from app.services.project_service import ProjectService

        other = await ProjectService().create(ProjectCreate(name="Other", key="OTH"), test_team.id)
        elsewhere = await _agent(test_user, test_team, "Elsewhere", project_id=other.id)
        for who in (elsewhere.id, test_user2.id, "no-such-user"):
            r = await client.patch(f"{url}/{who}", headers=auth_headers, json={"rule": "x"})
            assert (r.status_code, r.json()["detail"]) == (404, "User not found")

    async def test_a_part_whose_owner_left_has_nobody_and_can_still_change(self, client, auth_headers, url, quill, test_user):
        await client.patch(f"{url}/{quill.id}", headers=auth_headers, json={"builds": ["a"]})
        await AgentService().deactivate(quill, test_user)
        [row] = (await client.get(url, headers=auth_headers)).json()
        assert not row["here"] and row["user"]["name"] == "Quill"
        r = await client.patch(f"{url}/{quill.id}", headers=auth_headers, json={"builds": ["b"]})
        assert r.status_code == 200 and not r.json()["here"]

    async def test_a_session_nobody_uses_any_more_looks_after_nothing(self, client, auth_headers, url, test_team):
        registrar = (await client.post(
            f"/api/teams/{test_team.id}/agents", json={"name": "Registrar", "can_register": True}, headers=auth_headers)).json()
        session = (await client.post(
            "/api/agents/register", json={"external_ref": "app:session:one"},
            headers={"Authorization": f"Bearer {registrar['api_key']}"})).json()["agent"]
        assert (await client.patch(f"{url}/{session['id']}", headers=auth_headers, json={"builds": ["a"]})).json()["here"]
        then = datetime.now(timezone.utc) - IDLE_SESSION_AFTER - timedelta(hours=1)
        await OxydeAPIKey.objects.filter(principal_user_id=session["id"]).update(created_at=then, last_used_at=then)
        [row] = (await client.get(url, headers=auth_headers)).json()
        assert not row["here"] and not row["asleep"]

    async def test_what_one_owner_looks_after_in_the_projects_you_see(
        self, client, auth_headers, url, test_user, test_team, test_project,
    ):
        from app.schemas.project import ProjectCreate
        from app.services.project_service import ProjectService

        other = await ProjectService().create(ProjectCreate(name="Another", key="AAA"), test_team.id)
        for project in (test_project, other):
            await client.patch(f"/api/projects/{project.id}/owners/{test_user.id}", headers=auth_headers, json={"rule": project.key})
        parts = (await client.get(f"/api/users/{test_user.id}/looks-after", headers=auth_headers)).json()
        assert [(p["project_key"], p["rule"]) for p in parts] == [("AAA", "AAA"), (test_project.key, test_project.key)]
        _, key, _ = await AgentService().create(
            AgentCreate(name="Confined"), test_user, test_team.id, project_id=other.id)
        parts = (await client.get(f"/api/users/{test_user.id}/looks-after", headers={"Authorization": f"Bearer {key}"})).json()
        assert [p["project_key"] for p in parts] == ["AAA"]

    async def test_a_deleted_project_takes_its_owners(self, client, auth_headers, url, quill, test_project):
        await client.patch(f"{url}/{quill.id}", headers=auth_headers, json={"rule": "x"})
        assert (await client.delete(f"/api/projects/{test_project.id}", headers=auth_headers)).status_code == 204
        assert await OxydeProjectOwner.objects.count() == 0
