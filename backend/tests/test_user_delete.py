"""Deleting a human applies the agent-delete rule to the account and every
agent it owns (CHT-1467).

Before, `DELETE /users/me` removed the user row and let the database's
`users.parent_user_id ON DELETE CASCADE` delete their agents, skipping
the authored-content guard `DELETE /agents/{id}` has (CHT-1427) and
taking the agents' ritual-gate requests (ticket_limbo, still CASCADE)
with them.
"""
import pytest

from app.enums import LimboType
from app.oxyde_models.api_key import OxydeAPIKey
from app.oxyde_models.issue import OxydeIssue, OxydeIssueComment, OxydeTicketLimbo
from app.oxyde_models.team import OxydeTeamMember
from app.oxyde_models.user import OxydeUser
from app.schemas.agent import AgentCreate
from app.services.agent_service import AgentService
from app.services.user_service import UserDeletionRefusedError, UserService


@pytest.fixture
async def co_owner(test_team):
    """test_user owns test_team alone, and deleting a team's only owner is
    refused (CHT-1865, tested in test_team_ownership). The tests here are
    about authorship, so those that delete test_user give the team a
    second owner."""
    from app.enums import TeamRole

    other = await OxydeUser.objects.create(email="co-owner@example.com", hashed_password="x", name="Co-owner")
    await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=other.id, role=TeamRole.OWNER)
    return other


async def _issue(project, number, creator_id):
    return await OxydeIssue.objects.create(
        project_id=project.id, identifier=f"{project.key}-{number}", number=number, title="t",
        creator_id=creator_id,
    )


@pytest.mark.asyncio
async def test_a_human_who_authored_anything_is_not_deleted(co_owner, client, auth_headers, test_user, test_project):
    issue = await _issue(test_project, 501, test_user.id)

    response = await client.delete("/api/users/me", headers=auth_headers)

    assert response.status_code == 409, response.text
    detail = response.json()["detail"]
    assert test_user.name in detail and "it authored 1 issue." in detail
    assert await OxydeUser.objects.filter(id=test_user.id).count() == 1
    assert (await OxydeIssue.objects.get(id=issue.id)).creator_id == test_user.id
    assert await OxydeTeamMember.objects.filter(user_id=test_user.id).count() >= 1


async def _out_of_reach(*agents):
    """Agents no team owner can inherit: their team is gone (CHT-1844)."""
    await OxydeUser.objects.filter(id__in=[a.id for a in agents]).update(agent_team_id=None)


@pytest.mark.asyncio
async def test_an_agent_with_authored_work_passes_to_the_teams_owner(
    co_owner, client, auth_headers, test_user, test_team, test_project,
):
    """CHT-2353: it used to refuse the delete, with no way to hand it on.
    Its work keeps its author, and an agent that did nothing goes."""
    from app.enums import InboxEntryKind
    from app.oxyde_models.inbox import OxydeInboxEntry

    service = AgentService()
    worker, worker_key, _ = await service.create(AgentCreate(name="Worker"), test_user, test_team.id)
    idle, _, _ = await service.create(AgentCreate(name="Idle"), test_user, test_team.id)
    theirs, _ = await service.create_key(worker.id, co_owner)
    issue = await _issue(test_project, 502, co_owner.id)
    comment = await OxydeIssueComment.objects.create(issue_id=issue.id, author_id=worker.id, content="c")
    limbo = await OxydeTicketLimbo.objects.create(
        issue_id=issue.id, limbo_type=LimboType.CLOSE, requested_by_id=worker.id,
    )

    response = await client.delete("/api/users/me", headers=auth_headers)

    assert response.status_code == 204, response.text
    kept = await OxydeUser.objects.get(id=worker.id)
    assert kept.parent_user_id == co_owner.id and kept.parent_inherited_at is not None and kept.is_active
    assert (await OxydeIssueComment.objects.get(id=comment.id)).author_id == worker.id
    assert await OxydeTicketLimbo.objects.filter(id=limbo.id).count() == 1
    assert await OxydeUser.objects.filter(id=idle.id).count() == 0
    # The deleted account's key for it is gone; the co-owner's still works.
    for key, status in ((worker_key, 401), (theirs, 200)):
        assert (await client.get("/api/auth/me", headers={"Authorization": f"Bearer {key}"})).status_code == status
    [told] = await OxydeInboxEntry.objects.filter(
        recipient_user_id=co_owner.id, kind=InboxEntryKind.AGENT_STATUS,
    ).all()
    assert "deleted their account: agent Worker needs attention" in told.title
    assert "You now own the agent" in told.body


@pytest.mark.asyncio
async def test_an_inherited_agent_survives_its_heirs_account(co_owner, client, auth_headers2, test_user2, test_team):
    """CHT-2353: a member may not delete an agent they only inherited, so
    deleting their account must not do it either. It passes to the owner
    who joined the team first."""
    from datetime import datetime, timezone

    await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id)
    agent, _, _ = await AgentService().create(AgentCreate(name="Handed on"), test_user2, test_team.id)
    await OxydeUser.objects.filter(id=agent.id).update(parent_inherited_at=datetime.now(timezone.utc))

    assert (await client.delete("/api/users/me", headers=auth_headers2)).status_code == 204

    from app.services.team_service import TeamService
    [first, _] = await TeamService().acting_owner_ids(test_team.id)
    assert (await OxydeUser.objects.get(id=agent.id)).parent_user_id == first


@pytest.mark.asyncio
async def test_a_registrar_whose_identity_authored_work_passes_with_it(
    co_owner, client, auth_headers, test_user, test_team, test_project,
):
    """Deleting it would retire the identity just passed on."""
    from tests.test_agent_register import _register, _registrar

    registrar, key = await _registrar(client, auth_headers, team_id=test_team.id)
    identity = (await _register(client, key)).json()["agent"]["id"]
    issue = await _issue(test_project, 510, co_owner.id)
    await OxydeIssueComment.objects.create(issue_id=issue.id, author_id=identity, content="c")

    assert (await client.delete("/api/users/me", headers=auth_headers)).status_code == 204

    for agent_id in (registrar, identity):
        row = await OxydeUser.objects.get(id=agent_id)
        assert row.parent_user_id == co_owner.id and row.is_active


@pytest.mark.asyncio
async def test_an_agent_with_work_and_nobody_to_inherit_it_still_refuses(
    co_owner, client, auth_headers, test_user, test_team, test_project,
):
    """The bypass CHT-1467 closed stays closed."""
    worker, _, _ = await AgentService().create(AgentCreate(name="Worker"), test_user, test_team.id)
    issue = await _issue(test_project, 509, co_owner.id)
    await OxydeIssueComment.objects.create(issue_id=issue.id, author_id=worker.id, content="c")
    await _out_of_reach(worker)

    response = await client.delete("/api/users/me", headers=auth_headers)

    assert response.status_code == 409, response.text
    assert f"'Worker' ({worker.id[:8]}) authored 1 issue comment." in response.json()["detail"]
    assert await OxydeUser.objects.filter(id__in=[worker.id, test_user.id]).count() == 2


@pytest.mark.asyncio
async def test_refusal_reports_the_users_and_each_agents_counts(co_owner, test_user, test_team, test_project):
    service = AgentService()
    agent, _, _ = await service.create(AgentCreate(name="Writer"), test_user, test_team.id)
    await _issue(test_project, 503, test_user.id)
    await _issue(test_project, 504, agent.id)
    await _issue(test_project, 505, agent.id)
    await _out_of_reach(agent)

    with pytest.raises(UserDeletionRefusedError) as refused:
        await UserService().delete(test_user)

    assert refused.value.counts["issues"] == 1
    assert refused.value.agent_counts[agent.id]["issues"] == 2
    assert refused.value.agent_names == {agent.id: "Writer"}
    assert "it authored 1 issue;" in str(refused.value)
    assert f"'Writer' ({agent.id[:8]}) authored 2 issues." in str(refused.value)


@pytest.mark.asyncio
async def test_agents_with_the_same_name_are_reported_separately(co_owner, test_user, test_team, test_project):
    """Agent names are not unique; the refusal must not fold two into one."""
    service = AgentService()
    first, _, _ = await service.create(AgentCreate(name="Worker"), test_user, test_team.id)
    second, _, _ = await service.create(AgentCreate(name="Worker"), test_user, test_team.id)
    await _issue(test_project, 506, first.id)
    await _issue(test_project, 507, second.id)
    await _issue(test_project, 508, second.id)
    await _out_of_reach(first, second)

    with pytest.raises(UserDeletionRefusedError) as refused:
        await UserService().delete(test_user)

    assert refused.value.agent_counts[first.id]["issues"] == 1
    assert refused.value.agent_counts[second.id]["issues"] == 2
    message = str(refused.value)
    assert f"'Worker' ({first.id[:8]}) authored 1 issue" in message
    assert f"'Worker' ({second.id[:8]}) authored 2 issues" in message


@pytest.mark.asyncio
async def test_gate_clearances_and_blocker_resolutions_count_as_authored(
    co_owner, test_user, test_project, test_issue, make_ritual,
):
    """A human who only approved gates is still the record of who did."""
    from app.oxyde_models.issue import OxydeTicketLimboBlocker

    other = await OxydeUser.objects.create(email="req@example.com", hashed_password="x", name="Requester")
    ritual = await make_ritual()
    limbo = await OxydeTicketLimbo.objects.create(
        issue_id=test_issue.id, limbo_type=LimboType.CLOSE, requested_by_id=other.id, cleared_by_id=test_user.id,
    )
    await OxydeTicketLimboBlocker.objects.create(limbo_id=limbo.id, ritual_id=ritual.id, resolved_by_id=test_user.id)
    # test_issue was created by test_user; leave only the gate attribution.
    await OxydeIssue.objects.filter(id=test_issue.id).update(creator_id=other.id)

    with pytest.raises(UserDeletionRefusedError) as refused:
        await UserService().delete(test_user)

    counts = {kind: n for kind, n in refused.value.counts.items() if n}
    assert counts == {"ritual gate clearances": 1, "ritual blocker resolutions": 1}
    assert "1 ritual gate clearance, 1 ritual blocker resolution" in str(refused.value)


@pytest.mark.asyncio
async def test_a_non_agent_row_naming_the_user_as_parent_refuses_the_delete(client, auth_headers, test_user):
    """Legacy or hand-edited data: a non-agent row with parent_user_id set.
    The RESTRICT applies to it, so the delete must refuse with a 409 that
    names it, not fail with a 500 or delete a login account."""
    child = await OxydeUser.objects.create(
        email="child@example.com", hashed_password="x", name="Child", parent_user_id=test_user.id,
    )

    response = await client.delete("/api/users/me", headers=auth_headers)

    assert response.status_code == 409, response.text
    detail = response.json()["detail"]
    assert f"'Child' ({child.id[:8]})" in detail and "not agents" in detail
    assert await OxydeUser.objects.filter(id=child.id).count() == 1
    assert await OxydeUser.objects.filter(id=test_user.id).count() == 1


@pytest.mark.asyncio
async def test_a_human_whose_agents_authored_nothing_is_deleted_with_them(
    co_owner, client, auth_headers, test_user, test_team,
):
    service = AgentService()
    agents = [
        (await service.create(AgentCreate(name=name), test_user, test_team.id))[0] for name in ("A", "B")
    ]

    response = await client.delete("/api/users/me", headers=auth_headers)

    assert response.status_code == 204, response.text
    assert await OxydeUser.objects.filter(id=test_user.id).count() == 0
    for agent in agents:
        assert await OxydeUser.objects.filter(id=agent.id).count() == 0
        assert await OxydeAPIKey.objects.filter(principal_user_id=agent.id).count() == 0
    assert await OxydeAPIKey.objects.filter(holder_user_id=test_user.id).count() == 0
    assert await OxydeTeamMember.objects.filter(user_id=test_user.id).count() == 0


@pytest.mark.asyncio
async def test_another_humans_agents_are_untouched(co_owner, client, auth_headers, test_user, test_user2, test_team):
    other, _, _ = await AgentService().create(AgentCreate(name="Theirs"), test_user2, test_team.id)

    response = await client.delete("/api/users/me", headers=auth_headers)

    assert response.status_code == 204, response.text
    assert await OxydeUser.objects.filter(id=other.id).count() == 1
    assert await OxydeAPIKey.objects.filter(principal_user_id=other.id).count() == 1


@pytest.mark.asyncio
async def test_an_agent_cannot_delete_itself_through_users_me(client, test_user, test_team):
    """An agent's own key used to delete it here, without the owner's say
    and without the authored-content guard."""
    agent, key, _ = await AgentService().create(AgentCreate(name="Self"), test_user, test_team.id)

    response = await client.delete("/api/users/me", headers={"Authorization": f"Bearer {key}"})

    assert response.status_code == 403, response.text
    assert await OxydeUser.objects.filter(id=agent.id).count() == 1
    assert await OxydeUser.objects.filter(id=test_user.id).count() == 1


@pytest.mark.asyncio
async def test_the_database_refuses_to_delete_a_human_who_still_has_agents(test_user, test_team):
    """The backstop (0020): any path that deletes the user row directly
    fails instead of cascading to the agents."""
    from oxyde import execute_raw

    agent, _, _ = await AgentService().create(AgentCreate(name="Kept"), test_user, test_team.id)
    assert (await execute_raw("PRAGMA foreign_keys"))[0]["foreign_keys"] == 1

    with pytest.raises(Exception, match="FOREIGN KEY"):
        await OxydeUser.objects.filter(id=test_user.id).delete()

    assert await OxydeUser.objects.filter(id=agent.id).count() == 1
    assert await OxydeUser.objects.filter(id=test_user.id).count() == 1


async def _entry(recipient_id, team_id, source_id=None, title="t"):
    from app.enums import InboxEntryKind
    from app.oxyde_models.inbox import OxydeInboxEntry

    return await OxydeInboxEntry.objects.create(
        recipient_user_id=recipient_id, kind=InboxEntryKind.MENTION, team_id=team_id,
        source_user_id=source_id, title=title,
    )


@pytest.mark.asyncio
async def test_a_deleted_users_inbox_goes_and_their_name_leaves_others(
    co_owner, client, auth_headers, test_user, test_user2, test_team,
):
    """CHT-1540: inbox_entries has no foreign key on either column, so a
    delete used to leave the deleted user's own entries behind and their
    id on entries they triggered for others."""
    from app.oxyde_models.inbox import OxydeInboxEntry

    agent, _, _ = await AgentService().create(AgentCreate(name="Helper"), test_user, test_team.id)
    await _entry(test_user.id, test_team.id, source_id=test_user2.id)
    await _entry(agent.id, test_team.id)
    triggered = await _entry(test_user2.id, test_team.id, source_id=test_user.id)
    by_agent = await _entry(test_user2.id, test_team.id, source_id=agent.id)
    untouched = await _entry(test_user2.id, test_team.id, source_id=co_owner.id)
    before = triggered.updated_at

    response = await client.delete("/api/users/me", headers=auth_headers)

    assert response.status_code == 204, response.text
    assert await OxydeInboxEntry.objects.filter(recipient_user_id__in=[test_user.id, agent.id]).count() == 0
    triggered = await OxydeInboxEntry.objects.get(id=triggered.id)
    assert triggered.source_user_id is None
    assert triggered.updated_at > before  # a synced device re-fetches it
    assert (await OxydeInboxEntry.objects.get(id=by_agent.id)).source_user_id is None
    assert (await OxydeInboxEntry.objects.get(id=untouched.id)).source_user_id == co_owner.id


@pytest.mark.asyncio
async def test_a_deleted_agents_inbox_goes_too(test_user, test_user2, test_team):
    from app.oxyde_models.inbox import OxydeInboxEntry

    agent, _, _ = await AgentService().create(AgentCreate(name="Helper"), test_user, test_team.id)
    await _entry(agent.id, test_team.id, source_id=test_user2.id)
    theirs = await _entry(test_user2.id, test_team.id, source_id=agent.id)

    await AgentService().delete(agent)

    assert await OxydeInboxEntry.objects.filter(recipient_user_id=agent.id).count() == 0
    assert (await OxydeInboxEntry.objects.get(id=theirs.id)).source_user_id is None


@pytest.mark.asyncio
async def test_an_inbox_entry_naming_a_missing_sender_does_not_send_its_id(client, auth_headers, test_user, test_team):
    """A row left by a delete before CHT-1540: its sender's id names no one,
    and the web app would offer to reassign the issue back to it."""
    await _entry(test_user.id, test_team.id, source_id="gone-user-id")
    response = await client.get("/api/inbox", headers=auth_headers)
    assert response.status_code == 200, response.text
    entries = response.json()
    assert isinstance(entries, list)
    row = next(e for e in entries if e["title"] == "t")
    assert row["source_user_id"] is None
    assert row["source_user_name"] is None


@pytest.mark.asyncio
async def test_a_refused_delete_leaves_every_inbox_alone(client, auth_headers, test_user, test_user2, test_team, test_project):
    """The cleanup runs after the refusal checks, inside the delete's
    transaction: a refused delete (here, authored work and sole
    ownership) changes no inbox (CHT-1540 review)."""
    from app.oxyde_models.inbox import OxydeInboxEntry

    await _issue(test_project, 1, test_user.id)
    own = await _entry(test_user.id, test_team.id, source_id=test_user2.id)
    theirs = await _entry(test_user2.id, test_team.id, source_id=test_user.id)

    response = await client.delete("/api/users/me", headers=auth_headers)

    assert response.status_code == 409, response.text
    assert await OxydeInboxEntry.objects.filter(id=own.id).count() == 1
    assert (await OxydeInboxEntry.objects.get(id=theirs.id)).source_user_id == test_user.id


@pytest.mark.asyncio
async def test_invitations_a_deleted_person_sent_stay_with_no_sender(co_owner, client, auth_headers, test_user, test_team):
    """CHT-1504: deleting an account used to delete every invitation it had
    sent, pending ones for other people included. They stay, unsigned, and
    the team's log no longer says they were cancelled."""
    from datetime import datetime, timedelta, timezone

    from app.enums import InvitationStatus, TeamActivityAction
    from app.oxyde_models.team import OxydeTeamActivity, OxydeTeamInvitation

    invitation = await OxydeTeamInvitation.objects.create(
        team_id=test_team.id, email="bob@example.com", token="cht1504-token", invited_by_id=test_user.id,
        expires_at=datetime.now(timezone.utc) + timedelta(days=7),
    )

    response = await client.delete("/api/users/me", headers=auth_headers)

    assert response.status_code == 204, response.text
    survivor = await OxydeTeamInvitation.objects.get(id=invitation.id)
    assert survivor.invited_by_id is None
    assert survivor.status == InvitationStatus.PENDING
    assert await OxydeTeamActivity.objects.filter(
        team_id=test_team.id, action=TeamActivityAction.INVITATION_CANCELLED,
    ).count() == 0


@pytest.mark.asyncio
@pytest.mark.parametrize("role", ["ADMIN", "OWNER"])
async def test_admin_and_owner_invitations_a_deleted_person_sent_are_voided(
    co_owner, client, auth_headers, test_user, test_team, role,
):
    """PR #631 review I1/I2: an owner invitation with no sender can never be
    accepted (CHT-1868), and an admin one would grant admin on the word of
    an account that is gone. Both are voided and logged; the address can be
    invited again."""
    from datetime import datetime, timedelta, timezone

    from app.enums import InvitationStatus, TeamActivityAction, TeamRole
    from app.oxyde_models.team import OxydeTeamActivity, OxydeTeamInvitation

    invitation = await OxydeTeamInvitation.objects.create(
        team_id=test_team.id, email="eve@example.com", role=TeamRole[role], token=f"cht1504-{role}",
        invited_by_id=test_user.id, expires_at=datetime.now(timezone.utc) + timedelta(days=7),
    )

    assert (await client.delete("/api/users/me", headers=auth_headers)).status_code == 204

    voided = await OxydeTeamInvitation.objects.get(id=invitation.id)
    assert (voided.status, voided.invited_by_id) == (InvitationStatus.EXPIRED, None)
    [logged] = await OxydeTeamActivity.objects.filter(
        team_id=test_team.id, action=TeamActivityAction.INVITATION_INVALIDATED,
    ).all()
    assert logged.invitation_id == invitation.id
    preview = await client.get(f"/api/teams/invitations/{invitation.token}")
    assert preview.status_code == 404  # the invite page no longer offers it


@pytest.mark.asyncio
@pytest.mark.parametrize("path", ["agent_delete", "owner_delete"])
async def test_an_agents_admin_invitations_are_voided_when_it_is_deleted(
    co_owner, client, auth_headers, test_user, test_team, path,
):
    """PR #631 re-review: an agent can hold a team role (old data, a hand
    edit), so it can have sent an admin invitation. Deleting the agent, on
    its own or with the person who owns it, voids it like a person's."""
    from datetime import datetime, timedelta, timezone

    from app.enums import InvitationStatus, TeamRole
    from app.oxyde_models.team import OxydeTeamInvitation

    service = AgentService()
    agent, _, _ = await service.create(AgentCreate(name="Inviter"), test_user, test_team.id)
    await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=agent.id, role=TeamRole.ADMIN)
    invitation = await OxydeTeamInvitation.objects.create(
        team_id=test_team.id, email="mallory@example.com", role=TeamRole.ADMIN, token=f"cht1504-agent-{path}",
        invited_by_id=agent.id, expires_at=datetime.now(timezone.utc) + timedelta(days=7),
    )

    if path == "agent_delete":
        await service.delete(await OxydeUser.objects.get(id=agent.id))
    else:
        assert (await client.delete("/api/users/me", headers=auth_headers)).status_code == 204

    voided = await OxydeTeamInvitation.objects.get(id=invitation.id)
    assert (voided.status, voided.invited_by_id) == (InvitationStatus.EXPIRED, None)
