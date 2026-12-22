"""Scrub credentials out of uvicorn's request log lines (CHT-1590, CHT-1597).

uvicorn writes the request target, path *and* query string, on two
loggers: every HTTP response on ``uvicorn.access`` (``'%s - "%s %s
HTTP/%s" %d'``, the 500s it sends itself included), and every WebSocket
handshake on ``uvicorn.error`` (``'%s - "WebSocket %s" [accepted]'``,
``403`` and so on). Both read the query from the ASGI scope, so a secret
in a URL lands in the log whatever the app does with it.

This is a ``logging.Filter`` on both loggers, not a scope rewrite: the app
always sees the real query (``/ws?token=<jwt>`` must still authenticate),
and the filter still covers responses sent outside every middleware. In a
logged request target it redacts

* the value of a credential parameter (``CREDENTIAL_PARAMS``, any case,
  percent-encoded names included up to ``_MAX_DECODE`` layers, and with
  an array suffix such as ``[]``; a name that decodes to ``token=...``
  is hidden whole), whatever the value looks like: this is
  what hides a login JWT sent as ``/ws?token=``, which the web app did
  until CHT-1603 and a client that still uses the deprecated path does;
* every secret this server mints, anywhere in the line, by its exact shape
  (a prefix from ``ALL_SECRET_PREFIXES`` plus ``SECRET_BYTES`` of hex, as
  ``mint_secret`` makes them): ``ck_...19a0``, the same short form the
  ``/mcp/<key>`` path scrub uses (``app.mcp_server.auth``);
* a query name or value that hides such a secret under percent-encoding,
  up to ``_MAX_DECODE`` layers deep (``cb=http%3A%2F%2Fx%2F%3Fkey%3Dck_...``);
* the whole value of a parameter that nests a credential parameter, as it
  is or percent-encoded up to ``_MAX_DECODE`` layers
  (``redirect=%2Fcb%3Ftoken%3D<jwt>``, ``x=token=abc``, ``=token=abc``),
  whatever the nested value looks like (CHT-2222);
* the path segment after ``/invite/`` or ``/invitations/``: a team
  invitation token is not a minted secret (``token_urlsafe``) and travels
  there, in the web page's ``/invite/<token>`` and the API's
  ``/api/teams/invitations/<token>[/accept]`` (CHT-1601, CHT-1265). It
  cannot take a minted prefix instead: ``CapabilityPathRedaction``
  rewrites any path segment with one before routing, and the API route
  would never see the token.

The work is capped: a path or query longer than ``MAX_SCANNED`` is logged
as its size (``?[60000-byte query omitted]``) without being scanned, and a
target with no ``?``, no minted prefix and no invitation path is not
scanned at all.

The ``/mcp/<key>`` path is still rewritten in the scope by
``CapabilityPathRedaction``: that rewrite is functional (it is how the
route gets the key), and the path has no other consumer.

``install()`` puts the filter on both loggers. ``app.main`` calls it at
import and again at startup, so every way of serving ``app.main:app``
(``just serve``, ``just serve-prod``, ``python -m app.main``, the systemd
unit, the e2e server) gets it, after uvicorn's own ``dictConfig``, which
in any case keeps a logger's existing filters.
"""
from __future__ import annotations

import logging
import re
from urllib.parse import unquote_plus

from app.services.token_service import ALL_SECRET_PREFIXES, SECRET_BYTES

SECRET_PATTERN = re.compile(
    "(?:" + "|".join(re.escape(p) for p in ALL_SECRET_PREFIXES) + f")[0-9a-f]{{{2 * SECRET_BYTES}}}"
)

# Query parameters whose value is a credential whatever it looks like.
CREDENTIAL_PARAMS = frozenset({
    "token", "access_token", "refresh_token", "key", "api_key",
    "client_secret", "code", "code_verifier",
    "password", "secret", "jwt", "id_token",
})

REDACTED = "[redacted]"
LOGGERS = ("uvicorn.access", "uvicorn.error")

# How many layers of percent-encoding to look through for a hidden secret.
_MAX_DECODE = 4

# The most of a logged string the filter will scan (PR #350 re-review).
# The work is linear but runs on the event loop at up to _MAX_DECODE
# decodes per byte, and httptools accepts request targets of 64 KB and
# more, so a crafted URL multiplied the cost of a request ~55x. A query
# or path over this is logged as its size instead: nothing in it is
# shown, so nothing in it can leak.
MAX_SCANNED = 8192


def _short(match: re.Match[str]) -> str:
    secret = match.group(0)
    prefix = next(p for p in ALL_SECRET_PREFIXES if secret.startswith(p))
    return f"{prefix}...{secret[-4:]}"


def redact_secrets(text: str) -> str:
    """Replace every minted secret in ``text`` with its short form."""
    return SECRET_PATTERN.sub(_short, text)


def _hides_secret(text: str) -> bool:
    """True if a percent-decoded layer of ``text`` holds a minted secret."""
    for _ in range(_MAX_DECODE):
        decoded = unquote_plus(text)
        if decoded == text:
            return False
        text = decoded
        if SECRET_PATTERN.search(text):
            return True
    return False


# An array or object suffix a client can append to a parameter name
# (``code_verifier[]``, ``password[0]``, ``x[a][b]``). Matched anchored to
# the rest of the name after its first ``[``, so the work is linear: an
# unanchored search for it was quadratic (PR #626 review).
_ARRAY_SUFFIX = re.compile(r"(?:\[[^\]]*\])*")


def _bare_name(name: str) -> str:
    """``name`` as a credential name would read: trimmed, lower case,
    cut at an ``=`` it holds (``token%3DSECRET`` decodes to a name that
    is ``token=SECRET``), without an array suffix."""
    name = name.split("=", 1)[0].strip()
    bracket = name.find("[")
    if bracket >= 0 and _ARRAY_SUFFIX.fullmatch(name, bracket):
        name = name[:bracket]
    return name.strip().lower()


def _credential_name_layer(name: str) -> str | None:
    """The first percent-decoded layer of ``name`` (up to
    ``_MAX_DECODE`` deep, the raw name first) that reads as a credential
    parameter's name, else None (CHT-1742)."""
    for _ in range(_MAX_DECODE + 1):
        if _bare_name(name) in CREDENTIAL_PARAMS:
            return name
        decoded = unquote_plus(name)
        if decoded == name:
            return None
        name = decoded
    return None


def _is_credential_name(name: str) -> bool:
    """A credential parameter's name, disguised or not (CHT-1742): any
    case, surrounding space or array suffix, percent-encoded up to
    ``_MAX_DECODE`` layers deep (``%2563ode_verifier``)."""
    return _credential_name_layer(name) is not None


def _name_holds_value(name: str) -> bool:
    """A name that decodes to ``<credential>=<value>``: the value rides
    in the name (``token%3DSECRET``), so the whole part is hidden."""
    layer = _credential_name_layer(name)
    return layer is not None and "=" in layer


def _is_name_char(ch: str) -> bool:
    """A character a nested parameter name can hold: letters and digits
    (any script), ``_ - .`` and an array suffix's brackets. Anything else
    (``& ; ? # / , : | " ' (`` and the like) ends the name, so ``x="token=..."``
    or ``a,token=...`` still names ``token`` (PR #725 review, I3)."""
    return ch.isalnum() or ch in "_-.[]"


# A JSON or JavaScript string escape for ``&`` or ``=`` (``\\u0026``,
# ``\\u003d``): a nested query inside a JSON value carries its separators
# this way (PR #725 re-review, N1).
_ESCAPED_SEPARATOR = re.compile(r"\\u00(?:26|3[dD])")


def _nested_names(layer: str):
    """The name before each ``=`` in ``layer``: the run of name characters
    just before it, after any whitespace (``token =``, PR #725 review, I1).
    Splitting on ``=`` and walking back from each piece's end keeps the
    work linear; a regex for ``name=`` searched from every position would
    be quadratic on a long run with no ``=``."""
    if "\\u00" in layer:
        layer = _ESCAPED_SEPARATOR.sub(lambda m: "&" if m.group(0)[-2:] == "26" else "=", layer)
    for piece in layer.split("=")[:-1]:
        piece = piece.rstrip()
        start = len(piece)
        while start > 0 and _is_name_char(piece[start - 1]):
            start -= 1
        yield piece[start:]


def _nests_credential(text: str) -> bool:
    """True if ``text`` (a parameter's value, or its name), as it is or
    percent-decoded up to ``_MAX_DECODE`` layers, holds ``<credential
    name>=`` anywhere: a credential nested inside another parameter, such
    as a login JWT in a redirect URL (CHT-2222). Text still encoded after
    the last layer counts as nesting one: deeper encoding fails closed
    (PR #725 review, M1). Search text that merely reads ``code=`` is
    hidden too; for a log, hiding too much is the safe side (M2)."""
    # An ``=`` at any depth reads ``=`` or ends in ``3D`` (``%3D``,
    # ``%253D``): without one there is nothing to decode for.
    if "=" not in text and "3d" not in text.lower():
        return False
    for _ in range(_MAX_DECODE + 1):
        if any(_bare_name(name) in CREDENTIAL_PARAMS for name in _nested_names(text)):
            return True
        decoded = unquote_plus(text)
        if decoded == text:
            return False
        text = decoded
    return True


def redact_query(query: str) -> str:
    """Redact credentials in a raw query string; pairs split on ``&`` and
    ``;`` (the app ignores ``;``, the log does not), separators kept."""
    parts = re.split(r"([&;])", query)
    for i, part in enumerate(parts):
        if part in ("&", ";"):
            continue
        part = redact_secrets(part)
        name, eq, value = part.partition("=")
        # A name can nest a credential too, and so can a part with no raw
        # ``=`` at all (``a%3D1%26token%3D...``, PR #725 review, I2).
        if _hides_secret(name) or _name_holds_value(name) or _nests_credential(name):
            part = REDACTED
        elif eq and (_is_credential_name(name) or _hides_secret(value) or _nests_credential(value)):
            part = f"{name}={REDACTED}"
        parts[i] = part
    return "".join(parts)


INVITATION_PATH = re.compile(r"(/invit(?:e|ations)/)[^/?#]+", re.IGNORECASE)


def redact_invitation_tokens(path: str) -> str:
    """Replace the token segment of an invitation path with REDACTED."""
    return INVITATION_PATH.sub(lambda m: m.group(1) + REDACTED, path)


def _needs_scan(text: str) -> bool:
    """Fast path: with no ``?``, no minted prefix and no invitation path
    in it, a target has no query to scrub and no secret in its path (the
    path is matched as it is logged, never decoded)."""
    return (
        "?" in text
        or any(p in text for p in ALL_SECRET_PREFIXES)
        or "/invit" in text.lower()
    )


def redact_request_target(target: str) -> str:
    """Redact a logged request target (``/path?query``). A path or query
    longer than MAX_SCANNED is replaced by its size, unscanned."""
    if not _needs_scan(target):
        return target
    path, question, query = target.partition("?")
    if len(path) > MAX_SCANNED:
        path = f"[{len(path)}-byte path omitted]"
    else:
        path = redact_invitation_tokens(redact_secrets(path))
    if not question:
        return path
    if len(query) > MAX_SCANNED:
        return f"{path}?[{len(query)}-byte query omitted]"
    return f"{path}?{redact_query(query)}"


def _redact_other(text: str) -> str:
    """A logged string that is not a request target (the client address,
    a method, a message): only minted secrets, with the same cap."""
    if not any(p in text for p in ALL_SECRET_PREFIXES):
        return text
    if len(text) > MAX_SCANNED:
        return f"[{len(text)}-byte string omitted]"
    return redact_secrets(text)


class RequestLineRedactionFilter(logging.Filter):
    """Rewrites a record's arguments before it is formatted. A string
    argument starting with ``/`` is a request target; any other string
    (the client address, a method) only loses minted secrets.

    A record whose ``args`` is a mapping (``logger.info("%(a)s", {...})``)
    is passed through as it is: uvicorn never logs that way, and its
    request lines are the only thing this filter is for."""

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.args, tuple) and record.args:
            record.args = tuple(
                (redact_request_target(a) if a.startswith("/") else _redact_other(a)) if isinstance(a, str) else a
                for a in record.args
            )
        elif isinstance(record.msg, str) and not record.args:
            record.msg = _redact_other(record.msg)
        return True


_FILTER = RequestLineRedactionFilter()


def install() -> None:
    """Attach the filter to uvicorn's loggers; safe to call repeatedly."""
    for name in LOGGERS:
        logger = logging.getLogger(name)
        if not any(isinstance(f, RequestLineRedactionFilter) for f in logger.filters):
            logger.addFilter(_FILTER)
