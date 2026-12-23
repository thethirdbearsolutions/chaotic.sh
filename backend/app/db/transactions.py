"""Transactions with on-commit callbacks (CHT-1605).

Oxyde's ``atomic()`` has no on-commit hook, and a side effect that
leaves the process (a push notification, a socket close) must not run
for a write that may still roll back, nor be lost when the write
commits. Every transaction in ``app`` is opened with this module's
``atomic()`` (``tests/test_transactions.py`` keeps it that way), a
wrapper that holds what was registered inside it:

* ``on_commit(callback)``: run ``callback()`` once the outermost
  transaction has committed. Outside any transaction it runs at once.
* ``defer(callback, on_drop)``: ``on_commit`` for code that cannot
  await; ``on_drop()`` runs if the callback never will (CHT-1673).
* ``on_commit_collect(key, item, flush)``: gather ``item`` under ``key``
  and, after the commit, call ``flush(items)`` once for the whole
  transaction, so a writer called a hundred times in one transaction
  costs one dispatch.

Nothing registered runs when the transaction rolls back, or when it is
marked for rollback (``set_rollback``). What was registered inside a
nested ``atomic()`` (a savepoint) that exits with an exception is
dropped with the savepoint; what was registered in one that succeeds
waits for the outermost commit. Callbacks run in the order registered
(a ``flush`` at the place of its key's first item), after the commit
has returned; each runs on its own, and one that raises is logged and
cannot fail the request, whose write has already committed. A callback
that has slow work to do schedules it. The committing task waits for
them, but they run in a task of their own, shielded from its
cancellation: a request cancelled while they run (a client gone), or
while the commit itself does (CHT-2389), is still cancelled, and the
callbacks it has not reached still run, since what they report has
committed (CHT-1632).

Registering inside a transaction opened with Oxyde's own ``atomic()``
raises RuntimeError: the callback could neither run now (the write is
not committed) nor later (nothing would call it). A task that does not
own the transaction (one created inside it) is outside it, as it is for
Oxyde, so its callbacks run at once.

On SQLite a transaction is a writer from its first moment (CHT-1411): it
waits its turn in ``app.db.write_queue`` and then takes the database's
write lock, before anything inside it runs. So what it reads cannot
change under it, its writes cannot fail for having read first, and the
next writer starts when it has committed, before its callbacks run. Keep
slow work, and reads that need no transaction, outside.
"""
from __future__ import annotations

import asyncio
import logging
from collections.abc import Awaitable, Callable, Coroutine, Hashable
from contextvars import ContextVar
from datetime import timedelta
from typing import Any

from oxyde import atomic as _oxyde_atomic
from oxyde import execute_raw
from oxyde.db.transaction import get_active_transaction

from app.db import write_guard, write_queue

logger = logging.getLogger(__name__)

Callback = Callable[[], Awaitable[None]]
Flush = Callable[[list], Awaitable[None]]


class _Frame:
    """What the outermost transaction of one task has registered."""

    __slots__ = ("task", "events", "rollback", "writer")

    def __init__(self) -> None:
        self.task = asyncio.current_task()
        # ("call", callback, on_drop) or ("item", key, (flush, item)), in
        # order; on_drop is None unless the callback came through defer().
        self.events: list[tuple[str, Any, Any]] = []
        self.rollback = False
        # Whether the transaction holds SQLite's writer lock.
        self.writer = False


_frame: ContextVar[_Frame | None] = ContextVar("app_transaction_frame", default=None)


def _current() -> _Frame | None:
    frame = _frame.get()
    return frame if frame is not None and frame.task is asyncio.current_task() else None


def _unhooked() -> RuntimeError:
    return RuntimeError(
        "an on-commit callback was registered inside oxyde.atomic(); "
        "open the transaction with app.db.transactions.atomic() (CHT-1605)"
    )


class atomic:  # noqa: N801 -- a drop-in for oxyde.atomic
    """``oxyde.atomic()`` that runs on-commit callbacks (module docstring).
    ``wait`` is how long to stand in line to write (``write_queue.turn``)."""

    def __init__(self, *, timeout: float | int | timedelta | None = None, wait: float | None = None):
        self._wait = wait
        self._inner = _oxyde_atomic(timeout=timeout)
        self._frame: _Frame | None = None
        self._token = None
        self._mark: int | None = None
        self._turn: write_queue.turn | None = None

    async def __aenter__(self) -> "atomic":
        outer = _current()
        if outer is None and get_active_transaction() is not None:
            raise _unhooked()
        if outer is None:
            await self._begin()
        else:
            await self._inner.__aenter__()
        if outer is None:
            self._frame = _Frame()
            self._frame.writer = self._turn is not None
            self._token = _frame.set(self._frame)
        else:
            self._frame, self._mark = outer, len(outer.events)
        return self

    async def _begin(self) -> None:
        """Begin the outermost transaction, as SQLite's writer."""
        if not await write_queue.is_sqlite():
            await self._inner.__aenter__()
            return
        turn = write_queue.turn(self._wait)
        await turn.__aenter__()
        try:
            await self._inner.__aenter__()
            try:
                # A write that changes nothing: BEGIN IMMEDIATE, which
                # Oxyde cannot say.
                with write_queue.busy_as_writer_busy():
                    with write_guard.system_work("taking the writer lock"):
                        # raw: a write that changes nothing, to take SQLite's writer lock
                        await execute_raw("UPDATE users SET id = id WHERE 0")
            except BaseException as exc:
                await self._inner.__aexit__(type(exc), exc, exc.__traceback__)
                raise
        except BaseException:
            await turn.__aexit__()
            raise
        self._turn = turn

    async def __aexit__(self, exc_type, exc, tb) -> bool:
        frame = self._frame
        if self._mark is not None:  # a savepoint
            try:
                await self._inner.__aexit__(exc_type, exc, tb)
            finally:
                if exc_type is not None:
                    _dropped(frame.events[self._mark:])
                    del frame.events[self._mark:]
            return False
        ending = asyncio.get_running_loop().create_future()
        _ending.add(ending)
        try:
            await self._end(frame, exc_type, exc, tb)
        finally:
            _ending.discard(ending)
            if not ending.done():  # cancelled by a drain that stopped waiting
                ending.set_result(None)
        if exc_type is None and not frame.rollback:
            if frame.events:
                await _dispatch(frame.events)
        else:
            _dropped(frame.events)
        return False

    async def _end(self, frame: _Frame, exc_type, exc, tb) -> None:
        """Commit or roll back the outermost transaction."""
        cancelled: BaseException | None = None
        try:
            await self._inner.__aexit__(exc_type, exc, tb)
        except BaseException as failed:
            if not getattr(failed, "committed", False):
                # The commit or the rollback itself failed: nothing registered
                # will run (PR #620 review, finding 2).
                _dropped(frame.events)
                raise
            # Cancelled during a commit that landed all the same
            # (app.oxyde_fixes.cancelled_transaction, CHT-2389).
            cancelled = failed
        finally:
            try:
                _frame.reset(self._token)
            finally:  # never kept: every later write would wait for it
                if self._turn is not None:
                    await self._turn.__aexit__()
        if cancelled is not None:
            if frame.events:
                _detach(asyncio.ensure_future(_run(frame.events)))
            raise cancelled

    def set_rollback(self, rollback: bool = True) -> None:
        """Roll the whole transaction back at its end (as Oxyde does), so
        nothing registered in it runs."""
        self._inner.set_rollback(rollback)
        self._frame.rollback = bool(rollback)


# What run_to_end is running, kept referenced until it finishes.
_detached: set[asyncio.Task] = set()

# One for each transaction that is committing or rolling back: cancelled,
# it runs to its end, and may then add to _detached.
_ending: set[asyncio.Future] = set()


async def _dispatch(events: list[tuple[str, Any, Any]]) -> None:
    """Run ``events`` in a task the committing task's cancellation does
    not reach (module docstring)."""
    try:
        await run_to_end(_run(events))
    except asyncio.CancelledError as exc:
        exc.committed = True  # as when it comes during the commit
        raise


async def run_to_end(work: Coroutine[Any, Any, None]) -> None:
    """Await ``work`` in a task of its own. Cancelled, the caller stops
    waiting at once, but ``work`` still runs to its end. Shutdown waits
    for it from its start (``drain_detached``), whether or not the caller
    is ever cancelled: the caller may itself be cleaning up after a
    cancellation, and a shutdown sends only one."""
    task = asyncio.ensure_future(work)
    _detach(task)
    await asyncio.shield(task)


def _detach(task: asyncio.Task) -> None:
    _detached.add(task)
    task.add_done_callback(_detached_done)


def _detached_done(task: asyncio.Task) -> None:
    _detached.discard(task)
    if not task.cancelled():
        task.exception()  # retrieved: _run logged it before re-raising


async def drain_detached() -> None:
    """Wait for the dispatches whose committing task was cancelled
    (shutdown, tests), and for the transactions still ending, whose tasks
    a shutdown cancels too."""
    while waiting := [*_ending, *_detached]:
        await asyncio.gather(*waiting, return_exceptions=True)


async def _run(events: list[tuple[str, Any, Any]]) -> None:
    order: list[tuple[str, Any]] = []
    batches: dict[Hashable, tuple[Flush, list]] = {}
    for kind, first, second in events:
        if kind == "call":
            order.append(("call", first))
            continue
        flush, item = second
        if first not in batches:
            batches[first] = (flush, [])
            order.append(("flush", first))
        batches[first][1].append(item)
    for position, (kind, value) in enumerate(order):
        try:
            if kind == "call":
                await value()
            else:
                flush, items = batches[value]
                await flush(items)
        except Exception:
            logger.exception("on-commit callback %s failed", value)
        except BaseException:
            # Cancelled (a shutdown that stopped waiting) or worse: the
            # callbacks after this one are lost, which must not pass
            # silently, nor be swallowed (CHT-1632 review, finding 7).
            logger.exception("on-commit callback %s interrupted; later callbacks dropped", value)
            # The deferred ones that will now never run are told so
            # (PR #620 review, finding 5).
            later = {id(v) for k, v in order[position + 1:] if k == "call"}
            _dropped([e for e in events if e[0] == "call" and id(e[1]) in later])
            raise


def _dropped(events: list[tuple[str, Any, Any]]) -> None:
    """Run the ``on_drop`` hook (``defer``) of each callback a rollback
    means will never run."""
    for kind, _callback, on_drop in events:
        if kind == "call" and on_drop is not None:
            try:
                on_drop()
            except Exception:
                logger.exception("on-drop hook %s failed", on_drop)


def defer(callback: Callback, on_drop: Callable[[], None] | None = None) -> bool:
    """``on_commit`` for a caller that cannot await (CHT-1673): inside
    this module's atomic(), register ``callback`` to run after the
    commit and return True; ``on_drop()`` runs instead if the
    transaction rolls back, or its commit fails, or the callbacks are
    interrupted before reaching it. Outside one, register nothing and
    return False, so the caller acts now itself. Unlike ``on_commit``,
    inside Oxyde's plain atomic() it also returns False rather than
    raising: its caller (fire-and-forget email) acted at once there
    before, and a send must never fail the write that asked for it."""
    frame = _current()
    if frame is None:
        return False
    frame.events.append(("call", callback, on_drop))
    return True


def active() -> bool:
    """Whether this task is inside this module's atomic()."""
    return _current() is not None


async def take_writer_lock() -> None:
    """Say that what is read next must not change before it is written:
    a check that a write depends on, two of which may not both pass.

    It costs nothing. ``atomic()`` has held SQLite's writer lock since
    before its first statement (CHT-1411), so every other writer has
    either committed, and is seen here, or waits. Outside a transaction
    there is no such lock, whatever the caller believes, nor in one on
    another database, so there it raises (CHT-2479)."""
    frame = _current()
    if frame is None or not frame.writer:
        raise RuntimeError("the writer lock is held only inside app.db.transactions.atomic() (CHT-2479)")


async def on_commit(callback: Callback) -> None:
    """Run ``callback()`` after the current transaction commits, or now
    if there is none (module docstring)."""
    frame = _current()
    if frame is None:
        if get_active_transaction() is not None:
            raise _unhooked()
        await callback()
        return
    frame.events.append(("call", callback, None))


async def on_commit_collect(key: Hashable, item: Any, flush: Flush) -> None:
    """Add ``item`` to the current transaction's batch under ``key``;
    after the commit, ``flush(items)`` runs once for the batch. Outside a
    transaction, ``flush([item])`` runs now."""
    frame = _current()
    if frame is None:
        if get_active_transaction() is not None:
            raise _unhooked()
        await flush([item])
        return
    frame.events.append(("item", key, (flush, item)))
