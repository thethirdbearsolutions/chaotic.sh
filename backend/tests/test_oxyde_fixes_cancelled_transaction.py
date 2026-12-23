"""A cancelled transaction leaves nothing behind (CHT-2389), nor does one
whose COMMIT SQLite refuses (CHT-2434).

These cancel for real, inside Oxyde's own calls, on the production shape
of several pooled connections, and then look at every one of them.
"""
import asyncio
import contextlib
import sqlite3
import subprocess
import sys

import anyio
import pytest
from oxyde import AsyncDatabase, PoolSettings
from oxyde import atomic as oxyde_atomic
from oxyde import execute_raw
from oxyde.db import registry
from oxyde.db import transaction as oxyde_transaction

from app.config import get_settings
from app.db import write_queue
from app.db.transactions import atomic, defer, drain_detached, on_commit
from app.oxyde_fixes import cancelled_transaction
from app.oxyde_models.project import OxydeProject

CALLS = {
    "begin": "_begin_transaction",
    "statement": "_execute_in_transaction",
    "commit": "_commit_transaction",
    "rollback": "_rollback_transaction",
    "rollback to savepoint": "_rollback_to_savepoint",
}


def _on_disk(project) -> str:
    """The project's description as any other program sees it: committed
    rows only. Another program, too: a second SQLite in this process would
    drop the locks of the first when it closes the file."""
    code = (
        "import sqlite3, sys; print(sqlite3.connect(sys.argv[1]).execute("
        "'SELECT description FROM projects WHERE id = ?', [sys.argv[2]]).fetchone()[0], end='')"
    )
    path = get_settings().database_url.split(":///", 1)[1]
    return subprocess.run(
        [sys.executable, "-I", "-c", code, path, project.id], capture_output=True, text=True, check=True, timeout=30,
    ).stdout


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
    pool_of_four, client, test_project, auth_headers, monkeypatch,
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
            assert _on_disk(test_project) == wanted, "a write that was answered as done is not in the database"


async def test_cancelled_while_it_commits_it_still_says_so(pool_of_four, test_project, monkeypatch):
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
        assert (_on_disk(test_project), told[-1:]) == (wanted, [wanted])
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


async def test_nor_when_cancelled_again_while_that_rolls_back(pool_of_four, test_project, monkeypatch):
    """The first cancellation, in a statement, leads to the rollback; the
    second comes during it."""
    real, finished, rolling_back = cancelled_transaction.oxyde_rollback, [], asyncio.Event()

    async def slow(tx_id):
        rolling_back.set()
        await asyncio.sleep(0.05)
        await real(tx_id)
        finished.append(tx_id)

    monkeypatch.setattr(cancelled_transaction, "oxyde_rollback", slow)
    task = await _started_statement(monkeypatch, _change(test_project, "cancelled"))
    task.cancel()
    async with asyncio.timeout(5):
        await rolling_back.wait()
    task.cancel()
    await asyncio.wait([task], timeout=5)
    assert task.cancelled() and len(finished) == 1
    await _every_connection_is_clean()
    assert write_queue.idle()


async def _started_statement(monkeypatch, coroutine):
    """`coroutine` as a task that is inside its UPDATE."""
    inside, calls = asyncio.Event(), 0
    real = oxyde_transaction._execute_in_transaction

    async def noted(*args):
        nonlocal calls
        calls += 1
        if calls == 2:  # after the write that makes it SQLite's writer
            inside.set()
        return await real(*args)

    with monkeypatch.context() as patch:
        patch.setattr(oxyde_transaction, "_execute_in_transaction", noted)
        task = asyncio.create_task(coroutine)
        async with asyncio.timeout(5):
            await inside.wait()
    return task


async def test_nor_under_anyio_which_cancels_at_every_turn(pool_of_four, test_project):
    for attempt in range(100):
        async with anyio.create_task_group() as group:
            group.start_soon(_change, test_project, "cancelled")
            for _ in range(attempt % 25):
                await asyncio.sleep(0)
            group.cancel_scope.cancel()
        await _every_connection_is_clean()
        assert write_queue.idle()


async def test_what_a_savepoint_undid_stays_undone(pool_of_four, test_project, monkeypatch):
    """The outer block outlives the timeout that hit its inner one."""
    await _change(test_project, "before")
    real = oxyde_transaction._rollback_to_savepoint
    for attempt in range(60):
        stop = None

        async def noted(*args):
            loop = asyncio.get_running_loop()
            loop.call_later(attempt * 0.00001, stop.reschedule, 0)
            return await real(*args)

        monkeypatch.setattr(oxyde_transaction, "_rollback_to_savepoint", noted)
        async with atomic():
            with pytest.raises((TimeoutError, ValueError)):
                async with asyncio.timeout(5) as stop:
                    async with atomic():
                        await OxydeProject.objects.filter(id=test_project.id).update(description="undone")
                        raise ValueError
        assert (await OxydeProject.objects.get(id=test_project.id)).description == "before"


async def test_a_commit_that_fails_while_cancelled_is_logged(pool_of_four, test_project, monkeypatch, caplog):
    async def refused(tx_id):
        await asyncio.sleep(0.05)
        await cancelled_transaction.oxyde_rollback(tx_id)
        raise RuntimeError("disk full")

    monkeypatch.setattr(cancelled_transaction, "commit_or_roll_back", refused)
    dropped = []

    async def change():
        async with atomic():
            await OxydeProject.objects.filter(id=test_project.id).update(description="refused")
            defer(_never, on_drop=lambda: dropped.append(True))

    task = await _cancel_inside(monkeypatch, "commit", change(), after=1)
    assert task.cancelled() and dropped == [True]
    assert "disk full" in caplog.text


async def _never():
    raise AssertionError("ran after a commit that failed")


async def test_a_shutdown_waits_for_a_commit_it_cancelled(pool_of_four, test_project, monkeypatch):
    """drain_detached() asked during the commit, before its callbacks are
    anywhere to be seen: they run before the pool closes."""
    real = cancelled_transaction.oxyde_commit

    async def slow(tx_id):
        await asyncio.sleep(0.05)
        return await real(tx_id)

    monkeypatch.setattr(cancelled_transaction, "oxyde_commit", slow)
    told, committing = [], asyncio.Event()

    async def change():
        async with atomic():
            await OxydeProject.objects.filter(id=test_project.id).update(description="last")

            async def tell():
                told.append(True)
            await on_commit(tell)
            committing.set()

    task = asyncio.create_task(change())
    await committing.wait()
    await asyncio.sleep(0.01)
    task.cancel()
    await drain_detached()
    assert told == [True]
    await asyncio.wait([task])


@pytest.mark.parametrize("cancelled", [False, True])
async def test_a_drain_that_gives_up_leaves_the_commit_alone(pool_of_four, test_project, monkeypatch, cancelled):
    """The shutdown's wait has a limit; what it waited for goes on."""
    real = cancelled_transaction.oxyde_commit
    told, committing = [], asyncio.Event()

    async def slow(tx_id):
        committing.set()
        await asyncio.sleep(0.2)
        return await real(tx_id)

    monkeypatch.setattr(cancelled_transaction, "oxyde_commit", slow)

    async def change():
        async with atomic():
            await OxydeProject.objects.filter(id=test_project.id).update(description="last")

            async def tell():
                told.append(True)
            await on_commit(tell)

    task = asyncio.create_task(change())
    await committing.wait()
    if cancelled:
        task.cancel()
    with pytest.raises(TimeoutError):
        await asyncio.wait_for(drain_detached(), 0.05)
    await asyncio.wait([task])
    await drain_detached()
    assert (told, task.cancelled()) == ([True], cancelled)
    assert cancelled or task.exception() is None


async def test_the_first_of_two_cancellations_is_the_one_raised(pool_of_four, test_project, monkeypatch):
    """The second is anyio's, which its scope would keep to itself."""
    real = cancelled_transaction.oxyde_commit

    async def slow(tx_id):
        await asyncio.sleep(0.1)
        return await real(tx_id)

    monkeypatch.setattr(cancelled_transaction, "oxyde_commit", slow)
    committing = asyncio.Event()

    async def change():
        with anyio.move_on_after(5) as scope:
            async with atomic():
                scopes.append(scope)
                await OxydeProject.objects.filter(id=test_project.id).update(description="x")
                committing.set()
        return "went on"

    scopes = []
    task = asyncio.create_task(change())
    await committing.wait()
    await asyncio.sleep(0.02)
    task.cancel()
    await asyncio.sleep(0.02)
    scopes[0].cancel()
    await asyncio.wait([task])
    assert task.cancelled()


# --- a COMMIT that SQLite refuses (CHT-2434) ------------------------------

_REFUSED_ALONE = """
import asyncio, os, sys
from oxyde import AsyncDatabase, PoolSettings, atomic, execute_raw

async def main():
    db = AsyncDatabase(sys.argv[1], overwrite=True, settings=PoolSettings(max_connections=1))
    await db.connect()
    await execute_raw("CREATE TABLE a (id INTEGER PRIMARY KEY)")
    await execute_raw("CREATE TABLE b (a REFERENCES a (id) DEFERRABLE INITIALLY DEFERRED)")
    try:
        async with atomic():
            await execute_raw("INSERT INTO b VALUES (99)")
    except RuntimeError as e:
        assert "787" in str(e), e
    else:
        return "never refused"
    try:
        async with atomic():
            return "clean"
    except RuntimeError as e:
        return str(e)

print(asyncio.new_event_loop().run_until_complete(main()), flush=True)
os._exit(0)
"""


def test_oxyde_still_needs_the_one_for_a_refused_commit(tmp_path):
    """Fails when an Oxyde upgrade rolls back by itself: remove the fix."""
    found = subprocess.run(
        [sys.executable, "-c", _REFUSED_ALONE, f"sqlite:///{tmp_path}/alone.db"],
        capture_output=True, text=True, timeout=60,
    )
    assert "within a transaction" in found.stdout, found


async def _refused(project, dropped):
    """A write SQLite takes, in a transaction whose COMMIT it does not."""
    async with atomic():
        await execute_raw("PRAGMA defer_foreign_keys = ON")
        await OxydeProject.objects.filter(id=project.id).update(description="refused")
        await execute_raw("UPDATE projects SET team_id = 'nobody' WHERE id = ?", [project.id])
        defer(_never, on_drop=lambda: dropped.append(True))


async def test_a_refused_commit_leaves_no_connection_in_its_transaction(pool_of_four, test_project):
    await _change(test_project, "before")
    for attempt in range(8):
        dropped = []
        with pytest.raises(Exception, match="FOREIGN KEY"):
            await _refused(test_project, dropped)
        assert dropped == [True] and write_queue.idle()
        assert _on_disk(test_project) == ("before" if attempt == 0 else f"{attempt - 1}")
        await _every_connection_is_clean()
        await asyncio.gather(*(_change(test_project, f"{attempt}") for _ in range(4)))
        assert _on_disk(test_project) == f"{attempt}"


async def test_nor_when_cancelled_while_it_is_refused(pool_of_four, test_project, monkeypatch, caplog):
    for attempt in range(8):
        dropped = []
        task = await _cancel_inside(monkeypatch, "commit", _refused(test_project, dropped), after=attempt % 4)
        assert task.cancelled() and dropped == [True]
        await _every_connection_is_clean()
        assert write_queue.idle()
    assert "FOREIGN KEY" in caplog.text


# In a process of its own, whose files may not grow: what SQLite sees on a
# full disk. It rolls back by itself then, so there is nothing left to undo.
_FULL_DISK = """
import asyncio, logging, os, resource, sys
import app
from oxyde import AsyncDatabase, PoolSettings, atomic, execute_raw

async def main():
    path = sys.argv[1]
    db = AsyncDatabase("sqlite:///" + path, overwrite=True, settings=PoolSettings(max_connections=1))
    await db.connect()
    await execute_raw("CREATE TABLE a (v)")
    unlimited = resource.getrlimit(resource.RLIMIT_FSIZE)
    for attempt in range(3):
        try:
            async with atomic():
                await execute_raw("INSERT INTO a VALUES (randomblob(200000))")
                resource.setrlimit(resource.RLIMIT_FSIZE, (os.path.getsize(path + "-wal") + 20000, unlimited[1]))
        except RuntimeError as e:
            assert "code: 778" in str(e) or "code: 13" in str(e), e
        else:
            return "never refused"
        finally:
            resource.setrlimit(resource.RLIMIT_FSIZE, unlimited)
        async with atomic():
            await execute_raw("INSERT INTO a VALUES (1)")
    return [row["v"] for row in await execute_raw("SELECT v FROM a")]

print(asyncio.new_event_loop().run_until_complete(main()), flush=True)
os._exit(0)
"""


def test_a_commit_that_finds_the_disk_full(tmp_path):
    found = subprocess.run(
        [sys.executable, "-c", _FULL_DISK, f"{tmp_path}/full.db"], capture_output=True, text=True, timeout=60,
    )
    assert (found.stdout, "roll back" in found.stderr) == ("[1, 1, 1]\n", False), found


async def test_what_was_committed_is_not_called_refused(pool_of_four, test_project, monkeypatch, caplog):
    """The core's own COMMIT comes after the one that counts."""
    async def fails(tx_id):
        await cancelled_transaction.oxyde_rollback(tx_id)
        raise RuntimeError("gone")

    monkeypatch.setattr(cancelled_transaction, "oxyde_commit", fails)
    await _change(test_project, "committed")
    assert _on_disk(test_project) == "committed" and "gone" in caplog.text


# In a process of its own, because it closes the pool. The transaction is
# open when the closing starts, and commits `gap` seconds later.
_CLOSING = """
import asyncio, os, sys
import app
from oxyde import AsyncDatabase, PoolSettings, atomic, execute_raw

async def main():
    path, size, gap = sys.argv[1], int(sys.argv[2]), float(sys.argv[3])
    db = AsyncDatabase("sqlite:///" + path, overwrite=True, settings=PoolSettings(max_connections=size))
    await db.connect()
    await execute_raw("CREATE TABLE a (v)")
    wrote = asyncio.Event()

    async def request():
        async with atomic():
            await execute_raw("INSERT INTO a VALUES (1)")
            wrote.set()
            await asyncio.sleep(gap)

    task = asyncio.create_task(request())
    await wrote.wait()
    closing = asyncio.create_task(db.disconnect())
    await asyncio.wait([task], timeout=20)
    await task
    await asyncio.wait([closing], timeout=20)
    return "open" if db.connected else "closed"

print(asyncio.new_event_loop().run_until_complete(main()), flush=True)
os._exit(0)
"""


@pytest.mark.parametrize("size, gap", [(4, 0), (4, 0.3), (8, 1)])
def test_a_transaction_that_ends_while_the_pool_closes_is_saved(tmp_path, size, gap):
    path = f"{tmp_path}/closing.db"
    found = subprocess.run(
        [sys.executable, "-c", _CLOSING, path, str(size), str(gap)],
        capture_output=True, text=True, timeout=60,
    )
    assert (found.stdout, found.stderr) == ("closed\n", "")
    with contextlib.closing(sqlite3.connect(path)) as saved:
        assert saved.execute("SELECT v FROM a").fetchall() == [(1,)]


async def test_a_refusal_is_undone_whatever_the_pool_is_called(tmp_path):
    other = AsyncDatabase(f"sqlite:///{tmp_path}/other.db", name="other", settings=PoolSettings(max_connections=1))
    await other.connect()
    try:
        await execute_raw("CREATE TABLE a (v INTEGER PRIMARY KEY)", using="other")
        await execute_raw(
            "CREATE TABLE b (a INTEGER REFERENCES a (v) DEFERRABLE INITIALLY DEFERRED)", using="other"
        )
        for _ in range(3):
            with pytest.raises(Exception, match="FOREIGN KEY"):
                async with oxyde_atomic(using="other"):
                    await execute_raw("INSERT INTO b VALUES (99)", using="other")
            async with oxyde_atomic(using="other"):
                await execute_raw("INSERT INTO a VALUES (NULL)", using="other")
        assert (await execute_raw("SELECT count(*) AS n FROM a", using="other"))[0]["n"] == 3
    finally:
        await other.disconnect()
        registry._CONNECTIONS.pop("other")


async def test_a_transaction_the_core_gave_up_on_is_only_an_error(pool_of_four, test_project, caplog):
    """It rolls back one it found idle for minutes, and forgets it."""
    with pytest.raises(Exception, match="not found"):
        async with atomic():
            tx_id = max(cancelled_transaction._sqlite_pools)
            await cancelled_transaction.oxyde_rollback(tx_id)
    assert "could not" not in caplog.text and tx_id not in cancelled_transaction._sqlite_pools


async def test_the_end_of_the_loop_does_not_hide_that_it_committed(pool_of_four, test_project, monkeypatch):
    """`asyncio.run` cancels every task when it ends, this module's too."""
    real, handing_back = cancelled_transaction.oxyde_commit, asyncio.Event()

    async def slow(tx_id):
        await real(tx_id)
        handing_back.set()
        await asyncio.sleep(30)

    monkeypatch.setattr(cancelled_transaction, "oxyde_commit", slow)
    mine = asyncio.all_tasks()
    request = asyncio.create_task(_change(test_project, "committed"))
    await asyncio.wait_for(handing_back.wait(), 5)
    for task in asyncio.all_tasks() - mine:
        task.cancel()
    with pytest.raises(asyncio.CancelledError) as cancelled:
        await request
    assert cancelled.value.committed and _on_disk(test_project) == "committed"
