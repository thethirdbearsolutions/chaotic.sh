"""What the walk that looks for a blocking cycle does at its edges."""
import pytest

from app.enums import IssueRelationType
from app.oxyde_models.issue import OxydeIssue, OxydeIssueRelation
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.team import OxydeTeam
from app.schemas.issue import IssueRelationCreate, IssueRelationResponse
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


@pytest.mark.asyncio
@pytest.mark.parametrize("kind", list(IssueRelationType))
async def test_across_teams_and_to_itself_are_refused_and_save_nothing(db, test_project, test_user, kind):
    """The service says so, whoever calls it (CHT-2609)."""
    [ours] = await _issues(test_project, test_user, 1)
    team = await OxydeTeam.objects.create(name="Other", key="OTH")
    project = await OxydeProject.objects.create(team_id=team.id, name="Other", key="OTH")
    theirs = await OxydeIssue.objects.create(
        project_id=project.id, identifier="OTH-1", number=1, title="Theirs", creator_id=test_user.id)

    for other, refused in (
        (theirs, issue_relations.RelationAcrossTeamsError), (ours, issue_relations.RelationToItselfError),
    ):
        with pytest.raises(refused):
            await issue_relations.create_relation(ours.id, IssueRelationCreate(related_issue_id=other.id, relation_type=kind))
    assert not await OxydeIssueRelation.objects.all()


@pytest.mark.asyncio
@pytest.mark.parametrize("kind", list(IssueRelationType))
async def test_a_new_link_looks_as_it_does_in_the_list(db, test_project, test_user, kind):
    one, two = await _issues(test_project, test_user, 2)
    made = await issue_relations.create_relation(
        one.id, IssueRelationCreate(related_issue_id=two.id, relation_type=kind))
    for ours, other in ((one, two), (two, one)):
        listed = IssueRelationResponse.model_validate((await issue_relations.list_relations(ours.id))[0])
        assert IssueRelationResponse.model_validate(issue_relations.seen_from(ours.id, made, other)) == listed
        assert (listed.issue_id, listed.related_issue_id) == (ours.id, other.id)
        assert listed.direction == ("outgoing" if ours is one else "incoming")
        blocked = kind == IssueRelationType.BLOCKS and ours is two
        assert listed.relation_type == ("blocked_by" if blocked else kind.value)
