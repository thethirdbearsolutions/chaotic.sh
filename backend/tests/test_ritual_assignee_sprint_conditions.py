"""Ritual conditions on a ticket's assignee and sprint (CHT-486).

`assignee` and `sprint` take `isnull` (true/false), `eq` (an id) and `in`
(a list of ids). They are read on the ticket as it is before the change,
like every condition, so a claim ritual sees who held the ticket before.
An id that names nobody in the project is refused when the ritual is
saved, instead of leaving it matching nothing.
"""
import json

import pytest
from pydantic import ValidationError

from app.enums import ApprovalMode, IssueStatus, RitualTrigger
from app.oxyde_models.issue import OxydeIssue
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.ritual import OxydeRitual
from app.oxyde_models.sprint import OxydeSprint
from app.oxyde_models.team import OxydeTeam
from app.oxyde_models.user import OxydeUser
from app.schemas.issue import IssueUpdate
from app.schemas.ritual import RitualCreate, RitualUpdate
from app.services.issue_service import ClaimRitualsError, IssueService
from app.services.ritual_service import RitualService, describe_conditions

def _ritual(conditions: dict) -> OxydeRitual:
    return OxydeRitual(
        project_id="p", name="r", prompt="p", trigger=RitualTrigger.TICKET_CLOSE,
        conditions=json.dumps(conditions),
    )


def _issue(**fields) -> OxydeIssue:
    return OxydeIssue(project_id="p", identifier="PROJ-1", number=1, title="t", creator_id="u", **fields)


@pytest.mark.parametrize("conditions, fields, applies", [
    ({"assignee__isnull": True}, {}, True),
    ({"assignee__isnull": True}, {"assignee_id": "ada"}, False),
    ({"assignee__isnull": False}, {"assignee_id": "ada"}, True),
    ({"assignee__eq": "ada"}, {"assignee_id": "ada"}, True),
    ({"assignee__eq": "ada"}, {"assignee_id": "bob"}, False),
    ({"assignee__eq": "ada"}, {}, False),
    ({"assignee__in": ["ada", "bob"]}, {"assignee_id": "bob"}, True),
    ({"assignee__in": ["ada", "bob"]}, {}, False),
    ({"sprint__isnull": True}, {}, True),
    ({"sprint__isnull": True}, {"sprint_id": "s1"}, False),
    ({"sprint__eq": "s1"}, {"sprint_id": "s1"}, True),
    ({"sprint__in": ["s1", "s2"]}, {"sprint_id": "s3"}, False),
    ({"sprint__isnull": False, "assignee__isnull": True}, {"sprint_id": "s1"}, True),
])
def test_conditions_on_assignee_and_sprint(conditions, fields, applies):
    assert RitualService()._evaluate_conditions(_ritual(conditions), _issue(**fields)) is applies


@pytest.mark.parametrize("conditions", [
    {"assignee__isnull": True}, {"assignee__eq": "ada"}, {"assignee__in": ["ada", "bob"]},
    {"sprint__isnull": False}, {"sprint__eq": "s1"}, {"sprint__in": ["s1"]},
])
def test_the_schema_takes_them(conditions):
    assert RitualCreate(name="r", prompt="p", conditions=conditions).conditions == conditions
    assert RitualUpdate(conditions=conditions).conditions == conditions


@pytest.mark.parametrize("conditions, says", [
    ({"assignee__gte": "ada"}, "works on estimate only"),
    ({"sprint__contains": "s1"}, "contains works on labels"),
    ({"assignee__eq": ""}, "non-blank"),
    ({"assignee__eq": 3}, "non-blank"),
    ({"sprint__in": []}, "non-empty list"),
    ({"sprint__isnull": "yes"}, "true or false"),
])
def test_the_schema_refuses_what_cannot_be_compared(conditions, says):
    with pytest.raises(ValidationError, match=says):
        RitualCreate(name="r", prompt="p", conditions=conditions)


def test_they_read_in_words():
    assert describe_conditions({"assignee__isnull": True}) == "assignee is empty"
    assert describe_conditions({"sprint__eq": "s1"}) == "sprint is s1"


async def _rituals_url(project):
    return f"/api/projects/{project.id}/rituals"


@pytest.mark.asyncio
async def test_an_id_from_the_project_is_kept(client, auth_headers, test_project, test_sprint, test_user):
    body = {"name": "r", "prompt": "p", "trigger": "ticket_close",
            "conditions": {"sprint__eq": test_sprint.id, "assignee__in": [test_user.id]}}
    response = await client.post(await _rituals_url(test_project), headers=auth_headers, json=body)
    assert response.status_code in (200, 201), response.text
    assert response.json()["conditions"] == body["conditions"]


@pytest.mark.asyncio
async def test_an_id_that_names_nobody_here_is_refused(client, auth_headers, test_project, test_user, db):
    other_team = await OxydeTeam.objects.create(name="Other", key="OTH")
    other = await OxydeProject.objects.create(team_id=other_team.id, name="Other", key="OTH", color="#000000")
    elsewhere = await OxydeSprint.objects.create(project_id=other.id, name="Theirs")
    stranger = await OxydeUser.objects.create(email="bob@example.com", hashed_password="x", name="Bob")
    url = await _rituals_url(test_project)
    for conditions in (
        {"sprint__eq": elsewhere.id}, {"sprint__in": ["no-such-sprint"]},
        {"assignee__eq": stranger.id}, {"assignee__in": [test_user.id, "no-such-user"]},
    ):
        body = {"name": "r", "prompt": "p", "trigger": "ticket_close", "conditions": conditions}
        response = await client.post(url, headers=auth_headers, json=body)
        assert response.status_code == 400, (conditions, response.text)
        assert "give its id" in response.json()["detail"]
    # A stranger and a missing account read the same.
    texts = set()
    for who in (stranger.id, "no-such-user"):
        body = {"name": "r", "prompt": "p", "trigger": "ticket_close", "conditions": {"assignee__eq": who}}
        texts.add((await client.post(url, headers=auth_headers, json=body)).json()["detail"].replace(who, "X"))
    assert len(texts) == 1


@pytest.mark.asyncio
async def test_an_id_already_held_does_not_block_an_edit(db, test_project, test_user):
    """An agent retired since the ritual was written is kept as it is."""
    gone = await OxydeUser.objects.create(email="old@example.com", hashed_password="x", name="Old", is_active=False)
    ritual = await OxydeRitual.objects.create(
        project_id=test_project.id, name="r", prompt="p", trigger=RitualTrigger.TICKET_CLOSE,
        conditions=json.dumps({"assignee__eq": gone.id}),
    )
    service = RitualService()
    updated = await service.update(ritual, RitualUpdate(conditions={"assignee__eq": gone.id, "estimate__gte": 2}))
    assert json.loads(updated.conditions) == {"assignee__eq": gone.id, "estimate__gte": 2}
    with pytest.raises(ValueError, match="give its id"):
        await service.update(updated, RitualUpdate(conditions={"assignee__eq": "no-such-user"}))


@pytest.mark.asyncio
async def test_a_claim_ritual_for_unassigned_tickets_gates_only_those(
    db, test_project, test_user, user2_in_team, make_ritual,
):
    """What the ticket asked for: a claim ritual on `assignee__isnull`
    gates picking up a ticket nobody holds, not one handed to you."""
    await make_ritual(
        name="pick-up", trigger=RitualTrigger.TICKET_CLAIM, approval_mode=ApprovalMode.AUTO,
        conditions=json.dumps({"assignee__isnull": True}),
    )
    loose = await OxydeIssue.objects.create(
        project_id=test_project.id, identifier="PROJ-10", number=10, title="loose", creator_id=test_user.id,
    )
    handed = await OxydeIssue.objects.create(
        project_id=test_project.id, identifier="PROJ-11", number=11, title="handed",
        creator_id=test_user.id, assignee_id=user2_in_team.id,
    )
    service = IssueService()
    with pytest.raises(ClaimRitualsError):
        await service.update(
            loose, IssueUpdate(status=IssueStatus.IN_PROGRESS, assignee_id=user2_in_team.id),
            user_id=user2_in_team.id, is_human_request=False,
        )
    claimed = await service.update(
        handed, IssueUpdate(status=IssueStatus.IN_PROGRESS),
        user_id=user2_in_team.id, is_human_request=False,
    )
    assert claimed.status == IssueStatus.IN_PROGRESS


@pytest.mark.asyncio
async def test_a_ticket_created_started_is_read_in_its_sprint_and_unassigned(
    db, test_project, test_sprint, test_user, make_ritual,
):
    """PR #983 review: a create straight into in_progress is a claim of a
    ticket nobody held before, in the sprint it is created in."""
    from app.schemas.issue import IssueCreate
    await make_ritual(
        name="in-sprint", trigger=RitualTrigger.TICKET_CLAIM,
        conditions=json.dumps({"sprint__eq": test_sprint.id}),
    )
    service = IssueService()
    with pytest.raises(ClaimRitualsError):
        await service.create(
            IssueCreate(title="a", project_id=test_project.id, status=IssueStatus.IN_PROGRESS,
                        sprint_id=test_sprint.id),
            test_project, test_user.id, is_human_request=False,
        )
    outside = await service.create(
        IssueCreate(title="b", project_id=test_project.id, status=IssueStatus.IN_PROGRESS),
        test_project, test_user.id, is_human_request=False,
    )
    assert outside.status == IssueStatus.IN_PROGRESS
    await make_ritual(
        name="loose", trigger=RitualTrigger.TICKET_CLAIM,
        conditions=json.dumps({"assignee__isnull": True}),
    )
    with pytest.raises(ClaimRitualsError):
        await service.create(
            IssueCreate(title="c", project_id=test_project.id, status=IssueStatus.IN_PROGRESS,
                        assignee_id=test_user.id),
            test_project, test_user.id, is_human_request=False,
        )


@pytest.mark.asyncio
async def test_assigning_first_then_claiming_no_longer_matches(
    db, test_project, test_user, user2_in_team, make_ritual,
):
    """Documented, not a lock (PR #983 review): the condition is read on
    the ticket before the claim, so a ticket assigned first is out of it."""
    await make_ritual(
        name="loose", trigger=RitualTrigger.TICKET_CLAIM,
        conditions=json.dumps({"assignee__isnull": True}),
    )
    issue = await OxydeIssue.objects.create(
        project_id=test_project.id, identifier="PROJ-12", number=12, title="t", creator_id=test_user.id,
    )
    service = IssueService()
    assigned = await service.update(
        issue, IssueUpdate(assignee_id=user2_in_team.id), user_id=user2_in_team.id, is_human_request=False,
    )
    claimed = await service.update(
        assigned, IssueUpdate(status=IssueStatus.IN_PROGRESS), user_id=user2_in_team.id, is_human_request=False,
    )
    assert claimed.status == IssueStatus.IN_PROGRESS


@pytest.mark.asyncio
async def test_patch_with_a_bad_id_is_a_400(client, auth_headers, test_project, db):
    ritual = await OxydeRitual.objects.create(
        project_id=test_project.id, name="r", prompt="p", trigger=RitualTrigger.TICKET_CLOSE,
    )
    response = await client.patch(
        f"/api/rituals/{ritual.id}", headers=auth_headers, json={"conditions": {"sprint__eq": "nope"}},
    )
    assert response.status_code == 400
    assert "chaotic sprint list --json" in response.json()["detail"]


@pytest.mark.asyncio
async def test_who_cannot_be_assigned_here_is_refused(db, test_project, test_team):
    """A deactivated member, and another project's project-scoped agent
    in the same team."""
    from app.oxyde_models.team import OxydeTeamMember
    from app.enums import TeamRole
    retired = await OxydeUser.objects.create(email="r@example.com", hashed_password="x", name="R", is_active=False)
    await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=retired.id, role=TeamRole.MEMBER)
    sibling = await OxydeProject.objects.create(team_id=test_team.id, name="Ops", key="OPS", color="#000000")
    scoped = await OxydeUser.objects.create(
        email="a@example.com", hashed_password="x", name="Scoped", is_agent=True,
        agent_team_id=test_team.id, agent_project_id=sibling.id,
    )
    for who in (retired.id, scoped.id):
        with pytest.raises(ValueError, match="team roster"):
            await RitualService().create(
                RitualCreate(name=f"r-{who[:4]}", prompt="p", trigger="ticket_close",
                             conditions={"assignee__eq": who}),
                test_project.id,
            )


@pytest.mark.asyncio
async def test_held_ids_are_per_field_and_odd_stored_values_do_not_500(db, test_project, test_sprint):
    ritual = await OxydeRitual.objects.create(
        project_id=test_project.id, name="r", prompt="p", trigger=RitualTrigger.TICKET_CLOSE,
        conditions=json.dumps({"sprint__eq": test_sprint.id, "assignee__in": [["odd"], {"x": 1}]}),
    )
    service = RitualService()
    with pytest.raises(ValueError, match="team roster"):
        await service.update(ritual, RitualUpdate(conditions={"assignee__eq": test_sprint.id}))
    # A held sprint deleted since still saves.
    await OxydeSprint.objects.filter(id=test_sprint.id).delete()
    kept = await service.update(ritual, RitualUpdate(conditions={"sprint__eq": test_sprint.id}))
    assert json.loads(kept.conditions) == {"sprint__eq": test_sprint.id}
