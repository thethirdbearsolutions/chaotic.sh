# Sketches of the new web app

The app with no server, on a made-up shop. This branch is never merged.

```bash
npm ci
npm run sketch:open     # then http://127.0.0.1:24500
npm run sketch          # only builds it, into sketch/out: open that from any static host
```

A strip on top of every page, which isn't part of the app, switches between
four ideas for it and between moments of the sprint: filling up, full, the
pause, all answered, the next one. "Let something finish" moves it on. In the
pause people talk by themselves for about two minutes, and Heron answers you.

It also switches how the project is set up, which every page follows. The
address says it too: `?setup=` with `bare` (no budget, epics, rituals or crews,
one person), `budget` (20 points, and the next sprint opens at once), `lot` (the
shop as the files have it, and what you get without it) or `busy` (180 points,
some 60 finished things, 30 agents, questions they answer themselves). `idea=`
takes `ground`, `tape`, `table` or `days`, and `at=` a path to start on, such as
`/next/SHOP/sprint`. A page that can't have an address sets
`window.SKETCH_SETUP` before `setups.js`, which is where all four are made; code
that has to know asks `window.__setup`.

`server.js` stands in for the server and answers in its real shapes. `shop.js`
is the shop: tickets, people, the inbox. `story.js` is what the Web shop's
sprints went on, their pauses and their rooms, and `pause.js` is the part of the
server that serves those. Everything is in memory: load the page again and it's
as it was. `window.__missed` lists what was asked for and isn't answered yet.

To add to the server, make a file, list it in `SHOP` in `vite.sketch.ts` and in
`index.html` before `server.js`, and push a function to `window.SHOP_MORE`. It's
handed the shop and answers with routes, which come before the ones here:

```js
(window.SHOP_MORE ??= []).push(({ D, find, who, send }) => [
  ['GET', '/crews', () => D.crews],
]);
```

Made-up names and words only.

## A week that drifts

`?day=drift` is a week when most of what the Web shop finished was the agents'
own ideas. Look at How it's going (`G H`).

## The crew without crews

Open it with `?nocrews` (http://127.0.0.1:24500/?nocrews) to see the crew on a
server that has no named crews: they're grouped by the project they look after.

## Still pictures

`sketch/stills/` has pictures to react to, not to click through: `crew.png` (one
crew) and `agent.png` (one agent in it). `node sketch/stills/crew.cjs` draws both
again, with `npm run sketch:open` running.
