"""Profile management commands."""
import sys

import click

from .shared import console
from ..markup import esc


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


def _mask_key(key):
    return f"{key[:8]}...{key[-4:]}" if len(key) > 12 else "***"


def _profile_json(name, cfg):
    """A profile's settings for --json, with no secret in it: the API key
    masked as the text output masks it, the token only as present (CHT-1181)."""
    if cfg.get("api_key"):
        auth = {"method": "api_key", "key_masked": _mask_key(cfg["api_key"])}
    elif cfg.get("token"):
        auth = {"method": "jwt"}
    else:
        auth = {"method": None}
    return {
        "name": name,
        "api_url": cfg.get("api_url"),
        "auth": auth,
        "current_team": cfg.get("current_team"),
        "current_project": cfg.get("current_project"),
    }


def _show_profile_details(name, cfg):
    """Display profile details in a consistent format."""
    console.print(f"[bold]Profile:[/bold] {esc(name)}")

    api_url = cfg.get("api_url", "not set")
    console.print(f"  API URL: {esc(api_url)}")

    if cfg.get("api_key"):
        console.print(f"  Auth: API key ({esc(_mask_key(cfg['api_key']))})")
    elif cfg.get("token"):
        console.print("  Auth: JWT token")
    else:
        console.print("  Auth: [yellow]not configured[/yellow]")

    if cfg.get("current_team"):
        console.print(f"  Team: {esc(cfg['current_team'])}")
    if cfg.get("current_project"):
        console.print(f"  Project: {esc(cfg['current_project'])}")


def register(cli):
    """Register profile commands on the CLI group."""

    @cli.group()
    def profile():
        """Profile management for multi-agent setups.

        Profiles allow different identities (human, AI agents) to use separate
        configurations. Each profile is stored in ~/.chaotic/{name}.json,
        except `default`, which is ~/.chaotic/config.json: the login you
        had before creating any named profile.

        When multiple profiles exist, you MUST specify which to use via:
        - CHAOTIC_PROFILE environment variable
        - --profile / -p flag
        """
        pass

    @profile.command("list")
    @_main().json_option
    def profile_list():
        """List all available profiles."""
        m = _main()
        # A {name}.json that is not a file is listed too, and every
        # profile that does not load (not a file, not a JSON object,
        # unreadable) is marked, so `profile show` failing on it is no
        # surprise (CHT-2156).
        profiles = sorted(set(m.list_profiles()) | set(m.non_file_profiles()))
        unreadable = {p for p in profiles if not m.profile_loads(p)}
        if m.is_json_output():
            current = m.get_effective_profile()
            m.output_json([{"name": p, "active": p == current, "readable": p not in unreadable}
                           for p in profiles])
            return
        if not profiles:
            console.print("[yellow]No profiles found in ~/.chaotic/[/yellow]")
            console.print("Create one with: chaotic profile create <name>")
            return

        current = m.get_effective_profile()
        console.print("[bold]Available profiles:[/bold]\n")
        for p in profiles:
            row_markup = f"  [green]* {esc(p)}[/green] [dim](active)[/dim]" if p == current else f"    {esc(p)}"
            if p in unreadable:
                console.print(f"{row_markup} [red](unreadable: see 'chaotic profile show {esc(p)}')[/red]")
            else:
                console.print(row_markup)
        console.print()
        console.print(f"[dim]Set profile with: CHAOTIC_PROFILE=<name> or --profile <name>[/dim]")

    @profile.command("current")
    @_main().json_option
    def profile_current():
        """Show the currently active profile."""
        m = _main()
        current = m.get_effective_profile()
        source = "CHAOTIC_PROFILE" if m.get_profile() else "default"

        # A broken profile file is an error, not "no auth" (CHT-2156):
        # ConfigFileError is a ClickException, so it reaches the user as
        # one line (one JSON object under --json) with exit 1.
        cfg = m.load_config()

        if m.is_json_output():
            m.output_json({**_profile_json(current, cfg), "source": source})
            return

        console.print(f"[bold]Active profile:[/bold] {esc(current)}")
        console.print(f"[dim]Source: {esc(source)}[/dim]")

        # An API key wins over a token, as in the client (CHT-1181).
        if cfg.get("api_key"):
            console.print(f"[dim]Auth: API key ({esc(_mask_key(cfg['api_key']))})[/dim]")
        elif cfg.get("token"):
            console.print("[dim]Auth: JWT token[/dim]")
        else:
            console.print("[yellow]Auth: Not configured[/yellow]")

    @profile.command("create")
    @click.argument("name")
    @click.option("--api-url", default=None, help="API URL for this profile.")
    @click.option("--api-key", default=None, help="API key for this profile.")
    def profile_create(name, api_url, api_key):
        """Create a new profile.

        Creates ~/.chaotic/{name}.json with optional initial configuration.
        """
        m = _main()

        # Reject "default" — it maps to config.json, not default.json
        if name == "default":
            console.print("[red]Error: 'default' is reserved (it maps to config.json).[/red]", soft_wrap=True)
            console.print("[dim]Use a descriptive name like 'claude' or 'codex'.[/dim]")
            raise SystemExit(1)

        # Check if profile already exists
        existing = m.list_profiles()
        if name in existing:
            console.print(f"[red]Error: Profile '{esc(name)}' already exists.[/red]", soft_wrap=True)
            raise SystemExit(1)

        # Validate the name by attempting to resolve the config file path
        try:
            m.set_profile(name)
            m.get_global_config_file()
        except m.ProfileError as e:
            console.print(f"[red]Error: {esc(e)}[/red]", soft_wrap=True)
            raise SystemExit(1)
        finally:
            m.set_profile(None)

        # Build initial config
        config = {}
        if api_url:
            config["api_url"] = api_url
        if api_key:
            config["api_key"] = api_key

        # Write the profile file
        m.set_profile(name)
        try:
            m.save_global_config(config)
        except (OSError, PermissionError) as e:
            console.print(f"[red]Error writing profile: {esc(e)}[/red]", soft_wrap=True)
            raise SystemExit(1)
        finally:
            m.set_profile(None)

        console.print(f"[green]Profile '{esc(name)}' created.[/green]")
        if not api_url and not api_key:
            console.print(f"[dim]Configure with: CHAOTIC_PROFILE={esc(name)} chaotic auth login[/dim]")

    @profile.command("show")
    @click.argument("name")
    @_main().json_option
    def profile_show(name):
        """Show details for a specific profile."""
        m = _main()

        # Check profile exists
        existing = m.list_profiles()
        # One whose path is not a file exists, but cannot be read: loading
        # it below says so (config_unreadable), not "not found" (CHT-2156).
        if name not in existing and name not in m.non_file_profiles():
            if m.is_json_output():
                m.output_json({"error": f"Profile '{name}' not found.", "error_code": "profile_not_found"})
            console.print(f"[red]Error: Profile '{esc(name)}' not found.[/red]", soft_wrap=True)
            console.print(f"[dim]Available profiles: {esc(', '.join(existing) if existing else 'none')}[/dim]")
            raise SystemExit(1)

        # Load the profile's config. A corrupt file raises ConfigFileError,
        # one line naming the file with exit 1 (CHT-2156).
        m.set_profile(name)
        try:
            cfg = m.load_global_config()
        finally:
            m.set_profile(None)

        if m.is_json_output():
            m.output_json(_profile_json(name, cfg))
            return

        _show_profile_details(name, cfg)

        # Hint for unconfigured profiles
        if not cfg.get("api_key") and not cfg.get("token"):
            console.print(f"\n[dim]Configure with: CHAOTIC_PROFILE={esc(name)} chaotic auth login[/dim]")

    @profile.command("delete")
    @click.argument("name")
    @click.option("--yes", "-y", is_flag=True, help="Skip confirmation prompt.")
    @click.pass_context
    def profile_delete(ctx, name, yes):
        """Delete a profile.

        Removes ~/.chaotic/{name}.json. Cannot delete the currently active profile.
        """
        m = _main()

        # Reject "default" — it maps to config.json, not default.json
        if name == "default":
            console.print("[red]Error: Cannot delete 'default' profile (it maps to config.json).[/red]", soft_wrap=True)
            raise SystemExit(1)

        # Check profile exists
        existing = m.list_profiles()
        if name not in existing:
            if name in m.non_file_profiles():
                # Not "not found": say what is there (CHT-2156). Removing
                # a directory is left to the user.
                m.set_profile(name)
                try:
                    raise m.not_a_file_error(m.get_global_config_file())
                finally:
                    m.set_profile(None)
            console.print(f"[red]Error: Profile '{esc(name)}' not found.[/red]", soft_wrap=True)
            raise SystemExit(1)

        # Prevent deleting the active profile
        current = m.get_effective_profile()
        if name == current:
            console.print(f"[red]Error: Cannot delete the active profile '{esc(name)}'.[/red]", soft_wrap=True)
            console.print("[dim]Switch to a different profile first.[/dim]")
            raise SystemExit(1)

        # Resolve the file path
        m.set_profile(name)
        try:
            config_file = m.get_global_config_file()
        except m.ProfileError as e:
            console.print(f"[red]Error: {esc(e)}[/red]", soft_wrap=True)
            raise SystemExit(1)
        finally:
            m.set_profile(None)

        # Confirm unless --yes or global --yes
        skip_confirm = yes or (ctx.obj and ctx.obj.get("yes"))
        if not skip_confirm:
            if not click.confirm(f"Delete profile '{name}'?"):
                console.print("[dim]Cancelled.[/dim]")
                return

        config_file.unlink(missing_ok=True)
        console.print(f"[green]Profile '{esc(name)}' deleted.[/green]")

    return profile
