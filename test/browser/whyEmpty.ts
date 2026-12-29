// Why a castle is empty, and until when (#429), on `vite preview` of the build, at the size of a phone held sideways:
//   node test/browser/whyEmpty.ts [folder for pictures, or -] [castle…, or all seven]
// Each at the hour that its reason is for.
// At a half and a quarter of the scene's time, at half a minute left and at ten seconds, what ends the time in this castle is heard far off; at none it is the word over
// the picture, and is heard for as long as they run. It needs a global Playwright.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { AT_HOME } from '../../src/campaign/atHome.ts';
import { skipChange } from '../helpers/skipChange.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const [folder = '-', ...asked] = process.argv.slice(2);
const outDir = mkdtempSync(join(tmpdir(), 'castle-empty-'));
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4436, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const errors: string[] = [];
for (const castle of asked.length ? asked : Object.keys(AT_HOME)) {
  const { word, heard: { name: heard }, at: { times: [time], season } } = AT_HOME[castle];
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: folder === '-' ? 1 : 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await context.addInitScript(() => localStorage.setItem('castle sounds', '{"isOn":true,"volume":0.5}'));
  // The page is held still from the moment that the word is there, for a picture takes longer than the 3 s before they are caught.
  await context.addInitScript(() => {
    const own = window as any;
    const next = window.requestAnimationFrame.bind(window);
    own.kept = [];
    own.requestAnimationFrame = (then: FrameRequestCallback) => (own.isHeld ? own.kept.push(then) : next((now) => (own.isHeld ? own.kept.push(then) : then(now))));
    own.letGo = () => { own.isHeld = false; for (const then of own.kept.splice(0)) next(then); };
    new MutationObserver(() => { if (!own.wasHeld && document.querySelector('#heist-blown')?.textContent) own.isHeld = own.wasHeld = true; }).observe(document, { subtree: true, childList: true });
  });
  const page = await context.newPage();
  page.on('pageerror', (error: Error) => errors.push(`${castle}: ${error.message}`));
  await page.goto(`http://localhost:4436/castle/?castle=${castle}&heist&tavern=no&seed=9&time=${time}${season ? `&season=${season}` : ''}`);
  await page.waitForFunction(() => (window as any).castleChecks?.heist.plan && !document.body.classList.contains('making'), null, { timeout: 240_000 });
  await page.touchscreen.tap(422, 120);
  await skipChange(page);
  await page.keyboard.down('KeyW');
  await page.waitForFunction(() => (window as any).castleChecks.heist.clock.state === 'running', null, { timeout: 60_000 });
  await page.keyboard.up('KeyW');
  // As far along as it goes before the scene's own room, for whoever stands near their way out as the time runs out is out at once.
  await page.evaluate(() => {
    const { heist: { graph, plan, clock }, placePlayer, player } = (window as any).castleChecks;
    const { route: { path }, where } = plan.beats[clock.beat] as { route: { path: number[] }; where: { room: string } };
    const from = player();
    const far = (one: number) => Math.hypot(graph.x[one] - from.x, graph.height[one] - from.y, -graph.y[one] - from.z);
    // Places on a stair have no height of their own.
    const id = path.filter((one) => graph.height[one] !== null && !Number.isNaN(graph.height[one]) && graph.room[one] !== where.room).reduce((best, one) => (far(one) > far(best) ? one : best));
    placePlayer(graph.x[id], graph.height[id] + 0.02, -graph.y[id], 0);
  });
  // The sounds are made on another thread.
  await page.waitForFunction(() => (window as any).castleChecks.sounds.isReady, null, { timeout: 120_000 });
  await page.waitForTimeout(1000);
  const count = () => page.evaluate((name: string) => ((window as any).castleChecks.sounds.heard as string[]).filter((one) => one === name).length, heard) as Promise<number>;
  const runTo = (left: number) => page.evaluate((left: number) => { const { heist } = (window as any).castleChecks; heist.advance(Math.max(0, heist.countdown.left - left), heist.player); }, left);
  const [before, silent] = [await count(), await page.evaluate(() => ((window as any).castleChecks.sounds.heard as string[]).length)];
  const heardAgain = (was: number) => page.waitForFunction(([name, was]: [string, number]) => ((window as any).castleChecks.sounds.heard as string[]).filter((one) => one === name).length > was, [heard, was], { timeout: 10_000 });
  const full = await page.evaluate(() => (window as any).castleChecks.heist.countdown.full) as number;
  const shares = [full / 2, full / 4].filter((mark) => mark >= 40);
  assert.ok(shares.length, `the scene began with ${full} s`);
  for (const mark of shares) {
    const was = await count();
    await runTo(mark - 0.5);
    await heardAgain(was);
  }
  const nearer = await count();
  await runTo(29.5);
  await heardAgain(nearer);
  const far = await count();
  await runTo(0);
  await page.waitForFunction((word: string) => document.querySelector('#heist-blown')!.textContent === word, word, { timeout: 15_000, polling: 100 });
  // It slams on at three times its size and is gone in 1.8 s: a still copy of it is measured, and is in the picture.
  const across = await page.evaluate((word: string) => {
    const stays = document.querySelector('#heist-blown')!.cloneNode() as HTMLElement;
    [(document.querySelector('#heist-blown') as HTMLElement).style.visibility, stays.hidden, stays.textContent, stays.className, stays.style.visibility, stays.style.animation, stays.style.transform] = ['hidden', false, word, 'stays', 'visible', 'none', 'rotate(-7deg)'];
    document.body.append(stays);
    const range = document.createRange();
    range.selectNodeContents(stays);
    return range.getBoundingClientRect().width / innerWidth;
  }, word) as number;
  assert.ok(across > 0.4 && across < 0.95, `“${word}” is ${across.toFixed(2)} of the picture across`);
  if (folder !== '-') await page.screenshot({ path: join(folder, `ends-${castle}.jpg`), type: 'jpeg', quality: 85 });
  await page.evaluate(() => { document.querySelector('.stays')!.remove(); (window as any).letGo(); });
  await page.waitForTimeout(6000);
  const own = await count();
  if (castle !== 'belfry-crag') assert.ok(own >= far + 2, `${heard} ${before}, ${far}, ${own} times, of ${silent} before`);
  console.log(`ok  ${castle}: ${heard} far off ${shares.length + 1} times by half a minute (${[...shares, 30].map(Math.round).join(', ')} s), and at the end “${word}”${castle === 'belfry-crag' ? ', struck by its own clock' : `, and ${heard} ${own - far} times in 6 s`}`);
  await context.close();
}
assert.deepEqual(errors, []);
console.log('ok  no errors on any page');
await browser.close();
await server.close();
process.exit(0);
