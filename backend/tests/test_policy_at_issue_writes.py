"""Issue, comment, relation and label writes ask the credential's policy
about the row they land on (CHT-2463)."""
from datetime import datetime, timezone
import json

import pytest

from app.api import deps
from app.auth.credentials import CredentialKind, Principal
from app.auth.policy import JUDGED
from app.enums import IssueRelationType, IssueStatus, IssueType
from app.oxyde_models.access_policy import OxydeAccessPolicy
from app.oxyde_models.issue import (
    OxydeIssue, OxydeIssueComment, OxydeIssueLabel, OxydeIssueRelation,
)
from app.oxyde_models.label import OxydeLabel
from app.oxyde_models.project import OxydeProject

from .test_ready_and_leases import _make_issue


@pytest.fixture
def send(client, auth_headers, test_user, test_team, monkeypatch):
    """Send a request as ``test_user`` under a policy with these rules."""
    async def send(rules, method, path, body=None):
        policy = await OxydeAccessPolicy.objects.create(team_id=test_team.id, name="p", rules=json.dumps(rules))

        async def resolve(token):
            return Principal(user=test_user, holder_user_id=test_user.id, kind=CredentialKind.OAUTH_ACCESS,
                             scopes=frozenset({"chaotic:write"}), policy_name="p", policy_team_id=test_team.id)
        with monkeypatch.context() as m:
            m.setattr(deps.rest_resolver, "resolve", resolve)
            sent = {"content": body} if isinstance(body, bytes) or hasattr(body, "__aiter__") else {"json": body}
            response = await client.request(method, f"/api{path}", headers=auth_headers, **sent)
        await policy.delete()
        return response
    return send


def _refused(response, action, constraint=None):
    assert response.status_code == 403, response.text
    detail = response.json()["detail"]
    assert (detail["error_code"], detail["action"], detail["constraint"]) == ("policy_denied", action, constraint)


@pytest.fixture
async def there(test_team, test_user, test_label):
    """Another project of the team, with an issue, its child, a comment, a
    label and a relation."""
    project = await OxydeProject.objects.create(team_id=test_team.id, name="There", key="THR")
    issue = await _make_issue(project, test_user)
    child = await _make_issue(project, test_user)
    await OxydeIssue.objects.filter(id=child.id).update(parent_id=issue.id)
    comment = await OxydeIssueComment.objects.create(issue_id=issue.id, author_id=test_user.id, content="c")
    await OxydeIssueLabel.objects.create(issue_id=issue.id, label_id=test_label.id)
    other = await _make_issue(project, test_user)
    relation = await OxydeIssueRelation.objects.create(
        issue_id=issue.id, related_issue_id=other.id, relation_type=IssueRelationType.RELATES_TO)
    return {"project": project.id, "issue": issue.id, "other": other.id, "comment": comment.id,
            "relation": relation.id, "label": test_label.id}


async def _everything():
    return [
        sorted((r.model_dump(mode="json") for r in await model.objects.all()), key=lambda r: json.dumps(r, sort_keys=True))
        for model in (OxydeIssue, OxydeIssueComment, OxydeIssueLabel, OxydeIssueRelation)
    ]


# (method, path, body, action). `home` is an issue in the policy's project.
WRITES = {
    "create": ("POST", "/projects/{project}/issues", {"title": "t"}, "issue.create"),
    "update": ("PATCH", "/issues/{issue}", {"title": "t"}, "issue.update_fields"),
    "batch": ("POST", "/issues/batch-update", {"issue_ids": ["{home}", "{issue}"], "priority": "low"},
              "issue.update_fields"),
    "delete": ("DELETE", "/issues/{issue}", None, "issue.delete"),
    "move out": ("POST", "/issues/{issue}/move", {"project_id": "{home_project}", "with_children": True}, "issue.move"),
    "move in": ("POST", "/issues/{home}/move", {"project_id": "{project}"}, "issue.move"),
    "label": ("POST", "/issues/{other}/labels", {"label_id": "{label}"}, "label.apply"),
    "unlabel": ("DELETE", "/issues/{issue}/labels/{label}", None, "label.remove"),
    "comment": ("POST", "/issues/{issue}/comments", {"content": "t"}, "comment.create"),
    "edit comment": ("PATCH", "/issues/{issue}/comments/{comment}", {"content": "t"}, "comment.edit_own"),
    "delete comment": ("DELETE", "/issues/{issue}/comments/{comment}", None, "comment.delete_own"),
    "relate to": ("POST", "/issues/{home}/relations", {"related_issue_id": "{issue}", "relation_type": "blocks"},
                  "issue.relate"),
    "relate from": ("POST", "/issues/{issue}/relations", {"related_issue_id": "{home}", "relation_type": "blocks"},
                    "issue.relate"),
    "unrelate": ("DELETE", "/issues/{issue}/relations/{relation}", None, "issue.relate"),
}


@pytest.mark.parametrize("name", WRITES)
async def test_a_policy_for_one_project_reaches_no_other(send, there, test_project, test_issue, name):
    method, path, body, action = WRITES[name]
    ids = {**there, "home": test_issue.id, "home_project": test_project.id}
    path = path.format(**ids)
    if body:
        body = {k: v.format(**ids) if isinstance(v, str) else [i.format(**ids) for i in v] if isinstance(v, list) else v
                for k, v in body.items()}

    def rules(*projects):
        return {"allow": {a: {"projects_in": list(projects)} for a in JUDGED["projects_in"]}}
    before = await _everything()
    _refused(await send(rules(test_project.id), method, path, body), action, "projects_in")
    assert await _everything() == before
    both = await send(rules(test_project.id, there["project"]), method, path, body)
    assert both.is_success, both.text
    assert await _everything() != before


async def test_each_change_of_a_batch_is_asked_about_its_own_ticket(send, there, test_project, test_issue):
    """One the policy refuses is refused as a PATCH is, and the rest go on."""
    rules = {"allow": {a: {"projects_in": [test_project.id]} for a in JUDGED["projects_in"]}}
    changes = [{"issue_id": i, "update": {"title": "New"}} for i in (there["issue"], test_issue.id)]
    response = await send(rules, "POST", "/issues/batch", {"changes": changes})
    assert response.status_code == 200, response.text
    refused, saved = response.json()["results"]
    alone = await send(rules, "PATCH", f"/issues/{there['issue']}", {"title": "New"})
    assert (refused["saved"], refused["status"]) == (False, 403)
    assert {"detail": refused["detail"], "error": refused["error"]} == alone.json()
    assert saved["saved"] is True
    assert (await OxydeIssue.objects.get(id=there["issue"])).title != "New"


@pytest.mark.parametrize("body,action", [
    ({"title": "x"}, "issue.update_fields"),
    ({"status": "todo"}, "issue.update_status"),
    ({"status": "done"}, "issue.close"),
    ({"status": "canceled"}, "issue.close"),
    ({"assignee_id": "ME"}, "issue.assign"),
    ({"assignee_id": "ME", "status": "in_progress"}, "issue.lease"),
    ({"label_ids": ["LABEL"]}, "label.apply"),
    ({"title": "x", "status": "done"}, "issue.close"),
])
async def test_an_update_needs_every_action_its_fields_perform(send, test_user, test_issue, test_label, body, action):
    fill = {"ME": test_user.id, "LABEL": test_label.id}
    body = {k: [fill[i] for i in v] if isinstance(v, list) else fill.get(v, v) for k, v in body.items()}
    before = await _everything()
    _refused(await send({"allow": {"*": {}}, "deny": [action]}, "PATCH", f"/issues/{test_issue.id}", body), action)
    assert await _everything() == before


async def test_a_create_needs_what_it_sets_too(send, test_user, test_project, test_label):
    path = f"/projects/{test_project.id}/issues"
    for body, action in [
        ({"status": "done"}, "issue.close"), ({"assignee_id": test_user.id}, "issue.assign"),
        ({"label_ids": [test_label.id]}, "label.apply"),
    ]:
        _refused(await send({"allow": {"*": {}}, "deny": [action]}, "POST", path, {"title": "t", **body}), action)
    _refused(await send({"allow": {"issue.create": {"status_in": ["triage"]}}}, "POST", path, {"title": "t"}),
             "issue.create", "status_in")
    assert await OxydeIssue.objects.filter(project_id=test_project.id).count() == 0


async def test_dropping_a_label_by_replacing_the_set_is_removing_it(send, there, test_team):
    new = await OxydeLabel.objects.create(team_id=test_team.id, name="new", color="#000000")
    deny = {"allow": {"*": {}}, "deny": ["label.remove"]}
    for method, path, body in [
        ("PATCH", f"/issues/{there['issue']}", {"label_ids": [new.id]}),
        ("POST", "/issues/batch-update", {"issue_ids": [there["issue"]], "label_ids": [new.id]}),
    ]:
        _refused(await send(deny, method, path, body), "label.remove")
    kept = await send(deny, "PATCH", f"/issues/{there['issue']}", {"label_ids": [there["label"], new.id]})
    assert kept.status_code == 200, kept.text


async def test_a_move_is_asked_about_every_issue_that_goes(send, there, test_project, test_user2):
    """The parent is the caller's, a child under it is not."""
    child = await OxydeIssue.objects.get(parent_id=there["issue"])
    await OxydeIssue.objects.filter(id=child.id).update(creator_id=test_user2.id)
    body = {"project_id": test_project.id, "with_children": True}
    _refused(await send({"allow": {"issue.move": {"own_only": True}}}, "POST", f"/issues/{there['issue']}/move", body),
             "issue.move", "own_only")


async def test_a_row_the_caller_cannot_see_is_missing_whatever_the_policy(send, make_unseen):
    """Visibility is asked first, so a refusal never says a row exists."""
    unseen = await make_unseen()
    for issue_id in (unseen, "no-such-issue"):
        response = await send({"allow": {"issue.delete": {"projects_in": ["x"]}}}, "DELETE", f"/issues/{issue_id}")
        assert (response.status_code, response.json()["detail"]) == (404, "Issue not found")


@pytest.fixture
def make_unseen(test_user2):
    async def make():
        from app.oxyde_models.team import OxydeTeam

        team = await OxydeTeam.objects.create(name="Other", key="OTH")
        project = await OxydeProject.objects.create(team_id=team.id, name="Unseen", key="UNS")
        return (await _make_issue(project, test_user2)).id
    return make


async def test_label_vocabulary(send, test_team, test_label):
    deny = {"allow": {"*": {}}, "deny": ["label.manage"]}
    for method, path, body in [
        ("POST", f"/teams/{test_team.id}/labels", {"name": "n"}),
        ("PATCH", f"/labels/{test_label.id}", {"name": "n"}),
        ("DELETE", f"/labels/{test_label.id}", None),
    ]:
        _refused(await send(deny, method, path, body), "label.manage")


async def test_making_an_issue_an_epic_moves_its_status(send, test_issue):
    _refused(await send({"allow": {"*": {}}, "deny": ["issue.update_status"]}, "PATCH", f"/issues/{test_issue.id}",
                        {"issue_type": IssueType.EPIC.value}), "issue.update_status")
    assert (await OxydeIssue.objects.get(id=test_issue.id)).status == IssueStatus.BACKLOG


async def test_naming_the_holder_of_a_lapsed_claim_again_is_assigning(send, test_user, test_issue):
    await OxydeIssue.objects.filter(id=test_issue.id).update(
        status=IssueStatus.TODO, assignee_id=test_user.id, claimed_at=datetime.now(timezone.utc))
    deny = {"allow": {"*": {}}, "deny": ["issue.assign"]}
    _refused(await send(deny, "PATCH", f"/issues/{test_issue.id}", {"assignee_id": test_user.id}), "issue.assign")


async def test_canceling_again_is_closing(send, test_issue):
    await OxydeIssue.objects.filter(id=test_issue.id).update(status=IssueStatus.CANCELED)
    deny = {"allow": {"*": {}}, "deny": ["issue.close"]}
    _refused(await send(deny, "PATCH", f"/issues/{test_issue.id}", {"status": "canceled"}), "issue.close")


async def test_a_ticket_filed_in_progress_with_an_assignee_is_a_lease(send, test_user, test_project):
    deny = {"allow": {"*": {}}, "deny": ["issue.lease"]}
    body = {"title": "t", "status": "in_progress", "assignee_id": test_user.id}
    _refused(await send(deny, "POST", f"/projects/{test_project.id}/issues", body), "issue.lease")


async def test_a_refused_move_does_not_name_the_childs_project(send, there, test_project, test_issue):
    await OxydeIssue.objects.filter(parent_id=there["issue"]).update(parent_id=test_issue.id)
    response = await send(
        {"allow": {"issue.move": {"projects_in": [test_project.id]}}}, "POST", f"/issues/{test_issue.id}/move",
        {"project_id": there["project"], "with_children": True, "dry_run": True})
    _refused(response, "issue.move", "projects_in")
    assert there["project"] not in response.text
