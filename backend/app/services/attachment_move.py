"""Moving the attachments already on disk into the bucket (CHT-2714).

Two commands, run by ``chaotic system attachments`` as a process of their
own beside the server, with the server's environment:

* ``move`` copies every file an attachment names into the bucket, reads it
  back and checks its sha256. It deletes nothing. Stopped at any point and
  run again, it goes on: a file whose copy is good is not sent again.
* ``clear`` deletes from the disk what the bucket has. It reads every copy
  back first, in the time that the server has for a download, and deletes
  nothing unless all are whole. Then it asks once more for each just before
  deleting its file, which it does under the writer lock, if
  ``stored_files`` still says that the bucket has it.

A file is looked for on the disk first, then in the bucket
(``AttachmentService.file_of``), and its name is its sha256, so it opens
before, during and after.

What the server does in the meantime (attach, let go, sweep) is safe from
this process as from its own: what matters is in the database, under the
writer lock. ``AttachmentBucket``'s locks are only for one process.

``clear`` must not run while the server reads the disk alone: one that was
not restarted since the settings were made, or was restarted without them.
So each start of the server writes down the bucket it uses
(``say_which_bucket``). That note also tells whether the attachments
directory and the bucket are the same place, as when one is a mount of the
other: then the bucket has it too.
"""
from __future__ import annotations

import argparse
import asyncio
import contextlib
import dataclasses
import hashlib
import logging
import os
import sys
from collections.abc import AsyncIterator
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path

from oxyde import execute_raw
from oxyde.exceptions import OxydeError

from app.config import get_settings
from app.db.transactions import atomic, take_writer_lock
from app.oxyde_models.stored_file import OxydeStoredFile
from app.services import attachment_bucket
from app.services.attachment_bucket import AttachmentBucket
from app.services.attachment_service import BlobStore, configured_bucket
from app.services.s3 import ObjectMissing, OtherBytes, StorageRefused, StorageUnavailable

logger = logging.getLogger(__name__)

_IN_USE = "bucket-in-use"  # in the attachments directory; no blob has such a name
# For one file. A line that stands still is given up after seconds.
_SECONDS = 3600.0
# After so many files in a row that the storage did not answer for, ask
# whether it answers at all.
_ASK_AFTER = 3
_SHOWN = 20
_SAY_EVERY = 50


class CannotMove(Exception):
    """The reason, for whoever ran the command."""


def say_which_bucket() -> None:
    """At the server's start: the bucket it keeps attachments in."""
    try:
        store = BlobStore()
        bucket = configured_bucket(store.root)
        uses = bucket.name if bucket is not None and not get_settings().s3_missing else None
        if _written_down(store) == uses:
            return  # a full disk might not take it again
        path = store.root / _IN_USE
        try:
            path.unlink(missing_ok=True)
        except OSError:
            path.write_text("")
        if uses is not None:
            store.root.mkdir(parents=True, exist_ok=True)
            path.write_text(uses)
    except OSError:
        logger.exception("could not write down which bucket this server uses")


def _written_down(store: BlobStore) -> str | None:
    try:
        return (store.root / _IN_USE).read_text()
    except FileNotFoundError:
        return None


@dataclass
class Report:
    moved: int = 0
    moved_bytes: int = 0
    already: int = 0
    failed: dict[str, str] = field(default_factory=dict)  # sha256 -> why
    nowhere: list[str] = field(default_factory=list)  # sha256
    unanswered: int = 0  # in a row
    deleted: int = 0
    deleted_bytes: int = 0


class Mover:
    def __init__(self, *, seconds: float | None):
        """``seconds``: for one file; None is what the server has."""
        self.store = BlobStore()
        bucket = configured_bucket(self.store.root)
        if bucket is None:
            raise CannotMove("This server has no bucket. Set the CHAOTIC_S3_* settings first, then restart it. "
                             "(If it has one, its settings are where this command does not look, "
                             "such as an EnvironmentFile= of the service.)")
        if missing := get_settings().s3_missing:
            raise CannotMove(f"Not set: {', '.join(missing)}.")
        self.bucket = AttachmentBucket(dataclasses.replace(bucket.s3, seconds=seconds), self.store.root)
        self.report = Report()

    @staticmethod
    async def wanted() -> dict[str, int]:
        """sha256 -> size of every file that an attachment names."""
        # raw: one row for each file, however many attachments name it
        rows = await execute_raw("SELECT sha256, MAX(size) AS size FROM attachments GROUP BY sha256 ORDER BY sha256", [])
        return {row["sha256"]: row["size"] for row in rows}

    async def move(self) -> Report:
        wanted = await self.wanted()
        print(f"{_files(len(wanted))} to look at. Nothing is deleted from the disk.", flush=True)
        for done, (sha256, size) in enumerate(wanted.items(), start=1):
            async with self._noting(sha256):
                await self._move_one(sha256, size)
            if done % _SAY_EVERY == 0:
                print(f"  {done} of {len(wanted)}", flush=True)
        return self.report

    async def _move_one(self, sha256: str, size: int) -> None:
        path = self.store.path_for(sha256)
        damaged = False
        try:
            await self.check(sha256, size)
        except ObjectMissing:
            pass
        except OtherBytes:
            damaged = True
        except StorageRefused:
            if not path.is_file():
                raise  # it may well be there
        else:
            self.report.already += 1
            return
        if not path.is_file():
            row = await OxydeStoredFile.objects.filter(sha256=sha256).first()
            if damaged:
                raise StorageRefused("damaged in the bucket, and not on the disk")
            if row is not None and row.bucket != self.bucket.name:
                raise StorageRefused(f"not on the disk, but in another bucket: {row.bucket}")
            self.report.nowhere.append(sha256)
            return
        if await asyncio.to_thread(_sha256_of, path) != sha256:
            raise StorageRefused("the file on the disk is damaged, and was not copied")
        await self.bucket.put(path, sha256=sha256, size=size)
        try:
            await self.check(sha256, size)
        except (ObjectMissing, OtherBytes) as exc:
            raise StorageRefused("the storage took it, and then did not have it") from exc
        self.report.moved += 1
        self.report.moved_bytes += size

    async def clear(self) -> None:
        self._server_uses_it()
        await self._is_another_place()
        on_disk = {sha: size for sha, size in (await self.wanted()).items() if self.store.path_for(sha).is_file()}
        print(f"Reading {_files(len(on_disk))} back from the bucket. Nothing is deleted before all are checked.",
              flush=True)
        stored = {}
        for done, (sha256, size) in enumerate(on_disk.items(), start=1):
            async with self._noting(sha256):
                try:
                    stored[sha256] = await self.check(sha256, size)
                except ObjectMissing:
                    raise StorageRefused("not in the bucket") from None
                except OtherBytes:
                    raise StorageRefused("damaged in the bucket") from None
            if done % _SAY_EVERY == 0:
                print(f"  {done} of {len(on_disk)}", flush=True)
        if self.report.failed:
            raise CannotMove("Not every file could be checked, so none was deleted. Run move-to-bucket, and this again. "
                             "If a file fails there too, put it back from a backup, or delete that attachment.")
        for sha256, size in on_disk.items():
            async with self._noting(sha256):
                now = await self.bucket.written(sha256)
                if now is None:
                    raise StorageRefused("no longer in the bucket; move-to-bucket copies it again")
                if now != stored[sha256]:
                    raise StorageRefused("written again in the bucket since it was checked")
                await self._delete_from_disk(sha256, size)

    def _server_uses_it(self) -> None:
        if _written_down(self.store) != self.bucket.name:
            raise CannotMove("The server was last started without this bucket, and would not find the files there. "
                             "Restart it, then run this again. (If you did, it could not write down which bucket it "
                             "uses: the disk may be full. Its log says why.)")

    async def _is_another_place(self) -> None:
        """Not the same files under another name: a mount of the bucket, or
        a storage that serves this very directory."""
        try:
            same = await self.bucket.s3.modified_at(_IN_USE) is not None
        except StorageUnavailable as exc:
            raise CannotMove(f"The storage did not say whether it is another place than this disk ({exc}).") from exc
        if same:
            raise CannotMove("The attachments directory of this server and the bucket look like the same place: a file "
                             f"that is only in that directory ({_IN_USE}) is in the bucket too. Deleting the "
                             "attachments here would delete them there.")

    async def _delete_from_disk(self, sha256: str, size: int) -> None:
        """Under the writer lock, so that no sweep can begin to delete the
        copy in the bucket at the same time. A file that no attachment names
        any more is left for the sweep of the disk."""
        async with atomic():
            await take_writer_lock()
            self._server_uses_it()
            if not await attachment_bucket.named([sha256]):
                return
            if not await self._known(sha256):
                raise StorageRefused("the database no longer says that it is in the bucket")
            self.store.path_for(sha256).unlink(missing_ok=True)
        self.report.deleted += 1
        self.report.deleted_bytes += size

    async def check(self, sha256: str, size: int) -> datetime | None:
        """Read all of the file from the bucket; raises as
        ``AttachmentBucket.check`` does. If the database does not know of it,
        as after a restore of a backup from before the move, it does then."""
        written = await self.bucket.check(sha256, size)
        if not await self._known(sha256):
            await self.bucket.adopt(sha256, size)
        return written

    def _known(self, sha256: str):
        return OxydeStoredFile.objects.filter(
            sha256=sha256, bucket=self.bucket.name, deleting_at__isnull=True,
        ).exists()

    @contextlib.asynccontextmanager
    async def _noting(self, sha256: str) -> AsyncIterator[None]:
        """One file that fails does not stop the rest, but a storage that
        does not answer does."""
        try:
            yield
        except (StorageUnavailable, OxydeError, OSError) as exc:
            busy = isinstance(exc, OxydeError) and "locked" in str(exc)
            self.report.failed[sha256] = "the database was busy" if busy else str(exc)
            if isinstance(exc, StorageRefused) or not isinstance(exc, StorageUnavailable):
                self.report.unanswered = 0
                return
            self.report.unanswered += 1
            if self.report.unanswered >= _ASK_AFTER:
                await self._ask()
                self.report.unanswered = 0
        else:
            self.report.unanswered = 0

    async def _ask(self) -> None:
        try:
            await self.bucket.s3.modified_at("no-such-file")
        except StorageRefused:
            pass  # an answer
        except StorageUnavailable as exc:
            raise CannotMove(f"The storage does not answer ({exc}). Run this again to go on.") from exc


def _sha256_of(path: Path) -> str:
    with open(path, "rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def _files(count: int) -> str:
    return f"{count} file" if count == 1 else f"{count} files"


def _size(count: int) -> str:
    return f"{count / (1 << 20):.1f} MiB"


async def _attached_as(sha256: str) -> list[str]:
    """Where this file is attached: ticket and file name."""
    # raw: a join along plain id columns
    rows = await execute_raw(
        "SELECT p.key || '-' || i.number AS ticket, a.filename FROM attachments a "
        "JOIN issues i ON i.id = a.issue_id JOIN projects p ON p.id = i.project_id "
        "WHERE a.sha256 = ? ORDER BY a.created_at", [sha256],
    )
    return [f"{row['ticket']}: {row['filename']}" for row in rows]


async def _list(title: str, files: dict[str, str]) -> None:
    if files:
        print(title)
        for sha256, why in list(files.items())[:_SHOWN]:
            print(f"  {', '.join(await _attached_as(sha256))} ({why})")
        if len(files) > _SHOWN:
            print(f"  and {len(files) - _SHOWN} more")


async def run(command: str = "move") -> int:
    """The exit status: 0 if all went well for every file, else 1."""
    stopped = None
    try:
        mover = Mover(seconds=None if command == "clear" else _SECONDS)
    except CannotMove as exc:
        print(exc)
        return 1
    report = mover.report
    try:
        await (mover.clear() if command == "clear" else mover.move())
    except CannotMove as exc:
        stopped = exc
    finally:  # also when somebody stops it
        if command == "clear":
            print(f"Deleted from the disk: {_files(report.deleted)} ({_size(report.deleted_bytes)}).")
        else:
            print(f"Copied to the bucket and checked: {_files(report.moved)} ({_size(report.moved_bytes)}). "
                  f"Already there: {report.already}.")
    if command == "clear":
        await _list(f"Kept on the disk, because of a problem: {_files(len(report.failed))}.", report.failed)
    else:
        await _list(f"Failed: {_files(len(report.failed))}. Run this again to try them again.", report.failed)
    await _list("Neither on the disk nor in the bucket:", {sha: f"sha256 {sha}" for sha in report.nowhere})
    if stopped:
        print(stopped)
    return 1 if stopped or report.failed or report.nowhere else 0


async def main(argv: list[str]) -> int:
    from app.oxyde_db import close_oxyde, init_oxyde, verify_migrations_current

    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=["move", "clear"])
    command = parser.parse_args(argv).command
    await init_oxyde()
    try:
        try:
            await verify_migrations_current()
        except RuntimeError:
            print("The database and the installed server are not of the same version. Run: chaotic system upgrade")
            return 1
        return await run(command)
    finally:
        await close_oxyde()


def command_line(argv: list[str]) -> None:  # pragma: no cover -- tests run it as a process
    try:
        status = asyncio.run(main(argv))
    except KeyboardInterrupt:
        print("\nStopped. Nothing is lost: run it again to go on.")
        status = 130
    sys.stdout.flush()
    sys.stderr.flush()
    # The database is closed. Python's own way out can meet one of Oxyde's
    # threads still ending, and abort though all is done (CHT-2381).
    os._exit(status)


if __name__ == "__main__":  # pragma: no cover
    command_line(sys.argv[1:])
