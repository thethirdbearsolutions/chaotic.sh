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
``WriterBusy``, having written nothing: a 503 ``server_busy`` with
Retry-After (``idempotency_busy`` on a keyed write).

Do not wait, inside a transaction, for another task that writes: that
task stands in line behind the transaction that is waiting for it.
"""
from __future__ import annotations

import asyncio
import re
from weakref import WeakKeyDictionary

from oxyde.db.registry import get_connection

# With busy_timeout (5 s) on top, this must stay well inside
# SYNC_SAFETY_LAG (app/api/inbox.py), which reasons from how long a write
# can sit between stamping updated_at and committing.
MAX_WAIT_SECONDS = 15.0

RETRY_AFTER_SECONDS = 1
# What a caller is told. A route may commit more than once, so "nothing
# was done" is not ours to promise.
BUSY_DETAIL = {
    "error_code": "server_busy",
    "message": "The server is busy with other writes, and this one may not have been done, or not all of it. "
    "Check what it left, then try again.",
}


class WriterBusy(RuntimeError):
    """The wait in line ran out. Nothing was written. Its text is one
    ``is_sqlite_busy`` recognises."""

    def __init__(self) -> None:
        super().__init__(f"database is locked: other writes took more than {MAX_WAIT_SECONDS:g} s")


# asyncio.Lock wakes its waiters first come, first served. One per event
# loop, as a lock cannot be shared between them (tests run several).
_locks: WeakKeyDictionary[asyncio.AbstractEventLoop, asyncio.Lock] = WeakKeyDictionary()


def _lock() -> asyncio.Lock:
    return _locks.setdefault(asyncio.get_running_loop(), asyncio.Lock())


async def is_sqlite() -> bool:
    return (await get_connection("default")).url.startswith("sqlite")


class turn:  # noqa: N801 -- used like atomic
    """``async with turn():`` this task's turn to write."""

    async def __aenter__(self) -> None:
        self._held = _lock()
        try:
            async with asyncio.timeout(MAX_WAIT_SECONDS):
                await self._held.acquire()
        except TimeoutError:
            raise WriterBusy() from None

    async def __aexit__(self, *exc) -> None:
        self._held.release()


_READS = re.compile(r"\s*(SELECT|PRAGMA|EXPLAIN|VALUES)\b", re.IGNORECASE)


def writes(ir: dict) -> bool:
    """Whether an Oxyde statement writes. Raw SQL does unless it plainly
    reads; a ``WITH`` counts as writing, which costs it a wait at most."""
    if ir.get("op") == "raw":
        return _READS.match(ir.get("sql") or "") is None
    return ir.get("op") != "select"
