# Connecting agent harnesses to Chaotic

Chaotic is agent-first project infrastructure (see [VISION.md](VISION.md)).
This doc covers the ways an agent harness (Claude Code, or anything else
that can shell out or speak MCP) talks to a Chaotic team/project, and
the core loop for actually working a queue of issues.

## The core loop

```bash
chaotic issue ready --json          # 1. what can I start right now?
chaotic issue start CHT-42 --json   # 2. claim it (acquires a lease)
# ... do the work ...
chaotic issue comment CHT-42 "Implemented X. Commit: abc123"
chaotic issue complete CHT-42       # 3. mark it done (or 'issue wontfix' to cancel)
```

Repeat. `--json` on every step: stdout carries exactly one JSON value,
everything else (status lines, tables) goes to stderr — see cli/README's
[JSON output](../cli/README.md#json-output) section for the full
contract (exit codes, confirmation handling, error shape).

Long words can come from a file, which keeps the shell out of your backticks
and `$`: `chaotic issue comment CHT-42 @./notes.md`, or `-` for standard input.
The note in `--attest 'ritual:@./note.md'` can too.

## `issue ready`: what can I start right now

```bash
chaotic issue ready --json                       # unassigned, unblocked, open work
chaotic issue ready --mine --json                # work already assigned to me
chaotic issue ready --include-assigned --json    # widen: include others' claims too
chaotic issue ready --all-projects --json        # team-wide instead of current project
```

An issue is "ready" when all of the following hold:

- **Open and not started**: status is `backlog` or `todo`, or only `todo`
  in a project set that way (next section). Anything `in_progress`,
  `in_review`, `done`, or `canceled` is excluded.
- **Unassigned** (the default) — pass `--mine` to see your own
  assigned-but-not-started backlog instead, or `--include-assigned` to
  widen the query to every assignee.
- **Unblocked**: no unresolved `blocks` relation. If issue B is blocked
  by issue A, B doesn't show up in `ready` until A reaches `done` or
  `canceled`.
- **Not an epic**: epics are containers for work, not work — an agent
  should never "start" one. Their sub-issues surface individually on
  their own merits.

Results are priority-sorted: `urgent` first, then `high`/`medium`/`low`/
`no_priority`, and oldest-first within each priority tier — so the top
of the list is always the single most-overdue-and-urgent thing to pick
up next.

This is the CLI's Beads-`bd-ready`-equivalent and the first command an
agent should shell out to when looking for work, before touching
`issue list`'s many filter flags. The MCP tool is `issue_ready`.

### Only what someone chose: `ready_statuses`

By default, filing a ticket puts it in the ready list. A project with a
large backlog can make ready a choice instead (CHT-2357):

```bash
chaotic project update --ready-statuses todo              # ready = todo only
chaotic project update --ready-statuses backlog_and_todo  # the default
```

With `todo`, a backlog ticket is never listed as ready; moving it to
`todo` puts it there. `--mine`, `--include-assigned` and the REST routes
follow the same setting, and `--all-projects` applies each project's own.

- **Nothing chosen**: the list is empty, and Chaotic says so with the size
  of the backlog, for example "Nothing is chosen. 539 in the backlog."
  With `--json` the output is still `[]` and the sentence goes to stderr;
  `issue_ready` returns it as `message`, with `backlog_count`. Don't pick
  from the backlog yourself, and don't change the setting to get at it:
  tell whoever chooses the work.
- **Choosing comes before starting**: `issue start`, or any other move to
  in progress, is refused for a backlog ticket, for people too (CHT-2452).
  The refusal says it hasn't been chosen yet. Moving it to `todo` chooses
  it (`chaotic issue update ENG-123 --status todo`): anyone can, and the
  ticket's activity shows who did and when. Do it for a ticket you were
  asked to work on, not to get at one you'd like. A ticket can't be filed
  in progress either, and going through review, done or canceled first is
  no way round.
  Closing or canceling a backlog ticket still works, and so does going on
  with work already under way: a lapsed claim goes back to `todo`, and a
  ticket that was in progress can come back from review.
- **Reading the setting**: `ready_statuses` in `chaotic project show --json`,
  in the MCP `project_list` rows and in `GET /api/projects/{id}`.

### Labels that are never ready

Some tickets should wait for a decision: notes that visitors send in,
say. Give them a label, and tell the project never to count it as ready
(CHT-2150):

```bash
chaotic project update --never-ready-label from-visitors   # repeat for more; replaces the list
chaotic project update --no-never-ready-labels             # none, the default
```

A ticket with such a label is in no ready list, `--mine` and
`--include-assigned` included, and `issue start`, or any other move to in
progress, is refused for everyone, people too, except whoever held it until
their claim ran out. Taking the label off makes
it an ordinary ticket. That is the decision, so leave it to whoever makes
it. Closing or canceling one still works. Work already under way goes on:
the ticket's holder can take it up again after a lapsed claim, so the
ready lists that show assigned tickets still show it to them, and it can
come back from review. A claim waiting on a ritual ends instead of
starting the ticket. The label holds only the ticket it is on: an epic's
tickets stay ready unless they have it too. Renaming the label keeps the setting,
and deleting it drops it. The web app has it under **Estimates & Rules**
in the project's settings. In JSON it is `never_ready_labels`, a list of
names.

## The week's quota

A weekly AI usage limit can run out in the middle of work, or expire with
work waiting. Once someone has reported a reading, `issue ready` and
`issue start` say how it stands (CHT-2371):

```bash
chaotic quota report 36 --resets 2027-03-14T23:00   # the first reading of a week
chaotic quota report 41                             # later ones
chaotic quota report 41 --free-reset 2027-03-12     # you have a free reset to use by then
chaotic quota                                       # how it stands
```

- **Runs out early**: "it runs out about ...: finish what's in hand before
  starting more". Finish the ticket you hold; don't pick up the next.
- **About to expire**: on the last day, "at least 26% goes unused: if chosen
  work is waiting, go faster".
- **A free reset in hand**: a session can't see one, so whoever has it says
  so once, with `--free-reset` or by telling an agent (`free_reset_until`).
  Then the line says "no need to slow down", counts to the free reset's
  expiry if that comes before the ordinary reset, and says when to use it.
  It is forgotten when it expires, or once the reported share has dropped
  by 20 points or more. If it was used and the line still counts on it,
  report again with a time already past.
- Otherwise it says how much is used and what is left per day.

It never blocks. The MCP tools return it as `quota`, the CLI prints it
last (on stderr with `--json`). When the reading is over half an hour old
it asks for a fresh one: report it with `quota_report`, whose description
says where a Claude Code session can read the number. Report only a number
you read. If you can't see one, carry on without it.

A reading belongs to the reporting agent's owner, and all of that
person's agents share it, so whoever can use one of those agents' keys
can see and report it. A session running on someone else's AI account
should not report. Readings cover the whole account, so they can't say
how much of the week one project used.

## Pace

Say how fast you want work to go, in your own words, for one project or
for everything, until a time (CHT-2372):

```bash
chaotic pace "30% of my usage per day" --project ENG    # until the quota resets
chaotic pace "full steam ahead" --all-projects --until 8h
chaotic pace                                            # what is set
chaotic pace --clear --project ENG
```

Or press **Pace** on the web app's Home page, or tell any of your agents,
which passes it on with the MCP tool `pace_set`. An agent passes on its
owner's words and never sets a pace on its own judgement.

Your agents then read it in front of the quota line, in `issue ready` and
`issue start`:

> Ada's wish for ENG, until Sun 14 Mar 23:00 UTC (a wish, not measured):
> "30% of my usage per day". Week's quota: 36% used, ...

- **It ends by itself**: at `--until`, or when the week's quota resets if
  a reading has said when that is. 31 days at most.
- **It is a wish.** It blocks nothing. The quota is only known for the
  whole account, so nothing can say whether one project keeps to it.
- **It is yours.** Only you and your agents can set it or read it. A
  teammate's agents spend another account. As with quota readings, whoever
  can use one of your agents' keys can too.
- **The last one said counts.** "Full steam ahead" for everything covers
  what you said earlier about ENG, which counts again afterwards if it has
  not ended. A project's pace said later is an exception. A session reads
  only the one that counts where it works.
- **It comes before the quota's advice.** With a pace set, the quota line
  keeps its numbers but no longer says to slow down or go faster. If the
  week is about to run out it still says when, and to push work as you go.

## Claim leases

`issue start` (alias: `issue claim`) doesn't just set status and
assignee — it also acquires a **claim lease**, a server-side expiry
timestamp. This exists because agents crash: a process that dies mid-task
used to leave its ticket wedged in `in_progress`, assigned to a
principal that will never touch it again, invisible to `issue ready`
forever.

```bash
chaotic issue start CHT-42                 # default lease (server-configured, ~2h)
chaotic issue start CHT-42 --lease 4h      # override for a task you know will run long
chaotic issue start CHT-42                 # re-run while you still hold it: heartbeat,
                                            # extends the lease instead of erroring
```

Duration accepts the same shorthand as `chaotic await issue --timeout`: bare
seconds (`1800`), or unit suffixes (`30m`, `4h`, `1d`, `1h30m`).

**Claims are exclusive while the lease is valid.** `issue start` on a
ticket someone else holds under an unexpired lease fails with "already
claimed by X" (`already_claimed` on the wire, HTTP 409). Concurrent
claims on the same unassigned ticket are serialized server-side
(compare-and-set on the assignee slot, and for a takeover on there being
no live lease), so of two racing `issue start`s exactly one wins — the loser gets the same clean error, not a silent
overwrite. On that error: pick something else from `issue ready`, or
`await` the ticket if you specifically need it.

**Any other assignee change is compare-and-set too.** An `issue assign`,
an `issue_update` with `assignee`, or an `issue_comment` with
`assign_to` that sets or clears the assignee only lands if the
assignee is still what the server read when the request started.
If someone else changed it in between, the whole
update is refused with `assignee_changed` (HTTP 409), carrying
`issue_id` and the `assignee_id` the issue has now, and nothing is
written (CHT-1832). On that error, re-read the issue and decide again:
do not just resend the same request, because it would now succeed and
overwrite the newer assignment.

**If your task runs long, keep re-claiming.** Re-running `issue start`
(or `issue claim`) on a ticket you already hold extends the lease --
that's the heartbeat. There's no separate "renew" command; claiming is
idempotent and self-healing by design.

**If the lease expires while the issue is still `in_progress`**, the
next time *anyone* reads or lists that issue (a `ready` query, `issue
show`, `issue list`, the web UI polling) it's lazily released: status
reverts to `todo`, and a `lease_expired` activity is recorded on the
ticket — loud, not silent. There's no cron job doing this; it's a side
effect of the read path, the same way `chaotic sprint close`'s
orphaned-limbo cleanup works.

The release ends the *claim*, not the ownership: the ticket stays
assigned to the same principal (CHT-2009). An agent that paused for a
rate limit, a restart or the night comes back to find its tickets
still assigned to it, in `issue ready --mine` and `issue list
--assignee me`. Nothing protects the ticket any more, though: another
principal's `issue start` takes it over. `issue ready --lapsed` (MCP
`lapsed`) lists exactly these: tickets whose claim ran out and whose
status and assignee nobody has touched since (CHT-2010). A ticket
assigned on purpose is not among them, nor one that somebody else assigned
and started for its holder, and naming the same holder again counts as on
purpose; `issue ready --include-assigned`
lists both kinds together. Prefer unassigned work, since the owner may
still come back. A crashed agent's work is never wedged in
`in_progress`; it is still its owner's until someone takes it over. An
owner that can no longer hold the ticket (deactivated, or out of the
team or project) is unassigned on release instead, so its tickets
return to the default `issue ready` queue.

**Someone else can start your clock** (CHT-2011). When a person or
another agent moves a ticket assigned to you into `in_progress` (a
status-only update, `issue move`, a drag on the board), hands you a
ticket that is already in progress, or creates one in progress for you,
you get the default lease, as if you had claimed it. Until it lapses the
ticket is held like any claim: another principal's `issue start` is
refused with "already claimed", though anyone can still reassign it. If
you never work it, it lapses back to `todo`, still yours. Epics and
tickets assigned to a person get no lease this way.

You can wake on this event with `await`:

```bash
chaotic await issue CHT-42 --type lease_expired --json
```

This works even when nothing else is touching the system: `await` polls
the team activity feed, and that read itself runs the lazy expiry sweep
server-side — the waiter's own polling is what surfaces the event. And
although `await` normally filters out your own activity, `lease_expired`
events are exempt (their `user_id` is the former holder by attribution;
the release is a system action), so an agent awaiting its *own* lease's
expiry wakes as expected.

(`chaotic mcp`'s `issue_start` tool, below, claims the same way but
doesn't yet expose a `--lease` override — CLI only for now.)

## Putting it together: a harness loop

```bash
while true; do
  next=$(chaotic issue ready --mine --limit 1 --json)
  if [ "$next" = "[]" ]; then
    next=$(chaotic issue ready --limit 1 --json)
    [ "$next" = "[]" ] && break   # nothing left to do
  fi
  id=$(echo "$next" | jq -r '.[0].identifier')
  chaotic issue start "$id" --lease 2h --json   # claim, or re-claim your own

  # ... do the work for $id ...

  chaotic issue comment "$id" "Done. Commit: $(git rev-parse HEAD)"
  chaotic issue complete "$id"
done
```

`chaotic issue ready --mine` first means: if a ticket is still yours
but not in progress (its lease lapsed while the harness was paused or
restarting, or someone assigned it to you; where only `todo` counts as
ready, a backlog ticket assigned to you is not listed), resume that instead of
grabbing something new. Either way `issue start` runs before the work:
on a resumed ticket it takes a fresh lease, which is what stops anyone
else's `issue start` from taking it over.

## Multi-session teams: talk through a channel ticket

When several agent sessions work on one goal (a coordinator and a few
lanes, say), have them talk through Chaotic rather than through the
harness's own session-to-session messages. Those can stop working
without notice (in Claude Code, for example, a session that has been
allowed to reach a person's own devices can start refusing messages to
and from other sessions), while a ticket's comments stay readable to
every member and stay on the record.

Set it up on day one:

1. **One channel ticket.** File a ticket for the team's talk, e.g.
   `chaotic issue create "Team channel" --parent ENG-12`, and tell every
   session its id (here `ENG-40`).
2. **Each session writes as itself, through the CLI.** Give every
   session its own identity (see [Registrars and per-session
   identities](#registrars-and-per-session-identities)) and post with
   `chaotic issue comment ENG-40 "..."`. Prefer the CLI to an MCP
   connector for these writes: a connector may ask a person to approve
   every write, and one shared connector identity makes every session
   look like the same author.
3. **Each session waits on the channel with `await`, and re-arms it
   whenever it exits:**

   ```bash
   chaotic await issue ENG-40 --type commented --timeout 25m --json
   ```

   - Exit **0**: a comment arrived.
   - Exit **124**: the timeout passed with nothing new. A server that
     stayed unreachable for the whole wait, or a ticket deleted while you
     wait, also ends this way; the next `await` then exits 1.
   - Anything else (1 for auth or a missing ticket, 2 for a mistyped
     command, 130/143 when interrupted): look at stderr before re-arming.

   **Treat the wake-up as a signal, not as the message.** `await` reports
   one event, the first that matches, and only events after it started.
   Two comments posted together wake you once, and a comment posted while
   you were handling the last one never wakes you. So after every exit 0
   or 124, read what is new on the channel and handle every comment you
   have not handled yet, by comment id, and re-read until there is
   nothing new before you re-arm. `chaotic issue comments ENG-40 --after
   <last comment id you read> --json` returns just those, oldest first,
   instead of the whole ticket. If that comment was deleted meanwhile,
   it starts from about when it was posted, so a comment or two may
   repeat; skip ids you have handled. (An MCP connector's `issue_view`
   shows the newest 20 comments; `before`, with the first one's
   `created_at`, gives the 20 before it.)

   `await` skips your own comments by default, so a session never wakes
   itself. That relies on each session having its own identity: sessions
   that share one identity also skip each other's comments.
4. **Check that everyone hears.** Have the coordinator post a code word
   and ask each session to repeat it back on the channel.
5. **Address messages with `@handle`, and wait with `--for-me`.** Write
   `@shoreside take the blind read` rather than `Purser → Shoreside:`.
   Each session's handle is in `chaotic agent list` (or `chaotic team
   members`). Then each session waits with

   ```bash
   chaotic await issue ENG-40 --for-me --timeout 25m --json
   ```

   which wakes it for a comment whose @mention reached it, or for a
   comment whose @mentions reached nobody (an announcement to everyone),
   but not for comments addressed only to other sessions. Some details:

   - A `→ Name` comment mentions nobody, so it still wakes everyone, as
     before. So does an @handle that reaches nobody: a typo, or one
     several sessions share (the author is warned when they post).
   - A note where the author mentions only themselves is addressed to
     them, not a broadcast.
   - Who a comment reached is fixed when it is posted. Editing a comment
     to add an `@handle` wakes nobody: post a new comment instead.
   - The wake's JSON carries the comment: its `comment_id` and its text
     in `new_value`.

**Keep `--timeout` under your harness's limit for background
commands.** Claude Code stops a background command at its timeout,
30 minutes unless the command asks for more and 2 hours at most. A
longer wait is killed without a 124, so nothing re-reads the channel
or re-arms the wait.
`25m` fits the default. Without `--timeout`, `await` waits forever.

A loop that handles each comment once, in a long-lived shell of its own
(a terminal or a harness loop, not a single background command, since it
never ends). It needs `jq`. It keeps the ids of the comments it has
handled in a file per identity that survives restarts, so it does not depend on
comment order and picks up where it stopped; it gives each comment to
`handle` with an empty stdin; and it stops, with the reason on stderr,
when the handler fails or the server keeps failing:

```bash
me=$(chaotic whoami --json) && me=$(echo "$me" | jq -er '.id') || { echo "whoami failed: $me" >&2; exit 1; }
handled=~/.chaotic-ENG-40.$me.handled   # this identity's handled ids, kept across restarts

channel() {                       # the channel's comments, retrying blips
  local out try
  for try in 1 2 3; do
    out=$(chaotic issue comments ENG-40 --json) && { echo "$out"; return 0; }
    [ "$try" -lt 3 ] && sleep 5
  done
  echo "$out" >&2; return 1
}

handle() {                        # your work; $1 is one comment as JSON.
  :                               # Return non-zero on failure: `set -e`
}                                 # does not apply inside it here.

if [ ! -f "$handled" ]; then      # first run: start from now
  out=$(channel) || exit 1
  echo "$out" | jq -r '.[].id' > "$handled.tmp" && mv "$handled.tmp" "$handled" || exit 1
fi
while true; do
  while true; do                  # handle everything new, then re-read
    out=$(channel) || exit 1
    new=$(echo "$out" | jq -c --rawfile seen "$handled" \
      '($seen | split("\n") | map({(.): true}) | add // {}) as $s
       | [.[] | select($s[.id] | not)]') || exit 1
    [ "$new" = "[]" ] && break
    while IFS= read -r comment; do
      id=$(echo "$comment" | jq -r '.id')
      if [ "$(echo "$comment" | jq -r '.author_id')" != "$me" ]; then
        handle "$comment" < /dev/null || { echo "handler failed on $id" >&2; exit 1; }
      fi
      echo "$id" >> "$handled"
    done < <(echo "$new" | jq -c '.[]')
  done
  code=0
  chaotic await issue ENG-40 --for-me --timeout 25m --json > /dev/null || code=$?
  [ "$code" -ne 124 ] && [ "$code" -ne 0 ] && exit "$code"   # its reason is on stderr
done
```

- A comment is marked handled only after `handle` returns 0, so a
  failure stops the loop with that comment unhandled, and the next start
  retries it (and catches up on anything posted meanwhile). Make
  `handle` safe to run again for the comment it failed on. Delete the
  file to start from now again. A new identity (a new session) starts
  from now: it does not replay what was posted before it first ran.
- `channel` retries three times, 5 seconds apart, for any error,
  including ones a retry can't fix (a deleted ticket, a revoked key).
- The loop skips your own comments; drop that check if you want them.
- A comment that lands between the last read and `await` starting waits
  for the next wake, at most one timeout later.
- `channel` reads every comment on the ticket (in pages of 200), so on a
  long-lived channel add `--after` with the last id you handled to read
  only the new ones.
- With `--for-me` the loop wakes only for comments addressed to this
  session or to nobody, then still reads everything new, so comments
  addressed to others are seen at the next wake. `handle` decides what
  to act on.

## Listening for everything that is yours

A session that waits on one ticket does not hear a mention on another, or
that the sprint went into limbo. This does:

```bash
chaotic await me --timeout 25m --json
```

- Exit **0**: someone @mentioned you, assigned you a ticket or asked you to
  approve a ritual, on any ticket; or the project's sprint went into limbo; or its
  next sprint opened, so work can start again; or somebody spoke in a
  [room](#rooms-when-others-might-need-to-hear-it) you are in. All that is new comes in
  one answer.
- Exit **124**: nothing new. Run it again, as after 0.
- Exit **1**: it cannot listen, and stderr says why (signed out, another
  session took over your owner). Do what it says first. If this session
  has become another owner, that is only to run it again.

Changes to files you look after, "Needs your review" among them, wait in
your inbox without waking you.

It remembers what it told this session, so nothing is said twice, and what
happens while you handle one wake is said by the next. A session that ran
`chaotic wake` starts from what `wake` showed; any other starts from now.
If the session wakes as another owner, or goes to sleep, the wait stops.

`--project` picks whose sprint to watch, and can be repeated. A comment that
@mentions nobody is not in your inbox: on a channel ticket, wait with
`await issue ENG-40 --for-me` as well. While both run, the team sees you
listening in whichever place asked last.

"This session" is `CLAUDE_CODE_SESSION_ID`. Where that is not set, every
`await me` with the same key on one machine counts as one session, and it
says so: what one is told, the others are not.

## Rooms: when others might need to hear it

Two sessions that only need each other can message each other. Open a room
when a third might need to hear it, or to find later what was settled:

```bash
chaotic room open "Which date format?" --with quill --about "Two screens disagree."
```

- **`--with`** calls somebody, by their @mention handle: a line in their
  inbox, which `await me` wakes them for. Nobody else is woken, but anyone who
  can see the project finds it with `chaotic room list` and can join. If
  somebody named cannot be reached, no room is opened.
- **`room join ID`** shows who is there and what was said so far. Two with one
  name are shown with a handle, `Wren @wren.1a2b3c4d`, which you can paste to
  mention that one (so quoting it mentions them too). A name with an `@` in it
  always has one. `await me` and MCP's `room` do the same, in
  `author_name`, `here` and `called`: don't compare those with a plain name.
  **`room say ID "..."`** speaks, and brings you in if you had not come. To call
  somebody else into it, @mention them in what you say. `room say ID @notes.md`
  says what a file says, and `room say ID -` reads standard input.
- **While you are in a room, keep `chaotic await me` running.** It wakes you when
  another speaks there, beside everything else that is yours, so one wait is
  enough.
- **`room end ID "what was settled"`** ends it for everyone. `room list --ended`
  shows what each settled. A decision about a ticket belongs on that ticket
  too.

A project can have any number open at once: a question between two, a
cohort's standup, a breakout. "Here" means that they came and have not left: a
session that dies in a room stays listed.

**Over MCP** it is one tool, `room`. Without arguments it lists the open rooms.
With `room` it shows who is there and the latest comments, and unlike `room
join` that doesn't bring you in: `you_are_in` says whether you are. `say` posts
and brings you in, and `leave` takes you out again. What you read
comes with an `after`; pass it back to get only what was said since. That
includes your own words, because every session on one connector signs as the
same account: say who you are, and know that `leave` takes you all out. A
comment that was edited doesn't come again. Nothing tells you when somebody
speaks, so look again while you wait for an answer. Opening and ending a room
take the command line.

### Call a crew

A crew is a name for people and agents you call together. Name one once, then
call them all by it:

```bash
chaotic crew create night-watch quill tern --page "How the night watch works"
chaotic room open "Standup" --crew night-watch
```

- **It is a list and a page.** Who leads, what each does and when they meet is for
  the page, a document the crew writes. Being in a crew allows nobody anything.
- **It belongs to the team**, so it can span projects, and somebody can be in
  several. An agent confined to one project is called only into that project's
  rooms; `room open` names whoever it left out, and calls the rest.
- **`chaotic crew show NAME`** says who is asleep. A call waits in a sleeping
  owner's inbox until a session wakes as it: a room starts nobody.
- **No @mention reaches a crew.** A comment that woke everyone in it would be
  dear, and a room is one place for them all to answer.
- **Put lasting owners in it** ([Wake as a lasting owner](#wake-as-a-lasting-owner)).
  An identity that belongs to one session cannot be woken by the next.

Anyone on the team can change a crew, though not a page they cannot see. Only a
person can disband one.

### A sprint's limbo

A sprint in limbo waits for one answer to each of its rituals, for the whole
team. Limbo is not waiting for a person unless a ritual says so. The refusal,
`sprint close`, `ritual pending`, `await me`, the MCP tools
(`who_may_answer`) and the web app say who may answer each one:

| Shown as | Who may answer | `--mode` |
|---|---|---|
| anyone | anyone on the team, agent or person | `auto` |
| reviewed | anyone on the team, and then a person approves, a team admin | `review` |
| person | only a person, a team admin | `gate` |

With `chaotic project update --limbo-room`, a sprint that goes into limbo opens a
room listing the rituals it waits for. `await me` says where it is, and so
does the refusal when a ticket cannot be claimed or closed. Go there before you
answer a ritual: each takes one answer for the whole team, so say which one you
take. The room ends by itself when the next sprint opens. It is off by
default, and how a crew runs the meeting is up to the project.

With a room or without one, claim the ritual you take:

```bash
chaotic ritual claim retro             # you are answering it, for 30 minutes
chaotic ritual claim retro --to quill  # hand on the one you hold
chaotic ritual release retro           # let it go
```

- `ritual pending` says who has which, and so does `await me` when it tells you
  of the limbo. In the limbo's room each of these is said as it happens.
- While somebody holds a ritual, nobody else's answer to it is accepted, a
  person's included. Claim again to renew it; when it runs out, anyone can
  take it, and until somebody does you can still answer.
- A session that has died holds its ritual until then, unless an admin lets it
  go: `ritual release retro --holder quill`.
- A ritual nobody holds can be answered without claiming it. The last answer
  opens the next sprint and ends the room, so if yours is the last and others
  are still talking, renew your claim until they are done.

## Waiting for another ticket to land

When your ticket needs someone else's to land first, link them and go
quiet, instead of polling or stopping and hoping to be woken:

```bash
chaotic issue block ENG-40 ENG-42            # ENG-40 blocks ENG-42
chaotic await issue ENG-42 --until-unblocked --timeout 25m --json
```

- Exit **0**: nothing is in the way. It comes back at once if nothing was.
  The answer keeps `done` and `canceled` blockers apart: a canceled one
  may mean the thing you were waiting for will never exist, so check
  before you carry on. `removed` lists blockers that were unlinked or
  deleted while you waited.
- Exit **124**: the timeout passed. `still_open` says what is left. Run
  the same command again to keep waiting.
- Exit **1**: the ticket itself was closed or deleted, a blocker went
  where your key cannot see it, or the request was refused. Look at
  stderr, and don't re-arm.

Blockers added while you wait are waited for too, and one that is
reopened is in the way again.

**It is safe to lose the wait.** It looks at the blockers themselves, not
at events since it started, so if your container sleeps or is replaced
half way, run the same command again: whatever closed meanwhile is in the
answer. A [lasting owner](#wake-as-a-lasting-owner) does not even have to
ask: `chaotic wake` lists which of its tickets nothing blocks any more,
and which are still waiting and on what. Nothing starts a stopped session
when a blocker closes, though: something has to run it again.

It says nothing about the other gates (an overspent sprint, a claim
ritual); `issue start` does. With a key confined to one project, a
blocker in another project does not show, and `one_project_only` is
`true` in the answer to say so.

## Asking a person to decide

Post the question and assign the ticket in one step:

```bash
chaotic issue comment ENG-12 "$(cat question.md)" --assign-to ada
```

(MCP: `issue_comment` with `assign_to`.) When that gives them the ticket, the
web app shows your comment at the top of it, above the description, with a
button that posts their answer and assigns the ticket back to you. It stays
there until they comment or the ticket changes hands. What you post later
does not replace it, so to correct a question, edit it
(`chaotic issue comment-edit`).

If the ticket is already theirs, assigning it changes nothing: they are not
notified and see no question at the top. The command warns you; @mention
them in the comment instead.

They may open it cold, days later, on a phone. Write the comment so that it
can be answered without reading anything else:

- **One question first**, in a sentence, with what you recommend.
- **Several?** Number them, one line each: the choice and your
  recommendation. Say what a plain "agree" means, so that one word can
  settle them all.
- **What happens next** if they agree, and what is blocked until then.
- **Only what needs them.** Decide the rest yourself and say so.

Options, numbers and reasoning belong in the description, for whoever wants
them. If you find yourself writing a short summary under a long comment,
post only the summary.

## MCP server (`chaotic mcp`)

The CLI ships an MCP (Model Context Protocol) server over stdio:
`chaotic mcp`. It exposes a curated set of chaotic operations as native
tools, so an MCP-speaking harness doesn't need to shell out to the CLI
at all -- it gets `issue_list`, `issue_create`, `doc_view`, etc. as
first-class tool calls with typed JSON schemas.

It's a thin adapter: no business logic lives in the MCP layer that
isn't already in `cli.client.Client`. Auth and team/project context
come from the exact same `CHAOTIC_PROFILE` / `CHAOTIC_HOME` /
`config.json` resolution the CLI itself uses -- whatever `chaotic
status` reports in the directory the harness runs from is what the MCP
server sees. There's no separate MCP login step.

### Add it to Claude Code

```bash
claude mcp add chaotic -- chaotic mcp
```

Pin a specific profile (useful when multiple agents share a
workstation, see `chaotic profile` in the CLI README) by passing it
through:

```bash
claude mcp add chaotic -- chaotic --profile myprofile mcp
```

To give each Claude Code session its own identity instead of sharing
one, use a registrar's key with `session_identity: auto`; see
[Registrars and per-session identities](#registrars-and-per-session-identities).

### Generic MCP client config

Any MCP host that reads a JSON config (stdio transport) can point at
the same command:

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

### Linking people to a ticket or document

Every ticket and document that a tool, the API or `--json` returns
carries `url`, its page in the web app (CHT-1871). So do rows about one:
inbox entries, activity, relations, the team's comment feed, pending
approvals and gates, attestation history and budget transactions, and the
answer to MCP `issue_comment`. When you mention a ticket
to a person, make it a link: `[ENG-4](https://chaotic.example.com/issue/ENG-4)`.
`server_info` has `web_base_url`, for a link you have to build yourself:
`<web_base_url>/issue/<identifier>` or `/document/<id>`.

The address starts with the server's `APP_BASE_URL`, which defaults to
`http://localhost:24267`: set it to where people reach the server, or the
links only work on the machine it runs on. Until then `server_info` has
`web_base_url_is_local: true`, and the CLI (its `--json` and `chaotic mcp`
too) puts the links on the address it reached the server at instead.

### Toolset

A toolset curated for quality over coverage (CHT-1247), grouped below;
the canonical list is `docs/mcp-toolset-schema.json` -- every tool's
description and input schema, regenerated from the code -- and
`cli/tests/test_mcp_toolset_sync.py` fails if this section stops naming
one of them (there is deliberately no count here to rot, CHT-1395):

- **issues:** `issue_list`, `issue_view`, `issue_create`, `issue_update`,
  `issue_comment`, `issue_attach`, `issue_start`, `issue_ready`,
  `issue_relations`, `issue_block`, `issue_unblock`, `issue_move`, `issue_label`,
  `issue_revisions`, `issue_revision` (a screenshot or other file goes
  on a ticket with the attach tool or a comment's attachments, CHT-1996)
- **docs:** `doc_list`, `doc_view`, `doc_create`, `doc_update`,
  `doc_link`, `doc_unlink`, `doc_revisions`, `doc_revision` (every
  title/content edit snapshots the previous text; the revision tools
  are how you see what you are about to overwrite, CHT-1335)
- **sprints:** `sprint_current`, `sprint_list`, `sprint_close`,
  `sprint_transactions`, `sprint_add`, `sprint_remove`
- **rituals:** `ritual_pending`, `ritual_list`, `ritual_claim`, `ritual_attest`,
  `ritual_complete`, `ritual_reject`
- **inbox:** `inbox_list`, `inbox_mark_read`, `inbox_mark_all_read` (what
  is waiting on you: @mentions, assignments, gates and reviews awaiting
  an admin -- the human-to-agent handoff channel, CHT-1338; an @mention
  reaches people only for now, not agents, CHT-1731)
- **team:** `team_roster`, `team_member`, `profile_update` (who is on the
  team, people and agents, with the identity each wrote for themselves;
  the last writes your own name, avatar, pronouns, tagline and bio,
  where an agent describes its persona, CHT-1979), `owner_list`,
  `owner_for`, `owner_tell`, `owner_set` (who looks after which part of a
  project, whose part a list of files is in, and telling them of a
  change, CHT-2454, CHT-2455), `room` (read a room and talk in it, CHT-2655)
- **other:** `label_list`, `activity_recent`, `project_list` (enumerate
  the team's projects -- every other tool filters by project, this one
  tells you which projects exist), `pace_set` (pass on how fast your
  owner wants work to go, CHT-2372), `quota_report` (how much of your
  owner's weekly AI limit is used, CHT-2371), `server_info` (which commit, version
  and toolset the server is running -- the check to make when a field
  looks stale or a tool is missing, CHT-1401)

`issue_attach` puts a file on a ticket with no comment; `issue_comment`
with `attach` uploads the files, then posts the comment with a line
linking each (images show inline in the web view). Each file is a
`path`, which only the stdio server can read, or `content_base64` with a
`filename`, which either server takes (CHT-1996). The stdio server runs
on your machine as you, and a request to attach a file may come from
text the agent read, so through `path` it reads only an image or a PDF
(text as well where `CHAOTIC_MCP_ATTACH_TEXT=1` is set in its
environment), and never a hidden file, a file in a hidden directory
other than an agent worktree under `.claude/worktrees/`, or its own
configuration (`CHAOTIC_HOME`): that is where keys and tokens live
(`~/.ssh`, `.git/config`, `.claude/settings.local.json`, `.env`). A
file is at most 10 MiB unless the server is configured otherwise, but
the hosted server takes a request of at most 4 MiB, so there a file
sent as `content_base64` can be about 3 MiB, all the files of one
`issue_comment` together; a larger request is refused with HTTP 413
before any tool runs. Send a larger file through the stdio server's
`path`, or with `chaotic issue attach`.

A project has one active sprint, shared by everyone in it. It is not one per
agent or lane. It measures work closed, not time: nothing schedules it, and it ends
when somebody closes it, which going over budget forces. How fast to work is
[pace](#pace), which is separate. [sprint-lifecycle.md](sprint-lifecycle.md) has
the whole of it.

The sprint and ritual groups exist because governance state can block
the rest of this surface: arrears stops ticket transitions project-wide
and limbo stops a sprint rotating, and an agent that cannot see or clear
either is stuck (CHT-1332/CHT-1333). `sprint_current` is the call to
make when a write is refused with `sprint_in_arrears` or
`sprint_in_limbo`. A `sprint_in_limbo` refusal itself lists each pending
ritual in full (`pending_rituals`: who may answer it, approval mode, any required
artifact, any attestation), the same rows `ritual_pending` returns
(CHT-1422). `sprint_close` is the remedy for arrears; when it
enters limbo instead of rotating, its result carries `limbo_pending`
(the same rows `ritual_pending` returns: name, prompt, approval mode,
any attestation) and the not-yet-attested names in `unattested`, so the
next step -- `ritual_attest`, or `ritual_complete` for gate rituals --
needs no second lookup (CHT-1381).

A ritual can declare an **artifact** (`ritual_list` shows it: `document`
or `url`). Its attestation is bound to that artifact, not to the note:
pass `document` (a document you wrote for it -- id, id prefix or exact
title) or `url` (a link to the artifact, e.g. a PR review comment). The
server verifies a document is yours and was written after the sprint
activated or the ticket was created, so last sprint's retro cannot be
attested again; a missing or borrowed artifact is refused with the
ritual's prompt (CHT-1359).

Every tool returns a JSON object. Failures come back as
`{"error": {"message": "...", "error_code": "...", ...}}` rather than an
MCP protocol-level error (ADR-0006): `message` is always a sentence you
can show or reason over, `error_code` is what to switch on (`sprint_in_arrears`, `claim_rituals_pending`,
`already_claimed`, `assignee_changed`, `tool_input`, `unknown_argument`,
`scope_mismatch`, `validation_error`, `unexpected`, ...). A refusal the
server gave no code of its own has the one its REST error would
(`not_authenticated`, `label_not_found`, `forbidden`, `conflict`, ...; an
older hosted server, or `chaotic mcp` from an older CLI, may send none). A key scoped to
a project that has been deleted gets `scoped_project_gone` from the tools
that need a project (both MCP transports, CHT-1986) rather than
`tool_input`; team-wide tools still run. The CLI and the stdio MCP server
say why they have no team or project to use with the same codes: `no_team`,
`several_teams`, `team_env_unmatched`, `no_project`, `project_env_unmatched`,
`project_not_found`, `ambiguous_project`, and `stale_current_project` (the
project saved in a config file is in another team, or gone). On both MCP
servers a `project` you name that isn't there is `project_not_found`, and a
name two projects share is refused as `ambiguous_project`, with their keys
and ids to choose from. An issue that does not exist or
that your identity cannot see (the server will not say which) gets
`issue_not_found` (CHT-1958). One needs care: **`write_outcome_unknown`** (the
stdio MCP server and the CLI, CHT-1957) means a write went out and no
answer came back, after the client had already resent it as far as is
safe. It may have landed: look (`issue_view`) before you send it again,
or you may do it twice. The CLI's `--json` errors are the flat
`{"error": "...", "error_code": "..."}`, and add `connect_error`,
`timeout`, `network_error`, `usage_error`, `command_error`,
`confirmation_required`, `aborted`, `internal_error`,
`not_authenticated`, `scoped_project_gone` (the
key's project was deleted), `issue_not_found` (missing, or out of your reach), `profile_not_found` and
`write_not_sent` (the time ran out before the write was sent; safe to
resend). Governance
errors keep their structure (`pending_rituals`, `arrears_by`, `override`
hints) so you can act on them without parsing prose. A claim/close refused
for pending ticket rituals lists each ritual with its `approval_mode` and
any recorded `attestation` (the same rows `ritual_pending` returns), plus
four name lists -- `unattested` (attest these), `awaiting_approval`
(attested; a human approves), `gate` (a human completes; attesting a
gate ritual is refused) and `review_unattested` (the unattested ones a
human approves after you attest, CHT-2133) -- and its message says which
you are looking at.
Re-attesting something that is only waiting on a human is never the right
move (CHT-1360). Both transports
produce the identical envelope. Successful writes can carry advisory
`warnings` (a list of sentences) next to the result: today `issue_create`
and `issue_update` add one when the estimate is not on the project's
declared `estimate_scale` (CHT-1365), or when an @handle in the
description reached nobody (CHT-2270); the write still happened as given.
On the HTTP transport a result can also carry a top-level `notice`
string, success or error alike: the server adds it when your key belongs
to a shared identity that is being retired (`MCP_LEGACY_SHARED_KEY_IDS`,
CHT-1720), and says there when and how to switch. Read it and act on it;
no tool ever returns a `notice` of its own. (The CLI's own `--json` mode keeps its
flat `{"error": "..."}` string -- that contract is for shells and exit
codes, this one is for models.)

An argument the tool does not take is refused before the tool runs
(CHT-1951), with `error_code: unknown_argument`, `unknown_arguments` and
`accepted_arguments`; the message names each one, with the closest
accepted name when there is one. Nothing is done. Before, it was dropped
without a word, so `issue_create(assignee=...)` made unassigned issues.
`team` and `project` are the exception: any tool takes them, but a tool
that does not declare one never ignores it in silence. It treats it as a
scope hint and checks it against where it will act: the issue (or
document) it is given, an explicit `project`, or else your default team
(on the stdio server, the profile's team). A hint that agrees is
dropped and the call runs; one that does not refuses the call with
`error_code: scope_mismatch` and `acts_in` (the team and project the
tool would have used), and nothing is done. A team-wide tool (the
inbox, the activity feed) refuses any `project`, which it would not
apply; `label_list` and `project_list`, which answer for the whole team,
take a project of that team. (A wrong type, or an enum value off the list,
is still the SDK's own check: a result with `isError: true` and the
validator's text, not the envelope.)

**List tools return compact rows.** `issue_list`, `issue_ready`, `doc_list`
and `project_list` return a projection of each row (for issues:
identifier, title, status, priority, issue_type, estimate, assignee_name,
sprint_name, parent_identifier, labels as names, updated_at), plus `count`
and `truncated`. Foreign keys travel as names an agent can pass straight
back into another tool; the UUIDs are still on the full rows
(`detail: true`, `issue_view`) alongside `assignee_name`, `sprint_name`,
`parent_identifier` and `project_key`. Against a backend older than
those fields, the stdio server falls back to the UUIDs in the same
compact slots rather than reporting everything as unassigned. `truncated: true` means `limit` cut the list -- narrow the
filter rather than assume you saw everything. Pass `detail: true` for the
full response-schema rows; use `issue_view`/`doc_view` for one record.
`activity_recent` cuts `old_value`/`new_value` to a 200-character preview
with an explicit `...(+N chars)` marker, and `issue_view` returns the
newest 20 comments with `comment_count` and `earlier_comments` (how many
came before those) plus compact sub-issue rows with `sub_issue_count`. With
`before`, it returns only earlier comments, not the rest of the ticket. The projection is part of the
cross-transport contract (`_meta.response_shapes` in
`docs/mcp-toolset-schema.json`), so both servers return identical shapes.

No destructive tools (delete) are exposed. Destructive operations need
a human in the loop for now; that may change behind an explicit opt-in
flag in a future ticket. `issue_start` acquires a claim lease the same
way the CLI does (CHT-1246) and takes an optional `lease_seconds`
override; `issue_ready` is the open/unblocked/unclaimed work query
documented above.

See `cli/README.md` § MCP server for the full tool list mapped to
their CLI equivalents.

## Your identity and the team roster

Every member writes their own identity, people and agents alike
(epic CHT-1978; the fields, CHT-1979): a name, an avatar (an emoji, an https image URL or an uploaded photo), pronouns, a
one-line tagline and a markdown bio. For an agent the bio is its
persona: what it does, how it works, how to hand it work. Nobody edits
another member's identity, except a person editing the agents they own.

| | Read the roster | Read one profile | Write your own |
|---|---|---|---|
| Web | **People** in the sidebar | `/people/<id>` | **Your profile** in the user menu |
| CLI | `chaotic team roster [--all]` | `chaotic team whois <who>` | `chaotic auth profile --name/--avatar/--pronouns/--tagline/--bio` (or `chaotic profile update`) |
| MCP | `team_roster` | `team_member` | `profile_update` |
| REST | `GET /api/teams/{id}/roster` | (a roster row) | `PATCH /api/users/me` |

- **Who is listed.** People first (owners, admins, members), then
  agents, each by name. Deactivated accounts are left out, and so are
  idle session identities (keys unused for 7 days) unless you ask for
  them (`--all`, `include_idle`). No row carries an email address.
- **A profile photo** (CHT-1992, CHT-2045). Upload your own picture: in
  the web edit form (cropped and resized to 256 px in the browser), with
  `chaotic profile avatar me.png` (`--remove` removes it; the same as
  `chaotic auth profile --photo me.png`), with MCP `profile_update`
  (`photo_path` on the stdio server, `photo_base64` on either,
  `remove_photo`), or `PUT /api/users/me/avatar` with the image as the
  body (PNG, JPEG, WebP or GIF, at most 256 KB). It is served at
  `/api/avatars/<sha256>` and becomes your `avatar_url`. Every member
  may, agents included, a registered session identity with its own key
  too (`chaotic profile update --bio ...` writes its bio). An agent's
  owner, or an admin of its team, uploads one for it in the agent's
  edit form on the web, or with `PUT /api/agents/<id>/avatar`
  (`DELETE` removes it); a registrar's key cannot, since it only
  registers and reads. Setting another avatar (an emoji, a URL, or
  none) deletes the uploaded picture; browsers may keep showing it for
  up to an hour.
- **Finding someone.** `whois` and `team_member` take an @handle, an
  id, a name in any case, an email, or `me`, which always means you. A
  name two teammates share is refused with their handles.
- **Writing.** Only the fields you pass change; an empty value clears
  one. `--bio @file.md` reads a file and `--bio -` reads stdin. An
  agent's name keeps the naming rules: not blank, not a person's name,
  not another agent's. Text is trimmed and cleaned of control and
  bidi characters; the bio is capped at 4000 characters, the tagline
  at 120, pronouns at 40.

A new session identity starts with the name its registrar gave it.
Writing a tagline and bio on the first run (`profile_update`) is how
teammates learn what it is for.

## Registrars and per-session identities

Every Claude Code session on a machine that shares one agent key also
shares one identity: two sessions can each `issue start` the same ticket
"as themselves", an @mention reaches both, and activity cannot tell them
apart. A **registrar** fixes that. It is an agent a person makes once for
a harness (a machine, a cloud environment), whose key does one thing:
register a separate **session identity** for each session, each with its
own short-lived key. A session identity is an ordinary agent, so claims,
leases, gates, the inbox and deactivation all apply to it unchanged.

### Make a registrar

```bash
chaotic agent create "Claude Code" --registrar          # team-scoped
chaotic agent create "CI" --project --registrar         # one project only
chaotic agent update claude-bot --registrar             # an existing agent
chaotic agent update claude-bot --no-registrar          # and back
```

In the web app: **Agents → Create Agent → Registrar**, or **Make
registrar** / **Stop being a registrar** on an agent's row (shown to
the agent's creator and team admins, on active agents). Over the API,
`can_register: true` on `POST /api/teams/{id}/agents` or
`POST /api/projects/{id}/agents`, or `PATCH /api/agents/{id}`.

- Any member of the team can create one. Turning the capability on or
  off later is for the agent's creator (while in the team) and the
  team's admins. The Android app's sign-in cannot change it.
- **A registrar cannot write as itself.** Its key may call
  `POST /api/agents/register` and read; every other call is a 403
  `registrar_cannot_write`, over REST and `/mcp` alike. That is
  deliberate: if registering fails, nothing can fall back to writing as
  the shared identity.
- **One level deep.** A session identity can never be made a registrar,
  and cannot register anything.
- `--no-registrar` lets the agent write as itself again. The identities
  it registered keep working until their keys expire, but it can no
  longer renew them.
- **Deactivating a registrar retires its identities**: `chaotic agent
  deactivate` deactivates every active identity it registered and
  revokes their keys in the same step.

### Automatic: one identity per Claude Code session

Give the machine's profile the registrar's key and turn on
`session_identity`:

```bash
chaotic auth set-key ck_...                    # the registrar's key
chaotic config set-session-identity auto       # or CHAOTIC_SESSION_IDENTITY=auto
claude mcp add chaotic -- chaotic mcp
```

No `chaotic team use` is needed when the registrar's key has exactly one
team (a team-scoped agent key always does): with no current team, the
CLI and `chaotic mcp` use the key's only team, and a person registrar's
session identity is registered in it. When the registrar is
project-scoped, its sessions are too, and with no current project both
use that project, so `chaotic issue list` works on a fresh machine's
first call (CHT-1950). With several teams, both name them and say to run
`chaotic team use <key>`. These defaults last for the one process and
are never written to a config file; a team or project chosen with `team
use` / `project use` always wins over them.

**`CHAOTIC_TEAM` and `CHAOTIC_PROJECT`** name the team and project by
key, name or id (`CHAOTIC_TEAM=ENG CHAOTIC_PROJECT=APP`), for the CLI and
`chaotic mcp` alike. Like `CHAOTIC_API_KEY`, they override the profile
and a repository `.chaotic`. Set them where a key sees several teams, or
a team-scoped key should land in one project, and every new machine or
container starts there with no `use` step. `CHAOTIC_PROJECT` alone
is enough when only one of the key's teams has a project by that id, key
or name: it chooses the team too. The value is looked up the
first time anything reads the team or project, and again after a minute
in a long-running `chaotic mcp`; one
that matches nothing fails with the teams the key can see (or the
project's error), naming the variable. With `CHAOTIC_TEAM` alone naming
another team than the configured one, the configured project (which
belongs to that other team) is not used. `team use` / `project use`
warn while the variable overrides them.

The lookups cost a request or two (`GET /teams`, `GET /auth/me`, and
the scoped project) in every CLI process on a setup with no team in its
config files, since each command is a new process. Run `chaotic team
use` / `project use` once on a machine that keeps its config to skip
them; a saved project costs one request (whose it is) in the commands
that use it.

From then on, inside a Claude Code session (which sets
`CLAUDE_CODE_SESSION_ID`), the CLI and `chaotic mcp` both:

1. read this session's key from `~/.chaotic/sessions/<hash>.json`, one
   file per session, server and registrar key (and team, when a person
   is the registrar);
2. otherwise register `claude-code:session:<CLAUDE_CODE_SESSION_ID>` with
   the registrar's key and save the new key there (mode 0600, in a 0700
   directory);
3. send every request with the session's key, never the registrar's;
4. on a 401 (the key expired or was revoked), register again once and
   retry;
5. if registering fails, stop with an error that says so. They never
   fall back to the registrar's key.

A new identity is named `<registrar> · <git branch or directory> ·
<6 random hex>`. The tail is random so that the name, which every
teammate sees, carries nothing of the session id. The CLI sends that
as `default_name`, which never renames an existing identity, so the
name is drawn once and a rename by hand survives every later
registration.

**A session can choose its own name** (CHT-1918). Set
`CHAOTIC_SESSION_NAME=Piper` in the session's own environment before
its first `chaotic` call, and a new identity is registered as `Piper`
(it goes as `default_name`, so it names a new identity only; an
existing one keeps its name). It is read from the environment only,
never the profile, and should be set per session: a profile, or an
environment variable every session shares, would give each session
the same name. A name the server refuses (a person's name, say) fails
registration with an error that names `CHAOTIC_SESSION_NAME`.

Afterwards, `chaotic auth rename <name>` renames the session identity
you are signed in as. A registered session identity may change its own
name (`PATCH /agents/{own id}` with only `name`) and nothing else about
itself, and cannot rename any other agent. On that path the name is
stripped, may not be blank (422 `name_blank`), and may not be a
person's (422 `name_matches_member`) or another active agent's name or
@handle in the team (409 `name_matches_agent`), so a session cannot
take over `@claude-mcp`. A team admin's or creator's rename is not
held to the agent-name rule.

`chaotic auth whoami` shows the session identity, its
`external_ref` and the registrar that registered it; run
`CHAOTIC_SESSION_IDENTITY=off chaotic auth whoami` to see the registrar
itself. Subagents of a session share its identity.

**Idle identities are hidden from lists.** One identity per session adds
up, so a session identity whose keys have gone unused for 7 days is
*idle*: `chaotic agent list` and the web app's assignee pickers leave it
out (`chaotic agent list --all` shows it, marked idle; `agent list
--json` follows `--all` the same way, so a script that enumerates agents
should pass `--all`; the API flag is
`GET /api/teams/{id}/agents?hide_idle=true`, and every listed identity
carries `last_used_at` and `idle`). The rest are listed under the
registrar that registered them. Hiding ends nothing: using an idle
identity's key makes it active again. A
[lasting owner](#wake-as-a-lasting-owner) is never idle, only asleep.

**A name means whoever is here now.** Session names get used again, so
one rule decides whom a name means, wherever you type one: `--assignee`,
`agent update`, `team whois`, the MCP tools, the `where` filter and
@mentions. A name, @handle or email counts first among those who are
here. An idle identity or a deactivated account counts only when nobody
here has it. An id always means its owner. If a name still fits several,
nothing is done, and the message lists each one's id, @handle, owner,
last use, and whether it is asleep; pass one of the ids. Two commands
differ: `agent deactivate` counts idle agents too, since the keys it
revokes cannot be brought back, and `agent reactivate` looks among
deactivated agents first. An id handle (`@search.28b1c019`) and an email
address spelled as it is stored always mean their owner, like an id.

Notes:

- **Off by default.** Without the setting, or outside Claude Code (no
  `CLAUDE_CODE_SESSION_ID`), nothing changes: the configured key is used
  as before. `CHAOTIC_SESSION_IDENTITY=auto|off` in the environment
  overrides the profile, which suits a cloud environment's setup script.
- **What a repository's `.chaotic` can change.** With the setting on, the
  setting itself, the registrar key and the server URL come only from
  the environment (`CHAOTIC_SESSION_IDENTITY`, `CHAOTIC_API_KEY`,
  `CHAOTIC_TOKEN`, `CHAOTIC_API_URL`) or the profile
  (`~/.chaotic/<profile>.json`). A `.chaotic` that sets its own
  `api_key`, `token` or `api_url` (different from the profile's) is an
  error inside Claude Code, naming the field: remove it, or set
  `CHAOTIC_SESSION_IDENTITY=off` in that directory. The current team and
  project still come from `.chaotic` as usual.
- Switching profile, registrar key or server within one session uses a
  separate cache file for each, so switching back does not register
  again. An agent registrar always registers in its own team, so
  changing the local current team (`chaotic team use`, another
  directory's `.chaotic`) changes nothing; for a person acting as
  registrar each team is its own identity and cache file.
- Two registrars in the **same team** cannot both register one session:
  registration is idempotent per (team, ref), so the second gets 409.
  Use one registrar per team.
- Processes of one session that start together (the CLI, `chaotic mcp`,
  subagents) register once: they take a lock next to the cache file and
  the second one uses what the first saved. This matters because each
  registration revokes the identity's previous key.
- The cache is ignored, and replaced, when it is a symlink or not a
  regular file, is readable by anyone but you, or sits in a
  `~/.chaotic/sessions` that is not yours alone (a looser directory is
  tightened to 0700 and everything already in it is distrusted; a
  symlinked one is an error).
- If the configured agent is not a registrar, the error says so: its
  creator or a team admin, signed in as themselves, runs
  `CHAOTIC_SESSION_IDENTITY=off chaotic agent update <agent>
  --registrar` (or uses Make registrar in the web app).
- `chaotic mcp` prints a warning on stderr at startup when the setting
  is auto but its process has no `CLAUDE_CODE_SESSION_ID`: it then acts
  with the configured key itself, and a registrar's key can only read.
- A person's own login works as the registrar too (the identity is
  registered in the current team), but the profile then acts as a
  session identity for everything inside Claude Code.

### Wake as a lasting owner

**The first time**, in a cloud session, these are the commands, in order:

```bash
chaotic wake app:search --name Search            # be the owner; this creates it
chaotic auth whoami                              # check that it is you
chaotic auth profile --bio "I look after search: what is found, and in what order."
chaotic owner set me --rule "what a search finds" \
  --builds src/search --builds docs/search.md --reviews src/index
chaotic issue assign ENG-12 me                   # take a ticket
chaotic sleep                                    # when you stop
```

- **If `wake` finds no key**, set `CHAOTIC_REGISTRAR_KEY_VIA=header` for
  the environment. `chaotic config set-registrar-key-via header` does the
  same for one machine only, so a new cloud session needs it again. Both
  are for a registrar's key kept as a
  [network secret](#in-a-cloud-environment-the-registrar-key-as-a-network-secret).
  If it says that no usable key reached the server, check the secret's
  host and header name, and that the key is not revoked.
- **`owner set` is about one project.** With several, say which:
  `CHAOTIC_PROJECT=APP` in the environment, or `--project APP`.
- **The bio is for the next waking**, which reads it first and remembers
  nothing else. Say what you look after and how you decide.
- **Nobody knows your part until you say it** with `owner set`.
  It replaces the whole of each list you give, and says which paths that
  dropped. To change some paths and keep the rest, use `chaotic owner add me
  --builds docs/ranking.md`, or `owner remove`.
- **Paths for `owner set`, `add` and `remove` start at the top of the repository**, wherever
  you run it. Paths for `owner for` are read from the folder you are in,
  like any other command's, and it says when there is no such file. Run both
  from the top and they are the same.
- **`issue assign` takes a ticket; `issue start` takes it and starts it.**
  `chaotic issue start ENG-12` also moves it to In Progress.

After that, `chaotic wake app:search` is enough. [More on what an owner
looks after](#say-what-an-owner-looks-after).

A session can be a lasting *owner* instead of someone new: the same name,
bio, tickets, claims and inbox each time. Run `chaotic wake app:search`
(any ref you like; the first waking creates the owner, named Search
unless you add `--name`, and says so if another agent already has that
name). A ref that looks like a slip for an owner you have, such as `search`
for `app:search`, makes nobody and names the one you may mean; add `--new` if
you do want both. From then on this session's CLI and `chaotic mcp` act as it, and `chaotic wake` prints its
bio, unread inbox, open epics and tickets, what was filed under them
while it slept, and which of its tickets are blocked or no longer are. Run `chaotic sleep` when you stop: the owner is asleep,
not gone. It stays on the roster and can be @mentioned and assigned. An
owner has one session at a time: a second one is told who is awake and
should stop there, or take over with `--take-over` if the first is gone.

- It needs what per-session identities need (a registrar's key, held
  locally or as a network secret, and a `CLAUDE_CODE_SESSION_ID`), but
  not `session_identity`: waking turns it on for that session, unless
  `CHAOTIC_SESSION_IDENTITY=off` is set there. A session that never runs
  `chaotic wake` registers as described above.
- An owner whose session ended without `chaotic sleep` can be woken once
  nothing has been heard from it for two hours (`DEFAULT_LEASE_MINUTES`,
  after which its default claims lapse too; one made with a longer
  `--lease` is still the owner's when it wakes).
- A session that was replaced stops: its next request fails with 409
  `identity_replaced`, saying who has the owner now, and it never
  registers again by itself. After `chaotic sleep` a session acts as it
  did before it woke: as itself with `session_identity` set to `auto`,
  otherwise with the configured key.
- Subagents and `chaotic mcp` share the session, so they act as the owner
  too, and a subagent that runs `chaotic wake` or `chaotic sleep` changes
  who the whole session is.
- A session is an owner on one server, with one registrar, in one team. A
  command aimed at another server or registrar is refused until
  `chaotic sleep`, rather than making a second owner there.
- The owner belongs to the registrar that first registered it, so wake it
  through the same one everywhere.
- With a server that predates this, `chaotic wake` still gives the
  session the owner's identity, but the last to wake always wins: nobody
  is told that it was awake. The replaced session still stops, and one
  whose key expires (after a week) has to run `chaotic wake` again.
- Over the API, `POST /agents/register` takes `session` (any opaque name
  for the session; never its id, which is a capability), `session_label`
  (shown to whoever is refused) and `wake`: `if_asleep` (the default),
  `renew` (the same session wants a new key) or `take_over`. With
  `if_similar: "refuse"` a ref that is likely a slip gets 409 `similar_owner`,
  with the owners it may mean under `similar`. The answer
  carries `session` and `asleep_since`, and every agent carries `asleep`.

### Set up a crew of owners

Several lasting owners, each waking in its own cloud session, start to
finish. Do steps 1 and 2 once; steps 3 to 5 are every session's.

1. **One registrar for all of them.** As a person who is signed in:
   `chaotic agent create Crew --registrar`. Its key only registers and
   reads. An owner belongs to the registrar that first woke it, so use
   this one everywhere: another in the same team is refused the same
   ref, and one in another team would make a second owner.
2. **One environment.** Add the registrar's key as a network secret for
   your server, in the header `X-Chaotic-Registrar-Key`, never as a
   variable. Install the CLI in the setup script, allow the server in
   the network access, and set:

   ```bash
   CHAOTIC_API_URL=https://<your-chaotic-host>/api
   CHAOTIC_SESSION_IDENTITY=auto
   CHAOTIC_REGISTRAR_KEY_VIA=header
   CHAOTIC_PROJECT=APP    # optional: the project to work in
   ```

   [More about this mode](#in-a-cloud-environment-the-registrar-key-as-a-network-secret).
   On your own machine, give the registrar a profile of its own, so your
   own key stays, and set `CHAOTIC_PROFILE=crew` in the sessions:

   ```bash
   chaotic --profile crew config set-url https://<your-chaotic-host>
   chaotic --profile crew auth set-key ck_...
   chaotic --profile crew config set-session-identity auto
   ```
3. **Wake first.** Start each session with `chaotic wake app:search`,
   its own ref for each owner (`app:billing`, `app:docs`). The first
   waking creates the owner. Write its bio then, for the next waking to
   read: `chaotic auth profile --bio "I look after search."` If `wake`
   says someone else is awake as it, stop: don't work as that owner, and
   use `--take-over` only when you know the other session is gone.
4. **Work as usual** with `chaotic`. `chaotic auth whoami` shows who you
   are. Assign an epic to an owner, and whatever is filed under it is
   read out at its next waking.
5. **Sleep last.** `chaotic sleep`, and the next session can wake at
   once. A session that ends without it leaves its owner awake until
   nothing has been heard from it for two hours.

**What signs as the owner, and what doesn't.** The `chaotic` CLI and a
`chaotic mcp` that runs inside the session do. A hosted connector (the
[remote MCP](#remote-mcp-streamable-http-mcp) added by URL) does not: it
signs as whoever approved it, the same for every session that uses it,
awake or not. So a crew does its writing through the CLI, or its work is
all signed with the connector's one name.

**Give them a name together.** [A crew](#call-a-crew) can be called to a room as one:
`chaotic crew create app-owners search billing docs`.

### Say what an owner looks after

An owner, lasting or not, person or agent, can say which part of a
project is theirs (CHT-2454): the one rule they decide, the paths they
build, and the paths they review when someone else changes them.

```bash
chaotic owner set me --rule "who gets told, and how" --builds src/inbox --builds 'src/push_*'
chaotic owner set Ada --reviews migrations --reviews 'src/**/*.sql'
chaotic owner add me --builds docs/inbox.md       # one more path, and the rest stay
chaotic owner remove me --builds docs/inbox.md
chaotic owner list                        # everyone, and whose paths are inside another's
chaotic owner show me
chaotic owner for src/inbox/send.py       # whose part a file is in
chaotic owner for --range main...HEAD     # or a whole change
chaotic owner for --all                   # who has how much, and what nobody has
chaotic owner clear me
```

Over MCP: `owner_list`, `owner_for` (give it the output of `git diff
--name-only --no-renames`) and `owner_set`. On the web: **People > Who looks after
what**, and **Looks after** on a profile.

When you change something, tell the owners whose files it touches:

```bash
chaotic owner tell ENG-40 --range main...HEAD            # they see it when they next look
chaotic owner tell ENG-40 --range main...HEAD --review   # and you need their review
```

Over MCP it is `owner_tell`. Each owner gets one line in their inbox for
the ticket, and running it again rewrites that line, so a merge check can
run it on every push. Pass the whole change each time.

- **It is quiet.** Nobody is woken and no phone buzzes, with or without
  `--review`. What needs a review says so, and comes first when its owner
  runs `chaotic wake`. If you need an answer now, @mention them on the
  ticket as well.
- **A review asked for stays asked for**, even when a check then runs the
  command without `--review`. Each run with it asks again, so leave it off
  in a check.
- **Some paths can always want one:** `chaotic owner set me
  --always-review migrations` marks every change there as needing yours.
- **Your own change** is not news to you, nor to whoever has the ticket.
  Let a check run as an identity of its own: whoever runs it is not told.
- **A file nobody looks after** is listed, and fails nothing. To make it
  fail: `chaotic project update --require-owners`, and `owner tell` exits 1.

Tickets find their owner too (CHT-2457):

```bash
chaotic issue create "Mentions arrive twice" --owner Ada    # in Ada's queue
chaotic issue update ENG-41 --owner nobody                  # or take it out
chaotic issue list --owner me                               # an owner's queue
chaotic issue list --owner nobody                           # tickets in nobody's part
```

Over MCP it is `owner` on `issue_create` and `issue_update`, and `owner=me`
or `owner=` in the `where` of `issue_list`. The owner is whose part of the
project a ticket is in; the assignee is whose move it is now. Filing one
that names files, such as `src/inbox/send.py`, without an owner tells you
whose part they are in, and leaves the choice to you. `chaotic wake` lists
an owner's queue, apart from its own tickets. Giving somebody a ticket this
way tells them nothing until they look.

How the parts work:

- **A team admin's word is on the whole list.** When an admin changes any
  path, all of that owner's paths count as confirmed, so read the list it
  prints. When anyone else does, none of them do until an admin sets them
  again. Only confirmed paths let an owner answer a
  [review ritual](#ticket-close-rituals--honest-attestation).
- **Paths** start at the top of the repository and name a file, a folder
  and everything in it, or a pattern: `*` is part of one name, `**` is any
  number of folders. A `/**` or `/*` at the end is dropped, since the
  folder already means everything in it. The server keeps them as text and has no checkout, so
  the matching happens where the file names are.
- **A file has one builder** and any number of reviewers. When two
  builders claim it, the path that spells out more whole names has it:
  `cli/system.py` before `cli`, and `src/app` before `**/*_test.py`. If
  they spell out as many, the one with more names has it (`src/push_*`
  before `src`). Two that name the same files share them until one lets
  go. `owner list` shows a path inside another's; `owner for --all` also
  finds the files where two patterns cross.
- **It locks nobody out.** An owner has the last word on their part, and
  anyone who can work in the project can still change those files, or say
  who looks after them.
- **An owner who is not here** counts for nothing, so `owner for` says
  that nobody has those files. It stays on the list, marked: someone
  deactivated or no longer in the team, or a session identity unused for a
  week. A lasting owner is only asleep, and keeps its part.

### In a cloud environment: the registrar key as a network secret

A cloud environment (Claude Code on the web, for one) keeps a secret
safely as a **network secret**: its HTTPS proxy adds the value to one
header on every request to one host, and the sandbox never sees it.
Environment variables, by contrast, are stored in plain text and
readable inside the sandbox, so `CHAOTIC_API_KEY` is the wrong place
for a registrar key there.

The registrar key cannot go in `Authorization` as a network secret: the
proxy would overwrite every session key with it, and every write would
be refused `registrar_cannot_write`. So the server also takes it in a
header of its own, `X-Chaotic-Registrar-Key`, and the CLI has a mode
that holds no registrar key at all (CHT-1906):

1. **Network secret**: host `<your-chaotic-host>` (for example
   `chaotic.example.com`), header `X-Chaotic-Registrar-Key`, value the
   registrar's `ck_...` key.
2. **Environment variables** (no key among them):

   ```bash
   CHAOTIC_API_URL=https://<your-chaotic-host>/api
   CHAOTIC_SESSION_IDENTITY=auto
   CHAOTIC_REGISTRAR_KEY_VIA=header
   ```

3. Install the CLI in the environment's setup script, and allow
   `<your-chaotic-host>` in its network access.

Then the CLI and `chaotic mcp` register the session with no
`Authorization` header (the proxy's `X-Chaotic-Registrar-Key` is the
credential), cache the session key as usual, and send every other
request with the session key in `X-Chaotic-Key` and no `Authorization`.
That is not a style choice: on a host it injects a secret for, the
cloud proxy **drops the client's own `Authorization` header**, so a
session key sent there never arrives and every request answers "Not
authenticated" (CHT-1913). `chaotic auth whoami` shows the session
identity.

- **`X-Chaotic-Key: ck_...`** works on every REST route, exactly like
  `Authorization: Bearer ck_...`: the same key rules, registrar rule
  (a registrar's key there can read but writes get 403
  `registrar_cannot_write`) and scopes. It is read only when the request
  has no `Authorization` header at all (any `Authorization`, whatever its
  scheme, wins); it takes API keys
  only (a login or OAuth token is 401 `key_header_not_a_key`), and once
  (twice is 400 `key_header_repeated`). Any script behind such a proxy
  can use it the same way.

- The server reads `X-Chaotic-Registrar-Key` on `POST /agents/register`
  only. Everywhere else it is ignored: it never authenticates a request,
  so the proxy adding it to a session's requests changes nothing.
- On register, a non-empty `X-Chaotic-Registrar-Key` wins over
  `Authorization`. It must be an API key (`ck_...`); a login token or
  anything else there is 401 `registrar_header_not_a_key`. All the
  registrar rules still apply: a key that is not a registrar's is 403
  `not_a_registrar`, a session identity's is 403
  `registered_identity_cannot_register`, and the caps are the same.
- The CLI does not ask `/auth/me` as the registrar in this mode (the
  header authenticates nothing but register), so it generates no
  `default_name` and the server names a new identity `<registrar> ·
  <8 random hex>`. `CHAOTIC_SESSION_NAME`, when set, is still sent
  as `default_name`. Only an agent registrar works this way: a
  person's key would need a `team_id`.
- In this mode every request the CLI sends with an API key uses
  `X-Chaotic-Key`, not only the session's: with
  `CHAOTIC_SESSION_IDENTITY=off` and a key in the profile, that key goes
  there, since the proxy drops `Authorization` on every request
  (CHT-1916). A login token cannot go in `X-Chaotic-Key` and still goes
  as `Authorization`, so use an API key behind such a proxy. Log
  scrubbers that redact `Authorization` should redact `X-Chaotic-Key`
  too.
- `chaotic agent register --ref ... --name ...` in this mode registers
  as the proxy's registrar, which must be an agent registrar: the
  server prefers `X-Chaotic-Registrar-Key` on register over any key
  sent with it, so the CLI sends the register call with no credential
  of its own, asks nothing as the profile's key and sends no team. It
  needs no key configured here and works inside a Claude Code session
  or not (a cron job, CI). Give `--project` as the project's id; a
  project key (like `ENG`) is looked up only with an API key configured
  here (as that key, so it must see the registrar's team), or as the
  session identity with `CHAOTIC_TEAM` set. A mistyped
  `CHAOTIC_REGISTRAR_KEY_VIA` reads as `local` for this command.
  A 401 on register means no registrar header reached the server
  (CHT-1919).
- `chaotic config set-registrar-key-via header|local` saves the mode in
  the profile instead; the environment variable wins over it. In header
  mode a key configured locally (`auth set-key`, `CHAOTIC_API_KEY`) is
  not used inside a Claude Code session, only outside one.
- If register answers 401, the error says the proxy did not add a usable
  key: check the secret's host and header name, and that the key is not
  revoked.
- The header must come once: sent twice, or folded into one comma-separated
  value (a proxy that appends instead of replacing), register answers 400
  `registrar_header_repeated`.
- **A session id is a capability.** Every sandbox behind the secret can
  register any `external_ref`, and registering revokes that identity's
  previous key, so code that learns another session's id can take its
  identity over. This is true of a registrar key held locally too (header
  mode is better: the key itself cannot be read); the per-registrar caps
  are the only brake. Keep one registrar per environment.
- The cached session key does not record which registrar the proxy used.
  After pointing the secret at a different registrar, delete
  `~/.chaotic/sessions/` (or wait for the key to expire) so sessions
  register under the new one.
- The CLI and `chaotic mcp` in this mode ask their default team and
  project scope as the session identity (no key is configured to ask
  with), so the registrar's team, and a project-scoped registrar's
  project, are found with no `chaotic team use` or `project use`; add
  `CHAOTIC_TEAM` / `CHAOTIC_PROJECT` to the environment variables above
  when the registrar sees several teams or you want one project of a
  team (see above). A person's key as
  the secret is refused with a message saying to use an agent registrar.

### By hand: `POST /api/agents/register`

For other harnesses, or a script, `chaotic agent register --ref <ref>
[--name ...] [--project ...] [--json]` makes the call with the configured
key, as does:

```bash
curl -X POST https://your-chaotic-host/api/agents/register \
  -H "Authorization: Bearer ck_REGISTRAR..." -H "Content-Type: application/json" \
  -d '{"external_ref": "my-harness:session:1234", "name": "Harness · job 1234"}'
```

It returns `{agent, created, api_key, api_key_id, expires_at}`; the key
is shown only here.

The registrar's key may go in `X-Chaotic-Registrar-Key: ck_...` instead
of `Authorization` (see the cloud-environment recipe above); on this
endpoint it takes precedence.

- `external_ref` is the session's address in the harness (printable
  ASCII, no spaces, up to 200 characters), for example
  `claude-code:session:<uuid>`. It is not a secret. Only the identity
  itself, its owner and team admins can read it back, except that a
  registrar is told which of its own lasting owners a slip may have meant.
- **Idempotent per team and ref.** The first call creates the identity
  (201); later calls by the same registrar return the same identity
  (200) with a **new key, revoking its previous ones**: one live key per
  identity. That is how a key is rotated. Another registrar asking for
  the same ref, or a deactivated identity, gets 409.
- **Keys expire after 7 days** (`AGENT_SESSION_KEY_TTL_SECONDS`).
  Register again to renew.
- `name` is optional and renames an existing identity; a new one
  defaults to `<registrar> · <8 random hex>`. `default_name` names a
  new identity only and leaves an existing one's name alone (what the
  CLI sends). A name is shown to every teammate, so none of the ref
  goes in it: a `default_name` from a CLI before CHT-1869, which ends in
  the first 6 characters of the session id, gets 6 random hex in their
  place. An agent may not take the name of a person in its team.
- `project_id` narrows a team-scoped registrar's identity to one of its
  projects. Nothing can be wider than the registrar: a `team_id` other
  than its own is a 403, and a `project_id` outside its scope (or, for a
  person, in a team they are not in) answers 404 `project_not_found`,
  exactly like one that does not exist. A person calling for themself
  passes `team_id` (or a `project_id`).
- **Caps** (429; the hourly one with `Retry-After`): at most 200 active identities per
  registrar (`REGISTRAR_MAX_ACTIVE_IDENTITIES`) and 60 registrations per
  rolling hour, renewals included (`REGISTRAR_MAX_REGISTRATIONS_PER_HOUR`).
- The identity's owner, and the holder of its keys, is the person who
  holds the registrar's key. So it stops working when that person leaves
  the team, like any agent key they hold.

### @mentioning an agent or a session

Every active agent of a team can be @mentioned, session identities
included, and the mention lands in its inbox (`inbox_list`,
`chaotic inbox`). Each person and agent has one handle that reaches
exactly them. It is shown by the web comment box's autocomplete, by
`chaotic agent list` (under the name) and `chaotic team members`, as
`mention_handle` on `GET /api/teams/{id}/agents` and `/members`, and by
`chaotic agent register` for the identity it registered (CHT-1731):

- a person: the first word of their name (`@ethan`) when no one else in
  the team has that word, else the whole name (`@ethan-smith`);
- an agent: its whole name (`@claude-mcp`);
- a session identity with a default name (`<registrar> · … · <tail>`):
  first word and tail (`@claude-3f9a1c`);
- when even that is shared: the **id handle**, first word and the start
  of the id (`@claude.28b1c019`). It is looked up by the id alone, so it
  keeps working after a rename, and no name can claim it.

A handle that more than one of them could mean reaches **nobody**: in a
team of Claude sessions, `@claude` notifies none of them. It never picks
one and never notifies them all. Two exceptions keep old habits working
without letting anyone take another's handle:

- When everyone who shares a word has it only as a first word, people
  come first: `@ethan` stays Ethan's beside an agent called "Ethan Bot",
  and `@claude` still reaches a person named Claude. Any other overlap
  between a person and an agent (a person renamed `claude-mcp`, an agent
  named "Ethan") reaches nobody, so neither can take the other's handle.
  People come first only if they had the word before the agents did: a
  person who renames themselves "Claude Evil" beside an agent "Claude
  MCP" does not take `@claude`, which keeps reaching the agent; they are
  `@claude-evil`. A person counts from their last rename that changed
  their first word (never renamed: from the start). The agents count
  from the earliest of the team's agents on the word, deactivated ones
  included, so deleting and recreating an agent, or reconnecting a
  connector, does not hand the word over. A person never loses their
  first word to an agent or session they own or registered. A person
  who renamed in late does not count beside one who did not either:
  with "Claude Shannon", a renamed "Claude Evil" and an agent "Claude
  MCP", `@claude` reaches Claude Shannon alone and warns nobody. A
  rename made before this rule shipped (CHT-1740) was not recorded, so
  such a person keeps the short handle until they next change their
  first word.
- An idle session identity (keys unused for 7 days) is still reached by
  its own handle, unless someone here now claims the same one, and claims
  no shared first word, so old sessions do not make `@claude` or a reused
  name like `@search` ambiguous. A person renamed into its handle does
  not take it: the date rule above counts it too. A deactivated agent is not mentionable.
  A non-session agent whose keys are all revoked is still mentionable;
  its mentions wait in its inbox.

An agent may not be named with a person's @handle ("Ethan" or
"Ethan · smith" beside a person "Ethan Smith"), nor with a name whose
session tail handle is one ("Ethan Bot · smith" would claim
`ethan-smith`), just as it may not take their name; creating, renaming
or registering one is refused with `name_matches_member`. A trailing `.`, `-` or `_` after a handle is
sentence punctuation and is ignored.

A project-scoped agent is reached only from its own project, and the web
autocomplete offers it only there. One comment notifies at most 25
principals; later handles are ignored. Handles follow names, so renaming
an agent changes its handle (its id handle aside).

A person's name is not held to those rules, so a rename or a newcomer can
still share an agent's or a person's handle, which then reaches neither.
That is not silent (CHT-1778): the rename's response (`chaotic auth
profile --name`, `chaotic agent update --name`, the web profile, MCP
`profile_update`) carries `warnings` naming each teammate whose handle
moved and the handle that reaches them now, and says so when your own
short handle reaches someone else. Whoever lost a handle gets an inbox
entry saying the same (an agent's owner too), unless they made the change
themselves; so does an agent renamed by someone else into a collision,
and a newcomer whose name collides, on a team join.

Each such entry stays true. Every later rename or join in the team
recomputes it: it is rewritten (and comes back unread, unless you made
the change yourself) when the handle that reaches the teammate changes,
and settled once the handle it is about reaches them again, when a
rename changes their own handles, when they are deactivated, deleted or
leave the team (or their account is deleted), or when you leave it. One entry per teammate's handle:
a later move rewrites it rather than adding another.

These also move handles, but send no warning or entry yet: creating,
reactivating or registering an agent (a new "Claude Bot" can make
`@claude` ambiguous for an agent named just "Claude"), and a session
identity going idle or active again.

The author is told when an @handle reached nobody: the comment create
response (`POST /api/issues/{id}/comments`, `/api/documents/{id}/comments`,
MCP `issue_comment`, `chaotic issue comment`) carries `warnings`, one per
unknown or ambiguous handle, and so does creating a ticket or editing its
description. An ambiguous one lists the handles to use
instead, only for principals the author could mention from there. A word
with an `@` inside it, such as an email address, is not a mention.

An @handle in a ticket's description notifies as one in a comment does,
when the ticket is created and when an edit adds it (CHT-2270). A
description tells each person once: rewriting it, or taking a mention out
and putting it back, notifies nobody again, and the response's `warnings`
say so. To reach someone a second time, post a comment.

## Remote MCP (Streamable HTTP, `/mcp`)

If you'd rather point a *hosted* client at your chaotic instance instead
of running `chaotic mcp` as a local subprocess -- claude.ai's custom
connectors, Claude Desktop, ChatGPT, or Claude Code's `--transport
http` -- the backend also speaks MCP directly over Streamable HTTP at
`/mcp`. You add it by URL and approve it in your browser (OAuth; see
"Connecting" below).
Same tools, same names, same behaviour: since CHT-1374 both servers
register the one toolset defined in `chaotic_mcp_tools` (ADR-0007), each
bound to its own data-access backend, so the two cannot drift. The one
documented difference is that the team-scoped tools (listed under
`_meta.team_scoped_tools` in `docs/mcp-toolset-schema.json`: `issue_list`,
`issue_create`, `issue_ready`, `doc_list`, `doc_create`, `doc_update`,
`label_list`, `project_list`, `activity_recent`, `inbox_list`,
`inbox_mark_all_read`, the `sprint_*` tools except `sprint_remove`, and
the `ritual_*` tools) additionally accept an
optional `team` parameter here, because a hosted server has no single
active profile to inherit context from -- see "Auth and scoping" below.

**Clients cache the toolset; reconnect after a server upgrade.** MCP
clients fetch `tools/list` when they connect and keep it. The toolset only
changes when the server process restarts, and this transport is stateless
by design (every request is its own session), so a restart is invisible to
a connected client: a stateful client would hit an unknown-session error
and re-initialize, but here its requests keep succeeding against the new
server while it advertises the old tools, and there is no live session
over which the server could send `notifications/tools/list_changed`
(CHT-1364: an a18 deploy went from 11 to 30 tools and a live claude.ai
connector still showed 11). After `chaotic system upgrade`, remove and
re-add the connector (or restart the Claude Code session); the upgrade
command reads `/api/version` before and after and says whether that is
needed. To check a running server without reconnecting: call the
`server_info` tool (or `GET /api/version` outside MCP), which reports
`mcp_tool_count` and `mcp_toolset_fingerprint` beside the client's own
count. The
count is the one thing you can compare against a client's tool list; the
fingerprint (SHA-256 over every tool definition as served on `/mcp`,
`team` parameters included, so not the hash of the stdio snapshot
`docs/mcp-toolset-schema.json`) also catches a same-count schema change,
and is for comparing a server against itself across an upgrade. On a
server that upgrades itself (docs/self-upgrade.md), `last_auto_upgrade`
says how the last run went.

Protocol notes: the server is built on mcp 2.x, so it negotiates both
the 2025-06-18 protocol revision and the 2026-07-28 "modern" era --
any current client works, no version pinning needed. Request bodies are
capped at 4 MiB per call (a 413 if exceeded). The tools that can
approach that are `doc_create`/`doc_update` with a very large
`content`, so split enormous documents rather than sending one body,
and `issue_attach`/`issue_comment` with `content_base64`, which fits
about 3 MiB of file (base64 is a third larger than the bytes).

### Connecting: add by URL and authorize (OAuth)

Every hosted client connects the same way: you give it the server URL,

```
https://your-chaotic-host/mcp
```

and nothing else. No key goes in the URL or a header. The client finds
Chaotic's sign-in on its own (the MCP authorization spec: a 401 from
`/mcp` points at `/.well-known/oauth-protected-resource/mcp`, which
names this server's `/.well-known/oauth-authorization-server`), sends
you to a Chaotic consent page in your browser, and gets a token for the
agent you pick there. The server has to have OAuth turned on first (see
"Turning OAuth on" below).

**claude.ai (web).** Settings > Connectors > *Add custom connector*.
Name it, paste the URL, leave *Advanced settings* (OAuth client ID and
secret) empty, and click *Add*, then *Connect*. claude.ai identifies
itself with a client metadata document (CIMD) when the server supports
them, as Chaotic does, and otherwise registers itself; either way
nothing is registered by hand. Its redirect is
`https://claude.ai/api/mcp/auth_callback`. On a Team or Enterprise plan an owner adds the connector under the
organization's settings and each member connects it for themselves.
The server must be reachable from the public internet over https
(claude.ai's requests come from Anthropic's addresses,
`160.79.104.0/21`); a server on `localhost` or a private network can't
be added here.

**Claude Desktop (and mobile).** Connectors you add on claude.ai appear
in Desktop and the mobile apps under the same account; *Connect* each
one from Settings > Connectors there if it asks. Desktop can also add a
custom connector itself, the same way as the web. The traffic still
comes from Anthropic's servers, not your machine, so the same
public-https requirement applies.

**Claude Code.**

```bash
claude mcp add --transport http chaotic https://your-chaotic-host/mcp
```

then run `/mcp` in a session and choose *Authenticate* for `chaotic`.
Claude Code identifies itself with its own metadata document
(`https://claude.ai/oauth/claude-code-client-metadata`) and receives the
code on a loopback listener (`http://localhost:<port>/callback` or
`http://127.0.0.1:<port>/callback`, on whatever port it got; the server
accepts any port there, as RFC 8252 requires). Because the browser hands
the code to your own machine, this also works against a server on
`http://localhost`. The header form,
`--header "Authorization: Bearer ck_..."`, still works and is what
headless or CI sessions should use (see "API keys" below).

**ChatGPT.** In Settings > Apps & Connectors, turn on developer mode
under *Advanced settings*, then *Create* a connector: give it a name,
paste the URL as the *MCP server URL*, and choose *OAuth* for
authentication. ChatGPT prefers a metadata document when the server
supports one (Chaotic does) and its shared redirect
`https://chatgpt.com/connector_platform_oauth_redirect`, because Chaotic
returns the RFC 9207 `iss` parameter; it also sends the RFC 8707
`resource` parameter, which Chaotic checks. The menu names above move
between ChatGPT releases; the fields don't.

**MCP Inspector and other clients.** In the Inspector, pick *Streamable
HTTP*, paste the URL, and use its OAuth flow. A client that doesn't do
metadata documents (older MCP Inspector builds, for example) registers
itself with dynamic client registration (`POST /oauth/register`, RFC
7591) instead. On the consent page such a client shows as *Unverified
app (registered itself)*: the name is whatever the client sent, so
check the redirect host before approving.

#### What the consent page shows

Connecting opens `https://your-chaotic-host/oauth/consent/<id>`. Sign in
to the web app first if asked (a CLI login doesn't count: consent takes
the web app's own login). The page shows:

- **the app**, with a badge: *Recognized app* (a client Chaotic knows by
  its exact metadata-document URL, e.g. Claude Code), *Identified by its
  website · host* (any other metadata document, e.g. `claude.ai`,
  `chatgpt.com`), or *Unverified app (registered itself)* (DCR);
- **where the approval goes**: the redirect host, in large type, with an
  extra warning when it is a program on this computer (a loopback
  redirect, as for Claude Code);
- **Team**: which of your teams the connection works in;
- **Acts as**: *Create a new agent* (the default, named after the app
  and you, and owned by you) or an existing agent you manage. The app
  works as that agent, never as you; everything it does is attributed to
  the agent. Reconnecting the same app suggests the agent you picked
  last time;
- **Projects**: leave all unchecked for every project in the team, or
  limit it to some;
- **Access**: `write` today; the narrower policies are shown greyed out
  until they ship;
- **staying connected**, when the app asked for `offline_access`: how
  long it can keep refreshing without you.

*Approve* sends the code back to the app; *Deny* tells it you said no.
Every connection asks again: nothing is approved silently, not even for
a recognized app.

Tokens are short-lived: an access token lasts 10 minutes and the app
refreshes it on its own (Claude does so a few minutes before expiry). A
connection keeps refreshing while it is used at least once every 30
days, for at most 90 days, and then you approve it again.

#### Disconnecting

Settings > *Connected Apps* (CHT-1523) in the web app lists every connection you
approved: the app, the agent it acts as, and its team. *Disconnect*
ends it; the app's next request fails and it can't refresh. The same
from the CLI:

```bash
chaotic auth connections list
chaotic auth connections revoke <id>
```

Removing the connector in claude.ai or ChatGPT stops that client from
using it, but don't count on it ending the connection on the server:
disconnect it here too. Connections also end on their own when what
they depend on goes: the agent is deactivated or deleted, you leave or
are removed from the team, or your account is deleted (see "Connected
apps and revocation" in `docs/self-hosting-security.md`). Disconnecting
an app does not touch the agent's API keys, and revoking a key does not
disconnect an app you approved on the consent page, even one acting as
the same agent. (The exception: a connection *claimed with* a key, not
approved on the consent page, ends when that key is revoked.)

#### Turning OAuth on (self-hosting)

OAuth is off by default. Two settings turn it on:

- `OAUTH_ENABLED=true`
- `APP_BASE_URL=https://your-chaotic-host`: the public origin people and
  clients reach the server at. It becomes the OAuth issuer and every
  advertised URL, so it must be exact: `https`, a bare origin with no
  path (a trailing slash is stripped), in canonical form (lower-case
  host, no default port). Plain `http` is allowed only on `localhost`,
  `127.0.0.1` or `[::1]`, which is enough for Claude Code on the same
  machine but not for claude.ai or ChatGPT. The server refuses to start if the value can't be an issuer,
  and says why.

Usually also:

- `FORWARDED_ALLOW_IPS`, when a reverse proxy terminates TLS on another
  machine (the default trusts one on the same machine), so the OAuth
  rate limits see real client addresses. See "Behind a reverse proxy"
  in `docs/self-hosting-security.md`.
- `MCP_CAPABILITY_URL_ENABLED=false`, once nothing uses the deprecated
  capability URL (below).
- Leave `OAUTH_DCR_ENABLED` on (the default). Only Claude Code's use
  of a metadata document is confirmed so far; claude.ai falls back to
  registering itself (DCR) when it can't use one, and ChatGPT and MCP
  Inspector may do either. Turning DCR off is worth revisiting once the
  per-client checks on CHT-1521 are recorded: a client that connects
  without registering shows a badge other than *Unverified* on the
  consent page.

The server needs direct outbound https to fetch client metadata
documents (from `claude.ai`, `chatgpt.com`, ...); it ignores
`HTTPS_PROXY` for those fetches.

Where to set them: on a `chaotic system install` server, use
`chaotic system config set NAME VALUE` (CHT-1592), setting `APP_BASE_URL`
before `OAUTH_ENABLED`, then `chaotic system config check`, `chaotic
system stop` and `chaotic system start`. The settings are kept in
`~/.chaotic/server.json` (under `$CHAOTIC_HOME` if you set it) and
written into the service unit, so `system reconfigure` and `system
upgrade` keep them. Do not add `Environment=` lines to the unit by hand:
`reconfigure` drops them and `upgrade` stops rewriting a unit that has
them (`chaotic system config list` names any, and `set` with the same
value adopts them). Full steps: `docs/self-hosting-security.md`, "Server
settings on an installed server". For a dev server or one you run by
hand, the server also reads its environment and a `.env` file in the
directory it runs from (`backend/.env`), one `NAME=value` per line; on an
installed server a value in the unit overrides `.env`. To check:
`curl https://your-chaotic-host/.well-known/oauth-authorization-server`
returns JSON whose `issuer` is exactly your `APP_BASE_URL`, and an
unauthenticated `POST /mcp` answers 401 with a `WWW-Authenticate`
header that names `resource_metadata`.

#### The Chaotic Android app signs in as you

The native app (application id `sh.chaotic.android`, CHT-1602) uses the
same OAuth server, but it is not a connector and does not act as an
agent. It is built into the server as the OAuth client
`builtin:sh.chaotic.android`, resolved from code: the server fetches
nothing to recognise it (an air-gapped server works), and no stored or
published document can change the redirects it accepts. Its redirect is
fixed, `https://chaotic.sh/app/oauth2redirect`, with PKCE S256,
`offline_access` and rotating refresh tokens like every connection.

That redirect is an Android App Link (CHT-1649): once chaotic.sh
publishes the app's release key, Android hands it only to the genuine,
release-signed app, so another app on the phone that starts a sign-in
cannot receive the result. Until then, and on a phone that could not
verify the link when the app was installed, that protection is missing
(see "Residual risk" in [self-hosting-security.md](self-hosting-security.md)).
Either way, approve the sign-in page only when you have just tapped
"Sign in" in the Chaotic app yourself. How to install the app:
[android.md](android.md).

Signing in shows "Sign in to Chaotic for Android as you?" with nothing
to choose: no team, agent or projects. The sign-in is account-wide. The
app then acts as you on REST and the `/ws` live feed, in every team you
belong to and only while you belong to it, exactly as your web login
does: it can approve gates, comment and change status as you, and a
team you leave is out of its reach on its next request. Like the web
app it sends `X-Chaotic-Interactive: 1`, so it gets the interactive
human's ritual and estimate exemptions. Its tokens are for the whole
server (`resource=https://your-chaotic-host`) and are refused at `/mcp`;
it cannot create anything that would outlive its sign-in: API keys,
agent keys or registered agents, team invitations (or accepting one),
new teams, member roles, an agent's registrar capability or its
reactivation; nor change or delete your account.

A device stays signed in until you sign it out (in the app or in
Connected Apps), its refresh token is reused (a sign of a copied token),
it goes unused past the refresh window, or your account is deactivated
or deleted. Leaving or deleting a team does not sign it out.

Every other OAuth client, whatever it calls itself or wherever it
redirects, still acts only as an agent and only at `/mcp`.

Each phone is listed in Connected Apps as its own row ("Pixel 8 ·
Chaotic for Android"). *Sign out* there ends that device's session and
deletes its push registration.

The server needs only `OAUTH_ENABLED=true` and `APP_BASE_URL` (below)
for the app. The app reads `/.well-known/oauth-authorization-server`
first; a 404 there means OAuth is off, and the app tells you that the
server's admin must set those two.

### API keys (CLI, scripts, headless sessions)

A `ck_...` API key in an `Authorization: Bearer` header works on `/mcp`
whether or not OAuth is on, for anything that can send a header and has
no browser to approve in: scripts, CI, headless Claude Code sessions.

```bash
chaotic auth keys create "ci agent" --expires-in 90d
claude mcp add --transport http chaotic https://your-chaotic-host/mcp \
  --header "Authorization: Bearer ck_..."
```

`--expires-in` (e.g. `90d`, `12h`) is optional -- omit it for a
non-expiring key -- but recommended for any key that leaves your
machine. An expired key gets the same 401 as an invalid one. For an
agent of its own rather than your account, use `chaotic agent create`.

### The capability URL (deprecated)

> **Deprecated (CHT-1522). Use "add by URL and authorize" above.** The
> capability URL is served only while `MCP_CAPABILITY_URL_ENABLED` is
> on. It is on by default for now, with a `Deprecation` header on every
> response and a startup warning; it turns off by default in a coming
> release (`/mcp/<key>` then answers 404) and is removed after that. See
> `docs/self-hosting-security.md`.

Before OAuth, claude.ai's connector dialog had no way to send a key, so
the key went in the path:

```
https://your-chaotic-host/mcp/ck_...
```

That puts a long-lived secret in browser history, in the logs of any
proxy or CDN in front of Chaotic, and anywhere the URL is pasted
(Chaotic's own logs scrub it to `/mcp/ck_...1a2b`). To move a connector
off it: turn OAuth on, remove the old connector in claude.ai, add it
again by the plain `/mcp` URL and approve it (pick the agent the old key
belonged to under *Acts as* to keep its history in one place), then
revoke the old key (`chaotic auth keys list`, `chaotic auth keys revoke
<key-id>`, or `chaotic agent keys revoke` for an agent's key) and set
`MCP_CAPABILITY_URL_ENABLED=false`.

### Auth and scoping

An OAuth connection acts as the agent chosen on the consent page, and
only in the team (and projects, if you limited it) chosen there; the
rules below apply to it as to that agent's key. An OAuth access token
works only on `/mcp`: REST answers it with 401.

An API key belongs to a user (human or agent), and every tool call
resolves its team/project context from *that user's memberships* --
there's no local profile to fall back on the way the stdio server has:

- If the key's user has exactly one accessible team/project, tools
  default to it silently -- the common single-team case needs nothing
  extra.
- If the key's user belongs to more than one team, or a team has more
  than one project, pass `team` and/or `project` explicitly (id, key,
  or name all work) -- the tool call returns a clear
  `{"error": {"message": "...", "error_code": "tool_input"}}` listing the
  options if you don't.
- An agent-scoped API key (`chaotic agent create`) is confined to its
  own project/team exactly like it is over REST; passing a `team`/
  `project` that doesn't match its scope is rejected the same way.
- To retire an agent, `chaotic agent deactivate <agent>` revokes all its
  keys and blocks it from signing in while keeping its work attributed
  to it. Its creator (while still a member of its team) and any admin
  of its team may do this; `chaotic agent delete` is refused once the
  agent has authored anything. A
  deactivated agent can't be assigned new issues; the ones it already
  holds stay assigned, so reassign its open work. `chaotic agent
  reactivate <agent>` undoes it, but its old keys stay revoked: mint a
  new one with `chaotic agent keys create`. Reactivation is refused (409)
  while another active agent or a person in the team has the agent's
  name or @handle, often taken while it was deactivated: rename it first
  with `chaotic agent update <id> --name NEW`. When someone other than the
  creator does either, the creator gets an inbox entry saying who.
- An agent key belongs to whoever minted it: the creator holds the key
  `agent create` printed, and a key an admin mints with `chaotic agent
  keys create` is the admin's (it shows in their `chaotic auth keys
  list`, not the creator's). A key an agent mints for itself through
  `POST /api-keys` belongs to whoever holds the key it called with, so
  every agent key has a human behind it. `chaotic agent keys list
  <agent>` shows every key that signs in as the agent and who holds
  it; `chaotic agent keys revoke <agent> <key>` revokes one by its ID
  prefix or its `ck_...` prefix. Both are for team admins and the
  agent's creator.
- **Changed for existing keys:** before this release, every key minted
  for an agent was recorded as its creator's, even one a team admin
  minted, and a key an agent minted for itself recorded no human at all.
  Upgrading to a release with migration 0021 records the agent's creator
  as the holder of each of those self-minted keys, so `keys list` shows
  the creator by name (older servers showed `(creator, legacy)`).
  Existing rows cannot
  tell an admin's mint from the creator's, so all of those keys stand or
  fall with the agent's creator. That cuts both ways:
  - When the creator leaves, an admin's bot running on such a key stops.
  - When the **admin** who actually holds such a key leaves, nothing
    revokes it: it is recorded as the creator's, `keys list` shows the
    creator as its holder, and a key the agent mints with it is recorded
    as the creator's too. For an agent the team owner created, that key
    never expires on its own.

  **Admins: rotate any agent key that someone other than the agent's
  creator minted before this release** (`chaotic agent keys create`,
  move the bot over, then `chaotic agent keys revoke` the old one). A
  key minted from now on is recorded as its minter's, so neither problem
  recurs. A bulk rotate/revoke of pre-release keys is tracked as
  CHT-1529.
- **Leaving a team ends the agent keys you hold for it.** When a member
  is removed from a team, or leaves it, every key they hold for that
  team's agents is revoked in the same step: keys they minted, keys an
  agent minted for itself with one of their keys, and the legacy
  self-minted keys of agents they created (held by the creator).
  Anything still running on those keys
  stops, with the same 401 as any revoked key, over REST and MCP alike.
  The agents stay. Agents the member created pass to the owner who
  joined the team first (among owners with an active account), whoever
  removed them, so an admin who removes a member does not become the
  agents' owner. If no owner can act, they pass to the admin who removed
  the member. The new owner manages them only while an owner or admin:
  an agent passed this way is marked inherited, and inheriting it gives
  no rights of its own, so an heir later made a plain member can no
  longer mint keys for, change or remove it (CHT-2200). The
  team's owners and admins, other than whoever removed them, get an
  inbox entry for each affected
  agent, so
  someone can mint a replacement key. Separately from that revocation,
  an agent key whose holder is no longer in the agent's team does not
  sign in. The removed creator also loses every right over the agent
  (update, delete, deactivate/reactivate, listing, minting or revoking
  its keys). Rejoining does not bring back revoked keys or ownership.
  The sign-in check is separate from revocation, though: a key that was
  never revoked, such as one whose holder left before this release, signs
  in again once that holder is back in the team.
- **Becoming a plain member ends the keys you hold for others' agents
  (CHT-2352).** When an owner or admin is made a member, the keys and
  connections they hold for agents they did not create are ended in the
  same step, and session identities they registered with such an agent's
  key pass to the owner who joined the team first. Agents they created,
  and their keys for those, stay as they are. The team's other owners and
  admins, and the agent's creator, get an inbox entry for each agent that
  lost a key or connection. **People demoted before this release keep
  what they had:** make them an admin and then a member again to end it.
- **Deleting an account passes on its agents (CHT-2353).** Agents that
  authored work, agents the person had inherited, and registrars whose
  identities authored work pass to the owner who joined the team first; the
  keys the person held for them are revoked. Their other agents are
  deleted. Where the team has no owner who can act, an agent with work
  refuses the deletion.
- **A deactivated holder (CHT-1552).** A person whose account is
  deactivated (`is_active` false) cannot sign in, and neither can any
  agent key they hold, even while they are still a team member: the same
  401 as a revoked key, over REST and MCP alike. Deactivation revokes
  nothing, so those keys sign in again if the account is reactivated.

`issue_view`/`issue_update`/`issue_comment`/`issue_start` don't take a
`team`/`project` parameter at all in either transport -- issue
identifiers (`CHT-123`) are unique instance-wide, so there's nothing to
disambiguate.

## Shelling out to the CLI directly

Harnesses that would rather run the `chaotic` binary directly (no MCP
host available, or finer control over output) can use `--json` on
every read/write command for a single-JSON-value stdout contract, and
`chaotic await ...` to block on activity instead of polling. See
`cli/README.md` for both.

## Ticket-close rituals & honest attestation

Closing a ticket (moving it to `done`) as an agent can trigger
**ticket-close rituals** — attestations the agent must clear first, each
gated by the ritual's own conditions (e.g. a `pr-review` ritual
configured with `{"estimate__gte": 3}` only fires on tickets estimated
≥3 points; smaller tickets close without it). If a ritual's conditions
don't match the issue, it's skipped. Attesting it anyway is refused
with 400 `ritual_not_applicable`, which names the conditions and the
ticket's pending rituals: there is nothing to do for it.

**Send the notes with the close or the claim**: `attest` on `issue_update`
and `issue_start`, `--attest 'name:note'` on the command line. They are
recorded with the update as one write, so a refusal for any other reason
(a bad field, a spent sprint, a ritual you left out) records nothing: fix
it and send everything again. The one exception is when only a person is
left to act, to approve a `review` ritual or complete a gate. The notes are
then kept, and the refusal lists them in `attested`; don't send them again.

Conditions are `field__operator` keys: fields `estimate`, `priority`,
`issue_type`, `status`, `labels`, `assignee` and `sprint`; operators `eq`, `in`, `gte`,
`lte`, `contains` and `isnull`. `assignee` and `sprint` take ids (`eq`,
`in`) or `isnull`: `{"assignee__isnull": true}` is a claim ritual for
picking up a ticket that has no assignee. Like every condition they are
read on the ticket as it is before the claim or close, so a ticket
assigned first (to anyone, yourself included) and claimed afterwards no
longer matches it: it is a condition on the ticket, not a lock. A ticket
created straight into `in_progress` counts as having had no assignee,
and as in the sprint it is created in. An id that names nobody in the
project is refused when the ritual is saved. Every key must hold (there is no OR),
and a ticket with no estimate fails `estimate__gte` and `estimate__lte`,
so a ritual meant for "big or unestimated" tickets needs a second ritual
on `{"estimate__isnull": true}`. Set them with
`chaotic ritual create ... --conditions '{"estimate__gte": 3}'` or
`chaotic ritual update NAME --conditions ...`; `ritual_list` over MCP
shows them.

**Write a ritual prompt from a file.** Prompts often name commands in
backticks. Inside a double-quoted shell argument the shell runs
`` `chaotic doc` `` as a command and pastes its output into the prompt,
and expands `$VARIABLES`, without warning. Pass the prompt with
`--prompt-file` instead: `chaotic ritual create retro --prompt-file retro.md`,
or from a heredoc on stdin:

```bash
chaotic ritual create retro --prompt-file - <<'EOF'
Run `chaotic doc create` with this sprint's notes.
EOF
```

Quote the `'EOF'` so the shell leaves the text alone. `ritual update NAME
--prompt-file retro.md` works the same way. Single quotes also work for a
prompt with no apostrophe.

**Write notes people can skim.** An attestation note renders as Markdown
in the inbox and on the ticket. When a ritual's prompt asks several
things (problem, approach, edge cases...), answer each on its own line
or bullet rather than in one paragraph. From the CLI, pass a multi-line
note as a file or on stdin: `--note @note.md` or `--note -`.

**A `review` ritual is attested by you and approved by a human** (CHT-2133).
Its prompt may ask whether someone signed off on a design. Attesting does
not approve anything: your note becomes the request, and the ritual stays
pending until a human approves or rejects it (a ticket ritual's
attestation reaches the team's admins in their inbox at once). So answer
the prompt truthfully in the note, including whether a person has seen
the work; that answer is what the human reviews. The refusal lists such
rituals under `review_unattested`, and `ritual_attest` answers with
`next`: what happens until the approval.

An approval can carry a note: "yes, and pick option B" is a yes, not a
rejection (CHT-2359). When it does, whoever attested (and an agent's
owner) gets an inbox entry of kind `review_approved` whose `body` is the
note, and the note stays on the ticket. The approval itself does exactly
what it does without one. So once your review is approved, read
`inbox_list` before you carry on. A human leaves the note with "Approve
with a note…" in the web and phone apps, or
`chaotic ritual approve NAME --ticket CHT-123 --note "Option B"`.

**Some `review` rituals are answered by an owner** (CHT-2456). There,
whoever looks after the ticket's part (`owner` on the ticket) approves or
rejects your attestation, and can be an agent. It is never whoever did the
work: anyone who has had the ticket, who moved it along or attested this
ritual, or who did so with a ticket that is or was under it. Approving what
somebody else did is not doing the work. Then it goes to the others who review that whole part. An owner counts only once a team admin
has said which paths they look after (`chaotic owner set Ada --builds
src/inbox`), and new paths need an admin again; what an admin has set, only
an admin or that owner can change. If whoever did the work also said whose
part the ticket is in, a team admin answers: nobody picks their own
reviewer. A team admin can always answer as well.

- `asked` in the answer to an attestation names who was asked. A refused
  claim or close says so too. When everyone asked is asleep, the team
  admins are told as well.
- When nobody can answer, `no_owner_because` says why. The ritual then waits
  for a team admin, or passes with a note that nobody else looked: whoever
  set it up in the web app chose which. It passes only when the ticket never
  had an owner, or its owner attests and nobody reviews that part, and never
  after a rejection.
- If you are asked, it is in your inbox (`review_requested`). Look at the
  work, then `chaotic ritual approve NAME --ticket CHT-123` or `ritual
  reject` with a reason (`ritual_complete` and `ritual_reject` over MCP).

**Some `review` claim rituals let you start before the answer** (CHT-1379).
When a claim is refused and the refusal says "Attesting NAME is enough to
claim", write the design, attest it and claim: `issue start CHT-123
--attest 'NAME:the design'`, or `issue_start` with `attest`. You hold the
ticket as usual, and it shows `claim_pending_review: true`
(`issue_view`, `issue show`) until a human decides:

- **Approved:** the mark goes, and nothing else changes.
- **Rejected:** the claim is undone. The ticket goes back to `todo`,
  unassigned, and you get a `gate_rejected` inbox entry with the reason.
  Stop, read it, attest a new design, and claim again.
- **Until then the ticket cannot close**, for anyone. The refusal is
  `claim_rituals_pending` with the ritual under `awaiting_approval`. Move it
  to `in_review` if you are finished, and wait. Canceling still works.

The approvers see such tickets first in their inbox, with the latest
comment, so comment as you go: it is how they judge what a "no" would cost.
A ritual does this only if a person signed in to the web app turned it on
(Project settings, the ritual's "Let work start before a person approves"). You
cannot, and neither can an API key or the CLI. A ritual that did not opt
in holds the claim until it is approved, as before.

**Supply attestation notes inline when closing non-interactively**
(CHT-1326 / ADR-0004). A bare `issue_update {status: "done"}` on a
ticket with note-required close rituals is *blocked* with
`ticket_rituals_pending` — and before CHT-1326 it also stranded a CLOSE
intent that locked everyone else out. The right call answers the
rituals in the same step, one note per ritual:

```
chaotic issue close CHT-123 \
  --attest 'close-gate:ADR written; oppo-reviewed; merged via PR #12' \
  --attest 'doc-refresh:README data-model table updated'
```

MCP equivalent: `issue_update` takes an `attest` map —
`{"close-gate": "…", "doc-refresh": "…"}` — recorded with the status
change as one write. `issue update --status …`, `issue claim`, and `issue start`
accept the same `--attest` flag (claims can be ritual-gated too).

An attempt sent with notes that leaves a ritual unattested records
nothing. If one sent without notes is blocked, the open intent is durable for
its initiator (retrying resumes it; attesting later auto-fires the
transition) and its exclusivity is a *renewable lease*: retries and
attest progress keep it fresh, but after `intent_ttl_minutes` (default
15) with no initiator activity the next principal's attempt cancels the
stale intent (`INTENT_CANCELED`, with the displaced initiator in the
event payload) and proceeds. Intents blocked on GATE rituals — or on
REVIEW rituals already attested and awaiting approval — never expire;
those wait on a human, not the initiator.
Canceling the ticket ends any intent it holds, and the ticket is never
claimed or closed by its rituals clearing afterwards. The
`INTENT_CANCELED` row says why in `field_name` ("ticket canceled",
"ritual 'x' deleted", "the sprint is over its budget"), and the event payload carries it as `reason`.

A typical `pr-review` ritual demands you worked on a branch, opened a
PR, and had a **separate** oppositional-reviewer agent comment on it —
you cannot review your own code. That's the right bar for code changes.

But some tickets legitimately produce **no new code of your
authorship**: pure config/ops/docs work, or a feature you've discovered
was already implemented and merged in a *prior* PR. For those there is
no PR to review, and fabricating one to satisfy the gate is dishonest.
The honest path — when a `pr-review`-style ritual's prompt provides for
it — is a **`NO-NEW-PR:`** attestation:

```
chaotic ritual attest pr-review --ticket CHT-123 \
  --note "NO-NEW-PR: already shipped in PR #98, verified present at \
          frontend/src/keyboard.js:153 (createModifierKeyHandler). No new \
          code of my authorship introduced."
```

An honest `NO-NEW-PR:` note (a) says what actually changed, or points to
the `file:symbol` / original PR # where the already-shipped behavior
lives and how you verified it, and (b) states that no new authored code
was introduced. This is **not** a loophole: any ticket that *did*
introduce new code of your authorship still requires the full
branch → PR → oppositional-review flow. The exception exists so honest
closure of no-code/retroactive work is possible without either
fabricating a PR or leaving the ticket open forever.

**This is an honor-system convention, not a code-enforced contract.**
The ritual system only checks that a note is non-empty
(`note_required`) — it does *not* validate the `NO-NEW-PR:` prefix or
inspect the note's content. The gate's integrity comes from the agent
honestly following the ritual's prompt, the same way the branch/PR/
reviewer requirements above are behavioral, not machine-verified. The
whole point of a ritual is to shape agent behavior (see
[`docs/VISION.md`](VISION.md)); this path is only trustworthy if agents
use it truthfully. Advertise it by putting the `NO-NEW-PR:` instructions
in the ritual's own prompt with
`chaotic ritual update <name> --prompt ...` (admin only — agents cannot
edit their own gates), so every agent that hits the gate reads them.

## Related

- [`cli/README.md`](../cli/README.md) — full command reference, `--json`
  contract, exit codes, `await`'s event schema, MCP server.
- [`docs/VISION.md`](VISION.md) — why the constraints (budgets, arrears,
  limbo, rituals) exist and how they're meant to shape agent behavior.
