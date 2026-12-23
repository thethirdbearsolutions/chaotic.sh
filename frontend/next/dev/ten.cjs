// The ten things, by keyboard, on made-up data: counts keys, checks the server
// agrees, and films it.  node dev/ten.cjs seed.json out/ [film]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [seedFile, out, film] = process.argv.slice(2), seed = JSON.parse(fs.readFileSync(seedFile)), base = process.env.CHAOTIC_URL || 'http://127.0.0.1:24310';
const api = async (p) => (await fetch(`${base}/api${p}`, { headers: { Authorization: `Bearer ${seed.token}` } })).json();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 1440, height: 900 }, ...(film && { recordVideo: { dir: out, size: { width: 1440, height: 900 } } }) }), p = await c.newPage();
  p.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  await c.addInitScript((t) => { localStorage.setItem('chaotic_token', t); localStorage.setItem('chaotic_next_theme', 'dark'); }, seed.token);
  const caption = (t) => film && p.evaluate((t) => { let e = document.getElementById('cap'); if (!e) { e = document.createElement('div'); e.id = 'cap'; e.style.cssText = 'position:fixed;z-index:99;left:50%;top:14px;transform:translateX(-50%);font:600 15px Inter Variable;background:#eceef1;color:#121316;padding:7px 14px;border-radius:8px;box-shadow:0 8px 30px #0008'; document.body.append(e); } e.textContent = t; }, t);
  const slow = film ? 1 : 0; let keys = 0, typed = 0, name = '', t0 = 0; const rows = [];
  const press = async (...ks) => { for (const k of ks) { if (k[0] === '"') { typed += k.length - 1; await p.keyboard.type(k.slice(1), { delay: slow ? 28 : 5 }); } else { keys++; await caption(`${name}   ${k.replace('Control+', '⌘')}`); await p.keyboard.press(k); } await wait(slow ? 420 : 70); } };
  const start = async (n) => { name = n; keys = typed = 0; await caption(n); await wait(slow * 1300); t0 = Date.now(); };
  const end = async (ok) => { rows.push({ thing: name, keys, typed, ok: !!ok }); await wait(slow * 1300); };
  const text = (s) => p.locator(s).first().innerText(), on = () => text('.side-list .row.on .title'), find = async (id) => api(`/issues/identifier/${id}`);
  await p.goto(`${base}/next`); await p.waitForSelector('.desk .row.on'); await wait(700);

  await start('1. See what needs you, and why'); await end((await text('.side-list .group')).includes('Needs you'));
  await start('2. Turn one down with a reason, approve another');
  const no = await text('.crumbs span'); await press('n', '"The ticket says you stay signed in here. Please keep this session.', 'Control+Enter'); await wait(slow * 700);
  const yes = await text('.crumbs span'); await press('y'); await end(no !== yes);
  await start('3. Answer a question, and hand it back');
  while (!(await text('.pane .answer')).includes('You decide')) await press('j');
  const q = await text('.crumbs span'); await wait(slow * 900); await press('y'); await end((await text('.toast')).includes('back to'));
  await start('4. Find a ticket you half remember'); await press('Control+k', '"cent off'); await p.waitForSelector('.item .hint'); await wait(slow * 700); await press('Enter'); await end((await text('.issue h1')).includes('refunds'));
  await start('5. File one: type, priority, owner, epic'); await press('c', '"Exports show the wrong month in January #bug', 'Enter', '"!high', 'Enter', '"@kes', 'Enter', '"^exports', 'Enter'); await wait(slow * 600); await press('Control+Enter'); await wait(600);
  const filed = /Filed (\S+)/.exec(await text('.toast'))[1], f = await find(filed); await end(f.issue_type === 'bug' && f.priority === 'high' && f.assignee?.name === 'Kestrel' && f.parent_id && f.title.endsWith('January'));
  await start('6. Sort ten new tickets'); await press('g', 'n'); await wait(slow * 500); const ids = await p.locator('.list .row .id').allInnerTexts();
  await press('p', '2', 's', '2', 'j', 'p', '3', 's', '2', 'j', 's', '6', 'j', 'p', '1', 's', '2', 'j', 'a', '"marl', 'Enter', 'j', 'j', 'a', '"pike', 'Enter', 'j', 'j', 'j'); await wait(900);
  const got = await Promise.all(ids.slice(0, 7).map(find)); await end(ids.length === 10 && got[0].status === 'todo' && got[2].status === 'canceled' && got[3].priority === 'urgent' && got[4].assignee?.name === 'Marlow' && got[6].assignee?.name === 'Pike');
  await start('7. Change several at once'); await press('g', 'i', 'j', 'j', 'j', 'j', 'j', 'j', 'j', 'j', 'j', 'J', 'J', 'J', 'p', '1'); await wait(700); const several = await p.locator('.row.picked .id').allInnerTexts(); await end(several.length === 4 && (await Promise.all(several.map(find))).every((i) => i.priority === 'urgent')); await press('Escape');
  await start('8. Read one, go on, come back'); const top = await p.evaluate(() => document.querySelector('.list .scroll').scrollTop); await press('Enter'); await wait(slow * 900); await press('j'); await wait(slow * 900); await press('j'); await wait(slow * 700); const last = await text('.issue .bar b'); await press('Escape'); await wait(200);
  await end((await text('.row.on .id')) === last && top === await p.evaluate(() => document.querySelector('.list .scroll').scrollTop));
  await start('9. Is this sprint going well?'); await press('g', 'h'); await wait(slow * 1500); await press('g', 'p'); await end((await text('.going h2')).includes("wasn't asked for")); await wait(slow * 1500);
  await start('10. Undo'); await press('z'); await wait(700); await end((await Promise.all(several.map(find))).every((i) => i.priority !== 'urgent'));
  await wait(7500);
  const [a, bb, cc] = await Promise.all([no, yes, q].map(find)); console.log('server:', no, a.status, '|', yes, bb.status, '|', q, 'now with', cc.assignee?.name);
  console.table(rows); await c.close(); await b.close();
  const v = fs.readdirSync(out).find((x) => x.endsWith('.webm')); if (v) fs.renameSync(path.join(out, v), path.join(out, 'ten.webm'));
})();
