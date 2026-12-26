// The castle in both styles, the same views side by side, for Ed to compare, and what each picture took:
//   node test/browser/styles.ts <folder for pictures> [phone]
// An instrument: it asserts nothing but that the page draws. With `switch` in place of `phone`, it is a check instead:
// that the cog's Style choice changes the style and the device remembers it.
//   node test/browser/styles.ts - switch
// Not run by CI; it needs a global Playwright, as `iphone.ts` does. `VIEWS`, `SEEDS` and `SKIES` choose what is drawn.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const [folder, device = 'computer'] = process.argv.slice(2);
const outDir = mkdtempSync(join(tmpdir(), 'castle-styles-'));
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4396, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const isPhone = device === 'phone';

if (device === 'switch') {
  const context = await browser.newContext({ viewport: { width: 1024, height: 600 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  const chosen = () => page.evaluate(() => document.querySelector<HTMLInputElement>('#style-choice input:checked')?.value);
  const drawn = () => page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.player, null, { timeout: 600_000 });
  await page.goto('http://localhost:4396/castle/?seed=12&floors=2&paths=1&rooms=1');
  await drawn();
  assert.equal(await chosen(), 'before');
  for (const [style, words] of [['painterly', 'Painterly'], ['before', 'As before']]) {
    await page.click('#cog');
    await Promise.all([page.waitForURL(/./, { waitUntil: 'load' }), page.getByLabel(words).click()]);
    await drawn();
    assert.equal(await chosen(), style);
    assert.equal(await page.evaluate(() => localStorage.getItem('castle style')), style);
    // The same castle, and no style in its address, which would outrank the device's choice.
    assert.match(page.url(), /seed=12/);
    assert.doesNotMatch(page.url(), /style=/);
    await page.reload();
    await drawn();
    assert.equal(await chosen(), style, 'remembered after a reload');
    console.log(`ok  the cog chooses ${style}, and it is remembered`);
  }
  // The address outranks the device's choice.
  await page.goto('http://localhost:4396/castle/?seed=12&floors=2&paths=1&rooms=1&style=painterly');
  await drawn();
  assert.equal(await chosen(), 'painterly');
  console.log('ok  ?style=painterly outranks the device');
  await browser.close();
  server.httpServer.close();
  process.exit(0);
}
const SEEDS = (process.env.SEEDS ?? '12').split(',');
const SKIES = (process.env.SKIES ?? '').split(',');

for (const seed of SEEDS) for (const sky of SKIES) for (const style of ['before', 'painterly']) {
  const context = await browser.newContext(isPhone
    ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' }
    : { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage();
  page.on('pageerror', (error: Error) => console.log('page error', error.message));
  const began = Date.now();
  await page.goto(`http://localhost:4396/castle/?seed=${seed}${sky ? `&${sky}` : ''}&style=${style}`);
  await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.furnished, null, { timeout: 600_000 });
  const loaded = (Date.now() - began) / 1000;
  const made = await page.getAttribute('#view', 'data-made');
  const name = `${seed}${sky ? `-${sky.replace(/[&=]/g, '')}` : ''}`;
  const views: Record<string, string> = JSON.parse(process.env.VIEWS ?? '{"start":""}');
  for (const [view, where] of Object.entries(views)) {
    if (where) await page.evaluate((at: number[]) => (window as never as { castleChecks: { lookFrom(...a: number[]): void } }).castleChecks.lookFrom(...at), where.split(' ').map(Number));
    // Pictures until the frame has settled, then the time of each.
    const took = await page.evaluate(() => new Promise<number>((resolve) => {
      const times: number[] = [];
      let last = performance.now();
      const tick = (now: number) => {
        times.push(now - last);
        last = now;
        if (times.length < 30) requestAnimationFrame(tick);
        else resolve(times.slice(10).sort((a, b) => a - b)[10]);
      };
      requestAnimationFrame(tick);
    }));
    await page.screenshot({ path: join(folder, `${name}-${view}-${style}.jpg`), type: 'jpeg', quality: 88 });
    console.log(JSON.stringify({ seed, sky, style, view, loadedSeconds: loaded, madeMs: Number(made), medianFrameMs: Math.round(took) }));
  }
  await context.close();
}
await browser.close();
server.httpServer.close();
