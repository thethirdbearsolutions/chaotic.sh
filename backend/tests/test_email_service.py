"""Tests for EmailService (CHT-1251): template rendering + the fail-soft
(unconfigured) / fail-loud (configured but failing) send matrix.

No real email is ever sent -- every send() test mocks smtplib.SMTP.
"""
from unittest.mock import MagicMock, patch

import pytest

from app.config import get_settings
from app.services.email_service import EmailService, fire_and_forget


@pytest.fixture(autouse=True)
def _clear_settings_cache():
    """get_settings() is @lru_cache'd; tests that set/unset SMTP_* env
    vars need a fresh Settings() to see them (and must not leak into
    later tests, hence clearing both before and after).
    """
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


# ---------------------------------------------------------------------------
# Templates -- pure functions, no I/O
# ---------------------------------------------------------------------------

class TestRenderGatePending:
    def test_includes_all_fields(self):
        subject, body = EmailService().render_gate_pending(
            requested_by_name="Alice",
            issue_identifier="PRJ-1",
            issue_title="Fix the thing",
            ritual_name="deploy_check",
            ritual_prompt="Did you deploy?",
        )
        assert "PRJ-1" in subject
        assert "Alice" in body
        assert "Fix the thing" in body
        assert "deploy_check" in body
        assert "Did you deploy?" in body

    def test_includes_url_when_given(self):
        _, body = EmailService().render_gate_pending(
            requested_by_name="Alice", issue_identifier="PRJ-1", issue_title="x",
            ritual_name="r", ritual_prompt="p", issue_url="https://example.com/issue/PRJ-1",
        )
        assert "https://example.com/issue/PRJ-1" in body

    def test_omits_url_section_when_not_given(self):
        _, body = EmailService().render_gate_pending(
            requested_by_name="Alice", issue_identifier="PRJ-1", issue_title="x",
            ritual_name="r", ritual_prompt="p",
        )
        assert "http" not in body

    def test_is_plain_text_no_html(self):
        _, body = EmailService().render_gate_pending(
            requested_by_name="Alice", issue_identifier="PRJ-1", issue_title="x",
            ritual_name="r", ritual_prompt="p",
        )
        assert "<" not in body and ">" not in body


class TestRenderInvitation:
    def test_includes_all_fields(self):
        subject, body = EmailService().render_invitation(
            team_name="Acme", role="member", invited_by_name="Bob",
            accept_url="https://example.com/invite/tok123",
        )
        assert "Acme" in subject
        assert "Bob" in subject
        assert "https://example.com/invite/tok123" in body
        assert "7 days" in body

    def test_is_plain_text_no_html(self):
        _, body = EmailService().render_invitation(
            team_name="Acme", role="member", invited_by_name="Bob",
            accept_url="https://example.com/invite/tok123",
        )
        assert "<" not in body and ">" not in body


# ---------------------------------------------------------------------------
# is_configured
# ---------------------------------------------------------------------------

class TestIsConfigured:
    def test_false_when_smtp_host_empty(self, monkeypatch):
        monkeypatch.delenv("SMTP_HOST", raising=False)
        get_settings.cache_clear()
        assert EmailService().is_configured() is False

    def test_false_when_smtp_host_whitespace(self, monkeypatch):
        monkeypatch.setenv("SMTP_HOST", "   ")
        get_settings.cache_clear()
        assert EmailService().is_configured() is False

    def test_true_when_smtp_host_set(self, monkeypatch):
        monkeypatch.setenv("SMTP_HOST", "smtp.example.com")
        get_settings.cache_clear()
        assert EmailService().is_configured() is True


# ---------------------------------------------------------------------------
# send() -- fail-soft (unconfigured) / fail-loud (configured but failing) matrix
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
class TestSend:
    async def test_unconfigured_skips_without_raising(self, monkeypatch):
        monkeypatch.delenv("SMTP_HOST", raising=False)
        get_settings.cache_clear()
        sent = await EmailService().send("a@example.com", "subj", "body")
        assert sent is False

    async def test_no_recipient_skips_without_raising(self, monkeypatch):
        monkeypatch.setenv("SMTP_HOST", "smtp.example.com")
        get_settings.cache_clear()
        sent = await EmailService().send("", "subj", "body")
        assert sent is False

    async def test_configured_success_sends_and_returns_true(self, monkeypatch):
        monkeypatch.setenv("SMTP_HOST", "smtp.example.com")
        monkeypatch.setenv("SMTP_PORT", "587")
        get_settings.cache_clear()

        mock_server = MagicMock()
        mock_server.has_extn.return_value = True
        with patch("smtplib.SMTP") as mock_smtp:
            mock_smtp.return_value.__enter__.return_value = mock_server
            sent = await EmailService().send("a@example.com", "Subject", "Body text")

        assert sent is True
        mock_server.starttls.assert_called_once()
        mock_server.send_message.assert_called_once()
        sent_msg = mock_server.send_message.call_args[0][0]
        assert sent_msg["To"] == "a@example.com"
        assert sent_msg["Subject"] == "Subject"

    async def test_login_called_when_smtp_user_configured(self, monkeypatch):
        monkeypatch.setenv("SMTP_HOST", "smtp.example.com")
        monkeypatch.setenv("SMTP_USER", "user@example.com")
        monkeypatch.setenv("SMTP_PASSWORD", "hunter2")
        get_settings.cache_clear()

        mock_server = MagicMock()
        mock_server.has_extn.return_value = True
        with patch("smtplib.SMTP") as mock_smtp:
            mock_smtp.return_value.__enter__.return_value = mock_server
            await EmailService().send("a@example.com", "subj", "body")

        mock_server.login.assert_called_once_with("user@example.com", "hunter2")

    async def test_login_skipped_when_no_smtp_user(self, monkeypatch):
        monkeypatch.setenv("SMTP_HOST", "smtp.example.com")
        monkeypatch.delenv("SMTP_USER", raising=False)
        get_settings.cache_clear()

        mock_server = MagicMock()
        mock_server.has_extn.return_value = True
        with patch("smtplib.SMTP") as mock_smtp:
            mock_smtp.return_value.__enter__.return_value = mock_server
            await EmailService().send("a@example.com", "subj", "body")

        mock_server.login.assert_not_called()

    async def test_configured_but_connection_fails_is_fail_loud_not_raised(self, monkeypatch, caplog):
        monkeypatch.setenv("SMTP_HOST", "smtp.example.com")
        get_settings.cache_clear()

        with patch("smtplib.SMTP", side_effect=ConnectionRefusedError("nope")):
            sent = await EmailService().send("a@example.com", "subj", "body")

        assert sent is False  # never raises -- caller's mutating path stays intact
        assert any(r.levelname == "ERROR" for r in caplog.records), (
            "a configured-but-failing send must log loudly (ERROR), not fail silently"
        )

    async def test_configured_but_auth_fails_is_fail_loud_not_raised(self, monkeypatch, caplog):
        monkeypatch.setenv("SMTP_HOST", "smtp.example.com")
        monkeypatch.setenv("SMTP_USER", "user@example.com")
        monkeypatch.setenv("SMTP_PASSWORD", "wrong")
        get_settings.cache_clear()

        mock_server = MagicMock()
        mock_server.has_extn.return_value = True
        mock_server.login.side_effect = Exception("535 Authentication failed")
        with patch("smtplib.SMTP") as mock_smtp:
            mock_smtp.return_value.__enter__.return_value = mock_server
            sent = await EmailService().send("a@example.com", "subj", "body")

        assert sent is False
        assert any(r.levelname == "ERROR" for r in caplog.records)


# ---------------------------------------------------------------------------
# fire_and_forget
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
class TestFireAndForget:
    async def test_runs_the_coroutine(self):
        ran = {"v": False}

        async def _job():
            ran["v"] = True

        task = fire_and_forget(_job())
        await task
        assert ran["v"] is True

    async def test_survives_gc_pressure_between_schedule_and_completion(self):
        """The fire_and_forget module keeps a strong reference to every
        scheduled task (in a module-level set) precisely so a caller that
        drops its own reference (as every real call site does -- see
        InboxService._dispatch_gate_pending_email) doesn't risk the task
        being garbage-collected mid-flight.
        """
        import gc
        from app.services import email_service

        ran = {"v": False}

        async def _job():
            ran["v"] = True

        fire_and_forget(_job())  # no local reference kept, on purpose
        gc.collect()
        # Give the event loop a few turns: one to run the task, one more
        # for its add_done_callback (scheduled via call_soon) to fire.
        import asyncio
        for _ in range(3):
            await asyncio.sleep(0)
        assert ran["v"] is True
        assert len(email_service._background_tasks) == 0  # discarded on completion


# ---------------------------------------------------------------------------
# The shutdown drain (CHT-1634)
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
class TestShutdownDrain:
    """Emails queued just before a restart are waited for at shutdown, in
    the same bounded drain as push deliveries (CHT-1628)."""

    async def test_the_lifespan_waits_for_an_email_before_closing_the_database(self, db, monkeypatch):
        import asyncio
        import contextlib

        import app.main as main

        order = []

        async def noop(*args, **kwargs):
            return None

        async def close():
            order.append("closed")

        @contextlib.asynccontextmanager
        async def no_mcp():
            yield

        for name in ("init_oxyde", "bootstrap_if_empty", "verify_migrations_current", "_mcp_toolset_fingerprint"):
            monkeypatch.setattr(main, name, noop)
        monkeypatch.setattr(main, "close_oxyde", close)
        monkeypatch.setattr(main, "get_version_info", lambda *a, **k: None)
        monkeypatch.setattr(main, "mcp_lifespan", no_mcp)
        monkeypatch.setattr(main.settings, "secret_key", "x" * 32)

        async def send():
            await asyncio.sleep(0.05)
            order.append("sent")

        async with main.lifespan(main.app):
            fire_and_forget(send())
        assert order == ["sent", "closed"]

    async def test_what_an_email_schedules_is_waited_for_too(self):
        import asyncio

        from app.main import _drain_at_shutdown

        done = []

        async def second():
            await asyncio.sleep(0.01)
            done.append("second")

        async def first():
            await asyncio.sleep(0.01)
            fire_and_forget(second())
            done.append("first")

        fire_and_forget(first())
        assert await _drain_at_shutdown(5) is True
        assert done == ["first", "second"]

    async def test_the_drain_is_bounded_and_cancels_what_is_left(self, caplog):
        import asyncio
        import logging

        from app.main import _drain_at_shutdown
        from app.services import email_service

        task = fire_and_forget(asyncio.sleep(30))
        loop = asyncio.get_running_loop()
        started = loop.time()
        with caplog.at_level(logging.WARNING, logger="app.main"):
            assert await _drain_at_shutdown(0.05) is False
        assert loop.time() - started < 5
        await asyncio.sleep(0)
        assert task.cancelled()
        assert "still in flight after 0.05s" in caplog.text
        assert email_service.in_flight() == 0

    async def test_a_failing_drain_is_logged_and_shutdown_goes_on(self, monkeypatch, caplog):
        import logging

        import app.main as main

        async def broken():
            raise RuntimeError("drain broke")

        monkeypatch.setattr(main, "_drain_in_flight", broken)
        with caplog.at_level(logging.ERROR, logger="app.main"):
            assert await main._drain_at_shutdown(1) is False
        assert "could not drain" in caplog.text


# ---------------------------------------------------------------------------
# Inside a transaction: after the commit, never on a rollback (CHT-1673)
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
class TestFireAndForgetInATransaction:
    async def test_waits_for_the_commit(self, db):
        import asyncio

        from app.db.transactions import atomic

        ran = []

        async def _job():
            ran.append("sent")

        async with atomic():
            assert fire_and_forget(_job()) is None
            for _ in range(3):
                await asyncio.sleep(0)
            assert ran == []  # not before the write is there
        for _ in range(3):
            await asyncio.sleep(0)
        assert ran == ["sent"]

    async def test_never_runs_for_a_rollback(self, db):
        """Dropped and closed, so it neither runs nor lingers unawaited
        (asserted on the coroutine itself: a 'never awaited' warning goes
        to the unraisable hook and would not fail the test, PR #620
        review)."""
        import asyncio
        import inspect

        from app.db.transactions import atomic

        ran = []

        async def _job():
            ran.append("sent")

        refused, marked = _job(), _job()
        with pytest.raises(ValueError):
            async with atomic():
                fire_and_forget(refused)
                raise ValueError("refused")
        async with atomic() as tx:
            fire_and_forget(marked)
            tx.set_rollback()
        for _ in range(3):
            await asyncio.sleep(0)
        assert ran == []
        assert inspect.getcoroutinestate(refused) == inspect.CORO_CLOSED
        assert inspect.getcoroutinestate(marked) == inspect.CORO_CLOSED

    async def test_a_failing_commit_closes_it_too(self, db, monkeypatch):
        """PR #620 review, finding 2: the commit itself raising."""
        import inspect

        from app.db import transactions

        async def _job():
            pass

        coro = _job()
        tx = transactions.atomic()

        async def failing_exit(*args):
            raise RuntimeError("commit failed")

        await tx.__aenter__()
        fire_and_forget(coro)
        real_exit = tx._inner.__aexit__
        monkeypatch.setattr(tx._inner, "__aexit__", failing_exit)
        with pytest.raises(RuntimeError):
            await tx.__aexit__(None, None, None)
        await real_exit(RuntimeError, RuntimeError("x"), None)  # roll the real transaction back
        assert inspect.getcoroutinestate(coro) == inspect.CORO_CLOSED

    async def test_a_failed_savepoint_drops_only_its_own(self, db):
        import asyncio

        from app.db.transactions import atomic

        ran = []

        async def _job(name):
            ran.append(name)

        async with atomic():
            fire_and_forget(_job("outer"))
            with pytest.raises(ValueError):
                async with atomic():
                    fire_and_forget(_job("inner"))
                    raise ValueError("savepoint refused")
        for _ in range(3):
            await asyncio.sleep(0)
        assert ran == ["outer"]


@pytest.mark.asyncio
class TestGatePendingEmailOnAKeyedClose:
    """The ticket's case (PR #620 review, finding 4): a keyed issue PATCH
    that opens a GATE close runs in one transaction, so its gate-pending
    email is deferred to the commit; an unkeyed one sends at once."""

    async def _close(self, client, agent_headers, issue, gate_close_ritual, key):
        from unittest.mock import patch as mock_patch

        from app.db import transactions
        from app.services import inbox_service

        calls = []
        real = inbox_service.fire_and_forget

        def spy(coro):
            calls.append(transactions.active())
            return real(coro)

        headers = {**agent_headers, **({"Idempotency-Key": key} if key else {})}
        with mock_patch.object(inbox_service, "fire_and_forget", spy), \
             mock_patch("app.services.email_service.EmailService.is_configured", return_value=True):
            resp = await client.patch(f"/api/issues/{issue.id}", json={"status": "done"}, headers=headers)
        assert resp.status_code == 409, resp.text
        return calls

    async def test_keyed_waits_for_the_commit(self, client, agent_headers, test_issue, gate_close_ritual):
        calls = await self._close(client, agent_headers, test_issue, gate_close_ritual, "k-gate")
        assert calls and all(calls)

    async def test_unkeyed_sends_at_once(self, client, agent_headers, test_issue, gate_close_ritual):
        calls = await self._close(client, agent_headers, test_issue, gate_close_ritual, None)
        assert calls and not any(calls)
