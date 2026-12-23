"""An admin's admin and owner invitations go with their say in the team
(CHT-2374): accepting one from a second account would give back what a
demotion or removal took."""
from datetime import datetime, timedelta, timezone

import pytest

from app.enums import InvitationStatus, TeamActivityAction, TeamRole
from app.oxyde_models.team import OxydeTeam, OxydeTeamActivity, OxydeTeamInvitation, OxydeTeamMember
from app.oxyde_models.user import OxydeUser
from app.schemas.team import TeamInvitationCreate
from app.services.email_service import EmailService
from app.services.team_service import MembershipChanged, TeamService


@pytest.fixture
async def admin(test_team, test_user2):
    await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id, role=TeamRole.ADMIN)
    return test_user2


async def _invite(client, headers, team, email, role):
    made = await client.post(f"/api/teams/{team.id}/invitations", json={"email": email, "role": role}, headers=headers)
    assert made.status_code == 201, made.text
    return made.json()["id"]


async def _status(invitation_id):
    return (await OxydeTeamInvitation.objects.get(id=invitation_id)).status


@pytest.fixture(params=["demoted", "removed", "left"])
def lose_admin(request, client, auth_headers, auth_headers2, test_team, admin):
    url = f"/api/teams/{test_team.id}/members/{admin.id}"

    async def go():
        if request.param == "demoted":
            response = await client.patch(url, json={"role": "member"}, headers=auth_headers)
        else:
            response = await client.delete(url, headers=auth_headers if request.param == "removed" else auth_headers2)
        assert response.status_code in (200, 204), response.text
    go.how = request.param
    return go


async def test_admin_invitations_are_voided_and_member_ones_stay(
    client, auth_headers, auth_headers2, test_team, test_user, admin, lose_admin,
):
    theirs = await _invite(client, auth_headers2, test_team, "second@example.com", "admin")
    as_member = await _invite(client, auth_headers2, test_team, "new@example.com", "member")
    owners = await _invite(client, auth_headers, test_team, "other@example.com", "admin")
    elsewhere = await OxydeTeam.objects.create(name="Other", key="OTH")
    other_team = await OxydeTeamInvitation.objects.create(
        team_id=elsewhere.id, email="x@example.com", role=TeamRole.ADMIN, token="t", invited_by_id=admin.id,
        expires_at=(await OxydeTeamInvitation.objects.get(id=theirs)).expires_at,
    )

    await lose_admin()

    assert await _status(theirs) == InvitationStatus.EXPIRED
    for kept in (as_member, owners, other_team.id):
        assert await _status(kept) == InvitationStatus.PENDING
    logged = await OxydeTeamActivity.objects.filter(action=TeamActivityAction.INVITATION_INVALIDATED).all()
    actor = admin.id if lose_admin.how == "left" else test_user.id
    assert [(r.invitation_id, r.actor_id) for r in logged] == [(theirs, actor)]


async def test_an_owner_made_an_admin_keeps_their_admin_invitations(
    client, auth_headers, auth_headers2, test_team, admin,
):
    await OxydeTeamMember.objects.filter(user_id=admin.id).update(role=TeamRole.OWNER)
    sent = await _invite(client, auth_headers2, test_team, "second@example.com", "admin")
    await client.patch(f"/api/teams/{test_team.id}/members/{admin.id}", json={"role": "admin"}, headers=auth_headers)
    assert await _status(sent) == InvitationStatus.PENDING


async def test_an_invitation_on_its_way_during_the_demotion_is_refused(
    client, auth_headers, test_team, admin, lose_admin,
):
    await lose_admin()  # after the route's own check, as it were
    with pytest.raises(MembershipChanged):
        await TeamService().create_invitation(
            test_team, TeamInvitationCreate(email="second@example.com", role=TeamRole.ADMIN), admin)
    assert await OxydeTeamInvitation.objects.filter(team_id=test_team.id).count() == 0


async def _accept(client, email, invitation_id):
    await client.post("/api/auth/signup", json={"email": email, "password": "password123", "name": "Second"})
    login = await client.post("/api/auth/login", json={"email": email, "password": "password123"})
    token = (await OxydeTeamInvitation.objects.get(id=invitation_id)).token
    return await client.post(
        f"/api/teams/invitations/{token}/accept", headers={"Authorization": f"Bearer {login.json()['access_token']}"})


@pytest.mark.parametrize("how", ["demoted before the upgrade", "deactivated"])
async def test_an_admin_invitation_needs_its_sender_to_still_be_an_admin(
    client, auth_headers2, test_team, admin, how,
):
    sent = await _invite(client, auth_headers2, test_team, "second@example.com", "admin")
    if how == "deactivated":
        await OxydeUser.objects.filter(id=admin.id).update(is_active=False)
    else:
        await OxydeTeamMember.objects.filter(user_id=admin.id).update(role=TeamRole.MEMBER)
    refused = await _accept(client, "second@example.com", sent)
    assert refused.status_code == 403 and "no longer an admin" in refused.json()["detail"]
    assert await _status(sent) == InvitationStatus.EXPIRED
    assert await OxydeTeamMember.objects.filter(team_id=test_team.id).count() == 2


async def test_an_admins_admin_invitation_still_makes_an_admin(client, auth_headers2, test_team, admin):
    sent = await _invite(client, auth_headers2, test_team, "second@example.com", "admin")
    accepted = await _accept(client, "second@example.com", sent)
    assert accepted.status_code == 200 and accepted.json()["role"] == "admin"


async def test_a_voided_invitation_is_gone(client, auth_headers2, test_team, lose_admin):
    sent = await _invite(client, auth_headers2, test_team, "second@example.com", "admin")
    await lose_admin()
    assert (await _accept(client, "second@example.com", sent)).status_code == 404


@pytest.mark.parametrize("step", ["role", "transfer"])
async def test_an_owner_made_an_admin_loses_only_owner_invitations(
    client, auth_headers, auth_headers2, test_team, test_user, admin, step,
):
    owner_one = await _invite(client, auth_headers, test_team, "a@example.com", "owner")
    admin_one = await _invite(client, auth_headers, test_team, "b@example.com", "admin")
    if step == "role":
        await OxydeTeamMember.objects.filter(user_id=admin.id).update(role=TeamRole.OWNER)
        response = await client.patch(
            f"/api/teams/{test_team.id}/members/{test_user.id}", json={"role": "admin"}, headers=auth_headers2)
        assert response.status_code == 200, response.text
    else:
        target = await OxydeTeamMember.objects.filter(user_id=admin.id).first()
        await TeamService().transfer_ownership(target, actor_id=test_user.id)
    assert await _status(owner_one) == InvitationStatus.EXPIRED
    assert await _status(admin_one) == InvitationStatus.PENDING


async def test_one_that_had_run_out_is_not_logged_as_voided(client, auth_headers2, test_team, admin, lose_admin):
    sent = await _invite(client, auth_headers2, test_team, "second@example.com", "admin")
    await OxydeTeamInvitation.objects.filter(id=sent).update(
        expires_at=datetime.now(timezone.utc) - timedelta(days=1))
    await lose_admin()
    assert await OxydeTeamActivity.objects.filter(action=TeamActivityAction.INVITATION_INVALIDATED).count() == 0


async def test_the_route_answers_409_and_sends_no_email(client, auth_headers2, test_team, admin, monkeypatch):
    """The demotion lands between the route's check and the insert."""
    sent = []
    monkeypatch.setattr(EmailService, "send_invitation_email", lambda *a, **kw: sent.append(a))
    looked_up = TeamService.get_live_invitation

    async def demoted_meanwhile(self, team_id, email):
        await OxydeTeamMember.objects.filter(user_id=admin.id).update(role=TeamRole.MEMBER)
        return await looked_up(self, team_id, email)

    monkeypatch.setattr(TeamService, "get_live_invitation", demoted_meanwhile)
    refused = await client.post(
        f"/api/teams/{test_team.id}/invitations", json={"email": "x@example.com", "role": "admin"}, headers=auth_headers2)
    assert refused.status_code == 409 and sent == []
