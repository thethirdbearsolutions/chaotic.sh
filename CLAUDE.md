# Claude Code Guidelines for Chaotic

## Cardinal Rules

### 1. Git Discipline
- **Commit and push early and often** - after each ticket or logical unit of work
- **Use feature branches** for non-trivial work (branch from main, PR back)
- Don't accumulate large uncommitted changes - this is ALARMING
- Reference ticket IDs in commit messages (e.g., "Add search command (CHT-11)")

### 2. Dogfood the CLI
- **Use `chaotic` CLI heavily** - it's our own tool, use it constantly
- Create tickets with `chaotic issue create`
- Update tickets with `chaotic issue update` and `chaotic issue comment`
- Check status with `chaotic status`, `chaotic issue list`, etc.
- If a CLI command doesn't exist or doesn't work as expected, that's a ticket

### 3. Rigorous Ticket Hygiene
**Always create a ticket before doing any work, no matter how trivial.**
- Bug fixes need tickets (even one-line fixes)
- Refactoring needs tickets
- Documentation changes need tickets
- If you discover something that needs fixing while working on another ticket, create a new ticket for it first
- **File every ticket under the epic for the goal it serves** (`chaotic issue create --parent CHT-X`, MCP `parent`).
  If the goal has no epic yet, create one first. Progress toward goals is read off epics, so a ticket under no
  epic is invisible to it. Projects can enforce this with `require_epic_on_close` and a default epic
  (`chaotic project update --require-epic-on-close --default-epic CHT-X`, CHT-1900).

**File tickets proactively:**
- When you think of something that should be done → file a ticket
- When you notice a missing feature → file a ticket
- When you hallucinate a nonexistent CLI command/flag → file a ticket for it
- When a CLI command errors unexpectedly → file a ticket

**Completing tickets:**
- NEVER mark a ticket as done without an accompanying comment
- Comments MUST include: explanation of what was done + commit hash
- Example: `chaotic issue comment CHT-XX "Implemented feature. Commit: abc123"`
- Then: `chaotic issue update CHT-XX --status done`

### 4. Keep Tickets Current
- Update ticket status as you work (backlog → in_progress → done)
- Add comments for significant progress or blockers
- Don't let tickets get stale - if something changed, update the ticket

### 5. Code Review on Every PR
- **EVERY PR must have a subagent code review before merge**
- Spawn an oppositional review agent to look for issues
- The review should check: security, edge cases, error handling, test coverage
- **Post the full review as a PR comment FIRST**, before responding with fixes
- Address or ticket every issue found - fix, ticket, or pushback with explanation
- Don't merge until review is complete and all issues addressed
- Push, then run `just before-merge` as the last thing before merging: two
  branches can each add a migration with the same number, git merges both, and
  main is broken (CHT-2672). It takes a few seconds. It also refuses while main
  is held or its last full run was red (CHT-2702). The mend of a red main goes
  in with `--anyway "why"`, and says so on its PR. So does the release a hold
  is for; anybody else asks first, on the ticket the hold names.
- To hold main, `just hold-main "the release, CHT-XX"`, and `--lift` when
  you're done; it ends by itself after two hours. The reason is public: name
  the ticket, nobody and nothing else. A message is not a hold.
- After merging, run `just check-main --last`. If no run is recorded, or three
  or more were merged since the last one, start one: `just check-main`
  (CHT-2703). If it's red, mend it or revert what broke it, then run it again:
  main stays red for everybody until a run is green. A run that fails tries
  the last green main on the same machine too, which takes as long again, and
  records red only if that one does better (CHT-2758). If main still wasn't at
  fault (a download failed, or a test that fails now and then: file that one),
  run it again.

### 6. This Repo Is Public
Any Chaotic instance, including the one this project is tracked in, may
contain private work. None of it may reach this repo: not in code, tests, fixtures, docs,
commit messages, PR titles, PR bodies, review comments or release notes.
- Never name a project, project or team key (other than `CHT`), client, person,
  agent name or private URL from any Chaotic instance. Live data you
  read through the MCP or CLI stays out of what you write here.
- Describe an incident as "a project" or "a team", not by its key.
- Use generic fixtures, e.g. keys `ENG`, `OPS`, `APP`, `OTH`, people
  Alice/Bob/Ada, agents with made-up names.

## Priorities

Use these priority levels:
- `urgent` - Drop everything, fix now
- `high` - Important, do soon
- `medium` - Normal priority
- `low` - Backburner, do when time permits

## Sprint & Budget Model (read this before calling any of it a bug)

**Sprints are measured by work, not by time.** A sprint is defined by the
work that closes in it: it begins when the previous one closes and ends when
it is closed, which a spent point budget forces (arrears blocks every further
close until then). It has no scheduled length. Time is a *dependent*
variable — a sprint takes however long its budget takes to spend. This is the
inverse of calendar-boxed agile, where time is fixed and velocity is measured.
Every rule below follows from it (CHT-1366): a sprint's `activated_at` and
`closed_at` record when it turned out to run; nothing plans them.

Chaotic has one deliberate, strictly-correct sprint philosophy. It is **not** a
smell — treat the following as invariants:

- **Exactly one active sprint** per project at a time. `ensure_sprints_exist`
  only creates a sprint when none is active. To move on, you **close** the
  active sprint (which rotates to the next planned one).
- **Only closed tickets accrue budget.** Completing an issue (→ `done`) charges
  the project's **currently-active** sprint — regardless of which sprint the
  ticket belonged to, or whether it belonged to any sprint. Estimate points, or
  **1 point if unestimated** (`unestimated_handling = DEFAULT_ONE_POINT`).
  Documented + tested since CHT-351. Corollary: closing prior/backlog work
  *after* a rotation lands on the new active sprint — by design, not a mis-charge.
- Each completion writes a **`BudgetTransaction`** (the audit trail behind
  `chaotic sprint transactions`) and atomically increments the sprint's
  `points_spent`.
- **A planned sprint's budget follows the project's `default_sprint_budget`**
  until someone sets it by hand (`sprints.budget_explicit`): it is re-read
  when the default changes and again at activation. A budget set by hand is
  kept, and an active or closed sprint's budget never changes with the
  default. A hand-set budget applies to that sprint only; to change future
  sprints, change the default. One exception: while the default is null
  (unlimited), activation never overwrites a budget and the sprint being
  activated passes its budget to the new planned sprint, so rotation
  cannot silently switch arrears off. The carried budget is not hand-set,
  so a default set later still reaches it (CHT-1495). To make a hand-set
  planned sprint follow the default again, `PATCH /sprints/{id}` with
  `budget_follows_default: true` (`chaotic sprint budget <id> --default`);
  it takes the current default at once. Only a planned sprint accepts it
  (CHT-1701).
- **Arrears is a hard stop.** Going over budget blocks moving any ticket into
  `in_progress` / `done` / `canceled` (project-wide, keyed on the active
  sprint — other transitions like `todo`/`in_review` are unaffected) until you
  `chaotic sprint close`. If the project has per-sprint (`EVERY_SPRINT`)
  rituals, close enters **limbo** until you complete them
  (`chaotic ritual pending`); otherwise close rotates to the next sprint
  immediately. Arrears and limbo are checked before any ticket ritual gate.
- **A claim gate is passed once per ticket** (CHT-1672). `issues.claimed_at`
  is stamped the first time a ticket enters `in_progress` and is cleared
  only when a rejected review undoes the claim (next rule). Moving a ticket with no `claimed_at` to `done` (from backlog, todo,
  in_review, anywhere) must pass its pending `ticket_claim` rituals first;
  once claimed, closes never re-check them, even after the ticket is reopened.
  Canceling is never claim-gated.
- **A claim gate can let work start before its review** (CHT-1379), only
  where a ritual says so: `rituals.claim_before_approval`, on `ticket_claim`
  rituals in `review` mode, off by default. Only a person signed in to the
  web app turns it on (not an agent, a key or the CLI's login); anyone who
  may edit the ritual turns it off. With it on, a written attestation is
  enough to claim. The ticket then shows `claim_pending_review` and
  **nobody** can close it until the review is approved, not even a person
  whom rituals do not hold (`human_rituals_required` off), and not by
  canceling it first. While a ticket waits, a change after which nobody
  decides the ritual (deleting it, `auto`, another trigger) also takes a
  person in the web app, and lets the ticket go. A rejection
  undoes the claim: `todo`, unassigned, `claimed_at` cleared. A person
  whom rituals do not hold can still claim past the gate, as before; that
  claim carries no mark and waits for nothing. The mark is
  `ritual_attestations.claimed_unapproved_at`, so it cannot outlive the
  attestation it is about.
- **An owner can answer a review ritual** (CHT-2456), only where a ritual
  says so: `rituals.owner_review`, on ticket rituals in `review` mode, off
  by default, turned on or loosened only by a person signed in to the web
  app. `wait` asks the ticket's owner (`issues.owner_id`), else whoever
  reviews that whole part, else a team admin; `pass` lets it through with
  a note when there never was anybody to ask. Never whoever did the work,
  and nobody picks their own reviewer. The rules are in
  `backend/app/services/owner_review.py`.

If a budget number surprises you, reconcile it against *"points from tickets
closed while this sprint was active (unestimated = 1)"* before suspecting a bug.

## Epic Status (read this before calling it a bug)

An open epic's status is **derived from its children** (CHT-1901):
`in_progress` once any child is in progress, in review or done; `todo` when
any child is todo; else `backlog`. `epics.rederive_parents` runs
after every child create, status or parent change, delete and lease expiry.
It **never closes an epic**: when a close leaves an open parent with no open
children, the PATCH response carries `parent_prompt` and the CLI, MCP and
web ask the closer "close it, or add more?". Setting an epic's status by
hand pins it (`issues.status_pinned`); `status_follows_children: true` on
PATCH unpins it. Closing a parent that still has open children returns
`open_children` as a warning (CHT-1884).

## Enum Representation (read this before "fixing" a casing bug)

Every enum here has **two** legitimate string forms, and they are not
interchangeable:

- **`.name`** — `"BACKLOG"`, `"TICKET_CLOSE"`. What the **database stores**,
  and what `DbEnum` emits in python-mode `model_dump()` (Oxyde's write path).
- **`.value`** — `"backlog"`, `"ticket_close"`. The **wire format**: what every
  FastAPI `response_model` emits, and what the CLI and frontend parse.

`DbEnum` (`backend/app/oxyde_models/enums.py`) picks by serialization mode —
python mode gives `.name`, `mode="json"` gives `.value` — and coerces either
form back to a member on read. So:

- **Comparing in service code?** Compare members, never strings:
  `sprint.status == SprintStatus.ACTIVE`.
- **Producing output for anything outside this process?** Build the
  response schema (`SprintResponse`, `RitualResponse`, …); do not dump the ORM
  row. Since CHT-1348 the `app/api` functions do this themselves: every
  function reachable in-process returns its response schema and says so in
  its signature (ADR-0005; `tests/test_api_return_contract.py` enforces it).
  So an in-process caller (the MCP `InProcessBackend` adapter in
  `backend/app/mcp_server/backend.py`) just `.model_dump(mode="json")`s
  what it was handed. If you add an API function, annotate its return type
  and construct the schema in the body — the guard test will tell you.
  The input side has the same rule (CHT-1375): keep `Query`/`Header`
  metadata in `Annotated[T, Query(...)]` with a real Python default. A bare
  `= Query(None)` default is a live, truthy sentinel object when the
  function is called in-process, and the same guard test catches it.
  This is not only about casing. `response_model` also **filters** to the
  schema's fields, and an ORM row carries more: `OxydeIssue` has a `creator`
  relation whose user row includes `hashed_password` and `is_superuser`, none
  of which exist on `IssueResponse`. Since CHT-1345 a raw json dump has
  correct-looking enums, so it no longer looks wrong while still being
  unfiltered — `TestNoLeakedInternalFields` is what catches that.
- **Never** `str(member)` or f-string a member: that yields a third form,
  `"IssueStatus.BACKLOG"`, which nothing expects.
- **Filtering or `QuerySet.update()`?** Pass the member:
  `.filter(status=SprintStatus.ACTIVE)`, `.update(status=SprintStatus.ACTIVE)`.
  Neither path goes through pydantic; Oxyde serialises those values through
  its own `TYPE_REGISTRY`, and `DbEnum` registers every enum class there so a
  member means its stored `.name` on both (CHT-1398). Before that, a member
  on those paths packed as its `.value`: a filter matched nothing and an
  `.update()` would have stored `"active"`. That is why older code spells
  `.filter(status=X.name)`; it still works and need not be rewritten, but do
  not add a `.name` for a filter that "isn't matching": it is matching, and
  the missing row is something else. The registration is per enum class,
  not per column: a member passed for a plain `str` column (the activity
  table's `old_value`/`new_value`) through `.update()` or assign-then-`save()`
  also becomes its `.name` (`create()` goes through pydantic and stores the
  `.value`). Those columns are returned as stored, so their writers pass
  `activity_value(member)` (the `.value`) on every path (CHT-1347). Still hand-written
  `.name`: `execute_raw` params, and a member inside an `F()` expression.

This is guarded, not just documented: `backend/tests/test_dbenum_contract.py`
pins the contract for every `DbEnum` field (registry-derived, so new models are
covered automatically) and asserts Oxyde still persists via python mode;
`TestOutputMatchesResponseSchema` checks tool output against the response
schemas, and `TestNoLeakedEnumNames` sweeps for leaked names. Note what is
*not* guarded: an enum column typed as a bare `str` rather than `DbEnum` is
invisible to all of it (`OxydeTicketLimbo.limbo_type` was one until CHT-1353;
a sweep found no other, so type every enum column `DbEnum(...)` and the
contract test covers it for free). If you are about to add a `.lower()`, a `.upper()`, or a
name↔value translation at some boundary — stop. That is how this bug class
survived from CHT-974 to CHT-1333; the fix belongs at the serializer or the
schema, not at a seventh boundary. Background: CHT-1345.

## Access Control (read this before adding or changing a route)

The rules are functions in `backend/app/auth/reach.py`, one per question.
Ask one; never compare `agent_team_id`, `agent_project_id` or a membership
yourself. Routes load rows through `backend/app/api/visibility.py`.
`tests/test_access_table.py` records what every route and tool answers for
every kind of caller: a new route or tool needs a case there, and a changed
line in it is somebody who can now do more or less, so say which and why.
These are the ones a new route gets wrong:

- **Visibility before permission.** Load the row with a `visible_*` loader
  from `visibility.py` first; check the action (admin, author) second. A 403
  is only for a caller who can see the row but may not do the thing.
- **An invisible row answers exactly like a missing one**: same status,
  body and headers (CHT-1785). Use the loader; do not hand-roll the 404.
- **Data vs directory.** `can_read_team_data` is team-wide data (every
  project's issues, feeds, team documents, templates) and refuses a
  project-scoped agent even in its own team. `is_in_team_directory` is the
  team row, members, agents and labels, which that agent needs (CHT-1780).
- **Teams have two answers; pick by what the route does.** A route that
  *loads the team row* (`GET`/`PATCH`/`DELETE /teams/{id}`,
  `/teams/{id}/agents`) uses `visible_team`, which answers 404 "Team not
  found" exactly like a missing team; never turn that into a 403. A route
  that only *keys on* `team_id` for team-wide data or the directory, and
  never loads the row, answers `team_hidden()`: one 403, one text, which
  a missing team gets too. A `project_id` beside a URL team goes through
  `visible_project_in_team` (body) or `project_filter_in_team`
  (query filter), which pin it to that team (CHT-1807).
- **Pass confinement to services.** A team-wide query a project-scoped
  agent may make narrows to `confined_project_id(user)`; never branch on
  `user.agent_project_id` inline.
- **A new route needs a `ROUTES` entry** in
  `backend/tests/test_out_of_scope_is_not_found.py` for each row it takes
  by id (or a `NOT_ROW_KEYED` listing); the guard test fails until then.
  Passing it with a hand-rolled 404 works but drifts: prefer a loader.
- **So does a new MCP tool argument**: an `MCP_PROBES` entry in the same
  file for each argument that names a row (by id, key, name, email or
  handle), or an `MCP_NOT_ROW_KEYED` listing. The tools resolve names
  themselves (`mcp_server/scope.py`), so each resolver is a place to
  leak. An assignee *being assigned* resolves only among
  `is_eligible_project_member` principals; a list *filter* resolves
  among the `where` language's set (`issue_query.filter_principals`),
  deactivated members included (CHT-1839).

## Running the backend tests

```bash
cd backend && uv run pytest -q          # sharded across cores (-n auto in pytest.ini)
cd backend && uv run pytest -q -n 0     # serial: for -s/print debugging (worker stdout is
                                        # not relayed) or ordering questions; --pdb already
                                        # drops to serial on its own
```

The full backend suite takes five to six minutes on four cores. The test
environment sets `BCRYPT_ROUNDS=4`
(both `backend/tests/conftest.py` and `e2e/conftest.py`), so a
fixture user costs ~1 ms instead of ~250 ms, and pytest-xdist spreads the
tests across cores (CHT-1413). Coverage is combined across workers before the 90%
gate. Run `just ci` locally before every push: GitHub Actions CI runs
only by hand (`gh workflow run CI --ref <branch>`) and at releases
published by hand, not
on pushes or PRs (CHT-2140), so the local run is the gate. Add
`just ci-android` when a change touches `android/`. The cli suite takes
about a minute on four cores, two on Python 3.10 (serial with `-n 0`, like
the backend's), e2e about two, frontend about one; all of `just ci` takes about 14.

## Releasing the CLI

Number it roughly by semver: anything new that people can use moves the middle
number (0.2.1 to 0.3.0), and a release of only fixes moves the last (0.3.0 to
0.3.1).

Merging a new version in `cli/pyproject.toml` to main is the release
(CHT-2657): `publish-cli.yml` runs the tests, uploads to PyPI, then makes the
`v*` tag and the GitHub release. Nobody pushes a tag. In the same PR, move
`[Unreleased]` in `cli/CHANGELOG.md` under the version (its text up to the
first `###` becomes the release notes) and refresh the three `uv.lock` files
(`just lock`). If the run fails, nothing is tagged: merge the fix, then
`gh workflow run publish-cli.yml --ref main`. If only the tag failed, the top
of that file says what to do. Before merging the bump, run CI
on its branch (`gh workflow run CI --ref <branch>`): some tests only run on
Linux. Run `just check-versions` there too: it runs this checkout's CLI
against the two newest releases' servers, and their CLIs against this server
(CHT-2762, a few minutes). Name others, such as the one a live server runs, as
arguments. Hold main (`just hold-main`) from then until the release is out.

## Project Structure

- `backend/` - FastAPI backend (Python)
- `frontend/` - Static HTML/CSS/JS frontend served by FastAPI
- `cli/` - Click-based CLI client (Python)

## Running the App

Backend server:
```bash
cd backend && source .venv/bin/activate
uvicorn app.main:app --reload --host 0.0.0.0 --port 24267 --no-proxy-headers
```

CLI:
```bash
cd cli && source .venv/bin/activate
chaotic --help
```

## Frontend Development

The frontend uses Vite for bundling. Source files are in `frontend/src/` and the build outputs to `frontend/static/js/app.bundle.js`.

### Development Workflow

1. **Edit source files** in `frontend/src/`
2. **Build the bundle**:
   ```bash
   cd frontend && npm run build
   ```
3. **Test** by running the backend and opening http://localhost:24267

### Running Tests

```bash
cd frontend && npm test
```

### File Structure

- `frontend/src/*.js` - Source modules (single source of truth)
- `frontend/src/*.test.js` - Vitest tests
- `frontend/static/js/app.bundle.js` - Built IIFE bundle (served by backend)
- `frontend/templates/index.html` - HTML template (served by backend)
- `frontend/index.html` - Vite dev entry (for `npm run dev`)

### Important Notes

- **Always edit `src/` files** - the bundle is generated from these
- **Run `npm run build`** after changes before testing with the backend
- **Never manually edit** `static/js/app.bundle.js` - it's auto-generated

## Database

Using SQLite with Oxyde ORM and Oxyde migrations.

### Reads and writes

- Use the ORM. Raw SQL is for what it cannot say (a join along a plain id
  column, comparing two columns, a subquery, a CTE, a cursor over two
  columns), and each `execute_raw` says which in a `# raw: ...` comment;
  `tests/test_raw_sql_says_why.py` fails without one (CHT-2480).
- Open transactions with `app.db.transactions.atomic()`. It holds SQLite's
  writer lock from before your first statement, so what you check there
  still holds when you write. `take_writer_lock()` marks a check that
  relies on it, and raises outside a transaction (CHT-2479).

### Schema Changes Workflow

1. **Modify the Oxyde model** in `backend/app/oxyde_models/`
2. **Generate migration**:
   ```bash
   cd backend && source .venv/bin/activate
   oxyde makemigrations --name "description_of_change"
   ```
3. **Regenerate the stubs**: `just stubs`. `makemigrations` rewrites the
   `.pyi` stubs in Oxyde's raw form, which is not valid stub syntax;
   `just stubs` writes the cleaned form the stub test expects (CHT-1386).
4. **Review the generated migration** in `backend/migrations/`, and declare
   in it, at module level, whether it deletes or rewrites existing data:
   `changes_existing_data = False`, or a sentence saying what it changes.
   A server that upgrades itself holds back on the sentence
   (docs/self-upgrade.md); `tests/test_migration_data_changes.py` fails if
   the declaration is missing or untrue (CHT-1461).
5. **Apply migration**:
   ```bash
   oxyde migrate
   ```

`makemigrations` never reads a database: it replays the migration chain
in memory and diffs that against the models. Raw `ctx.execute(...)` SQL
is invisible to the replay, and the extractor reports no index for
`db_index=True` and no foreign key for a `str` column with
`db_on_delete`, so by 0016 the record was 51 operations behind the
models (CHT-1410; 0017 recorded the gap without executing anything).
Rules that keep it closed, enforced by `tests/test_migration_state.py`:

- Write the schema part of a migration with the declarative `ctx.*`
  calls (they execute *and* record). Use `ctx.execute` only for what
  they cannot express (data fixes, SQLite's table-rebuild dance), and
  then also record the resulting schema in a `collect`-mode-only branch
  the way `0017_record_hand_written_schema_state.py` does.
- An index a migration creates by hand must also be declared in the
  model's `Meta.indexes` with the same name. On SQLite a generated
  column alter rebuilds the table from the *record*, so an index
  missing from it would be dropped; such a rebuild is refused instead
  (CHT-1420), which still blocks the migration.
- On SQLite `makemigrations` is usable for `create_table`,
  `add_column` and `create_index`. A generated `alter_column` is a table
  rebuild from the record. `app/oxyde_fixes/sqlite_table_rebuild.py`
  makes it apply (indexes after the rename, the record's foreign keys
  and CHECKs carried through) and compares the table's whole definition
  before and after, inside the migration's transaction: columns (type,
  NOT NULL, default, position, collation, generated), every index
  (columns, order, collation, uniqueness, WHERE), table UNIQUE/PRIMARY
  KEY, foreign keys (all columns, ON UPDATE/DELETE, MATCH), CHECK
  expressions, triggers and table options. The migration fails with a
  `CHT-1420` error and rolls back unless the only difference is what
  the operation changes on the altered column (its type, NOT NULL,
  default or single-column UNIQUE). It is also refused, and rolled
  back, when another table (or the table itself) has a foreign key to
  the table, or the table uses AUTOINCREMENT (a rebuild resets
  `sqlite_sequence`); that check runs inside the rebuild, after the
  rows are copied to the new table, so on a large table the copy runs
  first. Refused before any SQL runs: an alter after an earlier
  operation in the same migration that touched the table, or after raw
  `ctx.execute` SQL that names it anywhere (string literals included)
  or touches `sqlite_master`/`sqlite_schema`/`writable_schema` (Oxyde
  would rebuild from the state before it; split the migration, e.g. a
  backfill UPDATE in one and the NOT NULL alter in the next), and a
  composite primary key (Oxyde cannot express one). Not compared:
  CHECK constraint names. In
  practice most tables with foreign keys are refused today, because
  0017 left most foreign keys out of the record (the sweep
  test in `tests/test_oxyde_fixes_sqlite_rebuild.py` tries every table).
  `makemigrations` does not warn about any of this: the refusal comes
  only when the migration is applied, so apply a generated alter to a
  copy of a real database before you merge it. Hand-write what is
  refused, and every foreign-key change: Oxyde cannot ADD/DROP a
  FOREIGN KEY there.
- **Changing a table other tables reference** (the refusal above). Do
  not rebuild it: `PRAGMA foreign_keys = OFF` is a no-op inside the
  migration's transaction, and `PRAGMA defer_foreign_keys` defers only
  the violation checks, not the ON DELETE actions, so the DROP still
  cascades. Edit the table's stored CREATE TABLE text in place under
  `PRAGMA writable_schema`, as 0019, 0020 and 0056 do: read the current
  text before the transaction, rewrite only the column's definition,
  guard each UPDATE of `sqlite_schema` on the exact text it was computed
  from, then fail the transaction through a CHECK-constrained temp
  table unless the result is what you meant and `PRAGMA quick_check`
  is clean, and record the change for the replay in a `collect`-mode
  branch. Copy their helpers, do not import them. This is safe only for
  changes that leave the stored rows valid as they are (SQLite's
  "otheralter" procedure: a foreign key or its ON DELETE, removing a
  CHECK or NOT NULL, a default); a change that must rewrite rows (a
  type conversion, a NOT NULL on a column that holds NULLs) on a
  referenced table has no safe path in a migration yet.
- `oxyde sqlmigrate` cannot render a state-only migration (it has no
  SQL), nor any `alter_column` (it exits 1 with `missing field
  'old_field'`); review those by reading them. What an alter runs is
  the patched rebuild above, so try it on a copy of a real database.

### How a database comes to exist

- **`chaotic system install` / `upgrade`** run `oxyde migrate` before starting the service; a hand-run `oxyde migrate` (above) does the same. These are the only paths that migrate an *existing* database.
- **A brand-new, empty database** (no tables, or only an empty `oxyde_migrations` table left by an interrupted first start; e.g. uvicorn pointed at a fresh `DATABASE_URL`) gets the whole migration chain applied at startup by `bootstrap_if_empty()` in the app lifespan (CHT-1195). That is the one case where migrating at startup cannot lose anything. It is not serialised: start one process first, a second starter against the same empty file fails loudly rather than corrupting it.
- **An existing database that is behind the code** is never migrated at startup: `verify_migrations_current()` refuses to serve it until an operator runs `oxyde migrate` (CHT-1318; the CHT-1317 incident is why). A database with tables but no `oxyde_migrations` table (hand-built, or the test harness) is served as is.

### Important Notes

- **Always backup before migrations**: `chaotic system backup` (WAL-safe: it snapshots through SQLite's online backup API, so it is consistent even against a running server). A bare `cp chaotic.db` is not — committed rows can still be in `chaotic.db-wal`; if you must copy by hand, use `sqlite3 chaotic.db ".backup chaotic.backup.db"` (CHT-1207).
- Review generated migrations with `oxyde sqlmigrate <name>` before applying (not possible for a state-only migration or an `alter_column`: see above)
- Check migration status with `oxyde showmigrations`
- When pointing Oxyde at a non-default DB (e.g. the production data dir), export `DATABASE_URL` first — `oxyde_config.py` honors it.
