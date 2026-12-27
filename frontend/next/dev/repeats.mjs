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
/** Type it in the box, and Enter once there's something to choose: a page that has just opened is still looking. */
const choose = async (words) => { await p.keyboard.type(words); await p.waitForFunction(() => { const m = document.querySelector('.menu'); return m?.querySelector('.item') && !/Looking further/.test(m.innerText); }, null, { timeout: 15_000 }); await press('Enter'); };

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

await press('m', 'b'); await choose('colour header');
await want('blocked by: shown at once', async () => /Blocked by\s+Pick a colour/.test(await text('.details')) || await text('.details')); await picture('blocked');
await want('and known to the server', async () => (await ties(first)).includes(`blocked_by incoming ${colour.identifier}`) || await ties(first));
await p.goto(`${base}/next/ENG/active`); await want('and marked in the list', async () => p.locator('.row', { hasText: first.title }).locator('.tag', { hasText: 'Blocked' }).count().then((n) => n === 1 || n));
await p.goto(`${base}/next/issue/${first.identifier}`); await want('open it', async () => /Blocked by/.test(await text('.details')));
await press('m', 'b'); await want('it’s ticked', async () => is(await p.locator('.menu .item[data-on] .label').innerText(), colour.title)); await press('Enter');
await want('and picking it again takes it off', async () => is(await ties(first), [`duplicates incoming ${again.identifier}`]));
await press('m', 'x'); await choose('colour header'); await want('blocks', async () => (await ties(colour)).includes(`blocked_by incoming ${first.identifier}`) || await ties(colour));
await press('m', 'b'); await choose('colour header'); await want('the other way round takes its place', async () => is(await ties(colour), [`blocks outgoing ${first.identifier}`]));
await press('Control+z'); await want('undone, it’s the first way again', async () => is(await ties(colour), [`blocked_by incoming ${first.identifier}`]));

await call('POST', `/issues/${first.id}/relations`, { related_issue_id: (await make('Somebody else’s idea', { status: 'todo', priority: 'low' })).id, relation_type: 'relates_to' }, 'bob');
await want('what somebody else links shows by itself', async () => /Related\s+Somebody else/.test(await text('.details')) || await text('.details'));

const chain = await make('Round once, at the end', { status: 'todo', priority: 'low' });
await call('POST', `/issues/${colour.id}/relations`, { related_issue_id: chain.id, relation_type: 'blocks' });
await press('m', 'b'); await choose('Round once at the end');
await want('is refused, and it says why', async () => /in a circle: ENG-\d+ already waits for ENG-\d+/.test(await text('.toast')) || await text('.toast'));
await want('and nothing is left of it', async () => !/Round once/.test(await text('.details')) || await text('.details'));

await p.goto(`${base}/next/ENG/triage`); await p.waitForSelector('.row.slim'); const two = await p.locator('.row.slim .key').allInnerTexts().then((l) => l.slice(0, 2));
await press('x', 'j', 'x', 'm', 'm'); await choose('Round once at the end');
await want('several at once', async () => is(await ties(chain).then((l) => l.filter((x) => x.startsWith('duplicates incoming')).map((x) => x.split(' ')[2]).sort()), [...two].sort()));
await press('Control+z'); await want('and one undo', async () => is(await ties(chain).then((l) => l.filter((x) => x.startsWith('duplicates')).length), 0));

// The server says no to canceling: then nothing has happened. Its answer is lost: then it's asked again, and it's there once.
const lone = await make('Rounded down, then up', { status: 'todo', priority: 'low' }), quick = () => call('GET', `/issues/${lone.id}`).then((i) => i.status);
await p.goto(`${base}/next/issue/${lone.identifier}`); await want('open another', async () => (await p.locator('.page .name').inputValue()) === lone.title);
let refused = 0; const no = (r) => (r.request().method() !== 'GET' && !r.request().url().includes('/relations') ? (refused++, r.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ detail: 'The sprint is over its budget.' }) })) : r.fallback());
await p.route('**/api/issues/**', no); await press('m', 'm'); await choose('Round once at the end');
await want('a cancel that’s refused says why', async () => /over its budget/.test(await text('.toast')) || await text('.toast'));
await want('and leaves no half of it', async () => is([refused > 0, await quick(), await ties(lone), await p.locator('.page .up', { hasText: 'A repeat of' }).count()], [true, 'todo', [], 0])); await p.unroute('**/api/issues/**', no);
let lost = 0; const drop = async (r) => { if (r.request().method() === 'POST' && !lost++) { await r.fetch(); return r.abort(); } return r.fallback(); };
await p.route('**/relations', drop); await press('m', 'm'); await choose('Round once at the end');
await want('an answer that’s lost: it’s there once', async () => is([lost > 1, await quick(), await ties(lone), await p.locator('.page .up', { hasText: 'A repeat of' }).count()], [true, 'canceled', [`duplicates outgoing ${chain.identifier}`], 1]), 60);
await p.unroute('**/relations', drop);

// What a list doesn't know of is looked up before anything is done to it.
const one = await make('Kettle descaling', { status: 'todo', priority: 'low' }), two2 = await make('Descaling the kettle', { status: 'todo', priority: 'low' }), row = (i) => p.locator('.row', { hasText: i.title });
await call('POST', `/issues/${one.id}/relations`, { related_issue_id: two2.id, relation_type: 'relates_to' }, 'bob');
const inList = async (i) => { await p.goto(`${base}/next/ENG/active`); await row(i).waitFor(); await row(i).hover(); await p.keyboard.press('x'); await want(`select ${i.identifier}`, async () => is(await p.locator('.row[data-picked] .title').allInnerTexts().then((l) => l.length), 1)); };
const pickOne = async (keys, i) => { await press(...keys); await p.keyboard.type(i.identifier); await p.waitForTimeout(200); };
await inList(one); await press('m', 'r'); await want('in a list too, what’s linked is ticked', async () => is(await p.locator('.menu .item[aria-checked=true] .label').allInnerTexts(), [two2.title])); await press('Escape');
await pickOne(['m', 'x'], two2); await press('Enter'); await want('a plain link becomes a block', async () => is(await ties(one), [`blocks outgoing ${two2.identifier}`]));
await press('Control+z'); await want('and undo makes it plain again', async () => is((await ties(one)).map((x) => x.split(' ').at(0)), ['relates_to']));

// Live: a link between tickets no list would ask about goes when it's taken off.
await call('POST', `/issues/${two2.id}/relations`, { related_issue_id: lone.id, relation_type: 'blocks' }); await call('PATCH', `/issues/${lone.id}`, { status: 'todo' });
await want('blocked, said the server', async () => is(await row(lone).locator('.tag', { hasText: 'Blocked' }).count(), 1));
await call('PATCH', `/issues/${two2.id}`, { status: 'canceled' }); await want('not while the other is closed', async () => is(await row(lone).locator('.tag', { hasText: 'Blocked' }).count(), 0));
const rel = (await call('GET', `/issues/${two2.id}/relations`)).find((r) => r.related_issue_id === lone.id); await call('DELETE', `/issues/${two2.id}/relations/${rel.id}`); await p.waitForTimeout(800);
await call('PATCH', `/issues/${two2.id}`, { status: 'todo' }); await want('it’s open again', async () => is(await row(two2).count(), 1)); await p.waitForTimeout(500);
await want('and blocks nothing now', async () => is(await row(lone).locator('.tag', { hasText: 'Blocked' }).count(), 0));

// Offline, while somebody deletes the original or moves the ticket: all of it happens, or none.
const teapot = await make('Teapot lid', { status: 'todo', priority: 'low' }), cup = await make('Cup handle', { status: 'todo', priority: 'low' });
const offline = async (i, other, meanwhile) => { await p.goto(`${base}/next/issue/${i.identifier}`); await want(`open ${i.identifier}`, async () => (await p.locator('.page .name').inputValue()) === i.title); await p.waitForTimeout(500); await ctx.setOffline(true); await pickOne(['m', 'm'], other); await press('Enter'); await p.waitForTimeout(300); await meanwhile(); await ctx.setOffline(false); };
await offline(teapot, cup, () => call('DELETE', `/issues/${cup.id}`));
await want('the original has gone: it isn’t canceled after all, and says so', async () => is([await state(teapot), /is Todo again/.test(await text('.toast'))], ['todo', true]), 80);
await offline(one, teapot, async () => { await call('PATCH', `/issues/${one.id}`, { status: 'in_progress' }, 'bob'); await p.waitForTimeout(10500); });
await want('somebody has started on it: it isn’t called a repeat either', async () => is([await state(one), (await ties(one)).filter((x) => x.startsWith('dup')), /link wasn’t made either/.test(await text('.toast'))], ['in_progress', [], true]), 80);

await call('PATCH', `/issues/${one.id}`, { status: 'done' }); await p.goto(`${base}/next/issue/${one.identifier}`); await want('open one that’s done', async () => (await p.locator('.page .name').inputValue()) === one.title);
await pickOne(['m', 'm'], teapot); await press('Enter'); await want('it stays done, and isn’t said to be canceled', async () => is([await state(one), /marked as a repeat of/.test(await text('.toast'))], ['done', true]));
const odd = await make('Xylophone', { status: 'todo', priority: 'low' }); await p.goto(`${base}/next/issue/${odd.identifier}`); await want('open one like no other', async () => (await p.locator('.page .name').inputValue()) === odd.title);
await press('m', 'm'); await want('nothing is chosen for you', async () => is([await p.locator('.menu .item').count() > 0, await p.locator('.menu .item[data-on]').count()], [true, 0])); await press('Enter'); await want('so Enter does nothing', async () => is(await state(odd), 'todo')); await press('ArrowDown'); await want('down goes to the first', async () => is(await p.locator('.menu .item').first().getAttribute('data-on'), 'true')); await press('Escape');
const long = await make(`Repeat of something ${'very '.repeat(60)}long`, { status: 'todo', priority: 'low' }); await call('POST', `/issues/${odd.id}/relations`, { related_issue_id: long.id, relation_type: 'duplicates' });
await want('a long title ends in the column', async () => { const [a, b] = await Promise.all(['.page .up', '.page .name'].map((x) => p.locator(x).first().boundingBox())); return a.x + a.width <= b.x + b.width + 1 || [a, b]; });
// Kept as the one to do: it can't be canceled in favour of its own repeat.
const kept = await make('Printer prints upside down', { status: 'todo', priority: 'low' }), closed = await make('Printer: everything upside down', { status: 'todo', priority: 'low' });
await call('POST', `/issues/${closed.id}/relations`, { related_issue_id: kept.id, relation_type: 'duplicates' }); await call('PATCH', `/issues/${closed.id}`, { status: 'canceled' });
await p.goto(`${base}/next/issue/${kept.identifier}`); await want('open the one that was kept', async () => (await p.locator('.page .name').inputValue()) === kept.title && (await text('body')).includes(closed.title));
await pickOne(['m', 'm'], closed); await press('Enter'); await want('it says which is a repeat of which', async () => (await text('.toast')).includes(`${closed.identifier} is a repeat of ${kept.identifier} already`) || await text('.toast'));
await want('and how to turn it round', async () => (await text('.toast')).includes(`reopen ${closed.identifier} and take that link off first`) || await text('.toast'));
await p.waitForTimeout(800); await want('and it stays open, with its link', async () => is([await state(kept), await ties(kept)], ['todo', [`duplicates incoming ${closed.identifier}`]]));
await browser.close(); process.exit(bad ? 1 : 0);
