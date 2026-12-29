// The words that strangers on a phone found in their way (#415), on `vite preview` of the build, by touch:
//   node test/browser/phoneHints.ts [seed, or 3] [folder for pictures, or -]
// Walked into with the stick still pushed, a puzzle played on the picture never speaks of keys; *Swipe to look* goes by itself;
// and where the scene is going is not told any more in the very room. It needs a global Playwright.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { CHECKS } from '../../tools/browserChecks/list.ts';
import { untilBegunHere } from '../helpers/sentOn.ts';
import { skipChange } from '../helpers/skipChange.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const [seed = '3', pictures = '-'] = process.argv.slice(2);
const outDir = mkdtempSync(join(tmpdir(), 'castle-hints-'));
const limit = { timeout: 240_000 };
const step = (text: string) => console.log(`ok  ${text}`);
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4434, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const errors: string[] = [];
async function open(search: string, castle = seed) {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: pictures === '-' ? 1 : 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const page = await context.newPage();
  page.on('pageerror', (error: Error) => errors.push(error.message));
  await page.goto(`http://localhost:4434/castle/?heist&seed=${castle}${search}`);
  return { page, touch: await context.newCDPSession(page) };
}
const push = async (touch: any) => {
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 100, y: 300 }] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 100, y: 230 }] });
};

/** The castle that `tried` begins this game at, which triedSeeds1.test.ts and 2 hold to have it. */
const castleWith = (name: string) => CHECKS.find(({ run }) => run.startsWith(`tried ${name} `))!.run.split(' ')[2];

for (const name of ['box', 'cogs', 'brew']) {
  const { page, touch } = await open(`&try=${name}`, castleWith(name));
  await untilBegunHere(page, limit.timeout);
  // Along the plan's way with the thumb held, turned by the check.
  await page.evaluate(() => {
    const { heist, player, face } = (window as any).castleChecks;
    const { x, y, height, room } = heist.graph;
    const beat = heist.plan.beats[heist.clock.beat];
    const path = beat.route.path as number[];
    const far = (id: number) => { const at = player(); return Math.hypot(x[id] - at.x, -y[id] - at.z); };
    const into = path.findIndex((id) => room[id] === beat.game.room);
    let next = path.reduce((best, id, i) => (i <= into && Math.abs(height[id] - player().y) < 0.5 && far(id) <= far(path[best]) + 0.01 ? i : best), 0);
    (window as any).steering = setInterval(() => {
      while (next < path.length - 1 && far(path[next]) < 0.3) next++;
      const at = player();
      face(Math.atan2(-(x[path[next]] - at.x), y[path[next]] + at.z));
    }, 50);
  });
  await push(touch);
  await page.waitForFunction(() => (window as any).castleChecks.minigames.isPlaying, null, { timeout: 60_000 });
  await page.evaluate(() => clearInterval((window as any).steering));
  const said = new Set<string>();
  for (let i = 0; i < 24; i++) {
    for (const words of await page.locator('#minigame-now, #minigame').allTextContents()) said.add(words);
    await page.waitForTimeout(250);
  }
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  assert.ok([...said].some((words) => words.trim()), `the ${name} says nothing`);
  assert.deepEqual([...said].filter((words) => /\b(Arrows|Space|R (turns|puts))\b/.test(words)), []);
  step(`the ${name}, walked into with the thumb held on the stick, speaks of no keys: “${[...said].filter(Boolean).at(-1)}”`);
  await page.context().close();
}

const { page, touch } = await open('&tavern=no');
await page.waitForFunction(() => (window as any).castleChecks?.heist.plan && !document.body.classList.contains('making'), null, limit);
await skipChange(page);
assert.ok(await page.isVisible('#look-hint'), '*Swipe to look* is there as the castle is first seen');
// Along the way, for the wall may be in front of them.
await page.evaluate(() => {
  const { heist: { graph, plan }, player, face } = (window as any).castleChecks;
  const at = player();
  const id = (plan.beats[0].route.path as number[]).find((one) => Math.hypot(graph.x[one] - at.x, -graph.y[one] - at.z) > 0.6)!;
  face(Math.atan2(-(graph.x[id] - at.x), graph.y[id] + at.z));
});
await push(touch);
await page.waitForFunction(() => (window as any).castleChecks.heist.clock.state === 'running', null, { timeout: 30_000 });
await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
if (await page.isVisible('#look-hint')) await page.waitForFunction(() => (document.querySelector('#look-hint') as HTMLElement).hidden, null, { timeout: 60_000 });
assert.equal(await page.evaluate(() => localStorage.getItem('castle look hint seen')), null);
step('*Swipe to look* goes by itself after a while, and is there again at the next visit');

/** Where the scene goes, as told in a room of its way; and in its own. */
const under = () => page.evaluate(() => document.querySelector('#heist .heist-clock')?.textContent ?? '') as Promise<string>;
assert.match(await under(), /\bTo /);
const own = await page.evaluate(() => {
  const { heist, castle, placePlayer } = (window as any).castleChecks;
  const { room, floor } = heist.plan.beats[heist.clock.beat].where;
  const { path } = heist.plan.beats[heist.clock.beat].route;
  const { graph } = heist;
  // The first place of the way that is in the room, some way from its end.
  const id = (path as number[]).find((one) => graph.room[one] === room)!;
  placePlayer(graph.x[id], graph.height[id] + 0.02, -graph.y[id], 0);
  return { room, floor, seed: castle().plan.seed };
}) as { room: string };
await page.waitForFunction((room: string) => (window as any).castleChecks.heist.room === room && !/To (the|an?) /.test(document.querySelector('#heist .heist-clock')?.textContent ?? ''), own.room, { timeout: 20_000 });
step(`in the very room, where the scene is going is not told any more: “${await under()}”`);
if (pictures !== '-') await page.screenshot({ path: join(pictures, 'in-the-room.jpg'), type: 'jpeg', quality: 85 });
assert.deepEqual(errors, []);
step('no errors on any page');
await browser.close();
await server.close();
process.exit(0);
