"""``issue ready`` and a start apply the same rules (CHT-2533): one asks
them in SQL, the other of the ticket at hand."""
from itertools import product

import pytest

from app.enums import IssueStatus, ReadyStatuses
from app.oxyde_models.issue import OxydeIssue, OxydeIssueLabel
from app.oxyde_models.label import OxydeLabel
from app.services import ready_rules
from app.services.issue_errors import RequirementMissingError


@pytest.mark.asyncio
@pytest.mark.parametrize("ready_statuses", list(ReadyStatuses))
@pytest.mark.parametrize("never", [None, '["Later"]', '["later"]'])
async def test_a_ticket_is_offered_exactly_when_it_can_be_started(
    db, test_project, test_team, test_user, ready_statuses, never,
):
    test_project.ready_statuses, test_project.never_ready_labels = ready_statuses, never
    await test_project.save(update_fields={"ready_statuses", "never_ready_labels"})
    label = await OxydeLabel.objects.create(team_id=test_team.id, name="Later")
    can_start = set()
    for n, (status, labelled) in enumerate(product((IssueStatus.BACKLOG, IssueStatus.TODO), (False, True))):
        issue = await OxydeIssue.objects.create(
            project_id=test_project.id, identifier=f"RDY-{n}", number=1000 + n, title=f"{status.value} {labelled}",
            creator_id=test_user.id, status=status,
        )
        if labelled:
            await OxydeIssueLabel.objects.create(issue_id=issue.id, label_id=label.id)
        try:
            await ready_rules.refuse_not_ready(
                issue, test_project, test_user.id, await ready_rules.label_ids_of(issue.id),
            )
            can_start.add(issue.title)
        except RequirementMissingError:
            pass

    offered = {i.title for i in await ready_rules.list_ready_issues(project_id=test_project.id)}
    assert offered == can_start
    assert "todo False" in offered
