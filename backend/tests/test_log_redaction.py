"""uvicorn request-line redaction (CHT-1590, CHT-1597).

The filter in app.log_redaction scrubs credentials from the request
target uvicorn logs, on uvicorn.access (HTTP) and uvicorn.error
(WebSocket handshakes). The real uvicorn lines are asserted in
e2e/test_log_redaction.py; these pin the rules and the install.
"""
import ast
import logging
from pathlib import Path

import pytest

from run_away import assert_keeps_pace

from app import log_redaction
from app.enums import TokenKind
from app.log_redaction import (
    CREDENTIAL_PARAMS,
    REDACTED,
    SECRET_PATTERN,
    RequestLineRedactionFilter,
    redact_request_target,
)
from app.services import token_service
from app.services.api_key_service import APIKeyService
from app.services.token_service import ALL_SECRET_PREFIXES, CLIENT_SECRET_PREFIX, mint_secret

HEX = "ab" * 32
JWT = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1In0.c2lnbmF0dXJl"


class TestSecretFormat:
    def test_every_minter_matches_the_pattern(self):
        """The pattern is derived from mint_secret; every real minter
        must produce exactly that shape."""
        minted = [APIKeyService()._generate_key(), mint_secret(CLIENT_SECRET_PREFIX)]
        minted += [token_service._new_token(kind) for kind in TokenKind]
        for secret in minted:
            assert SECRET_PATTERN.fullmatch(secret), secret
        assert {s[: s.index("_") + 1] for s in minted} == set(ALL_SECRET_PREFIXES)

    def test_client_secrets_are_a_known_prefix(self):
        """PR #350 review: ccs_ was minted but missing from the set."""
        assert "ccs_" in ALL_SECRET_PREFIXES

    # Every call that draws randomness in app/, and why it is not a secret
    # (a secret must go through mint_secret so the log filter knows its
    # shape). Keys are (path glob, source); every entry must still match.
    _ALLOWED_RANDOM = {
        ("app/services/token_service.py", "token_hex"): "mint_secret itself",
        ("app/services/oauth_client_service.py", "token_hex"): "DCR client_id: public, not a secret",
        ("app/services/oauth_consent_service.py", "token_urlsafe"): "consent request id, needs a signed-in human",
        ("app/services/team_service.py", "token_urlsafe"): (
            "team invitation token: a minted prefix would be scrubbed from the routed path, "
            "so log_redaction.INVITATION_PATH redacts it by position (CHT-1601)"
        ),
        ("app/oxyde_models/*.py", "uuid4"): "row primary keys: public ids",
        ("app/oxyde_db.py", "uuid4"): "primary-key default for a str pk column",
        ("app/services/agent_service.py", "uuid4"): "placeholder agent email, not a credential",
        ("app/services/registration_service.py", "token_hex"): (
            "a session identity's placeholder email and the random tail of its default name "
            "(CHT-1869): public labels, not credentials"
        ),
        ("app/api/idempotency.py", "uuid4"): "idempotency claim token: names a request, grants nothing",
        ("app/services/attachment_service.py", "uuid4"): "an upload's temporary file name on disk: grants nothing",
        ("app/services/attachment_bucket.py", "uuid4"): "a download's temporary file name on disk: grants nothing",
        ("app/services/attachment_move.py", "uuid4"): "a download's temporary file name on disk: grants nothing",
        ("app/services/issue_search.py", "uuid4"): "marks the words found in an excerpt, and is taken out again: grants nothing",
        ("app/services/issue_lists.py", "random"): "shuffles issue order for display",
        ("app/services/ritual_selection.py", "random"): "seeded ritual sampling, deterministic by design",
        ("app/services/email_verification_service.py", "randbelow"): (
            "six-digit email verification code (CHT-1790): a secret, but only ever in an email "
            "and a POST body, never a URL or a header, and short-lived and attempt-capped; "
            "a mint_secret prefix would make it untypeable"
        ),
        ("app/services/signup_claim_service.py", "choice"): (
            "twelve-character sign-up claim code (CHT-1793): a secret, but only ever in an email "
            "and a POST body, never a URL or a header, and short-lived; typed by hand, so a "
            "mint_secret prefix would make it untypeable"
        ),
        ("app/services/sign_in_limits.py", "token_hex"): (
            "device id in the sign-in cookie (CHT-2349): names a counter, grants nothing without the password"
        ),
        ("app/services/push_sender.py", "urandom"): "RFC 8188 per-message salt for Web Push encryption, sent in clear",
    }
    _TOKEN_CALLS = {"token_hex", "token_urlsafe", "token_bytes", "urandom", "uuid4", "randbits", "SystemRandom"}

    @classmethod
    def _random_source(cls, func: ast.expr) -> str | None:
        """The randomness a call draws on, or None: a bare or dotted
        `token_*`, `urandom`, `uuid4`, any `secrets.*`, any `random.*`."""
        if isinstance(func, ast.Name):
            return func.id if func.id in cls._TOKEN_CALLS else None
        if isinstance(func, ast.Attribute):
            if func.attr in cls._TOKEN_CALLS:
                return func.attr
            if isinstance(func.value, ast.Name) and func.value.id in ("secrets", "random"):
                return func.value.id if func.value.id == "random" else func.attr
        return None

    def test_no_secret_is_minted_outside_mint_secret(self):
        from fnmatch import fnmatch

        app_dir = Path(__file__).resolve().parents[1] / "app"
        found = set()
        for path in app_dir.rglob("*.py"):
            for node in ast.walk(ast.parse(path.read_text())):
                if isinstance(node, ast.Call) and (source := self._random_source(node.func)):
                    found.add((str(path.relative_to(app_dir.parent)), source))
        unexplained = {
            (f, src) for f, src in found
            if not any(fnmatch(f, glob) and src == s for glob, s in self._ALLOWED_RANDOM)
        }
        assert not unexplained, f"mint secrets with mint_secret, or allowlist with a reason: {unexplained}"
        stale = {
            (glob, s) for glob, s in self._ALLOWED_RANDOM
            if not any(fnmatch(f, glob) and src == s for f, src in found)
        }
        assert not stale, f"allowlist entries that match nothing: {stale}"

    @pytest.mark.parametrize(
        "code, source",
        [
            ("from secrets import token_hex\ntoken_hex(8)", "token_hex"),
            ("import os\nos.urandom(8)", "urandom"),
            ("import uuid\nuuid.uuid4().hex", "uuid4"),
            ("from uuid import uuid4\nuuid4()", "uuid4"),
            ("import secrets\nsecrets.choice('ab')", "choice"),
            ("import random\nrandom.getrandbits(8)", "random"),
            ("len('x')", None),
        ],
    )
    def test_the_guard_sees_every_spelling(self, code, source):
        calls = [n for n in ast.walk(ast.parse(code)) if isinstance(n, ast.Call)]
        assert {self._random_source(c.func) for c in calls} - {None} == ({source} if source else set())


class TestRequestTarget:
    @pytest.mark.parametrize("prefix", ALL_SECRET_PREFIXES)
    def test_minted_secrets_anywhere(self, prefix):
        secret = prefix + HEX
        assert redact_request_target(f"/x/{secret}?q={secret}") == f"/x/{prefix}...abab?q={prefix}...abab"

    @pytest.mark.parametrize("name", sorted(CREDENTIAL_PARAMS))
    def test_credential_names_whatever_the_value(self, name):
        assert redact_request_target(f"/p?{name}=anything&team_id=t") == f"/p?{name}={REDACTED}&team_id=t"

    @pytest.mark.parametrize("name", [
        "TOKEN", "Access_Token", "%74oken", "+token",
        # Disguised past one decode or with an array suffix (CHT-1742).
        "%2563ode_verifier", "%25252563ode_verifier", "code_verifier%5B%5D", "code_verifier[]",
        "password[0]", "%2570assword%255B%255D", "jwt%5Ba%5D%5Bb%5D",
    ])
    def test_credential_names_any_case_or_encoding(self, name):
        assert redact_request_target(f"/p?{name}=v") == f"/p?{name}={REDACTED}"

    @pytest.mark.parametrize("part", ["token%3DSECRET", "%2574oken%253DSECRET", "code_verifier%5B%5D%3DSECRET"])
    def test_a_value_hidden_in_the_name_is_hidden_whole(self, part):
        """PR #626 review, 2: the app reads ``token=SECRET`` as the name."""
        assert redact_request_target(f"/p?{part}&team_id=t") == f"/p?{REDACTED}&team_id=t"

    def test_ws_jwt(self):
        """CHT-1597: the SPA's /ws?token=<login JWT>."""
        assert redact_request_target(f"/ws?token={JWT}&team_id=t1") == f"/ws?token={REDACTED}&team_id=t1"

    def test_a_nested_credential_encoded_past_the_limit_fails_closed(self):
        """PR #725 review, M1: one layer past _MAX_DECODE used to be decoded
        and thrown away, logging the credential under its extra encoding."""
        from urllib.parse import quote

        nested = "/cb?token=SECRET"
        for _ in range(log_redaction._MAX_DECODE + 1):
            nested = quote(nested, safe="")
        assert redact_request_target("/p?x=" + nested) == f"/p?x={REDACTED}"

    @pytest.mark.parametrize(
        "query, logged",
        [
            # PR #350 review, finding 4: a secret in the middle of a value.
            ("a==ck_{hex}", "a==ck_...abab"),
            ("a=b=ck_{hex}", "a=b=ck_...abab"),
            ("q=%20ck_{hex}", "q=%20ck_...abab"),
            ("q=+ck_{hex}", "q=+ck_...abab"),
            ("q=foo+ck_{hex}", "q=foo+ck_...abab"),
            ("q=%22ck_{hex}%22", "q=%22ck_...abab%22"),
            ("q=\"ck_{hex}\"", "q=\"ck_...abab\""),
            # A nested `key=` is a credential name, so the whole value
            # goes, not only the minted secret (CHT-2222).
            ("cb=http%3A%2F%2Fx%2F%3Fkey%3Dck_{hex}", f"cb={REDACTED}"),
            ("cb=http%3A%2F%2Fx%2F%3Fq%3Dck_{hex}", "cb=http%3A%2F%2Fx%2F%3Fq%3Dck_...abab"),
            # Hidden under encoding: the whole value goes.
            ("q=%63k_{hex}", f"q={REDACTED}"),
            ("q=%2563k_{hex}", f"q={REDACTED}"),
            ("%63k_{hex}=1", REDACTED),
            # A credential nested in another parameter's value (CHT-2222):
            # the whole value goes, whatever the credential looks like.
            ("redirect=%3Ftoken%3DSECRET", f"redirect={REDACTED}"),
            ("redirect=%2Fcb%3Ftoken%3D" + JWT, f"redirect={REDACTED}"),
            ("next=https%253A%252F%252Fx%252Fcb%253Fcode%253Dabc%2526state%253Ds", f"next={REDACTED}"),
            ("x=token=abc", f"x={REDACTED}"),
            ("=token=abc", f"={REDACTED}"),
            ("r=/cb?Code_Verifier[]=abc&b=2", f"r={REDACTED}&b=2"),
            ("r=%2Fcb%3Fa%3D1%26PASSWORD%3Dhunter2", f"r={REDACTED}"),
            # PR #725 review: whitespace before the nested `=` (I1), a
            # nested credential in a name or a part with no raw `=` (I2),
            # and names ended by quotes, commas, colons and the like (I3).
            ("x=token%20=abc", f"x={REDACTED}"),
            ("x=/cb?token+=abc", f"x={REDACTED}"),
            ("a%3D1%26token%3DSECRET", REDACTED),
            ("%2Fcb%3Ftoken%3DSECRET", REDACTED),
            ("x%3D%2Fcb%3Ftoken%3DSECRET=1", REDACTED),
            ('x="token=abc"', f"x={REDACTED}"),
            ("x='token=abc'", f"x={REDACTED}"),
            ("x=%5B%22token%3Dabc%22%5D", f"x={REDACTED}"),
            ("x=a,token=abc", f"x={REDACTED}"),
            ("x=a:token=abc", f"x={REDACTED}"),
            ("x=a|token=abc", f"x={REDACTED}"),
            ("x=(token=abc)", f"x={REDACTED}"),
            # A JSON-escaped separator (PR #725 re-review, N1).
            ("x=%7B%22u%22%3A%22%2Fcb%3Fa%3D1%5Cu0026token%3Dabc%22%7D", f"x={REDACTED}"),
            ("x=%7B%22u%22%3A%22%2Fcb%3Ftoken%5Cu003Dabc%22%7D", f"x={REDACTED}"),

            # Separators, a bare secret and repeats.
            ("a=1;token=x&b=2", f"a=1;token={REDACTED}&b=2"),
            ("ck_{hex}", "ck_...abab"),
            ("k=ck_{hex}&k=cat_{hex}", "k=ck_...abab&k=cat_...abab"),
        ],
    )
    def test_query_shapes(self, query, logged):
        assert redact_request_target("/p?" + query.format(hex=HEX)) == "/p?" + logged

    @pytest.mark.parametrize(
        "target",
        [
            # The false positives the scope rewrite had (PR #350 review, 1):
            # a client's state or PKCE challenge is not a minted secret.
            "/cli-auth?state=ck_AbCdEfGhIjKlMnOpQr",
            "/oauth/authorize?code_challenge=cat_" + "A" * 39 + "&state=s",
            "/api/projects/ck_short?search=ck_123",
            "/p?&&=&x",
            "/plain",
            # A name that only ends like one, or has text after the suffix.
            "/p?my_code=1&code[]x=2&notapassword[]=3",
            # A nested query with no credential in it stays (CHT-2222).
            "/p?redirect=%2Fissues%3Fproject%3Deng%26status%3Dtodo",
            "/p?next=/issues?my_code=1&q=tokens",
        ],
    )
    def test_left_alone(self, target):
        assert redact_request_target(target) == target


class TestScanCap:
    """PR #350 re-review: the work is linear but runs on the event loop,
    and a crafted 60 KB target cost ~55x a request. These count the
    characters the decoder is handed instead of timing anything."""

    @pytest.fixture
    def decoded(self, monkeypatch):
        seen = []
        real = log_redaction.unquote_plus

        def counting(text, *args, **kwargs):
            seen.append(len(text))
            return real(text, *args, **kwargs)

        monkeypatch.setattr(log_redaction, "unquote_plus", counting)
        return seen

    def test_a_60kb_crafted_query_is_omitted_unscanned(self, decoded):
        query = "%2525=%2525&" * 5000 + f"token={JWT}&k=ck_{HEX}"
        target = "/p?" + query
        assert len(target) > 60_000
        assert redact_request_target(target) == f"/p?[{len(query)}-byte query omitted]"
        assert decoded == []

    def test_just_under_the_cap_is_scanned_with_bounded_work(self, decoded):
        unit = "%2525=%2525&"
        tail = f"k=ck_{HEX}"
        query = unit * ((log_redaction.MAX_SCANNED - len(tail)) // len(unit)) + tail
        assert len(query) <= log_redaction.MAX_SCANNED
        assert redact_request_target("/p?" + query).endswith("k=ck_...abab")
        # Each name and value is decoded at most _MAX_DECODE times, plus
        # up to _MAX_DECODE decodes of each name for the credential check.
        assert sum(decoded) <= (2 * log_redaction._MAX_DECODE) * len(query)

    @staticmethod
    def _keeps_pace(before, unit, after):
        def target(length):
            query = before + unit * ((length - len(before) - len(after)) // len(unit)) + after
            return lambda: redact_request_target("/p?" + query)

        assert_keeps_pace(target, log_redaction.MAX_SCANNED // 32, log_redaction.MAX_SCANNED)
        assert "omitted" not in target(log_redaction.MAX_SCANNED)()

    @pytest.mark.parametrize("unit,after", [("[]", "x"), ("[a]", "%252525x"), ("[]", "%252525x"), ("[", "")])
    def test_a_crafted_name_costs_linear_time(self, unit, after):
        """PR #626 review, 1: an unanchored suffix search was quadratic,
        about a second per crafted request on the event loop."""
        self._keeps_pace("x", unit, after + "=v")

    @pytest.mark.parametrize("unit,after", [
        ("a", "3d"), ("a=", ""), ("%253D", ""), ("/", "3d"), ("[", "=x"),
    ])
    def test_a_crafted_nested_value_costs_linear_time(self, unit, after):
        """CHT-2222: looking for a credential name inside a value must not
        go quadratic on a long value (PR #725 review, M4)."""
        self._keeps_pace("v=", unit, after)

    def test_a_long_path_is_omitted(self):
        path = "/" + "a" * log_redaction.MAX_SCANNED + f"ck_{HEX}"
        assert redact_request_target(path + "?token=x") == f"[{len(path)}-byte path omitted]?token={REDACTED}"

    def test_a_long_non_target_string_is_omitted(self):
        text = "x" * log_redaction.MAX_SCANNED + f"ck_{HEX}"
        record = logging.getLogger("uvicorn.error").makeRecord("uvicorn.error", logging.INFO, __file__, 1, "%s", (text,), None)
        RequestLineRedactionFilter().filter(record)
        assert record.getMessage() == f"[{len(text)}-byte string omitted]"

    def test_fast_path_scans_nothing(self, monkeypatch, decoded):
        def boom(*args):
            raise AssertionError("scanned")

        monkeypatch.setattr(log_redaction, "redact_secrets", boom)
        assert redact_request_target("/api/issues/CHT-1/comments") == "/api/issues/CHT-1/comments"
        assert decoded == []


class TestFilter:
    def _record(self, logger, msg, args):
        return logging.getLogger(logger).makeRecord(logger, logging.INFO, __file__, 1, msg, args, None)

    def test_access_line(self):
        record = self._record(
            "uvicorn.access", '%s - "%s %s HTTP/%s" %d',
            ("1.2.3.4:5", "GET", f"/x?token={JWT}&k=ck_{HEX}", "1.1", 200),
        )
        RequestLineRedactionFilter().filter(record)
        line = record.getMessage()
        assert JWT not in line and HEX not in line
        assert line == f'1.2.3.4:5 - "GET /x?token={REDACTED}&k=ck_...abab HTTP/1.1" 200'

    def test_websocket_line(self):
        record = self._record("uvicorn.error", '%s - "WebSocket %s" [accepted]', ("1.2.3.4:5", f"/ws?token={JWT}"))
        RequestLineRedactionFilter().filter(record)
        assert record.getMessage() == f'1.2.3.4:5 - "WebSocket /ws?token={REDACTED}" [accepted]'

    def test_plain_message_and_other_args(self):
        record = self._record("uvicorn.error", f"boom ck_{HEX}", None)
        RequestLineRedactionFilter().filter(record)
        assert record.getMessage() == "boom ck_...abab"
        record = self._record("uvicorn.error", "%s %d %s", ("not a ?token=x path", 3, None))
        RequestLineRedactionFilter().filter(record)
        assert record.getMessage() == "not a ?token=x path 3 None"


class TestMappingArgs:
    def test_a_mapping_args_record_passes_through_untouched(self):
        """Not a shape uvicorn logs; documented as passed through."""
        record = logging.getLogger("uvicorn.error").makeRecord(
            "uvicorn.error", logging.INFO, __file__, 1, "%(a)s", ({"a": "x"},), None,
        )
        assert RequestLineRedactionFilter().filter(record) is True
        assert record.getMessage() == "x"


class TestInstall:
    @pytest.fixture(autouse=True)
    def restore_uvicorn_loggers(self):
        """uvicorn.Config applies a process-wide dictConfig; put the
        uvicorn loggers back so no other test sees it."""
        saved = []
        for name in ("uvicorn", *log_redaction.LOGGERS):
            logger = logging.getLogger(name)
            saved.append((logger, list(logger.handlers), list(logger.filters), logger.level, logger.propagate,
                          logger.disabled))
        yield
        for logger, handlers, filters, level, propagate, disabled in saved:
            logger.handlers[:] = handlers
            logger.filters[:] = filters
            logger.level, logger.propagate, logger.disabled = level, propagate, disabled

    def test_installed_on_both_loggers_by_importing_the_app(self):
        import app.main  # noqa: F401

        for name in log_redaction.LOGGERS:
            filters = logging.getLogger(name).filters
            assert sum(isinstance(f, RequestLineRedactionFilter) for f in filters) == 1

    def test_install_is_idempotent(self):
        log_redaction.install()
        log_redaction.install()
        for name in log_redaction.LOGGERS:
            filters = logging.getLogger(name).filters
            assert sum(isinstance(f, RequestLineRedactionFilter) for f in filters) == 1

    def test_survives_uvicorns_logging_config(self):
        """Every runner applies uvicorn's dictConfig (``Config`` does it
        on construction): the filter must still be there afterwards."""
        import uvicorn

        log_redaction.install()
        uvicorn.Config(app="app.main:app", log_level="info")
        for name in log_redaction.LOGGERS:
            assert any(isinstance(f, RequestLineRedactionFilter) for f in logging.getLogger(name).filters)

    async def test_lifespan_reinstalls(self, monkeypatch):
        """Drive app.main's real lifespan, with only its I/O stubbed (as
        test_mcp_endpoint's startup-warning test does)."""
        import contextlib

        import app.main as main

        async def noop(*args, **kwargs):
            return None

        @contextlib.asynccontextmanager
        async def no_mcp():
            yield

        for name in ("init_oxyde", "close_oxyde", "bootstrap_if_empty", "verify_migrations_current",
                     "_mcp_toolset_fingerprint"):
            monkeypatch.setattr(main, name, noop)
        monkeypatch.setattr(main, "get_version_info", lambda *a, **k: None)
        monkeypatch.setattr(main, "mcp_lifespan", no_mcp)
        monkeypatch.setattr(main.settings, "secret_key", "x" * 32)
        for name in log_redaction.LOGGERS:
            monkeypatch.setattr(logging.getLogger(name), "filters", [])

        async with main.lifespan(main.app):
            for name in log_redaction.LOGGERS:
                assert any(isinstance(f, RequestLineRedactionFilter) for f in logging.getLogger(name).filters)
