/** Canceling as a repeat, and saying one ticket blocks another, checked against a freshly seeded server: node next/dev/repeats.mjs seed.json [shots-dir] */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const seed = JSON.parse(readFileSync(process.argv[2], 'utf8')), base = process.env.BASE ?? 'http://127.0.0.1:24399', shots = process.argv[3];
const call = async (method, path, body, who = 'ada') => { const r = await fetch(`${base}/api${path}`, { method, headers: { Authorization: `Bearer ${seed.tok[who]}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) }); if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${await r.text()}`); return r.status === 204 ? null : r.json(); };
const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: shots ? 2 : 1 });
await ctx.addInitScript((t) => localStorage.setItem('chaotic_token', t), seed.tok.ada);
const p = await ctx.newPage(); let bad = 0;
p.on('pageerror', (e) => { bad++; console.log('page error', e.message); });
const want = async (what, f, tries = 25) => { let got; for (let n = 0; n < tries; n++) { try { got = await f(); } catch (e) { got = e.message; } if (got === true) break; await p.waitForTimeout(200); } if (got !== true) bad++; console.log(got === true ? 'ok  ' : 'BAD ', what, got === true ? '' : JSON.stringify(got)); };
const is = (got, wanted) => JSON.stringify(got) === JSON.stringify(wanted) || { got, wanted };
const press = async (...ks) => { for (const k of ks) { await p.keyboard.press(k); await p.waitForTimeout(80); } };
const picture = async (name) => { if (shots) for (const scheme of ['light', 'dark']) { await p.evaluate((s) => { document.documentElement.dataset.theme = s; }, scheme); await p.waitForTimeout(300); await p.screenshot({ path: `${shots}/repeats-${name}-${scheme}.png` }); } };
const make = (title, more, who) => call('POST', `/projects/${seed.project}/issues`, { title, ...more }, who);
const ties = async (i) => (await call('GET', `/issues/${i.id}/relations`)).map((r) => `${r.relation_type} ${r.direction} ${r.related_issue_identifier}`).sort();
const state = async (i) => (await call('GET', `/issues/${i.id}`)).status;
const text = (at) => p.locator(at).innerText();

const first = await make('Invoices are rounded down twice', { status: 'todo', priority: 'high' });
const again = await make('Rounded twice: invoices come out a penny short', {}, 'bob');
const colour = await make('Pick a colour for the invoices header', { status: 'todo', priority: 'low' });

await p.goto(`${base}/next/ENG/triage`); await p.locator('.row.slim', { hasText: again.title }).click();
await want('triage offers it, with its keys', async () => /A repeat of…\s+M\s*M/.test(await text('.decide footer')) || await text('.decide footer')); await picture('triage');
await press('m', 'm'); await want('the likeliest one is at the top', async () => is(await p.locator('.menu .item .label').first().innerText(), first.title)); await picture('pick');
await press('Enter');
await want('one key later it says what it did', async () => /canceled as a repeat of ENG-\d+/.test(await text('.toast')) || await text('.toast'));
await want('canceled, and the server knows of what', async () => is([await state(again), await ties(again)], ['canceled', [`duplicates outgoing ${first.identifier}`]]));
await want('it has left triage', async () => is(await p.locator('.row.slim', { hasText: again.title }).count(), 0));
await press('Control+z');
await want('one undo takes back all of it', async () => is([await state(again), await ties(again)], ['backlog', []]));
await press('Control+Shift+z');
await want('and one redo does it all again', async () => is([await state(again), await ties(again)], ['canceled', [`duplicates outgoing ${first.identifier}`]]));
await p.goto(`${base}/next/issue/${again.identifier}`); await want('the repeat says so at the top', async () => p.locator('.page .up', { hasText: `A repeat of ${first.identifier}` }).count().then((n) => n === 1 || n)); await picture('repeat');
await p.locator('.page .up', { hasText: 'A repeat of' }).click(); await want('and the other says who repeats it', async () => /Repeated by\s+Rounded twice/.test(await text('.details')) || await text('.details'));

await press('m', 'b'); await p.keyboard.type('colour header'); await press('Enter');
await want('blocked by: shown at once', async () => /Blocked by\s+Pick a colour/.test(await text('.details')) || await text('.details')); await picture('blocked');
await want('and known to the server', async () => (await ties(first)).includes(`blocked_by incoming ${colour.identifier}`) || await ties(first));
await p.goto(`${base}/next/ENG/active`); await want('and marked in the list', async () => p.locator('.row', { hasText: first.title }).locator('.tag', { hasText: 'Blocked' }).count().then((n) => n === 1 || n));
await p.goto(`${base}/next/issue/${first.identifier}`); await want('open it', async () => /Blocked by/.test(await text('.details')));
await press('m', 'b'); await want('it’s ticked', async () => is(await p.locator('.menu .item[data-on] .label').innerText(), colour.title)); await press('Enter');
await want('and picking it again takes it off', async () => is(await ties(first), [`duplicates incoming ${again.identifier}`]));
await press('m', 'x'); await p.keyboard.type('colour header'); await press('Enter'); await want('blocks', async () => (await ties(colour)).includes(`blocked_by incoming ${first.identifier}`) || await ties(colour));
await press('m', 'b'); await p.keyboard.type('colour header'); await press('Enter'); await want('the other way round takes its place', async () => is(await ties(colour), [`blocks outgoing ${first.identifier}`]));
await press('Control+z'); await want('undone, it’s the first way again', async () => is(await ties(colour), [`blocked_by incoming ${first.identifier}`]));

await call('POST', `/issues/${first.id}/relations`, { related_issue_id: (await make('Somebody else’s idea', { status: 'todo', priority: 'low' })).id, relation_type: 'relates_to' }, 'bob');
await want('what somebody else links shows by itself', async () => /Related\s+Somebody else/.test(await text('.details')) || await text('.details'));

const chain = await make('Round once, at the end', { status: 'todo', priority: 'low' });
await call('POST', `/issues/${colour.id}/relations`, { related_issue_id: chain.id, relation_type: 'blocks' });
await press('m', 'b'); await p.keyboard.type('Round once at the end'); await press('Enter');
await want('is refused, and it says why', async () => /cycle|circular/i.test(await text('.toast')) || await text('.toast'));
await want('and nothing is left of it', async () => !/Round once/.test(await text('.details')) || await text('.details'));

await p.goto(`${base}/next/ENG/triage`); await p.waitForSelector('.row.slim'); const two = await p.locator('.row.slim .key').allInnerTexts().then((l) => l.slice(0, 2));
await press('x', 'j', 'x', 'm', 'm'); await p.keyboard.type('Round once at the end'); await press('Enter');
await want('several at once', async () => is(await ties(chain).then((l) => l.filter((x) => x.startsWith('duplicates incoming')).map((x) => x.split(' ')[2]).sort()), [...two].sort()));
await press('Control+z'); await want('and one undo', async () => is(await ties(chain).then((l) => l.filter((x) => x.startsWith('duplicates')).length), 0));

// The server says no to canceling: then nothing has happened. Its answer is lost: then it's asked again, and it's there once.
const lone = await make('Rounded down, then up', { status: 'todo', priority: 'low' }), quick = () => call('GET', `/issues/${lone.id}`).then((i) => i.status);
await p.goto(`${base}/next/issue/${lone.identifier}`); await want('open another', async () => (await p.locator('.page .name').inputValue()) === lone.title);
let refused = 0; const no = (r) => (r.request().method() !== 'GET' && !r.request().url().includes('/relations') ? (refused++, r.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ detail: 'The sprint is over its budget.' }) })) : r.fallback());
await p.route('**/api/issues/**', no); await press('m', 'm'); await p.keyboard.type('Round once at the end'); await press('Enter');
await want('a cancel that’s refused says why', async () => /over its budget/.test(await text('.toast')) || await text('.toast'));
await want('and leaves no half of it', async () => is([refused > 0, await quick(), await ties(lone), await p.locator('.page .up', { hasText: 'A repeat of' }).count()], [true, 'todo', [], 0])); await p.unroute('**/api/issues/**', no);
let lost = 0; const drop = async (r) => { if (r.request().method() === 'POST' && !lost++) { await r.fetch(); return r.abort(); } return r.fallback(); };
await p.route('**/relations', drop); await press('m', 'm'); await p.keyboard.type('Round once at the end'); await press('Enter');
await want('an answer that’s lost: it’s there once', async () => is([lost > 1, await quick(), await ties(lone), await p.locator('.page .up', { hasText: 'A repeat of' }).count()], [true, 'canceled', [`duplicates outgoing ${chain.identifier}`], 1]), 60);
await browser.close(); process.exit(bad ? 1 : 0);
