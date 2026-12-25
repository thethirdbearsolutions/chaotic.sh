/** Finding a ticket you half remember, checked against a freshly seeded server: node next/dev/recall.mjs seed.json [shots-dir] */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const seed = JSON.parse(readFileSync(process.argv[2], 'utf8')), base = process.env.BASE ?? 'http://127.0.0.1:24399', shots = process.argv[3];
const call = async (method, path, body) => {
    const r = await fetch(`${base}/api${path}`, { method, headers: { Authorization: `Bearer ${seed.tok.ada}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
    if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${await r.text()}`);
    return r.json();
};
const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: shots ? 2 : 1 });
await ctx.addInitScript((t) => localStorage.setItem('chaotic_token', t), seed.tok.ada);
const p = await ctx.newPage(); p.setDefaultTimeout(4000); let bad = 0;
p.on('pageerror', (e) => { bad++; console.log('BAD  page error', e.message); });
const press = async (...ks) => { for (const k of ks) { await p.keyboard.press(k); await p.waitForTimeout(60); } };
const want = async (what, f) => { let got; for (let n = 0; n < 20; n++) { got = await f(); if (got === true) break; await p.waitForTimeout(200); } if (got !== true) bad++; console.log(got === true ? 'ok  ' : 'BAD ', what, got === true ? '' : JSON.stringify(got)); };
const is = (a, b) => JSON.stringify(a) === JSON.stringify(b) || { got: a, not: b };
const shot = (name) => shots && p.screenshot({ path: `${shots}/${name}.png` });
const items = () => p.locator('.menu .item').evaluateAll((all) => all.map((x) => x.querySelector('.label').firstChild.textContent)), heads = () => p.locator('.menu .head').allInnerTexts();
const box = p.locator('.menu input'), rows = () => p.locator('.row .title').allInnerTexts();
const LOOSE = 'Shares some of the words';

try {
    const file = (title, description) => call('POST', `/projects/${seed.project}/issues`, { title, description, status: 'todo', priority: 'low' });
    const basket = await file('Till session ends while the card is being confirmed', 'Some banks are slow.\n\nAfter two minutes we log the customer out and they lose the basket.');
    await file('Zeppelin mooring rope', 'Frayed.'); await file('Moor the zeppelins at night'); await file('Rope for the big zeppelin', 'It needs mooring twice.');
    await p.goto(`${base}/next`); await p.waitForSelector('.letter'); await p.waitForTimeout(1200);

    await press('/'); await box.fill('customers signed out');
    await want('a half-remembered ticket is found', async () => is((await items())[0], basket.title));
    await want('and says why', async () => is(await heads(), [LOOSE]) === true && /log the customer out/.test(await p.locator('.menu .item small').first().innerText()) || heads()); if (shots) { for (const t of ['dark', 'light']) { await p.evaluate((x) => { document.documentElement.dataset.theme = x; }, t); await shot(`1-${t}`); } }
    await press('Enter'); await want('Enter opens it', async () => p.url().endsWith(basket.identifier) || p.url());

    await press('Escape', '/'); await box.fill('zeppelin mooring'); await p.keyboard.press('ArrowDown');
    await want('what has the words comes first, the rest under it', async () => { const l = await items(); return (l.length === 3 && l.at(-1) === 'Moor the zeppelins at night' && (await heads()).at(-1) === LOOSE) || l; });
    await want('nothing moved from under you', async () => (await p.locator('.menu .item[data-on]').getAttribute('id')) === 'item-1'); await shot('2-both');
    await want('it counts them all', async () => /Open all 3/.test(await p.locator('.found').innerText()) || p.locator('.found').innerText());
    await press('Shift+Enter'); await want('and lists them all', async () => is((await rows()).length, 3));
    await p.reload(); await p.waitForSelector('.row'); await want('after a reload too', async () => is((await rows()).length, 3));

    // The page's own come at once, however slow the server is, and it's asked once.
    let asked = []; await p.route('**/issues/search*', async (r) => { asked.push(new URL(r.request().url()).searchParams.get('q')); await new Promise((d) => setTimeout(d, 1500)); await r.continue(); });
    await press('/'); await p.keyboard.type('zeppelin mooring', { delay: 20 }); await p.waitForTimeout(60);
    await want('a slow server holds nothing up', async () => (await items()).length === 2 || items());
    await want('and adds its own when it answers', async () => (await items()).length === 3 || items()); await want('asked once for all that typing', async () => is(asked, ['zeppelin mooring']));
    await box.fill('customers signed out'); await want('it says it is still looking', async () => /Looking further/.test(await p.locator('.menu .none').innerText({ timeout: 300 }).catch(() => '')));
    await press('Escape', '/'); await box.fill('zeppelin mooring'); await p.waitForTimeout(400); await press('Shift+Enter');
    await p.waitForTimeout(2000); await want('a list opened before the answer keeps to what you opened', async () => (await rows()).length === 2 || rows());
    await p.unroute('**/issues/search*');

    await p.route('**/issues/search*', (r) => r.abort()); await press('/'); await box.fill('zeppelin parrot'); await want('without the server it guesses', async () => is([(await items()).length, await heads()], [3, [LOOSE]]));
    await box.fill('customers nowhere zebra');
    await want('and with nothing to show it says so', async () => /can’t be asked/.test(await p.locator('.menu .none').innerText({ timeout: 300 }).catch(() => ''))); await press('Escape'); await p.unroute('**/issues/search*');

    // Among the commands: only where the page finds none itself.
    asked = []; p.on('request', (r) => { if (r.url().includes('/issues/search')) asked.push(new URL(r.url()).searchParams.get('q')); });
    await press('Control+k'); await box.fill('customers signed out'); await want('the command box finds it too', async () => (await items()).includes(basket.title) || items()); await shot('3-commands');
    asked = []; await box.fill('zeppelin mooring'); await p.waitForTimeout(600); await want('and asks nobody when the page has some', async () => is(asked, [])); await press('Escape');
} catch (e) { bad++; console.log('BAD ', e.message.split('\n')[0], e.stack.split('\n').find((l) => l.includes('recall.mjs'))); }
await browser.close();
process.exit(bad ? 1 : 0);
