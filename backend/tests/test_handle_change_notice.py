"""A rename or a team join that moves an @handle says so (CHT-1778).

Before: a person renamed "Claude MCP" (or joining with that name) made
``@claude-mcp`` name both them and the agent, so the agent's advertised
handle fell back to another one and nobody was told; and a rename that
lost a person their first word to an agent told them nothing either.
"""
import uuid
from unittest.mock import patch

from app.enums import AgentKind, InboxEntryKind, TeamRole
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.team import OxydeTeamMember
from app.oxyde_models.user import OxydeUser
from app.services.mention_handles import MentionDirectory
from app.utils.security import get_password_hash


async def _agent(team_id, name, *, owner):
    return await OxydeUser.objects.create(
        email=f"agent-{uuid.uuid4().hex}@agents.local", hashed_password=get_password_hash("pw-12345678"),
        name=name, is_agent=True, kind=AgentKind.ASSISTANT, agent_team_id=team_id, parent_user_id=owner.id,
    )


async def _join(team, user, role=TeamRole.MEMBER):
    await OxydeTeamMember.objects.create(team_id=team.id, user_id=user.id, role=role)


async def _notices():
    """(recipient, title, body) of every AGENT_STATUS entry."""
    rows = await OxydeInboxEntry.objects.filter(kind=InboxEntryKind.AGENT_STATUS.name).all()
    return sorted((e.recipient_user_id, e.title, e.body) for e in rows)


async def _handle(team, user_id):
    return (await MentionDirectory.for_team(team.id)).handle_for(user_id)


async def _invite_and_accept(client, team, admin_headers, user):
    from app.utils.security import create_access_token

    with patch("app.api.teams.EmailService.send_invitation_email") as send:
        created = await client.post(
            f"/api/teams/{team.id}/invitations", json={"email": user.email, "role": "member"}, headers=admin_headers,
        )
    assert created.status_code == 201, created.text
    token = send.call_args.kwargs["accept_url"].rsplit("/invite/", 1)[1]
    headers = {"Authorization": f"Bearer {create_access_token(data={'sub': user.id})}"}
    accepted = await client.post(f"/api/teams/invitations/{token}/accept", headers=headers)
    assert accepted.status_code == 200, accepted.text


async def _rename_me(client, headers, name):
    r = await client.patch("/api/users/me", json={"name": name}, headers=headers)
    assert r.status_code == 200, r.text
    return r.json()


class TestRenameIntoAnAgentsHandle:
    async def test_the_renamer_is_warned_and_the_agent_and_its_owner_are_told(
        self, client, test_team, test_user, test_user2, auth_headers2,
    ):
        await _join(test_team, test_user2)
        mcp = await _agent(test_team.id, "Claude MCP", owner=test_user)
        assert await _handle(test_team, mcp.id) == "claude-mcp"

        body = await _rename_me(client, auth_headers2, "Claude MCP")

        mine = await _handle(test_team, test_user2.id)
        assert mine == f"claude.{test_user2.id.replace('-', '')[:8]}"
        assert await _handle(test_team, mcp.id) == "claude"
        assert body["name"] == "Claude MCP"
        assert body["warnings"] == [
            "In team TEST, @claude-mcp no longer reaches the agent Claude MCP: it now names you and "
            "the agent Claude MCP, so it reaches no one. The agent is now reached as @claude.",
            f"In team TEST, @claude reaches the agent Claude MCP, not you; you are reached as @{mine}.",
        ]
        # The person goes by their previous name too, so the colliding
        # names stay readable (CHT-1778 review).
        why = 'Test User 2 renamed themselves "Claude MCP", so @claude-mcp no longer reaches '
        assert await _notices() == sorted([
            (mcp.id, "Your @handle in TEST is now @claude",
             why + "you: it now names you and Test User 2 (now named Claude MCP), so it reaches no one. "
             "You are now reached as @claude."),
            (test_user.id, "Your agent Claude MCP is now @claude in TEST",
             why + "it: it now names Test User 2 (now named Claude MCP) and the agent Claude MCP, so it "
             "reaches no one. Mention it as @claude."),
        ])
        rows = await OxydeInboxEntry.objects.filter(kind=InboxEntryKind.AGENT_STATUS.name).all()
        assert {(e.handle_user_id, e.source_user_id) for e in rows} == {(mcp.id, test_user2.id)}

    async def test_losing_a_first_word_to_an_agent_warns_and_notifies_no_one(
        self, client, test_team, test_user, test_user2, auth_headers2,
    ):
        await _join(test_team, test_user2)
        await _agent(test_team.id, "Claude MCP", owner=test_user)

        body = await _rename_me(client, auth_headers2, "Claude Evil")

        assert body["warnings"] == [
            "In team TEST, @claude reaches the agent Claude MCP, not you; you are reached as @claude-evil.",
        ]
        assert await _notices() == []

    async def test_a_rename_that_moves_nothing_has_no_warnings(self, client, test_team, test_user, auth_headers):
        await _agent(test_team.id, "Claude MCP", owner=test_user)

        body = await _rename_me(client, auth_headers, "Ada Lovelace")
        unchanged = await client.patch("/api/users/me", json={"tagline": "Hi"}, headers=auth_headers)

        assert body["warnings"] == [] and unchanged.json()["warnings"] == []
        assert await _notices() == []

    async def test_the_owner_who_renames_is_not_told_twice(self, client, test_team, test_user, auth_headers):
        """The owner gets the warning; the inbox entry goes to the agent only."""
        mcp = await _agent(test_team.id, "Claude MCP", owner=test_user)

        body = await _rename_me(client, auth_headers, "Claude MCP")

        assert any("no longer reaches the agent Claude MCP" in w for w in body["warnings"])
        assert [r for r, _, _ in await _notices()] == [mcp.id]

    async def test_every_team_of_the_renamer_is_checked(
        self, client, test_team, test_user, test_user2, auth_headers2,
    ):
        from app.oxyde_models.team import OxydeTeam

        other = await OxydeTeam.objects.create(name="Ops", key="OPS")
        await _join(other, test_user2)
        await _agent(other.id, "Claude MCP", owner=test_user2)

        body = await _rename_me(client, auth_headers2, "Claude MCP")

        assert body["warnings"][0].startswith("In team OPS, @claude-mcp no longer reaches")

    async def test_a_failure_to_report_does_not_fail_the_rename(
        self, client, test_team, test_user, auth_headers, caplog,
    ):
        from app.services.handle_changes import HandleWatch

        await _agent(test_team.id, "Claude MCP", owner=test_user)

        async def boom(self, **kw):
            raise RuntimeError("boom")

        with patch.object(HandleWatch, "_finish", boom):
            body = await _rename_me(client, auth_headers, "Claude MCP")

        assert body["name"] == "Claude MCP" and body["warnings"] == []
        assert "Could not report @handle changes" in caplog.text


class TestAgentRename:
    async def test_a_manager_renaming_an_agent_into_anothers_handle_is_warned(
        self, client, test_team, test_user, test_user2, auth_headers,
    ):
        await _join(test_team, test_user2)
        mcp = await _agent(test_team.id, "Claude MCP", owner=test_user2)
        bot = await _agent(test_team.id, "Helper", owner=test_user)

        r = await client.patch(f"/api/agents/{bot.id}", json={"name": "Claude MCP"}, headers=auth_headers)

        assert r.status_code == 200, r.text
        warnings = r.json()["warnings"]
        assert warnings[0] == (
            "In team TEST, @claude-mcp no longer reaches the agent Claude MCP: it now names the agent "
            "Claude MCP and the agent Helper (now named Claude MCP), so it reaches no one. The agent is now "
            f"reached as @{await _handle(test_team, mcp.id)}."
        )
        notices = await _notices()
        assert {r for r, _, _ in notices} == {mcp.id, test_user2.id}
        assert all('Test User renamed the agent Helper "Claude MCP"' in body for _, _, body in notices)

    async def test_an_agent_rename_that_moves_nothing_has_no_warnings(self, client, test_team, test_user, auth_headers):
        bot = await _agent(test_team.id, "Helper", owner=test_user)

        r = await client.patch(f"/api/agents/{bot.id}", json={"name": "Builder"}, headers=auth_headers)

        assert r.status_code == 200 and r.json()["warnings"] == []


class TestTeamJoin:
    async def test_joining_with_an_agents_name_tells_the_agent_and_its_owner(
        self, client, test_team, test_user, auth_headers, auth_headers2,
    ):
        joiner = await OxydeUser.objects.get(email="test2@example.com")
        joiner.name = "Claude MCP"
        await joiner.save(update_fields={"name"})
        mcp = await _agent(test_team.id, "Claude MCP", owner=test_user)

        with patch("app.api.teams.EmailService.send_invitation_email") as send:
            created = await client.post(
                f"/api/teams/{test_team.id}/invitations",
                json={"email": joiner.email, "role": "member"}, headers=auth_headers,
            )
        assert created.status_code == 201, created.text
        token = send.call_args.kwargs["accept_url"].rsplit("/invite/", 1)[1]
        accepted = await client.post(f"/api/teams/invitations/{token}/accept", headers=auth_headers2)

        assert accepted.status_code == 200, accepted.text
        # A newcomer never renamed holds their first word from the start
        # (CHT-1740), so the agent is left with its id handle.
        now = await _handle(test_team, mcp.id)
        assert now == f"claude.{mcp.id.replace('-', '')[:8]}"
        notices = {r: (t, body) for r, t, body in await _notices()}
        assert notices[mcp.id][0] == f"Your @handle in TEST is now @{now}"
        assert notices[test_user.id][0] == f"Your agent Claude MCP is now @{now} in TEST"
        assert notices[mcp.id][1].startswith("Claude MCP joined the team, so @claude-mcp")
        # The newcomer is told too: their handle, and whose they took.
        assert notices[joiner.id] == (
            "Your @handle in TEST is @claude",
            "Your name collides with a teammate's handle in TEST. @claude-mcp no longer reaches the agent "
            f"Claude MCP: it now names you and the agent Claude MCP, so it reaches no one. The agent is now "
            f"reached as @{now}.",
        )
        own = await OxydeInboxEntry.objects.get(recipient_user_id=joiner.id)
        assert own.handle_user_id == joiner.id and own.source_user_id is None

    async def test_an_owner_no_longer_in_the_team_is_not_told(
        self, client, test_team, test_user, test_user2, auth_headers2,
    ):
        """An inbox entry needs its recipient in the team; the agent still hears."""
        await _join(test_team, test_user2)
        mcp = await _agent(test_team.id, "Claude MCP", owner=test_user)
        await OxydeTeamMember.objects.filter(team_id=test_team.id, user_id=test_user.id).delete()

        await _rename_me(client, auth_headers2, "Claude MCP")

        assert [r for r, _, _ in await _notices()] == [mcp.id]


class TestMcpProfileUpdate:
    async def test_profile_update_returns_the_warnings(self, test_team, test_user, test_user2):
        from app.mcp_server import context, tools
        from .mcp_principal import api_key_principal

        await _agent(test_team.id, "Claude MCP", owner=test_user2)

        token = context.current_mcp_principal.set(api_key_principal(test_user))
        try:
            result = await tools.profile_update(name="Claude MCP")
        finally:
            context.current_mcp_principal.reset(token)

        assert result["name"] == "Claude MCP"
        assert result["warnings"][0].startswith("In team TEST, @claude-mcp no longer reaches")


class TestWording:
    def test_names_are_listed(self):
        from app.services.handle_changes import _join

        assert _join(["you"]) == "you"
        assert _join(["you", "Ada"]) == "you and Ada"
        assert _join(["you", "Ada", "the agent Bob"]) == "you, Ada and the agent Bob"

    async def test_agents_that_share_a_name_are_told_apart_by_handle(
        self, client, test_team, test_user, test_user2, auth_headers2,
    ):
        await _join(test_team, test_user2)
        first = await _agent(test_team.id, "Claude MCP", owner=test_user)
        second = await _agent(test_team.id, "Claude MCP", owner=test_user)
        bot = await _agent(test_team.id, "Claude Bot", owner=test_user)
        assert await _handle(test_team, bot.id) == "claude-bot"

        body = await _rename_me(client, auth_headers2, "Claude Bot")

        text = " ".join(body["warnings"])
        handles = [await _handle(test_team, a.id) for a in (first, second)]
        assert all(f"the agent Claude MCP (@{h})" in text for h in handles), text


class TestCoalescing:
    async def test_renaming_away_again_settles_the_notices(
        self, client, test_team, test_user, test_user2, auth_headers2,
    ):
        await _join(test_team, test_user2)
        await _agent(test_team.id, "Claude MCP", owner=test_user)

        await _rename_me(client, auth_headers2, "Claude MCP")
        await _rename_me(client, auth_headers2, "Bob")

        # @claude-mcp reaches the agent once more: the notices saying it
        # is @claude are settled, not left behind.
        rows = await OxydeInboxEntry.objects.filter(kind=InboxEntryKind.AGENT_STATUS.name).all()
        assert len(rows) == 2 and all(r.resolved_at is not None for r in rows)

        await _rename_me(client, auth_headers2, "Claude MCP")
        await _rename_me(client, auth_headers2, "Bob")
        await _rename_me(client, auth_headers2, "Claude MCP")
        open_rows = await OxydeInboxEntry.objects.filter(
            kind=InboxEntryKind.AGENT_STATUS.name, resolved_at=None,
        ).all()
        assert len(open_rows) == 2

    async def test_a_second_move_rewrites_the_unread_notice(
        self, client, test_team, test_user, test_user2, auth_headers, auth_headers2,
    ):
        await _join(test_team, test_user2)
        mcp = await _agent(test_team.id, "Claude MCP", owner=test_user)
        await _rename_me(client, auth_headers2, "Claude MCP")  # the agent is now @claude
        first = await OxydeInboxEntry.objects.get(recipient_user_id=test_user.id)

        # A newcomer who has always been "Claude Smith" takes @claude too.
        newcomer = await OxydeUser.objects.create(
            email="claude.smith@example.com", hashed_password=get_password_hash("pw-12345678"), name="Claude Smith",
        )
        await _invite_and_accept(client, test_team, auth_headers, newcomer)

        rows = await OxydeInboxEntry.objects.filter(recipient_user_id=test_user.id).all()
        assert [r.id for r in rows] == [first.id]
        assert rows[0].title == f"Your agent Claude MCP is now @{await _handle(test_team, mcp.id)} in TEST"
        assert rows[0].body.startswith("Claude Smith joined the team, so @claude no longer reaches it")

    async def test_a_read_notice_is_not_rewritten(
        self, client, test_team, test_user, test_user2, auth_headers, auth_headers2,
    ):
        from datetime import datetime, timezone

        await _join(test_team, test_user2)
        await _agent(test_team.id, "Claude MCP", owner=test_user)
        await _rename_me(client, auth_headers2, "Claude MCP")
        await OxydeInboxEntry.objects.filter(recipient_user_id=test_user.id).update(
            read_at=datetime.now(timezone.utc),
        )

        newcomer = await OxydeUser.objects.create(
            email="claude.smith@example.com", hashed_password=get_password_hash("pw-12345678"), name="Claude Smith",
        )
        await _invite_and_accept(client, test_team, auth_headers, newcomer)

        assert len(await OxydeInboxEntry.objects.filter(recipient_user_id=test_user.id).all()) == 2
