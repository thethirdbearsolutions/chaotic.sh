"""A transaction has ended before its connection goes back to the pool: when
its task is cancelled inside Oxyde's BEGIN, COMMIT or ROLLBACK (CHT-2389),
and when SQLite refuses the COMMIT (CHT-2434).

**Cancelled.** All are futures of the Rust core, and cancelling the awaiting task drops
the future wherever it happens to be:

* BEGIN: SQLite may have begun already, but nobody has the transaction's
  id, so the connection goes back to the pool with the transaction open.
  Every later write that gets that connection is answered as done, joins
  a transaction nobody will commit, and holds SQLite's write lock from
  then on. Now the BEGIN runs to its end on its own and is rolled back.
  The cancelled task does not wait for that: a transaction that has only
  begun holds no lock.
* COMMIT: it may land or not, and the caller cannot know which. Now it
  runs to its end first. If it landed, the CancelledError that follows
  carries ``committed = True``, for ``app.db.transactions.atomic()``,
  whose on-commit callbacks must then run.
* ROLLBACK: reached by a cancelled statement, and a second cancellation
  (or anyio, which cancels again at every turn of the loop) could drop it,
  with the same harm as a dropped BEGIN. It runs to its end too, and so
  does ROLLBACK TO SAVEPOINT: dropped, it left the undone writes in place
  for the outer transaction to commit.

Cancelling a statement needs nothing: the rollback that follows undoes it.

Of two cancellations during one call the first is raised. If that one is
anyio's, its scope keeps it, and the task goes on in spite of the other.

**Refused.** SQLite may answer a COMMIT with an error and keep the
transaction open (a deferred foreign key; another process reading, when the
file is not in WAL mode). The core forgets the transaction's id before it
asks, so nobody could roll it back, and the connection went back to the pool
inside it, with the same harm as a dropped BEGIN. Now the COMMIT is sent as
one of the transaction's statements, while the id is still good, and a
refusal is followed by a ROLLBACK. The BEGIN sent along with it gives the
core's own COMMIT, which hands the connection back, an empty transaction to
end.

Oxyde's migrations call the core directly, without any of this: a process
whose migration fails does not go on to use the connection.
"""
import asyncio
import logging

from oxyde._msgpack import msgpack
from oxyde.db import transaction
from oxyde.db.registry import get_connection

logger = logging.getLogger(__name__)

oxyde_begin = transaction._begin_transaction
oxyde_commit = transaction._commit_transaction
oxyde_rollback = transaction._rollback_transaction
oxyde_execute = transaction._execute_in_transaction
oxyde_rollback_to_savepoint = transaction._rollback_to_savepoint

# Rollbacks nobody waits for, kept referenced until they finish.
_giving_back: set[asyncio.Task] = set()


async def _call(function, *args):
    return await function(*args)  # a coroutine, whatever the core returns


async def _begin(pool_name: str) -> int:
    begun = asyncio.create_task(_call(oxyde_begin, pool_name))
    try:
        return await asyncio.shield(begun)
    except asyncio.CancelledError:
        if not begun.cancelled():
            giving_back = asyncio.create_task(_give_back(begun))
            _giving_back.add(giving_back)
            giving_back.add_done_callback(_giving_back.discard)
        raise


async def _give_back(begun: asyncio.Task) -> None:
    try:
        tx_id = await begun
    except Exception:
        return  # it never began
    try:
        await oxyde_rollback(tx_id)
    except Exception:
        logger.exception("could not roll back a transaction cancelled as it began")


async def _to_the_end(function, *args) -> asyncio.CancelledError | None:
    """Run one of the core's calls to its end, cancelled or not. Returns
    the (first) cancellation that came meanwhile, for the caller to raise."""
    running = asyncio.create_task(_call(function, *args))
    cancelled = None
    while not running.done():
        try:
            await asyncio.shield(running)
        except asyncio.CancelledError as exc:
            cancelled = cancelled or exc
        except Exception:
            break  # raised below, from the call itself
    if cancelled is not None and not running.cancelled() and (error := running.exception()) is not None:
        # The caller sees only the cancellation.
        logger.error("%s failed while its task was cancelled", function.__name__, exc_info=error)
        raise cancelled from error
    running.result()
    return cancelled


_COMMIT = msgpack.packb({"proto": 1, "op": "raw", "table": "", "sql": "COMMIT; BEGIN", "params": []})


async def commit_or_roll_back(tx_id: int) -> None:
    if not (await get_connection("default")).url.startswith("sqlite"):
        await oxyde_commit(tx_id)  # elsewhere a refused COMMIT ends the transaction
        return
    try:
        await oxyde_execute("default", tx_id, _COMMIT)
    except Exception:
        try:
            await oxyde_rollback(tx_id)
        except Exception as exc:
            # After an I/O error or on a full disk SQLite has done it already.
            if "no transaction is active" not in str(exc):
                logger.exception("could not roll back a transaction whose commit was refused")
        raise
    try:
        await oxyde_commit(tx_id)
    except Exception:  # of nothing: what the caller wrote is committed
        logger.exception("could not hand back the connection of a committed transaction")


async def _commit(tx_id: int) -> None:
    if (cancelled := await _to_the_end(commit_or_roll_back, tx_id)) is not None:
        cancelled.committed = True
        raise cancelled


async def _rollback(tx_id: int) -> None:
    if (cancelled := await _to_the_end(oxyde_rollback, tx_id)) is not None:
        raise cancelled


async def _rollback_to_savepoint(tx_id: int, name: str) -> None:
    if (cancelled := await _to_the_end(oxyde_rollback_to_savepoint, tx_id, name)) is not None:
        raise cancelled


def apply() -> None:
    transaction._begin_transaction = _begin
    transaction._commit_transaction = _commit
    transaction._rollback_transaction = _rollback
    transaction._rollback_to_savepoint = _rollback_to_savepoint
