# The Chaotic bundle format

A **bundle** is a versioned, self-contained export of a team or a project
(CHT-2112). The export writes one (CHT-2113), the import reads one
(CHT-2114), and converters from GitHub Issues, Linear and beads (CHT-1255)
write one too, so every way in goes through the same importer.

This page describes **schema version 1**. The format's executable form is
the `chaotic_bundle` package (`cli/src/chaotic_bundle/`), and
`cli/tests/test_bundle_format.py` fails if this page and `schema.py`
disagree about a record type or field. The reasons behind the design are in
[ADR-0009](adr/0009-bundle-format.md).

## Layout

A bundle is a directory:

```
manifest.json
teams.jsonl
people.jsonl
labels.jsonl
templates.jsonl
projects.jsonl
sprints.jsonl
ritual_groups.jsonl
rituals.jsonl
issues.jsonl
issue_aliases.jsonl
issue_relations.jsonl
issue_revisions.jsonl
issue_comments.jsonl
issue_activities.jsonl
attestations.jsonl
rejections.jsonl
budget_transactions.jsonl
attachments.jsonl
documents.jsonl
document_revisions.jsonl
document_comments.jsonl
document_activities.jsonl
blobs/<sha256>
```

It can also be a tar archive of that directory, gzip-compressed (the
default, `.tar.gz`) or not. No other compression is accepted. The files sit
at the archive's root or inside one top-level directory.

`pack()` writes archives deterministically. It packs only the bundle (the
manifest, the files it lists, and the blobs), each a regular file. Members
are sorted, and times and owners are zeroed. The same bundle always packs to
the same tar bytes, and to the same `.tar.gz` bytes given the same zlib.

A bundle is untrusted input. A reader:

- unpacks an archive only into a fresh temporary directory
- accepts regular files and directories, and refuses links, hard links,
  devices and FIFOs
- refuses absolute paths, drive letters, backslashes, `..`, and any name
  that appears twice
- caps the total unpacked size (8 GiB by default) and the member count
  (100,000)
- caps each member's headers at 1 MiB. `tarfile` reads a PAX or long-name
  header whole before anything else can check it, so without this cap a
  small archive could declare a header of gigabytes.

In a directory, a reader never follows a link: a record file, blob or
manifest that isn't a regular file is refused. Hidden files (names starting
with `.`, such as a Finder `.DS_Store`) are ignored, and never read or
packed.

## Conventions

- **One record per line.** Every `.jsonl` file holds one JSON object per
  line, in UTF-8. Exporters write canonical JSON: keys sorted, no
  whitespace, non-ASCII characters left unescaped. They write each record
  with every field, nulls included.
- **Bundle IDs.** Every record has an `id`, an opaque string of 1 to 200
  characters. It is unique among the records of its type and means nothing
  outside the bundle. The export writes `<type>-<n>`, numbered in a fixed
  order, so the same data exports to the same IDs. A converter may write
  anything, such as `gh-issue-42`.
- **References.** A field that names another record holds that record's
  bundle ID. Which type it names is fixed per field: in `schema.py` the
  field is typed `Ref("<type>")`, and the tables below write it as
  `→ type`. A missing reference is `null`, never `""`. A list field
  (`labels`, `issues`) holds several, each at most once.
- **Enums** use their wire form, which is what the API returns:
  `"in_progress"`, never `"IN_PROGRESS"`.
- **Datetimes** are written in UTC with a four-digit year, microseconds and
  a `Z`, for example `2026-01-02T03:04:05.678901Z`. A reader accepts the
  RFC 3339 / ISO 8601 extended form: `T` or a space, any number of
  fractional digits (beyond six are cut, so nanoseconds are fine), and `Z`,
  `±HH:MM`, `±HHMM` or `±HH`. A datetime with no offset is taken as UTC,
  and a bare date (`2024-05-01`) as midnight UTC.
- **JSON limits.** NaN and Infinity are not JSON and are refused. A float
  field refuses them, and inside a free-form object (`body`, `conditions`)
  they are written as `null`. A string
  holding a lone surrogate, which UTF-8 can't carry, makes that one line
  ASCII-escaped. A line may be at most 64 MiB, and JSON nested too deeply
  to parse is reported as a problem, never a crash.
- **Strict records.** A field the schema does not list is an error, not
  something to ignore. Adding a field changes the schema (see *Versions*).
  The strictness is what lets the round-trip test (CHT-2116) catch a
  bundle that has drifted from the database.
- **Order.** The files are listed above in dependency order: a record
  references only types listed before its own. There are three exceptions:
  a project's `default_epic`, a ritual group's `last_selected_ritual`, and
  an issue's `parent`. An importer creates rows in file order and fills
  those three in a second pass.

## What is never in a bundle

- **Credentials and capabilities of any kind:** password hashes, API keys,
  OAuth clients, grants and tokens, sessions, email verification codes,
  pending team invitations and their tokens, and an agent's
  `can_register`. A person in a bundle is an identity only. The import
  issues new keys for agents on the target and never imports old ones. It
  invites people anew where needed.
- **Per-user and per-instance state:** inbox entries, push subscriptions,
  avatars, superuser flags, the team audit log, idempotency records, and
  open claim/close intents (ticket limbo). Also a session identity's
  `external_ref` and `registered_by`: on the target a harness registers its
  sessions afresh, and an imported `external_ref` would collide with that.
  All of this belongs to the source instance and its sessions. A live claim
  lease (`lease_expires_at`) isn't exported either; `claimed_at` is.
- **Operational history:** `email_delivery_failed` activities, which record
  the source's mail delivery, not the issue.
- **When a document was linked to an issue.** The link is carried, but not
  its time.
- **Derived counters that the target recomputes**, except `issue_count`
  and `points_spent`, which are history.

## `manifest.json`

```json
{
  "format": "chaotic-bundle",
  "schema_version": 1,
  "scope": "project",
  "created_at": "2026-12-02T12:00:00.000000Z",
  "generator": {"name": "chaotic", "version": "1.0.0"},
  "source": {"instance": "https://chaotic.example.com", "team_key": "ENG", "project_keys": ["APP"]},
  "files": {
    "issues.jsonl": {"records": 2500, "bytes": 1843200, "sha256": "…"}
  },
  "blobs": {"count": 12, "bytes": 3400000},
  "notes": []
}
```

| Field | Meaning |
|---|---|
| `format` | Always `chaotic-bundle`. |
| `schema_version` | The integer version the records are written at. |
| `scope` | `team` (the whole team) or `project` (one project and what it needs). |
| `created_at` | When the bundle was written. |
| `generator` | What wrote it: `chaotic` and its version, or a converter's name. |
| `source` | Where the data came from. `instance` is the source's base URL when known, and the redirects of CHT-2115 point back at it. `team_key` and `project_keys` are the keys there. |
| `files` | Every record file, an empty one included: its record count, byte size and sha256. A bundle at the current schema version lists exactly the record files of that version. |
| `blobs` | The number of blobs and their total size. |
| `notes` | What could not be carried over, in words: what a converter dropped, or what an export left out and why. |

On open, a reader checks the format, then the version, then the file list
and each file's size and sha256. It refuses:

- a listed name that isn't one of the version's record files
- a record file of that version that isn't listed (at any version, older
  ones included)
- any file in the bundle's root that the manifest doesn't list

It also checks that every entry under `blobs/` is a regular file named by
its own sha256, and that the blob totals match.

## Versions

- `schema_version` is a single integer. **Any** change to a record type
  bumps it: a field added, removed, renamed or retyped, or a type or file
  added. There are no minor versions. A reader either knows a version
  exactly or upgrades it.
- Any change to the manifest also bumps the version.
- Each bump adds one `Migration` to `MIGRATIONS` in
  `chaotic_bundle/migrations.py`, from the version before. A migration can:
  - rename files and record types
  - add files (`added_files`, absent from older bundles) and remove them
    (`removed_files`, whose records are dropped)
  - upgrade the manifest
  - turn each raw record of version N into a record of version N+1,
    supplying defaults for what N lacked. Each record upgrade is called
    with the type's name at version N.

  A file added in N+1 is absent from an older bundle and reads as empty.
  A migration must handle every valid
  record of version N. It may drop a record only when N+1 has no way to
  express it, and its description must say so. Merging types or moving
  records between them can't be expressed yet. The first migration that
  needs it extends `Migration`, with its own tests.
- A reader upgrades an older bundle as it reads, record by record, by
  running the chain in order. The files on disk are not rewritten, so their
  checksums still hold.
- A reader **refuses** a bundle newer than it knows, and says which version
  it found and which it reads. The fix is to upgrade Chaotic. A reader never
  guesses at a newer bundle, and it checks the version before reading the
  rest of the manifest, so a newer manifest's extra fields cannot be
  misreported as damage.

## Validation

`validate(bundle)` returns a list of problems, each naming its file and
line. A broken line is reported and skipped, and the rest of its file is
still checked. The validator holds only IDs and a few small fields per
record, never text bodies. It checks that:

- every record parses as its type
- IDs are unique within a type, and the record counts match the manifest
- every reference resolves to a record of the right type, and no list
  names one twice
- references agree on project: an issue's sprint and parent, a ritual's
  group, a ritual group's last selected ritual, a project's default epic,
  a document's sprint (when it has a project), and a sprint attestation's
  ritual. An issue's attestations may name another project's rituals,
  because they stay with the issue when it moves.
- an `artifact_ref` is an absolute URL or a document of the bundle
- an attachment's comment is on the attachment's issue
- the bundle has exactly one team, and a project bundle has exactly one
  project
- project keys, label names, template names and emails (case-insensitively)
  are unique, and issue identifiers and aliases are all distinct
- issue numbers are unique per project and at most its `issue_count`; so is
  an alias's number in a project of the bundle, or a new issue there would
  collide with it
- revision versions are unique per issue or document
- each project has at most one active sprint
- there is at most one attestation per ritual and issue or sprint, one
  outstanding rejection per ritual and issue, and one relation per pair of
  issues
- no issue is its own ancestor
- every agent has a human owner, and only agents carry agent fields
- each relation names exactly one other side, never itself
- every attachment's blob is present, with the stated size
- a project's default epic is an epic, and an attestation's subject
  matches its ritual's trigger (a sprint for `every_sprint`, an issue
  otherwise)
- activities follow their rules: no `email_delivery_failed`, enum fields
  in wire form, and id fields naming records in the bundle

Field constraints are part of the schema itself:

- keys are 2 to 10 characters of `A-Z0-9`
- colors are free text, as in the backend
- emails have an `@`
- names and titles are non-empty
- counts, budgets and estimates are non-negative, and issue numbers and
  `issue_count` are at most 10⁹

It does not check whether a particular target can take the bundle (key
collisions, people unknown there). That is the job of the import's dry run.

## Record types

### `teams.jsonl`

Exactly one record, the bundle's team, whatever the scope. Labels and
templates belong to it.

| Field | Type | Notes |
|---|---|---|
| `id` | bundle ID | |
| `key` | string | The team's key at the source. |
| `name` | string | |
| `description` | string or null | |
| `logo_url` | string or null | |
| `created_at` | datetime or null | |
| `updated_at` | datetime or null | |

### `people.jsonl`

Users and agents, as identities. This includes every member of the team
and everyone the rest of the bundle names: authors, assignees, attesters.

| Field | Type | Notes |
|---|---|---|
| `id` | bundle ID | |
| `name` | string | |
| `email` | string or null | How an import matches a human to an account on the target. A converter with no email leaves it null. |
| `is_agent` | bool | |
| `agent_kind` | `assistant` / `service` / `session` or null | Agents only. |
| `owner` | → person or null | The human an agent acts for. Required for an agent; null for a human. |
| `project` | → project or null | A project-scoped agent's project. |
| `team_role` | `owner` / `admin` / `member` or null | The role in the bundle's team. Null for someone who only appears as an author (a former member). |
| `joined_at` | datetime or null | When they joined the team. |
| `is_active` | bool | |
| `bio` | string or null | |
| `pronouns` | string or null | |
| `tagline` | string or null | |
| `created_at` | datetime or null | |

### `labels.jsonl`

| Field | Type | Notes |
|---|---|---|
| `id` | bundle ID | |
| `name` | string | Unique in the bundle. |
| `color` | string | |
| `description` | string or null | |
| `created_at` | datetime or null | |

### `templates.jsonl`

| Field | Type | Notes |
|---|---|---|
| `id` | bundle ID | |
| `name` | string | Unique in the bundle. |
| `description` | string or null | |
| `body` | object | The template document `{"version": 1, "sections": {…}}`: the same document `chaotic template export` writes as YAML (CHT-1260), here as JSON. |
| `created_at` | datetime or null | |
| `updated_at` | datetime or null | |

### `projects.jsonl`

| Field | Type | Notes |
|---|---|---|
| `id` | bundle ID | |
| `key` | string | Unique in the bundle. |
| `name` | string | |
| `description` | string or null | |
| `color` | string | |
| `icon` | string or null | |
| `lead` | → person or null | |
| `issue_count` | int | The project's issue counter. Every issue's `number` is at most this, and the import continues numbering after it. |
| `estimate_scale` | `fibonacci` / `linear` / `powers_of_2` / `tshirt` | |
| `unestimated_handling` | `default_one_point` / `block_until_estimated` | |
| `default_sprint_budget` | int or null | |
| `human_rituals_required` | bool | |
| `require_estimate_on_claim` | bool | |
| `require_assignee_on_claim` | bool | |
| `require_epic_on_close` | bool | |
| `default_epic` | → issue or null | A forward reference. |
| `created_at` | datetime or null | |
| `updated_at` | datetime or null | |

### `sprints.jsonl`

| Field | Type | Notes |
|---|---|---|
| `id` | bundle ID | |
| `project` | → project | |
| `name` | string | |
| `description` | string or null | |
| `status` | `planned` / `active` / `completed` | |
| `activated_at` | datetime or null | |
| `closed_at` | datetime or null | |
| `budget` | int or null | |
| `budget_explicit` | bool | |
| `points_spent` | int | |
| `limbo` | bool | A sprint whose close is waiting on its rituals. |
| `created_at` | datetime or null | |
| `updated_at` | datetime or null | |

### `ritual_groups.jsonl`

| Field | Type | Notes |
|---|---|---|
| `id` | bundle ID | |
| `project` | → project | |
| `name` | string | |
| `selection_mode` | `random_one` / `round_robin` / `percentage` | |
| `last_selected_ritual` | → ritual or null | A forward reference: round-robin state. |
| `created_at` | datetime or null | |

### `rituals.jsonl`

| Field | Type | Notes |
|---|---|---|
| `id` | bundle ID | |
| `project` | → project | |
| `name` | string | |
| `prompt` | string | |
| `trigger` | `every_sprint` / `ticket_close` / `ticket_claim` | |
| `approval_mode` | `auto` / `review` / `gate` | |
| `note_required` | bool | |
| `artifact` | `document` / `url` or null | |
| `conditions` | object or null | For example `{"estimate__gte": 2}`. |
| `group` | → ritual group or null | |
| `weight` | number | |
| `percentage` | number or null | |
| `is_active` | bool | |
| `created_at` | datetime or null | |
| `updated_at` | datetime or null | |

### `issues.jsonl`

| Field | Type | Notes |
|---|---|---|
| `id` | bundle ID | |
| `project` | → project | |
| `number` | int ≥ 1 | Unique in its project. |
| `identifier` | string | What the issue was called at the source (`APP-12`). Used to alias the old name when the import has to rename the key. |
| `title` | string | |
| `description` | string or null | |
| `status` | `backlog` / `todo` / `in_progress` / `in_review` / `done` / `canceled` | |
| `priority` | `no_priority` / `urgent` / `high` / `medium` / `low` | |
| `issue_type` | `task` / `bug` / `feature` / `chore` / `docs` / `tech_debt` / `refactor` / `epic` | |
| `estimate` | int or null | |
| `assignee` | → person or null | |
| `creator` | → person or null | |
| `sprint` | → sprint or null | |
| `parent` | → issue or null | |
| `labels` | list of → label | |
| `due_date` | datetime or null | |
| `completed_at` | datetime or null | |
| `claimed_at` | datetime or null | When the issue first entered `in_progress`. It has passed its claim gate. |
| `status_pinned` | bool | An epic whose status was set by hand. |
| `created_at` | datetime or null | |
| `updated_at` | datetime or null | |

### `issue_aliases.jsonl`

The other names an issue had at the source, such as what a move left
behind. The import derives the alias's project and number from the
identifier and the target's projects.

| Field | Type | Notes |
|---|---|---|
| `id` | bundle ID | |
| `issue` | → issue | |
| `identifier` | string | The old name, for example `OLD-7`. |
| `created_at` | datetime or null | |

### `issue_relations.jsonl`

`issue` `relation_type` the other side. Exactly one of `related_issue` and
`related_identifier` is set. When the other issue is outside the bundle
(for example a project export whose issue blocks one in a sibling project),
`related_identifier` holds its identifier at the source. The import links
it if the target has an issue by that name.

| Field | Type | Notes |
|---|---|---|
| `id` | bundle ID | |
| `issue` | → issue | |
| `related_issue` | → issue or null | |
| `related_identifier` | string or null | |
| `relation_type` | `blocks` / `relates_to` / `duplicates` | |
| `created_at` | datetime or null | |

### `issue_revisions.jsonl`

The versions of an issue's description, oldest first (CHT-1340).

| Field | Type | Notes |
|---|---|---|
| `id` | bundle ID | |
| `issue` | → issue | |
| `version` | int ≥ 1 | Unique per issue. |
| `description` | string or null | |
| `author` | → person or null | |
| `created_at` | datetime or null | |

### `issue_comments.jsonl`

| Field | Type | Notes |
|---|---|---|
| `id` | bundle ID | |
| `issue` | → issue | |
| `author` | → person or null | |
| `content` | string | |
| `created_at` | datetime or null | |
| `updated_at` | datetime or null | |

### `issue_activities.jsonl`

An issue's history feed. `old_value` and `new_value` are free text, stored
as written at the source. There are three exceptions, and the first two apply
only to the activity types that record a field change: `updated`,
`status_changed`, `priority_changed`, `assigned`, `unassigned`,
`moved_to_sprint`, `removed_from_sprint` and `lease_expired`. A ritual
activity's `field_name` is the ritual's name, and a `moved` activity's values
are identifiers (`OLD-7`), so neither follows them
(`activity_value_rules` in `schema.py`).

- When `field_name` is `assignee_id`, `sprint_id`, `parent_id` or
  `project_id`, the values are row IDs at the source, so the bundle holds
  them as bundle IDs of a person, sprint, issue or project. A value is null
  when that row wasn't exported (`ACTIVITY_ID_FIELDS` in `schema.py`).
- When `field_name` is `status`, `priority` or `issue_type`, the values are
  that enum's wire form (`in_progress`), whatever spelling the source stored
  (`ACTIVITY_ENUM_FIELDS`).
- An `intent_canceled` activity with no `field_name` holds the canceled
  intent's initiator in `old_value`, as a person's bundle ID.

| Field | Type | Notes |
|---|---|---|
| `id` | bundle ID | |
| `issue` | → issue | |
| `actor` | → person or null | |
| `activity_type` | `created` / `updated` / `status_changed` / … | The full list is `ActivityType` in `schema.py`. |
| `field_name` | string or null | |
| `old_value` | string or null | |
| `new_value` | string or null | |
| `created_at` | datetime or null | |

### `attestations.jsonl`

A ritual attestation. It is of an issue (ticket rituals) or a sprint
(sprint rituals): exactly one of `issue` and `sprint` is set. An issue keeps
its attestations, and its rejections, when it moves to another project, so
an issue's ritual may belong to another project of the bundle. A sprint's
ritual always belongs to the sprint's project.

| Field | Type | Notes |
|---|---|---|
| `id` | bundle ID | |
| `ritual` | → ritual | |
| `issue` | → issue or null | |
| `sprint` | → sprint or null | |
| `attested_by` | → person or null | |
| `attested_at` | datetime or null | |
| `note` | string or null | |
| `artifact_ref` | string or null | An absolute URL, or a document's bundle ID, whatever the ritual's `artifact` setting is now. |
| `approved_by` | → person or null | |
| `approved_at` | datetime or null | |

### `rejections.jsonl`

| Field | Type | Notes |
|---|---|---|
| `id` | bundle ID | |
| `ritual` | → ritual | |
| `issue` | → issue | |
| `attested_by` | → person or null | |
| `attested_at` | datetime or null | |
| `attestation_note` | string or null | |
| `artifact_ref` | string or null | |
| `rejected_by` | → person or null | |
| `rejected_at` | datetime or null | |
| `note` | string | |
| `superseded_at` | datetime or null | |

### `budget_transactions.jsonl`

The sprint budget ledger. `issue_identifier`, `issue_title` and
`sprint_name` are the snapshot the ledger keeps, as at the source.

| Field | Type | Notes |
|---|---|---|
| `id` | bundle ID | |
| `sprint` | → sprint | |
| `issue` | → issue or null | Null when the issue was deleted since. |
| `actor` | → person or null | |
| `points` | int | Negative for a refund. |
| `tokens` | int or null | |
| `issue_identifier` | string | |
| `issue_title` | string | |
| `sprint_name` | string | |
| `created_at` | datetime or null | |

### `attachments.jsonl`

A file on an issue. Its bytes are `blobs/<sha256>`, stored once however
many attachments share them.

| Field | Type | Notes |
|---|---|---|
| `id` | bundle ID | |
| `issue` | → issue | |
| `comment` | → issue comment or null | The comment it came with. |
| `uploader` | → person or null | |
| `sha256` | 64 hex characters | |
| `size` | int | |
| `content_type` | string | |
| `filename` | string | |
| `created_at` | datetime or null | |

### `documents.jsonl`

| Field | Type | Notes |
|---|---|---|
| `id` | bundle ID | |
| `project` | → project or null | Null for a team-wide document. |
| `sprint` | → sprint or null | |
| `author` | → person or null | |
| `title` | string | |
| `content` | string or null | |
| `icon` | string or null | |
| `labels` | list of → label | |
| `issues` | list of → issue | The issues it is linked to. |
| `created_at` | datetime or null | |
| `updated_at` | datetime or null | |

### `document_revisions.jsonl`

| Field | Type | Notes |
|---|---|---|
| `id` | bundle ID | |
| `document` | → document | |
| `version` | int ≥ 1 | Unique per document. |
| `title` | string | |
| `content` | string or null | |
| `author` | → person or null | |
| `created_at` | datetime or null | |

### `document_comments.jsonl`

| Field | Type | Notes |
|---|---|---|
| `id` | bundle ID | |
| `document` | → document | |
| `author` | → person or null | |
| `content` | string | |
| `created_at` | datetime or null | |
| `updated_at` | datetime or null | |

### `document_activities.jsonl`

The team's document feed.

| Field | Type | Notes |
|---|---|---|
| `id` | bundle ID | |
| `document` | → document or null | Null once the document was deleted; `doc_deleted` keeps its title and icon. |
| `actor` | → person or null | |
| `activity_type` | `doc_created` / `doc_updated` / `doc_deleted` / `doc_commented` | |
| `document_title` | string or null | |
| `document_icon` | string or null | |
| `created_at` | datetime or null | |

## Exporting

A human owner or admin of a team exports from the CLI. Agents can't
export, even admin ones, and neither can a built-in app's session.

```bash
chaotic export --project APP
```

```bash
chaotic export --team ENG -o eng.chaotic.tar.gz
```

The same is available over HTTP as `GET /api/projects/{id}/export` and
`GET /api/teams/{id}/export`, which answer a `.tar.gz`.

The server reads everything in one transaction. On SQLite in WAL mode that
is one snapshot: writes made while the export runs are either all in it or
all out of it, and they are never blocked. While it runs, the WAL can't be
checkpointed past its start, so the WAL file grows until the export ends.

Rows are read a page at a time by keyset and streamed into the bundle, so a
large project never has to fit in memory. Issue activities have no index on
their issue yet, so their pages each scan that table. That makes a very
large export slow, not wrong; CHT-2165 adds the index. The
server validates the bundle before sending it.

Each response is a finished archive, at most two exports run at once per
server (429 `export_busy` past that), and a background job for very large
teams is CHT-2164.

The CLI writes to a temporary file, then opens and validates the bundle
before giving it its name. That name comes from the server but is reduced
to a bare file name, and an existing file is never overwritten without
`--force`.

Bundle IDs are numbered in an order of the data itself, so equal data
exports to equal files. The order is by key, number and time, and only
when two rows tie on all of those does it fall back to the source row id.

A **team** bundle has every project, every member and agent, every label,
template and document, and the whole document feed.

A **project** bundle has:

- that project
- the labels its issues and documents use, or that its ritual conditions
  name
- its documents and its sprints' documents
- the team's members, its team-wide agents and its own agents
- everyone its rows name

A project bundle carries a relation to an issue in another project as
`related_identifier`, and drops a relation from another project to it.

Some things are left out, and the manifest's `notes` say so with a count
per reason:

- an attachment whose file is missing or damaged on the server
- an attestation or rejection of a ritual outside the bundle (an issue that
  moved in keeps those)
- a document artifact reference to a document outside the bundle

An agent scoped to a project outside the bundle is exported inactive and
without a project. If someone reactivates it on the target, it becomes
team-wide there.

## Importing

```bash
chaotic import eng.chaotic.tar.gz --dry-run
```

```bash
chaotic import app.chaotic.tar.gz --into-team ENG
```

The API is `POST /api/imports?dry_run=true|false[&team_id=…][&plan_hash=…]`
with the archive as the raw body. The CLI validates the bundle, shows the
server's dry-run plan, asks, and then runs exactly that plan. The server
refuses a run whose `plan_hash` no longer matches what it would do
(`plan_changed`), and a bundle already imported into that team
(`already_imported`).

**Who may import.** Without `--into-team`, any person may import, and the
import creates a new team that person owns. With it, a human owner or
admin of that team may. Agents can't import.

**People.**

- A human matches an existing account by email, but only among the target
  team's members and the importer. An instance superuser can match any
  account. Matching across the whole instance would tell anyone who can
  create a team which emails have accounts.
- Everyone else becomes a **placeholder**: an account that can't sign in,
  is never invited, and can't be claimed (CHT-2163). Its address is
  rewritten to `imported.<hash>@imported.invalid`, keyed by the team and the
  original email, so importing again into the same team reuses it.
- Agents are re-created under their owner's account, without keys. An
  agent is active only if it was active at the source and its owner is a
  real account here. `can_register` is never restored.
- Nobody but the importer is added to the team. Membership is access, so
  it's the admin's to grant.

**Keys and names.**

- A project key is kept if no project of the team has it and no issue or
  old identifier anywhere on the instance starts with it. Otherwise it
  becomes `KEY2`, `KEY3` and so on.
- Old identifiers (the bundle's aliases) are imported only under a key the
  import keeps. Issue numbers are allocated per key across the whole
  instance, so an alias under any other key would reach into another
  team's numbering. That means a renamed project's old identifiers don't
  redirect. The plan lists every identifier that won't
  (`skipped_aliases`).
- A new team's key is kept unless another team has it, else `KEY2`, …
- Labels are reused by name. A template is reused when its name and body
  match, else imported as `name (imported)`.

**What a run does.**

- Everything is written in one transaction, inserted directly. Nothing
  charges a budget, fires a ritual, notifies anyone or broadcasts.
- History keeps its authors, actors and times.
- A relation given by `related_identifier` is linked only to an issue of
  the team that an earlier import from the same source instance brought
  in. An unrelated issue that happens to have that identifier is never
  linked. The plan counts both cases (`relations_by_identifier`).
- The same bundle can't be imported twice into one team, nor twice by the
  same person as a new team (`already_imported`).
- Attachment files go into this instance's store.
- Each import is recorded internally: an `imports` table, and an
  `import_id` on the issues and documents it created. Neither is shown by
  the API or the app.
- One import runs at a time per server, and an archive may be at most
  4 GiB. The upload is received before the import slot is taken.
- The whole import is one transaction, so other writes wait for it.
  Chunked import is CHT-2166.
- A team logo comes along; memberships don't (the plan warns how many).

## After a migration: leaving redirects

Once a project or team has been imported elsewhere, an owner or admin
marks it on the source:

```bash
chaotic moved --project APP --to https://chaotic.example.com --key APP=APP2
```

Give `--key` for each project key the import renamed. The API equivalent
is `POST /api/projects/{id}/moved` or `/api/teams/{id}/moved`, with
`DELETE` to undo and `GET` to read the mark (`chaotic moved --project
APP` shows it).

From then on the project or team is **read-only in the database**:
triggers on every table that holds its data refuse any insert, update or
delete, whatever the code path, and the API answers such a write with
**410 `moved_elsewhere`**, as it does creating an agent scoped to it.
What stays allowed is what the rest of the instance needs: a reference
is cleared when what it names is deleted (an account, say), and a
relation or document link to a moved issue goes when the other project's
issue or document is deleted. A project mark leaves the team's labels to
the team, except that one a moved issue or document carries can't be
deleted; a team mark freezes them all. So that nothing changes between
marking and exporting, export soon after marking and hold off deleting
other projects' issues or documents linked to the moved one meanwhile.

Reads keep working, so the source can still be browsed and exported,
except for a single issue: opening one answers 410 `moved_elsewhere`
with `moved_to`, which holds the instance, the project's key there, and
the issue's identifier and web URL there. The web app follows that URL
only when the issue's own page is opened, and only to an `https` address
on another host; the CLI and MCP show it. A caller who can't see the
issue still gets its 404, so the mark is never an oracle. The target must
be an `https` address of another instance, with no credentials, query or
fragment, named by its (ASCII) domain name, with a path of plain
segments. An internationalised domain is written in its `xn--` form, and
browsers show it in that form, so check one before marking.

To lose no change made between the export and the mark, mark first (the
target's address is known before the import), then export and import. If
the import renamed a key, undo and mark again with `--key`; until a mark's
key map can be changed in place (CHT-2169), that leaves a moment unfrozen.

Nothing is deleted. `--undo` lifts the mark. Deleting the project or
team makes the move final: the mark stops freezing so the deletion can
run, and stays as a redirect: an old identifier, up to the highest
number the project had reached, keeps pointing to the new instance for
members of the team, then or when it was marked. Anyone else gets a 404,
and whether another team now has an issue of that name changes neither
answer. Old aliases of its issues (an issue that came from another
project) redirect too. A number the project skipped redirects to a page
the target doesn't have. A project created later with the same key keeps
its own issues. The members kept are everyone in the team when it was
marked or deleted, including anyone removed since; they see only the
target address and the new identifiers. A project
under a team's mark can't be deleted on its own; delete the team.

## Writing a converter

Build the records with the models in `chaotic_bundle`, write them with
`BundleWriter`, and `pack()` the result:

```python
import chaotic_bundle as cb

with cb.BundleWriter("out", scope="project",
                     generator={"name": "chaotic-convert-example", "version": "1"},
                     source={"project_keys": ["APP"]}) as w:
    w.add(cb.Team(id="t", key="ENG", name="Engineering"))
    w.add(cb.Person(id="u-alice", name="Alice", email="alice@example.com", team_role="owner"))
    w.add(cb.Project(id="p", key="APP", name="App", issue_count=1))
    w.add(cb.Issue(id="i-1", project="p", number=1, identifier="APP-1", title="First", creator="u-alice"))
    w.note("comment reactions were dropped")
cb.pack("out", "app.chaotic.tar.gz")
```

Run `validate()` on the result before shipping it. The import runs the same
check and refuses a bundle that fails it.
