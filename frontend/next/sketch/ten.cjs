/**
 * The ten jobs by keyboard on the sketch (`npm run sketch:open` first): does
 * each, checks it in the page, and counts the keys, typed words apart.
 *   node sketch/ten.cjs [folder for a film]
 */
const { chromium } = require('playwright');
const film = process.argv[2], base = process.env.BASE ?? 'http://127.0.0.1:24500';
(async () => {
    const browser = await chromium.launch(), size = { width: 1440, height: 900 };
    const ctx = await browser.newContext({ viewport: size, ...(film ? { recordVideo: { dir: film, size } } : {}) }), p = await ctx.newPage(), errors = [];
    p.on('pageerror', (e) => errors.push(e.message)); p.setDefaultTimeout(4000);
    let keys = 0, chars = 0, name = '', n = 0;
    const wait = (ms) => p.waitForTimeout(ms), cap = (t) => film && p.evaluate((x) => { let el = document.getElementById('cap'); if (!el) { el = document.createElement('div'); el.id = 'cap'; el.style.cssText = 'position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:999;font:600 14px Inter Variable;color:#fff;background:#2a5fd0;padding:7px 14px;border-radius:8px;pointer-events:none'; document.body.append(el); } el.textContent = x; }, t);
    const press = async (...ks) => { for (const k of ks) { keys++; await cap(`${n}. ${name}    ${k.replace('Control', 'Ctrl').replace('Arrow', '')}`); await p.keyboard.press(k); await wait(film ? 650 : 60); } };
    const type = async (t) => { chars += t.length; await cap(`${n}. ${name}    typing`); await p.keyboard.type(t, { delay: film ? 35 : 0 }); await wait(film ? 700 : 80); };
    const of = (key) => p.evaluate((k) => { const d = window.chaotic.data, i = [...d.issues.values()].find((x) => x.identifier === k || x.title === k); return i && { key: i.identifier, status: i.status, priority: i.priority, who: d.known.get(i.assignee_id)?.name ?? null, kind: i.issue_type, epic: d.issues.get(i.parent_id)?.title ?? null, labels: i.labels.map((l) => l.name) }; }, key);
    const front = () => p.evaluate(() => document.querySelector('.issue textarea.name')?.value), focus = () => p.evaluate(() => document.querySelector('[data-focus]')?.dataset.id), path = () => p.evaluate(() => window.chaotic.screen.path);
    /** Down or up to a ticket on the desk. The arrows are counted. */
    const to = async (key) => { for (let i = 0; i < 9; i++) { const d = await p.evaluate((k) => { const all = [...document.querySelectorAll('.letter')], want = window.chaotic.data.desk.findIndex((l) => l.issue?.identifier === k); return want - all.findIndex((x) => x.dataset.focus); }, key); if (!d) return; await press(d > 0 ? 'ArrowDown' : 'ArrowUp'); } };
    const waits = (key) => p.evaluate((k) => { const d = window.chaotic.data, i = [...d.issues.values()].find((x) => x.identifier === k); return !!d.approvals.get(i.id)?.length; }, key);
    const rows = [], job = async (title, run, check) => { n++; name = title; keys = chars = 0; await cap(`${n}. ${title}`); await wait(film ? 1300 : 0); let ok; try { await run(); await wait(film ? 1200 : 300); ok = await check(); } catch (e) { ok = e.message.slice(0, 160); } rows.push([keys, chars, title, ok === true ? 'yes' : `NO ${JSON.stringify(ok)}`]); };
    await p.goto(base); await p.waitForSelector('.letter'); await wait(900);
    await job('What needs me', async () => {}, async () => (await p.locator('.letter').count()) > 3);
    await job('Approve one', async () => { await to('SHOP-386'); await press('y'); }, async () => !(await waits('SHOP-386')));
    await job('Send one back, saying why', async () => { await to('SHOP-385'); await press('n'); await type('Show the tax rate as well, please.'); await press('Control+Enter'); }, async () => !(await waits('SHOP-385')));
    await job('Answer a question and hand it back', async () => { await to('SHOP-387'); await press('r'); await type('The one the customer paid in.'); await press('Control+Shift+Enter'); }, async () => (await of('SHOP-387')).who === 'Heron' || of('SHOP-387'));
    await job('Find one you half remember', async () => { await press('/'); await type('payments ireland'); await press('Enter'); }, async () => (await front()) === 'Card payments fail for some customers in Ireland' || front());
    await job('File one, with everything', async () => { await press('c'); await type('Refund emails show the wrong total'); await press('Control+k'); await type('high bug finch in receipts'); await press('Control+Enter'); }, async () => { const i = await of('Refund emails show the wrong total'); return (i?.priority === 'high' && i.kind === 'bug' && i.who === 'Finch' && i.epic === 'Receipts people can use') || i; });
    let ten;
    await job('Sort four new ones', async () => { await press('4'); ten = await p.evaluate(() => [...document.querySelectorAll('.row')].slice(0, 4).map((r) => window.chaotic.data.issues.get(r.dataset.id).identifier));
        await press(' '); await type('todo high finch'); await press('Enter', ' '); await type('todo bo'); await press('Enter', 'y'); await wait(350); await press('n'); },
        async () => { const s = (await Promise.all(ten.map(of))).map((i) => `${i.status}/${i.priority}/${i.who}`).join(' '); return s === 'todo/high/Finch todo/no_priority/Bo todo/no_priority/null canceled/no_priority/null' || s; });
    let four;
    await job('Change four at once', async () => { await press('g', 'b', 'x', 'Shift+ArrowDown', 'Shift+ArrowDown', 'Shift+ArrowDown'); four = await p.evaluate(() => [...document.querySelectorAll('[data-picked]')].map((r) => window.chaotic.data.issues.get(r.dataset.id).identifier)); await press(' '); await type('low bo speed'); await press('Enter'); },
        async () => { const s = await Promise.all(four.map(of)); return (s.length === 4 && s.every((i) => i.priority === 'low' && i.who === 'Bo' && i.labels.includes('speed'))) || s; });
    await job('Undo it', async () => { await press('z'); }, async () => !(await Promise.all(four.map(of))).every((i) => i.priority === 'low' && i.who === 'Bo'));
    let was;
    await job('Read one, the next, and come back', async () => { await press('Escape', '5', 'ArrowDown'); keys = 0; was = await focus(); await press('Enter', 'j', 'k', 'Escape'); }, async () => (await focus()) === was || [was, await focus(), await path()]);
    await job('How is the sprint', async () => { await press('6'); await wait(film ? 1500 : 0); }, async () => (await path()).endsWith('/sprint'));
    for (const [k, c, t, ok] of rows) console.log(`${String(k).padStart(3)} keys ${String(c).padStart(3)} typed  ${t}  ${ok}`);
    if (errors.length) console.log('page errors:', errors);
    await ctx.close(); await browser.close(); process.exit(rows.some((r) => r[3] !== 'yes') || errors.length ? 1 : 0);
})();
