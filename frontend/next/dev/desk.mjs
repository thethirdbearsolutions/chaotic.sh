/** What the desk promises, by keyboard, on a fresh server: node next/dev/desk.mjs seed.json */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const seed = JSON.parse(readFileSync(process.argv[2], 'utf8')), base = process.env.BASE ?? 'http://127.0.0.1:24399';
const call = async (who, method, path, body) => {
    const r = await fetch(`${base}/api${path}`, { method, headers: { Authorization: `Bearer ${seed.tok[who]}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
    if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${await r.text()}`);
    return r.status === 204 ? null : r.json();
};
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
let bad = 0;
const want = async (what, f) => { let got; for (let n = 0; n < 25; n++) { got = await f(); if (got === true) break; await wait(200); } if (got !== true) bad++; console.log(got === true ? 'ok  ' : 'BAD ', what, got === true ? '' : JSON.stringify(got)); };
const is = (a, b) => JSON.stringify(a) === JSON.stringify(b) || { got: a, not: b };
/** The first load of a page can be slow on a busy machine. What the app does itself has the short limit. */
const OPENING = { timeout: 30_000 };
const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const hours = (n) => new Date(Date.now() - n * 3600e3).toISOString();
async function open(path = '/next', c = ctx, behind = 0) {
    const p = await c.newPage(); if (behind) await p.addInitScript((ms) => { const now = Date.now, D = Date; window.Date = class extends D { constructor(...a) { super(...(a.length ? a : [now() - ms])); } static now() { return now() - ms; } }; }, behind);
    p.on('request', (r) => { const m = /issues\/([^/]+)\/activities/.exec(r.url()); if (m) p.asked = [...(p.asked ?? []), m[1]]; }); p.setDefaultTimeout(4000); p.setDefaultNavigationTimeout(OPENING.timeout);
    p.on('pageerror', (e) => { bad++; console.log('BAD  page error', e.message); });
    await p.goto(`${base}/health`); await p.evaluate(([t, team]) => { localStorage.setItem('chaotic_token', t); localStorage.setItem('chaotic_next_team', team); }, [seed.tok.ada, seed.team]);
    await p.goto(base + path); await p.waitForSelector('.app', OPENING); await wait(1500);
    return p;
}
const press = async (p, ...ks) => { for (const k of ks) { await p.keyboard.press(k); await wait(80); } };
const on = (p) => p.evaluate(() => document.querySelector('.letter[data-focus] .title')?.textContent);
const lines = (p, part) => p.evaluate((x) => window.chaotic.data.desk.filter((l) => l.part === x).map((l) => l.title), part);
const to = async (p, words) => { for (let n = 0; n < 40 && !(await on(p))?.includes(words); n++) await press(p, 'j'); if (!(await on(p))?.includes(words)) throw new Error(`no line ${words}`); };
const text = (p, sel) => p.locator(sel).first().innerText({ timeout: 300 }).catch(() => null);
const late = setTimeout(() => { console.log('BAD  took over 4 minutes'); process.exit(1); }, 240_000);

try {
    const p = await open();
    await want('it asks for each history once', async () => is(p.asked.filter((x, n) => p.asked.indexOf(x) !== n), []));
    await want('it opens on whoever is stopped by you', async () => is(await on(p), 'Stream large CSV exports instead of building them in memory'));
    await want('with what was asked beside what was done', async () => (/A 200 MB export/.test(await text(p, '.beside')) && /did not test/.test(await text(p, '.theirs'))) || await text(p, '.beside'));
    await press(p, 'Backspace');
    await want('an approval can’t be put away', async () => (await on(p))?.startsWith('Stream large') && /This one stays/.test(await text(p, '.toast')) || await on(p));
    await press(p, '1');
    await want('approved: the next one takes its place', async () => is(await on(p), 'Rotate signing keys without signing everyone out'));
    await press(p, 'Control+z');
    await want('undone: it is back', async () => (await lines(p, 'needs')).some((t) => t.startsWith('Stream large')) || await lines(p, 'needs'));

    // A button you clicked is about something else by now.
    const waits = () => lines(p, 'needs').then((all) => all.filter((t) => /^(Stream large|Rotate signing)/.test(t)).length);
    const top = async () => { for (let n = 0; n < 20 && (await on(p)) !== (await lines(p, 'needs'))[0]; n++) await press(p, 'k'); };
    for (const key of ['Enter', 'Space']) {
        await top(); await to(p, 'Stream large'); await p.getByRole('button', { name: 'Approve' }).click(); await wait(200);
        await want('approved with the mouse: the next one is up', async () => is(await on(p), 'Rotate signing keys without signing everyone out'));
        await press(p, key); await wait(200);
        await want(`and ${key} doesn’t approve that too`, async () => is(await waits(), 1));
        if (key === 'Enter') { await want('but opens it', async () => /\/issue\//.test(p.url()) || p.url()); await press(p, 'Escape'); }
        await press(p, 'Control+z'); await want('undone', async () => is(await waits(), 2));
    }
    await top(); await to(p, 'Stream large'); await p.getByRole('button', { name: 'Approve' }).dblclick(); await wait(200);
    await want('nor does a double click', async () => is(await waits(), 1)); await press(p, 'Escape', 'Control+z'); await wait(200);
    await top();

    await to(p, 'Keep failed webhook'); await press(p, 'r'); await p.keyboard.type('Seven days.'); await press(p, 'Control+Enter');
    await want('answered: it goes down to what is in your hands', async () => (await lines(p, 'yours')).some((t) => t.startsWith('Keep failed')) || await lines(p, 'yours'));
    await want('and you stay up here, on the next one', async () => is(await on(p), 'Connect an agent in one step'));

    await press(p, 'r'); await p.keyboard.type('I will tr');
    for (const e of (await call('ada', 'GET', `/inbox?team_id=${seed.team}&limit=200`)).filter((x) => x.title?.includes('Connect an agent') || JSON.stringify(x).includes('the new flow'))) await call('ada', 'POST', `/inbox/${e.id}/archive`);
    await wait(900); await p.keyboard.type('y it.');
    await want('a line that leaves while you write takes nothing with it', async () => is((await text(p, '.reply .prose'))?.trim(), 'I will try it.'));
    await press(p, 'Escape', 'j');

    await to(p, 'has drifted');
    await want('drift says what was not asked for', async () => /was not asked for/.test(await text(p, '.issue .page')));
    await press(p, 'Enter');
    await want('Enter goes through its tickets', async () => /1 of 4/.test(await text(p, '.bar')) || await text(p, '.bar'));
    await press(p, 'j'); await want('and J to the next', async () => /2 of 4/.test(await text(p, '.bar')) || await text(p, '.bar'));
    await press(p, 'Escape'); await want('Escape comes back to the line', async () => /has drifted/.test(await on(p)) || await on(p));
    await press(p, 'Backspace'); await want('put away', async () => is((await lines(p, 'look')).some((t) => /drifted/.test(t)), false));
    await wait(500); await p.reload(); await p.waitForSelector('.letter', OPENING); await wait(1500);
    await want('after a reload the others are there', async () => (await lines(p, 'look')).includes('Alert before the disk is full') || await lines(p, 'look'));
    await want('and what was put away isn’t', async () => is((await lines(p, 'look')).some((t) => /drifted/.test(t)), false));
    await to(p, 'Alert before the disk'); await press(p, 'Backspace'); await wait(200); await press(p, 'Control+z');
    await want('and undo brings one back', async () => (await lines(p, 'look')).includes('Alert before the disk is full') || await lines(p, 'look'));
    const skippable = new Set(await p.evaluate(() => window.chaotic.data.desk.find((l) => l.kind === 'skip').entries.map((e) => e.id)));
    await to(p, 'you can skip'); await press(p, 'Backspace');
    await want('what you can skip goes in one key', async () => is((await lines(p, 'rest')).some((t) => /skip/.test(t)), false));
    // It's sent after the ten seconds in which undo can still take it back.
    const skipped = async () => (await call('ada', 'GET', `/inbox?team_id=${seed.team}&limit=200`)).filter((e) => e.state === 'open' && e.issue_id && skippable.has(e.id)).length;
    const before = await skipped(); await wait(9000);
    await want('and on the server, once undo can no longer take it back', async () => is([before, await skipped()], [2, 0]));

    // Another open page.
    const two = await open(); await to(two, 'urgent tickets'); await press(two, 'Backspace');
    await want('what is put away on one page goes from the other', async () => is((await lines(p, 'look')).some((t) => /urgent/.test(t)), false));
    await press(two, 'Control+z'); await want('and undo there brings it back here', async () => (await lines(p, 'look')).some((t) => /urgent/.test(t)));
    await two.close();

    // Decided elsewhere, under your eyes.
    const rituals = await call('ada', 'GET', `/projects/${seed.project}/rituals`), rite = rituals.find((x) => x.name === 'code-review'), moss = (await call('moss', 'GET', '/auth/me')).id;
    const asking = async (title) => {
        const i = await call('ada', 'POST', `/projects/${seed.project}/issues`, { title, description: 'Plan.', estimate: 5, status: 'todo' });
        await call('moss', 'PATCH', `/issues/${i.id}`, { assignee_id: moss }); await call('moss', 'PATCH', `/issues/${i.id}`, { status: 'in_progress' });
        return i;
    };
    const [one, other] = [await asking('Decided by somebody else'), await asking('Not looked at yet')];
    for (const i of [one, other]) await call('moss', 'POST', `/rituals/${rite.id}/attest-issue/${i.id}`, { note: 'Done.' });
    await want('two more wait', async () => (await lines(p, 'needs')).filter((t) => /Decided by|Not looked/.test(t)).length === 2);
    for (let n = 0; n < 25; n++) await press(p, 'k');
    await to(p, 'Decided by somebody else');
    await call('ada', 'POST', `/rituals/${rite.id}/approve-issue/${one.id}`, {});
    await want('it has left the list', async () => is((await lines(p, 'needs')).some((t) => /Decided by/.test(t)), false));
    await want('and stays under your eyes', async () => /Decided by/.test(await on(p)) && /Decided by/.test(await p.locator('.issue textarea.name').inputValue()) || await on(p));
    await press(p, '1'); await wait(300);
    await want('so 1 approves nothing else', async () => (await lines(p, 'needs')).some((t) => /Not looked/.test(t)) || await lines(p, 'needs'));
    await press(p, 'j'); await want('until you go on', async () => is(/Decided by/.test((await p.locator('.letters').innerText())), false));

    // The mouse, then the keys.
    await p.locator('.letter', { hasText: 'Not looked at yet' }).click(); await press(p, 'j'); const next = await on(p); await press(p, 'Enter');
    await want('Enter after a click opens the line you’re on now', async () => is(await p.locator('.issue textarea.name').inputValue().catch(() => null), next) && /\/next\/issue\//.test(p.url()) || p.url());
    await press(p, 'Escape');

    // An agent's long words, cut short by the server, and two that ask nothing.
    const tell = (id, content) => call('wren', 'POST', `/issues/${id}/comments`, { content });
    const long = await call('ada', 'POST', `/projects/${seed.project}/issues`, { title: 'A long story' });
    await tell(long.id, `@ada ${'The export writes one row after another to the file. '.repeat(85)} So: 7 or 30?`);
    await want('a long question cut short still needs you', async () => (await lines(p, 'needs')).includes('A long story') || await lines(p, 'look'));
    const [t1, t2] = [await call('ada', 'POST', `/projects/${seed.project}/issues`, { title: 'Told first' }), await call('ada', 'POST', `/projects/${seed.project}/issues`, { title: 'Told second' })];
    await tell(t1.id, '@ada merged.'); await want('one told', async () => (await lines(p, 'look')).includes('Told first'));
    await to(p, 'Told first'); await tell(t2.id, '@ada merged too.');
    await want('two told become one line, and it says where the first went', async () => /Now under “Agents mentioned/.test(await text(p, '.letter[data-focus]')) || await text(p, '.letter[data-focus]'));
    await press(p, 'Backspace'); await want('and putting it away does nothing, and says so', async () => /Nothing was put away/.test((await p.locator('.toast').allInnerTexts()).join()) && (await lines(p, 'look')).some((t) => /Agents mentioned/.test(t)));

    // Somebody touches a quiet agent's ticket.
    const alert = (await call('ada', 'GET', `/issues?team_id=${seed.team}&limit=20000`)).find((x) => x.title.startsWith('Alert before'));
    await call('bob', 'PATCH', `/issues/${alert.id}`, { priority: 'high' }); await wait(2500);
    await want('a quiet agent stays quiet when somebody else changes its ticket', async () => (await lines(p, 'look')).includes('Alert before the disk is full') || await lines(p, 'look'));

    // Writing in a description when an approval comes for it.
    const i = await asking('Approval on its way');
    const q = await open(`/next/issue/${i.identifier}`); await press(q, 'Shift+d', 'Control+End'); await q.keyboard.type(' Half a w');
    await call('moss', 'POST', `/rituals/${rite.id}/attest-issue/${i.id}`, { note: 'All done.' });
    await want('an approval that comes while you write', async () => /All done/.test(await text(q, '.theirs')) || await text(q, '.issue'));
    await q.keyboard.type('ord.'); await want('leaves you writing', async () => is((await text(q, '.description .prose'))?.trim(), 'Plan. Half a word.'));
    await q.close();

    // Somebody spends the sprint.
    const sprint = (await call('ada', 'GET', `/projects/${seed.project}/sprints`)).find((x) => x.status === 'active');
    const big = await call('bob', 'POST', `/projects/${seed.project}/issues`, { title: 'A big one', estimate: 2, status: 'todo' });
    await call('ada', 'PATCH', `/sprints/${sprint.id}`, { budget: 11 }); await call('bob', 'PATCH', `/issues/${big.id}`, { status: 'in_progress' }); await call('bob', 'PATCH', `/issues/${big.id}`, { status: 'done' });
    await want('a spent sprint comes first', async () => is((await lines(p, 'needs'))[0], 'Engine has stopped'));
    for (let n = 0; n < 20; n++) await press(p, 'k');
    await press(p, '1'); await want('1 closes it', async () => is((await lines(p, 'needs')).includes('Engine has stopped'), false));
    await want('on the server too', async () => { await wait(500); return is((await call('ada', 'GET', `/sprints/${sprint.id}`)).status, 'completed'); });

    // Back after three hours, with the page still open. The first key does what it says to what you see.
    const seen = (at) => p.evaluate((v) => { for (const k of Object.keys(localStorage)) if (k.startsWith('chaotic_next_seen:')) localStorage.setItem(k, v); }, JSON.stringify(at));
    await seen({ since: hours(30), last: hours(3) });
    await to(p, 'urgent tickets'); await p.evaluate(() => { const now = Date.now; Date.now = () => now() + 61_000; }); await press(p, 'Backspace'); await wait(300);
    await want('the first key after a break lands on the line you saw', async () => is((await lines(p, 'look')).some((t) => /urgent/.test(t)), false));
    await want('news is what happened since you were last here', async () => { const h = await p.evaluate(() => (Date.now() - Date.parse(window.chaotic.data.since)) / 3600e3); return Math.abs(h - 3) < 0.1 || h; });

    // This computer's clock is ten minutes slow.
    const mine = await call('ada', 'POST', `/projects/${seed.project}/issues`, { title: 'Clocks disagree', assignee_id: seed.id?.ada ?? (await call('ada', 'GET', '/auth/me')).id, status: 'in_progress' });
    await call('bob', 'POST', `/issues/${mine.id}/comments`, { content: 'Looks right to me.' });
    const elsewhere = await browser.newContext({ viewport: { width: 1440, height: 900 } }), slow = await open('/next', elsewhere, 600_000), away = async () => is((await lines(slow, 'yours')).includes('Clocks disagree'), false);
    await to(slow, 'Clocks disagree'); await wait(900); await press(slow, 'Backspace');
    await want('a slow clock doesn’t stop you putting a line away', away);
    await call('bob', 'POST', `/issues/${mine.id}/comments`, { content: 'One more thing.' });
    await want('and it comes back with something new', async () => (await lines(slow, 'yours')).includes('Clocks disagree'));
    await elsewhere.close();

    // What's kept in the browser is broken, or there's no room.
    for (const broken of [{}, 5, { since: 'x', last: 'y' }, { since: hours(-900), last: hours(-900) }]) {
        await seen(broken); await p.reload(); await wait(1200);
        await want(`it opens on a broken “last here” (${JSON.stringify(broken).slice(0, 24)})`, async () => /^since /.test(await text(p, '.bar .note')) || await text(p, 'body'));
    }
    await p.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
    for (let n = 0; n < 25; n++) await press(p, 'j');
    await to(p, 'Engine').catch(async () => { for (let n = 0; n < 25; n++) await press(p, 'k'); await to(p, 'Engine'); });
    await press(p, 'Backspace'); await wait(600);
    await want('with no room, it says what it couldn’t keep', async () => { const t = await p.locator('.toast').allInnerTexts(); return t.some((x) => /Putting it away was not saved/.test(x)) || t; });
} catch (e) { bad++; console.log('BAD ', e.message.slice(0, 400)); for (const p of ctx.pages()) console.log('     ', p.url(), JSON.stringify(await text(p, 'body'))?.slice(0, 600)); }
clearTimeout(late);
await Promise.race([browser.close(), wait(5000)]);
process.exit(bad ? 1 : 0);
