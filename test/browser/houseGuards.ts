// A house's guards in a real castle, on `vite preview` of the build, for judging by eye and for errors on the page:
//   node test/browser/houseGuards.ts <house> <folder for pictures> [time of day] [seed]
// Pictures of one walking his round, seen from before him, from beside him and from 15 m, and of the castle's front with
// its house's flags. GitHub runs it (docs/CHECKS.md); it needs a global Playwright, as `iphone.ts`. BUILT names a build to use again.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const [house = 'crumb', folder = '.', time = 'night', seed = '1'] = process.argv.slice(2);
mkdirSync(folder, { recursive: true });
const outDir = process.env.BUILT ?? mkdtempSync(join(tmpdir(), 'castle-house-'));
if (!existsSync(join(outDir, 'index.html'))) await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const port = 4400 + (house.charCodeAt(0) * 7 + time.charCodeAt(0) * 3 + Number(seed)) % 90;
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, serviceWorkers: 'block' })).newPage();
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
page.on('console', (one: { type(): string; text(): string }) => { if (one.type() === 'error') errors.push(one.text()); });
await page.addInitScript(() => addEventListener('DOMContentLoaded', () => {
  const style = document.createElement('style');
  style.textContent = 'body > :not(#view):not(:has(#view)) { visibility: hidden !important; }';
  document.head.append(style);
}));
interface Body { x: number; y: number; z: number; yaw: number; state: string; speed: number }
/** The guard who does the movements for the pictures: the first, who walks where there is room round him. */
const STAGED = 0;
const limit = { timeout: 150_000 };
const picture = (name: string) => page.screenshot({ path: join(folder, `${house}-${time}-${name}.jpg`), type: 'jpeg', quality: 86 });

await page.goto(`http://localhost:${port}/castle/?play&seed=${seed}&house=${house}&time=${time}&season=summer&weather=clear`);
await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.player && !document.body.classList.contains('making'), null, limit);
assert.equal(new URL(page.url()).searchParams.get('house'), house);
await picture('front');
await page.waitForFunction(() => !/clearing|off/.test((window as any).castleChecks.guards.describe()), null, limit);

/** Looks at a guard from so far before him and to his side, in metres, and as high. */
const lookAt = (i: number, ahead: number, aside: number, high: number, at = 0.8) => page.evaluate(([i, ahead, aside, high, at]: number[]) => {
  const checks = (window as any).castleChecks;
  const { x, y, z, yaw } = checks.guards.bodies()[i] as Body;
  const [fx, fz] = [-Math.sin(yaw), -Math.cos(yaw)];
  const eye = { x: x + (fx * ahead - fz * aside) / 2, y: y + high / 2, z: z + (fz * ahead + fx * aside) / 2 };
  const [dx, dy, dz] = [x - eye.x, y + at / 2 - eye.y, z - eye.z];
  checks.lookFrom(eye.x, -eye.z, eye.y, Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)));
}, [i, ahead, aside, high, at]);
const settle = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))));

const bodies = () => page.evaluate(() => (window as any).castleChecks.guards.bodies()) as Promise<Body[]>;
const many = (await bodies()).length;
/** Where the movements are done: where the first guard is met, on his round. */
const { x, y, z, yaw } = (await bodies())[STAGED];
const place = { x, y, z, yaw };
console.log(`${many} guards, ${JSON.stringify((await bodies()).map(({ x, y, z, speed }) => [x, y, z, speed].map((n) => +n.toFixed(1))))}`);
for (let i = 0; i < Math.min(many, 3); i++) {
  await lookAt(i, 2.6, 0.9, 1.3);
  await settle();
  await picture(`${i}-before`);
  await lookAt(i, 0.4, 2.4, 1.1);
  await settle();
  await picture(`${i}-beside`);
  await lookAt(i, -2.4, -0.8, 1.5);
  await settle();
  await picture(`${i}-behind`);
}
// One of them does what a scene may ask of him: pictures of each a moment apart, by the page's own clock.
const wait = (ms: number) => page.evaluate((ms: number) => new Promise((done) => setTimeout(done, ms)), ms);
const stage = (clip?: string) => page.evaluate(([i, clip, at]: [number, string | undefined, object]) => (window as any).castleChecks.guards.stage(i, clip, at), [STAGED, clip, place] as const);
for (const [clip, moments] of [['stand', [300]], ['habit begins', [250, 500, 1200]], ['habit ends', [350]], ['fall', [500, 900, 2600]], ['hold up', [900]]] as const) {
  await stage(clip);
  await lookAt(STAGED, 2.7, 0.8, clip === 'fall' ? 1.6 : 1.3, clip.startsWith('habit') && house === 'dangle' ? 1.6 : 0.6);
  for (const [k, moment] of moments.entries()) {
    await wait(moment);
    await picture(`act-${clip.replaceAll(' ', '-')}-${k}`);
  }
}
await stage();

// The castle from before its gate, with its flags.
await page.evaluate(() => {
  const { x, y, z } = (window as any).castleChecks.player();
  (window as any).castleChecks.lookFrom(x, -z, y + 6, Math.atan2(x, z), 0);
});
await settle();
await picture('castle');
assert.deepEqual(errors, []);
console.log('ok');
await browser.close();
await new Promise<void>((done) => server.httpServer.close(() => done()));
