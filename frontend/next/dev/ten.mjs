/**
 * The ten things, by keyboard, against a freshly seeded server: does each,
 * checks it against the server, and counts the keys. Text typed is counted
 * apart, since the words are the same in any tool.
 *
 *   node next/dev/ten.mjs seed.json [film-dir]
 */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const seed = JSON.parse(readFileSync(process.argv[2], 'utf8')), film = process.argv[3];
const base = process.env.BASE ?? 'http://127.0.0.1:24399', slow = film ? 1 : 0;
const get = async (path) => (await fetch(`${base}/api${path}`, { headers: { Authorization: `Bearer ${seed.tok.ada}` } })).json();
const issue = (key) => get(`/issues/identifier/${key}`);
/** The first load of a page can be slow on a busy machine. What the app does itself has the short limit. */
const OPENING = { timeout: 30_000 };
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, ...(film ? { recordVideo: { dir: film, size: { width: 1440, height: 900 } } } : {}) });
await ctx.addInitScript((t) => { localStorage.setItem('chaotic_token', t); localStorage.setItem('chaotic_next_theme', 'dark'); }, seed.tok.ada);
if (film) await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => {
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:999;font:600 14px Inter Variable,sans-serif;color:#fff;background:#2a5fd0;padding:7px 14px;border-radius:8px;opacity:.96;pointer-events:none';
    document.body.append(el);
    window.caption = (t) => { el.textContent = t; };
}));
const p = await ctx.newPage();
p.setDefaultTimeout(3000); p.setDefaultNavigationTimeout(OPENING.timeout);
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
let keys = 0, chars = 0, name = '', n = 0, t0 = 0;
const wait = (ms) => p.waitForTimeout(ms);
const cap = (t) => slow && p.evaluate((x) => window.caption?.(x), t);
const say = (k) => k.replace('Control', 'Ctrl');
const press = async (...ks) => { for (const k of ks) { keys++; await cap(`${n}. ${name}    ${say(k)}`); await p.keyboard.press(k); await wait(slow ? 420 : 40); } };
const type = async (t) => { chars += t.length; await cap(`${n}. ${name}    typing`); await p.keyboard.type(t, { delay: slow ? 28 : 0 }); await wait(slow ? 350 : 40); };
const rows = [];
async function thing(title, run, check) {
    n++; name = title; keys = 0; chars = 0; t0 = Date.now();
    await cap(`${n}. ${title}`); await wait(slow ? 1300 : 0);
    let ok; try { await run(); await wait(slow ? 1100 : 250); ok = await check(); } catch (e) { ok = e.message.slice(0, 200); if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/fail${n}.png` }); }
    rows.push({ thing: title, keys, typed: chars, ok: ok === true ? 'yes' : `NO ${JSON.stringify(ok)}` });
}
const until = async (f, ms = 13000) => { const end = Date.now() + ms; for (;;) { const v = await f(); if (v === true || Date.now() > end) return v; await wait(300); } };
const text = (sel) => p.locator(sel).first().innerText();
const toFocus = async (title) => { for (let k = 0; k < 12; k++) { if ((await text('.issue .name').catch(() => '') || await p.locator('.issue textarea.name').inputValue()) === title) return; await press('j'); } };

await p.goto(`${base}/next`); await p.waitForSelector('.letter', OPENING); await wait(1200);
await thing('See what needs you, and why', async () => { await wait(slow ? 1500 : 0); }, async () => (await text('.letters .group')).includes('Needs you'));
await thing('Approve one, turn another down', async () => {
    await toFocus('Stream large CSV exports instead of building them in memory');
    await press('2'); await type('Please test an interrupted download, then ask again.'); await press('Control+Enter');
    await toFocus('Rotate signing keys without signing everyone out');
    await press('1');
}, async () => until(async () => { const a = await get(`/rituals/pending-approvals?project_id=${seed.project}`); return !a.some((x) => [seed.rotate, seed.csv].includes(x.identifier) && !x.pending_approvals[0].rejected_at) || a.map((x) => x.identifier); }));
await thing('Answer a question and hand it back', async () => {
    await press('k', 'k'); await toFocus('Keep failed webhook deliveries somewhere people can replay them');
    await press('r'); await type('7 days is right. Go ahead.'); await press('Control+Shift+Enter');
}, async () => until(async () => (await issue(seed.dead)).assignee?.name === 'Juniper' || 'not Juniper'));
await thing('Find a ticket you half remember', async () => { await press('/'); await type('signing out'); await press('Enter'); }, async () => (await p.locator('.issue textarea.name').inputValue()).startsWith('Rotate signing keys') || p.locator('.issue textarea.name').inputValue());
await thing('File one with type, priority, owner and epic', async () => {
    await press('c'); await type('Exports lose their header row'); await press('Tab', 'Tab');
    await press('p', '2', 'a'); await type('jun'); await press('Enter', 'Shift+T', '2', 'Control+Shift+P'); await type('aud'); await press('Enter', 'Control+Enter');
}, async () => until(async () => { const [i] = await get(`/issues?project_id=${seed.project}&search=header%20row&limit=1`); const e = i && (i.issue_type === 'bug' && i.priority === 'high' && i.assignee?.name === 'Juniper' && !!i.parent_id); return e || i || 'not filed'; }));
let ten;
await thing('Go through ten new tickets', async () => {
    await press('g', 't'); ten = await p.evaluate(() => [...document.querySelectorAll('.row')].slice(0, 10).map((r) => window.chaotic.data.issues.get(r.dataset.id).identifier));
    await press('p', '2', '1'); await press('p', '1', '1'); await press('p', '3', '1');   // choose three
    await press('a'); await type('bob'); await press('Enter', 'j', 'a'); await type('wre'); await press('Enter', 'j'); // hand two over
    await press('2', 'j', 'j', 'j', 'j');                                                    // cancel one, leave the rest
}, async () => until(async () => { const s = await Promise.all(ten.map(issue)); const say = s.map((i) => `${i.status}/${i.priority}/${i.assignee?.name ?? ''}`); return (s.filter((i) => i.status === 'todo').length === 3 && s.filter((i) => i.assignee).length === 2 && s.filter((i) => i.status === 'canceled').length === 1) || say; }));
let four;
await thing('Change several at once', async () => {
    await press('g', 'b', 'j', 'x', 'Shift+J', 'Shift+J', 'Shift+J'); four = await p.evaluate(() => [...document.querySelectorAll('[data-picked]')].map((r) => window.chaotic.data.issues.get(r.dataset.id).identifier));
    await press('s', '2');
}, async () => until(async () => (four.length === 4 && (await Promise.all(four.map(issue))).every((i) => i.status === 'todo')) || four));
await thing('Undo the last thing you did', async () => { await press('Control+z'); }, async () => until(async () => (await Promise.all(four.map(issue))).every((i) => i.status === 'backlog') || 'still todo'));
let was;
await thing('Read one, go on to the next, come back', async () => {
    await press('g', 'a', 'j', 'j', 'j'); was = await p.evaluate(() => document.querySelector('[data-focus]').dataset.id);
    await press('Enter'); await wait(slow ? 900 : 100); await press('j'); await wait(slow ? 900 : 100); await press('k', 'Escape');
}, async () => (await p.evaluate(() => document.querySelector('[data-focus]').dataset.id)) === was);
await thing('Is the sprint going well, and what is in the way', async () => { await press('g', 'v'); await wait(slow ? 1500 : 0); }, async () => /fits|course|spent/i.test(await text('.sprint h2')));
for (const r of rows) console.log(`${String(r.keys).padStart(3)} keys ${String(r.typed).padStart(3)} typed  ${r.thing}  ${r.ok.slice(0, 260)}`);
if (errors.length) console.log('page errors:', errors);
await ctx.close(); await browser.close();
process.exit(rows.some((r) => r.ok !== 'yes') || errors.length ? 1 : 0);
