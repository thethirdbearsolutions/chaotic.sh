/** One agent's page: what's on it, answering what it asked, and the ways there and back (CHT-2785): node next/dev/agent.mjs seed.json */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const seed = JSON.parse(readFileSync(process.argv[2], 'utf8')), base = process.env.BASE ?? 'http://127.0.0.1:24399', shots = process.env.SHOTS;
const call = async (who, method, path, body) => {
    const r = await fetch(`${base}/api${path}`, { method, headers: { Authorization: `Bearer ${seed.tok[who]}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
    if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${await r.text()}`);
    return r.status === 204 ? null : r.json();
};
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
let bad = 0;
const want = async (what, f, tries = 25) => { let got; for (let n = 0; n < tries; n++) { got = await f(); if (got === true) break; await wait(200); } if (got !== true) bad++; console.log(got === true ? 'ok  ' : 'BAD ', what, got === true ? '' : JSON.stringify(got)); };
/** The first load of a page can be slow on a busy machine. What the app does itself has the short limit. */
const OPENING = { timeout: 30_000 };
const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: shots ? 2 : 1 });
const p = await ctx.newPage(); p.setDefaultTimeout(4000); p.setDefaultNavigationTimeout(OPENING.timeout);
p.on('pageerror', (e) => { bad++; console.log('BAD  page error', e.message); });
const shot = async (name) => { if (shots) for (const t of ['dark', 'light']) { await p.evaluate((x) => { document.documentElement.dataset.theme = x; }, t); await p.screenshot({ path: `${shots}/${name}-${t}.png` }); } };
const press = async (...ks) => { for (const k of ks) { await p.keyboard.press(k); await wait(80); } };
const go = async (path) => { await p.goto(base + path); await p.waitForSelector('.app', OPENING); await wait(1200); };
const text = (sel) => p.locator(sel).first().innerText({ timeout: 300 }).catch(() => '');
const has = (re, sel = '.about-one') => async () => { const t = await text(sel); return re.test(t) || t || 'nothing'; };
const part = (name) => `.about-one .kids:has(h2:text-is("${name}"))`;
const late = setTimeout(() => { console.log('BAD  took over 4 minutes'); process.exit(1); }, 240_000);

try {
    await p.goto(`${base}/health`); await p.evaluate(([t, team]) => { localStorage.setItem('chaotic_token', t); localStorage.setItem('chaotic_next_team', team); }, [seed.tok.ada, seed.team]);
    const all = await call('ada', 'GET', `/issues?team_id=${seed.team}&limit=1000`), find = (t) => all.find((i) => i.title.startsWith(t));
    const roster = await call('ada', 'GET', `/teams/${seed.team}/roster`), id = (name) => roster.find((x) => x.name.startsWith(name)).user_id;
    const juniper = id('Juniper'), dead = find('Keep failed webhook'), csv = find('Stream large CSV');
    // More for its page: one under way with words of its own, one it hasn't begun, and words on somebody else's.
    const make = (body) => call('ada', 'POST', `/projects/${seed.project}/issues`, body);
    const doing = await make({ title: 'Let people replay a webhook', status: 'todo', assignee_id: juniper, parent_id: dead.parent_id }), plate = await make({ title: 'Say why a delivery failed', status: 'todo', assignee_id: juniper, parent_id: dead.parent_id });
    await call('juniper', 'PATCH', `/issues/${doing.id}`, { status: 'in_progress' });
    await call('juniper', 'POST', `/issues/${doing.id}/comments`, { content: 'Replaying works. Next is **limiting** how often.' });
    await call('juniper', 'POST', `/issues/${csv.id}/comments`, { content: 'An interrupted download leaves half a file.' });
    await call('ada', 'POST', `/issues/${doing.id}/comments`, { content: 'Once a minute is plenty.' });

    // There, from its name on a ticket, and back.
    await go(`/next/issue/${dead.identifier}`);
    await p.locator('.comment .named', { hasText: 'Juniper' }).first().click();
    await want('its name on a comment leads to its page', has(/^J\s*Juniper/));
    await want('at an address of its own', async () => p.url().endsWith(`/next/agent/${juniper}`) || p.url());
    // On a Monday, yesterday's was last week.
    const week = async () => Number(/(\d+|No) tickets? finished this week\./.exec(await text('.one'))?.[1].replace('No', '0') ?? NaN);
    await want('whose it is, and how much it finished', async () => /Bob Tanaka’s agent\./.test(await text('.one')) && [0, 1].includes(await week()) || await text('.one'));
    const before = await week();
    await want('what it asked is at the top, word for word', has(/^Not answered yet Juniper asked on \w+ \d+, on Keep failed webhook[\s\S]*7 days or 30/, '.asked'));
    await want('under way, since when, and its own last words', has(/Let people replay a webhook[\s\S]*Started \w+ \d+[\s\S]*“Replaying works\. Next is limiting how often\.”/, part('In progress')));
    await want('on its plate', has(/Say why a delivery failed/, part('On its plate')));
    await want('finished lately', has(/Retry webhooks with exponential backoff/, part('Finished lately')));
    await want('on others’ tickets', has(/Commented on Stream large CSV[\s\S]*Moss’s ticket/, part('What it did on others’ tickets')));
    await want('what you said to each other', has(/Let people replay a webhook[\s\S]*You[\s\S]*Once a minute is plenty/, part('What you last said to each other')));
    await want('and nothing about what it is doing now', async () => !/waiting|idle|resting|online|working on/i.test(await text('.about-one')) || 'it does');
    await shot('agent');
    await press('Escape');
    await want('Escape goes back to the ticket', async () => p.url().endsWith(dead.identifier) || p.url());

    // Answering, taking it back, and answering for good.
    await press('g', 'w'); await p.keyboard.type('juni'); await wait(150); await press('Enter');
    await want('G W finds it by name', has(/^J\s*Juniper/));
    await press('r'); await p.keyboard.type('Seven'); await wait(300);
    await p.reload(); await p.waitForSelector('.asked', OPENING);
    await want('half an answer is still there after a reload', has(/Seven/, '.asked .reply'));
    await press('r', 'End'); await p.keyboard.type(' is right.'); await press('Control+Enter');
    await want('answered: it goes at once', async () => await p.locator('.asked').count() === 0 || 'still there', 3);
    await want('and is under what you said', has(/You[\s\S]*Seven is right\./, part('What you last said to each other')), 3);
    await want('the server has it', async () => (await call('ada', 'GET', `/issues/${dead.id}/comments`)).some((c) => c.content === 'Seven is right.') || 'no');
    await press('Control+z');
    await want('undone: the question is back', has(/7 days or 30/, '.asked'));
    await want('and so are your words', has(/Seven is right\./, '.asked .reply'));
    await want('and the server’s copy has gone', async () => !(await call('ada', 'GET', `/issues/${dead.id}/comments`)).some((c) => c.content === 'Seven is right.') || 'still there', 60);
    await p.locator('.asked .prose[contenteditable]').click(); await press('Control+a'); await p.keyboard.type('Thirty.'); await press('Control+Shift+Enter');
    await want('answered and handed back: the ticket is its own again', async () => (await call('ada', 'GET', `/issues/${dead.id}`)).assignee_id === juniper || 'no', 60);
    await want('and in progress on its page', has(/Keep failed webhook/, part('In progress')));

    // What it does shows without a reload.
    await call('juniper', 'PATCH', `/issues/${plate.id}`, { status: 'in_progress' }); await call('juniper', 'PATCH', `/issues/${plate.id}`, { status: 'done' });
    await want('finished while you look: it counts', async () => await week() === before + 1 || await week(), 60);

    // Into a ticket and back.
    await p.locator(`${part('Finished lately')} .kid`).first().click();
    await want('a ticket opens, one of its list', async () => /Juniper, finished lately/.test(await text('.bar')) || await text('.bar'));
    await press('Escape'); await want('and Escape leads back here', has(/^J\s*Juniper/));
    for (const [k, says] of [['1', /does nothing here/], ['s', /does nothing here/]]) { await press(k); await want(`${k} says that it does nothing here`, async () => says.test(await p.locator('.toasts').innerText()) || 'silence'); }

    await go(`/next/agent/${id('Bob')}`); await want('a person has no page here, and it says so', has(/Bob Tanaka is a person/, '.empty'));
    await go('/next/agent/nobody'); await want('nor has nobody', has(/There is no agent here/, '.empty'));
    await go(`/next/agent/${id('Quill')}`); await want('another agent, with nothing asked', async () => await p.locator('.about-one').count() === 1 && await p.locator('.asked').count() === 0 || 'no');
    await p.setViewportSize({ width: 820, height: 900 }); await wait(200);
    await want('nothing sticks out when it’s narrow', async () => await p.evaluate(() => { const s = document.querySelector('.issue .scroll'); return s.scrollWidth <= s.clientWidth; }) || 'it does');
} catch (e) { bad++; console.log('BAD ', e.message); }
clearTimeout(late); await browser.close(); console.log(bad ? `${bad} BAD` : 'all ok'); process.exit(bad ? 1 : 0);
