"""A ritual the owner of the ticket's part may answer (CHT-2456): never
whoever did the work, then others who review that part, then a team admin
or, where the project says so, nobody."""
import asyncio
from datetime import datetime, timedelta, timezone

import pytest
import pytest_asyncio

from app.enums import ActivityType, ApprovalMode, InboxEntryKind, IssueStatus, IssueType, OwnerReview, RitualTrigger, TeamRole
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity, OxydeIssueFormerParent
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.project_owner import OxydeProjectOwner
from app.oxyde_models.ritual import OxydeRitual, OxydeRitualRejection
from app.oxyde_models.user import OxydeUser
from app.services import owner_review, who_is_asked
from app.services.issue_service import IssueService
from app.services.team_service import TeamService

from .test_claim_before_approval import _headers, web  # noqa: F401

pytestmark = pytest.mark.asyncio


@pytest_asyncio.fixture
async def crew(db, test_team, test_user):
    """Three agents: Ada works, Post looks after the part, Bea reviews it."""
    return {
        name: await OxydeUser.objects.create(
            email=f"{name}@example.com", hashed_password="x", name=name, is_agent=True,
            parent_user_id=test_user.id, agent_team_id=test_team.id)
        for name in ("Ada", "Post", "Bea")
    }


@pytest_asyncio.fixture
async def part(client, auth_headers, crew, test_project):
    """A team admin says who has what, unless told it is someone else."""
    async def call(name, headers=auth_headers, **what):
        r = await client.patch(
            f"/api/projects/{test_project.id}/owners/{crew[name].id}", headers=headers, json=what)
        assert r.status_code == 200, r.text
        return r.json()
    await call("Post", builds=["src/inbox"])
    return call


@pytest_asyncio.fixture
async def ritual(make_ritual):
    return await make_ritual(
        name="looked-at", trigger=RitualTrigger.TICKET_CLOSE, approval_mode=ApprovalMode.REVIEW,
        owner_review=OwnerReview.WAIT)


@pytest_asyncio.fixture
async def ticket(test_issue, crew):
    issue = test_issue
    await OxydeIssue.objects.filter(id=issue.id).update(owner_id=crew["Post"].id, assignee_id=crew["Ada"].id)
    return await OxydeIssue.objects.get(id=issue.id)


@pytest_asyncio.fixture
async def attest(client, ritual, ticket):
    async def call(who):
        r = await client.post(
            f"/api/rituals/{ritual.id}/attest-issue/{ticket.id}", headers=_headers(who), json={"note": "Done."})
        assert r.status_code == 200, r.text
        return r.json()
    return call


@pytest_asyncio.fixture
async def decide(client, ritual, ticket):
    async def call(who, verb="approve", status=200, **body):
        r = await client.post(
            f"/api/rituals/{ritual.id}/{verb}-issue/{ticket.id}", headers=_headers(who), json=body)
        assert r.status_code == status, r.text
        return r.json()
    return call


async def _asked(ticket):
    rows = await OxydeInboxEntry.objects.filter(
        issue_id=ticket.id, kind=InboxEntryKind.REVIEW_REQUESTED, resolved_at=None).all()
    return {r.recipient_user_id: r for r in rows}


async def test_the_owner_answers(part, crew, ticket, attest, decide, client):
    assert (await attest(crew["Ada"]))["asked"] == ["Post"]
    assert set(await _asked(ticket)) == {crew["Post"].id}, "and nobody else is told"
    [entry] = (await client.get("/api/inbox", headers=_headers(crew["Post"]))).json()
    assert {"approve", "reject"} <= {a["kind"] for a in entry["actions"]}
    assert "Post can approve this" in (await decide(crew["Bea"], status=403))["detail"]
    assert (await decide(crew["Post"]))["approved_by"] == crew["Post"].id
    assert not await _asked(ticket)


@pytest.mark.asks_by_hand("who is asleep changes, and nothing asks again for it")
async def test_an_edit_does_not_look_again_who_is_asleep(
    part, crew, ticket, ritual, attest, client, web, test_user, test_team, user2_in_team, monkeypatch,  # noqa: F811
):
    from app.services import owner_service

    async def rename_and_promote(name, role):
        await client.patch(f"/api/rituals/{ritual.id}", headers=web, json={"name": name})
        r = await client.patch(f"/api/teams/{test_team.id}/members/{user2_in_team.id}", headers=web, json={"role": role})
        assert r.status_code == 200, r.text
        return set(await _asked(ticket))
    monkeypatch.setattr(owner_service, "is_asleep", lambda use: False)
    await attest(crew["Ada"])
    monkeypatch.setattr(owner_service, "is_asleep", lambda use: True)
    assert await rename_and_promote("one", "admin") == {crew["Post"].id}
    await who_is_asked.ask_again(ticket.project_id, issue_id=ticket.id)  # the ticket itself changed
    assert set(await _asked(ticket)) == {crew["Post"].id, test_user.id, user2_in_team.id}
    monkeypatch.setattr(owner_service, "is_asleep", lambda use: False)
    assert await rename_and_promote("two", "member") == {crew["Post"].id, test_user.id}


async def test_an_admin_who_owns_it_is_asked_alone(
    crew, ticket, ritual, attest, client, web, test_user, test_team, test_project, user2_in_team,  # noqa: F811
):
    """Every admin was asked, and not because the owner was asleep."""
    async def patch(path, **body):
        r = await client.patch(f"/api/{path}", headers=web, json=body)
        assert r.status_code == 200, r.text
    await patch(f"teams/{test_team.id}/members/{user2_in_team.id}", role="admin")
    await patch(f"rituals/{ritual.id}", owner_review=None)
    await patch(f"projects/{test_project.id}/owners/{test_user.id}", builds=["src/inbox"])
    await patch(f"issues/{ticket.id}", owner_id=test_user.id)
    await attest(crew["Ada"])
    assert set(await _asked(ticket)) == {test_user.id, user2_in_team.id}
    await patch(f"rituals/{ritual.id}", owner_review="wait")
    asked = await _asked(ticket)
    assert set(asked) == {test_user.id} and "asleep" not in asked[test_user.id].body


async def test_an_owner_who_is_back_in_the_team_is_asked(
    crew, ticket, attest, client, web, test_user, test_team, test_project, user2_in_team,  # noqa: F811
):
    r = await client.patch(
        f"/api/projects/{test_project.id}/owners/{user2_in_team.id}", headers=web, json={"builds": ["src/inbox"]})
    assert r.status_code == 200, r.text
    r = await client.patch(f"/api/issues/{ticket.id}", headers=web, json={"owner_id": user2_in_team.id})
    assert r.status_code == 200, r.text
    await attest(crew["Ada"])
    assert set(await _asked(ticket)) == {user2_in_team.id}
    r = await client.delete(f"/api/teams/{test_team.id}/members/{user2_in_team.id}", headers=web)
    assert r.status_code == 204 and set(await _asked(ticket)) == {test_user.id}
    await TeamService().add_member(test_team, user2_in_team, TeamRole.MEMBER)
    assert set(await _asked(ticket)) == {user2_in_team.id}


async def test_a_sleeping_owner_is_not_the_only_one_told(part, crew, ticket, attest, decide, test_user, monkeypatch):
    """An inbox entry wakes nobody."""
    from app.services import owner_service

    monkeypatch.setattr(owner_service, "is_asleep", lambda use: True)
    assert (await attest(crew["Ada"]))["asked"] == ["Post"]
    asked = await _asked(ticket)
    assert set(asked) == {crew["Post"].id, test_user.id}
    assert "Post can answer it, but may be asleep" in asked[test_user.id].body
    await decide(crew["Post"])
    assert not await _asked(ticket)


async def test_a_refused_close_says_who_answers(part, crew, ticket, attest, client, auth_headers):
    async def close():
        r = await client.patch(f"/api/issues/{ticket.id}", headers=_headers(crew["Ada"]), json={"status": "done"})
        assert r.status_code == 409, r.text
        return r.json()["detail"]

    assert "whoever looks after this part, or a team admin, approves or rejects it" in (await close())["message"]
    await attest(crew["Ada"])
    said = await close()
    assert "looked-at attested, awaiting Post, who looks after this part" in said["message"]
    assert "Post (or a team admin) must approve looked-at before closing" in said["message"]
    assert "human" not in said["message"] and said["awaiting_approval"] == ["looked-at"]
    [row] = (await client.get(f"/api/rituals/issue/{ticket.id}/pending", headers=auth_headers)).json()["pending_rituals"]
    assert row["attestation"]["asked"] == ["Post"]
    await client.patch(f"/api/issues/{ticket.id}", headers=auth_headers, json={"owner_id": None})
    assert "looked-at; no owner can answer it: the ticket has no owner any more" in (await close())["message"]


async def test_the_owner_sends_it_back(part, crew, attest, decide):
    await attest(crew["Ada"])
    assert (await decide(crew["Post"], "reject", note="Not yet"))["rejected_by"] == crew["Post"].id


async def test_a_team_admin_still_can(part, crew, attest, decide, test_user):
    await attest(crew["Ada"])
    await decide(test_user)


async def test_never_whoever_did_the_work(part, crew, ticket, attest, decide, client, auth_headers):
    """Not after handing the ticket on, either; it falls to a reviewer of the part."""
    await part("Bea", reviews=["src"])
    for who in ("Post", "Ada"):
        await client.patch(f"/api/issues/{ticket.id}", headers=auth_headers, json={"assignee_id": crew[who].id})
    assert (await attest(crew["Ada"]))["asked"] == ["Bea"]
    await decide(crew["Post"], status=403)
    await decide(crew["Ada"], status=403)
    await decide(crew["Bea"])


async def test_whoever_attests_did_the_work(part, crew, attest, decide, test_user, ticket):
    answer = await attest(crew["Post"])
    assert answer["asked"] == [] and answer["no_owner_because"].startswith("Post did the work, and nobody else")
    asked = await _asked(ticket)
    assert set(asked) == {test_user.id} and "Post did the work" in asked[test_user.id].body
    assert "Only a team admin can approve this: Post did the work" in (await decide(crew["Post"], status=403))["detail"]


async def test_reviewing_one_file_of_a_part_is_not_reviewing_the_part(part, crew, attest):
    await part("Bea", reviews=["src/inbox/mail.py"])
    assert (await attest(crew["Post"]))["asked"] == []


async def test_an_owner_no_admin_named_does_not_count(part, crew, attest, decide):
    """New paths from anyone else need an admin again; a new sentence does not."""
    assert (await part("Post", _headers(crew["Post"]), rule="who hears"))["set_by_admin"]
    assert not (await part("Post", _headers(crew["Post"]), builds=["src"]))["set_by_admin"]
    answer = await attest(crew["Ada"])
    assert answer["no_owner_because"] == "no team admin has confirmed what Post looks after"
    await decide(crew["Post"], status=403)
    await part("Post", rule="who hears")
    await decide(crew["Post"], status=403)
    await part("Post", builds=["src/inbox"])
    await decide(crew["Post"])


@pytest.mark.parametrize("unowned", [True, False])
async def test_it_passes_when_nobody_can_and_says_so(part, crew, ritual, ticket, attest, unowned, client, auth_headers, test_team):
    ritual.owner_review = OwnerReview.PASS
    await ritual.save(update_fields=["owner_review"])
    if unowned:
        await OxydeIssue.objects.filter(id=ticket.id).update(owner_id=None)
    answer = await attest(crew["Post"])
    assert answer["approved_at"] and answer["approved_by"] is None
    assert answer["approval_note"].startswith("Nobody else looked at this: ")
    assert not await _asked(ticket)
    [shown] = await OxydeIssueActivity.objects.filter(issue_id=ticket.id, new_value=ritual.name).all()
    assert shown.field_name == answer["approval_note"] and shown.user_id is None
    # By nobody, not by a deleted user (CHT-2663), on the ticket and in the team's feed.
    for url in (f"/api/issues/{ticket.id}/activities", f"/api/issues/activities?team_id={test_team.id}"):
        r = await client.get(url, headers=auth_headers)
        assert r.status_code == 200, r.text
        assert [a["user_name"] for a in r.json() if a["activity_type"] == "ritual_approved"] == ["Nobody"], url


async def test_an_approver_who_was_deleted_is_still_called_that(part, crew, ritual, ticket, attest, decide, client, auth_headers):
    await attest(crew["Ada"])
    await decide(crew["Post"])
    await OxydeIssueActivity.objects.filter(issue_id=ticket.id, activity_type=ActivityType.RITUAL_APPROVED).update(user_id=None)
    rows = (await client.get(f"/api/issues/{ticket.id}/activities", headers=auth_headers)).json()
    assert [a["user_name"] for a in rows if a["activity_type"] == "ritual_approved"] == ["Deleted user"]


async def test_it_does_not_pass_while_somebody_can(part, crew, ritual, attest):
    ritual.owner_review = OwnerReview.PASS
    await ritual.save(update_fields=["owner_review"])
    assert not (await attest(crew["Ada"]))["approved_at"]


async def test_a_new_owner_is_asked(part, crew, ticket, attest, decide, client, auth_headers):
    await part("Bea", builds=["src/web"])
    await attest(crew["Ada"])
    r = await client.patch(f"/api/issues/{ticket.id}", headers=auth_headers, json={"owner_id": crew["Bea"].id})
    assert r.status_code == 200, r.text
    assert crew["Bea"].id in await _asked(ticket)
    await decide(crew["Post"], status=403)
    await decide(crew["Bea"])


async def test_without_the_setting_only_an_admin_answers(part, crew, ritual, attest, decide, ticket, test_user):
    ritual.owner_review = None
    await ritual.save(update_fields=["owner_review"])
    assert (await attest(crew["Ada"]))["asked"] == []
    assert set(await _asked(ticket)) == {test_user.id}
    await decide(crew["Post"], status=403)


async def test_only_a_person_in_the_web_app_turns_it_on(client, auth_headers, web, ritual, test_project):  # noqa: F811
    async def patch(headers, **body):
        return await client.patch(f"/api/rituals/{ritual.id}", headers=headers, json=body)

    r = await patch(auth_headers, owner_review="pass")
    assert r.status_code == 403 and r.json()["detail"]["error_code"] == "human_session_required"
    assert (await patch(web, owner_review="pass")).json()["owner_review"] == "pass"
    assert (await patch(auth_headers, owner_review="wait")).json()["owner_review"] == "wait", "stricter"
    assert (await patch(auth_headers, owner_review=None)).json()["owner_review"] is None
    assert (await patch(auth_headers, owner_review="wait")).status_code == 403
    assert (await patch(web, owner_review="wait")).status_code == 200
    assert (await patch(auth_headers, approval_mode="gate")).json()["owner_review"] is None
    assert (await patch(web, owner_review="wait")).status_code == 400, "a gate is for a person"
    body = {"name": "new", "prompt": "?", "trigger": "ticket_close", "approval_mode": "review", "owner_review": "wait"}
    url = f"/api/projects/{test_project.id}/rituals"
    assert (await client.post(url, headers=auth_headers, json=body)).status_code == 403
    assert (await client.post(url, headers=web, json=body)).json()["owner_review"] == "wait"


async def test_a_part_an_agent_set_is_not_confirmed(part, crew, test_project):
    await part("Bea", _headers(crew["Bea"]), builds=["src/web"])
    [row] = await OxydeProjectOwner.objects.filter(user_id=crew["Bea"].id).all()
    assert row.set_by_id == crew["Bea"].id and not row.set_by_admin


@pytest.fixture
def edit(client, ticket):
    async def call(who, **body):
        r = await client.patch(f"/api/issues/{ticket.id}", headers=_headers(who), json=body)
        assert r.status_code == 200, r.text
    return call


@pytest_asyncio.fixture
async def passing(ritual):
    ritual.owner_review = OwnerReview.PASS
    await ritual.save(update_fields=["owner_review"])


@pytest.mark.parametrize("rejected", [False, True])
@pytest.mark.parametrize("trick", ["clear the owner", "hand it over and back", "clear the part", "change the part", "name me"])
async def test_the_worker_cannot_make_it_pass(
    part, crew, attest, decide, edit, passing, client, test_project, trick, rejected,
):
    """Taking the reviewer away leaves it with a team admin."""
    ada, post = crew["Ada"], crew["Post"]
    if rejected:
        await attest(ada)
        await decide(post, "reject", note="No")
    url = f"/api/projects/{test_project.id}/owners/{post.id}"
    if trick == "clear the owner":
        await edit(ada, owner_id=None)
    elif trick == "hand it over and back":
        await edit(ada, assignee_id=post.id)
        await edit(ada, assignee_id=ada.id)
    elif trick == "clear the part":
        assert (await client.delete(url, headers=_headers(ada))).status_code == 403
    elif trick == "change the part":
        assert (await client.patch(url, headers=_headers(ada), json={"builds": ["src/inbox"]})).status_code == 403
    else:
        await part("Ada", _headers(ada), builds=["mine"])
        await edit(ada, owner_id=ada.id)
    assert not (await attest(ada))["approved_at"]


async def test_it_does_not_pass_after_a_no(part, crew, ticket, passing, attest, decide, test_user):
    await OxydeIssue.objects.filter(id=ticket.id).update(owner_id=None)
    ritual_id = (await attest(crew["Ada"]))["ritual_id"]
    assert ritual_id
    from app.oxyde_models.ritual import OxydeRitualAttestation
    await OxydeRitualAttestation.objects.filter(ritual_id=ritual_id).update(approved_at=None, approval_note=None)
    await decide(test_user, "reject", note="No")
    assert not (await attest(crew["Ada"]))["approved_at"]


async def test_it_does_not_pass_while_a_reviewer_was_made_a_worker(part, crew, passing, attest, edit):
    """Post has reviewers; that this one can't answer now is not "nobody"."""
    await part("Bea", reviews=["src"])
    await edit(crew["Post"], assignee_id=crew["Bea"].id)
    await edit(crew["Post"], assignee_id=crew["Post"].id)
    assert not (await attest(crew["Post"]))["approved_at"]


async def test_the_worker_does_not_choose_who_answers(part, crew, attest, decide, edit):
    await part("Bea", builds=["src/web"])
    await edit(crew["Ada"], owner_id=crew["Bea"].id)
    answer = await attest(crew["Ada"])
    assert answer["no_owner_because"] == "whoever did the work also said that it is in Bea's part"
    await decide(crew["Bea"], status=403)


async def test_taking_a_ticket_nobody_had_into_your_part(part, crew, ticket, attest, edit):
    await OxydeIssue.objects.filter(id=ticket.id).update(owner_id=None)
    await part("Bea", reviews=["src"])
    await edit(crew["Post"], owner_id=crew["Post"].id, assignee_id=crew["Post"].id)
    assert (await attest(crew["Post"]))["asked"] == ["Bea"]


async def test_whoever_attested_before_or_started_it_did_the_work(part, crew, ticket, attest, decide, edit, test_user):
    await attest(crew["Post"])
    await decide(test_user, "reject", note="No")
    assert (await attest(crew["Ada"]))["asked"] == []
    await OxydeIssueActivity.objects.filter(issue_id=ticket.id).delete()
    await OxydeRitualRejection.objects.filter(issue_id=ticket.id).delete()
    await decide(crew["Post"])


async def test_starting_a_ticket_without_taking_it_is_work(part, crew, ticket, attest, edit):
    await OxydeIssue.objects.filter(id=ticket.id).update(assignee_id=None)
    await edit(crew["Post"], status="in_progress")
    await OxydeIssue.objects.filter(id=ticket.id).update(assignee_id=None)
    await OxydeIssueActivity.objects.filter(issue_id=ticket.id, field_name="assignee_id").delete()
    assert (await attest(crew["Ada"]))["asked"] == []


async def test_a_reviewer_of_half_the_part_is_not_asked(part, crew, attest):
    await part("Post", builds=["src/inbox", "src/auth"])
    await part("Bea", reviews=["src/inbox"])
    assert (await attest(crew["Post"]))["asked"] == []


async def test_an_approval_is_for_what_was_checked(part, crew, ritual, ticket, attest, decide, monkeypatch):
    """Post is checked against Ada's attestation, then sends it back and
    attests again: the approval must not land on Post's own."""
    from app.api import rituals as api
    from app.oxyde_models.ritual import OxydeRitualAttestation

    await attest(crew["Ada"])
    checked = api._check_owner_answers

    async def then_swap(*args):
        await checked(*args)
        monkeypatch.setattr(api, "_check_owner_answers", checked)
        await decide(crew["Post"], "reject", note="Mine now")
        await attest(crew["Post"])

    monkeypatch.setattr(api, "_check_owner_answers", then_swap)
    assert "rejected meanwhile" in (await decide(crew["Post"], status=400))["detail"]
    [mine] = await OxydeRitualAttestation.objects.filter(ritual_id=ritual.id, issue_id=ticket.id).all()
    assert mine.attested_by == crew["Post"].id and mine.approved_at is None


async def test_whoever_can_answer_now_is_asked(
    part, crew, ritual, ticket, attest, edit, client, auth_headers, web, test_user, test_project,  # noqa: F811
):
    """And whoever no longer can is not asked any more."""
    admin, post = {test_user.id}, {crew["Post"].id}
    await attest(crew["Ada"])
    assert set(await _asked(ticket)) == post
    r = await client.patch(f"/api/rituals/{ritual.id}", headers=auth_headers, json={"owner_review": None})
    assert r.status_code == 200 and set(await _asked(ticket)) == admin
    await client.patch(f"/api/rituals/{ritual.id}", headers=web, json={"owner_review": "wait"})
    assert set(await _asked(ticket)) == post
    await part("Bea", builds=["src/web"])
    assert (await _asked(ticket))[crew["Post"].id].read_at is None
    await edit(test_user, owner_id=crew["Bea"].id)
    assert set(await _asked(ticket)) == {crew["Bea"].id}
    r = await client.delete(f"/api/projects/{test_project.id}/owners/{crew['Bea'].id}", headers=auth_headers)
    assert r.status_code == 204 and set(await _asked(ticket)) == admin
    await edit(test_user, owner_id=crew["Post"].id)
    assert set(await _asked(ticket)) == post
    await edit(test_user, assignee_id=crew["Post"].id)
    assert set(await _asked(ticket)) == admin


@pytest.mark.parametrize("waits", [False, True])
async def test_whoever_can_answer_is_asked_however_it_starts(part, crew, ticket, attest, edit, make_ritual, client, waits):
    """Also when the start goes through by itself, once its ritual is answered (CHT-2607)."""
    await part("Bea", reviews=["src"])
    await OxydeIssue.objects.filter(id=ticket.id).update(assignee_id=None)
    await attest(crew["Ada"])
    assert set(await _asked(ticket)) == {crew["Post"].id}
    post = _headers(crew["Post"])
    plan = await make_ritual(name="plan", trigger=RitualTrigger.TICKET_CLAIM) if waits else None
    r = await client.patch(
        f"/api/issues/{ticket.id}", headers=post, json={"status": "in_progress", "assignee_id": crew["Post"].id})
    assert r.status_code == (409 if waits else 200), r.text
    if waits:
        r = await client.post(f"/api/rituals/{plan.id}/attest-issue/{ticket.id}", headers=post, json={"note": "Plan."})
        assert r.status_code == 200, r.text
    assert (await OxydeIssue.objects.get(id=ticket.id)).assignee_id == crew["Post"].id
    assert set(await _asked(ticket)) == {crew["Bea"].id}
    assert (await client.get("/api/inbox", headers=post)).json() == []


async def test_starting_a_ticket_under_an_epic_asks_again_about_the_epic(
    part, crew, ritual, ticket, client, test_project, test_user,
):
    """It starts the epic too, and whoever did that no longer answers its reviews (CHT-2607)."""
    await part("Bea", reviews=["src"])
    epic = await OxydeIssue.objects.create(
        project_id=test_project.id, identifier=f"{test_project.key}-900", number=900, title="Epic",
        issue_type=IssueType.EPIC, status=IssueStatus.TODO, creator_id=test_user.id, owner_id=crew["Post"].id)
    await OxydeIssue.objects.filter(id=ticket.id).update(assignee_id=None, parent_id=epic.id, status=IssueStatus.TODO)
    r = await client.post(
        f"/api/rituals/{ritual.id}/attest-issue/{epic.id}", headers=_headers(crew["Ada"]), json={"note": "Done."})
    assert r.status_code == 200 and set(await _asked(epic)) == {crew["Post"].id}
    r = await client.patch(f"/api/issues/{ticket.id}", headers=_headers(crew["Post"]), json={"status": "in_progress"})
    assert r.status_code == 200 and (await OxydeIssue.objects.get(id=epic.id)).status == IssueStatus.IN_PROGRESS
    assert set(await _asked(epic)) == {crew["Bea"].id}


async def test_a_claim_that_runs_out_asks_again(part, crew, ritual, client, test_project, auth_headers):
    """Whoever filed a ticket as under way counts as working on it until its claim runs out."""
    await part("Bea", reviews=["src"])
    r = await client.post(f"/api/projects/{test_project.id}/issues", headers=_headers(crew["Post"]), json={
        "title": "T", "status": "in_progress", "assignee_id": crew["Ada"].id, "owner_id": crew["Post"].id})
    assert r.status_code == 201, r.text
    ticket = await OxydeIssue.objects.get(id=r.json()["id"])
    await client.post(f"/api/rituals/{ritual.id}/attest-issue/{ticket.id}", headers=_headers(crew["Ada"]), json={"note": "Done."})
    assert set(await _asked(ticket)) == {crew["Bea"].id}
    await OxydeIssue.objects.filter(id=ticket.id).update(lease_expires_at=datetime.now(timezone.utc) - timedelta(minutes=1))
    assert (await client.get(f"/api/issues/{ticket.id}", headers=auth_headers)).json()["status"] == "todo"
    asked = await _asked(ticket)
    said = (await client.get(f"/api/rituals/issue/{ticket.id}/pending", headers=auth_headers)).json()
    names = {crew[n].id: n for n in crew}
    assert [names[i] for i in asked] == said["pending_rituals"][0]["attestation"]["asked"]


@pytest.mark.parametrize("asks", ["owners", "admins"])
async def test_a_ticket_that_moves_away_and_back(part, crew, ritual, ticket, attest, client, auth_headers, test_project, test_user, asks):
    """Its review is over in the other project, and asked for again in this one."""
    if asks == "admins":
        await OxydeRitual.objects.filter(id=ritual.id).update(owner_review=None)
    await attest(crew["Ada"])
    assert set(await _asked(ticket)) == {crew["Post"].id if asks == "owners" else test_user.id}
    away = await OxydeProject.objects.create(team_id=test_project.team_id, name="Other", key="OTH")
    for project, asked in ((away, set()), (test_project, {test_user.id})):  # its owner went with the first move
        r = await client.post(f"/api/issues/{ticket.id}/move", headers=auth_headers, json={"project_id": project.id})
        assert r.status_code == 200, r.text
        assert set(await _asked(ticket)) == asked


async def test_a_part_an_admin_set_is_for_them_or_its_owner_to_change(part, crew, client, test_project):
    url = f"/api/projects/{test_project.id}/owners/{crew['Post'].id}"
    assert (await client.patch(url, headers=_headers(crew["Bea"]), json={"rule": "x"})).status_code == 403
    assert (await client.patch(url, headers=_headers(crew["Post"]), json={"builds": ["a"]})).status_code == 200
    assert (await client.patch(url, headers=_headers(crew["Bea"]), json={"rule": "x"})).status_code == 200


async def test_a_member_who_is_no_admin_does_not_set_a_part_as_one(part, crew, kim, client, test_project):
    def url(name):
        return f"/api/projects/{test_project.id}/owners/{crew[name].id}"
    assert (await client.patch(url("Post"), headers=_headers(kim), json={"rule": "x"})).status_code == 403
    assert (await client.delete(url("Post"), headers=_headers(kim))).status_code == 403
    assert (await client.patch(url("Bea"), headers=_headers(kim), json={"builds": ["a"]})).status_code == 200
    rows = await OxydeProjectOwner.objects.filter(project_id=test_project.id).all()
    assert {r.user_id: r.set_by_admin for r in rows} == {crew["Post"].id: True, crew["Bea"].id: False}


@pytest.mark.parametrize("verb", ["approve", "reject"])
async def test_an_owner_answers_a_claim_that_went_ahead(part, crew, ritual, ticket, attest, decide, edit, verb):
    ritual.trigger, ritual.claim_before_approval = RitualTrigger.TICKET_CLAIM, True
    await ritual.save(update_fields=["trigger", "claim_before_approval"])
    await attest(crew["Ada"])
    await edit(crew["Ada"], status="in_progress")
    await decide(crew["Post"], verb, note="Read it")
    now = await OxydeIssue.objects.get(id=ticket.id)
    assert (now.status.value, now.assignee_id) == (
        ("in_progress", crew["Ada"].id) if verb == "approve" else ("todo", None))


async def test_passing_lets_a_waiting_close_through(part, crew, ticket, passing, attest, client, test_user):
    await OxydeIssue.objects.filter(id=ticket.id).update(owner_id=None)
    r = await client.patch(f"/api/issues/{ticket.id}", headers=_headers(crew["Ada"]), json={"status": "done"})
    assert r.status_code >= 400, "it waits on the ritual"
    await attest(crew["Ada"])
    r = await client.patch(f"/api/issues/{ticket.id}", headers=_headers(crew["Ada"]), json={"status": "done"})
    assert r.status_code == 200, r.text


async def test_attesting_something_else_is_not_the_work(part, crew, ticket, attest, decide, make_ritual, client):
    other = await make_ritual(name="read-it", trigger=RitualTrigger.TICKET_CLOSE)
    await attest(crew["Ada"])
    r = await client.post(
        f"/api/rituals/{other.id}/attest-issue/{ticket.id}", headers=_headers(crew["Post"]), json={"note": "I read it"})
    assert r.status_code == 200, r.text
    await decide(crew["Post"])


async def test_an_admin_who_started_it_still_says_whose_part_it_is(part, crew, attest, edit, test_user):
    await part("Bea", builds=["src/web"])
    await edit(test_user, owner_id=crew["Bea"].id)
    await edit(test_user, status="in_progress")
    assert (await attest(crew["Ada"]))["asked"] == ["Bea"]


@pytest.mark.parametrize("how", ["filed under way", "moved to review"])
async def test_moving_a_ticket_along_is_work(part, crew, ritual, client, test_project, auth_headers, how):
    body = {"title": "T", "owner_id": crew["Post"].id, "status": "in_progress" if how == "filed under way" else "todo"}
    r = await client.post(
        f"/api/projects/{test_project.id}/issues", headers=_headers(crew["Post"]), json=body)
    assert r.status_code == 201, r.text
    url = f"/api/issues/{r.json()['id']}"
    if how == "moved to review":
        r = await client.patch(url, headers=_headers(crew["Post"]), json={"status": "in_review"})
        assert r.status_code == 200, r.text
    r = await client.post(
        f"/api/rituals/{ritual.id}/attest-issue/{url.rsplit('/')[-1]}", headers=_headers(crew["Ada"]), json={"note": "x"})
    assert r.json()["asked"] == [] and r.json()["no_owner_because"]


@pytest.mark.parametrize("builds, reviews, passes", [
    ("src", "**/*.sql", False), ("src/**/*.py", "src/inbox", False), ("src", "docs", True), ("src/*.py", "web/*.py", True)])
async def test_a_pattern_may_meet_the_part(part, crew, passing, attest, builds, reviews, passes, test_project):
    await part("Post", builds=[builds])
    await part("Bea", reviews=[reviews])
    await OxydeProject.objects.filter(id=test_project.id).update(reviewers_left_at=None)  # not what this is about
    assert bool((await attest(crew["Post"]))["approved_at"]) is passes


async def test_renaming_the_ritual_forgets_nobody(part, crew, ritual, attest, decide, test_user):
    await attest(crew["Post"])
    await decide(test_user, "reject", note="No")
    ritual.name = "another-name"
    await ritual.save(update_fields=["name"])
    assert (await attest(crew["Ada"]))["asked"] == []


@pytest.mark.parametrize("confirmed", [True, False])
async def test_it_does_not_pass_when_somebody_reviews_a_piece(part, crew, passing, attest, confirmed):
    """They may not answer for the whole part, or not yet; a person does."""
    await part("Post", builds=["src/inbox", "src/auth"])
    await part("Bea", **({} if confirmed else {"headers": _headers(crew["Bea"])}), reviews=["src/inbox/mail.py"])
    assert not (await attest(crew["Post"]))["approved_at"]


@pytest_asyncio.fixture
async def kim(db, test_team):
    """A member who is no admin, and created Post and Bea."""
    from app.enums import TeamRole
    from app.oxyde_models.team import OxydeTeamMember

    kim = await OxydeUser.objects.create(email="kim@example.com", hashed_password="x", name="Kim")
    await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=kim.id, role=TeamRole.MEMBER)
    return kim


async def _created_by(kim, *agents, **more):
    await OxydeUser.objects.filter(id__in=[a.id for a in agents]).update(parent_user_id=kim.id, **more)


async def test_nobody_answers_through_an_agent_they_created(part, crew, kim, ticket, passing, attest, decide):
    """They can make it a key. It waits, whatever the project chose."""
    await _created_by(kim, crew["Post"])
    answer = await attest(kim)
    assert not answer["approved_at"]
    assert answer["no_owner_because"].startswith("whoever did the work created Post, and nobody else")
    await decide(crew["Post"], status=403)


async def test_nor_through_a_reviewer_they_created(part, crew, kim, ticket, passing, attest, decide):
    await part("Bea", reviews=["src"])
    await _created_by(kim, crew["Bea"])
    await OxydeIssue.objects.filter(id=ticket.id).update(assignee_id=crew["Post"].id)
    await OxydeIssueActivity.objects.create(
        issue_id=ticket.id, user_id=kim.id, activity_type="updated", field_name="assignee_id",
        old_value=kim.id, new_value=crew["Post"].id)
    assert not (await attest(crew["Post"]))["approved_at"]
    await decide(crew["Bea"], status=403)


async def test_nor_names_the_owner_through_one(part, crew, kim, attest, decide, edit):
    await part("Bea", builds=["src/web"])
    await _created_by(kim, crew["Post"])
    await edit(crew["Post"], owner_id=crew["Bea"].id)
    await attest(kim)
    await decide(crew["Bea"], status=403)


async def test_two_agents_of_one_person_review_each_other(part, crew, kim, attest, decide):
    await _created_by(kim, crew["Ada"], crew["Post"])
    assert (await attest(crew["Ada"]))["asked"] == ["Post"]
    await decide(crew["Post"])


@pytest.mark.parametrize("why", ["an admin", "inherited it"])
async def test_a_creator_who_changes_nothing_by_it(part, crew, kim, attest, decide, why):
    """An admin could answer anyway; whoever inherited an agent can't make it a key."""
    from datetime import datetime, timezone

    from app.enums import TeamRole
    from app.oxyde_models.team import OxydeTeamMember

    if why == "an admin":
        await OxydeTeamMember.objects.filter(user_id=kim.id).update(role=TeamRole.ADMIN)
        await _created_by(kim, crew["Post"])
    else:
        await _created_by(kim, crew["Post"], parent_inherited_at=datetime.now(timezone.utc))
    assert (await attest(kim))["asked"] == ["Post"]
    await decide(crew["Post"])


# Somebody was there to ask, and is gone (CHT-2659).

async def _delete(client, headers, agent):
    r = await client.delete(f"/api/agents/{agent.id}", headers=headers)
    assert r.status_code == 204, r.text


async def test_deleting_the_owner_does_not_let_it_pass(part, crew, ticket, passing, attest, client, auth_headers):
    await _delete(client, auth_headers, crew["Post"])
    assert (await OxydeIssue.objects.get(id=ticket.id)).owner_id is None
    answer = await attest(crew["Ada"])
    assert not answer["approved_at"]
    assert answer["no_owner_because"] == "the ticket has no owner any more"


async def test_an_owner_of_very_many_tickets_can_be_deleted(crew, ticket, client, auth_headers, test_user):
    """One INSERT would go over SQLite's limit on values."""
    n = 3641
    row = ticket.model_dump(exclude={"id", "number", "identifier", "creator", "labels"})
    await OxydeIssue.objects.bulk_create(
        [OxydeIssue(**row, number=10 + i, identifier=f"BIG-{i}") for i in range(n)], batch_size=500)
    await _delete(client, auth_headers, crew["Post"])
    assert await OxydeIssueActivity.objects.filter(field_name="owner_id", old_value=crew["Post"].id).count() == n + 1


async def test_a_ticket_that_never_had_an_owner_still_passes(
    part, crew, ticket, passing, attest, client, auth_headers,
):
    await OxydeIssue.objects.filter(id=ticket.id).update(owner_id=None)
    await _delete(client, auth_headers, crew["Post"])
    assert (await attest(crew["Ada"]))["approved_at"]


async def test_an_owner_named_once_and_gone_without_a_line_was_there(part, crew, ticket, passing, attest):
    await OxydeIssueActivity.objects.create(
        issue_id=ticket.id, activity_type=ActivityType.UPDATED, field_name="owner_id", new_value=crew["Post"].id)
    await OxydeIssue.objects.filter(id=ticket.id).update(owner_id=None)
    assert not (await attest(crew["Ada"]))["approved_at"]


@pytest.fixture
def mine(ticket, crew):
    """Post did it, and nobody else has the part: it passes by itself."""
    async def call():
        await OxydeIssue.objects.filter(id=ticket.id).update(assignee_id=crew["Post"].id)
    return call


@pytest.mark.parametrize("how", ["deleted", "cleared", "cleared before an admin confirmed", "cut", "cut from always",
                                 "the part was cut"])
async def test_a_reviewer_who_left_was_there(
    part, crew, ticket, passing, attest, mine, client, auth_headers, test_project, how,
):
    await mine()
    bea, url = crew["Bea"], f"/api/projects/{test_project.id}/owners/{crew['Bea'].id}"
    if how == "cleared before an admin confirmed":
        await part("Bea", _headers(crew["Post"]), reviews=["src"])
        assert (await client.delete(url, headers=_headers(crew["Post"]))).status_code == 204
    elif how == "the part was cut":
        await part("Post", builds=["src/inbox", "web"])
        await part("Bea", reviews=["web"])
        await part("Post", builds=["src/inbox"])
    elif how == "cut from always":
        await part("Bea", builds=["docs"], always_review=["src"])
        await part("Bea", _headers(bea), always_review=[])
    else:
        await part("Bea", reviews=["src", "docs"])
        if how == "deleted":
            await _delete(client, auth_headers, bea)
        elif how == "cleared":
            assert (await client.delete(url, headers=_headers(bea))).status_code == 204
        else:
            await part("Bea", _headers(bea), reviews=["docs"])
    assert not (await attest(crew["Post"]))["approved_at"]


@pytest.mark.parametrize("what", ["builds", "a rule", "more to review"])
async def test_a_change_that_takes_no_reviewer_away(part, crew, ticket, passing, attest, mine, what):
    await mine()
    await part("Bea", reviews=["docs"])
    await part("Bea", **{"builds": {"builds": ["web"]}, "a rule": {"rule": "Short."},
                         "more to review": {"reviews": ["docs", "web"]}}[what])
    assert (await attest(crew["Post"]))["approved_at"]


async def test_a_review_that_becomes_an_always_review_is_no_cut(part, crew, ticket, passing, attest, mine):
    await mine()
    await part("Bea", reviews=["docs/a"])
    await part("Bea", reviews=[], always_review=["docs"])
    assert (await attest(crew["Post"]))["approved_at"]


async def test_a_ticket_filed_as_they_left(part, crew, ticket, passing, attest, mine, test_project):
    await mine()
    await OxydeProject.objects.filter(id=test_project.id).update(
        reviewers_left_at=(await OxydeIssue.objects.get(id=ticket.id)).created_at)
    assert not (await attest(crew["Post"]))["approved_at"]


@pytest.mark.parametrize("bea", ["here", "deactivated", "deleted"])
async def test_an_owner_before_this_one_was_there(
    part, crew, kim, ticket, passing, attest, mine, client, auth_headers, bea,
):
    """Whoever named the new one, and whatever became of the old."""
    await OxydeIssue.objects.filter(id=ticket.id).update(owner_id=crew["Bea"].id)
    if bea == "deactivated":
        assert (await client.post(f"/api/agents/{crew['Bea'].id}/deactivate", headers=auth_headers)).status_code == 200
    elif bea == "deleted":
        await _delete(client, auth_headers, crew["Bea"])
    r = await client.patch(f"/api/issues/{ticket.id}", json={"owner_id": crew["Post"].id}, headers=_headers(kim))
    assert r.status_code == 200, r.text
    await mine()
    assert not (await attest(crew["Post"]))["approved_at"]


async def test_an_owner_named_at_the_same_moment_was_there(part, crew, ticket, passing, attest, mine, test_user):
    """Both read the ticket while it had no owner."""
    for name in ("Bea", "Post"):
        await OxydeIssueActivity.objects.create(
            issue_id=ticket.id, user_id=test_user.id, activity_type=ActivityType.UPDATED,
            field_name="owner_id", new_value=crew[name].id)
    await mine()
    assert not (await attest(crew["Post"]))["approved_at"]


async def test_an_owner_who_builds_nothing(part, crew, passing, attest, mine, test_project):
    await mine()
    await part("Bea", reviews=["**"])
    await part("Post", builds=[], reviews=["docs"])
    await OxydeProject.objects.filter(id=test_project.id).update(reviewers_left_at=None)  # not what this is about
    assert not (await attest(crew["Post"]))["approved_at"]


@pytest.mark.parametrize("owned", [True, False])
async def test_a_ticket_from_another_project_waits(part, crew, ticket, passing, attest, mine, owned):
    await mine()
    if not owned:
        await OxydeIssue.objects.filter(id=ticket.id).update(owner_id=None)
    await OxydeIssueActivity.objects.create(
        issue_id=ticket.id, user_id=crew["Post"].id, activity_type=ActivityType.MOVED,
        field_name="project_id", old_value="ENG-1", new_value=ticket.identifier)
    assert not (await attest(crew["Post"]))["approved_at"]


async def test_attesting_as_the_agent_you_created_does_not_let_it_pass(part, crew, kim, ticket, passing, attest):
    await OxydeUser.objects.filter(id=crew["Post"].id).update(parent_user_id=kim.id)
    await OxydeIssue.objects.filter(id=ticket.id).update(assignee_id=kim.id)
    assert not (await attest(crew["Post"]))["approved_at"]


async def test_a_ticket_filed_after_they_left(part, crew, ticket, passing, attest, mine, client, auth_headers):
    """Nobody was ever there to ask about this one."""
    from datetime import datetime, timedelta, timezone

    await mine()
    await part("Bea", reviews=["src"])
    await _delete(client, auth_headers, crew["Bea"])
    await OxydeIssue.objects.filter(id=ticket.id).update(created_at=datetime.now(timezone.utc) + timedelta(seconds=5))
    assert (await attest(crew["Post"]))["approved_at"]


@pytest.mark.parametrize("who", ["Post", "Bea"])
@pytest.mark.parametrize("how", ["deactivated", "out of the team"])
async def test_nor_does_it_pass_when_they_are_only_away(
    part, crew, ticket, passing, attest, mine, client, auth_headers, who, how,
):
    if who == "Bea":
        await part("Bea", reviews=["src"])
        await mine()
    if how == "deactivated":
        assert (await client.post(f"/api/agents/{crew[who].id}/deactivate", headers=auth_headers)).status_code == 200
    else:
        await OxydeUser.objects.filter(id=crew[who].id).update(agent_team_id=None)
    assert not (await attest(crew["Ada" if who == "Post" else "Post"]))["approved_at"]


async def test_whoever_is_left_is_asked_when_the_owner_goes(
    part, crew, ticket, attest, client, auth_headers, test_user,
):
    """And the owner again once they are back."""
    await part("Bea", reviews=["src"])
    await attest(crew["Ada"])
    post = f"/api/agents/{crew['Post'].id}"
    assert set(await _asked(ticket)) == {crew["Post"].id}
    assert (await client.post(f"{post}/deactivate", headers=auth_headers)).status_code == 200
    assert set(await _asked(ticket)) == {crew["Bea"].id}
    assert (await client.post(f"{post}/reactivate", headers=auth_headers)).status_code == 200
    assert set(await _asked(ticket)) == {crew["Post"].id}
    await _delete(client, auth_headers, crew["Post"])
    assert set(await _asked(ticket)) == {test_user.id}


async def test_a_person_who_leaves_the_team_or_deletes_their_account(
    part, crew, kim, ticket, passing, attest, client, auth_headers, test_project, test_team, test_user,
):
    from app.services.user_service import UserService

    crew["Kim"] = kim
    await part("Kim", builds=["src/inbox"])
    await OxydeIssue.objects.filter(id=ticket.id).update(owner_id=kim.id)
    await part("Post", builds=["docs"], reviews=["src"])
    await attest(crew["Ada"])
    assert set(await _asked(ticket)) == {kim.id}
    r = await client.delete(f"/api/teams/{test_team.id}/members/{kim.id}", headers=auth_headers)
    assert r.status_code == 204, r.text
    assert set(await _asked(ticket)) == {crew["Post"].id}
    await UserService().delete(await OxydeUser.objects.get(id=kim.id))
    assert set(await _asked(ticket)) == {test_user.id}
    row = await OxydeIssueActivity.objects.filter(issue_id=ticket.id, field_name="owner_id").first()
    assert (row.old_value, row.new_value) == (kim.id, None)


@pytest.mark.asks_by_hand("the asking fails on purpose")
async def test_asking_may_fail_and_the_change_stands(part, crew, ticket, attest, client, auth_headers, monkeypatch):
    async def broken(*a, **k):
        raise RuntimeError("no")
    await attest(crew["Ada"])
    monkeypatch.setattr(who_is_asked, "ask_again", broken)
    await _delete(client, auth_headers, crew["Post"])
    assert await OxydeUser.objects.get_or_none(id=crew["Post"].id) is None


async def test_filing_it_under_way_is_work_after_the_claim_ran_out(
    part, crew, ticket, attest, decide, client, test_project,
):
    """CHT-2660."""
    from datetime import datetime, timedelta, timezone

    from app.services.claim_leases import release_expired_leases

    await OxydeIssue.objects.filter(id=ticket.id).update(
        creator_id=crew["Post"].id, status="IN_PROGRESS",
        lease_expires_at=datetime.now(timezone.utc) - timedelta(minutes=1))
    await part("Bea", reviews=["src"])
    assert (await attest(crew["Ada"]))["asked"] == ["Bea"]
    await release_expired_leases(project_id=test_project.id)
    assert (await OxydeIssue.objects.get(id=ticket.id)).status == "todo"
    await decide(crew["Post"], status=403)
    await decide(crew["Bea"])


@pytest.mark.parametrize("how", ["deleted", "deactivated", "account deleted", "account deactivated"])
async def test_an_identity_that_goes_with_whoever_registered_it(
    part, crew, kim, ticket, attest, client, auth_headers, test_user, how,
):
    from app.services.user_service import UserService

    of_a_person = how.startswith("account")
    registrar = kim if of_a_person else crew["Bea"]
    await OxydeUser.objects.filter(id=crew["Post"].id).update(registered_by_id=registrar.id)
    await attest(crew["Ada"])
    assert set(await _asked(ticket)) == {crew["Post"].id}
    if of_a_person:
        person = await OxydeUser.objects.get(id=kim.id)
        await (UserService().delete(person) if how == "account deleted" else UserService().deactivate(person))
    elif how == "deleted":
        await _delete(client, auth_headers, registrar)
    else:
        assert (await client.post(f"/api/agents/{registrar.id}/deactivate", headers=auth_headers)).status_code == 200
    assert set(await _asked(ticket)) == {test_user.id}


async def test_an_agent_deleted_with_its_person_was_there(part, crew, kim, ticket, passing, attest):
    from app.services.user_service import UserService

    await OxydeUser.objects.filter(id=crew["Post"].id).update(parent_user_id=kim.id)
    await UserService().delete(await OxydeUser.objects.get(id=kim.id))
    assert await OxydeUser.objects.get_or_none(id=crew["Post"].id) is None
    assert not (await attest(crew["Ada"]))["approved_at"]


async def test_a_person_who_is_deactivated(part, crew, kim, ticket, attest, test_user):
    from app.services.user_service import UserService

    crew["Kim"] = kim
    await part("Kim", builds=["src/inbox"])
    await OxydeIssue.objects.filter(id=ticket.id).update(owner_id=kim.id)
    await attest(crew["Ada"])
    assert set(await _asked(ticket)) == {kim.id}
    await UserService().deactivate(await OxydeUser.objects.get(id=kim.id))
    assert set(await _asked(ticket)) == {test_user.id}


async def test_one_project_that_fails_leaves_the_others_asked(monkeypatch, db):
    from app.services.owner_service import OwnerService

    asked = []

    async def ask(project_id):
        asked.append(project_id)
        raise RuntimeError("no")
    monkeypatch.setattr(who_is_asked, "ask_again", ask)
    await OwnerService().ask_anew(["p1", "p2"])
    assert set(asked) == {"p1", "p2"}


async def test_nobody_is_asked_before_the_change_is_saved(monkeypatch, db):
    from app.db.transactions import atomic
    from app.services.owner_service import OwnerService

    asked = []

    async def ask(project_id):
        asked.append(project_id)
    monkeypatch.setattr(who_is_asked, "ask_again", ask)
    async with atomic():
        await OwnerService().ask_anew(["p1"])
        assert not asked
    assert asked == ["p1"]


@pytest.mark.parametrize("how", ["set", "cleared"])
async def test_others_may_write_between_the_tickets_of_a_project(
    part, crew, ritual, ticket, client, auth_headers, test_project, test_user, monkeypatch, how,
):
    """One transaction for a few tickets, after the change's own (CHT-2662)."""
    from app.db.transactions import active
    from app.oxyde_models.ritual import OxydeRitualAttestation

    for n in range(4):
        one = await OxydeIssue.objects.create(
            project_id=test_project.id, identifier=f"{test_project.key}-{900 + n}", number=900 + n, title="T",
            creator_id=test_user.id, owner_id=crew["Post"].id)
        await OxydeRitualAttestation.objects.create(ritual_id=ritual.id, issue_id=one.id, attested_by=crew["Ada"].id, note="x")
    monkeypatch.setattr(who_is_asked, "AT_ONCE", 2)
    begun, correct, atomic = [], who_is_asked.correct, who_is_asked.atomic

    def counted():
        begun.append(active())
        return atomic()

    async def seen(waits):
        begun.append(len(waits))
        await correct(waits)
    monkeypatch.setattr(who_is_asked, "atomic", counted)
    monkeypatch.setattr(who_is_asked, "correct", seen)
    url = f"/api/projects/{test_project.id}/owners/{crew['Post'].id}"
    if how == "set":
        assert (await client.patch(url, headers=auth_headers, json={"builds": ["src"]})).status_code == 200
    else:
        assert (await client.delete(url, headers=auth_headers)).status_code == 204
    assert begun == [False, 2, False, 2]
    asked = await OxydeInboxEntry.objects.filter(ritual_id=ritual.id, resolved_at=None).all()
    assert len(asked) == 4 and {e.recipient_user_id for e in asked} == {crew["Post"].id if how == "set" else test_user.id}
    if how == "set":  # and whoever was asked no longer is, on each of them
        assert (await client.delete(url, headers=auth_headers)).status_code == 204
        asked = await OxydeInboxEntry.objects.filter(ritual_id=ritual.id, resolved_at=None).all()
        assert [e.recipient_user_id for e in asked] == [test_user.id] * 4


@pytest_asyncio.fixture
async def between(crew, ritual, client, auth_headers, test_project, test_user, monkeypatch):
    """Six reviews wait, two at a time, and Post is asked. Clears Post's
    part with ``what`` done before the second two; answers with who is
    asked about each, in order."""
    monkeypatch.setattr(who_is_asked, "AT_ONCE", 2)
    url = f"/api/projects/{test_project.id}/owners/{crew['Post'].id}"
    tickets = [await OxydeIssue.objects.create(
        project_id=test_project.id, identifier=f"{test_project.key}-{900 + n}", number=900 + n, title="T",
        creator_id=test_user.id, owner_id=crew["Post"].id) for n in range(6)]

    async def call(what):
        from app.oxyde_models.ritual import OxydeRitualAttestation

        for one in tickets:
            await OxydeRitualAttestation.objects.create(ritual_id=ritual.id, issue_id=one.id, attested_by=crew["Ada"].id, note="x")
        assert (await client.patch(url, headers=auth_headers, json={"builds": ["src"]})).status_code == 200
        ask, seen = who_is_asked._ask_about, []

        async def about(project_id, ritual_ids, some):
            seen.extend(some)
            if len(seen) == 4:
                await what(seen)
            await ask(project_id, ritual_ids, some)
        monkeypatch.setattr(who_is_asked, "_ask_about", about)
        assert (await client.delete(url, headers=auth_headers)).status_code == 204
        by_id = {t.id: t for t in tickets}
        return [set(await _asked(by_id[i])) for i in [*seen, *(by_id.keys() - set(seen))]]
    return call


@pytest.mark.asks_by_hand("the asking fails on purpose")
async def test_a_few_that_fail_leave_the_others_asked(between, crew, test_user):
    async def fails(_seen):
        raise RuntimeError("no")
    post, admin = {crew["Post"].id}, {test_user.id}
    assert await between(fails) == [admin, admin, post, post, admin, admin]


@pytest.mark.asks_by_hand("the asking fails on purpose")
async def test_a_request_is_not_saved_when_the_asking_fails(part, crew, ticket, attest, monkeypatch):
    from app.db.transactions import atomic
    from app.services import ticket_changed

    async def fails(_waits):
        raise RuntimeError("no")
    await attest(crew["Ada"])
    monkeypatch.setattr(who_is_asked, "correct", fails)
    with pytest.raises(RuntimeError, match="no"):
        async with atomic():
            await OxydeIssue.objects.filter(id=ticket.id).update(title="Changed")
            await ticket_changed.ask_though_canceled(ticket)
    assert (await OxydeIssue.objects.get(id=ticket.id)).title != "Changed"


@pytest.mark.asks_by_hand("the asking fails on purpose")
async def test_it_stops_when_it_gets_no_turn_to_write(between, crew, test_user):
    from app.db.write_queue import WriterBusy

    async def busy(_seen):
        raise WriterBusy()
    post, admin = {crew["Post"].id}, {test_user.id}
    assert await between(busy) == [admin, admin, post, post, post, post]


@pytest.mark.asks_by_hand("the change is made beneath the services")
@pytest.mark.parametrize("change", [{"trigger": RitualTrigger.EVERY_SPRINT}, {"is_active": False}])
async def test_a_ritual_that_changes_meanwhile_asks_nobody_more(between, ritual, crew, test_user, change):
    async def changes(_seen):
        await OxydeRitual.objects.filter(id=ritual.id).update(**change)
        await OxydeInboxEntry.objects.filter(ritual_id=ritual.id).delete()
    assert await between(changes) == [set()] * 6


async def test_a_review_approved_meanwhile_asks_nobody(between, ritual, test_user):
    async def approve(seen):
        from datetime import datetime, timezone

        from app.oxyde_models.ritual import OxydeRitualAttestation

        await OxydeRitualAttestation.objects.filter(issue_id=seen[-1]).update(approved_at=datetime.now(timezone.utc))
        await OxydeInboxEntry.objects.filter(issue_id=seen[-1]).delete()
    admin = {test_user.id}
    assert await between(approve) == [admin, admin, admin, set(), admin, admin]


async def test_looking_up_their_projects_may_fail(crew, client, auth_headers, monkeypatch):
    from app.services import owner_service

    real = OxydeProjectOwner.objects.filter

    def broken(*a, **k):
        if "user_id__in" in k:
            raise RuntimeError("no")
        return real(*a, **k)
    monkeypatch.setattr(owner_service.OxydeProjectOwner.objects, "filter", broken)
    r = await client.post(f"/api/agents/{crew['Bea'].id}/deactivate", headers=auth_headers)
    assert r.status_code == 200, r.text


@pytest.mark.parametrize("asks", ["an owner", "the admins"])
async def test_a_ticket_canceled_and_reopened(part, crew, ritual, ticket, attest, edit, test_user, asks):
    """Its review was asked for ahead of the close. Nobody is asked about a
    canceled ticket, and they are again once it is back (CHT-2678)."""
    await part("Bea", builds=["src/web"])
    if asks == "the admins":
        await OxydeRitual.objects.filter(id=ritual.id).update(owner_review=None)
    asked = {crew["Post"].id if asks == "an owner" else test_user.id}
    await attest(crew["Ada"])
    assert set(await _asked(ticket)) == asked

    await edit(test_user, status="canceled")
    assert await _asked(ticket) == {}
    await edit(test_user, owner_id=crew["Bea"].id)
    assert await _asked(ticket) == {}

    await edit(test_user, status="todo", owner_id=crew["Post"].id)
    assert set(await _asked(ticket)) == asked


async def test_canceled_as_its_reviewers_are_asked_again(
    part, crew, ritual, ticket, attest, edit, test_project, test_user, monkeypatch,
):
    await attest(crew["Ada"])
    real, others = owner_review.who_answers, []

    async def then_cancel(*args, **kwargs):
        found = await real(*args, **kwargs)
        if not others:  # by somebody else, who may be made to wait
            others.append(asyncio.create_task(edit(test_user, status="canceled")))
            await asyncio.wait(others, timeout=0.5)
        return found
    monkeypatch.setattr(owner_review, "who_answers", then_cancel)
    await OxydeIssue.objects.filter(id=ticket.id).update(owner_id=crew["Bea"].id)
    await who_is_asked.ask_again(test_project.id, issue_id=ticket.id)
    await others[0]

    assert await _asked(ticket) == {}


async def test_approved_as_its_reviewers_are_asked_again(
    part, crew, ritual, ticket, attest, decide, test_project, monkeypatch,
):
    await attest(crew["Ada"])
    real, others = owner_review.who_answers, []

    async def then_approve(*args, **kwargs):
        found = await real(*args, **kwargs)
        if not others:
            others.append(None)
            others.append(asyncio.create_task(decide(crew["Post"])))
            await asyncio.wait(others[1:], timeout=0.5)
        return found
    monkeypatch.setattr(owner_review, "who_answers", then_approve)
    await OxydeInboxEntry.objects.filter(issue_id=ticket.id).delete()  # nobody has been asked
    await who_is_asked.ask_again(test_project.id, issue_id=ticket.id)
    await others[1]

    assert await _asked(ticket) == {}


@pytest.mark.parametrize("trigger, status", [
    (RitualTrigger.TICKET_CLOSE, "done"), (RitualTrigger.TICKET_CLAIM, "done"), (RitualTrigger.TICKET_CLAIM, "in_progress"),
])
async def test_a_canceled_ticket_that_somebody_wants_to_move(
    part, crew, ritual, ticket, attest, edit, client, test_user, trigger, status,
):
    """It stays canceled until the review is answered, so that is asked for."""
    await OxydeRitual.objects.filter(id=ritual.id).update(trigger=trigger)
    await attest(crew["Ada"])
    await edit(test_user, status="canceled")
    for _ in range(2):
        r = await client.patch(f"/api/issues/{ticket.id}", headers=_headers(crew["Ada"]), json={"status": status})
        assert r.status_code == 409, r.text
        assert set(await _asked(ticket)) == {crew["Post"].id}


async def test_asked_on_a_canceled_ticket_that_changes_hands(part, crew, ticket, attest, edit, test_user):
    await part("Bea", builds=["src/web"])
    await edit(test_user, status="canceled")
    await attest(crew["Ada"])
    assert set(await _asked(ticket)) == {crew["Post"].id}
    await edit(test_user, owner_id=crew["Bea"].id)
    assert set(await _asked(ticket)) == {crew["Bea"].id}


async def test_what_was_sent_back_stays_through_a_cancel(part, crew, ticket, attest, decide, edit, test_user):
    await attest(crew["Ada"])
    await decide(crew["Post"], "reject", note="Not yet.")

    async def sent_back():
        rows = await OxydeInboxEntry.objects.filter(
            issue_id=ticket.id, kind=InboxEntryKind.GATE_REJECTED, resolved_at=None).all()
        return {r.recipient_user_id for r in rows}
    told = await sent_back()
    assert crew["Ada"].id in told
    await edit(test_user, status="canceled")
    assert await sent_back() == told


async def test_canceled_while_its_status_is_sent_again(part, crew, ticket, attest, edit, test_user, monkeypatch):
    await attest(crew["Ada"])
    real = IssueService._refuse_if_overtaken

    async def meanwhile(change):
        monkeypatch.setattr(IssueService, "_refuse_if_overtaken", staticmethod(real))
        await OxydeIssue.objects.filter(id=ticket.id).update(status=IssueStatus.CANCELED)
        await OxydeInboxEntry.objects.filter(issue_id=ticket.id).delete()
        return await real(change)
    monkeypatch.setattr(IssueService, "_refuse_if_overtaken", staticmethod(meanwhile))
    await edit(test_user, status=ticket.status.value)
    assert set(await _asked(ticket)) == {crew["Post"].id}


async def test_a_ticket_that_moved_away_is_not_the_old_projects_to_ask_about(
    part, crew, ritual, ticket, attest, test_project,
):
    await attest(crew["Ada"])
    await OxydeInboxEntry.objects.filter(issue_id=ticket.id).delete()
    other = await OxydeProject.objects.create(team_id=test_project.team_id, name="Other", key="OTH")
    await OxydeIssue.objects.filter(id=ticket.id).update(project_id=other.id)
    await who_is_asked.ask_again(test_project.id)
    assert await _asked(ticket) == {}


# -- whoever worked on what is under it (CHT-2653) ---------------------------------


@pytest_asyncio.fixture
async def epic(part, crew, ritual, client, test_project, auth_headers, attest_on):
    """An epic in Post's part, which Bea reviews too, attested by Ada."""
    await part("Bea", reviews=["src"])
    r = await client.post(f"/api/projects/{test_project.id}/issues", headers=auth_headers, json={
        "title": "Goal", "issue_type": "epic", "owner_id": crew["Post"].id})
    assert r.status_code == 201, r.text
    epic = await OxydeIssue.objects.get(id=r.json()["id"])
    await attest_on(epic, crew["Ada"])
    assert set(await _asked(epic)) == {crew["Post"].id}
    return epic


@pytest_asyncio.fixture
async def attest_on(client, ritual):
    async def call(issue, who):
        r = await client.post(f"/api/rituals/{ritual.id}/attest-issue/{issue.id}", headers=_headers(who), json={"note": "Done."})
        assert r.status_code == 200, r.text
        return r.json()
    return call


@pytest_asyncio.fixture
async def under(client, auth_headers, test_project):
    async def call(parent, who=None, **fields):
        r = await client.post(
            f"/api/projects/{test_project.id}/issues", headers=_headers(who) if who else auth_headers,
            json={"title": "Part of it", "parent_id": parent.id, **fields})
        assert r.status_code == 201, r.text
        return await OxydeIssue.objects.get(id=r.json()["id"])
    return call


@pytest_asyncio.fixture
async def change(client, auth_headers):
    async def call(issue, who=None, **fields):
        r = await client.patch(f"/api/issues/{issue.id}", headers=_headers(who) if who else auth_headers, json=fields)
        assert r.status_code == 200, r.text
    return call


async def _approve(client, ritual, issue, who):
    return await client.post(f"/api/rituals/{ritual.id}/approve-issue/{issue.id}", headers=_headers(who), json={})


@pytest.mark.parametrize("how", ["holds", "moves", "held", "attests", "nested", "canceled", "left", "filed there", "put there",
                                 "under one that left"])
async def test_whoever_worked_on_a_ticket_under_it_does_not_answer(
    epic, crew, ritual, client, under, change, attest_on, how,
):
    post, bea = crew["Post"], crew["Bea"]
    parent = await under(epic) if how in ("nested", "under one that left") else epic
    ticket = await under(parent, **({"assignee_id": post.id} if how == "filed there" else {}))
    if how == "put there":
        await change(ticket, parent_id=None)
        await OxydeIssueActivity.objects.filter(issue_id=ticket.id).delete()  # never there before
        await change(ticket, assignee_id=post.id)
        assert set(await _asked(epic)) == {post.id}
        await change(ticket, parent_id=epic.id)
    elif how == "moves":
        await change(ticket, post, status="in_review")
    elif how == "attests":
        await attest_on(ticket, post)
    elif how != "filed there":
        await change(ticket, assignee_id=post.id)
    if how == "held":
        await change(ticket, assignee_id=crew["Ada"].id)
    elif how == "canceled":
        await change(ticket, status="canceled")
    elif how == "left":
        await change(ticket, parent_id=None)
    elif how == "under one that left":
        await change(parent, parent_id=None)
    assert set(await _asked(epic)) == {bea.id}
    refused = await _approve(client, ritual, epic, post)
    assert refused.status_code == 403 and "or on a ticket under it" in refused.json()["detail"]
    assert (await _approve(client, ritual, epic, bea)).status_code == 200


async def test_an_epic_that_follows_its_tickets_was_worked_on_by_nobody(epic, crew, under, change, client, ritual, test_user):
    """Bea starts the first ticket: it's hers, and only that keeps her from the epic."""
    ticket = await under(epic)
    await change(ticket, crew["Bea"], status="in_progress")
    [row] = await OxydeIssueActivity.objects.filter(issue_id=epic.id, activity_type=ActivityType.STATUS_CHANGED).all()
    assert (row.user_id, row.new_value) == (crew["Bea"].id, "in_progress")
    assert owner_review._workers(await OxydeIssue.objects.get(id=epic.id), ritual, [row], None) == set()
    assert set(await _asked(epic)) == {crew["Post"].id}


async def test_who_moved_an_epic_to_its_review_worked_on_it(epic, crew, change):
    await change(epic, crew["Post"], status="in_review")
    assert set(await _asked(epic)) == {crew["Bea"].id}


async def test_starting_it_counts_from_before_it_was_an_epic(part, crew, under, change, attest_on, test_issue):
    await part("Bea", reviews=["src"])
    await change(test_issue, owner_id=crew["Post"].id)
    await change(test_issue, crew["Post"], status="in_progress")
    await change(test_issue, issue_type="epic")
    await attest_on(test_issue, crew["Ada"])
    assert set(await _asked(test_issue)) == {crew["Bea"].id}


async def test_starting_it_counts_after_it_was_an_epic(epic, crew, change):
    await change(epic, issue_type="task")
    await change(epic, crew["Post"], status="in_progress")
    assert set(await _asked(epic)) == {crew["Bea"].id}


async def test_what_filing_it_as_under_way_says(part, crew, client, test_project, attest_on, change):
    """Filed as under way: work for a task, and nothing for an epic."""
    await part("Bea", reviews=["src"])
    for kind, asked in (("epic", "Post"), ("task", "Bea")):
        r = await client.post(f"/api/projects/{test_project.id}/issues", headers=_headers(crew["Post"]), json={
            "title": "T", "issue_type": kind, "status": "in_progress", "owner_id": crew["Post"].id})
        issue = await OxydeIssue.objects.get(id=r.json()["id"])
        await attest_on(issue, crew["Ada"])
        assert set(await _asked(issue)) == {crew[asked].id}, kind


async def test_a_team_admin_is_asked_and_told_why(part, crew, ritual, epic, under, change, test_user, client):
    await part("Bea", reviews=["docs"])
    ticket = await under(epic)
    await change(ticket, assignee_id=crew["Post"].id)
    asked = await _asked(epic)
    assert set(asked) == {test_user.id}
    assert "Post worked on a ticket under it" in asked[test_user.id].body


async def test_whoever_named_the_owner_and_then_did_a_ticket_under_it(part, crew, epic, under, change, test_user, kim, client, test_project):
    r = await client.post(f"/api/projects/{test_project.id}/issues", headers=_headers(kim), json={
        "title": "Kim's", "issue_type": "epic", "owner_id": crew["Post"].id})
    theirs = await OxydeIssue.objects.get(id=r.json()["id"])
    ritual = await OxydeRitual.objects.get(name="looked-at")
    r = await client.post(f"/api/rituals/{ritual.id}/attest-issue/{theirs.id}", headers=_headers(crew["Ada"]), json={"note": "Done."})
    assert r.json()["asked"] == ["Post"]
    await change(await under(theirs), assignee_id=kim.id)
    asked = await _asked(theirs)
    assert set(asked) == {test_user.id}
    assert "whoever worked on a ticket under it also said that it is in Post's part" in asked[test_user.id].body


@pytest.mark.parametrize("did_one", [False, True])
async def test_it_does_not_pass_when_its_owner_did_a_ticket_under_it(
    part, crew, passing, client, test_project, auth_headers, under, change, attest_on, did_one,
):
    r = await client.post(f"/api/projects/{test_project.id}/issues", headers=auth_headers, json={
        "title": "Goal", "issue_type": "epic", "owner_id": crew["Post"].id})
    epic = await OxydeIssue.objects.get(id=r.json()["id"])
    ticket = await under(epic)
    if did_one:
        await change(ticket, assignee_id=crew["Post"].id)
    assert bool((await attest_on(epic, crew["Post"]))["approved_at"]) is not did_one


async def test_too_many_to_look_through_waits_for_an_admin(epic, crew, under, monkeypatch, ritual, client, test_user):
    await under(epic)
    monkeypatch.setattr(owner_review, "_MOST_UNDER", 1)
    await under(epic)
    asked = await _asked(epic)
    assert set(asked) == {test_user.id} and "too many tickets are or were under it" in asked[test_user.id].body
    assert (await _approve(client, ritual, epic, crew["Post"])).status_code == 403


async def test_a_ticket_that_is_deleted_takes_its_history(epic, crew, under, client, auth_headers):
    ticket = await under(epic, assignee_id=crew["Post"].id)
    assert set(await _asked(epic)) == {crew["Bea"].id}
    assert (await client.delete(f"/api/issues/{ticket.id}", headers=auth_headers)).status_code in (200, 204)
    assert set(await _asked(epic)) == {crew["Post"].id}


async def test_a_ticket_that_moves_to_another_project_was_under_it(epic, crew, under, client, auth_headers, test_team):
    ticket = await under(epic)
    other = (await client.post(f"/api/teams/{test_team.id}/projects", headers=auth_headers, json={"name": "Other", "key": "OTH"}))
    assert other.status_code == 201, other.text
    r = await client.post(f"/api/issues/{ticket.id}/move", headers=auth_headers, json={"project_id": other.json()["id"]})
    assert r.status_code == 200, r.text
    r = await client.patch(f"/api/issues/{ticket.id}", headers=auth_headers, json={"assignee_id": crew["Post"].id})
    assert r.status_code == 200, r.text
    assert set(await _asked(epic)) == {crew["Bea"].id}


async def test_tickets_under_each_other_in_a_loop(epic, crew, under):
    """Two concurrent edits can leave one; neither walk goes round for ever."""
    ticket = await under(epic, assignee_id=crew["Bea"].id)
    await OxydeIssue.objects.filter(id=epic.id).update(parent_id=ticket.id)
    assert await owner_review._under(epic.id) == [ticket.id]
    assert [i for i, _ in await owner_review.above(epic.id)] == [ticket.id]


@pytest.mark.parametrize("passes", [False, True])
async def test_deleting_the_ticket_in_between_hides_nobody(
    part, crew, ritual, epic, under, change, client, auth_headers, attest_on, test_project, passes,
):
    """Its history goes, and what is under it still says whose work it was."""
    if passes:
        await part("Bea", reviews=["docs"])
        await OxydeRitual.objects.filter(id=ritual.id).update(owner_review=OwnerReview.PASS)
        r = await client.post(f"/api/projects/{test_project.id}/issues", headers=auth_headers, json={
            "title": "Goal", "issue_type": "epic", "owner_id": crew["Post"].id})
        epic = await OxydeIssue.objects.get(id=r.json()["id"])
    between = await under(epic)
    now, before = await under(between), await under(between)
    await change(before, parent_id=None)
    await change(now, assignee_id=crew["Post"].id)
    assert (await client.delete(f"/api/issues/{between.id}", headers=_headers(crew["Post"]))).status_code == 204
    assert set(await owner_review._under(epic.id)) == {now.id, before.id}
    if passes:
        assert (await attest_on(epic, crew["Post"]))["approved_at"] is None
    else:
        assert set(await _asked(epic)) == {crew["Bea"].id}
        assert (await _approve(client, ritual, epic, crew["Post"])).status_code == 403


@pytest.mark.asks_by_hand("the ritual is switched off and on by hand")
async def test_approving_a_ticket_under_it_is_no_work_on_it(epic, crew, ritual, under, change, attest_on, client):
    """The ticket closes in the name of whoever approved it, for whoever asked."""
    ticket = await under(epic, assignee_id=crew["Ada"].id, owner_id=crew["Post"].id)
    r = await client.patch(f"/api/issues/{ticket.id}", headers=_headers(crew["Ada"]), json={"status": "done"})
    assert r.status_code == 409
    await attest_on(ticket, crew["Ada"])
    assert (await _approve(client, ritual, ticket, crew["Post"])).status_code == 200
    [closed] = await OxydeIssueActivity.objects.filter(issue_id=ticket.id, new_value="done").all()
    assert closed.user_id == crew["Post"].id
    assert set(await _asked(epic)) == {crew["Post"].id}
    # Reopened and closed by hand is another matter.
    await change(ticket, status="todo")
    await OxydeRitual.objects.filter(id=ritual.id).update(is_active=False)
    await change(ticket, crew["Post"], status="done")
    await OxydeRitual.objects.filter(id=ritual.id).update(is_active=True)
    assert await owner_review._workers_under([ticket.id], ritual) == {crew["Ada"].id, crew["Post"].id}
    assert (await _approve(client, ritual, epic, crew["Post"])).status_code == 403


async def test_whoever_asked_for_it_did_the_work(epic, crew, ritual, under, attest_on, client):
    """Bea asks for the close and never had the ticket; Post's approval closes it."""
    ticket = await under(epic, owner_id=crew["Post"].id)
    await client.patch(f"/api/issues/{ticket.id}", headers=_headers(crew["Bea"]), json={"status": "done"})
    await attest_on(ticket, crew["Ada"])
    assert (await _approve(client, ritual, ticket, crew["Post"])).status_code == 200
    who = await owner_review._workers_under([ticket.id], ritual)
    assert who == {crew["Ada"].id, crew["Bea"].id}


async def test_the_last_answer_is_work_when_it_is_an_attestation(epic, crew, ritual, under, make_ritual, client):
    await OxydeRitual.objects.filter(id=ritual.id).update(conditions=None, trigger=RitualTrigger.TICKET_CLAIM)
    ran = await make_ritual(name="ran-tests", trigger=RitualTrigger.TICKET_CLOSE)
    ticket = await under(epic)
    await OxydeIssue.objects.filter(id=ticket.id).update(claimed_at=datetime.now(timezone.utc))
    r = await client.patch(f"/api/issues/{ticket.id}", headers=_headers(crew["Ada"]), json={"status": "done"})
    assert r.status_code == 409, r.text
    r = await client.post(f"/api/rituals/{ran.id}/attest-issue/{ticket.id}", headers=_headers(crew["Post"]), json={"note": "Ran."})
    assert r.status_code == 200 and (await OxydeIssue.objects.get(id=ticket.id)).status == IssueStatus.DONE
    assert crew["Post"].id in await owner_review._workers_under([ticket.id], ritual)


@pytest.mark.parametrize("nested", [False, True])
@pytest.mark.parametrize("to", ["task", "epic"])
async def test_another_type_and_a_start_in_one_request(epic, crew, under, change, nested, to):
    ticket = await under(epic, issue_type="task" if to == "epic" else "epic") if nested else epic
    if not nested and to == "epic":
        await change(epic, issue_type="task")
    await change(ticket, crew["Post"], issue_type=to, status="in_progress")
    assert set(await _asked(epic)) == {crew["Bea"].id}


async def test_nobody_answers_through_an_agent_after_a_ticket_under_it(epic, crew, kim, under, change, test_user):
    await _created_by(kim, crew["Post"])
    await change(await under(epic), assignee_id=kim.id)
    assert set(await _asked(epic)) == {crew["Bea"].id}


async def test_every_ticket_under_it_is_looked_at(part, crew, ritual, test_project, test_user):
    """More than are read at once, and the worker had the last."""
    ids = []
    for n in range(502):
        issue = await OxydeIssue.objects.create(
            project_id=test_project.id, identifier=f"{test_project.key}-{9000 + n}", number=9000 + n, title="T",
            creator_id=test_user.id, assignee_id=crew["Post"].id if n == 501 else None)
        ids.append(issue.id)
    assert await owner_review._workers_under(ids, ritual) == {crew["Post"].id}


async def test_an_epic_under_it_that_starts_is_nobodys_work(epic, crew, under, change, ritual):
    inner = await under(epic, issue_type="epic")
    ticket = await under(inner)
    await change(ticket, crew["Bea"], status="in_progress")
    assert (await OxydeIssue.objects.get(id=inner.id)).status == IssueStatus.IN_PROGRESS
    assert await owner_review._workers_under([inner.id], ritual) == set()
    await change(inner, issue_type="task")
    assert await owner_review._workers_under([inner.id], ritual) == set(), "it was an epic then"


@pytest.mark.parametrize("sent_back", [False, True])
async def test_an_attestation_under_it_outlives_the_rituals_name(epic, crew, ritual, under, attest_on, client, test_user, sent_back):
    ticket = await under(epic)
    await attest_on(ticket, crew["Post"])
    if sent_back:
        r = await client.post(f"/api/rituals/{ritual.id}/reject-issue/{ticket.id}", headers=_headers(test_user), json={"note": "No."})
        assert r.status_code == 200, r.text
    renamed = await OxydeRitual.objects.get(id=ritual.id)
    renamed.name = "seen"
    assert crew["Post"].id in await owner_review._workers_under([ticket.id], renamed)


async def test_one_that_fails_leaves_the_others_asked(epic, crew, under, change, client, auth_headers, monkeypatch):
    inner = await under(epic)
    ticket = await under(inner)
    ask = who_is_asked.ask_again

    async def fails(project_id, *, issue_id=None, of_admins=False):
        if issue_id == inner.id:
            raise RuntimeError("no")
        await ask(project_id, issue_id=issue_id, of_admins=of_admins)
    monkeypatch.setattr(who_is_asked, "ask_again", fails)
    await change(ticket, assignee_id=crew["Post"].id)
    assert set(await _asked(epic)) == {crew["Bea"].id}

    async def cannot(*_):
        raise RuntimeError("no")
    monkeypatch.setattr(owner_review, "above", cannot)
    assert (await client.delete(f"/api/issues/{(await under(inner)).id}", headers=auth_headers)).status_code == 204


async def test_a_project_that_is_deleted_takes_its_history(epic, crew, under, client, auth_headers, test_team):
    ticket = await under(epic)
    other = (await client.post(f"/api/teams/{test_team.id}/projects", headers=auth_headers, json={"name": "Other", "key": "OTH"})).json()
    await client.post(f"/api/issues/{ticket.id}/move", headers=auth_headers, json={"project_id": other["id"]})
    await client.patch(f"/api/issues/{ticket.id}", headers=auth_headers, json={"assignee_id": crew["Post"].id})
    assert set(await _asked(epic)) == {crew["Bea"].id}
    assert (await client.delete(f"/api/projects/{other['id']}", headers=auth_headers)).status_code == 204
    assert set(await _asked(epic)) == {crew["Post"].id}


async def test_a_start_looks_at_the_epic_once(epic, crew, under, change, monkeypatch):
    ticket, asked, ask = await under(epic), [], who_is_asked.ask_again

    async def counted(project_id, *, issue_id=None, of_admins=False):
        asked.append(issue_id)
        await ask(project_id, issue_id=issue_id, of_admins=of_admins)
    monkeypatch.setattr(who_is_asked, "ask_again", counted)
    await change(ticket, crew["Ada"], status="in_progress")
    assert asked.count(epic.id) == 1


async def _ask_to_close(client, ticket, who):
    r = await client.patch(f"/api/issues/{ticket.id}", headers=_headers(who), json={"status": "done"})
    assert r.status_code == 409, r.text


async def test_a_request_called_off_covers_nobodys_close(epic, crew, ritual, under, change, attest_on, client, test_user):
    """Post cancels what Ada asked for, reopens the ticket and closes it by hand."""
    ticket = await under(epic)
    await _ask_to_close(client, ticket, crew["Ada"])
    await change(ticket, crew["Post"], status="canceled")
    await change(ticket, crew["Post"], status="todo")
    await attest_on(ticket, crew["Ada"])
    assert (await _approve(client, ritual, ticket, test_user)).status_code == 200
    await change(ticket, crew["Post"], status="done")
    assert crew["Post"].id in await owner_review._workers_under([ticket.id], ritual)
    assert (await _approve(client, ritual, epic, crew["Post"])).status_code == 403


@pytest.mark.parametrize("before", ["an automatic ritual", "asked and canceled"])
async def test_an_earlier_request_leaves_an_approver_one(
    epic, crew, ritual, under, change, attest_on, make_ritual, client, before,
):
    ticket = await under(epic, owner_id=crew["Post"].id)
    if before == "an automatic ritual":
        ran = await make_ritual(name="ran-tests", trigger=RitualTrigger.TICKET_CLOSE)
        r = await client.post(f"/api/rituals/{ran.id}/attest-issue/{ticket.id}", headers=_headers(crew["Ada"]), json={"note": "Ran."})
        assert r.status_code == 200, r.text
    else:
        await _ask_to_close(client, ticket, crew["Ada"])
        await change(ticket, crew["Ada"], status="canceled")
        await change(ticket, crew["Ada"], status="todo")
    await _ask_to_close(client, ticket, crew["Ada"])
    await attest_on(ticket, crew["Ada"])
    assert (await _approve(client, ritual, ticket, crew["Post"])).status_code == 200
    assert (await OxydeIssue.objects.get(id=ticket.id)).status == IssueStatus.DONE
    assert await owner_review._workers_under([ticket.id], ritual) == {crew["Ada"].id}
    assert set(await _asked(epic)) == {crew["Post"].id}


async def test_a_close_by_hand_after_the_answers_move_failed(epic, crew, ritual, under, change, attest_on, client, monkeypatch):
    ticket = await under(epic, owner_id=crew["Post"].id)
    await _ask_to_close(client, ticket, crew["Ada"])
    await attest_on(ticket, crew["Ada"])

    async def fails(*_):
        raise RuntimeError("no")
    with monkeypatch.context() as m:
        m.setattr(IssueService, "move", fails)
        await _approve(client, ritual, ticket, crew["Post"])
    assert (await OxydeIssue.objects.get(id=ticket.id)).status != IssueStatus.DONE
    await change(ticket, crew["Post"], status="done")
    assert crew["Post"].id in await owner_review._workers_under([ticket.id], ritual)


@pytest.mark.parametrize("order", ["down", "up"])
async def test_what_left_first_is_still_found_after_a_delete(epic, crew, under, change, client, auth_headers, order):
    """The one in between is taken out, then deleted; so is one below it.
    Nobody's history says anything of it, and the epic is not under itself."""
    outer = await under(epic)
    inner = await under(outer)
    ticket = await under(inner, assignee_id=crew["Post"].id)
    left = await under(inner)
    await change(left, parent_id=None)
    said = await OxydeIssueActivity.objects.filter(issue_id__in=[ticket.id, left.id]).count()
    await change(outer, parent_id=None)
    await change(epic, parent_id=outer.id)
    await change(epic, parent_id=None)
    for gone in (outer, inner) if order == "down" else (inner, outer):
        assert (await client.delete(f"/api/issues/{gone.id}", headers=auth_headers)).status_code == 204
    assert set(await owner_review._under(epic.id)) == {ticket.id, left.id}
    assert set(await _asked(epic)) == {crew["Bea"].id}
    assert await OxydeIssueActivity.objects.filter(issue_id__in=[ticket.id, left.id]).count() == said
    kept = await OxydeIssueFormerParent.objects.all()
    assert all(k.issue_id != k.parent_id for k in kept)
    assert len({(k.issue_id, k.parent_id) for k in kept}) == len(kept)
    await client.delete(f"/api/issues/{ticket.id}", headers=auth_headers)
    assert ticket.id not in {k.issue_id for k in await OxydeIssueFormerParent.objects.all()}


async def test_a_deleted_project_in_between_hides_nobody(epic, crew, under, change, client, auth_headers, test_team):
    outer = await under(epic)
    inner = await under(outer)
    ticket = await under(inner, assignee_id=crew["Post"].id)
    await change(ticket, parent_id=None)
    other = (await client.post(f"/api/teams/{test_team.id}/projects", headers=auth_headers, json={"name": "Other", "key": "OTH"})).json()
    r = await client.post(f"/api/issues/{outer.id}/move", headers=auth_headers, json={"project_id": other["id"], "with_children": True})
    assert r.status_code == 200, r.text
    assert (await OxydeIssue.objects.get(id=inner.id)).project_id == other["id"]
    assert (await client.delete(f"/api/projects/{other['id']}", headers=auth_headers)).status_code == 204
    assert await owner_review._under(epic.id) == [ticket.id]
    assert set(await _asked(epic)) == {crew["Bea"].id}


async def test_what_a_ticket_was_under_is_kept_once(epic, under, change, client, auth_headers):
    """It was under two tickets of the epic, and both are deleted."""
    one, two = await under(epic), await under(epic)
    ticket = await under(one)
    await change(ticket, parent_id=two.id)
    for gone in (one, two):
        assert (await client.delete(f"/api/issues/{gone.id}", headers=auth_headers)).status_code == 204
    kept = await OxydeIssueFormerParent.objects.all()
    assert [(k.issue_id, k.parent_id) for k in kept] == [(ticket.id, epic.id)]


async def test_deleting_one_with_many_under_it(epic, under, client, auth_headers, test_project, test_user):
    """More than are written at once."""
    between = await under(epic)
    ids = {(await OxydeIssue.objects.create(
        project_id=test_project.id, identifier=f"{test_project.key}-{9000 + n}", number=9000 + n, title="T",
        creator_id=test_user.id, parent_id=between.id)).id for n in range(502)}
    assert (await client.delete(f"/api/issues/{between.id}", headers=auth_headers)).status_code == 204
    assert set(await owner_review._under(epic.id)) == ids


@pytest.mark.parametrize("what", ["ticket", "project"])
async def test_too_much_to_write_down_waits_for_an_admin(
        epic, under, change, monkeypatch, client, auth_headers, test_team, test_user, crew, ritual, what):
    """Deleting a lot is no way round the rule (CHT-2777)."""
    between = await under(epic)
    for _ in range(3):
        await change(await under(between), parent_id=None)
    gone = f"issues/{between.id}"
    if what == "project":
        other = (await client.post(f"/api/teams/{test_team.id}/projects", headers=auth_headers, json={"name": "Other", "key": "OTH"})).json()
        r = await client.post(f"/api/issues/{between.id}/move", headers=auth_headers, json={"project_id": other["id"]})
        assert r.status_code == 200, r.text
        gone = f"projects/{other['id']}"
    monkeypatch.setattr(owner_review, "_MOST_PAIRS", 2)
    assert (await client.delete(f"/api/{gone}", headers=auth_headers)).status_code == 204
    [kept] = await OxydeIssueFormerParent.objects.all()
    assert kept.issue_id == kept.parent_id == epic.id
    asked = await _asked(epic)
    assert set(asked) == {test_user.id} and "too many tickets are or were under it" in asked[test_user.id].body
    assert (await _approve(client, ritual, epic, crew["Post"])).status_code == 403
    # Whatever it is put under waits too, also once it is gone itself.
    goal = await under(epic)
    await change(goal, parent_id=None)
    assert await owner_review._under(goal.id) == []
    await change(epic, parent_id=goal.id)
    assert await owner_review._under(goal.id) is None
    monkeypatch.undo()
    assert (await client.delete(f"/api/issues/{epic.id}", headers=auth_headers)).status_code == 204
    assert await owner_review._under(goal.id) is None


async def test_what_goes_with_a_project_is_not_counted(under, epic, monkeypatch, client, auth_headers, test_team):
    """Its own tickets under each other are no reason to give up."""
    outer = await under(epic)
    for _ in range(4):
        await under(outer)
    other = (await client.post(f"/api/teams/{test_team.id}/projects", headers=auth_headers, json={"name": "Other", "key": "OTH"})).json()
    r = await client.post(f"/api/issues/{outer.id}/move", headers=auth_headers, json={"project_id": other["id"], "with_children": True})
    assert r.status_code == 200, r.text
    monkeypatch.setattr(owner_review, "_MOST_PAIRS", 2)
    assert (await client.delete(f"/api/projects/{other['id']}", headers=auth_headers)).status_code == 204
    assert await owner_review._under(epic.id) == []


async def test_a_mark_goes_on_when_its_project_is_deleted_and_is_there_once(
        epic, under, change, monkeypatch, client, auth_headers, test_team):
    """Moving a marked ticket away and deleting the project hides nothing."""
    between = await under(epic)
    for _ in range(2):
        gone = await under(between)
        await under(gone)
        with monkeypatch.context() as m:
            m.setattr(owner_review, "_MOST_PAIRS", 1)
            assert (await client.delete(f"/api/issues/{gone.id}", headers=auth_headers)).status_code == 204
        marks = [(k.issue_id, k.parent_id) for k in await OxydeIssueFormerParent.objects.all()]
        assert sorted(marks) == sorted([(between.id, between.id), (epic.id, epic.id)])
    goal = await under(epic)
    await change(goal, parent_id=None)
    await change(between, parent_id=goal.id)
    other = (await client.post(f"/api/teams/{test_team.id}/projects", headers=auth_headers, json={"name": "Other", "key": "OTH"})).json()
    r = await client.post(f"/api/issues/{between.id}/move", headers=auth_headers, json={"project_id": other["id"]})
    assert r.status_code == 200, r.text
    await change(between, parent_id=None)
    assert (await client.delete(f"/api/projects/{other['id']}", headers=auth_headers)).status_code == 204
    assert await owner_review._under(goal.id) is None


@pytest.mark.asks_by_hand("it calls deleting() and deletes nothing")
@pytest.mark.parametrize("most,under_it_still", [(5, True), (6, True), (6, False)])
async def test_the_limit_is_on_the_pairs_it_looks_at(epic, under, change, monkeypatch, most, under_it_still):
    """Three tickets, each under the deleted one and the epic: six."""
    between = await under(epic)
    await change(between, parent_id=None)
    await change(between, parent_id=epic.id)  # that it was under nothing is no pair
    left = {(await under(between)).id for _ in range(3)}
    if not under_it_still:
        await change(between, parent_id=None)
    looked, real = [], owner_review.execute_raw

    async def counted(sql, params):
        rows = await real(sql, params)
        looked.append(len(rows))
        return rows
    monkeypatch.setattr(owner_review, "execute_raw", counted)
    monkeypatch.setattr(owner_review, "_MOST_PAIRS", most)
    await owner_review.deleting(issue_id=between.id)
    assert looked[0] == 6
    kept = {(k.issue_id, k.parent_id) for k in await OxydeIssueFormerParent.objects.all()}
    assert kept == ({(epic.id, epic.id)} if most == 5 else {(i, epic.id) for i in left})
    if most == 5:
        monkeypatch.setattr(owner_review, "_MOST_PAIRS", 2)
        looked.clear()
        await owner_review.deleting(issue_id=between.id)
        assert looked[0] == 3, "the search itself stops there"


async def test_deleting_an_epic_of_many_tickets_is_nothing_special(epic, under, change, client, auth_headers, test_project, test_user):
    """With the real limit; the epic was put under its goal later."""
    gone = await under(epic)
    await change(gone, parent_id=None)
    await change(gone, parent_id=epic.id)
    await OxydeIssue.objects.bulk_create([
        OxydeIssue(
            project_id=test_project.id, identifier=f"{test_project.key}-{9000 + n}", number=9000 + n, title="T",
            creator_id=test_user.id, parent_id=gone.id)
        for n in range(1500)], batch_size=200)
    assert (await client.delete(f"/api/issues/{gone.id}", headers=auth_headers)).status_code == 204
    assert len(await owner_review._under(epic.id)) == 1500


@pytest.mark.parametrize("was", ["in its history", "through one deleted before"])
async def test_what_goes_too_is_not_counted_by_its_past(under, epic, change, monkeypatch, client, auth_headers, test_team, was):
    outer = await under(epic)
    other = (await client.post(f"/api/teams/{test_team.id}/projects", headers=auth_headers, json={"name": "Other", "key": "OTH"})).json()
    middle = await under(outer)
    for _ in range(3):
        one = await under(outer if was == "in its history" else middle)
        await change(one, parent_id=None)
        r = await client.post(f"/api/issues/{one.id}/move", headers=auth_headers, json={"project_id": other["id"]})
        assert r.status_code == 200, r.text
    assert (await client.delete(f"/api/issues/{middle.id}", headers=auth_headers)).status_code == 204
    r = await client.post(f"/api/issues/{outer.id}/move", headers=auth_headers, json={"project_id": other["id"]})
    assert r.status_code == 200, r.text
    await OxydeIssueFormerParent.objects.filter(parent_id=epic.id).delete()  # not what this is about
    monkeypatch.setattr(owner_review, "_MOST_PAIRS", 2)
    assert (await client.delete(f"/api/projects/{other['id']}", headers=auth_headers)).status_code == 204
    assert await owner_review._under(epic.id) is not None


async def test_what_it_was_under_may_be_gone_already(epic, under, change, client, auth_headers):
    """The history still names it."""
    first, between = await under(epic), await under(epic)
    await change(between, parent_id=first.id)
    await change(between, parent_id=epic.id)
    ticket = await under(between)
    for gone in (first, between):
        assert (await client.delete(f"/api/issues/{gone.id}", headers=auth_headers)).status_code == 204
    assert await owner_review._under(epic.id) == [ticket.id]
