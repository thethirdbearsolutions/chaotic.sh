"""No test reaches a server it did not start itself (CHT-2413), or writes
the ``.chaotic`` of the checkout it runs from (CHT-2370).

A CLI test that forgot to mock a call used to send it to whatever server
and key the machine is set up for, so it could write to a real team's
tickets. This refuses the connection below every library, as an audit
hook: Python has no way to remove one, so no fixture, patch or import
order undoes it. conftest.py installs it for the test process (forked
workers keep it), and sitecustomize.py beside this file for every Python
that a test starts. A Python told to ignore PYTHONPATH, by a flag or by an
environment without it, would run unguarded, so it is not started at all,
unless a test puts that very interpreter in ``may_run_alone``.

The one address allowed is one this process has bound: a test's own
server, which it therefore runs in its own process, in a thread or an
event loop. Not localhost in general, where a developer's real server may
be. Unix sockets are left alone: the CLI speaks no HTTP over them.

A refused call looks to the code under test like a server that is down,
which much of the CLI is written to shrug off. So each is also written to
a file, which child processes share, and conftest.py fails the test that
made it.

The checkout's ``.chaotic`` is a developer's own, and git ignores it, so
nothing else would show that a test wrote it; a broken one fails every
later test that reads it. Refusing the write here, not comparing the file
before and after, blames the right test when several run at once, and
leaves alone what the developer changes meanwhile. Opening it to write,
making, renaming and removing it are what the CLI could do; links to it,
chmod and truncate by name are not covered.

Programs that are not Python (git, uv, curl) are outside it.
"""
import errno
import json
import os
import re
import socket
import sys
import threading
import weakref

LOG_ENV = "CLI_TESTS_NETWORK_GUARD_LOG"
_HERE = os.path.dirname(os.path.abspath(__file__))
_PYTHON = re.compile(r"python[0-9.]*(\.exe)?$|pythonw?$", re.IGNORECASE)
_ANY = {"0.0.0.0", "::"}
# cli/tests, cli and the checkout itself.
_CHECKOUT_CONFIGS = {
    os.path.join(os.path.realpath(os.path.join(_HERE, *up)), ".chaotic")
    for up in ([".."], ["..", ".."], ["..", "..", ".."])
}
_WRITES = os.O_WRONLY | os.O_RDWR | os.O_CREAT | os.O_TRUNC

# Interpreters a test may start without the guard, because what they run is
# known and speaks to nobody. Through monkeypatch, for that test only.
may_run_alone: "frozenset[str]" = frozenset()

_log = os.environ.get(LOG_ENV)
_bound: "weakref.WeakSet[socket.socket]" = weakref.WeakSet()
_installed = False


def take() -> "list[dict]":
    """What was refused since the last time, here and in every child."""
    try:
        if not os.path.getsize(_log):
            return []
        with open(_log, "r+") as f:
            tried = [json.loads(line) for line in f]
            f.truncate(0)
        return tried
    except OSError:
        return []


def _refuse(what: str, checkout: bool = False) -> str:
    thread = threading.current_thread()
    record = {
        "what": what,
        "thread": None if thread is threading.main_thread() else thread.name,
        "pid": os.getpid(),
        "checkout": checkout,
    }
    with open(_log, "a") as f:
        f.write(json.dumps(record) + "\n")
    return f"blocked by cli/tests/network_guard: a test tried to {what}"


def _is_own(sock, address) -> bool:
    host, port = address[0], address[1]
    if host == "localhost":
        host = "::1" if sock.family == socket.AF_INET6 else "127.0.0.1"
    for mine in list(_bound):
        try:
            name = mine.getsockname()
            if mine.type != sock.type or name[1] != port:
                continue
        except OSError:  # closed since
            continue
        if name[0] == host or (name[0] in _ANY and host in ("127.0.0.1", "::1")):
            return True
    return False


def _unguarded_python(argv, env) -> "str | None":
    """Why the program `argv` would be a Python without this guard."""
    if isinstance(argv, (str, bytes)) or not argv:
        return None  # a shell line: out of reach, like any other program
    argv = [os.fsdecode(a) for a in argv]
    if not _PYTHON.search(os.path.basename(argv[0])) or argv[0] in may_run_alone:
        return None
    for arg in argv[1:]:
        if not arg.startswith("-") or arg == "-" or arg.startswith("--"):
            break
        flags = arg[1:]
        ends = min((flags.index(c) for c in "cmWX" if c in flags), default=len(flags))
        ignored = set(flags[:ends]) & set("IES")
        if ignored:
            return f"-{sorted(ignored)[0]}"
        if set("cm") & set(flags):
            break
    if env is not None:
        env = {os.fsdecode(k): os.fsdecode(v) for k, v in _pairs(env)}
        if _HERE not in env.get("PYTHONPATH", "").split(os.pathsep) or LOG_ENV not in env:
            return "an environment without the guard's PYTHONPATH"
    return None


def _pairs(env):
    if hasattr(env, "items"):
        return env.items()
    return [os.fsencode(e).split(b"=", 1) for e in env]


def _is_checkout_config(path) -> bool:
    if not isinstance(path, (str, bytes)):  # an open file's number
        return False
    path = os.fsdecode(path)
    if os.path.basename(path) != ".chaotic":  # first: this sees every file opened
        return False
    try:
        folder = os.path.realpath(os.path.dirname(path) or os.curdir)
    except OSError:  # relative to a working folder deleted since
        return False
    return os.path.join(folder, ".chaotic") in _CHECKOUT_CONFIGS


def _file(event: str, args: tuple) -> None:
    if event == "open":
        changed = [(args[0], -1)] if args[2] & _WRITES else []
    elif event == "os.rename":  # changes both ends
        changed = [(args[0], args[2]), (args[1], args[3])]
    else:  # os.remove has (path, dir_fd), os.mkdir (path, mode, dir_fd)
        changed = [(args[0], args[-1])]
    for path, dir_fd in changed:
        # Named from another folder: rmtree at work in a temporary one.
        if dir_fd != -1 and not os.path.isabs(path):
            continue
        if _is_checkout_config(path):
            raise PermissionError(errno.EPERM, _refuse(f"change {os.path.abspath(os.fsdecode(path))}", checkout=True))


def _hook(event: str, args: tuple) -> None:
    if event.startswith("socket."):
        _socket(event, args)
    elif event in ("open", "os.rename", "os.remove", "os.mkdir"):
        _file(event, args)
    elif event in ("subprocess.Popen", "os.posix_spawn", "os.exec"):
        argv, env = (args[1], args[3]) if event == "subprocess.Popen" else (args[1], args[2])
        why = _unguarded_python(argv, env)
        if why:
            raise PermissionError(errno.EPERM, _refuse(f"start a Python with {why}, out of the guard's reach"))


def _socket(event: str, args: tuple) -> None:
    if event == "socket.bind":
        _bound.add(args[0])
    elif event in ("socket.connect", "socket.sendto", "socket.sendmsg"):
        sock, address = args[0], args[1]
        if (sock.family in (socket.AF_INET, socket.AF_INET6)
                and address is not None and not _is_own(sock, address)):
            raise ConnectionRefusedError(errno.ECONNREFUSED, _refuse(f"connect to {address[0]}:{address[1]}"))
    elif event in ("socket.getaddrinfo", "socket.gethostbyname"):
        host = args[0].decode() if isinstance(args[0], bytes) else args[0]
        # A bare address asks no name server, and connecting to it is
        # refused above.
        if host and host != "localhost" and not _is_ip(host):
            raise socket.gaierror(socket.EAI_NONAME, _refuse(f"look up {host}"))


def _is_ip(host: str) -> bool:
    for family in (socket.AF_INET, socket.AF_INET6):
        try:
            socket.inet_pton(family, host)
            return True
        except OSError:
            pass
    return False


def install(log: "str | None" = None) -> None:
    """In the test process with the file to write to; the Pythons it starts
    are told by the environment."""
    global _installed, _log
    if log:
        _log = os.environ[LOG_ENV] = log
    if not _installed:
        _installed = True
        sys.addaudithook(_hook)
