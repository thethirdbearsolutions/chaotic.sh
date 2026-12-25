/** Pictures and files on a ticket, checked against a freshly seeded server: node next/dev/pictures.mjs seed.json [shots-dir] */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const seed = JSON.parse(readFileSync(process.argv[2], 'utf8')), base = process.env.BASE ?? 'http://127.0.0.1:24399', shots = process.argv[3];
const auth = { Authorization: `Bearer ${seed.tok.ada}` };
const call = async (method, path, body) => (await fetch(`${base}/api${path}`, { method, headers: { ...auth, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) })).json();
const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: shots ? 2 : 1, acceptDownloads: true });
await ctx.addInitScript((t) => localStorage.setItem('chaotic_token', t), seed.tok.ada);
const p = await ctx.newPage(); let bad = 0; const bare = [], fetched = [];
p.on('pageerror', (e) => { bad++; console.log('page error', e.message); });
p.on('request', (r) => { if (r.url().includes('/api/attachments/')) (r.headers().authorization ? fetched : bare).push(new URL(r.url()).pathname); });
const want = async (what, f) => { let got; for (let n = 0; n < 20; n++) { got = await f(); if (got === true) break; await p.waitForTimeout(200); } if (got !== true) bad++; console.log(got === true ? 'ok  ' : 'BAD ', what, got === true ? '' : JSON.stringify(got)); };
const is = (got, wanted) => JSON.stringify(got) === JSON.stringify(wanted) || { got, wanted };
const press = async (...ks) => { for (const k of ks) { await p.keyboard.press(k); await p.waitForTimeout(80); } };
/** A made-up screenshot. */
const draw = async (words, colour) => { const q = await browser.newPage({ viewport: { width: 900, height: 420 } }); await q.setContent(`<body style="margin:0;background:${colour};font:28px sans-serif;color:#234"><div style="margin:60px;padding:40px;background:#fff;border-radius:12px"><b>${words}</b><p>Pay now</p></div>`); const b = await q.screenshot(); await q.close(); return b; };
const put = async (issue, name, body) => { const r = await fetch(`${base}/api/issues/${issue.id}/attachments?filename=${encodeURIComponent(name)}`, { method: 'POST', headers: auth, body }); if (!r.ok) throw new Error(`${name}: ${r.status} ${await r.text()}`); return r.json(); };

const t = await call('POST', `/projects/${seed.project}/issues`, { title: 'The total is cut off on small screens', status: 'todo' });
const shot = await put(t, 'checkout.png', await draw('Total: 12…', '#cfe3ff')), log = await put(t, 'console.txt', 'TypeError: total is undefined\n'), loose = await put(t, 'other phone.png', await draw('Total: 1…', '#ffe0cf'));
await call('PATCH', `/issues/${t.id}`, { description: `It looks like this:\n\n![checkout.png](${shot.url})\n\nThe log is in [console.txt](${log.url}).` });
await call('POST', `/issues/${t.id}/comments`, { content: `Same here, and with a link round it: [![again](${shot.url})](${shot.url})\n\nThis one is gone: ![old.png](/api/attachments/00000000-0000-0000-0000-000000000000/content)` });
const loaded = (sel) => p.evaluate((s) => [...document.querySelectorAll(s)].map((i) => i.naturalWidth), sel);

await p.goto(`${base}/next/issue/${t.identifier}`); await p.waitForSelector('.issue');
await want('the picture in the description shows', async () => is(await loaded('.description img'), [900]));
await want('and in a comment', async () => is(await loaded('.comment img'), [900]));
await want('one that’s gone says so', async () => /old\.png: it isn’t there/.test(await p.locator('.comment', { hasText: 'Same here' }).innerText()));
await want('a file nothing mentions has a place of its own, and only that one', async () => is([await loaded('.files img'), await p.locator('.files img').getAttribute('alt')], [[900], 'other phone.png']));
if (shots) for (const scheme of ['light', 'dark']) { await p.evaluate((s) => { document.documentElement.dataset.theme = s; }, scheme); await p.waitForTimeout(300); await p.screenshot({ path: `${shots}/pictures-ticket-${scheme}.png` }); }
await p.locator('.description img').click();
await want('a click opens it large', async () => is(await loaded('dialog img'), [900]));
await want('and doesn’t start editing', async () => is(await p.locator('textarea.plain').count(), 0));
if (shots) for (const scheme of ['light', 'dark']) { await p.evaluate((s) => { document.documentElement.dataset.theme = s; }, scheme); await p.waitForTimeout(300); await p.screenshot({ path: `${shots}/pictures-large-${scheme}.png` }); }
await press('j', 'Escape');
await want('Escape closes that and not the ticket', async () => is([await p.locator('dialog').count(), await p.locator('.issue').count()], [0, 1]));
await p.locator('.description img').focus(); await press('Tab', 'Shift+Tab', 'Enter');
await want('so does the keyboard, and it comes back to the picture', async () => is(await p.locator('dialog').count(), 1));
await press('Escape'); await want('where it was', async () => p.evaluate(() => document.activeElement?.matches('.description img') || document.activeElement?.outerHTML.slice(0, 100)));
await p.locator('.comment a[data-file]').click(); await want('a picture in a link to itself opens too', async () => is(await p.locator('dialog').count(), 1)); await press('Escape');
const saved = p.waitForEvent('download', { timeout: 5000 }); await p.locator('.description a[data-file]').click();
await want('a file that’s no picture is saved, under its name', async () => is((await saved).suggestedFilename(), 'console.txt'));
await want('no new tab, and the ticket is still here', async () => is([ctx.pages().length, await p.locator('.issue').count()], [1, 1]));

// A description the rich editor can hold: there the link is the editor's own.
const u = await call('POST', `/projects/${seed.project}/issues`, { title: 'Only a link', status: 'todo' }), more = await put(u, 'notes.txt', 'words\n');
await call('PATCH', `/issues/${u.id}`, { description: `See [notes.txt](${more.url}).` });
await p.goto(`${base}/next/issue/${u.identifier}`); await p.waitForSelector('.description a');
const second = p.waitForEvent('download', { timeout: 5000 }).catch(() => null); await p.locator('.description a').click();
await want('a link in the rich editor is saved as well', async () => is([(await second)?.suggestedFilename(), ctx.pages().length], ['notes.txt', 1]));

await want('nothing was asked for without the token', async () => is(bare, []));
await want('and each file only once a page', async () => is(fetched.filter((x) => x.includes(shot.id)).length, 1));
await browser.close(); process.exit(bad ? 1 : 0);
