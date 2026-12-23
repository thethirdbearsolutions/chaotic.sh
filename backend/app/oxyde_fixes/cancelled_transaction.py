"""Cancelling a task inside Oxyde's BEGIN or COMMIT leaves the transaction
in a known state (CHT-2389).

Both are futures of the Rust core, and cancelling the awaiting task drops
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

Cancelling inside a statement, a savepoint or a ROLLBACK needs nothing:
the core rolls those back (tests/test_oxyde_fixes_cancelled_transaction.py
tries them all).
"""
import asyncio
import logging

from oxyde.db import transaction

logger = logging.getLogger(__name__)

oxyde_begin = transaction._begin_transaction
oxyde_commit = transaction._commit_transaction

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
        await transaction._rollback_transaction(tx_id)
    except Exception:
        logger.exception("could not roll back a transaction cancelled as it began")


async def _commit(tx_id: int) -> None:
    committing = asyncio.create_task(_call(oxyde_commit, tx_id))
    cancelled = None
    while not committing.done():
        try:
            await asyncio.shield(committing)
        except asyncio.CancelledError as exc:
            cancelled = exc
        except Exception:
            break  # raised below, from the commit itself
    if cancelled is None or committing.cancelled():
        return committing.result()
    if (error := committing.exception()) is not None:
        raise cancelled from error
    cancelled.committed = True
    raise cancelled


def apply() -> None:
    transaction._begin_transaction = _begin
    transaction._commit_transaction = _commit
