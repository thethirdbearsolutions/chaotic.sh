# Stride: the language

Worked out before any screen was drawn. The code follows this page: `src/keys.ts` is the
only list of keys, `src/words.ts` the only list of words.

## The sentence

**Point at a thing, then say what it should be.** You're always on one thing: a row, a
comment, or the rows you've picked. Everything you do is done to that.

## The keys

| | |
|---|---|
| `↑` `↓` (`k` `j`) | **Step.** The next row, or the next part of a ticket. |
| `←` `→` (`K` `J`) | **Stride.** The next big thing: the next group in a list, the next ticket from inside one. |
| `Enter` | **In.** Into a ticket; into its text, to change it. |
| `Esc` | **Out**, by exactly one. Nothing typed is ever lost. |
| `x` | **Pick.** `Shift` with a step picks as you go. |
| `Space` | **The box.** `Ctrl/⌘ K` is the same key while you're typing. |
| `z` | **Undo**, and `Shift z` to do it again. |
| `1` `2` `3` | **Places:** Needs you, Issues, Sprint. |

And five answers, one letter each, that mean the same wherever they make sense:
`y` yes, `n` no (and why), `r` reply, `d` done with this, `c` create.

`/` `s` `p` `a` `e` `l` are doors into the box, already turned to finding, status, priority,
owner, estimate or label. You never need them: the box shows each letter beside its line, so you pick
them up by using it. `?` lists every key.

## The words

The box takes values, not commands. You don't say "set priority to urgent". You say `urgent`.
And you can say several: `urgent wren todo`.

The same words work in three places:

- said to a ticket (`Space`), they **change** it;
- said to the list (`/`), they **narrow** it;
- said to a new ticket (`c`, title, `Tab`), it **starts out** that way.

Words that aren't in the language are looked for in tickets. So `Space`, then what you
half remember, then `Enter` opens it.

## The screen

- **Left is where you are, right is what you're on.** Nothing opens or closes; stepping is reading.
- **The half you're in is bright**, the other is quiet.
- **The bottom line is the only teacher and the only messenger.** On its left, what just
  happened; on its right, what your next key will do to this thing. Every word on it can be clicked.
- **The box is always in one place**, at the top, and always says who it's talking about.
- **Nothing moves under you.** A row you change stays where it is until you leave or press the
  place's number again.

## Undo

Anything the server can take back is sent at once and undone with its opposite. What it can't
take back (a comment, an approval, sending work back, clearing something from Needs you) waits
eight seconds here first, so `z` can stop it. Closing the tab sends it. Nothing asks if you're sure.

## Made of

One row, one menu (rows again), one field, four sizes of type (12, 13, 15, 20), six spaces (2, 4, 8, 12, 16, 24), one
list of keys, one list of words, one store.

**Solid and TypeScript, built with Vite.** A key has to be on screen before the next one
arrives. Solid changes the page inside the same event, with no scheduler between a key and what it
does, and touches only the row that changed. TypeScript, because several hands will work on
this for years and the API's shapes should be checked. No component library: there are four parts.
