"""What follows a change to a ticket happens however it is changed
(CHT-2607): each way it can be is followed once, after it is saved."""
from datetime import datetime, timedelta, timezone

import pytest
import pytest_asyncio

from app import websocket
from app.enums import ApprovalMode, IssueStatus, IssueType, RitualTrigger
from app.oxyde_models.issue import OxydeIssue, OxydeIssueRelation
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.ritual import OxydeRitual
from app.schemas.issue import IssueCreate, IssueUpdate
from app.services import issue_responses
from app.services import ticket_changed
from app.services.claim_leases import release_lease_if_expired
from app.services.issue_service import IssueService
from app.services.ritual_service import RitualService
from app.services.waiting_move import ClaimRitualsError

from .test_ritual_reject import agent, owner  # noqa: F401 -- fixtures

pytestmark = pytest.mark.asyncio


@pytest_asyncio.fixture
async def told(monkeypatch):
    """What open pages hear, and which tickets' reviewers are asked again."""
    heard = []

    async def sent(team_id, message):
        if message["entity"] in ("issue", "activity") and not message["type"].startswith("intent"):
            heard.append((message["entity"], message["type"], message["data"].get("id") or message["data"]["issue_id"]))

    async def asked(project_id, *, issue_id=None, ritual=None, of_admins=False):
        heard.append(("reviewers", project_id, issue_id))

    monkeypatch.setattr(websocket.manager, "_send_to_team", sent)
    monkeypatch.setattr(RitualService, "ask_again", staticmethod(asked))
    return heard


def _followed(issue, reviewers=True):
    asked = [("reviewers", issue.project_id, issue.id)] if reviewers else []
    return [*asked, ("issue", "updated", issue.id), ("activity", "created", issue.id)]


@pytest_asyncio.fixture
async def held(test_issue, agent):  # noqa: F811
    """A ticket the agent is on, whose claim has run out."""
    await OxydeIssue.objects.filter(id=test_issue.id).update(
        status=IssueStatus.IN_PROGRESS, assignee_id=agent.id, claimed_at=datetime.now(timezone.utc),
        lease_expires_at=datetime.now(timezone.utc) - timedelta(minutes=1))
    return await OxydeIssue.objects.get(id=test_issue.id)


async def test_an_edit(told, test_issue, test_user):
    await IssueService().update(test_issue, IssueUpdate(title="New"), user_id=test_user.id)
    assert told == _followed(test_issue, reviewers=False)


@pytest.mark.parametrize("change", ["status", "assignee_id"])
async def test_a_start_or_another_holder(told, test_issue, test_user, agent, change):  # noqa: F811
    value = IssueStatus.TODO if change == "status" else agent.id
    await IssueService().update(test_issue, IssueUpdate(**{change: value}), user_id=test_user.id)
    assert told == _followed(test_issue)


async def test_a_start_that_waited(told, test_issue, agent, make_ritual):  # noqa: F811
    ritual = await make_ritual(trigger=RitualTrigger.TICKET_CLAIM)
    with pytest.raises(ClaimRitualsError):
        await IssueService().update(
            test_issue, IssueUpdate(status=IssueStatus.IN_PROGRESS), user_id=agent.id, is_human_request=False)
    assert told == []
    await RitualService().attest_for_issue(ritual, test_issue.id, agent.id, note="Plan.")
    assert (await OxydeIssue.objects.get(id=test_issue.id)).status == IssueStatus.IN_PROGRESS
    assert told == _followed(test_issue)


async def test_a_claim_that_ran_out(told, held):
    assert (await release_lease_if_expired(held)).status == IssueStatus.TODO
    assert told == _followed(held)


async def test_a_claim_whose_review_said_no(told, test_issue, agent, test_user, make_ritual):  # noqa: F811
    ritual = await make_ritual(
        trigger=RitualTrigger.TICKET_CLAIM, approval_mode=ApprovalMode.REVIEW, claim_before_approval=True)
    await RitualService().attest_for_issue(ritual, test_issue.id, agent.id, note="Plan.")
    await IssueService().update(
        test_issue, IssueUpdate(status=IssueStatus.IN_PROGRESS), user_id=agent.id, is_human_request=False)
    told.clear()
    await RitualService().reject_for_issue(ritual, test_issue.id, test_user.id, note="No.")
    assert (await OxydeIssue.objects.get(id=test_issue.id)).status == IssueStatus.TODO
    assert told == _followed(test_issue)


async def test_an_epic_that_follows_its_children(told, test_issue, test_user):
    epic = await OxydeIssue.objects.create(
        project_id=test_issue.project_id, identifier="OTH-900", number=900, title="Epic", issue_type=IssueType.EPIC,
        creator_id=test_user.id)
    await OxydeIssue.objects.filter(id=test_issue.id).update(parent_id=epic.id)
    await IssueService().update(
        await OxydeIssue.objects.get(id=test_issue.id), IssueUpdate(status=IssueStatus.TODO), user_id=test_user.id)
    asked, *shown = _followed(test_issue)
    # The epic's reviewers once, because of the ticket: that it follows changes nothing for them (CHT-2653).
    assert told == [*_followed(epic, reviewers=False), asked, ("reviewers", epic.project_id, epic.id), *shown]


async def test_a_move_to_another_project(told, test_issue, test_project, test_user):
    from app.services.issue_move_service import move_issue

    child = await OxydeIssue.objects.create(
        project_id=test_project.id, identifier="ENG-901", number=901, title="Child", parent_id=test_issue.id,
        creator_id=test_user.id)
    target = await OxydeProject.objects.create(team_id=test_project.team_id, name="Ops", key="OPS")

    async def allowed(issue):
        pass

    await move_issue(test_issue, test_project, target, test_user.id, with_children=True, ask=allowed)
    there = [await OxydeIssue.objects.get(id=i.id) for i in (test_issue, child)]
    assert [i.project_id for i in there] == [target.id] * 2
    assert told == [*_followed(there[0]), *_followed(there[1])]


async def test_a_new_ticket_and_what_it_names(told, test_issue, test_project, test_user):
    new = await IssueService().create(
        IssueCreate(title="New", description=f"After {test_issue.identifier}"), test_project, test_user.id)
    assert told == [("issue", "created", new.id), ("activity", "created", new.id)]
    [link] = await OxydeIssueRelation.objects.filter(issue_id=new.id).all()
    assert link.related_issue_id == test_issue.id


async def test_the_change_stands_when_nothing_after_it_works(test_issue, test_user, monkeypatch, caplog):
    async def fails(*args, **kwargs):
        raise RuntimeError("no")

    monkeypatch.setattr(RitualService, "ask_again", staticmethod(fails))
    monkeypatch.setattr("app.services.issue_relations.create_cross_references", fails)
    monkeypatch.setattr("app.websocket.broadcast_issue_event", fails)
    saved = await IssueService().update(
        test_issue, IssueUpdate(status=IssueStatus.TODO, description="See OTH-1"), user_id=test_user.id)
    assert saved.status == IssueStatus.TODO
    for said in ("who answers the reviews", "cross-references", "broadcast issue="):
        assert said in caplog.text
    caplog.clear()
    monkeypatch.undo()
    monkeypatch.setattr("app.websocket.broadcast_activity_event", fails)
    await ticket_changed.follow(saved, reviewers=False)
    assert "broadcast activity" in caplog.text


@pytest.fixture
def built(monkeypatch):
    """The tickets whose whole response was built, in order."""
    real, ids = issue_responses.issues_to_responses, []

    async def count(issues):
        ids.extend(i.id for i in issues)
        return await real(issues)
    monkeypatch.setattr(issue_responses, "issues_to_responses", count)
    return ids


@pytest.mark.parametrize("body", [None, {"title": "New"}, {"status": "in_progress"}, {"status": "done", "estimate": 1}])
async def test_one_build_does_for_open_pages_and_whoever_asked(
    client, auth_headers, test_project, test_issue, built, monkeypatch, body,
):
    """CHT-2696."""
    heard = []

    async def sent(team_id, message):
        if message["entity"] == "issue":
            heard.append(message["data"])
    monkeypatch.setattr(websocket.manager, "_send_to_team", sent)
    if body is None:
        r = await client.post(f"/api/projects/{test_project.id}/issues", headers=auth_headers, json={"title": "A"})
    else:
        r = await client.patch(f"/api/issues/{test_issue.id}", headers=auth_headers, json=body)
    assert r.status_code in (200, 201), r.text
    answer = r.json()
    assert built == [answer["id"]]
    [told] = heard
    assert told and {k: answer[k] for k in told} == told
    now = (await client.get(f"/api/issues/{answer['id']}", headers=auth_headers)).json()
    assert {k: answer[k] for k in now} == now


async def test_open_pages_cannot_be_told_but_whoever_asked_is(client, auth_headers, test_issue, monkeypatch):
    real, calls = issue_responses.issues_to_responses, []

    async def fails_once(issues):
        calls.append(1)
        if len(calls) == 1:
            raise RuntimeError
        return await real(issues)
    monkeypatch.setattr(issue_responses, "issues_to_responses", fails_once)
    r = await client.patch(f"/api/issues/{test_issue.id}", headers=auth_headers, json={"title": "New"})
    assert (r.status_code, r.json()["title"]) == (200, "New")


async def test_the_one_build_has_what_the_same_request_attested(
    client, auth_headers, test_project, test_issue, built,
):
    """A claim ahead of its review, attested in the request that starts it."""
    await OxydeRitual.objects.create(
        project_id=test_project.id, name="plan", prompt="p", trigger=RitualTrigger.TICKET_CLAIM,
        approval_mode=ApprovalMode.REVIEW, claim_before_approval=True)
    r = await client.patch(
        f"/api/issues/{test_issue.id}", headers={**auth_headers, "X-Chaotic-Interactive": "0"},
        json={"status": "in_progress", "attest": {"plan": "A plan"}})
    assert r.status_code == 200, r.text
    answer = r.json()
    assert (answer["status"], answer["claim_pending_review"], built) == ("in_progress", True, [test_issue.id])
    now = (await client.get(f"/api/issues/{test_issue.id}", headers=auth_headers)).json()
    assert {k: answer[k] for k in now} == now
