"""Making an owner or admin a plain member ends what they hold for agents
they may no longer manage (CHT-2352): keys, connections, and the session
identities a borrowed registrar key registered."""
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

import pytest

from app.enums import InboxEntryKind, TeamRole
from app.oxyde_models.api_key import OxydeAPIKey
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.oauth import OxydeHolderSession
from app.oxyde_models.team import OxydeTeamMember
from app.oxyde_models.user import OxydeUser
from app.services.team_service import TeamService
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


def _demoting_first(monkeypatch, where, demote):
    """Commit the demotion after the request's own checks, just before
    the transaction `where` opens."""
    module, name = where
    real, done = getattr(module, name), []

    @asynccontextmanager
    async def racing(*args, **kwargs):
        if not done:
            done.append(True)
            await demote()
        async with real(*args, **kwargs) as value:
            yield value

    monkeypatch.setattr(module, name, racing)


@pytest.fixture
def demote(test_team, test_user, admin):
    async def run():
        member = await OxydeTeamMember.objects.get(team_id=test_team.id, user_id=admin.id)
        await TeamService().update_member_role(member, TeamRole.MEMBER, actor_id=test_user.id)
    return run


async def test_an_agent_cannot_mint_with_a_key_a_demotion_just_ended(
    client, auth_headers, auth_headers2, test_team, admin, demote, monkeypatch,
):
    from app.api import api_keys

    bot, _ = await _agent(client, auth_headers, test_team, "Owner's bot")
    borrowed = (await client.post(f"/api/agents/{bot}/keys", headers=auth_headers2)).json()["key"]
    _demoting_first(monkeypatch, (api_keys, "atomic"), demote)

    minted = await client.post("/api/api-keys", json={"name": "again"}, headers=_bearer(borrowed))

    assert minted.status_code == 401
    assert await OxydeAPIKey.objects.filter(holder_user_id=admin.id, is_active=True).count() == 0


async def test_a_registrar_cannot_register_with_a_key_a_demotion_just_ended(
    client, auth_headers, auth_headers2, test_team, admin, demote, monkeypatch,
):
    from app.services import registration_service

    registrar, _ = await _registrar(client, auth_headers, team_id=test_team.id)
    borrowed = (await client.post(f"/api/agents/{registrar}/keys", headers=auth_headers2)).json()["key"]
    _demoting_first(monkeypatch, (registration_service, "revoking"), demote)

    refused = await _register(client, borrowed)

    assert refused.status_code == 403
    assert await OxydeUser.objects.filter(registered_by_id=registrar).count() == 0


async def test_a_code_redeemed_before_the_demotion_starts_no_session_after_it(
    client, auth_headers, test_team, admin, demote, monkeypatch,
):
    from app.services.token_service import TokenError, TokenService
    from tests.oauth_tokens import enable_oauth
    from tests.test_revocation_cascades import connector_token

    enable_oauth(monkeypatch)
    bot = await OxydeUser.objects.get(id=(await _agent(client, auth_headers, test_team, "Owner's bot"))[0])
    start = TokenService.start_session_from

    async def late(self, redeemed, **kwargs):
        await demote()
        return await start(self, redeemed, **kwargs)

    monkeypatch.setattr(TokenService, "start_session_from", late)
    with pytest.raises(TokenError):
        await connector_token(bot, test_team, admin)
    assert await OxydeHolderSession.objects.filter(revoked_at__isnull=True).count() == 0


async def test_an_identity_whose_registrar_was_deleted_is_not_theirs(
    client, auth_headers, auth_headers2, test_team, admin, demote,
):
    registrar, _ = await _registrar(client, auth_headers, team_id=test_team.id)
    borrowed = (await client.post(f"/api/agents/{registrar}/keys", headers=auth_headers2)).json()["key"]
    identity = (await _register(client, borrowed)).json()["agent"]["id"]
    assert (await client.delete(f"/api/agents/{registrar}", headers=auth_headers)).status_code == 204

    await demote()

    assert (await client.post(f"/api/agents/{identity}/reactivate", headers=auth_headers2)).status_code == 403
    # Retired already: nothing stopped, so nobody is told.
    assert await OxydeInboxEntry.objects.filter(kind=InboxEntryKind.AGENT_STATUS).count() == 0


async def test_an_ended_connection_is_told_and_recorded(
    client, auth_headers, auth_headers2, test_team, test_user, admin, demote, monkeypatch,
):
    from app.oxyde_models.oauth import OxydeRevocationEvent
    from tests.oauth_tokens import enable_oauth
    from tests.test_revocation_cascades import connector_token

    enable_oauth(monkeypatch)
    bot = await OxydeUser.objects.get(id=(await _agent(client, auth_headers, test_team, "Bot"))[0])
    await connector_token(bot, test_team, admin)

    member = await OxydeTeamMember.objects.get(team_id=test_team.id, user_id=admin.id)
    await TeamService().update_member_role(member, TeamRole.MEMBER, actor_id=admin.id)

    [told] = await OxydeInboxEntry.objects.filter(kind=InboxEntryKind.AGENT_STATUS).all()
    assert told.recipient_user_id == test_user.id and "A connection they had approved" in told.body
    assert "Mint a replacement key" not in told.body
    [event] = await OxydeRevocationEvent.objects.filter(reason="member_demoted").all()
    assert event.target_id == admin.id and event.team_id == test_team.id


async def test_the_creator_is_told_their_bot_stopped(
    client, auth_headers, auth_headers2, test_team, test_user, admin, demote,
):
    creator = await OxydeUser.objects.create(email="carol@example.com", hashed_password="x", name="Carol")
    await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=creator.id, role=TeamRole.MEMBER)
    bot, _ = await _agent(client, auth_headers, test_team, "Carol's bot")
    await OxydeUser.objects.filter(id=bot).update(parent_user_id=creator.id)
    await client.post(f"/api/agents/{bot}/keys", headers=auth_headers2)

    await demote()

    assert await OxydeInboxEntry.objects.filter(
        recipient_user_id=creator.id, kind=InboxEntryKind.AGENT_STATUS).count() == 1


async def test_with_no_owner_to_pass_to_the_identity_is_still_lost(
    client, auth_headers, auth_headers2, test_team, test_user, admin, demote,
):
    registrar, _ = await _registrar(client, auth_headers, team_id=test_team.id)
    borrowed = (await client.post(f"/api/agents/{registrar}/keys", headers=auth_headers2)).json()["key"]
    identity = (await _register(client, borrowed)).json()["agent"]["id"]
    await OxydeUser.objects.filter(id=test_user.id).update(is_active=False)

    await demote()

    assert (await client.post(f"/api/agents/{identity}/keys", headers=auth_headers2)).status_code == 403


async def test_a_key_that_had_expired_is_ended_without_a_notice(
    client, auth_headers, auth_headers2, test_team, admin, demote,
):
    bot, _ = await _agent(client, auth_headers, test_team, "Owner's bot")
    await client.post(f"/api/agents/{bot}/keys", headers=auth_headers2)
    held = OxydeAPIKey.objects.filter(holder_user_id=admin.id)
    await held.update(expires_at=datetime.now(timezone.utc) - timedelta(days=1))

    await demote()

    assert await OxydeAPIKey.objects.filter(holder_user_id=admin.id, is_active=True).count() == 0
    assert await OxydeInboxEntry.objects.filter(kind=InboxEntryKind.AGENT_STATUS).count() == 0
