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
default, `.tar.gz`) or not. The files sit at the archive's root or inside
one top-level directory. `pack()` writes archives deterministically: members
are sorted, and times and owners are zeroed, so the same bundle always packs
to the same bytes.

A reader unpacks an archive only into a fresh temporary directory. It
refuses absolute paths, `..`, links and devices. It also stops at a total
size (8 GiB by default) and a member count.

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
  bundle ID. Which type it names is fixed per field; `RECORD_TYPES` in
  `schema.py` lists them, and the tables below say so too. A missing
  reference is `null`, never `""`. A list field (`labels`, `issues`) holds
  several.
- **Enums** use their wire form, which is what the API returns:
  `"in_progress"`, never `"IN_PROGRESS"`.
- **Datetimes** are ISO 8601 in UTC with microseconds and a `Z`, for
  example `2026-01-02T03:04:05.678901Z`. A reader accepts any ISO 8601
  string and treats a datetime with no offset as UTC.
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

- **Credentials of any kind:** password hashes, API keys, OAuth clients,
  grants and tokens, sessions, email verification codes, and invitation
  tokens. A person in a bundle is an identity only. The import issues
  new keys for agents on the target and never imports old ones.
- **Per-user and per-instance state:** inbox entries, push subscriptions,
  avatars, superuser flags, the team audit log, idempotency records, and
  open claim/close intents (ticket limbo). That state belongs to the source
  instance and its sessions. A live claim lease (`lease_expires_at`)
  isn't exported either; `claimed_at` is.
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
| `files` | Every record file, an empty one included: its record count, byte size and sha256. |
| `blobs` | The number of blobs and their total size. |
| `notes` | What a converter could not carry over, in words. An export from Chaotic leaves it empty. |

On open, a reader checks the format, then the version, then each listed
file's size and sha256. It also checks that every blob's name is its own
sha256 and that the blob totals match.

## Versions

- `schema_version` is a single integer. **Any** change to a record type
  bumps it: a field added, removed, renamed or retyped, or a type or file
  added. There are no minor versions. A reader either knows a version
  exactly or upgrades it.
- Each bump adds one `Migration` to `MIGRATIONS` in
  `chaotic_bundle/migrations.py`, from the version before. A migration can
  rename files and turn each raw record of version N into a record of
  version N+1, supplying defaults for what N lacked. It must handle every
  valid record of version N. It may drop a record only when N+1 has no way
  to express it, and its description must say so.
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
line. It checks that:

- every record parses as its type
- IDs are unique within a type, and the record counts match the manifest
- every reference resolves to a record of the right type
- the bundle has exactly one team, and a project bundle has exactly one
  project
- project keys, label names and template names are unique
- issue numbers are unique per project and at most its `issue_count`, and
  revision versions are unique per issue or document
- no issue is its own ancestor
- every agent has a human owner, and only agents carry agent fields
- each relation names exactly one other side, and never itself
- each attestation names exactly one of issue and sprint
- every attachment's blob is present, with the stated size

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
behind.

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
as written at the source. The exception is when `field_name` is
`assignee_id`, `sprint_id`, `parent_id` or `project_id`: then the values are
row IDs at the source, so the bundle holds them as bundle IDs of a person,
sprint, issue or project. A value is null when that row wasn't exported
(`ACTIVITY_ID_FIELDS` in `schema.py`).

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
(sprint rituals): exactly one of `issue` and `sprint` is set.

| Field | Type | Notes |
|---|---|---|
| `id` | bundle ID | |
| `ritual` | → ritual | |
| `issue` | → issue or null | |
| `sprint` | → sprint or null | |
| `attested_by` | → person or null | |
| `attested_at` | datetime or null | |
| `note` | string or null | |
| `artifact_ref` | string or null | |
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
| `points` | int | |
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
