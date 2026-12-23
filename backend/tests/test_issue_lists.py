"""Sorts and filters of the ticket lists that no route test reaches."""
import pytest
import pytest_asyncio

from app.enums import IssuePriority, IssueStatus, IssueType
from app.oxyde_models.issue import OxydeIssue
from app.oxyde_models.sprint import OxydeSprint
from app.services import issue_lists


@pytest_asyncio.fixture
async def sprint(db, test_project, test_user):
    sprint = await OxydeSprint.objects.create(project_id=test_project.id, name="Sprint 1")
    rows = [
        ("Low", IssuePriority.LOW, IssueStatus.DONE, IssueType.TASK),
        ("Urgent", IssuePriority.URGENT, IssueStatus.TODO, IssueType.BUG),
        ("Medium", IssuePriority.MEDIUM, IssueStatus.IN_PROGRESS, IssueType.EPIC),
    ]
    for n, (title, priority, status, issue_type) in enumerate(rows):
        await OxydeIssue.objects.create(
            project_id=test_project.id, identifier=f"LST-{n}", number=1000 + n, title=title, creator_id=test_user.id,
            priority=priority, status=status, issue_type=issue_type, sprint_id=sprint.id,
        )
    return sprint


@pytest.mark.asyncio
@pytest.mark.parametrize("sort_by, order, titles", [
    ("priority", "asc", ["Urgent", "Medium", "Low"]),
    ("priority", None, ["Low", "Medium", "Urgent"]),
    ("status", "asc", ["Medium", "Urgent", "Low"]),
    ("title", "asc", ["Low", "Medium", "Urgent"]),
    ("title", None, ["Urgent", "Medium", "Low"]),
])
async def test_a_sprints_tickets_in_the_order_asked_for(sprint, sort_by, order, titles):
    issues = await issue_lists.list_by_sprint(sprint.id, sort_by=sort_by, order=order)
    assert [i.title for i in issues] == titles


@pytest.mark.asyncio
async def test_types_can_be_left_out(sprint, test_project):
    issues = await issue_lists.list_issues(
        project_id=test_project.id, exclude_issue_types=[IssueType.BUG, IssueType.EPIC],
    )
    assert [i.title for i in issues] == ["Low"]
