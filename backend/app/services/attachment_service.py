"""Files attached to issues (CHT-1996).

Agents need to attach screenshots as acceptance evidence, and reviewers
need to see them. A file is uploaded as the raw request body, checked by
its bytes and stored once per content in the blob store; a row in
``attachments`` (``OxydeAttachment``) ties it to an issue and, when it
came with one, a comment.

What is stored:

* **Types, by signature.** PNG, JPEG, GIF, WebP, PDF and UTF-8 plain
  text. The type comes from the bytes alone, never from the filename or
  the ``Content-Type`` the client sent. SVG, HTML and anything else are
  refused (415): an SVG or HTML file served from this origin could run
  script, and nothing here needs them.
* **Size.** At most ``attachment_max_bytes`` (10 MiB) per file, counted
  while the body streams in, so a larger one is refused (413) without
  being held whole. One project's files may total at most
  ``attachment_project_quota_bytes`` (1 GiB, counted per row, so the
  same file attached twice counts twice); past it, 409. From
  ``NEARLY_FULL`` (90%) on, each upload is answered with a warning.
* **Names.** ``filename`` is display text. Its path components and
  control characters are dropped and it is cut to ``MAX_FILENAME``
  characters; the blob's own name on disk is its sha256.

The blob store (``BlobStore``) keeps ``<root>/<sha256[:2]>/<sha256>``. A
write goes to a temporary file in ``<root>/tmp`` and is moved into place
with ``os.replace``, so a reader never sees half a file and identical
bytes land on one blob. Deleting a row leaves its blob: other rows may
name it, and a database restored from a backup may still need it.

The sweep (``AttachmentService.sweep_orphans``, run at startup and every
``attachment_sweep_interval_seconds`` by ``run_sweeper``) deletes a blob
once no row names it and it has not been written, reused or let go for
``ORPHAN_GRACE_SECONDS`` (30 days), so a database restored from a recent
backup still finds its files. "Let go" is a delete of a row naming it:
``AttachmentService.release`` re-dates the blobs of the rows a delete is
about to remove (an attachment's, or an issue's, project's or team's,
whose rows go with it), so the grace runs from when a blob may have
become an orphan, not from when it was uploaded. It also deletes ``tmp/*.part`` files a
killed upload left behind, once they are a day old. The last check of
each blob, its references and then its age, is made holding the
database's writer lock, which an upload also holds from its quota check
until its row commits: a blob an upload is reusing is either dated anew
first (and kept) or deleted first (and the upload stores its own copy).

With the ``CHAOTIC_S3_*`` settings, new files go to a bucket instead, and
the directory holds uploads on their way there and a cache
(``app.services.attachment_bucket``, CHT-2712). Files already on disk stay
there, are served from there and are swept as above.
"""
from __future__ import annotations

import asyncio
import codecs
import contextlib
import hashlib
import logging
import os
import re
import stat
import time
import unicodedata
import uuid
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import BinaryIO

from oxyde import execute_raw

from app.config import get_settings
from app.db.transactions import atomic, take_writer_lock
from app.oxyde_models.attachment import OxydeAttachment
from app.enums import IssueStatus
from app.oxyde_models.issue import OxydeIssue
from app.services import attachment_bucket
from app.services.attachment_bucket import AttachmentBucket
from app.services.s3 import S3, ObjectMissing, StorageUnavailable

logger = logging.getLogger(__name__)

MAX_FILENAME = 255
DEFAULT_FILENAME = "attachment"
# Enough to recognise every allowed type, and to tell markup from text.
_SNIFF_BYTES = 512
# Enough to tell every binary type apart (WebP's marker ends at byte 12).
_SIGNATURE_BYTES = 16
# What one write, hash and decode step handles: a body that arrives in
# one piece (a keyed upload's, read whole by the idempotency layer) is
# still worked through in pieces.
_PIECE = 64 * 1024
_SHA256 = re.compile(r"[0-9a-f]{64}")
_SHARD = re.compile(r"[0-9a-f]{2}")

# How long a blob no row names is kept (design question 3, answer B): a
# database restored from a backup up to this old still finds its files.
ORPHAN_GRACE_SECONDS = 30 * 24 * 3600
# A temporary upload file older than this belongs to no upload still
# running (one is at most attachment_max_bytes, read in one request).
STALE_PART_SECONDS = 24 * 3600
# Blobs checked against the table per query, and per writer-lock hold.
_SWEEP_BATCH = 200

RASTER_IMAGE_TYPES = frozenset({"image/png", "image/jpeg", "image/gif", "image/webp"})
TEXT_TYPE = "text/plain"
PDF_TYPE = "application/pdf"
# What a text file may not start with: markup a browser would render.
_MARKUP_STARTS = (b"<!doctype", b"<html", b"<svg", b"<?xml", b"<script", b"<head", b"<body", b"<iframe")


def attachment_url(attachment_id: str) -> str:
    return f"/api/attachments/{attachment_id}/content"


class AttachmentRefused(ValueError):
    """Not a file this server stores; ``error_code`` says why and
    ``status_code`` is the answer's status."""

    def __init__(self, status_code: int, error_code: str, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.error_code = error_code


def too_large(max_bytes: int) -> AttachmentRefused:
    return AttachmentRefused(413, "attachment_too_large", f"A file may be at most {_size(max_bytes)}.")


def _size(n: int) -> str:
    """A size as people read one: "1 GiB", "10 MiB", "245.3 KiB"."""
    for unit, name in ((1 << 30, "GiB"), (1 << 20, "MiB"), (1 << 10, "KiB")):
        if n >= unit:
            return f"{n / unit:.1f}".removesuffix(".0") + f" {name}"
    return f"{n} bytes"


# The share of a project's attachment space past which uploads warn.
NEARLY_FULL = 0.9
QUOTA_SETTING = "CHAOTIC_ATTACHMENT_PROJECT_QUOTA_BYTES"


def _raise_the_limit(quota: int) -> str:
    """Who can make room, and how. Never "delete something": whoever
    reads this is often an agent, and the files are other people's."""
    return (
        f"The limit is a setting on the server, so ask whoever runs it to raise {QUOTA_SETTING} (to double it: "
        f"`chaotic system config set {QUOTA_SETTING} {quota * 2}`, then restart). "
        "Or ask a team admin to clear the files on long-closed tickets. "
        "Don't delete other people's files to make room. `chaotic project attachments` lists what takes the space."
    )


def sniff_binary_type(head: bytes) -> str | None:
    """The content type ``head`` (a file's first bytes) is by its
    signature, among the binary types stored; None for anything else."""
    if head.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if head.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if head[:6] in (b"GIF87a", b"GIF89a"):
        return "image/gif"
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "image/webp"
    if head.startswith(b"%PDF-"):
        return PDF_TYPE
    return None


def looks_like_markup(head: bytes) -> bool:
    """Whether a would-be text file starts like HTML, SVG or XML."""
    start = head.removeprefix(codecs.BOM_UTF8).lstrip().lower()
    return start.startswith(_MARKUP_STARTS)


def clean_filename(name: str | None) -> str:
    """``name`` as display text: its last path component, without
    control or format characters, trimmed, and at most MAX_FILENAME
    characters. Empty becomes DEFAULT_FILENAME."""
    name = (name or "").replace("\\", "/").rsplit("/", 1)[-1]
    name = "".join(ch for ch in name if unicodedata.category(ch)[0] != "C")
    name = name.strip().lstrip(".").strip()
    if len(name) > MAX_FILENAME:
        stem, dot, ext = name.rpartition(".")
        if dot and 0 < len(ext) <= 16:
            name = stem[: MAX_FILENAME - len(ext) - 1] + "." + ext
        else:
            name = name[:MAX_FILENAME]
    return name or DEFAULT_FILENAME


@dataclass
class StagedBlob:
    """An upload written to a temporary file, checked, and not yet in
    the store."""

    temp_path: Path
    sha256: str
    size: int
    content_type: str
    attached: bool = False


class BlobStore:
    """Content-addressed files under one directory (module docstring)."""

    def __init__(self, root: Path | None = None):
        self.root = Path(root) if root is not None else default_root()

    def path_for(self, sha256: str) -> Path:
        if not _SHA256.fullmatch(sha256):
            raise ValueError("not a sha256")
        return self.root / sha256[:2] / sha256

    def exists(self, sha256: str) -> bool:
        return self.path_for(sha256).is_file()

    async def stage(self, chunks: AsyncIterator[bytes], max_bytes: int) -> StagedBlob:
        """Write ``chunks`` to a temporary file, hashing and counting as
        they come, and check what they are. Raises AttachmentRefused
        (and leaves nothing behind) for an empty, oversized or
        disallowed file."""
        tmp_dir = self.root / "tmp"
        tmp_dir.mkdir(parents=True, exist_ok=True)
        temp_path = tmp_dir / f"{uuid.uuid4().hex}.part"
        digest = hashlib.sha256()
        size = 0
        head = b""
        # The binary type, once enough of the head is in to tell; until
        # then (and for good once it is not one) the text check runs.
        binary: str | None = None
        decided = False
        text = _TextCheck()
        try:
            with open(temp_path, "wb") as out:
                async for chunk in chunks:
                    view = memoryview(chunk)
                    for start in range(0, len(view), _PIECE):
                        piece = view[start:start + _PIECE]
                        size += len(piece)
                        if size > max_bytes:
                            raise too_large(max_bytes)
                        if len(head) < _SNIFF_BYTES:
                            head += bytes(piece[: _SNIFF_BYTES - len(head)])
                        if not decided and len(head) >= _SIGNATURE_BYTES:
                            binary, decided = sniff_binary_type(head), True
                        digest.update(piece)
                        if binary is None:
                            text.feed(bytes(piece))
                        out.write(piece)
            if size == 0:
                raise AttachmentRefused(422, "attachment_empty", "The file is empty.")
            content_type = binary if decided else sniff_binary_type(head)
            if content_type is None:
                if not text.finish() or looks_like_markup(head):
                    raise AttachmentRefused(
                        415, "attachment_type_not_allowed",
                        "A file must be a PNG, JPEG, GIF or WebP image, a PDF, or UTF-8 plain text.",
                    )
                content_type = TEXT_TYPE
        except BaseException:
            temp_path.unlink(missing_ok=True)
            raise
        return StagedBlob(temp_path, digest.hexdigest(), size, content_type)

    def commit(self, staged: StagedBlob) -> Path:
        """Move a staged file into the store under its sha256. A blob
        already there has the same bytes, so the staged copy is dropped."""
        final = self.path_for(staged.sha256)
        try:
            # Re-dated, so a sweep's age gate sees a blob in use again,
            # not the orphan it may have been until now. Before the staged
            # copy goes: a blob swept meanwhile is replaced by this one.
            os.utime(final)
        except FileNotFoundError:
            pass
        else:
            staged.temp_path.unlink(missing_ok=True)
            return final
        final.parent.mkdir(parents=True, exist_ok=True)
        os.replace(staged.temp_path, final)
        return final

    def touch(self, sha256: str) -> None:
        """Date the blob now, if it is there."""
        try:
            os.utime(self.path_for(sha256))
        except FileNotFoundError:
            pass

    @staticmethod
    def discard(staged: StagedBlob) -> None:
        """Whatever became of the upload is done by now, so a file that
        will not go is left for the sweep."""
        try:
            staged.temp_path.unlink(missing_ok=True)
        except OSError:
            logger.exception("could not delete an upload's temporary file")

    def blobs_older_than(self, cutoff: float) -> list[tuple[str, Path]]:
        """``(sha256, path)`` of every blob last written before ``cutoff``
        (a ``time.time()``). Anything in the store not named like a blob
        is left alone."""
        found = []
        try:
            shards = [d for d in self.root.iterdir() if _SHARD.fullmatch(d.name) and d.is_dir()]
        except FileNotFoundError:
            return found
        for shard in shards:
            try:
                entries = list(shard.iterdir())
            except FileNotFoundError:
                continue
            for path in entries:
                name = path.name
                if not (_SHA256.fullmatch(name) and name[:2] == shard.name):
                    continue
                mtime = _mtime(path)
                if mtime is not None and mtime < cutoff:
                    found.append((name, path))
        return found

    def delete_stale_parts(self, cutoff: float) -> int:
        """Delete the ``tmp/*.part`` files last written before ``cutoff``;
        how many were."""
        deleted = 0
        try:
            parts = list((self.root / "tmp").glob("*.part"))
        except FileNotFoundError:  # pragma: no cover -- glob of a missing directory is empty
            return 0
        for path in parts:
            mtime = _mtime(path)
            if mtime is not None and mtime < cutoff:
                try:
                    path.unlink()
                except FileNotFoundError:
                    continue
                deleted += 1
        return deleted


def _mtime(path: Path) -> float | None:
    """When ``path`` was last written; None when it is gone, or is not a
    regular file."""
    try:
        st = path.lstat()
    except FileNotFoundError:
        return None
    if not stat.S_ISREG(st.st_mode):
        return None
    return st.st_mtime


@dataclass
class SweepResult:
    """What one sweep deleted."""

    blobs_deleted: int = 0
    bytes_freed: int = 0
    parts_deleted: int = 0
    deleted: list[str] = field(default_factory=list)


class _TextCheck:
    """Whether a stream of bytes is UTF-8 text with no NUL byte."""

    def __init__(self):
        self._decoder = codecs.getincrementaldecoder("utf-8")("strict")
        self.ok = True

    def feed(self, chunk: bytes) -> None:
        if not self.ok:
            return
        if b"\x00" in chunk:
            self.ok = False
            return
        try:
            self._decoder.decode(chunk)
        except UnicodeDecodeError:
            self.ok = False

    def finish(self) -> bool:
        if self.ok:
            try:
                self._decoder.decode(b"", final=True)
            except UnicodeDecodeError:
                self.ok = False
        return self.ok


def default_root() -> Path:
    """``attachments_dir`` if set, else ``attachments/`` beside the
    SQLite database (the data directory ``chaotic system install``
    keeps it in)."""
    settings = get_settings()
    if settings.attachments_dir:
        return Path(settings.attachments_dir).expanduser().resolve()
    path = sqlite_path(settings.database_url)
    if path is None:  # pragma: no cover -- Settings refuses all but an in-memory SQLite URL
        raise RuntimeError("CHAOTIC_ATTACHMENTS_DIR must be set when the database is not SQLite")
    return Path(path).parent / "attachments"


def sqlite_path(url: str) -> str | None:
    """The database file a SQLite URL names, absolute; None otherwise."""
    for prefix in ("sqlite+aiosqlite:///", "sqlite:///"):
        if url.startswith(prefix):
            return os.path.abspath(url[len(prefix):])
    return None


# On a ticket that is done or canceled (enums are stored by name).
_CLOSED = "(i.status IN ('DONE', 'CANCELED'))"
_CLOSED_STATUSES = [IssueStatus.DONE, IssueStatus.CANCELED]
# On a ticket of one project closed before a moment (two parameters). A
# canceled ticket has no completed_at: count from its last change, which
# is never earlier than the closing.
_LONG_CLOSED = (
    f"i.project_id = ? AND {_CLOSED} "
    "AND CASE WHEN i.status = 'DONE' THEN COALESCE(i.completed_at, i.updated_at) ELSE i.updated_at END < ?"
)
# A link to an attachment.
_LINK = re.compile(r"/attachments/([0-9a-fA-F-]{36})")
_LINK_BATCH = 200


@dataclass(frozen=True)
class _LinkSource:
    table: str
    columns: tuple[str, ...]
    issue: str | None = None  # the column naming the ticket the text is on
    large: bool = False  # and has an updated_at that every edit moves


# Every text on this server that is shown as markdown, and so can show an
# attachment: a file that one of them links to is not cleared. A new such
# text needs a row here. Old revisions are not among them.
_LINK_SOURCES = (
    _LinkSource("issues", ("description",), issue="id", large=True),
    _LinkSource("issue_comments", ("content",), issue="issue_id", large=True),
    _LinkSource("documents", ("content",), large=True),
    _LinkSource("document_comments", ("content",), large=True),
    _LinkSource("ritual_attestations", ("note", "approval_note"), issue="issue_id"),
    _LinkSource("ritual_rejections", ("note", "attestation_note"), issue="issue_id"),
    _LinkSource("rituals", ("prompt",)),
    _LinkSource("projects", ("description",)),
    _LinkSource("teams", ("description",)),
    _LinkSource("sprints", ("description",)),
    _LinkSource("templates", ("description", "body")),
)


@dataclass(frozen=True)
class ClearResult:
    """What ``clear_closed`` deleted, or would."""

    count: int
    bytes: int
    issue_count: int
    kept_count: int


def configured_bucket(root: Path) -> AttachmentBucket | None:
    """The bucket this server keeps attachments in, if it has one."""
    settings = get_settings()
    if not settings.s3_wanted:
        return None
    return AttachmentBucket(S3(
        endpoint=settings.s3_endpoint, bucket=settings.s3_bucket, key_id=settings.s3_access_key_id,
        secret=settings.s3_secret_access_key, region=settings.s3_region,
    ), root)


class AttachmentService:
    def __init__(self, store: BlobStore | None = None):
        self.store = store or BlobStore()
        self.bucket = configured_bucket(self.store.root)

    async def file_of(self, attachment: OxydeAttachment) -> Path | None:
        """An attachment's file, on this disk (fetched from the bucket if
        that is where it is), or None if it is gone. Raises
        StorageUnavailable when nobody can tell now."""
        path = self.store.path_for(attachment.sha256)
        if path.is_file():
            return path
        if self.bucket is not None:
            try:
                return await self.bucket.get(sha256=attachment.sha256, size=attachment.size)
            except ObjectMissing:
                return None
        if await attachment_bucket.is_in_a_bucket(attachment.sha256):
            raise StorageUnavailable(f"{attachment.sha256} is in a bucket, and the CHAOTIC_S3_* settings are not set")
        return None

    async def open_file(self, attachment: OxydeAttachment) -> BinaryIO | None:
        """``file_of``, open: it can then be read to its end, though somebody
        deletes it from this disk meanwhile (attachment_move, the cache)."""
        for _ in range(3):
            path = await self.file_of(attachment)
            if path is None:
                return None
            with contextlib.suppress(FileNotFoundError):
                return open(path, "rb")
        raise StorageUnavailable(f"{attachment.sha256} was deleted from this disk each time it was looked for")

    async def _let_go(self, shas: list[str]) -> None:
        """Date these files now, so that the sweep's grace starts here."""
        await attachment_bucket.used_now(shas)
        await asyncio.to_thread(lambda: [self.store.touch(sha) for sha in shas])

    @staticmethod
    async def project_usage(project_id: str) -> int:
        """Bytes the project's attachments take, counted per row."""
        # raw: a sum over a join, for which the ORM answers None instead of failing
        rows = await execute_raw(
            "SELECT COALESCE(SUM(a.size), 0) AS used FROM attachments a "
            "JOIN issues i ON i.id = a.issue_id WHERE i.project_id = ?",
            [project_id],
        )
        return int(rows[0]["used"]) if rows else 0

    async def check_quota(self, project_id: str, adding: int = 0) -> None:
        quota = get_settings().attachment_project_quota_bytes
        used = await self.project_usage(project_id)
        if used + adding > quota or (adding == 0 and used >= quota):
            # 409, not 413: it says how the project stands now, not what
            # the file is, so an Idempotency-Key does not store it and a
            # resend after a deletion goes through.
            says = "is full" if used >= quota else "has no room for this file"
            needs = f", and this file needs {_size(adding)}" if adding else ""
            raise AttachmentRefused(
                409, "attachment_quota_exceeded",
                f"This project's attachment space {says}: {_size(used)} of {_size(quota)} used{needs}. "
                f"The file was not attached. {_raise_the_limit(quota)}",
            )

    async def space_warnings(self, project_id: str) -> list[str]:
        """What to tell whoever just attached a file: nothing, or that the
        project's space is nearly gone (CHT-2409)."""
        quota = get_settings().attachment_project_quota_bytes
        used = await self.project_usage(project_id)
        if used < quota * NEARLY_FULL:
            return []
        return [
            f"This project's attachment space is {used * 100 // quota}% full ({_size(used)} of {_size(quota)}). "
            f"Once it is full, new files are refused. {_raise_the_limit(quota)}"
        ]

    @staticmethod
    async def project_totals(project_id: str) -> tuple[int, int, int, int]:
        """(files, bytes, files on closed tickets, bytes on closed tickets)."""
        # raw: sums over CASE, across a join
        rows = await execute_raw(
            f"SELECT COUNT(*) AS n, COALESCE(SUM(a.size), 0) AS used, COALESCE(SUM({_CLOSED}), 0) AS closed, "
            f"COALESCE(SUM(CASE WHEN {_CLOSED} THEN a.size ELSE 0 END), 0) AS closed_used "
            "FROM attachments a JOIN issues i ON i.id = a.issue_id WHERE i.project_id = ?",
            [project_id],
        )
        row = rows[0]
        return int(row["n"]), int(row["used"]), int(row["closed"]), int(row["closed_used"])

    @staticmethod
    async def list_for_project(
        project_id: str, *, sort: str = "size", closed: bool | None = None, skip: int = 0, limit: int = 50,
    ) -> list[tuple[OxydeAttachment, OxydeIssue]]:
        """A page of the project's files with their tickets: the largest
        or the oldest first, on closed tickets only, open ones only, or
        (None) all."""
        files = OxydeAttachment.objects.filter(issue__project_id=project_id)
        if closed is not None:
            files = (files.filter if closed else files.exclude)(issue__status__in=_CLOSED_STATUSES)
        order = {"size": ("-size", "created_at", "id"), "oldest": ("created_at", "id")}[sort]
        page = await files.join("issue").order_by(*order).offset(skip).limit(limit).all()
        return [(file, file.issue) for file in page]

    async def clear_closed(self, project, closed_before: datetime, *, dry_run: bool) -> ClearResult:
        """Delete the files on the project's tickets closed before then,
        or with ``dry_run`` only count them. A file that anything else
        still links to is kept (``_LINK_SOURCES``). Their blobs stay for
        the sweep, as after any delete.

        The links are read before the transaction, because reading them
        all takes a while on a big server and nobody else can write
        meanwhile. Inside it only what changed since is read again."""
        # Always four digits for the year, unlike strftime: compared as text.
        cutoff = closed_before.astimezone(timezone.utc).replace(tzinfo=None).isoformat(sep=" ", timespec="seconds")
        started = datetime.now(timezone.utc)
        rows = await self._closed_files(project.id, cutoff)
        linked = await self._linked_elsewhere(project.id, cutoff) if rows else set()
        going = [row for row in rows if row["id"] not in linked]
        if not dry_run and going:
            async with atomic():
                # From here nothing is reopened, linked or edited until the end.
                now = await self._closed_files(project.id, cutoff)
                since = started if {r["id"] for r in rows} == {r["id"] for r in now} else None
                rows, linked = now, linked | await self._linked_elsewhere(project.id, cutoff, since)
                going = [row for row in rows if row["id"] not in linked]
                await self._let_go(list({row["sha256"] for row in going}))
                for start in range(0, len(going), _SWEEP_BATCH):
                    ids = [row["id"] for row in going[start:start + _SWEEP_BATCH]]
                    await OxydeAttachment.objects.filter(id__in=ids).delete()
        return ClearResult(
            count=len(going), bytes=sum(int(row["size"]) for row in going),
            issue_count=len({row["issue_id"] for row in going}), kept_count=len(rows) - len(going),
        )

    @staticmethod
    async def _closed_files(project_id: str, cutoff: str) -> list[dict]:
        # raw: compares when a ticket closed as text, falling back to another column
        return await execute_raw(
            "SELECT a.id, a.issue_id, a.size, a.sha256 FROM attachments a JOIN issues i ON i.id = a.issue_id "
            f"WHERE {_LONG_CLOSED}",
            [project_id, cutoff],
        )

    @staticmethod
    async def _linked_elsewhere(project_id: str, cutoff: str, since: datetime | None = None) -> set[str]:
        """The attachments that any text links to, on any ticket but the
        ones being cleared. With ``since``, the large tables are read only
        where they changed after it."""
        found: set[str] = set()
        for source in _LINK_SOURCES:
            body = " || ' ' || ".join(f"COALESCE(t.{column}, '')" for column in source.columns)
            join, where, params = "", "", []
            if source.issue is not None:
                join = f"LEFT JOIN issues i ON i.id = t.{source.issue}"
                where = f"AND (i.id IS NULL OR NOT ({_LONG_CLOSED}))"
                params = [project_id, cutoff]
            if since is not None and source.large:
                where += " AND t.updated_at >= ?"
                params.append(since)
            last = 0
            while True:
                # raw: goes through each table by rowid, and one of them may have no ticket
                rows = await execute_raw(
                    f"SELECT t.rowid AS at, {body} AS body FROM {source.table} t {join} "
                    f"WHERE t.rowid > ? AND ({body}) LIKE '%/attachments/%' {where} ORDER BY t.rowid LIMIT {_LINK_BATCH}",
                    [last, *params],
                )
                if rows:
                    texts = [row["body"] for row in rows]
                    found |= await asyncio.to_thread(lambda: {m.lower() for t in texts for m in _LINK.findall(t)})
                    last = rows[-1]["at"]
                if len(rows) < _LINK_BATCH:
                    break
        return found

    @asynccontextmanager
    async def received(
        self, chunks: AsyncIterator[bytes], *, allowed: Callable[[], Awaitable[tuple]],
    ) -> AsyncIterator[StagedBlob]:
        """``chunks`` as a checked file, ready to ``attach``, and gone
        afterwards unless it was. ``allowed`` raises, or returns the issue
        the file is for and its project. Slow, and done outside a
        transaction, where every other writer would wait for it."""
        _issue, project = await allowed()
        # Refuse a project already at its quota before reading the body.
        await self.check_quota(project.id)
        staged = await self.store.stage(chunks, get_settings().attachment_max_bytes)
        try:
            if self.bucket is not None:
                # Not sent for nothing, nor for somebody who may not any more.
                _issue, project = await allowed()
                await self.check_quota(project.id, staged.size)
                await self.bucket.put(staged.temp_path, sha256=staged.sha256, size=staged.size)
            yield staged
            if self.bucket is not None and staged.attached:
                # Whoever attached it will most likely look at it.
                try:
                    await self.bucket.keep(staged.temp_path, staged.sha256)
                except OSError:  # it is attached all the same
                    logger.exception("could not keep an attached file in the cache")
        finally:
            self.store.discard(staged)

    async def attach(
        self, staged: StagedBlob, *, uploader_id: str, filename: str | None, comment_id: str | None,
        allowed: Callable[[], Awaitable[tuple]],
    ) -> tuple[OxydeAttachment, str]:
        """Save the row for a ``received`` file; the row, and the id of the
        project it went to. ``allowed`` is asked again: things may have
        changed while the bytes came in (CHT-2579)."""
        async with atomic():
            # The writer lock first, so the quota read and the insert
            # are one step: two uploads at once cannot both fit.
            await take_writer_lock()
            issue, project = await allowed()
            await self.check_quota(project.id, staged.size)
            # Into place before the row: a row whose blob failed to
            # land would answer 410, a blob whose row rolled back is
            # only an orphan for the sweep.
            if self.bucket is not None:
                await self.bucket.still_stored(staged.sha256)
            else:
                self.store.commit(staged)
            attachment = await OxydeAttachment.objects.create(
                issue_id=issue.id, comment_id=comment_id, uploader_id=uploader_id,
                sha256=staged.sha256, size=staged.size, content_type=staged.content_type,
                filename=clean_filename(filename),
            )
        staged.attached = True
        return attachment, project.id

    @staticmethod
    async def list_for_issue(issue_id: str) -> list[OxydeAttachment]:
        return await OxydeAttachment.objects.filter(issue_id=issue_id).order_by("created_at", "id").all()

    @staticmethod
    async def get(attachment_id: str) -> OxydeAttachment | None:
        return await OxydeAttachment.objects.filter(id=attachment_id).first()

    async def delete(self, attachment: OxydeAttachment) -> None:
        """Delete the row. The blob stays for the sweep, dated now so its
        grace starts here (module docstring)."""
        await self.release(attachment_id=attachment.id)
        await OxydeAttachment.objects.filter(id=attachment.id).delete()

    async def release(
        self, *, attachment_id: str | None = None, issue_id: str | None = None,
        project_id: str | None = None, team_id: str | None = None,
    ) -> None:
        """Re-date the blobs of the attachment rows about to be deleted
        with that attachment, issue, project or team (exactly one), so
        the sweep's grace counts from now. Call it before the delete: a
        blob dated and then not orphaned after all only waits longer."""
        keys = [(k, v) for k, v in (("attachment", attachment_id), ("issue", issue_id),
                                    ("project", project_id), ("team", team_id)) if v is not None]
        if len(keys) != 1:
            raise ValueError("release takes exactly one of attachment_id, issue_id, project_id or team_id")
        (key, value), = keys
        where = {
            "attachment": "a.id = ?",
            "issue": "a.issue_id = ?",
            "project": "i.project_id = ?",
            "team": "i.project_id IN (SELECT id FROM projects WHERE team_id = ?)",
        }[key]
        # raw: across a relation the ORM reads the whole ticket for each file, while every writer waits
        rows = await execute_raw(
            f"SELECT DISTINCT a.sha256 FROM attachments a JOIN issues i ON i.id = a.issue_id WHERE {where}",
            [value],
        )
        shas = [row["sha256"] for row in rows]
        if shas:
            await self._let_go(shas)

    async def sweep_orphans(self, *, now: float | None = None) -> SweepResult:
        """Delete stale ``tmp/*.part`` files, and the blobs no row names
        that are older than ORPHAN_GRACE_SECONDS (module docstring), on
        disk and in the bucket."""
        now = time.time() if now is None else now
        cutoff = now - ORPHAN_GRACE_SECONDS
        result = SweepResult()
        result.parts_deleted = await asyncio.to_thread(self.store.delete_stale_parts, now - STALE_PART_SECONDS)
        candidates = await asyncio.to_thread(self.store.blobs_older_than, cutoff)
        for start in range(0, len(candidates), _SWEEP_BATCH):
            batch = candidates[start:start + _SWEEP_BATCH]
            # Without the lock first, so a store whose old blobs are all
            # in use never waits for it.
            named = await attachment_bucket.named([sha for sha, _ in batch])
            orphans = [(sha, path) for sha, path in batch if sha not in named]
            if not orphans:
                continue
            async with atomic():
                # The writer lock, as an upload takes it: no row can be
                # added for these blobs, nor any of them re-dated by an
                # upload's commit, until this transaction ends.
                await take_writer_lock()
                named = await attachment_bucket.named([sha for sha, _ in orphans])
                for sha, path in orphans:
                    if sha in named:
                        continue
                    # Read after the reference check: a reuse that landed
                    # before the lock re-dated the blob.
                    try:
                        st = path.lstat()
                    except FileNotFoundError:
                        continue
                    if not stat.S_ISREG(st.st_mode) or st.st_mtime >= cutoff:
                        continue
                    try:
                        path.unlink()
                    except FileNotFoundError:
                        continue
                    result.blobs_deleted += 1
                    result.bytes_freed += st.st_size
                    result.deleted.append(sha)
        if self.bucket is not None and not get_settings().s3_missing:
            for sha, size in await self.bucket.sweep(datetime.fromtimestamp(cutoff, timezone.utc)):
                result.blobs_deleted += 1
                result.bytes_freed += size
                result.deleted.append(sha)
        return result


async def run_sweeper(interval: float | None = None) -> None:
    """Sweep now, then every ``interval`` seconds
    (``attachment_sweep_interval_seconds``; 0 sweeps once). A failed
    sweep is logged and tried again at the next interval. A database
    with no ``attachments`` table (one built by hand and served as it
    is) has nothing to sweep: that is logged once, at debug level, not
    as a failure every interval. Runs until cancelled (the app's
    lifespan does, at shutdown)."""
    if interval is None:
        interval = get_settings().attachment_sweep_interval_seconds
    said_no_table = False
    while True:
        try:
            result = await AttachmentService().sweep_orphans()
            if result.blobs_deleted or result.parts_deleted:
                logger.info(
                    "attachment sweep: deleted %d orphaned blob(s) (%d bytes) and %d stale upload file(s)",
                    result.blobs_deleted, result.bytes_freed, result.parts_deleted,
                )
        except asyncio.CancelledError:
            raise
        except Exception as e:
            if "no such table" in str(e).lower():
                if not said_no_table:
                    logger.debug("attachment sweep skipped: this database has no attachments table (%s)", e)
                    said_no_table = True
            else:
                logger.exception("attachment sweep failed")
        if interval <= 0:
            return
        await asyncio.sleep(interval)
