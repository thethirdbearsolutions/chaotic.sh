"""`chaotic quickstart`: the setup wizard."""
import sys

import click
from rich.panel import Panel

from .shared import console
from ..config import DEFAULT_PORT
from ..markup import esc


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


def _run_quickstart_wizard():
    """Interactive wizard steps. Separated for KeyboardInterrupt handling."""
    m = _main()
    step = 1
    total_steps = 4

    # Step 1: Account
    if m.get_token() or m.get_api_key():
        try:
            me = m.client.get_me()
            console.print(f"  [green]✓[/green] Already signed in as [bold]{esc(me['name'])}[/bold] ({esc(me['email'])})")
            console.print()
        except Exception:
            # Token is stale, proceed to auth
            pass
    if not m.get_token() and not m.get_api_key():
        console.print(f"  [bold blue]Step {esc(step)}/{esc(total_steps)}: Create Account[/bold blue]")
        console.print()

        has_account = click.confirm("  Already have an account?", default=False)
        console.print()

        if has_account:
            email = m.sanitized_prompt("  Email")
            password = click.prompt("  Password", hide_input=True)
            result = m.client.login(email, password)
            m.set_token(result["access_token"])
            me = m.client.get_me()
            console.print(f"  [green]✓ Signed in as {esc(me['name'])}[/green]")
        else:
            name = m.sanitized_prompt("  Your name")
            email = m.sanitized_prompt("  Email")
            password = click.prompt("  Password", hide_input=True, confirmation_prompt=True)
            try:
                try:
                    m.client.signup(name, email, password)
                except m.APIError as e:
                    detail = getattr(e, "detail", None)
                    if not (isinstance(detail, dict) and detail.get("error_code") == "email_registered_mailed"):
                        raise
                    # CHT-1793: the address was emailed. A code in it
                    # takes the address; ask for it here, with the
                    # password already typed.
                    from .auth import signup_with_prompted_code
                    console.print(f"  [yellow]{esc(detail.get('message') or str(e))}[/yellow]")
                    if not signup_with_prompted_code(
                        lambda code: m.client.signup(name, email, password, code), m.APIError,
                        lambda text: console.print(f"  [yellow]{esc(text)}[/yellow]"),
                        prompt_text="  Code from the email",
                    ):
                        raise SystemExit(1)
                result = m.client.login(email, password)
                m.set_token(result["access_token"])
                console.print(f"  [green]✓ Account created and signed in![/green]")
            except m.APIError as e:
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
        teams = m.client.get_teams()
    except Exception:
        teams = []

    if teams:
        team = teams[0]
        team_id = team["id"]
        team_name = team["name"]
        team_key = team["key"]
        m.set_current_team(team_id, local=True)
        console.print(f"  [green]✓[/green] Using team [bold]{esc(team_name)}[/bold] ({esc(team_key)})")
        console.print()
    else:
        console.print(f"  [bold blue]Step {esc(step)}/{esc(total_steps)}: Create Your Team[/bold blue]")
        console.print()
        console.print("  [dim]Teams organize your people and projects.[/dim]")
        console.print()

        for _attempt in range(5):
            team_name = m.sanitized_prompt("  Team name", default="My Team")
            default_key = m.suggest_key(team_name)
            team_key = click.prompt("  Team key (2-10 chars, used in issue IDs)", default=default_key).upper()
            try:
                result = m.client.create_team(team_name, team_key)
                team_id = result["id"]
                m.set_current_team(team_id, local=True)
                console.print(f"  [green]✓ Team created: {esc(team_name)} ({esc(team_key)})[/green]")
                break
            except m.APIError as e:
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
        projects = m.client.get_projects(team_id)
    except Exception:
        projects = []

    if projects:
        project = projects[0]
        project_id = project["id"]
        project_name = project["name"]
        project_key = project["key"]
        m.set_current_project(project_id, local=True)
        console.print(f"  [green]✓[/green] Using project [bold]{esc(project_name)}[/bold] ({esc(project_key)})")
        console.print()
    else:
        console.print(f"  [bold blue]Step {esc(step)}/{esc(total_steps)}: Create Your First Project[/bold blue]")
        console.print()
        console.print("  [dim]Projects group related issues. One per repo or component.[/dim]")
        console.print()

        for _attempt in range(5):
            project_name = m.sanitized_prompt("  Project name", default="My Project")
            default_key = m.suggest_key(project_name)
            project_key = click.prompt("  Project key", default=default_key).upper()
            try:
                result = m.client.create_project(team_id, project_name, project_key)
                project_id = result["id"]
                m.set_current_project(project_id, local=True)
                console.print(f"  [green]✓ Project created: {esc(project_name)} ({esc(project_key)})[/green]")
                break
            except m.APIError as e:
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

    title = m.sanitized_prompt("  Issue title", default="Set up project")
    result = m.client.create_issue(project_id, title)
    identifier = result.get("identifier", f"{project_key}-{result.get('number', '?')}")
    console.print(f"  [green]✓ Created: {esc(identifier)} - {esc(title)}[/green]")
    console.print()

    # Summary
    web_url = m.get_web_url() or f"http://localhost:{DEFAULT_PORT}"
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


def register(cli):
    """Register the command."""

    @cli.command("quickstart")
    @click.option("--url", default=None, help=f"Chaotic server URL (default: http://localhost:{DEFAULT_PORT})")
    @_main().handle_error
    def quickstart(url):
        """Interactive setup wizard for new users."""
        m = _main()
        if not sys.stdin.isatty():
            raise m.Fail("quickstart requires an interactive terminal.", "not_a_terminal",
                       hint="Use `chaotic init` for browser-based setup instead, or `chaotic auth set-key`.")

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
        api_url = url or m.get_api_url() or f"http://localhost:{DEFAULT_PORT}"
        if not api_url.endswith("/api"):
            api_url = api_url.rstrip("/") + "/api"
        m.set_api_url(api_url)

        try:
            _run_quickstart_wizard()
        except (KeyboardInterrupt, click.Abort):
            console.print("\n[yellow]Setup cancelled.[/yellow]")
            console.print("Run [bold]chaotic quickstart[/bold] to resume, or [bold]chaotic init[/bold] for browser setup.")
            raise SystemExit(130)
