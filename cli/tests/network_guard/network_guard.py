"""No test reaches a server it did not start itself (CHT-2413).

A CLI test that forgot to mock a call used to send it to whatever server
and key the machine is set up for, so it could write to a real team's
tickets. This refuses the connection below every library, as an audit
hook: Python has no way to remove one, so no fixture, patch or import
order undoes it. conftest.py installs it for the test process (forked
workers keep it), and sitecustomize.py beside this file for every Python
that a test starts.

The one address allowed is a port this process has bound: a test's own
server. Not localhost in general, where a developer's real server may be.

A refused call looks to the code under test like a server that is down,
which much of the CLI is written to shrug off, so each is also kept in
``attempts``, and conftest.py fails the test that made it.

Programs that are not Python (git, uv) are outside it.
"""
import errno
import socket
import sys
import weakref

LOOPBACK = {"127.0.0.1", "::1", "localhost"}

attempts: list[str] = []
_bound: "weakref.WeakSet[socket.socket]" = weakref.WeakSet()
_installed = False


def _is_own(address) -> bool:
    if not isinstance(address, tuple):
        return True  # a unix socket: no network
    host, port = address[0], address[1]
    if host not in LOOPBACK:
        return False
    for sock in list(_bound):
        try:
            name = sock.getsockname()
        except OSError:  # closed since
            continue
        if isinstance(name, tuple) and name[1] == port:
            return True
    return False


def _refuse(what: str) -> str:
    attempts.append(what)
    return f"blocked by cli/tests/network_guard: a test tried to {what}"


def _hook(event: str, args: tuple) -> None:
    if not event.startswith("socket."):
        return
    if event == "socket.bind":
        _bound.add(args[0])
    elif event in ("socket.connect", "socket.sendto", "socket.sendmsg"):
        address = args[1]
        if address is not None and not _is_own(address):
            raise ConnectionRefusedError(errno.ECONNREFUSED, _refuse(f"connect to {address[0]}:{address[1]}"))
    elif event in ("socket.getaddrinfo", "socket.gethostbyname"):
        host = args[0].decode() if isinstance(args[0], bytes) else args[0]
        # A bare address asks no name server, and connecting to it is
        # refused above.
        if host and host not in LOOPBACK and not _is_ip(host):
            raise socket.gaierror(socket.EAI_NONAME, _refuse(f"look up {host}"))


def _is_ip(host: str) -> bool:
    for family in (socket.AF_INET, socket.AF_INET6):
        try:
            socket.inet_pton(family, host)
            return True
        except OSError:
            pass
    return False


def install() -> None:
    global _installed
    if not _installed:
        _installed = True
        sys.addaudithook(_hook)
