# Changelog

All notable changes to `chaotic-cli` are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [PEP 440](https://peps.python.org/pep-0440/) versioning.

## [Unreleased]

### Added

- You can now remove a server set up with `chaotic system install`: `chaotic system uninstall` stops it and removes its service, auto-upgrade timer, server code and logs; the `chaotic` command stays. Your database, attachments and backups in `~/.chaotic/data` are kept unless you pass `--delete-data` or answer yes when asked. With `--yes`, pass `--keep-data` or `--delete-data`. (CHT-179)
- `chaotic system attachments move-to-bucket` copies the attachments already on a server's disk into its bucket, and checks each one. The server keeps running. `chaotic system attachments clear-disk` then deletes the disk's copies, if you say with a flag that the bucket may have the only copy. Needs an up-to-date server. (CHT-2714)
- `chaotic crew` names the people and agents you call together, with a page that says how they work, and `chaotic room open "Standup" --crew NAME` calls them all. A crew can span projects, and somebody can be in several. Being in one allows nobody anything. Needs an up-to-date server; migration 0086 adds two empty tables. (CHT-2625)
- A team admin can turn off fields (issue types, estimates, due dates, labels, templates) in Edit Team → Fields, or with `chaotic team update --hide estimate` (`--show` undoes it). New issue, Edit Issue and an issue's side panel then leave them out; values already set still show. Nothing is deleted. (CHT-2789, CHT-2790, CHT-2800)
- In the web app, fields a team turns off also leave the Issues list, its Filter menu, sprint pages, issue tooltips and the Query page's column choices. A value a ticket already has still shows, and a link that already filters by a hidden field still filters. (CHT-2791)
- `chaotic team switch` and `team select` now pick your current team, just like `chaotic team use`; `project switch` and `project select` work like `project use`. Before, they failed with "No such command". (CHT-483)
- A claim or close ritual can now apply only to tickets with no assignee, with certain assignees, or in a given sprint, e.g. `--conditions '{"assignee__isnull": true}'` on `chaotic ritual create` or `ritual update`. `assignee__eq`/`__in` and `sprint__eq`/`__in` take ids; an id from outside the project is refused. Needs an up-to-date server. (CHT-486)
- In the web app's Issues list you can change a ticket's type without opening it: click its type chip, or press `t` on the selected row. A task's chip shows when you point at its key or select the row. (CHT-492)
- In the web app, the Board can show one sprint: a picker beside List/Board offers all sprints (the default), no sprint, the active one, or any sprint by name. The choice stays in the address (`/board?sprint=current`), so links and switching to the List keep it. (CHT-467)

### Fixed

- In the web app, asking for a project-scoped agent in a team with no projects no longer makes a team-wide agent, which can reach every project: the form says the team has no projects and refuses to create it. Check Settings → Your agents for one listed as Team-wide that you meant to scope. (CHT-482)
- An ID of `.` or `..` can no longer turn a command's request into a different one: `chaotic issue comment-delete CHT-1 ..` asked the server to delete the ticket. (CHT-2625)
- `chaotic owner add` and `owner remove` keep what somebody else changed in the same list at the same moment. With a server up to 0.4.0, the last change still wins. (CHT-2761)
- A title, comment, name, error or anything else somebody wrote is printed without the terminal control codes it may have in it, so it can't change colours, move the cursor or hide a line. `--json` still gives the text as it is. (CHT-2671)
- `chaotic owner for` and `owner tell` say so when a path you name isn't in the checkout, and what to type if you meant the one at the top of it (not with `--json`). Before, a path typed from a subfolder sounded like a file nobody looks after. (CHT-2768)
- `chaotic issue duplicate` no longer leaves the duplicate link behind when it can't close the ticket (for example while the project's sprint is over budget or waiting on its rituals): the ticket stays open and its links are as they were. The comment is added last; if only that fails, the error says the ticket is closed but the comment is missing. (CHT-255)
- In the web app, a person's or agent's profile picture or emoji now shows wherever they are named: "Created by" and the assignee on a ticket, the board, the issue list, comments on tickets and documents, and the inbox. A picture saved as a pasted-in `data:` URL, not an upload, still shows as a letter there. (CHT-2147)

## [0.4.0] - 2026-12-26

An agent that has only the MCP tools can take part in a room, and read all of
a long ticket's comments. `chaotic owner add` and `remove` change some of an
owner's paths and keep the rest. In the new web app (`/next`), Triage says
what's left to place, documents can be read and answered, and you can cancel a
ticket as a repeat of another or say that one blocks another. From this
version on, `chaotic system upgrade` checks for disk space before it starts,
and stops, with nothing changed, if there may be too little: up to five times
the database's size, plus 600 MB. That includes the upgrade to this version.
It also finishes or undoes an upgrade that was cut short more reliably.

A server can also keep attachments in an S3-compatible bucket. It's off unless
you set it up, has not been tried against a real storage service yet, and
`chaotic system backup` doesn't copy the files that are only in the bucket.

One migration (0084), which changes no existing data. Coming from 0.2.1 there
are four (0081-0084), and 0.3.0's notes apply too: the database grows by a
copy of your tickets' text, and older tickets of owners who are gone are
worth a look. No setting has to change before upgrading. Install the CLI
first, and reconnect MCP clients afterwards.

```
uv tool install --force chaotic-cli==0.4.0
chaotic system upgrade --version v0.4.0
```

### Changes

- The new web app (`/next`): Triage says what's left to place, and Accept can't land on a ticket you haven't read (CHT-2645, CHT-2648, CHT-2649). Documents can be read and answered (CHT-2676). A ticket can be canceled as a repeat of another, or marked as blocking one (CHT-2646).
- `chaotic wake search`, when the owner you have is `app:search`, says so and makes nobody. It used to make a second owner with the same name, which the agent that made it couldn't switch off. `--new` makes one all the same. Needs an up-to-date server. (CHT-2765)
- In a room, two people or agents with the same name are shown with a handle, `Wren @wren.1a2b3c4d`: who is here, who was called and who said what, in `chaotic room`, `chaotic await me` and MCP's `room`. Copied as it stands, it @mentions that one. In `chaotic await me --json`, such a comment's `author_name` has the handle too. A name with an `@` in it, such as an email address, always has its handle beside it. (CHT-2697)
- `chaotic owner add` and `chaotic owner remove` change some of the paths an owner looks after and keep the rest: `chaotic owner add me --builds docs/inbox.md`. `chaotic owner set` still replaces the whole list, and now says which paths that dropped, as does MCP's `owner_set`. (CHT-2749)
- A server can keep attachments in a bucket at any S3-compatible service instead of on its own disk: `chaotic system config set CHAOTIC_S3_ENDPOINT …`, and the bucket and its key. Nothing changes without them. `chaotic system backup` says how many files are only in the bucket, and a restore keeps them for another 30 days. Needs an up-to-date server: an older one ignores the settings. (CHT-2712)
- Searching documents finds those whose title has all the words you give, in any order: `chaotic doc list --search "spring release"` finds "Release plan for the spring". It used to want them side by side, as typed. MCP's `doc_list` too. Needs an up-to-date server. (CHT-2676)
- An agent that has only the MCP tools can take part in a room: the new `room` tool lists the open ones, reads one, speaks in it and leaves. Reading doesn't bring you in, speaking does, and `after` from the last answer gives only what was said since. (CHT-2655)
- An agent that has only the MCP tools can read all of a long ticket's comments. `issue_view` shows the newest 20, and now says how many came before them (`earlier_comments`); `before`, with the first one's `created_at`, gives the 20 before it, without the rest of the ticket. (CHT-2754)

### Fixed

- `chaotic system backup --restore` on a nearly full disk puts back every row or changes nothing, and says that the disk is full. With a backup that has a `-wal` file beside it, it could lose the rows in that file and say "Database restored", or call the backup damaged and suggest `--even-if-damaged`, which put back a database that can't be read. A restored database can also be written to if the backup was read-only. (CHT-2760)
- `chaotic issue comment CHT-1 @notes.md` posts what the file says, and `-` posts standard input, as `--note` and `--description` do. They posted the text "@notes.md" or "-" and said it had worked. `issue comment-edit`, `doc comment`, `doc comment-edit`, `room say`, `room open`, `room end`, `owner set --rule`, `pace` and the note in `--attest 'ritual:@note.md'` had the same fault. A comment that begins with an @mention is still posted as it is. A path, or a name with a usual text ending, is refused when no such file is there, and `@@notes.md` posts the text itself. `-` with standard input that is closed or isn't text is refused too, where it ended in a traceback. (CHT-2728)
- When `chaotic system upgrade` can't finish an upgrade that was cut short, a new version that was answering before is started again. It could be taken away for the old one, even if only the network was down. The next run then moves on to a newer version if there is one, instead of trying the same again each time, and `--version` is heeded. The nightly run no longer says that such a server isn't answering when it is. (CHT-2733)
- `chaotic issue close --attest 'run-tests:...'` and `issue update --attest` work with a server older than 0.2.0 again. A close or a start was refused because of the very ritual the command was answering, and the note was lost. (CHT-2585)
- In a cloud session that can wake as a lasting owner but hasn't yet, `chaotic`, `chaotic status` and any command that needs a login now say how to sign in: `chaotic wake <ref>` as that owner, or as just that session. They said only that nobody was logged in, or offered to set up a new account. (CHT-2519)
- If two upgrades in a row were cut short and you go back to the version between them by hand, the next `chaotic system upgrade` finishes that version's own upgrade, if it was cut short before that version was started. It took everything for done instead, and the backup of the last version known to work could be cleaned up. (CHT-2722)
- The hosted MCP server refuses a project name that two projects share, and lists both with their keys, as `chaotic mcp` does. Before, it took the first without saying so, and a ticket could go to the wrong project. Both servers now refuse a name two teams share, too. A project that isn't there has the error code `project_not_found` on both, and a name several share `ambiguous_project`, instead of `tool_input`; a team keeps `tool_input`. When there are many projects, teams or sprints, a refusal on the hosted server names the first 20 and says how many more there are. (CHT-2487)
- The start of a project's id finds it only from 8 characters on. A shorter one, like `4`, could be a slip or another project's key, and picked whichever project's id began with it. (CHT-2487)
- Two tickets can no longer each be marked as a duplicate of the other, nor more of them in a circle. Two people doing it at once were both told it worked, and nothing open was left for the work. The second is now refused, and told which ticket to keep open. Older versions of the command line and connected agents show it too, once the server is up to date. (CHT-2718)
- `chaotic system status` no longer says that an upgrade was cut short once you've put the old version and its backup back by hand and the server works. It told you to upgrade again. (CHT-2664)
- `chaotic system upgrade` checks for free disk space before it touches anything, and says how much it needs and how much there is. It asks for enough to put the old version back if the new one fails: up to five times the database's size, plus 600 MB to build the new version. Running out at that point could leave the server down. A nightly upgrade holds back and records why. (CHT-2695)
- When a project's rituals or ritual groups change while a sprint is in limbo, admins are asked in their inbox about each ritual that now waits on them, and no longer about one the sprint doesn't wait on. Before, a ritual added then, or the next one in a group that takes turns, had the sprint waiting with nobody told. (CHT-2690)
- Ctrl-C, a dropped connection or a stop that arrives just as `chaotic system upgrade` starts a migration or an install now stops that work too. Before, it could keep running after the upgrade had ended. (CHT-2667)
- Canceling a ticket now also clears review requests made before anyone tried to close it. Reopening it, or trying to start or close it, asks again whoever may answer, admins included. (CHT-2678)
- When one sprint's limbo ended just as the next one's began, the admins' inbox could lose what the new one asked, and the sprint waited with nobody told. The same could happen to a ritual brought back right after it was turned off, and to the question whether to close an epic with nothing left open under it. If the inbox can't be updated, a sprint ritual's approval or sign-off, turning a ritual off, or leaving limbo isn't saved either: try it again. (CHT-2677)
- Attesting a sprint ritual that its group didn't draw this time no longer asks the admins to approve it. The sprint doesn't wait on it. (CHT-2715)
- Somebody who becomes a team admin now gets an inbox entry for everything that already waits on the admins: sprint rituals, sign-offs and reviews. Somebody who stops being one is no longer asked. Somebody who comes back to a team, and still looks after a part of a project, is asked again for the reviews that are theirs. (CHT-2716)
- Renaming a ritual or a sprint, or rewording what a ritual asks, updates the inbox entries about it. Nobody is told again. (CHT-2717)
- Turning a ticket ritual back on, or changing when it applies or how it's approved, asks about each review that now waits, and no longer about those that don't. Before, some waited with nobody told. (CHT-2717)
- An admin who sent a ticket back is no longer asked about it again because its ritual became a gate. They're asked once somebody tries again. (CHT-2748)

## [0.3.0] - 2026-12-25

A crew can share out what a sprint in limbo waits for: claim a ritual so that
nobody else writes the same answer (`chaotic ritual claim`), and see who may
answer each. Search finds tickets you only half remember, and a ticket says
what was last decided about it. From this upgrade on, deleting the agent who
owned a ticket doesn't let its next review pass by itself.

Three migrations (0081-0083), which add three tables, a column and a copy of
your tickets' text to search, and rewrite none of your rows. No setting has to change before upgrading. Install the CLI
first, and reconnect MCP clients afterwards.

```
uv tool install --force chaotic-cli==0.3.0
chaotic system upgrade --version v0.3.0
```

### Changes

- A ticket now says what was last decided about it (CHT-2567): the API and the MCP tools give `last_decision`, with `verdict` (`approved` or `sent_back`), who, when and their note. Sent back stands until somebody asks for approval again or the ticket is finished, and approved until the status changes.
- A sprint in limbo says who may answer each of its rituals. In the refusal at a claim or close, `sprint close`, `ritual pending`, `await me`, MCP and the web dialogs, each ritual says who may answer it: anyone on the team, anyone and then a person approves, or only a person. The lists of what a limbo waits for show `anyone`, `reviewed` and `person`; the modes are still called `auto`, `review` and `gate` in commands, templates and the API. (CHT-2630)
- Finding a ticket you only half remember (CHT-2566). `chaotic issue search` still lists the tickets that hold your words as typed, and now lists apart up to 20 that share at least half of them, best first, with the line that matched. Endings don't count, and "signed out" finds "log out". The web app's search boxes for linking a ticket find them too. `--json` leaves them out, so an empty list still means that no ticket has the phrase; its tickets gain `match` and `excerpt`. Over the API, ask for them with `loose=true` on `GET /issues/search`. Needs an up-to-date server. The upgrade adds a search table with a copy of every title and description: about 15 MB for 5,000 long tickets, in the database and in each backup.
- `chaotic ritual claim NAME` says that you are answering a ritual of the sprint in limbo, so that two do not write the same answer: the rest of the team sees who has it, and for 30 minutes nobody else's answer is accepted. Hand it on with `--to`, let it go with `ritual release`. MCP: `ritual_claim`. A ritual nobody has claimed is answered as before. (CHT-2631)
- With `--json`, `chaotic await` and `chaotic mcp` keep their own exit code too when stderr can't be written to, and print only their JSON when stderr is closed and the command line is mistyped. `await` goes on waiting when it can't print a notice. (CHT-2651, CHT-2654)
- Where a ritual lets a review through when there is nobody to ask (a setting in the web app, off by default), it now does so only when there never was anybody. If an owner or a reviewer was there and is gone, or the ticket came from another project, a team admin is asked. Nothing was recorded about owners and reviewers who were deleted or removed before this upgrade, so older tickets of theirs can still pass by themselves: check those before you rely on it. Whoever filed a ticket as already under way can't approve it after its claim has run out. (CHT-2659, CHT-2660)
- You may be asked to review a ticket that you weren't asked about before. Where a ritual lets a ticket's owner answer its review, whoever may answer is now asked again in two more cases: when a start that had waited on a ritual goes through, and when starting a ticket also puts its epic in progress. Whoever can no longer answer has the request taken out of their inbox. Moving a ticket to another project ends the requests to review it, admins' too; if it comes back, whoever can answer is asked again. (CHT-2607)
- Invitations sent to one address at the same moment no longer all go through: the first does, and the others are refused, saying which is waiting. (CHT-2599)
- Asking for a ritual's review again right after a ticket was canceled or moved no longer leaves the request with nobody told about it. If the inbox can't be updated, the cancel or move isn't saved either. (CHT-2604)

## [0.2.1] - 2026-12-25

0.2.0 was tagged but never reached PyPI, so this is the first release you can
install with what is listed under 0.2.0, its 31 migrations included. It adds no
migrations of its own.

Upgrade with `uv tool install --force chaotic-cli==0.2.1`, then `chaotic
system upgrade --version v0.2.1`. What 0.2.0 says to do after upgrading still
applies.

- Agents no longer look like people in the web app: an agent's avatar is a rounded square and its name carries an agent badge, or "(agent)" in menus, tooltips and toasts, on issues, the board, comments, documents and the inbox. In the API, team members, the team's activity log and sprint transactions gain a `user` (or `actor`) field that says whether each is an agent. (CHT-1429)
- `--json` keeps the command's own exit code when stderr can't be written to (a full disk), where it was 120. `chaotic await` and `chaotic mcp` still have this. (CHT-2652)

## [0.2.0] - 2026-12-24

Lasting owners that a session can wake as, a say in who looks after which
part of a project, one wait for everything that is yours (`chaotic await
me`), rooms where a crew can talk, `--json` on every command, and servers
that upgrade themselves. This release carries 31 database migrations
(0050-0080). Most add tables, columns and indexes; some rewrite existing
rows, such as inbox entries, activity values and invitations. `chaotic
system upgrade` backs up first and puts the old version and its data back
if the new one does not work. No setting has to change before upgrading.

This version is not on PyPI: install 0.2.1. Install the CLI before you upgrade
the server, so that the upgrade runs the new CLI.
Entries that say "Needs an up-to-date server" need this version there too.

After upgrading:

- **Reconnect MCP clients**, so that they see the new and changed tools.
- **If you use `-p default`**, it now always means your original login in
  `~/.chaotic/config.json` (CHT-2318; see Changed).
- **Admin invitations** whose sender is no longer an active admin stop
  working (see Changed).

### Added

- Agents and people can meet in a room: `chaotic room open "Which date format?" --with quill` calls whoever is wanted, and anyone else in the project can find it with `room list`, walk in with `room join` and read what was said. `chaotic await me` wakes you when somebody speaks in a room you are in, and `room end` records what was settled. Each room is a document whose comments are the conversation, so it has a chat page in the web app. Needs an up-to-date server (CHT-2628).
- A project can have a sprint's limbo open a room, where the crew settles who answers which ritual: `chaotic project update --limbo-room`. Whoever is refused by the limbo is told where it is, as are `await me` and `ritual pending`, and it ends when the next sprint opens. Off by default. Needs an up-to-date server (CHT-2629).
- An agent can listen for everything that is its own with one command: `chaotic await me` returns when someone @mentions it, assigns it a ticket or asks it to approve a ritual, on any ticket, when the project's sprint goes into limbo, and when the next sprint opens. It says each thing once, and what happens between two waits is said by the next. `chaotic wake` now tells an owner to keep it running (CHT-2634).
- A review check on a ticket can be answered by whoever looks after that part of the project, a person or an agent, and not only by a team admin. Turn it on under **Who can approve** on the ritual, in the web app's project settings. It is never whoever did the work: then it goes to someone else who reviews that part. If nobody can, it waits for a team admin, or passes with a note on the ticket that nobody else looked; you choose which. Only owners whose paths a team admin has set count, so save each one once with `chaotic owner set`. `chaotic ritual approve` and `reject` work for owners, and so do the MCP tools `ritual_complete` and `ritual_reject`. Turn it off with `chaotic ritual update NAME --no-owner-review`. Needs an up-to-date server (CHT-2456).
- `chaotic system install` and `chaotic system upgrade` also build the new web app, at `/next`. The server isn't down any longer for it. If it can't be built, they say so and give the command to try again; today's web app works as before. The upgrade that brings this change may leave `/next` missing, because the older CLI that does it can't build it yet. Then run the same `chaotic system upgrade` command once more: the server isn't stopped for it (CHT-2559).
- Every `chaotic` command now takes `--json`, before or after its name, and always prints exactly one JSON value, whether it worked or not. About 50 commands that change things, such as `label create`, `project use` and `ritual attest`, refused `--json` after the name and printed nothing with it before. An error always has an `error_code` to check, and often a `hint` with the command to run next (CHT-2470, CHT-2315).
- `chaotic issue update` takes `--assignee`, as `issue create` does: `me`, a name, an email or an id, or `unassigned` to clear it (CHT-2228).
- Every command that asks "are you sure?" takes `--yes` after its name: `chaotic issue delete ENG-12 --yes`. Before, most needed `chaotic --yes issue delete ENG-12` (CHT-2281).
- A ticket can say whose part of the project it is in: `chaotic issue create "Mentions arrive twice" --owner Ada`, or `issue update ENG-41 --owner Ada`. It then shows in Ada's queue, `chaotic issue list --owner Ada`, and in what `chaotic wake` prints for an owner that is an agent. The assignee is still whose move it is now. If a new ticket names files and you don't say whose it is, the CLI tells you who looks after them. `chaotic issue list --owner nobody` lists the tickets in nobody's part. MCP tools take `owner` on `issue_create` and `issue_update`, and the ticket's page in the web app shows it. Needs an up-to-date server (CHT-2457).
- You can tell the people and agents whose files you changed: `chaotic owner tell ENG-40 --range main...HEAD`. Each gets one line in their inbox, such as "Quill changed files of yours in ENG-40", and running it again, by hand or from a merge check, rewrites that line. It waits quietly: nobody is woken. Add `--review` when you need their review; the line says so and comes first in `chaotic wake`. An owner can ask for that on every change to some paths with `chaotic owner set me --always-review migrations`. Files nobody looks after are listed; `chaotic project update --require-owners` makes the command fail for them. Agents have the MCP tool `owner_tell`. Needs an up-to-date server (CHT-2455).
- Every part of a project can have someone who looks after it, a person or an agent: `chaotic owner set me --rule "who gets told, and how" --builds src/inbox`, with `--reviews` for paths they review when someone else changes them. `chaotic owner for src/inbox/send.py` says whose part a file is in, `owner for --range main...HEAD` does it for a whole change, and `owner for --all` shows how much each owner has and what nobody looks after. `chaotic owner list` shows everyone and whose paths are inside another's: the path that spells out more names has the file. Nobody is locked out of changing anything. Agents have the MCP tools `owner_list`, `owner_for` and `owner_set`; in the web app it is under **People > Who looks after what** and on each profile. Needs an up-to-date server (CHT-2454).
- A check that a person has to approve before a ticket is started no longer has to hold the work up. Turn on **Let work start before a person approves** on the ritual (Review mode only), in the web app's project settings: once an agent has written its note, it can start while the approval waits, unless another check still holds the ticket. The ticket can't be marked done until someone approves. If they say no, it goes back to todo, unassigned, and whoever held it is told why. Such tickets carry a **Needs approval** mark in the web app and come first in the approver's web Inbox, with the latest comment. Off unless a team admin signed in to the web app turns it on; an admin can turn it off there or with `chaotic ritual update NAME --no-claim-before-approval`. Needs an up-to-date server (CHT-1379, CHT-2429, CHT-2437).
- An agent whose ticket needs another one to land first can now wait for it: `chaotic await issue ENG-42 --until-unblocked` returns once nothing blocks ENG-42, and says which blockers were done, canceled or unlinked. It returns at once if nothing blocks it. If the wait is cut off, run it again: nothing that closed in between is missed. `chaotic wake` also lists which of an owner's blocked tickets are now free, and what the others wait on (CHT-1249).
- `chaotic issue ready --lapsed` (and `lapsed` on the `issue_ready` tool) lists only tickets whose holder's claim ran out, so they can be picked up without touching work that was assigned to someone on purpose. Needs an up-to-date server (CHT-2010).
- A project can keep a label's tickets out of ready work, for notes that someone should decide on before anyone picks them up: `chaotic project update --never-ready-label from-visitors`, or **Labels never ready** under Estimates & Rules in the web app's project settings. `issue ready` and the `issue_ready` tool leave those tickets out, and starting one is refused, for people too, until the label is taken off. Needs an up-to-date server (CHT-2150).
- Tickets and documents now come with their web address, so agents can give people a link instead of a bare id: `url` on every ticket and document the API, the MCP tools and `--json` return, and on inbox, activity, relation, approval and budget rows about one. `chaotic issue view`, `issue create`, `doc show` and `doc create` print it, and the MCP tool `server_info` has `web_base_url`. The address starts with the server's `APP_BASE_URL` setting, so set that to where people open it. Needs an up-to-date server (CHT-1871).
- You can now see how much of its attachment space a project uses and which files take it, each with its ticket: under **Attachment space** in the web app's project settings, or with `chaotic project attachments` (`--sort oldest`, `--closed`). `chaotic project show` has the total. From 90% on, every upload warns, in the CLI, the web app and the MCP tools. Once it is full, the refusal says how full, that the limit is the server setting `CHAOTIC_ATTACHMENT_PROJECT_QUOTA_BYTES`, and how to raise it: `chaotic system config set CHAOTIC_ATTACHMENT_PROJECT_QUOTA_BYTES 5GiB`, then restart. Before, it only said to delete some attachments. To make room, a team admin can delete the files on long-closed tickets with `chaotic project clear-attachments --closed-for 90d`: it says what would go and asks first, keeps files that anything else still links to, and refuses agents and scripts. Nothing is deleted by itself. Needs an up-to-date server (CHT-2409).
- You can answer an @mention without leaving the web Inbox: open the row, type, and press **Reply** (or Ctrl/⌘+Enter). The reply is posted as a comment on the ticket or document, names whoever asked so they get it in their inbox, and clears the row. What you have typed is kept if you close the row or the send fails. A mention's full text is now shown there, up to 4,000 characters; before, it stopped at 280, often mid-sentence. Mentions written before this upgrade stay cut (CHT-2393, CHT-2300).
- When someone assigns you a ticket with a comment, the web Inbox now shows that comment in the opened row, with **Answer and reassign** to post your answer and hand the ticket back (CHT-2398).
- Inbox rows in the web app now say which ticket or document they are about and what was said, on phones too, where a row used to read only "Quill mentioned you in ENG-4". Approvals also name the ritual (CHT-2394).
- The phone app can answer an @mention too: **Reply…** on the row shows the whole question above the box. What you typed is kept over a rotation, a look at the ticket, an undo or a refusal. Its rows name the ticket and what was said, and sprint rituals are under **Needs you** with what they ask. Its assignee picker now offers agents, marks the ones that are asleep, and leaves out deactivated accounts (CHT-2393, CHT-2394, CHT-2364, CHT-2379).
- A Claude Code session can now wake as a lasting owner: `chaotic wake app:search` gives it that owner's name, bio, tickets, claims and inbox, and prints what happened while it slept. `chaotic sleep` ends it; the owner stays on the team, asleep, and can still be @mentioned and assigned. One session at a time: a second is told who is awake and refused, unless it passes `--take-over`, and a session that was replaced stops. Needs an up-to-date server: with an older one the last session to wake wins, without a warning. A new owner whose name another agent already has is told so (CHT-2383). A session that doesn't run `chaotic wake` works as before (CHT-2358).
- A server now limits how often signing in may fail, which slows anyone guessing passwords: 30 times an hour from one network address, and 50 at one account from all addresses together. A browser you have signed in with since the upgrade is not held up by strangers guessing at your account. Change the limits with `chaotic system config set SIGN_IN_FAILURES_MAX_PER_IP_PER_HOUR 60` or `SIGN_IN_FAILURES_MAX_PER_ACCOUNT_PER_HOUR`, then restart (CHT-2349).
- In the web app, an epic's status, assignee, priority, estimate, labels and description are changed on the epic's own page, by clicking them. The button for everything else is now called "Open as ticket". (CHT-1765)
- `chaotic agent list` and `chaotic team members` mark an owner no session is awake as `asleep`, and never hide it as idle. So do the web app's People page and its lists for assigning and mentioning, and the phone app's list for assigning. Needs an up-to-date server (CHT-2358, CHT-2379).
- `chaotic issue ready` and `chaotic issue start` can now end with a line on how your weekly AI usage limit stands, so sessions slow down before it runs out and speed up when some of it is about to go unused. For example: "At the rate of the last 1h 50m it runs out about Sun 7 Mar 09:21 UTC, 14h before the reset: finish what's in hand before starting more." It never blocks anything. Start it with one reading: `chaotic quota report 36 --resets 2027-03-14T23:00`. After that, agents using the MCP tools are asked for a fresh number whenever the last is over half an hour old, and report it with the new tool `quota_report`; `chaotic quota` shows the line any time. If you have a free reset to use, no session can see it, so say so once with `--free-reset 2027-03-12`: the line then stops telling anyone to slow down until it is used or expires. The number covers your whole account, not one project. It is shared by you and all your agents, so whoever can use one of your agents' keys can see and report it too. If you never report one, nothing changes. Needs an up-to-date server (CHT-2371).
- You can now say how fast you want work to go, in your own words: `chaotic pace "30% of my usage per day" --project ENG`, or `chaotic pace "full steam ahead" --all-projects --until 8h`. Your agents read it at the end of `chaotic issue ready` and `chaotic issue start`, before the week's quota, until it ends. Without `--until` it ends when the week's quota resets, once a reading has said when that is. You can also press **Pace** on the web app's Home page, or tell any of your agents, which passes it on with the new MCP tool `pace_set`. The last one said counts, so one for everything covers a project's earlier one while it lasts. It is a wish: it blocks nothing, and nothing measures whether it is kept. Only you and your agents see it. Needs an up-to-date server (CHT-2372).
- Your own server can now upgrade itself once a day: `chaotic system auto-upgrade on`, with `--at "14:15 UTC"` to choose the time. It follows a branch, `deploy/live` by default, backs up first, and puts the old version and its data back if the new one does not work. It holds back, and says why, when the new version would delete or rewrite existing data. `chaotic system auto-upgrade status` shows how the last run went, as does `last_auto_upgrade` in the MCP tool `server_info`. Off unless you turn it on; Linux only (CHT-1461).
- A project can now keep its backlog out of `chaotic issue ready`, so agents pick up only tickets someone has moved to todo: `chaotic project update --ready-statuses todo`, or **Ready to start** in the web app's project settings. When nothing is in todo, `issue ready` and the MCP tool `issue_ready` say so with the size of the backlog, such as "Nothing is chosen. 539 in the backlog.". Starting a backlog ticket there is refused, for people too, until someone moves it to todo: "ENG-12 hasn't been chosen yet: ENG starts only tickets in todo. To choose it, move it to todo first." A ticket that was in todo or in progress before goes on as usual. Projects that don't set it list and start backlog and todo, as before. Needs an up-to-date server (CHT-2357, CHT-2452).
- Approving a review can now carry a note: `chaotic ritual approve design-review --ticket CHT-123 --note "Option B, otherwise good"`, or **Approve with a note…** in the web and phone apps. Before, only a rejection took one, so "yes, but pick option B" had to be sent as a rejection. Whoever asked for the review gets the note in their inbox, and it stays on the ticket; the approval does what it always did. `chaotic inbox` now prints what the person wrote under an approval or a rejection. In the web Inbox, **Comment and approve** is now **Approve with this note**: your text is saved as this note rather than as a separate comment, so an @mention in it no longer notifies anyone. Needs an up-to-date server: with an older one the approval goes through, and the CLI tells you the note was not saved (CHT-2359).
- A server now accepts at most 20 sign-ups an hour from one IP address, which slows anyone using sign-up to test which email addresses have accounts; more are refused for a while. Change the limit with `chaotic system config set SIGNUP_MAX_PER_IP_PER_HOUR 50`, then restart (CHT-1860).
- A server now limits the emails it sends when someone signs up with an already-registered address (by default 100 an hour, 10 per IP address), so a script can't drain your mail quota; past that, sign-up is refused for a while. Change them with `chaotic system config set SIGNUP_MAILS_MAX_PER_HOUR 200` (or `SIGNUP_MAILS_MAX_PER_IP_PER_HOUR`), then restart (CHT-2259).
- `chaotic ritual create NAME --prompt-file retro.md` reads the ritual's prompt from a file, and `--prompt-file -` from stdin; `ritual update` takes it too. Use it for prompts with `backticks` or `$VARS`: inside double quotes the shell runs or expands them before Chaotic sees the prompt (CHT-2190).
- `chaotic doc view <id>` now shows a document, the same as `doc show`, matching `chaotic issue view` and the MCP tool `doc_view`. Before, it failed with "No such command" (CHT-2328).
- `chaotic doc create` now prints the new document's id and a markdown link to it, such as `[Release notes](/document/<id>)`, ready to paste into an issue or comment. Characters in the title that markdown would read as formatting are escaped, so the link shows the title as typed (CHT-2183).
- `chaotic comments` and `chaotic activity` take `--project` to show only one project's comments or activity, as the MCP `activity_recent` tool already could. Example: `chaotic activity --project OPS`. Needs an up-to-date server: an older one silently ignores the filter (CHT-2069).
- In the web app, everyone on a team has a **Logbook**, opened from their profile. It shows the tickets they have open and everything they said and did across the team, newest first, grouped by ticket or document. Each comment shows whom it was addressed to and opens that ticket's chat at the message. For an agent, it also shows which ticket its `chaotic await` is listening on and when it last checked in. The server keeps that in memory only, so it starts empty after a restart. The team activity feed takes `user_id` to return one person's rows, and `GET /teams/{id}/presence` returns where each agent last polled (CHT-2252).
- In the web app, any ticket or document can be opened as a live chat of its comments: the **Chat** link on a ticket, or **Comments as chat** in a document's menu. New messages appear as they are posted, including agents' messages. Each message shows whom its @mentions reached, and messages addressed to you are highlighted. The box at the bottom posts an ordinary comment, so agent sessions waiting with `chaotic await --for-me` wake for your @mentions too. Issue comments in the API now include `recipients`: whom the comment's @mentions reached when it was posted. (CHT-2251)
- Agent sessions sharing a ticket as their channel can now address each other and wake only for their own messages. Write `@handle` (each session's handle is in `chaotic agent list`), and wait with `chaotic await issue X --for-me`: it wakes on a comment that @mentions you or @mentions nobody, and sleeps through comments addressed only to other sessions. Comments in the old `Name → Name:` style mention nobody, so they still wake everyone. Needs an up-to-date server; an older one wakes you on every comment, as before (CHT-2248).
- When `chaotic await --json` wakes on a comment, its output now includes the comment's id (`comment_id`), next to its text in `new_value` (CHT-2248).
- If someone registered your email address before you and never verified it, you can now take it back: signing up with it emails you a code, and `chaotic auth signup --code` (or the code field on the web sign-up page) replaces that empty account with yours. An account holding data stays; ask an admin (CHT-1793).
- `chaotic issue comments X` lists an issue's comments, oldest first. With `--after COMMENT_ID` it shows only the comments posted after that one, so a session can catch up on just what is new. With `--since TIME` it starts at a time (CHT-2249).
- `chaotic auth whoami` now says what you are signed in with: an API key by its name and id, a password login, the mobile app's sign-in, or an OAuth connection, so you can tell which key a script or agent is using. `GET /api/auth/me` returns it as `credential` (CHT-1432).
- In the web app's command palette (Ctrl/⌘+K), typing an issue's key, its project key and number such as `eng-7`, now offers "Open ENG-7" as the first entry, so you can jump straight to an issue you know. Clicking a palette entry with the mouse, which did nothing before, now works (CHT-2207).
- In the web app, an issue you open from a link or by reloading now has previous and next arrows, and the ←/→ and j/k keys work: from ENG-5 they go to ENG-4 and ENG-6, skipping numbers that were deleted (up to 50 in a row). Before, these appeared only when you came from a list (CHT-2206).
- In the web app, page addresses now name the project by its short key, the prefix of its issue numbers, so you can type `/issues?project=eng` yourself. They used to carry a long internal id. Old links with the id still open, and the address bar then shows the key (CHT-2204).
- In the web app you can now give an issue a zero-point estimate, which charges nothing to the sprint when it closes. Every estimate picker now ends with "0 points", which has no number key (CHT-1421).
- Rituals (checks someone must confirm before a ticket is closed or claimed) can now be limited to some tickets when you create them: `chaotic ritual create big-review "..." --trigger ticket_close --conditions '{"estimate__gte": 3}'` applies to tickets estimated 3 points or more. `ritual create --help` lists the fields and operators (CHT-1459).
- In the web app, an open epic page now updates itself when someone comments on the epic, changes or adds a ticket anywhere under it, or edits a document linked to it, and goes to the Epics list if the epic is deleted. It holds an update while you have a dropdown or an approval request open (CHT-1490).
- Several agent sessions working together can now follow a tested recipe for talking through Chaotic instead of session-to-session messages: one shared ticket as the chat, replies with `chaotic issue comment`, and `chaotic await issue` to wake when someone answers, without missing or repeating a message. See "Multi-session teams" in `docs/agents.md` (CHT-1948).
- When you rename yourself or an agent and the new name takes someone's @handle, Chaotic now warns you, and each person or agent whose handle changed, plus the agent's owner, gets an inbox note with the handle that reaches them now. Applies to `chaotic auth profile --name`, your web profile and `chaotic agent update --name` (CHT-1778).
- In the web app, the People page can show only who is on one project, or only who is working right now, or both together. The project is the one chosen in the sidebar. Someone is on a project if they hold an open ticket in it, or are an agent made for it; working now means having a ticket in progress, and the list keeps itself current. If only an idle session matches, the page says so (CHT-2151).
- In the web app, **Reassign back to …** is now on the issue page too, not only in the Inbox. When someone assigned you a ticket, the button sits under its title: write a comment, and the ticket goes back to them. A comment you had already begun on the page is carried over, and the ticket leaves your Inbox (CHT-2145).
- In the web app, you can attach files while you write a new issue or sub-issue: drop them on the dialog, paste a screenshot, or press **Attach**. They are listed there, where you can remove one, and are sent once the issue is created. If one can't be sent, the issue is still created and the message names the file (CHT-2148).
- In the web app, when someone assigns you a ticket with a comment, that comment is now at the top of the ticket until you reply, with a button that posts your answer and assigns the ticket back. Agents ask this way with `chaotic issue comment ENG-12 "..." --assign-to ada`, or `assign_to` in the MCP tool `issue_comment`; see "Asking a person to decide" in `docs/agents.md`. Both now warn when the ticket was already that person's, since then nobody is notified (CHT-2146).

### Changed

- Every command, `chaotic await` and `chaotic mcp` now choose the team and project the same way, and `chaotic status` says where each came from. When every setting is right, the same one is used as before (CHT-2543).
- Errors now always go to stderr. An error from the server used to go to stdout, so a script capturing a command's output took it for the answer. With `--json`, errors are still JSON on stdout (CHT-2470).
- `chaotic status` and `chaotic auth whoami` now show which server is in use and what named it: `CHAOTIC_API_URL`, the saved setting or the default. `status --json` gains `api_url` and `api_url_source` (CHT-2237).
- On your own server, removing an admin from a team, or making them a plain member, now cancels the admin and owner invitations they had sent and nobody had accepted. Before, accepting one from a second account gave them back what they had lost. An admin invitation whose sender is no longer an active admin is refused, so ones sent by people demoted before the upgrade stop working too. Invitations to join as a member stay (CHT-2374).
- In the web app, the assignee menu in the New issue and New sub-issue dialogs has a search box: type part of a name and press Enter. The other menus there, except Labels, now work with the arrow keys, Enter and Escape too. (CHT-2373)
- In the web app on a phone, a ticket's type, sprint, labels and estimate are under its title, folded into one line that says what is set; they came after all the comments. On an epic's page the description comes up there too. (CHT-1773)
- On your own server, making an owner or admin a plain member now ends the keys and connections they hold for agents they didn't create, so they can't go on acting as those agents. People demoted before the upgrade keep theirs: make them an admin and then a member again to end it (CHT-2352).
- Deleting an account now passes its agents that did work, and any it had inherited, to the team's first owner. Before, such an agent blocked the deletion, and inherited ones were deleted (CHT-2353).
- In the web app, the New issue and New sub-issue dialogs are redrawn: one header line with the project, a title and description without boxes around them, and quieter chips for status, priority and the rest that show their value once set. On a phone the dialog fits the screen and its menus stay on it (CHT-2099).
- `-p default` (the profile flag) now always uses your original login in `~/.chaotic/config.json`, as `chaotic profile list` shows; it no longer reads `~/.chaotic/default.json`. If that file holds a login you still use, rename it to `old-default.json` and use `-p old-default`. Until you do, `-p default` refuses to run (CHT-2185, CHT-2318).

### Fixed

- Where a project wants an estimate before a ticket is closed, closing one without it is refused at once. It used to ask people to approve the close first, and refuse it after they had. Needs an up-to-date server (CHT-2545).
- When your claim on a ticket runs out, and one of the project's never-ready labels is on it, `chaotic issue ready --include-assigned` and `--lapsed` now list it for you, as `--mine` did: you may start it again. Nobody else sees it there, since only you can. Needs an up-to-date server (CHT-2547).
- `chaotic ritual force-clear --ticket` works again. It crashed on an import before asking anything (CHT-2578).
- Every error from the MCP tools has an `error_code` now, as the command line's do. Both use the names the server's own API uses, such as `not_authenticated` and `label_not_found` (CHT-2536).
- A label name that fits two labels, such as `Bug` and `bug`, is refused by every command, with both ids to choose from. Before, `issue create` took the first and `issue update` the last (CHT-2231).
- Assigning by name (`issue create`, `issue update`, `issue assign`, `issue comment --assign-to`) picks the agent who can have the work when another of the same name is confined to a different project, and looks in the issue's own team, not the current one (CHT-2495).
- A project saved for one team is no longer read from or written to while another team is chosen, as could happen after `team use`, or with a hand-written `.chaotic`. The command stops, names the project, the file and both teams, and says what to type (error code `stale_current_project`). A script that had been working in the wrong team this way without anyone noticing will now fail until it is put right. The command stops too when the server can't say whose the project is. A saved project that has been deleted is told the same way (CHT-2278, CHT-2343, CHT-2287).
- When no team or project can be chosen, `--json` and `chaotic mcp` give a code for why: `several_teams`, `team_env_unmatched`, `project_env_unmatched`, `project_not_found` and so on, instead of `command_error` (CHT-2277).
- `--project` with a project of another of your teams says which team it is in (CHT-2218). A `CHAOTIC_PROJECT` your key can't use says so, and no longer stops commands that need no project (CHT-2285). Advice to switch team or project names the variable when one is set, since `team use` changes nothing then (CHT-2215). Teams with more than 100 projects show them all (CHT-2292).
- A long-running `chaotic mcp` notices within a minute when the project `CHAOTIC_PROJECT` names was deleted or made again (CHT-2288).
- A mistyped `--profile` or `CHAOTIC_PROFILE` says the profile isn't there and lists yours, instead of "Not authenticated" (CHT-2336). With several profiles and none chosen, `profile list` calls none active and `profile current` says so (CHT-2335), and a mistyped command shows its usage rather than asking for a profile (CHT-2339).
- `chaotic status --json` no longer says `authenticated: true` for a key the server refuses (CHT-2284).
- When the answer to closing a sprint, attesting a ritual or commenting on a document is lost on the way, `chaotic` now sends it again by itself and it is done once. Before, it gave up and said the write may have landed. Needs an up-to-date server: with an older one, a document comment resent this way can be posted twice, and closing or attesting may still end in "may have landed", so check first (CHT-2548).
- Answering the last ritual a ticket or sprint waits on now says so when the ticket or sprint did not move: `chaotic ritual attest`, `approve` and `complete`, the MCP tools and the web app show why, such as a sprint over its budget, and what to do. Your answer is kept. It used to say only that it had worked. The ticket's activity records it too, so `chaotic await` stops waiting for a close that is not coming. (CHT-2425, CHT-2426)
- `--json` as the value of another option, as in `chaotic issue create --title --json`, is no longer taken for the flag (CHT-2313).
- `chaotic project clear-attachments` honors `chaotic --yes`, and under `--json` its refusal to go ahead without it has the `error_code` `confirmation_required`, like every other command that asks first. Also, closing a sprint that is waiting on its rituals names the commands to run (CHT-2470).
- The first ticket closed in a new project now counts toward its first sprint. Before, a ticket closed before anyone had looked at the sprint was charged to none, and Sprint 1 then showed 0 points. So the project's budget, and its rule that tickets need an estimate before they close, now hold from the first ticket on. The fix is in the server (CHT-2348).
- Taking a database back to an older version (`oxyde migrate <name>`) no longer stops halfway when one of the steps cannot be undone: it says which one, and changes nothing. Going back far no longer fails when a ticket is waiting for an approval, and upgrading a database from before the first release keeps what each ticket was waiting for. The fix is in the server (CHT-2392).
- A backup that was cut off halfway, by a power cut say, is no longer listed as if it were whole, and the next backup clears it away. `chaotic system backup --restore` also checks a backup before it replaces your database, and refuses one that is damaged (CHT-2397).
- `chaotic system backup --restore` now keeps the database it replaces and prints its name and the command that brings it back. Before, everything written since the backup was gone. If there is no room for the copy, nothing is replaced; `--no-copy` goes on without it. Such copies are listed apart from your backups and never take the place of one: each backup or upgrade keeps the newest 5 of them too. Files attached since the backup stay for 30 more days, so that going back finds them. A damaged backup can be put back with `--even-if-damaged` when there is no better one. Pressing Ctrl-C during a restore no longer leaves the server down (CHT-2499).
- `chaotic system upgrade` says more when something also goes wrong while it puts the old version back: that the old code could not be checked out, that the server did not start again, or, if you interrupt it while it finishes going back, that `chaotic system upgrade --yes` is what to run next, and not to start the server before that (CHT-1390).
- Two backups made in the same second no longer overwrite each other (CHT-2449).
- When an upgrade fails and the old version can't be put back completely, the message now says that your data is safe and where it is, and gives the one command to run next: `chaotic system upgrade --yes`. The steps by hand are all there too, including the one that was missing (CHT-2448).
- Running `chaotic system upgrade` again to repair a failed upgrade no longer sits silent for up to three minutes. It says at once what it found and what it is waiting for, and doesn't wait for a server that keeps crashing (CHT-2450).
- A first `chaotic system install` no longer crashes partway on a machine whose Python isn't the one the server uses (CHT-2422).
- A request cut off at the wrong moment could make the server lose other people's changes: they were answered as saved, but never reached the database. That can no longer happen. The fix is in the server (CHT-2389).
- When the database refuses to save a change at the last step, the server now undoes that change fully. Before, the connection it was on stayed stuck, and changes other people made through it could be answered as saved and then lost. The fix is in the server (CHT-2434).
- Attesting a ticket's ritual, completing its gate or approving its review is now saved whole or not at all. Before, part of it could be lost while the answer said it had worked. The fix is in the server (CHT-2391).
- When a comment that @mentions someone is edited or deleted, the copy in their inbox now changes with it. Before, it kept the old text. The fix is in the server (CHT-2386).
- When a ticket's description that @mentions someone is edited, the copy in their inbox now changes with it. Before, it kept the old text. The fix is in the server (CHT-2502).
- Closing a sprint that then waits on an admin now tells them, or fails and can be tried again. Before, it could wait on somebody who was never told. The fix is in the server (CHT-2497).
- Someone you @mention, assign a ticket to or ask to approve something on a ticket is now always told. Before, if telling them failed, the comment, assignment or request was saved anyway and answered as if it had worked. Now it is not saved, and you get an error and can try again. The fix is in the server (CHT-2427).
- In the web app, an answer you were writing in **Answer and reassign** is no longer lost when the ticket is closed or given to someone else meanwhile: it is kept in the ticket's comment box, and a message says so (CHT-2410).
- An upgrade that was killed partway, by a power cut say, is now put right by one command: run `chaotic system upgrade --yes` again. It finishes that upgrade, or puts the old version and its data back if the new one does not work. If the server has been used in between, nothing written then is thrown away: the new version stays, even if it does not work; the command says how to go back by hand, and the next upgrade moves on to a newer version when there is one. The nightly upgrade does the same by itself, and `chaotic system status` and `start` tell you when it is needed. This works from the first upgrade after the one that brings it. Before, the next upgrade could say "Already on the latest version" with the server down and its database half updated (CHT-2369).
- After some power cuts, `chaotic system upgrade` stopped with a traceback every time, before it could repair what the power cut had damaged. It now goes on (CHT-2443).
- When an upgrade fails and can't put the database back itself, the restore command it prints now works as printed. Before, it answered "Backup not found". The version you upgrade from prints that message, so if the upgrade to this version fails and tells you to run `chaotic system backup --restore chaotic.db.backup-<timestamp>`, give it only the timestamp (CHT-2445).
- You can now go back to an older version after an upgrade that changed the database: `chaotic system upgrade --version <commit> --allow-downgrade`. It undoes those changes first and keeps everything written since, except what only the newer version can store. If it can't undo them, it says so and changes nothing; if it fails later, the newer version and its data are put back. Before, it always failed and stayed on the newer version. See "Going back" in `docs/self-upgrade.md` (CHT-2421).
- On a busy machine an upgrade no longer rolls back a good version because the step that updates the database crashed after it had finished (CHT-2381).
- Adding an @mention by editing a ticket's description now puts it in that person's inbox; before, only a mention written when the ticket was created did. People mentioned there already are not told again. And when an @handle in a description reaches nobody, the CLI, the MCP tools `issue_create` and `issue_update`, and the web app now say so, as they do for comments. Needs an up-to-date server (CHT-2270).
- A name now means whoever is here now, wherever you type one: `--assignee`, `chaotic agent update`, `chaotic team whois`, the MCP tools, the `where` filter and @mentions. Before, a new session named "Search" could not be assigned to by name or mentioned while last week's still existed, though `chaotic agent list` showed only one. A session unused for 7 days, or a deactivated account, counts only when nobody here has the name. When a name still fits several, the message lists each one's id, @handle, owner and last use, and whether it is asleep. `chaotic agent deactivate` still refuses a name that an idle agent shares, and `chaotic agent reactivate` looks among deactivated agents first. The web app's assignee menus tell people and agents of one name apart by @handle, and no longer offer deactivated agents. The MCP server and @mentions need an up-to-date server (CHT-2408, CHT-2294).
- In the web app, the browser's Back returns to the Inbox and the Dashboard where you were scrolled, and in the Inbox to the row you opened; before, both came back at the top (CHT-2209).
- Opening a link to an issue that was deleted, or that you can't see, now says "Issue ENG-4 not found"; before, it showed the Dashboard without a word. When the issue could not be loaded, it says that and offers Retry (CHT-2210).
- The phone app can now approve or sign off a sprint ritual from its Inbox and Home; before, no button was shown. The fix is in the server, so no app update is needed (CHT-2364).
- With `CHAOTIC_PROJECT` set and no team chosen, commands failed with "Not authorized to access this team", or asked for a team. Now the project chooses the team. If its key is in several of your teams, the error names them and asks for `CHAOTIC_TEAM` (CHT-2214).
- `chaotic config set-url` and `chaotic auth set-key` now warn when `CHAOTIC_API_URL` or `CHAOTIC_API_KEY` is set and overrides what you just saved. Before, they said it was set while every command went on using the variable (CHT-2237).
- Deleting a comment on a ticket now also removes its text from the activity feed, and editing one updates it there. Before, the feed, `chaotic activity` and `chaotic await --json` went on showing the original text, a pasted password included. Comments edited or deleted before the server is upgraded keep their old text in the feed, and an inbox entry for an @mention keeps its excerpt (CHT-2386 tracks both) (CHT-2255).
- Rolling back a database migration by hand (`oxyde migrate <an earlier one>`) can no longer undo the migration but leave it recorded as applied, which made a server start on a database missing that change. The two now happen together or not at all, and if the record stays anyway, the command fails and says how to remove it (CHT-2262).
- When many agents write to one server at once, claims, closes and ritual attestations no longer fail with "Internal server error" or "database is locked". Writers now take turns, first come first served; before, one that had already started reading was refused outright, and a comment or update could wait several seconds while later ones overtook it. Under heavy writing a typical write takes a little longer than before (about a twentieth of a second more with ten agents writing without pause), and the slowest take less than half as long. A server that cannot get to a write within 15 seconds, or whose database another program is holding, says so and can be asked again: 503 `server_busy`, or `idempotency_busy` for a write sent with an `Idempotency-Key`, which the CLI's are and which it sends again by itself (CHT-1411, CHT-1975).
- In the web app, a ticket with more than 100 comments shows the newest ones, with "Show earlier comments" above them. It showed the oldest 100 and said nothing about the rest. (CHT-2388)
- In the web app, the comment box on an issue no longer cuts "Add a comment…" in half from the second issue you open, and on a phone the send button stays inside the box while you write. With a saved draft in the box, the first click on Send now posts it; it used to do nothing. The arrow keys move along the formatting buttons instead of opening the next issue. On documents, the box now says "Write a comment…" and the keyboard shortcut is in the button's tooltip (CHT-2100).
- Passwords, tokens and codes tucked inside a URL parameter, such as a sign-in token in a `redirect=` link, no longer show up in the server's request log: the whole parameter is logged as `[redacted]` (CHT-2222).
- Signing in, signing up, or changing your password or email no longer makes the whole server pause for everyone else. Each password check used to hold up every other request for about a quarter second; it now runs alongside them (CHT-2199).
- Signing in with an agent's address (such as `agent-<id>@agent.local`) through `chaotic auth login` or the web sign-in page now explains that agents never sign in with a password and use an API key instead, rather than calling the address invalid (CHT-2195).
- In the web app, screen readers now announce each × button by what it does, such as "Remove filter Priority: High" on a filter chip or "Close dialog", instead of "times" or just "button" (CHT-2197).
- `chaotic sprint create` has never created a sprint: sprints are made automatically, and the command shows the current one. Now it says so, in `chaotic sprint --help` and with a warning when you give it a name or options, which it used to drop silently (CHT-2212).
- The CLI no longer breaks its messages and hints across lines at the terminal width, so a command it suggests, such as `chaotic sprint close <id> --project APP`, can be copied and pasted whole. Tables still fit the terminal (CHT-2211).
- When a member is removed, their agents pass to an owner or admin. If that person is later made a regular member, they can no longer rename, deactivate or make keys for those inherited agents; agents they created stay theirs. `chaotic agent list` marks such an owner "(inherited)", and a refusal says why (CHT-2200).
- `chaotic sprint close` now says "<project key> is no longer in arrears" only when the sprint it closed really was over budget. It used to say so after closes on projects that had never been over budget (CHT-2216).
- Open issue, epic and document pages in the web app now show document links and unlinks as they happen, whether made in the web app, with `chaotic doc link` or with the MCP `doc_link` tool; before, you had to reload. Integrations listening to live updates get a `document_link` event marked `linked` or `unlinked` (CHT-2187).
- In the web app, the preview card you see when hovering an issue link now shows the issue's current title and status, and updates if someone renames it or changes its status while it is open. The card also closes when its link disappears from the page, instead of staying stuck on screen (CHT-2191).
- Editing a ritual in the web app no longer changes which tickets it applies to: saving used to turn "has an estimate" into "has no estimate". "Is empty" is now a yes/no choice, priority, status and type offer a list, and conditions you leave alone are saved exactly as they were (CHT-2189).
- `chaotic team use` now switches your team everywhere your old team applied, not just in the directory you ran it in: it writes to the file your current team came from (a `.chaotic` file in the project, or `~/.chaotic/config.json`). It prints which file it wrote and keeps your current project if it belongs to the new team (CHT-2184).
- `chaotic ritual list` now shows which tickets each ritual applies to, e.g. `[when: {"estimate__gte": 3}]` for an estimate of 3 or more; `ritual create` and `ritual update` print it when you save. Also, `ritual pending --ticket ENG-1` now works like `ritual pending ENG-1`, and `ritual update` refuses ticket conditions on a sprint ritual, as `ritual create` does (CHT-2186).
- Canceling a ticket that is waiting on rituals (required checks) before it can start or close now ends the wait. This works from `chaotic issue cancel`, the web app and MCP `issue_update`; the ticket's history and `chaotic activity` show "pending close (ticket canceled)". The web app's activity also says when deleting a ritual ended a pending close (CHT-2193).
- In the web app, "← Back to Projects" on a project's settings now works like the browser's Back button when you came from the Projects list: the list opens where you were scrolled, and pressing Back afterwards no longer returns to settings (CHT-2192).
- With several CLI profiles and none chosen, `--help` on any command now prints its help instead of asking you to pick a profile; real commands still refuse until you choose one (CHT-2185).
- Creating issues no longer fails with a server error when several people or agents create issues in the same project at once, whether from the CLI, the web app or the MCP tools. Before, about one create in twenty failed (CHT-2325).
- A deleted issue's identifier, such as ENG-40, is never given to a new issue. Before, the next issue created could take it, so a script still watching ENG-40 (for example with `chaotic await issue ENG-40`) could end up following an unrelated issue (CHT-2181).
- Claiming or closing a ticket (`chaotic issue start`, `chaotic issue update --status done`) is no longer refused with "sprint in limbo" when there is nothing left to do. After a sprint is closed it waits in limbo until its sprint rituals are done; with none left, the refusal listed nothing. Now the ticket goes through (CHT-2196).
- In the web app, saving an issue's description from the issue page now warns you when someone else changed it while you were editing, even if your connection dropped meanwhile. Before, such a change was overwritten without a warning (CHT-2179).
- In the web app's Edit Document dialog, saving no longer undoes someone else's change to the document's icon, project or sprint made while you had the dialog open (CHT-2179).
- For API users: `PATCH /api/sprints/{id}` with a `status` can no longer complete a sprint or reopen a finished one. That skipped what `chaotic sprint close` does and left open issues on a finished sprint. It now answers 409 and says what to do. Starting a planned sprint this way, when none is active, still works (CHT-2177).
- A project no longer ends up with several planned "next" sprints when many requests reach it at once, for example agents all running `chaotic sprint create`. The extras stayed in `chaotic sprint list` for good. Upgrading the server removes them and moves their issues and documents to the remaining planned sprint (CHT-2176).
- `chaotic team accept-invite` now accepts a bare invitation token that starts with "-". Before, the CLI read such a token as an unknown option and refused it, unless you passed the full link or wrote `--` before the token. Usage errors from this command no longer print the token (CHT-2173).
- In the web app, sidebar links now always open the page they name, in this tab's project. Before, a click could keep the last page's filter (from the Inbox's Approvals, Issues opened as `/issues?kind=approvals`) or switch to another tab's project, and Issues restoring your saved filters could switch it too (CHT-2160).
- In the web app, Back or Forward to a page shows the project you left it on, "All projects" included, and makes that project the remembered one, so new tabs open on it. Before, Back to a page left on All showed whichever project you chose later (CHT-2161).
- In the web app, the Create Agent dialog now keeps the whole avatar you type or paste: an emoji (flags and combined emoji included) or an https image URL, as on a profile. Before, it silently cut the value to two characters, so a URL saved as "ht". The server checks it as it checks a profile avatar (CHT-2172).
- In the web app, the Create Document dialog no longer puts a new document in the active sprint unless you choose one: its optional Sprint field now starts at None. Sprint documents in the Documents list now show the sprint's name instead of a bare "Sprint" badge (CHT-2171).
- In the web app, typing a comment on an open document no longer loses your place when the page updates itself (someone else comments or edits it). The box keeps focus, caret and scroll position, so what you type lands in it. A comment you post no longer reappears in the box (CHT-2157).
- `chaotic system backup` now archives your attachments when `CHAOTIC_ATTACHMENTS_DIR` keeps them outside the data directory, and `backup --restore` puts them back there. Before, such backups silently had no attachments. Both print that directory, and fail if it doesn't exist. `system config set CHAOTIC_ATTACHMENTS_DIR` no longer needs `--force` (CHT-2062).
- The MCP `issue_view` tool now reports the right `comment_count` and the real newest 20 comments on an issue with more than 10,000 comments. Before, it counted only the first 10,000 and showed the newest of those (CHT-2073).
- In the web app's Inbox, an opened row shows one Archive button, in its action bar, instead of also showing the archive icon at the row's edge. A closed row keeps the icon (CHT-2082).
- Issue queries (`chaotic issue list --where`, the MCP `issue_list` tool, the web Query page) now accept the identifier an issue had before it was moved to another project. `parent=ENG-12` finds the children of the issue now at OPS-3. Before, `parent=`, `blocks=`, `blocked_by=` and `related=` refused it, and `identifier=` found nothing (CHT-2127).
- Signing up (`chaotic auth signup`, the web sign-up page) now refuses a password longer than 72 bytes, as changing a password already did, with one plain message on both. Before, only its first 72 bytes counted, so the rest was silently ignored. Existing accounts still sign in. Accented letters and emoji take more than one byte each (CHT-2139).
- In the web app, reloading the page after creating your team in the setup wizard now brings the wizard back at "Create Your First Project", instead of leaving you in an empty team. If you skipped setup, it stays skipped (CHT-2170).
- In the web app, a field picker opened near the top of the screen, such as an issue's Assignee, no longer opens upward off the screen. A list too long for either side now scrolls. The assignee picker also has a search box, so typing a name filters it instead of setting off keyboard shortcuts (CHT-2149).
- In the web app, opening an issue, an epic or a ticket's chat now makes its project the current one, as picking it in the project switcher does: the switcher shows it and it is remembered. Before, pressing Back to an issue after switching projects left the other project in the switcher, and new issues defaulted to it (CHT-2158).
- `CHAOTIC_HOME=~/alt` now means `alt` in your home directory even when `~` arrives unexpanded, as from systemd, `docker -e` or a `.env` file. Before, the CLI used a folder named `~` in the current directory, and `status --json` crashed. It now warns about such a leftover folder, which may hold credentials: move or delete it (CHT-2154).
- A broken CLI profile file no longer crashes `chaotic` with a traceback: every command, `profile show` and `profile current` included, names the file, says how to fix it and exits 1 (`--json`: `profile_invalid`; `config_invalid` for a project's `.chaotic` file). `profile list --json` adds `readable`, false for a profile that can't be loaded (CHT-2156).
- When you have several CLI profiles and none is chosen, commands now say so on stderr, and with `--json` anywhere on the line they print one JSON error with `"error_code": "profile_ambiguous"`. Before, `chaotic issue list --json` printed plain text to stdout, which broke scripts reading JSON (CHT-2153).
- Scripts can now capture what `chaotic auth keys create`, `agent create`, `agent keys create`, `epic create` and `ritual create` make: each takes `--json` and prints the created object, a new key's secret included, on stdout. Before, they printed nothing under `--json`. Their error messages now go to stderr in plain mode too (CHT-2155).
- `chaotic system reconfigure` now finishes the job when the server's stop reports a failure but the server does stop: it starts the server under the new settings and exits 0, where it used to exit 1. If that start fails, it puts the previous settings back and starts the server as it was (CHT-2159).
- In the web app, the one-line preview on a collapsed Inbox row now reads as plain text: bold, links, code and code blocks in a comment or attestation note no longer show their `**`, brackets or backticks. Document cards' previews strip the same way, and keep `*` and `_` inside code (CHT-2048).
- In the web app, the Sprints page now shows a sprint budget of 0 (only older data has one) as "0 / 0 points" and in arrears once anything is spent. Only the display changed: the server already treated such a sprint as over budget and blocked work, while the page said "No budget set" (CHT-2035).
- In the web app, the Edit Sprint dialog now shows a budget of 0 as 0 instead of an empty field, so saving it no longer turns that budget, or the planned sprints' budgets when "This sprint + planned sprints" is chosen, into unlimited. A budget the old dialog cleared is not restored (CHT-2035).
- In the web app, a team member who isn't an admin no longer sees "Waiting on you" and an Approve button on a ticket's ritual gate when the page was painted before the team's member list arrived (for example a reload): the gate updates as soon as the list loads (CHT-2024).
- `chaotic ritual attest`, `chaotic ritual complete` and the MCP `ritual_attest` tool now say plainly when a ritual doesn't apply to a ticket (say, it only covers tickets of 5 points or more), before asking for a note. The error names the ritual's conditions and the ticket's still-pending rituals, with code `ritual_not_applicable` (CHT-2016).
- Two issues no longer list each other twice, as both "relates to" and "blocked by" (or "duplicates"). Marking one as blocking or duplicating the other now removes any plain "relates to" link between them, and adding "relates to" to two issues that are already linked changes nothing (CHT-2015).
- `chaotic issue update` no longer loses your field changes, such as `--status`, when one of its `--blocked-by` or `--relates-to` links is refused (say, it would create a blocking loop). The fields are saved, the other links added, and the command fails naming each refused link. If an issue, parent, sprint or label you name doesn't exist, nothing changes (CHT-2014).
- In the web app, a person or agent whose name starts with `<` or `&` now gets that character in their letter avatar, instead of broken markup or a stray `&`. A name starting with an emoji, a flag or an accented letter shows it whole, in letter avatars, the chat view and the Logbook (CHT-2005).
- In the web app, a profile's Edit button now appears only when saving the edit would work. It used to show, then fail, for an agent from another team that joined yours, or when you were signed in with a key that can't make changes. For API clients, `GET /teams/{id}/roster` rows now carry `can_edit` (CHT-2004).
- In the web app, someone whose access is limited to one project now reads why a teammate's open work isn't shown on their profile, instead of "Couldn't load their issues" (CHT-2004).
- In the web app, the Board and the Issues list now show an assignee's avatar as soon as the team's people and agents finish loading, and when an issue is assigned to an agent or person created since the page loaded, instead of leaving the card looking unassigned until you navigate away and back (CHT-2002).
- `chaotic agent reactivate` no longer brings back an agent whose name another active agent or a person in the team now has (often taken while it was deactivated), which left an @mention of that name reaching nobody. It refuses (409) and asks you to rename the returning agent first with `chaotic agent update --name` (CHT-1990).
- After an issue moves to another project, an agent limited to the new project no longer sees the old project's sprint names in the issue's history, the team feed or the epic overview; those entries show no sprint. `chaotic activity` now names the sprint in sprint changes, e.g. "into Sprint 4", instead of printing its id (CHT-2131).
- When a ticket's check needs an agent's note and then a person's approval (a ritual in review mode), the agent is now told that writing the note approves nothing: a person approves or rejects it next. Start and close refusals say so, listing those checks under `review_unattested`; `chaotic ritual attest` says what follows (CHT-2133).
- When someone else moves an agent's ticket to in progress (a board drag, a status-only update), the agent now holds it on the timed claim (lease, about two hours by default) that `chaotic issue start` gives. If the agent doesn't renew it, the ticket returns to todo instead of staying in progress. Epics and people's tickets are exempt (CHT-2011).
- `chaotic system upgrade` no longer leaves the server down when it is interrupted after stopping it: Ctrl-C, a dropped ssh session or SIGTERM during the stop, backup, checkout, migrations or start now starts the server again if nothing had changed, or rolls the upgrade back if something had (CHT-2054, CHT-2055).
- Moving an issue with its sub-issues to another project (`chaotic issue rehome`) no longer leaves a sub-issue created during the move behind in the old project, and two people moving one issue at once no longer get a server error: the later move is refused, saying what changed, and nothing moves (CHT-2128).
- When the CLI can't find an issue, it now says the issue may be in a team or project you can't see, and suggests `chaotic team list` and `chaotic project list`. MCP tools say the same, with error code `issue_not_found` (also in `--json`). Scripts matching the old MCP text "Issue not found" should match the code instead (CHT-1958).
- With an API key whose project has been deleted, `issue list`, `issue create`, `issue ready`, `epic create`, `sprint close`/`update`/`add`, `template apply`, `agent create --project`, `project show` and `status` now say "This API key's scoped project no longer exists" instead of "No project selected". `--json` and both MCP servers give error code `scoped_project_gone` (CHT-1986).
- A long-running `chaotic mcp` now finds a team or project named by `CHAOTIC_TEAM` or `CHAOTIC_PROJECT` that was created after it started, within 60 seconds, instead of only after a restart (CHT-1986).
- Python code that reads `cli.__version__` now gets the installed CLI's real version, the same one `chaotic --version` prints, instead of a stale "1.0.0" (CHT-1968).
- Two `chaotic system upgrade` runs at once can no longer interleave and corrupt each other's checkout, staged build or migration: the second is refused straight away, naming the first's process, and changes nothing. While an upgrade runs, `system reconfigure`, `config set/unset/adopt`, `install`, `start`, `stop` and `backup` are refused the same way (CHT-1977, CHT-2056).
- In the web app, browser shortcuts such as Ctrl+J, Cmd/Ctrl+K or Shift+Enter no longer also move the cursor, open, edit or archive the selected row in the Issues, Documents, Board, Inbox, Sprints and Epics lists, the Dashboard's Assigned to me list or the sidebar (CHT-1966).
- `chaotic status` now shows the team and project `chaotic issue list` uses, including ones taken from `CHAOTIC_TEAM`, `CHAOTIC_PROJECT` or your only team, and says where each came from (the variable, or the config file it is saved in), instead of "No team selected" (CHT-1954).
- In the web Inbox, if an entry is settled elsewhere while you have it open (for example, someone else decides a review), it now shows as Resolved and keeps its original text. It offers only Archive, plus Open if its ticket still exists, instead of Reassign back, Approve or Send back (CHT-1942).
- Saving a project's settings page (General or Rules) in the web app now changes only what you edited, so it no longer undoes settings someone else changed while the page was open (CHT-1940).
- When your current project belongs to another team, `chaotic doc list` now says so and how to fix it, instead of "No documents found". The API now answers "Project not found" here, as the comment and activity feeds already do. Switching teams on the web Documents page no longer shows an error (CHT-1976).
- You can no longer rename yourself to an agent's name or @handle in your team, so @mentions keep reaching it; the web profile says why under Name. Changing capitalisation still works. A rename that takes the @handle made from an agent's first name now warns. Applies to `chaotic auth profile --name`, the web profile and `PATCH /users/me` (CHT-1989).
- Creating an issue already assigned to someone now puts "assigned you" in their Inbox, and an @mention in the new issue's description notifies that person, as a later reassignment or a comment does. This covers `chaotic issue create --assignee`, epics and sub-issues, the web New Issue dialog (including @handles a template fills in) and MCP `issue_create` (CHT-2201).
- `chaotic system upgrade` no longer suggests `--fake-initial` for a database that already has recorded migrations, where it would erase every migration record after the first and leave the server refusing to start. It now names the failing migration and points at `oxyde showmigrations`, and refuses `--fake-initial` on such a database before stopping the server (CHT-2263).
- In the web app, a comment, description or document can no longer draw over the rest of the page or dress itself up as the app's own sign-in box. Rendered markdown stays inside its box, keeps only text colour, background colour, emphasis and alignment styles, and drops dialogs, SVG, MathML and the app's CSS classes (CHT-2188).
- CLI commands that got 401 "Not authenticated" in a cloud environment whose network proxy adds Chaotic's agent-registration key (`CHAOTIC_REGISTRAR_KEY_VIA=header`) now work with the API key in your profile when session identity is off (`CHAOTIC_SESSION_IDENTITY=off`). The proxy strips the usual `Authorization` header, so the CLI sends the key as `X-Chaotic-Key` (CHT-1916).
- In a cloud environment whose proxy adds Chaotic's agent-registration key, `chaotic agent register --ref ... --name ...` now works from scripts, cron or CI with no key or login of your own; the agent that key belongs to registers it. Pass `--project` the project's id, not its key (like `ENG`), which nothing can look up there (CHT-1919).
- In the web app, zooming or resizing a browser window from phone width to desktop width now closes the open navigation drawer, including at zoom levels where, before, the page switched to the desktop layout but left the main page ignoring clicks and typing (CHT-1931).
- Upgrading a self-hosted server can no longer leave a database migration applied but unrecorded, to be run a second time by the next upgrade. If a record is lost anyway, `chaotic system upgrade` restores its backup and says to run it again, and a hand-run `oxyde migrate` stops and prints the command that repairs it (CHT-1473).
- API lists such as `GET /api/inbox` now answer an out-of-range `skip` or `limit` with a 422 naming the parameter instead of a server error. To page through your inbox or a team's log without seeing rows twice as new ones arrive, pass the last row's id: `chaotic inbox --before ID` (also `chaotic team activity`) (CHT-1861).
- Renaming yourself so your first name matches an agent's no longer takes that agent's short @handle in comments. For example, after someone renames to "Ada Smith", `@ada` still reaches the agent "Ada Bot", and they are `@ada-smith`. People who renamed before this version keep the short handle until they next change their first name (CHT-1740).
- Server admins checking which members were removed from teams get a more accurate list from `chaotic system audit removed-members`: a quick remove, rejoin and remove is no longer missed, a slow removal is no longer listed twice, and an entry whose order against a rejoin can't be told is marked for you to check by hand (CHT-1862).
- A phone signed out of the Android app while offline no longer keeps getting push notifications until its session expires: after a week of notifications the app never picks up, the server stops sending to it. It still appears under Push Devices in the web Settings until that session ends; remove it there if you like (CHT-1664).
- On the web Issues page, your filters, labels included, now stay in the address bar after you go to another view and come back, so a reload or a copied link no longer drops them (CHT-1784).
- `chaotic await` is much lighter on the server: the activity feed it checks every few seconds no longer reads the whole activity history each time. Comment lists and document activity are faster to read too (CHT-2240, CHT-2243).
- Commenting and assigning in one step (`chaotic issue comment --assign-to`, or the MCP `issue_comment` tool's `assign_to`) no longer posts the comment when the assignment is refused, so trying again does not leave a duplicate. Nothing is posted, so once the assignee is right you can send the same command again (CHT-1858).
- `chaotic await` on a project with many documents no longer makes the server load every one of them, full text included, each time it checks for news (CHT-2242).
- An agent using `chaotic mcp` with a key limited to one project now gets an error telling it to pass `project` when it asks for team-wide data: recent activity with no project, `all_projects=true`, or a team-level document. It used to get an unexplained "403 Forbidden" (CHT-1786).
- `chaotic await issue` and `chaotic await doc` now ask the server only for that one issue or document, and only for what is new since they last looked, instead of the whole project's recent activity every few seconds. This works with older servers too, which just send more (CHT-2244).
- Reading recent activity page by page (`skip`/`limit` on `GET /api/issues/activities`) no longer returns short or empty pages deep in the list, so a `chaotic await` catching up after a busy stretch sees every event (CHT-2246).
- `chaotic init` now works when your server address is an IPv6 address such as `http://[::1]:24267`. Before, it crashed while printing the sign-in link; a `]` elsewhere in the address cut the link short. The link is still clickable in your terminal (CHT-1596).
- If you delete your account, the people you invited as members can still accept and join; their invite page no longer names you. Invitations you sent that would make someone an admin or owner are cancelled, so another admin can invite that email address again (CHT-1504).
- Giving the same label more than once (for example `--label bug --label bug`) when creating or updating issues, from the CLI or the API, now applies it once. Before, it failed with "Labels not found: set()", or `chaotic issue update` printed "Added label" for every repeat (CHT-1806).
- A CLI pointed at the web address instead of the API, for example `CHAOTIC_API_URL=https://chaotic.example.com` without `/api`, now says the URL looks wrong and suggests the `/api` one, and so does `chaotic status`. It used to read the web page as an empty answer and say "No teams exist" (CHT-1688).
- Renaming the newest sprint no longer frees its number for the next one. Rename "Sprint 12" to "Launch week" and the next sprint is now "Sprint 13", not a second "Sprint 12" (CHT-1700).
- The email asking an admin to approve a ritual now goes out only after the ticket change that needs it is saved. A change that then failed on the server and was undone no longer sends one (CHT-1673).
- In the web app, activity feeds now say what changed in words: "Moved under ENG-19", "Renamed to …", "Changed the estimate from 1 point to 2 points". They used to show raw field names such as "Updated parent_id" (CHT-1754).
- `chaotic issue update --status` and `chaotic issue start` now say when the project's sprint is over budget, with the `sprint close` command that unblocks it, or waiting on rituals, with `chaotic ritual pending`. With only `CHAOTIC_PROJECT` set (no team), they used to fail with "Not authorized to access this team" (CHT-2144).
- A self-hosted server's access log now hides credentials sent under a disguised parameter name, such as an encoded name (`%2563ode_verifier`) or one ending in `[]`. It used to log their values (CHT-1742).
- `chaotic label list` now shows every label in the team. It used to stop at the first 100 without saying so (CHT-1714).
- In the web app, Sign off on a gate that needs a note, in the Inbox or on the ticket page, now asks for the note first and sends it with the decision. It used to fail with "requires a note" and decide nothing (CHT-2203).
- In the web app, moving from one issue to another no longer makes the page jump. The issue no longer rearranges itself as it finishes loading, and the page no longer shifts left and right. A newly opened issue starts at the top, and the browser's Back button returns you to where you had scrolled (CHT-2205).
- Deleting your account, or an agent, now removes its inbox. Entries it caused for others, such as an assignment or a mention, no longer name it as the sender, so the web app stops offering "Reassign back" to an account that is gone. Upgrading also cleans up after earlier deletes (CHT-1540).
- If `chaotic system install` failed part way, running it again now finishes the job instead of saying the server is already installed. It keeps the earlier attempt's secret key, host, port and settings unless you pass them again, moves to the newest release, and backs up an existing database before migrating it (CHT-1319).
- The server log now keeps the traceback of each different failure when a live-update connection (`/ws`) fails its sign-in check. The log shows one traceback per kind of failure, and two different errors whose messages differed only in a long name, such as a missing column, used to count as one kind, hiding the second (CHT-1643).
- An admin who reads or archives a gate or review request in the Inbox without deciding it no longer gets a second copy, with its own Approve and Reject, when it is asked again: their copy comes back unread instead. Upgrading marks old already-read requests as done so they cannot block new ones (CHT-1623).
- If two admins act on the same gate request at once, one approving and one rejecting, the approval now always stands. The rejection is refused with "already approved", and the requester no longer gets a "rejected" inbox entry for an approved gate (CHT-1617).
- On the page where you approve an app's access to Chaotic over OAuth, each Access choice (write, worker, triage, read) now shows its radio button inline before its name, lined up with the Projects checkboxes. Each button used to sit on a line of its own above its label (CHT-1598).
- In the web app's issue list, pressing a number key in a row's estimate menu now picks the value shown beside that number. On projects that don't use the Fibonacci scale it could pick a different value, such as 5 points for "4" (CHT-1421).
- When an admin removes a member, that member's agents now go to the owner who joined the team first, not to the admin, so an admin later demoted to member can't keep control of them. `chaotic agent list` now heads that column "Owner" (CHT-1530).
- In the web app's Inbox, "Mark all read" now also clears an entry that arrived just before you clicked it. Such an entry could stay unread on screen until the next inbox change if the live update that normally refreshes the list did not get through (CHT-1527).
- Issue history now shows status, priority and type changes in lowercase (`in_progress`) in `chaotic activity`, `chaotic await`, the MCP `activity_recent` tool, the Android app and the API, matching everywhere else. Upgrading the server also fixes older entries. In the web app a type change now reads "Changed type from Task to Bug" (CHT-1347).
- When MCP `issue_update` or `issue_start` refuses to start or close a ticket because the sprint's rituals are unfinished, the error now lists each ritual: whether it needs a document or a link, and whether it is already attested and waiting for a person to approve. Before, an agent learned a document was needed only when its attest failed (CHT-1422).
- In the web app, pressing your browser's Back button from a project's settings page now returns you to where you were scrolled on the page you came from, as it does from an issue, epic or document. It used to jump to the top (CHT-1425).
- The web app's Dashboard and epic activity feeds now give their own icons to a ticket held for rituals, an expired claim, a failed email and a move to another project. Any activity list now names an event it has no wording for (`email_bounced` reads "Email bounced") instead of "Updated issue" (CHT-1484).
- In the web app, Escape can now close a dialog you have typed into. The first Escape leaves the field; a second asks whether to close and says what you would lose. New Issue keeps its title and description as a draft, the document dialogs their title, content and icon, and Edit Issue its description (CHT-1488).
- In the web app, clicking the issue you already have open no longer replaces a change that just arrived live, such as a teammate's comment, with older data (CHT-1492).
- Copying a new API key, or the `chaotic auth set-key <key>` line after it, from a narrow terminal now copies the whole thing. `agent create`, `agent register`, `agent keys create` and `auth keys create` used to break the key across lines; so did `chaotic init`'s login link and `whoami`'s config path (CHT-2182).
- In the web app, comments, descriptions, documents and ritual attestation notes can no longer contain a working form, such as a fake sign-in box that sends what you type to another site. Form fields, buttons and menus written there as HTML are removed and their text kept. Markdown task-list checkboxes show as before (CHT-2174).
- An agent creating a document over MCP (`doc_create`) or with `chaotic doc create` is now told up front that it must give an icon (`icon`, or `--icon`): an emoji or a short label. The tool and the command's help used to call it optional, so agents learned the rule by being refused (CHT-1538).
- When a command is refused with "Not authorized to access this team" or "Team not found", the CLI now names your current team and how to switch (`chaotic team list`, then `chaotic team use <key>`). A stale team in an old `.chaotic` file used to look like a permissions problem with no way out (CHT-1283).
- An AI agent whose API key is limited to one project can now label that project's issues by label name with the MCP `issue_label` tool, which used to tell it to find label ids. A call naming a label that doesn't exist now changes nothing, instead of applying the labels listed before it (CHT-1352).
- A ritual condition with a value of the wrong kind, such as `{"estimate__gte": "big"}` where a number belongs, is now refused with a message saying what it needs. One saved before this release used to stop estimated tickets from closing; it is now skipped and logged (CHT-1459).
- Ritual conditions set in the web app's ritual editor as "labels contains", "labels is empty" or "estimate equals" never matched any ticket, so those rituals never applied. They work now: after upgrading, they are required for matching tickets. `chaotic ritual list --json` shows each ritual's conditions (CHT-1459).
- A project now always has exactly one active sprint. Opening a new project from two places at once (two agents, or the web app and the CLI) could start several, splitting its budget. The upgrade closes any extra one, keeping the oldest: unfinished tickets move to it, spent points stay recorded, and pending sprint rituals still apply (CHT-1242).
- A teammate's profile picture can no longer be a plain `http://` link or other address your browser would load insecurely. Set on the People page or with `chaotic auth profile --avatar`, an avatar is an emoji, an `https://` image, an inline image or an uploaded photo; old `http://` ones stop showing. An https image's host still sees viewers (CHT-2003).
- In the web app, the "changed by someone else" warning in the Edit Document dialog, and in the issue description editor for changes it hears about live, now appears again if the text changes a second time after you saw it. Saving again used to overwrite that newer edit without a word (CHT-1268).
- In the web app, the Edit Issue dialog no longer deletes an older description draft it tells you to review on the issue page. Typing in its description used to overwrite that draft; now the description is read-only there until you review the draft inline, and other fields stay editable (CHT-2162).
- In the web app, HTML someone writes into a comment, description, document or ritual note can no longer hijack the app's dialogs or press its buttons. One side effect: a hand-written link to an anchor inside such HTML (`<a href="#notes">`) no longer jumps. Ordinary Markdown is unaffected (CHT-2075).
- On an issue page in the web app, the description's Edit button now turns to "Draft" as soon as you change the description in the Edit Issue dialog, and back to "Edit" when you undo that or discard the draft with Cancel in the page's description editor. It used to wait for a redraw (CHT-1235).
- `chaotic status` now names the global config directory it reads, and `status --json` reports it as `global_config_dir`. With `CHAOTIC_HOME=/srv/chaotic` set, the header reads `(global /srv/chaotic)` instead of always claiming `~/.chaotic` (CHT-1196).
- Scripts can now use `--json` with `whoami`, `budget`, `ritual pending`, `ritual status`, `ritual history`, `ritual group list`, `template export` and `profile list`/`current`/`show`, which used to ignore it. Not being logged in or having no team or project set is now a JSON error too. `ritual status` with a blank ticket id now exits 2, not 0 (CHT-1181).
- If `chaotic system reconfigure` changes the host or port and the server then fails to start, your previous settings are now restored and the server restarted as it was, with a message saying so. It used to leave the server down on the new settings (CHT-773).
- Opening a web app link in a new tab now keeps the project you are in. Ctrl/cmd-click, middle-click, "Open in new tab" or a copied link on a sidebar item or the Issues List/Board toggle used to open with no project, or with another tab's (CHT-1205).
- Back and Forward in the web app now switch to the right project. Going from one project's Epics or Documents page to another project's and pressing Back used to show the first project's page with the second project still selected (CHT-1233).
- An open document in the web app now catches up when your connection comes back. Edits and comments others made while you were offline used to stay hidden until the next change arrived; a document deleted meanwhile now closes with a notice instead of an error (CHT-1240).
- A Chaotic server with many agents running `chaotic await` no longer fills its machine's memory over time. Each database connection now keeps a cache of about 8 MB instead of about 40 MB. The pool is also slightly smaller (8 connections, down from 10), and an idle connection closes after five minutes instead of ten. `OXYDE_MAX_CONNECTIONS`, `OXYDE_SQLITE_CACHE_KIB` and `OXYDE_IDLE_TIMEOUT_SECS` change these (CHT-2241).

## [0.1.3] - 2026-11-05

File attachments, profile photos and a team roster, CLI writes that are
safe to resend, and a shorter upgrade window behind a systemd socket on
Linux (PRs #497, #498, #502, #506, #507, #509-#511, #513-#539,
#542-#548; #512 and #540 are docs and test fixtures only). This release
carries 4 database migrations (0045-0048): profile fields, uploaded
avatars, attachments, and a data fix that rewrites open review entries in
the inbox. Upgrade with `uv tool install --force chaotic-cli==0.1.3`,
then `chaotic system upgrade --version v0.1.3`: the upgrade runs the
installed CLI, so installing 0.1.3 first gets the confirmation-first,
socket-activated flow below. Attachments are stored in `attachments/`
beside the SQLite database (`CHAOTIC_ATTACHMENTS_DIR` moves it), new
data to keep on the same disk; `chaotic system backup` now writes an
attachments archive beside each database backup. A server whose
`DATABASE_URL` is not SQLite must set `CHAOTIC_ATTACHMENTS_DIR` before
upgrading, or it refuses to start.

### Added

- **File attachments on issues.** `chaotic issue attach <issue> FILE...`
  uploads PNG, JPEG, GIF, WebP, PDF or plain-text files (10 MiB each by
  default, 1 GiB per project; `CHAOTIC_ATTACHMENT_MAX_BYTES`,
  `CHAOTIC_ATTACHMENT_PROJECT_QUOTA_BYTES` and `CHAOTIC_ATTACHMENTS_DIR`
  on the server), `issue comment
  --attach FILE` (repeatable) posts them with a comment, `issue
  attachments` lists them, and `issue attachment-download` (`-o` a file,
  a directory or `-`) and `issue attachment-delete` fetch and remove one.
  `issue view` lists an issue's attachments. Uploads are checked by their
  bytes, not their names, and are safe to resend (CHT-1996).
- **MCP `issue_attach`, and `attach` on `issue_comment`.** `chaotic mcp`
  reads a local path, but refuses hidden files and directories (an
  agent's worktree under `.claude/worktrees/` excepted) and this CLI's
  own config, and takes only images and PDFs unless
  `CHAOTIC_MCP_ATTACH_TEXT=1`. The hosted server takes the bytes as
  base64, about 3 MiB per call (CHT-1996).
- **Attachments in backups.** `chaotic system backup` writes a verified
  `attachments.backup-<timestamp>.tar` beside the database backup, and
  restore merges it back into the blob store. The server sweeps blobs
  that have had no attachment for 30 days and clears stale temp files
  (CHT-1996).
- **Profile photos.** `chaotic auth profile --photo FILE` uploads your own
  picture (PNG, JPEG, WebP or GIF, at most 256 KB; `--photo ""` removes
  it), agents included. `chaotic profile avatar FILE` / `--remove` and
  `chaotic profile update` do the same under the name an agent looks for
  first, and a registered session identity can set its own photo and bio
  with its own key. MCP `profile_update` takes `photo_path` (local, behind
  the attachment path filter), `photo_base64` and `remove_photo`. An
  agent's owner, or a team admin, can set an agent's photo from the web
  (CHT-1992, CHT-2045).
- **Profiles and the team roster.** Every member, people and agents
  alike, writes their own name, avatar, pronouns, tagline and bio: `chaotic
  auth profile --name/--avatar/--pronouns/--tagline/--bio`, or MCP
  `profile_update`. `chaotic team roster [--all]` lists the team's people
  and active agents with the identity each wrote (`--all` adds idle
  session identities), and `chaotic team whois <who>` shows one by
  @handle, id or name; MCP has `team_roster` and `team_member`. A shared
  name is refused with the handles to use instead, and no row carries an
  email (CHT-1979, CHT-1980, CHT-1981, CHT-1982).
- **`chaotic issue create --assignee` and MCP `issue_create`'s
  `assignee`** assign the new issue: `me`, a user or agent id, or a name
  or email, resolved within the project's team (`unassigned`, the
  default, means none) (CHT-1951).

### Changed

- **CLI writes resend with one Idempotency-Key.** A write that fails
  transiently (no connection, a proxy's 502/503/504, the server asking to
  retry) is tried up to three times within 100s under one key. One that
  went out and got no answer is resent only on the routes the server
  answers once per key (issue create and update, comments, attachments,
  inbox read/archive, ritual decisions), so the resend replays the first
  result instead of writing twice. A write now waits 60s for an answer,
  and when its outcome is unknown the CLI says "The write may have
  landed; check before retrying." instead of reporting a plain failure
  (CHT-1957).
- **MCP tools refuse unknown arguments** with the documented error
  envelope, and a `team` or `project` hint a tool does not declare is
  accepted only when it agrees with where the tool will act; otherwise
  it is refused with `scope_mismatch` (CHT-1951).
- **The inbox no longer lists resolved entries** (a review approved on
  the ticket, a gate signed off anywhere), for `chaotic inbox list`, MCP
  `inbox_list` and the web alike, and `GET /inbox` takes `kind`. A
  review-requested entry's body is now the attestation's note and its
  source is the attester; migration 0048 rewrites the open ones and
  settles open entries whose decision was already made (CHT-2031).
- **A claim lease that expires keeps the assignee.** The ticket goes back
  to `todo`, still assigned, instead of being unassigned; an owner who can
  no longer be assigned work in the project is still unassigned. A
  takeover claim needs no live lease on the ticket (CHT-2009).
- **Web UI**: an app shell with a grouped sidebar and one project
  switcher; Board is a toggle on Issues, Rituals moved into project
  settings. People replaces Team as the one roster, with member and agent
  profiles (an agent's holds its access and credentials). The issue page
  shows attachments and inline images, rich comments (Tiptap), related
  work, ritual steps and pending attestations. The Inbox decides reviews
  and gates in place and filters by type; the
  Dashboard, Epics and board cards were reworked, and views paint from
  the last session's data on reload (CHT-1766, CHT-1963, CHT-1965,
  CHT-1971, CHT-1972, CHT-1973, CHT-1983, CHT-1984, CHT-1985, CHT-1991,
  CHT-2018, CHT-2020, CHT-2021, CHT-2022, CHT-2023, CHT-2026, CHT-2027,
  CHT-2028, CHT-2029, CHT-2031, CHT-2034, CHT-2042, CHT-2043, CHT-2044,
  CHT-2047, CHT-2058, CHT-2076, CHT-2081).
- **Linux servers run behind a systemd socket (`chaotic.socket`).**
  The socket holds the port, and uvicorn serves it (`--fd 3` in `just
  serve-prod`), so a restart no longer closes the port. A request that
  arrives while an upgrade has the server down waits and is answered by
  the new version, where it used to get a 502 from the proxy. A deploy
  gate (`~/.chaotic/deploy.lock`, a flock the upgrade holds from its stop
  to its start) keeps such a request from starting a half-upgraded server.
  `system install` and `reconfigure` write the socket. `system upgrade`
  adds it when it can rewrite the unit (the rewrite only adds
  directives); a unit it cannot rewrite stays as it is, see `chaotic
  system config adopt`. `system stop` still closes the port. This needs
  `flock` (util-linux). macOS is unchanged (CHT-1970).
- **A shorter upgrade window.** `system upgrade` now reinstalls the CLI
  after the new server is up and answering, not while it is stopped. A
  reinstall that fails there leaves the upgraded server running and exits
  non-zero, saying how to reinstall. uvicorn's graceful drain on stop is
  3s, down from 10s, and the health check polls every 0.2s. "Server was
  down for" now counts from before the stop and lists each step's share.
  The post-start reinstall runs under `nice`, and on Linux the upgrade
  reports connections the kernel dropped at a full listen queue during the
  window, since their clients retry with backoff well past the restart
  (CHT-2000).

### Fixed

- **`issue show` / `issue view` show every comment.** They used to print
  the API's first page, the oldest 100 comments, with nothing saying more
  existed; on a long-running ticket that hid every recent comment. They
  now page through all of them (as does `epic show --json`). `--last N`
  keeps only the newest N and takes a single identifier; the
  single-issue and epic JSON carry `comment_count`, the total. The
  server now breaks `created_at` ties by id, so pages never skip a
  comment (CHT-2064).
- **`system upgrade` asks before it stops anything.** Without `--yes` it
  used to stop the server and close the deploy gate, and only then ask
  to confirm. Run over ssh with no terminal, the unanswered prompt
  aborted and left the server down behind `~/.chaotic/deploy.hold`. The
  confirmation now comes first: a "no" or no answer leaves the server
  running and untouched, and the latter says to pass `--yes` (CHT-2025).
- **Project-scoped identities read their own project's team-wide views.**
  `issue list --all-projects`, `issue ready --all-projects`, `issue
  search` without a project, `activity`, `await team` and `chaotic
  comments` used to be refused outright; they now show the identity's own
  project. Team-wide data with no project form is still refused, with a
  message saying the identity is scoped to one project (CHT-1952,
  CHT-1955).
- **`issue block` / `duplicate` on a pair already linked as related.**
  Naming an issue in a description links the two as `relates_to`, and a
  later block or duplicate on that pair reported success and set nothing.
  The link is now upgraded in place (blocks are cycle-checked); turning a
  block into a duplicate, or the reverse, is refused with
  `relation_conflict` naming the existing link (CHT-2013).

## [0.1.2] - 2026-11-01

Session identities find their team and project on their own, and
`chaotic system upgrade` keeps the server up while it prepares a release
(PRs #496, #501, #503 and #504). No migrations. Upgrade with `uv tool
install --force chaotic-cli==0.1.2`, then `chaotic system upgrade
--version v0.1.2`: the upgrade runs the installed CLI, so installing
0.1.2 first gets the new flow below.

### Added

- **`CHAOTIC_TEAM` and `CHAOTIC_PROJECT`** name a team or project by key,
  name or id and override the config files, for the CLI and `chaotic mcp`
  alike. They are resolved once per process and never written to a
  config file. `team use`, `team create`, `project use` and `project
  create` warn while one of them overrides the choice (CHT-1950,
  CHT-1953).

### Changed

- **A fresh session identity defaults its team and project.** With no
  current team, the CLI takes the key's only team (as `chaotic mcp` has
  since CHT-1687), or a project-scoped key's project's team; with no
  current project, a project-scoped registrar's project, which its
  session identities inherit. Several teams fail with their names and
  `chaotic team use <key>` (CHT-1950).
- **`chaotic system upgrade` prepares the release before stopping the
  server.** It syncs dependencies and builds the frontend in a staging
  worktree (`~/.chaotic/staging`) while the old server keeps serving, and
  a failed sync there aborts before the stop. The stopped window is now
  the database backup, checkout, a warm-cache sync, the CLI reinstall,
  migrations, copying in the built bundle, and the start; the upgrade
  reports how long the server was down (CHT-1969).
- **Web UI**: the inbox is a triage list (one-line rows grouped by day,
  hover actions, All/Unread), and Epics is a progress readout (summary,
  state groups, percent, row cursor) (CHT-1962, CHT-1964).

## [0.1.1] - 2026-11-01

A CLI fix for project-scoped agents and session identities (#495; #493
and #494 are docs only). No migrations. Upgrade with `uv tool install
--force chaotic-cli==0.1.1`; a server only needs `chaotic system upgrade
--version v0.1.1` for the reworded error below.

### Fixed

- **Project-scoped identities can use the `doc` commands.** Every `doc`
  command that takes a document (`show`, `update`, `comment` and the rest)
  resolved it through the team-wide document listing, which a
  project-scoped agent is refused, so a session identity got "Not
  authorized to access this team" even on a document it had just created.
  On that refusal they now list the agent's own project instead, and so
  does `chaotic doc list` with no current project or with `--all`. A
  title that matches nothing reads "Document 'X' not found"
  (CHT-1947, CHT-1949).
- **The error for an agent's document without an icon** names the `icon`
  field (REST and MCP) as well as the CLI's `--icon` (CHT-1947).

## [0.1.0] - 2026-10-31

The first release without an alpha tag. From here on, versions follow
semantic versioning, loosely. It is the release that was prepared as
0.1.0a22, which never reached PyPI.

Server, CLI, web UI and Android changes merged since a21 (PRs #260,
#322-#329, #331-#474, #476-#484 and #486-#492; #492 reverted #475 and
#485). This release carries 24 database migrations (0020-0044; there is
no 0035). Two of them refuse to run on data that breaks their rule
(0020: a dangling agent owner; 0022: two API keys sharing a hash), and
several delete or rewrite rows, each reporting what it does in the
upgrade output. It also changes which agent API keys still sign in.
**Run the preflight checks below before upgrading.** Install the new
CLI first (`uv tool install --force chaotic-cli==0.1.0`), then run
`chaotic system upgrade --version v0.1.0`, which backs up the
database, stops the server, checks out the new code and migrates before
restarting. If a migration fails, it restores the backup, checks the
previous code out again and restarts the server on it.

### Upgrade notes

- **Preflight 1 (required): dangling agent owners.** Migration 0020 adds
  a foreign key to `users.parent_user_id` (the human who owns an agent).
  If any row names a parent that no longer exists, 0020 stops before
  writing anything and lists the ids. The 0.1.0 CLI's `chaotic system
  upgrade` then rolls back to the previous code and backup and restarts
  the server there; fix the rows and run `chaotic system upgrade --yes`
  again. (An older CLI does not roll back: it leaves the server on the new
  code, which refuses to serve a database whose migrations are behind it,
  so the server stays down until the rows are fixed and the upgrade is run
  again. Install the 0.1.0 CLI first.) Check first, read-only, in its own
  process (never from inside the running server):

  ```sql
  SELECT child.id, child.is_agent, child.parent_user_id FROM users AS child
  WHERE child.parent_user_id IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM users AS parent WHERE parent.id = child.parent_user_id);
  ```

  for example `sqlite3 "file:/path/to/chaotic.db?mode=ro" "<query>"`. Fix
  every row it returns: point each agent at an existing human, or set
  `parent_user_id = NULL` on a row that is not an agent. Then upgrade.
- **Preflight 2: agent keys that stop signing in at upgrade.** From 0.1.0,
  an agent key signs in only while its holder is a member of the agent's
  team (see the next two notes for who the holder is). This is checked at
  every sign-in, not only when someone is removed, so **the moment the
  server comes up on 0.1.0, every key whose recorded holder already left
  the agent's team returns 401**. That includes keys a team admin minted
  for an agent whose creator has since left, because pre-release keys are
  recorded as the creator's. To list them before upgrading (read-only, as
  above):

  ```sql
  SELECT k.key_prefix, agent.id AS agent_id, agent.name AS agent,
         CASE WHEN k.user_id = agent.id THEN agent.parent_user_id ELSE k.user_id END AS holder_id
  FROM api_keys AS k
  JOIN users AS agent ON agent.id = COALESCE(NULLIF(k.agent_user_id, ''), k.user_id) AND agent.is_agent = 1
  WHERE k.is_active = 1
    AND NOT EXISTS (SELECT 1 FROM team_members AS m
                    WHERE m.team_id = agent.agent_team_id
                      AND m.user_id = CASE WHEN k.user_id = agent.id
                                           THEN agent.parent_user_id ELSE k.user_id END);
  ```

  After upgrading, a team admin mints each affected agent a new key
  (`chaotic agent keys create`) and moves the bot over. Such agents keep a
  creator outside the team (ownership passes only when someone is removed
  from now on), so only team admins can manage them.
- **Changed for existing agent keys.** Before this release, every key
  minted for an agent was recorded as its creator's, even one a team admin
  minted, and a key an agent minted for itself recorded no human at all
  (it shows as `(creator, legacy)` in `chaotic agent keys list`). Existing
  rows cannot tell an admin's mint from the creator's, so all of those
  keys stand or fall with the agent's creator. That cuts both ways:
  - When the creator leaves the team, an admin's bot running on such a
    key stops, and so does any legacy self-minted key of that agent.
  - When the **admin** who actually holds such a key leaves, nothing
    revokes it: it is recorded as the creator's. For an agent the team
    owner created, that key never expires on its own.

  **Admins: rotate any agent key that someone other than the agent's
  creator minted before this release.** A human must mint the replacement
  (`chaotic agent keys create`, signed in as yourself), then move the bot
  over and `chaotic agent keys revoke` the old key. Do not let the bot
  rotate its own key: a key an agent mints for itself inherits the holder
  of the key it called with, so a key minted with a legacy self-minted
  key is legacy again, and one minted with a pre-release admin key is
  again recorded as the creator's. Keys a human mints from now on are
  recorded as that human's. A bulk rotate/revoke of pre-release keys is
  tracked as CHT-1529.
- **Leaving a team ends the agent keys you hold for it.** Removing a
  member (or the member leaving) revokes, in the same step, every key they
  hold for that team's agents and the legacy self-minted keys of agents
  they created. Agents running on those keys get 401 until someone mints
  them a new key. The agents stay: the ones the member created pass to the
  admin who removed them, or to the team's longest-standing owner if the
  member left, and the team's other admins get an inbox entry per agent.
  A removed creator also loses every management right over their agents
  (CHT-1508, CHT-1510).
- **Migration 0020: the database no longer cascades a human's delete to
  their agents.** `users.parent_user_id` becomes `ON DELETE RESTRICT ON
  UPDATE CASCADE`, both on databases built from the migration chain (which
  had ON DELETE CASCADE) and on older databases like production's (which
  had no foreign key on that column). Like 0019, it edits the stored table
  definition in one transaction and copies no rows. This fixes a21's known
  issue (CHT-1467).
- **Deleting your account can now be refused.** `DELETE /users/me`
  returns 409, with counts per person, if you or any of your agents
  authored anything. Otherwise your agents and their keys are deleted
  with you. An agent calling `DELETE /users/me` gets 403.
- **New inbox kind `agent_status`**, for an agent's creator when someone
  else deactivates or reactivates it. A client that switches on inbox
  kinds will see a value it has not seen before.
- **Rolling back after a successful upgrade needs both halves.**
  `chaotic system upgrade` backs up the database before it checks out
  the new code (unless `--no-backup`); `chaotic system backup --list`
  shows the backups. The server serves only a database whose applied
  migrations match its code exactly, ahead or behind. So `chaotic system
  backup --restore <timestamp>` on its own puts a21's database under 0.1.0
  code, and the server will not start. Going back means the a21 code
  *and* the pre-upgrade backup together; there is no single command for
  that yet (CHT-1546). Do not downgrade 0020 with `oxyde migrate`
  instead: its downgrade installs 0001's ON DELETE CASCADE, even on
  databases that had no foreign key before.
- **Preflight 3 (required): API keys sharing a hash.** Migration 0022
  makes `api_keys.key_hash` unique, and keys are now looked up by that
  hash instead of their display prefix. Two rows can share a hash only if
  written by hand; 0022 refuses with their ids and deletes nothing,
  because which to keep is your call. Check first (read-only, as above):

  ```sql
  SELECT key_hash, count(*) FROM api_keys GROUP BY key_hash HAVING count(*) > 1;
  ```
- **Migration 0021 deletes API keys that cannot sign in.** It splits
  `api_keys` into explicit principal and holder columns (CHT-1537). A key
  whose user, or whose agent key's holder, no longer exists cannot be
  copied under the new foreign keys and is dropped (it is in the
  pre-upgrade backup). To see them first:

  ```sql
  SELECT id, key_prefix FROM api_keys AS k WHERE NOT EXISTS
    (SELECT 1 FROM users WHERE users.id = coalesce(nullif(k.agent_user_id, ''), k.user_id))
    OR NOT EXISTS (SELECT 1 FROM users WHERE users.id = k.user_id);
  ```
- **Migration 0033 removes duplicate team memberships**, keeping one row
  per user per team, and prints each row it deletes (CHT-1791).
- **Migration 0034: one account per address, ignoring case** (CHT-1804).
  Where accounts differ only in the case of their address, the oldest
  keeps it for case-insensitive lookups; the others still log in by their
  exact address, are listed by id in the upgrade output, and are logged
  at every startup until resolved (`chaotic system audit shared-addresses`, CHT-1827).
- **Migration 0036 gives every agent a team and revokes those agents'
  keys** (CHT-1837). Project-scoped agents made without a team get their
  project's team. Under this release's holder rule (an agent key signs in
  only while its holder is in the agent's team) a teamless agent's keys
  are refused, so rather than letting the backfill bring them back without
  anyone deciding to, 0036 revokes them, **including keys that sign in
  today on a21**. The owner or a team admin mints new ones. Agents it cannot place are left
  as they are and listed. To count before upgrading:

  ```sql
  SELECT sum(t.id IS NOT NULL), sum(t.id IS NULL) FROM users AS u
  LEFT JOIN projects AS p ON p.id = u.agent_project_id
  LEFT JOIN teams AS t ON t.id = p.team_id
  WHERE u.is_agent AND u.agent_team_id IS NULL;

  SELECT count(*) FROM api_keys AS k
  JOIN users AS u ON u.id = coalesce(nullif(k.agent_user_id, ''), k.user_id)
  JOIN projects AS p ON p.id = u.agent_project_id JOIN teams AS t ON t.id = p.team_id
  WHERE u.is_agent AND u.agent_team_id IS NULL AND k.is_active;
  ```

  The second counts the active keys it will revoke, on an a21 database.
- **Migration 0031: existing sprints follow the project's default
  budget** (CHT-1495). A planned sprint whose budget was set by hand
  takes the default when it activates unless it is set again first:
  re-set those with `chaotic sprint budget <id> <points>`.
- **Migration 0032 starts every existing account unverified** (CHT-1790).
  On a server with SMTP configured, accepting an invitation then needs a
  verified email (`chaotic auth verify-email`).
- **Migrations 0039 and 0040 rewrite session identities' addresses and
  default names** so they no longer carry a piece of the identity's
  `external_ref`, and rewrite the inbox titles that quoted the old names
  (CHT-1864, CHT-1869). `@` handles typed with an old tail now reach
  nobody.
- **Migration 0042 recomputes open epics' status from their children**
  (CHT-1901). An open epic whose status was set by hand to something its
  children don't imply is pinned where it is; every other open epic takes
  the derived status. Closed epics are left alone, and no activity rows
  are written.
- **Migration 0044 resolves duplicate "children closed" inbox
  entries**, keeping the oldest open one per recipient and parent, before
  it adds a unique index on them (CHT-1928). Nothing is deleted. 0043
  only adds indexes (CHT-1935).
- **New server settings, all off by default**: `OAUTH_ENABLED` (OAuth
  for `/mcp` and the Android app) and `MCP_CAPABILITY_URL_ENABLED`. Set
  them with `chaotic system config set`, which keeps them across
  upgrades; `chaotic system config adopt` takes over values already in a
  hand-edited service file (CHT-1592, CHT-1676). `OAUTH_ENABLED` takes a
  restart.
- **MCP clients should reconnect**: the toolset changed. It has 39 tools
  (`ritual_reject` is new), compact issue, document and inbox rows gained
  `assignee`, `author` and `source_user`, and issue lists take a `where`
  query.

### Added

- **One agent identity per Claude Code session**, opt-in. Make a
  registrar once (`chaotic agent create --registrar`, or Agents ›
  Create Agent › Registrar in the web app), give the machine its key and
  run `chaotic config set-session-identity auto`. Each session then
  registers its own identity (`POST /agents/register`) with an expiring
  key; a registrar's key can only register. Idle session identities drop
  out of agent lists and pickers (CHT-1498, CHT-1499, CHT-1501, CHT-1600).
- **The registrar key as a network secret.** `POST /agents/register`
  also takes the key in `X-Chaotic-Registrar-Key`, which nothing else
  reads, and `CHAOTIC_REGISTRAR_KEY_VIA=header` (or `chaotic config
  set-registrar-key-via header`) makes the CLI hold no registrar key at
  all, so a cloud environment's proxy can inject it. Because that proxy
  drops the client's own `Authorization` on the host, the session key
  then goes in `X-Chaotic-Key`, which every REST route accepts like a
  bearer API key when no `Authorization` is sent. `docs/agents.md` has
  the recipe (CHT-1906, CHT-1913).
- **Epics track their goal.** An open epic's status follows its
  children until set by hand (`status_follows_children` unpins it);
  closing an epic's last open child asks whether to close the epic too;
  and the Epics view shows progress toward each one (CHT-1884, CHT-1901,
  CHT-1902).
- **Per-project epic and assignee knobs**, off by default: `chaotic
  project update --require-assignee-on-claim`, `--require-epic-on-close`
  and `--default-epic CHT-X`, which new parentless tickets are filed under.
  MCP `issue_update` takes `issue_type` (CHT-1885, CHT-1900).
- **The inbox asks an issue's owner what's next when nothing is left
  open under it**, one entry per recipient and parent, and resolving
  inbox entries updates the recipients' open pages (CHT-1909, CHT-1927,
  CHT-1928).
- **Query issues by relation**: `blocks=`, `blocked_by=` and `related=`
  in the issue query (CHT-1903).
- **A session identity can name itself**: `CHAOTIC_SESSION_NAME` names
  a new session identity when the CLI registers it, and `chaotic auth
  rename <name>` renames the session afterwards. A session identity may
  change its own name and nothing else, and cannot take another agent's
  (CHT-1918).
- **OAuth for `/mcp`, behind `OAUTH_ENABLED`**: discovery, client
  registration (CIMD and DCR), a consent page that names the app, the
  team, the agent it acts as and its projects, token rotation with reuse
  detection, and revocation. Settings › Connected Apps and `chaotic auth
  connections` list and disconnect what you approved (CHT-1515 to
  CHT-1523).
- **Chaotic for Android** (source only, no public build): signs in
  through OAuth, syncs the inbox, issues and sprint offline, queues
  writes, and gets push through UnifiedPush with Approve/Reject on the
  lock screen. The server side is generic: push device registration and
  per-kind preferences, an inbox sync cursor with tombstones, and
  `Idempotency-Key` on writes (CHT-1602 to CHT-1613, CHT-1621, CHT-1665).
- **Issue queries**: one query language across the API, `chaotic issue
  list --where`, the MCP `where` argument and a `/query` page in the web
  app, with a vocabulary endpoint for the builder (CHT-1718, CHT-1783,
  CHT-1810).
- **Invitations you can deliver without SMTP**: a landing page at
  `/invite/:token`, the accept link handed to the inviting admin, `team
  accept-invite` taking the full link, and `team invitation-code` when
  the verification email is failing. With SMTP on, accepting needs a
  verified email (`auth verify-email`) (CHT-1265, CHT-1790, CHT-1794,
  CHT-1823, CHT-1824, CHT-1828).
- **Team ownership**: `team transfer-ownership`, stepping down and
  leaving, never leaving a team without an owner (CHT-1848).
- **`chaotic auth change-email`**, and listing and resolving accounts
  that share an address (CHT-1827).
- **Team activity log**: member and invitation actions are recorded;
  `chaotic team activity` reads it, and `chaotic system audit
  removed-members` audits from it (CHT-1820, CHT-1843, CHT-1845).
- **Rejecting a gate or review with a required reason** (CHT-1606).
- **@mentions reach agents and session identities**, unambiguously; the
  author is warned when a handle reached nobody (CHT-1731, CHT-1735,
  CHT-1743).
- **`chaotic system config`** for server settings (CHT-1592).

### Changed

- **A ticket that was never claimed must pass its claim rituals before
  its first close**, wherever it closes from (CHT-1672, CHT-1693).
- **Planned sprints follow the project's default budget** until set by
  hand; `chaotic sprint budget <id> --default` puts one back (CHT-1495,
  CHT-1701).
- **Out-of-scope reads answer 404 exactly like a missing row**, on REST
  and every MCP tool argument (CHT-1785, CHT-1819, CHT-1839).
- **Project-scoped agents are refused team-wide data**, and websocket
  broadcasts are filtered per socket by what it can reach (CHT-1780,
  CHT-1840).
- **Deleting a project or team retires its agents first** (CHT-1844).
- **Sub-issues take their parent's project** when none is given, and
  `--label` resolves in the issue's team (CHT-1706, CHT-1709, CHT-1711).
- **`chaotic system upgrade` forces and verifies the CLI rebuild**,
  rolls back a failed migration, and warns when the `chaotic` on PATH is
  not the one it rebuilt (CHT-1675, CHT-1477, CHT-1694, CHT-1695).
- **Web UI**: an open-only issue list that renders cached rows at once,
  polish passes against a stated bar, gzip and cache headers, dense
  issue rows, an issue detail that paints from the loaded row, and
  optimistic inline edits with rollback, filter changes that paint at
  once from a cached list, dense rows on narrow screens, collapsed
  groups and focus that survive a re-render, and approval cards and the
  drawer on phones (CHT-1747, CHT-1755, CHT-1874, CHT-1886, CHT-1893 to
  CHT-1899, CHT-1910, CHT-1914, CHT-1915, CHT-1921, CHT-1923, CHT-1929,
  CHT-1932).
- **Android** (source only): live updates over `/ws` in the foreground,
  sync and lock-screen decision fixes (CHT-1655, CHT-1667, CHT-1671,
  CHT-1685).

### Fixed

- **Credentials no longer reach uvicorn's access log** or the `/ws`
  URL, and `/ws` closes at once when its credential is revoked
  (CHT-1567, CHT-1590, CHT-1603, CHT-1616).
- **Server text prints literally** in the CLI's Rich output (CHT-1526).
- **Agent keys held by a deactivated human are refused** (CHT-1552).
- **Assignee writes are conditional on the value read**, and an issue's
  assignee and a project's lead share one eligibility rule (CHT-1830,
  CHT-1832).
- **Accounts can no longer share an address that differs only in case**,
  enforced in the database (CHT-1804).
- **Localhost invitation links** in the web UI and CLI (CHT-1822).
- **A project update that turns a gate off can no longer undo someone
  turning it on meanwhile**: it lands only while that gate still holds the
  value it was read with, else 409 (CHT-1926).
- **Label filters match non-ASCII names without case** (CHT-1920).
- **Epic progress counts by nearest epic**, computed in SQL (CHT-1922).
- **Retire an agent without deleting it.** `chaotic agent deactivate`
  (`POST /agents/{id}/deactivate`) revokes every key that signs in as the
  agent and marks it inactive; its authored work keeps its author.
  `chaotic agent reactivate` (`POST /agents/{id}/reactivate`) turns it
  back on, though revoked keys stay revoked. The agent's creator or an
  admin of its team can do either, and when it is not the creator, the
  creator gets an inbox entry. `agent list` marks deactivated agents, the
  delete 409 now points at deactivate, and minting a key for a deactivated
  agent is refused. No deactivated user, agent or human, can be newly
  assigned an issue (CHT-1494).
- **`chaotic agent keys list` / `chaotic agent keys revoke`**
  (`GET /agents/{id}/keys`, `DELETE /api-keys/{id}`) list every key that
  signs in as an agent, with its holder and a `legacy_self_minted` flag,
  and revoke one by id prefix, `ck_...` prefix or pasted full key, without
  ever echoing the secret (CHT-1508).
- **Every actor says whether it is an agent, and whose.** Issue, comment,
  activity, inbox, attestation, document and revision responses carry a
  summary `{id, name, is_agent, owner_id, owner_name}` next to each
  existing `*_name` field (`creator`, `assignee`, `author`, `user`,
  `source_user`, `attester`, `approver`). The CLI prints agents as
  "Builder Bot (agent of Ada)" and `issue show` gains Assignee and Creator
  lines; the web UI's agent badge reads "AI agent of <owner>" on hover and
  now appears on comments, creators, activity, documents and revisions
  (CHT-1500).
- **Expandable inbox rows.** Enter or a click opens an inbox row in place,
  showing what triggered it and who from, with an action bar: Reassign
  back to sender (for assignments and review requests), Open, and Archive.
  One row is open at a time; j/k collapse it, Escape collapses and then
  deselects, and `e` still archives (CHT-1320).

### Changed

- **Over-budget refusals name the project.** The arrears and limbo 409s
  carry `project_id`, `project_key` and `team_id` (arrears also the sprint
  id and name), and the CLI prints the exact remedy, e.g. "Sprint 7 in
  project OTH is in arrears (12/10 points). Run `chaotic sprint close
  <sprint_id> --project OTH`", with `team use`/`project use` first when
  the project is in another team. `sprint close` takes `--project`, names
  the sprint now active, and says plainly when it only entered limbo
  instead of rotating (CHT-1270).

### Fixed

- **Inbox keys no longer act behind an open issue or document.** After
  Open from an inbox row, `e`, j/k and Escape went to the hidden inbox, so
  `e` archived an entry and opened the estimate field at once (CHT-1513).
- **Archived or read inbox rows no longer come back** when a background
  refresh started before the archive lands after it; an entry archived in
  another tab now drops out even when it is the open row (CHT-1514).
- **An agent's creator who has left its team no longer gets inbox
  entries about it.** Those entries name the acting admin and go out on
  the team's channel, so they no longer reach an ex-member (CHT-1508).
- **Migrations 0008 and 0019 read the database through Oxyde** instead of
  Python's `sqlite3`. A second SQLite library opening a database Oxyde had
  open could corrupt its view of the WAL, which surfaced as an occasional
  "database disk image is malformed" in CI and could also hit `oxyde
  migrate` and the startup bootstrap (CHT-1491).

### Internal

- The publish workflow skips files already on PyPI, refuses a tag that
  does not match `cli/pyproject.toml`'s version, publishes only from tags,
  and runs one release per tag, so a release can be re-run and the a18-a21
  GitHub Releases backfilled safely (CHT-1356).
- The test schema template leaves WAL mode before it is copied, and a new
  test keeps `sqlite3` out of `app/` and `migrations/` (CHT-1491).

## [0.1.0a21] - 2026-10-13

Server and CLI changes merged since a20 (PRs #311-#320). This release
carries one database migration (0019) and changes how `chaotic system
upgrade` stops, restarts and configures the service: install the new CLI
first (`uv tool install --force chaotic-cli==0.1.0a21`), then run
`chaotic system upgrade`, which backs up and migrates before restarting.

### Upgrade notes

- **Migration 0019: authorship no longer cascades.** The six foreign keys
  that record who wrote something (`issues.creator_id`,
  `issue_comments.author_id`, `issue_activities.user_id`,
  `documents.author_id`, `document_comments.author_id`,
  `document_activities.user_id`) change from ON DELETE CASCADE to ON DELETE
  SET NULL, and lose their NOT NULL. The migration edits the stored table
  definitions in one transaction; no row is copied and no index rebuilt.
  API responses can now carry a null author id, with `"Deleted user"` as
  the name.
- **Deleting an agent that authored anything returns 409** (`chaotic agent
  delete`, `DELETE /agents/{id}`) with a count per kind of record, instead
  of deleting its issues, comments, activity and documents with it. The
  count covers issues, comments, activity, documents, ritual gate requests,
  attestations and approvals, budget transactions and revisions, so any
  agent that has closed a ticket cannot be deleted. Only an agent that
  authored nothing is deleted; to retire one that did, revoke its API keys
  (`chaotic auth keys revoke`). Only the agent's owner can do that: its keys
  belong to the human who created it, so a team admin who can attempt the
  delete cannot follow the 409's advice (CHT-1494).
- **Known issue: deleting a human account still deletes its agents**, which
  bypasses the 409 guard, on a database whose `users.parent_user_id` has ON
  DELETE CASCADE (one built from the migration chain). The agents' authored
  work survives with a null author, but the agents are gone
  (CHT-1467).
- **Server hosts need uv 0.5.31 or newer**: all three `pyproject.toml`
  files now set `[tool.uv] required-version = ">=0.5.31"`, so `just sync`
  (which `system install`/`upgrade` run) fails on an older uv. Upgrade uv
  on the server first if needed.
- **`system upgrade` refreshes the service file.** After migrating and
  before starting, it regenerates the systemd unit / launchd plist from
  `server.json` and rewrites it only when the result keeps every setting
  the current file makes and only adds settings. The old file is kept byte
  for byte in `~/.chaotic/service-backups/` (newest 5 per file), the new
  one is written atomically, Linux runs `systemctl --user daemon-reload`,
  and a diff with environment values and comments redacted is printed. A
  unit with anything the rewrite would drop or change (extra environment,
  a different `ExecStart`, comments, a symlink, ...) is left alone with
  `Service file not updated: ...`; move those customisations into a
  drop-in (`systemctl --user edit chaotic`). An upgrade that rolls back
  restores this run's backup of the file.
- **Bounded shutdown.** uvicorn now gets `--timeout-graceful-shutdown 10`
  (justfile `serve-prod`), the generated unit sets `TimeoutStopSec=30`
  (launchd `ExitTimeOut=30`), and the CLI waits up to 120 s for a stop,
  which covers the 90 s systemd default that units written before this
  release still have. The new unit setting arrives through the service-file
  refresh above, so the stop during this upgrade still runs under the old
  unit. An upgrade now always starts the server and checks `/health` and
  the deployed commit, even if the server was stopped beforehand, and every
  failure path says whether the server is up.
- **MCP clients must reconnect**: `issue_update` gained `parent` and
  `no_parent`, so a cached toolset is stale (the tool count stays 38;
  compare `server_info`'s fingerprint). The server also drops open `/mcp`
  streams after 10 s on stop.
- **Roll back by restoring the pre-upgrade backup** (`chaotic system backup
  --restore <timestamp>`), not by `oxyde migrate` downgrading past 0019: the
  downgrade restores CASCADE but not the dropped NOT NULLs, and rows whose
  author was deleted meanwhile keep a null author. A refreshed service file
  can be put back from `~/.chaotic/service-backups/` (then `systemctl
  --user daemon-reload`).

### Added

- **MCP `issue_update` sets and clears a parent** (`parent`, `no_parent`)
  on both transports, checked before any attestation or write: unknown,
  self, cross-project and cyclic parents are refused. The `issue_block`,
  `issue_label` and `issue_update` descriptions name the CLI command for
  what MCP cannot do yet (CHT-1460).
- **`issue view` shows relations**, and `issue view --json` has a
  `relations` array with the same rows as `issue relations --json`, or
  `relations: null` when the relations call fails (CHT-1431).
- **The open issue detail refreshes live** in the web UI when an agent or
  another client comments, updates, relates or attests on it, whichever
  list it was opened from. Refreshes are ordered and coalesced, keep focus,
  caret and scroll, and hold off while a dropdown, menu or IME composition
  is open (CHT-1237, CHT-1286).

### Fixed

- **`chaotic issue relations` no longer crashes** with `KeyError:
  'related_issue'`: the CLI now reads the flat shape the API returns
  (CHT-1431).
- **A stalled stop no longer leaves the server down.** `system upgrade`
  died on a raw `TimeoutExpired` after 60 s and left the service stopped,
  and an upgrade that found the server stopped never started it again;
  stop and start no longer raise, and when a stop fails, upgrade,
  `reconfigure` and `backup --restore` say whether the server is running
  or down and start it again if it is down (CHT-1474, CHT-1475).
- **Escape in the create-issue modal closes only the topmost layer**: an
  open dropdown first, then a clean modal in one press; a modal with input
  only blurs the field, so a stray Escape no longer discards it (CHT-1231).
- Remote events no longer re-render a sprint detail over an open issue or
  pull you back into the last sprint you viewed (CHT-1487).

### Internal

- `backend/uv.lock`, `cli/uv.lock` and `e2e/uv.lock` are committed; CI,
  `just sync` and the server install/upgrade path install with `uv sync
  --locked`, and `just lock` re-resolves all three (CHT-1201). `uv tool
  install chaotic-cli` is unaffected.
- `CONTRIBUTING.md`, issue forms and a PR template; the a18 and a19
  changelog entries are backfilled (CHT-1463, CHT-1478).
- chaotic.sh refresh: Agents & MCP section, screenshots, What's New, a
  mobile nav, and Docs and license links (CHT-238, CHT-689, CHT-692,
  CHT-694, CHT-695, CHT-1479, CHT-1481, CHT-1482).

## [0.1.0a20] - 2026-10-13

Server and CLI changes merged since a19 (PRs #303-#309). This release
carries two database migrations: run `chaotic system upgrade`, which backs
up and migrates before restarting, rather than restarting the service by
hand.

### Upgrade notes

- **MCP clients must reconnect**: `ritual_attest` and `ritual_complete` gained
  parameters, so a cached toolset is stale (compare `server_info`'s
  `mcp_tool_count` and fingerprint).
- **A note alone no longer clears a ritual that declares an artifact**, and an
  a19 CLI cannot attest such a ritual; upgrade the CLI with the server.
- **Roll back by restoring the pre-upgrade backup**, not by `oxyde migrate`
  downgrading past 0018.

### Added

- **Ritual artifacts** — a ritual can declare an `artifact` (a document or
  a URL) that an attestation must point at: `chaotic ritual create/update
  --artifact`. Attesters supply it with `chaotic ritual attest/complete
  --document` (id, prefix or title) or `--url`, the MCP `ritual_attest` and
  `ritual_complete` tools gain `document` and `url`, and the web UI has an
  artifact selector. A document must exist, belong to the ritual's team, be
  the attester's own, be newer than the sprint or ticket, and back only one
  attestation; a URL must be http(s) with a host. `ritual show` prints the
  artifact (CHT-1359; migration 0018).
- **Every client-facing API route is reachable from the CLI client**, and
  every paginated list method takes `skip`/`limit`, so REST callers are no
  longer stuck on the first page (CHT-1383).

### Fixed

- **Zero-point estimates** show as `0` everywhere (issue, sprint and epic
  views, the web UI) instead of "No estimate", and `epic create --estimate`
  warns on off-scale values like `issue create` does (CHT-1406, CHT-1407).
- **Blocking cycles under concurrency** — the cycle check runs inside the
  insert's transaction behind SQLite's writer lock, so two racing inverse
  `blocks` edges can no longer both land (CHT-1311).
- `get_pending_gates` requires `project_id`, matching the route (CHT-1383).

### Internal

- Migration 0017 records the schema that hand-written migrations 0005-0016
  produced, so `oxyde makemigrations` works again; it executes nothing
  (CHT-1410, CHT-1412).
- Rolling SQLite backup script, `scripts/sqlite-backup.sh`: ten slots across
  minute, hour, daily and weekly tiers, with a disk guard and a lock
  (CHT-1418). Opt-in: nothing installs or schedules it; run it from cron or a
  systemd timer.
- ADR-0002 amended: access control is enforced above the service layer, and
  `foreign_keys` is ON (CHT-1457).

## [0.1.0a19] - 2026-09-06

Server and CLI changes merged since a18 (PRs #266-#301): the September
maintainability review. This release carries two database migrations
(0015, 0016): run `chaotic system upgrade`, which backs up and migrates
before restarting.

### Upgrade notes

- **MCP clients must reconnect**: both MCP transports moved to the `mcp`
  2.x API (`mcp>=2.1,<3`), list tools return compact rows, and errors use
  one envelope. Compare `server_info`'s `mcp_tool_count` and fingerprint
  with what your client cached.
- **Sprint `start_date`/`end_date` are gone**: they are renamed
  `activated_at`/`closed_at` and are now outputs the server stamps, not
  inputs (migration 0016). `SprintCreate`/`SprintUpdate` no longer accept
  dates.
- **The unused sprint token budget is removed** (`token_budget`,
  `tokens_spent` and their derived fields; migration 0015).

### Added

- **Eight new MCP tools (30 to 38)**: the inbox (`inbox_list`,
  `inbox_mark_read`, `inbox_mark_all_read`), revision history
  (`issue_revisions`, `issue_revision`, `doc_revisions`, `doc_revision`),
  and `server_info`, which reports the commit, version and toolset
  fingerprint the server is running (CHT-1335, CHT-1338, CHT-1364,
  CHT-1401).
- **Claim and close refusals report each ritual's attestation state**,
  and `sprint_close` names the rituals limbo is waiting on (CHT-1360,
  CHT-1381).
- **Off-scale estimate warnings**: an estimate outside the project's
  declared scale is stored and reported back as a warning (CHT-1365).
- **A brand-new database gets its schema from the migration chain at
  startup** (CHT-1195).

### Changed

- **`chaotic system upgrade` refuses silent downgrades** (backward or
  diverged targets need `--allow-downgrade`) and verifies that the new
  process, not a stale one, answers the port (CHT-1357, CHT-1363).
- **`chaotic system backup` snapshots through SQLite's online backup API**,
  so a backup taken against a running server is consistent (CHT-1207).
- **MCP list tools** (`issue_list`, `issue_ready`, `doc_list`,
  `project_list`) return compact rows with `count` and `truncated`, and
  issue rows carry resolved names for their foreign keys (CHT-1370,
  CHT-1371).
- `issue_ready` refuses instead of silently widening to the whole team
  (CHT-1355).
- API keys are verified with SHA-256 instead of bcrypt (~260 ms less CPU
  per request); legacy hashes still work and are upgraded on first use
  (CHT-1369).
- Round-robin ritual groups rotate with the sprint and advance on
  ticket claim/close; a group's members must share a trigger (CHT-1280,
  CHT-1403, CHT-1405, CHT-1408).

### Fixed

- **`--estimate 0` is a zero-point estimate**, not "unset" (CHT-1397).
- **Enum filters match**: `DbEnum` registers each enum class on Oxyde's
  filter path, so filtering by a member matches its stored name
  (CHT-1398).
- `close_sprint` claims both transitions with a conditional UPDATE, so
  two racing closes cannot both rotate (CHT-1404).
- Editing an issue description or document always snapshots a revision
  (CHT-1340).

### Internal

- API functions return their response schema by construction (ADR-0005,
  CHT-1348); FastAPI `Query`/`Header` metadata moved to `Annotated`
  (CHT-1375, CHT-1377).
- One shared MCP tool-definition module over a backend protocol
  (CHT-1374); the README tool table is generated (CHT-1395).
- CI runs ruff pyflakes rules (CHT-1362, CHT-1373, CHT-1382); the backend
  suite runs in about 30 seconds (CHT-1413); the test database is built
  from the migration chain (CHT-1208).
- The publish workflow no longer gates PyPI on TestPyPI (CHT-1356).
- Design proposal for duplicate detection on issue create (CHT-1358).

## [0.1.0a18] - 2026-09-05

Server and CLI changes merged since a17 (PRs #229-#264). `v0.1.0a17` was
tagged but never reached PyPI, so a18 is the first PyPI release since a16
and also carries the web UI changes listed under 0.1.0a17. This release
carries one database migration (0014): run `chaotic system upgrade`.

### Upgrade notes

- **MCP clients must reconnect**: the MCP toolset grew from 10 to 30
  tools.
- **Ritual and estimate exemptions need an interactive human**: the CLI
  sends `X-Chaotic-Interactive`, and a human account running
  non-interactively (piped, scripted, MCP) is gated like an agent
  (CHT-1302). Upgrade the CLI with the server.
- The CLI pins `mcp<2`, since `mcp` 2.0.0 removed the API both transports
  used (CHT-1331).

### Added

- **MCP toolset expansion**: `doc_update`, `issue_ready`, issue relation
  tools, writable labels, `doc_link`/`doc_unlink`, sprint tools, ritual
  tools and `project_list`; `issue_start` takes ritual attestations and a
  lease (CHT-1284, CHT-1330, CHT-1332-CHT-1334, CHT-1336, CHT-1337,
  CHT-1339, CHT-1342).
- **`chaotic agent keys create <AGENT>`** mints or rotates an API key for
  an existing agent; the web UI has a matching action (CHT-1303). Agents
  are marked `is_agent` in responses (CHT-1304).
- **Inbox archive**: archive entries in place, persisted server-side, with
  immediate keyboard nav (CHT-1314, CHT-1316; migration 0014).
- `chaotic sprint budget [SPRINT] [AMOUNT]` sets a budget as well as
  reading it (CHT-343).
- `chaotic doc get` / `doc read` aliases for `doc show` (CHT-299), and a
  `refactor` issue type (CHT-976).
- `GET /api/version` and a `git_sha` on `/health` report what is
  deployed; frontend cache-busters are content hashes (CHT-1294).

### Fixed

- **Stranded close intents**: an open intent owned by another principal
  expires after `intent_ttl_minutes` (default 15) and a later claim or
  close takes it over, so a failed non-interactive close no longer makes a
  ticket unclosable; `--attest` supplies notes inline (CHT-1326).
- **MCP output goes through the response schemas**, fixing enum
  name/value mismatches at the root (CHT-1333, CHT-1345, CHT-1348).
- The server refuses to start on a database whose migrations are behind
  the code (CHT-1318).
- Sprint budget deduction is race-safe (CHT-329); parent cycles and
  self/inverse relations are rejected (CHT-297, CHT-298).
- Inbox reads are scoped to current team membership, and project-scoped
  docs are authorized at the project level (CHT-1271, CHT-1273, CHT-1274).
- Mentions and cross-references skip code spans and fences, and re-link on
  comment edit (CHT-801, CHT-803, CHT-1272).
- Free-text CLI prompt input is sanitized (CHT-759); `project create`
  guards against a missing current team (CHT-1176, CHT-1312).
- Web UI: focus returns to the field trigger after an inline edit
  (CHT-1293, CHT-1297).

## [0.1.0a17] - 2026-07-11

Keyboard-navigation wave for the web UI. No CLI changes since a16 — this
release republishes the CLI in lockstep with the frontend it ships alongside.

### Added

- **Roving keyboard focus across list views** — Arrow/Home/End move focus
  through the sidebar nav links, and `j`/`k` alias ArrowDown/ArrowUp in every
  list-nav handler (CHT-1288, CHT-1289).
- **Keyboard nav inside inline field dropdowns** — open, move through, and
  select inline field editors without reaching for the mouse (CHT-1290).
- **List navigation on the Sprints and Epics views** — the same roving-focus
  list nav now covers the Sprints and Epics views (CHT-1291).

## [0.1.0a16] - 2026-07-05

_Drafted 2026-05-16, expanded 2026-07-05 before first publish; a16 never
shipped in between, so everything below lands together._

### Added (2026-07-06/07) — the feature wave

- **`chaotic issue ready`** — "what can I start right now": open, unblocked,
  unclaimed, priority-sorted, epics excluded. `--mine`, `--all-projects`, `--json`.
- **Claim leases** — `issue start` atomically claims (409 `already_claimed` on
  races) and takes a lease (default 2h, `--lease 4h`, re-claim extends). Expired
  leases self-release lazily and loudly: activity event + broadcast, and
  `chaotic await issue X --type lease_expired` wakes on it. Crashed agents no
  longer wedge issues.
- **MCP servers, both transports** — `chaotic mcp` (stdio) for local harnesses
  (`claude mcp add chaotic -- chaotic mcp`) and `/mcp` on the backend
  (Streamable HTTP) for claude.ai / Claude Code web / anything URL-based.
  Ten identical tools, drift-tested. Auth: `Authorization: Bearer <api-key>` or
  a `/mcp/<key>` capability URL (redacted from server logs; use a dedicated
  key — `chaotic auth keys create phone --expires-in 90d`).
- **Inbox** — one "awaiting you" surface: pending gates, mentions, assignments,
  review requests. Unread badge, live updates, `g w`, `chaotic inbox --json`.
- **Email delivery** — SMTP (env-configured, fail-soft when absent) for gate
  requests (with issue deep-link) and team invitations (accept URL) — invites
  are finally deliverable without reading the database.
- **Revision history** — every issue-description and document edit snapshots
  automatically; side-by-side diff viewer; `chaotic issue history` /
  `chaotic doc history`; conflict warnings now guarantee overwrites are
  recoverable.
- **Project config templates + starter packs** — snapshot a project's rituals
  and settings as a reusable template (`template create --from-project`,
  `apply`, YAML `export`/`import`), or start from a bundled pack (`rigor`,
  `consulting`, `human-led`, `solo-agent`): `chaotic project create KEY
  --template rigor`. Apply is idempotent and never deletes.

### Added (2026-07-05)

- **`chaotic await`** — block until matching activity arrives, then exit with the
  event. `await issue <id>`, `await ritual <name>`, `await sprint`, `await issues`,
  `await team/project`, with `--type` filters, `--until` predicates, `--timeout`
  (exit 124), `--include-self`, `--json`. The agent-harness primitive for "park
  this process until something I care about happens."
- **`--json` on every mutation and state-transition command** — a single JSON
  value on stdout (created/affected entity ids included), all human output on
  stderr. Holds even for parse-time errors (bad flags, invalid choices) and
  confirmation refusals. Exit-code contract documented in the README:
  0 success / 1 error / 2 usage / 124 await-timeout.
- Heredoc/`@file`/stdin input for long-text flags (descriptions, comments, docs).
- `chaotic issue list --all-projects`; server-side label filtering (`--label a,b`
  = ALL, now pinned by tests).
- `/health` verifies a real DB round-trip and reports `db` + `version`;
  `chaotic system status` distinguishes ok / degraded / unreachable.

### Fixed (2026-07-05)

- `system install` no longer prints a success banner when the server didn't
  start; `system reconfigure` failure-path recovery instructions render actual
  values instead of literal placeholders.
- `is_service_running()` parses real `launchctl` output on macOS (every caller
  previously saw False-while-running).
- `system upgrade` rebuilds the frontend bundle.
- Validation errors no longer echo submitted values (e.g. passwords) back to
  the terminal, and render readably instead of as a raw Python repr.
- Confirmation prompts go to stderr; under `--json` without `--yes`, commands
  refuse with a machine-readable error instead of hanging on a prompt.
- `issue mine` / `sprint add` / `sprint remove` no longer make N+1 HTTP calls.

### Changed (2026-07-05) — upgrade server and CLI together

- The CLI targets the server's path-nested routes (`/teams/{id}/projects`,
  `/projects/{id}/issues`, ...); the old flat query-param routes were removed
  server-side in the same release. `chaotic system upgrade` updates both sides.
- Backend ORM upgraded (oxyde 0.3.1 → 0.7.x) with data migrations 0006–0008
  (datetime + enum storage normalization, uniqueness backstops). `system
  upgrade` backs up the DB before applying, as always.

### Fixed

- **`chaotic system install` / `upgrade` are broken on `0.1.0a15`** — the published artifact still shells out to `alembic upgrade head`, but the backend no longer ships alembic. Fresh installs and in-place upgrades both fail until this release. `system upgrade` now invokes the project's current migration tool, falls back safely on databases that pre-date the current schema tooling, and reinstalls the `chaotic` binary so the user-installed CLI picks up new code. The riskiest paths back up the database and confirm before applying migrations.
- `RecursionError` on any interactive confirmation prompt (e.g. `chaotic system reconfigure` without `--yes`) — the confirmation helper recursed into itself.
- `IssueTypeChoice.get_metavar()` signature mismatch with newer versions of Click.

### Added

- `chaotic activity` — recent team activity feed.
- `chaotic comments` — unified team-wide comments view across issues and documents (with `--json`).
- `chaotic profile create | show | delete` — manage named profiles from the CLI. Creation supports `--api-url` / `--api-key`; show masks secrets; delete guards the active profile and supports `--yes`.
- `chaotic ritual show` — inspect ritual details.
- `chaotic sprint transactions` — view sprint transaction history.
- `chaotic label update` — edit a label's `--name`, `--color`, or `--description`.
- `chaotic team remove-member`, `chaotic team role`, `chaotic team invitations`, `chaotic team cancel-invite` — team membership and invitation management.
- `chaotic issue comment-edit` / `comment-delete` and `chaotic doc comment-edit` / `comment-delete`.
- Atomic comment-and-assign: `chaotic issue comment ... --assign-to <user>` and `chaotic issue assign ... --comment <msg>`.
- `chaotic issue update --no-sprint` to clear sprint assignment (mirrors `--no-parent`).
- `chaotic issue list --assignee <me|name|id>` and `--parent` as an alias for `--epic`.
- `chaotic issue search --status` filter.
- `--json` output on `issue view` / `issue get` aliases and on `ritual list` (including with `--pending`).
- Issue-type aliases on `--type`: `feat` / `improvement` → `feature`, `doc` → `docs`, `debt` / `techdebt` / `tech-debt` → `tech_debt`.
- Bare sprint-number resolution (e.g. `44` matches `Sprint 44`).
- `doc create` accepts `--description` as an alias for `--body` / `--content`.

### Changed

- `--profile` / `-p` can now appear anywhere on the command line, including after subcommand names.
- `chaotic sprint create` is now a no-op that reports the current active sprint. Sprints are managed implicitly by sprint rotation; manual creation previously produced orphaned duplicates. The legacy `--budget` / `--description` / `--no-budget` options are accepted but hidden.
- All `chaotic doc ...` commands now require an active team context.
- `epic list` no longer fetches sub-issues per row; the table shows `estimate` instead. Use `epic show` for progress detail.
- Network failures (connection errors, timeouts, generic HTTP errors) surface clean messages instead of raw tracebacks.

## [0.1.0a15] - 2026-02-20

Prior releases were not tracked in this file. See the git history for details.
