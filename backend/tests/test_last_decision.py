"""What was last decided on a ticket, wherever it's shown (CHT-2567)."""
import pytest

from app.enums import ApprovalMode, IssueStatus, RitualTrigger
from app.oxyde_models.issue import OxydeIssue
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.ritual import OxydeRitual, OxydeRitualAttestation
from app.schemas.issue import IssueUpdate
from app.services import decided, issue_responses
from app.services.issue_service import IssueService, TicketRitualsError
from app.services.ritual_service import RitualService
from tests.test_ritual_reject import _approve, _headers, _reject, _try_close, agent, owner  # noqa: F401

pytestmark = pytest.mark.asyncio


@pytest.fixture
def ritual(db, test_project):
    async def make(name="look-it-over", mode=ApprovalMode.REVIEW, trigger=RitualTrigger.TICKET_CLOSE):
        return await OxydeRitual.objects.create(
            project_id=test_project.id, name=name, prompt="Say what changed.", trigger=trigger, approval_mode=mode)
    return make


@pytest.fixture
def seen(client, auth_headers, test_issue, test_team):
    async def seen():
        """As the ticket and as its list say it, which is the same."""
        one = (await client.get(f"/api/issues/{test_issue.id}", headers=auth_headers)).json()["last_decision"]
        many = (await client.get(f"/api/issues?team_id={test_team.id}", headers=auth_headers)).json()
        assert [i["last_decision"] for i in many if i["id"] == test_issue.id] == [one]
        return one
    return seen


@pytest.fixture
def told(monkeypatch):
    """What open pages are told of the ticket."""
    out = []

    async def tell(_team, _type, data, **_):
        out.append(data["last_decision"] and data["last_decision"]["verdict"])
    monkeypatch.setattr(issue_responses.websocket, "broadcast_issue_event", tell)
    return out


async def _attest(ritual, issue, agent, note="Done."):  # noqa: F811
    return await RitualService().attest_for_issue(ritual, issue.id, agent.id, note)


async def _move(issue, status, by):
    await IssueService().update(await OxydeIssue.objects.get(id=issue.id), IssueUpdate(status=status), user_id=by.id, is_human_request=True)


async def test_approved_until_the_status_moves(client, auth_headers, ritual, seen, told, test_issue, test_user, agent):  # noqa: F811
    r = await ritual()
    await _move(test_issue, IssueStatus.IN_REVIEW, test_user)
    assert await seen() is None
    await _attest(r, test_issue, agent)
    assert await seen() is None
    told.clear()
    answer = await client.post(f"/api/rituals/{r.id}/approve-issue/{test_issue.id}", json={"note": "Good."}, headers=auth_headers)
    assert answer.status_code == 200
    said = await seen()
    assert {k: v for k, v in said.items() if k != "at"} == {
        "verdict": "approved", "ritual_id": r.id, "ritual_name": "look-it-over", "by_id": test_user.id, "by_name": test_user.name, "note": "Good."}
    assert said["at"].endswith("Z") or "+00:00" in said["at"]
    assert told[-1] == "approved"
    await _move(test_issue, IssueStatus.TODO, test_user)
    assert await seen() is None


async def test_sent_back_until_asked_again(client, auth_headers, ritual, seen, told, test_issue, test_user, agent):  # noqa: F811
    r, other = await ritual(), await ritual("second")
    await _attest(r, test_issue, agent)
    await _attest(other, test_issue, agent)
    assert (await _reject(client, auth_headers, r, test_issue)).status_code == 200
    assert told[-1] == "sent_back"
    await _approve(client, auth_headers, other, test_issue)
    said = await seen()
    assert (said["verdict"], said["note"], said["ritual_id"]) == ("sent_back", "Tests are missing", r.id), "it still needs work"
    await _move(test_issue, IssueStatus.IN_PROGRESS, test_user)
    assert (await seen())["verdict"] == "sent_back", "whoever took it up is still answering it"
    await _attest(r, test_issue, agent, "With tests now.")
    assert await seen() is None and told[-1] is None


async def test_a_gate(client, auth_headers, ritual, seen, told, test_issue, agent):  # noqa: F811
    r = await ritual(mode=ApprovalMode.GATE)
    with pytest.raises(TicketRitualsError):
        await _try_close(test_issue, agent.id)
    assert (await _reject(client, auth_headers, r, test_issue)).status_code == 200
    assert (await seen())["verdict"] == "sent_back"
    with pytest.raises(TicketRitualsError):
        await _try_close(test_issue, agent.id)
    assert await seen() is None and told[-1] is None, "asked again"


async def test_a_gate_passed_ahead_of_the_move(client, auth_headers, ritual, seen, told, test_issue):
    r = await ritual(mode=ApprovalMode.GATE)
    assert (await client.post(f"/api/rituals/{r.id}/complete-issue/{test_issue.id}", json={"note": "Fine."}, headers=auth_headers)).status_code == 200
    said = await seen()
    assert (said["verdict"], said["note"], told[-1]) == ("approved", "Fine.", "approved")


async def test_nothing_that_nobody_decided_or_that_is_over(client, auth_headers, ritual, seen, test_issue, test_user, agent):  # noqa: F811
    auto, r = await ritual("auto", ApprovalMode.AUTO), await ritual()
    await _attest(auto, test_issue, agent)
    assert await seen() is None
    await _attest(r, test_issue, agent)
    await _approve(client, auth_headers, r, test_issue)
    assert (await seen())["verdict"] == "approved"
    await OxydeRitual.objects.filter(id=r.id).update(is_active=False)
    assert await seen() is None
    await OxydeRitual.objects.filter(id=r.id).update(is_active=True)
    await OxydeIssue.objects.filter(id=test_issue.id).update(status=IssueStatus.DONE)
    assert await seen() is None
    await OxydeIssue.objects.filter(id=test_issue.id).update(status=IssueStatus.CANCELED)
    assert await seen() is None
    await OxydeIssue.objects.filter(id=test_issue.id).update(status=IssueStatus.TODO)
    await OxydeRitualAttestation.objects.filter(ritual_id=r.id).update(approved_by=None)
    assert await seen() is None


async def test_an_automatic_answer_is_nobodys_decision_whatever_the_ritual_becomes(ritual, seen, test_issue, agent):  # noqa: F811
    r = await ritual("auto", ApprovalMode.AUTO)
    await _attest(r, test_issue, agent)
    for mode in (ApprovalMode.REVIEW, ApprovalMode.GATE):
        await OxydeRitual.objects.filter(id=r.id).update(approval_mode=mode)
        assert await seen() is None, mode


async def test_sent_back_goes_when_nobody_could_ask_again(client, auth_headers, ritual, seen, test_issue, test_team, agent):  # noqa: F811
    r = await ritual()
    await _attest(r, test_issue, agent)
    await _reject(client, auth_headers, r, test_issue)
    assert await seen()
    await OxydeRitual.objects.filter(id=r.id).update(trigger=RitualTrigger.EVERY_SPRINT)
    assert await seen() is None, "it's about sprints now"
    await OxydeRitual.objects.filter(id=r.id).update(trigger=RitualTrigger.TICKET_CLAIM)
    assert await seen()
    elsewhere = await OxydeProject.objects.create(team_id=test_team.id, name="Elsewhere", key="OTH")
    await OxydeIssue.objects.filter(id=test_issue.id).update(project_id=elsewhere.id)
    assert await seen() is None, "another project's ritual"


async def test_finished_settles_it_even_if_reopened(client, auth_headers, ritual, seen, test_issue, test_user, test_project, agent):  # noqa: F811
    await OxydeProject.objects.filter(id=test_project.id).update(human_rituals_required=False)
    r = await ritual()
    await _attest(r, test_issue, agent)
    await _reject(client, auth_headers, r, test_issue)
    await _move(test_issue, IssueStatus.DONE, test_user)
    await _move(test_issue, IssueStatus.TODO, test_user)
    assert await seen() is None


async def test_the_newest_of_two_on_any_number_of_tickets(client, auth_headers, ritual, seen, test_issue, test_project, test_user, agent, monkeypatch):  # noqa: F811
    monkeypatch.setattr(decided, "_CHUNK", 1)
    first, second = await ritual("a-first"), await ritual("b-second")
    other = await OxydeIssue.objects.create(project_id=test_project.id, identifier="X-900", number=900, title="Another", creator_id=test_user.id)
    for r in (second, first):  # the ids say nothing about the order
        await _attest(r, test_issue, agent)
        await _approve(client, auth_headers, r, test_issue)
    assert (await seen())["ritual_name"] == "a-first"
    await _attest(second, other, agent)
    await _approve(client, auth_headers, second, other)
    assert {i: d.ritual_name for i, d in (await decided.last_decisions([other.id, test_issue.id])).items()} == {
        test_issue.id: "a-first", other.id: "b-second"}


async def test_a_claim_sent_back(client, auth_headers, ritual, seen, test_issue, test_user, test_project, agent):  # noqa: F811
    """Until the work starts anyway: nobody is asked about a claim twice."""
    await OxydeProject.objects.filter(id=test_project.id).update(human_rituals_required=False)
    r = await ritual(trigger=RitualTrigger.TICKET_CLAIM)
    await _attest(r, test_issue, agent)
    await _reject(client, auth_headers, r, test_issue)
    assert (await seen())["verdict"] == "sent_back"
    await _move(test_issue, IssueStatus.IN_PROGRESS, test_user)
    assert await seen() is None


async def test_a_claim_that_was_undone(client, auth_headers, ritual, seen, test_issue, agent):  # noqa: F811
    r = await ritual(trigger=RitualTrigger.TICKET_CLAIM)
    await OxydeRitual.objects.filter(id=r.id).update(claim_before_approval=True)
    await _attest(r, test_issue, agent)
    await IssueService().update(
        await OxydeIssue.objects.get(id=test_issue.id), IssueUpdate(status=IssueStatus.IN_PROGRESS), user_id=agent.id, is_human_request=False)
    assert (await OxydeIssue.objects.get(id=test_issue.id)).claimed_at
    await _reject(client, auth_headers, r, test_issue)
    now = await OxydeIssue.objects.get(id=test_issue.id)
    assert (now.status, now.claimed_at, (await seen())["verdict"]) == (IssueStatus.TODO, None, "sent_back")


@pytest.mark.parametrize("how", ["delete", "rename"])
async def test_open_pages_hear_that_a_ritual_changed(client, auth_headers, ritual, told, test_issue, agent, how):  # noqa: F811
    r = await ritual()
    await _attest(r, test_issue, agent)
    await _reject(client, auth_headers, r, test_issue)
    told.clear()
    if how == "delete":
        assert (await client.delete(f"/api/rituals/{r.id}", headers=auth_headers)).status_code == 204
    else:
        assert (await client.patch(f"/api/rituals/{r.id}", json={"name": "other"}, headers=auth_headers)).status_code == 200
    assert told == [None if how == "delete" else "sent_back"]
