"""Epic progress batch endpoint (CHT-1902)."""
import pytest

from app.enums import SprintStatus
from app.oxyde_models.document import OxydeDocument


async def _create(client, headers, project_id, **fields):
    body = {"title": fields.pop("title", "A ticket"), **fields}
    r = await client.post(f"/api/projects/{project_id}/issues", headers=headers, json=body)
    assert r.status_code in (200, 201), r.text
    return r.json()


async def _patch(client, headers, issue_id, **fields):
    r = await client.patch(f"/api/issues/{issue_id}", headers=headers, json=fields)
    assert r.status_code == 200, r.text
    return r.json()


async def _active_sprint(project_id, name="Sprint 1"):
    from datetime import datetime, timezone
    from app.oxyde_models.sprint import OxydeSprint
    await OxydeSprint.objects.filter(project_id=project_id, status=SprintStatus.ACTIVE).update(
        status=SprintStatus.COMPLETED, closed_at=datetime.now(timezone.utc),
    )
    return await OxydeSprint.objects.create(
        project_id=project_id, name=name, status=SprintStatus.ACTIVE,
        activated_at=datetime.now(timezone.utc),
    )


@pytest.mark.asyncio
async def test_progress_counts_points_and_sprint_ticks(client, interactive_headers, test_project, db):
    h = interactive_headers
    await _active_sprint(test_project.id, "Sprint 1")
    epic = await _create(client, h, test_project.id, title="Goal", issue_type="epic")
    a = await _create(client, h, test_project.id, title="A", parent_id=epic["id"], estimate=3)
    b = await _create(client, h, test_project.id, title="B", parent_id=epic["id"])
    task = await _create(client, h, test_project.id, title="Task", parent_id=epic["id"])
    nested = await _create(client, h, test_project.id, title="Nested", parent_id=task["id"], estimate=2)
    dropped = await _create(client, h, test_project.id, title="Dropped", parent_id=epic["id"], estimate=8)
    loose = await _create(client, h, test_project.id, title="Loose")
    await _create(client, h, test_project.id, title="Loose open")

    await _patch(client, h, a["id"], status="done")          # 3 pts in Sprint 1
    await _active_sprint(test_project.id, "Sprint 2")
    await _patch(client, h, nested["id"], status="done")     # 2 pts in Sprint 2, nested under task
    await _patch(client, h, b["id"], status="in_progress")
    await _patch(client, h, dropped["id"], status="canceled")
    await _patch(client, h, loose["id"], status="done")      # untracked, 1 pt in Sprint 2

    r = await client.get(f"/api/projects/{test_project.id}/epics", headers=h)
    assert r.status_code == 200, r.text
    data = r.json()
    [row] = data["epics"]
    assert row["identifier"] == epic["identifier"]
    assert row["status"] == "in_progress"
    c = row["children"]
    assert (c["total"], c["done"], c["in_progress"], c["canceled"], c["backlog"]) == (5, 2, 1, 1, 1)
    assert row["open_children"] == 2
    # 3 + 1 (B unestimated) + 1 (task unestimated) + 2; canceled excluded.
    assert row["points_total"] == 7
    assert row["points_done"] == 5
    assert row["closed_this_sprint"] == 1 and row["points_this_sprint"] == 2
    assert [(t["name"], t["closed"], t["points"]) for t in row["sprints"]] == [
        ("Sprint 1", 1, 3), ("Sprint 2", 1, 2),
    ]
    assert row["sprints"][-1]["status"] == "active"

    [untracked] = data["untracked"]
    assert untracked["project_key"] == test_project.key
    assert untracked["open"] == 1
    assert untracked["closed_this_sprint"] == 1 and untracked["points_this_sprint"] == 1


@pytest.mark.asyncio
async def test_nested_epic_owns_its_own_children(client, interactive_headers, test_project, db):
    h = interactive_headers
    outer = await _create(client, h, test_project.id, title="Outer", issue_type="epic")
    inner = await _create(client, h, test_project.id, title="Inner", issue_type="epic", parent_id=outer["id"])
    await _create(client, h, test_project.id, title="Leaf", parent_id=inner["id"])
    data = (await client.get(f"/api/projects/{test_project.id}/epics", headers=h)).json()
    by_id = {e["identifier"]: e for e in data["epics"]}
    assert by_id[outer["identifier"]]["children"]["total"] == 1   # the inner epic
    assert by_id[inner["identifier"]]["children"]["total"] == 1   # the leaf


@pytest.mark.asyncio
async def test_each_epic_names_its_nearest_epic_above(client, interactive_headers, test_project, db):
    """parent_epic_id skips a non-epic in between and is null at the top (CHT-2095)."""
    h = interactive_headers
    outer = await _create(client, h, test_project.id, title="Outer", issue_type="epic")
    task = await _create(client, h, test_project.id, title="Plain task", parent_id=outer["id"])
    inner = await _create(client, h, test_project.id, title="Inner", issue_type="epic", parent_id=task["id"])
    data = (await client.get(f"/api/projects/{test_project.id}/epics", headers=h)).json()
    by_id = {e["identifier"]: e for e in data["epics"]}
    assert by_id[outer["identifier"]]["parent_epic_id"] is None
    assert by_id[inner["identifier"]]["parent_epic_id"] == outer["id"]


@pytest.mark.asyncio
async def test_team_scope_spans_projects(client, interactive_headers, test_project, test_team, db):
    h = interactive_headers
    r = await client.post(f"/api/teams/{test_team.id}/projects", headers=h, json={"name": "Other", "key": "OTH"})
    other = r.json()
    await _create(client, h, test_project.id, title="Here", issue_type="epic")
    await _create(client, h, other["id"], title="There", issue_type="epic")
    data = (await client.get(f"/api/teams/{test_team.id}/epics", headers=h)).json()
    assert {e["project_key"] for e in data["epics"]} == {test_project.key, "OTH"}
    assert {u["project_key"] for u in data["untracked"]} == {test_project.key, "OTH"}


@pytest.mark.asyncio
async def test_sprint_window_bounds(client, interactive_headers, test_project, db):
    h = interactive_headers
    for n in range(4):
        await _active_sprint(test_project.id, f"S{n}")
    await _create(client, h, test_project.id, title="Goal", issue_type="epic")
    data = (await client.get(f"/api/projects/{test_project.id}/epics?sprint_window=2", headers=h)).json()
    assert [t["name"] for t in data["epics"][0]["sprints"]] == ["S2", "S3"]
    r = await client.get(f"/api/projects/{test_project.id}/epics?sprint_window=0", headers=h)
    assert r.status_code == 422


@pytest.mark.asyncio
async def test_empty_project(client, interactive_headers, test_project, db):
    data = (await client.get(f"/api/projects/{test_project.id}/epics", headers=interactive_headers)).json()
    assert data["epics"] == []
    assert data["untracked"][0]["open"] == 0


@pytest.mark.asyncio
async def test_a_reclosed_ticket_counts_once_per_sprint(client, interactive_headers, test_project, db):
    """Review of CHT-1902: the budget is charged per close, progress is
    made once. A ticket closed, reopened and closed again in one sprint
    is one ticket and its points once."""
    h = interactive_headers
    await _active_sprint(test_project.id)
    epic = await _create(client, h, test_project.id, title="Goal", issue_type="epic")
    child = await _create(client, h, test_project.id, title="C", parent_id=epic["id"], estimate=3)
    await _patch(client, h, child["id"], status="done")
    await _patch(client, h, child["id"], status="todo")
    await _patch(client, h, child["id"], status="done")

    [row] = (await client.get(f"/api/projects/{test_project.id}/epics", headers=h)).json()["epics"]
    assert row["points_done"] == 3
    assert (row["closed_this_sprint"], row["points_this_sprint"]) == (1, 3)
    assert [(t["closed"], t["points"]) for t in row["sprints"]] == [(1, 3)]


@pytest.mark.asyncio
async def test_an_epic_close_counts_toward_the_epic_above_it(client, interactive_headers, test_project, db):
    """Ticks follow the counts' rule: a close counts toward the nearest
    epic ancestor. A nested epic's own close is the outer epic's; a
    top-level epic's own close is untracked, never more than its total."""
    h = interactive_headers
    await _active_sprint(test_project.id)
    outer = await _create(client, h, test_project.id, title="Outer", issue_type="epic")
    inner = await _create(client, h, test_project.id, title="Inner", issue_type="epic", parent_id=outer["id"], estimate=2)
    leaf = await _create(client, h, test_project.id, title="Leaf", parent_id=inner["id"], estimate=3)
    await _patch(client, h, leaf["id"], status="done")
    await _patch(client, h, inner["id"], status="done")
    await _patch(client, h, outer["id"], status="done")

    data = (await client.get(f"/api/projects/{test_project.id}/epics", headers=h)).json()
    rows = {e["title"]: e for e in data["epics"]}
    assert (rows["Inner"]["closed_this_sprint"], rows["Inner"]["points_this_sprint"]) == (1, 3)
    assert (rows["Outer"]["closed_this_sprint"], rows["Outer"]["points_this_sprint"]) == (1, 2)
    assert rows["Outer"]["points_total"] == 2
    [untracked] = data["untracked"]
    assert untracked["closed_this_sprint"] == 1


@pytest.mark.asyncio
async def test_sprints_without_activated_at_run_oldest_first(client, interactive_headers, test_project, db):
    """Migration 0016 nulled activated_at on sprints that ran before it;
    they order by when they were made, before the active sprint."""
    from datetime import datetime, timedelta, timezone
    from app.oxyde_models.sprint import OxydeSprint

    base = datetime(2026, 1, 1, tzinfo=timezone.utc)
    for n in range(3):
        await OxydeSprint.objects.create(
            project_id=test_project.id, name=f"Old{n}", status=SprintStatus.COMPLETED,
            activated_at=None, created_at=base + timedelta(days=n),
        )
    await OxydeSprint.objects.create(
        project_id=test_project.id, name="Cur", status=SprintStatus.ACTIVE,
        activated_at=base + timedelta(days=10), created_at=base + timedelta(days=9),
    )
    await _create(client, interactive_headers, test_project.id, title="Goal", issue_type="epic")
    [row] = (await client.get(f"/api/projects/{test_project.id}/epics", headers=interactive_headers)).json()["epics"]
    assert [t["name"] for t in row["sprints"]] == ["Old0", "Old1", "Old2", "Cur"]


@pytest.mark.asyncio
async def test_a_hand_set_status_is_reported(client, interactive_headers, test_project, db):
    h = interactive_headers
    epic = await _create(client, h, test_project.id, title="Goal", issue_type="epic")
    await _patch(client, h, epic["id"], status="todo")
    [row] = (await client.get(f"/api/projects/{test_project.id}/epics", headers=h)).json()["epics"]
    assert row["status"] == "todo" and row["status_pinned"] is True


# --- CHT-1922: counts computed in SQL match the per-issue walk -------------

_OPEN_VALUES = ("backlog", "todo", "in_progress", "in_review")


def _reference(rows, scope):
    """The per-issue walk epic_progress did in Python before CHT-1922:
    each in-scope issue's nearest epic ancestor; a cycle, or a parent
    missing or outside the scope, ends the walk with none."""
    by_id = {r["id"]: r for r in rows if r["project_id"] in scope}
    owner_of, counts, untracked_open = {}, {}, {}
    for r in by_id.values():
        seen, cur, owner = set(), r["parent_id"], None
        while cur is not None and cur in by_id and cur not in seen:
            seen.add(cur)
            if by_id[cur]["epic"]:
                owner = cur
                break
            cur = by_id[cur]["parent_id"]
        owner_of[r["id"]] = owner
        if owner is None:
            if not r["epic"] and r["status"] in _OPEN_VALUES:
                untracked_open[r["project_id"]] = untracked_open.get(r["project_id"], 0) + 1
            continue
        c = counts.setdefault(owner, {"total": 0, "pts": 0, "pts_done": 0})
        c["total"] += 1
        c[r["status"]] = c.get(r["status"], 0) + 1
        if r["status"] != "canceled":
            pts = r["estimate"] if r["estimate"] is not None else 1
            c["pts"] += pts
            if r["status"] == "done":
                c["pts_done"] += pts
    return owner_of, counts, untracked_open


@pytest.mark.asyncio
async def test_sql_counts_match_the_walk_on_a_random_forest(test_project, test_team, test_user, db):
    import random
    from datetime import datetime, timezone
    from app.enums import IssueStatus, IssueType
    from app.oxyde_models.issue import OxydeBudgetTransaction, OxydeIssue
    from app.oxyde_models.project import OxydeProject
    from app.oxyde_models.sprint import OxydeSprint
    from app.services.epic_progress import epic_progress

    rng = random.Random(1922)
    second = await OxydeProject.objects.create(team_id=test_team.id, name="Second", key="SEC")
    outside = await OxydeProject.objects.create(team_id=test_team.id, name="Outside", key="OUT")
    projects = [test_project, second, outside]
    scope = {test_project.id, second.id}
    sprints = {}
    for p in (test_project, second):
        sprints[p.id] = await OxydeSprint.objects.create(
            project_id=p.id, name=f"{p.key} now", status=SprintStatus.ACTIVE,
            activated_at=datetime.now(timezone.utc),
        )

    rows = []
    for n in range(1, 201):
        project = rng.choice(projects)
        # Parents may be in any project, so walks cross into the second
        # project (followed) and into the outside one (stops).
        parent = rng.choice(rows)["id"] if rows and rng.random() < 0.8 else None
        epic = rng.random() < 0.15
        status = rng.choice(list(IssueStatus))
        estimate = rng.choice([None, 0, 1, 2, 4])
        issue = await OxydeIssue.objects.create(
            project_id=project.id, identifier=f"{project.key}-{n}", number=n,
            title=f"Issue {n}", status=status, estimate=estimate, parent_id=parent,
            issue_type=IssueType.EPIC if epic else IssueType.TASK, creator_id=test_user.id,
        )
        rows.append({"id": issue.id, "parent_id": parent, "epic": epic, "project_id": project.id,
                     "status": status.value, "estimate": estimate})

    in_scope = [r for r in rows if r["project_id"] in scope]
    # A cycle with no epic and children under it; another with an epic in it.
    a, b, c, d, e = in_scope[:5]
    for x, y in ((a, b), (b, a), (c, d), (d, e), (e, c)):
        await OxydeIssue.objects.filter(id=x["id"]).update(parent_id=y["id"])
        x["parent_id"] = y["id"]
    for x, epic in ((a, False), (b, False), (c, False), (d, True), (e, False)):
        await OxydeIssue.objects.filter(id=x["id"]).update(issue_type=IssueType.EPIC if epic else IssueType.TASK)
        x["epic"] = epic
    for child in in_scope[5:15]:
        target = rng.choice((a, b, c))
        await OxydeIssue.objects.filter(id=child["id"]).update(parent_id=target["id"])
        child["parent_id"] = target["id"]

    # Closes this sprint, for the ticks; some twice (counted once).
    closed = rng.sample(in_scope, 40)
    for r in closed + closed[:5]:
        sprint = sprints[r["project_id"]]
        pts = r["estimate"] if r["estimate"] is not None else 1
        await OxydeBudgetTransaction.objects.create(
            sprint_id=sprint.id, issue_id=r["id"], points=pts,
            issue_identifier="X", issue_title="X", sprint_name=sprint.name,
        )

    owner_of, expected, expected_untracked = _reference(rows, scope)
    got = await epic_progress([test_project.id, second.id])
    by_id = {e.id: e for e in got.epics}
    assert set(by_id) == {r["id"] for r in in_scope if r["epic"]}
    fields = ("total", "backlog", "todo", "in_progress", "in_review", "done", "canceled")
    for epic_id, e in by_id.items():
        want = expected.get(epic_id, {})
        assert tuple(getattr(e.children, f) for f in fields) == tuple(want.get(f, 0) for f in fields), epic_id
        assert (e.points_total, e.points_done) == (want.get("pts", 0), want.get("pts_done", 0)), epic_id
        # "This sprint" is the epic's own project's: a close charged to
        # another project's sprint is in that sprint's ticks instead.
        ticked = {r["id"]: r for r in closed
                  if owner_of[r["id"]] == epic_id and r["project_id"] == e.project_id}
        assert e.closed_this_sprint == len(ticked), epic_id
        assert e.points_this_sprint == sum(
            r["estimate"] if r["estimate"] is not None else 1 for r in ticked.values()), epic_id
    for u in got.untracked:
        assert u.open == expected_untracked.get(u.project_id, 0)
        ticked = [r for r in closed if owner_of[r["id"]] is None and r["project_id"] == u.project_id]
        assert u.closed_this_sprint == len(ticked)
    # The cycle with an epic in it resolves to that epic.
    assert owner_of[c["id"]] == d["id"] and by_id[d["id"]].children.total >= 2


@pytest.mark.asyncio
async def test_a_cycle_under_many_issues_stays_cheap(test_project, test_user, db):
    """A corrupt cycle used to cost the depth bound for every issue on or
    under it; UNION ends it after one lap (CHT-1922 review). The steps are
    counted: how long they take is up to the machine (CHT-2687)."""
    from oxyde import execute_raw

    from app.enums import IssueType
    from app.oxyde_models.issue import OxydeIssue
    from app.services.epic_progress import _EPIC, _owner_cte, epic_progress

    a = await OxydeIssue.objects.create(project_id=test_project.id, identifier="T-1", number=1,
                                        title="a", issue_type=IssueType.TASK, creator_id=test_user.id)
    b = await OxydeIssue.objects.create(project_id=test_project.id, identifier="T-2", number=2,
                                        title="b", parent_id=a.id, issue_type=IssueType.TASK,
                                        creator_id=test_user.id)
    await OxydeIssue.objects.filter(id=a.id).update(parent_id=b.id)
    for n in range(3, 303):
        await OxydeIssue.objects.create(project_id=test_project.id, identifier=f"T-{n}", number=n,
                                        title="c", parent_id=a.id, issue_type=IssueType.TASK,
                                        creator_id=test_user.id)
    # raw: the recursive query itself. The LIMIT ends one that never would.
    steps = await execute_raw(
        _owner_cte("?", "project_id = ?") + "SELECT COUNT(*) AS n FROM (SELECT 1 FROM walk LIMIT 5000)",
        [test_project.id, *_EPIC, test_project.id])
    assert steps[0]["n"] == 302 * 2  # each of the two in the loop, once for every issue
    got = await epic_progress([test_project.id])
    assert got.untracked[0].open == 302


# --- What is happening under each epic now (CHT-2043) -----------------------

async def _set(issue_id, **fields):
    from app.oxyde_models.issue import OxydeIssue
    await OxydeIssue.objects.filter(id=issue_id).update(**fields)


@pytest.mark.asyncio
async def test_in_flight_last_shipped_and_activity(client, interactive_headers, test_project, test_user, db):
    from datetime import datetime, timedelta, timezone
    h = interactive_headers
    epic = await _create(client, h, test_project.id, title="Goal", issue_type="epic", assignee_id=test_user.id)
    doing = await _create(client, h, test_project.id, title="Doing", parent_id=epic["id"], assignee_id=test_user.id)
    review = await _create(client, h, test_project.id, title="Reviewing", parent_id=epic["id"])
    task = await _create(client, h, test_project.id, title="Task", parent_id=epic["id"])
    nested = await _create(client, h, test_project.id, title="Nested", parent_id=task["id"])
    old = await _create(client, h, test_project.id, title="Old win", parent_id=epic["id"])
    new = await _create(client, h, test_project.id, title="New win", parent_id=epic["id"], assignee_id=test_user.id)
    inner = await _create(client, h, test_project.id, title="Inner", issue_type="epic", parent_id=epic["id"])
    await _create(client, h, test_project.id, title="Inner work", parent_id=inner["id"], status="in_progress")

    await _patch(client, h, doing["id"], status="in_progress")
    await _patch(client, h, review["id"], status="in_review")
    await _patch(client, h, nested["id"], status="in_progress")
    await _patch(client, h, old["id"], status="done")
    await _patch(client, h, new["id"], status="done")
    now = datetime.now(timezone.utc)
    await _set(old["id"], completed_at=now - timedelta(days=2))
    await _set(new["id"], completed_at=now - timedelta(hours=1))
    await _set(doing["id"], updated_at=now + timedelta(minutes=5))

    r = await client.get(f"/api/projects/{test_project.id}/epics", headers=h)
    rows = {e["identifier"]: e for e in r.json()["epics"]}
    row = rows[epic["identifier"]]
    # Its own tickets, nested ones included; the inner epic's work and the
    # inner epic itself are the inner epic's.
    assert row["in_flight_count"] == 3
    flight = row["in_flight"]
    assert {t["title"] for t in flight} == {"Doing", "Reviewing", "Nested"}
    assert flight[0]["title"] == "Doing"  # most recently updated first
    assert flight[0]["assignee"] == {"id": test_user.id, "name": test_user.name, "is_agent": False}
    assert {t["status"] for t in flight} == {"in_progress", "in_review"}
    assert [t["assignee"] for t in flight if t["title"] == "Reviewing"] == [None]

    shipped = row["last_shipped"]
    assert shipped["title"] == "New win" and shipped["status"] == "done"
    assert shipped["assignee"]["id"] == test_user.id
    assert shipped["completed_at"] is not None
    assert row["last_activity_at"].startswith((now + timedelta(minutes=5)).strftime("%Y-%m-%dT%H:%M"))
    assert row["completed_at"] is None
    assert row["awaiting_human"] == []

    assert row["owner"] == {"id": test_user.id, "name": test_user.name, "is_agent": False}

    inner_row = rows[inner["identifier"]]
    assert inner_row["owner"] is None
    assert [t["title"] for t in inner_row["in_flight"]] == ["Inner work"]
    assert inner_row["last_shipped"] is None

    # A closed epic says when it closed.
    await _patch(client, h, inner["id"], status="done")
    r = await client.get(f"/api/projects/{test_project.id}/epics", headers=h)
    closed = {e["identifier"]: e for e in r.json()["epics"]}[inner["identifier"]]
    assert closed["completed_at"] is not None


@pytest.mark.asyncio
async def test_in_flight_is_capped_but_counted(client, interactive_headers, test_project, db):
    from app.services.epic_progress import IN_FLIGHT_LIMIT
    h = interactive_headers
    epic = await _create(client, h, test_project.id, title="Goal", issue_type="epic")
    for n in range(IN_FLIGHT_LIMIT + 2):
        await _create(client, h, test_project.id, title=f"T{n}", parent_id=epic["id"], status="in_progress")
    r = await client.get(f"/api/projects/{test_project.id}/epics", headers=h)
    [row] = r.json()["epics"]
    assert len(row["in_flight"]) == IN_FLIGHT_LIMIT
    assert row["in_flight_count"] == IN_FLIGHT_LIMIT + 2


@pytest.mark.asyncio
@pytest.mark.asks_by_hand("its rows are written by hand")
async def test_awaiting_human_lists_review_and_gate_rituals(
    client, interactive_headers, test_project, test_user, db, review_close_ritual, gate_close_ritual, make_ritual,
):
    from app.enums import ApprovalMode, LimboType, RitualTrigger
    from app.oxyde_models.issue import OxydeTicketLimbo, OxydeTicketLimboBlocker
    from app.oxyde_models.ritual import OxydeRitual, OxydeRitualAttestation
    h = interactive_headers
    epic = await _create(client, h, test_project.id, title="Goal", issue_type="epic")
    reviewed = await _create(client, h, test_project.id, title="Needs approval", parent_id=epic["id"])
    approved = await _create(client, h, test_project.id, title="Approved already", parent_id=epic["id"])
    gated = await _create(client, h, test_project.id, title="Needs a person", parent_id=epic["id"])
    cleared = await _create(client, h, test_project.id, title="Gate cleared", parent_id=epic["id"])
    finished = await _create(client, h, test_project.id, title="Done anyway", parent_id=epic["id"])
    dropped = await _create(client, h, test_project.id, title="Ritual dropped", parent_id=epic["id"])
    loose = await _create(client, h, test_project.id, title="Loose")
    retired = await make_ritual(
        name="retired", trigger=RitualTrigger.TICKET_CLOSE, approval_mode=ApprovalMode.REVIEW,
    )

    async def attest(issue, ritual, **extra):
        await OxydeRitualAttestation.objects.create(
            ritual_id=ritual.id, issue_id=issue["id"], attested_by=test_user.id, note="done", **extra,
        )

    async def gate(issue, **extra):
        limbo = await OxydeTicketLimbo.objects.create(
            issue_id=issue["id"], limbo_type=LimboType.CLOSE, requested_by_id=test_user.id, **extra,
        )
        await OxydeTicketLimboBlocker.objects.create(limbo_id=limbo.id, ritual_id=gate_close_ritual.id)

    from datetime import datetime, timezone
    await attest(reviewed, review_close_ritual)
    await attest(approved, review_close_ritual, approved_by=test_user.id, approved_at=datetime.now(timezone.utc))
    await attest(finished, review_close_ritual)
    await attest(dropped, retired)
    await OxydeRitual.objects.filter(id=retired.id).update(is_active=False)
    await attest(epic, review_close_ritual)
    await attest(loose, review_close_ritual)
    await gate(gated)
    await gate(cleared, cleared_at=datetime.now(timezone.utc))
    # A blocker whose ritual is already approved on the ticket is one the
    # banner resolves on read (orphan cleanup); it is not listed.
    orphan = await _create(client, h, test_project.id, title="Orphan gate", parent_id=epic["id"])
    await gate(orphan)
    await attest(orphan, gate_close_ritual, approved_by=test_user.id, approved_at=datetime.now(timezone.utc))
    await _set(finished["id"], status="DONE")

    r = await client.get(f"/api/projects/{test_project.id}/epics", headers=h)
    data = r.json()
    [row] = data["epics"]
    got = {(a["identifier"], a["ritual_name"], a["approval_mode"]) for a in row["awaiting_human"]}
    assert got == {
        (reviewed["identifier"], "review_close", "review"),
        (epic["identifier"], "review_close", "review"),
        (gated["identifier"], "gate_close", "gate"),
    }
    for a in row["awaiting_human"]:
        assert a["requested_by_name"] == a["requester"]["name"] == test_user.name
        assert a["requested_by"] == test_user.id
        assert a["since"] is not None
    [untracked] = data["untracked"]
    assert [a["identifier"] for a in untracked["awaiting_human"]] == [loose["identifier"]]


@pytest.mark.asyncio
@pytest.mark.asks_by_hand("its rows are written by hand")
async def test_awaiting_human_keeps_open_work_under_a_closed_epic(
    client, interactive_headers, test_project, test_user, db, review_close_ritual,
):
    from app.oxyde_models.ritual import OxydeRitualAttestation
    h = interactive_headers
    epic = await _create(client, h, test_project.id, title="Goal", issue_type="epic")
    child = await _create(client, h, test_project.id, title="Still open", parent_id=epic["id"])
    await _set(epic["id"], status="DONE")
    await OxydeRitualAttestation.objects.create(
        ritual_id=review_close_ritual.id, issue_id=child["id"], attested_by=test_user.id, note="n",
    )
    r = await client.get(f"/api/projects/{test_project.id}/epics", headers=h)
    [row] = r.json()["epics"]
    assert row["status"] == "done"
    assert [a["identifier"] for a in row["awaiting_human"]] == [child["identifier"]]


@pytest.mark.asyncio
async def test_canceled_tickets_are_neither_in_flight_nor_shipped(client, interactive_headers, test_project, db):
    h = interactive_headers
    epic = await _create(client, h, test_project.id, title="Goal", issue_type="epic")
    dropped = await _create(client, h, test_project.id, title="Dropped", parent_id=epic["id"])
    await _patch(client, h, dropped["id"], status="canceled")
    r = await client.get(f"/api/projects/{test_project.id}/epics", headers=h)
    [row] = r.json()["epics"]
    assert row["in_flight"] == [] and row["in_flight_count"] == 0
    assert row["last_shipped"] is None


@pytest.mark.asyncio
async def test_team_wide_keys_new_fields_by_project(client, interactive_headers, test_team, test_project, db):
    h = interactive_headers
    r = await client.post(f"/api/teams/{test_team.id}/projects", headers=h, json={"name": "Second", "key": "SEC"})
    assert r.status_code == 201, r.text
    other = r.json()
    a = await _create(client, h, test_project.id, title="A goal", issue_type="epic")
    b = await _create(client, h, other["id"], title="B goal", issue_type="epic")
    await _create(client, h, test_project.id, title="A work", parent_id=a["id"], status="in_progress")
    await _create(client, h, other["id"], title="B work", parent_id=b["id"], status="in_progress")
    r = await client.get(f"/api/teams/{test_team.id}/epics", headers=h)
    rows = {e["title"]: e for e in r.json()["epics"]}
    assert [t["title"] for t in rows["A goal"]["in_flight"]] == ["A work"]
    assert [t["title"] for t in rows["B goal"]["in_flight"]] == ["B work"]


@pytest.mark.asyncio
async def test_epic_overview_covers_the_whole_tree(client, interactive_headers, test_project, test_team, db):
    """CHT-2097: tickets at any depth with their nearest epic and the
    sprint they closed in, documents linked anywhere in the tree once
    each, and activity across it a page at a time."""
    h = interactive_headers
    sprint = await _active_sprint(test_project.id, name="Sprint 7")
    goal = await _create(client, h, test_project.id, title="Goal", issue_type="epic")
    task = await _create(client, h, test_project.id, title="Task", parent_id=goal["id"])
    sub = await _create(client, h, test_project.id, title="Sub", issue_type="epic", parent_id=task["id"])
    leaf = await _create(client, h, test_project.id, title="Leaf", parent_id=sub["id"])
    await _create(client, h, test_project.id, title="Elsewhere")
    await _patch(client, h, leaf["id"], status="done")

    async def doc(title):
        r = await client.post(f"/api/teams/{test_team.id}/documents", headers=h, json={"title": title, "content": "x"})
        assert r.status_code == 201, r.text
        return r.json()
    plan, spec = await doc("Plan"), await doc("Spec")
    for d, issue in ((plan, goal), (spec, leaf), (plan, leaf)):
        r = await client.post(f"/api/documents/{d['id']}/issues/{issue['id']}", headers=h)
        assert r.status_code == 201, r.text

    r = await client.get(f"/api/issues/{goal['id']}/epic-overview", headers=h)
    assert r.status_code == 200, r.text
    data = r.json()
    by_title = {t["title"]: t for t in data["tickets"]}
    assert set(by_title) == {"Task", "Sub", "Leaf"}
    assert by_title["Task"]["epic_id"] == goal["id"]
    assert by_title["Sub"]["epic_id"] == goal["id"]
    assert by_title["Leaf"]["epic_id"] == sub["id"]
    assert by_title["Leaf"]["closed_in"] == {"id": sprint.id, "name": "Sprint 7"}
    assert by_title["Task"]["closed_in"] is None
    assert by_title["Sub"]["issue_type"] == "epic"
    # The same issues as full list rows, in the same order, for /issues' rows.
    assert [i["id"] for i in data["issues"]] == [t["id"] for t in data["tickets"]]
    full = {i["title"]: i for i in data["issues"]}
    assert full["Leaf"]["parent_id"] == sub["id"]
    assert full["Task"]["description"] is None
    assert "priority" in full["Task"] and "labels" in full["Task"]
    docs = {d["title"]: d["linked_to"] for d in data["documents"]}
    assert all(d["author_id"] and d["author"]["id"] == d["author_id"] for d in data["documents"])
    assert docs == {"Plan": [goal["identifier"], leaf["identifier"]], "Spec": [leaf["identifier"]]}
    issues_seen = {a["issue_id"] for a in data["activities"]}
    assert leaf["id"] in issues_seen and goal["id"] in issues_seen

    page = (await client.get(f"/api/issues/{goal['id']}/epic-overview?activity_limit=1", headers=h)).json()
    assert len(page["activities"]) == 1 and page["more_activity"] is True


@pytest.mark.asyncio
async def test_epic_overview_pages_activity_without_repeats(client, interactive_headers, test_project, db):
    """Review of CHT-2097: pages of activity across the tree, newest first,
    neither repeat nor skip a row."""
    h = interactive_headers
    goal = await _create(client, h, test_project.id, title="Goal", issue_type="epic")
    for n in range(4):
        await _create(client, h, test_project.id, title=f"T{n}", parent_id=goal["id"])
    full = (await client.get(f"/api/issues/{goal['id']}/epic-overview?activity_limit=200", headers=h)).json()
    seen = []
    skip = 0
    while True:
        page = (await client.get(
            f"/api/issues/{goal['id']}/epic-overview?activity_limit=2&activity_skip={skip}", headers=h)).json()
        seen += [a["id"] for a in page["activities"]]
        skip += len(page["activities"])
        if not page["more_activity"]:
            break
    assert seen == [a["id"] for a in full["activities"]]
    assert len(seen) == len(set(seen)) >= 5


@pytest.mark.asyncio
async def test_epic_overview_leaves_out_documents_the_caller_cannot_open(
    client, interactive_headers, test_project, test_team, db, monkeypatch,
):
    """A link does not grant access (CHT-1780): a document the caller could
    not open by id is not listed, though it is linked into the tree."""
    from app.services import epic_overview
    h = interactive_headers
    goal = await _create(client, h, test_project.id, title="Goal", issue_type="epic")
    ids = []
    for title in ("Open", "Hidden"):
        d = (await client.post(f"/api/teams/{test_team.id}/documents", headers=h,
                               json={"title": title, "content": "x"})).json()
        await client.post(f"/api/documents/{d['id']}/issues/{goal['id']}", headers=h)
        ids.append(d["id"])
    real = epic_overview.can_access_document

    async def deny_hidden(user, doc):
        return doc.id != ids[1] and await real(user, doc)
    monkeypatch.setattr(epic_overview, "can_access_document", deny_hidden)
    data = (await client.get(f"/api/issues/{goal['id']}/epic-overview", headers=h)).json()
    assert [d["title"] for d in data["documents"]] == ["Open"]
    # Whoever wrote it may have deleted their account.
    await OxydeDocument.objects.filter(id=ids[0]).update(author_id=None)
    [doc] = (await client.get(f"/api/issues/{goal['id']}/epic-overview", headers=h)).json()["documents"]
    assert doc["author_id"] is doc["author"] is doc["author_name"] is None
