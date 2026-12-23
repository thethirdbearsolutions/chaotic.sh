"""Per-project epic and assignee knobs (CHT-1900).

- require_assignee_on_claim: a non-interactive claim must leave the
  ticket assigned.
- require_epic_on_close: a non-interactive close of a non-epic ticket
  with no parent is refused, unless the project has a usable default
  epic, which the ticket is then filed under.
- default_epic_id: new non-epic tickets created without a parent are
  filed under it, whoever creates them.

Like require_estimate_on_claim, both requirements exempt an interactive
human (JWT + X-Chaotic-Interactive: 1) and gate everything else.
"""
import pytest


async def _set(client, headers, project_id, **fields):
    r = await client.patch(f"/api/projects/{project_id}", headers=headers, json=fields)
    return r


async def _create(client, headers, project_id, **fields):
    body = {"title": fields.pop("title", "A ticket"), **fields}
    r = await client.post(f"/api/projects/{project_id}/issues", headers=headers, json=body)
    assert r.status_code in (200, 201), r.text
    return r.json()


@pytest.mark.asyncio
async def test_knobs_default_off_and_round_trip(client, auth_headers, test_project, db):
    r = await client.get(f"/api/projects/{test_project.id}", headers=auth_headers)
    data = r.json()
    assert data["require_assignee_on_claim"] is False
    assert data["require_epic_on_close"] is False
    assert data["default_epic_id"] is None

    r = await _set(client, auth_headers, test_project.id,
                   require_assignee_on_claim=True, require_epic_on_close=True)
    assert r.status_code == 200
    assert r.json()["require_assignee_on_claim"] is True
    assert r.json()["require_epic_on_close"] is True


@pytest.mark.asyncio
async def test_claim_without_assignee_refused(client, auth_headers, interactive_headers, test_project, test_issue, db):
    assert (await _set(client, auth_headers, test_project.id, require_assignee_on_claim=True)).status_code == 200

    r = await client.patch(f"/api/issues/{test_issue.id}", headers=auth_headers, json={"status": "in_progress"})
    assert r.status_code == 400
    assert "assignee is required" in r.json()["detail"]

    # Unassigning in the same call is refused too.
    r = await client.patch(
        f"/api/issues/{test_issue.id}", headers=auth_headers,
        json={"status": "in_progress", "assignee_id": None},
    )
    assert r.status_code == 400

    # An interactive human is exempt.
    r = await client.patch(f"/api/issues/{test_issue.id}", headers=interactive_headers, json={"status": "in_progress"})
    assert r.status_code == 200, r.text


@pytest.mark.asyncio
async def test_claim_with_assignee_passes(client, auth_headers, test_project, test_issue, test_user, db):
    assert (await _set(client, auth_headers, test_project.id, require_assignee_on_claim=True)).status_code == 200
    r = await client.patch(
        f"/api/issues/{test_issue.id}", headers=auth_headers,
        json={"status": "in_progress", "assignee_id": test_user.id},
    )
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "in_progress"


@pytest.mark.asyncio
async def test_create_in_progress_without_assignee_refused(client, auth_headers, test_project, db):
    assert (await _set(client, auth_headers, test_project.id, require_assignee_on_claim=True)).status_code == 200
    r = await client.post(
        f"/api/projects/{test_project.id}/issues", headers=auth_headers,
        json={"title": "x", "status": "in_progress"},
    )
    assert r.status_code == 400
    assert "assignee is required" in r.json()["detail"]


@pytest.mark.asyncio
async def test_close_without_epic_refused_then_allowed_under_parent(client, auth_headers, interactive_headers, test_project, test_issue, db):
    assert (await _set(client, auth_headers, test_project.id, require_epic_on_close=True)).status_code == 200

    r = await client.patch(f"/api/issues/{test_issue.id}", headers=auth_headers, json={"status": "done"})
    assert r.status_code == 400
    assert "epic" in r.json()["detail"]

    # Canceling is not a close that needs an epic.
    other = await _create(client, auth_headers, test_project.id)
    r = await client.patch(f"/api/issues/{other['id']}", headers=auth_headers, json={"status": "canceled"})
    assert r.status_code == 200, r.text

    # Giving it a parent in the same call passes.
    epic = await _create(client, auth_headers, test_project.id, title="Goal", issue_type="epic")
    r = await client.patch(
        f"/api/issues/{test_issue.id}", headers=auth_headers,
        json={"status": "done", "parent_id": epic["id"]},
    )
    assert r.status_code == 200, r.text

    # An interactive human is exempt.
    loose = await _create(client, auth_headers, test_project.id)
    r = await client.patch(f"/api/issues/{loose['id']}", headers=interactive_headers, json={"status": "done"})
    assert r.status_code == 200, r.text


@pytest.mark.asyncio
async def test_epic_itself_closes_without_parent(client, auth_headers, test_project, db):
    assert (await _set(client, auth_headers, test_project.id, require_epic_on_close=True)).status_code == 200
    epic = await _create(client, auth_headers, test_project.id, title="Goal", issue_type="epic")
    r = await client.patch(f"/api/issues/{epic['id']}", headers=auth_headers, json={"status": "done"})
    assert r.status_code == 200, r.text


@pytest.mark.asyncio
async def test_create_as_done_without_epic_refused(client, auth_headers, test_project, db):
    assert (await _set(client, auth_headers, test_project.id, require_epic_on_close=True)).status_code == 200
    r = await client.post(
        f"/api/projects/{test_project.id}/issues", headers=auth_headers,
        json={"title": "x", "status": "done"},
    )
    assert r.status_code == 400
    assert "epic" in r.json()["detail"]


@pytest.mark.asyncio
async def test_default_epic_files_new_tickets(client, auth_headers, test_project, db):
    epic = await _create(client, auth_headers, test_project.id, title="Goal", issue_type="epic")
    r = await _set(client, auth_headers, test_project.id, default_epic_id=epic["id"])
    assert r.status_code == 200, r.text
    assert r.json()["default_epic_id"] == epic["id"]

    child = await _create(client, auth_headers, test_project.id)
    assert child["parent_id"] == epic["id"]

    # An explicit parent wins, and epics are never defaulted.
    other_epic = await _create(client, auth_headers, test_project.id, title="Other", issue_type="epic")
    assert other_epic["parent_id"] is None
    explicit = await _create(client, auth_headers, test_project.id, parent_id=other_epic["id"])
    assert explicit["parent_id"] == other_epic["id"]

    # A closed default epic is not used.
    r = await client.patch(f"/api/issues/{epic['id']}", headers=auth_headers, json={"status": "done"})
    assert r.status_code == 200, r.text
    loose = await _create(client, auth_headers, test_project.id)
    assert loose["parent_id"] is None


@pytest.mark.asyncio
async def test_default_epic_absorbs_close_under_requirement(client, auth_headers, test_project, test_issue, db):
    epic = await _create(client, auth_headers, test_project.id, title="Goal", issue_type="epic")
    r = await _set(client, auth_headers, test_project.id, default_epic_id=epic["id"], require_epic_on_close=True)
    assert r.status_code == 200, r.text

    # test_issue predates the default, so it has no parent.
    r = await client.patch(f"/api/issues/{test_issue.id}", headers=auth_headers, json={"status": "done"})
    assert r.status_code == 200, r.text
    assert r.json()["parent_id"] == epic["id"]

    r = await client.get(f"/api/issues/{test_issue.id}/activities", headers=auth_headers)
    assert r.status_code == 200
    assert "parent_id" in [a.get("field_name") for a in r.json()]


@pytest.mark.asyncio
async def test_default_epic_must_be_an_open_epic_in_the_project(client, auth_headers, test_project, test_issue, db):
    # A task is not an epic.
    r = await _set(client, auth_headers, test_project.id, default_epic_id=test_issue.id)
    assert r.status_code == 400
    # Nor is a missing id.
    r = await _set(client, auth_headers, test_project.id, default_epic_id="nope")
    assert r.status_code == 400
    assert r.json()["detail"] == "Default epic must be an open epic in this project"

    epic = await _create(client, auth_headers, test_project.id, title="Goal", issue_type="epic")
    assert (await _set(client, auth_headers, test_project.id, default_epic_id=epic["id"])).status_code == 200
    # Once closed, re-sending the current value still saves (the web form
    # resends every setting) ...
    await client.patch(f"/api/issues/{epic['id']}", headers=auth_headers, json={"status": "done"})
    assert (await _set(client, auth_headers, test_project.id, default_epic_id=epic["id"])).status_code == 200
    # ... and null clears it.
    r = await _set(client, auth_headers, test_project.id, default_epic_id=None)
    assert r.status_code == 200
    assert r.json()["default_epic_id"] is None


@pytest.mark.asyncio
async def test_default_epic_in_another_project_refused(client, auth_headers, test_project, test_team, db):
    r = await client.post(
        f"/api/teams/{test_team.id}/projects", headers=auth_headers,
        json={"name": "Other", "key": "OTH"},
    )
    assert r.status_code in (200, 201), r.text
    other = r.json()
    epic = await _create(client, auth_headers, other["id"], title="Theirs", issue_type="epic")
    r = await _set(client, auth_headers, test_project.id, default_epic_id=epic["id"])
    assert r.status_code == 400


@pytest.mark.asyncio
async def test_deleting_the_default_epic_clears_it(client, auth_headers, test_project, db):
    epic = await _create(client, auth_headers, test_project.id, title="Goal", issue_type="epic")
    assert (await _set(client, auth_headers, test_project.id, default_epic_id=epic["id"])).status_code == 200
    r = await client.delete(f"/api/issues/{epic['id']}", headers=auth_headers)
    assert r.status_code in (200, 204), r.text
    r = await client.get(f"/api/projects/{test_project.id}", headers=auth_headers)
    assert r.json()["default_epic_id"] is None


@pytest.mark.asyncio
async def test_default_epic_beneath_the_issue_is_not_used(client, auth_headers, test_project, db):
    """Filing a ticket under a default epic that sits beneath it would
    close a loop in the hierarchy; the default is skipped and the close
    is refused instead."""
    top = await _create(client, auth_headers, test_project.id, title="Top")
    epic = await _create(client, auth_headers, test_project.id, title="Goal", issue_type="epic", parent_id=top["id"])
    r = await _set(client, auth_headers, test_project.id, default_epic_id=epic["id"], require_epic_on_close=True)
    assert r.status_code == 200, r.text
    r = await client.patch(f"/api/issues/{top['id']}", headers=auth_headers, json={"status": "done"})
    assert r.status_code == 400


@pytest.mark.asyncio
async def test_templates_carry_the_new_knobs(client, auth_headers, test_project, test_team, db):
    from app.services.template_service import TemplateService
    from app.oxyde_models.project import OxydeProject

    assert (await _set(client, auth_headers, test_project.id,
                       require_assignee_on_claim=True, require_epic_on_close=True)).status_code == 200
    project = await OxydeProject.objects.get(id=test_project.id)
    snap = await TemplateService().snapshot_project("knobs", project)
    settings = snap.body.sections["settings"]
    assert settings["require_assignee_on_claim"] is True
    assert settings["require_epic_on_close"] is True


# --- PR #462 review follow-ups ---------------------------------------------


@pytest.mark.asyncio
async def test_subtask_of_a_non_epic_does_not_count(client, auth_headers, test_project, db):
    """require_epic_on_close means an epic ancestor, not any parent."""
    assert (await _set(client, auth_headers, test_project.id, require_epic_on_close=True)).status_code == 200
    task = await _create(client, auth_headers, test_project.id, title="Plain task")
    sub = await _create(client, auth_headers, test_project.id, title="Sub", parent_id=task["id"])
    r = await client.patch(f"/api/issues/{sub['id']}", headers=auth_headers, json={"status": "done"})
    assert r.status_code == 400

    # Once the task above it becomes an epic, the close passes.
    r = await client.patch(f"/api/issues/{task['id']}", headers=auth_headers, json={"issue_type": "epic"})
    assert r.status_code == 200, r.text
    r = await client.patch(f"/api/issues/{sub['id']}", headers=auth_headers, json={"status": "done"})
    assert r.status_code == 200, r.text


@pytest.mark.asyncio
async def test_issue_type_in_the_same_request_counts(client, auth_headers, test_project, test_issue, db):
    assert (await _set(client, auth_headers, test_project.id, require_epic_on_close=True)).status_code == 200
    # Becoming an epic while closing: no parent needed.
    r = await client.patch(
        f"/api/issues/{test_issue.id}", headers=auth_headers, json={"status": "done", "issue_type": "epic"},
    )
    assert r.status_code == 200, r.text
    # An epic turned into a task while closing needs one.
    epic = await _create(client, auth_headers, test_project.id, title="Was an epic", issue_type="epic")
    r = await client.patch(
        f"/api/issues/{epic['id']}", headers=auth_headers, json={"status": "done", "issue_type": "task"},
    )
    assert r.status_code == 400


@pytest.mark.asyncio
async def test_epic_requirement_is_refused_before_close_rituals(client, auth_headers, test_project, test_issue, db):
    r = await client.post(f"/api/projects/{test_project.id}/rituals", headers=auth_headers, json={
        "name": "write-tests", "prompt": "Tests?", "trigger": "ticket_close",
        "approval_mode": "auto", "note_required": True,
    })
    assert r.status_code in (200, 201), r.text
    assert (await _set(client, auth_headers, test_project.id, require_epic_on_close=True)).status_code == 200
    r = await client.patch(f"/api/issues/{test_issue.id}", headers=auth_headers, json={"status": "done"})
    assert r.status_code == 400, r.text
    assert "epic" in r.json()["detail"]


@pytest.mark.asyncio
async def test_auto_transition_is_never_refused_by_the_new_gates(test_project, test_issue, test_user, db):
    """A cleared intent's auto-transition (skip_ritual_check) cannot be
    answered if refused, so the assignee and epic gates do not refuse it
    (PR #462 review 2)."""
    from app.oxyde_models.project import OxydeProject
    from app.schemas.issue import IssueUpdate
    from app.services import issue_lookup
    from app.services.issue_service import IssueService
    from app.enums import IssueStatus

    await OxydeProject.objects.filter(id=test_project.id).update(
        require_assignee_on_claim=True, require_epic_on_close=True,
    )
    svc = IssueService()
    issue = await issue_lookup.get_by_id(test_issue.id)
    claimed = await svc.update(
        issue, IssueUpdate(status=IssueStatus.IN_PROGRESS), test_user.id,
        is_human_request=False, skip_ritual_check=True,
    )
    assert claimed.status == IssueStatus.IN_PROGRESS
    closed = await svc.update(
        claimed, IssueUpdate(status=IssueStatus.DONE), test_user.id,
        is_human_request=False, skip_ritual_check=True,
    )
    assert closed.status == IssueStatus.DONE


@pytest.mark.asyncio
async def test_detach_and_close_logs_one_parent_activity(client, auth_headers, test_project, db):
    epic = await _create(client, auth_headers, test_project.id, title="Goal", issue_type="epic")
    other = await _create(client, auth_headers, test_project.id, title="Other", issue_type="epic")
    child = await _create(client, auth_headers, test_project.id, parent_id=other["id"])
    r = await _set(client, auth_headers, test_project.id, default_epic_id=epic["id"], require_epic_on_close=True)
    assert r.status_code == 200, r.text
    r = await client.patch(
        f"/api/issues/{child['id']}", headers=auth_headers, json={"status": "done", "parent_id": None},
    )
    assert r.status_code == 200, r.text
    assert r.json()["parent_id"] == epic["id"]
    acts = (await client.get(f"/api/issues/{child['id']}/activities", headers=auth_headers)).json()
    parent_rows = [a for a in acts if a.get("field_name") == "parent_id"]
    assert len(parent_rows) == 1
    assert parent_rows[0]["old_value"] == other["id"]
    assert parent_rows[0]["new_value"] == epic["id"]


@pytest.mark.asyncio
async def test_explicit_null_on_a_bool_knob_is_ignored(client, auth_headers, test_project, db):
    r = await _set(client, auth_headers, test_project.id, require_epic_on_close=None, require_assignee_on_claim=None)
    assert r.status_code == 200, r.text
    assert r.json()["require_epic_on_close"] is False


# --- CHT-1905 reverted: agents may change the gate settings like anyone

@pytest.mark.asyncio
@pytest.mark.parametrize("gate", (
    "human_rituals_required", "require_estimate_on_claim", "require_assignee_on_claim", "require_epic_on_close",
))
async def test_agent_can_turn_a_gate_off(client, auth_headers, agent_headers, test_project, gate, db):
    assert (await _set(client, auth_headers, test_project.id, **{gate: True})).status_code == 200
    r = await _set(client, agent_headers, test_project.id, **{gate: False})
    assert r.status_code == 200, r.text
    assert r.json()[gate] is False


# --- CHT-1926: a write turning a gate off is conditional on it being off as read

async def _no_checks(current):
    """A ``validate`` for a request that names no lead or epic."""

@pytest.mark.asyncio
async def test_a_gate_tightened_meanwhile_is_not_undone(test_project, db):
    from app.oxyde_models.project import OxydeProject
    from app.schemas.project import ProjectUpdate
    from app.services.project_service import GATE_SETTINGS, ProjectChangedError, ProjectService

    stale = await OxydeProject.objects.get(id=test_project.id)
    expect = {name: getattr(stale, name) for name in GATE_SETTINGS}
    # Someone turns the gate on after the request read the row.
    await OxydeProject.objects.filter(id=test_project.id).update(require_epic_on_close=True)
    with pytest.raises(ProjectChangedError):
        await ProjectService().update(stale, ProjectUpdate(require_epic_on_close=False, description="x"), expect=expect, validate=_no_checks)
    fresh = await OxydeProject.objects.get(id=test_project.id)
    assert fresh.require_epic_on_close is True
    assert fresh.description != "x"


@pytest.mark.asyncio
async def test_the_conditional_write_lands_when_nothing_changed(test_project, db):
    from app.oxyde_models.project import OxydeProject
    from app.schemas.project import ProjectUpdate
    from app.services.project_service import GATE_SETTINGS, ProjectService

    project = await OxydeProject.objects.get(id=test_project.id)
    expect = {name: getattr(project, name) for name in GATE_SETTINGS}
    updated = await ProjectService().update(
        project, ProjectUpdate(require_epic_on_close=True, estimate_scale="fibonacci", description="y"), expect=expect,
        validate=_no_checks,
    )
    assert (updated.require_epic_on_close, updated.description) == (True, "y")
    assert updated.estimate_scale.value == "fibonacci"


@pytest.mark.asyncio
async def test_the_conditional_write_stores_enum_names(test_project, db):
    """CLAUDE.md: the database stores an enum's .name, and .update() must too."""
    from oxyde import execute_raw
    from app.oxyde_models.project import OxydeProject
    from app.schemas.project import ProjectUpdate
    from app.services.project_service import GATE_SETTINGS, ProjectService

    project = await OxydeProject.objects.get(id=test_project.id)
    expect = {name: getattr(project, name) for name in GATE_SETTINGS}
    await ProjectService().update(project, ProjectUpdate(estimate_scale="fibonacci"), expect=expect, validate=_no_checks)
    [row] = await execute_raw("SELECT estimate_scale FROM projects WHERE id = ?", [test_project.id])
    assert row["estimate_scale"] == "FIBONACCI"


# --- PR #487 review: the race through the route

def _meanwhile(monkeypatch, change):
    """Run ``change`` right after the route has read the project (the read
    its gate check and pins are taken from) and before its write: the
    window a concurrent request has. Since CHT-1940 the lead and
    default-epic checks run inside the write's transaction, so a change
    made from them would join that transaction rather than race it."""
    import app.api.projects as projects_api
    from app.db.write_guard import system_work

    real = projects_api.visible_project

    async def read_then_change(user, project_id):
        project = await real(user, project_id)
        with system_work("another request, played by a test"):
            await change()
        return project

    monkeypatch.setattr(projects_api, "visible_project", read_then_change)


@pytest.mark.asyncio
@pytest.mark.parametrize("as_agent", [False, True])
async def test_route_lift_racing_a_tighten_is_a_409(client, auth_headers, agent_headers, test_project, monkeypatch, db, as_agent):
    """Anyone's write turning a gate off loses to a turn-on meanwhile."""
    from app.oxyde_models.project import OxydeProject

    headers = agent_headers if as_agent else auth_headers

    async def tighten():
        await OxydeProject.objects.filter(id=test_project.id).update(require_epic_on_close=True)

    _meanwhile(monkeypatch, tighten)
    r = await _set(client, headers, test_project.id, require_epic_on_close=False, description="agent")
    assert r.status_code == 409, r.text
    fresh = await OxydeProject.objects.get(id=test_project.id)
    assert fresh.require_epic_on_close is True
    assert fresh.description != "agent"


@pytest.mark.asyncio
@pytest.mark.parametrize("as_agent", [False, True])
async def test_route_edit_of_other_fields_ignores_a_gate_change(client, auth_headers, agent_headers, test_project, monkeypatch, db, as_agent):
    """Review 3: only what the request could loosen is pinned."""
    from app.oxyde_models.project import OxydeProject

    headers = agent_headers if as_agent else auth_headers

    async def tighten():
        await OxydeProject.objects.filter(id=test_project.id).update(require_epic_on_close=True)

    _meanwhile(monkeypatch, tighten)
    r = await _set(client, headers, test_project.id, description="agent")
    assert r.status_code == 200, r.text
    assert (r.json()["description"], r.json()["require_epic_on_close"]) == ("agent", True)


@pytest.mark.asyncio
async def test_agent_can_raise_and_clear_the_default_budget(client, agent_headers, test_project, db):
    """Budgets are not gates: an agent may loosen them (CHT-1924 reverted)."""
    from app.oxyde_models.project import OxydeProject

    await OxydeProject.objects.filter(id=test_project.id).update(default_sprint_budget=10)
    r = await _set(client, agent_headers, test_project.id, default_sprint_budget=30)
    assert r.status_code == 200, r.text
    r = await _set(client, agent_headers, test_project.id, default_sprint_budget=None)
    assert r.status_code == 200, r.text
    assert r.json()["default_sprint_budget"] is None


@pytest.mark.asyncio
@pytest.mark.parametrize("as_agent", [False, True])
@pytest.mark.parametrize("gate_off", [False, True])
async def test_route_default_reaches_following_planned_sprints(client, auth_headers, agent_headers, test_project, db, as_agent, gate_off):
    """gate_off sends a gate as False too, as the web Rules save does, so
    the default change goes through the conditional write (PR #492 review)."""
    from app.enums import SprintStatus
    from app.oxyde_models.project import OxydeProject
    from app.oxyde_models.sprint import OxydeSprint

    await OxydeProject.objects.filter(id=test_project.id).update(default_sprint_budget=20)
    await OxydeSprint.objects.filter(project_id=test_project.id).delete()
    planned = await OxydeSprint.objects.create(
        project_id=test_project.id, name="Next", status=SprintStatus.PLANNED, budget=20, budget_explicit=False,
    )
    headers = agent_headers if as_agent else auth_headers
    extra = {"require_epic_on_close": False} if gate_off else {}
    r = await _set(client, headers, test_project.id, default_sprint_budget=12, **extra)
    assert r.status_code == 200, r.text
    assert r.json()["default_sprint_budget"] == 12
    await planned.refresh()
    assert planned.budget == 12
    fresh = await OxydeProject.objects.get(id=test_project.id)
    assert r.json()["updated_at"].startswith(fresh.updated_at.isoformat()[:19])


@pytest.mark.asyncio
@pytest.mark.parametrize("as_agent", [False, True])
async def test_route_write_to_a_project_deleted_meanwhile_is_a_404(client, auth_headers, agent_headers, test_project, monkeypatch, db, as_agent):
    """Review 4: a missing row answers like a missing row (CHT-1785)."""
    from app.oxyde_models.project import OxydeProject

    async def delete():
        await OxydeProject.objects.filter(id=test_project.id).delete()

    _meanwhile(monkeypatch, delete)
    headers = agent_headers if as_agent else auth_headers
    r = await _set(client, headers, test_project.id, require_epic_on_close=False)
    assert r.status_code == 404, r.text


@pytest.mark.asyncio
async def test_default_epic_closed_after_the_read_is_not_stored(
    client, auth_headers, test_project, db, monkeypatch,
):
    """CHT-1940: the default epic is checked against the project as the
    write finds it. Here the project's default moved to another epic and
    the old one closed after the request read the project; re-sending the
    old one is no longer "the current value", so it is checked, and
    refused, instead of being stored closed."""
    from app.enums import IssueStatus
    from app.oxyde_models.issue import OxydeIssue
    from app.oxyde_models.project import OxydeProject

    old = await _create(client, auth_headers, test_project.id, title="Old goal", issue_type="epic")
    new = await _create(client, auth_headers, test_project.id, title="New goal", issue_type="epic")
    assert (await _set(client, auth_headers, test_project.id, default_epic_id=old["id"])).status_code == 200

    async def elsewhere():
        await OxydeProject.objects.filter(id=test_project.id).update(default_epic_id=new["id"])
        await OxydeIssue.objects.filter(id=old["id"]).update(status=IssueStatus.DONE)

    _meanwhile(monkeypatch, elsewhere)
    r = await _set(client, auth_headers, test_project.id, default_epic_id=old["id"])
    assert r.status_code == 400, r.text
    assert r.json()["detail"] == "Default epic must be an open epic in this project"
    monkeypatch.undo()
    r = await client.get(f"/api/projects/{test_project.id}", headers=auth_headers)
    assert r.json()["default_epic_id"] == new["id"]


@pytest.mark.asyncio
async def test_default_epic_deleted_after_the_read_is_not_stored(
    client, auth_headers, test_project, db, monkeypatch,
):
    """A regression pin, not a test of the fix (PR #669 review 9): the
    code before CHT-1940 also refused this, since it checked after the
    read. What it pins is that the refusal writes nothing else of the
    request. The race itself is tested with a second connection below."""
    from app.oxyde_models.issue import OxydeIssue

    epic = await _create(client, auth_headers, test_project.id, title="Goal", issue_type="epic")

    async def elsewhere():
        await OxydeIssue.objects.filter(id=epic["id"]).delete()

    _meanwhile(monkeypatch, elsewhere)
    r = await _set(client, auth_headers, test_project.id, default_epic_id=epic["id"], require_epic_on_close=True)
    assert r.status_code == 400, r.text
    monkeypatch.undo()
    r = await client.get(f"/api/projects/{test_project.id}", headers=auth_headers)
    # Nothing in the refused request was written.
    assert r.json()["default_epic_id"] is None
    assert r.json()["require_epic_on_close"] is False


@pytest.mark.asyncio
async def test_lead_and_default_epic_are_checked_inside_the_write_transaction(
    client, auth_headers, test_project, test_user, db, monkeypatch,
):
    """CHT-1940: both checks run in the transaction that writes, after it
    has taken SQLite's writer lock (PR #669 review 1), so no other writer
    can close the epic or deactivate the lead between the check and the
    write. atomic() alone opens a deferred transaction: without the lock
    the checks would read a snapshot a concurrent commit could outdate."""
    from oxyde.db.transaction import get_active_transaction

    import app.api.projects as projects_api
    from app.services import project_service

    seen = []
    real_lock = project_service.take_writer_lock

    async def lock():
        seen.append(("lock", get_active_transaction() is not None))
        await real_lock()

    monkeypatch.setattr(project_service, "take_writer_lock", lock)
    real_epic, real_lead = projects_api._validate_default_epic, projects_api._validate_lead

    async def epic_check(*args):
        seen.append(("epic", get_active_transaction() is not None))
        await real_epic(*args)

    async def lead_check(*args):
        seen.append(("lead", get_active_transaction() is not None))
        await real_lead(*args)

    monkeypatch.setattr(projects_api, "_validate_default_epic", epic_check)
    monkeypatch.setattr(projects_api, "_validate_lead", lead_check)
    epic = await _create(client, auth_headers, test_project.id, title="Goal", issue_type="epic")
    r = await _set(client, auth_headers, test_project.id, default_epic_id=epic["id"], lead_id=test_user.id)
    assert r.status_code == 200, r.text
    assert seen == [("lock", True), ("lead", True), ("epic", True)]


@pytest.mark.asyncio
@pytest.mark.parametrize("rival_sql", ["close", "delete"])
async def test_a_concurrent_epic_close_is_waited_for_and_refused(
    client, auth_headers, test_project, db, rival_sql,
):
    """PR #669 review 1 and 9: a second connection holds the writer lock
    with the epic closed (or deleted) but not committed. Our update waits
    behind it, then checks the epic as committed and refuses it; nothing
    is stored. Without the writer lock our check would read the epic still
    open, and the write would then fail with SQLITE_BUSY_SNAPSHOT once the
    rival commits (code before CHT-1940 stored the epic instead). The test
    database is a file, so a second Oxyde pool on it is a genuine second
    connection (as in test_issues.TestBlockingCycleCheckIsAtomic)."""
    import asyncio
    import os
    from oxyde import AsyncDatabase, PoolSettings, execute_raw
    from oxyde.db.transaction import AsyncTransaction
    from app.api.projects import _validate_default_epic
    from app.enums import IssueStatus
    from app.oxyde_models.project import OxydeProject
    from app.schemas.project import ProjectUpdate
    from app.services.project_service import ProjectService
    from fastapi import HTTPException

    epic = await _create(client, auth_headers, test_project.id, title="Goal", issue_type="epic")
    project = await OxydeProject.objects.get(id=test_project.id)

    async def validate(current):
        await _validate_default_epic(epic["id"], current.id, current.default_epic_id)

    url = os.environ["DATABASE_URL"].replace("sqlite+aiosqlite:///", "sqlite:///")
    rival = AsyncDatabase(url, name="rival", overwrite=True, settings=PoolSettings(max_connections=1))
    await rival.connect()
    try:
        tx = AsyncTransaction(rival)
        await tx.__aenter__()
        if rival_sql == "close":
            await execute_raw(
                "UPDATE issues SET status = ? WHERE id = ?", [IssueStatus.DONE.name, epic["id"]], client=tx,
            )
        else:
            await execute_raw("DELETE FROM issues WHERE id = ?", [epic["id"]], client=tx)
        ours = asyncio.create_task(ProjectService().update(
            project, ProjectUpdate(default_epic_id=epic["id"]), validate=validate,
        ))
        await asyncio.sleep(0.5)
        assert not ours.done(), "our transaction must wait behind the rival's writer lock"
        await tx.__aexit__(None, None, None)  # the rival commits
        with pytest.raises(HTTPException) as refused:
            await ours
        assert refused.value.status_code == 400
    finally:
        await rival.disconnect()

    fresh = await OxydeProject.objects.get(id=test_project.id)
    assert fresh.default_epic_id is None


@pytest.mark.asyncio
async def test_a_default_changed_meanwhile_and_set_back_reaches_planned_sprints(
    client, auth_headers, test_project, db, monkeypatch,
):
    """PR #669 review 3: whether the default changed is measured against
    the row the write's transaction reads. Here the default goes 20 -> 30
    (planned sprints adopt 30) after this request read 20; the request
    then sets 20, which is a change, so planned sprints follow it back."""
    from app.enums import SprintStatus
    from app.oxyde_models.project import OxydeProject
    from app.oxyde_models.sprint import OxydeSprint

    await OxydeProject.objects.filter(id=test_project.id).update(default_sprint_budget=20)
    await OxydeSprint.objects.filter(project_id=test_project.id).delete()
    planned = await OxydeSprint.objects.create(
        project_id=test_project.id, name="Next", status=SprintStatus.PLANNED, budget=20, budget_explicit=False,
    )

    async def elsewhere():
        await OxydeProject.objects.filter(id=test_project.id).update(default_sprint_budget=30)
        await OxydeSprint.objects.filter(id=planned.id).update(budget=30)

    _meanwhile(monkeypatch, elsewhere)
    r = await _set(client, auth_headers, test_project.id, default_sprint_budget=20)
    assert r.status_code == 200, r.text
    assert r.json()["default_sprint_budget"] == 20
    await planned.refresh()
    assert planned.budget == 20
