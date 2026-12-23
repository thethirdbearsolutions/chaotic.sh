"""CLI configuration management.

Config is layered:
1. Local .chaotic file (found by walking up from cwd, like git)
2. Global ~/.chaotic/config.json (shared auth, defaults)
3. Profile-specific ~/.chaotic/{profile}.json (for multi-agent setups)

Local config overrides global for team/project settings.
Auth (token, api_key) is stored globally but can be overridden locally.

Profile support:
- Set CHAOTIC_PROFILE env var or use --profile flag
- Profile config is loaded instead of config.json
- Useful for multiple agents (claude, codex, etc.) on same workstation
"""
import hashlib
import json
import os
import sys
import subprocess
import threading
import time
from pathlib import Path

import click


# Module-level profile setting (set by CLI --profile flag)
_current_profile: str | None = None

# Set when a --help run skipped the profile-ambiguity check (CHT-2185).
_ambiguity_deferred: bool = False


def set_profile(profile: str | None):
    """Set the current profile (called by CLI --profile flag)."""
    global _current_profile
    _current_profile = profile


def get_profile() -> str | None:
    """Get current profile from module state or environment."""
    return _current_profile or os.environ.get("CHAOTIC_PROFILE")


def get_chaotic_home() -> Path:
    """Get the Chaotic home directory.

    Respects CHAOTIC_HOME env var for testing/alternate installs. Its `~`
    is expanded and a relative value made absolute once, here (CHT-2154):
    systemd `Environment=`, `docker -e`, .env files and quoted shell
    assignments pass `~` through unexpanded, and the CLI then used a
    directory literally named `~` under whatever directory it ran in.
    """
    if home := os.environ.get("CHAOTIC_HOME"):
        try:
            path = Path(home).expanduser()
        except RuntimeError:  # "~nosuchuser/x", or no home directory to expand to
            _warn_once(
                f"Warning: CHAOTIC_HOME={home!r}: its '~' cannot be expanded here, so it is used as "
                "a folder named '~' under the current directory. Set CHAOTIC_HOME to an absolute path.\n"
            )
            path = Path(home)
        # absolute(), not resolve(): a symlinked home stays as written.
        path = path.absolute()
        _warn_stray_tilde_home(home, path)
        return path
    return Path.home() / ".chaotic"


_warned: set[str] = set()


def _warn_once(message: str) -> None:
    """get_chaotic_home() runs at import and again from list_profiles and
    the MCP attachment check: say each thing once per process."""
    if message not in _warned:
        _warned.add(message)
        sys.stderr.write(message)


def _warn_stray_tilde_home(home: str, path: Path) -> None:
    """An older CLI took an unexpanded CHAOTIC_HOME="~/x" as ./~/x under the
    current directory (CHT-2154). If that folder is here, say where the
    config lives now: it may hold a login this CLI no longer reads, and in
    a git checkout it could be committed."""
    if not home.startswith("~"):
        return
    try:
        stray = Path.cwd() / home  # a deleted cwd raises: no crash at import
        if stray.is_dir() and stray.resolve() != path.resolve():
            _warn_once(
                f"Warning: {stray} is a config folder an older chaotic made from CHAOTIC_HOME={home!r} "
                f"without expanding '~'. This version uses {path}. Move what you need from it, "
                "then delete it (it may hold credentials).\n"
            )
    except OSError:
        pass


GLOBAL_CONFIG_DIR = get_chaotic_home()
LOCAL_CONFIG_NAME = ".chaotic"


class ProfileError(click.ClickException, ValueError):
    """Invalid profile name or path. A ClickException (CHT-2156), so a
    typo in --profile or CHAOTIC_PROFILE is one line with exit 1 from any
    command, and one JSON object with error_code `profile_invalid_name`
    under --json, never a traceback. Still a ValueError for older callers."""

    error_code = "profile_invalid_name"


def get_global_config_file() -> Path:
    """Get the global config file path, respecting profile setting.

    If a profile is set (via --profile or CHAOTIC_PROFILE), uses
    ~/.chaotic/{profile}.json instead of ~/.chaotic/config.json.

    Profile names must be simple identifiers (alphanumeric, hyphen, underscore).
    Path traversal attempts are rejected for security.

    Raises:
        ProfileError: If profile name contains invalid characters or attempts
            path traversal.
    """
    profile = get_profile()
    if not profile and _ambiguity_deferred:
        # A --help run skipped the group's ambiguity check (CHT-2185). If
        # something then reads the config after all, choose a profile now,
        # the same way the check would have: fail closed.
        _check_deferred_ambiguity()
        profile = get_profile()
    # `default` is config.json everywhere, the file `profile list`,
    # `profile delete` and an unflagged run already mean by it (CHT-2318).
    if profile == "default":
        _refuse_legacy_default_json()
    if not profile or profile == "default":
        return GLOBAL_CONFIG_DIR / "config.json"

    # Security: reject path traversal and special characters
    # Only allow simple profile names: alphanumeric, hyphen, underscore
    if "/" in profile or "\\" in profile:
        raise ProfileError(f"Invalid profile name '{profile}': use simple names like 'claude', not paths")
    if ".." in profile:
        raise ProfileError(f"Invalid profile name '{profile}': path traversal not allowed")
    if profile.startswith("."):
        raise ProfileError(f"Invalid profile name '{profile}': cannot start with '.'")
    if not all(c.isalnum() or c in "-_" for c in profile):
        raise ProfileError(f"Invalid profile name '{profile}': use only letters, numbers, hyphens, underscores")

    config_file = GLOBAL_CONFIG_DIR / f"{profile}.json"

    # Extra safety: verify resolved path stays within config directory
    try:
        resolved = config_file.resolve()
        chaotic_dir = GLOBAL_CONFIG_DIR.resolve()
        if not str(resolved).startswith(str(chaotic_dir) + os.sep):
            raise ProfileError(f"Profile path escapes config directory: {resolved}")
    except OSError as e:
        raise ProfileError(f"Cannot resolve profile path: {e}")

    return config_file


# Keep for backwards compatibility
GLOBAL_CONFIG_FILE = GLOBAL_CONFIG_DIR / "config.json"

# Default port: CHAOS on phone keypad (24267)
DEFAULT_PORT = 24267


def find_local_config() -> Path | None:
    """Walk up directory tree to find .chaotic config file (like git).

    Returns the Path to .chaotic if found, None otherwise.
    Stops at home directory or git root to prevent config injection attacks.
    """
    current = Path.cwd().resolve()
    home = Path.home().resolve()

    while True:
        try:
            config_path = current / LOCAL_CONFIG_NAME
            if config_path.exists() and config_path.is_file():
                return config_path
        except (PermissionError, OSError):
            pass  # Skip inaccessible directories

        # Stop at home directory to prevent config injection from parent dirs
        if current == home:
            break

        # Stop at git root (if .git exists, don't look further up)
        try:
            if (current / ".git").exists():
                break
        except (PermissionError, OSError):
            pass

        # Stop at filesystem root
        parent = current.parent
        if parent == current:
            break
        current = parent

    return None


def get_git_root() -> Path | None:
    """Get the root directory of the current git repository.

    Returns the Path to git root if in a git repo, None otherwise.
    """
    try:
        result = subprocess.run(
            ["git", "rev-parse", "--show-toplevel"],
            capture_output=True,
            text=True,
            check=True
        )
        git_root = result.stdout.strip()
        if git_root:
            return Path(git_root)
        return None
    except (subprocess.CalledProcessError, FileNotFoundError):
        return None


def get_local_config_path() -> Path:
    """Get the path where local config should be saved.

    Priority:
    1. Existing .chaotic found by walking up
    2. Git repo root (if in a git repo)
    3. Current working directory

    Skips paths that already exist as directories (e.g. ~/.chaotic/ which is
    the global config dir) to avoid conflicts.
    """
    # First check if we already have a config file
    existing = find_local_config()
    if existing:
        return existing

    # Otherwise, prefer git root, fall back to cwd
    candidates = []
    git_root = get_git_root()
    if git_root:
        candidates.append(git_root / LOCAL_CONFIG_NAME)
    candidates.append(Path.cwd() / LOCAL_CONFIG_NAME)

    for candidate in candidates:
        if not candidate.exists() or candidate.is_file():
            return candidate

    # All candidates are directories — fall back to cwd anyway and let
    # save_local_config raise a clear error
    return Path.cwd() / LOCAL_CONFIG_NAME


def ensure_global_config_dir():
    """Ensure global config directory exists, with any missing parents
    (a CHAOTIC_HOME of /srv/chaotic/cli, say: CHT-2154)."""
    # Private, like the files in it: profile names, sessions and the
    # server's files live here. Parents get the umask's mode.
    GLOBAL_CONFIG_DIR.parent.mkdir(parents=True, exist_ok=True)
    GLOBAL_CONFIG_DIR.mkdir(mode=0o700, exist_ok=True)


class ConfigFileError(click.ClickException, RuntimeError):
    """A config or profile file that exists but cannot be used: not JSON,
    not a JSON object, or unreadable (CHT-2156). A ClickException, so every
    command reports it as one line naming the file and exits 1, and under
    --json as one object with `error_code`, wherever it is raised; never a
    traceback. Still a RuntimeError for callers written against the old type."""

    def __init__(self, message: str, error_code: str):
        super().__init__(message)
        self.error_code = error_code


def not_a_file_error(path: Path) -> "ConfigFileError":
    """The config_unreadable error for a config path that exists but is not
    a regular file (CHT-2156)."""
    if path.is_dir():
        return ConfigFileError(
            f"Expected file but found directory: {path}. Move or remove that directory.",
            "config_unreadable",
        )
    return ConfigFileError(
        f"Not a regular file: {path}. Move or remove it.", "config_unreadable")


def _read_config_file(path: Path, invalid_code: str, recover: str) -> dict:
    """The JSON object in `path`, or ConfigFileError: `invalid_code` when
    the file holds something else, `config_unreadable` when it cannot be
    read at all. `recover` ends the message: how to get going again, in the
    message itself so --json stays one object."""
    # Never open what is not a regular file: a FIFO would block forever
    # (PR #702 review). is_file() follows a symlink to a regular file.
    if not path.is_file():
        raise not_a_file_error(path)
    try:
        with open(path) as f:
            data = json.load(f)
    except json.JSONDecodeError as e:
        raise ConfigFileError(f"Invalid JSON in {path}: {e}. {recover}", invalid_code) from e
    except UnicodeDecodeError as e:
        raise ConfigFileError(f"Invalid JSON in {path}: not UTF-8 text. {recover}", invalid_code) from e
    except PermissionError as e:
        raise ConfigFileError(
            f"Permission denied reading {path}. Check its permissions, or: {recover}",
            "config_unreadable",
        ) from e
    except OSError as e:
        raise ConfigFileError(f"Cannot read config file {path}: {e}. {recover}", "config_unreadable") from e
    if not isinstance(data, dict):
        raise ConfigFileError(f"Invalid config in {path}: expected a JSON object. {recover}", invalid_code)
    return data


def _profile_recovery() -> str:
    """How to recover from a broken profile file (CHT-2156). Removing the
    file by hand always works; `profile delete` would refuse the active
    profile and `default`, so it is not suggested (PR #702 review)."""
    profile = get_profile()
    if not profile or profile == "default":
        return "Fix or remove this file, then log in again with 'chaotic auth login'."
    return f"Fix or remove this file, then log in again with 'chaotic -p {profile} auth login'."


def load_global_config() -> dict:
    """Load global configuration.

    Respects profile setting - if a profile is active, loads from
    ~/.chaotic/{profile}.json instead of ~/.chaotic/config.json.

    Raises:
        ProfileError: If profile name is invalid.
        ConfigFileError: If the file exists but cannot be read
            (`config_unreadable`) or is not a JSON object (`profile_invalid`).
    """
    ensure_global_config_dir()
    config_file = get_global_config_file()  # May raise ProfileError
    if config_file.exists():
        return _read_config_file(config_file, "profile_invalid", _profile_recovery())
    return {}


def save_global_config(config: dict):
    """Save global configuration.

    Respects profile setting - if a profile is active, saves to
    ~/.chaotic/{profile}.json instead of ~/.chaotic/config.json.
    """
    ensure_global_config_dir()
    config_file = get_global_config_file()
    # Use os.open with restricted permissions to create file atomically
    # with 0o600 perms, avoiding a window where the file exists with
    # default permissions (CHT-164).
    fd = os.open(config_file, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        json.dump(config, f, indent=2)


def load_local_config() -> dict:
    """Load local (project) configuration by walking up directory tree."""
    config_path = find_local_config()
    if config_path:
        # ConfigFileError `config_invalid` when it is not a JSON object.
        return _read_config_file(config_path, "config_invalid", "Fix or remove this file.")
    return {}


def save_local_config(config: dict):
    """Save local (project) configuration.

    Saves to:
    1. Existing .chaotic found by walking up
    2. Git repo root (if in a git repo)
    3. Current working directory

    Falls back to global config if the local path conflicts with the
    global config directory (e.g. when cwd is home dir, ~/.chaotic is
    already a directory).
    """
    config_path = get_local_config_path()
    if config_path.is_dir():
        # Path conflicts with global config dir — save to global instead
        save_global_config({**load_global_config(), **config})
        return
    # Use O_WRONLY|O_CREAT|O_TRUNC with restricted permissions to avoid
    # TOCTOU race between checking path type and opening for write (CHT-164).
    # This atomically creates the file with 0o600 permissions.
    try:
        fd = os.open(config_path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    except (IsADirectoryError, OSError):
        # Race: path became a directory or symlink between check and open
        save_global_config({**load_global_config(), **config})
        return
    with os.fdopen(fd, "w") as f:
        json.dump(config, f, indent=2)


def load_config() -> dict:
    """Load merged configuration (local overrides global)."""
    global_conf = load_global_config()
    local_conf = load_local_config()
    # Merge: local overrides global
    return {**global_conf, **local_conf}


def save_config(config: dict):
    """Save configuration (to local file for project settings)."""
    # For backward compatibility, save to local if it exists, else global
    if has_local_config():
        save_local_config(config)
    else:
        save_global_config(config)


def get_api_url() -> str:
    """Get API URL from config or environment."""
    config = load_config()
    return os.environ.get("CHAOTIC_API_URL") or config.get("api_url", f"http://localhost:{DEFAULT_PORT}/api")


def set_api_url(url: str, local: bool = False):
    """Set API URL in config."""
    if local:
        config = load_local_config()
        config["api_url"] = url
        save_local_config(config)
    else:
        config = load_global_config()
        config["api_url"] = url
        save_global_config(config)


def get_token() -> str | None:
    """Get authentication token."""
    config = load_config()
    return os.environ.get("CHAOTIC_TOKEN") or config.get("token")


def set_token(token: str | None):
    """Set authentication token (global)."""
    config = load_global_config()
    if token:
        config["token"] = token
    elif "token" in config:
        del config["token"]
    save_global_config(config)


# Teams this process settled on when none is configured: the stdio MCP
# server's default, the key's only accessible team (CHT-1687). In memory
# only, and per (server, credential), so a key changed while the server
# runs does not inherit the old key's team. A configured current_team
# always wins. Set by cli.mcp_backend and by the CLI's require_team
# (cli.main.default_team, CHT-1950); session identity never sets it.
_process_teams: dict[tuple[str, str], str] = {}


def lookup_credential() -> str | None:
    """What the process-wide team lookups are keyed on: the configured
    credential, or, when a proxy supplies the registrar key for this
    session (CHT-1906), a fixed marker for the session identity, which is
    then the only credential and the one the lookups go as."""
    from cli import session_identity  # imports this module

    if session_identity.proxied_ref():
        return session_identity.HEADER_FP
    return get_api_key() or get_token()


def _process_team_slot() -> tuple[str, str] | None:
    credential = lookup_credential()
    if not credential:
        return None
    return _team_slot(get_api_url(), credential)


def set_process_team(team_id: str) -> None:
    """Use `team_id` for the rest of this process, with the current server
    and credential, when no current team is configured. Never written to a
    config file."""
    slot = _process_team_slot()
    if slot:
        _process_teams[slot] = team_id


# The single team a (server, credential) can see, per process (CHT-1691):
# one /teams lookup shared by the stdio MCP server's default team and
# session identity's person-registrar team. Only an answer of exactly one
# team is kept, so a person who joins a team or is given one mid-process
# is asked again rather than told an old answer. Not the current team:
# remembering it here does not make it one; only set_process_team does.
_only_teams: dict[tuple[str, str], dict] = {}


def _team_slot(api_url: str, credential: str) -> tuple[str, str]:
    return api_url.rstrip("/"), hashlib.sha256(credential.encode()).hexdigest()[:16]


def known_only_team(api_url: str, credential: str) -> str | None:
    """The only team `credential` sees on `api_url`, if this process has
    already listed it (see accessible_teams); never makes a request."""
    team = _only_teams.get(_team_slot(api_url, credential))
    return team["id"] if team else None


def configured_team() -> str | None:
    """The current team chosen by configuration (CHAOTIC_TEAM once
    resolved, `chaotic team use`, a repository .chaotic, or, once looked
    up, the team CHAOTIC_PROJECT chose), never the process default."""
    if env_team():
        return _env_resolved("team", _env_teams, env_team())
    return load_config().get("current_team") or _env_choice(_env_project_teams, env_project())


# CHAOTIC_TEAM / CHAOTIC_PROJECT (CHT-1950): a team or project named by
# key, name or id in the environment, which overrides the configured one
# (as CHAOTIC_API_KEY overrides the profile's key). A key needs a lookup
# to become an id: the getters run the resolver cli.main registers
# (set_env_resolvers) the first time they are asked, so every reader,
# session identity and the MCP tools included, sees the environment's
# choice, and the id is kept here per (server, credential, value). The
# project is also keyed on the team it was looked up in.
TEAM_ENV = "CHAOTIC_TEAM"
PROJECT_SCOPE_GONE = "This API key's scoped project no longer exists."
PROJECT_ENV = "CHAOTIC_PROJECT"
_env_teams: dict[tuple, str] = {}
_env_projects: dict[tuple, str] = {}
# The team CHAOTIC_PROJECT chose, of several, with no team set (CHT-2214).
_env_project_teams: dict[tuple, str] = {}


def env_team() -> str | None:
    """The CHAOTIC_TEAM value, if set and not blank."""
    return (os.environ.get(TEAM_ENV) or "").strip() or None


def env_project() -> str | None:
    """The CHAOTIC_PROJECT value, if set and not blank."""
    return (os.environ.get(PROJECT_ENV) or "").strip() or None


def _env_choice(memo: dict, *parts) -> str | None:
    slot = _process_team_slot()
    return memo.get((slot, *parts)) if slot else None


_env_resolvers: dict[str, object] = {}
# Lookups in progress on this thread: an error path that asks for the
# current team inside its own lookup gets None rather than recursing.
# Per thread, since the stdio MCP server runs calls in worker threads; a
# lookup on another thread is waited for under _env_lock instead.
_env_local = threading.local()
_env_lock = threading.RLock()
# A value that matched nothing, per (server, credential, kind, value...):
# (the message, when it was found), raised again without asking (PR #496
# re-review m1) for ENV_MISS_TTL seconds, then asked again: a long-running
# `chaotic mcp` sees a team or project created after it started
# (CHT-1986). _clock is patched by tests.
_env_failures: dict[tuple, tuple[str, str | None, float]] = {}
ENV_MISS_TTL = 60.0
_clock = time.monotonic


def set_env_resolvers(team, project, project_team=None) -> None:
    """Register the lookups that turn CHAOTIC_TEAM / CHAOTIC_PROJECT into
    ids (cli.main's resolve_env_team / resolve_env_project, and
    default_team for the team a project chooses). They raise
    click.ClickException when the value matches nothing."""
    _env_resolvers.update(team=team, project=project)
    if project_team:
        _env_resolvers["project_team"] = project_team


def _resolving_here() -> set:
    active = getattr(_env_local, "kinds", None)
    if active is None:
        active = _env_local.kinds = set()
    return active


def _env_resolved(kind: str, memo: dict, *parts) -> str | None:
    """The id the environment names, looked up on first use, once per
    process: concurrent readers wait for the one lookup and get its
    answer. None with no credential to ask with, no resolver registered,
    or inside this thread's own lookup. A value that matches nothing
    fails the same way on later reads without asking again, for
    ENV_MISS_TTL seconds (CHT-1986)."""
    import click

    found = _env_choice(memo, *parts)
    slot = _process_team_slot()
    if found or not slot or kind not in _env_resolvers:
        return found
    active = _resolving_here()
    if kind in active:
        return None
    failure_key = (slot, kind, *parts)
    with _env_lock:
        found = _env_choice(memo, *parts)
        if found:
            return found
        failure = _env_failures.get(failure_key)
        if failure is not None:
            message, code, found_at = failure
            if _clock() - found_at < ENV_MISS_TTL:
                replay = click.ClickException(message)
                if code:
                    # The first answer's own code, kept (CHT-1986).
                    replay.error_code = code
                raise replay
            del _env_failures[failure_key]
        active.add(kind)
        try:
            return _env_resolvers[kind]()
        except click.ClickException as exc:
            # No match: an answer. A server or network error is not, and
            # is asked again.
            _env_failures[failure_key] = (exc.format_message(), getattr(exc, "error_code", None), _clock())
            raise
        finally:
            active.discard(kind)


def set_env_team(team_id: str) -> None:
    """Record what CHAOTIC_TEAM names, for this process, server and
    credential."""
    slot = _process_team_slot()
    if slot and env_team():
        _env_teams[(slot, env_team())] = team_id


def set_env_project_team(team_id: str) -> None:
    """Record the team CHAOTIC_PROJECT chose, and use it from now on."""
    set_process_team(team_id)
    slot = _process_team_slot()
    if slot and env_project():
        _env_project_teams[(slot, env_project())] = team_id


def project_team() -> str | None:
    """The team, of several, that CHAOTIC_PROJECT chooses for the
    configured credential, looked up when need be. None without the
    variable or a resolver."""
    if not env_project() or "project_team" not in _env_resolvers:
        return None
    return _env_choice(_env_project_teams, env_project()) or _env_resolvers["project_team"]()


def known_env_project() -> str | None:
    """The id CHAOTIC_PROJECT is already known to name in the current team."""
    return _env_choice(_env_projects, get_current_team(), env_project())


def set_env_project(project_id: str) -> None:
    """Record what CHAOTIC_PROJECT names in the current team."""
    slot = _process_team_slot()
    if slot and env_project():
        _env_projects[(slot, get_current_team(), env_project())] = project_id


# A project-scoped key's own project, used when none is configured
# (CHT-1950), like _process_teams for the team: in memory only, per
# (server, credential). Set by cli.main after asking /auth/me. Only set
# when that project is in the current team.
_process_projects: dict[tuple[str, str], str] = {}


# The project scope of each (server, credential)'s key, asked once per
# process by cli.main.key_project (for the CLI and the stdio MCP server
# alike): a project dict, or None when the key is not project-scoped.
_key_projects: dict[tuple[str, str], dict | None] = {}
# The /auth/me answer `chaotic status` already has for (server,
# credential), when key_project would make the same request (CHT-1954).
_known_me: dict[tuple[str, str], dict] = {}


def set_process_project(project_id: str) -> None:
    slot = _process_team_slot()
    if slot:
        _process_projects[slot] = project_id


def process_team(api_url: str, credential: str) -> str | None:
    """The team set_process_team chose for (api_url, credential), if any:
    a lookup result, unlike a configured current_team."""
    return _process_teams.get(_team_slot(api_url, credential))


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


def get_current_team() -> str | None:
    """Get current team ID (prefers local, falls back to global, then to
    this process's default for the current server and credential, see
    set_process_team)."""
    if env_team():
        return _env_resolved("team", _env_teams, env_team())
    config = load_config()
    team_id = config.get("current_team")
    if team_id or not _process_teams:
        return team_id
    slot = _process_team_slot()
    return _process_teams.get(slot) if slot else None


def set_current_team(team_id: str | None, local: bool = True):
    """Set current team ID (local by default for per-project config)."""
    if local:
        config = load_local_config()
        if team_id:
            config["current_team"] = team_id
        elif "current_team" in config:
            del config["current_team"]
        save_local_config(config)
    else:
        config = load_global_config()
        if team_id:
            config["current_team"] = team_id
        elif "current_team" in config:
            del config["current_team"]
        save_global_config(config)


def get_current_project() -> str | None:
    """Get current project ID: what CHAOTIC_PROJECT names, else local,
    then global config, then a project-scoped key's own project (see
    set_process_project). While CHAOTIC_TEAM names another team than the
    configured one, the configured project is not used: it belongs to
    the configured team, as `team use` resetting the project ensures."""
    if env_project():
        return _env_resolved("project", _env_projects, get_current_team(), env_project())
    config = load_config()
    project_id = config.get("current_project")
    if project_id and env_team() and config.get("current_team") != get_current_team():
        project_id = None
    if project_id or not _process_projects:
        return project_id
    slot = _process_team_slot()
    return _process_projects.get(slot) if slot else None


def set_current_project(project_id: str | None, local: bool = True):
    """Set current project ID (local by default for per-project config)."""
    if local:
        config = load_local_config()
        if project_id:
            config["current_project"] = project_id
        elif "current_project" in config:
            del config["current_project"]
        save_local_config(config)
    else:
        config = load_global_config()
        if project_id:
            config["current_project"] = project_id
        elif "current_project" in config:
            del config["current_project"]
        save_global_config(config)


def get_api_key() -> str | None:
    """Get API key (prefers local, falls back to global)."""
    config = load_config()
    return os.environ.get("CHAOTIC_API_KEY") or config.get("api_key")


def set_api_key(api_key: str | None, local: bool = False):
    """Set API key (global by default, but can be local for per-project keys)."""
    if local:
        config = load_local_config()
        if api_key:
            config["api_key"] = api_key
        elif "api_key" in config:
            del config["api_key"]
        save_local_config(config)
    else:
        config = load_global_config()
        if api_key:
            config["api_key"] = api_key
        elif "api_key" in config:
            del config["api_key"]
        save_global_config(config)


def get_web_url() -> str:
    """Get web URL (frontend) by deriving from API URL."""
    api_url = get_api_url()
    # Strip /api suffix to get frontend URL
    if api_url.endswith("/api"):
        return api_url[:-4]
    return api_url.rstrip("/")


def has_local_config() -> bool:
    """Check if local .chaotic config file exists (walks up directory tree)."""
    return find_local_config() is not None


def list_profiles() -> list[str]:
    """List all available profiles in ~/.chaotic/.

    Returns profile names (without .json extension), excluding 'config'
    which is the default profile.

    Symlinks are ignored for security (to prevent path traversal attacks).
    Permission errors are handled gracefully by returning an empty list.
    """
    profiles = set()
    config_dir = get_chaotic_home()
    if config_dir.exists():
        try:
            for f in config_dir.iterdir():
                # Security: skip symlinks to prevent path traversal
                if f.is_symlink():
                    continue
                if f.is_file() and f.suffix == ".json":
                    name = f.stem
                    # Skip non-profile JSON files
                    if name == "server":
                        continue
                    # 'config' and 'default' are the same profile
                    if name in ("config", "default"):
                        profiles.add("default")
                    else:
                        profiles.add(name)
        except (PermissionError, OSError):
            # Return empty list if we can't read the directory
            return []
    return sorted(profiles)


def non_file_profiles() -> list[str]:
    """Profile names whose ~/.chaotic/{name}.json exists but is not a
    regular file (a directory, a FIFO), which list_profiles() leaves out
    (CHT-2156). The profile commands name them so the user learns why,
    rather than being told the profile does not exist. Not counted by the
    ambiguity check, which only counts usable profiles."""
    names = set()
    config_dir = get_chaotic_home()
    try:
        for f in config_dir.iterdir():
            if f.suffix != ".json" or f.stem == "server" or f.is_symlink() or f.is_file():
                continue
            names.add("default" if f.stem in ("config", "default") else f.stem)
    except OSError:
        return []
    return sorted(names)


def profile_loads(name: str) -> bool:
    """Whether profile `name` loads: its file, if any, is a readable JSON
    object (CHT-2156). `default` is config.json, the file the CLI uses
    when no profile is chosen. Leaves the chosen profile as it was."""
    saved = get_profile()
    # By name, `default` included, so a left-over default.json that makes
    # `-p default` refuse reads as unusable here too (PR #715 re-review 9).
    set_profile(name)
    try:
        load_global_config()
        return True
    except (ConfigFileError, ProfileError):
        return False
    finally:
        set_profile(saved)


def get_effective_profile() -> str:
    """Get the effective profile name being used.

    Returns the profile from --profile/CHAOTIC_PROFILE, auto-selected single
    profile, or 'default' if none set and no profiles exist.
    """
    profile = get_profile()
    return profile if profile else "default"


class ProfileAmbiguityError(Exception):
    """Raised when multiple profiles exist but none is selected."""

    def __init__(self, profiles: list[str]):
        self.profiles = profiles
        profiles_str = ", ".join(profiles)
        super().__init__(
            f"Multiple profiles found but CHAOTIC_PROFILE not set.\n"
            f"Available profiles: {profiles_str}\n"
            f"Set CHAOTIC_PROFILE=<name> or use --profile <name>"
        )


def check_profile_ambiguity():
    """Check for profile ambiguity and auto-select single profile.

    If multiple profiles exist in ~/.chaotic/ and no profile is explicitly
    selected (via --profile or CHAOTIC_PROFILE), raises ProfileAmbiguityError.

    If exactly one profile exists and none is selected, auto-selects it.

    This enforces "fail closed" behavior to prevent accidentally using the
    wrong identity, especially important for AI agents.
    """
    # If a profile is explicitly set, no ambiguity
    if get_profile():
        return

    profiles = list_profiles()

    # No profiles - use default config.json
    if len(profiles) == 0:
        return

    # Single profile - auto-select it (but not "default", which is just
    # config.json and doesn't need explicit selection: selecting it is
    # the same as selecting none)
    if len(profiles) == 1:
        if profiles[0] != "default":
            set_profile(profiles[0])
        return

    # Multiple profiles without explicit selection - fail closed
    raise ProfileAmbiguityError(profiles)


class ProfileAmbiguousError(click.ClickException):
    """Several profiles and none chosen (CHT-2153): exit 1, with
    error_code profile_ambiguous under --json. A ClickException, not a
    UsageError: that would make it exit 2 with error_code usage_error."""

    error_code = "profile_ambiguous"


def defer_profile_ambiguity_check(deferred: bool = True):
    """Skip the up-front ambiguity check for a --help run (CHT-2185).

    Printing help needs no identity, so `chaotic issue --help` must work
    with several profiles and none chosen. If anything reads the global
    config anyway, get_global_config_file() runs the check then, so an
    unchosen identity is still never used."""
    global _ambiguity_deferred
    _ambiguity_deferred = deferred


def require_profile_choice():
    """Run a deferred check now: for a command that writes a profile's
    config at its end, so it is refused before it changes anything."""
    if _ambiguity_deferred and not get_profile():
        _check_deferred_ambiguity()


def _check_deferred_ambiguity():
    """Run the deferred check. The flag stays set until it passes, so a
    caller that swallows the error cannot then read config.json."""
    global _ambiguity_deferred
    try:
        check_profile_ambiguity()
    except ProfileAmbiguityError as e:
        raise ProfileAmbiguousError(str(e)) from e
    _ambiguity_deferred = False


def _refuse_legacy_default_json():
    """`default` used to read ~/.chaotic/default.json (CHT-2318); it is
    config.json now. While a default.json is still there, choosing
    `default` by name is refused, not silently switched to config.json:
    the identity kept in default.json (an agent's key, say) must never
    be swapped for another without the caller knowing (PR #715 review 1).
    Fails closed on every read, so a long-running process cannot pass it
    after one warning."""
    legacy = GLOBAL_CONFIG_DIR / "default.json"
    try:
        exists = legacy.is_file() or legacy.is_symlink()
    except OSError:
        exists = True
    if exists:
        raise ConfigFileError(
            f"Profile 'default' is now {GLOBAL_CONFIG_DIR / 'config.json'}, but {legacy} "
            f"still exists and is no longer read. Rename it to a named profile, e.g. "
            f"{GLOBAL_CONFIG_DIR / 'old-default.json'}, and use -p old-default for that identity; "
            f"or delete it. Then run again.",
            "profile_legacy_default",
        )
