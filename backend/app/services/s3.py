"""The three calls attachments need from S3-compatible storage (CHT-2712):
put, get and delete one object.

Signed here (AWS Signature Version 4, header form) and sent with the
``httpx`` the server already has: boto3 costs 28 MB of memory to do the
same. Any service that speaks S3 with path-style addresses
(``https://<endpoint>/<bucket>/<key>``) will do.

A call may take up to ``TOTAL_SECONDS``, so none may be made inside a
transaction, where every other writer would wait for it: ``_send`` raises.
"""
from __future__ import annotations

import asyncio
import hashlib
import hmac
import logging
import os
import re
import ssl
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path

import httpx

from app.db import transactions

logger = logging.getLogger(__name__)

# One call, its second attempt included. A client waits 60 s for an upload,
# which may also wait twice for its turn to write (``write_queue``).
TOTAL_SECONDS = 30.0
_TIMEOUT = httpx.Timeout(15.0, connect=5.0)
_ATTEMPTS = 2
_TRY_AGAIN = frozenset({429, 500, 502, 503, 504})
_PIECE = 64 * 1024
_EMPTY_SHA256 = hashlib.sha256(b"").hexdigest()
_ERROR_CODE = re.compile(rb"<Code>([A-Za-z0-9]{1,64})</Code>")
# Tests swap in an ``httpx.MockTransport``; None is the real network.
_transport: httpx.AsyncBaseTransport | None = None


class StorageUnavailable(Exception):
    """The storage did not do it, or cannot be asked now. Says why, for
    the log: never for the caller, who cannot help it."""


class ObjectMissing(Exception):
    """The storage answered, and has no such object."""


@lru_cache(maxsize=1)
def _tls() -> ssl.SSLContext:
    # Slow to make, and the same every time. SSL_CERT_FILE and
    # SSL_CERT_DIR are honoured, for a service behind an internal CA.
    return httpx.create_ssl_context()


def authorization(
    method: str, url: httpx.URL, headers: dict[str, str], *, key_id: str, secret: str, region: str,
) -> str:
    """The Authorization header for a request with these ``headers`` (all
    signed; lower-case names, x-amz-date and x-amz-content-sha256 among
    them)."""
    stamp = headers["x-amz-date"]
    scope = f"{stamp[:8]}/{region}/s3/aws4_request"
    names = ";".join(sorted(headers))
    canonical = "\n".join([
        method, url.raw_path.decode("ascii"), "",
        *(f"{name}:{headers[name].strip()}" for name in sorted(headers)), "",
        names, headers["x-amz-content-sha256"],
    ])
    to_sign = "\n".join(["AWS4-HMAC-SHA256", stamp, scope, hashlib.sha256(canonical.encode()).hexdigest()])
    key = f"AWS4{secret}".encode()
    for part in (stamp[:8], region, "s3", "aws4_request"):
        key = hmac.digest(key, part.encode(), "sha256")
    signature = hmac.digest(key, to_sign.encode(), "sha256").hex()
    return f"AWS4-HMAC-SHA256 Credential={key_id}/{scope},SignedHeaders={names},Signature={signature}"


async def _pieces(path: Path) -> AsyncIterator[bytes]:
    with open(path, "rb") as f:
        while piece := f.read(_PIECE):
            yield piece


@dataclass(frozen=True)
class S3:
    """One bucket."""

    endpoint: str
    bucket: str
    key_id: str
    secret: str = field(repr=False)
    region: str = "auto"

    async def put(self, key: str, path: Path, *, sha256: str) -> None:
        """Store the file at ``path``. The storage checks what arrived
        against ``sha256``, which the request is signed with."""
        size = os.path.getsize(path)
        async with self._send("PUT", key, sha256=sha256, body=path, size=size):
            pass

    async def get(self, key: str, path: Path, *, sha256: str, size: int) -> None:
        """Write the object to ``path``, checked against its sha256.
        Raises ObjectMissing if there is none."""
        digest = hashlib.sha256()
        got = 0
        async with self._send("GET", key) as response:
            with open(path, "wb") as out:
                async for piece in response.aiter_raw(_PIECE):
                    got += len(piece)
                    if got > size:  # not our file: do not fill the disk with it
                        break
                    digest.update(piece)
                    out.write(piece)
        if got != size or digest.hexdigest() != sha256:
            raise StorageUnavailable(f"GET {key}: the storage sent other bytes than were stored")

    async def delete(self, key: str) -> None:
        """Delete the object, or find that it is not there. Tried once: a
        second try is for later, when the first cannot still be on its way."""
        try:
            async with self._send("DELETE", key, attempts=1):
                pass
        except ObjectMissing:
            pass

    @asynccontextmanager
    async def _send(
        self, method: str, key: str, *, sha256: str = _EMPTY_SHA256, body: Path | None = None, size: int = 0,
        attempts: int = _ATTEMPTS,
    ) -> AsyncIterator[httpx.Response]:
        if transactions.active():
            raise RuntimeError("storage was called inside a transaction, where every other writer waits for it")
        try:
            async with asyncio.timeout(TOTAL_SECONDS), httpx.AsyncClient(
                follow_redirects=False, timeout=_TIMEOUT, verify=_tls(), transport=_transport,
            ) as client:
                url = httpx.URL(f"{self.endpoint.rstrip('/')}/{self.bucket}/{key}")
                for left in reversed(range(attempts)):
                    headers = {
                        "host": url.netloc.decode("ascii"),
                        "x-amz-content-sha256": sha256,
                        "x-amz-date": datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ"),
                    }
                    signed = authorization(
                        method, url, headers, key_id=self.key_id, secret=self.secret, region=self.region,
                    )
                    request = client.build_request(
                        method, url, content=_pieces(body) if body is not None else None,
                        headers={
                            **headers, "authorization": signed, "accept-encoding": "identity",
                            **({"content-length": str(size), "content-type": "application/octet-stream"}
                               if body is not None else {}),
                        },
                    )
                    try:
                        response = await client.send(request, stream=True)
                    except httpx.TransportError:
                        if not left:
                            raise
                        continue
                    try:
                        if response.status_code in _TRY_AGAIN and left:
                            continue
                        if not response.is_success:
                            raise await _failure(method, key, response)
                        yield response
                        return
                    finally:
                        await response.aclose()
        except (httpx.HTTPError, TimeoutError) as exc:
            raise StorageUnavailable(f"{method} {key}: {type(exc).__name__} {exc}".rstrip()) from exc


async def _failure(method: str, key: str, response: httpx.Response) -> Exception:
    """What an answer that is not a success means. 404 is said of a wrong
    bucket as well, which must not look like a file that is gone."""
    head = b""
    async for piece in response.aiter_raw(_PIECE):
        head += piece
        if len(head) >= _PIECE:
            break
    found = _ERROR_CODE.search(head)
    code = found.group(1).decode("ascii") if found else ""
    if response.status_code == 404 and code == "NoSuchKey":
        return ObjectMissing(key)
    return StorageUnavailable(f"{method} {key}: the storage answered {response.status_code} {code}".rstrip())
