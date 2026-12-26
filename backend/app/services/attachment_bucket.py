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

* **Upload** (``put``): the row, dated now; then the object, whether or
  not it is there already. The attachment's own row comes last
  (``still_stored``). Whatever stops it halfway leaves a file nobody uses,
  for the sweep.
* **Sweep** (``sweep``): a file no attachment names, last used before the
  grace, is marked ``deleting_at``; then its object is deleted; then its
  row. A mark that is still there later is a deletion that failed or was
  cut short, and is tried again.
* **An upload of a file that is marked** takes the mark off and stores its
  own copy. If the last try was moments ago it may still be on its way,
  and could take the new copy with it: the upload is refused until
  ``_SETTLED`` has passed.
* **A database put back from a backup** does not know what was attached
  since, and may itself be replaced by the newer one again. A restore
  dates every row anew (``chaotic system backup --restore``); the object
  knows too: every upload writes it anew. One written after the grace began is
  not deleted, whatever the row says.

``put`` and ``sweep`` hold a lock for each file while they work on it. The
server is one process; two servers must not share a bucket, since each
would sweep what only the other uses. A row says which bucket its file is
in, and only that one is asked to delete it.

What is read is kept in ``<attachments>/cache``, up to
``attachment_cache_bytes``, the files least recently read going first.
"""
from __future__ import annotations

import asyncio
import contextlib
import logging
import os
import time
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from weakref import WeakValueDictionary

from oxyde import execute_raw

from app.config import get_settings
from app.db import transactions
from app.db.transactions import atomic, take_writer_lock
from app.oxyde_models.attachment import OxydeAttachment
from app.oxyde_models.stored_file import OxydeStoredFile
from app.services import s3
from app.services.s3 import S3, ObjectMissing, StorageRefused, StorageUnavailable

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


# The downloads on their way, by the cache file each is for.
_fetching: dict[Path, asyncio.Task[None]] = {}


def _fetched(path: Path, task: asyncio.Task[None]) -> None:
    _fetching.pop(path, None)
    if not task.cancelled():
        task.exception()  # seen, even if everybody who waited has left


def _now() -> datetime:
    return datetime.now(timezone.utc)


async def used_now(shas: list[str]) -> None:
    """Date these files now, before the attachments that name them go.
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
        self.name = f"{s3.endpoint.rstrip('/')}/{s3.bucket}"
        self.cache = root / "cache"
        self.tmp = root / "tmp"

    @staticmethod
    def _key(sha256: str) -> str:
        return f"{sha256[:2]}/{sha256}"

    # -- upload --------------------------------------------------------------

    async def put(self, path: Path, *, sha256: str, size: int) -> None:
        """Store the file at ``path``. The time limit counts the wait for
        somebody else storing the same file, so that in an outage each is
        told in time."""
        self.s3.check()
        try:
            async with asyncio.timeout(self.s3.seconds or s3.TOTAL_SECONDS), _lock(sha256):
                elsewhere = await self._expect(sha256, size)
                await self.s3.put(self._key(sha256), path, sha256=sha256)
                if elsewhere:  # until now
                    await OxydeStoredFile.objects.filter(sha256=sha256).update(bucket=self.name)
        except TimeoutError as exc:
            raise StorageUnavailable(f"{sha256} was not stored in time") from exc

    async def written(self, sha256: str) -> datetime | None:
        """When the file was last stored; None if it is not there."""
        return await self.s3.modified_at(self._key(sha256))

    async def adopt(self, sha256: str, size: int) -> None:
        """Write down a file that was found here, though the row does not
        say so."""
        if await self._expect(sha256, size):
            await OxydeStoredFile.objects.filter(sha256=sha256).update(bucket=self.name)

    async def _expect(self, sha256: str, size: int) -> bool:
        """Write down that the file will be here, used now. True if so far
        it is in another bucket."""
        async with atomic():
            await take_writer_lock()
            row = await OxydeStoredFile.objects.filter(sha256=sha256).first()
            if row is None:
                await OxydeStoredFile.objects.create(sha256=sha256, size=size, bucket=self.name)
                return False
            if row.deleting_at is not None and _now() - row.deleting_at < _SETTLED:
                raise StorageUnavailable(f"{sha256} is being deleted")
            await OxydeStoredFile.objects.filter(sha256=sha256).update(last_used_at=_now(), deleting_at=None)
            return row.bucket != self.name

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
        ObjectMissing if the bucket has none. All who ask for one file at
        once wait for the same call, and share what comes of it."""
        if transactions.active():
            raise RuntimeError("a file was asked of the storage inside a transaction")
        final = self.cache / sha256
        if self._reuse(final, size):
            return final
        fetching = _fetching.get(final)
        if fetching is None:
            fetching = _fetching[final] = asyncio.create_task(self._fetch(sha256, size))
            fetching.add_done_callback(lambda task: _fetched(final, task))
        await asyncio.shield(fetching)
        return final

    async def check(self, sha256: str, size: int) -> datetime | None:
        """Read all of the file, and keep nothing. Raises ObjectMissing or
        OtherBytes if it is not there. Returns when it was stored."""
        return await self.s3.get(self._key(sha256), None, sha256=sha256, size=size)

    async def _fetch(self, sha256: str, size: int) -> None:
        part = self.tmp / f"{uuid.uuid4().hex}.part"
        try:
            self.tmp.mkdir(parents=True, exist_ok=True)
            await self.s3.get(self._key(sha256), part, sha256=sha256, size=size)
            await self.keep(part, sha256)
        except ObjectMissing:
            row = await OxydeStoredFile.objects.filter(sha256=sha256).first()
            if row is not None and row.bucket != self.name:
                raise StorageUnavailable(f"{sha256} is in another bucket: {row.bucket}") from None
            if row is not None:
                logger.error("attachment %s should be in the bucket, and is not", sha256)
            raise
        except OSError as exc:  # this disk is full, say: the file is not gone
            raise StorageUnavailable(f"{sha256} could not be kept in the cache: {exc}") from exc
        finally:
            with contextlib.suppress(OSError):
                part.unlink(missing_ok=True)

    @staticmethod
    def _reuse(path: Path, size: int) -> bool:
        """Whether the cache has the file, whole. Dated, as just read."""
        try:
            if path.stat().st_size != size:  # cut short when the power went
                return False
            os.utime(path)
        except OSError:
            return False
        return True

    async def keep(self, path: Path, sha256: str) -> None:
        """Move a file that is in the bucket into the cache."""
        def move() -> None:
            self.cache.mkdir(parents=True, exist_ok=True)
            with open(path, "rb") as f:  # whole on the disk before it has its name
                os.fsync(f.fileno())
            os.utime(path)
            os.replace(path, self.cache / sha256)
            with contextlib.suppress(OSError):  # the file is there all the same
                self._make_room(get_settings().attachment_cache_bytes)

        await asyncio.to_thread(move)

    def _make_room(self, limit: int) -> None:
        """Drop the files least recently read until the cache fits."""
        files = []
        for entry in os.scandir(self.cache):
            with contextlib.suppress(FileNotFoundError):
                info = entry.stat(follow_symlinks=False)
                if entry.is_file(follow_symlinks=False):
                    files.append((info.st_mtime, info.st_size, entry.path))
        total = sum(size for _, size, _ in files)
        for _, size, path in sorted(files):
            if total <= limit:
                break
            with contextlib.suppress(FileNotFoundError):
                # Looked at again: somebody may have read it since.
                if os.stat(path).st_mtime <= time.time() - _JUST_READ_SECONDS:
                    os.unlink(path)
                    total -= size

    # -- sweep ---------------------------------------------------------------

    async def sweep(self, cutoff: datetime) -> list[tuple[str, int]]:
        """Delete the files no attachment names that were last used before
        ``cutoff``, and those whose deletion was left unfinished; each one's
        sha256 and size. One that the storage will not delete is left for
        the next sweep, and so are all the others once it does not answer."""
        # raw: a subquery, for a file that no attachment names
        rows = await execute_raw(
            "SELECT f.sha256, f.size FROM stored_files f WHERE f.bucket = ? AND (f.deleting_at < ? "
            "OR (f.deleting_at IS NULL AND f.last_used_at < ? "
            "AND NOT EXISTS (SELECT 1 FROM attachments a WHERE a.sha256 = f.sha256)))",
            [self.name, _now() - _SETTLED, cutoff],
        )
        deleted, refused = [], []
        for row in rows:
            sha256 = row["sha256"]
            try:
                async with _lock(sha256):
                    written_at = await self.s3.modified_at(self._key(sha256))
                    recent = written_at is not None and written_at >= cutoff
                    if await self._begin(sha256, cutoff, keep=recent):
                        await self._delete(sha256)
                        deleted.append((sha256, row["size"]))
            except StorageRefused as exc:
                refused.append(exc)
            except StorageUnavailable as exc:
                logger.warning("attachment sweep: the storage does not answer, trying again later: %s", exc)
                break
        if refused:
            logger.warning("attachment sweep: the storage refused to delete %d file(s): %s", len(refused), refused[0])
        return deleted

    @staticmethod
    async def _begin(sha256: str, cutoff: datetime, *, keep: bool) -> bool:
        """Mark a file for deletion, now, if it is still nobody's. Under the
        writer lock: no attachment can be saved that names it meanwhile, and
        none after, since ``still_stored`` looks for the mark. One to
        ``keep``, or that has a name after all, is dated now instead."""
        async with atomic():
            await take_writer_lock()
            files = OxydeStoredFile.objects.filter(sha256=sha256)
            row = await files.first()
            if row is None or (row.deleting_at is None and row.last_used_at >= cutoff):
                return False
            if keep or await named([sha256]):
                await files.update(deleting_at=None, last_used_at=_now())
                return False
            return bool(await files.update(deleting_at=_now()))

    async def _delete(self, sha256: str) -> None:
        """Delete a file that is marked, and then its row."""
        try:
            await self.s3.delete(self._key(sha256))
        except StorageRefused:  # so it is still there
            await OxydeStoredFile.objects.filter(sha256=sha256).update(deleting_at=None)
            raise
        with contextlib.suppress(OSError):
            (self.cache / sha256).unlink()
        await OxydeStoredFile.objects.filter(sha256=sha256, deleting_at__isnull=False).delete()
