"""What the walk that looks for a cycle does at its edges."""
import pytest

from app.enums import IssueRelationType, IssueStatus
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

    monkeypatch.setattr(issue_relations, "GRAPH_LIMIT", 2)
    with pytest.raises(issue_relations.RelationCycleError, match="Too many tickets are linked by 'blocks'"):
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


async def _duplicate(duplicate, original):
    return await issue_relations.create_relation(
        duplicate.id, IssueRelationCreate(related_issue_id=original.id, relation_type=IssueRelationType.DUPLICATES),
    )


async def _links():
    rows = await OxydeIssueRelation.objects.all()
    return {(r.issue_id, r.related_issue_id, IssueRelationType(r.relation_type)) for r in rows}


@pytest.mark.asyncio
async def test_two_tickets_are_not_duplicates_of_each_other(client, auth_headers, db, test_project, test_user):
    """CHT-2718. In words an older client shows as they are."""
    first, second = await _issues(test_project, test_user, 2)
    await _duplicate(first, second)
    before = await _links()

    r = await client.post(
        f"/api/issues/{second.id}/relations", headers=auth_headers,
        json={"related_issue_id": first.id, "relation_type": "duplicates"},
    )
    assert (r.status_code, r.json()["detail"]) == (
        400, "WLK-0 is already a duplicate of WLK-1, so WLK-1 can't be a duplicate of WLK-0. "
             "Keep WLK-1 open until the work is done. If it's the other way round, remove that link first.")
    assert await _links() == before
    await _duplicate(first, second)  # the same again is still nothing new


@pytest.mark.asyncio
async def test_a_circle_of_duplicates_is_refused_without_naming_the_ones_between(db, test_project, test_user):
    first, between, last = await _issues(test_project, test_user, 3)
    await _duplicate(first, between)
    await _duplicate(between, last)

    with pytest.raises(issue_relations.RelationCycleError) as refused:
        await _duplicate(last, first)
    assert str(refused.value) == (
        "WLK-0 is already a duplicate of WLK-2 through one or more other tickets, so WLK-2 can't be a duplicate of WLK-0. "
        "Keep WLK-2 open until the work is done. If that's wrong, remove one of the links between them first.")


@pytest.mark.asyncio
@pytest.mark.parametrize("status", [IssueStatus.DONE, IssueStatus.CANCELED])
async def test_a_closed_ticket_is_not_the_one_to_keep(db, test_project, test_user, status):
    first, second = await _issues(test_project, test_user, 2)
    await _duplicate(first, second)
    await OxydeIssue.objects.filter(id=second.id).update(status=status)

    with pytest.raises(issue_relations.RelationCycleError) as refused:
        await _duplicate(second, first)
    assert str(refused.value) == (
        "WLK-0 is already a duplicate of WLK-1, so WLK-1 can't be a duplicate of WLK-0. If it's the other way round, remove that link first.")


@pytest.mark.asyncio
async def test_a_ticket_that_is_itself_a_duplicate_is_not_the_one_to_keep(db, test_project, test_user):
    first, second, original = await _issues(test_project, test_user, 3)
    await _duplicate(first, second)
    await _duplicate(second, original)

    with pytest.raises(issue_relations.RelationCycleError) as refused:
        await _duplicate(second, first)
    assert "Keep" not in str(refused.value)


@pytest.mark.asyncio
async def test_a_plain_link_is_not_turned_into_a_circle_of_duplicates(db, test_project, test_user):
    first, second = await _issues(test_project, test_user, 2)
    for source, target, kind in (
        (second, first, IssueRelationType.RELATES_TO), (first, second, IssueRelationType.DUPLICATES),
    ):  # side by side, as only rows from before CHT-2015 are
        await OxydeIssueRelation.objects.create(issue_id=source.id, related_issue_id=target.id, relation_type=kind)
    before = await _links()

    with pytest.raises(issue_relations.RelationCycleError):
        await _duplicate(second, first)
    assert await _links() == before


@pytest.mark.asyncio
async def test_blocking_and_duplicating_are_separate_circles(db, test_project, test_user):
    """One ticket can be a duplicate of what waits for it, and several of one."""
    first, second, third = await _issues(test_project, test_user, 3)
    await _block(first, second)
    await _duplicate(second, first)
    await _duplicate(third, first)
    assert len(await _links()) == 3
