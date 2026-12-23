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
import json
import os
import sys
import subprocess
from pathlib import Path

import click


# Module-level profile setting (set by CLI --profile flag)
_current_profile: str | None = None
# What chose it: "--profile", "CHAOTIC_PROFILE" or "only_profile".
_profile_source: str | None = None

# Set until a command's own code runs: usage, --help and a mistyped command
# line need no profile (CHT-2185, CHT-2339).
_ambiguity_deferred: bool = False


def set_profile(profile: str | None, source: str = "--profile"):
    """Set the current profile, and what chose it."""
    global _current_profile, _profile_source
    _current_profile = profile
    _profile_source = source if profile else None


def get_profile() -> str | None:
    """Get current profile from module state or environment."""
    return _current_profile or os.environ.get("CHAOTIC_PROFILE")


def profile_source() -> str:
    """What chose the profile: `--profile`, `CHAOTIC_PROFILE`,
    `only_profile` (there is just the one), or `default` when nothing did."""
    if _current_profile and _profile_source:
        return _profile_source
    return "CHAOTIC_PROFILE" if get_profile() else "default"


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
    saved, source = _current_profile, _profile_source
    # By name, `default` included, so a left-over default.json that makes
    # `-p default` refuse reads as unusable here too (PR #715 re-review 9).
    set_profile(name)
    try:
        load_global_config()
        return True
    except (ConfigFileError, ProfileError):
        return False
    finally:
        set_profile(saved, source)


def get_effective_profile() -> str:
    """Get the effective profile name being used.

    Returns the profile from --profile/CHAOTIC_PROFILE, auto-selected single
    profile, or 'default' if none set and no profiles exist.
    """
    profile = get_profile()
    return profile if profile else "default"


class ProfileAmbiguityError(click.ClickException):
    """Several profiles and none chosen (CHT-2153): exit 1, with
    error_code profile_ambiguous under --json. A ClickException, not a
    UsageError: that would make it exit 2 with error_code usage_error."""

    error_code = "profile_ambiguous"

    def __init__(self, profiles: list[str]):
        self.profiles = profiles
        super().__init__(
            "Multiple profiles found but CHAOTIC_PROFILE not set.\n"
            f"Available profiles: {', '.join(profiles)}\n"
            "Set CHAOTIC_PROFILE=<name> or use --profile <name>"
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
            set_profile(profiles[0], "only_profile")
        return

    # Multiple profiles without explicit selection - fail closed
    raise ProfileAmbiguityError(profiles)


def defer_profile_ambiguity_check(deferred: bool = True):
    """Leave the ambiguity check until a command runs.

    Help and usage errors need no identity, so `chaotic issue --help` and
    `chaotic issue` must answer the same with several profiles and none
    chosen (CHT-2185, CHT-2339). If anything reads the global config first,
    get_global_config_file() runs the check then, so an unchosen identity
    is never used."""
    global _ambiguity_deferred
    _ambiguity_deferred = deferred


class ProfileNotFound(click.ClickException):
    """The chosen profile has no file (CHT-2336)."""

    error_code = "profile_not_found"


def missing_profile() -> ProfileNotFound | None:
    """The error to give when the chosen profile has no file, else None.
    For what is about to fail for want of a login: `auth login` and
    `auth set-key` make the file, and CHAOTIC_API_KEY needs none."""
    name = get_profile()
    if not name or name == "default" or os.path.lexists(get_global_config_file()):
        return None
    source = profile_source()
    named = f"--profile {name}" if source == "--profile" else f"{source}={name}"
    available = ", ".join(list_profiles()) or "none"
    return ProfileNotFound(
        f"Profile '{name}' not found ({named}). Available profiles: {available}. "
        f"To make it, run 'chaotic profile create {name}'."
    )


def require_profile_choice():
    """Run a deferred check now: every command does before its own code
    (`ask_for_profile_first`), so it is refused before it changes anything."""
    if _ambiguity_deferred and not get_profile():
        _check_deferred_ambiguity()


def _check_deferred_ambiguity():
    """Run the deferred check. The flag stays set until it passes, so a
    caller that swallows the error cannot then read config.json."""
    global _ambiguity_deferred
    check_profile_ambiguity()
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
