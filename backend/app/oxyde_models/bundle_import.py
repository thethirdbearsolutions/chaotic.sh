"""Oxyde ORM model for bundle imports (CHT-2114)."""
import uuid
from datetime import datetime, timezone

from oxyde import Field, Index, Model

from app.utils.datetimes import DateTimeUTC


class OxydeImport(Model):
    """One bundle import (docs/bundle-format.md): who brought what in, from
    where, and when. Issues and documents it created carry its id in
    ``import_id``.

    Internal bookkeeping only, by decision on CHT-2114: no response schema,
    API route, MCP tool or UI shows it or ``import_id``
    (tests/test_bundle_import.py pins that). It is there to audit an
    import and to undo or redirect one later.

    The id columns are plain text, not foreign keys, as in the team audit
    log: the record outlives the team or user it names.
    """

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    team_id: str = Field()
    imported_by_id: str | None = Field(default=None)
    created_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))
    # The sha256 of the bundle's manifest.json, which covers every file's
    # checksum: the same bundle imported into the same team twice is
    # refused (a retried upload must not import twice).
    bundle_sha256: str = Field()
    scope: str = Field()
    schema_version: int = Field()
    generator: str | None = Field(default=None)
    source_instance: str | None = Field(default=None)
    source_team_key: str | None = Field(default=None)
    # JSON: the source project keys, the final keys they got here, the
    # record counts, and the manifest's notes.
    summary: str = Field(default="{}")

    class Meta:
        is_table = True
        table_name = "imports"
        indexes = [
            Index(("team_id", "created_at"), name="ix_imports_team_created"),
            Index(("team_id", "bundle_sha256"), name="ix_imports_team_bundle"),
        ]
