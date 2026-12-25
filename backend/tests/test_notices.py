"""How ``app.services.notices`` tells people (CHT-2494): what is asked
again, what is emailed, and what does not wake anyone."""
from types import SimpleNamespace

import pytest

from app.enums import ActivityType, ApprovalMode, InboxEntryKind, RitualTrigger
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.issue import OxydeIssueActivity
from app.oxyde_models.ritual import OxydeRitual
from app.oxyde_models.sprint import OxydeSprint
from app.services import notices, sprint_rotation
from app.services.inbox_service import InboxService
from app.services.notices import Deleted, GateRequested, RitualModeChanged, TicketAssigned, tell
from app.services.ritual_service import RitualService

from .test_ritual_reject import agent, owner  # noqa: F401 -- fixtures


@pytest.fixture
async def gate(test_project):
    return await OxydeRitual.objects.create(
        project_id=test_project.id, name="sign-off", prompt="Is it signed off?", trigger=RitualTrigger.TICKET_CLOSE,
        approval_mode=ApprovalMode.GATE,
    )


@pytest.fixture
def emails(monkeypatch):
    """The emails sent, each (to, subject, body); ``ok`` decides whether they arrive."""
    sent = []

    class Service:
        ok = True

        def __getattr__(self, name):
            return getattr(real, name)

        def is_configured(self):
            return True

        async def send(self, to, subject, body):
            sent.append((to, subject, body))
            return Service.ok

    real = notices.EmailService()
    waiting = []
    monkeypatch.setattr(notices, "EmailService", Service)
    monkeypatch.setattr(notices, "fire_and_forget", waiting.append)

    async def arrived():
        while waiting:
            await waiting.pop()
        return sent

    return SimpleNamespace(service=Service, arrived=arrived)


@pytest.fixture
def pushed(monkeypatch):
    calls = []

    async def push(self, entries, actor_id):
        calls.extend(entries)

    monkeypatch.setattr(InboxService, "push", push)
    return calls


async def _entry(kind, user) -> OxydeInboxEntry:
    [entry] = await OxydeInboxEntry.objects.filter(kind=kind, recipient_user_id=user.id).all()
    return entry


@pytest.mark.asks_by_hand("it tells of a request nobody made")
async def test_a_gate_asked_for_again_says_what_it_asks_now(test_issue, test_project, owner, gate):  # noqa: F811
    about = dict(issue=test_issue, team_id=test_project.team_id)
    await tell(GateRequested(ritual=gate, **about))
    gate.name, gate.prompt = "approval", "Is it approved?"
    await tell(GateRequested(ritual=gate, **about))
    entry = await _entry(InboxEntryKind.GATE_PENDING, owner)
    assert (entry.title, entry.body) == (f"Gate pending: approval on {test_issue.identifier}", "Is it approved?")


@pytest.mark.asks_by_hand("it tells of a request nobody made")
async def test_a_gate_request_is_emailed_with_who_asks(test_issue, test_project, agent, owner, gate, emails):  # noqa: F811
    await tell(GateRequested(ritual=gate, issue=test_issue, team_id=test_project.team_id, by=agent))
    [body] = [body for to, _, body in await emails.arrived() if to == owner.email]
    assert agent.name in body


@pytest.mark.asks_by_hand("it tells of a request nobody made")
async def test_a_request_that_only_changed_mode_is_not_emailed(test_issue, test_project, owner, gate, emails):  # noqa: F811
    await tell(RitualModeChanged(ritual=gate, team_id=test_project.team_id, waiting=[(test_issue, None)]))
    assert await _entry(InboxEntryKind.GATE_PENDING, owner)
    assert await emails.arrived() == []


@pytest.mark.asks_by_hand("it tells of a request nobody made")
async def test_an_email_that_failed_is_in_the_tickets_history(test_issue, test_project, owner, gate, emails):  # noqa: F811
    emails.service.ok = False
    await tell(GateRequested(ritual=gate, issue=test_issue, team_id=test_project.team_id))
    await emails.arrived()
    failed = await OxydeIssueActivity.objects.filter(
        issue_id=test_issue.id, activity_type=ActivityType.EMAIL_DELIVERY_FAILED,
    ).all()
    assert len([a for a in failed if owner.email in a.new_value]) == 1


@pytest.mark.parametrize("wake", [True, False])
@pytest.mark.asks_by_hand("it tells of a request nobody made")
async def test_a_sender_can_say_it_can_wait(test_issue, test_project, agent, owner, gate, emails, pushed, wake):  # noqa: F811
    await tell(TicketAssigned(issue=test_issue, team_id=test_project.team_id, to=owner.id, by=agent), wake=wake)
    await tell(GateRequested(ritual=gate, issue=test_issue, team_id=test_project.team_id), wake=wake)
    assert await OxydeInboxEntry.objects.filter(recipient_user_id=owner.id).count() == 2
    woken = {e.kind for e in pushed if e.recipient_user_id == owner.id}
    assert woken == ({InboxEntryKind.ASSIGNMENT, InboxEntryKind.GATE_PENDING} if wake else set())
    assert (owner.email in [to for to, *_ in await emails.arrived()]) is wake


async def test_nothing_named_settles_nothing(test_issue, test_project, agent, owner):  # noqa: F811
    await tell(TicketAssigned(issue=test_issue, team_id=test_project.team_id, to=owner.id, by=agent))
    await tell(Deleted())
    assert (await _entry(InboxEntryKind.ASSIGNMENT, owner)).resolved_at is None


async def test_a_sprint_approval_without_a_note_looks_nothing_up(test_project, agent, owner, monkeypatch):  # noqa: F811
    from .test_told_or_not_saved import _sprint_in_limbo

    ritual, sprint = await _sprint_in_limbo(test_project)
    service = RitualService()
    attestation = await service.attest(ritual, sprint.id, agent.id, note="recorded")

    looked_up = []

    async def down(*args, **kwargs):
        looked_up.append(kwargs)
        raise RuntimeError

    async def nothing(*args, **kwargs):
        return None

    monkeypatch.setattr(sprint_rotation, "finish_limbo_if_done", nothing)
    monkeypatch.setattr(service, "_broadcast_sprint_event", nothing)
    monkeypatch.setattr(OxydeSprint.objects, "get_or_none", down)
    await service.approve(attestation, owner.id)
    assert looked_up == []
