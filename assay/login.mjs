import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const br = await chromium.launch();
await Promise.all([['a', 26011, '/'], ['b', 26021, '/next'], ['c', 26031, '/next'], ['d', 26041, '/next']].map(async ([n, p, path]) => {
  const page = await (await br.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' })).newPage();
  page.on('pageerror', e => console.log(n, 'ERR', String(e).slice(0, 200)));
  await page.goto(`http://127.0.0.1:${p}${path}`);
  await page.locator('input[type=email]:visible').first().fill('ada@example.com');
  await page.locator('input[type=password]:visible').first().fill('demo-password-1');
  await page.keyboard.press('Enter'); await page.waitForTimeout(3500);
  await page.screenshot({ path: `/workspace/w/runs/first-${n}.png` });
}));
await br.close();
