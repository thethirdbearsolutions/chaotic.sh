"""Moving the attachments already on disk into the bucket (CHT-2714).

Two commands, run by ``chaotic system attachments`` as a process of their
own beside the server, with the server's environment:

* ``move`` copies every file an attachment names into the bucket, reads it
  back and checks its sha256. It deletes nothing. Stopped at any point and
  run again, it goes on: a file whose copy is good is not sent again.
* ``clear`` deletes from the disk what the bucket has. It reads each copy
  back first, asks, and then deletes each file under the writer lock, if
  its row in ``stored_files`` still says that it is there.

A file is looked for on the disk first, then in the bucket
(``AttachmentService.file_of``), and its name is its sha256, so it opens
before, during and after.

What the server does in the meantime (attach, let go, sweep) is safe from
this process as from its own: what matters is in the database, under the
writer lock. ``AttachmentBucket``'s locks are only for one process.

``clear`` must not run while the server still reads the disk alone: one
that was not restarted since the settings were made. So each start of the
server writes down the bucket it uses (``say_which_bucket``).
"""
from __future__ import annotations

import argparse
import asyncio
import contextlib
import hashlib
import logging
import os
import sys
import uuid
from collections.abc import Iterator
from dataclasses import dataclass, field
from pathlib import Path

from oxyde import execute_raw
from oxyde.exceptions import OxydeError

from app.config import get_settings
from app.db.transactions import atomic, take_writer_lock
from app.oxyde_models.stored_file import OxydeStoredFile
from app.services import attachment_bucket
from app.services.attachment_bucket import AttachmentBucket
from app.services.attachment_service import BlobStore, configured_bucket
from app.services.s3 import ObjectMissing, StorageRefused, StorageUnavailable

logger = logging.getLogger(__name__)

_IN_USE = "bucket-in-use"  # in the attachments directory; no blob has such a name
# After so many files in a row that the storage did not answer for, stop.
_GIVE_UP_AFTER = 3
_SHOWN = 20
_SAY_EVERY = 50


class CannotMove(Exception):
    """The reason, for whoever ran the command."""


def say_which_bucket() -> None:
    """At the server's start: the bucket it keeps attachments in."""
    try:
        store = BlobStore()
        bucket = configured_bucket(store.root)
        path = store.root / _IN_USE
        path.unlink(missing_ok=True)
        if bucket is not None and not get_settings().s3_missing:
            store.root.mkdir(parents=True, exist_ok=True)
            path.write_text(bucket.name)
    except OSError:
        logger.exception("could not write down which bucket this server uses")


@dataclass
class Report:
    moved: int = 0
    moved_bytes: int = 0
    already: int = 0
    failed: list[str] = field(default_factory=list)
    nowhere: list[str] = field(default_factory=list)  # sha256
    unanswered: int = 0  # in a row


class Mover:
    def __init__(self, store: BlobStore | None = None):
        self.store = store or BlobStore()
        bucket = configured_bucket(self.store.root)
        if bucket is None:
            raise CannotMove("This server has no bucket. Set the CHAOTIC_S3_* settings first, then restart it.")
        if missing := get_settings().s3_missing:
            raise CannotMove(f"Not set: {', '.join(missing)}.")
        self.bucket: AttachmentBucket = bucket
        self.report = Report()

    @staticmethod
    async def wanted() -> dict[str, int]:
        """sha256 -> size of every file that an attachment names."""
        # raw: one row for each file, however many attachments name it
        rows = await execute_raw("SELECT sha256, MAX(size) AS size FROM attachments GROUP BY sha256 ORDER BY sha256", [])
        return {row["sha256"]: row["size"] for row in rows}

    # -- move ----------------------------------------------------------------

    async def move(self) -> Report:
        wanted = await self.wanted()
        print(f"{_files(len(wanted))} to look at. Nothing is deleted from the disk.", flush=True)
        for done, (sha256, size) in enumerate(wanted.items(), start=1):
            with self._noting(sha256):
                await self._move_one(sha256, size)
            if done % _SAY_EVERY == 0:
                print(f"  {done} of {len(wanted)}", flush=True)
        return self.report

    async def _move_one(self, sha256: str, size: int) -> None:
        path = self.store.path_for(sha256)
        if await self.is_there(sha256, size):
            self.report.already += 1
            return
        if not path.is_file():
            self.report.nowhere.append(sha256)
            return
        if await asyncio.to_thread(_sha256_of, path) != sha256:
            raise StorageRefused("the file on the disk is damaged, and was not copied")
        await self.bucket.put(path, sha256=sha256, size=size)
        if not await self.is_there(sha256, size):
            raise StorageRefused("it was sent, and is not there")
        self.report.moved += 1
        self.report.moved_bytes += size

    async def is_there(self, sha256: str, size: int) -> bool:
        """Whether the bucket has the file, by reading all of it, and the
        database knows. One it does not know, as after a restore of a
        backup from before the move, is written down."""
        part = self.bucket.tmp / f"{uuid.uuid4().hex}.part"
        part.parent.mkdir(parents=True, exist_ok=True)
        try:
            await self.bucket.fetch(part, sha256=sha256, size=size)
        except (ObjectMissing, StorageRefused):
            return False
        finally:
            part.unlink(missing_ok=True)
        if not await self._known(sha256):
            await self.bucket.adopt(sha256, size)
        return True

    def _known(self, sha256: str):
        return OxydeStoredFile.objects.filter(
            sha256=sha256, bucket=self.bucket.name, deleting_at__isnull=True,
        ).exists()

    # -- clear ---------------------------------------------------------------

    async def clear(self, *, yes: bool = False) -> int:
        """Returns how many files were deleted from the disk."""
        in_use = self.store.root / _IN_USE
        if not in_use.is_file() or in_use.read_text() != self.bucket.name:
            raise CannotMove("The server was last started without this bucket, and would not find the files there. "
                             "Restart it, then run this again.")
        on_disk = {sha: size for sha, size in (await self.wanted()).items() if self.store.path_for(sha).is_file()}
        if not on_disk:
            print("No attachment has its file on the disk. There is nothing to delete.")
            return 0
        print(f"Reading {_files(len(on_disk))} back from the bucket. Nothing is deleted yet.", flush=True)
        good = []
        for done, (sha256, size) in enumerate(on_disk.items(), start=1):
            with self._noting(sha256):
                if await self.is_there(sha256, size):
                    good.append(sha256)
                else:
                    self.report.failed.append(f"{sha256}: not in the bucket, or damaged there")
            if done % _SAY_EVERY == 0:
                print(f"  {done} of {len(on_disk)}", flush=True)
        if self.report.failed:
            raise CannotMove("Not every file is in the bucket, so nothing was deleted. Run `move-to-bucket` first.")
        print(f"All {_files(len(good))} ({_size(sum(on_disk.values()))}) are in the bucket, and whole.")
        print("Once they are gone from this disk, the bucket has the only copy: `chaotic system backup` does not "
              "include it.")
        if not yes and not _confirmed("Delete them from the disk?"):
            print("Nothing was deleted.")
            return 0
        deleted = 0
        for sha256 in good:
            deleted += await self._delete_from_disk(sha256)
        print(f"Deleted from the disk: {_files(deleted)}.")
        return deleted

    async def _delete_from_disk(self, sha256: str) -> bool:
        """Under the writer lock, so that no sweep can begin to delete the
        copy in the bucket at the same time. One that no attachment names
        any more is left for the sweep of the disk."""
        async with atomic():
            await take_writer_lock()
            if not await self._known(sha256) or not await attachment_bucket.named([sha256]):
                return False
            try:
                self.store.path_for(sha256).unlink()
            except FileNotFoundError:
                return False
            return True

    # ------------------------------------------------------------------------

    @contextlib.contextmanager
    def _noting(self, sha256: str) -> Iterator[None]:
        """One file that fails does not stop the rest, but a storage that
        does not answer does."""
        try:
            yield
        except (StorageUnavailable, OxydeError, OSError) as exc:
            self.report.failed.append(f"{sha256}: {exc}")
            answered = isinstance(exc, StorageRefused) or not isinstance(exc, StorageUnavailable)
            self.report.unanswered = 0 if answered else self.report.unanswered + 1
            if self.report.unanswered >= _GIVE_UP_AFTER:
                raise CannotMove(f"The storage does not answer: {exc}. Run this again to go on.") from exc
        else:
            self.report.unanswered = 0


def _sha256_of(path: Path) -> str:
    with open(path, "rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def _files(count: int) -> str:
    return f"{count} file" if count == 1 else f"{count} files"


def _size(count: int) -> str:
    return f"{count / (1 << 20):.1f} MiB"


def _confirmed(question: str) -> bool:
    try:
        return input(f"{question} [y/N] ").strip().lower() in ("y", "yes")
    except EOFError:
        return False


async def _attached_as(shas: list[str]) -> list[str]:
    """Where these files are missing: ticket and file name."""
    found = []
    for sha256 in shas:
        # raw: a join along plain id columns
        rows = await execute_raw(
            "SELECT p.key || '-' || i.number AS ticket, a.filename FROM attachments a "
            "JOIN issues i ON i.id = a.issue_id JOIN projects p ON p.id = i.project_id WHERE a.sha256 = ?", [sha256],
        )
        found += [f"{row['ticket']}: {row['filename']}" for row in rows]
    return sorted(found)


def _list(title: str, lines: list[str]) -> None:
    if lines:
        print(title)
        for line in lines[:_SHOWN]:
            print(f"  {line}")
        if len(lines) > _SHOWN:
            print(f"  and {len(lines) - _SHOWN} more")


async def run(command: str, *, yes: bool = False) -> int:
    """The exit status: 0 if all went well, else 1."""
    mover = None
    try:
        mover = Mover()
        if command == "clear":
            await mover.clear(yes=yes)
        else:
            await mover.move()
    except CannotMove as exc:
        print(exc)
        failed = True
    else:
        failed = bool(mover.report.failed)
    if mover is None:
        return 1
    report = mover.report
    if command == "move":
        print(f"Copied to the bucket and checked: {_files(report.moved)} ({_size(report.moved_bytes)}). "
              f"Already there: {report.already}.")
    _list(f"Failed: {_files(len(report.failed))}. Run this again to try them again.", report.failed)
    _list("Neither on the disk nor in the bucket:", await _attached_as(report.nowhere))
    return 1 if failed or report.nowhere else 0


async def main(argv: list[str]) -> int:
    from app.oxyde_db import close_oxyde, init_oxyde, verify_migrations_current

    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=["move", "clear"])
    parser.add_argument("--yes", action="store_true")
    args = parser.parse_args(argv)
    await init_oxyde()
    try:
        await verify_migrations_current()
        return await run(args.command, yes=args.yes)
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
