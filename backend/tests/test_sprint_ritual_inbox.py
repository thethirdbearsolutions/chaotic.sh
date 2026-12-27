"""Sprint ritual inbox entries (CHT-2032).

A sprint in limbo puts what waits on an admin in the admins' inboxes: a
GATE sprint ritual at once, a REVIEW one once attested. Approving, signing
off or leaving limbo settles them. The API offers the sprint-level call
as the entry's approve action, and archived entries still waiting come
back with include_archived.
"""
from datetime import datetime, timezone

import pytest
import pytest_asyncio

from app.db.transactions import on_commit
from app.enums import (
    ApprovalMode, InboxActionKind, InboxEntryKind, RitualTrigger, SelectionMode, SprintStatus, TeamRole,
)
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.ritual import OxydeRitual, OxydeRitualGroup
from app.oxyde_models.sprint import OxydeSprint
from app.oxyde_models.team import OxydeTeamMember
from app.schemas.ritual import RitualCreate, RitualGroupUpdate, RitualUpdate
from app.services import sprint_rotation
from app.services.notices import SprintWaitsOn, tell
from app.services.inbox_service import InboxService
from app.services.project_service import ProjectService
from app.services.ritual_service import RitualService
from app.services.sprint_service import SprintService


@pytest.fixture
async def active_sprint(db, test_project):
    return await OxydeSprint.objects.create(
        project_id=test_project.id, name="Sprint 12", status=SprintStatus.ACTIVE,
    )


async def _ritual(project, name, mode, **kw):
    return await OxydeRitual.objects.create(
        project_id=project.id, name=name, prompt=f"{name}: what it asks",
        trigger=RitualTrigger.EVERY_SPRINT, approval_mode=mode, **kw,
    )


async def _entries(**filters):
    return await OxydeInboxEntry.objects.filter(kind=InboxEntryKind.SPRINT_RITUAL, **filters).all()


@pytest.mark.asyncio
class TestWritten:
    async def test_limbo_asks_admins_for_a_gate(self, db, test_project, test_user, test_user2, active_sprint):
        await OxydeTeamMember.objects.create(team_id=test_project.team_id, user_id=test_user2.id, role=TeamRole.MEMBER)
        gate = await _ritual(test_project, "retro", ApprovalMode.GATE)
        await SprintService().close_sprint(active_sprint)

        entries = await _entries()
        assert [e.recipient_user_id for e in entries] == [test_user.id]  # the owner, not the member
        entry = entries[0]
        assert entry.ritual_id == gate.id and entry.project_id == test_project.id
        assert entry.issue_id is None
        assert entry.title == "Sign-off needed: retro for Sprint 12"
        assert entry.body == "retro: what it asks"

    async def test_review_waits_for_its_attestation(self, db, test_project, test_user, active_sprint):
        review = await _ritual(test_project, "demo", ApprovalMode.REVIEW)
        await SprintService().close_sprint(active_sprint)
        assert await _entries() == []  # nothing for an admin to decide yet

        await RitualService().attest(review, active_sprint.id, test_user.id, note="  Demo recorded  ")
        [entry] = await _entries()
        assert entry.title == "Review requested: demo for Sprint 12"
        assert entry.body == "Demo recorded"
        assert entry.source_user_id == test_user.id

    async def test_review_attested_before_the_close_is_asked_at_limbo(
        self, db, test_project, test_user, active_sprint,
    ):
        review = await _ritual(test_project, "demo", ApprovalMode.REVIEW)
        await _ritual(test_project, "retro", ApprovalMode.GATE)  # keeps the sprint in limbo
        await RitualService().attest(review, active_sprint.id, test_user.id, note="early")
        assert await _entries() == []  # not in limbo yet

        await SprintService().close_sprint(active_sprint)
        assert sorted(e.title for e in await _entries()) == [
            "Review requested: demo for Sprint 12", "Sign-off needed: retro for Sprint 12",
        ]

    async def test_auto_rituals_ask_nobody(self, db, test_project, active_sprint):
        await _ritual(test_project, "standup", ApprovalMode.AUTO)
        await SprintService().close_sprint(active_sprint)
        assert await _entries() == []

    async def test_one_open_entry_per_ritual(self, db, test_project, test_user, active_sprint):
        gate = await _ritual(test_project, "retro", ApprovalMode.GATE)
        await SprintService().close_sprint(active_sprint)
        await tell(SprintWaitsOn(ritual=gate, sprint=active_sprint, team_id=test_project.team_id))
        assert len(await _entries()) == 1


@pytest.mark.asyncio
class TestSettled:
    async def test_sign_off_settles_and_rotates(self, db, test_project, test_user, active_sprint):
        gate = await _ritual(test_project, "retro", ApprovalMode.GATE)
        await SprintService().close_sprint(active_sprint)
        await RitualService().complete_gate_ritual(gate, active_sprint.id, test_user.id, note="done")

        [entry] = await _entries()
        assert entry.resolved_at is not None and entry.read_at is not None
        await active_sprint.refresh()
        assert active_sprint.status == SprintStatus.COMPLETED

    async def test_approve_settles_that_ritual_only(self, db, test_project, test_user, active_sprint):
        review = await _ritual(test_project, "demo", ApprovalMode.REVIEW)
        gate = await _ritual(test_project, "retro", ApprovalMode.GATE)
        await SprintService().close_sprint(active_sprint)
        attestation = await RitualService().attest(review, active_sprint.id, test_user.id, note="n")
        await RitualService().approve(attestation, test_user.id)

        by_ritual = {e.ritual_id: e for e in await _entries()}
        assert by_ritual[review.id].resolved_at is not None
        assert by_ritual[gate.id].resolved_at is None  # still in limbo on it

    async def test_force_clear_settles_everything(self, db, test_project, test_user, active_sprint):
        await _ritual(test_project, "retro", ApprovalMode.GATE)
        await _ritual(test_project, "plan", ApprovalMode.GATE)
        await SprintService().close_sprint(active_sprint)
        await active_sprint.refresh()
        await SprintService().complete_limbo(active_sprint)
        assert all(e.resolved_at is not None for e in await _entries())

    async def test_deactivating_the_ritual_settles_it(self, db, test_project, test_user, active_sprint):
        gate = await _ritual(test_project, "retro", ApprovalMode.GATE)
        await _ritual(test_project, "plan", ApprovalMode.GATE)
        await SprintService().close_sprint(active_sprint)
        await RitualService().update(gate, RitualUpdate(is_active=False))
        [entry] = await _entries(ritual_id=gate.id)
        assert entry.resolved_at is not None

    async def test_mode_change_asks_again_in_the_new_mode(self, db, test_project, test_user, active_sprint):
        ritual = await _ritual(test_project, "retro", ApprovalMode.GATE)
        await SprintService().close_sprint(active_sprint)
        attestation_free = await _entries()
        assert len(attestation_free) == 1

        # GATE -> REVIEW: nothing attested, so nothing for an admin yet.
        await RitualService().update(ritual, RitualUpdate(approval_mode=ApprovalMode.REVIEW))
        entries = await _entries()
        assert len(entries) == 1 and entries[0].resolved_at is not None

        # REVIEW -> GATE: the sprint waits on a sign-off again.
        ritual = await OxydeRitual.objects.get(id=ritual.id)
        await RitualService().update(ritual, RitualUpdate(approval_mode=ApprovalMode.GATE))
        open_entries = [e for e in await _entries() if e.resolved_at is None]
        assert len(open_entries) == 1
        assert open_entries[0].title.startswith("Sign-off needed")


@pytest.mark.asyncio
class TestReviewFixes:
    """PR #549 review."""

    async def test_deleting_the_project_settles_its_entries(self, db, test_project, test_user, active_sprint):
        await _ritual(test_project, "retro", ApprovalMode.GATE)
        await SprintService().close_sprint(active_sprint)
        await ProjectService().delete(test_project)
        [entry] = await _entries()
        assert entry.resolved_at is not None

    async def test_retriggering_off_every_sprint_settles_and_rechecks_limbo(
        self, db, test_project, test_user, active_sprint,
    ):
        gate = await _ritual(test_project, "retro", ApprovalMode.GATE)
        await SprintService().close_sprint(active_sprint)
        await RitualService().update(gate, RitualUpdate(trigger=RitualTrigger.TICKET_CLOSE))
        [entry] = await _entries()
        assert entry.resolved_at is not None
        await active_sprint.refresh()
        assert active_sprint.status == SprintStatus.COMPLETED  # it was all limbo waited on

    async def test_retriggering_onto_every_sprint_during_limbo_asks(
        self, db, test_project, test_user, active_sprint,
    ):
        await _ritual(test_project, "plan", ApprovalMode.GATE)  # keeps the sprint in limbo
        await SprintService().close_sprint(active_sprint)
        other = await OxydeRitual.objects.create(
            project_id=test_project.id, name="retro", prompt="p",
            trigger=RitualTrigger.TICKET_CLOSE, approval_mode=ApprovalMode.GATE,
        )
        await RitualService().update(other, RitualUpdate(trigger=RitualTrigger.EVERY_SPRINT))
        assert [e.resolved_at for e in await _entries(ritual_id=other.id)] == [None]

    async def test_signing_off_a_review_turned_gate_approves_its_attestation(
        self, db, test_project, test_user, active_sprint,
    ):
        ritual = await _ritual(test_project, "demo", ApprovalMode.REVIEW)
        await SprintService().close_sprint(active_sprint)
        await RitualService().attest(ritual, active_sprint.id, test_user.id, note="n")
        await RitualService().update(ritual, RitualUpdate(approval_mode=ApprovalMode.GATE))
        ritual = await OxydeRitual.objects.get(id=ritual.id)
        [open_entry] = [e for e in await _entries() if e.resolved_at is None]
        assert open_entry.title.startswith("Sign-off needed")

        attestation = await RitualService().complete_gate_ritual(ritual, active_sprint.id, test_user.id, note="ok")
        assert attestation.approved_at is not None and attestation.approved_by == test_user.id
        assert all(e.resolved_at is not None for e in await _entries())
        await active_sprint.refresh()
        assert active_sprint.status == SprintStatus.COMPLETED

    async def test_a_new_limbo_settles_an_earlier_one_left_open(self, db, test_project, test_user, active_sprint):
        gate = await _ritual(test_project, "retro", ApprovalMode.GATE)
        await SprintService().close_sprint(active_sprint)
        [stale] = await _entries()
        # Its settling failed when that limbo ended: it is still open.
        await active_sprint.refresh()
        await SprintService().complete_limbo(active_sprint)
        await OxydeInboxEntry.objects.filter(id=stale.id).update(resolved_at=None)

        nxt = await OxydeSprint.objects.filter(
            project_id=test_project.id, status=SprintStatus.ACTIVE,
        ).first()
        await SprintService().close_sprint(nxt)
        by_id = {e.id: e for e in await _entries(ritual_id=gate.id)}
        assert by_id[stale.id].resolved_at is not None
        [fresh] = [e for e in by_id.values() if e.resolved_at is None]
        assert fresh.title == f"Sign-off needed: retro for {nxt.name}"


@pytest.mark.asyncio
class TestApi:
    async def test_gate_entry_offers_the_sprint_complete_call(
        self, client, db, test_project, test_user, auth_headers, active_sprint,
    ):
        gate = await _ritual(test_project, "retro", ApprovalMode.GATE)
        await SprintService().close_sprint(active_sprint)

        resp = await client.get("/api/inbox", params={"kind": "sprint_ritual"}, headers=auth_headers)
        assert resp.status_code == 200
        [entry] = resp.json()
        assert entry["kind"] == "sprint_ritual"
        approve = [a for a in entry["actions"] if a["kind"] == InboxActionKind.APPROVE.value]
        assert [a["path"] for a in approve] == [
            f"/api/rituals/{gate.id}/complete",
        ]
        assert approve[0]["note"] == "required"  # the ritual's note_required (PR #549 review)
        assert not [a for a in entry["actions"] if a["kind"] == InboxActionKind.REJECT.value]

        done = await client.post(approve[0]["path"], json={"note": "held"}, headers=auth_headers)
        assert done.status_code == 200, done.text
        assert (await client.get("/api/inbox", headers=auth_headers)).json() == []

    async def test_review_entry_offers_the_sprint_approve_call(
        self, client, db, test_project, test_user, auth_headers, active_sprint,
    ):
        review = await _ritual(test_project, "demo", ApprovalMode.REVIEW)
        await SprintService().close_sprint(active_sprint)
        await RitualService().attest(review, active_sprint.id, test_user.id, note="n")

        [entry] = (await client.get("/api/inbox", headers=auth_headers)).json()
        [approve] = [a for a in entry["actions"] if a["kind"] == InboxActionKind.APPROVE.value]
        assert approve["path"] == f"/api/rituals/{review.id}/approve"
        assert approve["note"] == "optional"

    @pytest.mark.asks_by_hand("its entries are written by hand")
    async def test_a_member_is_offered_no_decision(
        self, client, db, test_project, test_user, auth_headers, active_sprint,
    ):
        await _ritual(test_project, "retro", ApprovalMode.GATE)
        await SprintService().close_sprint(active_sprint)
        await OxydeTeamMember.objects.filter(team_id=test_project.team_id, user_id=test_user.id).update(
            role=TeamRole.MEMBER,
        )
        [entry] = (await client.get("/api/inbox", headers=auth_headers)).json()
        assert InboxActionKind.APPROVE.value not in {a["kind"] for a in entry["actions"]}

    async def test_include_archived_brings_back_what_still_waits(
        self, client, db, test_project, test_user, auth_headers, active_sprint,
    ):
        gate = await _ritual(test_project, "retro", ApprovalMode.GATE)
        await _ritual(test_project, "plan", ApprovalMode.GATE)
        await SprintService().close_sprint(active_sprint)
        retro, plan = (
            next(e for e in await _entries() if e.ritual_id == gate.id),
            next(e for e in await _entries() if e.ritual_id != gate.id),
        )
        await InboxService().archive(retro)
        await InboxService().archive(plan)
        # One of them is decided after it was archived.
        await RitualService().complete_gate_ritual(gate, active_sprint.id, test_user.id, note="ok")

        assert (await client.get("/api/inbox", headers=auth_headers)).json() == []
        listed = (await client.get(
            "/api/inbox", params={"include_archived": "true"}, headers=auth_headers,
        )).json()
        assert [e["id"] for e in listed] == [plan.id]
        assert listed[0]["archived_at"] is not None
        kinds = {a["kind"] for a in listed[0]["actions"]}
        assert kinds == {InboxActionKind.APPROVE.value}  # no archive, no mark read: it is both

    async def test_include_archived_leaves_out_other_archived_kinds(
        self, client, db, test_project, test_user, auth_headers,
    ):
        mention = await OxydeInboxEntry.objects.create(
            recipient_user_id=test_user.id, kind=InboxEntryKind.MENTION, team_id=test_project.team_id,
            title="Bob mentioned you",
        )
        await InboxService().archive(mention)
        listed = (await client.get(
            "/api/inbox", params={"include_archived": "true"}, headers=auth_headers,
        )).json()
        assert listed == []

    async def test_sync_tombstone_of_an_archived_decision_offers_nothing(
        self, client, db, test_project, test_user, auth_headers, active_sprint,
    ):
        await _ritual(test_project, "retro", ApprovalMode.GATE)
        await SprintService().close_sprint(active_sprint)
        first = (await client.get("/api/inbox/sync", headers=auth_headers)).json()
        [entry] = await _entries()
        await InboxService().archive(entry)
        later = (await client.get(
            "/api/inbox/sync", params={"since": first["next_cursor"]}, headers=auth_headers,
        )).json()
        [tombstone] = [e for e in later["entries"] if e["id"] == entry.id]
        assert tombstone["state"] == "archived" and tombstone["actions"] == []


@pytest.fixture
def right_after(monkeypatch):
    """Run something the moment a change is saved, before whoever made it
    does anything more: what another request may do then (CHT-2677)."""
    def arrange(module, name, then):
        real = getattr(module, name)

        async def once(*args, **kwargs):
            result = await real(*args, **kwargs)
            monkeypatch.setattr(module, name, real)
            await on_commit(then)
            return result
        monkeypatch.setattr(module, name, once)
    return arrange


async def _now_active(project) -> OxydeSprint:
    return await OxydeSprint.objects.get(project_id=project.id, status=SprintStatus.ACTIVE)


async def _open_titles() -> list[str]:
    return sorted([e.title for e in await _entries(resolved_at=None)])


@pytest.mark.asyncio
class TestWhatIsAskedRightAfter:
    """An answer settles what was asked before it, never what is asked
    right after (CHT-2677)."""

    async def test_the_next_sprint_enters_limbo_as_this_one_leaves_it(
        self, db, test_project, test_user, active_sprint, right_after,
    ):
        await _ritual(test_project, "retro", ApprovalMode.GATE)
        await SprintService().close_sprint(active_sprint)
        await active_sprint.refresh()

        async def close_the_next():
            await SprintService().close_sprint(await _now_active(test_project))
        right_after(sprint_rotation, "_rotate", close_the_next)
        await SprintService().complete_limbo(active_sprint)

        new = await _now_active(test_project)
        assert new.id != active_sprint.id and new.limbo
        assert await _open_titles() == [f"Sign-off needed: retro for {new.name}"]

    @pytest.mark.parametrize("mode", [ApprovalMode.GATE, ApprovalMode.REVIEW])
    async def test_the_same_ritual_is_asked_for_the_next_sprint(
        self, db, test_project, test_user, active_sprint, right_after, mode,
    ):
        ritual = await _ritual(test_project, "retro", mode)
        rituals = RitualService()
        await SprintService().close_sprint(active_sprint)

        async def on_to_the_next():
            await sprint_rotation.finish_limbo_if_done(active_sprint.id)
            new = await _now_active(test_project)
            await SprintService().close_sprint(new)
            if mode is ApprovalMode.REVIEW:
                await rituals.attest(ritual, new.id, test_user.id, note="n")

        if mode is ApprovalMode.GATE:
            right_after(sprint_rotation, "authorize_moving_on", on_to_the_next)
            await rituals.complete_gate_ritual(ritual, active_sprint.id, test_user.id, note="done")
        else:
            attestation = await rituals.attest(ritual, active_sprint.id, test_user.id, note="n")
            right_after(sprint_rotation, "authorize_moving_on", on_to_the_next)
            await rituals.approve(attestation, test_user.id)

        new = await _now_active(test_project)
        assert new.id != active_sprint.id and new.limbo
        [title] = await _open_titles()
        assert title.endswith(f"retro for {new.name}")

    @pytest.mark.parametrize("how", ["deactivated", "deleted"])
    async def test_a_ritual_comes_back_right_after_it_went(
        self, db, test_project, test_user, active_sprint, right_after, how,
    ):
        gate = await _ritual(test_project, "retro", ApprovalMode.GATE)
        await _ritual(test_project, "plan", ApprovalMode.GATE)  # keeps the sprint in limbo
        await SprintService().close_sprint(active_sprint)

        async def bring_back():
            await RitualService().update(
                await OxydeRitual.objects.get(id=gate.id), RitualUpdate(is_active=True))
        right_after(sprint_rotation, "authorize_moving_on", bring_back)
        if how == "deactivated":
            await RitualService().update(gate, RitualUpdate(is_active=False))
        else:
            await RitualService().delete(gate)

        assert (await OxydeRitual.objects.get(id=gate.id)).is_active
        assert await _open_titles() == ["Sign-off needed: plan for Sprint 12", "Sign-off needed: retro for Sprint 12"]

    @pytest.mark.parametrize("mode", [ApprovalMode.GATE, ApprovalMode.REVIEW])
    async def test_an_answer_that_comes_after_its_sprint_moved_on(
        self, db, test_project, test_user, active_sprint, mode,
    ):
        """An admin cleared the limbo, and the next one asks the same."""
        ritual = await _ritual(test_project, "retro", mode)
        rituals = RitualService()
        await SprintService().close_sprint(active_sprint)
        await active_sprint.refresh()
        attestation = mode is ApprovalMode.REVIEW and await rituals.attest(
            ritual, active_sprint.id, test_user.id, note="n")

        await SprintService().complete_limbo(active_sprint)
        new = await _now_active(test_project)
        await SprintService().close_sprint(new)
        if attestation:
            await rituals.attest(ritual, new.id, test_user.id, note="n")
            await rituals.approve(attestation, test_user.id)
        else:
            await rituals.complete_gate_ritual(ritual, active_sprint.id, test_user.id, note="late")

        [title] = await _open_titles()
        assert title.endswith(f"retro for {new.name}")


@pytest.mark.asyncio
class TestWhatLimboStartsToWaitOn:
    """The rituals change while a sprint is in limbo: whatever it waits on
    now is asked about, and nothing else (CHT-2690)."""

    @pytest_asyncio.fixture
    async def turns(self, db, test_project, active_sprint):
        """One of two gates in a group that takes turns, and `plan`."""
        group = await OxydeRitualGroup.objects.create(
            project_id=test_project.id, name="turns", selection_mode=SelectionMode.ROUND_ROBIN)
        members = [await _ritual(test_project, name, ApprovalMode.GATE) for name in ("one", "two")]
        await OxydeRitual.objects.filter(id__in=[m.id for m in members]).update(group_id=group.id)
        await _ritual(test_project, "plan", ApprovalMode.GATE)
        await SprintService().close_sprint(active_sprint)
        assert await self._asked() == ["one", "plan"]
        return group, await OxydeRitual.objects.get(id=members[0].id)

    async def _asked(self):
        return [title.removeprefix("Sign-off needed: ").removesuffix(" for Sprint 12") for title in await _open_titles()]

    async def _waits_on(self, project, sprint):
        return sorted(r.name for r in await sprint_rotation.pending_rituals(project.id, sprint.id))

    @pytest.mark.parametrize("how", ["turned off", "deleted", "taken out of the group", "for tickets now"])
    async def test_whose_turn_it_was_goes(self, test_project, test_user, active_sprint, turns, how):
        _, one = turns
        rituals = RitualService()
        await {
            "turned off": lambda: rituals.update(one, RitualUpdate(is_active=False)),
            "deleted": lambda: rituals.delete(one),
            "taken out of the group": lambda: rituals.update(one, RitualUpdate(group_id=None)),
            "for tickets now": lambda: rituals.update(one, RitualUpdate(trigger=RitualTrigger.TICKET_CLOSE, group_id=None)),
        }[how]()
        waits_on = await self._waits_on(test_project, active_sprint)
        assert "two" in waits_on
        assert await self._asked() == waits_on

    @pytest.mark.parametrize("how", ["every one", "no group"])
    async def test_the_group_changes(self, test_project, test_user, active_sprint, turns, how):
        group, _ = turns
        if how == "no group":
            await RitualService().delete_group(group)
        else:
            await RitualService().update_group(group, RitualGroupUpdate(selection_mode=SelectionMode.PERCENTAGE))
            await OxydeRitual.objects.filter(group_id=group.id).update(percentage=100)
            await RitualService().update_group(group, RitualGroupUpdate(name="all"))
        waits_on = await self._waits_on(test_project, active_sprint)
        assert waits_on == ["one", "plan", "two"]
        assert await self._asked() == waits_on

    async def test_one_is_added(self, db, test_project, test_user, active_sprint):
        await _ritual(test_project, "plan", ApprovalMode.GATE)
        await SprintService().close_sprint(active_sprint)
        before = {e.id for e in await _entries()}
        for name, mode in (("gate", ApprovalMode.GATE), ("review", ApprovalMode.REVIEW), ("auto", ApprovalMode.AUTO)):
            await RitualService().create(RitualCreate(name=name, prompt="p", approval_mode=mode), test_project.id)
        # A review waits on whoever attests first, and an admin after that.
        assert await self._asked() == ["gate", "plan"]
        assert before <= {e.id for e in await _entries(resolved_at=None)}, "not asked twice"

    async def test_one_that_is_drawn_no_more(self, db, test_project, test_user, active_sprint):
        """Its entry goes, though nobody touched that ritual."""
        await _ritual(test_project, "plan", ApprovalMode.GATE)
        group = await OxydeRitualGroup.objects.create(
            project_id=test_project.id, name="some", selection_mode=SelectionMode.PERCENTAGE)
        one = await _ritual(test_project, "one", ApprovalMode.GATE)
        await OxydeRitual.objects.filter(id=one.id).update(group_id=group.id, percentage=100)
        await SprintService().close_sprint(active_sprint)
        assert await self._asked() == ["one", "plan"]
        await RitualService().update(await OxydeRitual.objects.get(id=one.id), RitualUpdate(percentage=1e-9))
        assert await self._asked() == ["plan"]

    async def test_no_limbo_asks_nobody(self, db, test_project, test_user, active_sprint):
        await RitualService().create(
            RitualCreate(name="gate", prompt="p", approval_mode=ApprovalMode.GATE), test_project.id)
        assert await _entries() == []

    async def test_what_an_admin_put_away_stays_away(self, test_project, test_user, active_sprint, turns):
        """Asking about one does not bring the others back."""
        plan = next(e for e in await _entries() if "plan" in e.title)
        then = datetime(2026, 1, 1, tzinfo=timezone.utc)
        await OxydeInboxEntry.objects.filter(id=plan.id).update(read_at=then, archived_at=then)
        await RitualService().delete(turns[1])
        assert await self._asked() == ["plan", "two"]
        [plan] = await _entries(id=plan.id)
        assert plan.archived_at is not None and plan.read_at is not None

    async def test_a_review_attested_before_it_is_drawn_again(self, db, test_project, test_user, active_sprint):
        """It waits on an admin at once."""
        await _ritual(test_project, "plan", ApprovalMode.GATE)
        demo = await _ritual(test_project, "demo", ApprovalMode.REVIEW)
        await SprintService().close_sprint(active_sprint)
        await RitualService().attest(demo, active_sprint.id, test_user.id, note="shown")
        rituals = RitualService()
        for on in (False, True):
            demo = await rituals.get_by_id(demo.id, include_inactive=True)
            await rituals.update(demo, RitualUpdate(is_active=on))
        assert await _open_titles() == ["Review requested: demo for Sprint 12", "Sign-off needed: plan for Sprint 12"]

    async def test_an_admin_who_came_later_is_asked_about_all_of_it(
        self, test_project, test_user, test_user2, active_sprint, turns,
    ):
        await OxydeTeamMember.objects.create(team_id=test_project.team_id, user_id=test_user2.id, role=TeamRole.ADMIN)
        await RitualService().delete(turns[1])
        for user in (test_user, test_user2):
            titles = sorted(e.title for e in await _entries(recipient_user_id=user.id, resolved_at=None))
            assert titles == ["Sign-off needed: plan for Sprint 12", "Sign-off needed: two for Sprint 12"]
