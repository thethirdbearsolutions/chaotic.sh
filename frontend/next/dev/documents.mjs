/** Reading a document and answering in it, checked against a freshly seeded server: node next/dev/documents.mjs seed.json [shots-dir] */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const seed = JSON.parse(readFileSync(process.argv[2], 'utf8')), base = process.env.BASE ?? 'http://127.0.0.1:24399', shots = process.argv[3];
const call = async (method, path, body, who = 'ada') => { const r = await fetch(`${base}/api${path}`, { method, headers: { Authorization: `Bearer ${seed.tok[who]}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) }); if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${await r.text()}`); return r.status === 204 ? null : r.json(); };
const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: shots ? 2 : 1 });
await ctx.addInitScript((t) => localStorage.setItem('chaotic_token', t), seed.tok.ada);
const p = await ctx.newPage(); let bad = 0;
p.on('pageerror', (e) => { bad++; console.log('page error', e.message); });
const want = async (what, f, tries = 20) => { let got; for (let n = 0; n < tries; n++) { try { got = await f(); } catch (e) { got = e.message; } if (got === true) break; await p.waitForTimeout(200); } if (got !== true) bad++; console.log(got === true ? 'ok  ' : 'BAD ', what, got === true ? '' : JSON.stringify(got)); };
const is = (got, wanted) => JSON.stringify(got) === JSON.stringify(wanted) || { got, wanted };
const press = async (...ks) => { for (const k of ks) { await p.keyboard.press(k); await p.waitForTimeout(80); } };
const at = () => new URL(p.url()).pathname, top = () => p.evaluate(() => Math.round(document.querySelector('.issue .scroll').scrollTop));
const near = async (n) => { const t = await top(); return Math.abs(t - n) < 3 || { top: t, wanted: n }; };
const picture = async (name) => { if (shots) for (const scheme of ['light', 'dark']) { await p.evaluate((s) => { document.documentElement.dataset.theme = s; }, scheme); await p.waitForTimeout(300); await p.screenshot({ path: `${shots}/documents-${name}-${scheme}.png` }); } };
const team = (await call('GET', '/teams'))[0].id;

const other = await call('POST', `/teams/${team}/documents`, { title: 'How we name things', icon: '🏷️', content: 'Say what it is, not how it works.' }, 'bob');
const key = await call('POST', `/projects/${seed.project}/issues`, { title: 'Move the export to the job queue', status: 'todo' });
const plan = await call('POST', `/teams/${team}/documents`, { title: 'Release plan for the spring', icon: '🌱', project_id: seed.project, content: `# Release plan for the spring

We ship **twice** this spring, and each time only what has been in daily use for a week. The work is under ${key.identifier}, and names follow [How we name things](/document/${other.id}). Jump to [who decides](#who-decides).

## What goes in

- Exports that finish, whatever their size
- Sign-ins that last through a key change
  - with a day of overlap
- One place to see what was billed

| Release | Freeze | Out |
|---|---|---|
| First | 2 March | 9 March |
| Second | 13 April | 20 April |

## What stays out

Anything nobody has used for a week. It costs more to take back than to wait.

> We said this last time as well, and then let one thing through.

\`\`\`sh
just release --dry-run
\`\`\`

${'### A detail\n\nEverybody who is on call reads this part before the freeze, and says so on the ticket. If something here is wrong, change it.\n\n'.repeat(8)}## Who decides

Ada, until the first freeze. After that whoever is on call.` }, 'bob');
await call('POST', `/documents/${plan.id}/issues/${key.id}`);
await call('POST', `/documents/${plan.id}/comments`, { content: 'Is a week enough for the exports?' }, 'alice');
const t = await call('POST', `/projects/${seed.project}/issues`, { title: 'Prepare the first release', status: 'todo', description: `${'Before that, a good deal of text to scroll past.\n\n'.repeat(40)}The plan is in [Release plan](/document/${plan.id}).` });
await call('POST', `/issues/${t.id}/comments`, { content: `I’d start from [the plan](${base}/document/${plan.id}), then ${key.identifier}.` }, 'bob');

await p.goto(`${base}/next/issue/${t.identifier}`); await p.waitForSelector('.comment a');
await p.locator('.comment a', { hasText: 'the plan' }).scrollIntoViewIfNeeded(); const down = await top();
await want('the ticket is long enough to have scrolled', async () => down > 300 || down);
await p.locator('.comment a', { hasText: 'the plan' }).click();
await want('a link in a comment opens the document here', async () => is([at(), ctx.pages().length], [`/next/document/${plan.id}`, 1]));
await want('its title is there once', async () => is(await p.locator('.page h1').allInnerTexts(), ['🌱 Release plan for the spring']));
await want('from the top', () => near(0));
await want('with its table, its ticket and what was said', async () => is([await p.locator('.paper td').count(), await p.locator('.kid .key').allInnerTexts(), await p.locator('.comment .prose').allInnerTexts()], [6, [key.identifier], ['Is a week enough for the exports?']]));
await want('the tab is named after it', async () => is(await p.title(), 'Release plan for the spring'));
await picture('page');
await press('Escape');
await want('Escape goes back to the ticket', async () => is(at(), `/next/issue/${t.identifier}`));
await want('as far down as you were', () => near(down));
await p.goForward().catch(() => {}); await p.locator('.comment a', { hasText: 'the plan' }).click(); await p.waitForSelector('.paper');
await p.goBack(); await want('and so does the browser’s Back', async () => at() === `/next/issue/${t.identifier}` ? near(down) : at());

// The rich editor's own link, and what the keys do.
await p.locator('.description a').click(); await want('a link in a description opens it too', async () => is([at(), ctx.pages().length], [`/next/document/${plan.id}`, 1]));
await press('ArrowDown', 'ArrowDown', 'j'); await want('the arrows and J scroll', () => near(240));
await press('s', 'a', 'x', '1', 'Enter'); await want('a key that’s for tickets does nothing', async () => is([await p.locator('.menu').count(), at()], [0, `/next/document/${plan.id}`]));
await p.locator('.paper a[href="#who-decides"]').click(); await want('a link to a part of it goes there', async () => p.locator('.paper h2', { hasText: 'Who decides' }).evaluate((h) => { const r = h.getBoundingClientRect(); return (r.top > 0 && r.top < innerHeight) || r.top; }));
await p.locator('.contents button', { hasText: 'What stays out' }).click(); await want('and so do the contents', async () => p.locator('.paper h2', { hasText: 'What stays out' }).evaluate((h) => { const r = h.getBoundingClientRect(); return (r.top > 40 && r.top < 200) || r.top; }));

// Further in, and out again, not round in a circle.
await p.locator('.kid').scrollIntoViewIfNeeded(); await p.waitForTimeout(200); const read = await top();
await p.locator('.kid').click(); await want('its ticket opens', async () => is(at(), `/next/issue/${key.identifier}`));
await press('Escape'); await want('and Escape comes back to the same place in the document', async () => at() === `/next/document/${plan.id}` ? near(read) : at());
const before = await call('GET', `/issues/${key.id}`); await press('i', 's', '5', '1'); await p.waitForTimeout(500);
await want('no key there changes the ticket you came back from', async () => { const now = await call('GET', `/issues/${key.id}`); return is([at() === `/next/document/${plan.id}` || at(), now.assignee_id, now.status, now.updated_at], [true, before.assignee_id, before.status, before.updated_at]); });
await p.reload(); await p.waitForSelector('.paper'); await want('after a reload it still says where you came from', async () => is(await p.locator('.crumb').first().innerText(), t.identifier)); await p.locator('.kid').scrollIntoViewIfNeeded();
await p.locator('.paper a', { hasText: 'How we name things' }).click(); await want('a document in a document', async () => is(await p.locator('.page h1').innerText(), '🏷️ How we name things'));
await press('Escape'); await want('back to the first', async () => is(at(), `/next/document/${plan.id}`));
await press('Escape'); await want('back to the ticket', async () => is(at(), `/next/issue/${t.identifier}`));
await press('Escape'); await want('and out to the list', async () => is(/active$/.test(at()), true));

// Saying something.
await p.goto(`${base}/next/document/${plan.id}`); await p.waitForSelector('.paper'); await press('r');
await p.keyboard.type('A week is enough for the small ones'); await p.waitForTimeout(300);
await p.reload(); await p.waitForSelector('.paper'); await want('what you’re writing survives a reload', async () => is(await p.locator('.reply .prose').innerText(), 'A week is enough for the small ones'));
await press('r'); await p.keyboard.type('.'); await press('Control+Enter');
await want('your comment is there at once', async () => is(await p.locator('.comment .prose').last().innerText(), 'A week is enough for the small ones.'));
await want('and on the server', async () => is((await call('GET', `/documents/${plan.id}/comments`)).map((c) => c.content), ['Is a week enough for the exports?', 'A week is enough for the small ones.']));
await want('once on the page', async () => is([await p.locator('.comment').count(), await p.locator('.comment[data-unsent]').count()], [2, 0]));
await press('r'); await p.keyboard.type('Not this'); await press('Control+Enter'); await want('another', async () => is((await call('GET', `/documents/${plan.id}/comments`)).length, 3)); 
await p.evaluate(() => { document.querySelector('.paper').dataset.same = 'yes'; }); await press('Control+z');
await want('can be taken back', async () => is([await p.locator('.comment').count(), (await call('GET', `/documents/${plan.id}/comments`)).length], [2, 2]));
await want('its words are in the box again', async () => is(await p.locator('.reply .prose').innerText(), 'Not this'));
await want('and the document itself was left alone, so you keep your place', async () => is(await p.locator('.paper').getAttribute('data-same'), 'yes'));
await press('r'); await press('Control+a'); await press('Backspace'); await want('the box is empty', async () => is((await p.locator('.reply .prose').innerText()).trim(), '')); await p.evaluate(() => document.activeElement.blur());
await call('POST', `/documents/${plan.id}/comments`, { content: 'Then let’s say so in it.' }, 'bob'); await want('what others say comes in by itself', async () => is(await p.locator('.comment').count(), 3));
await call('PATCH', `/documents/${plan.id}`, { content: 'Shorter now.' }, 'bob'); await want('and what they change', async () => is(await p.locator('.paper').innerText(), 'Shorter now.'));
await picture('comments');

// An older answer, held up on its way, doesn't replace a newer one.
let held = null; await p.route(`**/api/documents/${plan.id}/comments*`, async (r) => { if (r.request().method() !== 'GET' || held) return r.continue(); const old = await r.fetch(); held = () => r.fulfill({ response: old }); });
await call('PATCH', `/documents/${plan.id}`, { content: 'The third.' }, 'bob'); await want('one answer is held up', async () => !!held);
await call('PATCH', `/documents/${plan.id}`, { content: 'The fourth.' }, 'bob'); await want('the next is shown', async () => is(await p.locator('.paper').innerText(), 'The fourth.'));
await held(); await p.waitForTimeout(500); await want('and stays when the older one comes', async () => is(await p.locator('.paper').innerText(), 'The fourth.')); await p.unrouteAll();

// Refused, and put back to be changed.
await p.route(`**/api/documents/${plan.id}/comments`, (r) => r.request().method() === 'POST' ? r.fulfill({ status: 422, contentType: 'application/json', body: '{"detail":"Not like this"}' }) : r.continue());
await press('r'); await p.keyboard.type('Said wrongly'); await press('Control+Enter'); await p.waitForSelector('.kept'); await p.unrouteAll();
await press('r'); await p.keyboard.type('Begun since'); await p.waitForTimeout(300); await p.locator('.kept button', { hasText: 'Edit' }).click();
await want('Edit puts a refused comment before what you’ve begun', async () => is([await p.locator('.reply .prose p').allInnerTexts(), await p.locator('.kept').count()], [['Said wrongly', 'Begun since'], 0]));
await p.locator('.reply .prose').click(); await press('Control+a', 'Delete', 'Escape');

// Links to a part of it, from elsewhere.
const long = await call('POST', `/teams/${team}/documents`, { title: 'QA', content: `# QA\n\n## Notes\n\n${'One line.\n\n'.repeat(60)}## Notes\n\nThe second.\n\n${'One line.\n\n'.repeat(60)}#### Small print\n\n| ${'Responsible | '.repeat(14)}\n|${'---|'.repeat(14)}\n| ${'Somebody | '.repeat(14)}` }, 'bob');
const from = await call('POST', `/teams/${team}/documents`, { title: 'Where to look', content: `[second](/document/${long.id}#notes-1), [small](/document/${long.id}#small-print), [top](/document/${long.id}#qa)` }, 'bob');
for (const [link, heading] of [['second', 1], ['small', 2]]) { await p.goto(`${base}/next/document/${from.id}`); await p.locator('.paper a', { hasText: link }).click(); await want(`a link to a part of another document goes there: ${link}`, async () => p.locator('.paper :is(h2, h4)').nth(heading).evaluate((h) => { const r = h.getBoundingClientRect(); return (r.top > 0 && r.top < innerHeight) || r.top; })); }
await want('a wide table scrolls, and its words stay whole', async () => is(await p.locator('.paper table').evaluate((x) => [x.scrollWidth > x.clientWidth, Math.round(x.querySelector('th').getBoundingClientRect().height) < 40]), [true, true]));
await press('g', 'o'); await p.keyboard.type('qa'); await want('two letters are enough to find one', async () => (await p.locator('.menu .item .label').allInnerTexts()).includes('QA')); await press('Escape');

// Told about it on the desk.
await call('POST', `/documents/${other.id}/comments`, { content: '@ada can you say whether this holds for the API too?' }, 'bob');
await p.goto(`${base}/next`); await p.waitForSelector('.letter'); const line = p.locator('.letter', { hasText: 'How we name things' });
await want('a mention on a document is on the desk', async () => is(await line.count(), 1)); await line.click();
await want('with the words', async () => /whether this holds/.test(await p.locator('.decide').innerText())); await picture('desk');
await press('Enter'); await want('Enter opens it', async () => is(at(), `/next/document/${other.id}`));
await p.waitForSelector('.reply'); await press('r'); await p.keyboard.type('It does.'); await press('Control+Enter', 'Escape');
await want('answered, it leaves the desk', async () => is([at(), await line.count()], ['/next', 0]));

// Finding one.
await press('g', 'o'); await want('G O lists those changed last', async () => is((await p.locator('.menu .item .label').allInnerTexts()).slice(0, 2).sort(), ['QA', 'Where to look']));
await p.keyboard.type('spring release'); await want('words in any order find one', async () => is(await p.locator('.menu .item .label').allInnerTexts(), ['Release plan for the spring'])); await picture('find');
await press('Enter'); await want('and Enter opens it', async () => is(at(), `/next/document/${plan.id}`)); await press('Escape'); await want('and Escape is where you were', async () => is(at(), '/next'));
await press('/'); await p.keyboard.type('spring release'); await want('the search for tickets has it as well', async () => p.locator('.menu .item', { hasText: 'Release plan for the spring' }).count().then((n) => is(n, 1))); await press('Escape');

// Not there.
await p.goto(`${base}/next/document/00000000-0000-0000-0000-000000000000`); await want('one that isn’t there says so', async () => /There is no document here/.test(await p.locator('.empty').innerText()));
await p.goto(`${base}/next/document/${plan.id}`); await p.waitForSelector('.paper'); await press('r'); await p.keyboard.type('Half a thought'); await p.waitForTimeout(300);
await call('DELETE', `/documents/${plan.id}`, undefined, 'bob'); await want('deleted while you write on it, your words are still there', async () => /Half a thought/.test(await p.locator('.kept').innerText()));
await browser.close(); process.exit(bad ? 1 : 0);
