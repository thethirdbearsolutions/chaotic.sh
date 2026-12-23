/** Saying what a ticket should be in plain words, checked against a freshly seeded server: node next/dev/words.mjs seed.json [shots-dir] */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const seed = JSON.parse(readFileSync(process.argv[2], 'utf8')), base = process.env.BASE ?? 'http://127.0.0.1:24399', shots = process.argv[3];
const call = async (method, path, body) => {
    const r = await fetch(`${base}/api${path}`, { method, headers: { Authorization: `Bearer ${seed.tok.ada}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
    if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${await r.text()}`);
    return r.json();
};
const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript((t) => localStorage.setItem('chaotic_token', t), seed.tok.ada);
const p = await ctx.newPage(); p.setDefaultTimeout(4000); let bad = 0;
p.on('pageerror', (e) => { bad++; console.log('BAD  page error', e.message); });
const press = async (...ks) => { for (const k of ks) { await p.keyboard.press(k); await p.waitForTimeout(60); } };
const want = async (what, f) => { let got; for (let n = 0; n < 20; n++) { got = await f(); if (got === true) break; await p.waitForTimeout(200); } if (got !== true) bad++; console.log(got === true ? 'ok  ' : 'BAD ', what, got === true ? '' : JSON.stringify(got)); };
const is = (a, b) => JSON.stringify(a) === JSON.stringify(b) || { got: a, not: b };
const lines = () => p.locator('.menu .item .label').allInnerTexts(), top = async () => (await lines())[0];
/** Open the box and type, without Enter. */
const typed = async (words) => { await press('Control+k'); await p.keyboard.type(words); await p.waitForTimeout(100); };
const said = async (words) => { await typed(words); await press('Enter'); };
const people = new Map((await call('GET', `/teams/${seed.team}/roster`)).map((x) => [x.name.split(' ')[0].toLowerCase(), x]));
const now = async (i) => { const x = await call('GET', `/issues/${i.id}`); return [[...people].find(([, y]) => y.user_id === x.assignee_id)?.[0] ?? null, x.priority, x.status, x.estimate, x.labels.map((l) => l.name).sort().join()]; };
const shot = (name) => shots && p.screenshot({ path: `${shots}/${name}.png` });

try {
    const made = []; for (const n of [1, 2, 3]) made.push(await call('POST', `/projects/${seed.project}/issues`, { title: `Kettle ${n}`, status: 'todo', priority: 'low' }));
    const [one, two] = made;
    await p.goto(`${base}/next/issue/${one.identifier}`); await p.waitForSelector('.issue'); await p.waitForTimeout(1200);

    await typed('bob high'); await shot('1-words');
    await want('it shows what the words mean, first', async () => is(await top(), `Assign to: ${people.get('bob').name} · Priority: High`));
    await want('and which ticket it’s about', async () => (await p.locator('.menu .about').innerText()).includes(one.identifier));
    await press('Enter'); await want('Enter does both', async () => is(await now(one), ['bob', 'high', 'todo', null, '']));
    await press('Control+z'); await want('one undo takes both back', async () => is(await now(one), [null, 'low', 'todo', null, '']));
    await said('assign it to me, set priority to urgent and estimate 5'); await want('a sentence does too', async () => is(await now(one), ['ada', 'urgent', 'todo', 5, '']));
    await said('api perf nobody'); await want('labels add up', async () => is(await now(one), [null, 'urgent', 'todo', 5, 'api,perf']));
    await said('api bob'); await want('a label it has already stays', async () => is(await now(one), ['bob', 'urgent', 'todo', 5, 'api,perf']));
    await said('no api low'); await want('and goes when you say so', async () => is(await now(one), ['bob', 'low', 'todo', 5, 'perf']));
    await said('bob low'); await want('nothing to change: it says so', async () => /Nothing to change/.test(await p.locator('.toast').innerText({ timeout: 300 }).catch(() => '')));

    await typed('bob hgh'); await want('a word it doesn’t know: nothing is offered, and it says which', async () => is([await lines(), await p.locator('.menu .none').innerText({ timeout: 300 }).catch(() => '')], [[], 'Nothing here is called “hgh”'])); await shot('2-unknown'); await press('Enter', 'Escape');
    await want('and nothing was changed', async () => is(await now(one), ['bob', 'low', 'todo', 5, 'perf']));
    await typed('kettle 2'); await want('words of a title still find tickets', async () => is(await top(), 'Kettle 2')); await press('Escape');
    await typed('close this sprint'); await want('a command’s own name comes first', async () => is(await top(), 'Close this sprint')); await press('Escape');
    await typed('do bob'); await want('each thing a word may mean is offered', async () => { const l = await lines(); return (l.some((x) => /Done/.test(x)) && l.some((x) => /Docs/.test(x))) || l; }); await shot('3-either'); await press('Escape');

    await press('g', 'e', 'f'); await p.keyboard.type('kettle'); await press('Enter', 'Control+a');
    await typed('bob high'); await want('with three selected, it says three', async () => is([(await p.locator('.menu .item .note').first().innerText()), (await p.locator('.picked b').innerText())], ['3 issues', '3 selected'])); await shot('4-three');
    await press('Enter'); await want('and does it to all', async () => is((await Promise.all(made.map(now))).map((x) => x.slice(0, 2).join()), ['bob,high', 'bob,high', 'bob,high']));
    await want('said in one line', async () => { const t = await p.locator('.toast').innerText({ timeout: 300 }).catch(() => ''); return new RegExp(`3 issues assigned to ${people.get('bob').name} and set to High`).test(t) || t; });
    await press('Control+z'); await want('one undo for all', async () => is((await Promise.all(made.map(now))).map((x) => x.slice(0, 2).join()), ['bob,low', ',low', ',low']));

    await press('Escape', 'c'); await p.keyboard.type('Kettle 4'); await said('bob high bug'); await press('Control+Enter');
    await want('a new ticket takes them too', async () => { const i = (await call('GET', `/issues?project_id=${seed.project}&search=Kettle`)).find((x) => x.title === 'Kettle 4'); return is(i && [i.assignee_id, i.priority, i.issue_type], [people.get('bob').user_id, 'high', 'bug']); });

    // A colleague's change under an open box: the words are still about the ticket they were typed for.
    await press('g', 't'); await p.waitForTimeout(400); const id = await p.locator('.row[data-focus]').getAttribute('data-id');
    await typed('bob high'); await call('PATCH', `/issues/${id}`, { priority: 'low' }); await p.waitForTimeout(1200);
    const next = await p.evaluate(() => document.querySelector('.issue[data-what]')?.dataset.what.split('/')[0]); await press('Enter');
    await want('they’re about the ticket the box was opened on', async () => is([(await now({ id })).slice(0, 2), next === id || (await now({ id: next }))[1] !== 'high'], [['bob', 'high'], true]));
} catch (e) { bad++; console.log('BAD ', e.message.slice(0, 400)); }
await Promise.race([browser.close(), new Promise((ok) => setTimeout(ok, 5000))]);
process.exit(bad ? 1 : 0);
