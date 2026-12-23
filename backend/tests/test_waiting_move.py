"""One module opens, settles and ends a request to start or close a
ticket (CHT-2540). What it does is tested where tickets and rituals are."""
import asyncio
import ast
from pathlib import Path

import app.services
from app.enums import ActivityType
from app.oxyde_models.issue import OxydeIssueActivity, OxydeTicketLimbo, OxydeTicketLimboBlocker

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


async def test_an_admin_clearing_a_ticket_twice_at_once_ends_each_request_once(
    client, auth_headers, test_issue, test_user, gate_claim_ritual,
):
    """The second finds nothing left, and doesn't write over the first (CHT-2489)."""
    asked = await client.patch(f"/api/issues/{test_issue.id}", headers=auth_headers, json={"status": "in_progress"})
    assert asked.status_code == 409, asked.text

    answers = await asyncio.gather(*[
        client.post("/api/rituals/force-clear-ticket-limbo", params={"issue_id": test_issue.id}, headers=auth_headers)
        for _ in range(3)
    ])

    assert sorted(r.status_code for r in answers) == [200, 400, 400]
    assert next(r.json() for r in answers if r.is_success) == {
        "message": "Cleared 1 ticket limbo record(s)", "cleared_count": 1}
    assert {r.json()["detail"] for r in answers if not r.is_success} == {"Issue has no pending ticket limbo"}
    [intent] = await OxydeTicketLimbo.objects.filter(issue_id=test_issue.id).all()
    [blocker] = await OxydeTicketLimboBlocker.objects.filter(limbo_id=intent.id).all()
    assert (intent.cleared_by_id, blocker.resolved_by_id) == (test_user.id, test_user.id)
    assert intent.cleared_at and blocker.resolved_at
    canceled = await OxydeIssueActivity.objects.filter(
        issue_id=test_issue.id, activity_type=ActivityType.INTENT_CANCELED).all()
    assert [(a.user_id, a.new_value) for a in canceled] == [(test_user.id, "claim")]
