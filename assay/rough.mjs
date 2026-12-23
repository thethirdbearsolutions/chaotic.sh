// The same rough handling for every app. Each run needs its own server and data.
//   node rough.mjs APP PORT OUT_DIR          prints one line of facts per blow
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [app, port, out] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const root = `http://127.0.0.1:${port}`, T = JSON.parse(readFileSync(`${process.env.W ?? "/workspace/w"}/runs/${process.env.RUN}/truth.json`));
const A = {
  main: { issue: (k) => `/issue/${k}`, list: '/issues', project: null, undo: [] },
  plumb: { issue: (k) => `/next/issue/${k}`, list: '/next/SHOP/all', undo: ['Control+z'] },
  sill: { issue: (k) => `/next/issue/${k}`, list: '/next/shop', undo: ['z'] },
  stride: { issue: (k) => `/next/${k}`, list: '/next/issues', undo: ['z'] },
}[app];
const api = async (m, p, body, who = 'Ada') => { const r = await fetch(`${root}/api${p}`, { method: m, headers: { Authorization: `Bearer ${T.token[who]}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) }); return r.json(); };
const get = (k) => api('GET', `/issues/identifier/${k}`);
const say = (blow, facts) => console.log(`${app.padEnd(7)}${blow.padEnd(10)}${facts}`);
const br = await chromium.launch(), errors = [];
async function open(path) {
  const ctx = await br.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  await ctx.addInitScript((t) => localStorage.setItem('chaotic_token', t), T.token.Ada);
  const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
  await page.goto(root + path); await page.waitForTimeout(2500); return page;
}
const shot = (p, n) => p.screenshot({ path: `${out}/${app}-${n}.png` });
const text = (p) => p.evaluate(() => document.body.innerText + '\n' + [...document.querySelectorAll('input,textarea')].map((e) => e.value).join('\n'));
const priority = async (p, word) => { await p.keyboard.press('p'); await p.waitForTimeout(250);
  // Today's menu has no typing in it: letters are ignored, so click the line.
  if (app === 'main') return p.locator('.dropdown-option:visible', { hasText: new RegExp(word, 'i') }).first().click();
await p.keyboard.type(word, { delay: 20 }); await p.waitForTimeout(150); await p.keyboard.press('Enter'); };
const shows = async (p, re, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (re.test(await text(p))) return Date.now() - t0; await p.waitForTimeout(40); } return -1; };
const K = T.banner;
const only = process.env.ONLY?.split(','); const blow = async (n, f) => { if (only && !only.includes(n)) return; try { await f(); } catch (e) { say(n, `harness error: ${e.message.split('\n')[0]}`); } };

await blow('slow', async () => { // every call takes two seconds more
  const p = await open(A.issue(K));
  await p.route('**/api/**', async (r) => { await new Promise((s) => setTimeout(s, 2000)); await r.continue().catch(() => {}); });
  await priority(p, 'high'); const ms = await shows(p, /\bhigh\b/i, 6000); await shot(p, 'slow');
  await p.waitForTimeout(3000); say('slow', `screen shows High after ${ms} ms; server has ${(await get(K)).priority}`); await p.context().close();
});
await blow('dropped', async () => {
  const p = await open(A.issue(K)); await p.context().setOffline(true);
  await priority(p, 'low'); await p.waitForTimeout(1200); await shot(p, 'dropped');
  const lines = (await text(p)).split('\n').filter((l) => /offline|connect|reach|network|fail|could|couldn|didn|retry|try again/i.test(l));
  await p.context().setOffline(false); await p.waitForTimeout(6000); await shot(p, 'dropped-back');
  say('dropped', `told: ${JSON.stringify(lines.slice(0, 3))}; 6 s after it's back the server has ${(await get(K)).priority}, screen ${/\blow\b/i.test(await text(p)) ? 'shows Low' : 'does not show Low'}`); await p.context().close();
});
await blow('refused', async () => {
  const p = await open(A.issue(K)); const was = (await get(K)).priority;
  await p.route('**/api/**', (r) => (['PATCH', 'PUT', 'POST'].includes(r.request().method()) ? r.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ detail: 'This sprint has spent its budget. Close it first.' }) }) : r.continue()));
  await priority(p, 'urgent'); await p.waitForTimeout(1200); await shot(p, 'refused'); const t = await text(p);
  say('refused', `says why: ${/spent its budget/.test(t)}; server ${was}; screen still claims Urgent in the ticket: see shot`); await p.context().close();
});
await blow('words', async () => { // a reply the server refuses: does what you wrote survive?
  const said = 'The ladder is in the back room behind the boxes', p = await open(A.issue(K));
  await p.route('**/comments**', (r) => (r.request().method() === 'POST' ? r.fulfill({ status: 500, contentType: 'application/json', body: '{"detail":"Something broke"}' }) : r.continue()));
  if (app === 'main') { await p.keyboard.press('Escape').catch(() => {}); if (!/issue/.test(p.url())) await p.goto(root + A.issue(K)); await p.waitForTimeout(1500); await p.locator('textarea:visible, [contenteditable=true]:visible').last().click(); } else await p.keyboard.press('r');
  await p.waitForTimeout(400); await p.keyboard.type(said, { delay: 5 }); await p.keyboard.press('Control+Enter');
  await p.waitForTimeout(12000); await shot(p, 'words'); const now = (await text(p)).includes(said);
  await p.goto(root + A.list); await p.waitForTimeout(1000); await p.goto(root + A.issue(K)); await p.waitForTimeout(2000); if (app !== 'main') { await p.keyboard.press('r'); await p.waitForTimeout(400); }
  say('words', `after the refusal what Ada wrote is ${now ? 'still there' : 'GONE'}; after leaving and coming back it is ${(await text(p)).includes(said) ? 'still there' : 'gone'}`); await p.context().close();
});
await blow('two', async () => {
  const p = await open(A.issue(K)); const i = await get(K);
  await api('PATCH', `/issues/${i.id}`, { title: 'Put up the winter banner' }, 'Bo'); const ms = await shows(p, /winter banner/, 6000);
  await priority(p, 'low'); await p.waitForTimeout(1500);
  await api('PATCH', `/issues/${i.id}`, { priority: 'urgent' }, 'Bo'); await p.waitForTimeout(2500); const live = /\burgent\b/i.test(await text(p));
  if (A.undo.length) { await p.keyboard.press(A.undo[0]); await p.waitForTimeout(2500); } await shot(p, 'two');
  say('two', `Bo's title appears after ${ms} ms; Bo's later priority shows: ${live}; Ada undoes her own older change and the server now has ${(await get(K)).priority} (Bo set urgent)`); await p.context().close();
});
await blow('long', async () => {
  const long = await get(T.gift[0]); await api('PATCH', `/issues/${long.id}`, { title: 'A very long title that somebody pasted in from an email without reading it back first '.repeat(3) + 'Pneumonoultramicroscopicsilicovolcanoconiosis'.repeat(4), status: 'in_progress', priority: 'urgent' });
  for (const [n, path] of [['long', A.issue(T.gift[0])], ['long-list', A.list]]) { const p = await open(path); await shot(p, n); say(n, `sideways overflow ${await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)} px`); await p.context().close(); }
});
await blow('leave', async () => { // approve, then shut the tab a moment later
  const p = await open(app === 'main' ? A.issue(T.yes) : app === 'plumb' ? '/next/inbox' : '/next');
  if (app === 'main') { say('leave', 'by hand'); return; }
  await p.waitForTimeout(500); const i = await get(T.yes);
  for (let n = 0; n < 6 && !new RegExp('212 old receipts').test(await text(p)); n++) { await p.keyboard.press('j'); await p.waitForTimeout(400); }
  await p.keyboard.press(app === 'plumb' ? '1' : 'y'); await p.waitForTimeout(800); await shot(p, 'leave');
  const st = async () => { const r = await api('GET', `/rituals/pending-approvals?project_id=${T.projects.SHOP}`).catch(() => null); return JSON.stringify(r).includes(T.yes); };
  const before = await st(); await p.close({ runBeforeUnload: true }); await new Promise((s) => setTimeout(s, 2500));
  say('leave', `0.8 s after saying yes still waiting on server: ${before}; after shutting the tab: ${await st()}`);
});
await blow('empty', async () => {
  const pr = await api('POST', `/teams/${(await api('GET', `/projects/${T.projects.SHOP}`)).team_id}/projects`, { name: 'Brand new', key: 'NEWP' });
  const p = await open({ main: '/issues', plumb: '/next/NEWP/all', sill: '/next/newp', stride: '/next/issues' }[app]);
  if (app === 'main' || app === 'stride') { await p.evaluate((id) => { for (const k of Object.keys(localStorage)) if (/project/i.test(k)) localStorage.setItem(k, id); }, pr.id); await p.reload(); await p.waitForTimeout(2500); }
  await shot(p, 'empty'); say('empty', JSON.stringify((await text(p)).replace(/\s+/g, ' ').slice(-220)));
});
const claims = async (p) => ['Urgent', 'High', 'Medium', 'Low'].filter((w) => new RegExp(`\\b${w}\\b`).test(shownText)) ; let shownText = '';
await blow('quick', async () => { // two changes in a row, the first one's reply comes back last
  const k = T.urgent, p = await open(A.issue(k)); let n = 0;
  await p.route('**/api/issues/**', async (r) => { if (r.request().method() !== 'PATCH') return r.continue(); const mine = n++; const got = await r.fetch(); if (!mine) await new Promise((s) => setTimeout(s, 2500)); await r.fulfill({ response: got }); });
  await priority(p, 'high'); await p.waitForTimeout(250); await priority(p, 'low'); await p.waitForTimeout(6000); await shot(p, 'quick'); shownText = (await p.evaluate(() => document.body.innerText)); say('quick', `asked for High then Low; server has ${(await get(k)).priority}; words on screen: ${await claims(p)}`); await p.context().close();
});
await blow('quickno', async () => { // two changes in a row, both refused
  const k = T.stuck[0], p = await open(A.issue(k));
  await p.route('**/api/issues/**', async (r) => { if (r.request().method() !== 'PATCH') return r.continue(); await new Promise((s) => setTimeout(s, 700)); await r.fulfill({ status: 409, contentType: 'application/json', body: '{"detail":"No."}' }); });
  await priority(p, 'urgent'); await p.waitForTimeout(250); await priority(p, 'low'); await p.waitForTimeout(5000); await shot(p, 'quickno'); shownText = (await p.evaluate(() => document.body.innerText)); say('quickno', `both refused; server still ${(await get(k)).priority}; words on screen: ${await claims(p)}`); await p.context().close();
});
await blow('dead', async () => { // reply, step on, take the reply back: do the keys still work?
  if (app === 'main') return say('dead', 'has no undo'); const p = await open(A.issue(Object.keys(T.doing)[2]));
  await p.keyboard.press('r'); await p.waitForTimeout(400); await p.keyboard.type('Never mind this'); await p.keyboard.press('Control+Enter'); await p.waitForTimeout(500);
  await p.keyboard.press(app === 'stride' ? 'ArrowRight' : 'j'); await p.waitForTimeout(800); await p.keyboard.press(A.undo[0]); await p.waitForTimeout(800); const before = await text(p);
  await p.keyboard.press('Escape'); await p.waitForTimeout(400); await p.keyboard.press('?'); await p.waitForTimeout(700); await shot(p, 'dead'); say('dead', `the help key ${(await text(p)) === before ? 'does NOTHING' : 'still works'}`); await p.context().close();
});
await blow('late', async () => { // change a priority, then approve; notice the mistake 14 seconds later and undo
  if (app === 'main') return say('late', 'has no undo');
  const p = await open(A.issue(K)); const was = (await get(K)).priority; await priority(p, 'low'); await p.waitForTimeout(1500);
  if (app === 'plumb') { await p.keyboard.press('g'); await p.keyboard.press('i'); } else if (app === 'sill') { await p.keyboard.press('g'); await p.keyboard.press('d'); } else { await p.keyboard.press('Escape'); await p.waitForTimeout(300); await p.keyboard.press('1'); }
  await p.waitForTimeout(1500); await p.keyboard.press('Home'); for (let n = 0; n < 6 && !/212 old receipts/.test(await text(p)); n++) { await p.keyboard.press('j'); await p.waitForTimeout(400); }
  if (!/212 old receipts/.test(await text(p))) { await shot(p, 'late'); throw new Error('never reached the receipts'); }
  await p.keyboard.press(app === 'plumb' ? '1' : 'y'); await p.waitForTimeout(14000);
  const pend = async () => JSON.stringify(await api('GET', `/rituals/pending-approvals?project_id=${T.projects.SHOP}`)).includes(T.yes);
  const sent = !(await pend()); await p.keyboard.press(A.undo[0]); await p.waitForTimeout(1500); await shot(p, 'late');
  const said = (await text(p)).split('\n').filter((l) => /undo|undone|taken back|can.t be|SHOP-1186/i.test(l)).slice(0, 4);
  say('late', `approval had gone out: ${sent}; after undo it is ${(await pend()) ? 'waiting again' : 'still approved'}; the earlier priority change (${was} to low) is now ${(await get(K)).priority}; screen says ${JSON.stringify(said)}`); await p.context().close();
});
if (errors.length) say('errors', JSON.stringify([...new Set(errors)]));
await br.close();
