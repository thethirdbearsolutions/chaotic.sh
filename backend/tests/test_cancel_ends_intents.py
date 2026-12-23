"""CHT-2193: canceling a ticket whose claim or close waits on rituals ends
that intent, with an INTENT_CANCELED row that says why."""
import pytest

from app.enums import ActivityType, IssueStatus, LimboType
from app.oxyde_models.issue import OxydeIssueActivity, OxydeTicketLimbo

from app.schemas.issue import IssueUpdate
from app.services import issue_lookup
from app.services.issue_service import IssueService, TicketRitualsError


async def _open_close_intent(issue, user):
    issue.status = IssueStatus.IN_PROGRESS
    await issue.save(update_fields={"status"})
    with pytest.raises(TicketRitualsError):
        await IssueService().update(
            issue, IssueUpdate(status=IssueStatus.DONE), user_id=user.id, is_human_request=False,
        )


async def _canceled_rows(issue_id):
    return await OxydeIssueActivity.objects.filter(
        issue_id=issue_id, activity_type=ActivityType.INTENT_CANCELED,
    ).all()


async def test_canceling_ends_a_waiting_close(db, test_issue, test_user, review_close_ritual, captured_broadcasts):
    await _open_close_intent(test_issue, test_user)
    issue = await issue_lookup.get_by_id(test_issue.id)

    await IssueService().update(issue, IssueUpdate(status=IssueStatus.CANCELED), user_id=test_user.id)

    open_intents = await OxydeTicketLimbo.objects.filter(issue_id=test_issue.id, cleared_at=None).all()
    assert open_intents == []
    rows = await _canceled_rows(test_issue.id)
    assert [(r.new_value, r.field_name, r.old_value) for r in rows] == [
        ("close", "ticket canceled", test_user.id),
    ]
    events = [m for _t, m in captured_broadcasts
              if m["entity"] == "activity" and m["type"] == "intent_canceled"]
    assert len(events) == 1
    assert events[0]["data"]["limbo_type"] == "close"
    assert events[0]["data"]["reason"] == "ticket canceled"


async def test_a_waiting_claim_ends_too(db, test_issue, test_user, review_claim_ritual):
    from app.services.issue_service import ClaimRitualsError
    with pytest.raises(ClaimRitualsError):
        await IssueService().update(
            test_issue, IssueUpdate(status=IssueStatus.IN_PROGRESS), user_id=test_user.id, is_human_request=False,
        )
    issue = await issue_lookup.get_by_id(test_issue.id)
    await IssueService().update(issue, IssueUpdate(status=IssueStatus.CANCELED), user_id=test_user.id)
    rows = await _canceled_rows(test_issue.id)
    assert [(r.new_value, r.field_name) for r in rows] == [("claim", "ticket canceled")]


async def test_cancel_without_an_intent_writes_no_row(db, test_issue, test_user):
    await IssueService().update(test_issue, IssueUpdate(status=IssueStatus.CANCELED), user_id=test_user.id)
    assert await _canceled_rows(test_issue.id) == []


async def test_other_status_changes_leave_the_intent(db, test_issue, test_user, review_close_ritual):
    await _open_close_intent(test_issue, test_user)
    issue = await issue_lookup.get_by_id(test_issue.id)
    await IssueService().update(issue, IssueUpdate(status=IssueStatus.IN_REVIEW), user_id=test_user.id)
    open_intents = await OxydeTicketLimbo.objects.filter(
        issue_id=test_issue.id, cleared_at=None, limbo_type=LimboType.CLOSE,
    ).all()
    assert len(open_intents) == 1
    assert await _canceled_rows(test_issue.id) == []


async def test_canceled_again_writes_no_second_row(db, test_issue, test_user, review_close_ritual):
    await _open_close_intent(test_issue, test_user)
    issue = await issue_lookup.get_by_id(test_issue.id)
    issue = await IssueService().update(issue, IssueUpdate(status=IssueStatus.CANCELED), user_id=test_user.id)
    await IssueService().update(issue, IssueUpdate(status=IssueStatus.CANCELED), user_id=test_user.id)
    assert len(await _canceled_rows(test_issue.id)) == 1


async def test_a_left_over_intent_on_a_canceled_ticket_never_closes_it(db, test_issue, test_user, review_close_ritual):
    """PR #720 review 1: a ticket canceled before this change, with its
    close still waiting, is not closed when the rituals clear."""
    from app.enums import LimboType
    await _open_close_intent(test_issue, test_user)
    # Canceled the old way: the status written without the sweep.
    test_issue.status = IssueStatus.CANCELED
    await test_issue.save(update_fields={"status"})

    await IssueService().apply_intent_transition(test_issue.id, LimboType.CLOSE, test_user.id)

    issue = await issue_lookup.get_by_id(test_issue.id)
    assert issue.status == IssueStatus.CANCELED
    rows = await _canceled_rows(test_issue.id)
    assert [(r.new_value, r.field_name) for r in rows] == [("close", "ticket canceled")]


async def test_canceling_settles_the_reviewers_inbox(db, test_issue, test_user, review_close_ritual):
    from app.oxyde_models.inbox import OxydeInboxEntry
    from app.services.ritual_service import RitualService
    await _open_close_intent(test_issue, test_user)
    await RitualService().attest_for_issue(ritual=review_close_ritual, issue_id=test_issue.id, user_id=test_user.id, note="done")
    open_entries = await OxydeInboxEntry.objects.filter(issue_id=test_issue.id, resolved_at=None).all()
    issue = await issue_lookup.get_by_id(test_issue.id)
    await IssueService().update(issue, IssueUpdate(status=IssueStatus.CANCELED), user_id=test_user.id)
    still_open = await OxydeInboxEntry.objects.filter(issue_id=test_issue.id, resolved_at=None).all()
    assert len(still_open) <= len(open_entries)
    assert all(e.kind.value not in ("review_requested", "gate_pending") for e in still_open)


async def test_cancel_with_no_user_still_ends_the_intent(db, test_issue, test_user, review_close_ritual):
    await _open_close_intent(test_issue, test_user)
    issue = await issue_lookup.get_by_id(test_issue.id)
    await IssueService().update(issue, IssueUpdate(status=IssueStatus.CANCELED), user_id=None)
    assert await OxydeTicketLimbo.objects.filter(issue_id=test_issue.id, cleared_at=None).all() == []
