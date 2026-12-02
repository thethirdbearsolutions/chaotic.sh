"""Upgrading a bundle written at an older schema version (CHT-2112).

The rules (docs/bundle-format.md, "Versions"):

* ``SCHEMA_VERSION`` is one integer. Any change to a record type -- a
  field added, removed, renamed or retyped, a type or file added -- bumps
  it, and so does any change to the manifest. There are no minor
  versions: a reader either knows a version exactly or upgrades it.
* Each bump adds one ``Migration`` here, from the version before it. A
  reader upgrades an old bundle by running the chain in order -- the
  manifest first, then record by record as it reads; the files on disk
  are not rewritten, so their checksums still hold.
* A reader refuses a bundle newer than it knows (``BundleVersionError``),
  naming both versions: the fix is to upgrade Chaotic, never to guess.
* A migration must be total: it turns every valid record of version N
  into a valid record of version N+1, supplying defaults for what N
  lacked. It may drop a record (return None) only when version N+1 has no
  way to say it, and then says so in its description.

What a step can express: renaming files and record types, adding a type
(its file is simply absent from an older bundle, so it reads as empty),
changing the manifest, and changing or dropping single records. Merging
types or moving records between them is not expressible yet; the first
migration that needs it extends ``Migration`` (a record upgrade that
returns records of other types), with its own tests.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Callable

from . import schema


class BundleVersionError(ValueError):
    """The bundle's schema version is not one this reader can read."""


RecordUpgrade = Callable[[str, dict[str, Any]], "dict[str, Any] | None"]
ManifestUpgrade = Callable[[dict[str, Any]], dict[str, Any]]


def _same(type_name: str, record: dict[str, Any]) -> dict[str, Any]:
    return record


def _same_manifest(manifest: dict[str, Any]) -> dict[str, Any]:
    return manifest


@dataclass(frozen=True)
class Migration:
    """From ``from_version`` to ``from_version + 1``.

    ``rename_files`` and ``rename_types`` map a name at ``from_version``
    to its name after. ``upgrade`` turns one raw record (a dict, as parsed
    from its line) of a type into the record after, or None to drop it;
    it is called with the type's name *at* ``from_version``.
    ``upgrade_manifest`` turns the raw manifest at ``from_version`` into
    the manifest after, ``schema_version`` aside (the reader sets it).
    """

    from_version: int
    description: str
    upgrade: RecordUpgrade = _same
    upgrade_manifest: ManifestUpgrade = _same_manifest
    rename_files: dict[str, str] = field(default_factory=dict)
    rename_types: dict[str, str] = field(default_factory=dict)
    # Files new at from_version + 1 (absent before), and files at
    # from_version that the next version no longer has (their records are
    # dropped). Both keep the reader's file-list check exact at every
    # version.
    added_files: frozenset[str] = frozenset()
    removed_files: frozenset[str] = frozenset()


# from_version -> the migration to from_version + 1. Empty while version 1
# is the only one; the first schema change adds MIGRATIONS[1].
MIGRATIONS: dict[int, Migration] = {}


def check_version(version: Any, to_version: int | None = None) -> int:
    to_version = schema.SCHEMA_VERSION if to_version is None else to_version
    if not isinstance(version, int) or isinstance(version, bool) or version < 1:
        raise BundleVersionError(f"bundle schema_version {version!r} is not a version (expected an integer >= 1)")
    if version > to_version:
        raise BundleVersionError(
            f"this bundle is schema version {version}, newer than the {to_version} this "
            f"version of Chaotic reads; upgrade Chaotic to import it"
        )
    return version


def chain(from_version: Any, to_version: int | None = None,
          migrations: dict[int, Migration] | None = None) -> list[Migration]:
    """The migrations that take a bundle from ``from_version`` to
    ``to_version`` (default: today's ``SCHEMA_VERSION``), in order.
    Raises ``BundleVersionError`` for a version newer than that, below 1,
    not an integer, or with a gap in the chain."""
    to_version = schema.SCHEMA_VERSION if to_version is None else to_version
    migrations = MIGRATIONS if migrations is None else migrations
    check_version(from_version, to_version)
    steps = []
    for v in range(from_version, to_version):
        if v not in migrations:
            raise BundleVersionError(f"no migration from bundle schema version {v} to {v + 1}")
        steps.append(migrations[v])
    return steps


def _back(name: str, steps: list[Migration], attr: str) -> list[str]:
    """``name`` today, traced back: its name at each step's from_version
    (first step first), then today's."""
    names = [name]
    for step in reversed(steps):
        renames = getattr(step, attr)
        for old, new in renames.items():
            if new == names[0]:
                names.insert(0, old)
                break
        else:
            names.insert(0, names[0])
    return names


def files_at_source(current_files: list[str], steps: list[Migration]) -> set[str]:
    """The record files a bundle at the first step's from_version has:
    today's, traced back through renames, without those added since, plus
    those removed since."""
    names: set[str] = set()
    for f in current_files:
        trail = _back(f, steps, "rename_files")
        # trail[k] is the name at steps[k].from_version; added at step k
        # means absent at every version up to and including k's.
        if any(trail[k + 1] in step.added_files for k, step in enumerate(steps)):
            continue
        names.add(trail[0])
    for k, step in enumerate(steps):
        for gone in step.removed_files:
            if all(gone not in s.added_files for s in steps[:k]):
                names.add(_back(gone, steps[:k], "rename_files")[0])
    return names


def file_name_at(current_file: str, steps: list[Migration]) -> str:
    """The name today's file ``current_file`` had at the version the
    first step starts from."""
    return _back(current_file, steps, "rename_files")[0]


def upgrade_manifest(raw: dict[str, Any], steps: list[Migration]) -> dict[str, Any]:
    for step in steps:
        raw = step.upgrade_manifest(dict(raw))
        files = raw.get("files")
        if isinstance(files, dict) and step.rename_files:
            raw["files"] = {step.rename_files.get(k, k): v for k, v in files.items()}
    if steps:
        raw = {**raw, "schema_version": steps[-1].from_version + 1}
    return raw


def upgrade_record(type_name: str, record: dict[str, Any],
                   steps: list[Migration]) -> dict[str, Any] | None:
    """Run ``record`` (today's type ``type_name``) through ``steps``; each
    step sees the type's name at its own from_version."""
    names = _back(type_name, steps, "rename_types")
    for step, name in zip(steps, names):
        record = step.upgrade(name, record)
        if record is None:
            return None
    return record
