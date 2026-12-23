"""System commands for self-hosted server management.

The system commands manage the lifecycle of a local Chaotic server installation:
install, status, start, stop, reconfigure, config, logs, upgrade, auto-upgrade, backup, audit.

There is no standalone `migrate` command -- migrations run automatically
inside install/upgrade -- and no `uninstall` command.

These commands orchestrate existing tools (git, systemd/launchd, just, uv)
rather than bundling the server.
"""
import copy
import difflib
import hashlib
import html
import json
import os
import platform
import plistlib
import re
import secrets
import shlex
import shutil
import contextlib
import signal
import sqlite3
import subprocess
import sys
import tarfile
import time
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Literal

import click
from rich.markup import escape

from .markup import LineConsole, esc
from .output import is_json_output, needs_yes, output_json

from .config import GLOBAL_CONFIG_DIR, DEFAULT_PORT, require_profile_choice, set_api_url
from . import auto_upgrade, downgrade, server_settings, upgrade_journal
from .server_settings import SETTINGS_KEY, stored_settings


def _confirm_action(prompt: str, **kwargs) -> bool:
    """Prompt for confirmation, auto-accepting if --yes flag is set (CHT-436)."""
    ctx = click.get_current_context(silent=True)
    if ctx and ctx.obj and ctx.obj.get('yes'):
        return True
    if is_json_output():
        raise needs_yes(prompt)
    return click.confirm(prompt, **kwargs)


def validate_repo_url(url: str) -> bool:
    """Validate git repository URL to prevent command injection."""
    # Allow https:// and git@ URLs, reject anything suspicious
    if re.match(r'^https://[\w\-\.]+/[\w\-\./]+$', url):
        return True
    if re.match(r'^git@[\w\-\.]+:[\w\-\./]+$', url):
        return True
    return False


def validate_git_ref(ref: str) -> bool:
    """Validate git ref (tag/branch) to prevent option injection."""
    # Git refs can contain alphanumeric, dash, underscore, dot, slash
    # Must not start with dash (to prevent option injection)
    if ref.startswith('-'):
        return False
    if re.match(r'^[\w\-\./]+$', ref):
        return True
    return False


def validate_port(port: int) -> bool:
    """Validate port number."""
    return 1024 <= port <= 65535


def validate_host(host: str) -> bool:
    """Validate host/IP address to prevent injection in service files."""
    # Allow IPv4, IPv6, and valid hostnames (no whitespace, no control chars)
    if not host or len(host) > 255:
        return False
    if re.fullmatch(r'[\w\.\-\:]+', host):  # fullmatch: `$` would accept a trailing newline
        return True
    return False

console = LineConsole()  # plain lines copy whole, as the shared console's (CHT-2211)


def _display_host(host: str) -> str:
    """Return a user-friendly hostname for display."""
    if host in ("0.0.0.0", "127.0.0.1"):
        return "localhost"
    return host

# File locations
SERVER_DIR = GLOBAL_CONFIG_DIR / "server"  # Git clone location
PROJECT_DIR = SERVER_DIR  # Project root is the repo root
DATA_DIR = GLOBAL_CONFIG_DIR / "data"
LOGS_DIR = GLOBAL_CONFIG_DIR / "logs"
SERVER_JSON = GLOBAL_CONFIG_DIR / "server.json"
DATABASE_PATH = DATA_DIR / "chaotic.db"

# Service names
SYSTEMD_SERVICE = "chaotic.service"
SYSTEMD_SOCKET = "chaotic.socket"
LAUNCHD_LABEL = "com.chaotic.server"

# Shutdown budget, end to end (CHT-1474). Each layer must give the one inside
# it room to finish, or the outer one gives up while the inner one is still
# (correctly) waiting:
#   uvicorn --timeout-graceful-shutdown (justfile serve-prod)  3s
#   < systemd TimeoutStopSec / launchd ExitTimeOut (the units we write)  30s
#   < systemd's default TimeoutStopSec, which units written before this
#     change still have until an upgrade rewrites them (CHT-1476; the
#     upgrade's own first stop still runs under the old unit)  90s
#   < how long the CLI waits for `systemctl stop` / `launchctl unload`  120s
# The CLI used to wait 60s against a 90s unit while uvicorn waited forever on
# /mcp streams, so it raised TimeoutExpired mid-stop and left prod down.
# 3s, not 10 (CHT-2000): the drain is the first part of every upgrade's
# stopped window, and open /mcp streams always use all of it. API requests
# finish in milliseconds; the streams it waits on reconnect either way.
UVICORN_GRACEFUL_SHUTDOWN_SEC = 3
SYSTEMD_TIMEOUT_STOP_SEC = 30
SYSTEMD_DEFAULT_TIMEOUT_STOP_SEC = 90
SERVICE_STOP_TIMEOUT = SYSTEMD_DEFAULT_TIMEOUT_STOP_SEC + 30

# Socket activation (CHT-1970, Linux). chaotic.socket holds the listening
# port and hands it to uvicorn (`--fd 3`, justfile serve-prod), so the port
# stays open while the service restarts: a request that arrives while the
# upgrade has the server down waits in the kernel's accept queue and is
# answered by the new process, instead of failing at the proxy.
#
# A connection to a stopped socket-activated service starts it. During an
# upgrade that would start code that is half checked out, against a
# database half migrated, so the unit's ExecStartPre waits on DEPLOY_GATE,
# a flock the upgrade holds from its stop until its start (start_service
# releases it). The kernel drops a flock when its holder exits, so a
# crashed upgrade cannot leave the server gated.
DEPLOY_GATE = GLOBAL_CONFIG_DIR / "deploy.lock"
# Written when the upgrade closes the gate, removed only by start_service().
# If the CLI dies mid-window the kernel drops the flock, but this file stays
# and the unit's second ExecStartPre refuses to start: a crashed upgrade
# leaves the server down, as it did before CHT-1970, never running a
# half-checked-out tree (PR #510 review). `chaotic system start` clears it.
DEPLOY_HOLD = GLOBAL_CONFIG_DIR / "deploy.hold"
# Left by `chaotic system stop`, removed by any start: a server stopped on
# purpose, which an unattended upgrade leaves alone (CHT-1461).
STOPPED_BY_HAND = GLOBAL_CONFIG_DIR / "stopped-by-hand"
# There while an upgrade is changing the server; one that is killed leaves
# it, and the next upgrade puts things right from it (CHT-2369).
UPGRADE_JOURNAL = GLOBAL_CONFIG_DIR / "upgrade-in-progress.json"
# How long an activation may wait at the gate: the upgrade's window, with
# room. It bounds ExecStartPre only; uvicorn's own start is not counted
# for a Type=simple service.
SYSTEMD_TIMEOUT_START_SEC = 900

# Backup settings
MAX_BACKUPS = 5  # Keep last N backups


def get_os() -> Literal["linux", "darwin", "unsupported"]:
    """Detect the operating system."""
    system = platform.system().lower()
    if system == "linux":
        return "linux"
    elif system == "darwin":
        return "darwin"
    else:
        return "unsupported"


def check_prerequisite(cmd: str) -> bool:
    """Check if a command is available in PATH."""
    return shutil.which(cmd) is not None


def check_all_prerequisites() -> dict[str, bool]:
    """Check all required prerequisites."""
    return {
        "git": check_prerequisite("git"),
        "uv": check_prerequisite("uv"),
        "just": check_prerequisite("just"),
    }


def print_prerequisites_status(prereqs: dict[str, bool]) -> bool:
    """Print prerequisite status and return True if all are met."""
    console.print("Checking prerequisites...")
    all_ok = True
    for cmd, ok in prereqs.items():
        if ok:
            console.print(f"  {esc(cmd)}: [green]OK[/green]")
        else:
            console.print(f"  {esc(cmd)}: [red]MISSING[/red]")
            all_ok = False
    return all_ok


def print_prerequisite_install_hints(prereqs: dict[str, bool]):
    """Print installation hints for missing prerequisites."""
    console.print("\n[bold]Install missing prerequisites:[/bold]")
    if not prereqs.get("git"):
        console.print("  git: https://git-scm.com/downloads")
    if not prereqs.get("uv"):
        console.print("  uv: curl -LsSf https://astral.sh/uv/install.sh | sh")
    if not prereqs.get("just"):
        console.print("  just: cargo install just")
        console.print("        or see https://github.com/casey/just#installation")


def run_command(
    cmd: list[str],
    cwd: Path | None = None,
    capture: bool = True,
    check: bool = True,
    timeout: int = 60,
    env: dict | None = None,
    own_group: bool = False,
) -> subprocess.CompletedProcess:
    """Run a shell command with optional output capture.

    Args:
        cmd: Command to run as list of strings
        cwd: Working directory
        capture: Whether to capture stdout/stderr
        check: Whether to raise on non-zero exit
        timeout: Maximum seconds to wait (default 60, None for no timeout)
        env: Optional environment overrides (defaults to parent env)
        own_group: Run it in a process group of its own and, on a timeout
            or Ctrl-C, kill the whole group before returning (see
            _run_in_own_group).

    Raises:
        subprocess.TimeoutExpired: If command exceeds timeout
    """
    if own_group:
        return _run_in_own_group(cmd, cwd=cwd, check=check, timeout=timeout, env=env)
    return subprocess.run(
        cmd,
        cwd=cwd,
        capture_output=capture,
        text=True,
        errors="replace",  # git repeats what it found in a damaged file
        check=check,
        timeout=timeout,
        env=env,
    )


GROUP_KILL_GRACE = 5.0


def _kill_group(proc: subprocess.Popen) -> bool:
    """SIGTERM the process group `proc` leads, SIGKILL whatever is left
    after GROUP_KILL_GRACE, and wait (bounded) for the group to be gone.
    Returns True when no member of the group is left."""
    pgid = proc.pid
    for sig, grace in ((signal.SIGTERM, GROUP_KILL_GRACE), (signal.SIGKILL, GROUP_KILL_GRACE)):
        try:
            os.killpg(pgid, sig)
        except ProcessLookupError:
            break
        except OSError:
            pass
        deadline = time.time() + grace
        while time.time() < deadline:
            try:
                proc.wait(timeout=0.1)  # reap our own child so it is not a zombie member
            except subprocess.TimeoutExpired:
                pass
            try:
                os.killpg(pgid, 0)
            except ProcessLookupError:
                return True
            except OSError:
                break
    try:
        os.killpg(pgid, 0)
    except ProcessLookupError:
        return True
    except OSError:
        pass
    return False


def _run_in_own_group(cmd: list[str], cwd: Path | None, check: bool, timeout: int | None,
                      env: dict | None) -> subprocess.CompletedProcess:
    """subprocess.run, but the command leads a new session, and a timeout or
    Ctrl-C kills the whole group, not just the direct child.

    subprocess.run's timeout kills only the process it started. For
    `uv run oxyde migrate` that is uv, and the Python process actually
    writing the database lived on: a rollback after "Migration timed out"
    then restored the backup underneath it (PR #374 review, H1). Being in
    a session of its own also keeps the terminal's Ctrl-C from reaching
    the migration mid-write; the CLI stops it here instead, then rolls back.
    """
    proc = subprocess.Popen(
        cmd, cwd=cwd, env=env, text=True, errors="replace", start_new_session=True,
        stdout=subprocess.PIPE, stderr=subprocess.PIPE,
        # CHT-1977: work done for a lock holder holds the lock as long as
        # it runs, even if the CLI is killed outright.
        pass_fds=upgrade_lock_pass_fds(),
    )
    try:
        stdout, stderr = proc.communicate(timeout=timeout)
    except subprocess.TimeoutExpired:
        gone = _kill_group(proc)
        stdout, stderr = _drain(proc)
        if not gone:
            # Also seen when only unreaped zombies are left (a container
            # whose PID 1 does not reap), so this is a note, not an alarm.
            console.print(f"[yellow]Could not confirm that every process started by "
                          f"{escape(' '.join(cmd))} has exited (process group {esc(proc.pid)}).[/yellow]")
        raise subprocess.TimeoutExpired(cmd, timeout, output=stdout, stderr=stderr) from None
    except BaseException:  # KeyboardInterrupt above all
        _kill_group(proc)
        _drain(proc)
        raise
    if check and proc.returncode:
        raise subprocess.CalledProcessError(proc.returncode, cmd, output=stdout, stderr=stderr)
    return subprocess.CompletedProcess(cmd, proc.returncode, stdout, stderr)


def _drain(proc: subprocess.Popen) -> tuple[str, str]:
    """What a killed process printed, without waiting on a pipe a surviving
    grandchild may still hold open."""
    try:
        return proc.communicate(timeout=1)
    except (subprocess.TimeoutExpired, ValueError, OSError):
        return "", ""


def load_server_json() -> dict:
    """Load server metadata from server.json."""
    if SERVER_JSON.exists():
        try:
            with open(SERVER_JSON) as f:
                return json.load(f)
        except json.JSONDecodeError:
            return {}
    return {}


def save_server_json(data: dict):
    """Save server metadata to server.json: atomically and 0600 from the
    moment it exists, since it holds SECRET_KEY and a crash mid-write
    must not leave a truncated file (PR #349 review)."""
    GLOBAL_CONFIG_DIR.mkdir(parents=True, exist_ok=True)
    _write_private_file(SERVER_JSON, json.dumps(data, indent=2))


def generate_secret_key() -> str:
    """Generate a secure random secret key."""
    return secrets.token_hex(32)


def ensure_secret_key() -> str:
    """Ensure a secret key exists in server.json, generating one if needed."""
    config = load_server_json()
    if "secret_key" not in config or not config["secret_key"]:
        config["secret_key"] = generate_secret_key()
        save_server_json(config)
    return config["secret_key"]


def is_server_installed() -> bool:
    """Check if the server is installed. A git killed while it replaced the
    checkout can leave any file missing, the justfile too (CHT-2369)."""
    return PROJECT_DIR.exists() and (
        (PROJECT_DIR / "justfile").exists() or (UPGRADE_JOURNAL.exists() and (SERVER_DIR / ".git").exists()))


def get_systemd_user_dir() -> Path:
    """Get the systemd user service directory."""
    return Path.home() / ".config" / "systemd" / "user"


def get_launchd_agents_dir() -> Path:
    """Get the launchd LaunchAgents directory."""
    return Path.home() / "Library" / "LaunchAgents"


def get_service_file_path() -> Path:
    """Get the path to the service file for the current OS."""
    os_type = get_os()
    if os_type == "linux":
        return get_systemd_user_dir() / SYSTEMD_SERVICE
    elif os_type == "darwin":
        return get_launchd_agents_dir() / f"{LAUNCHD_LABEL}.plist"
    else:
        raise RuntimeError(f"Unsupported OS: {os_type}")


def _setting_items(settings: dict[str, str] | None) -> list[tuple[str, str]]:
    """The operator's settings (server.json "settings", CHT-1592) in the
    order every service file lists them. Only names and values that
    stored_settings() accepts get here, so none needs quoting."""
    return sorted(stored_settings({SETTINGS_KEY: settings or {}}).items())


def socket_activation_supported() -> bool:
    """Socket activation needs Linux (systemd) and flock(1), which the
    unit's deploy gate runs (util-linux, present on every systemd distro
    in practice). Without flock the unit stays as it was: binding the port
    itself, with a gap on every restart."""
    return get_os() == "linux" and shutil.which("flock") is not None


def _socket_host_ok(host: str) -> bool:
    """ListenStream= takes an address, not a name (uvicorn resolved
    `localhost`; systemd would refuse the unit), and `%` is a systemd
    specifier, so a scoped IPv6 address is left to uvicorn too."""
    import ipaddress
    if "%" in host:
        return False
    try:
        ipaddress.ip_address(host.strip("[]"))
    except ValueError:
        return False
    return True


def wants_socket(host: str) -> bool:
    """Whether this CLI writes the socket-activated unit for `host`."""
    return socket_activation_supported() and _socket_host_ok(host)


def get_socket_file_path() -> Path:
    return get_systemd_user_dir() / SYSTEMD_SOCKET


def socket_mode_installed() -> bool:
    """True when this install runs behind chaotic.socket: its socket unit
    is on disk and the service unit has the deploy gate. A socket beside a
    unit without the gate is not treated as gated (PR #510 review). Linux
    only."""
    if get_os() != "linux" or not get_socket_file_path().exists():
        return False
    try:
        return str(DEPLOY_GATE) in get_service_file_path().read_text()
    except (OSError, UnicodeDecodeError):
        return False


def _listen_address(host: str, port: int) -> str:
    """A ListenStream= value for host:port. An IPv6 address is bracketed;
    `::` and `0.0.0.0` listen on every address, as uvicorn's bind did."""
    if ":" in host:
        return f"[{host.strip('[]')}]:{port}"
    return f"{host}:{port}"


def generate_systemd_socket(port: int, host: str = "127.0.0.1") -> str:
    """The chaotic.socket unit (CHT-1970): it owns the listening port, so
    the port is never closed by a restart of chaotic.service."""
    return f"""[Unit]
Description=Chaotic Server socket

[Socket]
ListenStream={_listen_address(host, port)}
NoDelay=true

[Install]
WantedBy=sockets.target
"""


def generate_systemd_service(port: int, secret_key: str, host: str = "127.0.0.1",
                             settings: dict[str, str] | None = None,
                             socket: bool | None = None) -> str:
    """Generate systemd user service file content.

    Paths are quoted to handle spaces and special characters safely.
    systemd uses a minimal PATH, so we explicitly include common tool paths.
    `settings` (server.json's "settings") follow as one Environment= line
    each; with none, the unit is exactly what it was before CHT-1592.

    `socket` (default: socket_activation_supported()) adds what the unit
    needs behind chaotic.socket (CHT-1970): Requires= on the socket, the
    deploy gate as ExecStartPre, and a start timeout that covers waiting
    at it. These only add directives, so reconcile_service_file can move
    an existing unit to them.
    """
    if socket is None:
        socket = wants_socket(host)
    setting_lines = "".join(f"Environment={name}={value}\n" for name, value in _setting_items(settings))
    unit_socket = f"Requires={SYSTEMD_SOCKET}\n" if socket else ""
    service_socket = ""
    if socket:
        flock = shutil.which("flock") or "/usr/bin/flock"
        test = shutil.which("test") or "/usr/bin/test"
        service_socket = (f"ExecStartPre={shlex.quote(flock)} {shlex.quote(str(DEPLOY_GATE))} true\n"
                          f"ExecStartPre={shlex.quote(test)} ! -e {shlex.quote(str(DEPLOY_HOLD))}\n"
                          f"TimeoutStartSec={SYSTEMD_TIMEOUT_START_SEC}\n")
    home = Path.home()
    # Quote paths for systemd (handles spaces and special chars)
    project_dir = shlex.quote(str(PROJECT_DIR))
    database_path = shlex.quote(str(DATABASE_PATH))
    database_url = shlex.quote(f"sqlite+aiosqlite:///{DATABASE_PATH}")

    # Common paths where just/uv might be installed
    extra_paths = f"{home}/.local/bin:{home}/.cargo/bin:/usr/local/bin"

    return f"""[Unit]
Description=Chaotic Server
After=network.target
{unit_socket}
[Service]
Type=simple
WorkingDirectory={project_dir}
{service_socket}ExecStart=/usr/bin/env just serve-prod
Restart=on-failure
RestartSec=5
TimeoutStopSec={SYSTEMD_TIMEOUT_STOP_SEC}
Environment=PATH={extra_paths}:/usr/bin:/bin
Environment=DATABASE_URL={database_url}
Environment=DATABASE_PATH={database_path}
Environment=HOST={host}
Environment=PORT={port}
Environment=SECRET_KEY={secret_key}
{setting_lines}
[Install]
WantedBy=default.target
"""


def generate_launchd_plist(port: int, secret_key: str, host: str = "127.0.0.1",
                           settings: dict[str, str] | None = None) -> str:
    """Generate launchd plist file content.

    Note: launchd doesn't expand ~ in paths, so we use absolute paths.
    We also need to set PATH explicitly since launchd has a minimal environment.
    Paths are XML-escaped to handle special characters safely.
    """
    home = Path.home()
    # Common paths where just/uv might be installed
    path_dirs = [
        "/opt/homebrew/bin",  # Homebrew on Apple Silicon
        "/usr/local/bin",     # Homebrew on Intel, manual installs
        f"{home}/.cargo/bin", # Cargo (just installed via cargo)
        f"{home}/.local/bin", # uv, pipx, etc.
        "/usr/bin",
        "/bin",
    ]
    path_value = html.escape(":".join(path_dirs))

    # Escape paths for XML (handles &, <, >, etc.)
    project_dir = html.escape(str(PROJECT_DIR))
    database_path = html.escape(str(DATABASE_PATH))
    logs_dir = html.escape(str(LOGS_DIR))
    # Escape secret key for XML in case it contains special chars
    secret_key_escaped = html.escape(secret_key)
    setting_entries = "".join(
        f"        <key>{html.escape(name)}</key>\n        <string>{html.escape(value)}</string>\n"
        for name, value in _setting_items(settings))

    return f"""<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>{LAUNCHD_LABEL}</string>
    <key>ProgramArguments</key>
    <array>
        <string>/usr/bin/env</string>
        <string>just</string>
        <string>serve-prod</string>
    </array>
    <key>WorkingDirectory</key>
    <string>{project_dir}</string>
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <true/>
    <key>ExitTimeOut</key>
    <integer>{SYSTEMD_TIMEOUT_STOP_SEC}</integer>
    <key>EnvironmentVariables</key>
    <dict>
        <key>PATH</key>
        <string>{path_value}</string>
        <key>DATABASE_URL</key>
        <string>sqlite+aiosqlite:///{database_path}</string>
        <key>DATABASE_PATH</key>
        <string>{database_path}</string>
        <key>HOST</key>
        <string>{html.escape(host)}</string>
        <key>PORT</key>
        <string>{port}</string>
        <key>SECRET_KEY</key>
        <string>{secret_key_escaped}</string>
{setting_entries}    </dict>
    <key>StandardOutPath</key>
    <string>{logs_dir}/server.log</string>
    <key>StandardErrorPath</key>
    <string>{logs_dir}/server.log</string>
</dict>
</plist>
"""


def write_service_file(port: int, secret_key: str, host: str = "127.0.0.1",
                       settings: dict[str, str] | None = None):
    """Write the appropriate service file for the current OS, with the
    operator's `settings` (server.json "settings"; pass them, or a
    rewrite drops them)."""
    os_type = get_os()
    service_path = get_service_file_path()
    service_path.parent.mkdir(parents=True, exist_ok=True)

    if os_type == "linux":
        socket = wants_socket(host)
        content = generate_systemd_service(port, secret_key, host, settings, socket=socket)
        if socket:
            # Before the service: its Requires= names the socket (CHT-1970).
            _write_private_file(get_socket_file_path(), generate_systemd_socket(port, host))
        else:
            # A host the socket cannot listen on (reconfigure to a name):
            # a socket left behind would hold the old address.
            _remove_socket_file()
    elif os_type == "darwin":
        content = generate_launchd_plist(port, secret_key, host, settings)
    else:
        raise RuntimeError(f"Unsupported OS: {os_type}")

    # Atomic and 0600 throughout (service files contain SECRET_KEY): a
    # failed write leaves the previous file, never a truncated one.
    _write_private_file(service_path, content)

    return service_path


# `system upgrade` regenerates the service file (CHT-1476) so fixes to the
# generated unit (e.g. TimeoutStopSec) reach existing installs. It only ever
# ADDS to what the file on disk says: it rewrites when every setting the
# current file makes survives unchanged in the regenerated one, and
# otherwise leaves the file alone and says which settings (by name, never
# value) are in the way. Previous files are kept outside the service
# manager's directories, newest SERVICE_BACKUPS_KEPT per file.
SERVICE_BACKUP_DIR = GLOBAL_CONFIG_DIR / "service-backups"
SERVICE_BACKUPS_KEPT = 5

_JUSTFILE_DEFAULT_HOST = "127.0.0.1"  # serve-prod: --host ${HOST:-127.0.0.1}
# Settings that say WHICH server the file runs and as whom. A different
# SECRET_KEY logs every session out, a different HOST/PORT moves the
# server, a different directory points it at another install.
_IDENTITY_ENV_KEYS = ("SECRET_KEY", "HOST", "PORT", "DATABASE_PATH", "DATABASE_URL")
_SERVICE_IDENTITY_KEYS = ("WorkingDirectory", *_IDENTITY_ENV_KEYS)


class _ParsedService:
    """What a service file sets: its directives other than Environment
    (as {(section, key): [values in order]}), the environment the service
    manager would apply (last assignment wins), and anything that makes
    the file unsafe to rewrite from here."""

    def __init__(self):
        self.directives: dict[tuple[str, str], list] = {}
        self.env: dict[str, str] = {}
        self.env_counts: dict[str, int] = {}
        self.quoted_env: set[str] = set()
        self.comments: list[str] = []
        self.unsafe: list[str] = []

    def workdirs(self) -> list:
        return self.directives.get(("Service", "WorkingDirectory")) or self.directives.get(("", "WorkingDirectory")) or []

    def identity(self) -> dict[str, str]:
        found = {k: self.env[k] for k in _IDENTITY_ENV_KEYS if k in self.env}
        workdirs = self.workdirs()
        if workdirs and isinstance(workdirs[-1], str):
            found["WorkingDirectory"] = workdirs[-1]
        return found


def _split_environment(value: str) -> list[tuple[str, str]] | None:
    """An Environment= value as systemd reads it: whitespace-separated
    KEY=VALUE words, each optionally quoted. None if it cannot be read."""
    try:
        words = shlex.split(value)
    except ValueError:
        return None
    pairs = []
    for word in words:
        key, sep, val = word.partition("=")
        if not sep or not key:
            return None
        pairs.append((key, val))
    return pairs


def _parse_systemd_unit(content: str) -> _ParsedService | None:
    unit = _ParsedService()
    section = ""
    for raw in content.replace("\r\n", "\n").split("\n"):
        line = raw.strip()
        if not line:
            continue
        if line[0] in "#;":
            unit.comments.append(line)
            continue
        if line.endswith("\\"):
            return None  # line continuation: not worth guessing at
        if line.startswith("[") and line.endswith("]"):
            section = line[1:-1]
            continue
        key, sep, value = line.partition("=")
        key, value = key.strip(), value.strip()
        if not sep or not key:
            return None
        if key == "EnvironmentFile":
            unit.unsafe.append("it sets EnvironmentFile, which this CLI cannot see into")
        if key != "Environment":
            unit.directives.setdefault((section, key), []).append(value)
            continue
        if not value:
            unit.unsafe.append("it has an empty Environment= (which resets the environment)")
            continue
        pairs = _split_environment(value)
        if pairs is None:
            return None
        quoted = any(c in value for c in "\"'\\")
        for var, val in pairs:
            unit.env[var] = val  # systemd: a later assignment wins
            unit.env_counts[var] = unit.env_counts.get(var, 0) + 1
            if quoted:
                unit.quoted_env.add(var)
    return unit


def _parse_launchd_plist(content: str) -> _ParsedService | None:
    try:
        data = plistlib.loads(content.encode())
    except Exception:  # plistlib raises several types on bad input
        return None
    if not isinstance(data, dict):
        return None
    unit = _ParsedService()
    # plistlib drops XML comments; record that there were some.
    unit.comments.extend(m.group(0) for m in re.finditer(r"<!--.*?-->", content, re.DOTALL))
    if "<!--" in content and not unit.comments:
        return None  # unterminated comment
    for key, value in data.items():
        if key != "EnvironmentVariables":
            unit.directives[("", key)] = [value]
            continue
        if not isinstance(value, dict) or not all(isinstance(v, str) for v in value.values()):
            return None
        unit.env.update(value)
        unit.env_counts.update({k: 1 for k in value})
    return unit


def _parse_service(content: str, os_type: str) -> _ParsedService | None:
    if os_type == "linux":
        return _parse_systemd_unit(content)
    if os_type == "darwin":
        return _parse_launchd_plist(content)
    return None


def _rewrite_blockers(have: _ParsedService, want: _ParsedService,
                      owned: frozenset[str] = frozenset(),
                      identity_owned: frozenset[str] = frozenset()) -> list[str]:
    """Why the file on disk must not be replaced by the regenerated one,
    naming settings but never their values. Empty means the rewrite only
    adds settings and changes none the file already makes, other than
    the environment variables in `owned`: the ones `system config` was
    just told to set or unset, which it may change or drop. Likewise
    `identity_owned` names the identity keys (HOST, PORT) that
    `system reconfigure` was told to change (CHT-1676)."""
    reasons = list(have.unsafe)
    # A comment may hold anything (an old secret, a note the owner needs),
    # and the regenerated file has none: never drop one.
    if any(c not in want.comments for c in have.comments):
        reasons.append("the rewrite would drop comments")
    risky = sorted(k for k in _IDENTITY_ENV_KEYS
                   if have.env_counts.get(k, 0) > 1 or k in have.quoted_env)
    if len(have.workdirs()) > 1:
        risky.append("WorkingDirectory")
    if risky:
        reasons.append(f"it sets {', '.join(risky)} more than once or quoted")
    have_id, want_id = have.identity(), want.identity()
    # Units written before CHT-761 set no HOST: the server bound to the
    # justfile's ${HOST:-127.0.0.1}, so writing that value changes nothing.
    have_id.setdefault("HOST", _JUSTFILE_DEFAULT_HOST)
    differing = [k for k in _SERVICE_IDENTITY_KEYS
                 if k not in identity_owned and have_id.get(k) != want_id.get(k)]
    if differing:
        reasons.append(f"it disagrees with server.json about {', '.join(differing)}")
    changed = {key for (section, key), values in have.directives.items()
               if key not in _SERVICE_IDENTITY_KEYS and want.directives.get((section, key)) != values}
    changed |= {f"Environment {var}" for var, value in have.env.items()
                if var not in _SERVICE_IDENTITY_KEYS and var not in owned and want.env.get(var) != value}
    if changed:
        reasons.append(f"the rewrite would drop or change {', '.join(sorted(changed))}")
    return reasons


def _write_private_file(path: Path, content: str) -> None:
    """Atomically replace `path` with `content`, mode 0600 from the moment
    it exists (service files hold SECRET_KEY)."""
    tmp = path.with_name(f".{path.name}.tmp")
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    try:
        with os.fdopen(fd, "w") as f:
            f.write(content)
        os.chmod(tmp, 0o600)  # O_CREAT's mode does not apply to an existing tmp
        os.replace(tmp, path)
    except BaseException:
        tmp.unlink(missing_ok=True)
        raise


def _backup_service_file(path: Path, content: str) -> Path:
    """Keep `content` as SERVICE_BACKUP_DIR/<name>.<timestamp>.bak (0600,
    directory 0700), pruning all but the newest SERVICE_BACKUPS_KEPT."""
    SERVICE_BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    os.chmod(SERVICE_BACKUP_DIR, 0o700)
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S-%f")
    backup = SERVICE_BACKUP_DIR / f"{path.name}.{stamp}.bak"
    _write_private_file(backup, content)
    for old in sorted(SERVICE_BACKUP_DIR.glob(f"{path.name}.*.bak"))[:-SERVICE_BACKUPS_KEPT]:
        if old != backup:
            try:
                old.unlink()
            except OSError:
                pass  # pruning is best effort
    return backup


_PLIST_STRING = re.compile(r"(<string>).*?(</string>)")


def _redact_service_text(content: str, os_type: str, secret_key: str) -> list[str]:
    """The file's lines with every environment value replaced, so a diff of
    them can go to a terminal or a deploy log."""
    out = []
    in_env = in_comment = False
    for line in content.splitlines():
        stripped = line.strip()
        indent = line[: len(line) - len(line.lstrip())]
        if os_type == "linux" and stripped[:1] in ("#", ";"):
            line = f"{indent}# <comment redacted>"
        elif os_type == "darwin" and (in_comment or "<!--" in stripped):
            in_comment = "-->" not in stripped.split("<!--")[-1]
            line = f"{indent}<!-- <comment redacted> -->"
        elif os_type == "linux" and stripped.startswith("Environment="):
            pairs = _split_environment(stripped.partition("=")[2])
            names = " ".join(f"{k}=<redacted>" for k, _ in pairs) if pairs else "<redacted>"
            line = f"{indent}Environment={names}"
        elif os_type == "darwin":
            if stripped == "<key>EnvironmentVariables</key>":
                in_env = True
            elif in_env and stripped == "</dict>":
                in_env = False
            elif in_env:
                line = _PLIST_STRING.sub(r"\1<redacted>\2", line)
        if secret_key:
            line = line.replace(secret_key, "<redacted>")
        out.append(line)
    return out


def _redacted_diff(old: str, new: str, path: Path, os_type: str, secret_key: str) -> list[str]:
    return list(difflib.unified_diff(
        _redact_service_text(old, os_type, secret_key), _redact_service_text(new, os_type, secret_key),
        fromfile=f"{path} (before)", tofile=f"{path} (after)", lineterm="", n=1,
    ))


class ServiceFileUpdate:
    """What reconcile_service_file() did. `status` is "updated",
    "unchanged" or "skipped"; `backup` is set only when it wrote."""

    def __init__(self, status: str, path: Path | None = None, backup: Path | None = None,
                 diff: list[str] | None = None, reason: str = ""):
        self.status = status
        self.path = path
        self.backup = backup
        self.diff = diff or []
        self.reason = reason
        # The socket unit (CHT-1970): "created", "updated" (then
        # `socket_previous` is what it replaced) or None (not touched).
        self.socket_change: str | None = None
        self.socket_previous: str | None = None


def _daemon_reload() -> bool:
    try:
        run_command(["systemctl", "--user", "daemon-reload"], timeout=30)
        return True
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired, OSError):
        return False


def reconcile_service_file(port: int, host: str, secret_key: str,
                           settings: dict[str, str] | None = None,
                           owned: frozenset[str] = frozenset(),
                           socket_ok: bool = True) -> ServiceFileUpdate:
    """Bring an existing service file up to what this CLI generates
    (CHT-1476), so a fix to the generated unit (e.g. TimeoutStopSec)
    reaches installs made before it. Only `system install` and
    `system reconfigure` used to write the file.

    Regenerates from server.json's port/host/secret exactly as install
    does, and writes only when the content differs AND the rewrite would
    keep every setting the current file makes (see _rewrite_blockers).
    The previous file is kept in SERVICE_BACKUP_DIR; on Linux it then runs
    `systemctl --user daemon-reload`. Never raises. Anything it cannot
    vouch for (no secret in server.json, no file, a symlink, an
    unreadable or unparseable file, a blocker) is "skipped" with the
    reason. Server settings belong in server.json (`chaotic system
    config set`, CHT-1592), which `settings` carries into the file;
    anything else in a systemd drop-in (chaotic.service.d/), which is
    never touched and keeps the file rewritable. `owned` names the
    settings the caller is changing on purpose (see _rewrite_blockers).
    """
    os_type = get_os()
    if os_type not in ("linux", "darwin"):
        return ServiceFileUpdate("skipped", reason=f"unsupported OS ({os_type})")
    if not secret_key:
        return ServiceFileUpdate(
            "skipped", reason="server.json has no secret_key, and inventing one would log everyone out")
    path = get_service_file_path()
    if path.is_symlink():
        # install writes through a link; an atomic replace would turn it
        # into a regular file and strand the real target. Leave it alone.
        return ServiceFileUpdate("skipped", path, reason=f"{path} is a symlink")
    try:
        current = path.read_bytes().decode()  # as on disk: a CRLF file is backed up as CRLF
    except FileNotFoundError:
        return ServiceFileUpdate("skipped", path, reason=f"no service file at {path}")
    except (OSError, UnicodeDecodeError) as e:
        return ServiceFileUpdate("skipped", path, reason=f"could not read {path}: {e}")

    try:
        if os_type == "linux":
            use_socket = socket_ok and wants_socket(host)
            desired = generate_systemd_service(port, secret_key, host, settings, socket=use_socket)
        else:
            desired = generate_launchd_plist(port, secret_key, host, settings)
    except Exception as e:  # noqa: BLE001 -- "never raises": upgrade must reach start_service
        return ServiceFileUpdate("skipped", path, reason=f"could not generate it ({type(e).__name__})")
    if current == desired:
        update = ServiceFileUpdate("unchanged", path)
        if os_type == "linux" and use_socket:
            _reconcile_socket_file(port, host, update)
        return update

    have = _parse_service(current, os_type)
    want = _parse_service(desired, os_type)
    if have is None or want is None:
        return ServiceFileUpdate("skipped", path, reason=f"could not parse {path}")
    blockers = _rewrite_blockers(have, want, owned)
    if blockers:
        return ServiceFileUpdate("skipped", path, reason=f"{path}: {'; '.join(blockers)}")

    pending = ServiceFileUpdate("skipped", path)
    if os_type == "linux" and use_socket:
        # The socket first: the regenerated unit Requires= it (CHT-1970).
        _reconcile_socket_file(port, host, pending)
        if pending.socket_change is None and not get_socket_file_path().exists():
            return ServiceFileUpdate("skipped", path, reason=pending.reason)
    try:
        backup = _backup_service_file(path, current)
        _write_private_file(path, desired)
    except OSError as e:
        _undo_socket_file(pending)
        return ServiceFileUpdate("skipped", path, reason=f"could not write {path}: {e}")
    except ValueError as e:  # UnicodeEncodeError: name the kind, never the text
        _undo_socket_file(pending)
        return ServiceFileUpdate("skipped", path, reason=f"could not write {path} ({type(e).__name__})")
    if os_type == "linux" and not _daemon_reload():
        # Not fatal: start_service() runs daemon-reload again before
        # starting, and fails loudly (with a rollback) if it cannot.
        console.print("[yellow]  systemctl --user daemon-reload failed; it is retried at start.[/yellow]")
    update = ServiceFileUpdate("updated", path, backup, _redacted_diff(current, desired, path, os_type, secret_key))
    update.socket_change, update.socket_previous = pending.socket_change, pending.socket_previous
    return update


def _reconcile_socket_file(port: int, host: str, update: ServiceFileUpdate) -> None:
    """Write chaotic.socket when it is missing or differs from what this
    CLI generates, recording what it replaced on `update` so a rollback
    can undo it. It holds no secret and nothing an operator sets, so it is
    simply rewritten. A failure is recorded in `update.reason`."""
    socket_path = get_socket_file_path()
    want = generate_systemd_socket(port, host)
    try:
        have = socket_path.read_text() if socket_path.exists() else None
        if have == want:
            return
        _write_private_file(socket_path, want)
    except (OSError, UnicodeDecodeError) as e:
        update.reason = f"could not write {socket_path}: {e}"
        return
    update.socket_change = "created" if have is None else "updated"
    update.socket_previous = have
    if update.status == "unchanged":
        _daemon_reload()


def _remove_socket_file() -> None:
    """Disable and delete chaotic.socket, if there is one. Disabling first
    removes the sockets.target.wants link, which would otherwise dangle."""
    socket_path = get_socket_file_path()
    if not socket_path.exists():
        return
    try:
        # Stopped as well: a deleted unit file leaves a running socket
        # listening, unmanaged (PR #510 re-review).
        run_command(["systemctl", "--user", "stop", SYSTEMD_SOCKET], check=False, timeout=SERVICE_STOP_TIMEOUT)
        run_command(["systemctl", "--user", "disable", SYSTEMD_SOCKET], check=False, timeout=30)
    except (subprocess.TimeoutExpired, OSError):
        pass
    socket_path.unlink(missing_ok=True)


def restart_socket() -> bool:
    """Re-bind chaotic.socket to what its unit file now says. `start` on an
    active socket does nothing, so a changed address needs this; it closes
    the port for a moment, so only call it with the service down."""
    try:
        run_command(["systemctl", "--user", "daemon-reload"], timeout=30)
        run_command(["systemctl", "--user", "restart", SYSTEMD_SOCKET], timeout=30)
        return True
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired, OSError):
        return False


def _undo_socket_file(update: ServiceFileUpdate) -> bool:
    """Put chaotic.socket back as it was before `update` touched it."""
    if update.socket_change is None:
        return True
    socket_path = get_socket_file_path()
    try:
        if update.socket_change == "created":
            _remove_socket_file()
        else:
            _write_private_file(socket_path, update.socket_previous or "")
    except OSError:
        return False
    return True


def restore_service_file(update: ServiceFileUpdate) -> bool:
    """Undo an "updated" reconcile from this run's backup, byte for byte
    (used by rollback, so a rolled-back server starts under the unit it
    ran with before). Returns True if there was nothing to undo or the
    undo worked."""
    socket_ok = _undo_socket_file(update)
    if update.status != "updated" or update.path is None or update.backup is None:
        if update.socket_change is not None and get_os() == "linux":
            _daemon_reload()
        return socket_ok
    try:
        _write_private_file(update.path, update.backup.read_bytes().decode())
    except (OSError, UnicodeDecodeError):
        return False
    if get_os() == "linux":
        _daemon_reload()
    return socket_ok


_deploy_gate_fd: int | None = None


def hold_deploy_gate(command: str = "upgrade") -> bool:
    """Take the deploy gate (CHT-1970) without waiting. False if another
    process holds it: another upgrade is in its window. Held until
    release_deploy_gate() (start_service calls it) or this process exits.
    `command` (after `chaotic system `) names the holder in the hold file,
    which outlives a holder that is killed."""
    global _deploy_gate_fd
    if _deploy_gate_fd is not None:
        return True
    import fcntl
    DEPLOY_GATE.parent.mkdir(parents=True, exist_ok=True)
    fd = os.open(DEPLOY_GATE, os.O_RDWR | os.O_CREAT | os.O_CLOEXEC, 0o600)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        os.close(fd)
        return False
    _deploy_gate_fd = fd
    try:
        doing = "is replacing the server" if command == "upgrade" else "is restarting the server"
        DEPLOY_HOLD.write_text(f"chaotic system {command} {doing}; "
                               "'chaotic system start' clears this.\n")
    except OSError:
        pass  # the flock alone still gates a live upgrade
    return True


def release_deploy_gate() -> None:
    """Open the gate: remove the hold marker, then drop the flock. Every
    start goes through here (start_service), so a gate left closed by a
    crashed upgrade is opened by the next `chaotic system start`."""
    global _deploy_gate_fd
    if _deploy_gate_fd is None and not hold_deploy_gate():
        # Another process's upgrade is in its window: its hold file is
        # not ours to remove (PR #510 re-review). Its flock still gates.
        return
    try:
        DEPLOY_HOLD.unlink(missing_ok=True)
    except OSError:
        pass
    fd, _deploy_gate_fd = _deploy_gate_fd, None
    try:
        os.close(fd)  # closing the only descriptor drops the flock
    except OSError:
        pass


# CHT-1977: two `chaotic system upgrade` runs share the server checkout,
# the database backup and STAGING_DIR, and nothing stopped them
# interleaving (one rebuilding over the other's staged bundle, or resetting
# the checkout under the other's migrate). Each run holds this flock from
# before it fetches until it exits. The other commands that change what an
# upgrade is in the middle of changing take it too: reconfigure, config
# set/unset/adopt, install, start, stop and backup (not --list). It is
# separate from, and outside, DEPLOY_GATE, which only spans the stopped
# window and only behind chaotic.socket.
#
# The kernel drops it when the last descriptor on it closes, so a crashed
# run cannot wedge the next one. The long-running children doing the
# upgrade's work (run_command(own_group=True): uv, the migrate, npm) are
# handed the descriptor too, so a CLI killed outright still keeps the next
# run out until they finish; SIGHUP and SIGTERM are turned into an
# interrupt while it is held, so a dropped ssh session stops those children
# and rolls back as Ctrl-C does. Deleting the file while it is held lets
# the next run lock a fresh one: the refusal says not to. The pid and
# command written into it are only for the message.
UPGRADE_LOCK = GLOBAL_CONFIG_DIR / "upgrade.lock"

_upgrade_lock_fd: int | None = None
_upgrade_lock_previous_handlers: dict[int, object] = {}

# What a holder writes on the lock file's second line: the command after
# `chaotic system `. Read back only if it is one of these, so a garbled
# or foreign file never ends up in the refusal message.
UPGRADE_LOCK_LABELS = ("upgrade", "reconfigure", "install", "start", "stop", "backup",
                       "backup --restore", "config set", "config unset", "config adopt")
# Holders that can sit at a confirmation prompt, holding the lock.
_UPGRADE_LOCK_PROMPTING = ("upgrade", "reconfigure", "install")
# How many times a lock file deleted or replaced between our open and our
# flock is reopened before giving up.
_UPGRADE_LOCK_ATTEMPTS = 5
# A contender that finds the lock held but its file not (yet, or no longer)
# naming the holder reads it again this many times, this far apart.
_UPGRADE_LOCK_REREADS = 3
_UPGRADE_LOCK_REREAD_DELAY = 0.05


class UpgradeLockError(Exception):
    """The lock file cannot be opened or locked (not: someone holds it)."""


class _HangupOrTerminate(KeyboardInterrupt):
    """SIGHUP or SIGTERM while the upgrade lock is held. A KeyboardInterrupt,
    so every path that stops its children and rolls back on Ctrl-C does so
    here too, instead of the CLI dying and leaving them running."""


def _print_to_nowhere() -> None:
    """The terminal is gone: what the rollback prints would fail with EIO
    and cut it short. Let it print to nowhere instead."""
    try:
        devnull = os.open(os.devnull, os.O_WRONLY)
        os.dup2(devnull, 1)
        os.dup2(devnull, 2)
        os.close(devnull)
    except OSError:
        pass


class _MayGoSilent:
    """A standard stream whose terminal may close: from the first failed
    write on, everything goes nowhere."""

    def __init__(self, stream):
        self._stream = stream

    def __getattr__(self, name):
        return getattr(self._stream, name)

    def write(self, text):
        try:
            return self._stream.write(text)
        except OSError:
            _print_to_nowhere()
            return len(text)

    def flush(self):
        try:
            self._stream.flush()
        except OSError:
            _print_to_nowhere()


def _upgrade_lock_signal(signum, frame):
    if signum == getattr(signal, "SIGHUP", None):
        _print_to_nowhere()
    raise _HangupOrTerminate(f"signal {signum}")


def _upgrade_lock_signals() -> list:
    return [s for s in (getattr(signal, "SIGHUP", None), signal.SIGTERM) if s is not None]


def _install_upgrade_lock_signals() -> None:
    for signum in _upgrade_lock_signals():
        try:
            _upgrade_lock_previous_handlers[signum] = signal.signal(signum, _upgrade_lock_signal)
        except (ValueError, OSError):
            pass  # not the main thread: the default handlers stay


def _restore_upgrade_lock_signals() -> None:
    for signum, previous in list(_upgrade_lock_previous_handlers.items()):
        try:
            signal.signal(signum, previous if previous is not None else signal.SIG_DFL)
        except (ValueError, OSError, TypeError):
            pass
        _upgrade_lock_previous_handlers.pop(signum, None)


def upgrade_lock_pass_fds() -> tuple[int, ...]:
    """The descriptors a long-running child of a lock holder inherits."""
    return (_upgrade_lock_fd,) if _upgrade_lock_fd is not None else ()


def _upgrade_lock_holder() -> tuple[str | None, str | None]:
    """(pid, label) the current holder wrote into UPGRADE_LOCK, best effort."""
    try:
        lines = UPGRADE_LOCK.read_text().splitlines()
    except (OSError, UnicodeDecodeError):
        return None, None
    pid = lines[0].strip() if lines and lines[0].strip().isdigit() else None
    label = lines[1].strip() if len(lines) > 1 and lines[1].strip() in UPGRADE_LOCK_LABELS else None
    return pid, label


def _lock_file_owner(path: Path) -> str:
    try:
        uid = path.stat().st_uid
    except OSError:
        return ""
    try:
        import pwd
        return f" (owned by {pwd.getpwuid(uid).pw_name})"
    except (ImportError, KeyError):
        return f" (owned by uid {uid})"


def _lock_error(e: OSError, doing: str) -> UpgradeLockError:
    import errno as errno_names
    code = errno_names.errorcode.get(e.errno, str(e.errno)) if e.errno else type(e).__name__
    reason = e.strerror or type(e).__name__
    return UpgradeLockError(f"Cannot {doing} the upgrade lock {UPGRADE_LOCK}{_lock_file_owner(UPGRADE_LOCK)}: "
                            f"{reason} ({code}).")


def _open_upgrade_lock() -> int:
    """Read-write when it can be, for the pid line. A file left owned by
    another user (a `sudo chaotic system upgrade`) is opened read-only:
    flock works on that too, so the exclusion holds; only the pid is lost."""
    try:
        UPGRADE_LOCK.parent.mkdir(parents=True, exist_ok=True)
        # Not O_TRUNC: the holder's pid must survive a refused open.
        return os.open(UPGRADE_LOCK, os.O_RDWR | os.O_CREAT | os.O_CLOEXEC, 0o644)
    except PermissionError:
        pass
    except OSError as e:
        raise _lock_error(e, "open") from e
    try:
        return os.open(UPGRADE_LOCK, os.O_RDONLY | os.O_CLOEXEC)
    except OSError as e:
        raise _lock_error(e, "open") from e


def hold_upgrade_lock(label: str) -> bool:
    """Take UPGRADE_LOCK without waiting. False if another process holds
    it; UpgradeLockError if the file cannot be opened or locked. Held until
    release_upgrade_lock() or this process (and every child it handed the
    lock to) exits."""
    global _upgrade_lock_fd
    if _upgrade_lock_fd is not None:
        return True
    if label not in UPGRADE_LOCK_LABELS:
        raise ValueError(f"unknown upgrade lock label {label!r}")
    import errno
    import fcntl
    for _ in range(_UPGRADE_LOCK_ATTEMPTS):
        fd = _open_upgrade_lock()
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError as e:
            os.close(fd)
            # Only these mean "someone holds it". Anything else (ENOLCK on
            # a filesystem without flock, say) would otherwise send the
            # operator looking for an upgrade that is not running.
            if e.errno in (errno.EWOULDBLOCK, errno.EAGAIN, errno.EACCES):
                return False
            raise _lock_error(e, "lock") from e
        # A lock on a file no longer at UPGRADE_LOCK (deleted by hand, or
        # replaced, between the open and the flock or before it) excludes
        # nobody: the next run would create a fresh file and lock that.
        # Hold only the file the path names now.
        try:
            held, named = os.fstat(fd), os.stat(UPGRADE_LOCK)
            same = (held.st_dev, held.st_ino) == (named.st_dev, named.st_ino)
        except OSError:
            same = False
        if not same:
            os.close(fd)
            continue
        _upgrade_lock_fd = fd
        try:
            os.ftruncate(fd, 0)
            os.pwrite(fd, f"{os.getpid()}\n{label}\n".encode(), 0)
        except OSError:
            pass  # read-only, say: the flock alone still excludes
        _install_upgrade_lock_signals()
        return True
    raise UpgradeLockError(f"The upgrade lock {UPGRADE_LOCK} kept being deleted or replaced "
                           "while this command tried to take it.")


def release_upgrade_lock() -> None:
    global _upgrade_lock_fd
    fd, _upgrade_lock_fd = _upgrade_lock_fd, None
    if fd is None:
        return
    try:
        os.ftruncate(fd, 0)  # while still held: a stale pid would mislead
    except OSError:
        pass
    try:
        # Drops the flock unless a child we handed it to still runs; the
        # file stays.
        os.close(fd)
    except OSError:
        pass
    _restore_upgrade_lock_signals()


# Longer than migrating may take (120 seconds), the longest step after the
# server is stopped but for a slow `just sync`.
_ORPHANED_LOCK_WAIT_SEC = 330  # longer than the longest step, the 300 of `just sync`


def _process_exists(pid: int) -> bool:
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    except OSError:  # another user's
        pass
    return True


def _refuse_if_upgrade_locked(label: str) -> None:
    """Take UPGRADE_LOCK for `label`, or say who holds it and exit 1.
    Separate short lines, so the terminal does not wrap mid-sentence."""
    try:
        if hold_upgrade_lock(label):
            return
        # The holder may be between its flock and writing its name, or
        # have just let go: look again, briefly.
        pid, holder = _upgrade_lock_holder()
        for _ in range(_UPGRADE_LOCK_REREADS):
            if holder:
                break
            time.sleep(_UPGRADE_LOCK_REREAD_DELAY)
            if hold_upgrade_lock(label):
                return
            pid, holder = _upgrade_lock_holder()
        # The command itself was killed, and what holds its lock is work it
        # had started and will mostly soon be done (CHT-2369).
        if pid and not _process_exists(int(pid)):
            console.print(f"Waiting for what a killed `{esc('chaotic system ' + (holder or 'command'))}` left running...")
            deadline = time.monotonic() + _ORPHANED_LOCK_WAIT_SEC
            while time.monotonic() < deadline and _upgrade_lock_holder()[0] == pid:
                if hold_upgrade_lock(label):
                    return
                time.sleep(0.5)
            if _upgrade_lock_holder()[0] == pid:
                console.print("[red]It is still running after "
                              f"{esc(_ORPHANED_LOCK_WAIT_SEC // 60)} minutes.[/red]")
                console.print(f"`fuser {esc(UPGRADE_LOCK)}` names it: stop it,")
                console.print("then run this command again. Nothing was changed.")
                auto_upgrade.lock_busy()
                raise SystemExit(1)
            pid, holder = _upgrade_lock_holder()
    except UpgradeLockError as e:
        console.print(f"[red]{esc(e)}[/red]")
        console.print("Fix it (it is a plain file, safe to remove while")
        console.print("no chaotic system command is running).")
        console.print("Nothing was changed.")
        raise SystemExit(1)
    running = f" (pid {pid})" if pid else ""
    if holder:
        console.print(f"[red]Another `{esc('chaotic system ' + holder)}` is running{esc(running)}.[/red]")
    else:
        console.print(f"[red]Another `chaotic system` command holds the upgrade lock{esc(running)}.[/red]")
    stop = f"stop it (`ps -p {pid}`)" if pid else "stop it"
    if holder in _UPGRADE_LOCK_PROMPTING:
        console.print(f"If it is waiting at its prompt, answer it or {esc(stop)}.")
    else:
        console.print(f"Wait for it to finish, or {esc(stop)}.")
    console.print("The lock clears when that process exits; do not delete")
    console.print(f"{esc(UPGRADE_LOCK)}.")
    console.print("Nothing was changed.")
    auto_upgrade.lock_busy()
    raise SystemExit(1)


def _releases_upgrade_lock(func):
    """Run a click callback with UPGRADE_LOCK released when it returns or
    exits, however it does (the process may go on, e.g. under CliRunner).
    The callback takes the lock itself, with _refuse_if_upgrade_locked, at
    the point it means to (after its cheap argument checks)."""
    import functools

    @functools.wraps(func)
    def wrapper(*args, **kwargs):
        held_before = _upgrade_lock_fd is not None
        try:
            return func(*args, **kwargs)
        finally:
            if not held_before:
                release_upgrade_lock()
    return wrapper


def _socket_active() -> bool:
    """chaotic.socket is listening (so the port answers even with the
    service stopped, and a connection to it starts the service)."""
    if not socket_mode_installed():
        return False
    try:
        result = run_command(["systemctl", "--user", "is-active", SYSTEMD_SOCKET], check=False, timeout=5)
    except (subprocess.TimeoutExpired, OSError):
        return False
    return result.returncode == 0


def start_service() -> bool:
    """Start the server service. Returns True on success, False on any
    failure (never raises: a traceback here would hide whether the server
    is up, CHT-1474)."""
    os_type = get_os()
    try:
        STOPPED_BY_HAND.unlink(missing_ok=True)
        if os_type == "linux":
            # An activation waiting at the deploy gate, and this start,
            # both need it open (CHT-1970); first, so no failure below can
            # leave it closed.
            release_deploy_gate()
            # Enable lingering so user services survive SSH logout
            run_command(["loginctl", "enable-linger", os.environ.get("USER", "")], check=False)
            run_command(["systemctl", "--user", "daemon-reload"])
            units = [SYSTEMD_SOCKET, SYSTEMD_SERVICE] if socket_mode_installed() else [SYSTEMD_SERVICE]
            run_command(["systemctl", "--user", "enable", *units])
            # A start queued behind an unfinished stop waits for that stop,
            # so give it the same budget as a stop.
            run_command(["systemctl", "--user", "start", *units], timeout=SERVICE_STOP_TIMEOUT)
        elif os_type == "darwin":
            plist_path = get_service_file_path()
            # Unload first in case it's already loaded (ignore errors)
            run_command(["launchctl", "unload", str(plist_path)], check=False, timeout=SERVICE_STOP_TIMEOUT)
            run_command(["launchctl", "load", str(plist_path)])
        else:
            return False
        return True
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired, OSError):
        return False


def stop_service(keep_socket: bool = False) -> bool:
    """Stop the server service. Returns True on success, False on any
    failure, including the CLI's own wait running out (CHT-1474); it never
    raises. A False does not say whether the server is up: the stop may be
    half done. Callers report that with _handle_failed_stop().

    A stop that systemd ends with SIGKILL at TimeoutStopSec leaves the unit
    "failed", and the stop job still finishes as done, so systemctl exits 0
    (systemd src/core/unit.c, unit_process_job: JOB_STOP finishes JOB_DONE
    on UNIT_IS_INACTIVE_OR_FAILED). Should some systemd exit non-zero
    anyway, a unit that settled to inactive or failed is stopped all the
    same, and is reported as such.

    Behind chaotic.socket (CHT-1970) the socket is stopped too, closing
    the port, unless `keep_socket`: then the port stays open and requests
    queue for the next start. Only the upgrade asks for that, holding the
    deploy gate first so a queued request cannot start the server early."""
    os_type = get_os()
    try:
        if os_type == "linux":
            units = [SYSTEMD_SERVICE] if keep_socket or not socket_mode_installed() else [SYSTEMD_SOCKET, SYSTEMD_SERVICE]
            run_command(["systemctl", "--user", "stop", *units], timeout=SERVICE_STOP_TIMEOUT)
        elif os_type == "darwin":
            plist_path = get_service_file_path()
            run_command(["launchctl", "unload", str(plist_path)], timeout=SERVICE_STOP_TIMEOUT)
        else:
            return False
        return True
    except subprocess.CalledProcessError:
        return os_type == "linux" and wait_for_service_settled() in _STOPPED_STATES
    except (subprocess.TimeoutExpired, OSError):
        return False


# systemd states a unit passes through on its way somewhere else.
_TRANSITIONAL_STATES = frozenset({"activating", "deactivating", "reloading", "refreshing"})
# States in which no process of the unit is running.
_STOPPED_STATES = frozenset({"inactive", "failed"})


def service_state() -> str:
    """The service's state as systemd names it ("active", "inactive",
    "deactivating", ...). On macOS, which reports no transitional states,
    "active" or "inactive". "unknown" if it cannot be read."""
    if get_os() != "linux":
        return "active" if is_service_running() else "inactive"
    try:
        result = run_command(["systemctl", "--user", "is-active", SYSTEMD_SERVICE], check=False, timeout=5)
    except (subprocess.TimeoutExpired, OSError):
        return "unknown"
    return (result.stdout or "").strip() or "unknown"


def wait_for_service_settled(timeout: int = SERVICE_STOP_TIMEOUT) -> str:
    """Poll until the service is no longer mid-transition: a stop the CLI
    gave up on is still running inside systemd, which SIGKILLs at
    TimeoutStopSec. Returns the last state seen."""
    start = time.time()
    while True:
        state = service_state()
        if state not in _TRANSITIONAL_STATES or time.time() - start >= timeout:
            return state
        time.sleep(1)


def _handle_failed_stop(port: int, host: str, restart: bool = True) -> bool:
    """A stop failed (CHT-1474). Say plainly whether the server is up or
    down; if it is down and `restart`, start it again and verify /health.
    Returns True when the server is up on return."""
    console.print("[red]Failed to stop server.[/red]")
    # Nothing has changed yet: a request waiting at a held gate may start
    # the current code, and must, or the settle below waits on ourselves.
    release_deploy_gate()
    state = wait_for_service_settled()
    if is_service_running():
        console.print("[yellow]The server is still RUNNING; it was not stopped.[/yellow]")
        return True
    if not restart:
        if state in _STOPPED_STATES:
            console.print("[yellow]The server is DOWN: the stop completed after the CLI stopped waiting.[/yellow]")
        else:
            console.print(
                f"[red]Could not confirm the server stopped: the service manager reports '{esc(state)}'. "
                "Check 'chaotic system status'.[/red]"
            )
        return False
    console.print("[yellow]The server is DOWN (the stop half finished). Starting it again...[/yellow]")
    if start_service() and health_check(port, host=host):
        console.print("[green]The server is back UP and answering /health.[/green]")
        return True
    console.print(
        "[red]CRITICAL: the server is DOWN and could not be restarted. "
        "Run 'chaotic system start' and check 'chaotic system logs -n 50'.[/red]"
    )
    return False


def _print_service_state(port: int | None, host: str = "127.0.0.1") -> bool:
    """End a failed upgrade with one plain line about the server (CHT-1475).
    An active unit is not a serving app: a server that refuses to start
    (e.g. verify_migrations_current) is relaunched by Restart=on-failure and
    can read as active between crashes. Say RUNNING, and return True, only
    when /health answers too."""
    if not is_service_running():
        console.print("[red]Server is DOWN. Start it with 'chaotic system start'.[/red]")
    elif health_check(port if port is not None else DEFAULT_PORT, timeout=10, host=host):
        console.print("Server is RUNNING and answering /health. Check 'chaotic system status' for its version.")
        return True
    else:
        console.print(
            "[red]Server is NOT SERVING: the service is up but /health does not answer "
            "(it may be crash-looping). Check 'chaotic system logs -n 50'.[/red]"
        )
    return False


def is_service_running() -> bool:
    """Check if the server service is running."""
    os_type = get_os()
    try:
        if os_type == "linux":
            result = run_command(
                ["systemctl", "--user", "is-active", SYSTEMD_SERVICE],
                check=False,
            )
            return result.returncode == 0
        elif os_type == "darwin":
            result = run_command(
                ["launchctl", "list", LAUNCHD_LABEL],
                check=False,
            )
            if result.returncode != 0:
                return False
            # `launchctl list <label>` returns a plist dict, e.g.:
            #     {
            #         "PID" = 12345;
            #         "LastExitStatus" = 0;
            #         "Label" = "com.chaotic.server";
            #         ...
            #     };
            # The "PID" key is present (with an integer) when the job is
            # currently running, and absent when the job is loaded but not
            # running. The bare `launchctl list` (no label) uses the
            # "PID\tStatus\tLabel" format with "-" for stopped jobs, but
            # that format does NOT apply here.
            stdout = result.stdout or ""
            return re.search(r'"PID"\s*=\s*\d+\s*;', stdout) is not None
        else:
            return False
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired, OSError):
        return False


def wait_for_service_stop(timeout: int = 10) -> bool:
    """Poll until service stops or timeout. Returns True if stopped."""
    start = time.time()
    while time.time() - start < timeout:
        if not is_service_running():
            return True
        time.sleep(0.5)
    return False


def is_port_in_use(port: int, host: str = "127.0.0.1") -> bool:
    """Check if a port is already in use."""
    import socket
    check_host = "127.0.0.1" if host in ("0.0.0.0", "::") else host
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.settimeout(1)
            return s.connect_ex((check_host, port)) == 0
    except OSError:
        return False


def _server_url(port: int, host: str = "localhost", path: str = "/health") -> str:
    """Build a URL on the local server, normalizing wildcard binds and IPv6 hosts."""
    # Use localhost for wildcard binds (0.0.0.0/::) since they accept loopback
    check_host = "localhost" if host in ("0.0.0.0", "::") else host
    # Bracket IPv6 addresses for URL formatting
    if ":" in check_host and not check_host.startswith("["):
        check_host = f"[{check_host}]"
    return f"http://{check_host}:{port}{path}"


def _health_url(port: int, host: str = "localhost") -> str:
    """Build the /health URL."""
    return _server_url(port, host, "/health")


# How often health_check() polls (CHT-2000): every second of the interval
# could be a second of an upgrade's stopped window.
HEALTH_POLL_INTERVAL_SEC = 0.2


# A server that systemd has restarted this often, and that has died again,
# is not about to answer (CHT-2450).
_CRASHED_TOO_OFTEN = 3


def _crashes() -> int | None:
    """How often systemd has restarted the server since someone last started
    it, if it is down again now. None while it is starting once more: that
    start may be the good one."""
    if get_os() != "linux":
        return None
    try:
        shown = run_command(["systemctl", "--user", "show", SYSTEMD_SERVICE, "-p", "SubState", "-p", "NRestarts"],
                            check=False, timeout=5).stdout or ""
        said = dict(line.split("=", 1) for line in shown.splitlines() if "=" in line)
        return int(said.get("NRestarts") or 0) if said.get("SubState") in ("auto-restart", "failed") else None
    except (subprocess.TimeoutExpired, OSError, ValueError):
        return None


def health_check(port: int, timeout: int = 30, host: str = "localhost", already_running: bool = False) -> bool:
    """Poll the server health endpoint until it responds or timeout.

    `already_running`: nobody has just started it, so say what is being
    waited for, and do not wait for one that only keeps crashing."""
    import urllib.request
    import http.client

    url = _health_url(port, host)
    start = next_look = time.time()
    told = False
    crashes_before = None

    while time.time() - start < timeout:
        try:
            with urllib.request.urlopen(url, timeout=2) as response:
                if response.status == 200:
                    return True
        except (OSError, http.client.HTTPException):
            # URLError and the connection errors are OSErrors. A server
            # that drops the connection mid-response (starting, or behind
            # chaotic.socket after a failed start) raises from
            # getresponse() unwrapped (PR #520 review).
            pass
        if already_running:
            if not told:
                told = True
                console.print(f"The server does not answer. Giving it up to {esc(timeout)} seconds...")
            if time.time() >= next_look:
                crashes = _crashes()
                if crashes is not None:
                    # Those from before may have had another cause: it has
                    # to crash once more while this looks.
                    crashes_before = crashes if crashes_before is None else crashes_before
                    if crashes >= _CRASHED_TOO_OFTEN and crashes > crashes_before:
                        console.print("It keeps crashing, so there is no point in waiting.")
                        return False
                next_look = time.time() + 1
        time.sleep(HEALTH_POLL_INTERVAL_SEC)

    return False


def get_health(port: int, host: str = "localhost", timeout: int = 3) -> dict | None:
    """Single GET against /health -- unlike health_check(), does not poll
    or retry. Returns the parsed JSON body (status/db/version), or None if
    the server didn't respond at all (network error, non-200, bad JSON).

    Used by `chaotic system status` to distinguish process-alive (which
    is_service_running() already checks) from app-actually-works.
    """

    return _get_json(_health_url(port, host), timeout)


def get_remote_version(port: int, host: str = "localhost", timeout: int = 3) -> dict | None:
    """Single GET against /api/version (git sha, mcp_toolset_fingerprint,
    mcp_tool_count, ...), or None if the server didn't answer. Used by
    `system upgrade` to compare the MCP toolset before and after (CHT-1364).
    """
    return _get_json(_server_url(port, host, "/api/version"), timeout)


def _get_json(url: str, timeout: int) -> dict | None:
    import json
    import urllib.request
    import urllib.error

    try:
        with urllib.request.urlopen(url, timeout=timeout) as response:
            if response.status == 200:
                return json.loads(response.read().decode())
    except (urllib.error.URLError, TimeoutError, ConnectionRefusedError, ValueError):
        pass
    return None


def _mcp_reconnect_markup(before: dict | None, after: dict | None) -> str:
    """What to tell the operator about MCP clients after an upgrade (CHT-1364).

    MCP clients cache tools/list at connect time and the stateless /mcp
    transport hides a restart from them, so a changed toolset needs a
    reconnect. With /api/version from both before and after the upgrade
    this is a definite answer; without (server wasn't running, or an
    older server without the field) it can only be the general reminder.
    """
    before_fp = (before or {}).get("mcp_toolset_fingerprint")
    after_fp = (after or {}).get("mcp_toolset_fingerprint")
    if before_fp and after_fp:
        if before_fp == after_fp:
            return "[dim]MCP toolset unchanged; connected MCP clients need no action.[/dim]"
        return (
            f"[yellow]MCP toolset changed ({esc(before.get('mcp_tool_count'))} -> "
            f"{esc(after.get('mcp_tool_count'))} tools). MCP clients cache the toolset at connect "
            "time: remove and re-add connectors, or restart Claude Code sessions, so they "
            "see the new tools (docs/agents.md).[/yellow]"
        )
    return (
        "[dim]MCP clients cache the toolset at connect time. If this upgrade changed any "
        "tool, reconnect them (/api/version reports mcp_toolset_fingerprint; see "
        "docs/agents.md).[/dim]"
    )


def get_backup_path(timestamp: str | None = None) -> Path:
    """Get path for a backup file."""
    if timestamp is None:
        timestamp = time.strftime("%Y%m%d-%H%M%S", time.gmtime())
    return DATA_DIR / f"chaotic.db.backup-{timestamp}"


ATTACHMENTS_DIR_SETTING = "CHAOTIC_ATTACHMENTS_DIR"
# Every name the server reads the store from (app.config.Settings:
# AliasChoices on attachments_dir), in its order of preference;
# pydantic-settings matches them in any case (PR #689 review).
_ATTACHMENTS_DIR_NAMES = (ATTACHMENTS_DIR_SETTING, "ATTACHMENTS_DIR")


def _attachments_setting_in(env: dict) -> str | None:
    """The store `env` sets under any name the server reads it by, or
    None when it sets none of them."""
    for name in _ATTACHMENTS_DIR_NAMES:
        if name in env:  # the exact name first, as the server prefers it
            return env[name]
        for key, value in env.items():
            if str(key).upper() == name:
                return value
    return None


def _configured_attachments_dir() -> str:
    """CHAOTIC_ATTACHMENTS_DIR as the installed server sees it, or "" when
    nothing sets it (CHT-2062). Read where the server's environment comes
    from, in the order that wins there: the last systemd drop-in, then the
    service file (written from server.json's settings), then server.json
    itself when there is no service file to read, then backend/.env (the
    server's fallback for a variable its environment leaves unset)."""
    # systemd merges the unit and its drop-ins variable by variable (the
    # last drop-in winning); only then does the server choose among the
    # names, so merge first and choose once (PR #689 re-review).
    unit_env = _service_file_env()
    env = dict(unit_env) if unit_env is not None else dict(server_settings.valid_settings(load_server_json()))
    env.update({k: v for k, (v, _) in _dropin_env().items()})
    found = _attachments_setting_in(env)
    if found is not None:
        return found
    return _attachments_setting_in(_dotenv_settings()) or ""


def attachments_dir() -> Path:
    """The server's attachment blob store (CHT-1996): the directory
    CHAOTIC_ATTACHMENTS_DIR names when the installed server is configured
    with one (CHT-2062), else `attachments/` beside the database. A
    relative path is taken from `backend/`, the directory `just
    serve-prod` runs the server in, and `~` is expanded, as the server
    does (app.services.attachment_service.default_root)."""
    configured = _configured_attachments_dir()
    if configured:
        path = Path(configured).expanduser()
        if not path.is_absolute():
            path = PROJECT_DIR / "backend" / path
        return path.resolve()
    return DATABASE_PATH.parent / "attachments"


def attachments_backup_for(backup_path: Path) -> Path:
    """The attachments archive that goes with a database backup:
    `attachments.backup-<timestamp>.tar` beside it."""
    stamp = backup_path.name.removeprefix("chaotic.db.backup-")
    return backup_path.with_name(f"attachments.backup-{stamp}.tar")


_BLOB_SHARD = re.compile(r"[0-9a-f]{2}")
_BLOB_NAME = re.compile(r"[0-9a-f]{64}")


def _blob_member(name: str) -> tuple[str, str] | None:
    """(shard, sha256) when `name` is a blob's path in the store or in an
    attachments archive, `<sha256[:2]>/<sha256>`; None for anything else."""
    shard, sep, sha = name.partition("/")
    if sep and _BLOB_SHARD.fullmatch(shard) and _BLOB_NAME.fullmatch(sha) and sha[:2] == shard:
        return shard, sha
    return None


def backup_attachments(backup_path: Path, store: Path | None = None) -> Path | None:
    """Archive the blob store beside `backup_path` (attachments_backup_for);
    None when there is no store. Only blobs go in, never the store's
    `tmp/` uploads in progress.

    Taken after the database backup, so every row in that backup has its
    blob in the archive: an upload puts its blob in place before its row
    commits, and the sweep keeps a blob no row names for 30 days, so a
    blob is not deleted in between. A blob the sweep deletes while this
    runs was one no row named. `store` is attachments_dir() unless the
    caller resolved it already (so what it reports is what was read)."""
    store = attachments_dir() if store is None else store
    if not store.is_dir():
        return None
    target = attachments_backup_for(backup_path)
    partial = target.with_name(target.name + ".partial")
    try:
        with tarfile.open(partial, "w") as tar:
            for shard in sorted(store.iterdir()):
                if not (_BLOB_SHARD.fullmatch(shard.name) and shard.is_dir()):
                    continue
                for blob in sorted(shard.iterdir()):
                    name = f"{shard.name}/{blob.name}"
                    if _blob_member(name) is None or not blob.is_file() or blob.is_symlink():
                        continue
                    try:
                        tar.add(blob, arcname=name, recursive=False)
                    except FileNotFoundError:
                        continue  # swept since it was listed
        with open(partial, "rb") as f:
            os.fsync(f.fileno())
        os.replace(partial, target)
    except (OSError, tarfile.TarError) as e:
        partial.unlink(missing_ok=True)
        raise BackupError(f"Backing up the attachments failed: {e}") from e
    except BaseException:
        partial.unlink(missing_ok=True)
        raise
    return target


def restore_attachments(archive: Path, store: Path | None = None) -> tuple[int, int]:
    """Put the blobs in `archive` back into the store: each one missing
    there, or there at another size than the archive's (truncated or
    damaged on disk), checked against its sha256 name first. A blob
    already there at its size is taken to be the same bytes (its name is
    its hash) and is left alone, as is every blob not in the archive (one
    no row of the restored database names is an orphan the server's
    sweep deletes later). Returns (restored, skipped): skipped counts
    members that are not blobs or whose bytes do not match their name.
    Raises OSError or tarfile.TarError when the archive cannot be read.

    Each blob is written to `<store>/tmp/<random>.part` first and moved
    into place, so a restore that is killed leaves only `.part` files,
    which the server's sweep deletes once they are a day old. `store` is
    attachments_dir() unless the caller resolved it already."""
    store = attachments_dir() if store is None else store
    restored = skipped = 0
    with tarfile.open(archive, "r") as tar:
        for member in tar:
            parts = _blob_member(member.name)
            if parts is None or not member.isfile():
                skipped += 1
                continue
            shard, sha = parts
            final = store / shard / sha
            if final.is_file() and final.stat().st_size == member.size:
                continue
            source = tar.extractfile(member)
            if source is None:  # pragma: no cover -- a regular member always has a file
                skipped += 1
                continue
            final.parent.mkdir(parents=True, exist_ok=True)
            (store / "tmp").mkdir(parents=True, exist_ok=True)
            partial = store / "tmp" / f"{uuid.uuid4().hex}.part"
            digest = hashlib.sha256()
            try:
                with source, open(partial, "wb") as out:
                    for chunk in iter(lambda: source.read(1024 * 1024), b""):
                        digest.update(chunk)
                        out.write(chunk)
                    out.flush()
                    os.fsync(out.fileno())
                if digest.hexdigest() != sha:
                    partial.unlink(missing_ok=True)
                    skipped += 1
                    continue
                os.replace(partial, final)
            except BaseException:
                partial.unlink(missing_ok=True)
                raise
            restored += 1
    return restored, skipped


def _backup_stamp(backup_path: Path) -> str:
    """The backup as `--restore` is told to name it: by its timestamp, also
    because the `chaotic` that runs a printed command can be an older one
    than the upgrade that printed it (CHT-2445)."""
    return backup_path.name.removeprefix("chaotic.db.backup-")


def list_backups() -> list[Path]:
    """List all backup files, sorted newest first. Not what a kill cut off
    halfway (CHT-2397)."""
    if not DATA_DIR.exists():
        return []
    return sorted(
        (path for path in DATA_DIR.glob("chaotic.db.backup-*")
         if not path.name.endswith(_SQLITE_COMPANIONS) and not _cut_off(path)),
        key=lambda p: p.stat().st_mtime,
        reverse=True,
    )


# A backup has its own name only once it is whole. Until then it has this
# one, which no version of `system backup --list` takes for a backup.
_UNFINISHED_BACKUP = "chaotic.db.unfinished-backup-"
_SQLITE_COMPANIONS = ("-journal", "-wal", "-shm")


def _cut_off(backup_path: Path) -> bool:
    """A backup that a CLI from before CHT-2397, which wrote it under its
    final name, was killed over. Killed before the first write it is empty,
    which SQLite would take for a database with nothing in it. After that,
    the first page is still missing, as SQLite writes it last, and its
    journal is there. Nothing can be read from such a file."""
    try:
        if backup_path.stat().st_size == 0:
            return True
    except OSError:
        return False
    if not backup_path.with_name(backup_path.name + "-journal").exists():
        return False
    try:
        with open(backup_path, "rb") as f:
            return f.read(16) != b"SQLite format 3\0"
    except OSError:
        return False


def _clear_unfinished_backups() -> None:
    """Remove what killed backups left: they can be as big as the database.
    Only with UPGRADE_LOCK held, as every command that makes a backup does:
    without it, one of these could be another command's, being written."""
    cut_off = [path for path in DATA_DIR.glob("chaotic.db.backup-*")
               if not path.name.endswith(_SQLITE_COMPANIONS) and _cut_off(path)]
    leftovers = [*DATA_DIR.glob(f"{_UNFINISHED_BACKUP}*"), *DATA_DIR.glob("attachments.backup-*.tar.partial"), *cut_off,
                 *(path.with_name(path.name + "-journal") for path in cut_off)]
    for path in leftovers:
        try:
            path.unlink(missing_ok=True)
        except OSError:
            pass  # only disk space


def _new_backup_path() -> Path:
    """A name no backup has. They are named after the second they are made
    in, so a second one in the same second takes the next (CHT-2449): one
    may be all there is to go back to. An attachments archive counts too,
    or it would pass for this backup's."""
    now = int(time.time())
    while True:
        path = get_backup_path(time.strftime("%Y%m%d-%H%M%S", time.gmtime(now)))
        if not os.path.lexists(path) and not os.path.lexists(attachments_backup_for(path)):
            return path
        now += 1


def _sidecars(db_path: Path) -> list[Path]:
    """The WAL-mode companions of a SQLite file (`<db>-wal`, `<db>-shm`)."""
    return [db_path.with_name(db_path.name + suffix) for suffix in ("-wal", "-shm")]


class BackupError(RuntimeError):
    """create_backup could not produce a verified backup; the message says why."""


BACKUP_TIMEOUT = 60.0


def create_backup(timeout: float = BACKUP_TIMEOUT, attachments: bool = True,
                  store: Path | None = None) -> Path | None:
    """Create a backup of the database. Returns backup path or None if no db.

    With `attachments` (CHT-1996), the attachment blob store is archived
    beside it (backup_attachments); a failure there discards the database
    backup too, so a backup reported is a whole one. The upgrade passes
    False: it changes the schema, never the blobs, and archiving a large
    store on every upgrade would cost minutes and disk for nothing.

    Uses SQLite's online backup API rather than copying the file: the
    server runs the database in WAL mode, so committed rows can live in
    `chaotic.db-wal` until the next checkpoint, and a plain copy of
    `chaotic.db` taken while the server is up silently misses them
    (CHT-1207). The backup API reads through the WAL and produces a
    single self-contained, consistent file, whether or not the server is
    running. The result is verified with `PRAGMA quick_check` before it
    is reported as a backup.

    It gets its name last, once it and its archive are whole and on disk,
    so one that is cut off halfway is never listed (CHT-2397), and never
    the name of a backup that is there already (CHT-2449).

    Raises BackupError (never a bare sqlite3 error) when the source cannot
    be read, the copy fails verification, or the backup does not finish
    within `timeout` seconds. The last case exists because the backup API
    retries a locked source forever: a rollback-journal database held by an
    exclusive writer would otherwise hang this command with no output.
    """
    if not DATABASE_PATH.exists():
        return None

    _clear_unfinished_backups()
    backup_path = _new_backup_path()
    unfinished = backup_path.with_name(_UNFINISHED_BACKUP + _backup_stamp(backup_path))
    archive = None
    deadline = time.monotonic() + timeout

    def _check_deadline(_status, _remaining, _total):
        # Called after every backup step, including the BUSY retries.
        if time.monotonic() > deadline:
            raise TimeoutError(
                f"backup did not finish within {timeout:g}s: the database is locked by a writer"
            )

    try:
        src = sqlite3.connect(f"file:{DATABASE_PATH}?mode=ro", uri=True)
        try:
            dst = sqlite3.connect(unfinished)
            try:
                src.backup(dst, pages=256, progress=_check_deadline, sleep=0.05)
                # The copy inherits the WAL flag from the live file; flip the
                # backup to a rollback journal so it is one self-contained
                # file that never grows -wal/-shm sidecars of its own.
                dst.execute("PRAGMA journal_mode=DELETE")
                ok = dst.execute("PRAGMA quick_check").fetchone()[0] == "ok"
            finally:
                dst.close()
        finally:
            src.close()
        if not ok:
            raise BackupError("Backup failed verification (PRAGMA quick_check) and was discarded")
        with open(unfinished, "rb") as f:
            os.fsync(f.fileno())
        if attachments:
            archive = backup_attachments(backup_path, store)
        os.replace(unfinished, backup_path)
    except BaseException as e:
        # Never leave a half-written backup behind.
        for path in (unfinished, *([archive] if archive else []), *(unfinished.with_name(unfinished.name + end) for end in _SQLITE_COMPANIONS)):
            path.unlink(missing_ok=True)
        if isinstance(e, (sqlite3.Error, TimeoutError, OSError)):
            raise BackupError(f"Backup failed: {e}") from e
        raise
    _fsync_dir(DATA_DIR)
    return backup_path


def database_in_use(port: int | None = None, host: str = "127.0.0.1") -> bool:
    """True if something that could hold the database open is still running:
    the managed service, or (when a port is given) any process on the port.
    The port check matters because the CHT-1363 failure is precisely a
    process the service unit does not own answering the port."""
    if is_service_running():
        return True
    # Connecting to our own listening socket would start the server
    # against the database (PR #510 review): the socket being up is answer
    # enough.
    if _socket_active():
        return True
    return port is not None and is_port_in_use(port, host)


def restore_backup(backup_path: Path, port: int | None = None, host: str = "127.0.0.1") -> bool:
    """Restore database from a backup. Returns True on success.

    A backup made by create_backup is a single self-contained file, so
    restoring is a copy -- but the live database's `-wal`/`-shm` sidecars
    belong to the file being replaced, and a stale WAL left next to the
    restored file would be replayed onto it at the next open (CHT-1207).
    They are removed first.

    Refuses (returns False, says why) while the service or, if `port` is
    given, anything on that port is still running: overwriting a database
    under a live connection loses the restore at best and corrupts the file
    at worst. Callers stop the server first and pass the port so a process
    the service unit could not stop is caught too.
    """
    if not backup_path.exists():
        return False
    if database_in_use(port, host):
        console.print(
            "[red]Refusing to restore: something is still running against the database"
            + (f" (port {esc(port)} is in use)" if port is not None and is_port_in_use(port, host) else "")
            + ". Stop it first.[/red]"
        )
        return False

    holder = _database_lock_holder(DATABASE_PATH)
    if holder:
        console.print(
            f"[red]Refusing to restore: {esc(holder)}. Some process the service manager does not "
            "know about still has the database open; stop it first.[/red]"
        )
        return False

    # Copy beside the database, then rename over it: a copy that fails
    # partway (a full disk is the likely case right after a failed
    # migration) leaves the live file exactly as it was (PR #374 review).
    staging = DATABASE_PATH.with_name(DATABASE_PATH.name + ".restoring")
    wal = _sidecars(DATABASE_PATH)[0]
    try:
        shutil.copy2(backup_path, staging)
        with open(staging, "rb") as f:
            os.fsync(f.fileno())
        damage = _damage(staging)
        if damage or _cut_off(backup_path):
            # Better the database that is there than one nothing can read.
            staging.unlink(missing_ok=True)
            console.print(f"[red]Refusing to restore {esc(backup_path.name)}: this backup is damaged or was cut off "
                          f"halfway{esc(f' ({damage})' if damage else '')}. Your database was not touched. "
                          "'chaotic system backup --list' shows the other backups.[/red]")
            return False
        # The sidecars belong to the file being replaced, and a WAL replayed
        # onto the restored one would undo the restore. Remove them (durably)
        # BEFORE the rename, so there is no moment, crash included, in which
        # the restored file sits next to the old WAL (CHT-1696).
        for sidecar in _sidecars(DATABASE_PATH):
            sidecar.unlink(missing_ok=True)
        _fsync_dir(DATABASE_PATH.parent)
        if wal.exists() and wal.stat().st_size > 0:
            raise OSError(f"{wal.name} is still there after removing it")
        os.replace(staging, DATABASE_PATH)
        _fsync_dir(DATABASE_PATH.parent)
        # What is there now was chosen: no later repair may replace it.
        upgrade_journal.not_served_file().unlink(missing_ok=True)
    except OSError as e:
        staging.unlink(missing_ok=True)
        console.print(f"[red]Could not restore {esc(backup_path.name)}: {esc(e)}. "
                      f"The database file {esc(DATABASE_PATH)} was not replaced.[/red]")
        return False
    return True


def _damage(db_path: Path) -> str | None:
    """What SQLite finds wrong with a database file that nothing has open,
    or None. Leaves no -wal or -shm beside it."""
    try:
        with contextlib.closing(sqlite3.connect(f"{db_path.as_uri()}?mode=ro&immutable=1", uri=True)) as conn:
            found = conn.execute("PRAGMA quick_check(1)").fetchone()[0]
    except sqlite3.Error as e:
        return str(e)
    return None if found == "ok" else str(found)


def _fsync_dir(directory: Path) -> None:
    """Make a rename in `directory` durable: without this a power loss
    right after os.replace can bring back the old file. Best effort (not
    every platform can open a directory for fsync)."""
    try:
        fd = os.open(directory, os.O_RDONLY)
    except OSError:
        return
    try:
        os.fsync(fd)
    except OSError:
        pass
    finally:
        os.close(fd)


RESTORE_LOCK_TIMEOUT = 2.0


def _database_lock_holder(db_path: Path, timeout: float = RESTORE_LOCK_TIMEOUT) -> str | None:
    """None if no other connection is using the database, else what was
    found. The second guard before a restore (PR #374 review, H1): the
    service and port checks cannot see a process like an orphaned `oxyde
    migrate`, but SQLite's own locks can. Takes an exclusive write lock,
    which catches any writer, and in WAL mode a truncating checkpoint,
    which catches a reader with a read transaction open. A connection
    that is open but idle holds no lock and is NOT caught; the real
    protection for such a process is that the restore replaces the file
    with os.replace instead of writing into it. Errors other than "locked/busy"
    (say, a file that is no longer a database) do not block: replacing
    that file is the point of a restore."""
    if not db_path.exists():
        return None
    try:
        conn = sqlite3.connect(f"{db_path.as_uri()}?mode=rw", uri=True, timeout=timeout,
                               isolation_level=None)
    except sqlite3.Error:
        return None
    try:
        conn.execute("BEGIN EXCLUSIVE")
        conn.execute("ROLLBACK")
        mode = (conn.execute("PRAGMA journal_mode").fetchone() or [""])[0]
        if str(mode).lower() == "wal":
            busy = (conn.execute("PRAGMA wal_checkpoint(TRUNCATE)").fetchone() or [0])[0]
            if busy:
                return "another connection is still reading the database (WAL checkpoint busy)"
        return None
    except sqlite3.OperationalError as e:
        text = str(e).lower()
        if "locked" in text or "busy" in text:
            return f"the database is locked ({e})"
        return None
    except sqlite3.Error:
        return None
    finally:
        conn.close()


def cleanup_old_backups(keep: int = MAX_BACKUPS):
    """Remove old backups, keeping only the most recent N.

    This is best-effort cleanup - individual file deletion failures
    (permissions, file in use, etc.) are silently ignored.
    """
    needed = upgrade_journal.backups_needed()
    for old_backup in list_backups()[keep:]:
        if old_backup in needed:
            continue  # it may be the only way back (CHT-2369)
        for path in (old_backup, attachments_backup_for(old_backup)):
            try:
                path.unlink(missing_ok=True)
            except OSError:
                pass  # Best-effort cleanup, ignore failures


def get_current_version() -> str | None:
    """Get the current installed version from git."""
    if not is_server_installed():
        return None
    try:
        result = run_command(
            ["git", "describe", "--tags", "--always"],
            cwd=SERVER_DIR,
            check=False,
        )
        if result.returncode == 0:
            return result.stdout.strip()
    except subprocess.CalledProcessError:
        pass
    return None


def get_current_commit() -> str | None:
    """Get the current commit hash."""
    if not is_server_installed():
        return None
    try:
        result = run_command(
            ["git", "rev-parse", "HEAD"],
            cwd=SERVER_DIR,
            check=False,
        )
        if result.returncode == 0:
            return result.stdout.strip()
    except subprocess.CalledProcessError:
        pass
    return None


def fetch_updates() -> bool:
    """Fetch updates from remote. Returns True on success."""
    try:
        run_command(["git", "fetch", "--tags"], cwd=SERVER_DIR, timeout=120)
        return True
    except subprocess.CalledProcessError:
        return False


def get_latest_version() -> str | None:
    """Get the latest version tag from remote."""
    try:
        result = run_command(
            ["git", "describe", "--tags", "--abbrev=0", "origin/main"],
            cwd=SERVER_DIR,
            check=False,
        )
        if result.returncode == 0:
            return result.stdout.strip()
    except subprocess.CalledProcessError:
        pass
    return None


def _git_query(args: list[str]) -> subprocess.CompletedProcess | None:
    """Run a read-only git query in the server checkout; None if git itself
    could not run (missing binary, timeout). A non-zero exit is returned to
    the caller to interpret, since for `merge-base --is-ancestor` it is an
    answer, not an error."""
    try:
        return run_command(["git", *args], cwd=SERVER_DIR, check=False)
    except (subprocess.TimeoutExpired, OSError):
        return None


def resolve_commit(ref: str) -> str | None:
    """Full sha a tag/branch/commit ref points at, or None if it does not resolve."""
    result = _git_query(["rev-parse", "--verify", "--quiet", f"{ref}^{{commit}}"])
    if result is None or result.returncode != 0:
        return None
    return result.stdout.strip() or None


def is_ancestor(older: str, newer: str) -> bool | None:
    """True if `older` is an ancestor of (or equal to) `newer`, False if not,
    None if git could not answer (unknown ref, corrupt checkout, no git)."""
    result = _git_query(["merge-base", "--is-ancestor", older, newer])
    if result is None or result.returncode not in (0, 1):
        return None
    return result.returncode == 0


def describe_commit(sha: str) -> str:
    """`abc1234 (2026-07-24)` -- short sha and commit date, for messages."""
    result = _git_query(["log", "-1", "--format=%h (%cs)", sha])
    if result is None or result.returncode != 0 or not result.stdout.strip():
        return sha[:7]
    return result.stdout.strip()


def upgrade_direction(current_commit: str | None, target_commit: str) -> str:
    """Where an upgrade from `current_commit` to `target_commit` would move
    the server: "same", "forward" (target descends from current), "backward"
    (target is an ancestor of current -- a downgrade), "diverged" (neither),
    or "unknown" when the current commit could not be determined or git
    could not answer the ancestry question (CHT-1357).
    """
    if current_commit is None:
        return "unknown"
    if current_commit == target_commit:
        return "same"
    forward = is_ancestor(current_commit, target_commit)
    if forward is None:
        return "unknown"
    if forward:
        return "forward"
    backward = is_ancestor(target_commit, current_commit)
    if backward is None:
        return "unknown"
    if backward:
        return "backward"
    return "diverged"


# /health has reported git_sha since 4a9db89 (2026-07-11). Anything shorter
# than a short sha is not one.
_MIN_SHA_PREFIX = 7


def verify_deployed_commit(
    port: int, expected_sha: str, host: str = "localhost", timeout: int = 30,
) -> tuple[bool | None, str | None]:
    """Poll /health until the process answering the port reports the commit
    we just checked out (CHT-1363). health_check() only proves that
    SOMETHING answers; if start_service() failed while an old process
    still held the port, the old code would pass it. /health reports the
    short sha, so compare by prefix. Returns (verdict, last sha seen):
    True when it matched, False when the port kept reporting a DIFFERENT
    commit, None when nothing on the port ever reported a usable sha (a
    server older than 4a9db89, or a git-less host reporting "unknown"), in
    which case the caller can only warn -- a missing sha proves nothing
    about which process answered.

    Polls rather than failing on the first mismatch: during a restart the
    old process may answer briefly before the new one binds.
    """
    start = time.time()
    served = None
    saw_sha = False
    while True:
        body = get_health(port, host=host)
        sha = (body or {}).get("git_sha") or None
        if isinstance(sha, str) and len(sha) >= _MIN_SHA_PREFIX and sha != "unknown":
            served = sha
            saw_sha = True
            if expected_sha.startswith(sha) or sha.startswith(expected_sha):
                return True, sha
        if time.time() - start >= timeout:
            return (False if saw_sha else None), served
        time.sleep(1)


def checkout_version(version: str, force: bool = False) -> tuple[bool, str]:
    """Checkout a specific version (tag, branch, or commit).

    Returns (success, error_message). When force=True, uses git reset --hard
    to handle dirty working trees (e.g. lock files modified by uv sync).
    """
    try:
        if force:
            # For upgrades: reset hard to handle dirty state from uv sync etc.
            # own_group: one that outlives this command keeps the upgrade
            # lock, so no second one runs beside it.
            run_command(["git", "reset", "--hard", version], cwd=SERVER_DIR, own_group=True)
            upgrade_journal.remove_leftover_migrations(version)
        else:
            run_command(["git", "checkout", version], cwd=SERVER_DIR)
        return True, ""
    except subprocess.CalledProcessError as e:
        return False, (e.stderr or e.stdout or "Unknown error").strip()
    except subprocess.TimeoutExpired:
        return False, "git timed out"
    except OSError as e:
        return False, str(e)


CLI_TOOL_NAME = "chaotic-cli"
# The importable packages the CLI wheel ships (cli/pyproject.toml's
# [tool.hatch.build.targets.wheel] packages), each under cli/src/.
CLI_PACKAGES = ("cli", "chaotic_mcp_tools")


def _python_running_the_tool() -> str | None:
    """The interpreter that the installed CLI, if that is what runs this,
    was put on. None from a checkout's own environment."""
    if not (Path(sys.prefix) / "uv-receipt.toml").is_file():
        return None
    return getattr(sys, "_base_executable", None)


def reinstall_cli(low_priority: bool = False) -> tuple[bool, str]:
    """Reinstall the CLI binary from the server repo so it picks up new code,
    then check that it did.

    `--reinstall-package` forces uv to rebuild the CLI from the checkout
    (it implies `--refresh-package`). Without it uv may reuse a wheel it
    cached for the same name and version, built from an earlier commit:
    prod deploys main by sha between CLI releases, so the version string
    usually does not change, and prod once got a CLI with no
    `system config` after an upgrade that included it (CHT-1675).
    Dependencies are left alone; only the CLI itself is rebuilt.

    `low_priority` runs the build under `nice` (when there is one): after
    an upgrade's start it shares the CPU with a server answering the
    requests that queued through the window (CHT-2000).

    uv is told to keep the Python the tool is on. Left to choose, it may
    prefer another, such as the one it has just downloaded for the backend,
    and then deletes the whole environment under this very process, which
    fails at its next import (CHT-2422). If the new CLI cannot use that
    Python, uv chooses after all.
    """
    cli_dir = PROJECT_DIR / "cli"
    nice = shutil.which("nice") if low_priority else None
    python = _python_running_the_tool()

    def install(*options: str) -> None:
        run_command(
            [*([nice, "-n", "10"] if nice else []),
             "uv", "tool", "install", "--force", "--reinstall-package", CLI_TOOL_NAME, *options, str(cli_dir)],
            cwd=PROJECT_DIR,
            timeout=120,
            own_group=True,
        )

    try:
        try:
            install(*(["--python", python] if python else []))
        except subprocess.CalledProcessError:
            if not python:
                raise
            install()
    except subprocess.CalledProcessError as e:
        return False, f"CLI reinstall failed:\n{_command_output(e)}"
    except subprocess.TimeoutExpired:
        return False, "CLI reinstall timed out"
    except OSError as e:  # e.g. uv not on this shell's PATH
        return False, f"CLI reinstall failed: {e}"
    return verify_installed_cli(cli_dir)


def path_cli_warning() -> str | None:
    """A warning when the `chaotic` this shell's PATH finds is not the uv
    tool just installed and verified (CHT-1695): a pipx install, an active
    virtualenv or an older entry earlier on PATH would run other code.
    None when it is the tool's, or when the check cannot tell: it is
    best-effort, so any error is silence, never a failure."""
    try:
        return _path_cli_warning()
    except Exception:  # noqa: BLE001 -- a warning must never fail an install
        return None


def _path_cli_warning() -> str | None:
    bin_dir = run_command(["uv", "tool", "dir", "--bin"], timeout=30).stdout.strip()
    if not bin_dir:
        return None
    tool_exe = Path(bin_dir) / "chaotic"
    found = shutil.which("chaotic")
    if found is not None and (
            Path(found).parent.resolve() == Path(bin_dir).resolve()
            or Path(found).resolve() == tool_exe.resolve()):
        return None
    if found is None and os.environ.get("SUDO_USER"):
        # Under sudo, secure_path leaves out the bin dir uv just used, so
        # the problem is running under sudo, not this PATH (review L4).
        # Only when nothing is found (review M2): plain root takes the
        # ordinary advice, and so does a shadowing venv or pipx install.
        # "installed as root": under `sudo -E` uv writes root-owned files
        # into the invoking user's own bin dir instead (review L6).
        return (f"This ran under sudo, so `chaotic` was installed as root, at {tool_exe}; "
                f"sudo's secure_path does not include {bin_dir}, and the installed files are "
                "owned by root. Run `chaotic system` commands as the user that owns this "
                "install, without sudo.")
    if found is None:
        return (f"`chaotic` is not on this shell's PATH; the CLI just installed is at {tool_exe}. "
                f"Add {bin_dir} to PATH: `uv tool update-shell` does that for new shells, "
                "so open a new one afterwards.")
    shadow = (f"`chaotic` on this shell's PATH is {found}, not the CLI just installed at "
              f"{tool_exe}, so running `chaotic` runs that other install.")
    venv = os.environ.get("VIRTUAL_ENV")
    if venv and Path(found).resolve().is_relative_to(Path(venv).resolve()):
        return (f"{shadow} A virtualenv is active ({venv}): `deactivate` it to use the "
                "installed CLI, or ignore this if that virtualenv is the one you meant to run.")
    if "pipx" in Path(found).resolve().parts or "pipx" in Path(found).parts:
        return (f"{shadow} It looks like a pipx install: remove it with "
                f"`pipx uninstall {CLI_TOOL_NAME}`.")
    return (f"{shadow} Remove the other install, or put {bin_dir} first on PATH "
            "(a PATH change reaches new shells only).")


def _installed_cli_dirs() -> dict[str, Path] | None:
    """Where the installed `chaotic` tool imports each CLI package from,
    asked of the tool's own interpreter (-I: not from the cwd or
    PYTHONPATH). None if that cannot be determined."""
    try:
        tool_dir = run_command(["uv", "tool", "dir"], timeout=30).stdout.strip()
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired, OSError):
        return None
    python = Path(tool_dir) / CLI_TOOL_NAME / "bin" / "python"
    script = (
        "import importlib, pathlib\n"
        f"for name in {CLI_PACKAGES!r}:\n"
        "    print(name, pathlib.Path(importlib.import_module(name).__file__).parent)\n"
    )
    try:
        result = run_command([str(python), "-I", "-c", script], timeout=30)
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired, OSError):
        return None
    dirs = {}
    for line in (result.stdout or "").splitlines():
        name, _, path = line.partition(" ")
        if name in CLI_PACKAGES and path:
            dirs[name] = Path(path)
    return dirs if set(dirs) == set(CLI_PACKAGES) else None


def _git_ignored(repo_dir: Path, paths: list[Path]) -> set[Path]:
    """The subset of `paths` git ignores (hatch builds the wheel without
    them). Empty if git cannot say, so every file is compared."""
    if not paths:
        return set()
    try:
        # --no-index: hatch excludes by pattern, tracked or not, so a
        # committed file that matches an ignore pattern is excluded too.
        result = run_command(["git", "check-ignore", "--no-index", "--", *map(str, paths)], cwd=repo_dir,
                             check=False, timeout=30)
    except (subprocess.TimeoutExpired, OSError):
        return set()
    if result.returncode != 0 or not isinstance(result.stdout, str):
        return set()  # 1: nothing ignored; anything else: git could not tell
    return {Path(line) if Path(line).is_absolute() else repo_dir / line
            for line in result.stdout.splitlines() if line}


def verify_installed_cli(cli_dir: Path) -> tuple[bool, str]:
    """Check that the installed CLI is the checkout's code (CHT-1675):
    every .py file of each package under cli/src must be in the installed
    package with the same bytes. Returns (ok, message); a mismatch names
    the files and the command that fixes it."""
    fix = f"Reinstall it by hand: uv tool install --force --reinstall {cli_dir}"
    installed = _installed_cli_dirs()
    if installed is None:
        return False, (
            f"CLI reinstall could not be verified: could not find where the installed "
            f"{CLI_TOOL_NAME} tool imports its code from. {fix}"
        )
    differing = []
    for name in CLI_PACKAGES:
        source_root = cli_dir / "src" / name
        sources = sorted(source_root.rglob("*.py"))
        ignored = _git_ignored(cli_dir, sources)
        for source in sources:
            if source in ignored:
                continue  # hatch leaves gitignored files out of the wheel
            rel = source.relative_to(source_root)
            target = installed[name] / rel
            try:
                same = target.read_bytes() == source.read_bytes()
            except OSError:
                same = False
            if not same:
                differing.append(f"{name}/{rel.as_posix()}")
    if differing:
        shown = ", ".join(differing[:5]) + (f" and {len(differing) - 5} more" if len(differing) > 5 else "")
        return False, (
            f"CLI reinstall did not take: the installed CLI differs from the checkout in "
            f"{shown}. {fix}. If that does not help, check whether those files are left "
            f"out of the wheel (cli/pyproject.toml's hatch build targets)."
        )
    return True, "CLI reinstalled (verified against the checkout)"


# What the server's environment is built from. The CLI's own environment
# is the uv tool, which reinstall_cli rebuilds; cli/.venv and e2e/.venv
# are development environments the server never imports. cli/pyproject.toml
# is cheap insurance: the backend lock records the editable cli
# dependency's requirements from it.
SERVER_DEPENDENCY_FILES = ("backend/uv.lock", "backend/pyproject.toml", "cli/pyproject.toml")


def _server_dependencies_unchanged(abandoned_commit: str) -> bool:
    """True only when git says the server's dependency files are the same
    in the abandoned commit and the checkout (HEAD). Anything else,
    including git failing, means re-sync."""
    try:
        result = run_command(
            ["git", "diff", "--quiet", abandoned_commit, "HEAD", "--", *SERVER_DEPENDENCY_FILES],
            cwd=PROJECT_DIR, check=False, timeout=30,
        )
    except (subprocess.TimeoutExpired, OSError):
        return False
    return result.returncode == 0


def resync_checkout(reinstall: bool = True, abandoned_commit: str | None = None) -> tuple[bool, str]:
    """Bring the environments back in line with the code now checked out
    (CHT-1694): the server's venv (`just sync-backend`), skipped when
    `abandoned_commit` and HEAD have the same SERVER_DEPENDENCY_FILES, and
    (if `reinstall`) the verified CLI reinstall, with the same
    process-group handling and timeouts as the upgrade's own. Returns
    (success, message). Used by a rollback, after the upgrade had already
    synced the venvs for the commit it abandoned."""
    if abandoned_commit and _server_dependencies_unchanged(abandoned_commit):
        synced = "Server dependencies unchanged between the two versions; not re-synced"
    else:
        try:
            run_command(["just", "sync-backend"], cwd=PROJECT_DIR, timeout=300, own_group=True)
        except subprocess.CalledProcessError as e:
            return False, f"Dependency sync failed:\n{_command_output(e)}"
        except subprocess.TimeoutExpired:
            return False, "Dependency sync timed out"
        except OSError as e:  # e.g. just not on this shell's PATH
            return False, f"Dependency sync failed: {e}"
        synced = "Server dependencies synced"
    if not reinstall:
        return True, synced
    ok, message = reinstall_cli()
    if ok:
        try:
            _print_path_cli_warning()
        except KeyboardInterrupt:
            # Skips only the warning: the reinstall has already verified,
            # and a rollback reporting it as failed would be wrong.
            pass
    return ok, f"{synced}; {message}" if ok else message


# Tables every Chaotic database has had since before migrations: a
# database without them predates nothing, so --fake-initial would only
# record a schema that is not there (PR #659 review).
_APP_TABLES = ("users", "issues")


def _has_app_tables(db_path: Path) -> bool | None:
    """Does the database hold Chaotic's own tables? None when unreadable."""
    if not db_path.exists():
        return False
    try:
        conn = sqlite3.connect(f"{db_path.resolve().as_uri()}?mode=ro", uri=True, timeout=2)
    except sqlite3.Error:
        return None
    try:
        names = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
        return all(t in names for t in _APP_TABLES)
    except sqlite3.Error:
        return None
    finally:
        conn.close()


def _fake_initial_blocker(db_path: Path) -> str | None:
    """Why --fake-initial must not run on this database, or None when it
    may: only a readable database that has Chaotic's tables and no
    migration records predates migrations (CHT-2263)."""
    recorded = _recorded_migration_count(db_path)
    if recorded != 0:
        return _fake_initial_refused(recorded)
    tables = _has_app_tables(db_path)
    if tables is None:
        return _fake_initial_refused(None)
    if not tables:
        return (
            f"Refusing --fake-initial: {db_path} has no Chaotic tables, so there is no "
            "pre-migration schema to mark as applied; faking 0001 would leave a database that "
            "neither starts nor migrates. Run `chaotic system upgrade` without --fake-initial."
        )
    return None


def _recorded_migration_count(db_path: Path) -> int | None:
    """How many migrations the database at `db_path` has recorded: 0 when
    the file or its oxyde_migrations table does not exist, None when it
    cannot be read (CHT-2263)."""
    if not db_path.exists():
        return 0
    try:
        conn = sqlite3.connect(f"{db_path.resolve().as_uri()}?mode=ro", uri=True, timeout=2)
    except sqlite3.Error:
        return None
    try:
        found = conn.execute(
            "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'oxyde_migrations'"
        ).fetchone()
        if not found:
            return 0
        return conn.execute("SELECT count(*) FROM oxyde_migrations").fetchone()[0]
    except sqlite3.Error:
        return None
    finally:
        conn.close()


def _showmigrations_command() -> str:
    """The exact command that lists this server's recorded migrations."""
    return (
        f"cd {shlex.quote(str(PROJECT_DIR / 'backend'))} && "
        f"DATABASE_URL={shlex.quote(f'sqlite+aiosqlite:///{DATABASE_PATH}')} "
        "uv run --frozen oxyde showmigrations"
    )


def _pending_migrations(output: str) -> list[str]:
    """The names under oxyde's "Found N pending migration(s):" list."""
    names, listing = [], False
    for line in output.splitlines():
        if re.match(r"\s*Found \d+ pending migration", line):
            listing = True
            continue
        if listing:
            m = re.match(r"\s*-\s+(\S+)", line)
            if m:
                names.append(m.group(1))
            elif line.strip():
                break
    return names


def _fake_initial_refused(recorded: int | None) -> str:
    """Why --fake-initial must not run on a database that has recorded
    migrations, or whose records can't be read (CHT-2263)."""
    if recorded is None:
        why = f"Could not read the migration records in {DATABASE_PATH}"
    else:
        why = f"{DATABASE_PATH} already has {recorded} recorded migration(s)"
    return (
        f"Refusing --fake-initial: {why}.\n"
        "--fake-initial is only for a database that predates migrations and has no records. "
        "On a database with records, `oxyde migrate 0001_initial --fake` would fake-roll back "
        "and delete every record after 0001.\n"
        "If a plain `chaotic system upgrade` failed with \"already exists\", follow that "
        "failure's message instead. See which migrations are recorded with:\n"
        f"  {_showmigrations_command()}"
    )


def _aborted_when_done(error: subprocess.CalledProcessError) -> bool:
    """`oxyde migrate` died of SIGABRT with nothing left to migrate: on a
    busy machine one of its native threads can outlast Python and take the
    process down after all the work is done and recorded (CHT-2381)."""
    if error.returncode not in (-signal.SIGABRT, 128 + signal.SIGABRT):
        return False
    applied = auto_upgrade._applied_migrations()
    wanted = {path.stem for path in (PROJECT_DIR / auto_upgrade.MIGRATIONS).glob("[0-9]*.py")}
    return applied is not None and bool(wanted) and wanted <= applied


def run_migrations(
    fake_initial: bool = False, progress: dict | None = None, reinstall: bool = True,
) -> tuple[bool, str]:
    """Sync dependencies, reinstall the CLI and run pending database
    migrations using Oxyde. Returns (success, message).

    `reinstall=False` leaves the CLI alone: the upgrade reinstalls it
    after the new server is up, since the server does not need it and it
    took seconds of the stopped window (CHT-2000).

    `progress["cli_reinstall_started"]` is set to True just before the CLI
    reinstall, and `progress["cli_installed"]` once it and its
    verification succeeded, then `progress["cli_path_warning"]` to
    path_cli_warning()'s result. `progress["migrate_started"]` is set to
    True just before the first
    command that can write to the database runs, so a caller can tell
    "the database was never touched" from "it may be partially migrated"
    whether this returns or is interrupted (CHT-1477).
    """
    if progress is None:
        progress = {}
    progress["migrate_started"] = False
    progress["cli_reinstall_started"] = False
    progress["cli_installed"] = False
    progress["cli_path_warning"] = None
    backend_dir = PROJECT_DIR / "backend"
    # Point Oxyde at the same database file the running server opens
    # (set by the systemd unit / launchd plist). Without this, oxyde_config.py
    # would default to backend/chaotic.db while the server reads
    # ~/.chaotic/data/chaotic.db, and migrations would land in the wrong DB.
    migration_env = dict(os.environ)
    migration_env["DATABASE_URL"] = f"sqlite+aiosqlite:///{DATABASE_PATH}"
    if fake_initial:
        # Faking 0001 on a database with later records rolls them all
        # back, and on one with no tables records a schema that is not
        # there (CHT-2263): only a pre-migration database may take it.
        blocker = _fake_initial_blocker(DATABASE_PATH)
        if blocker:
            return False, blocker
    try:
        # Sync dependencies first (may download packages)
        run_command(["just", "sync"], cwd=PROJECT_DIR, timeout=300, own_group=True)

        # Reinstall CLI binary so it picks up code changes
        if reinstall:
            ok, msg = _reinstall_cli_tracked(progress)
            if not ok:
                return ok, msg

        # If user specified --fake-initial, mark the initial schema migration
        # as applied without running it (for pre-Oxyde databases)
        progress["migrate_started"] = True
        auto_upgrade.phase("updating the database", blame=True)
        if fake_initial:
            run_command(
                ["uv", "run", "--frozen", "oxyde", "migrate", "0001_initial", "--fake"],
                cwd=backend_dir,
                timeout=30,
                env=migration_env,
                own_group=True,
            )

        # Run Oxyde migrations. --frozen (here and above): use the env
        # `just sync` just built from the committed uv.lock; a plain
        # `uv run` would re-resolve and rewrite a stale lock (CHT-1201).
        result = run_command(
            ["uv", "run", "--frozen", "oxyde", "migrate"],
            cwd=backend_dir,
            timeout=120,
            env=migration_env,
            own_group=True,
        )
        # What oxyde printed: the migrations it applied, and anything a
        # migration reports as it runs (0021 lists the dead API keys it
        # deletes, CHT-1537), so it stays in the upgrade's output.
        output = result.stdout.strip() if isinstance(result.stdout, str) else ""
        return True, "Migrations applied" + (f"\n{output}" if output else "")
    except subprocess.TimeoutExpired:
        if progress["migrate_started"]:
            return False, "Migration timed out (the migration process was stopped)"
        return False, "Dependency sync timed out"
    except OSError as e:  # e.g. just or uv not on this shell's PATH
        return False, f"Could not run a command: {e}"
    except subprocess.CalledProcessError as e:
        output = (e.stderr or "") + (e.stdout or "")
        if progress["migrate_started"] and _aborted_when_done(e):
            applied = (e.stdout or "").strip() if isinstance(e.stdout, str) else ""
            return True, "Migrations applied" + (f"\n{applied}" if applied else "")
        # SQLite says "duplicate column name" for a column that exists,
        # the same case as a table or index (CHT-2263 loop).
        if "already exists" in output or "duplicate column name" in output:
            if fake_initial:
                return False, (
                    "Migration failed even after --fake-initial: a migration beyond 0001_initial "
                    "is creating a table, index or column that already exists.\n"
                    f"{_command_output(e)}\n"
                    "Manual intervention required. See which migrations are recorded with:\n"
                    f"  {_showmigrations_command()}"
                )
            if _fake_initial_blocker(DATABASE_PATH) is None:
                return False, (
                    "Migration failed: tables already exist.\n"
                    "This usually means the database predates the Oxyde migration system.\n"
                    "To fix, re-run with --fake-initial:\n"
                    "  chaotic system upgrade --fake-initial --yes"
                )
            # Records exist, so the database is not pre-Oxyde: a migration
            # past them is creating something already there (CHT-2263).
            # Never offer --fake-initial here; it would delete the records.
            pending = _pending_migrations(output)
            if len(pending) == 1:
                which = f"The migration that failed is {pending[0]}. "
            elif pending:
                which = (
                    f"Oxyde was applying {', '.join(pending)}, in that order; the failing one is "
                    "the first that the command below does not list as applied. "
                )
            else:
                which = "Find the migration that creates the object named above in backend/migrations. "
            recorded = _recorded_migration_count(DATABASE_PATH)
            state = (
                "The database already has recorded migrations, so do not use --fake-initial: it "
                "would delete them. " if recorded
                else "Its migration records could not be read, so do not use --fake-initial. "
                if recorded is None
                else "It has no Chaotic tables to mark as applied, so --fake-initial would not help. "
            )
            return False, (
                "Migration failed: a migration is creating a table, index or column that already exists.\n"
                f"{_command_output(e)}\n"
                f"{state}{which}Compare that migration with the database's schema. "
                "See which migrations are recorded with:\n"
                f"  {_showmigrations_command()}"
            )
        return False, f"Migration failed:\n{_command_output(e)}"


# How the backend's migration fix (backend/app/oxyde_fixes/
# atomic_migration_record.py) ends the error for a migration that ran but
# lost its record, and the recovery command it gives (CHT-1473).
_UNRECORDED_MIGRATION = "(CHT-1473)"
_RECORD_ADVICE = re.compile(
    r" (?:Check the schema against it, and once it checks out, record it with|Record it again with): "
    r".*? --fake (\(CHT-1473\)\.)",
    re.DOTALL,
)


def _without_record_advice(message: str) -> str:
    """The migration error without its `oxyde migrate X --fake` command,
    for when the upgrade restores the database backup (see upgrade)."""
    return _RECORD_ADVICE.sub(r" \1", message)


def _reinstall_cli_tracked(progress: dict, low_priority: bool = False) -> tuple[bool, str]:
    """reinstall_cli(), recording in `progress` how far it got (see
    run_migrations) and printing the PATH warning once it verified."""
    progress["cli_reinstall_started"] = True
    ok, msg = reinstall_cli(low_priority=True) if low_priority else reinstall_cli()
    if not ok:
        return ok, msg
    progress["cli_installed"] = True
    # After cli_installed (review L3): a Ctrl-C during this check must
    # not roll back an install that was verified.
    progress["cli_path_warning"] = _print_path_cli_warning()
    return ok, msg


def _reinstall_cli_after_upgrade(progress: dict) -> tuple[bool, str, bool]:
    """The upgrade's CLI reinstall, run once the new server is up
    (CHT-2000). Never raises: returns (ok, message, interrupted)."""
    try:
        ok, message = _reinstall_cli_tracked(progress, low_priority=True)
        return ok, message, False
    except KeyboardInterrupt:
        if progress.get("cli_installed"):
            # Interrupted in the PATH check, after the install verified
            # (review L3, PR #520 review): the CLI is updated.
            return True, "CLI reinstalled (verified against the checkout)", True
        return False, "Interrupted (Ctrl-C).", True
    except OSError as e:
        return False, f"Could not run a command: {e}", False


def _listen_drops() -> int | None:
    """The kernel's count of connections dropped at a listening socket
    (TcpExt ListenDrops, which includes accept-queue overflows), or None
    where it cannot be read (macOS). A connection dropped while the
    upgrade's window queued requests is retried by the client with
    exponential backoff (1s, 3s, 7s, 15s, 31s), so it can wait long after
    the new server is up (CHT-2000)."""
    try:
        lines = [line.split() for line in Path("/proc/net/netstat").read_text().splitlines()
                 if line.startswith("TcpExt:")]
        names, values = lines[0], lines[1]
        return int(values[names.index("ListenDrops")])
    except (OSError, IndexError, ValueError):
        return None


def _installed_cli_is_stale() -> bool:
    """True when the installed CLI demonstrably differs from the server
    checkout. False when it matches, or when where it is installed cannot
    be told (a CLI that is not the uv tool is not ours to replace)."""
    if _installed_cli_dirs() is None:
        return False
    ok, _ = verify_installed_cli(PROJECT_DIR / "cli")
    return not ok


def _print_cli_not_updated(progress: dict) -> None:
    """What a post-start reinstall that did not verify leaves behind."""
    if progress.get("cli_reinstall_started"):
        state = "may be half-installed (the reinstall did not complete)"
    else:
        state = "is still the previous version"
    console.print(
        f"[red]The server is upgraded and running, but the CLI {esc(state)}. Reinstall it: "
        f"uv tool install --force --reinstall {esc(PROJECT_DIR / 'cli')} "
        "(or re-run 'chaotic system upgrade --yes', which reinstalls it).[/red]"
    )


def _print_path_cli_warning() -> str | None:
    """Print path_cli_warning() where it happens and return it, so the
    caller can repeat it in its closing summary (review M1)."""
    warning = path_cli_warning()
    if warning:
        console.print(f"  [yellow]{escape(warning)}[/yellow]")
    return warning


def _print_closing_path_cli_warning(progress: dict) -> None:
    """Repeat run_migrations' PATH warning at the end of an install or
    upgrade: printed only where the CLI was installed, it had scrolled
    away behind the migrations and the restart (review M1)."""
    warning = progress.get("cli_path_warning")
    if warning:
        console.print(f"[yellow]Warning: {escape(warning)}[/yellow]")


def _command_output(error: subprocess.CalledProcessError) -> str:
    """Everything a failed command printed. `oxyde migrate` reports its
    errors (a migration's refusal and what to fix) on stdout, not stderr,
    so reporting stderr alone showed an operator nothing (CHT-1548)."""
    parts = [
        text.strip() for text in (error.stdout, error.stderr)
        if isinstance(text, str) and text.strip()
    ]
    return "\n".join(parts) or f"exit status {error.returncode}"


def rebuild_frontend() -> tuple[bool, str]:
    """Install npm deps and rebuild the frontend bundle.

    The upstream repo commits the built bundle (frontend/static/js/app.bundle.js)
    so a fresh clone "just works." But if a PR forgets to commit the rebuilt
    bundle alongside source changes, an in-place git pull/reset leaves source
    files updated and the served bundle stale — the daemon then renders an
    older UI than the code on disk implies. Rebuilding as part of the upgrade
    closes that gap.

    Uses `npm ci`, not `npm install`. `ci` reproducibly installs from
    package-lock.json (wiping any stale node_modules) and refuses to mutate
    the committed lockfile. That's the deploy-shaped install we want —
    `npm install` would silently rewrite the lockfile, and combined with
    a node_modules existence-guard would never reinstall after an upstream
    lockfile bump, reproducing the exact silent-skew bug this function
    exists to prevent (just at the deps layer instead of the bundle layer).

    Best-effort: if node/npm is unavailable, skip with a message rather
    than failing the upgrade. The committed bundle (if up to date) will
    still be served.

    Returns (success, message).
    """
    if shutil.which("npm") is None or shutil.which("node") is None:
        return True, "skipped (node/npm not on PATH; serving committed bundle)"
    frontend_dir = PROJECT_DIR / "frontend"
    if not (frontend_dir / "package.json").exists():
        return True, "skipped (no frontend/package.json)"
    try:
        # `npm ci` is idempotent and the only safe way to ensure
        # node_modules matches the committed lockfile on disk.
        run_command(["npm", "ci"], cwd=frontend_dir, timeout=600)
        run_command(["npm", "run", "build"], cwd=frontend_dir, timeout=180)
        return True, "rebuilt"
    except subprocess.CalledProcessError as e:
        stderr = (e.stderr or "").strip()
        return False, f"npm ci/build failed: {stderr[:200]}"
    except subprocess.TimeoutExpired:
        return False, "npm ci/build timed out"


# Release staging (CHT-1969). The upgrade used to do all of its slow work
# (dependency sync, `npm ci` and the bundle build) with the server stopped,
# so every deploy was a minute or more of downtime. It now checks the
# target out into a git worktree beside the server checkout and does that
# work there first, while the old server keeps serving: the uv cache is
# warm for the in-place sync, and the built bundle is copied in instead of
# rebuilt. The stopped window is then checkout, sync, CLI reinstall,
# migrate, copy, start.
STAGING_DIR = GLOBAL_CONFIG_DIR / "staging"
FRONTEND_BUNDLE = Path("frontend") / "static" / "js" / "app.bundle.js"
# Built beside app.bundle.js and loaded by it on demand (CHT-2028): the
# rich comment editor. Copied in with it, before it, so the new app bundle
# never asks for an old editor.
FRONTEND_SIDE_BUNDLES = ("editor.bundle.js",)
STAGING_MARKER = ".chaotic-staging"


class PreparedRelease:
    """What prepare_release() did. `ok` False means the target cannot be
    deployed (its dependency sync failed) and nothing should be stopped.
    `staged` False with `ok` True means staging itself was unavailable and
    the upgrade falls back to doing everything in the stopped window.
    `bundle` is the built frontend bundle in the staging checkout, or None
    with `frontend_message` saying why (skipped or failed: not fatal)."""

    def __init__(self, ok: bool, message: str, staged: bool = False,
                 bundle: Path | None = None, frontend_message: str = "",
                 commit: str | None = None):
        self.ok = ok
        self.message = message
        self.staged = staged
        self.bundle = bundle
        self.frontend_message = frontend_message
        self.commit = commit


def _stage_checkout(target_commit: str) -> tuple[bool, str]:
    """Put STAGING_DIR at `target_commit`: a detached git worktree of the
    server checkout, created on first use and reused after. Returns
    (success, message).

    Only a directory carrying STAGING_MARKER is ever deleted: STAGING_DIR
    follows CHAOTIC_HOME, which may be a directory shared with other
    things (PR #504 review). A worktree that cannot be reused (the server
    was recloned, so its .git points nowhere; a killed `worktree add` left
    it locked) is removed and made again, so one bad state does not turn
    staging off for every later upgrade."""
    if STAGING_DIR.exists() and not (STAGING_DIR / STAGING_MARKER).exists():
        return False, f"{STAGING_DIR} exists and was not made by this CLI; leaving it alone"
    try:
        if (STAGING_DIR / ".git").exists():
            try:
                run_command(["git", "checkout", "--detach", "--force", target_commit],
                            cwd=STAGING_DIR, timeout=120, own_group=True)
                return True, ""
            except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
                pass  # made again below
        if STAGING_DIR.exists():
            shutil.rmtree(STAGING_DIR)
        # A worktree whose directory is gone is still registered; prune it,
        # and force twice so a locked registration does not refuse the path.
        run_command(["git", "worktree", "prune"], cwd=SERVER_DIR, timeout=30)
        run_command(
            ["git", "worktree", "add", "--detach", "--force", "--force", str(STAGING_DIR), target_commit],
            cwd=SERVER_DIR, timeout=120, own_group=True,
        )
        (STAGING_DIR / STAGING_MARKER).write_text(
            "Made by `chaotic system upgrade` (CHT-1969); safe to delete.\n")
        return True, ""
    except subprocess.CalledProcessError as e:
        return False, _command_output(e)
    except subprocess.TimeoutExpired:
        return False, "git timed out"
    except OSError as e:
        return False, str(e)


def _build_frontend_in(checkout: Path) -> tuple[Path | None, str]:
    """`npm ci && npm run build` in `checkout`'s frontend (rebuild_frontend's
    steps, run elsewhere). Returns (the built bundle, message); the bundle
    is None when it was skipped or failed, which never stops an upgrade."""
    if shutil.which("npm") is None or shutil.which("node") is None:
        return None, "skipped (node/npm not on PATH; serving committed bundle)"
    frontend_dir = checkout / "frontend"
    if not (frontend_dir / "package.json").exists():
        return None, "skipped (no frontend/package.json)"
    try:
        run_command(["npm", "ci"], cwd=frontend_dir, timeout=600, own_group=True)
        run_command(["npm", "run", "build"], cwd=frontend_dir, timeout=180, own_group=True)
    except subprocess.CalledProcessError as e:
        return None, f"npm ci/build failed: {(e.stderr or '').strip()[:200]}"
    except subprocess.TimeoutExpired:
        return None, "npm ci/build timed out"
    except OSError as e:
        return None, f"npm ci/build failed: {e}"
    finally:
        # A few hundred MB that the next `npm ci` deletes anyway; do not
        # hold it on the server's disk between upgrades (PR #504 review).
        shutil.rmtree(frontend_dir / "node_modules", ignore_errors=True)
    bundle = checkout / FRONTEND_BUNDLE
    if not bundle.is_file():
        return None, f"build produced no {FRONTEND_BUNDLE}"
    return bundle, "built"


def prepare_release(target_commit: str) -> PreparedRelease:
    """Do the upgrade's slow, server-independent work for `target_commit`
    before the server is stopped (CHT-1969). Never touches the server
    checkout, its venvs or the database.

    - The staging worktree cannot be made: not fatal, the upgrade does the
      work in the stopped window as it used to (staged=False).
    - `just sync` fails there: fatal (ok=False). The same lock would fail
      the in-place sync with the server down, so stop before stopping.
    - The frontend build fails: not fatal, as in rebuild_frontend.
    """
    ok, err = _stage_checkout(target_commit)
    if not ok:
        return PreparedRelease(True, f"could not create the staging checkout ({err}); "
                                     "preparing during the stop instead")
    try:
        run_command(["just", "sync"], cwd=STAGING_DIR, timeout=300, own_group=True)
    except subprocess.CalledProcessError as e:
        return PreparedRelease(False, f"Dependency sync failed for the target version:\n{_command_output(e)}")
    except subprocess.TimeoutExpired:
        return PreparedRelease(False, "Dependency sync timed out for the target version")
    except OSError as e:  # e.g. just not on this shell's PATH
        return PreparedRelease(False, f"Could not run a command: {e}")
    bundle, fe_message = _build_frontend_in(STAGING_DIR)
    return PreparedRelease(True, "dependencies synced", staged=True, bundle=bundle,
                           frontend_message=fe_message, commit=target_commit)


def install_prepared_frontend(prepared: PreparedRelease | None) -> tuple[bool, str]:
    """Put the frontend bundle in place in the server checkout, inside the
    stopped window. With a bundle built in staging for the commit now
    checked out, that is one atomic copy. Without staging, it is the old
    in-place rebuild_frontend(). When staging ran and its build was skipped
    or failed, nothing is rebuilt here: it would fail the same way, with
    the server down."""
    if prepared is None or not prepared.staged:
        return rebuild_frontend()
    if prepared.bundle is None:
        return prepared.frontend_message.startswith("skipped"), prepared.frontend_message
    head = get_current_commit()
    if head and prepared.commit and head != prepared.commit:
        return False, (f"staged bundle is for {prepared.commit[:7]}, not the checked-out {head[:7]}; "
                       "serving the committed bundle")
    dest = PROJECT_DIR / FRONTEND_BUNDLE
    copies = [(prepared.bundle.with_name(name), dest.with_name(name)) for name in FRONTEND_SIDE_BUNDLES]
    copies = [(src, to) for src, to in copies if src.is_file()]
    copies.append((prepared.bundle, dest))
    for src, to in copies:
        tmp = to.with_name(f".{to.name}.{os.getpid()}.tmp")
        try:
            to.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(src, tmp)
            os.replace(tmp, to)
        except OSError as e:
            try:
                tmp.unlink()
            except OSError:
                pass
            return False, f"could not copy the built bundle: {e}"
    return True, "built before the stop; copied in"


# CLI Command Group
@click.group()
def system():
    """Manage local Chaotic server installation.

    These commands help you install, run, and maintain a self-hosted
    Chaotic server on your local machine.
    """
    pass


system.add_command(auto_upgrade.auto_upgrade)


@system.command("install")
@click.option("--version", "git_version", default=None, help="Git tag/branch to install (default: latest release)")
@click.option("--host", default="127.0.0.1", help="Host/IP to bind to (use 0.0.0.0 for all interfaces)")
@click.option("--port", default=DEFAULT_PORT, help=f"Port to run on (default: {DEFAULT_PORT})")
@click.option("--no-start", is_flag=True, help="Install but don't start the server")
@click.option("--repo", default="https://github.com/thethirdbearsolutions/chaotic.sh.git", help="Git repository URL")
@click.option("--yes", "-y", is_flag=True, help="Skip confirmation prompts")
@click.option("--config", "config_pairs", multiple=True, metavar="NAME=VALUE",
              help="A server setting, e.g. APP_BASE_URL=https://chaotic.example.com (repeatable; "
                   "see 'chaotic system config')")
@_releases_upgrade_lock
def system_install(git_version, host, port, no_start, repo, yes, config_pairs):
    """Install and start a local Chaotic server.

    This command clones the Chaotic repository, sets up the database,
    configures a system service (systemd on Linux, launchd on macOS),
    and starts the server.
    """
    require_profile_choice()  # it ends by writing the profile's api_url
    # Check OS
    os_type = get_os()
    if os_type == "unsupported":
        console.print(f"[red]Unsupported operating system: {esc(platform.system())}[/red]")
        console.print("Chaotic system commands support Linux and macOS only.")
        raise SystemExit(1)

    # Validate inputs (security)
    if not validate_repo_url(repo):
        console.print(f"[red]Invalid repository URL: {esc(repo)}[/red]")
        console.print("URL must be https:// or git@ format.")
        raise SystemExit(1)

    if not validate_host(host):
        console.print(f"[red]Invalid host: {esc(host)}[/red]")
        console.print("Host must be a valid IP address or hostname.")
        raise SystemExit(1)

    if not validate_port(port):
        console.print(f"[red]Invalid port: {esc(port)}[/red]")
        console.print("Port must be between 1024 and 65535.")
        raise SystemExit(1)

    if git_version and not validate_git_ref(git_version):
        console.print(f"[red]Invalid version: {esc(git_version)}[/red]")
        console.print("Version must be a valid git tag or branch name.")
        raise SystemExit(1)

    # A resumed install judges the combination of settings on what it ends
    # up with, the earlier attempt's merged with these (PR #605 review).
    partial = is_server_installed() and not service_file_present()
    settings = _parse_install_settings(config_pairs, combination=not partial)

    # CHT-1977: a resumed install checks out, migrates and writes the
    # service file, as an upgrade does; never both at once. After the
    # argument checks, so a bad --config is reported as such.
    _refuse_if_upgrade_locked("install")

    # Check if already installed. A checkout without a service file is an
    # install that failed part way (CHT-1319): resume it instead.
    resuming = False
    previous: dict = {}
    if is_server_installed():
        if service_file_present():
            console.print("[yellow]Chaotic server is already installed.[/yellow]")
            console.print(f"  Location: {esc(SERVER_DIR)}")
            console.print("\nRun 'chaotic system status' to check server status.")
            console.print("Run 'chaotic system upgrade' to upgrade to a new version.")
            raise SystemExit(1)
        resuming = True
        previous = load_server_json()
        host, port, settings, kept = _resume_install_settings(previous, host, port, settings)
        console.print("[yellow]A previous install did not finish[/yellow] "
                      f"(there is no service file at {esc(get_service_file_path())}).")
        console.print("Resuming it: the remaining steps run again. The database is kept, backed up "
                      "first, and migrated as usual.")
        if kept:
            console.print(f"Keeping {esc(', '.join(kept))} from the earlier attempt "
                          "(pass --host/--port/--config to change them).")
        if any(k.startswith("host ") for k in kept) and host not in ("127.0.0.1", "localhost", "::1"):
            console.print(f"[yellow]Host {esc(host)} serves on the network, not only on this machine.[/yellow]")
        stored_secret = previous.get("secret_key")
        if stored_secret not in (None, "") and not (
            isinstance(stored_secret, str) and re.fullmatch(r"[A-Za-z0-9_\-]{16,}", stored_secret)
        ):
            console.print(f"[red]server.json's secret_key is not one this CLI wrote; not resuming.[/red] "
                          f"Fix or remove it in {esc(SERVER_JSON)} and run install again.")
            raise SystemExit(1)
        # A checkout with no service file can also be a server someone runs
        # by hand (PR #605 review): never migrate under a running one.
        if is_port_in_use(port, host):
            console.print(f"[red]Something is listening on port {esc(port)}.[/red] A server may be running "
                          "from this checkout without a service file. Stop it and run install again, "
                          "or use 'chaotic system upgrade'.")
            raise SystemExit(1)

    # Check prerequisites
    prereqs = check_all_prerequisites()
    if not print_prerequisites_status(prereqs):
        print_prerequisite_install_hints(prereqs)
        raise SystemExit(1)

    console.print()  # blank line

    # Confirm installation
    if not yes:
        console.print(f"[bold]This will install Chaotic to:[/bold] {esc(SERVER_DIR)}")
        console.print(f"[bold]Database:[/bold] {esc(DATABASE_PATH)}")
        console.print(f"[bold]Host:[/bold] {esc(host)}")
        console.print(f"[bold]Port:[/bold] {esc(port)}")
        for name, value in sorted(settings.items()):
            console.print(f"[bold]{esc(name)}:[/bold] {escape(server_settings.display_value(name, value))}",
                          highlight=False)
        if not _confirm_action("\nProceed with installation?"):
            console.print("[yellow]Installation cancelled.[/yellow]")
            raise SystemExit(0)

    console.print()

    # Create directories
    console.print("Creating directories...")
    GLOBAL_CONFIG_DIR.mkdir(parents=True, exist_ok=True)
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    LOGS_DIR.mkdir(parents=True, exist_ok=True)

    # Clone or update repository
    if (SERVER_DIR / ".git").exists():
        console.print(f"Existing installation found at {esc(SERVER_DIR)}, updating...")
        _reset_committed_bundles(SERVER_DIR)
        try:
            run_command(["git", "fetch", "--tags"], cwd=SERVER_DIR, timeout=120)
            # A checkout left on a release tag (detached) has nothing to
            # pull: the fetch brought the tags and origin/main, and the
            # resume picks the newest release from them
            # (_checkout_newest_release_for_resume). Pulling there only
            # fails with a warning (CHT-1319).
            on_branch = run_command(["git", "symbolic-ref", "-q", "HEAD"], cwd=SERVER_DIR, check=False)
            if getattr(on_branch, "returncode", None) == 0:
                run_command(["git", "pull", "--ff-only"], cwd=SERVER_DIR, timeout=120)
        except subprocess.CalledProcessError as e:
            console.print(f"[yellow]Warning: Could not update repository: {esc(e.stderr)}[/yellow]")
            console.print("[dim]Continuing with existing version.[/dim]")
    else:
        console.print(f"Cloning repository to {esc(SERVER_DIR)}...")
        try:
            run_command(["git", "clone", repo, str(SERVER_DIR)], timeout=300)
        except subprocess.TimeoutExpired:
            console.print("[red]Clone timed out (exceeded 5 minutes).[/red]")
            console.print("This usually means a network connectivity issue.")
            console.print("Check your internet connection and try again.")
            raise SystemExit(1)
        except subprocess.CalledProcessError as e:
            stderr = e.stderr or ""
            console.print(f"[red]Failed to clone repository.[/red]")
            if "Could not resolve host" in stderr:
                console.print("DNS resolution failed. Check your internet connection.")
            elif "Connection refused" in stderr or "Connection timed out" in stderr:
                console.print("Could not connect to the git server. Check your network.")
            elif "Authentication failed" in stderr:
                console.print("Authentication failed. Check repository access permissions.")
            else:
                console.print(f"[dim]{esc(stderr.strip())}[/dim]")
            raise SystemExit(1)

    # Checkout version if specified
    if git_version:
        console.print(f"Checking out {esc(git_version)}...")
        try:
            run_command(["git", "checkout", git_version], cwd=SERVER_DIR)
        except subprocess.TimeoutExpired:
            console.print(f"[red]Checkout timed out[/red]")
            raise SystemExit(1)
        except subprocess.CalledProcessError as e:
            console.print(f"[red]Failed to checkout {esc(git_version)}: {esc(e.stderr)}[/red]")
            raise SystemExit(1)
    elif resuming:
        _checkout_newest_release_for_resume()
    else:
        # Try to get latest tag
        try:
            result = run_command(
                ["git", "describe", "--tags", "--abbrev=0"],
                cwd=SERVER_DIR,
                check=False,
            )
            if result.returncode == 0 and result.stdout.strip():
                latest_tag = result.stdout.strip()
                console.print(f"Checking out {esc(latest_tag)}...")
                run_command(["git", "checkout", latest_tag], cwd=SERVER_DIR)
        except subprocess.CalledProcessError:
            console.print("[dim]No tags found, using main branch.[/dim]")

    # A resumed install may migrate a database an earlier attempt (or a
    # server run by hand) already used: back it up first, as upgrade does.
    if resuming and DATABASE_PATH.exists():
        console.print("Backing up the database before migrating...")
        try:
            backup = create_backup(attachments=False)
        except Exception as e:  # noqa: BLE001 -- refuse to migrate without one
            console.print(f"[red]Backup failed: {escape(str(e))}[/red] Not migrating.")
            raise SystemExit(1)
        if backup:
            console.print(f"  [dim]{esc(backup)}[/dim]")

    # Install dependencies and run migrations
    console.print("Installing dependencies and running migrations...")
    progress: dict = {}
    success, message = run_migrations(progress=progress)
    if not success:
        # escape(): the message carries the command's own output.
        console.print(f"[red]{escape(message)}[/red]")
        raise SystemExit(1)
    console.print(f"  [dim]{escape(message)}[/dim]")

    # Generate secure secret key. A resumed install keeps the one the
    # earlier attempt stored: a server it started may have signed sessions
    # with it.
    secret_key = (previous.get("secret_key") or None) if resuming else None
    if secret_key:
        console.print("Keeping the SECRET_KEY from the earlier attempt...")
    else:
        console.print("Generating secure SECRET_KEY...")
        secret_key = generate_secret_key()

    # Save server metadata (including secret key). A resumed install keeps
    # any other keys the earlier attempt stored.
    server_info = {
        **previous,
        "host": host,
        "port": port,
        "secret_key": secret_key,
        "installed_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }
    if settings:
        server_info[SETTINGS_KEY] = settings
    else:
        server_info.pop(SETTINGS_KEY, None)  # a resume's stored ones were all left out
    save_server_json(server_info)
    console.print("  [dim]Stored in ~/.chaotic/server.json[/dim]")

    # Write service file
    console.print(f"Installing {esc('systemd' if os_type == 'linux' else 'launchd')} service...")
    service_path = write_service_file(port, secret_key, host,
                                      server_settings.valid_settings({SETTINGS_KEY: settings}))
    console.print(f"  [dim]{esc(service_path)}[/dim]")

    # Start service
    started_ok = False
    if not no_start:
        # Check if port is already in use
        if is_port_in_use(port, host):
            console.print(f"[yellow]Warning: Port {esc(port)} is already in use.[/yellow]")
            console.print(f"Another process is listening on port {esc(port)}.")
            console.print(f"Use 'chaotic system reconfigure --port <port>' to change, or stop the other process.")
            console.print("Installed but not started. Run 'chaotic system start' when the port is free.")
        else:
            console.print("Starting server...")
            if not start_service():
                console.print("[red]Failed to start service.[/red]")
                console.print("Try starting manually with 'chaotic system start'.")
                console.print("Check logs with: chaotic system logs -n 20")
                raise SystemExit(1)

            console.print("Waiting for health check...", end=" ")
            if health_check(port, host=host):
                console.print("[green]OK[/green]")
                started_ok = True
            else:
                console.print("[yellow]TIMEOUT[/yellow]")
                console.print("Server may still be starting. Check 'chaotic system status'.")
                console.print("Check logs with: chaotic system logs -n 20")

    # Update CLI config to point to local server
    local_url = f"http://localhost:{port}/api"
    set_api_url(local_url)

    console.print()
    if started_ok:
        console.print(f"[bold green]Chaotic is running at http://{esc(_display_host(host))}:{esc(port)}[/bold green]")
    else:
        console.print("[bold]Installed.[/bold] Run 'chaotic system start' when ready.")
    console.print("CLI configured to use local server.")
    _print_closing_path_cli_warning(progress)
    console.print()
    console.print("[bold]Next steps:[/bold]")
    console.print("  chaotic quickstart     # Interactive setup (recommended)")
    console.print("  chaotic init           # Browser-based setup")


def service_file_present() -> bool:
    """Whether `system install` got as far as writing the service file
    (or the owner put one there, possibly as a symlink). Install writes
    it last before starting, so a checkout without one is an install
    that failed part way (CHT-1319)."""
    path = get_service_file_path()
    return path.exists() or path.is_symlink()


def _resume_install_settings(previous: dict, host: str, port: int, settings: dict[str, str]
                             ) -> tuple[str, int, dict[str, str], list[str]]:
    """Host, port and settings for a resumed install, and the names of
    those taken from the earlier attempt: what it stored in server.json,
    unless given again on this command line (a --config NAME=VALUE
    replaces that one setting). Stored settings the server would refuse
    are left out, as upgrade and reconfigure leave them out; the merged
    set must then pass the combination check (PR #605 review)."""
    ctx = click.get_current_context()
    kept: list[str] = []
    if ctx.get_parameter_source("host") == click.core.ParameterSource.DEFAULT:
        stored = previous.get("host")
        if isinstance(stored, str) and validate_host(stored):
            host = stored
            kept.append(f"host {stored}")
    if ctx.get_parameter_source("port") == click.core.ParameterSource.DEFAULT:
        stored = previous.get("port")
        if isinstance(stored, int) and not isinstance(stored, bool) and validate_port(stored):
            port = stored
            kept.append(f"port {stored}")
    if isinstance(previous.get(SETTINGS_KEY), dict):
        bad = [n for n in server_settings.invalid_settings(previous) if n not in settings]
        if bad:
            console.print(f"[yellow]Leaving stored settings the server would refuse out of the service "
                          f"file (they stay in server.json): {esc(', '.join(bad))}[/yellow]")
        carried = sorted(set(server_settings.valid_settings(previous)) - set(settings))
        if carried:
            kept.append("settings " + ", ".join(carried))
        # server.json keeps every stored entry, as upgrade and reconfigure
        # keep them (PR #605 re-review A); only the service file is
        # filtered, through valid_settings, by the caller.
        settings = {**previous[SETTINGS_KEY], **settings}
    errors, warnings = server_settings.check(
        {SETTINGS_KEY: server_settings.valid_settings({SETTINGS_KEY: settings})})
    if errors:
        _print_problems(errors, [])
        raise SystemExit(1)
    _print_problems([], warnings)
    return host, port, settings, kept


def _checkout_newest_release_for_resume() -> None:
    """A resumed install moves to the newest release, as a fresh one
    would, so a release that broke the first attempt is not retried for
    ever: the newest tag on origin/main, as upgrade resolves it, not the
    tag the checkout is already on (PR #605 review). Never backwards: a
    database the earlier attempt migrated may already be ahead of an older
    tag, so a target that does not descend from the checkout is refused
    in favour of staying put, as upgrade refuses without --allow-downgrade.
    Pass --version to choose another release or a branch."""
    latest = get_latest_version()
    if not latest:
        console.print("[dim]No release tag found; staying on the checked-out commit.[/dim]")
        return
    current = get_current_commit()
    target = resolve_commit(latest)
    direction = upgrade_direction(current, target) if target else "unknown"
    if direction == "unknown":
        # A shallow clone, or a tag git cannot resolve: never risk a silent
        # downgrade (PR #605 re-review C).
        console.print(f"[yellow]Could not tell whether {esc(latest)} is ahead of the checked-out commit; "
                      "staying on it. Pass --version to choose.[/yellow]")
        return
    if direction in ("backward", "diverged"):
        console.print(f"[yellow]The newest release {esc(latest)} is not ahead of the checked-out "
                      f"{esc(describe_commit(current))}; staying on it.[/yellow]")
        return
    if direction == "same":
        console.print(f"Staying on {esc(latest)}.")
        return
    console.print(f"Checking out {esc(latest)}...")
    try:
        run_command(["git", "checkout", latest], cwd=SERVER_DIR)
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as e:
        console.print(f"[red]Failed to checkout {esc(latest)}: {esc(getattr(e, 'stderr', '') or e)}[/red]")
        raise SystemExit(1)


def _reset_committed_bundles(checkout: Path) -> None:
    """Put the committed frontend bundles back before a pull: a build in
    the checkout (an upgrade's in-place rebuild) leaves them modified, and
    `git pull --ff-only` then refuses to overwrite them (CHT-1192, folded
    into CHT-1319). Only these generated files; nothing else in the
    checkout is reset. Best effort: a failure here shows up as the pull's
    own warning."""
    paths = [str(FRONTEND_BUNDLE)] + [str(FRONTEND_BUNDLE.with_name(n)) for n in FRONTEND_SIDE_BUNDLES]
    try:
        tracked = run_command(["git", "ls-files", "--", *paths], cwd=checkout, check=False)
        names = (tracked.stdout or "").split() if tracked.returncode == 0 else []
        if names:
            dirty = run_command(["git", "diff", "--name-only", "--", *names], cwd=checkout, check=False)
            changed = (dirty.stdout or "").split() if dirty.returncode == 0 else names
            if changed:
                done = run_command(["git", "checkout", "--", *changed], cwd=checkout, check=False)
                if done.returncode == 0:
                    console.print("  [dim]Put the committed frontend bundles back before updating.[/dim]")
    except (OSError, subprocess.SubprocessError):
        pass


def _parse_install_settings(pairs, combination: bool = True) -> dict[str, str]:
    """install --config NAME=VALUE pairs, validated as 'system config set'
    validates them (without --force) before anything is installed.
    combination=False leaves the combination check to a resumed install,
    which judges it on these merged with the earlier attempt's."""
    settings: dict[str, str] = {}
    for pair in pairs:
        name, sep, value = pair.partition("=")
        name = name.strip().upper()
        problem = None if sep else "--config: expected NAME=VALUE"  # never echo it: it may be a secret
        problem = problem or server_settings.name_problem(name)
        if not problem:
            value, problem = server_settings.normalize(name, value)
        if problem:
            console.print(f"[red]{escape(problem)}[/red]")
            raise SystemExit(1)
        settings[name] = value
    errors, warnings = server_settings.check({SETTINGS_KEY: settings}, combination=combination)
    if errors:
        _print_problems(errors, [])
        raise SystemExit(1)
    _print_problems([], warnings)
    return settings


@system.command("status")
def system_status():
    """Show server status."""
    if not is_server_installed():
        console.print("[yellow]Chaotic server is not installed.[/yellow]")
        console.print()
        console.print("Run 'chaotic system install' to set up a local server,")
        console.print("or 'chaotic config set-url <url>' to use a remote server.")
        raise SystemExit(0)

    server_info = load_server_json()
    port = server_info.get("port", DEFAULT_PORT)

    console.print("[bold]Chaotic Server Status[/bold]")

    host = server_info.get("host", "127.0.0.1")
    _print_unfinished_upgrade()
    if is_service_running():
        console.print(f"  Status:   [green]running[/green]")
        console.print(f"  URL:      http://{esc(_display_host(host))}:{esc(port)}")
    else:
        console.print(f"  Status:   [red]stopped[/red]")
        if _socket_active():
            console.print(f"  Socket:   listening on port {esc(port)}; the next request starts the server")
        console.print()
        console.print("Run 'chaotic system start' to start the server.")
        return

    # Process is alive per is_service_running() above -- that's not the same
    # as the app actually working (e.g. an unmigrated DB). Hit /health too.
    health = get_health(port, host=host)
    if health is None:
        console.print("  Health:   [red]unreachable[/red] (process is running but /health did not respond)")
    elif health.get("db") == "error":
        console.print("  Health:   [yellow]degraded[/yellow] (db: error -- check 'chaotic system logs')")
    else:
        console.print(f"  Health:   [green]ok[/green] (db: {esc(health.get('db', 'unknown'))})")

    # Try to get version from git
    try:
        result = run_command(
            ["git", "describe", "--tags", "--always"],
            cwd=SERVER_DIR,
            check=False,
        )
        if result.returncode == 0:
            version = result.stdout.strip()
            console.print(f"  Version:  {esc(version)}")
    except subprocess.CalledProcessError:
        pass

    # What the running process actually is (CHT-1401): the clone's git
    # describe above says what is checked out, not what is serving.
    remote = get_remote_version(port, host=host)
    if remote:
        sha = remote.get("git_sha_short") or remote.get("git_sha") or "unknown"
        dirty = " (dirty)" if remote.get("git_dirty") else ""
        console.print(f"  Commit:   {esc(sha)}{esc(dirty)}")
        count = remote.get("mcp_tool_count")
        if count is not None:
            console.print(f"  MCP:      {esc(count)} tools served (fingerprint {esc((remote.get('mcp_toolset_fingerprint') or 'unknown')[:12])})")

    # Show database info
    if DATABASE_PATH.exists():
        size_mb = DATABASE_PATH.stat().st_size / (1024 * 1024)
        console.print(f"  Database: {esc(DATABASE_PATH)} ({size_mb:.1f} MB)")

    auto = auto_upgrade.installed_settings()
    if auto:
        console.print(f"  Upgrades: by itself, daily at {esc(auto['at'])}, following {esc(auto['branch'])}")
        console.print(f"            last run {esc(auto_upgrade.last_run_text() or 'unknown')}")


def _print_unfinished_upgrade() -> None:
    """Point at the way out when an upgrade was killed (CHT-2369), unless
    it is only still running."""
    entry = upgrade_journal.read()
    if entry is None or _upgrade_lock_taken():
        return
    commit = get_current_commit()
    if commit and commit not in (entry.from_commit, entry.to_commit):
        return  # moved on by hand since
    if entry.phase != upgrade_journal.CHANGING and upgrade_journal.answers(commit):
        return
    console.print("[red]An upgrade was cut short and left the server between two versions. "
                  "To put it right: chaotic system upgrade --yes[/red]")


def _upgrade_lock_taken() -> bool:
    """Whether another process holds the upgrade lock now."""
    if _upgrade_lock_fd is not None:
        return False
    import fcntl
    try:
        fd = os.open(UPGRADE_LOCK, os.O_RDWR | os.O_CLOEXEC)
    except OSError:
        return False
    try:
        fcntl.flock(fd, fcntl.LOCK_SH | fcntl.LOCK_NB)
        return False
    except OSError:
        return True
    finally:
        os.close(fd)


@system.command("start")
@_releases_upgrade_lock
def system_start():
    """Start the server."""
    if not is_server_installed():
        console.print("[red]Chaotic server is not installed.[/red]")
        console.print("Run 'chaotic system install' first.")
        raise SystemExit(1)

    # CHT-1977: a start mid-upgrade would serve the new code against an
    # unmigrated database. The upgrade itself starts through start_service().
    _refuse_if_upgrade_locked("start")

    if is_service_running():
        console.print("[yellow]Server is already running.[/yellow]")
        raise SystemExit(0)

    server_info = load_server_json()
    port = server_info.get("port", DEFAULT_PORT)
    host = server_info.get("host", "127.0.0.1")

    # Check if port is already in use by another process. Our own
    # chaotic.socket answers on it too (CHT-1970), and connecting to it
    # would start the service: not "another process".
    if not _socket_active() and is_port_in_use(port, host):
        console.print(f"[red]Port {esc(port)} is already in use.[/red]")
        console.print(f"Another process is listening on port {esc(port)}.")
        console.print(f"\nTo use a different port: chaotic system reconfigure --port <port>")
        console.print(f"To find what's using the port: lsof -i :{esc(port)}")
        raise SystemExit(1)

    console.print("Starting server...")
    if start_service():
        console.print("Waiting for health check...", end=" ")
        if health_check(port, host=host):
            console.print("[green]OK[/green]")
            console.print(f"\n[green]Server started at http://{esc(_display_host(host))}:{esc(port)}[/green]")
        else:
            console.print("[yellow]TIMEOUT[/yellow]")
            console.print("Server may still be starting. Check 'chaotic system status'.")
            console.print("Check logs with: chaotic system logs -n 20")
            _print_unfinished_upgrade()
    else:
        console.print("[red]Failed to start server.[/red]")
        console.print("Check logs with: chaotic system logs -n 20")
        _print_unfinished_upgrade()
        raise SystemExit(1)


@system.command("stop")
@_releases_upgrade_lock
def system_stop():
    """Stop the server."""
    if not is_server_installed():
        console.print("[red]Chaotic server is not installed.[/red]")
        raise SystemExit(1)

    # CHT-1977: a stop mid-upgrade fails its health check and rolls it back.
    _refuse_if_upgrade_locked("stop")

    # An idle chaotic.socket still holds the port and starts the server on
    # the next request (CHT-1970): stopping means closing it too.
    if not is_service_running() and not _socket_active():
        _mark_stopped_by_hand()
        console.print("[yellow]Server is not running.[/yellow]")
        raise SystemExit(0)

    console.print("Stopping server...")
    if stop_service():
        console.print("[green]Server stopped.[/green]")
    else:
        server_info = load_server_json()
        up = _handle_failed_stop(
            server_info.get("port", DEFAULT_PORT), server_info.get("host", "127.0.0.1"), restart=False,
        )
        # Exit 0 only when the server is confirmed stopped, not merely
        # "not reported as running" (an unreadable state is not a stop).
        if up or service_state() not in _STOPPED_STATES:
            raise SystemExit(1)
    _mark_stopped_by_hand()


def _mark_stopped_by_hand() -> None:
    try:
        STOPPED_BY_HAND.touch()
    except OSError:
        pass  # only unattended upgrades read it


def _current_service_file() -> tuple[Path | None, str | None, _ParsedService | None]:
    """(path, content, parsed) of the service file on disk; content is
    None when there is none (or it cannot be read), parsed None when it
    cannot be parsed."""
    os_type = get_os()
    if os_type not in ("linux", "darwin"):
        return None, None, None
    path = get_service_file_path()
    try:
        content = path.read_bytes().decode()  # as on disk: a CRLF file is backed up as CRLF
    except (OSError, UnicodeDecodeError):
        return path, None, None
    return path, content, _parse_service(content, os_type)


def _reconfigure_blockers(port: int, host: str, secret_key: str,
                          settings: dict[str, str]) -> tuple[list[str], list[str]]:
    """Why `system reconfigure` must not replace the service file on disk
    with one generated from server.json: what keeps reconcile_service_file
    from rewriting it, other than the HOST and PORT that reconfigure is
    for (CHT-1676: an OAUTH_ENABLED added to the unit by hand was dropped,
    turning OAuth off). Returns (reasons, identity keys among them that
    the new file would change, such as SECRET_KEY). Empty when there is
    no file to lose."""
    path, content, have = _current_service_file()
    if content is None:
        return [], []
    if have is None:
        return [f"{path} cannot be parsed"], []
    os_type = get_os()
    generate = generate_systemd_service if os_type == "linux" else generate_launchd_plist
    want = _parse_service(generate(port, secret_key, host, settings), os_type)
    if want is None:
        return [], []
    have_id, want_id = have.identity(), want.identity()
    identity = [k for k in _SERVICE_IDENTITY_KEYS
                if k not in ("HOST", "PORT") and have_id.get(k) != want_id.get(k)]
    return _rewrite_blockers(have, want, identity_owned=frozenset({"HOST", "PORT"})), identity


@system.command("reconfigure")
@click.option("--host", default=None, help="New host/IP to bind (use 0.0.0.0 for all interfaces)")
@click.option("--port", default=None, type=int, help="New port number")
@click.option("--yes", "-y", is_flag=True, help="Skip confirmation prompt")
@click.option("--force", is_flag=True,
              help="Replace the service file even if that drops lines added to it by hand")
@_releases_upgrade_lock
def system_reconfigure(host, port, yes, force):
    """Reconfigure server host, port, or other settings.

    Updates server.json, regenerates the service file, and restarts
    the server if it was running. It refuses (unless --force) when the
    new file would drop or change anything the current one sets other
    than HOST and PORT, such as a setting added by hand: adopt those
    first with 'chaotic system config adopt'. The previous file is kept.
    If the server fails to start under the new settings (or starts and
    is not running), it is stopped, server.json, the service file and
    chaotic.socket are put back and the server is started as it was,
    also when the first stop failed but left the server down. A stop
    that leaves the server running keeps the new files and says how to
    revert. While it restarts the server, a request to chaotic.socket
    waits instead of starting the server early, as during an upgrade.
    """
    if not is_server_installed():
        console.print("[red]Chaotic server is not installed.[/red]")
        console.print("Run 'chaotic system install' first.")
        raise SystemExit(1)

    if host is None and port is None:
        # No changes requested — show current config
        server_info = load_server_json()
        current_host = server_info.get("host", "127.0.0.1")
        current_port = server_info.get("port", DEFAULT_PORT)
        console.print("[bold]Current server configuration:[/bold]")
        console.print(f"  Host: {esc(current_host)}")
        console.print(f"  Port: {esc(current_port)}")
        console.print()
        console.print("Use --host and/or --port to change settings.")
        return
    require_profile_choice()  # it ends by writing the profile's api_url

    # Validate inputs before anything else
    if host is not None and not validate_host(host):
        console.print(f"[red]Invalid host: {esc(host)}[/red]")
        console.print("Host must be a valid IP address or hostname.")
        raise SystemExit(1)

    if port is not None and not validate_port(port):
        console.print(f"[red]Invalid port: {esc(port)}[/red]")
        console.print("Port must be between 1024 and 65535.")
        raise SystemExit(1)

    # CHT-1977: rewriting the service file and restarting the server must
    # not land in the middle of an upgrade, which does both.
    _refuse_if_upgrade_locked("reconfigure")

    server_info = load_server_json()
    # As it was, for a rollback if the restart fails (CHT-773).
    previous_info = copy.deepcopy(server_info)
    current_host = server_info.get("host", "127.0.0.1")
    current_port = server_info.get("port", DEFAULT_PORT)
    secret_key = server_info.get("secret_key", "")

    new_host = host if host is not None else current_host
    new_port = port if port is not None else current_port

    # The service file is what the server runs with; server.json can say
    # otherwise (CHT-1676), and then the file still needs rewriting.
    _, _, unit = _current_service_file()
    unit_id = unit.identity() if unit else {}
    unit_id.setdefault("HOST", _JUSTFILE_DEFAULT_HOST)

    def unit_says(h, p):
        return unit is None or (unit_id.get("HOST") == h and unit_id.get("PORT") == str(p))

    # Where the server ran before: the unit's address when it names one
    # (it wins over server.json, above), for the health check after a
    # rollback.
    old_host = unit_id.get("HOST", current_host) if unit else current_host
    try:
        old_port = int(unit_id["PORT"]) if unit and unit_id.get("PORT") else current_port
    except ValueError:
        old_port = current_port

    if new_host == current_host and str(new_port) == str(current_port) and unit_says(new_host, new_port):
        console.print("[yellow]No changes — configuration is already set to these values.[/yellow]")
        return
    if not unit_says(current_host, current_port):
        console.print(f"[yellow]The service file says host {esc(unit_id.get('HOST'))} port {esc(unit_id.get('PORT'))}, "
                      "not what server.json says; the server runs with the service file's.[/yellow]")

    dropin_identity, _ = _dropin_problems()
    if dropin_identity and not force:
        for problem in dropin_identity:
            console.print(f"[red]{escape(problem)}[/red]")
        console.print("Nothing was changed: the drop-in would keep overriding what reconfigure writes. "
                      "(--force writes it anyway.)")
        raise SystemExit(1)

    # A missing secret_key gets a new one below, which the file's
    # SECRET_KEY blocks: replacing it would log everyone out.
    blockers, identity = _reconfigure_blockers(new_port, new_host, secret_key or "<new>",
                                               server_settings.valid_settings(server_info))
    if blockers and not force:
        console.print(f"[red]Not replacing the service file: {escape('; '.join(blockers))}.[/red]")
        if identity:
            consequence = " (every session is logged out)" if "SECRET_KEY" in identity else ""
            console.print(f"Nothing was changed. --force would write server.json's {esc(', '.join(identity))} "
                          f"into the service file{esc(consequence)}. Usually the service file is right: edit "
                          f"{esc(SERVER_JSON)} to match it, or restore server.json from a backup.")
        else:
            console.print("Nothing was changed. Adopt settings added to it by hand with "
                          "'chaotic system config adopt' first, or pass --force to replace it anyway "
                          "(the previous file is kept).")
        raise SystemExit(1)

    # Whether to restart, decided before the rewrite: an idle socket counts
    # (still bound to the old address; `start` on an active socket does not
    # re-bind it), and the rewrite may remove its unit (CHT-1970).
    was_running = is_service_running() or _socket_active()
    # CHT-2159: the rewrite, the stop and the start (and a rollback's
    # stop, restore and start) happen behind the deploy gate, so a request
    # queued at an idle chaotic.socket cannot start the server between
    # them. No upgrade or other reconfigure can hold it: they take the
    # upgrade lock first, which this run holds. Only a socket activation
    # passing through (or something that is not a chaotic command) can,
    # so a busy gate is waited for and then gone on without, never a
    # reason to refuse or to abandon a rollback. A gate file that cannot
    # be opened is said here, before the prompt: start_service() could
    # not open the gate either.
    gated = was_running and get_os() == "linux"
    if gated:
        problem = _deploy_gate_unusable()
        if problem:
            console.print(f"[red]{esc(problem)}[/red]")
            console.print("Fix it (it is a plain file, safe to remove while")
            console.print("no chaotic system command is running).")
            console.print("Nothing was changed.")
            raise SystemExit(1)

    # Show before/after and confirm
    console.print("[bold]Current config:[/bold]")
    console.print(f"  Host: {esc(current_host)}")
    console.print(f"  Port: {esc(current_port)}")
    console.print()
    console.print("[bold]New config:[/bold]")
    console.print(f"  Host: {esc(new_host)}")
    console.print(f"  Port: {esc(new_port)}")
    console.print()

    if not yes:
        if not _confirm_action("Apply these changes?"):
            console.print("[yellow]Reconfigure cancelled.[/yellow]")
            raise SystemExit(0)

    # Taken after the prompt, so an idle socket's requests do not wait on
    # an unanswered one (as upgrade, CHT-2025); start_service() opens it.
    if gated:
        _take_deploy_gate_or_go_on()
    try:
        _reconfigure_apply(server_info, previous_info, secret_key, current_host, current_port,
                           new_host, new_port, old_host, old_port, was_running)
    finally:
        # Every start opens the gate; an exit before one (a refused backup,
        # a stop that left the server running, a rollback that could not
        # put the files back) must not leave its hold file keeping the
        # server from starting. Only a gate this run holds is released.
        if _deploy_gate_fd is not None:
            release_deploy_gate()


def _reconfigure_apply(server_info, previous_info, secret_key, current_host, current_port,
                       new_host, new_port, old_host, old_port, was_running) -> None:
    """The writing half of `system reconfigure`: keep the previous files,
    write the new ones, restart the server if `was_running` and roll back
    if it does not come up (CHT-773, CHT-2159)."""
    # Keep the previous service file before anything is written, so a
    # failure here leaves server.json and the file as they were.
    # chaotic.socket as it was, read first: the rewrite may create, change
    # or remove it, and a failure here must come before anything is written.
    previous_socket = None
    if get_os() == "linux":
        try:
            socket_path = get_socket_file_path()
            previous_socket = socket_path.read_text() if socket_path.exists() else None
        except (OSError, UnicodeDecodeError) as e:
            console.print(f"[red]Could not read {esc(get_socket_file_path())}: {escape(str(e))}[/red]")
            console.print("Nothing was changed.")
            raise SystemExit(1)

    path, previous, _ = _current_service_file()
    backup = None
    if previous is not None:
        try:
            backup = _backup_service_file(path, previous)
        except OSError as e:
            console.print(f"[red]Could not keep a copy of {esc(path)} in {esc(SERVICE_BACKUP_DIR)}: {escape(str(e))}[/red]")
            console.print("Nothing was changed.")
            raise SystemExit(1)

    # Generate secret key inline if missing (avoid ensure_secret_key clobber)
    if not secret_key:
        secret_key = generate_secret_key()
        server_info["secret_key"] = secret_key

    # Update server.json
    server_info["host"] = new_host
    server_info["port"] = new_port
    save_server_json(server_info)
    console.print("Updated server.json.")

    # Regenerate service file
    if backup is not None:
        console.print(f"Previous service file kept at {esc(backup)}")
    service_path = write_service_file(new_port, secret_key, new_host, server_settings.valid_settings(server_info))
    console.print(f"Regenerated service file: {esc(service_path)}")

    # Restart if running.
    if was_running:
        console.print("Restarting server...")
        after_failed_stop = False
        if not stop_service():
            # CHT-2159: a stop that failed but left the server down is a
            # stop: start it under the new settings below, so a failure
            # there rolls back like any other. Only a server still running,
            # or one whose state cannot be read, keeps the new files.
            still_running = _handle_failed_stop(new_port, new_host, restart=False)
            if not still_running and get_os() == "linux":
                # _handle_failed_stop opened the gate for its settle.
                _take_deploy_gate_or_go_on()
            # Read again behind the gate: a request queued at the socket
            # may have started the server while it was open.
            if not still_running and is_service_running():
                console.print("[yellow]The server is RUNNING again (a request started it under the new "
                              "settings); reconfigure did not restart it.[/yellow]")
                still_running = True
            if still_running or service_state() not in _STOPPED_STATES:
                console.print(f"[dim]Previous config was: host={esc(current_host)} port={esc(current_port)}[/dim]")
                console.print("Try 'chaotic system stop' and then 'chaotic system start' manually.")
                raise SystemExit(1)
            after_failed_stop = True
            if get_os() == "linux" and _socket_active():
                # The service stopped, its socket did not: a start would
                # leave it on the old address, and the new one silent.
                console.print("[red]chaotic.socket is still listening on the old address; "
                              "a start would not move it.[/red]")
                _reconfigure_failed(previous_info, path, previous, previous_socket, backup,
                                    service_path, current_host, current_port, old_host, old_port)
            console.print("Starting it under the new settings...")
        if not wait_for_service_stop(timeout=10):
            console.print("[yellow]Server did not stop in time.[/yellow]")
            console.print(f"[dim]Previous config was: host={esc(current_host)} port={esc(current_port)}[/dim]")
            console.print("Try 'chaotic system stop' and then 'chaotic system start' manually.")
            raise SystemExit(1)
        started = start_service()
        healthy = False
        if started:
            console.print("Waiting for health check...", end=" ")
            healthy = health_check(new_port, host=new_host)
            console.print("[green]OK[/green]" if healthy else "[yellow]TIMEOUT[/yellow]")
            if not healthy and service_state() == "active":
                # Possibly a slow cold start, possibly a unit crash-looping
                # through "active": one reading cannot tell them apart. A
                # second window; still silent then is a failed start.
                console.print("The service is up but not answering yet; waiting longer...", end=" ")
                healthy = health_check(new_port, host=new_host)
                console.print("[green]OK[/green]" if healthy else "[yellow]TIMEOUT[/yellow]")
        if not healthy:
            if started:
                # systemctl said yes but the unit is not running (a classic
                # unit's bind failure, say): a failed start (CHT-773).
                console.print(f"[red]The server is not answering on "
                              f"http://{esc(_display_host(new_host))}:{esc(new_port)}.[/red]")
            elif after_failed_stop:
                console.print("[red]Failed to start the server under the new settings.[/red]")
            else:
                console.print("[red]Failed to restart server.[/red]")
            _reconfigure_failed(previous_info, path, previous, previous_socket, backup,
                                service_path, current_host, current_port, old_host, old_port)
    else:
        console.print("[dim]Server was not running; skipping restart.[/dim]")

    # Update CLI api_url if port changed
    if new_port != current_port:
        local_url = f"http://localhost:{new_port}/api"
        set_api_url(local_url)
        console.print(f"Updated CLI API URL to {esc(local_url)}")

    console.print()
    console.print(f"[bold green]Server reconfigured: http://{esc(_display_host(new_host))}:{esc(new_port)}[/bold green]")


def _deploy_gate_unusable() -> str | None:
    """Why the deploy gate's file cannot be opened (a deploy.lock left
    root-owned by `sudo chaotic system upgrade`, say), or None. Takes
    nothing."""
    try:
        DEPLOY_GATE.parent.mkdir(parents=True, exist_ok=True)
        os.close(os.open(DEPLOY_GATE, os.O_RDWR | os.O_CREAT | os.O_CLOEXEC, 0o600))
    except OSError as e:
        return (f"Cannot open the deploy lock {DEPLOY_GATE}{_lock_file_owner(DEPLOY_GATE)}: "
                f"{e.strerror or type(e).__name__}.")
    return None


# How long reconfigure waits for a busy deploy gate before going on
# without it: a socket activation's ExecStartPre holds it only to pass
# through, but may be slow to on a loaded host.
_RECONFIGURE_GATE_WAIT = 10.0
_RECONFIGURE_GATE_POLL = 0.1


def _take_deploy_gate_or_go_on() -> bool:
    """Take the deploy gate for reconfigure, waiting up to
    _RECONFIGURE_GATE_WAIT seconds. If it stays busy, or its file cannot
    be opened, say so and go on without it (CHT-2159): the upgrade lock
    already keeps every other deploy out. True if held."""
    attempts = max(1, int(_RECONFIGURE_GATE_WAIT / _RECONFIGURE_GATE_POLL))
    try:
        for attempt in range(attempts):
            if hold_deploy_gate("reconfigure"):
                return True
            if attempt + 1 < attempts:
                time.sleep(_RECONFIGURE_GATE_POLL)
        reason = "it stayed busy"
    except OSError as e:
        reason = f"it cannot be opened{_lock_file_owner(DEPLOY_GATE)}: {e.strerror or type(e).__name__}"
    console.print(f"[yellow]Going on without the deploy lock {esc(DEPLOY_GATE)} ({esc(reason)}); "
                  "a request may start the server early.[/yellow]")
    return False


def _reconfigure_failed(previous_info, path, previous, previous_socket, backup, service_path,
                        current_host, current_port, old_host, old_port) -> None:
    """The restart under the new settings failed: stop whatever is left,
    roll the files back, start the server as it was, and say what happened
    (CHT-773). Always exits 1."""
    # The gate again from the stop to the rollback's start (CHT-2159): the
    # failed start opened it. Never a reason not to roll back.
    if get_os() == "linux":
        _take_deploy_gate_or_go_on()
    # Stop first, and settle, as the upgrade's rollback does: a start that
    # timed out, or a socket that started while its service did not, can
    # leave units running that a later start would not re-bind.
    stopped = stop_service()
    state = wait_for_service_settled()
    if stopped and state in _STOPPED_STATES and _socket_active():
        # The service stopped but its socket still listens on the new
        # address; a start would not re-bind it.
        state = "inactive, but chaotic.socket is still listening"
    if not (stopped and state in _STOPPED_STATES):
        console.print(f"[red]The server did not stop cleanly (service state '{esc(state)}'), "
                      f"so the previous files were not put back.[/red]")
        console.print(f"[dim]Previous config was: host={esc(current_host)} port={esc(current_port)}[/dim]")
        if backup is not None:
            console.print(f"[dim]The previous service file is kept at {esc(backup)}[/dim]")
        console.print(f"Check 'chaotic system status', stop it, then run 'chaotic system reconfigure "
                      f"--host {esc(current_host)} --port {esc(current_port)}' and then "
                      f"'chaotic system start' to revert.")
        raise SystemExit(1)
    console.print("Rolling back to the previous configuration...")
    outcome = _roll_back_reconfigure(previous_info, path, previous, previous_socket)
    if outcome in ("no_previous", "not_restored"):
        if outcome == "no_previous":
            console.print(f"[red]No previous service file to go back to; "
                          f"the new one stays at {esc(service_path)}.[/red]")
        else:
            console.print("[red]Could not put the previous files back.[/red]")
        console.print("[red]The server is DOWN.[/red]")
        console.print(f"[dim]Previous config was: host={esc(current_host)} port={esc(current_port)}[/dim]")
        if backup is not None:
            console.print(f"[dim]The previous service file is kept at {esc(backup)}[/dim]")
        console.print(f"Run 'chaotic system reconfigure --host {esc(current_host)} --port {esc(current_port)}' "
                      f"and then 'chaotic system start' to revert.")
        console.print("See 'chaotic system logs' for why the server did not start.")
        raise SystemExit(1)
    console.print("Restored server.json, the service file and chaotic.socket as they were.")
    if outcome == "not_started":
        console.print("[red]The server did not start under the previous configuration either. "
                      "The server is DOWN.[/red]")
        console.print("Check 'chaotic system logs' and 'chaotic system status'.")
        raise SystemExit(1)
    console.print("Waiting for health check...", end=" ")
    if health_check(old_port, host=old_host):
        console.print("[green]OK[/green]")
        console.print(f"[yellow]Reconfigure rolled back: the server runs on "
                      f"http://{esc(_display_host(old_host))}:{esc(old_port)} as before.[/yellow]")
    else:
        console.print("[yellow]TIMEOUT[/yellow]")
        console.print(f"[yellow]Reconfigure rolled back to "
                      f"http://{esc(_display_host(old_host))}:{esc(old_port)}, but the server "
                      f"is not answering yet. Check 'chaotic system status'.[/yellow]")
    console.print("See 'chaotic system logs' for why the new settings did not start.")
    raise SystemExit(1)


def _roll_back_reconfigure(previous_info: dict, service_path: Path | None,
                           previous_service: str | None, previous_socket: str | None) -> str:
    """Undo a reconfigure whose restart failed (CHT-773): put server.json,
    the service file and (on Linux) chaotic.socket back as they were, then
    start the server under them. The service is already stopped, so the
    start re-reads both units. Returns "restarted", "not_started" (the
    files are back but the start failed), "not_restored" (a file could
    not be put back, and nothing was started) or "no_previous" (there was
    no previous service file, so nothing was touched). Never raises."""
    if service_path is None or previous_service is None:
        # No previous file to go back to (none, or it could not be read):
        # the files would disagree, so change and start nothing.
        return "no_previous"
    try:
        _write_private_file(service_path, previous_service)
        if get_os() == "linux":
            socket_path = get_socket_file_path()
            if previous_socket is None:
                _remove_socket_file()
            elif not socket_path.exists() or socket_path.read_text() != previous_socket:
                _write_private_file(socket_path, previous_socket)
        # Last: server.json is what a re-run compares against, so it says
        # the new settings until every unit file is back.
        save_server_json(previous_info)
    except (OSError, ValueError):  # ValueError: UnicodeEncodeError and json's
        return "not_restored"
    return "restarted" if start_service() else "not_started"


@system.command("logs")
@click.option("--follow", "-f", is_flag=True, help="Follow log output")
@click.option("--lines", "-n", default=50, help="Number of lines to show")
def system_logs(follow, lines):
    """View server logs."""
    if not is_server_installed():
        console.print("[red]Chaotic server is not installed.[/red]")
        raise SystemExit(1)

    os_type = get_os()

    if os_type == "linux":
        cmd = ["journalctl", "--user", "-u", SYSTEMD_SERVICE, f"-n{lines}"]
        if follow:
            cmd.append("-f")
    elif os_type == "darwin":
        log_file = LOGS_DIR / "server.log"
        if not log_file.exists():
            console.print("[yellow]No log file found yet.[/yellow]")
            raise SystemExit(0)
        cmd = ["tail", f"-n{lines}"]
        if follow:
            cmd.append("-f")
        cmd.append(str(log_file))
    else:
        console.print(f"[red]Unsupported OS: {esc(os_type)}[/red]")
        raise SystemExit(1)

    # Run without capture to stream output directly
    try:
        subprocess.run(cmd)
    except KeyboardInterrupt:
        pass  # User interrupted, exit cleanly


def _print_commit_list(rev_range: str, heading: str) -> None:
    """`git log --oneline <range>` under a heading; silent if git fails
    (non-critical), explicit when the range is empty."""
    try:
        log_result = run_command(
            ["git", "log", "--oneline", rev_range],
            cwd=SERVER_DIR,
            check=False,
        )
    except (subprocess.TimeoutExpired, subprocess.CalledProcessError, OSError):
        return
    if log_result.returncode != 0:
        return
    commits = log_result.stdout.strip().splitlines()
    if not commits:
        console.print(f"\n[bold]{esc(heading)}[/bold]: no commits in {esc(rev_range)}")
        return
    console.print(f"\n[bold]{esc(heading)}[/bold] ({esc(len(commits))} commit{esc('s' if len(commits) != 1 else '')}):")
    for line in commits:
        console.print(f"  {esc(line)}")
    console.print()


def _justfile_serves_socket(commit: str | None = None) -> bool:
    """Whether serve-prod at `commit` (default: the checkout) serves an
    inherited socket (CHT-1970). Unknown counts as no."""
    try:
        if commit is None:
            text = (PROJECT_DIR / "justfile").read_text()
        else:
            result = run_command(["git", "show", f"{commit}:justfile"], cwd=SERVER_DIR, check=False, timeout=30)
            if result.returncode != 0:
                return False
            text = result.stdout or ""
    except (OSError, UnicodeDecodeError, subprocess.TimeoutExpired):
        return False
    return isinstance(text, str) and "LISTEN_FDS" in text


def _report_service_file_update(update: ServiceFileUpdate) -> None:
    if update.status == "updated":
        console.print(f"Updated service file {esc(update.path)} (previous kept at {esc(update.backup)}):")
        for line in update.diff:
            console.print(f"  {line}", markup=False, highlight=False)
    elif update.status == "unchanged":
        console.print("  [dim]Service file is up to date.[/dim]")
    else:
        console.print(f"  [yellow]Service file not updated: {escape(update.reason)}.[/yellow]")
        console.print("  [dim]It is used as it is. Server settings such as OAUTH_ENABLED belong in "
                      "'chaotic system config set' (see 'chaotic system config list').[/dim]")
        if get_os() == "linux":
            console.print("  [dim]Other settings of your own belong in a drop-in "
                          "(systemctl --user edit chaotic) so future upgrades can update the unit.[/dim]")


def _by_hand(commit: str | None, backup_path: Path) -> str:
    """Every step of going back to `commit` and the database it had, in
    order. The dependencies before the start: the old code does not run on
    the new version's (CHT-2448). `commit` None: it is checked out already."""
    code = (f"'git reset --hard {commit}' in {SERVER_DIR}, 'just sync' there, " if commit else "")
    return (f"'chaotic system stop', {code}'chaotic system backup --restore {_backup_stamp(backup_path)}', "
            "then 'chaotic system start'")


def _say_how_to_finish(commit: str | None, backup_path: Path) -> None:
    """The database did not go back. Where it is, the one command that
    finishes the rollback, and the same by hand."""
    damage = _damage(backup_path) if backup_path.exists() else None
    if damage:
        # Trying again would only say so again.
        console.print(f"[red]The backup from before this upgrade, {esc(backup_path)}, is damaged ({esc(damage)}) and "
                      f"cannot be put back.[/red] The database as it is now was not touched: {esc(DATABASE_PATH)}. "
                      "Keep both files.")
        older = [b for b in list_backups() if b != backup_path and _backup_stamp(b) < _backup_stamp(backup_path)]
        if older:
            console.print("[bold]Next[/bold], to go back to the backup before that one, losing what was written "
                          f"since: {esc(_by_hand(commit, older[0]))}.")
        else:
            console.print("[bold]Next, run 'chaotic system status'[/bold]: it says whether the server works with the "
                          "database as it is. There is no older backup.")
        return
    console.print(f"Your data is safe: the database from before this upgrade is in {esc(backup_path)}.")
    if upgrade_journal.read() is not None:
        console.print("[bold]Next, run 'chaotic system upgrade --yes'[/bold]: it finishes putting the old version back"
                      + (", or keeps the new one if that works by then." if commit else "."))
        console.print(f"[dim]Or by hand, losing what was written since the backup: {esc(_by_hand(commit, backup_path))}.[/dim]")
    else:
        console.print("[bold]Next[/bold], losing what was written since the backup: "
                      f"{esc(_by_hand(commit, backup_path))}.")


def _roll_back(
    current_commit: str | None, backup_path: Path | None,
    port: int | None = None, host: str = "127.0.0.1", was_running: bool = True,
    service_update: ServiceFileUpdate | None = None,
    cli: str = "unchanged",
) -> None:
    """Undo a failed upgrade: stop whatever is running, restore the previous
    checkout, the previous service file (if the upgrade rewrote it) and (if
    one was taken) the database backup, re-sync the venvs for the restored
    checkout (CHT-1694), restart.

    `cli` is how far the upgrade got with the CLI: "new" (reinstalled and
    verified: that CLI, the newer upgrade tool, stays), "partial" (the
    reinstall started and did not verify: the previous commit's CLI is
    reinstalled so none is left half-installed) or "unchanged" (never
    touched: left alone).

    If the previous commit cannot be checked out, the database is NOT
    restored either: the new code is what will run, and it needs the
    database it migrated.

    The database step is skipped, loudly, if something still holds the port
    after the service was told to stop: that is exactly the CHT-1363 case
    (a process the service unit does not own), and copying a backup over a
    file that process has open would lose the restore or corrupt the file.
    """
    auto_upgrade.rolled_back(False)  # until the end below: this may be interrupted
    if service_update is None or (service_update.status != "updated" and not service_update.socket_change):
        # Rewritten by the run that was killed, if this one finishes it.
        service_update = upgrade_journal.service_file_update(upgrade_journal.read()) or service_update
    before = upgrade_journal.read()
    upgrade_journal.phase(upgrade_journal.ROLLING_BACK)
    whole = True
    # A stop still in progress reads as "not active" and uvicorn closes its
    # listener on SIGTERM, so neither database_in_use() nor the port proves
    # the dying process has let go of the database. Restore only after a
    # stop that succeeded AND settled to a state with no process.
    stopped = stop_service()
    state = wait_for_service_settled()
    checked_out = False
    checkout_failed = False
    abandoned_commit = None
    if current_commit:
        try:
            abandoned_commit = get_current_commit()
        except Exception:  # noqa: BLE001 -- only an optimisation of the re-sync
            abandoned_commit = None
        checked_out, err = checkout_version(current_commit, force=True)
        checkout_failed = not checked_out
        if checkout_failed:
            console.print(
                f"[red]Could not check out the previous commit {esc(current_commit[:7])}"
                f"{f': {escape(err)}' if err else ''}. The server checkout is still on the new code.[/red]"
            )
    if service_update is not None and (service_update.status == "updated" or service_update.socket_change):
        if checkout_failed:
            # Like the database below: the new code is what will run, so
            # it keeps the unit the upgrade wrote for it.
            console.print(
                f"[red]NOT restoring the previous service file: the checkout is still on the new code. "
                f"It is at {esc(service_update.backup)}.[/red]"
            )
        elif restore_service_file(service_update):
            console.print(f"Restored the previous service file from {esc(service_update.backup)}.")
        else:
            whole = False
            console.print(
                f"[red]Could not restore the previous service file; it is at {esc(service_update.backup)}.[/red]"
            )
    restored = backup_path is None
    if backup_path:
        if checkout_failed:
            console.print("[red]NOT restoring the database backup: the checkout is still on the new code, which "
                          "would refuse the old database.[/red]")
            _say_how_to_finish(current_commit, backup_path)
        elif database_in_use(port, host):
            console.print(
                f"[red]NOT restoring the database backup: something is still running against it"
                f"{esc(f' (port {port} is in use)' if port is not None else '')}. Stop it first.[/red]"
            )
            _say_how_to_finish(None, backup_path)
        elif not (stopped and state in _STOPPED_STATES):
            console.print(
                f"[red]NOT restoring the database backup: the server did not stop cleanly "
                f"(service state '{esc(state)}'), so it may still have the database open. Stop it first.[/red]"
            )
            _say_how_to_finish(None, backup_path)
        elif not _keep_what_is_replaced():
            pass  # it said why, and what to do
        else:
            try:
                restored = restore_backup(backup_path, port=port, host=host)
            except Exception as e:  # noqa: BLE001 -- the old code must still be restarted
                console.print(f"[red]{escape(f'{type(e).__name__}: {e}')}[/red]")
                restored = False
            if not restored:
                console.print("[red]The database backup was not put back. If something still has the database "
                              "open, stop it first.[/red]")
                _say_how_to_finish(None, backup_path)
    if checked_out:
        whole = _resync_for_rollback(current_commit, cli, abandoned_commit) and whole
    complete = checked_out and restored and whole
    if complete:
        upgrade_journal.phase(upgrade_journal.ROLLED_BACK)
    if not was_running:
        console.print(
            "[yellow]The server was not running before this upgrade; starting the previous "
            "version anyway so it is not left down.[/yellow]"
        )
    if not start_service():
        console.print("[red]CRITICAL: Failed to restart server after rollback. Manual intervention required.[/red]")
    else:
        console.print("[yellow]Rolled back to previous version.[/yellow]")
    # Until the old version answers it is not over. But if all was put back
    # before and this start did not help either, its trouble is its own, and
    # a newer version may be the cure.
    auto_upgrade.rolled_back(complete)
    answering = _print_service_state(port, host)
    # Nor can one be expected to answer that was stuck before (`earlier`).
    if complete and (answering or (before is not None and (
            before.phase == upgrade_journal.ROLLED_BACK or before.earlier))):
        upgrade_journal.end(undone=True)


def _keep_what_is_replaced() -> bool:
    """Before a rollback puts the backup back: if the new version may have
    taken requests, keep a copy of the database and name it. False if it
    could not be kept: then the backup must not go back (CHT-2369)."""
    entry = upgrade_journal.read()
    if not DATABASE_PATH.exists() or (entry and not upgrade_journal.may_have_served(entry.to_commit)):
        return True
    try:
        kept = create_backup(attachments=False)
        if kept is None:
            raise BackupError("no copy was made")
        # First its name, then the mark: with the server stopped it is now
        # decided, and a kill from here on is still followed by the restore,
        # unless a server gets in between.
        console.print(f"[yellow]The new version may have been used for a moment. The database as it was then is "
                      f"kept in {esc(kept)}.[/yellow]")
        upgrade_journal.not_served_yet()
    except (BackupError, OSError) as e:
        console.print(f"[red]NOT restoring the database backup: the database as it is now could not be kept "
                      f"({esc(e)}). Free some space and run 'chaotic system upgrade --yes' again.[/red]")
        return False
    return True


def _leave_new_version(unfinished: "upgrade_journal.Unfinished", why: str, port: int | None, host: str) -> None:
    """Finishing a killed upgrade failed, and going back would lose data:
    start what is there and say what a person can do. The journal stays,
    so the next run tries again."""
    auto_upgrade.rolled_back(False)
    console.print(f"[red]The old version is not put back: {esc(why)}.[/red]")
    if unfinished.backup is not None and unfinished.backup.exists():
        console.print(
            "To go back all the same, losing what was written since: "
            f"{esc(_by_hand(unfinished.from_commit, unfinished.backup))}.")
    console.print("Once there is a newer version, 'chaotic system upgrade' moves on to it "
                  "(with --version origin/<branch> if this server follows a branch).")
    if not start_service():
        console.print("[red]CRITICAL: Failed to start the server. Manual intervention required.[/red]")
    _print_service_state(port, host)


_STOP_SIGNALS = tuple(s for s in (getattr(signal, "SIGHUP", None), signal.SIGTERM, signal.SIGINT) if s is not None)


@contextlib.contextmanager
def _signals_deferred():
    """Hold SIGHUP, SIGTERM and SIGINT back for a step that must not be cut
    in half; any that arrived are delivered when it ends (PR #674 review
    I4: an interrupt between a unit file's write and the return of what
    was written left the rollback unable to restore it). A platform or
    thread without pthread_sigmask runs the step unprotected."""
    try:
        previous = signal.pthread_sigmask(signal.SIG_BLOCK, _STOP_SIGNALS)
    except (AttributeError, ValueError, OSError):
        yield
        return
    try:
        yield
    finally:
        signal.pthread_sigmask(signal.SIG_SETMASK, previous)


@contextlib.contextmanager
def _hangups_ignored():
    """While rolling back, ignore SIGHUP and SIGTERM: the
    terminal is gone and sshd or logind follow a hang-up with SIGTERM,
    which would cut the rollback short between the checkout and the
    database restore (PR #674 review I1, I2). Ctrl-C still reaches it:
    an operator who presses it again means it.

    Ignored, not handled: the commands a rollback runs inherit that, and a
    closing terminal signals them too. So nothing says when the output has
    nowhere to go, and the streams find out for themselves, from here on."""
    for name in ("stdout", "stderr"):
        if not isinstance(getattr(sys, name), (_MayGoSilent, type(None))):  # None: started with it closed
            setattr(sys, name, _MayGoSilent(getattr(sys, name)))
    previous = {}
    for signum in _STOP_SIGNALS:
        if signum == signal.SIGINT:
            continue
        try:
            previous[signum] = signal.signal(signum, signal.SIG_IGN)
        except (ValueError, OSError):
            pass  # not the main thread
    try:
        yield
    finally:
        for signum, handler in previous.items():
            try:
                signal.signal(signum, handler)
            except (ValueError, OSError, TypeError):
                pass


def _on_window_interrupt(
    window: dict, current_commit: str | None, backup_path: Path | None,
    port: int | None = None, host: str = "127.0.0.1", was_running: bool = True,
    progress: dict | None = None,
) -> None:
    """Ctrl-C, a hang-up or SIGTERM between the upgrade's stop and the new
    version answering (CHT-2054, CHT-2055). Never leaves the server down behind deploy.hold:

    - nothing changed yet (the stop, the backup): the server is started
      again if it was running, and the gate opened if it was not;
    - the checkout or the migrations began: rolled back like any failure;
    - a rollback was already running, or another interrupt arrives while
      this one is handled (sshd sends SIGHUP, then SIGTERM): no second
      rollback. The server is started on whatever is checked out, and the
      gate is opened in any case, so a request is never held forever.
    """
    # The database backup is restored only once migrations may have
    # touched the database (review M1): a checkout alone left it as it was.
    restore = backup_path if window.get("migrating") and not window.get("stay") else None
    with _hangups_ignored():
        try:
            console.print("\n[yellow]Interrupted (Ctrl-C, the terminal closed, or the process was told to stop).[/yellow]")
            upgrade_journal.not_its_fault()
            if window.get("rolling_back"):
                console.print("[red]The rollback was interrupted.[/red]")
                _start_after_interrupted_rollback(port, host, restore, current_commit)
                return
            if window.get("changed") and window.get("stay"):
                _leave_new_version(*window["stay"], port, host)
                return
            if window.get("changed"):
                console.print("Rolling back...")
                window["rolling_back"] = True
                _roll_back(current_commit, restore, port=port, host=host, was_running=was_running,
                           service_update=window.get("service_update"), cli=_cli_state(progress or {}))
                return
            console.print("Nothing was changed.")
            if was_running:
                if not start_service():
                    console.print("[red]CRITICAL: Failed to restart the server. Manual intervention required.[/red]")
            _print_service_state(port, host)
        except KeyboardInterrupt:
            console.print("\n[red]Interrupted again.[/red]")
            _start_after_interrupted_rollback(port, host, restore, current_commit)
        finally:
            # A start above already opened the gate. Behind chaotic.socket
            # an open gate lets the next request start the server even if
            # every start here was cut short. Only a gate this upgrade
            # holds is released: in classic-unit mode there is none to
            # open, and releasing would create one (review M2).
            if _deploy_gate_fd is not None:
                release_deploy_gate()


def _start_after_interrupted_rollback(port: int | None, host: str, backup_path: Path | None = None,
                                      commit: str | None = None) -> None:
    """Start the server on whatever is checked out, once, and say what
    state it is in; a further interrupt is swallowed (CHT-2054)."""
    console.print("[red]Starting the server on whatever is checked out; check it with "
                  "'chaotic system status' and 'chaotic system logs'.[/red]")
    if backup_path is not None:
        # The rollback may have stopped before the restore (review I3).
        console.print("[red]The database may not have been put back.[/red]")
        _say_how_to_finish(commit, backup_path)
    try:
        if not start_service():
            console.print("[red]CRITICAL: Failed to start the server. Manual intervention required.[/red]")
        _print_service_state(port, host)
    except KeyboardInterrupt:
        console.print("[red]The start was interrupted too. Run 'chaotic system start'.[/red]")


def _resync_for_rollback(previous_commit: str, cli: str, abandoned_commit: str | None) -> bool:
    """The upgrade synced the server's venv for the commit being abandoned;
    put it back for the previous one before it is restarted (CHT-1694),
    and say which CLI is installed afterwards. The CLI the upgrade
    installed stays when its reinstall was verified: it is the upgrade
    tool, and rolling it back would hand the operator's retry an older
    `system upgrade`. Only a reinstall that started and did not verify is
    replaced by the previous commit's CLI, so none is left half-installed;
    a CLI the upgrade never touched is left alone.

    A failure here, a Ctrl-C included, is reported and the restart still
    happens: the server back on the old code is worth more than a clean
    environment, and a rollback must never start another rollback.
    Returns whether it worked."""
    reinstall = cli == "partial"
    what = "dependencies and the CLI" if reinstall else "dependencies"
    console.print(f"Re-syncing {esc(what)} for the previous version...")
    try:
        ok, message = resync_checkout(reinstall=reinstall, abandoned_commit=abandoned_commit)
    except KeyboardInterrupt:
        ok, message = False, "Interrupted (Ctrl-C)."
    except Exception as e:  # noqa: BLE001 -- the old code must still be restarted
        ok, message = False, f"{type(e).__name__}: {e}"
    if ok:
        console.print(f"  [dim]{escape(message)}[/dim]")
    else:
        console.print(f"[red]{escape(message)}[/red]")
        console.print(
            f"[red]The re-sync for the previous version did not complete, so its virtualenv"
            f"{esc(' and the installed CLI' if reinstall else '')} may not match the code. "
            "Starting it anyway.[/red]"
        )
        reinstall_hint = f" and 'uv tool install --force --reinstall {PROJECT_DIR / 'cli'}'" if reinstall else ""
        console.print(
            f"Once the cause is fixed, run 'just sync-backend' in {esc(PROJECT_DIR)}{esc(reinstall_hint)}, "
            "then 'chaotic system stop' and 'chaotic system start'."
        )
    if cli == "new":
        console.print(
            "CLI: keeping the version this upgrade installed and verified (the newer upgrade tool). "
            "It is newer than the server now running: re-run the upgrade rather than "
            "'chaotic system reconfigure'."
        )
    elif not reinstall:
        console.print("CLI: unchanged (the upgrade never reinstalled it).")
    elif ok:
        console.print(f"CLI: reinstalled from the previous version ({esc(previous_commit[:7])}) and verified.")
    else:
        console.print("[red]CLI: may be half-installed; reinstall it with the command above.[/red]")
    return ok


def _finish_rollback(unfinished: "upgrade_journal.Unfinished", yes: bool) -> None:
    """Go back to the version before a killed upgrade (CHT-2369), and exit.
    Returns only if that would lose data: the upgrade is then finished."""
    if isinstance(upgrade_journal.way_back(unfinished), str):
        return  # asked again once the server is stopped, below
    old = describe_commit(unfinished.from_commit)
    if unfinished.phase in (upgrade_journal.ROLLING_BACK, upgrade_journal.ROLLED_BACK):
        console.print(f"[yellow]An earlier upgrade failed, and putting {esc(old)} back was cut short.[/yellow]")
    else:
        console.print(f"[yellow]An earlier upgrade to {esc(describe_commit(unfinished.to_commit))} stopped without a "
                      f"word, and that version does not answer. Putting {esc(old)} back.[/yellow]")
    if not yes:
        try:
            confirmed = _confirm_action(f"\nFinish going back to {old}?")
        except click.Abort:
            console.print("\n[yellow]No answer. Nothing was changed. Pass --yes to run without a prompt.[/yellow]")
            raise SystemExit(1)
        if not confirmed:
            console.print("[yellow]Cancelled. Nothing was changed.[/yellow]")
            raise SystemExit(0)
    server_info = load_server_json()
    port, host = server_info.get("port", DEFAULT_PORT), server_info.get("host", "127.0.0.1")
    auto_upgrade.phase("putting the old version back", from_commit=unfinished.from_commit,
                       to_commit=unfinished.to_commit, stopped=True, changed=True)
    if socket_mode_installed() and not hold_deploy_gate():
        console.print(f"[red]Another upgrade holds {esc(DEPLOY_GATE)}; wait for it to finish.[/red]")
        raise SystemExit(1)
    try:
        with _hangups_ignored():
            # It may have been used up to here, the wait at the prompt included.
            was_running = is_service_running()
            console.print("Stopping the server...")
            stopped = stop_service(keep_socket=socket_mode_installed())
            if not (stopped and _deploy_gate_fd is not None):
                wait_for_service_settled()
            # Else a request has it starting again already, but it stays at
            # the gate held here: waiting for that would be waiting for
            # ourselves, until the time is up (CHT-2450).
            way_back = upgrade_journal.way_back(unfinished)
            if isinstance(way_back, str):
                # As it was found: what follows may still end without a change.
                if was_running:
                    start_service()
                elif _deploy_gate_fd is not None:
                    release_deploy_gate()
                return
            _roll_back(way_back.commit, way_back.restore, port=port, host=host, was_running=True)
    except KeyboardInterrupt:
        console.print("[red]The rollback was interrupted again. Run this command again to finish it.[/red]")
        raise SystemExit(130)
    if upgrade_journal.read() is None:
        console.print("The earlier upgrade is undone. To try the new version again, run 'chaotic system upgrade'.")
    raise SystemExit(1)


def _cli_state(progress: dict) -> str:
    """How far run_migrations got with the CLI, for _roll_back's `cli`."""
    if progress.get("cli_installed"):
        return "new"
    return "partial" if progress.get("cli_reinstall_started") else "unchanged"


def _opens_gate_on_handled_exit(func):
    """An upgrade that ends on its own terms (a cancel, a refused backup, a
    rollback) has put the server back as it found it, so it must not leave
    the deploy gate's hold file closing the server to the next request
    (PR #510 re-review). Paths that start the server open it already; this
    covers the ones that exit with the server left as it was. A crash
    mid-window is not a handled exit and keeps the hold; Ctrl-C, a hang-up
    or SIGTERM there is, since the upgrade restarts or rolls back first
    (CHT-2054)."""
    import functools

    @functools.wraps(func)
    def wrapper(*args, **kwargs):
        try:
            return func(*args, **kwargs)
        except SystemExit:
            if _deploy_gate_fd is not None:
                release_deploy_gate()
            raise
    return wrapper


@system.command("upgrade")
@click.option("--version", "target_version", default=None, help="Version to upgrade to (default: latest)")
@click.option("--no-backup", is_flag=True, help="Skip database backup (not recommended)")
@click.option("--yes", "-y", is_flag=True, help="Skip confirmation prompts")
@click.option("--fake-initial", is_flag=True, help="Fake-apply initial migration (for pre-Oxyde databases)")
@click.option(
    "--allow-downgrade", is_flag=True,
    help="Permit a target that is older than (or diverged from) the deployed commit. "
         "Off by default: an upgrade must never move a server backwards by accident (CHT-1357).",
)
@click.option(
    "--unattended", is_flag=True,
    help="Run with nobody watching, as `chaotic system auto-upgrade` does: no questions, to origin/deploy/live "
         "unless --version is given, and hold back from anything that changes existing data.",
)
@auto_upgrade.runs_unattended
@_releases_upgrade_lock
@_opens_gate_on_handled_exit
def system_upgrade(target_version, no_backup, yes, fake_initial, allow_downgrade):
    """Upgrade to a new version.

    This command first asks for confirmation (unless --yes), before
    anything below happens, so a "no" or an unanswered prompt changes
    nothing. Only one upgrade runs at a time: a second one started while
    another is running (or while reconfigure with changes, config changes,
    install, start, stop or a backup is) is refused at once and changes
    nothing. Then it:
    1. Prepares the new version in a staging checkout (~/.chaotic/staging)
       while the server keeps running: syncs its dependencies, which warms
       the cache for step 4, and builds the frontend bundle there. If the
       sync fails, it stops here and the server was never stopped
    2. Stops the server and backs up your database (unless --no-backup)
    3. Checks out the new version
    4. Syncs dependencies, runs database migrations and copies in the
       bundle built in step 1
    5. Regenerates the systemd unit / launchd plist when what this CLI
       would write differs and only adds settings (backing up the old
       file to ~/.chaotic/service-backups and printing a redacted
       diff); rollback restores that backup
    6. Starts the server (even if it was stopped beforehand) and verifies
       /health
    7. Rolls back automatically (previous checkout, database backup,
       previous code restarted) if syncing, reinstalling the CLI or
       migrating fails, if the health check fails, or if the process
       answering the port is not running the new commit

    Refuses to move the server to an older or diverged commit unless
    --allow-downgrade is given: the default target is the newest tag on
    origin/main, and tags can fall behind what is deployed. With it, the
    database changes the older version does not have are undone first
    (after a backup), and work done since is kept.

    If migrations fail with "already exists" and the database has no
    migration records, it predates the migration system. Re-run with
    --fake-initial to mark the initial schema as already applied, then
    apply new migrations normally:

        chaotic system upgrade --fake-initial --yes

    --fake-initial is refused on a database that already has migration
    records, before the server is stopped: there it would delete every
    record after the first (CHT-2263). The flag can be used even when
    already on the latest code version — it will skip the checkout but
    still run migrations.

    With --unattended nothing is asked, and the server is left as it is
    when the new version has a migration that deletes or rewrites existing
    data, when the server was stopped by hand, or when this version already
    failed here. `chaotic system auto-upgrade status` shows the outcome.

    If an earlier upgrade was killed partway (a power cut, say), this first
    puts that right: it finishes that upgrade, or puts the old version and
    its data back if that is what was cut short or the new one does not
    work. Run it again to move on to a newer version.
    """
    if not is_server_installed():
        console.print("[red]Chaotic server is not installed.[/red]")
        console.print("Run 'chaotic system install' first.")
        raise SystemExit(1)

    # Validate version if provided (security)
    if target_version and not validate_git_ref(target_version):
        console.print(f"[red]Invalid version: {esc(target_version)}[/red]")
        console.print("Version must be a valid git tag or branch name.")
        raise SystemExit(1)

    # CHT-1977: one upgrade at a time, from here to the end: the fetch, the
    # staging checkout, the stop, the backup, the checkout and the migrate
    # all act on state a second run would share. After the argument check
    # (a bad --version is reported as such), before anything reads state.
    _refuse_if_upgrade_locked("upgrade")

    if fake_initial:
        blocker = _fake_initial_blocker(DATABASE_PATH)
        if blocker:
            console.print(f"[red]{escape(blocker)}[/red]")
            raise SystemExit(1)

    # Get current version
    current_version = get_current_version()
    current_commit = get_current_commit()
    auto_upgrade.phase("checking the server", from_commit=current_commit)
    unfinished = upgrade_journal.find(current_commit)
    auto_upgrade.check_server(current_commit, unfinished=unfinished is not None)
    upgrade_journal.remove_stale_git_locks(killed=unfinished is not None)
    upgrade_journal.mend_index()
    superseded = None
    if unfinished is not None:
        if upgrade_journal.should_undo(unfinished):
            _finish_rollback(unfinished, yes)
        if upgrade_journal.is_stuck(unfinished, current_commit) and auto_upgrade.started_after_all(current_commit):
            unfinished = upgrade_journal.find(current_commit)  # it was only down
    if unfinished is not None:
        if upgrade_journal.is_stuck(unfinished, current_commit):
            newer = None
            if auto_upgrade.fetch(target_version):
                newer = resolve_commit(target_version or get_latest_version() or "origin/main")
            if (newer and upgrade_direction(current_commit, newer) == "forward"
                    and not (auto_upgrade.unattended() and newer in unfinished.failed)):
                console.print(f"[yellow]An earlier upgrade to {esc(describe_commit(unfinished.to_commit))} was cut "
                              "short, and that version does not work. Moving on to a newer one.[/yellow]")
                superseded, unfinished = unfinished, None
            else:
                auto_upgrade.nothing_newer()
    if unfinished is not None:
        console.print(f"[yellow]An earlier upgrade to {esc(describe_commit(unfinished.to_commit))} was cut short. "
                      "Finishing it.[/yellow]")
        if target_version is not None and resolve_commit(target_version) != unfinished.to_commit:
            console.print(f"Run this again afterwards to move on to {esc(target_version)}.")
        target_version = unfinished.to_commit
    auto_upgrade.phase("fetching the new version")
    console.print(f"Current version: {esc(current_version or 'unknown')}")

    # Fetch updates. Not to finish an upgrade: that had its version already.
    if unfinished is None:
        console.print("Fetching updates...")
        if not auto_upgrade.fetch(target_version):
            console.print("[red]Failed to fetch updates.[/red]")
            raise SystemExit(1)

    # Determine target version
    target_was_default = target_version is None
    if target_version is None:
        target_version = get_latest_version()
        if target_version is None:
            # Fall back to origin/main if no tags
            target_version = "origin/main"

    console.print(f"Target version:  {esc(target_version)}")

    target_commit = resolve_commit(target_version)
    if target_commit is None:
        console.print(f"[red]Unknown version: {esc(target_version)}[/red] (not a tag, branch, or commit in the server checkout)")
        raise SystemExit(1)

    # An upgrade must never move the server backwards by accident (CHT-1357):
    # the default target is the newest tag, and tags can lag origin/main --
    # production once sat 13 days AHEAD of the newest tag, so a bare
    # `system upgrade` would have checked out older code, shown an empty
    # changelog, passed its health check and reported success.
    # Finishing one goes on from wherever it got to.
    direction = "finish" if unfinished else upgrade_direction(current_commit, target_commit)
    auto_upgrade.phase("checking the new version", to_commit=target_commit)
    auto_upgrade.check_direction(direction)
    if direction in ("backward", "diverged"):
        current_desc = describe_commit(current_commit)
        target_desc = describe_commit(target_commit)
        if direction == "backward":
            console.print(
                f"\n[red]Target {esc(target_desc)} is OLDER than the deployed commit {esc(current_desc)}:[/red] "
                "it is an ancestor of what is running, so this would be a downgrade, not an upgrade."
            )
            _print_commit_list(f"{target_commit}..{current_commit}", "Commits that would be REMOVED")
        else:
            console.print(
                f"\n[red]Target {esc(target_desc)} does not descend from the deployed commit {esc(current_desc)}:[/red] "
                "the histories have diverged, so this is not an upgrade."
            )
        if not allow_downgrade:
            if target_was_default:
                console.print(
                    "The newest tag is behind what is deployed. To deploy main instead: "
                    "chaotic system upgrade --version origin/main"
                )
            console.print("To roll back deliberately: chaotic system upgrade --version <ref> --allow-downgrade")
            raise SystemExit(1)
        console.print("[yellow]Proceeding anyway because --allow-downgrade was given.[/yellow]\n")
    elif direction == "forward":
        _print_commit_list(f"{current_commit}..{target_commit}", "Changelog")
    elif direction == "unknown":
        console.print(
            "[yellow]Could not determine where the deployed checkout sits relative to the target "
            "(no current commit, or git could not answer), so the downgrade check is skipped.[/yellow]"
        )

    # Check if already on target (commit identity, not version-string
    # equality: `describe --tags --always` output and a tag name only agree
    # when HEAD sits exactly on the tag).
    already_current = direction == "same" or (direction == "unknown" and current_version == target_version)
    missing = None
    if already_current and not fake_initial and not auto_upgrade.unattended():
        # The commit alone does not say the server got there (CHT-2369).
        missing = upgrade_journal.whats_missing(current_commit)
        if missing:
            console.print(f"[yellow]The latest version is checked out, but {esc(missing)}. "
                          "Finishing the upgrade.[/yellow]")
    if already_current and not fake_initial and not missing:
        auto_upgrade.nothing_new()
        # The CLI is reinstalled after the server is up (CHT-2000), so an
        # upgrade can finish the server and fail the CLI. Its retry lands
        # here and must finish the CLI, not report success (PR #520 review).
        if _installed_cli_is_stale():
            console.print("\nThe server is on the latest version, but the installed CLI is not. Reinstalling it...")
            progress: dict = {}
            ok, message, interrupted = _reinstall_cli_after_upgrade(progress)
            if not ok:
                console.print(f"[red]{escape(message)}[/red]")
                _print_cli_not_updated(progress)
                raise SystemExit(130 if interrupted else 1)
            console.print(f"  [dim]{escape(message)}[/dim]")
            _print_closing_path_cli_warning(progress)
            if interrupted:  # after it verified: as on the main path
                console.print("\n[green]Already on the latest version.[/green]")
                raise SystemExit(130)
        console.print("\n[green]Already on the latest version.[/green]")
        raise SystemExit(0)

    if unfinished is None:  # else it passed when it began
        auto_upgrade.check_holds(target_commit)
    auto_upgrade.phase("preparing the new version")
    auto_upgrade.hand_over(target_commit)

    gated = socket_mode_installed()
    if gated and not _justfile_serves_socket(target_commit):
        # The target's serve-prod would bind the port chaotic.socket holds
        # and crash-loop (PR #510 review): not something to find out with
        # the server down.
        console.print(
            f"[red]{esc(describe_commit(target_commit))} predates socket activation (CHT-1970), "
            "and this server runs behind chaotic.socket.[/red]"
        )
        console.print(
            "Nothing was changed. To go back that far, first return to the classic unit: "
            f"'chaotic system stop', delete {esc(get_socket_file_path())}, then 'chaotic system reconfigure'."
        )
        raise SystemExit(1)

    # CHT-2421: an older version refuses a database with migrations it does
    # not have, so they are undone first. Said, or refused, up front.
    undoing = None
    if direction in ("backward", "diverged", "unknown") or (unfinished is not None and current_commit != target_commit):
        undoing = downgrade.plan(target_commit)
        if unfinished is not None and isinstance(undoing, str):
            undoing = None  # finishing goes on regardless: it knows how to go back
    if isinstance(undoing, str):
        console.print(f"[red]This database has changes that {esc(describe_commit(target_commit))} does not know, "
                      f"and would refuse to start on: {esc(undoing)}.[/red]")
        console.print("Nothing was changed. The way back is a backup from before those changes: "
                      "see 'Going back' in docs/self-upgrade.md.")
        raise SystemExit(1)
    if undoing and ((direction == "unknown" and not allow_downgrade) or current_commit is None):
        # CHT-1357: never a downgrade nobody asked for; nor one that could
        # not be put back, for want of the commit to put back.
        console.print("[red]This would undo database changes, and git could not say "
                      + ("which version is running" if current_commit is None else "whether the target is older")
                      + ".[/red]")
        console.print("Nothing was changed."
                      + ("" if current_commit is None else " If you mean to go back, add --allow-downgrade."))
        raise SystemExit(1)
    if undoing and no_backup:
        console.print("[red]Going back undoes database changes, so it needs a backup: leave out --no-backup.[/red]")
        console.print("Nothing was changed.")
        raise SystemExit(1)
    if undoing:
        console.print(f"Going back undoes {esc(len(undoing.undo))} database change(s). Work done since is kept, except "
                      "what only the newer version can store. A full backup is taken first.")

    # CHT-2025: every question is asked before anything is stopped or
    # gated. Asked after the stop, an unanswered prompt (no tty over ssh:
    # click reads EOF and raises Abort, which is not a handled exit) left
    # the server down behind deploy.hold. An abort or a "no" here leaves
    # the server exactly as it was.
    if not yes:
        if unfinished or missing:
            action = f"Finish the upgrade to {describe_commit(target_commit)}?"
        elif already_current:
            action = "Run migrations with --fake-initial?"
        else:
            action = f"Upgrade from {current_version} to {target_version}?"
        try:
            confirmed = _confirm_action(f"\n{action}")
        except click.Abort:
            console.print("\n[yellow]No answer. Nothing was changed and the server was not stopped. "
                          "Pass --yes to run without a prompt.[/yellow]")
            raise SystemExit(1)
        if not confirmed:
            console.print("[yellow]Cancelled. Nothing was changed and the server was not stopped.[/yellow]")
            raise SystemExit(0)

    # CHT-1969: the slow work (dependency sync, npm ci, the bundle build)
    # runs in a staging checkout while the old server is still serving.
    # Nothing here touches the server checkout or the database, so a
    # failure stops the upgrade with the server never having gone down.
    prepared = None
    if not already_current and unfinished is None:
        console.print("Preparing the new version while the server keeps running...")
        prep_started = time.monotonic()
        try:
            prepared = prepare_release(target_commit)
        except KeyboardInterrupt:
            console.print("[yellow]Interrupted. Nothing was changed and the server was not stopped.[/yellow]")
            raise SystemExit(130)
        if not prepared.ok:
            console.print(f"[red]{escape(prepared.message)}[/red]")
            console.print("Nothing was changed and the server was not stopped.")
            raise SystemExit(1)
        console.print(f"  [dim]{escape(prepared.message)} ({time.monotonic() - prep_started:.1f}s)[/dim]")
        if prepared.staged:
            console.print(f"  [dim]frontend: {escape(prepared.frontend_message)}[/dim]")

    # Stop server FIRST (before backup to ensure consistent db state).
    # Stop anything that is not settled-stopped (CHT-1474): a crash-looping
    # unit sits in "activating" (auto-restart) and is not "running", but
    # systemd keeps relaunching it through the backup, checkout and migrate.
    state = service_state()
    was_running = is_service_running()
    must_stop = was_running or state not in _STOPPED_STATES
    server_info = load_server_json()
    port = server_info.get("port", DEFAULT_PORT)
    host = server_info.get("host", "127.0.0.1")
    # CHT-1364: what MCP toolset the running server serves, so the success
    # message can say definitively whether MCP clients must reconnect.
    version_before = get_remote_version(port, host=host) if was_running else None
    version_after = None
    # CHT-1970: behind chaotic.socket the port stays open through the
    # window, and the deploy gate keeps a request from starting the server
    # before the new version is in place. start_service() releases it.
    # Computed (and the predates refusal made) before the prompt; the gate
    # itself is taken after it (CHT-2025).
    if gated and not hold_deploy_gate():
        console.print(f"[red]Another upgrade holds {esc(DEPLOY_GATE)}; wait for it to finish.[/red]")
        console.print("Nothing was changed and the server was not stopped.")
        raise SystemExit(1)
    # How long the server is down, reported at the end (CHT-1969), from
    # before the stop: the drain is part of the window (CHT-2000). Each
    # step's share is reported too, so a slow one shows up.
    down_since = time.monotonic() if must_stop else None
    # Only behind chaotic.socket do requests queue through the window; a
    # classic unit's closed port refuses them instead (PR #520 re-review).
    drops_before = _listen_drops() if must_stop and gated else None
    window_steps: list[tuple[str, float]] = []
    lap_started = [down_since]

    def lap(step: str) -> None:
        if down_since is None:
            return
        now = time.monotonic()
        window_steps.append((step, now - lap_started[0]))
        lap_started[0] = now

    # CHT-2054, CHT-2055: Ctrl-C, a closed terminal (SIGHUP, which the
    # upgrade lock turns into a KeyboardInterrupt with output sent to
    # /dev/null, CHT-1977) or SIGTERM anywhere from the stop to the start
    # must not leave the server down behind deploy.hold. Before anything
    # changed, the server is started again as it was; after the checkout
    # or the migrations began, the upgrade is rolled back as on any
    # failure. A rollback already under way is not started twice. The window
    # ends once the new version has answered as itself: until then nothing
    # has shown that it works (CHT-1461).
    backup_path = None
    # What a failure goes back to: where this run started, or, finishing
    # one that was killed, where that one did (CHT-2369).
    rollback_commit, rollback_backup = current_commit, None
    if unfinished is not None:
        rollback_commit = unfinished.from_commit
        auto_upgrade.phase("finishing an earlier upgrade", from_commit=rollback_commit)
    progress: dict = {}
    window = {"changed": False, "migrating": False, "rolling_back": False, "service_update": None, "started": False,
              "stay": None}  # why a failure must not go back, if so

    def _window_roll_back(*args, **kwargs) -> None:
        window["rolling_back"] = True
        if window["stay"]:
            with _hangups_ignored():
                _leave_new_version(*window["stay"], port, host)
            return
        console.print("Rolling back...")
        # SIGTERM (a reboot) and SIGHUP wait for it: cut short, it leaves
        # the server down, or old code on a migrated database (CHT-1461).
        with _hangups_ignored():
            _roll_back(*args, **kwargs)
        window["rolling_back"] = False  # finished: no later "rollback interrupted" (review M3)

    auto_upgrade.phase("stopping the server", stopped=must_stop)
    try:
        if must_stop:
            console.print("Stopping server..." if was_running else f"Stopping server (service state '{esc(state)}')...")
            if gated:
                console.print("  [dim]The port stays open: requests wait for the new version instead of failing.[/dim]")
            if not stop_service(keep_socket=gated):
                # CHT-1474: nothing has been changed yet; make sure the server
                # is back up (or say plainly that it is not) before giving up.
                _handle_failed_stop(port, host)
                console.print("Nothing was changed. Retry the upgrade once the server can be stopped.")
                raise SystemExit(1)
            if not wait_for_service_stop(timeout=10):
                console.print("[yellow]Warning: Service may still be stopping[/yellow]")
        lap("stop")

        fresh = True  # the backup taken next is the one to go back to
        if unfinished is not None:
            way_back = upgrade_journal.way_back(unfinished)
            if isinstance(way_back, str):
                window["stay"], rollback_backup, fresh = (unfinished, way_back), unfinished.backup, False
                console.print(f"[yellow]If this fails, the old version is not put back: {esc(way_back)}.[/yellow]")
            else:
                rollback_backup, fresh = way_back.restore, way_back.as_it_is

        console.print()

        # Backup database (now safe since server is stopped)
        backup_path = None
        auto_upgrade.phase("backing up the database")
        if not no_backup and DATABASE_PATH.exists():
            console.print("Backing up database...")
            try:
                backup_path = create_backup(attachments=False)
            except BackupError as e:
                console.print(f"[red]{esc(e)}[/red]")
                console.print("Nothing was changed. Fix the backup problem or pass --no-backup deliberately.")
                if was_running:
                    start_service()
                _print_service_state(port, host)
                raise SystemExit(1)
            if backup_path:
                console.print(f"  [dim]{esc(backup_path)}[/dim]")
                cleanup_old_backups()
            else:
                console.print("  [dim]No database to backup[/dim]")
            lap("backup")

        if fresh:
            rollback_backup = backup_path

        if already_current:
            console.print("Already on latest code. Running migrations...")
        else:
            # Checkout new version (force to handle dirty state from uv sync etc.)
            console.print(f"Checking out {esc(target_version)}...")
            # The commit staging prepared, not the ref: a ref that moved since
            # would check out code nobody synced or built (PR #504 review).
            try:
                upgrade_journal.begin(rollback_commit, target_commit, rollback_backup, fresh=fresh,
                                      service=unfinished.service if unfinished else None, earlier=superseded)
            except OSError as e:
                console.print(f"[red]Could not write {esc(UPGRADE_JOURNAL)}: {esc(e)}[/red]")
                console.print("Nothing was changed.")
                if was_running:
                    start_service()
                _print_service_state(port, host)
                raise SystemExit(1)
            window["changed"] = True
            # What a killed upgrade migrated is undone with the rest.
            window["migrating"] = unfinished is not None
            if undoing:
                window["migrating"] = True
                console.print("Undoing database changes the older version does not have...")
                undone, message = downgrade.undo(undoing)
                if not undone:
                    console.print(f"[red]{escape(message)}[/red]")
                    _window_roll_back(rollback_commit, rollback_backup, port=port, host=host, was_running=was_running)
                    raise SystemExit(1)
                console.print(f"  [dim]{escape(message)}[/dim]")
                lap("undo")
            auto_upgrade.phase("checking out the new version", changed=True)
            ok, err = checkout_version(target_commit, force=True)
            if not ok:
                console.print(f"[red]Failed to checkout version.[/red]")
                if err:
                    console.print(f"  [dim]{esc(err)}[/dim]")
                # Rollback
                if unfinished is not None or undoing:
                    _window_roll_back(rollback_commit, rollback_backup, port=port, host=host, was_running=was_running)
                    raise SystemExit(1)
                window["rolling_back"] = True
                if current_commit:
                    console.print("Rolling back...")
                    back = checkout_version(current_commit, force=True)[0]
                    if back:
                        upgrade_journal.end(undone=True)
                    auto_upgrade.rolled_back(back)
                if was_running:
                    if not start_service():
                        console.print("[red]CRITICAL: Failed to restart server after rollback. Manual intervention required.[/red]")
                _print_service_state(port, host)
                raise SystemExit(1)
            lap("checkout")

        # Sync dependencies and run database migrations. The CLI is
        # reinstalled once the new server is up, outside the window (CHT-2000).
        console.print("Syncing dependencies and running migrations...")
        auto_upgrade.phase("syncing its dependencies", stopped=True, changed=True)
        window["changed"] = window["migrating"] = True
        interrupted = False
        try:
            success, message = run_migrations(fake_initial=fake_initial, progress=progress, reinstall=False)
        except KeyboardInterrupt:
            # run_command has already stopped the command's whole process
            # group; undo the rest like any other failure (review M1).
            success, message, interrupted = False, (
                "Interrupted (Ctrl-C, the terminal closed, or the process was told to stop)."), True
        except OSError as e:
            success, message = False, f"Could not run a command: {e}"
        if not success:
            unrecorded = _UNRECORDED_MIGRATION in message
            if unrecorded and rollback_backup is not None and not window["stay"]:
                # The rollback below restores the backup, which undoes the
                # migration as well, so its "record it with --fake" advice
                # would record a migration the restored database never ran.
                message = _without_record_advice(message)
            # escape(): the message carries the command's own output.
            console.print(f"[red]{escape(message)}[/red]")
            if unrecorded and rollback_backup is not None and not window["stay"]:
                console.print(
                    "The rollback below restores the database backup taken before this upgrade, which undoes "
                    "that migration too, so do not record it by hand. If the restore succeeds, fix the cause "
                    "and run the upgrade again; it applies the migration afresh."
                )
            # CHT-1477: a migration run that failed partway can leave the
            # database between schemas (each migration is transactional, a run
            # of several is not), and neither the new code nor the old one
            # serves that. Undo it like any other post-checkout failure: the
            # previous checkout, the backup (under _roll_back's guards), the
            # previous code restarted and checked. What to do next is said
            # first, so the last line is the server's state.
            migrate_started = progress.get("migrate_started", False)
            if rollback_backup is None and DATABASE_PATH.exists() and not window["stay"]:
                if migrate_started:
                    console.print(
                        "[red]No database backup was taken (--no-backup), so the database will NOT be "
                        "restored and may be partially migrated. The previous code refuses to start against "
                        "migrations it does not know, and the new code against missing ones.[/red]"
                    )
                    console.print(
                        "To recover, either restore a backup you trust "
                        "('chaotic system backup --list', then 'chaotic system backup --restore <timestamp>'), "
                        "or fix the cause above and run the upgrade again to finish migrating forward. "
                        f"'uv run --frozen oxyde showmigrations' in {esc(PROJECT_DIR / 'backend')} "
                        f"(with DATABASE_URL=sqlite+aiosqlite:///{esc(DATABASE_PATH)}) shows what was applied."
                    )
                else:
                    console.print("No migration ran, so the database was not changed.")
            if not interrupted:
                console.print("Fix the issue above, then run 'chaotic system upgrade --yes' again.")
            _window_roll_back(rollback_commit, rollback_backup, port=port, host=host, was_running=was_running,
                       cli=_cli_state(progress))
            raise SystemExit(130 if interrupted else 1)
        console.print(f"  [dim]{escape(message)}[/dim]")
        lap("sync+migrate")

        # Put the frontend bundle in place so it matches the updated src/:
        # copied from the staging build when there is one (CHT-1969), rebuilt
        # here otherwise. Non-fatal: the committed bundle (if a PR remembered
        # to commit it) is still served.
        console.print("Installing frontend bundle...")
        fe_ok, fe_msg = install_prepared_frontend(prepared)
        if fe_ok:
            console.print(f"  [dim]{esc(fe_msg)}[/dim]")
        else:
            console.print(f"  [yellow]{esc(fe_msg)}[/yellow]")
            console.print("  [yellow]Continuing; UI may be stale until the next successful build.[/yellow]")
        auto_upgrade.frontend(fe_ok, fe_msg)

        # Regenerate the service file while the server is down (CHT-1476):
        # install and reconfigure were the only writers, so fixes to the unit
        # never reached existing installs. No-op when nothing differs.
        console.print("Checking service file...")
        # Settings never stop an upgrade (PR #349 review): an entry the server
        # would refuse is named and left out of the regenerated file (which
        # then keeps the file as it is if that would drop it), and anything
        # unexpected is reported by type, never value, before the start.
        try:
            bad_settings = server_settings.invalid_settings(server_info)
            settings_errors, _ = server_settings.check(server_info)
            with _signals_deferred():
                service_update = window["service_update"] = reconcile_service_file(
                    port, host, server_info.get("secret_key", ""), settings=server_settings.valid_settings(server_info),
                    socket_ok=_justfile_serves_socket())
                upgrade_journal.service_file(service_update)
        except Exception as e:  # noqa: BLE001
            bad_settings, settings_errors = [], []
            service_update = window["service_update"] = ServiceFileUpdate("skipped", reason=f"checking server settings failed ({type(e).__name__})")
        _report_service_file_update(service_update)
        if service_update.socket_change == "created":
            console.print(f"  [dim]Added {esc(get_socket_file_path())}: from the next upgrade on, requests "
                          "wait through the restart instead of failing.[/dim]")
        elif service_update.socket_change == "updated" and _socket_active():
            # Still bound to the old address (keep_socket left it running).
            restart_socket()
        if bad_settings:
            console.print(f"  [yellow]Left out of the service file (invalid in server.json): "
                          f"{escape(', '.join(bad_settings))}. See 'chaotic system config check'.[/yellow]")
        # Including a setting saved with `system config set --force` the
        # server cannot start with: say so before the start fails.
        _print_problems(settings_errors, [])
        lap("bundle+unit")

        # Start server, whatever state the upgrade found it in (CHT-1475): an
        # upgrade ends with the server running the new commit and verified, or
        # it fails saying so. A server stopped by hand beforehand used to be
        # left down behind an "Upgraded to" message.
        if not was_running:
            console.print("Starting server (it was not running before the upgrade)...")
        else:
            console.print("Starting server...")
        auto_upgrade.phase("starting the new version", blame=True)
        upgrade_journal.phase(upgrade_journal.STARTING)
        if not start_service():
            console.print("[red]Failed to start server.[/red]")
            _window_roll_back(rollback_commit, rollback_backup, port=port, host=host, was_running=was_running,
                       service_update=service_update, cli=_cli_state(progress))
            raise SystemExit(1)
        window["started"] = True
        lap("start")

        # Health check
        console.print("Waiting for health check...", end=" ")
        if not health_check(port, host=host):
            console.print("[red]FAILED[/red]")
            console.print("\nHealth check failed.")
            _window_roll_back(rollback_commit, rollback_backup, port=port, host=host, was_running=was_running,
                              service_update=service_update, cli=_cli_state(progress))
            raise SystemExit(1)
        console.print("[green]OK[/green]")

        # Liveness is not identity (CHT-1363): /health answering proves that
        # SOMETHING is on the port. If the new process failed to start while
        # an old one still held the port, the old code passes the health
        # check and "Upgraded to X" would be a lie. /health reports the
        # commit it is running; insist it is the one we checked out.
        new_commit = get_current_commit()
        if new_commit:
            console.print("Verifying the new process took over...", end=" ")
            matched, served = verify_deployed_commit(port, new_commit, host=host)
            if matched is False or (matched is None and auto_upgrade.unattended()):
                # Unattended, unconfirmed is not good enough: every version
                # that can be the target of such a run reports its commit.
                console.print("[red]FAILED[/red]")
                console.print(
                    f"\nPort {esc(port)} is answering, but with {esc(served or 'no commit')}, not "
                    f"{esc(new_commit[:7])}: the new process did not take over."
                )
                _window_roll_back(rollback_commit, rollback_backup, port=port, host=host, was_running=was_running,
                           service_update=service_update, cli=_cli_state(progress))
                raise SystemExit(1)
            if matched is None:
                # A server too old to report git_sha (before 4a9db89) or a
                # git-less host. Nothing on the port disagreed with us, but
                # nothing confirmed us either; say so instead of failing a
                # deliberate downgrade that can never pass this check.
                console.print("[yellow]UNVERIFIED[/yellow]")
                console.print(
                    f"  /health on port {esc(port)} reports no git_sha, so whether the new process took over "
                    "could not be confirmed. Check `chaotic system status` after this finishes."
                )
            else:
                console.print("[green]OK[/green]")
        lap("health")
    except KeyboardInterrupt:
        if window["started"] and not window["rolling_back"] and rollback_backup is None and progress.get("migrate_started"):
            # --no-backup: the old code would refuse the migrated database.
            console.print("\n[yellow]Interrupted. The new version was started but not checked, and there is no "
                          "backup to go back to, so it is left running. Check 'chaotic system status'.[/yellow]")
            raise SystemExit(130)
        _on_window_interrupt(window, rollback_commit, rollback_backup, port=port, host=host,
                             was_running=was_running, progress=progress)
        raise SystemExit(130)
    if down_since is not None:
        steps = ", ".join(f"{step} {seconds:.1f}s" for step, seconds in window_steps)
        console.print(f"[dim]Server was down for {time.monotonic() - down_since:.1f}s ({esc(steps)}).[/dim]")
        drops_after = _listen_drops() if drops_before is not None else None
        if drops_before is not None and drops_after is not None and drops_after > drops_before:
            # Host-wide counter: anything else listening here counts too.
            console.print(
                f"[yellow]{esc(drops_after - drops_before)} connection(s) were dropped at a full listen queue "
                "during the window (TcpExt ListenDrops, host-wide). Their clients retry with backoff, "
                "so they can wait well past the restart. If this recurs, raise net.core.somaxconn "
                "(it caps chaotic.socket's backlog) or set a larger Backlog= in the socket unit.[/yellow]"
            )

    upgrade_journal.end()

    # The CLI last (CHT-2000): the server does not need it, so it no
    # longer holds the window open. A failure here leaves the server
    # upgraded and running, and says so; nothing is rolled back.
    console.print("Reinstalling the CLI...")
    auto_upgrade.phase(auto_upgrade.CLI)
    auto_upgrade.server_upgraded(current_commit, target_commit)
    cli_ok, cli_message, cli_interrupted = _reinstall_cli_after_upgrade(progress)
    if cli_ok:
        console.print(f"  [dim]{escape(cli_message)}[/dim]")
    else:
        console.print(f"[red]{escape(cli_message)}[/red]")
        _print_cli_not_updated(progress)
    version_after = get_remote_version(port, host=host)
    if version_after and version_after.get("git_dirty"):
        console.print("[yellow]Warning: the server checkout has uncommitted changes (git_dirty).[/yellow]")

    # Success
    new_version = get_current_version()
    console.print()
    if direction == "backward":
        console.print(f"[bold green]Went back to {esc(new_version)}[/bold green]")
    else:
        console.print(f"[bold green]Upgraded to {esc(new_version)}[/bold green]")
    console.print(_mcp_reconnect_markup(version_before, version_after))
    _print_closing_path_cli_warning(progress)
    if not cli_ok:
        console.print("[red]The CLI was not updated; see above.[/red]")
        raise SystemExit(130 if cli_interrupted else 1)
    if cli_interrupted:
        raise SystemExit(130)


@system.command("backup")
@click.option("--list", "list_mode", is_flag=True, help="List available backups")
@click.option("--restore", "restore_timestamp", default=None, help="Restore from backup (timestamp, file name or 'latest')")
@_releases_upgrade_lock
def system_backup(list_mode, restore_timestamp):
    """Manage database backups.

    Without options, creates a new backup.
    Use --list to see available backups.
    Use --restore to restore from a backup.
    """
    if not is_server_installed():
        console.print("[red]Chaotic server is not installed.[/red]")
        raise SystemExit(1)

    if list_mode:
        backups = list_backups()
        if not backups:
            console.print("[yellow]No backups found.[/yellow]")
            return

        console.print("[bold]Available backups:[/bold]")
        for i, backup in enumerate(backups):
            size_mb = backup.stat().st_size / (1024 * 1024)
            # Extract timestamp from filename
            timestamp = backup.name.replace("chaotic.db.backup-", "")
            age_markup = ""
            if i == 0:
                age_markup = " [dim](latest)[/dim]"
            archive = attachments_backup_for(backup)
            files_note = ""
            if archive.exists():
                files_note = f", attachments {archive.stat().st_size / (1024 * 1024):.1f} MB"
            console.print(f"  {esc(timestamp)}  ({size_mb:.1f} MB{esc(files_note)}){age_markup}")
        return

    # CHT-1977: never replace the database under an upgrade's migrate, nor
    # snapshot it half migrated (a later `--restore latest` would pick that)
    # and prune backups alongside the upgrade's own.
    _refuse_if_upgrade_locked("backup --restore" if restore_timestamp else "backup")

    if restore_timestamp:
        backups = list_backups()
        if not backups:
            console.print("[red]No backups found.[/red]")
            raise SystemExit(1)

        if restore_timestamp == "latest":
            backup_path = backups[0]
        else:
            # Older versions told people to use the file's name (CHT-2445).
            backup_path = get_backup_path(restore_timestamp.removeprefix("chaotic.db.backup-"))
            if not backup_path.exists():
                console.print(f"[red]Backup not found: {esc(restore_timestamp)}[/red]")
                console.print("Run 'chaotic system backup --list' to see available backups.")
                raise SystemExit(1)

        console.print(f"Restoring from {esc(backup_path.name)}...")

        server_info = load_server_json()
        port = server_info.get("port", DEFAULT_PORT)
        host = server_info.get("host", "127.0.0.1")

        # An idle socket would start the server mid-restore (CHT-1970).
        was_running = is_service_running() or _socket_active()
        if was_running:
            console.print("Stopping server...")
            if not stop_service():
                _handle_failed_stop(port, host)
                console.print("Database NOT restored.")
                raise SystemExit(1)
            if not wait_for_service_stop(timeout=10):
                console.print("[yellow]Warning: Service may still be stopping[/yellow]")

        # restore_backup refuses while the service or anything on the port
        # is still up: a restore under a live connection is not a restore.
        if restore_backup(backup_path, port=port, host=host):
            console.print("[green]Database restored.[/green]")
        else:
            console.print("[red]Failed to restore backup.[/red]")
            if was_running:
                start_service()
            raise SystemExit(1)

        # The attachments that go with it (CHT-1996), while the server is
        # still stopped, so it never serves a row whose blob is on its way.
        attachments_failed = False
        archive = attachments_backup_for(backup_path)
        store = attachments_dir()
        if archive.exists() and _configured_attachments_dir() and not store.is_dir():
            # A moved store that is not there is a typo or an unmounted
            # disk: filling a new directory there would hide the files
            # once the disk mounts (PR #689 review).
            attachments_failed = True
            console.print(
                f"[red]Attachments not restored: {esc(ATTACHMENTS_DIR_SETTING)} names {esc(store)}, "
                "which is not a directory. Create or mount it, then run this restore again.[/red]"
            )
        elif archive.exists():
            try:
                restored, skipped = restore_attachments(archive, store)
            except (OSError, tarfile.TarError) as e:
                attachments_failed = True
                console.print(
                    f"[red]Could not restore the attachments from {esc(archive.name)}: {esc(e)}. "
                    "The database was restored; attachments whose files are missing answer 410 "
                    "until you run this restore again.[/red]"
                )
            else:
                note = f" ({skipped} archive entries skipped: not attachment files, or damaged)" if skipped else ""
                console.print(f"[green]Attachments restored: {esc(restored)} file(s) put back into "
                              f"{esc(store)}{esc(note)}.[/green]")
        else:
            console.print("[dim]This backup has no attachments archive; the attachments on disk were left as they are.[/dim]")

        if was_running:
            console.print("Starting server...")
            start_service()
            console.print("Waiting for health check...", end=" ")
            if health_check(port, host=host):
                console.print("[green]OK[/green]")
            else:
                console.print("[yellow]TIMEOUT[/yellow]")
        if attachments_failed:
            raise SystemExit(1)
        return

    # Default: create backup
    if not DATABASE_PATH.exists():
        console.print("[yellow]No database to backup.[/yellow]")
        return

    # The backup API snapshots through the WAL, so a running server is
    # fine (CHT-1207); say so rather than asking the operator to stop it.
    if is_service_running():
        console.print("[dim]Server is running; taking a consistent snapshot with SQLite's online backup.[/dim]")

    console.print("Creating backup...")
    # Resolved once, so the archive and the message name the same store.
    store = attachments_dir()
    store_missing = bool(_configured_attachments_dir()) and not store.is_dir()
    try:
        backup_path = create_backup(store=store)
    except BackupError as e:
        console.print(f"[red]{esc(e)}[/red]")
        raise SystemExit(1)
    if backup_path:
        size_mb = backup_path.stat().st_size / (1024 * 1024)
        console.print(f"[green]Backup created: {esc(backup_path.name)} ({size_mb:.1f} MB)[/green]")
        archive = attachments_backup_for(backup_path)
        if archive.exists():
            files_mb = archive.stat().st_size / (1024 * 1024)
            console.print(f"[green]Attachments archived: {esc(archive.name)} ({files_mb:.1f} MB) "
                          f"from {esc(store)}[/green]")
        cleanup_old_backups()
        if store_missing:
            # A moved store that is not there is most likely a mistyped
            # setting or an unmounted disk: fail, so a scheduled backup
            # shows it, rather than back up no attachments (CHT-2062).
            console.print(f"[red]No attachments archived: {esc(ATTACHMENTS_DIR_SETTING)} names "
                          f"{esc(store)}, which is not a directory. The database backup was kept.[/red]")
            raise SystemExit(1)
    else:
        console.print("[red]Failed to create backup.[/red]")
        raise SystemExit(1)


# --- Server settings (CHT-1592) -------------------------------------------
#
# server.json's "settings" map is the one supported place for server
# settings such as OAUTH_ENABLED and APP_BASE_URL. Every service file
# writer renders it, so a setting survives reconfigure and upgrade; a
# setting is never read back from the service file.


def _dropin_dir() -> Path:
    return get_systemd_user_dir() / f"{SYSTEMD_SERVICE}.d"


def _read_dropins() -> list[tuple[str, _ParsedService | None]]:
    """Each systemd drop-in (chaotic.service.d/*.conf) in the order
    systemd applies them, after the unit: by file name, so a later one
    wins. None for one that cannot be read or parsed."""
    if get_os() != "linux":
        return []
    try:
        files = sorted(_dropin_dir().glob("*.conf"))
    except OSError:
        return []
    found = []
    for conf in files:
        try:
            parsed = _parse_systemd_unit(conf.read_text())
        except (OSError, UnicodeDecodeError):
            parsed = None
        found.append((conf.name, parsed))
    return found


def _dropin_settings() -> dict[str, list[str]]:
    """Variable name -> the systemd drop-ins that set it ("?" -> the ones
    that could not be read). A drop-in is applied after the unit, so it
    wins over server.json."""
    found: dict[str, list[str]] = {}
    for name, parsed in _read_dropins():
        for var in (parsed.env if parsed else ["?"]):
            found.setdefault(var, []).append(name)
    return found


def _dropin_env() -> dict[str, tuple[str, str]]:
    """Variable name -> (value, drop-in it comes from) for what the
    drop-ins set, the last drop-in winning as in systemd."""
    found: dict[str, tuple[str, str]] = {}
    for name, parsed in _read_dropins():
        for var, value in (parsed.env if parsed else {}).items():
            found[var] = (value, name)
    return found


def _setting_env(env: dict[str, str]) -> dict[str, str]:
    """`env` without the variables every service file sets itself."""
    return {k: v for k, v in env.items() if k not in _IDENTITY_ENV_KEYS and k != "PATH"}


def _service_file_env() -> dict[str, str] | None:
    """The environment the service file on disk sets, or None if there is
    no readable, parseable one."""
    os_type = get_os()
    if os_type not in ("linux", "darwin"):
        return None
    try:
        parsed = _parse_service(get_service_file_path().read_text(), os_type)
    except (OSError, UnicodeDecodeError, RuntimeError):
        return None
    return parsed.env if parsed else None


def _dotenv_settings() -> dict[str, str]:
    """What backend/.env in the install sets (the server's fallback: any
    variable the service file sets wins over it)."""
    try:
        return server_settings.parse_dotenv_names((PROJECT_DIR / "backend" / ".env").read_text())
    except (OSError, UnicodeDecodeError):
        return {}


def _settings_notes(settings: dict[str, str]) -> list[str]:
    """Where the service file, a drop-in or backend/.env disagrees with
    server.json about a setting. Names only, never values."""
    notes = []
    unit_env = _service_file_env()
    if unit_env is not None:
        for name in sorted(settings):
            if unit_env.get(name) != settings[name]:
                notes.append(f"{name}: the service file does not say what server.json says. "
                             f"Run 'chaotic system config set {name} ...' again to rewrite it.")
        for name in sorted(set(_setting_env(unit_env)) - set(settings)):
            adopt = "adopt" if name in server_settings.KNOWN else f"adopt {name} --force"
            notes.append(f"{name}: set in the service file by hand, not in server.json, so "
                         "'chaotic system upgrade' will not update the file while it is there. "
                         f"Adopt it with 'chaotic system config {adopt}'.")
    dropin_env = _dropin_env()
    for name, files in sorted(_dropin_settings().items()):
        where = f"drop-in {', '.join(files)}"
        if name == "?":
            notes.append(f"Could not read drop-in {', '.join(files)} in {_dropin_dir()}.")
        elif name in settings and dropin_env[name][0] == settings[name]:
            notes.append(f"{name}: also set in {where}, to the same value. Delete it there so "
                         "server.json alone sets it.")
        elif name in settings:
            notes.append(f"{name}: also set in {where}, which overrides server.json.")
        elif name in server_settings.KNOWN:
            notes.append(f"{name}: set in {where}, not in server.json. Adopt it with "
                         "'chaotic system config adopt', then delete it from the drop-in.")
    dotenv = _dotenv_settings()
    for name in sorted(dotenv):
        if name in settings:
            notes.append(f"{name}: also set in {PROJECT_DIR / 'backend' / '.env'}, where the service "
                         "file's value overrides it. Remove it there to avoid confusion.")
        elif name in server_settings.KNOWN:
            notes.append(f"{name}: set in {PROJECT_DIR / 'backend' / '.env'}, not in server.json. "
                         f"Move it with 'chaotic system config set {name} <value>' and delete the line.")
    return notes


def _dropin_problems() -> tuple[list[str], list[str]]:
    """Drop-ins this CLI cannot account for: one that sets what the
    server is (HOST, PORT, SECRET_KEY, its database, PATH), which wins
    over both the service file and server.json and so defeats
    'system reconfigure', or one that resets or unsets the environment
    or reads an EnvironmentFile, which `check` cannot see through.
    Returns (identity problems, the rest)."""
    identity_problems, problems = [], []
    for name, parsed in _read_dropins():
        if parsed is None:
            continue
        identity = sorted(k for k in parsed.env if k in _IDENTITY_ENV_KEYS or k == "PATH")
        if identity:
            identity_problems.append(
                f"Drop-in {name} sets {', '.join(identity)}, which overrides the service file and "
                "server.json, so 'chaotic system reconfigure' cannot change it. Remove it from the "
                f"drop-in ({_dropin_dir()}) and use 'chaotic system reconfigure'.")
        resets = [*parsed.unsafe, *(["it sets UnsetEnvironment"] if any(
            key == "UnsetEnvironment" for _, key in parsed.directives) else [])]
        if resets:
            problems.append(f"Drop-in {name}: {'; '.join(resets)}, so the settings checked here may "
                            "not be the ones the server gets.")
    return identity_problems, problems


def _identity_mismatch(server_info: dict) -> dict[str, tuple[str | None, str | None]] | None:
    """{key: (server.json's, the service file's)} for each identity key
    (HOST, PORT, SECRET_KEY, the database, WorkingDirectory) they
    disagree on, or None if there is no service file to compare."""
    os_type = get_os()
    if os_type not in ("linux", "darwin"):
        return None
    try:
        have = _parse_service(get_service_file_path().read_bytes().decode(), os_type)
        generate = generate_systemd_service if os_type == "linux" else generate_launchd_plist
        want = _parse_service(generate(server_info.get("port", DEFAULT_PORT),
                                       server_info.get("secret_key") or "<none>",
                                       server_info.get("host", "127.0.0.1"),
                                       server_settings.valid_settings(server_info)), os_type)
    except Exception:  # noqa: BLE001 -- unreadable or ungenerable: nothing to compare
        return None
    if have is None or want is None:
        return None
    have_id, want_id = have.identity(), want.identity()
    have_id.setdefault("HOST", _JUSTFILE_DEFAULT_HOST)  # as in _rewrite_blockers
    if not server_info.get("secret_key"):
        want_id.pop("SECRET_KEY", None)
    return {k: (want_id.get(k), have_id.get(k)) for k in _SERVICE_IDENTITY_KEYS if have_id.get(k) != want_id.get(k)}


def _identity_drift(server_info: dict) -> list[str]:
    """Where the service file disagrees with server.json about what the
    server is: HOST and PORT (shown), SECRET_KEY, the database or the
    working directory (named only). While they disagree, 'system config
    set' and 'system upgrade' leave the file alone, and 'system
    reconfigure' writes server.json's values into it (CHT-1676). Also a
    drop-in that sets any of them."""
    mismatch = _identity_mismatch(server_info) or {}
    problems = []
    for key, flag in (("HOST", "--host"), ("PORT", "--port")):
        if key in mismatch:
            want, have = mismatch[key]
            problems.append(
                f"server.json says {key} {want} but the service file says {have}. "
                "Until they agree, 'chaotic system config set' and 'chaotic system upgrade' leave the "
                "service file as it is, and 'chaotic system reconfigure' would write server.json's "
                f"{key} into it. Make them agree with 'chaotic system reconfigure {flag} <the one you want>'.")
    others = [k for k in mismatch if k not in ("HOST", "PORT")]
    if others:
        problems.append(
            f"server.json and the service file disagree about {', '.join(others)}, so "
            "'chaotic system config set' and 'chaotic system upgrade' leave the service file as it is. "
            f"Edit {SERVER_JSON} to match the service file (or restore it from a backup).")
    return problems + _dropin_problems()[0]


def _settings_problems(server_info: dict) -> tuple[list[str], list[str]]:
    """(errors, warnings) for `system config check` and `list`: the
    entries of server.json, the service file's identity against it, and
    the combination rules judged on what the server actually gets. That
    is the service file's environment with the drop-ins over it, and,
    where it differs, what a rewrite from server.json would give
    (CHT-1676: a capability URL turned off in a drop-in was reported as
    still served)."""
    if not is_server_installed():
        return server_settings.check(server_info)
    errors, warnings = server_settings.check(server_info, combination=False)
    errors = _identity_drift(server_info) + errors
    warnings = _dropin_problems()[1] + warnings
    dropins = _setting_env({name: value for name, (value, _) in _dropin_env().items()})
    # server.json's invalid entries are reported above; do not report
    # them again as missing, unless a drop-in sets them anyway.
    invalid = frozenset(server_settings.invalid_settings(server_info)) - set(dropins)
    after_rewrite = {**server_settings.valid_settings(server_info), **dropins}
    unit_env = _service_file_env()
    if unit_env is None:
        now_errors, now_warnings = server_settings.check_combination(after_rewrite, skip=invalid)
        next_errors, next_warnings = [], []
    else:
        now = {**_setting_env(unit_env), **dropins}
        now_errors, now_warnings = server_settings.check_combination(now)
        next_errors, next_warnings = (server_settings.check_combination(after_rewrite, skip=invalid)
                                      if after_rewrite != now else ([], []))
    later = "Once server.json is written to the service file: "
    errors += now_errors + [later + e for e in next_errors if e not in now_errors and e not in errors]
    warnings += now_warnings + [later + w for w in next_warnings if w not in now_warnings]
    return list(dict.fromkeys(errors)), list(dict.fromkeys(warnings))


def _print_problems(errors: list[str], warnings: list[str]) -> None:
    for error in errors:
        console.print(f"[red]Error:[/red] {escape(error)}", soft_wrap=True)
    for warning in warnings:
        console.print(f"[yellow]Warning:[/yellow] {escape(warning)}")


def _restart_hint() -> None:
    if is_service_running():
        console.print("Restart the server to apply it: chaotic system stop && chaotic system start")
    else:
        console.print("[dim]The server is not running; it applies at the next 'chaotic system start'.[/dim]")


def _apply_settings(server_info: dict, settings: dict[str, str], owned: set[str], force: bool,
                    adopting: bool = False) -> None:
    """Save `settings` to server.json and rewrite the service file with
    them, refusing (unless forced) a combination the server would not
    start with. Exits non-zero if the service file could not be
    rewritten, since the server will not see the change."""
    candidate = {**server_info, SETTINGS_KEY: settings}
    raw = server_info.get(SETTINGS_KEY)
    dropped = sorted(name for name in (raw if isinstance(raw, dict) else {})
                     if name not in settings and name not in owned)
    errors, warnings = server_settings.check(candidate)
    if errors and not force:
        _print_problems(errors, [])
        hand_set = set(_service_file_env() or {}) | set(_dropin_env())
        for name in sorted(n for n in hand_set & set(server_settings.KNOWN) - set(settings)
                           if any(n in error for error in errors)):
            # Adopting hand-added lines: the server runs fine with this
            # one, server.json just does not have it yet.
            console.print(f"{esc(name)} is set in the service file or a drop-in by hand; adopt it first "
                          f"with 'chaotic system config adopt {esc(name)}', then run this again.")
        console.print("Nothing was changed. (--force saves it anyway.)")
        raise SystemExit(1)
    save_server_json(candidate)
    console.print("Saved to server.json.")
    for name in dropped:
        console.print(f"[yellow]Removed invalid server.json setting {escape(repr(name))}[/yellow] "
                      "(it was never written to the service file).")
    _print_problems(errors, warnings)

    update = reconcile_service_file(
        server_info.get("port", DEFAULT_PORT), server_info.get("host", "127.0.0.1"),
        server_info.get("secret_key", ""), settings=server_settings.valid_settings(candidate),
        owned=frozenset(owned))
    if update.status == "skipped":
        console.print(f"[yellow]Service file not updated: {escape(update.reason)}.[/yellow]")
        for problem in _identity_drift(candidate):
            console.print(escape(problem))
        if adopting:
            console.print(f"server.json now holds {esc(', '.join(sorted(owned)))}; the server keeps running with "
                          "the same values. Once what is in the way is fixed, 'chaotic system upgrade' or "
                          "the next 'config set' rewrites the service file. See 'chaotic system config list'.")
        else:
            console.print("The server will not see this setting until the service file carries it. "
                          "See 'chaotic system config list'.")
        raise SystemExit(1)
    if update.status == "updated":
        console.print(f"Updated service file {esc(update.path)} (previous kept at {esc(update.backup)}).")
    else:
        console.print("[dim]Service file already says this.[/dim]")
    for name in sorted(owned):
        files = _dropin_settings().get(name)
        if files:
            console.print(f"[yellow]Warning:[/yellow] {esc(name)} is also set in drop-in {esc(', '.join(files))}, "
                          "which overrides this.")
    _restart_hint()


def _require_installed() -> dict:
    """server.json of an installed server, read strictly: `set`/`unset`
    rewrite the whole file, so one that does not parse, or has lost its
    secret_key, is refused rather than replaced (PR #349 review)."""
    if not is_server_installed():
        console.print("[red]Chaotic server is not installed.[/red]")
        console.print("Run 'chaotic system install' first (it takes --config NAME=VALUE).")
        raise SystemExit(1)
    try:
        server_info = json.loads(SERVER_JSON.read_text())
        problem = None if isinstance(server_info, dict) and server_info.get("secret_key") else "it has no secret_key"
    except FileNotFoundError:
        problem = "it does not exist"
    except (OSError, UnicodeDecodeError, json.JSONDecodeError) as e:
        problem = f"it cannot be read ({type(e).__name__})"
    if problem:
        console.print(f"[red]{esc(SERVER_JSON)}: {esc(problem)}.[/red]")
        console.print("Nothing was changed. Fix it or restore it from a backup first; it holds the "
                      "server's SECRET_KEY, host and port (the service file has the same values).")
        raise SystemExit(1)
    return server_info


# --- read-only audits of the server database -------------------------------

class AuditError(Exception):
    """The audit could not run (no database, or not a Chaotic one)."""


# Exit statuses of `system audit removed-members`.
AUDIT_CLEAN = 0
AUDIT_FINDINGS = 1
AUDIT_FAILED = 2
AUDIT_PARTIAL = 4  # nothing found, but only the database was checked

# Since migration 0038 a removal the server makes (an admin's, a member
# leaving, an account deleted) is a team_activities row (action
# MEMBER_REMOVED, target_user_id the user, team_id the team), written in
# the transaction that deletes the membership (CHT-1843); a delete made by
# hand in the database is not, unless it writes the row as _remedy does. action holds
# the enum's name, as every DbEnum column does. When 0038 was applied is
# its oxyde_migrations row (SQLite's datetime('now'): UTC, whole seconds).
_ACTIVITY_REMOVALS_SQL = (
    "SELECT tm.id AS member_id, tm.team_id, tm.user_id, tm.role, tm.joined_at, "
    "ta.id AS activity_id, ta.created_at AS removed_at "
    "FROM team_members tm JOIN team_activities ta "
    "ON ta.action = 'MEMBER_REMOVED' AND ta.target_user_id = tm.user_id AND ta.team_id = tm.team_id "
    "WHERE tm.user_id IS NOT NULL "
    "ORDER BY tm.team_id, tm.user_id, ta.created_at"
)
_ACTIVITY_MIGRATION = "0038_team_activities"
# How an older record of a removal is told to be an activity row's own
# (_matched): the revocation event is written in the activity row's
# transaction, so within this many seconds of it either way.
_SAME_REMOVAL_SECONDS = 5
# The request log line is written when the request answers, after the
# commit, and the request first waits for its revocation hooks (up to
# credential_events.DISPATCH_TIMEOUT_SECONDS, 15 s): so the removal a
# 204 line records happened from this many seconds before the line to
# the line itself (to the end of its second, for a whole-second time;
# never after it). A line whose span crosses a membership's join cannot
# say which side the removal was on, so unmatched it is reported as
# order unknown, never as a leftover (CHT-1862). A request slower still
# lists its removal a second time, with that same caution when it
# crosses a join.
_LOG_LINE_LAG_SECONDS = 60

# Before that, a removal was recorded only as the revocation_events row
# RevocationService.revoke_for_member writes in the same transaction
# (target_type MEMBER, target_id the user, team_id the team), and only
# when the removal ended something: a holder session or an unredeemed
# code or ticket (`_record` skips an empty cascade). Removing a member
# (teams.remove_member) is its only caller.
_REMOVED_MEMBERS_SQL = (
    "SELECT tm.id AS member_id, tm.team_id, tm.user_id, tm.role, tm.joined_at, "
    "re.id AS event_id, re.created_at AS removed_at "
    "FROM team_members tm JOIN revocation_events re "
    "ON re.target_type = 'MEMBER' AND re.target_id = tm.user_id AND re.team_id = tm.team_id "
    "WHERE tm.user_id IS NOT NULL "
    "ORDER BY tm.team_id, tm.user_id, re.created_at"
)

# Every removal is in the server's request log, as uvicorn's access line
# for the one route that removes a member, which answers 204 on success:
#   INFO:     127.0.0.1:5000 - "DELETE /api/teams/<team>/members/<user> HTTP/1.1" 204 No Content
# bare (~/.chaotic/logs/server.log), or after journalctl's prefix
# ("<time> <host> <ident>[<pid>]: "). The whole line must have that shape,
# so a removal quoted inside some other log message does not count. With
# `journalctl -o short-iso` (or short-iso-precise) the prefix carries a
# time with its UTC offset, which is used; journalctl's default prefix
# has neither year nor offset, and the bare log no time at all.
_REMOVAL_LOG_LINE = re.compile(
    r"^(?:(?:(?P<ts>\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:[.,]\d+)?(?:Z|[+-]\d\d:?\d\d)?)"
    r"|[A-Z][a-z]{2} [ \d]\d \d\d:\d\d:\d\d(?:\.\d+)?) \S+ [^\s:]+: )?"
    r'INFO:\s+\S+ - "DELETE /api/teams/(?P<team>[^/\s?"]+)/members/(?P<user>[^/\s?"]+)'
    r'(?:\?[^\s"]*)? HTTP/[0-9.]+" 204(?: No Content)?\s*$'
)
_LOG_TIME = re.compile(
    r"^(?P<base>\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:[.,](?P<frac>\d+))?(?P<tz>Z|[+-]\d\d:?\d\d)?$"
)


class LoggedRemoval:
    """One successful removal in the request log, with its time when the
    log line carries one (as naive UTC, `at`, and the latest moment it
    can stand for, `until`: a whole-second time covers that second)."""

    __slots__ = ("team_id", "user_id", "text", "at", "until")

    def __init__(self, team_id: str, user_id: str, text: str | None = None,
                 at: datetime | None = None, until: datetime | None = None):
        self.team_id, self.user_id, self.text, self.at, self.until = team_id, user_id, text, at, until


def _parse_log_time(text: str | None) -> tuple[datetime | None, datetime | None]:
    """(at, until) for a journalctl short-iso time, as naive UTC; (None,
    None) when there is none or it has no UTC offset to place it by."""
    match = _LOG_TIME.match(text or "")
    if not match or not match.group("tz"):
        return None, None
    tz = match.group("tz")
    tz = "+00:00" if tz == "Z" else (tz if ":" in tz else f"{tz[:3]}:{tz[3:]}")
    frac = match.group("frac")
    try:
        at = datetime.fromisoformat(f"{match.group('base')}.{(frac or '0')[:6].ljust(6, '0')}{tz}")
    except ValueError:
        return None, None
    at = at.astimezone(timezone.utc).replace(tzinfo=None)
    until = at + timedelta(seconds=1) if frac is None else at
    return at, until


def removals_in_log(lines) -> list[LoggedRemoval]:
    """Each successful member removal in server log lines (journalctl
    output or ~/.chaotic/logs/server.log), with its time when the line
    has one (see _REMOVAL_LOG_LINE)."""
    found = []
    for line in lines:
        match = _REMOVAL_LOG_LINE.search(line.rstrip("\r\n"))
        if match:
            at, until = _parse_log_time(match.group("ts"))
            found.append(LoggedRemoval(
                match.group("team"), match.group("user"), match.group("ts") if at else None, at, until,
            ))
    return found


def _parse_stored_datetime(value) -> datetime | None:
    """A stored datetime as naive UTC, or None if it does not parse.
    Stored text is naive UTC ('2026-02-19 18:17:39.823056', migration
    0006); older writers left offset- or 'Z'-suffixed variants."""
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        parsed = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    if parsed.tzinfo is not None:
        parsed = parsed.astimezone(timezone.utc).replace(tzinfo=None)
    return parsed


def _ordering(joined: datetime | None, at: datetime | None, until: datetime | None) -> str | None:
    """How a removal at [at, until] stands to a membership joined at
    `joined`: None when it was before (they were let back in afterwards,
    not a leftover), "removed_after_joined", or "unknown"."""
    if joined is None or at is None:
        return "unknown"
    if until <= joined:
        return None
    return "removed_after_joined" if at > joined else "unknown"


def _side(joined: datetime | None, at: datetime, until: datetime) -> int:
    """Which side of a membership's join time a removal that happened
    somewhere in [at, until] is on: -1 before (or at) it, 1 after it, 0
    when the span crosses it. With no join time everything is on one
    side. A revocation event is one instant, so it is never 0; only a
    request log line's span (see _log_span) can be."""
    if joined is None:
        return 1
    if until <= joined:
        return -1
    return 1 if at > joined else 0


def _log_span(removal: "LoggedRemoval") -> tuple[datetime | None, datetime | None]:
    """When the removal a timed 204 log line records may have happened:
    up to _LOG_LINE_LAG_SECONDS before the line, and no later than it."""
    if removal.at is None:
        return None, None
    return removal.at - timedelta(seconds=_LOG_LINE_LAG_SECONDS), removal.until


def _matched(records, logged, joined: datetime | None) -> set[int]:
    """Which of `records` are removals the activity log already has
    (CHT-1862). A record is (lo, hi, span_at, span_until): it can be the
    removal of an activity row written at a time in [lo, hi], and the
    removal it records happened in [span_at, span_until] (`_side`). Each
    activity time in `logged` accounts for one record at most, and only
    one on its side of the membership's join time `joined`, so a removal,
    a rejoin and a second removal close together stay two removals. A
    record whose span crosses the join (a log line, see _log_span) may
    be either side's. A record with no time is never matched. Returns
    the indexes of the matched records.

    Records are taken by the end of their window, each with the earliest
    free activity time inside it: the greedy that matches as many as
    can be, whatever the windows' lengths."""
    free = sorted(logged)
    matched = set()
    timed = sorted(
        (r[1], r[0], i) for i, r in enumerate(records) if r[0] is not None and r[1] is not None
    )
    for hi, lo, i in timed:
        side = _side(joined, records[i][2], records[i][3])
        for k, logged_at in enumerate(free):
            if logged_at > hi:
                break
            if logged_at >= lo and (side == 0 or _side(joined, logged_at, logged_at) == side):
                matched.add(i)
                del free[k]
                break
    return matched


def _remedy(finding: dict, db_path: Path, logged: bool = False, other_owner: bool = False,
            successor: dict | None = None) -> list[str]:
    """What ends a leftover membership, as steps for the operator.

    A member's, or an owner's while the team has another owner (a person
    with an active account, not itself a leftover; `other_owner`), the
    API ends: since CHT-1848 an owner removes another owner. The team's
    only owner it never removes, and a team left with no owner cannot get
    one back through the API, so the hand-run recipe makes `successor`
    (a member row: the longest-standing admin who is a person with an
    active account, else such a member) the owner in the same
    transaction, and deletes the leftover only if that promotion took.
    With no successor there is no recipe: ending it would leave the team
    with no owner (PR #455 review 4). With `logged` (the database has
    team_activities), the recipe also writes the rows the server would:
    ROLE_CHANGED for the successor and MEMBER_REMOVED for the leftover,
    each only if its statement changed a row (PR #451 review 5)."""
    team, user = finding["team_id"], finding["user_id"]
    if finding["role"] != "OWNER":
        return [
            f"as an admin of team {team}: chaotic team use {team}",
            f"chaotic team remove-member {user}",
        ]
    if other_owner:
        return [
            f"as another owner of team {team}: chaotic team use {team}",
            f"chaotic team remove-member {user}",
        ]
    ask = (
        f"if they can be asked, they hand the team on first, signed in: chaotic team use {team}, "
        "then chaotic team transfer-ownership NEW_OWNER; the new owner then runs: "
        f"chaotic team remove-member {user}"
    )
    head = f"user {user} is the team's only owner, and the API never removes a team's last owner."
    if successor is None:
        return [
            head,
            ask,
            "otherwise leave it: the team has no other member who could own it (a person with an "
            "active account), and ending this membership would leave it with no owner, which "
            "nothing but the database can repair. Deleting the team (as its owner) also ends it.",
        ]

    def lit(value) -> str:
        return "'" + str(value).replace("'", "''") + "'"

    def logged_row(action: str, target: str, role: str, old_role: str | None) -> str:
        # The row the server writes (OxydeTeamActivity), with no actor:
        # the operator did it by hand. Stored forms: enum names, naive UTC
        # text. Only when the statement before it changed a row.
        return (
            "INSERT INTO team_activities (id, team_id, action, actor_id, target_user_id, role, old_role, created_at) "
            f"SELECT {lit(uuid.uuid4())}, {lit(team)}, {lit(action)}, NULL, {lit(target)}, {lit(role)}, "
            f"{lit(old_role) if old_role else 'NULL'}, strftime('%Y-%m-%d %H:%M:%f', 'now') WHERE changes() = 1; "
        )

    promote = (
        f"UPDATE team_members SET role = 'OWNER' WHERE id = {lit(successor['member_id'])} "
        f"AND role = {lit(successor['role'])}; "
    )
    delete = (
        f"DELETE FROM team_members WHERE id = {lit(finding['member_id'])} AND EXISTS ("
        f"SELECT 1 FROM team_members WHERE id = {lit(successor['member_id'])} AND role = 'OWNER'); "
    )
    sql = "BEGIN; " + promote
    if logged:
        sql += logged_row("ROLE_CHANGED", successor["user_id"], "OWNER", successor["role"])
    sql += delete
    if logged:
        sql += logged_row("MEMBER_REMOVED", user, "OWNER", None)
    sql += "COMMIT;"
    return [
        head,
        ask,
        f"otherwise, by hand, making user {successor['user_id']} (now {successor['role'].lower()}) "
        "the owner in the same transaction (the delete happens only if that took):",
        "chaotic system backup",
        f"sqlite3 {shlex.quote(str(db_path))} {shlex.quote(sql)}",
        f"then, as an owner of team {team}, revoke the keys user {user} holds for its agents "
        "(chaotic agent keys list AGENT / chaotic agent keys revoke AGENT KEY), and cancel the pending "
        "invitations they sent that you don't want",
    ]


def audit_removed_members(db_path: Path, logged_removals=None) -> dict:
    """Membership rows that may have outlived a removal of their user from
    their team (CHT-1820). Reads only.

    Before CHT-1791 a user could hold two team_members rows for one team;
    removing them deleted one and the other kept them a member, and
    migration 0033's dedupe cannot see that leftover, because it is the
    only row left.

    Three sources of removals:

    * the team activity log (team_activities, migration 0038), which has
      the removals the server made since 0038 was applied
      (`activity_since`). The primary source (CHT-1843). Not in it: a
      removal by an older server still running after a hand-run
      `oxyde migrate` (until its restart), or one made by hand in the
      database.
    * the database's MEMBER revocation events. Only removals that ended a
      session, code or ticket are recorded, and only since migration
      0024 (`recorded_since` is the oldest).
    * `logged_removals` (a list from `removals_in_log`), the server's
      request log.

    A revocation event or a timed log line written close to an activity
    row for the same team and user, on the same side of the membership's
    join time, is that row's removal and is not listed again; each row
    accounts for one of each at most (`_matched`). Every other one is
    listed, whenever it happened, so the window above is still covered
    by the older sources.

    `coverage` is "complete" when every membership row was created after
    the activity log began, so every removal that could concern it was
    made by a server that logs removals (bar the hand-run-migrate window
    above, which a leftover cannot fall in: leftovers need two rows for
    one team and user, which 0033's unique index has refused since). Otherwise removals before it are known only in part:
    "partial", or "database+log" with `logged_removals`. On a database
    older than 0038 that is always the case, and the leftovers this
    looks for all date from before 0033 (its unique index keeps a user to
    one row per team since), so an older database needs the log.

    A removal with a time is compared with the row's joined_at, and a row
    created after it (the user was let back in) is not reported. A timed
    log line stands for a removal up to _LOG_LINE_LAG_SECONDS before it,
    so one whose span crosses the join is reported "unknown". A
    removal with no time, or a timestamp that does not parse, is reported
    with ordering "unknown": a leftover, or a later rejoin; check by hand.

    The file is opened read-only (mode=ro), as `system backup` does, so
    no data is written and this is safe while the server runs.
    """
    if not db_path.is_file():
        raise AuditError(f"no database file at {db_path}")
    try:
        conn = sqlite3.connect(f"{db_path.resolve().as_uri()}?mode=ro", uri=True, timeout=10)
    except sqlite3.Error as e:
        raise AuditError(f"cannot open {db_path} read-only: {e}") from e
    try:
        conn.row_factory = sqlite3.Row
        tables = {row[0] for row in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
        if "team_members" not in tables:
            raise AuditError(f"{db_path} has no team_members table; it is not a Chaotic database")
        has_events = "revocation_events" in tables  # migration 0024
        has_activity = "team_activities" in tables  # migration 0038
        event_times = [row[0] for row in conn.execute(
            "SELECT created_at FROM revocation_events WHERE target_type = 'MEMBER'"
        )] if has_events else []
        rows = conn.execute(_REMOVED_MEMBERS_SQL).fetchall() if has_events else []
        activity_rows = conn.execute(_ACTIVITY_REMOVALS_SQL).fetchall() if has_activity else []
        activity_since = None
        if has_activity and "oxyde_migrations" in tables:
            found = conn.execute(
                "SELECT applied_at FROM oxyde_migrations WHERE name = ?", (_ACTIVITY_MIGRATION,)
            ).fetchone()
            activity_since = found[0] if found else None
        members = conn.execute(
            "SELECT id AS member_id, team_id, user_id, role, joined_at FROM team_members "
            "WHERE user_id IS NOT NULL ORDER BY team_id, user_id"
        ).fetchall()
        # Owners who can act as one, for the owner remedy (CHT-1848): the
        # server counts a person with an active account, never an agent.
        owner_rows = conn.execute(
            "SELECT tm.id, tm.team_id FROM team_members tm JOIN users u ON u.id = tm.user_id "
            "WHERE tm.role = 'OWNER' AND u.is_agent = 0 AND u.is_active = 1"
            if "users" in tables else
            "SELECT id, team_id FROM team_members WHERE role = 'OWNER'"
        ).fetchall()
        # Who could succeed a team's only owner, best first: admins, then
        # members, longest-standing first, people with active accounts.
        successor_rows = conn.execute(
            "SELECT tm.id AS member_id, tm.team_id, tm.user_id, tm.role FROM team_members tm "
            + ("JOIN users u ON u.id = tm.user_id AND u.is_agent = 0 AND u.is_active = 1 "
               if "users" in tables else "")
            + "WHERE tm.role IN ('ADMIN', 'MEMBER') AND tm.user_id IS NOT NULL "
            "ORDER BY tm.team_id, tm.role = 'ADMIN' DESC, tm.joined_at, tm.id"
        ).fetchall()
    except sqlite3.Error as e:
        raise AuditError(f"cannot read {db_path}: {e}") from e
    finally:
        conn.close()

    # A database with team_activities but no record of when it began (built
    # by hand, or by a test harness) is treated as having history before it.
    since = _parse_stored_datetime(activity_since)

    activity_at: dict[tuple[str, str], list[datetime]] = {}
    for row in activity_rows:
        if (at := _parse_stored_datetime(row["removed_at"])) is not None:
            activity_at.setdefault((row["team_id"], row["user_id"]), []).append(at)

    # The oldest recorded removal, by time (stored text of mixed legacy
    # forms does not sort as time does).
    parsed_times = [(t, text) for text in event_times if (t := _parse_stored_datetime(text)) is not None]
    recorded_since = min(parsed_times)[1] if parsed_times else (min(event_times) if event_times else None)

    findings: dict[str, dict] = {}

    def finding_for(row) -> dict:
        return findings.setdefault(row["member_id"], {
            "member_id": row["member_id"],
            "team_id": row["team_id"],
            "user_id": row["user_id"],
            "role": row["role"],
            "joined_at": row["joined_at"],
            "removals": [],
        })

    for row in activity_rows:
        removed = _parse_stored_datetime(row["removed_at"])
        ordering = _ordering(_parse_stored_datetime(row["joined_at"]), removed, removed)
        if ordering is not None:
            finding_for(row)["removals"].append({
                "source": "team_activity",
                "activity_id": row["activity_id"],
                "revocation_event_id": None,
                "removed_at": row["removed_at"],
                "ordering": ordering,
            })
    events_by_member: dict[str, list] = {}
    for row in rows:
        events_by_member.setdefault(row["member_id"], []).append(row)
    for member_rows in events_by_member.values():
        joined = _parse_stored_datetime(member_rows[0]["joined_at"])
        times = [_parse_stored_datetime(row["removed_at"]) for row in member_rows]
        window = timedelta(seconds=_SAME_REMOVAL_SECONDS)
        in_log = _matched(
            [(t and t - window, t and t + window, t, t) for t in times],
            activity_at.get((member_rows[0]["team_id"], member_rows[0]["user_id"]), ()),
            joined,
        )
        for i, row in enumerate(member_rows):
            if i in in_log:
                continue  # the activity log has it
            ordering = _ordering(joined, times[i], times[i])
            if ordering is not None:
                finding_for(row)["removals"].append({
                    "source": "revocation_event",
                    "activity_id": None,
                    "revocation_event_id": row["event_id"],
                    "removed_at": row["removed_at"],
                    "ordering": ordering,
                })
    by_pair: dict[tuple[str, str], list[LoggedRemoval]] = {}
    for removal in logged_removals or ():
        by_pair.setdefault((removal.team_id, removal.user_id), []).append(removal)
    for row in members:
        joined = _parse_stored_datetime(row["joined_at"])
        pair = (row["team_id"], row["user_id"])
        removals = by_pair.get(pair, [])
        spans = [_log_span(r) for r in removals]
        in_log = _matched([(*span, *span) for span in spans], activity_at.get(pair, ()), joined)
        for i, removal in enumerate(removals):
            if i in in_log:
                continue  # the activity log has it
            # By the span, not the line's own time: a line after the
            # join may record a removal from before it (CHT-1862).
            ordering = _ordering(joined, *spans[i])
            if ordering is not None:
                finding_for(row)["removals"].append({
                    "source": "request_log",
                    "activity_id": None,
                    "revocation_event_id": None,
                    "removed_at": removal.text,
                    "ordering": ordering,
                })
    result = sorted(findings.values(), key=lambda f: (f["team_id"], f["user_id"], f["member_id"]))
    # A leftover owner is no owner to count on: the remedy may end it too.
    leftover_ids = {f["member_id"] for f in result}
    owner_teams = {row[1] for row in owner_rows if row[0] not in leftover_ids}
    successors: dict[str, dict] = {}
    for row in successor_rows:
        if row["member_id"] not in leftover_ids:
            successors.setdefault(row["team_id"], dict(row))
    for finding in result:
        finding["remedy"] = _remedy(
            finding, db_path, logged=has_activity, other_owner=finding["team_id"] in owner_teams,
            successor=successors.get(finding["team_id"]),
        )

    # Every membership created after the activity log began can only have
    # been removed since, and every such removal is in it.
    covered = since is not None and all(
        (joined := _parse_stored_datetime(row["joined_at"])) is not None and joined >= since
        for row in members
    )
    if covered:
        coverage = "complete"
    else:
        coverage = "database+log" if logged_removals is not None else "partial"
    return {
        "database": str(db_path),
        "coverage": coverage,
        "activity_since": activity_since,
        "recorded_since": recorded_since,
        "log_removals": len(logged_removals) if logged_removals is not None else None,
        "findings": result,
    }


@system.group("audit")
def system_audit():
    """Read-only checks of the server database.

    An audit opens the database read-only and writes no data, so it is
    safe while the server runs.
    """


def _audit_fail(as_json: bool, message: str):
    if as_json:
        output_json({"error": message, "error_code": "command_error"})
    else:
        console.print(f"[red]The audit could not run: {esc(message)}[/red]")
    raise SystemExit(AUDIT_FAILED)


@system_audit.command("removed-members")
@click.option("--db", "db_path", type=click.Path(dir_okay=False, path_type=Path), default=None,
              help="Database file to audit (default: the installed server's).")
@click.option("--log", "log_file", type=click.File("r", errors="replace"), default=None,
              help="Server log to take removals from as well ('-' for stdin).")
@click.option("--json", "as_json", is_flag=True, help="Output the report as JSON.")
def system_audit_removed_members(db_path, log_file, as_json):
    """List memberships that may have outlived a removal (CHT-1820).

    Before CHT-1791 a user could hold two memberships of one team.
    Removing them deleted one, and the other kept them a member; the
    upgrade's duplicate cleanup (migration 0033) cannot see it. This lists
    each team_members row whose user was removed from that team after the
    row was created, by id, with the steps that end it.

    The team activity log (server version with migration 0038 and
    later) records the removals the server makes; it is the main source
    (not in it: deletes made by hand in the database, and removals by an
    older server still running after a hand-run migrate, until its
    restart; their revocation events and log lines still count). Before it, the
    database recorded a removal only when it ended a connection, code or
    ticket, so for memberships older than the activity log the check is
    partial without --log. The leftovers this looks for all date from
    before migration 0033, so on a database that old pass the server
    log, with times, like this:

      journalctl --user -u chaotic -o short-iso --no-pager | chaotic system audit removed-members --log -

    (on macOS: --log ~/.chaotic/logs/server.log, which has no times). A
    removal with no time is reported for a check by hand: a leftover, or
    a member let back in afterwards. A log reaches back only as far as it
    has been kept.

    The database is opened read-only and no data is written (SQLite may
    leave empty -wal/-shm files beside a stopped server's database, as
    'system backup' does).

    Exit status: 0 nothing found, with every membership covered by the
    activity log or the log passed, 1 memberships reported, 2 the audit
    could not run, 4 nothing found but memberships older than the
    activity log were checked against the database alone (not a clean
    result).
    """
    if db_path is None:
        if not is_server_installed():
            _audit_fail(as_json, "the Chaotic server is not installed; pass --db PATH to audit a database file")
        db_path = DATABASE_PATH
    logged = removals_in_log(log_file) if log_file is not None else None
    try:
        report = audit_removed_members(db_path, logged)
    except AuditError as e:
        _audit_fail(as_json, str(e))

    findings = report["findings"]
    partial = report["coverage"] == "partial"
    status = AUDIT_FINDINGS if findings else (AUDIT_PARTIAL if partial else AUDIT_CLEAN)
    if as_json:
        output_json(report)
        raise SystemExit(status)

    activity_since = report["activity_since"]
    if activity_since is not None:
        console.print(f"The team activity log records the member removals the server made since "
                      f"{esc(activity_since)} (not ones made by hand in the database, nor by an older "
                      "server still running after a hand-run migrate).")
    since = report["recorded_since"]
    if since is None:
        console.print("The revocation events record no member removal.")
    else:
        console.print(f"Revocation events record member removals that ended a connection since {esc(since)}.")
    if report["coverage"] == "complete":
        console.print("Every membership is newer than the activity log, which records every removal "
                      "the server made since; any other record of a removal is listed below to check.")
    elif partial:
        console.print("[yellow]Before the team activity log, the database covers only removals that ended "
                      "a connection, code or ticket, so this check is partial for older memberships. "
                      "Rerun with the server log: --log (see --help).[/yellow]")
    else:
        console.print(f"The log holds {esc(report['log_removals'])} member removal(s).")
    if not findings:
        if partial:
            console.print("[yellow]No leftover found among the removals the database records. "
                          "That is not a clean result.[/yellow]")
        else:
            console.print("[green]No membership outlived a removal in the database or the log.[/green]")
        raise SystemExit(status)
    console.print(f"[yellow]{esc(len(findings))} membership(s) may have outlived a removal:[/yellow]")
    for finding in findings:
        console.print(
            f"  member {esc(finding['member_id'])}  team {esc(finding['team_id'])}  "
            f"user {esc(finding['user_id'])}  role {esc(finding['role'])}  joined {esc(finding['joined_at'])}"
        )
        for removal in finding["removals"]:
            source = {
                "request_log": "per the log",
                "team_activity": f"team activity {removal['activity_id']}",
            }.get(removal["source"], f"revocation event {removal['revocation_event_id']}")
            when = removal["removed_at"] or "at an unknown time"
            note = ("" if removal["ordering"] == "removed_after_joined"
                    else " (order unknown: a leftover, or let back in later; check by hand)")
            console.print(f"    removed {esc(when)}, {esc(source)}{esc(note)}")
        console.print("    to end it:")
        for step in finding["remedy"]:
            console.print(f"      {esc(step)}")
    console.print("No data was written. Check each one before ending it.")
    raise SystemExit(status)


# --- accounts sharing an address (CHT-1827) --------------------------------

_ASCII_FOLD = str.maketrans("ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz")


def _fold_email(email: str) -> str:
    """The server's app.utils.email_address.fold_email: stripped,
    ASCII-lowercased (backend/tests/test_email_change.py pins the two together)."""
    return (email or "").strip().translate(_ASCII_FOLD)


def audit_shared_addresses(db_path: Path) -> dict:
    """Accounts with no users.email_folded (CHT-1827). Reads only.

    Migration 0034 (CHT-1804) gives each folded address to the oldest
    account at it; the others keep NULL. They keep working, but share
    the older account's email-verification limits. Each finding has the
    account's id and created_at, its address (only for --show-emails),
    and why it is NULL:

    * ``shared``: ``holder_id`` holds the address (a case variant).
    * ``free``: no account holds the address any more; the server gives
      it to the oldest such account at its next start.
    * ``unreadable``: the address is not text, or has a NUL character.
    """
    if not db_path.is_file():
        raise AuditError(f"no database file at {db_path}")
    try:
        conn = sqlite3.connect(f"{db_path.resolve().as_uri()}?mode=ro", uri=True, timeout=10)
    except sqlite3.Error as e:
        raise AuditError(f"cannot open {db_path} read-only: {e}") from e
    try:
        conn.row_factory = sqlite3.Row
        columns = {row[1] for row in conn.execute("PRAGMA table_info(users)")}
        if not columns:
            raise AuditError(f"{db_path} has no users table; it is not a Chaotic database")
        if "email_folded" not in columns:
            raise AuditError(f"{db_path} has no users.email_folded: migration 0034 has not run "
                             "(chaotic system upgrade runs it)")
        rows = conn.execute(
            "SELECT id, email, created_at FROM users WHERE email_folded IS NULL ORDER BY created_at, id"
        ).fetchall()
        holders = {}
        for row in rows:
            email = row["email"]
            if isinstance(email, str) and "\x00" not in email:
                folded = _fold_email(email)
                if folded not in holders:
                    held = conn.execute("SELECT id FROM users WHERE email_folded = ?", (folded,)).fetchone()
                    holders[folded] = held[0] if held else None
    except sqlite3.Error as e:
        raise AuditError(f"cannot read {db_path}: {e}") from e
    finally:
        conn.close()

    findings = []
    for row in rows:
        email = row["email"]
        readable = isinstance(email, str) and "\x00" not in email
        holder = holders.get(_fold_email(email)) if readable else None
        findings.append({
            "user_id": row["id"],
            "created_at": row["created_at"],
            "email": email if isinstance(email, str) else None,
            "status": "unreadable" if not readable else ("shared" if holder else "free"),
            "holder_id": holder,
        })
    return {"database": str(db_path), "findings": findings}


@system_audit.command("shared-addresses")
@click.option("--db", "db_path", type=click.Path(dir_okay=False, path_type=Path), default=None,
              help="Database file to audit (default: the installed server's).")
@click.option("--show-emails", is_flag=True, help="Print each account's address too.")
@click.option("--json", "as_json", is_flag=True, help="Output the report as JSON.")
def system_audit_shared_addresses(db_path, show_emails, as_json):
    """List accounts that share an email address with an older one (CHT-1827).

    Before CHT-1790 two accounts could hold addresses that differ only in
    case. The upgrade (migration 0034) gave each address to the oldest
    account at it; the others keep working and keep their address, but
    share the older account's email-verification limits, and the server
    warns about them at every start. This lists them by id, with the id
    of the account that holds the address. Addresses are printed only
    with --show-emails.

    To resolve one, ask its owner to change their address while signed in
    as that account: `chaotic auth change-email NEW_ADDRESS`. When the
    older account is deleted or changes its address, the next oldest
    takes the address on its own.

    The database is opened read-only and no data is written.

    Exit status: 0 none found, 1 accounts reported, 2 the audit could not run.
    """
    if db_path is None:
        if not is_server_installed():
            _audit_fail(as_json, "the Chaotic server is not installed; pass --db PATH to audit a database file")
        db_path = DATABASE_PATH
    try:
        report = audit_shared_addresses(db_path)
    except AuditError as e:
        _audit_fail(as_json, str(e))
    findings = report["findings"]
    if not show_emails:
        for finding in findings:
            del finding["email"]
    status = AUDIT_FINDINGS if findings else AUDIT_CLEAN
    if as_json:
        output_json(report)
        raise SystemExit(status)
    if not findings:
        console.print("[green]Every account holds its own email address.[/green]")
        raise SystemExit(status)
    console.print(f"[yellow]{esc(len(findings))} account(s) do not hold their email address:[/yellow]")
    for finding in findings:
        if finding["status"] == "shared":
            note = f"shares it with older user {finding['holder_id']}"
        elif finding["status"] == "free":
            note = "address now free (at its next start the server gives it to the oldest account listed at it)"
        else:
            note = "address unreadable (not text, or has a NUL character)"
        if show_emails and finding.get("email") is not None:
            note += f"  <{finding['email']}>"
        console.print(
            f"  user {esc(finding['user_id'])}  created {esc(finding['created_at'])}  {esc(note)}",
            highlight=False,
        )
    console.print(
        "To resolve one, ask its owner to change their address, signed in as that account: "
        "chaotic auth change-email NEW_ADDRESS"
    )
    console.print("No data was written.")
    raise SystemExit(status)


@system.group("config")
def system_config():
    """Show and change server settings such as OAUTH_ENABLED and APP_BASE_URL.

    Settings are kept in ~/.chaotic/server.json and written into the
    service file (systemd unit / launchd plist) as environment variables,
    so they survive 'system reconfigure' and 'system upgrade'. Values of
    secret settings are never printed.
    """


@system_config.command("list")
def system_config_list():
    """List settings: what server.json sets, and the defaults of the rest."""
    server_info = load_server_json()
    settings = stored_settings(server_info)
    width = max(len(name) for name in [*server_settings.KNOWN, *settings])
    console.print("[bold]Server settings[/bold] (~/.chaotic/server.json)")
    for name in sorted(set(server_settings.KNOWN) | set(settings)):
        if name in settings:
            shown = server_settings.display_value(name, settings[name])
            console.print(f"  {esc(name):<{width}}  {escape(shown)}", highlight=False)
        else:
            default = server_settings.KNOWN[name].default
            console.print(f"  {esc(name):<{width}}  [dim]not set (server default: {escape(default or '<empty>')})[/dim]",
                          highlight=False)
    notes = _settings_notes(settings) if is_server_installed() else []
    if notes:
        console.print()
        for note in notes:
            console.print(f"[yellow]Note:[/yellow] {escape(note)}")
    errors, warnings = _settings_problems(server_info)
    if errors or warnings:
        console.print()
        _print_problems(errors, warnings)


@system_config.command("get")
@click.argument("name")
def system_config_get(name):
    """Print one setting's value (exit 1 if it is not set).

    A secret setting's value is never printed, only whether it is set.
    """
    name = name.upper()
    settings = stored_settings(load_server_json())
    if name not in settings:
        known = server_settings.KNOWN.get(name)
        default = f"; the server default is {known.default or '<empty>'}" if known else ""
        click.echo(f"{name} is not set in server.json{default}", err=True)
        raise SystemExit(1)
    if server_settings.is_secret(name):
        click.echo(f"{name} is set (secret; not shown)", err=True)
        return
    click.echo(settings[name])


@system_config.command("set")
@click.argument("name")
@click.argument("value")
@click.option("--force", is_flag=True,
              help="Set a name this CLI does not know, or save despite errors the server would not start with")
@_releases_upgrade_lock
def system_config_set(name, value, force):
    """Set a server setting and write it into the service file.

    \b
    Examples:
      chaotic system config set APP_BASE_URL https://chaotic.example.com
      chaotic system config set OAUTH_ENABLED true
      chaotic system config set MCP_CAPABILITY_URL_ENABLED false
      chaotic system config set SMTP_PASSWORD - < password-file

    A VALUE of - reads it from standard input (one trailing newline is
    dropped), which keeps a secret out of shell history and the process
    list. Takes effect when the server restarts.
    """
    name = name.upper()
    server_info = _require_installed()
    if value == "-":
        value = sys.stdin.read()
        value = value[:-1] if value.endswith("\n") else value
        value = value[:-1] if value.endswith("\r") else value
    problem = server_settings.name_problem(name, force)
    if problem:
        console.print(f"[red]{escape(problem)}[/red]")
        raise SystemExit(1)
    value, problem = server_settings.normalize(name, value)
    if problem:
        console.print(f"[red]{escape(problem)}[/red]")
        raise SystemExit(1)
    # CHT-1977: server.json and the service file are what an upgrade's
    # step 5 regenerates; read and write them only between upgrades.
    _refuse_if_upgrade_locked("config set")
    server_info = _require_installed()
    settings = stored_settings(server_info)
    settings[name] = value
    console.print(f"{esc(name)} = {escape(server_settings.display_value(name, value))}", highlight=False)
    _apply_settings(server_info, settings, {name}, force)


@system_config.command("unset")
@click.argument("name")
@click.option("--force", is_flag=True, help="Remove it even though the server would not start without it")
@_releases_upgrade_lock
def system_config_unset(name, force):
    """Remove a setting, so the server uses its default again."""
    name = name.upper()
    _require_installed()
    _refuse_if_upgrade_locked("config unset")  # CHT-1977, as in config set
    server_info = _require_installed()
    settings = stored_settings(server_info)
    raw = server_info.get(SETTINGS_KEY)
    if name not in settings and not (isinstance(raw, dict) and name in raw):
        console.print(f"[yellow]{escape(name)} is not set in server.json.[/yellow]")
        return
    settings.pop(name, None)
    _apply_settings(server_info, settings, {name}, force)


@system_config.command("adopt")
@click.argument("names", nargs=-1)
@click.option("--force", is_flag=True,
              help="Adopt a name this CLI does not know, or save despite errors the server would not start with")
@_releases_upgrade_lock
def system_config_adopt(names, force):
    """Move settings set by hand in the service file or a drop-in into server.json.

    \b
    Examples:
      chaotic system config adopt
      chaotic system config adopt CORS_ORIGINS APP_BASE_URL

    With no NAME, adopts every known setting that the service file or a
    drop-in sets and server.json does not. Name a setting to adopt it
    even where server.json holds another value, or (with --force) one
    this CLI does not know. The value adopted is the one the server runs
    with: a drop-in's wins over the service file's. The service file is
    then rewritten from server.json, so 'system upgrade' can manage it
    again. Drop-ins are never edited; delete the adopted lines from them
    afterwards.
    """
    _require_installed()
    _refuse_if_upgrade_locked("config adopt")  # CHT-1977, as in config set
    server_info = _require_installed()
    settings = stored_settings(server_info)
    unit_env = _setting_env(_service_file_env() or {})
    found = {name: (value, "the service file") for name, value in unit_env.items()}
    found.update({name: (value, f"drop-in {conf}") for name, (value, conf) in _dropin_env().items()
                  if name not in _IDENTITY_ENV_KEYS and name != "PATH"})
    if names:
        wanted = []
        for name in (n.upper() for n in names):
            reserved = server_settings.name_problem(name, force=True)
            if reserved:  # HOST, PATH, ...: say why, not "not set"
                console.print(f"[red]{escape(reserved)}[/red]")
                raise SystemExit(1)
            if name not in found:
                console.print(f"[red]{escape(name)} is not set in the service file or a drop-in.[/red]")
                raise SystemExit(1)
            problem = server_settings.name_problem(name, force)
            if problem:
                console.print(f"[red]{escape(problem)}[/red]")
                raise SystemExit(1)
            wanted.append(name)
    else:
        known = [n for n in sorted(found) if n in server_settings.KNOWN]
        wanted = [n for n in known if n not in settings]
        for name in (n for n in known if n in settings and settings[n] != found[n][0]):
            console.print(f"[dim]{esc(name)}: server.json holds another value than {esc(found[name][1])}; "
                          f"'chaotic system config adopt {esc(name)}' takes {esc(found[name][1])}'s.[/dim]")
        for name in (n for n in sorted(found) if n not in server_settings.KNOWN and n not in settings):
            console.print(f"[dim]{esc(name)}: not a setting this CLI knows; "
                          f"'chaotic system config adopt {esc(name)} --force' adopts it.[/dim]")
    adopted = {}
    for name in wanted:
        value, problem = server_settings.normalize(name, found[name][0])
        if problem and names:
            console.print(f"[red]{escape(problem)}[/red] (in {esc(found[name][1])})")
            console.print("Nothing was changed. Correct it there, or set it with 'chaotic system config set'.")
            raise SystemExit(1)
        if problem:
            console.print(f"[yellow]Not adopting {esc(name)}:[/yellow] {escape(problem)} (in {esc(found[name][1])}). "
                          "Correct it there, or set it with 'chaotic system config set'.")
            continue
        adopted[name] = value
    if wanted and not adopted:
        console.print("Nothing was changed.")
        raise SystemExit(1)
    if not adopted:
        console.print("Nothing to adopt: server.json already holds every setting the service file "
                      "and its drop-ins set.")
        return
    for name, value in adopted.items():
        console.print(f"{esc(name)} = {escape(server_settings.display_value(name, value))} "
                      f"(from {esc(found[name][1])})", highlight=False)
    _apply_settings(server_info, {**settings, **adopted}, set(adopted), force, adopting=True)
    for name in (n for n in adopted if found[n][1].startswith("drop-in")):
        console.print(f"server.json now holds {esc(name)}: delete it from {esc(found[name][1])} "
                      f"in {esc(_dropin_dir())}, then run 'systemctl --user daemon-reload'.")


@system_config.command("check")
def system_config_check():
    """Check the settings for mistakes (exit 1 on an error).

    An error is something the server would not start with, such as
    OAUTH_ENABLED=true without an https APP_BASE_URL, or a service file
    whose HOST or PORT is not the one server.json says. Settings are
    judged as the server gets them: the service file with its drop-ins.
    """
    server_info = load_server_json()
    errors, warnings = _settings_problems(server_info)
    notes = _settings_notes(stored_settings(server_info)) if is_server_installed() else []
    _print_problems(errors, warnings)
    for note in notes:
        console.print(f"[yellow]Note:[/yellow] {escape(note)}")
    if errors:
        raise SystemExit(1)
    if not (warnings or notes):
        console.print("[green]Settings look right.[/green]")
