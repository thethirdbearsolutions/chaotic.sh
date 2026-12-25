"""Attachment files in a bucket (CHT-2712), for a server with the
``CHAOTIC_S3_*`` settings. Without them this module does nothing, and files
are on disk (``app.services.attachment_service.BlobStore``).

An object is named as the file on disk is, ``<sha256[:2]>/<sha256>``, so
identical files are stored once. ``stored_files`` (``OxydeStoredFile``) has
a row for each, written before the object is, and it alone says what the
sweep may delete: the bucket is never listed, and an object without a row
is never touched.

No call to the storage is made inside a transaction (``app.services.s3``
refuses), so what is decided under the writer lock and what is done after
it are two steps:

* **Upload** (``put``): the row, dated now; then the object. The
  attachment's own row comes last (``still_stored``). Whatever stops it
  halfway leaves a file nobody uses, for the sweep.
* **Sweep** (``sweep``): a file no attachment names, last used before the
  grace, is marked ``deleting_at``; then its object is deleted; then its
  row. A mark that is still there later is a deletion that failed or was
  cut short, and is tried again.
* **An upload of a file that is marked** finishes the deletion first, then
  stores its own copy. If the last try was moments ago it may still be on
  its way, and could take the new copy with it: the upload is refused
  until ``_SETTLED`` has passed.

``put`` and ``sweep`` hold a lock for each file while they work on it. The
server is one process; two servers must not share a bucket, since each
would sweep what only the other uses.

What is read is kept in ``<attachments>/cache``, up to
``attachment_cache_bytes``, the files least recently read going first.
"""
from __future__ import annotations

import asyncio
import logging
import os
import time
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from weakref import WeakValueDictionary

from oxyde import execute_raw

from app.config import get_settings
from app.db.transactions import atomic, take_writer_lock
from app.oxyde_models.attachment import OxydeAttachment
from app.oxyde_models.stored_file import OxydeStoredFile
from app.services.s3 import S3, StorageUnavailable

logger = logging.getLogger(__name__)

# How long after it was begun a deletion cannot still be on its way.
_SETTLED = timedelta(minutes=5)
# A file read this recently stays in the cache: it may be on its way to
# somebody who has not opened it yet.
_JUST_READ_SECONDS = 60.0
_BATCH = 200

# One for each file being worked on, by its sha256.
_locks: WeakValueDictionary[str, asyncio.Lock] = WeakValueDictionary()


def _lock(sha256: str) -> asyncio.Lock:
    lock = _locks.get(sha256)
    if lock is None:
        lock = _locks[sha256] = asyncio.Lock()
    return lock


def _now() -> datetime:
    return datetime.now(timezone.utc)


async def used_now(shas: list[str]) -> None:
    """Date these files now, inside the transaction that lets go of them.
    Those not in a bucket have no row, and are not affected."""
    for start in range(0, len(shas), _BATCH):
        await OxydeStoredFile.objects.filter(sha256__in=shas[start:start + _BATCH]).update(last_used_at=_now())


async def is_in_a_bucket(sha256: str) -> bool:
    return await OxydeStoredFile.objects.filter(sha256=sha256).exists()


async def named(shas: list[str]) -> set[str]:
    """Those of ``shas`` some attachment row names."""
    return set(await OxydeAttachment.objects.filter(sha256__in=list(shas)).values_list("sha256", flat=True).all())


class AttachmentBucket:
    def __init__(self, s3: S3, root: Path):
        """``root`` is the attachments directory, for the cache."""
        self.s3 = s3
        self.cache = root / "cache"
        self.tmp = root / "tmp"

    @staticmethod
    def _key(sha256: str) -> str:
        return f"{sha256[:2]}/{sha256}"

    # -- upload --------------------------------------------------------------

    async def put(self, path: Path, *, sha256: str, size: int) -> None:
        """Store the file at ``path``, whether or not it is there already:
        that costs little, and mends an object that was lost."""
        async with _lock(sha256):
            if not await self._expect(sha256, size):
                await self._finish_deleting(sha256)
                if not await self._expect(sha256, size):  # pragma: no cover -- the lock is ours
                    raise StorageUnavailable(f"{sha256} is being deleted")
            await self.s3.put(self._key(sha256), path, sha256=sha256)

    @staticmethod
    async def _expect(sha256: str, size: int) -> bool:
        """Write down that the file will be there, used now. False if its
        deletion has begun."""
        async with atomic():
            await take_writer_lock()
            row = await OxydeStoredFile.objects.filter(sha256=sha256).first()
            if row is None:
                await OxydeStoredFile.objects.create(sha256=sha256, size=size)
            elif row.deleting_at is not None:
                return False
            else:
                await used_now([sha256])
            return True

    @staticmethod
    async def still_stored(sha256: str) -> None:
        """Inside the transaction that saves an attachment's row: the file
        is there, and is used now, so that no sweep can take it."""
        await take_writer_lock()
        kept = OxydeStoredFile.objects.filter(sha256=sha256, deleting_at__isnull=True)
        if not await kept.update(last_used_at=_now()):
            raise StorageUnavailable(f"{sha256} was deleted while it was being attached")

    # -- download ------------------------------------------------------------

    async def get(self, *, sha256: str, size: int) -> Path:
        """The file in the cache, fetched if it is not there. Raises
        ObjectMissing if the bucket has none."""
        final = self.cache / sha256
        if self._reuse(final):
            return final
        async with _lock(sha256):
            if self._reuse(final):  # somebody else fetched it meanwhile
                return final
            self.tmp.mkdir(parents=True, exist_ok=True)
            part = self.tmp / f"{uuid.uuid4().hex}.part"
            try:
                await self.s3.get(self._key(sha256), part, sha256=sha256, size=size)
                await self.keep(part, sha256)
            except OSError as exc:  # this disk is full, say: the file is not gone
                raise StorageUnavailable(f"{sha256} could not be kept in the cache: {exc}") from exc
            finally:
                part.unlink(missing_ok=True)
        return final

    @staticmethod
    def _reuse(path: Path) -> bool:
        try:
            os.utime(path)
        except FileNotFoundError:
            return False
        return True

    async def keep(self, path: Path, sha256: str) -> None:
        """Move a file that is in the bucket into the cache."""
        self.cache.mkdir(parents=True, exist_ok=True)
        os.replace(path, self.cache / sha256)
        os.utime(self.cache / sha256)
        await asyncio.to_thread(self._make_room, get_settings().attachment_cache_bytes)

    def _make_room(self, limit: int) -> None:
        """Drop the files least recently read until the cache fits."""
        files = []
        for entry in os.scandir(self.cache):
            try:
                info = entry.stat(follow_symlinks=False)
            except FileNotFoundError:
                continue
            files.append((info.st_mtime, info.st_size, entry.path))
        total = sum(size for _, size, _ in files)
        for read_at, size, path in sorted(files):
            if total <= limit or read_at > time.time() - _JUST_READ_SECONDS:
                break
            Path(path).unlink(missing_ok=True)
            total -= size

    # -- sweep ---------------------------------------------------------------

    async def sweep(self, cutoff: datetime) -> list[tuple[str, int]]:
        """Delete the files no attachment names that were last used before
        ``cutoff``, and those whose deletion was left unfinished; each one's
        sha256 and size. Stops at the first the storage will not delete: it
        is most likely out of reach for the others too."""
        deleted = []
        try:
            for row in await OxydeStoredFile.objects.filter(deleting_at__lt=_now() - _SETTLED).all():
                async with _lock(row.sha256):
                    if await self._begin_again(row.sha256):
                        await self._delete(row.sha256)
                        deleted.append((row.sha256, row.size))
            # raw: a subquery, for a file that no attachment names
            orphans = await execute_raw(
                "SELECT f.sha256, f.size FROM stored_files f WHERE f.deleting_at IS NULL AND f.last_used_at < ? "
                "AND NOT EXISTS (SELECT 1 FROM attachments a WHERE a.sha256 = f.sha256)",
                [cutoff],
            )
            for row in orphans:
                async with _lock(row["sha256"]):
                    if await self._begin(row["sha256"], cutoff):
                        await self._delete(row["sha256"])
                        deleted.append((row["sha256"], row["size"]))
        except StorageUnavailable as exc:
            logger.warning("attachment sweep: the storage would not delete a file, trying again later: %s", exc)
        return deleted

    @staticmethod
    async def _begin(sha256: str, cutoff: datetime) -> bool:
        """Mark a file for deletion if it is still nobody's. Under the
        writer lock: no attachment can be saved that names it meanwhile,
        and none after, since ``still_stored`` looks for the mark."""
        async with atomic():
            await take_writer_lock()
            if await named([sha256]):
                return False
            nobodys = OxydeStoredFile.objects.filter(
                sha256=sha256, deleting_at__isnull=True, last_used_at__lt=cutoff,
            )
            return bool(await nobodys.update(deleting_at=_now()))

    @staticmethod
    async def _begin_again(sha256: str) -> bool:
        """False if an upload finished the deletion meanwhile."""
        marked = OxydeStoredFile.objects.filter(sha256=sha256, deleting_at__isnull=False)
        return bool(await marked.update(deleting_at=_now()))

    async def _finish_deleting(self, sha256: str) -> None:
        row = await OxydeStoredFile.objects.filter(sha256=sha256).first()
        if row is not None and row.deleting_at is not None and _now() - row.deleting_at < _SETTLED:
            raise StorageUnavailable(f"{sha256} is being deleted")
        if await self._begin_again(sha256):
            await self._delete(sha256)

    async def _delete(self, sha256: str) -> None:
        """Delete a file that is marked, and then its row."""
        await self.s3.delete(self._key(sha256))
        (self.cache / sha256).unlink(missing_ok=True)
        await OxydeStoredFile.objects.filter(sha256=sha256, deleting_at__isnull=False).delete()
