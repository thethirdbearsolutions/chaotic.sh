/** A crew's page: its goals, its people, its weeks, and the ways there and back (CHT-2802): node next/dev/crew.mjs seed.json */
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
    await go('/next'); await want('with no crews, the menu says nothing of them', async () => !/Crews/.test(await text('.side')) || await text('.side'));

    const all = await call('ada', 'GET', `/issues?team_id=${seed.team}&limit=1000`), epic = (t) => all.find((i) => i.issue_type === 'epic' && i.title.startsWith(t));
    const roster = await call('ada', 'GET', `/teams/${seed.team}/roster`), id = (name) => roster.find((x) => x.name.startsWith(name)).user_id;
    const hooks = epic('Webhooks'), logs = epic('Tidier logs'), api = epic('Public API');
    const make = (title, body) => call('ada', 'POST', `/projects/${body.project ?? seed.project}/issues`, { title, status: 'todo', ...body, project: undefined });
    const move = async (who, i, ...to) => { for (const status of to) await call(who, 'PATCH', `/issues/${i.id}`, { status }); };
    const replay = await make('Let people replay a webhook', { parent_id: hooks.id, assignee_id: id('Juniper') }), nobodys = await make('Say why a delivery failed', { parent_id: hooks.id });
    const signed = await make('Sign every delivery', { parent_id: hooks.id, estimate: 5 }), loose = await make('Tidy the example payloads', {}), logged = await make('Log each delivery once', { parent_id: logs.id, project: logs.project_id, assignee_id: id('Wren') });
    const apis = await make('Page through deliveries', { parent_id: api.id, assignee_id: id('Moss') });
    await move('juniper', replay, 'in_progress'); await move('moss', nobodys, 'in_progress'); await move('wren', logged, 'in_progress'); await move('moss', apis, 'in_progress'); await move('bob', loose, 'in_progress', 'done');
    // One that waited for approval: whoever did it finished it.
    await move('juniper', signed, 'in_progress');
    const rite = (await call('ada', 'GET', `/projects/${seed.project}/rituals`)).find((r) => r.name === 'code-review');
    await call('juniper', 'PATCH', `/issues/${signed.id}`, { status: 'done' }).then(() => { throw new Error('it should have had to wait'); }, () => {});
    await call('juniper', 'POST', `/rituals/${rite.id}/attest-issue/${signed.id}`, { note: 'Moss read it. Nothing left open.' });
    await call('ada', 'POST', `/rituals/${rite.id}/approve-issue/${signed.id}`, {});

    const page = await call('juniper', 'POST', `/teams/${seed.team}/documents`, { title: 'How deliveries work', icon: '📬', content: '# How deliveries work\n\nWe look after everything between an event and the **server** that wants to hear of it, so that nothing is ever lost on the way.\n\n## When something fails\n\nWe try five times.' });
    const crew = (name, people, more) => call('juniper', 'POST', `/teams/${seed.team}/crews`, { name, people: people.map(id), ...more });
    await call('ada', 'PATCH', `/projects/${seed.project}/owners/${id('Juniper')}`, { rule: 'what is sent again, and when' });
    await crew('deliveries', ['Juniper', 'Moss', 'Wren', 'Bob'], { page_id: page.id }); await crew('night-watch', ['Quill', 'Wren']); await crew('someday', []);

    await go('/next'); const at = p.url();
    await want('the menu has them, beside the projects', has(/Crews\s*deliveries[\s\S]*night-watch[\s\S]*someday/, '.side'));
    await p.locator('.side .crew', { hasText: 'deliveries' }).click();
    await want('one opens its page', has(/^deliveries/)); await want('at an address of its own', async () => p.url().endsWith('/next/crew/deliveries') || p.url());
    await want('the menu lists who’s in it', has(/deliveries\s+B?\s*Bob Tanaka[\s\S]*Juniper[\s\S]*Moss[\s\S]*Wren[\s\S]*night-watch/, '.side'));
    await want('what they’re for, in their own words', has(/^We look after everything between an event and the server that wants to hear of it, so that nothing is ever lost on the way\.$/, '.says'));
    const goal = (name) => `.goal:has(h3:has-text("${name}"))`;
    await want('a goal, its project, and what they have in progress', has(/Webhooks that never[\s\S]*Engine[\s\S]*\d+ of \d+ tickets finished, \d+ by this crew[\s\S]*Say why a delivery failed[\s\S]*Moss started it \w+ \d+/, goal('Webhooks')));
    await want('whose it is, also when nobody has it', has(/Let people replay a webhook\s*Juniper started it/, goal('Webhooks')));
    await want('one that waited is whoever did it, and says who approved', has(/Sign every delivery\s*Juniper finished it \w+ \d+, Ada Okafor approved it/, goal('Webhooks')));
    await want('work under no goal is there', has(/Tidy the example payloads\s*Bob Tanaka finished it/, goal('Under no goal')));
    await want('another crew’s goal gets a line', has(/Wren, also in night-watch, has tickets in Tidier logs everywhere too\./, '.goals .aside'));
    await want('who’s in it', has(/three agents and one person[\s\S]*Bob Tanaka[\s\S]*Juniper looks after what is sent again, and when in Engine[\s\S]*Wren[\s\S]*also in night-watch/, '.people'));
    const now = async () => Number(await text('.weeks li:last-child .n'));
    await want('what they finished this week, together', async () => await now() >= 1 && await p.locator('.weeks li').count() === 8 || await text('.weeks'));
    await want('and nothing about what anybody is doing now', async () => !/asleep|idle|waiting|resting|working on/i.test(await text('.about-one')) || await text('.about-one'));
    await shot('crew');

    // It keeps up.
    const before = await now(); await move('moss', nobodys, 'done');
    await want('finished while you look: it counts', async () => await now() === before + 1 || await now(), 60);
    await want('and says who', has(/Say why a delivery failed\s*Moss finished it/, goal('Webhooks')));

    // Into what's on it, and back.
    await p.locator(`${goal('Webhooks')} .kid`, { hasText: 'replay' }).click(); await want('a ticket opens, one of its list', has(/deliveries, Webhooks/, '.bar'));
    await press('Escape'); await want('Escape leads back', has(/^deliveries/));
    await p.locator('.people .named', { hasText: 'Juniper' }).click(); await want('an agent’s page', has(/^J\s*Juniper/)); await want('and the crew stays open in the menu', has(/deliveries[\s\S]*Moss[\s\S]*night-watch/, '.side'));
    await press('Escape'); await want('and back', has(/^deliveries/));
    await p.locator('.people .on', { hasText: 'night-watch' }).click(); await want('the other crew', has(/^night-watch/)); await want('two is a crew too, and it has its goal', has(/Tidier logs everywhere[\s\S]*Operations[\s\S]*by this crew/, '.goals')); await shot('crew-two');
    await p.locator('.goals .on', { hasText: 'Tidier logs' }).first().click(); await want('a goal opens', async () => /\/next\/issue\/OPS-/.test(p.url()) || p.url());
    await press('Escape'); await press('Escape'); await press('Escape'); await want('and out to where you started', async () => p.url() === at || p.url());
    await press('g', 'c'); await p.keyboard.type('someday'); await press('Enter'); await want('G C finds one, with nobody in it', has(/^someday[\s\S]*Nobody is in this crew yet\./)); await want('and no empty chart', async () => await p.locator('.weeks').count() === 0 || 'there is one');
    await press('1'); await want('a key for tickets does nothing here, and says so', async () => /does nothing here/.test(await p.locator('.toasts').innerText()) || 'silence');
    // One person alone is no crew to count.
    await crew('solo', ['Bob']); await want('a crew just named is in the menu, unasked', has(/solo/, '.side'));
    await press('g', 'c'); await p.keyboard.type('solo'); await press('Enter'); await want('a crew of one has its goals', has(/^solo[\s\S]*Tidy the example payloads/));
    await want('and no chart or count of its own', async () => await p.locator('.weeks').count() === 0 && !/by this crew/.test(await text('.about-one')) || await text('.about-one'));
    // Somebody gives it another name while you look.
    await call('juniper', 'PATCH', `/teams/${seed.team}/crews/solo`, { name: 'alone' });
    await want('the page goes with it', async () => p.url().endsWith('/next/crew/alone') && /^alone/.test(await text('.about-one')) || `${p.url()} ${await text('.about-one')}`, 30);

    // Somebody joins: what they did counts at once.
    await call('juniper', 'PATCH', `/teams/${seed.team}/crews/alone`, { add: [id('Moss')] });
    await want('somebody joins, and what both did is there', has(/Every ticket these two finished/, '.weeks + .note'), 30);
    await want('with what the new one did', has(/Say why a delivery failed\s*Moss finished it/), 30);
    const together = await now(), Alone = p.locator('.side .crew', { hasText: 'alone' });
    await press('g', 'd'); await want('away', async () => p.url().endsWith('/next') || p.url()); await move('moss', nobodys, 'in_progress'); await wait(500);
    await Alone.click(); await want('reopened while you were away: it doesn’t count', async () => await now() === together - 1 || await now(), 60);
    await wait(1000); await move('moss', nobodys, 'done'); await want('finished again: it does', async () => await now() === together || await now(), 60);
    // Disbanded while you look.
    await call('ada', 'DELETE', `/teams/${seed.team}/crews/alone`); await want('disbanded while you look, and it says so', has(/There is no crew called alone/, '.empty'), 30);

    // As many as a crew may have, and many crews: the rest of the page stays within reach.
    const everybody = roster.map((x) => x.user_id);
    for (let n = everybody.length; n < 25; n++) everybody.push((await call('ada', 'POST', `/teams/${seed.team}/agents`, { name: `Helper ${n}` })).id);
    await call('juniper', 'POST', `/teams/${seed.team}/crews`, { name: 'all-hands', people: everybody.slice(0, 25) });
    for (let n = 0; n < 12; n++) await crew(`shift-${n + 1}`, ['Moss', 'Wren']);
    await go('/next/crew/all-hands'); await want('a crew of 25', has(/^all-hands[\s\S]*Who’s in it/));
    await want('others’ crews are a few names and a number', has(/also in [\w-]+, [\w-]+, [\w-]+ and \d+ more/, '.people'));
    const within = () => p.evaluate(() => { const h = innerHeight, box = (q) => document.querySelector(q).getBoundingClientRect(), s = document.querySelector('.issue .scroll'); s.scrollTop = s.scrollHeight; return ['.panel', '.side .foot:last-child', '.about-one'].filter((q) => box(q).bottom > h).join(' '); });
    await want('the page ends within the window, scrolled down, and the menu’s buttons are there', async () => (await within()) === '' || within());
    await want('the last crew can be reached in the menu', async () => p.evaluate(() => { const all = document.querySelectorAll('.side .crew'), e = all[all.length - 1]; e.focus(); const r = e.getBoundingClientRect(); return r.bottom <= innerHeight || String(r.bottom); }));
    await shot('crew-many');
    await go('/next/crew/shift-9'); await want('the open crew is in sight in the menu', async () => p.evaluate(() => { const r = document.querySelector('.side .crew[aria-current]').getBoundingClientRect(), b = document.querySelector('.places').getBoundingClientRect(); return r.top >= b.top && r.bottom <= b.bottom + 1 || `${r.top} ${r.bottom} ${b.bottom}`; }));
    await go('/next/crew/nobody'); await want('one that isn’t there', has(/There is no crew called nobody/, '.empty'));
    await go('/next/crew/deliveries'); await want('by its address', has(/^deliveries[\s\S]*Sign every delivery/)); await press('Escape'); await want('there’s a way out', async () => p.url().endsWith('/next') || p.url());
    await go('/next/crew/deliveries'); await p.setViewportSize({ width: 820, height: 900 }); await wait(200);
    await want('nothing sticks out when it’s narrow', async () => await p.evaluate(() => { const s = document.querySelector('.issue .scroll'); return s.scrollWidth <= s.clientWidth; }) || 'it does'); await shot('crew-narrow');
    await p.setViewportSize({ width: 390, height: 800 }); await wait(200);
    await want('nor on a phone’s width with the menu open', async () => await p.evaluate(() => [...document.querySelectorAll('.goal .kid')].every((k) => k.scrollWidth <= k.clientWidth + 1 && k.scrollHeight <= k.clientHeight + 1 && k.querySelector('.note, .title').clientWidth > 40 && k.querySelector('.title').clientWidth > 40)) || 'it does'); await shot('crew-phone');
} catch (e) { bad++; console.log('BAD ', e.message); }
clearTimeout(late); await browser.close(); console.log(bad ? `${bad} BAD` : 'all ok'); process.exit(bad ? 1 : 0);
