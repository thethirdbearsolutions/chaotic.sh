"""A rename or a team join that moves an @handle says so (CHT-1778).

Before: a person renamed "Claude MCP" (or joining with that name) made
``@claude-mcp`` name both them and the agent, so the agent's advertised
handle fell back to another one and nobody was told; and a rename that
lost a person their first word to an agent told them nothing either.

Each notice is kept true: every watched change recomputes it, settling
it once its handle reaches its principal again (PR #656 review I1, I2).

Since CHT-1989 a person may not rename themselves into an agent's name
or strong @handle; that is refused before anything moves. A person can
still come to share one, by joining a team with the name (TestTeamJoin)
or by holding it from before the rule, and the notices for that are the
same, so tests that need such a clash set it up with
``_take_agents_name``, which steps past the refusal.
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


async def _notices(*, open_only=True):
    """(recipient, title, body) of every (open) @handle notice."""
    rows = await OxydeInboxEntry.objects.filter(kind=InboxEntryKind.AGENT_STATUS.name).all()
    return sorted(
        (e.recipient_user_id, e.title, e.body) for e in rows
        if e.handle_user_id and not (open_only and e.resolved_at)
    )


async def _open_about(user_id):
    return await OxydeInboxEntry.objects.filter(handle_user_id=user_id, resolved_at=None).all()


async def _rename_agent(client, headers, agent, name):
    r = await client.patch(f"/api/agents/{agent.id}", json={"name": name}, headers=headers)
    assert r.status_code == 200, r.text
    return r.json()


def _hex(user):
    return user.id.replace("-", "")[:8]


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


async def _take_agents_name(client, headers, name):
    """A person's rename into an agent's name or @handle, past the
    CHT-1989 refusal: the clash a team join, or a name held from before
    that rule, still makes."""
    async def allowed(person, name):
        return None

    with patch("app.api.agents.check_person_name", allowed):
        return await _rename_me(client, headers, name)


class TestRenameIntoAnAgentsHandle:
    async def test_a_person_renaming_into_an_agents_handle_is_refused_and_nothing_moves(
        self, client, test_team, test_user, test_user2, auth_headers2,
    ):
        """CHT-1989: refused, so @claude-mcp keeps reaching the agent."""
        await _join(test_team, test_user2)
        mcp = await _agent(test_team.id, "Claude MCP", owner=test_user)

        r = await client.patch("/api/users/me", json={"name": "Claude MCP"}, headers=auth_headers2)

        assert r.status_code == 409, r.text
        assert r.json()["detail"]["error_code"] == "name_matches_agent"
        assert await _handle(test_team, mcp.id) == "claude-mcp"
        assert (await OxydeUser.objects.get(id=test_user2.id)).name == "Test User 2"
        assert await _notices() == []

    async def test_the_renamer_is_warned_and_the_agent_and_its_owner_are_told(
        self, client, test_team, test_user, test_user2, auth_headers2,
    ):
        await _join(test_team, test_user2)
        mcp = await _agent(test_team.id, "Claude MCP", owner=test_user)
        assert await _handle(test_team, mcp.id) == "claude-mcp"

        body = await _take_agents_name(client, auth_headers2, "Claude MCP")

        mine = f"claude.{_hex(test_user2)}"
        assert await _handle(test_team, test_user2.id) == mine
        assert await _handle(test_team, mcp.id) == "claude"
        assert body["name"] == "Claude MCP"
        assert body["warnings"] == [
            "In team TEST, @claude-mcp no longer reaches the agent Claude MCP: it now names you and "
            "the agent Claude MCP, so it reaches no one. The agent is now reached as @claude.",
            f"In team TEST, @claude reaches the agent Claude MCP, not you; you are reached as @{mine}.",
        ]
        cause = ' Last change: Test User 2 renamed themselves "Claude MCP".'
        assert await _notices() == sorted([
            (mcp.id, "Your @handle in TEST is now @claude",
             "@claude-mcp does not reach you: it now names you and Test User 2 (now named Claude MCP), "
             "so it reaches no one. You are reached as @claude." + cause),
            (test_user.id, "Your agent Claude MCP is now @claude in TEST",
             "@claude-mcp does not reach it: it now names Test User 2 (now named Claude MCP) and the agent "
             "Claude MCP, so it reaches no one. Mention it as @claude." + cause),
        ])
        rows = await _open_about(mcp.id)
        assert {(e.handle_was, e.source_user_id) for e in rows} == {("claude-mcp", test_user2.id)}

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

        body = await _take_agents_name(client, auth_headers, "Claude MCP")

        assert any("no longer reaches the agent Claude MCP" in w for w in body["warnings"])
        assert [r for r, _, _ in await _notices()] == [mcp.id]

    async def test_every_team_of_the_renamer_is_checked(
        self, client, test_team, test_user, test_user2, auth_headers2,
    ):
        """Each team the renamer is in is snapshotted and reported on its
        own (PR #656 review M10)."""
        from app.oxyde_models.team import OxydeTeam

        other = await OxydeTeam.objects.create(name="Ops", key="OPS")
        await _join(test_team, test_user2)
        await _join(other, test_user2)
        eng = await _agent(test_team.id, "Claude MCP", owner=test_user)
        ops = await _agent(other.id, "Claude MCP", owner=test_user2)

        body = await _take_agents_name(client, auth_headers2, "Claude MCP")

        lost = [w for w in body["warnings"] if "@claude-mcp no longer reaches" in w]
        own = [w for w in body["warnings"] if "not you; you are reached as" in w]
        assert sorted(w.split(",")[0] for w in lost) == ["In team OPS", "In team TEST"]
        # In OPS the agent is the renamer's own, so @claude stays theirs (CHT-1740).
        assert [w.split(",")[0] for w in own] == ["In team TEST"]
        assert len(body["warnings"]) == 3
        assert {e.team_id for e in await _open_about(eng.id)} == {test_team.id}
        # OPS's agent is the renamer's own: only the agent hears.
        assert [(e.recipient_user_id, e.team_id) for e in await _open_about(ops.id)] == [(ops.id, other.id)]

    async def test_another_persons_short_handle_taken_is_told_to_them(
        self, client, test_team, test_user,
    ):
        """A person-to-person collision notifies the person who lost the
        handle (PR #656 review I3)."""
        from app.utils.security import create_access_token

        bob = await OxydeUser.objects.create(
            email="bob@example.com", hashed_password=get_password_hash("pw-12345678"), name="Bob Smith",
        )
        await _join(test_team, bob)
        assert await _handle(test_team, test_user.id) == "test"

        body = await _rename_me(client, {"Authorization": f"Bearer {create_access_token(data={'sub': bob.id})}"},
                                "Test Evil")

        assert body["warnings"][0] == (
            "In team TEST, @test no longer reaches Test User: it now names you and Test User, so it "
            "reaches no one. They are now reached as @test-user."
        )
        [(recipient, title, text)] = await _notices()
        assert (recipient, title) == (test_user.id, "Your @handle in TEST is now @test-user")
        assert text.startswith("@test does not reach you: it now names you and Bob Smith (now named Test Evil)")


class TestFailures:
    async def test_a_snapshot_that_fails_does_not_fail_the_rename(
        self, client, test_team, test_user, auth_headers, caplog,
    ):
        """HandleWatch.start never raises (PR #656 review M3)."""
        await _agent(test_team.id, "Claude MCP", owner=test_user)

        with patch("app.services.handle_changes._snapshot", side_effect=RuntimeError("boom")):
            body = await _rename_me(client, auth_headers, "Claude Evil")  # would lose @claude

        assert body["name"] == "Claude Evil" and body["warnings"] == []
        assert "Could not snapshot @handles" in caplog.text

    async def test_a_notice_that_fails_keeps_the_warnings(
        self, client, test_team, test_user, test_user2, auth_headers2, caplog,
    ):
        """Warnings are worked out before any notice is written (PR #656
        review M4); the rename still saves."""
        from app.services.inbox_service import InboxService

        await _join(test_team, test_user2)
        await _agent(test_team.id, "Claude MCP", owner=test_user)

        with patch.object(InboxService, "write_handle_notice", side_effect=RuntimeError("boom")):
            body = await _take_agents_name(client, auth_headers2, "Claude MCP")

        assert len(body["warnings"]) == 2
        assert await _notices() == []
        assert "Could not write an @handle notice" in caplog.text
        assert (await OxydeUser.objects.get(id=test_user2.id)).name == "Claude MCP"

    async def test_a_second_writer_of_the_same_notice_rewrites_it(self, db, test_team, test_user):
        """The partial unique index keeps one open notice per recipient,
        team and principal (PR #656 review M1)."""
        from app.services.inbox_service import InboxService

        mcp = await _agent(test_team.id, "Claude MCP", owner=test_user)
        notice = dict(
            existing=None, recipient_user_id=test_user.id, team_id=test_team.id, project_id=None,
            handle_user_id=mcp.id, handle_was="claude-mcp", source_user_id=None, cause=None,
        )
        await InboxService().write_handle_notice(**notice, handle_now="claude", title="first", state="One.")
        await InboxService().write_handle_notice(**notice, handle_now="claude.1", title="second", state="Two.")

        rows = await _open_about(mcp.id)
        assert [(r.title, r.body) for r in rows] == [("second", "Two.")]


class TestAgentRename:
    async def test_a_manager_renaming_an_agent_into_anothers_handle_tells_both_owners(
        self, client, test_team, test_user, test_user2, auth_headers,
    ):
        """The agent renamed by someone else, and its owner, are told too
        (PR #656 review M9)."""
        await _join(test_team, test_user2)
        mcp = await _agent(test_team.id, "Claude MCP", owner=test_user2)
        bot = await _agent(test_team.id, "Helper", owner=test_user2)

        body = await _rename_agent(client, auth_headers, bot, "Claude MCP")

        assert body["warnings"][0] == (
            "In team TEST, @claude-mcp no longer reaches the agent Claude MCP: it now names the agent "
            "Claude MCP and the agent Helper (now named Claude MCP), so it reaches no one. The agent is now "
            f"reached as @{await _handle(test_team, mcp.id)}."
        )
        assert {r.recipient_user_id for r in await _open_about(mcp.id)} == {mcp.id, test_user2.id}
        about_bot = await _open_about(bot.id)
        assert {r.recipient_user_id for r in about_bot} == {bot.id, test_user2.id}
        assert all(r.handle_was == "claude-mcp" for r in about_bot)
        assert all('Test User renamed the agent Helper "Claude MCP".' in r.body for r in about_bot)

    async def test_an_agent_rename_that_moves_nothing_has_no_warnings(self, client, test_team, test_user, auth_headers):
        bot = await _agent(test_team.id, "Helper", owner=test_user)

        body = await _rename_agent(client, auth_headers, bot, "Builder")

        assert body["warnings"] == []


class TestTeamJoin:
    async def test_joining_with_an_agents_name_tells_the_agent_its_owner_and_the_newcomer(
        self, client, test_team, test_user, auth_headers, auth_headers2,
    ):
        joiner = await OxydeUser.objects.get(email="test2@example.com")
        joiner.name = "Claude MCP"
        await joiner.save(update_fields={"name"})
        mcp = await _agent(test_team.id, "Claude MCP", owner=test_user)

        await _invite_and_accept(client, test_team, auth_headers, joiner)

        # A newcomer never renamed holds their first word from the start
        # (CHT-1740), so the agent is left with its id handle.
        now = await _handle(test_team, mcp.id)
        assert now == f"claude.{_hex(mcp)}"
        notices = {r: (t, body) for r, t, body in await _notices()}
        assert notices[mcp.id][0] == f"Your @handle in TEST is now @{now}"
        assert notices[test_user.id][0] == f"Your agent Claude MCP is now @{now} in TEST"
        assert notices[mcp.id][1].endswith("Last change: Claude MCP joined the team.")
        # The newcomer is told too: their handle, and whose they took.
        assert notices[joiner.id] == (
            "Your @handle in TEST is now @claude",
            "Your name collides with a teammate's handle in TEST; you are reached as @claude. @claude-mcp no "
            "longer reaches the agent Claude MCP: it now names you and the agent Claude MCP, so it reaches "
            "no one. Last change: Claude MCP joined the team.",
        )
        own = await OxydeInboxEntry.objects.get(recipient_user_id=joiner.id)
        assert own.handle_user_id == joiner.id and own.source_user_id is None
        assert own.handle_was == own.handle_now == "claude"

    async def test_an_owner_no_longer_in_the_team_is_not_told(
        self, client, test_team, test_user, test_user2, auth_headers2,
    ):
        """An inbox entry needs its recipient in the team; the agent still hears."""
        await _join(test_team, test_user2)
        mcp = await _agent(test_team.id, "Claude MCP", owner=test_user)
        await OxydeTeamMember.objects.filter(team_id=test_team.id, user_id=test_user.id).delete()

        await _take_agents_name(client, auth_headers2, "Claude MCP")

        assert [r for r, _, _ in await _notices()] == [mcp.id]


class TestMcpProfileUpdate:
    async def test_profile_update_returns_the_warnings(self, test_team, test_user, test_user2):
        from app.mcp_server import context, tools
        from .mcp_principal import api_key_principal

        await _agent(test_team.id, "Claude MCP", owner=test_user2)

        token = context.current_mcp_principal.set(api_key_principal(test_user))
        try:
            result = await tools.profile_update(name="Claude Evil")
        finally:
            context.current_mcp_principal.reset(token)

        assert result["name"] == "Claude Evil"
        assert result["warnings"] == [
            "In team TEST, @claude reaches the agent Claude MCP, not you; you are reached as @claude-evil.",
        ]

    async def test_profile_update_refuses_an_agents_name(self, test_team, test_user, test_user2):
        """CHT-1989 on the MCP path: an error object, not a rename."""
        from app.mcp_server import context, tools
        from .mcp_principal import api_key_principal

        await _agent(test_team.id, "Claude MCP", owner=test_user2)

        token = context.current_mcp_principal.set(api_key_principal(test_user))
        try:
            result = await tools.profile_update(name="Claude MCP")
        finally:
            context.current_mcp_principal.reset(token)

        assert result["error"]["error_code"] == "name_matches_agent", result
        assert "'Claude MCP'" in result["error"]["message"]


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

        body = await _take_agents_name(client, auth_headers2, "Claude Bot")

        text = " ".join(body["warnings"])
        handles = [await _handle(test_team, a.id) for a in (first, second)]
        assert all(f"the agent Claude MCP (@{h})" in text for h in handles), text


class TestKeptTrue:
    """A notice is recomputed on every watched change (PR #656 review I1, I2, M2)."""

    async def test_renaming_away_again_settles_the_notices(
        self, client, test_team, test_user, test_user2, auth_headers2,
    ):
        await _join(test_team, test_user2)
        mcp = await _agent(test_team.id, "Claude MCP", owner=test_user)

        await _take_agents_name(client, auth_headers2, "Claude MCP")
        await _rename_me(client, auth_headers2, "Bob")

        assert await _open_about(mcp.id) == []
        assert len(await _notices(open_only=False)) == 2

    async def test_a_move_up_while_the_lost_handle_is_still_lost_keeps_the_notice(
        self, client, test_team, test_user, test_user2, auth_headers, auth_headers2,
    ):
        """Review I1: the agent climbs back to @claude, but @claude-mcp,
        the handle people typed, still reaches no one."""
        await _join(test_team, test_user2)
        mcp = await _agent(test_team.id, "Claude MCP", owner=test_user)
        bot = await _agent(test_team.id, "Bot", owner=test_user)

        await _take_agents_name(client, auth_headers2, "Claude MCP")      # mcp: @claude-mcp -> @claude
        await _rename_agent(client, auth_headers, bot, "Claude Bot")  # mcp: @claude -> id handle
        assert await _handle(test_team, mcp.id) == f"claude.{_hex(mcp)}"
        await _rename_agent(client, auth_headers, bot, "Bot")      # mcp: back to @claude

        assert await _handle(test_team, mcp.id) == "claude"
        rows = await _open_about(mcp.id)
        assert {r.recipient_user_id for r in rows} == {mcp.id, test_user.id}
        assert all(r.handle_was == "claude-mcp" for r in rows)
        owner = next(r for r in rows if r.recipient_user_id == test_user.id)
        assert owner.title == "Your agent Claude MCP is now @claude in TEST"
        assert owner.body.startswith("@claude-mcp does not reach it:")

    async def test_renaming_the_agent_itself_settles_its_notices(
        self, client, test_team, test_user, test_user2, auth_headers, auth_headers2,
    ):
        """Review I2: its old handle went with its old name."""
        await _join(test_team, test_user2)
        mcp = await _agent(test_team.id, "Claude MCP", owner=test_user)
        await _take_agents_name(client, auth_headers2, "Claude MCP")
        assert len(await _open_about(mcp.id)) == 2

        await _rename_agent(client, auth_headers, mcp, "Helper")

        assert await _handle(test_team, mcp.id) == "helper"
        assert await _open_about(mcp.id) == []

    @staticmethod
    async def _claude_smith(client, test_team, auth_headers):
        newcomer = await OxydeUser.objects.create(
            email="claude.smith@example.com", hashed_password=get_password_hash("pw-12345678"),
            name="Claude Smith",
        )
        await _invite_and_accept(client, test_team, auth_headers, newcomer)

    async def test_a_second_move_rewrites_the_notice_in_place(
        self, client, test_team, test_user, test_user2, auth_headers, auth_headers2, captured_broadcasts,
    ):
        """One notice, rewritten and announced as an update, keeping its
        created_at (review M2)."""
        await _join(test_team, test_user2)
        mcp = await _agent(test_team.id, "Claude MCP", owner=test_user)
        await _take_agents_name(client, auth_headers2, "Claude MCP")  # the agent is now @claude
        first = await OxydeInboxEntry.objects.get(recipient_user_id=test_user.id)

        # A newcomer who has always been "Claude Smith" takes @claude too.
        await self._claude_smith(client, test_team, auth_headers)

        [row] = await OxydeInboxEntry.objects.filter(recipient_user_id=test_user.id).all()
        assert row.id == first.id and row.created_at == first.created_at and row.read_at is None
        assert row.title == f"Your agent Claude MCP is now @claude.{_hex(mcp)} in TEST"
        assert row.body.startswith("@claude-mcp does not reach it:")
        assert row.body.endswith("Last change: Claude Smith joined the team.")
        events = [
            m.get("type") for _t, m in captured_broadcasts
            if m.get("data", {}).get("id") == first.id
        ]
        assert "updated" in events, captured_broadcasts

    async def test_a_read_notice_comes_back_unread_when_what_it_says_changes(
        self, client, test_team, test_user, test_user2, auth_headers, auth_headers2,
    ):
        from datetime import datetime, timezone

        await _join(test_team, test_user2)
        await _agent(test_team.id, "Claude MCP", owner=test_user)
        await _take_agents_name(client, auth_headers2, "Claude MCP")
        await OxydeInboxEntry.objects.filter(recipient_user_id=test_user.id).update(
            read_at=datetime.now(timezone.utc),
        )
        # A change that leaves the notice true does not touch it.
        await _rename_me(client, auth_headers, "Test Person")
        assert (await OxydeInboxEntry.objects.get(recipient_user_id=test_user.id)).read_at is not None

        await self._claude_smith(client, test_team, auth_headers)

        [row] = await OxydeInboxEntry.objects.filter(recipient_user_id=test_user.id).all()
        assert row.read_at is None

    async def test_deactivating_the_agent_settles_its_notices(
        self, client, test_team, test_user, test_user2, auth_headers, auth_headers2,
    ):
        await _join(test_team, test_user2)
        mcp = await _agent(test_team.id, "Claude MCP", owner=test_user)
        await _take_agents_name(client, auth_headers2, "Claude MCP")

        r = await client.post(f"/api/agents/{mcp.id}/deactivate", headers=auth_headers)

        assert r.status_code == 200, r.text
        assert await _open_about(mcp.id) == []

    async def test_removing_the_member_who_took_it_settles_the_notices(
        self, client, test_team, test_user, test_user2, auth_headers, auth_headers2,
    ):
        await _join(test_team, test_user2)
        mcp = await _agent(test_team.id, "Claude MCP", owner=test_user)
        await _take_agents_name(client, auth_headers2, "Claude MCP")

        r = await client.delete(f"/api/teams/{test_team.id}/members/{test_user2.id}", headers=auth_headers)

        assert r.status_code == 204, r.text
        assert await _handle(test_team, mcp.id) == "claude-mcp"
        assert await _open_about(mcp.id) == []


class TestKeptTrueReReview:
    """PR #656 re-review: R1, R2, R3, R4, R5."""

    async def test_a_newcomers_notice_follows_their_handle_when_it_moves(
        self, client, test_team, test_user, auth_headers, auth_headers2,
    ):
        """R1: the newcomer's notice is recomputed like the rest."""
        joiner = await OxydeUser.objects.get(email="test2@example.com")
        joiner.name = "Claude MCP"
        await joiner.save(update_fields={"name"})
        await _agent(test_team.id, "Claude MCP", owner=test_user)
        await _invite_and_accept(client, test_team, auth_headers, joiner)
        [own] = await _open_about(joiner.id)
        assert own.title == "Your @handle in TEST is now @claude"
        await OxydeInboxEntry.objects.filter(id=own.id).update(read_at=own.created_at)

        await _rename_me(client, auth_headers, "Claude Zed")

        now = await _handle(test_team, joiner.id)
        assert now == f"claude.{_hex(joiner)}"
        [own] = await _open_about(joiner.id)
        assert own.title == f"Your @handle in TEST is now @{now}"
        assert own.body.startswith("@claude does not reach you:") and own.read_at is None

    async def test_a_newcomers_notice_stays_while_still_true(
        self, client, test_team, test_user, auth_headers, auth_headers2,
    ):
        joiner = await OxydeUser.objects.get(email="test2@example.com")
        joiner.name = "Claude MCP"
        await joiner.save(update_fields={"name"})
        await _agent(test_team.id, "Claude MCP", owner=test_user)
        await _invite_and_accept(client, test_team, auth_headers, joiner)

        await _rename_me(client, auth_headers, "Ada Lovelace")  # moves nothing of theirs

        assert len(await _open_about(joiner.id)) == 1

    async def test_a_rename_that_keeps_ones_handles_keeps_ones_notices(self, client, test_team, test_user):
        """R2: a case-only rename changes no handle, so the notice about
        @test, which still reaches no one, stays open."""
        from app.utils.security import create_access_token

        bob = await OxydeUser.objects.create(
            email="bob@example.com", hashed_password=get_password_hash("pw-12345678"), name="Bob Smith",
        )
        await _join(test_team, bob)
        await _rename_me(client, {"Authorization": f"Bearer {create_access_token(data={'sub': bob.id})}"},
                         "Test Evil")
        assert len(await _open_about(test_user.id)) == 1
        mine = {"Authorization": f"Bearer {create_access_token(data={'sub': test_user.id})}"}

        await _rename_me(client, mine, "test user")

        [row] = await _open_about(test_user.id)
        assert row.handle_was == "test"
        assert await _handle(test_team, test_user.id) == "test-user"

    async def test_the_actors_own_notice_is_rewritten_but_stays_read(
        self, client, test_team, test_user, test_user2, auth_headers, auth_headers2,
    ):
        """R3: the actor has the warning in the response already."""
        from datetime import datetime, timezone

        await _join(test_team, test_user2)
        mcp = await _agent(test_team.id, "Claude MCP", owner=test_user)
        await _take_agents_name(client, auth_headers2, "Claude MCP")  # mcp: @claude-mcp -> @claude
        await OxydeInboxEntry.objects.filter(recipient_user_id=test_user.id).update(
            read_at=datetime.now(timezone.utc),
        )

        body = await _rename_me(client, auth_headers, "Claude Smith")  # mcp: @claude -> id handle

        assert any("no longer reaches the agent Claude MCP" in w for w in body["warnings"])
        [row] = await OxydeInboxEntry.objects.filter(recipient_user_id=test_user.id).all()
        assert row.title == f"Your agent Claude MCP is now @claude.{_hex(mcp)} in TEST"
        assert row.read_at is not None
        # The agent did not make the change: its own notice comes back unread.
        [its] = await OxydeInboxEntry.objects.filter(recipient_user_id=mcp.id).all()
        assert its.read_at is None

    async def test_a_sweep_takes_the_writer_lock_first(self, db, test_team, test_user):
        """R4: the sweep runs as a watched write does."""
        from app.services import handle_changes

        mcp = await _agent(test_team.id, "Claude MCP", owner=test_user)
        await OxydeInboxEntry.objects.create(
            recipient_user_id=test_user.id, kind=InboxEntryKind.AGENT_STATUS, team_id=test_team.id,
            handle_user_id=mcp.id, handle_was="claude-mcp", handle_now="claude", title="t", body="b",
        )
        calls = []
        real = handle_changes.take_writer_lock

        async def lock():
            calls.append("lock")
            await real()

        with patch.object(handle_changes, "take_writer_lock", lock):
            await handle_changes.sweep_team(test_team.id)

        assert calls == ["lock"]
        assert await _open_about(mcp.id) == []  # @claude-mcp reaches it again

    async def test_deleting_the_account_that_took_it_settles_the_notices(
        self, client, test_team, test_user, test_user2, auth_headers2,
    ):
        """R5: an account deletion sweeps its teams."""
        await _join(test_team, test_user2)
        mcp = await _agent(test_team.id, "Claude MCP", owner=test_user)
        await _take_agents_name(client, auth_headers2, "Claude MCP")
        assert len(await _open_about(mcp.id)) == 2

        r = await client.delete("/api/users/me", headers=auth_headers2)

        assert r.status_code == 204, r.text
        assert await _open_about(mcp.id) == []
