"""What a request may do is asked again once its body has arrived
(CHT-2579). Each test changes the answer while the body is on its way."""
import pytest

from app.enums import SprintStatus
from app.oxyde_models.api_key import OxydeAPIKey
from app.oxyde_models.attachment import OxydeAttachment
from app.oxyde_models.issue import OxydeIssue, OxydeIssueComment
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.sprint import OxydeSprint
from app.oxyde_models.team import OxydeTeamMember
from app.oxyde_models.user import OxydeUser
from app.oxyde_models.user_avatar import OxydeUserAvatar
from app.services.attachment_service import AttachmentService

from .test_attachments import PNG, _blobs, _temp_files, member_headers  # noqa: F401 -- the fixture


def _body(change):
    async def chunks():
        yield PNG[:10]
        await change()
        yield PNG[10:]
    return chunks()


async def _leaves(team, user):
    async def change():
        await OxydeTeamMember.objects.filter(team_id=team.id, user_id=user.id).delete()
    return change


async def _key(client, headers):
    made = await client.post("/api/api-keys", json={"name": "k"}, headers=headers)
    assert made.is_success, made.text

    async def revoke():
        done = await client.delete(f"/api/api-keys/{made.json()['id']}", headers=headers)
        assert done.is_success, done.text
    return {"Authorization": f"Bearer {made.json()['key']}"}, revoke


async def _nothing_stored():
    assert await OxydeAttachment.objects.count() == 0
    assert await OxydeUserAvatar.objects.count() == 0
    assert _temp_files() == [] and _blobs() == []


async def test_a_member_who_leaves(client, member_headers, test_issue, test_team, test_user2):  # noqa: F811
    path = f"/api/issues/{test_issue.id}/attachments"
    refused = await client.post(path, content=_body(await _leaves(test_team, test_user2)), headers=member_headers)
    missing = await client.post("/api/issues/nope/attachments", content=PNG, headers=member_headers)
    assert (refused.status_code, refused.json()["detail"]) == (404, missing.json()["detail"])
    await _nothing_stored()


async def test_a_comment_that_is_deleted(client, auth_headers, test_issue, test_user):
    comment = await OxydeIssueComment.objects.create(issue_id=test_issue.id, author_id=test_user.id, content="c")

    async def change():
        await OxydeIssueComment.objects.filter(id=comment.id).delete()
    refused = await client.post(
        f"/api/issues/{test_issue.id}/attachments?comment_id={comment.id}", content=_body(change), headers=auth_headers)
    assert refused.status_code == 404, refused.text
    await _nothing_stored()


@pytest.mark.parametrize("where", ["issue", "me", "agent"])
async def test_a_key_that_is_revoked(client, auth_headers, test_issue, test_user, agent_user, where):
    await OxydeUser.objects.filter(id=agent_user.id).update(parent_user_id=test_user.id)
    method, path = {
        "issue": ("POST", f"/api/issues/{test_issue.id}/attachments"), "me": ("PUT", "/api/users/me/avatar"),
        "agent": ("PUT", f"/api/agents/{agent_user.id}/avatar"),
    }[where]
    headers, revoke = await _key(client, auth_headers)
    refused = await client.request(method, path, content=_body(revoke), headers=headers)
    again = await client.request(method, path, content=PNG, headers=headers)
    assert (refused.status_code, refused.json()) == (401, again.json())
    await _nothing_stored()


async def test_an_agent_that_is_no_longer_theirs(client, member_headers, test_team, test_user2, agent_user):  # noqa: F811
    await OxydeUser.objects.filter(id=agent_user.id).update(parent_user_id=test_user2.id)
    path = f"/api/agents/{agent_user.id}/avatar"
    refused = await client.put(path, content=_body(await _leaves(test_team, test_user2)), headers=member_headers)
    assert refused.status_code in (403, 404), refused.text
    await _nothing_stored()


async def test_an_upload_nothing_happened_to(client, auth_headers, test_issue):
    async def nothing():
        pass
    headers, _ = await _key(client, auth_headers)
    stored = await client.post(f"/api/issues/{test_issue.id}/attachments", content=_body(nothing), headers=headers)
    assert stored.status_code == 201, stored.text
    assert await OxydeAPIKey.objects.count() == 1


async def test_an_agent_made_a_registrar(client, auth_headers, test_issue, agent_user, agent_headers):
    async def change():
        await OxydeUser.objects.filter(id=agent_user.id).update(can_register=True)
    for method, path in (("POST", f"/api/issues/{test_issue.id}/attachments"), ("PUT", "/api/users/me/avatar")):
        await OxydeUser.objects.filter(id=agent_user.id).update(can_register=False)
        refused = await client.request(method, path, content=_body(change), headers=agent_headers)
        assert (refused.status_code, refused.json()["detail"]["error_code"]) == (403, "registrar_cannot_write")
    await _nothing_stored()


async def test_a_refusal_is_not_kept_as_the_keys_answer(client, auth_headers, test_issue):
    path = f"/api/issues/{test_issue.id}/attachments"
    keyed = {"Idempotency-Key": "k1", "Content-Length": str(len(PNG))}
    headers, revoke = await _key(client, auth_headers)
    assert (await client.post(path, content=_body(revoke), headers=headers | keyed)).status_code == 401
    await _nothing_stored()
    resent = await client.post(path, content=PNG, headers=auth_headers | keyed)
    assert resent.status_code == 201, resent.text


async def test_a_keyed_write_that_takes_no_body(client, auth_headers, test_sprint):
    await OxydeSprint.objects.filter(id=test_sprint.id).update(status=SprintStatus.ACTIVE)
    headers, revoke = await _key(client, auth_headers)
    refused = await client.post(
        f"/api/sprints/{test_sprint.id}/close", content=_body(revoke), headers=headers | {"Idempotency-Key": "k2"})
    assert refused.status_code == 401, refused.text
    again = await client.post(
        f"/api/sprints/{test_sprint.id}/close", content=b"", headers=auth_headers | {"Idempotency-Key": "k2"})
    assert again.is_success, again.text


async def test_the_space_warning_is_for_the_project_it_landed_in(
    client, auth_headers, test_issue, test_team, monkeypatch,
):
    there = await OxydeProject.objects.create(team_id=test_team.id, name="There", key="THR")
    asked = []

    async def warnings(self, project_id):
        asked.append(project_id)
        return []
    monkeypatch.setattr(AttachmentService, "space_warnings", warnings)

    async def change():
        await OxydeIssue.objects.filter(id=test_issue.id).update(project_id=there.id)
    stored = await client.post(f"/api/issues/{test_issue.id}/attachments", content=_body(change), headers=auth_headers)
    assert stored.status_code == 201 and asked == [there.id], stored.text
