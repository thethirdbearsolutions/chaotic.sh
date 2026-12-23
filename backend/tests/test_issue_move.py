"""Moving an issue, and its descendants, to another project (CHT-2106, CHT-2107)."""
import pytest

from app.enums import ActivityType, IssueRelationType
from app.oxyde_models.issue import (
    OxydeIssue, OxydeIssueActivity, OxydeIssueComment, OxydeIssueRelation, OxydeTicketLimbo,
)
from app.oxyde_models.issue_alias import OxydeIssueAlias
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.team import OxydeTeam, OxydeTeamMember
from app.enums import TeamRole

pytestmark = pytest.mark.asyncio


async def _mk(client, headers, project, title, **body):
    r = await client.post(f"/api/projects/{project.id}/issues", headers=headers, json={"title": title, **body})
    assert r.status_code in (200, 201), r.text
    return r.json()


async def _move(client, headers, issue_id, project_id, **body):
    return await client.post(
        f"/api/issues/{issue_id}/move", headers=headers, json={"project_id": project_id, **body},
    )


@pytest.fixture
async def target(db, test_team):
    return await OxydeProject.objects.create(
        team_id=test_team.id, name="Ops", key="OPS", estimate_scale="POWERS_OF_2",
    )


async def _three_level_epic(client, headers, project):
    epic = await _mk(client, headers, project, "Epic", issue_type="epic")
    child = await _mk(client, headers, project, "Child", parent_id=epic["id"])
    grandchild = await _mk(client, headers, project, "Grandchild", parent_id=child["id"])
    return epic, child, grandchild


async def test_moves_a_three_level_epic_and_old_identifiers_resolve(client, auth_headers, test_project, target):
    await _mk(client, auth_headers, target, "Already there")  # OPS-1
    epic, child, grandchild = await _three_level_epic(client, auth_headers, test_project)

    r = await _move(client, auth_headers, epic["id"], target.id, with_children=True)

    assert r.status_code == 200, r.text
    body = r.json()
    assert body["dry_run"] is False
    assert [(m["old"], m["new"]) for m in body["moved"]] == [
        (epic["identifier"], "OPS-2"), (child["identifier"], "OPS-3"), (grandchild["identifier"], "OPS-4"),
    ]
    for old, new in [(epic["identifier"], "OPS-2"), (grandchild["identifier"], "OPS-4")]:
        got = await client.get(f"/api/issues/identifier/{old}", headers=auth_headers)
        assert got.status_code == 200, got.text
        assert got.json()["identifier"] == new
        assert got.json()["project_id"] == target.id
    # The tree is intact in the target.
    moved_child = await OxydeIssue.objects.get(id=child["id"])
    assert moved_child.parent_id == epic["id"]
    assert moved_child.project_id == target.id
    activity = await OxydeIssueActivity.objects.filter(issue_id=epic["id"], activity_type=ActivityType.MOVED).first()
    assert (activity.old_value, activity.new_value) == (epic["identifier"], "OPS-2")


async def test_old_number_is_never_reused(client, auth_headers, test_project, target):
    a = await _mk(client, auth_headers, test_project, "A")
    b = await _mk(client, auth_headers, test_project, "B")  # the project's highest number
    assert (await _move(client, auth_headers, b["id"], target.id)).status_code == 200

    c = await _mk(client, auth_headers, test_project, "C")

    assert c["identifier"] != b["identifier"]
    assert c["number"] == b["number"] + 1
    assert a["identifier"] != c["identifier"]


async def test_moving_back_and_forth_keeps_every_old_identifier(client, auth_headers, test_project, target):
    a = await _mk(client, auth_headers, test_project, "A")
    first = (await _move(client, auth_headers, a["id"], target.id)).json()["moved"][0]["new"]
    back = await _move(client, auth_headers, a["id"], test_project.id)
    assert back.status_code == 200, back.text
    final = back.json()["moved"][0]["new"]
    assert final not in (a["identifier"], first)
    for ident in (a["identifier"], first, final):
        got = await client.get(f"/api/issues/identifier/{ident}", headers=auth_headers)
        assert got.json()["identifier"] == final


async def test_dry_run_writes_nothing(client, auth_headers, test_project, target):
    a = await _mk(client, auth_headers, test_project, "A")

    r = await _move(client, auth_headers, a["id"], target.id, dry_run=True)

    assert r.status_code == 200, r.text
    assert r.json()["dry_run"] is True
    assert r.json()["moved"][0]["new"] == "OPS-1"
    issue = await OxydeIssue.objects.get(id=a["id"])
    assert issue.identifier == a["identifier"]
    assert not await OxydeIssueAlias.objects.filter(issue_id=a["id"]).exists()


async def test_children_must_come_along_or_stay_by_choice(client, auth_headers, test_project, target):
    epic, child, _ = await _three_level_epic(client, auth_headers, test_project)

    r = await _move(client, auth_headers, epic["id"], target.id)

    assert r.status_code == 400
    assert "sub-issues" in r.json()["detail"]
    assert (await OxydeIssue.objects.get(id=epic["id"])).project_id == test_project.id


async def test_parent_left_behind_is_detached_and_reported(client, auth_headers, test_project, target):
    epic = await _mk(client, auth_headers, test_project, "Epic", issue_type="epic")
    child = await _mk(client, auth_headers, test_project, "Child", parent_id=epic["id"])

    r = await _move(client, auth_headers, child["id"], target.id)

    assert r.status_code == 200, r.text
    assert r.json()["detached_parent"] == epic["identifier"]
    assert (await OxydeIssue.objects.get(id=child["id"])).parent_id is None


async def test_data_travels_and_mappings_are_reported(client, auth_headers, test_project, target, test_sprint, test_user):
    other = await _mk(client, auth_headers, test_project, "Stays behind")
    a = await _mk(client, auth_headers, test_project, "A", estimate=3, sprint_id=test_sprint.id)
    await client.post(f"/api/issues/{a['id']}/comments", headers=auth_headers, json={"content": "hello"})
    rel = await client.post(
        f"/api/issues/{a['id']}/relations", headers=auth_headers,
        json={"related_issue_id": other["id"], "relation_type": "blocks"},
    )
    assert rel.status_code == 201, rel.text
    await OxydeTicketLimbo.objects.create(issue_id=a["id"], limbo_type="CLOSE", requested_by_id=test_user.id)

    r = await _move(client, auth_headers, a["id"], target.id)

    assert r.status_code == 200, r.text
    body = r.json()
    assert body["removed_from_sprint"] == [a["identifier"]]
    assert body["canceled_intents"] == [a["identifier"]]
    assert len(body["warnings"]) == 1 and body["warnings"][0].startswith(f"{a['identifier']}:")
    moved = await OxydeIssue.objects.get(id=a["id"])
    assert moved.sprint_id is None and moved.estimate == 3
    assert await OxydeIssueComment.objects.filter(issue_id=a["id"]).count() == 1
    relation = await OxydeIssueRelation.objects.filter(issue_id=a["id"], related_issue_id=other["id"]).first()
    assert IssueRelationType(relation.relation_type) == IssueRelationType.BLOCKS
    assert not await OxydeTicketLimbo.objects.filter(issue_id=a["id"], cleared_at=None).exists()


async def test_old_identifier_in_text_still_links(client, auth_headers, test_project, target):
    a = await _mk(client, auth_headers, test_project, "A")
    await _move(client, auth_headers, a["id"], target.id)

    b = await _mk(client, auth_headers, test_project, "B", description=f"follows {a['identifier']}")

    assert await OxydeIssueRelation.objects.filter(issue_id=b["id"], related_issue_id=a["id"]).exists()


async def test_refuses_same_project_and_other_team(client, auth_headers, test_project, test_user):
    a = await _mk(client, auth_headers, test_project, "A")
    assert (await _move(client, auth_headers, a["id"], test_project.id)).status_code == 400

    other_team = await OxydeTeam.objects.create(name="Other", key="OTH")
    await OxydeTeamMember.objects.create(team_id=other_team.id, user_id=test_user.id, role=TeamRole.OWNER)
    elsewhere = await OxydeProject.objects.create(team_id=other_team.id, name="App", key="APP")
    r = await _move(client, auth_headers, a["id"], elsewhere.id)
    assert r.status_code == 400
    assert (await OxydeIssue.objects.get(id=a["id"])).project_id == test_project.id


async def test_failed_move_changes_nothing(client, auth_headers, test_project, target, monkeypatch):
    epic, child, grandchild = await _three_level_epic(client, auth_headers, test_project)
    from app.services import issue_move_service

    calls = {"n": 0}
    real_create = OxydeIssueActivity.objects.create

    async def flaky_create(**kw):
        calls["n"] += 1
        if kw.get("activity_type") == ActivityType.MOVED and calls["n"] > 2:
            raise RuntimeError("boom")
        return await real_create(**kw)

    monkeypatch.setattr(issue_move_service.OxydeIssueActivity.objects, "create", flaky_create)
    with pytest.raises(RuntimeError):
        await _move(client, auth_headers, epic["id"], target.id, with_children=True)

    for issue in (epic, child, grandchild):
        row = await OxydeIssue.objects.get(id=issue["id"])
        assert (row.identifier, row.project_id) == (issue["identifier"], test_project.id)
    assert not await OxydeIssueAlias.objects.filter(issue_id__in=[epic["id"], child["id"]]).exists()


async def test_deleting_a_moved_issue_frees_nothing_it_still_names(client, auth_headers, test_project, target):
    a = await _mk(client, auth_headers, test_project, "A")
    await _move(client, auth_headers, a["id"], target.id)

    assert (await client.delete(f"/api/issues/{a['id']}", headers=auth_headers)).status_code == 204

    assert not await OxydeIssueAlias.objects.filter(issue_id=a["id"]).exists()
    got = await client.get(f"/api/issues/identifier/{a['identifier']}", headers=auth_headers)
    assert got.status_code == 404


async def test_a_number_taken_mid_move_is_retried(client, auth_headers, test_project, target, monkeypatch):
    await _mk(client, auth_headers, target, "Already there")  # OPS-1
    a = await _mk(client, auth_headers, test_project, "A")
    from app.services import issue_move_service

    real = issue_move_service.next_free_number
    calls = {"n": 0}

    async def stale(project_id, key):
        calls["n"] += 1
        return 1 if calls["n"] == 1 else await real(project_id, key)

    monkeypatch.setattr(issue_move_service, "next_free_number", stale)
    r = await _move(client, auth_headers, a["id"], target.id)

    assert r.status_code == 200, r.text
    assert r.json()["moved"][0]["new"] == "OPS-2"
    assert calls["n"] == 2
    assert await OxydeIssueAlias.objects.filter(issue_id=a["id"]).count() == 1


async def test_numbers_are_kept_per_key_across_teams_and_recreated_projects(client, auth_headers, test_project, target):
    # An old identifier outlives the project that gave it out.
    a = await _mk(client, auth_headers, target, "A")  # OPS-1
    assert (await _move(client, auth_headers, a["id"], test_project.id)).status_code == 200
    await OxydeProject.objects.filter(id=target.id).delete()
    again = await OxydeProject.objects.create(team_id=target.team_id, name="Ops", key="OPS")

    b = await _mk(client, auth_headers, again, "B")

    assert b["identifier"] == "OPS-2"
    assert (await _move(client, auth_headers, b["id"], test_project.id)).status_code == 200


async def test_canceled_intents_settle_their_decision_entries(client, auth_headers, test_project, target, test_user):
    from app.enums import InboxEntryKind
    from app.oxyde_models.inbox import OxydeInboxEntry

    a = await _mk(client, auth_headers, test_project, "A")
    await OxydeTicketLimbo.objects.create(issue_id=a["id"], limbo_type="CLOSE", requested_by_id=test_user.id)
    entry = await OxydeInboxEntry.objects.create(
        recipient_user_id=test_user.id, kind=InboxEntryKind.GATE_PENDING, team_id=test_project.team_id,
        project_id=test_project.id, issue_id=a["id"], title="approve",
    )

    assert (await _move(client, auth_headers, a["id"], target.id)).status_code == 200

    settled = await OxydeInboxEntry.objects.get(id=entry.id)
    assert settled.resolved_at is not None
    assert settled.project_id == target.id


async def test_a_start_left_over_in_the_old_project_does_not_follow(client, auth_headers, test_project, target, test_user):
    """CHT-2537: its rituals were the old project's."""
    a = await _mk(client, auth_headers, test_project, "A")
    left = await OxydeTicketLimbo.objects.create(
        issue_id=a["id"], limbo_type="CLAIM", requested_by_id=test_user.id, move_due=True,
        cleared_at="2026-01-01T00:00:00+00:00")
    assert (await _move(client, auth_headers, a["id"], target.id)).status_code == 200
    assert (await OxydeTicketLimbo.objects.get(id=left.id)).move_due is False


async def test_a_default_epic_does_not_move(client, auth_headers, test_project, target):
    epic = await _mk(client, auth_headers, test_project, "Epic", issue_type="epic")
    await OxydeProject.objects.filter(id=test_project.id).update(default_epic_id=epic["id"])

    for dry_run in (True, False):
        r = await _move(client, auth_headers, epic["id"], target.id, dry_run=dry_run)
        assert r.status_code == 400
        assert "default epic" in r.json()["detail"]
    assert (await OxydeIssue.objects.get(id=epic["id"])).project_id == test_project.id


async def test_a_unique_violation_on_update_is_retried(client, auth_headers, test_project, target, monkeypatch):
    a = await _mk(client, auth_headers, test_project, "A")
    from app.services import issue_move_service

    real_filter = OxydeIssue.objects.filter
    calls = {"n": 0}

    class Flaky:
        def __init__(self, qs):
            self.qs = qs

        def __getattr__(self, name):
            return getattr(self.qs, name)

        async def update(self, **kw):
            if "identifier" in kw:
                calls["n"] += 1
                if calls["n"] == 1:
                    raise RuntimeError("UNIQUE constraint failed: issues.identifier")
            return await self.qs.update(**kw)

    monkeypatch.setattr(issue_move_service.OxydeIssue.objects, "filter", lambda **kw: Flaky(real_filter(**kw)) if set(kw) == {"id"} else real_filter(**kw))
    r = await _move(client, auth_headers, a["id"], target.id)

    assert r.status_code == 200, r.text
    assert calls["n"] == 2
    assert await OxydeIssueAlias.objects.filter(issue_id=a["id"]).count() == 1


# CHT-2128: what was planned is re-read inside the write transaction.


async def _during_the_move(monkeypatch, action):
    """Run ``action`` after the move is planned and before it writes, the
    way a concurrent request would land."""
    from app.services import issue_move_service

    real = issue_move_service.next_free_number

    async def racing(project_id, key):
        await action()
        return await real(project_id, key)
    monkeypatch.setattr(issue_move_service, "next_free_number", racing)


async def test_a_child_created_during_the_move_refuses_it(client, auth_headers, test_project, target, monkeypatch):
    epic, child, _ = await _three_level_epic(client, auth_headers, test_project)

    async def add_child():
        await _mk(client, auth_headers, test_project, "Late child", parent_id=epic["id"])
    await _during_the_move(monkeypatch, add_child)

    r = await _move(client, auth_headers, epic["id"], target.id, with_children=True)

    assert r.status_code == 400, r.text
    assert "sub-issues changed while it was being moved" in r.json()["detail"]
    # Nothing moved.
    assert (await OxydeIssue.objects.get(id=epic["id"])).project_id == test_project.id
    assert (await OxydeIssue.objects.get(id=child["id"])).project_id == test_project.id
    assert not await OxydeIssueAlias.objects.filter(issue_id=epic["id"]).exists()


async def test_a_child_added_to_a_childless_issue_during_the_move_refuses_it(
    client, auth_headers, test_project, target, monkeypatch,
):
    lone = await _mk(client, auth_headers, test_project, "Lone")

    async def add_child():
        await _mk(client, auth_headers, test_project, "Late child", parent_id=lone["id"])
    await _during_the_move(monkeypatch, add_child)

    r = await _move(client, auth_headers, lone["id"], target.id)

    assert r.status_code == 400, r.text
    assert "was given sub-issues while it was being moved" in r.json()["detail"]
    assert (await OxydeIssue.objects.get(id=lone["id"])).project_id == test_project.id


async def test_a_concurrent_move_of_the_same_issue_is_a_400_not_a_500(
    client, auth_headers, test_project, target, test_team, monkeypatch,
):
    lone = await _mk(client, auth_headers, test_project, "Lone")
    third = await OxydeProject.objects.create(team_id=test_team.id, name="Third", key="THR")
    raced = {"done": False}

    async def move_elsewhere_first():
        if raced["done"]:
            return
        raced["done"] = True
        monkeypatch.undo()  # the racing move itself runs unhindered
        other = await _move(client, auth_headers, lone["id"], third.id)
        assert other.status_code == 200, other.text
    await _during_the_move(monkeypatch, move_elsewhere_first)

    r = await _move(client, auth_headers, lone["id"], target.id)

    assert r.status_code == 400, r.text
    assert "was moved by someone else while this move ran" in r.json()["detail"]
    assert (await OxydeIssue.objects.get(id=lone["id"])).project_id == third.id


async def test_a_child_created_under_a_parent_moved_meanwhile_is_refused(
    client, auth_headers, test_project, target, monkeypatch,
):
    """The create side of the race (private loop): the parent's project was
    checked, then the parent moved before the insert. The create
    re-checks under the writer lock and refuses (CHT-2128)."""
    from app.services import issue_pointers

    epic = await _mk(client, auth_headers, test_project, "Epic", issue_type="epic")
    real = issue_pointers.parent

    async def then_move(*args, **kwargs):
        await real(*args, **kwargs)
        await OxydeIssue.objects.filter(id=epic["id"]).update(project_id=target.id)
    monkeypatch.setattr(issue_pointers, "parent", then_move)

    r = await client.post(
        f"/api/projects/{test_project.id}/issues", headers=auth_headers,
        json={"title": "Late child", "parent_id": epic["id"]},
    )

    assert r.status_code == 400, r.text
    assert "Parent issue does not belong to this project" in r.json()["detail"]
    assert not await OxydeIssue.objects.filter(parent_id=epic["id"]).exists()


async def test_a_tree_already_split_across_projects_can_still_be_moved(
    client, auth_headers, test_project, target,
):
    """A child left in another project (before CHT-2128) must not make the
    tree unmovable: moving it reunites it (PR #676 review I1)."""
    epic, child, _ = await _three_level_epic(client, auth_headers, test_project)
    await OxydeIssue.objects.filter(id=epic["id"]).update(project_id=target.id)

    r = await _move(client, auth_headers, epic["id"], test_project.id, with_children=True)

    assert r.status_code == 200, r.text
    assert (await OxydeIssue.objects.get(id=child["id"])).project_id == test_project.id


async def test_reparenting_under_a_parent_moved_meanwhile_is_refused(
    client, auth_headers, test_project, target, monkeypatch,
):
    """PATCH parent_id re-checks the parent's project under the writer
    lock (PR #676 review I2)."""
    from app.services import issue_pointers

    epic = await _mk(client, auth_headers, test_project, "Epic", issue_type="epic")
    lone = await _mk(client, auth_headers, test_project, "Lone")
    real = issue_pointers.parent

    async def then_move(*args, **kwargs):
        await real(*args, **kwargs)
        await OxydeIssue.objects.filter(id=epic["id"]).update(project_id=target.id)
    monkeypatch.setattr(issue_pointers, "parent", then_move)

    r = await client.patch(f"/api/issues/{lone['id']}", headers=auth_headers, json={"parent_id": epic["id"]})

    assert r.status_code == 400, r.text
    assert "Parent issue does not belong to this project" in r.json()["detail"]
    assert (await OxydeIssue.objects.get(id=lone["id"])).parent_id is None


async def test_two_tickets_put_under_each_other_at_once_close_no_loop(
    client, auth_headers, test_project, monkeypatch,
):
    """Each passes the check alone; the second to write is refused (CHT-2490)."""
    from app.services import issue_pointers

    a, b = [await _mk(client, auth_headers, test_project, title) for title in ("A", "B")]
    real = issue_pointers.parent

    async def then_the_other(*args, **kwargs):
        await real(*args, **kwargs)
        monkeypatch.setattr(issue_pointers, "parent", real)
        r = await client.patch(f"/api/issues/{b['id']}", headers=auth_headers, json={"parent_id": a["id"]})
        assert r.status_code == 200, r.text
    monkeypatch.setattr(issue_pointers, "parent", then_the_other)

    r = await client.patch(
        f"/api/issues/{a['id']}", headers=auth_headers, json={"parent_id": b["id"], "title": "Renamed"})

    assert r.status_code == 400, r.text
    assert "would create a cycle" in r.json()["detail"]
    row = await OxydeIssue.objects.get(id=a["id"])
    assert (row.parent_id, row.title) == (None, "A")


async def test_a_ticket_goes_under_no_chain_deeper_than_the_walk(
    client, auth_headers, test_project, monkeypatch,
):
    """A loop already there, or a chain too long to look through, is refused."""
    from app.services import issue_pointers

    monkeypatch.setattr(issue_pointers, "PARENT_WALK_LIMIT", 2)
    chain = [await _mk(client, auth_headers, test_project, "0")]
    for n in range(1, 4):
        chain.append(await _mk(client, auth_headers, test_project, str(n), parent_id=chain[-1]["id"]))
    lone = await _mk(client, auth_headers, test_project, "Lone")

    async def put_under(ticket):
        return await client.patch(
            f"/api/issues/{lone['id']}", headers=auth_headers, json={"parent_id": ticket["id"]})

    assert (await put_under(chain[2])).status_code == 200
    refused = await put_under(chain[3])
    assert (refused.status_code, refused.json()["detail"]) == (
        400, "Parent chain too deep (possible pre-existing cycle)")


async def test_a_ticket_with_two_bad_pointers_is_refused_for_its_assignee(
    client, auth_headers, test_issue,
):
    """The same order for a change as for a new ticket (CHT-2490)."""
    r = await client.patch(
        f"/api/issues/{test_issue.id}", headers=auth_headers, json={"assignee_id": "x", "owner_id": "x"})

    assert (r.status_code, r.json()["detail"]) == (400, "Assignee not found")


async def test_a_sprint_labels_or_parent_need_somebody_asking(test_issue):
    from app.schemas.issue import IssueUpdate
    from app.services.issue_service import IssueService

    with pytest.raises(TypeError, match="say whose request this is"):
        await IssueService().update(test_issue, IssueUpdate(sprint_id="x"))
    with pytest.raises(TypeError, match="say whose request this is"):
        await IssueService().batch_update([test_issue], {}, add_label_ids=["x"])


async def test_a_root_given_a_parent_during_the_move_refuses_it(
    client, auth_headers, test_project, target, monkeypatch,
):
    lone = await _mk(client, auth_headers, test_project, "Lone")
    epic = await _mk(client, auth_headers, test_project, "Epic", issue_type="epic")

    async def give_parent():
        await OxydeIssue.objects.filter(id=lone["id"]).update(parent_id=epic["id"])
    await _during_the_move(monkeypatch, give_parent)

    r = await _move(client, auth_headers, lone["id"], target.id)

    assert r.status_code == 400, r.text
    assert "parent changed while it was being moved" in r.json()["detail"]


async def test_a_claim_started_during_the_move_refuses_it(
    client, auth_headers, test_project, target, test_user, monkeypatch,
):
    lone = await _mk(client, auth_headers, test_project, "Lone")

    async def open_intent():
        await OxydeTicketLimbo.objects.create(issue_id=lone["id"], limbo_type="CLAIM", requested_by_id=test_user.id)
    await _during_the_move(monkeypatch, open_intent)

    r = await _move(client, auth_headers, lone["id"], target.id)

    assert r.status_code == 400, r.text
    assert "A claim or close started" in r.json()["detail"]
async def test_a_moved_issues_old_sprint_is_unnamed_to_who_cannot_see_its_project(
    client, auth_headers, test_project, target, test_sprint, test_team,
):
    """CHT-2131: the REMOVED_FROM_SPRINT activity names a sprint of the
    project the issue left. A caller who sees only the new project gets
    no sprint name; one who sees both still does."""
    from app.oxyde_models.user import OxydeUser
    from app.utils.security import create_access_token

    a = await _mk(client, auth_headers, test_project, "A", sprint_id=test_sprint.id)
    r = await _move(client, auth_headers, a["id"], target.id)
    assert r.status_code == 200, r.text

    def sprint_rows(rows):
        return [row for row in rows if row["activity_type"] in ("moved_to_sprint", "removed_from_sprint")]

    owner_rows = (await client.get(f"/api/issues/{a['id']}/activities", headers=auth_headers)).json()
    assert {row["sprint_name"] for row in sprint_rows(owner_rows)} == {test_sprint.name}

    agent = await OxydeUser.objects.create(
        email="ops-only@example.com", hashed_password="x", name="Ops only", is_agent=True,
        agent_team_id=test_team.id, agent_project_id=target.id,
    )
    headers = {"Authorization": f"Bearer {create_access_token(data={'sub': agent.id})}"}

    rows = (await client.get(f"/api/issues/{a['id']}/activities", headers=headers)).json()
    assert sprint_rows(rows), rows
    assert {row["sprint_name"] for row in sprint_rows(rows)} == {None}

    feed = await client.get(
        "/api/issues/activities", headers=headers, params={"team_id": test_team.id, "project_id": target.id},
    )
    assert feed.status_code == 200, feed.text
    assert sprint_rows(feed.json())
    assert {row["sprint_name"] for row in sprint_rows(feed.json())} == {None}


async def test_only_the_unseen_projects_sprint_loses_its_name(
    client, auth_headers, test_project, target, test_sprint, test_team,
):
    """A page mixing the old project's sprint (moved_to and removed_from)
    with one of the new project's: only the old one is unnamed, and the
    epic overview drops the old sprint it closed in (CHT-2131 review)."""
    from app.oxyde_models.sprint import OxydeSprint
    from app.oxyde_models.user import OxydeUser
    from app.utils.security import create_access_token

    epic = await _mk(client, auth_headers, test_project, "Epic", issue_type="epic")
    a = await _mk(client, auth_headers, test_project, "A", sprint_id=test_sprint.id, parent_id=epic["id"])
    done = await client.patch(f"/api/issues/{a['id']}", headers={**auth_headers, "X-Chaotic-Interactive": "1"},
                              json={"status": "done"})
    assert done.status_code == 200, done.text
    # The charge a close in the old project's sprint leaves behind.
    from app.oxyde_models.issue import OxydeBudgetTransaction
    await OxydeBudgetTransaction.objects.create(
        sprint_id=test_sprint.id, issue_id=a["id"], points=1,
        issue_identifier=a["identifier"], issue_title="A", sprint_name=test_sprint.name,
    )
    r = await _move(client, auth_headers, epic["id"], target.id, with_children=True)
    assert r.status_code == 200, r.text
    new_sprint = await OxydeSprint.objects.create(project_id=target.id, name="Ops sprint", status="PLANNED")
    moved = await client.patch(f"/api/issues/{a['id']}", headers=auth_headers, json={"sprint_id": new_sprint.id})
    assert moved.status_code == 200, moved.text

    agent = await OxydeUser.objects.create(
        email="ops-only2@example.com", hashed_password="x", name="Ops only", is_agent=True,
        agent_team_id=test_team.id, agent_project_id=target.id,
    )
    headers = {"Authorization": f"Bearer {create_access_token(data={'sub': agent.id})}"}
    rows = (await client.get(f"/api/issues/{a['id']}/activities", headers=headers)).json()
    named = {(row["activity_type"], row["sprint_name"]) for row in rows
             if row["activity_type"] in ("moved_to_sprint", "removed_from_sprint")}
    assert ("moved_to_sprint", "Ops sprint") in named
    assert ("removed_from_sprint", None) in named
    assert test_sprint.name not in {n for _, n in named}

    overview = await client.get(f"/api/issues/{epic['id']}/epic-overview", headers=headers)
    assert overview.status_code == 200, overview.text
    assert overview.json()["tickets"], overview.json()
    closed = [t["closed_in"] for t in overview.json()["tickets"] if t["id"] == a["id"]]
    assert closed == [None]
    # The owner sees both projects: the old project's sprint it closed in
    # (whichever was active then) is still named.
    owner = await client.get(f"/api/issues/{epic['id']}/epic-overview", headers=auth_headers)
    (owner_closed,) = [t["closed_in"] for t in owner.json()["tickets"] if t["id"] == a["id"]]
    assert owner_closed == {"id": test_sprint.id, "name": test_sprint.name}


async def _where(client, headers, scope, where):
    return await client.get(f"/api/{scope}/issues/query", params={"where": where}, headers=headers)


async def test_query_filters_resolve_old_identifiers(client, auth_headers, test_project, target, test_team):
    """parent=, the relation fields and identifier= take an identifier an
    issue had before it moved, as every other lookup does (CHT-2127)."""
    epic = await _mk(client, auth_headers, test_project, "Epic", issue_type="epic")
    child = await _mk(client, auth_headers, test_project, "Child", parent_id=epic["id"])
    blocked = await _mk(client, auth_headers, test_project, "Blocked")
    r = await client.post(f"/api/issues/{epic['id']}/relations", headers=auth_headers,
                          json={"related_issue_id": blocked["id"], "relation_type": "blocks"})
    assert r.status_code in (200, 201), r.text
    old = epic["identifier"]
    assert (await _move(client, auth_headers, epic["id"], target.id, with_children=True)).status_code == 200

    team = f"teams/{test_team.id}"
    for where, titles in [
        (f"parent={old}", {"Child"}),
        (f"blocked_by={old}", {"Blocked"}),
        (f"identifier={old}", {"Epic"}),
        (f"identifier={old.lower()},{child['identifier']}", {"Epic", "Child"}),
    ]:
        r = await _where(client, auth_headers, team, where)
        assert r.status_code == 200, (where, r.text)
        assert {i["title"] for i in r.json()["issues"]} == titles, where
    r = await _where(client, auth_headers, team, f"identifier!={old}")
    assert r.status_code == 200, r.text
    assert "Epic" not in {i["title"] for i in r.json()["issues"]}
    # A name that never existed is still an error.
    r = await _where(client, auth_headers, team, f"parent={test_project.key}-999")
    assert r.status_code == 400 and "no issue" in r.text


async def test_an_old_identifier_does_not_reach_an_issue_moved_out_of_reach(client, auth_headers, test_project, target, test_team):
    """The scope is the issue's project now, not the alias's: an agent
    confined to the old project cannot name the moved issue by its old
    identifier, and is answered as for an issue that never existed."""
    from app.oxyde_models.user import OxydeUser
    from app.utils.security import create_access_token

    moved = await _mk(client, auth_headers, test_project, "Moved")
    await _mk(client, auth_headers, test_project, "Child", parent_id=moved["id"])
    old = moved["identifier"]
    assert (await _move(client, auth_headers, moved["id"], target.id, with_children=True)).status_code == 200
    agent = await OxydeUser.objects.create(
        email="scoped-move@example.com", hashed_password="x", name="ScopedMove", is_agent=True,
        agent_team_id=test_team.id, agent_project_id=test_project.id,
    )
    headers = {"Authorization": f"Bearer {create_access_token(data={'sub': agent.id})}"}

    r = await _where(client, headers, f"projects/{test_project.id}", f"parent={old}")
    assert r.status_code == 400 and f"no issue {old}" in r.text
    missing = await _where(client, headers, f"projects/{test_project.id}", f"parent={test_project.key}-999")
    assert missing.status_code == 400
    # The team-wide member still reaches it.
    r = await _where(client, auth_headers, f"teams/{test_team.id}", f"parent={old}")
    assert r.status_code == 200 and {i["title"] for i in r.json()["issues"]} == {"Child"}


async def test_blocks_related_and_a_twice_moved_issue_resolve(client, auth_headers, test_project, target, test_team):
    """blocks= and related= take an old identifier too, and an issue moved
    twice answers to both of its old identifiers (PR #692 review)."""
    a = await _mk(client, auth_headers, test_project, "A")
    b = await _mk(client, auth_headers, test_project, "B")
    c = await _mk(client, auth_headers, test_project, "C")
    for src, dst, kind in [(a, b, "blocks"), (c, b, "relates_to")]:
        r = await client.post(f"/api/issues/{src['id']}/relations", headers=auth_headers,
                              json={"related_issue_id": dst["id"], "relation_type": kind})
        assert r.status_code in (200, 201), r.text
    first_old = b["identifier"]
    r = await _move(client, auth_headers, b["id"], target.id)
    assert r.status_code == 200, r.text
    second_old = r.json()["moved"][0]["new"]
    assert (await _move(client, auth_headers, b["id"], test_project.id)).status_code == 200

    team = f"teams/{test_team.id}"
    for where, titles in [
        (f"blocks={first_old}", {"A"}),
        (f"blocks={second_old}", {"A"}),
        (f"related={first_old}", {"C"}),
        (f"identifier={first_old},{second_old}", {"B"}),
    ]:
        r = await _where(client, auth_headers, team, where)
        assert r.status_code == 200, (where, r.text)
        assert {i["title"] for i in r.json()["issues"]} == titles, where


async def test_a_move_does_not_reuse_a_deleted_number(client, auth_headers, test_project, target):
    """PR #714 review I1: a move numbered past live issues and old
    identifiers only, so after OPS-2 was deleted a move into OPS took
    OPS-2 again (CHT-2181)."""
    await _mk(client, auth_headers, target, "one")
    two = await _mk(client, auth_headers, target, "two")
    r = await client.delete(f"/api/issues/{two['id']}", headers=auth_headers)
    assert r.status_code in (200, 204), r.text
    mine = await _mk(client, auth_headers, test_project, "moving")

    r = await _move(client, auth_headers, mine["id"], target.id)
    assert r.status_code == 200, r.text
    assert (await OxydeIssue.objects.get(id=mine["id"])).identifier == "OPS-3"


async def test_a_move_never_lowers_the_counter(client, auth_headers, test_project, target, monkeypatch):
    """PR #714 review I2: the move set the counter from a target row read
    before it, so a create that bumped the counter meanwhile was undone,
    and the next create reused a deleted number."""
    await _mk(client, auth_headers, target, "one")
    mine = await _mk(client, auth_headers, test_project, "moving")

    async def bump():
        # A create and a delete land between planning and writing.
        extra = await _mk(client, auth_headers, target, "racing")
        await client.delete(f"/api/issues/{extra['id']}", headers=auth_headers)
    await _during_the_move(monkeypatch, bump)

    r = await _move(client, auth_headers, mine["id"], target.id)
    assert r.status_code == 200, r.text
    moved = (await OxydeIssue.objects.get(id=mine["id"])).identifier
    after = await _mk(client, auth_headers, target, "after")
    numbers = {"OPS-1", moved, after["identifier"]}
    assert len(numbers) == 3 and "OPS-2" not in numbers  # OPS-2 was the deleted racer
