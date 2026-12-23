"""A lasting owner has one session at a time (CHT-2358).

`POST /agents/register` with a `session`: the server says who is awake as
the identity, refuses a second session, and never lets two swap it.
"""
import asyncio
from datetime import datetime, timedelta, timezone

import pytest

from app.config import get_settings
from app.oxyde_models.api_key import OxydeAPIKey
from tests.test_agent_register import _bearer, _code, _register, _registrar

OWNER = "app:search"


@pytest.fixture
async def key(client, auth_headers, test_team):
    return (await _registrar(client, auth_headers, team_id=test_team.id))[1]


async def _wake(client, key, session, **body):
    return await _register(client, key, ref=OWNER, session=session, default_name="Search", **body)


async def _works(client, woken):
    me = await client.get("/api/auth/me", headers=_bearer(woken.json()["api_key"]))
    return me.status_code == 200


async def _quiet_for(minutes, session="a"):
    then = datetime.now(timezone.utc) - timedelta(minutes=minutes)
    # Its start too, as if it woke then: `session` "b" woke second and stays second.
    fields = {"last_used_at": then} | ({"created_at": then} if session == "a" else {})
    await OxydeAPIKey.objects.filter(session=session).update(**fields)
    return then


async def test_the_first_wake_makes_the_owner(client, key):
    woken = await _wake(client, key, "a", session_label="main")
    assert woken.status_code == 201, woken.text
    body = woken.json()
    assert (body["agent"]["name"], body["session"], body["asleep_since"]) == ("Search", "a", None)


async def test_a_second_session_is_told_who_is_awake_and_changes_nothing(client, key):
    first = await _wake(client, key, "a", session_label="main")
    second = await _wake(client, key, "b")
    assert second.status_code == 409 and _code(second) == "identity_awake"
    detail = second.json()["detail"]
    assert detail["held_by"] == "main" and detail["awake_since"] and detail["last_heard_at"]
    assert "Search is already awake: another session (main)" in detail["message"]
    assert await _works(client, first)


async def test_two_waking_at_once_leave_exactly_one(client, key):
    answers = await asyncio.gather(*(_wake(client, key, s) for s in "abcd"))
    assert sorted(a.status_code for a in answers) == [201, 409, 409, 409]


async def test_after_two_quiet_hours_the_next_session_wakes_as_the_same_owner(client, key):
    first = await _wake(client, key, "a")
    then = await _quiet_for(get_settings().default_lease_minutes + 1)
    second = await _wake(client, key, "b")
    assert second.status_code == 200, second.text
    assert second.json()["agent"]["id"] == first.json()["agent"]["id"]
    assert datetime.fromisoformat(second.json()["asleep_since"].replace("Z", "+00:00")) == then
    assert not await _works(client, first)


async def test_a_session_that_revoked_its_key_is_asleep(client, key):
    first = (await _wake(client, key, "a")).json()
    gone = await client.delete(f"/api/api-keys/{first['api_key_id']}", headers=_bearer(first["api_key"]))
    assert gone.status_code == 204, gone.text
    assert (await _wake(client, key, "b")).status_code == 200


async def test_a_replaced_session_never_takes_it_back_by_itself(client, key):
    await _wake(client, key, "a")
    second = await _wake(client, key, "b", wake="take_over", session_label="two")
    assert second.status_code == 200
    back = await _wake(client, key, "a", wake="renew")
    assert back.status_code == 409 and _code(back) == "identity_replaced"
    assert back.json()["detail"]["held_by"] == "two"
    # Not even once the other has gone quiet.
    await _quiet_for(600, session="b")
    assert _code(await _wake(client, key, "a", wake="renew")) == "identity_replaced"
    # Waking on purpose is another matter.
    assert (await _wake(client, key, "a")).status_code == 200


async def test_the_awake_session_renews_its_key_and_keeps_its_start(client, key):
    await _wake(client, key, "a")
    then = await _quiet_for(30)
    renewed = await _wake(client, key, "a", wake="renew")
    assert renewed.status_code == 200 and await _works(client, renewed)
    refused = await _wake(client, key, "b")
    since = datetime.fromisoformat(refused.json()["detail"]["awake_since"])
    assert since == then


async def test_a_registration_naming_no_session_cannot_take_an_awake_owner(client, key):
    first = await _wake(client, key, "a")
    refused = await _register(client, key, ref=OWNER)
    assert refused.status_code == 409 and _code(refused) == "identity_awake"
    assert await _works(client, first)


async def test_an_owner_registered_by_hand_is_not_taken_while_in_use(client, key):
    await _register(client, key, ref=OWNER, name="Search")
    refused = await _wake(client, key, "a")
    assert _code(refused) == "identity_awake" and "names no session" in refused.json()["detail"]["message"]
    assert (await _wake(client, key, "a", wake="take_over")).status_code == 200


async def test_with_no_session_the_newest_registration_still_wins(client, key):
    first = await _register(client, key)
    second = await _register(client, key)
    assert (first.status_code, second.status_code) == (201, 200)
    assert second.json()["session"] is None and second.json()["asleep_since"] is None
    assert not await _works(client, first) and await _works(client, second)


async def test_tickets_and_claims_are_the_owners_across_sessions(client, key, test_project):
    first = (await _wake(client, key, "a")).json()
    made = await client.post(
        f"/api/projects/{test_project.id}/issues", json={"title": "Rank the results"}, headers=_bearer(first["api_key"]),
    )
    assert made.status_code == 201, made.text
    issue = made.json()["id"]
    claim = await client.patch(f"/api/issues/{issue}", json={"assignee_id": first["agent"]["id"], "status": "in_progress"}, headers=_bearer(first["api_key"]))
    assert claim.status_code == 200, claim.text
    second = (await _wake(client, key, "b", wake="take_over")).json()
    now = (await client.get(f"/api/issues/{issue}", headers=_bearer(second["api_key"]))).json()
    assert now["assignee_id"] == second["agent"]["id"] == first["agent"]["id"]
    assert now["status"] == "in_progress" and now["lease_expires_at"]
    said = await client.post(f"/api/issues/{issue}/comments", json={"content": "Awake."}, headers=_bearer(second["api_key"]))
    assert said.json()["author_id"] == now["creator_id"]


async def test_an_owner_asleep_a_month_is_still_on_the_team(client, key, auth_headers, test_team, test_project):
    woken = (await _wake(client, key, "a")).json()
    owner = woken["agent"]["id"]
    assert woken["agent"]["asleep"] is False
    # One session's own identity, as unused as the owner: idle, not asleep.
    session = (await _register(client, key, ref="claude-code:session:1")).json()["agent"]["id"]
    then = datetime.now(timezone.utc) - timedelta(days=30)
    await OxydeAPIKey.objects.filter(principal_user_id__in=[owner, session]).update(created_at=then, last_used_at=then)

    agents = await client.get(f"/api/teams/{test_team.id}/agents", params={"hide_idle": True}, headers=auth_headers)
    listed = {a["id"]: a for a in agents.json()}
    assert session not in listed
    assert (listed[owner]["idle"], listed[owner]["asleep"]) == (False, True)
    roster = {e["user_id"]: e for e in (await client.get(
        f"/api/teams/{test_team.id}/roster", headers=auth_headers)).json()}
    assert session not in roster and roster[owner]["asleep"] is True

    issue = await client.post(
        f"/api/projects/{test_project.id}/issues", json={"title": "x", "assignee_id": owner}, headers=auth_headers)
    assert issue.status_code == 201 and issue.json()["assignee_id"] == owner
    comment = await client.post(
        f"/api/issues/{issue.json()['id']}/comments",
        json={"content": f"@{listed[owner]['mention_handle']} hello"}, headers=auth_headers)
    assert [r["id"] for r in comment.json()["recipients"]] == [owner], comment.text


async def test_putting_an_owner_to_sleep_shows_at_once(client, key, auth_headers):
    woken = (await _wake(client, key, "a")).json()
    await client.delete(f"/api/api-keys/{woken['api_key_id']}", headers=_bearer(woken["api_key"]))
    agent = (await client.get(f"/api/agents/{woken['agent']['id']}", headers=auth_headers)).json()
    assert (agent["asleep"], agent["idle"]) == (True, False)


async def test_the_same_session_waking_again_is_told_how_long_it_slept(client, key):
    first = (await _wake(client, key, "a")).json()
    await client.delete(f"/api/api-keys/{first['api_key_id']}", headers=_bearer(first["api_key"]))
    then = await _quiet_for(600)
    again = await _wake(client, key, "a")
    assert datetime.fromisoformat(again.json()["asleep_since"].replace("Z", "+00:00")) == then
    # Waking twice in a row is not sleeping in between.
    assert (await _wake(client, key, "a")).json()["asleep_since"] is None


async def test_renewing_never_makes_an_owner(client, key):
    refused = await _wake(client, key, "a", wake="renew")
    assert refused.status_code == 409 and _code(refused) == "identity_not_awake"


async def test_the_roster_and_waking_agree_about_a_key_registered_by_hand(client, key, auth_headers):
    first = (await _wake(client, key, "a")).json()
    await client.delete(f"/api/api-keys/{first['api_key_id']}", headers=_bearer(first["api_key"]))
    await _register(client, key, ref=OWNER)
    agent = (await client.get(f"/api/agents/{first['agent']['id']}", headers=auth_headers)).json()
    assert agent["asleep"] is False
    assert _code(await _wake(client, key, "b")) == "identity_awake"


async def test_a_replacement_by_hand_is_not_undone_by_a_renewal(client, key):
    await _wake(client, key, "a")
    await _register(client, key, ref=OWNER, wake="take_over")
    assert _code(await _wake(client, key, "a", wake="renew")) == "identity_replaced"


async def test_a_label_carries_no_control_characters(client, key):
    await _wake(client, key, "a", session_label="ma\x1b[31min\n")
    refused = await _wake(client, key, "b")
    assert refused.json()["detail"]["held_by"] == "ma[31min"
