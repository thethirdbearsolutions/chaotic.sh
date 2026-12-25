"""An open parent left with no open sub-issues by a path nobody was asked
on gets an inbox entry for its owner (CHT-1909): a cleared intent's
auto-close, or a delete. A PATCH close asks its caller instead
(parent_prompt), so it writes no entry."""
import asyncio

import pytest

from app.enums import InboxEntryKind, IssueStatus, LimboType
from app.oxyde_models.inbox import OxydeInboxEntry
from app.services import epics, issue_lookup, waiting_move
from app.services.inbox_service import InboxService
from app.services.issue_service import IssueService
from app.services.notices import SubIssuesDone, tell


async def _create(client, headers, project_id, **fields):
    body = {"title": fields.pop("title", "A ticket"), **fields}
    r = await client.post(f"/api/projects/{project_id}/issues", headers=headers, json=body)
    assert r.status_code in (200, 201), r.text
    return r.json()


async def _entries(issue_id, **filters):
    return await OxydeInboxEntry.objects.filter(
        issue_id=issue_id, kind=InboxEntryKind.CHILDREN_CLOSED.name, **filters,
    ).all()


async def _epic_with_child(client, auth_headers, test_project):
    epic = await _create(client, auth_headers, test_project.id, title="The goal", issue_type="epic")
    child = await _create(client, auth_headers, test_project.id, title="Last step", parent_id=epic["id"])
    return epic, child


@pytest.mark.asyncio
async def test_intent_closing_the_last_child_tells_the_epic_owner(client, auth_headers, test_project, test_user, agent_user, db):
    epic, child = await _epic_with_child(client, auth_headers, test_project)
    await waiting_move.apply(child["id"], LimboType.CLOSE, agent_user.id)
    entries = await _entries(epic["id"])
    assert [e.recipient_user_id for e in entries] == [test_user.id]
    assert epic["identifier"] in entries[0].title
    assert "gate cleared" in entries[0].body
    assert entries[0].source_user_id == agent_user.id


@pytest.mark.asyncio
async def test_no_entry_while_another_child_is_open(client, auth_headers, test_project, agent_user, db):
    epic, child = await _epic_with_child(client, auth_headers, test_project)
    await _create(client, auth_headers, test_project.id, title="Still open", parent_id=epic["id"])
    await waiting_move.apply(child["id"], LimboType.CLOSE, agent_user.id)
    assert await _entries(epic["id"]) == []


@pytest.mark.asyncio
async def test_a_patch_close_writes_no_entry(client, auth_headers, test_project, db):
    epic, child = await _epic_with_child(client, auth_headers, test_project)
    r = await client.patch(f"/api/issues/{child['id']}", headers=auth_headers, json={"status": "done"})
    assert r.status_code == 200, r.text
    assert r.json()["parent_prompt"]["identifier"] == epic["identifier"]
    assert await _entries(epic["id"]) == []


@pytest.mark.asyncio
async def test_deleting_the_last_open_child_tells_the_owner(client, auth_headers, agent_headers, test_project, test_user, db):
    epic, child = await _epic_with_child(client, auth_headers, test_project)
    r = await client.delete(f"/api/issues/{child['id']}", headers=agent_headers)
    assert r.status_code == 204, r.text
    entries = await _entries(epic["id"])
    assert [e.recipient_user_id for e in entries] == [test_user.id]
    assert "was deleted" in entries[0].body


@pytest.mark.asyncio
async def test_the_deleter_is_told_too(client, auth_headers, test_project, test_user, db):
    """A DELETE answers 204 and asks nothing, so the owner is told even
    when they deleted it (the push skips them)."""
    epic, child = await _epic_with_child(client, auth_headers, test_project)
    assert (await client.delete(f"/api/issues/{child['id']}", headers=auth_headers)).status_code == 204
    entries = await _entries(epic["id"])
    assert [e.recipient_user_id for e in entries] == [test_user.id]
    assert entries[0].source_user_id == test_user.id


@pytest.mark.asyncio
async def test_the_owner_who_approved_the_gate_is_told(client, auth_headers, test_project, test_user, db):
    """The usual case: the epic's owner approves the gate that closes its
    last child. The approve call returns no parent_prompt (review 1)."""
    epic, child = await _epic_with_child(client, auth_headers, test_project)
    await waiting_move.apply(child["id"], LimboType.CLOSE, test_user.id)
    assert [e.recipient_user_id for e in await _entries(epic["id"])] == [test_user.id]


@pytest.mark.asyncio
async def test_moving_the_last_open_child_away_tells_the_old_parent(client, auth_headers, test_project, test_user, db):
    epic, child = await _epic_with_child(client, auth_headers, test_project)
    other = await _create(client, auth_headers, test_project.id, title="Other goal", issue_type="epic")
    r = await client.patch(f"/api/issues/{child['id']}", headers=auth_headers, json={"parent_id": other["id"]})
    assert r.status_code == 200, r.text
    entries = await _entries(epic["id"])
    assert [e.recipient_user_id for e in entries] == [test_user.id]
    assert "moved to another parent" in entries[0].body
    assert await _entries(other["id"]) == []


@pytest.mark.asyncio
async def test_a_deactivated_assignee_falls_back_to_the_creator(client, auth_headers, test_project, test_user, agent_user, db):
    from app.oxyde_models.user import OxydeUser
    epic, child = await _epic_with_child(client, auth_headers, test_project)
    assert (await client.patch(f"/api/issues/{epic['id']}", headers=auth_headers,
                               json={"assignee_id": agent_user.id})).status_code == 200
    await OxydeUser.objects.filter(id=agent_user.id).update(is_active=False)
    await waiting_move.apply(child["id"], LimboType.CLOSE, None)
    assert [e.recipient_user_id for e in await _entries(epic["id"])] == [test_user.id]


@pytest.mark.asyncio
async def test_someone_no_longer_in_the_team_is_not_told(client, auth_headers, test_project, test_user, db):
    from app.oxyde_models.team import OxydeTeamMember
    epic, child = await _epic_with_child(client, auth_headers, test_project)
    await OxydeTeamMember.objects.filter(user_id=test_user.id, team_id=test_project.team_id).delete()
    await waiting_move.apply(child["id"], LimboType.CLOSE, None)
    assert await _entries(epic["id"]) == []


@pytest.mark.asyncio
async def test_a_read_entry_still_counts_until_resolved(client, auth_headers, test_project, agent_user, db):
    from datetime import datetime, timezone
    epic, child = await _epic_with_child(client, auth_headers, test_project)
    await waiting_move.apply(child["id"], LimboType.CLOSE, agent_user.id)
    await OxydeInboxEntry.objects.filter(issue_id=epic["id"]).update(read_at=datetime.now(timezone.utc))
    await epics.notify_children_closed(epic["id"], agent_user.id, "was closed when its gate cleared")
    assert len(await _entries(epic["id"])) == 1


@pytest.mark.asyncio
async def test_entry_resolves_when_the_epic_is_canceled(client, auth_headers, test_project, agent_user, db):
    epic, child = await _epic_with_child(client, auth_headers, test_project)
    await waiting_move.apply(child["id"], LimboType.CLOSE, agent_user.id)
    assert (await client.patch(f"/api/issues/{epic['id']}", headers=auth_headers, json={"status": "canceled"})).status_code == 200
    assert await _entries(epic["id"], resolved_at=None) == []


@pytest.mark.asyncio
async def test_deleting_a_closed_child_writes_no_entry(client, auth_headers, agent_headers, test_project, db):
    epic, child = await _epic_with_child(client, auth_headers, test_project)
    other = await _create(client, auth_headers, test_project.id, title="Done already", parent_id=epic["id"])
    assert (await client.patch(f"/api/issues/{other['id']}", headers=auth_headers, json={"status": "done"})).status_code == 200
    # The open child is still there; deleting the closed one changes nothing.
    assert (await client.delete(f"/api/issues/{other['id']}", headers=agent_headers)).status_code == 204
    assert await _entries(epic["id"]) == []


@pytest.mark.asyncio
async def test_assignee_is_told_rather_than_creator(client, auth_headers, agent_headers, test_project, test_user, agent_user, db):
    epic, child = await _epic_with_child(client, auth_headers, test_project)
    # Assigned to an agent whose owner is the test user: both are told,
    # unless one of them made the change.
    from app.oxyde_models.user import OxydeUser
    await OxydeUser.objects.filter(id=agent_user.id).update(parent_user_id=test_user.id)
    assert (await client.patch(f"/api/issues/{epic['id']}", headers=auth_headers,
                               json={"assignee_id": agent_user.id})).status_code == 200
    await waiting_move.apply(child["id"], LimboType.CLOSE, None)
    assert sorted(e.recipient_user_id for e in await _entries(epic["id"])) == sorted([agent_user.id, test_user.id])


@pytest.mark.asyncio
async def test_one_open_entry_per_recipient(client, auth_headers, test_project, test_user, agent_user, db):
    epic, child = await _epic_with_child(client, auth_headers, test_project)
    await waiting_move.apply(child["id"], LimboType.CLOSE, agent_user.id)
    # Reopen and close again by intent: still one open entry.
    issue = await issue_lookup.get_by_id(child["id"])
    from app.schemas.issue import IssueUpdate
    await IssueService().update(issue, IssueUpdate(status=IssueStatus.TODO), user_id=test_user.id)
    await waiting_move.apply(child["id"], LimboType.CLOSE, agent_user.id)
    assert len(await _entries(epic["id"], resolved_at=None)) == 1


@pytest.mark.asyncio
async def test_entry_resolves_when_the_epic_closes(client, auth_headers, test_project, agent_user, db):
    epic, child = await _epic_with_child(client, auth_headers, test_project)
    await waiting_move.apply(child["id"], LimboType.CLOSE, agent_user.id)
    assert len(await _entries(epic["id"], resolved_at=None)) == 1
    assert (await client.patch(f"/api/issues/{epic['id']}", headers=auth_headers, json={"status": "done"})).status_code == 200
    assert await _entries(epic["id"], resolved_at=None) == []


@pytest.mark.asyncio
async def test_entry_resolves_when_more_work_is_added(client, auth_headers, test_project, agent_user, db):
    epic, child = await _epic_with_child(client, auth_headers, test_project)
    await waiting_move.apply(child["id"], LimboType.CLOSE, agent_user.id)
    assert len(await _entries(epic["id"], resolved_at=None)) == 1
    await _create(client, auth_headers, test_project.id, title="One more", parent_id=epic["id"])
    assert await _entries(epic["id"], resolved_at=None) == []


@pytest.mark.asyncio
async def test_a_closed_epic_is_not_asked_about(client, auth_headers, test_project, agent_user, db):
    epic, child = await _epic_with_child(client, auth_headers, test_project)
    assert (await client.patch(f"/api/issues/{epic['id']}", headers=auth_headers, json={"status": "done"})).status_code == 200
    await waiting_move.apply(child["id"], LimboType.CLOSE, agent_user.id)
    assert await _entries(epic["id"]) == []


# --- CHT-1928: two closes racing past the exists check

async def _race_setup(client, auth_headers, test_project):
    from app.oxyde_models.issue import OxydeIssue
    from app.oxyde_models.project import OxydeProject

    epic, _child = await _epic_with_child(client, auth_headers, test_project)
    parent = await OxydeIssue.objects.get(id=epic["id"])
    project = await OxydeProject.objects.get(id=test_project.id)
    return epic, parent, project


def _blind_exists_check(monkeypatch):
    """Both racers pass the service's check for a standing entry."""
    real_filter = OxydeInboxEntry.objects.filter

    class _Blind:
        async def first(self):
            return None

    def blind_filter(*args, **kwargs):
        if kwargs.get("kind") == InboxEntryKind.CHILDREN_CLOSED and "resolved_at" in kwargs:
            return _Blind()
        return real_filter(*args, **kwargs)

    monkeypatch.setattr(OxydeInboxEntry.objects, "filter", blind_filter)


def _record_announcements(monkeypatch):
    broadcast, pushed = [], []
    real_announce, real_push = InboxService.announce, InboxService.push

    async def record_announce(self, entry):
        broadcast.append(entry.id)
        await real_announce(self, entry)

    async def record_push(self, entries, actor_id):
        pushed.extend(e.id for e in entries)
        await real_push(self, entries, actor_id)

    monkeypatch.setattr(InboxService, "announce", record_announce)
    monkeypatch.setattr(InboxService, "push", record_push)
    return broadcast, pushed


@pytest.mark.asyncio
@pytest.mark.parametrize("in_transaction", [True, False])
async def test_a_racing_second_entry_is_skipped_not_raised(client, auth_headers, test_project, test_user, agent_user, monkeypatch, db, in_transaction):
    """The exists check passes for both racers; the partial unique index
    lets one through and the other is skipped, announced to nobody. In
    production the call runs after the change committed (no outer
    transaction); inside one, the savepoint keeps it writable."""
    from app.db.transactions import atomic
    from app.oxyde_models.issue import OxydeIssue

    epic, parent, project = await _race_setup(client, auth_headers, test_project)
    await tell(SubIssuesDone(parent=parent, team_id=project.team_id, by_id=agent_user.id, how="was deleted"))

    _blind_exists_check(monkeypatch)
    broadcast, pushed = _record_announcements(monkeypatch)
    if in_transaction:
        async with atomic():
            await tell(SubIssuesDone(parent=parent, team_id=project.team_id, by_id=agent_user.id, how="was deleted"))
            # The caller's transaction is still usable after the skipped insert.
            await OxydeIssue.objects.filter(id=parent.id).update(title="Still writable")
    else:
        await tell(SubIssuesDone(parent=parent, team_id=project.team_id, by_id=agent_user.id, how="was deleted"))
    monkeypatch.undo()
    assert [e.recipient_user_id for e in await _entries(epic["id"])] == [test_user.id]
    assert (broadcast, pushed) == ([], [])
    if in_transaction:
        assert (await OxydeIssue.objects.get(id=parent.id)).title == "Still writable"


@pytest.mark.asyncio
async def test_a_skipped_duplicate_keeps_the_new_entry_beside_it(client, auth_headers, test_project, test_user, agent_user, monkeypatch, db):
    """An agent assignee is new, its owner already has one: the agent's
    entry is written and announced, the owner's duplicate is skipped."""
    from app.oxyde_models.issue import OxydeIssue
    from app.oxyde_models.user import OxydeUser

    await OxydeUser.objects.filter(id=agent_user.id).update(parent_user_id=test_user.id)
    epic, parent, project = await _race_setup(client, auth_headers, test_project)
    await tell(SubIssuesDone(parent=parent, team_id=project.team_id, by_id=None, how="was deleted"))
    await OxydeIssue.objects.filter(id=parent.id).update(assignee_id=agent_user.id)
    parent = await OxydeIssue.objects.get(id=parent.id)

    _blind_exists_check(monkeypatch)
    broadcast, pushed = _record_announcements(monkeypatch)
    await tell(SubIssuesDone(parent=parent, team_id=project.team_id, by_id=None, how="was deleted"))
    monkeypatch.undo()
    entries = await _entries(epic["id"])
    assert sorted(e.recipient_user_id for e in entries) == sorted([test_user.id, agent_user.id])
    [agent_entry] = [e for e in entries if e.recipient_user_id == agent_user.id]
    assert broadcast == [agent_entry.id] and pushed == [agent_entry.id]


@pytest.mark.asyncio
async def test_another_constraint_failure_still_raises(client, auth_headers, test_project, monkeypatch, db):
    """Review 1: only the unique index is a skipped duplicate."""
    from oxyde import IntegrityError

    _epic, parent, project = await _race_setup(client, auth_headers, test_project)

    async def fk_failure(**kwargs):
        raise IntegrityError("FOREIGN KEY constraint failed")

    monkeypatch.setattr(OxydeInboxEntry.objects, "create", fk_failure)
    with pytest.raises(IntegrityError):
        await tell(SubIssuesDone(parent=parent, team_id=project.team_id, by_id=None, how="was deleted"))


@pytest.mark.asyncio
async def test_a_resolved_entry_does_not_block_a_new_one(client, auth_headers, test_project, test_user, agent_user, db):
    from datetime import datetime, timezone

    epic, child = await _epic_with_child(client, auth_headers, test_project)
    await waiting_move.apply(child["id"], LimboType.CLOSE, agent_user.id)
    await OxydeInboxEntry.objects.filter(issue_id=epic["id"]).update(resolved_at=datetime.now(timezone.utc))
    other = await _create(client, auth_headers, test_project.id, title="Another", parent_id=epic["id"])
    await waiting_move.apply(other["id"], LimboType.CLOSE, agent_user.id)
    assert len(await _entries(epic["id"])) == 2
    assert len(await _entries(epic["id"], resolved_at=None)) == 1


async def _meanwhile(monkeypatch, change, then):
    """`change()`, with `then()` begun by somebody else as soon as it has
    counted the open sub-issues, and given time to finish first if it can
    (CHT-2677)."""
    real, others = epics.open_child_count, []

    async def count(parent_id):
        found = await real(parent_id)
        if not others:
            others.append(asyncio.create_task(then()))
            await asyncio.wait(others, timeout=0.5)
        return found
    monkeypatch.setattr(epics, "open_child_count", count)
    await change()
    assert others
    await others[0]


@pytest.mark.asyncio
async def test_the_last_sub_issue_goes_while_the_old_question_is_settled(
    client, auth_headers, test_project, test_user, db, monkeypatch,
):
    """Reopened, and emptied again at once: the question stands."""
    epic, child = await _epic_with_child(client, auth_headers, test_project)
    await tell(SubIssuesDone(
        parent=await issue_lookup.get_by_id(epic["id"]), team_id=test_project.team_id, by_id=test_user.id, how="closed"))

    async def empty_it():
        await IssueService().delete(await issue_lookup.get_by_id(child["id"]), actor_id=test_user.id)
    await _meanwhile(monkeypatch, lambda: epics.settle_children_closed(epic["id"], only_if_reopened=True), empty_it)

    assert len(await _entries(epic["id"], resolved_at=None)) == 1


@pytest.mark.asyncio
async def test_a_sub_issue_comes_while_the_question_is_asked(
    client, auth_headers, test_project, test_user, db, monkeypatch,
):
    epic, child = await _epic_with_child(client, auth_headers, test_project)

    async def one_more():
        await _create(client, auth_headers, test_project.id, title="One more", parent_id=epic["id"])
    async def delete():
        await IssueService().delete(await issue_lookup.get_by_id(child["id"]), actor_id=test_user.id)
    await _meanwhile(monkeypatch, delete, one_more)

    assert await _entries(epic["id"], resolved_at=None) == []


@pytest.mark.asyncio
async def test_a_parent_reopened_as_its_close_settles_is_asked_about_again(
    client, auth_headers, test_project, test_user, db, monkeypatch,
):
    epic, child = await _epic_with_child(client, auth_headers, test_project)
    await client.delete(f"/api/issues/{child['id']}", headers=auth_headers)
    assert len(await _entries(epic["id"], resolved_at=None)) == 1
    path, look = f"/api/issues/{epic['id']}", InboxService.has_unresolved_children_closed

    async def then_reopen(self, issue_id):
        found = await look(self, issue_id)
        monkeypatch.setattr(InboxService, "has_unresolved_children_closed", look)
        assert (await client.patch(path, headers=auth_headers, json={"status": "todo"})).status_code == 200
        more = await _create(client, auth_headers, test_project.id, title="One more", parent_id=epic["id"])
        await client.delete(f"/api/issues/{more['id']}", headers=auth_headers)
        return found
    monkeypatch.setattr(InboxService, "has_unresolved_children_closed", then_reopen)
    assert (await client.patch(path, headers=auth_headers, json={"status": "done"})).status_code == 200

    assert len(await _entries(epic["id"], resolved_at=None)) == 1
