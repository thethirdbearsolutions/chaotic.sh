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
/** The first load of a page can be slow on a busy machine. What the app does itself has the short limit. */
const OPENING = { timeout: 30_000 };
const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript((t) => localStorage.setItem('chaotic_token', t), seed.tok.ada);
const p = await ctx.newPage(); p.setDefaultTimeout(4000); p.setDefaultNavigationTimeout(OPENING.timeout); let bad = 0;
p.on('pageerror', (e) => { bad++; console.log('BAD  page error', e.message); });
const press = async (...ks) => { for (const k of ks) { await p.keyboard.press(k); await p.waitForTimeout(60); } };
const want = async (what, f) => { let got; for (let n = 0; n < 20; n++) { got = await f(); if (got === true) break; await p.waitForTimeout(200); } if (got !== true) bad++; console.log(got === true ? 'ok  ' : 'BAD ', what, got === true ? '' : JSON.stringify(got)); };
const is = (a, b) => JSON.stringify(a) === JSON.stringify(b) || { got: a, not: b };
const lines = () => p.locator('.menu .item .label').allInnerTexts(), top = async () => (await lines())[0];
/** Open the box and type, without Enter. */
const typed = async (words) => { await press('Control+k'); await p.keyboard.type(words); await p.waitForTimeout(100); await once(words); };
/** No line twice, and only one that's lit. */
const once = async (words) => { const [l, lit] = await p.evaluate(() => { const all = [...document.querySelectorAll('.menu .item')]; return [all.map((x) => x.innerText), all.filter((x) => x.hasAttribute('data-on')).length]; }); if (new Set(l).size !== l.length || lit !== Math.min(1, l.length)) { bad++; console.log('BAD  the same line twice, or not one lit:', words, JSON.stringify(l), lit); } };
const news = async () => (await p.locator('.toast').allInnerTexts()).join(' ');
const said = async (words) => { await typed(words); await press('Enter'); };
const people = new Map((await call('GET', `/teams/${seed.team}/roster`)).map((x) => [x.name.split(' ')[0].toLowerCase(), x]));
const now = async (i) => { const x = await call('GET', `/issues/${i.id}`); return [[...people].find(([, y]) => y.user_id === x.assignee_id)?.[0] ?? null, x.priority, x.status, x.estimate, x.labels.map((l) => l.name).sort().join()]; };
const shot = (name) => shots && p.screenshot({ path: `${shots}/${name}.png` });

try {
    const made = []; for (const n of [1, 2, 3]) made.push(await call('POST', `/projects/${seed.project}/issues`, { title: `Kettle ${n}`, status: 'todo', priority: 'low' }));
    const [one, two] = made;
    await p.goto(`${base}/next/issue/${one.identifier}`); await p.waitForSelector('.issue', OPENING); await p.waitForTimeout(1200);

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

    await said('no perf urgent docs label'); await want('labels go and come with the rest', async () => is(await now(one), ['bob', 'urgent', 'todo', 5, 'docs']));
    await press('Control+z'); await want('and one undo takes all of it back', async () => is(await now(one), ['bob', 'low', 'todo', 5, 'perf']));

    // What people really type.
    for (const [words, line] of [['ada high priority', /^Assign to: Ada \S+ · Priority: High$/], ['make this high priority', /^Priority: High$/], ['3 point estimate', /^Estimate: 3 points$/], ['in todo', /^Status: Todo$/], ['put it in done', /^Status: Done$/], ['put it in the webhooks epic', /^Epic: Webhooks[^·]*$/], ['mark as done', /^Status: Done$/]]) {
        await typed(words); await want(`“${words}”`, async () => { const l = await lines(); return line.test(l[0]) && l.filter((x) => /^(Assign|Priority|Status|Estimate|Label|Type|Sprint|Epic)/.test(x)).length === 1 || l; }); await press('Escape');
    }
    for (const words of ['no bob', 'unassign bob', 'no high', 'not urgent', 'in sprint 77', 'in high', 'not in review', 'not in sprint 2', 'high low', 'bob in', 'move it to']) {
        await typed(words); await want(`“${words}” is no change`, async () => { const l = await lines(); return !l.some((x) => /^(Assign to|Priority|Status|Estimate|Label|Type|Sprint|Epic): /.test(x)) || l; }); await press('Escape');
    }
    await press('Control+k'); for (const x of 'bug in cache') { await p.keyboard.type(x); await p.waitForTimeout(30); await once('bug in cache'); }
    await want('nothing is left of what it might have meant on the way', async () => { const l = await lines(); return !l.some((x) => /Canceled/.test(x)) || l; }); await press('Escape');

    await said('docs'); await said('no perf and docs'); await want('“no” is about both', async () => is(await now(one), ['bob', 'low', 'todo', 5, '']));
    await said('add perf please'); await want('and back', async () => is(await now(one), ['bob', 'low', 'todo', 5, 'perf']));

    // All of it or none, also where the server says no. It's asked with the labels we know of, so nobody else's are wiped.
    const labels = await call('GET', `/teams/${seed.team}/labels?limit=100`), infra = labels.find((l) => l.name === 'infra').id;
    let meant = 0; await p.route(`**/api/issues/${one.id}`, async (r) => { if (r.request().method() === 'PATCH' && !meant++) { await call('POST', `/issues/${one.id}/labels`, { label_id: infra }); } await r.continue(); });
    await said('api high'); await want('a label somebody adds at that moment stays', async () => is(await now(one), ['bob', 'high', 'todo', 5, 'api,infra,perf']) === true && meant > 1 || meant); await p.unroute(`**/api/issues/${one.id}`);
    await press('Control+z'); await want('also when it’s undone', async () => is(await now(one), ['bob', 'low', 'todo', 5, 'infra,perf']));
    await call('DELETE', `/issues/${one.id}/labels/${infra}`); await p.waitForTimeout(600);
    await said('api ada done'); await p.waitForSelector('.draft.ask', { timeout: 4000 }).catch(() => {}); await want('a ritual asks first', async () => (await p.locator('.draft.ask').count()) === 1); await press('Escape'); await p.waitForTimeout(800);
    await want('and without an answer nothing is saved, not even the label', async () => is(await now(one), ['bob', 'low', 'todo', 5, 'perf']));
    const sprint = await call('GET', `/sprints/current?project_id=${seed.project}`); await call('PATCH', `/sprints/${sprint.id}`, { budget: 1 });
    const spent = await call('POST', `/projects/${seed.project}/issues`, { title: 'Spent', estimate: 3, status: 'todo' }); await call('PATCH', `/issues/${spent.id}`, { status: 'done' }).catch(() => {});
    await said('api ada in progress'); await want('nor when the sprint is over its budget', async () => /not saved/i.test(await news()) || [await news()]); await want('there too, none of it', async () => is(await now(one), ['bob', 'low', 'todo', 5, 'perf']));
    await call('PATCH', `/sprints/${sprint.id}`, { budget: 1000 }); await p.waitForTimeout(600);

    // Changed under an open box.
    await typed('bob low'); await call('PATCH', `/issues/${one.id}`, { priority: 'high' }); await p.waitForTimeout(1200); await press('Enter');
    await want('it looks at the ticket as it is when you press Enter', async () => is(await now(one), ['bob', 'low', 'todo', 5, 'perf']));

    await typed('bob hgh'); await want('a word it doesn’t know: nothing is offered, and it says which', async () => is([await lines(), await p.locator('.menu .none').innerText({ timeout: 300 }).catch(() => '')], [[], 'Nothing here is called “hgh”'])); await shot('2-unknown'); await press('Enter', 'Escape');
    await want('and nothing was changed', async () => is(await now(one), ['bob', 'low', 'todo', 5, 'perf']));
    await typed('kettle 2'); await want('words of a title still find tickets', async () => is(await top(), 'Kettle 2')); await press('Escape');
    await typed('close this sprint'); await want('a command’s own name comes first', async () => is(await top(), 'Close this sprint')); await press('Escape');
    await typed('do bob'); await want('each thing a word may mean is offered', async () => { const l = await lines(); return (l.some((x) => /Done/.test(x)) && l.some((x) => /Docs/.test(x))) || l; }); await shot('3-either'); await press('Escape');

    await press('g', 'e', 'f'); await p.keyboard.type('kettle'); await press('Enter', 'Control+a');
    await typed('bob high'); await want('with three selected, it says three', async () => is([(await p.locator('.menu .item .note').first().innerText()), (await p.locator('.picked b').innerText())], ['3 issues', '3 selected'])); await shot('4-three');
    await press('Enter'); await want('and does it to all', async () => is((await Promise.all(made.map(now))).map((x) => x.slice(0, 2).join()), ['bob,high', 'bob,high', 'bob,high']));
    await want('said in one line', async () => { const t = await news(); return new RegExp(`3 issues assigned to ${people.get('bob').name} and set to High`).test(t) || t; });
    await press('Control+z'); await want('one undo for all', async () => is((await Promise.all(made.map(now))).map((x) => x.slice(0, 2).join()), ['bob,low', ',low', ',low']));

    await call('PATCH', `/issues/${two.id}`, { status: 'in_review' }); await p.waitForTimeout(800);
    for (const v of ['todo', 'in review']) { await press('f'); await p.keyboard.type(v); await press('Enter'); await p.waitForTimeout(150); }
    await want('two values in one filter, and all three are still selected', async () => is(await p.locator('.picked b').innerText(), '3 selected'));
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
