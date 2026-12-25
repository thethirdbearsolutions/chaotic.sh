/** Placing new tickets, and the words two readers stopped at, checked against a freshly seeded server: node next/dev/triage.mjs seed.json [shots-dir] */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const seed = JSON.parse(readFileSync(process.argv[2], 'utf8')), base = process.env.BASE ?? 'http://127.0.0.1:24399', shots = process.argv[3];
const call = async (method, path, body, who = 'ada') => { const r = await fetch(`${base}/api${path}`, { method, headers: { Authorization: `Bearer ${seed.tok[who]}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) }); if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${await r.text()}`); return r.status === 204 ? null : r.json(); };
const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: shots ? 2 : 1 });
await ctx.addInitScript((t) => localStorage.setItem('chaotic_token', t), seed.tok.ada);
const p = await ctx.newPage(); let bad = 0;
p.on('pageerror', (e) => { bad++; console.log('page error', e.message); });
const want = async (what, f, tries = 20) => { let got; for (let n = 0; n < tries; n++) { try { got = await f(); } catch (e) { got = e.message; } if (got === true) break; await p.waitForTimeout(200); } if (got !== true) bad++; console.log(got === true ? 'ok  ' : 'BAD ', what, got === true ? '' : JSON.stringify(got)); };
const is = (got, wanted) => JSON.stringify(got) === JSON.stringify(wanted) || { got, wanted };
const press = async (...ks) => { for (const k of ks) { await p.keyboard.press(k); await p.waitForTimeout(80); } };
const picture = async (name) => { if (shots) for (const scheme of ['light', 'dark']) { await p.evaluate((s) => { document.documentElement.dataset.theme = s; }, scheme); await p.waitForTimeout(300); await p.screenshot({ path: `${shots}/triage-${name}-${scheme}.png` }); } };

const LONG = 'The invoice page shows last month’s total when somebody changes the plan twice in one day';
const blocker = await call('POST', `/projects/${seed.project}/issues`, { title: 'Decide which time zone an invoice’s day is counted in, before anybody builds on it', status: 'todo', priority: 'high' });
const sprint = (await call('GET', `/projects/${seed.project}/sprints`)).find((s) => s.status === 'active');
const held = await call('POST', `/projects/${seed.project}/issues`, { title: 'Count invoices by day', status: 'todo', priority: 'high', sprint_id: sprint.id });
await call('POST', `/issues/${blocker.id}/relations`, { related_issue_id: held.id, relation_type: 'blocks' });
await call('POST', `/projects/${seed.project}/issues`, { title: LONG }, 'bob');

await p.goto(`${base}/next/ENG/triage`); await p.waitForSelector('.row.slim');
const bar = () => p.locator('.bar .note').first().innerText(), side = () => p.locator('.side a', { hasText: 'Triage' }).locator('em').innerText().then(Number);
const start = await side(), first = p.locator('.row.slim').first();
await want('the page says how many are left, as the sidebar does', async () => is(await bar(), `${start} to place`));
await want('a long title can be read to its end', async () => first.locator('.title').evaluate((el, t) => (el.textContent === t && el.scrollHeight <= el.clientHeight + 1) || [el.textContent, el.scrollHeight, el.clientHeight], LONG));
await press('p', '2');
await want('one you’ve placed stays, and looks placed', async () => is([await first.locator('.title').innerText(), await first.locator('.of').innerText()], [LONG, 'Placed']));
await want('and counts no more', async () => is([await bar(), await side()], [`${start - 1} to place`, start - 1]));
await press('j', 'a'); await p.keyboard.type('Juniper'); await press('Enter'); await picture('list');
await want('the same with an owner', async () => is([await p.locator('.row.slim[data-placed]').count(), await side()], [2, start - 2]));
await press('Control+z'); await want('undone, it’s there to be placed', async () => is([await p.locator('.row.slim[data-placed]').count(), await side()], [1, start - 1]));
await press('2'); await press('Control+z'); await want('an undone cancel says so first', async () => /^Undone\s+ENG-\d+ canceled/.test(await p.locator('.toast').last().innerText()) || await p.locator('.toast').last().innerText()); await picture('undone');
await press('f'); await p.keyboard.type('short'); await press('Enter'); await want('with a filter, how many of them', async () => /^\d+ of \d+ to place$/.test(await bar()) || await bar()); await press('Shift+F');
const some = await p.locator('.row.slim').nth(3).getAttribute('data-id'); await p.locator('.row.slim').nth(3).click(); await press('Shift+T'); await p.keyboard.type('epic'); await press('Enter');
await want('the list and the page agree on what is placed', async () => is([await p.locator(`.row.slim[data-id="${some}"] .of`).innerText(), /^Placed/.test(await p.locator('.decide .note').innerText())], ['Placed', true])); await press('Control+z');
await press('x', 'j', 'x', 's'); await p.keyboard.type('canceled'); await press('Enter'); await want('what is thrown away isn’t called placed', async () => is(await p.locator('.row.slim[data-picked] .of').allInnerTexts(), ['Canceled', 'Canceled'])); await press('Control+z');
await press('p', '4', 'Escape'); await want('several placed together stay too', async () => is(await p.locator('.row.slim[data-placed]').count(), 3)); await press('Control+z');
await press('g', 'a'); await press('g', 't'); await want('left and come back, the placed one is gone', async () => is([await p.locator('.row.slim[data-placed]').count(), await bar()], [0, `${start - 1} to place`]));

await press('g', 'v'); await p.waitForSelector('.sprint .related');
await want('the sprint names what blocks, in full, and that nobody has it', async () => p.locator('.sprint .prop.tall', { hasText: 'Count invoices' }).evaluate((el, t) => (el.querySelector('small').textContent === `by ${t[1]}  ${t[0]} (nobody has it)` && el.querySelector('span').scrollWidth <= el.querySelector('span').clientWidth) || el.innerText, [blocker.title, blocker.identifier])); await want('and its budget can be seen, however much is under it', async () => is(await p.locator('.budget').evaluate((el) => el.clientHeight), 6)); await picture('sprint');

await call('PATCH', `/issues/${held.id}`, { status: 'canceled' }); await call('PATCH', `/issues/${held.id}`, { status: 'todo' });
await p.goto(`${base}/next/issue/${held.identifier}`); await want('there and back is one line in the history', async () => /moved it to Canceled and back to Todo/.test(await p.locator('.thread').innerText()) || await p.locator('.thread').innerText());
await p.goto(`${base}/next`); await p.waitForSelector('.letter'); await want('a line on the desk says which project', async () => is(await p.locator('.letter .of').first().innerText(), 'ENG')); await picture('desk');
await press('c'); await p.keyboard.type('Something new'); await press('Control+k'); await p.keyboard.type('high bug'); await want('a new ticket can be told what it is, as it says', async () => is(await p.locator('.menu .item .label').first().innerText(), 'Priority: High · Type: Bug')); await press('Enter'); await picture('new');
await want('and it is', async () => is(await p.locator('.draft [data-prop=priority], .draft [data-prop=kind]').allInnerTexts(), ['High', 'Bug']));
await browser.close(); process.exit(bad ? 1 : 0);
