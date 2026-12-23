"""Agent, key, owner, inbox and account writes ask the credential's
policy (CHT-2466). Those with one action and no condition a rule could
put on it are answered before the call."""
from types import SimpleNamespace

import pytest
from fastapi.routing import iter_route_contexts

from app.api.idempotency import _digest
from app.auth.access import actions_of
from app.auth.actor import get_current_actor
from app.auth.authorize import PolicyDenied, refuse_by_policy
from app.auth.policy import JUDGED
from app.enums import InboxEntryKind
from app.config import get_settings
from app.main import app
from app.oxyde_models.api_key import OxydeAPIKey
from app.oxyde_models.document import OxydeDocument, OxydeDocumentComment
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.issue import OxydeIssueComment
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.user import OxydeUser

from .test_authorize import under
from .test_email_verification import _invite
from .test_policy_at_issue_writes import _refused, send  # noqa: F401 -- the fixture


def _without(*actions):
    return {"allow": {"*": {}}, "deny": list(actions)}


@pytest.mark.parametrize("action", ["agent.manage", "credential.manage"])
async def test_making_an_agent_or_a_key_for_one_needs_both(
    send, test_team, test_project, agent_user, action,  # noqa: F811
):
    async def rows():
        return len(await OxydeUser.objects.all()), len(await OxydeAPIKey.objects.all())
    before = await rows()
    for path in (f"/teams/{test_team.id}/agents", f"/projects/{test_project.id}/agents", f"/agents/{agent_user.id}/keys"):
        _refused(await send(_without(action), "POST", path, {"name": "Made"}), action)
    assert await rows() == before


async def test_a_narrow_credential_makes_no_key(send, client, test_team, agent_user, test_user):  # noqa: F811
    """A key may do everything, so it would be the way out of the policy:
    not for yourself, for an agent, or by registering an identity."""
    async def rows():
        return len(await OxydeUser.objects.all()), len(await OxydeAPIKey.objects.filter(is_active=True).all())
    before = await rows()
    for path, body in [
        ("/api-keys", {"name": "k"}), (f"/agents/{agent_user.id}/keys", {"name": "k"}),
        (f"/teams/{test_team.id}/agents", {"name": "Made"}),
        ("/agents/register", {"external_ref": "claude-code:session:abc", "team_id": test_team.id}),
    ]:
        _refused(await send({"allow": {"*": {}}, "deny": ["issue.delete"]}, "POST", path, body), "credential.manage")
    assert await rows() == before


async def test_the_roster_offers_only_the_edits_the_policy_allows(send, test_team, agent_user, test_user):  # noqa: F811
    await OxydeUser.objects.filter(id=agent_user.id).update(parent_user_id=test_user.id)
    for rules, me, agent in [
        ({"allow": {"*": {}}}, True, True), (_without("agent.manage"), True, False),
        (_without("identity.update_profile"), False, True),
    ]:
        roster = (await send(rules, "GET", f"/teams/{test_team.id}/roster")).json()
        can = {e["user_id"]: e["can_edit"] for e in roster}
        assert (can[test_user.id], can[agent_user.id]) == (me, agent), rules


async def test_an_idempotency_key_carries_nothing_between_policies(send, client, auth_headers, test_issue):  # noqa: F811
    path, body = f"/issues/{test_issue.id}/comments", {"content": "x"}
    keyed = {**auth_headers, "Idempotency-Key": "one"}
    auth_headers["Idempotency-Key"] = "one"  # what `send` sends with
    _refused(await send(_without("comment.create"), "POST", path, body), "comment.create")
    done = await client.post(f"/api{path}", json=body, headers=keyed)
    assert done.status_code == 201, done.text
    # Nor does the narrower one get the answer that the login got.
    assert (await send(_without("comment.create"), "POST", path, body)).status_code in (403, 422)
    assert len(await OxydeIssueComment.objects.filter(issue_id=test_issue.id).all()) == 1


def test_policies_of_one_name_in_two_teams_are_two_policies():
    def digest(name, team):
        principal = SimpleNamespace(policy_name=name, policy_team_id=team)
        request = SimpleNamespace(state=SimpleNamespace(principal=principal), headers={})
        return _digest(request, "POST", "/x", "", {})
    assert digest("p", "a") != digest("p", "b")
    assert digest("write", "a") == digest("write", None)


async def test_nor_does_the_key_of_one_change_among_many(send, client, auth_headers, test_issue):  # noqa: F811
    body = {"changes": [{"issue_id": test_issue.id, "key": "one", "update": {"title": "New"}}]}

    async def narrow():
        [result] = (await send(_without("issue.update_fields"), "POST", "/issues/batch", body)).json()["results"]
        return result
    refused = await narrow()
    assert refused["detail"]["action"] == "issue.update_fields", refused
    [done] = (await client.post("/api/issues/batch", json=body, headers=auth_headers)).json()["results"]
    assert (done["saved"], done["replayed"]) == (True, False), done
    again = await narrow()
    assert not again["saved"] and again["issue"] is None, again


async def test_joining_with_a_mailed_code_verifies_the_account_too(send, monkeypatch, test_team, test_user, test_user2):  # noqa: F811
    monkeypatch.setenv("SMTP_HOST", "smtp.example.com")
    get_settings.cache_clear()
    try:
        await OxydeUser.objects.filter(id=test_user.id).update(email_verified_at=None)
        token = await _invite(test_team.id, test_user2.id, test_user.email)
        path, body = f"/teams/invitations/{token}/accept", {"code": "123456"}
        for action in ("team.join", "account.manage"):
            _refused(await send(_without(action), "POST", path, body), action)
        # Only a mailed code verifies anything: with none, that isn't asked.
        none = await send(_without("account.manage"), "POST", path, {})
        assert none.json()["detail"]["error_code"] == "email_unverified", none.text
        # Allowed both, it is only the wrong code.
        wrong = await send(_without("issue.delete"), "POST", path, body)
        assert wrong.json()["detail"]["error_code"] == "invalid_verification_code", wrong.text
    finally:
        get_settings.cache_clear()


async def test_changing_another_agent_is_managing_it(send, agent_user, test_user):  # noqa: F811
    await OxydeUser.objects.filter(id=agent_user.id).update(parent_user_id=test_user.id)
    path = f"/agents/{agent_user.id}"
    for method, where, body in [
        ("PATCH", path, {"name": "New"}), ("PUT", f"{path}/avatar", b"x"), ("DELETE", f"{path}/avatar", None),
        ("POST", f"{path}/deactivate", None), ("DELETE", path, None),
    ]:
        _refused(await send(_without("agent.manage"), method, where, body), "agent.manage")
    # It is not the caller's own profile that changes.
    renamed = await send(_without("identity.update_profile"), "PATCH", path, {"name": "New"})
    assert renamed.is_success, renamed.text


async def test_owners_of_another_project(send, test_team, test_project, test_user):  # noqa: F811
    there = await OxydeProject.objects.create(team_id=test_team.id, name="There", key="THR")

    def rules(*projects):
        return {"allow": {"owner.set": {"projects_in": list(projects)}}}
    path = f"/projects/{there.id}/owners/{test_user.id}"
    for method, body in (("PATCH", {"rule": "n"}), ("DELETE", None)):
        _refused(await send(rules(test_project.id), method, path, body), "owner.set", "projects_in")
        done = await send(rules(test_project.id, there.id), method, path, body)
        assert done.is_success, done.text


async def test_telling_owners_is_a_comment_on_that_ticket(send, test_project, test_issue):  # noqa: F811
    path, body = f"/issues/{test_issue.id}/tell-owners", {"files": ["a.py"]}

    def rules(project):
        return {"allow": {"comment.create": {"projects_in": [project]}}}
    _refused(await send(rules("elsewhere"), "POST", path, body), "comment.create", "projects_in")
    told = await send(rules(test_project.id), "POST", path, body)
    assert told.is_success, told.text


@pytest.mark.parametrize("kind", ["ticket", "document"])
async def test_a_reply_from_the_inbox_is_a_comment_and_archives(send, test_user, test_user2, test_team, test_issue, kind):  # noqa: F811
    if kind == "ticket":
        comments, on, action = OxydeIssueComment, {"issue_id": test_issue.id}, "comment.create"
    else:
        document = await OxydeDocument.objects.create(
            team_id=test_team.id, project_id=test_issue.project_id, author_id=test_user.id, title="Plan", content="x")
        comments, on, action = OxydeDocumentComment, {"document_id": document.id}, "doc.comment"
    comment = await comments.objects.create(**on, author_id=test_user2.id, content="hi")
    named = {"comment_id": comment.id} if kind == "ticket" else {}
    entry = await OxydeInboxEntry.objects.create(
        recipient_user_id=test_user.id, kind=InboxEntryKind.MENTION, team_id=test_team.id,
        project_id=test_issue.project_id, **on, **named, actor_user_id=test_user2.id, title="t")
    for denied in (action, "inbox.update"):
        _refused(await send(_without(denied), "POST", f"/inbox/{entry.id}/reply", {"note": "x"}), denied)
    assert len(await comments.objects.filter(**on).all()) == 1
    assert (await OxydeInboxEntry.objects.get(id=entry.id)).archived_at is None
    done = await send(_without(), "POST", f"/inbox/{entry.id}/reply", {"note": "x"})
    assert done.is_success, done.text


def _one_action_writes():
    found = {}
    for route in iter_route_contexts(app.routes):
        actions = actions_of(route.endpoint)
        if len(actions) == 1 and not any(actions[0] in judged for judged in JUDGED.values()):
            found[f"{sorted(route.methods)[0]} {route.path}"] = route.endpoint
    assert len(found) > 20, sorted(found)
    return found


@pytest.mark.parametrize("name", sorted(_one_action_writes()))
async def test_a_write_with_one_unconditional_action_is_answered_before_the_call(test_user, name):
    endpoint = _one_action_writes()[name]
    [action] = actions_of(endpoint)
    under(test_user, "read")
    if action != "session.end":
        with pytest.raises(PolicyDenied):
            await refuse_by_policy(endpoint)
        assert not get_current_actor().ledger.asked
    under(test_user, "write")
    await refuse_by_policy(endpoint)
    assert get_current_actor().ledger.actions <= {action}
