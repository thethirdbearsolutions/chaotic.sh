"""Tests for `chaotic await`.

Focused on the behaviors the docs commit to: command-tree shape, type-token
vocabulary, exit-code mapping, scope-resolution errors, --until predicate
contract, and the JSON output discipline. Polling itself is exercised via
a controllable fetch function so tests don't need a running server.
"""
from datetime import datetime, timedelta, timezone
import os
import signal
import time
import json

import pytest

from cli.scope import NoTeamToDefault
from cli.commands import await_cmd, await_events, await_poll
from cli.commands.shared import parse_duration


# ---------------------------------------------------------------------------
# Pure helpers (no Click runner, no patching needed)
# ---------------------------------------------------------------------------


class TestParseDuration:
    """Covers cli.commands.shared.parse_duration, exercised here (and via
    await's own --timeout tests below) since await was its original/only
    caller before CHT-1246 gave `issue start/claim --lease` a second one
    and the helper moved to shared.py. See test_issue_actions.py for the
    --lease-specific flag_name wiring.
    """

    def test_none_means_no_timeout(self):
        assert parse_duration(None) is None
        assert parse_duration("") is None
        assert parse_duration("   ") is None

    def test_bare_integer_is_seconds(self):
        assert parse_duration("30") == 30.0

    def test_unit_suffixes(self):
        assert parse_duration("30s") == 30.0
        assert parse_duration("5m") == 300.0
        assert parse_duration("2h") == 7200.0
        assert parse_duration("1d") == 86400.0

    def test_compound(self):
        assert parse_duration("1h30m") == 5400.0

    def test_compound_with_whitespace(self):
        assert parse_duration("1h 30m") == 5400.0
        assert parse_duration(" 30 s ") == 30.0

    def test_zero_is_rejected(self):
        import click
        for spec in ("0", "0s", "0m", "0h0m0s"):
            with pytest.raises(click.BadParameter) as exc_info:
                parse_duration(spec)
            assert "zero" in str(exc_info.value)

    def test_malformed_raises(self):
        import click
        for spec in ("nope", "abc30", "5x", "30ss", "-5m"):
            with pytest.raises(click.BadParameter):
                parse_duration(spec)

    def test_flag_name_customizes_error_text(self):
        import click
        with pytest.raises(click.BadParameter) as exc_info:
            parse_duration("0", flag_name="--lease")
        assert "--lease" in str(exc_info.value)


class TestTypeTokenResolution:
    def test_none_means_any(self):
        assert await_events._resolve_type_filter(None) is None
        assert await_events._resolve_type_filter("any") is None

    def test_single_token(self):
        assert await_events._resolve_type_filter("commented") == {
            "commented", "doc_commented",
        }

    def test_multiple_tokens_union(self):
        out = await_events._resolve_type_filter("status_changed,assigned")
        assert out == {"status_changed", "assigned"}

    def test_any_anywhere_means_no_filter(self):
        # If 'any' appears in a comma list, the whole spec is no-filter.
        assert await_events._resolve_type_filter("commented,any") is None

    def test_unknown_token_raises(self):
        import click
        with pytest.raises(click.BadParameter):
            await_events._resolve_type_filter("not_a_real_token")

    def test_intent_and_ritual_tokens_map_to_new_enum_values(self):
        # These are the wake events the future use case (and the agent
        # await harness) depends on.
        assert await_events._resolve_type_filter("intent_opened") == {"intent_opened"}
        assert await_events._resolve_type_filter("intent_cleared") == {"intent_cleared"}
        assert await_events._resolve_type_filter("intent_canceled") == {"intent_canceled"}
        assert await_events._resolve_type_filter("approved") == {"ritual_approved"}
        assert await_events._resolve_type_filter("attested") == {"ritual_attested"}

    def test_doc_deleted_is_awaitable(self):
        assert await_events._resolve_type_filter("deleted") == {"doc_deleted"}

    def test_every_backend_activity_type_has_a_token(self):
        # Forward direction (token → wire) is pinned above; this pins
        # the reverse: every wire value the backend can emit must be
        # reachable through some logical token, or the next backend
        # enum addition silently drops out of the CLI surface.
        import importlib.util
        from pathlib import Path

        enums_path = (
            Path(__file__).resolve().parents[2] / "backend" / "app" / "enums.py"
        )
        spec = importlib.util.spec_from_file_location("backend_enums", enums_path)
        backend_enums = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(backend_enums)

        covered = {
            wire
            for wires in await_events.TYPE_TOKEN_TO_WIRE.values()
            for wire in wires
        }
        backend_values = {e.value for e in backend_enums.ActivityType} | {
            e.value for e in backend_enums.DocumentActivityType
        }
        missing = backend_values - covered
        assert not missing, (
            f"Backend activity types with no await token: {sorted(missing)}"
        )


class TestEventScopeMatching:
    def test_issue_scope_matches_issue_events(self):
        scope = {"issue_id": "iss_1"}
        assert await_events._event_matches_scope({"issue_id": "iss_1"}, scope)
        assert not await_events._event_matches_scope({"issue_id": "iss_2"}, scope)

    def test_ritual_name_matches_field_name_or_new_value(self):
        scope = {"ritual_name": "code-review"}
        # RITUAL_ATTESTED puts the ritual name in field_name.
        assert await_events._event_matches_scope(
            {"activity_type": "ritual_attested",
             "field_name": "code-review", "new_value": None},
            scope,
        )
        # RITUAL_APPROVED puts the ritual name in new_value.
        assert await_events._event_matches_scope(
            {"activity_type": "ritual_approved",
             "field_name": "status", "new_value": "code-review"},
            scope,
        )
        # Mismatch on both is rejected.
        assert not await_events._event_matches_scope(
            {"activity_type": "ritual_attested",
             "field_name": "other", "new_value": "other"},
            scope,
        )

    def test_ritual_name_match_is_per_activity_type_field(self):
        scope = {"ritual_name": "code-review"}
        # ATTESTED must match on field_name only; new_value carries the
        # attestation note, which could coincidentally equal the name.
        assert not await_events._event_matches_scope(
            {"activity_type": "ritual_attested",
             "field_name": "other", "new_value": "code-review"},
            scope,
        )
        # APPROVED must match on new_value only.
        assert not await_events._event_matches_scope(
            {"activity_type": "ritual_approved",
             "field_name": "code-review", "new_value": "other"},
            scope,
        )

    def test_ritual_scope_rejects_non_ritual_events(self):
        # A status named like the ritual must NOT wake the ritual wait.
        scope = {"ritual_name": "code-review"}
        assert not await_events._event_matches_scope(
            {"activity_type": "status_changed",
             "field_name": "status", "new_value": "code-review"},
            scope,
        )
        assert not await_events._event_matches_scope(
            {"activity_type": "moved_to_sprint",
             "field_name": None, "new_value": "code-review"},
            scope,
        )
        assert not await_events._event_matches_scope(
            {"activity_type": "commented",
             "field_name": "code-review", "new_value": None},
            scope,
        )

    def test_ritual_ticket_id_restricts_to_issue(self):
        scope = {"ritual_name": "x", "ritual_ticket_id": "iss_1"}
        assert await_events._event_matches_scope(
            {"activity_type": "ritual_attested",
             "field_name": "x", "issue_id": "iss_1"},
            scope,
        )
        assert not await_events._event_matches_scope(
            {"activity_type": "ritual_attested",
             "field_name": "x", "issue_id": "iss_2"},
            scope,
        )

    def test_intent_events_rejected_without_ticket_scope(self):
        # Intent events don't carry a ritual name (the intent covers all
        # claim/close-blocking rituals on the issue). Under
        # `await ritual NAME` without --ticket, we can't soundly
        # attribute an intent event to a named ritual, so we skip them.
        scope = {"ritual_name": "code-review"}
        for activity_type in ("intent_opened", "intent_cleared", "intent_canceled"):
            assert not await_events._event_matches_scope(
                {"activity_type": activity_type,
                 "issue_id": "iss_1",
                 "field_name": None,
                 "new_value": "close"},
                scope,
            ), f"{activity_type} should not match ritual-name-only scope"

    def test_intent_events_match_when_ticket_scope_present(self):
        # With --ticket (ritual_ticket_id), intent events are accepted
        # if the event's issue matches. The activity_type filter is
        # what gates the lifecycle event.
        scope = {"ritual_name": "code-review", "ritual_ticket_id": "iss_1"}
        for activity_type in ("intent_opened", "intent_cleared", "intent_canceled"):
            assert await_events._event_matches_scope(
                {"activity_type": activity_type,
                 "issue_id": "iss_1",
                 "field_name": None,
                 "new_value": "close"},
                scope,
            ), f"{activity_type} should match when ticket scope is present"
            # Wrong issue is still rejected.
            assert not await_events._event_matches_scope(
                {"activity_type": activity_type,
                 "issue_id": "iss_2",
                 "field_name": None,
                 "new_value": "close"},
                scope,
            )


class TestEventTypeFiltering:
    def test_none_filter_matches_all(self):
        assert await_events._event_matches_type(
            {"activity_type": "commented"}, None,
        )

    def test_set_filter_includes_doc_variants(self):
        wire = await_events._resolve_type_filter("commented")
        assert await_events._event_matches_type(
            {"activity_type": "commented"}, wire,
        )
        assert await_events._event_matches_type(
            {"activity_type": "doc_commented"}, wire,
        )
        assert not await_events._event_matches_type(
            {"activity_type": "status_changed"}, wire,
        )


# ---------------------------------------------------------------------------
# Transient error classification
# ---------------------------------------------------------------------------


class TestIsTransient:
    def test_connect_error_is_transient(self):
        import httpx
        assert await_poll._is_transient(httpx.ConnectError("boom"))

    def test_timeout_is_transient(self):
        import httpx
        assert await_poll._is_transient(httpx.TimeoutException("boom"))

    def test_apierror_without_status_code_is_transient(self):
        # The non-server-response form of APIError (e.g. local failure
        # before a status code is known). Treat as transient so a wait
        # doesn't die on a momentary blip.
        assert await_poll._is_transient(await_cmd.APIError("network blip"))

    def test_apierror_429_is_transient(self):
        assert await_poll._is_transient(
            await_cmd.APIError("rate limited", status_code=429),
        )

    def test_apierror_5xx_is_transient(self):
        for code in (500, 502, 503, 504):
            assert await_poll._is_transient(
                await_cmd.APIError("server err", status_code=code),
            ), code

    def test_apierror_4xx_not_transient(self):
        # Auth/perm failures won't self-heal — kill the wait fast.
        for code in (400, 401, 403, 404, 422):
            assert not await_poll._is_transient(
                await_cmd.APIError("client err", status_code=code),
            ), code

    def test_apierror_evaluation_does_not_raise(self):
        # Regression guard against the bug where APIError.status_code
        # didn't exist and `_is_transient` blew up with AttributeError
        # on every server error, killing all retries.
        try:
            await_poll._is_transient(await_cmd.APIError("boom"))
        except AttributeError as exc:
            pytest.fail(f"_is_transient must not raise AttributeError: {exc}")

    def test_network_family_is_transient(self):
        import httpx
        for exc in (
            httpx.ReadError("boom"),
            httpx.WriteError("boom"),
            httpx.CloseError("boom"),
            httpx.RemoteProtocolError("boom"),
            httpx.ProxyError("boom"),
            httpx.ReadTimeout("boom"),
            httpx.ConnectTimeout("boom"),
        ):
            assert await_poll._is_transient(exc), type(exc).__name__

    def test_misconfiguration_is_not_transient(self):
        # A typo'd API URL must fail loud at startup, not silently
        # back off for hours and exit 124.
        import httpx
        for exc in (
            httpx.UnsupportedProtocol("no scheme"),
            httpx.InvalidURL("garbage"),
            httpx.DecodingError("bad body"),
            httpx.TooManyRedirects("loop"),
            ValueError("not httpx at all"),
        ):
            assert not await_poll._is_transient(exc), type(exc).__name__


# ---------------------------------------------------------------------------
# Rendered (non-JSON) output
# ---------------------------------------------------------------------------


def _strip_ansi(s: str) -> str:
    import re as _re
    return _re.sub(r"\x1b\[[0-9;]*m", "", s)


class TestRenderEventLine:
    def test_basic_event_renders_all_visible_fields(self):
        event = {
            "created_at": "2026-05-11T14:22:07Z",
            "activity_type": "commented",
            "user_name": "ali",
            "issue_identifier": "CHT-1334",
            "issue_title": "Polling await command",
        }
        line = _strip_ansi(await_events._render_event_line(event))
        assert "2026-05-11 14:22:07" in line
        assert "commented" in line
        assert "CHT-1334" in line
        assert '"Polling await command"' in line
        assert "by ali" in line

    def test_an_approval_shows_the_approvers_note(self):
        """CHT-2359: whoever waits on the review reads the answer here."""
        event = {
            "activity_type": "ritual_approved", "user_name": "bob", "issue_identifier": "ENG-1",
            "new_value": "design-review", "field_name": "Option B, otherwise good",
        }
        line = _strip_ansi(await_events._render_event_line(event))
        assert "→ design-review note: Option B, otherwise good" in line
        assert "note:" not in _strip_ansi(await_events._render_event_line({**event, "field_name": None}))

    def test_status_change_shows_old_to_new(self):
        event = {
            "created_at": "2026-05-11T14:22:07Z",
            "activity_type": "status_changed",
            "user_name": "ali",
            "issue_identifier": "CHT-1334",
            "old_value": "todo",
            "new_value": "in_review",
        }
        line = _strip_ansi(await_events._render_event_line(event))
        assert "todo → in_review" in line

    def test_status_change_with_only_new_value(self):
        event = {
            "created_at": "2026-05-11T14:22:07Z",
            "activity_type": "status_changed",
            "user_name": "ali",
            "issue_identifier": "CHT-1334",
            "new_value": "done",
        }
        line = _strip_ansi(await_events._render_event_line(event))
        assert "→ done" in line

    def test_comment_event_omits_arrow(self):
        # Non-transition events shouldn't render an arrow even when
        # new_value is set (e.g. comment text snippets in future).
        event = {
            "activity_type": "commented",
            "user_name": "ali",
            "issue_identifier": "CHT-1334",
            "new_value": "looks great",
        }
        line = _strip_ansi(await_events._render_event_line(event))
        assert "→" not in line
        assert "(looks great)" in line

    def test_missing_fields_do_not_crash(self):
        # Partial event — no user, no target, no timestamp.
        line = _strip_ansi(await_events._render_event_line({}))
        assert "?" in line  # falls back gracefully

    def test_multiline_attestation_note_stays_one_line(self):
        line = await_events._render_event_line({
            "created_at": "2026-05-11T14:22:07Z",
            "activity_type": "ritual_attested",
            "issue_identifier": "CHT-1334",
            "user_name": "ali",
            "new_value": "looks great\n\nreviewed the whole diff\ncarefully",
        })
        assert "\n" not in _strip_ansi(line)

    def test_long_value_is_truncated(self):
        long_note = "x" * 500
        line = _strip_ansi(await_events._render_event_line({
            "created_at": "2026-05-11T14:22:07Z",
            "activity_type": "ritual_attested",
            "issue_identifier": "CHT-1334",
            "user_name": "ali",
            "new_value": long_note,
        }))
        assert long_note not in line
        assert "…" in line

    def test_summarize_value_short_values_unchanged(self):
        assert await_events._summarize_value("in_review") == "in_review"

    def test_summarize_value_collapses_whitespace(self):
        assert await_events._summarize_value("a\n\n b\tc") == "a b c"

    def test_falls_back_to_user_id_when_no_name(self):
        event = {"activity_type": "commented", "user_id": "u_42"}
        line = _strip_ansi(await_events._render_event_line(event))
        assert "by u_42" in line


# ---------------------------------------------------------------------------
# --until predicate contract
# ---------------------------------------------------------------------------


class TestNormalizeEvent:
    def test_all_contract_keys_present_even_when_backend_omits(self):
        out = await_events._normalize_event({"id": "e1", "activity_type": "commented"})
        for key in await_events._EVENT_SCHEMA_KEYS:
            assert key in out, key
        assert out["id"] == "e1"
        assert out["document_id"] is None
        assert out["sprint_name"] is None

    def test_unknown_backend_fields_pass_through(self):
        out = await_events._normalize_event({"id": "e1", "future_field": 7})
        assert out["future_field"] == 7

    def test_emitted_json_carries_full_contract(self, capsys):
        await_events._emit_event({"id": "e1"}, json_output=True)
        line = capsys.readouterr().out
        assert line.endswith("\n")
        parsed = json.loads(line)
        assert set(await_events._EVENT_SCHEMA_KEYS) <= set(parsed)

    def test_predicate_stdin_carries_full_contract(self):
        # `grep document_id` only matches if the normalized key is
        # present on an event the backend sent without it.
        assert await_events._run_until_predicate(
            "grep -q document_id", {"id": "e1"},
        ) is True


class TestUntilPredicate:
    def test_zero_exit_means_match(self):
        assert await_events._run_until_predicate(
            "exit 0", {"id": "x"},
        ) is True

    def test_wedged_predicate_raises_predicate_broken(self, monkeypatch):
        # A predicate that outlives the execution ceiling must surface
        # as PredicateExecutionError, not hang the poll loop forever.
        monkeypatch.setattr(await_events, "_UNTIL_TIMEOUT_SECS", 0.2)
        with pytest.raises(await_events.PredicateExecutionError) as exc_info:
            await_events._run_until_predicate("sleep 10", {"id": "x"})
        assert "did not finish" in str(exc_info.value)

    def test_fast_predicate_unaffected_by_ceiling(self):
        assert await_events._run_until_predicate("true", {"id": "x"}) is True

    def test_nonzero_exit_means_keep_polling(self):
        assert await_events._run_until_predicate(
            "exit 1", {"id": "x"},
        ) is False

    def test_command_not_found_raises_predicate_broken(self):
        # Shell exit 127 = command not found. Predicate is genuinely
        # broken (jq not installed, typo, etc.) and we surface as a
        # fatal error rather than polling forever.
        with pytest.raises(await_events.PredicateExecutionError):
            await_events._run_until_predicate(
                "this_binary_does_not_exist_anywhere_12345", {"id": "x"},
            )

    def test_event_piped_to_stdin(self, tmp_path):
        # Write stdin to a file via the predicate, then assert the file
        # contains our event JSON. Demonstrates the event-on-stdin contract.
        sink = tmp_path / "payload.json"
        cmd = f"cat > {sink}"
        await_events._run_until_predicate(cmd, {"id": "evt_42"})
        data = json.loads(sink.read_text())
        assert data["id"] == "evt_42"
        # The predicate sees the normalized (contract-complete) shape.
        assert set(await_events._EVENT_SCHEMA_KEYS) <= set(data)

    def test_event_not_interpolated_into_command(self, tmp_path):
        # An adversarial event value containing shell metacharacters must
        # NOT be interpolated into CMD. The predicate sees it on stdin,
        # not in argv.
        sink = tmp_path / "out.json"
        evt = {"id": "$(touch /tmp/should_not_exist_chaotic_test)"}
        await_events._run_until_predicate(f"cat > {sink}", evt)
        # Confirm the metacharacter survived as a literal string.
        assert json.loads(sink.read_text())["id"].startswith("$(")


# ---------------------------------------------------------------------------
# Polling loop
# ---------------------------------------------------------------------------


def _event(eid, ts, **extra):
    return {"id": eid, "created_at": ts.isoformat(), **extra}


class TestPollingLoop:
    def test_wakes_on_first_matching_event(self):
        watermark = datetime(2026, 1, 1, tzinfo=timezone.utc)
        later = watermark + timedelta(seconds=10)
        events = [
            _event("e1", later, activity_type="commented", user_id="u1"),
        ]

        def fetch(skip, limit):
            return events

        result = await_poll._poll(
            fetch,
            watermark=watermark,
            scope={},
            type_filter=None,
            exclude_user_id=None,
            until_cmd=None,
            timeout_secs=5,
            interval_secs=0.01,
        )
        assert result["id"] == "e1"

    def test_skips_events_before_watermark(self):
        watermark = datetime(2026, 1, 1, tzinfo=timezone.utc)
        before = watermark - timedelta(seconds=10)
        after = watermark + timedelta(seconds=5)
        events = [
            _event("old", before, activity_type="commented"),
            _event("new", after, activity_type="commented"),
        ]

        def fetch(skip, limit):
            return events

        result = await_poll._poll(
            fetch, watermark=watermark, scope={}, type_filter=None,
            exclude_user_id=None, until_cmd=None,
            timeout_secs=5, interval_secs=0.01,
        )
        assert result["id"] == "new"

    def test_returns_none_on_timeout_with_no_matches(self):
        watermark = datetime(2026, 1, 1, tzinfo=timezone.utc)

        def fetch(skip, limit):
            return []

        result = await_poll._poll(
            fetch, watermark=watermark, scope={}, type_filter=None,
            exclude_user_id=None, until_cmd=None,
            timeout_secs=0.2, interval_secs=0.05,
        )
        assert result is None

    def test_excludes_self_authored_events(self):
        watermark = datetime(2026, 1, 1, tzinfo=timezone.utc)
        later = watermark + timedelta(seconds=10)
        events = [
            _event("mine", later, activity_type="commented", user_id="me"),
        ]

        def fetch(skip, limit):
            return events

        result = await_poll._poll(
            fetch, watermark=watermark, scope={}, type_filter=None,
            exclude_user_id="me", until_cmd=None,
            timeout_secs=0.2, interval_secs=0.05,
        )
        # Excluded → no match → timeout.
        assert result is None

    def test_lease_expired_exempt_from_self_filter(self):
        """CHT-1246 (PR #217 review finding 2): a lease_expired event's
        user_id is the *former holder* by attribution -- the release is a
        system action. The headline flow is an agent awaiting its own
        lease's expiry, so the default exclude-self must not swallow it."""
        watermark = datetime(2026, 1, 1, tzinfo=timezone.utc)
        later = watermark + timedelta(seconds=10)
        events = [
            _event("mine", later, activity_type="lease_expired", user_id="me"),
        ]

        def fetch(skip, limit):
            return events

        result = await_poll._poll(
            fetch, watermark=watermark, scope={}, type_filter={"lease_expired"},
            exclude_user_id="me", until_cmd=None,
            timeout_secs=0.2, interval_secs=0.05,
        )
        assert result is not None
        assert result["id"] == "mine"

    def test_event_is_self_helper_exempts_lease_expired(self):
        assert await_events._event_is_self(
            {"activity_type": "commented", "user_id": "me"}, "me",
        ) is True
        assert await_events._event_is_self(
            {"activity_type": "lease_expired", "user_id": "me"}, "me",
        ) is False

    def test_type_filter_rejects_non_matching(self):
        watermark = datetime(2026, 1, 1, tzinfo=timezone.utc)
        later = watermark + timedelta(seconds=10)
        events = [
            _event("e1", later, activity_type="updated"),
        ]

        def fetch(skip, limit):
            return events

        result = await_poll._poll(
            fetch, watermark=watermark, scope={},
            type_filter={"commented"},
            exclude_user_id=None, until_cmd=None,
            timeout_secs=0.2, interval_secs=0.05,
        )
        assert result is None

    def test_until_predicate_filters_candidates(self):
        watermark = datetime(2026, 1, 1, tzinfo=timezone.utc)
        later = watermark + timedelta(seconds=10)
        # First event is rejected by predicate (exit 1); second matches.
        events = [
            _event("reject", later, activity_type="commented", new_value="no"),
            _event(
                "accept",
                later + timedelta(seconds=1),
                activity_type="commented",
                new_value="yes",
            ),
        ]

        def fetch(skip, limit):
            return events

        result = await_poll._poll(
            fetch, watermark=watermark, scope={}, type_filter=None,
            exclude_user_id=None,
            until_cmd='grep -q yes',
            timeout_secs=2, interval_secs=0.05,
        )
        assert result["id"] == "accept"

    def test_seen_ids_prevent_double_emission(self):
        # If the server returns the same row across multiple polls,
        # we should still wake on it exactly once.
        watermark = datetime(2026, 1, 1, tzinfo=timezone.utc)
        later = watermark + timedelta(seconds=10)
        events = [_event("e1", later, activity_type="commented")]
        call_count = {"n": 0}

        def fetch(skip, limit):
            call_count["n"] += 1
            return events

        result = await_poll._poll(
            fetch, watermark=watermark, scope={}, type_filter=None,
            exclude_user_id=None, until_cmd=None,
            timeout_secs=2, interval_secs=0.05,
        )
        # First call returns the event; loop exits immediately.
        assert result["id"] == "e1"
        assert call_count["n"] == 1

    def test_transient_error_retries_and_recovers(self, monkeypatch, capsys):
        import httpx
        monkeypatch.setattr(await_poll, "_BACKOFF_SCHEDULE", (0.01, 0.02))
        watermark = datetime(2026, 1, 1, tzinfo=timezone.utc)
        later = watermark + timedelta(seconds=10)
        calls = {"n": 0}

        def fetch(skip, limit):
            calls["n"] += 1
            if calls["n"] == 1:
                raise httpx.ConnectError("blip")
            return [_event("e1", later, activity_type="commented")]

        result = await_poll._poll(
            fetch, watermark=watermark, scope={}, type_filter=None,
            exclude_user_id=None, until_cmd=None,
            timeout_secs=5, interval_secs=0.01,
        )
        assert result["id"] == "e1"
        assert calls["n"] == 2
        assert "retrying" in capsys.readouterr().err

    def test_non_transient_error_propagates(self):
        watermark = datetime(2026, 1, 1, tzinfo=timezone.utc)

        def fetch(skip, limit):
            raise await_cmd.APIError("forbidden", status_code=403)

        with pytest.raises(await_cmd.APIError):
            await_poll._poll(
                fetch, watermark=watermark, scope={}, type_filter=None,
                exclude_user_id=None, until_cmd=None,
                timeout_secs=5, interval_secs=0.01,
            )

    def test_event_at_exact_watermark_is_candidate(self):
        # Servers that truncate created_at to the second can stamp an
        # event in the same instant the wait starts. Equal-timestamp
        # events must be candidates (strict-less-than filter).
        watermark = datetime(2026, 1, 1, tzinfo=timezone.utc)
        events = [_event("e1", watermark, activity_type="commented")]

        def fetch(skip, limit):
            return events

        result = await_poll._poll(
            fetch, watermark=watermark, scope={}, type_filter=None,
            exclude_user_id=None, until_cmd=None,
            timeout_secs=5, interval_secs=0.01,
        )
        assert result["id"] == "e1"

    def test_wakes_on_event_beyond_first_page(self):
        # A burst larger than one page (e.g. after a backoff window)
        # must not drop the older events past page 1.
        watermark = datetime(2026, 1, 1, tzinfo=timezone.utc)
        target = _event(
            "target", watermark + timedelta(seconds=1),
            activity_type="commented",
        )
        page1 = [
            _event(f"noise{i}", watermark + timedelta(seconds=500 - i),
                   activity_type="updated")
            for i in range(await_poll._PAGE_LIMIT)
        ]
        page2 = [target, _event("old", watermark - timedelta(seconds=5),
                                activity_type="commented")]

        def fetch(skip, limit):
            if skip == 0:
                return page1
            if skip == await_poll._PAGE_LIMIT:
                return page2
            return []

        result = await_poll._poll(
            fetch, watermark=watermark, scope={},
            type_filter={"commented"},
            exclude_user_id=None, until_cmd=None,
            timeout_secs=5, interval_secs=0.01,
        )
        assert result["id"] == "target"


class TestFetchNewPages:
    def _full_page(self, base_ts, n_start):
        return [
            _event(f"e{n_start + i}", base_ts - timedelta(seconds=i))
            for i in range(await_poll._PAGE_LIMIT)
        ]

    def test_short_page_ends_walk(self):
        floor = datetime(2026, 1, 1, tzinfo=timezone.utc)
        calls = []

        def fetch(skip, limit):
            calls.append((skip, limit))
            return [_event("e1", floor + timedelta(seconds=1))]

        rows = await_poll._fetch_new_pages(fetch, floor)
        assert len(rows) == 1
        assert calls == [(0, await_poll._PAGE_LIMIT)]

    def test_walk_stops_when_page_reaches_floor(self):
        floor = datetime(2026, 1, 1, tzinfo=timezone.utc)
        # Page 1 entirely above floor; page 2 crosses it.
        page1 = self._full_page(floor + timedelta(seconds=1000), 0)
        page2 = [_event("below", floor - timedelta(seconds=1))] * await_poll._PAGE_LIMIT
        calls = []

        def fetch(skip, limit):
            calls.append(skip)
            return page1 if skip == 0 else page2

        rows = await_poll._fetch_new_pages(fetch, floor)
        assert calls == [0, await_poll._PAGE_LIMIT]
        assert len(rows) == 2 * await_poll._PAGE_LIMIT

    def test_depth_cap_warns_and_stops(self, capsys):
        floor = datetime(2026, 1, 1, tzinfo=timezone.utc)
        calls = []

        def fetch(skip, limit):
            calls.append(skip)
            # Every page full and entirely above the floor.
            return self._full_page(
                floor + timedelta(seconds=10_000_000 - skip), skip,
            )

        await_poll._fetch_new_pages(fetch, floor)
        assert len(calls) == await_poll._MAX_PAGES
        assert "may be missed" in capsys.readouterr().err

    def test_rows_without_timestamps_do_not_break_walk(self):
        floor = datetime(2026, 1, 1, tzinfo=timezone.utc)

        def fetch(skip, limit):
            return [{"id": "no-ts"}]

        rows = await_poll._fetch_new_pages(fetch, floor)
        assert rows == [{"id": "no-ts"}]


class TestPruneSeen:
    def test_prunes_entries_older_than_floor(self):
        floor = datetime(2026, 1, 1, tzinfo=timezone.utc)
        seen = {
            "old": floor - timedelta(seconds=1),
            "at-floor": floor,
            "new": floor + timedelta(seconds=1),
        }
        await_poll._prune_seen(seen, floor)
        assert sorted(seen) == ["at-floor", "new"]

    def test_empty_map_is_fine(self):
        seen: dict = {}
        await_poll._prune_seen(seen, datetime(2026, 1, 1, tzinfo=timezone.utc))
        assert seen == {}


# ---------------------------------------------------------------------------
# Command-tree shape (Click-level)
# ---------------------------------------------------------------------------


class TestCommandTree:
    def test_all_documented_subcommands_register(self):
        import click

        @click.group()
        def root():
            pass

        await_cmd.register(root)
        await_group = root.commands["await"]
        assert sorted(await_group.commands) == [
            "doc", "docs", "issue", "issues", "me",
            "project", "ritual", "rituals", "sprint", "team",
        ]

    def test_help_includes_subcommand_listing(self):
        from click.testing import CliRunner
        import click

        @click.group()
        def root():
            pass

        await_cmd.register(root)
        runner = CliRunner()
        result = runner.invoke(root, ["await", "--help"])
        assert result.exit_code == 0
        for sub in ("issue", "issues", "doc", "docs", "project",
                    "sprint", "team", "ritual", "rituals"):
            assert sub in result.output

    def test_group_help_includes_warm_examples(self):
        # The await group's --help is the entry point a confused human
        # sees first. It should ship concrete examples and the
        # singular/plural map, not just "see subcommand --help".
        from click.testing import CliRunner
        import click

        @click.group()
        def root():
            pass

        await_cmd.register(root)
        runner = CliRunner()
        result = runner.invoke(root, ["await", "--help"])
        assert result.exit_code == 0
        # Examples block.
        assert "chaotic await issue CHT-1334" in result.output
        # Singular/plural map.
        assert "Singular subcommands" in result.output
        assert "Plural subcommands" in result.output

    def test_singular_and_plural_subcommands_cross_reference(self):
        # A user who runs `chaotic await issue --help` should learn
        # about `await issues` (and vice versa). Same for doc/docs and
        # ritual/rituals.
        from click.testing import CliRunner
        import click

        @click.group()
        def root():
            pass

        await_cmd.register(root)
        runner = CliRunner()

        pairs = [
            ("issue", "issues"),
            ("issues", "issue"),
            ("doc", "docs"),
            ("docs", "doc"),
            ("ritual", "rituals"),
            ("rituals", "ritual"),
        ]
        for cmd, sibling in pairs:
            result = runner.invoke(root, ["await", cmd, "--help"])
            assert result.exit_code == 0, f"await {cmd} --help failed"
            assert f"await {sibling}" in result.output, (
                f"`chaotic await {cmd} --help` should mention "
                f"`chaotic await {sibling}`; got:\n{result.output}"
            )

    def test_ritual_help_names_its_default_type_filter(self):
        # The auto-applied default filter used to be invisible magic;
        # --help must disclose it, in text that matches the constant
        # actually applied.
        from click.testing import CliRunner
        import click

        @click.group()
        def root():
            pass

        await_cmd.register(root)
        runner = CliRunner()

        for cmd in ("ritual", "rituals"):
            result = runner.invoke(root, ["await", cmd, "--help"])
            assert result.exit_code == 0
            assert await_events._RITUAL_DEFAULT_TYPES in result.output, (
                f"`await {cmd} --help` should disclose the default "
                f"--type filter; got:\n{result.output}"
            )

    def test_ritual_help_does_not_point_at_readme(self):
        # "see README" in --help is the universal 'I gave up
        # explaining' tell; the help should carry its own explanation.
        from click.testing import CliRunner
        import click

        @click.group()
        def root():
            pass

        await_cmd.register(root)
        runner = CliRunner()
        result = runner.invoke(root, ["await", "ritual", "--help"])
        assert "README" not in result.output

    def test_issues_subcommand_rejects_assignee_flag(self):
        # `--assignee` used to be accepted-but-ignored; that silent
        # no-op was misleading harness authors. The flag is removed
        # until we wire up real assignee filtering — Click should
        # surface a "No such option" error (exit 2).
        from click.testing import CliRunner
        import click

        @click.group()
        def root():
            pass

        await_cmd.register(root)
        runner = CliRunner()
        result = runner.invoke(
            root, ["await", "issues", "--assignee", "me", "--timeout", "1s"],
        )
        assert result.exit_code != 0
        assert "assignee" in (result.output or "").lower() or \
               "assignee" in str(result.exception or "").lower()


# ---------------------------------------------------------------------------
# _await_event: principal resolution failure must fail fast
# ---------------------------------------------------------------------------


class TestPrincipalResolutionFailFast:
    def test_await_event_fails_when_whoami_raises_and_include_self_off(
        self, monkeypatch,
    ):
        # Without a resolvable principal id and --include-self OFF, the
        # implementation cannot enforce the documented "default OFF"
        # filter. Silently flipping the default would self-trigger the
        # exact wake loop the default was designed to prevent — so we
        # fail fast instead.
        def boom():
            raise await_cmd.APIError("unauthorized", status_code=401)

        monkeypatch.setattr(await_cmd, "_resolve_principal_id", boom)

        with pytest.raises(SystemExit) as excinfo:
            await_cmd._await_event(
                team_id="team_x",
                project_id=None,
                scope={},
                type_spec=None,
                include_self=False,
                timeout_spec="1s",
                json_output=False,
                until_cmd=None,
            )
        assert excinfo.value.code == 1

    def test_await_event_fails_when_whoami_returns_no_id_and_include_self_off(
        self, monkeypatch,
    ):
        # Server responded but didn't include an id field. Same risk:
        # we can't enforce the default OFF filter. Fail fast.
        monkeypatch.setattr(await_cmd, "_resolve_principal_id", lambda: None)

        with pytest.raises(SystemExit) as excinfo:
            await_cmd._await_event(
                team_id="team_x",
                project_id=None,
                scope={},
                type_spec=None,
                include_self=False,
                timeout_spec="1s",
                json_output=False,
                until_cmd=None,
            )
        assert excinfo.value.code == 1

    def test_await_event_does_not_call_whoami_when_include_self_on(
        self, monkeypatch,
    ):
        # When --include-self is ON, we don't need the principal id, so
        # a failing whoami must NOT abort the wait.
        def boom():
            raise AssertionError("must not be called when include_self=True")

        monkeypatch.setattr(await_cmd, "_resolve_principal_id", boom)

        # We expect _await_event to fall through to _poll. Stub the poll
        # to return None (timeout) so the test doesn't hit real IO.
        monkeypatch.setattr(await_cmd, "_poll", lambda *a, **kw: None)
        # Patch the client lookup to a no-op fetcher.
        monkeypatch.setattr(
            await_cmd, "_client",
            lambda: type("X", (), {
                "get_team_activities": lambda self, **kw: [],
            })(),
        )

        with pytest.raises(SystemExit) as excinfo:
            await_cmd._await_event(
                team_id="team_x",
                project_id=None,
                scope={},
                type_spec=None,
                include_self=True,  # opt in
                timeout_spec="1s",
                json_output=False,
                until_cmd=None,
            )
        # _poll returned None → timeout exit.
        assert excinfo.value.code == 124


# ---------------------------------------------------------------------------
# Full-command exit-code and output contract (Click runner, mocked client)
# ---------------------------------------------------------------------------


class TestClickExitCodeContract:
    """The README's exit-code table (0/1/2/124) and the --json output
    shape, exercised through real Click invocations rather than the
    internal helpers — so a refactor of the glue can't silently drift
    the public contract."""

    def _root(self):
        import click

        @click.group()
        def root():
            pass

        await_cmd.register(root)
        return root

    def _patch_common(self, monkeypatch, events=None, team="team_1"):
        def no_team():
            raise NoTeamToDefault()

        monkeypatch.setattr(await_cmd, "_resolve_principal_id", lambda: "me")
        monkeypatch.setattr(await_cmd, "_main", lambda: type("M", (), {
            "get_current_team": staticmethod(lambda: team),
            "default_team": staticmethod(no_team),
            "get_current_project": staticmethod(lambda: "proj_1"),
            "need_project": staticmethod(lambda message: "proj_1"),
            "has_credential": staticmethod(lambda: True),
        }))
        monkeypatch.setattr(await_cmd, "_client", lambda: type("C", (), {
            "get_team_activities": lambda self, **kw: list(events or []),
        })())

    def _future_event(self, **extra):
        soon = datetime.now(timezone.utc) + timedelta(hours=1)
        return _event("e1", soon, activity_type="commented",
                      user_id="someone-else", **extra)

    def test_wake_exits_0_with_single_json_object(self, monkeypatch):
        from click.testing import CliRunner

        self._patch_common(monkeypatch, events=[self._future_event()])
        runner = CliRunner()
        result = runner.invoke(
            self._root(), ["await", "team", "--json"],
        )
        assert result.exit_code == 0
        lines = result.stdout.splitlines()
        assert len(lines) == 1
        parsed = json.loads(lines[0])
        assert parsed["id"] == "e1"
        assert set(await_events._EVENT_SCHEMA_KEYS) <= set(parsed)

    def test_timeout_exits_124(self, monkeypatch):
        from click.testing import CliRunner

        self._patch_common(monkeypatch, events=[])
        result = CliRunner().invoke(
            self._root(), ["await", "team", "--timeout", "1s"],
        )
        assert result.exit_code == 124

    def test_missing_team_exits_2(self, monkeypatch):
        from click.testing import CliRunner

        self._patch_common(monkeypatch, team=None)
        result = CliRunner().invoke(self._root(), ["await", "team"])
        assert result.exit_code == 2

    def test_broken_predicate_exits_1(self, monkeypatch):
        from click.testing import CliRunner

        self._patch_common(monkeypatch, events=[self._future_event()])
        result = CliRunner().invoke(
            self._root(),
            ["await", "team", "--until", "chaotic-no-such-binary-xyz"],
        )
        assert result.exit_code == 1

    def test_bad_type_token_exits_2(self, monkeypatch):
        from click.testing import CliRunner

        self._patch_common(monkeypatch)
        result = CliRunner().invoke(
            self._root(), ["await", "team", "--type", "bogus"],
        )
        assert result.exit_code == 2

    def test_zero_timeout_exits_2(self, monkeypatch):
        from click.testing import CliRunner

        self._patch_common(monkeypatch)
        result = CliRunner().invoke(
            self._root(), ["await", "team", "--timeout", "0"],
        )
        assert result.exit_code == 2

    def test_ritual_default_type_filter_applied(self, monkeypatch):
        from click.testing import CliRunner

        captured = {}

        def fake_await_event(**kwargs):
            captured.update(kwargs)
            raise SystemExit(124)

        monkeypatch.setattr(await_cmd, "_await_event", fake_await_event)
        monkeypatch.setattr(await_cmd, "_require_current_team", lambda: "t")
        monkeypatch.setattr(await_cmd, "_require_current_project", lambda: "p")

        CliRunner().invoke(self._root(), ["await", "rituals"])
        assert captured["type_spec"] == await_events._RITUAL_DEFAULT_TYPES

        captured.clear()
        CliRunner().invoke(
            self._root(), ["await", "rituals", "--type", "attested"],
        )
        assert captured["type_spec"] == "attested"


# ---------------------------------------------------------------------------
# await sprint: positional resolves the sprint's parent project
# ---------------------------------------------------------------------------


class TestAwaitSprintScope:
    def _root(self):
        import click

        @click.group()
        def root():
            pass

        await_cmd.register(root)
        return root

    def test_sprint_positional_resolves_parent_project(self, monkeypatch):
        from click.testing import CliRunner

        captured = {}

        def fake_await_event(**kwargs):
            captured.update(kwargs)
            raise SystemExit(124)

        monkeypatch.setattr(await_cmd, "_await_event", fake_await_event)
        monkeypatch.setattr(await_cmd, "_require_current_team", lambda: "team_1")
        monkeypatch.setattr(
            await_cmd, "_client",
            lambda: type("X", (), {
                "get_sprint": lambda self, sprint_id: {
                    "id": sprint_id, "project_id": "proj_from_sprint",
                },
            })(),
        )

        runner = CliRunner()
        result = runner.invoke(self._root(), ["await", "sprint", "spr_9"])
        assert result.exit_code == 124
        assert captured["project_id"] == "proj_from_sprint"
        assert captured["team_id"] == "team_1"

    def test_sprint_lookup_failure_exits_1(self, monkeypatch):
        from click.testing import CliRunner

        monkeypatch.setattr(await_cmd, "_require_current_team", lambda: "team_1")

        def boom(self, sprint_id):
            raise await_cmd.APIError("Sprint not found", status_code=404)

        monkeypatch.setattr(
            await_cmd, "_client",
            lambda: type("X", (), {"get_sprint": boom})(),
        )

        runner = CliRunner()
        result = runner.invoke(self._root(), ["await", "sprint", "spr_missing"])
        assert result.exit_code == 1

    def test_sprint_without_positional_uses_current_project(self, monkeypatch):
        from click.testing import CliRunner

        captured = {}

        def fake_await_event(**kwargs):
            captured.update(kwargs)
            raise SystemExit(124)

        monkeypatch.setattr(await_cmd, "_await_event", fake_await_event)
        monkeypatch.setattr(await_cmd, "_require_current_team", lambda: "team_1")
        monkeypatch.setattr(
            await_cmd, "_require_current_project", lambda: "proj_current",
        )

        runner = CliRunner()
        result = runner.invoke(self._root(), ["await", "sprint"])
        assert result.exit_code == 124
        assert captured["project_id"] == "proj_current"


# ---------------------------------------------------------------------------
# await issues --project / await project / await team: keys, not just IDs
# (CHT-1222)
# ---------------------------------------------------------------------------


class TestAwaitScopeKeyResolution:
    """`await issues --project`, `await project`, and `await team`'s own
    --help text and README examples document accepting a team/project
    *key* (e.g. "CHT"), not just a raw ID. Previously none of the three
    call sites resolved the key — the raw string was passed straight
    through as project_id/team_id."""

    def _root(self):
        import click

        @click.group()
        def root():
            pass

        await_cmd.register(root)
        return root

    def _patch_await_event(self, monkeypatch):
        captured = {}

        def fake_await_event(**kwargs):
            captured.update(kwargs)
            raise SystemExit(124)

        monkeypatch.setattr(await_cmd, "_await_event", fake_await_event)
        return captured

    def test_issues_project_flag_resolves_key(self, monkeypatch):
        from click.testing import CliRunner

        captured = self._patch_await_event(monkeypatch)
        monkeypatch.setattr(await_cmd, "_require_current_team", lambda: "team_1")
        monkeypatch.setattr(
            await_cmd, "_main",
            lambda: type("M", (), {
                "resolve_project_id": staticmethod(lambda v: "proj_resolved"),
            }),
        )

        result = CliRunner().invoke(
            self._root(), ["await", "issues", "--project", "CHT"],
        )
        assert result.exit_code == 124
        assert captured["project_id"] == "proj_resolved"

    def test_issues_without_project_flag_uses_current_project(self, monkeypatch):
        from click.testing import CliRunner

        captured = self._patch_await_event(monkeypatch)
        monkeypatch.setattr(await_cmd, "_require_current_team", lambda: "team_1")
        monkeypatch.setattr(
            await_cmd, "_require_current_project", lambda: "proj_current",
        )

        result = CliRunner().invoke(self._root(), ["await", "issues"])
        assert result.exit_code == 124
        assert captured["project_id"] == "proj_current"

    def test_issues_project_flag_not_found_exits_1(self, monkeypatch):
        from click.testing import CliRunner
        import click as click_mod

        monkeypatch.setattr(await_cmd, "_require_current_team", lambda: "team_1")

        def boom(v):
            raise click_mod.ClickException(f"Project not found: '{v}'")

        monkeypatch.setattr(
            await_cmd, "_main",
            lambda: type("M", (), {"resolve_project_id": staticmethod(boom)}),
        )

        result = CliRunner().invoke(
            self._root(), ["await", "issues", "--project", "NOPE"],
        )
        assert result.exit_code == 1
        assert "Project not found" in result.output

    def test_project_positional_resolves_key(self, monkeypatch):
        from click.testing import CliRunner

        captured = self._patch_await_event(monkeypatch)
        monkeypatch.setattr(await_cmd, "_require_current_team", lambda: "team_1")
        monkeypatch.setattr(
            await_cmd, "_main",
            lambda: type("M", (), {
                "resolve_project_id": staticmethod(lambda v: f"resolved_{v}"),
            }),
        )

        result = CliRunner().invoke(self._root(), ["await", "project", "CHT"])
        assert result.exit_code == 124
        assert captured["project_id"] == "resolved_CHT"

    def test_project_without_positional_uses_current_project(self, monkeypatch):
        from click.testing import CliRunner

        captured = self._patch_await_event(monkeypatch)
        monkeypatch.setattr(await_cmd, "_require_current_team", lambda: "team_1")
        monkeypatch.setattr(
            await_cmd, "_require_current_project", lambda: "proj_current",
        )

        result = CliRunner().invoke(self._root(), ["await", "project"])
        assert result.exit_code == 124
        assert captured["project_id"] == "proj_current"

    def test_project_key_not_found_exits_1(self, monkeypatch):
        from click.testing import CliRunner
        import click as click_mod

        monkeypatch.setattr(await_cmd, "_require_current_team", lambda: "team_1")

        def boom(v):
            raise click_mod.ClickException(f"Project not found: '{v}'")

        monkeypatch.setattr(
            await_cmd, "_main",
            lambda: type("M", (), {"resolve_project_id": staticmethod(boom)}),
        )

        result = CliRunner().invoke(self._root(), ["await", "project", "NOPE"])
        assert result.exit_code == 1
        assert "Project not found" in result.output

    def test_team_positional_resolves_key(self, monkeypatch):
        from click.testing import CliRunner

        captured = self._patch_await_event(monkeypatch)
        monkeypatch.setattr(
            await_cmd, "_main",
            lambda: type("M", (), {
                "resolve_team_id": staticmethod(lambda v: f"resolved_{v}"),
            }),
        )

        result = CliRunner().invoke(self._root(), ["await", "team", "platform"])
        assert result.exit_code == 124
        assert captured["team_id"] == "resolved_platform"

    def test_team_without_positional_uses_current_team(self, monkeypatch, quiet_client):
        from click.testing import CliRunner

        captured = self._patch_await_event(monkeypatch)
        monkeypatch.setattr(await_cmd, "_require_current_team", lambda: "team_current")

        result = CliRunner().invoke(self._root(), ["await", "team"])
        assert result.exit_code == 124
        assert captured["team_id"] == "team_current"

    def test_team_key_not_found_exits_1(self, monkeypatch):
        from click.testing import CliRunner
        import click as click_mod

        def boom(v):
            raise click_mod.ClickException(f"Team not found: '{v}'")

        monkeypatch.setattr(
            await_cmd, "_main",
            lambda: type("M", (), {"resolve_team_id": staticmethod(boom)}),
        )

        result = CliRunner().invoke(self._root(), ["await", "team", "nope"])
        assert result.exit_code == 1
        assert "Team not found" in result.output


# ---------------------------------------------------------------------------
# Signal and pipe handling
# ---------------------------------------------------------------------------


class TestSignalAndPipeHandling:
    def _run(self, monkeypatch, poll):
        monkeypatch.setattr(await_cmd, "_resolve_principal_id", lambda: "me")
        monkeypatch.setattr(await_cmd, "_poll", poll)
        monkeypatch.setattr(
            await_cmd, "_client",
            lambda: type("X", (), {
                "get_team_activities": lambda self, **kw: [],
            })(),
        )
        with pytest.raises(SystemExit) as excinfo:
            await_cmd._await_event(
                team_id="team_x", project_id=None, scope={},
                type_spec=None, include_self=False, timeout_spec="1s",
                json_output=True, until_cmd=None,
            )
        return excinfo.value.code

    def test_sigterm_handler_raises_terminated(self):
        with pytest.raises(await_poll.TerminatedBySignal):
            await_poll._raise_terminated(signal.SIGTERM, None)

    def test_sigterm_during_poll_exits_143(self, monkeypatch, capsys):
        # Deliver a real SIGTERM mid-poll: the installed handler must
        # convert it into a clean 143, not a hard kill.
        def poll(*a, **kw):
            os.kill(os.getpid(), signal.SIGTERM)
            time.sleep(5)  # never reached; signal interrupts
            raise AssertionError("signal did not interrupt the poll")

        assert self._run(monkeypatch, poll) == 143
        assert "SIGTERM" in capsys.readouterr().err

    def test_sigterm_handler_restored_after_wait(self, monkeypatch):
        before = signal.getsignal(signal.SIGTERM)
        self._run(monkeypatch, lambda *a, **kw: None)  # timeout path
        assert signal.getsignal(signal.SIGTERM) is before

    def test_broken_pipe_on_emit_exits_0(self, monkeypatch):
        monkeypatch.setattr(
            await_cmd, "_emit_event",
            lambda event, json_output: (_ for _ in ()).throw(BrokenPipeError()),
        )
        # Neutralize the fd redirection so it can't clobber pytest's
        # capture file descriptors.
        monkeypatch.setattr(os, "open", lambda *a, **kw: -1)
        monkeypatch.setattr(os, "dup2", lambda *a, **kw: None)
        code = self._run(
            monkeypatch,
            lambda *a, **kw: {"id": "e1", "created_at": "2026-01-01T00:00:00Z"},
        )
        assert code == 0

    def test_timeout_still_exits_124(self, monkeypatch):
        assert self._run(monkeypatch, lambda *a, **kw: None) == 124


def _key_project(me):
    """What cli.main.key_project answers for a get_me of ``me``."""
    if me.get("is_agent") and me.get("agent_project_id"):
        return {"id": me["agent_project_id"], "team_id": me.get("agent_team_id")}
    return None


class TestDocScopeForProjectScopedKeys:
    """`await doc`/`await docs` ask the project feed when that is all the
    key can read (CHT-1780): the team feed refuses a project-scoped key."""

    def _run(self, monkeypatch, args, *, me=None, doc=None, doc_raises=False):
        from click.testing import CliRunner
        import click

        seen = {}

        def fake_await_event(**kw):
            seen.update(kw)

        class C:
            def get_me(self):
                return me or {}

            def get_document(self, document_id):
                if doc_raises:
                    raise RuntimeError("boom")
                return doc

        monkeypatch.setattr(await_cmd, "_await_event", fake_await_event)
        monkeypatch.setattr(await_cmd, "_client", lambda: C())
        monkeypatch.setattr(await_cmd, "_main", lambda: type("M", (), {
            "get_current_team": staticmethod(lambda: "team_1"),
            "get_current_project": staticmethod(lambda: None),
            "need_project": staticmethod(lambda message: None),
            "has_credential": staticmethod(lambda: True),
            "key_project": staticmethod(lambda: _key_project(me or {})),
            "resolve_team_id": staticmethod(lambda value: value),
        }))

        @click.group()
        def root():
            pass

        await_cmd.register(root)
        result = CliRunner().invoke(root, ["await", *args])
        assert result.exit_code == 0, result.output
        return seen

    def test_doc_uses_the_documents_project(self, monkeypatch):
        seen = self._run(monkeypatch, ["doc", "d1"], doc={"id": "d1", "project_id": "p1"})
        assert seen["project_id"] == "p1" and seen["scope"] == {"document_id": "d1"}

    def test_team_level_doc_and_failed_lookup_keep_the_team_feed(self, monkeypatch):
        assert self._run(monkeypatch, ["doc", "d1"], doc={"id": "d1", "project_id": None})["project_id"] is None
        assert self._run(monkeypatch, ["doc", "d1"], doc_raises=True)["project_id"] is None

    def test_docs_uses_a_project_scoped_keys_project(self, monkeypatch):
        me = {"is_agent": True, "agent_project_id": "p9", "agent_team_id": "team_1"}
        assert self._run(monkeypatch, ["docs"], me=me)["project_id"] == "p9"

    def test_docs_stays_team_wide_for_other_keys(self, monkeypatch):
        assert self._run(monkeypatch, ["docs"], me={"is_agent": False})["project_id"] is None
        team_agent = {"is_agent": True, "agent_project_id": None, "agent_team_id": "team_1"}
        assert self._run(monkeypatch, ["docs"], me=team_agent)["project_id"] is None

    def test_team_uses_a_project_scoped_keys_project_in_its_own_team(self, monkeypatch):
        """`await team` narrows like `await docs` (CHT-1955)."""
        me = {"is_agent": True, "agent_project_id": "p9", "agent_team_id": "team_1"}
        assert self._run(monkeypatch, ["team"], me=me)["project_id"] == "p9"
        assert self._run(monkeypatch, ["team", "team_1"], me=me)["project_id"] == "p9"

    def test_team_named_explicitly_in_another_team_keeps_the_team_feed(self, monkeypatch):
        me = {"is_agent": True, "agent_project_id": "p9", "agent_team_id": "team_1"}
        assert self._run(monkeypatch, ["team", "team_2"], me=me)["project_id"] is None

    def test_team_keeps_the_team_feed_for_another_team(self, monkeypatch):
        """A project in another team would answer "Project not found";
        the team feed's own refusal says what is wrong."""
        me = {"is_agent": True, "agent_project_id": "p9", "agent_team_id": "team_2"}
        assert self._run(monkeypatch, ["team"], me=me)["project_id"] is None
        assert self._run(monkeypatch, ["docs"], me=me)["project_id"] is None


# ---------------------------------------------------------------------------
# Server-side narrowing (CHT-2244)
# ---------------------------------------------------------------------------


class TestServerSideNarrowing:
    """`await issue X` asks the server for X's rows since the poll floor,
    instead of the whole project's feed every 5 s (CHT-2239)."""

    def _run(self, monkeypatch, events):
        import click
        from click.testing import CliRunner

        calls: list[dict] = []

        class Client:
            def get_issue_by_identifier(self, identifier):
                return {"id": "iss_1", "team_id": "team_1", "project_id": "proj_1"}

            def get_team_activities(self, **kw):
                calls.append(kw)
                return list(events)

        monkeypatch.setattr(await_cmd, "_resolve_principal_id", lambda: "me")
        monkeypatch.setattr(await_cmd, "_main", lambda: type("M", (), {
            "get_current_team": staticmethod(lambda: "team_1"),
            "get_current_project": staticmethod(lambda: "proj_1"),
            "need_project": staticmethod(lambda message: "proj_1"),
            "has_credential": staticmethod(lambda: True),
        }))
        monkeypatch.setattr(await_cmd, "_client", lambda: Client())

        @click.group()
        def root():
            pass

        await_cmd.register(root)
        result = CliRunner().invoke(root, ["await", "issue", "CHT-1", "--json", "--timeout", "1s"])
        return result, calls

    def test_issue_wait_sends_the_issue_and_the_floor(self, monkeypatch):
        soon = datetime.now(timezone.utc) + timedelta(hours=1)
        event = _event("e1", soon, activity_type="commented", user_id="someone-else", issue_id="iss_1")
        before = datetime.now(timezone.utc) - timedelta(seconds=5)
        result, calls = self._run(monkeypatch, [event])
        assert result.exit_code == 0, result.output
        kw = calls[0]
        assert kw["issue_id"] == "iss_1"
        assert kw["project_id"] == "proj_1"
        assert "document_id" not in kw
        since = datetime.fromisoformat(kw["since"])
        assert since.tzinfo is not None
        assert before <= since <= datetime.now(timezone.utc)

    def test_a_server_that_ignores_the_filters_still_cannot_wake_it_wrongly(self, monkeypatch):
        """Another issue's event, as an older server would send it."""
        soon = datetime.now(timezone.utc) + timedelta(hours=1)
        other = _event("e2", soon, activity_type="commented", user_id="someone-else", issue_id="iss_2")
        result, _ = self._run(monkeypatch, [other])
        assert result.exit_code == 124

    def test_plain_fetchers_are_called_without_since(self):
        seen = []

        def fetch(skip, limit):
            seen.append((skip, limit))
            return []

        floor = datetime.now(timezone.utc)
        assert await_poll._fetch_new_pages(fetch, floor) == []
        assert seen == [(0, await_poll._PAGE_LIMIT)]

    def test_since_aware_fetchers_get_the_floor(self):
        seen = []

        def fetch(skip, limit, since=None):
            seen.append(since)
            return []

        fetch.accepts_since = True
        floor = datetime(2026, 12, 12, 12, 0, tzinfo=timezone.utc)
        await_poll._fetch_new_pages(fetch, floor)
        assert seen == [floor]

    def _run_cmd(self, monkeypatch, argv):
        import click
        from click.testing import CliRunner

        calls: list[dict] = []

        class Client:
            def get_document(self, document_id):
                return {"id": document_id, "team_id": "team_1", "project_id": "proj_1"}

            def get_team_activities(self, **kw):
                calls.append(kw)
                return []

        monkeypatch.setattr(await_cmd, "_resolve_principal_id", lambda: "me")
        monkeypatch.setattr(await_cmd, "_main", lambda: type("M", (), {
            "get_current_team": staticmethod(lambda: "team_1"),
            "get_current_project": staticmethod(lambda: "proj_1"),
            "need_project": staticmethod(lambda message: "proj_1"),
            "has_credential": staticmethod(lambda: True),
            "key_project": staticmethod(lambda: None),
        }))
        monkeypatch.setattr(await_cmd, "_client", lambda: Client())

        @click.group()
        def root():
            pass

        await_cmd.register(root)
        CliRunner().invoke(root, ["await", *argv, "--json", "--timeout", "1s"])
        return calls

    def test_doc_wait_sends_the_document(self, monkeypatch):
        calls = self._run_cmd(monkeypatch, ["doc", "doc_1"])
        assert calls, "await doc never polled"
        assert calls[0]["document_id"] == "doc_1"
        assert "issue_id" not in calls[0]
        assert datetime.fromisoformat(calls[0]["since"]).tzinfo is not None

    def test_project_wait_sends_the_floor_but_no_row(self, monkeypatch):
        calls = self._run_cmd(monkeypatch, ["issues"])
        assert calls, "await issues never polled"
        assert "issue_id" not in calls[0] and "document_id" not in calls[0]
        assert calls[0]["since"]


class TestForMe:
    """`await issue X --for-me` (CHT-2248)."""

    def _run(self, monkeypatch, events, extra=()):
        import click
        from click.testing import CliRunner

        calls: list[dict] = []

        class Client:
            def get_issue_by_identifier(self, identifier):
                return {"id": "iss_1", "team_id": "team_1", "project_id": "proj_1"}

            def get_team_activities(self, **kw):
                calls.append(kw)
                return list(events)

        monkeypatch.setattr(await_cmd, "_resolve_principal_id", lambda: "me")
        monkeypatch.setattr(await_cmd, "_client", lambda: Client())

        @click.group()
        def root():
            pass

        await_cmd.register(root)
        result = CliRunner().invoke(
            root, ["await", "issue", "CHT-1", "--for-me", "--json", "--timeout", "1s", *extra],
        )
        return result, calls

    def test_sends_for_me_and_wakes_with_the_comment(self, monkeypatch):
        soon = datetime.now(timezone.utc) + timedelta(hours=1)
        event = _event("e1", soon, activity_type="commented", user_id="lane-2", issue_id="iss_1",
                       new_value="@me take it", comment_id="cmt_1")
        result, calls = self._run(monkeypatch, [event])
        assert result.exit_code == 0, result.output
        assert calls[0]["for_me"] is True and calls[0]["issue_id"] == "iss_1"
        out = json.loads(result.output)
        assert out["comment_id"] == "cmt_1" and out["new_value"] == "@me take it"

    def test_an_older_server_still_wakes_on_comments_only(self, monkeypatch):
        """A server that ignores for_me sends everything: a status change
        must not wake a --for-me wait."""
        soon = datetime.now(timezone.utc) + timedelta(hours=1)
        status = _event("e2", soon, activity_type="status_changed", user_id="lane-2", issue_id="iss_1")
        result, _ = self._run(monkeypatch, [status])
        assert result.exit_code == 124

    def test_a_type_without_comments_is_refused(self, monkeypatch):
        result, calls = self._run(monkeypatch, [], extra=("--type", "status_changed"))
        assert result.exit_code == 2 and calls == []
        assert "--for-me" in result.output

    def test_a_type_mixing_in_other_events_is_refused(self, monkeypatch):
        result, calls = self._run(monkeypatch, [], extra=("--type", "commented,status_changed"))
        assert result.exit_code == 2 and calls == []

    def test_commented_alone_is_fine(self, monkeypatch):
        result, calls = self._run(monkeypatch, [], extra=("--type", "commented"))
        assert result.exit_code == 124 and calls

    def test_await_issues_has_no_for_me(self):
        """Across a project nearly every comment reaches nobody, so it
        would wake on almost anything (PR #643 review)."""
        import click
        from click.testing import CliRunner

        @click.group()
        def root():
            pass

        await_cmd.register(root)
        result = CliRunner().invoke(root, ["await", "issues", "--for-me"])
        assert result.exit_code == 2 and "No such option" in result.output

    def test_events_always_carry_comment_id(self):
        assert await_events._normalize_event({"id": "x"})["comment_id"] is None


def test_a_canceled_request_says_why_on_its_line():
    """CHT-2425: the close that is not coming, and the reason."""
    line = await_events._render_event_line({
        "activity_type": "intent_canceled", "issue_identifier": "ENG-1", "new_value": "close",
        "field_name": "the sprint is over its budget", "user_name": "Ada",
    })
    assert "(close)" in line and "why: the sprint is over its budget" in line


def test_a_close_that_only_started_the_ticket_says_so_on_its_line():
    """CHT-2517."""
    line = await_events._render_event_line({
        "activity_type": "intent_cleared", "issue_identifier": "ENG-1", "new_value": "claim",
        "field_name": "started, not closed: the close can be asked for now", "user_name": "Ada",
    })
    assert "(claim)" in line and "why: started, not closed" in line
