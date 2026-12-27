"""`chaotic status`: who you are, on which server, and which team and
project commands would use."""
import sys
from pathlib import Path

import httpx

from .shared import console
from .. import scope as _scope, session_identity
from ..markup import esc


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


def _display_path(path) -> str:
    """``path`` made absolute, with the home directory written as ``~``
    (CHT-1196). Absolute first, so a relative path never prints as if
    it were under home (CHAOTIC_HOME itself is expanded and made
    absolute since CHT-2154)."""
    path = Path(path).absolute()
    try:
        return str(Path("~") / path.relative_to(Path.home()))
    except (ValueError, RuntimeError):  # RuntimeError: no home directory
        return str(path)


# error_fields codes for a server that could not be reached.
UNREACHABLE_CODES = {"connect_error", "timeout", "network_error"}


def _me_is_the_keys() -> bool:
    """Whether status's own /auth/me is the request key_project makes:
    yes unless a session identity is active and key_project asks as the
    configured registrar key."""
    if not _scope._as_configured():
        return True
    try:
        return session_identity.active_ref() is None
    except Exception:
        return False


def effective_scope(server_down: Exception | None = None) -> dict:
    """The team and project a command that needs them would use, and where each
    came from (CHT-1954). It makes the lookups they make (default_team,
    then the current or default project), one step at a time:
    the first server that cannot be reached stops it, and is reported on
    the line whose lookup failed. `server_down` is status's own /auth/me
    failing to reach the server: then nothing is looked up.

    `<kind>_source` names what supplied the value: "env" (CHAOTIC_TEAM /
    CHAOTIC_PROJECT), "config" (a config file, `<kind>_config_file`),
    "only_team", "env_project" (of several teams, the one with the project
    CHAOTIC_PROJECT names) or "key_project" (the defaults). It is set even when the
    value could not be resolved (an unknown CHAOTIC_TEAM, logged out, no
    team to look a project up in), so `team_source` can be "env" while
    `team_id` is null; null only when nothing supplied one.

    Never raises; a failure is `<kind>_error` with error_fields' code."""
    m = _main()
    scope = {"key_project_id": None, "unreachable": False, "_not_checked": {}, "_not_answered": []}
    for kind in ("team", "project"):
        scope.update({f"{kind}_id": None, f"{kind}_source": None, f"{kind}_config_file": None,
                      f"{kind}_error": None, f"{kind}_error_code": None})
    env = {"team": _scope.env_team(), "project": _scope.env_project()}
    saved = m._quiet(m.load_config) or {}
    logged_in = bool(m._quiet(m.has_credential))

    def fail(kind: str, exc: Exception) -> None:
        fields = m.error_fields(exc)
        scope[f"{kind}_error"], scope[f"{kind}_error_code"] = fields["error"], fields.get("error_code")
        if isinstance(exc, httpx.HTTPError):
            scope["unreachable"] = True
        elif isinstance(exc, m.APIError):
            scope["_not_answered"].append(kind)

    def not_checked(kind: str, reason: str, code: str | None) -> None:
        scope["_not_checked"][kind] = reason
        scope[f"{kind}_error"] = f"Not checked: {reason}."
        scope[f"{kind}_error_code"] = code

    def from_config(kind: str) -> None:
        scope[f"{kind}_source"] = "config"
        scope[f"{kind}_config_file"] = str(_scope._resolved(_scope._saved_in(f"current_{kind}")))

    # What supplies each value, before any lookup. A saved project
    # belongs to the saved team: with CHAOTIC_TEAM set it counts only
    # once that names the same team (get_current_project's rule).
    # The getters read only the config files (and this process's
    # defaults) while no variable is set, so asking them costs nothing.
    configured = {
        "team": None if env["team"] else m._quiet(m.get_current_team),
        # Not checked yet: the lookup below says when it can't be used.
        "project": None if env["project"] or env["team"]
        else saved.get("current_project") or m._quiet(m.get_current_project),
    }
    for kind in ("team", "project"):
        if env[kind]:
            scope[f"{kind}_source"] = "env"
        elif configured[kind] and saved.get(f"current_{kind}") == configured[kind]:
            from_config(kind)

    def unlooked(reason: str, code: str | None) -> None:
        """Nothing more is asked: the config files' values stand, and a
        variable is shown as not checked."""
        for kind in ("team", "project"):
            if scope[f"{kind}_id"] or scope[f"{kind}_error"]:
                continue
            if configured[kind]:
                scope[f"{kind}_id"] = configured[kind]
            elif scope[f"{kind}_source"] == "env" or code in UNREACHABLE_CODES:
                not_checked(kind, reason, code)

    if not logged_in:
        unlooked("not logged in", "not_authenticated")
        return scope
    if server_down is not None:
        scope["unreachable"] = True
        unlooked("server unreachable", m.error_fields(server_down).get("error_code"))
        return scope

    try:
        team_id = m.get_current_team()
        if not team_id:
            team_id = m.default_team()
            only = _scope.known_only_team(m.get_api_url(), _scope.lookup_credential() or "")
            scope["team_source"] = "only_team" if only == team_id else "env_project"
        scope["team_id"] = team_id
    except _scope.NoTeamToDefault:
        pass  # A key with no team at all: "No team selected", as before.
    except Exception as exc:
        fail("team", exc)
    if scope["unreachable"]:
        unlooked("server unreachable", scope["team_error_code"])
        return scope
    if not scope["team_id"]:
        if env["project"]:
            not_checked("project", "no team", "no_team")
        else:
            scope["project_id"] = configured["project"]
        return scope

    if (not env["project"] and env["team"] and saved.get("current_project")
            and saved.get("current_team") == scope["team_id"]):
        from_config("project")
    try:
        project_id = m.get_current_project()
        if not project_id and not env["project"] and m.key_project():
            project_id = m.default_project()
            if project_id:
                scope["project_source"], scope["key_project_id"] = "key_project", project_id
        scope["project_id"] = project_id
    except Exception as exc:
        fail("project", exc)
    return scope


def _source_markup(kind: str, scope: dict) -> str:
    source = scope[f"{kind}_source"]
    if source == "config" and scope[f"{kind}_config_file"]:
        file = Path(scope[f"{kind}_config_file"])
        text = f"saved in {_scope.config_path_text(file, file.name == '.chaotic')}"
    else:
        text = _scope.SOURCE_TEXT.get((kind, source))
    return f" [dim]({esc(text)})[/dim]" if text else ""


def _missing_scope_markup(kind: str, scope: dict) -> str:
    """The status line for a team or project that could not be chosen."""
    label = "Team" if kind == "team" else "Project"
    error, code = scope[f"{kind}_error"], scope[f"{kind}_error_code"]
    reason = scope["_not_checked"].get(kind)
    if reason:
        if scope[f"{kind}_source"] == "env":
            name, value = _scope.variable(kind)
            return (f"  [yellow]![/yellow] {esc(label)}: {esc(name)}={esc(value)} "
                    f"[dim](not checked: {esc(reason)})[/dim]")
        return f"  [yellow]![/yellow] {esc(label)}: unknown [dim]({esc(reason)})[/dim]"
    if code in UNREACHABLE_CODES:
        # The line whose lookup failed says why, once.
        return f"  [yellow]![/yellow] {esc(label)}: unknown. {esc(error)}"
    if kind in scope["_not_answered"]:
        return f"  [yellow]![/yellow] {esc(label)}: could not be looked up. {esc(error)}"
    if error:
        # Several teams to choose from, or a CHAOTIC_TEAM / CHAOTIC_PROJECT
        # that matches nothing: the message says what to run.
        return f"  [yellow]![/yellow] {esc(error)}"
    return f"  [dim]-[/dim] No {esc(kind)} selected"


# Shortcut: 'status' to show current context


def register(cli):
    """Register the command."""

    @cli.command("status")
    @_main().handle_error
    def status():
        """Show current context (team, project, user): the team and project
        commands would use, and where each came from."""
        m = _main()
        # Who this is, asked once and shared with the scope lookups (CHT-1954).
        user = user_error = None
        # Quietly: an unreadable profile is reported by the auth line below,
        # after the header.
        if m._quiet(m.has_credential):
            try:
                user = m.client.get_me()
                slot = _scope._process_team_slot()
                if slot and isinstance(user, dict) and _me_is_the_keys():
                    _scope._known_me[slot] = user
            except Exception as e:
                user_error = e
        # The defaults commands apply (CHT-1950), not only the config files
        # (CHT-1954); not asked again of a server that did not answer.
        scope = effective_scope(user_error if isinstance(user_error, httpx.HTTPError) else None)

        def fetch(kind: str, row_id: str):
            """The team or project row: one already fetched, else asked for,
            unless the server could not be reached."""
            known = (_scope._known_row(_scope._only_teams, row_id) if kind == "team"
                     else _scope.known_project_row(row_id))
            if known or scope["unreachable"]:
                return known
            return (m.client.get_team if kind == "team" else m.client.get_project)(row_id)

        # JSON output mode (CHT-170)
        if m.is_json_output():
            local_cfg = m.find_local_config()
            result = {
                "profile": m.get_effective_profile(),
                "config_path": str(local_cfg) if local_cfg else None,
                # The global directory, absolute (CHT-1196): credentials come
                # from it even when a local config names the team/project.
                "global_config_dir": str(m.get_global_config_file().parent.absolute()),
                # Which server, and what named it (CHT-2237).
                "api_url": m.server_in_use()[0],
                "api_url_source": m.server_in_use()[1],
                # Not a credential the server refuses (CHT-2284).
                "authenticated": m.has_credential() and getattr(user_error, "status_code", None) != 401,
                "user": user,
                "team_id": scope["team_id"],
                # What supplied each (CHT-1954), see effective_scope: "env",
                # "config" (<kind>_config_file is the file), "only_team" /
                # "key_project", or null when nothing did.
                "team_source": scope["team_source"],
                "team_config_file": scope["team_config_file"],
                "team": None,
                "project_id": scope["project_id"],
                "project_source": scope["project_source"],
                "project_config_file": scope["project_config_file"],
                "project": None,
                # The same, when it is the key's own that was chosen.
                "key_project_id": scope["key_project_id"],
            }
            if user_error is not None:
                result["user_error"] = str(user_error)
                result["user_error_code"] = m.error_fields(user_error)["error_code"]
            elif not m.has_credential():
                if missing := m._quiet(m.missing_profile):
                    result["user_error"], result["user_error_code"] = str(missing), missing.error_code
                elif session_identity.could_wake():
                    result["user_error"], result["user_error_code"] = m.WAKE_TO_SIGN_IN, "not_authenticated"
            # Why the team or project could not be chosen (CHT-1954), with
            # error_fields' code.
            for kind in ("team", "project"):
                if scope[f"{kind}_error"]:
                    result[f"{kind}_error"] = scope[f"{kind}_error"]
                    result[f"{kind}_error_code"] = scope[f"{kind}_error_code"]
            if user and user.get("is_agent"):
                try:
                    result["agent"] = m.client.get_agent(user["id"])
                except Exception:
                    pass
            for kind in ("team", "project"):
                if result[f"{kind}_id"]:
                    try:
                        result[kind] = fetch(kind, result[f"{kind}_id"])
                    except Exception as e:
                        result[f"{kind}_error"] = str(e)
            m.output_json(result)
            return

        local_config = m.find_local_config()
        if local_config:
            config_type_markup = f"[dim](local: {esc(local_config)})[/dim]"
        else:
            # The real global directory: CHAOTIC_HOME moves it (CHT-1196).
            config_type_markup = f"[dim](global {esc(_display_path(m.get_global_config_file().parent))})[/dim]"

        # Show profile if not default
        current_profile = m.get_effective_profile()
        if current_profile != "default":
            config_type_markup = f"[cyan](profile: {esc(current_profile)})[/cyan] {config_type_markup}"

        # soft_wrap: a long path stays on one line, copyable (CHT-1196).
        console.print(f"[bold]Current Context[/bold] {config_type_markup}\n", soft_wrap=True)

        console.print(f"  Server: {m.server_markup()}", soft_wrap=True)

        next_step_said = False
        # Auth status (CHT-478)
        if m.has_credential():
            if user_error is None and user is not None:
                if user.get("is_agent"):
                    console.print(f"  [green]✓[/green] Acting as: [bold]{esc(user['name'])}[/bold] [dim](agent)[/dim]")
                    try:
                        agent_info = m.client.get_agent(user["id"])
                        parent_name = agent_info.get("parent_user_name", "unknown")
                        console.print(f"    [dim]↳ Parent: {esc(parent_name)}[/dim]")
                    except Exception:
                        pass
                else:
                    console.print(f"  [green]✓[/green] Logged in as: [bold]{esc(user['name'])}[/bold] ({esc(user['email'])})")
            else:
                e = user_error
                if getattr(e, "status_code", None) == 401:
                    console.print(f"  [red]✗[/red] The server refused your key or login: {esc(str(e))}")
                else:
                    console.print("  [yellow]![/yellow] Auth token set but unable to verify")
                # A wrong API URL is the likeliest cause, and `status` is where
                # a person looks first: say so (CHT-1688). An unreachable
                # server is said here, once (CHT-1954).
                if isinstance(e, m.APIError) and isinstance(e.detail, dict) and e.detail.get("error_code") == "not_the_api":
                    console.print(f"    [dim]↳ {esc(str(e))}[/dim]")
                elif isinstance(e, httpx.HTTPError):
                    console.print(f"    [dim]↳ {esc(m.error_fields(e)['error'])}[/dim]")
        else:
            missing = m._quiet(m.missing_profile)
            console.print(f"  [red]✗[/red] {esc(missing or 'Not logged in')}")
            next_step_said = bool(missing)
            if not missing and session_identity.could_wake():
                next_step_said = True
                console.print(f"    [dim]↳ {esc(m.WAKE_TO_SIGN_IN)}[/dim]", soft_wrap=True)

        # Team status
        team_id = scope["team_id"]
        team_from_markup = _source_markup("team", scope)
        if team_id:
            try:
                team = fetch("team", team_id)
                if not team:
                    raise LookupError(team_id)
                console.print(f"  [green]✓[/green] Team: [bold]{esc(team['name'])}[/bold] ({esc(team['key'])}){team_from_markup}")
            except Exception:
                console.print(f"  [yellow]![/yellow] Team ID set: {esc(team_id[:8])}...{team_from_markup}")
        else:
            console.print(_missing_scope_markup("team", scope))

        # Project status
        project_id = scope["project_id"]
        project_from_markup = _source_markup("project", scope)
        if project_id:
            try:
                project = fetch("project", project_id)
                if not project:
                    raise LookupError(project_id)
                console.print(f"  [green]✓[/green] Project: [bold]{esc(project['name'])}[/bold] "
                              f"({esc(project['key'])}){project_from_markup}")
            except Exception:
                console.print(f"  [yellow]![/yellow] Project ID set: {esc(project_id[:8])}...{project_from_markup}")
        else:
            console.print(_missing_scope_markup("project", scope))

        # CHT-1221: bare `chaotic` already points a zero-state user at quickstart
        # (main.py's no-subcommand branch) -- `status` gave the same information
        # with no next step. Match it. Not where the line above
        # already gave one: quickstart would make a new account (CHT-2519).
        if not next_step_said and not m.has_credential() and not team_id and not project_id:
            console.print()
            console.print("Run [bold cyan]chaotic quickstart[/bold cyan] to get set up.")

        if scope["unreachable"]:
            return  # Nothing more to ask of it.

        # Pending approvals (GATE and REVIEW)
        if project_id:
            try:
                pending = m.client.get_pending_approvals(project_id)
                if pending:
                    gate_count = 0
                    review_count = 0
                    for item in pending:
                        for appr in item.get("pending_approvals", []):
                            if appr.get("approval_mode") == "gate":
                                gate_count += 1
                            else:
                                review_count += 1
                    parts = []
                    if gate_count:
                        parts.append(f"{gate_count} gate approval{'s' if gate_count != 1 else ''}")
                    if review_count:
                        parts.append(f"{review_count} review{'s' if review_count != 1 else ''}")
                    count = len(pending)
                    suffix = f" ({', '.join(parts)})" if parts else ""
                    console.print(f"\n  [yellow]⚠[/yellow] [bold]{esc(count)}[/bold] issue{esc('s' if count != 1 else '')} awaiting approval{esc(suffix)}")
                    for item in pending[:5]:
                        ident = item.get("identifier", "")
                        title = item.get("title", "")
                        approvals = item.get("pending_approvals", [])
                        ritual_names = ", ".join(a.get("ritual_name", "") for a in approvals)
                        console.print(f"    [dim]•[/dim] {esc(ident)}: {esc(title)} [dim]({esc(ritual_names)})[/dim]")
                    if count > 5:
                        console.print(f"    [dim]... and {esc(count - 5)} more[/dim]")
            except Exception:
                pass  # Don't fail status if approval check fails
