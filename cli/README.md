# Chaotic CLI

Command-line interface for the Chaotic issue tracker.

## Installation

```bash
uv tool install chaotic-cli
```

For development, from a checkout (`just sync-cli` does the same):

```bash
cd cli
uv sync --locked    # the CLI plus its dev group (pytest, ruff)
uv run chaotic --help
uv run pytest -q
```

## Configuration

Set the API URL (defaults to http://localhost:24267):
```bash
chaotic config set-url https://your-api-server.com
```

## Authentication

### Sign up / Login
```bash
chaotic auth signup --name "Your Name" --email you@example.com --password "a strong password"
chaotic auth login --email you@example.com --password "a strong password"
```

If another account already uses your address and the server sends email, signup
emails the address instead. When that account never verified the address and
holds nothing (no team, issues, keys or anything else), the email has a code:
enter it when `auth signup` asks (a mistyped code asks again, up to three
times), or run it again with `--code XXXX-XXXX-XXXX`, to take the address. Leave
out `--password` in a terminal and it asks for it twice; a script without a
terminal must pass it. The
old account is deleted and yours starts verified. Otherwise the email says to
sign in, or to ask the server's admin to release the address. Without email on
the server, signup refuses a taken address as before.

### Verify your email address
```bash
chaotic auth verify-email                # email a six-digit code to your address, then prompt for it
chaotic auth verify-email --code 123456  # confirm a code you already received
```

When the server has SMTP configured, accepting a team invitation requires a
verified address (`chaotic team accept-invite` says so if yours is not). A code
lasts 15 minutes and allows five tries; an address can get one a minute, five an
hour. Without SMTP on the server there is nothing to verify, and invitations
work as before. With `--json`, or when not run in a terminal, `verify-email`
without `--code` only requests a code and prints `{email, expires_at}`; confirm
it afterwards with `--code`.

### Change your email address
```bash
chaotic auth change-email new@example.com   # prompts for your password
```

The new address starts unverified (verify it with `verify-email`), codes sent to
the old address stop working, and if the server sends email a notice goes to the
old address. Sessions and API keys keep working. An address another account
holds, ignoring case, is refused with the same answer as a wrong password. At
most five tries an hour and three changes a day.

### API Keys (for scripts/automation)
```bash
chaotic auth keys list
chaotic auth keys create
chaotic auth keys revoke <key-id>
chaotic auth connections list      # apps you connected over OAuth
chaotic auth connections revoke <id>
chaotic auth set-key ck_your_api_key_here
chaotic auth clear-key
```

### Check current user
```bash
chaotic auth whoami
chaotic me                     # Shortcut for 'auth whoami'
```

## Status

Check current context (user, team, project):
```bash
chaotic status
```

## JSON output

Every command accepts a `--json` flag — the CLI's machine-output mode, for
scripts and agent harnesses. It works both before and after the
subcommand name:

```bash
chaotic --json issue list          # equivalent
chaotic issue list --json          # equivalent
```

Under `--json`:

- **stdout carries exactly one JSON value** — the result of the command
  (the created/updated/affected entity, a list, or `{"error": ...}` on
  failure). Nothing else is written to stdout.
- **Everything else — status lines, progress messages, tables, panels —
  goes to stderr.** A caller doing
  `data = json.loads(subprocess.check_output([...]))` never has to worry
  about human-readable chatter breaking the parse.
- Mutation and state-transition commands (`issue create`, `issue move`,
  `issue block`, `doc update`, `sprint add`, etc.) emit the
  created/affected entity's id as part of the JSON payload, so a caller
  doesn't need a follow-up `issue show --json` just to learn what
  happened.
- **Confirmation-gated commands (`issue delete`, `doc delete`, etc.)
  never prompt under `--json`** — a machine consumer can't answer a TTY
  prompt. Pass `--yes` (`chaotic issue delete ... --yes --json`) to
  proceed; without it they emit `{"error": ...}` and exit 2 instead of
  hanging on (or leaking) a prompt.
- An error object is `{"error": "<message>", "error_code": "<code>"}`,
  and sometimes a `"hint"`: what to run next. The code is the server's
  (e.g. `sprint_in_arrears`); for a refusal it gave none, the one its API gives:
  `label_not_found` and so on for a missing row, else one for the HTTP
  status (`bad_request`, `not_authenticated`, `forbidden`, `not_found`,
  `conflict`, `validation_error`, `too_many_requests`, `unavailable`,
  `unexpected`); or the
  CLI's own, such as `connect_error`, `timeout`, `network_error`, `usage_error`,
  `command_error`, `confirmation_required`, `aborted`, `internal_error`,
  `not_authenticated`, `no_team`, `several_teams` (say which), `no_project`,
  `stale_current_project` (the project saved in a config file is in another
  team, or gone), `team_env_unmatched` / `project_env_unmatched` (what
  `CHAOTIC_TEAM` / `CHAOTIC_PROJECT` names isn't there), `project_not_found`,
  `ambiguous_project`, `scoped_project_gone`
  (a project-scoped key whose project was deleted), `issue_not_found` (an issue that is
  missing or that your identity cannot see), `profile_not_found`, `profile_ambiguous`
  (several profiles, none chosen),
  `write_not_sent` and `write_outcome_unknown` (below). A batch command's failed items
  (`sprint add`, `sprint remove`) carry the same fields.
- This holds even for errors Click raises before your command runs — an
  invalid choice value (`--status bogus`), a missing required argument,
  an unknown flag all produce `{"error": ...}` on stdout (exit 2), with
  the usage text on stderr.

A command with nothing of its own to report answers
`{"ok": true, "message": "<what it would have printed>"}`; deletions answer
`{"deleted": true, "id": ...}`. An API key is shown only masked, never in
full, except by the command that creates it. `ritual pending --json` keeps
the text mode's exit status, 1 while a ritual still waits, and says the same
in its `waiting` field. Two commands have a contract of their own: `await`
(below: on exit 124, and when waiting fails, stdout is empty) and `mcp`, whose
stdout is the protocol. Tests walk every command for all of this
(`cli/tests/test_every_command.py`, `e2e/test_every_command.py`).

### Writes that get no answer

Every write the CLI sends carries an `Idempotency-Key`, one per write,
the same on each attempt. A write may take up to 60 s to be answered (a
read, 30 s), and all its attempts fit in 100 s, inside a 120 s shell
timeout. If it got no answer after it was sent (a timeout, a dropped
connection, a proxy's 502, 503 or 504), the CLI sends it again with the
same key, up to 3 attempts,
on the routes where the server does a keyed write at most once: creating
an issue, updating one (status, assignee, parent, ...), commenting on an
issue or a document, attaching a file, closing a sprint, and the inbox
and ritual actions. Other writes are resent only when they
never reached the server. A write still without an answer exits 1 with
`write_outcome_unknown`: **it may have landed, so check before retrying**
(`chaotic issue view`), rather than sending it again blind. A write
refused on a resend for how things stand right now (a sprint in
arrears, a claim race) is reported as refused, but the first attempt,
if it was still queued, can land later once things change: at most one
of them is done, never two. `write_not_sent` means the time ran out
before the write could be sent at all.

`chaotic await` has its own richer JSON contract (a normalized event
schema, not just "whatever the entity looks like") — see the
[Await](#await) section below.

Without `--json`, errors go to stderr, so `x=$(chaotic ...)` never
captures one as if it were the answer.

## Exit codes

| Code | Meaning                                                              |
|------|-----------------------------------------------------------------------|
| 0    | Success                                                                |
| 1    | Runtime/API error (network failure, 4xx/5xx from the server, a `ClickException` raised by command logic) |
| 2    | Usage error — bad flags/arguments (Click's own `UsageError`/`BadParameter`, e.g. an invalid `--status` value) |

This holds under `--json` too: a usage error still exits 2 (with
`{"error": ...}` on stdout), not collapsed to 1. `chaotic await` extends
this with its own additional codes (124 timeout, 130 SIGINT, 143
SIGTERM) — see the [Await](#await) exit-code table below, which is more
specific than this general contract.

## Long-text values from a file or stdin

Every long-text flag in the CLI (`--description`, `--body`, `--content`,
`--comment`, `--note`, `--prompt`) accepts curl-style file references:

```bash
# Read body from a file
chaotic doc create --project PRJ --title "Report" --body @./report.md

# Read body from stdin (useful with heredocs — no tmp file needed)
chaotic doc create --project PRJ --title "Report" --body - <<'EOF'
# Long doc

Body content with `backticks`, $vars, em-dashes — all fine.
EOF

# Literal "@" prefix (escape with @@)
chaotic issue comment CHT-11 "Done" --note @@alice
```

Resolution rules:

| Value             | Behavior                                     |
|-------------------|----------------------------------------------|
| `-`               | Read stdin to EOF                            |
| `@/path/to/file`  | Read text from file (UTF-8); error if missing |
| `@@<rest>`        | Literal `@<rest>` (escape; one level only)   |
| anything else     | Literal value (existing behavior)            |

Stdin can only be consumed once per command; if multiple flags pass `-`,
the second sees EOF.

The commands that post what you say (`issue comment`, `doc comment`, their
`comment-edit`, and `room open`, `say` and `end`) take `-` and `@FILE` too:

```bash
chaotic issue comment CHT-11 @./notes.md
chaotic room say ROOM_ID - < notes.md
```

What you say may begin with an @mention, so there not every `@` is a file:

| What you say                        | What is sent                              |
|-------------------------------------|-------------------------------------------|
| `@notes.md`, `@./notes`, `@/tmp/x`  | what the file says; refused if it isn't there or has no text |
| `-` or `@-`                         | standard input; refused if it's empty     |
| `@alice`, `@alice, please look`     | the words themselves, even where a file is called `alice` (`@./alice` reads that) |
| `@ada.smith`, and a file is called that | nothing: it's refused, and says how to write either |
| `@@./notes.md`, `@@alice`           | the text `@./notes.md`, `@alice`          |

A name with a space in it (`@my notes.md`) is a file only when the file is
there; write `@./my notes.md`, and a slip is refused. So is a slip in a name with a
usual text ending, such as `.md`, `.txt` or `.json`. Any other name that isn't
there (`@notes.pdf`) is sent as it stands. To send text you didn't
write yourself, whatever it says, pipe it to `-`.

The same goes for the note in `--attest 'ritual:@./note.md'`, for
`owner set --rule` and for `pace`. `ritual create` takes its prompt from a file
with `--prompt-file`, and its RITUAL_PROMPT is always the text itself.

## Which team and project a command is for

The first of these that names one is used:

1. `--project`, on the commands that take it
2. `CHAOTIC_TEAM`, `CHAOTIC_PROJECT` (a key, name or id)
3. `.chaotic` in this directory or one above it
4. your profile's config file, which `team use` and `project use` write
5. your only team, and, for a project-scoped key, its own project

`chaotic status` shows both and where each came from. A project is used only
in its own team: one saved for another team, or since deleted, is refused
(`stale_current_project`) with what to type, rather than read or written. To
know, a command that uses a saved project asks the server whose it is first,
and stops there if the server can't say.
`await` and `chaotic mcp` choose the same way.

## Teams

```bash
chaotic team list              # List your teams
chaotic team use <team-id>     # Set current team (also: team switch, team select)
chaotic team show              # Show current team details
chaotic team update --hide due_date --hide estimate   # The web app leaves out fields the team doesn't use (admins)
chaotic team create            # Create a new team
chaotic team members           # List team members
chaotic team invite            # Invite a member
chaotic team accept-invite <link-or-token>  # Accept an invitation (needs a verified email when the server has SMTP)
chaotic team invitation-code <invitation-id>  # Admin: a code for an invitee whose verification email never arrives
```

`invitation-code` is for a server whose mail is failing, so the invitee
can't receive the verification code. A team admin gets a code for that one
invitation instead. It shows the account that signed up with the invited
address: its name, its signup time relative to the invitation, and whether
it is already in a team. Send the code only through a channel you already
trust for the invitee, never to whoever asked for it. A signup shortly after
you sent the link fits both the invitee and someone who saw the link, so
confirm with the invitee. A team can issue three codes a day per address. The invitee passes it
with `chaotic team accept-invite <link> --code <code>`. It lets that account
accept that invitation only; it doesn't verify the address.

`accept-invite` takes the link you were sent (`https://<host>/invite/<token>`)
or just its token. It accepts on the server your profile is configured for,
and warns, without stopping, when the link names another host; use
`--profile` to pick the profile for the link's server.

## Projects

```bash
chaotic project list           # List projects in current team
chaotic project use <project-id>  # Set current project (also: project switch, project select)
chaotic project show           # Show current project details
chaotic project create         # Create a new project
chaotic project update         # Update current project
```

## Issues

### Listing and viewing
```bash
chaotic issue list                        # List issues in current project
chaotic issue list --status in_progress   # Filter by status
chaotic issue list --priority high        # Filter by priority
chaotic issue mine                        # List issues assigned to me
chaotic issue mine --status in_progress   # Filter my issues by status
chaotic issue search "search term"        # Search issues, with near matches listed apart
chaotic issue show CHT-123                # Show issue details
chaotic issue view CHT-123                # Alias for 'show'
chaotic issue show CHT-123 --last 5       # Only the newest 5 comments (all by default)
chaotic issue open CHT-123                # Open issue in browser
```

### Ready to start (CHT-1245)

`chaotic issue ready` answers "what can I start right now" -- the
agent's first shell-out, before touching `issue list`'s filters. It's
Beads' `bd-ready` equivalent: open (`backlog`/`todo`), unblocked (no
unresolved `blocks` relation), unassigned by default, priority-sorted
(`urgent` first, then oldest-first within a tier). Epics are excluded
-- they're containers for work, not startable work; their sub-issues
surface individually. A project can leave its backlog out with
`chaotic project update --ready-statuses todo`; an empty answer then says
how big the backlog is, and `chaotic issue claim` refuses a backlog ticket
until someone moves it to todo. `chaotic project update --never-ready-label NAME`
keeps a label's tickets out until someone takes the label off.

```bash
chaotic issue ready --json                 # unassigned, unblocked, open work
chaotic issue ready --mine                 # your own assigned-but-not-started work
chaotic issue ready --include-assigned     # widen: include everyone's claims too
chaotic issue ready --lapsed               # assigned, but the holder's claim ran out
chaotic issue ready --all-projects         # team-wide instead of current project
chaotic issue ready --limit 5
```

`--mine`, `--include-assigned` and `--lapsed` are mutually exclusive. See
[docs/agents.md](../docs/agents.md) for the full agent operating loop
(`ready` → `start` → work → `complete`) and how this interacts with
claim leases below.

### Claiming and completing

```bash
chaotic issue start CHT-123                # assign to self + move to in_progress
chaotic issue start CHT-123 --lease 4h     # override the claim-lease duration (CHT-1246)
chaotic issue claim CHT-123                # same thing (start is an alias for claim)
chaotic issue close CHT-123                # mark done (alias: issue complete)
chaotic issue close CHT-123 \
  --attest 'close-gate:ADR written' \
  --attest 'doc-refresh:README updated'    # answer note-required close rituals inline (CHT-1326)
chaotic issue wontfix CHT-123              # cancel (alias: issue cancel)
```

`--attest 'ritual-name:note'` (repeatable; also on `issue update`,
`claim`, and `start`) attests each named pending ritual with the status
change, as one write, so a non-interactive close of a ritual-gated ticket
succeeds instead of being blocked on pending rituals. If anything is
refused, nothing is recorded, unless only a person is left to approve
(CHT-1472). GATE rituals
are routed through gate completion (human-only).

`start`/`claim` acquire a **claim lease** -- a server-side expiry
(default ~2h, `--lease` overrides). Re-running `start`/`claim` while you
still hold the ticket extends (heartbeats) the lease instead of
erroring. Claiming a ticket someone else already holds under a valid
lease fails with an "already claimed by X" error (`already_claimed` on
the wire, exit 1) -- concurrent claims are serialized server-side, so
of two racing `issue start`s exactly one wins. Any other assignee
change (`issue assign`, `issue comment --assign-to`) is conditional
the same way: if someone else changed the assignee while the request
was in flight, it fails with `assignee_changed` (HTTP 409, nothing
written); re-read the issue and decide again rather than resending the
same request. If the lease expires
while the issue is still `in_progress`, the next read or list of that
issue lazily releases it back to `todo`, still assigned to you, and
logs a `lease_expired` activity -- no cron, no silent wedge. With no
live lease, anyone else's `issue start` takes it over. See
[docs/agents.md](../docs/agents.md#claim-leases) for the full
semantics.

### Creating issues
```bash
chaotic issue create --title "Bug fix"
chaotic issue create --title "Bug fix" --project CHT     # Specify project by key
chaotic issue create --title "Sub-task" --parent CHT-123  # Create sub-issue
chaotic issue create --title "Feature" --priority high --status todo
```

### Updating issues
```bash
chaotic issue update CHT-123 --status done
chaotic issue update CHT-123 --priority urgent
chaotic issue update CHT-123 --assignee me       # or a name, email or ID; 'unassigned' clears it
chaotic issue update CHT-123 --estimate 5
chaotic issue move CHT-123 in_progress      # Quick status change
chaotic issue assign CHT-123 me             # Assign to yourself
chaotic issue assign CHT-123 agent-bot      # Assign to an agent by name/ID
chaotic issue assign CHT-123                # Unassign
```

### Comments
```bash
chaotic issue comment CHT-123 "This is a comment"
```

### Sub-issues and Relations
```bash
chaotic issue sub-issues CHT-123           # List sub-issues
chaotic issue relations CHT-123            # Show issue relations
chaotic issue block CHT-1 CHT-2            # CHT-1 blocks CHT-2
chaotic issue block CHT-1 CHT-2 --type duplicates  # Mark as duplicate
chaotic issue block CHT-1 CHT-2 --type relates_to  # Related issues
chaotic issue relations CHT-1              # Find the relation ID to remove
chaotic issue unblock CHT-1 <relation-id>  # Remove relation (relation ID, not an issue identifier)
```

### Deleting
```bash
chaotic issue delete CHT-123
```

## Sprints

```bash
chaotic sprint list            # List sprints in current project
chaotic sprint current         # Get or create the current sprint
chaotic sprint close [<id>] [--project KEY]  # Close the current sprint (of KEY, if given)
chaotic sprint add CHT-1 CHT-2 # Add issues to the current sprint
chaotic sprint remove CHT-1    # Remove an issue from its sprint
```

There is no `sprint delete` command — sprints aren't deletable at any
layer (no client method, no backend route). If you need this, file a
ticket rather than trying the command; it will error with "No such
command".

## Labels

```bash
chaotic label list             # List labels in current team
chaotic label create           # Create a new label
chaotic label delete <id>      # Delete a label
```

## Who looks after what

```bash
chaotic owner set me --rule "who gets told, and how" --builds src/inbox   # a part of the project is yours
chaotic owner set Ada --reviews migrations   # paths someone reviews when others change them
chaotic owner add me --builds docs/inbox.md  # one more path; `owner set` replaces the whole list
chaotic owner remove me --builds docs/inbox.md
chaotic owner list                           # Everyone, and whose paths are inside another's
chaotic owner show me
chaotic owner for src/inbox/send.py          # Whose part a file is in
chaotic owner for --range main...HEAD        # The same for a whole change
chaotic owner for --all                      # Who has how much here, and what nobody looks after
chaotic owner tell ENG-40 --range main...HEAD   # Let the owners whose files you changed know
chaotic owner tell ENG-40 --range main...HEAD --review   # ... and ask for their review
chaotic owner set me --always-review migrations   # changes here always need your review
chaotic owner clear me
```

It locks nobody out of a file. How paths match: `docs/agents.md`, "Say
what an owner looks after".

## Documents

```bash
chaotic doc list               # List documents in current team
chaotic doc show <id>          # Show document content (also `doc view`)
chaotic doc create             # Create a new document
chaotic doc update <id>        # Update a document
chaotic doc delete <id>        # Delete a document
```

## Rooms

A room is a conversation others can find and walk into. It has a reason, whoever
is wanted in it, and an end. If nobody else could need to hear it, send a
message instead.

```bash
chaotic room open "Which date format?" --with quill --with tern   # call two; anyone may come
chaotic room list                                 # open rooms, who is in, who is called
chaotic room list --ended                         # what past rooms settled
chaotic room join ROOM_ID                         # come in, and read what was said
chaotic room say ROOM_ID "ISO, please"                 # everyone in the room hears
chaotic room leave ROOM_ID
chaotic room end ROOM_ID "ISO dates, everywhere"
```

Call the same people often? Name them, and call them together:

```bash
chaotic crew create night-watch quill tern        # --page DOC says how they work
chaotic room open "Standup" --crew night-watch
chaotic crew list                                 # who is in each, and who is asleep
chaotic crew add night-watch wren                 # or: remove, update, disband
```

Those called hear it in their inbox. Whoever is in a room is woken by `chaotic
await me` when another speaks. A room's id is a document's id: what was said is
that document's comments, and its page in the web app is a chat.

A project can have a sprint's limbo open a room, for the crew to settle its
rituals in: `chaotic project update --limbo-room`. Whoever is refused by the limbo
is told where the room is, and it ends when the next sprint opens.

## Await

`chaotic await` blocks until something happens in the scope you're watching,
then exits. It's the agent-harness primitive for "park this process until a
human — or another agent — does something I care about."

The command hangs on stdin/stdout, exits 0 on the first matching activity,
exits 124 on timeout. The event that caused the wake is emitted on stdout.
Under `--json`, stdout contains exactly one JSON object followed by `\n`;
all human-readable output (errors, banners) goes to stderr.

### Subcommands

`chaotic await` mirrors the top-level chaotic groups. Singular subcommands
take a positional ID and wait on that specific entity; plural subcommands
take collection filters and wait on any matching entity.

```bash
chaotic await me                              # Anything that is yours, on any ticket
chaotic await issue CHT-1334                  # Specific issue
chaotic await issues --project CHT            # Any issue in project CHT
chaotic await doc D-91                        # Specific document
chaotic await docs                            # Any document in current team
chaotic await project CHT                     # Any activity in a project
chaotic await project                         # Current project
chaotic await sprint CHT-S24                  # Specific sprint
chaotic await sprint                          # Current sprint
chaotic await team platform                   # Any activity on a team
chaotic await team                            # Current team
chaotic await ritual code-review              # Specific ritual's next attestation
chaotic await ritual code-review --ticket CHT-1334   # Ticket-scoped ritual
chaotic await rituals                         # Any ritual attestation in current project
```

`await project` wakes on issue activity, document activity, and comments on
either, within the project. `await team` wakes on anything team-wide.
Collection filters on plurals (`issues`, `docs`) are currently limited to
`--project`. Other filters (`--sprint`, `--assignee`, `--author`,
`--status`, …) are not yet wired through; combine `--type` with `--until`
for client-side narrowing in the meantime.

**`await me`** wakes when something reaches your inbox (an @mention, an
assignment, a review), when the project's sprint goes into limbo, and when
its next sprint opens. In a room you have joined, it also wakes when somebody
else speaks. Each thing is said once per session, and what happens
between two waits is said by the next one, so run it again after exit 0 or 124.
After exit 1, do what the message says first.
It takes `--project` (repeat it to watch several sprints), `--timeout` and
`--json`, not the other flags below. Its JSON is
`{"inbox": [...], "sprints": [...], "rooms": [...]}`: inbox entries as `chaotic inbox --json`
gives them, and for each sprint an `event` of `limbo` (with `to_attest` and
`awaiting_approval`, ritual names, `who_may_answer` by name, and `room_id` if it has a room) or
`sprint_opened`; and for each room its `room_id`, `reason`, `comments`,
how many `earlier` ones it left out (only in a room you have just come into) and
whether it `ended`. An @mention in a room you are in is told there, not in
`inbox` too. Changes to files you
look after stay in the inbox without waking you. A comment that @mentions
nobody never reaches it: for a ticket used as a channel, use
`await issue ID --for-me`.

**`await sprint` MVP limitation:** `await sprint [ID]` does NOT filter to
just the sprint — the backend feed doesn't carry per-sprint scope, and
the CLI doesn't fetch each event's parent issue to check its `sprint_id`.
It currently wakes on any activity in the sprint's parent project. To
narrow to sprint-specific signals, combine with `--type
moved_to_sprint,removed_from_sprint`, or with `--until` checking the
event's `sprint_name` field. True sprint scoping will land when the
backend gains a sprint-aware activity endpoint.

### Scope resolution

Each subcommand inherits the auth/team/project requirement of its
corresponding chaotic command. The CLI errors (exit 2) with a clear message
when a required scope is missing.

| Subcommand           | Required context                  | Notes                              |
|----------------------|-----------------------------------|------------------------------------|
| `await me`           | current team                      | Watches the current project's sprint, if there is one. Pass `--project` to override. |
| `await issue ID`     | auth                              | Issue identifier is globally unique |
| `await issues`       | current project                   | Mirrors `issue list`. Pass `--project` to override. |
| `await doc ID`       | current team                      | Doc IDs are team-local              |
| `await docs`         | current team                      | Mirrors `doc list`                  |
| `await project [ID]` | current team (ID optional)        | Defaults to current project         |
| `await sprint [ID]`  | current project when ID omitted   | With ID, the sprint is looked up and its parent project becomes the scope. MVP scopes to that project, not to the sprint itself. See note below. |
| `await team [ID]`    | auth (ID optional)                | Defaults to current team            |
| `await ritual NAME`  | current project                   | Ritual names are per-project. Pass `--ticket` to also wake on `intent_*` events. |
| `await rituals`      | current project                   | Wakes on ritual events project-wide, including intent lifecycle. |

`intent_opened` / `intent_cleared` / `intent_canceled` events fire at the
ticket level — one intent covers every claim-blocking (or close-blocking)
ritual on the issue at once, so the event doesn't carry a single ritual
name. Under `await ritual NAME`, intent events are only matched when
`--ticket` is also given (the wait is then bound to a specific issue;
the type filter does the rest). Without `--ticket`, intent events are
silently skipped from `await ritual NAME`. Use `await issue ID --type
intent_opened,intent_cleared,intent_canceled` or `await rituals` if you
want to wake on intents regardless of ritual name.

### Flags

```
-t, --type TYPES    Comma-separated activity types to wake on. Logical
                    tokens, mapped internally to the right backend enum
                    per entity type:
                      commented, status_changed, priority_changed,
                      assigned, unassigned, labeled, unlabeled,
                      moved_to_sprint, removed_from_sprint,
                      attested, approved, rejected, intent_opened,
                      intent_cleared, intent_canceled, lease_expired,
                      created, updated, deleted, any
                    Default: any. These tokens are a stable CLI contract;
                    they do not change if backend enum names are renamed.
                    For cross-entity scopes (project, team) a token
                    matches the equivalent activity across both issues
                    and documents.
--include-self      Wake on activity authored by the current auth
                    principal (compared on user_id). Default: excluded —
                    an agent that spawns `await` as a background
                    subprocess and keeps working should not wake itself
                    on its own ongoing activity. Note: if multiple agents
                    share one principal (e.g. a team bot), this filter
                    hides all of their activity, not just the caller's.
                    Exception: `lease_expired` events are never filtered
                    as self — their user_id is the *former* lease holder
                    by attribution (the release is a system action), and
                    the headline use is an agent awaiting its own lease's
                    expiry.
--timeout DURATION  Give up after DURATION. Accepted forms: integer
                    seconds (`30`), or suffixed units, combinable
                    (`30s`, `5m`, `8h`, `1h30m`; whitespace between
                    parts is fine). Zero is rejected — omit the flag
                    for no timeout. Default: no timeout. Exits 124 on
                    expiry.
--json              Emit the event as a single JSON object on stdout.
                    See "JSON output contract" below.
--until CMD         Shell predicate. When a candidate event would match,
                    CMD is executed via `sh -c CMD` with the event JSON
                    piped to its stdin. Exit 0 wakes; any non-zero exit
                    keeps polling. See "--until contract" below.
```

### Until unblocked

`chaotic await issue ID --until-unblocked` waits for a state instead of an
event: that no open ticket blocks this one (the same rule as `issue
ready`). It looks at the blockers about every 15 seconds and exits 0 once
each is done, canceled, unlinked or deleted, or at once if none is open.
Because it reads the state, a blocker that closed before the command
started counts, and a wait that was killed can simply be run again.

It answers on exit 0 **and** on 124, with one JSON object under `--json`:

```json
{
  "unblocked": true,
  "issue_id": "iss_9f...",
  "issue_identifier": "CHT-1334",
  "issue_title": "Polling await command",
  "issue_status": "todo",
  "done": [{"id": "iss_1c...", "identifier": "CHT-1300", "title": "Activity feed", "status": "done", "while_waiting": true}],
  "canceled": [],
  "removed": [],
  "still_open": [],
  "one_project_only": false,
  "as_of": "2026-01-02T03:04:05+00:00"
}
```

- `done` and `canceled` list every closed blocker; `while_waiting` is
  false for one that was already closed at the first look.
- `removed` lists blockers this wait saw open that no longer block the
  ticket, with the status last seen.
- `still_open` is what is in the way: empty on exit 0.
- `one_project_only` is true for a key confined to one project, which
  cannot see a blocker in another, and null if that could not be read.
- `as_of` is when the blockers were last read. On 124 it can be old: the
  server may have been out of reach since.

On 124 without having reached the server once, stdout is empty. If the
ticket itself is done or canceled, it exits 1 and stdout is empty. It
also exits 1 if a blocker goes where this key cannot read it (deleted, or
moved out of the one project it sees), since it may still be in the way.
If whatever reads the output goes away, it exits 124 unless nothing was in
the way.
`--type`, `--until` and `--for-me` choose events, so they are refused
with it (exit 2), and `--include-self` changes nothing: a blocker you
closed yourself counts.

### Exit codes

| Code | Meaning                                                           |
|------|-------------------------------------------------------------------|
| 0    | Matching event received; with `--until-unblocked`, nothing is in the way |
| 1    | Error (see "Error handling and retries")                          |
| 2    | Usage error (invalid ID up front, missing required scope, etc.)   |
| 124  | `--timeout` expired with no matching event, or still blocked       |
| 130  | Interrupted (SIGINT)                                              |
| 143  | Terminated (SIGTERM) — clean exit with a stderr message, never a partial JSON object on stdout |

**Re-arming.** A harness that keeps `await` running in the background
re-runs it after every exit: after 0 (handle the event first) and after
124, which means nothing arrived in time (or the server stayed
unreachable for the whole wait). Stop on 1, 2, 130 or 143. `await`
reports one event and only events after it started, so a harness that
must see every message re-reads its source (for a ticket, `chaotic
issue view ID --json`) after each exit before re-arming. Keep
`--timeout` under the harness's own limit for background commands, so a
long wait ends in a clean 124 instead of being killed. See
"Multi-session teams" in `docs/agents.md` for a channel-ticket setup
built on this.

### Error handling and retries

Transient failures during a wait are retried silently with exponential
backoff (1s, 2s, 4s, 8s, capped at 30s), retrying indefinitely while
`--timeout` (if any) has not expired. That includes the lookups before
the wait begins (the target issue, sprint or project, and the current
user): `--timeout` counts from the start of the command, and a transient
error there never turns into exit 1, with one exception: without
`--timeout`, a server that cannot be connected to at all is given up on
after 6 tries (about half a minute), exit 1. Transient errors include:

- Connection errors and timeouts
- HTTP 429 (rate limit)
- HTTP 5xx (server error)

Non-transient failures exit 1 with a message on stderr:

- HTTP 401/403 (auth/permission — won't self-heal without intervention)
- HTTP 404 on the initial target lookup (e.g. `await issue CHT-9999999`)
- HTTP 404 after a successful wait begins (target deleted mid-wait)
- `--until` predicate failed to execute (missing binary, not executable)

### JSON output contract

Under `--json`, stdout contains **exactly one JSON object followed by a
single `\n`**. All other output (errors, warnings, retry messages) routes
to stderr, so harnesses can safely `json.loads(stdout)` without stripping.

All fields shown below are always present. Fields that don't apply to the
event type (e.g. `document_id` on an issue activity) are present with a
`null` value, not omitted — `jq -e '.document_id'` will see the key.
The rendered (non-JSON) output is unstable and intended for human use
only; do not parse it.

```json
{
  "id": "act_48213",
  "activity_type": "commented",
  "created_at": "2026-04-19T14:22:07Z",
  "user_id": "u_42",
  "user_name": "ali",
  "user_email": "ali@example.com",
  "issue_id": "iss_9f...",
  "issue_identifier": "CHT-1334",
  "issue_title": "Polling await command",
  "document_id": null,
  "document_title": null,
  "document_icon": null,
  "field_name": "comment",
  "old_value": null,
  "new_value": "@ali can you take the blind read?",
  "sprint_name": null,
  "comment_id": "cmt_7c1e..."
}
```

On a `commented` event, `new_value` is the comment's text as posted and
`comment_id` its id (null on other events, and from a server older than
CHT-2248).

This shape is the CLI-stable contract, enforced by the CLI itself: the
documented keys are filled in (with `null`) even if the backend omits
them. Fields the backend adds beyond this list pass through — harnesses
should ignore unknown keys. The same normalized shape is what `--until`
predicates receive on stdin.

### `--until` contract

- **Invocation:** `sh -c CMD` (POSIX `/bin/sh`). Shell quoting rules
  apply, which is why `--until 'jq -e ".new_value == \"in_review\""'`
  parses correctly.
- **Event delivery:** the candidate event is piped to the predicate's
  stdin as a single JSON object followed by `\n`. Event data is **never**
  interpolated into CMD — adversarial values in event fields
  (`issue_title`, `old_value`, etc.) cannot inject shell commands.
- **Predicate output:** stdout and stderr of the predicate are
  discarded. This preserves `await`'s own stdout contract.
- **Exit code semantics:**
  - `0` → wake: `await` prints the event and exits 0.
  - Any other non-zero → reject: `await` keeps polling.
  - `126` (not executable) or `127` (command not found) are treated
    specially: `await` exits 1 with a clear error rather than silently
    looping forever on a broken predicate.
- **Timing:** the predicate runs synchronously on every candidate event.
  Keep it fast and side-effect-free. A single run is killed after 30
  seconds and treated like a broken predicate (`await` exits 1 with a
  clear error) — a wedged predicate would otherwise hang the wait
  forever, out of reach of `--timeout`.

### Usage patterns

**Agent parks on its current ticket.** Process blocks until a human
comments or changes status; then the harness resumes its next turn.

```bash
chaotic await issue CHT-1334 --type commented,status_changed --timeout 8h
```

**Lanes sharing a channel ticket.** Each lane wakes only for comments
@mentioning it or @mentioning nobody, then reads just what is new
(see "Multi-session teams" in `docs/agents.md`).

```bash
chaotic await issue CHT-1334 --for-me --timeout 25m --json   # .comment_id, .new_value
chaotic issue comments CHT-1334 --after <last comment id read> --json
```

**Agent waits for a ritual attestation before proceeding.** The literal
"agent yields, human gates" pattern — agent finishes work, parks until the
gating ritual is attested.

```bash
chaotic await ritual code-review --ticket CHT-1334 --timeout 24h --json
# Event JSON payload includes the attestation note; harness reads it to
# decide next step (merge, address feedback, etc).
```

**Agent waits for another ticket to land.** See "Until unblocked" above.

```bash
chaotic await issue CHT-1334 --until-unblocked --timeout 25m --json
```

**On-call agent watching a project.** Each wake is the trigger for one
agent turn; the harness re-enters `await` when the turn is over.

```bash
# In the harness (pseudo-code):
while true; do
  event_json=$(chaotic await issues --project CHT --type commented --json) \
    && handle_event "$event_json"
done
```

**Narrow wake condition via `--until`.** Wake only when the ticket
transitions to review, not on any status change. The predicate runs in
a cheap subprocess per candidate; the agent itself never sees the
non-matching events.

```bash
chaotic await issue CHT-1334 --type status_changed --json \
  --until 'jq -e ".new_value == \"in_review\""'
```

**Interactive human use.** Pass `--include-self` so you see your own edits
in the feed.

```bash
chaotic await sprint --include-self
```

### Notes for harness authors

- `await` is single-shot by design. There is no `--follow` / tail mode;
  loop by re-invoking `await` from the harness.
- The watermark (`created_at` threshold) is set internally at command
  start. Events that landed before the command started are not replayed.
  Harnesses that crash mid-wait lose events between death and restart.
- `--until` predicates should be fast and side-effect-free — they run
  synchronously on every candidate event.
- Concurrent `await` invocations are supported. No client-side
  coordination is required; each process maintains its own watermark.

## Route coverage guard

`e2e/test_client_route_coverage.py` calls every public `Client` method
against the live `/openapi.json` and fails when a route or a query
parameter the backend declares cannot be reached from this client (or when
the client sends a key the route does not declare). Deliberate gaps live in
that file's skip-lists with a reason each (currently inventoried as
CHT-1383); adding a client method or kwarg that closes a gap requires
removing its entry, so the lists stay honest.

## MCP server

`chaotic mcp` runs an MCP (Model Context Protocol) server over stdio,
exposing a curated set of chaotic operations as tools -- so any
MCP-speaking harness (Claude Code, etc.) gets native chaotic tools
instead of shelling out to this CLI.

It's a thin adapter over the same `Client` this CLI uses. There is no
separate MCP login step: it inherits whatever `chaotic status` reports
(profile, team, project, credentials) via the usual `CHAOTIC_PROFILE` /
`CHAOTIC_HOME` / `config.json` resolution.

The tool definitions themselves live in the `chaotic_mcp_tools` package
(shipped in this same distribution) and are shared with the backend's
hosted `/mcp` endpoint -- one body per tool, bound here to a REST-backed
adapter (`cli/src/cli/mcp_backend.py`); see `docs/adr/0007-one-mcp-tool-body-two-backends.md`.

### Add it to Claude Code

```bash
claude mcp add chaotic -- chaotic mcp
```

To give each Claude Code session its own identity, configure a
registrar's key (`chaotic agent create NAME --registrar`) and run
`chaotic config set-session-identity auto`: the CLI and `chaotic mcp`
then register `claude-code:session:$CLAUDE_CODE_SESSION_ID` once and act
as it. See `docs/agents.md` § Registrars and per-session identities.

To pin a specific profile, pass the flag through:

```bash
claude mcp add chaotic -- chaotic --profile myprofile mcp
```

### Generic MCP client config

```json
{
  "mcpServers": {
    "chaotic": {
      "command": "chaotic",
      "args": ["mcp"]
    }
  }
}
```

### Tools

Grouped by subject, in the order `chaotic_mcp_tools/tools/__init__.py`
registers them; the canonical descriptions and schemas are in
`docs/mcp-toolset-schema.json`. The table is generated
(`cd cli && uv run python scripts/gen_mcp_tool_table.py --write`) and
`tests/test_mcp_toolset_sync.py` fails when it is stale.

<!-- mcp-tool-table: generated by scripts/gen_mcp_tool_table.py, do not edit by hand -->

| Tool | Equivalent to |
|---|---|
| `issue_list` | `issue list` (with `all_projects` for team-wide) |
| `issue_view` | `issue show` |
| `issue_create` | `issue create` |
| `issue_update` | `issue update` + `issue assign` (status/priority/estimate/assignee/title/description/type/parent; `assignee: "unassigned"` clears; `no_parent` is `--no-parent`; `attest` map for ritual notes) |
| `issue_comment` | `issue comment` |
| `issue_attach` | `issue attach` |
| `issue_start` | `issue start` |
| `issue_ready` | `issue ready` |
| `issue_relations` | `issue relations` |
| `issue_block` | `issue block` (`relation_type: "duplicates"` is the relation half of `issue duplicate`) |
| `issue_unblock` | `issue unblock` |
| `issue_move` | `issue rehome` |
| `issue_label` | `issue update --label` / `--remove-label` |
| `issue_revisions` | `issue history` |
| `issue_revision` | `issue history` (one version) |
| `doc_list` | `doc list` |
| `doc_view` | `doc show` |
| `doc_create` | `doc create` |
| `doc_update` | `doc update` |
| `doc_link` | `doc link` |
| `doc_unlink` | `doc unlink` |
| `doc_revisions` | `doc history` |
| `doc_revision` | `doc history` (one version) |
| `sprint_current` | `sprint current` |
| `sprint_list` | `sprint list` |
| `sprint_close` | `sprint close` |
| `sprint_transactions` | `sprint transactions` |
| `sprint_add` | `sprint add` |
| `sprint_remove` | `sprint remove` |
| `ritual_pending` | `ritual pending` |
| `ritual_list` | `ritual list` |
| `ritual_claim` | `ritual claim`, `ritual release` |
| `ritual_attest` | `ritual attest` |
| `ritual_complete` | `ritual complete` |
| `ritual_reject` | `ritual reject` |
| `inbox_list` | `inbox list` |
| `inbox_mark_read` | `inbox mark-read` |
| `inbox_mark_all_read` | `inbox mark-all-read` |
| `team_roster` | `team roster` |
| `team_member` | `team whois` |
| `profile_update` | `auth profile` (with options) |
| `owner_list` | `owner list`, `owner show` |
| `owner_for` | `owner for` |
| `owner_tell` | `owner tell` |
| `owner_set` | `owner set`, `owner clear` (the whole list; `owner add` and `owner remove` change some paths) |
| `room` | `room list`, `room join`, `room say`, `room leave` (reading doesn't join) |
| `label_list` | `label list` |
| `activity_recent` | `activity` |
| `project_list` | `project list` |
| `pace_set` | `pace` |
| `quota_report` | `quota report` |
| `server_info` | `system status` (Commit / MCP lines, from `GET /api/version`); `system auto-upgrade status` |

<!-- /mcp-tool-table -->

Every tool returns a JSON object. Failures come back as
`{"error": {"message": "...", "error_code": "...", ...}}` (ADR-0006) rather
than an MCP protocol-level error -- a bad identifier or missing team/project
context is data for the caller to read, not a crash. `message` is always a
sentence; `error_code` names the failure. (This
CLI's own `--json` mode keeps its flat `{"error": "..."}` string.)

No destructive tools (delete) are exposed -- those need a human in the
loop.

## Status Values

- `backlog` - Not yet planned
- `todo` - Planned for work
- `in_progress` - Currently being worked on
- `in_review` - Awaiting review
- `done` - Completed
- `canceled` - Canceled

## Priority Values

- `no_priority` - No priority set
- `low` - Low priority
- `medium` - Medium priority
- `high` - High priority
- `urgent` - Urgent, needs immediate attention

## Relation Types

- `blocks` - Issue blocks another issue
- `relates_to` - Issues are related
- `duplicates` - Issue is a duplicate of another
