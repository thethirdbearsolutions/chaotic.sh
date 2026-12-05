"""Activity old_value/new_value carry an enum's wire value (CHT-1347).

Status, priority and type changes used to be recorded as the member's
name ("HIGH"), so every client but the web app (which lowercased it)
got a different form from every other enum on the wire.
"""
import pytest

from app.enums import IssueStatus
from app.services.issue_service import activity_value


def test_activity_value_records_enum_values_and_strings():
    assert activity_value(IssueStatus.IN_PROGRESS) == "in_progress"
    assert activity_value(4) == "4"
    assert activity_value("ENG-1") == "ENG-1"
    assert activity_value(None) is None
    assert activity_value("") is None
    assert activity_value(0) == "0"


@pytest.mark.asyncio
async def test_a_member_passed_straight_to_the_model_is_stored_as_its_value(db, test_issue):
    """A writer that hands the model a member instead of calling
    activity_value still records the value: pydantic coerces the str
    enum on create. Guards that, since a name here is the CHT-1347 bug
    (PR #590 review)."""
    from app.enums import ActivityType, IssuePriority
    from app.oxyde_models.issue import OxydeIssueActivity

    row = await OxydeIssueActivity.objects.create(
        issue_id=test_issue.id, activity_type=ActivityType.PRIORITY_CHANGED, field_name="priority",
        old_value=IssuePriority.NO_PRIORITY, new_value=IssuePriority.HIGH,
    )
    stored = await OxydeIssueActivity.objects.get(id=row.id)
    assert (stored.old_value, stored.new_value) == ("no_priority", "high")


@pytest.mark.asyncio
async def test_issue_changes_are_logged_with_values(client, auth_headers, test_issue):
    patch = await client.patch(
        f"/api/issues/{test_issue.id}",
        json={"priority": "high", "issue_type": "bug", "status": "in_review"},
        headers=auth_headers,
    )
    assert patch.status_code == 200, patch.text
    batch = await client.post(
        "/api/issues/batch-update",
        json={"issue_ids": [test_issue.id], "priority": "no_priority"},
        headers=auth_headers,
    )
    assert batch.status_code == 200, batch.text

    response = await client.get(f"/api/issues/{test_issue.id}/activities", headers=auth_headers)
    assert response.status_code == 200
    changes = {
        (a["field_name"], a["old_value"], a["new_value"])
        for a in response.json()
        if a["field_name"] in ("status", "priority", "issue_type")
    }
    old_status = test_issue.status.value
    old_priority = test_issue.priority.value
    old_type = test_issue.issue_type.value
    assert changes == {
        ("status", old_status, "in_review"),
        ("priority", old_priority, "high"),
        ("issue_type", old_type, "bug"),
        ("priority", "high", "no_priority"),
    }
