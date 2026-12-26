"""Automatic per-session identity for Claude Code (CHT-1499).

When a profile sets ``"session_identity": "auto"`` (or the environment
sets ``CHAOTIC_SESSION_IDENTITY=auto``) and ``CLAUDE_CODE_SESSION_ID`` is
set, the configured credential is treated as a *registrar*: it is used
only to register the session identity ``claude-code:session:<id>``
(``POST /agents/register``, CHT-1498) and every other request is sent
with that identity's own key. The CLI and ``chaotic mcp`` share this,
because both go through ``cli.client.Client``.

The rules:

1. The session key is cached at ``~/.chaotic/sessions/<hash>.json``
   (0600, in a 0700 directory), one slot per (session ref, server,
   registrar key), and per team too when a person is the registrar. A cache file that is a symlink or not a
   regular file, not ours, readable by anyone else, in a directory that
   is not ours alone, or about to expire is not used. The registrar key
   and server come from the profile or the environment, never from a
   repository's ``.chaotic``.
2. Registering is serialised per session ref by an exclusive ``flock``
   on a sibling ``.lock`` file (and a thread lock inside one process,
   for the MCP server's worker threads). The server revokes an
   identity's other keys on every registration, so two processes of the
   same session registering at once would otherwise revoke each other's
   key in turn. Whoever takes the lock second re-reads the cache and
   uses what the first one saved.
3. A 401 for the session key re-registers once (``refresh``); a second
   401 is an error.
4. A failed registration is an error. The registrar credential is never
   used for anything but ``GET /auth/me`` and ``POST /agents/register``:
   nothing falls back to it (the server refuses a registrar's writes
   anyway, spec I8).

5. With ``CHAOTIC_REGISTRAR_KEY_VIA=header`` (or the profile's
   ``"registrar_key_via": "header"``, CHT-1906) no registrar key is held
   here at all: a cloud environment's proxy injects it as
   ``X-Chaotic-Registrar-Key`` on every request to the server, and the
   server reads that header on ``POST /agents/register`` only. Register
   is then sent with no ``Authorization``, and every other request with
   the session key in ``X-Chaotic-Key`` and no ``Authorization``: the
   proxy drops a client's ``Authorization`` on a host it injects a
   secret for (CHT-1913).
   No ``/auth/me`` as the registrar (the header authenticates nothing
   else), so the server names the identity after its registrar.

6. ``chaotic wake <ref>`` makes this session a lasting *owner* instead
   (CHT-2358): ``app:search`` rather than ``claude-code:session:<id>``.
   The choice is kept per session (``owner_path``), so the CLI and a
   running ``chaotic mcp`` both follow it until ``chaotic sleep``. An
   owner has one session at a time: the server refuses to wake one that
   another session is awake as, and a session that has been replaced
   stops with an error instead of registering again (``session_key``).

Off by default: without the setting, or without ``CLAUDE_CODE_SESSION_ID``,
nothing here runs and the configured credential is used as before.
"""
from __future__ import annotations

import contextvars
import fcntl
import hashlib
import json
import os
import secrets
import shlex
import stat
import subprocess
import threading
import time
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path

import click
import httpx

from cli import config as _config, scope as _choices

SESSION_ENV = "CLAUDE_CODE_SESSION_ID"
MODE_ENV = "CHAOTIC_SESSION_IDENTITY"
# The name a new session identity is registered under (CHT-1918). Only
# the environment: a profile is shared by every session on the machine,
# and each would take the same name.
NAME_ENV = "CHAOTIC_SESSION_NAME"
SETTING = "session_identity"
REF_PREFIX = "claude-code:session:"
MODES = ("auto", "off")
# A key this close to expiring is renewed before use rather than after a 401.
EXPIRY_MARGIN = timedelta(seconds=60)
# Server limits on AgentRegister (app.schemas.agent).
REF_MAX = 200
NAME_MAX = 255

NO_FALLBACK = "Not falling back to the registrar key."

VIA_ENV = "CHAOTIC_REGISTRAR_KEY_VIA"
VIA_SETTING = "registrar_key_via"
VIAS = ("local", "header")
REGISTRAR_KEY_HEADER = "X-Chaotic-Registrar-Key"
# Where header mode sends the session key (CHT-1913): the proxy that
# injects the registrar header drops the client's own Authorization.
KEY_HEADER = "X-Chaotic-Key"
# The cache slot's registrar fingerprint in header mode: the key itself
# is never seen here, so every proxied registrar shares one slot per
# (session, server).
HEADER_FP = "via-header"


class SessionIdentityError(Exception):
    """Session identity could not be set up. Carries the HTTP status and
    server detail when a server refusal caused it."""

    def __init__(self, message: str, status_code: int | None = None, detail=None):
        super().__init__(message)
        self.status_code = status_code
        self.detail = detail


# One thread lock per process: the stdio MCP server runs tool calls on
# worker threads that share this module. flock does not exclude threads
# of one process from each other when they open the lock file separately.
_thread_lock = threading.RLock()  # `wake` and `sleep` hold two of these locks at once


def mode() -> str:
    """'auto' or 'off'. The environment overrides the profile, so a cloud
    environment can turn it on without writing a profile, and a person
    can turn it off for one command (`CHAOTIC_SESSION_IDENTITY=off
    chaotic auth whoami` shows the registrar). Only the global profile
    file is read, not a repository's `.chaotic`: which credential signs
    requests is a property of the machine's profile."""
    raw = os.environ.get(MODE_ENV)
    source = MODE_ENV
    if raw is None:
        raw = _config.load_global_config().get(SETTING)
        source = f"the profile's {SETTING!r}"
    if raw is None or raw == "":
        return "off"
    value = str(raw).strip().lower()
    if value not in MODES:
        raise SessionIdentityError(f"{source} must be 'auto' or 'off', not {raw!r}.")
    return value


def registrar_key_via() -> str:
    """'local' (the configured key is the registrar's) or 'header' (a
    proxy injects it as X-Chaotic-Registrar-Key, CHT-1906). The
    environment overrides the profile, like `mode()`; a repository's
    `.chaotic` is never read."""
    raw = os.environ.get(VIA_ENV)
    source = VIA_ENV
    if raw is None:
        raw = _config.load_global_config().get(VIA_SETTING)
        source = f"the profile's {VIA_SETTING!r}"
    if raw is None or raw == "":
        return "local"
    value = str(raw).strip().lower()
    if value not in VIAS:
        raise SessionIdentityError(f"{source} must be 'local' or 'header', not {raw!r}.")
    return value


def set_registrar_key_via(value: str) -> None:
    """Write the profile's setting ('local' or 'header')."""
    if value not in VIAS:
        raise SessionIdentityError(f"{VIA_SETTING} must be 'local' or 'header', not {value!r}.")
    cfg = _config.load_global_config()
    if value == "local":
        cfg.pop(VIA_SETTING, None)
    else:
        cfg[VIA_SETTING] = value
    _config.save_global_config(cfg)


def has_proxied_identity() -> bool:
    """Will requests carry a credential even with no key configured here:
    a session identity whose registrar key the proxy supplies? Errors in
    the settings count as yes, so the request itself reports them."""
    try:
        return registrar_key_via() == "header" and active_ref() is not None
    except SessionIdentityError:
        return True


def could_wake() -> bool:
    """Is `chaotic wake` what signs this session in (CHT-2519)? It is where
    a proxy supplies the registrar key and nothing turned session identity
    on. Whether the proxy really does is not known until it is tried."""
    if not (os.environ.get(SESSION_ENV) or "").strip():
        return False
    try:
        registrar_settings()  # refuses what `wake` would
        return registrar_key_via() == "header" and not (os.environ.get(MODE_ENV) is not None and mode() == "off")
    except SessionIdentityError:
        return False


def proxied_ref() -> str | None:
    """This session's ref when its registrar key comes from the proxy
    (header mode), else None. Then the session identity is the only
    credential there is: lookups the stdio MCP server would make with the
    configured key (its default team, its project scope) go as the
    session, and are keyed on HEADER_FP. Settings errors read as None
    here; the request itself reports them."""
    try:
        if registrar_key_via() != "header":
            return None
        return active_ref()
    except SessionIdentityError:
        return None


_suspension = threading.local()


@contextmanager
def suspended():
    """Send the configured credential itself for the duration: for a
    command whose caller *is* the registrar (`agent register`)."""
    previous = getattr(_suspension, "on", False)
    _suspension.on = True
    try:
        yield
    finally:
        _suspension.on = previous


def set_mode(value: str) -> None:
    """Write the profile's setting ('auto' or 'off')."""
    if value not in MODES:
        raise SessionIdentityError(f"{SETTING} must be 'auto' or 'off', not {value!r}.")
    cfg = _config.load_global_config()
    if value == "off":
        cfg.pop(SETTING, None)
    else:
        cfg[SETTING] = value
    _config.save_global_config(cfg)


def active_ref() -> str | None:
    """The external_ref to act as, or None when session identity is off
    or this is not a Claude Code session. The owner this session woke as
    (`chaotic wake`), else its own `claude-code:session:<id>`."""
    if getattr(_suspension, "on", False):
        return None
    session_id = os.environ.get(SESSION_ENV)
    if not session_id:
        return None
    if os.environ.get(MODE_ENV) is not None and mode() == "off":
        return None  # one command as the configured key, awake or not
    owner = current_owner()
    if owner:
        return owner  # waking turned it on for this session
    if mode() != "auto":
        return None
    ref = REF_PREFIX + session_id.strip()
    if len(ref) > REF_MAX or not all("!" <= c <= "~" for c in ref) or ref == REF_PREFIX:
        raise SessionIdentityError(
            f"{SESSION_ENV} is not a usable session id (printable ASCII, no spaces, "
            f"at most {REF_MAX - len(REF_PREFIX)} characters). {NO_FALLBACK}"
        )
    return ref


def is_owner(ref: str) -> bool:
    """Is `ref` a lasting owner's, not one session's own identity?"""
    return not ref.startswith(REF_PREFIX)


def session_tag() -> str:
    """What the server knows this session by when it is awake as an owner:
    a digest, because a session id is a capability (docs/agents.md)."""
    return hashlib.sha256((os.environ.get(SESSION_ENV) or "").strip().encode()).hexdigest()[:24]


def owner_path() -> Path:
    """Where this session remembers the owner it woke as."""
    return sessions_dir() / f"{session_tag()}.owner.json"


def _saved() -> dict | None:
    """The file behind `_choice`: the owner this session is awake as
    (`external_ref` with the server, registrar and team of its key's
    slot; absent once it sleeps) and, under `also`, owners whose key it
    still has to revoke. None when there is neither."""
    path = owner_path()
    saved = read_cache(path)
    if saved is None and not os.path.lexists(path):
        return None
    awake = [_scope(saved)] if saved and saved.get("external_ref") else []
    if not saved or not all(
            isinstance(s, dict) and all(isinstance(s.get(k), str) and s[k] for k in SCOPE[:3])
            for s in (*awake, *saved.get("also", ()))):
        raise SessionIdentityError(
            f"This session woke as an owner, but {path} cannot be read or trusted, so which one is not known. "
            f"Run `chaotic wake <ref>` again, or `chaotic sleep` to stop. {NO_FALLBACK}"
        )
    return saved


def _choice() -> dict | None:
    """The owner this session is awake as, and where, or None. A choice
    that cannot be read is an error, never "nobody": the session would go
    on under another name without a word."""
    saved = _saved()
    return saved if saved and saved.get("external_ref") else None


#: What an owner's key belongs to: with the session, its cache slot.
SCOPE = ("external_ref", "api_url", "registrar", "team_id")


def _scope(record: dict) -> dict:
    return {k: record.get(k) for k in SCOPE}


def current_owner() -> str | None:
    """The owner this session woke as, or None."""
    return (_choice() or {}).get("external_ref")


def _awake_scope(ref: str, api_url: str, registrar_fp: str) -> dict:
    """Where this session is awake as `ref`, checked before its key is
    looked up or renewed: an owner is one identity on one server, so
    another server, registrar or team never gets one of the same name."""
    choice = _choice()
    if choice is None or choice["external_ref"] != ref:
        raise SessionIdentityError(f"This session stopped being {ref} while this request was on its way. Run it again.")
    if (choice["api_url"], choice["registrar"]) != (api_url, registrar_fp):
        raise SessionIdentityError(
            f"This session is awake as {ref} on {choice['api_url']}, and this command would use "
            f"{'another registrar key' if choice['api_url'] == api_url else api_url}. Run `chaotic sleep` first, or "
            f"{MODE_ENV}=off for this one command. {NO_FALLBACK}"
        )
    return choice


def owner_name(ref: str) -> str:
    """The name a new owner starts with: `app:search` is Search."""
    return ref.rsplit(":", 1)[-1].replace("-", " ").replace("_", " ").strip().title()[:NAME_MAX] or ref


def _owner_fields(ref: str, wake: str, new: bool = False) -> dict:
    """What registering an owner adds to the body. An older server
    ignores all of it."""
    if not is_owner(ref):
        return {}
    fields = {"session": session_tag(), "session_label": _workspace_label()[:NAME_MAX], "wake": wake}
    # A ref that is likely a slip for another owner's makes nobody (CHT-2765).
    return fields if new or wake == "renew" else {**fields, "if_similar": "refuse"}


def _owner_record_fields(ref: str, reg: dict) -> dict:
    """What an owner's cached record adds: whether the server keeps
    sessions apart (it echoes `session`), and since when nobody else has
    been heard from as it."""
    if not is_owner(ref):
        return {}
    return {
        "one_session": reg.get("session") == session_tag(), "asleep_since": reg.get("asleep_since"),
        "created": bool(reg.get("created")),
    }


def _refuse_if_replaced(record: dict | None, ref: str, failed_key: str | None) -> None:
    """On a server older than CHT-2358 nothing keeps two sessions apart
    but this: it lets whoever registers last have the owner, so there a
    session never gets itself a new key. A newer server is asked instead
    (`wake: renew`), and says who has it."""
    if not is_owner(ref) or not record or record.get("one_session"):
        return
    name = record.get("agent_name") or ref
    message = (
        f"This session's key for {name} was revoked: another session has probably woken as it."
        if failed_key and record.get("api_key") == failed_key
        else f"This session's key for {name} has expired, and another session may have woken as it since."
    )
    raise SessionIdentityError(
        f"{message} {_replaced_advice(ref)}", status_code=409,
        detail={"error_code": "identity_replaced", "message": message},
    )


def _replaced_advice(ref: str) -> str:
    return (
        f"Stop working as {ref} here. `chaotic sleep` makes this session itself again; "
        f"`chaotic wake {ref} --take-over` takes it back, and stops the other session."
    )


@contextmanager
def _explaining_a_held_owner(ref: str, name: str | None = None):
    """Add what to do to the server's refusal of an owner someone else has."""
    try:
        yield
    except SessionIdentityError as exc:
        code = exc.detail.get("error_code") if isinstance(exc.detail, dict) else None
        if code == "identity_replaced":
            advice = _replaced_advice(ref)
        elif code == "identity_awake":
            advice = (
                f"Don't work as {ref} here while it is. If that session is gone, or should stop, "
                f"run `chaotic wake {ref} --take-over`."
            )
        elif code == "identity_not_awake":
            advice = f"Run `chaotic wake {ref}`."
        elif code == "similar_owner":
            meant = [f"`chaotic wake {shlex.quote(o['external_ref'])}`" for o in exc.detail.get("similar") or ()]
            advice = (
                f"Nobody was made. If you meant {'one of those' if len(meant) > 1 else 'that one'}: {' or '.join(meant)}. "
                f"To make a new owner all the same: `chaotic wake {shlex.quote(ref)} --new"
                f"{f' --name {shlex.quote(name)}' if name else ''}`."
            )
        elif (code or "").startswith("name_"):
            advice = "Give a new owner another name with `chaotic wake <ref> --name ...`."
        else:
            raise
        message = exc.detail.get("message") or str(exc)
        raise SessionIdentityError(f"{message} {advice}", status_code=exc.status_code, detail=exc.detail) from exc


def wake(ref: str, *, take_over: bool = False, name: str | None = None, new: bool = False) -> dict:
    """Make this session the lasting owner `ref`: register it as awake
    here, then remember the choice. `name` is for a new owner. One that is
    likely a slip for another's ref is not made, unless `new`. Returns the
    cached record, with the refs of owners it could not let go under
    `still_awake`. Refused, with nothing changed, while another session is
    awake as it, unless `take_over`."""
    ref = ref.strip()
    if not (os.environ.get(SESSION_ENV) or "").strip():
        raise SessionIdentityError(f"Only a Claude Code session can wake as an owner: {SESSION_ENV} is not set.")
    if not ref or len(ref) > REF_MAX or not all("!" <= c <= "~" for c in ref):
        raise SessionIdentityError(
            f"An owner's ref is printable ASCII with no spaces, at most {REF_MAX} characters, like app:search."
        )
    if not is_owner(ref):
        raise SessionIdentityError(f"{ref} is one session's own identity, not a lasting owner.")
    if os.environ.get(MODE_ENV) is not None and mode() == "off":
        raise SessionIdentityError(f"{MODE_ENV} is off here, so this session cannot wake as an owner.")
    credential, api_url = registrar_settings()
    with _changing_owner() as trusted:
        try:
            before = _saved() if trusted else None
        except SessionIdentityError:
            before = None  # unreadable: waking is how it is put right
        session_key(ref, credential, api_url, wake="take_over" if take_over else "if_asleep", name=name, new=new)
        record = _owner_record(ref, api_url, credential)
        awake = _scope(record)
        left = _let_all_go([s for s in _scopes(before) if s != awake], awake)
    return {**record, "still_awake": [scope["external_ref"] for scope, _ in left]}


def sleep() -> str | None:
    """Stop being the owner this session woke as: forget the choice, then
    revoke its key, so the next session can wake at once. Returns the
    owner's ref, or None when there is nothing to let go. If another
    session has taken over, only the choice is forgotten.

    In that order, because a request sent meanwhile (`chaotic mcp`, a
    subagent) would otherwise find its key revoked and wake the owner
    again. A key that cannot be revoked is remembered, so running it again
    tries again."""
    if not owner_path().parent.is_dir():
        return None  # nothing here ever woke
    awake = os.path.lexists(owner_path())
    with _changing_owner() as trusted:
        # Looked at again with the lock: a wake may just have finished.
        if not os.path.lexists(owner_path()) and (trusted or not awake):
            return None
        return _sleep(trusted)


def _sleep(trusted: bool) -> str | None:
    try:
        if not trusted:
            raise SessionIdentityError(f"{sessions_dir()} was open to others.")
        scopes = _scopes(_saved())
    except SessionIdentityError as exc:
        owner_path().unlink(missing_ok=True)
        raise SessionIdentityError(
            f"This session no longer acts as an owner, but {owner_path()} could not be read or trusted, so its key was "
            "not revoked. The owner counts as awake until two quiet hours have passed, or until a session "
            "wakes as it with --take-over."
        ) from exc
    if not scopes:
        return None
    left = _let_all_go(scopes, {})
    if left:
        raise SessionIdentityError(
            f"{'; '.join(str(exc) for _, exc in left)}. This session no longer acts as an owner; "
            "run `chaotic sleep` again to retry.", status_code=left[0][1].status_code,
        )
    return scopes[0]["external_ref"]


@contextmanager
def _changing_owner():
    """Held for the whole of a `wake` or a `sleep`, so one that starts
    during the other (a subagent's) waits for it rather than losing its
    choice. Yields whether what is already saved may be trusted."""
    try:
        trusted = _ensure_dir()
        with _locked(owner_path()):
            yield trusted
    except OSError as exc:
        raise SessionIdentityError(f"Session identity: cannot use {sessions_dir()} ({exc}). {NO_FALLBACK}") from exc


def _scopes(saved: dict | None) -> list[dict]:
    """Every owner `saved` says this session may hold a key for, the one
    it is awake as first."""
    if not saved:
        return []
    return [*([_scope(saved)] if saved.get("external_ref") else []), *saved.get("also", ())]


def _let_all_go(scopes: list[dict], awake: dict) -> list[tuple[dict, SessionIdentityError]]:
    """Save `awake` (a scope, or {} for nobody) as this session's choice,
    with `scopes` still to let go; then let each go, whatever happens to
    the others. Returns those that failed, which stay saved."""
    write_cache(owner_path(), {**awake, "also": scopes})
    left = []
    for scope in scopes:
        try:
            _let_go(scope)
        except SessionIdentityError as exc:
            left.append((scope, exc))
    if awake or left:
        write_cache(owner_path(), {**awake, "also": [scope for scope, _ in left]})
    else:
        owner_path().unlink(missing_ok=True)
    return left


def _owner_record(ref: str, api_url: str, credential: str | None) -> dict:
    """What waking as `ref` just cached: an agent registrar's slot has no
    team, a person's has one."""
    if credential:
        fp = fingerprint(credential)
        teams = dict.fromkeys((None, _hinted_team(ref, api_url, fp), _choices.get_current_team()))
        slots = [cache_path(ref, api_url, fp, team) for team in teams]
    else:
        slots = [cache_path(ref, api_url, HEADER_FP, None)]
    return max(filter(None, map(read_cache, slots)), key=lambda r: str(r.get("registered_at")))


def _let_go(scope: dict) -> None:
    """Revoke this session's own key for the owner at `scope` and drop it
    from the cache, under the lock its registrations take. A 401 or 404
    means it is already gone; any other failure keeps the key."""
    ref, api_url, registrar, team_id = (scope[k] for k in SCOPE)
    slot = cache_path(ref, api_url, registrar, team_id)
    try:
        with _locked(cache_path(ref, api_url, registrar, None)):
            record = read_cache(slot) or {}
            key, key_id = record.get("api_key"), record.get("api_key_id")
            if key and key_id:
                header = {KEY_HEADER: key} if registrar == HEADER_FP else {"Authorization": f"Bearer {key}"}
                with httpx.Client(timeout=_registrar_timeout()) as client:
                    response = client.request("DELETE", f"{api_url}/api-keys/{key_id}", headers=header)
                if not response.is_success and response.status_code not in (401, 404):
                    raise SessionIdentityError(
                        f"Could not put {ref} to sleep: {_server_error(response)[0]}",
                        status_code=response.status_code,
                    )
            slot.unlink(missing_ok=True)
    except (httpx.HTTPError, OSError) as exc:
        raise SessionIdentityError(f"Could not put {ref} to sleep: {exc}") from exc


def missing_session_notice() -> str | None:
    """A warning for `chaotic mcp` to print (on stderr) when
    session_identity is auto but this process has no session id, so it
    will act with the configured key itself (a registrar's key can only
    read). None when there is nothing to say."""
    if os.environ.get(SESSION_ENV):
        return None
    try:
        if mode() != "auto":
            return None
    except SessionIdentityError as exc:
        return f"chaotic: {exc}"
    return (
        f"chaotic: session_identity is auto but {SESSION_ENV} is not set in this process, so "
        "requests use the configured key itself. A registrar's key can only read."
    )


def sessions_dir() -> Path:
    # Read at call time so a patched GLOBAL_CONFIG_DIR (tests) applies.
    return Path(_config.GLOBAL_CONFIG_DIR) / "sessions"


def cache_path(ref: str, api_url: str, registrar_fp: str, team_id: str | None) -> Path:
    """This session's slot for one (server, registrar, team). Keyed on
    all four so two profiles, registrars or servers used in one session
    each keep their own key instead of re-registering over each other
    (each registration revokes the identity's previous key, and counts
    against the registrar's hourly cap). The team matters for a person
    acting as registrar, who registers in the current team."""
    parts = (ref, api_url, registrar_fp, team_id or "")
    if is_owner(ref):
        # Two sessions on one machine never share an owner's key.
        parts += (session_tag(),)
    slot = "\n".join(parts)
    return sessions_dir() / f"{hashlib.sha256(slot.encode()).hexdigest()[:16]}.json"


def team_hint_path(ref: str, api_url: str, registrar_fp: str) -> Path:
    """Where this session remembers the team a person registrar with no
    current team registered in (CHT-1691), so a later process finds the
    session key without asking /auth/me and /teams again."""
    slot = cache_path(ref, api_url, registrar_fp, None)
    return slot.with_name(f"{slot.stem}.team.json")


def _hinted_team(ref: str, api_url: str, registrar_fp: str) -> str | None:
    record = read_cache(team_hint_path(ref, api_url, registrar_fp))
    if not record or (record.get("external_ref"), record.get("api_url"), record.get("registrar")) != (
            ref, api_url, registrar_fp):
        return None
    if _choices.env_project() and record.get("project") != _choices.env_project():
        return None  # another project may mean another team
    team_id = record.get("team_id")
    return team_id if isinstance(team_id, str) and team_id else None


def registrar_settings() -> tuple[str | None, str]:
    """The registrar credential and server URL: from the environment or
    the profile, never from a repository's `.chaotic`. A `.chaotic` that
    sets a different key or URL is an error rather than silently
    ignored: the person meant something by it."""
    glob = _config.load_global_config()
    local = _config.load_local_config()
    default_url = f"http://localhost:{_config.DEFAULT_PORT}/api"
    via_header = registrar_key_via() == "header"

    def effective(name, value):
        # Compare what each value means: an unset URL is the default one,
        # and a trailing slash names the same server.
        if name == "api_url":
            return (value or default_url).rstrip("/")
        return value

    for name, env in (("api_key", "CHAOTIC_API_KEY"), ("token", "CHAOTIC_TOKEN"), ("api_url", "CHAOTIC_API_URL")):
        if os.environ.get(env) or (via_header and name != "api_url"):
            continue
        if local.get(name) and effective(name, local.get(name)) != effective(name, glob.get(name)):
            raise SessionIdentityError(
                f"This directory's .chaotic sets its own {name}, which session_identity auto does not use: "
                f"the registrar's key and server come only from the profile or the environment. Remove "
                f"{name} from .chaotic, or set CHAOTIC_SESSION_IDENTITY=off here. {NO_FALLBACK}"
            )
    # In header mode the registrar key is the proxy's, and a key
    # configured here is not used for the session (only outside one).
    credential = None if via_header else (
        os.environ.get("CHAOTIC_API_KEY") or glob.get("api_key")
        or os.environ.get("CHAOTIC_TOKEN") or glob.get("token")
    )
    api_url = (os.environ.get("CHAOTIC_API_URL") or glob.get("api_url") or default_url).rstrip("/")
    return credential, api_url


def fingerprint(credential: str) -> str:
    """Which registrar credential a cached key came from, without storing
    the credential itself."""
    return hashlib.sha256(credential.encode()).hexdigest()[:16]


# -- the cache file ---------------------------------------------------------

def _ensure_dir() -> bool:
    """Create or check the sessions directory. False when it had to be
    tightened, so nothing already in it may be trusted."""
    d = sessions_dir()
    d.parent.mkdir(parents=True, exist_ok=True)
    try:
        d.mkdir(mode=0o700)
    except FileExistsError:
        pass
    st = os.lstat(d)
    if stat.S_ISLNK(st.st_mode) or not stat.S_ISDIR(st.st_mode):
        raise SessionIdentityError(f"{d} must be a directory, not a link or a file. {NO_FALLBACK}")
    if st.st_uid != os.getuid():
        raise SessionIdentityError(f"{d} is owned by another user. {NO_FALLBACK}")
    if st.st_mode & 0o077:
        # Others could write here until now: tighten it, and trust none
        # of what is already in it.
        os.chmod(d, 0o700)
        return False
    return True


def _dir_trusted() -> bool:
    """Is the sessions directory one we may read keys from: a real
    directory (not a link), ours, and closed to everyone else? Checked
    before every read, not only when creating it."""
    try:
        st = os.lstat(sessions_dir())
    except OSError:
        return False
    return (
        stat.S_ISDIR(st.st_mode) and not stat.S_ISLNK(st.st_mode)
        and st.st_uid == os.getuid() and not st.st_mode & 0o077
    )


def read_cache(path: Path) -> dict | None:
    """The cached record, or None when there is none or it must not be
    trusted: an untrusted directory, a symlink, anything but a regular
    file (a FIFO would block the open), another owner, readable by
    others, not JSON."""
    if not _dir_trusted():
        return None
    try:
        fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    except OSError:
        return None
    try:
        st = os.fstat(fd)
        if not stat.S_ISREG(st.st_mode) or st.st_uid != os.getuid() or st.st_mode & 0o077:
            return None
        with os.fdopen(fd, "r") as f:
            fd = None
            data = json.load(f)
    except (OSError, ValueError):
        return None
    finally:
        if fd is not None:
            os.close(fd)
    return data if isinstance(data, dict) else None


def write_cache(path: Path, record: dict) -> None:
    """Atomically replace `path` with `record`, created 0600 (never a
    window with wider permissions, never following a planted link)."""
    tmp = path.with_name(f".{path.name}.{os.getpid()}.{secrets.token_hex(4)}.tmp")
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
    try:
        with os.fdopen(fd, "w") as f:
            json.dump(record, f, indent=2)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp, path)
    except BaseException:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise


def _parse_time(value) -> datetime | None:
    if not isinstance(value, str):
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)


def same_slot(record: dict | None, ref: str, api_url: str, registrar_fp: str, team_id: str | None) -> bool:
    """Was `record` written for this very slot (belt and braces: the
    file name already hashes these)?"""
    return bool(record) and (
        record.get("external_ref"), record.get("api_url"), record.get("registrar"), record.get("team_id"),
    ) == (ref, api_url, registrar_fp, team_id)


def usable(record: dict | None, ref: str, api_url: str, registrar_fp: str, team_id: str | None) -> bool:
    if not record or not isinstance(record.get("api_key"), str) or not record["api_key"]:
        return False
    if not same_slot(record, ref, api_url, registrar_fp, team_id):
        return False
    expires = _parse_time(record.get("expires_at"))
    if record.get("expires_at") is not None and expires is None:
        return False
    return expires is None or expires - EXPIRY_MARGIN > datetime.now(timezone.utc)


@contextmanager
def _locked(path: Path):
    """A lock on one of this session's files (a slot's registrations, or
    the choice of owner): the thread lock, then an exclusive flock on
    `<cache>.lock`. The choice's is taken before a slot's, never after."""
    with _thread_lock:
        lock_path = path.with_suffix(".lock")
        fd = os.open(lock_path, os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW, 0o600)
        try:
            fcntl.flock(fd, fcntl.LOCK_EX)
            yield
        finally:
            os.close(fd)  # releases the flock


# -- registering ------------------------------------------------------------

def _server_error(response: httpx.Response) -> tuple[str, object]:
    try:
        detail = response.json().get("detail")
    except Exception:
        detail = None
    if isinstance(detail, dict):
        return detail.get("message") or str(detail), detail
    return (str(detail) if detail else f"HTTP {response.status_code}"), detail


REGISTRAR_TIMEOUT = 60.0
REGISTRAR_CONNECT_TIMEOUT = 10.0
# A monotonic time the registrar calls must end by, or None. The client
# sets it while it re-registers in the middle of a write, so the write's
# deadline is a hard wall (CHT-1957).
registrar_deadline: contextvars.ContextVar[float | None] = contextvars.ContextVar(
    "registrar_deadline", default=None,
)


def _registrar_timeout() -> httpx.Timeout:
    """60 s (not httpx's 5 s default: a registration queued behind other
    writes can take longer, and it is idempotent server-side), cut to fit
    `registrar_deadline` when one is set."""
    deadline = registrar_deadline.get()
    if deadline is None:
        return httpx.Timeout(REGISTRAR_TIMEOUT, connect=REGISTRAR_CONNECT_TIMEOUT)
    remaining = deadline - time.monotonic()
    if remaining < 1.0:
        # The write was not sent again; if an earlier attempt may have
        # landed, the client reports that instead.
        message = (
            "Session identity registration: no time left in this write's deadline, "
            f"so it was not sent. {NO_FALLBACK}"
        )
        raise SessionIdentityError(message, detail={"error_code": "write_not_sent", "message": message})
    connect = min(REGISTRAR_CONNECT_TIMEOUT, remaining / 4)
    return httpx.Timeout(min(REGISTRAR_TIMEOUT, remaining - connect), connect=connect)


def _registrar_call(method: str, url: str, credential: str | None, body: dict | None = None) -> dict:
    """One request with the registrar credential. Only this module makes
    them, and only to /auth/me, /teams and /agents/register. With no
    `credential` (header mode) it carries no Authorization, and the
    proxy's X-Chaotic-Registrar-Key is the credential."""
    headers = {"Content-Type": "application/json", "X-Chaotic-Interactive": "0"}
    if credential:
        headers["Authorization"] = f"Bearer {credential}"
    with httpx.Client(timeout=_registrar_timeout()) as client:
        response = client.request(method, url, headers=headers, json=body)
    if response.is_success:
        try:
            return response.json()
        except ValueError:
            raise SessionIdentityError(
                f"Session identity registration: the server returned a non-JSON body. {NO_FALLBACK}",
                status_code=response.status_code,
            )
    message, detail = _server_error(response)
    if response.status_code == 401 and not credential:
        message = (
            f"no usable registrar key reached the server ({message}). With {VIA_ENV}=header the "
            f"environment's proxy must add {REGISTRAR_KEY_HEADER} to requests to this server: check "
            "the network secret's host and header name, and that the key is not revoked"
        )
    elif response.status_code == 401:
        message = (
            f"the configured key was rejected ({message}); it may be revoked or its holder "
            "deactivated; check `chaotic auth set-key`"
        )
    raise SessionIdentityError(
        f"Session identity registration failed: {message.rstrip('.')}. {NO_FALLBACK}",
        status_code=response.status_code, detail=detail,
    )


def _workspace_label() -> str:
    """The git branch, or the working directory's name outside a branch."""
    try:
        branch = subprocess.run(
            ["git", "rev-parse", "--abbrev-ref", "HEAD"],
            capture_output=True, text=True, timeout=5,
        ).stdout.strip()
    except (OSError, subprocess.SubprocessError):
        branch = ""
    if branch and branch != "HEAD":
        return branch
    return Path.cwd().name or "session"


def default_name(registrar_name: str) -> str:
    """`<registrar> · <branch> · <6 random hex>`. The tail was the
    session id's first 6 characters until CHT-1869, which showed every
    teammate part of a ref only admins may see. It is random now; the
    server uses a default name only to name a new identity, so a later
    registration of the same session never changes it."""
    name = f"{registrar_name} · {_workspace_label()} · {secrets.token_hex(3)}"
    return name[:NAME_MAX]


def chosen_name() -> str | None:
    """`CHAOTIC_SESSION_NAME`, stripped, or None when unset or blank
    (CHT-1918). It goes as `default_name`, so it names a new identity
    only: an identity that exists keeps its name, and a later rename
    (`chaotic auth rename`) survives every re-registration."""
    raw = (os.environ.get(NAME_ENV) or "").strip()
    if not raw:
        return None
    if len(raw) > NAME_MAX:
        raise SessionIdentityError(f"{NAME_ENV} is longer than {NAME_MAX} characters. {NO_FALLBACK}")
    return raw


@contextmanager
def _blaming_chosen_name(chosen: str | None):
    """A registration the server refuses for its name, when that name
    came from CHAOTIC_SESSION_NAME, says so: otherwise every command
    fails with a name the person may not know where it came from."""
    try:
        yield
    except SessionIdentityError as exc:
        code = exc.detail.get("error_code") if isinstance(exc.detail, dict) else None
        if not chosen or not (code or "").startswith("name_"):
            raise
        raise SessionIdentityError(
            f"{exc} (The name {chosen!r} comes from {NAME_ENV}: choose another, or unset it.)",
            status_code=exc.status_code, detail=exc.detail,
        ) from exc


def _whoami(credential: str, api_url: str) -> dict:
    return _registrar_call("GET", f"{api_url}/auth/me", credential)


def _registrar_team(credential: str, api_url: str) -> str:
    """The person registrar's only team, asked with its own key (the
    session key is what is being registered), through the per-process
    lookup the stdio MCP server shares (CHT-1691). Several or none is an
    error that says what to run. It does not become the CLI's current
    team."""
    teams = _choices.accessible_teams(
        api_url, credential, lambda: _registrar_call("GET", f"{api_url}/teams", credential))
    if len(teams) == 1:
        return teams[0]["id"]
    if teams:
        if credential == _choices.lookup_credential():
            try:
                chosen = _choices.project_team()  # CHAOTIC_PROJECT's (CHT-2214)
            except click.ClickException as exc:
                raise SessionIdentityError(f"{exc.format_message()} {NO_FALLBACK}") from exc
            if chosen:
                return chosen
        options = ", ".join(f"{t.get('name')} ({t.get('key')})" for t in teams)
        raise SessionIdentityError(
            f"session_identity is auto but no team is selected, and the registrar is in several "
            f"teams ({options}): run `chaotic team use <key>`. {NO_FALLBACK}"
        )
    raise SessionIdentityError(
        f"session_identity is auto but no team is selected (`chaotic team use`). {NO_FALLBACK}"
    )


def _register(
    ref: str, credential: str, api_url: str, team_id: str | None, me: dict, wake: str = "renew",
    name: str | None = None, new: bool = False,
) -> dict:
    """Register `ref` with the registrar `credential` (`me` is its
    /auth/me). The label goes as `default_name`, which names a new
    identity and never renames an existing one, so a rename by hand
    survives every later registration, from any slot."""
    body: dict = {"external_ref": ref}
    if me.get("is_agent"):
        if me.get("kind") == "session" or me.get("registered_by_id"):
            raise SessionIdentityError(
                f"The configured key is the session identity {me.get('name')!r}, not a registrar. "
                f"Set the registrar's key, or turn session_identity off. {NO_FALLBACK}"
            )
        if not me.get("can_register"):
            raise SessionIdentityError(
                f"The configured key's agent {me.get('name')!r} is not a registrar. Its creator or a "
                f"team admin can make it one, signed in as themselves: "
                f"`CHAOTIC_SESSION_IDENTITY=off chaotic agent update {me.get('name')!r} --registrar` "
                f"(or Make registrar in the web app's Agents page). Or set CHAOTIC_SESSION_IDENTITY=off "
                f"to use this key as is. {NO_FALLBACK}"
            )
    else:
        # A person registers for themself, in the current team.
        if not team_id:
            raise SessionIdentityError(
                f"session_identity is auto but no team is selected (`chaotic team use`). {NO_FALLBACK}"
            )
        body["team_id"] = team_id
    chosen = None if is_owner(ref) else chosen_name()
    body["default_name"] = chosen or (
        name or owner_name(ref) if is_owner(ref) else default_name(me.get("name") or "Claude Code"))
    body.update(_owner_fields(ref, wake, new))
    with _blaming_chosen_name(chosen), _explaining_a_held_owner(ref, name):
        reg = _registrar_call("POST", f"{api_url}/agents/register", credential, body)
    agent = reg.get("agent") or {}
    if not reg.get("api_key"):
        raise SessionIdentityError(f"Session identity registration returned no key. {NO_FALLBACK}")
    return {
        "external_ref": ref,
        "api_url": api_url,
        "registrar": fingerprint(credential),
        "team_id": team_id,
        "registrar_is_agent": bool(me.get("is_agent")),
        "api_key": reg["api_key"],
        "api_key_id": reg.get("api_key_id"),
        "expires_at": reg.get("expires_at"),
        "agent_id": agent.get("id"),
        "agent_name": agent.get("name"),
        "registered_at": datetime.now(timezone.utc).isoformat(),
        **_owner_record_fields(ref, reg),
    }


def _register_via_header(
    ref: str, api_url: str, wake: str = "renew", new_name: str | None = None, new: bool = False,
) -> dict:
    """Register `ref` with the registrar key the proxy injects (CHT-1906).
    No generated default_name: without /auth/me this process does not
    know the registrar's name, and the server's own default names it.
    `CHAOTIC_SESSION_NAME` still goes as default_name (CHT-1918)."""
    body: dict = {"external_ref": ref}
    name = None if is_owner(ref) else chosen_name()
    if name:
        body["default_name"] = name
    elif is_owner(ref):
        body["default_name"] = new_name or owner_name(ref)
    body.update(_owner_fields(ref, wake, new))
    try:
        with _blaming_chosen_name(name), _explaining_a_held_owner(ref, new_name):
            reg = _registrar_call("POST", f"{api_url}/agents/register", None, body)
    except SessionIdentityError as exc:
        if exc.status_code == 422 and "team_id" in str(exc):
            # A person's key as the network secret: a person registers in
            # a team, which this mode never names.
            raise SessionIdentityError(
                f"Session identity registration failed: {VIA_ENV}=header needs an agent registrar's key "
                f"in {REGISTRAR_KEY_HEADER} (`chaotic agent create --registrar`), not a person's. {NO_FALLBACK}",
                status_code=exc.status_code, detail=exc.detail,
            ) from exc
        raise
    agent = reg.get("agent") or {}
    if not reg.get("api_key"):
        raise SessionIdentityError(f"Session identity registration returned no key. {NO_FALLBACK}")
    return {
        "external_ref": ref,
        "api_url": api_url,
        "registrar": HEADER_FP,
        "team_id": None,
        "registrar_is_agent": True,
        "api_key": reg["api_key"],
        "api_key_id": reg.get("api_key_id"),
        "expires_at": reg.get("expires_at"),
        "agent_id": agent.get("id"),
        "agent_name": agent.get("name"),
        "registered_at": datetime.now(timezone.utc).isoformat(),
        **_owner_record_fields(ref, reg),
    }


def _session_key_via_header(
    ref: str, api_url: str, failed_key: str | None, wake: str | None = None, name: str | None = None,
    new: bool = False,
) -> str:
    """`session_key` in header mode: one slot per (session, server), the
    same lock and cache rules, and no team (only an agent registrar can
    register without one, and a proxied secret is an agent's key)."""
    slot = cache_path(ref, api_url, HEADER_FP, None)
    renewing_owner = is_owner(ref) and not wake
    if renewing_owner:
        _awake_scope(ref, api_url, HEADER_FP)

    def cached(trusted=True):
        if wake:
            return None  # waking always asks the server
        record = read_cache(slot) if trusted else None
        if usable(record, ref, api_url, HEADER_FP, None) and record["api_key"] != failed_key:
            return record["api_key"]
        return None

    key = cached()
    if key:
        return key
    try:
        trusted = _ensure_dir()
        with _locked(slot):
            key = cached(trusted)
            if key:
                return key
            if renewing_owner:
                _awake_scope(ref, api_url, HEADER_FP)  # `chaotic sleep` may have had the lock
                _refuse_if_replaced(read_cache(slot) if trusted else None, ref, failed_key)
            record = _register_via_header(ref, api_url, wake or "renew", name, new)
            write_cache(slot, record)
            return record["api_key"]
    except OSError as exc:
        raise SessionIdentityError(
            f"Session identity: cannot use the key cache ({exc}). {NO_FALLBACK}"
        ) from exc


def session_key(
    ref: str, credential: str | None, api_url: str, *, failed_key: str | None = None, wake: str | None = None,
    name: str | None = None, new: bool = False,
) -> str:
    """The key to send for this session. With `failed_key` (the key a 401
    just refused), a cached key equal to it is not used: another process
    may already have replaced it, otherwise this one registers again.

    `wake` (`if_asleep` or `take_over`, from `chaotic wake`) skips the
    cache and asks the server for the owner `ref`. Without it an owner is
    only ever renewed, which the server refuses once another session has
    woken as it: a replaced session stops here rather than taking it back.
    Its slot is the one it woke in, whatever the current team is now.

    Slots: an agent registrar registers in its own team whatever the
    local current team is, so its slot leaves the team out (otherwise
    every `team use` or `.chaotic` change would register the same
    identity again and revoke the other slot's key). A person registers
    in the current team, so theirs includes it. Which one applies is
    known from the cache, or from /auth/me when registering."""
    if not credential and registrar_key_via() == "header":
        return _session_key_via_header(ref, api_url, failed_key, wake, name, new)
    if not credential:
        raise SessionIdentityError(
            "session_identity is auto but no registrar key is configured "
            f"(`chaotic auth set-key`, or CHAOTIC_API_KEY; or {VIA_ENV}=header when a proxy "
            f"supplies it as {REGISTRAR_KEY_HEADER})."
        )
    fp = fingerprint(credential)
    hint_path = team_hint_path(ref, api_url, fp)
    # No current team: a person registrar's only team (an agent
    # registrar's slot has no team anyway), from this process's lookup
    # memo, else, only to FIND a cached key, the team this session
    # remembered (CHT-1691). Neither is trusted after a refused key, which
    # may be a team the person has left: the memo is forgotten and the
    # teams are listed again.
    renewing_owner = is_owner(ref) and not wake
    awake_team = _awake_scope(ref, api_url, fp)["team_id"] if renewing_owner else None
    configured_team = awake_team or _choices.get_current_team()
    if (not awake_team and configured_team and configured_team == _choices.process_team(api_url, credential)
            and _choices.configured_team() != configured_team):
        # The stdio MCP server's default: the key's only team, a lookup
        # result like the memo. A team chosen with `team use` is never
        # one, even when it is the same team (re-review L1).
        configured_team = None
    if failed_key and not configured_team:
        _choices.forget_only_team(api_url, credential)
    memo_team = None if configured_team or failed_key else _choices.known_only_team(api_url, credential)
    team_id = configured_team or memo_team or (None if failed_key else _hinted_team(ref, api_url, fp))
    agent_slot = cache_path(ref, api_url, fp, None)

    def person_slot():
        return cache_path(ref, api_url, fp, team_id) if team_id else None

    def cached(trusted=True):
        if not trusted or wake:
            return None
        record = read_cache(agent_slot)
        if usable(record, ref, api_url, fp, None) and record["api_key"] != failed_key:
            return record["api_key"]
        path = person_slot()
        record = read_cache(path) if path else None
        if usable(record, ref, api_url, fp, team_id) and record["api_key"] != failed_key:
            return record["api_key"]
        return None

    key = cached()
    if key:
        return key
    try:
        trusted = _ensure_dir()
        # One lock per (session, server, registrar), whichever slot it
        # ends up in: a registrar's registrations for this ref queue.
        with _locked(agent_slot):
            key = cached(trusted)
            if key:
                return key
            if renewing_owner:
                _awake_scope(ref, api_url, fp)  # `chaotic sleep` may have had the lock
                _refuse_if_replaced(read_cache(person_slot() if awake_team else agent_slot), ref, failed_key)
            # No usable key: the remembered team was only a pointer to one.
            # Register in the configured team, or the one the teams list
            # says now (review M1: a stale hint must not pick the team).
            team_id = configured_team or memo_team
            me = _whoami(credential, api_url)
            if not me.get("is_agent") and not configured_team:
                if not team_id:
                    # A person registers in a team; with none selected, its
                    # only one (CHT-1687). Its key may already be cached there.
                    team_id = _registrar_team(credential, api_url)
                # Remember it for this session's later processes, whether
                # it came from the lookup or the memo (review L1). Written
                # before the key lookup and the registration on purpose:
                # the team is right whether or not they succeed, and a
                # refused registration removes it again below.
                write_cache(hint_path, {
                    "external_ref": ref, "api_url": api_url, "registrar": fp, "team_id": team_id,
                    "project": _choices.env_project(),  # what may have chosen it (CHT-2214)
                })
                key = cached(trusted)
                if key:
                    return key
            slot_team = None if me.get("is_agent") else team_id
            try:
                new_record = _register(ref, credential, api_url, slot_team, me, wake or "renew", name, new)
            except SessionIdentityError as exc:
                definitive = exc.status_code is not None and 400 <= exc.status_code < 500 and exc.status_code != 429
                if definitive and slot_team and not configured_team:
                    # Refused (a 4xx; not a 5xx, a 429 or a network error,
                    # which say nothing about the team) in a team that was
                    # not chosen by hand: neither the session nor this
                    # process should go back to it.
                    hint_path.unlink(missing_ok=True)
                    _choices.forget_only_team(api_url, credential)
                raise
            write_cache(cache_path(ref, api_url, fp, slot_team), new_record)
            return new_record["api_key"]
    except OSError as exc:
        raise SessionIdentityError(
            f"Session identity: cannot use the key cache ({exc}). {NO_FALLBACK}"
        ) from exc
