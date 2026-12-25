"""A comment, an assignment or a request for approval is saved with its
inbox entries or not at all (CHT-2427): the sender never gets a success
for something the person it was for was not told."""
import pytest

from app.enums import ApprovalMode, InboxEntryKind, IssueStatus, RitualTrigger, SprintStatus
from app.oxyde_models.document import OxydeDocument, OxydeDocumentComment
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.issue import (
    OxydeIssue, OxydeIssueActivity, OxydeIssueComment, OxydeIssueDescriptionRevision,
)
from app.oxyde_models.ritual import OxydeRitual, OxydeRitualAttestation, OxydeRitualRejection
from app.oxyde_models.sprint import OxydeSprint
from app.oxyde_models.issue import OxydeTicketLimbo
from app.schemas.document import DocumentCommentCreate
from app.schemas.ritual import RitualUpdate
from app.schemas.issue import IssueCommentCreate, IssueCreate, IssueUpdate
from app.services import issue_lookup
from app.services import issue_comments
from app.services.document_service import DocumentService
from app.services.inbox_service import _member_handle
from app.services.issue_service import IssueService, TicketRitualsError
from app.services.inbox_service import InboxService
from app.services.notices import Mentioned, NotToldError, try_to_tell
from app.services.ritual_service import RitualService
from app.services import sprint_rotation
from app.services.sprint_service import SprintService

from .test_inbox import _add_distinct_member
from .test_ritual_reject import agent, owner  # noqa: F401 -- fixtures


class InboxDown(Exception):
    pass


@pytest.fixture
def inbox_down(monkeypatch):
    """A context in which no inbox entry can be written."""
    class Down:
        def __enter__(self):
            async def refuse(*args, **kwargs):
                raise InboxDown
            self.patch = pytest.MonkeyPatch()
            self.patch.setattr(OxydeInboxEntry.objects, "create", refuse)

        def __exit__(self, *exc):
            self.patch.undo()

    return Down()


@pytest.fixture
async def zara(db, test_team):
    user = await _add_distinct_member(test_team.id, "Zara")
    return user, _member_handle(user.name, user.email)


async def _told(user_id, kind) -> int:
    return await OxydeInboxEntry.objects.filter(recipient_user_id=user_id, kind=kind.name).count()


async def test_a_comment(test_issue, test_user, zara, inbox_down):
    user, handle = zara
    say = IssueCommentCreate(content=f"@{handle} can you look?")
    warnings: list[str] = []
    with inbox_down, pytest.raises(InboxDown):
        await issue_comments.create_comment(test_issue.id, say, test_user.id, warnings=warnings)
    assert await OxydeIssueComment.objects.count() == 0
    assert await OxydeIssueActivity.objects.filter(issue_id=test_issue.id).count() == 0

    await issue_comments.create_comment(test_issue.id, say, test_user.id)
    assert await OxydeIssueComment.objects.count() == 1
    assert await _told(user.id, InboxEntryKind.MENTION) == 1


async def test_a_document_comment(test_team, test_user, zara, inbox_down):
    user, handle = zara
    document = await OxydeDocument.objects.create(team_id=test_team.id, author_id=test_user.id, title="Notes")
    say = DocumentCommentCreate(content=f"@{handle} can you look?")
    with inbox_down, pytest.raises(InboxDown):
        await DocumentService().create_comment(document.id, say, test_user.id)
    assert await OxydeDocumentComment.objects.count() == 0

    await DocumentService().create_comment(document.id, say, test_user.id)
    assert await _told(user.id, InboxEntryKind.MENTION) == 1


@pytest.mark.parametrize("how", ["assigned", "mentioned"])
async def test_a_new_issue(test_project, test_user, zara, inbox_down, how):
    user, handle = zara
    new = IssueCreate(title="New", **({"assignee_id": user.id} if how == "assigned" else {"description": f"@{handle}"}))
    with inbox_down, pytest.raises(InboxDown):
        await IssueService().create(new, test_project, test_user.id)
    assert await OxydeIssue.objects.count() == 0

    await IssueService().create(new, test_project, test_user.id)
    kind = InboxEntryKind.ASSIGNMENT if how == "assigned" else InboxEntryKind.MENTION
    assert await _told(user.id, kind) == 1


@pytest.mark.parametrize("how", ["assigned", "mentioned"])
async def test_an_edited_issue(test_issue, test_user, zara, inbox_down, how):
    user, handle = zara
    edit = IssueUpdate(**({"assignee_id": user.id} if how == "assigned" else {"description": f"@{handle}"}))
    before = await issue_lookup.get_by_id(test_issue.id)
    revisions = await OxydeIssueDescriptionRevision.objects.filter(issue_id=test_issue.id).count()
    with inbox_down, pytest.raises(InboxDown):
        await IssueService().update(await issue_lookup.get_by_id(test_issue.id), edit, test_user.id)
    after = await issue_lookup.get_by_id(test_issue.id)
    assert (after.assignee_id, after.description) == (before.assignee_id, before.description)
    assert await OxydeIssueDescriptionRevision.objects.filter(issue_id=test_issue.id).count() == revisions

    await IssueService().update(after, edit, test_user.id)
    kind = InboxEntryKind.ASSIGNMENT if how == "assigned" else InboxEntryKind.MENTION
    assert await _told(user.id, kind) == 1


async def _close(issue, user_id):
    await IssueService().update(
        await issue_lookup.get_by_id(issue.id), IssueUpdate(status="done"), user_id, is_human_request=False,
    )


async def test_a_gate_request(test_issue, agent, owner, gate_close_ritual, inbox_down):  # noqa: F811
    with inbox_down, pytest.raises(InboxDown):
        await _close(test_issue, agent.id)
    assert await OxydeTicketLimbo.objects.count() == 0

    # Asked again, it asks: no blocker was left to pass for a request.
    with pytest.raises(TicketRitualsError):
        await _close(test_issue, agent.id)
    assert await _told(owner.id, InboxEntryKind.GATE_PENDING) == 1


async def test_an_attestation_that_needs_review(test_issue, agent, owner, review_close_ritual, inbox_down):  # noqa: F811
    async def attest():
        await RitualService().attest_for_issue(
            ritual=review_close_ritual, issue_id=test_issue.id, user_id=agent.id, note="done",
        )

    with inbox_down, pytest.raises(InboxDown):
        await attest()
    assert await OxydeRitualAttestation.objects.count() == 0

    await attest()
    assert await _told(owner.id, InboxEntryKind.REVIEW_REQUESTED) == 1


@pytest.mark.parametrize("answer", ["approved with a note", "rejected"])
async def test_the_answer_to_a_review(
    test_issue, agent, owner, review_close_ritual, inbox_down, answer,  # noqa: F811
):
    rituals = RitualService()
    attestation = await rituals.attest_for_issue(
        ritual=review_close_ritual, issue_id=test_issue.id, user_id=agent.id, note="done",
    )

    async def decide():
        if answer == "rejected":
            await rituals.reject_for_issue(review_close_ritual, test_issue.id, owner.id, "not yet")
        else:
            row = await OxydeRitualAttestation.objects.get(id=attestation.id)
            await rituals.approve_for_issue(row, owner.id, note="option two")

    with inbox_down, pytest.raises(InboxDown):
        await decide()
    row = await OxydeRitualAttestation.objects.get(id=attestation.id)
    assert row.approved_at is None and await OxydeRitualRejection.objects.count() == 0
    # Still waiting on whoever decides it.
    assert await OxydeInboxEntry.objects.filter(
        kind=InboxEntryKind.REVIEW_REQUESTED.name, recipient_user_id=owner.id, resolved_at=None,
    ).count() == 1

    await decide()
    kind = InboxEntryKind.GATE_REJECTED if answer == "rejected" else InboxEntryKind.REVIEW_APPROVED
    assert await _told(agent.id, kind) == 1


async def test_a_gate_asked_for_again(test_issue, agent, owner, gate_close_ritual, inbox_down):  # noqa: F811
    with pytest.raises(TicketRitualsError):
        await _close(test_issue, agent.id)
    await RitualService().reject_for_issue(gate_close_ritual, test_issue.id, owner.id, "not yet")
    with inbox_down, pytest.raises(InboxDown):
        await _close(test_issue, agent.id)
    # Still rejected, so the next try is still the one that asks again.
    [rejection] = await OxydeRitualRejection.objects.all()
    assert rejection.superseded_at is None

    with pytest.raises(TicketRitualsError):
        await _close(test_issue, agent.id)
    assert await _told(owner.id, InboxEntryKind.GATE_PENDING) == 2


async def test_attesting_again_and_settling_the_rejection(
    test_issue, agent, owner, review_close_ritual, monkeypatch,  # noqa: F811
):
    """The rejection's notice would still say it was turned down."""
    rituals, about = RitualService(), dict(ritual=review_close_ritual, issue_id=test_issue.id, user_id=agent.id)
    await rituals.attest_for_issue(**about, note="one")
    await rituals.reject_for_issue(review_close_ritual, test_issue.id, owner.id, "no")

    async def refuse(*args, **kwargs):
        raise InboxDown

    with monkeypatch.context() as patch, pytest.raises(InboxDown):
        patch.setattr(InboxService, "settle", refuse)
        await rituals.attest_for_issue(**about, note="two")
    assert await OxydeRitualAttestation.objects.filter(note="two").count() == 0

    await rituals.attest_for_issue(**about, note="two")
    entry = await OxydeInboxEntry.objects.get(recipient_user_id=agent.id, kind=InboxEntryKind.GATE_REJECTED)
    assert entry.resolved_at is not None


async def test_a_rejection_that_undoes_a_claim(test_project, test_issue, agent, owner, inbox_down):  # noqa: F811
    ritual = await OxydeRitual.objects.create(
        project_id=test_project.id, name="design", prompt="?", trigger=RitualTrigger.TICKET_CLAIM,
        approval_mode=ApprovalMode.REVIEW, claim_before_approval=True,
    )
    rituals = RitualService()
    await rituals.attest_for_issue(ritual=ritual, issue_id=test_issue.id, user_id=agent.id, note="one column")
    await IssueService().update(
        await issue_lookup.get_by_id(test_issue.id), IssueUpdate(status="in_progress", assignee_id=agent.id),
        agent.id, is_human_request=False,
    )
    with inbox_down, pytest.raises(InboxDown):
        await rituals.reject_for_issue(ritual, test_issue.id, owner.id, "two columns")
    held = await OxydeIssue.objects.get(id=test_issue.id)
    assert (held.status, held.assignee_id) == (IssueStatus.IN_PROGRESS, agent.id) and held.claimed_at

    await rituals.reject_for_issue(ritual, test_issue.id, owner.id, "two columns")
    assert (await OxydeIssue.objects.get(id=test_issue.id)).assignee_id is None
    assert await _told(agent.id, InboxEntryKind.GATE_REJECTED) == 1


async def _sprint_in_limbo(project) -> tuple[OxydeRitual, OxydeSprint]:
    ritual = await OxydeRitual.objects.create(
        project_id=project.id, name="demo", prompt="?", trigger=RitualTrigger.EVERY_SPRINT,
        approval_mode=ApprovalMode.REVIEW,
    )
    sprint = await OxydeSprint.objects.create(project_id=project.id, name="Sprint 1", status=SprintStatus.ACTIVE)
    await SprintService().close_sprint(sprint)
    return ritual, sprint


async def test_a_sprint_attestation_that_needs_review(test_project, agent, owner, inbox_down):  # noqa: F811
    ritual, sprint = await _sprint_in_limbo(test_project)
    with inbox_down, pytest.raises(InboxDown):
        await RitualService().attest(ritual, sprint.id, agent.id, note="recorded")
    assert await OxydeRitualAttestation.objects.count() == 0

    await RitualService().attest(ritual, sprint.id, agent.id, note="recorded")
    assert await _told(owner.id, InboxEntryKind.SPRINT_RITUAL) == 1


async def test_a_sprint_approval_stands_when_its_note_is_not_delivered(
    test_project, agent, owner, inbox_down,  # noqa: F811
):
    """The one that is still best-effort: the approval is saved, and may
    have moved the sprint on, before its note is sent."""
    ritual, sprint = await _sprint_in_limbo(test_project)
    attestation = await RitualService().attest(ritual, sprint.id, agent.id, note="recorded")
    with inbox_down:
        await RitualService().approve(attestation, owner.id, note="good")
    assert (await OxydeRitualAttestation.objects.get(id=attestation.id)).approved_at is not None


@pytest.mark.parametrize("how", ["approved", "signed off", "deactivated", "deleted", "force-cleared"])
async def test_an_answer_that_cannot_be_settled(
    test_project, agent, owner, monkeypatch, how,  # noqa: F811
):
    """What was asked must not stay asked once it is answered (CHT-2677)."""
    ritual, sprint = await _sprint_in_limbo(test_project)
    rituals = RitualService()
    attestation = await rituals.attest(ritual, sprint.id, agent.id, note="recorded")
    if how == "signed off":
        await rituals.update(ritual, RitualUpdate(approval_mode=ApprovalMode.GATE))

    async def answer():
        ritual_now = await OxydeRitual.objects.get(id=ritual.id)
        await {
            "approved": lambda: rituals.approve(attestation, owner.id),
            "signed off": lambda: rituals.complete_gate_ritual(ritual_now, sprint.id, owner.id, note="done"),
            "deactivated": lambda: rituals.update(ritual_now, RitualUpdate(is_active=False)),
            "deleted": lambda: rituals.delete(ritual_now),
            "force-cleared": lambda: sprint_rotation.finish_limbo(sprint),
        }[how]()

    async def refuse(*args, **kwargs):
        raise InboxDown

    with monkeypatch.context() as patch, pytest.raises(InboxDown):
        patch.setattr(InboxService, "settle", refuse)
        await answer()
    assert (await OxydeRitual.objects.get(id=ritual.id)).is_active
    assert (await OxydeRitualAttestation.objects.get(id=attestation.id)).approved_at is None
    assert (await OxydeSprint.objects.get(id=sprint.id)).limbo is True

    attestation = await OxydeRitualAttestation.objects.get(id=attestation.id)
    await answer()
    await sprint_rotation.check_limbo(test_project.id)  # a delete leaves moving on to the next look
    assert (await OxydeSprint.objects.get(id=sprint.id)).limbo is False
    assert not await OxydeInboxEntry.objects.filter(kind=InboxEntryKind.SPRINT_RITUAL, resolved_at=None).exists()


async def _sprint_ritual(project, mode) -> OxydeRitual:
    return await OxydeRitual.objects.create(
        project_id=project.id, name="demo", prompt="?", trigger=RitualTrigger.EVERY_SPRINT, approval_mode=mode,
    )


@pytest.mark.parametrize("mode", [ApprovalMode.GATE, ApprovalMode.REVIEW])
async def test_a_close_that_waits_on_an_admin(test_project, agent, owner, inbox_down, mode):  # noqa: F811
    """A review attested before the close is asked about by the close
    alone (CHT-2497)."""
    ritual = await _sprint_ritual(test_project, mode)
    sprint = await OxydeSprint.objects.create(project_id=test_project.id, name="Sprint 1", status=SprintStatus.ACTIVE)
    if mode is ApprovalMode.REVIEW:
        await RitualService().attest(ritual, sprint.id, agent.id, note="recorded")
    with inbox_down, pytest.raises(InboxDown):
        await SprintService().close_sprint(await OxydeSprint.objects.get(id=sprint.id))
    assert (await OxydeSprint.objects.get(id=sprint.id)).limbo is False
    assert await OxydeSprint.objects.filter(project_id=test_project.id).count() == 1

    await SprintService().close_sprint(await OxydeSprint.objects.get(id=sprint.id))
    assert (await OxydeSprint.objects.get(id=sprint.id)).limbo is True
    assert await _told(owner.id, InboxEntryKind.SPRINT_RITUAL) == 1


async def test_a_sprint_ritual_that_changes_mode(test_project, agent, owner, inbox_down):  # noqa: F811
    ritual, sprint = await _sprint_in_limbo(test_project)
    await RitualService().attest(ritual, sprint.id, agent.id, note="recorded")
    with inbox_down, pytest.raises(InboxDown):
        await RitualService().update(ritual, RitualUpdate(approval_mode=ApprovalMode.GATE))
    ritual = await OxydeRitual.objects.get(id=ritual.id)
    assert ritual.approval_mode == ApprovalMode.REVIEW
    # Still asked as before, not left with nothing.
    open_ = await OxydeInboxEntry.objects.filter(recipient_user_id=owner.id, resolved_at=None).all()
    assert [e.kind for e in open_] == [InboxEntryKind.SPRINT_RITUAL]

    await RitualService().update(ritual, RitualUpdate(approval_mode=ApprovalMode.GATE))
    [entry] = await OxydeInboxEntry.objects.filter(recipient_user_id=owner.id, resolved_at=None).all()
    assert entry.title.startswith("Sign-off needed")


async def test_a_keyed_comment_can_be_sent_again(client, auth_headers, test_issue, zara, inbox_down):
    """The failure is not kept as the key's answer."""
    user, handle = zara
    headers = {**auth_headers, "Idempotency-Key": "k-1"}

    async def post():
        return await client.post(
            f"/api/issues/{test_issue.id}/comments", json={"content": f"@{handle} look"}, headers=headers,
        )

    with inbox_down, pytest.raises(InboxDown):
        await post()
    assert [(await post()).status_code, (await post()).status_code] == [201, 201]
    assert await OxydeIssueComment.objects.count() == 1
    assert await _told(user.id, InboxEntryKind.MENTION) == 1


@pytest.mark.parametrize("verb", ["attest", "approve", "reject"])
async def test_a_notice_that_cannot_be_made_is_not_the_callers_mistake(
    client, auth_headers, test_issue, agent, owner, review_close_ritual, verb, monkeypatch,  # noqa: F811
):
    """The ritual routes answer a ValueError with a 400, which a keyed
    request would get for ever."""
    if verb != "attest":
        await RitualService().attest_for_issue(
            ritual=review_close_ritual, issue_id=test_issue.id, user_id=agent.id, note="done",
        )

    async def invalid(**kwargs):
        raise ValueError("1 validation error for OxydeInboxEntry")

    monkeypatch.setattr(OxydeInboxEntry.objects, "create", invalid)
    with pytest.raises(NotToldError):
        await client.post(
            f"/api/rituals/{review_close_ritual.id}/{verb}-issue/{test_issue.id}", json={"note": "why"},
            headers={**auth_headers, "Idempotency-Key": "k-2"},
        )


async def test_nor_is_one_about_a_sprint(client, auth_headers, test_project, owner, monkeypatch):  # noqa: F811
    ritual, _ = await _sprint_in_limbo(test_project)
    await OxydeInboxEntry.objects.filter(ritual_id=ritual.id).delete()

    async def invalid(**kwargs):
        raise ValueError("1 validation error for OxydeInboxEntry")

    monkeypatch.setattr(OxydeInboxEntry.objects, "create", invalid)
    with pytest.raises(NotToldError):
        await client.post(f"/api/rituals/{ritual.id}/attest", json={"note": "why"}, headers=auth_headers)


async def test_an_edit_that_landed_meanwhile_is_not_told_twice(test_issue, test_user, zara, monkeypatch):
    """The earlier descriptions are read ahead of the transaction; one
    saved between the two counts as well."""
    user, handle = zara
    real, raced = IssueService._description_mentions, []

    async def and_another_edit(self, *args, **kwargs):
        read = await real(self, *args, **kwargs)
        if not raced:
            raced.append(True)
            await IssueService().update(
                await issue_lookup.get_by_id(test_issue.id), IssueUpdate(description=f"First @{handle}"), test_user.id,
            )
        return read

    issue = await issue_lookup.get_by_id(test_issue.id)
    monkeypatch.setattr(IssueService, "_description_mentions", and_another_edit)
    await IssueService().update(issue, IssueUpdate(description=f"Second @{handle}"), test_user.id)
    assert raced and await _told(user.id, InboxEntryKind.MENTION) == 1


async def test_nothing_is_announced_for_what_was_not_saved(test_issue, test_user, zara, monkeypatch):
    """The live event and the push wait for the commit, so a comment that
    fails after its entries were written announces none of them."""
    from app import websocket
    from app.services import push_sender

    user, handle = zara
    sent = []

    async def record(*args, **kwargs):
        sent.append(args)

    monkeypatch.setattr(websocket, "broadcast_inbox_event", record)
    monkeypatch.setattr(push_sender, "_flush_created", record)
    monkeypatch.setattr("app.services.inbox_service.MAX_MENTION_RECIPIENTS", 2)
    second = await _add_distinct_member((await _team(test_issue)), "Yuri")
    real, calls = OxydeInboxEntry.objects.create, []

    async def second_fails(**kwargs):
        calls.append(kwargs)
        if len(calls) == 2:
            raise InboxDown
        return await real(**kwargs)

    monkeypatch.setattr(OxydeInboxEntry.objects, "create", second_fails)
    say = IssueCommentCreate(content=f"@{handle} @{_member_handle(second.name, second.email)} hello")
    with pytest.raises(InboxDown):
        await issue_comments.create_comment(test_issue.id, say, test_user.id)
    assert len(calls) == 2 and sent == []

    await issue_comments.create_comment(test_issue.id, say, test_user.id)
    assert await _told(user.id, InboxEntryKind.MENTION) == 1
    assert len(sent) == 3  # an event each, one push batch


async def _team(issue) -> str:
    from app.oxyde_models.project import OxydeProject

    return (await OxydeProject.objects.get(id=issue.project_id)).team_id


async def test_the_log_says_whom_a_lost_notice_was_about(test_issue, test_project, test_user, zara, inbox_down, caplog):
    """In ids: a user row holds a password hash, and a text may be private."""
    user, handle = zara
    with inbox_down:
        await try_to_tell(Mentioned(
            text="hunter2", to=[user.id], by=test_user, team_id=test_project.team_id, issue=test_issue,
        ))
    [line] = [r.getMessage() for r in caplog.records if r.name == "app.services.notices"]
    assert test_issue.id in line and test_user.id in line and user.id in line and test_project.team_id in line
    assert "hunter2" not in line and test_user.hashed_password not in line
