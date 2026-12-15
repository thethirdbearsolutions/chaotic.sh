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


FILLERS = ["⠀", "ㅤ", "ﾠ", "ᅟ", "ᅠ", "­", "️", "͏"]


@pytest.mark.parametrize("filler", FILLERS)
async def test_a_blank_looking_character_for_the_space_is_still_the_agents_name(
    client, auth_headers, test_team, filler,
):
    """Braille blank, Hangul fillers, soft hyphen, variation selectors:
    "Piper<filler>Bot" looks like "Piper Bot" (PR #670 review)."""
    await _agent(client, auth_headers, test_team.id, "Piper Bot")

    refused = await _rename(client, auth_headers, f"Piper{filler}Bot")

    assert refused.status_code == 409, refused.text
    assert refused.json()["detail"]["error_code"] == "name_matches_agent"


@pytest.mark.parametrize("filler", FILLERS)
async def test_an_agent_may_not_take_a_persons_name_with_a_filler_either(client, auth_headers, test_team, filler):
    created = await client.post(
        f"/api/teams/{test_team.id}/agents", json={"name": f"Test{filler}User"}, headers=auth_headers,
    )

    assert created.status_code == 422, created.text
    assert created.json()["detail"]["error_code"] == "name_matches_member"


def test_normalize_name_folds_fillers_and_ignorables():
    from app.services.registration_service import normalize_name

    for filler in FILLERS + ["​", "⁠", "\U000e0041"]:
        assert normalize_name(f"Piper{filler}Bot") == "piperbot", repr(filler)
    assert normalize_name("Pi⠀per") == "piper"


async def test_a_non_session_agent_is_not_credited_with_a_session_tail_handle(client, auth_headers, test_team):
    """Only a session identity holds `<first word>-<tail>`: a team agent
    named "Wren · x · Smith" does not hold @wren-smith (PR #670 review)."""
    await _agent(client, auth_headers, test_team.id, "Wren · x · Smith")

    renamed = await _rename(client, auth_headers, "Wren Smith")

    assert renamed.status_code == 200, renamed.text


class TestNamingRulesRunUnderTheWriterLock:
    """The agent side's check of people's names and its write share one
    transaction under SQLite's writer lock, as a person's rename does
    (PR #670 review), so neither lands between the other's check and write."""

    @staticmethod
    def _record(monkeypatch):
        import app.api.agents as agents_api

        calls = []
        real_lock, real_named = agents_api.take_writer_lock, agents_api.member_named

        async def lock():
            calls.append("lock")
            await real_lock()

        async def named(team_id, name):
            calls.append("check")
            return await real_named(team_id, name)

        monkeypatch.setattr(agents_api, "take_writer_lock", lock)
        monkeypatch.setattr(agents_api, "member_named", named)
        return calls

    async def test_creating_a_team_agent(self, client, auth_headers, test_team, monkeypatch):
        calls = self._record(monkeypatch)

        created = await client.post(f"/api/teams/{test_team.id}/agents", json={"name": "Wren"}, headers=auth_headers)

        assert created.status_code == 201, created.text
        assert calls == ["lock", "check"]

    async def test_creating_a_project_agent(self, client, auth_headers, test_project, monkeypatch):
        calls = self._record(monkeypatch)

        created = await client.post(
            f"/api/projects/{test_project.id}/agents", json={"name": "Wren"}, headers=auth_headers,
        )

        assert created.status_code == 201, created.text
        assert calls == ["lock", "check"]

    async def test_a_managers_rename(self, client, auth_headers, test_team, monkeypatch):
        agent = await _agent(client, auth_headers, test_team.id, "Wren")
        calls = self._record(monkeypatch)

        renamed = await client.patch(f"/api/agents/{agent['id']}", json={"name": "Quill"}, headers=auth_headers)

        assert renamed.status_code == 200, renamed.text
        assert calls == ["lock", "check"]

    async def test_a_refused_create_writes_nothing(self, client, auth_headers, test_team):
        from app.oxyde_models.user import OxydeUser

        refused = await client.post(
            f"/api/teams/{test_team.id}/agents", json={"name": "Test User"}, headers=auth_headers,
        )

        assert refused.status_code == 422, refused.text
        assert await OxydeUser.objects.filter(agent_team_id=test_team.id, name="Test User").all() == []


async def test_a_person_is_checked_against_their_row_as_it_is_under_the_lock(client, auth_headers, test_team, test_user):
    """A rename that committed after this request loaded the caller (the
    grandfathered "Quill" became "Ada") does not lend its old name's
    exemption: "quill" is a new claim on the agent Quill's name (PR #670
    review)."""
    from fastapi import HTTPException

    from app.api.users import update_me
    from app.oxyde_models.user import OxydeUser
    from app.schemas.user import UserUpdate

    await _agent(client, auth_headers, test_team.id, "Quill")
    await OxydeUser.objects.filter(id=test_user.id).update(name="Quill")
    stale = await OxydeUser.objects.get(id=test_user.id)
    await OxydeUser.objects.filter(id=test_user.id).update(name="Ada")

    with pytest.raises(HTTPException) as refused:
        await update_me(UserUpdate(name="quill"), stale, None)

    assert refused.value.status_code == 409
    assert (await OxydeUser.objects.get(id=test_user.id)).name == "Ada"


async def test_renaming_back_and_forth_reuses_one_notice(client, auth_headers, test_team):
    """Piper, Ada, Piper, Ada, Piper beside the owner's agent "Piper Bot":
    one notice row for the agent, reopened, not one per round trip, and
    unread only the first time (PR #670 review)."""
    from app.oxyde_models.inbox import OxydeInboxEntry

    agent = await _agent(client, auth_headers, test_team.id, "Piper Bot")

    for name in ("Piper", "Ada", "Piper", "Ada", "Piper"):
        r = await _rename(client, auth_headers, name)
        assert r.status_code == 200, r.text

    rows = await OxydeInboxEntry.objects.filter(handle_user_id=agent["id"]).all()
    assert len(rows) == 1
    assert rows[0].resolved_at is None and rows[0].handle_was == "piper"


async def test_an_agent_rename_that_takes_another_agents_word_warns(client, auth_headers, test_team, test_user):
    """`_taken_words` runs on an agent's rename too: a manager renaming
    "Helper" to "Piper" makes @piper, which reached the agent "Piper
    Bot" without being its handle, name both (CHT-1989)."""
    from app.oxyde_models.inbox import OxydeInboxEntry

    piper_bot = await _agent(client, auth_headers, test_team.id, "Piper Bot")
    helper = await _agent(client, auth_headers, test_team.id, "Helper")

    renamed = await client.patch(f"/api/agents/{helper['id']}", json={"name": "Piper"}, headers=auth_headers)

    assert renamed.status_code == 200, renamed.text
    assert (
        "In team TEST, @piper no longer reaches the agent Piper Bot: it now names the agent Helper "
        "(now named Piper) and the agent Piper Bot, so it reaches no one. The agent is still reached as @piper-bot."
    ) in renamed.json()["warnings"], renamed.json()["warnings"]
    rows = await OxydeInboxEntry.objects.filter(handle_user_id=piper_bot["id"], resolved_at=None).all()
    # Its owner made the change and has the warning: only the agent hears.
    assert [(r.recipient_user_id, r.title) for r in rows] == [
        (piper_bot["id"], "@piper no longer reaches you in TEST"),
    ]
