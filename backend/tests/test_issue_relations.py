"""What the walk that looks for a blocking cycle does at its edges."""
import pytest

from app.enums import IssueRelationType
from app.oxyde_models.issue import OxydeIssue
from app.schemas.issue import IssueRelationCreate
from app.services import issue_relations


async def _issues(project, user, count):
    return [
        await OxydeIssue.objects.create(
            project_id=project.id, identifier=f"WLK-{n}", number=1000 + n, title=f"Ticket {n}", creator_id=user.id,
        )
        for n in range(count)
    ]


async def _block(blocker, blocked):
    return await issue_relations.create_relation(
        blocker.id, IssueRelationCreate(related_issue_id=blocked.id, relation_type=IssueRelationType.BLOCKS),
    )


@pytest.mark.asyncio
async def test_two_ways_to_the_same_ticket_are_not_a_cycle(db, test_project, test_user):
    first, left, right, last, new = await _issues(test_project, test_user, 5)
    for blocker, blocked in ((first, left), (first, right), (left, last), (right, last)):
        await _block(blocker, blocked)

    await _block(new, first)
    with pytest.raises(issue_relations.RelationCycleError, match="would close a blocking cycle"):
        await _block(last, new)


@pytest.mark.asyncio
async def test_a_graph_too_large_to_walk_is_refused(db, test_project, test_user, monkeypatch):
    chain = await _issues(test_project, test_user, 5)
    for blocker, blocked in zip(chain[1:], chain[2:]):
        await _block(blocker, blocked)

    monkeypatch.setattr(issue_relations, "BLOCKS_GRAPH_LIMIT", 2)
    with pytest.raises(issue_relations.RelationCycleError, match="too large to validate"):
        await _block(chain[0], chain[1])
