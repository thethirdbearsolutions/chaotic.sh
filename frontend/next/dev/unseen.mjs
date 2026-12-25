/** No key or click decides about a ticket you haven't seen, on any screen: node next/dev/unseen.mjs seed.json */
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
const want = async (what, f) => { let got; for (let n = 0; n < 15; n++) { got = await f(); if (got === true) break; await wait(200); } if (got !== true) bad++; console.log(got === true ? 'ok  ' : 'BAD ', what, got === true ? '' : JSON.stringify(got)); };
const is = (a, b) => JSON.stringify(a) === JSON.stringify(b) || { got: a, not: b };
const late = setTimeout(() => { console.log('BAD  took over 6 minutes'); process.exit(1); }, 360_000);
/** The first load of a page can be slow on a busy machine. What the app does itself has the short limit. */
const OPENING = { timeout: 30_000 };
const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript(([t, team]) => { localStorage.setItem('chaotic_token', t); localStorage.setItem('chaotic_next_team', team); }, [seed.tok.ada, seed.team]);
const p = await ctx.newPage(); p.setDefaultTimeout(4000); p.setDefaultNavigationTimeout(OPENING.timeout);
p.on('pageerror', (e) => { bad++; console.log('BAD  page error', e.message); });
const press = async (...ks) => { for (const k of ks) { await p.keyboard.press(k); await wait(80); } };
const open = async (path = '/next') => { await p.goto(base + path); await p.waitForSelector('.app', OPENING); await wait(1500); };
const click = async (name) => { await p.getByRole('button', { name }).first().click(); await wait(150); };
/** What waits for Ada, as the page has it: undone and not yet sent count too. */
const waits = (id) => p.evaluate((x) => window.chaotic.data.approvals.get(x)?.map((a) => a.ritual_name).sort() ?? [], id);
const status = (id) => p.evaluate((x) => window.chaotic.data.issues.get(x).status, id);
const front = () => p.evaluate(() => document.querySelector('.issue[data-what]')?.dataset.what);
/** What's in front changes by somebody else's doing; act on it at once, as a finger already on its way would. */
const swap = async (theirs, act) => { const was = await front(); const done = p.waitForFunction((x) => document.querySelector('.issue[data-what]')?.dataset.what !== x, was); await theirs(); await done; await act(); await wait(200); };
/** Somebody else places the one in front of you, which stays there. */
const placedBy = async (id, act) => { const done = p.waitForFunction((x) => window.chaotic.data.issues.get(x).priority === 'low', id); await call('bob', 'PATCH', `/issues/${id}`, { priority: 'low' }); await done; await act(); await wait(200); };
const said = async () => (await p.locator('.toast').allInnerTexts()).join();

try {
    const moss = (await call('moss', 'GET', '/auth/me')).id, rites = async () => call('ada', 'GET', `/projects/${seed.project}/rituals`);
    await call('ada', 'POST', `/projects/${seed.project}/rituals`, { name: 'security', prompt: 'Is it safe?', trigger: 'ticket_close', approval_mode: 'review', conditions: { estimate__gte: 13 } });
    const review = (await rites()).find((r) => r.name === 'code-review'), safe = (await rites()).find((r) => r.name === 'security');
    const asking = async (title, both = false) => {
        const i = await call('ada', 'POST', `/projects/${seed.project}/issues`, { title, description: 'Plan.', estimate: both ? 13 : 5, status: 'todo', priority: 'urgent' });
        await call('moss', 'PATCH', `/issues/${i.id}`, { assignee_id: moss }); await call('moss', 'PATCH', `/issues/${i.id}`, { status: 'in_progress' });
        for (const r of both ? [review, safe] : [review]) await call('moss', 'POST', `/rituals/${r.id}/attest-issue/${i.id}`, { note: `Done, says ${r.name}.` });
        return i;
    };
    const lanterns = []; for (const n of ['one', 'two', 'three']) lanterns.push(await asking(`Lantern ${n}`));

    // ---- on a ticket, going through a list
    await open(`/next/${seed.key ?? (await call('ada', 'GET', `/projects/${seed.project}`)).key}/active`);
    const ids = await p.evaluate(() => [...document.querySelectorAll('.row')].map((r) => r.dataset.id));
    const at = ids.findIndex((id) => lanterns.some((l) => l.id === id)); const [a, b, c] = ids.slice(at);
    await p.locator(`.row[data-id="${a}"] .title`).click(); await wait(300);
    await click('Next'); await press('Space');
    await want('Next with the mouse, then Space: it reads on, and stays on the ticket', async () => is((await front())?.split('/')[0], b));
    await press('1'); await want('and 1 approves that one, not the one after', async () => is([(await waits(b)).length, (await waits(c)).length], [0, 1]));
    await press('Control+z'); await want('undone', async () => is((await waits(b)).length, 1));
    await press('Escape');

    // ---- the peek
    const row = (id) => p.locator(`.row[data-id="${id}"]`);
    await row(a).hover(); await row(a).locator('.box').click(); await wait(100); await press('j', 'Space');
    await want('a peek shows the ticket you’re on, not the one selected', async () => is((await front())?.split('/')[0], b));
    await p.locator('.peek').getByRole('button', { name: 'Approve' }).click(); await wait(200);
    await want('and Approve there is about that one', async () => is([(await waits(a)).length, (await waits(b)).length], [1, 0]));
    await press('Control+z'); await want('undone', async () => is((await waits(b)).length, 1));
    await press('1'); await want('as is the key', async () => is([(await waits(a)).length, (await waits(b)).length], [1, 0]));
    await press('Control+z', 'Space', 'Escape');

    // ---- a list
    await row(a).locator('[data-part="status"]').click(); await wait(150); await press('Escape', 'j', 'Enter');
    await want('Enter after a clicked status opens the ticket you’re on', async () => (/\/issue\//.test(p.url()) && (await p.locator('.menu').count()) === 0) || p.url());

    // ---- triage
    await press('g', 't'); await wait(300);
    const lines = await p.evaluate(() => [...document.querySelectorAll('.row')].map((r) => r.dataset.id));
    await row(lines[2]).click(); await press('j', 'Space'); await want('triage: Space reads on where you are', async () => is((await front())?.split('/')[0], lines[3]));
    await press('2'); await want('and 2 cancels that one', async () => is([await status(lines[2]), await status(lines[3])], ['backlog', 'canceled']));
    await press('Control+z'); await row(lines[4]).click(); await wait(200);
    await click('Accept'); const after = (await front()).split('/')[0]; await press('Enter');
    await want('Accept with the mouse, then Enter: one is accepted', async () => is([await status(lines[4]), await status(after)], ['todo', 'backlog']));
    if (/\/issue\//.test(p.url())) await press('Escape');
    await row(lines[6]).click(); await wait(900);
    const others = async () => (await Promise.all(lines.filter((x) => x !== lines[6]).map(status))).filter((s) => s === 'canceled').length, before = await others();
    await placedBy(lines[6], () => press('2'));
    await want('somebody else placed the one you were reading: it stays, and 2 cancels nothing', async () => is([(await front()).split('/')[0], await status(lines[6]), /This changed just now/.test(await said()), await others()], [lines[6], 'backlog', true, before]));
    await wait(900); await press('2'); await want('once you’ve had time to see it, 2 is about that one', async () => is([await status(lines[6]), await others()], ['canceled', before]));
    await press('Control+z');

    // Something else is selected; and the selected one goes.
    const list = () => p.evaluate(() => [...document.querySelectorAll('.row')].map((r) => r.dataset.id)), go = async (id) => { await row(id).click(); await wait(900); };
    let t = await list(); await go(t[0]); await press('x', 'j', 'j');
    await click('Accept'); await want('Accept is about the ticket it’s on, not the selected one', async () => is([await status(t[0]), await status(t[2])], ['backlog', 'todo']));
    await press('Control+z'); await wait(900);
    await want('one is still selected', async () => is(await p.locator('.picked b').innerText(), '1 selected'));
    const reading = (await front()).split('/')[0];
    await want('its key says 2 on the bar, not on the ticket you’re reading', async () => is([await p.locator('.issue .decide kbd').count(), /Cancel\s*2/.test(await p.locator('.picked').innerText())], [0, true]));
    const placed = p.waitForFunction((x) => window.chaotic.data.issues.get(x).priority === 'low', t[0]); await call('bob', 'PATCH', `/issues/${t[0]}`, { priority: 'low' }); await placed; await press('2');
    await want('somebody else placed the selected one: 2 cancels neither that nor the one you’re reading', async () => is([await status(t[0]), await status(reading), await p.locator('.row[data-picked]').getAttribute('data-id')], ['backlog', 'backlog', t[0]]));
    await press('Escape');

    // The command box, opened on a ticket that somebody else then places.
    t = await list(); await go(t[1]); await press('Control+k'); await p.keyboard.type('cancel ticket'); await wait(200);
    await placedBy(t[1], () => wait(1200)); await press('Enter');
    await want('the command box cancels no other ticket than it was opened on', async () => is((await Promise.all(t.filter((x) => x !== t[1]).map(status))).filter((s) => s !== 'backlog').length, 0)); await want('and says so, or does it', async () => (await status(t[1])) === 'canceled' || /This changed just now/.test(await said()) || await said());
    // Impatient fingers.
    t = await list(); await go(t[0]); for (const k of ['1', '1', '1']) await p.keyboard.press(k);
    await want('1 three times in a row accepts one', async () => is((await Promise.all(t.slice(0, 3).map(status))).filter((s) => s !== 'backlog').length, 1)); await press('Control+z');

    // ---- in a list, and when the words change
    const [listed, reworded] = [await asking('Listed with two', true), await asking('Reworded')];
    await press('g', 'a'); await wait(300); await row(listed.id).hover(); await wait(900);
    await want('a list knows of both', async () => is((await waits(listed.id)).length, 2));
    const fewer = p.waitForFunction((x) => window.chaotic.data.approvals.get(x).length === 1, listed.id); const given = await p.evaluate((x) => window.chaotic.data.approvals.get(x)[0].ritual_id, listed.id);
    await call('ada', 'POST', `/rituals/${given}/approve-issue/${listed.id}`, {}); await fewer; await press('1');
    await want('in a list too, 1 isn’t taken for the second approval', async () => is((await waits(listed.id)).length, 1));
    await press('g', 'd'); await p.locator('.letter', { hasText: 'Reworded' }).click(); await wait(900);
    const words = p.waitForFunction(() => /quite different/.test(document.querySelector('.theirs')?.textContent ?? ''), null, { timeout: 10_000 });
    await call('ada', 'POST', `/rituals/${review.id}/reject-issue/${reworded.id}`, { note: 'Say more.' }); await call('moss', 'POST', `/rituals/${review.id}/attest-issue/${reworded.id}`, { note: 'Something quite different.' });
    await words; if ((await front())?.startsWith(reworded.id)) await press('1');
    await want('words you haven’t read aren’t approved', async () => is((await waits(reworded.id)).length, 1));

    // Asked again while your answer waits to be sent, or while you write it.
    const anew = async (i, words) => { await call('ada', 'POST', `/rituals/${review.id}/reject-issue/${i.id}`, { note: 'Say more.' }); await call('moss', 'POST', `/rituals/${review.id}/attest-issue/${i.id}`, { note: words }); };
    const server = async (i) => (await call('ada', 'GET', `/rituals/pending-approvals?project_id=${seed.project}`)).find((x) => x.issue_id === i.id)?.pending_approvals.map((a) => a.attestation_note);
    const [held, back] = [await asking('Held a while'), await asking('To send back')];
    await press('g', 'd'); await p.locator('.letter', { hasText: 'Held a while' }).click(); await wait(900); await press('1'); await want('approved, for now', async () => is((await waits(held.id)).length, 0));
    await anew(held, 'Not tested at all.'); await wait(11_500);
    await want('an approval isn’t given to words that came after it', async () => is([await server(held), (await waits(held.id)).length, /in other words/.test(await said())], [['Not tested at all.'], 1, true]));
    if (new URL(p.url()).pathname !== '/next') await press('g', 'd');
    await p.locator('.letter', { hasText: 'To send back' }).click(); await wait(900); await press('2'); await p.keyboard.type('Too thin.');
    await anew(back, 'All rewritten.'); await wait(1500); await press('Control+Enter');
    await want('nor is what you wrote sent as an answer to them', async () => is([await server(back), /has changed/.test(await said())], [['All rewritten.'], true])); await press('Escape');

    // ---- two approvals on one ticket, on the desk
    const two = await asking('Needs two', true), again = await asking('Needs two again', true), third = await asking('Needs two still', true);
    const show = async (i) => { if (new URL(p.url()).pathname !== '/next') await press('g', 'd'); await p.locator('.letter', { hasText: new RegExp(`^.?${i.title}(?! )`) }).first().click(); await want(`“${i.title}” is up, with both`, async () => is([(await front())?.split('/')[0], (await waits(i.id)).length], [i.id, 2])); await wait(900); };
    const rite = () => p.evaluate(() => document.querySelector('.issue[data-what]').dataset.what.split('/')[1]);
    await show(two);
    for (const how of [() => press('1'), () => p.locator('.issue .decide .main').click()]) {
        const i = how.toString().includes('press') ? two : again; if (i === again) await show(again);
        const first = await rite(); await swap(() => call('ada', 'POST', `/rituals/${first}/approve-issue/${i.id}`, {}), how);
        await want('somebody else gave the first: yours isn’t taken for the second', async () => is((await waits(i.id)).length, 1));
    }
    await show(third);
    await p.locator('.issue .decide .main').focus(); await press('Control+k'); await p.keyboard.type('approve'); await press('Enter');
    await want('approved from the command box', async () => is((await waits(third.id)).length, 1));
    await press('Enter'); await want('and Enter doesn’t give the second', async () => is((await waits(third.id)).length, 1));
    if (/\/issue\//.test(p.url())) await press('Escape');

    // ---- by keyboard alone, and twice with the mouse
    await want('the desk is back', async () => new URL(p.url()).pathname === '/next' || p.url()); await wait(900);
    await p.locator('.letter', { hasText: 'Lantern one' }).click(); await wait(900); await p.locator('.issue .decide .main').focus(); await press('Tab');
    await press('Shift+Tab', 'Enter'); await want('a button reached by keyboard works', async () => is((await waits(lanterns[0].id)).length, 0));
    const here = (await front())?.split('/')[0]; await press('Enter'); await want('once', async () => !here || (await waits(here)).length > 0 || is(await waits(here), 'still waiting'));
    if (/\/issue\//.test(p.url())) await press('Escape');
    await p.locator('.letter', { hasText: 'Lantern two' }).click(); await wait(900); await p.getByRole('button', { name: 'Send back' }).dblclick(); await wait(200);
    await want('a double click on Send back opens it and leaves it open', async () => is(await p.locator('.draft.ask').count(), 1));

    // ---- a sprint, last: it can't be opened again
    const sprints = () => call('ada', 'GET', `/projects/${seed.project}/sprints`), running = async () => (await sprints()).find((s) => s.status === 'active');
    await open('/next'); await press('g', 'v'); await wait(300); const one = await running();
    await press('Control+k'); await p.keyboard.type('close this sprint'); await wait(200);
    await call('ada', 'POST', `/sprints/${one.id}/close`); const second = await running();
    if (second) {
        await p.waitForFunction((x) => window.chaotic.data.sprints.some((s) => s.id === x && s.status === 'active'), second.id, { timeout: 10_000 }); await wait(900);
        await press('Enter'); await wait(11_000); await want('“Close this sprint” isn’t about the one after', async () => is((await running())?.id, second.id));
    } else { bad++; console.log('BAD  no sprint after the first'); }
} catch (e) { bad++; console.log('BAD ', e.message.slice(0, 500)); console.log('     ', p.url(), (await p.locator('body').innerText()).slice(0, 500)); }
clearTimeout(late);
await Promise.race([browser.close(), wait(5000)]);
process.exit(bad ? 1 : 0);
