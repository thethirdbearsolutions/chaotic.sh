"""Which team and project a command is for, and where each came from (CHT-2543).

Every command, `chaotic status`, `await` and `chaotic mcp` ask here. The
first of these that names one wins:

    team      CHAOTIC_TEAM; a folder's .chaotic; your own config file;
              the only team the key sees; of several, the one with the
              project CHAOTIC_PROJECT names
    project   CHAOTIC_PROJECT; a folder's .chaotic; your own config file;
              the project a project-scoped key is for

A command's own `--project` comes before all of them (`resolve_project`).
Which profile is used, and what is in the files, is `config`'s.

A project is used only in its own team. What a variable names is looked up
in the team; a saved project is checked the same way, so a file written for
another team, or before the project was deleted, is refused and never read
from or written to by mistake. `tests/scope_table.txt` has every
combination.

A choice that can't be used is a `ScopeError`: what is wrong, where it came
from, what to type, and an `error_code`.

What a lookup found is kept in memory for this process, per server and
credential, and never written to a file.
"""
from __future__ import annotations

import functools
import hashlib
import os
import sys
import threading
import time
from pathlib import Path

import click
import httpx

from chaotic_mcp_tools import lookup

from . import config

TEAM_ENV = "CHAOTIC_TEAM"
PROJECT_ENV = "CHAOTIC_PROJECT"

# How long an answer about what a variable or a file names is good for: a
# long-running `chaotic mcp` sees a project created, deleted or made again
# after it started (CHT-1986, CHT-2288). _clock is patched by tests.
LOOKUP_TTL = 60.0
_clock = time.monotonic

PROJECT_SCOPE_GONE = "This API key's scoped project no longer exists."


def _main():
    """cli.main, whose client and getters the tests patch."""
    return sys.modules["cli.main"]


class ScopeError(click.ClickException):
    """No team or project could be chosen, or the chosen one can't be
    used. `kind` says which of the two was being chosen."""

    def __init__(self, message: str, error_code: str, kind: str):
        super().__init__(message)
        self.error_code = error_code
        self.kind = kind


class ScopedProjectGone(ScopeError):
    """The project this key is scoped to has been deleted (CHT-1950).
    Team-wide commands still run; one that needs a project says this
    rather than "No project selected" (CHT-1986)."""

    def __init__(self):
        super().__init__(PROJECT_SCOPE_GONE, "scoped_project_gone", "project")


class NoTeamToDefault(ScopeError):
    """The key sees no team at all, so there is none to default to.
    `status` shows it as a plain "No team selected" (CHT-1954)."""

    def __init__(self):
        super().__init__(
            "No team selected. Run 'chaotic team list' to see available teams, "
            "or 'chaotic quickstart' if you don't have one yet.", "no_team", "team",
        )


# ── What is asked, and as whom ──────────────────────────────────────────


def _as_configured() -> bool:
    """Whether these lookups go with the configured key itself: yes, except
    when a proxy supplies the registrar key (CHT-1906), when the session
    identity, an agent in the registrar's team, answers them."""
    from . import session_identity

    return session_identity.proxied_ref() is None


def lookup_credential() -> str | None:
    """What the memos below are keyed on: the configured credential, or,
    when a proxy supplies the registrar key for this session (CHT-1906), a
    fixed marker for the session identity, which is then the only
    credential and the one the lookups go as."""
    from . import session_identity

    if session_identity.proxied_ref():
        return session_identity.HEADER_FP
    return config.get_api_key() or config.get_token()


def _team_slot(api_url: str, credential: str) -> tuple[str, str]:
    return api_url.rstrip("/"), hashlib.sha256(credential.encode()).hexdigest()[:16]


def _process_team_slot() -> tuple[str, str] | None:
    credential = lookup_credential()
    return _team_slot(config.get_api_url(), credential) if credential else None


# ── What this process has found out ─────────────────────────────────────

# The team settled on when none is configured. A configured one always wins.
_process_teams: dict[tuple[str, str], str] = {}
# A project-scoped key's own project, when it is in the current team.
_process_projects: dict[tuple[str, str], str] = {}
# The single team a (server, credential) can see (CHT-1691): one /teams
# lookup shared with session identity's person-registrar team. Only an
# answer of exactly one team is kept, so a person who joins another
# mid-process is asked again. Not the current team: only set_process_team
# makes it that.
_only_teams: dict[tuple[str, str], dict] = {}
# The project scope of each key: a project, or None when it has none.
_key_projects: dict[tuple[str, str], dict | None] = {}
# When a key's scoped project was found to be gone.
_key_projects_gone: dict[tuple[str, str], float] = {}
# The /auth/me answer `chaotic status` already has (CHT-1954).
_known_me: dict[tuple[str, str], dict] = {}
# What CHAOTIC_TEAM and CHAOTIC_PROJECT name: (id, when), per (slot,
# value), the project's also per team it was looked up in.
_env_teams: dict[tuple, tuple[str, float]] = {}
_env_projects: dict[tuple, tuple[str, float]] = {}
# The team CHAOTIC_PROJECT chose, of several, with no team set (CHT-2214).
_env_project_teams: dict[tuple, str] = {}
# A value that matched nothing: (the refusal, when), raised again without
# asking until LOOKUP_TTL is over.
_env_failures: dict[tuple, tuple[click.ClickException, float]] = {}
# A saved project: (its row, or None when there is none to see, when).
_saved_projects: dict[tuple, tuple[dict | None, float]] = {}


def _fresh(found_at: float) -> bool:
    return _clock() - found_at < LOOKUP_TTL


def set_process_team(team_id: str) -> None:
    """Use `team_id` for the rest of this process, with the current server
    and credential, when no team is configured."""
    slot = _process_team_slot()
    if slot:
        _process_teams[slot] = team_id


def set_process_project(project_id: str) -> None:
    slot = _process_team_slot()
    if slot:
        _process_projects[slot] = project_id


def process_team(api_url: str, credential: str) -> str | None:
    """The team set_process_team chose for (api_url, credential), if any:
    a lookup result, unlike a configured current_team."""
    return _process_teams.get(_team_slot(api_url, credential))


def known_only_team(api_url: str, credential: str) -> str | None:
    """The only team `credential` sees on `api_url`, if this process has
    already listed it (see accessible_teams); never makes a request."""
    team = _only_teams.get(_team_slot(api_url, credential))
    return team["id"] if team else None


def forget_only_team(api_url: str, credential: str) -> None:
    """Drop the remembered only team for (api_url, credential): the server
    just refused a key in it, and the person may have left it. A process
    default that was that same lookup answer goes with it, so the stdio
    MCP server lists the teams again too."""
    slot = _team_slot(api_url, credential)
    team = _only_teams.pop(slot, None)
    if team and _process_teams.get(slot) == team["id"]:
        del _process_teams[slot]


def accessible_teams(api_url: str, credential: str, fetch) -> list[dict]:
    """The teams `credential` can see on `api_url`: from this process's
    memo when it already found exactly one, else `fetch()` (a call to
    GET /teams with that credential), remembering a single answer."""
    slot = _team_slot(api_url, credential)
    if slot in _only_teams:
        return [_only_teams[slot]]
    teams = fetch()
    teams = teams if isinstance(teams, list) else []
    if len(teams) == 1 and isinstance(teams[0], dict) and teams[0].get("id"):
        _only_teams[slot] = teams[0]
    return teams


def _known_row(memo: dict, row_id: str) -> dict | None:
    """A team or project this run already fetched, by id."""
    slot = _process_team_slot()
    row = memo.get(slot) if slot else None
    return row if isinstance(row, dict) and row.get("id") == row_id else None


def known_project_row(project_id: str) -> dict | None:
    slot = _process_team_slot()
    row, _ = _saved_projects.get((slot, project_id), (None, 0))
    return row or _known_row(_key_projects, project_id)


# ── The team ────────────────────────────────────────────────────────────


def env_team() -> str | None:
    """The CHAOTIC_TEAM value, if set and not blank."""
    return (os.environ.get(TEAM_ENV) or "").strip() or None


def env_project() -> str | None:
    """The CHAOTIC_PROJECT value, if set and not blank."""
    return (os.environ.get(PROJECT_ENV) or "").strip() or None


def get_current_team() -> str | None:
    """The current team's id: chosen by a variable or a file, else what
    this process settled on (default_team). None when nothing names one."""
    if env_team():
        return _env_resolved("team", _env_teams, env_team())
    team_id = config.load_config().get("current_team")
    if team_id or not _process_teams:
        return team_id
    slot = _process_team_slot()
    return _process_teams.get(slot) if slot else None


def configured_team() -> str | None:
    """The current team when a variable or a file chose it (the team of
    CHAOTIC_PROJECT once looked up included), never the process default."""
    if env_team():
        return _env_resolved("team", _env_teams, env_team())
    team_id = config.load_config().get("current_team")
    if team_id or not env_project():
        return team_id
    return _env_project_teams.get((_process_team_slot(), env_project()))


def default_team() -> str:
    """The team to use when none is configured (CHT-1950): what
    CHAOTIC_TEAM names, else the key's only team (CHT-1687), else, of
    several, the one with the project CHAOTIC_PROJECT names (CHT-2214).
    None, or no way to choose, is an error that says what to run."""
    if env_team():
        return resolve_env_team()
    teams = accessible_teams(
        _main().get_api_url(), lookup_credential() or "",
        functools.partial(_main().client.get_teams, as_configured=_as_configured()),
    ) or []
    if len(teams) == 1:
        set_process_team(teams[0]["id"])
        return teams[0]["id"]
    if not teams:
        # The server lists an agent's own team, a project-scoped one's
        # included, so none means no team to default to.
        raise NoTeamToDefault()
    if env_project():
        return _team_of_env_project(teams)
    raise ScopeError(
        f"No team selected, and this key has access to several teams ({_team_options(teams)}). "
        f"Run 'chaotic team use <key>', or set {TEAM_ENV}=<key>.", "several_teams", "team",
    )


def _team_options(teams: list) -> str:
    return ", ".join(f"{t.get('name')} ({t.get('key')})" for t in teams)


def resolve_env_team() -> str:
    """The team CHAOTIC_TEAM names (an id, key or name)."""
    value = env_team()
    teams = _main().client.get_teams(as_configured=_as_configured()) or []
    lowered = value.lower()
    for field in ("id", "key", "name"):
        matches = [t for t in teams if (t.get(field) or "").lower() == lowered]
        if len(matches) == 1:
            set_env_team(matches[0]["id"])
            return matches[0]["id"]
    seen = f" Teams this key can see: {_team_options(teams)}." if teams else ""
    raise ScopeError(
        f"{TEAM_ENV}={value!r} matches no single team.{seen} Set it to a team key, or unset it.",
        "team_env_unmatched", "team",
    )


def set_env_team(team_id: str) -> None:
    """Record what CHAOTIC_TEAM names."""
    slot = _process_team_slot()
    if slot and env_team():
        _env_teams[(slot, env_team())] = (team_id, _clock())


def project_team() -> str | None:
    """The team, of several, that CHAOTIC_PROJECT chooses, looked up when
    need be. None without the variable."""
    if not env_project() or "cli.main" not in sys.modules:
        return None
    return _env_project_teams.get((_process_team_slot(), env_project())) or default_team()


def _team_of_env_project(teams: list) -> str:
    """The one of `teams` that has the project CHAOTIC_PROJECT names, an
    id before a key before a name, as resolve_project has it; kept with
    the project. A team that will not list its projects to this key is
    passed over."""
    value = env_project()
    lowered = value.lower()
    projects = [(team, project) for team in teams for project in _projects_of(team)]
    for field in ("id", "key", "name"):
        matches = [(t, p) for t, p in projects if (p.get(field) or "").lower() == lowered]
        found = {t["id"]: t for t, _ in matches}
        if len(found) == 1:
            team_id = next(iter(found))
            set_env_project_team(team_id)
            if len(matches) == 1:
                set_env_project(matches[0][1]["id"])
            return team_id
        if found:
            raise ScopeError(
                f"{PROJECT_ENV}={value!r} is in several teams: {_team_options(list(found.values()))}. "
                f"Set {TEAM_ENV}=<key> too.", "several_teams", "team",
            )
    raise ScopeError(
        f"{PROJECT_ENV}={value!r} matches no project in the teams this key can see "
        f"({_team_options(teams)}). Set it to a project key, or unset it.", "project_env_unmatched", "team",
    )


def _projects_of(team: dict) -> list:
    try:
        return _main().client.get_projects(team["id"], as_configured=_as_configured()) or []
    except _main().APIError as exc:
        if getattr(exc, "status_code", None) not in (403, 404):
            raise
        return []


def set_env_project_team(team_id: str) -> None:
    """Record the team CHAOTIC_PROJECT chose, and use it from now on."""
    set_process_team(team_id)
    slot = _process_team_slot()
    if slot and env_project():
        _env_project_teams[(slot, env_project())] = team_id


# ── The project ─────────────────────────────────────────────────────────


def get_current_project() -> str | None:
    """The current project's id: what CHAOTIC_PROJECT names, else the saved
    one (a folder's .chaotic before your own file), else a project-scoped
    key's own once default_project has found it. None when nothing names
    one; a ScopeError when what names one can't be used.

    While CHAOTIC_TEAM names another team than the saved one, the saved
    project is not used: it was saved with that team."""
    project_id, saved = _chosen_project()
    if saved:
        _refuse_if_stale(project_id)
    return project_id


def chosen_project() -> str | None:
    """get_current_project, but a saved one is given as it is saved, with
    nothing asked: `config show` shows what is set, usable or not."""
    return _chosen_project()[0]


def _chosen_project() -> tuple[str | None, bool]:
    """The project's id, and whether it is a saved one, still to be
    checked: from one read of the config files."""
    if env_project():
        return _env_resolved("project", _env_projects, _main().get_current_team(), env_project()), False
    saved = config.load_config()
    project_id = saved.get("current_project")
    if project_id and env_team() and saved.get("current_team") != get_current_team():
        project_id = None
    if project_id:
        return project_id, True
    slot = _process_team_slot() if _process_projects else None
    return (_process_projects.get(slot) if slot else None), False


def usable_project() -> str | None:
    """The current project for showing or comparing, None when the one
    chosen can't be used: `project list` and `project use` are how you put
    that right, so they must not fail on it."""
    try:
        return _main().get_current_project()
    except (ScopeError, _main().APIError, httpx.HTTPError):
        return None


def _is_project_not_found(exc: Exception) -> bool:
    """The server's own 404 for a project, not a proxy's, or another
    route's."""
    if getattr(exc, "status_code", None) != 404:
        return False
    detail = getattr(exc, "detail", None)
    return (detail if isinstance(detail, str) else str(exc)) == "Project not found"


def _refuse_if_stale(project_id: str) -> None:
    """Refuse a saved project that is not one of the current team's, or is
    gone. A lookup that fails any other way raises as it is: whose project
    it is isn't known, so nothing may be read or written there."""
    team_id = get_current_team()
    slot = _process_team_slot()
    if not team_id or not slot or "cli.main" not in sys.modules:
        return
    row, found_at = _saved_projects.get((slot, project_id), (None, None))
    if found_at is None or not _fresh(found_at):
        try:
            row = _main().client.get_project(project_id)
        except _main().APIError as exc:
            if not _is_project_not_found(exc):
                raise
            if _may_be_scoped_agent():
                _key_project()  # Says so when it is the key's own that is gone.
            row = None
        _saved_projects[(slot, project_id)] = (row, _clock())
    if row is None:
        raise ScopeError(
            f"Your saved project, in {_saved_in_text('project')}, no longer exists or isn't one this key can "
            "see. Run 'chaotic project use <key>' to choose another.", "stale_current_project", "project",
        )
    home = row.get("team_id") if isinstance(row, dict) else None
    if isinstance(home, str) and home != team_id:
        teams = _teams_by_id()
        raise ScopeError(
            f"Your saved project, {row.get('name')} ({row.get('key')}) in {_saved_in_text('project')}, is in "
            f"team {_team_shown(teams, home)}, but the current team is {_team_shown(teams, team_id)}. "
            "Run 'chaotic project use <key>' to choose one of this team's, or "
            f"{how_to_use('team', (teams.get(home) or {}).get('key') or home)} to work in that one.",
            "stale_current_project", "project",
        )


def _teams_by_id() -> dict[str, dict]:
    """For words in a message only, so a failure is no answer."""
    try:
        return {t["id"]: t for t in _main().client.get_teams(as_configured=_as_configured())}
    except Exception:
        return {}


def _team_shown(teams: dict[str, dict], team_id: str) -> str:
    team = teams.get(team_id)
    return f"{team.get('name')} ({team.get('key')})" if team else team_id


def default_project() -> str | None:
    """The project to use when none is configured (CHT-1950): what
    CHAOTIC_PROJECT names, else a project-scoped key's own project when
    it is in the current team. None when neither applies."""
    if env_project():
        return resolve_env_project()
    project = _key_project()
    if project and project.get("team_id") == _main().get_current_team():
        set_process_project(project["id"])
        return project["id"]
    return None


def need_project(message: str) -> str:
    """The project of a command that can't do without one, or an error:
    `message`, unless something more exact is wrong."""
    project_id = current_or_keys_project()
    if not project_id:
        raise ScopeError(message, "no_project", "project")
    return project_id


def current_or_keys_project() -> str | None:
    """The current project, else a project-scoped key's own. The server is
    asked only when the key may be such a one, and a failure to answer is
    the error: "no project selected" would be a guess."""
    m = _main()
    project_id = m.get_current_project()
    if not project_id and _may_be_scoped_agent():
        project = m.key_project()
        if project and project.get("team_id") == m.get_current_team():
            set_process_project(project["id"])
            project_id = project["id"]
    return project_id


def resolve_env_project() -> str:
    """The project CHAOTIC_PROJECT names (an id, key or name), in the
    current team (CHT-1950), or with none in the default one, which it
    helps to choose (CHT-2214)."""
    value = env_project()
    if not _main().get_current_team():
        default_team()
        known = _env_choice(_env_projects, _main().get_current_team(), value)
        if known:
            return known
    try:
        project = _main().resolve_project(value)
    except click.ClickException as exc:
        raise ScopeError(f"{PROJECT_ENV}={value!r}: {exc.format_message()}",
                         "project_env_unmatched", "project") from exc
    set_env_project(project["id"])
    return project["id"]


def set_env_project(project_id: str) -> None:
    """Record what CHAOTIC_PROJECT names in the current team."""
    slot = _process_team_slot()
    if slot and env_project():
        _env_projects[(slot, _main().get_current_team(), env_project())] = (project_id, _clock())


def resolve_project(identifier: str) -> dict:
    """The current team's project that `identifier` (an id, key or name, or
    the start of an id) means. A team must be chosen already."""
    identifier = identifier.strip()
    team_id = _main().get_current_team()
    projects = _main().client.get_projects(team_id)
    try:
        if projects:
            return lookup.find_project(projects, identifier)
        missing = "No projects found in this team. Create one with 'chaotic project create'."
    except lookup.NotFound as exc:
        missing = str(exc)
    except lookup.LookupFailed as exc:
        raise ScopeError(str(exc), "ambiguous_project", "project") from exc
    if _may_be_scoped_agent() and (own := _key_project()):
        raise ScopeError(lookup.outside_the_key(own, identifier), "project_not_found", "project")
    raise ScopeError(missing + _elsewhere(identifier, team_id), "project_not_found", "project")


def resolve_project_id(identifier: str) -> str:
    """resolve_project, for callers that only need the id."""
    return _main().resolve_project(identifier)["id"]


def _elsewhere(identifier: str, team_id: str) -> str:
    """Where a project that isn't in this team is, if another of the
    caller's teams has it (CHT-2218)."""
    for team in _teams_by_id().values():
        if team["id"] == team_id:
            continue
        try:
            project = lookup.find_project(_projects_of(team), identifier)
        except (lookup.LookupFailed, _main().APIError, httpx.HTTPError):
            continue
        return (f" {project['name']} ({project['key']}) is in team {team.get('name')} ({team.get('key')}): "
                f"{how_to_use('team', team.get('key'))} first.")
    return ""


def key_project() -> dict | None:
    """The project the key is confined to when it is a project-scoped
    agent's (a session identity registered by one inherits it), else
    None; asked once per process (CHT-1690, CHT-1950). One that no longer
    exists raises; other failures raise too, and are asked again next
    time."""
    m = _main()
    slot = _team_slot(m.get_api_url(), lookup_credential() or "")
    if slot in _key_projects:
        return _key_projects[slot]
    if slot in _key_projects_gone and _fresh(_key_projects_gone[slot]):
        raise ScopedProjectGone()
    # The /auth/me `status` already made for the same identity (CHT-1954).
    me = _known_me.get(slot) or m.client.get_me(as_configured=_as_configured()) or {}
    project = None
    if me.get("is_agent") and me.get("agent_project_id"):
        try:
            project = m.client.get_project(me["agent_project_id"])
        except m.APIError as exc:
            if getattr(exc, "status_code", None) == 404:
                _key_projects_gone[slot] = _clock()
                raise ScopedProjectGone() from exc
            raise
    _key_projects[slot] = project
    return project


def _key_project() -> dict | None:
    """key_project, with a failed lookup (5xx, network) counted as "not
    project-scoped" for this call. A deleted project still says so."""
    try:
        return _main().key_project()
    except (_main().APIError, httpx.HTTPError):
        return None


def _may_be_scoped_agent() -> bool:
    """Whether the caller could be a project-scoped agent, as far as is
    known without a request: not a person's login token (agents sign in
    only with API keys), nor one this process has asked about already."""
    from . import session_identity

    m = _main()
    slot = _team_slot(m.get_api_url(), lookup_credential() or "")
    if slot in _key_projects:
        return _key_projects[slot] is not None
    me = _known_me.get(slot)
    if me is not None:
        return bool(me.get("is_agent") and me.get("agent_project_id"))
    try:
        if session_identity.proxied_ref():
            return True
    except Exception:
        return True
    return bool(config.get_api_key())


# ── What a variable names, looked up on first use ───────────────────────

# Lookups in progress on this thread: an error path that asks for the
# current team inside its own lookup gets None rather than recursing.
# Per thread, since the stdio MCP server runs calls in worker threads; a
# lookup on another thread is waited for under _env_lock instead.
_env_local = threading.local()
_env_lock = threading.RLock()


def _env_choice(memo: dict, *parts) -> str | None:
    slot = _process_team_slot()
    found, found_at = memo.get((slot, *parts), (None, 0)) if slot else (None, 0)
    return found if found and _fresh(found_at) else None


def _resolving_here() -> set:
    active = getattr(_env_local, "kinds", None)
    if active is None:
        active = _env_local.kinds = set()
    return active


def _env_resolved(kind: str, memo: dict, *parts) -> str | None:
    """The id the environment names: concurrent readers wait for the one
    lookup and get its answer. None with no credential to ask with, or
    inside this thread's own lookup. A value that matches nothing fails
    the same way on later reads without asking again."""
    found = _env_choice(memo, *parts)
    slot = _process_team_slot()
    if found or not slot or "cli.main" not in sys.modules:
        return found
    active = _resolving_here()
    if kind in active:
        return None
    failure_key = (slot, kind, *parts)
    with _env_lock:
        found = _env_choice(memo, *parts)
        if found:
            return found
        refusal, found_at = _env_failures.get(failure_key, (None, 0))
        if refusal:
            if _fresh(found_at):
                raise ScopeError(refusal.format_message(), getattr(refusal, "error_code", None) or "command_error",
                                 getattr(refusal, "kind", kind))
            del _env_failures[failure_key]
        active.add(kind)
        try:
            return resolve_env_team() if kind == "team" else resolve_env_project()
        except click.ClickException as exc:
            # No match: an answer. A server or network error is not, and
            # is asked again.
            _env_failures[failure_key] = (exc, _clock())
            raise
        finally:
            active.discard(kind)


# ── Before a command runs ───────────────────────────────────────────────


def settle() -> None:
    """Choose the team for a command that needs one, and, when a variable
    or the key may choose the project, that too: many commands read the
    project without requiring it. A saved project isn't looked up here, and
    one that can't be used is left for the commands that read it to refuse,
    so the others still run (CHT-1986, CHT-2285, CHT-2571). A team that can't be chosen is an error."""
    m = _main()
    if not m.get_current_team():
        m.default_team()
    try:
        if _project_may_need_choosing() and not m.chosen_project():
            m.default_project()
    except ScopeError as exc:
        if exc.kind != "project":
            raise


def _project_may_need_choosing() -> bool:
    """When the environment names a team or project, or no file names a
    team. Otherwise a command that needs the project looks for itself, and
    the rest make no request for it."""
    return bool(env_project() or env_team() or not config.load_config().get("current_team"))


# ── Where a choice came from, in words ──────────────────────────────────

# The `--json` value and the text shown after the name. "config" names the
# file instead.
SOURCE_TEXT = {
    ("team", "env"): "from CHAOTIC_TEAM",
    ("project", "env"): "from CHAOTIC_PROJECT",
    ("team", "only_team"): "your only team",
    ("team", "env_project"): "the team of CHAOTIC_PROJECT",
    ("project", "key_project"): "your key's project",
}


def variable(kind: str) -> tuple[str, str | None]:
    """The variable that chooses the team or project, and what it says."""
    return (TEAM_ENV, env_team()) if kind == "team" else (PROJECT_ENV, env_project())


def how_to_use(kind: str, key: str) -> str:
    """What to type to make `key` the current team or project. A variable
    overrides what `team use` and `project use` save (CHT-2215)."""
    name, value = variable(kind)
    return f"set {name}={key}" if value else f"run 'chaotic {kind} use {key}'"


def _saved_in(field: str) -> Path:
    """The config file `field` (current_team / current_project) comes
    from: a .chaotic, which overrides the global file, else the global
    file."""
    local = config.find_local_config()
    if local and field in config.load_local_config():
        return local
    return config.get_global_config_file()


def _saved_in_text(kind: str) -> str:
    try:
        file = _saved_in(f"current_{kind}")
        return config_path_text(file, file.name == config.LOCAL_CONFIG_NAME)
    except (click.ClickException, OSError):
        return "a config file"


def _resolved(path: Path) -> Path:
    try:
        return Path(path).resolve()
    except (OSError, RuntimeError):
        return Path(path).absolute()


def config_path_text(path: Path, local: bool) -> str:
    """A config file as status names it. A repository .chaotic under the
    current directory is ./...; otherwise a file under home is ~/... (the
    global file always is, even from home, so it never looks like a
    local one), else the absolute path."""
    path = _resolved(path)
    if local:
        cwd = _resolved(Path.cwd())
        if cwd != Path(cwd.anchor) and path.is_relative_to(cwd):
            return f"./{path.relative_to(cwd)}"
    try:
        home = _resolved(Path.home())
    except RuntimeError:  # no home directory
        return str(path)
    if path.is_relative_to(home):
        return f"~/{path.relative_to(home)}"
    return str(path)
