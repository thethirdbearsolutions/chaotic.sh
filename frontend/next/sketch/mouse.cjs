/** By mouse alone: what slides under the pointer is never what you change. `npm run sketch:open` first. */
const { chromium } = require('playwright');
(async () => {
    const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1440, height: 900 } }); p.setDefaultTimeout(4000);
    const of = (k) => p.evaluate((key) => { const i = [...window.chaotic.data.issues.values()].find((x) => x.identifier === key); return `${i.status}/${i.priority}`; }, k), bad = [];
    const is = (what, got, want) => { console.log(got === want ? 'yes' : 'NO ', what, got === want ? '' : `${got}, not ${want}`); if (got !== want) bad.push(what); };
    await p.goto(process.env.BASE ?? 'http://127.0.0.1:24500'); await p.waitForSelector('.letter');
    await p.click('.side a[href$="/triage"]'); await p.click('.issue [data-prop=priority]'); await p.getByRole('option', { name: 'Medium' }).click(); await p.waitForTimeout(300);
    await p.getByRole('button', { name: /^Accept/ }).click(); await p.waitForTimeout(300);
    is('accepts the ticket you were looking at', await of('SHOP-407'), 'todo/medium'); is('and not the next', await of('SHOP-408'), 'backlog/no_priority');
    await p.getByRole('button', { name: /^Undo/ }).click(); await p.waitForTimeout(300); await p.getByRole('button', { name: /^Undo the one before/ }).click(); await p.waitForTimeout(300);
    is('undoes both, one after the other', await of('SHOP-407'), 'backlog/no_priority');
    await b.close(); process.exit(bad.length ? 1 : 0);
})();
