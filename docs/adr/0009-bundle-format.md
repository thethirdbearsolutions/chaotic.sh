# ADR-0009: One bundle format for export, import, migration and converters

* **Status**: Accepted
* **Date**: 2026-12-02

## Context

CHT-2105 moves a project or a whole team between Chaotic instances, for
example from a hosted instance to a self-hosted one or back. CHT-1255 asks
for importers from GitHub Issues, Linear and beads, and for a clean export
that tells a user they can leave. These are the same problem from two
sides. If each path had its own importer, each would get the hard parts
wrong in its own way: mapping identities, key collisions, history that
keeps its authors, and never carrying a credential.

## Decision

There is one interchange format, the **bundle** (docs/bundle-format.md),
and one importer, which reads bundles. The Chaotic export writes a bundle.
Converters from other trackers also write bundles and do nothing else.

- **Layout.** A directory, or a tar(.gz) of one, with one JSONL file per
  record type, attachment bytes under `blobs/<sha256>`, and a
  `manifest.json` with per-file record counts, sizes and sha256s. Records
  stream line by line, so neither end has to hold a 2,500-issue project in
  memory.
- **Bundle IDs.** Every record has an opaque ID that is unique within its
  type, and every reference uses one. Database IDs never leave the
  instance. Database IDs mean nothing on the target, and converters have
  no database IDs at all.
- **Strict schema, integer versions.** Records refuse unknown fields. Any
  schema change bumps `schema_version` and adds a migration from the
  previous version. Readers upgrade older bundles on read and refuse newer
  ones by name.
- **Identities, never credentials.** A person is a name, an email, agent
  kind, owner and team role. Passwords, keys, tokens and sessions are
  never exported.
- **Shared code.** The format lives in `chaotic_bundle`, a package inside
  the `chaotic-cli` distribution, like `chaotic_mcp_tools` (ADR-0007). The
  backend uses it to export and import, and CLI-side converters use it
  to write bundles. It depends only on pydantic and imports nothing from
  either host. Enum values are spelled as Literals there, and a backend
  test pins them to `app.enums`.

## Consequences

- Every new table that holds team data must be added to the bundle, or
  explicitly listed as never exported. The round-trip test (CHT-2116) is
  what notices when one is missed.
- Adding a column to a bundled table is a schema-version bump with a
  migration. That is deliberate friction.
- Converters can be written and tested without a running server: build
  records, write, `validate()`.
- The import's identity mapping, collision handling and dry run are
  written once, in the importer (CHT-2114).
- Ongoing mirroring from another tracker (CHT-1255's comment) stays
  possible: a converter that writes stable bundle IDs, such as
  `gh-issue-42`, gives a future incremental import something to key on.

## Alternatives considered

- **A JSON dump of API responses.** It's easy to produce, but API
  responses embed instance IDs, filter fields per caller, and change
  shape whenever the API changes. The format would be coupled to the API
  rather than versioned on its own.
- **A SQLite file (a filtered copy of the database).** It's faithful, but
  it ties the format to the migration chain. A target on a different
  schema version couldn't read it without running the source's migrations,
  and converters would have to write our schema.
- **One JSON document.** It's simpler to describe but can't be streamed,
  and a 2,500-issue team with history is hundreds of MB.
- **YAML, as template export uses (CHT-1260).** That suits a document a
  person reviews. A bundle is data a machine reads, and JSONL streams and
  hashes line by line. Templates inside a bundle still carry the same
  `{"version", "sections"}` document as their YAML export.
- **Lenient readers that ignore unknown fields.** This is forward-compatible
  in name only. A bundle from a newer instance would import with data
  silently dropped. Refusing and naming the version is the honest answer.
