#!/usr/bin/env python3
"""Chaotic CLI - Command-line interface for Chaotic issue tracker."""
import functools
import json
import os
import shutil
import subprocess
import sys
import webbrowser
from pathlib import Path

import click
import httpx
from rich.markup import escape
from rich.panel import Panel

from .config import (
    load_local_config,
    set_token, get_token, set_api_url, get_api_url, get_web_url,
    get_current_team, set_current_team,
    get_current_project, set_current_project,
    get_api_key, set_api_key, find_local_config, get_local_config_path,
    load_config, get_global_config_file, DEFAULT_PORT,
    set_profile, get_effective_profile,
    check_profile_ambiguity,
    ProfileAmbiguityError,
    ProfileAmbiguousError,
    defer_profile_ambiguity_check,
)
# Not used in this module, but command modules late-bind them through
# `sys.modules['cli.main']` (and tests patch them there), so they are part
# of this module's surface.
from .config import (  # noqa: F401 - re-exported for late-binding command modules
    load_global_config, save_global_config,
    get_profile, list_profiles, non_file_profiles, profile_loads, ProfileError,
    not_a_file_error,
)
from chaotic_mcp_tools import names

from . import __version__
from .client import client, APIError
from .system import system
from .markup import esc, link_text
# Re-exported for callers that reach these through cli.main. Not a stable
# API: CHT-1702 renamed get_status_color and format_ritual_line to their
# *_markup names here without aliases.
from .commands.shared import (  # noqa: F401
    console, status_color_markup, suggest_key,
    resolve_sprint_id, resolve_document_id, resolve_label_id,
    resolve_team_id, print_sprint_panel,
    ritual_line_markup, print_ritual_prompt,
)


def is_json_output() -> bool:
    """Check if JSON output mode is enabled."""
    ctx = click.get_current_context(silent=True)
    if ctx and ctx.obj:
        return ctx.obj.get('json', False)
    return False


def is_yes_mode() -> bool:
    """Check if --yes flag was passed (skip confirmations)."""
    ctx = click.get_current_context(silent=True)
    if ctx and ctx.obj:
        return ctx.obj.get('yes', False)
    return False


def confirm_action(prompt: str, **kwargs) -> bool:
    """Prompt for confirmation, auto-accepting if --yes flag is set (CHT-436).

    Under --json, never prompts (CHT-1222): a machine consumer can't answer
    a TTY prompt, and click.confirm would leak the prompt text onto stdout,
    breaking the one-JSON-value contract. Without --yes, --json gets a clean
    {"error": ...} + exit 2 telling the caller to pass --yes.

    Interactive prompts go to stderr (err=True) so stdout stays reserved for
    command output even outside --json mode.
    """
    if is_yes_mode():
        return True
    if is_json_output():
        output_json({
            "error": f"Confirmation required: {prompt} "
                     "Pass --yes to proceed under --json (prompts are disabled in JSON mode).",
            "error_code": "confirmation_required",
        })
        raise SystemExit(2)
    kwargs.setdefault("err", True)
    return click.confirm(prompt, **kwargs)


def sanitize_text_input(value: str, max_len: int = 255) -> str:
    """Basic sanity-check for free-text prompt input (CHT-759).

    quickstart and friends feed these straight into signup / team /
    project names, so keep out control characters (incl. NUL) and
    pathologically long strings before they reach the API. Drops any
    non-printable character (`str.isprintable()` is False for C0/C1
    controls, tabs, and newlines — all garbage in a single-line prompt),
    trims surrounding whitespace, and caps the length.
    """
    if not isinstance(value, str):
        return value
    cleaned = "".join(ch for ch in value if ch.isprintable()).strip()
    return cleaned[:max_len]


def sanitized_prompt(*args, max_len: int = 255, **kwargs) -> str:
    """click.prompt wrapper that runs the result through
    sanitize_text_input (CHT-759). Use for free-text prompts (names,
    emails); NOT for passwords (hide_input) or keys (own validation)."""
    return sanitize_text_input(click.prompt(*args, **kwargs), max_len=max_len)


def json_option(f):
    """Add --json flag to a subcommand so it works after the subcommand name.

    Merges the local --json with the parent group's --json flag so that both
    ``chaotic --json issue list`` and ``chaotic issue list --json`` work.

    Must be placed above @handle_error in the decorator stack so that
    ctx.obj['json'] is set before handle_error checks is_json_output().
    """
    @functools.wraps(f)
    def wrapper(*args, json_output=False, **kwargs):
        if json_output:
            ctx = click.get_current_context()
            ctx.ensure_object(dict)
            ctx.obj['json'] = True
        return f(*args, **kwargs)
    # CHT-1222: was hidden=True, making --json (the CLI's core machine-output
    # feature) undiscoverable via --help on every subcommand that has it.
    return click.option('--json', 'json_output', is_flag=True,
                        help='Output as JSON instead of formatted text; all other output goes to stderr.')(wrapper)


def output_json(data):
    """Output data as JSON and exit."""
    click.echo(json.dumps(data, indent=2, default=str))


def json_result(build=None):
    """The CLI's one sanctioned pattern for wiring --json onto a mutation
    or state-transition command (CHT-1222).

    After the wrapped command body runs, if --json is active, emits a
    single JSON object on stdout:

    * If the command function returned a non-None value, that value is
      emitted directly — use this when the mutation itself already
      produces the payload worth reporting (a freshly created comment,
      an updated issue from ``update_issue``'s own response, a relation).
    * Otherwise ``build(*args, **kwargs)`` is called with the exact
      positional/keyword arguments Click passed to the command, and its
      return value is emitted — typically a small lambda that re-fetches
      the affected entity by identifier.

    Usage — must sit innermost in the decorator stack, directly above
    ``def``, *below* @handle_error, so a failure raised by the command
    body OR by ``build`` still reaches handle_error's --json error
    formatting instead of escaping raw::

        @issue.command("move")
        @click.argument("identifier")
        @click.argument("status")
        @_main().json_option
        @_main().require_auth
        @_main().handle_error
        @_main().json_result(lambda identifier, status: _client().update_issue(...))
        def issue_move(identifier, status):
            ...

    Command console.print status lines don't need to be gated — the
    shared ``console`` object (commands/shared.py) already redirects all
    chatter to stderr while --json is active, so this decorator only
    needs to own the stdout JSON payload.
    """
    def decorator(f):
        @functools.wraps(f)
        def wrapper(*args, **kwargs):
            ret = f(*args, **kwargs)
            if is_json_output():
                payload = ret if ret is not None else (build(*args, **kwargs) if build else None)
                output_json(payload)
            return ret
        return wrapper
    return decorator


def has_credential() -> bool:
    """Will requests be authenticated: a key or login token is configured
    here, or a proxy supplies the registrar key for this session's own
    identity (CHT-1906)? What `require_auth` and friends check. Reads
    this module's getters, so a patched `get_token`/`get_api_key` applies."""
    if get_token() or get_api_key():
        return True
    from cli import session_identity

    return session_identity.has_proxied_identity()


def require_auth(f):
    """Decorator to require authentication."""
    def wrapper(*args, **kwargs):
        if not has_credential():
            if is_json_output():
                output_json({"error": "Not authenticated. Run 'chaotic auth login' or 'chaotic auth set-key'.",
                             "error_code": "not_authenticated"})
            console.print(
                "[red]Not authenticated.[/red] Run 'chaotic auth login' or 'chaotic auth set-key' "
                "first, or 'chaotic quickstart' to get set up."
            )
            raise SystemExit(1)
        return f(*args, **kwargs)
    wrapper.__name__ = f.__name__
    wrapper.__doc__ = f.__doc__
    return wrapper


def _as_configured() -> bool:
    """Whether scope lookups go with the configured key itself: yes,
    except when a proxy supplies the registrar key (CHT-1906), when the
    session identity, an agent in the registrar's team, answers them."""
    from cli import session_identity

    return session_identity.proxied_ref() is None


def _team_options(teams: list) -> str:
    return ", ".join(f"{t.get('name')} ({t.get('key')})" for t in teams)


def resolve_env_team() -> str:
    """The team CHAOTIC_TEAM names (an id, key or name), looked up once
    per process with the key the default team is asked with, and
    recorded so get_current_team answers it (CHT-1950)."""
    from . import config

    value = config.env_team()
    teams = client.get_teams(as_configured=_as_configured()) or []
    lowered = value.lower()
    for field in ("id", "key", "name"):
        matches = [t for t in teams if (t.get(field) or "").lower() == lowered]
        if len(matches) == 1:
            config.set_env_team(matches[0]["id"])
            return matches[0]["id"]
    seen = f" Teams this key can see: {_team_options(teams)}." if teams else ""
    raise click.ClickException(
        f"{config.TEAM_ENV}={value!r} matches no single team.{seen} Set it to a team key, or unset it."
    )


def resolve_env_project() -> str:
    """The project CHAOTIC_PROJECT names (an id, key or name), in the
    current team (CHT-1950), or with none in the default one, which it
    helps to choose (CHT-2214)."""
    from . import config

    value = config.env_project()
    if not get_current_team():
        default_team()
        known = config.known_env_project()
        if known:
            return known
    try:
        project = resolve_project(value)
    except click.ClickException as exc:
        raise click.ClickException(f"{config.PROJECT_ENV}={value!r}: {exc.format_message()}") from exc
    config.set_env_project(project["id"])
    return project["id"]


class ScopedProjectGone(click.ClickException):
    """The project this key is scoped to has been deleted (CHT-1950).
    Team-wide commands still run; one that needs a project says this
    rather than "No project selected" (CHT-1986). `--json` gives it
    `error_code: scoped_project_gone`."""

    error_code = "scoped_project_gone"

    def __init__(self):
        from . import config

        super().__init__(config.PROJECT_SCOPE_GONE)


def key_project(timeout: float | None = None) -> dict | None:
    """The project the key is confined to when it is a project-scoped
    agent's (a session identity registered by one inherits it), else
    None; asked once per process, for the CLI and the stdio MCP server
    alike (CHT-1690, CHT-1950). A project that no longer exists says so;
    other failures raise and are asked again next time. `timeout`, when
    given, bounds each request it makes."""
    from . import config

    slot = config._team_slot(get_api_url(), config.lookup_credential() or "")
    if slot in config._key_projects:
        return config._key_projects[slot]
    limit = {"timeout": timeout} if timeout is not None else {}
    # The /auth/me `status` already made for the same identity (CHT-1954).
    me = config._known_me.get(slot) or client.get_me(as_configured=_as_configured(), **limit) or {}
    project = None
    if me.get("is_agent") and me.get("agent_project_id"):
        try:
            project = client.get_project(me["agent_project_id"], **limit)
        except APIError as exc:
            if getattr(exc, "status_code", None) == 404:
                raise ScopedProjectGone() from exc
            raise
    config._key_projects[slot] = project
    return project


def _key_project(timeout: float | None = None) -> dict | None:
    """key_project, with a failed lookup (5xx, network) counted as "not
    project-scoped" for this call. A deleted project still says so."""
    try:
        return key_project(timeout)
    except (APIError, httpx.HTTPError):
        return None


class NoTeamToDefault(click.ClickException):
    """The key sees no team at all, so there is none to default to.
    `status` shows it as a plain "No team selected" (CHT-1954)."""

    def __init__(self):
        super().__init__(
            "No team selected. Run 'chaotic team list' to see available teams, "
            "or 'chaotic quickstart' if you don't have one yet."
        )


def default_team() -> str:
    """The team to use when none is configured (CHT-1950): what
    CHAOTIC_TEAM names, else the key's only team (as `chaotic mcp` does,
    CHT-1687), else, of several, the one with the project CHAOTIC_PROJECT
    names (CHT-2214). Kept for this process only, never written to a
    config file. No team, or no way to choose, is an error that says what
    to run."""
    from . import config

    if config.env_team():
        return resolve_env_team()
    teams = config.accessible_teams(
        get_api_url(), config.lookup_credential() or "",
        functools.partial(client.get_teams, as_configured=_as_configured()),
    ) or []
    if len(teams) == 1:
        config.set_process_team(teams[0]["id"])
        return teams[0]["id"]
    if not teams:
        # The server lists an agent's own team, a project-scoped one's
        # included, so none means no team to default to, as for `chaotic
        # mcp`.
        raise NoTeamToDefault()
    if config.env_project():
        return _team_of_env_project(teams)
    raise click.ClickException(
        f"No team selected, and this key has access to several teams ({_team_options(teams)}). "
        f"Run 'chaotic team use <key>', or set {config.TEAM_ENV}=<key>."
    )


def _team_of_env_project(teams: list) -> str:
    """The one of `teams` that has the project CHAOTIC_PROJECT names, an
    id before a key before a name, as resolve_project has it; kept for
    this process with the project. A team that will not list its projects
    to this key is passed over."""
    from . import config

    value = config.env_project()
    lowered = value.lower()
    projects = []
    for team in teams:
        try:
            rows = client.get_projects(team["id"], limit=1000, as_configured=_as_configured()) or []
        except APIError as exc:
            if getattr(exc, "status_code", None) not in (403, 404):
                raise
            continue
        projects += [(team, project) for project in rows]
    for field in ("id", "key", "name"):
        matches = [(t, p) for t, p in projects if (p.get(field) or "").lower() == lowered]
        found = {t["id"]: t for t, _ in matches}
        if len(found) == 1:
            team_id = next(iter(found))
            config.set_env_project_team(team_id)
            if len(matches) == 1:
                config.set_env_project(matches[0][1]["id"])
            return team_id
        if found:
            raise click.ClickException(
                f"{config.PROJECT_ENV}={value!r} is in several teams: {_team_options(list(found.values()))}. "
                f"Set {config.TEAM_ENV}=<key> too."
            )
    raise click.ClickException(
        f"{config.PROJECT_ENV}={value!r} matches no project in the teams this key can see "
        f"({_team_options(teams)}). Set it to a project key, or unset it."
    )


def default_project() -> str | None:
    """The project to use when none is configured (CHT-1950): what
    CHAOTIC_PROJECT names, else a project-scoped key's own project when
    it is in the current team. None when neither applies."""
    from . import config

    if config.env_project():
        return resolve_env_project()
    project = _key_project()
    if project and project.get("team_id") == get_current_team():
        config.set_process_project(project["id"])
        return project["id"]
    return None


def warn_env_override(kind: str) -> None:
    """After `team use` / `project use` (and create, which switch too):
    say so when CHAOTIC_TEAM / CHAOTIC_PROJECT is set, since it overrides
    the config file just written (CHT-1953)."""
    from . import config

    name, value = ((config.TEAM_ENV, config.env_team()) if kind == "team"
                   else (config.PROJECT_ENV, config.env_project()))
    if value:
        console.print(
            f"[yellow]Warning: {esc(name)}={esc(value)} is set and overrides this, so it takes effect "
            f"only once {esc(name)} is unset.[/yellow]"
        )


def shown_url(url: str) -> str:
    """`url` without any user:password@ in it. Everything up to the last
    @ goes: a password may hold a / or an @ of its own."""
    scheme, sep, rest = url.rpartition("://") if url.count("://") == 1 else ("", "", url)
    return f"{scheme}{sep}{rest.rpartition('@')[2]}"


def warn_setting_overridden(variable: str, setting: str, saved: str, *, secret: bool = False) -> None:
    """After saving `setting` in the global config: say so when the
    environment `variable`, or a repository .chaotic, overrides it with
    something else, or every later command goes on using that after
    "saved" (CHT-2237)."""
    value = os.environ.get(variable)
    if value:
        name, remedy = variable, f"once {variable} is unset"
    else:
        value = (_quiet(load_local_config) or {}).get(setting)
        name, remedy = f"{setting} in {find_local_config()}", "outside that directory"
    if value and value != saved:
        shown = name if secret else f"{name} ({shown_url(value)})"
        console.print(
            f"[yellow]Warning: {esc(shown)} is set and overrides this, so it takes effect only {esc(remedy)}.[/yellow]",
            soft_wrap=True,
        )


def server_in_use() -> tuple[str, str]:
    """(API URL, where it came from: "env", "local", "config" or
    "default"), without credentials in the URL."""
    if os.environ.get("CHAOTIC_API_URL"):
        source = "env"
    elif (_quiet(load_local_config) or {}).get("api_url"):
        source = "local"
    else:
        source = "config" if (_quiet(load_config) or {}).get("api_url") else "default"
    return shown_url(get_api_url()), source


def server_markup() -> str:
    url, source = server_in_use()
    text = {
        "env": "from CHAOTIC_API_URL", "local": f"from {find_local_config()}",
        "config": "saved", "default": "the default",
    }[source]
    return f"{esc(url)} [dim]({esc(text)})[/dim]"


def _register_env_resolvers() -> None:
    """Let config's getters resolve CHAOTIC_TEAM / CHAOTIC_PROJECT on
    first use (CHT-1950), through this module's names so a patched
    client applies."""
    from . import config

    config.set_env_resolvers(lambda: resolve_env_team(), lambda: resolve_env_project(), lambda: default_team())


_register_env_resolvers()


def _defaulting(fn):
    """Run a default-scope lookup with handle_error's reporting: it runs
    in require_team/require_project, outside the command's own."""
    return handle_error(fn)()


def wants_default_project() -> bool:
    """Whether require_team looks up the default project: when the
    environment names a team or project, or no config file names a team.
    Shared with `chaotic status` (CHT-1954), so the two cannot drift."""
    from . import config

    return bool(config.env_project() or config.env_team() or not load_config().get("current_team"))


def _default_scope() -> None:
    """require_team's lookups. The getters resolve CHAOTIC_TEAM /
    CHAOTIC_PROJECT themselves; this adds the key's defaults. The
    project is looked up when the environment names a team or project,
    or no config file names a team, since many commands read the project
    without requiring it. `chaotic status` (effective_scope) makes the
    same lookups one step at a time, so it can stop at the first server
    that does not answer (CHT-1954)."""

    if not get_current_team():
        default_team()
    if not get_current_project() and wants_default_project():
        try:
            default_project()
        except ScopedProjectGone:
            # Commands that need a project say so (require_project,
            # no_project_error); team-only ones still run. Nothing else
            # is swallowed (CHT-1986).
            pass


# How long no_project_error waits on the server to refine its message: a
# local "no project" error should not wait out READ_TIMEOUT (CHT-1986).
SCOPE_PROBE_TIMEOUT = 2.0


def _may_be_scoped_agent() -> bool:
    """Whether the caller could be a project-scoped agent, as far as is
    known without a request: not when this process already knows the
    key's scope (key_project's memo, status's /auth/me), nor for a
    person's login token (agents sign in only with API keys)."""
    from . import config
    from . import session_identity

    slot = config._team_slot(get_api_url(), config.lookup_credential() or "")
    if slot in config._key_projects:
        return False  # Asked already: it exists, or the key is not scoped.
    me = config._known_me.get(slot)
    if me is not None:
        return bool(me.get("is_agent") and me.get("agent_project_id"))
    try:
        if session_identity.proxied_ref():
            return True
    except Exception:
        return True
    return bool(config.get_api_key())


def no_project_error(message: str) -> click.ClickException:
    """The error for a command that found no project: `message`, unless
    the key is scoped to a project that has been deleted, which is the
    real cause whatever the config files name (CHT-1986), as `chaotic
    mcp` says. Not with CHAOTIC_PROJECT set, which says its own. Asks the
    server only when the caller may be a project-scoped agent, within
    SCOPE_PROBE_TIMEOUT; a failed lookup gives `message`."""
    from . import config

    if not config.env_project() and _may_be_scoped_agent():
        try:
            _key_project(SCOPE_PROBE_TIMEOUT)
        except ScopedProjectGone as exc:
            return exc
    return click.ClickException(message)


def require_team(f):
    """Decorator to require current team. With none configured, the
    default team is looked up first, and on a setup with no team in its
    config files, or with CHAOTIC_PROJECT set, the default project too,
    since many commands read the project without requiring it (CHT-1950)."""
    @require_auth
    def wrapper(*args, **kwargs):
        _defaulting(_default_scope)
        if not get_current_team():
            if is_json_output():
                # One JSON object on stdout, like every other --json failure (CHT-1181).
                output_json({"error": "No team selected. Run 'chaotic team list' to see available teams.",
                             "error_code": "no_team"})
            console.print(
                "[red]No team selected.[/red] Run 'chaotic team list' to see available teams, "
                "or 'chaotic quickstart' if you don't have one yet."
            )
            raise SystemExit(1)
        return f(*args, **kwargs)
    wrapper.__name__ = f.__name__
    wrapper.__doc__ = f.__doc__
    return wrapper


def require_project(f):
    """Decorator to require current project."""
    @require_team
    def wrapper(*args, **kwargs):
        _defaulting(lambda: get_current_project() or default_project())
        if not get_current_project():
            if is_json_output():
                output_json({"error": "No project selected. Run 'chaotic project list' to see available projects.",
                             "error_code": "no_project"})
            console.print(
                "[red]No project selected.[/red] Run 'chaotic project list' to see available "
                "projects, or 'chaotic quickstart' if you don't have one yet."
            )
            raise SystemExit(1)
        return f(*args, **kwargs)
    wrapper.__name__ = f.__name__
    wrapper.__doc__ = f.__doc__
    return wrapper


def error_fields(e: Exception) -> dict:
    """The `--json` error object for a failure: `{"error": message}`,
    plus `error_code` (CHT-1957). The server's code when it gave one;
    `write_outcome_unknown` for a write that may have landed;
    `connect_error`/`timeout`/`network_error` for the transport;
    `usage_error`/`command_error` for a ClickException. Also what a
    batch command puts in each failed item's result."""
    if isinstance(e, APIError):
        detail = getattr(e, "detail", None)
        code = detail.get("error_code") if isinstance(detail, dict) else None
        code = code or getattr(e, "error_code", None)
        return {"error": str(e), **({"error_code": code} if code else {})}
    if isinstance(e, click.UsageError):
        return {"error": e.format_message(), "error_code": "usage_error"}
    if isinstance(e, click.ClickException):
        # A subclass with its own stable code says so (ScopedProjectGone).
        return {"error": e.format_message(), "error_code": getattr(e, "error_code", None) or "command_error"}
    if isinstance(e, httpx.ConnectError):
        return {
            "error": f"Could not connect to server at {get_api_url()}"
                     + (f" ({e})" if str(e) else "") + ". Is the server running?",
            "error_code": "connect_error",
        }
    if isinstance(e, httpx.TimeoutException):
        # A write that may have landed is a WriteOutcomeUnknown (an
        # APIError, above); this is a read, or a write never sent.
        return {
            "error": "Request timed out. The server may be overloaded or unreachable.",
            "error_code": "timeout",
        }
    if isinstance(e, httpx.HTTPError):
        return {"error": f"Network error: {e}", "error_code": "network_error"}
    return {"error": f"Unexpected error: {type(e).__name__}: {e}", "error_code": "internal_error"}


def handle_error(f):
    """Decorator to handle API errors, httpx errors, and ClickExceptions.

    Under --json every failure it catches is one JSON object on stdout,
    `error_fields(e)`."""
    def wrapper(*args, **kwargs):
        try:
            return f(*args, **kwargs)
        except APIError as e:
            if is_json_output():
                output_json(error_fields(e))
            else:
                # Server text (issue titles, rejection reasons) is not
                # markup: escape it so a `[/]` cannot crash the print or
                # a `[x]` vanish (CHT-1606).
                console.print(f"[red]Error: {escape(str(e))}[/red]", soft_wrap=True)
            raise SystemExit(1)
        except click.ClickException as e:
            if is_json_output():
                output_json(error_fields(e))
                # Preserve whatever exit code the non-JSON path would have
                # produced (UsageError/BadParameter use 2, everything else
                # ClickException's default of 1) instead of collapsing
                # every ClickException to 1 under --json (CHT-1222).
                raise SystemExit(getattr(e, "exit_code", 1)) from e
            raise
        except httpx.HTTPError as e:
            if is_json_output():
                output_json(error_fields(e))
            else:
                console.print(f"[red]{esc(error_fields(e)['error'])}[/red]", soft_wrap=True)
            raise SystemExit(1)
        except click.exceptions.Abort:
            # SIGINT / EOF on a prompt: what ProfileGroup.main answers too.
            if not is_json_output():
                raise
            output_json({"error": "Aborted.", "error_code": "aborted"})
            click.echo("Aborted!", err=True)
            raise SystemExit(1)
        except click.exceptions.Exit:
            raise  # ctx.exit(): not a failure
        except Exception as e:
            # Anything else still answers --json with JSON, never a
            # traceback alone (CHT-1957); without --json it is a bug to see.
            if not is_json_output():
                raise
            import traceback
            traceback.print_exc(file=sys.stderr)  # stdout stays one JSON value
            output_json(error_fields(e))
            raise SystemExit(1) from e
    wrapper.__name__ = f.__name__
    wrapper.__doc__ = f.__doc__
    return wrapper


def resolve_project(identifier: str) -> dict:
    """Resolve a project identifier (ID, key, or name) to a project dict.

    Must be called when a team is already set (e.g., after @require_team).

    Args:
        identifier: A project UUID, key (e.g., 'CHT'), or name

    Returns:
        The full project dict from the API

    Raises:
        click.ClickException if project not found
    """
    identifier = identifier.strip()
    team_id = get_current_team()
    projects = client.get_projects(team_id)

    if not projects:
        raise click.ClickException(
            "No projects found in this team. Create one with 'chaotic project create'"
        )

    # Try exact match on ID first
    for p in projects:
        if p["id"] == identifier:
            return p

    # Try match on key (case-insensitive)
    identifier_upper = identifier.upper()
    for p in projects:
        if p["key"].upper() == identifier_upper:
            return p

    # Try match on name (case-insensitive)
    identifier_lower = identifier.lower()
    name_matches = [p for p in projects if p["name"].lower() == identifier_lower]
    if len(name_matches) == 1:
        return name_matches[0]
    if len(name_matches) > 1:
        matches = "\n".join(
            f"  {p.get('key', '?')}: {p.get('name', 'Unnamed')} ({p['id'][:8]}…)"
            for p in name_matches
        )
        raise click.ClickException(
            f"Ambiguous project name '{identifier}'. Matches:\n{matches}\n"
            f"Use the project key or ID for precision."
        )

    # Try UUID prefix match
    prefix_matches = [p for p in projects if p["id"].startswith(identifier)]
    if len(prefix_matches) == 1:
        return prefix_matches[0]
    if len(prefix_matches) > 1:
        matches = "\n".join(
            f"  {p['id']} ({p.get('key', '?')}: {p.get('name', 'Unnamed')})"
            for p in prefix_matches
        )
        raise click.ClickException(
            f"Ambiguous project ID prefix '{identifier}'. Matches:\n{matches}"
        )

    raise click.ClickException(f"Project not found: '{identifier}'")


def resolve_project_id(identifier: str) -> str:
    """Resolve a project identifier to just the project ID.

    Convenience wrapper around resolve_project() for callers
    that only need the ID.
    """
    return resolve_project(identifier)["id"]


def resolve_assignee_id(assignee_value: str, team_id: str | None = None) -> str:
    """Resolve an assignee string to a user/agent ID, among the members
    and agents of ``team_id`` (the current team when not given)."""
    return resolve_teammate(assignee_value, team_id).id


def resolve_teammate(assignee_value: str, team_id: str | None = None) -> names.Teammate:
    """``resolve_assignee_id``, with who it is, to name them in a prompt."""
    if not assignee_value:
        raise click.ClickException("Assignee is required.")

    if assignee_value.lower() == "me":
        user = client.get_me()
        return names.Teammate(id=user["id"], name=user.get("name") or "", email=user.get("email"))

    team_id = team_id or get_current_team()
    if not team_id:
        raise click.ClickException(
            "No team selected. Run 'chaotic team use <team_id>' first."
        )

    everyone = [
        names.Teammate(
            id=member.get("user_id") or member.get("id"),
            name=member.get("user_name") or member.get("name") or "",
            email=member.get("user_email") or member.get("email"),
            handle=member.get("mention_handle"),
            active=member.get("is_active", True),
        )
        for member in client.get_team_members(team_id)
    ] + [agent_teammate(agent) for agent in client.get_team_agents(team_id)]
    # The rule every surface shares: whoever is here now (CHT-2408).
    matches = names.find(everyone, assignee_value)
    if not matches:
        raise click.ClickException(
            f"Assignee not found: '{assignee_value}'. Use a user/agent ID, name, @handle, email, or 'me'."
        )
    if len(matches) > 1:
        # In the message, not printed: `chaotic mcp` calls this too, and its
        # stdout is the protocol channel (CHT-1951).
        raise click.ClickException(names.ambiguous_message(assignee_value, matches, everyone))
    return matches[0]


def agent_teammate(agent: dict) -> names.Teammate:
    """An agent off ``GET /teams/{id}/agents``, as a name is looked up."""
    return names.Teammate(
        id=agent["id"], name=agent.get("name") or "", handle=agent.get("mention_handle"),
        is_agent=True, owner=agent.get("parent_user_name"),
        active=agent.get("is_active", True), idle=bool(agent.get("idle")),
        asleep=bool(agent.get("asleep")), last_used=agent.get("last_used_at"),
    )


class ProfileGroup(click.Group):
    """Custom Group that extracts --profile from anywhere in the arg list.

    Click normally only parses parent-group options that appear before the
    subcommand name.  This override lets users write either:
        chaotic --profile opus sprint show
        chaotic sprint show --profile opus

    Only the long-form ``--profile`` is pre-extracted.  The short ``-p`` alias
    is NOT handled here because it collides with subcommand flags (e.g.,
    ``agent create -p``).  ``-p`` still works in the normal Click position
    (before the subcommand name).

    Also owns the --json contract for parse-time failures (CHT-1222): see
    ``main()`` below.
    """

    _profile_from_args = None  # set by parse_args, read by cli()
    _help_requested = False  # set by parse_args, read by cli()

    def parse_args(self, ctx, args):
        # Per run: a previous in-process run's --profile must not outlive
        # it and shadow this run's CHAOTIC_PROFILE (PR #715 review 6).
        ProfileGroup._profile_from_args = None
        # Pre-extract --profile (long form only) so it works after subcommand
        # names (CHT-771).  We skip -p to avoid stealing flags from subcommands.
        new_args = []
        profile_val = None
        i = 0
        while i < len(args):
            if args[i] == '--profile' and i + 1 < len(args):
                profile_val = args[i + 1]
                i += 2
            elif args[i].startswith('--profile='):
                profile_val = args[i].split('=', 1)[1]
                i += 1
            else:
                new_args.append(args[i])
                i += 1
        # A --help anywhere before `--` asks only for help text, which needs
        # no identity: the ambiguity check waits until a config is read
        # (CHT-2185).
        head = new_args[:new_args.index('--')] if '--' in new_args else new_args
        ProfileGroup._help_requested = '--help' in head
        if profile_val:
            set_profile(profile_val)
            # Stash so cli() knows not to override with envvar fallback
            ProfileGroup._profile_from_args = profile_val
        return super().parse_args(ctx, new_args)

    def main(self, args=None, *main_args, standalone_mode=True, **extra):
        """Guarantee ``{"error": ...}`` on stdout for parse-time failures
        under --json (CHT-1222).

        Click's own parameter validation — ``type=click.Choice(...)``,
        missing required arguments, unknown flags — happens in
        ``Command.parse_args()``/``make_context()``, entirely before any
        command callback (and therefore before every decorator in the
        json_option/handle_error stack) runs. Handling it per-command is
        impossible; this is the one chokepoint that sees those errors.

        Because parsing failed, ctx params are unusable — --json is
        detected by scanning the raw argv. Non-JSON invocations take the
        stock Click standalone path unchanged.
        """
        if not standalone_mode:
            # Caller explicitly asked for exceptions to propagate; don't
            # interpose.
            return super().main(args, *main_args, standalone_mode=False, **extra)

        raw_args = list(args) if args is not None else sys.argv[1:]
        if '--json' not in raw_args:
            return super().main(raw_args, *main_args, standalone_mode=True, **extra)

        try:
            rv = super().main(raw_args, *main_args, standalone_mode=False, **extra)
        except click.ClickException as e:
            # Parse-time UsageError/BadParameter (or a body-level
            # ClickException re-raised by handle_error's non-JSON branch —
            # unreachable here since --json is set, but harmless).
            output_json(error_fields(e))
            e.show()  # usage + error text; writes to stderr
            sys.exit(e.exit_code)
        except click.exceptions.Abort:
            # SIGINT / EOF on a prompt. Keep the one-JSON-value contract.
            output_json({"error": "Aborted.", "error_code": "aborted"})
            click.echo("Aborted!", err=True)
            sys.exit(1)
        else:
            # Normal completion. With standalone_mode=False, click returns
            # either the callback's return value (a dict/None for our
            # commands — not an exit code) or, when ctx.exit(code) was
            # raised (--help/--version), that code as an int. Command
            # bodies signal failure via SystemExit, which propagates past
            # this handler untouched.
            sys.exit(rv if isinstance(rv, int) and not isinstance(rv, bool) else 0)




# Main CLI group
@click.group(cls=ProfileGroup, invoke_without_command=True)
@click.version_option(version=__version__)  # one source of truth (CHT-1968)
@click.option(
    '--profile', '-p',
    envvar='CHAOTIC_PROFILE',
    help='Config profile name (e.g., "claude" loads ~/.chaotic/claude.json; '
         '"default" is ~/.chaotic/config.json).'
)
@click.option(
    '--json', 'json_output',
    is_flag=True,
    help='Output as JSON instead of formatted text.'
)
@click.option(
    '--yes', '-y',
    is_flag=True,
    help='Skip confirmation prompts (for scripts/automation).'
)
@click.pass_context
def cli(ctx, profile, json_output, yes):
    """Chaotic - Issue tracking CLI for modern teams."""
    # Store flags in context for subcommands
    ctx.ensure_object(dict)
    ctx.obj['json'] = json_output
    ctx.obj['yes'] = yes

    # Set profile before any config loading happens.
    # ProfileGroup may have already set it from a post-subcommand --profile;
    # in that case the CLI flag should take precedence over envvar fallback.
    if ProfileGroup._profile_from_args:
        # Already handled by ProfileGroup.parse_args — don't let the envvar
        # fallback (which Click puts in `profile`) override the explicit flag.
        pass
    elif profile:
        set_profile(profile)

    # Check for profile ambiguity (fail closed when multiple profiles exist)
    # Skip check for profile management and upgrade commands
    # `system` acts on this machine's server, not as anyone: like --help, it
    # is asked to choose only if it reads a profile after all (CHT-1461: a
    # nightly upgrade has no one to pass --profile).
    deferred = (ProfileGroup._help_requested or ctx.invoked_subcommand == "system") and not get_profile()
    defer_profile_ambiguity_check(deferred)
    # The deferral lasts for this run only (PR #715 review 3).
    ctx.call_on_close(lambda: defer_profile_ambiguity_check(False))
    if not deferred and ctx.invoked_subcommand not in ("profile", "upgrade"):
        try:
            check_profile_ambiguity()
        except ProfileAmbiguityError as e:
            # A ClickException, so main() reports it the same with --json
            # before or after the subcommand: one JSON object on stdout,
            # the explanation on stderr (CHT-2153). This runs before the
            # subcommand parses its own --json, so ctx cannot tell.
            raise ProfileAmbiguousError(str(e)) from e

    if ctx.invoked_subcommand is None:
        # No subcommand - check auth status and show appropriate message
        if not has_credential():
            console.print("\n[bold]Welcome to Chaotic![/bold]\n")
            console.print("To get started, run:\n")
            console.print("  [bold cyan]chaotic quickstart[/bold cyan]")
            console.print("  [dim]Interactive setup wizard (recommended)[/dim]\n")
            console.print("Or for browser-based setup:\n")
            console.print("  [bold cyan]chaotic init[/bold cyan]")
            console.print("  [dim]Opens browser to authenticate and configure[/dim]\n")
        else:
            # Authenticated - show status
            ctx.invoke(status)


def print_link(url: str) -> None:
    """`url` on a line of its own, as a terminal hyperlink (markup.link_text)."""
    console.print(link_text(url), soft_wrap=True)


# Init command - browser-based setup
@cli.command("init")
@click.option("--url", default=None, help=f"Chaotic server URL (default: http://localhost:{DEFAULT_PORT})")
@handle_error
def init(url):
    """Initialize Chaotic in this project via browser auth.

    Opens your browser to log in and authorize the CLI.
    Creates an API key and configures this directory.
    """
    import http.server
    import socketserver
    import threading
    import urllib.parse
    import secrets

    # Resolve the server URL
    if url:
        url = url.rstrip("/")
        if not url.endswith("/api"):
            url = f"{url}/api"
        set_api_url(url)
    else:
        existing_api_url = get_api_url()
        # get_api_url() always returns a value (falls back to default),
        # so check if there's an actual configured value in any config layer
        configured = load_config().get("api_url")
        if not configured:
            url = f"http://localhost:{DEFAULT_PORT}"
            set_api_url(f"{url}/api")
        else:
            # Derive base URL from existing API URL for browser auth
            url = existing_api_url
            if url.endswith("/api"):
                url = url[:-4]
            elif url.endswith("/api/"):
                url = url[:-5]

    # Generate a state token for security
    state = secrets.token_urlsafe(16)

    # Find an available port
    with socketserver.TCPServer(("", 0), None) as s:
        port = s.server_address[1]

    callback_url = f"http://localhost:{port}/callback"
    received_data = {"key": None, "team": None, "project": None, "error": None}
    server_ready = threading.Event()

    class CallbackHandler(http.server.BaseHTTPRequestHandler):
        def log_message(self, format, *args):
            pass  # Suppress logging

        def do_GET(self):
            parsed = urllib.parse.urlparse(self.path)
            if parsed.path == "/callback":
                params = urllib.parse.parse_qs(parsed.query)

                # Check state
                if params.get("state", [None])[0] != state:
                    self.send_response(400)
                    self.end_headers()
                    self.wfile.write(b"Invalid state")
                    received_data["error"] = "Invalid state token"
                    return

                # Extract data
                if "error" in params:
                    received_data["error"] = params["error"][0]
                else:
                    received_data["key"] = params.get("key", [None])[0]
                    received_data["team"] = params.get("team", [None])[0]
                    received_data["project"] = params.get("project", [None])[0]

                # Send success response
                self.send_response(200)
                self.send_header("Content-type", "text/html")
                self.end_headers()
                self.wfile.write(b"""
                    <html><body style="font-family: system-ui; text-align: center; padding: 50px;">
                    <h1>CLI Authorized!</h1>
                    <p>You can close this tab and return to your terminal.</p>
                    </body></html>
                """)

    # Start server in background
    server = socketserver.TCPServer(("", port), CallbackHandler)

    def serve():
        server_ready.set()
        server.handle_request()  # Handle one request then stop

    thread = threading.Thread(target=serve, daemon=True)
    thread.start()
    server_ready.wait()

    # Build auth URL
    auth_url = f"{url}/cli-auth?callback={urllib.parse.quote(callback_url)}&state={state}"

    console.print(f"\n[bold]Opening browser to authorize Chaotic CLI...[/bold]\n")
    console.print(f"[dim]If browser doesn't open, visit:[/dim]")
    print_link(auth_url)
    console.print()

    webbrowser.open(auth_url)

    console.print("[dim]Waiting for authorization...[/dim]")

    # Wait for callback (with timeout)
    thread.join(timeout=300)  # 5 minute timeout
    server.server_close()

    if received_data["error"]:
        console.print(f"\n[red]Authorization failed: {esc(received_data['error'])}[/red]")
        raise SystemExit(1)

    if not received_data["key"]:
        console.print("\n[red]Authorization timed out or was cancelled.[/red]")
        raise SystemExit(1)

    # Save the config
    set_api_key(received_data["key"])
    console.print(f"\n[green]✓ API key saved[/green]")

    if received_data["team"]:
        set_current_team(received_data["team"])
        console.print(f"[green]✓ Team configured[/green]")

    if received_data["project"]:
        set_current_project(received_data["project"])
        console.print(f"[green]✓ Project configured[/green]")

    # Show where config was saved
    config_path = get_local_config_path()
    console.print(f"[green]✓ Config saved to {esc(config_path)}[/green]")

    console.print(f"\n[bold green]Chaotic initialized![/bold green]")
    console.print("Run [bold]chaotic status[/bold] to verify your setup.")


@cli.command("quickstart")
@click.option("--url", default=None, help=f"Chaotic server URL (default: http://localhost:{DEFAULT_PORT})")
@handle_error
def quickstart(url):
    """Interactive setup wizard for new users."""
    if not sys.stdin.isatty():
        console.print("[yellow]quickstart requires an interactive terminal.[/yellow]")
        console.print("Use [bold]chaotic init[/bold] for browser-based setup instead.")
        raise SystemExit(1)

    console.print()
    console.print(Panel(
        "[bold]Welcome to Chaotic![/bold]\n\n"
        "Chaotic is a lightweight issue tracker\n"
        "built for teams that use the CLI.\n\n"
        "Let's get you set up.",
        title="Chaotic",
        border_style="blue",
    ))
    console.print()

    # Resolve server URL
    api_url = url or get_api_url() or f"http://localhost:{DEFAULT_PORT}"
    if not api_url.endswith("/api"):
        api_url = api_url.rstrip("/") + "/api"
    set_api_url(api_url)

    try:
        _run_quickstart_wizard()
    except (KeyboardInterrupt, click.Abort):
        console.print("\n[yellow]Setup cancelled.[/yellow]")
        console.print("Run [bold]chaotic quickstart[/bold] to resume, or [bold]chaotic init[/bold] for browser setup.")
        raise SystemExit(130)


def _run_quickstart_wizard():
    """Interactive wizard steps. Separated for KeyboardInterrupt handling."""
    step = 1
    total_steps = 4

    # Step 1: Account
    if get_token() or get_api_key():
        try:
            me = client.get_me()
            console.print(f"  [green]✓[/green] Already signed in as [bold]{esc(me['name'])}[/bold] ({esc(me['email'])})")
            console.print()
        except Exception:
            # Token is stale, proceed to auth
            pass
    if not get_token() and not get_api_key():
        console.print(f"  [bold blue]Step {esc(step)}/{esc(total_steps)}: Create Account[/bold blue]")
        console.print()

        has_account = click.confirm("  Already have an account?", default=False)
        console.print()

        if has_account:
            email = sanitized_prompt("  Email")
            password = click.prompt("  Password", hide_input=True)
            result = client.login(email, password)
            set_token(result["access_token"])
            me = client.get_me()
            console.print(f"  [green]✓ Signed in as {esc(me['name'])}[/green]")
        else:
            name = sanitized_prompt("  Your name")
            email = sanitized_prompt("  Email")
            password = click.prompt("  Password", hide_input=True, confirmation_prompt=True)
            try:
                try:
                    client.signup(name, email, password)
                except APIError as e:
                    detail = getattr(e, "detail", None)
                    if not (isinstance(detail, dict) and detail.get("error_code") == "email_registered_mailed"):
                        raise
                    # CHT-1793: the address was emailed. A code in it
                    # takes the address; ask for it here, with the
                    # password already typed.
                    from .commands.auth import signup_with_prompted_code
                    console.print(f"  [yellow]{esc(detail.get('message') or str(e))}[/yellow]")
                    if not signup_with_prompted_code(
                        lambda code: client.signup(name, email, password, code), APIError,
                        lambda text: console.print(f"  [yellow]{esc(text)}[/yellow]"),
                        prompt_text="  Code from the email",
                    ):
                        raise SystemExit(1)
                result = client.login(email, password)
                set_token(result["access_token"])
                console.print(f"  [green]✓ Account created and signed in![/green]")
            except APIError as e:
                if "already" in str(e).lower():
                    console.print(f"  [yellow]That email is already registered.[/yellow]")
                    console.print("  [dim]Run quickstart again and choose 'Already have an account'.[/dim]")
                    raise SystemExit(1)
                else:
                    raise
        console.print()
        step += 1

    # Step 2: Team
    team_id = None
    team_name = None
    team_key = None

    try:
        teams = client.get_teams()
    except Exception:
        teams = []

    if teams:
        team = teams[0]
        team_id = team["id"]
        team_name = team["name"]
        team_key = team["key"]
        set_current_team(team_id, local=True)
        console.print(f"  [green]✓[/green] Using team [bold]{esc(team_name)}[/bold] ({esc(team_key)})")
        console.print()
    else:
        console.print(f"  [bold blue]Step {esc(step)}/{esc(total_steps)}: Create Your Team[/bold blue]")
        console.print()
        console.print("  [dim]Teams organize your people and projects.[/dim]")
        console.print()

        for _attempt in range(5):
            team_name = sanitized_prompt("  Team name", default="My Team")
            default_key = suggest_key(team_name)
            team_key = click.prompt("  Team key (2-10 chars, used in issue IDs)", default=default_key).upper()
            try:
                result = client.create_team(team_name, team_key)
                team_id = result["id"]
                set_current_team(team_id, local=True)
                console.print(f"  [green]✓ Team created: {esc(team_name)} ({esc(team_key)})[/green]")
                break
            except APIError as e:
                if "key" in str(e).lower() and ("exists" in str(e).lower() or "already" in str(e).lower()):
                    console.print(f"  [yellow]Key '{esc(team_key)}' is already taken. Try another.[/yellow]")
                else:
                    raise
        else:
            raise click.ClickException("Too many attempts. Run 'chaotic team create' manually.")
        console.print()
    step += 1

    # Step 3: Project
    project_id = None
    project_name = None
    project_key = None

    try:
        projects = client.get_projects(team_id)
    except Exception:
        projects = []

    if projects:
        project = projects[0]
        project_id = project["id"]
        project_name = project["name"]
        project_key = project["key"]
        set_current_project(project_id, local=True)
        console.print(f"  [green]✓[/green] Using project [bold]{esc(project_name)}[/bold] ({esc(project_key)})")
        console.print()
    else:
        console.print(f"  [bold blue]Step {esc(step)}/{esc(total_steps)}: Create Your First Project[/bold blue]")
        console.print()
        console.print("  [dim]Projects group related issues. One per repo or component.[/dim]")
        console.print()

        for _attempt in range(5):
            project_name = sanitized_prompt("  Project name", default="My Project")
            default_key = suggest_key(project_name)
            project_key = click.prompt("  Project key", default=default_key).upper()
            try:
                result = client.create_project(team_id, project_name, project_key)
                project_id = result["id"]
                set_current_project(project_id, local=True)
                console.print(f"  [green]✓ Project created: {esc(project_name)} ({esc(project_key)})[/green]")
                break
            except APIError as e:
                if "key" in str(e).lower() and ("exists" in str(e).lower() or "already" in str(e).lower()):
                    console.print(f"  [yellow]Key '{esc(project_key)}' is already taken. Try another.[/yellow]")
                else:
                    raise
        else:
            raise click.ClickException("Too many attempts. Run 'chaotic project create' manually.")
        console.print()
    step += 1

    # Step 4: First issue
    console.print(f"  [bold blue]Step {esc(step)}/{esc(total_steps)}: Create Your First Issue[/bold blue]")
    console.print()

    title = sanitized_prompt("  Issue title", default="Set up project")
    result = client.create_issue(project_id, title)
    identifier = result.get("identifier", f"{project_key}-{result.get('number', '?')}")
    console.print(f"  [green]✓ Created: {esc(identifier)} - {esc(title)}[/green]")
    console.print()

    # Summary
    web_url = get_web_url() or f"http://localhost:{DEFAULT_PORT}"
    console.print(Panel(
        f"[bold]Your workspace:[/bold]\n"
        f"  Team:    {esc(team_name)} ({esc(team_key)})\n"
        f"  Project: {esc(project_name)} ({esc(project_key)})\n"
        f"  Issue:   {esc(identifier)} - {esc(title)}\n\n"
        f"[bold]Quick reference:[/bold]\n"
        f"  chaotic issue list          List issues\n"
        f"  chaotic issue create \"...\"  Create an issue\n"
        f"  chaotic status              Show context\n"
        f"  {esc(web_url)}      Open web UI",
        title="You're all set!",
        border_style="green",
    ))
    console.print()
    console.print("[dim]Remote server? Make it accessible outside localhost with:[/dim]")
    console.print("[dim]  chaotic system reconfigure --host 0.0.0.0[/dim]")
    console.print("[dim]  (Not recommended yet — this is alpha software!)[/dim]")
    console.print()


# CLI self-upgrade command (CHT-811)
@cli.command("upgrade")
@click.option("--version", "target_version", default=None, help="Target version (e.g. 0.1.0a9). Defaults to latest.")
@click.option("--git", is_flag=True, help="Install from git main branch instead of PyPI.")
@click.option("--dry-run", is_flag=True, help="Show what would be done without executing.")
def upgrade(target_version, git, dry_run):
    """Upgrade the Chaotic CLI to the latest version."""
    import re

    pkg = "chaotic-cli"
    GIT_URL = "git+https://github.com/thethirdbearsolutions/chaotic.sh.git#subdirectory=cli"

    if git and target_version:
        console.print("[red]Cannot use --git and --version together.[/red]")
        raise SystemExit(1)

    # Validate version string if provided
    if target_version and not re.match(r'^[0-9a-zA-Z._-]+$', target_version):
        console.print(f"[red]Invalid version string: {esc(target_version)}[/red]")
        raise SystemExit(1)

    # Get current version
    current = __version__  # the same answer `chaotic --version` gives (CHT-1968)
    console.print(f"Current version: [bold]{esc(current)}[/bold]")

    # Detect install method
    installer = _detect_installer()
    if installer is None:
        console.print("[red]Could not detect how chaotic-cli was installed.[/red]")
        console.print("Try upgrading manually:")
        console.print("  uv tool install chaotic-cli --prerelease allow")
        console.print("  pip install --pre --upgrade chaotic-cli")
        raise SystemExit(1)

    console.print(f"Install method: [bold]{esc(installer)}[/bold]")
    if git:
        console.print("Source: [bold]git main[/bold]")

    # Build the upgrade command
    cmd = _build_upgrade_cmd(installer, pkg, target_version, git_url=GIT_URL if git else None)
    console.print(f"Command: [dim]{esc(' '.join(cmd))}[/dim]")

    if dry_run:
        console.print("[yellow]Dry run — nothing executed.[/yellow]")
        return

    # Run the upgrade
    try:
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
    except subprocess.TimeoutExpired:
        console.print("[red]Upgrade timed out after 120 seconds.[/red]")
        raise SystemExit(1)

    if result.returncode != 0:
        console.print(f"[red]Upgrade failed (exit {esc(result.returncode)}):[/red]")
        if result.stderr:
            console.print(esc(result.stderr.strip()))
        raise SystemExit(1)

    if result.stdout:
        console.print(esc(result.stdout.strip()))

    # Report new version using the installer's own listing
    try:
        new_ver = _get_installed_version(installer, pkg)
        if git:
            # Git installs may not bump the version string, so always report success
            if new_ver:
                console.print(f"[green]Installed from git main (version {esc(new_ver)}).[/green]")
            else:
                console.print("[green]Installed from git main.[/green]")
        elif new_ver and new_ver != current:
            console.print(f"[green]Upgraded: {esc(current)} -> {esc(new_ver)}[/green]")
        elif new_ver == current:
            console.print(f"[yellow]Already at latest version ({esc(current)}).[/yellow]")
        else:
            console.print("[green]Upgrade complete.[/green]")
    except Exception:
        console.print("[green]Upgrade complete.[/green]")


def _detect_installer() -> str | None:
    """Detect how chaotic-cli was installed: 'uv', 'pipx', or 'pip'."""

    # Check uv tool list
    if shutil.which("uv"):
        try:
            result = subprocess.run(
                ["uv", "tool", "list"], capture_output=True, text=True, timeout=10,
            )
            if "chaotic-cli" in result.stdout:
                return "uv"
        except Exception:
            pass

    # Check pipx
    if shutil.which("pipx"):
        try:
            result = subprocess.run(
                ["pipx", "list", "--short"], capture_output=True, text=True, timeout=10,
            )
            if "chaotic-cli" in result.stdout:
                return "pipx"
        except Exception:
            pass

    # Fallback to pip
    if shutil.which("pip") or shutil.which("pip3"):
        return "pip"

    return None


def _build_upgrade_cmd(installer: str, pkg: str, version: str | None, git_url: str | None = None) -> list[str]:
    """Build the upgrade command for the detected installer.

    For uv: uses a prerelease-inclusive version specifier (>=0.0.0a0) instead
    of --prerelease allow, so only chaotic-cli prereleases are accepted —
    not prereleases of transitive deps like httpx.
    """
    if git_url:
        source = git_url
    elif version:
        source = f"{pkg}=={version}"
    else:
        source = pkg

    if installer == "uv":
        # Use >=0.0.0a0 specifier to opt into prereleases for just this
        # package, NOT --prerelease allow which leaks to all deps.
        if not git_url and not version:
            source = f"{pkg}>=0.0.0a0"
        cmd = ["uv", "tool", "install", "--force", source]
    elif installer == "pipx":
        if git_url or version:
            cmd = ["pipx", "install", "--force", source]
        else:
            cmd = ["pipx", "upgrade", pkg, "--pip-args=--pre"]
    else:
        pip_cmd = "pip3" if shutil.which("pip3") else "pip"
        cmd = [pip_cmd, "install", "--upgrade", "--pre", source]

    return cmd


def _get_installed_version(installer: str, pkg: str) -> str | None:
    """Get the installed version of a package using the appropriate tool."""
    try:
        if installer == "uv":
            result = subprocess.run(
                ["uv", "tool", "list"], capture_output=True, text=True, timeout=10,
            )
            for line in result.stdout.splitlines():
                if pkg in line:
                    # uv tool list format: "chaotic-cli v0.1.0a9"
                    parts = line.split()
                    if len(parts) >= 2:
                        return parts[1].lstrip("v")
        elif installer == "pipx":
            result = subprocess.run(
                ["pipx", "list", "--short"], capture_output=True, text=True, timeout=10,
            )
            for line in result.stdout.splitlines():
                if pkg in line:
                    # pipx list --short format: "chaotic-cli 0.1.0a9"
                    parts = line.split()
                    if len(parts) >= 2:
                        return parts[1]
        else:
            # pip: use pip show
            pip_cmd = "pip3" if shutil.which("pip3") else "pip"
            result = subprocess.run(
                [pip_cmd, "show", pkg], capture_output=True, text=True, timeout=10,
            )
            for line in result.stdout.splitlines():
                if line.startswith("Version:"):
                    return line.split(":", 1)[1].strip()
    except Exception:
        pass
    return None


# Shortcut: 'me' as alias for 'auth whoami'
@cli.command("me")
@json_option
@require_auth
@handle_error
def me():
    """Show current user info (shortcut for 'auth whoami')."""
    user = client.get_me()
    if is_json_output():
        output_json(user)
        return
    console.print(Panel(f"[bold]{esc(user['name'])}[/bold]\n{esc(user['email'])}", title="Current User"))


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


# Where `status` says the team or project came from (CHT-1954): the
# `--json` value and the text shown after the name. "config" names the
# file instead (_saved_in).
SCOPE_SOURCE_TEXT = {
    ("team", "env"): "from CHAOTIC_TEAM",
    ("project", "env"): "from CHAOTIC_PROJECT",
    ("team", "only_team"): "your only team",
    ("team", "env_project"): "the team of CHAOTIC_PROJECT",
    ("project", "key_project"): "your key's project",
}
# error_fields codes for a server that could not be reached.
UNREACHABLE_CODES = {"connect_error", "timeout", "network_error"}


def _saved_in(field: str) -> Path:
    """The config file `field` (current_team / current_project) comes
    from: a .chaotic, which overrides the global file, else the global
    file."""
    from . import config

    local = config.find_local_config()
    if local and field in config.load_local_config():
        return local
    return config.get_global_config_file()


def _resolved(path: Path) -> Path:
    try:
        return Path(path).resolve()
    except (OSError, RuntimeError):
        return Path(path).absolute()


def _config_path_text(path: Path, local: bool) -> str:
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


def _quiet(getter):
    try:
        return getter()
    except Exception:
        return None


def _me_is_the_keys() -> bool:
    """Whether status's own /auth/me is the request key_project makes:
    yes unless a session identity is active and key_project asks as the
    configured registrar key."""
    if not _as_configured():
        return True
    from cli import session_identity

    try:
        return session_identity.active_ref() is None
    except Exception:
        return False


def effective_scope(server_down: Exception | None = None) -> dict:
    """The team and project the issue commands would use, and where each
    came from (CHT-1954). It makes require_team's lookups (default_team,
    then default_project when wants_default_project), one step at a time:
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

    Commands that need a project (require_project: sprint, ritual, epic,
    project) also take a project-scoped key's project when a config file
    names only a team; the issue commands, and status, do not. Status
    then gives that project as `key_project_id`.

    Never raises; a failure is `<kind>_error` with error_fields' code."""
    from . import config

    scope = {"key_project_id": None, "unreachable": False, "_not_checked": {}}
    for kind in ("team", "project"):
        scope.update({f"{kind}_id": None, f"{kind}_source": None, f"{kind}_config_file": None,
                      f"{kind}_error": None, f"{kind}_error_code": None})
    env = {"team": config.env_team(), "project": config.env_project()}
    saved = _quiet(load_config) or {}
    logged_in = bool(_quiet(has_credential))

    def fail(kind: str, exc: Exception) -> None:
        fields = error_fields(exc)
        scope[f"{kind}_error"], scope[f"{kind}_error_code"] = fields["error"], fields.get("error_code")
        if isinstance(exc, httpx.HTTPError):
            scope["unreachable"] = True

    def not_checked(kind: str, reason: str, code: str | None) -> None:
        scope["_not_checked"][kind] = reason
        scope[f"{kind}_error"] = f"Not checked: {reason}."
        scope[f"{kind}_error_code"] = code

    def from_config(kind: str) -> None:
        scope[f"{kind}_source"] = "config"
        scope[f"{kind}_config_file"] = str(_resolved(_saved_in(f"current_{kind}")))

    # What supplies each value, before any lookup. A saved project
    # belongs to the saved team: with CHAOTIC_TEAM set it counts only
    # once that names the same team (get_current_project's rule).
    # The getters read only the config files (and this process's
    # defaults) while no variable is set, so asking them costs nothing.
    configured = {
        "team": None if env["team"] else _quiet(get_current_team),
        "project": None if env["project"] or env["team"] else _quiet(get_current_project),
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
        unlooked("server unreachable", error_fields(server_down).get("error_code"))
        return scope

    try:
        team_id = get_current_team()
        if not team_id:
            team_id = default_team()
            only = config.known_only_team(get_api_url(), config.lookup_credential() or "")
            scope["team_source"] = "only_team" if only == team_id else "env_project"
        scope["team_id"] = team_id
    except NoTeamToDefault:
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
        project_id = get_current_project()
        key_proj = gone = None
        if not project_id and not env["project"]:
            try:
                key_proj = key_project()
            except ScopedProjectGone as exc:
                gone = exc
        if not project_id and not gone and wants_default_project():
            project_id = default_project()
            if project_id and not env["project"]:
                scope["project_source"] = "key_project"
        if gone:
            # The project line says the real cause, not "No project
            # selected" (CHT-1986), as the issue commands do.
            fail("project", gone)
            return scope
        scope["project_id"] = project_id
        if not project_id and key_proj and key_proj.get("team_id") == scope["team_id"]:
            scope["key_project_id"] = key_proj["id"]
    except Exception as exc:
        fail("project", exc)
    return scope


def _source_markup(kind: str, scope: dict) -> str:
    source = scope[f"{kind}_source"]
    if source == "config" and scope[f"{kind}_config_file"]:
        file = Path(scope[f"{kind}_config_file"])
        text = f"saved in {_config_path_text(file, file.name == '.chaotic')}"
    else:
        text = SCOPE_SOURCE_TEXT.get((kind, source))
    return f" [dim]({esc(text)})[/dim]" if text else ""


def _missing_scope_markup(kind: str, scope: dict) -> str:
    """The status line for a team or project that could not be chosen."""
    from . import config

    label = "Team" if kind == "team" else "Project"
    error, code = scope[f"{kind}_error"], scope[f"{kind}_error_code"]
    reason = scope["_not_checked"].get(kind)
    if reason:
        if scope[f"{kind}_source"] == "env":
            name, value = ((config.TEAM_ENV, config.env_team()) if kind == "team"
                           else (config.PROJECT_ENV, config.env_project()))
            return (f"  [yellow]![/yellow] {esc(label)}: {esc(name)}={esc(value)} "
                    f"[dim](not checked: {esc(reason)})[/dim]")
        return f"  [yellow]![/yellow] {esc(label)}: unknown [dim]({esc(reason)})[/dim]"
    if code in UNREACHABLE_CODES:
        # The line whose lookup failed says why, once.
        return f"  [yellow]![/yellow] {esc(label)}: unknown. {esc(error)}"
    if error:
        # Several teams to choose from, or a CHAOTIC_TEAM / CHAOTIC_PROJECT
        # that matches nothing: the message says what to run.
        return f"  [yellow]![/yellow] {esc(error)}"
    return f"  [dim]-[/dim] No {esc(kind)} selected"


def _known_row(memo: dict, row_id: str) -> dict | None:
    """A team or project this run already fetched, by id."""
    from . import config

    slot = config._process_team_slot()
    row = memo.get(slot) if slot else None
    return row if isinstance(row, dict) and row.get("id") == row_id else None


# Shortcut: 'status' to show current context
@cli.command("status")
@json_option
@handle_error
def status():
    """Show current context (team, project, user): the team and project
    commands would use, and where each came from."""
    from . import config

    # Who this is, asked once and shared with the scope lookups (CHT-1954).
    user = user_error = None
    # Quietly: an unreadable profile is reported by the auth line below,
    # after the header.
    if _quiet(has_credential):
        try:
            user = client.get_me()
            slot = config._process_team_slot()
            if slot and isinstance(user, dict) and _me_is_the_keys():
                config._known_me[slot] = user
        except Exception as e:
            user_error = e
    # The defaults commands apply (CHT-1950), not only the config files
    # (CHT-1954); not asked again of a server that did not answer.
    scope = effective_scope(user_error if isinstance(user_error, httpx.HTTPError) else None)

    def fetch(kind: str, row_id: str):
        """The team or project row: one already fetched, else asked for,
        unless the server could not be reached."""
        memo = config._only_teams if kind == "team" else config._key_projects
        known = _known_row(memo, row_id)
        if known or scope["unreachable"]:
            return known
        return (client.get_team if kind == "team" else client.get_project)(row_id)

    key_project_row = (_known_row(config._key_projects, scope["key_project_id"])
                       if scope["key_project_id"] else None)

    # JSON output mode (CHT-170)
    if is_json_output():
        local_cfg = find_local_config()
        result = {
            "profile": get_effective_profile(),
            "config_path": str(local_cfg) if local_cfg else None,
            # The global directory, absolute (CHT-1196): credentials come
            # from it even when a local config names the team/project.
            "global_config_dir": str(get_global_config_file().parent.absolute()),
            # Which server, and what named it (CHT-2237).
            "api_url": server_in_use()[0],
            "api_url_source": server_in_use()[1],
            "authenticated": has_credential(),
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
            # The project commands that need one (sprint, ritual, epic)
            # use when the issue commands have none: the key's own.
            "key_project_id": scope["key_project_id"],
        }
        if user_error is not None:
            result["user_error"] = str(user_error)
        # Why the team or project could not be chosen (CHT-1954), with
        # error_fields' code.
        for kind in ("team", "project"):
            if scope[f"{kind}_error"]:
                result[f"{kind}_error"] = scope[f"{kind}_error"]
                result[f"{kind}_error_code"] = scope[f"{kind}_error_code"]
        if user and user.get("is_agent"):
            try:
                result["agent"] = client.get_agent(user["id"])
            except Exception:
                pass
        for kind in ("team", "project"):
            if result[f"{kind}_id"]:
                try:
                    result[kind] = fetch(kind, result[f"{kind}_id"])
                except Exception as e:
                    result[f"{kind}_error"] = str(e)
        output_json(result)
        return

    local_config = find_local_config()
    if local_config:
        config_type_markup = f"[dim](local: {esc(local_config)})[/dim]"
    else:
        # The real global directory: CHAOTIC_HOME moves it (CHT-1196).
        config_type_markup = f"[dim](global {esc(_display_path(get_global_config_file().parent))})[/dim]"

    # Show profile if not default
    current_profile = get_effective_profile()
    if current_profile != "default":
        config_type_markup = f"[cyan](profile: {esc(current_profile)})[/cyan] {config_type_markup}"

    # soft_wrap: a long path stays on one line, copyable (CHT-1196).
    console.print(f"[bold]Current Context[/bold] {config_type_markup}\n", soft_wrap=True)

    console.print(f"  Server: {server_markup()}", soft_wrap=True)

    # Auth status (CHT-478)
    if has_credential():
        if user_error is None and user is not None:
            if user.get("is_agent"):
                console.print(f"  [green]✓[/green] Acting as: [bold]{esc(user['name'])}[/bold] [dim](agent)[/dim]")
                try:
                    agent_info = client.get_agent(user["id"])
                    parent_name = agent_info.get("parent_user_name", "unknown")
                    console.print(f"    [dim]↳ Parent: {esc(parent_name)}[/dim]")
                except Exception:
                    pass
            else:
                console.print(f"  [green]✓[/green] Logged in as: [bold]{esc(user['name'])}[/bold] ({esc(user['email'])})")
        else:
            e = user_error
            console.print("  [yellow]![/yellow] Auth token set but unable to verify")
            # A wrong API URL is the likeliest cause, and `status` is where
            # a person looks first: say so (CHT-1688). An unreachable
            # server is said here, once (CHT-1954).
            if isinstance(e, APIError) and isinstance(e.detail, dict) and e.detail.get("error_code") == "not_the_api":
                console.print(f"    [dim]↳ {esc(str(e))}[/dim]")
            elif isinstance(e, httpx.HTTPError):
                console.print(f"    [dim]↳ {esc(error_fields(e)['error'])}[/dim]")
    else:
        console.print("  [red]✗[/red] Not logged in")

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
        if key_project_row:
            # require_project's commands take the key's project here; the
            # issue commands do not (CHT-1954).
            console.print(f"    [dim](sprint, ritual and epic commands use {esc(key_project_row.get('key'))}, "
                          f"your key's project)[/dim]")

    # CHT-1221: bare `chaotic` already points a zero-state user at quickstart
    # (main.py's no-subcommand branch) -- `status` gave the same information
    # with no next step. Match it.
    if not has_credential() and not team_id and not project_id:
        console.print()
        console.print("Run [bold cyan]chaotic quickstart[/bold cyan] to get set up.")

    if scope["unreachable"]:
        return  # Nothing more to ask of it.

    # Pending approvals (GATE and REVIEW)
    if project_id:
        try:
            pending = client.get_pending_approvals(project_id)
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


@cli.command("whoami")
@json_option
@handle_error
def whoami():
    """Show current authenticated identity."""
    if not has_credential():
        if is_json_output():
            output_json({"error": "Not authenticated. Run `chaotic auth login` or set an API key.",
                         "error_code": "not_authenticated"})
        else:
            console.print("[red]Not authenticated.[/red] Run `chaotic auth login` or set an API key.")
        raise SystemExit(1)

    user = client.get_me()
    if is_json_output():
        # The user as the server reports it, plus how this CLI signs in:
        # the key's first 12 characters only, as the text output shows
        # (CHT-1181).
        api_key = get_api_key()
        if api_key:
            auth = {"method": "api_key", "key_prefix": api_key[:12]}
        elif get_token():
            auth = {"method": "jwt"}
        else:
            auth = {"method": None}
        output_json({**user, "auth": auth})
        return

    console.print(f"[bold]User:[/bold] {esc(user['name'])}")
    console.print(f"[bold]Email:[/bold] {esc(user['email'])}")
    console.print(f"[bold]Type:[/bold] {esc('Agent' if user.get('is_agent') else 'Human')}")

    api_key = get_api_key()
    if api_key:
        console.print(f"[bold]API Key:[/bold] {esc(api_key[:12])}...")
    elif get_token():
        console.print("[bold]Auth:[/bold] JWT token")

    profile = get_effective_profile()
    if profile != "default":
        console.print(f"[bold]Profile:[/bold] {esc(profile)}")

    config_file = get_global_config_file()
    console.print(f"[bold]Config:[/bold] {esc(config_file)}", soft_wrap=True)


# Register command modules and system commands
from .commands import label as _label_mod, agent as _agent_mod
from .commands import config_cmd as _config_mod, profile_cmd as _profile_mod
from .commands import auth as _auth_mod, team as _team_mod
from .commands import project as _project_mod, epic as _epic_mod
from .commands import doc as _doc_mod
from .commands import sprint_cmd as _sprint_mod
from .commands import ritual_cmd as _ritual_mod
from .commands import issue_cmd as _issue_mod
from .commands import await_cmd as _await_mod
from .commands import mcp_cmd as _mcp_mod
from .commands import inbox_cmd as _inbox_mod
from .commands import quota_cmd as _quota_mod
from .commands import owner_cmd as _owner_mod
from .commands import pace_cmd as _pace_mod
from .commands import template_cmd as _template_mod
from .commands import wake_cmd as _wake_mod

_config_mod.register(cli)
_profile_mod.register(cli)
_auth_mod.register(cli)
_team_mod.register(cli)
_project_mod.register(cli)
_label_mod.register(cli)
_agent_mod.register(cli)
_epic_mod.register(cli)
_doc_mod.register(cli)
_sprint_mod.register(cli)
_ritual_mod.register(cli)
_issue_mod.register(cli)
_await_mod.register(cli)
_mcp_mod.register(cli)
_inbox_mod.register(cli)
_quota_mod.register(cli)
_owner_mod.register(cli)
_pace_mod.register(cli)
_template_mod.register(cli)
_wake_mod.register(cli)

cli.add_command(system)


if __name__ == "__main__":
    cli()
