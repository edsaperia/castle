// Why a castle is empty, and until when (#429), on `vite preview` of the build, at the size of a phone held sideways:
//   node test/browser/whyEmpty.ts [folder for pictures, or -] [castle…, or all seven]
// At half a minute left and at ten seconds, what ends the time in this castle is heard far off; at none it is the word over
// the picture, and is heard for as long as they run. CI does not run it; it needs a global Playwright.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { skipChange } from '../helpers/skipChange.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const [folder = '-', ...asked] = process.argv.slice(2);
/** As src/campaign/atHome.ts has them. A great clock strikes for itself, and is not in the list of what is heard. */
const ENDS: Readonly<Record<string, readonly [word: string, heard: string]>> = {
  mousehold: ['They’re up!', 'lid rings'], 'belfry-crag': ['The bell!', 'bell rings'], houndsmoor: ['The horns!', 'horn calls'], goosemere: ['They’re back!', 'honk honks'],
  bearbridge: ['They’re awake!', 'guard shouts'], owlscar: ['Sundown!', 'owl calls'], foxhall: ['Midnight!', 'bell rings'],
};
const outDir = mkdtempSync(join(tmpdir(), 'castle-empty-'));
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4436, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const errors: string[] = [];
for (const castle of asked.length ? asked : Object.keys(ENDS)) {
  const [word, heard] = ENDS[castle];
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: folder === '-' ? 1 : 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await context.addInitScript(() => localStorage.setItem('castle sounds', '{"isOn":true,"volume":0.5}'));
  const page = await context.newPage();
  page.on('pageerror', (error: Error) => errors.push(`${castle}: ${error.message}`));
  await page.goto(`http://localhost:4436/castle/?castle=${castle}&heist&tavern=no&seed=9`);
  await page.waitForFunction(() => (window as any).castleChecks?.heist.plan && !document.body.classList.contains('making'), null, { timeout: 240_000 });
  await page.touchscreen.tap(422, 120);
  await skipChange(page);
  await page.keyboard.down('KeyW');
  await page.waitForFunction(() => (window as any).castleChecks.heist.clock.state === 'running', null, { timeout: 60_000 });
  await page.keyboard.up('KeyW');
  // Some way along, for whoever stands by their way out as the time runs out is out at once.
  await page.evaluate(() => {
    const { heist: { graph, plan, clock }, placePlayer, player } = (window as any).castleChecks;
    const { path } = plan.beats[clock.beat].route as { path: number[] };
    const from = player();
    const far = (one: number) => Math.min(3, Math.hypot(graph.x[one] - from.x, -graph.y[one] - from.z));
    // No further than that, or as far as this way goes.
    // Places on a stair have no height of their own.
    const id = path.filter((one) => graph.height[one] !== null && !Number.isNaN(graph.height[one])).reduce((best, one) => (far(one) > far(best) ? one : best));
    placePlayer(graph.x[id], graph.height[id] + 0.02, -graph.y[id], 0);
  });
  // The sounds are made on another thread.
  await page.waitForFunction(() => (window as any).castleChecks.sounds.isReady, null, { timeout: 120_000 });
  await page.waitForTimeout(1000);
  const count = () => page.evaluate((name: string) => ((window as any).castleChecks.sounds.heard as string[]).filter((one) => one === name).length, heard) as Promise<number>;
  const runTo = (left: number) => page.evaluate((left: number) => { const { heist } = (window as any).castleChecks; heist.advance(Math.max(0, heist.countdown.left - left), heist.player); }, left);
  const [before, silent] = [await count(), await page.evaluate(() => ((window as any).castleChecks.sounds.heard as string[]).length)];
  await runTo(29.5);
  await page.waitForFunction(([name, was]: [string, number]) => ((window as any).castleChecks.sounds.heard as string[]).filter((one) => one === name).length > was, [heard, before], { timeout: 10_000 });
  const far = await count();
  await runTo(0);
  await page.waitForFunction((word: string) => document.querySelector('#heist-blown')!.textContent === word, word, { timeout: 15_000 });
  if (folder !== '-') await page.screenshot({ path: join(folder, `ends-${castle}.jpg`), type: 'jpeg', quality: 85 });
  await page.waitForTimeout(6000);
  const own = await count();
  if (castle !== 'belfry-crag') assert.ok(own >= far + 2, `${heard} ${before}, ${far}, ${own} times, of ${silent} before`);
  console.log(`ok  ${castle}: ${heard} far off at half a minute, and at the end “${word}”${castle === 'belfry-crag' ? ', struck by its own clock' : `, and ${heard} ${own - far} times in 6 s`}`);
  await context.close();
}
assert.deepEqual(errors, []);
console.log('ok  no errors on any page');
await browser.close();
await server.close();
process.exit(0);
