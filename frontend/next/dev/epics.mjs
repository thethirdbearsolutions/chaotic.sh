/** Epics apart from the work, in a list by status, checked against a freshly seeded server: node next/dev/epics.mjs seed.json [shots-dir] */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const seed = JSON.parse(readFileSync(process.argv[2], 'utf8')), base = process.env.BASE ?? 'http://127.0.0.1:24399', shots = process.argv[3];
const call = async (method, path, body) => (await fetch(`${base}/api${path}`, { method, headers: { Authorization: `Bearer ${seed.tok.ada}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) })).json();
const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: shots ? 2 : 1 });
await ctx.addInitScript((t) => localStorage.setItem('chaotic_token', t), seed.tok.ada);
const p = await ctx.newPage(); let bad = 0;
p.on('pageerror', (e) => { bad++; console.log('page error', e.message); });
const want = async (what, f) => { let got; for (let n = 0; n < 20; n++) { got = await f(); if (got === true) break; await p.waitForTimeout(200); } if (got !== true) bad++; console.log(got === true ? 'ok  ' : 'BAD ', what, got === true ? '' : JSON.stringify(got)); };
const is = (got, wanted) => JSON.stringify(got) === JSON.stringify(wanted) || { got, wanted };
/** The list from the top: each heading, its count and the rows under it. Only what's near the view is drawn, so go down it and note where each line stands. */
const groups = () => p.evaluate(async () => {
    const box = document.querySelector('.rows'), at = new Map();
    for (let y = 0; ; y += 300) {
        box.scrollTo(0, y); await new Promise((r) => setTimeout(r, 40));
        const zero = box.getBoundingClientRect().top - box.scrollTop;
        // Not the heading pinned to the top, which is drawn a second time.
        for (const x of box.querySelectorAll('.group, .row')) if (!x.closest('.stuck')) at.set(Math.round(x.getBoundingClientRect().top - zero), [x.matches('.group'), x.innerText.trim()]);
        if (y >= box.scrollHeight) break;
    }
    box.scrollTo(0, 0);
    const all = [];
    for (const [, [head, text]] of [...at].sort((a, b) => a[0] - b[0])) {
        if (head) { const [, name, count] = text.match(/^(.*?)\s*(\d+)$/s); all.push({ name, count: Number(count), rows: [] }); } else all.at(-1).rows.push(text);
    }
    return all;
});
const epic = await call('POST', `/projects/${seed.project}/issues`, { title: 'Umbrella for the harbour', issue_type: 'epic' });
const child = await call('POST', `/projects/${seed.project}/issues`, { title: 'Paint the jetty', parent_id: epic.id, status: 'in_progress' });
const canceled = await call('POST', `/projects/${seed.project}/issues`, { title: 'Umbrella nobody needs', issue_type: 'epic' });
await call('PATCH', `/issues/${canceled.id}`, { status: 'canceled' });
const done = await call('POST', `/projects/${seed.project}/issues`, { title: 'Umbrella that was finished', issue_type: 'epic' });
await call('PATCH', `/issues/${done.id}`, { status: 'done' });
if ((await call('GET', `/issues/${epic.id}`)).status !== 'in_progress') { bad++; console.log('BAD  the epic should follow its ticket'); }

const key = child.identifier.split('-')[0];
const under = (g, name, title) => g.find((x) => x.name === name)?.rows.some((t) => t.includes(title)) ?? false;
const names = (g) => g.map((x) => x.name), whole = (g) => g.every((x) => x.count === x.rows.length) || g.map((x) => [x.name, x.count, x.rows.length]);
await p.goto(`${base}/next/${key}/all`); await p.waitForSelector('.row');
// These two start folded.
for (const name of ['Canceled', 'Done']) { await p.keyboard.press('End'); await p.evaluate(() => document.querySelector('.rows').scrollTo(0, 1e6)); await p.waitForTimeout(200); await p.locator('.rows > :not(.stuck) .group', { hasText: name }).click(); }
let g;
await want('every ticket is under its heading', async () => whole(g = await groups()));
await want('epics come after the backlog, and before what’s finished', async () => is(names(g = await groups()), ['In Review', 'In Progress', 'Todo', 'Backlog', 'Epics', 'Done', 'Canceled']));
await want('in progress is the work', async () => under(g, 'In Progress', child.title));
await want('no other open group has an epic', async () => is(g.filter((x) => !['Epics', 'Done', 'Canceled'].includes(x.name) && x.rows.some((t) => /\bEpic\b/.test(t))).map((x) => x.name), []));
await want('epics have a place of their own', async () => under(g, 'Epics', epic.title));
await want('a finished one is with the finished', async () => is([under(g, 'Done', done.title), under(g, 'Epics', done.title)], [true, false]));
await want('and a canceled one with the canceled', async () => is([under(g, 'Canceled', canceled.title), under(g, 'Epics', canceled.title)], [true, false]));
await p.goto(`${base}/next/${key}/active`); await p.waitForSelector('.row');
await want('in the active list they come last', async () => { g = await groups(); return is([names(g).at(-1), under(g, 'Epics', epic.title), whole(g)], ['Epics', true, true]); });
if (shots) for (const scheme of ['light', 'dark']) { await p.evaluate((t) => { document.documentElement.dataset.theme = t; }, scheme); await p.waitForTimeout(300); await p.screenshot({ path: `${shots}/epics-${scheme}.png` }); await p.keyboard.press('End'); await p.evaluate(() => { let b = document.querySelector('.row').parentElement; while (b && b.scrollHeight <= b.clientHeight) b = b.parentElement; b?.scrollTo(0, 1e6); }); await p.waitForTimeout(300); await p.screenshot({ path: `${shots}/epics-end-${scheme}.png` }); await p.evaluate(() => { let b = document.querySelector('.row').parentElement; while (b && b.scrollHeight <= b.clientHeight) b = b.parentElement; b?.scrollTo(0, 0); }); }
await browser.close(); process.exit(bad ? 1 : 0);
