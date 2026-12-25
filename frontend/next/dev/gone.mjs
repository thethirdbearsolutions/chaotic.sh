/** An agent who has been deactivated keeps their name and shape, and is offered nowhere: node next/dev/gone.mjs seed.json */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const seed = JSON.parse(readFileSync(process.argv[2], 'utf8')), base = process.env.BASE ?? 'http://127.0.0.1:24399';
const get = async (path) => (await fetch(`${base}/api${path}`, { headers: { Authorization: `Bearer ${seed.tok.ada}` } })).json();
/** The first load of a page can be slow on a busy machine. What the app does itself has the short limit. */
const OPENING = { timeout: 30_000 };
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript((t) => localStorage.setItem('chaotic_token', t), seed.tok.ada);
const p = await ctx.newPage();
p.setDefaultTimeout(3000); p.setDefaultNavigationTimeout(OPENING.timeout);
let bad = 0;
p.on('pageerror', (e) => { bad++; console.log('page error', e.message); });
const press = async (...ks) => { for (const k of ks) { await p.keyboard.press(k); await p.waitForTimeout(60); } };
const want = async (what, f) => { let got; for (let n = 0; n < 12; n++) { got = await f(); if (got === true) break; await p.waitForTimeout(200); } if (got !== true) bad++; console.log(got === true ? 'ok  ' : 'BAD ', what, got === true ? '' : JSON.stringify(got)); };
const headers = { Authorization: `Bearer ${seed.tok.ada}`, 'Content-Type': 'application/json' };
const who = (await get(`/teams/${seed.team}/agents`)).find((a) => a.name === 'Juniper');
const dead = await get(`/issues/identifier/${seed.dead}`);
const theirs = (await get(`/issues?team_id=${seed.team}&assignee_id=${who.id}&limit=50`)).find((i) => !['done', 'canceled'].includes(i.status));
const off = await fetch(`${base}/api/agents/${who.id}/deactivate`, { method: 'POST', headers });
if (!off.ok) throw new Error(`deactivating: ${off.status} ${await off.text()}`);
const faces = (inside) => p.$$eval(`${inside} .face`, (all) => all.map((f) => [f.textContent, f.dataset.agent ?? 'person', f.title].join('|')));
const J = 'J|true|Juniper (agent of ';

await p.goto(`${base}/next/issue/${theirs.identifier}`); await p.waitForSelector('.issue', OPENING); await p.waitForTimeout(1500);
await want('the ticket still says whose it is', async () => { const f = await faces('.issue'); return (f.some((x) => x.startsWith(J)) && !f.some((x) => x.startsWith('?'))) || f; });
await want('and by name', async () => { const t = await p.locator('.issue').innerText(); return (t.includes('Juniper') && !t.includes('Someone')) || t; });
await press('a'); await p.waitForTimeout(300);
await want('they aren’t offered as an assignee', async () => { const t = await p.locator('.menu').innerText(); return (t.includes('No assignee') && !t.includes('Juniper')) || t; });
await press('Escape');
await p.goto(`${base}/next/${theirs.identifier.split('-')[0]}/active`); await p.waitForTimeout(1500);
await want('no list shows a stranger', async () => { const f = await faces('body'); return (f.length > 0 && !f.some((x) => x.startsWith('?'))) || f; });
await p.goto(`${base}/next/issue/${dead.identifier}`); await p.waitForSelector('.issue', OPENING); await p.waitForTimeout(1500); await press('r'); await p.keyboard.type('Seven.');
await want('and nothing can be handed back to them', async () => { const t = await p.locator('.issue').innerText(); return (t.includes('Juniper') && !t.includes('hand back')) || t; });
await browser.close();
process.exit(bad ? 1 : 0);
