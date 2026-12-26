/** What was decided stays on the ticket and in lists (CHT-2567): node next/dev/decided.mjs seed.json */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const seed = JSON.parse(readFileSync(process.argv[2], 'utf8')), base = process.env.BASE ?? 'http://127.0.0.1:24399', shots = process.env.SHOTS;
const call = async (who, method, path, body) => {
    const r = await fetch(`${base}/api${path}`, { method, headers: { Authorization: `Bearer ${seed.tok[who]}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
    if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${await r.text()}`);
    return r.status === 204 ? null : r.json();
};
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
let bad = 0;
const want = async (what, f, tries = 25) => { let got; for (let n = 0; n < tries; n++) { got = await f(); if (got === true) break; await wait(200); } if (got !== true) bad++; console.log(got === true ? 'ok  ' : 'BAD ', what, got === true ? '' : JSON.stringify(got)); };
/** The first load of a page can be slow on a busy machine. What the app does itself has the short limit. */
const OPENING = { timeout: 30_000 };
const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: shots ? 2 : 1 });
const p = await ctx.newPage(); p.setDefaultTimeout(4000); p.setDefaultNavigationTimeout(OPENING.timeout);
p.on('pageerror', (e) => { bad++; console.log('BAD  page error', e.message); });
const shot = async (name) => { if (shots) for (const t of ['dark', 'light']) { await p.evaluate((x) => { document.documentElement.dataset.theme = x; }, t); await p.screenshot({ path: `${shots}/${name}-${t}.png` }); } };
const press = async (...ks) => { for (const k of ks) { await p.keyboard.press(k); await wait(80); } };
const go = async (path) => { await p.goto(base + path); await p.waitForSelector('.app', OPENING); await wait(1200); };
const said = () => p.locator('.verdict').first().innerText({ timeout: 300 }).catch(() => null);
const has = (re, f = said) => async () => re.test((await f()) ?? '') || ((await f()) ?? 'nothing');
const row = (id) => () => p.locator(`.row[data-id="${id}"]`).first().innerText({ timeout: 300 }).catch(() => null);
const late = setTimeout(() => { console.log('BAD  took over 4 minutes'); process.exit(1); }, 240_000);

try {
    await p.goto(`${base}/health`); await p.evaluate(([t, team]) => { localStorage.setItem('chaotic_token', t); localStorage.setItem('chaotic_next_team', team); }, [seed.tok.ada, seed.team]);
    const all = await call('ada', 'GET', `/issues?team_id=${seed.team}&limit=1000`), find = (t) => all.find((i) => i.title.startsWith(t));
    const csv = find('Stream large CSV'), rotate = find('Rotate signing'), now = (i) => call('ada', 'GET', `/issues/${i.id}`);
    const page = (i) => `/next/issue/${i.identifier}`;

    await go(page(csv));
    await want('the card says what was asked', async () => /“[^”]+” asks: /.test(await p.locator('.theirs').innerText()) || 'no');
    await shot('5-asked');
    await press('1');
    await want('approved: the ticket says so at once', has(/Approved by you/), 3);
    await shot('6-approved');
    await want('and what the agent said is still there to read', async () => /did not test an interrupted download/.test(await p.locator('.thread').innerText()) || 'gone');
    await press('Control+z');
    await want('undone: it asks again', async () => await said() === null && await p.locator('.theirs').count() === 1 || await said());
    await press('1');
    // From the key to the server's own word for it, there's no moment without.
    await p.evaluate(() => { window.gaps = 0; new MutationObserver(() => { if (!document.querySelector('.verdict')) window.gaps++; }).observe(document.body, { childList: true, subtree: true }); });
    for (let n = 0; n < 80 && !(await now(csv)).last_decision; n++) await wait(250);
    await want('the server has it', async () => (await now(csv)).last_decision?.verdict === 'approved' || 'no');
    await want('then it says when, too', has(/Approved by you[\s\S]*now/)); await wait(800);
    await want('and never blinked', async () => await p.evaluate(() => window.gaps) === 0 || `${await p.evaluate(() => window.gaps)} times`);

    await go('/next/ENG/all');
    await want('the list has it', has(/Approved/, row(csv.id)));
    await call('ada', 'POST', `/rituals/${(await call('ada', 'GET', `/rituals/pending-approvals?project_id=${rotate.project_id}`)).find((x) => x.issue_id === rotate.id).pending_approvals[0].ritual_id}/reject-issue/${rotate.id}`, { note: 'Say what happens to **old tokens**.' });
    await want('sent back elsewhere: the list hears of it', has(/Sent back/, row(rotate.id)));
    await shot('7-list');
    await call('ada', 'PATCH', `/issues/${csv.id}`, { status: 'todo' });
    await want('moved on: no tag any more', async () => !/Approved/.test(await row(csv.id)()) || 'still there');

    await go(page(rotate));
    await want('sent back, with the words', has(/Sent back by you[\s\S]*Say what happens to old tokens/));
    await shot('8-back');
    const rite = (await now(rotate)).last_decision.ritual_id;
    await call('juniper', 'POST', `/rituals/${rite}/attest-issue/${rotate.id}`, { note: 'Old tokens live for a day.' });
    await want('asked again: it’s a question again', async () => await said() === null && /live for a day/.test(await p.locator('.theirs').innerText()) || await said());
    // Refused by the server: somebody else was first.
    await wait(1200); // a key pressed just as the question changes is not taken as an answer
    await press('1'); await want('approved here', has(/Approved by you/), 3);
    await call('ada', 'POST', `/rituals/${rite}/reject-issue/${rotate.id}`, { note: 'Not yet.' });
    await want('but sent back before that got there: it says what is true', has(/Sent back by you[\s\S]*Not yet/), 80);

    // Two checks on one ticket: a yes to the second doesn't hide the no to the first.
    const two = await call('ada', 'POST', `/projects/${csv.project_id}/rituals`, { name: 'second-look', prompt: 'Look again.', trigger: 'ticket_close', approval_mode: 'review' });
    await call('juniper', 'POST', `/rituals/${two.id}/attest-issue/${rotate.id}`, { note: 'Looked again.' });
    await want('the second one asks', async () => /Looked again/.test(await p.locator('.theirs').innerText({ timeout: 300 }).catch(() => ''))); await wait(1200);
    await press('1'); await want('approved, and still sent back', has(/Sent back by you[\s\S]*Not yet/), 3);
} catch (e) { bad++; console.log('BAD ', e.message); }
clearTimeout(late); await browser.close(); console.log(bad ? `${bad} BAD` : 'all ok'); process.exit(bad ? 1 : 0);
