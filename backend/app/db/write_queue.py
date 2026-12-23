"""One line for everyone who writes to SQLite (CHT-1411, CHT-1975).

SQLite has one writer at a time, and two ways of making a second one
suffer:

* A transaction that begins with a read cannot wait for the writer. Once
  anyone else has committed, its first write fails at once
  (SQLITE_BUSY_SNAPSHOT, code 517), whatever ``busy_timeout`` says.
  Oxyde begins every transaction that way (a deferred ``BEGIN``, with no
  setting for another).
* One that can wait does so by sleeping and trying again, up to 100 ms
  between tries, in no order. Under steady writing the lock is idle
  while everyone sleeps, a newcomer overtakes the one who has waited
  longest, and an unlucky one runs out of time. Each also holds one of
  the pool's few connections while it sleeps.

So writers wait here first, in the order they came, holding nothing:
``app.db.transactions.atomic()`` for a whole transaction (which then
takes SQLite's own write lock as its first statement, so whatever it
reads is current and stays so), and ``AsyncDatabase.execute`` for a
single writing statement outside one (``app.oxyde_db`` patches it).
Readers never wait: WAL gives them the last commit.

The line is this process's, and the server is one process. Another
process that writes the file (a backup, ``oxyde migrate``) still meets
SQLite's lock and its ``busy_timeout``, on both sides.

A writer that has waited ``MAX_WAIT_SECONDS`` gives up with
``WriterBusy``, having written nothing, and so does one that another
process kept waiting past the ``busy_timeout``: a 503 ``server_busy``
with Retry-After (``idempotency_busy`` on a keyed write). Bookkeeping
that can wait for another day asks ``idle()`` first, and clean-up that
someone is waiting for goes ``ahead()`` of the line.

Do not wait, inside a transaction, for another task that writes: that
task stands in line behind the transaction that is waiting for it.
"""
from __future__ import annotations

import asyncio
import re
from collections import deque
from collections.abc import Iterator
from contextlib import contextmanager
from contextvars import ContextVar
from weakref import WeakKeyDictionary

from oxyde import ManagerError
from oxyde.db.registry import get_connection

# SYNC_SAFETY_LAG (app/api/inbox.py) counts on this: change them together.
MAX_WAIT_SECONDS = 15.0

RETRY_AFTER_SECONDS = 1
# What a caller is told. A route may commit more than once, so "nothing
# was done" is not ours to promise.
BUSY_DETAIL = {
    "error_code": "server_busy",
    "message": "The server is busy with other writes, and this one may not have been done, or not all of it. "
    "Check what it left, then try again.",
}


class WriterBusy(ManagerError):
    """This write could not get its turn. It wrote nothing. A ManagerError
    because Oxyde's ``create()`` turns anything else into one, which would
    lose what this says."""


# SQLITE_BUSY and SQLITE_LOCKED with their extended codes, as the driver
# words them. Not any text with "busy" in it.
_BUSY = re.compile(r"database (table )?is locked|\(code: (5|6|261|262|517|773)\)", re.IGNORECASE)


def is_busy(exc: BaseException) -> bool:
    """Whether ``exc`` is a write refused because of another writer: ours,
    or SQLite's own error, which Oxyde raises as a plain RuntimeError from
    some calls and wrapped in its ManagerError from others."""
    return isinstance(exc, WriterBusy) or _BUSY.search(str(exc)) is not None


class _Line:
    """A lock handed from each holder straight to the next in line."""

    def __init__(self) -> None:
        self.held = False
        self.waiting: deque[asyncio.Future] = deque()
        self.first: deque[asyncio.Future] = deque()  # served before `waiting`

    async def acquire(self, ahead: bool) -> None:
        if not self.held:  # then nobody waits either: release() hands it on
            self.held = True
            return
        place = asyncio.get_running_loop().create_future()
        line = self.first if ahead else self.waiting
        line.append(place)
        try:
            await place
        except BaseException:
            if place.done() and not place.cancelled():
                self.release()  # it was just handed to us
            elif place in line:  # release() may have dropped it already
                line.remove(place)
            raise

    def release(self) -> None:
        while line := self.first or self.waiting:
            place = line.popleft()
            if not place.done():
                place.set_result(None)
                return
        self.held = False


# One per event loop: futures belong to one (tests run several).
_lines: WeakKeyDictionary[asyncio.AbstractEventLoop, _Line] = WeakKeyDictionary()
_ahead: ContextVar[bool] = ContextVar("write_queue_ahead", default=False)


def _line() -> _Line:
    return _lines.setdefault(asyncio.get_running_loop(), _Line())


def idle() -> bool:
    """Nobody is writing or waiting to. For a write that a later request
    can do as well, and that nobody should wait for."""
    return not _line().held


@contextmanager
def ahead() -> Iterator[None]:
    """Turns taken in here (and in tasks started in here) go to the front
    of the line: they wait for the writer there is, not for the rest."""
    token = _ahead.set(True)
    try:
        yield
    finally:
        _ahead.reset(token)


async def is_sqlite() -> bool:
    return (await get_connection("default")).url.startswith("sqlite")


class turn:  # noqa: N801 -- used like atomic
    """``async with turn():`` this task's turn to write. ``wait`` is how
    long to stand in line for it, ``MAX_WAIT_SECONDS`` by default."""

    def __init__(self, wait: float | None = None) -> None:
        self._wait = wait

    async def __aenter__(self) -> None:
        self._held = _line()
        wait = MAX_WAIT_SECONDS if self._wait is None else self._wait
        try:
            async with asyncio.timeout(wait):
                await self._held.acquire(_ahead.get())
        except TimeoutError:
            raise WriterBusy(f"waited {wait:g} s for other writes") from None

    async def __aexit__(self, *exc) -> None:
        self._held.release()


@contextmanager
def busy_as_writer_busy() -> Iterator[None]:
    """SQLite's own busy error (another process has the database) as
    ``WriterBusy``."""
    try:
        yield
    except WriterBusy:
        raise
    except Exception as exc:
        if is_busy(exc):
            raise WriterBusy(f"another process is writing: {exc}") from exc
        raise


_READS = re.compile(r"\s*(SELECT|PRAGMA|EXPLAIN|VALUES)\b", re.IGNORECASE)
_WITH = re.compile(r"\s*WITH\b", re.IGNORECASE)
_WRITE_VERBS = re.compile(r"\b(INSERT|UPDATE|DELETE|REPLACE)\b", re.IGNORECASE)


def writes(ir: dict) -> bool:
    """Whether an Oxyde statement writes. Raw SQL does unless it plainly
    reads: a ``WITH`` does so when no writing verb is anywhere in it."""
    if ir.get("op") != "raw":
        return ir.get("op") != "select"
    sql = ir.get("sql") or ""
    if _WITH.match(sql):
        return _WRITE_VERBS.search(sql) is not None
    return _READS.match(sql) is None
