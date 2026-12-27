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
/** The first load of a page can be slow on a busy machine. What the app does itself has the short limit. */
const OPENING = { timeout: 30_000 };
const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: shots ? 2 : 1 });
await ctx.addInitScript((t) => localStorage.setItem('chaotic_token', t), seed.tok.ada);
const p = await ctx.newPage(); p.setDefaultTimeout(4000); p.setDefaultNavigationTimeout(OPENING.timeout); let bad = 0;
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
    await p.goto(`${base}/next`); await p.waitForSelector('.letter', OPENING); await p.waitForTimeout(1200);

    await press('/'); await box.fill('customers signed out');
    await want('a half-remembered ticket is found', async () => is((await items())[0], basket.title));
    await want('and says why', async () => is(await heads(), [LOOSE]) === true && /log the customer out/.test(await p.locator('.menu .item small').first().innerText()) || heads()); if (shots) { for (const t of ['dark', 'light']) { await p.evaluate((x) => { document.documentElement.dataset.theme = x; }, t); await shot(`1-${t}`); } }
    await press('Enter'); await want('Enter opens it', async () => p.url().endsWith(basket.identifier) || p.url());

    await press('Escape', '/'); await box.fill('zeppelin mooring'); await p.keyboard.press('ArrowDown');
    await want('what has the words comes first, the rest under it', async () => { const l = await items(); return (l.length === 3 && l.at(-1) === 'Moor the zeppelins at night' && (await heads()).at(-1) === LOOSE) || l; });
    await want('nothing moved from under you', async () => (await p.locator('.menu .item[data-on]').getAttribute('id')) === 'item-1'); await shot('2-both');
    await want('it counts them all', async () => /Open all 3/.test(await p.locator('.found').innerText()) || p.locator('.found').innerText());
    await press('Shift+Enter'); await want('and lists them all', async () => is((await rows()).length, 3));
    await p.reload(); await p.waitForSelector('.row', OPENING); await want('after a reload too', async () => is((await rows()).length, 3));

    // The page's own come at once, however slow the server is, and it's asked once.
    let asked = []; await p.route('**/issues/search*', async (r) => { asked.push(new URL(r.request().url()).searchParams.get('q')); await new Promise((d) => setTimeout(d, 1500)); await r.continue(); });
    await press('/'); await p.keyboard.type('zeppelin mooring', { delay: 20 }); await p.waitForTimeout(60);
    await want('a slow server holds nothing up', async () => (await items()).length === 2 || items());
    await want('and adds its own when it answers', async () => (await items()).length === 3 || items()); await want('asked once for all that typing', async () => is(asked, ['zeppelin mooring']));
    await box.fill('customers signed out'); await want('it says it is still looking', async () => /Looking further/.test(await p.locator('.menu .none').innerText({ timeout: 300 }).catch(() => '')));
    await press('Escape', '/'); await box.fill('zeppelin rope'); await p.waitForTimeout(400); await press('Shift+Enter'); // not searched for before
    await p.waitForTimeout(2000); await want('a list opened before the answer keeps to what you opened', async () => (await rows()).length === 2 || rows());
    // A page of what was found, opened by its address: it doesn't say "nothing" while it's asking.
    await p.goto(`${base}/next/search/customers%20signed%20out`); await p.waitForSelector('.empty', OPENING); await want('the page of it is still looking, too', async () => /Looking further/.test(await p.locator('.empty').innerText({ timeout: 300 }).catch(() => ''))); await want('and then has it', async () => (await rows()).includes(basket.title) || rows());
    // Scrolled by touch, the lit line is out of sight: what joins doesn't pull you back to it.
    for (let n = 0; n < 18; n++) await file(`Gondola number ${n}`, 'Wicker.'); await file('Gondolas made of straw'); await p.waitForTimeout(800);
    await press('/'); await box.fill('gondola wicker'); await want('a long list', async () => (await items()).length === 18); await p.evaluate(() => { document.querySelector('.items').scrollTop = 150; });
    await want('what joins it', async () => (await items()).length > 18); await want('doesn’t scroll it', async () => is(await p.evaluate(() => document.querySelector('.items').scrollTop), 150)); await press('Escape');
    await press('Control+k'); await box.fill('customers signed out'); await want('the command box is still looking, too', async () => /Looking further/.test(await p.locator('.menu .none').innerText({ timeout: 300 }).catch(() => ''))); await press('Escape');
    await p.unroute('**/issues/search*');
    await press('/'); await box.fill('zeppel parrot'); await want('a part of a word finds as much as without the server', async () => is((await items()).length, 3));
    await box.fill('a'.repeat(199) + '🪁🪁'); await want('half a character isn’t waited for for ever', async () => /Nothing matches/.test(await p.locator('.menu .none').innerText({ timeout: 300 }).catch(() => '')));
    // Somebody files a better match while you look: you stay on your line.
    await box.fill('zeppelin mooring'); await want('three', async () => is((await items()).length, 3)); const mine = (await items())[0]; await file('Zeppelin mooring', 'Zeppelin mooring.'); await want('a new one comes in', async () => (await items()).length === 4 || items());
    await want('and you stay on yours', async () => (await p.locator('.menu .item[data-on]').innerText()).includes(mine) || p.locator('.menu .item[data-on]').innerText()); await press('Escape');

    await p.route('**/issues/search*', (r) => r.abort()); await press('/'); await box.fill('zeppelin parrot'); await want('without the server it guesses', async () => is([(await items()).length, await heads()], [4, [LOOSE]]));
    await box.fill('customers nowhere zebra');
    await want('and with nothing to show it says so', async () => /can’t be asked/.test(await p.locator('.menu .none').innerText({ timeout: 300 }).catch(() => ''))); await press('Escape'); await p.unroute('**/issues/search*');

    // Among the commands: only where the page finds none itself.
    asked = []; p.on('request', (r) => { if (r.url().includes('/issues/search')) asked.push(new URL(r.url()).searchParams.get('q')); });
    await press('Control+k'); await box.fill('customers signed out'); await want('the command box finds it too', async () => (await items()).includes(basket.title) || items()); await want('with the line that matched', async () => /log the customer out/.test(await p.locator('.menu .item small').first().innerText())); await want('and as a list', async () => /Open (all|it)/.test(await p.locator('.found').innerText({ timeout: 300 }).catch(() => ''))); await shot('3-commands');
    asked = []; await box.fill('zeppelin mooring'); await p.waitForTimeout(600); await want('and asks nobody when the page has some', async () => is(asked, [])); await press('Escape');
} catch (e) { bad++; console.log('BAD ', e.message.split('\n')[0], e.stack.split('\n').find((l) => l.includes('recall.mjs'))); }
await browser.close();
process.exit(bad ? 1 : 0);
