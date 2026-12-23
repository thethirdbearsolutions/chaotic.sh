"""How fast a person wants work to go, in their own words (CHT-2372):
who may say it and read it, which one counts, and what a session reads."""
from datetime import datetime, timedelta, timezone

import pytest

from app.enums import IssueStatus
from app.mcp_server import tools
from app.oxyde_models.pace import OxydePace
from app.schemas.agent import AgentCreate
from app.schemas.pace import PaceSet
from app.schemas.quota import QuotaReport
from app.services.agent_service import AgentService
from app.services.pace_service import PaceService
from app.services.quota_service import QuotaService, describe
from .mcp_principal import acting_as
from . import test_quota
from .test_quota import RAN_OUT, _at, _rows
from .test_ready_and_leases import _make_issue

pytestmark = pytest.mark.asyncio

URL = "/api/users/me/pace"
NOW = datetime(2027, 3, 10, 12, tzinfo=timezone.utc)
END = NOW + timedelta(days=4)


async def _say(user, words, project=None, *, at=0, until=END):
    return await PaceService().set(user, PaceSet(words=words, until=until), project, NOW + timedelta(hours=at))


async def _line(user, project=None, *, at=5):
    status = await QuotaService().status(user, NOW + timedelta(hours=at), project.id if project else None)
    return status.line


async def _agent(owner, team, name="Quill", **scope):
    return (await AgentService().create(AgentCreate(name=name), owner, team.id, **scope))[0]


@pytest.fixture
async def other_project(test_team, test_user):
    from app.schemas.project import ProjectCreate
    from app.services.project_service import ProjectService

    return await ProjectService().create(ProjectCreate(name="Other", key="OTH"), test_team.id)


class TestWhatASessionReads:
    async def test_the_words_whose_they_are_and_when_they_end(self, test_user, test_team, test_project):
        await _say(test_user, "30% of my usage per day", test_project)
        agent = await _agent(test_user, test_team)
        assert await _line(agent, test_project) == (
            f"{test_user.name}'s wish for {test_project.key}, until Sun 14 Mar 12:00 UTC (a wish, not measured): "
            '"30% of my usage per day".'
        )

    async def test_it_is_gone_when_it_ends(self, test_user, test_project):
        await _say(test_user, "steady", test_project, until=NOW + timedelta(hours=4))
        assert "steady" in await _line(test_user, test_project, at=3.9)
        assert await _line(test_user, test_project, at=4) is None

    async def test_it_stays_in_its_project(self, test_user, test_project, other_project):
        await _say(test_user, "steady", test_project)
        assert await _line(test_user, other_project) is None

    async def test_a_wish_for_everything_covers_what_was_said_before_and_then_ends(
        self, test_user, test_project, other_project,
    ):
        await _say(test_user, "30% a day", test_project)
        said = await _say(test_user, "full steam ahead", at=1, until=NOW + timedelta(hours=9))
        assert f'also counts for {test_project.key} ("30% a day")' in said.note
        for project in (test_project, other_project):
            line = await _line(test_user, project)
            assert "for everything" in line and "full steam ahead" in line and "30%" not in line
        assert "30% a day" in await _line(test_user, test_project, at=10)
        assert await _line(test_user, other_project, at=10) is None

    async def test_a_project_said_later_is_the_exception(self, test_user, test_project, other_project):
        await _say(test_user, "full steam ahead")
        said = await _say(test_user, "30% a day", test_project, at=1)
        assert f'{test_project.key} goes by this instead of "full steam ahead"' in said.note
        line = await _line(test_user, test_project)
        assert "30% a day" in line and "steam" not in line
        assert "steam" in await _line(test_user, other_project)
        # Asked about no project in particular: both, each saying where.
        line = await _line(test_user)
        assert f"wish for everything except {test_project.key}," in line and f"wish for {test_project.key}," in line

    async def test_saying_it_again_replaces_it(self, test_user, test_project):
        await _say(test_user, "steady", test_project)
        said = await _say(test_user, "slowly", test_project, at=1)
        assert [p.words for p in said.paces] == ["slowly"] and said.note is None
        assert await OxydePace.objects.count() == 1

    async def test_ended_rows_are_deleted(self, test_user, test_project):
        await _say(test_user, "steady", test_project, until=NOW + timedelta(hours=1))
        await _say(test_user, "full steam ahead", at=2)
        assert await OxydePace.objects.count() == 1


class TestBesideTheQuota:
    async def _read(self, user):
        await QuotaService().report(
            user, QuotaReport(used_percent=36, resets_at=NOW + timedelta(days=4)), NOW + timedelta(hours=5),
        )

    async def test_the_wish_comes_first(self, test_user, test_project):
        await self._read(test_user)
        await _say(test_user, "30% a day", test_project)
        wish, quota = (await _line(test_user, test_project)).split('"30% a day". ')
        assert wish.startswith(f"{test_user.name}'s wish") and quota.startswith("Week's quota: 36% used")

    async def test_wishes_for_some_projects_leave_the_rest_to_the_quota(self, test_user, test_project):
        await self._read(test_user)
        await _say(test_user, "30% a day", test_project)
        assert '"30% a day". Elsewhere, go by the quota. Week\'s quota' in await _line(test_user)

    async def test_running_out_is_still_said_without_telling_anyone_to_stop(self):
        rows = _rows(RAN_OUT, *test_quota.TestAWeekThatRunsOut.readings[:3])
        line = describe(rows, rows[-1].read_at, wished=True).line
        assert "it runs out about Sun 7 Mar 09:03 UTC" in line and "push work as you go" in line
        assert "finish what's in hand" not in line

    async def test_spare_quota_does_not_say_go_faster(self):
        rows = _rows(RAN_OUT, ("2027-03-07T03:00", 50), ("2027-03-07T07:00", 54))
        assert "go faster" in describe(rows, rows[-1].read_at).line
        line = describe(rows, rows[-1].read_at, wished=True).line
        assert "goes unused." in line and "faster" not in line

    async def test_a_free_reset_does_not_say_there_is_no_need_to_slow_down(self):
        rows = _rows(RAN_OUT, ("2027-03-04T07:00", 54))
        rows[0].free_reset_until = _at("2027-03-06T00:00")
        assert "No need to slow down: a free reset" in describe(rows, rows[0].read_at).line
        line = describe(rows, rows[0].read_at, wished=True).line
        assert "A free reset" in line and "slow down" not in line


class TestWhose:
    async def test_an_agent_passes_on_its_owners_words(self, test_user, test_team, test_project):
        agent = await _agent(test_user, test_team)
        await _say(agent, "steady", test_project)
        (pace,) = await PaceService().current(test_user, NOW)
        assert (pace.words, pace.passed_on_by_name) == ("steady", "Quill")
        assert f"{test_user.name}'s wish" in await _line(test_user, test_project)

    async def test_a_teammate_reads_and_changes_nothing(
        self, client, auth_headers, auth_headers2, test_user, test_user2, test_team, test_project,
    ):
        from app.enums import TeamRole
        from app.oxyde_models.team import OxydeTeamMember

        await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id, role=TeamRole.MEMBER)
        query = f"?project_id={test_project.id}"
        body = {"words": "steady", "until": "3d", "project_id": test_project.id}
        assert (await client.put(URL, headers=auth_headers, json=body)).status_code == 200
        assert (await client.get(URL, headers=auth_headers2)).json()["paces"] == []
        assert (await client.get(f"/api/users/me/quota{query}", headers=auth_headers2)).json()["line"] is None
        assert (await client.delete(f"{URL}{query}", headers=auth_headers2)).status_code == 200
        assert (await client.put(URL, headers=auth_headers2, json={**body, "words": "mine"})).status_code == 200
        assert [p["words"] for p in (await client.get(URL, headers=auth_headers)).json()["paces"]] == ["steady"]

    async def test_a_project_scoped_agent_reads_no_other_project(
        self, test_user, test_team, test_project, other_project,
    ):
        scoped = await _agent(test_user, test_team, project_id=test_project.id)
        await _say(test_user, "secret plans", other_project)
        said = await _say(scoped, "full steam ahead", at=1)
        assert "OTH" not in str(said) and "secret" not in str(said)
        assert "projects this agent cannot see" in said.note
        assert "secret" not in await _line(scoped)

    async def test_only_the_person_is_told_which_agent(self, test_user, test_team, test_project):
        from app.oxyde_models.user import OxydeUser

        agent, other = await _agent(test_user, test_team), await _agent(test_user, test_team, name="Scout")
        await _say(agent, "steady", test_project)
        for reader, name in ((test_user, "Quill"), (agent, "Quill"), (other, None)):
            (pace,) = await PaceService().current(reader, NOW)
            assert (pace.passed_on, pace.passed_on_by_name) == (True, name)
        assert "(passed on by an agent; a wish, not measured)" in await _line(other, test_project)
        await OxydeUser.objects.filter(id=agent.id).delete()
        (pace,) = await PaceService().current(test_user, NOW)
        assert (pace.passed_on, pace.passed_on_by_name) == (True, None)

    async def test_it_goes_with_its_project(self, test_user, other_project):
        from app.oxyde_models.project import OxydeProject

        await _say(test_user, "steady", other_project)
        await OxydeProject.objects.filter(id=other_project.id).delete()
        assert await OxydePace.objects.count() == 0


class TestTheRoutes:
    async def test_set_and_clear(self, client, auth_headers, test_project):
        r = await client.put(URL, headers=auth_headers, json={
            "words": "  30% of my\n usage per day ", "until": "3d", "project_id": test_project.id,
        })
        assert r.status_code == 200, r.text
        (pace,) = r.json()["paces"]
        assert pace["words"] == "30% of my usage per day" and pace["project_key"] == test_project.key
        assert pace["passed_on_by_name"] is None
        ends_in = datetime.fromisoformat(pace["until"]) - datetime.now(timezone.utc)
        assert timedelta(days=2, hours=23) < ends_in <= timedelta(days=3)
        await client.put(URL, headers=auth_headers, json={"words": "go", "until": "8h"})
        assert len((await client.get(URL, headers=auth_headers)).json()["paces"]) == 2
        left = (await client.delete(URL, headers=auth_headers)).json()["paces"]
        assert [p["project_key"] for p in left] == [test_project.key]
        left = await client.delete(URL, headers=auth_headers, params={"project_id": test_project.id})
        assert left.json()["paces"] == []

    async def test_an_end_it_cannot_read_says_what_it_can(self, client, auth_headers):
        r = await client.put(URL, headers=auth_headers, json={"words": "go", "until": "soon"})
        assert r.status_code == 422 and "8h, 3d or 1w" in r.text

    async def test_it_ends_at_the_reset_unless_told_otherwise(self, client, auth_headers):
        r = await client.put(URL, headers=auth_headers, json={"words": "go"})
        assert r.status_code == 422 and "Say when it ends" in r.json()["detail"]
        resets_at = (datetime.now(timezone.utc) + timedelta(days=2)).replace(microsecond=0)
        await client.post("/api/users/me/quota", headers=auth_headers, json={
            "used_percent": 36, "resets_at": resets_at.isoformat(),
        })
        r = await client.put(URL, headers=auth_headers, json={"words": "go"})
        assert datetime.fromisoformat(r.json()["paces"][0]["until"]) == resets_at

    @pytest.mark.parametrize("body", [
        {"words": " ", "until": "8h"}, {"words": "x" * 301, "until": "8h"},
        {"words": "go", "until": "0h"}, {"words": "go", "until": "32d"}, {"words": "go", "until": "soon"},
        {"words": "go", "until": "2020-01-01"},
    ])
    async def test_what_it_refuses(self, client, auth_headers, body):
        assert (await client.put(URL, headers=auth_headers, json=body)).status_code == 422
        assert (await client.get(URL, headers=auth_headers)).json()["paces"] == []


async def test_ready_and_start_carry_the_wish(test_user, test_team, test_project, other_project):
    todo = await _make_issue(test_project, test_user, title="chosen", status=IssueStatus.TODO)
    elsewhere = await _make_issue(other_project, test_user, title="other", status=IssueStatus.TODO)
    with acting_as(test_user):
        assert "error" in await tools.pace_set(words="steady", until="3d")
        said = await tools.pace_set(words="steady", project=test_project.key, until="3d")
        assert said["paces"][0]["words"] == "steady"
        assert (await tools.pace_set())["paces"] == said["paces"]
        assert '"steady"' in (await tools.issue_ready(project=test_project.key))["quota"]
        assert '"steady"' in (await tools.issue_ready(all_projects=True))["quota"]
        assert "quota" not in await tools.issue_ready(project="OTH")
        assert '"steady"' in (await tools.issue_start(todo.identifier))["quota"]
        assert "quota" not in await tools.issue_start(elsewhere.identifier)
        assert (await tools.pace_set(project=test_project.key, clear=True))["paces"] == []
