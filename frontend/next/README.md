# Stride, at `/next`

A try at a new web app that starts from the keyboard (CHT-2493). [LANGUAGE.md](LANGUAGE.md) is
the design; this page is how to run it and what it still wants.

## Run it

    cd backend
    DATABASE_URL=sqlite+aiosqlite:////tmp/stride.db SECRET_KEY=local-not-a-secret BCRYPT_ROUNDS=4 uv run uvicorn app.main:app --port 24310 &
    uv run python ../frontend/next/dev/seed.py http://127.0.0.1:24310     # 2,000 made-up issues

Open <http://127.0.0.1:24310/next> and sign in as `ada@example.com` / `demo-password-1`. The build is
checked in. To change it: `cd frontend/next && npm ci`, then `npm run build`, or `npm run dev`
with `CHAOTIC_URL=http://127.0.0.1:24310`. `npm test` tests the language.

## Where things are

| | |
|---|---|
| `src/words.ts` | Every word, and how a phrase is read |
| `src/keys.ts` | Every key: the bottom line, the sheet and the box all read this list |
| `src/store.ts` | All the data, all the changes, undo |
| `src/nav.ts` | Where you are |
| `src/box.ts`, `Box.tsx` | The box |
| `src/parts.tsx` | Row, Field, Icon, Face, Cap |
| `src/List.tsx`, `Reader.tsx` | The left and the right |

## What it wants from the API

Worked round for now:

- **Take back an approval, a rejection or a cleared inbox entry.** There's no way to, so these wait eight seconds
  in the browser before they're sent, and `z` stops them until then. After that they're final.
- **Change many tickets in one call**, all or none. Status and owner can't go through `batch-update`, so seven
  tickets are seven requests, and one can be refused while six go through.
- **Send a comment and hand the ticket back in one call.** It's two or three requests now.
- **"Blocked" and "waits on review" on the issue row.** They come from two extra requests, asked again after changes.
- **The last verdict on a ticket's work.** Once a rejection is sent, only the history says so. The "sent back" on a
  row lasts until you reload.
- **An inbox by ticket.** One question that also assigns you the ticket makes two entries. They're joined here.
