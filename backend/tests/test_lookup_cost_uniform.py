"""A lookup by a guessable key does the same database work whether the
row is missing or out of the caller's scope (CHT-1805).

Since CHT-1785 the two answer alike: same status, body and headers. The
work behind the answer could still differ: a loader that fetched the row
first and checked access second paid for the access check only when the
row existed, so a caller could time ``ENG-1``, ``ENG-2``, ... of a team it
cannot see and learn which exist. Wall-clock timing is too noisy to test,
so this pins the cause instead, at two levels:

* the statements sent: for each guessable-key loader, the sequence for a
  key that exists out of scope must equal the one for a key that does
  not exist at all, and so must the answer;
* inside the one statement an issue identifier costs: the SQLite VM
  steps, counted with a progress handler that fires on every
  instruction, must be equal too for a current identifier. For an old
  identifier (an alias left by a move) they are not, a known residual
  that ``identifier_lookup_sql`` documents.

The keys: issue identifiers, current and old (CHT-2106), resolved by
``visible_issue_by_identifier`` (REST and MCP); and the names the MCP
resolvers accept: team and project keys, document titles, and an
assignee's email or name. UUID-keyed loaders are not here: an id is not
guessable.

``project_access_sql`` must also say exactly what
``check_user_project_access`` says, or identifier lookups and id-keyed
routes would disagree about who sees a project; the parity test pins it.
"""
import os
import sqlite3

import pytest
import pytest_asyncio
from fastapi import HTTPException
from oxyde import execute_raw
from oxyde.db.pool import AsyncDatabase
from oxyde.db.transaction import AsyncTransaction

from chaotic_mcp_tools import ToolInputError

from app.api.deps import check_user_project_access, project_access_sql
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
from app.services import issue_lookup
from app.services.agent_service import AgentService
from app.services.issue_lookup import identifier_lookup_sql

pytestmark = pytest.mark.asyncio


@pytest.fixture
def statements(monkeypatch):
    """Every statement sent to the database while the test runs, as
    ``(op, table, sql)``: the shape of the work, without the values.

    A raw statement (``execute_raw``) carries its SQL text, so it is
    compared exactly. An ORM query's IR has no SQL text: it is compared
    by kind and table only, not by its filters, joins or limit. That is
    enough for the resolvers here, which each load a fixed set of rows
    before they read the value they resolve."""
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
    and a team-scoped agent): OPS and APP. Every principal below is out
    of scope for ENG."""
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
    ops = await OxydeProject.objects.create(team_id=team_b.id, name="Operations", key="OPS")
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
        "_eng": eng,
        "_ops": ops,
        "_eng_1": issue,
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


def _answer(exc, value):
    """What a caller sees of ``exc``, with the value it sent masked: a
    resolver may echo the value back, which tells it nothing."""
    if isinstance(exc, HTTPException):
        return (type(exc), exc.status_code, str(exc.detail).replace(value, "<v>"), exc.headers)
    return (type(exc), str(exc).replace(value, "<v>"))


async def _assert_uniform(statements, call, existing, missing):
    """``call(existing)`` for a key out of scope and ``call(missing)``
    for one that names nothing send the same statements and raise the
    same answer."""
    existing_work, existing_raised = await _cost(statements, lambda: call(existing))
    missing_work, missing_raised = await _cost(statements, lambda: call(missing))
    assert existing_raised is not None and missing_raised is not None
    assert _answer(existing_raised, existing) == _answer(missing_raised, missing)
    assert existing_work == missing_work


async def test_the_recorder_sees_the_lookup(world, statements):
    """The probe measures something: a lookup's statements are recorded."""
    work, raised = await _cost(statements, lambda: visible_issue_by_identifier(world["team_b_human"], "ENG-1"))
    assert work and isinstance(raised, HTTPException)


@pytest.mark.parametrize("principal", PRINCIPALS)
@pytest.mark.parametrize("identifier", ["ENG-1", "eng-1", "ENG-7"])
async def test_issue_identifier_costs_the_same(world, statements, principal, identifier):
    """ENG-1 is a current identifier, ENG-7 an old one (the same issue
    before a move); ENG-404 names nothing."""
    user = world[principal]
    await _assert_uniform(
        statements, lambda value: visible_issue_by_identifier(user, value), identifier, "ENG-404",
    )


def _vm_steps(sql, params):
    """How many SQLite VM instructions ``sql`` runs against the test
    database: a progress handler called on every instruction counts
    them. A separate read-only connection, so nothing else is counted."""
    path = os.environ["DATABASE_URL"].split("///", 1)[1]
    conn = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
    try:
        steps = 0

        def count():
            nonlocal steps
            steps += 1
            return 0

        conn.set_progress_handler(count, 1)
        conn.execute(sql, params).fetchall()
        return steps
    finally:
        conn.close()


def _identifier_steps(user, identifier):
    clause, params = project_access_sql(user)
    ident = identifier.upper()
    return _vm_steps(identifier_lookup_sql(clause), [*params, ident, ident, *params])


@pytest.mark.parametrize("principal", PRINCIPALS)
async def test_a_current_identifier_costs_the_same_steps(world, principal):
    """Inside the statement: an out-of-scope current identifier and a
    missing one take the same SQLite VM steps (CHT-1805 review I1)."""
    user = world[principal]
    missing = _identifier_steps(user, "ENG-404")
    assert missing > 0
    assert _identifier_steps(user, "ENG-1") == missing


async def test_an_old_identifier_still_costs_more_steps(world):
    """The documented residual: an old identifier is found by its own
    index and checked against the scope after, so one that exists out of
    scope takes a few more steps than a missing one. When this fails the
    residual is gone: drop this test and the caveat in
    ``identifier_lookup_sql``'s docstring."""
    user = world["team_b_human"]
    assert _identifier_steps(user, "ENG-7") > _identifier_steps(user, "ENG-404")


async def test_an_identifier_in_scope_still_resolves(world):
    """The same lookup, for a caller who can see ENG, still finds the
    issue by its current and its old identifier."""
    alice = world["_alice"]
    for identifier in ("ENG-1", "eng-7"):
        issue, project = await visible_issue_by_identifier(alice, identifier)
        assert issue.identifier == "ENG-1" and project.key == "ENG"


async def test_an_old_identifier_one_sees_beats_a_current_one_hidden(world):
    """``XYZ-3`` is the current identifier of an issue in team B and the
    old identifier of one in team A. Each caller reaches the one it can
    see (CHT-1805 review M3)."""
    alice, bob = world["_alice"], world["team_b_human"]
    hidden = await OxydeIssue.objects.create(
        project_id=world["_ops"].id, identifier="XYZ-3", number=3, title="b", creator_id=bob.id,
    )
    seen = await OxydeIssue.objects.create(
        project_id=world["_eng"].id, identifier="ENG-2", number=2, title="a", creator_id=alice.id,
    )
    await OxydeIssueAlias.objects.create(issue_id=seen.id, identifier="XYZ-3", project_id=world["_eng"].id, number=3)
    assert (await visible_issue_by_identifier(alice, "XYZ-3"))[0].id == seen.id
    assert (await visible_issue_by_identifier(bob, "XYZ-3"))[0].id == hidden.id


async def test_a_current_identifier_wins_over_an_old_one(world):
    """Both visible: the issue that has the identifier now wins over the
    one that had it before a move."""
    alice = world["_alice"]
    current = await OxydeIssue.objects.create(
        project_id=world["_eng"].id, identifier="ENG-8", number=8, title="now", creator_id=alice.id,
    )
    await OxydeIssueAlias.objects.create(
        issue_id=world["_eng_1"].id, identifier="ENG-8", project_id=world["_eng"].id, number=8,
    )
    assert (await visible_issue_by_identifier(alice, "ENG-8"))[0].id == current.id
    assert await issue_lookup.find_id_by_identifier_in_scope("ENG-8", *project_access_sql(alice)) == current.id


async def test_project_access_sql_agrees_with_check_user_project_access(world, test_project):
    """For every kind of caller and every project of both teams, the SQL
    form of the rule and the Python form agree (CHT-1805 review I2)."""
    team_a, team_b = world["_team_a"], world["_team_b"]
    alice = world["_alice"]
    removed = await OxydeUser.objects.create(email="bob@example.com", hashed_password="x", name="Bob")
    membership = await OxydeTeamMember.objects.create(team_id=team_a.id, user_id=removed.id, role=TeamRole.MEMBER)
    await membership.delete()
    superuser = await OxydeUser.objects.create(
        email="root@example.com", hashed_password="x", name="Root", is_superuser=True,
    )
    retired, _, _ = await AgentService().create(AgentCreate(name="Old Bot"), alice, team_a.id)
    await OxydeUser.objects.filter(id=retired.id).update(agent_team_id=None)
    retired_project_agent, _, _ = await AgentService().create(
        AgentCreate(name="Old Proj Bot"), alice, team_a.id, project_id=test_project.id,
    )
    await OxydeUser.objects.filter(id=retired_project_agent.id).update(agent_team_id=None, agent_project_id=None)
    team_a_agent, _, _ = await AgentService().create(AgentCreate(name="A Bot"), alice, team_a.id)
    callers = {
        "member": alice,
        "member of the other team": world["team_b_human"],
        "removed member": removed,
        "teamless": world["teamless_human"],
        "superuser in no team": superuser,
        "team agent": team_a_agent,
        "other team's agent": world["team_b_agent"],
        "project agent": world["project_agent"],
        "agent with no team": await OxydeUser.objects.get(id=retired.id),
        "project agent with no project or team": await OxydeUser.objects.get(id=retired_project_agent.id),
    }
    projects = await OxydeProject.objects.filter(team_id__in=[team_a.id, team_b.id]).all()
    assert len(projects) == 4
    for name, user in callers.items():
        clause, params = project_access_sql(user)
        rows = await execute_raw(f"SELECT p.id FROM projects p WHERE {clause}", params)
        by_sql = {r["id"] for r in rows}
        by_python = {p.id for p in projects if await check_user_project_access(user, p)}
        assert by_sql == by_python, name


@pytest.mark.parametrize("principal", PRINCIPALS)
async def test_mcp_team_key_costs_the_same(world, statements, principal):
    """A team the principal is not in: team A, or for the project agent
    (whose directory is team A's) and the teamless person, team B."""
    user = world[principal]
    foreign = world["_team_a"] if principal.startswith("team_b") else world["_team_b"]
    for resolve in (scope.resolve_team, scope.resolve_member_team):
        await _assert_uniform(statements, lambda value: resolve(user, value), foreign.key, "NOPE")


@pytest.mark.parametrize("principal", PRINCIPALS)
async def test_mcp_project_key_costs_the_same(world, statements, principal):
    user = world[principal]
    for name in ("ENG", "Engineering"):
        await _assert_uniform(statements, lambda value: scope.resolve_project(user, value), name, "NOPE")


@pytest.mark.parametrize("principal", PRINCIPALS)
async def test_mcp_document_title_costs_the_same(world, statements, principal):
    """Roadmap is ENG's, Handbook team A's team-level document: team-wide
    data, out of scope for the project agent too (CHT-1780)."""
    user = world[principal]
    for title in ("Roadmap", "Handbook"):
        await _assert_uniform(
            statements, lambda value: _resolve_document_id(user, value), title, "No such title",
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
            lambda v: scope.resolve_assignee(user, team_b, v, purpose=purpose),
            value, "nobody@example.com",
        )
