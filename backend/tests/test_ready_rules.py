"""``issue ready`` and a start apply the same rules (CHT-2533): one asks
them in SQL, the other of the ticket at hand."""
from itertools import product

import pytest

from app.enums import ActivityType, IssueStatus, ReadyStatuses
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity, OxydeIssueLabel
from app.oxyde_models.label import OxydeLabel
from app.services import ready_rules
from app.services.issue_errors import RequirementMissingError


@pytest.mark.asyncio
@pytest.mark.parametrize("ready_statuses", list(ReadyStatuses))
@pytest.mark.parametrize("never", [None, '["Later"]', '["later"]'])
async def test_unclaimed_work_is_offered_exactly_when_the_rules_let_it_start(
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

    for scope in ({"project_id": test_project.id}, {"team_id": test_team.id}):
        offered = {i.title for i in await ready_rules.list_ready_issues(**scope, viewer_id=test_user.id)}
        assert offered == can_start
    assert "todo False" in offered


@pytest.mark.asyncio
@pytest.mark.parametrize("lapsed", [True, False])
async def test_a_holder_is_offered_a_held_back_ticket_only_to_resume_it(
    db, test_project, test_team, test_user, lapsed,
):
    """A label stops new work, not work whose claim just ran out."""
    test_project.never_ready_labels = '["Later"]'
    await test_project.save(update_fields={"never_ready_labels"})
    label = await OxydeLabel.objects.create(team_id=test_team.id, name="Later")
    issue = await OxydeIssue.objects.create(
        project_id=test_project.id, identifier="RDY-1", number=1001, title="Held", creator_id=test_user.id,
        status=IssueStatus.TODO, assignee_id=test_user.id,
    )
    await OxydeIssueLabel.objects.create(issue_id=issue.id, label_id=label.id)
    await OxydeIssueActivity.objects.create(
        issue_id=issue.id, user_id=test_user.id,
        activity_type=ActivityType.LEASE_EXPIRED if lapsed else ActivityType.ASSIGNED,
    )

    mine = await ready_rules.list_ready_issues(
        project_id=test_project.id, assignee_id=test_user.id, viewer_id=test_user.id)
    assert bool(mine) is lapsed
    if lapsed:
        await ready_rules.refuse_not_ready(issue, test_project, test_user.id, [label.id])
    else:
        with pytest.raises(RequirementMissingError):
            await ready_rules.refuse_not_ready(issue, test_project, test_user.id, [label.id])
