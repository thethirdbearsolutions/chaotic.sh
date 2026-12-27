#!/usr/bin/env python3
"""Chaotic CLI - Command-line interface for Chaotic issue tracker."""
import functools
import os
import sys
import webbrowser  # noqa: F401 - `issue open` and `doc open`, through cli.main (see below)

import click
import httpx
from rich.panel import Panel

from .config import (
    load_local_config, get_token, get_api_url, get_api_key, find_local_config, load_config,
    get_global_config_file, set_profile, get_effective_profile, check_profile_ambiguity,
    defer_profile_ambiguity_check, require_profile_choice, missing_profile,
)
# Not used in this module, but command modules late-bind them through
# `sys.modules['cli.main']` (and tests patch them there), so they are part
# of this module's surface.
from .config import (  # noqa: F401 - re-exported for late-binding command modules
    set_token, set_api_url, set_api_key, get_web_url, set_current_team, set_current_project,
    get_local_config_path, load_global_config, save_global_config,
    get_profile, list_profiles, non_file_profiles, profile_loads, profile_source, ProfileError,
    ProfileAmbiguityError, not_a_file_error,
)
from .scope import get_current_team, need_project
# The command modules' too, through cli.main (see above).
from .scope import (  # noqa: F401
    ScopedProjectGone, ScopeError, chosen_project, current_or_keys_project, default_project, default_team,
    get_current_project, key_project, resolve_project, resolve_project_id, usable_project,
)
from chaotic_mcp_tools import names
from chaotic_mcp_tools.errors import code_for

from . import __version__, scope as _scope
from .client import client, APIError
from .system import system
from .markup import esc, link_text, plain
from .output import (  # noqa: F401 - also the command modules', through cli.main
    Fail, asks_for_json, give_every_command_json, is_json_output, json_result, needs_yes, output_json,
)
# Re-exported for callers that reach these through cli.main. Not a stable
# API: CHT-1702 renamed get_status_color and format_ritual_line to their
# *_markup names here without aliases.
from .commands.shared import (  # noqa: F401
    console, status_color_markup, suggest_key,
    resolve_sprint_id, resolve_document_id, resolve_label_id,
    resolve_team_id, print_sprint_panel,
    ritual_line_markup, print_ritual_prompt,
)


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
        raise needs_yes(prompt)
    kwargs.setdefault("err", True)
    return click.confirm(plain(prompt), **kwargs)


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


def has_credential() -> bool:
    """Will requests be authenticated: a key or login token is configured
    here, or a proxy supplies the registrar key for this session's own
    identity (CHT-1906)? What `require_auth` and friends check. Reads
    this module's getters, so a patched `get_token`/`get_api_key` applies."""
    if get_token() or get_api_key():
        return True
    from cli import session_identity

    return session_identity.has_proxied_identity()


#: No whole command with a made-up ref: whoever copied it would become
#: that owner, or make one.
WAKE_TO_SIGN_IN = (
    "To sign in as a lasting owner, run 'chaotic wake <ref>' with that owner's own ref. "
    "To sign in as just this session, run 'chaotic config set-session-identity auto'.")


def not_authenticated() -> click.ClickException:
    """Why there is no credential: a profile that isn't there (CHT-2336),
    a session that has not woken yet (CHT-2519), or nobody logged in."""
    from cli import session_identity

    if missing := missing_profile():
        return missing
    if session_identity.could_wake():
        return Fail(f"Not authenticated. {WAKE_TO_SIGN_IN}", "not_authenticated")
    return Fail(
        "Not authenticated. Run 'chaotic auth login' or 'chaotic auth set-key', "
        "or 'chaotic quickstart' to get set up.", "not_authenticated")


def require_auth(f):
    """Decorator to require authentication."""
    def wrapper(*args, **kwargs):
        if not has_credential():
            raise not_authenticated()
        return f(*args, **kwargs)
    functools.update_wrapper(wrapper, f)
    return wrapper


def warn_env_override(kind: str) -> None:
    """After `team use` / `project use` (and create, which switch too):
    say so when CHAOTIC_TEAM / CHAOTIC_PROJECT is set, since it overrides
    the config file just written (CHT-1953)."""
    name, value = _scope.variable(kind)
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


def _defaulting(fn):
    """Run a default-scope lookup with handle_error's reporting: it runs
    in require_team/require_project, outside the command's own."""
    return handle_error(fn)()


def require_team(f):
    """Decorator to require current team: `scope.settle` chooses it."""
    @require_auth
    def wrapper(*args, **kwargs):
        _defaulting(_scope.settle)
        if not get_current_team():
            raise Fail("No team selected. Run 'chaotic team list' to see available teams, "
                       "or 'chaotic quickstart' if you don't have one yet.", "no_team")
        return f(*args, **kwargs)
    functools.update_wrapper(wrapper, f)
    return wrapper


def require_project(f):
    """Decorator to require current project."""
    @require_team
    def wrapper(*args, **kwargs):
        _defaulting(lambda: need_project(
            "No project selected. Run 'chaotic project list' to see available projects, "
            "or 'chaotic quickstart' if you don't have one yet."))
        return f(*args, **kwargs)
    functools.update_wrapper(wrapper, f)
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
        code = code or getattr(e, "error_code", None) or code_for(getattr(e, "status_code", None), detail)
        fields = {"error": str(e), "error_code": code}
        # Which owners a slip may have meant (CHT-2765), so no script has to
        # read them out of the sentence.
        return {**fields, "similar": detail.get("similar")} if code == "similar_owner" else fields
    if isinstance(e, Reported):
        return e.fields
    if isinstance(e, click.UsageError):
        return {"error": e.format_message(), "error_code": "usage_error"}
    if isinstance(e, click.ClickException):
        # A subclass with its own stable code says so (ScopedProjectGone).
        hint = getattr(e, "hint", None)
        return {"error": e.format_message(), "error_code": getattr(e, "error_code", None) or "command_error",
                **({"hint": hint} if hint else {}), **getattr(e, "extra", {})}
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


class Reported(click.ClickException):
    """A failure from the server or the network, in the words and with the
    code `error_fields` gives it."""

    def __init__(self, fields: dict):
        super().__init__(fields["error"])
        self.fields = fields


def handle_error(f):
    """Turn a refusal by the server, or a failure to reach it, into the
    CLI's own error: "Error: ..." on stderr and exit 1, or one JSON object
    under --json (`json_run`), with nothing on stderr beside it, so that
    `2>&1` still parses. Anything else is a bug to see."""
    @functools.wraps(f)
    def wrapper(*args, **kwargs):
        try:
            return f(*args, **kwargs)
        except (APIError, httpx.HTTPError) as e:
            failure = Reported(error_fields(e))
            failure.message = plain(failure.message)
            failure.quiet_json = True
            raise failure from e
        except click.ClickException as e:
            if not is_json_output():  # JSON gives the text as it is
                e.message = plain(e.message)  # it may name a teammate or a ticket (CHT-2671)
            e.quiet_json = True
            raise
    return wrapper


def resolve_assignee_id(assignee_value: str, team_id: str | None = None, project_id: str | None = None) -> str:
    """Resolve an assignee string to a user/agent ID, among the members
    and agents of ``team_id`` (the current team when not given)."""
    return resolve_teammate(assignee_value, team_id, project_id).id


def resolve_teammate(assignee_value: str, team_id: str | None = None,
                     project_id: str | None = None) -> names.Teammate:
    """``resolve_assignee_id``, with who it is, to name them in a prompt.
    ``project_id``, when work there is being given: a name means an agent
    confined to another project only if nobody else has it, here or not,
    since the server would refuse that agent (CHT-2495)."""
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

    agents = client.get_team_agents(team_id)
    elsewhere = {a["id"] for a in agents if project_id and a.get("agent_project_id") not in (None, project_id)}
    everyone = [
        names.Teammate(
            id=member.get("user_id") or member.get("id"),
            name=member.get("user_name") or member.get("name") or "",
            email=member.get("user_email") or member.get("email"),
            handle=member.get("mention_handle"),
            active=member.get("is_active", True),
        )
        for member in client.get_team_members(team_id)
    ] + [agent_teammate(agent) for agent in agents]
    # The rule every surface shares: whoever is here now (CHT-2408).
    matches = (names.find([t for t in everyone if t.id not in elsewhere], assignee_value)
               or names.find(everyone, assignee_value))
    if not matches:
        raise click.ClickException(names.not_found_message(assignee_value))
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

    Also where a --json run starts: see ``main()`` below.
    """

    _profile_from_args = None  # set by parse_args, read by cli()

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
        if profile_val:
            set_profile(profile_val)
            # Stash so cli() knows not to override with envvar fallback
            ProfileGroup._profile_from_args = profile_val
        return super().parse_args(ctx, new_args)

    def main(self, args=None, *main_args, standalone_mode=True, **extra):
        """Every --json run goes through `json_run`, which also answers for
        what fails before any command body runs: an unknown flag, a missing
        argument, a bad choice (CHT-1222)."""
        raw_args = list(args) if args is not None else sys.argv[1:]
        # Not standalone: the caller asked for exceptions to propagate.
        run = standalone_mode and asks_for_json(self, raw_args)
        if not run:
            return super().main(raw_args, *main_args, standalone_mode=standalone_mode, **extra)
        sys.exit(run(
            lambda: super(ProfileGroup, self).main(raw_args, *main_args, standalone_mode=False, **extra),
            error_fields,
        ))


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
        by_flag = ctx.get_parameter_source("profile") == click.core.ParameterSource.COMMANDLINE
        set_profile(profile, "--profile" if by_flag else "CHAOTIC_PROFILE")

    # With several profiles and none chosen, a command refuses before its
    # own code runs (ask_for_profile_first), but not before its command
    # line is known to make sense (CHT-2339). `profile` and `upgrade` need
    # no choice, and bare `chaotic` is a command itself.
    deferred = ctx.invoked_subcommand not in (None, "profile", "upgrade") and not get_profile()
    defer_profile_ambiguity_check(deferred)
    # The deferral lasts for this run only (PR #715 review 3).
    ctx.call_on_close(lambda: defer_profile_ambiguity_check(False))
    if ctx.invoked_subcommand is None:
        check_profile_ambiguity()

    if ctx.invoked_subcommand is None:
        # No subcommand - check auth status and show appropriate message
        from cli import session_identity

        if not has_credential() and not session_identity.could_wake():
            console.print("\n[bold]Welcome to Chaotic![/bold]\n")
            console.print("To get started, run:\n")
            console.print("  [bold cyan]chaotic quickstart[/bold cyan]")
            console.print("  [dim]Interactive setup wizard (recommended)[/dim]\n")
            console.print("Or for browser-based setup:\n")
            console.print("  [bold cyan]chaotic init[/bold cyan]")
            console.print("  [dim]Opens browser to authenticate and configure[/dim]\n")
        else:
            # Authenticated, or `chaotic wake` is what signs in - show status
            return ctx.invoke(cli.commands["status"])


def print_link(url: str) -> None:
    """`url` on a line of its own, as a terminal hyperlink (markup.link_text)."""
    console.print(link_text(url), soft_wrap=True)


# Shortcut: 'me' as alias for 'auth whoami'
@cli.command("me")
@require_auth
@handle_error
def me():
    """Show current user info (shortcut for 'auth whoami')."""
    user = client.get_me()
    if is_json_output():
        output_json(user)
        return
    console.print(Panel(f"[bold]{esc(user['name'])}[/bold]\n{esc(user['email'])}", title="Current User"))


def _quiet(getter):
    try:
        return getter()
    except Exception:
        return None


@cli.command("whoami")
@require_auth
@handle_error
def whoami():
    """Show current authenticated identity."""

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


def json_option(f):
    """Does nothing: every command has --json already (CHT-2470). Kept so
    that a branch written before that still loads when it lands."""
    return f


# Register command modules and system commands
from .commands import label as _label_mod, agent as _agent_mod
from .commands import config_cmd as _config_mod, profile_cmd as _profile_mod
from .commands import auth as _auth_mod, team as _team_mod
from .commands import project as _project_mod, epic as _epic_mod
from .commands import doc as _doc_mod
from .commands import sprint_cmd as _sprint_mod
from .commands import ritual_cmd as _ritual_mod
from .commands import issue_cmd as _issue_mod, activity_cmd as _activity_mod
from .commands import await_cmd as _await_mod
from .commands import mcp_cmd as _mcp_mod
from .commands import inbox_cmd as _inbox_mod
from .commands import quota_cmd as _quota_mod
from .commands import owner_cmd as _owner_mod
from .commands import crew_cmd as _crew_mod
from .commands import room_cmd as _room_mod
from .commands import pace_cmd as _pace_mod
from .commands import template_cmd as _template_mod
from .commands import wake_cmd as _wake_mod
from .commands import init_cmd as _init_mod, quickstart_cmd as _quickstart_mod
from .commands import status_cmd as _status_mod, upgrade_cmd as _upgrade_mod

_init_mod.register(cli)
_quickstart_mod.register(cli)
_upgrade_mod.register(cli)
_status_mod.register(cli)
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
_activity_mod.register(cli)
_await_mod.register(cli)
_mcp_mod.register(cli)
_inbox_mod.register(cli)
_quota_mod.register(cli)
_owner_mod.register(cli)
_room_mod.register(cli)
_crew_mod.register(cli)
_pace_mod.register(cli)
_template_mod.register(cli)
_wake_mod.register(cli)

cli.add_command(system)

give_every_command_json(cli)


def ask_for_profile_first(group):
    """Have every command under `group` refuse, before its own code runs,
    when there are several profiles and none was chosen. A group that is
    itself a command (`chaotic inbox`) does when run as one."""
    for cmd in group.commands.values():
        if isinstance(cmd, click.Group):
            ask_for_profile_first(cmd)
            if not cmd.invoke_without_command:
                continue
        cmd.callback = _profile_first(cmd.callback)
        for param in cmd.params:
            if getattr(param, "prompt", None):  # asked before the callback runs
                param.prompt_for_value = _profile_first(param.prompt_for_value)


def _profile_first(callback):
    @functools.wraps(callback)
    def run(*args, **kwargs):
        if not click.get_current_context().invoked_subcommand:
            require_profile_choice()
        return callback(*args, **kwargs)
    return run


# `profile` and `upgrade` need none. `system` acts on this machine's server,
# not as anyone: it asks only if it reads a profile after all (CHT-1461: a
# nightly upgrade has no one to pass --profile).
for _name, _command in cli.commands.items():
    if _name not in ("profile", "upgrade", "system"):
        ask_for_profile_first(click.Group(commands={_name: _command}))


if __name__ == "__main__":
    cli()
