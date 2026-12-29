// A phone takes the graphics away from a page that is left and gives them back when it is come back to (#267). In a real
// Chromium, the castle is then drawn as it was, from outside and in, with its shadows and with no sun through its walls:
//   node test/browser/graphicsLost.ts
// Some two minutes without a graphics card. It needs a global Playwright, as `offline.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
/** Of all the points of a picture, so many may differ: the flags and the flames move. With the shadows gone it is 3 % outside and 11 % indoors. */
const MOST_UNLIKE = 0.005;
/** Where it is looked at from: x, y, height, and which way. The last two are indoors, in the middle of the castle. */
const PLACES = [[0, -40, 6, 0, 0], [30, -30, 14, 0.8, -0.2], [0, 0, 1, 1, 0], [-3, 4, 3, 2.5, -0.1]];

const outDir = mkdtempSync(join(tmpdir(), 'castle-graphics-'));
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4397, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
const page = await context.newPage();
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
await page.goto('http://localhost:4397/castle/?free&castle=mousehold&seed=1&tavern=no&time=morning&weather=clear');
await page.waitForFunction(() => document.querySelector<HTMLCanvasElement>('#view')?.dataset.furnished, null, { timeout: 180_000 });
await page.evaluate(() => (window as any).castleChecks.hold(true));

/** Looks from each place, and keeps what is seen under a name. */
const look = (name: string) => page.evaluate(async ([name, places]: [string, number[][]]) => {
  const { castleChecks: checks } = window as any;
  const view = document.querySelector<HTMLCanvasElement>('#view')!;
  const next = () => new Promise((done) => requestAnimationFrame(done));
  const kept = ((window as any).kept ??= {})[name] = [] as Uint8ClampedArray[];
  for (const [x, y, height, yaw, pitch] of places) {
    // It draws only when something has changed.
    for (let i = 5; i >= 0; i--) {
      checks.lookFrom(x, y, height, yaw, pitch + i * 1e-4);
      await next();
    }
    const copy = new OffscreenCanvas(view.width, view.height).getContext('2d')!;
    copy.drawImage(view, 0, 0);
    kept.push(copy.getImageData(0, 0, view.width, view.height).data);
  }
}, [name, PLACES]);
const unlike = (): Promise<{ share: number; tones: number }[]> => page.evaluate(() => {
  const { before, after } = (window as any).kept as Record<string, Uint8ClampedArray[]>;
  return before.map((one, k) => {
    let count = 0;
    const tones = new Set<number>();
    for (let i = 0; i < one.length; i += 4) {
      if ([0, 1, 2].some((c) => Math.abs(one[i + c] - after[k][i + c]) > 16)) count++;
      tones.add(one[i]);
    }
    return { share: count / (one.length / 4), tones: tones.size };
  });
});

await look('before');
await page.evaluate(async () => {
  const lose = document.querySelector<HTMLCanvasElement>('#view')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
  const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
  lose.loseContext();
  await wait(1000);
  lose.restoreContext();
  await wait(3000);
});
await look('after');
const found = await unlike();
console.log(found.map(({ share, tones }) => `${(share * 100).toFixed(2)} % unlike, ${tones} tones`).join('; '));
for (const { share, tones } of found) {
  assert.ok(tones > 50, 'There is nothing in the picture.');
  assert.ok(share < MOST_UNLIKE, `${(share * 100).toFixed(1)} % of a picture is not as it was before the graphics were lost.`);
}
assert.deepEqual(errors, []);
console.log('ok  the castle is drawn as it was, once the graphics are given back');
await browser.close();
await new Promise((done) => server.httpServer.close(done));
rmSync(outDir, { recursive: true, force: true });
