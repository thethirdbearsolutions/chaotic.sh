# /next, take Plumb

The issue list, an issue, the inbox and the command box, from nothing, beside
the current app. The idea: use the moves of the best-known tool of this kind,
key for key, and invent nothing. Where Chaotic has something that tool lacks
(rituals, budgets, approvals), give it the shape that tool gives the nearest
thing, and no more.

## Run it

```bash
frontend/next/dev/run.sh      # builds, seeds 2,000 made-up issues, serves
```

Open http://127.0.0.1:24399/next and sign in as `ada@example.com` /
`demo-password-1`. `node next/dev/ten.mjs seed.json [film-dir]` (from
`frontend/`) does the ten things by keyboard on a fresh seed, checks each
against the server, and counts the keys.

## What it is made of

| Part | File | Rule |
|---|---|---|
| Data | `src/data.ts` | The one place that holds data. Changes show at once, go out in order, and come off again if refused. One undo stack. |
| Where you are | `src/screen.ts` | What is open, and what each list remembers. |
| Keys | `src/commands.tsx` | One list of commands. The keyboard, the command box, the help sheet and the hints all read it. |
| Row, menu, icons, toast | `src/ui.tsx` | One row for issues. One menu: every picker, search, filters and the command box. |
| Field | `src/editor.tsx` | One field for writing, one way writing is shown. |
| Look | `src/style.css` | Three colours chosen, the rest follow. Four sizes of type, space in fours, two corners. |

**React, TypeScript and Vite, with no component library.** In three years
React will still be maintained and known to whoever, or whatever, is reading
this. Types catch what a page this connected gets wrong. A component library
would bring someone else's row and menu, and those two are the whole product.
The editor is Tiptap, which the current app already uses.

**Everything is in memory.** The team's issues come in one request (about
210 KB compressed for 2,000) and are kept in IndexedDB, so the next visit
draws before it asks. The socket keeps them true.

## Where the borrowed shape went

- **An approval** is the triage bar: the same two keys, `1` yes and `2` no,
  on the issue itself, with what was done above them.
- **A ritual** that holds a ticket asks its question in the one field, then
  finishes what you were doing.
- **Triage** is the backlog with no priority and no owner. Chaotic has no
  status for it.
- **A budget** is the panel beside the sprint, as a cycle's progress would be.

## What the API could not give (worked round for now)

1. **Taking a decision back.** Approving, sending back and archiving an inbox
   entry cannot be reversed, so they are held for ten seconds, and Ctrl+Z
   within that is real. A page closed sooner sends them as it goes.
2. **Marking an inbox entry unread**, and snoozing one. Both keys are absent.
3. **One change to many issues' status or owner.** It is one request each.
4. **Blockers with the list.** They take a query and then one request for each
   blocked issue.
5. **The question behind an assignment.** The inbox entry carries the title,
   not the comment that came with it, so it is worked out from the comments.
6. **A triage status**, or any mark that a person has placed a ticket.
7. **Undoing a new issue** deletes it, and redo cannot bring it back.
