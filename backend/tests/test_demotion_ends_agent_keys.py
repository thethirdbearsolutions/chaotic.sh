"""Making an owner or admin a plain member ends what they hold for agents
they may no longer manage (CHT-2352): keys, connections, and the session
identities a borrowed registrar key registered."""
import pytest

from app.enums import InboxEntryKind, TeamRole
from app.oxyde_models.api_key import OxydeAPIKey
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.oauth import OxydeHolderSession
from app.oxyde_models.team import OxydeTeamMember
from app.oxyde_models.user import OxydeUser
from tests.test_agent_register import _bearer, _register, _registrar


@pytest.fixture
async def admin(test_team, test_user2):
    """test_user2, an admin of the team test_user owns."""
    await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id, role=TeamRole.ADMIN)
    return test_user2


async def _set_role(client, headers, team, user, role):
    response = await client.patch(f"/api/teams/{team.id}/members/{user.id}", json={"role": role}, headers=headers)
    assert response.status_code == 200, response.text


async def _agent(client, headers, team, name):
    made = await client.post(f"/api/teams/{team.id}/agents", json={"name": name}, headers=headers)
    assert made.status_code == 201, made.text
    return made.json()["id"], made.json()["api_key"]


async def _signs_in(client, key):
    return (await client.get("/api/auth/me", headers=_bearer(key))).status_code == 200


async def test_a_key_minted_as_admin_for_anothers_agent_stops(
    client, auth_headers, auth_headers2, test_team, test_user, admin,
):
    bot, owners_key = await _agent(client, auth_headers, test_team, "Owner's bot")
    _, own_key = await _agent(client, auth_headers2, test_team, "Admin's bot")
    borrowed = (await client.post(f"/api/agents/{bot}/keys", headers=auth_headers2)).json()["key"]
    personal = (await client.post("/api/api-keys", json={"name": "me"}, headers=auth_headers2)).json()["key"]
    assert await _signs_in(client, borrowed)

    await _set_role(client, auth_headers, test_team, admin, "member")

    assert not await _signs_in(client, borrowed)
    for untouched in (owners_key, own_key, personal):
        assert await _signs_in(client, untouched)


async def test_still_an_admin_changes_nothing(client, auth_headers, auth_headers2, test_team, admin):
    bot, _ = await _agent(client, auth_headers, test_team, "Owner's bot")
    borrowed = (await client.post(f"/api/agents/{bot}/keys", headers=auth_headers2)).json()["key"]
    for role in ("owner", "admin"):
        await _set_role(client, auth_headers, test_team, admin, role)
        assert await _signs_in(client, borrowed)


async def test_identities_registered_with_a_borrowed_registrar_key_pass_on(
    client, auth_headers, auth_headers2, test_team, test_user, admin,
):
    registrar, _ = await _registrar(client, auth_headers, team_id=test_team.id)
    borrowed = (await client.post(f"/api/agents/{registrar}/keys", headers=auth_headers2)).json()["key"]
    session = (await _register(client, borrowed)).json()
    identity = session["agent"]["id"]
    assert (await OxydeUser.objects.get(id=identity)).parent_user_id == admin.id

    await _set_role(client, auth_headers, test_team, admin, "member")

    assert (await _register(client, borrowed)).status_code == 401
    assert not await _signs_in(client, session["api_key"])
    row = await OxydeUser.objects.get(id=identity)
    assert row.parent_user_id == test_user.id and row.parent_inherited_at is not None and row.is_active
    assert (await client.post(f"/api/agents/{identity}/keys", headers=auth_headers2)).status_code == 403


async def test_identities_of_their_own_registrar_stay_theirs(
    client, auth_headers, auth_headers2, test_team, admin,
):
    _, key = await _registrar(client, auth_headers2, team_id=test_team.id)
    session = (await _register(client, key)).json()

    await _set_role(client, auth_headers, test_team, admin, "member")

    assert await _signs_in(client, session["api_key"])
    assert (await OxydeUser.objects.get(id=session["agent"]["id"])).parent_user_id == admin.id


async def test_connections_they_answer_for_as_anothers_agent_end(
    client, auth_headers, auth_headers2, test_team, admin, monkeypatch,
):
    from tests.oauth_tokens import enable_oauth
    from tests.test_revocation_cascades import connector_token

    enable_oauth(monkeypatch)

    theirs, others = [
        await OxydeUser.objects.get(id=(await _agent(client, headers, test_team, name))[0])
        for headers, name in ((auth_headers2, "Theirs"), (auth_headers, "Another's"))
    ]
    await connector_token(theirs, test_team, admin)
    await connector_token(others, test_team, admin)

    await _set_role(client, auth_headers, test_team, admin, "member")

    live = await OxydeHolderSession.objects.filter(revoked_at__isnull=True).all()
    assert [s.principal_user_id for s in live] == [theirs.id]


async def test_an_owner_stepping_down_loses_them_and_the_other_owner_is_told(
    client, auth_headers, auth_headers2, test_team, test_user, admin,
):
    bot, _ = await _agent(client, auth_headers2, test_team, "Bot")
    borrowed = (await client.post(f"/api/agents/{bot}/keys", headers=auth_headers)).json()["key"]
    await _set_role(client, auth_headers, test_team, admin, "owner")

    await _set_role(client, auth_headers, test_team, test_user, "member")

    assert not await _signs_in(client, borrowed)
    assert await OxydeAPIKey.objects.filter(principal_user_id=bot, is_active=True).count() == 1
    [told] = await OxydeInboxEntry.objects.filter(
        recipient_user_id=admin.id, kind=InboxEntryKind.AGENT_STATUS,
    ).all()
    assert "is no longer an admin of the team: agent Bot needs attention" in told.title
