"""Document, attachment and template writes ask the credential's policy
about the row they land on (CHT-2464)."""
import json

import pytest

from app.auth.policy import JUDGED
from app.oxyde_models.attachment import OxydeAttachment
from app.oxyde_models.document import (
    OxydeDocument, OxydeDocumentComment, OxydeDocumentIssue, OxydeDocumentLabel,
)
from app.oxyde_models.issue import OxydeIssue
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.ritual import OxydeRitual
from app.oxyde_models.template import OxydeTemplate

from .test_policy_at_issue_writes import _refused, send  # noqa: F401 -- the fixture
from .test_ready_and_leases import _make_issue


@pytest.fixture
async def there(test_team, test_user, test_label):
    """Another project of the team, with a document that has a comment, a
    label and a linked issue, and an attachment on that issue."""
    project = await OxydeProject.objects.create(team_id=test_team.id, name="There", key="THR")
    issue = await _make_issue(project, test_user)
    document = await OxydeDocument.objects.create(
        team_id=test_team.id, project_id=project.id, author_id=test_user.id, title="d", content="c")
    bare = await OxydeDocument.objects.create(
        team_id=test_team.id, project_id=project.id, author_id=test_user.id, title="bare")
    comment = await OxydeDocumentComment.objects.create(document_id=document.id, author_id=test_user.id, content="c")
    await OxydeDocumentLabel.objects.create(document_id=document.id, label_id=test_label.id)
    await OxydeDocumentIssue.objects.create(document_id=document.id, issue_id=issue.id)
    attachment = await OxydeAttachment.objects.create(
        project_id=project.id, issue_id=issue.id, uploader_id=test_user.id, filename="a.txt",
        content_type="text/plain", size=1, sha256="0" * 64)
    return {"team": test_team.id, "project": project.id, "issue": issue.id, "document": document.id, "bare": bare.id,
            "comment": comment.id, "label": test_label.id, "attachment": attachment.id}


@pytest.fixture
async def home_document(test_team, test_project, test_user):
    return await OxydeDocument.objects.create(
        team_id=test_team.id, project_id=test_project.id, author_id=test_user.id, title="home")


async def _everything():
    return [
        sorted((r.model_dump(mode="json") for r in await model.objects.all()), key=lambda r: json.dumps(r, sort_keys=True))
        for model in (OxydeDocument, OxydeDocumentComment, OxydeDocumentLabel, OxydeDocumentIssue, OxydeAttachment)
    ]


# `home` is a document, and `home_issue` an issue, in the policy's project.
WRITES = {
    "create": ("POST", "/teams/{team}/documents", {"title": "t", "project_id": "{project}"}, "doc.create"),
    "update": ("PATCH", "/documents/{document}", {"title": "t"}, "doc.update"),
    "move in": ("PATCH", "/documents/{home}", {"project_id": "{project}"}, "doc.update"),
    "move out": ("PATCH", "/documents/{document}", {"project_id": "{home_project}"}, "doc.update"),
    "delete": ("DELETE", "/documents/{document}", None, "doc.delete"),
    "link an issue there": ("POST", "/documents/{home}/issues/{issue}", None, "issue.relate"),
    "link a document there": ("POST", "/documents/{document}/issues/{home_issue}", None, "doc.update"),
    "unlink": ("DELETE", "/documents/{document}/issues/{issue}", None, "doc.update"),
    "label": ("POST", "/documents/{bare}/labels/{label}", None, "label.apply"),
    "unlabel": ("DELETE", "/documents/{document}/labels/{label}", None, "label.remove"),
    "comment": ("POST", "/documents/{document}/comments", {"content": "t"}, "doc.comment"),
    "edit comment": ("PATCH", "/documents/{document}/comments/{comment}", {"content": "t"}, "comment.edit_own"),
    "delete comment": ("DELETE", "/documents/{document}/comments/{comment}", None, "comment.delete_own"),
    "attach": ("POST", "/issues/{issue}/attachments?filename=b.txt", b"hello", "attachment.create"),
    "delete attachment": ("DELETE", "/attachments/{attachment}", None, "attachment.delete"),
}


@pytest.mark.parametrize("name", WRITES)
async def test_a_policy_for_one_project_reaches_no_other(
    send, there, test_project, test_issue, home_document, name,  # noqa: F811
):
    method, path, body, action = WRITES[name]
    ids = {**there, "home": home_document.id, "home_project": test_project.id, "home_issue": test_issue.id}
    if isinstance(body, dict):
        body = {k: v.format(**ids) for k, v in body.items()}

    def rules(*projects):
        return {"allow": {a: {"projects_in": list(projects)} for a in JUDGED["projects_in"]}}
    before = await _everything()
    _refused(await send(rules(test_project.id), method, path.format(**ids), body), action, "projects_in")
    assert await _everything() == before
    both = await send(rules(test_project.id, there["project"]), method, path.format(**ids), body)
    assert both.is_success, both.text
    assert await _everything() != before


async def test_a_policy_for_a_project_makes_no_team_document(send, test_team, test_project, home_document):  # noqa: F811
    rules = {"allow": {a: {"projects_in": [test_project.id]} for a in ("doc.create", "doc.update")}}
    _refused(await send(rules, "POST", f"/teams/{test_team.id}/documents", {"title": "t"}), "doc.create", "projects_in")
    for level in (None, ""):
        _refused(await send(rules, "PATCH", f"/documents/{home_document.id}", {"project_id": level}),
                 "doc.update", "projects_in")


async def test_somebody_elses_document_or_file_is_not_own(send, there, test_user2):  # noqa: F811
    await OxydeDocument.objects.filter(id=there["document"]).update(author_id=test_user2.id)
    await OxydeAttachment.objects.filter(id=there["attachment"]).update(uploader_id=test_user2.id)
    for path, action in ((f"/documents/{there['document']}", "doc.delete"),
                         (f"/attachments/{there['attachment']}", "attachment.delete")):
        _refused(await send({"allow": {action: {"own_only": True}}}, "DELETE", path), action, "own_only")


async def test_clearing_a_projects_files_is_deleting_them(send, there):  # noqa: F811
    path, body = f"/projects/{there['project']}/attachments/clear", {"closed_before": "2020-01-01T00:00:00Z"}
    _refused(await send({"allow": {"*": {}}, "deny": ["attachment.delete"]}, "POST", path, body), "attachment.delete")
    # Not "own", whoever uploaded them: the files are many people's.
    _refused(await send({"allow": {"attachment.delete": {"own_only": True}}}, "POST", path, body),
             "attachment.delete", "own_only")


async def test_templates(send, test_team, there):  # noqa: F811
    team = f"/teams/{test_team.id}/templates"
    template = await OxydeTemplate.objects.create(team_id=test_team.id, name="T", body="{}")
    no_templates = {"allow": {"*": {}}, "deny": ["template.manage"]}
    for method, path, body in [
        ("POST", team, {"name": "n"}), ("POST", f"{team}/from-project", {"name": "n", "project_id": there["project"]}),
        ("DELETE", f"/templates/{template.id}", None),
    ]:
        _refused(await send(no_templates, method, path, body), "template.manage")
    # Applying one changes the project's settings and its rituals.
    apply = ("POST", f"/templates/{template.id}/apply", {"project_id": there["project"]})
    for action in ("project.configure", "ritual.configure"):
        _refused(await send({"allow": {"*": {}}, "deny": [action]}, *apply), action)
    assert (await send(no_templates, *apply)).is_success
    assert len(await OxydeTemplate.objects.all()) == 1 and not await OxydeRitual.objects.all()


async def test_a_ticket_that_moves_while_its_file_arrives(send, test_team, test_project, test_issue):  # noqa: F811
    there = await OxydeProject.objects.create(team_id=test_team.id, name="Away", key="AWY")

    async def chunks():
        yield b"some "
        await OxydeIssue.objects.filter(id=test_issue.id).update(project_id=there.id)
        yield b"text"
    rules = {"allow": {"attachment.create": {"projects_in": [test_project.id]}}}
    _refused(await send(rules, "POST", f"/issues/{test_issue.id}/attachments", chunks()), "attachment.create", "projects_in")
    assert await OxydeAttachment.objects.count() == 0
