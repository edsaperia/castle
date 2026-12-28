// The things that can fall, in the built castle page on `vite preview`, at the size of a phone held sideways:
//   node test/browser/clatter.ts [folder for pictures, or -] [seed]
// They are placed once the heist has its plan; one crept at stays standing, one run into goes over, is seen lying there,
// is heard, costs time, and is told of by who did it; the heist begun again has it standing; without a heist there are none;
// and it says what they cost to draw. GitHub runs it (docs/CHECKS.md); it needs a global Playwright, as `iphone.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = !process.argv[2] || process.argv[2] === '-' ? undefined : process.argv[2];
const seed = process.argv[3] ?? '3';
const outDir = mkdtempSync(join(tmpdir(), 'castle-clatter-'));
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4396, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: pictures ? 2 : 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage();
const limit = { timeout: 90_000 };
const step = (text: string) => console.log(`ok  ${text}`);
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
const picture = async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `${name}.png`) }); };

await page.goto(`http://localhost:4396/castle/?heist&tavern=no&seed=${seed}&time=night&weather=clear&season=summer`);
await page.waitForFunction(() => (window as any).castleChecks?.clatter.clatter, null, limit);
const count = await page.evaluate(() => (window as any).castleChecks.clatter.clatter.things.length);
assert.ok(count >= 5);
step(`${count} things stand beside the ways of the heist of seed ${seed}`);

// An iPhone lets no sound out before a tap, and nor does this browser.
await page.touchscreen.tap(600, 200);
await page.waitForFunction(() => (window as any).castleChecks.sounds.isReady, null, limit);

/** Puts the player before the first thing, facing it, with room behind them. */
const before = () => page.evaluate(() => {
  const { castle, clatter, placePlayer } = (window as any).castleChecks;
  const { level } = castle();
  const { at } = clatter.clatter.things[0].placed;
  let [best, most] = [0, 0];
  for (let k = 0; k < 24; k++) {
    const angle = (k * Math.PI) / 12;
    const far = level.cast(at.x, at.y + 0.5, at.z, Math.sin(angle), 0, Math.cos(angle), 6)?.distance ?? 6;
    if (far > most) [best, most] = [angle, far];
  }
  const far = Math.min(1.6, most - 0.4);
  placePlayer(at.x + Math.sin(best) * far, at.y + 0.02, at.z + Math.cos(best) * far, best);
});
const now = () => page.evaluate(() => {
  const { clatter, heist, sounds } = (window as any).castleChecks;
  const { placed, isOver } = clatter.clatter.things[0];
  return { kind: placed.kind, isOver, broken: clatter.broken, told: clatter.told, elapsed: heist.clock.elapsed, who: heist.plan.beats[heist.clock.beat].who, heard: [...sounds.heard], effort: JSON.parse(document.querySelector<HTMLElement>('#view')!.dataset.effort ?? '{}') };
});

await before();
await page.keyboard.press('KeyC');
await page.keyboard.down('KeyW');
await page.waitForTimeout(6000);
await page.keyboard.up('KeyW');
await page.keyboard.press('KeyC');
assert.deepEqual((await now()).broken, []);
assert.deepEqual((await now()).told, ['Nobody knocked anything over.']);
step('crept at for six seconds, it stands');

await before();
await page.waitForTimeout(800);
await picture('standing');
const { effort } = await now();
// What the crash itself puts on the clock, whatever time goes by meanwhile.
await page.evaluate(() => {
  const { heist } = (window as any).castleChecks;
  const noise = heist.noise;
  window.addEventListener('heist-noise', (event) => { (window as any).noise = (event as CustomEvent).detail; });
  heist.noise = () => { const [was, left] = [heist.clock.elapsed, heist.countdown.left]; noise(); (window as any).hush = [heist.clock.elapsed - was, left - heist.countdown.left]; };
});
await page.keyboard.down('ShiftLeft');
await page.keyboard.down('KeyW');
// Held still as soon as it goes over and the clock has been drawn since, so that a slow picture misses nothing.
await page.waitForFunction(() => (window as any).castleChecks.clatter.broken.length > 0 && document.querySelector('#heist-countdown .heist-added')!.textContent && ((window as any).castleChecks.hold(true), true), null, limit);
await page.keyboard.up('KeyW');
await page.keyboard.up('ShiftLeft');
await picture('falling');
const after = await now();
assert.equal(after.isOver, true);
assert.deepEqual(after.broken, [{ who: after.who, kind: after.kind }]);
assert.match(after.told[0], new RegExp(`^${after.who === 'fox' ? 'Old fox' : `The ${after.who === 'dachshund' ? 'dog' : after.who}`} knocked over a`));
for (const seconds of await page.evaluate(() => (window as any).hush)) assert.ok(Math.abs(seconds - 3) < 1e-6, `${seconds} s`);
assert.equal(await page.textContent('#heist-countdown .heist-added'), '−3');
assert.equal(await page.textContent('#clatter-notice'), 'Crash! Everyone freezes: 3 seconds lost.');
assert.equal(await page.isVisible('#clatter-notice'), true);
const noise = await page.evaluate(() => (window as any).noise);
assert.ok(noise.carries >= 5 && Math.abs(noise.at.y) < 100, 'the noise is told on the window');
step(`run into, it goes over: "${after.told[0]}" and 3 s on the clock`);
await page.evaluate(() => (window as any).castleChecks.hold(false));
await page.waitForTimeout(6500);
assert.ok((await now()).heard.some((name: string) => /^(vase breaks|armour lands|lid rings|bolt in a target)/.test(name)), 'a crash is heard');
await picture('fallen');
assert.equal(await page.isVisible('#clatter-notice'), false);
const lying = await page.evaluate(() => (window as any).castleChecks.clatter.clatter.things[0].pieces.map(({ y }: { y: number }) => y - (window as any).castleChecks.clatter.clatter.things[0].placed.at.y));
assert.ok(lying.every((y: number) => y > -0.001 && y < 0.35), `pieces at ${lying}`);
step(`its ${lying.length} pieces lie on the floor`);

await page.evaluate(() => (window as any).castleChecks.heist.reset());
await page.waitForFunction(() => !(window as any).castleChecks.clatter.clatter.things[0].isOver, null, limit);
assert.deepEqual((await now()).broken, []);
step('the heist begun again, it stands again');
console.log(`    drawn with them in sight: ${effort.draws} draws, ${effort.triangles} triangles`);

await page.goto(`http://localhost:4396/castle/?seed=${seed}`);
await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.player && !document.body.classList.contains('making'), null, limit);
await page.waitForTimeout(1000);
assert.equal(await page.evaluate(() => (window as any).castleChecks.clatter.clatter), undefined);
step('without a heist there are none');
assert.deepEqual(errors, []);
await browser.close();
rmSync(outDir, { recursive: true });
process.exit(0);
