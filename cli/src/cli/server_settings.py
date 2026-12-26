"""Server settings that `chaotic system config` manages (CHT-1592).

An installed server's settings live in server.json under "settings", a
flat {NAME: value} map of environment variables. Every writer of the
systemd unit / launchd plist (install, reconfigure, upgrade's reconcile,
and `system config` itself) renders them into the file as environment
variables, so they survive every rewrite, and an install that sets none
generates exactly the file it did before.

This module is pure: it validates names and values and judges a set of
settings as a whole. It never prints a value of a secret setting; the
callers show values only through display_value().

The server is the authority on what its settings mean
(backend/app/config.py). The checks here mirror the ones that would stop
it from starting (an APP_BASE_URL that cannot be the OAuth issuer) or
that it would silently drop (an unusable FORWARDED_ALLOW_IPS entry), so
an operator finds out when setting the value rather than at the next
restart.
"""
from __future__ import annotations

import base64
import binascii
import ipaddress
import re
from dataclasses import dataclass
from datetime import date
from urllib.parse import urlsplit

SETTINGS_KEY = "settings"  # in server.json


@dataclass(frozen=True)
class Setting:
    kind: str  # bool | url | proxies | origins | port | days | count | bytes | vapid | keyids | date | s3 | bucket | ascii | text
    default: str  # the server's default, for display only
    help: str
    secret: bool = False


KNOWN: dict[str, Setting] = {
    "OAUTH_ENABLED": Setting(
        "bool", "false", "Serve OAuth 2.1 for remote MCP clients. Needs APP_BASE_URL."),
    "APP_BASE_URL": Setting(
        "url", "http://localhost:24267",
        "The public origin people and clients reach the server at: the OAuth issuer, and the start of every link to an invitation, ticket or document."),
    "FORWARDED_ALLOW_IPS": Setting(
        "proxies", "127.0.0.1,::1",
        "Reverse proxies (IP addresses or CIDR networks) whose X-Forwarded-* headers are believed. Empty: none."),
    "MCP_CAPABILITY_URL_ENABLED": Setting(
        "bool", "true", "Serve the deprecated /mcp/<api-key> capability URL."),
    "MCP_LEGACY_SHARED_KEY_IDS": Setting(
        "keyids", "",
        "API key ids (comma-separated, from 'chaotic auth keys list') of a shared MCP identity being retired: "
        "/mcp calls with them get a retirement notice. Empty: no notice."),
    "MCP_LEGACY_RETIRE_DATE": Setting(
        "date", "", "The retirement date (YYYY-MM-DD) the MCP_LEGACY_SHARED_KEY_IDS notice gives. Empty: no date."),
    "OAUTH_DCR_ENABLED": Setting(
        "bool", "true", "Let OAuth clients register themselves (RFC 7591)."),
    "CORS_ORIGINS": Setting(
        "origins", "*", "'*' or a comma-separated list of origins allowed to call the API from a browser."),
    "SMTP_HOST": Setting("text", "", "Outgoing mail server. Empty: no email is sent."),
    "SMTP_PORT": Setting("port", "587", "Outgoing mail server port."),
    "SMTP_USER": Setting("text", "", "Outgoing mail user name."),
    "SMTP_PASSWORD": Setting("text", "", "Outgoing mail password.", secret=True),
    "SMTP_FROM": Setting("text", "noreply@chaotic.sh", "From address of outgoing mail."),
    "SIGNUP_MAILS_MAX_PER_HOUR": Setting(
        "count", "100",
        "Most emails signups may make this server send in an hour, in all: the code or notice mailed when "
        "someone signs up with an address that already has an account. Past it, signup answers 429."),
    "SIGNUP_MAILS_MAX_PER_IP_PER_HOUR": Setting(
        "count", "10",
        "The same, per source address (an IPv4 address or an IPv6 /64)."),
    "SIGNUP_MAX_PER_IP_PER_HOUR": Setting(
        "count", "20",
        "Most sign-ups this server accepts from one source address (an IPv4 address or an IPv6 /64) in an "
        "hour, new or already-registered address alike. Past it, signup answers 429. Behind a reverse proxy "
        "it counts per client only if FORWARDED_ALLOW_IPS trusts the proxy to name the client."),
    "SIGN_IN_FAILURES_MAX_PER_IP_PER_HOUR": Setting(
        "count", "30",
        "Most failed password sign-ins from one source address (an IPv4 address or an IPv6 /64) in an hour. "
        "Past it, sign-in answers 429. Behind a reverse proxy it counts per client only if "
        "FORWARDED_ALLOW_IPS trusts the proxy to name the client."),
    "SIGN_IN_FAILURES_MAX_PER_ACCOUNT_PER_HOUR": Setting(
        "count", "50",
        "Most failed password sign-ins at one account in an hour, from all addresses together. Past it, only "
        "a browser that has signed in to the account before still can."),
    "CHAOTIC_ATTACHMENTS_DIR": Setting(
        "text", "",
        "Where the server keeps attachment files. Empty: attachments/ beside the database. "
        "`system backup` archives this directory and `system backup --restore` puts files back into it. "
        "Changing it does not move the files already stored: move them yourself before the restart."),
    "CHAOTIC_ATTACHMENT_PROJECT_QUOTA_BYTES": Setting(
        "bytes", "1073741824",
        "Most space one project's attachments may take in all, in bytes or as e.g. 5GiB. Past it, new files are "
        "refused; from 90% on, each upload warns. `chaotic project attachments` shows what takes the space."),
    "CHAOTIC_S3_ENDPOINT": Setting(
        "s3", "",
        "Where an S3-compatible storage service answers, to keep attachments in a bucket there instead of on this "
        "machine's disk. The bucket, the key's id and its secret go with it. Empty: they stay on the disk."),
    "CHAOTIC_S3_BUCKET": Setting(
        "bucket", "", "The bucket attachments go in. It must be this server's alone."),
    "CHAOTIC_S3_ACCESS_KEY_ID": Setting("ascii", "", "The id of a key that may read, write, delete and list there."),
    "CHAOTIC_S3_SECRET_ACCESS_KEY": Setting("ascii", "", "That key's secret.", secret=True),
    "CHAOTIC_S3_REGION": Setting(
        "ascii", "auto", "The bucket's region, as the service calls it. Some, such as Cloudflare R2, take 'auto'."),
    "CHAOTIC_ATTACHMENT_CACHE_BYTES": Setting(
        "bytes", "268435456",
        "Disk space for files read from the bucket lately, in bytes or as e.g. 1GiB. Many read at once may take more."),
    "PUSH_ALLOW_PRIVATE_ENDPOINTS": Setting(
        "bool", "false",
        "Accept push endpoints on loopback, private and link-local hosts (an ntfy on this machine or LAN)."),
    "PUSH_DEVICE_SILENT_DAYS": Setting(
        "days", "7",
        "Days a phone may leave push notifications unanswered (it was signed out offline, or cannot reach "
        "this server) before the server stops sending to it; it resumes once the app reaches the server. "
        "0: never."),
    "VAPID_PRIVATE_KEY": Setting(
        "vapid", "",
        "Web Push signing key: a P-256 private key, 32 bytes base64url. Empty: derived from SECRET_KEY.",
        secret=True),
}

# Variables the service file already sets from server.json's own fields,
# or that it must set itself: never a "setting".
RESERVED: dict[str, str] = {
    "SECRET_KEY": "it is generated at install and kept in server.json; changing it logs everyone out",
    "HOST": "use 'chaotic system reconfigure --host'",
    "PORT": "use 'chaotic system reconfigure --port'",
    "DATABASE_URL": "the service file sets it to the installed database",
    "DATABASE_PATH": "the service file sets it to the installed database",
    "PATH": "the service file sets it so the server can find its tools",
}

_NAME = re.compile(r"^[A-Z][A-Z0-9_]*$")
# Characters a value may not contain. Whitespace, quotes and backslashes
# would need quoting in a systemd Environment= line (and a newline would
# start a new directive); systemd expands % specifiers there.
_UNSAFE = re.compile(r"[\s\"'\\%\x00-\x1f\x7f]")
_TRUE = frozenset({"true", "1", "yes", "on"})
_FALSE = frozenset({"false", "0", "no", "off"})
_LOOPBACK_HOSTS = frozenset({"localhost", "127.0.0.1", "::1"})
_DEFAULT_PORTS = {"http": 80, "https": 443}
MAX_DAYS = 3650  # the server's bound (app.config)
MAX_COUNT = 100_000  # a whole-number cap such as SIGNUP_MAILS_MAX_PER_HOUR: the server's le= (CHT-2259)


_BYTES = re.compile(r"([0-9]{1,18})\s*(?:([KMGT])(?:i?B)?|B)?", re.IGNORECASE | re.ASCII)
_BYTE_UNITS = {"K": 1 << 10, "M": 1 << 20, "G": 1 << 30, "T": 1 << 40}
MIN_BYTES = 1 << 20  # less is a slip, such as 5 for 5GiB, and would refuse every file
MAX_BYTES = 1 << 50  # more than any disk this runs on; the server itself sets no ceiling


def _byte_count(text: str) -> int | None:
    """"5GiB", "5G", "500 MB" or plain bytes, as bytes (units are
    powers of 1024 however they are written); None when unusable."""
    match = _BYTES.fullmatch(text.strip())
    if not match:
        return None
    count = int(match[1]) * _BYTE_UNITS.get((match[2] or "").upper(), 1)
    return count if MIN_BYTES <= count <= MAX_BYTES else None


def _encodable(value: str) -> bool:
    """False for a lone surrogate (from non-UTF-8 argv bytes, or a
    "\\udcff" escape in server.json), which no service file can hold."""
    try:
        value.encode("utf-8")
    except UnicodeEncodeError:
        return False
    return True


def is_secret(name: str) -> bool:
    """Whether a value must never be shown. A setting this CLI does not
    know (set with --force) might hold anything, so it counts as one."""
    known = KNOWN.get(name)
    return known.secret if known else True


def display_value(name: str, value: str) -> str:
    if is_secret(name):
        return "<hidden>" if value else "<hidden, empty>"
    return value if value else "<empty>"


def name_problem(name: str, force: bool = False) -> str | None:
    """Why `name` cannot be set, or None. Unknown names need force."""
    if name in RESERVED:
        return f"{name} is not a setting: {RESERVED[name]}"
    if not _NAME.match(name):
        return f"{name!r} is not a valid name (upper-case letters, digits and _, starting with a letter)"
    if name not in KNOWN and not force:
        return (f"{name} is not a setting this CLI knows (known: {', '.join(sorted(KNOWN))}). "
                "Pass --force to set it anyway.")
    return None


_LABEL = re.compile(r"^[a-z0-9]([a-z0-9-]*[a-z0-9])?$")


def _whatwg_ipv6(address: ipaddress.IPv6Address) -> str:
    """`address` as the WHATWG URL serialiser writes it, which is what
    pydantic's URL type (and so the server's issuer check) and browsers
    print: eight hex pieces, the first longest run of two or more zero
    pieces written "::", never an embedded dotted IPv4 part. Python's
    `.compressed` is not this: recent point releases write an IPv4-mapped
    address in dotted form (CHT-1710)."""
    packed = address.packed  # not .exploded: that too is dotted for a mapped address
    pieces = [int.from_bytes(packed[i:i + 2], "big") for i in range(0, 16, 2)]
    start, length = -1, 1  # a run must be longer than 1 to be compressed
    i = 0
    while i < len(pieces):
        if pieces[i]:
            i += 1
            continue
        j = i
        while j < len(pieces) and not pieces[j]:
            j += 1
        if j - i > length:  # strictly longer: the first longest run wins
            start, length = i, j - i
        i = j
    if start < 0:
        return ":".join(f"{p:x}" for p in pieces)
    head = ":".join(f"{p:x}" for p in pieces[:start])
    tail = ":".join(f"{p:x}" for p in pieces[start + length:])
    return f"{head}::{tail}"


def _canonical_host(host: str) -> str | None:
    """`host` as the server's URL parser would write it, if this CLI can
    vouch that it would leave it exactly as it is; else None. Stricter
    than the server on purpose: an origin accepted here must also pass
    app.config.oauth_issuer_problem, which compares against pydantic's
    normalised form (PR #349 review, finding 3).

    An IPv6 host is vouched for only in the WHATWG form, the one browsers
    put in an Origin header and pydantic writes. The server keeps a CORS
    entry's IPv6 text as written (app.config.normalise_cors_origin, PR
    #390), so any other spelling would be stored and never match: this
    refusal is the safety net (CHT-1710)."""
    assert host == host.lower(), "the caller refuses upper case first"
    if host.startswith("["):
        if not host.endswith("]"):
            return None
        try:
            address = ipaddress.IPv6Address(host[1:-1])
        except ValueError:
            return None
        if address.scope_id is not None:
            return None  # a zone id ("%eth0") is no part of a URL host
        return f"[{_whatwg_ipv6(address)}]"
    labels = host.split(".")
    last = labels[-1]
    if last.isdigit() or last.startswith("0x"):
        # A numeric last label makes the WHATWG parser read the host as an
        # IPv4 address (octal, hex and short forms included): accept only
        # the dotted-quad form it would print.
        try:
            return str(ipaddress.IPv4Address(host))
        except ValueError:
            return None
    for label in labels:
        if not _LABEL.match(label):
            return None
        if label.startswith("xn--"):
            try:
                if label.encode().decode("idna").encode("idna").decode() != label:
                    return None
            except (UnicodeError, ValueError):
                return None
        elif label[2:4] == "--":
            return None  # reserved for IDNA ("ab--c"): not ours to guess at
    return host


def _origin(value: str, what: str) -> tuple[str, str | None]:
    """A bare http(s) origin with no trailing slash, in the form the
    server compares by exact string."""
    trimmed = value.rstrip("/")
    if not trimmed.isascii():
        return value, f"{what} {value!r} is not ASCII (write an internationalised host in its xn-- form)"
    try:
        parsed = urlsplit(trimmed)
        port = parsed.port
    except ValueError:  # an unbalanced "[", a non-numeric or out-of-range port
        return value, f"{what} {value!r} is not a valid URL (check the host and port)"
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        return value, f"{what} {value!r} is not an absolute http(s) URL, e.g. https://chaotic.example.com"
    if parsed.username is not None or parsed.password is not None or "@" in parsed.netloc:
        return value, f"{what} {value!r} must not carry credentials"
    if parsed.path or parsed.query or parsed.fragment or "?" in trimmed or "#" in trimmed:
        return value, f"{what} {value!r} must be a bare origin, with no path, query or fragment"
    if parsed.netloc != parsed.netloc.lower() or parsed.scheme != trimmed.split(":", 1)[0]:
        return value, f"{what} {value!r} must be written in lower case: {trimmed.lower()!r}"
    if port is not None and port == _DEFAULT_PORTS[parsed.scheme]:
        canonical = f"{parsed.scheme}://{parsed.netloc.rsplit(':', 1)[0]}"
        return value, f"{what} {value!r} names the default port; use {canonical!r}"
    netloc = parsed.netloc
    if netloc.startswith("["):
        cut = netloc.find("]") + 1
        host_text, port_text = netloc[:cut], netloc[cut:]
    else:
        host_text, colon, port_text = netloc.partition(":")
        port_text = colon + port_text
    host = _canonical_host(host_text)
    if host is None:
        return value, f"{what} {value!r} does not have a host name or IP address in plain canonical form"
    if port_text and not (port_text[1:].isdigit() and port is not None and 1 <= port <= 65535):
        return value, f"{what} {value!r} has an invalid port"
    canonical = f"{parsed.scheme}://{host}" + (f":{port}" if port is not None else "")
    if canonical != trimmed:
        return value, f"{what} {value!r} is not in canonical form; use {canonical!r}"
    return trimmed, None


def _proxies(value: str) -> tuple[str, str | None]:
    """The rules app.config.parse_trusted_proxies drops entries by,
    refused here instead of dropped at startup."""
    entries = [e.strip() for e in value.split(",") if e.strip()]
    for entry in entries:
        if entry == "*":
            return value, "'*' would trust forwarded headers from every sender"
        try:
            item = ipaddress.ip_network(entry, strict=True) if "/" in entry else ipaddress.ip_address(entry)
        except ValueError as exc:
            return value, f"{entry!r} is not an IP address or CIDR network: {exc}"
        if isinstance(item, (ipaddress.IPv4Network, ipaddress.IPv6Network)) and item.prefixlen == 0:
            return value, f"{entry!r} would trust forwarded headers from every sender"
    return ",".join(entries), None


# The order of the P-256 group: a private key is a scalar in [1, n - 1].
_P256_ORDER = 0xFFFFFFFF00000000FFFFFFFFFFFFFFFFBCE6FAADA7179E84F3B9CAC2FC632551
_B64URL = re.compile(r"^[A-Za-z0-9_-]+={0,2}$")


def _vapid_key_ok(value: str) -> bool:
    """Is ``value`` what the server accepts as a raw VAPID_PRIVATE_KEY
    (app.utils.vapid): 32 bytes of base64url, a scalar in range? The
    server also takes a PEM, which a service file cannot carry."""
    if not _B64URL.match(value):
        return False
    body = value.rstrip("=")
    try:
        raw = base64.urlsafe_b64decode(body + "=" * (-len(body) % 4))
    except (ValueError, binascii.Error):
        return False
    return len(raw) == 32 and 0 < int.from_bytes(raw, "big") < _P256_ORDER


_UUID = re.compile(r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")
_ISO_DATE = re.compile(r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$")


def _date_ok(value: str) -> bool:
    if not _ISO_DATE.match(value):
        return False
    try:
        date.fromisoformat(value)
    except ValueError:
        return False
    return True


_BUCKET = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{2,62}")
S3_NEEDED = ("CHAOTIC_S3_ENDPOINT", "CHAOTIC_S3_BUCKET", "CHAOTIC_S3_ACCESS_KEY_ID", "CHAOTIC_S3_SECRET_ACCESS_KEY")


def _s3_endpoint_ok(value: str) -> bool:
    """The server's rule (app.config): an http(s) origin, no more."""
    try:
        url = urlsplit(value)
        url.port  # raises for one that is none
    except ValueError:
        return False
    return (value.isascii() and value.isprintable() and url.scheme in ("http", "https") and bool(url.hostname)
            and url.username is None and not url.path.strip("/") and not set("?#") & set(value))


def normalize(name: str, value: str) -> tuple[str, str | None]:
    """(the value to store, None) or (value, why it is refused). Never
    puts a secret value in the reason."""
    kind = KNOWN[name].kind if name in KNOWN else "text"
    if not _encodable(value):  # before anything prints or parses it
        return value, f"{name}: the value is not valid UTF-8 text"
    # Those of the storage are not secret, but its secret is pasted beside them.
    shown = "the value" if is_secret(name) or kind in ("s3", "bucket", "ascii") else repr(value)
    if kind == "bool":
        lowered = value.strip().lower()
        if lowered in _TRUE:
            value = "true"
        elif lowered in _FALSE:
            value = "false"
        else:
            return value, f"{name} must be true or false, not {shown}"
    elif kind == "url":
        value, problem = _origin(value.strip(), name)
        if problem:
            return value, problem
    elif kind == "origins":
        stripped = value.strip()
        if stripped != "*":
            parts = [p.strip() for p in stripped.split(",") if p.strip()]
            if not parts or "*" in parts:
                return value, f"{name} must be '*' alone or a comma-separated list of origins"
            normalised = []
            for part in parts:
                origin, problem = _origin(part, "origin")
                if problem:
                    return value, problem
                normalised.append(origin)
            stripped = ",".join(normalised)
        value = stripped
    elif kind == "proxies":
        value, problem = _proxies(value)
        if problem:
            return value, f"{name}: {problem}"
    elif kind == "s3":
        value = value.strip()
        if value and not _s3_endpoint_ok(value):
            # Not shown: it may have been given the key.
            return value, f"{name} must be like https://s3.example.com, without the bucket"
    elif kind == "bucket":
        value = value.strip()
        if value and not _BUCKET.fullmatch(value):
            return value, f"{name} must be a bucket's name"
    elif kind == "ascii":
        value = value.strip() or KNOWN[name].default
        if not value.isascii():
            return value, f"{name} may hold only plain ASCII characters"
    elif kind == "vapid":
        value = value.strip()
        if value and not _vapid_key_ok(value):
            return value, (f"{name} must be a P-256 private key: 32 bytes in base64url "
                           "(a PEM cannot go in the service file)")
    elif kind == "keyids":
        # The server keeps only entries that are key ids (UUIDs) and logs
        # the rest (app.config); refuse them here instead.
        # Entries are named by position, never echoed: the likely mistake
        # is pasting the key itself, a secret.
        ids = []
        for position, entry in enumerate((e.strip() for e in value.split(",")), start=1):
            if not entry:
                continue
            if not _UUID.match(entry):
                what = "looks like an API key, not its id" if "_" in entry else "is not an API key id"
                return value, f"{name}: entry {position} {what} (see 'chaotic auth keys list')"
            if entry.lower() not in ids:
                ids.append(entry.lower())
        value = ",".join(ids)
    elif kind == "date":
        value = value.strip()
        if value and not _date_ok(value):
            # Not echoed when it has a "_": then it is most likely an API
            # key pasted into the wrong setting, as for "keyids" above.
            if "_" in value:
                return value, f"{name} looks like an API key, not a date; it must be written YYYY-MM-DD"
            return value, f"{name} must be a date written YYYY-MM-DD, not {shown}"
    elif kind == "port":
        digits = value.strip()
        if not (digits.isascii() and digits.isdigit()) or not 1 <= int(digits) <= 65535:
            return value, f"{name} must be a port number (1-65535), not {shown}"
        value = str(int(value.strip()))
    elif kind == "count":
        digits = value.strip()
        if not (digits.isascii() and digits.isdigit()) or not 1 <= int(digits) <= MAX_COUNT:
            return value, f"{name} must be a whole number (1-{MAX_COUNT}), not {shown}"
        value = str(int(digits))
    elif kind == "bytes":
        count = _byte_count(value)
        if count is None:
            return value, f"{name} must be a size in bytes, or one like 500MiB or 5GiB (1MiB to 1024TiB), not {shown}"
        value = str(count)
    elif kind == "days":
        digits = value.strip()
        if not (digits.isascii() and digits.isdigit()) or not 0 <= int(digits) <= MAX_DAYS:
            return value, f"{name} must be a whole number of days (0-{MAX_DAYS}), not {shown}"
        value = str(int(digits))
    if not _encodable(value):
        return value, f"{name}: the value is not valid UTF-8 text"
    if _UNSAFE.search(value):
        return value, (f"{name}: {shown} contains whitespace, a quote, a backslash, '%' or a control "
                       "character, which the service file cannot carry")
    return value, None


def stored_settings(server_info: dict) -> dict[str, str]:
    """The settings in server.json that are safe to put in a service
    file: a valid, unreserved name and a string value with nothing that
    could break out of an Environment= line. Anything else is left out
    (check() reports it), never written."""
    raw = server_info.get(SETTINGS_KEY)
    if not isinstance(raw, dict):
        return {}
    return {name: value for name, value in sorted(raw.items())
            if isinstance(name, str) and _NAME.match(name) and name not in RESERVED
            and isinstance(value, str) and _encodable(value) and not _UNSAFE.search(value)}


def _problem(name: str, value: str) -> str | None:
    """normalize()'s refusal, or None. Never raises: a value it cannot
    judge counts as a problem (the upgrade path relies on this)."""
    try:
        return normalize(name, value)[1]
    except Exception:  # noqa: BLE001 -- any surprise is a refusal, not a crash
        return f"{name}: the value could not be checked"


def invalid_settings(server_info: dict) -> list[str]:
    """Names in server.json's settings that must not reach the service
    file: not storable (see stored_settings), or a known name whose value
    the server would refuse or drop. Never raises."""
    raw = server_info.get(SETTINGS_KEY)
    if not isinstance(raw, dict):
        return []
    settings = stored_settings(server_info)
    return sorted((str(name) for name in raw
                   if name not in settings or (name in KNOWN and _problem(name, settings[name]))), key=str)


def valid_settings(server_info: dict) -> dict[str, str]:
    """The settings it is safe to render into the service file: stored,
    and (for a known name) a value the server accepts. What upgrade,
    reconfigure and install write, so a bad hand-edit can never break
    a service file or stop a server from starting over one entry."""
    bad = set(invalid_settings(server_info))
    return {name: _as_the_server_reads_it(name, value)
            for name, value in stored_settings(server_info).items() if name not in bad}


def _as_the_server_reads_it(name: str, value: str) -> str:
    """A size or a region written by hand into server.json as `set` would
    have stored it: the server does not start with "1GiB", nor with an
    empty region. Everything else it reads as it is."""
    if name in KNOWN and KNOWN[name].kind in ("bytes", "ascii"):
        return normalize(name, value)[0]
    return value


def check(server_info: dict, combination: bool = True) -> tuple[list[str], list[str]]:
    """(errors, warnings) for the settings in server.json taken
    together. An error is something the server would refuse to start
    with, or a stored entry that cannot be written to the service file;
    a warning is a likely mistake. Neither ever holds a secret value.
    combination=False leaves out check_combination(), for a caller that
    judges the combination on another view of the settings."""
    errors: list[str] = []
    raw = server_info.get(SETTINGS_KEY)
    if raw is not None and not isinstance(raw, dict):
        return [f"server.json's \"{SETTINGS_KEY}\" is not an object; it is ignored"], []
    raw = raw or {}
    settings = stored_settings(server_info)
    bad = invalid_settings(server_info)
    for name in bad:
        if name not in settings:
            errors.append(f"server.json setting {name!r} is not a valid name or value; it is left out of the service file")
        else:
            errors.append(_problem(name, settings.pop(name)) or f"{name} could not be checked")
    if not combination:
        return errors, []
    combined_errors, warnings = check_combination(settings, skip=frozenset(bad))
    return errors + combined_errors, warnings


def check_combination(settings: dict[str, str], skip: frozenset[str] = frozenset()) -> tuple[list[str], list[str]]:
    """(errors, warnings) for how `settings` work together, judging each
    value as the server would ("True" is true). `skip` names settings
    already reported as invalid, which are not reported again as missing.
    Used on server.json's settings, and by `system config check` on the
    environment the service actually gets (CHT-1676). Never raises."""
    errors: list[str] = []
    warnings: list[str] = []
    settings = {name: value for name, value in settings.items() if name not in skip}
    for name in sorted(settings):
        if name not in KNOWN:
            continue
        problem = _problem(name, settings[name])
        if problem:
            # A value from the service file or a drop-in was never
            # checked by `set` (CHT-1676 review): report it, judge as unset.
            errors.append(problem)
            skip = skip | {name}
            del settings[name]
        else:
            settings[name] = normalize(name, settings[name])[0]

    if settings.get("OAUTH_ENABLED") == "true":
        base = settings.get("APP_BASE_URL")
        if not base and "APP_BASE_URL" in skip:
            pass  # already reported as invalid
        elif not base:
            errors.append("OAUTH_ENABLED is true but APP_BASE_URL is not set: the server will not start. "
                          "Set it to the https origin clients reach this server at.")
        else:
            parsed = urlsplit(base)
            if parsed.scheme == "http" and parsed.hostname not in _LOOPBACK_HOSTS:
                errors.append(f"OAUTH_ENABLED needs APP_BASE_URL to use https; {base!r} is plain http "
                              "on a non-loopback host, so the server will not start")
            elif parsed.scheme == "http":
                warnings.append(f"APP_BASE_URL {base!r} is a loopback address: only OAuth clients on this "
                                "machine (Claude Code) can use it, not claude.ai or ChatGPT")
        if settings.get("MCP_CAPABILITY_URL_ENABLED", KNOWN["MCP_CAPABILITY_URL_ENABLED"].default) != "false":
            warnings.append("OAuth is on and the deprecated capability URL (/mcp/<api-key>) is still served; "
                            "set MCP_CAPABILITY_URL_ENABLED=false once no connector uses it")
    missing = [name for name in S3_NEEDED if not settings.get(name)]
    if len(missing) < len(S3_NEEDED) and (missing := [name for name in missing if name not in skip]):
        warnings.append(f"Attachments go in a bucket, and {' and '.join(missing)} "
                        f"{'is' if len(missing) == 1 else 'are'} not set: none can be stored, or fetched from there")
    storage = urlsplit(settings.get("CHAOTIC_S3_ENDPOINT") or "")
    if storage.scheme == "http" and storage.hostname not in _LOOPBACK_HOSTS:
        warnings.append("CHAOTIC_S3_ENDPOINT is plain http: attachments cross the network readable. Use https if "
                        "the service has it")
    retire = settings.get("MCP_LEGACY_RETIRE_DATE")
    if retire and not settings.get("MCP_LEGACY_SHARED_KEY_IDS"):
        warnings.append("MCP_LEGACY_RETIRE_DATE is set but MCP_LEGACY_SHARED_KEY_IDS is not: "
                        "no retirement notice is shown")
    if settings.get("MCP_LEGACY_SHARED_KEY_IDS"):
        if settings.get("OAUTH_ENABLED") != "true":
            warnings.append("MCP_LEGACY_SHARED_KEY_IDS is set but OAUTH_ENABLED is not: the retirement "
                            "notice cannot offer chat clients a way to switch")
        if retire and date.fromisoformat(retire) < date.today():
            warnings.append(f"MCP_LEGACY_RETIRE_DATE {retire} has passed: the notice says the key may "
                            "stop working at any time; deactivate it or set a new date")
    return errors, warnings


_DOTENV_ESCAPES = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "r": "\r", "t": "\t"}


def _dotenv_value(value: str) -> str | None:
    """A .env value as python-dotenv (pydantic-settings' loader) reads
    it, or None for a line it would refuse. A quoted value runs to its
    closing quote and may be followed only by a comment; an unquoted one
    ends at whitespace followed by '#'."""
    if value[:1] not in ("'", '"'):
        return re.split(r"\s+#", value, maxsplit=1)[0].strip()
    quote, out, i = value[0], [], 1
    while i < len(value):
        c = value[i]
        if c == "\\" and i + 1 < len(value) and value[i + 1] in ("\\", quote):
            out.append(value[i + 1])
            i += 2
            continue
        if c == "\\" and quote == '"' and i + 1 < len(value) and value[i + 1] in _DOTENV_ESCAPES:
            out.append(_DOTENV_ESCAPES[value[i + 1]])
            i += 2
            continue
        if c == quote:
            rest = value[i + 1:].strip()
            return "".join(out) if not rest or rest.startswith("#") else None
        out.append(c)
        i += 1
    return None  # unterminated


def parse_dotenv_names(text: str) -> dict[str, str]:
    """NAME -> value of each plain `NAME=value` line of a .env file (the
    server's own fallback source), good enough to tell an operator which
    settings it holds. Values are returned for comparison, never shown
    for a secret name."""
    found: dict[str, str] = {}
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("export "):
            line = line[len("export "):].lstrip()
        name, sep, value = line.partition("=")
        name = name.strip().upper()  # pydantic-settings matches names case-insensitively
        parsed = _dotenv_value(value.strip()) if sep and _NAME.match(name) else None
        if parsed is not None:
            found[name] = parsed
    return found
