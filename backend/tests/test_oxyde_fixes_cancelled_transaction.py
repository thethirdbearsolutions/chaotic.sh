"""A cancelled transaction leaves nothing behind (CHT-2389).

These cancel for real, inside Oxyde's own calls, on the production shape
of several pooled connections, and then look at every one of them.
"""
import asyncio
import sqlite3
import subprocess
import sys

import pytest
from oxyde import atomic as oxyde_atomic
from oxyde import execute_raw
from oxyde.db import transaction as oxyde_transaction

from app.config import get_settings
from app.db import write_queue
from app.db.transactions import atomic, drain_detached, on_commit
from app.oxyde_models.project import OxydeProject

CALLS = {
    "begin": "_begin_transaction",
    "statement": "_execute_in_transaction",
    "commit": "_commit_transaction",
    "rollback": "_rollback_transaction",
}


@pytest.fixture
def on_disk():
    """The database as any other program sees it: committed rows only."""
    connection = sqlite3.connect(get_settings().database_url.split(":///", 1)[1], timeout=0)
    yield connection
    connection.close()


async def _cancel_inside(monkeypatch, call, coroutine, after):
    """Run `coroutine` and cancel it while it is in Oxyde's `call`,
    `after` turns of the event loop into it."""
    inside = asyncio.Event()
    real = getattr(oxyde_transaction, CALLS[call])

    async def noted(*args):
        inside.set()
        return await real(*args)

    with monkeypatch.context() as patch:
        patch.setattr(oxyde_transaction, CALLS[call], noted)
        task = asyncio.create_task(coroutine)
        async with asyncio.timeout(5):
            await inside.wait()
    for _ in range(after):
        await asyncio.sleep(0)
    task.cancel()
    await asyncio.wait([task], timeout=5)
    assert task.done()
    return task


async def _every_connection_is_clean():
    """All four at once can begin a transaction: SQLite refuses one on a
    connection that is still inside another."""
    everyone = asyncio.Barrier(4)

    async def begin():
        async with oxyde_atomic():
            await everyone.wait()

    async with asyncio.timeout(5):
        await asyncio.gather(*(begin() for _ in range(4)))


# Oxyde alone, without `app`: cancel as a transaction begins, then use
# every connection. In a process of its own, because the pool may never
# get a connection back, and closing it then waits for good.
_OXYDE_ALONE = """
import asyncio, os, sys
from oxyde import AsyncDatabase, PoolSettings, atomic

async def begin(everyone=None):
    async with atomic():
        if everyone: await everyone.wait()

async def main():
    db = AsyncDatabase(sys.argv[1], overwrite=True, settings=PoolSettings(max_connections=4))
    await db.connect()
    for attempt in range(200):
        task = asyncio.create_task(begin())
        for _ in range(1 + attempt % 6):
            await asyncio.sleep(0)
        task.cancel()
        await asyncio.wait([task])
        everyone = asyncio.Barrier(4)
        try:
            async with asyncio.timeout(2):
                await asyncio.gather(*(begin(everyone) for _ in range(4)))
        except TimeoutError:
            return "a connection never came back"
        except RuntimeError as e:
            return str(e)
    return "clean"

print(asyncio.new_event_loop().run_until_complete(main()), flush=True)
os._exit(0)
"""


def test_oxyde_still_needs_this(tmp_path):
    """Fails when an Oxyde upgrade cleans up by itself: remove the fix."""
    found = subprocess.run(
        [sys.executable, "-c", _OXYDE_ALONE, f"sqlite:///{tmp_path}/alone.db"],
        capture_output=True, text=True, timeout=60,
    ).stdout
    assert "within a transaction" in found or "never came back" in found, found


async def _change(project, description):
    async with atomic():
        await OxydeProject.objects.filter(id=project.id).update(description=description)


@pytest.mark.parametrize("call", ["begin", "statement", "commit"])
async def test_no_connection_keeps_the_transaction(pool_of_four, test_project, monkeypatch, call):
    for attempt in range(12):
        await _cancel_inside(monkeypatch, call, _change(test_project, "cancelled"), after=attempt % 4)
        await _every_connection_is_clean()
        assert write_queue.idle()


async def test_nor_when_cancelled_while_rolling_back(pool_of_four, test_project, monkeypatch):
    async def fail():
        async with atomic():
            await OxydeProject.objects.filter(id=test_project.id).update(description="cancelled")
            raise ValueError

    for attempt in range(12):
        await _cancel_inside(monkeypatch, "rollback", fail(), after=attempt % 4)
        await _every_connection_is_clean()
        assert write_queue.idle()


async def test_what_later_requests_write_is_saved(
    pool_of_four, client, test_project, auth_headers, monkeypatch, on_disk,
):
    """The harm: requests after the cancelled one were answered 200, and
    their writes went into its transaction, which nobody would commit."""
    url = f"/api/projects/{test_project.id}"
    for attempt in range(6):
        await _cancel_inside(
            monkeypatch, "begin",
            client.patch(url, json={"description": "cancelled"}, headers=auth_headers), after=attempt % 4,
        )
        for n in range(6):
            wanted = f"{attempt}-{n}"
            await asyncio.gather(*(
                execute_raw("UPDATE projects SET description = ? WHERE id = ?", [wanted, test_project.id])
                for _ in range(4)
            ))
            row = on_disk.execute("SELECT description FROM projects WHERE id = ?", [test_project.id]).fetchone()
            assert row == (wanted,), "a write that was answered as done is not in the database"


async def test_cancelled_while_it_commits_it_still_says_so(pool_of_four, test_project, monkeypatch, on_disk):
    """The commit is not called off half way: it lands, what waited for it
    runs, and then the task is cancelled."""
    told = []

    async def change(description):
        async with atomic():
            await OxydeProject.objects.filter(id=test_project.id).update(description=description)

            async def tell():
                told.append(description)
            await on_commit(tell)

    for attempt in range(12):
        wanted = f"commit {attempt}"
        task = await _cancel_inside(monkeypatch, "commit", change(wanted), after=attempt % 4)
        await drain_detached()
        row = on_disk.execute("SELECT description FROM projects WHERE id = ?", [test_project.id]).fetchone()
        assert (row == (wanted,), told[-1:] == [wanted]) == (True, True)
        assert task.cancelled() or task.exception() is None


async def test_a_timeout_during_the_commit_is_still_a_timeout(pool_of_four, test_project, monkeypatch):
    """asyncio.timeout() cancels too, and must find its own cancellation."""
    real = oxyde_transaction._commit_transaction

    async def slow(tx_id):
        await asyncio.sleep(0.2)
        return await real(tx_id)

    monkeypatch.setattr(oxyde_transaction, "_commit_transaction", slow)
    with pytest.raises(TimeoutError):
        async with asyncio.timeout(0.1):
            await _change(test_project, "slowly")
    assert write_queue.idle()
