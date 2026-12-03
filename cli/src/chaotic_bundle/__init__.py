"""chaotic_bundle -- the Chaotic bundle format (CHT-2112).

A bundle is a versioned, self-contained export of a team or a project:
one JSONL file per record type, attachment bytes under ``blobs/``, and a
``manifest.json`` with counts and checksums. The export (CHT-2113) writes
one, the import (CHT-2114) reads one, and converters from other trackers
(CHT-1255) write one too, so there is one importer.

The spec is docs/bundle-format.md; the decision record is
docs/adr/0009-bundle-format.md.

Like ``chaotic_mcp_tools``, this package ships inside the ``chaotic-cli``
distribution so that the backend and the CLI share it, and imports
nothing from ``cli`` or ``app``. Its only dependency is pydantic.
"""
from __future__ import annotations

from .container import (
    BLOBS,
    MANIFEST,
    BlobsEntry,
    Bundle,
    BundleError,
    BundleWriter,
    FileEntry,
    Generator,
    Manifest,
    Source,
    encode_record,
    pack,
    read_bytes,
)
from .migrations import MIGRATIONS, BundleVersionError, Migration
from .schema import (
    ACTIVITY_ENUM_FIELDS,
    ACTIVITY_FIELD_CHANGE_TYPES,
    ACTIVITY_ID_FIELDS,
    FORMAT_NAME,
    RECORD_TYPES,
    RECORD_TYPES_BY_NAME,
    SCHEMA_VERSION,
    Attachment,
    Attestation,
    BudgetTransaction,
    Document,
    DocumentActivity,
    DocumentComment,
    DocumentRevision,
    Issue,
    IssueActivity,
    IssueAlias,
    IssueComment,
    IssueRelation,
    IssueRevision,
    Label,
    Person,
    Project,
    Record,
    RecordType,
    Rejection,
    Ritual,
    RitualGroup,
    Sprint,
    Team,
    Template,
    format_datetime,
    activity_value_rules,
    record_type,
)
from .validate import Problem, validate

__all__ = [
    "ACTIVITY_ENUM_FIELDS", "ACTIVITY_FIELD_CHANGE_TYPES", "ACTIVITY_ID_FIELDS", "BLOBS", "FORMAT_NAME", "MANIFEST", "MIGRATIONS",
    "RECORD_TYPES", "RECORD_TYPES_BY_NAME", "SCHEMA_VERSION",
    "Attachment", "Attestation", "BlobsEntry", "BudgetTransaction", "Bundle",
    "BundleError", "BundleVersionError", "BundleWriter", "Document",
    "DocumentActivity", "DocumentComment", "DocumentRevision", "FileEntry",
    "Generator", "Issue", "IssueActivity", "IssueAlias", "IssueComment",
    "IssueRelation", "IssueRevision", "Label", "Manifest", "Migration",
    "Person", "Problem", "Project", "Record", "RecordType", "Rejection",
    "Ritual", "RitualGroup", "Source", "Sprint", "Team", "Template",
    "activity_value_rules", "encode_record", "format_datetime", "pack", "read_bytes", "record_type",
    "validate",
]
