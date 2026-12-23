"""A label id given twice is the label once, on every write that takes a
list of them (CHT-1806). Each path used to compare the number of labels
found against the raw list's length, so `[x, x]` failed with 400
"Labels not found: set()"."""
import pytest

from app.oxyde_models.issue import OxydeIssue, OxydeIssueLabel


async def _issue(project, user, number):
    return await OxydeIssue.objects.create(
        project_id=project.id, identifier=f"{project.key}-{number}", number=number, title="t", creator_id=user.id,
    )


@pytest.mark.parametrize("field", ["label_ids", "add_label_ids"])
async def test_batch_update(client, auth_headers, test_project, test_user, test_label, field):
    issue = await _issue(test_project, test_user, 1806)

    response = await client.post(
        "/api/issues/batch-update", headers=auth_headers,
        json={"issue_ids": [issue.id], field: [test_label.id, test_label.id]},
    )

    assert response.status_code == 200, response.text
    assert [label["id"] for label in response.json()[0]["labels"]] == [test_label.id]
    assert await OxydeIssueLabel.objects.filter(issue_id=issue.id).count() == 1


async def test_batch_update_service_dedupes_too(test_project, test_user, test_label):
    """The service is called in-process too, not only behind the route."""
    from app.services.issue_service import IssueService

    issue = await _issue(test_project, test_user, 1807)

    [updated] = await IssueService().batch_update(
        [issue], {}, add_label_ids=[test_label.id, test_label.id], team_id=test_project.team_id,
        user_id=test_user.id,
    )

    assert await OxydeIssueLabel.objects.filter(issue_id=updated.id).count() == 1


async def test_create(client, auth_headers, test_project, test_label):
    response = await client.post(
        f"/api/projects/{test_project.id}/issues", headers=auth_headers,
        json={"title": "t", "label_ids": [test_label.id, test_label.id]},
    )

    assert response.status_code == 201, response.text
    assert [label["id"] for label in response.json()["labels"]] == [test_label.id]
    assert await OxydeIssueLabel.objects.filter(issue_id=response.json()["id"]).count() == 1


async def test_update(client, auth_headers, test_project, test_user, test_label):
    issue = await _issue(test_project, test_user, 1808)

    response = await client.patch(
        f"/api/issues/{issue.id}", headers=auth_headers, json={"label_ids": [test_label.id, test_label.id]},
    )

    assert response.status_code == 200, response.text
    assert [label["id"] for label in response.json()["labels"]] == [test_label.id]
    assert await OxydeIssueLabel.objects.filter(issue_id=issue.id).count() == 1


async def test_a_missing_label_is_still_named(client, auth_headers, test_project, test_user, test_label):
    issue = await _issue(test_project, test_user, 1809)

    response = await client.patch(
        f"/api/issues/{issue.id}", headers=auth_headers,
        json={"label_ids": [test_label.id, "nope", "nope"]},
    )

    assert response.status_code == 400
    assert "nope" in response.json()["detail"]
