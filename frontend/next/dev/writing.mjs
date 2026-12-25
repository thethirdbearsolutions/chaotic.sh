/** Nothing you write is lost or lands in the wrong place, whatever happens around you. On a fresh server: node next/dev/writing.mjs seed.json [name…] */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const seed = JSON.parse(readFileSync(process.argv[2], 'utf8')), only = process.argv.slice(3), base = process.env.BASE ?? 'http://127.0.0.1:24399';
const call = async (who, method, path, body) => {
    const r = await fetch(`${base}/api${path}`, { method, headers: { Authorization: `Bearer ${seed.tok[who]}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
    if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${await r.text()}`);
    return r.status === 204 ? null : r.json();
};
const get = (path) => call('ada', 'GET', path), make = (title, more = {}, by = 'ada') => call(by, 'POST', `/projects/${seed.project}/issues`, { title, status: 'todo', estimate: 1, ...more });
/** The first load of a page can be slow on a busy machine. What the app does itself has the short limit. */
const OPENING = { timeout: 30_000 };
const browser = await chromium.launch(), wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
let bad = 0, pages = [];
async function open(path, { ctx, who = 'ada', before } = {}) {
    ctx ??= await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage();
    p.setDefaultTimeout(4000); p.setDefaultNavigationTimeout(OPENING.timeout);
    p.on('crash', () => { bad++; console.log('BAD  the page crashed'); });
    pages.push(p);
    p.on('pageerror', (e) => { bad++; console.log('BAD  page error', e.message); });
    // The team is named, because some checks give people a second one, and a new browser opens the first listed.
    await p.goto(`${base}/health`); await p.evaluate(([t, team]) => { localStorage.setItem('chaotic_token', t); localStorage.setItem('chaotic_next_team', team); }, [seed.tok[who], seed.team]);
    await before?.(p);
    await p.goto(base + path); await p.waitForSelector('.app', OPENING); await wait(1200);
    return p;
}
const press = async (p, ...ks) => { for (const k of ks) { await p.keyboard.press(k); await wait(80); } };
const type = (p, words) => p.keyboard.type(words);
const text = (p, where) => p.locator(where).first().innerText({ timeout: 300 }).catch(() => null);
const want = async (what, f) => { let got; for (let n = 0; n < 25; n++) { got = await f(); if (got === true) break; await wait(200); } if (got !== true) bad++; console.log(got === true ? 'ok  ' : 'BAD ', what, got === true ? '' : JSON.stringify(got)); };
const is = (a, b) => a === b || { got: a, not: b };
const find = async (p, words) => { await press(p, '/'); await type(p, words); await wait(250); await press(p, 'Enter'); await wait(300); };
const hold = async (p, url, method, ms) => p.route(url, async (r) => { if (r.request().method() === method) await wait(ms); await r.continue().catch(() => {}); });

const checks = {
    async sendback() {
        const p = await open(`/next/issue/${seed.csv}`);
        await p.keyboard.press('2'); await type(p, 'Typed at once, without a pause.');
        await want('why you send something back can be typed straight away', async () => is((await text(p, '.ask .prose'))?.trim(), 'Typed at once, without a pause.'));
        await press(p, 'Escape', '2'); await want('and is still there after Escape', async () => is((await text(p, '.ask .prose'))?.trim(), 'Typed at once, without a pause.'));
    },
    async tables() {
        const md = 'Limits:\n\n| Plan | Limit |\n| --- | --- |\n| Free | 100 |\n\n- [x] told support\n\n![chart](/chart.png)\n\nEnd.';
        const i = await make('Has a table', { description: md }), p = await open(`/next/issue/${i.identifier}`);
        await press(p, 'Shift+d', 'Control+End'); await type(p, ' Done.'); await press(p, 'Escape');
        await want('a description with a table and a picture keeps them when edited', async () => is((await get(`/issues/${i.id}`)).description, `${md} Done.`));
    },
    async comments() {
        const i = await make('A long talk');
        for (let n = 1; n <= 104; n++) await call('bob', 'POST', `/issues/${i.id}/comments`, { content: `Remark ${n}` });
        const p = await open(`/next/issue/${i.identifier}`);
        await want('all of 104 comments are there', async () => is(await p.locator('.comment').count(), 104));
        await press(p, 'r'); await type(p, 'My own'); await press(p, 'Control+Enter'); await wait(1500);
        await want('and mine after them', async () => is(await p.locator('.comment', { hasText: 'My own' }).count(), 1));
    },
    async signout() {
        const p = await open(`/next/issue/${seed.csv}`);
        await press(p, '1', 'Control+k'); await type(p, 'sign out'); await wait(200); await press(p, 'Enter');
        await want('signing out sends an approval still held back', async () => !(await get(`/rituals/pending-approvals?project_id=${seed.project}`)).some((x) => JSON.stringify(x).includes(seed.csv)));
        await want('and then signs out', async () => (await p.locator('.signin').count()) === 1);
        const q = await open(`/next/issue/${seed.cookie}`);
        await press(q, 'r'); await type(q, 'Half an answer'); await press(q, 'Escape', 'Control+k'); await type(q, 'sign out'); await wait(200); await press(q, 'Enter');
        await want('it asks first when words are unsent', async () => /1 thing you wrote is not sent/.test(await q.locator('.menu').innerHTML()) || await text(q, '.menu'));
        await press(q, 'Enter');
        await want('and staying keeps them', async () => is((await text(q, '.reply .prose'))?.trim(), 'Half an answer'));
    },
    async triage() {
        const p = await open('/next/ENG/triage'), [first, next] = await p.evaluate(() => [...document.querySelectorAll('.row')].slice(0, 2).map((r) => r.dataset.id));
        await press(p, 'r'); await type(p, 'I think th'); await call('bob', 'PATCH', `/issues/${first}`, { priority: 'high' }); await wait(800); await type(p, 'is is mine');
        await want('a reply stays put when its ticket leaves triage', async () => is((await text(p, '.reply .prose'))?.trim(), 'I think this is mine'));
        await press(p, 'Control+Enter');
        await want('and goes to that ticket', async () => is((await get(`/issues/${first}/comments`)).at(-1)?.content, 'I think this is mine'));
        await want('the next one is untouched', async () => is((await get(`/issues/${next}/comments`)).length, 0));
    },
    async inbox() {
        const p = await open('/next/inbox'); await p.locator('.letter', { hasText: 'Login cookie' }).click(); await wait(300);
        await press(p, 'r'); await type(p, 'Let me th');
        for (const e of (await get(`/inbox?team_id=${seed.team}&limit=200`)).filter((x) => JSON.stringify(x).includes('Login cookie'))) await call('ada', 'POST', `/inbox/${e.id}/archive`);
        await wait(900); await type(p, 'ink');
        await want('a reply stays put when its line leaves the inbox', async () => is((await text(p, '.reply .prose'))?.trim(), 'Let me think'));
        await press(p, 'Escape', 'j');
        await want('J then goes on', async () => (await p.locator('.letter[data-focus]').count()) === 1);
    },
    async number() {
        const p = await open('/next/ENG/active'); await hold(p, '**/api/projects/*/issues', 'POST', 2500);
        await press(p, 'c'); await type(p, 'Slowly made'); await press(p, 'Control+Enter'); await find(p, 'Slowly made');
        await press(p, 'r'); await type(p, 'These words matter, and th'); await p.waitForURL(/issue\/ENG-/); await type(p, 'is is the rest');
        await want('a reply survives its new ticket getting a number', async () => is((await text(p, '.reply .prose'))?.trim(), 'These words matter, and this is the rest'));
        await p.reload(); await want('and a reload', async () => is((await text(p, '.reply .prose'))?.trim(), 'These words matter, and this is the rest'));
    },
    async deleted() {
        const i = await make('Soon gone', { description: 'Old.' }), j = await make('Soon gone too'), p = await open(`/next/issue/${i.identifier}`);
        await press(p, 'Shift+d', 'Control+End'); await type(p, ' Long words.'); await call('ada', 'DELETE', `/issues/${i.id}`); await wait(900);
        await want('a description outlives its ticket', async () => /Long words/.test(await text(p, '.kept')) || await text(p, 'body'));
        const q = await open(`/next/issue/${j.identifier}`);
        await press(q, 'r'); await type(q, 'What I fou'); await call('ada', 'DELETE', `/issues/${j.id}`); await wait(700); await type(q, 'cxd');
        await want('so does a reply', async () => /What I fou/.test(await text(q, '.kept')) || await text(q, 'body'));
        await want('and the rest of the sentence opens nothing', async () => is(await q.locator('.draft, .menu').count(), 0));
    },
    async gates() {
        const [a, b] = [await make('Gate one', { estimate: 5 }), await make('Gate two', { estimate: 5 })];
        for (const x of [a, b]) await call('ada', 'PATCH', `/issues/${x.id}`, { status: 'in_progress' });
        const p = await open(`/next/issue/${a.identifier}`), note = async (x) => (await get(`/rituals/issue/${x.id}/pending`)).pending_rituals?.map((r) => r.attestation?.note ?? null).join();
        let n = 0; await p.route('**/api/issues/*', async (r) => { if (r.request().method() === 'PATCH') await wait(n++ ? 2000 : 500); await r.continue(); });
        await press(p, 's', '5'); await find(p, 'Gate two'); await press(p, 's', '5');
        await want('the first question comes', async () => (await text(p, '.ask header'))?.includes(a.identifier) || await text(p, '.ask header'));
        await type(p, 'About the first'); await wait(2500);
        await want('the second waits for its turn', async () => is((await text(p, '.ask .prose'))?.trim(), 'About the first'));
        await press(p, 'Control+Enter');
        await want('and comes after it, empty', async () => ((await text(p, '.ask header'))?.includes(b.identifier) && !(await text(p, '.ask .prose')).trim()) || await text(p, '.ask'));
        await type(p, 'About the second'); await press(p, 'Escape');
        await want('the answer went to its own ticket', async () => is(await note(a), 'About the first'));
        await want('and none to the other', async () => is(await note(b), ''));
        await press(p, 's', '5'); await wait(2500);
        await want('a question closed half-way kept its words', async () => is((await text(p, '.ask .prose'))?.trim(), 'About the second'));
        const c = await make('Gate three', { estimate: 5 }); await call('ada', 'PATCH', `/issues/${c.id}`, { status: 'in_progress' });
        const q = await open(`/next/issue/${c.identifier}`); await hold(q, '**/api/issues/*', 'PATCH', 1200);
        await press(q, 's', '5', 'r'); await type(q, 'Shipping th'); await wait(1800); await type(q, 'is today');
        await want('a question doesn’t cut into a reply', async () => is((await text(q, '.reply .prose'))?.trim(), 'Shipping this today'));
        await press(q, 'Escape'); await want('it comes when you leave the reply', async () => is(await q.locator('.ask').count(), 1));
    },
    async leaving() {
        // Tab away and back, and a window that loses focus: neither ends what you were writing.
        const p = await open(`/next/issue/${seed.rotate}`);
        await press(p, '2'); await type(p, 'First part.'); await press(p, 'Tab'); await wait(200);
        await want('a reason stays when you leave its field', async () => is((await text(p, '.ask .prose'))?.trim(), 'First part.'));
        await press(p, 'Shift+Tab', 'Control+End'); await type(p, ' Second.');
        await want('and you can go on with it', async () => is((await text(p, '.ask .prose'))?.trim(), 'First part. Second.'));
        await press(p, 'Escape');
        const i = await make('Two windows', { description: '| a |\n|---|\n| 1 |\n\nEnd.' }), q = await open(`/next/issue/${i.identifier}`);
        await press(q, 'Shift+d'); await type(q, ' One.'); await q.evaluate(() => { const el = document.activeElement; el.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); }); await wait(100); await type(q, ' is it');
        await want('a Markdown field stays when the window loses focus', async () => is(await q.locator('textarea.plain').inputValue().catch(() => null), '| a |\n|---|\n| 1 |\n\nEnd. One. is it'));
    },
    async elsewhere() {
        // Two windows side by side: this one loses focus, the field doesn't.
        const blur = (p) => p.evaluate(() => { const el = document.activeElement; el.dispatchEvent(new FocusEvent('blur')); el.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); });
        const back = (p) => p.evaluate(() => { const el = document.activeElement; el.dispatchEvent(new FocusEvent('focus')); el.dispatchEvent(new FocusEvent('focusin', { bubbles: true })); });
        const i = await make('Side by side', { description: 'Plan.' }), p = await open(`/next/issue/${i.identifier}`), field = () => text(p, '.description .prose');
        await press(p, 'Shift+d'); await type(p, ' My first long thought.'); await blur(p);
        await call('bob', 'PATCH', `/issues/${i.id}`, { description: 'Plan. Bob.' }); await wait(700); await back(p); await type(p, ' And more.');
        await want('a field keeps its words when others write while you look elsewhere', async () => is((await field())?.trim(), 'Plan. My first long thought. And more.'));
        await wait(3000); await press(p, 'Escape');
        await want('what couldn’t be saved is kept whole', async () => /My first long thought. And more/.test(await text(p, '.kept')) || await text(p, 'body'));
        await want('and theirs stays', async () => is((await get(`/issues/${i.id}`)).description, 'Plan. Bob.'));
        const j = await make('Cursor in it', { description: 'Plan.' }), md = 'Plan.\n\n| a |\n| --- |\n| 1 |\n\n![chart](/chart.png)\n\nEnd.', q = await open(`/next/issue/${j.identifier}`);
        await press(q, 'Shift+d'); await blur(q); await call('bob', 'PATCH', `/issues/${j.id}`, { description: md }); await wait(700); await back(q); await type(q, 'Hi'); await press(q, 'Escape'); await wait(1000);
        await want('a table somebody adds under your cursor survives', async () => is((await get(`/issues/${j.id}`)).description, md));
    },
    async reloaded() {
        const i = await make('Reloaded'), p = await open(`/next/issue/${i.identifier}`); await press(p, 'r'); await type(p, 'A long answer'); await p.reload(); await p.waitForSelector('.reply .prose', OPENING); await wait(800);
        const q = await open(`/next/issue/${i.identifier}`, { ctx: p.context() });
        await want('a second tab doesn’t take a reply after a reload either', async () => is((await text(q, '.reply .prose'))?.trim(), ''));
    },
    async teams() {
        const other = await call('ada', 'POST', '/teams', { name: 'Second', key: 'SEC' });
        const p = await open(`/next/issue/${seed.csv}`); await press(p, 'r'); await type(p, 'Half a');
        await p.evaluate((id) => localStorage.setItem('chaotic_next_team', id), other.id); await p.evaluate(() => { window.stayed = true; const W = WebSocket; window.WebSocket = class extends EventTarget { static OPEN = 1; static CONNECTING = 0; readyState = 3; constructor() { super(); setTimeout(() => this.onclose?.({ code: 1006 }), 20); } close() {} }; window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); window.chaotic.data.live = false; dispatchEvent(new Event('online')); });
        await wait(3000); await want('choosing another team in one tab doesn’t move the others', async () => (await p.evaluate(() => window.stayed)) === true && /Half a/.test(await text(p, '.reply .prose')));
    },
    async undo() {
        const i = await make('Whose undo', { description: 'Mine.' }), p = await open(`/next/issue/${i.identifier}`);
        for (const words of ['Mine. Bob’s.', 'Mine. Bob’s. More.']) { await call('bob', 'PATCH', `/issues/${i.id}`, { description: words }); await wait(500); }
        await press(p, 'Shift+d', 'Control+z', 'Control+z', 'Escape'); await wait(700);
        await want('undo in a description leaves what somebody else wrote', async () => is((await get(`/issues/${i.id}`)).description, 'Mine. Bob’s. More.'));
        await press(p, 'Shift+d'); await type(p, ' Me.'); await press(p, 'Control+z', 'Escape'); await wait(700);
        await want('and still takes back what you wrote', async () => is((await get(`/issues/${i.id}`)).description, 'Mine. Bob’s. More.'));
    },
    async peek() {
        const i = await make('Peeked at', { priority: 'urgent' }), p = await open('/next/ENG/active');
        for (let n = 0; n < 40 && (await p.evaluate(() => window.chaotic.targets()[0])) !== i.id; n++) await press(p, 'j');
        await press(p, 'Space', 'r'); await type(p, 'I think th'); await call('bob', 'PATCH', `/issues/${i.id}`, { status: 'backlog' }); await wait(1500); await type(p, 'is is it');
        await want('a reply in a peek stays when its ticket leaves the list', async () => is((await text(p, '.peek .reply .prose'))?.trim(), 'I think this is it'));
        await want('and nothing else opened', async () => is(await p.locator('.menu').count(), 0));
    },
    async offline() {
        const i = await make('Old name'), p = await open(`/next/issue/${i.identifier}`); await wait(2500);
        await p.close(); await call('bob', 'PATCH', `/issues/${i.id}`, { title: 'New name' });
        const q = await p.context().newPage(); q.setDefaultTimeout(4000); q.setDefaultNavigationTimeout(OPENING.timeout); await q.addInitScript(() => { window.WebSocket = class extends EventTarget { constructor() { super(); setTimeout(() => this.onclose?.({ code: 1006 }), 50); } close() {} static OPEN = 1; readyState = 3; }; });
        await q.goto(`${base}/next/issue/${i.identifier}`); await q.waitForSelector('.app', OPENING);
        await want('without a live line, what’s new comes all the same', async () => is(await q.locator('textarea.name').inputValue().catch(() => null), 'New name'));
        await call('bob', 'PATCH', `/issues/${i.id}`, { title: 'Newer name' });
        await want('and goes on coming', async () => is(await q.locator('textarea.name').inputValue(), 'Newer name'));
    },
    async twodrafts() {
        const p = await open('/next/ENG/active'); await press(p, 'c'); await type(p, 'From tab one');
        const q = await open('/next/ENG/active', { ctx: p.context() }); await press(q, 'c'); await wait(200);
        await want('a second tab doesn’t take a draft that’s being written', async () => is(await q.locator('.draft textarea').first().inputValue(), ''));
        await type(q, 'From tab two'); await press(q, 'Control+Enter'); await wait(500);
        await p.reload(); await p.waitForSelector('.app', OPENING); await wait(1000); await press(p, 'c'); await wait(200);
        await want('and the first is still there after a reload', async () => is(await p.locator('.draft textarea').first().inputValue(), 'From tab one'));
        await p.close(); await q.bringToFront(); await wait(300); await q.evaluate(() => dispatchEvent(new Event('focus'))); await wait(200); await press(q, 'c'); await wait(200);
        await want('once its tab is closed, the other goes on with it', async () => is(await q.locator('.draft textarea').first().inputValue(), 'From tab one'));
    },
    async full() {
        const i = await make('No room'), p = await open(`/next/issue/${i.identifier}`);
        await p.route('**/comments', (r) => r.request().method() === 'POST' ? r.fulfill({ status: 400, json: { detail: 'No.' } }) : r.continue());
        await press(p, 'r'); await type(p, 'Do not lose this'); await press(p, 'Control+Enter'); await p.waitForSelector('.kept');
        await p.evaluate(() => { let s = 'x'.repeat(1 << 20), n = 0; while (s) try { localStorage.setItem(`fill${n++}`, s); } catch { s = s.slice(s.length / 2 + 1 | 0); if (s.length < 2) break; } });
        await p.locator('.kept button', { hasText: 'Edit' }).click(); await wait(300);
        await want('with the browser’s storage full, Edit loses nothing', async () => /Do not lose this/.test(await text(p, '.reply .prose')) && /Do not lose this/.test(await text(p, '.kept')) || await text(p, 'body'));
    },
    async late() {
        const i = await make('Closed meanwhile', { estimate: 5 }); await call('ada', 'PATCH', `/issues/${i.id}`, { status: 'in_progress' });
        const p = await open(`/next/issue/${i.identifier}`); await press(p, 's', '5'); await p.waitForSelector('.ask'); await type(p, 'What I did');
        await call('bob', 'PATCH', `/issues/${i.id}`, { status: 'canceled' }); await wait(600); await press(p, 'Control+Enter'); await wait(800);
        await want('an answer isn’t filed on a ticket canceled meanwhile', async () => is((await get(`/issues/${i.id}`)).status, 'canceled'));
        await want('and its words are kept in sight', async () => /What I did/.test(await text(p, '.kept')) || await text(p, 'body'));
    },
    async quick() {
        const i = await make('Quick hands', { description: 'Old.' }), p = await open(`/next/issue/${i.identifier}`);
        await p.keyboard.press('r'); await type(p, 'Half a word');
        await want('a reply takes every letter from the first', async () => is((await text(p, '.reply .prose'))?.trim(), 'Half a word'));
        await press(p, 'Escape'); await p.keyboard.press('r'); await type(p, ' more');
        await want('and goes on at the end', async () => is((await text(p, '.reply .prose'))?.trim(), 'Half a word more'));
        await press(p, 'Escape'); await p.keyboard.press('Shift+d'); await type(p, ' And new.');
        await want('so does a description', async () => is((await text(p, '.description .prose'))?.trim(), 'Old. And new.'));
        const q = await open('/next/ENG/active'); await press(q, 'j'); await q.keyboard.press('r'); await type(q, 'it is mine');
        await want('and a reply begun from a list', async () => is((await text(q, '.reply .prose'))?.trim(), 'it is mine'));
        await press(p, 'Escape'); await p.keyboard.press('c'); await type(p, 'pas a title');
        await want('and a new issue', async () => is(await p.locator('.draft textarea').first().inputValue(), 'pas a title'));
    },
    async drafts() {
        const p = await open(`/next/issue/${seed.csv}`), title = () => p.locator('.draft textarea').first().inputValue();
        await press(p, 'c'); await type(p, 'A careful draft'); await press(p, 'Escape', 'Control+Shift+o'); await wait(200);
        await want('a new issue under this one starts empty', async () => is(await title(), ''));
        await press(p, 'Escape', 'c'); await want('and leaves the first draft alone', async () => is(await title(), 'A careful draft'));
        await press(p, 'Escape');
        const q = await open('/next/ENG/active', { ctx: p.context(), who: 'bob' }); await press(q, 'c'); await wait(200);
        await want('nobody else is shown it', async () => is(await q.locator('.draft textarea').first().inputValue(), ''));
    },
    async tabs() {
        const p = await open(`/next/issue/${seed.csv}`), q = await open(`/next/issue/${seed.csv}`, { ctx: p.context() });
        await p.bringToFront(); await press(p, 'r'); await type(p, 'A long answer'); await q.bringToFront(); await press(q, 'r'); await type(q, 'Short'); await press(q, 'Control+Enter'); await wait(800);
        await p.bringToFront(); await p.reload(); await want('sending in one tab leaves the other tab’s reply', async () => is((await text(p, '.reply .prose'))?.trim(), 'A long answer'));
    },
    async asking() {
        const i = await make('Hard to hear'); await call('bob', 'POST', `/issues/${i.id}/comments`, { content: 'Do not ship this' });
        const p = await open('/next/inbox'); await p.route('**/comments?*', (r) => r.abort()); await find(p, 'Hard to hear');
        await want('a thread that didn’t load says so', async () => /could not be loaded/.test(await text(p, '.thread')) || await text(p, '.thread'));
        await p.unrouteAll(); await wait(3000);
        await want('and comes by itself', async () => (await p.locator('.comment', { hasText: 'Do not ship' }).count()) === 1 && !/could not be loaded/.test(await text(p, '.thread')));
        let ws, n = 0;
        const q = await open(`/next/issue/${i.identifier}`, { before: (p) => p.routeWebSocket(/\/ws/, (w) => { ws = w; w.connectToServer(); }) });
        await q.route('**/api/teams/*/projects', (r) => n++ ? r.continue() : r.fulfill({ status: 503, body: '{}' }));
        await ws.close({ code: 3000 }); await call('bob', 'PATCH', `/issues/${i.id}`, { title: 'Renamed meanwhile' }); await wait(3000);
        await want('a change made while the line was down is caught up with, though the first try fails', async () => is(await q.locator('textarea.name').inputValue(), 'Renamed meanwhile'));
    },
    async looks() {
        const i = await make('Nice picture'); await call('bob', 'POST', `/issues/${i.id}/comments`, { content: '<div class="veil"><div class="signin float"><h1>Sign in</h1><textarea></textarea></div></div>' });
        const p = await open(`/next/issue/${i.identifier}`);
        await want('a comment can’t dress up as part of the page', async () => is(await p.locator('.comment .prose [class], .comment .prose textarea').count(), 0));
        const q = await open(`/next/issue/${seed.rotate}`, { who: 'alice' }); await want('approving isn’t offered to somebody who can’t', async () => is(await q.locator('.decide').count(), 0));
        const r = await fetch(`${base}/static/next/index.html`); await want('the built page can’t be framed either', async () => /frame-ancestors/.test(r.headers.get('content-security-policy') ?? ''));
    },
    async removed() {
        const out = async (p) => call('ada', 'DELETE', `/teams/${seed.team}/members/${await p.evaluate(() => window.chaotic.data.me)}`);
        await call('alice', 'POST', '/teams', { name: 'Her own', key: 'OWN' });
        const p = await open(`/next/issue/${seed.csv}`, { who: 'alice' }); await press(p, 'r'); await type(p, 'Half an answer'); await wait(1500); await out(p);
        await want('somebody removed from a team, with another of their own, is told', async () => /no longer in Lumen Labs/.test(await text(p, '.toasts')) || (await text(p, 'body')).slice(0, 200));
        await want('and finds what they were writing', async () => /Half an answer/.test(await text(p, '.kept')) || await text(p, 'body'));
        const q = await open('/next/ENG/active', { who: 'bob' }); await wait(1500); await out(q);
        await want('with no other team, they are shown none of its tickets', async () => /no longer in Lumen Labs/.test(await text(q, 'body')) || (await text(q, 'body')).slice(0, 200));
    },
};
for (const [name, check] of Object.entries(checks)) {
    if (only.length && !only.includes(name)) continue;
    const before = bad; pages = [];
    // A page or a server that never answers is a failure, not something to wait for.
    const late = (what, ms) => new Promise((_, no) => setTimeout(() => no(new Error(`${what} took over ${ms / 1000} s`)), ms).unref());
    try { await Promise.race([check(), late(name, 60_000)]); } catch (e) { bad++; console.log('BAD ', name, e.message.slice(0, 300)); }
    if (bad > before) for (const p of pages) console.log('     on', p.url(), '\n    ', JSON.stringify(await Promise.race([text(p, 'body'), late('reading the page', 3000)]).catch((e) => e.message))?.slice(0, 700));
    await Promise.race([Promise.all(browser.contexts().map((c) => c.close())), late('closing the pages', 10_000)]).catch((e) => { bad++; console.log('BAD ', name, e.message); });
}
await Promise.race([browser.close(), wait(5000)]);
process.exit(bad ? 1 : 0);
