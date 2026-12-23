// A real browser one reader drives from the shell, counting everything they do.
//   node drive.mjs PORT URL OUT_DIR [dark|light]     (keep running)
// The reader's side is `b`. Every key, typed character and click is one step.
import { createServer } from 'node:http';
import { appendFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [port, url, out, scheme = 'dark'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: scheme })).newPage();
let job = 0, shot = 0;
const log = (o) => appendFileSync(`${out}/log.jsonl`, JSON.stringify({ t: Date.now(), job, ...o }) + '\n');
page.on('pageerror', (e) => log({ do: 'pageerror', text: String(e).slice(0, 300) }));
page.on('dialog', (d) => { log({ do: 'dialog', text: d.message() }); d.accept(); });
await page.goto(url);
const settle = () => page.waitForTimeout(350);
const acts = {
  async press(...keys) { for (const k of keys) { await page.keyboard.press(k); log({ do: 'key', key: k, n: 1 }); await page.waitForTimeout(60); } },
  async type(...words) { const s = words.join(' '); await page.keyboard.type(s, { delay: 15 }); log({ do: 'type', text: s, n: s.length }); },
  async click(x, y, mod) { await page.mouse.click(+x, +y, mod ? { modifiers: [mod] } : {}); log({ do: 'click', x, y, n: 1 }); },
  async hover(x, y) { await page.mouse.move(+x, +y); log({ do: 'hover', n: 0 }); },
  async scroll(x, y, dy) { await page.mouse.move(+x, +y); await page.mouse.wheel(0, +dy); log({ do: 'scroll', n: 1 }); },
  async look() { },
  async job(n) { job = +n; log({ do: 'start' }); },
  async wonder(...w) { log({ do: 'wonder', text: w.join(' ') }); },
  async done(...w) { log({ do: 'done', text: w.join(' ') }); },
  async stuck(...w) { log({ do: 'stuck', text: w.join(' ') }); },
};
createServer((req, res) => {
  let body = ''; req.on('data', (d) => (body += d)); req.on('end', async () => {
    try {
      const [cmd, ...args] = JSON.parse(body);
      if (!acts[cmd]) throw new Error(`unknown: ${cmd}`);
      await acts[cmd](...args);
      if (['job', 'wonder', 'done', 'stuck'].includes(cmd)) return res.end('ok');
      await settle();
      const file = `${out}/${String(++shot).padStart(3, '0')}.png`;
      await page.screenshot({ path: file }); res.end(file);
    } catch (e) { res.end(`error: ${e.message.slice(0, 300)}`); }
  });
}).listen(+port, '127.0.0.1', () => console.log('driving'));
