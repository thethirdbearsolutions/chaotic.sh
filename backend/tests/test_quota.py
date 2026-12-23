"""The week's quota in one line, for whoever picks up a ticket (CHT-2371).

Two cases the rules must get right: a week that runs out fast while it is
under pace, and one that looks as if it had quota to spare.
"""
from datetime import datetime, timedelta, timezone

import pytest

from app.enums import IssueStatus
from app.mcp_server import tools
from app.oxyde_models.quota import OxydeQuotaReading
from app.schemas.quota import QuotaReport
from app.schemas.agent import AgentCreate
from app.services.agent_service import AgentService
from app.services.quota_service import KEEP, QuotaService, _this_week, describe
from .mcp_principal import acting_as
from .test_ready_and_leases import _make_issue


def _at(text):
    return datetime.fromisoformat(text).replace(tzinfo=timezone.utc)


def _rows(resets_at, *readings):
    return [
        OxydeQuotaReading(user_id="u", used_percent=used, resets_at=_at(resets_at), read_at=_at(at))
        for at, used in readings
    ]


def _line(resets_at, *readings, now=None):
    rows = _rows(resets_at, *readings)
    return describe(rows, _at(now) if now else rows[-1].read_at).line


RAN_OUT = "2027-03-07T23:00"
THIS_WEEK = "2027-03-14T23:00"


class TestAWeekThatRunsOut:
    readings = (
        ("2027-03-07T06:29", 77), ("2027-03-07T06:39", 79), ("2027-03-07T06:43", 80),
        ("2027-03-07T08:19", 92), ("2027-03-07T08:22", 93), ("2027-03-07T09:25", 99),
    )

    def test_one_reading_under_pace_does_not_say_go_faster(self):
        line = _line(RAN_OUT, *self.readings[:1])
        assert "77% used, 90% of the week gone" in line
        assert "faster" not in line and "runs out" not in line

    def test_it_warns_hours_before_the_week_ran_out(self):
        line = _line(RAN_OUT, *self.readings[:3])
        assert "it runs out about Sun 7 Mar 09:03 UTC, 14h before the reset" in line
        assert "finish what's in hand before starting more" in line

    def test_a_quiet_night_before_does_not_hide_it(self):
        assert "runs out" in _line(RAN_OUT, ("2027-03-07T03:00", 77), *self.readings[:3])

    @pytest.mark.parametrize("known", [4, 5, 6])
    def test_it_keeps_warning(self, known):
        assert "runs out" in _line(RAN_OUT, *self.readings[:known])

    def test_the_warning_stands_while_the_reading_ages(self):
        status = describe(_rows(RAN_OUT, *self.readings[:4]), _at("2027-03-07T09:05"))
        assert status.stale and "(read 46m ago)" in status.line and "runs out" in status.line

    def test_a_forecast_already_past_says_now(self):
        assert "it runs out about now:" in _line(RAN_OUT, *self.readings[:4], now="2027-03-07T10:30")

    def test_used_up(self):
        line = _line(RAN_OUT, *self.readings, ("2027-03-07T09:49", 100))
        assert line == "The week's quota is used up until Sun 7 Mar 23:00 UTC (in 13h)."


class TestNothingToSpare:
    def test_there_was_no_quota_to_spare(self):
        """The first reading alone already says so."""
        line = _line(THIS_WEEK, ("2027-03-10T01:25", 36))
        assert line == (
            "Week's quota: 36% used, 30% of the week gone. "
            "64% left until Sun 14 Mar 23:00 UTC, about 13% a day."
        )

    def test_with_the_day_before_it_forecasts(self):
        line = _line(
            THIS_WEEK, ("2027-03-09T10:43", 24), ("2027-03-09T19:41", 31), ("2027-03-10T01:25", 36),
        )
        assert "At the rate of the last 15h it runs out about Sat 13 Mar" in line


class TestRules:
    def test_the_last_day_with_a_known_rate_says_go_faster(self):
        line = _line(THIS_WEEK, ("2027-03-14T13:00", 60), ("2027-03-14T15:00", 62))
        assert "38% left until Sun 14 Mar 23:00 UTC (in 8h)" in line
        assert "at least 26% goes unused: if chosen work is waiting, go faster" in line

    def test_not_from_a_stale_reading(self):
        line = _line(THIS_WEEK, ("2027-03-14T13:00", 60), ("2027-03-14T15:00", 62), now="2027-03-14T16:00")
        assert "faster" not in line

    def test_not_when_the_rate_uses_it_up(self):
        line = _line(THIS_WEEK, ("2027-03-14T13:00", 60), ("2027-03-14T15:00", 67))
        assert "faster" not in line and "runs out" not in line

    def test_an_even_week_only_states_where_it_stands(self):
        line = _line(THIS_WEEK, *[(f"2027-03-10T{h:02}:00", 28 + h / 2) for h in range(0, 13, 2)])
        assert "runs out" not in line and "faster" not in line

    def test_a_burst_early_in_the_week_is_a_warning_only_if_it_lasts_a_day_or_less(self):
        # 2% an hour with 90% left lasts 45 hours: people sleep before that.
        assert "runs out" not in _line(THIS_WEEK, ("2027-03-08T09:00", 6), ("2027-03-08T11:00", 10))
        # 10% an hour does not survive the night.
        assert "runs out" in _line(THIS_WEEK, ("2027-03-08T09:00", 6), ("2027-03-08T11:00", 26))

    def test_a_burst_across_a_gap_of_a_few_hours_warns(self):
        line = _line(THIS_WEEK, ("2027-03-10T09:00", 50), ("2027-03-10T12:30", 80))
        assert "At the rate of the last 4h it runs out about Wed 10 Mar 14:54" in line

    def test_a_point_of_rounding_is_not_a_rate(self):
        assert "runs out" not in _line(THIS_WEEK, ("2027-03-10T09:00", 89), ("2027-03-10T10:00", 90))
        assert "runs out" not in _line(THIS_WEEK, ("2027-03-07T23:05", 0), ("2027-03-07T23:10", 3))

    def test_nobody_goes_faster_in_the_last_hour(self):
        assert "faster" not in _line(THIS_WEEK, ("2027-03-14T20:20", 58), ("2027-03-14T22:20", 60))

    def test_almost_all_used_reads_as_used_up(self):
        assert "used up" in _line(THIS_WEEK, ("2027-03-10T09:00", 99.6))

    @pytest.mark.parametrize("used, kept", [
        ((60, 68, 76, 62), [60, 68, 76]),  # late, from a session that sat idle
        ((60, 68, 76, 75), [60, 68, 75]),
        ((47, 48, 49, 42, 49), [47, 48, 49, 49]),
        ((49, 42, 49), [49, 49]),
        ((30, 3, 31), [30, 31]),  # a typo, low or high, and its correction
        ((30, 90, 31), [30, 31]),
        ((90, 31), [31]),
    ])
    def test_a_reading_that_does_not_fit_is_left_out(self, used, kept):
        rows = _rows(THIS_WEEK, *[(f"2027-03-10T0{h}:00", u) for h, u in enumerate(used)])
        assert [r.used_percent for r in _this_week(rows)] == kept

    def test_a_lasting_drop_counts_as_soon_as_two_readings_agree(self):
        """A limit raised or reset early, or a wrong number sent twice."""
        rows = _rows(THIS_WEEK, *[(f"2027-03-09T{h:02}:00", 40 + 2 * h) for h in range(24)])
        for at, used, shown in (("09:00", 5, 86), ("09:05", 5, 86), ("09:10", 6, 6), ("09:12", 7, 7)):
            rows += _rows(THIS_WEEK, (f"2027-03-10T{at}", used))
            assert describe(rows, rows[-1].read_at).used_percent == shown

    def test_a_late_reading_does_not_silence_the_warning(self):
        rising = [("2027-03-10T09:00", 60), ("2027-03-10T10:00", 68), ("2027-03-10T11:00", 76)]
        for late in (75, 62):
            assert "runs out" in _line(THIS_WEEK, *rising, ("2027-03-10T11:02", late))

    def test_another_week_is_not_part_of_the_rate(self):
        rows = _rows(RAN_OUT, ("2027-03-07T22:00", 5)) + _rows(THIS_WEEK, ("2027-03-07T23:30", 40))
        assert "runs out" not in describe(rows, rows[-1].read_at).line

    def test_after_the_reset_it_asks(self):
        status = describe(_rows(RAN_OUT, ("2027-03-07T22:59", 98)), _at("2027-03-07T23:10"))
        assert status.stale
        assert status.line == "The week's quota reset at Sun 7 Mar 23:00 UTC; no reading since."

    def test_silent_with_no_readings_and_once_they_stop(self):
        assert describe([], _at(RAN_OUT)).line is None
        rows = _rows(RAN_OUT, ("2027-03-07T06:29", 77))
        assert describe(rows, rows[0].read_at + KEEP + timedelta(minutes=1)).line is None


class TestAFreeReset:
    """Only a person can say there is one: no gauge shows it."""

    def _line(self, until, *readings, resets_at=THIS_WEEK):
        rows = _rows(resets_at, *readings)
        rows[-1].free_reset_until = _at(until)
        return describe(rows, rows[-1].read_at).line

    def test_what_is_left_is_counted_to_its_expiry(self):
        assert self._line("2027-03-12T00:00", ("2027-03-10T01:25", 36)) == (
            "Week's quota: 36% used, 30% of the week gone. "
            "64% left until Fri 12 Mar 00:00 UTC, about 33% a day. No need to slow down: "
            "a free reset, good until Fri 12 Mar 00:00 UTC, fills the week again, unless it has been used by now."
        )

    def test_one_that_outlasts_the_week_does_not_move_the_deadline(self):
        line = self._line("2027-03-20T00:00", ("2027-03-10T01:25", 36))
        assert "left until Sun 14 Mar 23:00 UTC, about 13% a day. No need to slow down" in line

    def test_running_out_says_to_use_it_and_not_to_stop(self):
        line = self._line("2027-03-09T00:00", *TestAWeekThatRunsOut.readings[:4], resets_at=RAN_OUT)
        assert "runs out about Sun 7 Mar 09:21 UTC, 14h before the reset: ask the account's owner to use the free reset then" in line
        assert "finish what's in hand" not in line

    def test_used_up(self):
        assert self._line("2027-03-12T00:00", ("2027-03-10T01:25", 100)) == (
            "The week's quota is used up until Sun 14 Mar 23:00 UTC (in 4d 22h), but a free reset, "
            "good until Fri 12 Mar 00:00 UTC, fills it at once: ask the account's owner to use it."
        )

    def test_on_its_last_day_what_is_left_would_be_lost(self):
        line = self._line("2027-03-12T00:00", ("2027-03-11T13:00", 60), ("2027-03-11T15:00", 62))
        assert "goes unused: if chosen work is waiting, go faster" in line
        assert "What is left then is lost: ask the account's owner to use it just before. At" in line

    def test_it_is_not_spent_just_before_the_ordinary_reset(self):
        line = self._line("2027-03-20T00:00", ("2027-03-14T22:30", 100))
        assert line == "The week's quota is used up until Sun 14 Mar 23:00 UTC (in 30m)."
        line = self._line("2027-03-20T00:00", ("2027-03-14T18:00", 64), ("2027-03-14T20:00", 88))
        assert "free reset" not in line and "finish what's in hand" in line

    def test_an_expired_one_changes_nothing(self):
        reading = ("2027-03-10T01:25", 36)
        assert self._line("2027-03-10T01:00", reading) == _line(THIS_WEEK, reading)


def _in(**delta):
    return (datetime.now(timezone.utc) + timedelta(**delta)).isoformat()


@pytest.mark.asyncio
class TestRoutes:
    async def test_report_then_read(self, client, auth_headers):
        assert (await client.get("/api/users/me/quota", headers=auth_headers)).json() == {
            "line": None, "used_percent": None, "resets_at": None, "read_at": None,
            "free_reset_until": None, "stale": False,
        }
        reset = int((datetime.now(timezone.utc) + timedelta(days=4)).timestamp())  # as Claude Code logs it
        r = await client.post(
            "/api/users/me/quota", headers=auth_headers, json={"used_percent": 36, "resets_at": reset},
        )
        assert r.status_code == 200, r.text
        assert r.json()["line"].startswith("Week's quota: 36% used, 43% of the week gone.")
        # The reset is remembered.
        r = await client.post("/api/users/me/quota", headers=auth_headers, json={"used_percent": 37})
        assert r.status_code == 200 and r.json()["used_percent"] == 37
        assert (await client.get("/api/users/me/quota", headers=auth_headers)).json() == r.json()

    @pytest.mark.parametrize("body", [
        {"used_percent": 0.36, "resets_at": _in(days=3)},  # the log's fraction, not a percentage
        {"used_percent": -1, "resets_at": _in(days=3)},
        {"used_percent": 36, "resets_at": _in(hours=-1)},
        {"used_percent": 36, "resets_at": _in(days=30)},
        {"used_percent": 36},  # no reset known yet
    ])
    async def test_refused(self, client, auth_headers, body):
        r = await client.post("/api/users/me/quota", headers=auth_headers, json=body)
        assert r.status_code == 422, r.text
        assert await OxydeQuotaReading.objects.count() == 0

    async def test_more_than_the_limit_is_all_of_it(self, client, auth_headers):
        r = await client.post(
            "/api/users/me/quota", headers=auth_headers, json={"used_percent": 102, "resets_at": _in(days=3)},
        )
        assert r.json()["used_percent"] == 100 and "used up" in r.json()["line"]

    @pytest.mark.parametrize("form", [
        lambda at: at.astimezone(timezone(timedelta(hours=-5))).isoformat(),
        lambda at: int(at.timestamp() * 1000),
    ])
    async def test_other_ways_to_write_the_reset(self, client, auth_headers, form):
        at = (datetime.now(timezone.utc) + timedelta(days=3)).replace(microsecond=0)
        r = await client.post(
            "/api/users/me/quota", headers=auth_headers, json={"used_percent": 36, "resets_at": form(at)},
        )
        assert datetime.fromisoformat(r.json()["resets_at"]) == at

    async def test_a_repeated_reading_adds_no_rows(self, test_user):
        now = datetime.now(timezone.utc)
        for minute in range(5):
            status = await QuotaService().report(
                test_user, QuotaReport(used_percent=36, resets_at=now + timedelta(days=4, seconds=minute % 2)),
                now + timedelta(minutes=minute),
            )
        assert await OxydeQuotaReading.objects.count() == 2
        assert status.read_at == now + timedelta(minutes=4)

    async def test_a_free_reset_is_remembered_until_it_is_used(self, test_user):
        now = datetime.now(timezone.utc)
        until = now + timedelta(days=2)

        async def report(minutes, used, **more):
            return (await QuotaService().report(
                test_user, QuotaReport(used_percent=used, resets_at=now + timedelta(days=4), **more),
                now + timedelta(minutes=minutes),
            )).free_reset_until

        assert await report(0, 36, free_reset_until=until) == until
        for minute in (1, 2, 3):  # the last of these adds no row
            assert await report(minute, 36) == until
        assert await report(60, 80) == until
        assert await report(70, 2) == until  # one low reading could be a mistake
        assert await report(85, 3) is None
        assert await report(100, 5) is None
        # Another one, and taking it back.
        assert await report(110, 6, free_reset_until=until + timedelta(days=1)) == until + timedelta(days=1)
        assert await report(120, 7) == until + timedelta(days=1)
        assert await report(130, 8, free_reset_until=now) is None
        assert await report(140, 9) is None

    @pytest.mark.parametrize("used, kept", [
        ((85, 25, 33, 41, 90), [True, True, False, False, False]),  # used while nobody reported
        ((36, 1, 37, 38), [True, True, True, True]),  # one mistake right after saying so
    ])
    async def test_only_a_lasting_drop_means_it_was_used(self, test_user, used, kept):
        now = datetime.now(timezone.utc)
        known = []
        for hour, percent in enumerate(used):
            status = await QuotaService().report(test_user, QuotaReport(
                used_percent=percent, resets_at=now + timedelta(days=4),
                free_reset_until=None if hour else now + timedelta(days=2),
            ), now + timedelta(hours=hour))
            known.append(status.free_reset_until is not None)
        assert known == kept

    async def test_a_free_reset_with_the_wrong_date(self, client, auth_headers):
        body = {"used_percent": 36, "resets_at": _in(days=4)}
        r = await client.post(
            "/api/users/me/quota", headers=auth_headers, json={**body, "free_reset_until": _in(days=400)},
        )
        assert r.status_code == 422 and "more than 90 days ahead" in r.json()["detail"]
        r = await client.post(
            "/api/users/me/quota", headers=auth_headers, json={**body, "free_reset_until": _in(minutes=-1)},
        )
        assert r.json()["free_reset_until"] is None and "No free reset is counted" in r.json()["line"]

    async def test_a_free_reset_by_its_date(self, client, auth_headers):
        day = (datetime.now(timezone.utc) + timedelta(days=2)).date().isoformat()
        r = await client.post("/api/users/me/quota", headers=auth_headers, json={
            "used_percent": 36, "resets_at": _in(days=4), "free_reset_until": day,
        })
        assert r.json()["free_reset_until"] == f"{day}T00:00:00Z"

    async def test_whose_reading_an_agent_reports(self, test_user, test_team, test_project):
        scoped = (await AgentService().create(
            AgentCreate(name="Scoped"), test_user, test_team.id, project_id=test_project.id,
        ))[0]
        await QuotaService().report(scoped, QuotaReport(used_percent=36, resets_at=_in(days=4)))
        assert (await QuotaService().status(test_user)).used_percent == 36
        # With no owner left, an agent has only its own.
        scoped.parent_user_id = None
        assert (await QuotaService().status(scoped)).line is None

    async def test_only_the_person_and_their_agents_see_it(
        self, client, auth_headers, auth_headers2, test_user, test_team,
    ):
        agent = (await AgentService().create(AgentCreate(name="Quill"), test_user, test_team.id))[0]
        reported = await QuotaService().report(agent, QuotaReport(used_percent=36, resets_at=_in(days=4)))
        mine = (await client.get("/api/users/me/quota", headers=auth_headers)).json()
        assert mine["line"] == reported.line
        assert (await client.get("/api/users/me/quota", headers=auth_headers2)).json()["line"] is None

    async def test_old_rows_go_as_new_ones_arrive(self, test_user):
        now = datetime.now(timezone.utc)
        for days in (20, 1):
            await OxydeQuotaReading.objects.create(
                user_id=test_user.id, used_percent=5, resets_at=now, read_at=now - timedelta(days=days),
            )
        await QuotaService().report(test_user, QuotaReport(used_percent=36, resets_at=now + timedelta(days=4)))
        assert await OxydeQuotaReading.objects.count() == 2


@pytest.mark.asyncio
async def test_ready_and_start_carry_the_line(test_project, test_user):
    todo = await _make_issue(test_project, test_user, title="chosen", status=IssueStatus.TODO)
    with acting_as(test_user):
        assert "quota" not in await tools.issue_ready()
        said = await tools.quota_report(used_percent=36, resets_at=_in(days=4))
        assert (await tools.issue_ready())["quota"] == said["line"]
        started = await tools.issue_start(todo.identifier)
        assert started["status"] == "in_progress" and started["quota"] == said["line"]
        await OxydeQuotaReading.objects.filter(user_id=test_user.id).update(
            read_at=datetime.now(timezone.utc) - timedelta(hours=1),
        )
        assert "report the current number with quota_report" in (await tools.issue_ready())["quota"]


@pytest.mark.asyncio
async def test_a_failed_lookup_costs_the_call_nothing(test_project, test_user, monkeypatch, caplog):
    async def broken(self, user, now=None, project_id=None):
        raise RuntimeError("database is locked")

    monkeypatch.setattr(QuotaService, "status", broken)
    todo = await _make_issue(test_project, test_user, title="chosen", status=IssueStatus.TODO)
    with acting_as(test_user):
        ready = await tools.issue_ready()
        assert "error" not in ready and "quota" not in ready
        started = await tools.issue_start(todo.identifier)
        assert started["status"] == "in_progress" and "quota" not in started
    assert "database is locked" in caplog.text
