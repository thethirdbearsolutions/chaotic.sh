"""Writing and reading a bundle on disk (CHT-2112).

A bundle is a directory::

    manifest.json
    teams.jsonl  people.jsonl  labels.jsonl  ...   one file per record type
    blobs/<sha256>                                  attachment bytes

or the same tree in a tar archive, gzip-compressed or not, either at the
archive's root or under one top-level directory. ``pack`` writes the
archive deterministically (sorted members, zeroed times and owners): the
same bundle always packs to the same tar bytes, and to the same gzip
bytes with the same zlib.

``BundleWriter`` streams: records go straight to their file as they are
added, hashed on the way, and nothing is held in memory but the counts.
``Bundle`` reads lazily, one record at a time, upgrading an older schema
version as it goes (``migrations.py``).

A bundle is untrusted input: it may come from another instance, a
converter, or anyone with an upload. Reading one never follows a link,
never writes outside a fresh temporary directory, and is bounded in
memory and disk (``_unpack``, ``raw_records``).
"""
from __future__ import annotations

import gzip
import hashlib
import io
import json
import os
import re
import shutil
import stat
import tarfile
import tempfile
import zlib
from datetime import datetime, timezone
from pathlib import Path
from typing import IO, Any, BinaryIO, Callable, Iterable, Iterator

from pydantic import BaseModel, ConfigDict, Field, ValidationError

from . import migrations as _migrations
from . import schema as _schema
from .schema import FORMAT_NAME, RECORD_TYPES, Record, RecordType, Scope, Timestamp, record_type

MANIFEST = "manifest.json"
BLOBS = "blobs"
_CHUNK = 64 * 1024
# What an archive may unpack to, at most, unless the caller allows more.
DEFAULT_MAX_UNPACKED_BYTES = 8 * 1024 ** 3
# Members of an archive: tarfile keeps every header it has read, so this
# bounds that memory too (a bundle has ~25 files plus one per blob).
DEFAULT_MAX_MEMBERS = 100_000
# The most one read from inside an archive may ask for. Data is read in
# _CHUNK pieces; only a header (a PAX or GNU long-name record) is ever
# read whole, and tarfile does that before any of our checks can see the
# member, so this is what stops a small archive from declaring a header
# of gigabytes.
MAX_HEADER_BYTES = 1024 * 1024
# The longest line a record file may have: far above any real record,
# far below what would hurt to hold.
MAX_LINE_BYTES = 64 * 1024 * 1024
MAX_MANIFEST_BYTES = 16 * 1024 * 1024
_BLOB_NAME = re.compile(r"^[0-9a-f]{64}$")
_GZIP_MAGIC = b"\x1f\x8b"


class BundleError(ValueError):
    """A bundle that cannot be read: not a bundle, damaged, or unsafe."""


# --------------------------------------------------------------------------
# The manifest


class FileEntry(BaseModel):
    model_config = ConfigDict(extra="forbid")

    records: int = Field(ge=0)
    bytes: int = Field(ge=0)
    sha256: str = Field(pattern=r"^[0-9a-f]{64}$")


class BlobsEntry(BaseModel):
    model_config = ConfigDict(extra="forbid")

    count: int = Field(default=0, ge=0)
    bytes: int = Field(default=0, ge=0)


class Generator(BaseModel):
    """What wrote the bundle: ``chaotic`` and its version for an export,
    or a converter's own name (``chaotic-convert-github``)."""

    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1)
    version: str | None = None


class Source(BaseModel):
    """Where the data came from. ``instance`` is the source's base URL
    when known (the redirects of CHT-2115 point back at it); ``team_key``
    and ``project_keys`` are the keys there."""

    model_config = ConfigDict(extra="forbid")

    instance: str | None = None
    team_key: str | None = None
    project_keys: list[str] = Field(default_factory=list)


class Manifest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    format: str = FORMAT_NAME
    schema_version: int
    scope: Scope
    created_at: Timestamp
    generator: Generator
    source: Source = Field(default_factory=Source)
    files: dict[str, FileEntry]
    blobs: BlobsEntry = Field(default_factory=BlobsEntry)
    # What a converter could not carry over, in words (``"12 GitHub
    # reactions dropped"``), and what an export left out and why.
    notes: list[str] = Field(default_factory=list)

    def count(self, type_name: str) -> int:
        entry = self.files.get(record_type(type_name).file)
        return entry.records if entry else 0


def _dumps(data: Any, *, ascii_only: bool = False) -> str:
    return json.dumps(data, sort_keys=True, separators=(",", ":"), ensure_ascii=ascii_only, allow_nan=False)


def encode_record(record: Record) -> bytes:
    """A record's one line: canonical JSON (sorted keys, no spaces,
    UTF-8). A string holding a lone surrogate, which UTF-8 cannot carry,
    makes that one line ASCII-escaped instead: still the same record to
    any JSON reader."""
    data = record.model_dump(mode="json")
    try:
        text = _dumps(data)
    except ValueError as e:  # NaN or Infinity somewhere in a free-form object
        raise BundleError(f"{type(record).__name__} {record.id!r}: {e}") from None
    try:
        return (text + "\n").encode("utf-8")
    except UnicodeEncodeError:
        return (_dumps(data, ascii_only=True) + "\n").encode("ascii")


def _sha256_file(path: Path) -> tuple[str, int]:
    h = hashlib.sha256()
    n = 0
    with open(path, "rb") as f:
        while chunk := f.read(_CHUNK):
            h.update(chunk)
            n += len(chunk)
    return h.hexdigest(), n


def _is_regular(path: Path) -> bool:
    """A regular file, not a link to one (nor a FIFO or a device)."""
    try:
        return stat.S_ISREG(path.lstat().st_mode)
    except OSError:
        return False


# --------------------------------------------------------------------------
# Writing


class _OpenFile:
    def __init__(self, path: Path):
        self.handle: BinaryIO = open(path, "wb")
        self.hash = hashlib.sha256()
        self.records = 0
        self.bytes = 0

    def write(self, line: bytes) -> None:
        self.handle.write(line)
        self.hash.update(line)
        self.records += 1
        self.bytes += len(line)


class BundleWriter:
    """Writes a bundle into ``directory``, which must be empty or absent.

    ``add`` appends a record to its type's file; ``add_blob`` stores
    attachment bytes; ``close`` writes the manifest, which lists every
    record type's file (an empty one too), and returns it (also kept as
    ``.manifest``). Use it as a context manager to close on success; on an
    exception the files are closed and no manifest is written, so the
    directory is not a bundle.

    Duplicate bundle IDs within a type are refused here, as they are
    written, so a bug in an exporter fails at the record that caused it.
    """

    def __init__(self, directory: str | os.PathLike, *, scope: Scope,
                 generator: Generator | dict, source: Source | dict | None = None,
                 created_at: datetime | None = None):
        self.directory = Path(directory)
        if self.directory.exists() and any(self.directory.iterdir()):
            raise BundleError(f"{self.directory} is not empty")
        (self.directory / BLOBS).mkdir(parents=True, exist_ok=True)
        self.scope = scope
        self.generator = generator if isinstance(generator, Generator) else Generator(**generator)
        self.source = source if isinstance(source, Source) else Source(**(source or {}))
        self.created_at = created_at or datetime.now(timezone.utc)
        self.notes: list[str] = []
        self.manifest: Manifest | None = None
        self._files: dict[str, _OpenFile] = {}
        self._ids: dict[str, set[str]] = {}
        self._blobs = BlobsEntry()
        self._closed = False
        self._types = {t.model: t for t in RECORD_TYPES}
        self.manifest: Manifest | None = None  # set by close()

    def __enter__(self) -> "BundleWriter":
        return self

    def __exit__(self, exc_type, exc, tb) -> None:
        if exc_type is None:
            self.close()
        else:
            self._close_files()

    def add(self, record: Record) -> None:
        if self._closed:
            raise BundleError("the bundle is closed")
        rtype = self._types.get(type(record))
        if rtype is None:
            raise TypeError(f"{type(record).__name__} is not a bundle record type")
        ids = self._ids.setdefault(rtype.name, set())
        if record.id in ids:
            raise BundleError(f"duplicate {rtype.name} id {record.id!r}")
        line = encode_record(record)
        ids.add(record.id)
        self._file(rtype).write(line)

    def add_all(self, records: Iterable[Record]) -> None:
        for r in records:
            self.add(r)

    def has_blob(self, sha256: str) -> bool:
        return (self.directory / BLOBS / sha256).exists()

    def add_blob(self, chunks: bytes | Iterable[bytes], sha256: str | None = None) -> str:
        """Store one file's bytes; returns its sha256. Given ``sha256``,
        the bytes must match it (``BundleError`` otherwise). Identical
        bytes are stored once."""
        if isinstance(chunks, (bytes, bytearray)):
            chunks = [bytes(chunks)]
        blobs = self.directory / BLOBS
        h = hashlib.sha256()
        size = 0
        fd, tmp = tempfile.mkstemp(dir=blobs, prefix=".part-")
        try:
            with os.fdopen(fd, "wb") as f:
                for chunk in chunks:
                    h.update(chunk)
                    size += len(chunk)
                    f.write(chunk)
            digest = h.hexdigest()
            if sha256 is not None and sha256 != digest:
                raise BundleError(f"blob bytes hash to {digest}, not the expected {sha256}")
            final = blobs / digest
            if final.exists():
                os.unlink(tmp)
            else:
                os.replace(tmp, final)
                self._blobs.count += 1
                self._blobs.bytes += size
            return digest
        except BaseException:
            if os.path.exists(tmp):
                os.unlink(tmp)
            raise

    def add_blob_file(self, path: str | os.PathLike, sha256: str | None = None) -> str:
        def chunks():
            with open(path, "rb") as f:
                while chunk := f.read(_CHUNK):
                    yield chunk
        return self.add_blob(chunks(), sha256=sha256)

    def note(self, text: str) -> None:
        self.notes.append(text)

    def _file(self, rtype: RecordType) -> _OpenFile:
        f = self._files.get(rtype.file)
        if f is None:
            f = self._files[rtype.file] = _OpenFile(self.directory / rtype.file)
        return f

    def _close_files(self) -> None:
        for f in self._files.values():
            f.handle.close()

    def close(self) -> Manifest:
        if self._closed:
            raise BundleError("the bundle is already closed")
        for rtype in RECORD_TYPES:
            self._file(rtype)  # every type has a file, an empty one too
        self._close_files()
        manifest = Manifest(
            schema_version=_schema.SCHEMA_VERSION,
            scope=self.scope,
            created_at=self.created_at,
            generator=self.generator,
            source=self.source,
            files={
                name: FileEntry(records=f.records, bytes=f.bytes, sha256=f.hash.hexdigest())
                for name, f in sorted(self._files.items())
            },
            blobs=self._blobs,
            notes=self.notes,
        )
        (self.directory / MANIFEST).write_text(
            json.dumps(manifest.model_dump(mode="json"), indent=2, sort_keys=True) + "\n",
            encoding="utf-8",
        )
        self._closed = True
        self.manifest = manifest
        return manifest


def pack(directory: str | os.PathLike, out: str | os.PathLike | IO[bytes], *,
         compress: bool = True) -> None:
    """Write the bundle in ``directory`` as a tar archive (gzip-compressed
    unless ``compress=False``) to the path or binary file ``out``.

    Only the bundle goes in: the manifest, the files it lists, and the
    blobs, each a regular file (never a link, a hidden file or anything
    else lying in the directory). Members are sorted, at the archive
    root, with zero times and owners."""
    directory = Path(directory)
    manifest_path = directory / MANIFEST
    if not _is_regular(manifest_path):
        raise BundleError(f"{directory} has no {MANIFEST}; it is not a finished bundle")
    listed = json.loads(manifest_path.read_text(encoding="utf-8")).get("files", {})
    known = {t.file for t in RECORD_TYPES}
    strangers = sorted(set(listed) - known)
    if strangers:
        raise BundleError(f"{MANIFEST} lists files that are not part of a bundle: {', '.join(strangers)}")
    names = [MANIFEST] + sorted(listed)
    blobs = directory / BLOBS
    if blobs.is_dir() and not blobs.is_symlink():
        names += sorted(f"{BLOBS}/{p.name}" for p in blobs.iterdir()
                        if _BLOB_NAME.match(p.name) and _is_regular(p))
    for name in names:
        if not _is_regular(directory / name):
            raise BundleError(f"{name} is missing or not a regular file")
    owns = not hasattr(out, "write")
    raw: IO[bytes] = open(out, "wb") if owns else out  # type: ignore[arg-type]
    try:
        stream: IO[bytes] = gzip.GzipFile(filename="", mode="wb", fileobj=raw, mtime=0) if compress else raw
        try:
            with tarfile.open(fileobj=stream, mode="w", format=tarfile.PAX_FORMAT) as tar:
                for name in names:
                    path = directory / name
                    info = tarfile.TarInfo(name)
                    info.size = path.stat().st_size
                    info.mode = 0o644
                    info.mtime = 0
                    info.uid = info.gid = 0
                    info.uname = info.gname = ""
                    with open(path, "rb") as f:
                        tar.addfile(info, f)
        finally:
            if compress:
                stream.close()
    finally:
        if owns:
            raw.close()


class _BoundedReader:
    """A read-only view of a (decompressed) stream for tarfile, with two
    budgets: no position past ``limit``, and at most ``MAX_HEADER_BYTES``
    read while tarfile is reading one member's headers.

    tarfile reads a member's headers (a PAX or GNU long-name record
    included) whole, in ``next()``, before the member reaches any check
    of ours, so a small archive could otherwise make it assemble a header
    of gigabytes. ``_unpack`` switches the reader to data mode while it
    copies a member out, and back to header mode before asking tarfile
    for the next one. Handed to tarfile as is, never buffered: a
    buffer would read ahead across the mode switch."""

    def __init__(self, inner: IO[bytes], limit: int):
        self._inner = inner
        self._limit = limit
        self._header_bytes = 0
        self.in_header = True

    def headers(self) -> None:
        self.in_header = True
        self._header_bytes = 0

    def data(self) -> None:
        self.in_header = False

    def _check(self) -> None:
        if self._inner.tell() > self._limit:
            raise BundleError(f"the archive unpacks to more than {self._limit} bytes")

    def read(self, size: int = -1) -> bytes:
        if size is None or size < 0:
            raise BundleError("unbounded read from a bundle archive")
        if self.in_header:
            self._header_bytes += size
            if self._header_bytes > MAX_HEADER_BYTES:
                raise BundleError("the archive has a member header too large to be a bundle's")
        data = self._inner.read(size)
        self._check()
        return data

    def tell(self) -> int:
        return self._inner.tell()

    def seek(self, offset: int, whence: int = 0) -> int:
        pos = self._inner.seek(offset, whence)
        self._check()
        return pos


_DRIVE = re.compile(r"^[A-Za-z]:")


def _unpack(archive: str | os.PathLike | IO[bytes], dest: Path, *,
            max_bytes: int, max_members: int) -> Path:
    """Extract a bundle archive into ``dest`` safely: gzip or plain tar
    only; regular files and directories only (no links, hard links,
    devices or FIFOs); no absolute names, drive letters, backslashes or
    ``..``; no name twice; caps on header size, total size and member
    count. Returns the bundle's root: ``dest``, or the one top-level
    directory holding the manifest."""
    owns = not hasattr(archive, "read")
    try:
        raw: IO[bytes] = open(archive, "rb") if owns else archive  # type: ignore[arg-type]
    except OSError as e:
        raise BundleError(f"cannot open {archive}: {e}") from None
    total = 0
    members = 0
    seen: set[str] = set()
    try:
        magic = raw.read(2)
        raw.seek(0)
        stream: IO[bytes] = gzip.GzipFile(fileobj=raw, mode="rb") if magic == _GZIP_MAGIC else raw
        # Header slack on top of the data cap: 2 KiB a member is far more
        # than a bundle's headers take.
        bounded = _BoundedReader(stream, max_bytes + 2048 * max_members)
        try:
            tar = tarfile.open(fileobj=bounded, mode="r:")  # type: ignore[arg-type]
        except (tarfile.TarError, OSError, EOFError, zlib.error) as e:
            raise BundleError(f"not a bundle archive (a tar or tar.gz): {e}") from None
        with tar:
            for member in tar:
                bounded.data()
                members += 1
                if members > max_members:
                    raise BundleError(f"the archive has more than {max_members} members")
                name = member.name
                parts = Path(name).parts
                if (name.startswith("/") or "\\" in name or ".." in parts or (parts and _DRIVE.match(parts[0]))
                        or (not parts and not member.isdir())):
                    raise BundleError(f"unsafe path in archive: {name!r}")
                if member.isdir():
                    bounded.headers()
                    continue
                if not member.isfile() or member.type not in (tarfile.REGTYPE, tarfile.AREGTYPE):
                    raise BundleError(f"archive member {name!r} is not a regular file")
                key = "/".join(parts)
                if key in seen:
                    raise BundleError(f"archive member {name!r} appears twice")
                seen.add(key)
                total += member.size
                if total > max_bytes:
                    raise BundleError(f"the archive unpacks to more than {max_bytes} bytes")
                target = dest.joinpath(*parts)
                if dest.resolve() not in target.resolve().parents:
                    raise BundleError(f"unsafe path in archive: {name!r}")
                target.parent.mkdir(parents=True, exist_ok=True)
                src = tar.extractfile(member)
                if src is None:  # pragma: no cover - regular members always have data
                    raise BundleError(f"cannot read archive member {name!r}")
                with src, open(target, "xb") as f:
                    shutil.copyfileobj(src, f, _CHUNK)
                bounded.headers()
    except BundleError:
        raise
    except (tarfile.TarError, EOFError, OSError, zlib.error, gzip.BadGzipFile) as e:
        raise BundleError(f"damaged bundle archive: {e}") from None
    finally:
        if owns:
            raw.close()
    if (dest / MANIFEST).is_file():
        return dest
    entries = list(dest.iterdir())
    if len(entries) == 1 and entries[0].is_dir() and (entries[0] / MANIFEST).is_file():
        return entries[0]
    raise BundleError(f"the archive has no {MANIFEST}")


# --------------------------------------------------------------------------
# Reading


def _no_constants(name: str) -> Any:
    raise ValueError(f"{name} is not allowed in a bundle")


def parse_line(line: bytes) -> Any:
    """One line's JSON. Refuses NaN and Infinity; a nesting deep enough
    to exhaust the parser is an error, not a crash."""
    try:
        return json.loads(line, parse_constant=_no_constants)
    except RecursionError:
        raise ValueError("nested too deeply") from None


class Bundle:
    """A bundle opened for reading, from a directory or an archive.

    ``Bundle.open(path)`` checks the manifest and the schema version and,
    unless ``verify=False``, the files against it: every listed file is
    there with its size and checksum, no file is there that it does not
    list, and every blob is a regular file named by its own checksum.
    ``records(type_name)`` yields that type's records, parsed and upgraded
    to ``SCHEMA_VERSION``. An archive is unpacked into a temporary
    directory that ``close`` (or leaving the ``with`` block) removes.
    """

    def __init__(self, root: Path, manifest: Manifest, steps: list[_migrations.Migration],
                 tempdir: tempfile.TemporaryDirectory | None = None, source_version: int | None = None):
        self.root = root
        self.manifest = manifest
        self.source_version = source_version if source_version is not None else manifest.schema_version
        self._steps = steps
        self._tempdir = tempdir

    @classmethod
    def open(cls, path: str | os.PathLike | IO[bytes], *, verify: bool = True,
             max_unpacked_bytes: int = DEFAULT_MAX_UNPACKED_BYTES,
             max_members: int = DEFAULT_MAX_MEMBERS,
             migrations: dict[int, _migrations.Migration] | None = None) -> "Bundle":
        tempdir = None
        if not hasattr(path, "read") and Path(path).is_dir():
            root = Path(path)
        else:
            if not hasattr(path, "read") and not Path(path).exists():
                raise BundleError(f"{path} does not exist")
            tempdir = tempfile.TemporaryDirectory(prefix="chaotic-bundle-")
            try:
                root = _unpack(path, Path(tempdir.name), max_bytes=max_unpacked_bytes,
                               max_members=max_members)
            except BaseException:
                tempdir.cleanup()
                raise
        try:
            raw = cls._read_raw_manifest(root)
            # The version first, so a newer bundle is refused for being
            # newer, not for a manifest field this reader has never seen.
            steps = _migrations.chain(raw.get("schema_version"), migrations=migrations)
            source_version = raw["schema_version"]
            listed = set(raw.get("files") or {}) if isinstance(raw.get("files"), dict) else set()
            try:
                manifest = Manifest.model_validate(_migrations.upgrade_manifest(raw, steps))
            except ValidationError as e:
                raise BundleError(f"{MANIFEST} is invalid: {e}") from None
            bundle = cls(root, manifest, steps, tempdir, source_version)
            bundle._listed_at_source = listed
            if verify:
                bundle.verify_files()
            return bundle
        except BaseException:
            if tempdir is not None:
                tempdir.cleanup()
            raise

    @staticmethod
    def _read_raw_manifest(root: Path) -> dict[str, Any]:
        path = root / MANIFEST
        if not _is_regular(path):
            raise BundleError(f"{root} has no {MANIFEST}; it is not a bundle")
        if path.stat().st_size > MAX_MANIFEST_BYTES:
            raise BundleError(f"{MANIFEST} is too large")
        try:
            raw = parse_line(path.read_bytes())
        except (ValueError, UnicodeDecodeError) as e:
            raise BundleError(f"{MANIFEST} is not JSON: {e}") from None
        if not isinstance(raw, dict) or raw.get("format") != FORMAT_NAME:
            raise BundleError(f"{MANIFEST} does not describe a {FORMAT_NAME}")
        return raw

    def __enter__(self) -> "Bundle":
        return self

    def __exit__(self, *exc) -> None:
        self.close()

    def close(self) -> None:
        if self._tempdir is not None:
            self._tempdir.cleanup()
            self._tempdir = None

    def verify_files(self) -> None:
        listed = getattr(self, "_listed_at_source", set(self.manifest.files))
        expected = _migrations.files_at_source([t.file for t in RECORD_TYPES], self._steps)
        unknown = sorted(set(listed) - expected)
        if unknown:
            raise BundleError(f"{MANIFEST} lists files that are not part of a bundle: {', '.join(unknown)}")
        missing = sorted(expected - set(listed))
        if missing:
            raise BundleError(f"{MANIFEST} does not list {', '.join(missing)}")
        for entry_path in self.root.iterdir():
            name = entry_path.name
            # Hidden files (a Finder .DS_Store) are never read or packed.
            if name in (MANIFEST, BLOBS) or name in listed or name.startswith("."):
                continue
            raise BundleError(f"{name} is in the bundle but not in {MANIFEST}")
        for name in sorted(listed):
            entry = self.manifest.files.get(name) or self._source_entry(name)
            path = self.root / name
            if not _is_regular(path):
                raise BundleError(f"manifest lists {name}, which is missing or not a regular file")
            digest, size = _sha256_file(path)
            if size != entry.bytes or digest != entry.sha256:
                raise BundleError(f"{name} does not match its checksum in {MANIFEST}")
        count = 0
        size_total = 0
        blobs = self.root / BLOBS
        if blobs.is_symlink() or (blobs.exists() and not blobs.is_dir()):
            raise BundleError(f"{BLOBS} is not a directory")
        if blobs.is_dir():
            for path in blobs.iterdir():
                if path.name.startswith(".") and not path.is_dir():
                    continue
                if not _BLOB_NAME.match(path.name) or not _is_regular(path):
                    raise BundleError(f"{BLOBS}/{path.name} is not a blob (a regular file named by its sha256)")
                digest, size = _sha256_file(path)
                if digest != path.name:
                    raise BundleError(f"blob {path.name} does not match its own checksum")
                count += 1
                size_total += size
        if count != self.manifest.blobs.count or size_total != self.manifest.blobs.bytes:
            raise BundleError(
                f"{MANIFEST} counts {self.manifest.blobs.count} blob(s) of "
                f"{self.manifest.blobs.bytes} bytes; the bundle has {count} of {size_total}"
            )

    def _source_entry(self, name: str) -> FileEntry:
        # A migration may rename files: the upgraded manifest keys them by
        # today's name, the disk by the source's.
        for today, source in ((t.file, _migrations.file_name_at(t.file, self._steps)) for t in RECORD_TYPES):
            if source == name and today in self.manifest.files:
                return self.manifest.files[today]
        raise BundleError(f"{MANIFEST} has no entry for {name}")

    def _path_of(self, rtype: RecordType) -> Path | None:
        name = _migrations.file_name_at(rtype.file, self._steps)
        listed = getattr(self, "_listed_at_source", set(self.manifest.files))
        if name not in listed:
            return None
        return self.root / name

    def raw_records(self, type_name: str, *,
                    on_error: Callable[[str, int, str], None] | None = None
                    ) -> Iterator[tuple[int, dict[str, Any]]]:
        """(line number, record as a dict, upgraded) for each record of the
        type. A line that is not one JSON object raises ``BundleError``, or
        with ``on_error`` is reported as ``on_error(file, line, message)``
        and skipped, so one bad line does not hide the rest."""
        rtype = record_type(type_name)
        path = self._path_of(rtype)
        if path is None:
            return

        def bad(lineno: int, message: str) -> None:
            if on_error is None:
                raise BundleError(f"{path.name} line {lineno}: {message}")
            on_error(path.name, lineno, message)

        with open(path, "rb") as f:
            lineno = 0
            while True:
                line = f.readline(MAX_LINE_BYTES + 1)
                if not line:
                    break
                lineno += 1
                if len(line) > MAX_LINE_BYTES:
                    bad(lineno, f"line longer than {MAX_LINE_BYTES} bytes")
                    while line and not line.endswith(b"\n"):  # skip the rest of it
                        line = f.readline(MAX_LINE_BYTES)
                    continue
                if not line.strip():
                    continue
                try:
                    data = parse_line(line)
                except (ValueError, UnicodeDecodeError) as e:
                    bad(lineno, f"not JSON ({e})")
                    continue
                if not isinstance(data, dict):
                    bad(lineno, "not a JSON object")
                    continue
                try:
                    upgraded = _migrations.upgrade_record(rtype.name, data, self._steps)
                except RecursionError:
                    bad(lineno, "nested too deeply")
                    continue
                if upgraded is not None:
                    yield lineno, upgraded

    def records(self, type_name: str) -> Iterator[Record]:
        rtype = record_type(type_name)
        for lineno, data in self.raw_records(type_name):
            yield parse_record(rtype, data, lineno)

    def count(self, type_name: str) -> int:
        return self.manifest.count(type_name)

    def blob_path(self, sha256: str) -> Path:
        if not _BLOB_NAME.match(sha256 or ""):
            raise BundleError(f"{sha256!r} is not a blob name")
        path = self.root / BLOBS / sha256
        if not _is_regular(path):
            raise BundleError(f"blob {sha256} is missing")
        return path

    def open_blob(self, sha256: str) -> BinaryIO:
        return open(self.blob_path(sha256), "rb")


def parse_record(rtype: RecordType, data: dict[str, Any], lineno: int) -> Record:
    try:
        return rtype.model.model_validate(data)
    except ValidationError as e:
        raise BundleError(f"{rtype.file} line {lineno}: {e}") from None
    except RecursionError:
        raise BundleError(f"{rtype.file} line {lineno}: nested too deeply") from None


def read_bytes(data: bytes, **kwargs) -> Bundle:
    """Open a bundle archive held in memory (tests, small uploads)."""
    return Bundle.open(io.BytesIO(data), **kwargs)


__all__ = [
    "BLOBS", "MANIFEST", "BlobsEntry", "Bundle", "BundleError", "BundleWriter",
    "FileEntry", "Generator", "Manifest", "Source", "encode_record", "pack", "parse_line",
    "parse_record", "read_bytes",
]
