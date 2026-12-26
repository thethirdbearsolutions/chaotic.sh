"""Claiming a sprint ritual, so the team can see who has it (CHT-2631)."""
import asyncio
from datetime import datetime, timedelta, timezone

import pytest

from app.db import transactions
from app.enums import ApprovalMode, InboxEntryKind, RitualArtifact, RitualTrigger, SelectionMode, SprintStatus, TeamRole
from app.oxyde_models.document import OxydeDocumentComment
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.ritual import OxydeRitual, OxydeRitualAttestation, OxydeRitualClaim, OxydeRitualGroup
from app.oxyde_models.sprint import OxydeSprint
from app.oxyde_models.user import OxydeUser
from app.schemas.agent import AgentCreate
from app.services import room_service, sprint_rotation
from app.services.agent_service import AgentService
from app.services.team_service import TeamService

pytestmark = pytest.mark.asyncio


@pytest.fixture
async def crew(test_user, test_team):
    made = {}
    for name in ("Tern", "Wren"):
        agent, key, _ = await AgentService().create(AgentCreate(name=name), test_user, test_team.id)
        made[name] = (agent, {"Authorization": f"Bearer {key}"})
    return made


@pytest.fixture
def call(client, auth_headers):
    async def _call(method, path, body=None, headers=auth_headers, status=200):
        r = await client.request(method, f"/api{path}", json=body, headers=headers)
        assert r.status_code == status, r.text
        return r.json() if r.content else None
    return _call


@pytest.fixture
async def rituals(test_project):
    """Three sprint rituals: one of each mode."""
    return {
        mode.value: await OxydeRitual.objects.create(
            project_id=test_project.id, name=mode.value, prompt="Why?", trigger=RitualTrigger.EVERY_SPRINT,
            approval_mode=mode, note_required=False,
        ) for mode in ApprovalMode
    }


@pytest.fixture
async def limbo(call, rituals, test_project):
    """The project's sprint in limbo, with a room."""
    await OxydeProject.objects.filter(id=test_project.id).update(limbo_room=True)
    sprint = await OxydeSprint.objects.create(project_id=test_project.id, name="Sprint 1", status=SprintStatus.ACTIVE)
    assert (await call("POST", f"/sprints/{sprint.id}/close"))["limbo"]
    return sprint


@pytest.fixture
def claims(call, test_project):
    async def _claims():
        status = await call("GET", f"/rituals/limbo?project_id={test_project.id}")
        return {r["name"]: r["claim"] and r["claim"]["user"]["name"] for r in status["pending_rituals"]}
    return _claims


async def _lapse():
    await OxydeRitualClaim.objects.filter(expires_at__isnull=False).update(
        expires_at=datetime.now(timezone.utc) - timedelta(seconds=1))


async def _said(sprint):
    room = await room_service.of_limbo(sprint.id)
    said = await OxydeDocumentComment.objects.filter(document_id=room).order_by("created_at").all()
    return [(c.author_id, c.content) for c in said]


async def test_the_team_sees_who_has_it(call, claims, crew, limbo, rituals, test_project, test_issue):
    tern, headers = crew["Tern"]
    assert await claims() == {"auto": None, "review": None, "gate": None}
    got = await call("POST", f"/rituals/{rituals['auto'].id}/claim", {}, headers)
    assert got["user"]["name"] == "Tern" and got["room_id"] == await room_service.of_limbo(limbo.id)
    left = datetime.fromisoformat(got["expires_at"]) - datetime.now(timezone.utc)
    assert timedelta(minutes=29) < left <= timedelta(minutes=30)
    assert await claims() == {"auto": "Tern", "review": None, "gate": None}
    assert await _said(limbo) == [(tern.id, "I've got **auto**.")]

    refused = await call("PATCH", f"/issues/{test_issue.id}", {"status": "in_progress"}, status=409)
    rows = {r["name"]: r["claim"] for r in refused["detail"]["pending_rituals"]}
    assert rows["auto"]["user"]["name"] == "Tern" and rows["review"] is None


async def test_limbo_says_who_may_answer(call, limbo, rituals, test_project, test_issue):
    """CHT-2630: in the refusal, the status and the room."""
    refused = (await call("PATCH", f"/issues/{test_issue.id}", {"status": "in_progress"}, status=409))["detail"]
    assert "auto: anyone on the team can answer" in refused["message"]
    assert "gate: only a person can answer" in refused["message"]
    await call("POST", f"/rituals/{rituals['auto'].id}/claim", {})
    held = (await call("PATCH", f"/issues/{test_issue.id}", {"status": "in_progress"}, status=409))["detail"]
    assert "auto: Test User is answering it" in held["message"]
    status = await call("GET", f"/rituals/limbo?project_id={test_project.id}")
    for rows in (refused["pending_rituals"], status["pending_rituals"]):
        who = {r["approval_mode"]: r["who_may_answer"] for r in rows}
        assert "a person approves" in who["review"] and "only a person" in who["gate"]


@pytest.mark.parametrize("who", ["Wren", "a person"])
async def test_nobody_else_can_answer_or_take_it(call, claims, crew, limbo, rituals, who):
    path = f"/rituals/{rituals['auto'].id}"
    await call("POST", f"{path}/claim", {}, crew["Tern"][1])
    other = {"headers": crew["Wren"][1]} if who == "Wren" else {}
    for action in ("attest", "claim"):
        detail = (await call("POST", f"{path}/{action}", {}, status=409, **other))["detail"]
        assert detail["error_code"] == "ritual_held" and detail["claim"]["user"]["name"] == "Tern"
        assert "Tern is answering 'auto'" in detail["message"]
    assert not await OxydeRitualAttestation.objects.all()

    await call("POST", f"{path}/attest", {}, crew["Tern"][1])
    assert not await OxydeRitualClaim.objects.all()
    # Answered: another's answer gets the one there is, as before.
    assert (await call("POST", f"{path}/attest", {}, **other))["attester"]["name"] == "Tern"


async def test_unclaimed_needs_no_claim(call, crew, limbo, rituals):
    assert (await call("POST", f"/rituals/{rituals['auto'].id}/attest", {}, crew["Wren"][1]))["approved_at"]


async def test_it_opens_up_when_the_holder_vanishes(call, claims, crew, limbo, rituals):
    path = f"/rituals/{rituals['auto'].id}"
    await call("POST", f"{path}/claim", {}, crew["Tern"][1])
    await _lapse()
    assert (await claims())["auto"] is None
    await call("POST", f"{path}/claim", {}, crew["Wren"][1])
    assert (await claims())["auto"] == "Wren"
    # Tern comes back and does not get it, nor can it be handed on or let go.
    await call("POST", f"{path}/claim", {"to": crew["Tern"][0].id}, crew["Tern"][1], status=409)
    assert await call("DELETE", f"{path}/claim", None, crew["Tern"][1]) == {"released": False}
    assert (await claims())["auto"] == "Wren"
    await _lapse()
    await call("POST", f"{path}/attest", {}, crew["Tern"][1])


async def test_renewing_says_nothing(call, crew, limbo, rituals):
    path = f"/rituals/{rituals['auto'].id}/claim"
    await call("POST", path, {}, crew["Tern"][1])
    await OxydeRitualClaim.objects.filter(ritual_id=rituals["auto"].id).update(
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=1))
    again = await call("POST", path, {}, crew["Tern"][1])
    assert datetime.fromisoformat(again["expires_at"]) > datetime.now(timezone.utc) + timedelta(minutes=29)
    assert again["room_id"] is None and len(await _said(limbo)) == 1


async def test_handing_it_on_and_letting_go(call, claims, crew, limbo, rituals, test_team):
    path = f"/rituals/{rituals['auto'].id}/claim"
    (tern, terns), (wren, wrens) = crew["Tern"], crew["Wren"]
    nobody = (await call("POST", path, {"to": wren.id}, terns, status=409))["detail"]
    assert (nobody["error_code"], nobody["claim"]) == ("ritual_not_held", None)
    await call("POST", path, {}, terns)
    assert (await call("POST", path, {"to": wren.id}, terns))["user"]["name"] == "Wren"
    assert (await claims())["auto"] == "Wren"
    [line] = await call("GET", f"/inbox?team_id={test_team.id}", headers=wrens)
    assert line["kind"] == "mention" and line["document_id"] == await room_service.of_limbo(limbo.id)

    assert await call("DELETE", path, None, wrens) == {"released": True}
    assert (await claims())["auto"] is None
    assert await _said(limbo) == [
        (tern.id, "I've got **auto**."), (tern.id, "**auto** is yours now, @wren."),
        (wren.id, "I've let go of **auto**: anyone can take it."),
    ]


async def test_an_admin_can_let_go_of_somebody_elses(call, claims, crew, limbo, rituals, test_user):
    path = f"/rituals/{rituals['auto'].id}/claim"
    (tern, terns), (_, wrens) = crew["Tern"], crew["Wren"]
    await call("POST", path, {}, terns)
    await call("DELETE", f"{path}?holder_id={tern.id}", None, wrens, status=403)
    # Their own, which they do not hold: Tern's stands.
    assert await call("DELETE", path) == {"released": False}
    assert (await claims())["auto"] == "Tern"
    assert await call("DELETE", f"{path}?holder_id={tern.id}") == {"released": True}
    assert (await claims())["auto"] is None
    assert (await _said(limbo))[-1] == (test_user.id, "I've let go of **auto**, which Tern had: anyone can take it.")


async def test_only_somebody_on_the_team_can_be_handed_it(call, crew, limbo, rituals, test_user2):
    path = f"/rituals/{rituals['auto'].id}/claim"
    await call("POST", path, {}, crew["Tern"][1])
    said = {
        (await call("POST", path, {"to": to}, crew["Tern"][1], status=400))["detail"] for to in (test_user2.id, "nobody")
    }
    assert len(said) == 1


async def test_a_gate_is_for_a_person_who_is_an_admin(call, claims, crew, limbo, rituals):
    path = f"/rituals/{rituals['gate'].id}"
    await call("POST", f"{path}/claim", {}, crew["Tern"][1], status=400)
    await call("POST", f"{path}/claim", {})
    await call("POST", f"{path}/claim", {"to": crew["Tern"][0].id}, status=400)
    assert (await claims())["gate"] == "Test User"
    await call("POST", f"{path}/complete", {})
    assert "gate" not in await claims() and not await OxydeRitualClaim.objects.all()


async def test_an_answered_review_is_held_by_nobody(call, claims, crew, limbo, rituals):
    path = f"/rituals/{rituals['review'].id}"
    await call("POST", f"{path}/claim", {}, crew["Tern"][1])
    await call("POST", f"{path}/attest", {}, crew["Tern"][1])
    assert (await claims())["review"] is None
    assert "waits for approval" in (await call("POST", f"{path}/claim", {}, crew["Wren"][1], status=400))["detail"]
    assert (await call("POST", f"{path}/approve", {}))["approved_at"]


async def test_only_what_a_limbo_waits_for(call, rituals, test_project):
    ticket = await OxydeRitual.objects.create(
        project_id=test_project.id, name="ticket", prompt="?", trigger=RitualTrigger.TICKET_CLOSE)
    path = f"/rituals/{rituals['auto'].id}/claim"
    assert "in limbo" in (await call("POST", path, {}, status=400))["detail"]
    assert await call("DELETE", path) == {"released": False}
    sprint = await OxydeSprint.objects.create(project_id=test_project.id, name="Sprint 1", status=SprintStatus.ACTIVE)
    await call("POST", f"/sprints/{sprint.id}/close")
    # No room here: it works the same, and says nobody was told.
    assert (await call("POST", path, {}))["room_id"] is None
    assert "not waiting for" in (await call("POST", f"/rituals/{ticket.id}/claim", {}, status=400))["detail"]


async def test_two_at_once(client, crew, limbo, rituals):
    got = await asyncio.gather(*(
        client.post(f"/api/rituals/{rituals['auto'].id}/claim", json={}, headers=crew[n][1]) for n in ("Tern", "Wren")))
    assert sorted(r.status_code for r in got) == [200, 409]


async def test_an_answer_and_a_claim_at_once(client, crew, limbo, rituals):
    path = f"/api/rituals/{rituals['review'].id}"
    answer, claim = await asyncio.gather(
        client.post(f"{path}/attest", json={}, headers=crew["Tern"][1]),
        client.post(f"{path}/claim", json={}, headers=crew["Wren"][1]),
    )
    assert (answer.status_code, claim.status_code) in {(200, 400), (409, 200)}
    assert await OxydeRitualAttestation.objects.count() + await OxydeRitualClaim.objects.count() == 1


async def test_a_room_that_fails_costs_only_its_line(call, claims, crew, limbo, rituals, monkeypatch):
    async def broken(*a, **k):
        raise RuntimeError("no")
    monkeypatch.setattr(room_service, "_say", broken)
    await call("POST", f"/rituals/{rituals['auto'].id}/claim", {}, crew["Tern"][1])
    assert (await claims())["auto"] == "Tern"


async def test_a_claim_ends_when_its_holder_can_no_longer_answer(call, claims, crew, limbo, rituals):
    tern, terns = crew["Tern"]
    for mode in ("auto", "review"):
        await call("POST", f"/rituals/{rituals[mode].id}/claim", {}, terns)
    # Only a person can answer it now, so Tern does not keep one from it.
    await OxydeRitual.objects.filter(id=rituals["auto"].id).update(approval_mode=ApprovalMode.GATE)
    assert await claims() == {"auto": None, "review": "Tern", "gate": None}
    await call("POST", f"/rituals/{rituals['auto'].id}/complete", {})
    # And Tern is gone.
    await OxydeUser.objects.filter(id=tern.id).update(is_active=False)
    assert (await claims())["review"] is None
    await call("POST", f"/rituals/{rituals['review'].id}/claim", {}, crew["Wren"][1])


async def test_another_admin_cannot_complete_a_held_gate(
    call, claims, crew, limbo, rituals, test_team, test_user2, auth_headers2,
):
    """And answering or claiming one ritual leaves the others' claims."""
    await TeamService().add_member(test_team, test_user2, TeamRole.ADMIN)
    gate = f"/rituals/{rituals['gate'].id}"
    await call("POST", f"{gate}/claim", {})
    refused = (await call("POST", f"{gate}/complete", {}, auth_headers2, status=409))["detail"]
    assert refused["error_code"] == "ritual_held" and "a team admin" in refused["message"]
    await call("POST", f"/rituals/{rituals['review'].id}/claim", {}, crew["Tern"][1])
    await call("POST", f"/rituals/{rituals['auto'].id}/attest", {}, crew["Wren"][1])
    assert await claims() == {"review": "Tern", "gate": "Test User"}


async def test_the_room_hears_each_answer_but_the_last(call, crew, limbo, rituals, test_user):
    """The crew holds one back until the room is done (CHT-2665)."""
    tern, headers = crew["Tern"]
    room = await room_service.of_limbo(limbo.id)
    await call("POST", f"/rituals/{rituals['review'].id}/attest", {"note": "Read"}, headers)
    await call("POST", f"/rituals/{rituals['gate'].id}/complete", {"note": "Fine"})
    await call("POST", f"/rituals/{rituals['review'].id}/approve", {})
    said = [
        (tern.id, "I've answered **review**. It waits for an admin to approve it."),
        (test_user.id, "I've answered **gate**."), (test_user.id, "I've approved **review**."),
    ]
    assert await _said(limbo) == said
    await call("POST", f"/rituals/{rituals['auto'].id}/attest", {"note": "Last"}, headers)
    assert await room_service.of_limbo(limbo.id) is None
    after = await OxydeDocumentComment.objects.filter(document_id=room).all()
    assert not [c for c in after if "**auto**" in c.content]


async def test_answering_twice_is_said_once(call, crew, limbo, rituals):
    _, headers = crew["Tern"]
    for _ in range(2):
        await call("POST", f"/rituals/{rituals['auto'].id}/attest", {"note": "Read"}, headers)
    assert len(await _said(limbo)) == 1


async def test_open_pages_hear_of_it_once_it_is_saved(call, crew, limbo, rituals, monkeypatch):
    """They ask the server again at once, and have to find it there."""
    heard = []

    async def hears(team_id, event_type, payload, *, project_id):
        heard.append((event_type, transactions.active()))

    monkeypatch.setattr("app.websocket.broadcast_attestation_event", hears)
    _, headers = crew["Tern"]
    path = f"/rituals/{rituals['auto'].id}"
    await call("POST", f"{path}/claim", {}, headers)
    await call("DELETE", f"{path}/claim", None, headers)
    await call("POST", f"{path}/attest", {"note": "Read"}, headers)
    assert heard == [(event, False) for event in ("ritual_claimed", "ritual_released", "ritual_attested")]


async def test_open_pages_hear_of_a_claim(call, crew, limbo, rituals, test_project, monkeypatch):
    heard = []

    async def hears(team_id, event_type, payload, *, project_id):
        heard.append((event_type, payload["ritual_name"], payload["sprint_id"], project_id))

    monkeypatch.setattr("app.websocket.broadcast_attestation_event", hears)
    _, headers = crew["Tern"]
    path = f"/rituals/{rituals['auto'].id}/claim"
    await call("POST", path, {}, headers)
    await call("DELETE", path, None, headers)
    await call("DELETE", path, None, headers)  # nothing to let go of
    assert heard == [(e, "auto", limbo.id, test_project.id) for e in ("ritual_claimed", "ritual_released")]


async def test_what_is_said_on_signing_off_an_earlier_answer_is_kept(call, crew, limbo, rituals, test_user):
    """Answered while it was a review, a gate since (CHT-2670)."""
    tern, headers = crew["Tern"]
    review = rituals["review"]
    await call("POST", f"/rituals/{review.id}/attest", {"note": "Read"}, headers)
    await OxydeRitual.objects.filter(id=review.id).update(approval_mode=ApprovalMode.GATE)
    await call("POST", f"/rituals/{review.id}/complete", {"note": "I agree"})
    row = await OxydeRitualAttestation.objects.get(ritual_id=review.id, sprint_id=limbo.id)
    assert (row.attested_by, row.note) == (tern.id, "Read")
    assert (row.approved_by, row.approval_note) == (test_user.id, "I agree")
    assert (await _said(limbo))[-1] == (test_user.id, "I've signed off **review**.")
    told = await OxydeInboxEntry.objects.filter(recipient_user_id=tern.id, kind=InboxEntryKind.REVIEW_APPROVED).all()
    assert ["I agree" in (e.body or "") for e in told] == [True]


async def test_the_first_answers_link_stays_when_somebody_signs_it_off(call, crew, limbo, rituals):
    tern, headers = crew["Tern"]
    review = rituals["review"]
    await OxydeRitual.objects.filter(id=review.id).update(artifact=RitualArtifact.URL)
    path = f"/rituals/{review.id}"
    await call("POST", f"{path}/attest", {"note": "Read", "url": "https://example.com/theirs"}, headers)
    await OxydeRitual.objects.filter(id=review.id).update(approval_mode=ApprovalMode.GATE)
    signed = await call("POST", f"{path}/complete", {"note": "Yes", "url": "https://example.com/mine"})
    assert "yours was not saved" in str(signed["warnings"])
    row = await OxydeRitualAttestation.objects.get(ritual_id=review.id, sprint_id=limbo.id)
    assert (row.attested_by, row.artifact_ref) == (tern.id, "https://example.com/theirs")


async def test_the_room_hears_only_of_rituals_the_sprint_waits_for(call, crew, limbo, rituals, test_project):
    _, headers = crew["Tern"]
    group = await OxydeRitualGroup.objects.create(
        project_id=test_project.id, name="one", selection_mode=SelectionMode.RANDOM_ONE)
    for name in ("a", "b"):
        await OxydeRitual.objects.create(
            project_id=test_project.id, name=name, prompt="Why?", trigger=RitualTrigger.EVERY_SPRINT,
            approval_mode=ApprovalMode.AUTO, note_required=False, group_id=group.id)
    drawn = {r.name for r in await sprint_rotation.pending_rituals(test_project.id, limbo.id)} & {"a", "b"}
    assert len(drawn) == 1
    for r in await OxydeRitual.objects.filter(group_id=group.id).all():
        await call("POST", f"/rituals/{r.id}/attest", {"note": "x"}, headers)
    assert [text for _, text in await _said(limbo)] == [f"I've answered **{drawn.pop()}**."]
