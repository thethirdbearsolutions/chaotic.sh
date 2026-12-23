"""Who may do what, recorded (CHT-2458, for CHT-1439).

Every route the app serves under /api, and every MCP tool, called as every
kind of caller, and the answers compared with ``access_table/rest.json`` and ``mcp.json``. It
pins what the access rules *do*, whichever module they live in, so the
rules can move and a change of behaviour still shows as a changed line.

An answer is the status, what a refusal said, and which of the fixture's
rows appear in what came back: a list that starts showing a caller one row
more is a change here, though its status is 200 as before.

The world: team A has two projects, PROJ and SIB; team B has QQQ. Every
request is made twice. In the ``home`` view each row it names is PROJ's
(or team A's). In the ``cross`` view the row it is about is SIB's, and the
rows it names beside that are PROJ's, which is what a caller confined to
PROJ must not get past. PROJ's rows are written by ``author``, a plain
member, so an author, an admin who is not the author, and a member who is
neither are three callers.

When a route is added, or an answer is meant to change::

    ACCESS_TABLE=write uv run pytest -q tests/test_access_table.py --no-cov

and read the diff: every changed line is somebody who can now do more or
less than before, and the pull request should say so.
"""
import fcntl
import itertools
import json
import os
import pathlib
import re
import shutil
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import pytest

from app.api import deps
from app.auth.credentials import CredentialKind, Principal
from app.enums import HolderVia, InboxEntryKind, TeamRole
from app.mcp_server import tools
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.issue import OxydeIssue
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.team import OxydeTeam, OxydeTeamInvitation, OxydeTeamMember
from app.oxyde_models.user import OxydeUser
from app.schemas.agent import AgentCreate
from app.services import sign_in_limits, signup_claim_service
from app.services.agent_service import AgentService
from app.utils.security import WEB_LOGIN, WEB_LOGIN_CLAIM, create_access_token, get_password_hash

from .conftest import _copy_database
from .mcp_principal import acting_as, api_key_principal
from .test_out_of_scope_is_not_found import (
    MCP_PROBES, ROUTES, _artifact_rituals, _call, _fill, _project_rows, _served_routes, _team_rows, _tool_args,
)

HERE = pathlib.Path(__file__).parent / "access_table"
WRITING = os.environ.get("ACCESS_TABLE") == "write"

CALLERS = [
    "signed_out", "no_team", "outsider",          # people with no standing in team A
    "member", "author", "admin", "owner",         # people in team A, signed in from the command line
    "owner_web",                                  # the owner, signed in to the web app
    "owner_app", "owner_read_only",               # the owner through a built-in app, and a read-only token
    "team_agent", "project_agent", "sibling_agent", "other_team_agent", "registrar",
]
VIEWS = ["home", "cross"]

# Routes ROUTES has no entry for: they name no row, or one by a secret.
MORE_ROUTES = [
    ("GET", "/api/auth/me", None),
    ("POST", "/api/auth/email-verification", None),
    ("POST", "/api/auth/email", {"email": "new@example.com", "password": "secret-pass-1"}),
    ("POST", "/api/auth/password", {"current_password": "secret-pass-1", "new_password": "secret-pass-2"}),
    ("PATCH", "/api/users/me", {"name": "Renamed"}),
    ("POST", "/api/users/me/quota", {"used_percent": 10}),
    ("GET", "/api/users/me/pace", None),
    ("PUT", "/api/users/me/avatar", None),
    ("DELETE", "/api/users/me/avatar", None),
    ("DELETE", "/api/users/me", None),
    ("GET", "/api/avatars/" + "0" * 64, None),
    ("POST", "/api/teams", {"name": "New", "key": "NEW"}),
    ("GET", "/api/teams", None),
    ("GET", "/api/teams/invitations/{invite_token}", None),
    ("POST", "/api/teams/invitations/{invite_token}/accept", None),
    ("GET", "/api/issues/query/fields", None),
    ("POST", "/api/api-keys", {"name": "k"}),
    ("GET", "/api/api-keys", None),
    ("GET", "/api/inbox/sync", None),
    ("POST", "/api/inbox/{entry}/read", None),
    ("POST", "/api/inbox/{entry}/archive", None),
    ("POST", "/api/inbox/{entry}/reply", {"note": "x"}),
    ("GET", "/api/oauth/requests/none", None),
    ("POST", "/api/oauth/requests/none/approve", {"policy": "read"}),
    ("POST", "/api/oauth/requests/none/deny", None),
    ("GET", "/api/oauth/connections", None),
    ("DELETE", "/api/oauth/connections/none", None),
    ("GET", "/api/push/devices", None),
    ("PUT", "/api/push/devices/none", {"endpoint": "https://push.example.com/x", "p256dh": "x", "auth": "x"}),
    ("DELETE", "/api/push/devices/none", None),
    ("GET", "/api/push/preferences", None),
    ("PATCH", "/api/push/preferences", {"kinds": {}}),
    ("GET", "/api/push/vapid-public-key", None),
    # Writes whose answer turns on a field, or on where the row is.
    ("PATCH", "/api/issues/{issue}", {"status": "in_progress"}),
    ("PATCH", "/api/issues/{issue}", {"status": "done"}),
    ("PATCH", "/api/issues/{issue}", {"status": "canceled"}),
    ("PATCH", "/api/issues/{issue}", {"label_ids": ["{label}"]}),
    ("PATCH", "/api/issues/{issue}", {"assignee_id": "{user}"}),
    ("PATCH", "/api/documents/{document}", {"project_id": None}),
    ("POST", "/api/projects/{project}/issues", {"title": "x"}),
    ("POST", "/api/agents/register", {"external_ref": "r1"}),
    ("POST", "/api/agents/register", {"external_ref": "r1", "project_id": "{project}"}),
    ("PATCH", "/api/agents/{agent}", {"can_register": True}),
    ("PATCH", "/api/agents/{agent}", {"name": "Renamed Bot"}),
    ("PATCH", "/api/teams/{team}/members/{user}", {"role": "admin"}),
    ("DELETE", "/api/teams/{team}/members/{user}", None),
]

# Served, and not in the table: nobody's standing decides the answer.
NO_CALLER = {
    "/api/auth/signup": "makes an account; signed out by definition",
    "/api/auth/login": "a password is the credential",
    "/api/auth/email-verification/confirm": "a mailed code is the credential",
}


# Tools MCP_PROBES has no entry for, or none that answers in the home view.
MORE_TOOLS = [
    *[(tool, args) for tool in ("issue_list", "issue_ready", "activity_recent", "doc_list")
      for args in ({}, {"project": "{project}"}, {"project": "{project_key}"}, {"team": "{team}"},
                   {"all_projects": True}, {"all_projects": True, "team": "{team_key}"})
      if not (tool == "activity_recent" and "all_projects" in args)],
    *[(tool, args) for tool in ("project_list", "label_list", "team_roster", "inbox_list")
      for args in ({}, {"team": "{team}"}, {"team": "{team_key}"})],
    *[(tool, args) for tool in ("sprint_current", "sprint_list", "ritual_list", "ritual_pending")
      for args in ({}, {"project": "{project}"}, {"project": "{project_key}", "team": "{team_key}"})],
    ("issue_create", {"title": "x"}),
    ("issue_create", {"title": "x", "project": "{project_key}"}),
    ("issue_update", {"identifier": "{identifier}", "status": "done"}),
    ("issue_update", {"identifier": "{identifier}", "assignee": "{agent_name}"}),
    ("doc_create", {"title": "x", "content": "y"}),
    ("doc_create", {"title": "x", "content": "y", "project": "{project_key}"}),
    ("server_info", {}),
    ("inbox_mark_read", {"entry_id": "{entry}"}),
    ("inbox_mark_all_read", {}),
    ("profile_update", {"name": "Renamed"}),
    ("quota_report", {"used_percent": 10}),
    ("team_member", {"who": "{user_name}"}),
]


# The database is put back after every write that went through, not after
# a read: that is most of the run time. ``sprint_current`` and its route
# make a project's first sprints, so they count as writes.
GETS_THAT_WRITE = {"/api/sprints/current?project_id={project}"}
READING_TOOLS = {
    "issue_list", "issue_ready", "issue_view", "issue_relations", "issue_revision", "issue_revisions",
    "activity_recent", "doc_list", "doc_view", "doc_revision", "doc_revisions", "project_list", "label_list",
    "team_roster", "team_member", "inbox_list", "sprint_list", "sprint_transactions", "ritual_list",
    "ritual_pending", "server_info",
}


async def _person(name, team=None, role=None):
    user = await OxydeUser.objects.create(
        email=f"{name}@example.com", hashed_password=get_password_hash("secret-pass-1"), name=f"The {name}",
    )
    if team is not None:
        await OxydeTeamMember.objects.create(team_id=team.id, user_id=user.id, role=role)
    return user


def _jwt(user, **claims):
    return {"Authorization": f"Bearer {create_access_token(data={'sub': user.id, **claims})}"}


def _bearer(key):
    return {"Authorization": f"Bearer {key}"}


@pytest.fixture
async def table_world(db, tmp_path, monkeypatch):
    team_a = await OxydeTeam.objects.create(name="Team A", key="TA")
    team_b = await OxydeTeam.objects.create(name="Team B", key="TB")
    proj = await OxydeProject.objects.create(team_id=team_a.id, name="Project", key="PROJ")
    sib = await OxydeProject.objects.create(team_id=team_a.id, name="Sibling", key="SIB")
    qqq = await OxydeProject.objects.create(team_id=team_b.id, name="Q", key="QQQ")
    people = {
        "owner": await _person("owner", team_a, TeamRole.OWNER),
        "admin": await _person("admin", team_a, TeamRole.ADMIN),
        "author": await _person("author", team_a, TeamRole.MEMBER),
        "member": await _person("member", team_a, TeamRole.MEMBER),
        "outsider": await _person("outsider", team_b, TeamRole.OWNER),
        "no_team": await _person("no_team"),
    }
    author, outsider = people["author"], people["outsider"]
    rows = {
        "PROJ": await _project_rows(proj, team_a, author),
        "SIB": await _project_rows(sib, team_a, author),
        "QQQ": await _project_rows(qqq, team_b, outsider),
        "TA": await _team_rows(team_a, author, "A Bot"),
        "TB": await _team_rows(team_b, outsider, "B Bot"),
    }
    artifacts = await _artifact_rituals(proj)
    second = await OxydeIssue.objects.get(identifier="PROJ-2")
    entry = await OxydeInboxEntry.objects.create(
        recipient_user_id=people["owner"].id, kind=InboxEntryKind.MENTION, team_id=team_a.id,
        project_id=proj.id, issue_id=rows["PROJ"]["issue"], title="Hello",
    )
    invite = await OxydeTeamInvitation.objects.create(
        team_id=team_a.id, email="no_team@example.com", token="invite-no-team",
        invited_by_id=people["owner"].id, expires_at=datetime.now(timezone.utc) + timedelta(days=7),
    )

    users, headers = dict(people), {name: _jwt(user) for name, user in people.items()}
    headers["signed_out"] = {}
    headers["owner_web"] = _jwt(people["owner"], **{WEB_LOGIN_CLAIM: WEB_LOGIN})
    for name, team, creator, project_id in [
        ("team_agent", team_a, people["admin"], None),
        ("project_agent", team_a, people["admin"], proj.id),
        ("sibling_agent", team_a, people["admin"], sib.id),
        ("other_team_agent", team_b, outsider, None),
        ("registrar", team_a, people["admin"], None),
    ]:
        agent, key, _ = await AgentService().create(
            AgentCreate(name=f"The {name}"), creator, team.id, project_id=project_id,
        )
        if name == "registrar":
            agent.can_register = True
            await agent.save(update_fields={"can_register"})
        users[name], headers[name] = agent, _bearer(key)

    # The owner's two narrower credentials, resolved by hand; every other
    # one goes through the real resolver.
    owner = people["owner"]
    minted = {
        "cat_read_only": Principal(user=owner, holder_user_id=owner.id, kind=CredentialKind.OAUTH_ACCESS,
                                   scopes=frozenset({"chaotic:read"})),
        "cat_app": Principal(user=owner, holder_user_id=owner.id, kind=CredentialKind.OAUTH_ACCESS,
                             scopes=frozenset({"chaotic:write"}), holder_via=HolderVia.APP),
    }
    real_resolve = deps.rest_resolver.resolve

    async def resolve(token):
        return minted[token] if token in minted else await real_resolve(token)

    monkeypatch.setattr(deps.rest_resolver, "resolve", resolve)
    headers["owner_read_only"], headers["owner_app"] = _bearer("cat_read_only"), _bearer("cat_app")
    principals = {name: api_key_principal(user) for name, user in users.items()}
    principals["owner_read_only"], principals["owner_app"] = minted["cat_read_only"], minted["cat_app"]

    shared = {k: v for k, v in rows["TA"].items() if not k.startswith("_")}
    own = {"own_project": proj.id, "own_issue": second.id, "own_identifier": second.identifier,
           "own_doc": rows["PROJ"]["document"], "own_ritual": rows["PROJ"]["ritual"],
           "own_ritual_name": rows["PROJ"]["ritual_name"], "own_doc_review_name": "PROJ-own_doc_review",
           "own_team": team_a.id, "own_template": rows["TA"]["template"], **artifacts,
           "entry": entry.id, "invite_token": invite.token, "invite": invite.id}
    values = {"home": {**shared, **rows["PROJ"], **own}, "cross": {**shared, **rows["SIB"], **own}}
    for view in values.values():  # placeholders only the other test's world has
        view.update(old_identifier=view["identifier"], sib_agent=users["sibling_agent"].id,
                    sib_agent_name=users["sibling_agent"].name,
                    **dict.fromkeys(("retired", "retired_email", "retired_name", "retired_agent",
                                     "retired_agent_name"), "nobody"))

    # What to call each row in the table; ids differ every run.
    ids = ("project", "issue", "identifier", "comment", "relation", "sprint", "ritual", "group", "document",
           "doc_comment", "attachment", "team", "label", "template", "team_doc", "invitation", "team_activity",
           "agent", "api_key")
    names = {row[key]: f"{owner_name}.{key}" for owner_name, row in rows.items() for key in ids if key in row}
    names.update({second.id: "PROJ.issue2", entry.id: "entry", invite.id: "invite"})
    names.update({value: f"PROJ.{key}" for key, value in artifacts.items()})
    names.update({user.id: f"@{name}" for name, user in users.items()})
    return SimpleNamespace(values=values, names=names, headers=headers, principals=principals,
                           rewind=await _rewinder(tmp_path))


async def _rewinder(tmp_path):
    """A function that puts the database back as it is now. Each time it
    is a new file, never a file swapped under a pool that may still be
    closing it. The snapshot goes through SQLite's backup API once
    Oxyde has let go, so rows still in the WAL are in it."""
    from oxyde import AsyncDatabase, PoolSettings, disconnect_all

    from app.services import push_sender

    saved, turn = str(tmp_path / "saved.db"), itertools.count()

    async def reconnect():
        for used in tmp_path.glob("turn-*"):  # still open is fine: it is only unlinked
            used.unlink(missing_ok=True)  # the pool may be removing its WAL as it closes
        path = tmp_path / f"turn-{next(turn)}.db"
        shutil.copy(saved, path)
        await AsyncDatabase(f"sqlite:///{path}", overwrite=True, settings=PoolSettings(max_connections=1)).connect()

    await disconnect_all()
    _copy_database(str(tmp_path / "test.db"), saved)
    await reconnect()

    async def rewind():
        await push_sender.drain()
        await disconnect_all()
        await reconnect()
        sign_in_limits.reset()
        signup_claim_service.signup_mails.clear()

    return rewind


_UUID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")
_SHORT_ID = re.compile(r"\([0-9a-f]{8}\)")
_TIME = re.compile(r"\d{4}-\d\d-\d\d[T ][\d:.]+(Z|\+00:00)?")


def _named(text, names):
    for value, name in names.items():
        text = text.replace(value, f"<{name}>")
    return _TIME.sub("<time>", _SHORT_ID.sub("(<id>)", _UUID.sub("<id>", text)))


def _seen(text, names):
    return " sees " + " ".join(sorted({n for value, n in names.items() if value in text})) if text else ""


def _rest_answer(response, names):
    if response.status_code < 300:
        return f"{response.status_code}{_seen(response.text, names)}".removesuffix(" sees ")
    detail = response.json().get("detail") if response.text else None
    if isinstance(detail, dict):
        detail = f"{detail.get('error_code')}: {detail.get('message')}"
    elif isinstance(detail, list):
        detail = "invalid: " + ", ".join(".".join(map(str, e["loc"])) for e in detail)
    return f"{response.status_code} {_named(str(detail), names)}"


def _tool_answer(result, names):
    if "error" in result:
        return f"{result['error'].get('error_code')}: {_named(str(result['error'].get('message')), names)}"
    if result.get("failed"):
        return f"failed: {_named(json.dumps(result['failed'], sort_keys=True), names)}"
    return f"ok{_seen(json.dumps(result), names)}".removesuffix(" sees ")


def _rest_cases():
    seen = {}
    for method, path, body in [(m, p, b) for m, p, b, _ in ROUTES] + MORE_ROUTES:
        seen[f"{method} {path}" + (f" {json.dumps(body, sort_keys=True)}" if body is not None else "")] = (
            method, path, body)
    return seen


def _tool_cases():
    return {f"{tool} {json.dumps(args, sort_keys=True)}": (tool, args)
            for tool, args in [(t, a) for t, a, _ in MCP_PROBES] + MORE_TOOLS}


def _table(kind):
    """{case: {view: {answer: "caller caller"}}}: who gets each answer, so
    a changed line names who can now do more or less."""
    path = HERE / f"{kind}.json"
    return json.loads(path.read_text()) if path.exists() else {}


def _column(table, caller):
    """One caller's answers, {case: {view: answer}}."""
    return {
        case: {view: next((a for a, who in by_answer.items() if caller in who.split()), None)
               for view, by_answer in views.items()}
        for case, views in table.items()
    }


def _record(kind, caller, answers):
    """Write one caller's answers into the table. The callers run on
    several workers, so one at a time."""
    HERE.mkdir(exist_ok=True)
    with open(HERE / ".lock", "w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        old, new = _table(kind), {}
        for case, views in answers.items():
            new[case] = {}
            for view, answer in views.items():
                by_answer = {a: set(who.split()) - {caller} for a, who in old.get(case, {}).get(view, {}).items()}
                by_answer.setdefault(answer, set()).add(caller)
                new[case][view] = {a: " ".join(c for c in CALLERS if c in who) for a, who in by_answer.items() if who}
        (HERE / f"{kind}.json").write_text(json.dumps(new, indent=1, sort_keys=True, ensure_ascii=False) + "\n")


def _check(kind, caller, answers):
    if WRITING:
        _record(kind, caller, answers)
        return
    recorded = _column(_table(kind), caller)
    changed = {
        case: {"recorded": recorded.get(case), "now": answers.get(case)}
        for case in sorted(recorded.keys() | answers.keys()) if recorded.get(case) != answers.get(case)
    }
    assert not changed, (
        f"what {caller} may do changed. If that is meant, see this file's docstring.\n"
        + json.dumps(changed, indent=1, ensure_ascii=False)
    )


@pytest.mark.parametrize("caller", CALLERS)
async def test_rest(client, table_world, caller):
    world, answers = table_world, {}
    for case, (method, path, body) in _rest_cases().items():
        answers[case] = {}
        for view, values in world.values.items():
            response = await _call(client, method, _fill(path, values), _fill(body, values), world.headers[caller])
            answers[case][view] = _rest_answer(response, world.names)
            if response.status_code < 400 and (method != "GET" or path in GETS_THAT_WRITE):
                await world.rewind()
    _check("rest", caller, answers)


@pytest.mark.parametrize("caller", [c for c in CALLERS if c not in ("signed_out", "owner_web")])
async def test_mcp(table_world, caller):
    world, answers = table_world, {}
    for case, (tool, args) in _tool_cases().items():
        answers[case] = {}
        for view, values in world.values.items():
            with acting_as(world.principals[caller]):
                result = await getattr(tools, tool)(**_tool_args(args, values))
            answers[case][view] = _tool_answer(result, world.names)
            if "error" not in result and tool not in READING_TOOLS:
                await world.rewind()
    _check("mcp", caller, answers)


def test_every_route_and_tool_is_in_the_table():
    """A new route or tool fails here until it has a case."""
    served = [(m, path, rx) for methods, path, rx, _ in _served_routes() for m in methods - {"HEAD", "OPTIONS"}]
    covered = set()
    for method, path, _ in _rest_cases().values():
        concrete = re.sub(r"\{\w+\}", "x", path.split("?")[0])
        covered.add(next((m, p) for m, p, rx in served if m == method and rx.match(concrete)))
    missing = {(m, p) for m, p, _ in served if p.startswith("/api/") and p not in NO_CALLER} - covered
    assert missing <= {("GET", "/api/version")}, f"no case in the access table for {sorted(missing)}"
    assert {t.__name__ for t in tools.ALL_TOOLS} <= {tool for tool, _ in _tool_cases().values()}


def test_every_answer_is_from_the_rule_it_is_about():
    """The table proves nothing where a request never got to a rule: a
    body refused as invalid, or a crash, for every caller."""
    empty = {}
    for kind, cases in (("rest", _rest_cases()), ("mcp", _tool_cases())):
        for case, views in _table(kind).items():
            assert case in cases, f"{case} is recorded and no longer asked"
            if all(a.startswith(("401", "422", "500", "unexpected", "validation")) for a in views["home"]):
                empty[f"{kind} {case}"] = sorted(views["home"])
    assert not empty, json.dumps(empty, indent=1)


def test_a_read_only_credential_and_a_registrar_write_nothing():
    """Read off the table, so it holds for every route in it."""
    for case, views in _table("rest").items():
        if case.startswith("GET "):
            continue
        for by_answer in views.values():
            wrote = {c for answer, who in by_answer.items() if answer.startswith("2") for c in who.split()}
            allowed = {"registrar"} if case.startswith("POST /api/agents/register ") else set()
            assert not (wrote & {"owner_read_only", "registrar"}) - allowed, case
