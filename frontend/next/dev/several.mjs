/** Finding tickets and changing them together, by keyboard, checked against a freshly seeded server: node next/dev/several.mjs seed.json [shots-dir] */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const seed = JSON.parse(readFileSync(process.argv[2], 'utf8')), base = process.env.BASE ?? 'http://127.0.0.1:24399', shots = process.argv[3];
const call = async (method, path, body) => (await fetch(`${base}/api${path}`, { method, headers: { Authorization: `Bearer ${seed.tok.ada}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) })).json();
const get = (path) => call('GET', path);
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript((t) => localStorage.setItem('chaotic_token', t), seed.tok.ada);
let p = await ctx.newPage(), bad = 0;
p.on('pageerror', (e) => { bad++; console.log('page error', e.message); });
const press = async (...ks) => { for (const k of ks) { await p.keyboard.press(k); await p.waitForTimeout(60); } };
const type = async (t) => { await p.keyboard.type(t); await p.waitForTimeout(60); };
const want = async (what, f, tries = 20) => { let got; for (let n = 0; n < tries; n++) { got = await f(); if (got === true) break; await p.waitForTimeout(200); } if (got !== true) bad++; console.log(got === true ? 'ok  ' : 'BAD ', what, got === true ? '' : JSON.stringify(got)); };
const shot = (name) => shots && p.screenshot({ path: `${shots}/${name}.png` });
const chip = () => p.locator('.picked b').innerText({ timeout: 300 }).catch(() => 'none');
const toast = () => p.locator('.toast').innerText({ timeout: 300 }).catch(() => 'none');
const rows = () => p.locator('.row').count();
const sent = [], asked = []; p.on('request', (r) => { if (r.url().includes('/issues')) (r.method() === 'GET' ? asked : sent).push(new URL(r.url()).pathname); });

// Six about one thing, scattered; and seventy more.
const made = [];
for (const [n, t] of ['Lantern is slow to light', 'Dim the lantern at night', 'Broken lantern glass', 'Lantern: oil gauge', 'Move lantern settings', 'Lantern in the hall'].entries()) made.push(await call('POST', `/projects/${seed.project}/issues`, { title: t, status: ['backlog', 'todo', 'in_progress'][n % 3], priority: 'low' }));
const crowd = [];
for (let n = 0; n < 70; n++) crowd.push(await call('POST', `/projects/${seed.project}/issues`, { title: `Candle number ${n}`, priority: 'low' }));
const now = (all) => Promise.all(all.map((i) => get(`/issues/${i.id}`)));
const every = async (all, yes) => { const s = await now(all); return s.every(yes) || s.map((i) => `${i.status}/${i.priority}`).join(' ').slice(0, 300); };

await p.goto(`${base}/next`); await p.waitForSelector('.letter'); await p.waitForTimeout(1200);
// ---- from search
await press('/'); await type('lantern'); await shot('1-search');
await want('search offers its results as a list', async () => (await p.locator('.found').innerText()).includes('Open all 6 as a list'));
await press('Shift+Enter');
await want('and opens them as one', async () => (await rows()) === 6 && (await p.locator('.bar h1').innerText()) === '“lantern”');
await press('x');
await want('one selected: the bar offers the rest', async () => (await p.locator('.picked').innerText()).includes('Select all 6'));
await press('Control+a'); await want('one key selects them all', async () => (await chip()) === '6 selected'); await shot('2-selected');
sent.length = 0;
await press('p', '2');
await want('one change', () => every(made, (i) => i.priority === 'high'));
await want('in one request', async () => (sent.length === 1 && sent[0].endsWith('/issues/batch')) || sent);
await want('none of them moved or left', async () => (await rows()) === 6 && (await chip()) === '6 selected');
await press('Control+z'); await want('one undo', () => every(made, (i) => i.priority === 'low'));
await press('Control+Shift+z'); await want('and done again', () => every(made, (i) => i.priority === 'high'));
const back = (to = '/next') => async () => new URL(p.url()).pathname === to || p.url();
await press('Escape', 'Enter', 'Escape', 'Escape'); await want('Escape goes back to where you searched from, a ticket or two later', back());
await press('/'); await type('lantern'); await press('Enter'); const ticket = new URL(p.url()).pathname;
await press('/'); await type('candle'); await press('Shift+Enter', 'Enter', '/'); await type('lantern'); await press('Shift+Enter', 'Escape');
await want('also from a search made on what a search found', back(ticket));
await press('Escape'); await want('and then on to the list before', back());
// The only one there is gets another name: what has some of the words doesn't take its place.
const [{ id: only }] = [await call('POST', `/projects/${seed.project}/issues`, { title: 'Zinc lantern', priority: 'low' })]; await p.waitForTimeout(800);
await press('/'); await type('zinc lantern'); await press('Shift+Enter'); await want('one found', async () => (await rows()) === 1);
await call('PATCH', `/issues/${only}`, { title: 'Copper kettle' }); await p.waitForTimeout(1500); await want('renamed, it stays, alone', async () => (await rows()) === 1 && (await p.locator('.row').innerText()).includes('Copper kettle'));
await call('DELETE', `/issues/${only}`).catch(() => {}); await want('deleted, it goes, and nothing comes instead', async () => (await rows()) === 0 || rows());
await p.goto(`${base}/next/search/50%`); await want('an odd address is no blank page', async () => (await p.locator('.bar h1').innerText({ timeout: 300 }).catch(() => '')) === '“50%”');
await p.goto(`${base}/next`); await p.waitForSelector('.letter'); await p.waitForTimeout(800);
await press('/'); await type('lantern'); await press('Shift+ArrowDown');
await want('Shift+Down in search selects the first two', async () => (await chip()) === '2 selected' && (await rows()) === 6);
await press('Shift+ArrowDown'); await want('and goes on selecting', async () => (await chip()) === '3 selected');
await p.reload(); await p.waitForSelector('.row'); await want('the list has an address of its own', async () => (await rows()) === 6);
const found = p.url(); await press('Escape'); await want('and still knows where you searched from', back()); await p.goto(found); await p.waitForSelector('.row');
await press('Control+k'); await type('lantern oil'); await press('Shift+Enter'); await want('the command box does the same', async () => (await rows()) === 1);
await press('/'); await type('50% / #a?b'); await press('Shift+Enter'); await want('nothing found opens nothing', async () => (await p.locator('.menu').count()) === 1); await press('Escape');

// ---- from a filter
await press('g', 'e'); await press('f'); await type('lantern'); await shot('3-filter'); await press('Enter');
await want('a list is filtered by words in the title', async () => (await rows()) === 6 && (await p.locator('.chip').innerText()).replace(/\s+/g, ' ').includes('Title has lantern')); await shot('4-filtered');
await press('f'); await type('todo'); await press('Enter');
await want('and by a value, typed straight away', async () => (await rows()) === 2 || [await rows(), await p.locator('.chip').allInnerTexts()]);
await press('Shift+F', 'Control+k'); await type('lantern'); await press('Shift+Enter'); await press('Escape');
await press('g', 'e', 'f'); await type('rate'); await want('words come before an epic that has them somewhere', async () => /^Title has/.test(await p.locator('.menu .item').first().innerText()) || p.locator('.menu .item').allInnerTexts()); await press('Escape');
// What you've selected stays, though the filter wouldn't show it any more.
await press('f'); await type('lantern'); await press('Enter', 'f'); await type('todo'); await press('Enter', 'Control+a', 's', '3');
await want('two set to In Progress stay in a list of Todo', async () => (await rows()) === 2 && (await chip()) === '2 selected');
await press('p', '1'); await want('so the next key is about them too', async () => { const s = (await now(made)).filter((i) => i.priority === 'urgent'); return (s.length === 2 && s.every((i) => i.status === 'in_progress')) || s.length; });
await want('and it says that they don’t fit', async () => /2 no longer fit this list/.test(await p.locator('.picked').innerText()));
await press('Control+z'); await want('that’s undone', () => every(made, (i) => i.priority === 'high')); await press('Control+z'); await want('and that', async () => (await now(made)).filter((i) => i.status === 'todo').length === 2);
// Another filter lets go of what it hides.
await press('Escape', 'Shift+F', 'f'); await type('lantern'); await press('Enter', 'Control+a'); await want('six selected', async () => (await chip()) === '6 selected');
await press('f'); await type('lantern oil'); await press('Enter'); await want('under another filter, only what it shows', async () => ((await chip()) === '1 selected' && (await rows()) === 1) || [await chip(), await rows()]);
await press('Escape', 'Shift+F'); await press('f'); await type('candle'); await press('Enter', 'Control+a');
await want('everything the filter shows, far more than fits the screen', async () => (await chip()) === '70 selected'); await shot('5-seventy');
sent.length = 0;
await press('s', '2'); await want('seventy at once', () => every(crowd, (i) => i.status === 'todo'), 100); // All of them, before undo: else it asks for more.
await want('in two requests', async () => (sent.length === 2 && sent.every((x) => x.endsWith('/batch'))) || sent);
sent.length = asked.length = 0;
await press('Control+z'); await want('and back with one key', () => every(crowd, (i) => i.status === 'backlog'), 100);
await want('in as few', async () => (sent.length <= 2 && asked.filter((x) => !x.includes('activities')).length <= 2) || [sent, asked]);
// The line goes, and the server does it all the same.
let gone = 1; await p.route('**/issues/batch', async (r) => { if (gone-- > 0) { void fetch(r.request().url(), { method: 'POST', headers: r.request().headers(), body: r.request().postData() }); await p.waitForTimeout(20); await r.abort(); } else await r.continue(); });
await press('p', '2'); await press('Control+z'); await p.waitForTimeout(6000); await want('undone at once, with the answer lost: undone it stays', () => every(crowd, (i) => i.priority === 'low'));
await want('and it’s what the page shows', () => p.evaluate((x) => x.every((i) => window.chaotic.data.issues.get(i).priority === 'low'), crowd.map((i) => i.id)));
gone = 1; const began = Date.now(); await press('p', '3'); await want('a lost answer is made good in seconds', () => every(crowd, (i) => i.priority === 'medium')); await want('once', async () => (await p.evaluate(() => window.chaotic.changes?.status().waiting ?? 0)) === 0 && Date.now() - began < 15000);
await press('Control+z'); await want('and back', () => every(crowd, (i) => i.priority === 'low')); await p.unroute('**/issues/batch');

// ---- when some are refused
let say = null;
await p.route('**/issues/batch', async (r) => {
    const { changes } = r.request().postDataJSON(), no = new Set(say(changes));
    const fine = changes.filter((c) => !no.has(c)), res = fine.length ? await (await fetch(r.request().url(), { method: 'POST', headers: r.request().headers(), body: JSON.stringify({ changes: fine }) })).json() : { results: [] };
    await r.fulfill({ json: { results: changes.map((c) => (no.has(c) ? { issue_id: c.issue_id, saved: false, replayed: false, issue: null, status: 409, detail: { message: 'The sprint is over its budget. Close it first.', error_code: 'sprint_in_arrears' } } : res.results.shift())) } });
});
await press('Escape', 'Shift+F', 'f'); await type('lantern'); await press('Enter', 'Control+a');
say = (all) => all.slice(-2);
await press('p', '1'); await want('two refused: it says which, and why', async () => { const t = await toast(); return (/6 issues set to Urgent, but 2 of them were not/.test(t) && new RegExp(`${seed.key ?? '[A-Z]+'}-\\d+, [A-Z]+-\\d+: The sprint is over`).test(t)) || t; }); await shot('6-refused');
await want('they look as they were', async () => { const s = (await now(made)).filter((i) => i.priority !== 'urgent'); return (s.length === 2 && s.every((i) => i.priority === 'high')) || s.length; });
await p.getByRole('button', { name: 'Select them' }).click(); await want('and a button selects just those', async () => (await chip()) === '2 selected' || chip());
say = () => []; await press('p', '1'); await want('to try again', () => every(made, (i) => i.priority === 'urgent'));
await press('Control+a'); say = (all) => all; await press('p', '4'); await want('all refused: said once', async () => { const t = await toast(); return (/Not saved: 6 issues set to Low\s+The sprint is over/.test(t)) || t; });
say = () => []; await press('Control+z'); await want('undo passes over it, to the change before', async () => { const s = (await now(made)).map((i) => i.priority).sort().join(); return s === 'high,high,urgent,urgent,urgent,urgent' || s; });
await p.unroute('**/issues/batch');

// ---- one of many has a question to answer first
await call('POST', `/projects/${seed.project}/rituals`, { name: 'spill-check', prompt: 'Did any oil spill?', trigger: 'ticket_close', approval_mode: 'auto', conditions: { estimate__gte: 2 } });
const oil = []; for (const n of [1, 1, 2]) oil.push(await call('POST', `/projects/${seed.project}/issues`, { title: `Oil can ${oil.length}`, estimate: n, status: 'todo', priority: 'low' }));
await p.waitForTimeout(800); await press('Escape', 'Shift+F', 'f'); await type('oil can'); await press('Enter', 'Control+a', 's'); await type('canceled'); await press('Enter');
await want('three canceled', () => every(oil, (i) => i.status === 'canceled')); await press('Control+z'); await want('and not', () => every(oil, (i) => i.status === 'todo'));
await press('s'); await type('done'); await press('Enter'); await want('two are done, and it asks about the third', async () => (/spill-check/.test(await p.locator('.draft.ask').innerText({ timeout: 300 }).catch(() => '')) && (await now(oil)).filter((i) => i.status === 'done').length === 2) || [await toast(), (await now(oil)).map((i) => i.status)]);
await type('None did.'); await press('Control+Enter'); await want('then the third', () => every(oil, (i) => i.status === 'done')); await shot('7-answered');
await want('and says it of that one', async () => { const t = await p.locator('.toast').allInnerTexts(); return (t.some((x) => x.includes(`${oil[2].identifier} moved to Done`)) && !t.some((x) => /[13] issues/.test(x))) || t; });
await press('Control+z', 'Control+z'); await want('undo counts those it was about', async () => { const t = (await p.locator('.toast').allInnerTexts()).join(' | '); return /Undone\s+2 issues moved to Done/.test(t) || t; });

await press('Escape'); const spill = await call('POST', `/projects/${seed.project}/issues`, { title: 'Oil can 3', estimate: 2, status: 'todo' }), clean = await call('POST', `/projects/${seed.project}/issues`, { title: 'Oil can 4', estimate: 1, status: 'todo' });
await p.waitForTimeout(800); await press('Control+a', 's'); await type('done'); await p.keyboard.press('Enter'); await p.keyboard.press('Control+z'); await p.waitForTimeout(2500);
await want('taken back at once, it asks nothing', async () => (await p.locator('.draft.ask').count()) === 0 && (await now([spill, clean])).every((i) => i.status === 'todo')); await press('Escape');

// ---- triage
await press('Escape', 'g', 't'); await p.waitForTimeout(300); const news = await rows(); await press('Control+a', 'j');
await want('triage shows what is selected', async () => (await p.locator('.row[data-picked]').count()) === news && (await p.locator('.issue .decide kbd').count()) === 0 && /Accept\s*1/.test(await p.locator('.picked').innerText()));
await press('1'); await want('and accepts it all', async () => (await rows()) === 0 && (await chip()) === 'none'); await press('Control+z'); await want('or not', async () => (await rows()) === news);
const placed = await p.locator('.row').nth(1).getAttribute('data-id'), given = await p.locator('.row').nth(2).getAttribute('data-id'), here = await p.locator('.row').evaluateAll((all) => all.map((x) => ({ id: x.dataset.id })));
await want('also on the server', async () => (await now(here)).every((i) => i.status === 'backlog'));
await press('Control+a', 'p', '4'); await want('those you have set a priority on yourself still fit', async () => (await now(here)).every((i) => i.priority === 'low') && !/no longer/.test(await p.locator('.picked').innerText()));
await press('p', '3', 'Control+z'); await want('and so do they after an undo', async () => (await now(here)).every((i) => i.priority === 'low') && !/no longer/.test(await p.locator('.picked').innerText()));
await call('PATCH', `/issues/${placed}`, { status: 'canceled' }); await call('PATCH', `/issues/${given}`, { priority: 'high' }); await p.waitForTimeout(1500);
await press('1'); await want('one that somebody has placed doesn’t hold up the rest', async () => { const t = (await p.locator('.toast').allInnerTexts()).join(); return ((await rows()) === 1 && /had been placed already/.test(t) && (await get(`/issues/${placed}`)).status === 'canceled' && (await get(`/issues/${given}`)).status === 'backlog') || [await rows(), t, await get(`/issues/${placed}`).then((i) => i.status)]; });
await press('Control+z');

// ---- the page closes at once
await press('g', 'e', 'Shift+F', 'f'); await type('candle'); await press('Enter', 'Control+a');
await p.keyboard.press('p'); await p.keyboard.press('1'); await p.close({ runBeforeUnload: false });
p = await ctx.newPage(); await p.goto(`${base}/next`); await p.waitForSelector('.letter');
// They go out when the next page finds them, which a busy machine takes its time over.
const shut = Date.now(); while ((await every(crowd, (i) => i.priority === 'urgent')) !== true && Date.now() - shut < 60_000) await p.waitForTimeout(500);
await want('closing the page on seventy loses none', () => every(crowd, (i) => i.priority === 'urgent')); if (Date.now() - shut > 10_000) console.log('     after', Date.now() - shut, 'ms');
await browser.close();
process.exit(bad ? 1 : 0);
