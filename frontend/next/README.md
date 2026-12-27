# The next web app

It lives at `/next`, beside the current one and not linked from it (CHT-2473).
So far: the desk, lists, the sprint, triage, the ticket, documents and a page for
each agent, all by keyboard.

```bash
npm ci
npm run check     # types
npm test
DAYS=5000 npx vitest run src/chaos.test.ts     # a longer look; FROM=6 DAYS=1 for one bad day
npm run build     # into ../static/next, which the backend serves at /next
dev/check.sh      # what it promises, in a real browser, on made-up data
```

## The desk

`/next` opens on it. `src/desk.ts` decides what's on it, from the data alone:
what **needs you** (whoever it stops comes first), what is **in your hands**,
what is **worth a look** (an agent gone quiet, urgent work nobody has, a project
where most of what got finished nobody asked for), and what happened **while you
were away**. A ticket is on it once, however many notices it has.

Two things on it the server doesn't know, so they're kept in this browser: when
you were last here (two hours without a key or a click counts as away), and
lines you put away that aren't notices. Those come back when there's something
new about them; a project's report comes back after your next time away.

It claims only what it can know. Whether an agent's words ask you something is a
guess, so the words it takes for no question are shown as said to you, never as
something to skip. A line that somebody else settles stays where it is until you
go on, so no key lands on a line you haven't seen.

## One agent

An agent's name leads to its page (`/next/agent/ID`), and so does `G W`.
`src/agent.ts` decides what's on it, from what's written down: what it has in
progress and since when, what it was given, what it finished, what it did on
others' tickets, and what you last said to each other. It never says what an
agent is doing now, or that it's waiting: Chaotic doesn't know.

- **Finished** is what it moved to done itself, whoever has the ticket. A close
  that waited for approval is its own too, not the approver's. Closes from before the server
  wrote down whose they were (CHT-2653) are nobody's.
- **Not answered yet** is only what it wrote as it handed you a ticket, or since,
  with nothing from you after it. A question asked any other way isn't there.
  Where its logbook begins later than your tickets, those are asked who gave
  them to you, up to 150; if that isn't all, the page says so.
- **What it did on others' tickets** has approvals given in Chaotic. Reviews done
  elsewhere aren't written down here.
- It reads back to Monday, at most 1,000 things. "Or more" means there was more.

## One crew

A crew is a few people and agents called by one name. It belongs to the team, so
the menu has crews beside the projects, and somebody can be in several. Its page
is `/next/crew/NAME`; `G C` goes there too. `src/crew.ts` decides what's on it.

- **Goals they have tickets in** are the epics of what's in progress and was
  finished lately. "By this crew" is who moved each ticket to done, now or long
  ago, whoever has it; the server works that out (`/teams/ID/crews/NAME/work`).
- A goal that only one of them works on, who is in another crew too, gets a line
  at the end and not a place of its own.
- **Tickets they finished each week** is the crew together, eight weeks back.
  There's no count for one person, so a crew of one has no chart, and nothing
  says who is awake or idle.

## Changing many at once

`F` filters a list, by words in the title too. `/` finds tickets anywhere, and
Shift+Enter there opens what it found as a list like any other, at an address
of its own. Ctrl+A selects everything a list shows, never what a closed group
hides. Then any key that changes one ticket changes them all, and one undo
takes it back. What you've selected stays in the list until you let it go, even
when it no longer fits the filter.

In the command box (Ctrl+K) you can say what a ticket should be, or everything
you've selected: "bob high", "assign it to me and mark done", "no api",
"bug in webhooks". `src/say.ts` works out what the words mean, and the first line
shows it before you press Enter. It's one step, with one undo. It
takes all of it or none: a word it doesn't know, "no bob" or "high low" is no
change at all, and it says why when there's nothing else to show. An epic needs
"in" before it, or its whole name.

Those changes go out as one request for up to 50 (`src/batch.ts`), each with a
key and an answer of its own, so nothing else in the app knows they went
together. Looking again before an undo goes the same way, up to 100 tickets in
one question. Labels by themselves go one by one. With something else they go in
the same request, which is refused if somebody has changed the labels meanwhile,
and then asked again with theirs kept. What the server refused is named, with the
reason, and a button selects just those.

## Where the data lives

Each file is built only on those above it (`src/circles.test.ts`):

| | |
|---|---|
| `redraw.ts` | tells the page something is different |
| `toasts.ts` | the line that says what just happened |
| `kinds.ts` | what each kind of thing is: how it's sent, read and undone |
| `data.ts` | what's held, and what a screen may ask of it |
| `shelf.ts` | yesterday's copy, kept in the browser |
| `load.ts` | asks the server, and asks again when things may have changed |
| `writing.ts` | what is being written, until it's sent |
| `live.ts` | the open line: what others do, as they do it; and which team it's for |
| `acts.ts` | every way a screen may change something |
| `news.ts` | puts into words what was undone or refused, and why; asks what a ritual wants |
| `visit.ts` | opening the page, being away, closing it, signing out |

`data.ts` is made of the kinds, and they need the data, so it hands itself to
them. What's further down is told through `tell`.

## Every change goes through one place

`src/changes.ts` keeps three things apart, for any kind of thing:

| | |
|---|---|
| **truth** | the server's copy, as last heard |
| **log** | what you did that the server hasn't answered, or refused |
| **view** | truth with the log laid over it: all a screen ever reads |

What follows from that, each with its tests:

- **It shows at once.** A page load, a push or a late answer only touches the
  truth, so none of them can cover what you just did.
- **Two quick changes end on the second.** Changes to one thing go out one at a
  time, in order.
- **Refused words are kept.** They leave the screen (the server doesn't have
  them), and wait in `kept()` until you send them again or throw them away.
  What was to follow them, like handing the ticket back, waits with them.
- **Undo looks first.** Anything that could go over somebody else's work (undo,
  text, a change that waited while the line was down) reads the server's copy
  before it's sent. If someone has been there since, it stops and says who.
  Between that look and the change arriving there's still a moment in which
  they can slip in; closing it takes the server.
- **A closed tab loses nothing.** What's waiting is sent as the page goes, and
  is written down (`src/outbox.ts`) in case it didn't arrive; the next page
  sees to the rest. A closing page can't look first, so undo and edited text go
  then only if the page was hearing of other people's changes to that kind of
  thing (`live`). What stands together (a reply, then a change) goes one part
  at a time, so the rest waits too.
  Otherwise they wait for the next page.
- **All of a line, or none.** Parts in one line go out in order, and when one is
  refused the rest don't go. Marked `whole`, what had already happened is put
  back too, so a ticket isn't left canceled as a repeat of nothing. What had
  happened is written down with the part that's next, so a later page can do it.
- **Done once.** Each change has an `Idempotency-Key`. Not every route on the
  server knows about those, so each kind says whether its own do (`once`).
  Where they don't, and there's no way to look, a change whose answer was lost
  is kept and you're asked, never sent twice.
- **What the server can't take back waits** a few seconds before it goes, so
  undo works until then. After that undo says no, and touches nothing else.
- **Your words go out under your name.** If anybody signs in beside the page or
  on it, it sends nothing more until the server has said it's still you.

A new kind of thing is one entry in `kinds`: how to send it, how to read it,
which of its fields are somebody's words. A `null` for `read` or `touched` gives
up a safeguard, so it has to be written out.

## Wiring a page

1. `createOutbox(user)`, then `createChanges({ save: outbox.save, taken: outbox.taken, wait: true, live, … })`.
2. Load what's needed: `const asked = changes.ask()` before each question, and
   `takeAll` (a whole list) or `take` (one thing, or a page of a list) with it after.
3. `await outbox.take(changes.adopt)`, then `changes.begin()`. Nothing is sent before that.
4. `pagehide`: `changes.leaving()`. `pageshow` with `persisted`, and `online`: `changes.resume()`.
5. After signing in again, and on `storage` for the token: `await stillMe(user)`.
   True: `resume()`. False: reload, for it's somebody else's page now.
6. Signing out: `await outbox.clear()`, after asking about anything still waiting.
   Another open page of the same person keeps what it's showing.
