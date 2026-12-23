"""A request writes nothing before somebody has been asked (CHT-2467).

``app.auth.authorize`` says whether a request may do what it is about to
do. This makes forgetting to ask it an error, in the one place every write
goes through: Oxyde's two ``execute`` methods, one for a connection and one
for a transaction. While a request is served, a write is refused unless

* ``authorize`` (or ``refuse_by_policy``, for a write whose one action
  carries no condition) has said yes to something in this request, or
* the code around it says it is the server's own work, and why:
  ``system_work("a claim whose time ran out")``. Signing in, for one, comes
  before there is anybody to ask about, and some reads tidy up.

It cannot tell whether the right question was asked, only that one was:
the tests of each module's writes are for that. A refusal is a bug in this
server, so it is a 500 and no write.

The bug matters only to a credential whose policy limits it. One that may
do everything today's keys can, and a request with no credential at all,
would have been told yes: refusing those would break what works over a
question nobody needed. So for them it logs an error, and the write goes
ahead. The tests set ``STRICT``, which refuses them too.

Outside a request (startup, a script, a sweep started by the server) there
is nothing to ask, and nothing is checked. A task that a request starts
belongs to that request.
"""
import contextlib
import functools
import logging
import re
from collections.abc import Callable
from contextvars import ContextVar

from oxyde.db import pool, transaction

logger = logging.getLogger(__name__)

STRICT = False

# While a request is served: whether it has asked yet, and whether its
# credential is limited by its policy.
_request: ContextVar[tuple[Callable[[], bool], Callable[[], bool]] | None] = ContextVar("write_guard_request", default=None)
_system_work: ContextVar[str | None] = ContextVar("write_guard_system_work", default=None)

_READS = re.compile(r"\s*(SELECT|PRAGMA|EXPLAIN)\b", re.IGNORECASE)
_READ_WITH = re.compile(r"\s*WITH\b(?!.*\b(INSERT|UPDATE|DELETE|REPLACE)\b)", re.IGNORECASE | re.DOTALL)


class UnauthorizedWrite(RuntimeError):
    """A request reached a write without asking whether it may."""


@contextlib.contextmanager
def serving(asked: Callable[[], bool], limited: Callable[[], bool]):
    """Hold the writes made in here to ``asked()``; ``limited()`` says
    whether a policy could have said no."""
    token = _request.set((asked, limited))
    try:
        yield
    finally:
        _request.reset(token)


class system_work:  # noqa: N801 -- reads as a statement
    """``with system_work(why):``, or a decorator on an async function: the
    writes in it are the server's own, whoever's request it is.
    ``tests/test_write_guard.py`` lists every use.

    It lasts as long as the block, with two edges. A task started in it
    keeps it to its end. What it leaves for after the commit runs when the
    outermost transaction commits: outside it, if that was opened outside."""

    def __init__(self, why: str):
        self._why = why

    def __enter__(self) -> None:
        self._token = _system_work.set(self._why)

    def __exit__(self, *exc) -> None:
        _system_work.reset(self._token)

    def __call__(self, fn):
        @functools.wraps(fn)
        async def wrapper(*args, **kwargs):
            with system_work(self._why):
                return await fn(*args, **kwargs)
        return wrapper


def is_write(ir: dict) -> bool:
    """Whether Oxyde's query ``ir`` may change a row. Raw SQL that is not
    plainly a read counts as a write."""
    if ir.get("op") != "raw":
        return ir.get("op") != "select"
    return not (_READS.match(ir["sql"]) or _READ_WITH.match(ir["sql"]))


def check(ir: dict) -> None:
    request = _request.get()
    if request is None or _system_work.get() is not None or not is_write(ir):
        return
    asked, limited = request
    if asked():
        return
    what = ir["sql"].strip()[:80] if ir.get("op") == "raw" else f"{ir['op']} {ir.get('table')}"
    message = (
        f"a request got to a write before anything asked whether it may ({what}): call "
        "app.auth.authorize.authorize() first, or say whose work it is with system_work()"
    )
    # Logged either way: some callers carry on past an error, and then
    # nobody would hear that a write was lost.
    logger.error(message, stack_info=True)
    if STRICT or limited():
        raise UnauthorizedWrite(message)


def _guarded(execute):
    @functools.wraps(execute)
    async def guarded(self, ir):
        check(ir)
        return await execute(self, ir)
    guarded.write_guard = True
    return guarded


def install() -> None:
    """Put ``check`` in front of both ``execute`` methods, once."""
    for cls in (pool.AsyncDatabase, transaction.AsyncTransaction):
        if not hasattr(cls.execute, "write_guard"):
            cls.execute = _guarded(cls.execute)
