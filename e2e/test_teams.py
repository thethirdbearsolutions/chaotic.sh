"""E2E contract tests: Teams, members, and invitations."""
import pytest
from cli.client import APIError


class TestTeamCRUD:
    def test_create_team(self, api_client):
        team = api_client.create_team(name="New Team", key="NEW")
        assert team["name"] == "New Team"
        assert team["key"] == "NEW"
        assert "id" in team

    def test_create_team_with_description(self, api_client):
        team = api_client.create_team(name="Desc Team", key="DSC", description="A described team")
        assert team["description"] == "A described team"

    def test_create_team_duplicate_key(self, api_client, test_team):
        with pytest.raises(APIError):
            api_client.create_team(name="Another", key="E2E")

    def test_get_teams(self, api_client, test_team):
        teams = api_client.get_teams()
        assert isinstance(teams, list)
        assert any(t["id"] == test_team["id"] for t in teams)

    def test_get_team(self, api_client, test_team):
        team = api_client.get_team(test_team["id"])
        assert team["name"] == "E2E Team"
        assert team["id"] == test_team["id"]

    def test_get_team_not_found(self, api_client):
        with pytest.raises(APIError):
            api_client.get_team("nonexistent-id")

    def test_update_team(self, api_client, test_team):
        updated = api_client.update_team(test_team["id"], description="Updated desc")
        assert updated["description"] == "Updated desc"

    def test_hidden_fields_round_trip(self, api_client, test_team):
        """CHT-2789: the CLI's client and the server agree on the field."""
        assert api_client.get_team(test_team["id"])["hidden_fields"] == []
        updated = api_client.update_team(test_team["id"], hidden_fields=["templates", "due_date"])
        assert updated["hidden_fields"] == ["due_date", "templates"]
        with pytest.raises(APIError):
            api_client.update_team(test_team["id"], hidden_fields=["priority"])
        assert api_client.update_team(test_team["id"], hidden_fields=[])["hidden_fields"] == []

    def test_hide_and_show_change_the_list_as_saved(self, api_client, test_team):
        """CHT-2800: a change to the list, not the whole list, against a real server."""
        tid = test_team["id"]
        api_client.update_team(tid, hidden_fields=["labels"])
        assert api_client.update_team(tid, hide_fields=["estimate"])["hidden_fields"] == ["estimate", "labels"]
        assert api_client.update_team(tid, show_fields=["labels"])["hidden_fields"] == ["estimate"]
        with pytest.raises(APIError):
            api_client.update_team(tid, hidden_fields=[], hide_fields=["labels"])
        assert api_client.update_team(tid, show_fields=["estimate"])["hidden_fields"] == []

    def test_delete_team(self, api_client):
        team = api_client.create_team(name="To Delete", key="DEL")
        api_client.delete_team(team["id"])
        with pytest.raises(APIError):
            api_client.get_team(team["id"])

    def test_create_team_unauthenticated(self, unauthenticated_client):
        with pytest.raises(APIError):
            unauthenticated_client.create_team(name="No Auth", key="NAH")


class TestTeamMembers:
    def test_get_members(self, api_client, test_team):
        members = api_client.get_team_members(test_team["id"])
        assert isinstance(members, list)
        assert len(members) >= 1

    def test_remove_member_last_admin_fails(self, api_client, test_team, test_user):
        # Removing yourself as the last admin should fail
        with pytest.raises(APIError):
            api_client.remove_member(test_team["id"], test_user.id)

    def test_update_member_role_via_cli_client(self, api_client, test_team, test_user2):
        """CHT-1223 regression: the CLI's update_member_role() sends `role`
        as a JSON body (cli/src/cli/client.py). Before the fix, the server
        only bound `role` from the query string, so this real client call
        would 422 -- the only shipped client could never drive this
        endpoint. No mocks in the request chain here.
        """
        from conftest import _run_async
        from app.oxyde_models.team import OxydeTeamMember
        from app.enums import TeamRole

        _run_async(OxydeTeamMember.objects.create(
            team_id=test_team["id"], user_id=test_user2.id, role=TeamRole.MEMBER,
        ))

        updated = api_client.update_member_role(test_team["id"], test_user2.id, "admin")
        assert updated["role"] == "admin"

    def test_transfer_ownership_then_leave_via_cli_client(self, api_client, test_team, test_user, test_user2):
        """CHT-1848: the owner hands the team on, becomes an admin, and
        can then leave."""
        from conftest import _run_async
        from app.oxyde_models.team import OxydeTeamMember
        from app.enums import TeamRole

        _run_async(OxydeTeamMember.objects.create(
            team_id=test_team["id"], user_id=test_user2.id, role=TeamRole.MEMBER,
        ))

        member = api_client.transfer_ownership(test_team["id"], test_user2.id)
        assert (member["user_id"], member["role"]) == (test_user2.id, "owner")
        roles = {m["user_id"]: m["role"] for m in api_client.get_team_members(test_team["id"])}
        assert roles == {test_user.id: "admin", test_user2.id: "owner"}
        api_client.remove_member(test_team["id"], test_user.id)


class TestInvitations:
    def test_invite_member(self, api_client, test_team):
        invite = api_client.invite_member(test_team["id"], "invite@example.com")
        assert "id" in invite
        assert invite["email"] == "invite@example.com"

    def test_get_invitations(self, api_client, test_team):
        api_client.invite_member(test_team["id"], "inv2@example.com")
        invites = api_client.get_invitations(test_team["id"])
        assert isinstance(invites, list)
        assert len(invites) >= 1

    def test_delete_invitation(self, api_client, test_team):
        invite = api_client.invite_member(test_team["id"], "del@example.com")
        api_client.delete_invitation(test_team["id"], invite["id"])
        invites = api_client.get_invitations(test_team["id"])
        assert not any(i["id"] == invite["id"] for i in invites)

    def test_invitation_verification_code_without_smtp_is_not_needed(self, api_client, test_team):
        """CHT-1828: the route is wired, and without SMTP (the e2e server
        has none) no invitation needs a verified address, so it refuses."""
        invite = api_client.invite_member(test_team["id"], "code@example.com")
        with pytest.raises(APIError) as caught:
            api_client.issue_invitation_verification_code(test_team["id"], invite["id"])
        assert caught.value.status_code == 409
        assert "no SMTP configured" in str(caught.value)

    def test_team_activity_records_invitations(self, api_client, test_team):
        """CHT-1843: the team's log, through the client, newest first."""
        invite = api_client.invite_member(test_team["id"], "logged@example.com")
        api_client.delete_invitation(test_team["id"], invite["id"])
        rows = api_client.get_team_activity(test_team["id"], limit=2)
        assert [r["action"] for r in rows] == ["invitation_cancelled", "invitation_created"]
        assert all(r["invitation_id"] == invite["id"] for r in rows)
        only = api_client.get_team_activity(test_team["id"], action="invitation_cancelled")
        assert {r["action"] for r in only} == {"invitation_cancelled"}
        assert invite["id"] in [r["invitation_id"] for r in only]

    def test_invite_response_structure(self, api_client, test_team):
        invite = api_client.invite_member(test_team["id"], "structure@example.com")
        assert "id" in invite
        assert "team_id" in invite
        assert "email" in invite
        assert invite["email"] == "structure@example.com"
        assert "status" in invite

    def test_accept_invitation(self, api_client, test_team):
        """Accept an invitation using the token fetched from the DB."""
        # Create a fresh user for this test (not already a team member)
        from conftest import _run_async, _create_user_in_db
        from unittest.mock import patch
        accept_user = _run_async(_create_user_in_db(
            "accept-invite@example.com", "Accept User"
        ))
        from app.utils.security import create_access_token
        accept_token = create_access_token(data={"sub": accept_user.id})
        invite = api_client.invite_member(test_team["id"], accept_user.email)
        # Token isn't in API response; fetch it from DB
        from app.oxyde_models.team import OxydeTeamInvitation

        async def _get_token():
            invitation = await OxydeTeamInvitation.objects.get(id=invite["id"])
            return invitation.token

        token = _run_async(_get_token())

        # Accept as the invited user
        from conftest import TEST_BASE_URL
        from cli.client import Client
        with patch('cli.client.get_api_url', return_value=TEST_BASE_URL), \
             patch('cli.client.get_token', return_value=accept_token), \
             patch('cli.client.get_api_key', return_value=None):
            accept_client = Client()
            result = accept_client.accept_invitation(token)
        assert result is not None
        # User should now be a member
        members = api_client.get_team_members(test_team["id"])
        assert any(m.get("user_id") == accept_user.id for m in members)


def test_the_cli_knows_every_team_activity_action(test_server):
    """`chaotic team activity --action` lists the server's actions by hand
    (the CLI cannot import the backend); this keeps the two equal. It
    checks the enum the served /openapi.json declares for the `action`
    query parameter of the route the CLI calls (CHT-1875), so the list is
    pinned to what the server accepts on the wire, not only to the
    Python enum that happens to back it today."""
    import httpx

    from app.enums import TeamActivityAction
    from cli.commands.team import TEAM_ACTIVITY_ACTIONS
    from conftest import TEST_PORT

    spec = httpx.get(f"http://127.0.0.1:{TEST_PORT}/openapi.json").raise_for_status().json()
    params = spec["paths"]["/api/teams/{team_id}/activity"]["get"]["parameters"]
    (action,) = [p for p in params if p["name"] == "action"]
    schema = action["schema"]
    refs = [s["$ref"] for s in schema.get("anyOf", [schema]) if "$ref" in s]
    assert len(refs) == 1, f"`action` is no longer one enum: {schema}"
    wire = spec["components"]["schemas"][refs[0].rsplit("/", 1)[-1]]["enum"]

    missing = sorted(set(wire) - set(TEAM_ACTIVITY_ACTIONS))
    unknown = sorted(set(TEAM_ACTIVITY_ACTIONS) - set(wire))
    assert not missing and not unknown, (
        f"cli TEAM_ACTIVITY_ACTIONS lacks {missing} and has {unknown} the server refuses"
    )
    assert len(TEAM_ACTIVITY_ACTIONS) == len(set(TEAM_ACTIVITY_ACTIONS))
    assert sorted(wire) == sorted(a.value for a in TeamActivityAction)


class TestRemovedMembersAuditReadsTheServersLog:
    def test_the_audit_finds_a_removal_the_server_logged(self, api_client, test_team):
        """CHT-1843 (PR #451 review): the audit's SQL against a row the
        server itself wrote, so the two cannot drift apart on the stored
        form. A membership row older than the removal stands in for a
        pre-0033 duplicate the removal left behind."""
        import sqlite3
        import uuid
        from pathlib import Path

        from cli import system_audit
        from unittest.mock import patch

        from cli.client import Client
        from conftest import TEST_BASE_URL, _create_user_in_db, _db_path, _run_async
        from app.oxyde_models.team import OxydeTeamInvitation
        from app.utils.security import create_access_token

        user = _run_async(_create_user_in_db("audited@example.com", "Audited"))
        invite = api_client.invite_member(test_team["id"], user.email)

        async def _token():
            return (await OxydeTeamInvitation.objects.get(id=invite["id"])).token

        with patch('cli.client.get_api_url', return_value=TEST_BASE_URL), \
             patch('cli.client.get_token', return_value=create_access_token(data={"sub": user.id})), \
             patch('cli.client.get_api_key', return_value=None):
            Client().accept_invitation(_run_async(_token()))
        api_client.remove_member(test_team["id"], user.id)
        [logged] = api_client.get_team_activity(test_team["id"], action="member_removed")

        conn = sqlite3.connect(_db_path)
        conn.execute(
            "INSERT INTO team_members (id, team_id, user_id, role, joined_at) VALUES (?, ?, ?, 'MEMBER', ?)",
            (str(uuid.uuid4()), test_team["id"], user.id, "2020-01-01 00:00:00.000000"),
        )
        conn.commit()
        conn.close()

        report = system_audit.audit_removed_members(Path(_db_path))
        [finding] = report["findings"]
        assert finding["user_id"] == user.id
        assert [(r["source"], r["activity_id"], r["ordering"]) for r in finding["removals"]] == [
            ("team_activity", logged["id"], "removed_after_joined"),
        ]
