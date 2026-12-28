// The tavern's page in the built site, on `vite preview`:
//   node test/browser/tavern.ts [folder for pictures, or -]
// It opens at a phone's size held sideways, on a phone whose own page is upright, and on a computer; draws without an error;
// draws the plan of the castle asked for; is not dark, nor all one colour; the candle goes out; and it says what a picture
// takes. The barn has Fox alone, and Mouse too after a win. In no tavern is there anybody but the crew: look at the pictures for that. GitHub runs it (docs/CHECKS.md); it needs a global Playwright, as `iphone.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2] === '-' ? undefined : process.argv[2];
const outDir = mkdtempSync(join(tmpdir(), 'castle-tavern-'));
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4389, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const step = (text: string) => console.log(`ok  ${text}`);

/** How light a part of the canvas is, on average, from 0 to 255, and how much that varies. */
const lightness = (page: any) => page.evaluate(() => {
  const view = document.querySelector<HTMLCanvasElement>('#view')!;
  (window as any).tavern.draw(0);
  const small = Object.assign(document.createElement('canvas'), { width: 64, height: 32 });
  const pen = small.getContext('2d')!;
  pen.drawImage(view, 0, 0, 64, 32);
  const { data } = pen.getImageData(0, 0, 64, 32);
  const lights = Array.from({ length: 64 * 32 }, (_, i) => (data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / 3);
  const mean = lights.reduce((sum, one) => sum + one, 0) / lights.length;
  return { mean, spread: Math.sqrt(lights.reduce((sum, one) => sum + (one - mean) ** 2, 0) / lights.length) };
}) as Promise<{ mean: number; spread: number }>;

const SCREENS = [
  { name: 'phone-sideways', viewport: { width: 844, height: 390 }, isPhone: true, asked: '' },
  { name: 'phone-upright', viewport: { width: 390, height: 844 }, isPhone: true, asked: '' },
  { name: 'computer', viewport: { width: 1440, height: 810 }, isPhone: false, asked: '' },
  { name: 'plan', viewport: { width: 844, height: 390 }, isPhone: true, asked: '&view=plan' },
  { name: 'fox', viewport: { width: 844, height: 390 }, isPhone: true, asked: '&view=fox' },
  { name: 'mouse', viewport: { width: 844, height: 390 }, isPhone: true, asked: '&view=mouse' },
  { name: 'bat', viewport: { width: 844, height: 390 }, isPhone: true, asked: '&view=bat' },
  { name: 'dachshund', viewport: { width: 844, height: 390 }, isPhone: true, asked: '&view=dachshund' },
  { name: 'barn', viewport: { width: 844, height: 390 }, isPhone: true, asked: '&castle=mousehold' },
  { name: 'barn-spoken-to-nobody', viewport: { width: 844, height: 390 }, isPhone: true, asked: '&castle=mousehold&view=bat&speaker=bat' },
  { name: 'barn-after-a-win', viewport: { width: 844, height: 390 }, isPhone: true, asked: '&castle=mousehold&back=Goblet,Candlestick' },
  { name: 'alehouse', viewport: { width: 844, height: 390 }, isPhone: true, asked: '&castle=belfry-crag' },
  { name: 'shepherds', viewport: { width: 844, height: 390 }, isPhone: true, asked: '&castle=houndsmoor' },
  { name: 'shepherds-after-a-win', viewport: { width: 844, height: 390 }, isPhone: true, asked: '&castle=houndsmoor&back=Goblet,Hunting cup' },
  { name: 'harbour', viewport: { width: 844, height: 390 }, isPhone: true, asked: '&castle=goosemere' },
  { name: 'harbour-after-a-win', viewport: { width: 844, height: 390 }, isPhone: true, asked: '&castle=goosemere&back=Goblet,Golden egg' },
  { name: 'inn', viewport: { width: 844, height: 390 }, isPhone: true, asked: '&castle=bearbridge' },
  { name: 'inn-after-a-win', viewport: { width: 844, height: 390 }, isPhone: true, asked: '&castle=bearbridge&back=Goblet,Honey pot' },
  { name: 'lodge', viewport: { width: 844, height: 390 }, isPhone: true, asked: '&castle=owlscar' },
  { name: 'lodge-after-a-win', viewport: { width: 844, height: 390 }, isPhone: true, asked: '&castle=owlscar&back=Goblet,Orrery' },
  { name: 'hotel', viewport: { width: 844, height: 390 }, isPhone: true, asked: '&castle=foxhall' },
  { name: 'hotel-after-a-win', viewport: { width: 844, height: 390 }, isPhone: true, asked: '&castle=foxhall&back=Goblet,Crown' },
  { name: 'candle-out', viewport: { width: 844, height: 390 }, isPhone: true, asked: '&candle=out' },
];
const found = new Map<string, { mean: number; spread: number }>();
for (const { name, viewport, isPhone, asked } of SCREENS) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: pictures ? 2 : 1, isMobile: isPhone, hasTouch: isPhone, serviceWorkers: 'block' });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error: Error) => errors.push(error.message));
  page.on('console', (message: any) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(`http://localhost:4389/castle/tavern.html?seed=54&still=20&drawn${asked}`);
  await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.shown, null, { timeout: 60_000 });
  const light = await lightness(page);
  found.set(name, light);
  if (pictures) await page.screenshot({ path: join(pictures, `${name}.jpg`), type: 'jpeg', quality: 88 });
  assert.deepEqual(errors, [], name);
  assert.equal(await page.isVisible('#note'), false, name);
  if (name !== 'candle-out') assert.ok(light.mean > 18 && light.spread > 12, `${name}: ${JSON.stringify(light)}`);
  if (name === 'phone-sideways') {
    assert.equal(await page.getAttribute('#view', 'data-seed'), '54');
    const { triangles, draws } = await page.evaluate(() => (window as any).tavern.effort);
    // The room's shapes, the crew twice (once for their shadows), the smoke, the flame and the finish.
    assert.ok(triangles < 72_000 && draws < 25, `${triangles} triangles in ${draws} draws`);
    step(`a picture takes ${triangles} triangles in ${draws} draws`);
  }
  step(`${name}: light ${light.mean.toFixed(0)}, varying by ${light.spread.toFixed(0)}`);
  await context.close();
}
const [lit, out] = [found.get('phone-sideways')!, found.get('candle-out')!];
assert.ok(out.mean < lit.mean * 0.7, `with the candle out ${out.mean}, with it lit ${lit.mean}`);
step('the candle goes out');
await browser.close();
await new Promise((done) => server.httpServer.close(done));
rmSync(outDir, { recursive: true, force: true });
