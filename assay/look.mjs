// The same four screens of one app, dark and light, at the same size.
//   RUN=a9 node look.mjs APP PORT OUT_DIR LETTER     (LETTER keeps names out of the picture)
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [app, port, out, letter] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const T = JSON.parse(readFileSync(`${process.env.W ?? "/workspace/w"}/runs/${process.env.RUN}/truth.json`)), root = `http://127.0.0.1:${port}`;
const one = Object.keys(T.doing)[1];
const at = { main: ['/inbox', `/issues?project=${T.projects.SHOP}`, `/issue/${one}`], plumb: ['/next/inbox', '/next/SHOP/active', `/next/issue/${one}`], sill: ['/next', '/next/shop', `/next/issue/${one}`], stride: ['/next', '/next/issues', `/next/${one}`] }[app];
const br = await chromium.launch();
await Promise.all(['dark', 'light'].map(async (mode) => {
  const ctx = await br.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: mode, deviceScaleFactor: 1 });
  await ctx.addInitScript(([t, mode, shop]) => { localStorage.setItem('chaotic_token', t); for (const k of ['chaotic_theme', 'chaotic_next_theme', 'next_theme', 'theme']) localStorage.setItem(k, mode); if (!sessionStorage.ok) { sessionStorage.ok = 1; localStorage.setItem('chaotic_current_project', shop); } }, [T.token.Ada, mode, T.projects.SHOP]);
  const p = await ctx.newPage();
  for (const [n, path] of at.entries()) { await p.goto(root + path); await p.waitForTimeout(2500); if (n < 2) { await p.keyboard.press('ArrowDown'); await p.waitForTimeout(600); } await p.screenshot({ path: `${out}/${letter}-${mode}-${n + 1}.png` }); }
  await p.keyboard.press('Control+k'); await p.waitForTimeout(400); await p.keyboard.type('high'); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/${letter}-${mode}-4.png` });
}));
await br.close();
