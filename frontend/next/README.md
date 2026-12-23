# The next web app

It will live at `/next`, beside the current one (CHT-2473). So far there is no
screen, only the part every screen will stand on.

```bash
npm ci
npm run check     # types
npm test
DAYS=5000 npx vitest run src/chaos.test.ts     # a longer look; FROM=6 DAYS=1 for one bad day
```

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
- **A closed tab loses nothing.** Everything still waiting is sent as the page
  goes, and is written down (`src/outbox.ts`) in case it didn't arrive. The
  next page asks again. Each change has an `Idempotency-Key`, so asking twice
  does it once.
- **What the server can't take back waits** a few seconds before it goes, so
  undo works until then. After that undo says no, and touches nothing else.

A new kind of thing is one entry in `kinds`: how to send it, how to read it,
which of its fields are somebody's words.
