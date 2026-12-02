"""Writing and reading a bundle on disk (CHT-2112).

A bundle is a directory::

    manifest.json
    teams.jsonl  people.jsonl  labels.jsonl  ...   one file per record type
    blobs/<sha256>                                  attachment bytes

or the same tree in a tar archive, gzip-compressed or not, either at the
archive's root or under one top-level directory. ``pack`` writes the
archive deterministically (sorted members, zeroed times and owners), so
the same directory always packs to the same bytes.

``BundleWriter`` streams: records go straight to their file as they are
added, hashed on the way, and nothing is held in memory but the counts.
``Bundle`` reads lazily, one record at a time, upgrading an older schema
version as it goes (``migrations.py``).
"""
from __future__ import annotations

import gzip
import hashlib
import io
import json
import os
import shutil
import tarfile
import tempfile
import zlib
from datetime import datetime, timezone
from pathlib import Path
from typing import IO, Any, BinaryIO, Iterable, Iterator

from pydantic import BaseModel, ConfigDict, Field, ValidationError

from . import migrations as _migrations
from .schema import (
    FORMAT_NAME,
    RECORD_TYPES,
    SCHEMA_VERSION,
    Record,
    RecordType,
    Scope,
    Timestamp,
    record_type,
)

MANIFEST = "manifest.json"
BLOBS = "blobs"
_CHUNK = 64 * 1024
# What an archive may unpack to, at most, unless the caller allows more.
DEFAULT_MAX_UNPACKED_BYTES = 8 * 1024 ** 3
DEFAULT_MAX_MEMBERS = 1_000_000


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

    name: str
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
    # reactions dropped"``). An export from Chaotic leaves it empty.
    notes: list[str] = Field(default_factory=list)

    def count(self, type_name: str) -> int:
        entry = self.files.get(record_type(type_name).file)
        return entry.records if entry else 0


def encode_record(record: Record) -> bytes:
    """A record's one line: canonical JSON (sorted keys, no spaces, UTF-8)."""
    data = record.model_dump(mode="json")
    return (json.dumps(data, sort_keys=True, separators=(",", ":"), ensure_ascii=False) + "\n").encode("utf-8")


def _sha256_file(path: Path) -> tuple[str, int]:
    h = hashlib.sha256()
    n = 0
    with open(path, "rb") as f:
        while chunk := f.read(_CHUNK):
            h.update(chunk)
            n += len(chunk)
    return h.hexdigest(), n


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
    record type's file (an empty one too), and returns it. Use it as a
    context manager to close on success; on an exception the files are
    closed and no manifest is written, so the directory is not a bundle.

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
        self._files: dict[str, _OpenFile] = {}
        self._ids: dict[str, set[str]] = {}
        self._blobs = BlobsEntry()
        self._closed = False
        self._types = {t.model: t for t in RECORD_TYPES}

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
        ids.add(record.id)
        self._file(rtype).write(encode_record(record))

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
            schema_version=SCHEMA_VERSION,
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
        return manifest


def pack(directory: str | os.PathLike, out: str | os.PathLike | IO[bytes], *,
         compress: bool = True) -> None:
    """Write the bundle in ``directory`` as a tar archive (gzip-compressed
    unless ``compress=False``) to the path or binary file ``out``. Members
    are sorted, at the archive root, with zero times and owners: the same
    bundle always packs to the same bytes."""
    directory = Path(directory)
    if not (directory / MANIFEST).is_file():
        raise BundleError(f"{directory} has no {MANIFEST}; it is not a finished bundle")
    owns = not hasattr(out, "write")
    raw: IO[bytes] = open(out, "wb") if owns else out  # type: ignore[arg-type]
    try:
        stream: IO[bytes] = gzip.GzipFile(filename="", mode="wb", fileobj=raw, mtime=0) if compress else raw
        try:
            with tarfile.open(fileobj=stream, mode="w", format=tarfile.PAX_FORMAT) as tar:
                names = [MANIFEST] + sorted(
                    str(p.relative_to(directory)).replace(os.sep, "/")
                    for p in directory.rglob("*")
                    if p.is_file() and p.name != MANIFEST and not p.name.startswith(".")
                )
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


def _unpack(archive: str | os.PathLike | IO[bytes], dest: Path, *,
            max_bytes: int, max_members: int) -> Path:
    """Extract a bundle archive into ``dest`` safely: regular files and
    directories only, no absolute names, no ``..``, no links or devices,
    and caps on total size and member count. Returns the bundle's root:
    ``dest``, or the one top-level directory holding the manifest."""
    try:
        tar = tarfile.open(archive, mode="r:*") if not hasattr(archive, "read") else \
            tarfile.open(fileobj=archive, mode="r:*")  # type: ignore[arg-type]
    except (tarfile.TarError, OSError, EOFError) as e:
        raise BundleError(f"not a bundle archive: {e}") from None
    total = 0
    members = 0
    with tar:
        try:
            for member in tar:
                members += 1
                if members > max_members:
                    raise BundleError(f"the archive has more than {max_members} members")
                name = member.name
                parts = Path(name).parts
                if name.startswith(("/", "\\")) or ".." in parts or (parts and ":" in parts[0]):
                    raise BundleError(f"unsafe path in archive: {name!r}")
                if member.isdir():
                    continue
                if not member.isfile():
                    raise BundleError(f"archive member {name!r} is not a regular file")
                total += member.size
                if total > max_bytes:
                    raise BundleError(f"the archive unpacks to more than {max_bytes} bytes")
                target = dest.joinpath(*parts)
                if dest.resolve() not in target.resolve().parents:
                    raise BundleError(f"unsafe path in archive: {name!r}")
                target.parent.mkdir(parents=True, exist_ok=True)
                src = tar.extractfile(member)
                if src is None:  # pragma: no cover - isfile() members always have data
                    raise BundleError(f"cannot read archive member {name!r}")
                with src, open(target, "wb") as f:
                    shutil.copyfileobj(src, f, _CHUNK)
        except (tarfile.TarError, EOFError, OSError, zlib.error) as e:
            raise BundleError(f"damaged bundle archive: {e}") from None
    if (dest / MANIFEST).is_file():
        return dest
    entries = [p for p in dest.iterdir()]
    if len(entries) == 1 and entries[0].is_dir() and (entries[0] / MANIFEST).is_file():
        return entries[0]
    raise BundleError(f"the archive has no {MANIFEST}")


# --------------------------------------------------------------------------
# Reading


class Bundle:
    """A bundle opened for reading, from a directory or an archive.

    ``Bundle.open(path)`` checks the manifest and the schema version and,
    unless ``verify=False``, every file's size and checksum against it.
    ``records(type_name)`` yields that type's records, parsed and upgraded
    to ``SCHEMA_VERSION``. An archive is unpacked into a temporary
    directory that ``close`` (or leaving the ``with`` block) removes.
    """

    def __init__(self, root: Path, manifest: Manifest, steps: list[_migrations.Migration],
                 tempdir: tempfile.TemporaryDirectory | None = None):
        self.root = root
        self.manifest = manifest
        self.source_version = manifest.schema_version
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
            manifest = cls._read_manifest(root)
            steps = _migrations.chain(manifest.schema_version, migrations=migrations)
            bundle = cls(root, manifest, steps, tempdir)
            if verify:
                bundle.verify_files()
            return bundle
        except BaseException:
            if tempdir is not None:
                tempdir.cleanup()
            raise

    @staticmethod
    def _read_manifest(root: Path) -> Manifest:
        path = root / MANIFEST
        if not path.is_file():
            raise BundleError(f"{root} has no {MANIFEST}; it is not a bundle")
        try:
            raw = json.loads(path.read_text(encoding="utf-8"))
        except (ValueError, UnicodeDecodeError) as e:
            raise BundleError(f"{MANIFEST} is not JSON: {e}") from None
        if not isinstance(raw, dict) or raw.get("format") != FORMAT_NAME:
            raise BundleError(f"{MANIFEST} does not describe a {FORMAT_NAME}")
        # The version first, so a newer bundle is refused for being newer,
        # not for a manifest field this reader has never heard of.
        _migrations.chain(raw.get("schema_version"))
        try:
            return Manifest.model_validate(raw)
        except ValidationError as e:
            raise BundleError(f"{MANIFEST} is invalid: {e}") from None

    def __enter__(self) -> "Bundle":
        return self

    def __exit__(self, *exc) -> None:
        self.close()

    def close(self) -> None:
        if self._tempdir is not None:
            self._tempdir.cleanup()
            self._tempdir = None

    def verify_files(self) -> None:
        """Every file the manifest lists exists with its size and sha256,
        and every blob's name is its own sha256."""
        for name, entry in self.manifest.files.items():
            if "/" in name or "\\" in name or name.startswith("."):
                raise BundleError(f"manifest lists an unsafe file name {name!r}")
            path = self.root / name
            if not path.is_file():
                raise BundleError(f"manifest lists {name}, which is missing")
            digest, size = _sha256_file(path)
            if size != entry.bytes or digest != entry.sha256:
                raise BundleError(f"{name} does not match its checksum in {MANIFEST}")
        count = 0
        size_total = 0
        blobs = self.root / BLOBS
        if blobs.is_dir():
            for path in blobs.iterdir():
                if path.name.startswith("."):
                    continue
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

    def _path_of(self, rtype: RecordType) -> Path | None:
        name = _migrations.file_name_at(rtype.file, self._steps)
        if name not in self.manifest.files:
            return None
        return self.root / name

    def raw_records(self, type_name: str) -> Iterator[tuple[int, dict[str, Any]]]:
        """(line number, record as a dict, upgraded) for each record of the
        type. Raises ``BundleError`` for a line that is not a JSON object."""
        rtype = record_type(type_name)
        path = self._path_of(rtype)
        if path is None:
            return
        with open(path, "rb") as f:
            for lineno, line in enumerate(f, start=1):
                if not line.strip():
                    continue
                try:
                    data = json.loads(line)
                except ValueError as e:
                    raise BundleError(f"{path.name} line {lineno}: not JSON ({e})") from None
                if not isinstance(data, dict):
                    raise BundleError(f"{path.name} line {lineno}: not a JSON object")
                upgraded = _migrations.upgrade_record(rtype.name, data, self._steps)
                if upgraded is not None:
                    yield lineno, upgraded

    def records(self, type_name: str) -> Iterator[Record]:
        rtype = record_type(type_name)
        for lineno, data in self.raw_records(type_name):
            try:
                yield rtype.model.model_validate(data)
            except ValidationError as e:
                raise BundleError(f"{rtype.file} line {lineno}: {e}") from None

    def count(self, type_name: str) -> int:
        return self.manifest.count(type_name)

    def blob_path(self, sha256: str) -> Path:
        if not all(c in "0123456789abcdef" for c in sha256) or len(sha256) != 64:
            raise BundleError(f"{sha256!r} is not a blob name")
        path = self.root / BLOBS / sha256
        if not path.is_file():
            raise BundleError(f"blob {sha256} is missing")
        return path

    def open_blob(self, sha256: str) -> BinaryIO:
        return open(self.blob_path(sha256), "rb")


def read_bytes(data: bytes, **kwargs) -> Bundle:
    """Open a bundle archive held in memory (tests, small uploads)."""
    return Bundle.open(io.BytesIO(data), **kwargs)


__all__ = [
    "BLOBS", "MANIFEST", "BlobsEntry", "Bundle", "BundleError", "BundleWriter",
    "FileEntry", "Generator", "Manifest", "Source", "encode_record", "pack", "read_bytes",
]
