"""CHT-2193: canceling a ticket whose claim or close waits on rituals ends
that intent, with an INTENT_CANCELED row that says why."""
import pytest

from app.enums import ActivityType, IssueStatus, LimboType
from app.oxyde_models.issue import OxydeIssueActivity, OxydeTicketLimbo

from app.schemas.issue import IssueUpdate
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
    issue = await IssueService().get_by_id(test_issue.id)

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
    issue = await IssueService().get_by_id(test_issue.id)
    await IssueService().update(issue, IssueUpdate(status=IssueStatus.CANCELED), user_id=test_user.id)
    rows = await _canceled_rows(test_issue.id)
    assert [(r.new_value, r.field_name) for r in rows] == [("claim", "ticket canceled")]


async def test_cancel_without_an_intent_writes_no_row(db, test_issue, test_user):
    await IssueService().update(test_issue, IssueUpdate(status=IssueStatus.CANCELED), user_id=test_user.id)
    assert await _canceled_rows(test_issue.id) == []


async def test_other_status_changes_leave_the_intent(db, test_issue, test_user, review_close_ritual):
    await _open_close_intent(test_issue, test_user)
    issue = await IssueService().get_by_id(test_issue.id)
    await IssueService().update(issue, IssueUpdate(status=IssueStatus.IN_REVIEW), user_id=test_user.id)
    open_intents = await OxydeTicketLimbo.objects.filter(
        issue_id=test_issue.id, cleared_at=None, limbo_type=LimboType.CLOSE,
    ).all()
    assert len(open_intents) == 1
    assert await _canceled_rows(test_issue.id) == []
