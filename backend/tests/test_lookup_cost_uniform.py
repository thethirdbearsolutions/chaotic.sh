"""A lookup by a guessable key does the same database work whether the
row is missing or out of the caller's scope (CHT-1805).

Since CHT-1785 the two answer alike: same status, body and headers. The
work behind the answer could still differ: a loader that fetched the row
first and checked access second paid for the access check only when the
row existed, so a caller could time ``ENG-1``, ``ENG-2``, ... of a team it
cannot see and learn which exist. Wall-clock timing is too noisy to test,
so this pins the cause instead: every statement sent to the database is
recorded (its kind, table and SQL text, not its parameters), and for each
guessable-key loader the sequence for a key that exists out of scope must
equal the one for a key that does not exist at all.

The keys: issue identifiers, current and old (CHT-2106), resolved by
``visible_issue_by_identifier`` (REST and MCP); and the names the MCP
resolvers accept: team and project keys, document titles, and an
assignee's email or name. UUID-keyed loaders are not here: an id is not
guessable.
"""
import pytest
import pytest_asyncio
from fastapi import HTTPException
from oxyde.db.pool import AsyncDatabase
from oxyde.db.transaction import AsyncTransaction

from chaotic_mcp_tools import ToolInputError

from app.api.visibility import visible_issue_by_identifier
from app.enums import TeamRole
from app.mcp_server import scope
from app.mcp_server.backend import _resolve_document_id
from app.oxyde_models.document import OxydeDocument
from app.oxyde_models.issue import OxydeIssue
from app.oxyde_models.issue_alias import OxydeIssueAlias
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.team import OxydeTeam, OxydeTeamMember
from app.oxyde_models.user import OxydeUser
from app.schemas.agent import AgentCreate
from app.services.agent_service import AgentService

pytestmark = pytest.mark.asyncio


@pytest.fixture
def statements(monkeypatch):
    """Every statement sent to the database while the test runs, as
    ``(op, table, sql)``: the shape of the work, without the values."""
    seen = []

    def recording(execute):
        async def wrapper(self, ir):
            seen.append((ir.get("op"), ir.get("table"), ir.get("sql")))
            return await execute(self, ir)
        return wrapper

    monkeypatch.setattr(AsyncDatabase, "execute", recording(AsyncDatabase.execute))
    monkeypatch.setattr(AsyncTransaction, "execute", recording(AsyncTransaction.execute))
    return seen


@pytest_asyncio.fixture
async def world(db, test_user, test_user2, test_team, test_project):
    """Team A (test_team): PROJ, where a project-scoped agent works, and
    its sibling ENG, which holds the out-of-scope rows. Team B (test_user2
    and a team-scoped agent): OPS. Every principal below is out of scope
    for ENG."""
    eng = await OxydeProject.objects.create(team_id=test_team.id, name="Engineering", key="ENG")
    issue = await OxydeIssue.objects.create(
        project_id=eng.id, identifier="ENG-1", number=1, title="t", creator_id=test_user.id,
    )
    await OxydeIssueAlias.objects.create(issue_id=issue.id, identifier="ENG-7", project_id=eng.id, number=7)
    await OxydeDocument.objects.create(
        team_id=test_team.id, project_id=eng.id, author_id=test_user.id, title="Roadmap", content="c",
    )
    await OxydeDocument.objects.create(
        team_id=test_team.id, author_id=test_user.id, title="Handbook", content="c",
    )

    team_b = await OxydeTeam.objects.create(name="Ops Team", key="OPST")
    await OxydeTeamMember.objects.create(team_id=team_b.id, user_id=test_user2.id, role=TeamRole.OWNER)
    await OxydeProject.objects.create(team_id=team_b.id, name="Operations", key="OPS")
    await OxydeProject.objects.create(team_id=team_b.id, name="Apps", key="APP")

    project_agent, _, _ = await AgentService().create(
        AgentCreate(name="Proj Bot"), test_user, test_team.id, project_id=test_project.id,
    )
    team_b_agent, _, _ = await AgentService().create(AgentCreate(name="Ops Bot"), test_user2, team_b.id)
    outsider = await OxydeUser.objects.create(email="ada@example.com", hashed_password="x", name="Ada")
    return {
        "team_b_human": test_user2,
        "team_b_agent": team_b_agent,
        "project_agent": project_agent,
        "teamless_human": outsider,
        "_team_a": test_team,
        "_team_b": team_b,
        "_alice": test_user,
    }


PRINCIPALS = ["team_b_human", "team_b_agent", "project_agent", "teamless_human"]


async def _cost(statements, call):
    """The statements ``call`` sends, and what it raised (``None`` if it
    returned)."""
    statements.clear()
    try:
        await call()
        raised = None
    except (HTTPException, ToolInputError) as exc:
        raised = exc
    return list(statements), raised


async def _assert_uniform(statements, existing, missing):
    existing_work, existing_raised = await _cost(statements, existing)
    missing_work, missing_raised = await _cost(statements, missing)
    assert existing_raised is not None and missing_raised is not None
    assert type(existing_raised) is type(missing_raised)
    assert existing_work == missing_work


@pytest.mark.parametrize("principal", PRINCIPALS)
@pytest.mark.parametrize("identifier", ["ENG-1", "eng-1", "ENG-7"])
async def test_issue_identifier_costs_the_same(world, statements, principal, identifier):
    """ENG-1 is a current identifier, ENG-7 an old one (the same issue
    before a move); ENG-404 names nothing."""
    user = world[principal]
    await _assert_uniform(
        statements,
        lambda: visible_issue_by_identifier(user, identifier),
        lambda: visible_issue_by_identifier(user, "ENG-404"),
    )


async def test_an_identifier_in_scope_still_resolves(world, statements):
    """The same lookup, for a caller who can see ENG, still finds the
    issue by its current and its old identifier."""
    alice = world["_alice"]
    for identifier in ("ENG-1", "eng-7"):
        issue, project = await visible_issue_by_identifier(alice, identifier)
        assert issue.identifier == "ENG-1" and project.key == "ENG"


async def test_the_recorder_sees_the_lookup(world, statements):
    """The probe measures something: a lookup's statements are recorded."""
    work, raised = await _cost(statements, lambda: visible_issue_by_identifier(world["team_b_human"], "ENG-1"))
    assert work and isinstance(raised, HTTPException)


@pytest.mark.parametrize("principal", PRINCIPALS)
async def test_mcp_team_key_costs_the_same(world, statements, principal):
    """A team the principal is not in: team A, or for the project agent
    (whose directory is team A's) and the teamless person, team B."""
    user = world[principal]
    foreign = world["_team_a"] if principal.startswith("team_b") else world["_team_b"]
    for resolve in (scope.resolve_team, scope.resolve_member_team):
        await _assert_uniform(
            statements,
            lambda: resolve(user, foreign.key),
            lambda: resolve(user, "NOPE"),
        )


@pytest.mark.parametrize("principal", PRINCIPALS)
async def test_mcp_project_key_costs_the_same(world, statements, principal):
    user = world[principal]
    for name in ("ENG", "Engineering"):
        await _assert_uniform(
            statements,
            lambda: scope.resolve_project(user, name),
            lambda: scope.resolve_project(user, "NOPE"),
        )


@pytest.mark.parametrize("principal", PRINCIPALS)
async def test_mcp_document_title_costs_the_same(world, statements, principal):
    """Roadmap is ENG's, Handbook team A's team-level document: team-wide
    data, out of scope for the project agent too (CHT-1780)."""
    user = world[principal]
    for title in ("Roadmap", "Handbook"):
        await _assert_uniform(
            statements,
            lambda: _resolve_document_id(user, title),
            lambda: _resolve_document_id(user, "No such title"),
        )


@pytest.mark.parametrize("principal", ["team_b_human", "team_b_agent"])
@pytest.mark.parametrize("purpose", ["assign", "filter"])
async def test_mcp_assignee_costs_the_same(world, statements, principal, purpose):
    """Alice is in team A only: out of team B's directory."""
    user = world[principal]
    alice = world["_alice"]
    team_b = world["_team_b"].id
    for value in (alice.email, alice.name):
        await _assert_uniform(
            statements,
            lambda: scope.resolve_assignee(user, team_b, value, purpose=purpose),
            lambda: scope.resolve_assignee(user, team_b, "nobody@example.com", purpose=purpose),
        )
