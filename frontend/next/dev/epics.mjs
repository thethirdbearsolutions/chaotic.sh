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
/** The list from the top: each heading with the titles under it. The list draws only what's in view, so go down it. */
const groups = () => p.evaluate(async () => {
    const all = new Map(); let head = '', box = document.querySelector('.row').parentElement;
    while (box && box.scrollHeight <= box.clientHeight) box = box.parentElement;
    for (let y = 0; ; y += 300) {
        box?.scrollTo(0, y); await new Promise((r) => setTimeout(r, 40));
        for (const x of document.querySelectorAll('.group, .row')) if (x.matches('.group')) { head = x.innerText.replace(/\s*\d+\s*$/, '').trim(); all.get(head) ?? all.set(head, new Set()); } else all.get(head)?.add(x.innerText);
        if (!box || y >= box.scrollHeight) break;
    }
    box?.scrollTo(0, 0);
    return [...all].map(([k, v]) => [k, [...v]]);
});
const epic = await call('POST', `/projects/${seed.project}/issues`, { title: 'Umbrella for the harbour', issue_type: 'epic' });
const child = await call('POST', `/projects/${seed.project}/issues`, { title: 'Paint the jetty', parent_id: epic.id, status: 'in_progress' });
const done = await call('POST', `/projects/${seed.project}/issues`, { title: 'Umbrella nobody needs', issue_type: 'epic' });
await call('PATCH', `/issues/${done.id}`, { status: 'canceled' });
if ((await call('GET', `/issues/${epic.id}`)).status !== 'in_progress') { bad++; console.log('BAD  the epic should follow its ticket'); }

const key = child.identifier.split('-')[0];
await p.goto(`${base}/next/${key}/all`); await p.waitForSelector('.row'); await p.waitForTimeout(1000);
const g = await groups(), of = (name) => g.find(([k]) => k === name)?.[1] ?? [];
console.log(g.map(([k, v]) => `${k} ${v.length}`).join(', '));
await want('in progress is the work', async () => of('In Progress').some((t) => t.includes(child.title)) && !g.some(([k, v]) => !['Epics', 'Done', 'Canceled'].includes(k) && v.some((t) => /\bEpic\b/.test(t))) || g.slice(0, 2));
await want('epics have a place of their own', async () => of('Epics').some((t) => t.includes(epic.title)) || of('Epics'));
await want('a canceled one is with the canceled', async () => !of('Epics').some((t) => t.includes(done.title)));
await p.goto(`${base}/next/${key}/active`); await p.waitForSelector('.row'); await p.waitForTimeout(1000);
const a = await groups(); console.log(a.map(([k, v]) => `${k} ${v.length}`).join(", "));
await want("in the active list they come last", async () => is([a.at(-1)[0], a.at(-1)[1].some((t) => t.includes(epic.title))], ["Epics", true]));
if (shots) for (const scheme of ['light', 'dark']) { await p.evaluate((t) => { document.documentElement.dataset.theme = t; }, scheme); await p.waitForTimeout(300); await p.screenshot({ path: `${shots}/epics-${scheme}.png` }); await p.keyboard.press('End'); await p.evaluate(() => { let b = document.querySelector('.row').parentElement; while (b && b.scrollHeight <= b.clientHeight) b = b.parentElement; b?.scrollTo(0, 1e6); }); await p.waitForTimeout(300); await p.screenshot({ path: `${shots}/epics-end-${scheme}.png` }); await p.evaluate(() => { let b = document.querySelector('.row').parentElement; while (b && b.scrollHeight <= b.clientHeight) b = b.parentElement; b?.scrollTo(0, 0); }); }
await browser.close(); process.exit(bad ? 1 : 0);
