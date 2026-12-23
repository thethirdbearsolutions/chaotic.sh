// The same three jobs in every app, at the same typing speed, filmed.
//   RUN=f1 node film.mjs APP PORT OUT_DIR
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [app, port, out] = process.argv.slice(2);
const T = JSON.parse(readFileSync(`${process.env.W ?? "/workspace/w"}/runs/${process.env.RUN}/truth.json`)), root = `http://127.0.0.1:${port}`;
const R = {
  main: { size: 1, name: "Today's app", start: ['/', `/issues?project=${T.projects.SHOP}`, `/issues?project=${T.projects.SHOP}`],
    say: ['', "there's no way to change them together", "nothing undoes it: put back by hand"],
    jobs: [['g', 'w', '~', 'Enter', '~', 'Tab', 'Tab', 'Enter', '~', '~', 'Enter', '~', 'Tab', 'Tab', 'Tab', 'Tab', 'Enter', '~', '"Please test it on a slow connection', 'Tab', 'Enter'],
      ['/', '"gift card', '~', '~', 'Escape', ...Array(6).fill(['j', 'a', '"Bo', 'ArrowDown', 'ArrowDown', 'Enter', '~', 'p', '2', '~']).flat()],
      ['/', '"holiday banner', '~', '~', 'Escape', 'j', 'Enter', '~', '~', '~', 's', '6', '~', '~', '~', 's', '2']] },
  plumb: { name: 'Plumb', start: ['/next/inbox', '/next/SHOP/backlog', '/next/SHOP/active'], say: ['', '', ''],
    jobs: [['1', '~', '2', '"Please test it on a slow connection', 'Control+Enter'], ['Shift+V', '"Newest', 'Enter', '~', '/', '"gift', '~', 'Enter', '~', 'Escape', 'x', ...[2, 3, 3, 3, 3].flatMap((n) => [...Array(n).fill('j'), 'x']), 'a', '"Bo', 'Enter', 'p', '2'],
      ['/', '"holiday banner', '~', 'Enter', '~', 's', '6', '~', '~', 'Control+z']] },
  sill: { name: 'Sill', start: ['/next', '/next/shop', '/next/shop'], say: ['', '', ''],
    jobs: [['k', 'j', 'j', 'j', 'y', '~', 'k', 'k', 'n', '"Please test it on a slow connection', 'Control+Enter'], ['/', '"gift', 'Enter', 'Control+a', 'a', '8', 'p', '2'],
      ['Control+k', '"holiday banner', '~', 'Enter', '~', 's', '6', '~', '~', 'z']] },
  stride: { name: 'Stride', start: ['/next', '/next/issues', '/next/issues'], say: ['', '', ''],
    jobs: [['y', '~', 'n', '"Please test it on a slow connection', 'Control+Enter'], ['/', '"gift', '~', 'Enter', ...Array(5).fill('Shift+ArrowDown'), 'Space', '"bo high', 'Enter'], ['/', '"banner', '~', 'Enter', '~', 's', '6', '~', '~', 'z']] },
}[app];
const br = await chromium.launch(), marks = [];
const size = { width: 1440, height: 900 };
const ctx = await br.newContext({ viewport: size, colorScheme: 'dark', recordVideo: { dir: out, size } });
await ctx.addInitScript((t) => localStorage.setItem('chaotic_token', t), T.token.Ada);
const page = await ctx.newPage(), t0 = Date.now(), now = () => (Date.now() - t0) / 1000;
for (const [n, keys] of R.jobs.entries()) {
  await page.goto(root + R.start[n]); await page.waitForTimeout(2500);
  const m = { from: now(), steps: 0 };
  for (const k of keys) {
    if (k === '~') await page.waitForTimeout(450);
    else if (k[0] === '!') { await page.goto(root + k.slice(1)); await page.waitForTimeout(1200); }
    else if (k[0] === '"') { await page.keyboard.type(k.slice(1), { delay: 28 }); m.steps += k.length - 1; await page.waitForTimeout(350); }
    else { await page.keyboard.press(k); m.steps += 1; await page.waitForTimeout(260); }
  }
  await page.waitForTimeout(1300); m.to = now(); marks.push(m); await page.screenshot({ path: `${out}/${app}-job${n + 1}.png` });
  await page.waitForTimeout(app === 'main' ? 300 : 10500); // let anything held back go to the server
}
await ctx.close(); await br.close();
const { readdirSync, renameSync } = await import('node:fs');
renameSync(`${out}/${readdirSync(out).find((f) => f.endsWith('.webm') && !/^(main|plumb|sill|stride)\./.test(f))}`, `${out}/${app}.webm`);
writeFileSync(`${out}/${app}.json`, JSON.stringify({ name: R.name, say: R.say, marks }));
