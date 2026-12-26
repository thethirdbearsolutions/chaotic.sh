"""One module opens, settles and ends a request to start or close a
ticket (CHT-2540). What it does is tested where tickets and rituals are."""
import asyncio
import ast
from datetime import datetime, timezone
from pathlib import Path

import pytest
from oxyde import AsyncDatabase, PoolSettings

import app.services
from app.config import get_settings
from app.enums import ActivityType, ApprovalMode, LimboType, RitualTrigger
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity, OxydeTicketLimbo, OxydeTicketLimboBlocker
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.ritual import OxydeRitual, OxydeRitualAttestation
from app.services import waiting_move
from app.services.inbox_service import InboxService

SERVICES = Path(app.services.__file__).parent


def _imports(name: str) -> set[str]:
    """Every module and name `name` imports, inside functions too."""
    found = set()
    for node in ast.walk(ast.parse((SERVICES / f"{name}.py").read_text())):
        if isinstance(node, ast.ImportFrom):
            names = {alias.name for alias in node.names}
            # Through the package, `services.IssueService` would go unseen.
            assert not names & {"services", "*"}
            found |= {node.module or "", *names}
        elif isinstance(node, ast.Import):
            names = {alias.name for alias in node.names}
            assert "app.services" not in names
            found |= names
    return {name.split(".")[-1] for name in found}


def test_the_services_call_it_and_it_calls_neither():
    # The package exports the classes too: `from app.services import IssueService`.
    tickets, rituals = {"issue_service", "IssueService"}, {"ritual_service", "RitualService"}
    assert not _imports("waiting_move") & (tickets | rituals)
    assert not _imports("ritual_service") & tickets
    for service in ("issue_service", "ritual_service"):
        assert "waiting_move" in _imports(service)


def _reached_from(name: str) -> set[str]:
    """Every module of the app that service `name` leads to, through as many
    others as it takes, and outside the services too."""
    app_dir = SERVICES.parent
    files = {
        ".".join(p.relative_to(app_dir.parent).with_suffix("").parts).removesuffix(".__init__"): p
        for p in app_dir.rglob("*.py")
    }
    seen, todo = set(), [f"app.services.{name}"]
    while todo:
        for node in ast.walk(ast.parse(files[todo.pop()].read_text())):
            if isinstance(node, ast.ImportFrom):
                assert not node.level  # a relative import would go unseen
                # A name that is no module, `IssueService`, is the package's own.
                found = {n if (n := f"{node.module}.{a.name}") in files else node.module for a in node.names}
            elif isinstance(node, ast.Import):
                found = {alias.name for alias in node.names}
            else:
                continue
            new = (found & files.keys()) - seen
            seen |= new
            todo += new
    return {found.removeprefix("app.services.") for found in seen}


def test_what_a_tickets_change_calls_never_leads_to_what_moves_tickets():
    """CHT-2699: whoever changes a ticket says so in `ticket_changed`, which
    asks people about its rituals. Those who move tickets are above it. (It
    does lead back to itself, through the access rules: they read projects,
    and deleting a project says that its tickets went.)"""
    movers = {"waiting_move", "ritual_service", "issue_service", "issue_move_service", "epics", "claim_leases"}
    assert not _reached_from("ticket_changed") & movers
    assert "who_is_asked" in _imports("ticket_changed")


CLEAR = "/api/rituals/force-clear-ticket-limbo"


@pytest.fixture
async def two_requests(client, auth_headers, test_issue, test_user2, gate_claim_ritual, gate_close_ritual):
    """The caller waits to start the ticket, somebody else to close it."""
    asked = await client.patch(f"/api/issues/{test_issue.id}", headers=auth_headers, json={"status": "in_progress"})
    assert asked.status_code == 409, asked.text
    close = await OxydeTicketLimbo.objects.create(
        issue_id=test_issue.id, limbo_type=LimboType.CLOSE, requested_by_id=test_user2.id)
    await OxydeTicketLimboBlocker.objects.create(limbo_id=close.id, ritual_id=gate_close_ritual.id)
    return test_issue


async def _waiting(issue):
    """How many requests, blockers and inbox entries are open on it."""
    intents = await OxydeTicketLimbo.objects.filter(issue_id=issue.id).all()
    blockers = await OxydeTicketLimboBlocker.objects.filter(limbo_id__in=[i.id for i in intents]).all()
    entries = await OxydeInboxEntry.objects.filter(issue_id=issue.id).all()
    return (sum(i.cleared_at is None for i in intents), sum(b.resolved_at is None for b in blockers),
            sum(e.resolved_at is None for e in entries))


async def _canceled(issue):
    return [(a.user_id, a.new_value) for a in await OxydeIssueActivity.objects.filter(
        issue_id=issue.id, activity_type=ActivityType.INTENT_CANCELED).all()]


async def test_clearing_by_hand_ends_every_request_and_says_whose_each_was(
    client, auth_headers, two_requests, test_user, test_user2, captured_broadcasts,
):
    assert await _waiting(two_requests) == (2, 2, 1)

    r = await client.post(CLEAR, params={"issue_id": two_requests.id}, headers=auth_headers)

    assert (r.status_code, r.json()) == (200, {"message": "Cleared 2 ticket limbo record(s)", "cleared_count": 2})
    assert await _waiting(two_requests) == (0, 0, 0)
    assert sorted(await _canceled(two_requests)) == [(test_user.id, "claim"), (test_user.id, "close")]
    told = [m["data"] for _, m in captured_broadcasts if m["type"] == "intent_canceled"]
    assert sorted((d["limbo_type"], d["user_id"], d["intent_initiator_id"]) for d in told) == [
        ("claim", test_user.id, test_user.id), ("close", test_user.id, test_user2.id)]


@pytest.mark.asks_by_hand("its rows are written by hand")
async def test_clearing_by_hand_is_all_or_nothing(two_requests, test_user, captured_broadcasts, monkeypatch):
    real, written = OxydeIssueActivity.objects.create, []

    async def second_fails(**row):
        if row["activity_type"] == ActivityType.INTENT_CANCELED:
            written.append(row)
            if len(written) == 2:
                raise RuntimeError("no room")
        return await real(**row)
    monkeypatch.setattr(OxydeIssueActivity.objects, "create", second_fails)

    with pytest.raises(RuntimeError, match="no room"):
        await waiting_move.force_clear(two_requests, test_user.id)

    assert await _waiting(two_requests) == (2, 2, 1)
    assert await _canceled(two_requests) == [] == [m for _, m in captured_broadcasts if m["type"] == "intent_canceled"]


async def test_asking_again_right_after_a_clear_still_asks_somebody(
    client, auth_headers, test_issue, gate_claim_ritual, monkeypatch,
):
    """The retry lands before the clear has finished saying so. Its own
    inbox entry must stay (PR #874 review 1)."""
    async def ask():
        r = await client.patch(f"/api/issues/{test_issue.id}", headers=auth_headers, json={"status": "in_progress"})
        assert r.status_code == 409, r.text
    await ask()
    real = waiting_move.announce

    async def then_ask_again(*args, **kwargs):
        monkeypatch.setattr(waiting_move, "announce", real)
        await ask()
        await real(*args, **kwargs)
    monkeypatch.setattr(waiting_move, "announce", then_ask_again)

    r = await client.post(CLEAR, params={"issue_id": test_issue.id}, headers=auth_headers)

    assert r.status_code == 200, r.text
    assert await _waiting(test_issue) == (1, 1, 1)


@pytest.mark.parametrize("how", ["canceled", "moved"])
async def test_asking_again_right_after_a_cancel_or_a_move_still_asks_somebody(
    client, auth_headers, test_issue, test_team, test_user, gate_claim_ritual, monkeypatch, how,
):
    """As after a clear (CHT-2604)."""
    there = await _another_project(test_team)
    await OxydeRitual.objects.create(
        project_id=there.id, name="there", prompt="?", trigger=RitualTrigger.TICKET_CLAIM, approval_mode=ApprovalMode.GATE)

    async def ask():
        r = await client.patch(f"/api/issues/{test_issue.id}", headers=auth_headers, json={"status": "in_progress"})
        assert r.status_code == 409, r.text
    await ask()
    real = waiting_move.announce

    async def then_ask_again(*args, **kwargs):
        monkeypatch.setattr(waiting_move, "announce", real)
        await ask()
        await real(*args, **kwargs)
    monkeypatch.setattr(waiting_move, "announce", then_ask_again)

    issue = f"/api/issues/{test_issue.id}"
    if how == "canceled":
        r = await client.patch(issue, headers=auth_headers, json={"status": "canceled"})
    else:
        r = await client.post(f"{issue}/move", headers=auth_headers, json={"project_id": there.id})

    assert r.is_success, r.text
    assert await _waiting(test_issue) == (1, 1, 1)


async def _another_project(team):
    return await OxydeProject.objects.create(team_id=team.id, name="Other", key="OTH")


@pytest.mark.parametrize("how", ["canceled", "moved"])
async def test_a_cancel_or_a_move_that_cannot_settle_is_not_saved(
    client, auth_headers, test_issue, test_project, test_team, gate_claim_ritual, captured_broadcasts, monkeypatch, how,
):
    there = await _another_project(test_team)
    issue = f"/api/issues/{test_issue.id}"
    assert (await client.patch(issue, headers=auth_headers, json={"status": "in_progress"})).status_code == 409
    captured_broadcasts.clear()

    async def no_room(*args, **kwargs):
        raise RuntimeError("no room")
    monkeypatch.setattr(InboxService, "settle", no_room)

    with pytest.raises(RuntimeError, match="no room"):
        if how == "canceled":
            await client.patch(issue, headers=auth_headers, json={"status": "canceled"})
        else:
            await client.post(f"{issue}/move", headers=auth_headers, json={"project_id": there.id})

    now = await OxydeIssue.objects.get(id=test_issue.id)
    assert (now.status, now.project_id) == (test_issue.status, test_project.id)
    assert await _waiting(test_issue) == (1, 1, 1)
    assert captured_broadcasts == []


async def test_a_move_settles_what_was_asked_about_every_ticket_in_it(
    client, auth_headers, test_issue, test_project, test_team, gate_claim_ritual,
):
    there = await _another_project(test_team)
    made = await client.post(f"/api/projects/{test_project.id}/issues", headers=auth_headers, json={
        "title": "under it", "parent_id": test_issue.id})
    child = await OxydeIssue.objects.get(id=made.json()["id"])
    for issue in (test_issue, child):
        r = await client.patch(f"/api/issues/{issue.id}", headers=auth_headers, json={"status": "in_progress"})
        assert r.status_code == 409, r.text
        assert await _waiting(issue) == (1, 1, 1)

    r = await client.post(
        f"/api/issues/{test_issue.id}/move", headers=auth_headers, json={"project_id": there.id, "with_children": True})

    assert r.is_success, r.text
    assert [await _waiting(issue) for issue in (test_issue, child)] == [(0, 0, 0)] * 2


@pytest.mark.asks_by_hand("its rows are written by hand")
async def test_the_sweep_leaves_a_request_that_still_waits_on_another_ritual(
    test_project, test_issue, test_user, test_user2, gate_claim_ritual, make_ritual,
):
    """One ritual is approved; the other is attested and waits for its review."""
    other = await make_ritual(name="other", trigger=RitualTrigger.TICKET_CLAIM, approval_mode=ApprovalMode.REVIEW)
    request = await OxydeTicketLimbo.objects.create(
        issue_id=test_issue.id, limbo_type=LimboType.CLAIM, requested_by_id=test_user.id)
    now = datetime.now(timezone.utc)
    for ritual, approval in (
        (gate_claim_ritual, {"approved_by": test_user2.id, "approved_at": now}), (other, {}),
    ):
        await OxydeTicketLimboBlocker.objects.create(limbo_id=request.id, ritual_id=ritual.id)
        await OxydeRitualAttestation.objects.create(
            ritual_id=ritual.id, issue_id=test_issue.id, attested_by=test_user.id, attested_at=now, **approval)

    assert await waiting_move.settle_orphans(test_project.id) == 1

    blockers = {b.ritual_id: b.resolved_by_id for b in await OxydeTicketLimboBlocker.objects.filter(
        limbo_id=request.id).all()}
    assert blockers == {gate_claim_ritual.id: test_user2.id, other.id: None}
    assert (await OxydeTicketLimbo.objects.get(id=request.id)).cleared_at is None


async def test_the_sweep_leaves_what_an_admin_ended_meanwhile(
    test_project, test_issue, test_user, test_user2, gate_claim_ritual, monkeypatch,
):
    """The admin clears the request between the sweep's look and its writes
    (CHT-2605)."""
    request = await OxydeTicketLimbo.objects.create(
        issue_id=test_issue.id, limbo_type=LimboType.CLAIM, requested_by_id=test_user.id)
    await OxydeTicketLimboBlocker.objects.create(limbo_id=request.id, ritual_id=gate_claim_ritual.id)
    now = datetime.now(timezone.utc)
    await OxydeRitualAttestation.objects.create(
        ritual_id=gate_claim_ritual.id, issue_id=test_issue.id, attested_by=test_user.id, attested_at=now,
        approved_by=test_user.id, approved_at=now)
    look, looks = OxydeRitualAttestation.objects.filter, []

    def then_clear(**where):
        query = look(**where)

        class Query:
            async def all(self):
                found = await query.all()
                looks.append(where)
                if len(looks) == 1:
                    assert await waiting_move.force_clear(test_issue, test_user2.id) == 1
                return found
        return Query()
    monkeypatch.setattr(OxydeRitualAttestation.objects, "filter", then_clear)

    assert await waiting_move.settle_orphans(test_project.id) == 0

    assert looks
    request = await OxydeTicketLimbo.objects.get(id=request.id)
    [blocker] = await OxydeTicketLimboBlocker.objects.filter(limbo_id=request.id).all()
    assert (request.cleared_by_id, blocker.resolved_by_id) == (test_user2.id, test_user2.id)


@pytest.mark.asks_by_hand("its requests are ended by hand")
async def test_an_answered_request_that_has_yet_to_move_is_not_cleared(client, auth_headers, two_requests):
    await OxydeTicketLimbo.objects.filter(issue_id=two_requests.id).update(
        cleared_at=datetime.now(timezone.utc), move_due=True)

    r = await client.post(CLEAR, params={"issue_id": two_requests.id}, headers=auth_headers)

    assert (r.status_code, r.json()["detail"]) == (400, "Issue has no pending ticket limbo")
    assert all(i.move_due for i in await OxydeTicketLimbo.objects.filter(issue_id=two_requests.id).all())


async def test_an_admin_clearing_a_ticket_twice_at_once_ends_each_request_once(
    client, auth_headers, test_issue, test_user, gate_claim_ritual,
):
    """The second finds nothing left, and doesn't write over the first (CHT-2489)."""
    asked = await client.patch(f"/api/issues/{test_issue.id}", headers=auth_headers, json={"status": "in_progress"})
    assert asked.status_code == 409, asked.text
    # Several connections, as in production: on the harness's one the
    # requests would queue for it, lock or no lock.
    url = get_settings().database_url.replace("sqlite+aiosqlite:///", "sqlite:///")
    await AsyncDatabase(url, overwrite=True, settings=PoolSettings(max_connections=4)).connect()

    answers = await asyncio.gather(*[
        client.post(CLEAR, params={"issue_id": test_issue.id}, headers=auth_headers) for _ in range(3)
    ])

    assert sorted(r.status_code for r in answers) == [200, 400, 400]
    [intent] = await OxydeTicketLimbo.objects.filter(issue_id=test_issue.id).all()
    [blocker] = await OxydeTicketLimboBlocker.objects.filter(limbo_id=intent.id).all()
    assert (intent.cleared_by_id, blocker.resolved_by_id) == (test_user.id, test_user.id)
    assert await _canceled(test_issue) == [(test_user.id, "claim")]
