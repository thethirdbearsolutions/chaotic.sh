"""Writers take turns (CHT-1411, CHT-1975): app.db.write_queue.

These run on several real connections (`pool_of_four`): the harness's one
connection serialises writers by itself, which is how the failure stayed
out of the suite.
"""
import asyncio

import pytest
from oxyde import AsyncDatabase, ManagerError, PoolSettings, execute_raw

from app.config import get_settings
from app.db import write_queue
from app.db.transactions import atomic, on_commit
from app.enums import ApprovalMode, IssueStatus, LimboType, RitualTrigger, SprintStatus
from app.oxyde_models.issue import OxydeIssue, OxydeTicketLimbo
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.sprint import OxydeSprint
from app.schemas.issue import IssueUpdate
from app.services.issue_service import ClaimRitualsError, IssueService
from app.services.ritual_service import RitualService
from app.services.sprint_service import SprintService


@pytest.fixture
def impatient(monkeypatch):
    monkeypatch.setattr(write_queue, "MAX_WAIT_SECONDS", 0.2)


async def _description(project) -> str:
    return (await OxydeProject.objects.get(id=project.id)).description


class TestTransactions:
    async def test_transactions_that_read_first_all_succeed_and_lose_nothing(self, pool_of_four, test_project):
        """Each reads a value, lets the others run, and writes it back
        plus one. Deferred, all but one failed with SQLITE_BUSY_SNAPSHOT."""
        await OxydeProject.objects.filter(id=test_project.id).update(description="0")

        async def add_one():
            async with atomic():
                seen = int(await _description(test_project))
                await asyncio.sleep(0.01)
                await OxydeProject.objects.filter(id=test_project.id).update(description=str(seen + 1))

        await asyncio.gather(*(add_one() for _ in range(12)))
        assert await _description(test_project) == "12"

    async def test_first_come_first_served(self, pool_of_four, test_project):
        order = []

        async def write(n):
            async with atomic():
                order.append(n)
                await asyncio.sleep(0.005)

        tasks = []
        for n in range(8):
            tasks.append(asyncio.create_task(write(n)))
            await asyncio.sleep(0)
        await asyncio.gather(*tasks)
        assert order == list(range(8))

    async def test_a_writer_in_another_process_is_waited_for(self, pool_of_four, test_project):
        """Another pool on the file stands for another process: it is not
        in the line, so its lock is met by the first statement, which can
        wait, not by a write after a read, which could not."""
        url = get_settings().database_url.replace("sqlite+aiosqlite:///", "sqlite:///")
        other = AsyncDatabase(url, name="other", overwrite=True, settings=PoolSettings(max_connections=1))
        await other.connect()
        try:
            from oxyde.db.transaction import AsyncTransaction
            theirs = AsyncTransaction(other)
            await theirs.__aenter__()
            await execute_raw("UPDATE projects SET description = 'theirs' WHERE id = ?", [test_project.id], client=theirs)

            async def ours():
                async with atomic():
                    seen = await _description(test_project)
                    await OxydeProject.objects.filter(id=test_project.id).update(description=seen + ", then ours")

            task = asyncio.create_task(ours())
            await asyncio.sleep(0.2)
            assert not task.done()
            await theirs.__aexit__(None, None, None)
            await task
        finally:
            await other.disconnect()
        assert await _description(test_project) == "theirs, then ours"

    async def test_callbacks_run_after_the_turn_has_passed_on(self, pool_of_four, test_project):
        """A callback may write: it must not wait for its own transaction."""
        async def also_write():
            async with atomic():
                await OxydeProject.objects.filter(id=test_project.id).update(description="from the callback")

        async with asyncio.timeout(3):
            async with atomic():
                await on_commit(also_write)
        assert await _description(test_project) == "from the callback"


class TestStatementsOutsideATransaction:
    async def test_a_write_waits_for_the_open_transaction_and_a_read_does_not(self, pool_of_four, test_project):
        async with atomic():
            write = asyncio.create_task(
                OxydeProject.objects.filter(id=test_project.id).update(description="after"))
            await asyncio.sleep(0.05)
            async with asyncio.timeout(1):
                read = await asyncio.create_task(_description(test_project))
            assert read != "after" and not write.done()
        await write
        assert await _description(test_project) == "after"

    @pytest.mark.parametrize("ir,writes", [
        ({"op": "select"}, False),
        ({"op": "insert"}, True),
        ({"op": "update"}, True),
        ({"op": "delete"}, True),
        ({"op": "raw", "sql": "\n  select 1"}, False),
        ({"op": "raw", "sql": "PRAGMA user_version"}, False),
        ({"op": "raw", "sql": "UPDATE t SET a = 1"}, True),
        ({"op": "raw", "sql": "WITH x AS (SELECT 1) DELETE FROM t"}, True),
        ({"op": "raw", "sql": "/* SELECT */ DELETE FROM t"}, True),
    ])
    async def test_what_counts_as_a_write(self, ir, writes):
        assert write_queue.writes(ir) is writes


class TestATurnIsNeverStranded:
    async def _still_works(self, project):
        async with asyncio.timeout(3), atomic():
            await OxydeProject.objects.filter(id=project.id).update(description="fine")

    async def test_when_the_wait_runs_out(self, pool_of_four, test_project, impatient):
        async with atomic():
            with pytest.raises(write_queue.WriterBusy):
                await asyncio.create_task(self._still_works(test_project))
        await self._still_works(test_project)

    async def test_when_a_waiter_is_cancelled(self, pool_of_four, test_project):
        async with atomic():
            waiter = asyncio.create_task(self._still_works(test_project))
            await asyncio.sleep(0.05)
            waiter.cancel()
            with pytest.raises(asyncio.CancelledError):
                await waiter
        await self._still_works(test_project)

    async def test_when_the_transaction_cannot_begin(self, pool_of_four, test_project, monkeypatch):
        from app.db import transactions

        async def refuse(sql):
            raise ManagerError("(code: 5) database is locked")

        monkeypatch.setattr(transactions, "execute_raw", refuse)
        # More often than there are connections: each must come back too.
        for _ in range(6):
            with pytest.raises(ManagerError):
                async with atomic():
                    pass
        monkeypatch.undo()
        await self._still_works(test_project)

    async def test_when_the_body_raises(self, pool_of_four, test_project):
        with pytest.raises(ValueError):
            async with atomic():
                raise ValueError
        await self._still_works(test_project)


class TestBusyIsSaidPlainly:
    async def test_rest_answers_503_with_retry_after(
        self, pool_of_four, client, auth_headers, test_issue, impatient,
    ):
        async with atomic():
            answer = await asyncio.create_task(client.patch(
                f"/api/issues/{test_issue.id}", json={"title": "New"}, headers=auth_headers))
        assert answer.status_code == 503, answer.text
        assert answer.json()["detail"]["error_code"] == "server_busy"
        assert answer.headers["Retry-After"] == "1"
        assert (await OxydeIssue.objects.get(id=test_issue.id)).title == test_issue.title

    async def test_mcp_answers_server_busy(self):
        from app.auth.access import Access
        from app.mcp_server import backend
        from chaotic_mcp_tools import BackendError, backend_error_payload

        async def busy(self):
            raise write_queue.WriterBusy()

        async def bug(self):
            raise ManagerError("no such column: x")

        with pytest.MonkeyPatch.context() as mp:
            mp.setattr(backend, "authorize", lambda *a: None)
            mp.setattr(backend, "get_current_mcp_principal", lambda: None)
            with pytest.raises(BackendError) as refused:
                await backend._translated(Access.WRITE)(busy)(None)
            with pytest.raises(ManagerError):
                await backend._translated(Access.WRITE)(bug)(None)
        assert backend_error_payload(refused.value)["error_code"] == "server_busy"


class TestTheCallersThatFailed:
    async def test_two_closes_of_one_sprint_rotate_once(self, pool_of_four, test_project):
        active, _ = await SprintService().ensure_sprints_exist(test_project.id)
        copies = [await OxydeSprint.objects.get(id=active.id) for _ in range(2)]
        await asyncio.gather(*(SprintService().close_sprint(c) for c in copies))
        await self._rotated_once(test_project, active)

    async def test_two_completions_of_one_limbo_rotate_once(self, pool_of_four, test_project, make_ritual):
        await make_ritual(trigger=RitualTrigger.EVERY_SPRINT, approval_mode=ApprovalMode.AUTO, note_required=False)
        active, _ = await SprintService().ensure_sprints_exist(test_project.id)
        await SprintService().close_sprint(active)
        copies = [await OxydeSprint.objects.get(id=active.id) for _ in range(2)]
        assert all(c.limbo for c in copies)
        await asyncio.gather(*(SprintService().complete_limbo(c) for c in copies))
        await self._rotated_once(test_project, active)

    async def _rotated_once(self, project, closed):
        sprints = await OxydeSprint.objects.filter(project_id=project.id).all()
        assert sorted(s.status.value for s in sprints) == ["active", "completed", "planned"]
        assert next(s for s in sprints if s.status == SprintStatus.COMPLETED).id == closed.id

    async def test_claims_of_gated_tickets_are_refused_by_the_ritual_not_the_database(
        self, pool_of_four, test_project, test_user, make_ritual,
    ):
        """IssueService._open_intent_with_limbo (GitHub #181)."""
        await make_ritual(trigger=RitualTrigger.TICKET_CLAIM, approval_mode=ApprovalMode.AUTO, note_required=False)
        issues = [
            await OxydeIssue.objects.create(
                project_id=test_project.id, identifier=f"Q-{n}", number=900 + n, title="T", creator_id=test_user.id)
            for n in range(8)
        ]
        results = await asyncio.gather(*(
            IssueService().update(i, IssueUpdate(status=IssueStatus.IN_PROGRESS), user_id=test_user.id, is_human_request=False)
            for i in issues
        ), return_exceptions=True)
        assert [type(r) for r in results] == [ClaimRitualsError] * 8, results

    async def test_attesting_several_rituals_of_one_ticket_at_once_records_each(
        self, pool_of_four, test_issue, test_user, make_ritual, caplog,
    ):
        """RitualService._ensure_and_clear_limbo_for_attest (GitHub #181).
        Its failure is only logged, so the audit row was lost in silence."""
        rituals = [
            await make_ritual(
                name=f"gate-{n}", trigger=RitualTrigger.TICKET_CLOSE,
                approval_mode=ApprovalMode.AUTO, note_required=False)
            for n in range(6)
        ]
        await asyncio.gather(*(
            RitualService().attest_for_issue(r, test_issue.id, test_user.id, note="done") for r in rituals))
        assert "Failed to clear ticket limbo" not in caplog.text
        limbos = await OxydeTicketLimbo.objects.filter(issue_id=test_issue.id, limbo_type=LimboType.CLOSE).all()
        assert len(limbos) == 6 and all(row.cleared_at for row in limbos)
