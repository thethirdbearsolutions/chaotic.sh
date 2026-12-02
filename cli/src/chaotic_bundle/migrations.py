"""Upgrading a bundle written at an older schema version (CHT-2112).

The rules (docs/bundle-format.md, "Versions"):

* ``SCHEMA_VERSION`` is one integer. Any change to a record type -- a
  field added, removed, renamed or retyped, a type or file added -- bumps
  it. There are no minor versions: a reader either knows a version
  exactly or upgrades it.
* Each bump adds one ``Migration`` here, from the version before it. A
  reader upgrades an old bundle by running the chain in order, record by
  record, as it reads; the files on disk are not rewritten.
* A reader refuses a bundle newer than it knows (``BundleVersionError``),
  naming both versions: the fix is to upgrade Chaotic, never to guess.
* A migration must be total: it turns every valid record of version N
  into a valid record of version N+1, supplying defaults for what N
  lacked. It may drop a record (return None) only when version N+1 has no
  way to say it, and then says so in its description.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Callable

from .schema import SCHEMA_VERSION


class BundleVersionError(ValueError):
    """The bundle's schema version is not one this reader can read."""


RecordUpgrade = Callable[[str, dict[str, Any]], "dict[str, Any] | None"]


@dataclass(frozen=True)
class Migration:
    """From ``from_version`` to ``from_version + 1``.

    ``rename_files`` maps a file name at ``from_version`` to its name
    after; ``upgrade`` turns one raw record (a dict, as parsed from its
    line) of the named type at ``from_version`` into the record after,
    or None to drop it. ``type_name`` is the type's name *after* the
    migration.
    """

    from_version: int
    description: str
    upgrade: RecordUpgrade = lambda type_name, record: record
    rename_files: dict[str, str] = field(default_factory=dict)


# from_version -> the migration to from_version + 1. Empty while version 1
# is the only one; the first schema change adds MIGRATIONS[1].
MIGRATIONS: dict[int, Migration] = {}


def chain(from_version: int, to_version: int = SCHEMA_VERSION,
          migrations: dict[int, Migration] | None = None) -> list[Migration]:
    """The migrations that take a bundle from ``from_version`` to
    ``to_version``, in order. Raises ``BundleVersionError`` for a version
    newer than ``to_version``, below 1, or with a gap in the chain."""
    migrations = MIGRATIONS if migrations is None else migrations
    if not isinstance(from_version, int) or isinstance(from_version, bool) or from_version < 1:
        raise BundleVersionError(f"bundle schema_version {from_version!r} is not a version (expected an integer >= 1)")
    if from_version > to_version:
        raise BundleVersionError(
            f"this bundle is schema version {from_version}, newer than the {to_version} this "
            f"version of Chaotic reads; upgrade Chaotic to import it"
        )
    steps = []
    for v in range(from_version, to_version):
        if v not in migrations:
            raise BundleVersionError(f"no migration from bundle schema version {v} to {v + 1}")
        steps.append(migrations[v])
    return steps


def file_name_at(current_file: str, steps: list[Migration]) -> str:
    """The name the file called ``current_file`` today had at the version
    the first step starts from."""
    name = current_file
    for step in reversed(steps):
        for old, new in step.rename_files.items():
            if new == name:
                name = old
                break
    return name


def upgrade_record(type_name: str, record: dict[str, Any],
                   steps: list[Migration]) -> dict[str, Any] | None:
    for step in steps:
        record = step.upgrade(type_name, record)
        if record is None:
            return None
    return record
