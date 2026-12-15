"""A person may not rename themselves to an agent's name or @handle
(CHT-1989): PATCH /users/me refuses a name whose @handle is an active
agent's strong handle, or that equals its name normalized, in any team
the person is in, with 409 ``name_matches_agent``. The agent-side rule
(an agent may not take a person's name) predates this.
"""
import pytest


async def _agent(client, auth_headers, team_id, name):
    created = await client.post(f"/api/teams/{team_id}/agents", json={"name": name}, headers=auth_headers)
    assert created.status_code == 201, created.text
    return created.json()


async def _rename(client, headers, name):
    return await client.patch("/api/users/me", json={"name": name}, headers=headers)


@pytest.mark.parametrize("wanted", ["Piper Bot", "piper bot", "PiperBot", "piper-bot", "Piper​ Bot"])
async def test_a_person_may_not_take_an_agents_name_or_handle(client, auth_headers, test_team, wanted):
    await _agent(client, auth_headers, test_team.id, "Piper Bot")

    refused = await _rename(client, auth_headers, wanted)

    assert refused.status_code == 409, refused.text
    detail = refused.json()["detail"]
    assert detail["error_code"] == "name_matches_agent"
    assert "'Piper Bot'" in detail["message"]
    me = await client.get("/api/auth/me", headers=auth_headers)
    assert me.json()["name"] == "Test User"


async def test_a_one_word_name_that_is_an_agents_whole_handle_is_refused(client, auth_headers, test_team):
    """A person named "Piper" claims `piper` weakly, but an agent named
    "Piper" holds it strongly, so the token would name both."""
    await _agent(client, auth_headers, test_team.id, "Piper")

    refused = await _rename(client, auth_headers, "Piper")

    assert refused.status_code == 409, refused.text
    assert refused.json()["detail"]["error_code"] == "name_matches_agent"


async def test_sharing_an_agents_first_word_is_allowed(client, auth_headers, test_team):
    """The agent's first word is a weak claim, settled by the @handle
    rules (CHT-1740), not refused."""
    await _agent(client, auth_headers, test_team.id, "Piper Bot")

    for name in ("Piper", "Piper Smith"):
        renamed = await _rename(client, auth_headers, name)
        assert renamed.status_code == 200, renamed.text
        assert renamed.json()["name"] == name


async def test_a_session_tail_handle_is_refused(client, auth_headers, test_team):
    """A session identity's tail handle (`<first word>-<tail>`) is strong."""
    registrar = await client.post(
        f"/api/teams/{test_team.id}/agents", json={"name": "Registrar", "can_register": True}, headers=auth_headers,
    )
    assert registrar.status_code == 201, registrar.text
    session = await client.post(
        "/api/agents/register",
        json={"external_ref": "claude-code:session:2b1f0000-aaaa-bbbb-cccc-000000001989",
              "default_name": "Wren · laptop · 7c2d"},
        headers={"Authorization": f"Bearer {registrar.json()['api_key']}"},
    )
    assert session.status_code in (200, 201), session.text
    assert session.json()["agent"]["name"] == "Wren · laptop · 7c2d"

    refused = await _rename(client, auth_headers, "Wren 7c2d")

    assert refused.status_code == 409, refused.text
    assert refused.json()["detail"]["error_code"] == "name_matches_agent"


async def test_a_deactivated_agents_name_is_free(client, auth_headers, test_team):
    agent = await _agent(client, auth_headers, test_team.id, "Piper Bot")
    from app.oxyde_models.user import OxydeUser

    await OxydeUser.objects.filter(id=agent["id"]).update(is_active=False)

    renamed = await _rename(client, auth_headers, "Piper Bot")

    assert renamed.status_code == 200, renamed.text


async def test_an_agent_in_a_team_the_person_is_not_in_does_not_count(
    client, auth_headers, auth_headers2, test_team,
):
    await _agent(client, auth_headers, test_team.id, "Piper Bot")

    renamed = await _rename(client, auth_headers2, "Piper Bot")

    assert renamed.status_code == 200, renamed.text


async def test_an_agent_in_any_of_the_persons_teams_counts(client, auth_headers, auth_headers2, test_user2):
    """Bob is in two teams; the agent is in the second."""
    first = await client.post("/api/teams", json={"name": "Eng", "key": "ENG"}, headers=auth_headers2)
    second = await client.post("/api/teams", json={"name": "Ops", "key": "OPS"}, headers=auth_headers2)
    assert first.status_code == 201 and second.status_code == 201, (first.text, second.text)
    await _agent(client, auth_headers2, second.json()["id"], "Piper Bot")

    refused = await _rename(client, auth_headers2, "Piper Bot")

    assert refused.status_code == 409, refused.text


async def test_keeping_a_clashing_name_passes(client, auth_headers, test_team, test_user):
    """A person whose name already clashes (the agent came later, or the
    name predates this rule) may still save it and edit the rest."""
    from app.oxyde_models.user import OxydeUser

    await _agent(client, auth_headers, test_team.id, "Piper Bot")
    await OxydeUser.objects.filter(id=test_user.id).update(name="Piper Bot")

    kept = await client.patch(
        "/api/users/me", json={"name": "Piper Bot", "bio": "Hello"}, headers=auth_headers,
    )

    assert kept.status_code == 200, kept.text
    assert kept.json()["bio"] == "Hello"


async def test_the_mcp_profile_update_refuses_it_too(test_user, test_team, client, auth_headers):
    """MCP `profile_update` goes through update_me in-process."""
    from fastapi import HTTPException

    from app.api.users import update_me
    from app.schemas.user import UserUpdate

    await _agent(client, auth_headers, test_team.id, "Piper Bot")

    with pytest.raises(HTTPException) as refused:
        await update_me(UserUpdate(name="Piper Bot"), test_user, None)

    assert refused.value.status_code == 409
    assert refused.value.detail["error_code"] == "name_matches_agent"


async def test_an_agent_renaming_itself_keeps_its_own_message(client, auth_headers, test_team):
    """The agent-side 409 is unchanged in shape (CHT-1918)."""
    await _agent(client, auth_headers, test_team.id, "Piper Bot")
    other = await _agent(client, auth_headers, test_team.id, "Wren Bot")

    refused = await client.patch(
        "/api/users/me", json={"name": "Piper Bot"}, headers={"Authorization": f"Bearer {other['api_key']}"},
    )

    assert refused.status_code == 409, refused.text
    assert refused.json()["detail"] == {
        "error_code": "name_matches_agent",
        "message": "'Piper Bot' is the name or @handle of another agent in this team; choose another.",
    }


async def test_a_change_of_case_or_spacing_keeps_a_name_already_shared(client, auth_headers, test_team, test_user):
    """The agent came to share the person's name after it was taken (a
    reactivation, a join): re-casing it claims nothing new, so it passes."""
    from app.oxyde_models.user import OxydeUser

    await _agent(client, auth_headers, test_team.id, "Quill")
    await OxydeUser.objects.filter(id=test_user.id).update(name="Quill")

    for name in ("quill", "QUILL", "Quill"):
        renamed = await _rename(client, auth_headers, name)
        assert renamed.status_code == 200, renamed.text
        assert renamed.json()["name"] == name


async def test_a_spacing_change_that_claims_an_agents_handle_is_refused(client, auth_headers, test_team, test_user):
    """"Quill Bot" to "QuillBot" is the same name normalized, but it newly
    claims @quillbot, the agent QuillBot's whole handle."""
    from app.oxyde_models.user import OxydeUser

    await _agent(client, auth_headers, test_team.id, "QuillBot")
    await OxydeUser.objects.filter(id=test_user.id).update(name="Quill Bot")

    refused = await _rename(client, auth_headers, "QuillBot")

    assert refused.status_code == 409, refused.text
    assert "'QuillBot'" in refused.json()["detail"]["message"]


class TestTakingYourAgentsFirstWord:
    """An owner renamed "Piper" takes @piper from their agent "Piper Bot"
    (an agent never takes its owner's word, CHT-1740). The agent keeps
    @piper-bot; the rename says so, and the agent is told (CHT-1989)."""

    async def test_the_rename_warns_and_the_agent_is_told(self, client, auth_headers, test_team):
        from app.enums import InboxEntryKind
        from app.oxyde_models.inbox import OxydeInboxEntry

        agent = await _agent(client, auth_headers, test_team.id, "Piper Bot")

        renamed = await _rename(client, auth_headers, "Piper")

        assert renamed.status_code == 200, renamed.text
        assert renamed.json()["warnings"] == [
            "In team TEST, @piper no longer reaches the agent Piper Bot: it now reaches you. "
            "The agent is still reached as @piper-bot.",
        ]
        rows = await OxydeInboxEntry.objects.filter(
            kind=InboxEntryKind.AGENT_STATUS.name, handle_user_id=agent["id"], resolved_at=None,
        ).all()
        # The owner made the change and has the warning; only the agent hears.
        assert [(r.recipient_user_id, r.title, r.handle_was, r.handle_now) for r in rows] == [
            (agent["id"], "@piper no longer reaches you in TEST", "piper", "piper-bot"),
        ]
        assert rows[0].body.startswith(
            "@piper does not reach you: it now reaches Test User (now named Piper). You are reached as @piper-bot."
        )

    async def test_renaming_away_settles_the_agents_notice(self, client, auth_headers, test_team):
        from app.oxyde_models.inbox import OxydeInboxEntry

        agent = await _agent(client, auth_headers, test_team.id, "Piper Bot")
        await _rename(client, auth_headers, "Piper")

        back = await _rename(client, auth_headers, "Ada Lovelace")

        assert back.status_code == 200, back.text
        assert await OxydeInboxEntry.objects.filter(handle_user_id=agent["id"], resolved_at=None).all() == []

    async def test_a_word_the_agent_keeps_warns_as_before(self, client, auth_headers, auth_headers2, test_team,
                                                           test_user2):
        """Someone else renamed "Piper" does not take it: the warning is
        about their own handle, as since CHT-1778."""
        from app.enums import TeamRole
        from app.oxyde_models.team import OxydeTeamMember

        await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id, role=TeamRole.MEMBER)
        await _agent(client, auth_headers, test_team.id, "Piper Bot")

        renamed = await _rename(client, auth_headers2, "Piper")

        assert renamed.status_code == 200, renamed.text
        [warning] = renamed.json()["warnings"]
        assert warning.startswith("In team TEST, @piper reaches the agent Piper Bot, not you;")
