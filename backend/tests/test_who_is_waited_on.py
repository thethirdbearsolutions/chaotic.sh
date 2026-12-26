"""Whatever is changed, in whatever order, whoever is waited on has been
told and nobody else is still asked (CHT-2706).

Every other test with a database is held to the same thing when it ends
(``who_was_told.py``). This one makes the changes nobody thought to
write a test for: many small ones in a row, picked at random."""
import random
import uuid
from datetime import datetime, timezone

import pytest
import pytest_asyncio

from app.enums import ApprovalMode, IssueStatus, RitualTrigger, SelectionMode, SprintStatus, TeamRole
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.issue import OxydeIssue
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.ritual import OxydeRitual, OxydeRitualGroup
from app.oxyde_models.sprint import OxydeSprint
from app.oxyde_models.team import OxydeTeamInvitation, OxydeTeamMember
from app.oxyde_models.user import OxydeUser
from app.services import sprint_rotation
from app.services.inbox_service import InboxService
from app.services.notices import ReviewRequested
from app.services.team_service import TeamService

from .test_claim_before_approval import _headers, web  # noqa: F401
from .who_was_told import mismatches

pytestmark = pytest.mark.asyncio


class Team:
    """Two projects, two people who may both be admins, three agents."""

    def __init__(self, client, admin, seed):
        self.client, self.admin, self.random = client, admin, random.Random(seed)
        self.done = []

    async def call(self, method, path, body=None, *, by=None, **params):
        r = await self.client.request(method, f"/api{path}", json=body, params=params, headers=by or self.admin)
        # A refusal is as good as a change; a request the server doesn't
        # understand would let this test pass on nothing.
        assert r.status_code < 500 and r.status_code not in (405, 422) and "no_such_route" not in r.text, (
            method, path, body, r.text)
        self.done.append(f"{r.status_code} {method} {path} {body or ''}")
        return r

    async def any(self, model, **filters):
        rows = await model.objects.filter(**filters).all()
        return self.random.choice(sorted(rows, key=lambda r: r.id)) if rows else None

    def one_of(self, *choices):
        return self.random.choice(choices)

    async def someone(self):
        """Whoever does it: the admin at the web app, or an agent."""
        if self.random.random() < 0.4:
            return self.admin
        return _headers(await self.any(OxydeUser, is_agent=True))

    # --- the rituals ---

    def _what(self):
        trigger = self.one_of("every_sprint", "ticket_close", "ticket_claim")
        mode = self.one_of("gate", "review", "review", "auto")
        return {"trigger": trigger, "approval_mode": mode, "note_required": False, **(
            {"owner_review": self.one_of("wait", "pass", None)} if mode == "review" and trigger != "every_sprint" else {})}

    async def add_ritual(self):
        n = self.random.randrange(10**6)
        await self.call("POST", f"/projects/{self.project.id}/rituals", {
            "name": f"r{n}", "prompt": f"Is {n} done?", **self._what()})

    async def change_ritual(self):
        if ritual := await self.any(OxydeRitual, project_id=self.project.id):
            n, group = self.random.randrange(10**6), await self.any(OxydeRitualGroup, project_id=self.project.id)
            await self.call("PATCH", f"/rituals/{ritual.id}", self.one_of(
                {"name": f"r{n}"}, {"prompt": f"Is {n} done?"}, {"approval_mode": self.one_of("gate", "review", "auto")},
                {"trigger": self.one_of("every_sprint", "ticket_close", "ticket_claim")}, self._what(),
                {"owner_review": self.one_of("wait", "pass", None)},
                {"is_active": not ritual.is_active}, {"is_active": True}, {"group_id": group.id if group else ""}, {"group_id": ""},
                {"conditions": self.one_of(None, {"estimate__gte": 3}, {"priority__eq": "high"})}))

    async def delete_ritual(self):
        if ritual := await self.any(OxydeRitual, project_id=self.project.id, is_active=True):
            await self.call("DELETE", f"/rituals/{ritual.id}")

    async def group(self):
        group = await self.any(OxydeRitualGroup, project_id=self.project.id)
        mode = {"selection_mode": self.one_of("random_one", "round_robin")}
        if group is None or self.random.random() < 0.3:
            await self.call("POST", "/rituals/groups", {"name": f"g{self.random.randrange(10**6)}", **mode},
                            project_id=self.project.id)
        elif self.random.random() < 0.3:
            await self.call("DELETE", f"/rituals/groups/{group.id}")
        else:
            await self.call("PATCH", f"/rituals/groups/{group.id}", mode)

    # --- the sprint ---

    async def close_sprint(self):
        await self.call("GET", "/sprints/current", project_id=self.project.id)
        if sprint := await self.any(OxydeSprint, project_id=self.project.id, status="ACTIVE"):
            await self.call("POST", f"/sprints/{sprint.id}/close")

    async def rename_sprint(self):
        if sprint := await self.any(OxydeSprint, project_id=self.project.id, status="ACTIVE"):
            await self.call("PATCH", f"/sprints/{sprint.id}", {"name": f"Sprint {self.random.randrange(10**6)}"})

    async def answer_sprint(self):
        if ritual := await self.any(OxydeRitual, project_id=self.project.id, is_active=True, trigger="EVERY_SPRINT"):
            await self.call("POST", f"/rituals/{ritual.id}/{self.one_of('attest', 'attest', 'approve', 'complete')}",
                            {"note": "Done."}, by=await self.someone(), project_id=self.project.id)

    async def force_clear(self):
        # (Clearing a ticket's rituals by hand drops its reviews too: CHT-2747.)
        await self.call("POST", "/rituals/force-clear-limbo", project_id=self.project.id)

    # --- the tickets ---

    async def answer_ticket(self):
        issue = await self.any(OxydeIssue, project_id=self.project.id)
        ritual = await self.any(OxydeRitual, project_id=self.project.id, is_active=True, trigger__in=["TICKET_CLOSE", "TICKET_CLAIM"])
        if issue and ritual:
            verb = self.one_of("attest", "attest", "attest", "approve", "complete", "reject")
            await self.call("POST", f"/rituals/{ritual.id}/{verb}-issue/{issue.id}", {"note": f"{verb} it."}, by=await self.someone())

    async def change_ticket(self):
        if issue := await self.any(OxydeIssue, project_id=self.project.id):
            agent = await self.any(OxydeUser, is_agent=True)
            statuses = ["todo", "in_progress", "in_review", "done", "done"]
            if issue.status != IssueStatus.CANCELED:  # again shows nowhere (waits.py)
                statuses.append("canceled")
            await self.call("PATCH", f"/issues/{issue.id}", self.one_of(
                *({"status": s, "estimate": 1} for s in statuses),
                {"assignee_id": agent.id}, {"assignee_id": None}, {"owner_id": (await self.any(OxydeUser)).id}, {"owner_id": None},
                {"estimate": self.one_of(1, 5)}, {"priority": self.one_of("high", "low")}, {"title": "Another title"},
            ), by=await self.someone())

    async def add_or_drop_ticket(self):
        issue = await self.any(OxydeIssue, project_id=self.project.id)
        if issue is None or self.random.random() < 0.6:
            await self.call("POST", f"/projects/{self.project.id}/issues", {"title": "Something"})
        elif self.random.random() < 0.5:
            await self.call("DELETE", f"/issues/{issue.id}")
        else:
            other = await self.any(OxydeProject)
            await self.call("POST", f"/issues/{issue.id}/move", {"project_id": other.id})

    # --- the people ---

    async def change_who_is_admin(self):
        member = await self.any(OxydeTeamMember, role__in=["MEMBER", "ADMIN"])
        if member is None:
            await TeamService().add_member(self.team, self.second, self.one_of(TeamRole.ADMIN, TeamRole.MEMBER))
        elif self.random.random() < 0.8:
            await self.call("PATCH", f"/teams/{self.team.id}/members/{member.user_id}",
                            {"role": self.one_of("admin", "member")})
        else:
            await self.call("DELETE", f"/teams/{self.team.id}/members/{member.user_id}")

    async def change_parts(self):
        path = f"/projects/{self.project.id}/owners/{(await self.any(OxydeUser)).id}"
        if self.random.random() < 0.2:
            await self.call("DELETE", path)
        else:
            part = [self.one_of("src/web", "src/inbox")]
            await self.call("PATCH", path, self.one_of({"builds": part}, {"reviews": part}))

    async def next(self):
        self.project = await self.any(OxydeProject)
        await self.one_of(
            self.add_ritual, self.change_ritual, self.change_ritual, self.change_ritual, self.delete_ritual, self.group,
            self.close_sprint, self.close_sprint, self.rename_sprint, self.answer_sprint, self.answer_sprint,
            self.answer_sprint, self.force_clear, self.answer_ticket, self.answer_ticket, self.answer_ticket,
            self.change_ticket, self.change_ticket, self.change_ticket, self.change_ticket, self.add_or_drop_ticket,
            self.change_who_is_admin, self.change_parts,
        )()


@pytest_asyncio.fixture
async def anything(monkeypatch, client, web, test_team, test_project, user2_in_team, test_user):  # noqa: F811
    async def begin(seed):
        # Ids decide what a random group draws and what is picked here, so a
        # seed that fails fails again.
        ids = random.Random(seed)
        monkeypatch.setattr(uuid, "uuid4", lambda: uuid.UUID(int=ids.getrandbits(128), version=4))
        team = Team(client, web, seed)
        team.team, team.second = test_team, user2_in_team
        await OxydeProject.objects.create(team_id=test_team.id, name="Other", key="OTH")
        for name in ("Ada", "Bea", "Cy"):
            await OxydeUser.objects.create(
                email=f"{name}@example.com", hashed_password="x", name=name, is_agent=True,
                parent_user_id=test_user.id, agent_team_id=test_team.id)
        return team
    return begin


@pytest.mark.parametrize("seed", range(25))
async def test_after_any_changes_who_is_waited_on_was_told(anything, seed):
    team = await anything(seed)
    for project in await OxydeProject.objects.all():
        team.project = project
        for _ in range(3):
            await team.add_ritual()
        await team.call("POST", f"/projects/{project.id}/issues", {"title": "Something"})
    for _ in range(80):
        await team.next()
        assert not (wrong := await mismatches()), "\n".join([*wrong, "after:", *team.done[-12:]])


# --- by name, what it found --------------------------------------------------


async def _asked(user):
    rows = await OxydeInboxEntry.objects.filter(recipient_user_id=user.id, resolved_at=None).order_by("title").all()
    return [row.title for row in rows]


@pytest_asyncio.fixture
async def waiting(client, web, make_ritual, test_project, test_issue):  # noqa: F811
    """A sprint and a ticket that wait on the admins, asked for in the usual way."""
    async def call(method, path, body=None, status=200, **params):
        r = await client.request(method, f"/api{path}", json=body, params=params, headers=web)
        assert r.status_code == status, r.text
        return r.json() if r.content else None
    call.project_id = test_project.id
    call.retro = await make_ritual(name="retro", trigger=RitualTrigger.EVERY_SPRINT, approval_mode=ApprovalMode.GATE)
    call.review = await make_ritual(name="look", trigger=RitualTrigger.TICKET_CLOSE, approval_mode=ApprovalMode.REVIEW)
    await call("POST", f"/rituals/{call.review.id}/attest-issue/{test_issue.id}", {"note": "Done."})
    call.sprint = await call("GET", "/sprints/current", project_id=test_project.id)
    await call("POST", f"/sprints/{call.sprint['id']}/close")
    call.asks = [f"Review requested: look on {test_issue.identifier}", f"Sign-off needed: retro for {call.sprint['name']}"]
    return call


@pytest.fixture
def pushed(monkeypatch):
    """The titles of what was sent to people's devices."""
    titles = []

    async def push(self, entries, by):
        titles.extend(e.title for e in entries)
    monkeypatch.setattr(InboxService, "push", push)
    return titles


async def test_a_new_admin_is_asked_and_one_no_more_is_not(waiting, test_team, test_user, user2_in_team):
    """CHT-2716."""
    member = f"/teams/{test_team.id}/members/{user2_in_team.id}"
    assert (await _asked(test_user), await _asked(user2_in_team)) == (waiting.asks, [])
    await waiting("PATCH", member, {"role": "admin"})
    assert (await _asked(test_user), await _asked(user2_in_team)) == (waiting.asks, waiting.asks)
    await waiting("PATCH", member, {"role": "member"})
    assert await _asked(user2_in_team) == []
    await waiting("POST", f"/teams/{test_team.id}/transfer-ownership", {"user_id": user2_in_team.id})
    assert (await _asked(test_user), await _asked(user2_in_team)) == (waiting.asks, waiting.asks)


async def test_a_new_admin_is_woken_for_the_sprint_alone(waiting, test_team, user2_in_team, pushed):
    await waiting("PATCH", f"/teams/{test_team.id}/members/{user2_in_team.id}", {"role": "admin"})
    assert pushed == waiting.asks[1:] and await _asked(user2_in_team) == waiting.asks


async def test_a_role_does_not_change_when_nobody_can_be_told(waiting, test_team, user2_in_team, monkeypatch):
    async def broken(self):
        raise RuntimeError("inbox down")
    monkeypatch.setattr(ReviewRequested, "notices", broken)
    member = await TeamService().get_member(test_team.id, user2_in_team.id)
    with pytest.raises(RuntimeError, match="inbox down"):
        await TeamService().update_member_role(member, TeamRole.ADMIN, actor_id=None)
    monkeypatch.undo()
    assert (await TeamService().get_member(test_team.id, user2_in_team.id)).role == TeamRole.MEMBER


async def test_an_admin_who_joins_by_invitation_is_asked(waiting, client, test_team, test_user2, auth_headers2):
    await OxydeUser.objects.filter(id=test_user2.id).update(email_verified_at=datetime.now(timezone.utc))
    invitation = await waiting(
        "POST", f"/teams/{test_team.id}/invitations", {"email": test_user2.email, "role": "admin"}, status=201)
    row = await OxydeTeamInvitation.objects.get(id=invitation["id"])
    await TeamService().accept_invitation(row, await OxydeUser.objects.get(id=test_user2.id))
    assert await _asked(test_user2) == waiting.asks


@pytest.mark.asks_by_hand("its entries are taken away by hand")
async def test_a_role_does_not_ask_the_others_what_they_never_were(waiting, test_team, test_user, user2_in_team):
    """A review older than the inbox has no entries. A new admin is asked it;
    the team isn't, all at once, because somebody's role changed."""
    await OxydeInboxEntry.objects.filter(recipient_user_id=test_user.id).delete()
    await TeamService().update_member_role(
        await TeamService().get_member(test_team.id, user2_in_team.id), TeamRole.ADMIN, actor_id=test_user.id)
    assert (await _asked(test_user), await _asked(user2_in_team)) == ([], waiting.asks)


async def test_an_admin_who_is_removed_is_not_asked(waiting, test_team, user2_in_team):
    member = f"/teams/{test_team.id}/members/{user2_in_team.id}"
    await waiting("PATCH", member, {"role": "admin"})
    await waiting("DELETE", member, status=204)
    assert await _asked(user2_in_team) == []


async def test_new_words_reach_who_was_asked_and_tell_nobody_twice(waiting, test_user, test_issue, pushed):
    """CHT-2717: an entry that was read stays read, or put away."""
    rows = await OxydeInboxEntry.objects.filter(recipient_user_id=test_user.id, resolved_at=None).all()
    for row in rows:
        await waiting("POST", f"/inbox/{row.id}/read")
    await waiting("PATCH", f"/rituals/{waiting.retro.id}", {"name": "look-back", "prompt": "What went well?"})
    await waiting("PATCH", f"/rituals/{waiting.review.id}", {"name": "second-look"})
    await waiting("PATCH", f"/sprints/{waiting.sprint['id']}", {"name": "The long one"})
    now = await OxydeInboxEntry.objects.filter(recipient_user_id=test_user.id).order_by("title").all()
    assert [(e.title, e.body) for e in now] == [
        (f"Review requested: second-look on {test_issue.identifier}", "Done."),
        ("Sign-off needed: look-back for The long one", "What went well?")]
    assert {e.id for e in now} == {e.id for e in rows} and all(e.read_at for e in now)
    assert pushed == []
    await OxydeInboxEntry.objects.filter(recipient_user_id=test_user.id).update(archived_at=now[0].read_at)
    await waiting("PATCH", f"/rituals/{waiting.review.id}", {"name": "third-look"})
    [again] = [e for e in await OxydeInboxEntry.objects.filter(ritual_id=waiting.review.id).all()]
    assert again.title.startswith("Review requested: third-look") and again.archived_at


@pytest.mark.asks_by_hand("its entries are taken away by hand")
async def test_new_words_ask_nobody_who_was_never_asked(waiting, test_user, pushed):
    """A typo mended in a prompt must not ask about every review older than the inbox."""
    await OxydeInboxEntry.objects.filter(ritual_id=waiting.review.id).delete()
    await waiting("PATCH", f"/rituals/{waiting.review.id}", {"name": "look-again", "prompt": "Is it?", "approval_mode": "review"})
    assert (await _asked(test_user), pushed) == (waiting.asks[1:], [])


@pytest.mark.asks_by_hand("an entry is taken away by hand")
async def test_new_words_wake_nobody(waiting, test_team, user2_in_team, pushed):
    """Somebody who was an admin already when nothing asked a new one finds it in their inbox."""
    await waiting("PATCH", f"/teams/{test_team.id}/members/{user2_in_team.id}", {"role": "admin"})
    await OxydeInboxEntry.objects.filter(ritual_id=waiting.review.id, recipient_user_id=user2_in_team.id).delete()
    pushed.clear()
    await waiting("PATCH", f"/rituals/{waiting.review.id}", {"name": "look-again"})
    assert "Review requested: look-again on" in " ".join(await _asked(user2_in_team)) and pushed == []


async def test_turned_on_while_somebody_turned_it_off(waiting, test_user):
    """What changed is told from the row as it is, not as it was read before the change."""
    from app.schemas.ritual import RitualUpdate
    from app.services.ritual_service import RitualService

    read_before = await OxydeRitual.objects.get(id=waiting.review.id)
    await waiting("PATCH", f"/rituals/{waiting.review.id}", {"is_active": False})
    assert waiting.asks[0] not in await _asked(test_user)
    await RitualService().update(read_before, RitualUpdate(is_active=True))
    assert waiting.asks[0] in await _asked(test_user)


async def test_a_sprint_ritual_that_needs_nobody_after_two_edits_at_once(waiting, test_user):
    from app.schemas.ritual import RitualUpdate
    from app.services.ritual_service import RitualService

    retro = f"/rituals/{waiting.retro.id}"
    await waiting("PATCH", retro, {"approval_mode": "auto"})
    read_before = await OxydeRitual.objects.get(id=waiting.retro.id)
    await waiting("PATCH", retro, {"approval_mode": "gate"})
    assert waiting.asks[1] in await _asked(test_user)
    await RitualService().update(read_before, RitualUpdate(approval_mode=ApprovalMode.AUTO))
    assert waiting.asks[1] not in await _asked(test_user)


@pytest.mark.parametrize("away,back", [
    ({"is_active": False}, {"is_active": True}), ({"approval_mode": "auto"}, {"approval_mode": "review"}),
    ({"trigger": "every_sprint"}, {"trigger": "ticket_close"}),
])
async def test_a_review_nobody_can_answer_asks_nobody_until_it_can(waiting, test_user, pushed, away, back):
    await waiting("PATCH", f"/rituals/{waiting.review.id}", away)
    assert waiting.asks[0] not in await _asked(test_user)
    await waiting("PATCH", f"/rituals/{waiting.review.id}", back)
    assert waiting.asks[0] in await _asked(test_user)
    assert waiting.asks[0] not in pushed


async def test_whoever_sent_it_back_is_not_asked_when_it_becomes_a_gate(
    waiting, client, auth_headers, test_user, test_issue,
):
    """CHT-2748: nobody has tried again."""
    review = f"/rituals/{waiting.review.id}"
    await waiting("POST", "/rituals/force-clear-limbo", project_id=waiting.project_id)
    await waiting("PATCH", review, {"approval_mode": "gate"})
    r = await client.patch(f"/api/issues/{test_issue.id}", headers=auth_headers, json={"status": "done", "estimate": 1})
    assert r.status_code == 409, r.text
    await waiting("POST", f"{review}/reject-issue/{test_issue.id}", {"note": "Not yet."})
    await waiting("PATCH", review, {"approval_mode": "review"})
    await waiting("PATCH", review, {"approval_mode": "gate"})
    assert await _asked(test_user) == []


async def test_an_edit_reads_as_much_for_many_tickets_as_for_few(waiting, web, client, test_project, monkeypatch):  # noqa: F811
    from oxyde.db import transaction

    real, reads = transaction.AsyncTransaction.execute, []

    async def counted(self, ir):
        if ir.get("op") == "select":
            reads.append(ir.get("table"))
        return await real(self, ir)
    monkeypatch.setattr(transaction.AsyncTransaction, "execute", counted)

    async def edit(name):
        reads.clear()
        await waiting("PATCH", f"/rituals/{waiting.review.id}", {"name": name})
        return len(reads)
    few = await edit("one")
    for n in range(8):
        issue = await waiting("POST", f"/projects/{test_project.id}/issues", {"title": f"T{n}"}, status=201)
        await waiting("POST", f"/rituals/{waiting.review.id}/attest-issue/{issue['id']}", {"note": "Done."})
    assert await edit("many") == few > 0


async def test_attesting_what_a_group_did_not_draw_asks_nobody(client, web, make_ritual, test_project, test_user):  # noqa: F811
    """CHT-2715."""
    group = await OxydeRitualGroup.objects.create(
        project_id=test_project.id, name="one of", selection_mode=SelectionMode.ROUND_ROBIN)
    two = [await make_ritual(
        name=name, trigger=RitualTrigger.EVERY_SPRINT, approval_mode=ApprovalMode.REVIEW, group_id=group.id)
        for name in ("first", "second")]
    sprint = await OxydeSprint.objects.create(project_id=test_project.id, name="Sprint 1", status=SprintStatus.ACTIVE)
    await client.post(f"/api/sprints/{sprint.id}/close", headers=web)
    [drawn] = await sprint_rotation.pending_rituals(test_project.id, sprint.id)
    for ritual in sorted(two, key=lambda r: r.id == drawn.id):
        r = await client.post(
            f"/api/rituals/{ritual.id}/attest", params={"project_id": test_project.id}, headers=web, json={"note": "Done."})
        assert r.status_code == 200, r.text
        assert await _asked(test_user) == ([f"Review requested: {drawn.name} for Sprint 1"] if ritual.id == drawn.id else [])


@pytest.mark.asks_by_hand("its entries are spoiled on purpose")
async def test_the_check_sees_each_way_to_be_wrong(client, web, make_ritual, test_issue, test_user, test_user2):  # noqa: F811
    ritual = await make_ritual(name="look", trigger=RitualTrigger.TICKET_CLOSE, approval_mode=ApprovalMode.REVIEW)
    r = await client.post(f"/api/rituals/{ritual.id}/attest-issue/{test_issue.id}", headers=web, json={"note": "Done."})
    assert r.status_code == 200 and await mismatches() == []
    entries = OxydeInboxEntry.objects.filter(issue_id=test_issue.id)
    asks = f"Review requested: look on {test_issue.identifier}"

    await entries.update(body="Old.", source_user_id=None)
    assert await mismatches() == [
        "Test User was told the body 'Old.', now 'Done.'",
        f"Test User was told the source_user_id None, now {test_user.id!r}"]
    await entries.update(body="Done.", source_user_id=test_user.id, recipient_user_id=test_user2.id)
    assert await mismatches() == [f"Test User was not told: {asks}", f"Test User 2 is still asked: {asks}"]
