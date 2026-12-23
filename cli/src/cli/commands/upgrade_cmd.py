"""`chaotic upgrade`: the command line replaces itself."""
import shutil
import subprocess
import sys

import click

from .shared import console
from .. import __version__
from ..markup import esc


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


# CLI self-upgrade command (CHT-811)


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


def register(cli):
    """Register the command."""

    @cli.command("upgrade")
    @click.option("--version", "target_version", default=None, help="Target version (e.g. 0.1.0a9). Defaults to latest.")
    @click.option("--git", is_flag=True, help="Install from git main branch instead of PyPI.")
    @click.option("--dry-run", is_flag=True, help="Show what would be done without executing.")
    def upgrade(target_version, git, dry_run):
        """Upgrade the Chaotic CLI to the latest version."""
        m = _main()
        import re

        pkg = "chaotic-cli"
        GIT_URL = "git+https://github.com/thethirdbearsolutions/chaotic.sh.git#subdirectory=cli"

        if git and target_version:
            raise m.Fail("Cannot use --git and --version together.", "usage_error")

        # Validate version string if provided
        if target_version and not re.match(r'^[0-9a-zA-Z._-]+$', target_version):
            raise m.Fail(f"Invalid version string: {target_version}", "usage_error")

        # Get current version
        current = __version__  # the same answer `chaotic --version` gives (CHT-1968)
        console.print(f"Current version: [bold]{esc(current)}[/bold]")

        # Detect install method
        installer = _detect_installer()
        if installer is None:
            raise m.Fail("Could not detect how chaotic-cli was installed.", "installer_unknown",
                       hint="Try upgrading manually:\n"
                            "  uv tool install chaotic-cli --prerelease allow\n"
                            "  pip install --pre --upgrade chaotic-cli")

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
            raise m.Fail("Upgrade timed out after 120 seconds.", "timeout") from None

        if result.returncode != 0:
            raise m.Fail(f"Upgrade failed (exit {result.returncode}):\n{(result.stderr or '').strip()}", "upgrade_failed")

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
