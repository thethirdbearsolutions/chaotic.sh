# The next web app: Sill

A new front end, beside the current one, at `/next`. It starts from what a
person does here that they don't do elsewhere: agents do the work, and you
have ten minutes. See what needs you, say yes or no, notice what went wrong,
steer, and go.

```bash
frontend/next/dev/serve.sh     # fresh made-up data on http://127.0.0.1:24310/next
                               # ada@example.com, demo-password-1
npm run build                  # into frontend/static/next, which the server serves
npm test
node dev/ten.cjs /tmp/chaotic-next/seed.json out/ film    # the ten things, by keyboard, filmed
```

`/next` shares its sign-in with the current app.

## The idea

- **The desk is the front door**, not the issue list. It has three parts:
  what needs you, what is worth a look, and what happened. It's sorted by who
  is stopped, not by time.
- **Every ask is answered from where you read it**, in the same place, with the
  same keys: **Y** yes, **N** no because, **D** you decide, **R** say something,
  **F** stop and do this first, **E** put away.
- **What was asked sits beside what was done**, so a mismatch shows.
- **Drift is a fact, not a feeling.** A finished ticket was *asked for* if a
  person filed it, or a person made its epic. When most of a day wasn't, the
  desk says so, and offers what you asked for that nobody has started.
- **What you can skip is one line**, and says why.

## The few parts

| One… | Where |
|---|---|
| place that holds the data | `store.ts`: `change` sends at once and undoes with the opposite; `hold` waits 7 seconds, for what the server can't take back |
| list of keys | `keys.ts`: handlers, hints, help and the command box all read it |
| list of things you can do | `actions.tsx`: keys, menus, buttons and the command box all call it |
| row, menu, field, set of marks | `parts.tsx`: the command box is the same menu, bigger |
| scale of type, space and colour | `style.css`: type 11 12 13 15 20, space in fours, one accent. Orange means stuck |
| judgement of what matters | `desk.ts`: pure functions, tested |

The signs `@` person, `!` priority, `#` type or label and `^` epic work in the
new ticket and in the filter. The list **holds still**: a ticket keeps its place
while you work, whatever changes, until you press `.`

## Why these tools

React, TypeScript and Vite, with `marked` and DOMPurify for what people wrote.
No component kit, no state library, no CSS framework. Agents write most of this
code and React is what they know best; types catch what they get wrong; and the
app is small enough that each kit would be more to learn than what it saves.

## What it needs from the API, and does without for now

1. **Take back an approval, a rejection or an archive.** Without it, undo works
   by waiting 7 seconds before sending.
2. **A question as a thing of its own.** Now it's guessed: the last comment on a
   ticket in your hands, or a mention with a question mark.
3. **When you last looked**, kept on the server. Now it's per browser.
4. **"Put away" for things worth a look**, also kept on the server.
5. **"Stop, do this first" in one call.** Now it's two changes and a comment, so
   half can fail. The comment isn't taken back by undo.
6. **Whether a ticket is blocked**, on the list row. Now it's an extra query.
7. **Who is stopped waiting for you.** Now it's guessed from having nothing in progress.
8. **Whether a review was approved**, on the ticket. An approved ticket still
   reads "In review" until its agent finishes it.
9. **Search by words**, comments included. It matches one exact phrase, so the
   box asks for the longest word and sorts the rest out here.
